/**
 * Summon procedures and material requirements (Fusion, Synchro, Xyz, Link, Ritual, Pendulum, card procedures).
 *
 * Material requirements are registries keyed by card id so every deck module can add its own
 * (`registerFusion`, `registerSynchro`, `registerXyz`, `registerLink`). When no explicit requirement is registered, the
 * printed material line is parsed for the common patterns ("2 Level 4 monsters", "1 Tuner + 1+ non-Tuner monsters",
 * "2 Effect Monsters", "2 monsters, except Tokens"…). Anything else is not summonable until a module registers it.
 */
import { getCard } from '../cards';
import type { CardData } from '../cards/types';
import type { GameState, PlayerId, Location, PromptOption, SummonKind, Phase } from './types';
import type { Ctx } from './effects/types';
import { IllegalChoice } from './effects/types';
import {
  card, data, currentName, toGY, banish, toDeck, placeMonster, markSummon, emit, EngineError, faceUpMonsters, fieldMonsters, freeMainZones,
  usableExtraZones, summonableZones, zoneOccupant, sameLoc, levelOf, hasLevel, isTunerNow, attributeOf, raceOf, isEffectMonsterNow,
  isNormalMonsterNow, isTokenCard, detachAll, pointedZones, inMonsterZone, log, shuffleDeck,
} from './state';
import { summonForbidden, effectsNegated, tributeForbidden } from './continuous';
import { cardOption } from './ctx';

// ---------------------------------------------------------------------------------------------------------------
// Material requirements
// ---------------------------------------------------------------------------------------------------------------
export interface FusionReq { text: string; min: number; max: number; check: (s: GameState, uids: string[], player: PlayerId) => boolean }
export interface SynchroReq { text: string; tuner: (s: GameState, uid: string) => boolean; nonTuner: (s: GameState, uid: string) => boolean; tuners: [number, number]; nonTuners: [number, number]; check?: (s: GameState, uids: string[]) => boolean }
export interface XyzReq { text: string; min: number; max: number; level: number; each?: (s: GameState, uid: string) => boolean; check?: (s: GameState, uids: string[]) => boolean }
export interface LinkReq { text: string; min: number; max: number; each?: (s: GameState, uid: string) => boolean; check?: (s: GameState, uids: string[]) => boolean }

export const FUSION_REQS: Record<string, FusionReq> = {};
export const SYNCHRO_REQS: Record<string, SynchroReq> = {};
export const XYZ_REQS: Record<string, XyzReq> = {};
export const LINK_REQS: Record<string, LinkReq> = {};
export function registerFusion(cardId: string, req: FusionReq) { FUSION_REQS[cardId] = req; }
export function registerSynchro(cardId: string, req: SynchroReq) { SYNCHRO_REQS[cardId] = req; }
export function registerXyz(cardId: string, req: XyzReq) { XYZ_REQS[cardId] = req; }
export function registerLink(cardId: string, req: LinkReq) { LINK_REQS[cardId] = req; }

