/**
 * Opening-hand classifier for Primite Traps (Hand Lab): for each card, PLAY it, SET it, or HOLD it in hand — going
 * first (your turn 1) or going second (their turn 1, then your turn 2). Rules come from the player guide and the Deck
 * Academy: Lode's once-per-turn search and Summon, Quick-Play Spells from the hand only on your turn, Traps from the
 * hand only when a card says so (Infinite Impermanence with an empty field), Mulcharmys only with an empty field,
 * five Spell & Trap Zones (Lode takes one).
 */
export type HandAction = 'play' | 'set' | 'hold';
export interface CardAdvice { cardId: string; action: HandAction; why: string }
export interface HandPlan { goingFirst: boolean; advice: CardAdvice[]; plan: string; verdict: 'strong' | 'playable' | 'bricky'; starters: string[] }

const LEVEL4 = new Set(['gemini-elf', 'gil-garth', 'la-jinn-the-mystical-genie-of-the-lamp', 'opticlops']);
const LEVEL7 = new Set(['odd-eyes-arc-pendulum-dragon', 'dark-magician']);
const TRAPS = new Set(['infinite-impermanence', 'paleozoic-olenoides', 'torrential-tribute', 'bottomless-trap-hole', 'ring-of-destruction', 'storming-mirror-force', 'magic-cylinder', 'call-of-the-haunted', 'mask-of-restrict', 'the-black-goat-laughs', 'skull-invitation']);
const HAND_TRAPS = new Set(['ash-blossom-and-joyous-spring', 'droll-and-lock-bird', 'nibiru-the-primal-being', 'effect-veiler', 'dd-crow', 'mulcharmy-fuwalos', 'mulcharmy-purulia', 'mulcharmy-meowls']);
const BREAKERS = new Set(['primite-drillbeam', 'dark-ruler-no-more', 'book-of-moon', 'eldlich-the-golden-lord', 'dark-hole']);
const STARTERS = new Set(['primite-lordly-lode']);
/** When there are more Spells/Traps to Set than free zones, these stay in hand first (still useful later / from the hand on your turn). */
const HOLD_PRIORITY = ['call-of-the-haunted', 'book-of-moon', 'called-by-the-grave', 'primite-roar', 'ring-of-destruction', 'skull-invitation', 'the-black-goat-laughs'];
const NAMES: Record<string, string> = { 'gemini-elf': 'Gemini Elf', 'gil-garth': 'Gil Garth', 'la-jinn-the-mystical-genie-of-the-lamp': 'La Jinn', opticlops: 'Opticlops' };

export function classifyHand(ids: string[], goingFirst: boolean): HandPlan {
  return goingFirst ? first(ids) : second(ids);
}

