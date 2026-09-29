import { describe, it, expect } from 'vitest';
import '../engine';
import { PRIMITE_TRAPS_DECK, META_DECKS } from '../cards/decks';
import { mulberry, pairRound, standings, bracketSeeds, type SwissMatch, type SwissPlayer } from './swiss';
import { simulateMatch, gameWinP, matchWinP, USER_DECK, PRIMITE_GAME_WIN, isUserDeck } from './sim';
import { createTournament, startRound, finishUserMatch, simulateUserMatch, autopilotUserMatch, simulateRest, startTopCut, skipTopCut, currentStandings, finalPlacements, tournamentReview, expectedEvent, drawDeck, USER_ID, type Tournament } from './tournament';
import type { MatchState } from '../duel/match';

function players(n: number): SwissPlayer[] { return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, deck: 'M1', rating: 1500 + (i % 7) * 20, isUser: i === 0 })); }
function playSwiss(ps: SwissPlayer[], rounds: number, seed: number): SwissMatch[] {
  const rand = mulberry(seed);
  let ms: SwissMatch[] = [];
  for (let r = 1; r <= rounds; r++) {
    const pairs = pairRound(ps, ms, r, rand);
    ms = [...ms, ...pairs.map(([a, b], i) => ({ round: r, table: i + 1, a, b, winner: b === null ? a : undefined, games: (b === null ? [2, 0] : [0, 0]) as [number, number] }))];
    ms = ms.map((m) => (m.winner !== undefined || !m.b ? m : { ...m, ...simulateMatch(rand, ps.find((p) => p.id === m.a)!, ps.find((p) => p.id === m.b)!) }));
  }
  return ms;
}

describe('Swiss pairing', () => {
  it('24 players × 5 rounds: everyone plays once per round, no rematches, round 1 random', () => {
    const ps = players(24);
    const ms = playSwiss(ps, 5, 42);
    for (let r = 1; r <= 5; r++) {
      const ids = ms.filter((m) => m.round === r).flatMap((m) => [m.a, m.b]).filter(Boolean);
      expect(new Set(ids).size).toBe(24);
      expect(ids.length).toBe(24);
    }
    const seen = new Set<string>();
    for (const m of ms) { const k = [m.a, m.b].sort().join('|'); expect(seen.has(k), `rematch ${k}`).toBe(false); seen.add(k); }
  });
  it('later rounds pair players on (nearly) equal points', () => {
    const ps = players(32);
    const ms = playSwiss(ps, 4, 7);
    const before = ms.filter((m) => m.round < 4);
    const pts = new Map(standings(ps, before).map((r) => [r.id, r.points]));
    const r4 = ms.filter((m) => m.round === 4);
    const diffs = r4.map((m) => Math.abs((pts.get(m.a) ?? 0) - (pts.get(m.b!) ?? 0)));
    expect(diffs.filter((d) => d === 0).length).toBeGreaterThanOrEqual(r4.length - 3);
    expect(Math.max(...diffs)).toBeLessThanOrEqual(3);
  });
  it('odd fields: one bye per round, never twice to the same player, never to you', () => {
    const ps = players(23);
    const ms = playSwiss(ps, 5, 3);
    const byes = ms.filter((m) => m.b === null);
    expect(byes.length).toBe(5);
    expect(new Set(byes.map((m) => m.a)).size).toBe(5);
    expect(byes.some((m) => m.a === 'p0')).toBe(false);
  });
  it('standings: 3 points per win, 1 per draw, OMW% tiebreak', () => {
    const ps = players(4);
    const ms: SwissMatch[] = [
      { round: 1, table: 1, a: 'p0', b: 'p1', winner: 'p0', games: [2, 0] }, { round: 1, table: 2, a: 'p2', b: 'p3', winner: null, games: [1, 1] },
      { round: 2, table: 1, a: 'p0', b: 'p2', winner: 'p2', games: [1, 2] }, { round: 2, table: 2, a: 'p1', b: 'p3', winner: 'p1', games: [2, 1] },
    ];
    const st = standings(ps, ms);
    const pts = Object.fromEntries(st.map((r) => [r.id, r.points]));
    expect(pts).toEqual({ p0: 3, p1: 3, p2: 4, p3: 1 });
    expect(st[0].id).toBe('p2');
    // p0 and p1 tie on points: p0 played p1 (3 pts) and p2 (4), p1 played p0 (3) and p3 (1) → p0 has the better OMW%.
    expect(st.findIndex((r) => r.id === 'p0')).toBeLessThan(st.findIndex((r) => r.id === 'p1'));
  });
  it('top-cut brackets keep seeds 1 and 2 apart', () => {
    expect(bracketSeeds(8)).toEqual([[1, 8], [4, 5], [2, 7], [3, 6]]);
    expect(bracketSeeds(4)).toEqual([[1, 4], [2, 3]]);
  });
});

