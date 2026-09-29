import { describe, it, expect } from 'vitest';
import '../engine';
import { CURATED } from './curated';
import { scenario } from '../engine/scenario';
import { start, play } from '../engine/checks/harness';
import { scripted } from '../opponents/policies';

describe('curated puzzles', () => {
  it('has puzzles with unique ids (warm-ups + Gotcha Gym)', () => {
    // Stage 1 (Primite Traps): the Odion-era Gotcha specs are gated out until the Stage 2 rewrite; restore ">= 30" then.
    expect(CURATED.length).toBeGreaterThanOrEqual(4);
    expect(new Set(CURATED.map((p) => p.id)).size).toBe(CURATED.length);
  });
  for (const p of CURATED) {
    if (p.kind !== 'interactive') continue;
    it(`solution replays: ${p.id}`, () => {
      let g = start(scenario(p.scenario), p.policy ? scripted(p.id, p.policy) : undefined);
      for (const st of p.solution) g = play(g, st.label, ...(st.picks ?? []));
      if (p.giveUp?.grade === 'optimal') expect(p.goal(g.s)).toBe(false);
      else expect(p.goal(g.s)).toBe(true);
    });
  }
  it('every choice puzzle has exactly one optimal option (or is multi)', () => {
    for (const p of CURATED) if (p.kind === 'choice' && !p.multi) expect(p.options.filter((o) => o.grade === 'optimal').length, p.id).toBe(1);
  });
});
