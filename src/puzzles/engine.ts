import type { Puzzle, ChoicePuzzle, InteractivePuzzle, Grade } from './types';
import { CURATED } from './curated';
import type { Progress } from '../ui/store';
import type { GameState } from '../engine/types';
import { SKILLS, type SkillId } from '../progression/skills';

export const GRADE_LABEL: Record<Grade, string> = { optimal: 'OPTIMAL', reasonable: 'GOOD LINE', suboptimal: 'LEGAL, BUT…', wrong: 'NOT THIS', illegal: 'ILLEGAL' };
export const GRADE_SCORE: Record<Grade, number> = { optimal: 1, reasonable: 0.75, suboptimal: 0.35, wrong: 0, illegal: 0 };

export function gradeChoice(p: ChoicePuzzle, picked: number[]): { grade: Grade; why: string } {
  if (p.multi) {
    const opt = picked.map((i) => p.options[i]);
    const nOpt = opt.filter((o) => o.grade === 'optimal').length;
    const total = p.options.filter((o) => o.grade === 'optimal').length;
    const bad = opt.filter((o) => o.grade === 'wrong' || o.grade === 'illegal').length;
    const grade: Grade = nOpt === Math.min(total, p.multi.pick) && bad === 0 ? 'optimal' : nOpt >= Math.ceil(p.multi.pick / 2) && bad <= 1 ? 'reasonable' : nOpt > 0 ? 'suboptimal' : 'wrong';
    return { grade, why: opt.map((o) => `${o.text}: ${o.why}`).join('\n') };
  }
  const o = p.options[picked[0]];
  return { grade: o.grade, why: o.why };
}
export function gradeInteractive(p: InteractivePuzzle, s: GameState, actions: number, gaveUp: boolean, illegal: number): { grade: Grade; why: string } {
  if (gaveUp) return p.giveUp ? { grade: p.giveUp.grade, why: p.giveUp.why } : { grade: 'wrong', why: 'The goal was reachable.' };
  if (p.goal(s)) {
    if (illegal >= 3) return { grade: 'reasonable', why: `Goal reached, but ${illegal} illegal attempts on the way. Read the legality messages.` };
    if (p.par && actions > p.par + 2) return { grade: 'reasonable', why: `Goal reached in ${actions} actions (par ${p.par}). A tighter line exists.` };
    return { grade: 'optimal', why: 'Goal reached.' };
  }
  return { grade: 'wrong', why: 'The goal was not reached.' };
}

export function relevantRating(progress: Progress, skills: SkillId[]): number {
  const rs = skills.map((s) => progress.ratings[s] ?? 1000);
  return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : progress.globalRating;
}
export function dueReviews(progress: Progress, now = Date.now()): string[] { return progress.reviews.filter((r) => r.due <= now).map((r) => r.id); }

/** Prefer a *variant*: same category & stars, different id — trains the pattern, not the answer. */
export function variantFor(id: string, exclude: Set<string>): Puzzle | undefined {
  const p = CURATED.find((x) => x.id === id);
  if (!p) return undefined;
  const alts = CURATED.filter((x) => x.id !== id && x.category === p.category && Math.abs(x.stars - p.stars) <= 1 && !exclude.has(x.id));
  return alts[0] ?? p;
}

export type Preset = 'quick3' | '5min' | '10min' | 'custom';
export function composeSession(progress: Progress, preset: Preset, custom?: { n?: number; book?: string; skill?: SkillId; tag?: string }): Puzzle[] {
  const n = preset === 'quick3' ? 3 : preset === '5min' ? 7 : preset === '10min' ? 14 : custom?.n ?? 5;
  const used = new Set<string>();
  const out: Puzzle[] = [];
  const add = (p?: Puzzle) => { if (p && !used.has(p.id) && out.length < n) { used.add(p.id); out.push(p); } };
  let pool = CURATED.slice();
  if (custom?.book) pool = pool.filter((p) => p.book === custom.book);
  if (custom?.skill) pool = pool.filter((p) => p.skills.includes(custom.skill!));
  if (custom?.tag) pool = pool.filter((p) => p.tags.includes(custom.tag!) || p.mistakeTag === custom.tag);
  if (preset !== 'custom') {
    // 2 reviews (variants)
    for (const id of dueReviews(progress).slice(0, 2)) add(variantFor(id, used));
    const near = (delta: number, k: number) => pool.filter((p) => !used.has(p.id)).map((p) => ({ p, d: Math.abs(p.rating - (relevantRating(progress, p.skills) + delta)) })).sort((a, b) => a.d - b.d).slice(0, k).map((x) => x.p);
    for (const p of near(0, 2)) add(p);
    for (const p of near(150, 1)) add(p);
    add(pool.filter((p) => p.book === 'Lethal' && !used.has(p.id)).sort((a, b) => Math.abs(a.rating - progress.globalRating) - Math.abs(b.rating - progress.globalRating))[0]);
    add(pool.filter((p) => (p.book === 'Summon Traps' || p.book === 'Attack Traps' || p.book === 'Hand Traps' || p.book === 'Bagooska Lock') && !used.has(p.id)).sort((a, b) => Math.abs(a.rating - progress.globalRating) - Math.abs(b.rating - progress.globalRating))[0]);
    for (const p of near(50, n)) add(p);
  } else {
    const sorted = pool.filter((p) => !used.has(p.id)).sort((a, b) => Math.abs(a.rating - relevantRating(progress, a.skills)) - Math.abs(b.rating - relevantRating(progress, b.skills)));
    for (const p of sorted) add(p);
  }
  // Suppress mastered beginner drills unless due: a 1-star puzzle solved optimally 3+ times is skipped
  const mastered = new Set<string>();
  const counts: Record<string, number> = {};
  for (const h of progress.puzzleHistory) if (h.grade === 'optimal') { counts[h.id] = (counts[h.id] ?? 0) + 1; if (counts[h.id] >= 3) mastered.add(h.id); }
  const due = new Set(dueReviews(progress));
  const filtered = out.filter((p) => !(p.stars === 1 && mastered.has(p.id) && !due.has(p.id)));
  return filtered.length ? filtered : out;
}
export function weaknesses(progress: Progress): SkillId[] { return (Object.entries(progress.ratings) as [SkillId, number][]).filter(([k]) => SKILLS.some((s) => s.id === k && s.group === 'puzzle')).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([k]) => k); }
