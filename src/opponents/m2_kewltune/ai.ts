/**
 * M2 Kewl Tune — the opponent AI (`decide(state, player) -> Command`).
 *
 * Own Main Phase: board breakers (going second) → Pot of Prosperity → JJ → Normal Summon the starter (Cue first) →
 * extenders (Genesis, Over Tuning, Synchro Overtake, JJ's Tribute effect, each only if the Synchro search says it
 * improves the end board) → Synchro Summons / Kewl Tune Synchro chosen by the search (model.ts) → greedy fallback over
 * the remaining legal commands → Set Kewl Tune Synchro / Impermanence / F&V / side Counter Traps → Battle.
 * Opponent's turn and responses: hand traps on searches / Deck summons / GY plays / on-field monster effects, B2B /
 * Remix / Clip / Loudness War / Kewl Tune Synchro / Zalen when the search finds removal. Stateless and deterministic.
 * Versus Primite Traps (../primite.ts): a Defense-Position Bagooska is switched off first (Impermanence, F&V, RS);
 * no own monster effect is fed into the Bagooska lock; attacks never walk into a lethal Magic Cylinder and the smallest
 * monster attacks first into live Set cards; Counter Traps (side) are kept for Torrential Tribute, Dark Ruler No More,
 * Primite Drillbeam and the like.
 */
import { getCard } from '../../cards';
import type { Command, GameState, PlayerId, Prompt, PromptOption } from '../../engine/types';
import { answerCmd, defaultAnswer, isMultiPrompt, type AI } from '../../engine/ai';
import { apply, isOpen } from '../../engine/commands';
import { legalMoves, type LegalMove } from '../../engine/legal';
import {
  other, fieldMonsters, faceUpMonsters, allFieldCards, spellTrapsControlled, currentAtk, currentDef, isOnField, inMonsterZone,
} from '../../engine/state';
import { P, bagooskaLock, withoutLocked, attackRisk } from '../primite';
import { cannotBeDestroyed } from '../../engine/continuous';
import { jjActive, synchroError } from '../../engine/effects/opp/m2_kewltune';
import { ID, abstractState, search, staticValue, applyMove, usedHopt, fieldValue, handValue, planDecision, type AMove } from './model';
import {
  jjOptions, overTuningOptions, overtakeOptions, b2bOptions, remixOptions, clipGain, ktsAddOptions, best, stateWith, valueWith,
} from './plan';
import { threat, bestTarget, linkValue, boardValue } from './values';

const JJ_NS_USED = 'm2:jjNS';
type Moves = LegalMove[];
const byEff = (moves: Moves, id: string, s?: GameState, zone?: string) => moves.find((m) => m.effect?.id === id && (!zone || (s && s.cards[m.uid!].loc.zone === zone)));
const byCardEff = (moves: Moves, cardId: string) => moves.find((m) => m.effect?.cardId === cardId);
const inHand = (s: GameState, p: PlayerId, id: string) => s.players[p].hand.some((u) => s.cards[u].cardId === id);
const isMain = (s: GameState) => s.phase === 'main1' || s.phase === 'main2';
const SRC = (p: PlayerId) => ({ player: p, activated: true, targets: true, monsterEffect: true });
/** Opposing monsters that lock the AI out of its plays (a Defense-Position Bagooska, TY-PHON). */
const LOCKERS = ['super-starslayer-ty-phon-sky-crisis'];

// =================================================================================================================
// Entry point
// =================================================================================================================
const cache = new WeakMap<GameState, Map<PlayerId, Command>>();
/** Internal errors caught by `decide` (the AI then falls back to a safe command); inspected by the checks. */
export const aiErrors: string[] = [];
export const kewlTuneAI: AI = {
  id: 'm2-kewl-tune',
  decide(s, p) {
    const c = cache.get(s)?.get(p);
    if (c) return c;
    let cmd: Command;
    // One decision = one search budget with iterative deepening (model.ts): deterministic and bounded (≤ 300 ms).
    try { cmd = planDecision(() => decideInner(s, p)); } catch (e) {
      if (aiErrors.length < 50) aiErrors.push(String((e as Error)?.stack ?? e).slice(0, 400));
      cmd = s.pending ? answerCmd(s, defaultAnswer(s.pending.prompt)) : s.window ? { type: 'pass' } : { type: 'endTurn' };
    }
    if (!cache.has(s)) cache.set(s, new Map());
    cache.get(s)!.set(p, cmd);
    return cmd;
  },
};
function decideInner(s: GameState, p: PlayerId): Command {
  if (s.pending) return s.pending.prompt.player === p ? answerCmd(s, answerPrompt(s, p, s.pending.prompt)) : { type: 'pass' };
  if (s.window) return s.window.player === p ? windowMove(s, p) ?? { type: 'pass' } : { type: 'pass' };
  if (!isOpen(s) || s.turnPlayer !== p) return { type: 'pass' };
  return ownTurn(s, p);
}

// =================================================================================================================
// Own turn
// =================================================================================================================
function ownTurn(s: GameState, p: PlayerId): Command {
  if (isMain(s)) {
    const m = mainPhaseMove(s, p);
    if (m) return m;
    if (s.phase === 'main1' && s.turn > 1 && wantsBattle(s, p)) return { type: 'nextPhase' };
    return { type: 'endTurn' };
  }
  if (s.phase === 'battle') return battleMove(s, p) ?? { type: 'nextPhase' };
  if (s.phase === 'end') return { type: 'endTurn' };
  return { type: 'nextPhase' };
}
function isLastMain(s: GameState, p: PlayerId): boolean { return s.phase === 'main2' || s.turn === 1 || !wantsBattle(s, p); }

export function mainPhaseMove(s: GameState, p: PlayerId): Command | null {
  const moves = withoutLocked(s, p, legalMoves(s, p));
  const o = other(p);
  if (allFieldCards(s, o).length > 0) { const b = breakerMove(s, p, moves); if (b) return b; }
  const noAdd = !!s.players[p].flags.noAddFromDeck;
  const pros = byEff(moves, 'prosperity');
  if (pros && s.phase === 'main1' && !noAdd) return pros.cmd;
  const jj = byEff(moves, 'm2-jj-activate', s, 'hand');
  if (jj && !jjActive(s, p)) return jj.cmd;
  return normalSummonMove(s, p, moves) ?? starterSpellMove(s, p, moves) ?? extenderMove(s, p, moves) ?? synchroMove(s, p, moves)
    ?? greedyMove(s, p, moves) ?? (isLastMain(s, p) ? setMove(s, p, moves) : null);
}

