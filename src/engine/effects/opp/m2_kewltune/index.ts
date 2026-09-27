/**
 * M2 — Kewl Tune (Stage 2 "Full" opponent). Card effects register themselves on import; this file is picked up by
 * `import.meta.glob('./opp/*\/index.ts')` in src/engine/effects/index.ts. See src/opponents/m2_kewltune/README.md.
 */
import './core';
import './monsters';
import './extra';
import './spells';
export { synchroCombos, synchroError, clauseActive, comboLabel, HAND_SYNCHRO_LABEL, LOCK, type SynchroCombo } from './core';
export { JJ_NS_LABEL, jjActive } from './spells';
export { registerLateSharedCards } from './extra';
