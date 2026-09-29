import { describe, it, expect } from 'vitest';
import '../engine';
import { replay, startDrill } from '../puzzles/drill';
import { CORE_LINES, currentStep, lineSolution } from './coreLines';

describe('Core Lines Lab', () => {
  it('has the three Primite Traps lines (docs/PRIMITE_PLAN.md §4 item 3)', () => {
    expect(CORE_LINES.map((l) => l.id)).toEqual(['first', 'second', 'eldlich']);
  });
  for (const line of CORE_LINES) {
    it(`${line.id}: the guided line replays on the engine to its end board`, () => {
      const start = startDrill(line.drill);
      expect(line.goal(start)).toBe(false);
      expect(currentStep(line, start)?.id).toBe(line.steps[0].id);
      const { s } = replay(line.drill, lineSolution(line));
      expect(line.goal(s), `${line.id}: ${line.goalText}`).toBe(true);
      expect(currentStep(line, s)).toBeNull();
    });
  }
});
