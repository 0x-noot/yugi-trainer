/**
 * M1 — Light and Darkness Ritual AI (Full fidelity).
 *
 * decide(state, player) → Command, deterministic and search-free:
 *  - Own Main Phase: an ordered list of "plays" that encodes the verified lines (A: Griffoh/Ragged → Mind Shuffle →
 *    Skull → Light and Darkness Ritual → Magician of Dark Chaos; B: + WANTED → Diabellstar → Deception → The Hallowed
 *    Azamina → Ilia Silvia; C: + Black Chaos). Every play is re-evaluated from the current state, so when a step is
 *    negated the next available play (the map's branch) is taken automatically.
 *  - Going second / opponent has a board: Harpie's first, then Black Chaos (banish 2), Black Luster Soldier (banish 1),
 *    Magician of Dark Chaos (banish 1 face-down), The Fallen & The Virtuous, S:P Little Knight, then attacks.
 *  - Responses: hand traps and on-board interruptions scored by how much the opposing Chain Link threatens the AI.
 *  - Prompts: answered by title (the M1 effects export their titles) with value/threat heuristics.
 *  - Versus Primite Traps (../primite.ts): into 2+ live Set cards the Ritual Summon resolves before Black Chaos extends
 *    (unless Black Chaos is already unaffected); Mask of Restrict and a Defense-Position Bagooska are the first removal
 *    targets; no own monster effect is fed into the Bagooska lock; attacks never walk into a lethal Magic Cylinder and
 *    the smallest monster attacks first into Set cards; Mind Shuffle swaps a boss out of targeted removal (Drillbeam,
 *    Book of Moon, Eldlich, Castel) but not in response to a wipe (Torrential Tribute, Dark Ruler No More…).
 */
import { getCard, mentions } from '../../cards';
import type { AI } from '../../engine/ai';
import { answerCmd, isMultiPrompt } from '../../engine/ai';
import { legalMoves, type LegalMove } from '../../engine/legal';
import { isOpen } from '../../engine/commands';
import type { ChainLink, Command, GameState, PlayerId, Prompt } from '../../engine/types';
import {
  other, allFieldCards, fieldMonsters, freeSpellTrapZones, spellTrapsControlled, isOnField, inMonsterZone, levelOf, hasLevel,
  currentAtk, freeMainZones,
} from '../../engine/state';
import { cannotBeDestroyed, isUnaffected, type SourceInfo } from '../../engine/continuous';
import { ritualMaterialPool } from '../../engine/summon';
import { M1_IDS as ID, M1_EFFECTS as E, M1_TITLES as T, ladrOptions } from '../../engine/effects/opp/m1_ladr';
import {
  hoptUsed, procUsed, count, ownValue, threat, linkThreat, bestRitualTributes, tributeSetCost, attackScore, skullSearchLive, BOSSES, type TributeOption,
} from './eval';
import { liveSets, withoutLocked, attackRisk, bagooskaLock } from '../primite';

interface C { s: GameState; me: PlayerId; opp: PlayerId; moves: LegalMove[] }

const LADR = 'Light and Darkness Ritual';
const cid = (s: GameState, u: string) => s.cards[u].cardId;
const mentionsLadr = (id: string) => mentions(getCard(id), LADR);
const eff = (c: C, id: string, zone?: string): LegalMove | null =>
  c.moves.find((m) => m.kind === 'activate' && m.effect?.id === id && (!zone || c.s.cards[m.uid!].loc.zone === zone)) ?? null;
/** Activation of a card by card id (for cards shared with other decks, in case another module registered them). */
const cardAct = (c: C, cardId: string, zone?: string): LegalMove | null =>
  c.moves.find((m) => m.kind === 'activate' && c.s.cards[m.uid!].cardId === cardId && (m.effect?.kind === 'spell' || m.effect?.kind === 'trap') && (!zone || c.s.cards[m.uid!].loc.zone === zone)) ?? null;
const proc = (c: C, id: string): LegalMove | null => c.moves.find((m) => m.kind === 'procedure' && (m.cmd as { procId?: string }).procId === id) ?? null;
const H = (c: C, id: string) => count(c.s, c.me, 'hand', id);
const D = (c: C, id: string) => count(c.s, c.me, 'deck', id);
const G = (c: C, id: string) => count(c.s, c.me, 'gy', id);
const onField = (c: C, id: string) => fieldMonsters(c.s, c.me).some((m) => m.cardId === id && m.faceUp);
const msCards = (c: C, faceUp: boolean) => c.s.players[c.me].stz.filter((u): u is string => !!u && cid(c.s, u) === ID.MS && c.s.cards[u].faceUp === faceUp);
const breaking = (c: C) => allFieldCards(c.s, c.opp).length > 0;
const edHas = (c: C, id: string) => c.s.players[c.me].extra.some((u) => !c.s.cards[u].faceUp && cid(c.s, u) === id);
const maxThreat = (c: C) => Math.max(0, ...allFieldCards(c.s, c.opp).map((x) => threat(c.s, c.me, x.uid)));
const srcOf = (c: C, targets: boolean): SourceInfo => ({ player: c.me, activated: true, targets });

