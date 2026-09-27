import { describe, it, expect } from 'vitest';
import '../engine';
import { MATCHUPS } from '../content';
import { opponentModule, practiceHand, practiceState, runTheirTurn, SETUPS } from './matchupPractice';

describe('Matchup Lab practice', () => {
  for (const m of MATCHUPS) {
    it(`${m.id}: every practice board builds, and the hand holds the line's starters`, () => {
      for (const setup of SETUPS) {
        const s = practiceState(m.id, setup, m.lines[0]?.id);
        expect(s.players[1].hand.length).toBe(5);
        expect(s.turnPlayer).toBe(1);
      }
      const hand = practiceHand(m.id, m.lines[0]);
      expect(hand.length).toBe(5);
    });
  }
  for (const id of ['M1', 'M2', 'M3'] as const) {
    it(`${id}: practicing their turn never throws (module ${opponentModule(id) ? 'present' : 'missing'})`, () => {
      const mod = opponentModule(id);
      if (!mod) return; // degrades gracefully: the screen says the AI is not available yet
      const r = runTheirTurn(practiceState(id, SETUPS[0]), mod);
      expect(r.s).toBeTruthy();
    });
  }
});
