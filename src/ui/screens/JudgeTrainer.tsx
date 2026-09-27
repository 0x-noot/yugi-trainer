import { useMemo, useState } from 'react';
import type { Difficulty, JudgeQuestion, JudgeRespondDrill, JudgeTopic } from '../../content/types';
import { composeJudgeSession, dueJudge, DIFFICULTY_LABEL, DIFFICULTY_RATING, gradeRespond, judgeAccuracy, judgeStats, recordJudgeAnswer, topicLabel, TOPICS, type JudgeMode, type RespondAnswer } from '../../judge/bank';
import { respondDrill, respondStart } from '../../judge/respond';
import { buildBoard } from '../../puzzles/board';
import { useStore, eloDelta } from '../store';
import { href } from '../router';
import { CheckView, JudgeCallBox, SourcesLine } from './CurriculumParts';
import { Playmat, Hand } from '../components/Playmat';
import { CardArt, CardTile } from '../components/CardTile';
import { RichText } from '../components/RichText';
import { DrillView } from './DrillView';
import { idOfName } from '../../tutorials/cardEntries';
import { play } from '../sound';

/** Judge Trainer (#/judge): rulings quizzes and "can I respond?" drills with explanations, sources and spaced repetition. */
export default function JudgeTrainer() {
  const judge = useStore((s) => s.progress.judge);
  const [topic, setTopic] = useState<JudgeTopic | ''>('');
  const [difficulty, setDifficulty] = useState<Difficulty | 0>(0);
  const [session, setSession] = useState<{ qs: JudgeQuestion[]; i: number; results: { id: string; correct: boolean }[] } | null>(null);
  const due = dueJudge(judge);
  const acc = judgeAccuracy(judge);
  const stats = judgeStats(judge);
  const start = (mode: JudgeMode) => {
    const qs = composeJudgeSession(judge, { mode, topic: topic || undefined, difficulty: difficulty || undefined, n: 10 });
    if (qs.length) setSession({ qs, i: 0, results: [] });
  };
  if (session) {
    if (session.i >= session.qs.length) return <Summary session={session} onDone={() => setSession(null)} />;
    const q = session.qs[session.i];
    return <QuestionRunner key={q.id + session.i} q={q} idx={session.i} total={session.qs.length} onNext={(correct) => setSession({ ...session, i: session.i + 1, results: [...session.results, { id: q.id, correct }] })} onQuit={() => setSession(null)} />;
  }
  return (
    <div className="space-y-4">
      <section className="panel-strong relative overflow-hidden rise">
        <CardArt cardId="verdict-of-anubis" className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.4} fade />
        <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/85 to-transparent" />
        <div className="relative p-6">
          <div className="eyebrow">Judge Trainer</div>
          <h1 className="mt-1 font-display text-3xl">Rulings that win games</h1>
          <p className="mt-1 max-w-xl text-base text-moon-200">Every answer cites card text, the rulebook or a Konami ruling. Unsettled rulings are marked "judge call" with both readings. Missed questions come back for review.</p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm"><span className="chip-gold">{acc.pct}% accuracy</span><span className="chip">{acc.answered} answered</span><span className="chip">{due.length} review{due.length === 1 ? '' : 's'} due</span></div>
        </div>
      </section>
      <div className="flex flex-wrap gap-2">{[{ id: '' as const, label: 'All topics' }, ...TOPICS].map((t) => <button key={t.id} className={topic === t.id ? 'chip-luna' : 'chip hover:bg-white/10'} onClick={() => setTopic(t.id as JudgeTopic | '')}>{t.label}</button>)}</div>
      <div className="flex flex-wrap gap-2">{([0, 1, 2, 3] as const).map((d) => <button key={d} className={difficulty === d ? 'chip-gold' : 'chip hover:bg-white/10'} onClick={() => setDifficulty(d)}>{d ? DIFFICULTY_LABEL[d] : 'Any difficulty'}</button>)}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {([['mixed', 'Mixed session', 'Quiz questions and response drills, 10 at a time.'], ['quiz', 'Rulings quiz', 'Multiple choice, with the ruling and its source.'], ['respond', 'Can I respond?', 'A board, their action, your cards: which can you activate, and which actually stop it?'], ['review', `Review missed (${due.length})`, 'Questions you got wrong, on a spaced schedule.']] as [JudgeMode, string, string][]).map(([m, t, d], i) => (
          <button key={m} className="panel rise p-5 text-left transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-glow active:scale-[0.98] disabled:opacity-50" style={{ ['--i' as string]: i }} disabled={m === 'review' && !Object.values(judge.answers).some((a) => !a.lastCorrect) && !due.length} onClick={() => start(m)}><div className="font-display text-xl">{t}</div><div className="mt-1 text-sm text-moon-200">{d}</div></button>
        ))}
      </div>
      <div className="panel p-5">
        <div className="mb-3 font-display text-lg">Progress by topic</div>
        {stats.map((t) => <div key={t.topic} className="flex items-center gap-2 py-1 text-sm"><span className="w-44 shrink-0 truncate text-moon-200">{topicLabel(t.topic)}</span><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-sky-600 to-sky-300" style={{ width: `${Math.round((t.mastered / Math.max(1, t.total)) * 100)}%` }} /></div><span className="w-24 text-right tabular-nums text-moon-300">{t.mastered}/{t.total} · {t.answered ? Math.round((t.correct / t.answered) * 100) : 0}%</span></div>)}
        <div className="mt-2 text-xs text-moon-400">Mastered = last answer correct and no review due.</div>
      </div>
    </div>
  );
}

function QuestionRunner(props: { q: JudgeQuestion; idx: number; total: number; onNext: (correct: boolean) => void; onQuit: () => void }) {
  const { q } = props;
  const update = useStore((s) => s.update);
  const awardBadge = useStore((s) => s.awardBadge);
  const [answered, setAnswered] = useState<boolean | null>(null);
  const record = (correct: boolean) => {
    if (answered !== null) return;
    setAnswered(correct);
    update((p) => {
      p.judge = recordJudgeAnswer(p.judge, q.id, correct);
      p.ratings.rules = (p.ratings.rules ?? 1000) + eloDelta(p.ratings.rules ?? 1000, DIFFICULTY_RATING[q.difficulty], correct ? 1 : 0);
    });
    const a = judgeAccuracy(useStore.getState().progress.judge);
    if (a.answered >= 50 && a.pct >= 80) awardBadge('judge-apprentice');
  };
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center justify-between"><button className="text-sm text-luna-300" onClick={props.onQuit}>← Judge Trainer</button><span className="chip">{topicLabel(q.topic)} · {DIFFICULTY_LABEL[q.difficulty]} · {props.idx + 1}/{props.total}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-gold-500 to-gold-300" style={{ width: `${((props.idx + (answered !== null ? 1 : 0)) / props.total) * 100}%` }} /></div>
      {q.judgeCall && <div className="rounded-xl bg-amber-500/10 px-4 py-2 text-sm text-amber-100 ring-1 ring-amber-400/40">⚖ Judge call: this ruling is not settled by a source we have. The answer is the safer reading; both readings are explained after you answer.</div>}
      {q.kind === 'mc'
        ? <CheckView q={{ ...q, sources: q.sources, judgeCallReadings: q.judgeCallReadings }} eyebrow="Ruling" onAnswer={(ok) => record(ok)} />
        : <RespondView q={q} onAnswer={record} />}
      {answered !== null && <div className="flex justify-end"><button className="btn-primary" onClick={() => props.onNext(answered)}>{props.idx + 1 < props.total ? 'Next →' : 'Finish'}</button></div>}
    </div>
  );
}