/** Which Ritual Monster to aim for: Magician of Dark Chaos going first (protects Spells/Traps), Black Luster Soldier when breaking (banish). */
function ritualPreference(c: C): string[] { return breaking(c) ? [ID.BLS, ID.MODC] : [ID.MODC, ID.BLS]; }

// =================================================================================================================
// Own turn
// =================================================================================================================
function mainPlay(c: C): LegalMove | null {
  const { s, me } = c;
  const brk = breaking(c);
  const oppST = spellTrapsControlled(s, c.opp);
  const turnActs = actsThisTurn(s, me);
  if (turnActs > 40) return s.phase === 'main2' ? setCards(c) : null;

  // Board breakers that must come first.
  if (brk && (oppST.length >= 2 || oppST.some((x) => !x.faceUp))) { const m = eff(c, 'harpies'); if (m) return m; }
  // The Bagooska Defense lock negates our monsters' effects and stops our attacks: break it with a Spell or a Link first.
  const lock = bagooskaLock(s);
  if (lock && s.cards[lock].controller === c.opp) {
    const f = eff(c, E.fv, 'hand') ?? eff(c, E.fv, 'stz') ?? cardAct(c, ID.FV);
    if (f && fvTargets(c).includes(lock)) return f;
    const sp = spKnight(c); if (sp) return sp;
  }
  { const m = eff(c, 'ttt'); if (m) return m; }

  // Celtic Mystic: Normal Summon, draw 3 (if the hand shows a card that mentions Light and Darkness Ritual).
  if (!s.players[me].normalSummonUsed && H(c, ID.CELTIC) && s.players[me].hand.some((u) => cid(s, u) !== ID.CELTIC && mentionsLadr(cid(s, u)))) {
    const m = c.moves.find((x) => x.kind === 'summon' && x.cmd.type === 'normalSummon' && cid(s, x.uid!) === ID.CELTIC);
    if (m) return m;
  }
  // Line A step 1: Ragged Records of Rites.
  { const m = eff(c, E.raggedSearch) ?? cardAct(c, ID.RAGGED, 'hand'); if (m && raggedTarget(c, allDeckMentionIds(c))) return m; }
  // Mind Shuffle on the field.
  if (!msCards(c, true).length) {
    const act = eff(c, E.msActivate); if (act) return act;
    // (a Mind Shuffle Set this turn from the hand cannot be activated: Set another one with Griffoh)
    const g = eff(c, E.griffoh);
    if (g && D(c, ID.MS) > 0 && freeSpellTrapZones(s, me) > 0) return g;
    const b = eff(c, E.bcPlace);
    const bcSummonNow = brk && !!proc(c, E.bcProc) && H(c, ID.BC) === 1;
    if (b && !g && !bcSummonNow) return b;
  }
  // Mind Shuffle search (Skull / a Ritual Monster).
  { const m = eff(c, E.msSearch); if (m) return m; }

  // Into 2+ live Set cards (Torrential Tribute / Bottomless Trap Hole) the Ritual Summon resolves first, unless Black
  // Chaos is already unaffected (a Ritual Spell in the GY): then it goes first and banishes 2 Set cards.
  const holdBC = oppST.filter((x) => !x.faceUp).length >= 2 && liveSets(s, c.opp).length >= 2 && G(c, ID.LADR) === 0 && !!eff(c, E.ladrRitual);
  if (brk && !holdBC) {
    const bc = proc(c, E.bcProc); if (bc) return bc;
    const bb = eff(c, E.bcBanish); if (bb) return bb;
  } else if (!brk) {
    const b = lineB(c); if (b) return b;
  }
  { const r = ritualStep(c); if (r) return r; }
  { const bc = proc(c, E.bcProc); if (bc) return bc; }
  { const bb = eff(c, E.bcBanish); if (bb) return bb; }
  { const mb = eff(c, E.modcBanish); if (mb && maxThreat(c) >= 30) return mb; }
  if (brk) { const b = lineB(c); if (b) return b; }
  { const d = dmodStep(c); if (d) return d; }
  if (brk) {
    const f = eff(c, E.fv, 'hand') ?? eff(c, E.fv, 'stz') ?? cardAct(c, ID.FV);
    if (f && fvTargets(c).length) return f;
    const sk = eff(c, E.skullRevive); if (sk && skullReviveOk(c)) return sk;
    const sp = spKnight(c); if (sp) return sp;
  }
  { const ct = eff(c, E.celticTribute); if (ct && !eff(c, E.ladrRitual) && freeMainZones(s, me).length) return ct; }
  if (s.phase === 'main2') return setCards(c);
  return null;
}
function actsThisTurn(s: GameState, me: PlayerId): number {
  let n = 0;
  for (let i = s.events.length - 1; i >= 0; i--) { const e = s.events[i]; if (e.t === 'phase' && e.turn !== s.turn) break; if (e.t === 'activate' && e.player === me) n++; }
  return n;
}
function allDeckMentionIds(c: C): string[] { return [...new Set(c.s.players[c.me].deck.map((u) => cid(c.s, u)).filter((id) => getCard(id).cardType === 'monster' && mentionsLadr(id)))]; }

