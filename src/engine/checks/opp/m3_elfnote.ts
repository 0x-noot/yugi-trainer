/**
 * M3 Elfnote — regression checks: the AI's main lines reach the map's end boards against a passive player, and the
 * interrupts at the choke points (Ash Blossom, Infinite Impermanence, Primite Drillbeam, Mystical Space Typhoon, and the
 * generic Solemn Warning / Dominus Impulse for the Summon-negation rules) work by the rules, with the AI branching
 * afterwards. Player 0 = you (Primite Traps), player 1 = Elfnote (src/opponents/m3_elfnote).
 */
import '../../effects';
import { scenario } from '../../scenario';
import { policyFromAI } from '../../driver';
import { getEffect } from '../../effects/types';
import { baselineAI, actor, answerCmd } from '../../ai';
import { apply } from '../../commands';
import { createGame, currentAtk } from '../../state';
import type { GameState, PlayerId } from '../../types';
import type { Check } from '../index';
import { metaDeck, PRIMITE_TRAPS_DECK, expandDeck } from '../../../cards/decks';
import { getCard } from '../../../cards';
import { elfnoteAI, opponent as opponentModule } from '../../../opponents/m3_elfnote';
import {
  start, play, pass, canPlay, fieldNames, stNames, gyNames, handNames, expectEq, expectTrue, expectFalse, expectContains, expectNotContains,
  lastLog, CheckError, type Player,
} from '../harness';

const G = 'M3: Elfnote';
const M3 = metaDeck('M3').deck;
const AI = policyFromAI(elfnoteAI);
const HT = ['ash-blossom-and-joyous-spring', 'ghost-belle-and-haunted-mansion', 'effect-veiler'];

/** Elfnote goes first (turn 1) with `hand`; you have `me`. */
function elfFirst(hand: string[], me: Parameters<typeof scenario>[0]['me'] = {}): Player {
  return start(scenario({ turn: 1, turnPlayer: 1, me: { fillDeck: true, ...me }, opp: { hand, fillDeck: M3 } }), AI);
}
/** Pass your priority until `pred` holds (the AI keeps playing in between). */
function passUntil(p: Player, pred: (s: GameState) => boolean, what: string): Player {
  let x = p;
  for (let i = 0; i < 60; i++) {
    if (pred(x.s)) return x;
    if (!x.s.window || x.s.window.player !== 0) throw new CheckError(`never reached: ${what} (window ${JSON.stringify(x.s.window)}, turn ${x.s.turn}). Log: ${lastLog(x.s, 10)}`);
    x = pass(x);
  }
  throw new CheckError(`never reached: ${what}`);
}
const topEffect = (id: string) => (s: GameState) => { const l = s.chain[s.chain.length - 1]; return !!l && l.effectId === id && !l.negated; };
const summoningCard = (id: string) => (s: GameState) => s.window?.kind === 'summon' && !!s.summoning?.uids.some((u) => s.cards[u].cardId === id);
const centerName = (s: GameState, p: PlayerId) => { const u = s.players[p].mmz[2]; return u ? getCard(s.cards[u].cardId).name : null; };
const sorted = (a: string[]) => [...a].sort();
/** Pass every window you get until the Elfnote turn is over. */
function passAll(p: Player): Player {
  let x = p;
  for (let i = 0; i < 80 && x.s.turnPlayer === 1 && x.s.window && x.s.window.player === 0; i++) x = pass(x);
  return x;
}
function elfTurnOver(p: Player): Player {
  const x = passAll(p);
  expectEq(x.s.turnPlayer, 0, `the Elfnote turn ended (log: ${lastLog(x.s, 4)})`);
  return x;
}

