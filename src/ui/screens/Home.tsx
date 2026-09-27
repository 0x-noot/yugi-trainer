import { useStore, streakOf, rankOf } from '../store';
import { navigate, href } from '../router';
import { dueReviews, composeSession } from '../../puzzles/engine';
import { learningPath, nextStep } from '../../progression/path';
import { skillName, SKILLS } from '../../progression/skills';
import { CardArt, CardTile } from '../components/CardTile';
import { CURATED } from '../../puzzles/curated';

const STEP_ART: Record<string, string> = { welcome: 'the-man-with-the-mark', ground: 'solemn-warning', academy: 'treasures-of-the-kings', lines: 'apophis-the-serpent', gym: 'dominus-purge', judge: 'verdict-of-anubis', matchups: 'black-luster-soldier-soldier-of-light-and-darkness', duel: 'divine-serpent-apophis', checkride: 'divine-serpent-apophis' };
const CARD_OF_DAY = ['treasures-of-the-kings', 'apophis-the-serpent', 'the-man-with-the-mark', 'divine-serpent-apophis', 'verdict-of-anubis', 'dominus-purge', 'dominus-impulse', 'solemn-warning', 'primite-drillbeam', 'primite-lordly-lode', 'primite-dragon-ether-beryl', 'apophis-the-swamp-deity', 'songs-of-the-dominators', 'inspector-boarder', 'infinite-impermanence'];

