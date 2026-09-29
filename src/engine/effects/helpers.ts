/**
 * Building blocks for card effects. Effects call these inside `activate` (costs/targets) or `resolve` (effect).
 * Every helper that moves cards logs what happened so the replay log reads like a judge's narration.
 */
import { getCard, inArchetype, mentions as mentionsName, allCards } from '../../cards';
import type { CardData } from '../../cards/types';
import type { GameState, Location, PlayerId, PromptOption } from '../types';
import type { Ctx } from './types';
import { IllegalChoice } from './types';
import {
  data, toGY, toHand, banish, log, other, isOnField, faceUpMonsters, fieldMonsters, placeSpellTrap, emit, newInstance, currentName,
  freeSpellTrapZones, allFieldCards, card as cardOf, inMonsterZone, destroy as destroyCard, freeMainZones, placeMonster, markSummon,
} from '../state';
import { cardOption, zoneLabel } from '../ctx';
import { cannotBeTargeted, isUnaffected, summonForbidden, type SourceInfo } from '../continuous';
import { sourceOf } from '../commands';

export type Filter = (d: CardData, uid: string, s: GameState) => boolean;
export const named = (name: string): Filter => (d) => d.name === name;
export const isMonsterCard: Filter = (d) => d.cardType === 'monster';
export const isSpell: Filter = (d) => d.cardType === 'spell';
export const isTrap: Filter = (d) => d.cardType === 'trap';
export const inArch = (arch: string): Filter => (d) => inArchetype(d.name, arch);
export const mentioning = (name: string): Filter => (d) => mentionsName(d, name);
export const not = (f: Filter): Filter => (d, u, s) => !f(d, u, s);
export const and = (...fs: Filter[]): Filter => (d, u, s) => fs.every((f) => f(d, u, s));
export const or = (...fs: Filter[]): Filter => (d, u, s) => fs.some((f) => f(d, u, s));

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
/** Collapse duplicates by card id so a prompt does not show 3 identical copies. */
export function uniqueByCard(s: GameState, uids: string[]): string[] {
  const seen = new Set<string>();
  return uids.filter((u) => { const id = s.cards[u].cardId; if (seen.has(id)) return false; seen.add(id); return true; });
}

/** "Add 1 … from your Deck to your hand" (a search). Honors Droll & Lock Bird. */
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
  log(s, `${playerName(player)} added ${data(s, uid).name} from the Deck to the hand`);
  return uid;
}
export function addFromZone(ctx: Ctx, zone: 'gy' | 'banished' | 'extra', f: Filter, title: string, optional = false, faceUp?: boolean): string | null {
  const { s, player } = ctx;
  const cands = listCards(s, player, zone, f, faceUp === undefined ? {} : { faceUp });
  if (cands.length === 0) { log(s, `No card available for: ${title}`); return null; }
  const options = opts(s, uniqueByCard(s, cands));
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
  if (cands.length === 0) { if (!byEffect) throw new IllegalChoice(`No card can be sent for: ${title}`); log(s, `No card to send for: ${title}`); return null; }
  const uid = ctx.choose<string>(title, opts(s, cands));
  toGY(s, uid, { byEffect, effectCard: ctx.card.uid, byPlayer: player });
  log(s, `Sent ${data(s, uid).name} from the ${zone === 'deck' ? 'Deck' : 'Extra Deck'} to the GY${byEffect ? '' : ' (cost)'}`);
  return uid;
}
export function discard(ctx: Ctx, n: number, byEffect: boolean, f: Filter = () => true, title = 'Discard'): string[] {
  const { s, player } = ctx;
  const hand = listCards(s, player, 'hand', f).filter((u) => u !== ctx.card.uid || byEffect);
  if (hand.length < n) throw new IllegalChoice('Not enough cards in hand to discard');
  const chosen = n === 1 ? [ctx.choose<string>(title, opts(s, hand))] : ctx.chooseMany<string>(title, opts(s, hand), n, n);
  for (const u of chosen) { toGY(s, u, { byEffect, effectCard: ctx.card.uid, byPlayer: player }); log(s, `Discarded ${data(s, u).name}${byEffect ? '' : ' (cost)'}`); }
  return chosen;
}
/** Reveal cards from the hand (a cost that keeps the card in hand). */
export function reveal(ctx: Ctx, uids: string[]) {
  emit(ctx.s, { t: 'reveal', uids, player: ctx.player });
  log(ctx.s, `Revealed ${uids.map((u) => data(ctx.s, u).name).join(', ')}`);
}
export function banishSelf(ctx: Ctx) { banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); }

