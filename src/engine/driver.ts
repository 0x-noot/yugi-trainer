import type { Command, GameState, Prompt } from './types';
import { apply, isOpen } from './commands';
import { legalMoves } from './legal';

/** A deterministic opponent policy. It only ever answers for player 1. */
export interface OpponentPolicy {
  id: string;
  /** Called whenever player 1 has priority (response window / trigger window / open state on player 0's turn). Return null to pass. */
  act(s: GameState, moves: ReturnType<typeof legalMoves>): Command | null;
  /** Answer a decision prompt for player 1. */
  choose(s: GameState, prompt: Prompt): unknown;
}

export const passivePolicy: OpponentPolicy = { id: 'passive', act: () => null, choose: (_s, p) => (p.max > 1 ? p.options.slice(0, p.min).map((o) => o.value) : p.options[0].value) };

/** Apply a user command, then let the opponent act until the user has priority again (or a decision is pending for the user). */
export function step(state: GameState, cmd: Command, policy: OpponentPolicy = passivePolicy): GameState {
  let s = apply(state, cmd);
  return settle(s, policy);
}
export function settle(state: GameState, policy: OpponentPolicy = passivePolicy): GameState {
  let s = state;
  let guard = 0;
  while (guard++ < 50) {
    if (s.result) return s;
    if (s.pending) {
      if (s.pending.prompt.player === 1) { const ans = policy.choose(s, s.pending.prompt); s = apply(s, { ...s.pending.cmd, choices: [...(s.pending.cmd.choices ?? []), ans] }); continue; }
      return s;
    }
    // Auto-pass for the user when they hold priority in a response/attack window but have nothing to activate.
    if (s.window && s.window.player === 0 && s.window.kind !== 'trigger') {
      const mv = legalMoves(s, 0);
      if (mv.length === 1 && mv[0].kind === 'pass') { s = apply(s, { type: 'pass' }); continue; }
    }
    const oppHasPriority = (s.window && s.window.player === 1) || (isOpen(s) && s.turnPlayer === 1);
    const oppMayInterject = isOpen(s) && s.turnPlayer === 0;
    if (oppHasPriority || oppMayInterject) {
      const moves = legalMoves(s, 1);
      const cmd = policy.act(s, moves);
      if (cmd) { s = apply(s, cmd); if (s.lastError) { return s; } continue; }
      if (oppHasPriority && s.window) { s = apply(s, { type: 'pass' }); continue; }
      if (isOpen(s) && s.turnPlayer === 1) { s = apply(s, { type: 'endTurn' }); continue; }
      return s;
    }
    return s;
  }
  return s;
}
/** Answer the pending prompt for the user. */
export function answer(state: GameState, value: unknown, policy: OpponentPolicy = passivePolicy): GameState {
  if (!state.pending) return state;
  const cmd = state.pending.cmd;
  return step(state, { ...cmd, choices: [...(cmd.choices ?? []), value] }, policy);
}
export function cancelPending(state: GameState): GameState { return { ...state, pending: null, lastError: null }; }
