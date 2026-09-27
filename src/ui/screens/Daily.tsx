import { useEffect, useMemo, useState } from 'react';
import { composeSession } from '../../puzzles/engine';
import { useStore } from '../store';
import { navigate, href } from '../router';
import { putSession, getSession } from './PuzzleRunner';
import { puzzleById } from '../../puzzles/curated';
import { skillName } from '../../progression/skills';
import type { Grade } from '../../puzzles/types';
import { play } from '../sound';
import { Icon } from '../components/Icon';
import { EmptyState, PageHeader } from '../components/ui';
import { Stars } from './PuzzleGym';

export default function Daily(props: { preset?: string }) {
  const progress = useStore((s) => s.progress);
  const bump = useStore((s) => s.bumpStat);
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const setId = params.get('set') ?? undefined;
  const preset = props.preset ?? '5min';
  const [custom, setCustom] = useState(5);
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
        <section className="panel-strong pop relative overflow-hidden p-8 text-center">
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-gold-400/15 to-transparent" aria-hidden />
          <div className="relative">
            <div className="eyebrow">Training complete</div>
            <div className="mt-3 font-num text-6xl text-gold-300">{acc}%</div>
            <div className="mt-1 font-display text-lg text-ink-100">accuracy</div>
            <div className="mt-2 text-base text-ink-300"><span className="tabular-nums">{results.length}/{ids.length}</span> puzzles · average <span className="tabular-nums">{avg}s</span></div>
          </div>
        </section>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="panel p-4"><div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-emerald-300"><Icon name="chart" size={14} />Improved</div><div className="mt-2 space-y-1">{improved.length ? improved.map(([k, v]) => <div key={k} className="flex justify-between text-sm"><span className="text-ink-200">{skillName(k)}</span><span className="tabular-nums text-emerald-300">+{v}</span></div>) : <div className="text-sm text-ink-400">No change this time.</div>}</div></div>
          <div className="panel p-4"><div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-rose-300"><Icon name="target" size={14} />Needs work</div><div className="mt-2 space-y-1">{needs.length ? needs.map(([k, v]) => <div key={k} className="flex justify-between text-sm"><span className="text-ink-200">{skillName(k)}</span><span className="tabular-nums text-rose-300">{v}</span></div>) : <div className="text-sm text-ink-400">Nothing slipped.</div>}</div></div>
        </div>
        <div className="panel p-4"><div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-lapis-300"><Icon name="refresh" size={14} />Coming back for review</div><div className="mt-2 space-y-1">{failed.length ? failed.map((t) => <div key={t} className="text-sm text-ink-200">{t}</div>) : <div className="text-sm text-ink-400">Nothing scheduled — clean session.</div>}</div></div>
        <div className="flex flex-wrap gap-2"><button className="btn-gold" onClick={() => navigate('daily', { preset: '5min' })}><Icon name="play" size={15} />Another session</button><a className="btn-ghost" href={href('home')}><Icon name="home" size={16} />Home</a></div>
      </div>
    );
  }
  const startWith = (pr: 'quick3' | '5min' | '10min' | 'custom', n?: number) => { const ps = composeSession(progress, pr, { n }); const id = `d${Date.now()}`; putSession(id, ps.map((p) => p.id)); sessionStorage.removeItem(`dfs-set-${id}-results`); navigate('puzzle', { set: id, i: '0' }); };
  const preview = composeSession(progress, (preset as 'quick3' | '5min' | '10min') || '5min');
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="Daily loop" title="Daily Training" subtitle="2 reviews from previous mistakes · 2 at your level · 1 harder · 1 lethal · 1 Dominus / Solemn / Verdict refresher — adapted to your ratings. Most are real engine positions: you answer on the table." />
      <div className="grid gap-2 sm:grid-cols-4">
        <button className="btn-gold sm:col-span-2" onClick={() => startWith('5min')}><Icon name="play" size={15} />5 minutes <span className="font-normal opacity-80">(~7)</span></button>
        <button className="btn-ghost" onClick={() => startWith('quick3')}>Quick 3</button>
        <button className="btn-ghost" onClick={() => startWith('10min')}>10 min <span className="text-ink-400">(~14)</span></button>
      </div>
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); startWith('custom', Math.max(1, Math.min(30, custom))); }}>
        <label className="text-sm text-ink-300" htmlFor="daily-n">Custom set of</label>
        <input id="daily-n" type="number" min={1} max={30} value={custom} onChange={(e) => setCustom(Number(e.target.value) || 5)} className="input !w-20 !py-2 text-center tabular-nums" />
        <button className="btn-ghost btn-sm" type="submit">Start</button>
      </form>
      <section className="panel p-5">
        <div className="eyebrow">Today's set · preview</div>
        {preview.length ? <ol className="mt-3 space-y-2">{preview.map((p, i) => <li key={p.id} className="flex items-center gap-3 text-sm"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-xs font-semibold tabular-nums text-ink-300">{i + 1}</span><span className="min-w-0 flex-1 truncate text-ink-100">{p.title}</span><span className="hidden text-xs text-ink-400 sm:inline">{p.book}</span><Stars n={p.stars} /></li>)}</ol> : <EmptyState icon="target" title="Nothing to compose yet" body="Solve a few puzzles in the Gym first." className="!shadow-none" />}
      </section>
    </div>
  );
}