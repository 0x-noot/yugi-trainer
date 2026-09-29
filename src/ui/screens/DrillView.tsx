import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Command, GameState } from '../../engine/types';
import { drillAnswer, drillComplete, drillMove, gradeDrill, replay, startDrill, type EngineDrill } from '../../puzzles/drill';
import type { Grade } from '../../puzzles/types';
import { GRADE_LABEL } from '../../puzzles/engine';
import { GameTable, type CoachMessage, type Hint } from '../components/GameTable';
import { Icon, type IconName } from '../components/Icon';

export interface DrillResult { grade: Grade; why: string; text: string; outcomeId: string | null; hints: number; illegal: number; ms: number }

/** Game-state hook for an engine drill (scripted opponent, undo, reset). */
export function useDrill(d: EngineDrill) {
  const init = useRef<GameState | null>(null);
  if (init.current === null) init.current = startDrill(d);
  const ref = useRef<GameState>(init.current);
  const [state, setState] = useState<GameState>(init.current);
  const [history, setHistory] = useState<GameState[]>([]);
  const [illegal, setIllegal] = useState(0);
  const commit = (s: GameState) => { ref.current = s; setState(s); };
  const move = useCallback((cmd: Command) => { const cur = ref.current; const next = drillMove(cur, cmd, d); if (next.lastError) setIllegal((n) => n + 1); else setHistory((h) => [...h.slice(-60), cur]); commit(next); }, [d]);
  const answer = useCallback((v: unknown) => { const next = drillAnswer(ref.current, v, d); if (next.lastError) setIllegal((n) => n + 1); commit(next); }, [d]);
  const cancel = useCallback(() => commit({ ...ref.current, pending: null, lastError: null }), []);
  const undo = useCallback(() => setHistory((h) => { if (!h.length) return h; const prev = h[h.length - 1]; commit(prev); return h.slice(0, -1); }), []);
  // The position the learner starts from (updated on reset): some drills open in a state that already looks
  // "finished" (their Summon happened, you hold priority in an open window), so grading waits for the learner to act.
  const start = useRef<GameState>(init.current);
  const reset = useCallback((s?: GameState) => { const n = s ?? startDrill(d); start.current = n; commit(n); setHistory([]); setIllegal(0); }, [d]);
  return { state, move, answer, cancel, undo, reset, illegal, canUndo: history.length > 0, startTurn: init.current.turn, atStart: state === start.current };
}

export const gradeTone = (g: Grade) => (g === 'optimal' ? 'text-emerald-300' : g === 'reasonable' ? 'text-sky-300' : g === 'suboptimal' ? 'text-amber-300' : 'text-rose-300');
export const gradeRing = (g: Grade) => (g === 'optimal' ? 'ring-emerald-400/50' : g === 'reasonable' ? 'ring-sky-400/50' : g === 'suboptimal' ? 'ring-amber-400/50' : 'ring-rose-400/50');

/**
 * The learner plays the drill on the real table. When the drill reaches its grading point (or the learner presses
 * Finish), the engine outcome is graded and reported through `onFinish`.
 */
