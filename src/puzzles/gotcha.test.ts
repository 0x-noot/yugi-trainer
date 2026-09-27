import { describe, it, expect } from 'vitest';
import '../engine';
import { GOTCHA_SPECS } from '../content';
import { legalMoves } from '../engine/legal';
import { GOTCHA_PUZZLES, DROPPED_SPECS, GOTCHA_ENGINE } from './gotcha';
import { replay, gradeDrill, startDrill } from './drill';

describe('Gotcha Gym', () => {
  it('covers every spec: engine drill, decision, or dropped with a reason', () => {
    const ids = new Set(GOTCHA_PUZZLES.map((p) => p.id));
    for (const g of GOTCHA_SPECS) expect(ids.has(g.id) || !!DROPPED_SPECS[g.id], g.id).toBe(true);
    for (const id of Object.keys(DROPPED_SPECS)) expect(ids.has(id), `${id} is both dropped and implemented`).toBe(false);
    expect(GOTCHA_PUZZLES.length + Object.keys(DROPPED_SPECS).length).toBe(GOTCHA_SPECS.length);
  });

  for (const p of GOTCHA_PUZZLES) {
    if (p.kind === 'drill') {
      it(`${p.id}: the solution replays on the engine and grades optimal`, () => {
        const { s, finished } = replay(p.drill);
        expect(finished, `${p.id} did not reach its grading point`).toBe(true);
        const g = gradeDrill(s, p.drill);
        expect(g.grade, `${p.id}: ${g.text} — ${g.why}`).toBe('optimal');
      });
      const eng = GOTCHA_ENGINE[p.id];
      for (const [i, alt] of (eng?.alts ?? []).entries()) {
        it(`${p.id}: alternative line ${i + 1} grades ${alt.grade}`, () => {
          const { s, finished } = replay(p.drill, alt.steps);
          expect(finished, `${p.id} alt ${i + 1} did not reach its grading point`).toBe(true);
          const g = gradeDrill(s, p.drill);
          expect(g.grade, `${p.id} alt ${i + 1}: ${g.text} — ${g.why}`).toBe(alt.grade);
        });
      }
      if (eng?.illegalCards?.length) {
        it(`${p.id}: the options graded "illegal" are not offered by the engine`, () => {
          const s = startDrill(p.drill);
          const labels = legalMoves(s, 0).map((m) => m.label);
          for (const oid of eng.illegalCards!) {
            const o = p.spec!.options.find((x) => x.id === oid)!;
            expect(o.grade, `${p.id} option ${oid}`).toBe('illegal');
            for (const c of o.cards ?? []) expect(labels.filter((l) => l.startsWith(c)), `${p.id} option ${oid}: ${c} should not be activatable`).toEqual([]);
          }
        });
      }
    } else if (p.kind === 'choice' && p.verify) {
      it(`${p.id}: the engine agrees with the answer key`, () => { expect(p.verify!()).toBeNull(); });
    }
  }
});
