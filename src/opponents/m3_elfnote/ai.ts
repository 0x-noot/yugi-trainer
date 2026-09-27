/**
 * M3 Elfnote AI — `decide(state, player) → Command`. Deterministic (no randomness of its own; the engine's seeded RNG
 * handles shuffles), no search deeper than 1 ply (the greedy fallback), fast enough for a phone.
 */
import type { Command, GameState, PlayerId } from '../../engine/types';
import { answerCmd, isMultiPrompt, type AI } from '../../engine/ai';
import { isOpen } from '../../engine/commands';
import { answerPrompt } from './decisions';
import { openMove } from './plan';
import { windowMove } from './respond';

export function decide(s: GameState, p: PlayerId): Command {
  if (s.result) return { type: 'pass' };
  if (s.pending) {
    const pr = s.pending.prompt;
    if (pr.player !== p) return { type: 'pass' };
    if (s.pending.error) {
      // My preferred answer was illegal: fall back to the last option ("Do not …" for optional prompts).
      const multi = isMultiPrompt(pr);
      return answerCmd(s, multi ? pr.options.slice(-Math.max(pr.min, 1)).map((o) => o.value) : pr.options[pr.options.length - 1].value);
    }
    return answerCmd(s, answerPrompt(s, p, pr));
  }
  if (s.window) return s.window.player === p ? windowMove(s, p) : { type: 'pass' };
  if (isOpen(s) && s.turnPlayer === p) return openMove(s, p);
  if (s.endTurnRequested && s.turnPlayer === p) return { type: 'endTurn' };
  return { type: 'pass' };
}

export const elfnoteAI: AI = { id: 'm3-elfnote', decide };
