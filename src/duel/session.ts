/**
 * Duel Mode session: you (player 0, your deck from the store) vs a meta AI (player 1). Pure functions over a plain
 * session object so React, the Locals Simulator and the tests share the same driver.
 *
 * - The AI acts through `decide(state, 1)` (`stepAI` = one command, `advance` = until you must act).
 * - Auto-pass: 'never' (stop at every window where you could activate something), 'smart' (skip windows where none of
 *   your cards answers what the opponent is doing — see answers.ts), 'quick' (skip open-state windows only).
 * - Every user-side command (yours and the automatic ones) is logged: a game is fully described by
 *   `{ config, log }` and `replayDuel` rebuilds it exactly (engine and AIs are deterministic).
 * - Practice mode keeps an undo stack; the coach records missed interrupts and questionable negations for the review.
 */
import { expandDeck, type DeckList, type MetaDeckId } from '../cards/decks';
import type { Command, GameState, PlayerId, ZoneKind } from '../engine/types';
import { apply } from '../engine/commands';
import { legalMoves } from '../engine/legal';
import { answerCmd, defaultAnswer, actor, type AI } from '../engine/ai';
import { createGame, currentName, currentAtk, fieldMonsters, faceUpMonsters, spellTrapsControlled } from '../engine/state';
import { getEffect } from '../engine/effects/types';
import { opponentInfo } from './opponents';
import { answersFor, oppTopLink, oppAttack, oppSummon, linkValue } from './answers';
import { bossLevel, matchupKnow, MY } from './knowledge';
import { getCard, isExtraDeckCard } from '../cards';
import { bruteAnswer } from '../opponents/lite/ai';

export type AutoPass = 'never' | 'smart' | 'quick';
export interface DuelConfig {
  opponent: MetaDeckId;
  /** Your deck (Main + Extra are used). */
  userDeck: Pick<DeckList, 'main' | 'extra'> & Partial<DeckList>;
  /** The opponent's deck (default: its module's list; games 2–3 of a match pass the sided list). */
  oppDeck?: Pick<DeckList, 'main' | 'extra'> & Partial<DeckList>;
  first: PlayerId;
  seed: number;
  practice?: boolean;
  coach?: boolean;
  autoPass?: AutoPass;
  /** End the game after this turn (winner on LP; equal LP = draw). */
  turnLimit?: number;
}
/** You passed while holding an answer (resolved later into a "missed interrupt" if the thing then happened). */
export interface PassWatch {
  /** link: a Chain Link of theirs · summon: a Summon-negation window · landed: right after their Summon succeeded · attack: their attack declaration */
  kind: 'link' | 'summon' | 'landed' | 'attack';
  at: number; turn: number; linkId?: number; uids?: string[]; label: string;
  answers: { card: string; how: string; effectId?: string }[];
  /** Value of their Chain Link (linkValue) / 2 = one of their bosses is involved (Summon / attack). */
  value?: number; boss?: boolean;
}
/** You used a negation: judged in the review (already negated / countered / low value). */
export interface NegationWatch { at: number; turn: number; userLinkId: number; card: string; targetId?: number; targetLabel: string; targetValue: number; targetAlreadyNegated: boolean; summon?: boolean }
/** Every Chain Link of the Duel (both players), as it was activated. */
export interface LinkRecord {
  id: number; at: number; turn: number; phase: string; turnPlayer: PlayerId; controller: PlayerId;
  effectId: string; cardId: string; uid: string; label: string; tags: string[];
  monsterEffect: boolean; fromZone: ZoneKind; cardActivation: boolean; cardType: 'monster' | 'spell' | 'trap'; targets: string[];
}
export interface MonsterSnap { uid: string; cardId: string; name: string; atk: number; boss: 0 | 1 | 2; position: 'attack' | 'defense' | null; extra: boolean }
/** The board when you activated something (for the review's "right target" heuristics). */
export interface ActionWatch {
  link: LinkRecord;
  theirs: MonsterSnap[];
  yourMonsters: number;
  lp: [number, number];
  /** Their Summon you answered (Torrential / Bottomless timing). */
  summon?: string[];
  /** Their attack you answered (Storming Mirror Force / Magic Cylinder timing). */
  attack?: { attacker: string; atk: number; target: string | null };
  /** Their Chain Link you responded to. */
  respondingTo?: number;
  /** Lode's Summon: activated effects of your Special Summoned monsters you could still have used first. */
  lockedByLode?: string[];
}
/** The board at the end of a turn (Bagooska's position, what you Set, what you held). */
export interface TurnEnd { turn: number; player: PlayerId; bagooska: 'attack' | 'defense' | null; sets: number; hand: string[] }
export interface DuelSession {
  config: DuelConfig;
  state: GameState;
  /** User-side commands in order (explicit and automatic): replaying them rebuilds the game. */
  log: Command[];
  passes: PassWatch[];
  negations: NegationWatch[];
  links: LinkRecord[];
  actions: ActionWatch[];
  turnEnds: TurnEnd[];
  /** Undo stack (practice mode): the session before each of your explicit commands. */
  history: { state: GameState; log: number; passes: number; negations: number; links: number; actions: number; turnEnds: number }[];
  aiErrors: number;
  ai: AI;
  /** The open state in which you issued your current activation (its prompts follow). */
  actBase?: GameState;
}

