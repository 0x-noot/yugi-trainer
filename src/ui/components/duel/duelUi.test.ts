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
  it('Dominus Impulse from the hand warns that it shuts off EARTH (Odion) monster effects', () => {
    const s = scenario({ me: { hand: ['dominus-impulse', 'the-man-with-the-mark'] } });
    const u = uidOf(s, 'dominus-impulse');
    const m: LegalMove = { cmd: { type: 'activate', uid: u, effectId: 'dominus-impulse' }, label: 'Dominus Impulse (from hand): …', uid: u, kind: 'activate' };
    const d = handTrapDrawback(s, m)!;
    expect(d.lines[0]).toMatch(/LIGHT, EARTH, WIND/);
    expect(d.lines.join(' ')).toMatch(/shuts off your own Primite and Apophis/);
    expect(d.shutsOff).toContain('The Man with the Mark');
  });
  it('a Set Trap has no drawback', () => {
    const s = scenario({ me: { spells: [{ id: 'dominus-purge', faceUp: false }] } });
    const u = uidOf(s, 'dominus-purge');
    expect(handTrapDrawback(s, { cmd: { type: 'activate', uid: u, effectId: 'dominus-purge' }, label: 'Dominus Purge (Set): …', uid: u, kind: 'activate' })).toBeNull();
  });
  it('reads LP costs from move labels', () => {
    expect(lpCostOf('Solemn Warning (Set): Pay 2000 LP: negate a Summon')).toBe('2000 LP');
    expect(lpCostOf('Solemn Judgment (Set): Pay half your LP: negate')).toBe('half your LP');
    expect(lpCostOf('Dominus Purge (Set): negate')).toBeNull();
  });
});

describe('duel UI: restrictions', () => {
  it('lists Dominus attribute locks and Songs locks', () => {
    const s = scenario({ me: {}, turn: 3 });
    s.players[0].flags.lockedAttributes = ['DARK', 'WATER', 'FIRE'];
    s.players[0].flags.handGYBanishedLockUntilTurn = 4;
    const r = restrictionsOf(s, 0).map((x) => x.key);
    expect(r).toEqual(expect.arrayContaining(['attr', 'songs']));
    expect(restrictionsOf(s, 1)).toEqual([]);
  });
});

describe('duel UI: board effects', () => {
  it('a Normal Summon produces a summon effect; a card leaving the field leaves a ghost in its slot', () => {
    const s0 = scenario({ me: { hand: ['the-man-with-the-mark'] } });
    const move = legalMoves(s0, 0).find((m) => m.label.startsWith('Normal Summon The Man with the Mark'))!;
    const s1 = apply(s0, move.cmd);
    const f = computeFx(s0, s1);
    const u = uidOf(s0, 'the-man-with-the-mark');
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
    expect(g[0]).toMatchObject({ slot, kind: 'destroy', cardId: 'the-man-with-the-mark' });
  });
  it('undo / reset (history not continued) gives an empty frame', () => {
    const a = scenario({ me: { hand: ['the-man-with-the-mark'] } });
    const a1 = apply(a, legalMoves(a, 0).find((m) => m.label.startsWith('Normal Summon'))!.cmd);
    expect(a1.events.length).toBeGreaterThan(0);
    const b = scenario({ me: { hand: ['treasures-of-the-kings'] }, seed: 3 });
    for (let i = 0; i <= a1.events.length; i++) b.events.push({ t: 'log', text: `different history ${i}` });
    const f = computeFx(a1, b);
    expect(f.ghosts).toHaveLength(0);
    expect(f.summon.size).toBe(0);
    expect(computeFx(a1, a).summon.size).toBe(0); // undo back to fewer events
  });
});
