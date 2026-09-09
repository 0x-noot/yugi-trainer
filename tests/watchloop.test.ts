import { it, expect } from 'vitest';
import '../src/engine';
import { legalMoves } from '../src/engine/legal';
import { step, answer } from '../src/engine/driver';
import { GOLD_LEO_COMBO, goldLeoStart } from '../src/tutorials/goldLeoCombo';
import { fieldMonsters } from '../src/engine/state';
import { getCard } from '../src/cards';
import type { GameState } from '../src/engine/types';

function matchesStep(label: string, st: (typeof GOLD_LEO_COMBO)[number]) { return typeof st.move.label === 'string' ? label.includes(st.move.label) : st.move.label.test(label); }
function pickOption(prompt: { options: { label: string; value: unknown; group?: string }[] }, pick: string | RegExp | (string | RegExp)[]): unknown {
  const full = (o: { label: string; group?: string }) => (o.group ? `${o.label} [${o.group}]` : o.label);
  const one = (p: string | RegExp) => prompt.options.find((o) => (typeof p === 'string' ? full(o) === p || o.label === p : p.test(full(o))))?.value;
  return Array.isArray(pick) ? pick.map(one) : one(pick);
}
it('ComboLab watch-loop logic replays all steps', () => {
  let state: GameState = goldLeoStart();
  for (let i = 0; i < GOLD_LEO_COMBO.length; i++) {
    const cur = GOLD_LEO_COMBO[i];
    let base = state;
    expect(base.pending, `pending before step ${cur.n}`).toBeFalsy();
    if (base.window && base.window.player === 0 && base.window.kind !== 'trigger' && !legalMoves(base, 0).some((m) => matchesStep(m.label, cur))) base = step(base, { type: 'pass' });
    const mv = legalMoves(base, 0).find((m) => matchesStep(m.label, cur));
    expect(mv, `move for step ${cur.n} (${String(cur.move.label)}); legal: ${legalMoves(base, 0).map((m) => m.label).join(' | ')}`).toBeTruthy();
    let s = step(base, mv!.cmd);
    for (const pick of cur.move.picks ?? []) { if (!s.pending && s.window && s.window.player === 0) s = step(s, { type: 'pass' }); if (!s.pending) break; const v = pickOption(s.pending.prompt, pick); expect(v, `pick ${String(pick)} at step ${cur.n}; options: ${s.pending.prompt.options.map((o) => o.label + (o.group ? ` [${o.group}]` : '')).join(' | ')}`).toBeDefined(); s = answer(s, v); }
    expect(s.pending?.error ?? s.lastError ?? null, `error at step ${cur.n}`).toBeNull();
    if (!s.pending && s.window && s.window.player === 0 && s.window.kind !== 'trigger') s = step(s, { type: 'pass' });
    state = s;
  }
  expect(fieldMonsters(state, 0).filter((m) => getCard(m.cardId).name === 'Lunalight Liger Dancer').length).toBe(2);
});
