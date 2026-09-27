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

const SOURCE_KIND: Record<Source['kind'], string> = { 'card-text': 'Card text', rulebook: 'Rulebook', 'rules-digest': 'Rules digest', 'konami-faq': 'Konami FAQ', 'konami-qa': 'Konami Q&A', 'meta-map': 'Meta map', 'player-guide': 'Player guide', research: 'Research', psct: 'PSCT' };

export function SourcesLine(props: { sources?: Source[]; open?: boolean }) {
  const [open, setOpen] = useState(props.open ?? false);
  if (!props.sources?.length) return null;
  return (
    <div className="mt-2 text-xs text-moon-400">
      <button className="underline decoration-dotted underline-offset-2 hover:text-moon-200" onClick={() => setOpen(!open)}>Sources ({props.sources.length})</button>
      {open && <ul className="mt-1 space-y-1">{props.sources.map((s, i) => <li key={i}><span className="text-moon-300">{SOURCE_KIND[s.kind]}</span> · {s.ref}{s.quote ? <span className="italic text-moon-300"> — “{s.quote}”</span> : null}</li>)}</ul>}
    </div>
  );
}

export function JudgeCallBox(props: { readings?: JudgeCallReadings }) {
  if (!props.readings) return null;
  return (
    <div className="mt-3 rounded-xl bg-amber-500/10 p-3 text-sm ring-1 ring-amber-400/40">
      <div className="eyebrow !text-amber-300">⚖ Judge call — both readings</div>
      <div className="mt-1 text-moon-100"><span className="font-semibold">A:</span> {props.readings.readingA}</div>
      <div className="mt-1 text-moon-100"><span className="font-semibold">B:</span> {props.readings.readingB}</div>
      <div className="mt-1 text-amber-100"><span className="font-semibold">At the table:</span> {props.readings.practical}</div>
    </div>
  );
}

export function CardRow(props: { names: string[]; onInspect?: (id: string) => void; size?: 'sm' | 'md' | 'lg' }) {
  const ids = props.names.map((n) => idOfName(n)).filter((x): x is string => !!x);
  if (!ids.length) return null;
  return <div className="flex flex-wrap gap-2">{ids.map((id, i) => <div key={`${id}${i}`} className="rise" style={{ ['--i' as string]: i }}><CardTile cardId={id} size={props.size ?? 'md'} onClick={props.onInspect ? () => props.onInspect!(id) : undefined} static={!props.onInspect} /></div>)}</div>;
}

