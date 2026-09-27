import { useEffect, useState } from 'react';
import { getCard } from '../../../cards';
import type { ChainLink, GameState } from '../../../engine/types';
import { CardTile } from '../CardTile';
import { Icon } from '../Icon';
import type { FxFrame } from './fx';

function LinkRow(props: { link: ChainLink; n: number; status?: 'resolved' | 'negated-resolved'; delay?: number; onInspect?: (cardId: string) => void; top?: boolean; compact?: boolean; onGone?: () => void }) {
  const { link: l } = props;
  const d = getCard(l.cardId);
  const mine = l.controller === 0;
  const negated = l.negated || props.status === 'negated-resolved';
  const resolving = !!props.status;
  return (
    <li className={`relative flex items-start gap-2.5 rounded-xl p-2 ${resolving ? 'fx-resolve-out' : 'fx-link-in'} ${props.top && !resolving ? 'bg-white/[0.06] shadow-[0_0_0_1px_var(--hairline-strong)]' : 'bg-white/[0.03]'}`}
      style={resolving ? { animationDelay: `calc(${props.delay ?? 0}ms * var(--fx))` } : undefined}
      onAnimationEnd={(e) => { if (resolving && e.target === e.currentTarget && e.animationName !== 'fx-link-in') props.onGone?.(); }}>
      <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-sm ${negated ? 'bg-rose-500/20 text-rose-200' : 'bg-gold-400/20 text-gold-200 shadow-[0_0_0_1px_rgb(var(--gold-400)/0.5)]'}`} aria-label={`Chain Link ${props.n}`}>{props.n}</span>
      {props.onInspect ? <button type="button" className="shrink-0" onClick={() => props.onInspect?.(l.cardId)} aria-label={`Read ${d.name}`}><CardTile cardId={l.cardId} size="xs" static className={negated ? 'card-negated' : ''} /></button> : <span className="shrink-0"><CardTile cardId={l.cardId} size="xs" static className={negated ? 'card-negated' : ''} /></span>}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`truncate font-display text-sm leading-tight ${negated ? 'text-ink-400 line-through decoration-rose-400/70' : 'text-ink-100'}`}>{d.name}</span>
          <span className={`rounded-full px-1.5 py-px text-[0.625rem] font-bold uppercase tracking-wider ${mine ? 'bg-lapis-500/15 text-lapis-200' : 'bg-carnelian-500/15 text-carnelian-200'}`}>{mine ? 'You' : 'Opp'}</span>
          {l.cardActivation && <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-ink-400">{l.fromZone === 'hand' ? 'from hand' : 'card'}</span>}
        </div>
        {!props.compact && <div className={`mt-0.5 line-clamp-2 text-xs leading-snug ${negated ? 'text-ink-400' : 'text-ink-300'}`}>{l.label}</div>}
        {l.negated && !resolving && <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-rose-200"><Icon name="ban" size={13} />Negated{l.negatedBy ? ` by ${l.negatedBy}` : ''}</div>}
        {resolving && <div className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${props.status === 'resolved' ? 'text-emerald-200' : 'text-rose-200'}`}><Icon name={props.status === 'resolved' ? 'check' : 'ban'} size={13} />{props.status === 'resolved' ? 'Resolved' : 'Resolved — negated'}</div>}
      </div>
      {negated && !resolving && <span className="fx-negate-stamp pointer-events-none absolute right-2 top-2 rounded border border-rose-400/70 px-1 text-[0.625rem] font-bold uppercase tracking-widest text-rose-300">Negated</span>}
    </li>
  );
}

/**
 * The Chain as a stack: the newest link on top (it resolves first). Links that just resolved stay a moment, marked
 * resolved or negated, and slide out in resolution order.
 */
export function ChainStack(props: { state: GameState; fx?: FxFrame; onInspect?: (cardId: string) => void; compact?: boolean; showEmpty?: boolean; className?: string }) {
  const s = props.state;
  const [gone, setGone] = useState<Set<number>>(new Set());
  useEffect(() => setGone(new Set()), [props.fx?.n]);
  const resolved = (props.fx?.resolved ?? []).filter((r) => !gone.has(r.link.id));
  const prevLen = props.fx?.prevChain.length ?? 0;
  if (!s.chain.length && !resolved.length) {
    if (!props.showEmpty) return null;
    return <div className="rounded-xl bg-white/[0.03] px-3 py-3 text-sm text-ink-300"><div className="font-semibold text-ink-200">No Chain right now</div>When cards are activated they stack here. The last Chain Link resolves first.</div>;
  }
  const chainNo = (l: ChainLink, list: ChainLink[]) => list.findIndex((x) => x.id === l.id) + 1;
  return (
    <section aria-label="Chain" className={`space-y-2 ${props.className ?? ''}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2"><Icon name="chain" size={16} className="text-gold-300" /><span className="text-xs font-bold uppercase tracking-[0.14em] text-ink-200">Chain{s.chain.length ? ` · ${s.chain.length}` : ''}</span></div>
        <span className="text-2xs text-ink-400">resolves top → bottom</span>
      </div>
      <ol className="space-y-1.5">
        {resolved.map((r, i) => <LinkRow key={`r${r.link.id}`} link={r.link} n={chainNo(r.link, props.fx!.prevChain) || prevLen - i} status={r.negated ? 'negated-resolved' : 'resolved'} delay={500 + i * 380} onInspect={props.onInspect} compact={props.compact} onGone={() => setGone((g) => new Set([...g, r.link.id]))} />)}
        {[...s.chain].reverse().map((l, i) => <LinkRow key={l.id} link={l} n={s.chain.length - i} top={i === 0} onInspect={props.onInspect} compact={props.compact} />)}
      </ol>
    </section>
  );
}
