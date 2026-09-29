/**
 * Locals Simulator: a 5-round Swiss of NPC players (decks drawn by META_DECKS weights), your matches are real
 * best-of-3s (src/duel/match.ts), every other table is simulated with the rating model (sim.ts); then a top cut.
 * Pure data + functions; persisted per profile by store.ts.
 */
import { META_DECKS, type DeckList, type MetaDeckId } from '../cards/decks';
import type { PlayerId } from '../engine/types';
import { startMatch, playMatchHeadless, score, wins, type MatchState, type MatchGame } from '../duel/match';
import type { AutoPass } from '../duel/session';
import { primitePilot } from '../duel/pilot';
import { mulberry, shuffled, pairRound, standings, bracketSeeds, type SwissMatch, type SwissPlayer, type Standing, type Rand } from './swiss';
import { simulateMatch, gameWinP, matchWinP, USER_DECK, PRIMITE_GAME_WIN } from './sim';

export const USER_ID = 'you';
export interface UserResult {
  stage: string;
  oppId: string; oppName: string; oppDeck: MetaDeckId;
  winner: PlayerId | null;
  score: string;
  games: MatchGame[];
  bye?: boolean;
  /** Decided by the rating model ("Simulate this match / the rest of the event"), not played on the table. */
  simulated?: boolean;
  /** Played on the engine by the Primite Traps autopilot ("Autopilot this match"), not by you. */
  autopilot?: boolean;
}
export interface TopCut { size: number; seeds: string[]; rounds: { name: string; matches: SwissMatch[] }[]; eliminated: boolean }
export type LocalsStage = 'pairings' | 'match' | 'round-done' | 'swiss-done' | 'topcut' | 'done';
export interface Tournament {
  id: string;
  name: string;
  createdAt: number;
  seed: number;
  players: SwissPlayer[];
  rounds: number;
  round: number;
  matches: SwissMatch[];
  stage: LocalsStage;
  userMatch: MatchState | null;
  userOpp: string | null;
  results: UserResult[];
  topCut: TopCut | null;
  userDeck: DeckList;
  settings: { autoPass: AutoPass; coach: boolean };
}

const NAMES = ['Kaiba_Fan88', 'Mira S.', 'Duelist Dan', 'Tomas R.', 'Priya K.', 'Big Jim', 'Lena W.', 'Sato', 'Chris P.', 'Ava M.', 'Noah B.', 'Zara Q.', 'Omar H.', 'Ines D.', 'Kevin L.', 'Rin T.', 'Marco V.', 'Hana Y.', 'Ethan G.', 'Sofia R.', 'Luca F.', 'Maya J.', 'Diego A.', 'Yuki N.', 'Ben C.', 'Chloe Z.', 'Sam O.', 'Lily E.', 'Arjun P.', 'Nina K.', 'Felix M.', 'Ruby S.'];
const round2 = (x: number) => Math.round(x);

