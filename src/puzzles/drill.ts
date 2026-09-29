/**
 * Engine drills: a deterministic engine state + a scripted opponent + graded outcomes read from the resulting engine
 * state (never from what the learner "said"). Shared by the Gotcha Gym, the Ground School / Academy table exercises,
 * the Core Lines Lab and the Matchup Lab.
 *
 * Script progress lives in the game state (player 1's `duelMem`), so undo/replay stay pure.
 */
import '../engine';
import { apply, isOpen, canActivate } from '../engine/commands';
import { legalMoves, type LegalMove } from '../engine/legal';
import { getEffect, type EffectDef } from '../engine/effects/types';
import { getCard } from '../cards';
import type { Command, GameState, PlayerId, Prompt, ZoneKind } from '../engine/types';
import type { Grade } from './types';
import { isScripted } from './actions';
import { cardIdOf } from './board';
import { defaultAnswer as engineDefaultAnswer, isMultiPrompt } from '../engine/ai';

export type Pick = string | RegExp | (string | RegExp)[];

export interface ScriptStep {
  id: string;
  /** A scripted action (see actions.ts): activated on the opponent's card with that name. */
  action?: EffectDef;
  /** Or a real legal move of the opponent, matched by label. */
  move?: string | RegExp;
  /** Only when this holds (evaluated each time the opponent may act). */
  when?: (s: GameState) => boolean;
  /** Answers for the opponent's prompts raised by this step (option label / RegExp); default: first option. */
  answers?: Pick[];
}

export interface DrillHistoryItem { name: string; cardId: string; effectId: string; fromZone: ZoneKind; linkId: number; cardActivation: boolean; player: PlayerId; scripted: boolean }
export interface History {
  s: GameState;
  mine: DrillHistoryItem[];
  theirs: DrillHistoryItem[];
  /** linkId → negated? */
  resolved: Map<number, boolean>;
  summonNegated: string[];
}
export interface Outcome {
  id: string;
  grade: Grade;
  /** What the learner did, in words (shown in the result). */
  text: string;
  why: string;
  match: (h: History) => boolean;
}
export type SolutionStep =
  | { move: string | RegExp; picks?: Pick[]; hold?: boolean }
  | { pass: true; picks?: Pick[]; hold?: boolean }
  | { finish: true };

export interface EngineDrill {
  id: string;
  title: string;
  /** The situation / question. */
  prompt: string;
  /** What the learner must do on the table. */
  task: string;
  build: () => GameState;
  script?: ScriptStep[];
  /** When the script has nothing left on the opponent's turn: stop there (grade) or end their turn. Default 'halt'. */
  afterScript?: 'halt' | 'endTurn';
  /**
   * When the drill is graded:
   *  'halt'    — the opponent's scripted turn stops (respond drills);
   *  'turnEnd' — your turn ends (or you press Finish);
   *  'result'  — the Duel ends (or you press Finish).
   */
  complete?: 'halt' | 'turnEnd' | 'result';
  outcomes: Outcome[];
  fallback?: { grade: Grade; why: string };
  solution: SolutionStep[];
  /** Step-by-step guidance (fading assistance). */
  guided?: string[];
  hint?: string;
  /** Returns a reason when the engine cannot run this drill faithfully right now (missing card support). */
  unsupported?: () => string | null;
}

// ------------------------------------------------------------------------------------------------ script state
const MEM = 'drill';
interface ScriptMem { done: string[]; active: string | null; ans: number }
function mem(s: GameState): ScriptMem { return (s.players[1].flags.duelMem[MEM] as ScriptMem | undefined) ?? { done: [], active: null, ans: 0 }; }
function setMem(s: GameState, m: ScriptMem) { s.players[1].flags.duelMem = { ...s.players[1].flags.duelMem, [MEM]: m }; }

const labelOf = (x: { label: string; group?: string }) => (x.group ? `${x.label} [${x.group}]` : x.label);
const matches = (label: string, m: string | RegExp) => (typeof m === 'string' ? label.includes(m) : m.test(label));

