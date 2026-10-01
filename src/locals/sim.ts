/**
 * Other tables of the Locals Simulator: a fast rating model (no engine games). A match between two NPCs is decided
 * game by game with P(A wins a game) = 1 / (1 + 10^(−(ratingA + deckA − ratingB − deckB) / 400)); a small chance of a
 * timed-out draw. Deck strength is a rough reading of the 2026-07-28 → 09-26 top-cut conversion (data/meta_field.json):
 * the three big decks slightly above the rest.
 */
import type { Rand, SwissMatch } from './swiss';

export const DECK_POWER: Record<string, number> = { M1: 45, M2: 40, M3: 40, M4: 10, M5: 20, M6: 10, M7: 20, M8: 10, odion: 25 };
export function gameWinP(ra: number, da: string, rb: number, db: string): number {
  const d = ra + (DECK_POWER[da] ?? 0) - rb - (DECK_POWER[db] ?? 0);
  return 1 / (1 + Math.pow(10, -d / 400));
}
/** Simulate a Bo3 between two NPCs (a is the first player of the pairing). */
export function simulateMatch(rand: Rand, a: { id: string; rating: number; deck: string }, b: { id: string; rating: number; deck: string }): Pick<SwissMatch, 'winner' | 'games'> {
  if (rand() < 0.03) return { winner: null, games: [1, 1] };
  const p = gameWinP(a.rating, a.deck, b.rating, b.deck);
  let wa = 0, wb = 0;
  while (wa < 2 && wb < 2) { if (rand() < p) wa++; else wb++; }
  return { winner: wa > wb ? a.id : b.id, games: [wa, wb] };
}
