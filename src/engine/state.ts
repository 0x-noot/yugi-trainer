import { getCard, isExtraDeckCard } from '../cards';
import type { CardData } from '../cards/types';
import { shuffleWith, nextRandom } from './rng';
import type { CardInstance, GameState, Location, PlayerId, PlayerState, ZoneKind, GameEvent, Phase, SummonKind, LevelMod } from './types';
import { continuousNameOf, continuousAtkMod, continuousDefMod, cannotBeDestroyed, cannotBeBanished, continuousLevelMod, tributeForbidden, type SourceInfo } from './continuous';

export class EngineError extends Error {
  constructor(message: string) { super(message); this.name = 'EngineError'; }
}

export function makeFlags(): PlayerState['flags'] {
  return { crossoutNames: [], calledByNames: [], lockedAttributes: [], extraDeckSummonsByTurn: {}, monsterEffectsActivated: 0, bannedNamesThisTurn: [], turnMem: {}, duelMem: {} };
}
export function makePlayer(): PlayerState {
  return {
    lp: 8000, deck: [], hand: [], gy: [], banished: [], extra: [],
    mmz: [null, null, null, null, null], stz: [null, null, null, null, null], pzone: [null, null], field: null,
    normalSummonUsed: false, pendulumSummonUsed: false, summonsThisTurn: 0, hopt: [], activatedNames: [],
    flags: makeFlags(),
  };
}

export function emptyState(seed = 1): GameState {
  return {
    cards: {}, players: [makePlayer(), makePlayer()], emz: [null, null],
    turn: 1, turnPlayer: 0, phase: 'main1', chain: [], nextLinkId: 1, window: null, triggers: [],
    events: [], eventCursor: 0, openCursor: 0, phaseStart: 0, rng: seed >>> 0, nextUid: 1, nextEntryId: 1, pending: null, battle: null, result: null, lastError: null, delayed: [],
    summoning: null, columnNegations: [],
  };
}

export function newInstance(s: GameState, cardId: string, owner: PlayerId, loc: Location): CardInstance {
  getCard(cardId);
  const uid = `c${s.nextUid++}`;
  const inst: CardInstance = { uid, cardId, owner, controller: owner, loc, faceUp: false, position: null, materials: [], attacks: 0, atkMod: 0, softOpt: [], entryId: 0 };
  s.cards[uid] = inst;
  return inst;
}

/** Add a card to a zone list (deck/hand/gy/banished/extra) at the end. */
export function addToList(s: GameState, uid: string, player: PlayerId, zone: 'deck' | 'hand' | 'gy' | 'banished' | 'extra', faceUp = false, top = false) {
  const p = s.players[player];
  const list = p[zone];
  if (top) list.unshift(uid); else list.push(uid);
  const c = s.cards[uid];
  c.loc = { zone };
  c.controller = player;
  c.faceUp = zone === 'gy' || zone === 'banished' ? true : faceUp;
  c.position = null;
}

export function card(s: GameState, uid: string): CardInstance {
  const c = s.cards[uid];
  if (!c) throw new EngineError(`No card instance ${uid}`);
  return c;
}
export function data(s: GameState, uid: string): CardData { return getCard(card(s, uid).cardId); }
/** Printed name. Use currentName() for rules that read the name on the field. */
export function nameOf(s: GameState, uid: string): string { return getCard(card(s, uid).cardId).name; }
export function other(p: PlayerId): PlayerId { return p === 0 ? 1 : 0; }
export function isOnField(c: CardInstance): boolean {
  if ((c.loc.zone === 'mmz' || c.loc.zone === 'emz') && c.loc.index === -1) return false; // Xyz material
  return c.loc.zone === 'mmz' || c.loc.zone === 'emz' || c.loc.zone === 'stz' || c.loc.zone === 'field' || c.loc.zone === 'pzone';
}
export function isMonsterZone(z: ZoneKind): boolean { return z === 'mmz' || z === 'emz'; }
export function inMonsterZone(c: CardInstance): boolean { return (c.loc.zone === 'mmz' || c.loc.zone === 'emz') && c.loc.index !== -1; }

