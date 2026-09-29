import { describe, it, expect } from 'vitest';
import '../engine';
import { baselineAI } from '../engine/ai';
import { PRIMITE_TRAPS_DECK, deckSize, ownedCount, overOwned, type DeckList, type MetaDeckId } from '../cards/decks';
import { MATCHUPS } from '../content/matchups';
import { startMatch, chooseTurnOrder, confirmSide, beginGame, recordGame, nextGameConfig, playMatchHeadless, score } from './match';
import { applyPlan, sideErrors, sideWarnings, suggestedSide, swapOne, EMPTY_PLAN } from './sides';
import { createDuel, concede } from './session';
import { primitePilot } from './pilot';

const IDS: MetaDeckId[] = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8'];

describe('Side decking', () => {
  it('the suggested plan for every matchup is legal on the Primite Traps list and keeps the deck sizes', () => {
    for (const id of IDS) {
      const sug = suggestedSide(PRIMITE_TRAPS_DECK, id);
      expect(sideErrors(PRIMITE_TRAPS_DECK, sug.plan), id).toEqual([]);
      const d = applyPlan(PRIMITE_TRAPS_DECK, sug.plan);
      expect(deckSize(d.main)).toBe(deckSize(PRIMITE_TRAPS_DECK.main));
      expect(deckSize(d.extra)).toBe(deckSize(PRIMITE_TRAPS_DECK.extra));
      expect(deckSize(d.side)).toBe(deckSize(PRIMITE_TRAPS_DECK.side));
      // The guide's plan applies in full on the list it was written for: every card in comes from the Side 15.
      const want = MATCHUPS.find((m) => m.id === id)!.sidePlan;
      expect(Object.values(sug.plan.in).reduce((a, b) => a + b, 0), id).toBe(want.in.reduce((a, x) => a + x.count, 0));
      expect(sug.skipped, id).toEqual([]);
      for (const cardId of Object.keys(sug.plan.in)) expect(PRIMITE_TRAPS_DECK.side![cardId], `${id} ${cardId}`).toBeGreaterThan(0);
      expect(sug.lines.every((l) => l.why.length > 0)).toBe(true);
      // Siding only moves cards: never more copies than you own.
      expect(sug.warnings, id).toEqual([]);
      expect(overOwned(d)).toEqual({});
    }
  });
  it('clamps the plan to an edited list (cards missing from your Side Deck are skipped, still 1-for-1)', () => {
    const edited: DeckList = { ...PRIMITE_TRAPS_DECK, side: { ...PRIMITE_TRAPS_DECK.side } };
    delete edited.side!['mask-of-restrict'];
    edited.side!['book-of-moon'] = 1;
    const sug = suggestedSide(edited, 'M1');
    expect(sug.skipped.some((x) => /Mask of Restrict/.test(x))).toBe(true);
    expect(sideErrors(edited, sug.plan)).toEqual([]);
  });
  it('warns (without refusing) when a list uses more copies than you own', () => {
    const id = 'ash-blossom-and-joyous-spring';
    const greedy: DeckList = { ...PRIMITE_TRAPS_DECK, main: { ...PRIMITE_TRAPS_DECK.main }, side: { ...PRIMITE_TRAPS_DECK.side, [id]: ownedCount(id) + 1 - (PRIMITE_TRAPS_DECK.main[id] ?? 0) } };
    expect(sideWarnings(greedy, EMPTY_PLAN).join()).toMatch(/Ash Blossom & Joyous Spring: your list uses \d+, you own \d+/);
    expect(sideErrors(greedy, EMPTY_PLAN).filter((e) => /own/.test(e))).toEqual([]);
  });
  it('rejects illegal swaps (not 1-for-1, more copies than you own, Side Deck cards you do not have)', () => {
    expect(sideErrors(PRIMITE_TRAPS_DECK, swapOne(EMPTY_PLAN, 'book-of-moon', null)).join()).toMatch(/1-for-1/);
    expect(sideErrors(PRIMITE_TRAPS_DECK, { out: { 'pot-of-prosperity': 3 }, in: { 'effect-veiler': 3 } }).join()).toMatch(/cannot side out 3/);
    expect(sideErrors(PRIMITE_TRAPS_DECK, { out: { 'pot-of-prosperity': 1 }, in: { 'harpies-feather-duster': 1 } }).join()).toMatch(/cannot side in/);
    expect(sideErrors(PRIMITE_TRAPS_DECK, { out: { 'sp-little-knight': 1 }, in: { 'mask-of-restrict': 1 } }).join()).toMatch(/1-for-1/);
    expect(sideErrors(PRIMITE_TRAPS_DECK, { out: { 'book-of-moon': 2 }, in: { 'effect-veiler': 2 } })).toEqual([]);
  });
});