export default function Home() {
  const progress = useStore((s) => s.progress);
  const path = learningPath(progress);
  const upNext = nextStep(path);
  const due = dueReviews(progress).length;
  const streak = streakOf(progress.activityDays);
  const rank = rankOf(progress.globalRating);
  const today = new Date().toISOString().slice(0, 10);
  const doneToday = progress.activityDays?.includes(today);
  const todaySolved = progress.puzzleHistory.filter((h) => new Date(h.at).toISOString().slice(0, 10) === today).length;
  const dailyGoal = 7;
  const ringPct = Math.min(1, todaySolved / dailyGoal);
  const cont = { title: upNext.title, sub: `${upNext.desc} · ${upNext.detail}`, go: () => navigate(upNext.route, upNext.params), art: STEP_ART[upNext.id] ?? 'the-man-with-the-mark' };
  const weak = (Object.entries(progress.ratings) as [string, number][]).filter(([k]) => SKILLS.some((s) => s.id === k && s.group === 'puzzle')).sort((a, b) => a[1] - b[1])[0];
  const cod = CARD_OF_DAY[Math.floor(Date.now() / 86400000) % CARD_OF_DAY.length];
  const preview = composeSession(progress, '5min').slice(0, 3);
  const r = 34, c = 2 * Math.PI * r;

  const Tile = (p: { title: string; sub?: string; onClick: () => void; art: string; i: number; tall?: boolean }) => (
    <button onClick={p.onClick} className={`panel group relative overflow-hidden p-5 text-left transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-glow active:scale-[0.98] rise ${p.tall ? 'min-h-[11rem]' : 'min-h-[8.5rem]'}`} style={{ ['--i' as string]: p.i }}>
      <CardArt cardId={p.art} className="absolute inset-y-0 right-0 h-full w-3/5 transition-transform duration-500 group-hover:scale-105" opacity={0.42} />
      <div className="absolute inset-0 bg-gradient-to-r from-night-800 via-night-800/85 to-transparent" />
      <div className="relative">
        <div className="font-display text-xl text-moon-100">{p.title}</div>
        {p.sub && <div className="mt-1 max-w-[60%] text-sm leading-snug text-moon-200">{p.sub}</div>}
      </div>
    </button>
  );
  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="panel-strong relative overflow-hidden rise">
        <CardArt cardId="divine-serpent-apophis" className="absolute inset-y-0 right-0 h-full w-[62%]" opacity={0.55} fade />
        <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/80 to-transparent" />
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto]">
          <div>
            <div className="eyebrow">Odion flight program · {rank.title}</div>
            <h1 className="mt-2 font-display text-3xl leading-tight text-moon-100 sm:text-4xl">{doneToday ? 'Welcome back, pilot.' : 'Ready for today\'s flight?'}</h1>
            <p className="mt-2 max-w-xl text-base text-moon-200">A deterministic simulator that teaches WHY every action works, then fades the assistance until you can run the deck with real cards.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button className="btn-gold" onClick={() => navigate('daily', { preset: '5min' })}>▶ Start today's drills</button>
              <button className="btn-ghost" onClick={cont.go}>Continue: {cont.title}</button>
            </div>
          </div>
          <div className="flex items-center gap-5 self-center">
            <div className="relative h-24 w-24">
              <svg viewBox="0 0 80 80" className="ring-progress h-24 w-24"><circle cx="40" cy="40" r={r} stroke="rgba(255,255,255,0.1)" strokeWidth="6" fill="none" /><circle cx="40" cy="40" r={r} stroke="#eec257" strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - ringPct)} style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.2,0,0,1)' }} /></svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-xl tabular-nums">{todaySolved}<span className="text-moon-400">/{dailyGoal}</span></span><span className="text-2xs uppercase tracking-widest text-moon-400">today</span></div>
            </div>
            <div className="space-y-1 text-sm">
              <div><span className="font-display text-2xl tabular-nums text-gold-300">{streak}</span> <span className="text-moon-300">day streak</span></div>
              <div><span className="font-display text-2xl tabular-nums text-luna-200">{progress.globalRating}</span> <span className="text-moon-300">rating{rank.next ? ` · ${rank.next - progress.globalRating} to next rank` : ''}</span></div>
              <div className="text-moon-300">{due} review{due === 1 ? '' : 's'} due{weak ? ` · focus: ${skillName(weak[0])}` : ''}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Daily loop */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="panel rise p-5 lg:col-span-2" style={{ ['--i' as string]: 1 }}>
          <div className="flex items-center justify-between"><div><div className="eyebrow">Today's loop</div><h2 className="font-display text-xl">Three things, then you're done</h2></div><span className="chip-gold">~10 min</span></div>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { n: 1, t: 'Daily drills', s: `${preview.map((p) => p.title).join(' · ')}…`, go: () => navigate('daily', { preset: '5min' }), done: todaySolved >= dailyGoal },
              { n: 2, t: cont.title, s: cont.sub, go: cont.go, done: false },
              { n: 3, t: 'One lethal', s: 'Find the kill, or correctly say no.', go: () => { const l = CURATED.filter((p) => p.book === 'Lethal'); if (l.length) navigate('lethal', { id: l[Math.floor(Date.now() / 86400000) % l.length].id }); else navigate('gym'); }, done: false },
            ].map((x) => (
              <li key={x.n}><button onClick={x.go} className="flex h-full w-full items-start gap-3 rounded-2xl bg-white/[0.05] p-3 text-left transition-colors hover:bg-white/[0.09] hairline active:scale-[0.98]"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm ${x.done ? 'bg-emerald-500/30 text-emerald-100' : 'bg-luna-500/30 text-luna-100'}`}>{x.done ? '✓' : x.n}</span><span><span className="block font-semibold text-moon-100">{x.t}</span><span className="mt-0.5 block text-xs leading-snug text-moon-300">{x.s}</span></span></button></li>
            ))}
          </ol>
        </div>
        <button onClick={() => navigate('library', { id: cod })} className="panel rise flex items-center gap-4 p-5 text-left transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-glow active:scale-[0.98]" style={{ ['--i' as string]: 2 }}>
          <CardTile cardId={cod} size="lg" static />
          <div><div className="eyebrow">Card of the day</div><div className="mt-1 font-display text-lg leading-tight">{cod.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()).replace('Brotherhood Of The Fire Fist ', '')}</div><div className="mt-1 text-sm text-moon-300">Read its role, what it wants, and what it combines with.</div></div>
        </button>
      </section>

      {/* Flight plan */}
      <section className="panel rise p-5" style={{ ['--i' as string]: 3 }}>
        <div className="mb-3 flex items-baseline justify-between"><div><div className="eyebrow">Flight plan</div><h2 className="font-display text-xl">Zero to locals-ready</h2></div><a className="text-sm text-luna-200" href={href('progress')}>Dashboard →</a></div>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {path.map((st, i) => (
            <li key={st.id}>
              <button disabled={st.soon && st.id !== 'duel'} onClick={() => navigate(st.route, st.params)} className={`flex h-full w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors active:scale-[0.98] ${st.id === upNext.id ? 'bg-luna-500/15 ring-1 ring-luna-400/60' : 'bg-white/[0.05] hairline hover:bg-white/[0.09]'} ${st.soon ? 'opacity-70' : ''}`}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm ${st.done ? 'bg-emerald-500/30 text-emerald-100' : st.soon ? 'bg-white/10 text-moon-400' : 'bg-luna-500/30 text-luna-100'}`}>{st.done ? '✓' : i + 1}</span>
                <span className="min-w-0 flex-1"><span className="block font-semibold text-moon-100">{st.title}{st.soon ? ' · soon' : ''}</span><span className="block text-xs leading-snug text-moon-300">{st.desc}</span><span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-gradient-to-r from-luna-500 to-luna-300" style={{ width: `${Math.round(st.progress * 100)}%` }} /></span><span className="mt-0.5 block text-2xs text-moon-400">{st.detail}</span></span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      {/* Modes */}
      <section>
        <div className="mb-3 flex items-baseline justify-between"><h2 className="font-display text-xl">Training modes</h2></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Tile i={4} title="Gotcha Gym" sub="Respond correctly on their turn: Purge, Warning, Verdict, Drillbeam." onClick={() => navigate('gym')} art="dominus-purge" />
          <Tile i={5} title="Judge Trainer" sub="Rulings quizzes and &quot;can I respond?&quot; drills." onClick={() => navigate('judge')} art="verdict-of-anubis" />
          <Tile i={6} title="Matchup Lab" sub="M1–M8: choke points, what to Set, side plans, practice their turn." onClick={() => navigate('matchups')} art="black-luster-soldier-soldier-of-light-and-darkness" />
          <Tile i={7} title="Core Lines Lab" sub="Your three core turns with fading assistance." onClick={() => navigate('combo', { line: 'first', level: '1' })} art="apophis-the-serpent" />
          <Tile i={8} title="Opening Hand Lab" sub="Play, Set or hold? Going first and second." onClick={() => navigate('hands')} art="treasures-of-the-kings" />
          <Tile i={9} title="Academy" sub="Returner Ground School and Odion Academy." onClick={() => navigate('academy')} art="the-man-with-the-mark" />
          <Tile i={10} title="Lethal Lab" sub="Find the kill." onClick={() => navigate('lethal')} art="divine-serpent-apophis" />
          <Tile i={11} title="Sandbox" sub="Free tabletop vs. a passive opponent. Full duels arrive in Stage 3." onClick={() => navigate('sandbox')} art="apophis-the-swamp-deity" />
          <Tile i={12} title="Checkride" sub="Rules quiz + 3 gotchas + Bo3 vs M1 → Locals-ready." onClick={() => navigate('checkride')} art="divine-serpent-apophis" />
        </div>
      </section>
    </div>
  );
}