describe('Locals Simulator', () => {
  it('draws opponents by META_DECKS weights', () => {
    const rand = mulberry(99);
    const n = 6000;
    const counts: Record<string, number> = {};
    for (let i = 0; i < n; i++) { const d = drawDeck(rand); counts[d] = (counts[d] ?? 0) + 1; }
    for (const d of META_DECKS) expect(Math.abs(counts[d.id] / n - d.weight)).toBeLessThan(0.03);
  });
  it('runs a whole event: 5 Swiss rounds (your matches recorded), a top cut and a review; deterministic by seed', () => {
    const fake = (m: MatchState, youWin: boolean): MatchState => ({ ...m, stage: 'done', winner: youWin ? 0 : 1, games: [
      { n: 1, first: 0, winner: youWin ? 0 : 1, reason: 'LP reached 0', turns: 6, lp: [8000, 0], missed: 1, wasted: 0, userSide: { in: {}, out: {} }, oppSide: { in: [], out: [], notes: '' } },
      { n: 2, first: 1, winner: youWin ? 0 : 1, reason: 'LP reached 0', turns: 7, lp: [8000, 0], missed: 0, wasted: 1, userSide: { in: {}, out: {} }, oppSide: { in: [], out: [], notes: '' } },
    ] });
    const run = (seed: number) => {
      let t: Tournament = createTournament({ seed, userName: 'Tester', userDeck: PRIMITE_TRAPS_DECK });
      expect(t.players.length).toBe(24);
      for (let r = 1; r <= 5; r++) {
        t = startRound(t);
        expect(t.round).toBe(r);
        if (t.stage === 'match') { expect(t.userMatch).not.toBeNull(); expect(t.userMatch!.opponent).toBe(t.players.find((p) => p.id === t.userOpp)!.deck); t = finishUserMatch(t, fake(t.userMatch!, r !== 3)); }
        expect(t.matches.filter((m) => m.round === r).every((m) => m.winner !== undefined)).toBe(true);
      }
      expect(t.stage).toBe('swiss-done');
      const me = currentStandings(t).find((x) => x.id === USER_ID)!;
      expect(me.points).toBe(12);
      t = startTopCut(t);
      for (let i = 0; i < 4 && t.stage === 'topcut'; i++) t = t.userMatch ? finishUserMatch(t, fake(t.userMatch, true)) : skipTopCut(t);
      expect(t.stage).toBe('done');
      const fp = finalPlacements(t);
      expect(fp.length).toBe(24);
      expect(fp.filter((x) => x.place === '1st').length).toBe(1);
      const rv = tournamentReview(t);
      expect(rv.record.startsWith('4-1')).toBe(true);
      expect(rv.missed).toBeGreaterThan(0);
      return JSON.stringify(t.matches);
    };
    expect(run(2024)).toBe(run(2024));
  });
  it('skipping the top cut simulates it to a champion', () => {
    let t = createTournament({ seed: 5, userName: 'X', userDeck: PRIMITE_TRAPS_DECK, size: 12, rounds: 4 });
    for (let r = 0; r < 4; r++) { t = startRound(t); if (t.userMatch) t = finishUserMatch(t, { ...t.userMatch, stage: 'done', winner: 1, games: [] }); }
    t = skipTopCut(t);
    expect(t.stage).toBe('done');
    expect(t.topCut?.size).toBe(4);
    expect(finalPlacements(t)[0].place).toBe('1st');
  });
  it('your entry plays Primite Traps; the rating model uses its measured matchups (an underdog everywhere, honest)', () => {
    const t = createTournament({ seed: 1, userName: 'X', userDeck: PRIMITE_TRAPS_DECK });
    expect(t.players[0].deck).toBe(USER_DECK);
    expect(isUserDeck(USER_DECK)).toBe(true);
    for (const d of META_DECKS) {
      const p = gameWinP(1500, USER_DECK, 1500, d.id);
      expect(p, d.id).toBeCloseTo(PRIMITE_GAME_WIN[d.id], 2);
      expect(p, d.id).toBeLessThan(0.5);
      expect(gameWinP(1500, d.id, 1500, USER_DECK)).toBeCloseTo(1 - p, 5);
    }
    expect(matchWinP(0.5)).toBeCloseTo(0.5, 5);
    const ex = expectedEvent(5);
    expect(ex.perDeck.length).toBe(8);
    expect(ex.matchWin).toBeLessThan(0.3);
    expect(ex.expectedWins).toBeLessThan(1.5);
    expect(ex.winningRecord).toBeLessThan(0.1);
    // Over many simulated events, the record matches the expectation (no hidden boost).
    let wins = 0, played = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let tt = createTournament({ seed, userName: 'X', userDeck: PRIMITE_TRAPS_DECK, size: 16 });
      for (let r = 0; r < 5; r++) { tt = startRound(tt); if (tt.stage === 'match') tt = simulateUserMatch(tt); }
      for (const res of tt.results.filter((x) => !x.bye)) { played++; if (res.winner === 0) wins++; }
    }
    expect(wins / played).toBeGreaterThan(ex.matchWin * 0.4);
    expect(wins / played).toBeLessThan(ex.matchWin * 2 + 0.05);
  });
  it('"Autopilot this match" plays your match on the engine (real games, marked), and the review keeps it apart from your play', () => {
    let t = createTournament({ seed: 12, userName: 'X', userDeck: PRIMITE_TRAPS_DECK, size: 16 });
    t = startRound(t);
    expect(t.stage).toBe('match');
    const before = t.round;
    t = autopilotUserMatch(t);
    const res = t.results[t.results.length - 1];
    expect(res.autopilot).toBe(true);
    expect(res.games.length).toBeGreaterThanOrEqual(2);
    expect(res.games.every((g) => g.reason !== 'unfinished')).toBe(true);
    expect(t.matches.filter((m) => m.round === before).every((m) => m.winner !== undefined)).toBe(true);
    const rv = tournamentReview(t);
    expect(rv.games.first + rv.games.second).toBe(0);
  });
  it('the review turns repeated mistakes (review tags) into lessons', () => {
    let t = createTournament({ seed: 3, userName: 'X', userDeck: PRIMITE_TRAPS_DECK, size: 16, rounds: 1 });
    t = startRound(t);
    const g = (n: number) => ({ n, first: 0 as const, winner: 1 as const, reason: 'LP reached 0', turns: 6, lp: [0, 8000] as [number, number], missed: 1, wasted: 2, tags: ['summon-trap', 'removal', 'summon-trap'], userSide: { in: {}, out: {} }, oppSide: { in: [], out: [], notes: '' } });
    t = finishUserMatch(t, { ...t.userMatch!, stage: 'done', winner: 1, games: [g(1), g(2)] });
    const rv = tournamentReview(t);
    expect(rv.lessons.some((l) => /Summon Traps on the wrong target/.test(l))).toBe(true);
    expect(rv.lessons.some((l) => /^4× Summon Traps/.test(l))).toBe(true); // counted over the games, most frequent first
  });
  it('play one round, then "simulate the rest": every round is recorded (yours marked simulated), top cut included; deterministic', () => {
    const run = () => {
      let t = createTournament({ seed: 77, userName: 'X', userDeck: PRIMITE_TRAPS_DECK, size: 16, rounds: 5 });
      t = startRound(t);
      if (t.userMatch) t = finishUserMatch(t, { ...t.userMatch, stage: 'done', winner: 0, games: [] });
      t = simulateUserMatch(t); // not in a match now: nothing happens
      expect(t.stage).toBe('round-done');
      t = simulateRest(t);
      expect(t.stage).toBe('done');
      const swiss = t.results.filter((r) => r.stage.startsWith('Round'));
      expect(swiss.length).toBe(5);
      expect(swiss[0].simulated).toBeFalsy();
      expect(swiss.slice(1).every((r) => r.simulated || r.bye)).toBe(true);
      for (let r = 1; r <= 5; r++) expect(t.matches.filter((m) => m.round === r).every((m) => m.winner !== undefined)).toBe(true);
      expect(finalPlacements(t).filter((x) => x.place === '1st').length).toBe(1);
      return JSON.stringify([t.results, t.topCut]);
    };
    expect(run()).toBe(run());
  });
});