// ---------------------------------------------------------------------------------------------------------------
// Going second: remove the board before combo-ing into it
// ---------------------------------------------------------------------------------------------------------------
function stValue(s: GameState, p: PlayerId): number { return spellTrapsControlled(s, other(p)).filter((c) => !cannotBeDestroyed(s, c, 'effect', SRC(p))).reduce((a, c) => a + threat(s, c.uid), 0); }
function atkMonValue(s: GameState, p: PlayerId): number { return fieldMonsters(s, other(p)).filter((m) => m.faceUp && m.position === 'attack' && !cannotBeDestroyed(s, m, 'effect', SRC(p))).reduce((a, m) => a + threat(s, m.uid), 0); }
export function stormMode(s: GameState, p: PlayerId): 'st' | 'monsters' { return stValue(s, p) >= atkMonValue(s, p) ? 'st' : 'monsters'; }
function activeLockers(s: GameState, p: PlayerId): string[] {
  const bag = bagooskaLock(s);
  const lockers = faceUpMonsters(s, other(p)).filter((m) => LOCKERS.includes(m.cardId) && !m.negated).map((m) => m.uid);
  return bag && s.cards[bag].controller !== p ? [bag, ...lockers] : lockers;
}
function breakerMove(s: GameState, p: PlayerId, moves: Moves): Command | null {
  const ls = byEff(moves, 'lightning-storm');
  if (ls && Math.max(stValue(s, p), atkMonValue(s, p)) >= 40) return ls.cmd;
  const hp = byEff(moves, 'harpies');
  if (hp && stValue(s, p) >= 40) return hp.cmd;
  if (activeLockers(s, p).length && s.phase === 'main1') {
    const im = byEff(moves, 'imperm'); if (im) return im.cmd;
    const fv = byCardEff(moves, ID.FV); if (fv && activeLockers(s, p).some((u) => !cannotBeDestroyed(s, s.cards[u], 'effect', SRC(p)))) return fv.cmd;
    const rs = byEff(moves, 'm2-rs-negate'); if (rs) return rs.cmd;
  }
  const fv = byCardEff(moves, ID.FV);
  if (fv) { const t = bestTarget(s, p, allFieldCards(s, other(p)).filter((c) => c.faceUp).map((c) => c.uid), 'destroy'); if (t && threat(s, t) >= 60) return fv.cmd; }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Normal Summons and starters
// ---------------------------------------------------------------------------------------------------------------
function jjNSAvailable(s: GameState, p: PlayerId): boolean { return jjActive(s, p) && !s.players[p].flags.turnMem[JJ_NS_USED]; }
function nsAvailable(s: GameState, p: PlayerId): boolean { return !s.players[p].normalSummonUsed || jjNSAvailable(s, p); }
/** The next Kewl Tune to Normal Summon: Cue (its trigger Special Summons from the Deck), then Mix / Reco (their triggers search). */
function starterPick(s: GameState, p: PlayerId): string | null {
  if (inHand(s, p, ID.CUE) && !usedHopt(s, p, ID.CUE, 'ss')) return ID.CUE;
  if (inHand(s, p, ID.MIX) && !usedHopt(s, p, ID.MIX, 'add')) return ID.MIX;
  if (inHand(s, p, ID.RECO) && !usedHopt(s, p, ID.RECO, 'add')) return ID.RECO;
  return null;
}
function nsMoveFor(s: GameState, p: PlayerId, moves: Moves, cardId: string): LegalMove | undefined {
  const jjm = moves.find((m) => m.kind === 'procedure' && (m.cmd as { procId: string }).procId === `m2-jj-ns:${cardId}`);
  const reg = moves.find((m) => m.kind === 'summon' && m.cmd.type === 'normalSummon' && s.cards[m.uid!].cardId === cardId);
  return jjm ?? reg;
}
function normalSummonMove(s: GameState, p: PlayerId, moves: Moves): Command | null {
  if (!nsAvailable(s, p)) return null;
  const pick = starterPick(s, p);
  if (!pick) return null;
  return nsMoveFor(s, p, moves, pick)?.cmd ?? null;
}
function starterSpellMove(s: GameState, p: PlayerId, moves: Moves): Command | null {
  if (starterPick(s, p) && nsAvailable(s, p)) return null;
  const ov = byEff(moves, 'm2-overtake');
  if (ov) { const b = best(overtakeOptions(s, p)); if (b && b.gain > 1) return ov.cmd; }
  const kts = byEff(moves, 'm2-kts', s, 'hand');
  if (kts && !s.players[p].flags.noAddFromDeck && nsAvailable(s, p) && !starterPick(s, p) && !usedHopt(s, p, ID.CUE, 'ss') && s.players[p].deck.some((u) => s.cards[u].cardId === ID.CUE)) return kts.cmd;
  // A body for Duelist Genesis / Over Tuning / JJ's Tribute effect when no Kewl Tune can be Normal Summoned.
  const followUp = inHand(s, p, ID.GENESIS) || inHand(s, p, ID.OVER_TUNING) || (jjActive(s, p) && !usedHopt(s, p, ID.JJ, 'm2-jj-tribute'));
  if (nsAvailable(s, p) && followUp && !faceUpMonsters(s, p).some((m) => getCard(m.cardId).isTuner)) {
    const cands = [ID.CLIP, ID.VEILER, ID.BELLE, ID.OGRE, ID.ASH].filter((id) => inHand(s, p, id));
    for (const id of cands) { const m = nsMoveFor(s, p, moves, id); if (m) return m.cmd; }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Extenders
// ---------------------------------------------------------------------------------------------------------------
function extenderMove(s: GameState, p: PlayerId, moves: Moves): Command | null {
  const gen = byEff(moves, 'm2-genesis');
  if (gen && !s.players[p].flags.noAddFromDeck) return gen.cmd;
  const ot = byEff(moves, 'm2-over-tuning');
  if (ot) { const b = best(overTuningOptions(s, p)); if (b && b.gain > 1) return ot.cmd; }
  const ov = byEff(moves, 'm2-overtake');
  if (ov) { const b = best(overtakeOptions(s, p)); if (b && b.gain > 1) return ov.cmd; }
  const jji = byEff(moves, 'm2-jj-tribute');
  if (jji) { const b = best(jjOptions(s, p)); if (b && b.gain > 1) return jji.cmd; }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Synchro Summons (and Kewl Tune Synchro) chosen by the search
// ---------------------------------------------------------------------------------------------------------------
export function currentPlan(s: GameState, p: PlayerId): { value: number; base: number; plan: AMove[] } {
  const st = abstractState(s, p);
  const r = search(st, { ownTurn: true });
  return { value: r.value, base: staticValue(st), plan: r.plan };
}
function synchroMove(s: GameState, p: PlayerId, moves: Moves): Command | null {
  const { value, base, plan } = currentPlan(s, p);
  if (!plan.length || value <= base + 0.5) return null;
  const mv = plan[0];
  if (mv.t === 'kts') return byEff(moves, 'm2-kts', s, 'hand')?.cmd ?? null;
  if (mv.t !== 'synchro') return null;
  const ed = s.players[p].extra.find((u) => !s.cards[u].faceUp && s.cards[u].cardId === mv.id);
  if (!ed) return null;
  if (mv.hand) return moves.find((m) => m.kind === 'procedure' && (m.cmd as { procId: string }).procId === `m2-hand-synchro:${mv.id}`)?.cmd ?? null;
  if (synchroError(s, p, ed, mv.mats)) return null;
  return { type: 'synchroSummon', uid: ed, materials: mv.mats };
}

// ---------------------------------------------------------------------------------------------------------------
// Greedy fallback: try the remaining legal commands (passive opponent) and keep the best board-value gain
// ---------------------------------------------------------------------------------------------------------------
const GREEDY_KINDS = new Set(['activate', 'summon', 'synchro', 'xyz', 'link', 'procedure']);
function greedyMove(s: GameState, p: PlayerId, moves: Moves): Command | null {
  const cands = moves.filter((m) => GREEDY_KINDS.has(m.kind) && !(m.effect && ['m2-kts', 'imperm'].includes(m.effect.id) && s.cards[m.uid!].loc.zone !== 'hand')).slice(0, 10);
  if (!cands.length) return null;
  const before = boardValue(s, p);
  let bestCmd: Command | null = null; let bestGain = 6;
  for (const m of cands) {
    const after = rollout(s, p, m.cmd);
    if (!after) continue;
    const g = boardValue(after, p) - before;
    if (g > bestGain) { bestGain = g; bestCmd = m.cmd; }
  }
  return bestCmd;
}
/** Play a command with this AI answering its own prompts/triggers and a passive opponent, until the game is open again. */
export function rollout(s: GameState, p: PlayerId, cmd: Command): GameState | null {
  let x = apply(s, cmd);
  if (x.lastError) return null;
  for (let i = 0; i < 40 && !x.result; i++) {
    if (x.pending) { x = apply(x, answerCmd(x, x.pending.prompt.player === p ? answerPrompt(x, p, x.pending.prompt) : defaultAnswer(x.pending.prompt))); if (x.lastError) return null; continue; }
    if (x.window) {
      if (x.window.player === p && x.window.kind === 'trigger') { const t = legalMoves(x, p).find((m) => m.kind === 'activate'); x = apply(x, t ? t.cmd : { type: 'pass' }); }
      else x = apply(x, { type: 'pass' });
      if (x.lastError) return null;
      continue;
    }
    break;
  }
  return x;
}

// ---------------------------------------------------------------------------------------------------------------
// Sets and battle
// ---------------------------------------------------------------------------------------------------------------
const SET_ORDER = [ID.KTS, ID.IMPERM, 'solemn-judgment', 'solemn-accusation', ID.REFRAMING, ID.FV, 'called-by-the-grave'];
function setMove(s: GameState, p: PlayerId, moves: Moves): Command | null {
  for (const id of SET_ORDER) {
    const m = moves.find((x) => x.kind === 'set' && x.cmd.type === 'setSpellTrap' && s.cards[x.uid!].cardId === id);
    if (m) return m.cmd;
  }
  return null;
}
function attackGain(s: GameState, p: PlayerId, a: string, t: string | null): number {
  const atk = currentAtk(s, a);
  if (t === null) return atk / 100;
  const tc = s.cards[t];
  const canKill = !cannotBeDestroyed(s, tc, 'battle');
  if (!tc.faceUp) return atk >= 2000 ? 10 : -1;
  if (tc.position === 'attack') {
    const ta = currentAtk(s, t);
    if (atk > ta) return (atk - ta) / 100 + (canKill ? threat(s, t) : 0);
    return -1;
  }
  const td = currentDef(s, t);
  return atk > td && canKill ? threat(s, t) : -1;
}
function wantsBattle(s: GameState, p: PlayerId): boolean {
  if (s.turn <= 1) return false;
  const opp = fieldMonsters(s, other(p));
  return faceUpMonsters(s, p).some((m) => m.position === 'attack' && !m.cannotAttack && currentAtk(s, m.uid) > 0 && (opp.length === 0 ? true : opp.some((t) => attackGain(s, p, m.uid, t.uid) > 0)));
}
function battleMove(s: GameState, p: PlayerId): Command | null {
  let bestM: LegalMove | undefined; let bk: [number, number] = [-Infinity, 0];
  for (const m of legalMoves(s, p)) {
    if (m.kind !== 'attack') continue;
    const t = (m.cmd as { target: string | null }).target;
    const g = attackGain(s, p, m.uid!, t);
    if (g <= 0) continue;
    // Live Set cards: never into a lethal Magic Cylinder; the least valuable monster attacks first (bait).
    const risk = attackRisk(s, p, m.uid!, t, (u) => fieldValue(s.cards[u].cardId));
    if (risk === -Infinity) continue;
    if (risk > bk[0] || (risk === bk[0] && g > bk[1])) { bk = [risk, g]; bestM = m; }
  }
  return bestM?.cmd ?? null;
}

// =================================================================================================================
// Windows (priority): triggers, Summon negation, responses, open-state quick effects, attacks
// =================================================================================================================
function windowMove(s: GameState, p: PlayerId): Command | null {
  const w = s.window!;
  const moves = withoutLocked(s, p, legalMoves(s, p)).filter((m) => m.kind !== 'pass');
  if (!moves.length) return null;
  switch (w.kind) {
    case 'trigger': return (moves.find((m) => s.triggers.some((t) => t.uid === m.uid && t.mandatory)) ?? moves.find((m) => triggerWorth(s, p, m)))?.cmd ?? null;
    case 'summon': return summonNegation(s, p, moves);
    case 'response': return responseMove(s, p, moves);
    case 'quick': return quickMove(s, p, moves);
    case 'attack': return attackResponse(s, p, moves);
  }
}
/** Optional triggers are activated unless they cannot achieve anything (every target is protected from destruction). */
function triggerWorth(s: GameState, p: PlayerId, m: LegalMove): boolean {
  const id = m.effect?.id ?? '';
  const o = other(p);
  if (/mix-gy|mix-material/.test(id)) return fieldMonsters(s, o).some((x) => !cannotBeDestroyed(s, x, 'effect', SRC(p)));
  if (/reco-gy|reco-material/.test(id)) return spellTrapsControlled(s, o).some((x) => !cannotBeDestroyed(s, x, 'effect', SRC(p)));
  return true;
}
function summonNegation(s: GameState, p: PlayerId, moves: Moves): Command | null {
  const sm = s.summoning;
  if (!sm) return null;
  const v = Math.max(...sm.uids.map((u) => threat(s, u) || 0), 0);
  const worth = sm.uids.some((u) => [P.BAGOOSKA, P.ZEUS, P.ARC_REBELLION, P.ABSOLUTE, 'super-starslayer-ty-phon-sky-crisis', 'sp-little-knight'].includes(s.cards[u].cardId)) || v >= 70;
  if (!worth) return null;
  for (const id of ['solemn-strike', 'solemn-warning', 'solemn-judgment']) { const m = byEff(moves, id); if (m && (id !== 'solemn-judgment' || s.players[p].lp >= 3000)) return m.cmd; }
  return null;
}
function harmoniaWorth(s: GameState, p: PlayerId): boolean {
  const n = s.players[p].extra.filter((u) => !s.cards[u].faceUp && getCard(s.cards[u].cardId).monsterKind === 'synchro').length;
  return n >= 3 || fieldMonsters(s, other(p)).length > 0;
}
function lwBestTarget(s: GameState, p: PlayerId): number {
  const ps = s.players[p];
  const o = other(p);
  let v = 0;
  const has = (id: string) => ps.gy.some((u) => s.cards[u].cardId === id);
  if (has(ID.MIX)) { const t = bestTarget(s, p, fieldMonsters(s, o).map((m) => m.uid), 'destroy'); if (t) v = Math.max(v, threat(s, t)); }
  if (has(ID.RECO)) { const t = bestTarget(s, p, spellTrapsControlled(s, o).map((c) => c.uid), 'destroy'); if (t) v = Math.max(v, threat(s, t)); }
  if (has(ID.TM)) { const t = bestTarget(s, p, allFieldCards(s, o).map((c) => c.uid)); if (t) v = Math.max(v, threat(s, t)); }
  return v;
}
function responseMove(s: GameState, p: PlayerId, moves: Moves): Command | null {
  const top = s.chain[s.chain.length - 1];
  if (!top) return null;
  const o = other(p);
  const below = s.chain[s.chain.length - 2];
  if (top.controller === p) {
    // Zalen on the opponent's link below ours, unless our own link already negates it (Ash, Belle, Impermanence…).
    const z = byEff(moves, 'm2-zalen-negate');
    if (z && below && below.controller !== p && !below.negated && !top.tags.includes('negate') && linkValue(below) >= 50) return z.cmd;
    return null;
  }
  const v = linkValue(top);
  const z = byEff(moves, 'm2-zalen-negate');
  if (z && below && v >= 50) return z.cmd;
  for (const id of ['m2-reframing', 'solemn-accusation', 'solemn-judgment', 'solemn-strike', 'solemn-warning']) {
    const m = byEff(moves, id);
    if (m && v >= 60 && (id !== 'solemn-judgment' || s.players[p].lp >= 3000)) return m.cmd;
  }
  const ash = byEff(moves, 'ash'); if (ash && v >= 40) return ash.cmd;
  // Called by the Grave (side) on a hand trap / GY effect that is already in the GY.
  const cbg = byEff(moves, 'called-by');
  if (cbg && top.monsterEffect && (top.fromZone === 'hand' || top.fromZone === 'gy') && s.cards[top.uid]?.loc.zone === 'gy' && v >= 50) return cbg.cmd;
  const belle = byEff(moves, 'ghost-belle'); if (belle && v >= 30) return belle.cmd;
  const droll = byEff(moves, 'droll'); if (droll && s.turnPlayer === o && s.phase === 'main1') return droll.cmd;
  for (const id of ['fuwalos', 'purulia']) { const m = byEff(moves, id); if (m && s.turnPlayer === o && s.phase === 'main1') return m.cmd; }
  const harm = byCardEff(moves, ID.HARMONIA); if (harm && harmoniaWorth(s, p)) return harm.cmd;
  const ogre = byEff(moves, 'ghost-ogre');
  if (ogre) { const c = s.cards[top.uid]; if (c && isOnField(c) && !cannotBeDestroyed(s, c, 'effect', SRC(p)) && threat(s, c.uid) >= 40) return ogre.cmd; }
  if (top.monsterEffect && (top.fromZone === 'mmz' || top.fromZone === 'emz') && v >= 40) {
    const c = s.cards[top.uid];
    if (c && inMonsterZone(c) && c.faceUp && !c.negated) { const m = byEff(moves, 'veiler') ?? byEff(moves, 'imperm'); if (m) return m.cmd; }
  }
  const b2b = byEff(moves, 'm2-b2b-revive'); if (b2b) { const b = best(b2bOptions(s, p)); if (b && b.gain >= 15) return b2b.cmd; }
  const lw = byEff(moves, 'm2-lw-apply'); if (lw && v >= 30 && lwBestTarget(s, p) >= 30) return lw.cmd;
  const rx = byEff(moves, 'm2-remix-quick'); if (rx) { const b = best(remixOptions(s, p, rx.uid!)); if (b && b.gain >= 20) return rx.cmd; }
  const kts = byEff(moves, 'm2-kts', s, 'stz'); if (kts && s.turnPlayer === o) { const b = best(ktsAddOptions(s, p, true)); if (b && b.gain - 30 >= 20) return kts.cmd; }
  const rs = byEff(moves, 'm2-rs-negate'); if (rs) { const c = s.cards[top.uid]; if (c && isOnField(c) && c.faceUp && c.controller === o && v >= 50) return rs.cmd; }
  return null;
}
function quickMove(s: GameState, p: PlayerId, moves: Moves): Command | null {
  const o = other(p);
  if (s.turnPlayer !== o) return null;
  const droll = byEff(moves, 'droll'); if (droll && s.phase === 'main1') return droll.cmd;
  for (const id of ['fuwalos', 'purulia']) { const m = byEff(moves, id); if (m && s.phase === 'main1') return m.cmd; }
  const clip = byEff(moves, 'm2-clip-ss'); if (clip && clipGain(s, p, clip.uid!) >= 20) return clip.cmd;
  const fv = byCardEff(moves, ID.FV);
  if (fv) { const t = bestTarget(s, p, allFieldCards(s, o).filter((c) => c.faceUp).map((c) => c.uid), 'destroy'); if (t && threat(s, t) >= 60) return fv.cmd; }
  if (isMain(s)) {
    const lock = activeLockers(s, p).find((u) => s.cards[u].cardId === 'super-starslayer-ty-phon-sky-crisis');
    if (lock && faceUpMonsters(s, p).some((m) => currentAtk(s, m.uid) >= 3000)) { const m = byEff(moves, 'veiler') ?? byEff(moves, 'imperm') ?? byEff(moves, 'm2-rs-negate'); if (m) return m.cmd; }
  }
  const late = s.phase === 'end';
  const rx = byEff(moves, 'm2-remix-quick'); if (rx) { const b = best(remixOptions(s, p, rx.uid!)); if (b && (b.gain >= 40 || (late && b.gain >= 10))) return rx.cmd; }
  const kts = byEff(moves, 'm2-kts', s, 'stz'); if (kts) { const b = best(ktsAddOptions(s, p, true)); if (b && (b.gain - 30 >= 30 || (late && b.gain - 30 >= 5))) return kts.cmd; }
  return null;
}
function attackResponse(s: GameState, p: PlayerId, moves: Moves): Command | null {
  const b = s.battle;
  if (!b || s.turnPlayer === p) return null;
  const a = s.cards[b.attacker];
  if (!a || a.controller === p) return null;
  const big = currentAtk(s, a.uid) >= 2000 && (b.target === null || fieldValue(s.cards[b.target].cardId) >= 40);
  const fv = byCardEff(moves, ID.FV);
  if (fv && big && !cannotBeDestroyed(s, a, 'effect', SRC(p))) return fv.cmd;
  return null;
}

// =================================================================================================================
// Prompts
// =================================================================================================================
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const isUid = (s: GameState, v: unknown): v is string => typeof v === 'string' && !!s.cards[v];
const ownerOf = (s: GameState, u: string) => { const c = s.cards[u]; return isOnField(c) ? c.controller : c.owner; };
function valid(pr: Prompt, v: unknown): boolean {
  const multi = isMultiPrompt(pr);
  if (!multi) return pr.options.some((o) => same(o.value, v));
  return Array.isArray(v) && v.length >= pr.min && v.length <= pr.max && v.every((x) => pr.options.some((o) => same(o.value, x))) && new Set(v.map((x) => JSON.stringify(x))).size === v.length;
}
const optFor = (pr: Prompt, pred: (o: PromptOption) => boolean) => pr.options.find(pred)?.value;
const optCard = (s: GameState, pr: Prompt, id: string) => optFor(pr, (o) => isUid(s, o.value) && s.cards[o.value].cardId === id);
/** Prefer a GY copy (keeps the Deck thick) when the same card is offered from several places. */
const optCardPreferGY = (s: GameState, pr: Prompt, id: string) => optFor(pr, (o) => isUid(s, o.value) && s.cards[o.value].cardId === id && s.cards[o.value].loc.zone === 'gy') ?? optCard(s, pr, id);

export function answerPrompt(s: GameState, p: PlayerId, pr: Prompt): unknown {
  try {
    const v = specificAnswer(s, p, pr);
    if (v !== undefined && valid(pr, v)) return v;
  } catch { /* fall through */ }
  return genericAnswer(s, p, pr);
}
function specificAnswer(s: GameState, p: PlayerId, pr: Prompt): unknown {
  const t = pr.title;
  const ownMain = s.turnPlayer === p && isMain(s);
  // ---- Kewl Tune Cue: which Tuner to Special Summon (the map's lines)
  if (/^Kewl Tune Cue: Special Summon 1 Tuner/.test(t)) {
    const secondNS = !s.players[p].normalSummonUsed || jjNSAvailable(s, p) || (inHand(s, p, ID.JJ) && !jjActive(s, p));
    const order = secondNS || inHand(s, p, ID.KTS) ? [ID.RECO, ID.MIX, ID.CLIP] : [ID.MIX, ID.RECO, ID.CLIP];
    for (const id of order) { const v = optCardPreferGY(s, pr, id); if (v !== undefined) return v; }
    return bestByValue(s, p, pr, (u) => fieldValue(s.cards[u].cardId) - handValue(s.cards[u].cardId) * (s.cards[u].loc.zone === 'hand' ? 1 : 0));
  }
  // ---- Reco / Mix: which Kewl Tune monster to add
  if (/: add 1 "Kewl Tune" monster \(except Level 3\)/.test(t)) {
    const order = inHand(s, p, ID.MIX) ? [ID.CLIP, ID.MIX] : [ID.MIX, ID.CLIP];
    for (const id of order) { const v = optCardPreferGY(s, pr, id); if (v !== undefined) return v; }
    return undefined;
  }
  if (/: add 1 "Kewl Tune" monster \(except Level 2\)/.test(t)) {
    const nsLeft = !s.players[p].normalSummonUsed || jjNSAvailable(s, p);
    const wantCue = nsLeft && !usedHopt(s, p, ID.CUE, 'ss') && !inHand(s, p, ID.CUE) && !faceUpMonsters(s, p).some((m) => m.cardId === ID.CUE);
    for (const id of wantCue ? [ID.CUE, ID.RECO] : [ID.RECO, ID.CUE]) { const v = optCardPreferGY(s, pr, id); if (v !== undefined) return v; }
    return undefined;
  }
  // ---- Searches evaluated by the Synchro search
  if (/^Kewl Tune Track Maker: add 1 "Kewl Tune" card/.test(t)) return bestOption(s, p, pr, (u) => valueWith(s, p, { handAdd: [u] }, ownMain ? {} : { budget: 0 }));
  if (/^Kewl Tune Synchro: add 1/.test(t)) {
    const ns = nsAvailable(s, p) && ownMain && !starterPick(s, p) && !usedHopt(s, p, ID.CUE, 'ss');
    if (ns) { const v = optCard(s, pr, ID.CUE); if (v !== undefined) return v; }
    return bestOption(s, p, pr, (u) => valueWith(s, p, { handAdd: [u] }, ownMain ? { tunerOnly: true } : { budget: 1, tunerOnly: true }));
  }
  if (/^Duelist Genesis: add/.test(t)) {
    const ktsLeft = s.players[p].activatedNames.filter((n) => n === 'Kewl Tune Synchro').length < 2;
    return (ktsLeft && !inHand(s, p, ID.KTS) ? optCard(s, pr, ID.KTS) : undefined) ?? (s.players[p].activatedNames.includes('Synchro Overtake') ? undefined : optCard(s, pr, ID.OVERTAKE)) ?? optCard(s, pr, ID.KTS);
  }
  // ---- Synchro Summons
  if (/you can Synchro Summon/.test(t)) return comboAnswer(s, p, pr, ownMain);
  if (/^Synchro Materials for /.test(t)) return materialsAnswer(s, p, pr);
  if (/Special Summon in which position\?/.test(t)) return positionAnswer(s, p, pr);
  // ---- JJ
  if (/^JJ "Kewl Tune": Tribute 1 Tuner/.test(t)) { const b = best(jjOptions(s, p)); return b?.choice.tribute ?? undefined; }
  if (/^JJ "Kewl Tune": add to your hand or Special Summon/.test(t)) {
    const opts = jjOptions(s, p, true);
    return bestOption(s, p, pr, (_u, o) => { const [mode, u] = String(o.value).split(':'); const id = s.cards[u].cardId; return opts.find((x) => x.choice.id === id && x.choice.mode === mode)?.value ?? -1e9; });
  }
  // ---- Synchro Overtake / Over Tuning
  if (/^Synchro Overtake: reveal/.test(t)) { const b = best(overtakeOptions(s, p)); return b ? optCard(s, pr, b.choice.reveal) : undefined; }
  if (/^Synchro Overtake: add or Special Summon/.test(t)) {
    const opts = overtakeOptions(s, p);
    return bestOption(s, p, pr, (_u, o) => { const [mode, u] = String(o.value).split(':'); return opts.find((x) => x.choice.material === u && x.choice.mode === mode)?.value ?? -1e9; });
  }
  if (/^Over Tuning: Special Summon/.test(t)) { const b = best(overTuningOptions(s, p)); return b?.choice; }
  // ---- Pot of Prosperity
  if (/^Banish how many cards from your Extra Deck/.test(t)) return 3;
  if (/^Banish \d cards from your Extra Deck face-down/.test(t)) return spareExtra(s, pr);
  if (/^Excavated: add 1 card to your hand/.test(t)) return prosperityPick(s, p, pr);
  // ---- Harmonia
  if (/^Fydraulis Harmonia: reveal up to 5/.test(t)) return harmoniaReveal(s, p, pr);
  if (/^Fydraulis Harmonia: send 1 revealed/.test(t)) return optCard(s, pr, ID.MALONG) ?? spareOne(s, pr);
  // ---- B2B / Remix / Clip
  if (/^Kewl Tune B2B: target 1 Tuner/.test(t)) { const b = best(b2bOptions(s, p)); return b ? optFor(pr, (o) => isUid(s, o.value) && s.cards[o.value].cardId === s.cards[b.choice.target].cardId && s.cards[o.value].loc.zone === s.cards[b.choice.target].loc.zone) ?? optCard(s, pr, s.cards[b.choice.target].cardId) : undefined; }
  if (/^Kewl Tune B2B: add it to your hand or Special Summon/.test(t)) {
    const b = best(b2bOptions(s, p).filter((x) => pr.options.some((o) => o.value === x.choice.mode)));
    return b?.choice.mode;
  }
  if (/^Kewl Tune Remix: choose 2/.test(t)) { const b = best(remixOptions(s, p, null)); return b ? [b.choice.add, b.choice.ss] : undefined; }
  if (/^Kewl Tune Remix: which one is added/.test(t)) {
    const ids = pr.options.map((o) => o.value as string);
    const opts = remixOptions(s, p, null).filter((x) => ids.includes(x.choice.add) && ids.includes(x.choice.ss));
    return best(opts)?.choice.add;
  }
  // ---- Loudness War / Zalen / RS / Crackle / Cue
  if (/^Kewl Tune Loudness War: banish 1/.test(t)) return lwChoice(s, p, pr);
  if (/^Zalen the Shackled Dragon: negate which/.test(t)) {
    let bestV: unknown; let bv = -1;
    for (const o of pr.options) { const l = s.chain.find((x) => x.id === o.value); if (!l || l.controller === p) continue; const v = linkValue(l); if (v > bv) { bv = v; bestV = o.value; } }
    return bestV;
  }
  if (/^Kewl Tune RS: banish 1 Tuner/.test(t)) return bestByValue(s, p, pr, (u) => -fieldValue(s.cards[u].cardId) - (s.cards[u].cardId === ID.MIX || s.cards[u].cardId === ID.RECO ? 20 : 0));
  if (/Crackle: banish 1 card from your opponent's Extra Deck/.test(t)) return bestByValue(s, p, pr, (u) => edThreat(s.cards[u].cardId));
  if (/^Kewl Tune Crackle: gain \d+ ATK\?/.test(t)) return true;
  if (/banish 2 cards from it until the End Phase\?$/.test(t)) return true;
  if (/Crackle: banish 2 cards from your opponent's Extra Deck/.test(t)) return pr.options.map((o) => o.value as string).sort((a, b) => edThreat(s.cards[b].cardId) - edThreat(s.cards[a].cardId)).slice(0, 2);
  if (/^Kewl Tune Cue: banish 1 of the excavated/.test(t)) return bestByValue(s, p, pr, (u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'trap' ? 50 : d.cardType === 'spell' ? 40 : 20 + (d.atk ?? 0) / 200; });
  if (/^Kewl Tune Cue: place/.test(t)) return 'bottom';
  // ---- Albion (mine or another module's)
  if (/^Albion the Branded Dragon/.test(t)) {
    const wantSet = s.turnPlayer === p;
    return optFor(pr, (o) => wantSet ? /^Set/i.test(o.label) : /^Add/i.test(o.label)) ?? optFor(pr, (o) => /Fallen/.test(o.label));
  }
  // ---- The Fallen & The Virtuous (mine or another module's)
  if (/Fallen & The Virtuous/.test(t) || /Fallen & The Virtuous/.test(pr.options.map((o) => o.label).join(' '))) {
    if (pr.options.some((o) => o.value === 'destroy')) return 'destroy';
    if (/Extra Deck/.test(t)) return optCard(s, pr, ID.ALBION) ?? optCard(s, pr, ID.ECCLESIA);
  }
  // ---- Lightning Storm / Solemn Accusation / Mannadium Reframing / yes-no
  if (/^Activate 1 of these effects$/.test(t) && pr.options.some((o) => o.value === 'st')) return stormMode(s, p);
  if (pr.options.some((o) => o.value === 1500) && pr.options.some((o) => o.value === 3000)) return 1500;
  if (/^Mannadium Reframing: destroy/.test(t)) return true;
  if (/monster in your opponent's GY/i.test(t)) { const top = s.chain[s.chain.length - 1]; if (top && top.controller !== p && pr.options.some((o) => o.value === top.uid)) return top.uid; }
  // ---- Targets for removal / negation
  if (/Target 1 face-up (monster|card)|Target 1 Effect Monster|Target 1 monster your opponent controls|Target 1 Spell\/Trap your opponent controls|target 1 face-up card|Target 1 card your opponent controls|return 1 card your opponent controls|destroy 1 monster your opponent controls/i.test(t)) return targetAnswer(s, p, pr);
  return undefined;
}

// ---------------------------------------------------------------------------------------------------------------
function bestOption(s: GameState, p: PlayerId, pr: Prompt, score: (uid: string, o: PromptOption) => number): unknown {
  let bv = -Infinity; let pick: unknown;
  for (const o of pr.options) {
    if (o.value === null) continue;
    const u = isUid(s, o.value) ? o.value : '';
    const v = score(u, o);
    if (v > bv + 1e-9) { bv = v; pick = o.value; }
  }
  return pick;
}
function bestByValue(s: GameState, _p: PlayerId, pr: Prompt, score: (uid: string) => number): unknown {
  return bestOption(s, _p, pr, (u) => (u ? score(u) : -1e9));
}
/** In-resolution Synchro: evaluate every offered (Synchro, materials) with the search. */
function comboAnswer(s: GameState, p: PlayerId, pr: Prompt, ownMain: boolean): unknown {
  const fieldNow = new Set(faceUpMonsters(s, p).map((m) => m.uid));
  const handNow = new Set(s.players[p].hand);
  let bestV = -Infinity; let pick: unknown = null;
  const tunerOnly = !/1 Synchro Monster$/.test(pr.title);
  for (const o of pr.options) {
    if (!o.value) continue;
    const c = o.value as { synchro: string; materials: string[] };
    const handMats = new Set((o.hint ?? '').split(',').filter(Boolean));
    const fieldAdd = c.materials.filter((m) => !fieldNow.has(m) && !handMats.has(m));
    const handAdd = c.materials.filter((m) => handMats.has(m) && !handNow.has(m));
    const st = stateWith(s, p, { fieldAdd, handAdd, handRemove: fieldAdd.filter((m) => handNow.has(m)) }, ownMain ? { tunerOnly } : { budget: 1, tunerOnly });
    const before = staticValue(stateWith(s, p, { fieldAdd, handAdd, handRemove: fieldAdd.filter((m) => handNow.has(m)) }, { budget: 0 }));
    const mv: AMove = { t: 'synchro', id: s.cards[c.synchro].cardId, mats: c.materials, hand: [...handMats][0] ?? null };
    const after = applyMove(st, mv);
    const v = search(after, { ownTurn: ownMain }).value;
    if (v - before > bestV) { bestV = v - before; pick = o.value; }
  }
  return bestV > -2 ? pick : null;
}
function materialsAnswer(s: GameState, p: PlayerId, pr: Prompt): unknown {
  const plan = search(abstractState(s, p), { ownTurn: true }).plan[0];
  if (plan?.t === 'synchro') { const want = new Set(plan.mats); const hit = pr.options.find((o) => Array.isArray(o.value) && o.value.length === want.size && (o.value as string[]).every((u) => want.has(u))); if (hit) return hit.value; }
  let bv = -Infinity; let pick: unknown = pr.options[0]?.value;
  const edId = s.pending?.cmd.type === 'procedureSummon' ? s.cards[(s.pending.cmd as { uid: string }).uid]?.cardId : undefined;
  if (!edId) return pick;
  for (const o of pr.options) {
    const mats = o.value as string[];
    const hand = mats.find((m) => s.cards[m].loc.zone === 'hand') ?? null;
    const v = search(applyMove(abstractState(s, p), { t: 'synchro', id: edId, mats, hand }), { ownTurn: true }).value;
    if (v > bv) { bv = v; pick = mats; }
  }
  return pick;
}
function positionAnswer(s: GameState, p: PlayerId, pr: Prompt): unknown {
  const name = pr.title.split(':')[0];
  const d = [...s.players[p].hand, ...s.players[p].deck, ...s.players[p].gy, ...s.players[p].banished].map((u) => getCard(s.cards[u].cardId)).find((x) => x.name === name);
  const atk = d?.atk ?? 0; const def = d?.def ?? 0;
  const attacking = s.turnPlayer === p && s.turn > 1 && s.phase === 'main1';
  const want = attacking && atk >= 1500 ? 'attack' : def > atk ? 'defense' : 'attack';
  return optFor(pr, (o) => o.value === want) ?? pr.options[0].value;
}
function targetAnswer(s: GameState, p: PlayerId, pr: Prompt): unknown {
  const uids = pr.options.map((o) => o.value).filter((v): v is string => isUid(s, v));
  if (!uids.length) return undefined;
  const top = s.chain[s.chain.length - 1];
  // Answering an activation: negate/destroy the card that is activating.
  if (top && top.controller !== p && uids.includes(top.uid) && /negate|Effect Monster|face-up/i.test(pr.title)) return top.uid;
  if (s.battle && uids.includes(s.battle.attacker) && s.cards[s.battle.attacker].controller !== p) return s.battle.attacker;
  if (s.turnPlayer === p) {
    const lock = activeLockers(s, p).find((u) => uids.includes(u)); if (lock) return lock;
  }
  const destroy = /destroy/i.test(pr.title) || /Spell\/Trap your opponent controls|monster your opponent controls/.test(pr.title);
  return bestTarget(s, p, uids.filter((u) => ownerOf(s, u) !== p), destroy ? 'destroy' : 'any') ?? bestTarget(s, p, uids.filter((u) => ownerOf(s, u) !== p)) ?? uids[0];
}
/** Crackle banishes from your Extra Deck: Primite Traps' toolbox, the lock and the wipes first. */
const ED_THREAT: Record<string, number> = {
  [P.BAGOOSKA]: 90, [P.ZEUS]: 85, [P.ARC_REBELLION]: 75, [P.ABSOLUTE]: 70, [P.CASTEL]: 70, 'raiders-knight': 60, 'sp-little-knight': 60, 'a-bao-a-qu-the-lightless-shadow': 60,
  [P.REBELLION]: 50, 'ip-masquerena': 45, 'time-thief-redoer': 45, 'daigusto-emeral': 35, 'number-60-dugares-the-timeless': 35, 'super-starslayer-ty-phon-sky-crisis': 80,
};
function edThreat(id: string): number { return ED_THREAT[id] ?? Math.round((getCard(id).atk ?? 0) / 100); }
const SPARE = [ID.PEGASUS, ID.VISAS, ID.RS, ID.MALONG, ID.TM, ID.REMIX, ID.ECCLESIA, ID.CRACKLE, ID.LW, ID.ALBION, ID.ZALEN, ID.B2B];
function spareExtra(s: GameState, pr: Prompt): unknown {
  const n = pr.min;
  const uids = pr.options.map((o) => o.value as string);
  const rank = (u: string) => { const id = s.cards[u].cardId; const i = SPARE.indexOf(id as typeof SPARE[number]); return i < 0 ? 99 : i; };
  const picked: string[] = [];
  const counts = new Map<string, number>();
  for (const u of uids) counts.set(s.cards[u].cardId, (counts.get(s.cards[u].cardId) ?? 0) + 1);
  // First spares that are duplicates or pure spares, never the last copy of a key Synchro.
  const sorted = uids.slice().sort((a, b) => rank(a) - rank(b));
  for (const u of sorted) { if (picked.length >= n) break; const id = s.cards[u].cardId; const left = counts.get(id)!; const key = [ID.B2B, ID.ZALEN, ID.TM, ID.REMIX, ID.CRACKLE, ID.LW].includes(id as never); if (key && left <= 1) continue; picked.push(u); counts.set(id, left - 1); }
  for (const u of sorted) { if (picked.length >= n) break; if (!picked.includes(u)) picked.push(u); }
  return picked.slice(0, n);
}
function spareOne(s: GameState, pr: Prompt): unknown { const v = spareExtra(s, { ...pr, min: 1, max: 1 }) as string[]; return v[0]; }
function prosperityPick(s: GameState, p: PlayerId, pr: Prompt): unknown {
  const noStarter = !starterPick(s, p) && !inHand(s, p, ID.OVERTAKE) && !inHand(s, p, ID.KTS);
  const order = noStarter ? [ID.CUE, ID.OVERTAKE, ID.KTS, ID.MIX, ID.RECO, ID.JJ] : inHand(s, p, ID.CUE) && !inHand(s, p, ID.JJ) ? [ID.JJ, ID.KTS, ID.CLIP, ID.ASH, ID.IMPERM, ID.VEILER] : [ID.KTS, ID.JJ, ID.CLIP, ID.ASH, ID.IMPERM, ID.VEILER, ID.CUE];
  for (const id of order) { const v = optCard(s, pr, id); if (v !== undefined) return v; }
  return bestByValue(s, p, pr, (u) => handValue(s.cards[u].cardId));
}
/** Reveal as many Synchro Monsters as allowed (6 cards = the destroy), Malong first when it has a face-up card to bounce. */
function harmoniaReveal(s: GameState, p: PlayerId, pr: Prompt): unknown {
  const uids = pr.options.map((o) => o.value as string);
  const malongFirst = allFieldCards(s, other(p)).some((c) => c.faceUp);
  const rank = (u: string) => (s.cards[u].cardId === ID.MALONG && malongFirst ? 0 : 1);
  return uids.slice().sort((a, b) => rank(a) - rank(b)).slice(0, pr.max);
}
function lwChoice(s: GameState, p: PlayerId, pr: Prompt): unknown {
  const o = other(p);
  let bv = -1; let pick: unknown;
  for (const opt of pr.options) {
    const id = s.cards[opt.value as string].cardId;
    let v = 0;
    if (id === ID.MIX) { const t = bestTarget(s, p, fieldMonsters(s, o).map((m) => m.uid), 'destroy'); v = t ? threat(s, t) : 0; }
    else if (id === ID.RECO) { const t = bestTarget(s, p, spellTrapsControlled(s, o).map((c) => c.uid), 'destroy'); v = t ? threat(s, t) : 0; }
    else if (id === ID.TM) { const t = bestTarget(s, p, allFieldCards(s, o).map((c) => c.uid)); v = t ? threat(s, t) - 1 : 0; }
    else v = 5;
    if (v > bv) { bv = v; pick = opt.value; }
  }
  return pick;
}

/** Heuristic answer for any other prompt (other modules' cards, the opponent's cards asking us something). */
function genericAnswer(s: GameState, p: PlayerId, pr: Prompt): unknown {
  const multi = isMultiPrompt(pr);
  const nonNull = pr.options.filter((o) => o.value !== null && o.value !== undefined);
  if (!nonNull.length) return multi ? [] : pr.options[0].value;
  const uidOpts = nonNull.filter((o) => isUid(s, o.value));
  const costLike = /cost|banish|send|discard|Tribute|shuffle|reveal|detach|place|return/i.test(pr.title);
  const score = (u: string): number => {
    const mine = ownerOf(s, u) === p;
    if (!mine) return 100 + threat(s, u);
    const id = s.cards[u].cardId;
    const v = isOnField(s.cards[u]) ? fieldValue(id) : Math.max(fieldValue(id), handValue(id));
    return costLike ? 50 - v : v;
  };
  if (!multi) {
    if (uidOpts.length === nonNull.length) return bestByValue(s, p, pr, score);
    const yes = nonNull.find((o) => o.value === true);
    if (yes) return true;
    return nonNull[0].value;
  }
  if (uidOpts.length === nonNull.length) {
    const sorted = uidOpts.slice().sort((a, b) => score(b.value as string) - score(a.value as string));
    const n = /up to/i.test(pr.title) ? Math.max(pr.min, Math.min(pr.max, sorted.filter((o) => ownerOf(s, o.value as string) !== p).length || pr.min)) : Math.max(pr.min, 1);
    return sorted.slice(0, Math.min(n, pr.max)).map((o) => o.value);
  }
  return nonNull.slice(0, Math.max(pr.min, 1)).map((o) => o.value);
}
