import { describe, it, expect } from 'vitest';
import '../../engine';
import { scenario, type ScenarioSpec } from '../../engine/scenario';
import { runAI, baselineAI, answerCmd, actor, isMultiPrompt, type AI } from '../../engine/ai';
import { policyFromAI } from '../../engine/driver';
import { apply } from '../../engine/commands';
import { legalMoves } from '../../engine/legal';
import { createGame, fieldMonsters, fieldSpellTraps } from '../../engine/state';
import { opponentFor } from '../../engine/opponents';
import { cardSupport } from '../../engine/effects/registry';
import { metaDeck, PRIMITE_TRAPS_DECK, expandDeck, deckSize, type MetaDeckId } from '../../cards/decks';
import { start, play, pass, canPlay, type Player } from '../../engine/checks/harness';
import { passiveUser as passiveAI } from '../../engine/checks/opp/primite_helpers';
import type { GameState, PlayerId, Command } from '../../engine/types';
import { opponents, liteOpponent } from './index';
import { liteClaimed } from './common';

const ids = ['M4', 'M5', 'M6', 'M7', 'M8'] as const;
const onField = (s: GameState, p: PlayerId) => [...fieldMonsters(s, p).map((m) => m.cardId), ...fieldSpellTraps(s, p).map((c) => c.cardId)];

/** The Lite AI plays its first turn against a passive Primite Traps player (who never responds); returns the state at the start of turn 2. */
function firstTurn(id: MetaDeckId, hand: string[], seed = 3): GameState {
  const op = liteOpponent(id)!;
  const s = scenario({ seed, turn: 1, turnPlayer: 1, me: {}, opp: { hand, fillDeck: metaDeck(id).deck } });
  return runUntil(s, { 1: op.ai, 0: baselineAI }, (x) => x.turn >= 2);
}
function runUntil(state: GameState, ais: Partial<Record<PlayerId, AI>>, stop: (s: GameState) => boolean, max = 1500): GameState {
  let s = state;
  for (let i = 0; i < max && !s.result && !stop(s); i++) {
    const p = actor(s);
    const ai = ais[p]!;
    const next = apply(s, ai.decide(s, p));
    if (next.lastError) throw new Error(`${ai.id} made an illegal move: ${next.lastError}`);
    s = next;
  }
  return s;
}
/** Pass as the user until the opponent's top Chain Link satisfies `pred` (then the user holds priority on it). */
function passUntil(p: Player, pred: (s: GameState) => boolean, max = 40): Player {
  let cur = p;
  for (let i = 0; i < max; i++) {
    const top = cur.s.chain[cur.s.chain.length - 1];
    if (cur.s.window?.player === 0 && top && top.controller === 1 && pred(cur.s)) return cur;
    if (!cur.s.window || cur.s.window.player !== 0) throw new Error(`User does not hold priority; top link: ${top?.label ?? 'none'}; phase ${cur.s.phase}`);
    cur = pass(cur);
  }
  throw new Error('Link never reached');
}
const topIs = (effectId: string) => (s: GameState) => s.chain[s.chain.length - 1]?.effectId === effectId;
const withOpp = (id: MetaDeckId, hand: string[], me: ScenarioSpec['me'], extra: Partial<ScenarioSpec> = {}) =>
  scenario({ seed: 5, turn: 2, turnPlayer: 1, me: { fillDeck: true, ...me }, opp: { hand, fillDeck: metaDeck(id).deck }, ...extra });

describe('Lite opponents: module contract', () => {
  it('registers M4–M8 as Lite modules with legal decks, lines and side plans', () => {
    expect(opponents.map((o) => o.id)).toEqual([...ids]);
    for (const o of opponents) {
      expect(o.fidelity).toBe('lite');
      expect(opponentFor(o.id).ai.id).toBe(o.ai.id);
      expect(deckSize(o.deck.main)).toBeGreaterThanOrEqual(40);
      expect(deckSize(o.deck.main)).toBeLessThanOrEqual(60);
      expect(o.lines.length).toBeGreaterThan(0);
      expect(o.endBoard.monsters.length).toBeGreaterThan(0);
      for (const first of [true, false]) {
        const sp = o.sidePlan('primite', { goingFirst: first });
        expect(deckSize(sp.deck.main)).toBe(deckSize(o.deck.main));
        expect(deckSize(sp.deck.extra)).toBe(deckSize(o.deck.extra));
        expect(deckSize(sp.deck.side)).toBe(deckSize(o.deck.side));
        expect(sp.in.reduce((a, x) => a + x.count, 0)).toBe(sp.out.reduce((a, x) => a + x.count, 0));
        for (const [card, n] of Object.entries(sp.deck.main)) expect(n).toBeLessThanOrEqual((o.deck.main[card] ?? 0) + (o.deck.side[card] ?? 0));
      }
      expect(o.sidePlan('M1').in).toEqual([]);
    }
  });
  it('flags every Lite card as partial with a "lite:" note', () => {
    const claimed = liteClaimed();
    expect(claimed.length).toBeGreaterThan(50);
    for (const id of claimed) { const sup = cardSupport(id); expect(sup.level).toBe('partial'); expect(sup.notes).toMatch(/^lite: /); }
  });
});