/** Line B: WANTED → Diabellstar → Deception → The Hallowed Azamina → Ilia Silvia. */
function lineBViable(c: C): boolean {
  const azamina = edHas(c, ID.ILIA) || edHas(c, ID.MU);
  const deception = D(c, ID.DECEPTION) + H(c, ID.DECEPTION) > 0 || c.s.players[c.me].stz.some((u) => u && cid(c.s, u) === ID.DECEPTION);
  const hallowed = D(c, ID.HALLOWED) + H(c, ID.HALLOWED) > 0;
  return azamina && deception && hallowed && !hoptUsed(c.s, c.me, ID.DECEPTION, E.deceptionSearch);
}
function lineB(c: C): LegalMove | null {
  const { s, me } = c;
  const azamina = edHas(c, ID.ILIA) || edHas(c, ID.MU);
  { const m = eff(c, E.hallowedSummon); if (m && azamina) return m; }
  { const m = eff(c, E.deceptionSearch); if (m && D(c, ID.HALLOWED) > 0 && azamina && cheapestDeceptionTribute(c) <= 45) return m; }
  { const m = eff(c, E.deceptionActivate); if (m && lineBViable(c) && D(c, ID.HALLOWED) > 0) return m; }
  if (lineBViable(c) && !c.s.players[me].stz.some((u) => u && cid(s, u) === ID.DECEPTION)) {
    const m = proc(c, E.diabellProc); if (m && cheapestCost(c, handAndField(c).filter((u) => cid(s, u) !== ID.DIABELL)) <= 45) return m;
    const w = eff(c, E.wantedAdd); if (w && H(c, ID.DIABELL) === 0 && !procUsed(s, me, ID.DIABELL, E.diabellProc)) return w;
  }
  return null;
}
const handAndField = (c: C) => [...c.s.players[c.me].hand, ...allFieldCards(c.s, c.me).map((x) => x.uid)];
function cheapestCost(c: C, uids: string[]): number { return Math.min(999, ...uids.map((u) => ownValue(c.s, c.me, u))); }
function cheapestDeceptionTribute(c: C): number {
  const pool = [...c.s.players[c.me].hand.filter((u) => getCard(cid(c.s, u)).cardType === 'monster'), ...fieldMonsters(c.s, c.me).map((m) => m.uid)];
  return cheapestCost(c, pool);
}

/** Light and Darkness Ritual (and its GY recursion when the Spell is not in hand). */
function ritualStep(c: C): LegalMove | null {
  const { s, me } = c;
  const rituals = ritualPreference(c).filter((id) => H(c, id) > 0);
  if (!rituals.length) return null;
  const m = eff(c, E.ladrRitual);
  if (m) { const plan = tributePlan(c, m.uid!); if (plan && plan.cost <= 120) return m; }
  if (!H(c, ID.LADR)) {
    const r = eff(c, E.ladrRecycle);
    if (r) {
      const gyMentions = s.players[me].gy.filter((u) => cid(s, u) !== ID.LADR && mentionsLadr(cid(s, u)));
      const plan = tributePlan(c, null);
      if (gyMentions.some((u) => cid(s, u) === ID.GRIFFOH) || (plan && plan.cost <= 120)) return r;
    }
  }
  return null;
}
function tributePlan(c: C, ladrUid: string | null): { uids: string[]; cost: number } | null {
  const { s, me } = c;
  const ritual = ritualPreference(c).map((id) => s.players[me].hand.find((u) => cid(s, u) === id)).find(Boolean);
  if (!ritual) return null;
  const pool = ritualMaterialPool(s, me, ladrOptions(ladrUid ?? ritual), ritual) as TributeOption[];
  return bestRitualTributes(s, me, 8, pool);
}

function dmodStep(c: C): LegalMove | null {
  const { s, me } = c;
  const body = fieldMonsters(s, me).find((m) => m.faceUp && m.cardId === ID.DIABELL);
  if (body && !(lineBViable(c) && s.players[me].stz.some((u) => u && cid(s, u) === ID.DECEPTION))) { const m = proc(c, E.dmodProc); if (m) return m; }
  const souls = eff(c, E.soulsSummon);
  if (souls && freeMainZones(s, me).length && (D(c, ID.DIABELL) > 0 || D(c, ID.BC) > 1)) return souls;
  return null;
}

