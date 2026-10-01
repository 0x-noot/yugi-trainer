/**
 * M1 — Light and Darkness Ritual: the AI plays each main line to its end board against a passive Odion, and Odion
 * interrupts the choke points (Dominus Purge, Dominus Impulse, Solemn Warning, Verdict of Anubis, Ash Blossom,
 * Primite Drillbeam) with the outcome the rules give. Player 0 = you (Odion), player 1 = the M1 AI.
 */
import '../../effects';
import { scenario, fieldUid, type SideSpec, type ScenarioSpec } from '../../scenario';
import { canActivate } from '../../commands';
import { summonForbidden } from '../../continuous';
import { getEffect, effectsOf } from '../../effects/types';
import { policyFromAI } from '../../driver';
import { createGame } from '../../state';
import { runAI, baselineAI } from '../../ai';
import { metaDeck, ODION_DECK, expandDeck, deckSize } from '../../../cards/decks';
import { createLadrAI, sidePlan, lines } from '../../../opponents/m1_ladr';
import { opponentFor } from '../../opponents';
import { M1_EFFECTS as E } from '../../effects/opp/m1_ladr';
import type { GameState } from '../../types';
import type { Check } from '../index';
import {
  start, play, playHold, pass, opp, canPlay, fieldNames, stNames, gyNames, handNames, banishedNames, expectEq, expectTrue, expectFalse, expectContains, expectNotContains,
  CheckError, type Player,
} from '../harness';

const G = 'M1: Light and Darkness Ritual';
const M1 = metaDeck('M1').deck;
const MODC = 'Magician of Dark Chaos - Black Chaos';
const BLS = 'Black Luster Soldier - Soldier of Light and Darkness';
const LADR = 'Light and Darkness Ritual';
const HANDTRAPS = ['ash-blossom-and-joyous-spring', 'droll-and-lock-bird', 'mulcharmy-fuwalos', 'mulcharmy-purulia'];

const ai = () => policyFromAI(createLadrAI());
/** The AI (player 1) goes first with `hand`; you (player 0) have `me`. */
function aiFirst(hand: string[], me: SideSpec = { hand: [] }, extra: Partial<ScenarioSpec> = {}): GameState {
  return scenario({ turn: 1, turnPlayer: 1, me, opp: { hand, fillDeck: M1 }, ...extra });
}
const topEffect = (s: GameState) => s.chain[s.chain.length - 1]?.effectId;
/** Pass your priority until `stop` holds (or the AI's turn is over). */
function passUntil(p: Player, stop: (s: GameState) => boolean, max = 60): Player {
  for (let i = 0; i < max; i++) {
    if (stop(p.s)) return p;
    if (!p.s.window || p.s.window.player !== 0) return p;
    p = pass(p);
  }
  throw new CheckError('passUntil: too many windows');
}
const onMyTurnAgain = (s: GameState) => s.turnPlayer === 0 && s.turn === 2 && !s.window;

