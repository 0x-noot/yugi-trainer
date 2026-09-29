/**
 * Scripted opponent actions ("declared actions") for drills.
 *
 * A drill sometimes needs the opponent to activate one precise effect (e.g. "Mind Shuffle: add 1 monster from the Deck")
 * without playing a whole line. A scripted action is a real EffectDef — correct card, location, Spell Speed, card
 * activation vs effect, monster vs Spell/Trap effect, tags — so every Primite Traps response (Ash Blossom, Droll & Lock
 * Bird, Infinite Impermanence, Torrential Tribute, Bottomless Trap Hole, Bagooska's lock, Paleozoic Olenoides' trigger) is
 * decided by the engine's own rules. It is registered with the engine's `registerHidden` (never in a card's effect list):
 * legalMoves, the AIs and the Library never see it; only a drill script can activate it by id. Where the M1–M8 modules
 * implement the card, drills can also use the opponent's real legal move (`moveStep`).
 */
import '../engine';
import { registerHidden, type Ctx, type EffectDef, type FromZone } from '../engine/effects/types';
import { addFromDeck, named } from '../engine/effects/helpers';
import { specialSummon } from '../engine/commands';
import { log, toGY, toHand, toExtraDeck, banish } from '../engine/state';
import type { EffectTag, GameState, PlayerId, SummonKind } from '../engine/types';
import { cardIdOf } from './board';

export interface ActionDef {
  /** Unique id; stored as `drill:<id>`. */
  id: string;
  /** Content card NAME of the card that activates. */
  card: string;
  label: string;
  kind: 'ignition' | 'quick' | 'spell' | 'trap';
  from: FromZone[];
  tags: EffectTag[];
  speed?: 1 | 2 | 3;
  /** "Neither player can activate cards or effects in response to this card's activation" (Super Polymerization). */
  noResponses?: boolean;
  /** "The activation of this card cannot be negated". */
  activationUnnegatable?: boolean;
  /** Can be activated in the Damage Step before damage calculation (ATK/DEF changers). */
  damageStep?: boolean;
  activate?: (ctx: Ctx) => void;
  resolve: (ctx: Ctx) => void;
}

/** Register a scripted action (idempotent: `registerHidden` returns the first definition of an id) and return its EffectDef. */
export function action(a: ActionDef): EffectDef {
  return registerHidden({
    id: `drill:${a.id}`, cardId: cardIdOf(a.card), label: a.label, kind: a.kind, from: a.from, opt: 'none', tags: a.tags,
    speed: a.speed ?? (a.kind === 'ignition' ? 1 : a.kind === 'spell' ? 1 : 2),
    noResponses: a.noResponses, activationUnnegatable: a.activationUnnegatable, damageStep: a.damageStep,
    activate: a.activate, resolve: a.resolve,
  });
}
export const isScripted = (effectId: string) => effectId.startsWith('drill:');

// ------------------------------------------------------------------------------------------------ resolve helpers
const uidInZone = (s: GameState, p: PlayerId, zone: 'deck' | 'hand' | 'gy' | 'extra' | 'banished', name: string): string | undefined =>
  s.players[p][zone].find((u) => s.cards[u].cardId === cardIdOf(name));

/** "add <name> from your Deck to your hand" (a search: honors Droll & Lock Bird through the engine helper). */
export const addNamed = (name: string) => (ctx: Ctx) => { addFromDeck(ctx, named(name), `Add "${name}" from your Deck`, true); };
/** Special Summon <name> from a zone of the activating player. */
export const ssNamed = (name: string, zone: 'deck' | 'hand' | 'gy' | 'extra', position: 'attack' | 'defense' = 'attack', kind?: SummonKind) => (ctx: Ctx) => {
  const u = uidInZone(ctx.s, ctx.player, zone, name);
  if (!u) { log(ctx.s, `${name} is not in the ${zone}: nothing to Special Summon`); return; }
  specialSummon(ctx, u, { position, kind });
};
export const both = (...fns: ((ctx: Ctx) => void)[]) => (ctx: Ctx) => { for (const f of fns) f(ctx); };
export const logOnly = (text: string) => (ctx: Ctx) => { log(ctx.s, text); };
/** Cost: send this card to the GY (discard itself / Tribute itself). */
export const selfToGY = (ctx: Ctx) => { toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); };
/** Cost: banish this card. */
export const selfBanish = (ctx: Ctx) => { banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); };
export const selfToExtra = (ctx: Ctx) => { toExtraDeck(ctx.s, ctx.card.uid, false); };
export const selfToHand = (ctx: Ctx) => { toHand(ctx.s, ctx.card.uid); };
