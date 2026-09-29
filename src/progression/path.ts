/**
 * The learning path (docs/PRIMITE_PLAN.md §4): Welcome → Ground School → Deck Academy → Core Lines → Gym / Judge →
 * Matchups → Duel & Locals → Checkride. Pure: computes each step's progress from the saved progress.
 */
import type { Progress } from '../ui/store';
import { trackProgress } from '../tutorials/lessons';
import { CORE_LINES } from '../tutorials/coreLines';
import { GOTCHA_PUZZLES } from '../puzzles/gotcha';
import { judgeAccuracy } from '../judge/bank';
import { checkrideStatus } from './checkride';

export interface PathStep {
  id: 'welcome' | 'ground' | 'academy' | 'lines' | 'gym' | 'judge' | 'matchups' | 'duel' | 'checkride';
  title: string;
  desc: string;
  route: string;
  params?: Record<string, string>;
  done: boolean;
  /** 0..1 */
  progress: number;
  detail: string;
  /** Not available in this build (the Duel & Locals step without the duel module). */
  soon?: boolean;
}
export const GYM_TARGET = 20;
export const JUDGE_TARGET = 60;
/** Duel & Locals: finish this many duels (any result) and one Locals event. */
export const DUEL_TARGET = 3;

export function learningPath(p: Progress, opts: { duelAvailable?: boolean } = {}): PathStep[] {
  const gs = trackProgress(p, 'ground');
  const ac = trackProgress(p, 'academy');
  const lines = p.curriculum?.coreLines ?? [];
  const linesAt3 = CORE_LINES.filter((l) => lines.some((k) => k === `${l.id}:3` || k === `${l.id}:4`)).length;
  const gymIds = new Set(GOTCHA_PUZZLES.map((x) => x.id));
  const solved = new Set(p.puzzleHistory.filter((h) => gymIds.has(h.id) && (h.grade === 'optimal' || h.grade === 'reasonable')).map((h) => h.id)).size;
  const ja = judgeAccuracy(p.judge ?? { answers: {}, reviews: [], sessions: 0 });
  const studied = p.curriculum?.matchupsStudied?.length ?? 0;
  const practiced = p.curriculum?.matchupsPracticed?.length ?? 0;
  const cr = checkrideStatus(p.curriculum?.checkride);
  const games = p.curriculum?.duelGames ?? 0;
  const events = p.curriculum?.localsEvents?.length ?? 0;
  const duelDone = games >= DUEL_TARGET && events >= 1;
  return [
    { id: 'welcome', title: 'Orientation', desc: 'The table, the app, your first action.', route: 'welcome', params: { force: '1' }, done: p.onboarded, progress: p.onboarded ? 1 : 0, detail: p.onboarded ? 'Wings earned' : 'Start here' },
    { id: 'ground', title: 'Returner Ground School', desc: 'What changed since ~2006.', route: gs.next ? 'lesson' : 'academy', params: gs.next ? { id: gs.next.id } : undefined, done: gs.done === gs.total, progress: gs.done / gs.total, detail: `${gs.done}/${gs.total} modules` },
    { id: 'academy', title: 'Deck Academy', desc: 'Primite Traps, card by card.', route: ac.next ? 'lesson' : 'academy', params: ac.next ? { id: ac.next.id } : undefined, done: ac.done === ac.total, progress: ac.done / ac.total, detail: `${ac.done}/${ac.total} stages` },
    { id: 'lines', title: 'Core Lines Lab', desc: 'Your three turns until they are automatic.', route: 'combo', params: { line: CORE_LINES.find((l) => !lines.some((k) => k.startsWith(`${l.id}:3`) || k.startsWith(`${l.id}:4`)))?.id ?? 'first', level: '1' }, done: linesAt3 === CORE_LINES.length, progress: lines.length / (CORE_LINES.length * 4), detail: `${lines.length}/${CORE_LINES.length * 4} levels` },
    { id: 'gym', title: 'Gotcha Gym', desc: 'Respond correctly on their turn.', route: 'gym', done: solved >= GYM_TARGET, progress: Math.min(1, solved / GYM_TARGET), detail: `${solved}/${GOTCHA_PUZZLES.length} puzzles solved` },
    { id: 'judge', title: 'Judge Trainer', desc: 'Rulings and "can I respond?".', route: 'judge', done: ja.answered >= JUDGE_TARGET && ja.pct >= 75, progress: Math.min(1, ja.answered / JUDGE_TARGET), detail: `${ja.answered} answered · ${ja.pct}%` },
    { id: 'matchups', title: 'Matchup Lab', desc: 'The eight decks at your locals.', route: 'matchups', done: studied >= 8 && practiced >= 1, progress: (studied + Math.min(practiced, 3)) / 11, detail: `${studied}/8 studied · ${practiced} practiced` },
    opts.duelAvailable
      ? { id: 'duel', title: 'Duel & Locals', desc: 'Full duels vs the meta, then a 5-round locals.', route: games >= DUEL_TARGET ? 'locals' : 'duel', done: duelDone, progress: (Math.min(games, DUEL_TARGET) / DUEL_TARGET + Math.min(events, 1)) / 2, detail: `${Math.min(games, DUEL_TARGET)}/${DUEL_TARGET} duels · ${events ? `${events} locals event${events === 1 ? '' : 's'}` : 'no locals yet'}` }
      : { id: 'duel', title: 'Duel & Locals', desc: 'Full duels and a 5-round locals.', route: 'sandbox', done: false, progress: 0, detail: 'Not in this build (the Sandbox works)', soon: true },
    { id: 'checkride', title: 'Checkride', desc: 'Rules quiz, 3 gotchas, Bo3 vs M1: Locals-ready.', route: 'checkride', done: cr.complete, progress: ((cr.quiz ? 1 : 0) + (cr.puzzles ? 1 : 0) + (cr.bo3 ? 1 : 0)) / 3, detail: cr.complete ? 'Locals-ready ✦' : `${[cr.quiz && 'quiz', cr.puzzles && 'puzzles', cr.bo3 && 'Bo3'].filter(Boolean).join(', ') || 'not started'}` },
  ];
}
/** The first step not done (skipping an unavailable step). */
export function nextStep(path: PathStep[]): PathStep { return path.find((s) => !s.done && !s.soon) ?? path[path.length - 1]; }
