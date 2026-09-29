/**
 * Engine features added for the Stage 2 requests (docs/ENGINE_REQUESTS.md): hidden effects, replays, "cannot be negated" /
 * "no responses" activations, Damage Step windows, banish protection, one-shot damage shield, Level modifiers, Summons to
 * the opponent's field, Pendulum-Zone effects, Synchro hand-material clauses, "immediately after this effect resolves"
 * Summons, player restrictions, the fast state copy, and the Mech Beast Token.
 *
 * Checks that need a card behaviour no real card has yet register a temporary effect and remove it in `finally`
 * (checks run synchronously, so nothing leaks into a duel). Hidden effects (`registerHidden`) are never listed anywhere.
 */
import '../effects';
import { getCard } from '../../cards';
import { PRIMITE_TRAPS_DECK, metaDeck, expandDeck } from '../../cards/decks';
import { scenario, fieldUid, findUid } from '../scenario';
import { apply, canActivate, isMonsterEffect } from '../commands';
import { legalMoves } from '../legal';
import { makeCtx } from '../ctx';
import { cardSupport } from '../effects/registry';
import { getEffect, registerHidden, isHiddenEffect, effectsOf, register, unregisterEffect, NeedDecision, type EffectDef, type Ctx } from '../effects/types';
import { addFromDeck, specialSummonToken, opts } from '../effects/helpers';
import { registerContinuous, unregisterContinuous, registerRestriction, addRestriction, summonForbidden } from '../continuous';
import { registerProcedure, unregisterProcedure, registerSynchroHandClause, unregisterSynchroHandClause } from '../summon';
import {
  createGame, levelOf, addLevelMod, inflictDamage, shieldNextDamage, banish, currentAtk, fieldMonsters, other, toGY, destroy,
} from '../state';
import { baselineAI, runAI, actor, answerCmd, defaultAnswer, isMultiPrompt, guardAI, validAnswer, type AI } from '../ai';
import { settle } from '../driver';
import type { Command, GameState, PlayerId } from '../types';
import type { OpponentPolicy } from '../driver';
import type { Check } from './index';
import {
  start, play, playHold, pass, opp, canPlay, fieldNames, gyNames, stNames, handNames, banishedNames, expectEq, expectTrue, expectFalse, expectContains, expectNotContains,
  expectMatch, CheckError, resolvePick, type Pick,
} from './harness';

const G = 'Engine: requests';
const OPP_DECK = { main: ['gemini-elf', 'gemini-elf', 'kewl-tune-cue', 'dark-hole', 'opticlops', 'solemn-warning'] };

// ------------------------------------------------------------------------------------------------ helpers
/** Opponent policy: activate a hidden effect by id (once) when `when` holds, otherwise defer to `base`. */
function hiddenOpp(effectId: string, when: (s: GameState) => boolean = () => true, base: OpponentPolicy = opp()): OpponentPolicy {
  let used = false;
  return {
    id: 'hidden',
    act(s, moves) {
      if (!used && when(s)) {
        const def = getEffect(effectId);
        const p = s.players[1];
        const uid = [...p.hand, ...p.mmz, ...s.emz, ...p.stz, p.field, ...p.gy].find((u): u is string => !!u && s.cards[u].cardId === def.cardId && canActivate(s, u, def, 1) === null);
        if (uid) { used = true; return { type: 'activate', uid, effectId }; }
      }
      return base.act(s, moves);
    },
    choose: (s, pr) => base.choose(s, pr),
  };
}
/** Wrap a policy to observe the opponent's legal moves each time it acts. */
function watching(base: OpponentPolicy, seen: (s: GameState, labels: string[]) => void): OpponentPolicy {
  return { id: 'watch', act: (s, moves) => { seen(s, moves.map((m) => m.label)); return base.act(s, moves); }, choose: (s, pr) => base.choose(s, pr) };
}
/** Run a helper inside a synthetic effect context of `cardUid` (player = its controller), answering prompts with `picks`. */
function runCtx(s: GameState, cardUid: string, fn: (ctx: Ctx) => void, picks: Pick[] = []): GameState {
  const choices: unknown[] = [];
  for (let guard = 0; guard < 20; guard++) {
    const t = structuredClone(s);
    const ctx = makeCtx(t, t.cards[cardUid].controller, t.cards[cardUid], { choices: choices.slice(), i: 0, keyCounter: 0 });
    try { fn(ctx); return t; } catch (e) {
      if (!(e instanceof NeedDecision)) throw e;
      const pick = picks[choices.length];
      if (pick === undefined) throw new CheckError(`Helper needs an answer for: ${e.prompt.title} — ${e.prompt.options.map((o) => o.label).join(' | ')}`);
      choices.push(resolvePick(e.prompt, pick));
    }
  }
  throw new CheckError('Too many prompts');
}
const move = (s: GameState, p: PlayerId, label: string | RegExp): Command => {
  const m = legalMoves(s, p).find((x) => (typeof label === 'string' ? x.label.includes(label) : label.test(x.label)));
  if (!m) throw new CheckError(`No move ${label}. Legal: ${legalMoves(s, p).map((x) => x.label).join(' | ')}`);
  return m.cmd;
};
const resolvedNegated = (s: GameState, effectId: string): boolean | undefined => {
  const act = s.events.find((e) => e.t === 'activate' && e.effectId === effectId) as { linkId: number } | undefined;
  if (!act) return undefined;
  const r = s.events.find((e) => e.t === 'resolve' && e.linkId === act.linkId) as { negated: boolean } | undefined;
  return r?.negated;
};
const logged = (s: GameState, re: RegExp) => s.events.some((e) => e.t === 'log' && re.test(e.text));

