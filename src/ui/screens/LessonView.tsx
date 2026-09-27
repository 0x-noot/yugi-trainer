import { useState } from 'react';
import { lessonById, lessonChecks, lessonStatus, lessonTables, LESSONS, TRACKS, type Block } from '../../tutorials/lessons';
import { odionEntryByName, idOfName } from '../../tutorials/cardEntries';
import { ExplainerView, CheckView, TableExercise } from './CurriculumParts';
import { useStore } from '../store';
import { navigate, href } from '../router';
import { CardTile } from '../components/CardTile';
import { InspectModal } from '../components/GameTable';
import { ZonePlacementWidget, PsctWidget, RoleQuizWidget, PhaseOrderWidget } from '../components/Widgets';
import PuzzleRunner from './PuzzleRunner';
import { RichText } from '../components/RichText';
import { MatTourWidget, FirstActionWidget } from '../components/OnboardingWidgets';

export default function LessonView(props: { id?: string }) {
  const lesson = lessonById(props.id ?? '');
  const progress = useStore((s) => s.progress);
  const markLesson = useStore((s) => s.markLesson);
  const update = useStore((s) => s.update);
  const [inspect, setInspect] = useState<string | null>(null);
  if (!lesson) return <div>Lesson not found. <a className="text-luna-300 underline" href={href('academy')}>Back to the Academy</a></div>;
  const status = lessonStatus(progress, lesson);
  const track = TRACKS.find((t) => t.id === lesson.track)!;
  const idx = LESSONS.findIndex((l) => l.id === lesson.id);
  const next = LESSONS[idx + 1];
  const blocks = lesson.module ? lesson.module.blocks : lesson.stage!.lessons;
  const checks = lessonChecks(lesson);
  const tables = lessonTables(lesson);
  const solved = new Set(progress.curriculum.checks[lesson.id] ?? []);
  const answer = (qid: string, ok: boolean) => { if (!ok) return; update((p) => { const l = p.curriculum.checks[lesson.id] ?? []; if (!l.includes(qid)) p.curriculum.checks[lesson.id] = [...l, qid]; }); };
  const maybeComplete = () => { const st = lessonStatus(useStore.getState().progress, lesson); if (st.checksDone === st.checks && st.tablesDone === st.tables) markLesson(lesson.id); };
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between"><a href={href('academy')} className="text-sm text-luna-300">← Academy</a><span className="chip">{track.title} · {lesson.order} · ~{lesson.minutes} min</span></div>
      <div>
        <h1 className="font-display text-3xl">{lesson.title}</h1>
        <p className="mt-1 text-base text-moon-200">{lesson.summary}</p>
        {lesson.module && <div className="mt-2 flex flex-wrap gap-1.5">{lesson.module.keyTerms.map((k) => <span key={k} className="chip !min-h-0 !px-2 !py-0.5 text-2xs">{k}</span>)}</div>}
      </div>
      {lesson.stage && lesson.stage.cards.length > 0 && (
        <div className="panel p-4">
          <div className="eyebrow">Cards in this stage · tap to read</div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">{lesson.stage.cards.map((n) => { const e = odionEntryByName(n); const id = idOfName(n); return (
            <button key={n} onClick={() => id && setInspect(id)} className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-2 text-left hairline hover:bg-white/[0.08]">{id && <CardTile cardId={id} size="sm" static />}<span className="min-w-0"><span className="block font-semibold text-moon-100">{n}</span>{e && <span className="block text-xs leading-snug text-moon-300">{e.role}</span>}</span></button>); })}</div>
        </div>
      )}
      {blocks.map((b, i) => <ExplainerView key={i} b={b} onInspect={setInspect} />)}
      {checks.length > 0 && <div className="space-y-3"><h2 className="font-display text-xl">Check yourself</h2>{checks.map((q) => <CheckView key={q.id} q={q} solved={solved.has(q.id)} onAnswer={(ok) => { answer(q.id, ok); if (ok) setTimeout(maybeComplete, 0); }} />)}</div>}
      {tables.length > 0 && <div className="space-y-3"><h2 className="font-display text-xl">On the real table</h2>{tables.map((sc) => <TableExercise key={sc.id} sc={sc} onDone={() => setTimeout(maybeComplete, 0)} />)}</div>}
      <div className="panel sticky bottom-20 flex flex-wrap items-center justify-between gap-2 p-3 lg:bottom-3">
        <div className="text-sm text-moon-300">{status.complete ? '✓ Lesson complete' : `Checks ${status.checksDone}/${status.checks}${status.tables ? ` · tables ${status.tablesDone}/${status.tables}` : ''}`}</div>
        <div className="flex gap-2">
          {!status.complete && <button className="btn-ghost" onClick={() => markLesson(lesson.id)}>Mark complete</button>}
          <button className="btn-primary" onClick={() => { if (next) navigate('lesson', { id: next.id }); else navigate('combo', { line: 'first', level: '1' }); }}>{next ? (next.track !== lesson.track ? `Start ${TRACKS.find((t) => t.id === next.track)!.title} →` : 'Next lesson →') : 'Core Lines Lab →'}</button>
        </div>
      </div>
      {inspect && <InspectModal cardId={inspect} onClose={() => setInspect(null)} />}
    </div>
  );
}

