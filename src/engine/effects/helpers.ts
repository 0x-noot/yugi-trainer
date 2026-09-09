import { getCard, isLunalightCard } from '../../cards';
import type { CardData } from '../../cards/types';
import type { GameState, PlayerId, PromptOption } from '../types';
import type { Ctx } from './types';
import { IllegalChoice } from './types';
import { data, toGY, toHand, banish, log, other, isOnField, faceUpMonsters, fieldMonsters } from '../state';
import { cardOption } from '../ctx';

export type Filter = (d: CardData, uid: string, s: GameState) => boolean;
export const isLunaMonster: Filter = (d) => d.cardType === 'monster' && isLunalightCard(d);
export const isLunaCard: Filter = (d) => isLunalightCard(d);
export const isLunaSpellTrap: Filter = (d) => isLunalightCard(d) && d.cardType !== 'monster';
export const named = (name: string): Filter => (d) => d.name === name;
export const not = (f: Filter): Filter => (d, u, s) => !f(d, u, s);
export const and = (...fs: Filter[]): Filter => (d, u, s) => fs.every((f) => f(d, u, s));

export function listCards(s: GameState, player: PlayerId, zone: 'deck' | 'hand' | 'gy' | 'banished' | 'extra', f: Filter, opts: { faceUp?: boolean } = {}): string[] {
  return s.players[player][zone].filter((u) => {
    const c = s.cards[u];
    if (opts.faceUp !== undefined && c.faceUp !== opts.faceUp) return false;
    return f(getCard(c.cardId), u, s);
  });
}
export function opts(s: GameState, uids: string[], extra?: (uid: string) => Partial<PromptOption>): PromptOption[] {
  return uids.map((u) => cardOption(s, u, extra?.(u)));
}
/** Collapse duplicates by card id so the prompt does not show 3 identical Gold Leos. */
export function uniqueByCard(s: GameState, uids: string[]): string[] {
  const seen = new Set<string>();
  return uids.filter((u) => { const id = s.cards[u].cardId; if (seen.has(id)) return false; seen.add(id); return true; });
}

export function addFromDeck(ctx: Ctx, f: Filter, title: string, optional = false): string | null {
  const { s, player } = ctx;
  if (s.players[player].flags.noAddFromDeck) { log(s, 'Cards cannot be added from the Deck to the hand this turn (Droll & Lock Bird)'); return null; }
  const cands = uniqueByCard(s, listCards(s, player, 'deck', f));
  if (cands.length === 0) { log(s, `No card to add for: ${title}`); return null; }
  const options = opts(s, cands);
  if (optional) options.push({ label: 'Do not add', value: null });
  const uid = ctx.choose<string | null>(title, options);
  if (!uid) return null;
  toHand(s, uid);
  log(s, `Added ${data(s, uid).name} from the Deck to the hand`);
  return uid;
}
export function addFromZone(ctx: Ctx, zone: 'gy' | 'banished' | 'extra', f: Filter, title: string, optional = false, faceUp?: boolean): string | null {
  const { s, player } = ctx;
  const cands = listCards(s, player, zone, f, faceUp === undefined ? {} : { faceUp });
  if (cands.length === 0) { log(s, `No card available for: ${title}`); return null; }
  const options = opts(s, cands);
  if (optional) options.push({ label: 'Do not add', value: null });
  const uid = ctx.choose<string | null>(title, options);
  if (!uid) return null;
  toHand(s, uid);
  log(s, `Added ${data(s, uid).name} to the hand`);
  return uid;
}
export function sendFromDeckToGY(ctx: Ctx, f: Filter, title: string, byEffect: boolean, zone: 'deck' | 'extra' = 'deck'): string | null {
  const { s, player } = ctx;
  const cands = uniqueByCard(s, listCards(s, player, zone, f, zone === 'extra' ? { faceUp: false } : {}));
  if (cands.length === 0) throw new IllegalChoice(`No card can be sent for: ${title}`);
  const uid = ctx.choose<string>(title, opts(s, cands));
  toGY(s, uid, { byEffect, effectCard: ctx.card.uid });
  log(s, `Sent ${data(s, uid).name} from the ${zone === 'deck' ? 'Deck' : 'Extra Deck'} to the GY${byEffect ? '' : ' (cost)'}`);
  return uid;
}
export function discard(ctx: Ctx, n: number, byEffect: boolean, f: Filter = () => true, title = 'Discard'): string[] {
  const { s, player } = ctx;
  const hand = listCards(s, player, 'hand', f);
  if (hand.length < n) throw new IllegalChoice('Not enough cards in hand to discard');
  const chosen = n === 1 ? [ctx.choose<string>(title, opts(s, hand))] : ctx.chooseMany<string>(title, opts(s, hand), n, n);
  for (const u of chosen) { toGY(s, u, { byEffect, effectCard: ctx.card.uid }); log(s, `Discarded ${data(s, u).name}${byEffect ? '' : ' (cost)'}`); }
  return chosen;
}
export function banishSelf(ctx: Ctx) { banish(ctx.s, ctx.card.uid); }

export function targetFrom(ctx: Ctx, uids: string[], title: string): string {
  if (uids.length === 0) throw new IllegalChoice(`No legal target: ${title}`);
  const uid = ctx.choose<string>(title, opts(ctx.s, uids));
  ctx.link?.targets.push(uid);
  return uid;
}
export function targetStillValid(ctx: Ctx, uid: string, zone?: string): boolean {
  const c = ctx.s.cards[uid];
  if (!c) return false;
  if (zone && c.loc.zone !== zone) return false;
  return true;
}
export function isUnaffected(s: GameState, uid: string, sourceCardId: string): boolean {
  const c = s.cards[uid];
  if (!c || !isOnField(c) || !c.faceUp) return false;
  if (c.cardId === 'lunalight-liger-dancer' && getCard(sourceCardId).archetype !== 'Lunalight') return true;
  return false;
}
export function oppFaceUpMonsters(s: GameState, me: PlayerId) { return faceUpMonsters(s, other(me)); }
export function oppMonsters(s: GameState, me: PlayerId) { return fieldMonsters(s, other(me)); }
export function lunaOnField(s: GameState, me: PlayerId, exceptUid?: string): string[] {
  const out: string[] = [];
  for (const m of faceUpMonsters(s, me)) if (m.uid !== exceptUid && isLunalightCard(getCard(m.cardId))) out.push(m.uid);
  const p = s.players[me];
  for (const u of [...p.stz, ...p.pzone, p.field]) if (u && u !== exceptUid && s.cards[u].faceUp && isLunalightCard(getCard(s.cards[u].cardId))) out.push(u);
  return out;
}
