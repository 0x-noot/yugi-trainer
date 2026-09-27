import { useEffect, useMemo, useState } from 'react';
import { ONBOARDING } from '../../tutorials/onboarding';
import { BlockView } from './LessonView';
import { CardArt, CardTile } from '../components/CardTile';
import { useStore } from '../store';
import { listProfiles, createProfile, activeProfile, switchProfile, markOnboardedLocal, adoptLegacyProgress } from '../profiles';
import { idbStorage } from '../../progression/persist';
import { navigate } from '../router';
import { play } from '../sound';

const AVATARS = ['apophis-the-serpent', 'the-man-with-the-mark', 'divine-serpent-apophis', 'apophis-the-swamp-deity', 'primite-dragon-ether-beryl', 'angel-trumpeter', 'inspector-boarder', 'anubis-the-last-judge', 'merciless-scorpion-of-serket', 'evolzar-lars', 'ancient-fairy-life-dragon', 'gemini-elf'];

export default function Welcome(props: { force?: boolean; step?: number }) {
  const prof = activeProfile();
  const progress = useStore((s) => s.progress);
  if (!prof) return <ProfileSetup />;
  if (progress.onboarded && !props.force) return <ProfileSetup existing />;
  return <Orientation step={props.step} />;
}

function ProfileSetup(props: { existing?: boolean }) {
  const profiles = listProfiles();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [creating, setCreating] = useState(profiles.length === 0);
  const create = async () => { const first = profiles.length === 0; const p = createProfile(name, avatar); if (first) { await adoptLegacyProgress(async (k) => (await idbStorage.getItem(k)) as string | null, async (k, v) => { await idbStorage.setItem(k, v); }, p.id); } window.location.hash = '#/welcome'; window.location.reload(); };
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <section className="panel-strong relative overflow-hidden rise">
        <CardArt cardId="divine-serpent-apophis" className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.5} fade />
        <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/85 to-transparent" />
        <div className="relative p-6 sm:p-8"><div className="eyebrow">Duel Flight School</div><h1 className="mt-2 font-display text-3xl sm:text-4xl">{profiles.length ? 'Who is flying today?' : 'Welcome, pilot.'}</h1><p className="mt-2 max-w-lg text-base text-moon-200">Each pilot keeps their own progress on this device. Nothing is uploaded anywhere — it lives in this browser.</p></div>
      </section>
      {profiles.length > 0 && !creating && (
        <div className="grid gap-3 sm:grid-cols-2">
          {profiles.map((p, i) => <button key={p.id} onClick={() => switchProfile(p.id)} className="panel rise flex items-center gap-4 p-4 text-left transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-glow active:scale-[0.98]" style={{ ['--i' as string]: i }}><CardTile cardId={p.avatar} size="sm" static /><div><div className="font-display text-xl">{p.name}</div><div className="text-sm text-moon-300">Since {new Date(p.createdAt).toLocaleDateString()}</div></div></button>)}
          <button onClick={() => setCreating(true)} className="panel rise flex min-h-[6rem] items-center justify-center p-4 text-base text-luna-200 hover:bg-white/5" style={{ ['--i' as string]: profiles.length }}>+ New pilot</button>
        </div>
      )}
      {creating && (
        <div className="panel-strong rise space-y-4 p-6" style={{ ['--i' as string]: 1 }}>
          <label className="block"><span className="label">Your name</span><input autoFocus className="mt-1 w-full rounded-xl bg-night-800 px-4 py-3 text-base hairline focus:outline-none focus:ring-2 focus:ring-luna-400" placeholder="e.g. Noot" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} /></label>
          <div><span className="label">Pick your avatar</span><div className="mt-2 flex flex-wrap gap-2">{AVATARS.map((a) => <CardTile key={a} cardId={a} size="sm" selected={avatar === a} onClick={() => { setAvatar(a); play('select'); }} />)}</div></div>
          <div className="flex flex-wrap gap-2"><button className="btn-gold" onClick={create}>Create pilot →</button>{profiles.length > 0 && <button className="btn-ghost" onClick={() => setCreating(false)}>Back</button>}{props.existing && <button className="btn-ghost" onClick={() => navigate('home')}>Home</button>}</div>
        </div>
      )}
    </div>
  );
}

