import { describe, it, expect } from 'vitest';
import '../../engine';
import { baselineAI, type AI } from '../../engine/ai';
import { PRIMITE_TRAPS_DECK } from '../../cards/decks';
import { createDuel, advance, userCommand } from '../../duel/session';
import { opponentInfo } from '../../duel/opponents';
import type { Command } from '../../engine/types';
import { DECISION_NODE_BUDGET, lastDecision } from './model';

/**
 * The M2 planner searches with a deterministic node budget per decision (model.ts `planDecision`). These games include
 * the heaviest turn-1 hands found while calibrating it (seeds 3 and 11: ~2 s per decision before the budget). The real
 * target is ≤ 300 ms per decision on a laptop; the time bound here is loose so a slow CI machine does not flake.
 */
describe('M2 Kewl Tune AI: bounded, deterministic decisions', () => {
  it('every decision stays within the node budget (and well under a second), and replays identically', () => {
    const run = (seeds: number[]) => {
      const cmds: string[] = []; let maxMs = 0; let maxNodes = 0;
      for (const seed of seeds) for (const first of [0, 1] as const) {
        const base = opponentInfo('M2').createAI();
        // structuredClone: skip the AI's per-state cache so every decision is computed.
        const timed: AI = { id: base.id, decide: (s, p) => { const x = structuredClone(s); const t = performance.now(); const c = base.decide(x, p); maxMs = Math.max(maxMs, performance.now() - t); maxNodes = Math.max(maxNodes, lastDecision.nodes); cmds.push(JSON.stringify(c)); return c; } };
        let sess = advance(createDuel({ opponent: 'M2', userDeck: PRIMITE_TRAPS_DECK, first, seed: 1000 + seed * 17, turnLimit: 3, autoPass: 'never' }, timed));
        for (let i = 0; i < 1500 && !sess.state.result; i++) {
          const s = sess.state;
          let next = userCommand(sess, baselineAI.decide(s, 0));
          if (next.state.lastError) next = userCommand(sess, s.window ? { type: 'pass' } : ({ type: 'endTurn' } as Command));
          if (next.state.lastError) break;
          sess = advance(next);
        }
      }
      return { cmds, maxMs, maxNodes };
    };
    const a = run([3, 11]);
    expect(a.maxNodes).toBeLessThanOrEqual(DECISION_NODE_BUDGET);
    expect(a.maxMs).toBeLessThan(1000);
    const b = run([3]); // the same games again: the same commands
    expect(b.cmds).toEqual(a.cmds.slice(0, b.cmds.length));
  }, 60000);
});
