import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Command, GameState } from '../../engine/types';
import { drillAnswer, drillComplete, drillMove, gradeDrill, replay, startDrill, type EngineDrill } from '../../puzzles/drill';
import type { Grade } from '../../puzzles/types';
import { GRADE_LABEL } from '../../puzzles/engine';
import { GameTable, type CoachMessage, type Hint } from '../components/GameTable';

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
  const reset = useCallback((s?: GameState) => { commit(s ?? startDrill(d)); setHistory([]); setIllegal(0); }, [d]);
  return { state, move, answer, cancel, undo, reset, illegal, canUndo: history.length > 0, startTurn: init.current.turn };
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
  const complete = finished || drillComplete(g.state, d, g.startTurn);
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
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {!complete && d.hint && <button className="btn-ghost !py-1" onClick={() => { setShowHint(true); setHints((h) => h + (showHint ? 0 : 1)); }}>💡 Hint</button>}
        {!complete && d.guided?.length ? <button className="btn-ghost !py-1" onClick={() => setGuidedOn(!guidedOn)}>{guidedOn ? 'Hide steps' : 'Show steps'}</button> : null}
        {!complete && mode !== 'halt' && <button className="btn-primary !py-1" onClick={() => setFinished(true)}>Finish</button>}
        {complete && <button className="btn-ghost !py-1" onClick={showSolution}>Show the best line on the board</button>}
        <button className="btn-ghost !py-1" onClick={retry}>{complete ? 'Try again' : 'Reset'}</button>
        {g.illegal > 0 && <span className="chip">illegal attempts {g.illegal}</span>}
      </div>
      <GameTable state={g.state} onMove={(c) => !complete && g.move(c)} onAnswer={g.answer} onCancelPrompt={g.cancel} coach={coach} hint={hint} onUndo={g.undo} canUndo={g.canUndo && !complete} compact={props.compact} showAllMoves title={props.title} />
      {props.showResult !== false && result && (
        <div className={`panel-strong pop p-4 ring-1 ${gradeRing(result.grade)}`}>
          <div className={`font-display text-xl ${gradeTone(result.grade)}`}>{GRADE_LABEL[result.grade]}</div>
          <div className="mt-1 text-sm font-semibold text-moon-100">{result.text}</div>
          <div className="mt-1 whitespace-pre-line text-sm leading-relaxed text-moon-200">{result.why}</div>
        </div>
      )}
    </div>
  );
}
