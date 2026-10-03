/**
 * "Could you have answered that?" — which of your legal activations answer the opponent's current Chain Link, Summon
 * or attack. Used for coach hints (live), smart auto-pass (skip windows where nothing relevant is available) and the
 * post-game review (missed interrupts). Pure functions of the engine state.
 */
import { getCard } from '../cards';
import type { ChainLink, GameState, PlayerId } from '../engine/types';
import { legalMoves, type LegalMove } from '../engine/legal';
import { currentName, faceUpMonsters, other } from '../engine/state';

export interface Answer { move: LegalMove; card: string; effectId: string; how: string }

const top = (s: GameState): ChainLink | undefined => s.chain[s.chain.length - 1];
/** The opponent's Chain Link the user is responding to (top of the Chain, not yet negated). */
export function oppTopLink(s: GameState, user: PlayerId = 0): ChainLink | undefined {
  const t = top(s);
  return t && t.controller !== user && !t.negated ? t : undefined;
}
const has = (l: ChainLink, ...tags: string[]) => tags.some((t) => (l.tags as string[]).includes(t));
const onFieldLink = (l: ChainLink) => l.fromZone === 'mmz' || l.fromZone === 'emz' || l.fromZone === 'stz' || l.fromZone === 'field' || l.fromZone === 'pzone';
const monsterOnField = (l: ChainLink) => l.monsterEffect && (l.fromZone === 'mmz' || l.fromZone === 'emz');
/** Short description of what a Chain Link does, for hints ("that search", "that Special Summon"). */
export function linkWhat(l: ChainLink): string {
  if (has(l, 'search')) return 'that search';
  if (has(l, 'ssFromDeck')) return 'that Special Summon from the Deck';
  if (has(l, 'fusionSummon', 'ritualSummon', 'synchroSummon')) return 'that Summon effect';
  if (has(l, 'specialSummon')) return 'that Special Summon effect';
  if (has(l, 'sendDeckToGY')) return 'that send from the Deck';
  if (l.cardActivation && l.cardType !== 'monster') return `that ${l.cardType === 'spell' ? 'Spell' : 'Trap'} Card`;
  if (l.monsterEffect) return 'that monster effect';
  return 'that effect';
}

/** Why this move answers the current situation (null = not relevant). */
export function relevance(s: GameState, m: LegalMove, user: PlayerId = 0): string | null {
  const eff = m.effect;
  if (!eff || m.kind !== 'activate') return null;
  const w = s.window;
  if (!w || w.player !== user) return null;
  if (w.kind === 'trigger') return 'your Trigger Effect';
  if (['torrential','book-moon','azurune-negate','goat-summon','goat-effects','olenoides-destroy','olenoides-revive','roar-activate','zeus-send'].includes(eff.id)) return 'Review this legal response; its value depends on the board. Removal does not automatically negate an effect.';
  if (w.kind === 'summon') {
    if (!eff.negatesSummon || !s.summoning || s.summoning.player === user) return null;
    return `negate the Summon of ${s.summoning.uids.map((u) => getCard(s.cards[u].cardId).name).join(', ')}`;
  }
  if (w.kind === 'attack') {
    if (!s.battle || s.cards[s.battle.attacker]?.controller === user) return null;
    if (/apophis|embodiment/.test(eff.id) && Array.isArray(eff.tags) && eff.tags.includes('specialSummon')) return 'Special Summon a Trap Monster to block or change the attack';
    if (Array.isArray(eff.tags) && eff.tags.some((t) => t === 'negate' || t === 'destroy' || t === 'banish' || t === 'bounce')) return 'answer the attacker before damage';
    return null;
  }
  const l = oppTopLink(s, user);
  if (w.kind === 'quick' || !l) {
    if (s.turnPlayer === user) return null;
    // Open state on the opponent's turn: End Phase plays and answers to a freshly Summoned boss.
    if (s.phase === 'end' && /apophis|dominus-spark|dominus-spiral|drillbeam|imperm/.test(eff.id)) return 'End Phase play (use it before their turn ends)';
    if (eff.id === 'drillbeam-activate' && faceUpMonsters(s, other(user)).some((x) => (getCard(x.cardId).atk ?? 0) >= 2500)) return 'negate and banish their boss monster';
    return null;
  }
  const what = linkWhat(l);
  switch (eff.id) {
    case 'dominus-purge': return has(l, 'search') ? `negate ${what}` : null;
    case 'dominus-impulse': return has(l, 'specialSummon') ? `negate ${what}` : null;
    case 'solemn-warning': return has(l, 'specialSummon') ? `negate ${what} (costs 2000 LP)` : null;
    case 'solemn-judgment': return l.cardActivation && l.cardType !== 'monster' ? `negate ${what} (costs half your LP)` : null;
    case 'solemn-strike': return l.monsterEffect ? `negate ${what}` : null;
    case 'solemn-accusation': return `negate ${what}`;
    case 'verdict-of-anubis': return l.cardActivation && l.cardType !== 'monster' ? `negate ${what} (and wipe their monsters with Temple)` : null;
    case 'ash': return has(l, 'search', 'ssFromDeck', 'sendDeckToGY') ? `negate ${what}` : null;
    case 'ghost-belle': return has(l, 'gyToHand', 'ssFromGY', 'banishFromGY') ? `negate ${what} (a GY effect)` : null;
    case 'imperm': case 'veiler': case 'songs-of-the-dominators': case 'lars-negate': return monsterOnField(l) ? `negate ${what}` : null;
    case 'ghost-ogre': return onFieldLink(l) ? 'destroy the card that activated' : null;
    case 'psy-delta': case 'psy-gamma': return 'negate and destroy it (PSY-Framegear)';
    case 'lancea': return has(l, 'banish') ? 'stop banishing this turn' : null;
    case 'retaliating-c': return 'Special Summon it and punish the Spell';
    case 'divine-serpent-destroy': return 'destroy 1 of their cards';
    case 'called-by': return l.monsterEffect && l.fromZone === 'hand' ? 'banish that hand trap and negate it' : null;
  }
  if (Array.isArray(eff.tags) && eff.tags.includes('negate')) return `respond to ${what}`;
  return null;
}

