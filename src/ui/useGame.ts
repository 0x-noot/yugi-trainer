import { useCallback, useRef, useState } from 'react';
import type { Command, GameState } from '../engine/types';
import { step, answer as answerFn, settle, passivePolicy, type OpponentPolicy, type SettleOptions } from '../engine/driver';
import { useStore } from './store';

export interface GameHook {
  state: GameState;
  history: GameState[];
  move: (cmd: Command) => GameState;
  answer: (v: unknown) => GameState;
  cancel: () => void;
  undo: () => void;
  reset: (s?: GameState) => void;
  actions: number;
  illegal: number;
  setPolicy: (p: OpponentPolicy) => void;
  canUndo: boolean;
}
export interface GameHookOptions {
  /** Free play only: honor Settings → "Auto-pass open windows" (the driver's `autoPassQuick`). Drills never auto-pass. */
  allowAutoPass?: boolean;
}
/** Game state hook. All transitions read the latest state from a ref so they are safe under StrictMode and rapid clicks. */
export function useGame(initial: GameState | (() => GameState), policy: OpponentPolicy = passivePolicy, opts: GameHookOptions = {}): GameHook {
  const pol = useRef(policy);
  const optsRef = useRef(opts); optsRef.current = opts;
  const settleOpts = (): SettleOptions => (optsRef.current.allowAutoPass ? { autoPassQuick: useStore.getState().settings.autoPassQuick } : {});
  const init = useRef<GameState | null>(null);
  if (init.current === null) init.current = settle(typeof initial === 'function' ? (initial as () => GameState)() : initial, pol.current, settleOpts());
  const stateRef = useRef<GameState>(init.current);
  const [state, setStateRaw] = useState<GameState>(init.current);
  const [history, setHistory] = useState<GameState[]>([]);
  const [actions, setActions] = useState(0);
  const [illegal, setIllegal] = useState(0);
  const commit = (s: GameState) => { stateRef.current = s; setStateRaw(s); };
  const move = useCallback((cmd: Command) => {
    const cur = stateRef.current;
    const next = step(cur, cmd, pol.current, settleOpts());
    if (next.lastError) setIllegal((n) => n + 1);
    else { setHistory((h) => [...h.slice(-60), cur]); if (cmd.type !== 'pass' && cmd.type !== 'declineTriggers') setActions((n) => n + 1); }
    commit(next);
    return next;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const answer = useCallback((v: unknown) => {
    const cur = stateRef.current;
    const next = answerFn(cur, v, pol.current, settleOpts());
    if (next.lastError) setIllegal((n) => n + 1);
    commit(next);
    return next;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cancel = useCallback(() => commit({ ...stateRef.current, pending: null, lastError: null }), []);
  const undo = useCallback(() => setHistory((h) => { if (!h.length) return h; const prev = h[h.length - 1]; stateRef.current = prev; setStateRaw(prev); return h.slice(0, -1); }), []);
  const reset = useCallback((s?: GameState) => { if (s) init.current = s; const st = settle(init.current!, pol.current, settleOpts()); commit(st); setHistory([]); setActions(0); setIllegal(0); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const setPolicy = useCallback((p: OpponentPolicy) => { pol.current = p; }, []);
  return { state, history, move, answer, cancel, undo, reset, actions, illegal, setPolicy, canUndo: history.length > 0 };
}
