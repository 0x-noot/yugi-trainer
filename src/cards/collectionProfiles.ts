import { ODION_DECK, type DeckList } from './decks';
import { getCard } from './index';

export type CollectionState = 'owned' | 'incoming' | 'missing';
export type DeckProfileId = 'owned-now' | 'incoming' | 'post-box' | 'target-upgrade';

/**
 * Snapshot of cards in the target list only. The workspace inventory JSON is the
 * authority; this small, typed projection is intentionally easy to audit in-app.
 * Updated 2026-09-30 before the Maze of the Master box was opened.
 */
export const TARGET_COLLECTION: Record<string, { owned: number; incoming: number }> = {
  'ash-blossom-and-joyous-spring': { owned: 3, incoming: 0 },
  'called-by-the-grave': { owned: 3, incoming: 0 },
  'terraforming': { owned: 0, incoming: 1 },
  'pot-of-extravagance': { owned: 0, incoming: 2 },
  'pot-of-prosperity': { owned: 1, incoming: 0 },
  'primite-drillbeam': { owned: 2, incoming: 0 },
  'primite-lordly-lode': { owned: 3, incoming: 0 },
  'apophis-the-swamp-deity': { owned: 0, incoming: 2 },
  'infinite-impermanence': { owned: 3, incoming: 0 },
  'verdict-of-anubis': { owned: 0, incoming: 1 },
  'inspector-boarder': { owned: 0, incoming: 1 },
  'number-41-bagooska-the-terribly-tired-tapir': { owned: 1, incoming: 1 },
  'super-starslayer-ty-phon-sky-crisis': { owned: 0, incoming: 2 },
  'time-thief-redoer': { owned: 1, incoming: 0 },
  'sp-little-knight': { owned: 2, incoming: 0 },
  'silhouhatte-rabbit': { owned: 0, incoming: 1 },
  'ip-masquerena': { owned: 2, incoming: 0 },
  'psy-frame-driver': { owned: 0, incoming: 1 },
  'psy-framegear-gamma': { owned: 0, incoming: 1 },
  'anti-spell-fragrance': { owned: 0, incoming: 1 },
  'solemn-judgment': { owned: 0, incoming: 1 },
};

export interface TargetSlot {
  id: string;
  name: string;
  zone: 'main' | 'extra' | 'side';
  wanted: number;
  owned: number;
  incoming: number;
  covered: number;
  missing: number;
  state: CollectionState;
}

export function targetSlots(deck: DeckList = ODION_DECK): TargetSlot[] {
  const out: TargetSlot[] = [];
  for (const zone of ['main', 'extra', 'side'] as const) {
    for (const [id, wanted] of Object.entries(deck[zone])) {
      const have = TARGET_COLLECTION[id] ?? { owned: 0, incoming: 0 };
      const owned = Math.min(wanted, have.owned);
      const incoming = Math.min(wanted - owned, have.incoming);
      const covered = owned + incoming;
      out.push({
        id,
        name: getCard(id).name,
        zone,
        wanted,
        owned,
        incoming,
        covered,
        missing: wanted - covered,
        state: owned >= wanted ? 'owned' : covered >= wanted ? 'incoming' : 'missing',
      });
    }
  }
  return out;
}

export function collectionTotals(deck: DeckList = ODION_DECK) {
  return targetSlots(deck).reduce((a, x) => {
    a.total += x.wanted;
    a.owned += x.owned;
    a.incoming += x.incoming;
    a.missing += x.missing;
    return a;
  }, { total: 0, owned: 0, incoming: 0, missing: 0 });
}

export const DECK_PROFILES: { id: DeckProfileId; name: string; status: string; playable: boolean; description: string }[] = [
  { id: 'owned-now', name: 'Owned now', status: '16 / 70 target slots', playable: false, description: 'Only cards physically confirmed in the collection. This is not a complete deck yet.' },
  { id: 'incoming', name: 'After the singles order', status: '31 / 70 target slots', playable: false, description: 'Owned cards plus the 17 confirmed incoming singles. Sealed-box pulls are not assumed.' },
  { id: 'post-box', name: 'Post-box', status: 'Locked until Friday', playable: false, description: 'Created only after the Maze of the Master box is opened and the pulls are inventoried.' },
  { id: 'target-upgrade', name: 'Target practice list', status: '40 / 15 / 15', playable: true, description: 'The complete competitive Primite Odion list modeled by the rules engine. Missing cards remain clearly marked.' },
];
