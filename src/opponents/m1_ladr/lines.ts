/**
 * M1 — the lines the AI plays (Matchup Lab description) and its games 2–3 side plan.
 * Source: /Users/noot/ygo-meta-breaker/work/meta/M1_map.md (§4 lines, §7 going second, §8 side behaviour, verifier corrections).
 */
import { metaDeck, type DeckList } from '../../cards/decks';
import { vsPrimite } from '../primite';

export interface M1LineStep { n: number; action: string; card?: string; choke?: boolean; answers?: string[] }
export interface M1Line {
  id: 'M1-A' | 'M1-B' | 'M1-C' | 'M1-G2';
  name: string;
  /** Cards that start the line (any one of `needs` plus the extra `with` cards). */
  needs: string[];
  steps: M1LineStep[];
  endBoard: { monsters: string[]; spellTraps: string[]; hand: string };
  /** How the AI chooses / branches. */
  ai: string;
}

export const lines: M1Line[] = [
  {
    id: 'M1-A', name: 'Line A: one-card core (Griffoh, or Ragged Records → Griffoh, or Black Chaos\'s discard)', needs: ['Griffoh | Ragged Records of Rites | Black Chaos'],
    steps: [
      { n: 1, card: 'Ragged Records of Rites', action: '(If the starter) reveal Light and Darkness Ritual in the Deck, add Griffoh.', choke: true, answers: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird (only after an earlier add)'] },
      { n: 2, card: 'Griffoh', action: 'Discard itself (cost): Set Mind Shuffle from the Deck; it can be activated this turn (a Set, not a search). Black Chaos can instead discard itself to PLACE Mind Shuffle face-up (not an activation).' },
      { n: 3, card: 'Mind Shuffle', action: 'Activate the Set Mind Shuffle (Trap Card activation).', choke: true, answers: ['Paleozoic Olenoides / Mystical Space Typhoon / Galaxy Cyclone on the Set card (Galaxy Cyclone and MST are side cards)'] },
      { n: 4, card: 'Mind Shuffle', action: 'Search: add Skull Archfiend of Chaos, then discard it.', choke: true, answers: ['Ash Blossom & Joyous Spring'] },
      { n: 5, card: 'Skull Archfiend of Chaos', action: 'GY trigger: send Light and Darkness Ritual from the Deck (cost), add Magician of Dark Chaos.', choke: true, answers: ['Ash Blossom & Joyous Spring', 'Called by the Grave on Skull', 'D.D. Crow (side) on Skull in the GY'] },
      { n: 6, card: 'Light and Darkness Ritual', action: 'GY effect: add itself + Griffoh (or Skull, keeping Black Chaos in the GY as a Level 8 banish Tribute).', answers: ['D.D. Crow (side) banishes the Ritual Spell from the GY in response'] },
      { n: 7, card: 'Light and Darkness Ritual', action: 'Ritual Summon Magician of Dark Chaos, Griffoh as the entire Tribute.', choke: true, answers: ['Mask of Restrict (side): no Tribute, only a GY banish', 'Torrential Tribute / Bottomless Trap Hole do nothing to it (unaffected by untargeted activated effects): Primite Drillbeam, Book of Moon and Eldlich target it'] },
      { n: 8, card: 'Magician of Dark Chaos - Black Chaos', action: 'Add 1 Spell from the GY (Ragged Records if it is there; Light and Darkness Ritual stays in the GY).' },
    ],
    endBoard: { monsters: ['Magician of Dark Chaos - Black Chaos'], spellTraps: ['Mind Shuffle'], hand: 'the hand traps (Ash, Droll, Mulcharmys; Dominus Impulse Set)' },
    ai: 'Taken whenever Griffoh, Ragged Records or Black Chaos gives access to Mind Shuffle. Ragged fetches Griffoh without another path to Mind Shuffle, otherwise Skull. If Mind Shuffle\'s search is stopped there is no second search that turn (hard once per turn); if Ragged is negated the AI continues with Griffoh.',
  },
  {
    id: 'M1-B', name: 'Line B: core + Sinful Spoils / Azamina extension', needs: ['Line A starter', 'WANTED: Seeker of Sinful Spoils | Diabellstar the Black Witch'],
    steps: [
      { n: 1, action: 'Line A steps 1–5 (Mind Shuffle → Skull → Magician of Dark Chaos in hand, Light and Darkness Ritual in the GY).' },
      { n: 2, card: 'WANTED: Seeker of Sinful Spoils', action: 'Add Diabellstar the Black Witch.', choke: true, answers: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird'] },
      { n: 3, card: 'Diabellstar the Black Witch', action: 'Special Summon itself from the hand by sending 1 card (own procedure).', choke: true, answers: ['Bottomless Trap Hole (1800 ATK)', 'Infinite Impermanence on its Set trigger'] },
      { n: 4, card: 'Diabellstar the Black Witch', action: 'Trigger: Set Deception of the Sinful Spoils from the Deck.' },
      { n: 5, card: 'Deception of the Sinful Spoils', action: 'Activate it; Tribute Diabellstar (cost), add The Hallowed Azamina.', choke: true, answers: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird', 'Mask of Restrict (side): no Tribute, no activation'] },
      { n: 6, card: 'The Hallowed Azamina', action: 'Send the face-up Deception, Special Summon Azamina Ilia Silvia (treated as a Fusion Summon).', choke: true, answers: ['Infinite Impermanence', 'Bottomless Trap Hole / Torrential Tribute on Ilia Silvia'] },
      { n: 7, action: 'Light and Darkness Ritual recursion + Ritual Summon Magician of Dark Chaos; it adds WANTED/The Hallowed Azamina from the GY.' },
      { n: 8, card: 'Deception of the Sinful Spoils', action: 'End Phase: Sets itself from the GY.' },
    ],
    endBoard: { monsters: ['Magician of Dark Chaos - Black Chaos', 'Azamina Ilia Silvia'], spellTraps: ['Mind Shuffle', 'Deception of the Sinful Spoils (Set)'], hand: '2–3 hand traps' },
    ai: 'Played before the Ritual Summon when the AI is not breaking a board and the Extra Deck still has an Azamina Fusion. Diabellstar\'s cost and Deception\'s Tribute use the cheapest card (dead Mulcharmys going first, Skull whose trigger is still live).',
  },
  {
    id: 'M1-C', name: 'Line C: Black Chaos board', needs: ['Line A starter', 'Black Chaos'],
    steps: [
      { n: 1, action: 'Griffoh → Mind Shuffle; Mind Shuffle adds Black Luster Soldier and discards Skull (Skull comes from Ragged Records).' },
      { n: 2, card: 'Skull Archfiend of Chaos', action: 'Light and Darkness Ritual to the GY (cost), add Magician of Dark Chaos.' },
      { n: 3, action: 'Light and Darkness Ritual recursion; Ritual Summon Magician of Dark Chaos with Griffoh.' },
      { n: 4, card: 'Black Chaos', action: 'Special Summon from the hand by shuffling Black Luster Soldier into the Deck (own procedure).', choke: true, answers: ['Bottomless Trap Hole / Torrential Tribute only while no Ritual Spell is in their GY; with one there it is unaffected by all your activated effects, targeted or not (D.D. Crow on their only Ritual Spell turns the protection off)'] },
    ],
    endBoard: { monsters: ['Magician of Dark Chaos - Black Chaos', 'Black Chaos'], spellTraps: ['Mind Shuffle'], hand: 'hand traps' },
    ai: 'Black Chaos is Summoned after the Ritual Summon going first (Light and Darkness Ritual is back in the GY, so it is unaffected immediately). On the opponent\'s turn Mind Shuffle re-adds Black Luster Soldier and swaps a boss for it in response to a removal.',
  },
  {
    id: 'M1-G2', name: 'Going second: break the board', needs: ['Black Chaos / a Ritual line / The Fallen & The Virtuous / Harpie\'s Feather Duster (side)'],
    steps: [
      { n: 1, action: 'Opponent\'s turn: Mulcharmy (while controlling no cards), Ash on Lordly Lode\'s search / Deck Summon, Droll after the first add, Dominus Impulse (Set) on Lode\'s Special Summon effect.' },
      { n: 2, card: "Harpie's Feather Duster", action: '(Side) first, if the opponent controls 2+ Spells/Traps or a face-down one.' },
      { n: 3, action: 'Mind Shuffle engine: Skull puts Light and Darkness Ritual in the GY (cost + Black Chaos protection).' },
      { n: 4, card: 'Black Chaos', action: 'Own-procedure Summon, then banish 2 cards (non-targeting): face-down Spells/Traps first.', choke: true, answers: ['Torrential Tribute / Bottomless Trap Hole right after the Summon, if no Ritual Spell is in their GY yet', 'the Bagooska Defense lock negates the banish'] },
      { n: 5, card: 'Light and Darkness Ritual', action: 'Ritual Summon Black Luster Soldier: banish 1 (targeted).', choke: true, answers: ['Mask of Restrict (side)', 'Primite Drillbeam (it targets: gets past its protection)', 'Book of Moon it face-down on your turn (it cannot attack or banish again)'] },
      { n: 6, action: 'Magician of Dark Chaos banishes 1 face-down; The Fallen & The Virtuous destroys a face-up threat; S:P Little Knight from spare Extra Deck bodies.' },
      { n: 7, action: 'Attack: 2800–3000 ATK bosses; Black Luster Soldier gains 1500 ATK and attacks again after destroying a monster. The smallest monster attacks first into Set cards; never into a lethal Magic Cylinder.', answers: ['Storming Mirror Force', 'Magic Cylinder', 'Primite Roar (battle protection)'] },
    ],
    endBoard: { monsters: ['Black Chaos', 'Black Luster Soldier - Soldier of Light and Darkness'], spellTraps: ['Mind Shuffle'], hand: 'leftover hand traps' },
    ai: 'Removal targets are scored by threat: Mask of Restrict and a Defense-Position Bagooska first, then face-down Spells/Traps, Swords of Revealing Light, AA-ZEUS / Arc Rebellion / Eldlich, Lordly Lode, then monsters by ATK. Under the Bagooska lock the AI does not activate its monsters\' effects (they would be negated): it breaks the lock with The Fallen & The Virtuous or S:P Little Knight (a Link Monster is never in Defense Position). Into 2+ live Set cards it resolves the Ritual Summon before extending with Black Chaos.',
  },
];

export interface SidePlan { in: Record<string, number>; out: Record<string, number>; deck: DeckList; notes: string[] }
const apply = (base: DeckList, out: Record<string, number>, inn: Record<string, number>, name: string): DeckList => {
  const main = { ...base.main };
  const side = { ...base.side };
  for (const [id, n] of Object.entries(out)) { main[id] = (main[id] ?? 0) - n; if (main[id] <= 0) delete main[id]; side[id] = (side[id] ?? 0) + n; }
  for (const [id, n] of Object.entries(inn)) { main[id] = (main[id] ?? 0) + n; side[id] = (side[id] ?? 0) - n; if (side[id] <= 0) delete side[id]; }
  return { name, main, extra: { ...base.extra }, side };
};

/**
 * Games 2–3 side plan against Primite Traps (map §8, "against stun, floodgate or control decks"). The user Special
 * Summons little (Lordly Lode once per turn, one Xyz) and searches once per turn, so the Mulcharmys and Droll come out;
 * backrow answers come in (Harpie's Feather Duster, Evenly Matched), plus Ra Sphere Mode (its Tributes get past
 * Bagooska and Eldlich's protection) and Ghost Ogre (Lordly Lode's Summon effect, Castel). Going first the Counter Traps
 * come in against Torrential Tribute, Dark Ruler No More and Primite Drillbeam. Against the other meta decks the list
 * stays as is.
 */
export function sidePlan(vsDeck: string, opts: { goingFirst?: boolean } = {}): SidePlan {
  const base = metaDeck('M1').deck;
  if (!vsPrimite(vsDeck)) return { in: {}, out: {}, deck: base, notes: ['No change: the main deck is built for the combo mirror field.'] };
  const out = { 'mulcharmy-fuwalos': 3, 'mulcharmy-purulia': 2, 'droll-and-lock-bird': 2 };
  const inn: Record<string, number> = opts.goingFirst
    ? { 'solemn-judgment': 1, 'solemn-accusation': 3, 'ghost-ogre-and-snow-rabbit': 2, 'harpies-feather-duster': 1 }
    : { 'harpies-feather-duster': 1, 'evenly-matched': 1, 'ghost-ogre-and-snow-rabbit': 2, 'the-winged-dragon-of-ra-sphere-mode': 2, 'triple-tactics-talent': 1 };
  return {
    in: inn, out, deck: apply(base, out, inn, `${base.name} (sided vs Primite Traps, ${opts.goingFirst ? 'going first' : 'going second'})`),
    notes: [
      'Out: Mulcharmy Fuwalos ×3, Purulia ×2 (Primite Traps Special Summons 1–2 times a turn and keeps Set cards, so "control no cards" rarely holds), Droll & Lock Bird ×2 (Lordly Lode searches once per turn).',
      opts.goingFirst ? 'In (going first): Solemn Judgment, Solemn Accusation ×3 (negate Torrential Tribute, Dark Ruler No More, Primite Drillbeam, Mask of Restrict), Ghost Ogre ×2 (Lordly Lode\'s Summon effect, Castel), Harpie\'s Feather Duster.'
        : 'In (going second): Harpie\'s Feather Duster (every Set Trap), Evenly Matched, Ghost Ogre ×2, The Winged Dragon of Ra - Sphere Mode ×2 (Tributing gets past Bagooska and Eldlich\'s protection; not under Mask of Restrict), Triple Tactics Talent.',
      'Ash Blossom stays: Primite Lordly Lode searches and Special Summons from the Deck.',
    ],
  };
}
