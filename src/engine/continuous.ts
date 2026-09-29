/**
 * Continuous effects ("static abilities"): effects that are not activated but apply while their card is face-up in a
 * location — name changes, ATK modifiers, destruction/targeting protection, activation or Summon restrictions,
 * permissions ("you can activate 1 Trap Card the turn it was Set"), bookkeeping hooks (activation counters), Tribute bans
 * (Mask of Restrict) and rule hooks that run whether or not a card is on the field (Call of the Haunted's links).
 *
 * Card modules register them with `registerContinuous([...])`; the engine queries them through the functions below.
 * Negation: a continuous effect stops applying while its card's effects are negated (card.negated), unless
 * `unnegatable` is set; Spell/Trap continuous effects are also switched off by Infinite Impermanence's column rider.
 */
import { getCard } from '../cards';
import type { CardInstance, ChainLink, GameState, PlayerId, PlayerRestriction, SummonKind, ZoneKind } from './types';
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
  /** Additional condition ("While you control …"). */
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
  /** "… cannot be banished by your opponent's card effects" (Magician of Dark Chaos - Black Chaos). Checked by `banish()` for cards on the field. */
  cannotBeBanished?: (s: GameState, self: CardInstance, target: CardInstance, src: SourceInfo) => boolean;
  /** Level modifier for a face-up monster on the field ("The Levels of monsters your opponent controls are increased by 2"). */
  levelMod?: (s: GameState, self: CardInstance, target: CardInstance) => number;
  /** "The activation of … cannot be negated" (Magical Meltdown): return true to protect this Chain Link's activation. */
  protectActivation?: (s: GameState, self: CardInstance, link: ChainLink) => boolean;
  /**
   * Attack restrictions ("cannot declare attacks, except with …", "cannot attack, except to attack X"): return a reason to
   * forbid `attacker` from attacking `target` (null = a direct attack). Checked by `attack()` and the attack moves.
   */
  forbidAttack?: (s: GameState, self: CardInstance, attacker: CardInstance, target: CardInstance | null) => string | null;
  unaffected?: (s: GameState, self: CardInstance, target: CardInstance, src: SourceInfo) => boolean;
  /** Return a reason string to forbid `player` from activating `eff` of `card`. */
  forbidActivation?: (s: GameState, self: CardInstance, player: PlayerId, card: CardInstance, eff: EffectDef) => string | null;
  /** Return a reason string to forbid `player` from Summoning `cardId` this way. */
  forbidSummon?: (s: GameState, self: CardInstance, player: PlayerId, cardId: string, kind: SummonKind) => string | null;
  /** "You can activate 1 Trap Card the turn it was Set." Return true if it grants permission now. */
  allowSetTurnActivation?: (s: GameState, self: CardInstance, player: PlayerId, trap: CardInstance) => boolean;
  /** Called when the permission above is used. */
  consumeSetTurnActivation?: (s: GameState, self: CardInstance, player: PlayerId) => void;
  /** Bookkeeping: called for every activation while this effect applies (even when the effect itself is negated? no). */
  onActivation?: (s: GameState, self: CardInstance, link: ChainLink) => void;
  /** Negate a Chain Link when it resolves (Bagooska in Defense Position). */
  negateAtResolution?: (s: GameState, self: CardInstance, link: ChainLink) => boolean;
  /** Neither monster is destroyed by this battle (a generic battle hook). */
  noBattleDestruction?: (s: GameState, self: CardInstance, attacker: CardInstance, target: CardInstance) => boolean;
  /** State-based effect applied after every action (Bagooska: change all face-up monsters to Defense Position). */
  stateEffect?: (s: GameState, self: CardInstance) => void;
  /** "Neither player can Tribute cards" (Mask of Restrict): return true to forbid `player` from Tributing (costs, Tribute Summons, Ritual Tributes, effects). */
  forbidTribute?: (s: GameState, self: CardInstance, player: PlayerId) => boolean;
}