export function BlockView(props: { b: Block; onDone: () => void; onInspect: (id: string) => void }) {
  const { b } = props;
  switch (b.t) {
    case 'p': return <RichText text={b.text} className="text-base leading-relaxed text-moon-100/95" />;
    case 'h': return <h2 className="font-display text-xl text-luna-200">{b.text}</h2>;
    case 'list': return <ul className="list-disc space-y-1.5 pl-5 text-base leading-relaxed text-moon-100/95">{b.items.map((x, i) => <li key={i}><RichText as="span" text={x} /></li>)}</ul>;
    case 'callout': return <div className={`rounded-2xl px-5 py-4 ring-1 ${b.kind === 'rule' ? 'bg-sky-500/10 ring-sky-400/40' : b.kind === 'warn' ? 'bg-amber-500/10 ring-amber-400/40' : 'bg-emerald-500/10 ring-emerald-400/40'}`}><div className={`eyebrow ${b.kind === 'rule' ? '!text-sky-300' : b.kind === 'warn' ? '!text-amber-300' : '!text-emerald-300'}`}>{b.kind === 'rule' ? '📖 Rule' : b.kind === 'warn' ? '⚠ Watch out' : '💡 Tip'}</div><div className="mt-1 font-display text-lg">{b.title}</div><RichText text={b.text} className="mt-1 text-base leading-relaxed text-moon-100/95" /></div>;
    case 'cards': return <div className="panel p-4"><div className="flex flex-wrap gap-3">{b.ids.map((id, i) => <div key={id} className="rise" style={{ ['--i' as string]: i }}><CardTile cardId={id} size="lg" onClick={() => props.onInspect(id)} /></div>)}</div>{b.caption && <div className="mt-2 text-sm text-moon-300">{b.caption} · tap a card to read it</div>}</div>;
    case 'quiz': return <Quiz q={b.q} options={b.options} onDone={props.onDone} />;
    case 'widget':
      if (b.kind === 'zone-placement') return <ZonePlacementWidget onDone={props.onDone} />;
      if (b.kind === 'psct') return <PsctWidget onDone={props.onDone} />;
      if (b.kind === 'role-quiz') return <RoleQuizWidget onDone={props.onDone} />;
      if (b.kind === 'phase-order') return <PhaseOrderWidget onDone={props.onDone} />;
      if (b.kind === 'mat-tour') return <MatTourWidget onDone={props.onDone} />;
      if (b.kind === 'first-action') return <FirstActionWidget onDone={props.onDone} />;
      if (b.kind === 'puzzle' && b.puzzleId) return <div className="panel p-3"><PuzzleRunner id={b.puzzleId} embedded onComplete={props.onDone} /></div>;
      return null;
  }
}
function Quiz(props: { q: string; options: { text: string; correct?: boolean; why: string }[]; onDone: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="panel-strong p-5">
      <div className="eyebrow">✎ Check yourself</div>
      <div className="mt-1 font-display text-lg leading-snug">{props.q}</div>
      <div className="mt-3 space-y-2">{props.options.map((o, i) => <button key={i} disabled={picked !== null} onClick={() => { setPicked(i); if (o.correct) props.onDone(); }} className={`block w-full rounded-xl px-4 py-3 text-left text-base transition-[background-color,box-shadow] active:scale-[0.99] ${picked === i ? (o.correct ? 'bg-emerald-500/15 ring-1 ring-emerald-400' : 'bg-rose-500/15 ring-1 ring-rose-400') : picked !== null && o.correct ? 'ring-1 ring-emerald-400/60' : 'bg-white/[0.05] hairline hover:bg-white/[0.09]'}`}>{o.text}{picked !== null && <span className="mt-1 block text-sm text-moon-300">{o.why}</span>}</button>)}</div>
      {picked !== null && !props.options[picked].correct && <button className="btn-ghost mt-3" onClick={() => setPicked(null)}>Try again</button>}
    </div>
  );
}