export function ExplainerView(props: { b: ExplainerBlock; onInspect?: (id: string) => void }) {
  const { b } = props;
  return (
    <section className="space-y-2">
      <h2 className="font-display text-xl text-luna-200">{b.heading}</h2>
      {b.body.split(/\n\n+/).map((para, i) => <RichText key={i} text={para} className="text-base leading-relaxed text-moon-100/95" />)}
      {b.example && <div className="rounded-2xl bg-emerald-500/10 px-4 py-3 ring-1 ring-emerald-400/40"><div className="eyebrow !text-emerald-300">Example</div><RichText text={b.example} className="mt-1 text-base leading-relaxed text-moon-100/95" /></div>}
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
    <div className="panel-strong p-5">
      <div className="eyebrow">{props.eyebrow ?? '✎ Check yourself'}{props.solved && !checked ? ' · ✓ solved before' : ''}{q.multi ? ' · pick all that apply' : ''}</div>
      <RichText text={q.prompt} className="mt-1 font-display text-lg leading-snug" />
      <div className="mt-3 space-y-2">
        {q.options.map((o) => {
          const sel = picked.includes(o.id);
          const cls = checked ? (o.correct ? (sel ? 'bg-emerald-500/15 ring-1 ring-emerald-400' : 'ring-1 ring-emerald-400/60') : sel ? 'bg-rose-500/15 ring-1 ring-rose-400' : 'bg-white/[0.03]') : sel ? 'bg-luna-500/20 ring-1 ring-luna-400/60' : 'bg-white/[0.05] hairline hover:bg-white/[0.09]';
          return <button key={o.id} disabled={checked} onClick={() => click(o.id)} className={`block w-full rounded-xl px-4 py-3 text-left text-base transition-[background-color,box-shadow] active:scale-[0.99] ${cls}`}>{q.multi && <span className="mr-2 text-moon-400">{sel ? '☑' : '☐'}</span>}{o.text}{checked && <span className="mt-1 block text-sm text-moon-300">{o.why}</span>}</button>;
        })}
      </div>
      {q.multi && !checked && <button className="btn-primary mt-3" disabled={!picked.length} onClick={() => submit(picked)}>Check</button>}
      {checked && <div className={`mt-3 font-semibold ${isRight ? 'text-emerald-300' : 'text-rose-300'}`}>{isRight ? '✓ Correct' : '✗ Not quite'}</div>}
      {checked && q.explanation && <RichText text={q.explanation} className="mt-2 text-sm leading-relaxed text-moon-200" />}
      {checked && <JudgeCallBox readings={q.judgeCallReadings} />}
      {checked && <SourcesLine sources={q.sources} />}
      {checked && !isRight && <button className="btn-ghost mt-3" onClick={() => { setPicked([]); setChecked(false); }}>Try again</button>}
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
      <div className="panel p-4">
        <div className="eyebrow">🎯 On the table{best ? ` · best: ${GRADE_LABEL[best]}` : ''}</div>
        <h3 className="mt-1 font-display text-xl">{sc.title}</h3>
        {sc.board.note && <p className="mt-1 text-sm text-moon-300">{sc.board.note}</p>}
        {sc.trigger && <p className="mt-2 text-base text-moon-100"><span className="font-semibold text-rose-200">Opponent:</span> {sc.trigger.action}</p>}
        <p className="mt-2 text-base text-moon-100"><span className="font-semibold text-luna-200">Your task:</span> {sc.learnerTask}</p>
      </div>
      {unsupported ? <DecisionTable key={key} sc={sc} reason={unsupported} onFinish={finish} /> : <DrillView key={key} drill={drill!} guided={!best} onFinish={finish} compact />}
      {result && (
        <div className={`panel-strong pop p-4 ring-1 ${gradeRing(result.grade)}`}>
          <div className="eyebrow">Debrief</div>
          <RichText text={sc.debrief} className="mt-1 text-base leading-relaxed text-moon-100" />
          <div className="mt-3 space-y-2">{sc.expected.map((x, i) => <div key={i} className="rounded-lg bg-white/[0.03] px-3 py-2 text-sm"><span className={`font-semibold ${gradeTone(x.grade)}`}>{GRADE_LABEL[x.grade]}</span> · <span className="text-moon-100">{x.card ? `${x.card}: ` : ''}{x.action}</span><div className="text-moon-300">{x.why}</div></div>)}</div>
          <SourcesLine sources={sc.sources} />
          <button className="btn-ghost mt-3" onClick={() => { setResult(null); setKey((k) => k + 1); }}>Play it again</button>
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
      <div className="rounded-xl bg-amber-500/10 px-4 py-2 text-sm text-amber-100 ring-1 ring-amber-400/40">{props.reason}</div>
      {state && <div><Playmat state={state} compact /><Hand state={state} player={0} size="md" /></div>}
      <div className="panel p-4">
        <div className="font-display text-lg">What do you do?</div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {sc.expected.map((x, i) => (
            <button key={i} disabled={picked !== null} onClick={() => { setPicked(i); props.onFinish({ grade: x.grade, why: x.why, text: x.card ? `${x.card}: ${x.action}` : x.action, outcomeId: String(i), hints: 0, illegal: 0, ms: 0 }); }}
              className={`rounded-xl p-3 text-left text-sm ${picked === i ? `ring-1 ${gradeRing(x.grade)} bg-white/[0.06]` : 'bg-white/[0.05] hairline hover:bg-white/[0.09]'}`}>
              <span className="font-medium text-moon-100">{x.card ? `${x.card}: ` : ''}{x.action}</span>
              {picked !== null && <span className="mt-1 block text-xs"><span className={gradeTone(x.grade)}>{GRADE_LABEL[x.grade]}</span> — {x.why}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
export type { CheckQuestion };