// ------------------------------------------------------------------------------------------------
// Current (dynamic) card properties. Trap Monsters, name changes and continuous modifiers live here.
// ------------------------------------------------------------------------------------------------
/** Name as the rules read it right now (name changes such as "this card's name becomes X while on the field"). */
export function currentName(s: GameState, uid: string): string {
  const c = card(s, uid);
  if (c.treatedAsName && isOnField(c)) return c.treatedAsName;
  return continuousNameOf(s, c) ?? getCard(c.cardId).name;
}
/** Is this card a monster right now? (Trap Monsters in a Monster Zone are monsters AND Traps.) */
export function isMonsterNow(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  if (inMonsterZone(c)) return true;
  return getCard(c.cardId).cardType === 'monster';
}
/** Is this card a Trap Card right now? (A Trap Monster is; Paleozoic "Special Summoned as a Normal Monster (NOT treated as a Trap Card)" is not.) */
export function isTrapNow(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  if (c.trapMonster?.notTrap && inMonsterZone(c)) return false;
  return getCard(c.cardId).cardType === 'trap';
}
export function isSpellNow(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  if (c.loc.zone === 'pzone') return true; // a Pendulum Scale is a Spell Card
  return getCard(c.cardId).cardType === 'spell';
}
/** "Spell/Trap" as the rules count it: every card in the Spell & Trap Zones / Field Zone / Pendulum Zones, plus Trap Monsters. */
export function isSpellTrapNow(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  if (c.loc.zone === 'stz' || c.loc.zone === 'field' || c.loc.zone === 'pzone') return true;
  if (c.trapMonster?.notTrap && inMonsterZone(c)) return false;
  const d = getCard(c.cardId);
  return d.cardType !== 'monster';
}
/** Printed Level (a Trap Monster's Summoned Level); 0 for Xyz/Link Monsters and non-monsters. No modifiers. */
export function printedLevelOf(s: GameState, uid: string): number {
  const c = card(s, uid);
  if (c.trapMonster && inMonsterZone(c)) return c.trapMonster.level;
  const d = getCard(c.cardId);
  if (d.monsterKind === 'xyz' || d.monsterKind === 'link') return 0;
  return d.level ?? 0;
}
/**
 * Current Level: printed Level + the card's own modifiers (`addLevelMod`, e.g. Elfnote Power Patron's +3 until the end of
 * the turn) + continuous modifiers (`ContinuousDef.levelMod`, e.g. Kewl Tune B2B's +2 to the opponent's monsters).
 * A monster with a Level never goes below Level 1. Xyz/Link Monsters have no Level (0).
 */
export function levelOf(s: GameState, uid: string): number {
  const base = printedLevelOf(s, uid);
  if (base <= 0) return base;
  const c = s.cards[uid];
  let n = base;
  if (c.levelMods) for (const m of c.levelMods) if (m.untilTurn === undefined || m.untilTurn >= s.turn) n += m.d;
  n += continuousLevelMod(s, c);
  return Math.max(1, n);
}
/**
 * Change a monster's Level by `d` ("increase its Level by 3 (until the end of this turn)"). The modifier stays on this
 * card instance until it leaves its location (moving resets it) or, with `untilEndOfTurn`, until the end of this turn.
 */
export function addLevelMod(s: GameState, uid: string, d: number, opts: { untilEndOfTurn?: boolean; untilTurn?: number; by?: string } = {}): void {
  const c = card(s, uid);
  const m: LevelMod = { d };
  const until = opts.untilTurn ?? (opts.untilEndOfTurn ? s.turn : undefined);
  if (until !== undefined) m.untilTurn = until;
  if (opts.by) m.by = opts.by;
  c.levelMods = [...(c.levelMods ?? []), m];
}
export function hasLevel(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  if (c.trapMonster && inMonsterZone(c)) return true;
  const d = getCard(c.cardId);
  return d.cardType === 'monster' && d.monsterKind !== 'xyz' && d.monsterKind !== 'link';
}
export function attributeOf(s: GameState, uid: string): string | undefined {
  const c = card(s, uid);
  if (c.trapMonster && inMonsterZone(c)) return c.trapMonster.attribute;
  return getCard(c.cardId).attribute;
}
export function raceOf(s: GameState, uid: string): string | undefined {
  const c = card(s, uid);
  if (c.trapMonster && inMonsterZone(c)) return c.trapMonster.race;
  return getCard(c.cardId).monsterType;
}
/** Normal Monster right now (Normal Monster cards, Tokens, Trap Monsters summoned "as a Normal Monster"). */
export function isNormalMonsterNow(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  if (c.trapMonster && inMonsterZone(c)) return c.trapMonster.kind === 'normal';
  const d = getCard(c.cardId);
  return d.cardType === 'monster' && (d.monsterKind === 'normal' || d.monsterKind === 'token');
}
export function isTunerNow(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  if (c.trapMonster && inMonsterZone(c)) return false;
  return !!getCard(c.cardId).isTuner;
}
export function isEffectMonsterNow(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  if (c.trapMonster && inMonsterZone(c)) return c.trapMonster.kind === 'effect';
  const d = getCard(c.cardId);
  return d.cardType === 'monster' && d.monsterKind !== 'normal' && d.monsterKind !== 'token';
}
export function isTokenCard(s: GameState, uid: string): boolean { return getCard(card(s, uid).cardId).monsterKind === 'token'; }
/** Original ATK (printed, or the stats a Trap Monster / Token was Summoned with). */
export function originalAtk(s: GameState, uid: string): number {
  const c = card(s, uid);
  if (c.trapMonster && inMonsterZone(c)) return c.trapMonster.atk;
  if (c.baseAtk !== undefined) return c.baseAtk;
  return getCard(c.cardId).atk ?? 0;
}
export function originalDef(s: GameState, uid: string): number {
  const c = card(s, uid);
  if (c.trapMonster && inMonsterZone(c)) return c.trapMonster.def;
  if (c.baseDef !== undefined) return c.baseDef;
  return getCard(c.cardId).def ?? 0;
}
export function currentAtk(s: GameState, uid: string): number {
  const c = card(s, uid);
  const atk = originalAtk(s, uid) + c.atkMod + (c.permAtkMod ?? 0) + continuousAtkMod(s, c);
  return Math.max(0, atk);
}
export function currentDef(s: GameState, uid: string): number {
  const c = card(s, uid);
  return Math.max(0, originalDef(s, uid) + (c.defMod ?? 0) + continuousDefMod(s, c));
}
/** Monster card types on the field (Ritual, Fusion, Synchro, Xyz, Pendulum, Link). */
export function monsterCardTypesOnField(s: GameState): number {
  const kinds = new Set<string>();
  for (const p of [0, 1] as PlayerId[]) for (const m of faceUpMonsters(s, p)) {
    if (m.trapMonster) continue;
    const d = getCard(m.cardId);
    if (d.monsterKind && ['ritual', 'fusion', 'synchro', 'xyz', 'link'].includes(d.monsterKind)) kinds.add(d.monsterKind);
    if (d.isPendulum) kinds.add('pendulum');
  }
  return kinds.size;
}

