import { describe, it, expect } from 'vitest';
import '../engine';
import { baselineAI } from '../engine/ai';
import { scenario } from '../engine/scenario';
import { PRIMITE_TRAPS_DECK, metaDeck, type MetaDeckId } from '../cards/decks';
import { playHeadless } from './match';
import { createDuel, advance, userCommand, replayDuel, needsUser, autoUserCommand, undo, concede, type DuelSession } from './session';
import { reviewDuel, lpTimeline } from './review';
import { answersFor, coachHint } from './answers';
import { allOpponents, opponentInfo } from './opponents';
import { liteOpponent } from '../opponents/lite';
import { primitePilot } from './pilot';

const IDS: MetaDeckId[] = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8'];

describe('Duel Mode: full duels vs every opponent (baseline AI and the Primite Traps autopilot in your seat)', () => {
  for (const id of IDS) for (const first of [0, 1] as const) {
    it(`${id}, you go ${first === 0 ? 'first' : 'second'}: runs to completion, deterministic, no illegal AI commands`, () => {
      const cfg = { opponent: id, userDeck: PRIMITE_TRAPS_DECK, first, seed: 1234 + first, turnLimit: 40 };
      const a = playHeadless(cfg, baselineAI);
      expect(a.state.result).not.toBeNull();
      expect(a.aiErrors).toBe(0);
      const b = playHeadless(cfg, baselineAI);
      expect(b.state.events.length).toBe(a.state.events.length);
      expect(b.state.result).toEqual(a.state.result);
      expect([a.state.players[0].lp, a.state.players[1].lp]).toEqual([b.state.players[0].lp, b.state.players[1].lp]);
    });
  }
  for (const id of IDS) for (const first of [0, 1] as const) {
    it(`${id}, the autopilot goes ${first === 0 ? 'first' : 'second'}: completes, deterministic, no illegal AI commands, a review`, () => {
      const cfg = { opponent: id, userDeck: PRIMITE_TRAPS_DECK, first, seed: 4321 + first, turnLimit: 40 };
      const a = playHeadless(cfg, primitePilot(id));
      expect(a.state.result).not.toBeNull();
      expect(a.aiErrors).toBe(0);
      expect(a.actions.length).toBeGreaterThan(0);
      const b = playHeadless(cfg, primitePilot(id));
      expect(b.state.events.length).toBe(a.state.events.length);
      expect(b.state.result).toEqual(a.state.result);
      const rv = reviewDuel(a);
      for (const it of [...rv.missed, ...rv.wasted, ...rv.good, ...rv.rules]) { expect(it.title.length).toBeGreaterThan(0); expect(it.body).not.toMatch(/undefined|NaN/); }
    });
  }
  it('every opponent is implemented (Full M1–M3, Lite M4–M8)', () => {
    const all = allOpponents();
    expect(all.map((o) => o.id)).toEqual(IDS);
    for (const o of all) expect(o.fidelity).toBe(['M1', 'M2', 'M3'].includes(o.id) ? 'full' : 'lite');
    expect(opponentInfo('M4').implemented).toBe(true);
  });
});

describe('Duel Mode: session driver', () => {
  it('replays a game exactly from its config + your command log', () => {
    const cfg = { opponent: 'M5' as MetaDeckId, userDeck: PRIMITE_TRAPS_DECK, first: 0 as const, seed: 77, turnLimit: 30 };
    const a = playHeadless(cfg, baselineAI);
    const b = replayDuel({ ...cfg, autoPass: 'never' }, a.log);
    expect(b.state.events.length).toBe(a.state.events.length);
    expect(b.state.result).toEqual(a.state.result);
  });
  it('undo (practice) restores the state before your last command', () => {
    let sess = advance(createDuel({ opponent: 'M4', userDeck: PRIMITE_TRAPS_DECK, first: 0, seed: 5, practice: true }));
    expect(needsUser(sess)).toBe(true);
    const before = sess.state;
    sess = userCommand(sess, { type: 'nextPhase' });
    expect(sess.state.phase).not.toBe(before.phase);
    sess = undo(sess);
    expect(sess.state).toBe(before);
    expect(concede(sess).state.result?.winner).toBe(1);
  });
  it('the LP timeline follows every LP change', () => {
    const a = playHeadless({ opponent: 'M7', userDeck: PRIMITE_TRAPS_DECK, first: 1, seed: 9, turnLimit: 30 }, baselineAI);
    const lp = lpTimeline(a.state);
    expect(lp[lp.length - 1].you).toBe(a.state.players[0].lp);
    expect(lp.length).toBeGreaterThan(1);
  });
});

