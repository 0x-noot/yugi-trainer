import type { GameState } from '../engine/types';
import type { ScenarioSpec } from '../engine/scenario';
import type { SkillId } from '../progression/skills';
import type { PolicyRule } from '../opponents/policies';
import type { EngineDrill } from './drill';
import type { GotchaSpec } from '../content/types';

export type PuzzleCategory = 'card-recognition' | 'opening-hand' | 'starter-extender' | 'search' | 'graveyard' | 'resource-recursion' | 'bait-negate' | 'interruption-recovery' | 'hand-trap-timing' | 'chain' | 'cost-vs-effect' | 'fusion-material' | 'xyz' | 'link' | 'pendulum' | 'board-breaking' | 'lethal' | 'false-lethal' | 'damage-order' | 'stop-or-extend' | 'follow-up' | 'side-deck' | 'locals-procedure' | 'summon-negation' | 'counting';
/** Gotcha Gym books (V3: Primite Odion). */
export type BookSection = 'Odion Fundamentals' | 'Dominus' | 'Summon Negation' | 'Verdict of Anubis' | 'Drillbeam' | 'Divine Serpent' | 'Inspector Boarder' | 'Opening Hands' | 'Hold Your Fire' | 'Chains' | 'Lethal' | 'Side Decking';
export type Grade = 'optimal' | 'reasonable' | 'suboptimal' | 'wrong' | 'illegal';
export type Pick = string | RegExp | (string | RegExp)[];

export interface PuzzleBase {
  id: string; title: string; category: PuzzleCategory; book: BookSection; stars: 1 | 2 | 3 | 4 | 5; rating: number;
  skills: SkillId[]; tags: string[]; seconds: number; explanation: string; bestLine?: string; mistakeTag?: string; variants?: string[];
}
export interface ChoiceOption { text: string; cardId?: string; grade: Grade; why: string }
export interface ChoicePuzzle extends PuzzleBase {
  kind: 'choice';
  scenario?: ScenarioSpec;
  showHand?: string[];
  prompt: string;
  options: ChoiceOption[];
  /** Multi-select: the user picks `pick` options; graded by how many 'optimal' ones they got. */
  multi?: { pick: number };
  /** Engine state shown for context (built lazily; replaces `scenario`). */
  board?: () => GameState;
  /** Engine proof of the answer key (run by the tests): returns a problem description, or null when the engine agrees. */
  verify?: () => string | null;
  /** The Gotcha Gym spec this decision puzzle was built from. */
  spec?: GotchaSpec;
}
export interface InteractivePuzzle extends PuzzleBase {
  kind: 'interactive';
  scenario: ScenarioSpec;
  prompt: string;
  goalText: string;
  goal: (s: GameState) => boolean;
  par?: number;
  solution: { label: string | RegExp; picks?: Pick[] }[];
  policy?: PolicyRule[];
  giveUp?: { text: string; grade: Grade; why: string };
  hint?: string;
}
/**
 * An engine drill: the learner plays their response on the real table; the grade comes from the engine outcome
 * (src/puzzles/drill.ts). `spec` (when present) is the Gotcha Gym content it was built from: its graded options are
 * shown in the debrief, including the ones the engine made impossible.
 */
export interface DrillPuzzle extends PuzzleBase {
  kind: 'drill';
  drill: EngineDrill;
  spec?: GotchaSpec;
}
export type Puzzle = ChoicePuzzle | InteractivePuzzle | DrillPuzzle;
export const STAR_LABEL: Record<number, string> = { 1: 'Intro', 2: 'Basic', 3: 'Intermediate', 4: 'Advanced', 5: 'Expert' };
export const BOOKS: BookSection[] = ['Odion Fundamentals', 'Dominus', 'Summon Negation', 'Verdict of Anubis', 'Drillbeam', 'Divine Serpent', 'Inspector Boarder', 'Opening Hands', 'Hold Your Fire', 'Chains', 'Lethal', 'Side Decking'];
