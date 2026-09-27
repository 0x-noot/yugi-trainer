import type { SkillId } from '../progression/skills';

export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; text: string }
  | { t: 'list'; items: string[] }
  | { t: 'callout'; kind: 'rule' | 'tip' | 'warn'; title: string; text: string }
  | { t: 'cards'; ids: string[]; caption?: string }
  | { t: 'quiz'; q: string; options: { text: string; correct?: boolean; why: string }[] }
  | { t: 'widget'; kind: 'zone-placement' | 'psct' | 'role-quiz' | 'phase-order' | 'puzzle' | 'mat-tour' | 'first-action'; puzzleId?: string };

export interface Lesson { id: string; stage: number; title: string; minutes: number; summary: string; skills: SkillId[]; blocks: Block[] }

/**
 * PLACEHOLDER (Stage 1): the V2 lessons were built on the previous deck and were removed. The Stage 2 curriculum agent
 * rebuilds Returner Ground School + Odion Academy here (docs/ODION_PLAN.md §4). Keep the `Block`/`Lesson` shapes.
 */
export const STAGES: { n: number; title: string; blurb: string }[] = [
  { n: 0, title: 'Returner Ground School', blurb: 'What changed since ~2006: Extra Deck summons, chains, hand traps, PSCT. (Being rebuilt.)' },
  { n: 1, title: 'Odion Academy', blurb: 'Meet the cards, the Temple board, the Apophis serpents, the Dominus rules. (Being rebuilt.)' },
];

export const LESSONS: Lesson[] = [
  {
    id: 'v3-welcome', stage: 1, title: 'Primite Odion: the deck in one page', minutes: 3, summary: 'Placeholder while the Academy is rebuilt for Primite Odion.', skills: ['card-recognition'],
    blocks: [
      { t: 'callout', kind: 'tip', title: 'Being rebuilt', text: 'The Academy is being rebuilt for Primite Odion. The rules engine, the card data and the Library are already live.' },
      { t: 'p', text: 'Primite Odion is a Trap deck: you Set cards, pass, and punish what the opponent tries. Treasures of the Kings Sets an Apophis Trap from your Deck and becomes "Temple of the Kings"; the Apophis Traps turn into monsters; The Man with the Mark protects them while Temple is up; Dominus Traps, Solemn Warning and Verdict of Anubis stop the opponent\'s searches, Summons and Spells.' },
      { t: 'cards', ids: ['treasures-of-the-kings', 'apophis-the-serpent', 'the-man-with-the-mark', 'divine-serpent-apophis', 'verdict-of-anubis'], caption: 'The five cards that run the deck' },
    ],
  },
];
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);
