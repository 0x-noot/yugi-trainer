import { useMemo, useState } from 'react';
import { allCards, getCard, hasCard, isExtraDeckCard } from '../../cards';
import { CardTile, statLine, typeLine } from '../components/CardTile';
import { contentFor } from '../../cards/content';
import { effectsOf } from '../../engine/effects/types';
import { useStore } from '../store';
import { href } from '../router';
import { cardSupport } from '../../engine/effects/registry';
import { deckEntry, idOfName, ROLE_LABEL } from '../../tutorials/cardEntries';
import { ownedCount, overOwned } from '../../cards/decks';
import { JudgeCallBox, SourcesLine } from './CurriculumParts';
import { Icon, type IconName } from '../components/Icon';
import { BackLink, EmptyState, PageHeader, Segmented } from '../components/ui';

/** Engine support of a card (the card modules declare it; see src/engine/effects/registry.ts). */
export function supportOf(id: string): 'full' | 'partial' | 'data-only' {
  return cardSupport(id).level;
}
export function SupportBadge(props: { id: string; className?: string }) {
  const lv = supportOf(props.id);
  const title = lv === 'full' ? 'Engine support: full' : lv === 'partial' ? 'Engine support: partial (see the card page for what is approximated)' : 'Data only: the card can be read and listed, but its effects are not simulated';
  return <span className={`inline-flex items-center gap-1 text-2xs font-semibold uppercase tracking-wider ${lv === 'full' ? 'text-emerald-300' : lv === 'partial' ? 'text-amber-300' : 'text-ink-400'} ${props.className ?? ''}`} title={title}><span className={`h-1.5 w-1.5 rounded-full ${lv === 'full' ? 'bg-emerald-400' : lv === 'partial' ? 'bg-amber-400' : 'bg-transparent shadow-[inset_0_0_0_1.5px_rgb(var(--ink-400))]'}`} />{lv === 'data-only' ? 'data only' : lv}</span>;
}
/** "owned: N" from the player's collection; turns amber when `used` (copies in the list) is more than they own. */
export function OwnedBadge(props: { id: string; used?: number; className?: string }) {
  const n = ownedCount(props.id);
  const over = (props.used ?? 0) > n;
  return <span className={`text-2xs font-semibold tabular-nums ${over ? 'text-amber-300' : n ? 'text-ink-300' : 'text-ink-500'} ${props.className ?? ''}`} title={over ? `The list uses ${props.used}, you own ${n}` : `You own ${n}`}>{over ? `owned: ${n} · uses ${props.used}` : `owned: ${n}`}</span>;
}

