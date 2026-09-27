/**
 * Persisted curriculum progress (Ground School, Academy, Core Lines, Judge Trainer, Matchup Lab, Checkride).
 * Stored inside the main progress object (src/ui/store.ts) so export/import and profiles cover it.
 */
import type { Grade } from '../puzzles/types';

export interface SrsItem { id: string; due: number; interval: number; lapses: number }
export interface JudgeRecord { seen: number; correct: number; last: number; lastCorrect: boolean }
export interface JudgeProgress {
  answers: Record<string, JudgeRecord>;
  /** Missed questions scheduled for review (same SM-2-lite steps as the Gym). */
  reviews: SrsItem[];
  sessions: number;
}
export interface DrillRecord { best: Grade; last: Grade; at: number; attempts: number }
export interface CheckrideState {
  quiz?: { score: number; total: number; passed: boolean; at: number };
  puzzles?: { results: { id: string; grade: Grade }[]; passed: boolean; at: number };
  /** Filled by the Stage 3 duel/locals code through `reportCheckrideDuel` (src/progression/checkride.ts). */
  bo3?: { won: boolean; score: string; at: number };
}
export interface CurriculumProgress {
  /** Table drills (Ground School / Academy) and Core Lines runs, by id. */
  drills: Record<string, DrillRecord>;
  /** Check questions answered correctly (lesson id → question ids). */
  checks: Record<string, string[]>;
  /** Core Lines Lab: `${lineId}:${level}` completed. */
  coreLines: string[];
  /** Hand Lab classifier: cards classified / correct. */
  handCards: number;
  handCorrect: number;
  matchupsStudied: string[];
  matchupsPracticed: string[];
  checkride: CheckrideState;
  /** Duel Mode / Locals / Checkride games finished (any result) and won. */
  duelGames?: number;
  duelWins?: number;
  /** Locals Simulator events played to the end (tournament ids). */
  localsEvents?: string[];
}

export const emptyJudge = (): JudgeProgress => ({ answers: {}, reviews: [], sessions: 0 });
export const emptyCurriculum = (): CurriculumProgress => ({ drills: {}, checks: {}, coreLines: [], handCards: 0, handCorrect: 0, matchupsStudied: [], matchupsPracticed: [], checkride: {}, duelGames: 0, duelWins: 0, localsEvents: [] });

const RANK: Record<Grade, number> = { optimal: 4, reasonable: 3, suboptimal: 2, wrong: 1, illegal: 0 };
export const betterGrade = (a: Grade, b: Grade): Grade => (RANK[a] >= RANK[b] ? a : b);
export const passing = (g: Grade | undefined) => g === 'optimal' || g === 'reasonable';

/** SM-2-lite steps shared with the Gym: 10 min → 1 day → 3 days → 7 days → 21 days (then retired). */
export const SRS_STEPS = [10 * 60e3, 24 * 3600e3, 3 * 24 * 3600e3, 7 * 24 * 3600e3, 21 * 24 * 3600e3];
export function scheduleSrs(list: SrsItem[], id: string, failed: boolean, now = Date.now()): SrsItem[] {
  const out = list.map((x) => ({ ...x }));
  const ex = out.find((r) => r.id === id);
  if (failed) {
    if (ex) { ex.interval = 0; ex.due = now + SRS_STEPS[0]; ex.lapses++; } else out.push({ id, due: now + SRS_STEPS[0], interval: 0, lapses: 1 });
    return out;
  }
  if (!ex) return out;
  ex.interval = Math.min(ex.interval + 1, SRS_STEPS.length - 1);
  ex.due = now + SRS_STEPS[ex.interval];
  return ex.interval >= SRS_STEPS.length - 1 ? out.filter((r) => r.id !== id) : out;
}
