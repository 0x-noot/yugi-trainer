/**
 * Post-game review for Primite Traps: missed interrupts, questionable plays (wasted removal, a Summon Trap or an
 * attack Trap on the wrong target, Dark Ruler No More timing, hand traps spent on the wrong card), good plays, the rules
 * gotchas that came up (Arc Pendulum to the Extra Deck, Lordly Lode's restriction, the Bagooska lock), LP timeline,
 * replay log and a few counters.
 *
 * Heuristics, not an evaluation of the whole turn: each item says what happened and what the play guide would do. The
 * matchup's `saveRemoval` (src/content/matchups.ts) decides which removal is "for the boss".
 */
import { getCard } from '../cards';
import type { GameEvent, GameState, PlayerId } from '../engine/types';
import { narration } from './narrate';
import { couldHit, linkValue, linkWhat } from './answers';
import { HAND_TRAPS, MY, matchupKnow, saveNote, type MatchupKnow } from './knowledge';
import type { ActionWatch, DuelSession, LinkRecord } from './session';

/** What a review item is about (Locals aggregates them into "what to work on"). */
export type ReviewTag = 'interrupt' | 'negation' | 'summon-trap' | 'attack-trap' | 'removal' | 'drnm' | 'bagooska' | 'pendulum' | 'lode' | 'hand-trap' | 'setup';
export interface ReviewItem { turn: number; title: string; body: string; tag?: ReviewTag }
export interface LpPoint { i: number; turn: number; you: number; opp: number; reason: string }
export interface DuelReview {
  result: { winner: PlayerId | null; reason: string } | null;
  turns: number;
  first: PlayerId;
  missed: ReviewItem[];
  /** Questionable plays: wasted removal, wrong targets, timing. */
  wasted: ReviewItem[];
  /** Good plays: interrupts and removal on the right card. */
  good: ReviewItem[];
  /** Rules gotchas that came up this game (not mistakes as such). */
  rules: ReviewItem[];
  lp: LpPoint[];
  stats: { yourActivations: number; theirActivations: number; yourSummons: number; theirSummons: number; negatedTheirs: number; negatedYours: number };
}

