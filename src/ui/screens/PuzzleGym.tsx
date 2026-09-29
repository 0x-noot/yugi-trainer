import { useMemo, useState } from 'react';
import { CURATED } from '../../puzzles/curated';
import { BOOKS, STAR_LABEL } from '../../puzzles/types';
import { composeSession, dueReviews } from '../../puzzles/engine';
import { useStore } from '../store';
import { navigate, href } from '../router';
import { putSession } from './PuzzleRunner';
import { GRADE_LABEL } from '../../puzzles/engine';
import type { SkillId } from '../../progression/skills';
import { CardArt } from '../components/CardTile';
import { puzzleArt } from '../puzzleArt';
import { Icon } from '../components/Icon';
import { EmptyState, PageHeader, Segmented } from '../components/ui';
import { gradeTone } from './DrillView';

export function Stars(props: { n: number; className?: string }) {
  return <span className={`inline-flex gap-px ${props.className ?? ''}`} aria-label={`${props.n} of 5 stars`}>{Array.from({ length: 5 }).map((_, i) => <svg key={i} width="11" height="11" viewBox="0 0 24 24" className={i < props.n ? 'text-ore-300' : 'text-white/[0.15]'} aria-hidden><path fill="currentColor" d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 3 1.1-6.2L3 9.7l6.2-.9z" /></svg>)}</span>;
}

export default function PuzzleGym(props: { filter?: Record<string, string> }) {
  const progress = useStore((s) => s.progress);
  const [book, setBook] = useState<string>(props.filter?.book ?? '');
  const [q, setQ] = useState('');
  const list = useMemo(() => CURATED.filter((p) => (!book || p.book === book) && (!q || (p.title + p.tags.join(' ')).toLowerCase().includes(q.toLowerCase()))), [book, q]);
  const last = (id: string) => [...progress.puzzleHistory].reverse().find((h) => h.id === id);
  const due = dueReviews(progress);
  const solvedN = new Set(progress.puzzleHistory.filter((h) => h.grade === 'optimal' || h.grade === 'reasonable').map((h) => h.id)).size;
  const startSession = (preset: 'quick3' | '5min' | '10min' | 'custom', custom?: { n?: number; book?: string; skill?: SkillId; tag?: string }) => { const ps = composeSession(progress, preset, custom); const setId = `s${Date.now()}`; putSession(setId, ps.map((p) => p.id)); sessionStorage.removeItem(`dfs-set-${setId}-results`); navigate('puzzle', { set: setId, i: '0' }); };
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Gotcha Gym" title="Respond correctly" art="bottomless-trap-hole"
        subtitle="Real engine positions: they act, you answer on the table — graded by what actually happens."
        actions={<><button className="btn-ore" onClick={() => startSession('5min')}><Icon name="play" size={15} />5-minute session</button><button className="btn-ghost" onClick={() => startSession('quick3')}>Quick 3</button><button className="btn-ghost" onClick={() => startSession('10min')}>10 minutes</button>{book && <button className="btn-ghost" onClick={() => startSession('custom', { n: 6, book })}>This book ×6</button>}</>}>
        <div className="mt-3 flex flex-wrap gap-2 text-sm"><span className="chip-ore">{solvedN} solved</span><span className={due.length ? 'chip-arcane' : 'chip'}>{due.length ? `${due.length} review${due.length > 1 ? 's' : ''} due` : 'No reviews due'}</span><span className="chip">{CURATED.length} positions</span></div>
      </PageHeader>
      <div className="space-y-3">
        <Segmented label="Book" scroll value={book} onChange={setBook} options={[{ value: '', label: 'All', count: CURATED.length }, ...BOOKS.map((b) => ({ value: b, label: b, count: CURATED.filter((p) => p.book === b).length })).filter((o) => o.count > 0)]} />
        <label className="relative block"><span className="sr-only">Search puzzles</span><Icon name="search" size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" /><input className="input pl-11" placeholder="Search puzzles by title or tag…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      {list.length === 0 ? <EmptyState icon="search" title="No puzzle matches" body="Try another word, or clear the book filter." action={<button className="btn-ghost" onClick={() => { setQ(''); setBook(''); }}>Clear filters</button>} /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((p, i) => { const l = last(p.id); return (
          <a key={p.id} href={href('puzzle', { id: p.id })} className="tile group rise flex min-h-[9rem] flex-col p-4" style={{ ['--i' as string]: Math.min(i, 8) }}>
            <CardArt cardId={puzzleArt(p)} className="absolute inset-y-0 right-0 h-full w-1/2 transition-transform duration-500 ease-out group-hover:scale-[1.04]" opacity={0.42} />
            <div className="tile-scrim absolute inset-0" />
            <div className="relative flex h-full flex-col">
              <div className="flex items-center justify-between gap-2"><span className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-ink-400">{p.book}</span><Stars n={p.stars} /></div>
              <div className="mt-1 max-w-[85%] font-display text-lg leading-snug text-ink-100">{p.title}</div>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-xs text-ink-400">
                <span>{STAR_LABEL[p.stars]} · {p.rating} · ~{p.seconds}s</span>
                <span className="inline-flex items-center gap-1">{p.kind === 'choice' ? <><Icon name="list" size={12} />decision</> : <><Icon name="cards" size={12} />on the table</>}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">{due.includes(p.id) && <span className="chip-ore chip-sm">review due</span>}{l && <span className={`chip chip-sm ${gradeTone(l.grade)}`}>{GRADE_LABEL[l.grade]}</span>}</div>
            </div>
          </a>); })}</div>
      )}
    </div>
  );
}
