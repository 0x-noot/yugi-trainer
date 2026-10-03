/**
 * Card registry by module. Each module registers its own cards (effects, continuous effects, procedures, materials)
 * — there is no shared switch. Stage 2 opponent decks live in ./opp/<deck>/index.ts and are picked up automatically.
 */
import './generic/handtraps';
import './generic/counters';
import './generic/staples';
import './generic/extra';
import './generic/current';
import './odion/temple';
import './odion/apophis';
import './odion/primite';
import './odion/dominus';
import './odion/boarder';

// Opponent deck modules (./opp/<deck>/index.ts), imported last: see ./oppModules.ts.
export { OPPONENT_EFFECT_MODULES } from './oppModules';

export * from './types';
export { cardSupport, registerDelayed } from './registry';
