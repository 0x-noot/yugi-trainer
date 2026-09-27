/**
 * Opening-hand classifier for Primite Odion (Hand Lab): for each card, PLAY it, SET it, or HOLD it in hand —
 * going first (your turn 1) or going second (their turn 1, then your turn 2). Rules come from the player guide and the
 * Academy (Dominus drawbacks, Songs from hand, Impermanence from hand, Quick-Play timing, Pot of Extravagance timing,
 * five Spell & Trap Zones).
 */
export type HandAction = 'play' | 'set' | 'hold';
export interface CardAdvice { cardId: string; action: HandAction; why: string }
export interface HandPlan { goingFirst: boolean; advice: CardAdvice[]; plan: string; verdict: 'strong' | 'playable' | 'bricky'; starters: string[] }

const TRAPS = new Set(['apophis-the-serpent', 'apophis-the-swamp-deity', 'dominus-purge', 'dominus-impulse', 'solemn-warning', 'verdict-of-anubis', 'infinite-impermanence', 'songs-of-the-dominators', 'solemn-judgment', 'anti-spell-fragrance']);
const HAND_TRAPS = new Set(['ash-blossom-and-joyous-spring', 'ghost-belle-and-haunted-mansion', 'retaliating-c', 'psy-framegear-gamma', 'psy-framegear-delta', 'artifact-lancea']);
const STARTERS = new Set(['treasures-of-the-kings', 'terraforming', 'the-man-with-the-mark']);
const INTERACTION = new Set([...TRAPS, ...HAND_TRAPS, 'primite-drillbeam', 'called-by-the-grave', 'inspector-boarder']);
/** Order in which Traps are kept in hand when there are more than the free zones (cheapest to use from hand first). */
const HOLD_PRIORITY = ['songs-of-the-dominators', 'dominus-purge', 'called-by-the-grave', 'solemn-judgment'];

export function classifyHand(ids: string[], goingFirst: boolean): HandPlan {
  return goingFirst ? first(ids) : second(ids);
}