function fvTargets(c: C): string[] {
  const { s, me } = c;
  return allFieldCards(s, c.opp).filter((x) => x.faceUp && threat(s, me, x.uid) >= 40 && !cannotBeDestroyed(s, x, 'effect', srcOf(c, true)) && !isUnaffected(s, x, srcOf(c, true))).map((x) => x.uid);
}
function skullReviveOk(c: C): boolean {
  const { s, me } = c;
  const pool = [0, 1].flatMap((p) => [...s.players[p as PlayerId].gy, ...s.players[p as PlayerId].banished.filter((u) => s.cards[u].faceUp)]).filter((u) => cid(s, u) !== ID.SKULL);
  const mention = pool.find((u) => cid(s, u) !== ID.LADR && mentionsLadr(cid(s, u)));
  if (!mention) return false;
  return pool.filter((u) => u !== mention && skullTargetScore(s, me, u) > -20).length >= 2;
}
function spKnight(c: C): LegalMove | null {
  const { s } = c;
  if (maxThreat(c) < 45) return null;
  return c.moves.find((m) => {
    if (m.kind !== 'link' || cid(s, m.uid!) !== 'sp-little-knight') return false;
    const mats = (m.cmd as { materials?: string[] }).materials ?? [];
    if (mats.some((u) => BOSSES.includes(cid(s, u)))) return false;
    return mats.some((u) => ['fusion', 'synchro', 'xyz', 'link'].includes(getCard(cid(s, u)).monsterKind ?? ''));
  }) ?? null;
}
const SET_IDS = ['dominus-impulse', 'solemn-judgment', 'solemn-accusation', 'solemn-strike', 'solemn-warning', 'evenly-matched', 'called-by-the-grave', ID.FV, ID.WANTED];
function setCards(c: C): LegalMove | null {
  const { s, me } = c;
  const free = freeSpellTrapZones(s, me);
  if (free === 0) return null;
  const pendingReset = s.players[me].gy.some((u) => cid(s, u) === ID.DECEPTION && s.cards[u].sentToGYTurn === s.turn);
  const room = free - (pendingReset ? 1 : 0);
  const ids = [...SET_IDS, ...(msCards(c, true).length || msCards(c, false).length ? [] : [ID.MS])];
  for (const id of ids) {
    const m = c.moves.find((x) => x.kind === 'set' && x.cmd.type === 'setSpellTrap' && cid(s, x.uid!) === id);
    if (!m) continue;
    const isTrap = getCard(id).cardType === 'trap';
    if (room >= (isTrap ? 1 : 2)) return m;
  }
  return null;
}

function battlePlay(c: C): LegalMove | null {
  const { s, me } = c;
  let best: LegalMove | null = null; let bestKey: [number, number] = [-Infinity, 0];
  for (const m of c.moves) {
    if (m.kind !== 'attack') continue;
    const cmd = m.cmd as { uid: string; target: string | null };
    const sc = attackScore(s, me, cmd.uid, cmd.target, (u) => cannotBeDestroyed(s, s.cards[u], 'battle'));
    if (sc <= 0) continue;
    // Live Set cards: no attack into a lethal Magic Cylinder; the least valuable monster attacks first (bait).
    const risk = attackRisk(s, me, cmd.uid, cmd.target, (u) => ownValue(s, me, u));
    if (risk === -Infinity) continue;
    const key: [number, number] = [risk, sc];
    if (key[0] > bestKey[0] || (key[0] === bestKey[0] && key[1] > bestKey[1])) { bestKey = key; best = m; }
  }
  return best;
}

function ownTurn(c: C): Command {
  const { s } = c;
  if (s.phase === 'draw' || s.phase === 'standby') return { type: 'nextPhase' };
  if (s.phase === 'main1') { const m = mainPlay(c); return m ? m.cmd : { type: 'nextPhase' }; }
  if (s.phase === 'battle') { const a = battlePlay(c); return a ? a.cmd : { type: 'nextPhase' }; }
  if (s.phase === 'main2') { const m = mainPlay(c); return m ? m.cmd : { type: 'endTurn' }; }
  return { type: 'endTurn' };
}

// =================================================================================================================
// Responses (window held by the AI)
// =================================================================================================================
/** Primite Traps effects that hit every monster (or negate them all): a monster swapped in during the Chain is hit too. */
const WIPES = new Set(['torrential-tribute', 'dark-hole', 'drnm', 'storming-mirror-force', 'zeus-wipe', 'rebellion-wipe', 'evenly-matched', 'lightning-storm']);
const KEEP_TRIGGER_OFF = new Set<string>([]);
function wantsTrigger(c: C, m: LegalMove): boolean {
  const { s, me } = c;
  const id = m.effect?.id ?? '';
  if (KEEP_TRIGGER_OFF.has(id)) return false;
  if (id === E.modcAdd) {
    const spells = s.players[me].gy.filter((u) => getCard(cid(s, u)).cardType === 'spell');
    const nonLadr = spells.filter((u) => cid(s, u) !== ID.LADR);
    if (nonLadr.length) return true;
    const bcRelevant = onField(c, ID.BC) || H(c, ID.BC) > 0;
    return !bcRelevant && spells.length > 1;
  }
  if (id === E.diabellRevive) return cheapestCost(c, handAndField(c)) <= 45;
  return true;
}
function chooseTrigger(c: C): LegalMove | null {
  const trig = c.moves.filter((m) => m.kind === 'activate' && m.effect?.kind === 'trigger');
  const order: string[] = [E.blsBanish, E.skullSearch, E.modcAdd];
  trig.sort((a, b) => (order.indexOf(b.effect!.id) >= 0 ? 1 : 0) - (order.indexOf(a.effect!.id) >= 0 ? 1 : 0));
  return trig.find((m) => wantsTrigger(c, m)) ?? null;
}

function summonNegation(c: C): LegalMove | null {
  const { s, me } = c;
  if (!s.summoning) return null;
  const v = Math.max(...s.summoning.uids.map((u) => threat(s, me, u) + (s.cards[u].controller === me ? 0 : 0)));
  const neg = c.moves.find((m) => m.kind === 'activate' && m.effect?.negatesSummon);
  if (!neg) return null;
  const lp = s.players[me].lp;
  const id = neg.effect!.id;
  const affordable = id === 'solemn-judgment' ? lp >= 3000 : lp > 2500;
  return v >= 65 && affordable ? neg : null;
}

