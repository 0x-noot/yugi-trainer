import { useCallback, useEffect, useRef, useState } from 'react';
import type { Command } from '../../engine/types';
import { stepAI, needsUser, userCommand, userAnswer, cancelPrompt, undo as undoFn, concede as concedeFn, advance, type DuelSession } from '../session';

export interface DuelHook {
  sess: DuelSession;
  /** The opponent is acting (its steps are played out with a short delay so you can follow them). */
  busy: boolean;
  move: (cmd: Command) => void;
  answer: (v: unknown) => void;
  cancel: () => void;
  undo: () => void;
  concede: () => void;
  reset: (s: DuelSession) => void;
  setAutoPass: (m: DuelSession['config']['autoPass']) => void;
  setCoach: (on: boolean) => void;
}
const VISIBLE = new Set(['activate', 'summon', 'attack', 'set', 'battleResult', 'phase', 'destroy']);

/**
 * Drives a Duel session in React: your commands apply at once; the AI's replies are stepped with `delayMs` between
 * visible events (0 = instant). `onChange` fires after every committed change (persistence).
 */
export function useDuel(initial: () => DuelSession, delayMs: number, onChange?: (s: DuelSession) => void): DuelHook {
  const ref = useRef<DuelSession | null>(null);
  if (ref.current === null) ref.current = initial();
  const [sess, setSess] = useState<DuelSession>(ref.current);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changed = useRef(onChange);
  changed.current = onChange;
  const commit = useCallback((s: DuelSession) => { ref.current = s; setSess(s); changed.current?.(s); }, []);

  const pump = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const tick = () => {
      timer.current = null;
      let cur = ref.current!;
      if (delayMs <= 0) { cur = advance(cur); setBusy(false); commit(cur); return; }
      // Play invisible steps (passes, prompt answers) at once; pause after anything the player should see.
      for (let i = 0; i < 80; i++) {
        const before = cur.state.events.length;
        const n = stepAI(cur);
        if (!n) { setBusy(false); commit(cur); return; }
        cur = n;
        if (cur.state.events.slice(before).some((e) => VISIBLE.has(e.t))) break;
      }
      commit(cur);
      if (!needsUser(cur) && !cur.state.result) { setBusy(true); timer.current = setTimeout(tick, delayMs); } else setBusy(false);
    };
    const cur = ref.current!;
    if (!needsUser(cur) && !cur.state.result) { setBusy(true); timer.current = setTimeout(tick, delayMs > 0 ? Math.min(delayMs, 250) : 0); } else setBusy(false);
  }, [delayMs, commit]);

  useEffect(() => { pump(); return () => { if (timer.current) clearTimeout(timer.current); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = useCallback((f: (s: DuelSession) => DuelSession) => {
    if (timer.current) return; // the opponent is acting
    const next = f(ref.current!);
    commit(next);
    if (!next.state.lastError) pump();
  }, [commit, pump]);
  return {
    sess, busy,
    move: (cmd) => act((s) => userCommand(s, cmd)),
    answer: (v) => act((s) => userAnswer(s, v)),
    cancel: () => act(cancelPrompt),
    undo: () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; setBusy(false); } commit(undoFn(ref.current!)); },
    concede: () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; setBusy(false); } commit(concedeFn(ref.current!)); },
    reset: (s) => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } commit(s); pump(); },
    setAutoPass: (m) => { const s = ref.current!; commit({ ...s, config: { ...s.config, autoPass: m } }); pump(); },
    setCoach: (on) => { const s = ref.current!; commit({ ...s, config: { ...s.config, coach: on } }); },
  };
}