/** Choose a target at activation (filters cards that cannot be targeted by this effect). */
export function targetFrom(ctx: Ctx, uids: string[], title: string): string {
  const src = sourceOf(ctx, true);
  const legal = uids.filter((u) => !cannotBeTargeted(ctx.s, ctx.s.cards[u], src));
  if (legal.length === 0) throw new IllegalChoice(`No legal target: ${title}`);
  const uid = ctx.choose<string>(title, opts(ctx.s, legal));
  ctx.link?.targets.push(uid);
  return uid;
}
export function targetable(ctx: Ctx | { s: GameState; player: PlayerId; card: { uid: string; cardId: string } }, uids: string[]): string[] {
  const src: SourceInfo = { player: ctx.player, uid: ctx.card.uid, cardId: ctx.card.cardId, activated: true, targets: true };
  return uids.filter((u) => !cannotBeTargeted(ctx.s, ctx.s.cards[u], src));
}
/** For activation conditions: are there legal targets among `uids` for an effect of `card`? */
export function hasTarget(s: GameState, player: PlayerId, cardUid: string, uids: string[]): boolean {
  const c = cardOf(s, cardUid);
  return targetable({ s, player, card: { uid: c.uid, cardId: c.cardId } }, uids).length > 0;
}
/** Is the target still there (same zone kind as when targeted)? */
export function targetStillValid(ctx: Ctx, uid: string, zone?: string): boolean {
  const c = ctx.s.cards[uid];
  if (!c) return false;
  if (zone && c.loc.zone !== zone) return false;
  return true;
}
/** Does this effect apply to `uid` (not unaffected)? */
export function canAffect(ctx: Ctx, uid: string, targets = false): boolean {
  const c = ctx.s.cards[uid];
  if (!c) return false;
  return !isUnaffected(ctx.s, c, sourceOf(ctx, targets || (ctx.link?.targets.includes(uid) ?? false)));
}
/** Destroy by this card's effect (respects protections and immunity). */
export function destroyBy(ctx: Ctx, uid: string): boolean {
  if (!canAffect(ctx, uid)) { log(ctx.s, `${currentName(ctx.s, uid)} is unaffected`); return false; }
  return destroyCard(ctx.s, uid, 'effect', { src: sourceOf(ctx, ctx.link?.targets.includes(uid) ?? false) });
}
/** Negate the effects of a face-up card (until the end of this turn by default). */
export function negateCardEffects(ctx: Ctx, uid: string, until: 'turn' | 'field' = 'turn', untilTurn?: number): boolean {
  const c = ctx.s.cards[uid];
  if (!c || !isOnField(c) || !c.faceUp) return false;
  if (!canAffect(ctx, uid)) { log(ctx.s, `${currentName(ctx.s, uid)} is unaffected`); return false; }
  c.negated = until;
  if (untilTurn !== undefined) c.negatedUntilTurn = untilTurn;
  emit(ctx.s, { t: 'negateCard', uid, by: getCard(ctx.card.cardId).name });
  log(ctx.s, `${currentName(ctx.s, uid)}'s effects are negated${until === 'turn' ? ' until the end of this turn' : ''}`);
  return true;
}
/** Set a Spell/Trap (from Deck, GY, hand…) to the player's Spell & Trap Zone (Field Spells to the Field Zone). */
export function setCard(ctx: Ctx, uid: string, opts2: { canActivateThisTurn?: boolean; player?: PlayerId } = {}): boolean {
  const s = ctx.s;
  const player = opts2.player ?? ctx.player;
  const d = data(s, uid);
  if (!(d.cardType === 'spell' && d.spellKind === 'field') && freeSpellTrapZones(s, player) === 0) { log(s, 'No free Spell & Trap Zone to Set a card'); return false; }
  const c = s.cards[uid];
  const from = c.loc.zone;
  c.controller = player;
  placeSpellTrap(s, uid, false);
  c.setTurn = s.turn;
  if (opts2.canActivateThisTurn) c.canActivateSetTurn = s.turn;
  emit(s, { t: 'set', uid, player, zone: c.loc.zone, byEffect: true });
  log(s, `Set ${d.name} from the ${from === 'deck' ? 'Deck' : from === 'gy' ? 'GY' : from}${opts2.canActivateThisTurn ? ' (it can be activated this turn)' : ''}`);
  return true;
}
/** "Set 1 … from your Deck". */
export function setFromDeck(ctx: Ctx, f: Filter, title: string, opts2: { optional?: boolean; canActivateThisTurn?: boolean } = {}): string | null {
  const { s, player } = ctx;
  const cands = uniqueByCard(s, listCards(s, player, 'deck', f));
  if (!cands.length) { log(s, `No card to Set for: ${title}`); return null; }
  if (freeSpellTrapZones(s, player) === 0 && !cands.some((u) => data(s, u).spellKind === 'field')) { log(s, 'No free Spell & Trap Zone'); return null; }
  const options = opts(s, cands);
  if (opts2.optional) options.push({ label: 'Do not Set', value: null });
  const uid = ctx.choose<string | null>(title, options);
  if (!uid) return null;
  return setCard(ctx, uid, { canActivateThisTurn: opts2.canActivateThisTurn }) ? uid : null;
}
export function oppFaceUpMonsters(s: GameState, me: PlayerId) { return faceUpMonsters(s, other(me)); }
export function oppMonsters(s: GameState, me: PlayerId) { return fieldMonsters(s, other(me)); }
export function oppCards(s: GameState, me: PlayerId) { return allFieldCards(s, other(me)); }
/** Face-up cards on the whole field (monsters, Spells/Traps, Field Spells, Pendulum Scales). */
export function faceUpCardsOnField(s: GameState): string[] {
  const out: string[] = [];
  for (const p of [0, 1] as PlayerId[]) for (const c of allFieldCards(s, p)) if (c.faceUp) out.push(c.uid);
  return out;
}
/** Set cards (face-down) a player controls. */
export function setCardsControlled(s: GameState, p: PlayerId): string[] {
  return allFieldCards(s, p).filter((c) => !c.faceUp).map((c) => c.uid);
}
export function hasTrapInGY(s: GameState, p: PlayerId): boolean { return s.players[p].gy.some((u) => getCard(s.cards[u].cardId).cardType === 'trap'); }
export function monstersInGY(s: GameState, p: PlayerId): string[] { return s.players[p].gy.filter((u) => getCard(s.cards[u].cardId).cardType === 'monster'); }

