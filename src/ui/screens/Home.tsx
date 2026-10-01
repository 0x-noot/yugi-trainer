import { useStore } from '../store';
import { navigate, href } from '../router';
import { CardArt } from '../components/CardTile';
import { Icon, type IconName } from '../components/Icon';
import { Section, Track } from '../components/ui';
import { collectionTotals } from '../../cards/collectionProfiles';
import { activeProfile } from '../profiles';

const routes: { title: string; subtitle: string; icon: IconName; art: string; go: () => void; badge: string }[] = [
  { title: 'Start here', subtitle: 'A two-minute guided action on the real table. No setup, no memorization.', icon: 'play', art: 'the-man-with-the-mark', go: () => navigate('quickstart'), badge: '2 min' },
  { title: 'Practice a hand', subtitle: 'Decide what to play, Set or hold—then play the hand out.', icon: 'hand', art: 'treasures-of-the-kings', go: () => navigate('hands'), badge: '5–8 min' },
  { title: 'Stop their turn', subtitle: 'Choose the commitment point against Kewl Tune, LADR or Elfnote.', icon: 'shield', art: 'dominus-purge', go: () => navigate('matchups'), badge: '5 min' },
];

export default function Home() {
  const progress = useStore((s) => s.progress);
  const totals = collectionTotals();
  const complete = progress.curriculum.coreLines.length;
  const name = activeProfile()?.name;
  const firstDone = progress.lessonsDone.includes('quickstart');
  return (
    <div className="space-y-8">
      <section className="temple-hero relative isolate overflow-hidden rounded-[2rem] p-6 sm:p-9 lg:min-h-[29rem] lg:p-12">
        <CardArt cardId="divine-serpent-apophis" className="absolute inset-y-0 right-[-8%] h-full w-[76%] sm:w-[62%]" opacity={0.78} fade />
        <div className="hero-scrim absolute inset-0 !bg-[linear-gradient(90deg,rgb(var(--base-900))_0%,rgb(var(--base-900)/.96)_43%,rgb(var(--base-900)/.22)_100%)]" />
        <div className="hero-glyph absolute inset-0" aria-hidden />
        <div className="relative z-10 flex min-h-[23rem] max-w-2xl flex-col justify-center">
          <div className="flex flex-wrap items-center gap-2"><span className="status-live"><span />Engine online</span><span className="chip-gold chip-sm">Target practice list</span></div>
          <p className="mt-5 font-display text-sm uppercase tracking-[0.3em] text-gold-300">Primite Odion · Attrition protocol</p>
          <h1 className="mt-3 text-balance font-display text-[2.55rem] leading-[0.98] text-ink-100 sm:text-6xl lg:text-7xl">Make every answer cost them.</h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-200 sm:text-lg">{name ? `${name}, this` : 'This'} is your trap-deck training room: short guided lines, real response windows, and the three matchups you care about. Learn the decisions—not a script.</p>
          <div className="mt-7 flex flex-wrap gap-2"><button className="btn-gold btn-hero" onClick={() => navigate(firstDone ? 'combo' : 'quickstart', firstDone ? { line: 'first', level: '1' } : undefined)}><Icon name="play" size={17} />{firstDone ? 'Continue training' : 'Begin first flight'}</button><button className="btn-glass btn-hero" onClick={() => navigate('duel')}><Icon name="swords" size={17} />Practice duel</button></div>
          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-400"><span className="inline-flex items-center gap-1.5"><Icon name="check" size={13} className="text-emerald-300" />Only legal actions shown</span><span className="inline-flex items-center gap-1.5"><Icon name="undo" size={13} className="text-lapis-300" />Undo in practice</span><span className="inline-flex items-center gap-1.5"><Icon name="book" size={13} className="text-gold-300" />Every prompt explained</span></div>
        </div>
      </section>

      <section className="blue-eyes-launch relative isolate overflow-hidden rounded-3xl p-5 sm:p-7">
        <img src="/art/89631139.jpg" alt="" className="absolute inset-y-0 right-0 h-full w-[58%] object-cover opacity-70 [mask-image:linear-gradient(90deg,transparent,#000_55%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(100deg,#07152d_25%,rgb(7_21_45/.94)_58%,rgb(7_21_45/.28))]" />
        <div className="relative z-10 max-w-2xl"><div className="flex flex-wrap gap-2"><span className="chip-sky chip-sm">Tonight</span><span className="chip chip-sm">Physical deck built</span></div><h2 className="mt-3 font-display text-2xl text-white sm:text-3xl">Blue-Eyes practice room</h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-sky-100/70 sm:text-base">Put your phone beside the mat. See the exact card, hear one instruction, perform it, then continue.</p><button className="btn-blue mt-5" onClick={() => navigate('blue-eyes')}><Icon name="sparkle" size={17} />Train the deck you built</button></div>
      </section>

      <section aria-labelledby="choose-session"><div className="flex items-end justify-between gap-3"><div><div className="eyebrow">Choose a session</div><h2 id="choose-session" className="mt-1 font-display text-3xl text-ink-100">One clear objective.</h2></div><span className="hidden text-sm text-ink-400 sm:block">No mode is locked.</span></div>
        <div className="mt-4 grid gap-3 lg:grid-cols-3">{routes.map((x, i) => <button key={x.title} onClick={x.go} className="session-card group rise text-left" style={{ ['--i' as string]: i }}><CardArt cardId={x.art} className="absolute inset-y-0 right-0 h-full w-[52%] transition-transform duration-700 ease-out group-hover:scale-105" opacity={0.54} fade /><div className="session-scrim absolute inset-0" /><div className="relative flex h-full min-h-[13.5rem] flex-col p-5"><div className="flex items-center justify-between"><span className="session-icon"><Icon name={x.icon} size={20} /></span><span className="chip chip-sm">{x.badge}</span></div><div className="mt-auto"><h3 className="font-display text-2xl text-ink-100">{x.title}</h3><p className="mt-1 max-w-[80%] text-sm leading-relaxed text-ink-300">{x.subtitle}</p><span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gold-300">Enter session<Icon name="arrow-right" size={14} className="transition-transform group-hover:translate-x-1" /></span></div></div></button>)}</div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(20rem,.8fr)]">
        <Section eyebrow="Training path" title="From first Set to resource war">
          <div className="panel p-3 sm:p-4"><ol className="space-y-1">{[
            { title: 'Find the engine', desc: 'Man → Treasures; understand Summon, trigger, resolve.', route: 'quickstart', done: firstDone },
            { title: 'Build the Temple board', desc: 'Set the right traps and protect your attrition engine.', route: 'combo', params: { line: 'first', level: '1' }, done: progress.curriculum.coreLines.some((x) => x.startsWith('first:')) },
            { title: 'Choose the interruption', desc: 'Stop the commitment point, not the first legal target.', route: 'matchups', done: progress.curriculum.matchupsPracticed.length > 0 },
            { title: 'Play the match', desc: 'Full duel, siding and a post-game decision review.', route: 'duel', done: (progress.curriculum.duelGames ?? 0) > 0 },
          ].map((x, i) => <li key={x.title}><button className="path-step group" onClick={() => navigate(x.route, x.params)}><span className={`path-node ${x.done ? 'path-node-done' : ''}`}>{x.done ? <Icon name="check" size={15} /> : i + 1}</span><span className="min-w-0 flex-1"><span className="block font-semibold text-ink-100">{x.title}</span><span className="mt-0.5 block text-sm text-ink-400">{x.desc}</span></span><Icon name="chevron-right" className="text-ink-500 transition-transform group-hover:translate-x-1" /></button></li>)}</ol><div className="mt-3 flex items-center gap-3 px-2"><Track value={Math.min(1, (complete + progress.curriculum.matchupsPracticed.length) / 15)} className="flex-1" tone="gold" label="Training path progress" /><span className="font-num text-xs text-ink-400">{complete} line levels cleared</span></div></div>
        </Section>
        <Section eyebrow="Physical deck" title="Collection reality">
          <div className="vault-card relative overflow-hidden p-5"><div className="flex items-start justify-between"><div><div className="text-sm font-semibold text-ink-100">Target Primite Odion</div><div className="mt-1 text-xs text-ink-400">70 Main / Extra / Side slots</div></div><Icon name="deck" className="text-gold-300" /></div><div className="mt-5 flex items-end gap-2"><span className="font-num text-5xl text-ink-100">{totals.owned}</span><span className="pb-1 text-sm text-ink-400">owned now</span></div><div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/[0.06]"><span className="bg-emerald-400" style={{ width: `${totals.owned / totals.total * 100}%` }} /><span className="bg-gold-400" style={{ width: `${totals.incoming / totals.total * 100}%` }} /></div><div className="mt-2 flex justify-between text-xs"><span className="text-gold-300">+{totals.incoming} incoming</span><span className="text-rose-300">{totals.missing} missing</span></div><p className="mt-4 text-xs leading-relaxed text-ink-400">The Maze of the Master box is not counted until Friday. Training uses the complete target list and labels that honestly.</p><a href={href('profiles')} className="btn-ghost btn-sm mt-4 w-full">Open deck vault<Icon name="arrow-right" size={14} /></a></div>
        </Section>
      </div>

      <section className="matchup-ribbon"><div><div className="eyebrow">Locals focus</div><h2 className="mt-1 font-display text-2xl text-ink-100">Three opponents. Three commitment points.</h2></div><div className="flex flex-wrap gap-2">{[{ n: 'Kewl Tune', id: 'M2' }, { n: 'LADR', id: 'M1' }, { n: 'Elfnote', id: 'M3' }].map((x) => <a key={x.id} className="matchup-pill" href={href('matchups', { id: x.id })}><span className="font-num text-2xs text-gold-300">{x.id}</span>{x.n}<Icon name="chevron-right" size={13} /></a>)}</div></section>
    </div>
  );
}
