/**
 * M3 Elfnote — regression checks: the AI's main lines reach the map's end boards against a passive Odion, and Odion's
 * interrupts at the choke points (Dominus Purge, Dominus Impulse, Solemn Warning, Verdict of Anubis, Songs) work by the
 * rules, with the AI branching afterwards. Player 0 = Odion (you), player 1 = Elfnote (src/opponents/m3_elfnote).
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
import { metaDeck, ODION_DECK, expandDeck } from '../../../cards/decks';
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

/** Elfnote goes first (turn 1) with `hand`; Odion (you) has `me`. */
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
  // ------------------------------------------------------------------------------------------------ lines vs a passive Odion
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
      me: { fillDeck: true, field: [{ id: 'the-man-with-the-mark' }], spells: [{ id: 'treasures-of-the-kings', faceUp: true }, { id: 'apophis-the-serpent', faceUp: false }] },
      opp: { hand: ['medius-the-pure', 'mulcharmy-fuwalos', ...HT], fillDeck: M3 },
    });
    const p = passAll(start(s, AI));
    expectTrue(p.s.events.some((e) => e.t === 'summon' && getCard(p.s.cards[e.uid].cardId).name === 'Junora the Power Patron of Tuning' && e.kind === 'synchro'), 'Junora was Synchro Summoned');
    const man = p.s.players[0].mmz.find((u) => u && p.s.cards[u].cardId === 'the-man-with-the-mark');
    const field = p.s.players[0].field;
    expectTrue(!man || !!p.s.cards[man].negated, 'The Man with the Mark is negated (or gone)');
    expectTrue(!field || !!p.s.cards[field].negated, 'Treasures of the Kings is negated (or gone)');
  } },

  // ------------------------------------------------------------------------------------------------ Odion's interrupts
  { id: 'm3-purge-lucina', group: G, name: 'Dominus Purge negates Lucina\'s search (choke point #2); with no 2nd starter Lucina ends alone', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'dominus-purge', faceUp: false }] });
    p = passUntil(p, topEffect('m3-lucina-search'), 'Lucina\'s search on the Chain');
    p = play(p, 'Dominus Purge (Set)');
    expectNotContains(handNames(p.s, 1), 'Elfnote Regina', 'no card was added');
    p = elfTurnOver(p);
    expectEq(fieldNames(p.s, 1), ['Elfnote Lucina'], 'Lucina stays (no Trap was in your GY, so it is not destroyed)');
  } },
  { id: 'm3-purge-destroys', group: G, name: 'Dominus Purge with a Trap already in your GY also destroys Lucina', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'dominus-purge', faceUp: false }], gy: ['infinite-impermanence'] });
    p = passUntil(p, topEffect('m3-lucina-search'), 'Lucina\'s search on the Chain');
    p = play(p, 'Dominus Purge (Set)');
    p = elfTurnOver(p);
    expectEq(fieldNames(p.s, 1), [], 'Lucina destroyed');
    expectContains(gyNames(p.s, 1), 'Elfnote Lucina');
  } },
  { id: 'm3-impulse-regina', group: G, name: 'Dominus Impulse negates Regina\'s Special Summon from the Deck (choke point #1): Regina ends alone in the center', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'dominus-impulse', faceUp: false }] });
    p = passUntil(p, topEffect('m3-regina-deck'), 'Regina\'s Deck summon on the Chain');
    p = play(p, 'Dominus Impulse (Set)');
    p = elfTurnOver(p);
    expectEq(fieldNames(p.s, 1), ['Elfnote Regina'], 'only Regina');
    expectEq(centerName(p.s, 1), 'Elfnote Regina');
    expectEq(stNames(p.s, 1), [], 'no Welcome Home');
  } },
  { id: 'm3-impulse-regina-branch', group: G, name: 'Impulse on Regina\'s Deck summon with EPP in hand: the AI branches (Normal Summon EPP → June Pride)', run: () => {
    let p = elfFirst(['elfnote-lucina', 'elfnote-power-patron', 'mulcharmy-fuwalos', ...HT.slice(0, 2)], { spells: [{ id: 'dominus-impulse', faceUp: false }] });
    p = passUntil(p, topEffect('m3-regina-deck'), 'Regina\'s Deck summon on the Chain');
    p = play(p, 'Dominus Impulse (Set)');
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
  { id: 'm3-warning-no-welcome', group: G, name: 'Solemn Warning / Verdict of Anubis cannot answer Welcome Home\'s effect (a face-up Spell\'s effect, not a card activation)', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'solemn-warning', faceUp: false }, { id: 'dominus-impulse', faceUp: false }] });
    p = passUntil(p, topEffect('m3-welcome-summon'), 'Welcome Home\'s effect on the Chain');
    expectFalse(canPlay(p, 'Solemn Warning (Set)'), 'Solemn Warning');
    expectTrue(canPlay(p, 'Dominus Impulse (Set)'), 'Dominus Impulse can');
  } },
  { id: 'm3-verdict-welcome', group: G, name: 'Verdict of Anubis negates Welcome Home activated from the hand (3+ other Spells/Traps), and the line stops', run: () => {
    let p = elfFirst(['elfnotes-welcome-home', 'mulcharmy-fuwalos', ...HT], {
      spells: [{ id: 'verdict-of-anubis', faceUp: false }, { id: 'apophis-the-serpent', faceUp: false }, { id: 'dominus-purge', faceUp: false }, { id: 'treasures-of-the-kings', faceUp: true }],
    });
    p = passUntil(p, topEffect('m3-welcome-activate'), 'Welcome Home\'s activation');
    p = play(p, 'Verdict of Anubis (Set)');
    expectContains(gyNames(p.s, 1), 'Elfnotes: Welcome Home');
    p = elfTurnOver(p);
    expectEq(fieldNames(p.s, 1), [], 'no monster');
  } },
  { id: 'm3-verdict-not-placed', group: G, name: 'Tinia places Welcome Home: no activation, so Verdict of Anubis gets no window', run: () => {
    let p = elfFirst(['elfnote-tinia', 'mulcharmy-fuwalos', ...HT], {
      spells: [{ id: 'verdict-of-anubis', faceUp: false }, { id: 'apophis-the-serpent', faceUp: false }, { id: 'solemn-strike', faceUp: false }, { id: 'treasures-of-the-kings', faceUp: true }],
    });
    // The only windows are for Solemn Strike (Summons / monster effects); pass them all.
    let x = p;
    for (let i = 0; i < 40 && x.s.window && x.s.window.player === 0; i++) { expectFalse(canPlay(x, 'Verdict of Anubis (Set)'), 'Verdict'); x = pass(x); }
    expectContains(stNames(x.s, 1), 'Elfnotes: Welcome Home');
  } },
  { id: 'm3-songs-epp', group: G, name: 'Songs of the Dominators on EPP: no June Pride; the negated EPP is still Synchro Material by procedure (EPP + Regina → Strelitzia)', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', 'ghost-belle-and-haunted-mansion', 'effect-veiler', 'mulcharmy-purulia'], { spells: [{ id: 'songs-of-the-dominators', faceUp: false }] });
    p = passUntil(p, topEffect('m3-epp-level'), 'EPP on the Chain');
    p = play(p, 'Songs of the Dominators (Set)');
    p = elfTurnOver(p);
    expectFalse(p.s.events.some((e) => e.t === 'summon' && getCard(p.s.cards[e.uid].cardId).name === 'Elfnote June Pride'), 'no June Pride');
    expectTrue(p.s.events.some((e) => e.t === 'summon' && getCard(p.s.cards[e.uid].cardId).name === 'Elfnote Seraphim Strelitzia'), 'Strelitzia instead');
  } },
  { id: 'm3-purge-medius', group: G, name: 'Dominus Purge answers Medius (its effect includes adding from the Deck, even when it would Special Summon)', run: () => {
    let p = elfFirst(['medius-the-pure', 'mulcharmy-fuwalos', ...HT], { spells: [{ id: 'dominus-purge', faceUp: false }] });
    p = passUntil(p, topEffect('m3-medius-pp'), 'Medius on the Chain');
    p = play(p, 'Dominus Purge (Set)');
    p = elfTurnOver(p);
    expectEq(fieldNames(p.s, 1), ['Medius the Pure'], 'Medius alone');
  } },

  { id: 'm3-drillbeam-june', group: G, name: 'Primite Drillbeam on June Pride\'s effect: negated and banished — Welcome Home only stops destruction', run: () => {
    let p = elfFirst(['elfnote-lucina', 'mulcharmy-fuwalos', ...HT], { hand: ['angel-trumpeter'], spells: [{ id: 'primite-drillbeam', faceUp: false }] });
    p = passUntil(p, topEffect('m3-june-pride'), 'June Pride\'s effect on the Chain');
    p = play(p, 'Primite Drillbeam (Set)', 'Angel Trumpeter', 'Elfnote June Pride');
    expectContains(p.s.players[1].banished.map((u) => getCard(p.s.cards[u].cardId).name), 'Elfnote June Pride', 'June Pride banished');
    p = elfTurnOver(p);
    expectContains(gyNames(p.s, 1), 'Elfnote Lucina', 'its effect did not resolve (Lucina stayed in the GY)');
    expectNotContains(fieldNames(p.s, 1), 'Elfnote Power Patron', 'no EPP from the Deck');
  } },
  { id: 'm3-boarder', group: G, name: 'Inspector Boarder face-up (no Extra Deck monster types): Lucina still Summons herself (no effect) but cannot search — the line stops', run: () => {
    let p = elfFirst(['elfnote-lucina', 'medius-the-pure', 'mulcharmy-fuwalos', ...HT.slice(0, 2)], { field: [{ id: 'inspector-boarder', zone: 2 }] });
    p = elfTurnOver(p);
    expectEq(sorted(fieldNames(p.s, 1)), sorted(['Elfnote Lucina', 'Medius the Pure']), 'bodies only');
    expectFalse(p.s.events.some((e) => e.t === 'activate' && e.player === 1), 'no activation at all');
  } },

  // ------------------------------------------------------------------------------------------------ the AI on Odion's turn
  { id: 'm3-odion-turn', group: G, name: 'On your turn the Line 1 board fights back: Crystal Wing negates The Man with the Mark, Lucina returns it, Fortuna returns Treasures; then Regina re-deploys (June Pride)', run: () => {
    const s = scenario({
      turn: 2, turnPlayer: 0,
      me: { hand: ['treasures-of-the-kings', 'the-man-with-the-mark'], fillDeck: true },
      opp: {
        field: [{ id: 'elfnote-fortuna', zone: 2 }, { id: 'elfnote-lucina', zone: 3 }, { id: 'crystal-wing-synchro-dragon', emz: 1 }],
        spells: [{ id: 'elfnotes-welcome-home', faceUp: true }, { id: 'elfnotes-rhapsodia-of-madness', faceUp: true }],
        hand: ['elfnote-regina', 'ash-blossom-and-joyous-spring', 'ghost-belle-and-haunted-mansion', 'effect-veiler'], gy: ['elfnote-power-patron', 'elfnote-tinia', 'mulcharmy-fuwalos'], fillDeck: M3,
      },
    });
    let p = start(s, AI);
    p = play(p, 'Treasures of the Kings: Activate', 'Apophis the Serpent');
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned');
    expectTrue(p.s.events.some((e) => e.t === 'negate' && e.by === 'Crystal Wing Synchro Dragon'), 'Crystal Wing negated it');
    for (let i = 0; i < 20 && p.s.window && p.s.window.player === 0; i++) p = pass(p);
    expectContains(handNames(p.s, 0), 'The Man with the Mark', 'Lucina returned The Man with the Mark');
    expectContains(handNames(p.s, 0), 'Treasures of the Kings', 'Fortuna returned Treasures of the Kings');
    expectTrue(p.s.events.some((e) => e.t === 'summon' && getCard(p.s.cards[e.uid].cardId).name === 'Elfnote June Pride' && e.player === 1), 'Regina → EPP → June Pride on your turn');
    expectContains(handNames(p.s, 1), 'Ash Blossom & Joyous Spring', 'Ash was not wasted');
  } },
  { id: 'm3-ash-man', group: G, name: 'Without Crystal Wing the AI uses Ash Blossom on The Man with the Mark\'s Deck effect', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 0, me: { hand: ['the-man-with-the-mark'], fillDeck: true }, opp: { field: [{ id: 'elfnote-lucina', zone: 2 }], hand: ['ash-blossom-and-joyous-spring', 'effect-veiler'], fillDeck: M3 } });
    let p = start(s, AI);
    p = play(p, 'Normal Summon The Man with the Mark');
    p = play(p, 'The Man with the Mark: Normal/Special Summoned');
    expectContains(gyNames(p.s, 1), 'Ash Blossom & Joyous Spring');
    expectTrue(p.s.events.some((e) => e.t === 'negate' && e.by === 'Ash Blossom & Joyous Spring'), 'negated by Ash');
  } },
  { id: 'm3-dawn-dragster', group: G, name: 'F.A. Dawn Dragster negates your Trap activation and destroys it (Level 7 → 5, ATK 2100 → 1500)', run: () => {
    const s = scenario({ turn: 2, turnPlayer: 0, me: { spells: [{ id: 'apophis-the-serpent', faceUp: false }], fillDeck: true }, opp: { field: [{ id: 'fa-dawn-dragster', zone: 1 }], fillDeck: M3 } });
    const dd = s.players[1].mmz[1]!;
    expectEq(currentAtk(s, dd), 2100, 'Level 7 x 300');
    let p = start(s, AI);
    p = play(p, 'Apophis the Serpent (Set)');
    expectContains(gyNames(p.s, 0), 'Apophis the Serpent');
    expectEq(currentAtk(p.s, dd), 1500, 'Level 5 x 300');
  } },
  { id: 'm3-sideplan', group: G, name: 'Side plan vs Odion: Mulcharmys and Ghost Belle out, backrow/protection breakers in (40 cards kept)', run: () => {
    const sp = opponentModule.sidePlan('odion');
    const n = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
    expectEq(n(sp.deck.main), n(M3.main), 'Main Deck size');
    expectEq(sp.deck.main['mulcharmy-fuwalos'] ?? 0, 0, 'no Fuwalos');
    expectTrue((sp.deck.main['harpies-feather-duster'] ?? 0) === 1, 'Harpie\'s in');
    expectTrue(opponentModule.lines.length >= 3, 'lines exposed');
  } },

  // ------------------------------------------------------------------------------------------------ card rules
  { id: 'm3-june-lock', group: G, name: 'June Pride in the center: only center monsters can declare attacks (both players)', run: () => {
    const s = scenario({ turn: 3, me: { field: [{ id: 'the-man-with-the-mark', zone: 0 }, { id: 'inspector-boarder', zone: 2 }] }, opp: { field: [{ id: 'elfnote-june-pride', zone: 2 }], fillDeck: M3 } });
    const p = play(start(s), 'Go to Battle Phase');
    expectFalse(canPlay(p, 'The Man with the Mark attacks'), 'off-center monster');
    expectTrue(canPlay(p, 'Inspector Boarder attacks'), 'center monster');
  } },
  { id: 'm3-welcome-protect', group: G, name: 'Welcome Home: the center monster cannot be destroyed by card effects (Drillbeam still banishes it)', run: () => {
    const s = scenario({ turn: 3, me: { hand: ['harpies-feather-duster'] }, opp: { field: [{ id: 'elfnote-lucina', zone: 2 }, { id: 'elfnote-tinia', zone: 1 }], spells: [{ id: 'elfnotes-welcome-home', faceUp: true }], fillDeck: M3 } });
    const x = s.players[1].mmz[2]!;
    expectTrue(getEffect('m3-welcome-summon').cardId === 'elfnotes-welcome-home', 'registered');
    let p = start(s);
    p = play(p, "Harpie's Feather Duster");
    expectEq(stNames(p.s, 1), [], 'Welcome Home destroyed');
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
    const s = scenario({ turn: 2, turnPlayer: 1, phase: 'battle', me: { fillDeck: true, field: [{ id: 'divine-serpent-apophis', zone: 1 }] }, opp: { field: [{ id: 'crystal-wing-synchro-dragon', zone: 2 }], fillDeck: M3 } });
    const cw = s.players[1].mmz[2]!;
    expectEq(currentAtk(s, cw), 3000);
    const p = start(s, AI);
    expectTrue(p.s.players[0].mmz[1] === null, 'Divine Serpent Apophis was destroyed by battle');
    expectEq(p.s.players[0].lp, 8000 - 3000, 'damage = (3000 + 2800) - 2800');
  } },

  // ------------------------------------------------------------------------------------------------ AI robustness
  { id: 'm3-duel-smoke', group: G, name: 'AI vs baseline Odion: full duels with no illegal Elfnote command, deterministic', run: () => {
    const duel = (seed: number, first: PlayerId) => {
      let s = createGame({ seed, decks: [{ main: expandDeck(ODION_DECK.main), extra: expandDeck(ODION_DECK.extra) }, { main: expandDeck(M3.main), extra: expandDeck(M3.extra) }], first });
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
