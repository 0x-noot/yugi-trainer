/**
 * M3 Elfnote AI — its own open game state (Main Phase / Battle Phase). An ordered list of line steps from the verified
 * combo map (Lines 1–3, the going-second Junora line and the breakers). Each step checks the current state, so when a
 * step is negated or a card is missing the next applicable step takes over (branching emerges from the order).
 * When no step applies, a greedy 1-ply search over the remaining legal moves picks the best board improvement.
 */
import type { Command, GameState, PlayerId } from '../../engine/types';
import { legalMoves, type LegalMove } from '../../engine/legal';
import { apply } from '../../engine/commands';
import { validateSynchro } from '../../engine/summon';
import {
  faceUpMonsters, fieldMonsters, allFieldCards, spellTrapsControlled, currentAtk, currentDef, other, isTunerNow, raceOf, attributeOf, freeMainZones, usableExtraZones,
  summonableZones, levelOf,
} from '../../engine/state';
import { effectsNegated } from '../../engine/continuous';
import { getCard } from '../../cards';
import {
  ID, CENTER, dataOf, isElfnoteCard, isElfnoteMonster, inHand, inDeck, inExtra, onField, centerFree, freeMMZ, freeSTZ, whUp,
  used, actMove, actMoveOfCard, procMove, keepValue, oppCardValue, boardValue, centerJuneReady, lv, isCenter, DEAD_IF_BOARD, myMonsterValue,
} from './know';
import { withoutLocked, attackRisk } from '../primite';
import { needTuner, fortunaWanted, welcomePlan, reginaCost, junoraWanted, answerPrompt } from './decisions';

interface K { s: GameState; p: PlayerId; o: PlayerId; moves: LegalMove[]; first: boolean; oppCards: number }
type Rule = (k: K) => Command | null;
const cmd = (m: LegalMove | undefined | null): Command | null => (m ? m.cmd : null);

// ---------------------------------------------------------------------------------------------------------------- helpers
function nsCmd(s: GameState, p: PlayerId, uid: string, wantCenter: boolean): Command | null {
  const free = freeMainZones(s, p).map((z) => z.index!);
  if (!free.length) return null;
  const zone = wantCenter ? (free.includes(CENTER) ? CENTER : null) : (free.find((i) => i !== CENTER) ?? free[0]);
  if (zone === null) return null;
  return { type: 'normalSummon', uid, zone, position: 'attack' };
}
/** A Synchro Summon command (engine procedure) for `synchroId` with the given materials, into the preferred zone. */
function synchroCmd(s: GameState, p: PlayerId, synchroId: string, mats: string[], wantCenter = false): Command | null {
  const uid = inExtra(s, p, synchroId);
  if (!uid || validateSynchro(s, p, uid, mats) !== null) return null;
  const zones = [...summonableZones(s, p, { fromExtra: true, needsLink: false }), ...mats.map((m) => s.cards[m].loc).filter((l) => l.zone === 'mmz' || (l.zone === 'emz' && usableExtraZones(s, p).length === 0))];
  const centerZ = zones.find((z) => z.zone === 'mmz' && z.index === CENTER);
  const emz = zones.find((z) => z.zone === 'emz');
  const nonCenter = zones.find((z) => z.zone === 'mmz' && z.index !== CENTER);
  const zone = (wantCenter ? centerZ : undefined) ?? emz ?? nonCenter ?? zones[0];
  if (!zone) return null;
  return { type: 'synchroSummon', uid, materials: mats, zone };
}
const eppOnField = (s: GameState, p: PlayerId) => faceUpMonsters(s, p).filter((m) => m.cardId === ID.epp);
/** Level-6 non-Tuners I can spare as Synchro Material (their main effects are spent), best first. */
function spareScore(s: GameState, p: PlayerId, u: string): number {
  const c = s.cards[u]; const id = c.cardId;
  if (isTunerNow(s, u) || lv(s, u) !== 6) return 99;
  if (id === ID.tinia) return used(s, p, ID.tinia, 'm3-tinia-place') || whUp(s, p) ? 1 : 20;
  if (id === ID.regina) return used(s, p, ID.regina, 'm3-regina-deck') ? 2 : 20;
  const centerPenalty = isCenter(c) ? 10 : 0;
  if (id === ID.lucina) return 9 + centerPenalty;
  if (id === ID.fortuna) return (fortunaWanted(s, p) || !used(s, p, ID.fortuna, 'm3-fortuna-place') ? 20 : 9.5) + centerPenalty;
  if (id === ID.junoldo) return 20;
  if (dataOf(s, u).monsterKind === 'synchro') return 12;
  return 5 + centerPenalty;
}
function spareLv6(s: GameState, p: PlayerId): string[] {
  return faceUpMonsters(s, p).map((m) => ({ u: m.uid, v: spareScore(s, p, m.uid) })).filter((x) => x.v < 15).sort((a, b) => a.v - b.v).map((x) => x.u);
}
const reginaTargetsInDeck = (s: GameState, p: PlayerId) => s.players[p].deck.some((u) => isElfnoteMonster(dataOf(s, u)) && dataOf(s, u).id !== ID.regina);
const reginaCostCands = (s: GameState, p: PlayerId, reg: string) => [
  ...s.players[p].hand.filter((u) => u !== reg && isElfnoteCard(dataOf(s, u))),
  ...allFieldCards(s, p).filter((c) => c.faceUp && isElfnoteCard(getCard(c.cardId))).map((c) => c.uid),
];

