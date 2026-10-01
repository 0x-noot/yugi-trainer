/**
 * M3 Elfnote — the lines this AI plays (for the Matchup Lab) and its side-deck plan for games 2–3.
 * Source: /Users/noot/ygo-meta-breaker/work/meta/M3_map.md (verifier corrections applied) + the rules correction below.
 */
import { metaDeck, type DeckList } from '../../cards/decks';

export interface ElfnoteLine {
  id: string;
  name: string;
  /** Cards the line needs in the opening hand (besides non-engine cards). */
  needs: string[];
  /** Ordered steps as the AI plays them; each is tagged with the choke-point interactions Odion has. */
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
      { text: 'Lucina Special Summons itself to the center (own procedure).', answers: ['Solemn Warning (Summon)'] },
      { text: 'Lucina searches Elfnote Regina.', answers: ['Dominus Purge', 'Ash Blossom', 'Infinite Impermanence', 'Songs of the Dominators'] },
      { text: 'Regina (hand, Quick Effect) sends Lucina as the cost and Special Summons itself to the center.', answers: ['Solemn Warning', 'Dominus Impulse'] },
      { text: 'Regina (Summoned to the center) Special Summons Elfnote Tinia from the Deck.', answers: ['Dominus Impulse', 'Solemn Warning', 'Ash Blossom', 'Imperm', 'Songs'] },
      { text: 'Tinia places Elfnotes: Welcome Home face-up (not an activation).', answers: ['Imperm', 'Songs'] },
      { text: 'Welcome Home sends a dead Mulcharmy and Special Summons Elfnote Power Patron (EPP) in Defense.', answers: ['Dominus Impulse', 'Ash Blossom'] },
      { text: 'EPP: the center Regina becomes Level 9, then Synchro Summon Elfnote June Pride into the center.', answers: ['Imperm/Songs on EPP', 'Solemn Warning on the June Pride Summon (EPP was Chain Link 1)'] },
      { text: 'EPP (GY) searches Elfnote Fortuna; Regina (GY) returns to the hand.', answers: ['Dominus Purge', 'Ash Blossom', 'Ghost Belle'] },
      { text: 'June Pride returns itself: Fortuna (hand) to the center, EPP #2 (Deck), Lucina (GY).', answers: ['Dominus Impulse', 'Ash', 'Ghost Belle', 'Imperm', 'Songs', 'Solemn Warning (it is not destroyed: Welcome Home)'] },
      { text: 'Fortuna places Elfnotes: Rhapsodia of Madness.', answers: ['Imperm', 'Songs'] },
      { text: 'Synchro Summon Elfnote Seraphim Strelitzia (EPP #2 + Tinia).', answers: ['Solemn Warning'] },
      { text: 'Strelitzia revives EPP #1 from the GY.', answers: ['Dominus Impulse', 'Ghost Belle', 'Songs'] },
      { text: 'Synchro Summon Crystal Wing Synchro Dragon (EPP #1 + Strelitzia).', answers: ['Solemn Warning'] },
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
      { text: 'Regina (hand) sends the other Elfnote card as the cost and Special Summons itself to the center.', answers: ['Solemn Warning', 'Dominus Impulse'] },
      { text: 'Regina Special Summons Tinia from the Deck.', answers: ['Dominus Impulse', 'Solemn Warning', 'Ash', 'Imperm', 'Songs'] },
      { text: 'Tinia places Welcome Home; Welcome Home (cost: a non-FIRE monster) summons EPP.', answers: ['Imperm', 'Songs', 'Dominus Impulse', 'Ash'] },
      { text: 'EPP: Regina Level 9 → Synchro Summon June Pride into the center.', answers: ['Imperm/Songs on EPP', 'Solemn Warning on the Summon'] },
      { text: 'EPP searches Lucina; Regina returns to the hand.', answers: ['Dominus Purge', 'Ash', 'Ghost Belle'] },
      { text: 'June Pride: Lucina (hand) to the center, Fortuna (Deck), EPP (GY).', answers: ['Dominus Impulse', 'Songs', 'Imperm', 'Ash', 'Ghost Belle'] },
      { text: 'Lucina searches EPP #2; Fortuna places Rhapsodia.', answers: ['Dominus Purge', 'Ash', 'Songs'] },
      { text: 'Synchro Strelitzia (EPP + Tinia) → revive EPP → Synchro Crystal Wing.', answers: ['Solemn Warning', 'Songs'] },
    ],
    endBoard: { monsters: ['Elfnote Lucina (center)', 'Elfnote Fortuna', 'Crystal Wing Synchro Dragon'], spellTraps: ['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness'], hand: 'Elfnote Regina + EPP #2 + 2 cards' },
    branches: ['As Line 1.'],
  },
  {
    id: 'M3-3', name: 'Line 3: Medius the Pure (or Terminus / Vidolium → Medius)', needs: ['medius-the-pure'],
    steps: [
      { text: '(Optional) Vidolium in the Pendulum Zone destroys itself → face-up in the Extra Deck → adds Terminus → Terminus sends a Power Patron and adds Medius.', answers: ['Verdict of Anubis (Terminus)', 'Dominus Purge', 'Ash'] },
      { text: 'Normal Summon Medius; it Special Summons EPP from the Deck.', answers: ['Dominus Impulse', 'Dominus Purge', 'Solemn Warning', 'Ash', 'Imperm', 'Songs'] },
      { text: 'Synchro Summon T.G. Hyper Librarian (EPP + Medius); EPP (GY) searches Lucina.', answers: ['Solemn Warning', 'Dominus Purge', 'Ash'] },
      { text: 'Lucina → Regina → Tinia → Welcome Home → EPP #2 (as Line 1, Librarian draws on every Synchro).', answers: ['as Line 1'] },
      { text: 'EPP #2 → June Pride; Medius revives itself; June Pride summons 3 Elfnotes (Fortuna to the center).', answers: ['Songs', 'Dominus Impulse', 'Ghost Belle', 'Imperm'] },
      { text: 'Fortuna places Rhapsodia; Strelitzia → revive EPP → Crystal Wing; Fortuna (LIGHT) + Medius (DARK) → Chaos Angel into the center.', answers: ['Solemn Warning', 'Songs'] },
    ],
    endBoard: { monsters: ['Chaos Angel (center)', 'Crystal Wing Synchro Dragon', 'T.G. Hyper Librarian'], spellTraps: ['Elfnotes: Welcome Home', 'Elfnotes: Rhapsodia of Madness'], hand: '5–6 cards (Librarian draws)' },
    branches: ['Medius\'s trigger negated: Medius stays; Lucina/Regina in hand start Line 1 instead.'],
  },
  {
    id: 'M3-G2', name: 'Going second: Junora + breakers', needs: ['medius-the-pure'],
    steps: [
      { text: 'Hand traps on your turn: Mulcharmy (Purulia first), Ash on your searches, Crystal Wing/Harmonia on monster effects, Droll after your first search.', answers: [] },
      { text: 'Harpie\'s Feather Duster / Pot of Sloth / Illusion Gate / Santa Claws (after siding) before committing monsters.', answers: ['Verdict of Anubis', 'Solemn Judgment'] },
      { text: 'Normal Summon Medius → Special Summon Junoldo from the Deck → Junoldo banishes their top 3, destroys itself → Junora (treated as a Synchro Summon) negates all your face-up cards.', answers: ['Dominus Impulse', 'Solemn Warning', 'Ash', 'Songs', 'Imperm'] },
      { text: 'Then Lines 1–3 with breaker Synchros: Wind Pegasus (Set cards), Arcanite Magician (2 destroys), Black Rose Dragon (wipe), Chaos Angel (banish).', answers: ['Solemn Warning (Summon)', 'Songs'] },
      { text: 'Attack with 2500–3500 ATK monsters (June Pride in the center: only center monsters can attack).', answers: [] },
    ],
    endBoard: { monsters: ['Junora / Crystal Wing / Chaos Angel'], spellTraps: ['Welcome Home'], hand: 'hand traps' },
    branches: ['Without Medius/Junoldo it plays Lines 1–3 and picks breakers (Wind Pegasus, Arcanite) over Strelitzia when you have Set cards.'],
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
 * Games 2–3 side plan (map §8). Against Odion (a Trap/stun deck) the Mulcharmys and most GY hand traps are dead, so they
 * come out for Spells that break a backrow and cards that answer protected monsters.
 */
export function sidePlan(vsDeck: string, opts: { goingFirst?: boolean } = {}): SidePlan {
  const control = /odion|primite|apophis|stun|control|trap/i.test(vsDeck) || vsDeck === 'default';
  if (control) {
    return applySide(
      [
        { card: 'harpies-feather-duster', count: 1, why: 'Breaks the Set Traps (Dominus, Solemn, Apophis) — mind Verdict of Anubis.' },
        { card: 'pot-of-sloth', count: 3, why: 'Draws 1 per card Odion controls: a Set-heavy board feeds it.' },
        { card: 'santa-claws', count: 2, why: 'Tributes a protected monster (The Man with the Mark, Divine Serpent, Inspector Boarder).' },
        { card: 'illusion-gate', count: 1, why: 'Destroys every monster and steals one from their GY.' },
        { card: 'triple-tactics-talent', count: opts.goingFirst ? 0 : 1, why: 'Live when they activate a monster effect during your Main Phase.' },
      ],
      [
        { card: 'mulcharmy-fuwalos', count: 3, why: 'Odion barely Special Summons from the Deck/Extra Deck.' },
        { card: 'mulcharmy-purulia', count: 2, why: 'Dead once you control a card; weak draw engine vs a Trap deck.' },
        { card: 'ghost-belle-and-haunted-mansion', count: opts.goingFirst ? 3 : 2, why: 'Odion has few GY effects.' },
      ],
      'Vs Odion: side OUT the Mulcharmys and Ghost Belle, side IN backrow/protection breakers. Keep Ash (Man with the Mark, Treasures, Lordly Lode) and Ghost Ogre (Treasures of the Kings, Divine Serpent).',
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
