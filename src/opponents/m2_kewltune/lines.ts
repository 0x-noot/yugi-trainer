/** M2 Kewl Tune — lines (Matchup Lab) and side plan (games 2–3), from the verified map work/meta/M2_map.md. */
import { metaDeck, type DeckList } from '../../cards/decks';
import { vsPrimite } from '../primite';

export interface KewlTuneLine { id: string; name: string; needs: string[]; steps: string[]; endBoard: string[]; notes?: string }
/** The map's main going-first lines, as the AI plays them (post-Rotary-ban list). */
export const lines: KewlTuneLine[] = [
  {
    id: 'M2-A', name: 'Line A: Cue + JJ → B2B + Set Kewl Tune Synchro', needs: ['Kewl Tune Cue', 'JJ "Kewl Tune"'],
    steps: [
      'Activate JJ "Kewl Tune" (Field Spell).',
      'Normal Summon Kewl Tune Cue (JJ\'s additional Tuner Normal Summon or the regular one); Cue Special Summons Kewl Tune Reco from the Deck (Tuner-only lock).',
      'Reco adds Kewl Tune Mix; Normal Summon Mix with the other Normal Summon; Mix adds Kewl Tune Reco #2.',
      'JJ: Tribute Reco #1 (cost), add Kewl Tune Clip.',
      'Synchro Summon Kewl Tune Track Maker (Mix + Clip from the hand, Mix\'s clause); Track Maker adds Kewl Tune Synchro; Clip banishes a random Extra Deck card.',
      'Synchro Summon Zalen the Shackled Dragon (Track Maker + Reco #2 from the hand, Track Maker\'s clause).',
      'Synchro Summon Kewl Tune B2B (Cue + Zalen); Cue excavates 2 of your cards and banishes 1.',
      'Set Kewl Tune Synchro.',
    ],
    endBoard: ['Kewl Tune B2B', 'JJ "Kewl Tune"', 'Set Kewl Tune Synchro', '3 hand traps'],
  },
  {
    id: 'M2-B', name: 'Line B: Cue + Kewl Tune Synchro → B2B + Crackle', needs: ['Kewl Tune Cue', 'Kewl Tune Synchro'],
    steps: [
      'Normal Summon Cue; Cue Special Summons Reco from the Deck; Reco adds Mix.',
      'Kewl Tune Synchro: add Clip, then Synchro Summon Kewl Tune Remix (Reco + Mix from the hand).',
      'Synchro Summon Kewl Tune Crackle (Cue + Clip from the hand): Crackle banishes 1 Extra Deck card until the End Phase; Clip and Cue trigger.',
      'Synchro Summon Kewl Tune B2B (Remix + Crackle); Crackle Special Summons itself and banishes 2 Extra Deck cards until the End Phase.',
    ],
    endBoard: ['Kewl Tune B2B', 'Kewl Tune Crackle', '3 hand traps'],
  },
  {
    id: 'M2-C', name: 'Line C: Cue alone → Remix + Cue', needs: ['Kewl Tune Cue'],
    steps: ['Normal Summon Cue; Cue Special Summons Mix from the Deck; Mix adds Reco.', 'Synchro Summon Kewl Tune Remix (Mix + Reco from the hand).', 'Optional: Cue + a Level 3 hand trap from the hand → Kewl Tune Loudness War (the AI does it when it keeps enough interaction).'],
    endBoard: ['Kewl Tune Remix', 'Kewl Tune Cue (or Loudness War)', '4 cards in hand'],
  },
  {
    id: 'M2-D', name: 'Off-script: Synchro Overtake / Duelist Genesis / Over Tuning starts', needs: ['Synchro Overtake or Duelist Genesis + a Tuner or Over Tuning + a Tuner'],
    steps: ['Synchro Overtake reveals Remix and Special Summons Mix from the Deck (Mix searches), or a hand trap is Normal Summoned as a body for Genesis (→ Kewl Tune Synchro) / Over Tuning (→ Reco/Mix from the Deck) / JJ\'s Tribute effect.', 'The AI then searches the best Synchro sequence (B2B when possible).'],
    endBoard: ['Usually B2B or Remix/Zalen'],
  },
];

export const goingSecondPlan: string[] = [
  'Your turn: hand traps on your first search / Deck summon / on-field monster effect (Ash on Lordly Lode, Veiler or Impermanence on Castel, Belle on Eldlich\'s GY return, Droll after your first add, Harmonia).',
  'Its turn: Harpie\'s Feather Duster / Lightning Storm (games 2–3) first, then Infinite Impermanence / The Fallen & The Virtuous / Kewl Tune RS on a Defense-Position Bagooska (the lock negates its monsters\' effects and stops its attacks).',
  'Then the normal combo, choosing Synchros whose material triggers remove your cards: Mix destroys a monster, Reco a Spell/Trap (your Set cards), Track Maker bounces (no target, no destruction: it gets past Eldlich\'s and Primite Roar\'s protection).',
  'Battle: B2B 3200 (Tuners attack twice), Remix 3000 while you have a Tuner in field/GY, RS 1700 + 300 per Tuner in the GYs. Into your Set cards the smallest monster attacks first, and never into a lethal Magic Cylinder.',
];