// ================================================================================================================ rules
/** Going second: clear the backrow / board with Spells before committing monsters. */
const breakerSpells: Rule = ({ s, p, o, moves }) => {
  const oppST = spellTrapsControlled(s, o).length;
  const oppMon = fieldMonsters(s, o);
  const harpies = actMoveOfCard(moves, s, 'harpies-feather-duster');
  if (harpies && oppST >= 2) return harpies.cmd;
  const storm = actMoveOfCard(moves, s, 'lightning-storm');
  if (storm && oppST >= 2) return storm.cmd;
  const sloth = actMove(moves, 'm3-pot-of-sloth');
  if (sloth && allFieldCards(s, o).length >= 2) return sloth.cmd;
  const gate = actMove(moves, 'm3-illusion-gate');
  if (gate && s.players[p].lp >= 3000 && oppMon.reduce((a, m) => a + oppCardValue(s, m.uid), 0) >= 4) return gate.cmd;
  const santa = actMove(moves, 'm3-santa-claws');
  if (santa && oppMon.some((m) => oppCardValue(s, m.uid) >= 3.5) && freeMainZones(s, o).length + 1 > 0) return santa.cmd;
  const ttt = actMoveOfCard(moves, s, 'triple-tactics-talent');
  if (ttt) return ttt.cmd;
  return null;
};
/** Line 3 start: Normal Summon Medius (Special Summon EPP, or Junoldo for Junora going second). */
const nsMedius: Rule = ({ s, p }) => {
  const u = inHand(s, p, ID.medius);
  if (!u || s.players[p].normalSummonUsed || used(s, p, ID.medius, 'm3-medius-pp') || freeMMZ(s, p) < 2) return null;
  if (!inDeck(s, p, ID.epp) && !inDeck(s, p, ID.junoldo)) return null;
  return nsCmd(s, p, u, false);
};
/** Line 3: EPP + Medius → T.G. Hyper Librarian (EPP's GY search then fetches Lucina). */
const librarian: Rule = ({ s, p }) => {
  const epp = eppOnField(s, p)[0]; const med = onField(s, p, ID.medius, true)[0];
  if (!epp || !med || used(s, p, ID.epp, 'm3-epp-search') || centerJuneReady(s, p)) return null;
  return synchroCmd(s, p, ID.librarian, [epp.uid, med.uid]);
};
/** Going second: Junoldo → Junora (negate all their face-up cards). */
const junoldoJunora: Rule = ({ s, p, moves }) => {
  const m = actMove(moves, 'm3-junoldo-junora');
  if (!m) return null;
  const c = s.cards[m.uid!];
  if (isCenter(c) && whUp(s, p)) return null;
  return junoraWanted(s, p) || allFieldCards(s, other(p)).length === 0 ? m.cmd : null;
};
/** Vidolium → Terminus → Medius, only when the hand has no better starter. */
function hasStarter(s: GameState, p: PlayerId): boolean {
  const ns = !s.players[p].normalSummonUsed;
  if (inHand(s, p, ID.lucina) || inHand(s, p, ID.tinia) || inHand(s, p, ID.fortuna)) return true;
  if (inHand(s, p, ID.medius) && ns) return true;
  if (inHand(s, p, ID.welcome) && s.players[p].hand.some((u) => dataOf(s, u).cardType === 'monster')) return true;
  const reg = inHand(s, p, ID.regina);
  if (reg && reginaCostCands(s, p, reg).length) return true;
  return false;
}
const vidolium: Rule = ({ s, p, moves }) => {
  const pend = actMove(moves, 'm3-vidolium-pend');
  if (pend) return pend.cmd;
  const u = inHand(s, p, ID.vidolium);
  if (!u || used(s, p, ID.vidolium, 'm3-vidolium-pend') || hasStarter(s, p) || (inHand(s, p, ID.terminus) && !used(s, p, ID.terminus, 'm3-terminus'))) return null;
  return cmd(moves.find((m) => m.kind === 'scale' && m.uid === u));
};
const terminus: Rule = ({ s, p, moves }) => {
  const m = actMove(moves, 'm3-terminus');
  if (!m || s.players[p].normalSummonUsed || inHand(s, p, ID.medius) || !inDeck(s, p, ID.medius)) return null;
  if (hasStarter(s, p) && !inHand(s, p, ID.regina)) return null;
  return m.cmd;
};
/** Put a Level 6 Elfnote in the center by its own procedure (Lucina first: it searches). */
const centerSS: Rule = ({ s, p, moves }) => {
  if (!centerFree(s, p)) return null;
  const lu = procMove(moves, 'm3-lucina-center');
  if (lu) return lu.cmd;
  const ti = procMove(moves, 'm3-tinia-center');
  if (ti && !whUp(s, p) && !used(s, p, ID.tinia, 'm3-tinia-place')) return ti.cmd;
  const fo = procMove(moves, 'm3-fortuna-center');
  if (fo && fortunaWanted(s, p)) return fo.cmd;
  // An EPP is waiting for a center target: any Level 6 Elfnote will do.
  if (eppOnField(s, p).length && !used(s, p, ID.epp, 'm3-epp-level')) return cmd(ti ?? fo);
  return null;
};
/** Line 2: Normal Summon Regina to the center (only if something can be Tributed: Regina is Level 6). */
const nsRegina: Rule = ({ s, p, moves }) => {
  const u = inHand(s, p, ID.regina);
  if (!u || s.players[p].normalSummonUsed || !centerFree(s, p) || used(s, p, ID.regina, 'm3-regina-deck') || !reginaTargetsInDeck(s, p)) return null;
  const m = moves.find((x) => x.kind === 'summon' && x.uid === u);
  if (!m || /Tribute/.test(m.label)) return null;
  return nsCmd(s, p, u, true);
};
const lucinaSearch: Rule = ({ moves }) => cmd(actMove(moves, 'm3-lucina-search'));
/** Regina from the hand: pay with the spent center Elfnote (so Regina lands in the center) or a spare Elfnote card. */
const reginaHand: Rule = ({ s, p, moves }) => {
  const m = actMove(moves, 'm3-regina-hand');
  if (!m || used(s, p, ID.regina, 'm3-regina-deck') || !reginaTargetsInDeck(s, p)) return null;
  // After the June Pride turn, Regina stays in hand for the opponent's turn (re-deploy).
  if (used(s, p, ID.june, 'm3-june-pride') && !centerFree(s, p)) return null;
  const cands = reginaCostCands(s, p, m.uid!);
  const cost = reginaCost(s, p, m.uid!, cands);
  if (!cost) return null;
  const c = s.cards[cost];
  const landsInCenter = centerFree(s, p) || isCenter(c);
  if (!landsInCenter) return null;
  // Do not throw away an unused searcher/placer in the center.
  if (isCenter(c) && c.cardId === ID.lucina && !used(s, p, ID.lucina, 'm3-lucina-search')) return null;
  return m.cmd;
};
const tiniaPlace: Rule = ({ s, p, moves }) => (whUp(s, p) ? null : cmd(actMove(moves, 'm3-tinia-place')));
const activateWelcome: Rule = ({ s, p, moves }) => {
  if (whUp(s, p)) return null;
  const m = actMove(moves, 'm3-welcome-activate');
  if (!m) return null;
  if (s.cards[m.uid!].loc.zone !== 'hand') return m.cmd;
  // Only when Tinia cannot place it this turn.
  if (onField(s, p, ID.tinia).length && !used(s, p, ID.tinia, 'm3-tinia-place') && inDeck(s, p, ID.welcome)) return null;
  return welcomePlan(s, p) ? m.cmd : null;
};
const welcomeSummon: Rule = ({ s, p, moves }) => {
  const m = actMove(moves, 'm3-welcome-summon');
  if (!m) return null;
  const plan = welcomePlan(s, p);
  if (!plan) return null;
  if (plan.target === ID.epp && !needTuner(s, p)) return null;
  return m.cmd;
};
const nsEPP: Rule = ({ s, p }) => {
  const u = inHand(s, p, ID.epp);
  if (!u || s.players[p].normalSummonUsed || !needTuner(s, p) || used(s, p, ID.epp, 'm3-epp-level') || !centerJuneReady(s, p) || !inExtra(s, p, ID.june)) return null;
  return nsCmd(s, p, u, false);
};
const eppQuick: Rule = ({ s, p, moves }) => {
  const m = actMove(moves, 'm3-epp-level');
  if (!m || !centerJuneReady(s, p) || !inExtra(s, p, ID.june)) return null;
  if (used(s, p, ID.june, 'm3-june-pride') && inExtra(s, p, ID.strelitzia) && !used(s, p, ID.strelitzia, 'm3-strelitzia')) return null;
  return m.cmd;
};
const junePride: Rule = ({ moves }) => cmd(actMove(moves, 'm3-june-pride'));
const fortunaPlace: Rule = ({ moves }) => cmd(actMove(moves, 'm3-fortuna-place'));
const mediusRevive: Rule = ({ s, p, moves }) => {
  const m = actMove(moves, 'm3-medius-revive');
  if (!m || !freeMMZ(s, p)) return null;
  const dead = s.players[p].hand.some((u) => dataOf(s, u).cardType === 'monster' && keepValue(s, p, u) <= 2);
  return dead ? m.cmd : null;
};
/** EPP + a spent Level 6 → Strelitzia (it revives the other EPP for Crystal Wing). Going second: a breaker instead. */
const synchro7: Rule = ({ s, p, oppCards }) => {
  const epp = eppOnField(s, p).find((m) => !m.mem?.m3Lv);
  if (!epp) return null;
  const spare = spareLv6(s, p).filter((u) => spareScore(s, p, u) <= 10);
  if (!spare.length) return null;
  const x = spare[0];
  const oppST = spellTrapsControlled(s, other(p)).length;
  if (oppCards > 0) {
    if (oppST >= 2 && raceOf(s, x) === 'Spellcaster') { const c = synchroCmd(s, p, ID.arcanite, [epp.uid, x]); if (c) return c; }
    if (oppST >= 1) { const c = synchroCmd(s, p, ID.pegasus, [epp.uid, x]); if (c) return c; }
  }
  if (inExtra(s, p, ID.strelitzia) && !used(s, p, ID.strelitzia, 'm3-strelitzia')) {
    const revive = [...s.players[p].gy, ...s.players[p].hand].some((u) => isElfnoteMonster(dataOf(s, u)) && (dataOf(s, u).level ?? 99) <= 6);
    if (revive) { const c = synchroCmd(s, p, ID.strelitzia, [epp.uid, x]); if (c) return c; }
  }
  if (spareScore(s, p, x) <= 5 && !faceUpMonsters(s, p).some((m) => m.cardId === ID.strelitzia && !used(s, p, ID.strelitzia, 'm3-strelitzia'))) {
    const c = synchroCmd(s, p, ID.dawn, [epp.uid, x]); if (c) return c;
  }
  return null;
};
const strelitziaQuick: Rule = ({ moves }) => cmd(actMove(moves, 'm3-strelitzia'));
/** EPP + a spent Synchro (Strelitzia) → Crystal Wing (or Accel Synchro Stardust). */
const synchro8: Rule = ({ s, p }) => {
  const epp = eppOnField(s, p).find((m) => !m.mem?.m3Lv);
  if (!epp) return null;
  const syn = faceUpMonsters(s, p).filter((m) => dataOf(s, m.uid).monsterKind === 'synchro' && lv(s, m.uid) === 7 && !isTunerNow(s, m.uid));
  const spent = syn.filter((m) => m.cardId !== ID.strelitzia || used(s, p, ID.strelitzia, 'm3-strelitzia'));
  for (const x of spent) {
    const c = synchroCmd(s, p, ID.crystalWing, [epp.uid, x.uid]) ?? synchroCmd(s, p, ID.accel, [epp.uid, x.uid]);
    if (c) return c;
  }
  return null;
};
/** Line 3 finisher: a LIGHT/DARK Level 6 + Medius (DARK Level 4) → Chaos Angel into the center. */
const chaosAngel: Rule = ({ s, p }) => {
  if (!inExtra(s, p, ID.chaosAngel)) return null;
  const mons = faceUpMonsters(s, p).filter((m) => { const a = attributeOf(s, m.uid); return (a === 'LIGHT' || a === 'DARK') && !isTunerNow(s, m.uid) && dataOf(s, m.uid).monsterKind !== 'synchro'; });
  const med = mons.find((m) => m.cardId === ID.medius);
  const six = mons.filter((m) => lv(s, m.uid) === 6 && m.cardId !== ID.junoldo && (m.cardId !== ID.fortuna || used(s, p, ID.fortuna, 'm3-fortuna-place')));
  if (!med || !six.length) return null;
  return synchroCmd(s, p, ID.chaosAngel, [six[0].uid, med.uid], true);
};
/** Going second: removal from the Extra Deck monsters on the field. */
const fieldBreakers: Rule = ({ s, p, o, moves }) => {
  if (!allFieldCards(s, o).length) return null;
  for (const id of ['m3-arcanite-destroy', 'm3-pegasus-destroy']) { const m = actMove(moves, id); if (m) return m.cmd; }
  const peg = actMoveOfCard(moves, s, ID.pegasus, (m) => m.effect?.kind === 'ignition');
  if (peg) return peg.cmd;
  const arch = actMove(moves, 'm3-archethys-destroy');
  if (arch && s.players[p].hand.filter((u) => keepValue(s, p, u) <= 3).length >= 2 && allFieldCards(s, o).some((c) => oppCardValue(s, c.uid) >= 3)) return arch.cmd;
  const rose = actMove(moves, 'm3-black-rose-atk0');
  if (rose && s.turn > 1 && s.phase === 'main1') return rose.cmd;
  return null;
};
/** Going second with a spare Tuner: Black Rose Dragon wipes the board when the opponent has more to lose. */
const blackRose: Rule = ({ s, p, o }) => {
  const epp = eppOnField(s, p).find((m) => !m.mem?.m3Lv);
  if (!epp || !inExtra(s, p, ID.blackRose)) return null;
  const theirs = allFieldCards(s, o).reduce((a, c) => a + oppCardValue(s, c.uid), 0);
  const mine = allFieldCards(s, p).filter((c) => !(isCenter(c) && whUp(s, p))).reduce((a, c) => a + 1 + (c.faceUp ? currentAtk(s, c.uid) / 1000 : 0), 0);
  if (theirs < 5 || theirs < mine + 2) return null;
  const spare = spareLv6(s, p);
  return spare.length ? synchroCmd(s, p, ID.blackRose, [epp.uid, spare[0]]) : null;
};
/** Set Traps (side Solemns), and Called by the Grave going into the opponent's turn. */
const setCards: Rule = ({ s, p, moves }) => {
  if (!freeSTZ(s, p)) return null;
  for (const m of moves) {
    if (m.kind !== 'set' || !m.uid) continue;
    const d = dataOf(s, m.uid);
    if (d.cardType === 'trap' || d.id === 'called-by-the-grave') return m.cmd;
  }
  return null;
};
/** Rhapsodia on my own turn: revive an Elfnote to extend (cost: a dead card), only if nothing better remains. */
const rhapsodiaOwn: Rule = ({ s, p, moves }) => {
  const m = actMove(moves, 'm3-rhapsodia-revive');
  if (!m || s.turn === 1) return null;
  const dead = s.players[p].hand.some((u) => dataOf(s, u).cardType === 'monster' && keepValue(s, p, u) <= 1);
  return dead && allFieldCards(s, other(p)).some((c) => c.faceUp && oppCardValue(s, c.uid) >= 3) ? m.cmd : null;
};