export const continuousRegistry = new Map<string, ContinuousDef[]>();
/** Card ids that carry at least one `levelMod` (fast path for `levelOf`). */
const levelModCards = new Set<string>();
export function registerContinuous(defs: ContinuousDef[]) {
  for (const d of defs) {
    const list = continuousRegistry.get(d.cardId) ?? [];
    if (!list.some((x) => x.id === d.id)) list.push(d);
    continuousRegistry.set(d.cardId, list);
    if (d.levelMod) levelModCards.add(d.cardId);
  }
  candidateCache = new WeakMap();
}
export function continuousOf(cardId: string): ContinuousDef[] { return continuousRegistry.get(cardId) ?? []; }
/** Remove one continuous effect (tests that register a temporary effect clean up with this). */
export function unregisterContinuous(cardId: string, id: string) {
  const list = (continuousRegistry.get(cardId) ?? []).filter((d) => d.id !== id);
  if (list.length) continuousRegistry.set(cardId, list); else continuousRegistry.delete(cardId);
  if (!list.some((d) => d.levelMod)) levelModCards.delete(cardId);
  candidateCache = new WeakMap();
}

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
/**
 * Uids of the cards that have continuous effects at all. Card ids never change and new instances (Tokens) always bump
 * `nextUid`, so the list is cached per `cards` object and `nextUid` (the engine copies `cards` on every command).
 */
