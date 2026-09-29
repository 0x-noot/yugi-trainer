/**
 * M3 Elfnote — the lines this AI plays (for the Matchup Lab) and its side-deck plan for games 2–3.
 * Source: /Users/noot/ygo-meta-breaker/work/meta/M3_map.md (verifier corrections applied) + the rules correction below.
 */
import { metaDeck, type DeckList } from '../../cards/decks';
import { vsPrimite } from '../primite';

export interface ElfnoteLine {
  id: string;
  name: string;
  /** Cards the line needs in the opening hand (besides non-engine cards). */
  needs: string[];
  /** Ordered steps as the AI plays them; each is tagged with the Primite Traps answers at that choke point. */
  steps: { text: string; answers: string[] }[];
  endBoard: { monsters: string[]; spellTraps: string[]; hand: string };
  /** What the AI does when the step is stopped (branching). */
  branches: string[];
  note?: string;
}

export const LINES: ElfnoteLine[] = [
  {
    id: 'M3-1', name: 'Line 1: Elfnote Lucina (Normal Summon unused)', needs: ['elfnote-lucina'],
    steps: [
      { text: 'Lucina Special Summons itself to the center (own procedure).', answers: ['Bottomless Trap Hole / Torrential Tribute right after the Summon (Welcome Home is not up yet)'] },
      { text: 'Lucina searches Elfnote Regina.', answers: ['Ash Blossom', 'Infinite Impermanence'] },
      { text: 'Regina (hand, Quick Effect) sends Lucina as the cost and Special Summons itself to the center.', answers: ['Torrential Tribute / Bottomless Trap Hole once she is Summoned'] },
      { text: 'Regina (Summoned to the center) Special Summons Elfnote Tinia from the Deck.', answers: ['Ash Blossom', 'Infinite Impermanence', 'Effect Veiler (side)'] },
      { text: 'Tinia places Elfnotes: Welcome Home face-up (not an activation).', answers: ['Infinite Impermanence on Tinia'] },
      { text: 'Welcome Home sends a dead Mulcharmy and Special Summons Elfnote Power Patron (EPP) in Defense.', answers: ['Ash Blossom'] },
      { text: 'EPP: the center Regina becomes Level 9, then Synchro Summon Elfnote June Pride into the center.', answers: ['Infinite Impermanence on EPP', 'Torrential Tribute after the June Pride Summon (the center is protected from destruction by Welcome Home; the others are not)'] },
      { text: 'EPP (GY) searches Elfnote Fortuna; Regina (GY) returns to the hand.', answers: ['Ash Blossom', 'Called by the Grave / D.D. Crow (side) on the GY monster'] },
      { text: 'June Pride returns itself: Fortuna (hand) to the center, EPP #2 (Deck), Lucina (GY).', answers: ['Ash Blossom', 'Infinite Impermanence', 'Primite Drillbeam (negates and banishes it: Welcome Home only stops destruction)'] },
      { text: 'Fortuna places Elfnotes: Rhapsodia of Madness.', answers: ['Infinite Impermanence on Fortuna'] },
      { text: 'Synchro Summon Elfnote Seraphim Strelitzia (EPP #2 + Tinia).', answers: ['Bottomless Trap Hole after the Summon'] },
      { text: 'Strelitzia revives EPP #1 from the GY.', answers: ['Infinite Impermanence on Strelitzia', 'Called by the Grave on EPP'] },
      { text: 'Synchro Summon Crystal Wing Synchro Dragon (EPP #1 + Strelitzia).', answers: ['Bottomless Trap Hole right after the Summon (before it can negate anything)'] },
    ],
    endBoard: { monsters: ['Elfnote Fortuna (center)', 'Elfnote Lucina', 'Crystal Wing Synchro Dragon'], spellTraps: ['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness'], hand: 'Elfnote Regina + 3 hand traps' },
    branches: [
      'Lucina\'s search negated: another starter in hand takes over (Medius, Welcome Home + a monster, a second Elfnote for Regina\'s cost).',
      'Regina\'s Deck summon negated: with EPP in hand it is Normal Summoned (EPP → June Pride); otherwise Regina stays alone in the center.',
      'EPP\'s effect negated: EPP can still be Synchro Material by procedure (EPP + Regina → Strelitzia).',
      'June Pride negated: it stays as a 3100 center body (attack lock for both players).',
    ],
  },
  {
    id: 'M3-2', name: 'Line 2: Elfnote Regina + a second Elfnote card', needs: ['elfnote-regina', 'elfnote-regina'],
    note: 'Rules correction to the map: Regina is Level 6, so she cannot be Normal Summoned without a Tribute on an empty field. The "Regina alone" line needs a second Elfnote card (another Regina, Welcome Home, Fortuna…) as the cost of her hand Quick Effect.',
    steps: [
      { text: 'Regina (hand) sends the other Elfnote card as the cost and Special Summons itself to the center.', answers: ['Torrential Tribute / Bottomless Trap Hole once she is Summoned'] },
      { text: 'Regina Special Summons Tinia from the Deck.', answers: ['Ash Blossom', 'Infinite Impermanence'] },
      { text: 'Tinia places Welcome Home; Welcome Home (cost: a non-FIRE monster) summons EPP.', answers: ['Infinite Impermanence on Tinia', 'Ash Blossom'] },
      { text: 'EPP: Regina Level 9 → Synchro Summon June Pride into the center.', answers: ['Infinite Impermanence on EPP'] },
      { text: 'EPP searches Lucina; Regina returns to the hand.', answers: ['Ash Blossom'] },
      { text: 'June Pride: Lucina (hand) to the center, Fortuna (Deck), EPP (GY).', answers: ['Ash Blossom', 'Infinite Impermanence', 'Primite Drillbeam'] },
      { text: 'Lucina searches EPP #2; Fortuna places Rhapsodia.', answers: ['Ash Blossom', 'Droll & Lock Bird (after the earlier adds)'] },
      { text: 'Synchro Strelitzia (EPP + Tinia) → revive EPP → Synchro Crystal Wing.', answers: ['Bottomless Trap Hole on Crystal Wing', 'Infinite Impermanence on Strelitzia'] },
    ],
    endBoard: { monsters: ['Elfnote Lucina (center)', 'Elfnote Fortuna', 'Crystal Wing Synchro Dragon'], spellTraps: ['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness'], hand: 'Elfnote Regina + EPP #2 + 2 cards' },
    branches: ['As Line 1.'],
  },
  {
    id: 'M3-3', name: 'Line 3: Medius the Pure (or Terminus / Vidolium → Medius)', needs: ['medius-the-pure'],
    steps: [
      { text: '(Optional) Vidolium in the Pendulum Zone destroys itself → face-up in the Extra Deck → adds Terminus → Terminus sends a Power Patron and adds Medius.', answers: ['Ash Blossom', 'Mystical Space Typhoon (side) on the Pendulum Scale'] },
      { text: 'Normal Summon Medius; it Special Summons EPP from the Deck.', answers: ['Ash Blossom', 'Infinite Impermanence', 'Torrential Tribute / Bottomless Trap Hole after the Normal Summon', 'Primite Roar\'s GY effect (a Normal Summon)'] },
      { text: 'Synchro Summon T.G. Hyper Librarian (EPP + Medius); EPP (GY) searches Lucina.', answers: ['Bottomless Trap Hole on Librarian', 'Ash Blossom'] },
      { text: 'Lucina → Regina → Tinia → Welcome Home → EPP #2 (as Line 1, Librarian draws on every Synchro).', answers: ['as Line 1'] },
      { text: 'EPP #2 → June Pride; Medius revives itself; June Pride summons 3 Elfnotes (Fortuna to the center).', answers: ['Ash Blossom', 'Infinite Impermanence', 'Called by the Grave on Medius'] },
      { text: 'Fortuna places Rhapsodia; Strelitzia → revive EPP → Crystal Wing; Fortuna (LIGHT) + Medius (DARK) → Chaos Angel into the center.', answers: ['Bottomless Trap Hole on Crystal Wing or Chaos Angel'] },
    ],
    endBoard: { monsters: ['Chaos Angel (center)', 'Crystal Wing Synchro Dragon', 'T.G. Hyper Librarian'], spellTraps: ['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness'], hand: '5–6 cards (Librarian draws)' },
    branches: ['Medius\'s trigger negated: Medius stays; Lucina/Regina in hand start Line 1 instead.'],
  },
  {
    id: 'M3-G2', name: 'Going second: Junora + breakers', needs: ['medius-the-pure'],
    steps: [
      { text: 'Hand traps on your turn: Mulcharmy (Purulia first), Ash on Lordly Lode, Crystal Wing / Veiler on Castel and Eldlich, Droll after your first search.', answers: [] },
      { text: 'Harpie\'s Feather Duster / Pot of Sloth / Illusion Gate / Santa Claws (after siding) before committing monsters; a Defense-Position Bagooska is the first target.', answers: ['chain your Set Traps to Harpie\'s Feather Duster (Storming Mirror Force waits for an attack)'] },
      { text: 'Normal Summon Medius → Special Summon Junoldo from the Deck → Junoldo banishes their top 3, destroys itself → Junora (treated as a Synchro Summon) negates all your face-up cards.', answers: ['Ash Blossom on Junoldo\'s Deck summon', 'Infinite Impermanence', 'Roar\'s GY effect on Medius'] },
      { text: 'Then Lines 1–3 with breaker Synchros: Wind Pegasus (Set cards), Arcanite Magician (2 destroys), Black Rose Dragon (wipe), Chaos Angel (banish).', answers: ['Bottomless Trap Hole / Torrential Tribute after the Summons'] },
      { text: 'Attack with 2500–3500 ATK monsters (June Pride in the center: only center monsters can attack); the smallest first into Set cards, never into a lethal Magic Cylinder.', answers: ['Storming Mirror Force', 'Magic Cylinder'] },
    ],
    endBoard: { monsters: ['Junora / Crystal Wing / Chaos Angel'], spellTraps: ['Welcome Home'], hand: 'hand traps' },
    branches: ['Without Medius/Junoldo it plays Lines 1–3 and picks breakers (Wind Pegasus, Arcanite) over Strelitzia when you have Set cards.', 'Under the Bagooska lock its monsters\' effects are negated: it removes Bagooska (Lucina / Fortuna switch on your turn, Chaos Angel, Black Rose) before feeding effects into it.'],
  },
];

