/**
 * Side decking between games of a match: 1-for-1 swaps between your Main/Extra Deck and your Side Deck, with the
 * suggested plan for each matchup (src/content/matchups.ts, from the play guide) prefilled.
 * Legality: every card keeps its total count (cards only move between zones), the Main and Extra Deck sizes stay the
 * same, Extra Deck monsters only go to the Extra Deck, and the Side Deck stays within 15.
 * Warnings (not errors): more copies than you own (your collection, `overOwned`) or than the Forbidden & Limited list allows.
 */
import { getCard, findCardByName, isExtraDeckCard, limitOf } from '../cards';
import { overOwned, type DeckList, type MetaDeckId } from '../cards/decks';
import { MATCHUPS } from '../content/matchups';

export interface SidePlanIds { out: Record<string, number>; in: Record<string, number> }
export interface SuggestedSide { plan: SidePlanIds; notes: string; lines: { card: string; count: number; why: string; dir: 'in' | 'out' }[]; skipped: string[]; warnings: string[] }

const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
const add = (r: Record<string, number>, id: string, n: number) => { r[id] = (r[id] ?? 0) + n; if (r[id] <= 0) delete r[id]; };
const isExtra = (id: string) => isExtraDeckCard(getCard(id));

export const EMPTY_PLAN: SidePlanIds = { out: {}, in: {} };
export function planSize(p: SidePlanIds): number { return sum(p.in); }

/** The deck after applying the swaps (no validation: see `sideErrors`). */
export function applyPlan(base: DeckList, plan: SidePlanIds): DeckList {
  const main = { ...base.main }, extra = { ...base.extra }, side = { ...(base.side ?? {}) };
  for (const [id, n] of Object.entries(plan.out)) { if (isExtra(id)) add(extra, id, -n); else add(main, id, -n); add(side, id, n); }
  for (const [id, n] of Object.entries(plan.in)) { add(side, id, -n); if (isExtra(id)) add(extra, id, n); else add(main, id, n); }
  return { name: base.name, main, extra, side };
}

/** Why a sided deck is not legal (empty = legal). */
export function sideErrors(base: DeckList, plan: SidePlanIds): string[] {
  const errs: string[] = [];
  const mainOut = Object.entries(plan.out).filter(([id]) => !isExtra(id)).reduce((a, [, n]) => a + n, 0);
  const mainIn = Object.entries(plan.in).filter(([id]) => !isExtra(id)).reduce((a, [, n]) => a + n, 0);
  const exOut = Object.entries(plan.out).filter(([id]) => isExtra(id)).reduce((a, [, n]) => a + n, 0);
  const exIn = Object.entries(plan.in).filter(([id]) => isExtra(id)).reduce((a, [, n]) => a + n, 0);
  if (mainOut !== mainIn) errs.push(`Main Deck swaps must be 1-for-1 (${mainIn} in, ${mainOut} out)`);
  if (exOut !== exIn) errs.push(`Extra Deck swaps must be 1-for-1 (${exIn} in, ${exOut} out)`);
  for (const [id, n] of Object.entries(plan.out)) {
    const have = isExtra(id) ? base.extra[id] ?? 0 : base.main[id] ?? 0;
    if (n < 0 || n > have) errs.push(`You cannot side out ${n} × ${getCard(id).name} (you have ${have})`);
  }
  for (const [id, n] of Object.entries(plan.in)) {
    const have = base.side?.[id] ?? 0;
    if (n < 0 || n > have) errs.push(`You cannot side in ${n} × ${getCard(id).name} (${have} in your Side Deck)`);
    if (plan.out[id]) errs.push(`${getCard(id).name} is both sided in and out`);
  }
  const d = applyPlan(base, plan);
  if (sum(d.main) !== sum(base.main)) errs.push('The Main Deck size must stay the same');
  if (sum(d.extra) !== sum(base.extra)) errs.push('The Extra Deck size must stay the same');
  if (sum(d.side) > 15) errs.push(`The Side Deck cannot exceed 15 cards (it has ${sum(d.side)})`);
  for (const id of Object.keys(d.main)) if (isExtra(id)) errs.push(`${getCard(id).name} belongs in the Extra Deck`);
  for (const id of Object.keys(d.extra)) if (!isExtra(id)) errs.push(`${getCard(id).name} cannot go in the Extra Deck`);
  return [...new Set(errs)];
}

