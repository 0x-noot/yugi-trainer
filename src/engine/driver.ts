import type { Command, GameState, Prompt } from './types';
import { apply, isOpen } from './commands';
import { legalMoves, type LegalMove } from './legal';
import { answerIsStuck, answerCmd, defaultAnswer, validAnswer, type AI } from './ai';

/**
 * A deterministic opponent policy for player 1 (scripted puzzles/checks use this shape; full AIs implement `AI` from ./ai
 * and are adapted with `policyFromAI`).
 */
export interface OpponentPolicy {
  id: string;
  /** Called whenever player 1 must act (window priority, or the open state of its own turn). Return null to pass / end the turn. */
  act(s: GameState, moves: LegalMove[]): Command | null;
  /** Answer a decision prompt for player 1. */
  choose(s: GameState, prompt: Prompt): unknown;
}

export const passivePolicy: OpponentPolicy = { id: 'passive', act: () => null, choose: (_s, p: Prompt) => defaultAnswer(p) };

/** Adapt an `AI` (decide(state, player) -> Command) to the driver's policy shape for player 1. */
export function policyFromAI(ai: AI): OpponentPolicy {
  return {
    id: ai.id,
    act: (s) => ai.decide(s, 1),
    choose: (s) => { const c = ai.decide(s, 1); const ch = c.choices ?? []; return ch[ch.length - 1]; },
  };
}

export interface SettleOptions {
  /** Automatically pass the user's 'quick' windows (open-state priority on the opponent's turn). Default false. */
  autoPassQuick?: boolean;
}

/** Apply a user command, then let the opponent act until the user has priority again (or a decision is pending for the user). */
export function step(state: GameState, cmd: Command, policy: OpponentPolicy = passivePolicy, opts: SettleOptions = {}): GameState {
  const s = apply(state, cmd);
  if (s.lastError) return s;
  return settle(s, policy, opts);
}
export function settle(state: GameState, policy: OpponentPolicy = passivePolicy, opts: SettleOptions = {}): GameState {
  let s = state;
  let guard = 0;
  while (guard++ < 600) {
    if (s.result) return s;
    if (s.pending) {
      if (s.pending.prompt.player === 1) {
        // A policy whose answer keeps being rejected is replaced by an answer the engine accepts (no endless loop).
        const stuck = answerIsStuck(s, 1) ? validAnswer(s) : null;
        s = apply(s, stuck ?? answerCmd(s, policy.choose(s, s.pending.prompt)));
        continue;
      }
      return s;
    }
    if (s.window) {
      if (s.window.player === 1) {
        const cmd = policy.act(s, legalMoves(s, 1));
        const next = apply(s, cmd ?? { type: 'pass' });
        s = next.lastError ? apply(s, { type: 'pass' }) : next;
        continue;
      }
      // The user holds priority: auto-pass when nothing can be activated.
      const mv = legalMoves(s, 0);
      if (mv.every((m) => m.kind === 'pass') || (opts.autoPassQuick && s.window.kind === 'quick')) { s = apply(s, { type: 'pass' }); continue; }
      return s;
    }
    if (isOpen(s)) {
      if (s.endTurnRequested && s.phase === 'end') { s = apply(s, { type: 'endTurn' }); continue; }
      if (s.turnPlayer === 1) {
        const cmd = policy.act(s, legalMoves(s, 1));
        const next = cmd ? apply(s, cmd) : null;
        if (next && !next.lastError) { s = next; continue; }
        s = apply(s, { type: 'endTurn' });
        if (s.lastError) return s;
        continue;
      }
      return s;
    }
    return s;
  }
  return s;
}
/** Answer the pending prompt for the user. */
export function answer(state: GameState, value: unknown, policy: OpponentPolicy = passivePolicy, opts: SettleOptions = {}): GameState {
  if (!state.pending) return state;
  const cmd = state.pending.cmd;
  return step(state, { ...cmd, choices: [...(cmd.choices ?? []), value] } as Command, policy, opts);
}
export function cancelPending(state: GameState): GameState { return { ...state, pending: null, lastError: null }; }