function first(ids: string[]): HandPlan {
  const has = (id: string) => ids.includes(id);
  const advice: CardAdvice[] = [];
  const temple = has('treasures-of-the-kings') || has('terraforming');
  const man = has('the-man-with-the-mark');
  let nsTaken = false;
  let treasuresSeen = 0;
  for (const id of ids) {
    let a: CardAdvice;
    switch (id) {
      case 'pot-of-extravagance': a = { cardId: id, action: 'play', why: 'Only at the very start of Main Phase 1: play it before anything else (banish 3, not 6: your Divine Serpents are in there).' }; break;
      case 'pot-of-prosperity': a = { cardId: id, action: 'play', why: 'Dig for Treasures of the Kings or a missing Trap. It halves the damage you deal this turn: harmless on turn 1.' }; break;
      case 'terraforming': a = { cardId: id, action: 'play', why: has('treasures-of-the-kings') ? 'Play it BEFORE Treasures: if they Ash it, your Treasures still resolves; if not, you keep a spare Treasures.' : 'It fetches Treasures of the Kings: your starter.' }; break;
      case 'treasures-of-the-kings':
        treasuresSeen++;
        a = treasuresSeen === 1 ? { cardId: id, action: 'play', why: 'Your engine: Set an Apophis Trap from the Deck, become "Temple of the Kings", then search The Man with the Mark with 2 Set cards.' } : { cardId: id, action: 'hold', why: 'Only 1 Treasures of the Kings can be activated per turn: keep the spare for later turns.' };
        break;
      case 'the-man-with-the-mark':
        nsTaken = true;
        a = { cardId: id, action: 'play', why: 'Normal Summon it: it takes Verdict of Anubis (or Treasures) from the Deck and protects your Apophis monsters and Temple.' };
        break;
      case 'primite-dragon-ether-beryl':
        if (!temple && !man && !nsTaken) { nsTaken = true; a = { cardId: id, action: 'play', why: 'No Temple starter: Normal Summon it to Set Primite Drillbeam or Lordly Lode from the Deck.' }; }
        else a = { cardId: id, action: 'hold', why: 'Your Normal Summon goes to The Man with the Mark. Keep Ether Beryl for next turn (and as a Drillbeam reveal).' };
        break;
      case 'primite-lordly-lode': a = { cardId: id, action: 'play', why: 'Activate it: add a Primite card (Drillbeam to Set, or Ether Beryl for later). Use its Summon only after your Special Summoned monsters are done.' }; break;
      case 'primite-drillbeam': a = { cardId: id, action: 'set', why: 'A Set Quick-Play Spell can be used from their turn on: Set it to answer their boss.' }; break;
      case 'called-by-the-grave': a = { cardId: id, action: 'set', why: 'From the hand a Quick-Play works only on your turn: Set it to answer their hand trap or GY effect on their turn.' }; break;
      case 'angel-trumpeter': a = { cardId: id, action: 'hold', why: 'A vanilla Tuner: Synchro material or Lordly Lode\'s Summon target later. Nothing to do with it on turn 1.' }; break;
      case 'inspector-boarder':
        if (!nsTaken && !temple) { nsTaken = true; a = { cardId: id, action: 'play', why: 'Normal Summon it first (it needs an empty Monster Zone): a monster-effect lock against Elfnote and Kewl Tune.' }; }
        else a = { cardId: id, action: 'hold', why: 'Your Normal Summon goes to The Man with the Mark here. Boarder first is the right call against monster-effect decks (Elfnote, Kewl Tune): summon it BEFORE anything else.' };
        break;
      case 'ash-blossom-and-joyous-spring': a = { cardId: id, action: 'hold', why: 'A hand trap: keep it for their first search or Deck summon.' }; break;
      case 'songs-of-the-dominators': a = { cardId: id, action: 'set', why: 'Set it; if zones run out, it is the Trap to keep in hand (usable from hand while no monsters are in your GY).' }; break;
      case 'dominus-purge': a = { cardId: id, action: 'set', why: 'Set it: from the hand its drawback switches off your FIRE Ash Blossom for the Duel.' }; break;
      case 'dominus-impulse': a = { cardId: id, action: 'set', why: 'Set it: from the hand it switches off your EARTH monster effects for the Duel.' }; break;
      case 'infinite-impermanence': a = { cardId: id, action: 'set', why: 'Set it: from the hand it needs you to control no cards, and Set it also negates Spells/Traps in its column.' }; break;
      default:
        a = TRAPS.has(id) ? { cardId: id, action: 'set', why: 'A Trap: Set it now so it is live on their turn.' } : HAND_TRAPS.has(id) ? { cardId: id, action: 'hold', why: 'Used from the hand on their turn.' } : { cardId: id, action: 'hold', why: 'Nothing to do with it on turn 1.' };
    }
    advice.push(a);
  }
  // Five Spell & Trap Zones: Treasures' Apophis and The Man's Verdict also need a zone.
  const extraSets = (temple ? 1 : 0) + (temple || man ? 1 : 0) + (has('primite-dragon-ether-beryl') && !temple && !man ? 1 : 0);
  const persistent = advice.filter((a) => a.action === 'play' && (a.cardId === 'primite-lordly-lode')).length;
  let over = advice.filter((a) => a.action === 'set').length + extraSets + persistent - 5;
  for (const id of HOLD_PRIORITY) {
    if (over <= 0) break;
    const a = advice.find((x) => x.cardId === id && x.action === 'set');
    if (a) { a.action = 'hold'; a.why = id === 'songs-of-the-dominators' ? 'Six cards for five zones: keep Songs in hand — it can be activated from the hand while you have no monsters in your GY, and its drawback only lasts until the end of the next turn.' : 'No zone left: keep it in hand for a later turn.'; over--; }
  }
  const plan = temple
    ? `${has('pot-of-extravagance') ? 'Pot of Extravagance first. ' : ''}${has('terraforming') && has('treasures-of-the-kings') ? 'Terraforming (bait) → ' : ''}Treasures of the Kings (Set Apophis the Serpent) → Set a card → search The Man with the Mark → Normal Summon → Verdict of Anubis → Set your Traps${advice.some((a) => a.cardId === 'ash-blossom-and-joyous-spring') ? '; hold Ash' : ''}.`
    : man ? 'Normal Summon The Man with the Mark → take Treasures of the Kings (or Verdict) → activate it → Set your Traps.'
      : has('primite-dragon-ether-beryl') ? 'Normal Summon Primite Dragon Ether Beryl (Set a Primite card) → Set your Traps and pass.'
        : has('inspector-boarder') ? 'Normal Summon Inspector Boarder → Set your Traps and pass.'
          : 'No starter: Set your Traps and pass. Odion wins on their turn.';
  const inter = ids.filter((i) => INTERACTION.has(i)).length;
  const starters = ids.filter((i) => STARTERS.has(i));
  const verdict = starters.length && inter >= 2 ? 'strong' : starters.length || inter >= 3 ? 'playable' : 'bricky';
  return { goingFirst: true, advice, plan, verdict, starters };
}

