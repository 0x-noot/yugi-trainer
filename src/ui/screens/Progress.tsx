import { useStore } from '../store';
import { SKILLS } from '../../progression/skills';
import { navigate, href } from '../router';
import { composeSession } from '../../puzzles/engine';
import { putSession } from './PuzzleRunner';
import { getCard } from '../../cards';
import { CURATED } from '../../puzzles/curated';
import { learningPath } from '../../progression/path';
import { questionById, dueJudge } from '../../judge/bank';

const BADGES: Record<string, string> = { wings: 'Wings (orientation complete)', '10-lethals': '10 Lethals Found', 'dominus-apprentice': 'Dominus Apprentice', 'summon-stopper': 'Summon Stopper', 'verdict-bearer': 'Verdict Bearer', 'serpent-tamer': 'Serpent Tamer', 'core-lines': 'Core Lines Mastered', 'judge-apprentice': 'Judge Apprentice', 'locals-ready': 'Locals-ready' };
export default function Progress() {
  const progress = useStore((s) => s.progress);
  const st = progress.stats;
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const misplayed = Object.entries(st.cardMisplays).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const mistakes = Object.values(progress.mistakes).sort((a, b) => b.count - a.count);
  const drill = (tag: string) => { const ps = composeSession(progress, 'custom', { n: 5, tag }); const id = `m${Date.now()}`; putSession(id, ps.map((p) => p.id)); navigate('puzzle', { set: id, i: '0' }); };
  const conceptsDue = [
    ...progress.reviews.filter((r) => r.due <= Date.now()).map((r) => CURATED.find((p) => p.id === r.id)?.title),
    ...dueJudge(progress.judge).map((id) => { const q = questionById(id); return q ? `Ruling: ${q.kind === 'mc' ? q.prompt.slice(0, 80) : q.declared.action.slice(0, 80)}…` : undefined; }),
  ].filter(Boolean);
  const path = learningPath(progress);
  const Stat = (p: { k: string; v: string | number }) => <div className="rounded-2xl bg-white/[0.05] p-4 hairline"><div className="label">{p.k}</div><div className="mt-1 font-display text-2xl tabular-nums text-moon-100">{p.v}</div></div>;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rise"><div><div className="eyebrow">Progress</div><h1 className="font-display text-3xl">Training Dashboard</h1></div><span className="chip-gold text-sm">Global rating {progress.globalRating}</span></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        <Stat k="Hands practiced" v={st.handsPracticed} /><Stat k="Starter recognition" v={`${pct(st.startsCorrect, st.startsTotal)}%`} /><Stat k="Combo success" v={`${pct(st.combosDone, st.combosAttempted)}%`} /><Stat k="Hints used" v={st.hintsUsed} /><Stat k="Interruptions played through" v={`${st.interruptionsPlayedThrough}/${st.interruptionsPlayedThrough + st.interruptionsFailed}`} /><Stat k="Illegal attempts" v={st.illegalAttempts} /><Stat k="Lethal solved" v={st.lethalSolved} /><Stat k="Missed lethal" v={st.lethalMissed} /><Stat k="Puzzles" v={`${st.puzzlesSolved}/${st.puzzlesAttempted}`} /><Stat k="Daily sessions" v={st.dailySessions} /><Stat k="Checkrides" v={progress.checkrides.length} /><Stat k="Badges" v={progress.badges.length} />
      </div>
      <div className="panel p-5"><div className="mb-3 font-display text-lg">Flight plan</div><div className="grid gap-2 sm:grid-cols-3">{path.map((st) => <a key={st.id} href={href(st.route, st.params)} className="rounded-xl bg-white/[0.04] p-3 text-sm hairline hover:bg-white/[0.08]"><div className="flex items-center justify-between"><span className="font-semibold text-moon-100">{st.done ? '✓ ' : ''}{st.title}</span><span className="text-xs tabular-nums text-moon-400">{Math.round(st.progress * 100)}%</span></div><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-luna-500 to-luna-300" style={{ width: `${Math.round(st.progress * 100)}%` }} /></div><div className="mt-1 text-xs text-moon-400">{st.detail}</div></a>)}</div></div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-5"><div className="mb-3 font-display text-lg">Skill ratings</div>{SKILLS.filter((s) => s.group === 'puzzle').map((s) => { const r = progress.ratings[s.id] ?? 1000; return <div key={s.id} className="flex items-center gap-2 py-1 text-sm"><span className="w-56 truncate text-moon-200">{s.name}</span><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-luna-500 to-luna-300 transition-[width] duration-700" style={{ width: `${Math.min(100, Math.max(2, ((r - 500) / 1300) * 100))}%` }} /></div><span className="w-12 text-right tabular-nums text-moon-100">{r}</span></div>; })}</div>
        <div className="panel p-5"><div className="mb-3 font-display text-lg">Competencies</div>{SKILLS.filter((s) => s.group === 'competency').map((s) => { const r = progress.ratings[s.id] ?? 1000; return <div key={s.id} className="flex items-center gap-2 py-1 text-sm"><span className="w-56 truncate text-moon-200">{s.name}</span><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-sky-600 to-sky-300 transition-[width] duration-700" style={{ width: `${Math.min(100, Math.max(2, ((r - 500) / 1300) * 100))}%` }} /></div><span className="w-12 text-right tabular-nums text-moon-100">{r}</span></div>; })}<div className="mt-2 text-xs text-moon-400">Checkrides: {progress.checkrides.length ? progress.checkrides.join(', ') : 'none yet'} · Badges: {progress.badges.map((b) => BADGES[b] ?? b).join(', ') || 'none yet'}</div></div>
        <div className="panel p-5"><div className="mb-3 font-display text-lg">Mistake library</div><p className="mb-2 text-xs text-moon-400">Click a mistake to launch a targeted set.</p>{mistakes.length ? mistakes.map((m) => <button key={m.tag} className="mb-1 flex w-full items-center justify-between rounded-lg border border-white/10 px-3 py-1.5 text-left text-sm hover:bg-white/5" onClick={() => drill(m.tag)}><span>{m.tag.replace(/-/g, ' ')}</span><span className="chip">×{m.count}</span></button>) : <div className="text-sm text-moon-400">No recorded mistakes yet.</div>}</div>
        <div className="panel p-5"><div className="mb-3 font-display text-lg">Cards most often misplayed</div>{misplayed.length ? misplayed.map(([id, n]) => <div key={id} className="flex justify-between text-sm"><a className="text-luna-300" href={href('library', { id })}>{getCard(id).name}</a><span>×{n}</span></div>) : <div className="text-sm text-moon-400">—</div>}<div className="mt-3 font-display">Concepts due for review</div>{conceptsDue.length ? conceptsDue.map((t) => <div key={t} className="text-sm">{t}</div>) : <div className="text-sm text-moon-400">Nothing due.</div>}</div>
      </div>
    </div>
  );
}
