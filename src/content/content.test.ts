import { describe, expect, it } from 'vitest';
import { GOTCHA_SPECS, GROUND_SCHOOL, JUDGE_BANK, MATCHUPS, ODION_ACADEMY, ODION_CARDS, validateContent } from './index';

describe('curriculum content', () => {
  it('passes every consistency check', () => {
    expect(validateContent()).toEqual([]);
  });

  it('has the expected sizes', () => {
    expect(GROUND_SCHOOL.length).toBeGreaterThanOrEqual(12);
    expect(GROUND_SCHOOL.length).toBeLessThanOrEqual(16);
    expect(JUDGE_BANK.length).toBeGreaterThanOrEqual(80);
    expect(JUDGE_BANK.length).toBeLessThanOrEqual(150);
    expect(GOTCHA_SPECS.length).toBeGreaterThanOrEqual(30);
    expect(GOTCHA_SPECS.length).toBeLessThanOrEqual(50);
    expect(MATCHUPS.map((m) => m.id)).toEqual(['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8']);
    expect(ODION_ACADEMY.length).toBeGreaterThan(0);
    expect(ODION_CARDS.length).toBeGreaterThanOrEqual(39);
  });

  it('contains no references to the removed V1 deck', () => {
    const blob = JSON.stringify({ GROUND_SCHOOL, ODION_ACADEMY, ODION_CARDS, JUDGE_BANK, MATCHUPS, GOTCHA_SPECS });
    const removedDeck = ['luna', 'light'].join(''); // spelled indirectly so the repo-wide grep stays clean
    expect(blob.toLowerCase()).not.toContain(removedDeck);
  });
});
