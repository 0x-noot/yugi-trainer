import { useEffect, useMemo, useState } from 'react';
import { ONBOARDING } from '../../tutorials/onboarding';
import { BlockView } from './LessonView';
import { CardArt, CardTile } from '../components/CardTile';
import { useStore } from '../store';
import { listProfiles, createProfile, activeProfile, switchProfile, markOnboardedLocal, adoptLegacyProgress } from '../profiles';
import { idbStorage } from '../../progression/persist';
import { navigate } from '../router';
import { play } from '../sound';
import { Icon, Mark } from '../components/Icon';
import { getCard } from '../../cards';
import { InspectModal } from '../components/GameTable';

const AVATARS = ['dark-magician', 'odd-eyes-arc-pendulum-dragon', 'gemini-elf', 'gil-garth', 'la-jinn-the-mystical-genie-of-the-lamp', 'opticlops', 'eldlich-the-golden-lord', 'number-41-bagooska-the-terribly-tired-tapir', 'odd-eyes-absolute-dragon', 'ash-blossom-and-joyous-spring', 'sp-little-knight', 'paleozoic-olenoides'];

export default function Welcome(props: { force?: boolean; step?: number }) {
  const prof = activeProfile();
  const progress = useStore((s) => s.progress);
  if (!prof) return <ProfileSetup />;
  if (progress.onboarded && !props.force) return <ProfileSetup existing />;
  return <Orientation step={props.step} />;
}

function Fan() {
  const cards = ['primite-lordly-lode', 'odd-eyes-arc-pendulum-dragon', 'storming-mirror-force'];
  return (
    <div className="relative mx-auto h-44 w-60 sm:h-56 sm:w-72" aria-hidden>
      {cards.map((c, i) => (
        <div key={c} className="rise absolute left-1/2 top-2 w-24 sm:w-28" style={{ ['--i' as string]: i + 1, transform: `translateX(-50%) translateX(${(i - 1) * 62}px) rotate(${(i - 1) * 9}deg) translateY(${i === 1 ? -6 : 8}px)`, zIndex: i === 1 ? 2 : 1 }}>
          <CardTile cardId={c} size="lg" static className="!w-full" />
        </div>
      ))}
    </div>
  );
}