function Orientation(props: { step?: number }) {
  const progress = useStore((s) => s.progress);
  const update = useStore((s) => s.update);
  const awardBadge = useStore((s) => s.awardBadge);
  const path = progress.path;
  const setPath = (_p: 'zero') => {};
  const pages = useMemo(() => ONBOARDING.filter((p) => !(path && p.skipFor?.includes(path as 'some'))), [path]);
  const [i, setI] = useState(Math.min(props.step ?? progress.onboardingStep, Math.max(0, pages.length - 1)));
  const [done, setDone] = useState<Set<number>>(new Set());
  const page = pages[i];
  const required = page ? page.blocks.map((b, k) => ({ b, k })).filter(({ b }) => b.t === 'quiz' || b.t === 'widget').map(({ k }) => k) : [];
  const ready = required.every((k) => done.has(k));
  useEffect(() => { setDone(new Set()); window.scrollTo({ top: 0, behavior: 'smooth' }); }, [i]);
  const finish = () => { update((p) => { p.onboarded = true; p.onboardingStep = 0; }); markOnboardedLocal(); awardBadge('wings'); play('complete'); navigate('lesson', { id: 'gs-turn' }); };
  if (!path) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <section className="panel-strong relative overflow-hidden rise"><CardArt cardId="apophis-the-serpent" className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.5} fade /><div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/85 to-transparent" /><div className="relative p-6 sm:p-8"><div className="eyebrow">Orientation</div><h1 className="mt-2 font-display text-3xl">How much do you already know?</h1><p className="mt-2 max-w-lg text-base text-moon-200">This sets how much of the orientation you see. You can always reopen any part from the Academy.</p></div></section>
        <div className="grid gap-3 sm:grid-cols-3">
          {[['zero', 'Nothing at all', 'Never played a trading card game. Start from "what is a card game".', 'gemini-elf'], ['some', 'Some card games', 'I know turns, decks and life points but not Yu-Gi-Oh!.', 'the-man-with-the-mark'], ['returning', 'Returning player', 'I played years ago (pre-Synchro). Show me the deck and the app, then what changed.', 'divine-serpent-apophis']].map(([k, t, d, art], j) => (
            <button key={k} onClick={() => { setPath(k as 'zero'); update((p) => { p.path = k as 'zero'; }); play('ui'); }} className="panel rise relative min-h-[11rem] overflow-hidden p-5 text-left transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-glow active:scale-[0.98]" style={{ ['--i' as string]: j }}><CardArt cardId={art} className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.35} /><div className="absolute inset-0 bg-gradient-to-r from-night-800 via-night-800/90 to-night-800/30" /><div className="relative"><div className="font-display text-xl">{t}</div><div className="mt-1 text-sm text-moon-200">{d}</div></div></button>
          ))}
        </div>
      </div>
    );
  }
  if (!page) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-gold-500 to-gold-300 transition-[width] duration-500" style={{ width: `${((i + 1) / pages.length) * 100}%` }} /></div><span className="text-sm tabular-nums text-moon-300">{i + 1} / {pages.length}</span></div>
      <section key={page.id} className="panel-strong relative overflow-hidden pop"><CardArt cardId={page.art} className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.45} fade /><div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/85 to-transparent" /><div className="relative p-6"><div className="eyebrow">{page.eyebrow} · ~{page.minutes} min</div><h1 className="mt-1 font-display text-3xl">{page.title}</h1></div></section>
      <div key={`${page.id}-b`} className="space-y-4">{page.blocks.map((b, k) => <div key={k} className="rise" style={{ ['--i' as string]: k }}><BlockView b={b} onDone={() => setDone((d) => new Set([...d, k]))} onInspect={() => {}} /></div>)}</div>
      <div className="panel sticky bottom-20 flex flex-wrap items-center justify-between gap-2 p-3 lg:bottom-3">
        <div className="text-sm text-moon-300">{ready ? '✓ Ready to continue' : `${required.filter((k) => done.has(k)).length}/${required.length} exercises done`}</div>
        <div className="flex gap-2">{i > 0 && <button className="btn-ghost" onClick={() => { setI(i - 1); update((p) => { p.onboardingStep = i - 1; }); }}>← Back</button>}{i < pages.length - 1 ? <button className="btn-primary" disabled={!ready} onClick={() => { setI(i + 1); update((p) => { p.onboardingStep = i + 1; }); play('good'); }}>Next →</button> : <button className="btn-gold" disabled={!ready} onClick={finish}>Earn your wings ✦</button>}<button className="text-sm text-moon-400 underline" onClick={finish}>Skip to Ground School</button></div>
      </div>
    </div>
  );
}
