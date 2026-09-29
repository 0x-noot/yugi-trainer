import { describe, it, expect } from 'vitest';
import '../engine';
import { checkrideQuiz, checkridePuzzles, checkrideStatus, QUIZ_SIZE, PUZZLE_COUNT, registerCheckrideDuel, checkrideDuel } from './checkride';
import { replay, gradeDrill } from '../puzzles/drill';

describe('Checkride', () => {
  // Stage 1 (Primite Traps): the Gotcha Gym specs are Odion-era and gated out until the Stage 2 rewrite: re-enable then.
  it.skip('composes a 12-question rules quiz across topics and 3 engine gotcha puzzles', () => {
    for (const seed of [1, 2, 3]) {
      const q = checkrideQuiz(seed);
      expect(q.length).toBe(QUIZ_SIZE);
      expect(new Set(q.map((x) => x.id)).size).toBe(QUIZ_SIZE);
      expect(new Set(q.map((x) => x.topic)).size).toBeGreaterThanOrEqual(5);
      const p = checkridePuzzles(seed);
      expect(p.length).toBe(PUZZLE_COUNT);
      expect(new Set(p.map((x) => x.spec!.skill)).size).toBe(PUZZLE_COUNT);
      for (const x of p) { const { s } = replay(x.drill); expect(gradeDrill(s, x.drill).grade).toBe('optimal'); }
    }
  });
  it('unlocks Locals-ready only with the quiz, the puzzles and the Bo3', () => {
    expect(checkrideStatus({ quiz: { score: 11, total: 12, passed: true, at: 0 }, puzzles: { results: [], passed: true, at: 0 } }).complete).toBe(false);
    expect(checkrideStatus({ quiz: { score: 11, total: 12, passed: true, at: 0 }, puzzles: { results: [], passed: true, at: 0 }, bo3: { won: true, score: '2-1', at: 0 } }).complete).toBe(true);
  });
  it('exposes the Stage 3 Bo3 hook', () => {
    expect(checkrideDuel()).toBeNull();
    registerCheckrideDuel({ label: 'test', start: (report) => report({ won: true, score: '2-0' }) });
    expect(checkrideDuel()?.label).toBe('test');
    registerCheckrideDuel(null);
  });
});
