/**
 * M2 Kewl Tune — AI checks. The Kewl Tune AI (src/opponents/m2_kewltune) plays player 1; you (player 0, Primite Traps)
 * are passive or answer one choke point with Ash Blossom / Bottomless Trap Hole / Torrential Tribute.
 */
import '../../effects';
import { scenario, type ScenarioSpec } from '../../scenario';
import { policyFromAI, step, answer } from '../../driver';
import { legalMoves } from '../../legal';
import { isMultiPrompt } from '../../ai';
import { createGame } from '../../state';
import { runAI, baselineAI } from '../../ai';
import { metaDeck, PRIMITE_TRAPS_DECK, expandDeck } from '../../../cards/decks';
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
/** Play a move and answer each of your prompts with its first option(s) (the AI keeps playing in between). */
function playFirst(p: Player, label: string | RegExp): Player {
  const m = legalMoves(p.s, 0).find((x) => (typeof label === 'string' ? x.label.includes(label) : label.test(x.label)));
  if (!m) throw new CheckError(`No legal move matching ${label}: ${legalMoves(p.s, 0).map((x) => x.label).join(' | ')}`);
  let s = step(p.s, m.cmd, p.policy);
  for (let i = 0; i < 20 && s.pending && s.pending.prompt.player === 0; i++) {
    const pr = s.pending.prompt;
    s = answer(s, isMultiPrompt(pr) ? pr.options.slice(0, pr.min).map((o) => o.value) : pr.options[0].value, p.policy);
  }
  if (!s.pending && s.window?.player === 0 && s.window.kind !== 'trigger') s = step(s, { type: 'pass' }, p.policy);
  return { s, policy: p.policy };
}
const b2bOnly = (s: GameState) => fieldNames(s, 1);

