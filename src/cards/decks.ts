import { DECK_DATA } from './deckData';
import { CURRENT_DECK } from '../current/deck';

export interface DeckList {
  name: string;
  main: Record<string, number>;
  extra: Record<string, number>;
  side: Record<string, number>;
}

const copy = (r: Readonly<Record<string, number>>): Record<string, number> => ({ ...r });

/** Primite Odion — Greenville WCQ Regional winner (Jan 2026), legalized for the 2026-09-21 list (docs/DECKLIST.md). */
export const ODION_DECK: DeckList = {
  name: 'Primite Odion',
  main: copy(DECK_DATA.odion.main),
  extra: copy(DECK_DATA.odion.extra),
  side: copy(DECK_DATA.odion.side),
};
/** The default deck of the app is the Odion list. */
export const DEFAULT_DECK: DeckList = CURRENT_DECK;
/** Optional upgrades from the newest Odion lists (docs/ODION_PLAN.md §2). Data + effects; not in the default list. */
export const ODION_UPGRADES: string[] = [...DECK_DATA.upgrades];

export type MetaDeckId = 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8';
export interface MetaDeck {
  id: MetaDeckId;
  name: string;
  /** Share of all TCG top cuts, 2026-07-28 → 2026-09-26 (data/meta_field.json). */
  share: number;
  /** Share renormalized over the 8 modeled decks; sums to 1. Use it to draw opponents (Locals Simulator). */
  weight: number;
  /** 'full' = real card effects + line-script AI; 'lite' = real data, scripted tagged events (docs/ODION_PLAN.md §3). */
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