describe('Lite opponents: going-first end boards (vs a passive Primite Traps player)', () => {
  it('M4 Sky Striker: Raye → Sky Striker Ace = Zero, Quick-Plays Set', () => {
    const s = firstTurn('M4', ['sky-striker-mobilize-engage', 'sky-striker-mecha-widow-anchor', 'ash-blossom-and-joyous-spring', 'droll-and-lock-bird', 'sky-striker-mobilize-linkage']);
    expect(onField(s, 1)).toContain('sky-striker-ace-zero');
    expect(fieldSpellTraps(s, 1).some((c) => !c.faceUp)).toBe(true);
  });
  it('M5 Mitsurugi: Murakumo + Habakiri + Saji with Great Purification Set', () => {
    const s = firstTurn('M5', ['mitsurugi-no-mikoto-aramasa', 'mitsurugi-prayers', 'ash-blossom-and-joyous-spring', 'dominus-impulse', 'mulcharmy-fuwalos']);
    expect(onField(s, 1)).toEqual(expect.arrayContaining(['ame-no-murakumo-no-mitsurugi', 'ame-no-habakiri-no-mitsurugi', 'mitsurugi-no-mikoto-saji', 'mitsurugi-great-purification']));
  });
  it('M6 Blitzclique: Whisker + Surge + Emi', () => {
    const s = firstTurn('M6', ['hideout-in-the-sky-coulomb', 'surge-blitzclique', 'ash-blossom-and-joyous-spring', 'dominus-purge', 'mulcharmy-fuwalos']);
    expect(onField(s, 1)).toEqual(expect.arrayContaining(['whisker-blitzclique', 'surge-blitzclique', 'emi-blitzclique']));
  });
  it('M7 Despia Branded: Aluber → Branded Fusion → Lubellion → Mirrorjade', () => {
    const s = firstTurn('M7', ['aluber-the-jester-of-despia', 'branded-opening', 'ash-blossom-and-joyous-spring', 'mulcharmy-purulia', 'droll-and-lock-bird']);
    expect(onField(s, 1)).toContain('mirrorjade-the-iceblade-dragon');
  });
  it('M8 Invoked: Sacred Spirit Sword Aiwass → Invoked Mechaba + S:P Little Knight + a Set "Sword"', () => {
    const s = firstTurn('M8', ['sacred-spirit-sword-aiwass', 'ash-blossom-and-joyous-spring', 'mulcharmy-fuwalos', 'droll-and-lock-bird', 'called-by-the-grave']);
    expect(onField(s, 1)).toEqual(expect.arrayContaining(['invoked-mechaba', 'sp-little-knight', 'invocation-sword']));
  });
});

