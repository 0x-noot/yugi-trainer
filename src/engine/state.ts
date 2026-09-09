import { getCard, isLunalightCard, isExtraDeckCard } from '../cards';
import type { CardData } from '../cards/types';
import { shuffleWith, nextRandom } from './rng';
import type { CardInstance, GameState, Location, PlayerId, PlayerState, ZoneKind, GameEvent, Phase } from './types';

export class EngineError extends Error {
  constructor(message: string) { super(message); this.name = 'EngineError'; }
}

export function makePlayer(): PlayerState {
  return {
    lp: 8000, deck: [], hand: [], gy: [], banished: [], extra: [],
    mmz: [null, null, null, null, null], stz: [null, null, null, null, null], pzone: [null, null], field: null,
    normalSummonUsed: false, pendulumSummonUsed: false, summonsThisTurn: 0, hopt: [], activatedNames: [],
    flags: { extraDeckLunalightOnly: [], crossoutNames: [], calledByNames: [] },
  };
}

export function emptyState(seed = 1): GameState {
  return {
    cards: {}, players: [makePlayer(), makePlayer()], emz: [null, null],
    turn: 1, turnPlayer: 0, phase: 'main1', chain: [], nextLinkId: 1, window: null, triggers: [],
    events: [], eventCursor: 0, openCursor: 0, rng: seed >>> 0, nextUid: 1, nextEntryId: 1, pending: null, battle: null, result: null, lastError: null, delayed: [],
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
export function nameOf(s: GameState, uid: string): string { return getCard(card(s, uid).cardId).name; }
export function isLunalight(s: GameState, uid: string, forFusionMaterial = false): boolean {
  const c = card(s, uid);
  if (forFusionMaterial && c.treatedAsName?.startsWith('Lunalight')) return true;
  return isLunalightCard(getCard(c.cardId));
}
export function materialName(s: GameState, uid: string): string {
  const c = card(s, uid);
  return c.treatedAsName ?? getCard(c.cardId).name;
}
export function other(p: PlayerId): PlayerId { return p === 0 ? 1 : 0; }
export function isOnField(c: CardInstance): boolean {
  return c.loc.zone === 'mmz' || c.loc.zone === 'emz' || c.loc.zone === 'stz' || c.loc.zone === 'field' || c.loc.zone === 'pzone';
}
export function isMonsterZone(z: ZoneKind): boolean { return z === 'mmz' || z === 'emz'; }

export function fieldMonsters(s: GameState, player: PlayerId): CardInstance[] {
  const out: CardInstance[] = [];
  for (const uid of s.players[player].mmz) if (uid) out.push(s.cards[uid]);
  for (const uid of s.emz) if (uid && s.cards[uid].controller === player) out.push(s.cards[uid]);
  return out;
}
export function faceUpMonsters(s: GameState, player: PlayerId): CardInstance[] {
  return fieldMonsters(s, player).filter((c) => c.faceUp);
}
export function fieldSpellTraps(s: GameState, player: PlayerId): CardInstance[] {
  const p = s.players[player];
  const out: CardInstance[] = [];
  for (const uid of p.stz) if (uid) out.push(s.cards[uid]);
  if (p.field) out.push(s.cards[p.field]);
  for (const uid of p.pzone) if (uid) out.push(s.cards[uid]);
  return out;
}
export function allFieldCards(s: GameState, player: PlayerId): CardInstance[] {
  return [...fieldMonsters(s, player), ...fieldSpellTraps(s, player)];
}
export function controlsNoCards(s: GameState, player: PlayerId): boolean {
  return allFieldCards(s, player).length === 0;
}
export function emit(s: GameState, ev: GameEvent) { s.events.push(ev); }
export function log(s: GameState, text: string) { s.events.push({ t: 'log', text }); }

export function currentAtk(s: GameState, uid: string): number {
  const c = card(s, uid);
  const d = getCard(c.cardId);
  let atk = (d.atk ?? 0) + c.atkMod + (c.permAtkMod ?? 0);
  if (d.monsterType === 'Beast-Warrior') {
    for (const st of fieldSpellTraps(s, c.controller)) if (st.faceUp && st.cardId === 'fire-formation-tenki') atk += 100;
  }
  if (d.id === 'lunalight-sabre-dancer') {
    let n = 0;
    for (const p of [0, 1] as PlayerId[]) for (const list of [s.players[p].gy, s.players[p].banished]) for (const u of list) if (getCard(s.cards[u].cardId).monsterType === 'Beast-Warrior') n++;
    atk += 200 * n;
  }
  if (s.players[other(c.controller)].flags.perfumeDancerDebuff) atk -= d.def ?? 0;
  return Math.max(0, atk);
}
export function currentDef(s: GameState, uid: string): number {
  const d = data(s, uid);
  return d.def ?? 0;
}

/** Remove a card from wherever it is. Returns the zone it left. Handles Xyz materials (they go to GY by rule). */
export function detachAll(s: GameState, uid: string): string[] {
  const c = card(s, uid);
  const mats = c.materials.slice();
  c.materials = [];
  for (const m of mats) {
    const mc = s.cards[m];
    mc.loc = { zone: 'gy' };
    addToList(s, m, mc.owner, 'gy');
    emit(s, { t: 'toGY', uid: m, from: 'mmz', byEffect: false, fromField: false, player: mc.owner });
  }
  if (mats.length) emit(s, { t: 'detach', uid, materials: mats });
  return mats;
}

function removeFromZone(s: GameState, uid: string): ZoneKind {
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
    case 'mmz': p.mmz[c.loc.index!] = null; break;
    case 'emz': s.emz[c.loc.index!] = null; break;
    case 'stz': p.stz[c.loc.index!] = null; break;
    case 'pzone': p.pzone[c.loc.index!] = null; break;
    case 'field': p.field = null; break;
  }
  return z;
}

function clearFieldState(c: CardInstance) {
  c.faceUp = false; c.position = null; c.treatedAsName = undefined; c.negated = undefined; c.cannotAttack = undefined;
  c.destroyAtEnd = undefined; c.banishIfLeavesField = undefined; c.cannotActivate = undefined; c.special = undefined;
  c.fromExtra = undefined; c.normalSummoned = undefined; c.attacks = 0; c.atkMod = 0; c.battleProtectOnce = undefined; c.attackAllTwice = undefined;
  c.softOpt = []; c.fusionSummoned = undefined; c.negatedUntilTurn = undefined; c.linkMaterialFromExtra = undefined; c.protectedThisTurn = undefined; c.attackedTargets = undefined; c.permAtkMod = undefined; c.activatedTurn = undefined; c.setTurn = undefined; c.lockedTurn = undefined;
}

export interface MoveOpts { byEffect?: boolean; asFusionMaterial?: boolean; effectCard?: string; faceUp?: boolean; top?: boolean }

/** Send a card to the GY (honoring Pendulum -> face-up Extra Deck, Yellow Marten banish clause). */
export function toGY(s: GameState, uid: string, opts: MoveOpts = {}): 'gy' | 'extra' | 'banished' {
  const c = card(s, uid);
  const d = getCard(c.cardId);
  const wasOnField = isOnField(c);
  if (wasOnField && c.banishIfLeavesField) {
    banish(s, uid, opts);
    return 'banished';
  }
  if (wasOnField && d.isPendulum && c.faceUp) {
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
  emit(s, { t: 'toGY', uid, from, byEffect: !!opts.byEffect, asFusionMaterial: opts.asFusionMaterial, fromField: wasOnField, player: c.owner, effectCard: opts.effectCard });
  return 'gy';
}
export function banish(s: GameState, uid: string, opts: MoveOpts = {}) {
  const c = card(s, uid);
  const wasOnField = isOnField(c);
  const from = removeFromZone(s, uid);
  if (wasOnField) detachAll(s, uid);
  clearFieldState(c);
  addToList(s, uid, c.owner, 'banished', !(opts.faceUp === false));
  if (opts.faceUp === false) c.faceUp = false;
  emit(s, { t: 'banished', uid, from, player: c.owner });
}
export function toHand(s: GameState, uid: string) {
  const c = card(s, uid);
  const wasOnField = isOnField(c);
  if (wasOnField && c.banishIfLeavesField) { banish(s, uid); return; }
  const from = removeFromZone(s, uid);
  if (wasOnField) detachAll(s, uid);
  clearFieldState(c);
  addToList(s, uid, c.owner, 'hand');
  emit(s, { t: 'toHand', uid, from, player: c.owner });
}
export function toExtraDeck(s: GameState, uid: string, faceUp = false) {
  const c = card(s, uid);
  const wasOnField = isOnField(c);
  const from = removeFromZone(s, uid);
  if (wasOnField) detachAll(s, uid);
  clearFieldState(c);
  addToList(s, uid, c.owner, 'extra', faceUp);
  emit(s, { t: 'toExtra', uid, from, faceUp, player: c.owner });
}
export function toDeck(s: GameState, uid: string, top = false) {
  const c = card(s, uid);
  const wasOnField = isOnField(c);
  const from = removeFromZone(s, uid);
  if (wasOnField) detachAll(s, uid);
  clearFieldState(c);
  addToList(s, uid, c.owner, 'deck', false, top);
  emit(s, { t: 'toDeck', uid, from, player: c.owner });
}
/** Return a card to hand or Extra Deck depending on where it belongs (Perfume Dancer). */
export function returnToHandOrExtra(s: GameState, uid: string) {
  const d = data(s, uid);
  const c = card(s, uid);
  if (isExtraDeckCard(d)) toExtraDeck(s, uid, false);
  else if (d.isPendulum && c.loc.zone === 'pzone') toHand(s, uid);
  else toHand(s, uid);
}

export function destroy(s: GameState, uid: string, by: 'battle' | 'effect', opts: MoveOpts = {}) {
  const c = card(s, uid);
  emit(s, { t: 'destroy', uid, by, player: c.controller });
  toGY(s, uid, { byEffect: by === 'effect', ...opts });
}

export function draw(s: GameState, player: PlayerId, n: number): string[] {
  const p = s.players[player];
  const drawn: string[] = [];
  for (let i = 0; i < n; i++) {
    const uid = p.deck.shift();
    if (!uid) { s.result = { winner: other(player), reason: 'deck out' }; break; }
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
  if (c.loc.zone !== 'mmz' && c.loc.zone !== 'emz') removeFromZone(s, uid);
  else if (c.loc.index === -1) { /* was Xyz material */ }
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
  let idx = forceIndex ?? [1, 2, 3, 0, 4].find((i) => p.stz[i] === null && (i === 0 ? p.pzone[0] === null : i === 4 ? p.pzone[1] === null : true)) ?? -1;
  if (idx < 0) throw new EngineError('No free Spell & Trap Zone');
  p.stz[idx] = uid; c.loc = { zone: 'stz', index: idx }; c.faceUp = faceUp; c.entryId = s.nextEntryId++;
  return c.loc;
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
function columnOf(loc: Location): number { return loc.zone === 'emz' ? (loc.index === 0 ? 1 : 3) : loc.index!; }
/** Own zones a link monster points to (for its controller). */
export function pointedZones(s: GameState, linkUid: string): Location[] {
  const c = card(s, linkUid);
  const d = getCard(c.cardId);
  if (d.monsterKind !== 'link' || !c.faceUp) return [];
  const col = columnOf(c.loc);
  const out: Location[] = [];
  for (const arrow of d.linkArrows ?? []) {
    const dx = ARROW_DX[arrow];
    const target = col + dx;
    if (c.loc.zone === 'emz') {
      if (arrow.startsWith('Bottom') && target >= 0 && target <= 4) out.push({ zone: 'mmz', index: target });
    } else {
      if (arrow === 'Left' || arrow === 'Right') { if (target >= 0 && target <= 4) out.push({ zone: 'mmz', index: target }); }
      else if (arrow.startsWith('Top')) { if (target === 1) out.push({ zone: 'emz', index: 0 }); if (target === 3) out.push({ zone: 'emz', index: 1 }); }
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
export function summonableZones(s: GameState, player: PlayerId, opts: { fromExtra: boolean; needsLink: boolean }): Location[] {
  const free = freeMainZones(s, player);
  if (!opts.fromExtra || !opts.needsLink) return [...free, ...usableExtraZones(s, player)];
  const linked = linkedZones(s, player).filter((z) => zoneOccupant(s, player, z) === null && z.zone === 'mmz');
  const emzFree = usableExtraZones(s, player);
  return [...emzFree, ...linked];
}
export function sameLoc(a: Location, b: Location): boolean { return a.zone === b.zone && a.index === b.index; }

/** Silver Hound restriction: cannot Special Summon non-Lunalight from Extra Deck while the summoned monster is face-up. */
export function extraDeckRestricted(s: GameState, player: PlayerId, cardId: string): boolean {
  const d = getCard(cardId);
  if (isLunalightCard(d)) return false;
  const p = s.players[player];
  p.flags.extraDeckLunalightOnly = p.flags.extraDeckLunalightOnly.filter((r) => {
    const c = s.cards[r.uid];
    return c && isOnField(c) && c.faceUp && c.entryId === r.entryId;
  });
  return p.flags.extraDeckLunalightOnly.length > 0;
}

export function hoptKey(cardName: string, effectId: string): string { return `${cardName}::${effectId}`; }
export function markSummon(s: GameState, uid: string, kind: 'normal' | 'special' | 'fusion' | 'xyz' | 'link' | 'pendulum', player: PlayerId, from: ZoneKind = 'hand') {
  const c = card(s, uid);
  s.players[player].summonsThisTurn++;
  if (kind === 'normal') c.normalSummoned = true; else c.special = true;
  if (kind === 'fusion' || kind === 'xyz' || kind === 'link') c.fromExtra = true;
  if (kind === 'fusion') c.fusionSummoned = true;
  emit(s, { t: 'summon', uid, kind, player, fromExtra: c.fromExtra, from, zone: { ...c.loc } });
  const opp = s.players[other(player)];
  if (opp.flags.fuwalos && (from === 'deck' || from === 'extra') && kind !== 'normal') draw(s, other(player), 1);
  if (opp.flags.purulia && from === 'hand') draw(s, other(player), 1);
  if (opp.flags.meowls && (from === 'gy' || from === 'banished') && kind !== 'normal') draw(s, other(player), 1);
}

export function setPhase(s: GameState, phase: Phase) {
  s.phase = phase;
  emit(s, { t: 'phase', phase, turn: s.turn, turnPlayer: s.turnPlayer });
}

export function lpChange(s: GameState, player: PlayerId, delta: number, reason: string) {
  const p = s.players[player];
  p.lp = Math.max(0, p.lp + delta);
  emit(s, { t: 'lp', player, delta, reason });
  if (p.lp <= 0 && !s.result) s.result = { winner: other(player), reason: 'LP reached 0' };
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
  draw(s, 0, n); draw(s, 1, n);
  s.phase = 'main1';
  s.eventCursor = s.events.length;
  s.openCursor = s.events.length;
  return s;
}