const ATTRS = ['LIGHT', 'DARK', 'EARTH', 'WATER', 'FIRE', 'WIND', 'DIVINE'];
/** Qualifier in a material line ("LIGHT", "Effect", "non-Link", "Dragon", "Synchro"…) -> filter, or null if unknown. */
function qualifier(q: string): ((s: GameState, uid: string) => boolean) | null {
  const t = q.trim();
  if (!t) return () => true;
  const words = t.split(/\s+/);
  const fs: ((s: GameState, uid: string) => boolean)[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (ATTRS.includes(w)) fs.push((s, u) => attributeOf(s, u) === w);
    else if (w === 'Effect') fs.push((s, u) => isEffectMonsterNow(s, u));
    else if (w === 'Normal') fs.push((s, u) => isNormalMonsterNow(s, u));
    else if (w === 'non-Link') fs.push((s, u) => data(s, u).monsterKind !== 'link');
    else if (w === 'non-Token') fs.push((s, u) => !isTokenCard(s, u));
    else if (['Synchro', 'Fusion', 'Xyz', 'Link', 'Ritual'].includes(w)) { const k = w.toLowerCase(); fs.push((s, u) => data(s, u).monsterKind === k && !s.cards[u].trapMonster); }
    else if (w === 'Tuner') fs.push((s, u) => isTunerNow(s, u));
    else if (/^[A-Z][a-z]+(-[A-Z][a-z]+)?$/.test(w) || w === 'Winged') {
      const race = w === 'Winged' && words[i + 1] === 'Beast' ? (i++, 'Winged Beast') : w === 'Sea' && words[i + 1] === 'Serpent' ? (i++, 'Sea Serpent') : w;
      fs.push((s, u) => raceOf(s, u) === race);
    } else return null;
  }
  return (s, u) => fs.every((f) => f(s, u));
}
function parseSynchro(text: string): SynchroReq | undefined {
  const m = text.match(/^1 (.*?)Tuner(?: (Synchro Monster))? \+ (\d)\+ non-Tuner (.*?)(?:monsters|Monsters|Monster)$/);
  if (!m) return undefined;
  const tq = qualifier((m[1] ?? '') + (m[2] ? ' Synchro' : ''));
  const nq = qualifier(m[4] ?? '');
  if (!tq || !nq) return undefined;
  return { text, tuner: (s, u) => isTunerNow(s, u) && tq(s, u), nonTuner: (s, u) => !isTunerNow(s, u) && nq(s, u), tuners: [1, 1], nonTuners: [Number(m[3]), 99] };
}
function parseXyz(text: string): XyzReq | undefined {
  const m = text.match(/^(\d)(\+?) Level (\d+) (.*?)(?:monsters|Monsters)$/);
  if (!m) return undefined;
  const q = qualifier(m[4] ?? '');
  if (!q) return undefined;
  const n = Number(m[1]);
  return { text, min: n, max: m[2] ? 5 : n, level: Number(m[3]), each: q };
}
function parseLink(text: string, rating: number): LinkReq | undefined {
  const m = text.match(/^(\d)(\+?) (.*?)(?:monsters|Monsters|monster|Monster)(, except Tokens)?$/);
  if (!m) return undefined;
  const q = qualifier(m[3] ?? '');
  if (!q) return undefined;
  const noTok = !!m[4];
  const n = Number(m[1]);
  return { text, min: n, max: m[2] ? rating : n, each: (s, u) => q(s, u) && (!noTok || !isTokenCard(s, u)) };
}
export function synchroReq(cardId: string): SynchroReq | undefined {
  if (SYNCHRO_REQS[cardId]) return SYNCHRO_REQS[cardId];
  const d = getCard(cardId);
  const r = d.monsterKind === 'synchro' && d.materials ? parseSynchro(d.materials) : undefined;
  if (r) SYNCHRO_REQS[cardId] = r;
  return r;
}
export function xyzReq(cardId: string): XyzReq | undefined {
  if (XYZ_REQS[cardId]) return XYZ_REQS[cardId];
  const d = getCard(cardId);
  const r = d.monsterKind === 'xyz' && d.materials ? parseXyz(d.materials) : undefined;
  if (r) XYZ_REQS[cardId] = r;
  return r;
}
export function linkReq(cardId: string): LinkReq | undefined {
  if (LINK_REQS[cardId]) return LINK_REQS[cardId];
  const d = getCard(cardId);
  const r = d.monsterKind === 'link' && d.materials ? parseLink(d.materials, d.linkRating ?? 1) : undefined;
  if (r) LINK_REQS[cardId] = r;
  return r;
}
/** Has the engine got a way to Summon this Extra Deck monster by its normal procedure? */
export function hasSummonProcedure(cardId: string): boolean {
  const d = getCard(cardId);
  if (d.monsterKind === 'synchro') return !!synchroReq(cardId);
  if (d.monsterKind === 'xyz') return !!xyzReq(cardId);
  if (d.monsterKind === 'link') return !!linkReq(cardId);
  if (d.monsterKind === 'fusion') return !!FUSION_REQS[cardId];
  return true;
}

function combos<T>(arr: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => {
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1, acc); acc.pop(); }
  };
  rec(0, []);
  return out;
}
export function subsets<T>(arr: T[], min: number, max: number): T[][] {
  const out: T[][] = [];
  for (let k = min; k <= Math.min(max, arr.length); k++) out.push(...combos(arr, k));
  return out;
}

function extraSummonCheck(s: GameState, player: PlayerId, uid: string, kind: SummonKind): string | null {
  const c = card(s, uid);
  if (c.loc.zone !== 'extra' || c.owner !== player || c.faceUp) return 'That monster is not face-down in your Extra Deck';
  return summonForbidden(s, player, c.cardId, kind, false, 'extra');
}
function ownFaceUp(s: GameState, player: PlayerId, uids: string[]): string | null {
  const mine = faceUpMonsters(s, player).map((m) => m.uid);
  for (const m of uids) if (!mine.includes(m)) return 'Materials must be face-up monsters you control';
  if (new Set(uids).size !== uids.length) return 'Duplicate material';
  return null;
}
function materialAllowed(s: GameState, uid: string, kind: 'synchro' | 'xyz' | 'link'): string | null {
  const c = card(s, uid);
  const mem = c.mem ?? {};
  if (mem[`no-${kind}-material-turn`] === s.turn) return `${currentName(s, uid)} cannot be used as ${kind === 'link' ? 'Link' : kind === 'xyz' ? 'Xyz' : 'Synchro'} Material this turn`;
  return null;
}

// ---------- Material hooks ("A Link Monster that used this card as material …") ----------
export type MaterialKind = 'link' | 'xyz' | 'synchro' | 'fusion' | 'ritual';
export const materialHooks = new Map<string, (s: GameState, hostUid: string, kind: MaterialKind) => void>();
export function registerMaterialHook(cardId: string, fn: (s: GameState, hostUid: string, kind: MaterialKind) => void) { materialHooks.set(cardId, fn); }
export function runMaterialHooks(s: GameState, hostUid: string, materialCardIds: string[], kind: MaterialKind) {
  for (const id of materialCardIds) { const h = materialHooks.get(id); if (h) h(s, hostUid, kind); }
}