export function fieldMonsters(s: GameState, player: PlayerId): CardInstance[] {
  const out: CardInstance[] = [];
  for (const uid of s.players[player].mmz) if (uid) out.push(s.cards[uid]);
  for (const uid of s.emz) if (uid && s.cards[uid].controller === player) out.push(s.cards[uid]);
  return out;
}
export function faceUpMonsters(s: GameState, player: PlayerId): CardInstance[] {
  return fieldMonsters(s, player).filter((c) => c.faceUp);
}
/** Cards in the Spell & Trap Zones, the Field Zone and the Pendulum Zones (not Trap Monsters). */
export function fieldSpellTraps(s: GameState, player: PlayerId): CardInstance[] {
  const p = s.players[player];
  const out: CardInstance[] = [];
  for (const uid of p.stz) if (uid) out.push(s.cards[uid]);
  if (p.field) out.push(s.cards[p.field]);
  for (const uid of p.pzone) if (uid) out.push(s.cards[uid]);
  return out;
}
/** Every Spell/Trap a player controls as the rules count them (incl. Trap Monsters and Set cards). */
export function spellTrapsControlled(s: GameState, player: PlayerId): CardInstance[] {
  return [...fieldSpellTraps(s, player), ...fieldMonsters(s, player).filter((m) => !!m.trapMonster && !m.trapMonster.notTrap)];
}
export function allFieldCards(s: GameState, player: PlayerId): CardInstance[] {
  return [...fieldMonsters(s, player), ...fieldSpellTraps(s, player)];
}
export function controlsNoCards(s: GameState, player: PlayerId): boolean {
  return allFieldCards(s, player).length === 0;
}
/** Does `player` control a face-up card whose current name is `name`? */
export function controlsNamed(s: GameState, player: PlayerId, name: string): boolean {
  return allFieldCards(s, player).some((c) => c.faceUp && currentName(s, c.uid) === name);
}
export function emit(s: GameState, ev: GameEvent) { s.events.push(ev); }
export function log(s: GameState, text: string) { s.events.push({ t: 'log', text }); }

/** Column (0-4, from player 0's point of view) of a card on the field, or null. */
export function columnOf(s: GameState, uid: string): number | null {
  const c = card(s, uid);
  const z = c.loc.zone;
  if (z === 'emz') return c.loc.index === 0 ? 1 : 3;
  if (z === 'mmz' || z === 'stz') { if (c.loc.index === undefined || c.loc.index < 0) return null; return c.controller === 0 ? c.loc.index : 4 - c.loc.index; }
  if (z === 'pzone') { const i = c.loc.index === 0 ? 0 : 4; return c.controller === 0 ? i : 4 - i; }
  return null;
}

/** Remove a card from wherever it is. Returns the zone it left. Handles Xyz materials (they go to GY by rule). */
export function detachAll(s: GameState, uid: string): string[] {
  const c = card(s, uid);
  const mats = c.materials.slice();
  c.materials = [];
  for (const m of mats) {
    const mc = s.cards[m];
    addToList(s, m, mc.owner, 'gy');
    emit(s, { t: 'toGY', uid: m, from: 'mmz', byEffect: false, fromField: false, player: mc.owner });
  }
  if (mats.length) emit(s, { t: 'detach', uid, materials: mats });
  return mats;
}

