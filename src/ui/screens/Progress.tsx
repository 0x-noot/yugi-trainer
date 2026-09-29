import { useStore, rankOf } from '../store';
import { SKILLS } from '../../progression/skills';
import { navigate, href } from '../router';
import { composeSession } from '../../puzzles/engine';
import { putSession } from './PuzzleRunner';
import { getCard, hasCard } from '../../cards';
import { CURATED } from '../../puzzles/curated';
import { learningPath } from '../../progression/path';
import { questionById, dueJudge } from '../../judge/bank';
import { Icon, type IconName } from '../components/Icon';
import { EmptyState, PageHeader, Section, Stat, Track } from '../components/ui';
import { extraRoute } from '../routes';

const BADGES: { id: string; name: string; desc: string; icon: IconName }[] = [
  { id: 'wings', name: 'Wings', desc: 'Orientation complete', icon: 'sparkle' },
  { id: 'hand-trapper', name: 'Right Hand, Right Time', desc: 'Optimal on a Hand Traps puzzle', icon: 'hand' },
  { id: 'trapdoor', name: 'Trapdoor', desc: 'Optimal on a Summon Traps puzzle (Torrential, Bottomless)', icon: 'ban' },
  { id: 'mirror-keeper', name: 'Mirror Keeper', desc: 'Optimal on an Attack Traps puzzle (Mirror Force, Cylinder)', icon: 'zap' },
  { id: 'tired-tapir', name: 'Tired Tapir', desc: 'Optimal on a Bagooska Lock puzzle', icon: 'lock' },
  { id: 'closer', name: 'Closer', desc: 'Optimal on a Lethal puzzle', icon: 'flag' },
  { id: '10-lethals', name: '10 Lethals Found', desc: 'Ten lethal puzzles solved', icon: 'swords' },
  { id: 'core-lines', name: 'Core Lines Mastered', desc: 'All three lines at level 4', icon: 'refresh' },
  { id: 'judge-apprentice', name: 'Judge Apprentice', desc: '50 answers at 80%+', icon: 'book' },
  { id: 'locals-ready', name: 'Locals-ready', desc: 'The Checkride, passed', icon: 'trophy' },
];
const ratingPct = (r: number) => Math.min(1, Math.max(0.02, (r - 500) / 1300));

