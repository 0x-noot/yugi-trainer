import { describe, it, expect } from 'vitest';
import '../engine';
import { legalMoves } from '../engine/legal';
import { replay, gradeDrill, startDrill } from '../puzzles/drill';
import { ALL_TABLES, TABLE_DRILLS, TABLE_PENDING, tableEngine } from './tableDrills';

describe('Ground School / Academy table scenarios on the engine', () => {
  it('every table scenario has an engine drill', () => {
    for (const { scenario } of ALL_TABLES) {
      expect(TABLE_PENDING[scenario.id], scenario.id).toBeUndefined();
      expect(TABLE_DRILLS[scenario.id], scenario.id).toBeTruthy();
    }
    expect(ALL_TABLES.length).toBeGreaterThanOrEqual(10);
  });
  for (const { owner, scenario } of ALL_TABLES) {
    const d = TABLE_DRILLS[scenario.id];
    if (!d) continue;
    const e = tableEngine(scenario.id)!;
    it(`${owner} / ${scenario.id}: the start position builds, waiting for the learner`, () => {
      const s = startDrill(d);
      expect(s.lastError).toBeNull();
      expect(legalMoves(s, 0).length + (s.pending ? 1 : 0)).toBeGreaterThan(0);
      expect(replay(d, []).finished, 'the drill must not be complete before the learner acts').toBe(false);
    });
    if (d.unsupported?.()) {
      it(`${scenario.id}: runs as a decision until the engine supports it`, () => { expect(d.unsupported!()).toMatch(/engine|module/); });
      continue;
    }
    it(`${scenario.id}: the optimal line replays and grades optimal`, () => {
      const { s, finished } = replay(d);
      expect(finished).toBe(true);
      const g = gradeDrill(s, d);
      expect(g.grade, `${g.text} — ${g.why}`).toBe('optimal');
    });
    for (const [i, alt] of (e.alts ?? []).entries()) {
      it(`${scenario.id}: alternative line ${i + 1} grades ${alt.grade}`, () => {
        const { s, finished } = replay(d, alt.steps);
        expect(finished).toBe(true);
        const g = gradeDrill(s, d);
        expect(g.grade, `${g.text} — ${g.why}`).toBe(alt.grade);
      });
    }
    if (e.illegal?.length) {
      it(`${scenario.id}: the expected actions graded "illegal" are not offered`, () => {
        const labels = legalMoves(startDrill(d), 0).map((m) => m.label);
        for (const i of e.illegal!) {
          const x = scenario.expected[i];
          expect(x.grade).toBe('illegal');
          if (x.card) expect(labels.filter((l) => l.startsWith(x.card!) || l.includes(`Summon ${x.card}`)), `${x.card} should not be offered`).toEqual([]);
        }
      });
    }
  }
});