export function removeFromZone(s: GameState, uid: string): ZoneKind {
  const c = card(s, uid);
  const p = s.players[c.controller];
  const z = c.loc.zone;
  switch (z) {
    case 'deck': case 'hand': case 'gy': case 'banished': case 'extra': {
      const owner = s.players[c.owner];
      const idx = owner[z].indexOf(uid);
      if (idx < 0) { const idx2 = p[z].indexOf(uid); if (idx2 < 0) throw new EngineError(`card ${uid} not in ${z}`); p[z].splice(idx2, 1); }
      else owner[z].splice(idx, 1);
      break;
    }
    case 'mmz': if (c.loc.index! >= 0) p.mmz[c.loc.index!] = null; else detachFromHost(s, uid); break;
    case 'emz': s.emz[c.loc.index!] = null; break;
    case 'stz': p.stz[c.loc.index!] = null; break;
    case 'pzone': p.pzone[c.loc.index!] = null; break;
    case 'field': p.field = null; break;
  }
  return z;
}
function detachFromHost(s: GameState, uid: string) {
  for (const c of Object.values(s.cards)) if (c.materials.includes(uid)) c.materials = c.materials.filter((x) => x !== uid);
}

export function clearFieldState(c: CardInstance) {
  c.lastSummonKind = c.summonKind;
  c.faceUp = false; c.position = null; c.treatedAsName = undefined; c.negated = undefined; c.cannotAttack = undefined;
  c.destroyAtEnd = undefined; c.banishIfLeavesField = undefined; c.cannotActivate = undefined; c.special = undefined;
  c.fromExtra = undefined; c.normalSummoned = undefined; c.attacks = 0; c.atkMod = 0; c.defMod = undefined; c.battleProtectOnce = undefined;
  c.softOpt = []; c.fusionSummoned = undefined; c.negatedUntilTurn = undefined; c.linkMaterialFromExtra = undefined; c.protectedThisTurn = undefined;
  c.attackedTargets = undefined; c.permAtkMod = undefined; c.activatedTurn = undefined; c.setTurn = undefined; c.lockedTurn = undefined;
  c.canActivateSetTurn = undefined; c.trapMonster = undefined; c.summonKind = undefined; c.procedure = undefined; c.summonMaterials = undefined;
  c.counters = undefined; c.mem = undefined; c.baseAtk = undefined; c.baseDef = undefined; c.levelMods = undefined;
}

export interface MoveOpts {
  byEffect?: boolean; asFusionMaterial?: boolean; asMaterial?: 'fusion' | 'synchro' | 'xyz' | 'link' | 'ritual' | 'tribute'; effectCard?: string; faceUp?: boolean; top?: boolean; byPlayer?: PlayerId;
  /** The card effect doing it (protections such as "cannot be banished by your opponent's card effects" read it; default: built from `byPlayer`). */
  src?: SourceInfo;
  /** A banish that is not "by a card effect" (a rule, a replacement, Evenly Matched's own procedure): protections do not apply. */
  noProtect?: boolean;
}

/** Tokens vanish when they leave the field. */
function vanishToken(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  if (getCard(c.cardId).monsterKind !== 'token') return false;
  removeFromZone(s, uid);
  clearFieldState(c);
  c.loc = { zone: 'banished', index: -2 };
  return true;
}

/**
 * The Pendulum rule (rulebook v10 "Pendulum Summoning": "Whenever one of your Pendulum Monster Cards on the field
 * (regardless of which Zone it is in, or even if it is a monster or not) would be sent to the Graveyard, place it face-up
 * on your Extra Deck instead"): destroyed, Tributed, used as Link/Synchro/Fusion material, sent by an effect — face-up or
 * face-down. Detached Xyz Material is not on the field, and cards sent from the hand or Deck are not either: they go to
 * the GY as normal.
 */
export function pendulumToExtra(s: GameState, uid: string): boolean {
  const c = card(s, uid);
  return isOnField(c) && !!getCard(c.cardId).isPendulum && !c.trapMonster;
}
/** Face-up cards in a player's Extra Deck (Pendulum Monsters that left the field). */
export function faceUpExtraCount(s: GameState, player: PlayerId): number {
  return s.players[player].extra.filter((u) => s.cards[u].faceUp).length;
}
/** Is Tributing forbidden for `player` right now (Mask of Restrict: "Neither player can Tribute cards")? */
export function cannotTribute(s: GameState, player: PlayerId): boolean { return tributeForbidden(s, player); }

/**
 * Send a card to the GY (Pendulum Monsters from the field go face-up to the Extra Deck; "banish if it leaves the field" is
 * honored). A Tribute (`asMaterial: 'tribute'`/'ritual', from the hand, field or Deck) while Tributing is forbidden (Mask of Restrict) is refused: outside a Chain
 * resolution (a cost, a Tribute Summon) the whole action is illegal; during a resolution the card simply stays ('none').
 */
