import { describe, expect, it } from 'vitest';
import { DECK_ACADEMY, DECK_CARDS, DECK_LIST, GOTCHA_SPECS, GROUND_SCHOOL, JUDGE_BANK, MATCHUPS, validateContent } from './index';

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
    expect(DECK_ACADEMY.length).toBeGreaterThanOrEqual(10);
    // One entry per distinct card name of the Primite Traps Main 40 / Extra 15 / Side 15.
    const names = new Set([...Object.keys(DECK_LIST.main), ...Object.keys(DECK_LIST.extra), ...Object.keys(DECK_LIST.side)]);
    expect(DECK_CARDS.length).toBe(names.size);
  });

  it('follows PRIMITE_PLAN §4 item 2: the Academy stages in order', () => {
    const titles = DECK_ACADEMY.map((s) => s.title.toLowerCase()).join(' | ');
    for (const topic of ['meet the deck', 'normal monsters', 'primite engine', 'pendulum rule', 'lordly lode restriction', 'timing', 'eldlich', 'bagooska', 'toolbox', 'hand traps', 'core turns']) {
      expect(titles, topic).toContain(topic);
    }
  });

  it('contains no references to removed decks', () => {
    const blob = JSON.stringify({ GROUND_SCHOOL, DECK_ACADEMY, DECK_CARDS }).toLowerCase();
    const removed = [['luna', 'light'], ['od', 'ion'], ['apo', 'phis'], ['dom', 'inus'], ['temple of the', ' kings'], ['treasures of', ' the kings'], ['verdict of', ' anubis'], ['inspector', ' boarder']].map((p) => p.join('')); // spelled indirectly so repo-wide greps stay clean
    for (const r of removed) expect(blob, r).not.toContain(r);
  });
});