function second(ids: string[]): HandPlan {
  const advice: CardAdvice[] = ids.map((id): CardAdvice => {
    switch (id) {
      case 'ash-blossom-and-joyous-spring': return { cardId: id, action: 'hold', why: 'Their turn 1: negate their first search or Deck summon.' };
      case 'infinite-impermanence': return { cardId: id, action: 'hold', why: 'From the hand while you control no cards: negate their key face-up monster on their turn 1.' };
      case 'dominus-purge': return { cardId: id, action: 'hold', why: 'From the hand once they control a card: negate their first search. Its drawback (no DARK/WATER/FIRE effects) costs you only your Ashes.' };
      case 'songs-of-the-dominators': return { cardId: id, action: 'hold', why: 'From the hand (no monsters in your GY): negate an on-field monster effect and fetch a Dominus.' };
      case 'dominus-impulse': return { cardId: id, action: 'set', why: 'Save it for your turn: from the hand it switches off your EARTH monster effects for the Duel. Only in an emergency.' };
      case 'primite-drillbeam': return { cardId: id, action: 'play', why: 'Your turn 2: negate and banish their best face-up card (it targets, so "unaffected unless targeted" bosses are fair game).' };
      case 'primite-lordly-lode': return { cardId: id, action: 'play', why: 'Your turn 2: add Primite Dragon Ether Beryl, the card Drillbeam reveals.' };
      case 'treasures-of-the-kings': case 'terraforming': case 'the-man-with-the-mark': return { cardId: id, action: 'play', why: 'Your turn 2: build the Temple board after you break theirs.' };
      case 'primite-dragon-ether-beryl': return { cardId: id, action: 'play', why: 'Your turn 2: a Drillbeam reveal or your Normal Summon.' };
      case 'pot-of-extravagance': return { cardId: id, action: 'play', why: 'Start of your Main Phase 1 (turn 2), before anything else.' };
      case 'pot-of-prosperity': return { cardId: id, action: 'play', why: 'Your turn 2: dig for a breaker. It halves your battle damage that turn.' };
      case 'called-by-the-grave': return { cardId: id, action: 'hold', why: 'Your turn 2: answer the hand trap they used on your search (Quick-Play from the hand only on your turn).' };
      case 'inspector-boarder': return { cardId: id, action: 'hold', why: 'It needs an empty Monster Zone on your side; usually a later-turn play going second.' };
      case 'angel-trumpeter': return { cardId: id, action: 'hold', why: 'A vanilla Tuner: Synchro material later.' };
      default: return TRAPS.has(id) ? { cardId: id, action: 'set', why: 'Set it on your turn 2 for their next turn.' } : HAND_TRAPS.has(id) ? { cardId: id, action: 'hold', why: 'Used from the hand on their turn.' } : { cardId: id, action: 'hold', why: 'Nothing to do with it yet.' };
    }
  });
  const handTraps = advice.filter((a) => a.action === 'hold' && ['ash-blossom-and-joyous-spring', 'infinite-impermanence', 'dominus-purge', 'songs-of-the-dominators'].includes(a.cardId)).length;
  const breakers = ids.filter((i) => i === 'primite-drillbeam').length;
  const starters = ids.filter((i) => STARTERS.has(i));
  const plan = `${handTraps ? 'Their turn 1: use your hand traps on their first search / Deck summon. ' : 'Their turn 1: you have no hand trap — let them build. '}Your turn 2: ${breakers ? 'Drillbeam their boss' : 'break what you can'}, then ${starters.length ? 'Treasures → The Man with the Mark → Verdict' : 'Set your Traps'}.`;
  const verdict = handTraps >= 1 && (starters.length || breakers) ? 'strong' : handTraps >= 1 || starters.length ? 'playable' : 'bricky';
  return { goingFirst: false, advice, plan, verdict, starters };
}