export function drawDeck(rand: Rand): MetaDeckId {
  let x = rand();
  for (const d of META_DECKS) { x -= d.weight; if (x <= 0) return d.id; }
  return META_DECKS[META_DECKS.length - 1].id;
}
export function createTournament(opts: { seed: number; userName: string; userDeck: DeckList; size?: number; rounds?: number; autoPass?: AutoPass; coach?: boolean }): Tournament {
  const seed = opts.seed >>> 0;
  const rand = mulberry(seed);
  const size = Math.max(8, Math.min(32, opts.size ?? 24));
  const names = shuffled(NAMES, rand).slice(0, size - 1);
  const npcs: SwissPlayer[] = names.map((name, i) => ({ id: `p${i + 1}`, name, deck: drawDeck(rand), rating: round2(1500 + (rand() + rand() + rand() - 1.5) * 160) }));
  return {
    id: `t${seed.toString(36)}`, name: `Locals #${(seed % 900) + 100}`, createdAt: Date.now(), seed,
    players: [{ id: USER_ID, name: opts.userName || 'You', deck: USER_DECK, rating: 1500, isUser: true }, ...npcs],
    rounds: opts.rounds ?? 5, round: 0, matches: [], stage: 'pairings', userMatch: null, userOpp: null, results: [], topCut: null,
    userDeck: opts.userDeck, settings: { autoPass: opts.autoPass ?? 'smart', coach: opts.coach ?? true },
  };
}
const rngFor = (t: Tournament, salt: number) => mulberry((t.seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
export const playerOf = (t: Tournament, id: string) => t.players.find((p) => p.id === id)!;

/** Pair the next Swiss round; your match is set up (or your bye recorded). */
export function startRound(t: Tournament): Tournament {
  if (t.stage !== 'pairings' && t.stage !== 'round-done') return t;
  if (t.round >= t.rounds) return { ...t, stage: 'swiss-done' };
  const round = t.round + 1;
  const pairs = pairRound(t.players, t.matches, round, rngFor(t, round));
  const matches = [...t.matches, ...pairs.map(([a, b], i) => ({ round, table: i + 1, a, b, winner: b === null ? a : undefined, games: (b === null ? [2, 0] : [0, 0]) as [number, number] }))];
  const mine = pairs.find(([a, b]) => a === USER_ID || b === USER_ID);
  let next: Tournament = { ...t, round, matches };
  if (!mine || mine[1] === null) {
    next = { ...next, results: [...t.results, { stage: `Round ${round}`, oppId: '-', oppName: 'Bye', oppDeck: 'M1', winner: 0, score: '2-0', games: [], bye: true }] };
    return finishRoundTables(next);
  }
  const oppId = mine[0] === USER_ID ? mine[1]! : mine[0];
  const opp = playerOf(t, oppId);
  const userMatch = startMatch({ opponent: opp.deck as MetaDeckId, seed: (t.seed + round * 104729) >>> 0, userDeck: t.userDeck, autoPass: t.settings.autoPass, coach: t.settings.coach });
  return { ...next, stage: 'match', userMatch, userOpp: oppId };
}
/** Simulate every table of the current round except yours. */
function simulateOthers(t: Tournament, list: SwissMatch[], salt: number): SwissMatch[] {
  const rand = rngFor(t, salt);
  return list.map((m) => {
    if (m.winner !== undefined || m.b === null || m.a === USER_ID || m.b === USER_ID) return m;
    return { ...m, ...simulateMatch(rand, playerOf(t, m.a), playerOf(t, m.b)) };
  });
}
function finishRoundTables(t: Tournament): Tournament {
  const matches = simulateOthers(t, t.matches, 1000 + t.round);
  return { ...t, matches, stage: t.round >= t.rounds ? 'swiss-done' : 'round-done' };
}
/** Record your finished Bo3 (match.stage === 'done') and simulate the other tables. */
export function finishUserMatch(t: Tournament, match: MatchState): Tournament {
  if (!t.userOpp || match.stage !== 'done') return { ...t, userMatch: match };
  const opp = playerOf(t, t.userOpp);
  const res: UserResult = { stage: t.stage === 'topcut' ? currentCutName(t) : `Round ${t.round}`, oppId: opp.id, oppName: opp.name, oppDeck: opp.deck as MetaDeckId, winner: match.winner ?? null, score: score(match), games: match.games };
  return recordUserResult(t, res, [wins(match, 0), wins(match, 1)]);
}
/** Your result (games won by you, by them) into the pairing / bracket, then the other tables. */
function recordUserResult(t: Tournament, res: UserResult, g: [number, number]): Tournament {
  const winnerId = res.winner === 0 ? USER_ID : res.winner === 1 ? res.oppId : null;
  const setMine = (m: SwissMatch): SwissMatch => {
    if (!(m.a === USER_ID || m.b === USER_ID) || m.winner !== undefined) return m;
    return { ...m, winner: winnerId, games: m.a === USER_ID ? g : [g[1], g[0]] };
  };
  if (t.stage === 'topcut' && t.topCut) {
    const tc = t.topCut;
    const cur = tc.rounds[tc.rounds.length - 1];
    const rounds = [...tc.rounds.slice(0, -1), { ...cur, matches: cur.matches.map(setMine) }];
    return advanceTopCut({ ...t, userMatch: null, userOpp: null, results: [...t.results, res], topCut: { ...tc, rounds, eliminated: res.winner !== 0 } });
  }
  const next: Tournament = { ...t, matches: t.matches.map(setMine), userMatch: null, userOpp: null, results: [...t.results, res] };
  return finishRoundTables(next);
}
/**
 * Decide your current match with the rating model instead of playing it (like every other table). In the top cut a
 * drawn simulation goes to the higher seed. Deterministic by seed.
 */
export function simulateUserMatch(t: Tournament): Tournament {
  if (!t.userOpp || !t.userMatch || (t.stage !== 'match' && t.stage !== 'topcut')) return t;
  const opp = playerOf(t, t.userOpp);
  const me = playerOf(t, USER_ID);
  const rand = rngFor(t, 7000 + t.round * 16 + (t.topCut?.rounds.length ?? 0));
  const r = simulateMatch(rand, me, opp);
  let winner: PlayerId | null = r.winner === null ? null : r.winner === USER_ID ? 0 : 1;
  let g: [number, number] = [r.games[0], r.games[1]];
  if (winner === null && t.stage === 'topcut' && t.topCut) {
    winner = t.topCut.seeds.indexOf(USER_ID) < t.topCut.seeds.indexOf(opp.id) ? 0 : 1;
    g = winner === 0 ? [2, 1] : [1, 2];
  }
  const res: UserResult = { stage: t.stage === 'topcut' ? currentCutName(t) : `Round ${t.round}`, oppId: opp.id, oppName: opp.name, oppDeck: opp.deck as MetaDeckId, winner, score: `${g[0]}-${g[1]}`, games: [], simulated: true };
  return recordUserResult(t, res, g);
}
/**
 * "Autopilot this match": the Primite Traps autopilot (src/duel/pilot.ts) plays your current match on the engine against
 * their AI — real games, the suggested side plan between games, you go first when you choose. Deterministic by seed.
 * The games count for the standings; the review keeps them apart from your own play.
 */
export function autopilotUserMatch(t: Tournament, opts: { goFirst?: boolean; turnLimit?: number } = {}): Tournament {
  if (!t.userOpp || !t.userMatch || (t.stage !== 'match' && t.stage !== 'topcut')) return t;
  const opp = playerOf(t, t.userOpp);
  const m = playMatchHeadless({ opponent: t.userMatch.opponent, seed: t.userMatch.seed, userDeck: t.userDeck, turnLimit: opts.turnLimit ?? 40, goFirst: opts.goFirst }, primitePilot(t.userMatch.opponent));
  let winner: PlayerId | null = m.winner ?? null;
  let g: [number, number] = [wins(m, 0), wins(m, 1)];
  if (winner === null && t.stage === 'topcut' && t.topCut) { winner = t.topCut.seeds.indexOf(USER_ID) < t.topCut.seeds.indexOf(opp.id) ? 0 : 1; g = winner === 0 ? [2, 1] : [1, 2]; }
  const res: UserResult = { stage: t.stage === 'topcut' ? currentCutName(t) : `Round ${t.round}`, oppId: opp.id, oppName: opp.name, oppDeck: opp.deck as MetaDeckId, winner, score: `${g[0]}-${g[1]}`, games: m.games, autopilot: true };
  return recordUserResult(t, res, g);
}

/** "Simulate the rest of the event": every remaining round (yours included), then the top cut, by the rating model. */
export function simulateRest(t: Tournament): Tournament {
  let cur = t;
  for (let guard = 0; guard < 40 && cur.stage !== 'done'; guard++) {
    if (cur.stage === 'pairings' || cur.stage === 'round-done') cur = startRound(cur);
    else if (cur.stage === 'match' || (cur.stage === 'topcut' && cur.userMatch)) cur = simulateUserMatch(cur);
    else if (cur.stage === 'swiss-done') cur = startTopCut(cur);
    else if (cur.stage === 'topcut') cur = skipTopCut(cur);
    else break;
  }
  return cur;
}
export function updateUserMatch(t: Tournament, match: MatchState): Tournament { return { ...t, userMatch: match }; }

// ------------------------------------------------------------------------------------------------ standings + top cut
export function currentStandings(t: Tournament): Standing[] { return standings(t.players, t.matches); }
export function cutSize(t: Tournament): number { const n = t.players.length; return n >= 16 ? 8 : n >= 8 ? 4 : 2; }
const CUT_NAMES: Record<number, string> = { 8: 'Quarterfinal', 4: 'Semifinal', 2: 'Final' };
function currentCutName(t: Tournament): string { const tc = t.topCut!; return tc.rounds[tc.rounds.length - 1]?.name ?? 'Top cut'; }
/** Seed the top cut from the final Swiss standings; your first elimination match is set up if you made it. */
export function startTopCut(t: Tournament): Tournament {
  if (t.stage !== 'swiss-done') return t;
  const size = cutSize(t);
  const seeds = currentStandings(t).slice(0, size).map((r) => r.id);
  const first = bracketSeeds(size).map(([a, b], i) => ({ round: t.rounds + 1, table: i + 1, a: seeds[a - 1], b: seeds[b - 1], winner: undefined, games: [0, 0] as [number, number] }));
  const tc: TopCut = { size, seeds, rounds: [{ name: CUT_NAMES[size] ?? `Top ${size}`, matches: first }], eliminated: !seeds.includes(USER_ID) };
  return advanceTopCut({ ...t, stage: 'topcut', topCut: tc });
}
/** Simulate what does not involve you; set up your next elimination match; pair the next bracket round. */
function advanceTopCut(t: Tournament): Tournament {
  let tc = t.topCut!;
  for (let guard = 0; guard < 8; guard++) {
    const k = tc.rounds.length - 1;
    const cur = tc.rounds[k];
    const sim = simulateOthers(t, cur.matches, 5000 + k);
    tc = { ...tc, rounds: [...tc.rounds.slice(0, -1), { ...cur, matches: sim }] };
    const mine = sim.find((m) => (m.a === USER_ID || m.b === USER_ID) && m.winner === undefined);
    if (mine) {
      const oppId = mine.a === USER_ID ? mine.b! : mine.a;
      const opp = playerOf(t, oppId);
      const userMatch = startMatch({ opponent: opp.deck as MetaDeckId, seed: (t.seed + (20 + k) * 104729) >>> 0, userDeck: t.userDeck, autoPass: t.settings.autoPass, coach: t.settings.coach });
      return { ...t, topCut: tc, userMatch, userOpp: oppId, stage: 'topcut' };
    }
    // Draws in elimination rounds are replayed: the higher seed advances.
    const winners = sim.map((m) => m.winner ?? (tc.seeds.indexOf(m.a) < tc.seeds.indexOf(m.b!) ? m.a : m.b!));
    if (winners.length === 1) return { ...t, topCut: tc, stage: 'done', userMatch: null, userOpp: null };
    const nextMatches = [];
    for (let i = 0; i + 1 < winners.length; i += 2) nextMatches.push({ round: t.rounds + 2 + k, table: i / 2 + 1, a: winners[i], b: winners[i + 1], winner: undefined, games: [0, 0] as [number, number] });
    tc = { ...tc, rounds: [...tc.rounds, { name: CUT_NAMES[winners.length] ?? `Top ${winners.length}`, matches: nextMatches }] };
  }
  return { ...t, topCut: tc, stage: 'done' };
}
/** Skip the top cut (or finish without playing it): everything is simulated, you included (rating model). */
export function skipTopCut(t: Tournament): Tournament {
  if (t.stage === 'swiss-done') t = startTopCut(t);
  if (t.stage !== 'topcut' || !t.topCut) return { ...t, stage: 'done' };
  const tc = t.topCut;
  const k = tc.rounds.length - 1; const cur = tc.rounds[k];
  const rand = rngFor(t, 9000 + k);
  const matches = cur.matches.map((m) => (m.winner !== undefined || !m.b ? m : { ...m, ...simulateMatch(rand, playerOf(t, m.a), playerOf(t, m.b)) }));
  const t2: Tournament = { ...t, userMatch: null, userOpp: null, topCut: { ...tc, rounds: [...tc.rounds.slice(0, -1), { ...cur, matches }], eliminated: true } };
  const next = advanceTopCut(t2);
  return next.stage === 'done' ? next : skipTopCut(next);
}
/** Final placement of each player (top cut first, then Swiss order). */
export function finalPlacements(t: Tournament): { id: string; name: string; deck: string; place: string; isUser: boolean }[] {
  const st = currentStandings(t);
  const place = new Map<string, string>();
  if (t.topCut && t.stage === 'done') {
    const rounds = t.topCut.rounds;
    const last = rounds[rounds.length - 1];
    const fin = last.matches[0];
    if (fin && fin.winner !== undefined) { const champ = fin.winner ?? fin.a; place.set(champ, '1st'); place.set(champ === fin.a ? fin.b! : fin.a, '2nd'); }
    for (let k = rounds.length - 2; k >= 0; k--) {
      const label = rounds[k].name === 'Semifinal' ? 'Top 4' : rounds[k].name === 'Quarterfinal' ? 'Top 8' : `Top ${rounds[k].matches.length * 2}`;
      for (const m of rounds[k].matches) { const loser = m.winner === m.a ? m.b : m.a; if (loser && !place.has(loser)) place.set(loser, label); }
    }
  }
  const out = st.map((r) => ({ id: r.id, name: r.name, deck: r.deck, isUser: r.isUser, place: place.get(r.id) ?? `${r.rank}th` }));
  const order = (p: string) => (p === '1st' ? 0 : p === '2nd' ? 1 : p === 'Top 4' ? 2 : p === 'Top 8' ? 3 : 4);
  return out.sort((a, b) => order(a.place) - order(b.place) || st.findIndex((r) => r.id === a.id) - st.findIndex((r) => r.id === b.id)).map((x, i) => ({ ...x, place: x.place.endsWith('th') ? ordinal(i + 1) : x.place }));
}
function ordinal(n: number): string { const s = ['th', 'st', 'nd', 'rd']; const v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

// ------------------------------------------------------------------------------------------------ review
export interface LocalsReview {
  /** Swiss record (W-L[-D]). */
  record: string;
  /** Top-cut record, if you played it. */
  topCutRecord: string;
  placement: string;
  byDeck: { deck: MetaDeckId; wins: number; losses: number; draws: number }[];
  games: { first: number; firstWins: number; second: number; secondWins: number };
  missed: number;
  wasted: number;
  lessons: string[];
}
/** Readable "what to work on" per review tag (src/duel/review.ts). */
const TAG_LESSON: Record<string, string> = {
  interrupt: 'missed interrupts: with coach hints on, read their search / Summon / attack before you pass.',
  negation: 'hand traps negated or wasted on already-negated effects: bait their negation first.',
  'summon-trap': 'Summon Traps on the wrong target (or not on their boss): Bottomless Trap Hole waits for the boss, Torrential Tribute for a board bigger than yours.',
  'attack-trap': 'attack Traps on the wrong attack: Magic Cylinder on a big attacker, Storming Mirror Force when it returns 2+ monsters or an Extra Deck boss.',
  removal: 'removal on the wrong card: Drillbeam, Book of Moon and Eldlich go on the boss the Matchup Lab names.',
  drnm: 'Dark Ruler No More timing: Main Phase 1, to clear the way; your opponent takes no damage after it.',
  'hand-trap': 'hand traps spent before the card that mattered: hold Ash / Impermanence for their choke point.',
  setup: 'turn-1 setup: going first, Set the Traps the matchup plan names.',
};
/** The deck you are most likely to beat and the expected results of an event (the rating model, honest numbers). */
export interface ExpectedEvent { perDeck: { deck: MetaDeckId; name: string; game: number; match: number }[]; matchWin: number; expectedWins: number; winningRecord: number; rounds: number }
/** What to expect from this deck at a locals of the current meta (average opponent, 1500 rating). */
export function expectedEvent(rounds = 5): ExpectedEvent {
  const perDeck = META_DECKS.map((d) => { const game = gameWinP(1500, USER_DECK, 1500, d.id); return { deck: d.id, name: d.name, game, match: matchWinP(game) }; });
  const matchWin = perDeck.reduce((a, x, i) => a + META_DECKS[i].weight * x.match, 0);
  // P(at least ceil(rounds/2)+… wins): a winning record, binomial on the average match-win chance.
  const need = Math.floor(rounds / 2) + 1;
  let winningRecord = 0;
  for (let k = need; k <= rounds; k++) winningRecord += binom(rounds, k) * matchWin ** k * (1 - matchWin) ** (rounds - k);
  return { perDeck, matchWin, expectedWins: matchWin * rounds, winningRecord, rounds };
}
function binom(n: number, k: number): number { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; }
export { PRIMITE_GAME_WIN };

export function tournamentReview(t: Tournament): LocalsReview {
  const played = t.results.filter((r) => !r.bye);
  const swiss = t.results.filter((r) => r.stage.startsWith('Round'));
  const cut = t.results.filter((r) => !r.stage.startsWith('Round'));
  const w = swiss.filter((r) => r.winner === 0).length, l = swiss.filter((r) => r.winner === 1).length, d = swiss.filter((r) => r.winner === null).length;
  const topCutRecord = cut.length ? `${cut.filter((r) => r.winner === 0).length}-${cut.filter((r) => r.winner !== 0).length}` : '';
  const byDeck = new Map<MetaDeckId, { wins: number; losses: number; draws: number }>();
  for (const r of played) { const e = byDeck.get(r.oppDeck) ?? { wins: 0, losses: 0, draws: 0 }; if (r.winner === 0) e.wins++; else if (r.winner === 1) e.losses++; else e.draws++; byDeck.set(r.oppDeck, e); }
  // Game statistics only from the games YOU played (not the autopilot's).
  const games = played.filter((r) => !r.autopilot).flatMap((r) => r.games);
  const g = { first: games.filter((x) => x.first === 0).length, firstWins: games.filter((x) => x.first === 0 && x.winner === 0).length, second: games.filter((x) => x.first === 1).length, secondWins: games.filter((x) => x.first === 1 && x.winner === 0).length };
  const missed = games.reduce((a, x) => a + x.missed, 0), wasted = games.reduce((a, x) => a + x.wasted, 0);
  const lessons: string[] = [];
  for (const [deck, e] of byDeck) if (e.losses > e.wins) lessons.push(`Lost to ${META_DECKS.find((m) => m.id === deck)?.name}: study its choke points and the removal to save in the Matchup Lab.`);
  const tags: Record<string, number> = {};
  for (const x of games) for (const tg of x.tags ?? []) tags[tg] = (tags[tg] ?? 0) + 1;
  for (const [tg, n] of Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 3)) if (n >= 2 && TAG_LESSON[tg]) lessons.push(`${n}× ${TAG_LESSON[tg]}`);
  if (!Object.keys(tags).length && missed >= 3) lessons.push(`${missed} missed interrupts: turn on coach hints, and read their search / Summon / attack before passing.`);
  if (g.second && g.secondWins / g.second < 0.25) lessons.push('Going second is the hard half: practise the breaker turn (Dark Ruler No More or Drillbeam on the boss, Lode + Roar for two bodies) in the Core Lines Lab.');
  if (g.first && g.firstWins / g.first < 0.25) lessons.push('Going first: the Bagooska lock in Defense Position plus Set Traps is the plan; hold a hand trap for their first search.');
  if (!lessons.length) lessons.push('Solid event for a casual deck. Keep drilling the Gotcha Gym to keep your Trap timing sharp.');
  const me = finalPlacements(t).find((x) => x.isUser);
  return { record: `${w}-${l}${d ? `-${d}` : ''}`, topCutRecord, placement: me?.place ?? '-', byDeck: [...byDeck.entries()].map(([deck, e]) => ({ deck, ...e })), games: g, missed, wasted, lessons };
}
