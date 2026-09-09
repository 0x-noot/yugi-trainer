import { CARD_DATA } from './cardData';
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
export function findCardByName(name: string): CardData | undefined {
  return byName.get(name);
}
export function allCards(): CardData[] {
  return CARD_DATA;
}
export function isLunalightCard(c: CardData): boolean {
  return c.archetype === 'Lunalight';
}
export function isExtraDeckCard(c: CardData): boolean {
  return c.cardType === 'monster' && (c.monsterKind === 'fusion' || c.monsterKind === 'xyz' || c.monsterKind === 'link');
}
export function isMonster(c: CardData): boolean {
  return c.cardType === 'monster';
}
export function cardLevel(c: CardData): number | undefined {
  return c.level;
}
export function displayStat(c: CardData): string {
  if (c.cardType !== 'monster') return c.cardType === 'spell' ? `${c.spellKind} Spell` : `${c.trapKind} Trap`;
  const lvl = c.monsterKind === 'xyz' ? `Rank ${c.rank}` : c.monsterKind === 'link' ? `Link-${c.linkRating}` : `Lv ${c.level}`;
  const def = c.monsterKind === 'link' ? '—' : String(c.def ?? '?');
  return `${lvl} ${c.attribute} ${c.monsterType} ${c.atk ?? '?'}/${def}`;
}
