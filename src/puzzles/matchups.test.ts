import { describe, it, expect } from 'vitest';
import '../engine';
import { MATCHUPS, MATCHUP_SETUPS } from '../content/matchups';
import { GOTCHA_SPECS } from '../content';
import { findCardByName } from '../cards';
import { PRIMITE_TRAPS_DECK } from '../cards/decks';
import { scenario } from '../engine/scenario';
import { settle } from '../engine/driver';
import { sideErrors, type SidePlanIds } from '../duel/sides';
import { opponentModule, practiceHand, safePolicy } from '../tutorials/matchupPractice';
import { setupSide } from './board';
import { GOTCHA_PUZZLES } from './gotcha';

const inDeck = (name: string) => {
  const c = findCardByName(name);
  return !!c && !!(PRIMITE_TRAPS_DECK.main[c.id] || PRIMITE_TRAPS_DECK.extra[c.id] || PRIMITE_TRAPS_DECK.side?.[c.id]);
};

describe('Matchup Lab content (Primite Traps side)', () => {
  it('covers M1–M8 with choke points, a Set/hold plan, a going-second plan and removal to save', () => {
    expect(MATCHUPS.map((m) => m.id)).toEqual(['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8']);
    for (const m of MATCHUPS) {
      expect(m.chokePoints.length, m.id).toBeGreaterThanOrEqual(3);
      expect(m.goingFirst.set.length, m.id).toBeGreaterThanOrEqual(4);
      expect(m.goingFirst.hold.length, m.id).toBeGreaterThanOrEqual(1);
      expect(m.goingSecond.breakers.length, m.id).toBeGreaterThanOrEqual(1);
      expect(m.saveRemoval?.length ?? 0, m.id).toBeGreaterThanOrEqual(1);
    }
  });
  it('every card you are told to use is one of your 70 (Main, Extra or Side)', () => {
    for (const m of MATCHUPS) {
      const names = [
        ...m.chokePoints.flatMap((c) => c.answers.map((a) => a.card)),
        ...m.lines.flatMap((l) => l.steps.flatMap((s) => (s.answers ?? []).map((a) => a.card))),
        ...m.goingSecondPlan.flatMap((s) => (s.answers ?? []).map((a) => a.card)),
        ...m.goingFirst.set, ...m.goingFirst.hold, ...m.goingSecond.breakers,
        ...(m.saveRemoval ?? []).map((x) => x.card),
        ...m.sidePlan.in.map((x) => x.card), ...m.sidePlan.out.map((x) => x.card),
      ];
      for (const n of names) expect(inDeck(n), `${m.id}: ${n}`).toBe(true);
    }
  });
  it('the side plans are legal 1-for-1 swaps from the Side 15 (the deck stays at 40)', () => {
    for (const m of MATCHUPS) {
      const plan: SidePlanIds = { in: {}, out: {} };
      for (const x of m.sidePlan.in) { const c = findCardByName(x.card)!; plan.in[c.id] = (plan.in[c.id] ?? 0) + x.count; }
      for (const x of m.sidePlan.out) { const c = findCardByName(x.card)!; plan.out[c.id] = (plan.out[c.id] ?? 0) + x.count; }
      expect(Object.keys(plan.in).length, m.id).toBeGreaterThanOrEqual(1);
      for (const x of m.sidePlan.in) expect(PRIMITE_TRAPS_DECK.side?.[findCardByName(x.card)!.id] ?? 0, `${m.id} in: ${x.card}`).toBeGreaterThanOrEqual(x.count);
      expect(sideErrors(PRIMITE_TRAPS_DECK, plan), m.id).toEqual([]);
    }
  });
  it('Set cards in the plans can be used on their turn (Traps or Quick-Play Spells)', () => {
    for (const m of MATCHUPS) {
      for (const n of m.goingFirst.set) {
        const c = findCardByName(n)!;
        expect(c.cardType === 'trap' || (c.cardType === 'spell' && c.spellKind === 'quick-play'), `${m.id}: ${n} (${c.spellKind})`).toBe(true);
      }
    }
  });
  it('"your setup" boards build on the engine, and the Full opponents (M1–M3) play their turn into them', () => {
    for (const m of MATCHUPS) {
      const me = setupSide(MATCHUP_SETUPS[m.id].you);
      const mod = opponentModule(m.id);
      const s0 = scenario({ seed: 5, turn: 2, turnPlayer: 1, phase: 'main1', me, opp: mod ? { hand: practiceHand(m.id, m.lines[0]), fillDeck: mod.deck } : { fillDeck: { main: ['gemini-elf'] } } });
      expect(s0.players[0].stz.filter(Boolean).length, m.id).toBe(5);
      if (!mod || m.fidelity !== 'full') continue;
      const s = settle(s0, safePolicy(mod));
      expect(s.lastError, m.id).toBeNull();
      expect(s.events.length, `${m.id}: the AI acted`).toBeGreaterThan(0);
    }
  });
});

describe('Gotcha Gym coverage', () => {
  it('has ≥ 30 engine-verified puzzles, every skill and the respond / lethal / Set families', () => {
    const drills = GOTCHA_PUZZLES.filter((p) => p.kind === 'drill');
    expect(drills.length).toBeGreaterThanOrEqual(30);
    const skills = new Set(GOTCHA_SPECS.map((g) => g.skill));
    for (const k of ['hand-trap', 'summon-trap', 'attack-trap', 'drillbeam', 'bagooska', 'turn1-set', 'lethal', 'siding', 'hold-your-fire'] as const) expect(skills.has(k), k).toBe(true);
    const opp = new Set(GOTCHA_SPECS.filter((g) => g.board.turnPlayer === 'opp').map((g) => g.matchup));
    for (const id of ['M1', 'M2', 'M3'] as const) expect(opp.has(id), `respond drills vs ${id}`).toBe(true);
    expect(GOTCHA_SPECS.filter((g) => g.matchup && !['M1', 'M2', 'M3'].includes(g.matchup)).length).toBeGreaterThanOrEqual(2);
  });
});
