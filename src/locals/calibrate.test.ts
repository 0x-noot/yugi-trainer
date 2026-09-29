/**
 * Re-measure PRIMITE_GAME_WIN (sim.ts): the Primite Traps autopilot vs each meta deck's AI, 25 seeds × both turn orders.
 * Skipped by default (≈25 s); run with `CALIBRATE=1 yarn vitest run src/locals/calibrate.test.ts` and copy the printed
 * table into sim.ts if the engine or the AIs changed.
 */
import { it, expect } from 'vitest';
import '../engine';
import { PRIMITE_TRAPS_DECK, META_DECKS } from '../cards/decks';
import { playHeadless } from '../duel/match';
import { primitePilot } from '../duel/pilot';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

it.skipIf(!env.CALIBRATE)('calibrate Primite Traps game-win rates (autopilot, engine games)', () => {
  const N = Number(env.N ?? 25);
  const out: Record<string, number> = {};
  for (const d of META_DECKS) {
    let w = 0;
    for (let seed = 1; seed <= N; seed++) for (const first of [0, 1] as const) {
      const a = playHeadless({ opponent: d.id, userDeck: PRIMITE_TRAPS_DECK, first, seed: seed * 7919 + first, turnLimit: 30 }, primitePilot(d.id));
      expect(a.aiErrors).toBe(0);
      if (a.state.result?.winner === 0) w++;
    }
    out[d.id] = Math.round((w / (2 * N)) * 100) / 100;
  }
  console.log(`PRIMITE_GAME_WIN = ${JSON.stringify(out)}`);
}, 600000);
