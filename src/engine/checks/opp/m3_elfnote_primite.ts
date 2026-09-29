/**
 * M3 Elfnote AI versus Primite Traps' real threats (docs/PRIMITE_PLAN.md §3): Castel (the AI used to ignore it), Book of
 * Moon (targeted quick removal), the Bagooska Defense lock, Mask of Restrict, and attack declarations into Set cards.
 * Player 0 = you, player 1 = the Elfnote AI.
 */
import '../../effects';
import { scenario } from '../../scenario';
import { policyFromAI } from '../../driver';
import { metaDeck } from '../../../cards/decks';
import { elfnoteAI } from '../../../opponents/m3_elfnote/ai';
import { oppCardValue } from '../../../opponents/m3_elfnote/know';
import type { Check } from '../index';
import { start, play, gyNames, expectEq, expectTrue, expectFalse, expectContains } from '../harness';
import { drive, activated, negatedFieldEffects, attacks, passUntilQuiet } from './primite_helpers';

const G = 'M3: Elfnote: vs Primite Traps';
const M3 = metaDeck('M3').deck;
const AI = () => policyFromAI(elfnoteAI);
const HT = ['ash-blossom-and-joyous-spring', 'ghost-belle-and-haunted-mansion', 'effect-veiler'];

export const checks: Check[] = [
  { id: 'm3-pt-castel-crystal-wing', group: G, name: 'Castel\'s face-down effect on your turn: Crystal Wing negates it and destroys Castel (Castel is a real threat to the AI now)', run: () => {
    const s0 = scenario({ turn: 2, me: { fillDeck: true, field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gil-garth', 'opticlops'] }, { id: 'odd-eyes-arc-pendulum-dragon' }] },
      opp: { field: [{ id: 'crystal-wing-synchro-dragon', zone: 1 }], fillDeck: M3 } });
    const castel = s0.players[0].mmz.find((u) => u && s0.cards[u].cardId === 'castel-the-skyblaster-musketeer')!;
    const arc = s0.players[0].mmz.find((u) => u && s0.cards[u].cardId === 'odd-eyes-arc-pendulum-dragon')!;
    expectTrue(oppCardValue(s0, castel) > oppCardValue(s0, arc), 'Castel (with materials) is valued above a 2700 Normal Monster');
    let p = start(s0, AI());
    p = play(p, 'Castel, the Skyblaster Musketeer: Detach 1', 'Gil Garth', 'Crystal Wing Synchro Dragon');
    p = passUntilQuiet(p);
    expectTrue(activated(p.s, 'm3-crystal-wing'), 'Crystal Wing answered Castel');
    expectContains(gyNames(p.s, 0), 'Castel, the Skyblaster Musketeer');
    expectTrue(p.s.cards[p.s.players[1].mmz[1]!].faceUp, 'Crystal Wing stays face-up');
  } },
  { id: 'm3-pt-book-of-moon-dawn', group: G, name: 'Book of Moon on F.A. Dawn Dragster: it negates the Quick-Play Spell and destroys it', run: () => {
    let p = start(scenario({ turn: 2, me: { fillDeck: true, hand: ['book-of-moon'] }, opp: { field: [{ id: 'fa-dawn-dragster', zone: 1 }], fillDeck: M3 } }), AI());
    p = play(p, 'Book of Moon', 'F.A. Dawn Dragster');
    p = passUntilQuiet(p);
    expectTrue(activated(p.s, 'm3-dawn-negate'), 'Dawn Dragster answered Book of Moon');
    expectContains(gyNames(p.s, 0), 'Book of Moon');
    expectTrue(p.s.cards[p.s.players[1].mmz[1]!].faceUp, 'Dawn Dragster stays face-up');
  } },
  { id: 'm3-pt-bagooska-santa', group: G, name: 'Bagooska Defense lock (going second, Santa Claws sided in): Santa Claws Tributes Bagooska first, then Lucina\'s search resolves', run: () => {
    const s = drive(scenario({ turn: 2, turnPlayer: 1, me: { fillDeck: true, field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', zone: 2, position: 'defense', materials: ['gil-garth', 'gemini-elf'] }] },
      opp: { hand: ['santa-claws', 'elfnote-lucina', 'mulcharmy-fuwalos', ...HT], fillDeck: M3 } }), elfnoteAI, (x) => x.turn >= 3);
    expectContains(gyNames(s, 0), 'Number 41: Bagooska the Terribly Tired Tapir', 'Bagooska Tributed');
    const santa = s.events.findIndex((e) => e.t === 'activate' && e.player === 1 && e.effectId === 'm3-santa-claws');
    const firstMonsterEffect = s.events.findIndex((e) => e.t === 'activate' && e.player === 1 && e.effectId !== 'm3-santa-claws' && e.cardType === 'monster' && e.fromZone !== 'hand');
    expectTrue(santa >= 0 && (firstMonsterEffect < 0 || santa < firstMonsterEffect), 'Santa Claws before any on-field monster effect');
    expectEq(negatedFieldEffects(s), 0, 'nothing negated by the lock');
  } },
  { id: 'm3-pt-bagooska-no-waste', group: G, name: 'Bagooska lock with no answer: the AI activates no on-field monster effect into it, ends its turn legally', run: () => {
    const s = drive(scenario({ turn: 1, turnPlayer: 1, me: { fillDeck: true, field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', zone: 2, position: 'defense', materials: ['gil-garth'] }] },
      opp: { hand: ['elfnote-lucina', 'medius-the-pure', 'mulcharmy-fuwalos', ...HT.slice(0, 2)], fillDeck: M3 } }), elfnoteAI, (x) => x.turn >= 2);
    expectEq(negatedFieldEffects(s), 0, 'nothing negated by the lock');
    expectEq(s.turn, 2, 'the AI ended its turn');
  } },
  { id: 'm3-pt-mask', group: G, name: 'Mask of Restrict: Line 1 plays without any Tribute (no illegal move); Synchro Summons still happen', run: () => {
    const s = drive(scenario({ turn: 1, turnPlayer: 1, me: { fillDeck: true, spells: [{ id: 'mask-of-restrict' }] }, opp: { hand: ['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], fillDeck: M3 } }), elfnoteAI, (x) => x.turn >= 2);
    expectFalse(s.events.some((e) => e.t === 'toGY' && e.asMaterial === 'tribute'), 'nothing Tributed');
    expectTrue(s.events.some((e) => e.t === 'summon' && e.player === 1 && e.kind === 'synchro'), 'Synchro Summons still happen');
    expectEq(s.turn, 2);
  } },
  { id: 'm3-pt-cylinder', group: G, name: 'Magic Cylinder risk: at 2000 LP Crystal Wing (3000) does not attack directly into your live Set card; without the Set card it does', run: () => {
    const board = (sets: boolean) => scenario({ turn: 3, turnPlayer: 1, me: { fillDeck: true, spells: sets ? [{ id: 'magic-cylinder', faceUp: false }] : [] },
      opp: { lp: 2000, field: [{ id: 'crystal-wing-synchro-dragon', zone: 1 }], fillDeck: M3 } });
    expectEq(attacks(drive(board(true), elfnoteAI, (x) => x.turn >= 4)).length, 0, 'no attack into a lethal Magic Cylinder');
    expectEq(attacks(drive(board(false), elfnoteAI, (x) => x.turn >= 4)).length, 1, 'with no Set card it attacks');
  } },
];