/** A session whose state is a hand-built scenario (the AI then plays from it). */
function sessionFrom(id: MetaDeckId, state: ReturnType<typeof scenario>, autoPass: 'smart' | 'never' = 'smart'): DuelSession {
  const base = createDuel({ opponent: id, userDeck: PRIMITE_TRAPS_DECK, first: 1, seed: 1, autoPass, coach: true }, liteOpponent(id)?.createAI());
  return { ...base, state };
}
/** Their turn: Engage! (a search) with your Ash Blossom in hand, Torrential Tribute and Call of the Haunted Set (Call is live in every window, relevant only in their End Phase). */
const engageTurn = () => scenario({ seed: 5, turn: 2, turnPlayer: 1, me: { fillDeck: true, hand: ['ash-blossom-and-joyous-spring'], spells: [{ id: 'torrential-tribute', faceUp: false }, { id: 'call-of-the-haunted', faceUp: false }], gy: ['gil-garth'] }, opp: { hand: ['sky-striker-mobilize-engage', 'effect-veiler'], fillDeck: metaDeck('M4').deck } });

describe('Duel Mode: coach (missed interrupts, auto-pass)', () => {
  it('stops on the search with an Ash Blossom hint; passing records a missed interrupt', () => {
    let sess = advance(sessionFrom('M4', engageTurn()));
    const top = sess.state.chain[sess.state.chain.length - 1];
    expect(top?.effectId).toBe('m4-engage');
    const ans = answersFor(sess.state, 0, 'M4');
    expect(ans.map((a) => a.card)).toContain('Ash Blossom & Joyous Spring');
    expect(coachHint(sess.state, 0, 'M4')?.body).toMatch(/Ash Blossom & Joyous Spring could negate that search/);
    sess = advance(userCommand(sess, { type: 'pass' }));
    // Play on until the end of their turn.
    for (let i = 0; i < 40 && sess.state.turn === 2 && !sess.state.result; i++) sess = advance(userCommand(sess, autoUserCommand(sess.state, 'never') ?? { type: 'pass' }));
    const rv = reviewDuel(sess);
    expect(rv.missed.some((m) => /Engage/.test(m.title) && /Ash Blossom/.test(m.body))).toBe(true);
  });
  it('using the interrupt is not a miss; smart auto-pass asks fewer questions than "never"', () => {
    let sess = advance(sessionFrom('M4', engageTurn()));
    const ash = answersFor(sess.state, 0, 'M4').find((a) => a.card === 'Ash Blossom & Joyous Spring')!;
    sess = advance(userCommand(sess, ash.move.cmd));
    expect(reviewDuel(sess).missed.length).toBe(0);
    expect(reviewDuel(sess).good.some((g) => /Ash Blossom/.test(g.title))).toBe(true);
    const count = (mode: 'smart' | 'never') => {
      let s = advance(sessionFrom('M4', engageTurn(), mode)); let n = 0;
      for (let i = 0; i < 60 && s.state.turn === 2 && !s.state.result; i++) { if (!needsUser(s)) break; n++; s = advance(userCommand(s, s.state.pending ? { ...s.state.pending.cmd, choices: [...(s.state.pending.cmd.choices ?? []), s.state.pending.prompt.options[s.state.pending.prompt.options.length - 1].value] } as never : { type: 'pass' })); }
      return n;
    };
    expect(count('smart')).toBeLessThan(count('never'));
  });
  it('flags a hand trap spent on a low-value effect in the review', () => {
    const sess = playHeadless({ opponent: 'M6', userDeck: PRIMITE_TRAPS_DECK, first: 0, seed: 3, turnLimit: 10 }, baselineAI);
    const withWaste: DuelSession = { ...sess, negations: [{ at: 0, turn: 2, userLinkId: 9999, card: 'Infinite Impermanence', targetId: 1, targetLabel: 'Pot of Desires: draw 2', targetValue: 1, targetAlreadyNegated: false }] };
    expect(reviewDuel(withWaste).wasted.map((w) => w.title)).toContain('Infinite Impermanence on a low-value effect');
  });
});