/** Your legal activations that answer the current window (empty when nothing relevant). */
export function answersFor(s: GameState, user: PlayerId = 0): Answer[] {
  if (!s.window || s.window.player !== user || s.pending || s.result) return [];
  const out: Answer[] = [];
  const seen = new Set<string>();
  for (const m of legalMoves(s, user)) {
    const why = relevance(s, m, user);
    if (!why || !m.effect) continue;
    const card = currentName(s, m.uid!);
    const key = `${card}:${m.effect.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ move: m, card, effectId: m.effect.id, how: why });
  }
  return out;
}

/** One-line coach hint for the current window, or null. */
export function coachHint(s: GameState, user: PlayerId = 0): { title: string; body: string } | null {
  const a = answersFor(s, user);
  if (!a.length || s.window?.kind === 'trigger') return null;
  const l = oppTopLink(s, user);
  const subject = s.window?.kind === 'summon' && s.summoning ? `Summon of ${s.summoning.uids.map((u) => getCard(s.cards[u].cardId).name).join(', ')}`
    : s.window?.kind === 'attack' && s.battle ? `attack by ${currentName(s, s.battle.attacker)}`
      : l ? `${l.label.split(':')[0]} (Chain Link ${s.chain.length})` : 'this moment';
  return { title: `You can interrupt the ${subject}`, body: a.map((x) => `${x.card} could ${x.how}.`).join('\n') };
}

/** Is this Chain Link worth negating? (a crude value used for "wasted negation" in the review) */
export function linkValue(l: Pick<ChainLink, 'tags' | 'cardActivation' | 'cardType' | 'monsterEffect'>): number {
  const t = l.tags as string[];
  let v = 0;
  if (t.includes('search')) v += 3;
  if (t.includes('specialSummon') || t.includes('ssFromDeck') || t.includes('fusionSummon') || t.includes('ritualSummon')) v += 4;
  if (t.includes('destroy') || t.includes('banish') || t.includes('bounce')) v += 4;
  if (t.includes('negate')) v += 4;
  if (t.includes('sendDeckToGY') || t.includes('gyToHand') || t.includes('ssFromGY') || t.includes('setFromDeck')) v += 2;
  if (t.includes('draw')) v += 1;
  return v;
}
