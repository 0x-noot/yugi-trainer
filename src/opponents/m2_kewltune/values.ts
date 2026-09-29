/** M2 Kewl Tune AI — public-information values of cards (the AI never looks at face-down cards or the Deck order). */
import { getCard } from '../../cards';
import type { ChainLink, GameState, PlayerId } from '../../engine/types';
import {
  fieldMonsters, allFieldCards, currentAtk, other, isOnField, inMonsterZone, currentName, faceUpMonsters, spellTrapsControlled,
} from '../../engine/state';
import { cannotBeDestroyed } from '../../engine/continuous';
import { fieldValue, handValue, ID } from './model';
import { cardThreat, linkThreat as primiteLinkThreat } from '../primite';

/** Opposing face-up cards that are not Primite Traps cards (generic staples, a mirror): how much they hurt Kewl Tune. */
const THREAT: Record<string, number> = {
  'super-starslayer-ty-phon-sky-crisis': 80, 'sp-little-knight': 70, 'ip-masquerena': 45, 'cross-sheep': 35,
};
/** Value of an opponent's card for targeting (face-down cards are unknown: a Set card that can already be activated is worth more). */
export function threat(s: GameState, uid: string): number {
  const c = s.cards[uid];
  if (!c) return 0;
  if (isOnField(c) && !c.faceUp) {
    if (inMonsterZone(c)) return 30;
    return c.setTurn !== undefined && c.setTurn < s.turn ? 50 : 40;
  }
  const v = cardThreat(s, uid) ?? THREAT[c.cardId];
  if (v !== undefined) return v;
  const d = getCard(c.cardId);
  if (d.cardType === 'monster') return Math.max(15, Math.round(currentAtk(s, uid) / 60));
  return d.spellKind === 'field' || d.trapKind === 'continuous' || d.spellKind === 'continuous' ? 45 : 30;
}
/** Best target among `uids` for a removal effect of `p` (destroy = skip what cannot be destroyed). */
export function bestTarget(s: GameState, p: PlayerId, uids: string[], mode: 'destroy' | 'any' = 'any'): string | undefined {
  let best: string | undefined; let bv = -1;
  const src = { player: p, activated: true, targets: true, monsterEffect: true };
  for (const u of uids) {
    const c = s.cards[u];
    if (!c) continue;
    if (mode === 'destroy' && isOnField(c) && cannotBeDestroyed(s, c, 'effect', src)) continue;
    const v = c.controller === p && isOnField(c) ? -1 : threat(s, u);
    if (v > bv) { bv = v; best = u; }
  }
  return best;
}
/** How bad an opponent's Chain Link is for us if it resolves (drives hand-trap / negation use). */
/** Opposing Chain Links that are not Primite Traps effects (generic staples and side cards); Primite Traps' own come from ../primite. */
const LINK_VALUE: Record<string, number> = {
  terraforming: 60, prosperity: 55, 'called-by': 40, 'sp-banish': 60, 'sp-quick': 60, 'typhon-bounce': 60, ash: 60, imperm: 55, veiler: 50,
  'lightning-storm': 80, harpies: 80, 'dominus-spark': 70, 'dominus-purge': 70, 'dominus-impulse': 70, 'solemn-judgment': 80, 'solemn-strike': 70,
  'solemn-accusation': 70, 'solemn-warning': 80, 'cross-sheep-trigger': 35, 'masquerena-link': 50,
};
export function linkValue(l: ChainLink): number { return primiteLinkThreat(l) ?? LINK_VALUE[l.effectId] ?? (l.monsterEffect ? 40 : 35); }

/** Static board value for `p` (used by the greedy fallback). */
export function boardValue(s: GameState, p: PlayerId): number {
  const o = other(p);
  let v = 0;
  for (const m of fieldMonsters(s, p)) v += m.faceUp ? fieldValue(m.cardId) + currentAtk(s, m.uid) / 400 : 10;
  for (const c of spellTrapsControlled(s, p)) if (!inMonsterZone(c)) v += c.cardId === ID.JJ ? 10 : c.faceUp ? 8 : handValue(c.cardId);
  for (const u of s.players[p].hand) v += handValue(s.cards[u].cardId);
  for (const c of allFieldCards(s, o)) v -= threat(s, c.uid);
  v += (s.players[p].lp - s.players[o].lp) / 200;
  return v;
}
export function myTunersOnField(s: GameState, p: PlayerId): string[] { return faceUpMonsters(s, p).filter((m) => getCard(m.cardId).isTuner).map((m) => m.uid); }
export { currentName };
