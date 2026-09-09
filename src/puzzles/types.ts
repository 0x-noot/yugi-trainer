import type { GameState } from '../engine/types';
import type { ScenarioSpec } from '../engine/scenario';
import type { SkillId } from '../progression/skills';
import type { PolicyRule } from '../opponents/policies';

export type PuzzleCategory = 'card-recognition' | 'opening-hand' | 'starter-extender' | 'search' | 'graveyard' | 'resource-recursion' | 'bait-negate' | 'interruption-recovery' | 'hand-trap-timing' | 'chain' | 'cost-vs-effect' | 'fusion-material' | 'xyz' | 'link' | 'pendulum' | 'board-breaking' | 'lethal' | 'false-lethal' | 'damage-order' | 'stop-or-extend' | 'follow-up' | 'side-deck' | 'locals-procedure';
export type BookSection = 'Lunalight Fundamentals' | 'Opening Hands' | 'GY Tricks' | 'Fusion' | 'Xyz' | 'Links' | 'Pendulum' | 'Chains' | 'Ash Blossom' | 'Infinite Impermanence' | 'Nibiru' | 'Board Breaking' | 'Lethal' | 'Side Decking' | 'Locals Skills';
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
export type Puzzle = ChoicePuzzle | InteractivePuzzle;
export const STAR_LABEL: Record<number, string> = { 1: 'Intro', 2: 'Basic', 3: 'Intermediate', 4: 'Advanced', 5: 'Expert' };
export const BOOKS: BookSection[] = ['Lunalight Fundamentals', 'Opening Hands', 'GY Tricks', 'Fusion', 'Xyz', 'Links', 'Pendulum', 'Chains', 'Ash Blossom', 'Infinite Impermanence', 'Nibiru', 'Board Breaking', 'Lethal', 'Side Decking', 'Locals Skills'];
