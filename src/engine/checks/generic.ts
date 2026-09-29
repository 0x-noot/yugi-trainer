/** Generic hand traps and staples (both sides use them). */
import '../effects';
import { scenario, findUid } from '../scenario';
import { apply, canActivate } from '../commands';
import { legalMoves } from '../legal';
import { getEffect } from '../effects/types';
import type { Check } from './index';
import type { Command, GameState } from '../types';
import { start, play, opp, canPlay, fieldNames, gyNames, handNames, stNames, banishedNames, expectEq, expectTrue, expectFalse, expectContains, expectMatch } from './harness';

const OPP_DECK = { main: ['gemini-elf', 'gemini-elf', 'kewl-tune-cue', 'kewl-tune-mix', 'opticlops', 'solemn-warning', 'kewl-tune-reco'] };
const G = 'Generic';

export const genericChecks: Check[] = [
  { id: 'ash-lode', group: `${G}: Hand traps`, name: 'Ash Blossom negates Lordly Lode\'s search (the Continuous Spell stays on the field)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-lordly-lode'] }, opp: { hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP_DECK } }), opp({ move: 'Ash Blossom' }));
    p = play(p, 'Primite Lordly Lode: Activate');
    expectEq(gyNames(p.s, 1), ['Ash Blossom & Joyous Spring']);
    expectEq(handNames(p.s), [], 'no card taken');
    expectEq(stNames(p.s), ['Primite Lordly Lode'], 'Lode stays');
  } },
  { id: 'ash-not-set', group: `${G}: Hand traps`, name: 'Ash Blossom cannot respond to Setting from the Deck (Diabellstar Sets a "Sinful Spoils" card)', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { hand: ['ash-blossom-and-joyous-spring'] }, opp: { hand: ['diabellstar-the-black-witch', 'gil-garth'], fillDeck: { main: ['wanted-seeker-of-sinful-spoils', 'the-hallowed-azamina', 'gil-garth'] } } });
    const firstAnswers = (x: GameState) => { let t = x; for (let i = 0; i < 6 && t.pending; i++) t = apply(t, { ...t.pending!.cmd, choices: [...(t.pending!.cmd.choices ?? []), t.pending!.prompt.multi ? [t.pending!.prompt.options[0].value] : t.pending!.prompt.options[0].value] } as Command); return t; };
    let t = firstAnswers(apply(s, legalMoves(s, 1).find((m) => m.label.endsWith(': Diabellstar the Black Witch'))!.cmd));
    expectContains(fieldNames(t, 1), 'Diabellstar the Black Witch');
    const trig = legalMoves(t, 1).find((m) => m.label.startsWith('Diabellstar the Black Witch: Normal/Special Summoned'));
    expectTrue(!!trig, 'its Summon trigger');
    t = firstAnswers(apply(t, trig!.cmd));
    expectEq(t.window?.player, 0, 'you may respond');
    expectMatch(canActivate(t, findUid(t, 0, 'hand', 'ash-blossom-and-joyous-spring'), getEffect('ash'), 0), /conditions are not met/);
  } },
  { id: 'veiler', group: `${G}: Hand traps`, name: "Effect Veiler (opponent's Main Phase) negates a face-up Effect Monster until the end of the turn", run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['effect-veiler'], spells: [{ id: 'torrential-tribute', faceUp: false }, { id: 'magic-cylinder', faceUp: false }] }, opp: { field: [{ id: 'black-chaos' }], fillDeck: OPP_DECK } }), opp({ move: 'Black Chaos: Once per turn' }));
    expectTrue(canPlay(p, 'Effect Veiler:'), 'Veiler can answer');
    p = play(p, 'Effect Veiler:', 'Black Chaos');
    expectEq(stNames(p.s).length, 2, 'the banish resolved with no effect');
  } },
  { id: 'imperm-hand', group: `${G}: Hand traps`, name: 'Infinite Impermanence from the hand only while you control no cards', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { hand: ['infinite-impermanence'], field: [{ id: 'gemini-elf' }] }, opp: { hand: ['opticlops'], fillDeck: OPP_DECK } });
    const s2 = apply(s, legalMoves(s, 1).find((m) => m.label === 'Normal Summon Opticlops')!.cmd);
    const im = s2.cards[findUid(s2, 0, 'hand', 'infinite-impermanence')];
    expectFalse(getEffect('imperm').condition!(s2, im, 0), 'you control a card');
    const t = scenario({ turn: 2, turnPlayer: 1, me: { hand: ['infinite-impermanence'] }, opp: { hand: ['opticlops'], fillDeck: OPP_DECK } });
    const t2 = apply(t, legalMoves(t, 1).find((m) => m.label === 'Normal Summon Opticlops')!.cmd);
    expectEq(canActivate(t2, findUid(t2, 0, 'hand', 'infinite-impermanence'), getEffect('imperm'), 0), null, 'with no cards it can');
  } },
  { id: 'droll', group: `${G}: Hand traps`, name: 'Droll & Lock Bird after a search stops the next one (either Main Deck)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-lordly-lode', 'primite-lordly-lode'] }, opp: { hand: ['droll-and-lock-bird'], fillDeck: OPP_DECK } }), opp({ move: 'Droll & Lock Bird', when: (x) => x.chain.length === 0 }));
    p = play(p, 'Primite Lordly Lode: Activate', 'Primite Roar');
    expectContains(gyNames(p.s, 1), 'Droll & Lock Bird');
    expectTrue(p.s.players[0].flags.noAddFromDeck, 'no more adds this turn');
  } },
  { id: 'nibiru-generic', group: `${G}: Hand traps`, name: 'Nibiru after the 5th Summon: Tributes every face-up monster, Token gets their original ATK', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['gemini-elf'], field: [{ id: 'dark-magician' }, { id: 'gil-garth' }], summonsThisTurn: 4 }, opp: { hand: ['nibiru-the-primal-being'], fillDeck: OPP_DECK } }), opp({ move: 'Nibiru' }));
    p = play(p, 'Normal Summon Gemini Elf');
    expectEq(fieldNames(p.s), ['Primal Being Token']);
    expectContains(fieldNames(p.s, 1), 'Nibiru, the Primal Being');
    const tok = p.s.players[0].mmz.find((u) => u && p.s.cards[u].cardId === 'primal-being-token')!;
    expectEq(p.s.cards[tok].baseAtk, 2500 + 1800 + 1900, 'Token ATK');
  } },
  { id: 'ghost-ogre', group: `${G}: Hand traps`, name: 'Ghost Ogre destroys the card but does not negate the effect (Daigusto Emeral\'s revival still resolves)', run: () => {
    let p = start(scenario({ turn: 3, me: { field: [{ id: 'daigusto-emeral', materials: ['opticlops'] }], gy: ['gil-garth'] }, opp: { hand: ['ghost-ogre-and-snow-rabbit'], fillDeck: OPP_DECK } }), opp({ move: 'Ghost Ogre' }));
    p = play(p, 'Daigusto Emeral:', /non-Effect/, 'Gil Garth', /Main Monster Zone/, 'Attack Position');
    expectContains(gyNames(p.s), 'Daigusto Emeral');
    expectContains(fieldNames(p.s), 'Gil Garth');
  } },
  { id: 'fuwalos', group: `${G}: Hand traps`, name: 'Mulcharmy Fuwalos draws when the opponent Special Summons from the Deck / Extra Deck', run: () => {
    let p = start(scenario({ turn: 3, me: { spells: [{ id: 'primite-lordly-lode' }], field: [{ id: 'gemini-elf' }] }, opp: { hand: ['mulcharmy-fuwalos'], fillDeck: OPP_DECK } }), opp({ move: 'Mulcharmy Fuwalos' }));
    p = play(p, 'Primite Lordly Lode: Declare', 'Gil Garth', /Main Monster Zone/);
    expectTrue(p.s.players[1].flags.fuwalos, 'active');
    const before = p.s.players[1].hand.length;
    p = play(p, /Xyz Summon Castel, the Skyblaster Musketeer \(/, /Main Monster Zone/);
    expectEq(p.s.players[1].hand.length, before + 1, 'drew 1');
  } },
  { id: 'called-by-names', group: `${G}: Spells`, name: 'Called by the Grave: that name is negated until the end of the NEXT turn (a later Ash resolves with no effect)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['called-by-the-grave'] }, opp: { gy: ['ash-blossom-and-joyous-spring'], hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP_DECK } }));
    p = play(p, 'Called by the Grave', 'Ash Blossom & Joyous Spring');
    expectContains(banishedNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    expectEq(p.s.players[1].flags.calledByNames[0]?.untilTurn, 4, 'until the end of the next turn');
  } },
  { id: 'crossout', group: `${G}: Spells`, name: 'Crossout Designator declares Ash Blossom: their Ash can be activated but is negated this turn', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['crossout-designator', 'primite-lordly-lode'], fillDeck: { main: ['ash-blossom-and-joyous-spring', 'primite-roar', 'gemini-elf'], extra: [] } }, opp: { hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP_DECK } }), opp({ move: 'Ash Blossom' }));
    p = play(p, 'Crossout Designator', 'Ash Blossom & Joyous Spring');
    p = play(p, 'Primite Lordly Lode: Activate', 'Primite Roar');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    expectContains(handNames(p.s), 'Primite Roar');
  } },
  { id: 'ttt', group: `${G}: Spells`, name: 'Triple Tactics Talent after the opponent\'s monster effect in your Main Phase: take control of 1 monster', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['triple-tactics-talent', 'primite-lordly-lode'] }, opp: { hand: ['ash-blossom-and-joyous-spring'], field: [{ id: 'dark-magician' }], fillDeck: OPP_DECK } }), opp({ move: 'Ash Blossom' }));
    p = play(p, 'Primite Lordly Lode: Activate');
    p = play(p, 'Triple Tactics Talent:', /Take control/, 'Dark Magician');
    expectContains(fieldNames(p.s), 'Dark Magician');
  } },
  { id: 'harpies-trap-monsters', group: `${G}: Spells`, name: "Harpie's Feather Duster destroys your Set Traps and face-up Continuous Spells", run: () => {
    const p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'primite-lordly-lode' }, { id: 'torrential-tribute', faceUp: false }] }, opp: { hand: ['harpies-feather-duster'], fillDeck: OPP_DECK } }), opp({ move: "Harpie's Feather Duster:" }));
    expectEq(stNames(p.s), [], 'backrow destroyed');
  } },
  { id: 'cosmic', group: `${G}: Spells`, name: 'Cosmic Cyclone (pay 1000) banishes a Set card', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['cosmic-cyclone'] }, opp: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: OPP_DECK } }));
    p = play(p, 'Cosmic Cyclone:', 'Solemn Warning');
    expectEq(p.s.players[0].lp, 7000);
    expectContains(banishedNames(p.s, 1), 'Solemn Warning');
  } },
  { id: 'drnm', group: `${G}: Spells`, name: 'Dark Ruler No More: no monster effect can respond to it', run: () => {
    const s = scenario({ turn: 3, me: { hand: ['dark-ruler-no-more'] }, opp: { field: [{ id: 'black-chaos' }], hand: ['ash-blossom-and-joyous-spring', 'effect-veiler'], fillDeck: OPP_DECK } });
    const s2 = apply(s, legalMoves(s, 0).find((m) => m.label.startsWith('Dark Ruler No More'))!.cmd);
    expectMatch(canActivate(s2, findUid(s2, 1, 'hand', 'effect-veiler'), getEffect('veiler'), 1), /cannot be activated in response/);
  } },
  { id: 'strike', group: `${G}: Counter Traps`, name: 'Solemn Strike negates a Special Summon (Link Summon) but not a Normal Summon', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'solemn-strike', faceUp: false }] }, opp: { hand: ['gemini-elf'], field: [{ id: 'gil-garth' }], extra: ['ip-masquerena'], fillDeck: OPP_DECK } }), opp({ move: 'Normal Summon Gemini Elf' }, { move: /Link Summon I:P Masquerena/ }));
    expectEq(p.s.window?.kind, 'summon', 'the Link Summon can be negated');
    expectContains(gyNames(p.s, 1), 'Gemini Elf', 'the materials were already used');
    p = play(p, 'Solemn Strike (Set)');
    expectEq(fieldNames(p.s, 1), [], 'I:P Masquerena destroyed, its materials used');
    expectEq(p.s.players[0].lp, 6500);
  } },
  { id: 'dd-crow', group: `${G}: Hand traps`, name: "D.D. Crow banishes a card from the opponent's GY", run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dd-crow'] }, opp: { gy: ['light-and-darkness-ritual'], fillDeck: OPP_DECK } }));
    p = play(p, 'D.D. Crow', 'Light and Darkness Ritual');
    expectContains(banishedNames(p.s, 1), 'Light and Darkness Ritual');
  } },
];
