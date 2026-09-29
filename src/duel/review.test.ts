import { describe, it, expect } from 'vitest';
import '../engine';
import type { AI } from '../engine/ai';
import { answerCmd, defaultAnswer } from '../engine/ai';
import { legalMoves } from '../engine/legal';
import { scenario, type ScenarioSpec } from '../engine/scenario';
import type { Command, GameState } from '../engine/types';
import { PRIMITE_TRAPS_DECK, type MetaDeckId } from '../cards/decks';
import { createDuel, advance, userCommand, type DuelSession } from './session';
import { reviewDuel } from './review';
import { answersFor, coachHint, turnHints } from './answers';
import { bossLevel, matchupKnow } from './knowledge';

/**
 * A scripted opponent: plays the listed moves (matched by label) in order, answers prompts with the first option, and
 * otherwise passes / ends its turn.
 */
function scripted(labels: RegExp[]): AI {
  const todo = [...labels];
  return {
    id: 'scripted',
    decide(s, p) {
      if (s.pending) return answerCmd(s, defaultAnswer(s.pending.prompt));
      const moves = legalMoves(s, p);
      if (todo.length && !s.window) { const m = moves.find((x) => todo[0].test(x.label)); if (m) { todo.shift(); return m.cmd; } }
      if (s.window) return { type: 'pass' };
      return s.turnPlayer === p ? { type: 'endTurn' } : { type: 'pass' };
    },
  };
}
function session(opp: MetaDeckId, spec: ScenarioSpec, ai: AI): DuelSession {
  const base = createDuel({ opponent: opp, userDeck: PRIMITE_TRAPS_DECK, first: 1, seed: 1, autoPass: 'never', coach: true }, ai);
  return advance({ ...base, state: scenario(spec) });
}
const uidOf = (s: GameState, cardId: string, player = 1, zone?: string) => Object.values(s.cards).find((c) => c.cardId === cardId && c.controller === player && (!zone || c.loc.zone === zone))!.uid;
/** Your activation (answers its prompts with `picks`, in order; the rest with the first option). */
function activate(sess: DuelSession, effectId: string, picks: ((s: GameState) => unknown)[] = []): DuelSession {
  const m = legalMoves(sess.state, 0).find((x) => x.effect?.id === effectId);
  expect(m, `${effectId} is legal`).toBeTruthy();
  let cur = userCommand(sess, m!.cmd);
  for (let i = 0; i < 12 && cur.state.pending && cur.state.pending.prompt.player === 0; i++) {
    const pick = picks[i]?.(cur.state);
    cur = userCommand(cur, answerCmd(cur.state, pick !== undefined ? pick : defaultAnswer(cur.state.pending.prompt)));
  }
  return cur;
}
/** Pass until the end of the current turn (answering your own prompts with the first option). */
function passTurn(sess: DuelSession): DuelSession {
  const turn = sess.state.turn;
  let cur = advance(sess);
  for (let i = 0; i < 80 && cur.state.turn === turn && !cur.state.result; i++) {
    const s = cur.state;
    const cmd: Command = s.pending ? answerCmd(s, defaultAnswer(s.pending.prompt)) : s.window ? { type: 'pass' } : s.turnPlayer === 0 ? { type: 'endTurn' } : { type: 'pass' };
    cur = advance(userCommand(cur, cmd));
  }
  return cur;
}