// ---------- Synchro ----------
/**
 * Hand-material clause printed on a monster: "If this card on the field would be used as Synchro Material, 1 Tuner in your
 * hand can be used as 1 of the other materials" (Kewl Tune Cue / Reco / Mix / Clip / Track Maker). Register it on the FIELD
 * card; `validateSynchro` and `legalMoves` then accept at most 1 monster from the hand when a face-up material whose clause
 * applies (effects not negated) is used. `accepts` filters the hand card (default: a Tuner).
 */
export interface SynchroHandClause { accepts?: (s: GameState, handUid: string, fieldUid: string) => boolean }
export const SYNCHRO_HAND_CLAUSES = new Map<string, SynchroHandClause>();
export function registerSynchroHandClause(cardId: string, clause: SynchroHandClause = {}) { SYNCHRO_HAND_CLAUSES.set(cardId, clause); }
export function unregisterSynchroHandClause(cardId: string) { SYNCHRO_HAND_CLAUSES.delete(cardId); }
/** Does this face-up field material's hand clause apply right now? */
export function handClauseActive(s: GameState, fieldUid: string): boolean {
  const c = s.cards[fieldUid];
  return !!c && SYNCHRO_HAND_CLAUSES.has(c.cardId) && inMonsterZone(c) && c.faceUp && !effectsNegated(s, c);
}
function handClauseAccepts(s: GameState, fieldUid: string, handUid: string): boolean {
  const cl = SYNCHRO_HAND_CLAUSES.get(s.cards[fieldUid].cardId);
  return !!cl && (cl.accepts ? cl.accepts(s, handUid, fieldUid) : isTunerNow(s, handUid));
}
/** Monsters in `player`'s hand that a clause on the field currently lets them use as Synchro Material. */
export function handSynchroCandidates(s: GameState, player: PlayerId): string[] {
  if (!SYNCHRO_HAND_CLAUSES.size) return [];
  const field = faceUpMonsters(s, player).map((m) => m.uid).filter((u) => handClauseActive(s, u));
  if (!field.length) return [];
  return s.players[player].hand.filter((h) => data(s, h).cardType === 'monster' && hasLevel(s, h) && field.some((f) => handClauseAccepts(s, f, h)));
}
export function validateSynchro(s: GameState, player: PlayerId, uid: string, materials: string[]): string | null {
  const why = extraSummonCheck(s, player, uid, 'synchro'); if (why) return why;
  const d = data(s, uid);
  const req = synchroReq(d.id);
  if (!req) return 'This Synchro Monster is not supported by the engine (material line not parsed)';
  const mine = new Set(faceUpMonsters(s, player).map((m) => m.uid));
  const fromHand = materials.filter((m) => !mine.has(m) && s.cards[m]?.loc.zone === 'hand' && s.cards[m].owner === player);
  if (fromHand.length) {
    if (fromHand.length > 1) return 'Only 1 monster in your hand can be used as Synchro Material';
    const clause = materials.filter((m) => mine.has(m) && handClauseActive(s, m));
    if (!clause.some((f) => handClauseAccepts(s, f, fromHand[0]))) return 'A monster in your hand can be Synchro Material only with a face-up material whose effect allows it';
  }
  const own = ownFaceUp(s, player, materials.filter((m) => !fromHand.includes(m))); if (own) return own;
  if (new Set(materials).size !== materials.length) return 'Duplicate material';
  for (const m of materials) { const w = materialAllowed(s, m, 'synchro'); if (w) return w; if (!hasLevel(s, m)) return 'Xyz and Link Monsters have no Level'; }
  const tuners = materials.filter((m) => req.tuner(s, m));
  const rest = materials.filter((m) => !tuners.includes(m));
  if (tuners.length < req.tuners[0] || tuners.length > req.tuners[1]) return `Needs ${req.text}`;
  if (rest.length < req.nonTuners[0] || rest.length > req.nonTuners[1] || !rest.every((m) => req.nonTuner(s, m))) return `Needs ${req.text}`;
  if (req.check && !req.check(s, materials)) return `Needs ${req.text}`;
  const total = materials.reduce((a, m) => a + levelOf(s, m), 0);
  if (total !== (d.level ?? 0)) return `The Levels of the materials must add up to ${d.level} (they add up to ${total})`;
  return null;
}
export function performSynchro(s: GameState, player: PlayerId, uid: string, materials: string[], zone: Location) {
  const err = validateSynchro(s, player, uid, materials);
  if (err) throw new EngineError(err);
  const c = card(s, uid);
  c.summonMaterials = materials.map((m) => s.cards[m].cardId);
  for (const m of materials) toGY(s, m, { asMaterial: 'synchro' });
  c.controller = player;
  placeMonster(s, uid, zone, 'attack');
  runMaterialHooks(s, uid, c.summonMaterials, 'synchro');
}

