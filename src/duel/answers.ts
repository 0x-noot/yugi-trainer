/**
 * "Could you have answered that?" — which of your legal activations answer the opponent's current Chain Link, Summon
 * or attack, reasoned with Primite Traps' cards: the "when Summoned" Traps (Torrential Tribute, Bottomless Trap Hole),
 * the attack-declaration Traps (Storming Mirror Force, Magic Cylinder), Drillbeam / Book of Moon on their boss, Ring of
 * Destruction, and the hand traps on the effect they are made for. With the matchup known, removal the play guide
 * saves for the boss (`saveRemoval`) is flagged when the target is not that boss.
 *
 * Used for coach hints (live), smart auto-pass (skip windows where nothing relevant is available) and the post-game
 * review (missed interrupts). Pure functions of the engine state.
 */
import { getCard, isExtraDeckCard } from '../cards';
import type { MetaDeckId } from '../cards/decks';
import type { ChainLink, GameState, PlayerId } from '../engine/types';
import { legalMoves, type LegalMove } from '../engine/legal';
import { attackDeclaration, summonResponse } from '../engine/commands';
import { currentAtk, currentName, faceUpMonsters, fieldMonsters, originalAtk, other } from '../engine/state';
import { bossLevel, bossesOnField, matchupKnow, MY, saveNote, SPOT_REMOVAL, type MatchupKnow } from './knowledge';

export interface Answer {
  move: LegalMove;
  card: string;
  effectId: string;
  how: string;
  /** The play guide saves this card for their boss, and this is not it (shown as a caution). */
  save?: string;
}

const top = (s: GameState): ChainLink | undefined => s.chain[s.chain.length - 1];
/** The opponent's Chain Link the user is responding to (top of the Chain, not yet negated). */
export function oppTopLink(s: GameState, user: PlayerId = 0): ChainLink | undefined {
  const t = top(s);
  return t && t.controller !== user && !t.negated ? t : undefined;
}
/** The parts of a Chain Link the heuristics read (a live ChainLink or a recorded one). */
export interface LinkLike { tags: readonly string[]; cardActivation: boolean; cardType: 'monster' | 'spell' | 'trap'; monsterEffect: boolean; fromZone: string }
const has = (l: Pick<LinkLike, 'tags'>, ...tags: string[]) => tags.some((t) => l.tags.includes(t));
const onFieldLink = (l: ChainLink) => l.fromZone === 'mmz' || l.fromZone === 'emz' || l.fromZone === 'stz' || l.fromZone === 'field' || l.fromZone === 'pzone';
const monsterOnField = (l: ChainLink) => l.monsterEffect && (l.fromZone === 'mmz' || l.fromZone === 'emz');
const name = (s: GameState, uid: string) => currentName(s, uid);
const names = (s: GameState, uids: string[]) => uids.map((u) => name(s, u)).join(', ');

/** Short description of what a Chain Link does, for hints ("that search", "that Special Summon"). */
export function linkWhat(l: Pick<LinkLike, 'tags' | 'cardActivation' | 'cardType' | 'monsterEffect'>): string {
  if (has(l, 'search')) return 'that search';
  if (has(l, 'ssFromDeck')) return 'that Special Summon from the Deck';
  if (has(l, 'fusionSummon', 'ritualSummon', 'synchroSummon')) return 'that Summon effect';
  if (has(l, 'specialSummon')) return 'that Special Summon effect';
  if (has(l, 'sendDeckToGY')) return 'that send from the Deck';
  if (l.cardActivation && l.cardType !== 'monster') return `that ${l.cardType === 'spell' ? 'Spell' : 'Trap'} Card`;
  if (l.monsterEffect) return 'that monster effect';
  return 'that effect';
}

/** The attack being declared by the opponent right now (Storming Mirror Force / Magic Cylinder timing), or null. */
export function oppAttack(s: GameState, user: PlayerId = 0): { attacker: string; target: string | null } | null {
  const a = attackDeclaration(s);
  return a && s.cards[a.attacker]?.controller !== user ? a : null;
}
/** The opponent's Summon that just succeeded (Torrential Tribute / Bottomless Trap Hole timing), or null. */
export function oppSummon(s: GameState, user: PlayerId = 0): { uids: string[]; player: PlayerId } | null {
  const r = summonResponse(s);
  return r && r.player !== user ? r : null;
}