function actorUid(s: GameState, def: EffectDef): string | undefined {
  const p = s.players[1];
  const uids = [...p.hand, ...p.mmz, ...s.emz, ...p.stz, p.field, ...p.gy, ...p.banished].filter((u): u is string => !!u);
  return uids.find((u) => s.cards[u].cardId === def.cardId && s.cards[u].controller === 1 && canActivate(s, u, def, 1) === null);
}
/** The opponent's next scripted command right now, if any. */
export function scriptNext(s: GameState, d: EngineDrill): { step: ScriptStep; cmd: Command } | null {
  const m = mem(s);
  const moves = legalMoves(s, 1);
  for (const st of d.script ?? []) {
    if (m.done.includes(st.id)) continue;
    if (st.when && !st.when(s)) continue;
    if (st.action) {
      const u = actorUid(s, st.action);
      if (u) return { step: st, cmd: { type: 'activate', uid: u, effectId: st.action.id } };
    } else if (st.move) {
      const mv = moves.find((x) => matches(x.label, st.move!));
      if (mv) return { step: st, cmd: mv.cmd };
    }
  }
  return null;
}
function resolvePick(pr: Prompt, pick: Pick): unknown {
  const one = (x: string | RegExp) => {
    const o = typeof x === 'string'
      ? pr.options.find((y) => labelOf(y) === x || y.label === x) ?? pr.options.find((y) => labelOf(y).includes(x))
      : pr.options.find((y) => x.test(labelOf(y)));
    if (!o) throw new Error(`No option matching ${String(x)}. Options: ${pr.options.map(labelOf).join(' | ')}`);
    return o.value;
  };
  return Array.isArray(pick) ? pick.map(one) : isMultiPrompt(pr) ? [one(pick)] : one(pick);
}
const defaultAnswer = (p: Prompt) => engineDefaultAnswer(p);

function oppAnswer(s: GameState, d: EngineDrill, pr: Prompt): { value: unknown; m: ScriptMem } {
  const m = mem(s);
  const st = (d.script ?? []).find((x) => x.id === m.active);
  const pick = st?.answers?.[m.ans];
  let value: unknown;
  try { value = pick !== undefined ? resolvePick(pr, pick) : defaultAnswer(pr); } catch { value = defaultAnswer(pr); }
  return { value, m: { ...m, ans: m.ans + 1 } };
}

/** Is this a window the learner must answer consciously (never auto-passed)? */
function decisionWindow(s: GameState): boolean {
  const w = s.window;
  if (!w || w.player !== 0) return false;
  if (w.kind === 'summon') return true;
  if (w.kind === 'attack') return s.turnPlayer === 1;
  if (w.kind === 'response') { const top = s.chain[s.chain.length - 1]; return !!top && top.controller === 1; }
  return false;
}

/** Let the scripted opponent act until the learner must act (or the script halts on the opponent's turn). */
export function settleDrill(state: GameState, d: EngineDrill): GameState {
  let s = state;
  for (let guard = 0; guard < 400; guard++) {
    if (s.result) return s;
    if (s.pending) {
      if (s.pending.prompt.player === 1) {
        const { value, m } = oppAnswer(s, d, s.pending.prompt);
        const next = apply(s, { ...s.pending.cmd, choices: [...(s.pending.cmd.choices ?? []), value] } as Command);
        if (next.lastError) return next;
        setMem(next, m);
        s = next;
        continue;
      }
      return s;
    }
    if (s.window) {
      if (s.window.player === 1) {
        let cmd: Command = { type: 'pass' };
        const nx = scriptNext(s, d);
        let stepId: string | null = null;
        if (nx) { cmd = nx.cmd; stepId = nx.step.id; }
        else if (s.window.kind === 'trigger') {
          const t = legalMoves(s, 1).find((mv) => mv.kind === 'activate' && s.triggers.some((x) => x.uid === mv.uid && x.mandatory));
          if (t) cmd = t.cmd;
        }
        let next = apply(s, cmd);
        if (next.lastError) { next = apply(s, { type: 'pass' }); stepId = null; }
        if (next.lastError) return next;
        if (stepId) { const m = mem(s); setMem(next, { done: [...m.done, stepId], active: stepId, ans: 0 }); }
        s = next;
        continue;
      }
      const mv = legalMoves(s, 0);
      if (mv.every((x) => x.kind === 'pass') && !decisionWindow(s)) { s = apply(s, { type: 'pass' }); continue; }
      return s;
    }
    if (isOpen(s)) {
      if (s.endTurnRequested && s.phase === 'end') { s = apply(s, { type: 'endTurn' }); continue; }
      if (s.turnPlayer === 1) {
        const nx = scriptNext(s, d);
        if (nx) {
          const next = apply(s, nx.cmd);
          const m = mem(s);
          if (next.lastError) { s = { ...s }; setMem(s, { ...m, done: [...m.done, nx.step.id] }); continue; }
          setMem(next, { done: [...m.done, nx.step.id], active: nx.step.id, ans: 0 });
          s = next;
          continue;
        }
        if ((d.afterScript ?? 'halt') === 'endTurn') { const next = apply(s, { type: 'endTurn' }); if (next.lastError) return s; s = next; continue; }
        return s;
      }
      return s;
    }
    return s;
  }
  return s;
}

