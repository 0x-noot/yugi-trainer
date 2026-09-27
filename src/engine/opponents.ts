/**
 * Opponent registry. Each meta deck's AI lives in `src/opponents/<deck>/index.ts` (Stage 2 full decks) or
 * `src/opponents/lite/...` (Stage 3) and exports `opponent: OpponentModule` (or `opponents: OpponentModule[]`).
 * They are discovered automatically — nobody edits a shared list. Decks without a module fall back to the baseline AI.
 */
import type { AI } from './ai';
import { baselineAI } from './ai';
import { META_DECKS, type MetaDeckId, type DeckList } from '../cards/decks';

export interface OpponentModule {
  /** Meta deck id (M1..M8). */
  id: MetaDeckId;
  ai: AI;
  fidelity: 'full' | 'lite';
  /** Deck to use (defaults to META_DECKS[id].deck). */
  deck?: DeckList;
  notes?: string;
}

const found = import.meta.glob<{ opponent?: OpponentModule; opponents?: OpponentModule[] }>('../opponents/*/index.ts', { eager: true });
export const OPPONENT_MODULES: OpponentModule[] = Object.values(found).flatMap((m) => [...(m.opponent ? [m.opponent] : []), ...(m.opponents ?? [])]);

/** The AI and deck to use against meta deck `id` (baseline AI when no module registered it yet). */
export function opponentFor(id: MetaDeckId): OpponentModule {
  const mod = OPPONENT_MODULES.find((m) => m.id === id);
  const meta = META_DECKS.find((d) => d.id === id)!;
  return mod ?? { id, ai: baselineAI, fidelity: meta.fidelity, deck: meta.deck, notes: 'Baseline AI placeholder (no opponent module yet)' };
}