// ---------- Xyz ----------
export function validateXyz(s: GameState, player: PlayerId, xyzUid: string, materials: string[]): string | null {
  const why = extraSummonCheck(s, player, xyzUid, 'xyz'); if (why) return why;
  const c = card(s, xyzUid);
  const req = xyzReq(c.cardId);
  if (!req) return 'This Xyz Monster is not supported by the engine (material line not parsed)';
  if (materials.length < req.min || materials.length > req.max) return `Needs ${req.text}`;
  const own = ownFaceUp(s, player, materials); if (own) return own;
  for (const m of materials) {
    const w = materialAllowed(s, m, 'xyz'); if (w) return w;
    if (!hasLevel(s, m) || levelOf(s, m) !== req.level) return `Materials must be ${req.text}`;
    if (req.each && !req.each(s, m)) return `Materials must be ${req.text}`;
  }
  if (req.check && !req.check(s, materials)) return `Materials must be ${req.text}`;
  return null;
}
/** Attach monsters to an Xyz Monster (becoming material is not "leaving the field" — 2021 Rules Update). */
export function attachMaterials(s: GameState, xyzUid: string, materials: string[]) {
  const host = card(s, xyzUid);
  for (const m of materials) {
    const mc = card(s, m);
    detachAll(s, m);
    const owner = s.players.find((pl) => pl.mmz[mc.loc.index!] === m);
    if (mc.loc.zone === 'mmz' && owner) owner.mmz[mc.loc.index!] = null;
    else if (mc.loc.zone === 'emz') s.emz[mc.loc.index!] = null;
    else if (mc.loc.zone === 'stz') s.players[mc.controller].stz[mc.loc.index!] = null;
    else if (mc.loc.zone === 'hand' || mc.loc.zone === 'gy' || mc.loc.zone === 'deck' || mc.loc.zone === 'banished' || mc.loc.zone === 'extra') {
      const list = s.players[mc.owner][mc.loc.zone]; const i = list.indexOf(m); if (i >= 0) list.splice(i, 1);
    }
    mc.loc = { zone: 'mmz', index: -1 };
    mc.faceUp = true; mc.position = null; mc.banishIfLeavesField = undefined; mc.negated = undefined; mc.treatedAsName = undefined; mc.softOpt = [];
    mc.cannotAttack = undefined; mc.destroyAtEnd = undefined; mc.trapMonster = undefined; mc.mem = undefined; mc.counters = undefined;
    host.materials.push(m);
  }
  emit(s, { t: 'attach', uid: xyzUid, materials: materials.slice() });
}
export function performXyz(s: GameState, player: PlayerId, xyzUid: string, materials: string[], zone: Location, position: 'attack' | 'defense' = 'attack') {
  const err = validateXyz(s, player, xyzUid, materials);
  if (err) throw new EngineError(err);
  const c = card(s, xyzUid);
  c.summonMaterials = materials.map((m) => s.cards[m].cardId);
  attachMaterials(s, xyzUid, materials);
  c.controller = player;
  placeMonster(s, xyzUid, zone, position);
  runMaterialHooks(s, xyzUid, c.summonMaterials, 'xyz');
}
export function detach(s: GameState, xyzUid: string, n: number, pick?: string[]): string[] {
  const c = card(s, xyzUid);
  const chosen = pick ?? c.materials.slice(0, n);
  for (const m of chosen) {
    c.materials = c.materials.filter((x) => x !== m);
    const mc = s.cards[m];
    mc.loc = { zone: 'gy' };
    s.players[mc.owner].gy.push(m);
    mc.faceUp = true; mc.controller = mc.owner;
    emit(s, { t: 'toGY', uid: m, from: 'mmz', byEffect: false, fromField: false, player: mc.owner });
  }
  emit(s, { t: 'detach', uid: xyzUid, materials: chosen });
  return chosen;
}
/** Detach as a cost with a prompt when there is a choice. */
export function detachCost(ctx: Ctx, n: number, filter?: (uid: string) => boolean): string[] {
  const mats = ctx.card.materials.filter((m) => !filter || filter(m));
  if (mats.length < n) throw new IllegalChoice(`Needs ${n} material${n > 1 ? 's' : ''} to detach`);
  const pick = mats.length === n ? mats : n === 1 ? [ctx.choose<string>('Detach which material?', mats.map((m) => cardOption(ctx.s, m)))] : ctx.chooseMany<string>(`Detach ${n} materials`, mats.map((m) => cardOption(ctx.s, m)), n, n);
  return detach(ctx.s, ctx.card.uid, n, pick);
}