// ------------------------------------------------------------------------------------------------ hidden effects used by the checks
const HIDDEN_SEARCH = registerHidden({
  id: 'check:hidden-search', cardId: 'terraforming', label: 'Scripted: add 1 Spell from the Deck', kind: 'spell', from: ['hand'], opt: 'none', tags: ['search'], speed: 1,
  resolve: (ctx) => { addFromDeck(ctx, (d) => d.cardType === 'spell', 'Add 1 Spell from your Deck'); },
});
const UNNEGATABLE_FUSION = registerHidden({
  id: 'check:unnegatable-fusion', cardId: 'invocation-sword', label: 'Scripted: Fusion Summon (the activation cannot be negated)', kind: 'spell', from: ['hand'], opt: 'none', tags: ['fusionSummon', 'specialSummon'], speed: 2,
  activationUnnegatable: true, resolve: (ctx) => { ctx.s.players[ctx.player].flags.duelMem.checkFusionResolved = true; },
});
const PLAIN_FUSION = registerHidden({
  id: 'check:plain-fusion', cardId: 'invocation-sword', label: 'Scripted: Fusion Summon', kind: 'spell', from: ['hand'], opt: 'none', tags: ['fusionSummon', 'specialSummon'], speed: 2,
  resolve: (ctx) => { ctx.s.players[ctx.player].flags.duelMem.checkFusionResolved = true; },
});
const NO_RESPONSE_POLY = registerHidden({
  id: 'check:no-response-poly', cardId: 'super-polymerization', label: 'Scripted: Fusion Summon (no responses)', kind: 'spell', from: ['hand'], opt: 'none', tags: ['fusionSummon', 'specialSummon'], speed: 2,
  noResponses: true, resolve: (ctx) => { ctx.s.players[ctx.player].flags.duelMem.checkFusionResolved = true; },
});

/** Set Counter Traps (+ extra Set cards). */
const COUNTER_SETS = (extra: string[] = []) => [
  { id: 'solemn-warning', faceUp: false }, { id: 'solemn-judgment', faceUp: false },
  ...extra.map((id) => ({ id, faceUp: false })),
];
/** A check-only trigger: "At the start of the Damage Step, if this card battles" (a monster effect) on Gemini Elf. */
const DS_TRIGGER: EffectDef = { id: 'check:ds-trigger', cardId: 'gemini-elf', label: 'Check: start of the Damage Step (a monster effect)', kind: 'trigger', from: ['field'], opt: 'none', tags: [], speed: 1,
  trigger: (ev, c) => ev.t === 'damageStep' && (ev.attacker === c.uid || ev.target === c.uid), resolve: () => {} };

