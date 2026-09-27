import type { CardInstance, ChainLink, EffectTag, GameEvent, GameState, Location, PlayerId, Prompt, PromptOption, ZoneKind } from '../types';

/**
 * ignition: Spell Speed 1, your Main Phase, open game state ("You can …").
 * trigger:  activates when its event happens (queued SEGOC-style); `armed` triggers fire on an activation and are chained at once.
 * quick:    Spell Speed 2 monster/field effect ("(Quick Effect)", "When … is activated: You can …").
 * spell:    activation of a Spell CARD (Normal/Quick-Play/Continuous/Field/Ritual/Equip) from hand or Set.
 * trap:     activation of a Trap CARD from Set (or from the hand when the card allows it).
 * pendulum: Pendulum Effect of a card in the Pendulum Zone (Spell Speed 1 unless stated).
 */
export type EffectKind = 'ignition' | 'trigger' | 'quick' | 'spell' | 'trap' | 'pendulum';
export type FromZone = 'hand' | 'field' | 'gy' | 'pzone' | 'extra' | 'banished' | 'set' | 'deck';

export class NeedDecision { constructor(public prompt: Prompt) {} }
export class IllegalChoice extends Error { constructor(message: string) { super(message); this.name = 'IllegalChoice'; } }

export interface ChoiceStream { choices: unknown[]; i: number; keyCounter: number }

export interface Ctx {
  s: GameState;
  player: PlayerId;
  card: CardInstance;
  link?: ChainLink;
  stream: ChoiceStream;
  /** Events of the trigger batch (for trigger effects) */
  batch: GameEvent[];
  choose<T = unknown>(title: string, options: PromptOption[], opts?: { cancelable?: boolean; player?: PlayerId }): T;
  chooseMany<T = unknown>(title: string, options: PromptOption[], min: number, max: number, opts?: { player?: PlayerId }): T[];
  chooseZone(opts: { fromExtra: boolean; needsLink: boolean; player?: PlayerId; mainOnly?: boolean }): Location;
  data: Record<string, unknown>;
}

export interface EffectDef {
  id: string;
  cardId: string;
  label: string;
  kind: EffectKind;
  from: FromZone[];
  /** hard = "You can only use this effect of <name> once per turn" (per player, per name); soft = "Once per turn" (per card). */
  opt: 'hard' | 'soft' | 'none';
  /** Share a hard OPT between effects ("You can only use 1 of these effects …"). */
  optKey?: string;
  /** "You can only activate 1 <name> per turn." (card activations) */
  oncePerTurnCard?: boolean;
  /** Tags describe what the effect INCLUDES (Ash, Dominus Purge/Impulse, Solemn Warning, Ghost Belle read them). */
  tags: EffectTag[] | ((ctx: Ctx) => EffectTag[]);
  speed: 1 | 2 | 3;
  mandatory?: boolean;
  phases?: ('main1' | 'main2' | 'battle' | 'standby' | 'draw' | 'end')[];
  oppTurnOnly?: boolean;
  ownTurnOnly?: boolean;
  trigger?: (ev: GameEvent, card: CardInstance, s: GameState) => boolean;
  /** Trigger that fires on an activation event and is chained immediately (stays usable for the rest of that Chain). */
  armed?: boolean;
  /** Can be activated in the Summon-negation window ("When a monster would be Summoned"). */
  negatesSummon?: boolean;
  condition?: (s: GameState, card: CardInstance, player: PlayerId) => boolean;
  /** The card's own permission to be activated the turn it was Set (Solemn Accusation: "by revealing 1 other face-down Trap").
   *  When used, `link.data.setTurnSelf` is true during activate() so the effect can pay the reveal. */
  setTurnActivation?: (s: GameState, card: CardInstance, player: PlayerId) => boolean;
  /** Costs, targets, choices made at activation. Throw IllegalChoice if impossible. */
  activate?: (ctx: Ctx) => void;
  resolve: (ctx: Ctx) => void;
  /** One-line ruling / teaching note shown in the Library and explain panels. */
  rule?: string;
  negatableOnField?: boolean;
  /**
   * Can be activated during the Damage Step (before damage calculation): effects that directly change ATK/DEF and effects
   * whose text says so. Counter Traps (Spell Speed 3) and Trigger Effects never need it.
   */
  damageStep?: boolean;
  /** "This card's activation cannot be negated": copied to the Chain Link (`ChainLink.activationUnnegatable`). */
  activationUnnegatable?: boolean;
  /** "Neither player can activate cards or effects in response to this card's activation" (`ChainLink.noResponses`). */
  noResponses?: boolean;
}

