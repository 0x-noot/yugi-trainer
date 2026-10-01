/**
 * M2 Kewl Tune — card-level regression checks. Here YOU (player 0) pilot the Kewl Tune cards so every effect is driven
 * through the same labels a player sees; the AI / line checks are in m2_kewltune_ai.ts.
 */
import '../../effects';
import { scenario, fieldUid, findUid } from '../../scenario';
import { canActivate } from '../../commands';
import { getEffect } from '../../effects/types';
import { currentAtk, currentName, levelOf } from '../../state';
import { summonForbidden } from '../../continuous';
import { metaDeck } from '../../../cards/decks';
import type { Check } from '../index';
import { isMultiPrompt } from '../../ai';
import {
  start, play, playHold, pass, opp, canPlay, step, answer, type Player, fieldNames, gyNames, handNames, banishedNames, expectEq, expectTrue, expectFalse, expectContains,
  expectNotContains, expectMatch, legalMoves,
} from '../harness';

const G = 'M2 Kewl Tune: cards';
const M2 = metaDeck('M2').deck;
const ODION_OPP = { main: ['gemini-elf', 'gemini-elf', 'angel-trumpeter', 'terraforming', 'treasures-of-the-kings', 'the-man-with-the-mark', 'solemn-warning', 'dominus-purge', 'embodiment-of-apophis', 'apophis-the-serpent', 'verdict-of-anubis'] };
const HAND_SYNCHRO = 'Synchro Summon with 1 Tuner from your hand';

/** Play a move and answer every following prompt of yours with the first option matching the preferences (in order), else the first option.
 *  Used for cards shared with other opponent modules (their prompts may differ). */
function drive(p: Player, label: string | RegExp, prefer: RegExp[]): Player {
  const m = legalMoves(p.s, 0).find((x) => (typeof label === 'string' ? x.label.includes(label) : label.test(x.label)));
  if (!m) throw new Error(`No legal move matching ${label}: ${legalMoves(p.s, 0).map((x) => x.label).join(' | ')}`);
  let s = step(p.s, m.cmd, p.policy);
  for (let i = 0; i < 30; i++) {
    if (!s.pending && s.window && s.window.player === 0 && s.window.kind !== 'trigger') { s = step(s, { type: 'pass' }, p.policy); continue; }
    if (!s.pending || s.pending.prompt.player !== 0) break;
    const pr = s.pending.prompt;
    const hit = prefer.map((re) => pr.options.find((o) => re.test(o.label))).find(Boolean) ?? pr.options[0];
    s = answer(s, isMultiPrompt(pr) ? [hit.value] : hit.value, p.policy);
  }
  return { s, policy: p.policy };
}

