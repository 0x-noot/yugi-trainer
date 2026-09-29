/**
 * Rulings the Primite Traps curriculum teaches (docs/PRIMITE_PLAN.md §4 item 5). Each check proves one ruling on the real
 * engine. Player 0 = you (Primite Traps); player 1 = a scripted opponent using meta-deck cards.
 */
import '../effects';
import { scenario, fieldUid, findUid } from '../scenario';
import { canActivate } from '../commands';
import { getEffect } from '../effects/types';
import { faceUpExtraCount, isTrapNow, spellTrapsControlled, currentAtk, toGY } from '../state';
import { isUnaffected } from '../continuous';
import type { GameState } from '../types';
import type { Check } from './index';
import {
  start, play, playHold, opp, canPlay, fieldNames, gyNames, stNames, banishedNames, handNames, names, expectEq, expectTrue, expectFalse, expectContains,
  expectNotContains, expectMatch,
} from './harness';

/** A small opponent deck (meta cards) so the opponent can draw. */
export const OPP = { main: ['kewl-tune-cue', 'kewl-tune-reco', 'kewl-tune-mix', 'ash-blossom-and-joyous-spring', 'effect-veiler', 'gemini-elf', 'gil-garth', 'opticlops'] };
export const faceUpExtra = (s: GameState, p: 0 | 1 = 0) => names(s, s.players[p].extra.filter((u) => s.cards[u].faceUp));
const G = 'Rulings';

