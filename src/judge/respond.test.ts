import { describe, it, expect } from 'vitest';
import '../engine';
import { JUDGE_BANK } from '../content';
import type { JudgeRespondDrill } from '../content/types';
import { engineVerdict, RESPOND_ENGINE, RESPOND_TEXT_ONLY, respondStart } from './respond';

const drills = JUDGE_BANK.filter((q): q is JudgeRespondDrill => q.kind === 'respond');

describe('Judge Trainer: "can I respond?" answer keys on the engine', () => {
  it('every respond drill is engine-verified or explicitly text-only', () => {
    for (const q of drills) expect(!!RESPOND_ENGINE[q.id] !== !!RESPOND_TEXT_ONLY[q.id], q.id).toBe(true);
  });
  for (const q of drills) {
    if (!RESPOND_ENGINE[q.id]) continue;
    it(`${q.id}: the declared action is on the table`, () => {
      const s = respondStart(q)!;
      expect(s.lastError).toBeNull();
      expect(!!s.window && s.window.player === 0, `${q.id}: you should hold priority (window ${JSON.stringify(s.window)})`).toBe(true);
    });
    for (const c of q.candidates) {
      it(`${q.id}: ${c.card} — canActivate ${c.canActivate}, stopsIt ${c.stopsIt}`, () => {
        const v = engineVerdict(q, c.card)!;
        expect(v.canActivate, `${q.id} ${c.card} canActivate`).toBe(c.canActivate);
        if (c.canActivate) expect(v.stopsIt, `${q.id} ${c.card} stopsIt`).toBe(c.stopsIt);
      });
    }
  }
});
