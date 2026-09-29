/**
 * Opponent deck modules (src/engine/effects/opp/<deck>/index.ts) register themselves when imported; this file imports
 * all of them. It is imported by ./index.ts AFTER the generic and Primite modules, so registration order stays
 * generic → Primite → M1 → M2 → M3 (the shared-card `claimed()` checks depend on it).
 *
 * Keep the glob in its own binding: Vite compiles `Object.keys(import.meta.glob(..., { eager: true }))` to the keys
 * alone WITHOUT importing the modules (dev server and production build; Vitest does import them). That is how M3's
 * cards went missing in the browser while every Vitest check passed.
 */
const modules = import.meta.glob('./opp/*/index.ts', { eager: true });
export const OPPONENT_EFFECT_MODULES = Object.keys(modules);
