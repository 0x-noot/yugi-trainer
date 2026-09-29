/**
 * Lite opponents (M4–M8) versus Primite Traps' real threats (docs/PRIMITE_PLAN.md §3), one reaction per deck:
 * targeted quick removal (Drillbeam), the Bagooska Defense lock, Mask of Restrict, attack declarations into Set cards.
 * Player 0 = you, player 1 = the Lite AI.
 */
import '../../effects';
import { scenario, type ScenarioSpec } from '../../scenario';
import { policyFromAI } from '../../driver';
import { metaDeck, type MetaDeckId } from '../../../cards/decks';
import { liteOpponent } from '../../../opponents/lite';
import type { Check } from '../index';
import { start, play, gyNames, fieldNames, expectEq, expectTrue, expectFalse, expectContains } from '../harness';
import { drive, activated, negatedFieldEffects, attacks, passUntilQuiet } from './primite_helpers';

const G = 'Lite opponents: vs Primite Traps';
const lite = (id: MetaDeckId) => liteOpponent(id)!;
const BAGOOSKA = { id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'defense' as const, materials: ['gil-garth', 'gemini-elf'] };
/** The Lite AI's turn 2 (it goes second) with `hand`; you have `me`. */
const aiSecond = (id: MetaDeckId, hand: string[], me: ScenarioSpec['me'], opp: Partial<NonNullable<ScenarioSpec['opp']>> = {}) =>
  scenario({ seed: 5, turn: 2, turnPlayer: 1, me: { fillDeck: true, ...me }, opp: { hand, fillDeck: metaDeck(id).deck, ...opp } });

