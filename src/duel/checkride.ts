/**
 * Checkride hook (docs/PRIMITE_PLAN.md §4.9): the curriculum's Checkride calls `checkrideDuel().start(report)`; we open
 * Duel Mode on a best-of-3 vs M1 (#/duel?mode=checkride) and call `report({ won, score })` when it ends.
 * If the page was reloaded in between (the callback is gone), the result is written to the progress store directly,
 * exactly as the Checkride screen would.
 */
import { registerCheckrideDuel, checkrideStatus } from '../progression/checkride';
import { useStore } from '../ui/store';

export interface CheckrideResult { won: boolean; score: string }
let pending: ((r: CheckrideResult) => void) | null = null;
const waiters: ((r: CheckrideResult) => void)[] = [];

/** Start the Checkride Bo3 vs M1 (navigates to Duel Mode); `report` receives the result when the match ends. */
export function startCheckrideBo3(report?: (r: CheckrideResult) => void) {
  pending = report ?? null;
  if (typeof window !== 'undefined') window.location.hash = '#/duel?mode=checkride';
}
/** Promise form: resolves with the Bo3 result. */
export function runCheckrideBo3(): Promise<CheckrideResult> {
  return new Promise((resolve) => { waiters.push(resolve); startCheckrideBo3(pending ?? undefined); });
}
/** Called by the Checkride match screen when the Bo3 ends. */
export function reportCheckride(r: CheckrideResult) {
  if (pending) { const f = pending; pending = null; f(r); }
  else {
    const st = useStore.getState();
    st.update((p) => { p.curriculum.checkride.bo3 = { won: r.won || !!p.curriculum.checkride.bo3?.won, score: r.score, at: Date.now() }; });
    if (checkrideStatus(useStore.getState().progress.curriculum.checkride).complete) {
      st.awardBadge('locals-ready');
      st.update((p) => { if (!p.checkrides.includes('locals-ready')) p.checkrides.push('locals-ready'); });
    }
  }
  while (waiters.length) waiters.shift()!(r);
}
let registered = false;
/** Register Duel Mode with the curriculum (idempotent; runs when src/duel is imported). */
export function registerDuelHooks() {
  if (registered) return;
  registered = true;
  registerCheckrideDuel({ label: 'Play the Bo3 vs Light and Darkness Ritual', start: (report) => startCheckrideBo3(report) });
}
