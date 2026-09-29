/**
 * M2 Kewl Tune AI versus Primite Traps' real threats (docs/PRIMITE_PLAN.md §3): the Bagooska Defense lock, Primite
 * Drillbeam (targeted quick removal), Mask of Restrict, and attack declarations into Set cards (Magic Cylinder).
 * Player 0 = you, player 1 = the Kewl Tune AI.
 */
import '../../effects';
import { scenario } from '../../scenario';
import { policyFromAI } from '../../driver';
import { metaDeck } from '../../../cards/decks';
import { kewlTuneAI } from '../../../opponents/m2_kewltune/ai';
import type { Check } from '../index';
import { start, play, fieldNames, gyNames, expectEq, expectTrue, expectFalse, expectContains } from '../harness';
import { drive, activated, negatedFieldEffects, attacks, passUntilQuiet } from './primite_helpers';

const G = 'M2 Kewl Tune: vs Primite Traps';
const M2 = metaDeck('M2').deck;
const BAGOOSKA = { id: 'number-41-bagooska-the-terribly-tired-tapir', position: 'defense' as const, materials: ['gil-garth', 'gemini-elf'] };

export const checks: Check[] = [
  { id: 'm2-pt-bagooska', group: G, name: 'Bagooska Defense lock (going second): the AI switches it off with Infinite Impermanence before it Summons, and nothing it activates is negated by the lock', run: () => {
    const s = drive(scenario({ turn: 2, turnPlayer: 1, me: { fillDeck: true, field: [BAGOOSKA] },
      opp: { hand: ['infinite-impermanence', 'kewl-tune-cue', 'ash-blossom-and-joyous-spring', 'effect-veiler', 'droll-and-lock-bird'], fillDeck: M2 } }), kewlTuneAI, (x) => x.turn >= 3);
    const imp = s.events.findIndex((e) => e.t === 'activate' && e.player === 1 && e.effectId === 'imperm');
    const firstSummon = s.events.findIndex((e) => e.t === 'summon' && e.player === 1);
    expectTrue(imp >= 0, 'Infinite Impermanence activated');
    expectTrue(firstSummon < 0 || imp < firstSummon, 'before the first Summon');
    expectEq(negatedFieldEffects(s), 0, 'no Kewl Tune effect was negated by the lock');
    expectTrue(fieldNames(s, 1).length > 0, `the AI still built a board (${fieldNames(s, 1).join(', ')})`);
  } },
  { id: 'm2-pt-reframing-drillbeam', group: G, name: 'Primite Drillbeam on its Synchro: the AI\'s Set Mannadium Reframing (sided in going first) negates it', run: () => {
    let p = start(scenario({ turn: 2, me: { hand: ['primite-drillbeam', 'gemini-elf'], fillDeck: true },
      opp: { field: [{ id: 'visas-amritara' }], spells: [{ id: 'mannadium-reframing', faceUp: false }], fillDeck: M2 } }), policyFromAI(kewlTuneAI));
    p = play(p, 'Primite Drillbeam', 'Gemini Elf', 'Visas Starfrost');
    p = passUntilQuiet(p);
    expectTrue(activated(p.s, 'm2-reframing'), 'Mannadium Reframing activated');
    expectContains(gyNames(p.s, 0), 'Primite Drillbeam');
    expectContains(fieldNames(p.s, 1), 'Visas Amritara', 'its Synchro survives');
  } },
  { id: 'm2-pt-mask', group: G, name: 'Mask of Restrict: Line A without JJ\'s Tribute effect or any Tribute cost; no illegal move; the turn ends', run: () => {
    const s = drive(scenario({ turn: 1, turnPlayer: 1, me: { spells: [{ id: 'mask-of-restrict' }] },
      opp: { hand: ['kewl-tune-cue', 'jj-kewl-tune', 'ash-blossom-and-joyous-spring', 'infinite-impermanence', 'droll-and-lock-bird'], fillDeck: M2 } }), kewlTuneAI, (x) => x.turn >= 2);
    expectFalse(activated(s, 'm2-jj-tribute'), 'no JJ Tribute effect');
    expectFalse(s.events.some((e) => e.t === 'toGY' && e.asMaterial === 'tribute'), 'nothing Tributed');
    expectEq(s.turn, 2, 'the AI ended its turn');
    expectTrue(fieldNames(s, 1).length > 0, 'it still Synchro Summoned (Synchro Material is not a Tribute)');
  } },
  { id: 'm2-pt-cylinder', group: G, name: 'Magic Cylinder risk: at 3000 LP Kewl Tune B2B (3200) does not attack directly into your live Set card', run: () => {
    const s = drive(scenario({ turn: 3, turnPlayer: 1, me: { fillDeck: true, spells: [{ id: 'magic-cylinder', faceUp: false }] },
      opp: { lp: 3000, field: [{ id: 'kewl-tune-b2b' }], fillDeck: M2 } }), kewlTuneAI, (x) => x.turn >= 4);
    expectEq(attacks(s).length, 0, 'no attack into a lethal Magic Cylinder');
    expectEq(s.players[1].lp, 3000);
  } },
];