export function createDuel(config: DuelConfig, ai?: AI): DuelSession {
  const opp = opponentInfo(config.opponent);
  const oppDeck = config.oppDeck ?? opp.deck;
  const state = createGame({
    seed: config.seed >>> 0, first: config.first, draw: 5,
    decks: [{ main: expandDeck(config.userDeck.main), extra: expandDeck(config.userDeck.extra) }, { main: expandDeck(oppDeck.main), extra: expandDeck(oppDeck.extra) }],
  });
  return { config: { autoPass: 'smart', coach: true, ...config }, state, log: [], passes: [], negations: [], links: [], actions: [], turnEnds: [], history: [], aiErrors: 0, ai: ai ?? opp.createAI() };
}

// ------------------------------------------------------------------------------------------------ bookkeeping
function tagsOf(s: GameState, linkId: number, effectId: string): string[] {
  const l = s.chain.find((x) => x.id === linkId);
  if (l) return l.tags.slice() as string[];
  try { const t = getEffect(effectId).tags; return Array.isArray(t) ? (t as string[]).slice() : []; } catch { return []; }
}
function snapMonsters(s: GameState, p: PlayerId, opp: DuelConfig['opponent']): MonsterSnap[] {
  const know = matchupKnow(opp);
  return faceUpMonsters(s, p).map((c) => ({ uid: c.uid, cardId: c.cardId, name: currentName(s, c.uid), atk: currentAtk(s, c.uid), boss: bossLevel(s, c.uid, know), position: c.position, extra: isExtraDeckCard(getCard(c.cardId)) }));
}
/** Activated effects of your Special Summoned monsters on the field that you could use now (Lode's restriction locks them). */
function lodeLockable(s: GameState): string[] {
  if (s.pending || s.window || s.turnPlayer !== 0) return [];
  const out = new Set<string>();
  for (const m of legalMoves(s, 0)) {
    if (m.kind !== 'activate' || !m.uid || !m.effect || m.effect.kind === 'trigger' || m.effect.id === 'lode-summon') continue;
    const c = s.cards[m.uid];
    if (c.controller === 0 && (c.loc.zone === 'mmz' || c.loc.zone === 'emz') && c.special && c.faceUp) out.add(currentName(s, c.uid));
  }
  return [...out];
}
/** Record the Chain Links activated and the turns that ended between `prev` and `next`. */
function track(sess: DuelSession, prev: GameState, next: GameState): Pick<DuelSession, 'links' | 'actions' | 'turnEnds' | 'actBase'> {
  let { links, actions, turnEnds } = sess;
  let actBase = sess.actBase;
  for (let i = prev.events.length; i < next.events.length; i++) {
    const e = next.events[i];
    if (e.t !== 'activate') continue;
    const l = next.chain.find((x) => x.id === e.linkId);
    const rec: LinkRecord = {
      id: e.linkId, at: i, turn: next.turn, phase: next.phase, turnPlayer: next.turnPlayer, controller: e.player, effectId: e.effectId,
      cardId: next.cards[e.uid]?.cardId ?? '', uid: e.uid, label: e.label, tags: tagsOf(next, e.linkId, e.effectId),
      monsterEffect: l?.monsterEffect ?? e.cardType === 'monster', fromZone: e.fromZone, cardActivation: e.cardActivation, cardType: e.cardType, targets: l?.targets.slice() ?? [],
    };
    links = [...links, rec];
    if (e.player === 0) {
      const base = actBase ?? prev;
      const a = oppAttack(base, 0); const sm = oppSummon(base, 0); const t = oppTopLink(base, 0);
      const w: ActionWatch = {
        link: rec, theirs: snapMonsters(base, 1, sess.config.opponent), yourMonsters: fieldMonsters(base, 0).length, lp: [base.players[0].lp, base.players[1].lp],
      };
      if (sm) w.summon = sm.uids.slice();
      if (a) w.attack = { attacker: a.attacker, atk: currentAtk(base, a.attacker), target: a.target };
      if (t) w.respondingTo = t.id;
      if (e.effectId === 'lode-summon') w.lockedByLode = lodeLockable(base);
      actions = [...actions, w];
      actBase = undefined;
    }
  }
  if (next.turn !== prev.turn) {
    const p = prev.turnPlayer;
    const bag = faceUpMonsters(prev, p).find((c) => c.cardId === MY.BAGOOSKA);
    turnEnds = [...turnEnds, { turn: prev.turn, player: p, bagooska: bag ? (bag.position === 'defense' ? 'defense' : 'attack') : null, sets: spellTrapsControlled(prev, p).filter((c) => !c.faceUp).length, hand: prev.players[p].hand.map((u) => prev.cards[u].cardId) }];
  }
  return { links, actions, turnEnds, actBase };
}

