/**
 * Lite opponents (docs/PRIMITE_PLAN.md §3): shared helpers for the simplified card effects of M4–M8.
 *
 * A Lite card effect is a REAL `EffectDef` registered on the real card: correct kind (Spell/Trap card activation,
 * monster Quick/Ignition/Trigger effect), location, Spell Speed and — most importantly — tags (`search`, `ssFromDeck`,
 * `specialSummon`, `sendDeckToGY`, …). Primite Traps' Ash Blossom, Droll & Lock Bird, Infinite Impermanence, Called by
 * the Grave, Torrential Tribute, Bottomless Trap Hole and the Bagooska lock (and the generic Dominus / Solemn cards the
 * meta decks play) therefore interact with them by the engine's own rules. What is simplified:
 * secondary clauses, lingering restrictions, rare modes. Each card says what is missing via `setSupport(…, 'partial',
 * 'lite: …')`, which the Library shows.
 *
 * Cards already implemented by another module (generic staples, Primite Traps, the Full M1–M3 decks) are never re-registered.
 */
import '../../engine/effects';
import { getCard, inArchetype } from '../../cards';
import type { CardData } from '../../cards/types';
import { register, setSupport, effectsOf, IllegalChoice, type EffectDef, type Ctx } from '../../engine/effects/types';
import { registerContinuous, continuousOf, cannotBeDestroyed, isUnaffected, summonForbidden, tributeForbidden, type ContinuousDef } from '../../engine/continuous';
import { registerFusion, registerLink, registerSynchro, registerProcedure, proceduresOf, FUSION_REQS, runMaterialHooks, type FusionReq, type LinkReq, type SynchroReq, type SummonProcedure } from '../../engine/summon';
import {
  data, toGY, banish, toDeck, placeMonster, markSummon, emit, log, shuffleDeck, freeMainZones, usableExtraZones, fieldMonsters, faceUpMonsters, allFieldCards,
  other, currentName, inMonsterZone, isOnField, card as cardOf, destroy as destroyCard,
} from '../../engine/state';
import { sourceOf } from '../../engine/commands';
import { cardOption } from '../../engine/ctx';
import type { CardInstance, GameEvent, GameState, PlayerId, PromptOption } from '../../engine/types';

// ------------------------------------------------------------------------------------------------ registration guard
const liteClaims = new Set<string>();
/** True if no other module registered anything for this card (and no other Lite deck claimed it). */
export function unclaimed(cardId: string): boolean {
  return !liteClaims.has(cardId) && effectsOf(cardId).length === 0 && continuousOf(cardId).length === 0 && proceduresOf(cardId).length === 0;
}
export interface LiteCard {
  cardId: string;
  effects?: EffectDef[];
  continuous?: ContinuousDef[];
  procedures?: SummonProcedure[];
  fusion?: FusionReq;
  link?: LinkReq;
  synchro?: SynchroReq;
  /** What the Lite version leaves out (shown in the Library as "lite: …"). */
  note: string;
}
/** Register a Lite card (skipped entirely if another module already implements it). Returns true if registered. */
export function liteCard(c: LiteCard): boolean {
  getCard(c.cardId);
  if (!unclaimed(c.cardId)) {
    // Material requirements may still be missing on a card someone else implemented only partially.
    if (c.fusion && !FUSION_REQS[c.cardId]) registerFusion(c.cardId, c.fusion);
    return false;
  }
  liteClaims.add(c.cardId);
  if (c.effects?.length) register(c.effects);
  if (c.continuous?.length) registerContinuous(c.continuous);
  if (c.procedures?.length) registerProcedure(c.procedures);
  if (c.fusion && !FUSION_REQS[c.cardId]) registerFusion(c.cardId, c.fusion);
  if (c.link) registerLink(c.cardId, c.link);
  if (c.synchro) registerSynchro(c.cardId, c.synchro);
  setSupport(c.cardId, 'partial', `lite: ${c.note}`);
  return true;
}
export function liteClaimed(): string[] { return [...liteClaims]; }

// ------------------------------------------------------------------------------------------------ small helpers
export const cd = (s: GameState, uid: string): CardData => getCard(s.cards[uid].cardId);
export const nm = (s: GameState, uid: string): string => currentName(s, uid);
export const isArch = (arch: string) => (d: CardData) => inArchetype(d.name, arch);
export const isMonsterD = (d: CardData) => d.cardType === 'monster';
export const isSpellD = (d: CardData) => d.cardType === 'spell';
export const isTrapD = (d: CardData) => d.cardType === 'trap';
export const top = (s: GameState) => s.chain[s.chain.length - 1];
export const isMain = (s: GameState) => s.phase === 'main1' || s.phase === 'main2';
export const oppOf = other;

