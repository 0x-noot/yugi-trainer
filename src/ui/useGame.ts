import { useCallback, useRef, useState } from 'react';
import type { Command, GameState } from '../engine/types';
import { step, answer as answerFn, settle, passivePolicy, type OpponentPolicy } from '../engine/driver';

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
/** Game state hook. All transitions read the latest state from a ref so they are safe under StrictMode and rapid clicks. */
export function useGame(initial: GameState | (() => GameState), policy: OpponentPolicy = passivePolicy): GameHook {
  const pol = useRef(policy);
  const init = useRef<GameState | null>(null);
  if (init.current === null) init.current = settle(typeof initial === 'function' ? (initial as () => GameState)() : initial, pol.current);
  const stateRef = useRef<GameState>(init.current);
  const [state, setStateRaw] = useState<GameState>(init.current);
  const [history, setHistory] = useState<GameState[]>([]);
  const [actions, setActions] = useState(0);
  const [illegal, setIllegal] = useState(0);
  const commit = (s: GameState) => { stateRef.current = s; setStateRaw(s); };
  const move = useCallback((cmd: Command) => {
    const cur = stateRef.current;
    const next = step(cur, cmd, pol.current);
    if (next.lastError) setIllegal((n) => n + 1);
    else { setHistory((h) => [...h.slice(-60), cur]); if (cmd.type !== 'pass' && cmd.type !== 'declineTriggers') setActions((n) => n + 1); }
    commit(next);
    return next;
  }, []);
  const answer = useCallback((v: unknown) => {
    const cur = stateRef.current;
    const next = answerFn(cur, v, pol.current);
    if (next.lastError) setIllegal((n) => n + 1);
    commit(next);
    return next;
  }, []);
  const cancel = useCallback(() => commit({ ...stateRef.current, pending: null, lastError: null }), []);
  const undo = useCallback(() => setHistory((h) => { if (!h.length) return h; const prev = h[h.length - 1]; stateRef.current = prev; setStateRaw(prev); return h.slice(0, -1); }), []);
  const reset = useCallback((s?: GameState) => { if (s) init.current = s; const st = settle(init.current!, pol.current); commit(st); setHistory([]); setActions(0); setIllegal(0); }, []);
  const setPolicy = useCallback((p: OpponentPolicy) => { pol.current = p; }, []);
  return { state, history, move, answer, cancel, undo, reset, actions, illegal, setPolicy, canUndo: history.length > 0 };
}