/** Why this move answers the current situation (null = not relevant). */
export function relevance(s: GameState, m: LegalMove, user: PlayerId = 0, know?: MatchupKnow): string | null {
  const eff = m.effect;
  if (!eff || m.kind !== 'activate') return null;
  const w = s.window;
  if (!w || w.player !== user) return null;
  const opp = other(user);
  if (w.kind === 'trigger') return 'your Trigger Effect';
  if (w.kind === 'summon') {
    if (!eff.negatesSummon || !s.summoning || s.summoning.player === user) return null;
    return `negate the Summon of ${names(s, s.summoning.uids)}`;
  }
  const tags = Array.isArray(eff.tags) ? (eff.tags as string[]) : [];

  // ---- "When an opponent's monster declares an attack"
  const atk = oppAttack(s, user);
  if (atk && (w.kind === 'attack' || !top(s) || top(s)!.controller !== user)) {
    const a = atk.attacker; const aAtk = currentAtk(s, a);
    switch (eff.id) {
      case 'magic-cylinder': return `negate the attack of ${name(s, a)} and deal ${aAtk} damage${aAtk >= s.players[opp].lp ? ' (lethal)' : ''}`;
      case 'storming-mirror-force': {
        const hit = faceUpMonsters(s, opp).filter((x) => x.position === 'attack');
        if (!hit.length) return null;
        const ex = hit.filter((x) => isExtraDeckCard(getCard(x.cardId))).length;
        return `return their ${hit.length} Attack Position monster${hit.length > 1 ? 's' : ''} to the hand${ex ? ` (${ex} back to the Extra Deck)` : ''}; it does not target or destroy`;
      }
      case 'absolute-negate': return `negate the attack of ${name(s, a)}`;
      case 'book-of-moon': return `flip ${name(s, a)} face-down: the attack stops`;
      case 'drillbeam-activate': return `negate and banish ${name(s, a)} (it targets)`;
      case 'ring-of-destruction': return aAtk <= s.players[opp].lp ? `destroy ${name(s, a)}; you take ${originalAtk(s, a)} (its original ATK), then they take the damage you took` : null;
      case 'roar-activate': return atk.target && s.cards[atk.target]?.controller === user ? 'Primite Roar: your declared Normal Monsters and "Primite" monsters survive the battle' : null;
      case 'zeus-wipe': return 'send every other card on the field to the GY';
    }
    if (tags.some((t) => t === 'destroy' || t === 'banish' || t === 'bounce')) return `answer ${name(s, a)} before damage`;
    if (w.kind === 'attack') return null;
  }

  // ---- "When your opponent Summons": right after their Summon succeeded (never after a negated Summon)
  const sum = oppSummon(s, user);
  const l = oppTopLink(s, user);
  if (sum && !l) {
    const theirs = fieldMonsters(s, opp).length, yours = fieldMonsters(s, user).length;
    const boss = sum.uids.filter((u) => bossLevel(s, u, know) > 0);
    switch (eff.id) {
      case 'torrential-tribute': return theirs ? `destroy every monster: ${theirs} of theirs, ${yours} of yours` : null;
      case 'bottomless-trap-hole': {
        const hits = sum.uids.filter((u) => s.cards[u].faceUp && currentAtk(s, u) >= 1500);
        return hits.length ? `destroy and banish ${names(s, hits)} (1500+ ATK; it does not target)` : null;
      }
      case 'drillbeam-activate': case 'book-of-moon': case 'imperm':
        return boss.length ? `answer ${names(s, boss)} right after it lands` : null;
    }
  }

  // ---- A Chain Link of theirs
  if (l) {
    const what = linkWhat(l);
    switch (eff.id) {
      case 'ash': return has(l, 'search', 'ssFromDeck', 'sendDeckToGY') ? `negate ${what}` : null;
      case 'imperm': case 'veiler': return monsterOnField(l) ? `negate ${what}` : null;
      case 'called-by': return l.monsterEffect && (l.fromZone === 'hand' || l.fromZone === 'gy') ? `banish ${name(s, l.uid)} and negate ${what}` : null;
      case 'crossout': return `negate ${what} (declare "${name(s, l.uid)}")`;
      case 'dd-crow': return l.fromZone === 'gy' ? `banish ${name(s, l.uid)} from their GY` : null;
      case 'drillbeam-activate': return onFieldLink(l) && s.cards[l.uid]?.faceUp ? `negate and banish ${name(s, l.uid)}` : null;
      case 'paleozoic-destroy': return (l.fromZone === 'stz' || l.fromZone === 'field') && s.cards[l.uid]?.faceUp && !l.cardActivation ? `destroy ${name(s, l.uid)}` : null;
      case 'sp-quick': return 'banish 2 face-up monsters (one yours) until the End Phase';
      case 'zeus-wipe': return 'send every other card on the field to the GY';
      case 'black-goat-gy': return monsterOnField(l) ? 'stop the effects of monsters with that name this turn' : null;
    }
    if (tags.includes('negate')) return `respond to ${what}`;
    return null;
  }

  // ---- Open state on the opponent's turn
  if (s.turnPlayer === user) return null;
  const bosses = bossesOnField(s, opp, know);
  switch (eff.id) {
    case 'nibiru': return 'they Summoned 5 times: Tribute every face-up monster';
    case 'droll': return 'they added from the Deck: no more adds from the Deck this turn';
    case 'fuwalos': case 'purulia': case 'meowls': return s.phase === 'main1' ? 'your Mulcharmy, before they start Summoning' : null;
    case 'ring-of-destruction': {
      // Legal target: its CURRENT ATK is at most their LP; the damage is its ORIGINAL ATK (you first, then them).
      const t = faceUpMonsters(s, opp).filter((x) => currentAtk(s, x.uid) <= s.players[opp].lp).sort((x, y) => originalAtk(s, y.uid) - originalAtk(s, x.uid))[0];
      if (!t) return null;
      const d = originalAtk(s, t.uid);
      return d >= s.players[opp].lp && d < s.players[user].lp ? `destroy ${name(s, t.uid)}: you take ${d}, then they take ${d}: lethal for them` : bosses.includes(t.uid) ? `destroy ${name(s, t.uid)} (you take ${d}, then they take the same)` : null;
    }
    case 'drillbeam-activate': return bosses.length ? `negate and banish ${name(s, bosses[0])} (their boss)` : null;
    case 'book-of-moon': return bosses.length && (s.phase === 'battle' || s.phase === 'main1') ? `flip ${name(s, bosses[0])} face-down before it attacks` : null;
    case 'call-of-the-haunted': return s.phase === 'end' ? 'End Phase: bring back a monster for your turn' : null;
  }
  return null;
}

