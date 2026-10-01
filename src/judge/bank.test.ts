import { describe, it, expect } from 'vitest';
import { JUDGE_BANK } from '../content';
import type { JudgeRespondDrill } from '../content/types';
import { emptyJudge } from '../progression/curriculum';
import { composeJudgeSession, dueJudge, gradeMc, gradeRespond, judgeStats, recordJudgeAnswer, TOPICS } from './bank';

const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe('Judge Trainer bank', () => {
  it('answer keys are valid: every mc has its correct option(s); every drill has candidates with explanations and sources', () => {
    for (const q of JUDGE_BANK) {
      expect(q.sources.length, q.id).toBeGreaterThan(0);
      expect(q.explanation.trim().length, q.id).toBeGreaterThan(0);
      expect(TOPICS.some((t) => t.id === q.topic), q.id).toBe(true);
      if (q.kind === 'mc') {
        const correct = q.options.filter((o) => o.correct).map((o) => o.id);
        expect(correct.length, q.id).toBeGreaterThan(0);
        if (!q.multi) expect(correct.length, q.id).toBe(1);
        expect(gradeMc(q, correct), q.id).toBe(true);
        const wrong = q.options.find((o) => !o.correct);
        if (wrong) expect(gradeMc(q, [wrong.id]), q.id).toBe(false);
        for (const o of q.options) expect(o.why.trim().length, `${q.id} ${o.id}`).toBeGreaterThan(0);
      } else {
        const key = Object.fromEntries(q.candidates.map((c) => [c.card, { can: c.canActivate, stops: c.stopsIt }]));
        expect(gradeRespond(q, key).correct, q.id).toBe(true);
        for (const c of q.candidates) { expect(c.why.trim().length).toBeGreaterThan(0); if (!c.canActivate) expect(c.stopsIt, `${q.id} ${c.card}: cannot activate but stops it?`).toBe(false); }
      }
    }
  });
  it('sessions filter by mode, topic and difficulty', () => {
    const p = emptyJudge();
    const s = composeJudgeSession(p, { mode: 'quiz', topic: 'odion', difficulty: 2, n: 50 }, seeded());
    expect(s.length).toBeGreaterThan(0);
    for (const q of s) { expect(q.kind).toBe('mc'); expect(q.topic).toBe('odion'); expect(q.difficulty).toBe(2); }
    const r = composeJudgeSession(p, { mode: 'respond', n: 5 }, seeded());
    expect(r.every((q) => q.kind === 'respond')).toBe(true);
    expect(r.length).toBe(5);
  });
  it('a missed question is scheduled for review and comes first in the next session', () => {
    let p = emptyJudge();
    const q = JUDGE_BANK[3];
    p = recordJudgeAnswer(p, q.id, false, 0);
    expect(p.reviews.map((r) => r.id)).toEqual([q.id]);
    expect(dueJudge(p, 11 * 60e3)).toEqual([q.id]);
    const s = composeJudgeSession(p, { mode: 'mixed', n: 3 }, seeded());
    expect(dueJudge(p).length ? s[0].id : q.id).toBe(q.id);
    p = recordJudgeAnswer(p, q.id, true, 20 * 60e3);
    expect(p.reviews[0].interval).toBe(1);
    expect(judgeStats(p).find((t) => t.topic === q.topic)!.seen).toBe(1);
  });
  it('respond grading needs "stops it" only for activatable cards', () => {
    const q = JUDGE_BANK.find((x): x is JudgeRespondDrill => x.kind === 'respond')!;
    const answers = Object.fromEntries(q.candidates.map((c) => [c.card, { can: c.canActivate, stops: c.canActivate ? c.stopsIt : null }]));
    expect(gradeRespond(q, answers).correct).toBe(true);
  });
});