function targetsMyBoss(c: C, l: ChainLink): string | null {
  for (const t of l.targets) { const tc = c.s.cards[t]; if (tc && tc.controller === c.me && inMonsterZone(tc) && hasLevel(c.s, t) && levelOf(c.s, t) >= 7) return t; }
  return null;
}

function reactTo(c: C, l: ChainLink): LegalMove | null {
  const { s, me } = c;
  const th = linkThreat(s, me, l);
  const oppTurn = s.turnPlayer !== me;
  const lp = s.players[me].lp;
  // Counter Traps first (they can answer Counter Traps too).
  if (l.cardActivation && l.cardType !== 'monster' && th >= 55) {
    const acc = eff(c, 'solemn-accusation'); if (acc && lp > 3000) return acc;
    const jd = eff(c, 'solemn-judgment'); if (jd && lp >= 4000) return jd;
  }
  if (l.monsterEffect && th >= 60) { const st = eff(c, 'solemn-strike'); if (st && lp > 3000) return st; }
  if (l.speed === 3) return null;
  // Called by the Grave on a hand trap that is now in their GY (Ash Blossom on our search...).
  if (l.monsterEffect && (l.fromZone === 'hand' || l.fromZone === 'gy') && s.cards[l.uid]?.loc.zone === 'gy' && th >= 40) {
    const cb = eff(c, 'called-by-the-grave'); if (cb) return cb;
  }
  { const il = eff(c, E.iliaNegate); if (il && th >= 55) return il; }
  {
    const sw = eff(c, E.msSwap);
    // A wipe (or Dark Ruler No More) hits the Black Luster Soldier the swap brings in too: keep the swap for targeted removal.
    if (sw && !WIPES.has(l.effectId)) {
      if (targetsMyBoss(c, l)) return sw;
      const blsReady = H(c, ID.BLS) > 0 && !hoptUsed(s, me, ID.BLS, E.blsBanish) && maxThreat(c) >= 45;
      if (oppTurn && blsReady && th >= 45) return sw;
    }
  }
  if (l.tags.some((t) => t === 'search' || t === 'ssFromDeck' || t === 'sendDeckToGY') && th >= 40) { const a = eff(c, 'ash'); if (a) return a; }
  if (l.tags.includes('specialSummon') && th >= 35) {
    const set = c.moves.find((m) => m.kind === 'activate' && m.effect?.id === 'dominus-impulse' && s.cards[m.uid!].loc.zone === 'stz');
    if (set) return set;
    const hand = eff(c, 'dominus-impulse', 'hand');
    if (hand && th >= 80) return hand;
  }
  if (l.tags.some((t) => t === 'gyToHand' || t === 'ssFromGY' || t === 'banishFromGY') && th >= 30) { const gb = eff(c, 'ghost-belle'); if (gb) return gb; }
  {
    const og = eff(c, 'ghost-ogre');
    const tc = s.cards[l.uid];
    if (og && tc && isOnField(tc) && threat(s, me, l.uid) >= 45 && !cannotBeDestroyed(s, tc, 'effect', srcOf(c, false))) return og;
  }
  if (oppTurn) { const q = oppTurnPlays(c); if (q) return q; }
  return null;
}

/** Plays on the opponent's turn that do not need a specific activation to answer. */
function oppTurnPlays(c: C): LegalMove | null {
  const { s, me } = c;
  const main = s.phase === 'main1' || s.phase === 'main2';
  if (main) {
    for (const id of ['purulia', 'fuwalos']) { const m = eff(c, id); if (m) return m; }
    const d = eff(c, 'droll'); if (d && s.phase === 'main1') return d;
  }
  {
    const ms = eff(c, E.msSearch);
    if (ms && msTarget(c, true)) return ms;
  }
  {
    const f = eff(c, E.fv, 'stz') ?? cardAct(c, ID.FV, 'stz');
    if (f && fvTargets(c).some((u) => threat(s, me, u) >= 60)) return f;
  }
  {
    const em = eff(c, 'evenly-matched');
    if (em && allFieldCards(s, c.opp).length - allFieldCards(s, me).length >= 2) return em;
  }
  return null;
}

function respond(c: C): LegalMove | null {
  const { s, me } = c;
  const w = s.window!;
  if (w.kind === 'trigger') return chooseTrigger(c);
  if (w.kind === 'summon') return summonNegation(c);
  if (w.kind === 'attack' && s.battle && s.turnPlayer !== me) {
    const atk = s.cards[s.battle.attacker];
    const lethal = atk && s.battle.target === null && currentAtk(s, atk.uid) >= s.players[me].lp;
    if (lethal) { const g = eff(c, E.griffoh); if (g) return g; }
  }
  const top = s.chain[s.chain.length - 1];
  if (top && top.controller !== me) return reactTo(c, top);
  if (!top && s.turnPlayer !== me) return oppTurnPlays(c);
  return null;
}

// =================================================================================================================
// Prompt answers
// =================================================================================================================
// Multi-selects (`ctx.chooseMany`, including "choose 1 of these" ones) are flagged by the engine (Prompt.multi).
const isMulti = (p: Prompt): boolean => isMultiPrompt(p);