describe('Lite opponents: Primite Traps answers them by the rules (tags)', () => {
  it('M4: Ash Blossom negates Engage!\'s search (no Raye)', () => {
    const op = liteOpponent('M4')!;
    let p = start(withOpp('M4', ['sky-striker-mobilize-engage', 'ash-blossom-and-joyous-spring'], { hand: ['ash-blossom-and-joyous-spring'] }), policyFromAI(op.createAI()));
    p = passUntil(p, topIs('m4-engage'));
    p = play(p, 'Ash Blossom');
    expect(p.s.events.some((e) => e.t === 'negate' && e.by.includes('Ash Blossom'))).toBe(true);
    expect(p.s.players[1].hand.some((u) => p.s.cards[u].cardId === 'sky-striker-ace-raye')).toBe(false);
  });
  it('M4: the Bagooska Defense lock would negate Raye\'s Quick Effect (Raye is in Defense Position): the AI never feeds Raye into it — no Zero', () => {
    const op = liteOpponent('M4')!;
    const s = runUntil(withOpp('M4', ['sky-striker-ace-raye', 'sky-striker-mobilize-engage'], { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'defense', materials: ['gil-garth', 'gemini-elf'] }] }), { 1: op.ai, 0: passiveAI }, (x) => x.turn >= 3);
    expect(s.events.some((e) => e.t === 'activate' && e.effectId === 'm4-raye-summon')).toBe(false);
    expect(s.events.some((e) => e.t === 'summon' && s.cards[e.uid].cardId === 'sky-striker-ace-zero')).toBe(false);
    expect(s.players[1].mmz.some((u) => u && s.cards[u].cardId === 'sky-striker-ace-raye')).toBe(true);
  });
  it('M5: Ash Blossom negates Habakiri\'s reveal (Special Summon from the Deck) — it is gone for the Duel', () => {
    const op = liteOpponent('M5')!;
    let p = start(withOpp('M5', ['mitsurugi-no-mikoto-aramasa', 'mulcharmy-fuwalos'], { hand: ['ash-blossom-and-joyous-spring'] }), policyFromAI(op.createAI()));
    p = passUntil(p, topIs('m5-habakiri-reveal'));
    p = play(p, 'Ash Blossom');
    expect(p.s.events.some((e) => e.t === 'negate' && e.by.includes('Ash Blossom'))).toBe(true);
    expect(p.s.players[1].flags.duelMem.m5HabakiriReveal).toBe(true);
    expect(fieldMonsters(p.s, 1).some((m) => m.cardId === 'mitsurugi-no-mikoto-saji')).toBe(false);
  });
  it('M5: Torrential Tribute right after the Mitsurugi Ritual Summon destroys their monsters', () => {
    const op = liteOpponent('M5')!;
    let p = start(withOpp('M5', ['mitsurugi-no-mikoto-aramasa', 'mulcharmy-fuwalos'], { spells: [{ id: 'torrential-tribute', faceUp: false }] }), policyFromAI(op.createAI()));
    const ritualJustSummoned = (s: GameState) => { const last = [...s.events].reverse().find((e) => e.t === 'summon'); return !!last && last.t === 'summon' && last.kind === 'ritual' && last.player === 1; };
    for (let i = 0; i < 60 && !(ritualJustSummoned(p.s) && canPlay(p, 'Torrential Tribute')); i++) {
      if (!p.s.window || p.s.window.player !== 0) throw new Error(`never reached the Ritual Summon (turn ${p.s.turn})`);
      p = pass(p);
    }
    const ritualMon = [...p.s.events].reverse().find((e) => e.t === 'summon' && e.kind === 'ritual');
    p = play(p, 'Torrential Tribute');
    expect(ritualMon && ritualMon.t === 'summon' && p.s.players[1].gy.includes(ritualMon.uid)).toBe(true);
  });
  it('M5: Ame no Murakumo\'s soft negate lets you discard to keep your effect', () => {
    const op = liteOpponent('M5')!;
    let p = start(scenario({ seed: 9, turn: 3, turnPlayer: 0, me: { fillDeck: true, hand: ['primite-lordly-lode', 'called-by-the-grave'] }, opp: { field: [{ id: 'ame-no-murakumo-no-mitsurugi', summonKind: 'ritual' }], fillDeck: metaDeck('M5').deck } }), policyFromAI(op.createAI()));
    // Murakumo chains to Lordly Lode's search; you choose: discard 1 (keep the effect) or let it be negated.
    p = play(p, 'Primite Lordly Lode: Activate', 'Discard 1 card (keep your effect)', 'Called by the Grave', /Primite Roar/);
    expect(p.s.players[0].gy.some((u) => p.s.cards[u].cardId === 'called-by-the-grave')).toBe(true);
    expect(p.s.players[0].hand.some((u) => p.s.cards[u].cardId === 'primite-roar')).toBe(true);
    expect(p.s.events.some((e) => e.t === 'activate' && e.effectId === 'm5-murakumo-negate')).toBe(true);
  });
  it('M6: Dominus Purge negates Coulomb\'s search (an effect of a face-up Field Spell)', () => {
    const op = liteOpponent('M6')!;
    let p = start(withOpp('M6', ['hideout-in-the-sky-coulomb', 'surge-blitzclique'], { spells: [{ id: 'dominus-purge', faceUp: false }] }), policyFromAI(op.createAI()));
    p = passUntil(p, topIs('m6-coulomb-search'));
    p = play(p, 'Dominus Purge');
    expect(p.s.players[1].hand.some((u) => p.s.cards[u].cardId === 'emi-blitzclique')).toBe(false);
  });
  it('M6: Coulomb Special Summons the real Mech Beast Token to your field, and if it does, searches', () => {
    const s = scenario({ seed: 5, turn: 2, turnPlayer: 1, me: { fillDeck: true }, opp: { spells: [{ id: 'hideout-in-the-sky-coulomb' }], fillDeck: metaDeck('M6').deck } });
    const coulomb = s.players[1].field!;
    let t = apply(s, { type: 'activate', uid: coulomb, effectId: 'm6-coulomb-search' });
    for (let i = 0; i < 10 && (t.pending || t.window); i++) t = apply(t, t.pending ? answerCmd(t, t.pending.prompt.options[0].value) : { type: 'pass' });
    expect(fieldMonsters(t, 0).map((m) => m.cardId)).toEqual(['mech-beast-token']);
    expect(t.cards[fieldMonsters(t, 0)[0].uid].controller).toBe(0);
    expect(t.players[1].hand.some((u) => t.cards[u].cardId.includes('blitzclique'))).toBe(true);
  });
  it('Super Polymerization (Lite, shared): nobody can respond to its activation (engine `noResponses` flag)', () => {
    const s = scenario({ seed: 5, turn: 2, turnPlayer: 1,
      me: { fillDeck: true, hand: ['ash-blossom-and-joyous-spring'], field: [{ id: 'dark-magician' }], spells: [{ id: 'primite-lordly-lode' }, { id: 'infinite-impermanence', faceUp: false }, { id: 'book-of-moon', faceUp: false }, { id: 'primite-drillbeam', faceUp: false }, { id: 'torrential-tribute', faceUp: false }] },
      opp: { hand: ['super-polymerization', 'mulcharmy-purulia'], field: [{ id: 'fallen-of-albaz' }], extra: ['titaniklad-the-ash-dragon'], fillDeck: metaDeck('M7').deck } });
    const sp = s.players[1].hand.find((u) => s.cards[u].cardId === 'super-polymerization')!;
    let t = apply(s, { type: 'activate', uid: sp, effectId: 'lite-superpoly' });
    for (let i = 0; i < 5 && t.pending; i++) t = apply(t, answerCmd(t, t.pending.prompt.options[0].value));
    expect(t.lastError).toBeNull();
    expect(t.chain[t.chain.length - 1]?.noResponses).toBe(true);
    expect(legalMoves(t, 0).map((m) => m.kind)).toEqual(['pass']);
  });
  it('M8 (engine rule, generic Counter Traps): under Magical Meltdown, Solemn Judgment cannot negate Invocation - "Sword"; Dominus Impulse negates its effect', () => {
    const board = (resp: string) => scenario({ seed: 5, turn: 2, turnPlayer: 1,
      me: { fillDeck: true, spells: [{ id: 'solemn-warning', faceUp: false }, { id: 'solemn-judgment', faceUp: false }, { id: resp, faceUp: false }] },
      opp: { hand: ['invocation-sword'], spells: [{ id: 'magical-meltdown' }], field: [{ id: 'aleister-the-reminiscent' }], banished: ['aiwass-divine-spirit-of-the-law'], extra: ['invoked-sorath'], fillDeck: metaDeck('M8').deck } });
    const op = liteOpponent('M8')!;
    const run = (resp: string, card: string) => {
      const s = board(resp);
      const sword = s.players[1].hand.find((u) => s.cards[u].cardId === 'invocation-sword')!;
      let p = start(apply(s, { type: 'activate', uid: sword, effectId: 'm8-sword' }), policyFromAI(op.createAI()));
      for (let i = 0; i < 5 && p.s.pending && p.s.pending.prompt.player === 1; i++) p = { ...p, s: apply(p.s, op.ai.decide(p.s, 1)) };
      expect(p.s.chain[p.s.chain.length - 1]?.effectId).toBe('m8-sword');
      return play(p, card);
    };
    const v = run('dominus-purge', 'Solemn Judgment (Set)');
    expect(v.s.events.some((e) => e.t === 'resolve' && e.effectId === 'm8-sword' && !e.negated)).toBe(true);
    expect(fieldMonsters(v.s, 1).some((m) => m.cardId === 'invoked-sorath')).toBe(true);
    const d = run('dominus-impulse', 'Dominus Impulse (Set)');
    expect(d.s.events.some((e) => e.t === 'resolve' && e.effectId === 'm8-sword' && e.negated)).toBe(true);
    expect(fieldMonsters(d.s, 1).some((m) => m.cardId === 'invoked-sorath')).toBe(false);
  });
  it('M7: Ash Blossom negates Branded Fusion (it sends Fusion Materials from the Deck): no Lubellion, no Mirrorjade', () => {
    const op = liteOpponent('M7')!;
    let p = start(withOpp('M7', ['aluber-the-jester-of-despia', 'mulcharmy-purulia'], { hand: ['ash-blossom-and-joyous-spring'] }), policyFromAI(op.createAI()));
    p = passUntil(p, topIs('m7-branded-fusion'));
    p = play(p, 'Ash Blossom');
    expect(p.s.events.some((e) => e.t === 'negate' && e.by.includes('Ash Blossom'))).toBe(true);
    expect(fieldMonsters(p.s, 1).some((m) => m.cardId === 'lubellion-the-searing-dragon' || m.cardId === 'mirrorjade-the-iceblade-dragon')).toBe(false);
  });
  it('M8: Ash Blossom negates Sacred Spirit Sword Aiwass (Special Summon from the Deck)', () => {
    const op = liteOpponent('M8')!;
    let p = start(withOpp('M8', ['sacred-spirit-sword-aiwass', 'mulcharmy-fuwalos'], { hand: ['ash-blossom-and-joyous-spring'] }), policyFromAI(op.createAI()));
    p = passUntil(p, topIs('m8-sacred-ss'));
    p = play(p, 'Ash Blossom');
    expect(fieldMonsters(p.s, 1).some((m) => m.cardId === 'aiwass-divine-spirit-of-the-law')).toBe(false);
  });
  it('M8: Ash Blossom on Aiwass\'s search kills the line (Aiwass is already banished as the cost)', () => {
    const op = liteOpponent('M8')!;
    let p = start(withOpp('M8', ['sacred-spirit-sword-aiwass', 'mulcharmy-fuwalos'], { hand: ['ash-blossom-and-joyous-spring'] }), policyFromAI(op.createAI()));
    p = passUntil(p, topIs('m8-aiwass-search'));
    p = play(p, 'Ash Blossom');
    expect(p.s.players[1].banished.some((u) => p.s.cards[u].cardId === 'aiwass-divine-spirit-of-the-law')).toBe(true);
    expect(p.s.players[1].hand.some((u) => p.s.cards[u].cardId.startsWith('aleister'))).toBe(false);
  });
});