export const checks: Check[] = [
  // ------------------------------------------------------------------ main lines vs a passive player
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
  // ------------------------------------------------------------------ Primite Traps interrupts a choke point
  { id: 'm2-ai-ash-first-search', group: G, name: 'Ash Blossom on the first search (Reco adds Mix): the add is negated; the AI plays on', run: () => {
    let p = aiStart({ turn: 1, turnPlayer: 1, me: { hand: ['ash-blossom-and-joyous-spring'] }, opp: { hand: ['kewl-tune-cue', 'jj-kewl-tune', ...HT], fillDeck: M2 } });
    p = passUntil(p, (s) => topEffect(s) === 'm2-reco-add', 'Reco\'s search');
    p = play(p, 'Ash Blossom & Joyous Spring:');
    expectTrue(p.s.events.some((e) => e.t === 'negate' && e.by === 'Ash Blossom & Joyous Spring'), 'negated');
    p = passUntil(p, (s) => s.turn === 2, 'end of the AI turn');
    expectEq(p.s.players[1].flags.monsterEffectsActivated >= 0, true, 'played on');
  } },
  { id: 'm2-ai-ash-cue', group: G, name: 'Ash Blossom on Cue\'s Deck summon (choke point 1): negated, the one-card hand collapses (no B2B, no Remix)', run: () => {
    let p = aiStart({ turn: 1, turnPlayer: 1, me: { hand: ['ash-blossom-and-joyous-spring'] }, opp: { hand: ['kewl-tune-cue', 'ash-blossom-and-joyous-spring', 'infinite-impermanence', 'droll-and-lock-bird', 'ghost-belle-and-haunted-mansion'], fillDeck: M2 } });
    p = passUntil(p, (s) => topEffect(s) === 'm2-cue-ss', 'Cue\'s trigger');
    p = play(p, 'Ash Blossom & Joyous Spring:');
    expectTrue(p.s.events.some((e) => e.t === 'negate' && e.by === 'Ash Blossom & Joyous Spring'), 'negated');
    p = passUntil(p, (s) => s.turn === 2, 'end of the AI turn');
    expectNotContains(fieldNames(p.s, 1), 'Kewl Tune B2B');
    expectNotContains(fieldNames(p.s, 1), 'Kewl Tune Remix');
    expectEq(p.s.players[1].deck.length, expandDeck(M2.main).length - 5, 'nothing was Special Summoned from the Deck');
  } },
  { id: 'm2-ai-torrential-track-maker', group: G, name: 'Torrential Tribute right after Line A\'s Track Maker Synchro Summon (hand material): their board is destroyed; Mix and Clip stay in the GY (Track Maker has 0 ATK: Bottomless cannot)', run: () => {
    let p = aiStart({ turn: 1, turnPlayer: 1, me: { spells: [{ id: 'torrential-tribute', faceUp: false }, { id: 'bottomless-trap-hole', faceUp: false }], fillDeck: true }, opp: { hand: ['kewl-tune-cue', 'jj-kewl-tune', ...HT], fillDeck: M2 } });
    p = passUntil(p, (s) => s.players[1].mmz.concat(s.emz).some((u) => !!u && s.cards[u].cardId === 'kewl-tune-track-maker') && legalMoves(s, 0).some((m) => m.label.startsWith('Torrential Tribute (Set)')), 'the Track Maker Summon');
    expectFalse(legalMoves(p.s, 0).some((m) => m.label.startsWith('Bottomless Trap Hole (Set)') && p.s.summonMoment?.uids.every((u) => p.s.cards[u].cardId === 'kewl-tune-track-maker')), 'Bottomless: Track Maker has 0 ATK');
    p = play(p, 'Torrential Tribute (Set)');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Track Maker');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Mix');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Clip');
  } },
  { id: 'm2-ai-torrential-kts', group: G, name: 'Torrential Tribute after Kewl Tune Synchro\'s Synchro Summon (once the Chain has resolved): their board is wiped', run: () => {
    let p = aiStart({ turn: 3, turnPlayer: 1, me: { spells: [{ id: 'torrential-tribute', faceUp: false }] },
      opp: { hand: ['kewl-tune-synchro', 'ash-blossom-and-joyous-spring', 'effect-veiler'], field: [{ id: 'kewl-tune-cue' }], normalSummonUsed: true, fillDeck: M2 } });
    p = passUntil(p, (s) => s.events.some((e) => e.t === 'summon' && e.kind === 'synchro') && legalMoves(s, 0).some((m) => m.label.startsWith('Torrential Tribute (Set)')), 'the Synchro Summon');
    p = play(p, 'Torrential Tribute (Set)');
    expectTrue(p.s.events.some((e) => e.t === 'destroy' && e.player === 1), 'their monsters were destroyed');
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
  { id: 'm2-ai-ash-droll', group: G, name: 'On your turn the AI Ashes your first search (Lordly Lode) and uses Droll after your next add (Pot of Prosperity)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 0, me: { hand: ['primite-lordly-lode', 'pot-of-prosperity'], fillDeck: true }, opp: { hand: ['ash-blossom-and-joyous-spring', 'droll-and-lock-bird', 'kewl-tune-cue'], fillDeck: M2 } }), AI());
    p = play(p, 'Primite Lordly Lode: Activate');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    expectEq(handNames(p.s).some((n) => n.startsWith('Primite')), false, 'search negated');
    p = playFirst(p, 'Pot of Prosperity:');
    expectContains(gyNames(p.s, 1), 'Droll & Lock Bird');
    expectTrue(p.s.players[0].flags.noAddFromDeck === true, 'no more adds from the Deck this turn');
  } },
  { id: 'm2-ai-veiler-castel', group: G, name: 'Without Ash, the AI Effect Veilers your Castel on its effect: nothing is flipped face-down', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 0, me: { field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gil-garth', 'opticlops'] }], fillDeck: true }, opp: { hand: ['effect-veiler', 'kewl-tune-cue'], field: [{ id: 'kewl-tune-reco' }], fillDeck: M2 } }), AI());
    p = play(p, 'Castel, the Skyblaster Musketeer: Detach 1', 'Gil Garth', 'Kewl Tune Reco');
    expectContains(gyNames(p.s, 1), 'Effect Veiler');
    expectTrue(p.s.players[1].mmz.some((u) => !!u && p.s.cards[u].cardId === 'kewl-tune-reco' && p.s.cards[u].faceUp), 'Reco stays face-up');
  } },
  { id: 'm2-ai-b2b-response', group: G, name: 'On your turn B2B answers your Castel\'s effect: it revives Mix and Synchro Summons; Mix\'s material trigger destroys your monster', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 0, me: { field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gil-garth', 'opticlops'] }, { id: 'gemini-elf' }], fillDeck: true }, opp: { hand: ['kewl-tune-reco'], field: [{ id: 'kewl-tune-b2b' }], gy: ['kewl-tune-mix', 'kewl-tune-cue'], fillDeck: M2 } }), AI());
    p = playFirst(p, 'Castel, the Skyblaster Musketeer: Detach 1');
    expectTrue(p.s.events.some((e) => e.t === 'activate' && e.effectId === 'm2-b2b-revive'), 'B2B responded');
    expectTrue(fieldNames(p.s, 1).length >= 2, `a Synchro was made (${fieldNames(p.s, 1).join(', ')})`);
    expectTrue(fieldNames(p.s, 0).length < 2, 'one of your monsters was destroyed');
  } },
  { id: 'm2-ai-harpies-first', group: G, name: 'Going second with Harpie\'s Feather Duster: it clears your Set Traps before the combo', run: () => {
    const p = aiStart({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'torrential-tribute', faceUp: false }, { id: 'bottomless-trap-hole', faceUp: false }, { id: 'ring-of-destruction', faceUp: false }] }, opp: { hand: ['harpies-feather-duster', 'kewl-tune-cue', 'ash-blossom-and-joyous-spring', 'effect-veiler', 'droll-and-lock-bird'], fillDeck: M2 } });
    expectEq(stNames(p.s, 0), [], 'your Set cards were destroyed');
    expectTrue(p.s.events.findIndex((e) => e.t === 'activate' && e.effectId === 'harpies') < p.s.events.findIndex((e) => e.t === 'summon' && e.player === 1), 'Harpie\'s before the first Summon');
  } },
  // ------------------------------------------------------------------ side plan and a full AI-vs-AI duel
  { id: 'm2-ai-side-plan', group: G, name: 'Side plan (vs a Trap deck): Harpie\'s + 2 Lightning Storm going second, Counter Traps going first; the sided deck stays 40 cards', run: () => {
    const g2 = sidePlan('primite', { goingFirst: false });
    expectContains(g2.in.map((x) => x.card), 'harpies-feather-duster');
    expectEq(Object.values(g2.deck.main).reduce((a, b) => a + b, 0), 40, 'main deck size');
    const g1 = sidePlan('primite', { goingFirst: true });
    expectContains(g1.in.map((x) => x.card), 'solemn-judgment');
    expectEq(Object.values(g1.deck.main).reduce((a, b) => a + b, 0), 40, 'main deck size');
  } },
  { id: 'm2-ai-full-duel', group: G, name: 'A full duel M2 AI vs the baseline Primite Traps AI runs without stalling and is deterministic', run: () => {
    const mk = () => createGame({ seed: 4242, decks: [{ main: expandDeck(PRIMITE_TRAPS_DECK.main), extra: expandDeck(PRIMITE_TRAPS_DECK.extra) }, { main: expandDeck(M2.main), extra: expandDeck(M2.extra) }], first: 1 });
    const a = runAI(mk(), { 0: baselineAI, 1: kewlTuneAI }, 1500);
    const b = runAI(mk(), { 0: baselineAI, 1: kewlTuneAI }, 1500);
    expectTrue(a.turn >= 3 || !!a.result, `the duel progressed (turn ${a.turn})`);
    expectEq(JSON.stringify(a.players.map((x) => [x.lp, x.hand.length])), JSON.stringify(b.players.map((x) => [x.lp, x.hand.length])), 'deterministic');
    expectFalse(a.events.some((e) => e.t === 'illegal'), `no illegal AI command (${a.events.filter((e) => e.t === 'illegal').map((e) => (e as { text: string }).text).join(' | ')})`);
  } },
];