export const checks: Check[] = [
  { id: 'lite-pt-m4-zero-dodges', group: G, name: 'M4 Sky Striker: Primite Drillbeam on Sky Striker Ace = Zero → Zero Tributes itself in response (Raye + Roze come out, it destroys 1 card); Drillbeam has no target left', run: () => {
    let p = start(scenario({ seed: 5, turn: 3, me: { fillDeck: true, hand: ['primite-drillbeam', 'gemini-elf'], spells: [{ id: 'torrential-tribute', faceUp: false }] },
      opp: { field: [{ id: 'sky-striker-ace-zero', emz: 0 }], fillDeck: metaDeck('M4').deck } }), policyFromAI(lite('M4').createAI()));
    p = play(p, 'Primite Drillbeam', 'Gemini Elf', 'Sky Striker Ace = Zero');
    p = passUntilQuiet(p);
    expectTrue(activated(p.s, 'm4-zero-quick'), 'Zero\'s Quick Effect answered Drillbeam');
    expectFalse(p.s.players[1].banished.some((u) => p.s.cards[u].cardId === 'sky-striker-ace-zero'), 'Zero was not banished');
    expectContains(gyNames(p.s, 0), 'Primite Drillbeam');
  } },
  { id: 'lite-pt-m4-bagooska', group: G, name: 'M4 Sky Striker: under the Bagooska lock Raye\'s Tribute effect would be negated, so the AI never feeds Raye into it; the turn ends legally', run: () => {
    const s = drive(aiSecond('M4', ['sky-striker-ace-raye', 'sky-striker-mobilize-engage', 'ash-blossom-and-joyous-spring'], { field: [BAGOOSKA] }), lite('M4').createAI(), (x) => x.turn >= 3);
    expectFalse(activated(s, 'm4-raye-summon'), 'Raye\'s effect not activated into the lock');
    expectEq(negatedFieldEffects(s), 0, 'nothing negated by the lock');
    expectEq(s.turn, 3, 'the AI ended its turn');
  } },
  { id: 'lite-pt-m5-mask', group: G, name: 'M5 Mitsurugi: under Mask of Restrict the AI Tributes nothing (no Mitsurugi Ritual, no Great Purification cost) and makes no illegal move', run: () => {
    const s = drive(scenario({ seed: 5, turn: 1, turnPlayer: 1, me: { fillDeck: true, spells: [{ id: 'mask-of-restrict' }] },
      opp: { hand: ['mitsurugi-no-mikoto-aramasa', 'mitsurugi-ritual', 'mitsurugi-prayers', 'ash-blossom-and-joyous-spring', 'mulcharmy-fuwalos'], fillDeck: metaDeck('M5').deck } }), lite('M5').createAI(), (x) => x.turn >= 2);
    expectFalse(s.events.some((e) => e.t === 'toGY' && (e.asMaterial === 'tribute' || e.asMaterial === 'ritual')), 'nothing Tributed');
    expectFalse(s.events.some((e) => e.t === 'summon' && e.player === 1 && e.kind === 'ritual'), 'no Ritual Summon');
    expectEq(s.turn, 2, 'the AI ended its turn');
  } },
  { id: 'lite-pt-m6-bagooska', group: G, name: 'M6 Blitzclique: facing a Defense-Position Bagooska, its first destruction takes Bagooska; nothing is negated by the lock', run: () => {
    const s = drive(aiSecond('M6', ['hideout-in-the-sky-coulomb', 'surge-blitzclique', 'ash-blossom-and-joyous-spring', 'dominus-purge', 'mulcharmy-fuwalos'], { field: [BAGOOSKA] }), lite('M6').createAI(), (x) => x.turn >= 3);
    const firstDestroy = s.events.find((e): e is Extract<typeof e, { t: 'destroy' }> => e.t === 'destroy' && s.cards[e.uid].owner === 0);
    expectTrue(!!firstDestroy, 'it destroyed one of your cards');
    expectEq(s.cards[firstDestroy!.uid].cardId, BAGOOSKA.id, 'Bagooska first');
    expectEq(negatedFieldEffects(s), 0, 'nothing negated by the lock');
  } },
  { id: 'lite-pt-m7-bait', group: G, name: 'M7 Despia: into your live Set card the smaller monster attacks first (Aluber before Mirrorjade), baiting Storming Mirror Force', run: () => {
    const s = drive(scenario({ seed: 5, turn: 3, turnPlayer: 1, me: { fillDeck: true, spells: [{ id: 'storming-mirror-force', faceUp: false }] },
      opp: { field: [{ id: 'mirrorjade-the-iceblade-dragon', summonKind: 'fusion', special: true }, { id: 'aluber-the-jester-of-despia' }], fillDeck: metaDeck('M7').deck } }),
    lite('M7').createAI(), (x) => x.turn >= 4 || attacks(x).length > 0);
    const a = attacks(s)[0];
    expectTrue(!!a, 'an attack was declared');
    expectEq(s.cards[a.attacker].cardId, 'aluber-the-jester-of-despia', 'Aluber attacks first');
  } },
  { id: 'lite-pt-m8-mechaba', group: G, name: 'M8 Invoked: Invoked Mechaba negates Primite Drillbeam (discarding a Spell) and banishes it', run: () => {
    let p = start(scenario({ seed: 5, turn: 3, me: { fillDeck: true, hand: ['primite-drillbeam', 'gemini-elf'] },
      opp: { hand: ['invocation'], field: [{ id: 'invoked-mechaba', summonKind: 'fusion', special: true }], fillDeck: metaDeck('M8').deck } }), policyFromAI(lite('M8').createAI()));
    p = play(p, 'Primite Drillbeam', 'Gemini Elf', 'Invoked Mechaba');
    p = passUntilQuiet(p);
    expectTrue(activated(p.s, 'm8-mechaba'), 'Mechaba answered Drillbeam');
    expectContains(fieldNames(p.s, 1), 'Invoked Mechaba', 'Mechaba survives');
    expectTrue(p.s.players[0].banished.some((u) => p.s.cards[u].cardId === 'primite-drillbeam'), 'Drillbeam banished');
  } },
  { id: 'lite-pt-cylinder', group: G, name: 'Lite framework: at 2000 LP no Lite AI attacks directly into a live Set card with a monster whose ATK would make Magic Cylinder lethal', run: () => {
    const s = drive(scenario({ seed: 5, turn: 3, turnPlayer: 1, me: { fillDeck: true, spells: [{ id: 'magic-cylinder', faceUp: false }] },
      opp: { lp: 2000, field: [{ id: 'mirrorjade-the-iceblade-dragon', summonKind: 'fusion', special: true }], fillDeck: metaDeck('M7').deck } }), lite('M7').createAI(), (x) => x.turn >= 4);
    expectEq(attacks(s).length, 0, 'no attack into a lethal Magic Cylinder');
  } },
];
