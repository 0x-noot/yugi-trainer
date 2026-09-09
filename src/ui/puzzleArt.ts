import type { Puzzle } from '../puzzles/types';
const BOOK_ART: Record<string, string> = { 'Lunalight Fundamentals': 'lunalight-gold-leo', 'Opening Hands': 'lunalight-gold-leo', 'GY Tricks': 'lunalight-black-sheep', Fusion: 'lunalight-perfume-dancer', Xyz: 'brotherhood-of-the-fire-fist-tiger-king', Links: 'cross-sheep', Pendulum: 'lunalight-tiger', Chains: 'lunalight-kaleido-chick', 'Ash Blossom': 'ash-blossom-and-joyous-spring', 'Infinite Impermanence': 'infinite-impermanence', Nibiru: 'nibiru-the-primal-being', 'Board Breaking': 'lunalight-liger-dancer', Lethal: 'lunalight-sabre-dancer', 'Side Decking': 'called-by-the-grave', 'Locals Skills': 'lunalight-masquerade' };
export function puzzleArt(p: Puzzle): string {
  if (p.kind === 'choice' && p.showHand?.length) return p.showHand[0];
  if (p.kind === 'choice' && p.options.find((o) => o.grade === 'optimal')?.cardId) return p.options.find((o) => o.grade === 'optimal')!.cardId!;
  const sc = p.scenario?.me;
  if (sc?.field?.length) return sc.field[0].id;
  if (sc?.hand?.length) return sc.hand[0];
  return BOOK_ART[p.book] ?? 'lunalight-gold-leo';
}