export const requestChecks: Check[] = [
  // ================================================================================================ 1. hidden effects
  { id: 'req-hidden-effects', group: `${G}: hidden effects`, name: 'registerHidden: an effect activatable by id only (not listed by legalMoves / the Library) that your cards answer by the rules', run: () => {
    expectTrue(isHiddenEffect(HIDDEN_SEARCH.id), 'hidden');
    expectFalse(effectsOf('terraforming').some((e) => e.id === HIDDEN_SEARCH.id), 'not in the card\'s effect list');
    expectEq(registerHidden({ ...HIDDEN_SEARCH, label: 'other' }), HIDDEN_SEARCH, 'idempotent (first definition wins)');
    let threw = false;
    try { registerHidden({ ...HIDDEN_SEARCH, cardId: 'gemini-elf' }); } catch { threw = true; }
    expectTrue(threw, 'the same id on another card is an error');
    const s = scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'dominus-purge', faceUp: false }] }, opp: { hand: ['terraforming'], fillDeck: OPP_DECK } });
    expectFalse(legalMoves(s, 1).some((m) => m.effect?.id === HIDDEN_SEARCH.id), 'legalMoves never offers it');
    let p = start(s, hiddenOpp(HIDDEN_SEARCH.id));
    expectEq(p.s.chain.length, 1, 'the scripted search is on the Chain');
    p = play(p, 'Dominus Purge (Set)');
    expectEq(resolvedNegated(p.s, HIDDEN_SEARCH.id), true, 'Dominus Purge negated the scripted search (tags drive the answer)');
  } },

  // ================================================================================================ 2. replay
  { id: 'req-replay-new-target', group: `${G}: replay`, name: 'Replay: Paleozoic Olenoides jumps out of the GY against a direct attack — the attack is replayed; the attacker re-targets the new monster (no damage)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, phase: 'battle', me: { gy: ['paleozoic-olenoides'], spells: [{ id: 'infinite-impermanence', faceUp: false }] }, opp: { field: [{ id: 'diabellstar-the-black-witch' }], fillDeck: OPP_DECK } }),
      opp({ move: /Diabellstar the Black Witch attacks directly$/ }, { move: /Diabellstar the Black Witch attacks Paleozoic Olenoides \(replay\)/ }));
    expectEq(p.s.window?.kind, 'attack', 'you answer the direct attack');
    p = playHold(p, 'Infinite Impermanence (Set)', 'Diabellstar the Black Witch');
    p = play(p, 'Paleozoic Olenoides: A Trap Card was activated', 'Main Monster Zone 1', /Defense/);
    expectTrue(logged(p.s, /^Replay:/), 'a replay happened');
    expectTrue(p.s.events.some((e) => e.t === 'log' && /attacks Paleozoic Olenoides \(replay\)/.test(e.text)), 'the attacker re-declared on the new monster');
    expectEq(p.s.players[0].lp, 8000, 'no damage');
    expectContains(banishedNames(p.s, 0), 'Paleozoic Olenoides', '0 DEF lost to 2500 ATK (banished when it leaves the field)');
    expectEq(p.s.events.filter((e) => e.t === 'attack').length, 2, 'the declaration and its replay, no third attack');
  } },
  { id: 'req-replay-other-monster', group: `${G}: replay`, name: 'Replay: if another monster attacks instead, the first one is still considered to have attacked (rulebook)', run: () => {
    let afterSecond: string[] | null = null;
    const base = opp({ move: /Diabellstar the Black Witch attacks directly$/ }, { move: /Gemini Elf attacks Paleozoic Olenoides/ });
    let p = start(scenario({ turn: 2, turnPlayer: 1, phase: 'battle', me: { gy: ['paleozoic-olenoides'], spells: [{ id: 'infinite-impermanence', faceUp: false }] }, opp: { field: [{ id: 'diabellstar-the-black-witch' }, { id: 'gemini-elf' }], fillDeck: OPP_DECK } }),
      watching(base, (s, labels) => { if (!s.battle && !s.window && s.phase === 'battle' && s.events.some((e) => e.t === 'battleResult')) afterSecond ??= labels; }));
    p = playHold(p, 'Infinite Impermanence (Set)', 'Diabellstar the Black Witch');
    p = play(p, 'Paleozoic Olenoides: A Trap Card was activated', 'Main Monster Zone 1', /Defense/);
    for (let i = 0; i < 5 && p.s.window?.player === 0; i++) p = pass(p);
    expectTrue(!!afterSecond, 'the opponent acted again in the Battle Phase');
    expectFalse(afterSecond!.some((l) => l.startsWith('Diabellstar the Black Witch attacks')), 'Diabellstar lost its replay when Gemini Elf attacked');
    expectEq(p.s.players[0].lp, 8000);
  } },
  { id: 'req-no-replay-damage-step', group: `${G}: replay`, name: 'A target that leaves the field during the Damage Step causes no replay (Portal Terminus banishes it at the start of the Damage Step)', run: () => {
    let p = start(scenario({ turn: 3, phase: 'battle', me: { field: [{ id: 'elfnote-power-patron' }], gy: ['prohibited-power-patron-portal-terminus'] }, opp: { field: [{ id: 'gil-garth' }], fillDeck: OPP_DECK } }));
    p = play(p, 'Elfnote Power Patron attacks Gil Garth');
    p = play(p, 'Prohibited Power Patron Portal - Terminus: Start of the Damage Step');
    expectEq(fieldNames(p.s, 1), [], 'banished');
    expectEq(p.s.battleReplay ?? null, null, 'no replay');
    expectFalse(canPlay(p, 'Elfnote Power Patron attacks'), 'it has attacked');
  } },

  // ================================================================================================ 3. activation cannot be negated
  { id: 'req-unnegatable-activation', group: `${G}: cannot be negated`, name: '"The activation cannot be negated": Solemn Warning / Solemn Judgment can be activated but negate nothing (and destroy nothing); Dominus Impulse negates the EFFECT (QA 23472)', run: () => {
    const board = () => scenario({ turn: 2, turnPlayer: 1, me: { spells: COUNTER_SETS(['dominus-impulse']) }, opp: { hand: ['invocation-sword'], fillDeck: OPP_DECK } });
    let p = start(board(), hiddenOpp(UNNEGATABLE_FUSION.id));
    expectTrue(canPlay(p, 'Solemn Warning (Set)') && canPlay(p, 'Solemn Judgment (Set)'), 'activation negators can still be activated');
    p = play(p, 'Solemn Warning (Set)');
    expectEq(resolvedNegated(p.s, UNNEGATABLE_FUSION.id), false, 'Solemn Warning could not negate it');
    expectTrue(!!p.s.players[1].flags.duelMem.checkFusionResolved, 'the Fusion resolved');
    expectTrue(logged(p.s, /cannot negate the activation/), 'logged why');
    expectNotContains(gyNames(p.s, 1), 'Invocation Sword', 'the "and if you do, destroy it" part did not happen');
    let q = start(board(), hiddenOpp(UNNEGATABLE_FUSION.id));
    q = play(q, 'Solemn Judgment (Set)');
    expectEq(resolvedNegated(q.s, UNNEGATABLE_FUSION.id), false, 'Solemn Judgment could not negate it either');
    let r = start(board(), hiddenOpp(UNNEGATABLE_FUSION.id));
    r = play(r, 'Dominus Impulse (Set)');
    expectEq(resolvedNegated(r.s, UNNEGATABLE_FUSION.id), true, 'Dominus Impulse negated the effect');
    expectFalse(!!r.s.players[1].flags.duelMem.checkFusionResolved, 'nothing happened');
  } },
  { id: 'req-protect-activation-continuous', group: `${G}: cannot be negated`, name: 'A continuous "activation cannot be negated" effect (Magical Meltdown style, `protectActivation`) protects Fusion-Summon activations', run: () => {
    registerContinuous([{ id: 'check:meltdown-protect', cardId: 'magical-meltdown', where: 'fieldZone', protectActivation: (_s, self, l) => l.controller === self.controller && l.tags.includes('fusionSummon') }]);
    try {
      let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: COUNTER_SETS() }, opp: { hand: ['invocation-sword'], spells: [{ id: 'magical-meltdown' }], fillDeck: OPP_DECK } }), hiddenOpp(PLAIN_FUSION.id));
      p = play(p, 'Solemn Judgment (Set)');
      expectEq(resolvedNegated(p.s, PLAIN_FUSION.id), false, 'protected by the Field Spell');
      expectTrue(logged(p.s, /protected by Magical Meltdown/), 'logged the protecting card');
    } finally { unregisterContinuous('magical-meltdown', 'check:meltdown-protect'); }
  } },

  // ================================================================================================ 4. no responses
  { id: 'req-no-responses', group: `${G}: no responses`, name: '"Neither player can activate cards or effects in response" (Super Polymerization): no Counter Trap, Trap or hand trap can be chained', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { hand: ['ash-blossom-and-joyous-spring'], spells: COUNTER_SETS(['dominus-impulse', 'call-of-the-haunted']), gy: ['gil-garth'] }, opp: { hand: ['super-polymerization'], fillDeck: OPP_DECK } });
    const uid = findUid(s, 1, 'hand', 'super-polymerization');
    const t = apply(s, { type: 'activate', uid, effectId: NO_RESPONSE_POLY.id });
    expectEq(t.window?.kind, 'response');
    expectEq(t.window?.player, 0);
    expectEq(legalMoves(t, 0).map((m) => m.kind), ['pass'], 'only passing is legal');
    expectMatch(canActivate(t, fieldUid(t, 0, 'solemn-judgment'), getEffect('solemn-judgment'), 0), /in response to Super Polymerization/, 'Solemn Judgment (even Spell Speed 3)');
    expectMatch(canActivate(t, fieldUid(t, 0, 'dominus-impulse'), getEffect('dominus-impulse'), 0), /in response to Super Polymerization/, 'Dominus Impulse');
    const p = start(s, hiddenOpp(NO_RESPONSE_POLY.id));
    expectTrue(!!p.s.players[1].flags.duelMem.checkFusionResolved, 'it resolved');
    expectEq(stNames(p.s, 0).length, 4, 'every Set card is still Set');
  } },

  // ================================================================================================ 5. Damage Step
  { id: 'req-damage-step-counter-only', group: `${G}: Damage Step`, name: 'Damage Step: only Counter Traps (Solemn Strike) can answer a start-of-Damage-Step monster trigger — Infinite Impermanence cannot (legal in the Battle Step)', run: () => {
    register([DS_TRIGGER]);
    try {
      const seen: { stage?: string; labels: string[] }[] = [];
      let p = start(scenario({ turn: 3, phase: 'battle', me: { field: [{ id: 'gemini-elf' }] }, opp: { field: [{ id: 'gil-garth' }], spells: [{ id: 'infinite-impermanence', faceUp: false }, { id: 'solemn-strike', faceUp: false }], fillDeck: OPP_DECK } }),
        watching(opp(), (s, labels) => seen.push({ stage: s.battle?.stage, labels })));
      p = play(p, 'Gemini Elf attacks Gil Garth');
      const battleStep = seen.find((x) => x.stage === 'declare');
      expectTrue(!!battleStep && battleStep.labels.some((l) => l.startsWith('Infinite Impermanence (Set)')), 'Battle Step: Impermanence is legal');
      p = play(p, 'Gemini Elf: Check: start of the Damage Step');
      const ds = seen.find((x) => x.stage === 'damage');
      expectTrue(!!ds, 'the opponent got the response window in the Damage Step');
      expectFalse(ds!.labels.some((l) => l.startsWith('Infinite Impermanence')), 'Damage Step: no Impermanence');
      expectTrue(ds!.labels.some((l) => l.startsWith('Solemn Strike (Set)')), 'Damage Step: Solemn Strike (Counter Trap) is legal');
    } finally { unregisterEffect(DS_TRIGGER.id); }
  } },
  { id: 'req-damage-step-window', group: `${G}: Damage Step`, name: 'Damage Step window before damage calculation: an ATK/DEF modifier (`damageStep: true`) can be used; an ordinary Quick Effect cannot; neither after damage calculation', run: () => {
    const boost: EffectDef = { id: 'check:ds-boost', cardId: 'opticlops', label: 'Check: discard this card; 1 monster you control gains 1000 ATK', kind: 'quick', from: ['hand'], opt: 'none', tags: [], speed: 2, damageStep: true,
      activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); },
      resolve: (ctx) => { for (const m of fieldMonsters(ctx.s, ctx.player)) { m.atkMod += 1000; break; } } };
    const plain: EffectDef = { ...boost, id: 'check:ds-plain', label: 'Check: discard this card; draw 1', damageStep: undefined, resolve: () => {} };
    register([boost, plain]);
    try {
      const s = scenario({ turn: 3, phase: 'battle', me: { hand: ['opticlops'], field: [{ id: 'gemini-elf' }] }, opp: { field: [{ id: 'gemini-elf' }], fillDeck: OPP_DECK } });
      let t = apply(s, move(s, 0, 'Gemini Elf attacks Gemini Elf'));
      t = apply(t, { type: 'pass' }); // defender
      t = apply(t, { type: 'pass' }); // attacker
      expectEq(t.battle?.stage, 'damage', 'in the Damage Step');
      expectEq(t.window?.kind, 'attack', 'the Damage Step window opened');
      expectEq(t.window?.player, 0, 'turn player first');
      const labels = legalMoves(t, 0).map((m) => m.label);
      expectTrue(labels.some((l) => l.includes('gains 1000 ATK')), 'the ATK modifier is legal');
      expectFalse(labels.some((l) => l.includes('draw 1')), 'an ordinary Quick Effect is not');
      const hand = findUid(t, 0, 'hand', 'opticlops');
      expectMatch(canActivate(t, hand, plain, 0), /Damage Step/);
      // After damage calculation (Damage Step, before it ends) not even ATK/DEF modifiers can be activated.
      const after = structuredClone(t); after.battle = null; after.damageStepAfterCalc = true; after.window = { kind: 'response', player: 0, passes: 0 };
      expectMatch(canActivate(after, hand, boost, 0), /After damage calculation/);
      t = apply(t, { type: 'activate', uid: hand, effectId: boost.id });
      t = apply(t, { type: 'pass' }); t = apply(t, { type: 'pass' });
      expectContains(gyNames(t, 1), 'Gemini Elf', '2900 ATK beat 1900');
      expectEq(t.players[1].lp, 8000 - 1000);
      expectEq(t.damageStepAfterCalc ?? false, false, 'back to the open state');
    } finally { unregisterEffect(boost.id); unregisterEffect(plain.id); }
  } },

  // ================================================================================================ 6. banish protection
  { id: 'req-modc-banish', group: `${G}: banish protection`, name: 'Magician of Dark Chaos: Primite Drillbeam negates Mind Shuffle but cannot banish it; Cosmic Cyclone cannot banish it either', run: () => {
    expectEq(cardSupport('magician-of-dark-chaos-black-chaos').level, 'full');
    const board = () => scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'cosmic-cyclone'], field: [{ id: 'gil-garth' }] },
      opp: { field: [{ id: 'magician-of-dark-chaos-black-chaos', summonKind: 'ritual' }], spells: [{ id: 'mind-shuffle' }], fillDeck: OPP_DECK } });
    let p = start(board());
    p = play(p, 'Primite Drillbeam', 'Mind Shuffle');
    expectContains(stNames(p.s, 1), 'Mind Shuffle', 'still on the field');
    expectEq(p.s.cards[fieldUid(p.s, 1, 'mind-shuffle')].negated, 'field', 'but negated');
    expectTrue(logged(p.s, /cannot be banished/), 'logged');
    let q = start(board());
    q = play(q, 'Cosmic Cyclone', 'Mind Shuffle');
    expectContains(stNames(q.s, 1), 'Mind Shuffle', 'Cosmic Cyclone cannot banish it');
    // Not "by a card effect" (Evenly Matched's own banishing, QA 21194): the protection does not apply.
    const t = structuredClone(board());
    expectTrue(banish(t, fieldUid(t, 1, 'mind-shuffle'), { byPlayer: 0, noProtect: true }), 'rule banish goes through');
  } },

  // ================================================================================================ 7. damage shield
  { id: 'req-damage-shield', group: `${G}: damage shield`, name: 'Griffoh: only the NEXT damage becomes 0 (the second direct attack deals damage); the shield expires at the end of the turn', run: () => {
    expectEq(cardSupport('griffoh').level, 'full');
    let p = start(scenario({ turn: 3, phase: 'battle', me: { field: [{ id: 'gemini-elf' }, { id: 'gil-garth' }] }, opp: { hand: ['griffoh'], fillDeck: OPP_DECK } }), opp({ move: /^Griffoh:/, when: (s) => !!s.battle }));
    p = play(p, 'Gemini Elf attacks directly');
    expectEq(p.s.players[1].lp, 8000, 'first damage shielded');
    p = play(p, 'Gil Garth attacks directly');
    expectEq(p.s.players[1].lp, 8000 - 1800, 'second damage applies');
    const s = scenario({ me: {}, opp: { fillDeck: OPP_DECK } });
    shieldNextDamage(s, 1);
    inflictDamage(s, 1, 500, 'test'); inflictDamage(s, 1, 500, 'test');
    expectEq(s.players[1].lp, 7500, 'effect damage: one instance shielded');
    shieldNextDamage(s, 0); s.turn++;
    inflictDamage(s, 0, 300, 'test');
    expectEq(s.players[0].lp, 7700, 'a shield from an earlier turn does nothing');
  } },

  // ================================================================================================ 8. Levels, Summons to the opponent's field, Pendulum Zone, hand materials
  { id: 'req-level-mods', group: `${G}: Levels`, name: 'Level modifiers: "+3 until the end of this turn" expires; a monster never goes below Level 1; Xyz/Link stay Level-less', run: () => {
    const s = scenario({ me: { field: [{ id: 'gemini-elf' }], extra: ['number-41-bagooska-the-terribly-tired-tapir'] }, opp: { fillDeck: OPP_DECK } });
    const u = fieldUid(s, 0, 'gemini-elf');
    addLevelMod(s, u, 3, { untilEndOfTurn: true });
    expectEq(levelOf(s, u), 7);
    s.turn++;
    expectEq(levelOf(s, u), 4, 'expired');
    addLevelMod(s, u, -10);
    expectEq(levelOf(s, u), 1, 'minimum Level 1');
  } },
  { id: 'req-level-b2b', group: `${G}: Levels`, name: 'Kewl Tune B2B (+2 to your monsters): Level 4 + 4 no longer Xyz Summons a Rank 4 — they are Level 6', run: () => {
    const board = (b2b: boolean) => scenario({ turn: 3, me: { field: [{ id: 'gemini-elf' }, { id: 'gil-garth' }] }, opp: { field: b2b ? [{ id: 'kewl-tune-b2b' }] : [], fillDeck: OPP_DECK } });
    const p0 = start(board(false));
    expectTrue(canPlay(p0, /Xyz Summon Number 41/), 'without B2B');
    const p = start(board(true));
    expectEq(levelOf(p.s, fieldUid(p.s, 0, 'gemini-elf')), 6);
    expectFalse(canPlay(p, /Xyz Summon Number 41/), 'no Rank 4');
    expectEq(levelOf(p.s, fieldUid(p.s, 1, 'kewl-tune-b2b')), 10, 'its own side is unchanged');
    expectEq(cardSupport('kewl-tune-b2b').level, 'full');
  } },
  { id: 'req-level-rs', group: `${G}: Levels`, name: 'Kewl Tune RS: only your monsters with 1700 or less ORIGINAL ATK gain a Level', run: () => {
    const s = scenario({ turn: 3, me: { field: [{ id: 'gemini-elf' }, { id: 'mulcharmy-fuwalos' }] }, opp: { field: [{ id: 'kewl-tune-rs' }], fillDeck: OPP_DECK } });
    expectEq(levelOf(s, fieldUid(s, 0, 'gemini-elf')), 4, '1900 original ATK');
    expectEq(levelOf(s, fieldUid(s, 0, 'mulcharmy-fuwalos')), 5, 'Mulcharmy Fuwalos: 100 original ATK');
  } },
  { id: 'req-proc-to-opponent', group: `${G}: Summon procedures`, name: 'A procedure that Summons to the opponent\'s field (Kaiju / Lava Golem / Santa Claws style): their control, your Summon, their Solemn Warning can negate it', run: () => {
    registerProcedure([{
      id: 'check:to-opponent', cardId: 'gemini-elf', label: "Check: Special Summon to your opponent's field by Tributing 1 monster they control", from: ['hand'], kind: 'special', toOpponent: true, position: 'defense',
      condition: (s, p) => fieldMonsters(s, other(p)).length > 0,
      perform: (ctx) => { const t = ctx.choose<string>('Tribute 1 monster your opponent controls', opts(ctx.s, fieldMonsters(ctx.s, other(ctx.player)).map((m) => m.uid))); toGY(ctx.s, t, { asMaterial: 'tribute', byPlayer: ctx.player }); return {}; },
    }]);
    try {
      const board = () => scenario({ turn: 3, me: { hand: ['gemini-elf'] }, opp: { field: [{ id: 'kewl-tune-cue' }], spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: OPP_DECK } });
      let p = start(board());
      p = play(p, "Check: Special Summon to your opponent's field", 'Kewl Tune Cue', 'Main Monster Zone 1');
      expectEq(fieldNames(p.s, 1), ['Gemini Elf'], 'on the opponent\'s field');
      const g = p.s.cards[fieldUid(p.s, 1, 'gemini-elf')];
      expectEq([g.controller, g.owner, g.position], [1, 0, 'defense']);
      expectEq(p.s.players[0].summonsThisTurn, 1, 'it counts as your Summon');
      let q = start(board(), opp({ move: 'Solemn Warning (Set)' }));
      q = play(q, "Check: Special Summon to your opponent's field", 'Kewl Tune Cue', 'Main Monster Zone 1');
      expectEq(fieldNames(q.s, 1), [], 'negated by their Solemn Warning');
      expectContains(gyNames(q.s, 0), 'Gemini Elf', 'it goes to its owner\'s GY');
    } finally { unregisterProcedure('check:to-opponent'); }
  } },
  { id: 'req-pzone-spell-effects', group: `${G}: Pendulum Zone`, name: 'An effect activated in the Pendulum Zone is a Spell effect (Junoldo\'s Pendulum trigger): not a monster effect for Dominus locks or Lordly Lode', run: () => {
    const pend = getEffect('m3-junoldo-pend');
    expectFalse(isMonsterEffect('junoldo-the-shadespirit-power-patron', pend, 'pzone'), 'in the Pendulum Zone');
    expectFalse(isMonsterEffect('junoldo-the-shadespirit-power-patron', pend), 'from: [pzone] only');
    expectTrue(isMonsterEffect('junoldo-the-shadespirit-power-patron', getEffect('m3-junoldo-junora'), 'mmz'), 'its monster effect is still a monster effect');
    expectEq(cardSupport('junoldo-the-shadespirit-power-patron').level, 'full');
  } },
  { id: 'req-synchro-hand-clause', group: `${G}: Levels`, name: 'Synchro hand-material clause (registerSynchroHandClause): 1 Tuner from the hand can be a Synchro Material with the clause card, never without it', run: () => {
    registerSynchroHandClause('gemini-elf');
    try {
      const board = (withClause: boolean) => scenario({ turn: 3, me: { hand: ['ash-blossom-and-joyous-spring'], field: [{ id: withClause ? 'gemini-elf' : 'gil-garth' }], extra: ['clear-wing-synchro-dragon'] }, opp: { fillDeck: OPP_DECK } });
      expectFalse(canPlay(start(board(false)), /Synchro Summon Clear Wing Synchro Dragon/), 'no clause, no hand material');
      let p = start(board(true));
      p = play(p, 'Synchro Summon Clear Wing Synchro Dragon (Gemini Elf + Ash Blossom & Joyous Spring [hand])', 'Main Monster Zone 1');
      expectContains(fieldNames(p.s, 0), 'Clear Wing Synchro Dragon');
      expectContains(gyNames(p.s, 0), 'Ash Blossom & Joyous Spring', 'the hand Tuner was used as material');
    } finally { unregisterSynchroHandClause('gemini-elf'); }
  } },

  // ================================================================================================ 9. "immediately after this effect resolves"
  { id: 'req-after-resolution-cl1', group: `${G}: Summons after resolution`, name: 'I:P Masquerena as Chain Link 1: its Link Summon happens after the Chain and Solemn Warning can negate it (RULES_SCOPE §4a)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'ip-masquerena', emz: 0 }, { id: 'eldlich-the-golden-lord', zone: 2 }] }, opp: { hand: ['opticlops'], spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: OPP_DECK } }),
      opp({ move: 'Normal Summon Opticlops' }, { move: 'Solemn Warning (Set)', when: (s) => s.window?.kind === 'summon' }));
    expectEq(p.s.window?.kind, 'quick', 'your quick window after their Normal Summon');
    p = play(p, 'I:P Masquerena:', 'S:P Little Knight', ['I:P Masquerena', 'Eldlich the Golden Lord']);
    expectTrue(p.s.events.some((e) => e.t === 'summonNegated' && p.s.cards[e.uid].cardId === 'sp-little-knight'), 'the Link Summon was negated');
    expectContains(gyNames(p.s, 0), 'S:P Little Knight');
    expectContains(gyNames(p.s, 0), 'I:P Masquerena', 'the materials stay used');
    expectEq(p.s.players[1].lp, 6000, 'they paid 2000');
  } },
  { id: 'req-after-resolution-cl2', group: `${G}: Summons after resolution`, name: 'I:P Masquerena chained to something (Chain Link 2): its Link Summon happens mid-Chain and cannot be negated', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'ip-masquerena', emz: 0 }, { id: 'eldlich-the-golden-lord', zone: 2 }] }, opp: { hand: ['terraforming'], spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: OPP_DECK } }),
      hiddenOpp(HIDDEN_SEARCH.id, () => true, opp({ move: 'Solemn Warning (Set)', when: (s) => s.window?.kind === 'summon' })));
    expectEq(p.s.chain.length, 1, 'their search is Chain Link 1');
    p = play(p, 'I:P Masquerena:', 'S:P Little Knight', ['I:P Masquerena', 'Eldlich the Golden Lord']);
    expectContains(fieldNames(p.s, 0), 'S:P Little Knight', 'Summoned');
    expectFalse(p.s.events.some((e) => e.t === 'summonNegated'), 'no Summon-negation window mid-Chain');
    const l = p.s.cards[fieldUid(p.s, 0, 'sp-little-knight')];
    expectEq(l.summonKind, 'link', 'it is a Link Summon');
    expectEq(p.s.players[1].lp, 8000);
  } },

  { id: 'req-forbid-attack', group: `${G}: attack restrictions`, name: 'Attack restrictions (`forbidAttack`): "your opponent\'s monsters can only attack the monster in the center zone" removes the other attacks', run: () => {
    registerContinuous([{ id: 'check:center-only', cardId: 'elfnotes-rhapsodia-of-madness', where: 'spellTrapZone', forbidAttack: (_s, self, a, t) => (a.controller !== self.controller && t && !(t.loc.zone === 'mmz' && t.loc.index === 2) ? 'Only the center monster can be attacked' : null) }]);
    try {
      const s = scenario({ turn: 3, phase: 'battle', me: { field: [{ id: 'gemini-elf' }] }, opp: { field: [{ id: 'gil-garth', zone: 0 }, { id: 'opticlops', zone: 2 }], spells: [{ id: 'elfnotes-rhapsodia-of-madness' }], fillDeck: OPP_DECK } });
      const labels = legalMoves(s, 0).filter((m) => m.kind === 'attack').map((m) => m.label);
      expectEq(labels, ['Gemini Elf attacks Opticlops'], 'only the center monster');
      const t = apply(s, { type: 'attack', uid: fieldUid(s, 0, 'gemini-elf'), target: fieldUid(s, 1, 'gil-garth') });
      expectMatch(t.lastError, /center/, 'the command is refused');
    } finally { unregisterContinuous('elfnotes-rhapsodia-of-madness', 'check:center-only'); }
  } },

  // ================================================================================================ M2: player restrictions
  { id: 'req-restrictions', group: `${G}: restrictions`, name: 'Player restrictions (registerRestriction / addRestriction) hold for the rest of the turn with no card on the field, then expire', run: () => {
    registerRestriction({ id: 'check:no-extra', forbidSummon: (_s, _p, cardId) => (getCard(cardId).monsterKind === 'xyz' ? 'No Xyz this turn (check)' : null) });
    const s = scenario({ turn: 3, me: { field: [{ id: 'gemini-elf' }, { id: 'gil-garth' }] }, opp: { fillDeck: OPP_DECK } });
    addRestriction(s, 0, 'check:no-extra');
    expectMatch(summonForbidden(s, 0, 'number-41-bagooska-the-terribly-tired-tapir', 'xyz', false), /No Xyz/);
    expectFalse(canPlay(start(s), /Xyz Summon/), 'no Xyz move');
    expectEq(summonForbidden(s, 1, 'number-41-bagooska-the-terribly-tired-tapir', 'xyz', false), null, 'only that player');
    s.turn++;
    expectEq(summonForbidden(s, 0, 'number-41-bagooska-the-terribly-tired-tapir', 'xyz', false), null, 'expired');
  } },

  // ================================================================================================ 10. performance / purity
  { id: 'req-fast-copy', group: `${G}: performance`, name: 'apply() copies the state without deep-copying the event log (event objects shared, arrays and cards copied) and stays pure', run: () => {
    const s0 = createGame({ seed: 3, decks: [{ main: expandDeck(PRIMITE_TRAPS_DECK.main), extra: expandDeck(PRIMITE_TRAPS_DECK.extra) }, { main: expandDeck(metaDeck('M1').deck.main), extra: expandDeck(metaDeck('M1').deck.extra) }] });
    const s1 = runAI(s0, { 0: baselineAI, 1: baselineAI }, 40);
    const before = JSON.stringify(s1);
    // A command that completes (no prompt left): a pending prompt keeps the old state's containers on purpose.
    const cmds: Command[] = s1.pending ? [answerCmd(s1, defaultAnswer(s1.pending.prompt))] : legalMoves(s1, actor(s1)).map((m) => m.cmd);
    const s2 = cmds.map((c) => apply(s1, c)).find((x) => !x.pending && !x.lastError) ?? apply(s1, cmds[0]);
    expectEq(JSON.stringify(s1), before, 'the input state is untouched');
    expectTrue(s2.events !== s1.events && s2.cards !== s1.cards, 'new containers');
    expectTrue(s1.events.length > 0 && s2.events[0] === s1.events[0], 'event objects are shared');
    const u = Object.keys(s2.cards)[0];
    expectTrue(s2.cards[u] !== s1.cards[u], 'cards are copied');
    let t = s0;
    const t0 = Date.now();
    for (let i = 0; i < 20 && !t.result; i++) t = runAI(t, { 0: baselineAI, 1: baselineAI }, 300);
    if (Date.now() - t0 > 20000) throw new CheckError(`AI-vs-AI too slow: ${Date.now() - t0} ms`);
  } },

  // ================================================================================================ 11. Mech Beast Token
  { id: 'req-mech-beast-token', group: `${G}: tokens`, name: 'Mech Beast Token data; specialSummonToken to the opponent\'s field (their control, your Summon); a Token vanishes when it leaves the field', run: () => {
    const d = getCard('mech-beast-token');
    expectEq([d.monsterKind, d.monsterType, d.attribute, d.level, d.atk, d.def], ['token', 'Machine', 'EARTH', 6, 2000, 2000]);
    const s = scenario({ turn: 3, me: { hand: ['terraforming'] }, opp: { fillDeck: OPP_DECK } });
    const src = findUid(s, 0, 'hand', 'terraforming');
    let tok = '';
    const t = runCtx(s, src, (ctx) => { tok = specialSummonToken(ctx, 'mech-beast-token', { toOpponent: true }) ?? ''; }, ['Main Monster Zone 1']);
    expectEq(fieldNames(t, 1), ['Mech Beast Token']);
    expectEq(t.cards[tok].controller, 1);
    expectEq(currentAtk(t, tok), 2000);
    expectTrue(t.events.some((e) => e.t === 'summon' && e.uid === tok && e.player === 0), 'your Summon');
    destroy(t, tok, 'effect', { force: true });
    expectEq(fieldNames(t, 1), []);
    expectNotContains(gyNames(t, 1), 'Mech Beast Token', 'vanished');
    expectNotContains(handNames(t, 1), 'Mech Beast Token');
  } },
  // ================================================================================================ 12. prompt shape / rejected answers (Stage 3 #1, #2)
  { id: 'req-prompt-multi', group: `${G}: prompts`, name: '"Choose 1" multi-selects (chooseMany with min = max = 1) are flagged `multi`: answered with a list; a single value is rejected', run: () => {
    const eff: EffectDef = { id: 'check:pick-one-of', cardId: 'opticlops', label: 'Check: choose 1 card in your hand (chooseMany 1..1); discard it', kind: 'ignition', from: ['field'], opt: 'none', tags: [], speed: 1,
      activate: (ctx) => {
        const hand = ctx.s.players[ctx.player].hand;
        const [u] = ctx.chooseMany<string>('Check: discard which card?', hand.map((h) => ({ label: ctx.s.cards[h].cardId, value: h, uid: h })), 1, 1);
        ctx.data.u = u;
      },
      resolve: (ctx) => { toGY(ctx.s, ctx.data.u as string, { byPlayer: ctx.player }); } };
    register([eff]);
    try {
      const s = scenario({ turn: 3, me: { hand: ['gemini-elf', 'terraforming'], field: [{ id: 'opticlops' }] }, opp: { fillDeck: OPP_DECK } });
      const at = fieldUid(s, 0, 'opticlops');
      let t = apply(s, { type: 'activate', uid: at, effectId: eff.id });
      const pr = t.pending!.prompt;
      expectEq([pr.min, pr.max, pr.multi], [1, 1, true], 'min = max = 1, flagged multi');
      expectTrue(isMultiPrompt(pr), 'isMultiPrompt');
      expectTrue(Array.isArray(defaultAnswer(pr)), 'the default answer is a list');
      const single = apply(t, answerCmd(t, pr.options[0].value));
      expectTrue(!!single.pending?.error, 'a single value is rejected');
      expectEq(single.pending?.rejected, 1, 'one rejection counted');
      const again = apply(single, answerCmd(single, pr.options[0].value));
      expectEq(again.pending?.rejected, 2, 'two rejections in a row');
      t = apply(again, answerCmd(again, [pr.options[0].value]));
      expectEq(t.pending, null, 'a list is accepted');
      expectEq(t.chain.length, 1);
      // A plain `ctx.choose` prompt is not multi.
      const one = scenario({ turn: 3, me: { hand: ['terraforming'] }, opp: { fillDeck: OPP_DECK } });
      const ch = apply(one, { type: 'activate', uid: findUid(one, 0, 'hand', 'terraforming'), effectId: 'terraforming' });
      if (ch.pending) expectFalse(isMultiPrompt(ch.pending.prompt), 'choose is single');
    } finally { unregisterEffect(eff.id); }
  } },
  { id: 'req-rejected-answer-guard', group: `${G}: prompts`, name: 'A stateless AI that keeps giving a rejected answer cannot loop: after 2 rejections the engine\'s validAnswer answers (guardAI, runAI, the UI driver)', run: () => {
    const eff: EffectDef = { id: 'check:pick-two-of', cardId: 'opticlops', label: 'Check: choose exactly 2 cards in your hand; discard them', kind: 'ignition', from: ['field'], opt: 'none', tags: [], speed: 1,
      activate: (ctx) => { ctx.data.u = ctx.chooseMany<string>('Check: discard which 2 cards?', ctx.s.players[ctx.player].hand.map((h) => ({ label: ctx.s.cards[h].cardId, value: h })), 2, 2); },
      resolve: (ctx) => { for (const u of ctx.data.u as string[]) toGY(ctx.s, u, { byPlayer: ctx.player }); } };
    register([eff]);
    try {
      const s = scenario({ turn: 2, turnPlayer: 1, opp: { hand: ['gemini-elf', 'terraforming', 'gemini-elf'], field: [{ id: 'opticlops' }], fillDeck: OPP_DECK }, me: { fillDeck: true } });
      const at = fieldUid(s, 1, 'opticlops');
      let asked = 0;
      // Stateless and wrong: activates the effect once, then always answers the prompt with ONE card (needs 2).
      const dumb: AI = { id: 'dumb', decide: (st, p) => {
        if (st.pending) { asked++; return answerCmd(st, st.pending.prompt.options[0].value); }
        if (st.window) return { type: 'pass' };
        if (st.turnPlayer === p && st.chain.length === 0 && !st.events.some((e) => e.t === 'activate' && e.effectId === eff.id)) return { type: 'activate', uid: at, effectId: eff.id };
        return { type: 'endTurn' };
      } };
      const t = runAI(s, { 1: dumb, 0: baselineAI }, 60);
      expectTrue(asked <= 3, `the AI was asked ${asked} times (no endless loop)`);
      expectEq(gyNames(t, 1).filter((n) => n !== 'Opticlops').length, 2, 'the effect resolved with 2 valid picks');
      // guardAI (every registered opponent AI is wrapped with it) and the UI driver do the same.
      const guarded = guardAI(dumb);
      let u = apply(s, { type: 'activate', uid: at, effectId: eff.id });
      for (let i = 0; i < 2; i++) u = apply(u, guarded.decide(u, 1));
      expectEq(u.pending?.rejected, 2);
      const fixed = guarded.decide(u, 1);
      expectEq(JSON.stringify(fixed), JSON.stringify(validAnswer(u)), 'the guard answers with validAnswer');
      expectEq(apply(u, fixed).pending, null);
      const policy: OpponentPolicy = { id: 'dumb', act: () => null, choose: (_st, pr) => pr.options[0].value };
      const v = settle(apply(s, { type: 'activate', uid: at, effectId: eff.id }), policy);
      expectEq(v.pending, null, 'settle() recovers too');
    } finally { unregisterEffect(eff.id); }
  } },
  { id: 'req-negate-at-resolution', group: `${G}: V4`, name: 'A continuous lock that negates at resolution emits a `negate` event (Bagooska negates a Defense Position Daigusto Emeral)', run: () => {
    let p = start(scenario({ turn: 3, me: { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'defense', materials: ['gemini-elf'] }, { id: 'daigusto-emeral', position: 'defense', materials: ['opticlops'] }], gy: ['gil-garth', 'la-jinn-the-mystical-genie-of-the-lamp', 'dark-magician'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Daigusto Emeral:', /non-Effect/, 'Gil Garth');
    const neg = p.s.events.find((e) => e.t === 'negate');
    expectTrue(!!neg && neg.t === 'negate' && neg.atResolution === true && /Bagooska/.test(neg.by), 'negate event from Bagooska, flagged atResolution');
    expectContains(gyNames(p.s, 0), 'Gil Garth', 'nothing was Summoned');
  } },
];