describe('matchup knowledge', () => {
  it("names each matchup's bosses and the removal the guide saves", () => {
    const m1 = matchupKnow('M1');
    expect(m1.bosses.has('black-luster-soldier-soldier-of-light-and-darkness')).toBe(true);
    expect(m1.save.get('primite-drillbeam')).toMatch(/Black Luster Soldier/);
    for (const id of ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8'] as MetaDeckId[]) { const k = matchupKnow(id); expect(k.save.size, id).toBeGreaterThan(0); expect(k.bosses.size, id).toBeGreaterThan(0); }
  });
});

describe('Duel review: Summon Traps', () => {
  // Their turn: they Tribute Summon Dark Magician (2500: a big monster) over two small ones; you have Bottomless Set.
  const spec = (): ScenarioSpec => ({
    seed: 3, turn: 2, turnPlayer: 1,
    me: { fillDeck: true, spells: [{ id: 'bottomless-trap-hole', faceUp: false }, { id: 'torrential-tribute', faceUp: false }] },
    opp: { hand: ['dark-magician'], field: [{ id: 'gemini-elf', position: 'attack', special: false }, { id: 'opticlops', position: 'attack', special: false }], fillDeck: { main: ['gil-garth'] } },
  });
  it('the coach points at Bottomless Trap Hole right after their Summon succeeds', () => {
    const sess = session('M1', spec(), scripted([/Tribute Summon Dark Magician/]));
    expect(sess.state.cards[uidOf(sess.state, 'dark-magician')].loc.zone).toBe('mmz');
    const hint = coachHint(sess.state, 0, 'M1');
    expect(hint?.body).toMatch(/Bottomless Trap Hole could destroy and banish Dark Magician/);
    expect(bossLevel(sess.state, uidOf(sess.state, 'dark-magician'), matchupKnow('M1'))).toBe(1);
  });
  it('Bottomless on their big monster is a good play; letting it stay is a missed interrupt', () => {
    const used = passTurn(activate(session('M1', spec(), scripted([/Tribute Summon Dark Magician/])), 'bottomless-trap-hole'));
    const rv = reviewDuel(used);
    expect(rv.good.some((g) => g.tag === 'summon-trap' && /Dark Magician/.test(g.title))).toBe(true);
    const passed = passTurn(userCommand(session('M1', spec(), scripted([/Tribute Summon Dark Magician/])), { type: 'pass' }));
    const rv2 = reviewDuel(passed);
    expect(rv2.missed.some((m) => m.tag === 'summon-trap' && /Dark Magician/.test(m.title))).toBe(true);
  });
  it('Bottomless on a small body when the guide saves it for the boss is questionable (M4: Zero / Azalea)', () => {
    const small: ScenarioSpec = { seed: 3, turn: 2, turnPlayer: 1, me: { fillDeck: true, spells: [{ id: 'bottomless-trap-hole', faceUp: false }] }, opp: { hand: ['gemini-elf'], fillDeck: { main: ['gil-garth'] } } };
    const sess = passTurn(activate(session('M4', small, scripted([/Normal Summon Gemini Elf/])), 'bottomless-trap-hole'));
    const w = reviewDuel(sess).wasted.find((x) => x.tag === 'summon-trap');
    expect(w?.title).toMatch(/Bottomless Trap Hole on Gemini Elf/);
    expect(w?.body).toMatch(/The guide saves Bottomless Trap Hole/);
  });
  it('Torrential Tribute that destroys more of yours than theirs is questionable', () => {
    const wide: ScenarioSpec = {
      seed: 3, turn: 2, turnPlayer: 1,
      me: { fillDeck: true, field: [{ id: 'gil-garth', position: 'defense', special: false }, { id: 'gemini-elf', position: 'defense', special: false }], spells: [{ id: 'torrential-tribute', faceUp: false }] },
      opp: { hand: ['opticlops'], fillDeck: { main: ['gil-garth'] } },
    };
    const sess = passTurn(activate(session('M5', wide, scripted([/Normal Summon Opticlops/])), 'torrential-tribute'));
    expect(reviewDuel(sess).wasted.some((x) => x.title === 'Torrential Tribute cost you more than them')).toBe(true);
  });
});

describe('Duel review: attack Traps', () => {
  const spec = (atkId: string): ScenarioSpec => ({
    seed: 4, turn: 2, turnPlayer: 1, phase: 'battle',
    me: { fillDeck: true, spells: [{ id: 'magic-cylinder', faceUp: false }, { id: 'storming-mirror-force', faceUp: false }] },
    opp: { field: [{ id: atkId, position: 'attack', special: false }], fillDeck: { main: ['gil-garth'] } },
  });
  it('the coach reads the attack declaration: Cylinder damage and Storming Mirror Force', () => {
    const sess = session('M5', spec('dark-magician'), scripted([/attacks/]));
    const ans = answersFor(sess.state, 0, 'M5');
    expect(ans.find((a) => a.card === 'Magic Cylinder')?.how).toMatch(/deal 2500 damage/);
    expect(ans.find((a) => a.card === 'Storming Mirror Force')?.how).toMatch(/return their 1 Attack Position monster/);
  });
  it('Magic Cylinder on a 2500 attacker is good; on a small one it is questionable', () => {
    const big = passTurn(activate(session('M5', spec('dark-magician'), scripted([/attacks/])), 'magic-cylinder'));
    expect(reviewDuel(big).good.some((g) => g.tag === 'attack-trap' && /2500/.test(g.title))).toBe(true);
    const small = passTurn(activate(session('M5', spec('la-jinn-the-mystical-genie-of-the-lamp'), scripted([/attacks/])), 'magic-cylinder'));
    expect(reviewDuel(small).wasted.some((w) => w.tag === 'attack-trap' && /Magic Cylinder on a 1800 ATK attacker/.test(w.title))).toBe(true);
  });
  it('letting a big attack through while holding an attack Trap is a missed interrupt', () => {
    const sess = passTurn(userCommand(session('M5', spec('dark-magician'), scripted([/attacks/])), { type: 'pass' }));
    expect(reviewDuel(sess).missed.some((m) => m.tag === 'attack-trap')).toBe(true);
  });
});

describe('Duel review: removal, Dark Ruler No More, Pendulum, Lode, Bagooska', () => {
  it('Drillbeam on a small monster while their boss is on the field is questionable', () => {
    const s: ScenarioSpec = {
      seed: 5, turn: 3, turnPlayer: 0,
      me: { hand: ['primite-drillbeam'], fillDeck: true, field: [{ id: 'gil-garth', position: 'attack', special: false }] },
      opp: { field: [{ id: 'dark-magician', position: 'attack', special: false }, { id: 'gemini-elf', position: 'attack', special: false }], fillDeck: { main: ['gil-garth'] } },
    };
    let sess = session('M5', s, scripted([]));
    expect(turnHints(sess.state, 0, 'M5').length).toBeGreaterThanOrEqual(0);
    sess = activate(sess, 'drillbeam-activate', [(st) => uidOf(st, 'gemini-elf')]);
    sess = advance(sess);
    const w = reviewDuel(sess).wasted.find((x) => x.tag === 'removal');
    expect(w?.title).toMatch(/Primite Drillbeam on Gemini Elf while Dark Magician was on the field/);
  });
  it('Dark Ruler No More in Main Phase 2 is flagged (it only lasts this turn); the coach explains "no damage"', () => {
    const s: ScenarioSpec = { seed: 6, turn: 3, turnPlayer: 0, phase: 'main2', me: { hand: ['dark-ruler-no-more'], fillDeck: true }, opp: { field: [{ id: 'dark-magician', position: 'attack', special: false }], fillDeck: { main: ['gil-garth'] } } };
    let sess = session('M5', s, scripted([]));
    expect(turnHints(sess.state, 0, 'M5').some((h) => /no damage/i.test(h.body))).toBe(true);
    sess = advance(activate(sess, 'drnm'));
    expect(reviewDuel(sess).wasted.some((x) => x.tag === 'drnm' && /after your attacks/.test(x.title))).toBe(true);
  });
  it('Arc Pendulum leaving the field goes to the Extra Deck: the review explains the rule', () => {
    const s: ScenarioSpec = { seed: 7, turn: 3, turnPlayer: 0, me: { hand: ['dark-hole'], fillDeck: true, field: [{ id: 'odd-eyes-arc-pendulum-dragon', position: 'attack', special: false }] }, opp: { field: [{ id: 'dark-magician', position: 'attack', special: false }], fillDeck: { main: ['gil-garth'] } } };
    const sess = advance(activate(session('M5', s, scripted([])), 'dark-hole'));
    const arc = Object.values(sess.state.cards).find((c) => c.cardId === 'odd-eyes-arc-pendulum-dragon' && c.owner === 0 && c.loc.zone === 'extra' && c.faceUp);
    expect(arc).toBeTruthy();
    expect(reviewDuel(sess).rules.some((r) => r.tag === 'pendulum' && /Extra Deck/.test(r.title))).toBe(true);
  });
  it("Lordly Lode's Summon while Castel's effect was unused: the review explains the restriction", () => {
    const s: ScenarioSpec = {
      seed: 8, turn: 3, turnPlayer: 0,
      me: { fillDeck: true, field: [{ id: 'castel-the-skyblaster-musketeer', position: 'attack', materials: ['gemini-elf', 'opticlops'] }], spells: [{ id: 'primite-lordly-lode', faceUp: true }] },
      opp: { field: [{ id: 'dark-magician', position: 'attack', special: false }], fillDeck: { main: ['gil-garth'] } },
    };
    let sess = session('M5', s, scripted([]));
    expect(turnHints(sess.state, 0, 'M5').find((h) => /Lode/.test(h.title))?.body).toMatch(/Castel/);
    sess = advance(activate(sess, 'lode-summon', [() => 'Gil Garth']));
    expect(reviewDuel(sess).rules.some((r) => r.tag === 'lode' && /Castel/.test(r.title))).toBe(true);
  });
  it('Bagooska ending your turn in Attack Position: no lock (rules note)', () => {
    const s: ScenarioSpec = { seed: 9, turn: 3, turnPlayer: 0, me: { fillDeck: true, field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'attack', materials: ['gemini-elf', 'gil-garth'] }] }, opp: { fillDeck: { main: ['gil-garth'] } } };
    const sess = passTurn(session('M5', s, scripted([])));
    expect(sess.turnEnds.some((t) => t.player === 0 && t.bagooska === 'attack')).toBe(true);
    expect(reviewDuel(sess).rules.some((r) => r.tag === 'bagooska')).toBe(true);
  });
});

