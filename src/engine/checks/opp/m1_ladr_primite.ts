/**
 * M1 — Light and Darkness Ritual AI versus Primite Traps' real threats (docs/PRIMITE_PLAN.md §3): targeted quick removal
 * (Book of Moon, Eldlich), a board wipe, Dark Ruler No More, the Bagooska Defense lock, Mask of Restrict, and attack
 * declarations into Set cards (Magic Cylinder, Storming Mirror Force). Player 0 = you, player 1 = the M1 AI.
 */
import '../../effects';
import { scenario, type ScenarioSpec } from '../../scenario';
import { policyFromAI } from '../../driver';
import { metaDeck } from '../../../cards/decks';
import { createLadrAI } from '../../../opponents/m1_ladr';
import { M1_EFFECTS as E } from '../../effects/opp/m1_ladr';
import type { Check } from '../index';
import { start, play, fieldNames, gyNames, handNames, expectEq, expectTrue, expectFalse, expectContains } from '../harness';
import { drive, activated, negatedBy, negatedFieldEffects, attacks, passUntilQuiet } from './primite_helpers';

const G = 'M1: Light and Darkness Ritual: vs Primite Traps';
const M1 = metaDeck('M1').deck;
const MODC = 'Magician of Dark Chaos - Black Chaos';
const BLS = 'Black Luster Soldier - Soldier of Light and Darkness';
const ai = () => policyFromAI(createLadrAI());

/** The AI's turn (turn 3) with your board `me`; it plays from `opp`. */
const aiTurn = (me: ScenarioSpec['me'], opp: ScenarioSpec['opp'], extra: Partial<ScenarioSpec> = {}) => scenario({ turn: 3, turnPlayer: 1, me, opp: { fillDeck: M1, ...opp }, ...extra });

