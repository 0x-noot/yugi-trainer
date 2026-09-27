/**
 * Continuous effects ("static abilities"): effects that are not activated but apply while their card is face-up in a
 * location — name changes, ATK modifiers, destruction/targeting protection, activation or Summon restrictions,
 * permissions ("you can activate 1 Trap Card the turn it was Set"), bookkeeping hooks (Inspector Boarder counts).
 *
 * Card modules register them with `registerContinuous([...])`; the engine queries them through the functions below.
 * Negation: a continuous effect stops applying while its card's effects are negated (card.negated), unless
 * `unnegatable` is set; Spell/Trap continuous effects are also switched off by Infinite Impermanence's column rider.
 */
import { getCard } from '../cards';
import type { CardInstance, ChainLink, GameState, PlayerId, SummonKind } from './types';
import type { EffectDef } from './effects/types';

/** Who/what is trying to affect a card. */
export interface SourceInfo {
  player: PlayerId;
  uid?: string;
  cardId?: string;
  /** an activated effect (vs a continuous effect or a rule) */
  activated: boolean;
  /** the effect targets the card */
  targets: boolean;
  cardType?: 'monster' | 'spell' | 'trap';
  monsterEffect?: boolean;
  link?: ChainLink;
}

export interface ContinuousDef {
  id: string;
  cardId: string;
  /** Where the card must be. Default 'field' (face-up on the field, Monster/Spell/Trap/Field/Pendulum Zone). */
  where?: 'field' | 'gy' | 'hand' | 'banished' | 'monsterZone' | 'spellTrapZone' | 'fieldZone';
  /** Applies even while the card is face-down (rare). */
  faceDownToo?: boolean;
  /** Additional condition ("While you control "Temple of the Kings""). */
  active?: (s: GameState, self: CardInstance) => boolean;
  /** "This effect cannot be negated." */
  unnegatable?: boolean;
  /** Text shown in the Library / explain panels. */
  label?: string;
  /** Name of THIS card while the effect applies. */
  nameOf?: (s: GameState, self: CardInstance) => string | undefined;
  atkMod?: (s: GameState, self: CardInstance, target: CardInstance) => number;
  defMod?: (s: GameState, self: CardInstance, target: CardInstance) => number;
  cannotBeDestroyed?: (s: GameState, self: CardInstance, target: CardInstance, by: 'battle' | 'effect', src?: SourceInfo) => boolean;
  cannotBeTargeted?: (s: GameState, self: CardInstance, target: CardInstance, src: SourceInfo) => boolean;
  unaffected?: (s: GameState, self: CardInstance, target: CardInstance, src: SourceInfo) => boolean;
  /** Return a reason string to forbid `player` from activating `eff` of `card`. */
  forbidActivation?: (s: GameState, self: CardInstance, player: PlayerId, card: CardInstance, eff: EffectDef) => string | null;
  /** Return a reason string to forbid `player` from Summoning `cardId` this way. */
  forbidSummon?: (s: GameState, self: CardInstance, player: PlayerId, cardId: string, kind: SummonKind) => string | null;
  /** Temple of the Kings: "You can activate 1 Trap Card the turn it was Set." Return true if it grants permission now. */
  allowSetTurnActivation?: (s: GameState, self: CardInstance, player: PlayerId, trap: CardInstance) => boolean;
  /** Called when the permission above is used. */
  consumeSetTurnActivation?: (s: GameState, self: CardInstance, player: PlayerId) => void;
  /** Bookkeeping: called for every activation while this effect applies (even when the effect itself is negated? no). */
  onActivation?: (s: GameState, self: CardInstance, link: ChainLink) => void;
  /** Negate a Chain Link when it resolves (Bagooska in Defense Position). */
  negateAtResolution?: (s: GameState, self: CardInstance, link: ChainLink) => boolean;
  /** Neither monster is destroyed by this battle (Silhouhatte Rabbit). */
  noBattleDestruction?: (s: GameState, self: CardInstance, attacker: CardInstance, target: CardInstance) => boolean;
  /** State-based effect applied after every action (Bagooska: change all face-up monsters to Defense Position). */
  stateEffect?: (s: GameState, self: CardInstance) => void;
}

