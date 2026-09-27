/**
 * Fast state copy for `apply` (pure transitions).
 *
 * `structuredClone` of the whole state used to dominate the cost of a command (and of every AI lookahead), mostly because
 * it deep-copied the event log, which only grows. This copy:
 * - shares the event OBJECTS (an event is never mutated after `emit`; the array itself is copied, so appending to the new
 *   state never touches the old one) — O(n) pointer copy instead of a deep copy;
 * - copies every card instance, player, Chain Link, trigger and delayed action with a plain JS deep copy (they are plain
 *   data: objects, arrays, primitives), which is several times faster than `structuredClone` for many small objects.
 * Any field a module adds to the state or to a card is copied too (generic deep copy), so nothing is shared by accident.
 */
import type { GameState } from './types';

/** Deep copy of plain data (objects, arrays, primitives). */
export function deepCopy<T>(v: T): T {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) {
    const out = new Array(v.length);
    for (let i = 0; i < v.length; i++) out[i] = deepCopy(v[i]);
    return out as T;
  }
  const out: Record<string, unknown> = {};
  for (const k in v as Record<string, unknown>) out[k] = deepCopy((v as Record<string, unknown>)[k]);
  return out as T;
}

export function cloneState(s: GameState): GameState {
  const out = {} as Record<string, unknown>;
  for (const k in s) {
    const v = (s as unknown as Record<string, unknown>)[k];
    if (k === 'events') out.events = (v as unknown[]).slice();
    else if (k === 'cards') {
      const cards: Record<string, unknown> = {};
      const src = v as Record<string, unknown>;
      for (const uid in src) cards[uid] = deepCopy(src[uid]);
      out.cards = cards;
    } else out[k] = deepCopy(v);
  }
  return out as unknown as GameState;
}
