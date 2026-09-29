import { useMemo, useState } from 'react';
import { checkrideDuel, checkridePuzzles, checkrideQuiz, checkrideStatus, QUIZ_PASS, QUIZ_SIZE } from '../../progression/checkride';
import { useStore } from '../store';
import { href } from '../router';
import { CheckView } from './CurriculumParts';
import { DrillView, gradeTone } from './DrillView';
import { Icon } from '../components/Icon';
import { BackLink, PageHeader, Track } from '../components/ui';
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
  const parts = [
    { n: 1, title: 'Rules quiz', desc: `${QUIZ_SIZE} rulings across every topic; pass with ${QUIZ_PASS}.`, done: st.quiz, detail: cr.quiz ? `Last attempt: ${cr.quiz.score}/${cr.quiz.total}` : undefined, icon: 'scale' as const, action: <button className={st.quiz ? 'btn-ghost' : 'btn-primary'} onClick={() => setPart('quiz')}>{st.quiz ? 'Retake' : 'Start the quiz'}<Icon name="arrow-right" size={16} /></button> },
    { n: 2, title: 'Three gotcha puzzles', desc: 'Engine positions from the Gotcha Gym; every one must be a good or optimal line.', done: st.puzzles, detail: cr.puzzles ? cr.puzzles.results.map((r) => `${r.id}: ${GRADE_LABEL[r.grade]}`).join(' · ') : undefined, icon: 'target' as const, action: <button className={st.puzzles ? 'btn-ghost' : 'btn-primary'} onClick={() => setPart('puzzles')}>{st.puzzles ? 'Retake' : 'Start the puzzles'}<Icon name="arrow-right" size={16} /></button> },
    { n: 3, title: 'Best-of-3 vs Light and Darkness Ritual', desc: 'A full match against the M1 AI, with side decking. Finishing it counts, win or lose: M1 is the hardest matchup for this deck.', done: st.bo3, detail: cr.bo3 ? `Result: ${cr.bo3.won ? 'won' : 'lost'} ${cr.bo3.score}` : undefined, icon: 'swords' as const,
      action: duel ? <button className={st.bo3 ? 'btn-ghost' : 'btn-primary'} onClick={() => duel.start((r) => { update((p) => { p.curriculum.checkride.bo3 = { won: r.won || !!p.curriculum.checkride.bo3?.won, score: r.score, at: Date.now() }; }); finishIfComplete(); })}>{duel.label}<Icon name="arrow-right" size={16} /></button> : <div className="flex gap-2 rounded-xl bg-amber-500/10 px-3 py-2.5 text-sm text-amber-100 shadow-[0_0_0_1px_rgb(var(--amber-400)/0.3)]"><Icon name="hourglass" size={16} className="mt-0.5 text-amber-300" /><span>Arrives with Duel Mode and the Locals Simulator. Until then, practice M1's turn in the <a className="link" href={href('matchups', { id: 'M1' })}>Matchup Lab</a>.</span></div> },
  ];
  const doneN = parts.filter((x) => x.done).length;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader eyebrow="Checkride" title={st.complete ? '✦ Locals-ready' : 'Your final exam'} art={st.complete ? 'odd-eyes-absolute-dragon' : 'divine-arsenal-aa-zeus-sky-thunder'}
        subtitle={'Three parts: the rules, three gotcha positions on the real table, and a best-of-3 against the most played deck. Pass all three to earn the "Locals-ready" badge.'}>
        <div className="mt-4 flex items-center gap-3"><Track value={doneN / 3} tone={st.complete ? 'good' : 'ore'} className="max-w-[14rem] flex-1" label="Checkride progress" /><span className="text-sm tabular-nums text-ink-300">{doneN}/3 passed</span></div>
      </PageHeader>
      <ol className="space-y-3">
        {parts.map((x, i) => (
          <li key={x.n} className={`panel rise p-5 ${x.done ? '[box-shadow:inset_3px_0_0_rgb(var(--emerald-400)),var(--shadow-2)]' : ''}`} style={{ ['--i' as string]: i }}>
            <div className="flex items-start gap-4">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${x.done ? 'bg-emerald-500 text-on-accent' : 'bg-white/[0.06] text-crystal-400'}`}>{x.done ? <Icon name="check" size={18} strokeWidth={2.4} /> : <Icon name={x.icon} size={18} />}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-ink-400">Part {x.n}{x.done ? ' · passed' : ''}</div>
                <div className="mt-0.5 font-display text-xl text-ink-100">{x.title}</div>
                <div className="mt-1 text-sm leading-relaxed text-ink-300">{x.desc}</div>
                {x.detail && <div className="mt-2 text-sm text-ink-400">{x.detail}</div>}
                <div className="mt-4">{x.action}</div>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <BackLink to="home" label="Home" />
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
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between"><span className="eyebrow">Checkride · rules quiz</span><span className="chip chip-sm tabular-nums">{i + 1}/{qs.length} · score {score}</span></div>
      <Track value={(i + (answered ? 1 : 0)) / qs.length} tone="ore" label="Quiz progress" />
      <CheckView key={q.id} q={q} eyebrow="Ruling" onAnswer={(ok) => { if (!answered) { setAnswered(true); if (ok) setScore((x) => x + 1); } }} />
      {answered && <div className="flex justify-end"><button className="btn-primary" onClick={() => { if (i + 1 < qs.length) { setI(i + 1); setAnswered(false); } else props.onDone(score); }}>{i + 1 < qs.length ? 'Next' : `Finish (${score}/${qs.length})`}<Icon name="arrow-right" size={16} /></button></div>}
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="eyebrow">Checkride · gotcha {i + 1}/{ps.length}</span><span className="flex gap-1">{ps.map((x, k) => { const r = results[k]; return <span key={x.id} className={`h-2 w-8 rounded-full ${r ? (passing(r.grade) ? 'bg-emerald-400' : 'bg-rose-400') : k === i ? 'bg-ore-300' : 'bg-white/[0.12]'}`} title={r ? GRADE_LABEL[r.grade] : undefined} />; })}</span></div>
      <h2 className="font-display text-2xl text-ink-100">{p.title}</h2>
      <DrillView key={p.id} drill={p.drill} onFinish={(r) => setResults((x) => [...x, { id: p.id, grade: r.grade }])} compact />
      {done && <div className="flex items-center justify-between"><span className={`font-display text-xl ${gradeTone(results[i].grade)}`}>{GRADE_LABEL[results[i].grade]}</span><button className="btn-primary" onClick={() => { if (i + 1 < ps.length) setI(i + 1); else props.onDone(results); }}>{i + 1 < ps.length ? 'Next' : 'Finish'}<Icon name="arrow-right" size={16} /></button></div>}
    </div>
  );
}
