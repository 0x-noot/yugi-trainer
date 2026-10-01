import { useMemo, useState } from 'react';
import type { Difficulty, JudgeQuestion, JudgeRespondDrill, JudgeTopic } from '../../content/types';
import { composeJudgeSession, dueJudge, DIFFICULTY_LABEL, DIFFICULTY_RATING, gradeRespond, judgeAccuracy, judgeStats, recordJudgeAnswer, topicLabel, TOPICS, type JudgeMode, type RespondAnswer } from '../../judge/bank';
import { respondDrill, respondStart } from '../../judge/respond';
import { buildBoard } from '../../puzzles/board';
import { useStore, eloDelta } from '../store';
import { href } from '../router';
import { CheckView, JudgeCallBox, SourcesLine } from './CurriculumParts';
import { Playmat, Hand } from '../components/Playmat';
import { CardTile } from '../components/CardTile';
import { Icon, type IconName } from '../components/Icon';
import { BackLink, PageHeader, Section, Segmented, Track } from '../components/ui';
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
  const modes: [JudgeMode, string, string, IconName][] = [['mixed', 'Mixed session', 'Quiz questions and response drills, 10 at a time.', 'layers'], ['quiz', 'Rulings quiz', 'Multiple choice, with the ruling and its source.', 'book'], ['respond', 'Can I respond?', 'A board, their action, your cards: which can you activate, and which actually stop it?', 'zap'], ['review', `Review missed (${due.length})`, 'Questions you got wrong, on a spaced schedule.', 'refresh']];
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Judge Trainer" title="Rulings that win games" art="verdict-of-anubis"
        subtitle={'Every answer cites card text, the rulebook or a Konami ruling. Unsettled rulings are marked "judge call" with both readings. Missed questions come back for review.'}>
        <div className="mt-4 flex flex-wrap gap-2 text-sm"><span className="chip-gold tabular-nums">{acc.pct}% accuracy</span><span className="chip tabular-nums">{acc.answered} answered</span><span className={due.length ? 'chip-lapis' : 'chip'}>{due.length} review{due.length === 1 ? '' : 's'} due</span></div>
      </PageHeader>
      <div className="space-y-2.5">
        <Segmented label="Topic" scroll value={topic} onChange={(v) => setTopic(v as JudgeTopic | '')} options={[{ value: '' as string, label: 'All topics' }, ...TOPICS.map((t) => ({ value: t.id as string, label: t.label }))]} />
        <Segmented label="Difficulty" tone="gold" size="sm" value={difficulty} onChange={(v) => setDifficulty(v as Difficulty | 0)} options={([0, 1, 2, 3] as const).map((d) => ({ value: d as number, label: d ? DIFFICULTY_LABEL[d] : 'Any difficulty' }))} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {modes.map(([m, t, d, ic], i) => {
          const disabled = m === 'review' && !Object.values(judge.answers).some((a) => !a.lastCorrect) && !due.length;
          return (
            <button key={m} className="tile rise flex flex-col items-start p-5 disabled:pointer-events-none disabled:opacity-50" style={{ ['--i' as string]: i }} disabled={disabled} onClick={() => start(m)}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06] text-sand-400"><Icon name={ic} size={20} /></span>
              <span className="mt-3 font-display text-xl text-ink-100">{t}</span>
              <span className="mt-1 text-sm leading-snug text-ink-300">{d}</span>
            </button>
          );
        })}
      </div>
      <Section eyebrow="Mastery" title="Progress by topic">
        <div className="panel divide-y divide-white/[0.06] p-2">
          {stats.map((t) => (
            <div key={t.topic} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-3 py-3 sm:grid-cols-[14rem_minmax(0,1fr)_7rem]">
              <span className="truncate text-sm font-medium text-ink-100">{topicLabel(t.topic)}</span>
              <span className="text-right text-xs tabular-nums text-ink-400 sm:order-last">{t.mastered}/{t.total} · {t.answered ? Math.round((t.correct / t.answered) * 100) : 0}%</span>
              <Track value={t.mastered / Math.max(1, t.total)} tone="sky" className="col-span-2 sm:col-span-1" label={`${topicLabel(t.topic)} mastery`} />
            </div>
          ))}
        </div>
        <div className="mt-2 px-1 text-xs text-ink-400">Mastered = last answer correct and no review due.</div>
      </Section>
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
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><BackLink to="judge" label="Judge Trainer" onClick={props.onQuit} /><span className="chip chip-sm">{topicLabel(q.topic)} · {DIFFICULTY_LABEL[q.difficulty]} · <span className="tabular-nums">{props.idx + 1}/{props.total}</span></span></div>
      <Track value={(props.idx + (answered !== null ? 1 : 0)) / props.total} tone="gold" label="Session progress" />
      {q.judgeCall && <div className="flex gap-2 rounded-2xl bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-100 shadow-[0_0_0_1px_rgb(var(--amber-400)/0.35)]"><Icon name="scale" size={17} className="mt-0.5 text-amber-300" /><span><b>Judge call:</b> this ruling is not settled by a source we have. The answer is the safer reading; both readings are explained after you answer.</span></div>}
      {q.kind === 'mc'
        ? <CheckView q={{ ...q, sources: q.sources, judgeCallReadings: q.judgeCallReadings }} eyebrow="Ruling" onAnswer={(ok) => record(ok)} />
        : <RespondView q={q} onAnswer={record} />}
      {answered !== null && <div className="flex justify-end"><button className="btn-primary" onClick={() => props.onNext(answered)}>{props.idx + 1 < props.total ? 'Next' : 'Finish'}<Icon name="arrow-right" size={16} /></button></div>}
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
  const YN = (p: { on: boolean | null | undefined; onSet: (v: boolean) => void; disabled?: boolean; label: string }) => (
    <div className="inline-grid grid-cols-2 gap-0.5 rounded-lg bg-white/[0.04] p-0.5 shadow-[0_0_0_1px_var(--hairline)]" role="radiogroup" aria-label={p.label}>
      {[true, false].map((v) => <button key={String(v)} role="radio" aria-checked={p.on === v} disabled={p.disabled} onClick={() => p.onSet(v)} className={`min-h-[36px] min-w-[3rem] rounded-md px-2 text-xs font-semibold transition-colors duration-150 disabled:opacity-40 ${p.on === v ? 'bg-lapis-500 text-on-accent' : 'text-ink-300 hover:bg-white/[0.07]'}`}>{v ? 'Yes' : 'No'}</button>)}
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="panel p-5">
        <div className="eyebrow">Can I respond?</div>
        <p className="mt-2 flex gap-2 text-base text-ink-100"><Icon name="swords" size={18} className="mt-0.5 text-carnelian-300" /><span><span className="font-semibold text-carnelian-200">Opponent</span> {q.declared.action}</span></p>
        {q.board.note && <p className="mt-1 text-sm text-ink-400">{q.board.note}</p>}
      </div>
      {state && !table && <div><Playmat state={state} compact /><Hand state={state} player={0} size="sm" /></div>}
      {table && drill && <div className="panel p-2 sm:p-3"><DrillView drill={drill} showResult={false} compact /></div>}
      <div className="panel p-4 sm:p-5">
        <div className="space-y-2">
          {q.candidates.map((c) => { const ok = result?.perCard[c.card]; const id = idOfName(c.card); return (
            <div key={c.card} className={`rounded-xl p-2.5 ${result ? (ok ? 'bg-emerald-500/10 shadow-[0_0_0_1px_rgb(var(--emerald-400)/0.4)]' : 'bg-rose-500/10 shadow-[0_0_0_1px_rgb(var(--rose-400)/0.4)]') : 'bg-white/[0.03]'}`}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex min-w-[12rem] flex-1 items-center gap-2.5">{id && <CardTile cardId={id} size="xs" static />}<span><span className="block font-semibold text-ink-100">{c.card}</span><span className="block text-xs text-ink-400">{c.location}</span></span></div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-ink-400">
                  <span className="flex items-center gap-1.5">Activate?<YN label={`Can you activate ${c.card}?`} on={answers[c.card]?.can} disabled={!!result} onSet={(v) => set(c.card, 'can', v)} /></span>
                  <span className="flex items-center gap-1.5">Stops it?<YN label={`Does ${c.card} stop it?`} on={answers[c.card]?.stops} disabled={!!result || answers[c.card]?.can !== true} onSet={(v) => set(c.card, 'stops', v)} /></span>
                </div>
              </div>
              {result && <div className="pop mt-2 text-sm leading-relaxed text-ink-200"><b className={ok ? 'text-emerald-200' : 'text-rose-200'}>{c.canActivate ? (c.stopsIt ? 'Can activate; stops it.' : 'Can activate, but does not stop it.') : 'Cannot be activated.'}</b> {c.why}</div>}
            </div>); })}
        </div>
        {!result && <button className="btn-primary mt-4" disabled={!ready} onClick={check}>Check</button>}
        {result && <div className={`pop mt-4 flex items-center gap-2 font-semibold ${result.correct ? 'text-emerald-300' : 'text-rose-300'}`}><Icon name={result.correct ? 'check' : 'x'} size={18} strokeWidth={2.4} />{result.correct ? 'All correct' : 'Not quite — see each card'}</div>}
        {result && <RichText text={q.explanation} className="mt-2 text-base leading-relaxed text-ink-200" />}
        {result && <JudgeCallBox readings={q.judgeCallReadings} />}
        {result && <SourcesLine sources={q.sources} open />}
        {result && drill && <button className="btn-ghost mt-3" onClick={() => setTable(!table)}><Icon name={table ? 'arrow-left' : 'cards'} size={16} />{table ? 'Back to the board' : 'Try it on the real table'}</button>}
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
      <section className="panel-strong pop relative overflow-hidden p-8 text-center">
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-gold-400/15 to-transparent" aria-hidden />
        <div className="relative"><div className="eyebrow">Session complete</div><div className="mt-3 font-num text-6xl text-gold-300">{right}<span className="text-3xl text-ink-400">/{r.length}</span></div><p className="mx-auto mt-3 max-w-sm text-base text-ink-300">{missed.length ? 'Missed questions come back for review in 10 minutes, then 1, 3, 7 and 21 days.' : 'Clean session. Nothing to review.'}</p></div>
      </section>
      {missed.length > 0 && <div className="panel p-5"><div className="eyebrow">To review</div><ul className="mt-2 space-y-2">{missed.map((q) => <li key={q.id} className="flex gap-2 text-sm leading-snug text-ink-100"><Icon name="refresh" size={15} className="mt-0.5 shrink-0 text-ink-400" />{q.kind === 'mc' ? q.prompt : `Can I respond? ${q.declared.action}`}</li>)}</ul></div>}
      <div className="flex flex-wrap gap-2"><button className="btn-primary" onClick={props.onDone}>Back to the Judge Trainer</button><a className="btn-ghost" href={href('home')}><Icon name="home" size={16} />Home</a></div>
    </div>
  );
}