export function toGY(s: GameState, uid: string, opts: MoveOpts = {}): 'gy' | 'extra' | 'banished' | 'none' {
  const c = card(s, uid);
  const wasOnField = isOnField(c);
  if ((opts.asMaterial === 'tribute' || opts.asMaterial === 'ritual') && (c.loc.zone === 'hand' || c.loc.zone === 'deck' || wasOnField) && tributeForbidden(s, opts.byPlayer ?? c.controller)) {
    if (s.resolvingLink == null) throw new EngineError('Neither player can Tribute cards (Mask of Restrict)');
    log(s, `${currentName(s, uid)} cannot be Tributed (Mask of Restrict)`);
    return 'none';
  }
  if (wasOnField && c.banishIfLeavesField) { banish(s, uid, { ...opts, noProtect: true }); return 'banished'; }
  if (wasOnField && vanishToken(s, uid)) return 'banished';
  if (pendulumToExtra(s, uid)) {
    const from = removeFromZone(s, uid);
    detachAll(s, uid);
    clearFieldState(c);
    addToList(s, uid, c.owner, 'extra', true);
    emit(s, { t: 'toExtra', uid, from, faceUp: true, player: c.owner });
    return 'extra';
  }
  const from = removeFromZone(s, uid);
  if (wasOnField) detachAll(s, uid);
  clearFieldState(c);
  c.sentToGYTurn = s.turn;
  addToList(s, uid, c.owner, 'gy');
  emit(s, { t: 'toGY', uid, from, byEffect: !!opts.byEffect, asFusionMaterial: opts.asFusionMaterial || opts.asMaterial === 'fusion', asMaterial: opts.asMaterial, fromField: wasOnField, player: c.owner, effectCard: opts.effectCard, byPlayer: opts.byPlayer });
  return 'gy';
}
/** Artifact Lancea: "neither player can banish cards for the rest of this turn". */
export function banishLocked(s: GameState): boolean { return !!(s.players[0].flags.turnMem.noBanish || s.players[1].flags.turnMem.noBanish); }
/**
 * Banish a card. Returns false if it could not be banished: Artifact Lancea's lock, or (for a card on the field banished by
 * a card effect, `opts.src` / `opts.byPlayer`) a "cannot be banished by … card effects" protection (Magician of Dark Chaos).
 */
export function banish(s: GameState, uid: string, opts: MoveOpts = {}): boolean {
  const c = card(s, uid);
  if (banishLocked(s)) { log(s, `${getCard(c.cardId).name} cannot be banished this turn (Artifact Lancea)`); return false; }
  const wasOnField = isOnField(c);
  if (wasOnField && !opts.noProtect) {
    const src: SourceInfo | undefined = opts.src ?? (opts.byPlayer !== undefined ? { player: opts.byPlayer, activated: true, targets: false } : undefined);
    if (src && cannotBeBanished(s, c, src)) { log(s, `${currentName(s, uid)} cannot be banished by that card effect`); return false; }
  }
  if (wasOnField && vanishToken(s, uid)) return true;
  const from = removeFromZone(s, uid);
  if (wasOnField) detachAll(s, uid);
  clearFieldState(c);
  addToList(s, uid, c.owner, 'banished', !(opts.faceUp === false));
  if (opts.faceUp === false) c.faceUp = false;
  emit(s, { t: 'banished', uid, from, player: c.owner, faceDown: opts.faceUp === false, byPlayer: opts.byPlayer ?? opts.src?.player });
  return true;
}
export function toHand(s: GameState, uid: string) {
  const c = card(s, uid);
  const wasOnField = isOnField(c);
  if (wasOnField && c.banishIfLeavesField) { banish(s, uid); return; }
  if (wasOnField && vanishToken(s, uid)) return;
  if (isExtraDeckCard(getCard(c.cardId))) { toExtraDeck(s, uid, false); return; }
  const from = removeFromZone(s, uid);
  if (wasOnField) detachAll(s, uid);
  clearFieldState(c);
  addToList(s, uid, c.owner, 'hand');
  emit(s, { t: 'toHand', uid, from, player: c.owner });
}
export function toExtraDeck(s: GameState, uid: string, faceUp = false) {
  const c = card(s, uid);
  const wasOnField = isOnField(c);
  if (wasOnField && vanishToken(s, uid)) return;
  const from = removeFromZone(s, uid);
  if (wasOnField) detachAll(s, uid);
  clearFieldState(c);
  addToList(s, uid, c.owner, 'extra', faceUp);
  emit(s, { t: 'toExtra', uid, from, faceUp, player: c.owner });
}
export function toDeck(s: GameState, uid: string, top = false) {
  const c = card(s, uid);
  if (isExtraDeckCard(getCard(c.cardId))) { toExtraDeck(s, uid, false); return; }
  const wasOnField = isOnField(c);
  if (wasOnField && vanishToken(s, uid)) return;
  const from = removeFromZone(s, uid);
  if (wasOnField) detachAll(s, uid);
  clearFieldState(c);
  addToList(s, uid, c.owner, 'deck', false, top);
  emit(s, { t: 'toDeck', uid, from, player: c.owner });
}
/** Place a card on the bottom of the owner's Deck. */
export function toDeckBottom(s: GameState, uid: string) { toDeck(s, uid, false); }
/** Return a card to hand or Extra Deck depending on where it belongs. */
export function returnToHandOrExtra(s: GameState, uid: string) { toHand(s, uid); }

