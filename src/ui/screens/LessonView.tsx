import { useMemo, useState } from 'react';
import { lessonById, LESSONS, type Block } from '../../tutorials/lessons';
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
  const markLesson = useStore((s) => s.markLesson);
  const done = useStore((s) => s.progress.lessonsDone);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [inspect, setInspect] = useState<string | null>(null);
  const required = useMemo(() => (lesson ? lesson.blocks.map((b, i) => ({ b, i })).filter(({ b }) => b.t === 'quiz' || b.t === 'widget').map(({ i }) => i) : []), [lesson]);
  if (!lesson) return <div>Lesson not found. <a className="text-luna-300 underline" href={href('academy')}>Back to Academy</a></div>;
  const idx = LESSONS.findIndex((l) => l.id === lesson.id);
  const next = LESSONS[idx + 1];
  const allDone = required.every((i) => completed.has(i));
  const mark = (i: number) => setCompleted((s) => new Set([...s, i]));
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between"><a href={href('academy')} className="text-sm text-luna-300">← Academy</a><span className="chip">Stage {lesson.stage} · ~{lesson.minutes} min</span></div>
      <h1 className="font-display text-3xl">{lesson.title}</h1>
      <p className="text-base text-moon-200">{lesson.summary}</p>
      {lesson.blocks.map((b, i) => <BlockView key={i} b={b} onDone={() => mark(i)} onInspect={setInspect} />)}
      <div className="panel flex flex-wrap items-center justify-between gap-2 p-4">
        <div className="text-sm text-moon-300">{allDone ? 'All exercises done.' : `${required.filter((i) => completed.has(i)).length}/${required.length} exercises completed`}{done.includes(lesson.id) && ' · Lesson already completed'}</div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => { markLesson(lesson.id); }} disabled={!allDone && !done.includes(lesson.id)}>Mark complete</button>
          <button className="btn-primary" onClick={() => { if (allDone) markLesson(lesson.id); if (next) navigate('lesson', { id: next.id }); else navigate('combo', { level: '1' }); }}>{next ? 'Next lesson →' : 'Go to Combo Lab →'}</button>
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
