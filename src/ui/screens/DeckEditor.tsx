import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { allCards, getCard, isExtraDeckCard } from '../../cards';
import { DEFAULT_DECK, deckSize, ownedCount, overOwned } from '../../cards/decks';
import { OwnedBadge, SupportBadge } from './Library';
import { CardTile } from '../components/CardTile';
import { Icon } from '../components/Icon';
import { ConfirmDialog, EmptyState, PageHeader, Segmented } from '../components/ui';
import { href } from '../router';

type Zone = 'main' | 'extra' | 'side';
const ZONE_NAME: Record<Zone, string> = { main: 'Main Deck', extra: 'Extra Deck', side: 'Side Deck' };

export default function DeckEditor() {
  const deck = useStore((s) => s.deck);
  const setDeck = useStore((s) => s.setDeck);
  const [q, setQ] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [pool, setPool] = useState<'owned' | 'all'>('owned');
  const limit = (id: string) => { const b = getCard(id).banStatus; return b === 'forbidden' ? 0 : b === 'limited' ? 1 : b === 'semi-limited' ? 2 : 3; };
  const setCount = (zone: Zone, id: string, n: number) => { const next = { ...deck, [zone]: { ...deck[zone] } }; if (n <= 0) delete next[zone][id]; else next[zone][id] = n; setDeck(next); };
  const total = (id: string) => (['main', 'extra', 'side'] as const).reduce((a, z) => a + (deck[z][id] ?? 0), 0);
  const problems = useMemo(() => { const out: string[] = []; const m = deckSize(deck.main), e = deckSize(deck.extra), sd = deckSize(deck.side); if (m < 40 || m > 60) out.push(`Main Deck must be 40–60 (now ${m})`); if (e > 15) out.push(`Extra Deck max 15 (now ${e})`); if (sd > 15) out.push(`Side Deck max 15 (now ${sd})`); const all: Record<string, number> = {}; for (const z of ['main', 'extra', 'side'] as const) for (const [id, n] of Object.entries(deck[z])) all[id] = (all[id] ?? 0) + n; for (const [id, n] of Object.entries(all)) if (n > limit(id)) out.push(`${getCard(id).name}: ${n} copies exceeds the F&L limit of ${limit(id)}`); return out; }, [deck]); // eslint-disable-line react-hooks/exhaustive-deps
  const over = useMemo(() => overOwned(deck), [deck]);
  const cards = allCards().filter((c) => c.archetype !== 'Token' && (pool === 'all' || ownedCount(c.id) > 0) && (!q || c.name.toLowerCase().includes(q.toLowerCase())));
  const Row = (p: { zone: Zone; id: string; n: number }) => (
    <li className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 hover:bg-white/[0.04]">
      <a href={href('library', { id: p.id })} className="shrink-0" aria-label={`Read ${getCard(p.id).name}`}><CardTile cardId={p.id} size="xs" static /></a>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-ink-100">{getCard(p.id).name}</span><span className="flex flex-wrap items-center gap-x-2"><SupportBadge id={p.id} /><OwnedBadge id={p.id} used={total(p.id)} /></span></span>
      <span className="flex shrink-0 items-center gap-1">
        <button className="btn-ghost btn-icon !h-9 !min-h-0 !w-9 !rounded-lg" onClick={() => setCount(p.zone, p.id, p.n - 1)} aria-label={`Remove one ${getCard(p.id).name}`}><Icon name="minus" size={15} /></button>
        <span className="w-5 text-center font-num text-sm text-ink-100">{p.n}</span>
        <button className="btn-ghost btn-icon !h-9 !min-h-0 !w-9 !rounded-lg" disabled={total(p.id) >= limit(p.id)} onClick={() => setCount(p.zone, p.id, p.n + 1)} aria-label={`Add one ${getCard(p.id).name}`}><Icon name="plus" size={15} /></button>
      </span>
    </li>
  );
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Deck Editor" title="Mirror your physical list" subtitle="Default: Primite Traps (40/15/15), built only from cards you own and legal on the 2026-09-21 list. Each card shows how many copies you own; data-only cards are stored and viewable but never simulated."
        actions={<><a className="btn-ghost" href={href('library')}><Icon name="cards" size={16} />Library</a><button className="btn-quiet" onClick={() => setConfirmReset(true)}><Icon name="refresh" size={16} />Reset to Primite Traps</button></>} />
      {problems.length > 0
        ? <div className="rounded-2xl bg-rose-500/10 p-4 text-sm text-rose-100 shadow-[inset_3px_0_0_rgb(var(--rose-400)),0_0_0_1px_rgb(var(--rose-400)/0.3)]" role="alert"><div className="flex items-center gap-1.5 font-semibold"><Icon name="alert" size={16} />Not tournament-legal yet</div><ul className="mt-1.5 space-y-0.5">{problems.map((p) => <li key={p}>• {p}</li>)}</ul></div>
        : <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100 shadow-[0_0_0_1px_rgb(var(--emerald-400)/0.3)]"><Icon name="check" size={16} />Legal under the 2026-09-21 Forbidden & Limited list.</div>}
      {Object.keys(over).length > 0 && (
        <div className="rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-100 shadow-[inset_3px_0_0_rgb(var(--amber-400)),0_0_0_1px_rgb(var(--amber-400)/0.3)]" role="status">
          <div className="flex items-center gap-1.5 font-semibold"><Icon name="alert" size={16} />More copies than you own</div>
          <ul className="mt-1.5 space-y-0.5">{Object.entries(over).map(([id, o]) => <li key={id}>• {getCard(id).name}: the list uses {o.used}, you own {o.owned}</li>)}</ul>
          <div className="mt-1.5 text-xs text-amber-200">Fine for practice in the app; you would need the extra copies (or proxies your locals allows) to play it for real.</div>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        {(['main', 'extra', 'side'] as const).map((z) => {
          const entries = Object.entries(deck[z]).sort((a, b) => getCard(a[0]).name.localeCompare(getCard(b[0]).name));
          const n = deckSize(deck[z]);
          const bad = z === 'main' ? n < 40 || n > 60 : n > 15;
          return (
            <section key={z} className="panel min-w-0 p-3" aria-label={ZONE_NAME[z]}>
              <div className="flex items-center justify-between px-1.5 pb-2 pt-1"><h2 className="font-display text-lg text-ink-100">{ZONE_NAME[z]}</h2><span className={`font-num text-sm ${bad ? 'text-rose-300' : 'text-ink-300'}`}>{n}{z === 'main' ? '/40–60' : '/15'}</span></div>
              {entries.length ? <ul className="space-y-0.5">{entries.map(([id, c]) => <Row key={id} zone={z} id={id} n={c} />)}</ul> : <div className="px-2 py-6 text-center text-sm text-ink-400">Empty. Add cards below.</div>}
            </section>
          );
        })}
      </div>
      <section className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3"><h2 className="font-display text-lg text-ink-100">Add cards</h2><Segmented label="Card pool" size="sm" value={pool} onChange={setPool} options={[{ value: 'owned', label: 'My collection' }, { value: 'all', label: 'All known cards' }]} /><label className="relative min-w-[14rem] flex-1"><span className="sr-only">Search known cards</span><Icon name="search" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" /><input className="input !py-2.5 pl-10 text-sm" placeholder="Search known cards…" value={q} onChange={(e) => setQ(e.target.value)} /></label></div>
        {cards.length === 0 ? <EmptyState icon="search" title="No card matches" className="mt-3 !shadow-none" /> : (
          <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-x-3 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">{cards.map((c) => { const z: Zone = isExtraDeckCard(c) ? 'extra' : 'main'; const full = total(c.id) >= limit(c.id); return (
            <li key={c.id} className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-white/[0.04]"><CardTile cardId={c.id} size="xs" static /><span className="min-w-0 flex-1"><span className="block truncate text-sm text-ink-100">{c.name}</span><span className="flex flex-wrap items-center gap-x-2">{c.banStatus && <span className="text-2xs font-semibold uppercase tracking-wider text-amber-300">{c.banStatus}</span>}<OwnedBadge id={c.id} used={total(c.id)} /><SupportBadge id={c.id} /></span></span><button className="btn-ghost btn-sm !px-2.5" disabled={full} onClick={() => setCount(z, c.id, (deck[z][c.id] ?? 0) + 1)}><Icon name="plus" size={13} />{z}</button><button className="btn-quiet btn-sm !px-2.5" disabled={full} onClick={() => setCount('side', c.id, (deck.side[c.id] ?? 0) + 1)}><Icon name="plus" size={13} />side</button></li>); })}</ul>
        )}
      </section>
      {confirmReset && <ConfirmDialog title="Reset to Primite Traps?" confirmLabel="Reset deck" tone="danger" onCancel={() => setConfirmReset(false)} onConfirm={() => { setDeck(DEFAULT_DECK); setConfirmReset(false); }}><p className="text-base text-ink-200">Your edits to the Main, Extra and Side Deck are replaced by the default Primite Traps list (40/15/15).</p></ConfirmDialog>}
    </div>
  );
}
