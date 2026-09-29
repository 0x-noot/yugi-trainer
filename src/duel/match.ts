/**
 * Best-of-3 match procedure (Locals Simulator, Checkride, Duel Mode "Bo3"):
 *  game 1: coin flip, the winner chooses to go first or second; games 2–3: the loser of the previous game chooses;
 *  side decking between games (yours: suggested plan prefilled, editable 1-for-1; theirs: their module's side plan).
 * Pure data + functions (persisted by the Locals store); the games themselves are Duel sessions (session.ts).
 */
import type { DeckList, MetaDeckId } from '../cards/decks';
import type { Command, PlayerId } from '../engine/types';
import type { AI } from '../engine/ai';
import { nextRandom } from '../engine/rng';
import { opponentInfo, type OppSidePlan } from './opponents';
import { applyPlan, sideErrors, suggestedSide, EMPTY_PLAN, type SidePlanIds } from './sides';
import { createDuel, advance, userCommand, type DuelConfig, type DuelSession, type AutoPass } from './session';
import { reviewDuel, mistakeTags } from './review';
import { bruteAnswer } from '../opponents/lite/ai';

export interface MatchGame {
  n: number;
  first: PlayerId;
  winner: PlayerId | null;
  reason: string;
  turns: number;
  lp: [number, number];
  missed: number;
  wasted: number;
  /** What the missed / questionable plays were about (review tags), for the Locals "what to work on". */
  tags?: string[];
  userSide: SidePlanIds;
  oppSide: { in: { card: string; count: number }[]; out: { card: string; count: number }[]; notes: string };
}
export type MatchStage = 'choose' | 'side' | 'ready' | 'playing' | 'done';
export interface MatchState {
  opponent: MetaDeckId;
  seed: number;
  userBase: DeckList;
  games: MatchGame[];
  stage: MatchStage;
  /** Who won the coin flip for game 1. */
  coinWinner: PlayerId;
  /** Who decides the turn order of the next game. */
  chooser: PlayerId;
  nextFirst: PlayerId | null;
  userSide: SidePlanIds;
  oppPlan: OppSidePlan | null;
  winner: PlayerId | null | undefined;
  /** The game in progress (config + user-side log), so a reload can resume it. */
  current?: { config: DuelConfig; log: Command[] };
  settings: { autoPass: AutoPass; coach: boolean };
}

export const wins = (m: MatchState, p: PlayerId) => m.games.filter((g) => g.winner === p).length;
export const score = (m: MatchState) => `${wins(m, 0)}-${wins(m, 1)}`;

export function startMatch(opts: { opponent: MetaDeckId; seed: number; userDeck: DeckList; autoPass?: AutoPass; coach?: boolean }): MatchState {
  const r = nextRandom(opts.seed >>> 0);
  const coinWinner: PlayerId = r.value < 0.5 ? 0 : 1;
  const m: MatchState = {
    opponent: opts.opponent, seed: opts.seed >>> 0, userBase: opts.userDeck, games: [], stage: 'choose', coinWinner, chooser: coinWinner, nextFirst: null,
    userSide: EMPTY_PLAN, oppPlan: null, winner: undefined, settings: { autoPass: opts.autoPass ?? 'smart', coach: opts.coach ?? true },
  };
  return m.chooser === 1 ? aiChooses(m) : m;
}
function aiChooses(m: MatchState): MatchState {
  const first: PlayerId = opponentInfo(m.opponent).prefersFirst ? 1 : 0;
  return afterChoice({ ...m, nextFirst: first });
}
function afterChoice(m: MatchState): MatchState {
  if (!m.games.length) return { ...m, stage: 'ready', oppPlan: null };
  // Games 2–3: both players side. Theirs follows their plan for the known turn order; yours starts from the guide.
  const oppPlan = opponentInfo(m.opponent).sidePlan('primite', m.nextFirst === 1);
  const sug = suggestedSide(m.userBase, m.opponent);
  const userSide = m.games.length > 0 && (Object.keys(m.userSide.in).length || Object.keys(m.userSide.out).length) ? m.userSide : sug.plan;
  return { ...m, stage: 'side', oppPlan, userSide };
}
/** You decide the turn order (coin flip won, or you lost the previous game). */
export function chooseTurnOrder(m: MatchState, goFirst: boolean): MatchState {
  if (m.stage !== 'choose' || m.chooser !== 0) return m;
  return afterChoice({ ...m, nextFirst: goFirst ? 0 : 1 });
}
/** Confirm your side deck for the next game (throws the legality errors as a list). */
export function confirmSide(m: MatchState, plan: SidePlanIds): { match: MatchState; errors: string[] } {
  const errors = sideErrors(m.userBase, plan);
  if (errors.length) return { match: m, errors };
  return { match: { ...m, userSide: plan, stage: 'ready' }, errors: [] };
}
/** The Duel config of the next game. */
export function nextGameConfig(m: MatchState, practice = false): DuelConfig {
  const info = opponentInfo(m.opponent);
  const n = m.games.length;
  return {
    opponent: m.opponent, first: m.nextFirst ?? 0, seed: (m.seed + 7919 * (n + 1)) >>> 0,
    userDeck: n ? applyPlan(m.userBase, m.userSide) : m.userBase,
    oppDeck: n && m.oppPlan ? m.oppPlan.deck : info.deck,
    autoPass: m.settings.autoPass, coach: m.settings.coach, practice,
  };
}
export function beginGame(m: MatchState): { match: MatchState; config: DuelConfig } {
  const config = nextGameConfig(m);
  return { match: { ...m, stage: 'playing', current: { config, log: [] } }, config };
}
/** Store the in-progress game's log (for resume). */
export function saveProgress(m: MatchState, sess: DuelSession): MatchState { return m.current ? { ...m, current: { config: m.current.config, log: sess.log } } : m; }

