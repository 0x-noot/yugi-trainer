import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRoute, href, navigate } from './router';
import { useStore, useHydrated } from './store';
import Home from './screens/Home';
import Academy from './screens/Academy';
import LessonView from './screens/LessonView';
import ComboLab from './screens/ComboLab';
import HandLab from './screens/HandLab';
import PuzzleGym from './screens/PuzzleGym';
import PuzzleRunner from './screens/PuzzleRunner';
import InterruptionLab from './screens/InterruptionLab';
import LethalLab from './screens/LethalLab';
import Library from './screens/Library';
import DeckEditor from './screens/DeckEditor';
import Progress from './screens/Progress';
import RulesDashboard from './screens/RulesDashboard';
import Sandbox from './screens/Sandbox';
import Settings from './screens/Settings';
import Daily from './screens/Daily';
import Welcome from './screens/Welcome';
import Glossary from './screens/Glossary';
import JudgeTrainer from './screens/JudgeTrainer';
import MatchupLab from './screens/MatchupLab';
import Checkride from './screens/Checkride';
import Quickstart from './screens/Quickstart';
import DeckProfiles from './screens/DeckProfiles';
import MatchJournal from './screens/MatchJournal';
import TrainerStatus from './screens/TrainerStatus';
import BlueEyesTonight from './screens/BlueEyesTonight';
import { activeProfile } from './profiles';
import { configureSound, unlockAudio } from './sound';
import { Icon, Mark, type IconName } from './components/Icon';
import { Atmosphere } from './components/Atmosphere';
import { ArtTile, Dialog, ErrorBoundary, PageHeader, Section } from './components/ui';
import { useThemeSync } from './theme';
import { extraRoute, extraRoutes, onRoutesChange } from './routes';

// Feature folders register their routes (src/ui/routes.ts) when imported. Static imports (not lazy): importing
// src/duel also registers the Checkride Bo3 hook before the Checkride screen can render.
import '../duel';
import '../locals';

type Tab = 'home' | 'labs' | 'profiles' | 'journal' | 'more';
const NAV: { path: string; label: string; icon: IconName; tab: Tab }[] = [
  { path: 'home', label: 'Train', icon: 'home', tab: 'home' },
  { path: 'labs', label: 'Practice', icon: 'target', tab: 'labs' },
  { path: 'profiles', label: 'Deck', icon: 'deck', tab: 'profiles' },
  { path: 'journal', label: 'Journal', icon: 'book', tab: 'journal' },
];
const TABS: { p: string; l: string; i: IconName; tab: Tab }[] = [
  { p: 'home', l: 'Train', i: 'home', tab: 'home' }, { p: 'labs', l: 'Practice', i: 'target', tab: 'labs' }, { p: 'profiles', l: 'Deck', i: 'deck', tab: 'profiles' }, { p: 'journal', l: 'Journal', i: 'book', tab: 'journal' },
];
const MORE: { p: string; l: string; d: string; i: IconName; params?: Record<string, string> }[] = [
  { p: 'blue-eyes', l: 'Blue-Eyes Tonight', d: 'Use beside your physical deck', i: 'sparkle' },
  { p: 'academy', l: 'Deck School', d: 'Rules and deck lessons', i: 'learn' },
  { p: 'matchups', l: 'Matchup Lab', d: 'Kewl Tune, LADR and Elfnote', i: 'swords' },
  { p: 'judge', l: 'Judge Trainer', d: 'Rulings and response windows', i: 'scale' },
  { p: 'duel', l: 'Practice Duel', d: 'Full duel with coach and review', i: 'play' },
  { p: 'library', l: 'Card Library', d: 'Every card, explained', i: 'cards' },
  { p: 'progress', l: 'Progress', d: 'Ratings, badges, mistakes', i: 'chart' },
  { p: 'status', l: 'Trainer Integrity', d: 'Engine coverage and limits', i: 'shield' },
  { p: 'settings', l: 'Settings', d: 'Appearance, sound and controls', i: 'settings' },
];

