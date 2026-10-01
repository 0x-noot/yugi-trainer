import { useMemo, useState } from 'react';
import { collectionTotals, DECK_PROFILES, targetSlots } from '../../cards/collectionProfiles';
import { ODION_DECK } from '../../cards/decks';
import { useStore } from '../store';
import { CardTile } from '../components/CardTile';
import { Icon } from '../components/Icon';
import { PageHeader, Segmented } from '../components/ui';
import { navigate } from '../router';

type Zone = 'main' | 'extra' | 'side';
const zoneName: Record<Zone, string> = { main: 'Main Deck', extra: 'Extra Deck', side: 'Side Deck' };

export default function DeckProfiles() {
  const [zone, setZone] = useState<Zone>('main');
  const [filter, setFilter] = useState<'all' | 'missing'>('all');
  const setDeck = useStore((s) => s.setDeck);
  const totals = collectionTotals();
  const slots = useMemo(() => targetSlots().filter((x) => x.zone === zone && (filter === 'all' || x.missing > 0)), [zone, filter]);
  const activate = () => { setDeck(ODION_DECK); navigate('hands'); };
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Deck vault" title="Your cards, without wishful counting" art="treasures-of-the-kings" subtitle="Owned cards, confirmed incoming singles and missing upgrades stay separate. The sealed Maze of the Master box contributes nothing until it is opened and inventoried." actions={<button className="btn-gold" onClick={activate}><Icon name="play" size={15} />Train the target list</button>} />

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Target-list coverage">
        {[
          { label: 'Owned now', n: totals.owned, tone: 'emerald', text: 'physically confirmed' },
          { label: 'Incoming', n: totals.incoming, tone: 'gold', text: 'confirmed singles only' },
          { label: 'Still missing', n: totals.missing, tone: 'rose', text: 'not owned or ordered' },
        ].map((x) => <div key={x.label} className={`stat-vault stat-vault-${x.tone}`}><div className="font-num text-4xl text-ink-100">{x.n}</div><div className="mt-1 font-semibold text-ink-100">{x.label}</div><div className="text-xs text-ink-400">of {totals.total} deck slots · {x.text}</div></div>)}
      </section>

      <section>
        <div className="mb-3"><div className="eyebrow">Versioned profiles</div><h2 className="mt-1 font-display text-2xl text-ink-100">What are you practicing?</h2></div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {DECK_PROFILES.map((p) => <article key={p.id} className={`panel relative overflow-hidden p-4 ${p.playable ? 'ring-1 ring-gold-400/50' : ''}`}><div className="flex items-start justify-between gap-2"><div className="font-display text-lg text-ink-100">{p.name}</div><span className={p.playable ? 'chip-gold chip-sm' : p.id === 'post-box' ? 'chip-warn chip-sm' : 'chip chip-sm'}>{p.playable ? 'active' : p.id === 'post-box' ? 'locked' : 'reference'}</span></div><div className="mt-1 font-num text-sm text-ink-300">{p.status}</div><p className="mt-3 text-sm leading-relaxed text-ink-400">{p.description}</p>{p.playable && <button className="btn-primary btn-sm mt-4 w-full" onClick={activate}>Use for training</button>}</article>)}
        </div>
      </section>

      <section className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><div className="eyebrow">Target upgrade list</div><h2 className="mt-1 font-display text-2xl text-ink-100">{zoneName[zone]}</h2></div>
          <button className="btn-ghost btn-sm" aria-pressed={filter === 'missing'} onClick={() => setFilter(filter === 'all' ? 'missing' : 'all')}><Icon name={filter === 'missing' ? 'eye' : 'search'} size={14} />{filter === 'missing' ? 'Show all' : 'Missing only'}</button>
        </div>
        <div className="mt-4"><Segmented value={zone} onChange={setZone} options={(['main', 'extra', 'side'] as Zone[]).map((z) => ({ value: z, label: zoneName[z] }))} /></div>
        <ul className="mt-4 grid gap-2 lg:grid-cols-2">
          {slots.map((x) => <li key={x.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.035] p-2.5 shadow-[0_0_0_1px_var(--hairline)]"><CardTile cardId={x.id} size="xs" static /><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-ink-100">{x.name}</div><div className="mt-1 flex flex-wrap gap-1 text-2xs"><span className="chip chip-sm">need {x.wanted}</span>{x.owned > 0 && <span className="chip-good chip-sm">owned {x.owned}</span>}{x.incoming > 0 && <span className="chip-gold chip-sm">incoming {x.incoming}</span>}{x.missing > 0 && <span className="chip-bad chip-sm">missing {x.missing}</span>}</div></div><span className={`flex h-8 w-8 items-center justify-center rounded-full ${x.state === 'owned' ? 'bg-emerald-500/15 text-emerald-300' : x.state === 'incoming' ? 'bg-gold-400/15 text-gold-300' : 'bg-rose-500/15 text-rose-300'}`}><Icon name={x.state === 'owned' ? 'check' : x.state === 'incoming' ? 'hourglass' : 'minus'} size={15} /></span></li>)}
        </ul>
      </section>
      <p className="text-center text-xs text-ink-500">Collection snapshot: 2026-09-30 · source of truth: workspace inventory files · box contents intentionally excluded</p>
    </div>
  );
}
