import { describe, expect, it } from 'vitest';
import { analysePhysicalHand, EXTRA_DECK, GOING_SECOND_IN, GOING_SECOND_OUT, KEY_CARDS, MAIN_DECK, SAGE_LINE, SIDE_DECK, TIMING_SCENARIOS } from './data';

describe('Blue-Eyes Tonight content', () => {
  it('matches the physical 40/15/15 deck', () => {
    expect(MAIN_DECK.reduce((n, c) => n + c.count, 0)).toBe(40);
    expect(EXTRA_DECK.reduce((n, c) => n + c.count, 0)).toBe(15);
    expect(SIDE_DECK.reduce((n, c) => n + c.count, 0)).toBe(15);
  });

  it('has a complete nine-step Sage line with known visual cards', () => {
    expect(SAGE_LINE).toHaveLength(9);
    expect(SAGE_LINE[0].cards).toContain('Sage with Eyes of Blue');
    expect(SAGE_LINE.at(-1)?.cards).toContain('Blue-Eyes Spirit Dragon');
    for (const step of SAGE_LINE) for (const name of step.cards) expect(KEY_CARDS[name]).toBeTruthy();
  });

  it('grades every timing scenario', () => {
    for (const scenario of TIMING_SCENARIOS) {
      expect(scenario.choices.some((choice) => choice.id === scenario.correct)).toBe(true);
      for (const choice of scenario.choices) expect(scenario.feedback[choice.id]).toBeTruthy();
    }
  });

  it('coaches Sage, Melody, and defensive hands differently', () => {
    expect(analysePhysicalHand(['Sage with Eyes of Blue']).headline).toContain('Sage');
    expect(analysePhysicalHand(['The Melody of Awakening Dragon', 'The White Stone of Ancients']).discard).toBe('The White Stone of Ancients');
    expect(analysePhysicalHand(['Infinite Impermanence', 'Effect Veiler']).headline).toContain('defensive');
  });

  it('keeps the going-second swap even', () => {
    expect(GOING_SECOND_OUT).toHaveLength(4);
    expect(GOING_SECOND_IN).toHaveLength(4);
  });
});