function ProfileSetup(props: { existing?: boolean }) {
  const profiles = listProfiles();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [creating, setCreating] = useState(profiles.length === 0);
  const [busy, setBusy] = useState(false);
  const create = async () => { if (busy) return; setBusy(true); const first = profiles.length === 0; const p = createProfile(name, avatar); if (first) { await adoptLegacyProgress(async (k) => (await idbStorage.getItem(k)) as string | null, async (k, v) => { await idbStorage.setItem(k, v); }, p.id); } window.location.hash = '#/welcome'; window.location.reload(); };
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="panel-strong relative overflow-hidden rise">
        <CardArt cardId="odd-eyes-arc-pendulum-dragon" className="absolute inset-0 h-full w-full" opacity={0.18} />
        <div className="absolute inset-0 bg-gradient-to-b from-base-700/40 via-base-700/80 to-base-700" />
        <div className="relative grid items-center gap-6 p-6 sm:p-10 md:grid-cols-[1fr_auto]">
          <div>
            <div className="flex items-center gap-3"><Mark size={44} /><span className="eyebrow">Duel Flight School</span></div>
            <h1 className="mt-4 font-display text-[2.25rem] leading-[1.05] text-ink-100 sm:text-5xl">{profiles.length ? 'Who is flying today?' : 'Welcome, pilot.'}</h1>
            <p className="mt-3 max-w-md text-base text-ink-200">From returning player to your first locals with Primite Traps, a casual trap deck built from cards you own. One guided flight at a time, on a real rules engine that explains every move.</p>
            <p className="mt-2 max-w-md text-sm text-ink-300">Honest forecast: this is a homebrew for learning and for fun at locals, not a meta deck. It will lose often to the top decks, and every loss is a lesson the app can replay.</p>
            <ul className="mt-4 space-y-1.5 text-sm text-ink-300">
              {['Your progress stays in this browser. Nothing is uploaded.', 'Several pilots can share one device.', 'About 10 minutes a day is enough.'].map((t) => <li key={t} className="flex items-center gap-2"><Icon name="check" size={15} className="text-emerald-300" />{t}</li>)}
            </ul>
          </div>
          <Fan />
        </div>
      </section>
      {profiles.length > 0 && !creating && (
        <div className="grid gap-3 sm:grid-cols-2">
          {profiles.map((p, i) => (
            <button key={p.id} onClick={() => switchProfile(p.id)} className="tile rise flex items-center gap-4 p-4" style={{ ['--i' as string]: i }}>
              <CardTile cardId={p.avatar} size="sm" static />
              <span className="min-w-0 flex-1"><span className="block font-display text-xl text-ink-100">{p.name}</span><span className="block text-sm text-ink-400">Pilot since {new Date(p.createdAt).toLocaleDateString()}</span></span>
              <Icon name="chevron-right" className="text-ink-500" />
            </button>
          ))}
          <button onClick={() => setCreating(true)} className="rise flex min-h-[6rem] items-center justify-center gap-2 rounded-2xl text-base font-medium text-arcane-300 shadow-[inset_0_0_0_1.5px_var(--hairline-strong)] transition-colors hover:bg-white/[0.04]" style={{ ['--i' as string]: profiles.length }}><Icon name="plus" />New pilot</button>
        </div>
      )}
      {creating && (
        <form className="panel rise space-y-5 p-5 sm:p-7" style={{ ['--i' as string]: 1 }} onSubmit={(e) => { e.preventDefault(); void create(); }}>
          <label className="block"><span className="label">Your name</span><input autoFocus className="input mt-2" placeholder="e.g. Noot" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} /></label>
          <fieldset>
            <legend className="label">Pick your avatar</legend>
            <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-12">{AVATARS.map((a) => <div key={a} className="relative"><CardTile cardId={a} size="sm" className="!w-full" selected={avatar === a} onClick={() => { setAvatar(a); play('select'); }} ariaLabel={`Avatar: ${getCard(a).name}`} />{avatar === a && <span className="pop pointer-events-none absolute -right-1 -top-1 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-arcane-500 text-on-accent"><Icon name="check" size={12} strokeWidth={2.6} /></span>}</div>)}</div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className="btn-ore" disabled={busy}>Create pilot<Icon name="arrow-right" size={16} /></button>
            {profiles.length > 0 && <button type="button" className="btn-ghost" onClick={() => setCreating(false)}>Back</button>}
            {props.existing && <button type="button" className="btn-quiet" onClick={() => navigate('home')}>Home</button>}
          </div>
        </form>
      )}
      {props.existing && !creating && <div className="text-center"><button className="btn-quiet" onClick={() => navigate('home')}><Icon name="home" size={16} />Back to Home</button></div>}
    </div>
  );
}

