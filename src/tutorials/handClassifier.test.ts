import { describe, it, expect } from 'vitest';
import { classifyHand } from './handClassifier';

const act = (ids: string[], first: boolean) => Object.fromEntries(classifyHand(ids, first).advice.map((a) => [a.cardId, a.action]));

describe('opening-hand classifier', () => {
  it('going first: Treasures plays, Traps are Set, Ash is held', () => {
    expect(act(['treasures-of-the-kings', 'solemn-warning', 'dominus-purge', 'infinite-impermanence', 'ash-blossom-and-joyous-spring'], true)).toEqual({
      'treasures-of-the-kings': 'play', 'solemn-warning': 'set', 'dominus-purge': 'set', 'infinite-impermanence': 'set', 'ash-blossom-and-joyous-spring': 'hold',
    });
  });
  it('going first with six Spell/Trap cards for five zones keeps Songs of the Dominators (gotcha gg-set-01)', () => {
    const a = act(['treasures-of-the-kings', 'dominus-impulse', 'dominus-purge', 'songs-of-the-dominators', 'infinite-impermanence'], true);
    expect(a['songs-of-the-dominators']).toBe('hold');
    expect(a['dominus-purge']).toBe('set');
    expect(a['infinite-impermanence']).toBe('set');
  });
  it('going first: a second Treasures is held, Pot of Extravagance is played first, Ether Beryl waits behind The Man', () => {
    const p = classifyHand(['pot-of-extravagance', 'treasures-of-the-kings', 'treasures-of-the-kings', 'primite-dragon-ether-beryl', 'solemn-warning'], true);
    expect(p.advice.map((x) => x.action)).toEqual(['play', 'play', 'hold', 'hold', 'set']);
    expect(p.plan).toMatch(/^Pot of Extravagance first/);
  });
  it('going second: hand traps are held for their turn, the engine is played on yours', () => {
    expect(act(['ash-blossom-and-joyous-spring', 'primite-lordly-lode', 'primite-drillbeam', 'treasures-of-the-kings', 'solemn-warning'], false)).toEqual({
      'ash-blossom-and-joyous-spring': 'hold', 'primite-lordly-lode': 'play', 'primite-drillbeam': 'play', 'treasures-of-the-kings': 'play', 'solemn-warning': 'set',
    });
    expect(classifyHand(['solemn-warning', 'dominus-impulse', 'angel-trumpeter', 'verdict-of-anubis', 'apophis-the-serpent'], false).verdict).toBe('bricky');
  });
});
