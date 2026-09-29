/**
 * Judge Trainer: quiz sessions over the content JUDGE_BANK (src/content/judgeBank.ts) by topic and difficulty,
 * "can I respond?" drills, spaced repetition of missed questions and per-topic progress.
 */
import { JUDGE_BANK } from '../content';
import type { Difficulty, JudgeQuestion, JudgeRespondDrill, JudgeTopic } from '../content/types';
import { scheduleSrs, type JudgeProgress } from '../progression/curriculum';

export const TOPICS: { id: JudgeTopic; label: string; blurb: string }[] = [
  { id: 'psct', label: 'Reading card text', blurb: 'Colon/semicolon, "then", "and if you do", "also", costs, targeting.' },
  { id: 'chains', label: 'Chains & windows', blurb: 'Spell Speed, response windows, Summon negation, the Damage Step.' },
  { id: 'trap-timing', label: 'Trap timing', blurb: 'The turn it was Set, activating from the hand, phase limits.' },
  { id: 'deck', label: 'Primite Traps\' cards', blurb: 'The Pendulum rule, Lordly Lode, your Traps, Bagooska, Eldlich, Paleozoic, Mask of Restrict.' },
  { id: 'meta', label: 'Primite Traps vs the meta', blurb: 'Your cards against M1–M8: what answers what.' },
  { id: 'tournament', label: 'Tournament procedure', blurb: 'Side decking, match rules, shortcuts.' },
];
export const topicLabel = (t: JudgeTopic) => TOPICS.find((x) => x.id === t)?.label ?? t;
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { 1: 'Basic', 2: 'Intermediate', 3: 'Advanced' };
export const DIFFICULTY_RATING: Record<Difficulty, number> = { 1: 700, 2: 950, 3: 1200 };
export const questionById = (id: string) => JUDGE_BANK.find((q) => q.id === id);

export type JudgeMode = 'mixed' | 'quiz' | 'respond' | 'review';
export interface SessionOptions { mode: JudgeMode; topic?: JudgeTopic; difficulty?: Difficulty; n?: number }

export function dueJudge(p: JudgeProgress, now = Date.now()): string[] { return p.reviews.filter((r) => r.due <= now).map((r) => r.id); }

/**
 * Compose a session: due reviews first, then unseen questions, then the weakest (lowest accuracy) ones, filtered by
 * mode/topic/difficulty. `rand` makes it reproducible in tests.
 */
export function composeJudgeSession(p: JudgeProgress, o: SessionOptions, rand: () => number = Math.random): JudgeQuestion[] {
  const n = o.n ?? 10;
  let pool = JUDGE_BANK.filter((q) => (!o.topic || q.topic === o.topic) && (!o.difficulty || q.difficulty === o.difficulty));
  if (o.mode === 'quiz') pool = pool.filter((q) => q.kind === 'mc');
  if (o.mode === 'respond') pool = pool.filter((q) => q.kind === 'respond');
  const due = new Set(dueJudge(p));
  if (o.mode === 'review') pool = pool.filter((q) => due.has(q.id) || (p.answers[q.id] && !p.answers[q.id].lastCorrect));
  const shuffled = pool.map((q) => ({ q, r: rand() })).sort((a, b) => a.r - b.r).map((x) => x.q);
  const acc = (q: JudgeQuestion) => { const a = p.answers[q.id]; return a ? a.correct / Math.max(1, a.seen) : -1; };
  const ranked = [
    ...shuffled.filter((q) => due.has(q.id)),
    ...shuffled.filter((q) => !due.has(q.id) && !p.answers[q.id]),
    ...shuffled.filter((q) => !due.has(q.id) && !!p.answers[q.id]).sort((a, b) => acc(a) - acc(b)),
  ];
  return ranked.slice(0, n);
}

/** Grade a multiple-choice answer (all correct options, nothing else). */
export function gradeMc(q: Extract<JudgeQuestion, { kind: 'mc' }>, picked: string[]): boolean {
  const correct = q.options.filter((o) => o.correct).map((o) => o.id);
  return picked.length === correct.length && picked.every((x) => correct.includes(x));
}
export interface RespondAnswer { can: boolean | null; stops: boolean | null }
/** Grade a "can I respond?" drill: every candidate's "can activate" right, and "stops it" right for the activatable ones. */
export function gradeRespond(q: JudgeRespondDrill, answers: Record<string, RespondAnswer>): { correct: boolean; perCard: Record<string, boolean> } {
  const perCard: Record<string, boolean> = {};
  for (const c of q.candidates) {
    const a = answers[c.card];
    perCard[c.card] = !!a && a.can === c.canActivate && (!c.canActivate || a.stops === c.stopsIt);
  }
  return { correct: Object.values(perCard).every(Boolean), perCard };
}

/** Record an answer: history, spaced repetition (missed → review in 10 min, then 1/3/7/21 days). */
export function recordJudgeAnswer(p: JudgeProgress, id: string, correct: boolean, now = Date.now()): JudgeProgress {
  const prev = p.answers[id] ?? { seen: 0, correct: 0, last: 0, lastCorrect: false };
  const answers = { ...p.answers, [id]: { seen: prev.seen + 1, correct: prev.correct + (correct ? 1 : 0), last: now, lastCorrect: correct } };
  const inReview = p.reviews.some((r) => r.id === id);
  const reviews = correct && !inReview ? p.reviews : scheduleSrs(p.reviews, id, !correct, now);
  return { ...p, answers, reviews };
}

export interface TopicStats { topic: JudgeTopic; total: number; seen: number; correct: number; answered: number; mastered: number }
/** Per-topic progress: questions seen, accuracy, "mastered" (last answer correct and not due). */
export function judgeStats(p: JudgeProgress): TopicStats[] {
  const due = new Set(dueJudge(p));
  return TOPICS.map(({ id }) => {
    const qs = JUDGE_BANK.filter((q) => q.topic === id);
    let seen = 0, correct = 0, answered = 0, mastered = 0;
    for (const q of qs) { const a = p.answers[q.id]; if (!a) continue; seen++; answered += a.seen; correct += a.correct; if (a.lastCorrect && !due.has(q.id)) mastered++; }
    return { topic: id, total: qs.length, seen, correct, answered, mastered };
  });
}
export function judgeAccuracy(p: JudgeProgress): { answered: number; correct: number; pct: number } {
  let answered = 0, correct = 0;
  for (const a of Object.values(p.answers)) { answered += a.seen; correct += a.correct; }
  return { answered, correct, pct: answered ? Math.round((correct / answered) * 100) : 0 };
}
