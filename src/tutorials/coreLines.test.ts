import { describe, it, expect } from 'vitest';
import '../engine';
import { replay, startDrill } from '../puzzles/drill';
import { CORE_LINES, currentStep, lineSolution } from './coreLines';

// Stage 1 (Primite Traps): the three lines below are the old Odion lines (their cards were removed). Curriculum A rewrites
// them as the Primite Traps lines (docs/PRIMITE_PLAN.md §4.3); re-enable this suite then.
describe.skip('Core Lines Lab', () => {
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