/** Record a finished game and move to the next step (loser chooses; side; …) or finish the match. */
export function recordGame(m: MatchState, sess: DuelSession): MatchState {
  const s = sess.state;
  const rv = reviewDuel(sess);
  const g: MatchGame = {
    n: m.games.length + 1, first: sess.config.first, winner: s.result?.winner ?? null, reason: s.result?.reason ?? 'unfinished', turns: s.turn,
    lp: [s.players[0].lp, s.players[1].lp], missed: rv.missed.length, wasted: rv.wasted.length, tags: mistakeTags(rv),
    userSide: m.games.length ? m.userSide : EMPTY_PLAN,
    oppSide: m.games.length && m.oppPlan ? { in: m.oppPlan.in.map((x) => ({ card: x.card, count: x.count })), out: m.oppPlan.out.map((x) => ({ card: x.card, count: x.count })), notes: m.oppPlan.notes } : { in: [], out: [], notes: '' },
  };
  const games = [...m.games, g];
  const w0 = games.filter((x) => x.winner === 0).length, w1 = games.filter((x) => x.winner === 1).length;
  const base: MatchState = { ...m, games, current: undefined, nextFirst: null };
  if (w0 >= 2 || w1 >= 2 || games.length >= 3) return { ...base, stage: 'done', winner: w0 > w1 ? 0 : w1 > w0 ? 1 : null };
  const loser: PlayerId = g.winner === 0 ? 1 : g.winner === 1 ? 0 : (g.first === 0 ? 1 : 0);
  const next = { ...base, chooser: loser, stage: 'choose' as MatchStage };
  return loser === 1 ? aiChooses(next) : next;
}

// ------------------------------------------------------------------------------------------------ headless play
/** Play one game with an AI in your seat (tests, simulations). */
export function playHeadless(config: DuelConfig, you: AI, maxDecisions = 4000): DuelSession {
  let sess = advance(createDuel({ ...config, autoPass: 'never' }));
  for (let i = 0; i < maxDecisions && !sess.state.result; i++) {
    const s = sess.state;
    const cmd = you.decide(s, 0);
    let next = userCommand(sess, cmd);
    if (next.state.lastError) next = userCommand(sess, s.pending ? { ...s.pending.cmd, choices: [...(s.pending.cmd.choices ?? []), s.pending.prompt.options[0].value] } as Command : s.window ? { type: 'pass' } : { type: 'endTurn' });
    if (!next.state.lastError && next.state.pending?.error && s.pending) { const b = bruteAnswer(s); next = b ? userCommand(sess, b) : next; if (next.state.pending?.error) break; }
    if (next.state.lastError) break;
    sess = advance(next);
  }
  return sess;
}
/**
 * Play a whole Bo3 with an AI in your seat (tests, the Locals autopilot): you go first when you choose (unless
 * `goFirst: false`), and you side with the suggested plan between games.
 */
export function playMatchHeadless(opts: { opponent: MetaDeckId; seed: number; userDeck: DeckList; turnLimit?: number; goFirst?: boolean }, you: AI): MatchState {
  let m = startMatch({ ...opts, coach: false });
  for (let guard = 0; guard < 10 && m.stage !== 'done'; guard++) {
    if (m.stage === 'choose') m = chooseTurnOrder(m, opts.goFirst ?? true);
    if (m.stage === 'side') m = confirmSide(m, m.userSide).match.stage === 'ready' ? confirmSide(m, m.userSide).match : { ...m, userSide: EMPTY_PLAN, stage: 'ready' };
    if (m.stage === 'ready') {
      const { match, config } = beginGame(m);
      const sess = playHeadless({ ...config, turnLimit: opts.turnLimit ?? 40 }, you);
      m = recordGame(match, sess);
    }
  }
  return m;
}
