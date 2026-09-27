import { useMemo, useState } from 'react';
import { allCards, getCard } from '../../cards';
import { CardTile, statLine } from '../components/CardTile';
import { contentFor } from '../../cards/content';
import { effectsOf } from '../../engine/effects/types';
import { useStore } from '../store';
import { href } from '../router';
import { cardSupport } from '../../engine/effects/registry';
import { odionEntry, idOfName, ROLE_LABEL } from '../../tutorials/cardEntries';
import { JudgeCallBox, SourcesLine } from './CurriculumParts';

/** Engine support of a card (the card modules declare it; see src/engine/effects/registry.ts). */
export function supportOf(id: string): 'full' | 'partial' | 'data-only' {
  return cardSupport(id).level;
}
export default function Library(props: { id?: string }) {
  const deck = useStore((s) => s.deck);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'deck' | 'all'>('deck');
  const list = useMemo(() => allCards().filter((c) => c.archetype !== 'Token' && (filter === 'all' || deck.main[c.id] || deck.extra[c.id]) && (!q || c.name.toLowerCase().includes(q.toLowerCase()))), [q, filter, deck]);
  if (props.id) return <CardPage id={props.id} />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rise"><div><div className="eyebrow">Library</div><h1 className="font-display text-3xl">Every card, explained</h1></div><a className="btn-ghost" href={href('deck')}>Deck Editor</a></div>
      <div className="flex flex-wrap gap-2"><input className="flex-1 rounded-xl bg-night-800 px-4 py-3 text-base placeholder:text-moon-500 hairline focus:outline-none focus:ring-2 focus:ring-luna-400" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /><button className={filter === 'deck' ? 'chip-luna' : 'chip'} onClick={() => setFilter('deck')}>My deck</button><button className={filter === 'all' ? 'chip-luna' : 'chip'} onClick={() => setFilter('all')}>All known cards</button></div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">{list.map((c, i) => <a key={c.id} href={href('library', { id: c.id })} className="rise flex flex-col items-center gap-1.5" style={{ ['--i' as string]: Math.min(i, 12) }}><CardTile cardId={c.id} size="lg" /><span className="w-full truncate text-center text-xs text-moon-200">{c.name}</span><span className={`text-2xs uppercase tracking-wider ${supportOf(c.id) === 'full' ? 'text-emerald-300' : supportOf(c.id) === 'partial' ? 'text-amber-300' : 'text-moon-500'}`}>{supportOf(c.id)}</span></a>)}</div>
    </div>
  );
}
function CardPage(props: { id: string }) {
  const d = getCard(props.id);
  const entry = odionEntry(props.id);
  const legacy = contentFor(props.id);
  const ct = entry
    ? { roles: entry.roles.map((r) => ROLE_LABEL[r] ?? r), role: entry.role, wants: entry.wants, enables: entry.enables, whenToUse: entry.whenToUse, mistake: entry.mistake, interrupted: entry.interrupted, beginner: entry.beginner, combos: entry.combos.map((n) => idOfName(n)).filter((x): x is string => !!x) }
    : legacy ? { ...legacy, whenToUse: undefined as string | undefined, roles: legacy.roles as string[] } : undefined;
  const effs = effectsOf(props.id);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <a className="text-xs text-luna-300" href={href('library')}>← Library</a>
      <div className="flex flex-wrap items-start gap-6">
        <div className="pop"><CardTile cardId={d.id} size="xl" static /></div>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl">{d.name}</h1>
          <div className="text-sm text-moon-400">{statLine(d)}{d.attribute ? ` · ${d.attribute} ${d.monsterType}` : ''}{d.setCodes?.length ? ` · ${d.setCodes.join(', ')}` : ''}{d.banStatus ? ` · ${d.banStatus.toUpperCase()}` : ''} · Konami ID {d.konamiId}</div>
          <div className="mt-1 flex flex-wrap gap-1 text-[10px]">{ct?.roles.map((r) => <span key={r} className="chip">{r}</span>)}<span className={`chip ${supportOf(d.id) === 'full' ? '!text-emerald-300' : supportOf(d.id) === 'partial' ? '!text-amber-300' : ''}`}>engine: {supportOf(d.id)}</span></div>
          {d.pendulumText && <div className="mt-3 rounded-lg bg-emerald-500/10 p-3 text-sm"><div className="text-[10px] uppercase tracking-wider text-emerald-300">Pendulum Effect</div>{d.pendulumText}</div>}
          <div className="mt-3 whitespace-pre-line rounded-xl bg-white/5 p-4 text-base leading-relaxed hairline">{d.officialText}</div>
          <div className="text-[10px] text-moon-500">Official text (docs/SOURCES.md {d.textSource}).</div>
        </div>
      </div>
      {entry && <div className="flex flex-wrap gap-1 text-[10px]"><span className="chip-luna">{entry.section === 'upgrade' ? 'Optional upgrade' : `${entry.copies}× ${entry.section === 'main' ? 'Main Deck' : entry.section === 'extra' ? 'Extra Deck' : 'Side Deck'}`}</span></div>}
      {ct && <div className="grid gap-3 sm:grid-cols-2">{([['Role', ct.role], ['What it wants', ct.wants], ['What it enables', ct.enables], ['When to use it', ct.whenToUse], ['Common mistake', ct.mistake], ['If interrupted', ct.interrupted], ['Beginner explanation', ct.beginner]] as [string, string | undefined][]).filter(([, v]) => !!v).map(([k, v], i) => <div key={k} className="panel rise p-4" style={{ ['--i' as string]: i }}><div className="eyebrow">{k}</div><div className="mt-1 text-base leading-relaxed text-moon-100">{v}</div></div>)}</div>}
      {entry?.rulesNotes?.length ? <div className="panel p-4"><div className="eyebrow">Rules notes</div><ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed text-moon-100">{entry.rulesNotes.map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null}
      {entry?.judgeCallReadings && <JudgeCallBox readings={entry.judgeCallReadings} />}
      {entry && <SourcesLine sources={entry.sources} />}
      {ct && ct.combos.length > 0 && <div><div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-luna-300">Combines with</div><div className="flex flex-wrap gap-3">{ct.combos.map((id) => <a key={id} href={href('library', { id })}><CardTile cardId={id} size="md" /></a>)}</div></div>}
      {effs.length > 0 && <div className="space-y-2"><div className="text-[10px] font-bold uppercase tracking-widest text-luna-300">Implemented effects</div>{effs.map((e) => <div key={e.id} className="panel p-3 text-sm"><div className="font-semibold">{e.label}</div><div className="text-xs text-moon-400">{e.kind} · {e.opt === 'hard' ? 'hard once per turn' : e.opt === 'soft' ? 'soft once per turn' : 'no once-per-turn'} · Spell Speed {e.speed}</div>{e.rule && <div className="mt-1 text-moon-200">{e.rule}</div>}</div>)}</div>}
      {cardSupport(d.id).notes && <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-moon-200">Engine note: {cardSupport(d.id).notes}</div>}
      {supportOf(d.id) !== 'full' && <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-100">Engine support is {supportOf(d.id)}: unsupported behavior is never simulated (see RULES_SCOPE.md).</div>}
    </div>
  );
}
