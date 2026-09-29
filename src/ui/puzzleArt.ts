import type { Puzzle } from '../puzzles/types';
import { cardIdOf } from '../puzzles/board';
import type { BookSection } from '../puzzles/types';
const BOOK_ART: Record<BookSection, string> = {
  'Primite Basics': 'primite-lordly-lode', 'Hand Traps': 'ash-blossom-and-joyous-spring', 'Summon Traps': 'bottomless-trap-hole', 'Attack Traps': 'storming-mirror-force',
  'Targeted Removal': 'primite-drillbeam', 'Bagooska Lock': 'number-41-bagooska-the-terribly-tired-tapir', 'Opening Hands': 'primite-roar', 'Hold Your Fire': 'infinite-impermanence',
  Lethal: 'magic-cylinder', 'Side Decking': 'mask-of-restrict',
};
const DEFAULT_ART = 'odd-eyes-arc-pendulum-dragon';
export function puzzleArt(p: Puzzle): string {
  if (p.kind === 'choice' && p.showHand?.length) return p.showHand[0];
  if (p.kind === 'choice' && p.options.find((o) => o.grade === 'optimal')?.cardId) return p.options.find((o) => o.grade === 'optimal')!.cardId!;
  if (p.kind === 'drill') {
    const c = p.spec?.options.find((o) => o.grade === 'optimal')?.cards?.[0];
    if (c) { try { return cardIdOf(c); } catch { /* fall through */ } }
    return BOOK_ART[p.book] ?? DEFAULT_ART;
  }
  const sc = p.kind === 'interactive' ? p.scenario?.me : p.scenario?.me;
  if (sc?.field?.length) return sc.field[0].id;
  if (sc?.hand?.length) return sc.hand[0];
  return BOOK_ART[p.book] ?? DEFAULT_ART;
}