// ------------------------------------------------------------------------------------------------ who acts
/** The automatic user-side command for this state (auto-pass / finishing a requested End Turn), or null. */
export function autoUserCommand(s: GameState, mode: AutoPass = 'smart', opp?: MetaDeckId): Command | null {
  if (s.result || s.pending) return null;
  if (s.window) {
    if (s.window.player !== 0) return null;
    const moves = legalMoves(s, 0);
    if (moves.every((m) => m.kind === 'pass')) return { type: 'pass' };
    if (s.window.kind === 'trigger' || mode === 'never') return null;
    if (mode === 'quick') return s.window.kind === 'quick' ? { type: 'pass' } : null;
    return answersFor(s, 0, opp).length ? null : { type: 'pass' };
  }
  if (s.turnPlayer === 0 && s.endTurnRequested && s.phase === 'end' && !s.chain.length && !s.summoning) return { type: 'endTurn' };
  return null;
}
/** Must you decide now (a prompt for you, a window you did not auto-pass, or your open turn)? */
export function needsUser(sess: DuelSession): boolean {
  const s = sess.state;
  if (s.result) return false;
  if (actor(s) !== 0) return false;
  return autoUserCommand(s, sess.config.autoPass, sess.config.opponent) === null;
}
function withTurnLimit(sess: DuelSession): DuelSession {
  const s = sess.state; const lim = sess.config.turnLimit;
  if (!lim || s.result || s.turn <= lim) return sess;
  const [a, b] = [s.players[0].lp, s.players[1].lp];
  return { ...sess, state: { ...s, result: { winner: a === b ? null : a > b ? 0 : 1, reason: `turn limit (${lim} turns): decided on LP` } } };
}

