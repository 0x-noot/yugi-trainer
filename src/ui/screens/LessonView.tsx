import { useState } from 'react';
import { lessonById, lessonChecks, lessonStatus, lessonTables, LESSONS, TRACKS, type Block } from '../../tutorials/lessons';
import { deckEntryByName, idOfName } from '../../tutorials/cardEntries';
import { ExplainerView, CheckView, TableExercise } from './CurriculumParts';
import { useStore } from '../store';
import { navigate, href } from '../router';
import { CardTile } from '../components/CardTile';
import { InspectModal } from '../components/GameTable';
import { ZonePlacementWidget, PsctWidget, RoleQuizWidget, PhaseOrderWidget } from '../components/Widgets';
import PuzzleRunner from './PuzzleRunner';
import { RichText } from '../components/RichText';
import { MatTourWidget, FirstActionWidget } from '../components/OnboardingWidgets';
import { Icon, type IconName } from '../components/Icon';
import { BackLink, EmptyState, Section, Track } from '../components/ui';

export default function LessonView(props: { id?: string }) {
  const lesson = lessonById(props.id ?? '');
  const progress = useStore((s) => s.progress);
  const markLesson = useStore((s) => s.markLesson);
  const update = useStore((s) => s.update);
  const [inspect, setInspect] = useState<string | null>(null);
  if (!lesson) return <EmptyState icon="learn" title="Lesson not found" body="It may have been renamed. Pick it again from the Academy." action={<a className="btn-primary" href={href('academy')}>Back to the Academy</a>} />;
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
  const total = status.checks + status.tables;
  const doneN = status.checksDone + status.tablesDone;
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><BackLink to="academy" label="Academy" /><span className="chip chip-sm">{track.title} · {lesson.order} · ~{lesson.minutes} min</span></div>
        <header className="rise">
          <h1 className="font-display text-3xl leading-tight text-ink-100 sm:text-[2.5rem]">{lesson.title}</h1>
          <p className="mt-2 text-lg leading-relaxed text-ink-300">{lesson.summary}</p>
          {lesson.module && lesson.module.keyTerms.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Key terms">{lesson.module.keyTerms.map((k) => <span key={k} className="chip chip-sm">{k}</span>)}</div>}
        </header>
      </div>
      {lesson.stage && lesson.stage.cards.length > 0 && (
        <Section eyebrow="Cards in this stage" title={<span className="text-xl">Tap a card to read it</span>}>
          <div className="grid gap-2 sm:grid-cols-2">{lesson.stage.cards.map((n) => { const e = deckEntryByName(n); const id = idOfName(n); return (
            <button key={n} onClick={() => id && setInspect(id)} className="tile flex items-start gap-3 p-2.5 text-left">{id && <CardTile cardId={id} size="sm" static />}<span className="min-w-0 py-0.5"><span className="block font-semibold text-ink-100">{n}</span>{e && <span className="mt-0.5 line-clamp-3 block text-sm leading-snug text-ink-300">{e.role}</span>}</span></button>); })}</div>
        </Section>
      )}
      <article className="space-y-8">{blocks.map((b, i) => <ExplainerView key={i} b={b} onInspect={setInspect} />)}</article>
      {checks.length > 0 && <Section eyebrow={`${checks.length} question${checks.length > 1 ? 's' : ''}`} title="Check yourself"><div className="space-y-3">{checks.map((q) => <CheckView key={q.id} q={q} solved={solved.has(q.id)} onAnswer={(ok) => { answer(q.id, ok); if (ok) setTimeout(maybeComplete, 0); }} />)}</div></Section>}
      {tables.length > 0 && <Section eyebrow="Play it" title="On the real table"><div className="space-y-4">{tables.map((sc) => <TableExercise key={sc.id} sc={sc} onDone={() => setTimeout(maybeComplete, 0)} />)}</div></Section>}
      <div className="panel-strong sticky-foot z-20 flex flex-wrap items-center justify-between gap-3 p-2.5 pl-4">
        <div className="flex min-w-[10rem] flex-1 items-center gap-3 text-sm text-ink-300">
          {status.complete ? <span className="flex items-center gap-1.5 font-medium text-emerald-300"><Icon name="check" size={16} />Lesson complete</span> : <><Track value={total ? doneN / total : 0} className="w-20" label="Lesson progress" /><span className="tabular-nums">Checks {status.checksDone}/{status.checks}{status.tables ? ` · tables ${status.tablesDone}/${status.tables}` : ''}</span></>}
        </div>
        <div className="flex gap-2">
          {!status.complete && <button className="btn-quiet btn-sm" onClick={() => markLesson(lesson.id)}>Mark complete</button>}
          <button className={status.complete ? 'btn-ore' : 'btn-primary'} onClick={() => { if (next) navigate('lesson', { id: next.id }); else navigate('combo', { line: 'first', level: '1' }); }}>{next ? (next.track !== lesson.track ? `Start ${TRACKS.find((t) => t.id === next.track)!.title}` : 'Next lesson') : 'Core Lines Lab'}<Icon name="arrow-right" size={16} /></button>
        </div>
      </div>
      {inspect && <InspectModal cardId={inspect} onClose={() => setInspect(null)} />}
    </div>
  );
}