let candidateCache = new WeakMap<object, { nextUid: number; uids: string[] }>();
function candidates(s: GameState): string[] {
  const hit = candidateCache.get(s.cards);
  if (hit && hit.nextUid === s.nextUid) return hit.uids;
  const uids: string[] = [];
  for (const uid in s.cards) if (continuousRegistry.has(s.cards[uid].cardId)) uids.push(uid);
  candidateCache.set(s.cards, { nextUid: s.nextUid, uids });
  return uids;
}
/** Every continuous effect that currently applies. */
export function activeContinuous(s: GameState): { def: ContinuousDef; card: CardInstance }[] {
  const out: { def: ContinuousDef; card: CardInstance }[] = [];
  if (continuousRegistry.size === 0) return out;
  for (const uid of candidates(s)) {
    const c = s.cards[uid];
    if (!c) continue;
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
/**
 * Per-card timed modifiers applied by resolved effects ("until the end of your opponent's turn, it gains 1000 ATK/DEF and
 * cannot be destroyed by card effects" — Eldlich; "cannot be destroyed by battle until the end of your opponent's turn" —
 * Primite Roar). Stored on the card (`mem.timed`), so they end when it leaves the field or is flipped face-down.
 */
export interface TimedMod { atk?: number; def?: number; noEffectDestroy?: boolean; noBattleDestroy?: boolean; untilTurn: number; by?: string }
export function addTimedMod(s: GameState, target: CardInstance, mod: TimedMod) {
  const list = ((target.mem?.timed as TimedMod[] | undefined) ?? []).slice();
  list.push(mod);
  target.mem = { ...(target.mem ?? {}), timed: list };
  void s;
}
function timedMods(s: GameState, target: CardInstance): TimedMod[] {
  const list = target.mem?.timed as TimedMod[] | undefined;
  if (!list) return [];
  return list.filter((m) => m.untilTurn >= s.turn);
}
export function continuousAtkMod(s: GameState, target: CardInstance): number {
  if (!isFaceUpMonster(target)) return 0;
  let n = 0;
  for (const m of timedMods(s, target)) n += m.atk ?? 0;
  for (const { def, card } of activeContinuous(s)) if (def.atkMod) n += def.atkMod(s, card, target);
  return n;
}
export function continuousDefMod(s: GameState, target: CardInstance): number {
  if (!isFaceUpMonster(target)) return 0;
  let n = 0;
  for (const m of timedMods(s, target)) n += m.def ?? 0;
  for (const { def, card } of activeContinuous(s)) if (def.defMod) n += def.defMod(s, card, target);
  return n;
}
export function cannotBeDestroyed(s: GameState, target: CardInstance, by: 'battle' | 'effect', src?: SourceInfo): boolean {
  if (by === 'effect' && target.protectedThisTurn) return true;
  if (by === 'effect' && target.mem?.immuneToOppDestroy && src && src.player !== target.controller) return true;
  if (target.mem?.timed && isFaceUpMonster(target) && timedMods(s, target).some((m) => (by === 'effect' ? m.noEffectDestroy : m.noBattleDestroy))) return true;
  for (const { def, card } of activeContinuous(s)) if (def.cannotBeDestroyed && def.cannotBeDestroyed(s, card, target, by, src)) return true;
  return false;
}
export function cannotBeTargeted(s: GameState, target: CardInstance, src: SourceInfo): boolean {
  for (const { def, card } of activeContinuous(s)) if (def.cannotBeTargeted && def.cannotBeTargeted(s, card, target, src)) return true;
  return false;
}
/** Is `target` protected from being banished by `src` (a card effect)? */
export function cannotBeBanished(s: GameState, target: CardInstance, src: SourceInfo): boolean {
  for (const { def, card } of activeContinuous(s)) if (def.cannotBeBanished && def.cannotBeBanished(s, card, target, src)) return true;
  return false;
}
/** Sum of the continuous Level modifiers that apply to a face-up monster on the field. */
export function continuousLevelMod(s: GameState, target: CardInstance): number {
  if (levelModCards.size === 0 || !isFaceUpMonster(target)) return 0;
  let n = 0;
  for (const uid of candidates(s)) {
    const c = s.cards[uid];
    if (!c || !levelModCards.has(c.cardId)) continue;
    for (const def of continuousRegistry.get(c.cardId)!) {
      if (!def.levelMod || !inZoneFor(def, c)) continue;
      if (!def.unnegatable && effectsNegated(s, c)) continue;
      if (def.active && !def.active(s, c)) continue;
      n += def.levelMod(s, c, target);
    }
  }
  return n;
}
/** Is the activation of this Chain Link protected by a continuous effect ("cannot be negated")? Returns the protecting card's name. */
export function activationProtectedBy(s: GameState, link: ChainLink): string | null {
  for (const { def, card } of activeContinuous(s)) if (def.protectActivation && def.protectActivation(s, card, link)) return getCard(card.cardId).name;
  return null;
}
export function isUnaffected(s: GameState, target: CardInstance, src: SourceInfo): boolean {
  for (const { def, card } of activeContinuous(s)) if (def.unaffected && def.unaffected(s, card, target, src)) return true;
  return false;
}
// ---------------------------------------------------------------------------------------------------------------
// Player-level restrictions ("for the rest of this turn, you cannot Special Summon, except Tuners")
// ---------------------------------------------------------------------------------------------------------------
export interface RestrictionDef {
  id: string;
  /** Default text (log / explain panels). */
  label?: string;
  /** Return a reason to forbid `player` from Summoning `cardId` this way (`from`: where it comes from, when known). */
  forbidSummon?: (s: GameState, player: PlayerId, cardId: string, kind: SummonKind, r: PlayerRestriction, from?: ZoneKind) => string | null;
  /** Return a reason to forbid `player` from activating `eff` of `card`. */
  forbidActivation?: (s: GameState, player: PlayerId, card: CardInstance, eff: EffectDef, r: PlayerRestriction) => string | null;
  /** Return a reason to forbid `player`'s `attacker` from attacking `target` (null = directly). */
  forbidAttack?: (s: GameState, player: PlayerId, attacker: CardInstance, target: CardInstance | null, r: PlayerRestriction) => string | null;
}
export const restrictionRegistry = new Map<string, RestrictionDef>();
/** Register the rule of a player restriction once (module level). Apply it to a player with `addRestriction`. */
export function registerRestriction(def: RestrictionDef) { restrictionRegistry.set(def.id, def); }
/**
 * Apply a registered restriction to `player` until the end of turn `untilTurn` (default: this turn). Stored as data in
 * `flags.restrictions`, so it does not depend on any card staying on the field (a restriction is not an effect of a card
 * on the field and cannot be negated). Re-applying the same id extends it.
 */
export function addRestriction(s: GameState, player: PlayerId, id: string, opts: { untilTurn?: number; data?: Record<string, unknown>; label?: string } = {}): void {
  if (!restrictionRegistry.has(id)) throw new Error(`Unknown restriction ${id}`);
  const f = s.players[player].flags;
  const list = (f.restrictions ?? []).slice();
  const untilTurn = opts.untilTurn ?? s.turn;
  const i = list.findIndex((r) => r.id === id);
  const r: PlayerRestriction = { id, untilTurn: i >= 0 ? Math.max(untilTurn, list[i].untilTurn) : untilTurn, ...(opts.data ? { data: opts.data } : {}), ...(opts.label ? { label: opts.label } : {}) };
  if (i >= 0) list[i] = r; else list.push(r);
  f.restrictions = list;
}
/** The restrictions that apply to `player` right now. */
export function activeRestrictions(s: GameState, player: PlayerId): PlayerRestriction[] {
  return (s.players[player].flags.restrictions ?? []).filter((r) => r.untilTurn >= s.turn);
}
export function hasRestriction(s: GameState, player: PlayerId, id: string): boolean { return activeRestrictions(s, player).some((r) => r.id === id); }

export function activationForbidden(s: GameState, player: PlayerId, c: CardInstance, eff: EffectDef): string | null {
  for (const r of activeRestrictions(s, player)) {
    const def = restrictionRegistry.get(r.id);
    const why = def?.forbidActivation?.(s, player, c, eff, r);
    if (why) return why;
  }
  for (const { def, card } of activeContinuous(s)) {
    if (!def.forbidActivation) continue;
    const why = def.forbidActivation(s, card, player, c, eff);
    if (why) return why;
  }
  return null;
}
export function summonForbidden(s: GameState, player: PlayerId, cardId: string, kind: SummonKind, byEffect: boolean, from?: ZoneKind): string | null {
  const own = summonConditions.get(cardId);
  if (own) { const why = own(s, player, cardId, kind, byEffect); if (why) return why; }
  const f = s.players[player].flags;
  if (f.noSummonTurn === s.turn) return 'You cannot Summon monsters for the rest of this turn';
  for (const r of activeRestrictions(s, player)) {
    const def = restrictionRegistry.get(r.id);
    const why = def?.forbidSummon?.(s, player, cardId, kind, r, from);
    if (why) return why;
  }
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
export function attackForbidden(s: GameState, attacker: CardInstance, target: CardInstance | null): string | null {
  for (const r of activeRestrictions(s, attacker.controller)) {
    const why = restrictionRegistry.get(r.id)?.forbidAttack?.(s, attacker.controller, attacker, target, r);
    if (why) return why;
  }
  for (const { def, card } of activeContinuous(s)) {
    if (!def.forbidAttack) continue;
    const why = def.forbidAttack(s, card, attacker, target);
    if (why) return why;
  }
  return null;
}
export function noBattleDestruction(s: GameState, attacker: CardInstance, target: CardInstance): boolean {
  for (const { def, card } of activeContinuous(s)) if (def.noBattleDestruction && def.noBattleDestruction(s, card, attacker, target)) return true;
  return false;
}
/**
 * Rule hooks run after every action and after each Chain Link resolves, whether or not a card is on the field ("When this
 * card leaves the field, destroy that monster. When that monster is destroyed, destroy this card." — Call of the Haunted).
 */
const stateHooks = new Map<string, (s: GameState) => void>();
export function registerStateHook(id: string, fn: (s: GameState) => void) { stateHooks.set(id, fn); }
export function runStateHooks(s: GameState) { for (const fn of stateHooks.values()) fn(s); }
/** Can `player` not Tribute cards right now (Mask of Restrict)? */
export function tributeForbidden(s: GameState, player: PlayerId): boolean {
  for (const { def, card } of activeContinuous(s)) if (def.forbidTribute && def.forbidTribute(s, card, player)) return true;
  return false;
}
export function applyStateEffects(s: GameState) {
  runStateHooks(s);
  for (const { def, card } of activeContinuous(s)) if (def.stateEffect) def.stateEffect(s, card);
}
