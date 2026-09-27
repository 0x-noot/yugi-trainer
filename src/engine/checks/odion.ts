/** One or more regression checks per Odion card (Main, Extra, Side and the optional upgrades). */
import '../effects';
import { scenario, fieldUid, findUid } from '../scenario';
import { canActivate, apply } from '../commands';
import { legalMoves } from '../legal';
import { getEffect } from '../effects/types';
import { currentAtk, currentName, isNormalMonsterNow } from '../state';
import { summonForbidden } from '../continuous';
import type { Check } from './index';
import { start, play, playHold, opp, canPlay, fieldNames, gyNames, handNames, stNames, banishedNames, expectEq, expectTrue, expectFalse, expectContains, expectNotContains, expectMatch } from './harness';

const OPP_DECK = { main: ['gemini-elf', 'gemini-elf', 'angel-trumpeter', 'terraforming', 'treasures-of-the-kings', 'the-man-with-the-mark', 'solemn-warning', 'dominus-purge', 'embodiment-of-apophis', 'apophis-the-serpent'] };
const G = 'Odion cards';

export const odionChecks: Check[] = [
  // ------------------------------------------------------------------ Treasures / Temple / The Man with the Mark
  { id: 'treasures', group: `${G}: Temple`, name: 'Treasures of the Kings: Set an Apophis Trap on activation, becomes "Temple of the Kings", searches The Man with the Mark with 2 Set cards', run: () => {
    let p = start(scenario({ me: { hand: ['treasures-of-the-kings', 'solemn-warning', 'treasures-of-the-kings'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Treasures of the Kings: Activate', 'Apophis the Serpent');
    expectEq(currentName(p.s, p.s.players[0].field!), 'Temple of the Kings', 'name in the Field Zone');
    expectContains(stNames(p.s), 'Apophis the Serpent');
    expectFalse(canPlay(p, 'Temple of the Kings: You have 2+'), 'only 1 Set card so far');
    p = play(p, 'Set Solemn Warning');
    p = play(p, 'Temple of the Kings: You have 2+', 'The Man with the Mark');
    expectContains(handNames(p.s), 'The Man with the Mark');
    const t2 = findUid(p.s, 0, 'hand', 'treasures-of-the-kings');
    expectMatch(canActivate(p.s, t2, getEffect('treasures-activate'), 0), /only activate 1 "Treasures of the Kings" per turn/);
  } },
  { id: 'man-with-mark', group: `${G}: Temple`, name: 'The Man with the Mark: Normal Summon, take Verdict of Anubis from the Deck (add or send)', run: () => {
    let p = start(scenario({ me: { hand: ['the-man-with-the-mark'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned', 'Verdict of Anubis', 'Add it to your hand');
    expectContains(handNames(p.s), 'Verdict of Anubis');
    p = play(p, 'Go to Main Phase 2');
    expectFalse(canPlay(p, 'The Man with the Mark: Normal'), 'hard once per turn');
  } },
  { id: 'man-with-mark-no-temple', group: `${G}: Temple`, name: 'The Man with the Mark: WITHOUT Temple of the Kings, your Apophis monsters can be destroyed', run: () => {
    const p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'the-man-with-the-mark' }, { id: 'apophis-the-serpent', asTrapMonster: true }] }, opp: { hand: ['lightning-storm'], fillDeck: OPP_DECK } }), opp({ move: 'Lightning Storm:', answers: [/Attack Position monsters/] }));
    expectEq(fieldNames(p.s), [], 'both destroyed');
    expectContains(gyNames(p.s), 'Apophis the Serpent');
  } },
  { id: 'temple-set-turn', group: `${G}: Temple`, name: 'Temple of the Kings (Continuous Spell): activate 1 Trap the turn it was Set, once per turn', run: () => {
    let p = start(scenario({ me: { hand: ['embodiment-of-apophis', 'embodiment-of-apophis'], spells: [{ id: 'temple-of-the-kings' }] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Set Embodiment of Apophis');
    p = play(p, 'Set Embodiment of Apophis');
    p = play(p, 'Embodiment of Apophis (Set)', 'Main Monster Zone 1', /Attack/);
    expectContains(fieldNames(p.s), 'Embodiment of Apophis');
    expectFalse(canPlay(p, 'Embodiment of Apophis (Set)'), 'the permission is once per turn');
  } },
  { id: 'verdict-no-temple', group: `${G}: Temple`, name: 'Verdict of Anubis without Temple: negate + destroy the Spell only (no wipe, no burn)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'verdict-of-anubis', faceUp: false }, { id: 'solemn-warning', faceUp: false }, { id: 'dominus-purge', faceUp: false }, { id: 'dominus-impulse', faceUp: false }] }, opp: { hand: ['harpies-feather-duster'], field: [{ id: 'gemini-elf' }], fillDeck: OPP_DECK } }), opp({ move: "Harpie's Feather Duster:" }));
    p = play(p, 'Verdict of Anubis (Set)');
    expectContains(gyNames(p.s, 1), "Harpie's Feather Duster");
    expectEq(fieldNames(p.s, 1), ['Gemini Elf'], 'no wipe without Temple');
    expectEq(p.s.players[1].lp, 8000, 'no burn');
  } },
  // ------------------------------------------------------------------ Apophis
  { id: 'serpent-gy-search', group: `${G}: Apophis`, name: 'Apophis the Serpent sent to the GY (Tributed for Divine Serpent Apophis) adds Embodiment of Apophis', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'apophis-the-serpent', asTrapMonster: true }, { id: 'apophis-the-swamp-deity', asTrapMonster: true }], fillDeck: { main: ['embodiment-of-apophis', 'gemini-elf', 'gemini-elf'], extra: ['divine-serpent-apophis'] } }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, /Tributing 2 "Apophis" monsters: Divine Serpent Apophis/, 'Main Monster Zone 1');
    expectContains(fieldNames(p.s), 'Divine Serpent Apophis');
    p = play(p, 'Apophis the Serpent: Sent to the GY', 'Embodiment of Apophis');
    expectContains(handNames(p.s), 'Embodiment of Apophis');
  } },
  { id: 'swamp-deity', group: `${G}: Apophis`, name: 'Apophis the Swamp Deity: with 1 other Continuous Trap (a face-up Apophis the Serpent monster), negate 1 face-up card the opponent controls', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'apophis-the-serpent', asTrapMonster: true }], spells: [{ id: 'apophis-the-swamp-deity', faceUp: false }] }, opp: { field: [{ id: 'the-man-with-the-mark' }, { id: 'inspector-boarder' }], fillDeck: OPP_DECK } }));
    p = play(p, 'Apophis the Swamp Deity (Set)', 'Main Monster Zone 2', /Defense/, ['Inspector Boarder']);
    expectEq(p.s.cards[fieldUid(p.s, 1, 'inspector-boarder')].negated, 'turn', 'Boarder negated');
    expectEq(p.s.cards[fieldUid(p.s, 1, 'the-man-with-the-mark')].negated, undefined, 'only 1 negation (1 other Continuous Trap)');
  } },
  { id: 'swamp-deity-main-only', group: `${G}: Apophis`, name: 'Apophis the Swamp Deity can only be activated during a Main Phase', run: () => {
    let p = start(scenario({ turn: 3, me: { spells: [{ id: 'apophis-the-swamp-deity', faceUp: false }] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Go to Battle Phase');
    const u = fieldUid(p.s, 0, 'apophis-the-swamp-deity');
    expectMatch(canActivate(p.s, u, getEffect('apophis-swamp-activate'), 0), /Wrong phase/);
  } },
  { id: 'embodiment', group: `${G}: Apophis`, name: "Embodiment of Apophis: Special Summon itself during the opponent's Main Phase (a Trap Monster that is a Normal Monster)", run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'embodiment-of-apophis', faceUp: false }] }, opp: { hand: ['gemini-elf'], fillDeck: OPP_DECK } }), opp({ move: 'Normal Summon Gemini Elf' }));
    expectEq(p.s.window?.kind, 'quick', 'you get priority after their Summon');
    p = play(p, 'Embodiment of Apophis (Set)', 'Main Monster Zone 1', /Defense/);
    const u = fieldUid(p.s, 0, 'embodiment-of-apophis');
    expectTrue(isNormalMonsterNow(p.s, u), 'a Normal Monster');
    expectEq(p.s.cards[u].trapMonster?.level, 4, 'Level 4');
  } },
  { id: 'divine-serpent-set', group: `${G}: Apophis`, name: 'Divine Serpent Apophis: Set up to 3 Apophis Traps with different names from the GY', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'divine-serpent-apophis' }], gy: ['apophis-the-serpent', 'apophis-the-swamp-deity', 'apophis-the-serpent'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Divine Serpent Apophis: Target up to 3', ['Apophis the Serpent', 'Apophis the Swamp Deity']);
    expectEq(stNames(p.s).sort(), ['Apophis the Serpent', 'Apophis the Swamp Deity']);
    expectFalse(canPlay(p, 'Apophis the Serpent (Set)'), 'Set this turn: not activatable');
  } },
  { id: 'divine-serpent-trap-trigger', group: `${G}: Apophis`, name: 'Divine Serpent Apophis: when a Trap Card is activated, destroy 1 card the opponent controls (chained right after the Trap)', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'divine-serpent-apophis' }], spells: [{ id: 'embodiment-of-apophis', faceUp: false }] }, opp: { field: [{ id: 'gemini-elf' }], fillDeck: OPP_DECK } }));
    p = playHold(p, 'Embodiment of Apophis (Set)');
    expectEq(p.s.window?.player, 0, 'you keep priority to chain the trigger');
    p = play(p, 'Divine Serpent Apophis: A Trap Card is activated', 'Gemini Elf', 'Main Monster Zone 2', /Attack/);
    expectContains(gyNames(p.s, 1), 'Gemini Elf');
    expectContains(fieldNames(p.s), 'Embodiment of Apophis');
  } },
  { id: 'divine-serpent-no-revive', group: `${G}: Apophis`, name: 'Divine Serpent Apophis must be Fusion Summoned or Special Summoned by its Tribute procedure (no other Special Summons)', run: () => {
    const p = start(scenario({ me: { gy: ['divine-serpent-apophis'] }, opp: { fillDeck: OPP_DECK } }));
    expectMatch(summonForbidden(p.s, 0, 'divine-serpent-apophis', 'special', true), /Must be either Fusion Summoned/, 'no revival by effects');
    expectEq(summonForbidden(p.s, 0, 'divine-serpent-apophis', 'fusion', true), null, 'Fusion Summon by effect is fine');
  } },
  // ------------------------------------------------------------------ Primite
  { id: 'beryl-set-and-tribute', group: `${G}: Primite`, name: 'Primite Dragon Ether Beryl: Normal Summon Sets a Primite Spell/Trap; Tribute it to send Angel Trumpeter to the GY', run: () => {
    let p = start(scenario({ me: { hand: ['primite-dragon-ether-beryl'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Normal Summon Primite Dragon Ether Beryl');
    p = play(p, 'Primite Dragon Ether Beryl: Normal Summoned', 'Primite Drillbeam');
    expectContains(stNames(p.s), 'Primite Drillbeam');
    expectMatch(canActivate(p.s, fieldUid(p.s, 0, 'primite-drillbeam'), getEffect('drillbeam-activate'), 0), /Quick-Play Spell cannot be activated the turn it was Set/);
    p = play(p, 'Primite Dragon Ether Beryl: Tribute this card', 'Angel Trumpeter');
    expectEq(gyNames(p.s).sort(), ['Angel Trumpeter', 'Primite Dragon Ether Beryl']);
  } },
  { id: 'beryl-standby', group: `${G}: Primite`, name: 'Primite Dragon Ether Beryl returns from the GY during your Standby Phase if you have a Normal Monster in field/GY', run: () => {
    const s = scenario({ me: { gy: ['primite-dragon-ether-beryl', 'angel-trumpeter'] }, opp: { fillDeck: OPP_DECK } });
    let p = start(s);
    const end = legalMoves(p.s, 0).find((m) => m.label === 'End Turn')!;
    p = { s: apply(p.s, end.cmd), policy: p.policy };
    p = start(p.s, p.policy);
    expectEq(p.s.turn, 3, 'your next turn');
    expectEq(p.s.phase, 'standby', 'the engine stops in the Standby Phase for the trigger');
    p = play(p, 'Primite Dragon Ether Beryl: Your Standby Phase');
    expectContains(handNames(p.s), 'Primite Dragon Ether Beryl');
  } },
  { id: 'drillbeam-free', group: `${G}: Primite`, name: 'Primite Drillbeam: free with a Normal Monster (Apophis Trap Monster) — negates and banishes the target', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam'], field: [{ id: 'apophis-the-serpent', asTrapMonster: true }] }, opp: { field: [{ id: 'divine-serpent-apophis' }], fillDeck: OPP_DECK } }));
    p = play(p, 'Primite Drillbeam: Reveal', 'Divine Serpent Apophis');
    expectContains(banishedNames(p.s, 1), 'Divine Serpent Apophis');
    expectEq(handNames(p.s), [], 'nothing revealed / spent');
  } },
  { id: 'drillbeam-reveal', group: `${G}: Primite`, name: 'Primite Drillbeam: without a Normal Monster you must reveal a Primite card or Normal Monster in hand', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'primite-dragon-ether-beryl'] }, opp: { field: [{ id: 'the-man-with-the-mark' }], fillDeck: OPP_DECK } }));
    p = play(p, 'Primite Drillbeam: Reveal', 'Primite Dragon Ether Beryl', 'The Man with the Mark');
    expectContains(banishedNames(p.s, 1), 'The Man with the Mark');
    expectContains(handNames(p.s), 'Primite Dragon Ether Beryl');
    const p2 = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'solemn-warning'] }, opp: { field: [{ id: 'the-man-with-the-mark' }], fillDeck: OPP_DECK } }));
    expectFalse(canPlay(p2, 'Primite Drillbeam: Reveal'), 'nothing to reveal and no Normal Monster');
  } },
  { id: 'drillbeam-gy-set', group: `${G}: Primite`, name: 'Primite Drillbeam: Set it from the GY while you control a Primite monster', run: () => {
    let p = start(scenario({ me: { gy: ['primite-drillbeam'], field: [{ id: 'primite-dragon-ether-beryl' }] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Primite Drillbeam: Your Main Phase');
    expectContains(stNames(p.s), 'Primite Drillbeam');
  } },
  { id: 'lordly-lode', group: `${G}: Primite`, name: 'Primite Lordly Lode: search on activation, declare Angel Trumpeter to Special Summon it in Defense, +300 ATK per Normal Monster name in the GY, no Special Summoned monster effects afterwards', run: () => {
    let p = start(scenario({ me: { hand: ['primite-lordly-lode'], gy: ['gemini-elf'], field: [{ id: 'link-spider', emz: 0 }] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Primite Lordly Lode: Activate', 'Primite Drillbeam');
    expectContains(handNames(p.s), 'Primite Drillbeam');
    p = play(p, 'Primite Lordly Lode: Declare', 'Angel Trumpeter', 'Main Monster Zone 1');
    const t = fieldUid(p.s, 0, 'angel-trumpeter');
    expectEq(p.s.cards[t].position, 'defense', 'Defense Position');
    expectEq(currentAtk(p.s, t), 1900 + 300, '1 Normal Monster name in the GY');
    expectMatch(canActivate(p.s, fieldUid(p.s, 0, 'link-spider'), getEffect('link-spider-ss'), 0), /Special Summoned monsters on the field this turn/);
  } },
  // ------------------------------------------------------------------ Dominus / Songs
  { id: 'purge-set-destroy', group: `${G}: Dominus`, name: 'Dominus Purge (Set) with a Trap in the GY: negate The Man with the Mark\'s search and destroy it', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'dominus-purge', faceUp: false }], gy: ['solemn-warning'] }, opp: { hand: ['the-man-with-the-mark'], fillDeck: OPP_DECK } }), opp({ move: 'Normal Summon The Man with the Mark' }, { move: 'The Man with the Mark: Normal/Special Summoned' }));
    p = play(p, 'Dominus Purge (Set)');
    expectContains(gyNames(p.s, 1), 'The Man with the Mark');
    expectEq(p.s.players[0].flags.lockedAttributes, [], 'no drawback when Set');
  } },
  { id: 'purge-hand-needs-card', group: `${G}: Dominus`, name: 'Dominus Purge / Impulse from the hand need the opponent to control a card', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { hand: ['dominus-purge'] }, opp: { hand: ['anubis-the-last-judge'], fillDeck: OPP_DECK } });
    const mv = legalMoves(s, 1).find((m) => m.label.includes('Anubis the Last Judge: Send'))!;
    const s2 = apply(s, mv.cmd);
    expectMatch(canActivate(s2, findUid(s2, 0, 'hand', 'dominus-purge'), getEffect('dominus-purge'), 0), /conditions are not met/, 'opponent controls no card (their monster effect was activated in the hand)');
    const s3 = scenario({ turn: 2, turnPlayer: 1, me: { hand: ['dominus-purge'] }, opp: { hand: ['terraforming'], fillDeck: OPP_DECK } });
    const s4 = apply(s3, legalMoves(s3, 1).find((m) => m.label.startsWith('Terraforming:'))!.cmd);
    expectEq(canActivate(s4, findUid(s4, 0, 'hand', 'dominus-purge'), getEffect('dominus-purge'), 0), null, 'an activated Spell is on the field: they control a card');
  } },
  { id: 'impulse-set', group: `${G}: Dominus`, name: 'Dominus Impulse (Set) negates Apophis the Serpent\'s Special Summon; no drawback', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'dominus-impulse', faceUp: false }] }, opp: { spells: [{ id: 'apophis-the-serpent', faceUp: false }], fillDeck: OPP_DECK } }), opp({ move: 'Apophis the Serpent' }));
    p = play(p, 'Dominus Impulse (Set)');
    expectEq(fieldNames(p.s, 1), [], 'not Summoned');
    expectEq(p.s.players[0].flags.lockedAttributes, [], 'no drawback');
  } },
  { id: 'songs', group: `${G}: Dominus`, name: 'Songs of the Dominators from the hand: negate a monster effect on the field; locks your hand/GY/banished monster effects until the end of the next turn', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['songs-of-the-dominators', 'ash-blossom-and-joyous-spring'] }, opp: { field: [{ id: 'link-spider', emz: 0 }], hand: ['gemini-elf'], fillDeck: OPP_DECK } }), opp({ move: 'Link Spider: Special Summon' }));
    p = play(p, 'Songs of the Dominators (from hand)');
    expectEq(fieldNames(p.s, 1), ['Link Spider'], 'negated');
    expectEq(p.s.players[0].flags.handGYBanishedLockUntilTurn, 3, 'until the end of the next turn');
    expectMatch(canActivate(p.s, findUid(p.s, 0, 'hand', 'ash-blossom-and-joyous-spring'), getEffect('ash'), 0), /Songs of the Dominators/);
  } },
  { id: 'songs-search', group: `${G}: Dominus`, name: 'Songs of the Dominators (Set) with a Trap in the GY adds a Dominus card', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'songs-of-the-dominators', faceUp: false }], gy: ['solemn-warning'] }, opp: { field: [{ id: 'link-spider', emz: 0 }], hand: ['gemini-elf'], fillDeck: OPP_DECK } }), opp({ move: 'Link Spider: Special Summon' }));
    p = play(p, 'Songs of the Dominators (Set)', 'Dominus Purge');
    expectContains(handNames(p.s), 'Dominus Purge');
  } },
  { id: 'spark', group: `${G}: Dominus`, name: 'Dominus Spark from the hand after an opponent\'s hand trap: banish their monster (EARTH/WATER/FIRE/WIND locked)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['the-man-with-the-mark', 'dominus-spark'] }, opp: { hand: ['ash-blossom-and-joyous-spring'], field: [{ id: 'divine-serpent-apophis' }], fillDeck: OPP_DECK } }), opp({ move: 'Ash Blossom' }));
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    p = play(p, 'Dominus Spark (from hand)', 'Divine Serpent Apophis');
    expectContains(banishedNames(p.s, 1), 'Divine Serpent Apophis');
    expectEq(p.s.players[0].flags.lockedAttributes.sort(), ['EARTH', 'FIRE', 'WATER', 'WIND']);
  } },
  { id: 'spiral', group: `${G}: Dominus`, name: 'Dominus Spiral (Set) returns an Extra Deck monster to the Extra Deck', run: () => {
    let p = start(scenario({ turn: 3, me: { spells: [{ id: 'dominus-spiral', faceUp: false }], gy: ['solemn-warning'] }, opp: { field: [{ id: 'divine-serpent-apophis' }], fillDeck: OPP_DECK } }));
    p = play(p, 'Dominus Spiral (Set)', 'Divine Serpent Apophis');
    expectEq(fieldNames(p.s, 1), [], 'bounced');
    expectContains(p.s.players[1].extra.map((u) => currentName(p.s, u)), 'Divine Serpent Apophis');
  } },
  // ------------------------------------------------------------------ Inspector Boarder
  { id: 'boarder-summon-condition', group: `${G}: Inspector Boarder`, name: 'Inspector Boarder cannot be Normal Summoned while you control a monster', run: () => {
    const p = start(scenario({ me: { hand: ['inspector-boarder'], field: [{ id: 'gemini-elf' }] }, opp: { fillDeck: OPP_DECK } }));
    expectFalse(canPlay(p, 'Normal Summon Inspector Boarder'), 'blocked');
    const p2 = start(scenario({ me: { hand: ['inspector-boarder'] }, opp: { fillDeck: OPP_DECK } }));
    expectTrue(canPlay(p2, 'Normal Summon Inspector Boarder'), 'allowed on an empty board');
  } },
  // ------------------------------------------------------------------ Main Deck staples in the list
  { id: 'terraforming', group: `${G}: Spells`, name: 'Terraforming adds Treasures of the Kings', run: () => {
    let p = start(scenario({ me: { hand: ['terraforming'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Terraforming:', 'Treasures of the Kings');
    expectContains(handNames(p.s), 'Treasures of the Kings');
  } },
  { id: 'extravagance', group: `${G}: Spells`, name: 'Pot of Extravagance: only at the start of Main Phase 1; banish 3 random face-down, draw 1', run: () => {
    let p = start(scenario({ me: { hand: ['pot-of-extravagance', 'solemn-warning'] }, opp: { fillDeck: OPP_DECK } }));
    const edBefore = p.s.players[0].extra.length;
    p = play(p, 'Pot of Extravagance:', '3 (draw 1)');
    expectEq(p.s.players[0].extra.length, edBefore - 3, '3 banished');
    expectEq(p.s.players[0].hand.length, 2, 'drew 1 (Warning + 1)');
    expectTrue(p.s.players[0].flags.noEffectDraw, 'no more effect draws this turn');
    let q = start(scenario({ me: { hand: ['pot-of-extravagance', 'solemn-warning'] }, opp: { fillDeck: OPP_DECK } }));
    q = play(q, 'Set Solemn Warning');
    expectFalse(canPlay(q, 'Pot of Extravagance:'), 'not at the start of Main Phase 1 anymore');
  } },
  { id: 'prosperity', group: `${G}: Spells`, name: 'Pot of Prosperity: banish 3 (cost), excavate 3, add 1; damage halved', run: () => {
    let p = start(scenario({ me: { hand: ['pot-of-prosperity'] }, opp: { fillDeck: OPP_DECK } }));
    const top3 = p.s.players[0].deck.slice(0, 3).map((u) => currentName(p.s, u));
    p = play(p, 'Pot of Prosperity:', '3', ['Divine Serpent Apophis', 'Evolzar Lars', 'Link Spider'], top3[0]);
    expectContains(handNames(p.s), top3[0]);
    expectTrue(p.s.players[0].flags.damageHalved, 'damage halved');
  } },
  // ------------------------------------------------------------------ Extra Deck
  { id: 'afld-synchro', group: `${G}: Extra Deck`, name: 'Synchro Summon: Angel Trumpeter (Tuner) + Apophis the Serpent (Level 4) = Ancient Fairy Life Dragon; it draws 1', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'angel-trumpeter' }, { id: 'apophis-the-serpent', asTrapMonster: true }] }, opp: { fillDeck: OPP_DECK } }));
    const hand = p.s.players[0].hand.length;
    p = play(p, /Synchro Summon Ancient Fairy Life Dragon \(Angel Trumpeter \+ Apophis the Serpent\)/, 'Main Monster Zone 1');
    p = play(p, 'Ancient Fairy Life Dragon: Synchro Summoned');
    expectEq(p.s.players[0].hand.length, hand + 1, 'drew 1');
    expectContains(gyNames(p.s), 'Apophis the Serpent');
  } },
  { id: 'lars', group: `${G}: Extra Deck`, name: 'Evolzar Lars: Xyz from 2 Level 6 (Swamp Deity Trap Monster + Divine Serpent); negates a face-up card when the opponent activates', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'apophis-the-swamp-deity', asTrapMonster: true }, { id: 'divine-serpent-apophis' }] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, /Xyz Summon Evolzar Lars/, 'Main Monster Zone 1');
    expectContains(fieldNames(p.s), 'Evolzar Lars');
    expectEq(p.s.cards[fieldUid(p.s, 0, 'evolzar-lars')].materials.length, 2, '2 materials');
    const q = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'evolzar-lars', materials: ['divine-serpent-apophis', 'divine-serpent-apophis'] }] }, opp: { spells: [{ id: 'primite-lordly-lode' }], fillDeck: { main: ['gemini-elf', 'gemini-elf', 'angel-trumpeter'] } } }), opp({ move: 'Primite Lordly Lode: Declare', answers: ['Gemini Elf'] }));
    const r = play(q, 'Evolzar Lars: When your opponent activates', 'Divine Serpent Apophis', 'Primite Lordly Lode');
    expectEq(r.s.players[0].gy.length, 1, 'only 1 material detached (all Reptile)');
    expectEq(fieldNames(r.s, 1), [], 'Lordly Lode was negated before its effect resolved');
  } },
  { id: 'bagooska', group: `${G}: Extra Deck`, name: 'Number 41 Bagooska: Xyz from 2 Level 4; in Attack Position the opponent cannot target it', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'apophis-the-serpent', asTrapMonster: true }, { id: 'gemini-elf' }] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, /Xyz Summon Number 41/, 'Main Monster Zone 1');
    const b = fieldUid(p.s, 0, 'number-41-bagooska-the-terribly-tired-tapir');
    expectEq(p.s.cards[b].materials.length, 2);
    const q = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam', 'primite-dragon-ether-beryl'] }, opp: { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', materials: ['gemini-elf', 'gemini-elf'] }], fillDeck: OPP_DECK } }));
    expectFalse(canPlay(q, 'Primite Drillbeam: Reveal'), 'Bagooska in Attack Position cannot be targeted');
  } },
  { id: 'bagooska-defense', group: `${G}: Extra Deck`, name: 'Number 41 Bagooska in Defense Position: every face-up monster goes to Defense; monster effects activated in Defense are negated', run: () => {
    let p = start(scenario({ turn: 3, me: { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', materials: ['gemini-elf'] }, { id: 'divine-serpent-apophis', zone: 3 }], gy: ['apophis-the-serpent'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Change Number 41');
    expectEq(p.s.cards[fieldUid(p.s, 0, 'divine-serpent-apophis')].position, 'defense', 'forced to Defense');
    p = play(p, 'Divine Serpent Apophis: Target up to 3', ['Apophis the Serpent']);
    expectEq(stNames(p.s), [], 'the effect of a Defense Position monster was negated');
  } },
  { id: 'typhon', group: `${G}: Extra Deck`, name: 'Super Starslayer TY-PHON: alternative Xyz on your highest-ATK monster after the opponent Special Summoned 2+ from the Extra Deck; no more Summons; 3000+ ATK monsters cannot activate', run: () => {
    let p = start(scenario({ turn: 2, me: { field: [{ id: 'gemini-elf' }, { id: 'the-man-with-the-mark' }], hand: ['angel-trumpeter'] }, opp: { field: [{ id: 'divine-serpent-apophis' }], flags: { extraDeckSummonsByTurn: { 1: 2 } }, fillDeck: OPP_DECK } }));
    p = play(p, /Xyz Summon using your highest-ATK monster/);
    const t = fieldUid(p.s, 0, 'super-starslayer-ty-phon-sky-crisis');
    expectEq(p.s.cards[t].materials.map((u) => currentName(p.s, u)), ['Gemini Elf'], 'the highest-ATK monster became material');
    expectFalse(canPlay(p, 'Normal Summon Angel Trumpeter'), 'no more Summons this turn');
    const q = start(scenario({ turn: 3, me: { hand: ['anubis-the-last-judge'], field: [{ id: 'super-starslayer-ty-phon-sky-crisis', materials: ['gemini-elf'], summonKind: 'xyz' }] }, opp: { fillDeck: OPP_DECK } }));
    expectMatch(canActivate(q.s, findUid(q.s, 0, 'hand', 'anubis-the-last-judge'), getEffect('anubis-search'), 0), /3000 or more ATK/, 'Anubis (3000 ATK) cannot activate');
    p = play(p, 'Super Starslayer TY-PHON - Sky Crisis: Detach 1', 'Divine Serpent Apophis');
    expectEq(fieldNames(p.s, 1), [], 'bounced to the Extra Deck');
  } },
  { id: 'redoer', group: `${G}: Extra Deck`, name: 'Time Thief Redoer: detach a Spell material to draw 1', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'time-thief-redoer', materials: ['terraforming', 'gemini-elf'] }] }, opp: { fillDeck: OPP_DECK } }));
    const n = p.s.players[0].hand.length;
    p = play(p, 'Time Thief Redoer: Detach', [/Terraforming/]);
    expectEq(p.s.players[0].hand.length, n + 1, 'drew 1');
  } },
  { id: 'link-spider', group: `${G}: Extra Deck`, name: 'Link Spider: Link Summon from 1 Normal Monster (an Apophis Trap Monster counts), then Special Summon a Normal Monster to the zone it points to', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'apophis-the-serpent', asTrapMonster: true, zone: 2 }], hand: ['gemini-elf'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, /Link Summon Link Spider/, 'Extra Monster Zone Left');
    p = play(p, 'Link Spider: Special Summon', 'Gemini Elf', /Attack/);
    expectEq(currentName(p.s, p.s.players[0].mmz[1]!), 'Gemini Elf', 'placed in the zone Link Spider points to');
  } },
  { id: 'splk', group: `${G}: Extra Deck`, name: 'S:P Little Knight: Link Summoned with an Extra Deck monster banishes 1 card', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'divine-serpent-apophis' }, { id: 'the-man-with-the-mark' }] }, opp: { field: [{ id: 'gemini-elf' }], fillDeck: OPP_DECK } }));
    p = play(p, /Link Summon S:P Little Knight/, 'Extra Monster Zone Left');
    p = play(p, 'S:P Little Knight: Link Summoned', 'Gemini Elf');
    expectContains(banishedNames(p.s, 1), 'Gemini Elf');
    expectTrue(p.s.players[0].flags.cannotAttackDirectly, 'no direct attacks this turn');
  } },
  { id: 'rabbit', group: `${G}: Extra Deck`, name: 'Silhouhatte Rabbit: Set a self-Summoning Continuous Trap from the Deck; when it Summons itself, destroy 1 opponent\'s Spell/Trap', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'the-man-with-the-mark' }, { id: 'inspector-boarder' }] }, opp: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: OPP_DECK } }));
    p = play(p, /Link Summon Silhouhatte Rabbit/, 'Extra Monster Zone Left');
    p = play(p, 'Silhouhatte Rabbit: Link Summoned', 'Apophis the Serpent');
    expectContains(stNames(p.s), 'Apophis the Serpent');
    const q = start(scenario({ turn: 3, me: { field: [{ id: 'silhouhatte-rabbit', emz: 0 }], spells: [{ id: 'embodiment-of-apophis', faceUp: false }] }, opp: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: OPP_DECK } }));
    let r = play(q, 'Embodiment of Apophis (Set)', 'Main Monster Zone 1', /Attack/);
    r = play(r, 'Silhouhatte Rabbit: A card in the Spell & Trap Zone', 'Solemn Warning');
    expectContains(gyNames(r.s, 1), 'Solemn Warning');
  } },
  { id: 'masquerena', group: `${G}: Extra Deck`, name: "I:P Masquerena: during the opponent's Main Phase, Link Summon using it; that Link Monster cannot be destroyed by the opponent's card effects", run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'ip-masquerena', emz: 0 }, { id: 'the-man-with-the-mark', zone: 1 }] }, opp: { hand: ['gemini-elf'], fillDeck: OPP_DECK } }), opp({ move: 'Normal Summon Gemini Elf' }));
    p = play(p, 'I:P Masquerena: Opponent', 'S:P Little Knight', ['I:P Masquerena', 'The Man with the Mark']);
    const k = fieldUid(p.s, 0, 'sp-little-knight');
    expectTrue(p.s.cards[k].mem?.immuneToOppDestroy, 'protected');
  } },
  { id: 'lambda', group: `${G}: Extra Deck`, name: 'PSY-Framelord Lambda lets PSY-Framegear Gamma be used while you control a monster', run: () => {
    const p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'psy-framelord-lambda', emz: 0 }], hand: ['psy-framegear-gamma'], fillDeck: { main: ['psy-frame-driver', 'gemini-elf', 'gemini-elf'], extra: [] } }, opp: { field: [{ id: 'link-spider', emz: 1 }], hand: ['gemini-elf'], fillDeck: OPP_DECK } }), opp({ move: 'Link Spider: Special Summon' }));
    expectTrue(canPlay(p, 'PSY-Framegear Gamma'), 'Gamma is live thanks to Lambda');
  } },
  // ------------------------------------------------------------------ Side Deck
  { id: 'gamma', group: `${G}: Side Deck`, name: 'PSY-Framegear Gamma: with no monsters, negate a monster effect and Summon Gamma + PSY-Frame Driver (banished in the End Phase)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['psy-framegear-gamma'], fillDeck: { main: ['psy-frame-driver', 'gemini-elf', 'gemini-elf'], extra: [] } }, opp: { field: [{ id: 'link-spider', emz: 1 }], hand: ['gemini-elf'], fillDeck: OPP_DECK } }), opp({ move: 'Link Spider: Special Summon' }));
    p = play(p, 'PSY-Framegear Gamma');
    expectContains(gyNames(p.s, 1), 'Link Spider');
    expectEq(banishedNames(p.s).sort(), ['PSY-Frame Driver', 'PSY-Framegear Gamma'], 'both banished in the End Phase');
  } },
  { id: 'delta', group: `${G}: Side Deck`, name: 'PSY-Framegear Delta: with no monsters, negate a Spell Card activation and destroy it', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['psy-framegear-delta', 'psy-frame-driver'] }, opp: { hand: ['terraforming'], fillDeck: OPP_DECK } }), opp({ move: 'Terraforming:' }));
    p = play(p, 'PSY-Framegear Delta');
    expectContains(gyNames(p.s, 1), 'Terraforming');
    expectNotContains(handNames(p.s, 1), 'Treasures of the Kings');
  } },
  { id: 'ghost-belle', group: `${G}: Side Deck`, name: 'Ghost Belle & Haunted Mansion negates an effect that Special Summons from the GY (Lordly Lode)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['ghost-belle-and-haunted-mansion'] }, opp: { spells: [{ id: 'primite-lordly-lode' }], gy: ['gemini-elf'], fillDeck: OPP_DECK } }), opp({ move: 'Primite Lordly Lode: Declare', answers: ['Gemini Elf'] }));
    p = play(p, 'Ghost Belle');
    expectEq(fieldNames(p.s, 1), [], 'negated');
  } },
  { id: 'retaliating', group: `${G}: Side Deck`, name: 'Retaliating "C" answers only a SPELL Card that Special Summons (not a Trap)', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { hand: ['retaliating-c'] }, opp: { spells: [{ id: 'embodiment-of-apophis', faceUp: false }], fillDeck: OPP_DECK } });
    const s2 = apply(s, legalMoves(s, 1).find((m) => m.label.startsWith('Embodiment of Apophis'))!.cmd);
    expectEq(s2.chain.length, 1, 'the Trap is on the Chain');
    expectMatch(canActivate(s2, findUid(s2, 0, 'hand', 'retaliating-c'), getEffect('retaliating-c'), 0), /conditions are not met/, 'not vs a Trap');
  } },
  { id: 'lancea', group: `${G}: Side Deck`, name: 'Artifact Lancea: nothing can be banished for the rest of the turn (Drillbeam still negates, but cannot banish)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['artifact-lancea'], field: [{ id: 'apophis-the-serpent', asTrapMonster: true }] }, opp: { hand: ['primite-drillbeam'], field: [{ id: 'gemini-elf' }], fillDeck: OPP_DECK } }), opp({ move: 'Primite Drillbeam: Reveal', answers: ['Apophis the Serpent'] }));
    p = play(p, 'Artifact Lancea');
    expectContains(fieldNames(p.s), 'Apophis the Serpent');
    expectEq(p.s.cards[fieldUid(p.s, 0, 'apophis-the-serpent')].negated, 'field', 'negated but not banished');
  } },
  { id: 'anti-spell', group: `${G}: Side Deck`, name: 'Anti-Spell Fragrance: Spells must be Set and wait until their controller\'s next turn', run: () => {
    const p = start(scenario({ turn: 3, me: { spells: [{ id: 'anti-spell-fragrance' }], hand: ['terraforming'] }, opp: { fillDeck: OPP_DECK } }));
    expectFalse(canPlay(p, 'Terraforming:'), 'cannot activate from the hand');
    const q = play(p, 'Set Terraforming');
    expectMatch(canActivate(q.s, fieldUid(q.s, 0, 'terraforming'), getEffect('terraforming'), 0), /next turn/);
  } },
  { id: 'judgment-summon', group: `${G}: Side Deck`, name: 'Solemn Judgment negates a Normal Summon (pay half your LP)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'solemn-judgment', faceUp: false }] }, opp: { hand: ['the-man-with-the-mark', 'gemini-elf'], fillDeck: OPP_DECK } }), opp({ move: 'Normal Summon The Man with the Mark' }, { move: 'Normal Summon Gemini Elf' }));
    p = play(p, 'Solemn Judgment (Set)');
    expectEq(p.s.players[0].lp, 4000);
    expectContains(gyNames(p.s, 1), 'The Man with the Mark');
    expectContains(handNames(p.s, 1), 'Gemini Elf', 'their Normal Summon was used: no second Normal Summon');
  } },
  // ------------------------------------------------------------------ Upgrades
  { id: 'accusation', group: `${G}: Upgrades`, name: 'Solemn Accusation: activated the turn it was Set by revealing another Set Trap; 1500 LP: negate + destroy + that name is locked this turn', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['solemn-accusation', 'gemini-elf'], spells: [{ id: 'solemn-warning', faceUp: false }] }, opp: { spells: [{ id: 'mystical-space-typhoon', faceUp: false }], fillDeck: OPP_DECK } }), opp({ move: 'Mystical Space Typhoon (Set)', answers: ['Solemn Warning'] }));
    p = play(p, 'Set Solemn Accusation');
    p = playHold(p, 'Normal Summon Gemini Elf');
    expectEq(p.s.chain.length, 1, 'their MST is on the Chain');
    p = play(p, 'Solemn Accusation (Set)', 'Solemn Warning', /Pay 1500 LP/);
    expectEq(p.s.players[0].lp, 6500);
    expectContains(gyNames(p.s, 1), 'Mystical Space Typhoon');
    expectContains(stNames(p.s), 'Solemn Warning');
    expectContains(p.s.players[1].flags.bannedNamesThisTurn, 'Mystical Space Typhoon');
  } },
  { id: 'anubis', group: `${G}: Upgrades`, name: 'Anubis the Last Judge: discard to search The Man with the Mark; Special Summon from the GY with 3 Trap names', run: () => {
    let p = start(scenario({ me: { hand: ['anubis-the-last-judge'], gy: ['solemn-warning', 'dominus-purge', 'verdict-of-anubis'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Anubis the Last Judge: Send this card', 'The Man with the Mark');
    expectContains(handNames(p.s), 'The Man with the Mark');
    p = play(p, /placing 2 of your 3\+/, ['Solemn Warning', 'Dominus Purge'], 'Main Monster Zone 1');
    expectContains(fieldNames(p.s), 'Anubis the Last Judge');
  } },
  { id: 'anubis-destroy', group: `${G}: Upgrades`, name: 'Anubis the Last Judge: when your Spell/Trap is destroyed by a card effect, destroy 1 opponent\'s card', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'anubis-the-last-judge' }], spells: [{ id: 'solemn-warning', faceUp: false }] }, opp: { hand: ['mystical-space-typhoon'], field: [{ id: 'gemini-elf' }], fillDeck: OPP_DECK } }), opp({ move: 'Mystical Space Typhoon:', answers: ['Solemn Warning'] }));
    expectContains(gyNames(p.s), 'Solemn Warning');
    p = play(p, 'Anubis the Last Judge: A Spell/Trap you control is destroyed', 'Gemini Elf');
    expectContains(gyNames(p.s, 1), 'Gemini Elf');
  } },
  { id: 'serket', group: `${G}: Upgrades`, name: 'Merciless Scorpion of Serket: Summon by banishing Anubis from the Deck while you control Temple; search Temple of the Kings', run: () => {
    let p = start(scenario({ me: { hand: ['merciless-scorpion-of-serket'], spells: [{ id: 'treasures-of-the-kings' }], fillDeck: { main: ['anubis-the-last-judge', 'temple-of-the-kings', 'gemini-elf', 'gemini-elf'], extra: [] } }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, /banishing 1 Level 10\+ monster/, 'Anubis the Last Judge', 'Main Monster Zone 1');
    p = play(p, 'Merciless Scorpion of Serket: Your Main Phase', 'Temple of the Kings');
    expectContains(handNames(p.s), 'Temple of the Kings');
  } },
  { id: 'bifrost', group: `${G}: Upgrades`, name: 'Rainbow Bridge Bifrost: banish 3 Level 10+ incl. a LIGHT Synchro to add a Field Spell', run: () => {
    let p = start(scenario({ me: { hand: ['rainbow-bridge-bifrost'], extra: ['elfnote-june-pride', 'chaos-angel', 'psychic-end-punisher'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Rainbow Bridge Bifrost:', ['Elfnote June Pride', 'Chaos Angel', 'Psychic End Punisher'], 'Treasures of the Kings');
    expectContains(handNames(p.s), 'Treasures of the Kings');
    const q = start(scenario({ me: { hand: ['rainbow-bridge-bifrost'] }, opp: { fillDeck: OPP_DECK } }));
    expectFalse(canPlay(q, 'Rainbow Bridge Bifrost:'), 'the Odion Extra Deck has no Level 10+ monsters');
  } },
];
