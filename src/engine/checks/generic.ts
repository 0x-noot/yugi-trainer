/** Generic hand traps and staples (both sides use them). */
import '../effects';
import { scenario, findUid } from '../scenario';
import { apply, canActivate } from '../commands';
import { legalMoves } from '../legal';
import { getEffect } from '../effects/types';
import type { Check } from './index';
import { start, play, opp, canPlay, fieldNames, gyNames, handNames, stNames, banishedNames, expectEq, expectTrue, expectFalse, expectContains, expectMatch } from './harness';

const OPP_DECK = { main: ['gemini-elf', 'gemini-elf', 'angel-trumpeter', 'terraforming', 'treasures-of-the-kings', 'solemn-warning', 'the-man-with-the-mark'] };
const G = 'Generic';

export const genericChecks: Check[] = [
  { id: 'ash-man', group: `${G}: Hand traps`, name: 'Ash Blossom negates The Man with the Mark\'s Deck effect (it includes adding from the Deck)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['the-man-with-the-mark'] }, opp: { hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP_DECK } }), opp({ move: 'Ash Blossom' }));
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned');
    expectEq(gyNames(p.s, 1), ['Ash Blossom & Joyous Spring']);
    expectEq(handNames(p.s), [], 'no card taken');
  } },
  { id: 'ash-not-set', group: `${G}: Hand traps`, name: 'Ash Blossom cannot respond to Setting from the Deck (Treasures of the Kings)', run: () => {
    const s = scenario({ me: { hand: ['treasures-of-the-kings'] }, opp: { hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP_DECK } });
    const s2 = apply(s, legalMoves(s, 0).find((m) => m.label.startsWith('Treasures of the Kings: Activate'))!.cmd);
    expectMatch(canActivate(s2, findUid(s2, 1, 'hand', 'ash-blossom-and-joyous-spring'), getEffect('ash'), 1), /conditions are not met/);
  } },
  { id: 'veiler', group: `${G}: Hand traps`, name: "Effect Veiler (opponent's Main Phase) negates a face-up Effect Monster until the end of the turn", run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['effect-veiler'] }, opp: { field: [{ id: 'link-spider', emz: 0 }], hand: ['gemini-elf'], fillDeck: OPP_DECK } }), opp({ move: 'Link Spider: Special Summon' }));
    p = play(p, 'Effect Veiler', 'Link Spider');
    expectEq(fieldNames(p.s, 1), ['Link Spider'], 'its effect resolved with no effect');
  } },
  { id: 'imperm-hand', group: `${G}: Hand traps`, name: 'Infinite Impermanence from the hand only while you control no cards', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { hand: ['infinite-impermanence'], field: [{ id: 'gemini-elf' }] }, opp: { field: [{ id: 'link-spider', emz: 0 }], hand: ['gemini-elf'], fillDeck: OPP_DECK } });
    const s2 = apply(s, legalMoves(s, 1).find((m) => m.label.startsWith('Link Spider: Special Summon'))!.cmd);
    expectMatch(canActivate(s2, findUid(s2, 0, 'hand', 'infinite-impermanence'), getEffect('imperm'), 0), /conditions are not met/);
  } },
  { id: 'droll', group: `${G}: Hand traps`, name: 'Droll & Lock Bird after a search stops the next one (either Main Deck)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['terraforming', 'the-man-with-the-mark'] }, opp: { hand: ['droll-and-lock-bird'], fillDeck: OPP_DECK } }), opp({ move: 'Droll & Lock Bird', when: (x) => x.chain.length === 0 }));
    p = play(p, 'Terraforming:', 'Treasures of the Kings');
    expectContains(gyNames(p.s, 1), 'Droll & Lock Bird');
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned', 'Verdict of Anubis', 'Send it to the GY');
    expectContains(gyNames(p.s), 'Verdict of Anubis');
  } },
  { id: 'nibiru', group: `${G}: Hand traps`, name: 'Nibiru after the 5th Summon: Tributes every face-up monster, Token gets their original ATK', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['gemini-elf'], field: [{ id: 'divine-serpent-apophis' }, { id: 'the-man-with-the-mark' }], summonsThisTurn: 4 }, opp: { hand: ['nibiru-the-primal-being'], fillDeck: OPP_DECK } }), opp({ move: 'Nibiru' }));
    p = play(p, 'Normal Summon Gemini Elf');
    expectEq(fieldNames(p.s), ['Primal Being Token']);
    expectContains(fieldNames(p.s, 1), 'Nibiru, the Primal Being');
    const tok = p.s.players[0].mmz.find((u) => u && p.s.cards[u].cardId === 'primal-being-token')!;
    expectEq(p.s.cards[tok].baseAtk, 2800 + 1000 + 1900, 'Token ATK');
  } },
  { id: 'ghost-ogre', group: `${G}: Hand traps`, name: 'Ghost Ogre destroys the card but does not negate the effect (Divine Serpent\'s Set still resolves)', run: () => {
    let p = start(scenario({ turn: 3, me: { field: [{ id: 'divine-serpent-apophis' }], gy: ['apophis-the-serpent'] }, opp: { hand: ['ghost-ogre-and-snow-rabbit'], fillDeck: OPP_DECK } }), opp({ move: 'Ghost Ogre' }));
    p = play(p, 'Divine Serpent Apophis: Target up to 3', ['Apophis the Serpent']);
    expectContains(gyNames(p.s), 'Divine Serpent Apophis');
    expectContains(stNames(p.s), 'Apophis the Serpent');
  } },
  { id: 'fuwalos', group: `${G}: Hand traps`, name: 'Mulcharmy Fuwalos draws when the opponent Special Summons from the Extra Deck', run: () => {
    let p = start(scenario({ turn: 3, me: { field: [{ id: 'gemini-elf' }, { id: 'angel-trumpeter' }], extra: ['link-spider', 'link-spider'] }, opp: { hand: ['mulcharmy-fuwalos'], fillDeck: OPP_DECK } }), opp({ move: 'Mulcharmy Fuwalos' }));
    p = play(p, /Link Summon Link Spider \(Gemini Elf\)/, 'Extra Monster Zone Left');
    expectTrue(p.s.players[1].flags.fuwalos, 'active');
    const before = p.s.players[1].hand.length;
    p = play(p, /Link Summon Link Spider \(Angel Trumpeter\)/);
    expectEq(p.s.players[1].hand.length, before + 1, 'drew 1');
  } },
  { id: 'called-by-names', group: `${G}: Spells`, name: 'Called by the Grave: that name is negated until the end of the NEXT turn (a later Ash resolves with no effect)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['called-by-the-grave'] }, opp: { gy: ['ash-blossom-and-joyous-spring'], hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP_DECK } }));
    p = play(p, 'Called by the Grave', 'Ash Blossom & Joyous Spring');
    expectContains(banishedNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    expectEq(p.s.players[1].flags.calledByNames[0]?.untilTurn, 4, 'until the end of the next turn');
  } },
  { id: 'crossout', group: `${G}: Spells`, name: 'Crossout Designator declares Ash Blossom: their Ash can be activated but is negated this turn', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['crossout-designator', 'the-man-with-the-mark'], fillDeck: { main: ['ash-blossom-and-joyous-spring', 'verdict-of-anubis', 'gemini-elf'], extra: [] } }, opp: { hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP_DECK } }), opp({ move: 'Ash Blossom' }));
    p = play(p, 'Crossout Designator', 'Ash Blossom & Joyous Spring');
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned', 'Verdict of Anubis', 'Add it to your hand');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    expectContains(handNames(p.s), 'Verdict of Anubis');
  } },
  { id: 'ttt', group: `${G}: Spells`, name: 'Triple Tactics Talent after the opponent\'s monster effect in your Main Phase: draw 2', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['triple-tactics-talent', 'the-man-with-the-mark'] }, opp: { hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP_DECK } }), opp({ move: 'Ash Blossom' }));
    expectFalse(canPlay(p, 'Triple Tactics Talent:'), 'not yet');
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned');
    const n = p.s.players[0].hand.length;
    p = play(p, 'Triple Tactics Talent:', 'Draw 2 cards');
    expectEq(p.s.players[0].hand.length, n - 1 + 2);
  } },
  { id: 'harpies-trap-monsters', group: `${G}: Spells`, name: "Harpie's Feather Duster destroys Trap Monsters too (they are still Traps) — unless The Man with the Mark + Temple protect them", run: () => {
    const p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'apophis-the-serpent', asTrapMonster: true }], spells: [{ id: 'solemn-warning', faceUp: false }] }, opp: { hand: ['harpies-feather-duster'], fillDeck: OPP_DECK } }), opp({ move: "Harpie's Feather Duster:" }));
    expectEq(fieldNames(p.s), [], 'Apophis destroyed');
    expectEq(stNames(p.s), [], 'backrow destroyed');
  } },
  { id: 'cosmic', group: `${G}: Spells`, name: 'Cosmic Cyclone (pay 1000) banishes a Set card', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['cosmic-cyclone'] }, opp: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: OPP_DECK } }));
    p = play(p, 'Cosmic Cyclone:', 'Solemn Warning');
    expectEq(p.s.players[0].lp, 7000);
    expectContains(banishedNames(p.s, 1), 'Solemn Warning');
  } },
  { id: 'drnm', group: `${G}: Spells`, name: 'Dark Ruler No More: no monster effect can respond to it', run: () => {
    const s = scenario({ turn: 3, me: { hand: ['dark-ruler-no-more'] }, opp: { field: [{ id: 'link-spider', emz: 0 }], hand: ['ash-blossom-and-joyous-spring', 'effect-veiler'], fillDeck: OPP_DECK } });
    const s2 = apply(s, legalMoves(s, 0).find((m) => m.label.startsWith('Dark Ruler No More'))!.cmd);
    expectMatch(canActivate(s2, findUid(s2, 1, 'hand', 'effect-veiler'), getEffect('veiler'), 1), /cannot be activated in response/);
  } },
  { id: 'strike', group: `${G}: Counter Traps`, name: 'Solemn Strike negates a Special Summon (Link Summon) but not a Normal Summon', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'solemn-strike', faceUp: false }] }, opp: { hand: ['gemini-elf'], extra: ['link-spider'], fillDeck: OPP_DECK } }), opp({ move: 'Normal Summon Gemini Elf' }, { move: /Link Summon Link Spider/ }));
    expectEq(p.s.window?.kind, 'summon', 'the Link Summon can be negated');
    expectContains(gyNames(p.s, 1), 'Gemini Elf', 'the materials were already used');
    p = play(p, 'Solemn Strike (Set)');
    expectEq(fieldNames(p.s, 1), [], 'Link Spider destroyed, Gemini Elf used as material');
    expectEq(p.s.players[0].lp, 6500);
  } },
  { id: 'dd-crow', group: `${G}: Hand traps`, name: "D.D. Crow banishes a card from the opponent's GY", run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dd-crow'] }, opp: { gy: ['apophis-the-serpent'], fillDeck: OPP_DECK } }));
    p = play(p, 'D.D. Crow', 'Apophis the Serpent');
    expectContains(banishedNames(p.s, 1), 'Apophis the Serpent');
  } },
];
