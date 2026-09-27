/**
 * AI driver interface.
 *
 *   decide(state, player) -> Command
 *
 * `decide` is called whenever `player` must act: a pending prompt addressed to them (return the pending command with
 * the answer appended to `choices`), a window where they hold priority (return an activation or `{ type: 'pass' }`),
 * or the open game state of their own turn (return any legal command; `{ type: 'endTurn' }` when done).
 * Use `legalMoves(state, player)` to enumerate options. Opponent modules (src/opponents/<deck>/) implement this.
 */
import { getCard } from '../cards';
import type { Command, GameState, PlayerId, Prompt } from './types';
import { legalMoves, type LegalMove } from './legal';
import { currentAtk, currentDef } from './state';
import { apply, isOpen } from './commands';

export interface AI {
  id: string;
  decide(s: GameState, player: PlayerId): Command;
}

/** Answer a prompt by default: the first option (or the first `min` options for multi-selects). */
export function defaultAnswer(prompt: Prompt): unknown {
  return prompt.max > 1 || prompt.min !== 1 ? prompt.options.slice(0, Math.max(prompt.min, 1)).map((o) => o.value) : prompt.options[0].value;
}
/** Command that answers the pending prompt with `value`. */
export function answerCmd(s: GameState, value: unknown): Command {
  const cmd = s.pending!.cmd;
  return { ...cmd, choices: [...(cmd.choices ?? []), value] } as Command;
}
/** Who must act now: pending prompt owner, window holder or the turn player. */
export function actor(s: GameState): PlayerId {
  if (s.pending) return s.pending.prompt.player;
  if (s.window) return s.window.player;
  return s.turnPlayer;
}

/**
 * Baseline policy (placeholder until the Stage 2 opponent AIs): answers prompts with the first option, activates
 * mandatory triggers, never uses hand traps, Normal Summons its strongest Level 4 or lower monster, attacks when it
 * wins the battle (or directly), then ends its turn.
 */
export const baselineAI: AI = {
  id: 'baseline',
  decide(s, player) {
    if (s.pending) return answerCmd(s, defaultAnswer(s.pending.prompt));
    const moves = legalMoves(s, player);
    if (s.window) {
      if (s.window.kind === 'trigger') { const t = moves.find((m) => m.kind === 'activate' && s.triggers.some((x) => x.uid === m.uid && x.mandatory)); if (t) return t.cmd; }
      return { type: 'pass' };
    }
    if (!isOpen(s) || s.turnPlayer !== player) return { type: 'pass' };
    if (s.phase === 'main1' || s.phase === 'main2') {
      if (s.phase === 'main1') {
        const ns = moves.filter((m) => m.kind === 'summon' && m.cmd.type === 'normalSummon' && !(m.label.includes('Tribute')));
        const best = ns.sort((a, b) => (getCard(s.cards[b.uid!].cardId).atk ?? 0) - (getCard(s.cards[a.uid!].cardId).atk ?? 0))[0];
        if (best) return best.cmd;
      }
      return s.phase === 'main1' && s.turn > 1 ? { type: 'nextPhase' } : { type: 'endTurn' };
    }
    if (s.phase === 'battle') {
      const atk = bestAttack(s, player, moves);
      if (atk) return atk.cmd;
      return { type: 'nextPhase' };
    }
    if (s.phase === 'end') return { type: 'endTurn' };
    return { type: 'nextPhase' };
  },
};
function bestAttack(s: GameState, player: PlayerId, moves: LegalMove[]): LegalMove | undefined {
  const attacks = moves.filter((m) => m.kind === 'attack');
  const direct = attacks.find((m) => (m.cmd as { target: string | null }).target === null);
  if (direct) return direct;
  for (const m of attacks) {
    const t = (m.cmd as { target: string | null }).target!;
    const tc = s.cards[t];
    const val = tc.position === 'attack' ? currentAtk(s, t) : currentDef(s, t);
    if (currentAtk(s, m.uid!) > val) return m;
  }
  return undefined;
}

/**
 * Run AIs until a player without an AI must act (or the duel ends / the step budget runs out).
 * `ais[p]` plays for player p. Useful for AI-vs-AI tests and the Locals Simulator.
 */
export function runAI(state: GameState, ais: Partial<Record<PlayerId, AI>>, maxSteps = 500): GameState {
  let s = state;
  for (let i = 0; i < maxSteps; i++) {
    if (s.result) return s;
    const p = actor(s);
    const ai = ais[p];
    if (!ai) return s;
    const cmd = ai.decide(s, p);
    const next = apply(s, cmd);
    if (next.lastError) {
      // An illegal AI move must not stall the duel: fall back to passing / ending the turn.
      const fallback: Command = s.window ? { type: 'pass' } : s.pending ? answerCmd(s, defaultAnswer(s.pending.prompt)) : { type: 'endTurn' };
      const f = apply(s, fallback);
      if (f.lastError) return f;
      s = f;
      continue;
    }
    s = next;
  }
  return s;
}
