import { useMemo, useState } from 'react';
import type { CheckQuestion, ChoiceOption, ExplainerBlock, JudgeCallReadings, Source, TableScenario } from '../../content/types';
import { RichText } from '../components/RichText';
import { CardTile } from '../components/CardTile';
import { Playmat, Hand } from '../components/Playmat';
import { idOfName } from '../../tutorials/cardEntries';
import { TABLE_DRILLS } from '../../tutorials/tableDrills';
import { buildBoard } from '../../puzzles/board';
import { useStore } from '../store';
import { betterGrade } from '../../progression/curriculum';
import type { Grade } from '../../puzzles/types';
import { GRADE_LABEL } from '../../puzzles/engine';
import { DrillView, gradeTone, gradeRing, type DrillResult } from './DrillView';
import { play } from '../sound';
import { Icon } from '../components/Icon';

const SOURCE_KIND: Record<Source['kind'], string> = { 'card-text': 'Card text', rulebook: 'Rulebook', 'rules-digest': 'Rules digest', 'konami-faq': 'Konami FAQ', 'konami-qa': 'Konami Q&A', 'meta-map': 'Meta map', 'player-guide': 'Player guide', research: 'Research', psct: 'PSCT' };

export function SourcesLine(props: { sources?: Source[]; open?: boolean }) {
  const [open, setOpen] = useState(props.open ?? false);
  if (!props.sources?.length) return null;
  return (
    <div className="mt-3 text-xs text-ink-400">
      <button className="inline-flex min-h-[32px] items-center gap-1 rounded-lg font-medium hover:text-ink-200" onClick={() => setOpen(!open)} aria-expanded={open}><Icon name="book" size={14} />Sources ({props.sources.length})<Icon name={open ? 'chevron-up' : 'chevron-down'} size={14} /></button>
      {open && <ul className="pop mt-1 space-y-1.5 border-l border-white/[0.1] pl-3">{props.sources.map((s, i) => <li key={i} className="leading-relaxed"><span className="font-semibold text-ink-300">{SOURCE_KIND[s.kind]}</span> · {s.ref}{s.quote ? <span className="italic text-ink-300"> — “{s.quote}”</span> : null}</li>)}</ul>}
    </div>
  );
}

export function JudgeCallBox(props: { readings?: JudgeCallReadings }) {
  if (!props.readings) return null;
  return (
    <div className="mt-3 rounded-2xl bg-amber-500/10 p-4 text-sm leading-relaxed shadow-[inset_3px_0_0_rgb(var(--amber-400)),0_0_0_1px_rgb(var(--amber-400)/0.3)]">
      <div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-amber-300"><Icon name="scale" size={14} />Judge call — both readings</div>
      <div className="mt-2 text-ink-100"><span className="font-semibold">Reading A:</span> {props.readings.readingA}</div>
      <div className="mt-1.5 text-ink-100"><span className="font-semibold">Reading B:</span> {props.readings.readingB}</div>
      <div className="mt-2 text-amber-100"><span className="font-semibold">At the table:</span> {props.readings.practical}</div>
    </div>
  );
}

export function CardRow(props: { names: string[]; onInspect?: (id: string) => void; size?: 'sm' | 'md' | 'lg' }) {
  const ids = props.names.map((n) => idOfName(n)).filter((x): x is string => !!x);
  if (!ids.length) return null;
  return <div className="flex flex-wrap gap-2.5">{ids.map((id, i) => <div key={`${id}${i}`} className="rise" style={{ ['--i' as string]: i }}><CardTile cardId={id} size={props.size ?? 'md'} onClick={props.onInspect ? () => props.onInspect!(id) : undefined} static={!props.onInspect} /></div>)}</div>;
}

export function ExplainerView(props: { b: ExplainerBlock; onInspect?: (id: string) => void }) {
  const { b } = props;
  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl leading-snug text-ink-100">{b.heading}</h2>
      {b.body.split(/\n\n+/).map((para, i) => <RichText key={i} text={para} className="text-base leading-[1.7] text-ink-200" />)}
      {b.example && <div className="rounded-2xl bg-emerald-500/10 px-4 py-3 shadow-[inset_3px_0_0_rgb(var(--emerald-400)),0_0_0_1px_rgb(var(--emerald-400)/0.25)]"><div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-emerald-300"><Icon name="eye" size={14} />Example</div><RichText text={b.example} className="mt-1 text-base leading-relaxed text-ink-100" /></div>}
      {b.cards?.length ? <CardRow names={b.cards} onInspect={props.onInspect} /> : null}
      <SourcesLine sources={b.sources} />
    </section>
  );
}