export const checks: Check[] = [
  // ------------------------------------------------------------------------------------------------ lines vs a passive player
  { id: 'm3-line1', group: G, name: 'Line 1 (Lucina + 4 non-engine) ends on Fortuna (center), Lucina, Crystal Wing, Welcome Home, Rhapsodia; Regina back in hand', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT]);
    p = elfTurnOver(p);
    expectEq(sorted(fieldNames(p.s, 1)), sorted(['Elfnote Fortuna', 'Elfnote Lucina', 'Crystal Wing Synchro Dragon']), 'monsters');
    expectEq(centerName(p.s, 1), 'Elfnote Fortuna', 'center monster');
    expectEq(sorted(stNames(p.s, 1)), sorted(['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness']), 'Spells/Traps');
    expectContains(handNames(p.s, 1), 'Elfnote Regina', 'Regina returned to the hand (Synchro Material)');
    expectContains(gyNames(p.s, 1), 'Mulcharmy Fuwalos', 'the dead Mulcharmy paid for Welcome Home');
    expectEq(handNames(p.s, 1).length, 4, 'hand: Regina + 3 hand traps');
  } },
  { id: 'm3-line2', group: G, name: 'Line 2 (Regina + a 2nd Elfnote card as her cost) ends on Lucina, Fortuna, Crystal Wing, Welcome Home, Rhapsodia', run: () => {
    let p = elfFirst(['elfnote-regina', 'elfnote-regina', 'mulcharmy-purulia', 'ash-blossom-and-joyous-spring', 'ghost-ogre-and-snow-rabbit']);
    p = elfTurnOver(p);
    expectEq(sorted(fieldNames(p.s, 1)), sorted(['Elfnote Lucina', 'Elfnote Fortuna', 'Crystal Wing Synchro Dragon']), 'monsters');
    expectEq(sorted(stNames(p.s, 1)), sorted(['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness']), 'Spells/Traps');
    expectContains(handNames(p.s, 1), 'Elfnote Regina');
  } },
  { id: 'm3-regina-no-ns', group: G, name: 'Rules correction: Regina (Level 6) alone cannot start — no Normal Summon without a Tribute, and her hand effect needs another Elfnote card', run: () => {
    let p = elfFirst(['elfnote-regina', 'mulcharmy-fuwalos', ...HT]);
    p = elfTurnOver(p);
    expectEq(fieldNames(p.s, 1), [], 'no monster');
    expectContains(handNames(p.s, 1), 'Elfnote Regina');
  } },
  { id: 'm3-line3', group: G, name: 'Line 3 (Medius) ends on Chaos Angel (center), Crystal Wing, T.G. Hyper Librarian, Welcome Home, Rhapsodia (Librarian drew)', run: () => {
    let p = elfFirst(['medius-the-pure', 'mulcharmy-fuwalos', ...HT]);
    p = elfTurnOver(p);
    expectEq(sorted(fieldNames(p.s, 1)), sorted(['Chaos Angel', 'Crystal Wing Synchro Dragon', 'T.G. Hyper Librarian']), 'monsters');
    expectEq(centerName(p.s, 1), 'Chaos Angel', 'center monster');
    expectEq(sorted(stNames(p.s, 1)), sorted(['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness']), 'Spells/Traps');
    expectTrue(handNames(p.s, 1).length >= 6, 'Librarian draws refilled the hand');
  } },
  { id: 'm3-line3-vidolium', group: G, name: 'Vidolium → Terminus → Medius: the Pendulum starter reaches the Line 3 board', run: () => {
    let p = elfFirst(['vidolium-the-unstable-power-patron-of-unity', 'mulcharmy-fuwalos', ...HT]);
    p = elfTurnOver(p);
    expectContains(fieldNames(p.s, 1), 'Chaos Angel');
    expectContains(fieldNames(p.s, 1), 'Crystal Wing Synchro Dragon');
    expectTrue(p.s.players[1].extra.some((u) => p.s.cards[u].cardId === 'vidolium-the-unstable-power-patron-of-unity' && p.s.cards[u].faceUp), 'Vidolium is face-up in the Extra Deck');
  } },
  { id: 'm3-junora', group: G, name: 'Going second: Medius → Junoldo → Junora (treated as a Synchro Summon) negates all your face-up cards', run: () => {
    const s = scenario({
      turn: 2, turnPlayer: 1,
      me: { fillDeck: true, field: [{ id: 'eldlich-the-golden-lord' }], spells: [{ id: 'primite-lordly-lode', faceUp: true }, { id: 'torrential-tribute', faceUp: false }] },
      opp: { hand: ['medius-the-pure', 'mulcharmy-fuwalos', ...HT], fillDeck: M3 },
    });
    const p = passAll(start(s, AI));
    expectTrue(p.s.events.some((e) => e.t === 'summon' && getCard(p.s.cards[e.uid].cardId).name === 'Junora the Power Patron of Tuning' && e.kind === 'synchro'), 'Junora was Synchro Summoned');
    const eld = p.s.players[0].mmz.find((u) => u && p.s.cards[u].cardId === 'eldlich-the-golden-lord');
    const lode = p.s.players[0].stz.find((u) => u && p.s.cards[u].cardId === 'primite-lordly-lode');
    expectTrue(!eld || !!p.s.cards[eld].negated, 'Eldlich is negated (or gone)');
    expectTrue(!lode || !!p.s.cards[lode].negated, 'Lordly Lode is negated (or gone)');
  } },

  // ------------------------------------------------------------------------------------------------ your interrupts
  { id: 'm3-ash-lucina', group: G, name: 'Ash Blossom negates Lucina\'s search (choke point #2); with no 2nd starter Lucina ends alone', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { hand: ['ash-blossom-and-joyous-spring'] });
    p = passUntil(p, topEffect('m3-lucina-search'), 'Lucina\'s search on the Chain');
    p = play(p, 'Ash Blossom & Joyous Spring:');
    expectNotContains(handNames(p.s, 1), 'Elfnote Regina', 'no card was added');
    p = elfTurnOver(p);
    expectEq(fieldNames(p.s, 1), ['Elfnote Lucina'], 'Lucina stays alone');
  } },
  { id: 'm3-imperm-lucina', group: G, name: 'Infinite Impermanence (Set) on Lucina in response to her search: her effects are negated, the search resolves with no effect', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'infinite-impermanence', faceUp: false }] });
    p = passUntil(p, topEffect('m3-lucina-search'), 'Lucina\'s search on the Chain');
    p = play(p, 'Infinite Impermanence (Set)', 'Elfnote Lucina');
    expectNotContains(handNames(p.s, 1), 'Elfnote Regina', 'no card was added');
    p = elfTurnOver(p);
    expectContains(fieldNames(p.s, 1), 'Elfnote Lucina');
  } },
  { id: 'm3-ash-regina', group: G, name: 'Ash Blossom negates Regina\'s Special Summon from the Deck (choke point #1): Regina ends alone in the center', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { hand: ['ash-blossom-and-joyous-spring'] });
    p = passUntil(p, topEffect('m3-regina-deck'), 'Regina\'s Deck summon on the Chain');
    p = play(p, 'Ash Blossom & Joyous Spring:');
    p = elfTurnOver(p);
    expectEq(fieldNames(p.s, 1), ['Elfnote Regina'], 'only Regina');
    expectEq(centerName(p.s, 1), 'Elfnote Regina');
    expectEq(stNames(p.s, 1), [], 'no Welcome Home');
  } },
  { id: 'm3-ash-regina-branch', group: G, name: 'Ash on Regina\'s Deck summon with EPP in hand: the AI branches (Normal Summon EPP → June Pride)', run: () => {
    let p = elfFirst(['elfnote-lucina', 'elfnote-power-patron', 'mulcharmy-fuwalos', ...HT.slice(0, 2)], { hand: ['ash-blossom-and-joyous-spring'] });
    p = passUntil(p, topEffect('m3-regina-deck'), 'Regina\'s Deck summon on the Chain');
    p = play(p, 'Ash Blossom & Joyous Spring:');
    p = elfTurnOver(p);
    expectTrue(p.s.events.some((e) => e.t === 'summon' && getCard(p.s.cards[e.uid].cardId).name === 'Elfnote June Pride'), 'June Pride was still Summoned');
    expectTrue(fieldNames(p.s, 1).length >= 2, `a board was built: ${fieldNames(p.s, 1).join(', ')}`);
  } },
  { id: 'm3-warning-june', group: G, name: 'Solemn Warning negates the June Pride Synchro Summon (EPP resolved as Chain Link 1); EPP and Regina still trigger as Synchro Material', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'solemn-warning', faceUp: false }] });
    expectFalse(getEffect('m3-epp-level').tags instanceof Array && (getEffect('m3-epp-level').tags as string[]).includes('specialSummon'), 'EPP\'s activation itself does not Special Summon (no Solemn Warning / Dominus Impulse window)');
    p = passUntil(p, summoningCard('elfnote-june-pride'), 'the June Pride Summon');
    p = play(p, 'Solemn Warning (Set)');
    expectEq(p.s.players[0].lp, 6000, 'paid 2000 LP');
    expectContains(gyNames(p.s, 1), 'Elfnote June Pride', 'June Pride destroyed');
    p = elfTurnOver(p);
    expectContains(handNames(p.s, 1), 'Elfnote Regina', 'Regina returned to the hand (sent as Synchro Material)');
    expectNotContains(fieldNames(p.s, 1), 'Crystal Wing Synchro Dragon', 'no Crystal Wing');
  } },
  { id: 'm3-warning-june-effect', group: G, name: 'Solemn Warning on June Pride\'s effect: negated, but June Pride is not destroyed (Welcome Home protects the center)', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'solemn-warning', faceUp: false }] });
    p = passUntil(p, topEffect('m3-june-pride'), 'June Pride\'s effect on the Chain');
    p = play(p, 'Solemn Warning (Set)');
    expectEq(centerName(p.s, 1), 'Elfnote June Pride', 'June Pride is still in the center');
    expectNotContains(fieldNames(p.s, 1), 'Elfnote Fortuna', 'nothing was Summoned');
    p = elfTurnOver(p);
    expectContains(fieldNames(p.s, 1), 'Elfnote June Pride');
  } },
  { id: 'm3-warning-no-welcome', group: G, name: 'Solemn Warning cannot answer Welcome Home\'s effect (a face-up Spell\'s effect, not a card activation); Dominus Impulse can', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'solemn-warning', faceUp: false }, { id: 'dominus-impulse', faceUp: false }] });
    p = passUntil(p, topEffect('m3-welcome-summon'), 'Welcome Home\'s effect on the Chain');
    expectFalse(canPlay(p, 'Solemn Warning (Set)'), 'Solemn Warning');
    expectTrue(canPlay(p, 'Dominus Impulse (Set)'), 'Dominus Impulse can');
  } },
  { id: 'm3-mst-welcome', group: G, name: 'Mystical Space Typhoon (Set) answers Welcome Home\'s activation from the hand: it is destroyed before its effects can be used', run: () => {
    let p = elfFirst(['elfnotes-welcome-home', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'mystical-space-typhoon', faceUp: false }] });
    p = passUntil(p, topEffect('m3-welcome-activate'), 'Welcome Home\'s activation');
    p = play(p, 'Mystical Space Typhoon (Set)', 'Elfnotes: Welcome Home');
    expectContains(gyNames(p.s, 1), 'Elfnotes: Welcome Home');
    p = elfTurnOver(p);
    expectNotContains(stNames(p.s, 1), 'Elfnotes: Welcome Home');
  } },
  { id: 'm3-imperm-epp', group: G, name: 'Infinite Impermanence on EPP (in response to its effect): no June Pride; the negated EPP is still Synchro Material by procedure (EPP + Regina → Strelitzia)', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', 'ghost-belle-and-haunted-mansion', 'effect-veiler', 'mulcharmy-purulia'], { spells: [{ id: 'infinite-impermanence', faceUp: false }] });
    p = passUntil(p, topEffect('m3-epp-level'), 'EPP on the Chain');
    p = play(p, 'Infinite Impermanence (Set)', 'Elfnote Power Patron');
    p = elfTurnOver(p);
    expectFalse(p.s.events.some((e) => e.t === 'summon' && getCard(p.s.cards[e.uid].cardId).name === 'Elfnote June Pride'), 'no June Pride');
  } },
  { id: 'm3-ash-medius', group: G, name: 'Ash Blossom answers Medius (its effect adds from the Deck or Special Summons from the Deck)', run: () => {
    let p = elfFirst(['medius-the-pure', 'mulcharmy-fuwalos', ...HT], { hand: ['ash-blossom-and-joyous-spring'] });
    p = passUntil(p, topEffect('m3-medius-pp'), 'Medius on the Chain');
    p = play(p, 'Ash Blossom & Joyous Spring:');
    p = elfTurnOver(p);
    expectEq(fieldNames(p.s, 1), ['Medius the Pure'], 'Medius alone');
  } },

  { id: 'm3-drillbeam-june', group: G, name: 'Primite Drillbeam on June Pride\'s effect: negated and banished — Welcome Home only stops destruction', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { hand: ['gil-garth'], spells: [{ id: 'primite-drillbeam', faceUp: false }] });
    p = passUntil(p, topEffect('m3-june-pride'), 'June Pride\'s effect on the Chain');
    p = play(p, 'Primite Drillbeam (Set)', 'Gil Garth', 'Elfnote June Pride');
    expectContains(p.s.players[1].banished.map((u) => getCard(p.s.cards[u].cardId).name), 'Elfnote June Pride', 'June Pride banished');
    p = elfTurnOver(p);
    expectContains(gyNames(p.s, 1), 'Elfnote Lucina', 'its effect did not resolve (Lucina stayed in the GY)');
    expectNotContains(fieldNames(p.s, 1), 'Elfnote Power Patron', 'no EPP from the Deck');
  } },
  { id: 'm3-bagooska', group: G, name: 'Bagooska in Defense Position: Lucina is forced to Defense, so her search (activated in Defense Position) is negated', run: () => {
    let p = elfFirst(['elfnote-lucina', 'medius-the-pure', 'mulcharmy-fuwalos', ...HT.slice(0, 2)], { field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', zone: 2, position: 'defense', materials: ['gil-garth'] }] });
    p = elfTurnOver(p);
    expectFalse(p.s.events.some((e) => e.t === 'resolve' && e.effectId === 'm3-lucina-search' && !e.negated), 'no un-negated Lucina search');
  } },

  // ------------------------------------------------------------------------------------------------ the AI on your turn
  { id: 'm3-ash-lode', group: G, name: 'Without Crystal Wing the AI uses Ash Blossom on Lordly Lode\'s search', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 0, me: { hand: ['primite-lordly-lode'], fillDeck: true }, opp: { field: [{ id: 'elfnote-lucina', zone: 2 }], hand: ['ash-blossom-and-joyous-spring', 'effect-veiler'], fillDeck: M3 } });
    let p = start(s, AI);
    p = play(p, 'Primite Lordly Lode: Activate');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    expectTrue(p.s.events.some((e) => e.t === 'negate' && e.by === 'Ash Blossom & Joyous Spring'), 'negated by Ash');
  } },
  { id: 'm3-dawn-dragster', group: G, name: 'F.A. Dawn Dragster negates your Trap activation (Call of the Haunted) and destroys it (Level 7 → 5, ATK 2100 → 1500)', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 0, me: { spells: [{ id: 'call-of-the-haunted', faceUp: false }], gy: ['gil-garth'], fillDeck: true }, opp: { field: [{ id: 'fa-dawn-dragster', zone: 1 }], fillDeck: M3 } });
    const dd = s.players[1].mmz[1]!;
    expectEq(currentAtk(s, dd), 2100, 'Level 7 x 300');
    let p = start(s, AI);
    p = play(p, 'Call of the Haunted (Set)', 'Gil Garth');
    expectContains(gyNames(p.s, 0), 'Call of the Haunted');
    expectEq(currentAtk(p.s, dd), 1500, 'Level 5 x 300');
  } },
  { id: 'm3-sideplan', group: G, name: 'Side plan (vs a Trap deck): Mulcharmys and Ghost Belle out, backrow/protection breakers in (40 cards kept)', run: () => {
    const sp = opponentModule.sidePlan('primite');
    const n = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
    expectEq(n(sp.deck.main), n(M3.main), 'Main Deck size');
    expectEq(sp.deck.main['mulcharmy-fuwalos'] ?? 0, 0, 'no Fuwalos');
    expectTrue((sp.deck.main['harpies-feather-duster'] ?? 0) === 1, 'Harpie\'s in');
    expectTrue(opponentModule.lines.length >= 3, 'lines exposed');
  } },

  // ------------------------------------------------------------------------------------------------ card rules
  { id: 'm3-june-lock', group: G, name: 'June Pride in the center: only center monsters can declare attacks (both players)', run: () => {
    const s = scenario({ turn: 3, me: { field: [{ id: 'gil-garth', zone: 0 }, { id: 'gemini-elf', zone: 2 }] }, opp: { field: [{ id: 'elfnote-june-pride', zone: 2 }], fillDeck: M3 } });
    const p = play(start(s), 'Go to Battle Phase');
    expectFalse(canPlay(p, 'Gil Garth attacks'), 'off-center monster');
    expectTrue(canPlay(p, 'Gemini Elf attacks'), 'center monster');
  } },
  { id: 'm3-welcome-protect', group: G, name: 'Welcome Home: the center monster cannot be destroyed by card effects — Dark Hole destroys Tinia but not the center Lucina', run: () => {
    const s = scenario({ turn: 3, me: { hand: ['dark-hole'] }, opp: { field: [{ id: 'elfnote-lucina', zone: 2 }, { id: 'elfnote-tinia', zone: 1 }], spells: [{ id: 'elfnotes-welcome-home', faceUp: true }], fillDeck: M3 } });
    const x = s.players[1].mmz[2]!;
    expectTrue(getEffect('m3-welcome-summon').cardId === 'elfnotes-welcome-home', 'registered');
    let p = start(s);
    p = play(p, 'Dark Hole:');
    expectContains(gyNames(p.s, 1), 'Elfnote Tinia');
    expectTrue(p.s.cards[x].loc.zone === 'mmz', 'Lucina untouched');
  } },
  { id: 'm3-regina-center-only', group: G, name: 'Regina\'s Deck summon only triggers when she lands in the center (you play Elfnote here)', run: () => {
    const mk = () => scenario({ turn: 3, me: { hand: ['elfnote-regina', 'elfnote-regina', 'elfnotes-welcome-home'], field: [{ id: 'elfnote-lucina', zone: 2 }], fillDeck: M3 } });
    // Off-center: pay with Welcome Home from the hand, the center stays occupied.
    let p = start(mk());
    p = play(p, 'Elfnote Regina: Send 1 other', 'Elfnotes: Welcome Home', 'Main Monster Zone 1');
    expectFalse(canPlay(p, 'Elfnote Regina: Normal or Special Summoned to the center'), 'no trigger off-center');
    // Center: pay with the center Lucina, then choose the center.
    p = start(mk());
    p = play(p, 'Elfnote Regina: Send 1 other', 'Elfnote Lucina', 'Center Main Monster Zone');
    expectTrue(canPlay(p, 'Elfnote Regina: Normal or Special Summoned to the center'), 'trigger in the center');
  } },
  { id: 'm3-crystal-wing-calc', group: G, name: 'Crystal Wing gains the ATK of a Level 5+ monster it battles (damage calculation)', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 1, phase: 'battle', me: { fillDeck: true, field: [{ id: 'odd-eyes-arc-pendulum-dragon', zone: 1 }] }, opp: { field: [{ id: 'crystal-wing-synchro-dragon', zone: 2 }], fillDeck: M3 } });
    const cw = s.players[1].mmz[2]!;
    expectEq(currentAtk(s, cw), 3000);
    const p = start(s, AI);
    expectTrue(p.s.players[0].mmz[1] === null, 'Odd-Eyes Arc Pendulum Dragon was destroyed by battle (to the Extra Deck)');
    expectEq(p.s.players[0].lp, 8000 - 3000, 'damage = (3000 + 2700) - 2700');
  } },

  // ------------------------------------------------------------------------------------------------ AI robustness
  { id: 'm3-duel-smoke', group: G, name: 'AI vs baseline Primite Traps: full duels with no illegal Elfnote command, deterministic', run: () => {
    const duel = (seed: number, first: PlayerId) => {
      let s = createGame({ seed, decks: [{ main: expandDeck(PRIMITE_TRAPS_DECK.main), extra: expandDeck(PRIMITE_TRAPS_DECK.extra) }, { main: expandDeck(M3.main), extra: expandDeck(M3.extra) }], first });
      let errors = 0;
      for (let i = 0; i < 2500 && !s.result && s.turn <= 8; i++) {
        const p = actor(s);
        const cmd = (p === 1 ? elfnoteAI : baselineAI).decide(s, p);
        const n = apply(s, cmd);
        if (n.lastError) { if (p === 1) errors++; s = apply(s, s.window ? { type: 'pass' } : s.pending ? answerCmd(s, s.pending.prompt.options[0].value) : { type: 'endTurn' }); continue; }
        s = n;
      }
      return { s, errors };
    };
    for (const [seed, first] of [[4242, 1], [777, 0]] as [number, PlayerId][]) {
      const a = duel(seed, first); const b = duel(seed, first);
      expectEq(a.errors, 0, `illegal Elfnote commands (seed ${seed})`);
      expectTrue(a.s.turn >= 3 || !!a.s.result, `the duel progressed (seed ${seed})`);
      expectEq(JSON.stringify(a.s.players.map((x) => [x.lp, x.hand.length, x.gy.length])), JSON.stringify(b.s.players.map((x) => [x.lp, x.hand.length, x.gy.length])), 'deterministic');
    }
  } },
];