function first(ids: string[]): HandPlan {
  const has = (id: string) => ids.includes(id);
  const lode = has('primite-lordly-lode');
  const advice: CardAdvice[] = [];
  let lodeSeen = 0;
  let nsTaken = false;
  let revealKept = false;
  const willSetDrill = has('primite-drillbeam');
  for (const id of ids) {
    let a: CardAdvice;
    if (LEVEL4.has(id)) {
      if (!nsTaken) {
        nsTaken = true;
        a = { cardId: id, action: 'play', why: lode ? 'Normal Summon it after Lode\'s Summon: with the Level 4 Lode brings from the Deck it makes Number 41: Bagooska in Defense Position.' : 'Normal Summon it: a body on the field, and a face-up Normal Monster lets Drillbeam skip its reveal.' };
      } else if (willSetDrill && !revealKept) {
        revealKept = true;
        a = { cardId: id, action: 'hold', why: 'Keep it: it is the Normal Monster your Set Drillbeam reveals on their turn.' };
      } else a = { cardId: id, action: 'hold', why: 'Your Normal Summon is used. Keep it for next turn (or as a Drillbeam reveal).' };
      advice.push(a);
      continue;
    }
    if (LEVEL7.has(id)) {
      advice.push({ cardId: id, action: 'hold', why: 'Level 7: it needs 2 Tributes to Normal Summon. Keep it for a Rank 7 later, or as a Drillbeam reveal.' });
      continue;
    }
    switch (id) {
      case 'primite-lordly-lode':
        lodeSeen++;
        a = lodeSeen === 1
          ? { cardId: id, action: 'play', why: 'Your engine, first: add Drillbeam (or Roar), then declare a Level 4 Normal Monster and Summon it from the Deck. Its restriction costs nothing going first: Bagooska\'s lock is continuous.' }
          : { cardId: id, action: 'hold', why: 'Lode\'s search and Summon are once per turn: a second copy does little now. Keep it for next turn (or as Eldlich\'s cost).' };
        break;
      case 'pot-of-prosperity': a = { cardId: id, action: 'play', why: 'Play it first to dig for Lode or a Trap. Halved damage does not matter on turn 1.' }; break;
      case 'primite-drillbeam': a = { cardId: id, action: 'set', why: 'Set it: from their turn on it answers their boss. Keep a Normal Monster in hand to reveal (or a face-up one on your field).' }; break;
      case 'primite-roar': a = { cardId: id, action: 'set', why: 'Set it: on their turn it protects your Normal Monsters in battle, or, if your field is empty, Summons a Normal Monster from the Deck in Defense.' }; break;
      case 'book-of-moon': a = { cardId: id, action: 'set', why: 'Set it: a Quick-Play from the hand only works on your turn.' }; break;
      case 'called-by-the-grave': a = { cardId: id, action: 'set', why: 'Set it to answer their GY effect or hand trap on their turn.' }; break;
      case 'dark-ruler-no-more': a = { cardId: id, action: 'hold', why: 'A going-second card: keep it for your next turn.' }; break;
      case 'triple-tactics-talent': a = { cardId: id, action: 'hold', why: 'It needs them to activate a monster effect during your Main Phase. Otherwise it is Eldlich\'s cost later.' }; break;
      case 'eldlich-the-golden-lord': a = { cardId: id, action: 'hold', why: 'Removal for your next turn: it needs a Spell/Trap in hand to send with it.' }; break;
      case 'infinite-impermanence': a = { cardId: id, action: 'set', why: 'Set it: from the hand it needs you to control no cards, and you will. Set, it also negates Spell/Trap effects in its column.' }; break;
      case 'swords-of-revealing-light': a = { cardId: id, action: 'play', why: 'Activate it: their monsters cannot declare attacks for three of their turns.' }; break;
      case 'mystical-space-typhoon': a = { cardId: id, action: 'set', why: 'Set it for their Continuous or Field Spell/Trap.' }; break;
      case 'galaxy-cyclone': case 'dark-hole': case 'crossout-designator': a = { cardId: id, action: 'hold', why: 'Useful on your turn: keep it.' }; break;
      case 'mulcharmy-fuwalos': case 'mulcharmy-purulia': case 'mulcharmy-meowls': a = { cardId: id, action: 'hold', why: 'Dead going first: on their turn you will control cards. (Side it out when you go first.)' }; break;
      default:
        a = TRAPS.has(id) ? { cardId: id, action: 'set', why: 'A Trap: Set it now so it is live on their turn.' } : HAND_TRAPS.has(id) ? { cardId: id, action: 'hold', why: 'A hand trap: use it on their turn.' } : { cardId: id, action: 'hold', why: 'Nothing to do with it on turn 1.' };
    }
    advice.push(a);
  }
  // Five Spell & Trap Zones; Lode (and Swords) stay on the field; the card Lode adds is usually Set too.
  const persistent = advice.filter((a) => a.action === 'play' && (a.cardId === 'primite-lordly-lode' || a.cardId === 'swords-of-revealing-light')).length;
  const searched = lode && !willSetDrill ? 1 : 0;
  let over = advice.filter((a) => a.action === 'set').length + persistent + searched - 5;
  for (const id of HOLD_PRIORITY) {
    if (over <= 0) break;
    const a = advice.find((x) => x.cardId === id && x.action === 'set');
    if (a) { a.action = 'hold'; a.why = 'No Spell & Trap Zone left: keep it in hand for a later turn.'; over--; }
  }
  const l4 = ids.filter((i) => LEVEL4.has(i));
  const deckTarget = ['gil-garth', 'gemini-elf', 'la-jinn-the-mystical-genie-of-the-lamp', 'opticlops'].find((x) => !l4.includes(x)) ?? 'gil-garth';
  const plan = lode && l4.length
    ? `${has('pot-of-prosperity') ? 'Pot of Prosperity first. ' : ''}Primite Lordly Lode (add ${willSetDrill ? 'Roar' : 'Drillbeam'}) → Lode: declare ${NAMES[deckTarget]} → Normal Summon ${NAMES[l4[0]]} → Bagooska in Defense Position → Set your Traps${advice.some((a) => a.action === 'hold' && HAND_TRAPS.has(a.cardId)) ? '; hold your hand traps' : ''}.`
    : lode ? 'Primite Lordly Lode (add Drillbeam) → Lode Summons Odd-Eyes Arc Pendulum Dragon as a 2000 DEF wall → Set your Traps and pass.'
      : l4.length ? `Normal Summon ${NAMES[l4[0]]} → Set your Traps and pass. No Lode: no Bagooska this turn.`
        : 'No starter: Set your Traps, keep your hand traps, pass. This deck can win on their turn.';
  const inter = ids.filter((i) => TRAPS.has(i) || HAND_TRAPS.has(i) || i === 'primite-drillbeam' || i === 'book-of-moon').length;
  const starters = ids.filter((i) => STARTERS.has(i));
  const verdict = starters.length && l4.length && inter >= 2 ? 'strong' : starters.length || inter >= 3 ? 'playable' : 'bricky';
  return { goingFirst: true, advice, plan, verdict, starters };
}