export const checks: Check[] = [
  // ------------------------------------------------------------------ Lines vs a passive Odion
  { id: 'm1-line-a-griffoh', group: `${G}: lines`, name: 'Line A (Griffoh): Mind Shuffle → Skull → Light and Darkness Ritual → Magician of Dark Chaos + Mind Shuffle', run: () => {
    const p = start(aiFirst(['griffoh', ...HANDTRAPS]), ai());
    expectTrue(onMyTurnAgain(p.s), 'the AI ended its turn');
    expectEq(fieldNames(p.s, 1), [MODC], 'end board monsters');
    expectEq(stNames(p.s, 1), ['Mind Shuffle'], 'Mind Shuffle face-up');
    expectTrue(p.s.cards[fieldUid(p.s, 1, 'mind-shuffle')].faceUp, 'Mind Shuffle is face-up');
    expectContains(gyNames(p.s, 1), LADR, 'Light and Darkness Ritual stays in the GY');
    expectContains(gyNames(p.s, 1), 'Skull Archfiend of Chaos');
    for (const h of ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird']) expectContains(handNames(p.s, 1), h, 'hand traps held');
  } },
  { id: 'm1-line-a-ragged', group: `${G}: lines`, name: 'Line A (Ragged Records → Griffoh): same end board; Magician of Dark Chaos adds Ragged Records back', run: () => {
    const p = start(aiFirst(['ragged-records-of-rites', ...HANDTRAPS]), ai());
    expectEq(fieldNames(p.s, 1), [MODC]);
    expectEq(stNames(p.s, 1), ['Mind Shuffle']);
    expectContains(handNames(p.s, 1), 'Ragged Records of Rites', 'MoDC re-added Ragged Records');
  } },
  { id: 'm1-line-a-black-chaos', group: `${G}: lines`, name: 'Line A (Black Chaos discard): Mind Shuffle placed face-up; the Ritual banishes Black Chaos from the GY as the Level 8 Tribute', run: () => {
    const p = start(aiFirst(['black-chaos', ...HANDTRAPS]), ai());
    expectEq(fieldNames(p.s, 1), [MODC]);
    expectEq(stNames(p.s, 1), ['Mind Shuffle']);
    expectContains(banishedNames(p.s, 1), 'Black Chaos', 'banished as the Tribute');
    expectFalse(p.s.events.some((e) => e.t === 'activate' && e.effectId === E.msActivate), 'Mind Shuffle was placed, never activated');
  } },
  { id: 'm1-line-b', group: `${G}: lines`, name: 'Line B (Griffoh + WANTED): Magician of Dark Chaos + Azamina Ilia Silvia, Mind Shuffle, Deception Set in the End Phase', run: () => {
    const p = start(aiFirst(['griffoh', 'wanted-seeker-of-sinful-spoils', 'mulcharmy-fuwalos', 'ash-blossom-and-joyous-spring', 'droll-and-lock-bird']), ai());
    expectEq(fieldNames(p.s, 1).sort(), ['Azamina Ilia Silvia', MODC].sort(), 'end board monsters');
    expectContains(stNames(p.s, 1), 'Mind Shuffle');
    const dec = fieldUid(p.s, 1, 'deception-of-the-sinful-spoils');
    expectFalse(p.s.cards[dec].faceUp, 'Deception Set itself in the End Phase');
    expectTrue(p.s.cards[fieldUid(p.s, 1, 'azamina-ilia-silvia')].fusionSummoned, 'treated as a Fusion Summon');
  } },
  { id: 'm1-line-c', group: `${G}: lines`, name: 'Line C (Ragged + Griffoh + Black Chaos): Magician of Dark Chaos + Black Chaos (shuffling Black Luster Soldier) + Mind Shuffle', run: () => {
    const p = start(aiFirst(['ragged-records-of-rites', 'griffoh', 'black-chaos', 'ash-blossom-and-joyous-spring', 'droll-and-lock-bird']), ai());
    expectEq(fieldNames(p.s, 1).sort(), ['Black Chaos', MODC].sort(), 'end board monsters');
    expectEq(stNames(p.s, 1), ['Mind Shuffle']);
    expectNotContains(handNames(p.s, 1), BLS, 'BLS was shuffled into the Deck');
    expectContains(gyNames(p.s, 1), LADR, 'a Ritual Spell in the GY: Black Chaos is unaffected');
    const bc = fieldUid(p.s, 1, 'black-chaos');
    expectEq(p.s.cards[bc].procedure, E.bcProc, 'Summoned by its own procedure');
  } },
  { id: 'm1-going-second', group: `${G}: lines`, name: 'Going second: Black Chaos banishes 2 face-down cards, Black Luster Soldier banishes the 3rd, then it attacks', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { hand: [], field: [{ id: 'the-man-with-the-mark' }, { id: 'apophis-the-serpent', asTrapMonster: true, position: 'defense' }], spells: [{ id: 'treasures-of-the-kings' }, { id: 'pot-of-extravagance', faceUp: false }, { id: 'pot-of-extravagance', faceUp: false }, { id: 'terraforming', faceUp: false }] },
      opp: { hand: ['griffoh', 'black-chaos', 'ragged-records-of-rites', 'ash-blossom-and-joyous-spring', 'mulcharmy-fuwalos'], fillDeck: M1 } });
    const p = start(s, ai());
    expectTrue(p.s.turnPlayer === 0, 'turn passed back');
    expectContains(fieldNames(p.s, 1), 'Black Chaos');
    expectContains(fieldNames(p.s, 1), BLS);
    const facedown = banishedNames(p.s, 0).filter((n) => n === 'Pot of Extravagance' || n === 'Terraforming');
    expectEq(facedown.length, 3, 'the three Set cards are banished');
    expectTrue(p.s.players[0].lp < 8000, 'it attacked');
  } },

  // ------------------------------------------------------------------ Odion interrupts
  { id: 'm1-purge-ragged', group: `${G}: interrupts`, name: 'Dominus Purge negates Ragged Records of Rites; the AI branches into Griffoh and still reaches Line A', run: () => {
    let p = start(aiFirst(['ragged-records-of-rites', 'griffoh', 'ash-blossom-and-joyous-spring', 'mulcharmy-fuwalos', 'mulcharmy-purulia'], { hand: [], spells: [{ id: 'dominus-purge', faceUp: false }] }), ai());
    expectEq(topEffect(p.s), E.raggedSearch, 'first chance to respond: Ragged Records');
    p = play(p, 'Dominus Purge (Set)');
    p = passUntil(p, onMyTurnAgain);
    expectTrue(p.s.events.some((e) => e.t === 'resolve' && e.effectId === E.raggedSearch && e.negated), 'Ragged Records was negated');
    expectContains(gyNames(p.s, 0), 'Dominus Purge');
    expectEq(fieldNames(p.s, 1), [MODC], 'Line A via Griffoh');
    expectEq(stNames(p.s, 1), ['Mind Shuffle']);
  } },
  { id: 'm1-purge-mind-shuffle', group: `${G}: interrupts`, name: 'Dominus Purge on Mind Shuffle\'s search (Trap in your GY): negated and Mind Shuffle destroyed; no second search, no Ritual', run: () => {
    let p = start(aiFirst(['griffoh', ...HANDTRAPS], { hand: [], spells: [{ id: 'dominus-purge', faceUp: false }], gy: ['solemn-warning'] }), ai());
    expectEq(topEffect(p.s), E.msSearch, 'Griffoh\'s Set was not answerable: the first window is the search');
    p = play(p, 'Dominus Purge (Set)');
    p = passUntil(p, onMyTurnAgain);
    expectContains(gyNames(p.s, 1), 'Mind Shuffle', 'destroyed (Trap in your GY)');
    expectEq(fieldNames(p.s, 1), [], 'no Ritual Monster');
    expectNotContains(handNames(p.s, 1), 'Skull Archfiend of Chaos');
  } },
  { id: 'm1-purge-modc-protects', group: `${G}: interrupts`, name: 'Dominus Purge on Mind Shuffle\'s search while Magician of Dark Chaos is up: the search is negated but Mind Shuffle cannot be destroyed', run: () => {
    let p = start(scenario({ turn: 3, turnPlayer: 1, me: { hand: [], spells: [{ id: 'dominus-purge', faceUp: false }], gy: ['solemn-warning'] },
      opp: { hand: ['ash-blossom-and-joyous-spring', 'droll-and-lock-bird'], field: [{ id: 'magician-of-dark-chaos-black-chaos', summonKind: 'ritual', special: true }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    expectEq(topEffect(p.s), E.msSearch);
    p = play(p, 'Dominus Purge (Set)');
    expectContains(stNames(p.s, 1), 'Mind Shuffle', 'protected from destruction by your card effects');
    expectContains(gyNames(p.s, 0), 'Dominus Purge');
  } },
  { id: 'm1-impulse-ritual', group: `${G}: interrupts`, name: 'Dominus Impulse negates Light and Darkness Ritual (it Special Summons) and destroys it: nothing is Tributed, no boss', run: () => {
    let p = start(aiFirst(['griffoh', ...HANDTRAPS], { hand: [], spells: [{ id: 'dominus-impulse', faceUp: false }], gy: ['solemn-warning'] }), ai());
    expectEq(topEffect(p.s), E.ladrRitual, 'the first Special Summon effect is the Ritual Spell');
    p = play(p, 'Dominus Impulse (Set)');
    p = passUntil(p, onMyTurnAgain);
    expectEq(fieldNames(p.s, 1), [], 'no Ritual Summon');
    expectContains(gyNames(p.s, 1), LADR);
    expectTrue(handNames(p.s, 1).some((n) => n === MODC || n === BLS), 'the Ritual Monster stays in hand');
    expectContains(handNames(p.s, 1), 'Griffoh', 'the Tribute was never paid (it is part of the effect)');
    expectEq(stNames(p.s, 1), ['Mind Shuffle']);
  } },
  { id: 'm1-warning-black-chaos', group: `${G}: interrupts`, name: 'Solemn Warning negates Black Chaos\'s own-procedure Summon (the shuffled Black Luster Soldier stays in the Deck)', run: () => {
    let p = start(aiFirst(['ragged-records-of-rites', 'griffoh', 'black-chaos', 'ash-blossom-and-joyous-spring', 'droll-and-lock-bird'], { hand: [], spells: [{ id: 'solemn-warning', faceUp: false }] }), ai());
    p = passUntil(p, (s) => s.window?.kind === 'summon' && !!s.summoning && s.cards[s.summoning.uids[0]].cardId === 'black-chaos');
    expectEq(p.s.window?.kind, 'summon', 'Black Chaos would be Summoned');
    p = play(p, 'Solemn Warning (Set)');
    p = passUntil(p, onMyTurnAgain);
    expectEq(p.s.players[0].lp, 6000, 'paid 2000 LP');
    expectTrue(p.s.events.some((e) => e.t === 'summonNegated' && p.s.cards[e.uid].cardId === 'black-chaos'), 'the Summon was negated');
    expectTrue([...gyNames(p.s, 1), ...banishedNames(p.s, 1)].includes('Black Chaos'), 'destroyed (the AI may then banish it from the GY as its Level 8 Ritual Tribute)');
    expectNotContains(fieldNames(p.s, 1), 'Black Chaos');
    const boss = fieldNames(p.s, 1);
    expectTrue(boss.length === 1 && (boss[0] === MODC || boss[0] === BLS), 'the Ritual line itself resolved');
    const shuffled = boss[0] === MODC ? 'black-luster-soldier-soldier-of-light-and-darkness' : 'magician-of-dark-chaos-black-chaos';
    expectTrue(p.s.players[1].deck.some((u) => p.s.cards[u].cardId === shuffled), 'the cost (the other Ritual Monster shuffled into the Deck) stays paid');
  } },
  { id: 'm1-verdict-ritual', group: `${G}: interrupts`, name: 'Verdict of Anubis (Temple + 3 other Spells/Traps) negates and destroys Light and Darkness Ritual', run: () => {
    const me: SideSpec = { hand: [], spells: [{ id: 'treasures-of-the-kings' }, { id: 'verdict-of-anubis', faceUp: false }, { id: 'pot-of-extravagance', faceUp: false }, { id: 'pot-of-extravagance', faceUp: false }, { id: 'terraforming', faceUp: false }] };
    let p = start(aiFirst(['griffoh', ...HANDTRAPS], me), ai());
    p = passUntil(p, (s) => topEffect(s) === E.ladrRitual);
    expectEq(topEffect(p.s), E.ladrRitual);
    p = play(p, 'Verdict of Anubis (Set)');
    p = passUntil(p, onMyTurnAgain);
    expectEq(fieldNames(p.s, 1), [], 'no Ritual Summon');
    expectContains(gyNames(p.s, 1), LADR, 'destroyed');
    expectContains(gyNames(p.s, 0), 'Verdict of Anubis');
  } },
  { id: 'm1-verdict-wipe-black-chaos', group: `${G}: interrupts`, name: 'Verdict of Anubis wipe: Black Chaos survives (Light and Darkness Ritual is already in the GY when the wipe happens), Diabellstar is destroyed, burn 1250', run: () => {
    let p = start(scenario({ turn: 3, turnPlayer: 1, me: { hand: [], spells: [{ id: 'treasures-of-the-kings' }, { id: 'verdict-of-anubis', faceUp: false }, { id: 'pot-of-extravagance', faceUp: false }, { id: 'pot-of-extravagance', faceUp: false }, { id: 'terraforming', faceUp: false }] },
      opp: { hand: ['light-and-darkness-ritual', 'magician-of-dark-chaos-black-chaos', 'griffoh'], field: [{ id: 'black-chaos', special: true }, { id: 'diabellstar-the-black-witch', special: true }], fillDeck: M1 } }), opp({ move: 'Light and Darkness Ritual: Ritual Summon' }));
    p = play(p, 'Verdict of Anubis (Set)', /Yes/);
    expectEq(fieldNames(p.s, 1), ['Black Chaos'], 'Black Chaos is unaffected by the wipe');
    expectContains(gyNames(p.s, 1), 'Diabellstar the Black Witch');
    expectEq(p.s.players[1].lp, 8000 - 1250, 'half of the destroyed monster\'s original ATK');
  } },
  { id: 'm1-verdict-modc', group: `${G}: interrupts`, name: 'Verdict of Anubis vs Light and Darkness Ritual while Magician of Dark Chaos is up: negated, NOT destroyed, so no wipe (judge call in RULES_SCOPE)', run: () => {
    let p = start(scenario({ turn: 3, turnPlayer: 1, me: { hand: [], spells: [{ id: 'treasures-of-the-kings' }, { id: 'verdict-of-anubis', faceUp: false }, { id: 'pot-of-extravagance', faceUp: false }, { id: 'pot-of-extravagance', faceUp: false }, { id: 'terraforming', faceUp: false }] },
      opp: { hand: ['light-and-darkness-ritual', 'black-luster-soldier-soldier-of-light-and-darkness', 'griffoh'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }, { id: 'diabellstar-the-black-witch', special: true }], fillDeck: M1 } }), opp({ move: 'Light and Darkness Ritual: Ritual Summon' }));
    p = play(p, 'Verdict of Anubis (Set)');
    expectContains(fieldNames(p.s, 1), 'Diabellstar the Black Witch', 'no wipe');
    expectEq(p.s.players[1].lp, 8000);
    expectNotContains(fieldNames(p.s, 1), BLS, 'the Ritual Summon was negated');
  } },
  { id: 'm1-ash-skull', group: `${G}: interrupts`, name: 'Ash Blossom on Skull Archfiend\'s add: Light and Darkness Ritual was sent as the COST and stays in the GY; no Ritual Monster', run: () => {
    let p = start(aiFirst(['griffoh', ...HANDTRAPS], { hand: ['ash-blossom-and-joyous-spring'] }), ai());
    p = passUntil(p, (s) => topEffect(s) === E.skullSearch);
    p = play(p, 'Ash Blossom');
    p = passUntil(p, onMyTurnAgain);
    expectContains(gyNames(p.s, 1), LADR, 'cost paid');
    expectEq(fieldNames(p.s, 1), [], 'no boss');
    expectNotContains(handNames(p.s, 1), MODC);
  } },
  { id: 'm1-griffoh-not-search', group: `${G}: interrupts`, name: 'Griffoh Sets Mind Shuffle: not a search, so neither Ash Blossom nor Dominus Purge can respond', run: () => {
    const p = start(aiFirst(['griffoh', ...HANDTRAPS], { hand: ['ash-blossom-and-joyous-spring'], spells: [{ id: 'dominus-purge', faceUp: false }] }), ai());
    expectEq(topEffect(p.s), E.msSearch, 'you are first asked on the Mind Shuffle search');
    expectTrue(p.s.events.some((e) => e.t === 'resolve' && e.effectId === E.griffoh && !e.negated), 'Griffoh resolved');
    expectTrue(canPlay(p, 'Dominus Purge (Set)') && canPlay(p, 'Ash Blossom'), 'both answer the search');
  } },

  // ------------------------------------------------------------------ Card rules
  { id: 'm1-drillbeam-bls', group: `${G}: card rules`, name: 'Primite Drillbeam TARGETS, so it banishes Black Luster Soldier (unaffected only by non-targeting effects)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'gemini-elf'] }, opp: { field: [{ id: 'black-luster-soldier-soldier-of-light-and-darkness', special: true, summonKind: 'ritual' }], fillDeck: M1 } }));
    p = play(p, 'Primite Drillbeam', 'Gemini Elf', BLS);
    expectContains(banishedNames(p.s, 1), BLS);
  } },
  { id: 'm1-drillbeam-black-chaos', group: `${G}: card rules`, name: 'Black Chaos with a Ritual Spell in its GY is unaffected even by a targeting Drillbeam; without one it is banished', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'gemini-elf'] }, opp: { field: [{ id: 'black-chaos', special: true }], gy: ['light-and-darkness-ritual'], fillDeck: M1 } }));
    p = play(p, 'Primite Drillbeam', 'Gemini Elf', 'Black Chaos');
    expectEq(fieldNames(p.s, 1), ['Black Chaos'], 'unaffected');
    let q = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'gemini-elf'] }, opp: { field: [{ id: 'black-chaos', special: true }], fillDeck: M1 } }));
    q = play(q, 'Primite Drillbeam', 'Gemini Elf', 'Black Chaos');
    expectContains(banishedNames(q.s, 1), 'Black Chaos');
  } },
  { id: 'm1-swap-dodges-drillbeam', group: `${G}: card rules`, name: 'Mind Shuffle swap: the AI returns the targeted Magician of Dark Chaos, Summons Black Luster Soldier, Drillbeam fizzles and BLS banishes your Set card', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'gemini-elf'], spells: [{ id: 'solemn-warning', faceUp: false }] },
      opp: { hand: ['black-luster-soldier-soldier-of-light-and-darkness'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    p = play(p, 'Primite Drillbeam', 'Gemini Elf', MODC);
    p = passUntil(p, (s) => !s.chain.length && !s.triggers.length && s.window?.kind !== 'trigger');
    expectContains(handNames(p.s, 1), MODC, 'returned as the cost');
    expectEq(fieldNames(p.s, 1), [BLS]);
    expectContains(banishedNames(p.s, 0), 'Solemn Warning', 'BLS banished your Set card');
    expectContains(gyNames(p.s, 0), 'Primite Drillbeam');
  } },
  { id: 'm1-impulse-swap', group: `${G}: card rules`, name: 'Dominus Impulse answers the Mind Shuffle swap (it Special Summons); with MoDC returned as the cost, Mind Shuffle is destroyed', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'gemini-elf'], spells: [{ id: 'dominus-impulse', faceUp: false }], gy: ['solemn-warning'] },
      opp: { hand: ['black-luster-soldier-soldier-of-light-and-darkness'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    p = playHold(p, 'Primite Drillbeam', 'Gemini Elf', MODC);
    p = passUntil(p, (s) => topEffect(s) === E.msSwap);
    expectEq(topEffect(p.s), E.msSwap, 'the AI swapped in response');
    p = play(p, 'Dominus Impulse (Set)');
    expectEq(fieldNames(p.s, 1), [], 'no BLS');
    expectContains(handNames(p.s, 1), MODC, 'the cost stays paid');
    expectContains(gyNames(p.s, 1), 'Mind Shuffle', 'destroyed: Magician of Dark Chaos was no longer on the field to protect it');
  } },
  { id: 'm1-black-chaos-procedure', group: `${G}: card rules`, name: 'Black Chaos: own procedure once per turn, cannot be Special Summoned by other effects', run: () => {
    const s = scenario({ turn: 3, turnPlayer: 1, me: { hand: [] }, opp: { hand: ['black-chaos', 'black-chaos', 'magician-of-dark-chaos-black-chaos'], gy: ['black-luster-soldier-soldier-of-light-and-darkness'], fillDeck: M1 } });
    let p = start(s, opp({ move: /shuffling 1 Spellcaster or Warrior Ritual Monster.*: Black Chaos/, answers: [MODC] }));
    expectEq(fieldNames(p.s, 1), ['Black Chaos']);
    expectTrue(!!summonForbidden(p.s, 1, 'black-chaos', 'special', true), 'Special Summon by an effect is forbidden');
  } },
  { id: 'm1-hand-traps', group: `${G}: AI heuristics`, name: 'On your turn the AI uses Mulcharmy Purulia at the first window and Ash Blossom on The Man with the Mark\'s Deck effect', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: ['the-man-with-the-mark'] }, opp: { hand: ['mulcharmy-purulia', 'ash-blossom-and-joyous-spring', 'griffoh'], fillDeck: M1 } }), ai());
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring', 'Ash on the Deck effect');
    expectContains(gyNames(p.s, 1), 'Mulcharmy Purulia', 'Purulia used while controlling no cards');
    expectEq(handNames(p.s).filter((n) => n === 'Verdict of Anubis' || n === 'Temple of the Kings').length, 0, 'the take was negated');
  } },
  { id: 'm1-ai-impulse', group: `${G}: AI heuristics`, name: 'On your turn the AI\'s Set Dominus Impulse negates Apophis the Serpent (it Special Summons) and destroys it (Trap in its GY)', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: [], spells: [{ id: 'apophis-the-serpent', faceUp: false }] },
      opp: { hand: ['droll-and-lock-bird'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'dominus-impulse', faceUp: false }], gy: ['mind-shuffle'], fillDeck: M1 } }), ai());
    p = play(p, 'Apophis the Serpent (Set)');
    expectContains(gyNames(p.s, 1), 'Dominus Impulse');
    expectContains(gyNames(p.s), 'Apophis the Serpent', 'negated and destroyed');
    expectEq(fieldNames(p.s), [], 'no Trap Monster');
  } },
  { id: 'm1-ai-ms-search-opp-turn', group: `${G}: AI heuristics`, name: 'On your turn the AI uses Mind Shuffle\'s search at its first chance (adding Black Luster Soldier for a later swap)', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: ['terraforming'] },
      opp: { hand: ['droll-and-lock-bird'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    p = play(p, 'Terraforming:', 'Treasures of the Kings');
    expectContains(handNames(p.s, 1), BLS, 'BLS added on your turn');
    expectTrue(p.s.events.some((e) => e.t === 'activate' && e.effectId === E.msSearch && e.player === 1), 'Mind Shuffle search used');
  } },
  { id: 'm1-griffoh-tribute', group: `${G}: card rules`, name: 'Griffoh in the hand is the entire Tribute for a Level 8 Ritual Summon; banished from the GY it only counts as Level 1', run: () => {
    const s = scenario({ turn: 3, turnPlayer: 1, me: { hand: [] }, opp: { hand: ['light-and-darkness-ritual', 'magician-of-dark-chaos-black-chaos'], gy: ['griffoh'], fillDeck: M1 } });
    const ladr = s.players[1].hand.find((u) => s.cards[u].cardId === 'light-and-darkness-ritual')!;
    expectTrue(canActivate(s, ladr, getEffect(E.ladrRitual), 1) !== null, 'Griffoh in the GY is only Level 1: no Ritual');
    const s2 = scenario({ turn: 3, turnPlayer: 1, me: { hand: [] }, opp: { hand: ['light-and-darkness-ritual', 'magician-of-dark-chaos-black-chaos', 'griffoh'], fillDeck: M1 } });
    const l2 = s2.players[1].hand.find((u) => s2.cards[u].cardId === 'light-and-darkness-ritual')!;
    expectEq(canActivate(s2, l2, getEffect(E.ladrRitual), 1), null, 'Griffoh in hand is the entire Tribute');
  } },

  // ------------------------------------------------------------------ Module
  { id: 'm1-duel-smoke', group: `${G}: module`, name: 'Full duel vs the baseline Odion AI: deterministic, no illegal state, fast', run: () => {
    const play1 = () => {
      let s = createGame({ seed: 4242, decks: [{ main: expandDeck(ODION_DECK.main), extra: expandDeck(ODION_DECK.extra) }, { main: expandDeck(M1.main), extra: expandDeck(M1.extra) }], first: 1 });
      s = runAI(s, { 0: baselineAI, 1: createLadrAI() }, 1500);
      return s;
    };
    const t = Date.now();
    const a = play1();
    const ms = Date.now() - t;
    const b = play1();
    expectEq(a.events.length, b.events.length, 'deterministic');
    expectTrue(!!a.result || a.turn >= 6, 'the duel progressed');
    expectTrue(ms < 8000, `fast enough (${ms} ms)`);
    expectTrue(a.events.some((e) => e.t === 'summon' && e.player === 1 && e.kind === 'ritual'), 'the AI Ritual Summoned at least once');
  } },
  { id: 'm1-module', group: `${G}: module`, name: 'Opponent registry returns the Full M1 module; side plan vs Odion keeps the Main Deck size; lines exposed', run: () => {
    const m = opponentFor('M1');
    expectEq(m.fidelity, 'full');
    expectEq(m.ai.id, 'm1-ladr');
    for (const gf of [true, false]) {
      const sp = sidePlan('odion', { goingFirst: gf });
      expectEq(deckSize(sp.deck.main), deckSize(M1.main), 'main size unchanged');
      expectEq(Object.values(sp.in).reduce((a, n) => a + n, 0), Object.values(sp.out).reduce((a, n) => a + n, 0), 'in = out');
      for (const [id, n] of Object.entries(sp.in)) expectTrue((M1.side[id] ?? 0) >= n, `${id} is in the side deck`);
    }
    expectEq(lines.map((l) => l.id), ['M1-A', 'M1-B', 'M1-C', 'M1-G2']);
    for (const id of ['the-fallen-and-the-virtuous', 'albion-the-branded-dragon', 'ecclesia-and-the-dark-dragon', 'ragged-records-of-rites']) {
      const labels = effectsOf(id).map((e) => e.label);
      expectEq(new Set(labels).size, labels.length, `${id} is registered once (shared-card convention)`);
    }
  } },
];