describe('Lite opponents: robustness', () => {
  function randomPrimite(seed: { v: number }): AI {
    const rnd = () => { seed.v = (seed.v * 1103515245 + 12345) & 0x7fffffff; return seed.v / 0x7fffffff; };
    return { id: 'random', decide(s, p) {
      if (s.pending) { const pr = s.pending.prompt; if (isMultiPrompt(pr)) return answerCmd(s, pr.options.slice(0, Math.min(pr.options.length, Math.max(pr.min, 1))).map((o) => o.value)); return answerCmd(s, pr.options[Math.floor(rnd() * pr.options.length)].value); }
      const mv = legalMoves(s, p).filter((m) => m.kind !== 'position');
      const act = mv.filter((m) => m.kind !== 'phase' && m.kind !== 'pass');
      if (act.length && rnd() < 0.6) return act[Math.floor(rnd() * act.length)].cmd;
      const rest = mv.filter((m) => m.kind === 'phase' || m.kind === 'pass');
      return rest.length ? rest[Math.floor(rnd() * rest.length)].cmd : ({ type: 'pass' } as Command);
    } };
  }
  it('a random Primite Traps player vs each Lite AI: no crashes, no illegal Lite moves', () => {
    for (const id of ids) for (let g = 0; g < 3; g++) {
      const op = liteOpponent(id)!;
      const seed = { v: 77 + g * 31 + id.charCodeAt(1) };
      let s = createGame({ seed: seed.v, first: (g % 2) as PlayerId, decks: [{ main: expandDeck(PRIMITE_TRAPS_DECK.main), extra: expandDeck(PRIMITE_TRAPS_DECK.extra) }, { main: expandDeck(op.deck.main), extra: expandDeck(op.deck.extra) }] });
      const ais: Record<PlayerId, AI> = { 0: randomPrimite(seed), 1: op.createAI() };
      let liteErrors = 0;
      for (let i = 0; i < 2500 && !s.result && s.turn < 12; i++) {
        const p = actor(s);
        const n = apply(s, ais[p].decide(s, p));
        if (n.lastError) { if (p === 1) liteErrors++; const f = runAI(s, { [p]: baselineAI } as Partial<Record<PlayerId, AI>>, 1); s = f.lastError ? apply(s, s.window ? { type: 'pass' } : { type: 'endTurn' }) : f; continue; }
        s = n;
      }
      expect(liteErrors, `${id} game ${g}`).toBe(0);
    }
  });
});