/**
 * One step that does not need you: an AI command (with a safe fallback if the AI errs) or an automatic user-side pass.
 * Returns null when you must act or the Duel is over.
 */
export function stepAI(sess: DuelSession): DuelSession | null {
  const cur = withTurnLimit(sess);
  const s = cur.state;
  if (s.result) return cur === sess ? null : cur;
  const who = actor(s);
  if (who === 0) {
    const auto = autoUserCommand(s, cur.config.autoPass, cur.config.opponent);
    if (!auto) return null;
    const next = apply(s, auto);
    if (next.lastError) return null;
    return { ...cur, ...track(cur, s, next), state: next, log: [...cur.log, auto] };
  }
  let cmd: Command;
  try { cmd = cur.ai.decide(s, 1); } catch { cmd = fallback(s); }
  let next = apply(s, cmd);
  let aiErrors = cur.aiErrors;
  if (!next.lastError && next.pending?.error && s.pending?.error && next.pending.prompt.key === s.pending.prompt.key) {
    // The AI keeps giving an answer the effect rejects: find one the engine accepts.
    aiErrors++;
    const b = bruteAnswer(s);
    next = b ? apply(s, b) : { ...s, result: { winner: 0, reason: 'the opponent AI could not answer a prompt' } };
  }
  if (next.lastError) {
    aiErrors++;
    next = apply(s, fallback(s));
    if (next.lastError) next = { ...s, result: { winner: 0, reason: `the opponent AI is stuck (${next.lastError})` } };
  }
  return { ...cur, ...track(cur, s, next), state: next, aiErrors };
}
function fallback(s: GameState): Command {
  if (s.pending) return answerCmd(s, defaultAnswer(s.pending.prompt));
  if (s.window) return { type: 'pass' };
  return { type: 'endTurn' };
}
/** Run until you must act (or the Duel ends). */
export function advance(sess: DuelSession, maxSteps = 6000): DuelSession {
  let cur = sess;
  for (let i = 0; i < maxSteps; i++) { const n = stepAI(cur); if (!n) return cur; cur = n; }
  return cur;
}