export const registry = new Map<string, EffectDef[]>();
export const effectById = new Map<string, EffectDef>();
export function register(defs: EffectDef[]) {
  for (const d of defs) {
    if (effectById.has(d.id) && effectById.get(d.id)!.cardId !== d.cardId) throw new Error(`Duplicate effect id ${d.id}`);
    const list = registry.get(d.cardId) ?? [];
    if (!list.some((x) => x.id === d.id)) list.push(d);
    registry.set(d.cardId, list);
    effectById.set(d.id, d);
  }
}
export function effectsOf(cardId: string): EffectDef[] { return registry.get(cardId) ?? []; }

/**
 * Hidden (scripted) effects: a real EffectDef — card, kind, location, Spell Speed, tags — that is activatable by id with
 * `{ type: 'activate', uid, effectId }` but is NOT in the card's effect list, so `legalMoves`, the AIs, the Library and
 * Trigger collection never see it. Used by drills that need an opponent action before (or without) the full card module.
 * Idempotent: registering the same id again returns the first definition.
 */
const hiddenIds = new Set<string>();
export function registerHidden(def: EffectDef): EffectDef {
  const existing = effectById.get(def.id);
  if (existing) {
    if (existing.cardId !== def.cardId) throw new Error(`Duplicate effect id ${def.id}`);
    return existing;
  }
  effectById.set(def.id, def);
  hiddenIds.add(def.id);
  return def;
}
/** Was this effect registered with `registerHidden` (not part of the card's own effect list)? */
export function isHiddenEffect(id: string): boolean { return hiddenIds.has(id); }
/** Remove an effect (regression checks that register a temporary effect clean up with this). */
export function unregisterEffect(id: string) {
  const d = effectById.get(id);
  if (!d) return;
  effectById.delete(id);
  hiddenIds.delete(id);
  const list = (registry.get(d.cardId) ?? []).filter((x) => x.id !== id);
  if (list.length) registry.set(d.cardId, list); else registry.delete(d.cardId);
}
export function getEffect(id: string): EffectDef {
  const e = effectById.get(id);
  if (!e) throw new Error(`Unknown effect ${id}`);
  return e;
}
export function zoneToFrom(z: ZoneKind, faceUp: boolean): FromZone {
  switch (z) {
    case 'hand': return 'hand';
    case 'gy': return 'gy';
    case 'banished': return 'banished';
    case 'extra': return 'extra';
    case 'pzone': return 'pzone';
    case 'mmz': case 'emz': case 'field': return faceUp || z !== 'field' ? 'field' : 'set';
    case 'stz': return faceUp ? 'field' : 'set';
    default: return 'deck';
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Engine support status (shown in the Library / Deck Editor)
// ---------------------------------------------------------------------------------------------------------------
export type SupportLevel = 'full' | 'partial' | 'data-only';
export interface CardSupport { level: SupportLevel; notes?: string }
const supportRegistry = new Map<string, CardSupport>();
/** Declare how completely a card is implemented. `notes` explains what is missing/approximated (and why). */
export function setSupport(cardId: string, level: SupportLevel, notes?: string) { supportRegistry.set(cardId, { level, notes }); }
export function explicitSupport(cardId: string): CardSupport | undefined { return supportRegistry.get(cardId); }
