/**
 * M1 — Light and Darkness Ritual: the AI plays each main line to its end board against a passive player, and Primite
 * Traps interrupts the choke points (Ash Blossom, Bottomless Trap Hole, Torrential Tribute, Storming Mirror Force,
 * Primite Drillbeam, Mask of Restrict) with the outcome the rules give. Player 0 = you (Primite Traps), player 1 = the M1 AI.
 */
import '../../effects';
import { scenario, fieldUid, type SideSpec, type ScenarioSpec } from '../../scenario';
import { canActivate } from '../../commands';
import { summonForbidden } from '../../continuous';
import { getEffect, effectsOf } from '../../effects/types';
import { policyFromAI } from '../../driver';
import { createGame } from '../../state';
import { runAI, baselineAI } from '../../ai';
import { metaDeck, PRIMITE_TRAPS_DECK, expandDeck, deckSize } from '../../../cards/decks';
import { createLadrAI, sidePlan, lines } from '../../../opponents/m1_ladr';
import { opponentFor } from '../../opponents';
import { M1_EFFECTS as E } from '../../effects/opp/m1_ladr';
import type { GameState } from '../../types';
import type { Check } from '../index';
import {
  start, play, pass, opp, canPlay, fieldNames, stNames, gyNames, handNames, banishedNames, expectEq, expectTrue, expectFalse, expectContains, expectNotContains,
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
  // ------------------------------------------------------------------ Lines vs a passive player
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
    const s = scenario({ turn: 2, turnPlayer: 1, me: { hand: [], field: [{ id: 'gil-garth' }, { id: 'gemini-elf', position: 'defense' }], spells: [{ id: 'primite-lordly-lode' }, { id: 'torrential-tribute', faceUp: false }, { id: 'bottomless-trap-hole', faceUp: false }, { id: 'ring-of-destruction', faceUp: false }] },
      opp: { hand: ['griffoh', 'black-chaos', 'ragged-records-of-rites', 'ash-blossom-and-joyous-spring', 'mulcharmy-fuwalos'], fillDeck: M1 } });
    const p = passUntil(start(s, ai()), (x) => x.turnPlayer === 0 && !x.window);
    expectTrue(p.s.turnPlayer === 0, 'turn passed back');
    expectContains(fieldNames(p.s, 1), 'Black Chaos');
    expectContains(fieldNames(p.s, 1), BLS);
    const facedown = banishedNames(p.s, 0).filter((n) => n === 'Torrential Tribute' || n === 'Bottomless Trap Hole' || n === 'Ring of Destruction');
    expectEq(facedown.length, 3, 'the three Set cards are banished');
    expectTrue(p.s.players[0].lp < 8000, 'it attacked');
  } },

  // ------------------------------------------------------------------ Primite Traps interrupts
  { id: 'm1-ash-ragged', group: `${G}: interrupts`, name: 'Ash Blossom negates Ragged Records of Rites\' search; the AI branches into Griffoh and still reaches Line A', run: () => {
    let p = start(aiFirst(['ragged-records-of-rites', 'griffoh', 'ash-blossom-and-joyous-spring', 'mulcharmy-fuwalos', 'mulcharmy-purulia'], { hand: ['ash-blossom-and-joyous-spring'] }), ai());
    expectEq(topEffect(p.s), E.raggedSearch, 'first chance to respond: Ragged Records');
    p = play(p, 'Ash Blossom');
    p = passUntil(p, onMyTurnAgain);
    expectTrue(p.s.events.some((e) => e.t === 'resolve' && e.effectId === E.raggedSearch && e.negated), 'Ragged Records was negated');
    expectContains(gyNames(p.s, 0), 'Ash Blossom & Joyous Spring');
    expectEq(fieldNames(p.s, 1), [MODC], 'Line A via Griffoh');
    expectEq(stNames(p.s, 1), ['Mind Shuffle']);
  } },
  { id: 'm1-ash-mind-shuffle', group: `${G}: interrupts`, name: 'Ash Blossom on Mind Shuffle\'s search: the search is negated, Mind Shuffle stays on the field (negating an effect does not destroy the card)', run: () => {
    let p = start(aiFirst(['griffoh', ...HANDTRAPS], { hand: ['ash-blossom-and-joyous-spring'] }), ai());
    expectEq(topEffect(p.s), E.msSearch, 'Griffoh\'s Set was not answerable: the first window is the search');
    p = play(p, 'Ash Blossom');
    expectTrue(p.s.events.some((e) => e.t === 'resolve' && e.effectId === E.msSearch && e.negated), 'the search was negated');
    expectContains(stNames(p.s, 1), 'Mind Shuffle', 'still on the field');
  } },
  { id: 'm1-modc-protects-mind-shuffle', group: `${G}: interrupts`, name: 'Mystical Space Typhoon on Mind Shuffle while Magician of Dark Chaos is up: Mind Shuffle cannot be destroyed by your card effects', run: () => {
    let p = start(scenario({ turn: 3, turnPlayer: 1, me: { hand: [], spells: [{ id: 'mystical-space-typhoon', faceUp: false }] },
      opp: { hand: ['ash-blossom-and-joyous-spring', 'droll-and-lock-bird'], field: [{ id: 'magician-of-dark-chaos-black-chaos', summonKind: 'ritual', special: true }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    expectEq(topEffect(p.s), E.msSearch);
    p = play(p, 'Mystical Space Typhoon (Set)', 'Mind Shuffle');
    expectContains(stNames(p.s, 1), 'Mind Shuffle', 'protected from destruction by your card effects');
    expectContains(gyNames(p.s, 0), 'Mystical Space Typhoon');
  } },
  { id: 'm1-mask-ritual', group: `${G}: interrupts`, name: 'Mask of Restrict face-up: Light and Darkness Ritual cannot Tribute from the hand or field (only GY banishes, a judge call)', run: () => {
    const p = start(aiFirst(['griffoh', ...HANDTRAPS], { hand: [], spells: [{ id: 'mask-of-restrict' }] }), ai());
    expectFalse(p.s.events.some((e) => e.t === 'toGY' && (e.asMaterial === 'ritual' || e.asMaterial === 'tribute')), 'nothing was Tributed');
    expectEq(fieldNames(p.s, 1).filter((n) => n === MODC || n === BLS).length <= 1, true, 'at most the GY-banish Ritual');
  } },
  { id: 'm1-bottomless-black-chaos', group: `${G}: interrupts`, name: 'Bottomless Trap Hole on Black Chaos\'s own-procedure Summon: banished — unless a Ritual Spell is already in their GY (then Black Chaos is unaffected)', run: () => {
    let p = start(aiFirst(['ragged-records-of-rites', 'griffoh', 'black-chaos', 'ash-blossom-and-joyous-spring', 'droll-and-lock-bird'], { hand: [], spells: [{ id: 'bottomless-trap-hole', faceUp: false }] }), ai());
    p = passUntil(p, (s) => canPlay({ s, policy: p.policy }, 'Bottomless Trap Hole (Set)') && s.events.some((e) => e.t === 'summon' && s.cards[e.uid].cardId === 'black-chaos'));
    const ritualSpellInGY = gyNames(p.s, 1).includes(LADR);
    p = play(p, 'Bottomless Trap Hole (Set)');
    if (ritualSpellInGY) expectContains(fieldNames(p.s, 1), 'Black Chaos', 'unaffected by your activated effects (a Ritual Spell is in their GY)');
    else expectContains(banishedNames(p.s, 1), 'Black Chaos', 'destroyed and banished');
    expectContains(gyNames(p.s, 0), 'Bottomless Trap Hole');
  } },
  { id: 'm1-torrential-ritual', group: `${G}: interrupts`, name: 'Torrential Tribute right after the Ritual Summon: Magician of Dark Chaos would be destroyed, but Black Luster Soldier is unaffected by it (Torrential does not target)', run: () => {
    let p = start(aiFirst(['griffoh', ...HANDTRAPS], { hand: [], spells: [{ id: 'torrential-tribute', faceUp: false }] }), ai());
    p = passUntil(p, (s) => canPlay({ s, policy: p.policy }, 'Torrential Tribute (Set)') && s.events.some((e) => e.t === 'summon' && e.kind === 'ritual'));
    const boss = fieldNames(p.s, 1).find((n) => n === MODC || n === BLS);
    expectTrue(!!boss, 'a Ritual Monster was Summoned');
    p = play(p, 'Torrential Tribute (Set)');
    if (boss === BLS) expectContains(fieldNames(p.s, 1), BLS, 'Black Luster Soldier is unaffected by non-targeting effects');
    else expectContains(gyNames(p.s, 1), MODC, 'Magician of Dark Chaos is destroyed');
  } },
  { id: 'm1-smf-going-second', group: `${G}: interrupts`, name: 'Storming Mirror Force at the attack declaration: Black Chaos (no Ritual Spell in their GY) goes back to the hand; Black Luster Soldier is unaffected (SMF does not target)', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, phase: 'battle', me: { hand: [], spells: [{ id: 'storming-mirror-force', faceUp: false }] },
      opp: { hand: ['ash-blossom-and-joyous-spring'], field: [{ id: 'black-chaos', special: true }, { id: 'black-luster-soldier-soldier-of-light-and-darkness', special: true, summonKind: 'ritual' }], fillDeck: M1 } });
    let p = start(s, ai());
    expectEq(p.s.battle?.stage, 'declare', 'they declared an attack');
    p = play(p, 'Storming Mirror Force (Set)');
    const returned = p.s.events.filter((e) => e.t === 'toHand' && (e.from === 'mmz' || e.from === 'emz') && e.player === 1).map((e) => p.s.cards[(e as { uid: string }).uid].cardId);
    expectContains(returned, 'black-chaos', 'Black Chaos back to the hand');
    expectNotContains(returned, 'black-luster-soldier-soldier-of-light-and-darkness', 'Black Luster Soldier is unaffected by non-targeting effects');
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
  { id: 'm1-griffoh-not-search', group: `${G}: interrupts`, name: 'Griffoh Sets Mind Shuffle: not a search, so Ash Blossom cannot respond (it can answer the Mind Shuffle search)', run: () => {
    const p = start(aiFirst(['griffoh', ...HANDTRAPS], { hand: ['ash-blossom-and-joyous-spring'] }), ai());
    expectEq(topEffect(p.s), E.msSearch, 'you are first asked on the Mind Shuffle search');
    expectTrue(p.s.events.some((e) => e.t === 'resolve' && e.effectId === E.griffoh && !e.negated), 'Griffoh resolved');
    expectTrue(canPlay(p, 'Ash Blossom'), 'Ash answers the search');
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
    let p = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'gemini-elf'], spells: [{ id: 'torrential-tribute', faceUp: false }] },
      opp: { hand: ['black-luster-soldier-soldier-of-light-and-darkness'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    p = play(p, 'Primite Drillbeam', 'Gemini Elf', MODC);
    p = passUntil(p, (s) => !s.chain.length && !s.triggers.length && s.window?.kind !== 'trigger');
    expectContains(handNames(p.s, 1), MODC, 'returned as the cost');
    expectEq(fieldNames(p.s, 1), [BLS]);
    expectContains(banishedNames(p.s, 0), 'Torrential Tribute', 'BLS banished your Set card');
    expectContains(gyNames(p.s, 0), 'Primite Drillbeam');
  } },
  { id: 'm1-black-chaos-procedure', group: `${G}: card rules`, name: 'Black Chaos: own procedure once per turn, cannot be Special Summoned by other effects', run: () => {
    const s = scenario({ turn: 3, turnPlayer: 1, me: { hand: [] }, opp: { hand: ['black-chaos', 'black-chaos', 'magician-of-dark-chaos-black-chaos'], gy: ['black-luster-soldier-soldier-of-light-and-darkness'], fillDeck: M1 } });
    let p = start(s, opp({ move: /shuffling 1 Spellcaster or Warrior Ritual Monster.*: Black Chaos/, answers: [MODC] }));
    expectEq(fieldNames(p.s, 1), ['Black Chaos']);
    expectTrue(!!summonForbidden(p.s, 1, 'black-chaos', 'special', true), 'Special Summon by an effect is forbidden');
  } },
  { id: 'm1-hand-traps', group: `${G}: AI heuristics`, name: 'On your turn the AI uses Ash Blossom on Primite Lordly Lode\'s search', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: ['primite-lordly-lode'] }, opp: { hand: ['mulcharmy-purulia', 'ash-blossom-and-joyous-spring', 'griffoh'], fillDeck: M1 } }), ai());
    p = play(p, 'Primite Lordly Lode: Activate');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring', 'Ash on the search');
    expectEq(handNames(p.s).filter((n) => n.startsWith('Primite')).length, 0, 'the search was negated');
  } },
  { id: 'm1-ai-impulse', group: `${G}: AI heuristics`, name: 'On your turn the AI\'s Set Dominus Impulse negates Lordly Lode\'s Summon effect and destroys Lode (Trap in its GY)', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: [], spells: [{ id: 'primite-lordly-lode' }] },
      opp: { hand: ['droll-and-lock-bird'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'dominus-impulse', faceUp: false }], gy: ['mind-shuffle'], fillDeck: M1 } }), ai());
    p = play(p, 'Primite Lordly Lode: Declare', 'Gil Garth');
    expectContains(gyNames(p.s, 1), 'Dominus Impulse');
    expectContains(gyNames(p.s), 'Primite Lordly Lode', 'negated and destroyed');
    expectEq(fieldNames(p.s), [], 'nothing Summoned');
  } },
  { id: 'm1-ai-ms-search-opp-turn', group: `${G}: AI heuristics`, name: 'On your turn the AI uses Mind Shuffle\'s search at its first chance (adding Black Luster Soldier for a later swap)', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: ['primite-lordly-lode'] },
      opp: { hand: ['droll-and-lock-bird'], field: [{ id: 'magician-of-dark-chaos-black-chaos', special: true, summonKind: 'ritual' }], spells: [{ id: 'mind-shuffle' }], fillDeck: M1 } }), ai());
    p = play(p, 'Primite Lordly Lode: Activate', 'Primite Roar');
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
  { id: 'm1-duel-smoke', group: `${G}: module`, name: 'Full duel vs the baseline Primite Traps AI: deterministic, no illegal state, fast', run: () => {
    const play1 = () => {
      let s = createGame({ seed: 4242, decks: [{ main: expandDeck(PRIMITE_TRAPS_DECK.main), extra: expandDeck(PRIMITE_TRAPS_DECK.extra) }, { main: expandDeck(M1.main), extra: expandDeck(M1.extra) }], first: 1 });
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
  { id: 'm1-module', group: `${G}: module`, name: 'Opponent registry returns the Full M1 module; the side plan keeps the Main Deck size; lines exposed', run: () => {
    const m = opponentFor('M1');
    expectEq(m.fidelity, 'full');
    expectEq(m.ai.id, 'm1-ladr');
    for (const gf of [true, false]) {
      const sp = sidePlan('primite', { goingFirst: gf });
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

