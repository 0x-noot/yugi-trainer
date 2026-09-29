/**
 * M2 — Kewl Tune, Stage 2 "Full" opponent: real card effects (src/engine/effects/opp/m2_kewltune/) + this AI.
 * Discovered automatically by src/engine/opponents.ts. See README.md in this folder.
 */
import { registerLateSharedCards } from '../../engine/effects/opp/m2_kewltune';
import { metaDeck } from '../../cards/decks';
import type { OpponentModule } from '../../engine/opponents';
import { kewlTuneAI } from './ai';
import { lines, goingSecondPlan, sidePlan, type KewlTuneLine, type SidePlan } from './lines';

export interface KewlTuneOpponent extends OpponentModule {
  /** The map's main lines as the AI plays them (Matchup Lab). */
  lines: KewlTuneLine[];
  goingSecondPlan: string[];
  /** Games 2–3: what they side in/out against `vsDeck` (anything but a meta deck id = your Primite Traps), and the sided list. */
  sidePlan: (vsDeck: string, opts?: { goingFirst?: boolean }) => SidePlan;
}

// Shared Extra Deck cards owned by another module when it is present (see extra.ts): register ours only as a fallback.
registerLateSharedCards();

export const opponent: KewlTuneOpponent = {
  id: 'M2',
  ai: kewlTuneAI,
  fidelity: 'full',
  deck: metaDeck('M2').deck,
  notes: 'Kewl Tune (London WCQ Regional Top 8 list, Rotary removed: +Pot of Prosperity, +JJ #2, +Over Tuning). Real effects for every card the map\'s lines use; the AI follows Lines A/B/C and searches the best Synchro sequence off-script.',
  lines,
  goingSecondPlan,
  sidePlan,
};
export { kewlTuneAI, lines, sidePlan };