// ------------------------------------------------------------------------------------------------ event helpers
function resolvedUnnegated(events: GameEvent[], from: number, linkId: number): boolean | null {
  for (let i = from; i < events.length; i++) { const e = events[i]; if (e.t === 'resolve' && e.linkId === linkId) return !e.negated; }
  return null;
}
function resolveIndex(events: GameEvent[], from: number, linkId: number): number {
  for (let i = from; i < events.length; i++) { const e = events[i]; if (e.t === 'resolve' && e.linkId === linkId) return i; }
  return -1;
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
const MOVES = new Set(['destroy', 'banished', 'toHand', 'toDeck', 'toExtra', 'toGY']);
/** Did this card leave the field (or get negated) between two event indexes? */
function touched(events: GameEvent[], from: number, to: number, uid: string): boolean {
  for (let i = from; i < Math.min(to, events.length); i++) {
    const e = events[i] as GameEvent & { uid?: string };
    if ((MOVES.has(e.t) || e.t === 'negateCard') && e.uid === uid) return true;
  }
  return false;
}
/** Index of the first event of your next turn after `from` (or the end of the log). */
function nextUserTurn(events: GameEvent[], from: number, turn: number): number {
  for (let i = from; i < events.length; i++) { const e = events[i]; if (e.t === 'phase' && e.turn > turn && e.turnPlayer === 0) return i; }
  return events.length;
}
/** Who negated a Chain Link: the engine's `negate` event (explicit, or `atResolution` for Bagooska's lock / a negated card). */
function negatedBy(events: GameEvent[], resolveAt: number, linkId: number): string {
  for (let i = resolveAt - 1; i >= 0; i--) { const e = events[i]; if (e.t === 'negate' && e.linkId === linkId) return e.by; }
  return '';
}
const cardName = (id: string) => { try { return getCard(id).name; } catch { return id; } };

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

// ------------------------------------------------------------------------------------------------ the review
interface Ctx { s: GameState; ev: GameEvent[]; know: MatchupKnow; sess: DuelSession; missed: ReviewItem[]; wasted: ReviewItem[]; good: ReviewItem[]; rules: ReviewItem[] }

/** Missed interrupts: you passed holding an answer, and it mattered. */
function reviewPasses(c: Ctx) {
  const { ev, sess } = c;
  for (const w of sess.passes) {
    const answers = w.answers.map((a) => `${a.card} could ${a.how}.`).join(' ');
    if (w.kind === 'link') {
      if (resolvedUnnegated(ev, w.at, w.linkId!) !== true) continue;
      // Holding a hand trap for a better card is right: not a miss if you used that answer later this turn.
      const usedLater = sess.actions.find((a) => a.link.turn === w.turn && a.link.at > w.at && w.answers.some((x) => x.effectId === a.link.effectId));
      if (usedLater) {
        const l = sess.links.find((x) => x.id === usedLater.respondingTo);
        if (l && (w.value ?? 0) <= linkValue(l)) c.good.push({ turn: w.turn, tag: 'hand-trap', title: `Held ${cardName(usedLater.link.cardId)} for a better target`, body: `You let "${w.label}" resolve and used ${cardName(usedLater.link.cardId)} on "${l.label}" instead.` });
        continue;
      }
      if ((w.value ?? 0) < 3 && !w.boss) continue; // a low-value effect: letting it resolve is fine
      c.missed.push({ turn: w.turn, tag: 'interrupt', title: `Missed interrupt: ${w.label}`, body: answers });
    } else if (w.kind === 'summon') {
      if (!summonHappened(ev, w.at, w.uids ?? [])) continue;
      c.missed.push({ turn: w.turn, tag: 'interrupt', title: `Missed interrupt: ${w.label}`, body: answers });
    } else if (w.kind === 'landed') {
      // Bottomless / Torrential are for the boss: passing on a small body is correct.
      if (!w.boss) continue;
      const until = nextUserTurn(ev, w.at, w.turn);
      const stayed = (w.uids ?? []).some((u) => !touched(ev, w.at, until, u));
      if (!stayed) continue;
      c.missed.push({ turn: w.turn, tag: 'summon-trap', title: `${w.label}: their boss landed and stayed`, body: `${answers} Summon Traps only work right after the Summon succeeds: that was the window.` });
    } else if (w.kind === 'attack') {
      const u = w.uids?.[0];
      let hurt = false; let lethal = false;
      for (let i = w.at; i < ev.length; i++) {
        const e = ev[i];
        if (e.t === 'phase') break;
        if (e.t === 'battleResult' && e.attacker === u) { hurt = e.damage > 0 || e.destroyed.some((d) => c.s.cards[d]?.owner === 0); break; }
        if (e.t === 'lp' && e.player === 0 && e.delta < 0 && c.s.players[0].lp <= 0) lethal = true;
      }
      if (!hurt && !lethal) continue;
      const atk = Number(/\((\d+)\)$/.exec(w.label)?.[1] ?? 0);
      if (!w.boss && !lethal && atk < 2000) continue;
      c.missed.push({ turn: w.turn, tag: 'attack-trap', title: `Missed: ${w.label}`, body: `${answers} Storming Mirror Force and Magic Cylinder are activated at the attack declaration, before damage.` });
    }
  }
}

/** Hand-trap negations (already negated / countered / low value / spent before the card that mattered). */
function reviewNegations(c: Ctx) {
  const { ev, sess } = c;
  for (const n of sess.negations) {
    const mine = resolvedUnnegated(ev, n.at, n.userLinkId);
    if (mine === false) { c.wasted.push({ turn: n.turn, tag: 'negation', title: `${n.card} was countered`, body: `Your ${n.card} on ${n.targetLabel} was itself negated. Bait their negation with a lesser card first when you can.` }); continue; }
    if (n.targetAlreadyNegated) { c.wasted.push({ turn: n.turn, tag: 'negation', title: `${n.card}: already negated`, body: `${n.targetLabel} was already negated when you used ${n.card}.` }); continue; }
    if (!n.summon && n.targetValue <= 1) { c.wasted.push({ turn: n.turn, tag: 'hand-trap', title: `${n.card} on a low-value effect`, body: `${n.targetLabel} does little on its own (no search, Summon or removal). Hold ${n.card} for a choke point.` }); continue; }
    // Held for the right card? A better target of the same kind resolved later that turn.
    const act = sess.actions.find((a) => a.link.id === n.userLinkId);
    if (act && HAND_TRAPS.has(act.link.effectId)) {
      const later = sess.links.find((l) => l.controller === 1 && l.turn === n.turn && l.at > act.link.at && couldHit(act.link.effectId, l)
        && resolvedUnnegated(ev, l.at, l.id) === true && (linkValue(l) > n.targetValue || c.know.bosses.has(l.cardId)));
      if (later) { c.wasted.push({ turn: n.turn, tag: 'hand-trap', title: `${n.card} spent before the card that mattered`, body: `You used ${n.card} on ${n.targetLabel}; later that turn "${later.label}" resolved (${linkWhat(later).replace(/^that /, '')}). Read their whole line and hold hand traps for the choke point.` }); continue; }
    }
    c.good.push({ turn: n.turn, tag: 'negation', title: `${n.card} → ${n.targetLabel}`, body: n.summon ? 'Summon negated.' : 'Negation on a key effect.' });
  }
}

function laterBoss(c: Ctx, from: number): string | null {
  for (let i = from; i < c.ev.length; i++) { const e = c.ev[i]; if (e.t === 'summon' && e.player === 1 && c.know.bosses.has(c.s.cards[e.uid]?.cardId)) return cardName(c.s.cards[e.uid].cardId); }
  return null;
}

/** Your removal and Traps: right target, right timing. */
function reviewActions(c: Ctx) {
  const { ev, sess, know } = c;
  const negated = new Set(sess.negations.map((n) => n.userLinkId));
  let pendulumNoted = false;
  for (const a of sess.actions) {
    const l = a.link; const turn = l.turn;
    const card = cardName(l.cardId);
    const res = resolvedUnnegated(ev, l.at, l.id);
    const rAt = resolveIndex(ev, l.at, l.id);
    if (res === false) {
      const why = negatedBy(ev, rAt, l.id);
      if (/Bagooska/.test(why) && l.monsterEffect) { c.rules.push({ turn, tag: 'bagooska', title: `Your own Bagooska negated ${card}`, body: 'Bagooska\'s lock negates activated effects of monsters that were in Defense Position: yours too. Use those effects before you make the lock, or from a monster it does not touch.' }); continue; }
      if (!negated.has(l.id) && (l.cardType === 'trap' || l.cardType === 'spell')) c.wasted.push({ turn, tag: 'removal', title: `${card} was negated`, body: `Their negation hit ${card}. When you can, lead with a card you care less about to draw it out.` });
      continue;
    }
    // Lode's restriction applies as its Summon resolves: note it as soon as it is on the Chain.
    if (l.effectId === 'lode-summon' && a.lockedByLode?.length) c.rules.push({ turn, tag: 'lode', title: `Lordly Lode's restriction locked ${a.lockedByLode.join(', ')}`, body: 'After Lode\'s Summon you cannot activate the effects of Special Summoned monsters on the field for the rest of the turn. Use them first, then Lode.' });
    if (res === null) continue;
    const theirs = a.theirs;
    const byUid = new Map(theirs.map((m) => [m.uid, m]));
    switch (l.effectId) {
      case 'torrential-tribute': {
        const n = theirs.length; const boss = theirs.some((m) => m.boss > 0);
        if (a.yourMonsters > n) c.wasted.push({ turn, tag: 'summon-trap', title: 'Torrential Tribute cost you more than them', body: `It destroyed ${a.yourMonsters} of your monsters and ${n} of theirs. It hits every monster: use it when their board is bigger than yours (or before you build your own).` });
        else if (n <= 1 && !boss) c.wasted.push({ turn, tag: 'summon-trap', title: 'Torrential Tribute on one small monster', body: saveNote(know, MY.TORRENTIAL) ?? 'A board wipe is worth the most on 2+ monsters or on their boss. Bottomless Trap Hole handles one.' });
        else c.good.push({ turn, tag: 'summon-trap', title: `Torrential Tribute wiped ${n} of their monsters`, body: 'Right after a successful Summon, before they could use the new monster.' });
        break;
      }
      case 'bottomless-trap-hole': {
        const hits = (a.summon ?? []).map((u) => byUid.get(u)).filter((m): m is NonNullable<typeof m> => !!m && m.atk >= 1500);
        if (hits.some((m) => m.boss > 0)) c.good.push({ turn, tag: 'summon-trap', title: `Bottomless Trap Hole on ${hits.map((m) => m.name).join(', ')}`, body: 'Destroyed and banished their big monster as it landed (it does not target).' });
        else if (hits.length) {
          const later = laterBoss(c, l.at);
          const note = saveNote(know, MY.BOTTOMLESS);
          if (later || note) c.wasted.push({ turn, tag: 'summon-trap', title: `Bottomless Trap Hole on ${hits.map((m) => m.name).join(', ')}`, body: `${later ? `${later} arrived later with no Trap waiting for it. ` : ''}${note ?? ''}`.trim() });
        }
        break;
      }
      case 'magic-cylinder': {
        const at = a.attack; if (!at) break;
        const m = byUid.get(at.attacker);
        if (at.atk >= a.lp[1]) c.good.push({ turn, tag: 'attack-trap', title: `Magic Cylinder for lethal (${at.atk})`, body: 'Their own attacker finished the Duel.' });
        else if ((m && m.boss > 0) || at.atk >= 2000) c.good.push({ turn, tag: 'attack-trap', title: `Magic Cylinder: ${at.atk} damage`, body: `${m?.name ?? 'Their attacker'} hit them instead of you.` });
        else c.wasted.push({ turn, tag: 'attack-trap', title: `Magic Cylinder on a ${at.atk} ATK attacker`, body: `${saveNote(know, MY.CYLINDER) ?? 'Let a small attacker through and keep Cylinder for their boss (the damage is the attacker\'s ATK).'}` });
        break;
      }
      case 'storming-mirror-force': {
        const hit = theirs.filter((m) => m.position === 'attack');
        const ex = hit.filter((m) => m.extra).length;
        if (hit.length >= 2 || ex || hit.some((m) => m.boss > 0)) c.good.push({ turn, tag: 'attack-trap', title: `Storming Mirror Force returned ${hit.length} monster${hit.length === 1 ? '' : 's'}`, body: ex ? `${ex} went back to the Extra Deck: they must be Summoned again.` : 'Their attack was over before damage.' });
        else if (hit.length === 1 && hit[0].atk < 2000) c.wasted.push({ turn, tag: 'attack-trap', title: `Storming Mirror Force for one ${hit[0].atk} ATK monster`, body: saveNote(know, MY.SMF) ?? 'It returns every Attack Position monster they control: wait for the attack that brings their board (or an Extra Deck boss) into it.' });
        break;
      }
      case 'drillbeam-activate': case 'book-of-moon': case 'eldlich-send': case 'ring-of-destruction': {
        const t = l.targets.find((u) => c.s.cards[u]?.controller === 1 || byUid.has(u)) ?? l.targets[0];
        if (!t || (c.s.cards[t]?.owner === 0 && !byUid.has(t))) break;
        const m = byUid.get(t);
        const tName = m?.name ?? cardName(c.s.cards[t]?.cardId ?? '');
        // Did it do anything? (Unaffected bosses, "cannot be destroyed", a target that left first.)
        if (l.effectId !== 'book-of-moon' && rAt >= 0) {
          const next = ev.findIndex((e, i) => i > rAt && (e.t === 'resolve' || e.t === 'activate' || e.t === 'phase'));
          if (!touched(ev, l.at, next < 0 ? ev.length : next, t)) { c.wasted.push({ turn, tag: 'removal', title: `${card} did nothing to ${tName}`, body: 'It was unaffected, protected or already gone. Check what their boss is immune to: Drillbeam targets, Eldlich sends (it does not destroy).' }); break; }
        }
        if (m && m.boss > 0) { c.good.push({ turn, tag: 'removal', title: `${card} → ${tName}`, body: 'Removal on their boss.' }); break; }
        const bigger = theirs.filter((x) => x.uid !== t && x.boss > 0);
        if (bigger.length) { c.wasted.push({ turn, tag: 'removal', title: `${card} on ${tName} while ${bigger[0].name} was on the field`, body: `${saveNote(know, l.cardId) ?? ''} Spend one-card removal on the monster that beats you.`.trim() }); break; }
        const later = laterBoss(c, l.at);
        const note = saveNote(know, l.cardId);
        if (later && note) c.wasted.push({ turn, tag: 'removal', title: `${card} on ${tName}; ${later} came later`, body: note });
        break;
      }
      case 'drnm': {
        let attackedBefore = false;
        for (let i = l.at - 1; i >= 0; i--) { const e = ev[i]; if (e.t === 'phase' && e.turn !== turn) break; if (e.t === 'attack' && c.s.cards[e.attacker]?.controller === 0) { attackedBefore = true; break; } }
        if (l.phase === 'main2' || attackedBefore) { c.wasted.push({ turn, tag: 'drnm', title: 'Dark Ruler No More after your attacks', body: 'It only lasts this turn: play it in Main Phase 1 to clear their negates and protection before you remove and attack.' }); break; }
        // "They take no damage": the direct attacks after it dealt nothing.
        let lost = 0;
        for (let i = rAt; i >= 0 && i < ev.length; i++) { const e = ev[i]; if (e.t === 'phase' && e.turn !== turn) break; if (e.t === 'battleResult' && e.target === null && c.s.cards[e.attacker]?.controller === 0 && e.damage === 0) lost += getCard(c.s.cards[e.attacker].cardId).atk ?? 0; }
        if (lost >= a.lp[1]) { c.wasted.push({ turn, tag: 'drnm', title: 'Dark Ruler No More cost you lethal', body: `After it resolves your opponent takes no damage this turn: about ${lost} damage of direct attacks did nothing (they had ${a.lp[1]} LP).` }); break; }
        if (theirs.length <= 1 && !theirs.some((x) => x.boss > 0)) { c.wasted.push({ turn, tag: 'drnm', title: 'Dark Ruler No More on one small monster', body: 'It negates every face-up monster they control: save it for a board of negaters or a protected boss.' }); break; }
        c.good.push({ turn, tag: 'drnm', title: `Dark Ruler No More negated ${theirs.length} monster${theirs.length === 1 ? '' : 's'}`, body: 'Board cleared of their effects for the turn.' });
        break;
      }
    }
  }
  // Arc Pendulum goes to the Extra Deck face-up, not the GY.
  for (let i = 0; i < ev.length && !pendulumNoted; i++) {
    const e = ev[i];
    if (e.t === 'toExtra' && e.faceUp && e.player === 0 && c.s.cards[e.uid]?.cardId === MY.ARC && (e.from === 'mmz' || e.from === 'emz')) {
      pendulumNoted = true;
      c.rules.push({ turn: turnOf(ev, i), tag: 'pendulum', title: 'Odd-Eyes Arc Pendulum Dragon went to your Extra Deck', body: 'A Pendulum Monster on the field that would be sent to the GY (destroyed, Tributed, used as material) goes face-up to the Extra Deck instead: it does not count for Lode\'s ATK bonus, and Call of the Haunted or Lode cannot bring it back. (Detached as Xyz Material, it goes to the GY.)' });
    }
  }
}
function turnOf(ev: GameEvent[], at: number): number {
  for (let i = Math.min(at, ev.length - 1); i >= 0; i--) { const e = ev[i]; if (e.t === 'phase') return e.turn; }
  return 1;
}

/** Your turn-end boards: Bagooska's position, a first turn with nothing Set. */
function reviewTurns(c: Ctx) {
  let bagNoted = false;
  for (const t of c.sess.turnEnds) {
    if (t.player !== 0) continue;
    if (!bagNoted && t.bagooska === 'attack') { bagNoted = true; c.rules.push({ turn: t.turn, tag: 'bagooska', title: 'Bagooska ended your turn in Attack Position', body: 'The lock only works in face-up Defense Position (every face-up monster goes to Defense, and effects activated by Defense Position monsters are negated). Xyz Summon it in Defense Position.' }); }
    if (t.turn === 1 && t.sets === 0) c.wasted.push({ turn: 1, tag: 'setup', title: 'Turn 1 with nothing Set', body: 'Going first, your Traps are your interaction on their turn: Set the ones the matchup plan names.' });
  }
  // Their effects that ran into your Bagooska lock.
  const locked = c.sess.links.filter((l) => l.controller === 1 && /Bagooska/.test(negatedBy(c.ev, resolveIndex(c.ev, l.at, l.id), l.id)));
  if (locked.length) c.good.push({ turn: locked[0].turn, tag: 'bagooska', title: `The Bagooska lock negated ${locked.length} of their effect${locked.length > 1 ? 's' : ''}`, body: [...new Set(locked.map((l) => l.label.split(':')[0]))].slice(0, 4).join(', ') });
}

export function reviewDuel(sess: DuelSession): DuelReview {
  const s = sess.state; const ev = s.events;
  const c: Ctx = { s, ev, know: matchupKnow(sess.config.opponent), sess: { ...sess, links: sess.links ?? [], actions: sess.actions ?? [], turnEnds: sess.turnEnds ?? [] }, missed: [], wasted: [], good: [], rules: [] };
  reviewPasses(c);
  reviewNegations(c);
  reviewActions(c);
  reviewTurns(c);
  const byTurn = (a: ReviewItem, b: ReviewItem) => a.turn - b.turn;
  const acts = (p: PlayerId) => ev.filter((e) => e.t === 'activate' && e.player === p).length;
  const sums = (p: PlayerId) => ev.filter((e) => e.t === 'summon' && e.player === p).length;
  const linkOwner = new Map<number, PlayerId>();
  for (const e of ev) if (e.t === 'activate') linkOwner.set(e.linkId, e.player);
  const negs = (p: PlayerId) => ev.filter((e) => e.t === 'negate' && linkOwner.get(e.linkId) === p).length;
  return {
    result: s.result, turns: s.turn, first: sess.config.first,
    missed: c.missed.sort(byTurn), wasted: c.wasted.sort(byTurn), good: c.good.sort(byTurn), rules: c.rules.sort(byTurn), lp: lpTimeline(s),
    stats: { yourActivations: acts(0), theirActivations: acts(1), yourSummons: sums(0), theirSummons: sums(1), negatedTheirs: negs(1), negatedYours: negs(0) },
  };
}

/** The review tags of a game's mistakes (missed + questionable), for the Locals "what to work on". */
export function mistakeTags(rv: DuelReview): ReviewTag[] { return [...rv.missed, ...rv.wasted].map((x) => x.tag ?? 'interrupt'); }

/** Readable replay log (the engine narration). */
export function replayLog(s: GameState, limit = 5000): string[] { return narration(s, limit); }
export type { LinkRecord, ActionWatch };