/** Create a Token instance (not yet placed). */
export function newToken(s: GameState, id: string, owner: PlayerId): string {
  const c = newInstance(s, id, owner, { zone: 'mmz', index: -1 });
  return c.uid;
}
/**
 * Special Summon a Token (card data id, e.g. 'mech-beast-token') by this effect, to your field or — `toOpponent` — to your
 * opponent's field ("Special Summon 1 Mech Beast Token to your opponent's field"). You are the Summoning player (your
 * restrictions apply, the Summon counts as yours); the Token is controlled by the player whose field it is on.
 * Returns the Token's uid, or null if it could not be Summoned (no free Main Monster Zone, or a restriction).
 */
export function specialSummonToken(ctx: Ctx, tokenId: string, o: { toOpponent?: boolean; position?: 'attack' | 'defense'; atk?: number; def?: number } = {}): string | null {
  const s = ctx.s;
  const summoner = ctx.player;
  const field = o.toOpponent ? other(summoner) : summoner;
  const name = getCard(tokenId).name;
  const why = summonForbidden(s, summoner, tokenId, 'special', true);
  if (why) { log(s, `${name} cannot be Special Summoned: ${why}`); return null; }
  const zones = freeMainZones(s, field);
  if (!zones.length) { log(s, `No free Main Monster Zone for ${name}`); return null; }
  const zone = zones.length === 1 ? zones[0] : ctx.choose<Location>(`${name}: choose a Main Monster Zone${o.toOpponent ? " on your opponent's field" : ''}`, zones.map((z) => ({ label: zoneLabel(z), value: z })));
  const uid = newToken(s, tokenId, field);
  const c = s.cards[uid];
  if (o.atk !== undefined) c.baseAtk = o.atk;
  if (o.def !== undefined) c.baseDef = o.def;
  placeMonster(s, uid, zone, o.position ?? 'attack', true);
  markSummon(s, uid, 'special', summoner, 'mmz');
  log(s, `Special Summon ${name}${o.toOpponent ? " to your opponent's field" : ''}`);
  return uid;
}
export function playerName(p: PlayerId): string { return p === 0 ? 'You' : 'Opponent'; }
export { inMonsterZone };