/** Cards of `player` in a zone matching a filter (ids unique when `unique`). */
export function inZone(s: GameState, p: PlayerId, zone: 'deck' | 'hand' | 'gy' | 'banished' | 'extra', f: (d: CardData, uid: string) => boolean, unique = false): string[] {
  const seen = new Set<string>();
  return s.players[p][zone].filter((u) => {
    const c = s.cards[u];
    if (zone === 'extra' && c.faceUp) return false;
    if (zone === 'banished' && !c.faceUp) return false;
    const d = getCard(c.cardId);
    if (!f(d, u)) return false;
    if (unique) { if (seen.has(d.id)) return false; seen.add(d.id); }
    return true;
  });
}
export const optsOf = (s: GameState, uids: string[], extra?: (u: string) => Partial<PromptOption>): PromptOption[] => uids.map((u) => cardOption(s, u, extra?.(u)));

/** "If this card is Tributed" (as a cost, for a Tribute Summon, or as a Ritual Tribute). */
export const tributed = (ev: GameEvent, uid: string) => ev.t === 'toGY' && ev.uid === uid && (ev.asMaterial === 'tribute' || ev.asMaterial === 'ritual');
/** Can `p` Tribute cards right now? (Mask of Restrict: neither player can.) Tribute costs check it in their condition. */
export const canTribute = (s: GameState, p: PlayerId): boolean => !tributeForbidden(s, p);
/** Tribute a card (cost or Ritual/Tribute Summon material). */
export function tribute(s: GameState, uid: string, by: PlayerId, asRitual = false) {
  toGY(s, uid, { asMaterial: asRitual ? 'ritual' : 'tribute', byPlayer: by });
  log(s, `Tributed ${cd(s, uid).name}`);
}