function RespondView(props: { q: JudgeRespondDrill; onAnswer: (correct: boolean) => void }) {
  const { q } = props;
  const state = useMemo(() => { try { return respondStart(q) ?? buildBoard(q.board); } catch { return null; } }, [q]);
  const drill = useMemo(() => respondDrill(q), [q]);
  const [answers, setAnswers] = useState<Record<string, RespondAnswer>>({});
  const [result, setResult] = useState<ReturnType<typeof gradeRespond> | null>(null);
  const [table, setTable] = useState(false);
  const set = (card: string, k: 'can' | 'stops', v: boolean) => setAnswers((a) => ({ ...a, [card]: { can: k === 'can' ? v : a[card]?.can ?? null, stops: k === 'stops' ? v : k === 'can' && !v ? null : a[card]?.stops ?? null } }));
  const ready = q.candidates.every((c) => answers[c.card]?.can !== undefined && answers[c.card]?.can !== null && (answers[c.card]!.can === false || answers[c.card]!.stops !== null));
  const check = () => { const r = gradeRespond(q, answers); setResult(r); play(r.correct ? 'good' : 'bad'); props.onAnswer(r.correct); };
  const YN = (p: { on: boolean | null | undefined; v: boolean; onClick: () => void; disabled?: boolean }) => <button disabled={p.disabled} onClick={p.onClick} className={`min-h-[34px] min-w-[3rem] rounded-lg px-2 text-xs font-semibold disabled:opacity-40 ${p.on === p.v ? 'bg-luna-500/30 text-luna-100' : 'bg-white/[0.06] text-moon-300'}`}>{p.v ? 'Yes' : 'No'}</button>;
  return (
    <div className="space-y-3">
      <div className="panel-strong p-5">
        <div className="eyebrow">Can I respond?</div>
        <p className="mt-1 text-base text-moon-100"><span className="font-semibold text-rose-200">Opponent</span> {q.declared.action}</p>
        {q.board.note && <p className="mt-1 text-sm text-moon-300">{q.board.note}</p>}
      </div>
      {state && !table && <div><Playmat state={state} compact /><Hand state={state} player={0} size="sm" /></div>}
      {table && drill && <div className="panel p-2"><DrillView drill={drill} showResult={false} compact /></div>}
      <div className="panel p-4">
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-2 text-sm">
          <span className="label">Your card</span><span className="label text-center">Can activate?</span><span className="label text-center">Stops it?</span>
          {q.candidates.map((c) => { const ok = result?.perCard[c.card]; const id = idOfName(c.card); return (
            <div key={c.card} className="contents">
              <div className={`flex items-center gap-2 rounded-lg p-1 ${result ? (ok ? 'bg-emerald-500/10' : 'bg-rose-500/10') : ''}`}>{id && <CardTile cardId={id} size="xs" static />}<span><span className="block font-medium text-moon-100">{c.card}</span><span className="block text-xs text-moon-400">{c.location}</span>{result && <span className="block text-xs text-moon-200">{c.canActivate ? (c.stopsIt ? 'Can activate; stops it.' : 'Can activate, but does not stop it.') : 'Cannot be activated.'} {c.why}</span>}</span></div>
              <div className="flex gap-1"><YN on={answers[c.card]?.can} v={true} disabled={!!result} onClick={() => set(c.card, 'can', true)} /><YN on={answers[c.card]?.can} v={false} disabled={!!result} onClick={() => set(c.card, 'can', false)} /></div>
              <div className="flex gap-1"><YN on={answers[c.card]?.stops} v={true} disabled={!!result || answers[c.card]?.can !== true} onClick={() => set(c.card, 'stops', true)} /><YN on={answers[c.card]?.stops} v={false} disabled={!!result || answers[c.card]?.can !== true} onClick={() => set(c.card, 'stops', false)} /></div>
            </div>); })}
        </div>
        {!result && <button className="btn-primary mt-4" disabled={!ready} onClick={check}>Check</button>}
        {result && <div className={`mt-3 font-semibold ${result.correct ? 'text-emerald-300' : 'text-rose-300'}`}>{result.correct ? '✓ All correct' : '✗ Not quite — see each card'}</div>}
        {result && <RichText text={q.explanation} className="mt-2 text-sm leading-relaxed text-moon-200" />}
        {result && <JudgeCallBox readings={q.judgeCallReadings} />}
        {result && <SourcesLine sources={q.sources} open />}
        {result && drill && <button className="btn-ghost mt-3" onClick={() => setTable(!table)}>{table ? 'Back to the board' : 'Try it on the real table'}</button>}
      </div>
    </div>
  );
}

function Summary(props: { session: { qs: JudgeQuestion[]; results: { id: string; correct: boolean }[] }; onDone: () => void }) {
  const r = props.session.results;
  const right = r.filter((x) => x.correct).length;
  const missed = r.filter((x) => !x.correct).map((x) => props.session.qs.find((q) => q.id === x.id)!);
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="panel-strong pop p-8 text-center"><div className="eyebrow">Session complete</div><div className="mt-2 font-display text-5xl text-gold-300">{right}/{r.length}</div><div className="mt-1 text-moon-300">{missed.length ? 'Missed questions come back for review in 10 minutes, then 1, 3, 7 and 21 days.' : 'Clean session.'}</div></div>
      {missed.length > 0 && <div className="panel p-4"><div className="eyebrow">To review</div>{missed.map((q) => <div key={q.id} className="mt-1 text-sm text-moon-100">{q.kind === 'mc' ? q.prompt : `Can I respond? ${q.declared.action}`}</div>)}</div>}
      <div className="flex gap-2"><button className="btn-primary" onClick={props.onDone}>Back to the Judge Trainer</button><a className="btn-ghost" href={href('home')}>Home</a></div>
    </div>
  );
}