describe('Best-of-3', () => {
  it('coin flip → chooser; loser of a game chooses the next turn order; sides between games; ends at 2 wins', () => {
    let m = startMatch({ opponent: 'M1', seed: 11, userDeck: PRIMITE_TRAPS_DECK });
    if (m.stage === 'choose') { expect(m.chooser).toBe(0); m = chooseTurnOrder(m, true); expect(m.nextFirst).toBe(0); }
    else { expect(m.coinWinner).toBe(1); expect(m.nextFirst).toBe(1); }
    expect(m.stage).toBe('ready');
    // Game 1: you lose (concede) → you choose game 2.
    let g = beginGame(m);
    m = recordGame(g.match, concede(createDuel(g.config)));
    expect(m.games[0].winner).toBe(1);
    expect(m.stage).toBe('choose');
    expect(m.chooser).toBe(0);
    m = chooseTurnOrder(m, false);
    expect(m.stage).toBe('side');
    expect(m.oppPlan?.in.length).toBeGreaterThan(0);
    expect(sideErrors(PRIMITE_TRAPS_DECK, m.userSide)).toEqual([]);
    expect(Object.keys(m.userSide.in).length).toBeGreaterThan(0);
    const bad = confirmSide(m, { out: { 'pot-of-prosperity': 1 }, in: {} });
    expect(bad.errors.length).toBeGreaterThan(0);
    m = confirmSide(m, m.userSide).match;
    expect(m.stage).toBe('ready');
    const cfg = nextGameConfig(m);
    expect(cfg.first).toBe(1);
    expect(deckSize(cfg.userDeck.main)).toBe(40);
    expect(cfg.oppDeck).toEqual(m.oppPlan!.deck);
    g = beginGame(m);
    m = recordGame(g.match, concede(createDuel(g.config)));
    expect(m.stage).toBe('done');
    expect(m.winner).toBe(1);
    expect(score(m)).toBe('0-2');
  });
  it('a full headless Bo3 vs M1 (baseline AI in your seat) completes with the opponent siding for game 2', () => {
    const m = playMatchHeadless({ opponent: 'M1', seed: 5, userDeck: PRIMITE_TRAPS_DECK, turnLimit: 30 }, baselineAI);
    expect(m.stage).toBe('done');
    expect(m.games.length).toBeGreaterThanOrEqual(2);
    expect(m.games[1].oppSide.in.length).toBeGreaterThan(0);
  });
  it('Checkride Bo3 vs M1 with Primite Traps: the autopilot plays it to the end, both sides side for game 2, several seeds', () => {
    for (const seed of [1, 2, 3, 4]) {
      const m = playMatchHeadless({ opponent: 'M1', seed, userDeck: PRIMITE_TRAPS_DECK, turnLimit: 40 }, primitePilot('M1'));
      expect(m.stage, `seed ${seed}`).toBe('done');
      expect(m.games.length).toBeGreaterThanOrEqual(2);
      expect(m.games.every((g) => g.reason !== 'unfinished')).toBe(true);
      // Game 2: your suggested side plan (Mask of Restrict, D.D. Crow in) and theirs.
      expect(Object.keys(m.games[1].userSide.in)).toEqual(expect.arrayContaining(['mask-of-restrict', 'dd-crow']));
      expect(m.games[1].oppSide.in.length).toBeGreaterThan(0);
      expect(score(m)).toMatch(/^[0-2]-[0-2]$/);
    }
  });
});
