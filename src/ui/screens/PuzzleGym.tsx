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

export default function PuzzleGym(props: { filter?: Record<string, string> }) {
  const progress = useStore((s) => s.progress);
  const [book, setBook] = useState<string>(props.filter?.book ?? '');
  const [q, setQ] = useState('');
  const list = useMemo(() => CURATED.filter((p) => (!book || p.book === book) && (!q || (p.title + p.tags.join(' ')).toLowerCase().includes(q.toLowerCase()))), [book, q]);
  const last = (id: string) => [...progress.puzzleHistory].reverse().find((h) => h.id === id);
  const due = dueReviews(progress);
  const startSession = (preset: 'quick3' | '5min' | '10min' | 'custom', custom?: { n?: number; book?: string; skill?: SkillId; tag?: string }) => { const ps = composeSession(progress, preset, custom); const setId = `s${Date.now()}`; putSession(setId, ps.map((p) => p.id)); sessionStorage.removeItem(`dfs-set-${setId}-results`); navigate('puzzle', { set: setId, i: '0' }); };
  return (
    <div className="space-y-4">
      <div className="panel-strong relative overflow-hidden rise">
        <CardArt cardId="solemn-warning" className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.45} fade />
        <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/85 to-transparent" />
        <div className="relative flex flex-wrap items-end justify-between gap-4 p-6">
          <div><div className="eyebrow">Gotcha Gym</div><h1 className="mt-1 font-display text-3xl">Respond correctly</h1><p className="mt-1 text-base text-moon-200">Real engine positions: they act, you answer on the table — graded by what actually happens. {due.length ? `${due.length} review${due.length > 1 ? 's' : ''} due.` : 'No reviews due.'}</p></div>
          <div className="flex flex-wrap gap-2"><button className="btn-ghost" onClick={() => startSession('quick3')}>Quick 3</button><button className="btn-gold" onClick={() => startSession('5min')}>5 Minutes</button><button className="btn-ghost" onClick={() => startSession('10min')}>10 Minutes</button><button className="btn-ghost" onClick={() => startSession('custom', { n: 6, book: book || undefined })}>This book ×6</button></div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">{['', ...BOOKS].map((b) => <button key={b} className={book === b ? 'chip-luna' : 'chip hover:bg-white/10'} onClick={() => setBook(b)}>{b || 'All'}<span className="text-moon-400">{b ? ` ${CURATED.filter((p) => p.book === b).length}` : ` ${CURATED.length}`}</span></button>)}</div>
      <input className="w-full rounded-xl bg-night-800 px-4 py-3 text-base text-moon-100 placeholder:text-moon-500 hairline focus:outline-none focus:ring-2 focus:ring-luna-400" placeholder="Search puzzles by title or tag…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((p, i) => { const l = last(p.id); return (
        <a key={p.id} href={href('puzzle', { id: p.id })} className="panel group relative min-h-[8rem] overflow-hidden p-4 transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-glow rise" style={{ ['--i' as string]: Math.min(i, 8) }}>
          <CardArt cardId={puzzleArt(p)} className="absolute inset-y-0 right-0 h-full w-1/2 transition-transform duration-500 group-hover:scale-105" opacity={0.35} />
          <div className="absolute inset-0 bg-gradient-to-r from-night-800 via-night-800/90 to-night-800/30" />
          <div className="relative">
            <div className="flex items-start justify-between gap-2"><div className="font-display text-base leading-snug text-moon-100">{p.title}</div><span className="shrink-0 text-sm text-gold-300">{'★'.repeat(p.stars)}<span className="text-white/20">{'★'.repeat(5 - p.stars)}</span></span></div>
            <div className="mt-1 text-xs text-moon-300">{p.book} · {STAR_LABEL[p.stars]} · {p.rating} · ~{p.seconds}s · {p.kind === 'choice' ? 'decision' : 'on the table'}</div>
            <div className="mt-2 flex flex-wrap gap-1">{p.tags.slice(0, 3).map((t) => <span key={t} className="chip !min-h-0 !px-2 !py-0.5 text-2xs">{t}</span>)}{due.includes(p.id) && <span className="chip-gold !min-h-0 !px-2 !py-0.5 text-2xs">review due</span>}{l && <span className={`chip !min-h-0 !px-2 !py-0.5 text-2xs ${l.grade === 'optimal' ? '!text-emerald-200' : l.grade === 'reasonable' ? '!text-sky-200' : '!text-rose-200'}`}>{GRADE_LABEL[l.grade]}</span>}</div>
          </div>
        </a>); })}</div>
    </div>
  );
}