const MAIN_RULES: Rule[] = [
  breakerSpells, nsMedius, librarian, junoldoJunora, vidolium, terminus, centerSS, nsRegina, lucinaSearch, reginaHand, tiniaPlace, activateWelcome,
  nsEPP, welcomeSummon, eppQuick, junePride, fortunaPlace, mediusRevive, synchro8, synchro7, strelitziaQuick, chaosAngel, blackRose, fieldBreakers,
  rhapsodiaOwn,
];

// ================================================================================================================ greedy fallback
/** Play `cmd` and answer its prompts with this AI's answers; returns the resulting state (or null if illegal). */
export function simulate(s: GameState, p: PlayerId, c: Command, maxPrompts = 12): GameState | null {
  let x = apply(s, c);
  for (let i = 0; i < maxPrompts && x.pending && x.pending.prompt.player === p; i++) {
    const v = answerPrompt(x, p, x.pending.prompt);
    x = apply(x, { ...x.pending.cmd, choices: [...(x.pending.cmd.choices ?? []), v] } as Command);
  }
  if (x.lastError || x.pending) return null;
  return x;
}
function greedy(k: K): Command | null {
  const { s, p, moves } = k;
  const base = boardValue(s, p);
  const cands = moves.filter((m) => {
    if (m.kind === 'synchro') return true;
    if (m.kind === 'summon') return !/Tribute/.test(m.label) && m.uid !== undefined && (dataOf(s, m.uid).atk ?? 0) >= 1500 && !isHandTrap(s, m.uid);
    if (m.kind === 'activate' && m.effect) {
      const e = m.effect; const d = dataOf(s, m.uid!);
      if (DEAD_IF_BOARD.includes(d.id) || isHandTrap(s, m.uid!) || GREEDY_SKIP.includes(e.id)) return false;
      if (e.kind === 'trigger' || e.kind === 'spell' || e.kind === 'trap') return false;
      const tags = typeof e.tags === 'function' ? [] : e.tags;
      return (e.kind === 'ignition' || e.kind === 'pendulum' || (e.kind === 'quick' && s.cards[m.uid!].loc.zone !== 'hand')) && tags.some((x) => x === 'destroy' || x === 'specialSummon' || x === 'search' || x === 'draw' || x === 'banish');
    }
    return false;
  }).slice(0, 14);
  let bestC: Command | null = null; let bestV = base + 0.35;
  for (const m of cands) {
    const x = simulate(s, p, m.cmd);
    if (!x) continue;
    const v = boardValue(x, p);
    if (v > bestV) { bestV = v; bestC = m.cmd; }
  }
  return bestC;
}
/** Effects the greedy fallback never plays on its own (they are timing cards handled by the rules/response logic). */
const GREEDY_SKIP = ['m3-lucina-switch', 'm3-tinia-switch', 'm3-fortuna-switch', 'm3-regina-hand', 'm3-rhapsodia-revive', 'm3-crystal-wing', 'm3-dawn-negate', 'm3-stardust-negate', 'm3-junora-columns', 'm3-accel-quick'];
const HAND_TRAPS = ['ash-blossom-and-joyous-spring', 'ghost-ogre-and-snow-rabbit', 'ghost-belle-and-haunted-mansion', 'effect-veiler', 'droll-and-lock-bird', 'fydraulis-harmonia', 'nibiru-the-primal-being', 'bystial-magnamhut'];
const isHandTrap = (s: GameState, uid: string) => HAND_TRAPS.includes(s.cards[uid].cardId) && s.cards[uid].loc.zone === 'hand';