/**
 * "Change it to face-down Defense Position" (Book of Moon, Castel). A face-down monster is treated as a new card for the
 * effects applied to it: negation, ATK/DEF changes and timed protections end, and it cannot be Flip Summoned this turn
 * (engine reading: RULES_SCOPE §4). Link Monsters cannot be face-down. Returns false if nothing changed.
 */
export function changeToFaceDown(ctx: Ctx, uid: string): boolean {
  const s = ctx.s;
  const c = s.cards[uid];
  if (!c || !inMonsterZone(c) || !c.faceUp) return false;
  if (data(s, uid).monsterKind === 'link') { log(s, `${currentName(s, uid)} is a Link Monster: it cannot be changed to face-down`); return false; }
  if (!canAffect(ctx, uid)) { log(s, `${currentName(s, uid)} is unaffected`); return false; }
  c.faceUp = false; c.position = 'defense';
  c.negated = undefined; c.negatedUntilTurn = undefined; c.atkMod = 0; c.defMod = undefined; c.permAtkMod = undefined; c.levelMods = undefined;
  c.softOpt = []; c.treatedAsName = undefined;
  c.mem = { positionChangedTurn: s.turn };
  log(s, `${getCard(c.cardId).name} is changed to face-down Defense Position`);
  return true;
}
/** Can this monster be changed to face-down Defense Position (face-up, in a Monster Zone, not a Link Monster)? */
export function canBeFaceDown(s: GameState, uid: string): boolean {
  const c = s.cards[uid];
  return !!c && inMonsterZone(c) && c.faceUp && data(s, uid).monsterKind !== 'link';
}
/** Index of the first event of the current turn (its Draw Phase). */
export function turnStart(s: GameState): number {
  for (let i = s.events.length - 1; i >= 0; i--) { const e = s.events[i]; if (e.t === 'phase' && e.turn !== s.turn) return i + 1; }
  return 0;
}
/** Every Normal Monster Card name in the card pool (declare-a-name choices). */
export function allNormalMonsterNames(): string[] {
  return [...new Set(allCards().filter((d) => d.cardType === 'monster' && d.monsterKind === 'normal').map((d) => d.name))].sort();
}
/** Every Monster Card name in the card pool (declare-a-name choices). */
export function allMonsterNames(): string[] {
  return [...new Set(allCards().filter((d) => d.cardType === 'monster' && d.monsterKind !== 'token').map((d) => d.name))].sort();
}
/**
 * Declare a card name: the names that make sense come first (`preferred`, e.g. Normal Monsters you can actually Summon),
 * then every other legal name of the pool (`all`), so any legal name can be declared.
 */
export function declareName(ctx: Ctx, title: string, preferred: string[], all: string[], groups: [string, string] = ['useful now', 'any other name']): string {
  const pref = [...new Set(preferred)];
  const rest = all.filter((n) => !pref.includes(n));
  const options: PromptOption[] = [...pref.map((n) => ({ label: n, value: n, group: groups[0] })), ...rest.map((n) => ({ label: n, value: n, group: groups[1] }))];
  return ctx.choose<string>(title, options);
}