/** Did `player` Special Summon a monster with this card id this turn? ("You can only Special Summon X once per turn") */
export function summonedThisTurn(s: GameState, p: PlayerId, cardId: string): boolean {
  for (let i = s.events.length - 1; i >= 0; i--) {
    const ev = s.events[i];
    if (ev.t === 'phase' && ev.turn < s.turn) return false;
    if (ev.t === 'summon' && ev.player === p && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip' && s.cards[ev.uid]?.cardId === cardId) return true;
  }
  return false;
}
export const onceSS = (cardId: string) => (s: GameState, p: PlayerId, id: string, kind: string) => (kind !== 'normal' && kind !== 'tribute' && kind !== 'flip' && summonedThisTurn(s, p, id) ? `You can only Special Summon "${getCard(cardId).name}" once per turn` : null);

/** Was this card on the field (entered before) when event `ev` happened? Used by "while this card is on the field" triggers. */
export function presentAt(s: GameState, c: CardInstance, ev: GameEvent): boolean {
  const idx = s.events.lastIndexOf(ev);
  if (idx < 0) return true;
  for (let i = s.events.length - 1; i > idx; i--) {
    const e = s.events[i];
    if (e.t === 'summon' && e.uid === c.uid) return false;
  }
  return true;
}

/** Does this effect destroy / banish / apply to the card? (protections + immunities) */
export function destroyable(s: GameState, uid: string, by: PlayerId): boolean {
  const c = s.cards[uid];
  if (!c || !isOnField(c)) return false;
  return !cannotBeDestroyed(s, c, 'effect', { player: by, activated: true, targets: true });
}
export function affectable(s: GameState, uid: string, by: PlayerId, targets = true): boolean {
  const c = s.cards[uid];
  if (!c) return false;
  return !isUnaffected(s, c, { player: by, activated: true, targets });
}
/** Destroy with this effect as the source. */
export function destroyWith(ctx: Ctx, uid: string): boolean {
  const c = ctx.s.cards[uid];
  if (!c || !isOnField(c)) return false;
  const src = sourceOf(ctx, ctx.link?.targets.includes(uid) ?? false);
  if (isUnaffected(ctx.s, c, src)) { log(ctx.s, `${nm(ctx.s, uid)} is unaffected`); return false; }
  return destroyCard(ctx.s, uid, 'effect', { src });
}
export function banishWith(ctx: Ctx, uid: string): boolean {
  const c = ctx.s.cards[uid];
  if (!c) return false;
  const src = sourceOf(ctx, ctx.link?.targets.includes(uid) ?? false);
  if (isOnField(c) && isUnaffected(ctx.s, c, src)) { log(ctx.s, `${nm(ctx.s, uid)} is unaffected`); return false; }
  const before = c.loc.zone;
  banish(ctx.s, uid, { byPlayer: ctx.player });
  return ctx.s.cards[uid]?.loc.zone !== before;
}

// ------------------------------------------------------------------------------------------------ Fusion / Ritual plans
/**
 * A Fusion "plan" = a Fusion Monster + a legal material set. Lite Fusion effects offer PLANS as a single choice
 * (every option is legal), instead of a free multi-select the AI could get wrong.
 */
export interface FusionPlan { f: string; m: string[] }
function combos<T>(arr: T[], k: number, cap = 4000): T[][] {
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => {
    if (out.length >= cap) return;
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1, acc); acc.pop(); }
  };
  rec(0, []);
  return out;
}
export interface PlanOpts {
  /** Candidate materials (uids anywhere). */
  pool: string[];
  /** Which Fusion Monsters may be Summoned. */
  filter?: (d: CardData) => boolean;
  /** A material that must be used (Fallen of Albaz: "including this card"). */
  must?: string;
  /** Materials must be exactly this many (Branded Fusion: "using 2 monsters"). */
  count?: number;
  maxPlans?: number;
  /** Material sets offered per Fusion Monster (default 4). */
  perFusion?: number;
}
export function fusionPlans(s: GameState, p: PlayerId, o: PlanOpts): FusionPlan[] {
  const out: FusionPlan[] = [];
  const seen = new Set<string>();
  const pool = [...new Set(o.pool)].filter((u) => s.cards[u] && getCard(s.cards[u].cardId).cardType === 'monster');
  for (const u of s.players[p].extra) {
    const c = s.cards[u];
    if (c.faceUp) continue;
    const d = getCard(c.cardId);
    if (d.monsterKind !== 'fusion' || seen.has(d.id)) continue;
    if (o.filter && !o.filter(d)) continue;
    const req = FUSION_REQS[d.id];
    if (!req) continue;
    if (summonForbidden(s, p, d.id, 'fusion', true)) continue;
    const lo = o.count ?? req.min, hi = o.count ?? Math.min(req.max, 4);
    if (lo < req.min || hi > req.max) continue;
    const per = Math.min(o.perFusion ?? 4, o.maxPlans ?? 12);
    let n = 0;
    for (let k = lo; k <= hi && n < per; k++) {
      for (const combo of combos(pool, k)) {
        if (o.must && !combo.includes(o.must)) continue;
        let ok = false;
        try { ok = req.check(s, combo, p); } catch { ok = false; }
        if (!ok) continue;
        const ownField = combo.filter((m) => inMonsterZone(s.cards[m]) && s.cards[m].controller === p).length;
        if (freeMainZones(s, p).length + ownField + usableExtraZones(s, p).length === 0) continue;
        out.push({ f: u, m: combo }); n++;
        if (n >= per || out.length >= (o.maxPlans ?? 12)) break;
      }
    }
    if (n) seen.add(d.id);
    if (out.length >= (o.maxPlans ?? 12)) break;
  }
  return out;
}
export const planLabel = (s: GameState, pl: FusionPlan) => `${cd(s, pl.f).name} (${pl.m.map((m) => nm(s, m)).join(' + ')})`;
export type MatMode = 'send' | 'banish' | 'shuffle' | 'fromBanishToGY';
/** Perform a Fusion Summon from a plan. `mode(uid)` says what happens to each material. */
export function doFusion(ctx: Ctx, plan: FusionPlan, mode: (uid: string) => MatMode): string | null {
  const { s, player } = ctx;
  const f = s.cards[plan.f];
  if (!f || f.loc.zone !== 'extra' || f.faceUp) { log(s, 'The Fusion Monster is no longer in the Extra Deck'); return null; }
  // Materials must still be where they were chosen from.
  if (plan.m.some((m) => !s.cards[m])) return null;
  const req = FUSION_REQS[f.cardId];
  if (req) { let ok = false; try { ok = req.check(s, plan.m, player); } catch { ok = false; } if (!ok) { log(s, 'The Fusion Materials are no longer available'); return null; } }
  let shuffled = false;
  for (const m of plan.m) {
    const md = mode(m);
    if (md === 'banish') banish(s, m, { byPlayer: player });
    else if (md === 'shuffle') { toDeck(s, m); shuffled = true; }
    else toGY(s, m, { byEffect: true, asMaterial: 'fusion', effectCard: ctx.card.uid, byPlayer: player });
  }
  if (shuffled) { shuffleDeck(s, 0); shuffleDeck(s, 1); }
  const zones = [...freeMainZones(s, player), ...usableExtraZones(s, player)];
  if (!zones.length) { log(s, 'No Monster Zone available'); return null; }
  const zone = zones.length === 1 ? zones[0] : ctx.chooseZone({ fromExtra: true, needsLink: false });
  f.controller = player;
  f.summonMaterials = plan.m.map((m) => s.cards[m].cardId);
  placeMonster(s, plan.f, zone, 'attack');
  runMaterialHooks(s, plan.f, f.summonMaterials, 'fusion');
  markSummon(s, plan.f, 'fusion', player, 'extra');
  emit(s, { t: 'fusionSummonDone', uid: plan.f, player, materials: plan.m.slice() });
  log(s, `Fusion Summon ${getCard(f.cardId).name}`);
  return plan.f;
}
/** Ask for a plan (single choice) and perform it. */
export function chooseAndFuse(ctx: Ctx, title: string, plans: FusionPlan[], mode: (uid: string) => MatMode): string | null {
  if (!plans.length) { log(ctx.s, `${title}: no Fusion Monster can be Summoned`); return null; }
  const pick = ctx.choose<FusionPlan>(title, plans.map((pl) => ({ label: planLabel(ctx.s, pl), value: pl, uid: pl.f })));
  return doFusion(ctx, pick, mode);
}