describe('Duel review: hand traps held for the right card', () => {
  it('a hand trap spent before a better target of the same kind resolved that turn is questionable', () => {
    const base = createDuel({ opponent: 'M4', userDeck: PRIMITE_TRAPS_DECK, first: 1, seed: 1 });
    const events = [
      { t: 'activate', linkId: 1, effectId: 'x-small', uid: 'o1', player: 1, label: 'Small search: add 1', cardActivation: false, cardType: 'monster', fromZone: 'mmz' },
      { t: 'activate', linkId: 2, effectId: 'ash', uid: 'y1', player: 0, label: 'Ash', cardActivation: false, cardType: 'monster', fromZone: 'hand' },
      { t: 'resolve', linkId: 2, effectId: 'ash', uid: 'y1', negated: false },
      { t: 'resolve', linkId: 1, effectId: 'x-small', uid: 'o1', negated: true },
      { t: 'activate', linkId: 3, effectId: 'x-big', uid: 'o2', player: 1, label: 'Big line: Special Summon from the Deck', cardActivation: false, cardType: 'monster', fromZone: 'mmz' },
      { t: 'resolve', linkId: 3, effectId: 'x-big', uid: 'o2', negated: false },
    ] as GameState['events'];
    const link = (id: number, controller: 0 | 1, effectId: string, tags: string[], at: number) => ({ id, at, turn: 2, phase: 'main1', turnPlayer: 1 as const, controller, effectId, cardId: effectId, uid: `u${id}`, label: effectId, tags, monsterEffect: true, fromZone: 'mmz' as const, cardActivation: false, cardType: 'monster' as const, targets: [] });
    const sess: DuelSession = {
      ...base, state: { ...base.state, events },
      links: [link(1, 1, 'x-small', ['search'], 0), link(2, 0, 'ash', ['negate'], 1), link(3, 1, 'x-big', ['ssFromDeck', 'specialSummon'], 4)],
      actions: [{ link: link(2, 0, 'ash', ['negate'], 1), theirs: [], yourMonsters: 0, lp: [8000, 8000], respondingTo: 1 }],
      negations: [{ at: 1, turn: 2, userLinkId: 2, card: 'Ash Blossom & Joyous Spring', targetId: 1, targetLabel: 'Small search', targetValue: 3, targetAlreadyNegated: false }],
    };
    const w = reviewDuel(sess).wasted.find((x) => x.tag === 'hand-trap');
    expect(w?.title).toMatch(/Ash Blossom & Joyous Spring spent before the card that mattered/);
  });
});
