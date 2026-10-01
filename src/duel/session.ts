/**
 * Duel Mode session: you (player 0, your deck from the store) vs a meta AI (player 1). Pure functions over a plain
 * session object so React, the Locals Simulator and the tests share the same driver.
 *
 * - The AI acts through `decide(state, 1)` (`stepAI` = one command, `advance` = until you must act).
 * - Auto-pass: 'never' (stop at every window where you could activate something), 'smart' (skip windows where none of
 *   your cards answers what the opponent is doing — see answers.ts), 'quick' (skip open-state windows only).
 * - Every user-side command (yours and the automatic ones) is logged: a game is fully described by
 *   `{ config, log }` and `replayDuel` rebuilds it exactly (engine and AIs are deterministic).
 * - Practice mode keeps an undo stack; the coach records missed interrupts and questionable negations for the review.
 */
import { expandDeck, type DeckList, type MetaDeckId } from '../cards/decks';
import type { Command, GameState, PlayerId } from '../engine/types';
import { apply } from '../engine/commands';
import { legalMoves } from '../engine/legal';
import { answerCmd, defaultAnswer, actor, type AI } from '../engine/ai';
import { createGame, currentName } from '../engine/state';
import { getEffect } from '../engine/effects/types';
import { opponentInfo } from './opponents';
import { answersFor, oppTopLink, linkValue } from './answers';
import { bruteAnswer } from '../opponents/lite/ai';

export type AutoPass = 'never' | 'smart' | 'quick';
export interface DuelConfig {
  opponent: MetaDeckId;
  /** Your deck (Main + Extra are used). */
  userDeck: Pick<DeckList, 'main' | 'extra'> & Partial<DeckList>;
  /** The opponent's deck (default: its module's list; games 2–3 of a match pass the sided list). */
  oppDeck?: Pick<DeckList, 'main' | 'extra'> & Partial<DeckList>;
  first: PlayerId;
  seed: number;
  practice?: boolean;
  coach?: boolean;
  autoPass?: AutoPass;
  /** End the game after this turn (winner on LP; equal LP = draw). */
  turnLimit?: number;
}
/** You passed while holding an answer (resolved later into a "missed interrupt" if the thing then happened). */
export interface PassWatch { kind: 'link' | 'summon'; at: number; turn: number; linkId?: number; uids?: string[]; label: string; answers: { card: string; how: string }[] }
/** You used a negation: judged in the review (already negated / countered / low value). */
export interface NegationWatch { at: number; turn: number; userLinkId: number; card: string; targetId?: number; targetLabel: string; targetValue: number; targetAlreadyNegated: boolean; summon?: boolean }
export interface DuelSession {
  config: DuelConfig;
  state: GameState;
  /** User-side commands in order (explicit and automatic): replaying them rebuilds the game. */
  log: Command[];
  passes: PassWatch[];
  negations: NegationWatch[];
  /** Undo stack (practice mode): the session before each of your explicit commands. */
  history: { state: GameState; log: number; passes: number; negations: number }[];
  aiErrors: number;
  ai: AI;
}

export function createDuel(config: DuelConfig, ai?: AI): DuelSession {
  const opp = opponentInfo(config.opponent);
  const oppDeck = config.oppDeck ?? opp.deck;
  const state = createGame({
    seed: config.seed >>> 0, first: config.first, draw: 5,
    decks: [{ main: expandDeck(config.userDeck.main), extra: expandDeck(config.userDeck.extra) }, { main: expandDeck(oppDeck.main), extra: expandDeck(oppDeck.extra) }],
  });
  return { config: { autoPass: 'smart', coach: true, ...config }, state, log: [], passes: [], negations: [], history: [], aiErrors: 0, ai: ai ?? opp.createAI() };
}