export const checks: Check[] = [
  { id: 'm1-pt-book-of-moon-swap', group: G, name: 'Book of Moon on Magician of Dark Chaos (targeted): the AI answers with Mind Shuffle\'s swap, Black Luster Soldier comes in', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: ['book-of-moon'] },
      opp: { hand: ['black-luster-soldier-soldier-of-light-and-darkness'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    p = play(p, 'Book of Moon', MODC);
    p = passUntilQuiet(p);
    expectTrue(activated(p.s, E.msSwap), 'Mind Shuffle swap used');
    expectContains(handNames(p.s, 1), MODC, 'the target went back to the hand as the cost');
    expectContains(fieldNames(p.s, 1), BLS);
  } },
  { id: 'm1-pt-eldlich-swap', group: G, name: 'Eldlich\'s send (targets Magician of Dark Chaos): the AI swaps it out; Eldlich\'s effect has no target left', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: ['eldlich-the-golden-lord', 'call-of-the-haunted'] },
      opp: { hand: ['black-luster-soldier-soldier-of-light-and-darkness'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    p = play(p, 'Eldlich the Golden Lord: Send this card', 'Call of the Haunted', MODC);
    p = passUntilQuiet(p);
    expectTrue(activated(p.s, E.msSwap), 'Mind Shuffle swap used');
    expectContains(handNames(p.s, 1), MODC);
    expectFalse(gyNames(p.s, 1).includes(MODC), 'Magician of Dark Chaos was not sent to the GY');
  } },
  { id: 'm1-pt-no-swap-into-wipe', group: G, name: 'Dark Hole (a wipe): the AI does not waste Mind Shuffle\'s swap (the Black Luster Soldier it brings would be destroyed too)', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: ['dark-hole'] },
      opp: { hand: ['black-luster-soldier-soldier-of-light-and-darkness'], field: [{ id: 'black-chaos', special: true }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    p = play(p, 'Dark Hole');
    p = passUntilQuiet(p);
    expectFalse(activated(p.s, E.msSwap), 'no swap in response to Dark Hole');
    expectContains(gyNames(p.s, 1), 'Black Chaos', 'Black Chaos (no Ritual Spell in its GY) is destroyed');
  } },
  { id: 'm1-pt-drnm-judgment', group: G, name: 'Dark Ruler No More (going second): the AI\'s Set Solemn Judgment (sided in going first) negates it; its boss keeps its effects', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: ['dark-ruler-no-more'] },
      opp: { field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'solemn-judgment', faceUp: false }], fillDeck: M1 } }), ai());
    p = play(p, 'Dark Ruler No More');
    p = passUntilQuiet(p);
    expectTrue(negatedBy(p.s, 'Solemn Judgment'), 'Solemn Judgment negated Dark Ruler No More');
    expectContains(gyNames(p.s, 1), 'Solemn Judgment');
    expectEq(p.s.players[1].lp, 4000, 'Solemn Judgment cost half its LP');
    expectFalse(!!p.s.cards[p.s.players[1].mmz.find((u) => u)!].negated, 'Magician of Dark Chaos is not negated');
  } },
  { id: 'm1-pt-bagooska', group: G, name: 'Bagooska Defense lock: the AI breaks it first with The Fallen & The Virtuous and feeds none of its monster effects into the lock', run: () => {
    const s = drive(aiTurn({ fillDeck: true, field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'defense', materials: ['gil-garth', 'gemini-elf'] }] },
      { hand: ['the-fallen-and-the-virtuous', 'griffoh', 'ash-blossom-and-joyous-spring', 'droll-and-lock-bird', 'mulcharmy-fuwalos'] }), createLadrAI(), (x) => x.turn >= 4);
    expectContains(gyNames(s, 0), 'Number 41: Bagooska the Terribly Tired Tapir', 'Bagooska destroyed');
    const fv = s.events.findIndex((e) => e.t === 'activate' && e.player === 1 && e.effectId === E.fv);
    const firstOther = s.events.findIndex((e) => e.t === 'activate' && e.player === 1 && e.effectId !== E.fv);
    expectTrue(fv >= 0 && (firstOther < 0 || fv < firstOther), 'The Fallen & The Virtuous is its first play');
    expectEq(negatedFieldEffects(s), 0, 'no M1 effect was negated by the lock');
  } },
  { id: 'm1-pt-bagooska-no-waste', group: G, name: 'Bagooska lock with no answer: no M1 monster effect is activated into the lock (it would be negated); the turn ends legally', run: () => {
    const s = drive(aiTurn({ fillDeck: true, field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'defense', materials: ['gil-garth', 'gemini-elf'] }] },
      { hand: ['ash-blossom-and-joyous-spring', 'droll-and-lock-bird'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }, { id: 'black-chaos', special: true }], gy: ['light-and-darkness-ritual'] }), createLadrAI(), (x) => x.turn >= 4);
    expectEq(negatedFieldEffects(s), 0, 'nothing was negated by the lock');
    expectEq(attacks(s).length, 0, 'no attack (its monsters are in Defense Position)');
    expectEq(s.turn, 4, 'the AI ended its turn');
  } },
  { id: 'm1-pt-mask', group: G, name: 'Mask of Restrict: the AI Ritual Summons by banishing from its GY only, banishes Mask with Black Luster Soldier, and pays no Tribute cost while Mask is up', run: () => {
    const s = drive(scenario({ turn: 1, turnPlayer: 1, me: { spells: [{ id: 'mask-of-restrict' }] },
      opp: { hand: ['griffoh', 'wanted-seeker-of-sinful-spoils', 'ash-blossom-and-joyous-spring', 'droll-and-lock-bird', 'mulcharmy-fuwalos'], fillDeck: M1 } }), createLadrAI(), (x) => x.turn >= 2);
    const ritual = s.events.findIndex((e) => e.t === 'summon' && e.player === 1 && e.kind === 'ritual');
    const maskGone = s.events.findIndex((e) => e.t === 'banished' && s.cards[e.uid].cardId === 'mask-of-restrict');
    const firstTribute = s.events.findIndex((e) => e.t === 'toGY' && e.asMaterial === 'tribute');
    expectTrue(ritual >= 0, 'the AI Ritual Summoned (GY banish only)');
    expectTrue(maskGone > ritual, 'Black Luster Soldier banished Mask of Restrict (its top removal target)');
    expectTrue(firstTribute < 0 || firstTribute > maskGone, 'no Tribute cost (Deception) while Mask was face-up');
    expectEq(s.turn, 2, 'the AI ended its turn');
  } },
  { id: 'm1-pt-cylinder', group: G, name: 'Magic Cylinder risk: at 2000 LP the AI does not attack directly with a 3000 monster into your live Set card (it does when that attack wins)', run: () => {
    const board = (myLp: number) => aiTurn({ fillDeck: true, lp: myLp, spells: [{ id: 'magic-cylinder', faceUp: false }] },
      { lp: 2000, hand: ['ash-blossom-and-joyous-spring'], field: [{ id: 'black-luster-soldier-soldier-of-light-and-darkness', special: true, summonKind: 'ritual' }] });
    const safe = drive(board(8000), createLadrAI(), (x) => x.turn >= 4);
    expectEq(attacks(safe).length, 0, 'no attack into a lethal Magic Cylinder');
    expectEq(safe.players[1].lp, 2000);
    const lethal = drive(board(2500), createLadrAI(), (x) => x.turn >= 4 || attacks(x).length > 0);
    expectEq(attacks(lethal).length, 1, 'the game-winning attack is declared');
  } },
  { id: 'm1-pt-bait', group: G, name: 'Attacks into live Set cards: the least valuable monster attacks first (it baits Storming Mirror Force / Magic Cylinder)', run: () => {
    const s = drive(aiTurn({ fillDeck: true, spells: [{ id: 'storming-mirror-force', faceUp: false }] },
      { hand: ['ash-blossom-and-joyous-spring'], field: [{ id: 'black-luster-soldier-soldier-of-light-and-darkness', special: true, summonKind: 'ritual' }, { id: 'skull-archfiend-of-chaos' }] }), createLadrAI(), (x) => x.turn >= 4 || attacks(x).length > 0);
    const a = attacks(s)[0];
    expectTrue(!!a, 'an attack was declared');
    expectEq(s.cards[a.attacker].cardId, 'skull-archfiend-of-chaos', 'Skull Archfiend attacks first, not Black Luster Soldier');
  } },
  { id: 'm1-pt-ritual-first', group: G, name: 'Into 2+ live Set cards with no Ritual Spell in its GY, the Ritual Summon resolves before Black Chaos extends', run: () => {
    const s = drive(aiTurn({ fillDeck: true, spells: [{ id: 'torrential-tribute', faceUp: false }, { id: 'bottomless-trap-hole', faceUp: false }] },
      { hand: ['light-and-darkness-ritual', 'black-luster-soldier-soldier-of-light-and-darkness', 'griffoh', 'black-chaos', 'magician-of-dark-chaos-black-chaos'] }), createLadrAI(), (x) => x.turn >= 4 || x.phase === 'battle');
    const ritual = s.events.findIndex((e) => e.t === 'summon' && e.player === 1 && e.kind === 'ritual');
    const bc = s.events.findIndex((e) => e.t === 'summon' && e.player === 1 && s.cards[e.uid].cardId === 'black-chaos');
    expectTrue(ritual >= 0, 'the AI Ritual Summoned');
    expectTrue(bc < 0 || ritual < bc, 'the Ritual Summon came before Black Chaos');
  } },
];
