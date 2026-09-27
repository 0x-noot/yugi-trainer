/** Odion Academy card entries (src/content/odionAcademy.ts ODION_CARDS) by engine card id, for the Library and lessons. */
import { ODION_CARDS } from '../content';
import type { OdionCardEntry } from '../content/types';
import { findCardByName } from '../cards';

const BY_ID = new Map<string, OdionCardEntry>();
for (const e of ODION_CARDS) { const c = findCardByName(e.name); if (c) BY_ID.set(c.id, e); }

export const odionEntry = (cardId: string): OdionCardEntry | undefined => BY_ID.get(cardId);
export const odionEntryByName = (name: string): OdionCardEntry | undefined => ODION_CARDS.find((e) => e.name === name);
export const idOfName = (name: string): string | undefined => findCardByName(name)?.id;
export const ROLE_LABEL: Record<string, string> = {
  engine: 'Engine', starter: 'Starter', searcher: 'Searcher', extender: 'Extender', 'trap-monster': 'Trap monster', negation: 'Negation', 'hand-trap': 'Hand trap',
  removal: 'Removal', draw: 'Draw', floodgate: 'Floodgate', boss: 'Boss', 'extra-toolbox': 'Extra Deck toolbox', 'side-tech': 'Side tech', burn: 'Burn',
};
