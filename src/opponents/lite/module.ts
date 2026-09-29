/**
 * The Lite opponent module shape (same contract as the Full M1–M3 modules: `id`, `ai`, `fidelity`, `deck`, `lines`,
 * `sidePlan(vsDeck, { goingFirst })`, `createAI()`), plus side-plan helpers.
 */
import type { AI } from '../../engine/ai';
import type { OpponentModule } from '../../engine/opponents';
import { metaDeck, type DeckList, type MetaDeckId } from '../../cards/decks';

export interface LiteLine {
  id: string;
  name: string;
  /** Cards that start the line. */
  needs: string[];
  /** What the Lite AI does, in order, with the Primite Traps answers at each choke point. */
  steps: { text: string; answers: string[] }[];
  endBoard: { monsters: string[]; spellTraps: string[]; hand: string };
}
export interface SideSwap { card: string; count: number; why: string }
export interface SidePlan { in: SideSwap[]; out: SideSwap[]; deck: DeckList; notes: string }
export interface LiteOpponent extends OpponentModule {
  fidelity: 'lite';
  deck: DeckList;
  /** Lines the Lite AI plays going first. */
  lines: LiteLine[];
  /** What it does going second (board breakers). */
  goingSecond: string[];
  /** The map's typical end board (card ids), used by the tests and the Matchup/Duel review. */
  endBoard: { monsters: string[]; spellTraps: string[] };
  sidePlan: (vsDeck: string, opts?: { goingFirst?: boolean }) => SidePlan;
  /** A fresh AI instance (Lite AIs are stateless; this exists for parity with the Full modules). */
  createAI: () => AI;
  /** Does this deck choose to go first when it may choose? */
  prefersFirst: boolean;
}

/** Apply a 1-for-1 side plan to a list (counts are clamped to what the Main Deck / Side Deck really hold). */
export function applySide(id: MetaDeckId, inn: SideSwap[], out: SideSwap[], notes: string): SidePlan {
  const base = metaDeck(id).deck;
  const main = { ...base.main }; const side = { ...base.side };
  const realOut: SideSwap[] = []; const realIn: SideSwap[] = [];
  let budget = 0;
  for (const o of out) { const n = Math.min(o.count, main[o.card] ?? 0); if (!n) continue; main[o.card] -= n; if (!main[o.card]) delete main[o.card]; side[o.card] = (side[o.card] ?? 0) + n; budget += n; realOut.push({ ...o, count: n }); }
  for (const i of inn) { const n = Math.min(i.count, base.side[i.card] ?? 0, budget); if (!n) continue; main[i.card] = (main[i.card] ?? 0) + n; side[i.card] -= n; if (!side[i.card]) delete side[i.card]; budget -= n; realIn.push({ ...i, count: n }); }
  // Keep the Main Deck size: undo unmatched outs.
  for (let k = realOut.length - 1; k >= 0 && budget > 0; k--) {
    const o = realOut[k]; const back = Math.min(o.count, budget);
    main[o.card] = (main[o.card] ?? 0) + back; side[o.card] -= back; if (!side[o.card]) delete side[o.card];
    o.count -= back; budget -= back; if (!o.count) realOut.splice(k, 1);
  }
  return { in: realIn, out: realOut, deck: { name: `${base.name} (sided)`, main, extra: { ...base.extra }, side }, notes };
}
/** Is `vsDeck` the user's deck (Primite Traps or an edit of it: anything but a meta deck id)? */
export { vsPrimite } from '../primite';
