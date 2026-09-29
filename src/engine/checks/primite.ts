/**
 * Primite Traps: at least one regression check per card the deck adds (docs/PRIMITE_PLAN.md §5). The rulings the
 * curriculum teaches are in ./rulings.ts. Player 0 = you (Primite Traps), player 1 = a scripted opponent.
 */
import '../effects';
import { scenario, fieldUid, findUid } from '../scenario';
import { apply, canActivate } from '../commands';
import { getEffect } from '../effects/types';
import { allNormalMonsterNames } from '../effects/helpers';
import { swordsTurnsLeft } from '../effects/generic/spells';
import { cannotBeDestroyed, attackForbidden } from '../continuous';
import { currentAtk, currentDef } from '../state';
import { DEFAULT_DECK, PRIMITE_TRAPS_DECK, COLLECTION, ownedCount, overOwned } from '../../cards/decks';
import { cardSupport } from '../effects/registry';
import { getCard } from '../../cards';
import type { GameState } from '../types';
import type { Check } from './index';
import {
  start, play, playHold, pass, opp, canPlay, fieldNames, gyNames, handNames, stNames, banishedNames, names, expectEq, expectTrue, expectFalse,
  expectContains, expectNotContains, expectMatch,
} from './harness';
import { OPP, faceUpExtra } from './rulings';

const G = 'Primite Traps';
/** End the current turn (both players pass every window) and stop at the start of the next one. */
function nextTurn(s: GameState): GameState {
  let t = apply(s, { type: 'endTurn' });
  for (let i = 0; i < 20 && (t.window || t.endTurnRequested); i++) t = t.window ? apply(t, { type: 'pass' }) : apply(t, { type: 'endTurn' });
  return t;
}

