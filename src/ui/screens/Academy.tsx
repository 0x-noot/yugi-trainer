import { useStore } from '../store';
import { TRACKS, lessonsOf, lessonStatus, trackProgress } from '../../tutorials/lessons';
import { CORE_LINES, LEVELS } from '../../tutorials/coreLines';
import { href } from '../router';
import { CardArt } from '../components/CardTile';

const TRACK_ART: Record<string, string> = { ground: 'solemn-warning', academy: 'treasures-of-the-kings' };

/** The learning path: Returner Ground School → Odion Academy → Core Lines Lab (+ Hand Lab). */
export default function Academy() {
  const progress = useStore((s) => s.progress);
  const lines = progress.curriculum.coreLines;
  return (
    <div className="space-y-6">
      <div className="rise"><div className="eyebrow">Academy</div><h1 className="font-display text-3xl">From returner to Odion pilot</h1><p className="mt-1 text-base text-moon-200">Ground School teaches what changed since ~2006; the Academy teaches your deck; the Core Lines Lab drills your turns until they are automatic. Every exercise runs on the real rules engine.</p><div className="mt-3 flex flex-wrap gap-2"><a className="btn-ghost" href="#/welcome?force=1">Orientation</a><a className="btn-ghost" href="#/glossary">Glossary</a><a className="btn-ghost" href={href('library')}>Card Library</a></div></div>
      {TRACKS.map((t, k) => {
        const tp = trackProgress(progress, t.id);
        return (
          <section key={t.id} className="panel relative overflow-hidden p-5 rise" style={{ ['--i' as string]: k + 1 }}>
            <CardArt cardId={TRACK_ART[t.id]} className="absolute inset-y-0 right-0 h-full w-1/3" opacity={0.25} fade />
            <div className="absolute inset-0 bg-gradient-to-r from-night-800 via-night-800/90 to-night-800/40" />
            <div className="relative mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-display text-xl">{k + 1}. {t.title}</h2><span className="chip">{tp.done}/{tp.total} done</span></div>
            <p className="relative mb-3 text-sm text-moon-300">{t.blurb}</p>
            <div className="relative grid gap-2 sm:grid-cols-2">
              {lessonsOf(t.id).map((l) => { const st = lessonStatus(progress, l); return (
                <a key={l.id} href={href('lesson', { id: l.id })} className={`flex items-start gap-3 rounded-xl bg-white/[0.04] p-3 transition-colors hover:bg-white/[0.09] ${st.complete ? 'ring-1 ring-emerald-400/40' : 'hairline'}`}>
                  <span className={`mt-0.5 h-6 w-6 shrink-0 rounded-full border text-center text-xs leading-6 ${st.complete ? 'border-emerald-400 bg-emerald-400/20 text-emerald-200' : 'border-white/20 text-moon-400'}`}>{st.complete ? '✓' : l.order}</span>
                  <span className="min-w-0"><span className="block font-semibold">{l.title}</span><span className="block text-sm text-moon-300">{l.summary}</span><span className="block text-xs text-moon-400">~{l.minutes} min · checks {st.checksDone}/{st.checks}{st.tables ? ` · table ${st.tablesDone}/${st.tables}` : ''}</span></span>
                </a>); })}
            </div>
          </section>
        );
      })}
      <section className="panel relative overflow-hidden p-5 rise" style={{ ['--i' as string]: 3 }}>
        <CardArt cardId="apophis-the-serpent" className="absolute inset-y-0 right-0 h-full w-1/3" opacity={0.25} fade />
        <div className="absolute inset-0 bg-gradient-to-r from-night-800 via-night-800/90 to-night-800/40" />
        <div className="relative mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-display text-xl">3. Core Lines Lab</h2><span className="chip">{lines.length}/{CORE_LINES.length * 4} levels</span></div>
        <p className="relative mb-3 text-sm text-moon-300">Your three core turns as guided sequences. Assistance fades over four levels; level 4 is the checkride for that line.</p>
        <div className="relative grid gap-2 sm:grid-cols-3">
          {CORE_LINES.map((line) => (
            <div key={line.id} className="rounded-xl bg-white/[0.04] p-3 hairline">
              <div className="font-semibold">{line.title}</div><div className="text-xs text-moon-400">{line.when}</div>
              <div className="mt-2 flex flex-wrap gap-1">{LEVELS.map((lv) => <a key={lv.n} title={lv.title} href={href('combo', { line: line.id, level: String(lv.n) })} className={`flex h-8 min-w-[2rem] items-center justify-center rounded-lg px-2 text-xs font-semibold ${lines.includes(`${line.id}:${lv.n}`) ? 'bg-emerald-500/25 text-emerald-100' : 'bg-white/[0.06] text-moon-200 hover:bg-white/10'}`}>{lines.includes(`${line.id}:${lv.n}`) ? '✓' : lv.n}</a>)}</div>
            </div>
          ))}
        </div>
        <div className="relative mt-3 text-sm"><a className="text-luna-300 underline" href={href('hands')}>Opening Hand Lab</a> <span className="text-moon-400">— random hands: what to play, Set or hold, going first or second.</span></div>
      </section>
      <section className="panel p-4">
        <h2 className="font-display text-xl">Then</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[['Gotcha Gym', 'gym', 'Respond correctly on their turn.'], ['Judge Trainer', 'judge', 'Rulings and "can I respond?".'], ['Matchup Lab', 'matchups', 'The eight decks at your locals.'], ['Checkride', 'checkride', 'The final exam: Locals-ready.']].map(([t, p, d]) => <a key={p} href={href(p)} className="rounded-xl bg-white/[0.04] p-3 text-sm hairline hover:bg-white/[0.09]"><span className="block font-semibold text-moon-100">{t}</span><span className="text-moon-400">{d}</span></a>)}
        </div>
      </section>
    </div>
  );
}
