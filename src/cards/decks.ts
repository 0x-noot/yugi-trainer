export interface DeckList {
  name: string;
  main: Record<string, number>;
  extra: Record<string, number>;
  side: Record<string, number>;
}

/** Legendary ARC-V Decks 2026 — Lunalight, as boxed (docs/DECKLIST.md). */
export const DEFAULT_DECK: DeckList = {
  name: 'Legendary ARC-V Decks 2026 — Lunalight',
  main: {
    'lunalight-gold-leo': 3,
    'lunalight-black-sheep': 3,
    'lunalight-kaleido-chick': 2,
    'lunalight-silver-hound': 2,
    'lunalight-yellow-marten': 1,
    'lunalight-emerald-bird': 1,
    'lunalight-scarlet-tiger': 1,
    'lunalight-tiger': 1,
    'lunalight-wolf': 1,
    'tri-brigade-fraktall': 1,
    'ash-blossom-and-joyous-spring': 1,
    'effect-veiler': 1,
    'mulcharmy-meowls': 1,
    'lunalight-masquerade': 3,
    'fire-formation-tenki': 3,
    'luna-light-perfume': 2,
    'polymerization': 1,
    'lunalight-fusion': 1,
    'heavy-polymerization': 1,
    'foolish-burial': 1,
    'foolish-burial-goods': 1,
    'called-by-the-grave': 1,
    'crossout-designator': 1,
    'triple-tactics-talent': 1,
    'triple-tactics-thrust': 1,
    'pot-of-prosperity': 1,
    'infinite-impermanence': 1,
    'lunalight-serenade-dance': 1,
    'the-black-goat-laughs': 1,
  },
  extra: {
    'lunalight-liger-dancer': 2,
    'lunalight-leo-dancer': 2,
    'lunalight-perfume-dancer': 2,
    'lunalight-sabre-dancer': 1,
    'lunalight-panther-dancer': 1,
    'lunalight-cat-dancer': 1,
    'brotherhood-of-the-fire-fist-tiger-king': 1,
    'time-thief-redoer': 1,
    'outer-entity-nyarla': 1,
    'cross-sheep': 1,
    'sp-little-knight': 1,
    'salamangreat-almiraj': 1,
  },
  side: {},
};

export function expandDeck(list: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [id, n] of Object.entries(list)) for (let i = 0; i < n; i++) out.push(id);
  return out;
}
export function deckSize(list: Record<string, number>): number {
  return Object.values(list).reduce((a, b) => a + b, 0);
}