function useExtraRoutes() { return useSyncExternalStore(onRoutesChange, () => extraRoutes().length); }

export default function App() {
  const route = useRoute();
  useExtraRoutes();
  const anim = useStore((s) => s.settings.animSpeed);
  const sound = useStore((s) => s.settings.sound);
  const volume = useStore((s) => s.settings.volume);
  const theme = useStore((s) => s.settings.theme ?? 'system');
  const [more, setMore] = useState(false);
  useThemeSync(theme);
  useEffect(() => { configureSound(sound, volume); }, [sound, volume]);
  useEffect(() => { const on = () => unlockAudio(); window.addEventListener('pointerdown', on, { once: true }); return () => window.removeEventListener('pointerdown', on); }, []);
  useEffect(() => { const el = document.documentElement; el.classList.toggle('anim-off', anim === 'off'); el.classList.toggle('anim-fast', anim === 'fast'); }, [anim]);
  useEffect(() => { window.scrollTo({ top: 0 }); setMore(false); }, [route.path, route.params.id, route.params.i, route.params.line, route.params.level, route.params.mode]);
  const hydrated = useHydrated();
  const prof = activeProfile();
  if (!hydrated) return <Splash />;
  const path = route.path;
  const extra = extraRoute(path);
  const page = (() => {
    if (extra) return extra.render(route.params);
    switch (path) {
      case 'home': return <Home />;
      case 'quickstart': return <Quickstart />;
      case 'profiles': return <DeckProfiles />;
      case 'journal': return <MatchJournal />;
      case 'status': return <TrainerStatus />;
      case 'blue-eyes': return <BlueEyesTonight />;
      case 'welcome': return <Welcome force={route.params.force === '1'} step={route.params.step ? Number(route.params.step) : undefined} />;
      case 'glossary': return <Glossary />;
      case 'academy': return <Academy />;
      case 'lesson': return <LessonView id={route.params.id} />;
      case 'combo': return <ComboLab line={route.params.line} level={Number(route.params.level ?? 1)} />;
      case 'hands': return <HandLab seed={route.params.seed} second={route.params.second} />;
      case 'judge': return <JudgeTrainer />;
      case 'matchups': return <MatchupLab id={route.params.id} />;
      case 'checkride': return <Checkride />;
      case 'gym': return <PuzzleGym filter={route.params} />;
      case 'puzzle': return <PuzzleRunner id={route.params.id} setId={route.params.set} idx={Number(route.params.i ?? 0)} />;
      case 'daily': return <Daily preset={route.params.preset} />;
      case 'interruption': return <InterruptionLab scenarioId={route.params.id} />;
      case 'lethal': return <LethalLab id={route.params.id} />;
      case 'labs': return <Labs />;
      case 'library': return <Library id={route.params.id} />;
      case 'deck': return <DeckEditor />;
      case 'progress': return <Progress />;
      case 'rules': return <RulesDashboard />;
      case 'sandbox': return <Sandbox seed={route.params.seed} />;
      case 'settings': return <Settings />;
      default: return <Home />;
    }
  })();
  const activeTop: string = ['quickstart'].includes(path) ? 'home' : ['blue-eyes', 'combo', 'hands', 'interruption', 'lethal', 'sandbox', 'checkride', 'puzzle', 'daily', 'gym', 'duel', 'locals'].includes(path) || !!extra ? 'labs' : path;
  const activeTab: Tab = (['home', 'labs', 'profiles', 'journal'] as string[]).includes(activeTop) ? (activeTop as Tab) : 'more';
  const welcome = path === 'welcome';
  return (
    <div className="relative min-h-full">
      <Atmosphere />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-lg focus:bg-base-700 focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-30 bg-base-950/72 backdrop-blur-xl" style={{ boxShadow: '0 1px 0 var(--hairline), 0 10px 40px rgb(0 0 0 / .12)' }}>
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-3 sm:px-6">
          <a href={href('home')} className="flex shrink-0 items-center gap-2.5 rounded-xl pr-2" aria-label="Temple Lab — home">
            <Mark size={32} className="shrink-0" />
            <span className="whitespace-nowrap font-display text-[1.0625rem] leading-none tracking-wide text-ink-100 sm:text-lg">Temple Lab</span>
          </a>
          <nav className="ml-auto hidden items-center gap-0.5 lg:flex" aria-label="Main">
            {NAV.map((n) => <a key={n.path} href={href(n.path)} aria-current={activeTop === n.tab ? 'page' : undefined} className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-sm font-medium transition-colors duration-150 ${activeTop === n.tab ? 'bg-lapis-500/15 text-lapis-200' : 'text-ink-300 hover:bg-white/[0.06] hover:text-ink-100'}`}><Icon name={n.icon} size={16} />{n.label}</a>)}
            <button onClick={() => setMore(true)} className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium ${activeTab === 'more' ? 'bg-lapis-500/15 text-lapis-200' : 'text-ink-300 hover:bg-white/[0.06] hover:text-ink-100'}`}><Icon name="grid" size={16} />More</button>
            <a href={href('settings')} aria-label="Settings" aria-current={path === 'settings' ? 'page' : undefined} className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${path === 'settings' ? 'bg-lapis-500/15 text-lapis-200' : 'text-ink-300 hover:bg-white/[0.06] hover:text-ink-100'}`}><Icon name="settings" size={18} /></a>
          </nav>
          <button onClick={() => setMore(true)} className="ml-auto flex h-10 w-10 items-center justify-center rounded-xl text-ink-300 hover:bg-white/[0.06] hover:text-ink-100 lg:hidden" aria-label="Open menu"><Icon name="grid" size={19} /></button>
        </div>
      </header>
      <main id="main" className={`relative z-10 mx-auto max-w-7xl px-3 pt-4 sm:px-6 sm:pt-6 ${welcome ? 'pb-10' : 'pb-nav'}`}>
        <ErrorBoundary resetKey={`${route.path}?${JSON.stringify(route.params)}`}>{page}</ErrorBoundary>
      </main>
      {!welcome && (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 bg-base-900/90 backdrop-blur-md lg:hidden" style={{ boxShadow: '0 -1px 0 var(--hairline)' }} aria-label="Tabs">
          {TABS.map((t) => <a key={t.p} href={href(t.p)} aria-current={activeTab === t.tab ? 'page' : undefined} className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold transition-colors ${activeTab === t.tab ? 'text-lapis-200' : 'text-ink-400'}`}>{activeTab === t.tab && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-lapis-400" />}<Icon name={t.i} size={21} />{t.l}</a>)}
          <button onClick={() => setMore(true)} aria-haspopup="dialog" className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold ${activeTab === 'more' ? 'text-lapis-200' : 'text-ink-400'}`}>{activeTab === 'more' && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-lapis-400" />}<Icon name="grid" size={21} />More</button>
        </nav>
      )}
      {more && (
        <Dialog title="More" onClose={() => setMore(false)} size="sm">
          <div className="grid grid-cols-2 gap-2">
            {MORE.map((m) => <a key={m.p} href={href(m.p, m.params)} onClick={() => setMore(false)} className="flex min-h-[64px] items-start gap-2.5 rounded-2xl bg-white/[0.04] p-3 shadow-[0_0_0_1px_var(--hairline)] active:scale-[0.98]"><Icon name={m.i} size={20} className="mt-0.5 text-lapis-300" /><span className="min-w-0"><span className="block text-sm font-semibold text-ink-100">{m.l}</span><span className="block text-xs leading-snug text-ink-400">{m.d}</span></span></a>)}
            <a href={href('welcome')} onClick={() => setMore(false)} className="flex min-h-[64px] items-start gap-2.5 rounded-2xl bg-white/[0.04] p-3 shadow-[0_0_0_1px_var(--hairline)]"><Icon name="users" size={20} className="mt-0.5 text-lapis-300" /><span><span className="block text-sm font-semibold text-ink-100">Optional pilot profile</span><span className="block text-xs text-ink-400">{prof?.name ?? 'Not required to train'}</span></span></a>
          </div>
        </Dialog>
      )}
      <footer className="relative z-10 mx-auto hidden max-w-7xl px-6 pb-8 pt-2 text-center text-xs text-ink-500 lg:block">Unofficial fan-made training tool for personal study. Yu-Gi-Oh! card names, text and artwork are © Konami / Studio Dice. See docs/SOURCES.md.</footer>
    </div>
  );
}

function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4" role="status" aria-label="Loading">
      <div className="pop"><Mark size={64} className="drop-shadow-[0_8px_30px_rgb(219_175_76/0.25)]" /></div>
      <div className="font-display text-xl text-ink-200">Temple Lab</div>
      <div className="h-1 w-32 overflow-hidden rounded-full bg-white/[0.08]"><div className="h-full w-1/3 rounded-full bg-gold-400" style={{ animation: 'splash-bar 1.1s var(--ease-in-out) infinite' }} /></div>
      <style>{'@keyframes splash-bar { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }'}</style>
    </div>
  );
}

function Labs() {
  const extra = extraRoutes().filter((r) => r.nav);
  const groups: { title: string; eyebrow: string; items: { path: string; title: string; desc: string; art: string; params?: Record<string, string> }[] }[] = [
    { eyebrow: 'Drill', title: 'Your turns until they are automatic', items: [
      { path: 'combo', title: 'Core Lines Lab', desc: 'Going first, their turn, going second — four assistance levels and Explain Why.', params: { line: 'first', level: '1' }, art: 'apophis-the-serpent' },
      { path: 'hands', title: 'Opening Hand Lab', desc: 'Random 5-card hands: play, Set or hold? Then play it out.', art: 'treasures-of-the-kings' },
      { path: 'interruption', title: 'Their Turn Lab', desc: 'Gotcha positions on the opponent\'s turn, weakest skills first.', art: 'dominus-impulse' },
      { path: 'lethal', title: 'Lethal Lab', desc: 'Find the kill — or correctly say no.', art: 'divine-serpent-apophis' },
    ] },
    { eyebrow: 'Study', title: 'Rulings and the meta', items: [
      { path: 'judge', title: 'Judge Trainer', desc: 'Rulings quizzes and "can I respond?" drills with sources.', art: 'verdict-of-anubis' },
      { path: 'matchups', title: 'Matchup Lab', desc: 'M1–M8: lines, choke points, side plans; practice their turn.', art: 'black-luster-soldier-soldier-of-light-and-darkness' },
    ] },
    { eyebrow: 'Play', title: 'Free play and the final exam', items: [
      ...extra.filter((r) => r.nav!.section !== 'labs').map((r) => ({ path: r.path, title: r.nav!.label, desc: r.nav!.desc ?? '', art: r.nav!.art ?? 'divine-serpent-apophis', params: r.nav!.params })),
      { path: 'sandbox', title: 'Sandbox', desc: 'Free tabletop: your deck vs a simple beatdown mirror. Undo, log, save.', art: 'apophis-the-swamp-deity' },
      { path: 'checkride', title: 'Checkride', desc: 'Rules quiz + 3 gotcha puzzles + Bo3 vs M1: the Locals-ready badge.', art: 'the-man-with-the-mark' },
    ] },
  ];
  for (const r of extra.filter((x) => x.nav!.section === 'labs')) groups[0].items.push({ path: r.path, title: r.nav!.label, desc: r.nav!.desc ?? '', art: r.nav!.art ?? 'treasures-of-the-kings', params: r.nav!.params });
  let k = 0;
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Labs" title="Labs and checkrides" subtitle="Deterministic tabletop. Every action is validated by the rules engine, so every mistake is a real one." />
      {groups.map((g) => (
        <Section key={g.title} eyebrow={g.eyebrow} title={g.title}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((i) => <ArtTile key={i.path} i={k++} title={i.title} sub={i.desc} art={i.art} onClick={() => navigate(i.path, i.params)} ariaLabel={i.title} />)}
          </div>
        </Section>
      ))}
    </div>
  );
}
