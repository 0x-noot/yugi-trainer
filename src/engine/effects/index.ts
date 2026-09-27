/**
 * Card registry by module. Each module registers its own cards (effects, continuous effects, procedures, materials)
 * — there is no shared switch. Stage 2 opponent decks live in ./opp/<deck>/index.ts and are picked up automatically.
 */
import './generic/handtraps';
import './generic/counters';
import './generic/staples';
import './generic/extra';
import './odion/temple';
import './odion/apophis';
import './odion/primite';
import './odion/dominus';
import './odion/boarder';

// Opponent deck modules (src/engine/effects/opp/<deck>/index.ts) register themselves when imported.
export const OPPONENT_EFFECT_MODULES = Object.keys(import.meta.glob('./opp/*/index.ts', { eager: true }));

export * from './types';
export { cardSupport, registerDelayed } from './registry';
