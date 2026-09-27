import { describe, it, expect } from 'vitest';

/**
 * Source hygiene: patterns that compile fine and pass the unit tests but break the real app.
 * (Both were found in the browser QA of V3 Stage 4.)
 */
const RAW = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
/** The sources without comment lines (docs may name the patterns they warn about). */
const SOURCES = Object.fromEntries(Object.entries(RAW).map(([f, src]) => [f, src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n')]));

describe('source hygiene', () => {
  it('no `Object.keys(import.meta.glob(…))`: Vite compiles it to the keys only and never imports the modules (Vitest does)', () => {
    const bad = Object.entries(SOURCES).filter(([, src]) => /Object\.keys\(\s*import\.meta\.glob\(/.test(src)).map(([f]) => f);
    expect(bad).toEqual([]);
  });
  it('no Tailwind arbitrary shadow ending in a CSS variable (`shadow-[…,var(--shadow-2)]` compiles as a shadow COLOR): use `[box-shadow:…]`', () => {
    const bad = Object.entries(SOURCES).flatMap(([f, src]) => (src.match(/!?shadow-\[[^\]\s]*,var\(--shadow-\d\)\]/g) ?? []).map((m) => `${f}: ${m}`));
    expect(bad).toEqual([]);
  });
});
