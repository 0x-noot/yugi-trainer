import { useEffect, useMemo } from 'react';
import { composeSession } from '../../puzzles/engine';
import { useStore } from '../store';
import { navigate, href } from '../router';
import { putSession, getSession } from './PuzzleRunner';
import { puzzleById } from '../../puzzles/curated';
import { skillName } from '../../progression/skills';
import type { Grade } from '../../puzzles/types';
import { play } from '../sound';

export default function Daily(props: { preset?: string }) {
  const progress = useStore((s) => s.progress);
  const bump = useStore((s) => s.bumpStat);
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const setId = params.get('set') ?? undefined;
  const preset = props.preset ?? '5min';
  const results = useMemo(() => { if (!setId) return []; try { return JSON.parse(sessionStorage.getItem(`dfs-set-${setId}-results`) ?? '[]') as { id: string; grade: Grade; ms: number; delta: Record<string, number> }[]; } catch { return []; } }, [setId]);
  useEffect(() => { if (preset === 'summary' && results.length) { bump('dailySessions'); play('complete'); } /* eslint-disable-next-line */ }, [preset]);
  if (preset === 'summary' && setId) {
    const ids = getSession(setId);
    const acc = results.length ? Math.round((results.filter((r) => r.grade === 'optimal' || r.grade === 'reasonable').length / results.length) * 100) : 0;
    const avg = results.length ? Math.round(results.reduce((a, r) => a + r.ms, 0) / results.length / 1000) : 0;
    const agg: Record<string, number> = {};
    for (const r of results) for (const [k, v] of Object.entries(r.delta)) if (k !== 'global') agg[k] = (agg[k] ?? 0) + v;
    const improved = Object.entries(agg).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const needs = Object.entries(agg).filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]).slice(0, 3);
    const failed = results.filter((r) => r.grade !== 'optimal' && r.grade !== 'reasonable').map((r) => puzzleById(r.id)?.title).filter(Boolean);
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div className="panel-strong pop p-8 text-center"><div className="eyebrow">Training complete</div><div className="mt-2 font-display text-5xl text-gold-300">{acc}%</div><div className="font-display text-lg">accuracy</div><div className="mt-1 text-base text-moon-300">Average time {avg}s · {results.length}/{ids.length} puzzles</div></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="panel p-4"><div className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">Improved</div>{improved.length ? improved.map(([k, v]) => <div key={k} className="text-sm">{skillName(k)} <span className="text-emerald-300">+{v}</span></div>) : <div className="text-sm text-moon-400">—</div>}</div>
          <div className="panel p-4"><div className="text-[10px] font-bold uppercase tracking-widest text-rose-300">Needs work</div>{needs.length ? needs.map(([k, v]) => <div key={k} className="text-sm">{skillName(k)} <span className="text-rose-300">{v}</span></div>) : <div className="text-sm text-moon-400">—</div>}</div>
        </div>
        <div className="panel p-4"><div className="text-[10px] font-bold uppercase tracking-widest text-luna-300">Tomorrow's review</div>{failed.length ? failed.map((t) => <div key={t} className="text-sm">{t}</div>) : <div className="text-sm text-moon-400">Nothing scheduled — clean session.</div>}</div>
        <div className="flex gap-2"><button className="btn-primary" onClick={() => navigate('daily', { preset: '5min' })}>Another session</button><a className="btn-ghost" href={href('home')}>Home</a></div>
      </div>
    );
  }
  const startWith = (pr: 'quick3' | '5min' | '10min' | 'custom', n?: number) => { const ps = composeSession(progress, pr, { n }); const id = `d${Date.now()}`; putSession(id, ps.map((p) => p.id)); sessionStorage.removeItem(`dfs-set-${id}-results`); navigate('puzzle', { set: id, i: '0' }); };
  const preview = composeSession(progress, (preset as 'quick3' | '5min' | '10min') || '5min');
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="eyebrow">Daily loop</div><h1 className="font-display text-3xl">Daily Training</h1>
      <p className="text-base text-moon-200">2 reviews from previous mistakes · 2 at your level · 1 harder · 1 lethal · 1 Dominus / Solemn / Verdict refresher — adapted to your ratings. Most are real engine positions: you answer on the table.</p>
      <div className="flex flex-wrap gap-2"><button className="btn-ghost" onClick={() => startWith('quick3')}>Quick 3</button><button className="btn-primary" onClick={() => startWith('5min')}>5 Minutes (~7)</button><button className="btn-ghost" onClick={() => startWith('10min')}>10 Minutes (~14)</button><button className="btn-ghost" onClick={() => { const n = Number(prompt('How many puzzles?', '5') ?? 5); startWith('custom', n); }}>Custom</button></div>
      <div className="panel p-4"><div className="text-[10px] font-bold uppercase tracking-widest text-luna-300">Today's set (preview)</div><ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">{preview.map((p) => <li key={p.id}>{p.title} <span className="text-xs text-moon-400">· {p.book} · {'★'.repeat(p.stars)}</span></li>)}</ol></div>
    </div>
  );
}