function Orientation(props: { step?: number }) {
  const progress = useStore((s) => s.progress);
  const update = useStore((s) => s.update);
  const awardBadge = useStore((s) => s.awardBadge);
  const path = progress.path;
  const pages = useMemo(() => ONBOARDING.filter((p) => !(path && p.skipFor?.includes(path as 'some'))), [path]);
  const [i, setI] = useState(Math.min(props.step ?? progress.onboardingStep, Math.max(0, pages.length - 1)));
  const [done, setDone] = useState<Set<number>>(new Set());
  const [inspect, setInspect] = useState<string | null>(null);
  const page = pages[i];
  const required = page ? page.blocks.map((b, k) => ({ b, k })).filter(({ b }) => b.t === 'quiz' || b.t === 'widget').map(({ k }) => k) : [];
  const ready = required.every((k) => done.has(k));
  useEffect(() => { setDone(new Set()); window.scrollTo({ top: 0, behavior: 'smooth' }); }, [i]);
  const finish = () => { update((p) => { p.onboarded = true; p.onboardingStep = 0; }); markOnboardedLocal(); awardBadge('wings'); play('complete'); navigate('lesson', { id: 'gs-turn' }); };
  if (!path) {
    const opts: [string, string, string, string][] = [['zero', 'Nothing at all', 'Never played a trading card game. Start from "what is a card game".', 'gemini-elf'], ['some', 'Some card games', 'I know turns, decks and life points, but not Yu-Gi-Oh!.', 'dark-magician'], ['returning', 'Returning player', 'I played years ago (pre-Synchro). Show me the deck and the app, then what changed.', 'odd-eyes-arc-pendulum-dragon']];
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="rise text-center">
          <div className="eyebrow">Orientation</div>
          <h1 className="mx-auto mt-2 max-w-xl font-display text-3xl leading-tight text-ink-100 sm:text-4xl">How much do you already know?</h1>
          <p className="mx-auto mt-2 max-w-lg text-base text-ink-300">This only sets how much of the orientation you see. Every part can be reopened later from the Academy.</p>
        </header>
        <div className="grid gap-3 sm:grid-cols-3">
          {opts.map(([k, t, d, art], j) => (
            <button key={k} onClick={() => { update((p) => { p.path = k as 'zero'; }); play('ui'); }} className="tile group rise flex min-h-[15rem] flex-col justify-end p-5" style={{ ['--i' as string]: j + 1 }}>
              <CardArt cardId={art} className="absolute inset-0 h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]" opacity={0.55} />
              <div className="absolute inset-0 bg-gradient-to-t from-base-800 via-base-800/85 to-base-800/10" />
              <div className="relative"><div className="font-display text-2xl text-ink-100">{t}</div><div className="mt-1 text-sm leading-snug text-ink-300">{d}</div><span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-arcane-300">Choose<Icon name="arrow-right" size={15} /></span></div>
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (!page) return null;
  const total = pages.reduce((a, p) => a + p.minutes, 0);
  const left = pages.slice(i).reduce((a, p) => a + p.minutes, 0);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-3" aria-label={`Page ${i + 1} of ${pages.length}`}>
        <ol className="flex flex-1 gap-1.5">{pages.map((p, k) => <li key={p.id} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${k < i ? 'bg-ore-400' : k === i ? 'bg-ore-300' : 'bg-white/[0.1]'}`} title={p.title} />)}</ol>
        <span className="shrink-0 text-xs tabular-nums text-ink-400">{i + 1}/{pages.length} · ~{left} of {total} min left</span>
      </div>
      <section key={page.id} className="panel-strong relative overflow-hidden pop">
        <CardArt cardId={page.art} className="absolute inset-y-0 right-0 h-full w-[60%]" opacity={0.55} fade />
        <div className="hero-scrim absolute inset-0" />
        <div className="relative p-6 sm:p-8"><div className="eyebrow">{page.eyebrow} · ~{page.minutes} min</div><h1 className="mt-2 max-w-md font-display text-3xl leading-tight text-ink-100 sm:text-4xl">{page.title}</h1></div>
      </section>
      <div key={`${page.id}-b`} className="space-y-5">{page.blocks.map((b, k) => <div key={k} className="rise" style={{ ['--i' as string]: k }}><BlockView b={b} onDone={() => setDone((d) => new Set([...d, k]))} onInspect={setInspect} /></div>)}</div>
      <div className="panel-strong sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-2 p-2.5 pl-4">
        <div className="flex items-center gap-2 text-sm text-ink-300">{ready ? <><Icon name="check" size={16} className="text-emerald-300" />Ready to continue</> : <><Icon name="target" size={16} className="text-ink-400" />{required.filter((k) => done.has(k)).length}/{required.length} exercises done</>}</div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-quiet btn-sm" onClick={finish}>Skip to Ground School</button>
          {i > 0 && <button className="btn-ghost" onClick={() => { setI(i - 1); update((p) => { p.onboardingStep = i - 1; }); }}><Icon name="arrow-left" size={16} />Back</button>}
          {i < pages.length - 1 ? <button className="btn-primary" disabled={!ready} onClick={() => { setI(i + 1); update((p) => { p.onboardingStep = i + 1; }); play('good'); }}>Next<Icon name="arrow-right" size={16} /></button> : <button className="btn-ore" disabled={!ready} onClick={finish}><Icon name="sparkle" size={16} />Earn your wings</button>}
        </div>
      </div>
      {inspect && <InspectModal cardId={inspect} onClose={() => setInspect(null)} />}
    </div>
  );
}