const vals = (p: Prompt) => p.options.map((o) => o.value);
const uidOpts = (p: Prompt) => p.options.filter((o) => typeof o.value === 'string' && !!o.uid).map((o) => o.value as string);
function pickBy(p: Prompt, score: (uid: string) => number, n = 1): string[] {
  return uidOpts(p).slice().sort((a, b) => score(b) - score(a)).slice(0, n);
}
function firstId(s: GameState, p: Prompt, ids: string[]): string | undefined {
  for (const id of ids) { const u = uidOpts(p).find((x) => cid(s, x) === id); if (u) return u; }
  return undefined;
}

/** Ragged Records / Mind Shuffle: which monster that mentions Light and Darkness Ritual to add. */
function raggedTarget(c: C, available: string[]): string | null {
  const { s, me } = c;
  const has = (id: string) => available.includes(id);
  const griffohPath = H(c, ID.GRIFFOH) > 0 && !hoptUsed(s, me, ID.GRIFFOH, E.griffoh);
  const msPath = msCards(c, true).length > 0 || msCards(c, false).length > 0 || griffohPath || (H(c, ID.BC) > 0 && D(c, ID.MS) + G(c, ID.MS) > 0);
  if (!msPath && has(ID.GRIFFOH)) return ID.GRIFFOH;
  if (!msPath && has(ID.BC)) return ID.BC;
  if (skullSearchLive(s, me) && H(c, ID.SKULL) === 0 && has(ID.SKULL)) return ID.SKULL;
  const wanted = ritualPreference(c).find((id) => has(id) && H(c, id) === 0 && !onField(c, id));
  if (!H(c, ID.BC) && has(ID.BC) && !procUsed(s, me, ID.BC, E.bcProc)) return ID.BC;
  if (wanted) return wanted;
  for (const id of [ID.GRIFFOH, ID.CELTIC, ID.SKULL]) if (has(id)) return id;
  return available[0] ?? null;
}
/** Mind Shuffle's add: Skull (Line A) if its trigger is live, else the Ritual Monster the line needs. */
function msTarget(c: C, oppTurn = false): string | null {
  const { s, me } = c;
  const deckIds = allDeckMentionIds(c);
  const has = (id: string) => deckIds.includes(id);
  if (oppTurn) {
    if (has(ID.BLS) && !H(c, ID.BLS)) return ID.BLS;
    if (has(ID.MODC) && !H(c, ID.MODC) && !onField(c, ID.MODC)) return ID.MODC;
    return null;
  }
  const skullLive = skullSearchLive(s, me);
  if (skullLive && H(c, ID.SKULL) === 0 && has(ID.SKULL)) return ID.SKULL;
  const needs = ritualPreference(c).filter((id) => has(id) && H(c, id) === 0 && !onField(c, id));
  if (skullLive && H(c, ID.SKULL) > 0) {
    // Skull will fetch the preferred Ritual Monster: take the other one (Line C adds BLS, Skull adds MoDC).
    const skullWill = ritualPreference(c).find((id) => has(id) && H(c, id) === 0);
    const other2 = needs.find((id) => id !== skullWill);
    if (other2) return other2;
  }
  if (needs.length) return needs[0];
  if (has(ID.BC) && !H(c, ID.BC)) return ID.BC;
  if (has(ID.GRIFFOH)) return ID.GRIFFOH;
  return deckIds[0] ?? null;
}
function discardScore(c: C) { return (u: string) => -ownValue(c.s, c.me, u); }