/**
 * Things to check before you register this list (not illegal to side, but a problem at the table): cards used in more
 * copies than you own (Main + Extra + Side together) and cards over their Forbidden & Limited limit.
 */
export function sideWarnings(base: DeckList, plan: SidePlanIds): string[] {
  const d = applyPlan(base, plan);
  const out: string[] = [];
  for (const [id, x] of Object.entries(overOwned(d))) out.push(`${getCard(id).name}: your list uses ${x.used}, you own ${x.owned}`);
  const used: Record<string, number> = {};
  for (const z of [d.main, d.extra, d.side ?? {}]) for (const [id, n] of Object.entries(z)) used[id] = (used[id] ?? 0) + n;
  for (const [id, n] of Object.entries(used)) { const lim = limitOf(getCard(id)); if (n > lim) out.push(`${getCard(id).name}: ${n} copies, the Forbidden & Limited list allows ${lim}`); }
  return out;
}

/** Toggle one swap: side out 1 copy of `outId` for 1 copy of `inId` (both optional to build the plan step by step). */
export function swapOne(plan: SidePlanIds, outId: string | null, inId: string | null): SidePlanIds {
  const out = { ...plan.out }, inn = { ...plan.in };
  if (outId) add(out, outId, 1);
  if (inId) add(inn, inId, 1);
  return { out, in: inn };
}
export function unswap(plan: SidePlanIds, dir: 'in' | 'out', id: string): SidePlanIds {
  const out = { ...plan.out }, inn = { ...plan.in };
  add(dir === 'in' ? inn : out, id, -1);
  return { out, in: inn };
}

/** The play guide's side plan for this matchup, clamped to your actual deck and made 1-for-1. */
export function suggestedSide(base: DeckList, opp: MetaDeckId): SuggestedSide {
  const entry = MATCHUPS.find((m) => m.id === opp);
  if (!entry) return { plan: EMPTY_PLAN, notes: '', lines: [], skipped: [], warnings: sideWarnings(base, EMPTY_PLAN) };
  const skipped: string[] = [];
  const lines: SuggestedSide['lines'] = [];
  const want = (dir: 'in' | 'out') => {
    const out: { id: string; n: number; why: string; name: string }[] = [];
    for (const x of entry.sidePlan[dir]) {
      const c = findCardByName(x.card);
      if (!c) { skipped.push(`${x.card} (unknown card)`); continue; }
      const have = dir === 'in' ? base.side?.[c.id] ?? 0 : (isExtra(c.id) ? base.extra[c.id] : base.main[c.id]) ?? 0;
      const n = Math.min(x.count, have);
      if (n < x.count) skipped.push(`${x.card} ×${x.count - n} (${dir === 'in' ? 'not in your Side Deck' : 'not in your deck'})`);
      if (n > 0) out.push({ id: c.id, n, why: x.why, name: x.card });
    }
    return out;
  };
  const ins = want('in'), outs = want('out');
  const plan: SidePlanIds = { out: {}, in: {} };
  for (const extraZone of [false, true]) {
    const i = ins.filter((x) => isExtra(x.id) === extraZone), o = outs.filter((x) => isExtra(x.id) === extraZone);
    let budget = Math.min(i.reduce((a, x) => a + x.n, 0), o.reduce((a, x) => a + x.n, 0));
    let bi = budget;
    for (const x of i) { const n = Math.min(x.n, bi); if (!n) { skipped.push(`${x.name} (no matching card to side out)`); continue; } add(plan.in, x.id, n); lines.push({ card: x.name, count: n, why: x.why, dir: 'in' }); bi -= n; }
    for (const x of o) { const n = Math.min(x.n, budget); if (!n) { skipped.push(`${x.name} out (no card to bring in)`); continue; } add(plan.out, x.id, n); lines.push({ card: x.name, count: n, why: x.why, dir: 'out' }); budget -= n; }
  }
  return { plan, notes: entry.sidePlan.notes, lines, skipped, warnings: sideWarnings(base, plan) };
}
