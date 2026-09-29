import { useEffect, useMemo, useRef, useState } from 'react';
import { GameTable, type CoachMessage } from '../../ui/components/GameTable';
import { Segmented, Toggle, ConfirmDialog } from '../../ui/components/ui';
import { useStore } from '../../ui/store';
import { coachHint, turnHints } from '../answers';
import { reviewDuel } from '../review';
import { opponentInfo } from '../opponents';
import type { AutoPass, DuelSession } from '../session';
import { useDuel } from './useDuel';

const DELAY: Record<string, number> = { off: 0, fast: 260, normal: 620 };

/**
 * One duel on the table: GameTable + Duel controls (auto-pass, coach, undo in practice, concede) + live coach hints
 * ("Bottomless Trap Hole could destroy and banish …", Lode's restriction, Bagooska's position). `onChange` persists;
 * `onFinish` fires once when the Duel ends.
 */
export function DuelView(props: { initial: () => DuelSession; onChange?: (s: DuelSession) => void; onFinish?: (s: DuelSession) => void; title?: string; allowUndo?: boolean }) {
  const anim = useStore((s) => s.settings.animSpeed);
  const game = useDuel(props.initial, DELAY[anim] ?? 260, props.onChange);
  const { sess } = game;
  const s = sess.state;
  const opp = opponentInfo(sess.config.opponent);
  const [confirmConcede, setConfirmConcede] = useState(false);
  const finished = useRef(false);
  useEffect(() => {
    if (s.result && !finished.current) {
      finished.current = true;
      // Flight plan (Duel & Locals step): every finished game counts, whatever the mode.
      const won = s.result.winner === 0;
      useStore.getState().update((p) => { p.curriculum.duelGames = (p.curriculum.duelGames ?? 0) + 1; if (won) p.curriculum.duelWins = (p.curriculum.duelWins ?? 0) + 1; });
      const t = setTimeout(() => props.onFinish?.(sess), 900);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [s.result]); // eslint-disable-line react-hooks/exhaustive-deps

  const coach = useMemo<CoachMessage[]>(() => {
    const out: CoachMessage[] = [];
    if (s.lastError) out.push({ category: 'LEGALITY', title: 'Not allowed', body: s.lastError });
    if (!sess.config.coach) return out;
    const hint = !game.busy ? coachHint(s, 0, sess.config.opponent) : null;
    if (hint) out.push({ category: 'INTERACTION', title: hint.title, body: hint.body });
    if (!game.busy) for (const t of turnHints(s, 0, sess.config.opponent).slice(0, 2)) out.push({ category: 'RULE', title: t.title, body: t.body });
    const rv = reviewDuel(sess);
    const lastMiss = rv.missed[rv.missed.length - 1];
    if (lastMiss && lastMiss.turn >= s.turn - 1) out.push({ category: 'STRATEGY', title: lastMiss.title, body: lastMiss.body });
    const lastWaste = rv.wasted[rv.wasted.length - 1];
    if (lastWaste && lastWaste.turn === s.turn) out.push({ category: 'RESOURCE', title: lastWaste.title, body: lastWaste.body });
    return out;
  }, [s, sess, game.busy]);

  const panel = (
    <div className="panel space-y-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="eyebrow">{props.title ?? 'Duel'}</div>
          <div className="truncate text-sm text-ink-200">vs {opp.name} <span className={opp.fidelity === 'lite' ? 'chip-warn chip chip-sm' : 'chip-arcane chip chip-sm'}>{opp.fidelity === 'lite' ? 'Lite' : 'Full'}</span></div>
        </div>
        {game.busy && <span className="chip chip-sm animate-pulse" aria-live="polite">Opponent is acting…</span>}
      </div>
      <div>
        <div className="label mb-1">Auto-pass</div>
        <Segmented<AutoPass> size="sm" value={sess.config.autoPass ?? 'smart'} onChange={game.setAutoPass} options={[
          { value: 'smart', label: 'Smart', title: 'Skip windows where none of your cards answers what they do' },
          { value: 'quick', label: 'Open windows', title: 'Skip only open-state windows' },
          { value: 'never', label: 'Never', title: 'Stop whenever you could activate something' },
        ]} />
      </div>
      <Toggle checked={!!sess.config.coach} onChange={game.setCoach} label="Coach hints" description="Flags interrupts you can make, and the ones you missed." />
      {!s.result && <div className="flex flex-wrap gap-2"><button className="btn-ghost btn-sm" onClick={() => setConfirmConcede(true)}>Concede</button></div>}
    </div>
  );
  return (
    <div>
      {s.result && (
        <div className={`pop mb-3 rounded-2xl px-4 py-3 ring-1 ${s.result.winner === 0 ? 'bg-emerald-500/10 ring-emerald-400/50' : s.result.winner === 1 ? 'bg-rose-500/10 ring-rose-400/50' : 'bg-white/5 ring-white/10'}`} role="status">
          <span className="font-display text-xl">{s.result.winner === 0 ? 'You win' : s.result.winner === 1 ? 'You lose' : 'Draw'}</span> <span className="text-ink-300">· {s.result.reason}</span>
        </div>
      )}
      <GameTable state={s} onMove={(c) => game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} coach={coach} extraPanel={panel}
        onUndo={props.allowUndo && sess.config.practice ? game.undo : undefined} canUndo={sess.history.length > 0 && !game.busy} opponentName={opp.name} />
      {confirmConcede && <ConfirmDialog title="Concede this game?" confirmLabel="Concede" tone="danger" onConfirm={() => { setConfirmConcede(false); game.concede(); }} onCancel={() => setConfirmConcede(false)}>The game is recorded as a loss.</ConfirmDialog>}
    </div>
  );
}
