import { useMemo, useState } from 'react';
import { checkrideDuel, checkridePuzzles, checkrideQuiz, checkrideStatus, QUIZ_PASS, QUIZ_SIZE } from '../../progression/checkride';
import { useStore } from '../store';
import { href } from '../router';
import { CheckView } from './CurriculumParts';
import { DrillView, gradeTone } from './DrillView';
import { CardArt } from '../components/CardTile';
import { GRADE_LABEL } from '../../puzzles/engine';
import { passing } from '../../progression/curriculum';
import type { Grade } from '../../puzzles/types';
import { play } from '../sound';

/** Checkride (#/checkride): rules quiz + 3 gotcha puzzles + Bo3 vs M1 → "Locals-ready". */
export default function Checkride() {
  const cr = useStore((s) => s.progress.curriculum.checkride);
  const update = useStore((s) => s.update);
  const awardBadge = useStore((s) => s.awardBadge);
  const [part, setPart] = useState<'menu' | 'quiz' | 'puzzles'>('menu');
  const st = checkrideStatus(cr);
  const seed = useMemo(() => Math.floor(Date.now() / 60000), [part]); // eslint-disable-line react-hooks/exhaustive-deps
  const finishIfComplete = () => {
    const now = checkrideStatus(useStore.getState().progress.curriculum.checkride);
    if (now.complete) { awardBadge('locals-ready'); update((p) => { if (!p.checkrides.includes('locals-ready')) p.checkrides.push('locals-ready'); }); play('complete'); }
  };
  const duel = checkrideDuel();
  if (part === 'quiz') return <Quiz seed={seed} onDone={(score) => { update((p) => { p.curriculum.checkride.quiz = { score, total: QUIZ_SIZE, passed: score >= QUIZ_PASS || !!p.curriculum.checkride.quiz?.passed, at: Date.now() }; }); finishIfComplete(); setPart('menu'); }} />;
  if (part === 'puzzles') return <Puzzles seed={seed} onDone={(results) => { update((p) => { p.curriculum.checkride.puzzles = { results, passed: results.every((r) => passing(r.grade)) || !!p.curriculum.checkride.puzzles?.passed, at: Date.now() }; }); finishIfComplete(); setPart('menu'); }} />;
  const Card = (p: { n: number; title: string; desc: string; done: boolean; detail?: string; action?: React.ReactNode }) => (
    <div className={`panel p-5 ${p.done ? 'ring-1 ring-emerald-400/50' : ''}`}>
      <div className="flex items-center gap-3"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display ${p.done ? 'bg-emerald-500/30 text-emerald-100' : 'bg-luna-500/30 text-luna-100'}`}>{p.done ? '✓' : p.n}</span><div><div className="font-display text-xl">{p.title}</div><div className="text-sm text-moon-200">{p.desc}</div></div></div>
      {p.detail && <div className="mt-2 text-sm text-moon-300">{p.detail}</div>}
      <div className="mt-3">{p.action}</div>
    </div>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <section className="panel-strong relative overflow-hidden rise">
        <CardArt cardId="divine-serpent-apophis" className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.45} fade />
        <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/85 to-transparent" />
        <div className="relative p-6">
          <div className="eyebrow">Checkride</div>
          <h1 className="mt-1 font-display text-3xl">{st.complete ? '✦ Locals-ready' : 'Your final exam'}</h1>
          <p className="mt-1 max-w-xl text-base text-moon-200">Three parts: the rules, three gotcha positions on the real table, and a best-of-3 against the most played deck. Pass all three to earn the "Locals-ready" badge.</p>
        </div>
      </section>
      <Card n={1} title="Rules quiz" desc={`${QUIZ_SIZE} rulings across every topic; pass with ${QUIZ_PASS}.`} done={st.quiz} detail={cr.quiz ? `Last: ${cr.quiz.score}/${cr.quiz.total}` : undefined} action={<button className="btn-primary" onClick={() => setPart('quiz')}>{st.quiz ? 'Retake' : 'Start the quiz'}</button>} />
      <Card n={2} title="Three gotcha puzzles" desc="Engine positions from the Gotcha Gym; every one must be a good or optimal line." done={st.puzzles} detail={cr.puzzles ? cr.puzzles.results.map((r) => `${r.id}: ${GRADE_LABEL[r.grade]}`).join(' · ') : undefined} action={<button className="btn-primary" onClick={() => setPart('puzzles')}>{st.puzzles ? 'Retake' : 'Start the puzzles'}</button>} />
      <Card n={3} title="Best-of-3 vs Light and Darkness Ritual" desc="A full match against the M1 AI, with side decking." done={st.bo3} detail={cr.bo3 ? `Result: ${cr.bo3.won ? 'won' : 'lost'} ${cr.bo3.score}` : undefined}
        action={duel ? <button className="btn-primary" onClick={() => duel.start((r) => { update((p) => { p.curriculum.checkride.bo3 = { won: r.won || !!p.curriculum.checkride.bo3?.won, score: r.score, at: Date.now() }; }); finishIfComplete(); })}>{duel.label}</button> : <div className="text-sm text-amber-100">Arrives with Duel Mode and the Locals Simulator (Stage 3). Until then, practice M1's turn in the <a className="underline" href={href('matchups', { id: 'M1' })}>Matchup Lab</a>.</div>} />
      <a className="text-sm text-luna-300" href={href('home')}>← Home</a>
    </div>
  );
}

function Quiz(props: { seed: number; onDone: (score: number) => void }) {
  const qs = useMemo(() => checkrideQuiz(props.seed), [props.seed]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  const q = qs[i];
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center justify-between"><span className="eyebrow">Checkride · rules quiz</span><span className="chip">{i + 1}/{qs.length} · score {score}</span></div>
      <CheckView key={q.id} q={q} eyebrow="Ruling" onAnswer={(ok) => { if (!answered) { setAnswered(true); if (ok) setScore((x) => x + 1); } }} />
      {answered && <div className="flex justify-end"><button className="btn-primary" onClick={() => { if (i + 1 < qs.length) { setI(i + 1); setAnswered(false); } else props.onDone(score); }}>{i + 1 < qs.length ? 'Next →' : `Finish (${score}/${qs.length})`}</button></div>}
    </div>
  );
}

function Puzzles(props: { seed: number; onDone: (results: { id: string; grade: Grade }[]) => void }) {
  const ps = useMemo(() => checkridePuzzles(props.seed), [props.seed]);
  const [i, setI] = useState(0);
  const [results, setResults] = useState<{ id: string; grade: Grade }[]>([]);
  const p = ps[i];
  const done = results.length > i;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><span className="eyebrow">Checkride · gotcha {i + 1}/{ps.length}</span><span className="chip">{results.map((r) => GRADE_LABEL[r.grade]).join(' · ') || '—'}</span></div>
      <h2 className="font-display text-2xl">{p.title}</h2>
      <DrillView key={p.id} drill={p.drill} onFinish={(r) => setResults((x) => [...x, { id: p.id, grade: r.grade }])} compact />
      {done && <div className="flex items-center justify-between"><span className={`font-semibold ${gradeTone(results[i].grade)}`}>{GRADE_LABEL[results[i].grade]}</span><button className="btn-primary" onClick={() => { if (i + 1 < ps.length) setI(i + 1); else props.onDone(results); }}>{i + 1 < ps.length ? 'Next →' : 'Finish'}</button></div>}
    </div>
  );
}
