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
import { activeProfile, isOnboardedLocal } from './profiles';
import { configureSound, unlockAudio } from './sound';
import { CardTile } from './components/CardTile';
import { Icon, Mark, type IconName } from './components/Icon';
import { ArtTile, Dialog, ErrorBoundary, PageHeader, Section } from './components/ui';
import { useThemeSync } from './theme';
import { extraRoute, extraRoutes, onRoutesChange } from './routes';

// Feature folders register their routes (src/ui/routes.ts) when imported. Static imports (not lazy): importing
// src/duel also registers the Checkride Bo3 hook before the Checkride screen can render.
import '../duel';
import '../locals';

type Tab = 'home' | 'academy' | 'gym' | 'labs' | 'more';
const NAV: { path: string; label: string; icon: IconName; tab: Tab | 'judge' | 'matchups' | 'library' | 'progress' }[] = [
  { path: 'home', label: 'Home', icon: 'home', tab: 'home' },
  { path: 'academy', label: 'Academy', icon: 'learn', tab: 'academy' },
  { path: 'gym', label: 'Gotcha Gym', icon: 'target', tab: 'gym' },
  { path: 'judge', label: 'Judge', icon: 'scale', tab: 'judge' },
  { path: 'matchups', label: 'Matchups', icon: 'swords', tab: 'matchups' },
  { path: 'labs', label: 'Labs', icon: 'flask', tab: 'labs' },
  { path: 'library', label: 'Library', icon: 'cards', tab: 'library' },
  { path: 'progress', label: 'Progress', icon: 'chart', tab: 'progress' },
];
const TABS: { p: string; l: string; i: IconName; tab: Tab }[] = [
  { p: 'home', l: 'Home', i: 'home', tab: 'home' }, { p: 'academy', l: 'Learn', i: 'learn', tab: 'academy' }, { p: 'gym', l: 'Gym', i: 'target', tab: 'gym' }, { p: 'labs', l: 'Labs', i: 'flask', tab: 'labs' },
];
const MORE: { p: string; l: string; d: string; i: IconName; params?: Record<string, string> }[] = [
  { p: 'judge', l: 'Judge Trainer', d: 'Rulings and "can I respond?"', i: 'scale' },
  { p: 'matchups', l: 'Matchup Lab', d: 'The eight decks at your locals', i: 'swords' },
  { p: 'library', l: 'Card Library', d: 'Every card, explained', i: 'cards' },
  { p: 'deck', l: 'Deck Editor', d: 'Mirror your physical list', i: 'deck' },
  { p: 'progress', l: 'Progress', d: 'Ratings, badges, mistakes', i: 'chart' },
  { p: 'glossary', l: 'Glossary', d: 'Every word, explained', i: 'book' },
  { p: 'settings', l: 'Settings', d: 'Appearance, sound, pilots', i: 'settings' },
];

function useExtraRoutes() { return useSyncExternalStore(onRoutesChange, () => extraRoutes().length); }