/**
 * Destroy a card on the field. Honors "cannot be destroyed" (continuous effects, protectedThisTurn) unless `force`.
 * Returns true if the card was destroyed.
 */
export function destroy(s: GameState, uid: string, by: 'battle' | 'effect', opts: MoveOpts & { force?: boolean; src?: SourceInfo } = {}): boolean {
  const c = s.cards[uid];
  if (!c || !isOnField(c)) return false;
  if (!opts.force && cannotBeDestroyed(s, c, by, opts.src)) { log(s, `${currentName(s, uid)} cannot be destroyed${by === 'battle' ? ' by battle' : ' by card effects'}`); return false; }
  emit(s, { t: 'destroy', uid, by, player: c.controller, byPlayer: opts.src?.player ?? opts.byPlayer });
  toGY(s, uid, { byEffect: by === 'effect', effectCard: opts.effectCard ?? opts.src?.uid, byPlayer: opts.src?.player ?? opts.byPlayer });
  return true;
}

/** Draw cards. `byEffect` (default true) = a draw by a card effect: blocked by "you cannot draw by card effects". */
export function draw(s: GameState, player: PlayerId, n: number, byEffect = true): string[] {
  const p = s.players[player];
  const drawn: string[] = [];
  if (byEffect && p.flags.noEffectDraw) { log(s, `${player === 0 ? 'You' : 'Opponent'} cannot draw by card effects this turn`); return drawn; }
  if (byEffect) p.flags.turnMem.drewByEffect = true;
  for (let i = 0; i < n; i++) {
    const uid = p.deck.shift();
    if (!uid) { if (!s.result) s.result = { winner: other(player), reason: 'deck out' }; break; }
    const c = s.cards[uid];
    c.loc = { zone: 'hand' }; c.faceUp = false;
    p.hand.push(uid);
    drawn.push(uid);
  }
  if (drawn.length) emit(s, { t: 'draw', player, uids: drawn });
  return drawn;
}
export function shuffleDeck(s: GameState, player: PlayerId) {
  const r = shuffleWith(s.players[player].deck, s.rng);
  s.players[player].deck = r.arr;
  s.rng = r.state;
}
export function random(s: GameState): number {
  const r = nextRandom(s.rng);
  s.rng = r.state;
  return r.value;
}

/** Place a monster on the field in a monster zone. */
export function placeMonster(s: GameState, uid: string, loc: Location, position: 'attack' | 'defense', faceUp = true) {
  const c = card(s, uid);
  const p = s.players[c.controller];
  // Level modifiers stay with a monster that only moves between Monster Zones; a card entering the field starts clean.
  if (!inMonsterZone(c)) c.levelMods = undefined;
  if (c.loc.zone !== 'mmz' && c.loc.zone !== 'emz') removeFromZone(s, uid);
  else if (c.loc.index === -1) detachFromHost(s, uid);
  else if (c.loc.zone === 'mmz') { const owner = s.players.find((pl) => pl.mmz[c.loc.index!] === uid); if (owner) owner.mmz[c.loc.index!] = null; }
  else if (c.loc.zone === 'emz') s.emz[c.loc.index!] = null;
  if (loc.zone === 'mmz') { if (p.mmz[loc.index!]) throw new EngineError('Zone occupied'); p.mmz[loc.index!] = uid; }
  else if (loc.zone === 'emz') { if (s.emz[loc.index!]) throw new EngineError('Extra Monster Zone occupied'); s.emz[loc.index!] = uid; }
  else throw new EngineError('Invalid monster zone');
  c.loc = { ...loc };
  c.faceUp = faceUp; c.position = position; c.entryId = s.nextEntryId++; c.summonedTurn = s.turn; c.attacks = 0; c.softOpt = [];
}
export function placeSpellTrap(s: GameState, uid: string, faceUp: boolean, forceIndex?: number): Location {
  const c = card(s, uid);
  const d = getCard(c.cardId);
  const p = s.players[c.controller];
  removeFromZone(s, uid);
  clearFieldState(c);
  if (d.cardType === 'spell' && d.spellKind === 'field') {
    if (p.field) toGY(s, p.field);
    p.field = uid; c.loc = { zone: 'field' }; c.faceUp = faceUp; c.entryId = s.nextEntryId++;
    return c.loc;
  }
  // Prefer the middle zones so both Pendulum Zones (leftmost/rightmost) stay free.
  const idx = forceIndex ?? [1, 2, 3, 0, 4].find((i) => p.stz[i] === null && (i === 0 ? p.pzone[0] === null : i === 4 ? p.pzone[1] === null : true)) ?? -1;
  if (idx < 0) throw new EngineError('No free Spell & Trap Zone');
  p.stz[idx] = uid; c.loc = { zone: 'stz', index: idx }; c.faceUp = faceUp; c.entryId = s.nextEntryId++;
  return c.loc;
}
export function freeSpellTrapZones(s: GameState, player: PlayerId): number {
  const p = s.players[player];
  return p.stz.filter((z, i) => z === null && (i === 0 ? p.pzone[0] === null : i === 4 ? p.pzone[1] === null : true)).length;
}
export function placeScale(s: GameState, uid: string, side: 0 | 1) {
  const c = card(s, uid);
  const p = s.players[c.controller];
  if (p.pzone[side]) throw new EngineError('Pendulum Zone occupied');
  const stzIdx = side === 0 ? 0 : 4;
  if (p.stz[stzIdx]) throw new EngineError('That Spell & Trap Zone is in use; Pendulum Zones share the leftmost/rightmost zones');
  removeFromZone(s, uid);
  clearFieldState(c);
  p.pzone[side] = uid; c.loc = { zone: 'pzone', index: side }; c.faceUp = true; c.entryId = s.nextEntryId++;
  emit(s, { t: 'placeScale', uid, player: c.controller });
}

