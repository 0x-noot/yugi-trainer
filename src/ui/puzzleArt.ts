import type { Puzzle } from '../puzzles/types';
import { cardIdOf } from '../puzzles/board';
const BOOK_ART: Record<string, string> = { 'Odion Fundamentals': 'treasures-of-the-kings', Dominus: 'dominus-purge', 'Summon Negation': 'solemn-warning', 'Verdict of Anubis': 'verdict-of-anubis', Drillbeam: 'primite-drillbeam', 'Divine Serpent': 'divine-serpent-apophis', 'Inspector Boarder': 'inspector-boarder', 'Opening Hands': 'the-man-with-the-mark', 'Hold Your Fire': 'songs-of-the-dominators', Chains: 'apophis-the-serpent', Lethal: 'divine-serpent-apophis', 'Side Decking': 'artifact-lancea' };
export function puzzleArt(p: Puzzle): string {
  if (p.kind === 'choice' && p.showHand?.length) return p.showHand[0];
  if (p.kind === 'choice' && p.options.find((o) => o.grade === 'optimal')?.cardId) return p.options.find((o) => o.grade === 'optimal')!.cardId!;
  if (p.kind === 'drill') {
    const c = p.spec?.options.find((o) => o.grade === 'optimal')?.cards?.[0];
    if (c) { try { return cardIdOf(c); } catch { /* fall through */ } }
    return BOOK_ART[p.book] ?? 'treasures-of-the-kings';
  }
  const sc = p.kind === 'interactive' ? p.scenario?.me : p.scenario?.me;
  if (sc?.field?.length) return sc.field[0].id;
  if (sc?.hand?.length) return sc.hand[0];
  return BOOK_ART[p.book] ?? 'treasures-of-the-kings';
}
