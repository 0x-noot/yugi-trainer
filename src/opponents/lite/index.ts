/**
 * Lite opponents M4–M8 (docs/PRIMITE_PLAN.md §3). Discovered by src/engine/opponents.ts through this file's `opponents`
 * export (the registry globs one level of src/opponents, i.e. this index file). Each deck folder also exports `opponent`.
 * See README.md.
 */
import './shared';
import { opponent as m4 } from './m4_skystriker';
import { opponent as m5 } from './m5_mitsurugi';
import { opponent as m6 } from './m6_blitzclique';
import { opponent as m7 } from './m7_despia';
import { opponent as m8 } from './m8_invoked';
import type { LiteOpponent } from './module';

export const opponents: LiteOpponent[] = [m4, m5, m6, m7, m8];
export const liteOpponent = (id: string): LiteOpponent | undefined => opponents.find((o) => o.id === id);
export type { LiteOpponent, LiteLine, SidePlan, SideSwap } from './module';
export { createLiteAI, type LiteSpec } from './ai';