function answerFor(s: GameState, me: PlayerId, p: Prompt): unknown {
  const c: C = { s, me, opp: other(me), moves: [] };
  const t = p.title;
  const uids = uidOpts(p);
  const pickId = (ids: string[]) => firstId(s, p, ids);
  const highestThreat = (n = 1) => pickBy(p, (u) => (s.cards[u].controller === me ? -200 : threat(s, me, u)), n);
  const lowestOwn = (n = 1) => pickBy(p, (u) => -ownValue(s, me, u), n);
  const multi = isMulti(p);
  const one = (x: unknown) => (multi ? [x] : x);

  switch (t) {
    case T.griffohMode: return vals(p).includes('set') && !(s.battle && s.turnPlayer !== me) ? 'set' : vals(p).includes('damage') ? 'damage' : vals(p)[0];
    case T.griffohSet: return pickId([ID.MS]) ?? vals(p)[0];
    case T.msAdd: case T.raggedAdd: {
      const avail = [...new Set(uids.map((u) => cid(s, u)))];
      const want = t === T.msAdd ? (s.turnPlayer === me ? msTarget(c) : msTarget(c, true) ?? msTarget(c)) : raggedTarget(c, avail);
      return (want && pickId([want])) ?? uids[0];
    }
    case T.msDiscard: return pickBy(p, discardScore(c))[0];
    case T.msReturn: {
      const top = s.chain[s.chain.length - 1];
      const aimed = top ? uids.find((u) => top.targets.includes(u)) : undefined;
      return aimed ?? pickId([ID.DIABELL, ID.DMOD, ID.MODC, ID.BC, ID.BLS]) ?? uids[0];
    }
    case T.msSummon: return pickId([ID.BLS, ID.MODC, ID.BC, ID.SKULL]) ?? uids[0];
    case T.skullMention: return pickBy(p, (u) => (cid(s, u) === ID.LADR ? 1 : cid(s, u) === ID.MS ? 5 : cid(s, u) === ID.BC ? 8 : 10))[0];
    case T.skullTargets: return uids.slice().sort((a, b) => skullTargetScore(s, me, b) - skullTargetScore(s, me, a)).slice(0, 2);
    case T.ladrRitual: return pickId(ritualPreference(c)) ?? uids[0];
    case T.ladrTributes: {
      let best: unknown = p.options[0].value; let bestCost = Infinity;
      for (const o of p.options) {
        const set = o.value as string[];
        const cost = tributeSetCost(s, me, set);
        if (cost < bestCost) { bestCost = cost; best = set; }
      }
      return best;
    }
    case T.charmerTargets: case T.charmerSecond: return pickBy(p, (u) => currentAtkOf(s, u))[0];
    case T.skullCost: return uids.find((u) => cid(s, u) === ID.LADR && s.cards[u].loc.zone === 'deck') ?? uids[0];
    case T.skullAdd: return pickId(ritualPreference(c).filter((id) => H(c, id) === 0)) ?? uids[0];
    case T.ladrRecycle: {
      const bcInGYforTribute = uids.some((u) => cid(s, u) === ID.BC);
      const order = [ID.GRIFFOH, ...ritualPreference(c).filter((id) => H(c, id) === 0), ID.SKULL, ID.CELTIC, ID.MS, bcInGYforTribute ? ID.BC : ID.BC];
      return pickId(order) ?? uids[0];
    }
    case T.raggedReveal: return pickId([ID.LADR]) ?? uids[0];
    case T.modcAdd: return pickId([ID.RAGGED, ID.WANTED, ID.FV, ID.HALLOWED, 'harpies-feather-duster', 'called-by-the-grave', 'triple-tactics-talent', ID.DECEPTION, ID.LADR]) ?? uids[0];
    case T.blsTarget: case T.modcTarget: return highestThreat()[0];
    case T.bcCost: {
      const gy = uids.find((u) => s.cards[u].loc.zone === 'gy');
      if (gy) return gy;
      const pref = ritualPreference(c);
      const keep = H(c, ID.LADR) > 0 && !hoptUsed(s, me, ID.LADR, E.ladrRitual) ? pref.find((id) => H(c, id) > 0) : undefined;
      return uids.find((u) => cid(s, u) !== keep) ?? uids[0];
    }
    case T.bcPlace: return uids.find((u) => s.cards[u].loc.zone === 'deck') ?? uids[0];
    case T.bcBanish: return highestThreat(Math.max(p.min, 1));
    case T.celticDraw: return true;
    case T.celticDiscard: return lowestOwn(p.min);
    case T.celticSummon: return pickId(ritualPreference(c)) ?? uids[0];
    case T.soulsCost: return pickId([ID.DIABELL, ID.BC, ID.MODC]) ?? uids[0];
    case T.soulsMode: return vals(p).includes('self') ? 'self' : vals(p)[0];
    case T.soulsDM: return uids[0] ?? null;
    case T.soulsDrawCost: return lowestOwn(1);
    case T.diabellCost: case T.diabellReviveSend: return lowestOwn()[0];
    case T.diabellSet: return (lineBViable(c) ? pickId([ID.DECEPTION, ID.WANTED]) : pickId([ID.WANTED, ID.DECEPTION])) ?? uids[0];
    case T.wantedAdd: return uids.find((u) => s.cards[u].loc.zone === 'deck') ?? uids[0];
    case T.deceptionTribute: return lowestOwn()[0];
    case T.deceptionAdd: return pickId([ID.HALLOWED]) ?? uids[0];
    case T.hallowedReveal: return pickId([ID.ILIA, ID.MU]) ?? uids[0];
    case T.hallowedSend: return pickBy(p, (u) => (cid(s, u) === ID.DECEPTION && isOnField(s.cards[u]) ? 100 : 0) - ownValue(s, me, u), p.min);
    case T.fvMode: return vals(p).includes('destroy') ? 'destroy' : vals(p)[0];
    case T.fvCost: return pickId([ID.ALBION, ID.ECCLESIA]) ?? uids[0];
    case T.fvTarget: return highestThreat()[0];
    case T.fvRevive: return pickBy(p, (u) => currentAtkOf(s, u))[0];
    case T.dmodCost: return pickId([ID.DIABELL]) ?? pickBy(p, (u) => -ownValue(s, me, u))[0];
    case T.dmodAdd: return pickId([ID.SOULS]) ?? uids[0];
    case T.albionHow: return vals(p).includes('hand') ? 'hand' : vals(p)[0];
    case T.abaoMode: return 'destroy';
    case T.abaoDestroy: case T.accessDestroy: return highestThreat()[0];
    case T.abaoDiscard: return lowestOwn()[0];
    case T.abaoBottom: return lowestOwn(p.min);
  }
  if (t === 'Ritual Summon which monster?') return pickId(ritualPreference(c)) ?? uids[0];
  if (/^Tribute monsters whose total Levels/.test(t)) {
    const lvl = Number(/(\d+)\s*$/.exec(t)?.[1] ?? 8);
    const options: TributeOption[] = p.options.map((o) => ({ uid: o.value as string, from: o.group ?? 'hand' }));
    const plan = bestRitualTributes(s, me, lvl, options);
    return plan ? plan.uids : [options[0].uid];
  }
  if (/Special Summon in which position\?$/.test(t)) {
    const atkOf = findAtkByName(t.split(':')[0]);
    return atkOf >= 1500 ? 'attack' : 'defense';
  }
  if (t === 'Choose a zone' || /zone/i.test(t)) return vals(p)[0];
  if (/^Choose the \d+ card\(s\) you keep/.test(t)) return pickBy(p, (u) => ownValue(s, me, u), p.min);
  if (/^You may Special Summon 1 monster from your (hand|GY)/.test(t)) return pickId([ID.BLS, ID.MODC, ID.BC, ID.DIABELL, ID.SKULL]) ?? uids[0] ?? null;
  if (t === "Target 1 monster in your opponent's GY") {
    const top = s.chain[s.chain.length - 1];
    if (top && uids.includes(top.uid)) return top.uid;
    return pickBy(p, (u) => threat(s, me, u))[0];
  }
  if (t === 'Target 1 card on the field or in either GY') return pickBy(p, (u) => (s.cards[u].controller === me && isOnField(s.cards[u]) ? -500 : isOnField(s.cards[u]) ? threat(s, me, u) : 5))[0];
  if (t === 'Activate 1 of these effects') {
    if (vals(p).includes(1500)) return 1500;
    if (vals(p).includes('draw')) return 'draw';
    return vals(p)[0];
  }
  if (/discard/i.test(t)) return multi ? lowestOwn(Math.max(p.min, 1)) : lowestOwn()[0];
  if (/banish|destroy|negate/i.test(t) && uids.some((u) => s.cards[u].controller !== me)) return multi ? highestThreat(Math.max(p.min, 1)) : highestThreat()[0];
  if (/^Tribute|Send .* to the GY|cost/i.test(t) && uids.length) return multi ? lowestOwn(Math.max(p.min, 1)) : lowestOwn()[0];
  if (/add|Add/.test(t) && uids.length) return one(pickBy(p, (u) => ownValue(s, me, u))[0]);
  if (multi) return p.options.slice(0, Math.max(p.min, 1)).map((o) => o.value);
  return p.options[0].value;
}
/** Skull Archfiend's other 2 targets: take the opponent's GY/banished resources first, never our Light and Darkness Ritual. */
function skullTargetScore(s: GameState, me: PlayerId, u: string): number {
  const c = s.cards[u];
  if (c.cardId === ID.LADR && c.owner === me) return -100;
  if (c.owner !== me) return c.loc.zone === 'gy' ? 50 + (getCard(c.cardId).cardType === 'trap' ? 10 : 0) : -30;
  if (c.loc.zone === 'banished') return 15;
  if (c.cardId === ID.GRIFFOH || c.cardId === ID.BLS || c.cardId === ID.MODC) return -50;
  return 10 - Math.floor((getCard(c.cardId).atk ?? 0) / 1000);
}
function currentAtkOf(s: GameState, u: string): number { return getCard(cid(s, u)).atk ?? 0; }
const ATK_BY_NAME = new Map<string, number>();
function findAtkByName(name: string): number {
  if (ATK_BY_NAME.has(name)) return ATK_BY_NAME.get(name)!;
  const byId = Object.values(ID).map((id) => getCard(id)).find((d) => d.name === name);
  const v = byId?.atk ?? 1500;
  ATK_BY_NAME.set(name, v);
  return v;
}