export function DrillView(props: { drill: EngineDrill; guided?: boolean; onFinish?: (r: DrillResult) => void; showResult?: boolean; compact?: boolean; title?: string }) {
  const d = props.drill;
  const g = useDrill(d);
  const started = useRef(Date.now());
  const [hints, setHints] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [finished, setFinished] = useState(false);
  const [result, setResult] = useState<DrillResult | null>(null);
  const [solutionShown, setSolutionShown] = useState(false);
  const [guidedOn, setGuidedOn] = useState(props.guided ?? false);
  const complete = finished || (!g.atStart && drillComplete(g.state, d, g.startTurn));
  useEffect(() => {
    if (!complete || result || solutionShown) return;
    const r = gradeDrill(g.state, d);
    const out: DrillResult = { grade: r.grade, why: r.why, text: r.text, outcomeId: r.outcome?.id ?? null, hints, illegal: g.illegal, ms: Date.now() - started.current };
    setResult(out);
    props.onFinish?.(out);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete]);
  const retry = () => { g.reset(); setFinished(false); setResult(null); setSolutionShown(false); setShowHint(false); started.current = Date.now(); };
  const showSolution = () => { try { const { s } = replay(d); g.reset(s); setSolutionShown(true); } catch { /* solution replay is covered by tests */ } };
  const coach = useMemo(() => {
    const c: CoachMessage[] = [{ category: 'OBJECTIVE', title: d.prompt, body: d.task }];
    if (guidedOn && d.guided?.length) c.push({ category: 'INFO', title: 'Step by step', body: d.guided.map((x, i) => `${i + 1}. ${x}`).join('\n') });
    if (showHint && d.hint) c.push({ category: 'STRATEGY', title: 'Hint', body: d.hint });
    if (g.state.lastError) c.push({ category: 'LEGALITY', title: 'Not allowed', body: g.state.lastError });
    if (solutionShown) c.push({ category: 'CHECKPOINT', title: 'Best line played out', body: 'This is the board after the best line. Open the log tab to read every step.' });
    return c;
  }, [d, guidedOn, showHint, g.state.lastError, solutionShown]);
  const hint: Hint | null = null;
  const mode = d.complete ?? 'halt';
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Drill controls">
        {!complete && d.hint && <button className="btn-ghost btn-sm" onClick={() => { setShowHint(true); setHints((h) => h + (showHint ? 0 : 1)); }}><Icon name="bulb" size={15} />Hint</button>}
        {!complete && d.guided?.length ? <button className="btn-ghost btn-sm" aria-pressed={guidedOn} onClick={() => setGuidedOn(!guidedOn)}><Icon name="list" size={15} />{guidedOn ? 'Hide steps' : 'Show steps'}</button> : null}
        {!complete && mode !== 'halt' && <button className="btn-primary btn-sm" onClick={() => setFinished(true)}><Icon name="flag" size={15} />Finish</button>}
        {complete && <button className="btn-ghost btn-sm" onClick={showSolution}><Icon name="eye" size={15} />Show the best line on the board</button>}
        <button className="btn-ghost btn-sm" onClick={retry}><Icon name="refresh" size={15} />{complete ? 'Try again' : 'Reset'}</button>
        {g.illegal > 0 && <span className="chip-bad chip-sm tabular-nums">illegal attempts {g.illegal}</span>}
      </div>
      <GameTable state={g.state} onMove={(c) => !complete && g.move(c)} onAnswer={g.answer} onCancelPrompt={g.cancel} coach={coach} hint={hint} onUndo={g.undo} canUndo={g.canUndo && !complete} compact={props.compact} showAllMoves title={props.title} />
      {props.showResult !== false && result && <GradeCard grade={result.grade} title={result.text} body={result.why} />}
    </div>
  );
}

const GRADE_ICON: Record<Grade, IconName> = { optimal: 'sparkle', reasonable: 'check', suboptimal: 'alert', wrong: 'x', illegal: 'ban' };
/** The graded outcome of a drill / puzzle: grade in its color, what happened, why. */
export function GradeCard(props: { grade: Grade; title?: string; body?: string; children?: React.ReactNode }) {
  return (
    <div className={`panel-strong pop p-5 ring-1 ${gradeRing(props.grade)}`} role="status">
      <div className={`flex items-center gap-2 font-display text-2xl ${gradeTone(props.grade)}`}>{props.grade !== 'optimal' && <Icon name={GRADE_ICON[props.grade]} size={22} />}<span>{props.grade === 'optimal' ? '✦ ' : ''}{GRADE_LABEL[props.grade]}</span></div>
      {props.title && <div className="mt-2 text-base font-semibold text-ink-100">{props.title}</div>}
      {props.body && <div className="mt-1 whitespace-pre-line text-base leading-relaxed text-ink-200">{props.body}</div>}
      {props.children}
    </div>
  );
}
