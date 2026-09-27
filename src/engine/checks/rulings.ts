/** Rulings the curriculum teaches (docs/ODION_PLAN.md §5 / Stage 1 brief). Each check proves one ruling on the real engine. */
import '../effects';
import { scenario, fieldUid, findUid } from '../scenario';
import { canActivate, apply } from '../commands';
import { legalMoves } from '../legal';
import { getEffect } from '../effects/types';
import { currentAtk, currentName } from '../state';
import type { Check } from './index';
import { start, play, opp, canPlay, fieldNames, gyNames, handNames, stNames, expectEq, expectTrue, expectFalse, expectContains, expectNotContains, expectMatch, CheckError } from './harness';

const ODION_OPP = { main: ['treasures-of-the-kings', 'the-man-with-the-mark', 'gemini-elf', 'gemini-elf', 'angel-trumpeter', 'terraforming', 'apophis-the-serpent', 'solemn-warning', 'dominus-purge', 'embodiment-of-apophis'] };

export const rulingChecks: Check[] = [
  { id: 'ruling-purge-hand-lock', group: 'Rulings: Dominus', name: 'Dominus Purge from the hand negates a search and locks your DARK/WATER/FIRE monster effects for the rest of the Duel (EARTH still fine)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['dominus-purge', 'ash-blossom-and-joyous-spring', 'anubis-the-last-judge'] }, opp: { hand: ['terraforming'], field: [{ id: 'gemini-elf' }], fillDeck: ODION_OPP } }), opp({ move: 'Terraforming' }));
    expectEq(p.s.chain.length, 1, 'Terraforming is on the Chain');
    p = play(p, 'Dominus Purge (from hand)');
    expectEq(p.s.players[0].flags.lockedAttributes, ['DARK', 'WATER', 'FIRE'], 'locked Attributes');
    expectContains(gyNames(p.s, 1), 'Terraforming');
    expectNotContains(handNames(p.s, 1), 'Treasures of the Kings', 'the search was negated');
    const ash = findUid(p.s, 0, 'hand', 'ash-blossom-and-joyous-spring');
    expectMatch(canActivate(p.s, ash, getEffect('ash'), 0), /FIRE monsters for the rest of the Duel/, 'Ash (FIRE) is locked');
    const anubis = findUid(p.s, 0, 'hand', 'anubis-the-last-judge');
    const why = canActivate(p.s, anubis, getEffect('anubis-search'), 0) ?? '';
    expectFalse(/Dominus/.test(why), 'an EARTH monster effect is not locked by Purge');
  } },
  { id: 'ruling-impulse-hand-lock', group: 'Rulings: Dominus', name: 'Dominus Impulse from the hand negates a Special Summon effect and locks LIGHT/EARTH/WIND — your own EARTH monsters (Primite Dragon) too', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['dominus-impulse'], field: [{ id: 'primite-dragon-ether-beryl' }] }, opp: { spells: [{ id: 'embodiment-of-apophis', faceUp: false }], fillDeck: ODION_OPP } }), opp({ move: 'Embodiment of Apophis' }));
    p = play(p, 'Dominus Impulse (from hand)');
    expectEq(p.s.players[0].flags.lockedAttributes, ['LIGHT', 'EARTH', 'WIND'], 'locked Attributes');
    expectNotContains(fieldNames(p.s, 1), 'Embodiment of Apophis', 'the Special Summon was negated');
    expectContains(stNames(p.s, 1), 'Embodiment of Apophis', 'a Continuous Trap whose EFFECT is negated stays face-up');
    const beryl = fieldUid(p.s, 0, 'primite-dragon-ether-beryl');
    expectMatch(canActivate(p.s, beryl, getEffect('beryl-tribute'), 0), /EARTH monsters for the rest of the Duel/, 'your EARTH Primite Dragon is locked');
  } },
  { id: 'ruling-serpent-set-same-turn', group: 'Rulings: Apophis', name: 'The Trap Set by Apophis the Serpent can be activated the same turn; a Trap you Set yourself cannot', run: () => {
    let p = start(scenario({ me: { hand: ['solemn-warning'], spells: [{ id: 'apophis-the-serpent', faceUp: false }] } }));
    p = play(p, 'Set Solemn Warning');
    p = play(p, 'Apophis the Serpent (Set)', 'Main Monster Zone 1', /Defense Position/, 'Apophis the Swamp Deity');
    const serpent = fieldUid(p.s, 0, 'apophis-the-serpent');
    expectEq(p.s.cards[serpent].loc.zone, 'mmz', 'Apophis the Serpent is a monster');
    expectEq(p.s.cards[serpent].position, 'defense', 'position');
    expectTrue(canPlay(p, 'Apophis the Swamp Deity (Set)'), 'the Swamp Deity Set this turn can be activated');
    const warning = fieldUid(p.s, 0, 'solemn-warning');
    expectMatch(canActivate(p.s, warning, getEffect('solemn-warning'), 0), /turn it was Set/, 'Solemn Warning Set this turn');
    p = play(p, 'Apophis the Swamp Deity (Set)', 'Main Monster Zone 2', /Attack Position/);
    expectContains(fieldNames(p.s), 'Apophis the Swamp Deity');
    expectEq(currentAtk(p.s, fieldUid(p.s, 0, 'apophis-the-swamp-deity')), 2000, 'Swamp Deity ATK');
  } },
  { id: 'ruling-mark-protection', group: 'Rulings: Temple', name: 'With Temple of the Kings, The Man with the Mark and your Apophis monsters survive card-effect destruction (Lightning Storm)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'the-man-with-the-mark' }, { id: 'apophis-the-serpent', asTrapMonster: true }, { id: 'gemini-elf' }], spells: [{ id: 'treasures-of-the-kings' }] }, opp: { hand: ['lightning-storm'], fillDeck: ODION_OPP } }), opp({ move: 'Lightning Storm', answers: [/Attack Position monsters/] }));
    expectEq(fieldNames(p.s).sort(), ['Apophis the Serpent', 'The Man with the Mark'], 'survivors');
    expectContains(gyNames(p.s), 'Gemini Elf');
  } },
  { id: 'ruling-mark-temple-and-battle', group: 'Rulings: Temple', name: 'Temple of the Kings (Treasures in the Field Zone) cannot be destroyed by card effects; Apophis cannot be destroyed by battle while Temple is up', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, phase: 'main1', me: { field: [{ id: 'the-man-with-the-mark' }, { id: 'apophis-the-serpent', asTrapMonster: true }], spells: [{ id: 'treasures-of-the-kings' }, { id: 'solemn-warning', faceUp: false }] }, opp: { hand: ['harpies-feather-duster'], field: [{ id: 'divine-serpent-apophis' }], fillDeck: ODION_OPP } }),
      opp({ move: "Harpie's Feather Duster" }, { move: 'Go to Battle Phase' }, { move: 'Divine Serpent Apophis attacks Apophis the Serpent' }));
    expectEq(currentName(p.s, p.s.players[0].field!), 'Temple of the Kings', 'Treasures is named Temple in the Field Zone');
    expectContains(gyNames(p.s), 'Solemn Warning');
    expectContains(fieldNames(p.s), 'Apophis the Serpent');
    expectEq(p.s.players[0].lp, 8000 - (2800 - 1600), 'battle damage still happens');
  } },
  { id: 'ruling-verdict', group: 'Rulings: Temple', name: 'Verdict of Anubis: negate + destroy their Spell, destroy all their monsters, burn half the original ATK', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'treasures-of-the-kings' }, { id: 'verdict-of-anubis', faceUp: false }, { id: 'solemn-warning', faceUp: false }, { id: 'dominus-purge', faceUp: false }] }, opp: { hand: ['harpies-feather-duster'], field: [{ id: 'divine-serpent-apophis' }, { id: 'gemini-elf' }], fillDeck: ODION_OPP } }), opp({ move: "Harpie's Feather Duster" }));
    p = play(p, 'Verdict of Anubis (Set)', /Yes/);
    expectContains(gyNames(p.s, 1), "Harpie's Feather Duster");
    expectEq(fieldNames(p.s, 1), [], 'their monsters are destroyed');
    expectEq(p.s.players[1].lp, 8000 - Math.floor((2800 + 1900) / 2), 'burn = half the total original ATK');
    expectEq(stNames(p.s).sort(), ['Dominus Purge', 'Solemn Warning', 'Treasures of the Kings'], 'your backrow survived');
  } },
  { id: 'ruling-verdict-needs-three', group: 'Rulings: Temple', name: 'Verdict of Anubis needs 3 OTHER Spells/Traps you control (Trap Monsters count)', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'verdict-of-anubis', faceUp: false }, { id: 'solemn-warning', faceUp: false }], field: [{ id: 'apophis-the-serpent', asTrapMonster: true }] }, opp: { hand: ['harpies-feather-duster'], fillDeck: ODION_OPP } });
    let p = start(s, opp({ move: "Harpie's Feather Duster" }));
    expectFalse(canPlay(p, 'Verdict of Anubis'), 'only 2 other Spells/Traps (Warning + Apophis monster)');
    const s2 = scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'verdict-of-anubis', faceUp: false }, { id: 'solemn-warning', faceUp: false }, { id: 'dominus-impulse', faceUp: false }], field: [{ id: 'apophis-the-serpent', asTrapMonster: true }] }, opp: { hand: ['harpies-feather-duster'], fillDeck: ODION_OPP } });
    p = start(s2, opp({ move: "Harpie's Feather Duster" }));
    expectTrue(canPlay(p, 'Verdict of Anubis'), '3 others incl. the Apophis Trap Monster');
  } },
  { id: 'ruling-warning-inherent', group: 'Rulings: Solemn', name: 'Solemn Warning negates an inherent Special Summon that starts no Chain (Divine Serpent Apophis by Tributing 2 Apophis)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'solemn-warning', faceUp: false }] }, opp: { field: [{ id: 'apophis-the-serpent', asTrapMonster: true }, { id: 'apophis-the-serpent', asTrapMonster: true }], extra: ['divine-serpent-apophis'], fillDeck: ODION_OPP } }), opp({ move: /Tributing 2 "Apophis" monsters/ }));
    expectEq(p.s.window?.kind, 'summon', 'Summon-negation window');
    expectEq(p.s.chain.length, 0, 'no Chain was started');
    p = play(p, 'Solemn Warning (Set)');
    expectEq(p.s.players[0].lp, 6000, 'paid 2000 LP');
    expectContains(gyNames(p.s, 1), 'Divine Serpent Apophis');
    expectEq(gyNames(p.s, 1).filter((n) => n === 'Apophis the Serpent').length, 2, 'the Tributes stay paid');
    expectEq(p.s.players[1].summonsThisTurn, 0, 'a negated Summon does not count as Summoned');
  } },
  { id: 'ruling-warning-activation', group: 'Rulings: Solemn', name: 'Solemn Warning vs an effect that Special Summons: negate the activation and destroy the card', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'solemn-warning', faceUp: false }] }, opp: { spells: [{ id: 'embodiment-of-apophis', faceUp: false }], fillDeck: ODION_OPP } }), opp({ move: 'Embodiment of Apophis' }));
    p = play(p, 'Solemn Warning (Set)');
    expectContains(gyNames(p.s, 1), 'Embodiment of Apophis');
    expectEq(fieldNames(p.s, 1), [], 'nothing was Summoned');
  } },
  { id: 'ruling-boarder-count', group: 'Rulings: Inspector Boarder', name: 'Inspector Boarder: 1 Link Monster on the field = 1 monster effect per player per turn; a negated activation still counts', run: () => {
    const s = scenario({ me: { hand: ['gemini-elf', 'anubis-the-last-judge'], field: [{ id: 'inspector-boarder', zone: 3 }, { id: 'link-spider', emz: 0 }] }, opp: { hand: ['effect-veiler', 'effect-veiler'], fillDeck: ODION_OPP } });
    let p = start(s, opp({ move: 'Effect Veiler', when: (x) => x.chain.length === 1, answers: ['Link Spider'] }));
    p = play(p, 'Link Spider: Special Summon');
    expectEq(gyNames(p.s, 1), ['Effect Veiler'], 'Veiler negated Link Spider');
    expectNotContains(fieldNames(p.s), 'Gemini Elf', 'Link Spider resolved with no effect');
    const anubis = findUid(p.s, 0, 'hand', 'anubis-the-last-judge');
    expectMatch(canActivate(p.s, anubis, getEffect('anubis-search'), 0), /Inspector Boarder/, 'your negated activation counted');
    const veiler2 = findUid(p.s, 1, 'hand', 'effect-veiler');
    expectMatch(canActivate(p.s, veiler2, getEffect('veiler'), 1), /Inspector Boarder/, 'the opponent used their 1 activation');
    expectEq(p.s.cards[fieldUid(p.s, 0, 'inspector-boarder')].counters, { p0: 1, p1: 1 }, 'counts per player');
  } },
  { id: 'ruling-boarder-zero', group: 'Rulings: Inspector Boarder', name: 'Inspector Boarder on a board with no Extra Deck/Ritual/Pendulum monsters: nobody can activate monster effects (hand traps included)', run: () => {
    const p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'inspector-boarder' }] }, opp: { hand: ['the-man-with-the-mark', 'ash-blossom-and-joyous-spring'], fillDeck: ODION_OPP } }), opp({ move: 'Normal Summon The Man with the Mark' }));
    expectContains(fieldNames(p.s, 1), 'The Man with the Mark');
    expectEq(p.s.chain.length, 0, 'its trigger could not be activated');
    expectEq(handNames(p.s, 1).sort(), ['Ash Blossom & Joyous Spring'], 'no search happened');
    expectMatch(canActivate(p.s, findUid(p.s, 1, 'hand', 'ash-blossom-and-joyous-spring'), getEffect('ash'), 1), /Inspector Boarder/);
  } },
  { id: 'ruling-counter-speed', group: 'Rulings: Chains', name: 'Only a Counter Trap (Spell Speed 3) can be chained to a Counter Trap', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'solemn-judgment', faceUp: false }] }, opp: { hand: ['harpies-feather-duster'], spells: [{ id: 'mystical-space-typhoon', faceUp: false }, { id: 'solemn-judgment', faceUp: false }], fillDeck: ODION_OPP } }), opp({ move: "Harpie's Feather Duster" }));
    const mv = legalMoves(p.s, 0).find((m) => m.label.includes('Solemn Judgment (Set)'));
    if (!mv) throw new CheckError('Solemn Judgment should be legal');
    const s = apply(p.s, mv.cmd);
    expectEq(s.window?.player, 1, 'the opponent may respond');
    const mst = fieldUid(s, 1, 'mystical-space-typhoon');
    const judg = fieldUid(s, 1, 'solemn-judgment');
    expectMatch(canActivate(s, mst, getEffect('mst'), 1), /Spell Speed 3/, 'MST (Spell Speed 2) cannot respond');
    expectEq(canActivate(s, judg, getEffect('solemn-judgment'), 1), null, 'their Solemn Judgment (Spell Speed 3) can');
  } },
  { id: 'ruling-set-trap-turn', group: 'Rulings: Chains', name: 'A Normal Trap cannot be activated the turn it was Set (it can from the next turn)', run: () => {
    let p = start(scenario({ me: { hand: ['dominus-purge'] }, opp: { fillDeck: ODION_OPP } }));
    p = play(p, 'Set Dominus Purge');
    const purge = fieldUid(p.s, 0, 'dominus-purge');
    expectMatch(canActivate(p.s, purge, getEffect('dominus-purge'), 0), /turn it was Set/);
    const endMove = legalMoves(p.s, 0).find((m) => m.label === 'End Turn')!;
    const next = apply(p.s, endMove.cmd);
    expectEq(next.turn, 2, 'next turn');
    expectFalse(/turn it was Set/.test(canActivate(next, purge, getEffect('dominus-purge'), 0) ?? ''), 'no longer blocked by the Set-turn rule');
  } },
];