/** A check question (single or multi answer) with per-option explanations. */
export function CheckView(props: { q: { prompt: string; options: ChoiceOption[]; multi?: boolean; explanation?: string; sources?: Source[]; judgeCallReadings?: JudgeCallReadings }; onAnswer?: (correct: boolean, picked: string[]) => void; eyebrow?: string; solved?: boolean }) {
  const { q } = props;
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const correctIds = q.options.filter((o) => o.correct).map((o) => o.id);
  const isRight = checked && picked.length === correctIds.length && picked.every((x) => correctIds.includes(x));
  const submit = (ids: string[]) => {
    setChecked(true);
    const ok = ids.length === correctIds.length && ids.every((x) => correctIds.includes(x));
    play(ok ? 'good' : 'bad');
    props.onAnswer?.(ok, ids);
  };
  const click = (id: string) => {
    if (checked) return;
    if (!q.multi) { setPicked([id]); submit([id]); return; }
    setPicked((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  };
  return (
    <div className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2"><span className="eyebrow">{props.eyebrow ?? 'Check yourself'}</span>{props.solved && !checked && <span className="chip-good chip-sm"><Icon name="check" size={12} />solved before</span>}{q.multi && <span className="chip chip-sm">pick all that apply</span>}</div>
      <RichText text={q.prompt} className="mt-2 font-display text-xl leading-snug text-ink-100" />
      <div className="mt-4 space-y-2" role={q.multi ? 'group' : 'radiogroup'}>
        {q.options.map((o) => {
          const sel = picked.includes(o.id);
          const cls = checked ? (o.correct ? (sel ? 'option-right' : 'option-right-soft') : sel ? 'option-wrong' : 'opacity-70') : sel ? 'option-selected' : '';
          return (
            <button key={o.id} disabled={checked} onClick={() => click(o.id)} role={q.multi ? 'checkbox' : 'radio'} aria-checked={sel} className={`option flex items-start gap-3 ${cls}`}>
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center ${q.multi ? 'rounded-md' : 'rounded-full'} ${checked && o.correct ? 'bg-emerald-500 text-on-accent' : checked && sel ? 'bg-rose-500 text-on-accent' : sel ? 'bg-lapis-500 text-on-accent' : 'shadow-[inset_0_0_0_1.5px_var(--hairline-strong)]'}`}>{checked && o.correct ? <Icon name="check" size={13} strokeWidth={2.6} /> : checked && sel ? <Icon name="x" size={13} strokeWidth={2.6} /> : sel ? <Icon name="check" size={13} strokeWidth={2.6} /> : null}</span>
              <span className="min-w-0"><span className="block">{o.text}</span>{checked && <span className="mt-1 block text-sm leading-relaxed text-ink-300">{o.why}</span>}</span>
            </button>
          );
        })}
      </div>
      {q.multi && !checked && <button className="btn-primary mt-4" disabled={!picked.length} onClick={() => submit(picked)}>Check</button>}
      {checked && <div className={`pop mt-4 flex items-center gap-2 font-semibold ${isRight ? 'text-emerald-300' : 'text-rose-300'}`}><Icon name={isRight ? 'check' : 'x'} size={18} strokeWidth={2.4} />{isRight ? 'Correct' : 'Not quite'}</div>}
      {checked && q.explanation && <RichText text={q.explanation} className="mt-2 text-base leading-relaxed text-ink-200" />}
      {checked && <JudgeCallBox readings={q.judgeCallReadings} />}
      {checked && <SourcesLine sources={q.sources} />}
      {checked && !isRight && <button className="btn-ghost mt-3" onClick={() => { setPicked([]); setChecked(false); }}><Icon name="refresh" size={16} />Try again</button>}
    </div>
  );
}

/** Record a drill result in the curriculum progress. */
export function useRecordDrill() {
  const update = useStore((s) => s.update);
  return (id: string, grade: Grade) => update((p) => {
    const r = p.curriculum.drills[id];
    p.curriculum.drills[id] = { best: r ? betterGrade(r.best, grade) : grade, last: grade, at: Date.now(), attempts: (r?.attempts ?? 0) + 1 };
  });
}

/** A Ground School / Academy table scenario: interactive on the engine (or a decision while the engine lacks support). */
export function TableExercise(props: { sc: TableScenario; onDone?: (g: Grade) => void }) {
  const { sc } = props;
  const drill = TABLE_DRILLS[sc.id];
  const unsupported = drill?.unsupported?.() ?? (drill ? null : 'No engine drill for this table.');
  const best = useStore((s) => s.progress.curriculum.drills[sc.id]?.best);
  const record = useRecordDrill();
  const [result, setResult] = useState<DrillResult | null>(null);
  const [key, setKey] = useState(0);
  const finish = (r: DrillResult) => { setResult(r); record(sc.id, r.grade); props.onDone?.(r.grade); };
  return (
    <div className="space-y-3">
      <div className="panel p-5">
        <div className="flex flex-wrap items-center gap-2"><span className="eyebrow">On the table</span>{best && <span className={`chip chip-sm ${gradeTone(best)}`}>best: {GRADE_LABEL[best]}</span>}</div>
        <h3 className="mt-1 font-display text-xl text-ink-100">{sc.title}</h3>
        {sc.board.note && <p className="mt-1 text-sm text-ink-400">{sc.board.note}</p>}
        {sc.trigger && <p className="mt-3 flex gap-2 text-base text-ink-100"><Icon name="swords" size={18} className="mt-0.5 text-carnelian-300" /><span><span className="font-semibold text-carnelian-200">Opponent:</span> {sc.trigger.action}</span></p>}
        <p className="mt-2 flex gap-2 text-base text-ink-100"><Icon name="target" size={18} className="mt-0.5 text-lapis-300" /><span><span className="font-semibold text-lapis-200">Your task:</span> {sc.learnerTask}</span></p>
      </div>
      {unsupported ? <DecisionTable key={key} sc={sc} reason={unsupported} onFinish={finish} /> : <DrillView key={key} drill={drill!} guided={!best} onFinish={finish} compact />}
      {result && (
        <div className={`panel-strong pop p-5 ring-1 ${gradeRing(result.grade)}`}>
          <div className="eyebrow">Debrief</div>
          <RichText text={sc.debrief} className="mt-1 text-base leading-relaxed text-ink-100" />
          <div className="mt-3 space-y-2">{sc.expected.map((x, i) => <div key={i} className="rounded-xl bg-white/[0.04] px-3 py-2.5 text-sm shadow-[0_0_0_1px_var(--hairline)]"><span className={`font-semibold ${gradeTone(x.grade)}`}>{GRADE_LABEL[x.grade]}</span> · <span className="text-ink-100">{x.card ? `${x.card}: ` : ''}{x.action}</span><div className="mt-0.5 text-ink-300">{x.why}</div></div>)}</div>
          <SourcesLine sources={sc.sources} />
          <button className="btn-ghost mt-3" onClick={() => { setResult(null); setKey((k) => k + 1); }}><Icon name="refresh" size={16} />Play it again</button>
        </div>
      )}
    </div>
  );
}

/** Fallback when the engine cannot run a table faithfully yet: the real board, answered as a decision. */
function DecisionTable(props: { sc: TableScenario; reason: string; onFinish: (r: DrillResult) => void }) {
  const { sc } = props;
  const state = useMemo(() => { try { return buildBoard(sc.board); } catch { return null; } }, [sc]);
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="space-y-3">
      <div className="flex gap-2 rounded-xl bg-amber-500/10 px-4 py-2.5 text-sm text-amber-100 shadow-[0_0_0_1px_rgb(var(--amber-400)/0.35)]"><Icon name="info" size={16} className="mt-0.5" />{props.reason}</div>
      {state && <div><Playmat state={state} compact /><Hand state={state} player={0} /></div>}
      <div className="panel p-5">
        <div className="font-display text-xl text-ink-100">What do you do?</div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {sc.expected.map((x, i) => (
            <button key={i} disabled={picked !== null} onClick={() => { setPicked(i); props.onFinish({ grade: x.grade, why: x.why, text: x.card ? `${x.card}: ${x.action}` : x.action, outcomeId: String(i), hints: 0, illegal: 0, ms: 0 }); }}
              className={`option !text-sm ${picked === i ? `ring-1 ${gradeRing(x.grade)}` : ''}`}>
              <span className="font-medium text-ink-100">{x.card ? `${x.card}: ` : ''}{x.action}</span>
              {picked !== null && <span className="mt-1 block text-xs"><span className={gradeTone(x.grade)}>{GRADE_LABEL[x.grade]}</span> — {x.why}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
export type { CheckQuestion };
