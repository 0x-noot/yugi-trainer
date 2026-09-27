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
import { useEffect } from 'react';
import { activeProfile, isOnboardedLocal } from './profiles';
import { configureSound, unlockAudio } from './sound';
import { CardTile } from './components/CardTile';

const NAV: { path: string; label: string }[] = [
  // order matters for the top nav
  { path: 'home', label: 'Home' }, { path: 'academy', label: 'Academy' }, { path: 'gym', label: 'Gotcha Gym' }, { path: 'judge', label: 'Judge' }, { path: 'matchups', label: 'Matchups' }, { path: 'labs', label: 'Labs' }, { path: 'library', label: 'Library' }, { path: 'progress', label: 'Progress' },
];

export default function App() {
  const route = useRoute();
  const anim = useStore((s) => s.settings.animSpeed);
  const sound = useStore((s) => s.settings.sound);
  const volume = useStore((s) => s.settings.volume);
  const onboarded = useStore((s) => s.progress.onboarded);
  useEffect(() => { configureSound(sound, volume); }, [sound, volume]);
  useEffect(() => { const on = () => unlockAudio(); window.addEventListener('pointerdown', on, { once: true }); return () => window.removeEventListener('pointerdown', on); }, []);
  const hydrated = useHydrated();
  const prof = activeProfile();
  const needsWelcome = !prof || (!onboarded && !isOnboardedLocal());
  if (!hydrated) return <div className="flex min-h-screen items-center justify-center"><div className="h-10 w-10 animate-pulse rounded-full bg-[radial-gradient(circle_at_35%_35%,#f6f4ff,#8f5cf7_70%)] shadow-glow" /></div>;
  const path = needsWelcome && (route.path === 'home' || route.path === '') ? 'welcome' : route.path;
  const page = (() => {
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
  const activeTop = path === 'lesson' || path === 'combo' ? 'academy' : ['hands', 'interruption', 'lethal', 'sandbox', 'checkride'].includes(path) ? 'labs' : ['puzzle', 'daily'].includes(path) ? 'gym' : path === 'deck' ? 'library' : path;
  return (
    <div className={`min-h-full ${anim === 'off' ? 'anim-off' : ''}`}>
      <header className="sticky top-0 z-30 bg-night-950/75 backdrop-blur-md" style={{ boxShadow: '0 1px 0 rgba(255,255,255,0.07)' }}>
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2.5 sm:px-6">
          <a href={href('home')} className="flex items-center gap-2.5">
            <span className="inline-block h-7 w-7 rounded-full bg-[radial-gradient(circle_at_35%_35%,#f6f4ff,#8f5cf7_70%)] shadow-glow" />
            <span className="font-display text-base font-semibold tracking-wide text-moon-100 sm:text-lg">Duel Flight School</span>
          </a>
          <nav className="ml-auto hidden items-center gap-0.5 text-sm lg:flex">
            {NAV.map((n) => <a key={n.path} href={href(n.path)} className={`whitespace-nowrap rounded-xl px-2.5 py-2 font-medium transition-colors ${activeTop === n.path ? 'bg-luna-500/25 text-luna-100' : 'text-moon-200 hover:bg-white/5 hover:text-white'}`}>{n.label}</a>)}
            <a href={href('settings')} className={`rounded-xl px-3 py-2 ${path === 'settings' ? 'bg-luna-500/25 text-luna-100' : 'text-moon-200 hover:bg-white/5'}`} title="Settings">⚙</a>
          </nav>
          <a href={href('welcome')} className="ml-auto flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/5 lg:ml-2" title="Switch pilot">{prof ? <><CardTile cardId={prof.avatar} size="xs" static /><span className="hidden text-sm font-medium text-moon-100 sm:inline">{prof.name}</span></> : <span className="text-sm text-moon-300">Sign in</span>}</a>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:pb-6">{page}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 bg-night-950/90 backdrop-blur-md lg:hidden" style={{ boxShadow: '0 -1px 0 rgba(255,255,255,0.08)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {[{ p: 'home', l: 'Home', i: '⌂' }, { p: 'academy', l: 'Learn', i: '📘' }, { p: 'gym', l: 'Gym', i: '♟' }, { p: 'judge', l: 'Judge', i: '⚖' }, { p: 'labs', l: 'Labs', i: '🛰' }].map((t) => <a key={t.p} href={href(t.p)} className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-2xs font-semibold ${activeTop === t.p ? 'text-luna-200' : 'text-moon-400'}`}><span className="text-lg leading-none">{t.i}</span>{t.l}</a>)}
      </nav>
      <footer className="mx-auto max-w-7xl px-6 py-8 text-center text-xs text-moon-500">Unofficial fan-made training tool for personal study. Yu-Gi-Oh! card names, text and artwork are © Konami / Studio Dice. See docs/SOURCES.md.</footer>
    </div>
  );
}

function Labs() {
  const items = [
    { path: 'combo', title: 'Core Lines Lab', desc: 'Your three core turns (going first, their turn, going second) with four assistance levels and Explain Why.', params: { line: 'first', level: '1' } },
    { path: 'hands', title: 'Opening Hand Lab', desc: 'Random 5-card hands: what to play, Set or hold, going first or second. Then play it out.' },
    { path: 'matchups', title: 'Matchup Lab', desc: 'M1–M8: their lines, choke points, your plan and side deck; practice their real turn (M1–M3).' },
    { path: 'judge', title: 'Judge Trainer', desc: 'Rulings quizzes and "can I respond?" drills with sources and spaced repetition.' },
    { path: 'interruption', title: 'Their Turn Lab', desc: 'Gotcha positions on the opponent\'s turn: pick your response on the real table.' },
    { path: 'lethal', title: 'Lethal Lab', desc: 'Is there lethal? Find the kill — or correctly say no.' },
    { path: 'sandbox', title: 'Sandbox', desc: 'Free tabletop with your deck vs. a passive opponent. Undo, replay log, save scenario.' },
    { path: 'checkride', title: 'Checkride', desc: 'Rules quiz + 3 gotcha puzzles + Bo3 vs M1: the Locals-ready badge.' },
  ];
  return (
    <div>
      <div className="eyebrow">Labs</div>
      <h1 className="font-display text-3xl">Labs and checkrides</h1>
      <p className="mt-1 text-base text-moon-200">Deterministic tabletop. Every action is validated by the rules engine.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i, k) => <button key={i.path} className="panel rise p-5 text-left transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-glow active:scale-[0.98]" style={{ ['--i' as string]: k }} onClick={() => navigate(i.path, i.params)}><div className="font-display text-xl">{i.title}</div><div className="mt-1 text-sm text-moon-200">{i.desc}</div></button>)}
      </div>
    </div>
  );
}