// ------------------------------------------------------------------------------------------------ who acts
/** The automatic user-side command for this state (auto-pass / finishing a requested End Turn), or null. */
export function autoUserCommand(s: GameState, mode: AutoPass = 'smart'): Command | null {
  if (s.result || s.pending) return null;
  if (s.window) {
    if (s.window.player !== 0) return null;
    const moves = legalMoves(s, 0);
    if (moves.every((m) => m.kind === 'pass')) return { type: 'pass' };
    if (s.window.kind === 'trigger' || mode === 'never') return null;
    if (mode === 'quick') return s.window.kind === 'quick' ? { type: 'pass' } : null;
    return answersFor(s, 0).length ? null : { type: 'pass' };
  }
  if (s.turnPlayer === 0 && s.endTurnRequested && s.phase === 'end' && !s.chain.length && !s.summoning) return { type: 'endTurn' };
  return null;
}
/** Must you decide now (a prompt for you, a window you did not auto-pass, or your open turn)? */
export function needsUser(sess: DuelSession): boolean {
  const s = sess.state;
  if (s.result) return false;
  if (actor(s) !== 0) return false;
  return autoUserCommand(s, sess.config.autoPass) === null;
}
function withTurnLimit(sess: DuelSession): DuelSession {
  const s = sess.state; const lim = sess.config.turnLimit;
  if (!lim || s.result || s.turn <= lim) return sess;
  const [a, b] = [s.players[0].lp, s.players[1].lp];
  return { ...sess, state: { ...s, result: { winner: a === b ? null : a > b ? 0 : 1, reason: `turn limit (${lim} turns): decided on LP` } } };
}

/**
 * One step that does not need you: an AI command (with a safe fallback if the AI errs) or an automatic user-side pass.
 * Returns null when you must act or the Duel is over.
 */
export function stepAI(sess: DuelSession): DuelSession | null {
  const cur = withTurnLimit(sess);
  const s = cur.state;
  if (s.result) return cur === sess ? null : cur;
  const who = actor(s);
  if (who === 0) {
    const auto = autoUserCommand(s, cur.config.autoPass);
    if (!auto) return null;
    const next = apply(s, auto);
    if (next.lastError) return null;
    return { ...cur, state: next, log: [...cur.log, auto] };
  }
  let cmd: Command;
  try { cmd = cur.ai.decide(s, 1); } catch { cmd = fallback(s); }
  let next = apply(s, cmd);
  let aiErrors = cur.aiErrors;
  if (!next.lastError && next.pending?.error && s.pending?.error && next.pending.prompt.key === s.pending.prompt.key) {
    // The AI keeps giving an answer the effect rejects: find one the engine accepts.
    aiErrors++;
    const b = bruteAnswer(s);
    next = b ? apply(s, b) : { ...s, result: { winner: 0, reason: 'the opponent AI could not answer a prompt' } };
  }
  if (next.lastError) {
    aiErrors++;
    next = apply(s, fallback(s));
    if (next.lastError) next = { ...s, result: { winner: 0, reason: `the opponent AI is stuck (${next.lastError})` } };
  }
  return { ...cur, state: next, aiErrors };
}
function fallback(s: GameState): Command {
  if (s.pending) return answerCmd(s, defaultAnswer(s.pending.prompt));
  if (s.window) return { type: 'pass' };
  return { type: 'endTurn' };
}
/** Run until you must act (or the Duel ends). */
export function advance(sess: DuelSession, maxSteps = 6000): DuelSession {
  let cur = sess;
  for (let i = 0; i < maxSteps; i++) { const n = stepAI(cur); if (!n) return cur; cur = n; }
  return cur;
}

