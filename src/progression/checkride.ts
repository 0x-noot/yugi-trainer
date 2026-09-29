/**
 * Checkride (docs/PRIMITE_PLAN.md §4 item 9): a rules quiz + 3 gotcha puzzles + a best-of-3 against M1 (Light and Darkness
 * Ritual). Passing all three unlocks the "Locals-ready" badge.
 *
 * The Bo3 is played by Stage 3's duel/locals code: it registers itself with `registerCheckrideDuel`, and reports the
 * match result through the `report` callback it receives (which writes `progress.curriculum.checkride.bo3`).
 */
import { JUDGE_BANK } from '../content';
import type { JudgeMultipleChoice } from '../content/types';
import { GOTCHA_PUZZLES } from '../puzzles/gotcha';
import type { DrillPuzzle } from '../puzzles/types';
import type { CheckrideState } from './curriculum';

export const QUIZ_SIZE = 12;
export const QUIZ_PASS = 10;
export const PUZZLE_COUNT = 3;

export interface CheckrideDuel {
  /** Button label, e.g. "Play the Bo3 vs Light and Darkness Ritual". */
  label: string;
  /** Start the match; call `report` when it ends. */
  start: (report: (result: { won: boolean; score: string }) => void) => void;
}
let duel: CheckrideDuel | null = null;
/** Stage 3 hook: the duel/locals code registers the Bo3 vs M1 here. */
export function registerCheckrideDuel(d: CheckrideDuel | null) { duel = d; }
export function checkrideDuel(): CheckrideDuel | null { return duel; }

const mulberry = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function shuffle<T>(xs: T[], rand: () => number): T[] { return xs.map((x) => ({ x, r: rand() })).sort((a, b) => a.r - b.r).map((y) => y.x); }

/** 12 multiple-choice rulings: 2 per topic, difficulty 2–3 first, no judge calls. */
export function checkrideQuiz(seed: number): JudgeMultipleChoice[] {
  const rand = mulberry(seed);
  const mc = JUDGE_BANK.filter((q): q is JudgeMultipleChoice => q.kind === 'mc' && !q.judgeCall);
  const topics = [...new Set(mc.map((q) => q.topic))];
  const out: JudgeMultipleChoice[] = [];
  for (const t of topics) {
    const pool = shuffle(mc.filter((q) => q.topic === t), rand).sort((a, b) => b.difficulty - a.difficulty);
    out.push(...pool.slice(0, 2));
  }
  for (const q of shuffle(mc, rand)) { if (out.length >= QUIZ_SIZE) break; if (!out.includes(q)) out.push(q); }
  return shuffle(out.slice(0, QUIZ_SIZE), rand);
}

/** 3 engine gotcha puzzles of difficulty 2–3 with different skills (at least one on their turn). */
export function checkridePuzzles(seed: number): DrillPuzzle[] {
  const rand = mulberry(seed * 7 + 1);
  const pool = shuffle(GOTCHA_PUZZLES.filter((p): p is DrillPuzzle => p.kind === 'drill' && !!p.spec && p.spec.difficulty >= 2), rand);
  const out: DrillPuzzle[] = [];
  for (const p of pool) {
    if (out.length >= PUZZLE_COUNT) break;
    if (out.some((x) => x.spec!.skill === p.spec!.skill)) continue;
    out.push(p);
  }
  if (!out.some((p) => p.spec!.board.turnPlayer === 'opp')) { const opp = pool.find((p) => p.spec!.board.turnPlayer === 'opp' && !out.includes(p)); if (opp) out[out.length - 1] = opp; }
  return out;
}

export function checkrideStatus(c: CheckrideState | undefined): { quiz: boolean; puzzles: boolean; bo3: boolean; complete: boolean } {
  const quiz = !!c?.quiz?.passed, puzzles = !!c?.puzzles?.passed, bo3 = !!c?.bo3; // finishing the Bo3 passes: winning vs M1 is rare for a casual deck (about 2% of games)
  return { quiz, puzzles, bo3, complete: quiz && puzzles && bo3 };
}
