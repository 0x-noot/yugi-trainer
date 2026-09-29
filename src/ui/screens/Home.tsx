import { useStore, streakOf, rankOf } from '../store';
import { navigate, href } from '../router';
import { dueReviews, composeSession } from '../../puzzles/engine';
import { learningPath, nextStep } from '../../progression/path';
import { skillName, SKILLS } from '../../progression/skills';
import { CardArt, CardTile } from '../components/CardTile';
import { CURATED } from '../../puzzles/curated';
import { getCard } from '../../cards';
import { deckEntry } from '../../tutorials/cardEntries';
import { Icon, type IconName } from '../components/Icon';
import { ArtTile, Ring, Section, Track } from '../components/ui';
import { extraRoute } from '../routes';
import { activeProfile } from '../profiles';

const STEP_ICON: Record<string, IconName> = { welcome: 'compass', ground: 'book', academy: 'learn', lines: 'refresh', gym: 'target', judge: 'scale', matchups: 'swords', duel: 'trophy', checkride: 'flag' };
const CARD_OF_DAY = ['primite-lordly-lode', 'primite-roar', 'primite-drillbeam', 'odd-eyes-arc-pendulum-dragon', 'dark-magician', 'gil-garth', 'gemini-elf', 'eldlich-the-golden-lord', 'number-41-bagooska-the-terribly-tired-tapir', 'torrential-tribute', 'bottomless-trap-hole', 'storming-mirror-force', 'magic-cylinder', 'ring-of-destruction', 'call-of-the-haunted', 'paleozoic-olenoides', 'book-of-moon', 'infinite-impermanence', 'odd-eyes-absolute-dragon', 'castel-the-skyblaster-musketeer'];