export const continuousRegistry = new Map<string, ContinuousDef[]>();
export function registerContinuous(defs: ContinuousDef[]) {
  for (const d of defs) {
    const list = continuousRegistry.get(d.cardId) ?? [];
    if (!list.some((x) => x.id === d.id)) list.push(d);
    continuousRegistry.set(d.cardId, list);
  }
}
export function continuousOf(cardId: string): ContinuousDef[] { return continuousRegistry.get(cardId) ?? []; }

/** Summon conditions printed on the card itself ("Cannot be Normal or Special Summoned if you control a monster"). */
export type SummonCondition = (s: GameState, player: PlayerId, cardId: string, kind: SummonKind, byEffect: boolean) => string | null;
export const summonConditions = new Map<string, SummonCondition>();
export function registerSummonCondition(cardId: string, fn: SummonCondition) { summonConditions.set(cardId, fn); }

// ---------------------------------------------------------------------------------------------------------------
function inZoneFor(def: ContinuousDef, c: CardInstance): boolean {
  const z = c.loc.zone;
  const onField = (z === 'mmz' || z === 'emz' || z === 'stz' || z === 'field' || z === 'pzone') && c.loc.index !== -1;
  switch (def.where ?? 'field') {
    case 'field': return onField && (c.faceUp || !!def.faceDownToo);
    case 'monsterZone': return (z === 'mmz' || z === 'emz') && c.loc.index !== -1 && c.faceUp;
    case 'spellTrapZone': return z === 'stz' && c.faceUp;
    case 'fieldZone': return z === 'field' && c.faceUp;
    case 'gy': return z === 'gy';
    case 'hand': return z === 'hand';
    case 'banished': return z === 'banished' && c.faceUp;
  }
}
function columnNegated(s: GameState, c: CardInstance): boolean {
  if (!s.columnNegations.length) return false;
  if (!(c.loc.zone === 'stz' || c.loc.zone === 'pzone')) return false;
  const d = getCard(c.cardId);
  if (d.cardType === 'monster' && c.loc.zone !== 'pzone') return false;
  const idx = c.loc.zone === 'pzone' ? (c.loc.index === 0 ? 0 : 4) : c.loc.index!;
  const col = c.controller === 0 ? idx : 4 - idx;
  return s.columnNegations.some((n) => n.col === col && n.turn === s.turn && n.except !== c.uid);
}
export function effectsNegated(s: GameState, c: CardInstance): boolean {
  if (c.negated) return true;
  return columnNegated(s, c);
}
/** Every continuous effect that currently applies. */
export function activeContinuous(s: GameState): { def: ContinuousDef; card: CardInstance }[] {
  const out: { def: ContinuousDef; card: CardInstance }[] = [];
  if (continuousRegistry.size === 0) return out;
  for (const uid in s.cards) {
    const c = s.cards[uid];
    const defs = continuousRegistry.get(c.cardId);
    if (!defs) continue;
    for (const def of defs) {
      if (!inZoneFor(def, c)) continue;
      if (!def.unnegatable && effectsNegated(s, c)) continue;
      if (def.active && !def.active(s, c)) continue;
      out.push({ def, card: c });
    }
  }
  return out;
}

