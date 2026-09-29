/** Deck Academy card entries (src/content/deckAcademy.ts DECK_CARDS) by engine card id, for the Library and lessons. */
import { DECK_CARDS } from '../content';
import type { DeckCardEntry } from '../content/types';
import { findCardByName } from '../cards';

const BY_ID = new Map<string, DeckCardEntry>();
for (const e of DECK_CARDS) { const c = findCardByName(e.name); if (c) BY_ID.set(c.id, e); }

export const deckEntry = (cardId: string): DeckCardEntry | undefined => BY_ID.get(cardId);
export const deckEntryByName = (name: string): DeckCardEntry | undefined => DECK_CARDS.find((e) => e.name === name);
export const idOfName = (name: string): string | undefined => findCardByName(name)?.id;
export const ROLE_LABEL: Record<string, string> = {
  engine: 'Engine', 'normal-monster': 'Normal Monster', starter: 'Starter', searcher: 'Searcher', extender: 'Extender', 'trap-monster': 'Trap monster',
  negation: 'Negation', 'hand-trap': 'Hand trap', removal: 'Removal', 'summon-trap': 'Summon trap', 'attack-trap': 'Attack trap', revival: 'Revival',
  protection: 'Protection', draw: 'Draw', floodgate: 'Floodgate', boss: 'Boss', 'extra-toolbox': 'Extra Deck toolbox', 'side-tech': 'Side tech', burn: 'Burn',
};

// Stage 3 compatibility: the UI (Home, Library, LessonView) still imports the V3 names. Remove once it switches to
// deckEntry / deckEntryByName.
/** @deprecated use deckEntry */
export const odionEntry = deckEntry;
/** @deprecated use deckEntryByName */
export const odionEntryByName = deckEntryByName;