const CALLOUT: Record<string, { icon: IconName; label: string; cls: string; eyebrow: string }> = {
  rule: { icon: 'book', label: 'Rule', cls: 'bg-sky-500/10 shadow-[inset_3px_0_0_rgb(var(--sky-400)),0_0_0_1px_rgb(var(--sky-400)/0.25)]', eyebrow: 'text-sky-300' },
  warn: { icon: 'alert', label: 'Watch out', cls: 'bg-amber-500/10 shadow-[inset_3px_0_0_rgb(var(--amber-400)),0_0_0_1px_rgb(var(--amber-400)/0.25)]', eyebrow: 'text-amber-300' },
  tip: { icon: 'bulb', label: 'Tip', cls: 'bg-emerald-500/10 shadow-[inset_3px_0_0_rgb(var(--emerald-400)),0_0_0_1px_rgb(var(--emerald-400)/0.25)]', eyebrow: 'text-emerald-300' },
};

export function BlockView(props: { b: Block; onDone: () => void; onInspect: (id: string) => void }) {
  const { b } = props;
  switch (b.t) {
    case 'p': return <RichText text={b.text} className="text-base leading-[1.7] text-ink-200" />;
    case 'h': return <h2 className="font-display text-2xl text-ink-100">{b.text}</h2>;
    case 'list': return <ul className="space-y-2 text-base leading-relaxed text-ink-200">{b.items.map((x, i) => <li key={i} className="flex gap-2.5"><span className="mt-[0.6rem] h-1.5 w-1.5 shrink-0 rounded-full bg-crystal-400" /><RichText as="span" text={x} /></li>)}</ul>;
    case 'callout': { const c = CALLOUT[b.kind] ?? CALLOUT.tip; return <div className={`rounded-2xl px-5 py-4 ${c.cls}`}><div className={`flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] ${c.eyebrow}`}><Icon name={c.icon} size={14} />{c.label}</div><div className="mt-1 font-display text-lg text-ink-100">{b.title}</div><RichText text={b.text} className="mt-1 text-base leading-relaxed text-ink-200" /></div>; }
    case 'cards': return <div className="panel p-4"><div className="flex flex-wrap gap-3">{b.ids.map((id, i) => <div key={id} className="rise" style={{ ['--i' as string]: i }}><CardTile cardId={id} size="lg" onClick={() => props.onInspect(id)} /></div>)}</div>{b.caption && <div className="mt-3 text-sm text-ink-400">{b.caption} · tap a card to read it</div>}</div>;
    case 'quiz': return <Quiz q={b.q} options={b.options} onDone={props.onDone} />;
    case 'widget':
      if (b.kind === 'zone-placement') return <ZonePlacementWidget onDone={props.onDone} />;
      if (b.kind === 'psct') return <PsctWidget onDone={props.onDone} />;
      if (b.kind === 'role-quiz') return <RoleQuizWidget onDone={props.onDone} />;
      if (b.kind === 'phase-order') return <PhaseOrderWidget onDone={props.onDone} />;
      if (b.kind === 'mat-tour') return <MatTourWidget onDone={props.onDone} />;
      if (b.kind === 'first-action') return <FirstActionWidget onDone={props.onDone} />;
      if (b.kind === 'puzzle' && b.puzzleId) return <div className="panel p-3 sm:p-4"><PuzzleRunner id={b.puzzleId} embedded onComplete={props.onDone} /></div>;
      return null;
  }
}
function Quiz(props: { q: string; options: { text: string; correct?: boolean; why: string }[]; onDone: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="panel p-5 sm:p-6">
      <div className="eyebrow">Check yourself</div>
      <div className="mt-2 font-display text-xl leading-snug text-ink-100">{props.q}</div>
      <div className="mt-4 space-y-2" role="radiogroup">{props.options.map((o, i) => {
        const cls = picked === i ? (o.correct ? 'option-right' : 'option-wrong') : picked !== null && o.correct ? 'option-right-soft' : '';
        return <button key={i} role="radio" aria-checked={picked === i} disabled={picked !== null} onClick={() => { setPicked(i); if (o.correct) props.onDone(); }} className={`option ${cls}`}>{o.text}{picked !== null && <span className="mt-1 block text-sm text-ink-300">{o.why}</span>}</button>;
      })}</div>
      {picked !== null && <div className={`pop mt-3 flex items-center gap-2 font-semibold ${props.options[picked].correct ? 'text-emerald-300' : 'text-rose-300'}`}><Icon name={props.options[picked].correct ? 'check' : 'x'} size={18} strokeWidth={2.4} />{props.options[picked].correct ? 'Correct' : 'Not quite'}</div>}
      {picked !== null && !props.options[picked].correct && <button className="btn-ghost mt-3" onClick={() => setPicked(null)}><Icon name="refresh" size={16} />Try again</button>}
    </div>
  );
}
