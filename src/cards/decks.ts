import { DECK_DATA } from './deckData';

export interface DeckList {
  name: string;
  main: Record<string, number>;
  extra: Record<string, number>;
  side: Record<string, number>;
}

const copy = (r: Readonly<Record<string, number>>): Record<string, number> => ({ ...r });

/**
 * Primite Traps: the player's casual trap deck, built only from cards they own and legal on the 2026-09-21 list
 * (docs/PRIMITE_PLAN.md §2, docs/DECKLIST.md). A homebrew for learning and locals, not a meta deck.
 */
export const PRIMITE_TRAPS_DECK: DeckList = {
  name: 'Primite Traps',
  main: copy(DECK_DATA.primite.main),
  extra: copy(DECK_DATA.primite.extra),
  side: copy(DECK_DATA.primite.side),
};
/** The default deck of the app is the Primite Traps list. */
export const DEFAULT_DECK: DeckList = PRIMITE_TRAPS_DECK;

/** The player's collection: card id -> copies owned (collection.json). Every owned card has card data. */
export const COLLECTION: Readonly<Record<string, number>> = Object.freeze(copy(DECK_DATA.collection));
/** Copies of a card the player owns (0 if none). */
export function ownedCount(cardId: string): number { return COLLECTION[cardId] ?? 0; }
/** Cards a list uses more copies of than the player owns (Main + Extra + Side together): id -> { used, owned }. */
export function overOwned(list: Pick<DeckList, 'main' | 'extra' | 'side'>): Record<string, { used: number; owned: number }> {
  const used: Record<string, number> = {};
  for (const zone of [list.main, list.extra, list.side]) for (const [id, n] of Object.entries(zone)) used[id] = (used[id] ?? 0) + n;
  const out: Record<string, { used: number; owned: number }> = {};
  for (const [id, n] of Object.entries(used)) if (n > ownedCount(id)) out[id] = { used: n, owned: ownedCount(id) };
  return out;
}

export type MetaDeckId = 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8';
export interface MetaDeck {
  id: MetaDeckId;
  name: string;
  /** Share of all TCG top cuts, 2026-07-28 → 2026-09-26 (data/meta_field.json). */
  share: number;
  /** Share renormalized over the 8 modeled decks; sums to 1. Use it to draw opponents (Locals Simulator). */
  weight: number;
  /** 'full' = real card effects + line-script AI; 'lite' = real data, scripted tagged events (docs/PRIMITE_PLAN.md §3). */
  fidelity: 'full' | 'lite';
  representative: { event: string; date: string; placement: string };
  /** Legal list: the representative list with the post-list rebuild applied (work/meta/M*_map.md §2). */
  deck: DeckList;
  /** The legalized representative list before the rebuild. */
  representativeList: DeckList;
}
const FIDELITY: Record<MetaDeckId, 'full' | 'lite'> = { M1: 'full', M2: 'full', M3: 'full', M4: 'lite', M5: 'lite', M6: 'lite', M7: 'lite', M8: 'lite' };

export const META_DECKS: MetaDeck[] = DECK_DATA.meta.map((m) => ({
  id: m.id as MetaDeckId,
  name: m.name,
  share: m.share,
  weight: m.weight,
  fidelity: FIDELITY[m.id as MetaDeckId],
  representative: { event: m.representative.event, date: m.representative.date, placement: m.representative.placement },
  deck: { name: m.name, main: copy(m.list.main), extra: copy(m.list.extra), side: copy(m.list.side) },
  representativeList: { name: `${m.name} (representative)`, main: copy(m.representativeList.main), extra: copy(m.representativeList.extra), side: copy(m.representativeList.side) },
}));
export function metaDeck(id: MetaDeckId): MetaDeck {
  const d = META_DECKS.find((x) => x.id === id);
  if (!d) throw new Error(`Unknown meta deck ${id}`);
  return d;
}

export function expandDeck(list: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [id, n] of Object.entries(list)) for (let i = 0; i < n; i++) out.push(id);
  return out;
}
export function deckSize(list: Record<string, number>): number {
  return Object.values(list).reduce((a, b) => a + b, 0);
}