/** Level-sum subsets for Ritual Summons ("whose total Levels equal …"). */
export function levelSubsets(s: GameState, pool: string[], target: number, maxK: number, mode: 'equal' | 'atLeast', lv: (u: string) => number): string[][] {
  const out: string[][] = [];
  for (let k = 1; k <= Math.min(maxK, pool.length); k++) for (const c of combos(pool, k, 600)) {
    const tot = c.reduce((a, u) => a + lv(u), 0);
    if (mode === 'equal' ? tot === target : tot >= target && c.every((u) => tot - lv(u) < target)) out.push(c);
    if (out.length >= 12) return out;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ control / return
/** Take control of a monster until the End Phase (Widow Anchor). */
export function takeControlUntilEnd(ctx: Ctx, uid: string): boolean {
  const s = ctx.s; const c = s.cards[uid];
  if (!c || !inMonsterZone(c) || c.controller === ctx.player) return false;
  const zones = freeMainZones(s, ctx.player);
  if (!zones.length) { log(s, 'No free Main Monster Zone to take control'); return false; }
  const pos = c.position ?? 'attack'; const up = c.faceUp;
  c.controller = ctx.player;
  placeMonster(s, uid, zones[0], pos, up);
  s.delayed.push({ kind: 'endPhase', action: 'lite-return-control', uid, player: c.owner, turn: s.turn });
  log(s, `${nm(s, uid)} is controlled by ${ctx.player === 0 ? 'you' : 'the opponent'} until the End Phase`);
  return true;
}
/** Return a card banished "until the End Phase" to its owner's Main Monster Zone (Zeke). */
export function returnToOwnerField(s: GameState, uid: string) {
  const c = s.cards[uid];
  if (!c) return;
  const d = getCard(c.cardId);
  if (d.cardType !== 'monster') { log(s, `${d.name} stays banished (a Trap Monster does not return as a monster)`); return; }
  if (c.loc.zone !== 'banished' || !c.faceUp) return;
  const zones = freeMainZones(s, c.owner);
  if (!zones.length) { toGY(s, uid); return; }
  c.controller = c.owner;
  placeMonster(s, uid, zones[0], 'attack', true);
  log(s, `${d.name} returns to the field`);
}
export function returnControl(s: GameState, uid: string) {
  const c = s.cards[uid];
  if (!c || !inMonsterZone(c) || c.controller === c.owner) return;
  const zones = freeMainZones(s, c.owner);
  if (!zones.length) { log(s, `${nm(s, uid)} has no zone to return to and is sent to the GY`); toGY(s, uid); return; }
  const pos = c.position ?? 'attack'; const up = c.faceUp;
  c.controller = c.owner;
  placeMonster(s, uid, zones[0], pos, up);
  log(s, `Control of ${nm(s, uid)} returns to its owner`);
}

// ------------------------------------------------------------------------------------------------ targets
/** Cards on the field of player `p` (monsters + Spell/Trap/Field). */
export const fieldCards = (s: GameState, p: PlayerId) => allFieldCards(s, p).map((c) => c.uid);
export const monstersOf = (s: GameState, p: PlayerId) => fieldMonsters(s, p).map((m) => m.uid);
export const faceUpOf = (s: GameState, p: PlayerId) => faceUpMonsters(s, p).map((m) => m.uid);

export function requireAny<T>(xs: T[], why: string): T[] { if (!xs.length) throw new IllegalChoice(why); return xs; }
export { cardOf, data, isOnField };

/**
 * `ctx.chooseMany` clamped to the options available (no prompt when nothing can be picked). "Choose 1" multi-selects
 * are flagged by the engine (`Prompt.multi`), so every answerer sends a list.
 */
export function pickMany(ctx: Ctx, title: string, options: PromptOption[], min: number, max: number): string[] {
  const hi = Math.min(max, options.length);
  if (hi <= 0) return [];
  return ctx.chooseMany<string>(title, options, Math.min(min, hi), hi);
}