// ---------- Link ----------
function linkValueFits(s: GameState, materials: string[], rating: number): boolean {
  // Each Link Monster used as material counts as 1 or as its Link Rating.
  const vals = materials.map((m) => { const d = data(s, m); return d.monsterKind === 'link' && !s.cards[m].trapMonster ? [1, d.linkRating ?? 1] : [1]; });
  const rec = (i: number, sum: number): boolean => (i === vals.length ? sum === rating : vals[i].some((v) => rec(i + 1, sum + v)));
  return rec(0, 0);
}
export function validateLink(s: GameState, player: PlayerId, linkUid: string, materials: string[], zone?: Location): string | null {
  const why = extraSummonCheck(s, player, linkUid, 'link'); if (why) return why;
  const c = card(s, linkUid);
  const req = linkReq(c.cardId);
  if (!req) return 'This Link Monster is not supported by the engine (material line not parsed)';
  if (materials.length < req.min || materials.length > req.max) return `Needs ${req.text}`;
  const own = ownFaceUp(s, player, materials); if (own) return own;
  for (const m of materials) { const w = materialAllowed(s, m, 'link'); if (w) return w; if (req.each && !req.each(s, m)) return `Materials must be ${req.text}`; }
  if (req.check && !req.check(s, materials)) return `Materials must be ${req.text}`;
  const rating = getCard(c.cardId).linkRating ?? 0;
  if (!linkValueFits(s, materials, rating)) return `Link Rating ${rating} requires materials totaling ${rating}`;
  if (zone) {
    const ok = linkZones(s, player, materials).some((z) => sameLoc(z, zone));
    if (!ok) return 'Link Monsters must be Summoned to your Extra Monster Zone or a zone a Link Monster points to';
  } else if (linkZones(s, player, materials).length === 0) return 'No zone available for a Link Monster';
  return null;
}
/** Zones a Link Monster may use if these materials leave the field. */
export function linkZones(s: GameState, player: PlayerId, materials: string[]): Location[] {
  const matSet = new Set(materials);
  const out: Location[] = [];
  const add = (z: Location) => { if (!out.some((o) => sameLoc(o, z))) out.push(z); };
  const mineEmz = s.emz.findIndex((u) => u && s.cards[u].controller === player);
  if (mineEmz >= 0) { if (matSet.has(s.emz[mineEmz]!)) add({ zone: 'emz', index: mineEmz }); }
  else for (const z of usableExtraZones(s, player)) add(z);
  for (const m of faceUpMonsters(s, player)) if (!matSet.has(m.uid)) for (const z of pointedZones(s, m.uid)) {
    const occ = zoneOccupant(s, player, z);
    if (z.zone === 'mmz' && (occ === null || matSet.has(occ))) add(z);
  }
  return out;
}
export function performLink(s: GameState, player: PlayerId, linkUid: string, materials: string[], zone: Location) {
  const err = validateLink(s, player, linkUid, materials, zone);
  if (err) throw new EngineError(err);
  const fromExtra = materials.some((m) => ['fusion', 'xyz', 'link', 'synchro'].includes(data(s, m).monsterKind ?? '') && !s.cards[m].trapMonster);
  const c = card(s, linkUid);
  c.summonMaterials = materials.map((m) => s.cards[m].cardId);
  for (const m of materials) toGY(s, m, { asMaterial: 'link' });
  c.linkMaterialFromExtra = fromExtra;
  c.controller = player;
  placeMonster(s, linkUid, zone, 'attack');
  runMaterialHooks(s, linkUid, c.summonMaterials, 'link');
}

