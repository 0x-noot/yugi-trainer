/**
 * Other tables of the Locals Simulator: a fast rating model (no engine games). A match between two NPCs is decided
 * game by game with P(A wins a game) = 1 / (1 + 10^(−(ratingA + deckA − ratingB − deckB) / 400)); a small chance of a
 * timed-out draw. Deck strength is a rough reading of the 2026-07-28 → 09-26 top-cut conversion (data/meta_field.json):
 * the three big decks slightly above the rest.
 *
 * Your deck (Primite Traps, a casual homebrew) is not on that scale: its game-win chance against each meta deck comes
 * from engine games (`PRIMITE_GAME_WIN`), so a simulated match of yours is as honest as the engine can make it.
 */
import type { Rand, SwissMatch } from './swiss';

/** Deck id of the player's deck in a tournament (Primite Traps or an edit of it). */
export const USER_DECK = 'primite';
export const DECK_POWER: Record<string, number> = { M1: 45, M2: 40, M3: 40, M4: 10, M5: 20, M6: 10, M7: 20, M8: 10 };

/**
 * Primite Traps' chance to win one game against each meta deck (average of going first and second), measured with the
 * Primite Traps autopilot (src/duel/pilot.ts) in 50 engine games per matchup (25 seeds × both turn orders, 30-turn
 * limit, seed-by-seed reproducible; measured 2026-09-28; re-measure with `CALIBRATE=1 yarn vitest run src/locals/calibrate.test.ts`).
 * M3's games often reach the turn limit (a draw counts as a loss here).
 * The M4–M8 opponents are Lite (simplified effects), which flatters these numbers; a careful human pilot does somewhat
 * better than the autopilot. Either way this is a casual deck: it loses most games to the top decks.
 */
export const PRIMITE_GAME_WIN: Record<string, number> = { M1: 0.02, M2: 0.06, M3: 0.06, M4: 0.36, M5: 0.22, M6: 0.28, M7: 0.32, M8: 0.08 };
/** The rating-scale edge of Primite Traps vs this deck (negative = you are the underdog). */
export function primiteEdge(deck: string): number {
  const p = Math.min(0.95, Math.max(0.02, PRIMITE_GAME_WIN[deck] ?? 0.15));
  return 400 * Math.log10(p / (1 - p));
}

/** Any deck id that is not one of the eight meta decks is the player's deck (older saved events used another id). */
export const isUserDeck = (deck: string) => !/^M[1-8]$/.test(deck);
export function gameWinP(ra: number, da: string, rb: number, db: string): number {
  let d: number;
  if (isUserDeck(da) && !isUserDeck(db)) d = ra - rb + primiteEdge(db);
  else if (isUserDeck(db) && !isUserDeck(da)) d = ra - rb - primiteEdge(da);
  else d = ra + (DECK_POWER[da] ?? 0) - rb - (DECK_POWER[db] ?? 0);
  return 1 / (1 + Math.pow(10, -d / 400));
}
/** P(win a best-of-3) from P(win a game) (games independent, no draws). */
export function matchWinP(p: number): number { return p * p * (3 - 2 * p); }
/** Simulate a Bo3 between two NPCs (a is the first player of the pairing). */
export function simulateMatch(rand: Rand, a: { id: string; rating: number; deck: string }, b: { id: string; rating: number; deck: string }): Pick<SwissMatch, 'winner' | 'games'> {
  if (rand() < 0.03) return { winner: null, games: [1, 1] };
  const p = gameWinP(a.rating, a.deck, b.rating, b.deck);
  let wa = 0, wb = 0;
  while (wa < 2 && wb < 2) { if (rand() < p) wa++; else wb++; }
  return { winner: wa > wb ? a.id : b.id, games: [wa, wb] };
}