// ------------------------------------------------------------------------------------------------ your commands
/** Apply one of your commands (a move, or a prompt answer built with `answerCmd`). Does not advance the AI. */
export function userCommand(sess: DuelSession, cmd: Command): DuelSession {
  const s = sess.state;
  if (s.result) return sess;
  const next = apply(s, cmd);
  if (next.lastError) return { ...sess, state: next };
  const pre: DuelSession = !s.pending && cmd.type === 'activate' ? { ...sess, actBase: s } : !s.pending ? { ...sess, actBase: undefined } : sess;
  const out: DuelSession = { ...pre, ...track(pre, s, next), state: next, log: [...sess.log, cmd] };
  if (sess.config.practice) out.history = [...sess.history.slice(-80), { state: s, log: sess.log.length, passes: sess.passes.length, negations: sess.negations.length, links: sess.links.length, actions: sess.actions.length, turnEnds: sess.turnEnds.length }];
  // Coach bookkeeping (on decisions made in a window, not on prompt answers).
  if (!s.pending && s.window && s.window.player === 0) {
    const turn = s.turn;
    const know = matchupKnow(sess.config.opponent);
    if (cmd.type === 'pass' && s.window.kind !== 'trigger') {
      const ans = answersFor(s, 0, sess.config.opponent).map((a) => ({ card: a.card, how: a.how, effectId: a.effectId }));
      const l = oppTopLink(s, 0);
      const atk = oppAttack(s, 0); const sm = oppSummon(s, 0);
      const bossy = (uids: string[]) => uids.some((u) => bossLevel(s, u, know) > 0);
      const base = { at: s.events.length, turn, answers: ans };
      if (!ans.length) { /* nothing to record */ }
      else if (s.window.kind === 'summon' && s.summoning) out.passes = [...sess.passes, { ...base, kind: 'summon', uids: s.summoning.uids.slice(), label: `Summon of ${s.summoning.uids.map((u) => currentName(s, u)).join(', ')}`, boss: bossy(s.summoning.uids) }];
      else if (atk && !l) out.passes = [...sess.passes, { ...base, kind: 'attack', uids: [atk.attacker], label: `Attack by ${currentName(s, atk.attacker)} (${currentAtk(s, atk.attacker)})`, boss: bossy([atk.attacker]) }];
      else if (l) out.passes = [...sess.passes, { ...base, kind: 'link', linkId: l.id, label: l.label, value: linkValue(l), boss: bossy([l.uid]) }];
      else if (sm) out.passes = [...sess.passes, { ...base, kind: 'landed', uids: sm.uids.slice(), label: `Summon of ${sm.uids.map((u) => currentName(s, u)).join(', ')}`, boss: bossy(sm.uids) }];
    }
    if (cmd.type === 'activate') {
      let eff; try { eff = getEffect(cmd.effectId); } catch { eff = undefined; }
      const negates = !!eff && (eff.negatesSummon || (Array.isArray(eff.tags) && eff.tags.includes('negate')));
      if (negates) {
        const t = s.chain[s.chain.length - 1];
        const nb = { at: s.events.length, turn, userLinkId: s.nextLinkId, card: currentName(s, cmd.uid) };
        if (s.window.kind === 'summon' && s.summoning) out.negations = [...sess.negations, { ...nb, targetLabel: `Summon of ${s.summoning.uids.map((u) => currentName(s, u)).join(', ')}`, targetValue: 5, targetAlreadyNegated: false, summon: true }];
        else if (t && t.controller !== 0) out.negations = [...sess.negations, { ...nb, targetId: t.id, targetLabel: t.label, targetValue: linkValue(t), targetAlreadyNegated: t.negated }];
      }
    }
  }
  return out;
}
/** Answer your pending prompt. */
export function userAnswer(sess: DuelSession, value: unknown): DuelSession {
  if (!sess.state.pending) return sess;
  return userCommand(sess, answerCmd(sess.state, value));
}
export function cancelPrompt(sess: DuelSession): DuelSession { return { ...sess, state: { ...sess.state, pending: null, lastError: null } }; }
/** Practice mode: take back your last command (the AI's replies after it are undone too). */
export function undo(sess: DuelSession): DuelSession {
  const h = sess.history[sess.history.length - 1];
  if (!h) return sess;
  return {
    ...sess, state: h.state, log: sess.log.slice(0, h.log), passes: sess.passes.slice(0, h.passes), negations: sess.negations.slice(0, h.negations),
    links: sess.links.slice(0, h.links), actions: sess.actions.slice(0, h.actions), turnEnds: sess.turnEnds.slice(0, h.turnEnds), history: sess.history.slice(0, -1), actBase: undefined,
  };
}
export function concede(sess: DuelSession): DuelSession {
  if (sess.state.result) return sess;
  return { ...sess, state: { ...sess.state, pending: null, result: { winner: 1, reason: 'you conceded' } } };
}

// ------------------------------------------------------------------------------------------------ replay
/** Rebuild a game from its config and user-side log (resume after a reload, replays). */
export function replayDuel(config: DuelConfig, log: Command[], ai?: AI): DuelSession {
  let sess = createDuel(config, ai);
  let i = 0;
  for (let guard = 0; guard < 20000; guard++) {
    const s = sess.state;
    if (s.result) break;
    if (actor(s) === 0) {
      if (i >= log.length) break;
      // Same bookkeeping as live play (the review of a resumed game is complete); no undo history.
      const next = userCommand({ ...sess, config: { ...sess.config, practice: false } }, log[i]);
      if (next.state.lastError) break;
      sess = { ...next, config: sess.config };
      i++;
      continue;
    }
    const n = stepAI({ ...sess, config: { ...sess.config, autoPass: 'never' } });
    if (!n) break;
    sess = { ...n, config: sess.config };
  }
  return sess;
}