// ------------------------------------------------------------------------------------------------ your commands
/** Apply one of your commands (a move, or a prompt answer built with `answerCmd`). Does not advance the AI. */
export function userCommand(sess: DuelSession, cmd: Command): DuelSession {
  const s = sess.state;
  if (s.result) return sess;
  const next = apply(s, cmd);
  if (next.lastError) return { ...sess, state: next };
  const out: DuelSession = { ...sess, state: next, log: [...sess.log, cmd] };
  if (sess.config.practice) out.history = [...sess.history.slice(-80), { state: s, log: sess.log.length, passes: sess.passes.length, negations: sess.negations.length }];
  // Coach bookkeeping (on decisions made in a window, not on prompt answers).
  if (!s.pending && s.window && s.window.player === 0) {
    const turn = s.turn;
    if (cmd.type === 'pass' && (s.window.kind === 'response' || s.window.kind === 'summon' || s.window.kind === 'attack')) {
      const ans = answersFor(s, 0).map((a) => ({ card: a.card, how: a.how }));
      const l = oppTopLink(s, 0);
      if (ans.length && s.window.kind === 'summon' && s.summoning) out.passes = [...sess.passes, { kind: 'summon', at: s.events.length, turn, uids: s.summoning.uids.slice(), label: `Summon of ${s.summoning.uids.map((u) => currentName(s, u)).join(', ')}`, answers: ans }];
      else if (ans.length && l) out.passes = [...sess.passes, { kind: 'link', at: s.events.length, turn, linkId: l.id, label: l.label, answers: ans }];
    }
    if (cmd.type === 'activate') {
      let eff; try { eff = getEffect(cmd.effectId); } catch { eff = undefined; }
      const negates = !!eff && (eff.negatesSummon || (Array.isArray(eff.tags) && eff.tags.includes('negate')));
      if (negates) {
        const t = s.chain[s.chain.length - 1];
        const base = { at: s.events.length, turn, userLinkId: s.nextLinkId, card: currentName(s, cmd.uid) };
        if (s.window.kind === 'summon' && s.summoning) out.negations = [...sess.negations, { ...base, targetLabel: `Summon of ${s.summoning.uids.map((u) => currentName(s, u)).join(', ')}`, targetValue: 5, targetAlreadyNegated: false, summon: true }];
        else if (t && t.controller !== 0) out.negations = [...sess.negations, { ...base, targetId: t.id, targetLabel: t.label, targetValue: linkValue(t), targetAlreadyNegated: t.negated }];
      }
    }
  }
  return out;
}
/** Answer your pending prompt. */
export function userAnswer(sess: DuelSession, value: unknown): DuelSession {
  if (!sess.state.pending) return sess;
  return userCommand(sess, answerCmd(sess.state, value));
}
export function cancelPrompt(sess: DuelSession): DuelSession { return { ...sess, state: { ...sess.state, pending: null, lastError: null } }; }
/** Practice mode: take back your last command (the AI's replies after it are undone too). */
export function undo(sess: DuelSession): DuelSession {
  const h = sess.history[sess.history.length - 1];
  if (!h) return sess;
  return { ...sess, state: h.state, log: sess.log.slice(0, h.log), passes: sess.passes.slice(0, h.passes), negations: sess.negations.slice(0, h.negations), history: sess.history.slice(0, -1) };
}
export function concede(sess: DuelSession): DuelSession {
  if (sess.state.result) return sess;
  return { ...sess, state: { ...sess.state, pending: null, result: { winner: 1, reason: 'you conceded' } } };
}

// ------------------------------------------------------------------------------------------------ replay
/** Rebuild a game from its config and user-side log (resume after a reload, replays). */
export function replayDuel(config: DuelConfig, log: Command[], ai?: AI): DuelSession {
  let sess = createDuel(config, ai);
  let i = 0;
  for (let guard = 0; guard < 20000; guard++) {
    const s = sess.state;
    if (s.result) break;
    if (actor(s) === 0) {
      if (i >= log.length) break;
      const next = apply(s, log[i]);
      if (next.lastError) break;
      sess = { ...sess, state: next, log: [...sess.log, log[i]] };
      i++;
      continue;
    }
    const n = stepAI({ ...sess, config: { ...sess.config, autoPass: 'never' } });
    if (!n) break;
    sess = { ...n, config: sess.config };
  }
  return sess;
}