// ---------- Pendulum ----------
export function pendulumScales(s: GameState, player: PlayerId): [number, number] | null {
  const p = s.players[player];
  if (!p.pzone[0] || !p.pzone[1]) return null;
  const a = data(s, p.pzone[0]).scale ?? 0, b = data(s, p.pzone[1]).scale ?? 0;
  return [Math.min(a, b), Math.max(a, b)];
}
export function pendulumCandidates(s: GameState, player: PlayerId): string[] {
  const sc = pendulumScales(s, player);
  if (!sc) return [];
  const p = s.players[player];
  const ok = (uid: string) => {
    const d = data(s, uid);
    if (d.cardType !== 'monster' || d.monsterKind === 'link' || d.monsterKind === 'xyz') return false;
    const lv = d.level ?? 0;
    if (!(lv > sc[0] && lv < sc[1])) return false;
    return summonForbidden(s, player, d.id, 'pendulum', false) === null;
  };
  return [...p.hand.filter(ok), ...p.extra.filter((u) => s.cards[u].faceUp && ok(u))];
}
export function validatePendulum(s: GameState, player: PlayerId, uids: string[], zones: Location[]): string | null {
  const p = s.players[player];
  if (p.pendulumSummonUsed) return 'You can only Pendulum Summon once per turn';
  if (!pendulumScales(s, player)) return 'You need two Pendulum Scales';
  if (uids.length === 0) return 'Choose at least one monster';
  if (uids.length !== zones.length) return 'Each monster needs a zone';
  const cands = pendulumCandidates(s, player);
  for (const u of uids) if (!cands.includes(u)) return `${data(s, u).name} cannot be Pendulum Summoned with these scales`;
  const used: Location[] = [];
  for (let i = 0; i < uids.length; i++) {
    const fromExtra = s.cards[uids[i]].loc.zone === 'extra';
    const legal = summonableZones(s, player, { fromExtra, needsLink: fromExtra });
    if (!legal.some((z) => sameLoc(z, zones[i]))) return fromExtra ? 'Pendulum Monsters from the Extra Deck must go to the Extra Monster Zone or a linked zone' : 'Zone not available';
    if (used.some((z) => sameLoc(z, zones[i]))) return 'Two monsters cannot share a zone';
    used.push(zones[i]);
  }
  return null;
}
export function performPendulum(s: GameState, player: PlayerId, uids: string[], zones: Location[]): ('hand' | 'extra')[] {
  const err = validatePendulum(s, player, uids, zones);
  if (err) throw new EngineError(err);
  s.players[player].pendulumSummonUsed = true;
  return uids.map((u, i) => {
    const c = card(s, u);
    const from = c.loc.zone as 'hand' | 'extra';
    c.controller = player;
    placeMonster(s, u, zones[i], 'attack');
    return from;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Card procedures ("Must be Special Summoned by …", "You can Special Summon this card by …", alternative Xyz …)
// ---------------------------------------------------------------------------------------------------------------
export interface SummonProcedure {
  id: string;
  cardId: string;
  label: string;
  /** Where the card is Summoned from. */
  from: ('hand' | 'extra' | 'gy' | 'banished' | 'deck')[];
  /** How the Summon counts (special / xyz / fusion / synchro / link). */
  kind: SummonKind;
  /** Hard "once per turn this way" key. */
  oncePerTurn?: boolean;
  condition: (s: GameState, player: PlayerId, uid: string) => boolean;
  /**
   * Pay the procedure (Tribute, banish, shuffle, attach…). Return the zone/position (zone chosen by the Summoning player if
   * omitted). With `toOpponent` the zone is a Main Monster Zone of the opponent.
   */
  perform: (ctx: Ctx) => { zone?: Location; position?: 'attack' | 'defense'; materials?: string[] } | void;
  /**
   * "Special Summon this card (from your hand) to your opponent's field" (Kaiju, Lava Golem, Santa Claws): the monster is
   * placed on the opponent's field under their control; you are still the player Summoning it (it counts as your Summon,
   * and the Summon-negation window is your opponent's).
   */
  toOpponent?: boolean;
  /** Default battle position (Santa Claws: Defense Position). `perform` can still return one. */
  position?: 'attack' | 'defense';
  /** Phases of your turn in which it can be used (default: your Main Phase). */
  phases?: Phase[];
}
export const procedureRegistry = new Map<string, SummonProcedure[]>();
export const procedureById = new Map<string, SummonProcedure>();
export function registerProcedure(procs: SummonProcedure[]) {
  for (const p of procs) {
    const list = procedureRegistry.get(p.cardId) ?? [];
    if (!list.some((x) => x.id === p.id)) list.push(p);
    procedureRegistry.set(p.cardId, list);
    procedureById.set(p.id, p);
  }
}
/** Remove a procedure (tests that register a temporary procedure clean up with this). */
export function unregisterProcedure(id: string) {
  const p = procedureById.get(id);
  if (!p) return;
  procedureById.delete(id);
  const list = (procedureRegistry.get(p.cardId) ?? []).filter((x) => x.id !== id);
  if (list.length) procedureRegistry.set(p.cardId, list); else procedureRegistry.delete(p.cardId);
}
export function proceduresOf(cardId: string): SummonProcedure[] { return procedureRegistry.get(cardId) ?? []; }
/** Can this procedure be used in the current phase? */
export function procedurePhaseOk(s: GameState, proc: SummonProcedure): boolean {
  return proc.phases ? proc.phases.includes(s.phase) : s.phase === 'main1' || s.phase === 'main2';
}

// ---------------------------------------------------------------------------------------------------------------
// Tribute Summon rules
// ---------------------------------------------------------------------------------------------------------------
export interface TributeRule {
  /** Number of Tributes (default: Level 5–6 → 1, Level 7+ → 2). */
  count?: number;
  /** Whose monsters may be Tributed. */
  from?: 'self' | 'either' | 'opponent';
  /** Normal Summon to the opponent's field. */
  toOpponent?: boolean;
  /** Decide the field from the Tributes ("to that side of the field"). */
  fieldFor?: (s: GameState, player: PlayerId, tributes: string[]) => PlayerId;
  /** Cannot be Normal Set. */
  noSet?: boolean;
  /** Extra check on the Tributes. */
  check?: (s: GameState, uids: string[]) => boolean;
}
export const TRIBUTE_RULES: Record<string, TributeRule> = {};
export function registerTributeRule(cardId: string, rule: TributeRule) { TRIBUTE_RULES[cardId] = rule; }
export function tributesNeeded(d: CardData): number {
  const r = TRIBUTE_RULES[d.id];
  if (r?.count !== undefined) return r.count;
  const lv = d.level ?? 0;
  return lv >= 7 ? 2 : lv >= 5 ? 1 : 0;
}
export function tributeCandidates(s: GameState, player: PlayerId, cardId: string): string[] {
  if (tributeForbidden(s, player)) return [];
  const r = TRIBUTE_RULES[cardId];
  const from = r?.from ?? 'self';
  const out: string[] = [];
  if (from !== 'opponent') out.push(...fieldMonsters(s, player).map((m) => m.uid));
  if (from !== 'self') out.push(...fieldMonsters(s, player === 0 ? 1 : 0).map((m) => m.uid));
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Fusion Summon by effect
// ---------------------------------------------------------------------------------------------------------------
export interface FusionOptions {
  sources: { hand?: boolean; field?: boolean; gy?: boolean; deck?: boolean; extra?: boolean; banished?: boolean };
  /** send = to the GY; banish; shuffle = into the Deck */
  mode: 'send' | 'banish' | 'shuffle';
  /** Which Fusion Monsters may be Summoned. */
  filter?: (d: CardData) => boolean;
  /** Extra filter on individual materials (by location). */
  materialFilter?: (s: GameState, uid: string, from: string) => boolean;
  effectCard: string;
  label: string;
}
export interface MaterialCandidate { uid: string; from: 'hand' | 'field' | 'gy' | 'deck' | 'extra' | 'banished' }
export function materialPool(s: GameState, player: PlayerId, opts: FusionOptions): MaterialCandidate[] {
  const p = s.players[player];
  const pool: MaterialCandidate[] = [];
  const isMon = (uid: string) => data(s, uid).cardType === 'monster';
  const add = (uid: string, from: MaterialCandidate['from']) => { if (!opts.materialFilter || opts.materialFilter(s, uid, from)) pool.push({ uid, from }); };
  if (opts.sources.hand) for (const u of p.hand) if (isMon(u)) add(u, 'hand');
  if (opts.sources.field) for (const c of faceUpMonsters(s, player)) add(c.uid, 'field');
  if (opts.sources.gy) for (const u of p.gy) if (isMon(u)) add(u, 'gy');
  if (opts.sources.deck) for (const u of p.deck) if (isMon(u)) add(u, 'deck');
  if (opts.sources.extra) for (const u of p.extra) if (!s.cards[u].faceUp) add(u, 'extra');
  if (opts.sources.banished) for (const u of p.banished) if (isMon(u) && s.cards[u].faceUp) add(u, 'banished');
  return pool;
}
export function fusionCandidates(s: GameState, player: PlayerId, opts: FusionOptions): { fusionUid: string; sample: MaterialCandidate[] }[] {
  const p = s.players[player];
  const pool = materialPool(s, player, opts);
  const out: { fusionUid: string; sample: MaterialCandidate[] }[] = [];
  const seen = new Set<string>();
  for (const u of p.extra) {
    const c = s.cards[u];
    if (c.faceUp) continue;
    const d = getCard(c.cardId);
    if (d.monsterKind !== 'fusion' || seen.has(d.id)) continue;
    if (opts.filter && !opts.filter(d)) continue;
    const req = FUSION_REQS[d.id];
    if (!req) continue;
    if (summonForbidden(s, player, d.id, 'fusion', true, 'extra')) continue;
    let found: MaterialCandidate[] | null = null;
    for (let k = req.min; k <= req.max && !found; k++) for (const combo of combos(pool, k)) {
      if (!req.check(s, combo.map((m) => m.uid), player)) continue;
      const fieldMats = combo.filter((m) => m.from === 'field').length;
      if (freeMainZones(s, player).length + fieldMats + usableExtraZones(s, player).length > 0) { found = combo; break; }
    }
    if (found) { out.push({ fusionUid: u, sample: found }); seen.add(d.id); }
  }
  return out;
}
/** Full Fusion Summon procedure inside an effect resolution. Returns the uid of the Summoned monster. */
export function performFusionSummon(ctx: Ctx, opts: FusionOptions): string {
  const { s, player } = ctx;
  const cands = fusionCandidates(s, player, opts);
  if (cands.length === 0) throw new IllegalChoice('No Fusion Monster can be Summoned with the available materials');
  const fusionUid = ctx.choose<string>('Fusion Summon which monster?', cands.map((c) => cardOption(s, c.fusionUid, { hint: FUSION_REQS[s.cards[c.fusionUid].cardId].text })));
  const req = FUSION_REQS[s.cards[fusionUid].cardId];
  const pool = materialPool(s, player, opts);
  const options: PromptOption[] = pool.map((m) => cardOption(s, m.uid, { group: m.from, hint: m.from }));
  const chosen = ctx.chooseMany<string>(`Choose materials for ${data(s, fusionUid).name} (${req.text})`, options, req.min, req.max);
  if (!req.check(s, chosen, player)) throw new IllegalChoice(`Those materials do not satisfy: ${req.text}`);
  for (const m of chosen) {
    if (opts.mode === 'banish') banish(s, m, { effectCard: opts.effectCard });
    else if (opts.mode === 'shuffle') toDeck(s, m);
    else toGY(s, m, { byEffect: true, asMaterial: 'fusion', effectCard: opts.effectCard });
  }
  if (opts.mode === 'shuffle') { shuffleDeck(s, 0); shuffleDeck(s, 1); }
  const zone = ctx.chooseZone({ fromExtra: true, needsLink: false });
  const c = card(s, fusionUid);
  c.controller = player;
  c.summonMaterials = chosen.map((m) => s.cards[m].cardId);
  placeMonster(s, fusionUid, zone, 'attack');
  runMaterialHooks(s, fusionUid, c.summonMaterials, 'fusion');
  markSummon(s, fusionUid, 'fusion', player, 'extra');
  emit(s, { t: 'fusionSummonDone', uid: fusionUid, player, materials: chosen });
  log(s, `Fusion Summon ${data(s, fusionUid).name}`);
  return fusionUid;
}

// ---------------------------------------------------------------------------------------------------------------
// Ritual Summon by effect
// ---------------------------------------------------------------------------------------------------------------
export interface RitualOptions {
  /** Which Ritual Monsters may be Summoned. */
  ritual: (d: CardData) => boolean;
  /** Where the Ritual Monster may come from (default hand). */
  from?: ('hand' | 'gy' | 'deck')[];
  /** 'atLeast' = "equal or exceed", 'equal' = "exactly equal". */
  mode: 'equal' | 'atLeast';
  /** Tribute monsters from the hand and/or field (default both). */
  tribute?: { hand?: boolean; field?: boolean };
  /** "and/or banish monsters from your GY" */
  gyBanish?: boolean;
  /** Level a material contributes (default its Level). */
  levelFor?: (s: GameState, uid: string, ritualUid: string) => number;
  effectCard: string;
}
export function ritualMaterialPool(s: GameState, player: PlayerId, o: RitualOptions, exclude: string): { uid: string; from: 'hand' | 'field' | 'gy' }[] {
  const p = s.players[player];
  const out: { uid: string; from: 'hand' | 'field' | 'gy' }[] = [];
  // Mask of Restrict: no Tributes at all; banishing from the GY "instead" is not a Tribute (judge call, RULES_SCOPE §4).
  const t: { hand?: boolean; field?: boolean } = tributeForbidden(s, player) ? {} : o.tribute ?? { hand: true, field: true };
  if (t.hand) for (const u of p.hand) if (u !== exclude && data(s, u).cardType === 'monster') out.push({ uid: u, from: 'hand' });
  if (t.field) for (const m of fieldMonsters(s, player)) out.push({ uid: m.uid, from: 'field' });
  if (o.gyBanish) for (const u of p.gy) if (u !== exclude && data(s, u).cardType === 'monster' && hasLevel(s, u)) out.push({ uid: u, from: 'gy' });
  return out;
}
function ritualLevelOk(s: GameState, uids: string[], target: number, o: RitualOptions, ritualUid: string): boolean {
  const lv = (u: string) => (o.levelFor ? o.levelFor(s, u, ritualUid) : levelOf(s, u));
  const total = uids.reduce((a, u) => a + lv(u), 0);
  if (o.mode === 'equal') return total === target;
  // "equal or exceed": no material may be superfluous
  return total >= target && uids.every((u) => total - lv(u) < target);
}
export function ritualCandidates(s: GameState, player: PlayerId, o: RitualOptions): string[] {
  const p = s.players[player];
  const out: string[] = [];
  const from = o.from ?? ['hand'];
  const lists = from.map((z) => p[z]);
  for (const list of lists) for (const u of list) {
    const d = data(s, u);
    if (d.monsterKind !== 'ritual' || !o.ritual(d)) continue;
    if (summonForbidden(s, player, d.id, 'ritual', true, s.cards[u].loc.zone)) continue;
    const pool = ritualMaterialPool(s, player, o, u);
    const ok = subsets(pool.map((m) => m.uid), 1, Math.min(pool.length, 6)).some((combo) => ritualLevelOk(s, combo, d.level ?? 0, o, u) && (freeMainZones(s, player).length > 0 || combo.some((c) => inMonsterZone(s.cards[c]))));
    if (ok && !out.some((x) => s.cards[x].cardId === d.id && s.cards[x].loc.zone === s.cards[u].loc.zone)) out.push(u);
  }
  return out;
}
export function performRitualSummon(ctx: Ctx, o: RitualOptions): string {
  const { s, player } = ctx;
  const cands = ritualCandidates(s, player, o);
  if (!cands.length) throw new IllegalChoice('No Ritual Monster can be Ritual Summoned with the available Tributes');
  const uid = ctx.choose<string>('Ritual Summon which monster?', cands.map((u) => cardOption(s, u, { group: s.cards[u].loc.zone })));
  const d = data(s, uid);
  const pool = ritualMaterialPool(s, player, o, uid);
  const picks = ctx.chooseMany<string>(`Tribute monsters whose total Levels ${o.mode === 'equal' ? 'equal' : 'equal or exceed'} ${d.level}`, pool.map((m) => cardOption(s, m.uid, { group: m.from })), 1, pool.length);
  if (!ritualLevelOk(s, picks, d.level ?? 0, o, uid)) throw new IllegalChoice(`The Tributes' Levels must ${o.mode === 'equal' ? 'equal' : 'equal or exceed'} ${d.level}`);
  for (const m of picks) {
    const from = pool.find((x) => x.uid === m)!.from;
    if (from === 'gy') banish(s, m, { effectCard: o.effectCard }); else toGY(s, m, { byEffect: true, asMaterial: 'ritual', effectCard: o.effectCard });
  }
  const from = s.cards[uid].loc.zone;
  const zone = ctx.chooseZone({ fromExtra: false, needsLink: false });
  const c = card(s, uid);
  c.controller = player;
  c.summonMaterials = picks.map((m) => s.cards[m].cardId);
  placeMonster(s, uid, zone, 'attack');
  runMaterialHooks(s, uid, c.summonMaterials, 'ritual');
  markSummon(s, uid, 'ritual', player, from);
  log(s, `Ritual Summon ${d.name}`);
  return uid;
}

export function monstersOnField(s: GameState, player: PlayerId) { return fieldMonsters(s, player); }
