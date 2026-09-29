/** UI-side derivations for the duel table (no rendering): window descriptions, drawbacks, restrictions, board effects. */
import { describe, expect, it } from 'vitest';
import '../../../engine/effects';
import { scenario } from '../../../engine/scenario';
import { apply } from '../../../engine/commands';
import { legalMoves, type LegalMove } from '../../../engine/legal';
import { describeWindow, handTrapDrawback, lpCostOf, restrictionsOf } from './info';
import { computeFx, slotsOf } from './fx';

const uidOf = (s: ReturnType<typeof scenario>, cardId: string) => Object.values(s.cards).find((c) => c.cardId === cardId)!.uid;

describe('duel UI: window descriptions', () => {
  it('describes a Summon-negation window with the monster being Summoned', () => {
    const s = scenario({ me: { hand: ['ash-blossom-and-joyous-spring'] }, opp: { field: [{ id: 'kewl-tune-cue' }] }, turn: 2, turnPlayer: 1 });
    const u = uidOf(s, 'kewl-tune-cue');
    s.summoning = { uids: [u], player: 1, kind: 'synchro', from: ['extra'], negated: [] };
    s.window = { kind: 'summon', player: 0, passes: 0 };
    const w = describeWindow(s)!;
    expect(w.kind).toBe('summon');
    expect(w.title).toMatch(/Opponent is Synchro Summoning Kewl Tune Cue/);
    expect(w.sourceUid).toBe(u);
    expect(w.tone).toBe('opp');
  });
  it('returns null without a window', () => {
    expect(describeWindow(scenario({ me: {} }))).toBeNull();
  });
});

describe('duel UI: hand-trap drawbacks', () => {
  it('an opponent\'s Dominus Impulse from the hand lists the attributes and monsters it shuts off for them', () => {
    const s = scenario({ me: {}, opp: { hand: ['dominus-impulse', 'kewl-tune-cue'] } });
    const u = uidOf(s, 'dominus-impulse');
    const m: LegalMove = { cmd: { type: 'activate', uid: u, effectId: 'dominus-impulse' }, label: 'Dominus Impulse (from hand): …', uid: u, kind: 'activate' };
    const d = handTrapDrawback(s, m, 1)!;
    expect(d.lines[0]).toMatch(/LIGHT, EARTH, WIND/);
  });
  it('a Set Trap has no drawback', () => {
    const s = scenario({ me: { spells: [{ id: 'torrential-tribute', faceUp: false }] } });
    const u = uidOf(s, 'torrential-tribute');
    expect(handTrapDrawback(s, { cmd: { type: 'activate', uid: u, effectId: 'torrential-tribute' }, label: 'Torrential Tribute (Set): …', uid: u, kind: 'activate' })).toBeNull();
  });
  it('reads LP costs from move labels', () => {
    expect(lpCostOf('Primite Roar (from hand): Pay 2000 LP: declare a Normal Monster')).toBe('2000 LP');
    expect(lpCostOf('Solemn Judgment (Set): Pay half your LP: negate')).toBe('half your LP');
    expect(lpCostOf('Bottomless Trap Hole (Set): destroy and banish')).toBeNull();
  });
});

describe('duel UI: restrictions', () => {
  it('lists an attribute lock (an opponent\'s Dominus drawback) for that player only', () => {
    const s = scenario({ me: {}, turn: 3 });
    s.players[1].flags.lockedAttributes = ['DARK', 'WATER', 'FIRE'];
    const r = restrictionsOf(s, 1).map((x) => x.key);
    expect(r).toEqual(expect.arrayContaining(['attr']));
    expect(restrictionsOf(s, 0)).toEqual([]);
  });
});

describe('duel UI: board effects', () => {
  it('a Normal Summon produces a summon effect; a card leaving the field leaves a ghost in its slot', () => {
    const s0 = scenario({ me: { hand: ['gil-garth'] } });
    const move = legalMoves(s0, 0).find((m) => m.label.startsWith('Normal Summon Gil Garth'))!;
    const s1 = apply(s0, move.cmd);
    const f = computeFx(s0, s1);
    const u = uidOf(s0, 'gil-garth');
    expect(f.summon.get(u)).toBe('normal');
    const slot = slotsOf(s1).get(u)!;
    expect(slot).toMatch(/^0:mmz:\d$/);
    // send it to the GY by hand-editing a copy: the old slot gets a ghost
    const s2 = structuredClone(s1);
    const i = s2.players[0].mmz.indexOf(u);
    s2.players[0].mmz[i] = null; s2.players[0].gy.push(u); s2.cards[u].loc = { zone: 'gy' };
    s2.events.push({ t: 'destroy', uid: u, by: 'effect', player: 0 });
    const g = computeFx(s1, s2).ghosts;
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ slot, kind: 'destroy', cardId: 'gil-garth' });
  });
  it('undo / reset (history not continued) gives an empty frame', () => {
    const a = scenario({ me: { hand: ['gil-garth'] } });
    const a1 = apply(a, legalMoves(a, 0).find((m) => m.label.startsWith('Normal Summon'))!.cmd);
    expect(a1.events.length).toBeGreaterThan(0);
    const b = scenario({ me: { hand: ['primite-lordly-lode'] }, seed: 3 });
    for (let i = 0; i <= a1.events.length; i++) b.events.push({ t: 'log', text: `different history ${i}` });
    const f = computeFx(a1, b);
    expect(f.ghosts).toHaveLength(0);
    expect(f.summon.size).toBe(0);
    expect(computeFx(a1, a).summon.size).toBe(0); // undo back to fewer events
  });
});
