/**
 * M3 Elfnote — full-fidelity opponent (docs/PRIMITE_PLAN.md §3). Discovered automatically by src/engine/opponents.ts.
 * Card effects: src/engine/effects/opp/m3_elfnote/. Checks: src/engine/checks/opp/m3_elfnote.ts. See README.md.
 */
import type { OpponentModule } from '../../engine/opponents';
import { metaDeck } from '../../cards/decks';
import { elfnoteAI } from './ai';
import { LINES, sidePlan, type ElfnoteLine, type SidePlan } from './lines';

export interface ElfnoteOpponent extends OpponentModule {
  /** Line descriptions for the Matchup Lab (what the AI plays and where Primite Traps can interrupt). */
  lines: ElfnoteLine[];
  /** Games 2–3: the side plan against `vsDeck` (anything but a meta deck id = your Primite Traps). */
  sidePlan: (vsDeck: string, opts?: { goingFirst?: boolean }) => SidePlan;
}

export const opponent: ElfnoteOpponent = {
  id: 'M3',
  ai: elfnoteAI,
  fidelity: 'full',
  deck: metaDeck('M3').deck,
  notes: 'Elfnote (Power Patron Synchro): real card effects; the AI plays the map\'s Lines 1–3 with branching, the Junora line going second, realistic hand-trap timing, and a greedy fallback.',
  lines: LINES,
  sidePlan,
};

export { elfnoteAI, LINES, sidePlan };
export type { ElfnoteLine, SidePlan };
