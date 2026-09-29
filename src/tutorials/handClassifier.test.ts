import { describe, it, expect } from 'vitest';
import { classifyHand } from './handClassifier';

const act = (ids: string[], first: boolean) => Object.fromEntries(classifyHand(ids, first).advice.map((a) => [a.cardId, a.action]));

describe('opening-hand classifier (Primite Traps)', () => {
  it('going first: Lode and a Level 4 play (Bagooska line), Traps are Set, Ash is held', () => {
    expect(act(['primite-lordly-lode', 'gemini-elf', 'bottomless-trap-hole', 'torrential-tribute', 'ash-blossom-and-joyous-spring'], true)).toEqual({
      'primite-lordly-lode': 'play', 'gemini-elf': 'play', 'bottomless-trap-hole': 'set', 'torrential-tribute': 'set', 'ash-blossom-and-joyous-spring': 'hold',
    });
    const p = classifyHand(['primite-lordly-lode', 'gemini-elf', 'bottomless-trap-hole', 'torrential-tribute', 'ash-blossom-and-joyous-spring'], true);
    expect(p.plan).toMatch(/declare Gil Garth → Normal Summon Gemini Elf → Bagooska in Defense Position/);
    expect(p.verdict).toBe('strong');
  });
  it('going first: a second Level 4 is kept as the Drillbeam reveal; Impermanence is Set, never held', () => {
    const a = act(['primite-lordly-lode', 'gil-garth', 'opticlops', 'primite-drillbeam', 'infinite-impermanence'], true);
    expect(a['gil-garth']).toBe('play');
    expect(a['opticlops']).toBe('hold');
    expect(a['primite-drillbeam']).toBe('set');
    expect(a['infinite-impermanence']).toBe('set');
  });
  it('going first: more Spells/Traps than zones keeps the least urgent ones in hand; Mulcharmys are dead', () => {
    const a = act(['primite-lordly-lode', 'call-of-the-haunted', 'book-of-moon', 'magic-cylinder', 'storming-mirror-force', 'mulcharmy-fuwalos'], true);
    expect(a['primite-lordly-lode']).toBe('play');
    expect(a['call-of-the-haunted']).toBe('hold');
    expect(a['magic-cylinder']).toBe('set');
    expect(a['mulcharmy-fuwalos']).toBe('hold');
  });
  it('going second: hand traps are held for their turn, breakers and the engine are played on yours', () => {
    expect(act(['ash-blossom-and-joyous-spring', 'primite-lordly-lode', 'primite-drillbeam', 'dark-ruler-no-more', 'torrential-tribute'], false)).toEqual({
      'ash-blossom-and-joyous-spring': 'hold', 'primite-lordly-lode': 'play', 'primite-drillbeam': 'play', 'dark-ruler-no-more': 'play', 'torrential-tribute': 'set',
    });
    expect(classifyHand(['ring-of-destruction', 'magic-cylinder', 'dark-magician', 'call-of-the-haunted', 'storming-mirror-force'], false).verdict).toBe('bricky');
  });
});