export default function Home() {
  const progress = useStore((s) => s.progress);
  const duel = extraRoute('duel');
  const locals = extraRoute('locals');
  const path = learningPath(progress, { duelAvailable: !!duel });
  const upNext = nextStep(path);
  const due = dueReviews(progress).length;
  const streak = streakOf(progress.activityDays);
  const rank = rankOf(progress.globalRating);
  const today = new Date().toISOString().slice(0, 10);
  const doneToday = progress.activityDays?.includes(today);
  const todaySolved = progress.puzzleHistory.filter((h) => new Date(h.at).toISOString().slice(0, 10) === today).length;
  const dailyGoal = 7;
  const go = (st: { id: string; route: string; params?: Record<string, string> }) => navigate(st.route, st.params);
  const weak = (Object.entries(progress.ratings) as [string, number][]).filter(([k]) => SKILLS.some((s) => s.id === k && s.group === 'puzzle')).sort((a, b) => a[1] - b[1])[0];
  const cod = CARD_OF_DAY[Math.floor(Date.now() / 86400000) % CARD_OF_DAY.length];
  const codEntry = deckEntry(cod);
  const preview = composeSession(progress, '5min').slice(0, 3);
  const name = activeProfile()?.name;
  const hour = new Date().getHours();
  const greet = doneToday ? `Welcome back${name ? `, ${name}` : ', pilot'}.` : hour < 12 ? `Good morning${name ? `, ${name}` : ''}.` : hour < 18 ? `Ready for today's flight${name ? `, ${name}` : ''}?` : `Evening session${name ? `, ${name}` : ''}?`;
  const upIdx = path.findIndex((p) => p.id === upNext.id);

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="panel-strong relative overflow-hidden rise">
        <CardArt cardId="odd-eyes-arc-pendulum-dragon" className="absolute inset-y-0 right-0 h-full w-[70%] sm:w-[58%]" opacity={0.6} fade />
        <div className="hero-scrim absolute inset-0" />
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <div className="eyebrow">Primite Traps flight program · {rank.title}</div>
            <h1 className="mt-2 max-w-xl font-display text-[2rem] leading-[1.1] text-ink-100 sm:text-[2.75rem]">{greet}</h1>
            <p className="mt-3 max-w-lg text-base text-ink-200">Up next: <b className="font-semibold text-ink-100">{upNext.title}</b> — {upNext.desc.toLowerCase().replace(/\.$/, '')}.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <button className="btn-ore" onClick={() => go(upNext)}><Icon name="play" size={15} />Continue: {upNext.title}</button>
              <button className="btn-ghost" onClick={() => navigate('daily', { preset: '5min' })}><Icon name="target" size={16} />Today's drills</button>
            </div>
          </div>
          <div className="flex items-center gap-5 rounded-2xl bg-base-800/75 p-4 shadow-[0_0_0_1px_var(--hairline)] backdrop-blur-md">
            <Ring value={todaySolved / dailyGoal} label={`${todaySolved} of ${dailyGoal} drills today`}>
              <span className="font-num text-2xl text-ink-100">{todaySolved}<span className="text-base font-medium text-ink-400">/{dailyGoal}</span></span>
              <span className="text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-ink-400">today</span>
            </Ring>
            <dl className="space-y-2 text-sm">
              <div className="flex items-center gap-2"><Icon name="flame" size={18} className="text-ore-300" /><dt className="sr-only">Streak</dt><dd><span className="font-num text-lg text-ink-100">{streak}</span> <span className="text-ink-300">day streak</span></dd></div>
              <div className="flex items-center gap-2"><Icon name="trophy" size={18} className="text-arcane-300" /><dt className="sr-only">Rating</dt><dd><span className="font-num text-lg text-ink-100">{progress.globalRating}</span> <span className="text-ink-300">{rank.next ? `· ${rank.next - progress.globalRating} to next rank` : 'rating'}</span></dd></div>
              <div className="flex items-center gap-2 text-ink-300"><Icon name="refresh" size={18} className="text-ink-400" /><dt className="sr-only">Reviews</dt><dd>{due} review{due === 1 ? '' : 's'} due{weak ? ` · focus: ${skillName(weak[0])}` : ''}</dd></div>
            </dl>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Flight plan */}
        <Section eyebrow="Flight plan" title="Zero to locals-ready" action={<a className="inline-flex min-h-[40px] items-center gap-1 text-sm font-medium text-arcane-300 hover:text-arcane-200" href={href('progress')}>Dashboard<Icon name="chevron-right" size={16} /></a>}>
          <ol className="panel relative p-2 sm:p-3" aria-label="Learning path">
            {path.map((st, i) => {
              const current = st.id === upNext.id;
              const disabled = !!st.soon;
              return (
                <li key={st.id} className="relative">
                  {i < path.length - 1 && <span className={`absolute left-[1.9rem] top-12 h-[calc(100%-2.25rem)] w-px ${st.done ? 'bg-emerald-400/50' : 'bg-white/[0.1]'}`} aria-hidden />}
                  <button disabled={disabled} onClick={() => go(st)} aria-current={current ? 'step' : undefined}
                    className={`group relative flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-[background-color,box-shadow] duration-150 ${current ? 'bg-arcane-500/10 shadow-[0_0_0_1px_rgb(var(--arcane-400)/0.55)]' : 'hover:bg-white/[0.05]'} ${st.soon ? 'opacity-75' : ''}`}>
                    <span className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${st.done ? 'bg-emerald-500 text-on-accent' : current ? 'bg-arcane-500 text-on-accent shadow-glow' : 'bg-base-600 text-ink-300'}`}>{st.done ? <Icon name="check" size={17} strokeWidth={2.4} /> : <Icon name={STEP_ICON[st.id] ?? 'star'} size={17} />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2"><span className="font-semibold text-ink-100">{st.title}</span>{current && <span className="chip-arcane chip-sm">Up next</span>}{st.soon && <span className="chip chip-sm">Unavailable</span>}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-ink-300">{st.desc}</span>
                      <span className="mt-2 flex items-center gap-2"><Track value={st.progress} tone={st.done ? 'good' : 'arcane'} className="max-w-[12rem] flex-1" label={`${st.title} progress`} /><span className="text-xs tabular-nums text-ink-400">{st.detail}</span></span>
                    </span>
                    {!disabled && <Icon name="chevron-right" size={18} className={`mt-2 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 ${current ? 'text-arcane-300' : 'text-ink-500'}`} />}
                  </button>
                </li>
              );
            })}
          </ol>
          {upIdx >= 0 && <p className="mt-2 px-1 text-xs text-ink-400">Step {upIdx + 1} of {path.length}. Every step is optional to revisit; "Continue" always opens the first unfinished one.</p>}
        </Section>

        <div className="space-y-6">
          {/* Daily loop */}
          <Section eyebrow="Today's loop" title="Three things, then you're done" action={<span className="chip-ore chip-sm">~10 min</span>}>
            <ol className="space-y-2">
              {[
                { t: 'Daily drills', s: preview.map((p) => p.title).join(' · ') || 'Adaptive set from your ratings', go: () => navigate('daily', { preset: '5min' }), done: todaySolved >= dailyGoal, icon: 'target' as IconName },
                { t: upNext.title, s: `${upNext.desc} ${upNext.detail}`, go: () => go(upNext), done: false, icon: STEP_ICON[upNext.id] ?? 'star' },
                { t: 'One lethal', s: 'Find the kill, or correctly say no.', go: () => { const l = CURATED.filter((p) => p.book === 'Lethal'); if (l.length) navigate('lethal', { id: l[Math.floor(Date.now() / 86400000) % l.length].id }); else navigate('lethal'); }, done: false, icon: 'swords' as IconName },
              ].map((x, i) => (
                <li key={i}><button onClick={x.go} className="tile group flex w-full items-center gap-3 p-3.5 text-left" style={{ ['--i' as string]: i }}>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${x.done ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/[0.06] text-crystal-400'}`}>{x.done ? <Icon name="check" size={18} /> : <Icon name={x.icon} size={18} />}</span>
                  <span className="min-w-0 flex-1"><span className="block font-semibold text-ink-100">{x.t}</span><span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-ink-400">{x.s}</span></span>
                  <Icon name="chevron-right" size={18} className="shrink-0 text-ink-500 transition-transform duration-150 group-hover:translate-x-0.5" />
                </button></li>
              ))}
            </ol>
          </Section>
          {/* The deck, honestly */}
          <Section eyebrow="Your deck">
            <div className="panel p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crystal-500/15 text-crystal-300"><Icon name="deck" size={18} /></span>
                <div className="min-w-0">
                  <div className="font-display text-lg leading-tight text-ink-100">Primite Traps</div>
                  <p className="mt-1 text-sm leading-relaxed text-ink-300">A casual homebrew built from cards you own: Normal Monsters, the Primite engine and a wall of Traps. It is for learning and for fun at locals, not for win rate: it will lose often to the top decks. The goal is clean play and good reads.</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm"><a className="link" href={href('lesson', { id: 'da-meet' })}>Deck Academy</a><a className="link" href={href('deck')}>The list</a></div>
                </div>
              </div>
            </div>
          </Section>
          {/* Card of the day */}
          <Section eyebrow="Card of the day">
            <a href={href('library', { id: cod })} className="tile flex items-center gap-4 p-4">
              <CardTile cardId={cod} size="md" static />
              <span className="min-w-0"><span className="block font-display text-xl leading-tight text-ink-100">{getCard(cod).name}</span><span className="mt-1 line-clamp-3 block text-sm leading-snug text-ink-300">{codEntry?.role ?? 'Read its role, what it wants, and what it combines with.'}</span><span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-arcane-300">Open in the Library<Icon name="chevron-right" size={15} /></span></span>
            </a>
          </Section>
        </div>
      </div>

      {/* Modes */}
      <Section eyebrow="Train" title="Training modes">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ArtTile i={0} title="Gotcha Gym" sub="Respond correctly on their turn: Bottomless, Mirror Force, Drillbeam, the right Ash." onClick={() => navigate('gym')} art="bottomless-trap-hole" ariaLabel="Gotcha Gym" />
          <ArtTile i={1} title="Judge Trainer" sub="Rulings quizzes and &quot;can I respond?&quot; drills." onClick={() => navigate('judge')} art="ring-of-destruction" ariaLabel="Judge Trainer" />
          <ArtTile i={2} title="Matchup Lab" sub="M1–M8: choke points, what to Set, side plans, practice their turn." onClick={() => navigate('matchups')} art="black-luster-soldier-soldier-of-light-and-darkness" ariaLabel="Matchup Lab" />
          <ArtTile i={3} title="Core Lines Lab" sub="Your three core turns with fading assistance." onClick={() => navigate('combo', { line: 'first', level: '1' })} art="number-41-bagooska-the-terribly-tired-tapir" ariaLabel="Core Lines Lab" />
          <ArtTile i={4} title="Opening Hand Lab" sub="Play, Set or hold? Going first and second." onClick={() => navigate('hands')} art="primite-lordly-lode" ariaLabel="Opening Hand Lab" />
          <ArtTile i={5} title="Lethal Lab" sub="Find the kill — or correctly say no." onClick={() => navigate('lethal')} art="magic-cylinder" ariaLabel="Lethal Lab" />
          {duel ? <ArtTile i={6} title={duel.nav?.label ?? 'Duel Mode'} sub={duel.nav?.desc ?? 'Full duels against the meta.'} onClick={() => navigate('duel')} art={duel.nav?.art ?? 'odd-eyes-absolute-dragon'} ariaLabel={duel.nav?.label ?? 'Duel Mode'} />
            : <ArtTile i={6} title="Sandbox" sub="Free tabletop vs. a simple beatdown mirror." onClick={() => navigate('sandbox')} art="odd-eyes-absolute-dragon" ariaLabel="Sandbox" />}
          {locals ? <ArtTile i={7} title={locals.nav?.label ?? 'Locals Simulator'} sub={locals.nav?.desc ?? 'A 5-round locals against the meta.'} onClick={() => navigate('locals')} art={locals.nav?.art ?? 'sp-little-knight'} ariaLabel={locals.nav?.label ?? 'Locals Simulator'} />
            : <ArtTile i={7} title="Academy" sub="Returner Ground School and the Deck Academy." onClick={() => navigate('academy')} art="gemini-elf" ariaLabel="Academy" />}
          <ArtTile i={8} title="Checkride" sub="Rules quiz + 3 gotchas + Bo3 vs M1 → Locals-ready." onClick={() => navigate('checkride')} art="divine-arsenal-aa-zeus-sky-thunder" ariaLabel="Checkride" />
        </div>
      </Section>
    </div>
  );
}
