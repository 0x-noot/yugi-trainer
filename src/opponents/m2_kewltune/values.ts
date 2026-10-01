/** M2 Kewl Tune AI — public-information values of cards (the AI never looks at face-down cards or the Deck order). */
import { getCard } from '../../cards';
import type { ChainLink, GameState, PlayerId } from '../../engine/types';
import {
  fieldMonsters, allFieldCards, currentAtk, other, isOnField, inMonsterZone, currentName, faceUpMonsters, spellTrapsControlled,
} from '../../engine/state';
import { cannotBeDestroyed } from '../../engine/continuous';
import { fieldValue, handValue, ID } from './model';

/** How much an opponent's (Odion's) face-up card hurts the Kewl Tune player. */
const THREAT: Record<string, number> = {
  'divine-serpent-apophis': 90, 'inspector-boarder': 85, 'super-starslayer-ty-phon-sky-crisis': 80, 'sp-little-knight': 70, 'the-man-with-the-mark': 70,
  'treasures-of-the-kings': 75, 'temple-of-the-kings': 70, 'number-41-bagooska-the-terribly-tired-tapir': 65, 'evolzar-lars': 60, 'primite-lordly-lode': 55,
  'apophis-the-swamp-deity': 50, 'ancient-fairy-life-dragon': 50, 'time-thief-redoer': 50, 'primite-dragon-ether-beryl': 45, 'ip-masquerena': 45,
  'apophis-the-serpent': 40, 'embodiment-of-apophis': 35, 'psy-framelord-lambda': 40, 'silhouhatte-rabbit': 45, 'link-spider': 20, 'cross-sheep': 35,
  'anubis-the-last-judge': 70, 'merciless-scorpion-of-serket': 60, 'angel-trumpeter': 15, 'gemini-elf': 15,
};
/** Value of an opponent's card for targeting (face-down cards are unknown: a Set card that can already be activated is worth more). */
export function threat(s: GameState, uid: string): number {
  const c = s.cards[uid];
  if (!c) return 0;
  if (isOnField(c) && !c.faceUp) {
    if (inMonsterZone(c)) return 30;
    return c.setTurn !== undefined && c.setTurn < s.turn ? 50 : 40;
  }
  const v = THREAT[c.cardId];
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
const LINK_VALUE: Record<string, number> = {
  terraforming: 60, 'treasures-search': 70, 'man-with-mark-take': 70, 'lode-activate': 55, 'lode-summon': 50, prosperity: 55, 'beryl-tribute': 30,
  'beryl-set': 35, 'apophis-serpent-gy': 35, 'anubis-search': 50, 'serket-search': 50, bifrost: 55, 'divine-serpent-destroy': 70, 'divine-serpent-set': 60,
  'apophis-serpent-activate': 45, 'apophis-swamp-activate': 60, 'embodiment-activate': 25, 'treasures-activate': 55, 'verdict-of-anubis': 90,
  'dominus-purge': 70, 'dominus-impulse': 70, 'solemn-warning': 80, 'songs-of-the-dominators': 65, 'drillbeam-activate': 80, 'drillbeam-set': 25,
  'called-by': 40, 'sp-banish': 60, 'sp-quick': 60, 'typhon-bounce': 60, 'lars-negate': 60, 'redoer-quick': 35, 'ash': 60, imperm: 55, veiler: 50,
  'lightning-storm': 80, harpies: 80, 'dominus-spark': 70, 'dominus-spiral': 65, 'solemn-judgment': 80, 'solemn-strike': 70, 'solemn-accusation': 70,
  'afld-draw': 30, 'lambda-search': 30, 'rabbit-set': 40, 'rabbit-destroy': 55, 'cross-sheep-trigger': 35, 'masquerena-link': 50,
};
export function linkValue(l: ChainLink): number { return LINK_VALUE[l.effectId] ?? (l.monsterEffect ? 40 : 35); }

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