export interface SidePlan { in: { card: string; count: number; why: string }[]; out: { card: string; count: number; why: string }[]; deck: DeckList; notes: string }

/** Apply a side plan to the M3 list (counts are clamped to what the main/side actually hold). */
function applySide(inc: SidePlan['in'], out: SidePlan['out'], notes: string): SidePlan {
  const base = metaDeck('M3').deck;
  const main = { ...base.main }; const side = { ...base.side };
  const realIn: SidePlan['in'] = []; const realOut: SidePlan['out'] = [];
  let budget = 0;
  for (const o of out) { const n = Math.min(o.count, main[o.card] ?? 0); if (!n) continue; main[o.card] -= n; if (!main[o.card]) delete main[o.card]; side[o.card] = (side[o.card] ?? 0) + n; budget += n; realOut.push({ ...o, count: n }); }
  for (const i of inc) { const n = Math.min(i.count, base.side[i.card] ?? 0, budget); if (!n) continue; main[i.card] = (main[i.card] ?? 0) + n; side[i.card] -= n; if (!side[i.card]) delete side[i.card]; budget -= n; realIn.push({ ...i, count: n }); }
  return { in: realIn, out: realOut, deck: { name: 'Elfnote (sided)', main, extra: { ...base.extra }, side }, notes };
}