export default function Progress() {
  const progress = useStore((s) => s.progress);
  const st = progress.stats;
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const misplayed = Object.entries(st.cardMisplays).filter(([id]) => hasCard(id)).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const mistakes = Object.values(progress.mistakes).sort((a, b) => b.count - a.count);
  const drill = (tag: string) => { const ps = composeSession(progress, 'custom', { n: 5, tag }); const id = `m${Date.now()}`; putSession(id, ps.map((p) => p.id)); navigate('puzzle', { set: id, i: '0' }); };
  const conceptsDue = [
    ...progress.reviews.filter((r) => r.due <= Date.now()).map((r) => CURATED.find((p) => p.id === r.id)?.title),
    ...dueJudge(progress.judge).map((id) => { const q = questionById(id); return q ? `Ruling: ${q.kind === 'mc' ? q.prompt.slice(0, 80) : q.declared.action.slice(0, 80)}…` : undefined; }),
  ].filter(Boolean) as string[];
  const path = learningPath(progress, { duelAvailable: !!extraRoute('duel') });
  const rank = rankOf(progress.globalRating);
  const rating = (id: string) => progress.ratings[id] ?? 1000;
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Progress" title="Training dashboard" actions={<span className="chip-ore"><Icon name="trophy" size={14} />{rank.title} · <span className="tabular-nums">{progress.globalRating}</span></span>} />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Puzzles solved" value={`${st.puzzlesSolved}/${st.puzzlesAttempted}`} tone="ore" />
        <Stat label="Hands practiced" value={st.handsPracticed} />
        <Stat label="Starter recognition" value={`${pct(st.startsCorrect, st.startsTotal)}%`} />
        <Stat label="Combo success" value={`${pct(st.combosDone, st.combosAttempted)}%`} />
        <Stat label="Interruptions played through" value={`${st.interruptionsPlayedThrough}/${st.interruptionsPlayedThrough + st.interruptionsFailed}`} />
        <Stat label="Lethal found" value={`${st.lethalSolved}`} hint={`${st.lethalMissed} missed`} />
        <Stat label="Hints used" value={st.hintsUsed} />
        <Stat label="Illegal attempts" value={st.illegalAttempts} tone={st.illegalAttempts ? 'bad' : undefined} />
        <Stat label="Daily sessions" value={st.dailySessions} />
        <Stat label="Checkrides" value={progress.checkrides.length} />
        <Stat label="Badges" value={`${BADGES.filter((b) => progress.badges.includes(b.id)).length}/${BADGES.length}`} tone="arcane" />
        <Stat label="Active days" value={progress.activityDays?.length ?? 0} />
      </div>

      <Section eyebrow="Badges" title="Wings and medals">
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
          {BADGES.map((b) => { const on = progress.badges.includes(b.id) || (b.id === 'locals-ready' && progress.checkrides.includes('locals-ready')); return (
            <div key={b.id} className={`flex flex-col items-center gap-2 rounded-2xl p-3 text-center ${on ? 'bg-ore-400/10 shadow-[0_0_0_1px_rgb(var(--ore-400)/0.45)]' : 'bg-white/[0.03] shadow-[0_0_0_1px_var(--hairline)]'}`} title={b.desc}>
              <span className={`flex h-11 w-11 items-center justify-center rounded-full ${on ? 'bg-gradient-to-b from-ore-300 to-ore-500 text-[#2a1e06] shadow-ore' : 'bg-white/[0.06] text-ink-500'}`}><Icon name={on ? b.icon : 'lock'} size={20} /></span>
              <span className={`text-xs font-semibold leading-tight ${on ? 'text-ink-100' : 'text-ink-400'}`}>{b.name}</span>
            </div>); })}
        </div>
      </Section>

      <Section eyebrow="Flight plan" title="Where you are">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{path.map((p) => <a key={p.id} href={href(p.route, p.params)} className="tile p-4"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 font-semibold text-ink-100">{p.done && <Icon name="check" size={16} className="text-emerald-300" />}{p.title}</span><span className="text-xs tabular-nums text-ink-400">{Math.round(p.progress * 100)}%</span></div><Track value={p.progress} tone={p.done ? 'good' : 'arcane'} className="mt-2" label={`${p.title} progress`} /><div className="mt-1.5 text-xs text-ink-400">{p.detail}</div></a>)}</div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section eyebrow="Puzzle skills" title="Ratings">
          <div className="panel space-y-3 p-5">{SKILLS.filter((s) => s.group === 'puzzle').map((s) => <div key={s.id}><div className="flex items-baseline justify-between gap-2 text-sm"><span className="truncate text-ink-200">{s.name}</span><span className="font-num text-ink-100">{rating(s.id)}</span></div><Track value={ratingPct(rating(s.id))} className="mt-1" label={`${s.name} rating`} /></div>)}</div>
        </Section>
        <Section eyebrow="Competencies" title="Beyond puzzles">
          <div className="panel space-y-3 p-5">{SKILLS.filter((s) => s.group === 'competency').map((s) => <div key={s.id}><div className="flex items-baseline justify-between gap-2 text-sm"><span className="truncate text-ink-200">{s.name}</span><span className="font-num text-ink-100">{rating(s.id)}</span></div><Track value={ratingPct(rating(s.id))} tone="sky" className="mt-1" label={`${s.name} rating`} /></div>)}</div>
        </Section>
        <Section eyebrow="Mistake library" title="Drill what went wrong">
          {mistakes.length ? <div className="panel p-2">{mistakes.map((m) => <button key={m.tag} className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-white/[0.05]" onClick={() => drill(m.tag)}><span className="flex items-center gap-2 capitalize text-ink-100"><Icon name="target" size={15} className="text-rose-300" />{m.tag.replace(/^gotcha-/, '').replace(/-/g, ' ')}</span><span className="flex items-center gap-2"><span className="chip chip-sm tabular-nums">×{m.count}</span><Icon name="chevron-right" size={15} className="text-ink-500" /></span></button>)}</div> : <EmptyState icon="sparkle" title="No recorded mistakes yet" body="Missed puzzles land here; tap one to launch a targeted set." />}
        </Section>
        <Section eyebrow="Review" title="Cards and concepts">
          <div className="panel p-5">
            <div className="label">Most often misplayed</div>
            {misplayed.length ? <ul className="mt-2 space-y-1">{misplayed.map(([id, n]) => <li key={id} className="flex items-center justify-between text-sm"><a className="link" href={href('library', { id })}>{getCard(id).name}</a><span className="tabular-nums text-ink-400">×{n}</span></li>)}</ul> : <div className="mt-2 text-sm text-ink-400">Nothing yet.</div>}
            <div className="label mt-5">Due for review</div>
            {conceptsDue.length ? <ul className="mt-2 space-y-1.5">{conceptsDue.map((t) => <li key={t} className="flex gap-2 text-sm leading-snug text-ink-200"><Icon name="refresh" size={14} className="mt-0.5 shrink-0 text-ink-400" />{t}</li>)}</ul> : <div className="mt-2 text-sm text-ink-400">Nothing due.</div>}
          </div>
        </Section>
      </div>
    </div>
  );
}