type Kind = 'all' | 'monster' | 'spell' | 'trap' | 'extra';
export default function Library(props: { id?: string }) {
  const deck = useStore((s) => s.deck);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'deck' | 'owned' | 'all'>('deck');
  const [kind, setKind] = useState<Kind>('all');
  const list = useMemo(() => allCards().filter((c) => c.archetype !== 'Token'
    && (filter === 'all' || (filter === 'owned' ? ownedCount(c.id) > 0 : deck.main[c.id] || deck.extra[c.id] || deck.side[c.id]))
    && (kind === 'all' || (kind === 'extra' ? isExtraDeckCard(c) : kind === 'monster' ? c.cardType === 'monster' && !isExtraDeckCard(c) : c.cardType === kind))
    && (!q || c.name.toLowerCase().includes(q.toLowerCase()))), [q, filter, deck, kind]);
  const overList = useMemo(() => Object.entries(overOwned(deck)), [deck]);
  const used = (id: string) => (deck.main[id] ?? 0) + (deck.extra[id] ?? 0) + (deck.side[id] ?? 0);
  if (props.id) return hasCard(props.id) ? <CardPage id={props.id} /> : <EmptyState icon="cards" title="Card not found" action={<a className="btn-primary" href={href('library')}>Back to the Library</a>} />;
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Library" title="Every card, explained" subtitle="Official text, what each card does in Primite Traps, how many copies you own, and how faithfully the simulator plays it." actions={<a className="btn-ghost" href={href('deck')}><Icon name="deck" size={16} />Deck Editor</a>} />
      {overList.length > 0 && <div className="flex gap-2 rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-100 shadow-[0_0_0_1px_rgb(var(--amber-400)/0.3)]" role="status"><Icon name="alert" size={16} className="mt-0.5 shrink-0 text-amber-300" /><span>Your list uses more copies than you own of {overList.map(([id, o]) => `${getCard(id).name} (${o.used}/${o.owned})`).join(', ')}. <a className="link" href={href('deck')}>Open the Deck Editor</a></span></div>}
      {filter === 'owned' && <div className="text-sm text-ink-400">Owned cards outside your deck are data only unless the simulator implements them (the badge under each card says which).</div>}
      <div className="space-y-2.5">
        <label className="relative block"><span className="sr-only">Search cards</span><Icon name="search" size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" /><input className="input pl-11" placeholder="Search by name…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Which cards" value={filter} onChange={setFilter} options={[{ value: 'deck', label: 'My deck' }, { value: 'owned', label: 'My collection' }, { value: 'all', label: 'All known cards' }]} />
          <Segmented label="Card type" size="sm" tone="ore" value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'monster', label: 'Monsters' }, { value: 'spell', label: 'Spells' }, { value: 'trap', label: 'Traps' }, { value: 'extra', label: 'Extra Deck' }]} />
          <span className="ml-auto text-sm tabular-nums text-ink-400">{list.length} card{list.length === 1 ? '' : 's'}</span>
        </div>
      </div>
      {list.length === 0 ? <EmptyState icon="search" title="No card matches" body="Try another name, or search all known cards." action={<button className="btn-ghost" onClick={() => { setQ(''); setFilter('all'); setKind('all'); }}>Clear filters</button>} /> : (
        <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
          {list.map((c, i) => (
            <a key={c.id} href={href('library', { id: c.id })} className="group rise flex flex-col items-center gap-1.5 rounded-xl" style={{ ['--i' as string]: Math.min(i, 12) }}>
              <CardTile cardId={c.id} size="lg" className="!w-full transition-transform duration-200 ease-out group-hover:-translate-y-1" static />
              <span className="line-clamp-2 w-full text-center text-xs leading-tight text-ink-200">{c.name}</span>
              <span className="flex flex-wrap items-center justify-center gap-x-2"><SupportBadge id={c.id} /><OwnedBadge id={c.id} used={used(c.id)} /></span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

const FIELDS: [string, IconName][] = [['Role', 'compass'], ['What it wants', 'target'], ['What it enables', 'zap'], ['When to use it', 'clock'], ['Common mistake', 'alert'], ['If interrupted', 'ban'], ['Beginner explanation', 'bulb']];
function CardPage(props: { id: string }) {
  const d = getCard(props.id);
  const entry = deckEntry(props.id);
  const legacy = contentFor(props.id);
  const deck = useStore((s) => s.deck);
  const ct = entry
    ? { roles: entry.roles.map((r) => ROLE_LABEL[r] ?? r), role: entry.role, wants: entry.wants, enables: entry.enables, whenToUse: entry.whenToUse, mistake: entry.mistake, interrupted: entry.interrupted, beginner: entry.beginner, combos: entry.combos.map((n) => idOfName(n)).filter((x): x is string => !!x) }
    : legacy ? { ...legacy, whenToUse: undefined as string | undefined, roles: legacy.roles as string[] } : undefined;
  const effs = effectsOf(props.id);
  const sup = cardSupport(d.id);
  const copies = (deck.main[d.id] ?? 0) + (deck.extra[d.id] ?? 0);
  const inList = copies + (deck.side[d.id] ?? 0);
  const owned = ownedCount(d.id);
  const values: Record<string, string | undefined> = { Role: ct?.role, 'What it wants': ct?.wants, 'What it enables': ct?.enables, 'When to use it': ct?.whenToUse, 'Common mistake': ct?.mistake, 'If interrupted': ct?.interrupted, 'Beginner explanation': ct?.beginner };
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <BackLink to="library" label="Library" />
      <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="pop mx-auto w-52 md:mx-0 md:w-full"><CardTile cardId={d.id} size="xl" className="!w-full" static /></div>
        <div className="min-w-0">
          <div className="eyebrow">{typeLine(d)}</div>
          <h1 className="mt-1 font-display text-3xl leading-tight text-ink-100 sm:text-4xl">{d.name}</h1>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="chip chip-sm">{statLine(d)}</span>
            {d.banStatus && <span className="chip-warn chip-sm">{d.banStatus}</span>}
            {entry && <span className="chip-arcane chip-sm">{entry.section === 'upgrade' ? 'Optional upgrade' : `${entry.copies}× ${entry.section === 'main' ? 'Main Deck' : entry.section === 'extra' ? 'Extra Deck' : 'Side Deck'}`}</span>}
            {!entry && copies > 0 && <span className="chip-arcane chip-sm">{copies}× in your deck</span>}
            <span className={`chip-sm ${inList > owned ? 'chip-warn' : 'chip'}`} title={inList > owned ? `Your list uses ${inList}` : undefined}>owned: {owned}{inList > owned ? ` · list uses ${inList}` : ''}</span>
            <span className={`chip-sm ${sup.level === 'full' ? 'chip-good' : sup.level === 'partial' ? 'chip-warn' : 'chip'}`}>engine: {sup.level}</span>
            {ct?.roles.map((r) => <span key={r} className="chip chip-sm">{r}</span>)}
          </div>
          {d.pendulumText && <div className="mt-4 rounded-2xl bg-teal-500/10 p-4 text-base leading-relaxed shadow-[0_0_0_1px_rgb(var(--teal-400)/0.3)]"><div className="label !text-teal-300">Pendulum Effect</div><div className="mt-1 text-ink-100">{d.pendulumText}</div></div>}
          <div className="mt-4 whitespace-pre-line rounded-2xl bg-base-800 p-5 text-base leading-[1.7] text-ink-100 shadow-panel">{d.officialText}</div>
          <div className="mt-1.5 text-2xs text-ink-500">Official text · docs/SOURCES.md {d.textSource}{d.konamiId ? ` · Konami ID ${d.konamiId}` : ''}{d.setCodes?.length ? ` · ${d.setCodes.join(', ')}` : ''}</div>
        </div>
      </div>
      {ct && <div className="grid gap-3 sm:grid-cols-2">{FIELDS.filter(([k]) => !!values[k]).map(([k, ic], i) => <div key={k} className={`panel rise p-5 ${k === 'Role' ? 'sm:col-span-2' : ''}`} style={{ ['--i' as string]: i }}><div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-crystal-400"><Icon name={ic} size={14} />{k}</div><div className="mt-1.5 text-base leading-relaxed text-ink-100">{values[k]}</div></div>)}</div>}
      {entry?.rulesNotes?.length ? <div className="panel p-5"><div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-sky-300"><Icon name="book" size={14} />Rules notes</div><ul className="mt-2 space-y-2 text-base leading-relaxed text-ink-100">{entry.rulesNotes.map((x, i) => <li key={i} className="flex gap-2.5"><span className="mt-[0.65rem] h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />{x}</li>)}</ul></div> : null}
      {entry?.judgeCallReadings && <JudgeCallBox readings={entry.judgeCallReadings} />}
      {entry && <SourcesLine sources={entry.sources} />}
      {ct && ct.combos.length > 0 && <div><div className="eyebrow mb-2">Combines with</div><div className="flex flex-wrap gap-3">{ct.combos.map((id) => <a key={id} href={href('library', { id })} className="flex w-24 flex-col items-center gap-1"><CardTile cardId={id} size="md" static /><span className="line-clamp-2 text-center text-2xs leading-tight text-ink-300">{getCard(id).name}</span></a>)}</div></div>}
      {effs.length > 0 && <div className="space-y-2"><div className="eyebrow">How the simulator plays it</div>{effs.map((e) => <div key={e.id} className="panel p-4 text-sm"><div className="font-semibold text-arcane-200">{e.label}</div><div className="mt-0.5 text-xs text-ink-400">{e.kind} · {e.opt === 'hard' ? 'hard once per turn' : e.opt === 'soft' ? 'soft once per turn' : 'no once-per-turn'} · Spell Speed {e.speed}</div>{e.rule && <div className="mt-1.5 leading-relaxed text-ink-200">{e.rule}</div>}</div>)}</div>}
      {sup.notes && <div className="flex gap-2 rounded-2xl bg-white/[0.04] p-4 text-sm text-ink-300 shadow-[0_0_0_1px_var(--hairline)]"><Icon name="info" size={16} className="mt-0.5" /><span>Engine note: {sup.notes}</span></div>}
      {sup.level !== 'full' && <div className="flex gap-2 rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-100 shadow-[0_0_0_1px_rgb(var(--amber-400)/0.3)]"><Icon name="alert" size={16} className="mt-0.5 text-amber-300" /><span>{sup.level === 'data-only' ? `Data only: you can read and list ${d.name}, but its effects are not simulated${owned && !inList ? ' (an owned card outside your deck)' : ''}.` : 'Engine support is partial: what is missing or approximated is never simulated (see the engine note above and RULES_SCOPE.md).'}</span></div>}
    </div>
  );
}