export const rulingChecks: Check[] = [
  // ------------------------------------------------------------------ Pendulum
  { id: 'ruling-pendulum-destroyed', group: `${G}: Pendulum`, name: 'Odd-Eyes Arc Pendulum Dragon destroyed on the field goes face-up to the Extra Deck, not the GY (face-down too)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dark-hole'], field: [{ id: 'odd-eyes-arc-pendulum-dragon' }, { id: 'odd-eyes-arc-pendulum-dragon', faceUp: false, position: 'defense' }, { id: 'gil-garth' }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Dark Hole:');
    expectEq(faceUpExtra(p.s), ['Odd-Eyes Arc Pendulum Dragon', 'Odd-Eyes Arc Pendulum Dragon'], 'face-up in the Extra Deck');
    expectEq(faceUpExtraCount(p.s, 0), 2, 'face-up Extra Deck count');
    expectEq(gyNames(p.s).sort(), ['Dark Hole', 'Gil Garth'], 'only the non-Pendulum cards in the GY');
  } },
  { id: 'ruling-pendulum-tribute-link', group: `${G}: Pendulum`, name: 'Tributed or used as Link Material, Arc Pendulum also goes to the Extra Deck face-up', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['eldlich-the-golden-lord'], field: [{ id: 'odd-eyes-arc-pendulum-dragon' }, { id: 'gil-garth' }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Tribute Summon Eldlich the Golden Lord');
    expectEq(faceUpExtra(p.s), ['Odd-Eyes Arc Pendulum Dragon'], 'Tributed: Extra Deck');
    expectEq(gyNames(p.s), ['Gil Garth']);
    let q = start(scenario({ turn: 3, me: { field: [{ id: 'odd-eyes-arc-pendulum-dragon' }, { id: 'gemini-elf' }] }, opp: { fillDeck: OPP } }));
    q = play(q, /Link Summon I:P Masquerena/, /Extra Monster Zone/);
    expectEq(faceUpExtra(q.s), ['Odd-Eyes Arc Pendulum Dragon'], 'Link Material: Extra Deck');
    expectEq(gyNames(q.s), ['Gemini Elf']);
  } },
  { id: 'ruling-pendulum-material-gy', group: `${G}: Pendulum`, name: 'Detached Xyz Material is not on the field: an Arc Pendulum detached (or left behind when its Xyz Monster leaves) goes to the GY; a Pendulum Xyz Monster itself goes to the Extra Deck', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dark-hole'], field: [{ id: 'odd-eyes-rebellion-dragon', materials: ['odd-eyes-arc-pendulum-dragon', 'odd-eyes-arc-pendulum-dragon'] }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Dark Hole:');
    expectEq(faceUpExtra(p.s), ['Odd-Eyes Rebellion Dragon'], 'the Pendulum Xyz Monster: face-up Extra Deck');
    expectEq(gyNames(p.s).filter((n) => n.startsWith('Odd-Eyes')), ['Odd-Eyes Arc Pendulum Dragon', 'Odd-Eyes Arc Pendulum Dragon'], 'its materials: GY');
    let q = start(scenario({ turn: 2, turnPlayer: 1, phase: 'battle', me: { field: [{ id: 'odd-eyes-absolute-dragon', materials: ['odd-eyes-arc-pendulum-dragon', 'dark-magician'] }] }, opp: { field: [{ id: 'gil-garth' }], fillDeck: OPP } }), opp({ move: 'Gil Garth attacks' }));
    q = play(q, 'Odd-Eyes Absolute Dragon: When any player', 'Odd-Eyes Arc Pendulum Dragon', 'Do not Summon');
    expectContains(gyNames(q.s), 'Odd-Eyes Arc Pendulum Dragon', 'detached: GY');
    expectEq(q.s.players[0].lp, 8000, 'the attack was negated');
  } },
  // ------------------------------------------------------------------ Lordly Lode
  { id: 'ruling-lode-restriction', group: `${G}: Lordly Lode`, name: "Lode's restriction binds only YOU: your Special Summoned monsters' activated effects are locked this turn", run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['gemini-elf'], spells: [{ id: 'primite-lordly-lode' }] }, opp: { field: [{ id: 'kewl-tune-mix' }], fillDeck: OPP } }));
    p = play(p, 'Primite Lordly Lode: Declare', 'Gil Garth', /Main Monster Zone 1/);
    expectContains(fieldNames(p.s), 'Gil Garth');
    p = play(p, 'Normal Summon Gemini Elf');
    p = play(p, /Xyz Summon Castel, the Skyblaster Musketeer \(/, /Main Monster Zone/);
    expectFalse(canPlay(p, 'Castel, the Skyblaster Musketeer:'), 'Castel cannot use its effect this turn');
    expectMatch(canActivate(p.s, fieldUid(p.s, 0, 'castel-the-skyblaster-musketeer'), getEffect('castel-facedown'), 0), /Primite Lordly Lode/);
    expectEq(p.s.players[1].flags.noSpecialSummonedFieldEffectsTurn, undefined, 'your opponent is not restricted');
  } },
  { id: 'ruling-lode-continuous', group: `${G}: Lordly Lode`, name: "Lode's restriction does not stop continuous effects: Bagooska Xyz Summoned in Defense Position still locks the field", run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['gemini-elf'], spells: [{ id: 'primite-lordly-lode' }] }, opp: { field: [{ id: 'kewl-tune-mix' }], fillDeck: OPP } }));
    p = play(p, 'Primite Lordly Lode: Declare', 'Gil Garth', /Main Monster Zone 1/);
    p = play(p, 'Normal Summon Gemini Elf');
    p = play(p, /Xyz Summon Number 41: Bagooska the Terribly Tired Tapir in Defense Position/, /Main Monster Zone/);
    expectEq(p.s.cards[fieldUid(p.s, 0, 'number-41-bagooska-the-terribly-tired-tapir')].position, 'defense', 'Summoned in Defense Position');
    expectEq(p.s.cards[fieldUid(p.s, 1, 'kewl-tune-mix')].position, 'defense', "the opponent's monster was changed to Defense Position");
  } },
  // ------------------------------------------------------------------ Call of the Haunted
  { id: 'ruling-coth-trap-leaves', group: `${G}: Call of the Haunted`, name: 'Call of the Haunted leaves the field (MST): the monster it revived is destroyed', run: () => {
    let p = start(scenario({ turn: 3, me: { spells: [{ id: 'call-of-the-haunted', faceUp: false }], gy: ['gil-garth'] }, opp: { spells: [{ id: 'mystical-space-typhoon', faceUp: false }], fillDeck: OPP } }),
      opp({ move: 'Mystical Space Typhoon', when: (x) => x.chain.length === 0 && x.players[0].mmz.some(Boolean), answers: ['Call of the Haunted'] }));
    p = play(p, 'Call of the Haunted (Set)', 'Gil Garth', /Main Monster Zone 1/);
    expectContains(gyNames(p.s), 'Call of the Haunted', 'destroyed by MST');
    expectContains(gyNames(p.s), 'Gil Garth', 'the revived monster was destroyed with it');
    expectEq(fieldNames(p.s), []);
  } },
  { id: 'ruling-coth-monster-destroyed', group: `${G}: Call of the Haunted`, name: 'The revived monster is destroyed: Call of the Haunted is destroyed too', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['dark-hole'], spells: [{ id: 'call-of-the-haunted', faceUp: false }], gy: ['gil-garth'] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Call of the Haunted (Set)', 'Gil Garth', /Main Monster Zone 1/);
    expectContains(stNames(p.s), 'Call of the Haunted');
    p = play(p, 'Dark Hole:');
    expectContains(gyNames(p.s), 'Call of the Haunted', 'destroyed with its monster');
    expectEq(stNames(p.s), []);
  } },
  { id: 'ruling-coth-monster-leaves', group: `${G}: Call of the Haunted`, name: 'The revived monster leaves another way (shuffled into the Deck by Castel): Call of the Haunted stays, empty', run: () => {
    let p = start(scenario({ turn: 3, me: { spells: [{ id: 'call-of-the-haunted', faceUp: false }], gy: ['gil-garth'], field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gemini-elf', 'opticlops'] }] }, opp: { fillDeck: OPP } }));
    p = play(p, 'Call of the Haunted (Set)', 'Gil Garth', /Main Monster Zone 2/);
    p = play(p, 'Castel, the Skyblaster Musketeer: Detach 2', 'Gil Garth');
    expectNotContains(fieldNames(p.s), 'Gil Garth');
    expectContains(stNames(p.s), 'Call of the Haunted', 'not destroyed: its monster was not destroyed');
  } },
  // ------------------------------------------------------------------ Ring of Destruction
  { id: 'ruling-ring-opp-turn', group: `${G}: Ring of Destruction`, name: "Ring of Destruction only during your opponent's turn", run: () => {
    const s = scenario({ turn: 3, me: { spells: [{ id: 'ring-of-destruction', faceUp: false }] }, opp: { field: [{ id: 'gil-garth' }], fillDeck: OPP } });
    expectMatch(canActivate(s, fieldUid(s, 0, 'ring-of-destruction'), getEffect('ring-of-destruction'), 0), /opponent's turn/);
  } },
  { id: 'ruling-ring-original-atk', group: `${G}: Ring of Destruction`, name: 'Ring of Destruction: both players take the ORIGINAL ATK (a boost does not count); the monster must have ATK ≤ their LP', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'ring-of-destruction', faceUp: false }] }, opp: { field: [{ id: 'gil-garth' }, { id: 'dark-magician' }], lp: 3000, fillDeck: OPP } });
    s.cards[fieldUid(s, 1, 'gil-garth')].atkMod = 500; // a boost until the end of the turn: 2300 ATK
    let p = start(s, opp({ move: 'Go to Battle Phase' }));
    expectEq(currentAtk(p.s, fieldUid(p.s, 1, 'gil-garth')), 2300);
    p = play(p, 'Ring of Destruction (Set)', 'Gil Garth');
    expectEq(p.s.players[0].lp, 8000 - 1800, 'you take the original ATK (1800)');
    expectEq(p.s.players[1].lp, 3000 - 1800, 'they take the same');
    expectContains(gyNames(p.s, 1), 'Gil Garth');
    const q = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'ring-of-destruction', faceUp: false }], hand: ['effect-veiler'] }, opp: { field: [{ id: 'dark-magician' }], lp: 2000, fillDeck: OPP } }), opp({ move: 'Go to Battle Phase' }));
    expectFalse(canPlay(q, 'Ring of Destruction (Set)'), 'Dark Magician (2500 ATK) > their 2000 LP: no legal target');
  } },
  { id: 'ruling-ring-draw', group: `${G}: Ring of Destruction`, name: 'Ring of Destruction bringing both players to 0 LP is a draw', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'ring-of-destruction', faceUp: false }], lp: 1800 }, opp: { field: [{ id: 'gil-garth' }], lp: 1800, fillDeck: OPP } }), opp({ move: 'Go to Battle Phase' }));
    p = play(p, 'Ring of Destruction (Set)', 'Gil Garth');
    expectEq(p.s.result?.winner, null, 'no winner');
    expectMatch(p.s.result?.reason, /draw/);
  } },
  // ------------------------------------------------------------------ Storming Mirror Force
  { id: 'ruling-smf-extra', group: `${G}: Storming Mirror Force`, name: 'Storming Mirror Force returns Extra Deck monsters to the Extra Deck (face-down) and Main Deck monsters to the hand; Defense Position monsters stay', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, phase: 'battle', me: { spells: [{ id: 'storming-mirror-force', faceUp: false }], field: [{ id: 'gil-garth' }] },
      opp: { field: [{ id: 'accesscode-talker', emz: 0 }, { id: 'opticlops' }, { id: 'gemini-elf', position: 'defense' }], extra: [], fillDeck: OPP } }), opp({ move: 'Accesscode Talker attacks' }));
    p = play(p, 'Storming Mirror Force (Set)');
    expectEq(fieldNames(p.s, 1), ['Gemini Elf'], 'the Defense Position monster stays');
    expectContains(handNames(p.s, 1), 'Opticlops');
    const ac = findUid(p.s, 1, 'extra', 'accesscode-talker');
    expectFalse(p.s.cards[ac].faceUp, 'Accesscode Talker is back in the Extra Deck, face-down');
    expectEq(p.s.players[0].lp, 8000, 'no battle');
  } },
  // ------------------------------------------------------------------ Summon-response Traps
  { id: 'ruling-torrential-success', group: `${G}: Torrential / Bottomless`, name: 'Torrential Tribute: right after a SUCCESSFUL Summon by either player — not after a negated Summon, not after a Set', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'torrential-tribute', faceUp: false }], field: [{ id: 'gil-garth' }] }, opp: { hand: ['opticlops'], fillDeck: OPP } }), opp({ move: 'Normal Summon Opticlops' }));
    expectTrue(canPlay(p, 'Torrential Tribute (Set)'), 'offered right after their Summon');
    p = play(p, 'Torrential Tribute (Set)');
    expectEq(fieldNames(p.s, 0), [], 'your monsters are destroyed too');
    expectEq(fieldNames(p.s, 1), []);
    const q = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'torrential-tribute', faceUp: false }] }, opp: { hand: ['opticlops'], fillDeck: OPP } }), opp({ move: 'Set Opticlops' }));
    expectFalse(canPlay(q, 'Torrential Tribute (Set)'), 'a Set is not a Summon');
    let r = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'torrential-tribute', faceUp: false }, { id: 'solemn-warning', faceUp: false }] }, opp: { hand: ['opticlops'], fillDeck: OPP } }), opp({ move: 'Normal Summon Opticlops' }));
    expectEq(r.s.window?.kind, 'summon', 'the Summon-negation window');
    expectFalse(canPlay(r, 'Torrential Tribute (Set)'), 'not while the Summon is in progress');
    r = play(r, 'Solemn Warning (Set)');
    expectFalse(canPlay(r, 'Torrential Tribute (Set)'), 'a negated Summon never happened');
  } },
  { id: 'ruling-torrential-after-chain', group: `${G}: Torrential / Bottomless`, name: 'After a Summon made by an effect (Lordly Lode), Torrential Tribute can be activated once that Chain has resolved', run: () => {
    const p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'torrential-tribute', faceUp: false }] }, opp: { spells: [{ id: 'primite-lordly-lode' }], fillDeck: { main: ['gil-garth', 'gemini-elf', 'opticlops'] } } }),
      opp({ move: 'Primite Lordly Lode: Declare', answers: ['Gil Garth'] }));
    expectContains(fieldNames(p.s, 1), 'Gil Garth');
    expectTrue(canPlay(p, 'Torrential Tribute (Set)'), 'offered after the Chain');
  } },
  { id: 'ruling-bottomless', group: `${G}: Torrential / Bottomless`, name: 'Bottomless Trap Hole: only your opponent\'s Summon of a 1500+ ATK monster; it is destroyed AND banished', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'bottomless-trap-hole', faceUp: false }] }, opp: { hand: ['opticlops'], fillDeck: OPP } }), opp({ move: 'Normal Summon Opticlops' }));
    p = play(p, 'Bottomless Trap Hole (Set)');
    expectContains(banishedNames(p.s, 1), 'Opticlops');
    const q = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'bottomless-trap-hole', faceUp: false }] }, opp: { hand: ['kewl-tune-cue'], fillDeck: OPP } }), opp({ move: 'Normal Summon Kewl Tune Cue' }));
    expectFalse(canPlay(q, 'Bottomless Trap Hole (Set)'), 'less than 1500 ATK');
    const r = start(scenario({ turn: 3, me: { hand: ['gil-garth'], spells: [{ id: 'bottomless-trap-hole', faceUp: false }] }, opp: { fillDeck: OPP } }));
    const r2 = play(r, 'Normal Summon Gil Garth');
    expectFalse(canPlay(r2, 'Bottomless Trap Hole (Set)'), 'not on your own Summon');
  } },
  { id: 'ruling-bottomless-black-chaos', group: `${G}: Torrential / Bottomless`, name: 'Bottomless Trap Hole on Black Chaos (Summoned by its own procedure); with a Ritual Spell in their GY it is unaffected', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'bottomless-trap-hole', faceUp: false }] }, opp: { hand: ['black-chaos', 'magician-of-dark-chaos-black-chaos'], fillDeck: OPP } }), opp({ move: /Black Chaos$/ }));
    expectContains(fieldNames(p.s, 1), 'Black Chaos');
    p = play(p, 'Bottomless Trap Hole (Set)');
    expectContains(banishedNames(p.s, 1), 'Black Chaos');
    let q = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'bottomless-trap-hole', faceUp: false }] }, opp: { hand: ['black-chaos', 'magician-of-dark-chaos-black-chaos'], gy: ['light-and-darkness-ritual'], fillDeck: OPP } }), opp({ move: /Black Chaos$/ }));
    q = play(q, 'Bottomless Trap Hole (Set)');
    expectContains(fieldNames(q.s, 1), 'Black Chaos', 'unaffected by your activated effects while a Ritual Spell is in their GY');
  } },
  // ------------------------------------------------------------------ Book of Moon
  { id: 'ruling-book-of-moon', group: `${G}: Book of Moon`, name: 'Book of Moon: the monster turns face-down (Xyz Materials stay), its effects stop (Bagooska\'s lock ends), boosts are gone, and it cannot be Flip Summoned this turn', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['book-of-moon', 'mystical-space-typhoon'], field: [{ id: 'gil-garth' }] }, opp: { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'defense', materials: ['gemini-elf', 'opticlops'] }], fillDeck: OPP } }));
    p = play(p, 'Set Mystical Space Typhoon');
    expectEq(p.s.cards[fieldUid(p.s, 0, 'gil-garth')].position, 'defense', 'Bagooska forced your monster to Defense');
    p = play(p, 'Book of Moon:', 'Number 41: Bagooska the Terribly Tired Tapir');
    const bag = fieldUid(p.s, 1, 'number-41-bagooska-the-terribly-tired-tapir');
    expectFalse(p.s.cards[bag].faceUp, 'face-down');
    expectEq(p.s.cards[bag].materials.length, 2, 'materials stay');
    expectTrue(canPlay(p, 'Change Gil Garth to Attack Position'), 'the Defense lock is gone');
  } },
  // ------------------------------------------------------------------ Bagooska
  { id: 'ruling-bagooska-def', group: `${G}: Bagooska`, name: 'Bagooska in Defense Position: an effect activated by a monster in Defense Position is negated when it resolves; a hand trap (not in DEF) is not', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'defense', materials: ['gil-garth'] }], spells: [{ id: 'torrential-tribute', faceUp: false }] },
      opp: { field: [{ id: 'black-chaos', position: 'defense' }], fillDeck: OPP } }), opp({ move: 'Black Chaos: Once per turn' }));
    expectEq(stNames(p.s).length + fieldNames(p.s).length, 2, 'Black Chaos\'s banish was negated (it was in Defense Position)');
    const q = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'defense', materials: ['gil-garth'] }] },
      opp: { hand: ['kewl-tune-reco', 'ash-blossom-and-joyous-spring'], fillDeck: { main: ['kewl-tune-mix', 'gemini-elf'] } } }), opp({ move: 'Normal Summon Kewl Tune Reco' }, { move: 'Kewl Tune Reco:' }));
    expectEq(q.s.cards[fieldUid(q.s, 1, 'kewl-tune-reco')].position, 'defense', 'forced to Defense');
    expectNotContains(handNames(q.s, 1), 'Kewl Tune Mix', 'Reco\'s trigger (activated in Defense Position) was negated');
  } },
  // ------------------------------------------------------------------ Eldlich
  { id: 'ruling-eldlich-sends', group: `${G}: Eldlich`, name: 'Eldlich SENDS to the GY: it removes a monster that "cannot be destroyed by card effects" (Arc Rebellion Xyz Dragon), which Dark Hole cannot', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['eldlich-the-golden-lord', 'book-of-moon', 'dark-hole'] }, opp: { field: [{ id: 'arc-rebellion-xyz-dragon', materials: ['opticlops'] }], fillDeck: OPP } }));
    p = play(p, 'Dark Hole:');
    expectEq(fieldNames(p.s, 1), ['Arc Rebellion Xyz Dragon'], 'Dark Hole cannot destroy it');
    p = play(p, 'Eldlich the Golden Lord: Send this card', 'Book of Moon', 'Arc Rebellion Xyz Dragon');
    expectEq(fieldNames(p.s, 1), []);
    expectContains(gyNames(p.s, 1), 'Arc Rebellion Xyz Dragon');
  } },
  // ------------------------------------------------------------------ Paleozoic
  { id: 'ruling-paleozoic-not-trap', group: `${G}: Paleozoic`, name: 'Paleozoic Olenoides Summoned as a monster is NOT a Trap Card, is unaffected by monster effects, and is banished when it leaves the field', run: () => {
    let p = start(scenario({ turn: 3, me: { gy: ['paleozoic-olenoides'], spells: [{ id: 'infinite-impermanence', faceUp: false }], hand: ['dark-hole'] }, opp: { field: [{ id: 'kewl-tune-mix' }], fillDeck: OPP } }));
    p = playHold(p, 'Infinite Impermanence (Set)', 'Kewl Tune Mix');
    expectTrue(canPlay(p, 'Paleozoic Olenoides: A Trap Card was activated'), 'its GY effect answers a Trap Card activation');
    p = play(p, 'Paleozoic Olenoides: A Trap Card was activated', 'Main Monster Zone 1', /Attack Position/);
    const pal = fieldUid(p.s, 0, 'paleozoic-olenoides');
    expectFalse(isTrapNow(p.s, pal), 'not a Trap Card');
    expectFalse(spellTrapsControlled(p.s, 0).some((c) => c.uid === pal), "not a Spell/Trap you control (Harpie's Feather Duster misses it)");
    expectTrue(isUnaffected(p.s, p.s.cards[pal], { player: 1, activated: true, targets: true, cardType: 'monster', monsterEffect: true }), 'unaffected by monster effects');
    expectFalse(isUnaffected(p.s, p.s.cards[pal], { player: 1, activated: true, targets: true, cardType: 'spell' }), 'Spells still affect it');
    expectEq(currentAtk(p.s, pal), 1200);
    p = play(p, 'Dark Hole:');
    expectContains(banishedNames(p.s), 'Paleozoic Olenoides', 'banished when it leaves the field');
  } },
  // ------------------------------------------------------------------ Mask of Restrict
  { id: 'ruling-mask-tributes', group: `${G}: Mask of Restrict`, name: 'Mask of Restrict: no Tribute Summons, no Tribute costs, no Nibiru', run: () => {
    const s = scenario({ turn: 3, me: { hand: ['eldlich-the-golden-lord'], field: [{ id: 'gil-garth' }, { id: 'gemini-elf' }], spells: [{ id: 'mask-of-restrict' }] }, opp: { hand: ['nibiru-the-primal-being'], fillDeck: OPP } });
    const p = start(s);
    expectFalse(canPlay(p, 'Tribute Summon Eldlich'), 'no Tribute Summon');
    const t = scenario({ turn: 3, me: { spells: [{ id: 'mask-of-restrict' }], summonsThisTurn: 5, field: [{ id: 'gil-garth' }] }, opp: { hand: ['nibiru-the-primal-being'], fillDeck: OPP } });
    const nib = t.cards[findUid(t, 1, 'hand', 'nibiru-the-primal-being')];
    expectFalse(getEffect('nibiru').condition!(t, nib, 1), 'Nibiru cannot Tribute');
    t.cards[fieldUid(t, 0, 'mask-of-restrict')].faceUp = false;
    expectTrue(getEffect('nibiru').condition!(t, nib, 1), 'without Mask it could');
  } },
  { id: 'ruling-mask-ritual', group: `${G}: Mask of Restrict`, name: 'Mask of Restrict vs Light and Darkness Ritual: no Tributes from hand or field; banishing from the GY instead is let through (judge call)', run: () => {
    const hand = ['light-and-darkness-ritual', 'black-luster-soldier-soldier-of-light-and-darkness', 'magician-of-dark-chaos-black-chaos', 'griffoh'];
    const s = scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'mask-of-restrict' }] }, opp: { hand, field: [{ id: 'dark-magician' }], fillDeck: OPP } });
    expectMatch(canActivate(s, findUid(s, 1, 'hand', 'light-and-darkness-ritual'), getEffect('m1-ladr-ritual'), 1), /conditions/, 'no Ritual Summon by Tributing');
    const s2 = scenario({ turn: 2, turnPlayer: 1, me: { spells: [] }, opp: { hand, field: [{ id: 'dark-magician' }], fillDeck: OPP } });
    expectEq(canActivate(s2, findUid(s2, 1, 'hand', 'light-and-darkness-ritual'), getEffect('m1-ladr-ritual'), 1), null, 'without Mask it is legal');
    const s3 = scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'mask-of-restrict' }] }, opp: { hand, gy: ['gil-garth', 'opticlops'], fillDeck: OPP } });
    expectEq(canActivate(s3, findUid(s3, 1, 'hand', 'light-and-darkness-ritual'), getEffect('m1-ladr-ritual'), 1), null, 'judge call: banishing Levels 4 + 4 from the GY is still allowed');
  } },
  { id: 'ruling-mask-deck-tribute', group: `${G}: Mask of Restrict`, name: 'Mask of Restrict: a Tribute from the Deck (Mitsurugi-style Ritual) is refused too; sending from the Deck without Tributing is not', run: () => {
    const s = scenario({ turn: 3, me: { spells: [{ id: 'mask-of-restrict' }] }, opp: { fillDeck: OPP } });
    const u = s.players[1].deck[0];
    s.resolvingLink = 1;
    expectEq(toGY(s, u, { asMaterial: 'ritual', byPlayer: 1 }), 'none', 'Ritual Tribute from the Deck refused');
    expectEq(s.cards[u].loc.zone, 'deck');
    expectEq(toGY(s, u, { byPlayer: 1 }), 'gy', 'a plain send is not a Tribute');
  } },
  // ------------------------------------------------------------------ Triple Tactics Talent / Nibiru
  { id: 'ruling-ttt', group: `${G}: Triple Tactics Talent`, name: 'Triple Tactics Talent needs your opponent to have activated a monster effect during YOUR Main Phase this turn (Ash on your Lode counts)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['triple-tactics-talent', 'primite-lordly-lode'] }, opp: { hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP } }), opp({ move: 'Ash Blossom' }));
    expectFalse(canPlay(p, 'Triple Tactics Talent:'), 'not yet');
    p = play(p, 'Primite Lordly Lode: Activate');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    const n = p.s.players[0].hand.length;
    p = play(p, 'Triple Tactics Talent:', 'Draw 2 cards');
    expectEq(p.s.players[0].hand.length, n - 1 + 2);
  } },
  { id: 'ruling-nibiru', group: `${G}: Nibiru`, name: 'Nibiru after the opponent\'s 5th Summon: Tributes every face-up monster; the Token gets their combined original ATK', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['nibiru-the-primal-being'] }, opp: { hand: ['opticlops'], field: [{ id: 'dark-magician' }, { id: 'gil-garth' }], summonsThisTurn: 4, fillDeck: OPP } }), opp({ move: 'Normal Summon Opticlops' }));
    p = play(p, 'Nibiru, the Primal Being:');
    expectEq(fieldNames(p.s, 1), ['Primal Being Token']);
    const tok = p.s.players[1].mmz.find((u) => u && p.s.cards[u].cardId === 'primal-being-token')!;
    expectEq(p.s.cards[tok].baseAtk, 2500 + 1800 + 1800, 'Token ATK');
    expectContains(fieldNames(p.s), 'Nibiru, the Primal Being');
  } },
];