export const primiteChecks: Check[] = [
  { id: 'primite-support', group: `${G}: data`, name: 'Every Primite Traps Main / Extra / Side card is implemented (full, or partial with a note); the list is 40 / 15 / 15 and fully owned', run: () => {
    const all = [...Object.keys(PRIMITE_TRAPS_DECK.main), ...Object.keys(PRIMITE_TRAPS_DECK.extra), ...Object.keys(PRIMITE_TRAPS_DECK.side)];
    for (const id of all) {
      const sup = cardSupport(id);
      expectTrue(sup.level === 'full' || (sup.level === 'partial' && !!sup.notes), `${id}: ${sup.level}${sup.notes ? ` (${sup.notes})` : ''}`);
    }
    const n = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
    expectEq([n(PRIMITE_TRAPS_DECK.main), n(PRIMITE_TRAPS_DECK.extra), n(PRIMITE_TRAPS_DECK.side)], [40, 15, 15], 'deck sizes');
    expectEq(overOwned(PRIMITE_TRAPS_DECK), {}, 'every copy is owned');
    expectTrue(ownedCount('odd-eyes-arc-pendulum-dragon') >= 3, 'owned count');
    for (const id of Object.keys(COLLECTION)) expectTrue(!!getCard(id), `owned card ${id} has data`);
  } },
  // ------------------------------------------------------------------ Primite Lordly Lode
  { id: 'lode-search', group: `${G}: Primite Lordly Lode`, name: 'Lordly Lode: the search on activation is once per turn (a second copy activates without it)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-lordly-lode', 'primite-lordly-lode'] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Primite Lordly Lode: Activate', 'Primite Roar');
    expectContains(handNames(p.s), 'Primite Roar');
    const n = p.s.players[0].hand.length;
    p = play(p, 'Primite Lordly Lode: Activate');
    expectEq(p.s.players[0].hand.length, n - 1, 'no second search');
    expectEq(stNames(p.s), ['Primite Lordly Lode', 'Primite Lordly Lode']);
  } },
  { id: 'lode-declare-any', group: `${G}: Primite Lordly Lode`, name: 'Lordly Lode: the names you can Summon come first, but any Normal Monster name can be declared (then nothing is Summoned, the restriction still applies)', run: () => {
    const other = allNormalMonsterNames().find((n) => !Object.keys(DEFAULT_DECK.main).some((id) => getCard(id).name === n))!;
    expectTrue(!!other, 'a Normal Monster outside the deck');
    let p = start(scenario({ turn: 3, me: { spells: [{ id: 'primite-lordly-lode' }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Primite Lordly Lode: Declare', other);
    expectEq(fieldNames(p.s), [], 'nothing to Summon');
    expectEq(p.s.players[0].flags.noSpecialSummonedFieldEffectsTurn, 3, 'the restriction applies anyway');
  } },
  { id: 'lode-atk', group: `${G}: Primite Lordly Lode`, name: 'Lordly Lode: your Normal Monsters gain 300 ATK per Normal Monster with a different name in your GY (not the opponent\'s)', run: () => {
    const s = scenario({ turn: 3, me: { field: [{ id: 'gil-garth' }], spells: [{ id: 'primite-lordly-lode' }], gy: ['gemini-elf', 'opticlops', 'opticlops', 'eldlich-the-golden-lord'] }, opp: { field: [{ id: 'gemini-elf' }], fillDeck: OPP } });
    expectEq(currentAtk(s, fieldUid(s, 0, 'gil-garth')), 1800 + 600, '2 different Normal Monster names');
    expectEq(currentAtk(s, fieldUid(s, 1, 'gemini-elf')), 1900, 'not your opponent\'s');
  } },
  { id: 'lode-summon-arc', group: `${G}: Primite Lordly Lode`, name: 'Lordly Lode Summons Odd-Eyes Arc Pendulum Dragon from the Deck in Defense Position (Ash Blossom can negate it: Special Summon from the Deck)', run: () => {
    let p = start(scenario({ turn: 3, me: { spells: [{ id: 'primite-lordly-lode' }] }, opp: { hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP } }), opp({ move: 'Ash Blossom' }));
    p = play(p, 'Primite Lordly Lode: Declare', 'Odd-Eyes Arc Pendulum Dragon');
    expectEq(fieldNames(p.s), [], 'negated by Ash Blossom');
    let q = start(scenario({ turn: 3, me: { spells: [{ id: 'primite-lordly-lode' }] }, opp: { fillDeck: OPP } }));
    q = play(q, 'Primite Lordly Lode: Declare', 'Odd-Eyes Arc Pendulum Dragon', /Main Monster Zone 3/);
    const arc = fieldUid(q.s, 0, 'odd-eyes-arc-pendulum-dragon');
    expectEq(q.s.cards[arc].position, 'defense');
  } },
  // ------------------------------------------------------------------ Primite Roar
  { id: 'roar-protect', group: `${G}: Primite Roar`, name: 'Primite Roar (pay 2000): the declared Normal Monsters you control cannot be destroyed by battle until the end of your opponent\'s turn', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-roar'], field: [{ id: 'odd-eyes-arc-pendulum-dragon' }, { id: 'gil-garth' }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Primite Roar:', 'Odd-Eyes Arc Pendulum Dragon');
    expectEq(p.s.players[0].lp, 6000, '2000 LP paid');
    const arc = p.s.cards[fieldUid(p.s, 0, 'odd-eyes-arc-pendulum-dragon')];
    const gil = p.s.cards[fieldUid(p.s, 0, 'gil-garth')];
    expectTrue(cannotBeDestroyed(p.s, arc, 'battle'), 'protected now');
    expectFalse(cannotBeDestroyed(p.s, gil, 'battle'), 'another name is not');
    expectFalse(cannotBeDestroyed(p.s, arc, 'effect'), 'only battle');
    const t = nextTurn(p.s);
    expectEq(t.turn, 4);
    expectTrue(cannotBeDestroyed(t, t.cards[arc.uid], 'battle'), 'still during your opponent\'s turn');
    const u = nextTurn(t);
    expectFalse(cannotBeDestroyed(u, u.cards[arc.uid], 'battle'), 'over after their turn');
  } },
  { id: 'roar-summon', group: `${G}: Primite Roar`, name: 'Primite Roar with no monsters: Special Summon the declared Normal Monster from the Deck in Defense Position', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-roar'] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Primite Roar:', 'Gil Garth', 'Gil Garth', /Main Monster Zone 1/);
    expectEq(fieldNames(p.s), ['Gil Garth']);
    expectEq(p.s.cards[fieldUid(p.s, 0, 'gil-garth')].position, 'defense');
  } },
  { id: 'roar-gy', group: `${G}: Primite Roar`, name: 'Primite Roar in the GY: when your opponent Normal Summons, banish it, target your Normal Monster, banish 1 monster with less ATK', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { gy: ['primite-roar'], field: [{ id: 'dark-magician' }] }, opp: { hand: ['opticlops'], fillDeck: OPP } }), opp({ move: 'Normal Summon Opticlops' }));
    p = play(p, 'Primite Roar: Your opponent Normal Summoned', 'Dark Magician', 'Opticlops');
    expectContains(banishedNames(p.s), 'Primite Roar', 'banished as the cost');
    expectContains(banishedNames(p.s, 1), 'Opticlops');
  } },
  // ------------------------------------------------------------------ Primite Drillbeam
  { id: 'drillbeam-bls', group: `${G}: Primite Drillbeam`, name: 'Drillbeam (free with a Normal Monster) TARGETS: it negates and banishes Black Luster Soldier, which is unaffected by untargeted effects', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam'], field: [{ id: 'gil-garth' }] }, opp: { field: [{ id: 'black-luster-soldier-soldier-of-light-and-darkness', summonKind: 'ritual' }], fillDeck: OPP } }));
    p = play(p, 'Primite Drillbeam:', 'Black Luster Soldier - Soldier of Light and Darkness');
    expectContains(banishedNames(p.s, 1), 'Black Luster Soldier - Soldier of Light and Darkness');
    const q = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'dark-hole'] }, opp: { field: [{ id: 'gil-garth' }], fillDeck: OPP } }));
    expectFalse(canPlay(q, 'Primite Drillbeam:'), 'no Normal Monster to control and none to reveal');
  } },
  // ------------------------------------------------------------------ Eldlich
  { id: 'eldlich-return', group: `${G}: Eldlich`, name: 'Eldlich from the GY: send a Spell/Trap you control, add it to the hand, Special Summon it: 3500/3800 and cannot be destroyed by card effects until the end of your opponent\'s turn', run: () => {
    let p = start(scenario({ turn: 3, me: { gy: ['eldlich-the-golden-lord'], spells: [{ id: 'mystical-space-typhoon', faceUp: false }], hand: ['dark-hole'] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Eldlich the Golden Lord: Send 1 Spell/Trap you control', 'Mystical Space Typhoon', 'Eldlich the Golden Lord', /Main Monster Zone 1/, 'Attack Position');
    const e = fieldUid(p.s, 0, 'eldlich-the-golden-lord');
    expectEq(currentAtk(p.s, e), 3500); expectEq(currentDef(p.s, e), 3800);
    p = play(p, 'Dark Hole:');
    expectEq(fieldNames(p.s), ['Eldlich the Golden Lord'], 'not destroyed by Dark Hole');
    const t = nextTurn(nextTurn(p.s));
    expectEq(t.turn, 5);
    expectEq(currentAtk(t, e), 2500, 'the boost ended with your opponent\'s turn');
  } },
  { id: 'eldlich-hopt', group: `${G}: Eldlich`, name: 'Eldlich: each effect once per turn', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['eldlich-the-golden-lord', 'book-of-moon', 'dark-hole'], spells: [{ id: 'mystical-space-typhoon', faceUp: false }] }, opp: { field: [{ id: 'gil-garth' }, { id: 'opticlops' }], fillDeck: OPP } }));
    p = play(p, 'Eldlich the Golden Lord: Send this card', 'Book of Moon', 'Gil Garth');
    expectContains(gyNames(p.s, 1), 'Gil Garth');
    p = play(p, 'Eldlich the Golden Lord: Send 1 Spell/Trap you control', 'Mystical Space Typhoon', 'Do not Summon');
    expectContains(handNames(p.s), 'Eldlich the Golden Lord');
    expectFalse(canPlay(p, 'Eldlich the Golden Lord: Send this card'), 'its hand effect was already used this turn');
  } },
  // ------------------------------------------------------------------ Paleozoic Olenoides
  { id: 'paleozoic-destroy', group: `${G}: Paleozoic Olenoides`, name: 'Paleozoic Olenoides: destroy 1 Spell/Trap; later, a Trap activation (yours or theirs) Summons it from the GY, once per Chain', run: () => {
    let p = start(scenario({ turn: 3, me: { spells: [{ id: 'paleozoic-olenoides', faceUp: false }] }, opp: { spells: [{ id: 'mind-shuffle', faceUp: true }], fillDeck: OPP } }));
    p = play(p, 'Paleozoic Olenoides (Set)', 'Mind Shuffle');
    expectContains(gyNames(p.s, 1), 'Mind Shuffle');
    expectContains(gyNames(p.s), 'Paleozoic Olenoides');
    let q = start(scenario({ turn: 2, turnPlayer: 1, me: { gy: ['paleozoic-olenoides', 'paleozoic-olenoides'] }, opp: { spells: [{ id: 'mind-shuffle', faceUp: false }], fillDeck: { main: ['black-luster-soldier-soldier-of-light-and-darkness', 'gil-garth'] } } }),
      opp({ move: 'Mind Shuffle (Set): Activate' }));
    expectTrue(canPlay(q, 'Paleozoic Olenoides: A Trap Card was activated'), "their Trap Card activation");
    q = play(q, 'Paleozoic Olenoides: A Trap Card was activated', 'Main Monster Zone 1', /Defense Position/);
    expectEq(fieldNames(q.s), ['Paleozoic Olenoides']);
    expectEq(gyNames(q.s), ['Paleozoic Olenoides'], 'once per Chain: the second copy stayed');
  } },
  // ------------------------------------------------------------------ Magic Cylinder
  { id: 'magic-cylinder', group: `${G}: Traps`, name: 'Magic Cylinder: negate the attack, your opponent takes damage equal to the attacker\'s ATK', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, phase: 'battle', me: { spells: [{ id: 'magic-cylinder', faceUp: false }] }, opp: { field: [{ id: 'dark-magician' }], fillDeck: OPP } }), opp({ move: 'Dark Magician attacks directly' }));
    p = play(p, 'Magic Cylinder (Set)', 'Dark Magician');
    expectEq(p.s.players[0].lp, 8000, 'no damage to you');
    expectEq(p.s.players[1].lp, 8000 - 2500);
    expectEq(fieldNames(p.s, 1), ['Dark Magician'], 'it is not destroyed');
    const q = start(scenario({ turn: 3, phase: 'battle', me: { spells: [{ id: 'magic-cylinder', faceUp: false }], field: [{ id: 'gil-garth' }] }, opp: { fillDeck: OPP } }));
    const q2 = play(q, 'Gil Garth attacks directly');
    expectEq(q2.s.players[1].lp, 8000 - 1800, 'not on your own attack');
  } },
  // ------------------------------------------------------------------ Galaxy Cyclone
  { id: 'galaxy-cyclone', group: `${G}: Spells`, name: 'Galaxy Cyclone destroys a Set Spell/Trap; from the GY (not the turn it was sent), banish it to destroy a face-up Spell/Trap', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['galaxy-cyclone'] }, opp: { spells: [{ id: 'mind-shuffle', faceUp: false }, { id: 'jj-kewl-tune', faceUp: true }], fillDeck: OPP } }));
    p = play(p, 'Galaxy Cyclone:', 'Mind Shuffle');
    expectContains(gyNames(p.s, 1), 'Mind Shuffle');
    expectFalse(canPlay(p, 'Galaxy Cyclone: Your Main Phase'), 'not the turn it was sent to the GY');
    let q = start(scenario({ turn: 3, me: { gy: ['galaxy-cyclone'] }, opp: { spells: [{ id: 'jj-kewl-tune', faceUp: true }], fillDeck: OPP } }));
    q = play(q, 'Galaxy Cyclone: Your Main Phase', 'JJ "Kewl Tune"');
    expectContains(gyNames(q.s, 1), 'JJ "Kewl Tune"');
    expectContains(banishedNames(q.s), 'Galaxy Cyclone');
  } },
  // ------------------------------------------------------------------ Swords of Revealing Light
  { id: 'swords', group: `${G}: Spells`, name: "Swords of Revealing Light: flips their monsters face-up, stays on the field, they cannot attack; destroyed in the End Phase of their 3rd turn", run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['swords-of-revealing-light'] }, opp: { field: [{ id: 'dark-magician', faceUp: false, position: 'defense' }], fillDeck: OPP } }));
    p = play(p, 'Swords of Revealing Light:');
    const dm = fieldUid(p.s, 1, 'dark-magician');
    expectTrue(p.s.cards[dm].faceUp, 'flipped face-up');
    expectContains(stNames(p.s), 'Swords of Revealing Light');
    const sw = fieldUid(p.s, 0, 'swords-of-revealing-light');
    expectEq(swordsTurnsLeft(p.s, sw), 3);
    expectMatch(attackForbidden(p.s, p.s.cards[dm], null), /Swords of Revealing Light/);
    let t = p.s;
    for (let i = 0; i < 4; i++) t = nextTurn(t);
    expectEq(t.turn, 7);
    expectEq(swordsTurnsLeft(t, sw), 1, 'your opponent\'s 3rd turn is next');
    expectContains(stNames(t), 'Swords of Revealing Light');
    t = nextTurn(nextTurn(t));
    expectEq(t.turn, 9);
    expectContains(gyNames(t), 'Swords of Revealing Light', 'destroyed in the End Phase of turn 8');
  } },
  // ------------------------------------------------------------------ The Black Goat Laughs
  { id: 'black-goat', group: `${G}: Traps`, name: 'The Black Goat Laughs: the declared name cannot be Special Summoned this turn except from the GY (Lode fails); only 1 Black Goat effect per turn', run: () => {
    let p = start(scenario({ turn: 3, me: { spells: [{ id: 'the-black-goat-laughs', faceUp: false }, { id: 'primite-lordly-lode' }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'The Black Goat Laughs (Set)', 'Gil Garth');
    p = play(p, 'Primite Lordly Lode: Declare', 'Gil Garth');
    expectEq(fieldNames(p.s), [], 'Gil Garth cannot be Special Summoned from the Deck this turn');
    const goat = findUid(p.s, 0, 'gy', 'the-black-goat-laughs');
    expectMatch(canActivate(p.s, goat, getEffect('black-goat-gy'), 0), /already used/, 'only 1 Black Goat effect per turn');
  } },
  { id: 'black-goat-gy', group: `${G}: Traps`, name: 'The Black Goat Laughs from the GY: monsters on the field with the declared name cannot activate their effects this turn', run: () => {
    let p = start(scenario({ turn: 3, me: { gy: ['the-black-goat-laughs'], field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gil-garth', 'opticlops'] }] }, opp: { field: [{ id: 'gil-garth' }], fillDeck: OPP } }));
    expectTrue(canPlay(p, 'Castel, the Skyblaster Musketeer: Detach 1'), 'before');
    p = play(p, 'The Black Goat Laughs: Banish this card', 'Castel, the Skyblaster Musketeer');
    expectContains(banishedNames(p.s), 'The Black Goat Laughs');
    expectFalse(canPlay(p, 'Castel, the Skyblaster Musketeer: Detach 1'), 'locked for both players');
  } },
  // ------------------------------------------------------------------ Skull Invitation
  { id: 'skull-invitation', group: `${G}: Traps`, name: 'Skull Invitation: 300 damage to the owner per card sent to the GY (Dark Hole: 2 of yours, 1 of theirs)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dark-hole'], spells: [{ id: 'skull-invitation' }], field: [{ id: 'gil-garth' }] }, opp: { field: [{ id: 'opticlops' }], fillDeck: OPP } }));
    p = play(p, 'Dark Hole:');
    p = play(p, 'Skull Invitation: Cards were sent');
    expectEq(p.s.players[0].lp, 8000 - 600);
    expectEq(p.s.players[1].lp, 8000 - 300);
  } },
  // ------------------------------------------------------------------ Odd-Eyes Arc Pendulum Dragon (Pendulum Effect)
  { id: 'arc-pendulum-scale', group: `${G}: Odd-Eyes`, name: 'Odd-Eyes Arc Pendulum Dragon in the Pendulum Zone: an Odd-Eyes card you control is destroyed — Special Summon an Odd-Eyes monster from the Deck', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dark-hole'], scales: { left: 'odd-eyes-arc-pendulum-dragon' }, field: [{ id: 'odd-eyes-arc-pendulum-dragon' }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Dark Hole:');
    p = play(p, 'Odd-Eyes Arc Pendulum Dragon: Pendulum Effect', 'Odd-Eyes Arc Pendulum Dragon', /Main Monster Zone 1/, 'Defense Position');
    expectEq(fieldNames(p.s), ['Odd-Eyes Arc Pendulum Dragon']);
    expectEq(faceUpExtra(p.s), ['Odd-Eyes Arc Pendulum Dragon'], 'the destroyed one is in the Extra Deck');
  } },
  // ------------------------------------------------------------------ Extra Deck
  { id: 'absolute-gy', group: `${G}: Extra Deck`, name: 'Odd-Eyes Absolute Dragon (Xyz Summoned) sent to the GY: Special Summon Odd-Eyes Rebellion Dragon from the Extra Deck', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dark-hole'], field: [{ id: 'odd-eyes-absolute-dragon', materials: ['dark-magician'] }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Dark Hole:');
    p = play(p, 'Odd-Eyes Absolute Dragon: This Xyz Summoned card', 'Odd-Eyes Rebellion Dragon', /Main Monster Zone 1/, 'Attack Position');
    expectEq(fieldNames(p.s), ['Odd-Eyes Rebellion Dragon']);
  } },
  { id: 'rebellion-pzone', group: `${G}: Extra Deck`, name: 'Odd-Eyes Rebellion Dragon destroyed in the Monster Zone: destroy your Pendulum Zone cards and place it there; its Pendulum Effect places a Pendulum Monster from the Deck', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dark-hole'], scales: { left: 'odd-eyes-arc-pendulum-dragon' }, field: [{ id: 'odd-eyes-rebellion-dragon', materials: ['dark-magician'] }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Dark Hole:');
    p = playHold(p, 'Odd-Eyes Rebellion Dragon: Destroyed in the Monster Zone');
    p = pass(p);
    p = { s: apply(p.s, { type: 'pass' }), policy: p.policy };
    expectEq(names(p.s, p.s.players[0].pzone), ['Odd-Eyes Rebellion Dragon'], 'in the Pendulum Zone');
    expectContains(faceUpExtra(p.s), 'Odd-Eyes Arc Pendulum Dragon', 'the old Scale was destroyed (Extra Deck)');
    p = play(p, 'Odd-Eyes Rebellion Dragon: Pendulum Effect', 'Odd-Eyes Arc Pendulum Dragon');
    expectEq(names(p.s, p.s.players[0].pzone).sort(), ['Odd-Eyes Arc Pendulum Dragon', 'Odd-Eyes Rebellion Dragon']);
  } },
  { id: 'castel', group: `${G}: Extra Deck`, name: 'Castel: detach 1 to flip a monster face-down, or detach 2 to shuffle a card into the Deck (only 1 per turn)', run: () => {
    let p = start(scenario({ turn: 3, me: { field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gil-garth', 'opticlops', 'gemini-elf'] }] }, opp: { field: [{ id: 'accesscode-talker', emz: 0 }, { id: 'dark-magician' }], fillDeck: OPP } }));
    p = play(p, 'Castel, the Skyblaster Musketeer: Detach 2', ['Gil Garth', 'Opticlops'], 'Accesscode Talker');
    expectFalse(p.s.cards[findUid(p.s, 1, 'extra', 'accesscode-talker')].faceUp, 'back in the Extra Deck');
    expectFalse(canPlay(p, 'Castel, the Skyblaster Musketeer: Detach 1'), 'only 1 Castel effect per turn');
    let q = start(scenario({ turn: 3, me: { field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gil-garth'] }] }, opp: { field: [{ id: 'dark-magician' }], fillDeck: OPP } }));
    q = play(q, 'Castel, the Skyblaster Musketeer: Detach 1', 'Dark Magician');
    expectFalse(q.s.cards[fieldUid(q.s, 1, 'dark-magician')].faceUp, 'face-down');
  } },
  { id: 'emeral', group: `${G}: Extra Deck`, name: 'Daigusto Emeral: detach 1 to revive a non-Effect Monster, or shuffle 3 monsters from the GY and draw 1', run: () => {
    let p = start(scenario({ turn: 3, me: { gy: ['gil-garth', 'eldlich-the-golden-lord'], field: [{ id: 'daigusto-emeral', materials: ['opticlops'] }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Daigusto Emeral:', 'Target 1 non-Effect Monster in your GY; Special Summon it', 'Gil Garth', /Main Monster Zone 2/, 'Attack Position');
    expectContains(fieldNames(p.s), 'Gil Garth');
    let q = start(scenario({ turn: 3, me: { gy: ['gil-garth', 'eldlich-the-golden-lord', 'opticlops'], field: [{ id: 'daigusto-emeral', materials: ['la-jinn-the-mystical-genie-of-the-lamp'] }] }, opp: { fillDeck: OPP } }));
    const n = q.s.players[0].hand.length;
    q = play(q, 'Daigusto Emeral:', /shuffle them into the Deck/, ['Gil Garth', 'Eldlich the Golden Lord', 'Opticlops']);
    expectEq(q.s.players[0].hand.length, n + 1, 'drew 1');
    expectEq(gyNames(q.s), ['La Jinn the Mystical Genie of the Lamp'], 'only the detached material is left');
  } },
  { id: 'raiders-arc-rebellion', group: `${G}: Extra Deck`, name: "Raider's Knight ranks up into Arc Rebellion Xyz Dragon (an Xyz Summon): Arc cannot be destroyed by card effects, so Raider's End Phase destruction fails", run: () => {
    let p = start(scenario({ turn: 3, me: { field: [{ id: 'raiders-knight', materials: ['gil-garth', 'la-jinn-the-mystical-genie-of-the-lamp'] }] }, opp: { field: [{ id: 'opticlops' }], fillDeck: OPP } }));
    p = play(p, "Raider's Knight: Detach 1", 'Gil Garth', 'Arc Rebellion Xyz Dragon');
    const arc = fieldUid(p.s, 0, 'arc-rebellion-xyz-dragon');
    expectEq(p.s.cards[arc].summonKind, 'xyz', 'treated as an Xyz Summon');
    expectEq(names(p.s, p.s.cards[arc].materials).sort(), ['La Jinn the Mystical Genie of the Lamp', "Raider's Knight"], "Raider's Knight and its material are Arc's materials");
    const t = nextTurn(nextTurn(p.s));
    expectEq(t.turn, 5);
    expectContains(fieldNames(t), 'Arc Rebellion Xyz Dragon', "survived its opponent's End Phase");
  } },
  { id: 'arc-rebellion-effect', group: `${G}: Extra Deck`, name: 'Arc Rebellion Xyz Dragon: detach 1, gain the other monsters\' original ATK; with a DARK Xyz material, negate every other face-up monster; only it can attack', run: () => {
    let p = start(scenario({ turn: 3, me: { field: [{ id: 'arc-rebellion-xyz-dragon', materials: ['raiders-knight', 'la-jinn-the-mystical-genie-of-the-lamp'] }, { id: 'gil-garth' }] }, opp: { field: [{ id: 'kewl-tune-mix' }, { id: 'dark-magician' }], fillDeck: OPP } }));
    p = play(p, 'Arc Rebellion Xyz Dragon: Detach 1', 'La Jinn the Mystical Genie of the Lamp');
    const arc = fieldUid(p.s, 0, 'arc-rebellion-xyz-dragon');
    const mixAtk = getCard('kewl-tune-mix').atk ?? 0;
    expectEq(currentAtk(p.s, arc), 3000 + 1800 + mixAtk + 2500);
    expectEq(p.s.cards[fieldUid(p.s, 1, 'kewl-tune-mix')].negated, 'field', 'negated');
    expectMatch(attackForbidden(p.s, p.s.cards[fieldUid(p.s, 0, 'gil-garth')], null), /Arc Rebellion/);
    expectEq(attackForbidden(p.s, p.s.cards[arc], null), null, 'Arc itself can attack');
  } },
  { id: 'aa-zeus', group: `${G}: Extra Deck`, name: 'Divine Arsenal AA-ZEUS: Xyz Summoned on an Xyz Monster that battled this turn (materials transferred); detach 2 to send every other card on the field to the GY', run: () => {
    let p = start(scenario({ turn: 3, phase: 'battle', me: { field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gil-garth', 'opticlops'] }], spells: [{ id: 'mystical-space-typhoon', faceUp: false }] }, opp: { field: [{ id: 'kewl-tune-cue' }, { id: 'opticlops', position: 'defense' }], spells: [{ id: 'mind-shuffle', faceUp: false }], fillDeck: OPP } }));
    expectFalse(canPlay(p, 'Divine Arsenal AA-ZEUS'), 'no Xyz Monster battled yet');
    p = play(p, 'Castel, the Skyblaster Musketeer attacks Kewl Tune Cue');
    p = play(p, 'Go to Main Phase 2');
    p = play(p, /: Divine Arsenal AA-ZEUS - Sky Thunder$/);
    const z = fieldUid(p.s, 0, 'divine-arsenal-aa-zeus-sky-thunder');
    expectEq(names(p.s, p.s.cards[z].materials).sort(), ['Castel, the Skyblaster Musketeer', 'Gil Garth', 'Opticlops']);
    p = play(p, 'Divine Arsenal AA-ZEUS - Sky Thunder: (Quick Effect) Detach 2', ['Gil Garth', 'Opticlops']);
    expectEq(fieldNames(p.s, 1), []);
    expectEq(stNames(p.s, 1), []);
    expectEq(stNames(p.s), [], 'your cards too');
    expectEq(fieldNames(p.s), ['Divine Arsenal AA-ZEUS - Sky Thunder']);
  } },
  { id: 'a-bao-a-qu', group: `${G}: Extra Deck`, name: 'A Bao A Qu: Link-4 with a Fiend (Gil Garth); discard 1 to destroy 1 card on the field', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dark-hole'], field: [{ id: 'ip-masquerena', emz: 0 }, { id: 'gil-garth', zone: 1 }, { id: 'opticlops', zone: 3 }] }, opp: { field: [{ id: 'dark-magician' }], fillDeck: OPP } }));
    p = play(p, /Link Summon A Bao A Qu, the Lightless Shadow \(Gil Garth \+ Opticlops \+ I:P Masquerena\)/);
    expectContains(fieldNames(p.s), 'A Bao A Qu, the Lightless Shadow');
    p = play(p, 'A Bao A Qu, the Lightless Shadow: Main Phase', 'Dark Hole', 'Destroy 1 card on the field', 'Dark Magician');
    expectContains(gyNames(p.s, 1), 'Dark Magician');
  } },
  // ------------------------------------------------------------------ Staples (verified against the official text)
  { id: 'mulcharmy-two', group: `${G}: Staples`, name: 'Mulcharmy: "you can only activate 1 other Mulcharmy monster effect" — 2 per turn at most', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['mulcharmy-fuwalos', 'mulcharmy-purulia', 'mulcharmy-meowls'] }, opp: { hand: ['opticlops'], fillDeck: OPP } }), opp({ move: 'Normal Summon Opticlops' }));
    p = play(p, 'Mulcharmy Fuwalos:');
    expectEq(p.s.players[0].flags.turnMem.mulcharmyCount, 1);
    const s = p.s;
    s.window = { kind: 'quick', player: 0, passes: 0 };
    expectEq(canActivate(s, findUid(s, 0, 'hand', 'mulcharmy-purulia'), getEffect('purulia'), 0), null, 'a second one is fine');
    s.players[0].flags.turnMem.mulcharmyCount = 2;
    expectMatch(canActivate(s, findUid(s, 0, 'hand', 'mulcharmy-meowls'), getEffect('meowls'), 0), /conditions/, 'not a third');
  } },
];
void expectNotContains;
