import type { CardData } from './types';
/**
 * Image provider abstraction. The app never depends on artwork.
 * A user may supply a template such as "file:///Users/me/cards/{passcode}.jpg" or "/cards/{id}.png" in Settings.
 */
export function getCardImageUrl(card: CardData, template: string): string | null {
  if (template === 'none') return null;
  if (!template) template = '/cards/{passcode}.jpg';
  return template.replace('{passcode}', String(card.passcode)).replace('{id}', card.id).replace('{konamiId}', String(card.konamiId ?? ''));
}
export function cardImage(card: CardData): string { return `/cards/${card.passcode}.jpg`; }
export function cardArt(card: CardData): string { return `/art/${card.passcode}.jpg`; }
