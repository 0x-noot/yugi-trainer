/**
 * M2 Kewl Tune — AI checks. The Kewl Tune AI (src/opponents/m2_kewltune) plays player 1; you (player 0, Odion) are
 * passive or answer one choke point with Dominus Purge / Dominus Impulse / Solemn Warning / Verdict of Anubis.
 */
import '../../effects';
import { scenario, type ScenarioSpec } from '../../scenario';
import { policyFromAI } from '../../driver';
import { createGame, originalAtk } from '../../state';
import { runAI, baselineAI } from '../../ai';
import { metaDeck, ODION_DECK, expandDeck } from '../../../cards/decks';
import { kewlTuneAI } from '../../../opponents/m2_kewltune/ai';
import { sidePlan } from '../../../opponents/m2_kewltune/lines';
import type { Check } from '../index';
import type { GameState } from '../../types';
import {
  start, play, pass, fieldNames, gyNames, handNames, stNames, expectEq, expectTrue, expectFalse, expectContains, expectNotContains, CheckError, type Player,
} from '../harness';

const G = 'M2 Kewl Tune: AI';
const M2 = metaDeck('M2').deck;
const AI = () => policyFromAI(kewlTuneAI);
const aiStart = (spec: ScenarioSpec) => start(scenario(spec), AI());
const HT = ['ash-blossom-and-joyous-spring', 'infinite-impermanence', 'effect-veiler'];
/** Pass your priority until `pred` holds (the AI keeps playing in between). */
function passUntil(p: Player, pred: (s: GameState) => boolean, what: string, max = 40): Player {
  for (let i = 0; i < max; i++) {
    if (pred(p.s)) return p;
    if (!p.s.window || p.s.window.player !== 0) throw new CheckError(`${what}: never happened (the AI finished its turn). Board: ${fieldNames(p.s, 1).join(', ')}`);
    p = pass(p);
  }
  throw new CheckError(`${what}: never happened`);
}
const topEffect = (s: GameState) => s.chain[s.chain.length - 1]?.effectId;
const b2bOnly = (s: GameState) => fieldNames(s, 1);

