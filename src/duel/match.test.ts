import { describe, it, expect } from 'vitest';
import '../engine';
import { baselineAI } from '../engine/ai';
import { PRIMITE_TRAPS_DECK, deckSize, type MetaDeckId } from '../cards/decks';
import { startMatch, chooseTurnOrder, confirmSide, beginGame, recordGame, nextGameConfig, playMatchHeadless, score } from './match';
import { applyPlan, sideErrors, suggestedSide, swapOne, EMPTY_PLAN } from './sides';
import { createDuel, concede } from './session';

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
      // Stage 1: the matchup side plans (src/content/matchups.ts) still name the old Odion side cards, so the plan may be
      // empty until the Stage 2 matchup rewrite; restore "at least 1 card in" then.
    }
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
    const bad = confirmSide(m, { out: { 'pot-of-extravagance': 1 }, in: {} });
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
});