export const checks: Check[] = [
  { id: 'm2-cue-line-c', group: G, name: 'Kewl Tune Cue → Mix from the Deck → Mix adds Reco → Remix with Reco from the hand (material clause); Tuner-only lock', run: () => {
    let p = start(scenario({ me: { hand: ['kewl-tune-cue'], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } }));
    p = play(p, 'Normal Summon Kewl Tune Cue');
    p = play(p, 'Kewl Tune Cue: Normal Summoned', 'Kewl Tune Mix (Deck)', 'Defense Position');
    p = play(p, 'Kewl Tune Mix: Normal/Special Summoned', 'Kewl Tune Reco (Deck)');
    expectContains(handNames(p.s), 'Kewl Tune Reco');
    expectTrue(summonForbidden(p.s, 0, 'wind-pegasus-ignister', 'synchro', false), 'non-Tuner Synchro forbidden by the Tuner-only lock');
    expectEq(summonForbidden(p.s, 0, 'kewl-tune-remix', 'synchro', false), null, 'Tuner Synchro allowed');
    p = play(p, `${HAND_SYNCHRO} ("Kewl Tune" material clause): Kewl Tune Remix`, 'Kewl Tune Remix (Kewl Tune Mix + Kewl Tune Reco [hand])');
    expectEq(fieldNames(p.s).sort(), ['Kewl Tune Cue', 'Kewl Tune Remix'], 'field');
    expectContains(gyNames(p.s), 'Kewl Tune Reco');
    expectContains(gyNames(p.s), 'Kewl Tune Mix');
    expectEq(p.s.cards[fieldUid(p.s, 0, 'kewl-tune-remix')].summonKind, 'synchro', 'Synchro Summoned');
  } },
  { id: 'm2-clause-negated', group: G, name: 'The hand-material clause is a field effect: with Cue negated (Infinite Impermanence), no hand Tuner can be used', run: () => {
    let p = start(scenario({ me: { hand: ['kewl-tune-reco'], field: [{ id: 'kewl-tune-cue', negated: true }], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } }));
    expectFalse(canPlay(p, `${HAND_SYNCHRO} ("Kewl Tune" material clause): Kewl Tune Loudness War`), 'no clause while negated');
    p = start(scenario({ me: { hand: ['kewl-tune-reco'], field: [{ id: 'kewl-tune-cue' }], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } }));
    expectTrue(canPlay(p, `${HAND_SYNCHRO} ("Kewl Tune" material clause): Kewl Tune Loudness War`), 'clause applies');
  } },
  { id: 'm2-solemn-warning-hand-synchro', group: G, name: 'A Synchro Summon with a hand material is an inherent Summon: Solemn Warning negates it; the materials stay in the GY and their material triggers still activate', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'solemn-warning', faceUp: false }], field: [{ id: 'gemini-elf' }], fillDeck: ODION_OPP }, opp: { hand: ['kewl-tune-reco'], field: [{ id: 'kewl-tune-mix' }], fillDeck: M2 } }),
      opp({ move: /Synchro Summon with 1 Tuner from your hand.*Kewl Tune Remix/ }, { move: 'Kewl Tune Mix: Sent to the GY' }));
    expectEq(p.s.window?.kind, 'summon', 'Summon-negation window');
    p = play(p, 'Solemn Warning (Set)');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Remix');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Reco');
    expectEq(fieldNames(p.s), [], 'Mix\'s material trigger still destroyed Gemini Elf');
    expectEq(p.s.players[0].lp, 6000, 'paid 2000');
  } },
  { id: 'm2-reco-add-and-s-t-destroy', group: G, name: 'Kewl Tune Reco adds a non-Level-3 Kewl Tune; as Synchro Material it destroys a Spell/Trap (targets)', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['kewl-tune-reco'], field: [{ id: 'kewl-tune-cue' }], fillDeck: M2 }, opp: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: ODION_OPP } }));
    p = play(p, 'Normal Summon Kewl Tune Reco');
    p = play(p, 'Kewl Tune Reco: Normal/Special Summoned', 'Kewl Tune Clip (Deck)');
    p = play(p, `${HAND_SYNCHRO} ("Kewl Tune" material clause): Kewl Tune Crackle`, 'Kewl Tune Crackle (Kewl Tune Reco + Kewl Tune Clip [hand])');
    // SEGOC: Crackle (Synchro Summoned), Reco (GY), Clip (GY)
    p = play(p, 'Kewl Tune Reco: Sent to the GY', 'Solemn Warning');
    expectContains(gyNames(p.s, 1), 'Solemn Warning');
  } },
  { id: 'm2-kts-two-per-turn', group: G, name: 'Kewl Tune Synchro: search + immediate Tuner Synchro; up to 2 activations per turn', run: () => {
    let p = start(scenario({ me: { hand: ['kewl-tune-synchro', 'kewl-tune-synchro', 'kewl-tune-synchro'], field: [{ id: 'kewl-tune-cue' }], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } }));
    p = play(p, 'Kewl Tune Synchro: Add 1', 'Kewl Tune Clip', /Kewl Tune Crackle \(Kewl Tune Cue \+ Kewl Tune Clip \[hand\]\)/);
    expectContains(fieldNames(p.s), 'Kewl Tune Crackle');
    p = pass(p);
    p = play(p, 'Kewl Tune Synchro: Add 1', 'Kewl Tune Mix');
    expectContains(handNames(p.s), 'Kewl Tune Mix');
    const third = findUid(p.s, 0, 'hand', 'kewl-tune-synchro');
    expectMatch(canActivate(p.s, third, getEffect('m2-kts'), 0), /conditions/, 'third activation this turn');
  } },
  { id: 'm2-jj-extra-ns', group: G, name: 'JJ "Kewl Tune": 1 additional Tuner Normal Summon (it triggers Cue\'s Normal Summon effect); only once per turn', run: () => {
    let p = start(scenario({ me: { hand: ['jj-kewl-tune', 'kewl-tune-cue', 'kewl-tune-mix', 'ash-blossom-and-joyous-spring'], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } }));
    p = play(p, 'JJ "Kewl Tune": Activate');
    p = play(p, 'Normal Summon Kewl Tune Mix');
    p = play(p, 'Kewl Tune Mix: Normal/Special Summoned', 'Kewl Tune Reco (Deck)');
    p = play(p, 'Normal Summon (JJ "Kewl Tune": 1 additional Tuner Normal Summon): Kewl Tune Cue');
    expectTrue(canPlay(p, 'Kewl Tune Cue: Normal Summoned'), 'Cue\'s Normal Summon trigger');
    p = play(p, 'Kewl Tune Cue: Normal Summoned', 'Kewl Tune Reco (Deck)', 'Defense Position');
    p = pass(p);
    expectFalse(canPlay(p, 'JJ "Kewl Tune": 1 additional'), 'only 1 additional Normal Summon');
    expectFalse(canPlay(p, 'Normal Summon Ash'), 'regular Normal Summon used');
  } },
  { id: 'm2-jj-tribute', group: G, name: 'JJ "Kewl Tune": Tribute a Tuner (cost, no material trigger) to add a Kewl Tune from the Deck', run: () => {
    let p = start(scenario({ me: { field: [{ id: 'kewl-tune-reco' }, { id: 'kewl-tune-mix' }], spells: [{ id: 'jj-kewl-tune' }], fillDeck: M2 }, opp: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: ODION_OPP } }));
    p = play(p, 'JJ "Kewl Tune": Tribute 1 Tuner', 'Kewl Tune Reco', 'Add Kewl Tune Clip to your hand');
    expectContains(handNames(p.s), 'Kewl Tune Clip');
    expectFalse(canPlay(p, 'Kewl Tune Reco: Sent to the GY'), 'a Tribute is not Synchro Material');
  } },
  { id: 'm2-track-maker-zalen-b2b', group: G, name: 'Line A core: Track Maker (Mix + Clip from hand) searches; Zalen (Track Maker + Reco from hand); B2B (Cue + Zalen)', run: () => {
    let p = start(scenario({ me: { hand: ['kewl-tune-clip', 'kewl-tune-reco'], field: [{ id: 'kewl-tune-cue' }, { id: 'kewl-tune-mix' }], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } }));
    p = play(p, `${HAND_SYNCHRO} ("Kewl Tune" material clause): Kewl Tune Track Maker`, 'Kewl Tune Track Maker (Kewl Tune Mix + Kewl Tune Clip [hand])');
    p = play(p, 'Kewl Tune Track Maker: Special Summoned', 'Kewl Tune Synchro');
    expectContains(handNames(p.s), 'Kewl Tune Synchro');
    p = play(p, `${HAND_SYNCHRO} ("Kewl Tune" material clause): Zalen the Shackled Dragon`, 'Zalen the Shackled Dragon (Kewl Tune Track Maker + Kewl Tune Reco [hand])');
    p = play(p, /^Synchro Summon Kewl Tune B2B \(/, /Main Monster Zone/);
    expectEq(fieldNames(p.s), ['Kewl Tune B2B'], 'B2B');
    expectTrue(canPlay(p, 'Kewl Tune Cue: Sent to the GY'), 'Cue\'s material trigger');
    p = play(p, 'Kewl Tune Cue: Sent to the GY', /./, 'Bottom of the Deck');
    expectEq(banishedNames(p.s, 1).length, 1, 'excavated card banished');
  } },
  { id: 'm2-b2b-revive', group: G, name: 'Kewl Tune B2B: when the opponent activates a monster effect, revive a Tuner and Synchro Summon (Mix destroys a monster)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['kewl-tune-reco'], field: [{ id: 'kewl-tune-b2b' }], gy: ['kewl-tune-mix'], fillDeck: M2 }, opp: { hand: ['the-man-with-the-mark'], field: [{ id: 'gemini-elf' }], fillDeck: ODION_OPP } }),
      opp({ move: 'Normal Summon The Man with the Mark' }, { move: 'The Man with the Mark: Normal/Special Summoned', answers: ['Verdict of Anubis', 'Add it to your hand'] }));
    expectTrue(canPlay(p, 'Kewl Tune B2B: When your opponent activates a monster effect'), 'B2B can respond');
    p = play(p, 'Kewl Tune B2B: When your opponent activates a monster effect', 'Kewl Tune Mix', 'Special Summon Kewl Tune Mix', 'Defense Position', /Kewl Tune Remix \(Kewl Tune Mix \+ Kewl Tune Reco \[hand\]\)/);
    expectContains(fieldNames(p.s), 'Kewl Tune Remix');
    // Mix's material trigger: destroy Gemini Elf (The Man with the Mark protects itself only with Temple)
    expectTrue(canPlay(p, 'Kewl Tune Mix: Sent to the GY'), 'Mix material trigger');
    p = play(p, 'Kewl Tune Mix: Sent to the GY', 'The Man with the Mark');
    expectNotContains(fieldNames(p.s, 1), 'The Man with the Mark');
  } },
  { id: 'm2-remix-quick', group: G, name: 'Kewl Tune Remix: on the opponent\'s turn, Tribute itself (cost), add 1 + Special Summon 1 non-Synchro Tuner, then Synchro Summon', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'kewl-tune-remix' }], gy: ['kewl-tune-mix', 'kewl-tune-reco'], fillDeck: M2 }, opp: { hand: ['gemini-elf'], fillDeck: ODION_OPP } }), opp({ move: 'Normal Summon Gemini Elf' }));
    expectEq(p.s.window?.kind, 'quick', 'quick window after their Summon');
    p = play(p, 'Kewl Tune Remix: Opponent\'s turn', ['Kewl Tune Mix', 'Kewl Tune Reco'], 'Kewl Tune Reco', 'Defense Position', /Kewl Tune RS \(Kewl Tune Mix \+ Kewl Tune Reco \[hand\]\)/);
    expectContains(fieldNames(p.s), 'Kewl Tune RS');
    expectContains(gyNames(p.s), 'Kewl Tune Remix');
    expectTrue(canPlay(p, 'Kewl Tune Mix: Sent to the GY'), 'Mix trigger');
  } },
  { id: 'm2-loudness-war', group: G, name: 'Kewl Tune Loudness War: other Tuners cannot be targeted/destroyed by the opponent\'s effects; it banishes Reco to destroy a Spell/Trap when they activate a card', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'kewl-tune-loudness-war' }, { id: 'kewl-tune-remix' }], gy: ['kewl-tune-reco'], fillDeck: M2 }, opp: { hand: ['terraforming'], spells: [{ id: 'dominus-purge', faceUp: false }], fillDeck: ODION_OPP } });
    let p = start(s, opp({ move: 'Terraforming' }));
    p = play(p, 'Kewl Tune Loudness War: When your opponent activates', 'Kewl Tune Reco', 'Dominus Purge');
    expectContains(gyNames(p.s, 1), 'Dominus Purge');
    expectContains(banishedNames(p.s), 'Kewl Tune Reco');
  } },
  { id: 'm2-lw-jj-atk', group: G, name: 'JJ "Kewl Tune": Loudness War gains 3300 ATK while the opponent has a Tuner in their field or GY; Remix +1500 likewise', run: () => {
    const s = scenario({ turn: 3, me: { field: [{ id: 'kewl-tune-loudness-war' }, { id: 'kewl-tune-remix' }], spells: [{ id: 'jj-kewl-tune' }], fillDeck: M2 }, opp: { gy: ['angel-trumpeter'], fillDeck: ODION_OPP } });
    expectEq(currentAtk(s, fieldUid(s, 0, 'kewl-tune-loudness-war')), 3300, 'Loudness War');
    expectEq(currentAtk(s, fieldUid(s, 0, 'kewl-tune-remix')), 3000, 'Remix');
    const s2 = scenario({ turn: 3, me: { field: [{ id: 'kewl-tune-loudness-war' }], spells: [{ id: 'jj-kewl-tune' }], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } });
    expectEq(currentAtk(s2, fieldUid(s2, 0, 'kewl-tune-loudness-war')), 0, 'no opposing Tuner');
  } },
  { id: 'm2-zalen', group: G, name: 'Zalen the Shackled Dragon: when a card is activated in response to another activation, negate one of them and destroy that card', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['ash-blossom-and-joyous-spring'], field: [{ id: 'zalen-the-shackled-dragon' }], fillDeck: M2 }, opp: { hand: ['the-man-with-the-mark'], fillDeck: ODION_OPP } }),
      opp({ move: 'Normal Summon The Man with the Mark' }, { move: 'The Man with the Mark: Normal/Special Summoned' }));
    expectFalse(canPlay(p, 'Zalen the Shackled Dragon:'), 'a lone activation: nothing to answer');
    p = playHold(p, 'Ash Blossom & Joyous Spring:');
    expectTrue(canPlay(p, 'Zalen the Shackled Dragon:'), 'Chain of 2');
    p = play(p, 'Zalen the Shackled Dragon:', /first effect/);
    expectContains(gyNames(p.s, 1), 'The Man with the Mark');
  } },
  { id: 'm2-harmonia', group: G, name: 'Fydraulis Harmonia: reveal + 5 Synchros when an opponent\'s monster activates on the field: Special Summon itself, send Malong (it bounces), destroy 1 monster', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { hand: ['fydraulis-harmonia'], fillDeck: M2 }, opp: { hand: ['the-man-with-the-mark'], spells: [{ id: 'treasures-of-the-kings' }], field: [{ id: 'gemini-elf' }], fillDeck: ODION_OPP } }),
      opp({ move: 'Normal Summon The Man with the Mark' }, { move: 'The Man with the Mark: Normal/Special Summoned', answers: ['Verdict of Anubis', 'Add it to your hand'] }));
    p = play(p, 'Fydraulis Harmonia: When a monster your opponent controls', ['Golden Cloud Beast - Malong', 'Kewl Tune B2B', 'Kewl Tune Crackle', 'Kewl Tune RS', 'Kewl Tune Remix'], 'Defense Position', 'Golden Cloud Beast - Malong', 'Gemini Elf');
    expectContains(fieldNames(p.s), 'Fydraulis Harmonia');
    expectContains(gyNames(p.s), 'Golden Cloud Beast - Malong');
    expectContains(gyNames(p.s, 1), 'Gemini Elf');
    p = play(p, /Golden Cloud Beast - Malong: .*sent to the GY/i, 'Temple of the Kings');
    expectContains(handNames(p.s, 1), 'Treasures of the Kings');
  } },
  { id: 'm2-crackle', group: G, name: 'Kewl Tune Crackle: banish an Extra Deck card until the End Phase; used as material it revives itself and banishes 2 more', run: () => {
    let p = start(scenario({ me: { hand: ['kewl-tune-clip'], field: [{ id: 'kewl-tune-cue' }, { id: 'kewl-tune-remix' }], fillDeck: M2 }, opp: { fillDeck: { main: ODION_OPP.main, extra: ['divine-serpent-apophis', 'super-starslayer-ty-phon-sky-crisis', 'sp-little-knight', 'evolzar-lars'] } } }));
    p = play(p, `${HAND_SYNCHRO} ("Kewl Tune" material clause): Kewl Tune Crackle`, /Kewl Tune Crackle/);
    p = play(p, 'Kewl Tune Crackle: Synchro Summoned', 'Divine Serpent Apophis', /Gain/);
    expectContains(banishedNames(p.s, 1), 'Divine Serpent Apophis');
    expectEq(currentAtk(p.s, fieldUid(p.s, 0, 'kewl-tune-crackle')), 800 + 2800, 'Crackle gained the ATK');
    p = play(p, /^Synchro Summon Kewl Tune B2B \(/, /Main Monster Zone/);
    p = play(p, 'Kewl Tune Crackle: This Synchro Summoned card', 'Defense Position', 'Yes', ['Super Starslayer TY-PHON - Sky Crisis', 'S:P Little Knight']);
    expectEq(fieldNames(p.s).sort(), ['Kewl Tune B2B', 'Kewl Tune Crackle'], 'Line B end board');
    expectEq(banishedNames(p.s, 1).length, 3, '3 Extra Deck cards banished');
    p = play(p, 'End Turn');
    expectEq(banishedNames(p.s, 1).length, 0, 'they return in the End Phase');
  } },
  { id: 'm2-overtake', group: G, name: 'Synchro Overtake: reveal Remix, Special Summon Kewl Tune Mix from the Deck (Mix then searches); Extra Deck lock on activation', run: () => {
    let p = start(scenario({ me: { hand: ['synchro-overtake'], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } }));
    p = play(p, 'Synchro Overtake:', 'Kewl Tune Remix', 'Special Summon Kewl Tune Mix from your Deck', 'Defense Position');
    expectContains(fieldNames(p.s), 'Kewl Tune Mix');
    expectTrue(canPlay(p, 'Kewl Tune Mix: Normal/Special Summoned'), 'Mix searches');
    expectTrue(summonForbidden(p.s, 0, 'albion-the-branded-dragon', 'fusion', false), 'no Fusion from the Extra Deck');
  } },
  { id: 'm2-genesis-over-tuning', group: G, name: 'Duelist Genesis (Tuner in GY) adds Kewl Tune Synchro; Over Tuning (control a Tuner) Special Summons a Tuner from the Deck', run: () => {
    let p = start(scenario({ me: { hand: ['duelist-genesis', 'over-tuning', 'ash-blossom-and-joyous-spring'], gy: ['effect-veiler'], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } }));
    p = play(p, 'Duelist Genesis:', 'Kewl Tune Synchro');
    expectContains(handNames(p.s), 'Kewl Tune Synchro');
    expectFalse(canPlay(p, 'Over Tuning:'), 'needs a Tuner on the field');
    p = play(p, 'Normal Summon Ash Blossom');
    p = play(p, 'Over Tuning:', 'Kewl Tune Reco (Deck)', 'Defense Position');
    expectContains(fieldNames(p.s), 'Kewl Tune Reco');
  } },
  { id: 'm2-fv', group: G, name: 'The Fallen & The Virtuous: send Albion from the Extra Deck (activation), destroy 1 face-up card; Albion fetches the next copy in the End Phase', run: () => {
    let p = start(scenario({ turn: 3, me: { hand: ['the-fallen-and-the-virtuous'], fillDeck: M2 }, opp: { field: [{ id: 'inspector-boarder' }], fillDeck: ODION_OPP } }));
    p = drive(p, 'The Fallen & The Virtuous:', [/destroy/i, /Albion/, /Inspector Boarder/]);
    expectContains(gyNames(p.s, 1), 'Inspector Boarder');
    expectContains(gyNames(p.s), 'Albion the Branded Dragon');
    p = play(p, 'Go to Battle Phase');
    p = play(p, 'Go to Main Phase 2');
    p = play(p, 'Go to End Phase');
    p = drive(p, 'Albion the Branded Dragon: End Phase', [/The Fallen/, /[Aa]dd/]);
    expectContains(handNames(p.s), 'The Fallen & The Virtuous');
  } },
  { id: 'm2-reframing', group: G, name: 'Mannadium Reframing: with a Synchro, negate a Trap Card activation; with Visas Starfrost on the field, destroy it', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { field: [{ id: 'visas-amritara' }], spells: [{ id: 'mannadium-reframing', faceUp: false }], fillDeck: M2 }, opp: { hand: ['terraforming'], fillDeck: ODION_OPP } }), opp({ move: 'Terraforming' }));
    expectEq(currentName(p.s, fieldUid(p.s, 0, 'visas-amritara')), 'Visas Starfrost', 'name on the field');
    p = play(p, 'Mannadium Reframing (Set)', 'Destroy it');
    expectContains(gyNames(p.s, 1), 'Terraforming');
    expectEq(handNames(p.s, 1).length, 0, 'no search');
  } },
  { id: 'm2-jj-ns-warning', group: G, name: 'JJ\'s additional Tuner Normal Summon is a real Normal Summon: Solemn Warning negates it (Cue\'s trigger never activates)', run: () => {
    let p = start(scenario({ turn: 2, turnPlayer: 1, me: { spells: [{ id: 'solemn-warning', faceUp: false }], fillDeck: ODION_OPP }, opp: { hand: ['kewl-tune-cue'], spells: [{ id: 'jj-kewl-tune' }], fillDeck: M2 } }), opp({ move: 'Normal Summon (JJ "Kewl Tune": 1 additional Tuner Normal Summon): Kewl Tune Cue' }));
    expectEq(p.s.window?.kind, 'summon', 'Summon-negation window');
    p = play(p, 'Solemn Warning (Set)');
    expectContains(gyNames(p.s, 1), 'Kewl Tune Cue');
    expectFalse(p.s.events.some((e) => e.t === 'activate' && e.effectId === 'm2-cue-ss'), 'no Normal Summon trigger');
  } },
  { id: 'm2-lw-untargetable', group: G, name: 'Kewl Tune Loudness War: your Primite Drillbeam cannot target their other Tuners (only Loudness War itself)', run: () => {
    const p = start(scenario({ turn: 3, me: { hand: ['primite-drillbeam'], field: [{ id: 'angel-trumpeter' }], fillDeck: ODION_OPP }, opp: { field: [{ id: 'kewl-tune-loudness-war' }, { id: 'kewl-tune-remix' }], fillDeck: M2 } }));
    const m = legalMoves(p.s, 0).find((x) => x.label.startsWith('Primite Drillbeam:'));
    expectTrue(!!m, 'Drillbeam can be activated');
    const s2 = step(p.s, m!.cmd, p.policy);
    const labels = (s2.pending?.prompt.options ?? []).map((o) => o.label);
    expectContains(labels, 'Kewl Tune Loudness War');
    expectNotContains(labels, 'Kewl Tune Remix');
  } },
  { id: 'm2-b2b-second-attack', group: G, name: 'Kewl Tune B2B: your Tuners can make a second attack while B2B is face-up', run: () => {
    const s = scenario({ turn: 3, me: { field: [{ id: 'kewl-tune-b2b' }, { id: 'kewl-tune-remix' }], fillDeck: M2 }, opp: { fillDeck: ODION_OPP } });
    let p = start(s);
    p = play(p, 'Go to Battle Phase');
    p = play(p, 'Kewl Tune Remix attacks directly');
    expectTrue(canPlay(p, 'Kewl Tune Remix attacks directly'), 'second attack');
    expectEq(levelOf(p.s, fieldUid(p.s, 0, 'kewl-tune-remix')), 5, 'Level (B2B only changes the opponent\'s Levels: not simulated)');
  } },
];