/** The learner's command, then the opponent's scripted answer. */
export function drillMove(s: GameState, cmd: Command, d: EngineDrill): GameState {
  const next = apply(s, cmd);
  if (next.lastError) return next;
  return settleDrill(next, d);
}
export function drillAnswer(s: GameState, value: unknown, d: EngineDrill): GameState {
  if (!s.pending) return s;
  const cmd = s.pending.cmd;
  return drillMove(s, { ...cmd, choices: [...(cmd.choices ?? []), value] } as Command, d);
}
export function startDrill(d: EngineDrill): GameState { return settleDrill(d.build(), d); }

/** Has the drill reached its grading point? */
export function drillComplete(s: GameState, d: EngineDrill, startTurn: number): boolean {
  if (s.result) return true;
  if (s.pending) return false;
  const mode = d.complete ?? 'halt';
  if (mode === 'result') return false;
  if (mode === 'turnEnd') return s.turn > startTurn;
  // halt: nothing on the chain, the opponent's turn, and the script has nothing left to do.
  if (s.turnPlayer !== 1 || s.chain.length || s.summoning || s.triggers.length) return false;
  if (s.window && !(s.window.kind === 'quick' && s.window.player === 0)) return false;
  const probe = s.window ? { ...s, window: null } : s;
  if (!isOpen(probe)) return false;
  return !scriptNext(probe, d);
}

// ------------------------------------------------------------------------------------------------ history + grading
export function history(s: GameState): History {
  const mine: DrillHistoryItem[] = [];
  const theirs: DrillHistoryItem[] = [];
  const resolved = new Map<number, boolean>();
  const summonNegated: string[] = [];
  for (const e of s.events) {
    if (e.t === 'activate') {
      const c = s.cards[e.uid];
      const item: DrillHistoryItem = { name: getCard(c.cardId).name, cardId: c.cardId, effectId: e.effectId, fromZone: e.fromZone, linkId: e.linkId, cardActivation: e.cardActivation, player: e.player, scripted: isScripted(e.effectId) };
      (e.player === 0 ? mine : theirs).push(item);
    } else if (e.t === 'resolve') resolved.set(e.linkId, e.negated);
    else if (e.t === 'summonNegated') summonNegated.push(getCard(s.cards[e.uid].cardId).name);
  }
  return { s, mine, theirs, resolved, summonNegated };
}
export function gradeDrill(s: GameState, d: EngineDrill): { grade: Grade; outcome: Outcome | null; why: string; text: string } {
  const h = history(s);
  for (const o of d.outcomes) if (o.match(h)) return { grade: o.grade, outcome: o, why: o.why, text: o.text };
  const fb = d.fallback ?? defaultFallback(h);
  return { grade: fb.grade, outcome: null, why: fb.why, text: 'Your line' };
}
function defaultFallback(h: History): { grade: Grade; why: string } {
  const decl = h.theirs.find((x) => x.scripted);
  if (decl) {
    const neg = h.resolved.get(decl.linkId);
    if (neg === true) return { grade: 'reasonable', why: 'You stopped it, but not with the card this drill is about. Compare with the best line.' };
    if (neg === false) return { grade: 'wrong', why: 'Their action resolved. Compare with the best line.' };
  }
  return { grade: 'suboptimal', why: 'Legal, but not one of the lines this drill grades. Compare with the best line.' };
}

// ------------------------------------------------------------------------------------------------ predicates
/** Names of cards player 0 activated (card or effect), in order. */
export const usedNames = (h: History, opts: { ignore?: string[] } = {}) => h.mine.map((x) => x.name).filter((n) => !(opts.ignore ?? []).includes(n));
export const used = (h: History, name: string, opts: { fromHand?: boolean; fromSet?: boolean } = {}) =>
  h.mine.some((x) => x.name === name && (!opts.fromHand || x.fromZone === 'hand') && (!opts.fromSet || x.fromZone === 'stz'));
/** Exactly this set of cards was activated by player 0 (order ignored). */
export const usedOnly = (h: History, names: string[], opts: { ignore?: string[] } = {}) => {
  const got = new Set(usedNames(h, opts));
  return got.size === new Set(names).size && names.every((n) => got.has(n));
};
export const usedNothing = (h: History, opts: { ignore?: string[] } = {}) => usedNames(h, opts).length === 0;
/** The first scripted opponent action: 'negated' | 'resolved' | 'open'. */
export function declared(h: History, n = 0): 'negated' | 'resolved' | 'open' | 'none' {
  const decl = h.theirs.filter((x) => x.scripted)[n];
  if (!decl) return 'none';
  const r = h.resolved.get(decl.linkId);
  return r === undefined ? 'open' : r ? 'negated' : 'resolved';
}
export const scriptedCount = (h: History) => h.theirs.filter((x) => x.scripted).length;