/** The guide's caution when this removal is about to be spent on something that is not their boss. */
function saveCaution(s: GameState, a: Answer, user: PlayerId, know?: MatchupKnow): string | undefined {
  const cardId = SPOT_REMOVAL[a.effectId];
  if (!cardId || !know) return undefined;
  const note = saveNote(know, cardId);
  if (!note) return undefined;
  const opp = other(user);
  const atk = oppAttack(s, user); const sum = oppSummon(s, user); const l = oppTopLink(s, user);
  const candidates = atk ? [atk.attacker] : sum ? sum.uids : l ? [l.uid] : bossesOnField(s, opp, know);
  if (candidates.some((u) => bossLevel(s, u, know) === 2)) return undefined;
  return note;
}

/** Your legal activations that answer the current window (empty when nothing relevant). */
export function answersFor(s: GameState, user: PlayerId = 0, opp?: MetaDeckId): Answer[] {
  if (!s.window || s.window.player !== user || s.pending || s.result) return [];
  const know = opp ? matchupKnow(opp) : undefined;
  const out: Answer[] = [];
  const seen = new Set<string>();
  for (const m of legalMoves(s, user)) {
    const why = relevance(s, m, user, know);
    if (!why || !m.effect) continue;
    const card = currentName(s, m.uid!);
    const key = `${card}:${m.effect.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const a: Answer = { move: m, card, effectId: m.effect.id, how: why };
    const save = saveCaution(s, a, user, know);
    if (save) a.save = save;
    out.push(a);
  }
  return out;
}

/** One coach hint for the current window, or null. */
export function coachHint(s: GameState, user: PlayerId = 0, opp?: MetaDeckId): { title: string; body: string } | null {
  const a = answersFor(s, user, opp);
  if (!a.length || s.window?.kind === 'trigger') return null;
  const l = oppTopLink(s, user);
  const atk = oppAttack(s, user); const sum = oppSummon(s, user);
  const subject = s.window?.kind === 'summon' && s.summoning ? `Summon of ${names(s, s.summoning.uids)}`
    : atk ? `attack by ${currentName(s, atk.attacker)}`
      : l ? `${l.label.split(':')[0]} (Chain Link ${s.chain.length})`
        : sum ? `Summon of ${names(s, sum.uids)} (it succeeded)` : 'this moment';
  const lines = a.map((x) => `${x.card} could ${x.how}.${x.save ? ` Careful: ${x.save}` : ''}`);
  return { title: `You can interrupt the ${subject}`, body: lines.join('\n') };
}

/**
 * Own-turn coach notes for Primite Traps' rules gotchas: Bagooska's position, Lode's restriction, Dark Ruler No More's
 * "no damage", Drillbeam's free reveal. Returns [] when nothing applies (or it is not your open turn).
 */
export function turnHints(s: GameState, user: PlayerId = 0, opp?: MetaDeckId): { title: string; body: string }[] {
  if (s.result || s.pending || s.window || s.turnPlayer !== user || (s.phase !== 'main1' && s.phase !== 'main2')) return [];
  const know = opp ? matchupKnow(opp) : undefined;
  const moves = legalMoves(s, user);
  const out: { title: string; body: string }[] = [];
  const effIds = new Set(moves.map((m) => m.effect?.id).filter(Boolean) as string[]);
  const cardOf = (m: LegalMove) => (m.uid ? s.cards[m.uid]?.cardId : undefined);
  if (moves.some((m) => m.kind === 'xyz' && cardOf(m) === MY.BAGOOSKA)) {
    out.push({ title: 'Bagooska: Defense Position', body: 'Xyz Summon Number 41: Bagooska in face-up Defense Position: then every face-up monster is in Defense Position and effects activated by Defense Position monsters are negated. In Attack Position there is no lock.' });
  }
  if (effIds.has('lode-summon')) {
    const locked = moves.filter((m) => m.kind === 'activate' && m.uid && m.effect && m.effect.kind !== 'trigger' && s.cards[m.uid].controller === user
      && (s.cards[m.uid].loc.zone === 'mmz' || s.cards[m.uid].loc.zone === 'emz') && s.cards[m.uid].special);
    out.push({ title: 'Lordly Lode: plan the Summon last', body: `After Lode's Summon YOU cannot activate the effects of Special Summoned monsters on the field this turn (Bagooska's lock still works: it is continuous).${locked.length ? ` Use ${[...new Set(locked.map((m) => currentName(s, m.uid!)))].join(', ')} first.` : ''}` });
  }
  if (effIds.has('drnm')) {
    out.push({ title: 'Dark Ruler No More', body: 'It negates their face-up monsters this turn, but your opponent takes NO damage for the rest of the turn after it resolves. Use it to clear negates and protection for your removal, not to deal lethal.' });
  }
  if (s.phase === 'main1' && know) {
    const bosses = bossesOnField(s, other(user), know).filter((u) => bossLevel(s, u, know) === 2);
    const removal = moves.filter((m) => m.effect && SPOT_REMOVAL[m.effect.id] && m.kind === 'activate');
    if (bosses.length && removal.length) out.push({ title: `Their boss: ${currentName(s, bosses[0])}`, body: `Spend your removal on it (${[...new Set(removal.map((m) => currentName(s, m.uid!)))].join(', ')}), not on the smaller bodies.` });
  }
  return out;
}

/** Is this Chain Link worth negating? (a crude value used for "wasted negation" in the review) */
export function linkValue(l: Pick<LinkLike, 'tags'>): number {
  const t = l.tags;
  let v = 0;
  if (t.includes('search')) v += 3;
  if (t.includes('specialSummon') || t.includes('ssFromDeck') || t.includes('fusionSummon') || t.includes('ritualSummon') || t.includes('synchroSummon')) v += 4;
  if (t.includes('destroy') || t.includes('banish') || t.includes('bounce')) v += 4;
  if (t.includes('negate')) v += 4;
  if (t.includes('sendDeckToGY') || t.includes('gyToHand') || t.includes('ssFromGY') || t.includes('setFromDeck')) v += 2;
  if (t.includes('draw')) v += 1;
  return v;
}

/**
 * Could this hand trap / answer of yours have hit a Chain Link with these properties? (Static rules, for "you spent it on
 * the wrong card" in the review.)
 */
export function couldHit(effectId: string, l: LinkLike): boolean {
  switch (effectId) {
    case 'ash': return has(l, 'search', 'ssFromDeck', 'sendDeckToGY');
    case 'imperm': case 'veiler': return l.monsterEffect && (l.fromZone === 'mmz' || l.fromZone === 'emz');
    case 'called-by': return l.monsterEffect && (l.fromZone === 'hand' || l.fromZone === 'gy');
    case 'crossout': return true;
    case 'dd-crow': return l.fromZone === 'gy';
    case 'drillbeam-activate': return l.fromZone === 'mmz' || l.fromZone === 'emz' || l.fromZone === 'stz' || l.fromZone === 'field' || l.fromZone === 'pzone';
    default: return false;
  }
}