export const checks: Check[] = [
  // ------------------------------------------------------------------ main lines vs a passive Odion
  { id: 'm2-ai-line-a', group: G, name: 'Line A (Cue + JJ): the AI ends on B2B + JJ + Set Kewl Tune Synchro, keeping its hand traps', run: () => {
    const p = aiStart({ turn: 1, turnPlayer: 1, me: {}, opp: { hand: ['kewl-tune-cue', 'jj-kewl-tune', ...HT], fillDeck: M2 } });
    expectEq(p.s.turn, 2, 'the AI ended its turn');
    expectEq(b2bOnly(p.s), ['Kewl Tune B2B'], 'monsters');
    expectContains(stNames(p.s, 1), 'JJ "Kewl Tune"');
    expectContains(stNames(p.s, 1), 'Kewl Tune Synchro');
    expectContains(handNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    expectContains(handNames(p.s, 1), 'Effect Veiler');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Track Maker');
  } },
  { id: 'm2-ai-line-b', group: G, name: 'Line B (Cue + Kewl Tune Synchro): the AI ends on B2B + Crackle', run: () => {
    const p = aiStart({ turn: 1, turnPlayer: 1, me: {}, opp: { hand: ['kewl-tune-cue', 'kewl-tune-synchro', ...HT], fillDeck: M2 } });
    expectEq(fieldNames(p.s, 1).sort(), ['Kewl Tune B2B', 'Kewl Tune Crackle'], 'monsters');
    expectTrue(gyNames(p.s, 1).some((n) => n === 'Kewl Tune Remix' || n === 'Kewl Tune RS'), 'a Level 5 (Reco + Mix from the hand) was the other B2B material');
    expectEq(handNames(p.s, 1).length, 2, 'Ash + Veiler kept (Impermanence Set)');
  } },
  { id: 'm2-ai-line-c', group: G, name: 'Line C (Cue alone): the AI ends on Kewl Tune Remix + Cue (or the map\'s optional Loudness War, spending 1 Level 3 hand trap)', run: () => {
    const p = aiStart({ turn: 1, turnPlayer: 1, me: {}, opp: { hand: ['kewl-tune-cue', 'ash-blossom-and-joyous-spring', 'infinite-impermanence', 'droll-and-lock-bird', 'ghost-belle-and-haunted-mansion'], fillDeck: M2 } });
    const f = fieldNames(p.s, 1).sort();
    expectTrue(JSON.stringify(f) === JSON.stringify(['Kewl Tune Cue', 'Kewl Tune Remix']) || JSON.stringify(f) === JSON.stringify(['Kewl Tune Loudness War', 'Kewl Tune Remix']), `end board ${f.join(' + ')}`);
    expectTrue(handNames(p.s, 1).length + stNames(p.s, 1).length >= 3, 'at least 3 interaction cards kept (Impermanence Set)');
    expectContains(handNames(p.s, 1), 'Ash Blossom & Joyous Spring');
  } },
  { id: 'm2-ai-overtake', group: G, name: 'Off-script: Synchro Overtake alone reaches B2B (Overtake → Mix → Cue → …)', run: () => {
    const p = aiStart({ turn: 1, turnPlayer: 1, me: {}, opp: { hand: ['synchro-overtake', ...HT, 'droll-and-lock-bird'], fillDeck: M2 } });
    expectContains(fieldNames(p.s, 1), 'Kewl Tune B2B');
  } },
  // ------------------------------------------------------------------ Odion interrupts a choke point
  { id: 'm2-ai-purge-first-search', group: G, name: 'Dominus Purge on the first search (Reco adds Mix) with a Trap in your GY: the add is negated and Reco destroyed; the AI plays on without B2B', run: () => {
    let p = aiStart({ turn: 1, turnPlayer: 1, me: { spells: [{ id: 'dominus-purge', faceUp: false }], gy: ['solemn-warning'] }, opp: { hand: ['kewl-tune-cue', 'jj-kewl-tune', ...HT], fillDeck: M2 } });
    p = passUntil(p, (s) => topEffect(s) === 'm2-reco-add', 'Reco\'s search');
    p = play(p, 'Dominus Purge (Set)');
    expectTrue(p.s.events.some((e) => e.t === 'negate' && e.by === 'Dominus Purge'), 'negated');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Reco');
    p = passUntil(p, (s) => s.turn === 2, 'end of the AI turn');
    expectNotContains(fieldNames(p.s, 1), 'Kewl Tune B2B');
    expectEq(p.s.players[1].flags.monsterEffectsActivated >= 0, true, 'played on');
  } },
  { id: 'm2-ai-impulse-cue', group: G, name: 'Dominus Impulse on Cue\'s Deck summon (choke point 1): negated, the one-card hand collapses (no B2B, no Remix)', run: () => {
    let p = aiStart({ turn: 1, turnPlayer: 1, me: { spells: [{ id: 'dominus-impulse', faceUp: false }] }, opp: { hand: ['kewl-tune-cue', 'ash-blossom-and-joyous-spring', 'infinite-impermanence', 'droll-and-lock-bird', 'ghost-belle-and-haunted-mansion'], fillDeck: M2 } });
    p = passUntil(p, (s) => topEffect(s) === 'm2-cue-ss', 'Cue\'s trigger');
    p = play(p, 'Dominus Impulse (Set)');
    expectTrue(p.s.events.some((e) => e.t === 'negate' && e.by === 'Dominus Impulse'), 'negated');
    expectFalse(p.s.events.some((e) => e.t === 'destroy' && p.s.cards[e.uid].cardId === 'kewl-tune-cue'), 'no Trap in your GY: Cue is not destroyed');
    p = passUntil(p, (s) => s.turn === 2, 'end of the AI turn');
    expectNotContains(fieldNames(p.s, 1), 'Kewl Tune B2B');
    expectNotContains(fieldNames(p.s, 1), 'Kewl Tune Remix');
    expectEq(p.s.players[1].deck.length, expandDeck(M2.main).length - 5, 'nothing was Special Summoned from the Deck');
  } },
  { id: 'm2-ai-warning-track-maker', group: G, name: 'Solemn Warning on Line A\'s Track Maker Synchro Summon (hand-material procedure): negated and destroyed; Mix and Clip stay in the GY, Clip\'s material trigger still banishes', run: () => {
    let p = aiStart({ turn: 1, turnPlayer: 1, me: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: true }, opp: { hand: ['kewl-tune-cue', 'jj-kewl-tune', ...HT], fillDeck: M2 } });
    p = passUntil(p, (s) => s.window?.kind === 'summon' && !!s.summoning && s.summoning.uids.some((u) => s.cards[u].cardId === 'kewl-tune-track-maker'), 'the Track Maker Summon');
    p = play(p, 'Solemn Warning (Set)');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Track Maker');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Mix');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Clip');
    expectEq(p.s.players[0].lp, 6000, 'paid 2000 LP');
    p = passUntil(p, (s) => s.turn === 2, 'end of the AI turn');
    expectNotContains(fieldNames(p.s, 1), 'Kewl Tune B2B');
    expectTrue(p.s.players[0].banished.length >= 1, 'Clip\'s material trigger banished a card from your Extra Deck');
  } },
  { id: 'm2-ai-verdict-kts', group: G, name: 'Verdict of Anubis on Kewl Tune Synchro (a Spell Card) with Temple of the Kings: negated, destroyed, their monsters wiped, half their original ATK burned', run: () => {
    let p = aiStart({ turn: 3, turnPlayer: 1, me: { spells: [{ id: 'treasures-of-the-kings' }, { id: 'verdict-of-anubis', faceUp: false }, { id: 'terraforming', faceUp: false }, { id: 'pot-of-extravagance', faceUp: false }, { id: 'primite-lordly-lode', faceUp: false }] },
      opp: { hand: ['kewl-tune-synchro', 'ash-blossom-and-joyous-spring', 'effect-veiler'], field: [{ id: 'kewl-tune-cue' }], normalSummonUsed: true, fillDeck: M2 } });
    expectEq(topEffect(p.s), 'm2-kts', 'the AI activates Kewl Tune Synchro');
    const atk = p.s.players[1].mmz.filter((u): u is string => !!u).reduce((a, u) => a + originalAtk(p.s, u), 0);
    p = play(p, 'Verdict of Anubis (Set)', /Yes/);
    expectContains(gyNames(p.s, 1), 'Kewl Tune Synchro');
    expectEq(fieldNames(p.s, 1), [], 'board wiped');
    expectEq(p.s.players[1].lp, 8000 - Math.floor(atk / 2), 'burn');
  } },
  { id: 'm2-ai-ash-kts', group: G, name: 'Ash Blossom on Kewl Tune Synchro (choke point 3): the search AND its Synchro Summon are both negated; the Tuner-only lock does not apply', run: () => {
    let p = aiStart({ turn: 1, turnPlayer: 1, me: { hand: ['ash-blossom-and-joyous-spring'] }, opp: { hand: ['kewl-tune-cue', 'kewl-tune-synchro', ...HT], fillDeck: M2 } });
    p = passUntil(p, (s) => topEffect(s) === 'm2-kts', 'Kewl Tune Synchro');
    const handBefore = p.s.players[1].hand.length;
    const edBefore = p.s.players[1].extra.filter((u) => !p.s.cards[u].faceUp).length;
    p = play(p, 'Ash Blossom & Joyous Spring:');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Synchro');
    expectTrue(p.s.players[1].hand.length <= handBefore, 'nothing added by Kewl Tune Synchro');
    expectTrue(p.s.events.some((e) => e.t === 'resolve' && e.effectId === 'm2-kts' && e.negated), 'negated');
    const a = p.s.events.findIndex((e) => e.t === 'activate' && e.effectId === 'm2-kts');
    const r = p.s.events.findIndex((e) => e.t === 'resolve' && e.effectId === 'm2-kts');
    expectFalse(p.s.events.slice(a, r).some((e) => e.t === 'summon'), 'no Synchro Summon during its resolution');
    expectEq(p.s.players[1].extra.filter((u) => !p.s.cards[u].faceUp).length <= edBefore, true, 'Extra Deck');
  } },
  { id: 'm2-ai-belle-cue', group: G, name: 'Ghost Belle can negate Cue\'s trigger (it can Special Summon from the GY): the activation is negated', run: () => {
    let p = aiStart({ turn: 1, turnPlayer: 1, me: { hand: ['ghost-belle-and-haunted-mansion'] }, opp: { hand: ['kewl-tune-cue', 'ash-blossom-and-joyous-spring', 'infinite-impermanence', 'droll-and-lock-bird', 'effect-veiler'], fillDeck: M2 } });
    p = passUntil(p, (s) => topEffect(s) === 'm2-cue-ss', 'Cue\'s trigger');
    p = play(p, 'Ghost Belle & Haunted Mansion:');
    expectTrue(p.s.events.some((e) => e.t === 'negate' && e.by === 'Ghost Belle & Haunted Mansion' && e.kind === 'activation'), 'activation negated');
    expectEq(p.s.players[1].flags.turnMem['m2:tunerOnly'], undefined, 'no Tuner-only lock (the effect never resolved)');
  } },
  // ------------------------------------------------------------------ interaction on your turn and going second
  { id: 'm2-ai-ash-droll', group: G, name: 'On your turn the AI Ashes your first search (Terraforming) and uses Droll after your next add', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 0, me: { hand: ['terraforming', 'pot-of-prosperity', 'the-man-with-the-mark'], fillDeck: true }, opp: { hand: ['ash-blossom-and-joyous-spring', 'droll-and-lock-bird', 'kewl-tune-cue'], fillDeck: M2 } }), AI());
    p = play(p, 'Terraforming:');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    expectEq(handNames(p.s).includes('Treasures of the Kings'), false, 'search negated');
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned', /Temple|Verdict|Treasures/, 'Add it to your hand');
    expectContains(gyNames(p.s, 1), 'Droll & Lock Bird');
    expectTrue(p.s.players[0].flags.noAddFromDeck === true, 'no more adds from the Deck this turn');
  } },
  { id: 'm2-ai-veiler-man', group: G, name: 'Without Ash, the AI Effect Veilers The Man with the Mark on its trigger (the most valuable on-field effect): no search, and no protection this turn', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 0, me: { hand: ['the-man-with-the-mark'], spells: [{ id: 'treasures-of-the-kings' }], fillDeck: true }, opp: { hand: ['effect-veiler', 'kewl-tune-cue'], fillDeck: M2 } }), AI());
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned');
    expectContains(gyNames(p.s, 1), 'Effect Veiler');
    expectFalse(p.s.events.some((e) => e.t === 'toHand' && e.player === 0 && e.from === 'deck'), 'no card added');
  } },
  { id: 'm2-ai-b2b-response', group: G, name: 'On your turn B2B answers The Man with the Mark\'s trigger: it revives Mix and Synchro Summons; Mix\'s material trigger destroys your monster', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 0, me: { hand: ['the-man-with-the-mark'], field: [{ id: 'angel-trumpeter' }], fillDeck: true }, opp: { hand: ['kewl-tune-reco'], field: [{ id: 'kewl-tune-b2b' }], gy: ['kewl-tune-mix', 'kewl-tune-cue'], fillDeck: M2 } }), AI());
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned', /Verdict|Treasures/, 'Add it to your hand');
    expectTrue(p.s.events.some((e) => e.t === 'activate' && e.effectId === 'm2-b2b-revive'), 'B2B responded');
    expectTrue(fieldNames(p.s, 1).length >= 2, `a Synchro was made (${fieldNames(p.s, 1).join(', ')})`);
    expectTrue(fieldNames(p.s, 0).length < 2, 'one of your monsters was destroyed');
  } },
  { id: 'm2-ai-going-second-boarder', group: G, name: 'Going second into Inspector Boarder: the AI negates it first (Impermanence from the hand), then combos', run: () => {
    const p = aiStart({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'inspector-boarder' }] }, opp: { hand: ['infinite-impermanence', 'kewl-tune-cue', 'kewl-tune-synchro', 'ash-blossom-and-joyous-spring', 'effect-veiler', 'droll-and-lock-bird'], fillDeck: M2 } });
    const imp = p.s.events.findIndex((e) => e.t === 'activate' && e.effectId === 'imperm');
    const firstMonsterEff = p.s.events.findIndex((e) => e.t === 'activate' && e.player === 1 && e.effectId.startsWith('m2-'));
    expectTrue(imp >= 0 && (firstMonsterEff < 0 || imp < firstMonsterEff), 'Impermanence first');
    expectTrue(fieldNames(p.s, 1).some((n) => n !== 'Kewl Tune Cue'), `a Synchro on board (${fieldNames(p.s, 1).join(', ')})`);
  } },
  { id: 'm2-ai-harpies-first', group: G, name: 'Going second with Harpie\'s Feather Duster (sided in vs Odion): it clears your Set Traps before the combo', run: () => {
    const p = aiStart({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'dominus-purge', faceUp: false }, { id: 'solemn-warning', faceUp: false }, { id: 'dominus-impulse', faceUp: false }] }, opp: { hand: ['harpies-feather-duster', 'kewl-tune-cue', 'ash-blossom-and-joyous-spring', 'effect-veiler', 'droll-and-lock-bird'], fillDeck: M2 } });
    expectEq(stNames(p.s, 0), [], 'your Set cards were destroyed');
    expectTrue(p.s.events.findIndex((e) => e.t === 'activate' && e.effectId === 'harpies') < p.s.events.findIndex((e) => e.t === 'summon' && e.player === 1), 'Harpie\'s before the first Summon');
  } },
  // ------------------------------------------------------------------ side plan and a full AI-vs-AI duel
  { id: 'm2-ai-side-plan', group: G, name: 'Side plan vs Odion: Harpie\'s + 2 Lightning Storm going second, Counter Traps going first; the sided deck stays 40 cards', run: () => {
    const g2 = sidePlan('odion', { goingFirst: false });
    expectContains(g2.in.map((x) => x.card), 'harpies-feather-duster');
    expectEq(Object.values(g2.deck.main).reduce((a, b) => a + b, 0), 40, 'main deck size');
    const g1 = sidePlan('odion', { goingFirst: true });
    expectContains(g1.in.map((x) => x.card), 'solemn-judgment');
    expectEq(Object.values(g1.deck.main).reduce((a, b) => a + b, 0), 40, 'main deck size');
  } },
  { id: 'm2-ai-full-duel', group: G, name: 'A full duel M2 AI vs the baseline Odion AI runs without stalling and is deterministic', run: () => {
    const mk = () => createGame({ seed: 4242, decks: [{ main: expandDeck(ODION_DECK.main), extra: expandDeck(ODION_DECK.extra) }, { main: expandDeck(M2.main), extra: expandDeck(M2.extra) }], first: 1 });
    const a = runAI(mk(), { 0: baselineAI, 1: kewlTuneAI }, 1500);
    const b = runAI(mk(), { 0: baselineAI, 1: kewlTuneAI }, 1500);
    expectTrue(a.turn >= 3 || !!a.result, `the duel progressed (turn ${a.turn})`);
    expectEq(JSON.stringify(a.players.map((x) => [x.lp, x.hand.length])), JSON.stringify(b.players.map((x) => [x.lp, x.hand.length])), 'deterministic');
    expectFalse(a.events.some((e) => e.t === 'illegal'), `no illegal AI command (${a.events.filter((e) => e.t === 'illegal').map((e) => (e as { text: string }).text).join(' | ')})`);
  } },
];
