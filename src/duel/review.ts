/**
 * Post-game review: missed interrupts, questionable negations, LP timeline, replay log and a few counters.
 */
import type { GameEvent, GameState, PlayerId } from '../engine/types';
import { narration } from './narrate';
import type { DuelSession } from './session';

export interface ReviewItem { turn: number; title: string; body: string }
export interface LpPoint { i: number; turn: number; you: number; opp: number; reason: string }
export interface DuelReview {
  result: { winner: PlayerId | null; reason: string } | null;
  turns: number;
  first: PlayerId;
  missed: ReviewItem[];
  wasted: ReviewItem[];
  goodNegations: ReviewItem[];
  lp: LpPoint[];
  stats: { yourActivations: number; theirActivations: number; yourSummons: number; theirSummons: number; negatedTheirs: number; negatedYours: number };
}

function resolvedUnnegated(events: GameEvent[], from: number, linkId: number): boolean | null {
  for (let i = from; i < events.length; i++) { const e = events[i]; if (e.t === 'resolve' && e.linkId === linkId) return !e.negated; }
  return null;
}
function summonHappened(events: GameEvent[], from: number, uids: string[]): boolean {
  let negated = false; let done = false;
  for (let i = from; i < events.length; i++) {
    const e = events[i];
    if (e.t === 'summonNegated' && uids.includes(e.uid)) negated = true;
    if (e.t === 'summon' && uids.includes(e.uid)) { done = true; break; }
    if (e.t === 'phase') break;
  }
  return done && !negated;
}

export function lpTimeline(s: GameState): LpPoint[] {
  const out: LpPoint[] = [{ i: 0, turn: 1, you: 8000, opp: 8000, reason: 'start' }];
  let you = 8000, opp = 8000, turn = 1;
  s.events.forEach((e, i) => {
    if (e.t === 'phase' && e.turn !== turn) { turn = e.turn; out.push({ i, turn, you, opp, reason: `Turn ${turn} begins` }); }
    if (e.t === 'lp') { if (e.player === 0) you = Math.max(0, you + e.delta); else opp = Math.max(0, opp + e.delta); out.push({ i, turn, you, opp, reason: e.reason }); }
  });
  // Scenario states may start with other LP totals: re-anchor on the real final values.
  const last = out[out.length - 1];
  if (last.you !== s.players[0].lp || last.opp !== s.players[1].lp) out.push({ i: s.events.length, turn: s.turn, you: s.players[0].lp, opp: s.players[1].lp, reason: 'now' });
  return out;
}

export function reviewDuel(sess: DuelSession): DuelReview {
  const s = sess.state; const ev = s.events;
  const missed: ReviewItem[] = [];
  for (const w of sess.passes) {
    const happened = w.kind === 'link' ? resolvedUnnegated(ev, w.at, w.linkId!) === true : summonHappened(ev, w.at, w.uids ?? []);
    if (!happened) continue;
    missed.push({ turn: w.turn, title: `Missed interrupt: ${w.label}`, body: w.answers.map((a) => `${a.card} could ${a.how}.`).join(' ') });
  }
  const wasted: ReviewItem[] = []; const good: ReviewItem[] = [];
  for (const n of sess.negations) {
    const mine = resolvedUnnegated(ev, n.at, n.userLinkId);
    if (mine === false) { wasted.push({ turn: n.turn, title: `${n.card} was countered`, body: `Your ${n.card} on ${n.targetLabel} was itself negated. Bait their negation with a lesser card first when you can.` }); continue; }
    if (n.targetAlreadyNegated) { wasted.push({ turn: n.turn, title: `${n.card}: already negated`, body: `${n.targetLabel} was already negated when you used ${n.card}.` }); continue; }
    if (!n.summon && n.targetValue <= 1) { wasted.push({ turn: n.turn, title: `${n.card} on a low-value effect`, body: `${n.targetLabel} does little on its own (no search, Summon or removal). Save ${n.card} for a choke point.` }); continue; }
    good.push({ turn: n.turn, title: `${n.card} → ${n.targetLabel}`, body: n.summon ? 'Summon negated.' : 'Negation on a key effect.' });
  }
  const acts = (p: PlayerId) => ev.filter((e) => e.t === 'activate' && e.player === p).length;
  const sums = (p: PlayerId) => ev.filter((e) => e.t === 'summon' && e.player === p).length;
  const linkOwner = new Map<number, PlayerId>();
  for (const e of ev) if (e.t === 'activate') linkOwner.set(e.linkId, e.player);
  const negs = (p: PlayerId) => ev.filter((e) => e.t === 'negate' && linkOwner.get(e.linkId) === p).length;
  return {
    result: s.result, turns: s.turn, first: sess.config.first,
    missed, wasted, goodNegations: good, lp: lpTimeline(s),
    stats: { yourActivations: acts(0), theirActivations: acts(1), yourSummons: sums(0), theirSummons: sums(1), negatedTheirs: negs(1), negatedYours: negs(0) },
  };
}

/** Readable replay log (the engine narration). */
export function replayLog(s: GameState, limit = 5000): string[] { return narration(s, limit); }