/**
 * Games 2–3 side plan (map §8, "vs stun / floodgate / control"). Against Primite Traps (Set Traps, one search and 1–2
 * Special Summons per turn, few GY effects) the Mulcharmys and most of Ghost Belle are dead, so they come out for Spells
 * that break a backrow and cards that answer protected monsters (Santa Claws Tributes Eldlich or Bagooska). Against the
 * other meta decks: Solemns and Droll in going first.
 */
export function sidePlan(vsDeck: string, opts: { goingFirst?: boolean } = {}): SidePlan {
  if (vsPrimite(vsDeck)) {
    return applySide(
      [
        { card: 'harpies-feather-duster', count: 1, why: 'Breaks the Set Traps (Torrential Tribute, Bottomless Trap Hole, Storming Mirror Force, Magic Cylinder).' },
        { card: 'pot-of-sloth', count: 3, why: 'Draws 1 per card Primite Traps controls: a Set-heavy board feeds it.' },
        { card: 'santa-claws', count: 2, why: 'Tributes a protected monster (Eldlich after its GY return, a Bagooska lock); not under Mask of Restrict.' },
        { card: 'illusion-gate', count: 1, why: 'Destroys every monster and steals one from their GY.' },
        { card: 'triple-tactics-talent', count: opts.goingFirst ? 0 : 1, why: 'Live when they activate a monster effect during your Main Phase (Castel, Eldlich).' },
      ],
      [
        { card: 'mulcharmy-fuwalos', count: 3, why: 'Primite Traps Special Summons 1–2 times a turn.' },
        { card: 'mulcharmy-purulia', count: 2, why: 'Dead once they keep Set cards; a weak draw engine against a Trap deck.' },
        { card: 'ghost-belle-and-haunted-mansion', count: opts.goingFirst ? 3 : 2, why: 'Few GY effects (Eldlich\'s return, Paleozoic Olenoides).' },
      ],
      'Vs Primite Traps: side OUT the Mulcharmys and Ghost Belle, side IN backrow/protection breakers. Keep Ash (Lordly Lode) and Crystal Wing / Veiler for Castel and Eldlich.',
    );
  }
  return applySide(
    [
      { card: 'solemn-warning', count: 3, why: 'Going first vs combo: negate their key Summons.' },
      { card: 'solemn-judgment', count: 1, why: 'Summon or Spell/Trap negation.' },
      { card: 'droll-and-lock-bird', count: 2, why: 'Search-heavy opponents.' },
    ],
    [
      { card: 'mulcharmy-fuwalos', count: opts.goingFirst ? 3 : 0, why: 'Going first they are dead.' },
      { card: 'mulcharmy-purulia', count: opts.goingFirst ? 2 : 0, why: 'Going first they are dead.' },
      { card: 'ghost-belle-and-haunted-mansion', count: 1, why: 'Least flexible hand trap.' },
    ],
    'Vs combo: Solemns and Droll in, Mulcharmys out when going first.',
  );
}
