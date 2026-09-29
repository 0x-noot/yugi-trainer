/** Core engine mechanics: Summons (Tribute, Synchro, Xyz, Link, Ritual, Fusion, procedures), windows, triggers, AI. */
import '../effects';
import { PRIMITE_TRAPS_DECK, metaDeck, expandDeck } from '../../cards/decks';
import { scenario, fieldUid, findUid } from '../scenario';
import { apply, canActivate } from '../commands';
import { legalMoves } from '../legal';
import { makeCtx } from '../ctx';
import { performRitualSummon, performFusionSummon } from '../summon';
import { createGame, currentAtk, currentName, isTrapNow, isMonsterNow } from '../state';
import { baselineAI, runAI } from '../ai';
import { getEffect, NeedDecision } from '../effects/types';
import type { GameState } from '../types';
import type { Check } from './index';
import { start, play, playHold, opp, canPlay, fieldNames, gyNames, handNames, expectEq, expectTrue, expectFalse, expectContains, expectNotContains, expectMatch, CheckError, resolvePick, type Pick } from './harness';

const OPP_DECK = { main: ['gemini-elf', 'gemini-elf', 'kewl-tune-cue', 'kewl-tune-mix', 'opticlops', 'solemn-warning'] };
const G = 'Engine';

/** Run an engine helper inside a synthetic effect context, answering its prompts with `picks`. */
function runHelper(s: GameState, cardUid: string, fn: (ctx: ReturnType<typeof makeCtx>) => void, picks: Pick[]): GameState {
  const choices: unknown[] = [];
  for (let guard = 0; guard < 20; guard++) {
    const t = structuredClone(s);
    const ctx = makeCtx(t, 0, t.cards[cardUid], { choices: choices.slice(), i: 0, keyCounter: 0 });
    try { fn(ctx); return t; }
    catch (e) {
      if (!(e instanceof NeedDecision)) throw e;
      const pick = picks[choices.length];
      if (pick === undefined) throw new CheckError(`Helper needs an answer for: ${e.prompt.title} — options: ${e.prompt.options.map((o) => o.label).join(' | ')}`);
      choices.push(resolvePick(e.prompt, pick));
    }
  }
  throw new CheckError('Too many prompts');
}

/** End the turn of whoever is the turn player, letting the other side pass any window, and stop at the start of the next turn. */
function advance(s: GameState): GameState {
  let t = apply(s, { type: 'endTurn' });
  for (let i = 0; i < 10 && t.window; i++) t = apply(t, { type: 'pass' });
  if (t.endTurnRequested) t = apply(t, { type: 'endTurn' });
  for (let i = 0; i < 10 && t.window; i++) t = apply(t, { type: 'pass' });
  return t;
}

