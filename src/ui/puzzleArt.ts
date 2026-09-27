import type { Puzzle } from '../puzzles/types';
const BOOK_ART: Record<string, string> = { 'Odion Fundamentals': 'treasures-of-the-kings', 'Opening Hands': 'the-man-with-the-mark', 'GY Tricks': 'apophis-the-serpent', Fusion: 'divine-serpent-apophis', Xyz: 'evolzar-lars', Links: 'link-spider', Pendulum: 'apophis-the-swamp-deity', Chains: 'solemn-warning', 'Ash Blossom': 'ash-blossom-and-joyous-spring', 'Infinite Impermanence': 'infinite-impermanence', Nibiru: 'nibiru-the-primal-being', 'Board Breaking': 'primite-drillbeam', Lethal: 'divine-serpent-apophis', 'Side Decking': 'called-by-the-grave', 'Locals Skills': 'verdict-of-anubis' };
export function puzzleArt(p: Puzzle): string {
  if (p.kind === 'choice' && p.showHand?.length) return p.showHand[0];
  if (p.kind === 'choice' && p.options.find((o) => o.grade === 'optimal')?.cardId) return p.options.find((o) => o.grade === 'optimal')!.cardId!;
  const sc = p.scenario?.me;
  if (sc?.field?.length) return sc.field[0].id;
  if (sc?.hand?.length) return sc.hand[0];
  return BOOK_ART[p.book] ?? 'treasures-of-the-kings';
}
