import { describe, it, expect } from 'vitest';
import { learningPath, nextStep, DUEL_TARGET } from './path';
import { emptyProgress } from '../ui/store';

describe('flight plan: the Duel & Locals step', () => {
  it('is available with the duel module and done after 3 finished duels and 1 locals event', () => {
    const p = emptyProgress();
    let step = learningPath(p, { duelAvailable: true }).find((s) => s.id === 'duel')!;
    expect(step.soon).toBeFalsy();
    expect(step.route).toBe('duel');
    expect(step.done).toBe(false);
    p.curriculum.duelGames = DUEL_TARGET;
    step = learningPath(p, { duelAvailable: true }).find((s) => s.id === 'duel')!;
    expect(step.route).toBe('locals');
    expect(step.progress).toBeCloseTo(0.5);
    p.curriculum.localsEvents = ['t1'];
    step = learningPath(p, { duelAvailable: true }).find((s) => s.id === 'duel')!;
    expect(step.done).toBe(true);
    expect(step.detail).toBe('3/3 duels · 1 locals event');
  });
  it('without the duel module it is marked unavailable and skipped by "Continue"', () => {
    const p = emptyProgress();
    const path = learningPath(p, { duelAvailable: false });
    expect(path.find((s) => s.id === 'duel')!.soon).toBe(true);
    for (const s of path) if (s.id !== 'duel' && s.id !== 'checkride') s.done = true;
    expect(nextStep(path).id).toBe('checkride');
  });
});
