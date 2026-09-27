/**
 * Board effects derived from what changed between two engine states (the engine itself is never touched).
 * `useBoardFx(state)` returns a frame: which cards were summoned / Set / flipped / activated / attacked, cards that
 * left the field (rendered as short-lived "ghosts" in their old zone), the new cards in hand, Chain Links that just
 * resolved, and the activation to announce. The frame is recomputed only when `state` changes; undo / reset give an
 * empty frame.
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { CardInstance, ChainLink, GameState, PlayerId } from '../../../engine/types';

export interface Ghost { key: string; uid: string; cardId: string; inst: CardInstance; slot: string; kind: 'destroy' | 'banish' | 'leave'; faceUp: boolean; position: 'attack' | 'defense' | null; controller: PlayerId; delay: number }
export interface ResolvedLink { link: ChainLink; negated: boolean; order: number }
export interface Banner { uid: string; cardId: string; player: PlayerId; label: string; chainNo: number }
export interface FxFrame {
  n: number;
  summon: Map<string, 'normal' | 'extra'>;
  set: Set<string>;
  flip: Set<string>;
  activate: Set<string>;
  attack: Map<string, 'up' | 'down'>;
  hit: Set<string>;
  draw: Set<string>;
  oppDraw: number;
  ghosts: Ghost[];
  directHit: PlayerId | null;
  banner: Banner | null;
  /** The Chain as it was before this step, and the links that resolved during it (in resolution order). */
  resolved: ResolvedLink[];
  prevChain: ChainLink[];
  /** Index of the first event of this step (for "what just happened"). */
  since: number;
  lp: [number, number];
}

let counter = 0;
export function emptyFrame(since = 0): FxFrame {
  return { n: ++counter, summon: new Map(), set: new Set(), flip: new Set(), activate: new Set(), attack: new Map(), hit: new Set(), draw: new Set(), oppDraw: 0, ghosts: [], directHit: null, banner: null, resolved: [], prevChain: [], since, lp: [0, 0] };
}

/** Field slot of every card on the field: "0:mmz:2", "emz:1", "1:stz:0", "0:field". Pendulum Zones map to S/T 0 and 4. */
export function slotsOf(s: GameState): Map<string, string> {
  const m = new Map<string, string>();
  for (const p of [0, 1] as PlayerId[]) {
    const ps = s.players[p];
    ps.mmz.forEach((u, i) => { if (u) m.set(u, `${p}:mmz:${i}`); });
    ps.stz.forEach((u, i) => { if (u) m.set(u, `${p}:stz:${i}`); });
    ps.pzone.forEach((u, i) => { if (u) m.set(u, `${p}:stz:${i === 0 ? 0 : 4}`); });
    if (ps.field) m.set(ps.field, `${p}:field`);
  }
  s.emz.forEach((u, i) => { if (u) m.set(u, `emz:${i}`); });
  return m;
}

function sameHistory(prev: GameState, s: GameState): boolean {
  const k = prev.events.length;
  if (s.events.length < k) return false;
  if (k === 0) return true;
  return JSON.stringify(prev.events[k - 1]) === JSON.stringify(s.events[k - 1]);
}

export function computeFx(prev: GameState | null, s: GameState): FxFrame {
  if (!prev || prev === s || !sameHistory(prev, s)) return emptyFrame(s.events.length);
  const f = emptyFrame(prev.events.length);
  const evs = s.events.slice(prev.events.length);
  const before = slotsOf(prev), after = slotsOf(s);
  const destroyed = new Set<string>();
  let attackInStep = false;
  let depth = prev.chain.length;
  for (const e of evs) {
    switch (e.t) {
      case 'summon': f.summon.set(e.uid, ['link', 'synchro', 'xyz', 'fusion', 'ritual', 'pendulum'].includes(e.kind) ? 'extra' : 'normal'); break;
      case 'set': f.set.add(e.uid); break;
      case 'activate': depth++; f.activate.add(e.uid); f.banner = { uid: e.uid, cardId: s.cards[e.uid]?.cardId ?? '', player: e.player, label: e.label, chainNo: depth }; break;
      case 'resolve': { depth = Math.max(0, depth - 1); const l = prev.chain.find((x) => x.id === e.linkId); if (l) f.resolved.push({ link: l, negated: e.negated || l.negated, order: f.resolved.length }); break; }
      case 'attack': { attackInStep = true; const c = s.cards[e.attacker]; f.attack.set(e.attacker, c?.controller === 1 ? 'down' : 'up'); if (e.target) f.hit.add(e.target); else if (c) f.directHit = (c.controller === 0 ? 1 : 0); break; }
      case 'destroy': destroyed.add(e.uid); break;
      case 'lp': f.lp[e.player] += e.delta; break;
      case 'draw': if (e.player === 0) e.uids.forEach((u) => f.draw.add(u)); else f.oppDraw += e.uids.length; break;
    }
  }
  // Flips: face-down before, face-up now in the same slot.
  for (const [uid, slot] of after) {
    const a = prev.cards[uid], b = s.cards[uid];
    if (a && b && before.get(uid) === slot && !a.faceUp && b.faceUp) f.flip.add(uid);
  }
  // New cards in hand that did not come from a draw event (searches, bounces) also slide in.
  const prevHand = new Set(prev.players[0].hand);
  for (const u of s.players[0].hand) if (!prevHand.has(u)) f.draw.add(u);
  // Ghosts: cards that left their field slot.
  for (const [uid, slot] of before) {
    const now = after.get(uid);
    const a = prev.cards[uid], b = s.cards[uid];
    if (now === slot && a && b && a.entryId === b.entryId) continue;
    if (!a) continue;
    const z = b?.loc.zone;
    const kind: Ghost['kind'] = z === 'banished' ? 'banish' : destroyed.has(uid) ? 'destroy' : 'leave';
    f.ghosts.push({ key: `${f.n}:${uid}`, uid, cardId: a.cardId, inst: a, slot, kind, faceUp: a.faceUp, position: a.position, controller: a.controller, delay: attackInStep && kind === 'destroy' ? 320 : 0 });
  }
  f.prevChain = prev.chain;
  return f;
}

/** The effects frame for the latest state change. */
export function useBoardFx(s: GameState): FxFrame {
  const prev = useRef<GameState | null>(null);
  const frame = useMemo(() => computeFx(prev.current, s), [s]);
  useLayoutEffect(() => { prev.current = s; }, [s]);
  return frame;
}