export function freeMainZones(s: GameState, player: PlayerId): Location[] {
  const out: Location[] = [];
  s.players[player].mmz.forEach((z, i) => { if (z === null) out.push({ zone: 'mmz', index: i }); });
  return out;
}
/** The EMZ this player may use: their occupied one is fixed; otherwise any free one (only one per player). */
export function usableExtraZones(s: GameState, player: PlayerId): Location[] {
  const mine = s.emz.findIndex((u) => u && s.cards[u].controller === player);
  if (mine >= 0) return [];
  const out: Location[] = [];
  s.emz.forEach((u, i) => { if (u === null) out.push({ zone: 'emz', index: i }); });
  return out;
}
const ARROW_DX: Record<string, number> = { 'Top-Left': -1, Top: 0, 'Top-Right': 1, Left: -1, Right: 1, 'Bottom-Left': -1, Bottom: 0, 'Bottom-Right': 1 };
function ownColumn(loc: Location): number { return loc.zone === 'emz' ? (loc.index === 0 ? 1 : 3) : loc.index!; }
/** Own zones a Link Monster points to (for its controller). */
export function pointedZones(s: GameState, linkUid: string): Location[] {
  const c = card(s, linkUid);
  const d = getCard(c.cardId);
  if (d.monsterKind !== 'link' || !c.faceUp || !inMonsterZone(c)) return [];
  const col = c.loc.zone === 'emz' && c.controller === 1 ? 4 - ownColumn(c.loc) : ownColumn(c.loc);
  const out: Location[] = [];
  for (const arrow of d.linkArrows ?? []) {
    const dx = ARROW_DX[arrow];
    const target = col + dx;
    if (c.loc.zone === 'emz') {
      if (arrow.startsWith('Bottom') && target >= 0 && target <= 4) out.push({ zone: 'mmz', index: target });
    } else {
      if (arrow === 'Left' || arrow === 'Right') { if (target >= 0 && target <= 4) out.push({ zone: 'mmz', index: target }); }
      else if (arrow.startsWith('Top')) {
        const emzIdx = c.controller === 0 ? (target === 1 ? 0 : target === 3 ? 1 : -1) : (target === 1 ? 1 : target === 3 ? 0 : -1);
        if (emzIdx >= 0) out.push({ zone: 'emz', index: emzIdx });
      }
    }
  }
  return out;
}
export function linkedZones(s: GameState, player: PlayerId): Location[] {
  const out: Location[] = [];
  for (const m of faceUpMonsters(s, player)) for (const z of pointedZones(s, m.uid)) if (!out.some((o) => o.zone === z.zone && o.index === z.index)) out.push(z);
  return out;
}
export function zoneOccupant(s: GameState, player: PlayerId, loc: Location): string | null {
  if (loc.zone === 'mmz') return s.players[player].mmz[loc.index!];
  if (loc.zone === 'emz') return s.emz[loc.index!];
  return null;
}
/** Zones where `player` may Special Summon a monster with these properties. */
export function summonableZones(s: GameState, player: PlayerId, opts: { fromExtra: boolean; needsLink: boolean; mainOnly?: boolean }): Location[] {
  const free = freeMainZones(s, player);
  if (opts.mainOnly) return free;
  if (!opts.fromExtra) return free;
  if (!opts.needsLink) return [...free, ...usableExtraZones(s, player)];
  const linked = linkedZones(s, player).filter((z) => zoneOccupant(s, player, z) === null && z.zone === 'mmz');
  const emzFree = usableExtraZones(s, player);
  return [...emzFree, ...linked];
}
export function sameLoc(a: Location, b: Location): boolean { return a.zone === b.zone && a.index === b.index; }