export function continuousNameOf(s: GameState, c: CardInstance): string | undefined {
  const defs = continuousRegistry.get(c.cardId);
  if (!defs) return undefined;
  for (const def of defs) {
    if (!def.nameOf) continue;
    if (!inZoneFor(def, c)) continue;
    if (!def.unnegatable && effectsNegated(s, c)) continue;
    const n = def.nameOf(s, c);
    if (n) return n;
  }
  return undefined;
}
function isFaceUpMonster(c: CardInstance): boolean { return (c.loc.zone === 'mmz' || c.loc.zone === 'emz') && c.loc.index !== -1 && c.faceUp; }
export function continuousAtkMod(s: GameState, target: CardInstance): number {
  if (!isFaceUpMonster(target)) return 0;
  let n = 0;
  for (const { def, card } of activeContinuous(s)) if (def.atkMod) n += def.atkMod(s, card, target);
  return n;
}
export function continuousDefMod(s: GameState, target: CardInstance): number {
  if (!isFaceUpMonster(target)) return 0;
  let n = 0;
  for (const { def, card } of activeContinuous(s)) if (def.defMod) n += def.defMod(s, card, target);
  return n;
}
export function cannotBeDestroyed(s: GameState, target: CardInstance, by: 'battle' | 'effect', src?: SourceInfo): boolean {
  if (by === 'effect' && target.protectedThisTurn) return true;
  if (by === 'effect' && target.mem?.immuneToOppDestroy && src && src.player !== target.controller) return true;
  for (const { def, card } of activeContinuous(s)) if (def.cannotBeDestroyed && def.cannotBeDestroyed(s, card, target, by, src)) return true;
  return false;
}
export function cannotBeTargeted(s: GameState, target: CardInstance, src: SourceInfo): boolean {
  for (const { def, card } of activeContinuous(s)) if (def.cannotBeTargeted && def.cannotBeTargeted(s, card, target, src)) return true;
  return false;
}
export function isUnaffected(s: GameState, target: CardInstance, src: SourceInfo): boolean {
  for (const { def, card } of activeContinuous(s)) if (def.unaffected && def.unaffected(s, card, target, src)) return true;
  return false;
}
export function activationForbidden(s: GameState, player: PlayerId, c: CardInstance, eff: EffectDef): string | null {
  for (const { def, card } of activeContinuous(s)) {
    if (!def.forbidActivation) continue;
    const why = def.forbidActivation(s, card, player, c, eff);
    if (why) return why;
  }
  return null;
}
export function summonForbidden(s: GameState, player: PlayerId, cardId: string, kind: SummonKind, byEffect: boolean): string | null {
  const own = summonConditions.get(cardId);
  if (own) { const why = own(s, player, cardId, kind, byEffect); if (why) return why; }
  const f = s.players[player].flags;
  if (f.noSummonTurn === s.turn) return 'You cannot Summon monsters for the rest of this turn';
  for (const { def, card } of activeContinuous(s)) {
    if (!def.forbidSummon) continue;
    const why = def.forbidSummon(s, card, player, cardId, kind);
    if (why) return why;
  }
  return null;
}
export function setTurnPermission(s: GameState, player: PlayerId, trap: CardInstance): { source: CardInstance; def: ContinuousDef } | null {
  for (const { def, card } of activeContinuous(s)) if (def.allowSetTurnActivation && def.allowSetTurnActivation(s, card, player, trap)) return { source: card, def };
  return null;
}
export function notifyActivation(s: GameState, link: ChainLink) {
  for (const { def, card } of activeContinuous(s)) if (def.onActivation) def.onActivation(s, card, link);
}
export function negatedAtResolution(s: GameState, link: ChainLink): string | null {
  for (const { def, card } of activeContinuous(s)) if (def.negateAtResolution && def.negateAtResolution(s, card, link)) return getCard(card.cardId).name;
  return null;
}
export function noBattleDestruction(s: GameState, attacker: CardInstance, target: CardInstance): boolean {
  for (const { def, card } of activeContinuous(s)) if (def.noBattleDestruction && def.noBattleDestruction(s, card, attacker, target)) return true;
  return false;
}
export function applyStateEffects(s: GameState) {
  for (const { def, card } of activeContinuous(s)) if (def.stateEffect) def.stateEffect(s, card);
}
