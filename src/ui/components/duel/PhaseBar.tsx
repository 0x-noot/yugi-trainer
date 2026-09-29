import type { GameState } from '../../../engine/types';
import { PHASES } from '../../eventText';

/** DP · SP · M1 · BP · M2 · EP with the current phase lit in the turn player's color. */
export function PhaseBar(props: { state: GameState; compact?: boolean }) {
  const s = props.state;
  const cur = PHASES.findIndex((p) => p.id === s.phase);
  const mine = s.turnPlayer === 0;
  return (
    <div className={`flex min-w-0 items-center ${props.compact ? 'gap-1.5' : 'gap-2'}`} aria-label={`Turn ${s.turn}, ${mine ? 'your' : "opponent's"} ${PHASES[cur]?.name ?? s.phase}`}>
      <span className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-2xs font-bold uppercase tracking-[0.12em] ${mine ? 'bg-arcane-500/15 text-arcane-200' : 'bg-rival-500/15 text-rival-200'}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${mine ? 'bg-arcane-400' : 'bg-rival-400'}`} />T{s.turn}{props.compact ? '' : mine ? ' · You' : ' · Opp'}
      </span>
      <ol className="flex min-w-0 items-center gap-0.5 rounded-full bg-white/[0.04] p-0.5 shadow-[0_0_0_1px_var(--hairline)]">
        {PHASES.map((p, i) => {
          const on = i === cur, past = i < cur;
          return (
            <li key={p.id} title={p.name} aria-current={on ? 'step' : undefined}
              className={`flex h-6 items-center justify-center rounded-full text-[0.6875rem] ${props.compact ? 'min-w-[1.5rem] px-1' : 'min-w-[1.75rem] px-1.5'} font-bold tracking-wide transition-colors duration-200 ${on ? (mine ? 'bg-arcane-500 text-on-accent' : 'bg-rival-500 text-on-accent') : past ? 'text-ink-400' : 'text-ink-500'}`}>
              {p.short}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
