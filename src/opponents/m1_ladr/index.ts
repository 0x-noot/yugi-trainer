/**
 * M1 — Light and Darkness Ritual opponent module (Full fidelity). Discovered by src/engine/opponents.ts.
 * Card effects: src/engine/effects/opp/m1_ladr. Checks: src/engine/checks/opp/m1_ladr*.ts. Summary: ./README.md.
 */
import '../../engine/effects/opp/m1_ladr';
import type { OpponentModule } from '../../engine/opponents';
import { metaDeck } from '../../cards/decks';
import { ladrAI, createLadrAI } from './ai';
import { lines, sidePlan, type M1Line, type SidePlan } from './lines';

export interface M1OpponentModule extends OpponentModule {
  lines: M1Line[];
  sidePlan: (vsDeck: string, opts?: { goingFirst?: boolean }) => SidePlan;
  /** A fresh AI instance (its only state is a retry counter for rejected prompt answers). */
  createAI: () => typeof ladrAI;
}

export const opponent: M1OpponentModule = {
  id: 'M1',
  ai: ladrAI,
  fidelity: 'full',
  deck: metaDeck('M1').deck,
  notes: 'Light and Darkness Ritual: real card effects; the AI follows the verified lines A/B/C going first and the board-breaking plan going second, with hand-trap heuristics.',
  lines,
  sidePlan,
  createAI: () => createLadrAI(),
};

export { ladrAI, createLadrAI, lines, sidePlan };