export function hoptKey(cardName: string, effectId: string): string { return `${cardName}::${effectId}`; }
export function markSummon(s: GameState, uid: string, kind: SummonKind, player: PlayerId, from: ZoneKind = 'hand', procedure?: string) {
  const c = card(s, uid);
  s.players[player].summonsThisTurn++;
  c.summonKind = kind;
  if (procedure) c.procedure = procedure;
  if (kind === 'normal' || kind === 'tribute') c.normalSummoned = true; else if (kind !== 'flip') c.special = true;
  if (from === 'extra') c.fromExtra = true;
  if (kind === 'fusion') c.fusionSummoned = true;
  if (from === 'extra') { const f = s.players[player].flags; f.extraDeckSummonsByTurn[s.turn] = (f.extraDeckSummonsByTurn[s.turn] ?? 0) + 1; }
  emit(s, { t: 'summon', uid, kind, player, fromExtra: c.fromExtra, from, zone: { ...c.loc }, procedure });
  const opp = s.players[other(player)];
  const special = kind !== 'normal' && kind !== 'tribute' && kind !== 'flip';
  if (opp.flags.fuwalos && (from === 'deck' || from === 'extra') && special) draw(s, other(player), 1);
  if (opp.flags.purulia && from === 'hand' && special) draw(s, other(player), 1);
  if (opp.flags.meowls && (from === 'gy' || from === 'banished') && special) draw(s, other(player), 1);
}

export function setPhase(s: GameState, phase: Phase) {
  s.phase = phase;
  s.battleReplay = null;
  s.damageStepAfterCalc = false;
  s.phaseStart = s.events.length;
  emit(s, { t: 'phase', phase, turn: s.turn, turnPlayer: s.turnPlayer });
}

export function lpChange(s: GameState, player: PlayerId, delta: number, reason: string) {
  const p = s.players[player];
  p.lp = Math.max(0, p.lp + delta);
  emit(s, { t: 'lp', player, delta, reason });
  if (p.lp <= 0 && !s.result) s.result = { winner: other(player), reason: 'LP reached 0' };
}
/**
 * The damage `player` actually takes from one instance of battle or effect damage: halved by Pot of Prosperity (its
 * controller's opponent), 0 under "you take no damage this turn", and 0 once for a one-shot shield ("the next battle or
 * effect damage you take this turn becomes 0", Griffoh — consumed by this instance). Does not change LP.
 */
export function damageTaken(s: GameState, player: PlayerId, amount: number): number {
  let n = amount;
  if (n <= 0) return 0;
  if (s.players[other(player)].flags.damageHalved) n = Math.floor(n / 2);
  const f = s.players[player].flags;
  if (f.turnMem.noDamage) n = 0;
  if (n > 0 && f.damageShieldTurn === s.turn) {
    f.damageShieldTurn = undefined;
    log(s, `${player === 0 ? 'Your' : "The opponent's"} damage becomes 0 (the next damage this turn was shielded)`);
    n = 0;
  }
  return n;
}
/** Inflict effect damage (see `damageTaken`). */
export function inflictDamage(s: GameState, player: PlayerId, amount: number, reason: string) {
  const n = damageTaken(s, player, amount);
  if (n > 0) lpChange(s, player, -n, reason);
}
/** "The next battle or effect damage you take this turn becomes 0" (one instance; expires at the end of the turn). */
export function shieldNextDamage(s: GameState, player: PlayerId) {
  s.players[player].flags.damageShieldTurn = s.turn;
}

/** Build a duel from two decks. Decks are shuffled with the seeded RNG. */
export function createGame(opts: { seed: number; decks: [{ main: string[]; extra: string[] }, { main: string[]; extra: string[] }]; draw?: number; first?: PlayerId }): GameState {
  const s = emptyState(opts.seed);
  for (const p of [0, 1] as PlayerId[]) {
    for (const id of opts.decks[p].main) { const c = newInstance(s, id, p, { zone: 'deck' }); s.players[p].deck.push(c.uid); }
    for (const id of opts.decks[p].extra) { const c = newInstance(s, id, p, { zone: 'extra' }); s.players[p].extra.push(c.uid); }
    shuffleDeck(s, p);
  }
  s.turnPlayer = opts.first ?? 0;
  const n = opts.draw ?? 5;
  draw(s, 0, n, false); draw(s, 1, n, false);
  s.phase = 'main1';
  s.eventCursor = s.events.length;
  s.openCursor = s.events.length;
  s.phaseStart = s.events.length;
  return s;
}