export default function App() {
  const route = useRoute();
  useExtraRoutes();
  const anim = useStore((s) => s.settings.animSpeed);
  const sound = useStore((s) => s.settings.sound);
  const volume = useStore((s) => s.settings.volume);
  const theme = useStore((s) => s.settings.theme ?? 'system');
  const onboarded = useStore((s) => s.progress.onboarded);
  const [more, setMore] = useState(false);
  useThemeSync(theme);
  useEffect(() => { configureSound(sound, volume); }, [sound, volume]);
  useEffect(() => { const on = () => unlockAudio(); window.addEventListener('pointerdown', on, { once: true }); return () => window.removeEventListener('pointerdown', on); }, []);
  useEffect(() => { const el = document.documentElement; el.classList.toggle('anim-off', anim === 'off'); el.classList.toggle('anim-fast', anim === 'fast'); }, [anim]);
  useEffect(() => { window.scrollTo({ top: 0 }); setMore(false); }, [route.path, route.params.id, route.params.i, route.params.line, route.params.level, route.params.mode]);
  const hydrated = useHydrated();
  const prof = activeProfile();
  const needsWelcome = !prof || (!onboarded && !isOnboardedLocal());
  if (!hydrated) return <Splash />;
  const path = needsWelcome && (route.path === 'home' || route.path === '') ? 'welcome' : route.path;
  const extra = extraRoute(path);
  const page = (() => {
    if (extra) return extra.render(route.params);
    switch (path) {
      case 'home': return <Home />;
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
  const activeTop: string = extra ? extra.tab ?? 'labs' : path === 'lesson' || path === 'combo' ? 'academy' : ['hands', 'interruption', 'lethal', 'sandbox', 'checkride'].includes(path) ? 'labs' : ['puzzle', 'daily'].includes(path) ? 'gym' : path === 'deck' ? 'library' : path;
  const activeTab: Tab = (['home', 'academy', 'gym', 'labs'] as string[]).includes(activeTop) ? (activeTop as Tab) : 'more';
  const welcome = path === 'welcome';
  return (
    <div className="min-h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-lg focus:bg-base-700 focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-30 bg-base-950/80 backdrop-blur-md" style={{ boxShadow: '0 1px 0 var(--hairline)' }}>
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-3 sm:px-6">
          <a href={href('home')} className="flex shrink-0 items-center gap-2.5 rounded-xl pr-2" aria-label="Duel Flight School — home">
            <Mark size={32} className="shrink-0" />
            <span className="whitespace-nowrap font-display text-[1.0625rem] leading-none tracking-wide text-ink-100 sm:text-lg lg:hidden xl:inline">Duel Flight School</span>
          </a>
          <nav className="ml-auto hidden items-center gap-0.5 lg:flex" aria-label="Main">
            {NAV.map((n) => <a key={n.path} href={href(n.path)} aria-current={activeTop === n.tab ? 'page' : undefined} className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-sm font-medium transition-colors duration-150 ${activeTop === n.tab ? 'bg-arcane-500/15 text-arcane-200' : 'text-ink-300 hover:bg-white/[0.06] hover:text-ink-100'}`}><Icon name={n.icon} size={16} />{n.label}</a>)}
            <a href={href('settings')} aria-label="Settings" aria-current={path === 'settings' ? 'page' : undefined} className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${path === 'settings' ? 'bg-arcane-500/15 text-arcane-200' : 'text-ink-300 hover:bg-white/[0.06] hover:text-ink-100'}`}><Icon name="settings" size={18} /></a>
          </nav>
          <a href={href('welcome')} className="ml-auto flex min-h-[40px] items-center gap-2 rounded-xl px-1.5 hover:bg-white/[0.06] lg:ml-1" title="Switch pilot" aria-label={prof ? `Pilot ${prof.name} — switch pilot` : 'Sign in'}>
            {prof ? <><span className="overflow-hidden rounded-md"><CardTile cardId={prof.avatar} size="xs" static className="!w-7" /></span><span className="hidden max-w-[8rem] truncate text-sm font-medium text-ink-100 sm:inline">{prof.name}</span></> : <span className="text-sm text-ink-300">Sign in</span>}
          </a>
        </div>
      </header>
      <main id="main" className={`mx-auto max-w-7xl px-3 pt-4 sm:px-6 sm:pt-6 ${welcome ? 'pb-10' : 'pb-nav'}`}>
        <ErrorBoundary resetKey={`${route.path}?${JSON.stringify(route.params)}`}>{page}</ErrorBoundary>
      </main>
      {!welcome && (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 bg-base-900/90 backdrop-blur-md lg:hidden" style={{ boxShadow: '0 -1px 0 var(--hairline)' }} aria-label="Tabs">
          {TABS.map((t) => <a key={t.p} href={href(t.p)} aria-current={activeTab === t.tab ? 'page' : undefined} className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold transition-colors ${activeTab === t.tab ? 'text-arcane-200' : 'text-ink-400'}`}>{activeTab === t.tab && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-arcane-400" />}<Icon name={t.i} size={21} />{t.l}</a>)}
          <button onClick={() => setMore(true)} aria-haspopup="dialog" className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold ${activeTab === 'more' ? 'text-arcane-200' : 'text-ink-400'}`}>{activeTab === 'more' && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-arcane-400" />}<Icon name="grid" size={21} />More</button>
        </nav>
      )}
      {more && (
        <Dialog title="More" onClose={() => setMore(false)} size="sm">
          <div className="grid grid-cols-2 gap-2">
            {MORE.map((m) => <a key={m.p} href={href(m.p, m.params)} onClick={() => setMore(false)} className="flex min-h-[64px] items-start gap-2.5 rounded-2xl bg-white/[0.04] p-3 shadow-[0_0_0_1px_var(--hairline)] active:scale-[0.98]"><Icon name={m.i} size={20} className="mt-0.5 text-arcane-300" /><span className="min-w-0"><span className="block text-sm font-semibold text-ink-100">{m.l}</span><span className="block text-xs leading-snug text-ink-400">{m.d}</span></span></a>)}
            <a href={href('welcome')} onClick={() => setMore(false)} className="flex min-h-[64px] items-start gap-2.5 rounded-2xl bg-white/[0.04] p-3 shadow-[0_0_0_1px_var(--hairline)]"><Icon name="users" size={20} className="mt-0.5 text-arcane-300" /><span><span className="block text-sm font-semibold text-ink-100">Switch pilot</span><span className="block text-xs text-ink-400">{prof?.name ?? 'Sign in'}</span></span></a>
          </div>
        </Dialog>
      )}
      <footer className="mx-auto hidden max-w-7xl px-6 pb-8 pt-2 text-center text-xs text-ink-500 lg:block">Unofficial fan-made training tool for personal study. Yu-Gi-Oh! card names, text and artwork are © Konami / Studio Dice. See docs/SOURCES.md.</footer>
    </div>
  );
}

function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4" role="status" aria-label="Loading">
      <div className="pop"><Mark size={64} className="drop-shadow-[0_8px_30px_rgb(124_80_226/0.3)]" /></div>
      <div className="font-display text-xl text-ink-200">Duel Flight School</div>
      <div className="h-1 w-32 overflow-hidden rounded-full bg-white/[0.08]"><div className="h-full w-1/3 rounded-full bg-ore-400" style={{ animation: 'splash-bar 1.1s var(--ease-in-out) infinite' }} /></div>
      <style>{'@keyframes splash-bar { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }'}</style>
    </div>
  );
}

function Labs() {
  const extra = extraRoutes().filter((r) => r.nav);
  const groups: { title: string; eyebrow: string; items: { path: string; title: string; desc: string; art: string; params?: Record<string, string> }[] }[] = [
    { eyebrow: 'Drill', title: 'Your turns until they are automatic', items: [
      { path: 'combo', title: 'Core Lines Lab', desc: 'Going first (Bagooska), going second (break and swing), and the Eldlich loop: four assistance levels and Explain Why.', params: { line: 'first', level: '1' }, art: 'number-41-bagooska-the-terribly-tired-tapir' },
      { path: 'hands', title: 'Opening Hand Lab', desc: 'Random 5-card hands: play, Set or hold? Then play it out.', art: 'primite-lordly-lode' },
      { path: 'interruption', title: 'Their Turn Lab', desc: 'Gotcha positions on the opponent\'s turn, weakest skills first.', art: 'infinite-impermanence' },
      { path: 'lethal', title: 'Lethal Lab', desc: 'Find the kill — or correctly say no.', art: 'magic-cylinder' },
    ] },
    { eyebrow: 'Study', title: 'Rulings and the meta', items: [
      { path: 'judge', title: 'Judge Trainer', desc: 'Rulings quizzes and "can I respond?" drills with sources.', art: 'ring-of-destruction' },
      { path: 'matchups', title: 'Matchup Lab', desc: 'M1–M8: lines, choke points, side plans; practice their turn.', art: 'black-luster-soldier-soldier-of-light-and-darkness' },
    ] },
    { eyebrow: 'Play', title: 'Free play and the final exam', items: [
      ...extra.filter((r) => r.nav!.section !== 'labs').map((r) => ({ path: r.path, title: r.nav!.label, desc: r.nav!.desc ?? '', art: r.nav!.art ?? 'odd-eyes-absolute-dragon', params: r.nav!.params })),
      { path: 'sandbox', title: 'Sandbox', desc: 'Free tabletop: your deck vs a simple beatdown mirror. Undo, log, save.', art: 'dark-magician' },
      { path: 'checkride', title: 'Checkride', desc: 'Rules quiz + 3 gotcha puzzles + Bo3 vs M1: the Locals-ready badge.', art: 'divine-arsenal-aa-zeus-sky-thunder' },
    ] },
  ];
  for (const r of extra.filter((x) => x.nav!.section === 'labs')) groups[0].items.push({ path: r.path, title: r.nav!.label, desc: r.nav!.desc ?? '', art: r.nav!.art ?? 'primite-roar', params: r.nav!.params });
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
