import { useMemo, useState } from 'react';
import { getCard, isExtraDeckCard } from '../../cards';
import type { DeckList, MetaDeckId } from '../../cards/decks';
import { CardTile } from '../../ui/components/CardTile';
import { applyPlan, sideErrors, sideWarnings, suggestedSide, EMPTY_PLAN, type SidePlanIds } from '../sides';

const sorted = (r: Record<string, number>) => Object.entries(r).filter(([, n]) => n > 0).sort(([a], [b]) => getCard(a).name.localeCompare(getCard(b).name));
const total = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

/**
 * Side decking between games: tap − on a Main/Extra Deck card to side it out, + on a Side Deck card to side it in.
 * The play guide's plan for this matchup is prefilled; swaps must stay 1-for-1 (Main and Extra Deck sizes kept).
 */
export function SideDeckEditor(props: { base: DeckList; opponent: MetaDeckId; plan: SidePlanIds; onConfirm: (p: SidePlanIds) => void; theirNotes?: string; goingFirst?: boolean }) {
  const [plan, setPlan] = useState<SidePlanIds>(props.plan);
  const sug = useMemo(() => suggestedSide(props.base, props.opponent), [props.base, props.opponent]);
  const errors = sideErrors(props.base, plan);
  const warnings = sideWarnings(props.base, plan);
  const deck = applyPlan(props.base, plan);
  const bump = (dir: 'in' | 'out', id: string, d: number) => {
    const r = { ...plan[dir] };
    const max = dir === 'in' ? props.base.side?.[id] ?? 0 : (isExtraDeckCard(getCard(id)) ? props.base.extra[id] : props.base.main[id]) ?? 0;
    r[id] = Math.max(0, Math.min(max, (r[id] ?? 0) + d));
    if (!r[id]) delete r[id];
    setPlan({ ...plan, [dir]: r });
  };
  const Row = (p: { id: string; n: number; dir: 'in' | 'out' }) => {
    const moved = plan[p.dir][p.id] ?? 0;
    return (
      <li className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${moved ? (p.dir === 'out' ? 'bg-rose-500/10' : 'bg-emerald-500/10') : 'bg-white/[0.03]'}`}>
        <CardTile cardId={p.id} size="xs" static />
        <span className="min-w-0 flex-1 truncate text-sm text-ink-100">{getCard(p.id).name}</span>
        <span className="text-xs tabular-nums text-ink-400">×{p.n}</span>
        {moved > 0 && <span className={`chip chip-sm ${p.dir === 'out' ? 'chip-bad' : 'chip-good'}`}>{p.dir === 'out' ? '−' : '+'}{moved}</span>}
        <button className="btn-quiet btn-sm !min-h-[36px] !min-w-[36px]" aria-label={`${p.dir === 'out' ? 'Side out' : 'Side in'} one ${getCard(p.id).name}`} disabled={moved >= p.n} onClick={() => bump(p.dir, p.id, 1)}>{p.dir === 'out' ? '−' : '+'}</button>
        {moved > 0 && <button className="btn-quiet btn-sm !min-h-[36px] !min-w-[36px]" aria-label="Undo" onClick={() => bump(p.dir, p.id, -1)}>↺</button>}
      </li>
    );
  };
  const ins = total(plan.in), outs = total(plan.out);
  return (
    <div className="space-y-4">
      <section className="panel p-4">
        <div className="eyebrow">Side decking{props.goingFirst !== undefined ? ` · you go ${props.goingFirst ? 'first' : 'second'}` : ''}</div>
        <p className="mt-1 text-sm text-ink-300">{sug.notes || 'Swap cards 1-for-1 between your deck and your Side Deck.'}</p>
        {sug.lines.length > 0 && <ul className="mt-2 space-y-1 text-sm">{sug.lines.map((l, i) => <li key={i}><span className={l.dir === 'in' ? 'text-emerald-200' : 'text-rose-200'}>{l.dir === 'in' ? '+' : '−'}{l.count} {l.card}</span> <span className="text-ink-400">— {l.why}</span></li>)}</ul>}
        {sug.skipped.length > 0 && <p className="mt-2 text-xs text-ink-400">Not applied (your list differs from the guide): {sug.skipped.join('; ')}.</p>}
        {props.theirNotes && <p className="mt-2 text-sm text-amber-100">Their side deck: {props.theirNotes}</p>}
        {warnings.length > 0 && <p className="mt-2 text-sm text-amber-100" role="note">Check your list: {warnings.join('; ')}.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-ghost btn-sm" onClick={() => setPlan(sug.plan)}>Use the suggested plan</button>
          <button className="btn-ghost btn-sm" onClick={() => setPlan(EMPTY_PLAN)}>No changes</button>
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="panel p-3 lg:col-span-2">
          <div className="mb-2 flex items-center justify-between"><div className="label">Main Deck ({total(deck.main)}) · Extra Deck ({total(deck.extra)})</div><span className="chip chip-sm">out {outs}</span></div>
          <ul className="grid gap-1.5 sm:grid-cols-2">{[...sorted(props.base.main), ...sorted(props.base.extra)].map(([id, n]) => <Row key={id} id={id} n={n} dir="out" />)}</ul>
        </section>
        <section className="panel p-3">
          <div className="mb-2 flex items-center justify-between"><div className="label">Side Deck ({total(props.base.side ?? {})})</div><span className="chip chip-sm">in {ins}</span></div>
          {total(props.base.side ?? {}) === 0 ? <p className="text-sm text-ink-400">Your deck has no Side Deck. Add one in the Deck Editor.</p> : <ul className="space-y-1.5">{sorted(props.base.side ?? {}).map(([id, n]) => <Row key={id} id={id} n={n} dir="in" />)}</ul>}
        </section>
      </div>
      <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-base-900/90 p-3 backdrop-blur hairline lg:bottom-3">
        <div className="text-sm">{errors.length ? <span className="text-rose-200">{errors[0]}</span> : <span className="text-emerald-200">Legal: {ins} in, {outs} out.</span>}</div>
        <button className="btn-primary" disabled={errors.length > 0} onClick={() => props.onConfirm(plan)}>Confirm side deck</button>
      </div>
    </div>
  );
}