function second(ids: string[]): HandPlan {
  let lodeSeen = 0;
  let nsTaken = false;
  const advice: CardAdvice[] = ids.map((id): CardAdvice => {
    if (LEVEL4.has(id)) {
      if (!nsTaken) { nsTaken = true; return { cardId: id, action: 'play', why: 'Your turn 2: your Normal Summon, in Attack Position, attacks this turn (and makes Drillbeam free).' }; }
      return { cardId: id, action: 'hold', why: 'One Normal Summon per turn: keep it (a Drillbeam reveal, or next turn).' };
    }
    if (LEVEL7.has(id)) return { cardId: id, action: 'hold', why: 'Lode can Summon it from your hand, but the Arc Pendulums in your Deck are the usual targets. Keep it as a Drillbeam reveal.' };
    switch (id) {
      case 'ash-blossom-and-joyous-spring': return { cardId: id, action: 'hold', why: 'Their turn 1: negate their first search or Deck summon.' };
      case 'droll-and-lock-bird': return { cardId: id, action: 'hold', why: 'Their turn 1: after their first add from the Deck, stop every later one.' };
      case 'nibiru-the-primal-being': return { cardId: id, action: 'hold', why: 'Their turn 1: after their 5th Summon, reset their field.' };
      case 'infinite-impermanence': return { cardId: id, action: 'hold', why: 'From the hand while you control no cards: negate their key face-up monster on their turn 1.' };
      case 'effect-veiler': return { cardId: id, action: 'hold', why: 'Their Main Phase: negate an Effect Monster they control.' };
      case 'mulcharmy-fuwalos': case 'mulcharmy-purulia': case 'mulcharmy-meowls': return { cardId: id, action: 'hold', why: 'Their turn 1, while you control no cards: draw as they Summon.' };
      case 'dd-crow': return { cardId: id, action: 'hold', why: 'Banish the GY card their line needs, before its effect.' };
      case 'dark-ruler-no-more': return { cardId: id, action: 'play', why: 'Your turn 2, before your plays: negate their whole board. They take no damage this turn after it resolves.' };
      case 'primite-drillbeam': return { cardId: id, action: 'play', why: 'Your turn 2: negate and banish their best face-up card (it targets, so "unaffected unless targeted" bosses are fair game).' };
      case 'book-of-moon': return { cardId: id, action: 'play', why: 'Your turn 2: flip a blocker face-down.' };
      case 'eldlich-the-golden-lord': return { cardId: id, action: 'play', why: 'Your turn 2: send their boss to the GY, then bring Eldlich back as a 3500.' };
      case 'primite-lordly-lode':
        lodeSeen++;
        return lodeSeen === 1 ? { cardId: id, action: 'play', why: 'Your turn 2: add Roar and activate Roar while your field is still empty (it Summons an Arc Pendulum), then use Lode\'s Summon for a second one: a Rank 7 in Attack Position attacks.' } : { cardId: id, action: 'hold', why: 'Once per turn: keep the second copy (or use it as Eldlich\'s cost).' };
      case 'primite-roar': return { cardId: id, action: 'play', why: 'Your turn 2 while your field is still empty (before Lode\'s Summon): pay 2000 and Summon an Arc Pendulum from the Deck in Defense Position.' };
      case 'pot-of-prosperity': return { cardId: id, action: 'play', why: 'Your turn 2: dig for a breaker. Your opponent takes half damage that turn.' };
      case 'triple-tactics-talent': return { cardId: id, action: 'play', why: 'Your turn 2, after they use a hand trap on you: draw 2.' };
      case 'called-by-the-grave': return { cardId: id, action: 'hold', why: 'Your turn 2: chain it to their hand trap (Quick-Play from the hand only on your turn).' };
      case 'dark-hole': case 'galaxy-cyclone': case 'crossout-designator': return { cardId: id, action: 'play', why: 'Your turn 2: clear the way before your plays.' };
      case 'swords-of-revealing-light': return { cardId: id, action: 'play', why: 'Your turn 2: their monsters cannot attack for three of their turns.' };
      default: return TRAPS.has(id) ? { cardId: id, action: 'set', why: 'Set it on your turn 2 for their next turn.' } : { cardId: id, action: 'hold', why: 'Nothing to do with it yet.' };
    }
  });
  const handTraps = advice.filter((a) => a.action === 'hold' && (HAND_TRAPS.has(a.cardId) || a.cardId === 'infinite-impermanence')).length;
  const breakers = ids.filter((i) => BREAKERS.has(i));
  const starters = ids.filter((i) => STARTERS.has(i));
  const plan = `${handTraps ? 'Their turn 1: use your hand traps on their first search or Deck summon. ' : 'Their turn 1: you have no hand trap — let them build. '}Your turn 2: ${breakers.length ? 'break their board (Dark Ruler No More, Drillbeam, Book of Moon or Eldlich)' : 'break what you can'}, then ${starters.length ? 'Lode (add Roar) → Roar on your still-empty field Summons an Arc Pendulum → Lode\'s Summon brings a second one → Xyz Summon a Rank 7 in Attack Position, Normal Summon, and attack (both Arc Pendulums arrive in Defense Position)' : 'Normal Summon and Set your Traps'}.`;
  const verdict = handTraps >= 1 && (starters.length || breakers.length) ? 'strong' : handTraps >= 1 || starters.length || breakers.length >= 2 ? 'playable' : 'bricky';
  return { goingFirst: false, advice, plan, verdict, starters };
}