// =================================================================================================================
// The AI
// =================================================================================================================
export function createLadrAI(id = 'm1-ladr'): AI {
  const attempts = new Map<string, number>();
  return {
    id,
    decide(s: GameState, me: PlayerId): Command {
      if (s.pending) {
        const p = s.pending.prompt;
        const key = `${s.turn}:${s.events.length}:${p.key}:${p.title}:${(s.pending.cmd.choices ?? []).length}`;
        let v: unknown;
        try { v = answerFor(s, me, p); } catch { v = undefined; }
        if (v === undefined) v = isMulti(p) ? p.options.slice(0, Math.max(p.min, 1)).map((o) => o.value) : p.options[0].value;
        if (s.pending.error) {
          const n = (attempts.get(key) ?? 0) + 1;
          attempts.set(key, n);
          if (n === 1) v = Array.isArray(v) ? v[0] : [v];
          else {
            const k = n - 2;
            const len = p.options.length;
            if (p.min > 1) v = Array.from({ length: p.min }, (_, i) => p.options[(k + i) % len].value);
            else { const opt = p.options[Math.floor(k / 2) % len]?.value; v = k % 2 === 0 ? opt : [opt]; }
          }
        }
        return answerCmd(s, v);
      }
      // Activations the Bagooska Defense lock would negate are never considered (their cost would be wasted).
      const moves = withoutLocked(s, me, legalMoves(s, me));
      const c: C = { s, me, opp: other(me), moves };
      if (s.window) {
        if (s.window.player !== me) return { type: 'pass' };
        const m = respond(c);
        return m ? m.cmd : { type: 'pass' };
      }
      if (s.turnPlayer !== me || !isOpen(s)) return { type: 'pass' };
      return ownTurn(c);
    },
  };
}

export const ladrAI: AI = createLadrAI();

