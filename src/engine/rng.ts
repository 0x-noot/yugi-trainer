/** Deterministic mulberry32 PRNG. State is a single uint32 stored in GameState. */
export function nextRandom(state: number): { value: number; state: number } {
  let a = (state + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: a };
}
export function seedFromString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
export function shuffleWith<T>(arr: T[], rngState: number): { arr: T[]; state: number } {
  const a = arr.slice();
  let st = rngState;
  for (let i = a.length - 1; i > 0; i--) {
    const r = nextRandom(st);
    st = r.state;
    const j = Math.floor(r.value * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return { arr: a, state: st };
}