// ================================================================================================================ battle
function effAtkVs(s: GameState, a: string, t: string | null): number {
  let atk = currentAtk(s, a);
  if (t && s.cards[a].cardId === ID.crystalWing && s.cards[t].faceUp && levelOf(s, t) >= 5) atk += currentAtk(s, t);
  return atk;
}
export function battleMove(s: GameState, p: PlayerId, moves: LegalMove[]): Command | null {
  const attacks = moves.filter((m) => m.kind === 'attack');
  let bestM: LegalMove | null = null; let bestV = 0; let bestRisk = -Infinity;
  const battleSafe = faceUpMonsters(s, p).some((m) => m.cardId === ID.chaosAngel && !effectsNegated(s, m) && (m.summonMaterials ?? []).some((id) => getCard(id).attribute === 'DARK'));
  for (const m of attacks) {
    const a = m.uid!; const t = (m.cmd as { target: string | null }).target;
    let v = 0;
    if (t === null) v = 1 + currentAtk(s, a) / 1000;
    else {
      const tc = s.cards[t];
      const atk = effAtkVs(s, a, t);
      if (!tc.faceUp) v = atk >= 2000 ? 0.8 : 0;
      else {
        const val = tc.position === 'attack' ? currentAtk(s, t) : currentDef(s, t);
        if (atk > val) v = 1.5 + oppCardValue(s, t) + (tc.position === 'attack' ? (atk - val) / 2000 : 0);
        else if (atk === val && tc.position === 'attack' && oppCardValue(s, t) > 2.5 && !battleSafe) v = 0.5;
        else if (battleSafe && tc.position === 'attack' && atk < val) v = 0;
      }
    }
    if (v <= 0) continue;
    // Live Set cards (Storming Mirror Force, Magic Cylinder): never into a lethal Cylinder; the smallest attacker first.
    const risk = attackRisk(s, p, a, t, (u) => myMonsterValue(s, u));
    if (risk === -Infinity) continue;
    if (risk > bestRisk || (risk === bestRisk && v > bestV)) { bestRisk = risk; bestV = v; bestM = m; }
  }
  return bestM ? bestM.cmd : null;
}

// ================================================================================================================ entry
export function openMove(s: GameState, p: PlayerId): Command {
  // Activations the Bagooska Defense lock would negate are never played (their cost would be wasted).
  const moves = withoutLocked(s, p, legalMoves(s, p));
  const k: K = { s, p, o: other(p), moves, first: s.turn === 1, oppCards: allFieldCards(s, other(p)).length };
  if (s.phase === 'main1' || s.phase === 'main2') {
    for (const r of MAIN_RULES) { const c = r(k); if (c) return c; }
    const g = greedy(k);
    if (g) return g;
    if (s.phase === 'main1' && s.turn > 1 && faceUpMonsters(s, p).some((m) => m.position === 'attack' && !m.cannotAttack)) return { type: 'nextPhase' };
    const set = setCards(k);
    if (set) return set;
    return { type: 'endTurn' };
  }
  if (s.phase === 'battle') return battleMove(s, p, moves) ?? { type: 'nextPhase' };
  if (s.phase === 'end') return { type: 'endTurn' };
  return { type: 'nextPhase' };
}