export const engineChecks: Check[] = [
  { id: 'tribute-1', group: `${G}: Summons`, name: 'Tribute Summon: a Level 5-6 monster needs 1 Tribute (Bystial Magnamhut, Level 6)', run: () => {
    let p = start(scenario({ me: { hand: ['bystial-magnamhut'], field: [{ id: 'gemini-elf' }] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Tribute Summon Bystial Magnamhut (1 Tribute)');
    expectEq(fieldNames(p.s), ['Bystial Magnamhut']);
    expectEq(gyNames(p.s), ['Gemini Elf']);
    expectEq(p.s.cards[fieldUid(p.s, 0, 'bystial-magnamhut')].summonKind, 'tribute', 'counts as a Tribute Summon');
  } },
  { id: 'tribute-either-side', group: `${G}: Summons`, name: 'Tribute permissions: The Winged Dragon of Ra - Sphere Mode Tributes 3 of the OPPONENT\'s monsters and is Summoned to their field; it cannot be Set', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['the-winged-dragon-of-ra-sphere-mode'] }, opp: { field: [{ id: 'gemini-elf' }, { id: 'kewl-tune-cue' }, { id: 'opticlops' }], fillDeck: OPP_DECK } }));
    expectFalse(canPlay(p, 'Tribute Set The Winged Dragon'), 'cannot be Normal Set');
    p = play(p, /Tribute Summon The Winged Dragon of Ra/);
    expectEq(fieldNames(p.s, 1), ['The Winged Dragon of Ra - Sphere Mode'], 'on their field');
    expectEq(gyNames(p.s, 1).length, 3, '3 of their monsters Tributed');
  } },
  { id: 'nomi', group: `${G}: Summons`, name: '"Cannot be Normal Summoned/Set" monsters are never offered as a Normal Summon (Black Chaos)', run: () => {
    const p = start(scenario({ me: { hand: ['black-chaos'] }, opp: { fillDeck: OPP_DECK } }));
    expectFalse(legalMoves(p.s, 0).some((m) => m.label.includes('Normal Summon Black Chaos') || m.label.includes('Set Black Chaos')), 'not offered');
  } },
  { id: 'synchro-levels', group: `${G}: Summons`, name: 'Synchro Summon needs exactly 1 Tuner + non-Tuners whose Levels add up (3 + 4 ≠ 8)', run: () => {
    const p = start(scenario({ me: { field: [{ id: 'kewl-tune-cue' }, { id: 'gil-garth' }], extra: ['accel-synchro-stardust-dragon'] }, opp: { fillDeck: OPP_DECK } }));
    expectFalse(canPlay(p, 'Synchro Summon Accel Synchro Stardust Dragon'), 'Levels 3 + 4 = 7');
  } },
  { id: 'ritual-helper', group: `${G}: Summons`, name: 'Ritual Summon procedure (for M1): Tribute monsters whose Levels equal or exceed the Ritual Monster\'s Level', run: () => {
    const s = scenario({ me: { hand: ['black-luster-soldier-soldier-of-light-and-darkness', 'gemini-elf', 'dark-hole'], field: [{ id: 'gil-garth' }] }, opp: { fillDeck: OPP_DECK } });
    const spell = findUid(s, 0, 'hand', 'dark-hole');
    const t = runHelper(s, spell, (ctx) => { performRitualSummon(ctx, { ritual: (d) => d.name.startsWith('Black Luster Soldier'), mode: 'atLeast', effectCard: spell }); }, ['Black Luster Soldier - Soldier of Light and Darkness', ['Gemini Elf', 'Gil Garth'], 'Main Monster Zone 2']);
    const bls = fieldUid(t, 0, 'black-luster-soldier-soldier-of-light-and-darkness');
    expectEq(t.cards[bls].summonKind, 'ritual', 'Ritual Summoned');
    expectEq(gyNames(t).sort(), ['Gemini Elf', 'Gil Garth']);
    let threw = false;
    try { runHelper(s, spell, (ctx) => { performRitualSummon(ctx, { ritual: () => true, mode: 'atLeast', effectCard: spell }); }, ['Black Luster Soldier - Soldier of Light and Darkness', ['Gemini Elf']]); } catch { threw = true; }
    expectTrue(threw, 'Level 4 alone is not enough for a Level 8');
  } },
  { id: 'fusion-helper', group: `${G}: Summons`, name: 'Fusion Summon by effect: Dark Magician of Destruction from "Dark Magician" + 1 LIGHT or DARK monster', run: () => {
    const s = scenario({ me: { hand: ['dark-magician', 'dark-hole'], field: [{ id: 'gil-garth' }], extra: ['dark-magician-of-destruction'] }, opp: { fillDeck: OPP_DECK } });
    const spell = findUid(s, 0, 'hand', 'dark-hole');
    const t = runHelper(s, spell, (ctx) => { performFusionSummon(ctx, { sources: { hand: true, field: true }, mode: 'send', effectCard: spell, label: 'test' }); }, ['Dark Magician of Destruction', ['Dark Magician [hand]', 'Gil Garth [field]'], 'Main Monster Zone 1']);
    expectContains(fieldNames(t), 'Dark Magician of Destruction');
    expectEq(t.cards[fieldUid(t, 0, 'dark-magician-of-destruction')].summonKind, 'fusion');
  } },
  { id: 'link-zones', group: `${G}: Summons`, name: 'Link Monsters go to the Extra Monster Zone (or a zone a Link Monster points to)', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'gemini-elf', zone: 0 }, { id: 'gil-garth', zone: 1 }] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, /Link Summon I:P Masquerena/, 'Extra Monster Zone Right');
    expectEq(p.s.emz[1] && currentName(p.s, p.s.emz[1]), 'I:P Masquerena');
  } },
  { id: 'summon-window-only-when-negatable', group: `${G}: Windows`, name: 'The Summon-negation window only opens when the opponent can negate (no stall otherwise)', run: () => {
    const s = scenario({ me: { hand: ['gemini-elf'] }, opp: { fillDeck: OPP_DECK } });
    const s2 = apply(s, legalMoves(s, 0).find((m) => m.label === 'Normal Summon Gemini Elf')!.cmd);
    expectEq(s2.summoning, null, 'completed at once');
    const t = scenario({ me: { hand: ['gemini-elf'] }, opp: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: OPP_DECK } });
    const t2 = apply(t, legalMoves(t, 0).find((m) => m.label === 'Normal Summon Gemini Elf')!.cmd);
    expectEq(t2.window?.kind, 'summon', 'their Solemn Warning opens the window');
    expectEq(t2.window?.player, 1);
  } },
  { id: 'ai-responds', group: `${G}: Windows`, name: 'The AI can respond during your turn (Solemn Warning on your Tribute Summon)', run: () => {
    const p = start(scenario({ me: { hand: ['bystial-magnamhut'], field: [{ id: 'gemini-elf' }] }, opp: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: OPP_DECK } }), opp({ move: 'Solemn Warning (Set)' }));
    const q = play(p, 'Tribute Summon Bystial Magnamhut');
    expectEq(fieldNames(q.s), [], 'negated');
    expectEq(q.s.players[1].lp, 6000);
  } },
  { id: 'user-responds-opp-turn', group: `${G}: Windows`, name: 'You get priority after the opponent\'s actions on their turn (quick window after a Summon; response window after an activation)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'infinite-impermanence', faceUp: false }] }, opp: { hand: ['kewl-tune-reco'], fillDeck: OPP_DECK } }), opp({ move: 'Normal Summon Kewl Tune Reco' }, { move: 'Kewl Tune Reco: Normal/Special' }));
    expectEq(p.s.chain.length, 1, 'their trigger is on the Chain');
    expectEq(p.s.window?.player, 0, 'you hold priority');
    p = play(p, 'Infinite Impermanence (Set)', 'Kewl Tune Reco');
    expectNotContains(handNames(p.s, 1), 'Kewl Tune Mix', 'the negated monster\'s trigger resolved with no effect');
  } },
  { id: 'chain-lifo', group: `${G}: Windows`, name: 'Chains resolve last-in first-out: Called by the Grave on Ash lets the search resolve', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['primite-lordly-lode', 'called-by-the-grave'] }, opp: { hand: ['ash-blossom-and-joyous-spring'], fillDeck: OPP_DECK } }), opp({ move: 'Ash Blossom' }));
    p = playHold(p, 'Primite Lordly Lode: Activate');
    expectEq(p.s.chain.length, 2, 'Ash is Chain Link 2');
    p = play(p, 'Called by the Grave', 'Ash Blossom & Joyous Spring', 'Primite Drillbeam');
    expectContains(handNames(p.s), 'Primite Drillbeam');
  } },
  { id: 'trap-monster-stats', group: `${G}: Trap Monsters`, name: 'A Trap Card Summoned as a monster uses its printed monster stats on the field (Paleozoic: a Normal Monster, not a Trap); they are gone when it leaves', run: () => {
    let p = start(scenario({ turn: 3, me: { gy: ['paleozoic-olenoides'], spells: [{ id: 'infinite-impermanence', faceUp: false }], hand: ['dark-hole'] }, opp: { field: [{ id: 'kewl-tune-mix' }], fillDeck: OPP_DECK } }));
    p = playHold(p, 'Infinite Impermanence (Set)', 'Kewl Tune Mix');
    p = play(p, 'Paleozoic Olenoides: A Trap Card was activated', 'Main Monster Zone 1', /Attack Position/);
    const u = fieldUid(p.s, 0, 'paleozoic-olenoides');
    expectTrue(isMonsterNow(p.s, u) && !isTrapNow(p.s, u), 'a monster, not a Trap');
    expectEq(currentAtk(p.s, u), 1200);
    p = play(p, 'Dark Hole:');
    expectEq(p.s.cards[u].trapMonster, undefined, 'no monster stats once it left');
    expectFalse(isMonsterNow(p.s, u), 'just a Trap Card again');
  } },
  { id: 'soft-opt', group: `${G}: Once per turn`, name: 'Soft once per turn ("Once per turn:") is per card: two Daigusto Emeral can each use it', run: () => {
    let p = start(scenario({ turn: 3, me: { field: [{ id: 'daigusto-emeral', materials: ['gil-garth'] }, { id: 'daigusto-emeral', materials: ['opticlops'] }], gy: ['gemini-elf', 'la-jinn-the-mystical-genie-of-the-lamp'] }, opp: { fillDeck: OPP_DECK } }));
    p = play(p, 'Daigusto Emeral:', /non-Effect/, 'Gemini Elf', /Main Monster Zone/, 'Attack Position');
    expectTrue(canPlay(p, 'Daigusto Emeral:'), 'the second copy can still use it');
  } },
  { id: 'bagooska-upkeep', group: `${G}: Triggers`, name: 'Bagooska\'s Standby Phase detach is upkeep, not an effect: no Chain, not optional, and its own Defense lock does not negate it (Konami OCG database, 2021-04-28)', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', materials: ['gemini-elf'], position: 'defense' }] }, opp: { fillDeck: OPP_DECK } });
    const p = start(s);
    expectEq(p.s.turn, 3, 'your turn');
    const b = p.s.cards[fieldUid(p.s, 0, 'number-41-bagooska-the-terribly-tired-tapir')];
    expectEq(b.materials.length, 0, 'the material was detached even in Defense Position');
    expectEq(b.position, 'defense');
    expectContains(gyNames(p.s, 0), 'Gemini Elf');
    expectFalse(p.s.events.some((ev) => ev.t === 'negate'), 'nothing was negated');
    expectFalse(legalMoves(p.s, 0).some((m) => m.label.includes('Standby Phase: detach')), 'no activation to make or chain to');
  } },
  { id: 'bagooska-upkeep-destroy', group: `${G}: Triggers`, name: 'Bagooska with no material left is destroyed in your Standby Phase', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', materials: [], position: 'defense' }] }, opp: { fillDeck: OPP_DECK } });
    const p = start(s);
    expectEq(p.s.turn, 3, 'your turn');
    expectEq(fieldNames(p.s, 0), [], 'destroyed');
    expectContains(gyNames(p.s, 0), 'Number 41: Bagooska the Terribly Tired Tapir');
  } },
  { id: 'damage-step-trigger', group: `${G}: Triggers`, name: 'Start of the Damage Step triggers (Prohibited Power Patron Portal Terminus banishes the monster a Power Patron battles)', run: () => {
    let p = start(scenario({ turn: 3, phase: 'battle', me: { field: [{ id: 'elfnote-power-patron' }], gy: ['prohibited-power-patron-portal-terminus'] }, opp: { field: [{ id: 'gil-garth' }], fillDeck: OPP_DECK } }));
    p = play(p, 'Elfnote Power Patron attacks Gil Garth');
    p = play(p, 'Prohibited Power Patron Portal - Terminus: Start of the Damage Step');
    expectEq(fieldNames(p.s, 1), [], 'banished at the start of the Damage Step');
    expectEq(p.s.players[1].banished.length, 1);
  } },
  { id: 'first-turn', group: `${G}: Turn flow`, name: 'Duel start: 5-card hands, the first player does not draw or attack on turn 1; the second player draws', run: () => {
    const s = createGame({ seed: 11, decks: [{ main: expandDeck(PRIMITE_TRAPS_DECK.main), extra: expandDeck(PRIMITE_TRAPS_DECK.extra) }, { main: expandDeck(metaDeck('M1').deck.main), extra: expandDeck(metaDeck('M1').deck.extra) }] });
    expectEq(s.players[0].hand.length, 5); expectEq(s.players[1].hand.length, 5);
    expectTrue(legalMoves(s, 0).some((m) => m.label.includes('no Battle Phase on turn 1')), 'no Battle Phase');
    const s2 = advance(s);
    expectEq(s2.turn, 2); expectEq(s2.players[1].hand.length, 6, 'second player drew');
  } },
  { id: 'ai-baseline', group: `${G}: AI`, name: 'AI driver: two baseline AIs play 6 turns of Primite Traps vs M1 without an illegal state', run: () => {
    const s = createGame({ seed: 5, decks: [{ main: expandDeck(PRIMITE_TRAPS_DECK.main), extra: expandDeck(PRIMITE_TRAPS_DECK.extra) }, { main: expandDeck(metaDeck('M1').deck.main), extra: expandDeck(metaDeck('M1').deck.extra) }] });
    let t = s;
    for (let i = 0; i < 6 && !t.result; i++) { const before = t.turn; t = runAI(t, { 0: baselineAI, 1: baselineAI }, 300); if (t.turn === before && !t.result) throw new CheckError(`AI stalled on turn ${t.turn}: ${t.lastError}`); }
    expectTrue(t.turn >= 6 || !!t.result, 'turns advanced');
    expectEq(t.lastError, null, 'no illegal command left behind');
  } },
  { id: 'dominus-lock-persists', group: `${G}: Restrictions`, name: 'A Dominus lock is permanent: it survives the end of the turn', run: () => {
    const s = scenario({ me: { field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gil-garth'] }], flags: { lockedAttributes: ['LIGHT', 'EARTH', 'WIND'] } }, opp: { field: [{ id: 'gil-garth' }], fillDeck: OPP_DECK } });
    const s2 = advance(advance(s));
    expectEq(s2.turn, 3);
    expectEq(s2.players[0].flags.lockedAttributes, ['LIGHT', 'EARTH', 'WIND']);
    expectMatch(canActivate(s2, fieldUid(s2, 0, 'castel-the-skyblaster-musketeer'), getEffect('castel-facedown'), 0), /WIND/);
  } },
  { id: 'column-rider', group: `${G}: Restrictions`, name: 'Infinite Impermanence Set: the other Spell/Trap effects in its column are negated this turn', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'infinite-impermanence', faceUp: false, zone: 1 }] }, opp: { hand: ['opticlops'], spells: [{ id: 'mind-shuffle', faceUp: true, zone: 3 }], fillDeck: { main: ['black-luster-soldier-soldier-of-light-and-darkness', 'gil-garth'] } } }),
      opp({ move: 'Normal Summon Opticlops' }, { move: 'Mind Shuffle: Add 1 monster', when: (x) => x.chain.length === 0 }));
    p = play(p, 'Infinite Impermanence (Set)', 'Opticlops');
    expectTrue(p.s.events.some((e) => e.t === 'log' && e.text.startsWith('Infinite Impermanence: other Spell/Trap effects in column 2')), 'column 2 (their zone 4) was negated');
    expectTrue(p.s.events.some((e) => e.t === 'activate' && e.label.startsWith('Mind Shuffle: Add')), 'they used Mind Shuffle');
    expectNotContains(handNames(p.s, 1), 'Black Luster Soldier - Soldier of Light and Darkness', 'their Mind Shuffle in that column resolved with no effect');
  } },
];