type Z = 'hand' | 'gy' | 'banished' | 'deck' | 'extra';
export const namesIn = (s: GameState, p: PlayerId, zone: Z | 'field' | 'monsters' | 'st') => {
  const P = s.players[p];
  const uids = zone === 'field' ? [...P.mmz, ...s.emz.filter((u) => u && s.cards[u].controller === p), ...P.stz, P.field]
    : zone === 'monsters' ? [...P.mmz, ...s.emz.filter((u) => u && s.cards[u].controller === p)]
      : zone === 'st' ? [...P.stz, P.field]
        : P[zone];
  return uids.filter((u): u is string => !!u).map((u) => getCard(s.cards[u].cardId).name);
};
export const has = (s: GameState, p: PlayerId, zone: Parameters<typeof namesIn>[2], name: string) => namesIn(s, p, zone).includes(name);
export const count = (s: GameState, p: PlayerId, zone: Parameters<typeof namesIn>[2], name: string) => namesIn(s, p, zone).filter((n) => n === name).length;
export const setCards = (s: GameState, p: PlayerId) => s.players[p].stz.filter((u): u is string => !!u && !s.cards[u].faceUp).map((u) => getCard(s.cards[u].cardId).name);
export const lp = (s: GameState, p: PlayerId) => s.players[p].lp;
export const won = (s: GameState) => s.result?.winner === 0;

// ------------------------------------------------------------------------------------------------ replay (tests + "show solution")
export class ReplayError extends Error {}
export function replay(d: EngineDrill, steps: SolutionStep[] = d.solution): { s: GameState; finished: boolean } {
  let s = startDrill(d);
  const startTurn = s.turn;
  let finished = false;
  for (const st of steps) {
    if ('finish' in st) { finished = true; break; }
    if ('pass' in st) {
      if (!s.window || s.window.player !== 0) throw new ReplayError(`Cannot pass: no window for you (${JSON.stringify(s.window)})`);
      s = drillMove(s, { type: 'pass' }, d);
    } else {
      const moves: LegalMove[] = legalMoves(s, 0);
      const m = moves.find((x) => matches(x.label, st.move));
      if (!m) throw new ReplayError(`No legal move matching ${String(st.move)}. Legal:\n  ${moves.map((x) => x.label).join('\n  ')}${s.pending ? `\nPending: ${s.pending.prompt.title}` : ''}${s.lastError ? `\nError: ${s.lastError}` : ''}`);
      s = drillMove(s, m.cmd, d);
      if (s.lastError) throw new ReplayError(`Engine error on "${m.label}": ${s.lastError}`);
    }
    for (const pick of st.picks ?? []) {
      if (!s.pending && s.window && s.window.player === 0) s = drillMove(s, { type: 'pass' }, d);
      if (!s.pending) throw new ReplayError(`No prompt to answer with ${String(pick)}`);
      if (s.pending.prompt.player !== 0) throw new ReplayError(`Prompt is for the opponent: ${s.pending.prompt.title}`);
      s = drillAnswer(s, resolvePick(s.pending.prompt, pick), d);
      if (s.pending?.error) throw new ReplayError(`Illegal choice ${String(pick)}: ${s.pending.error}`);
      if (s.lastError) throw new ReplayError(`Engine error answering ${String(pick)}: ${s.lastError}`);
    }
    if (s.pending && s.pending.prompt.player === 0) throw new ReplayError(`Still pending: ${s.pending.prompt.title} — options: ${s.pending.prompt.options.map(labelOf).join(' | ')}`);
    const hold = ('move' in st || 'pass' in st) && st.hold;
    if (!hold && s.window && s.window.player === 0 && s.window.kind !== 'trigger' && !decisionWindow(s)) {
      s = drillMove(s, { type: 'pass' }, d);
      if (s.pending && s.pending.prompt.player === 0) throw new ReplayError(`Chain resolution needs a choice: ${s.pending.prompt.title} — ${s.pending.prompt.options.map(labelOf).join(' | ')}`);
    }
  }
  if (!finished) finished = drillComplete(s, d, startTurn);
  return { s, finished };
}

/** Engine card id of a content name (re-export for drill files). */
export const id = cardIdOf;
export { getEffect };
