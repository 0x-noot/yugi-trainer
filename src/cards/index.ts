import { CARD_DATA as LEGACY_CARD_DATA } from './cardData';
import { CURRENT_CARD_DATA } from './currentCardData';
const CARD_DATA = [...LEGACY_CARD_DATA, ...CURRENT_CARD_DATA];
import type { CardData } from './types';

const byId = new Map<string, CardData>();
const byName = new Map<string, CardData>();
for (const c of CARD_DATA) {
  byId.set(c.id, c);
  byName.set(c.name, c);
}

export function getCard(id: string): CardData {
  const c = byId.get(id);
  if (!c) throw new Error(`Unknown card id: ${id}`);
  return c;
}
export function hasCard(id: string): boolean {
  return byId.has(id);
}
export function findCardByName(name: string): CardData | undefined {
  return byName.get(name);
}
export function allCards(): CardData[] {
  return CARD_DATA;
}
/** Cards that live in the Extra Deck (Fusion, Synchro, Xyz, Link). */
export function isExtraDeckCard(c: CardData): boolean {
  return c.cardType === 'monster' && (c.monsterKind === 'fusion' || c.monsterKind === 'xyz' || c.monsterKind === 'link' || c.monsterKind === 'synchro');
}
export function isMonster(c: CardData): boolean {
  return c.cardType === 'monster';
}
export function cardLevel(c: CardData): number | undefined {
  return c.level;
}
/** Archetype membership follows the card-name rule: a card is an "X" card if its name contains X (with the few printed exceptions). */
const NOT_ARCHETYPE: Record<string, string[]> = { 'Rainbow Bridge': ['Rainbow Bridge Bifrost'] };
export function inArchetype(name: string, arch: string): boolean {
  if (NOT_ARCHETYPE[arch]?.includes(name)) return false;
  return name.includes(arch);
}
/** "a card that mentions X": X appears quoted in its text (e.g. "Temple of the Kings"). */
export function mentions(c: CardData, name: string): boolean {
  return !!c.mentions?.includes(name);
}
export function limitOf(c: CardData): 0 | 1 | 2 | 3 {
  return c.banStatus === 'forbidden' ? 0 : c.banStatus === 'limited' ? 1 : c.banStatus === 'semi-limited' ? 2 : 3;
}
export function displayStat(c: CardData): string {
  if (c.cardType !== 'monster') return c.cardType === 'spell' ? `${c.spellKind} Spell` : `${c.trapKind} Trap`;
  const lvl = c.monsterKind === 'xyz' ? `Rank ${c.rank}` : c.monsterKind === 'link' ? `Link-${c.linkRating}` : `Lv ${c.level}`;
  const def = c.monsterKind === 'link' ? '—' : String(c.def ?? '?');
  return `${lvl} ${c.attribute} ${c.monsterType} ${c.atk ?? '?'}/${def}`;
}