export interface SideSwap { card: string; count: number; why: string }
export interface SidePlan { vs: string; goingFirst: boolean; in: SideSwap[]; out: SideSwap[]; deck: DeckList; notes: string }

/** The side plan for games 2–3 (map §8: against stun/trap decks they add Spell-based backrow removal going second and
 *  Counter Traps going first, and take out hand traps that need searches / monster effects). Against Primite Traps
 *  (Set Traps, one search per turn, few monster effects) that means Harpie's + Lightning Storm going second and the
 *  Counter Traps going first; Droll and a Ghost Belle come out. Against the other meta decks: the combo plan. */
export function sidePlan(vsDeck: string, opts: { goingFirst?: boolean } = {}): SidePlan {
  const goingFirst = !!opts.goingFirst;
  const base = metaDeck('M2').deck;
  const trapDeck = vsPrimite(vsDeck);
  let inn: SideSwap[]; let out: SideSwap[]; let notes: string;
  if (trapDeck && !goingFirst) {
    inn = [
      { card: 'harpies-feather-duster', count: 1, why: 'Destroys every Set Trap (Torrential Tribute, Bottomless Trap Hole, Storming Mirror Force, Magic Cylinder, Call of the Haunted) before the combo.' },
      { card: 'lightning-storm', count: 2, why: 'With no face-up cards: all their Spells/Traps (or all Attack Position monsters).' },
    ];
    out = [
      { card: 'droll-and-lock-bird', count: 2, why: 'Primite Traps adds from the Deck once per turn (Lordly Lode).' },
      { card: 'ghost-belle-and-haunted-mansion', count: 1, why: 'Few GY effects (Eldlich\'s return, Paleozoic Olenoides).' },
    ];
    notes = 'Going second against a Set-Trap deck: +3 Spell board wipes, −3 situational hand traps (map §8).';
  } else if (trapDeck) {
    inn = [
      { card: 'solemn-judgment', count: 1, why: 'Negates Dark Ruler No More, Torrential Tribute or the Xyz Summon of Bagooska.' },
      { card: 'solemn-accusation', count: 1, why: 'Negates a Spell/Trap Card activation (Primite Drillbeam, Torrential Tribute, Book of Moon).' },
      { card: 'mannadium-reframing', count: 1, why: 'With a Synchro on the field: negates a Spell/Trap Card or monster effect activation (Drillbeam, Eldlich, Castel).' },
    ];
    out = [
      { card: 'droll-and-lock-bird', count: 2, why: 'Primite Traps adds from the Deck once per turn.' },
      { card: 'ghost-belle-and-haunted-mansion', count: 1, why: 'Few GY effects.' },
    ];
    notes = 'Going first: Counter Traps against their removal and board wipes; out go Droll and a Ghost Belle (map §8).';
  } else if (!goingFirst) {
    inn = [
      { card: 'mulcharmy-purulia', count: 2, why: 'Against combo decks going second.' },
      { card: 'mulcharmy-fuwalos', count: 1, why: 'Against Extra Deck combo decks going second.' },
    ];
    out = [
      { card: 'the-fallen-and-the-virtuous', count: 2, why: 'Slow against combo.' },
      { card: 'pot-of-prosperity', count: 1, why: 'Too slow going second.' },
    ];
    notes = 'Against combo going second: more draw-on-summon hand traps (map §8).';
  } else {
    inn = [{ card: 'solemn-judgment', count: 1, why: 'Stops their key Summon.' }];
    out = [{ card: 'the-fallen-and-the-virtuous', count: 1, why: 'Weaker going first.' }];
    notes = 'Going first against combo: one extra Counter Trap.';
  }
  const deck: DeckList = { name: `${base.name} (sided vs ${trapDeck ? 'Primite Traps' : vsDeck}, ${goingFirst ? 'going first' : 'going second'})`, main: { ...base.main }, extra: { ...base.extra }, side: { ...base.side } };
  for (const o of out) { deck.main[o.card] = (deck.main[o.card] ?? 0) - o.count; if (deck.main[o.card] <= 0) delete deck.main[o.card]; deck.side[o.card] = (deck.side[o.card] ?? 0) + o.count; }
  for (const i of inn) { deck.main[i.card] = (deck.main[i.card] ?? 0) + i.count; deck.side[i.card] = (deck.side[i.card] ?? 0) - i.count; if (deck.side[i.card] <= 0) delete deck.side[i.card]; }
  return { vs: vsDeck, goingFirst, in: inn, out, deck, notes };
}
