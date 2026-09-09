import { getCard } from '../cards';
import type { GameState, PlayerId, Location, PromptOption } from './types';
import type { Ctx } from './effects/types';
import { IllegalChoice } from './effects/types';
import { card, data, materialName, toGY, banish, placeMonster, markSummon, emit, EngineError, fieldMonsters, faceUpMonsters, freeMainZones, usableExtraZones, summonableZones, zoneOccupant, extraDeckRestricted, lpChange, currentAtk, detachAll, sameLoc } from './state';
import { cardOption } from './ctx';

export interface FusionReq { min: number; max: number; check: (names: string[]) => boolean; text: string }
const isLuna = (n: string) => n.startsWith('Lunalight');
const allLuna = (names: string[]) => names.every(isLuna);
function withNamed(named: string, rest: number) {
  return (names: string[]) => {
    const i = names.indexOf(named);
    if (i < 0) return false;
    const others = names.slice(0, i).concat(names.slice(i + 1));
    return others.length === rest && allLuna(others);
  };
}
export const FUSION_REQS: Record<string, FusionReq> = {
  'lunalight-cat-dancer': { min: 2, max: 2, check: allLuna, text: '2 "Lunalight" monsters' },
  'lunalight-perfume-dancer': { min: 2, max: 2, check: allLuna, text: '2 "Lunalight" monsters' },
  'lunalight-sabre-dancer': { min: 3, max: 3, check: allLuna, text: '3 "Lunalight" monsters' },
  'lunalight-panther-dancer': { min: 2, max: 2, check: withNamed('Lunalight Cat Dancer', 1), text: '"Lunalight Cat Dancer" + 1 "Lunalight" monster' },
  'lunalight-leo-dancer': { min: 3, max: 3, check: withNamed('Lunalight Panther Dancer', 2), text: '"Lunalight Panther Dancer" + 2 "Lunalight" monsters' },
  'lunalight-liger-dancer': { min: 4, max: 4, check: withNamed('Lunalight Leo Dancer', 3), text: '"Lunalight Leo Dancer" + 3 "Lunalight" monsters' },
};

export interface MaterialCandidate { uid: string; from: 'hand' | 'field' | 'gy' | 'deck' | 'extra' }
export interface FusionOptions {
  archetypeOnly?: boolean;
  sources: { hand?: boolean; field?: boolean; gy?: boolean; deckExtraOne?: boolean; extraBanishMax?: number };
  mode: 'send' | 'banish';
  minMaterials?: number;
  effectCard: string;
  label: string;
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

export function materialPool(s: GameState, player: PlayerId, opts: FusionOptions): MaterialCandidate[] {
  const p = s.players[player];
  const pool: MaterialCandidate[] = [];
  const isMon = (uid: string) => data(s, uid).cardType === 'monster';
  if (opts.sources.hand) for (const u of p.hand) if (isMon(u)) pool.push({ uid: u, from: 'hand' });
  if (opts.sources.field) for (const c of faceUpMonsters(s, player)) pool.push({ uid: c.uid, from: 'field' });
  if (opts.sources.gy || p.flags.masqueradeGYMaterial) for (const u of p.gy) if (isMon(u)) pool.push({ uid: u, from: 'gy' });
  if (opts.sources.deckExtraOne) {
    for (const u of p.deck) if (isMon(u) && data(s, u).archetype === 'Lunalight') pool.push({ uid: u, from: 'deck' });
    for (const u of p.extra) if (data(s, u).archetype === 'Lunalight') pool.push({ uid: u, from: 'extra' });
  }
  if (opts.sources.extraBanishMax) for (const u of p.extra) if (isMon(u)) pool.push({ uid: u, from: 'extra' });
  return pool;
}

export function validMaterialSet(s: GameState, player: PlayerId, fusionId: string, mats: MaterialCandidate[], opts: FusionOptions): string | null {
  const req = FUSION_REQS[fusionId];
  if (!req) return 'This Fusion Monster is not supported by the engine';
  if (mats.length < req.min || mats.length > req.max) return `${getCard(fusionId).name} needs ${req.text}`;
  if (opts.minMaterials && mats.length < opts.minMaterials) return `Needs at least ${opts.minMaterials} materials`;
  const uids = new Set(mats.map((m) => m.uid));
  if (uids.size !== mats.length) return 'Duplicate material';
  const names = mats.map((m) => (m.from === 'field' ? materialName(s, m.uid) : data(s, m.uid).name));
  if (!req.check(names)) return `Those materials do not satisfy: ${req.text}`;
  const deckExtra = mats.filter((m) => m.from === 'deck' || (m.from === 'extra' && opts.sources.deckExtraOne && !opts.sources.extraBanishMax));
  if (deckExtra.length > 1) return 'Only 1 material may come from the Deck/Extra Deck';
  if (opts.sources.extraBanishMax !== undefined) {
    const fromExtra = mats.filter((m) => m.from === 'extra').length;
    if (fromExtra > opts.sources.extraBanishMax) return `You may banish at most ${opts.sources.extraBanishMax} monsters from your Extra Deck (number of monsters your opponent controls)`;
  }
  return null;
}

export function fusionCandidates(s: GameState, player: PlayerId, opts: FusionOptions): { fusionUid: string; sample: MaterialCandidate[] }[] {
  const p = s.players[player];
  const pool = materialPool(s, player, opts);
  const out: { fusionUid: string; sample: MaterialCandidate[] }[] = [];
  const seenIds = new Set<string>();
  for (const u of p.extra) {
    const c = s.cards[u];
    if (c.faceUp) continue;
    const d = getCard(c.cardId);
    if (d.monsterKind !== 'fusion') continue;
    if (opts.archetypeOnly && d.archetype !== 'Lunalight') continue;
    if (seenIds.has(c.cardId)) continue;
    const req = FUSION_REQS[c.cardId];
    if (!req) continue;
    if (extraDeckRestricted(s, player, c.cardId)) continue;
    let found: MaterialCandidate[] | null = null;
    for (let k = Math.max(req.min, opts.minMaterials ?? 0); k <= req.max && !found; k++) {
      for (const combo of combos(pool, k)) {
        if (validMaterialSet(s, player, c.cardId, combo, opts) === null) {
          const fieldMats = combo.filter((m) => m.from === 'field').length;
          const zones = freeMainZones(s, player).length + fieldMats + usableExtraZones(s, player).length;
          if (zones > 0) { found = combo; break; }
        }
      }
    }
    if (found) { out.push({ fusionUid: u, sample: found }); seenIds.add(c.cardId); }
  }
  return out;
}

/** Full Fusion Summon procedure inside an effect resolution. Returns uid of the summoned monster. */
export function performFusionSummon(ctx: Ctx, opts: FusionOptions): string {
  const { s, player } = ctx;
  const cands = fusionCandidates(s, player, opts);
  if (cands.length === 0) throw new IllegalChoice('No Fusion Monster can be Summoned with the available materials');
  const fusionUid = ctx.choose<string>('Fusion Summon which monster?', cands.map((c) => cardOption(s, c.fusionUid, { hint: FUSION_REQS[s.cards[c.fusionUid].cardId].text })));
  const fusionId = s.cards[fusionUid].cardId;
  const req = FUSION_REQS[fusionId];
  const pool = materialPool(s, player, opts);
  const options: PromptOption[] = pool.map((m) => cardOption(s, m.uid, { value: m.uid, group: m.from, label: `${getCard(s.cards[m.uid].cardId).name}${m.from === 'field' && s.cards[m.uid].treatedAsName ? ` (as ${s.cards[m.uid].treatedAsName})` : ''}`, hint: m.from }));
  const chosen = ctx.chooseMany<string>(`Choose materials for ${getCard(fusionId).name} (${req.text})`, options, Math.max(req.min, opts.minMaterials ?? 0), req.max);
  const mats = chosen.map((uid) => pool.find((m) => m.uid === uid)!);
  const err = validMaterialSet(s, player, fusionId, mats, opts);
  if (err) throw new IllegalChoice(err);
  let lpLoss = 0;
  for (const m of mats) {
    if (opts.mode === 'banish') { banish(s, m.uid, { effectCard: opts.effectCard }); continue; }
    if (m.from === 'extra' && opts.sources.extraBanishMax !== undefined) { lpLoss += getCard(s.cards[m.uid].cardId).atk ?? 0; banish(s, m.uid); continue; }
    toGY(s, m.uid, { byEffect: true, asFusionMaterial: true, effectCard: opts.effectCard });
  }
  const zone = ctx.chooseZone({ fromExtra: true, needsLink: false });
  const c = card(s, fusionUid);
  c.controller = player;
  placeMonster(s, fusionUid, zone, 'attack');
  markSummon(s, fusionUid, 'fusion', player, 'extra');
  emit(s, { t: 'fusionSummonDone', uid: fusionUid, player, materials: mats.map((m) => m.uid) });
  if (lpLoss > 0) lpChange(s, player, -lpLoss, 'Heavy Polymerization');
  return fusionUid;
}

// ---------- Xyz ----------
export interface XyzReq { count: number; check: (s: GameState, uids: string[]) => boolean; text: string }
const lvl4 = (s: GameState, uids: string[]) => uids.every((u) => data(s, u).level === 4);
export const XYZ_REQS: Record<string, XyzReq> = {
  'brotherhood-of-the-fire-fist-tiger-king': { count: 2, check: (s, u) => lvl4(s, u) && u.every((x) => data(s, x).monsterType === 'Beast-Warrior'), text: '2 Level 4 Beast-Warrior monsters' },
  'time-thief-redoer': { count: 2, check: lvl4, text: '2 Level 4 monsters' },
  'outer-entity-nyarla': { count: 2, check: lvl4, text: '2 Level 4 monsters' },
  'number-41-bagooska-the-terribly-tired-tapir': { count: 2, check: lvl4, text: '2 Level 4 monsters' },
  'number-60-dugares-the-timeless': { count: 2, check: lvl4, text: '2 Level 4 monsters' },
};
export function validateXyz(s: GameState, player: PlayerId, xyzUid: string, materials: string[], zone: Location): string | null {
  const c = card(s, xyzUid);
  if (c.loc.zone !== 'extra' || c.owner !== player) return 'That monster is not in your Extra Deck';
  const req = XYZ_REQS[c.cardId];
  if (!req) return 'This Xyz Monster is not supported by the engine';
  if (materials.length !== req.count) return `Needs ${req.text}`;
  const mine = faceUpMonsters(s, player).map((m) => m.uid);
  for (const m of materials) if (!mine.includes(m)) return 'Materials must be face-up monsters you control';
  if (new Set(materials).size !== materials.length) return 'Duplicate material';
  if (!req.check(s, materials)) return `Materials must be ${req.text}`;
  if (extraDeckRestricted(s, player, c.cardId)) return 'You cannot Special Summon non-"Lunalight" monsters from the Extra Deck right now (Lunalight Silver Hound)';
  const zones = summonableZones(s, player, { fromExtra: true, needsLink: false });
  const matZones = materials.map((m) => s.cards[m].loc);
  if (!zones.some((z) => sameLoc(z, zone)) && !matZones.some((z) => sameLoc(z, zone))) return 'Choose a free Main Monster Zone or your Extra Monster Zone';
  return null;
}
export function performXyz(s: GameState, player: PlayerId, xyzUid: string, materials: string[], zone: Location) {
  const err = validateXyz(s, player, xyzUid, materials, zone);
  if (err) throw new EngineError(err);
  const c = card(s, xyzUid);
  const attached: string[] = [];
  for (const m of materials) {
    const mc = card(s, m);
    // Becoming Xyz material: not "leaving the field" (2021 Rules Update); nested materials go to GY.
    detachAll(s, m);
    const p = s.players[player];
    if (mc.loc.zone === 'mmz') p.mmz[mc.loc.index!] = null; else if (mc.loc.zone === 'emz') s.emz[mc.loc.index!] = null;
    mc.loc = { zone: 'mmz', index: -1 };
    mc.faceUp = false; mc.position = null; mc.banishIfLeavesField = undefined; mc.negated = undefined; mc.treatedAsName = undefined; mc.softOpt = []; mc.cannotAttack = undefined; mc.destroyAtEnd = undefined;
    attached.push(m);
  }
  c.controller = player;
  c.materials = attached;
  placeMonster(s, xyzUid, zone, 'attack');
  markSummon(s, xyzUid, 'xyz', player, 'extra');
  emit(s, { t: 'attach', uid: xyzUid, materials: attached });
}
export function detach(s: GameState, xyzUid: string, n: number, pick?: string[]): string[] {
  const c = card(s, xyzUid);
  const chosen = pick ?? c.materials.slice(0, n);
  for (const m of chosen) {
    c.materials = c.materials.filter((x) => x !== m);
    const mc = s.cards[m];
    mc.loc = { zone: 'gy' };
    s.players[mc.owner].gy.push(m);
    mc.faceUp = true;
    emit(s, { t: 'toGY', uid: m, from: 'mmz', byEffect: false, fromField: false, player: mc.owner });
  }
  emit(s, { t: 'detach', uid: xyzUid, materials: chosen });
  return chosen;
}

// ---------- Link ----------
export interface LinkReq { min: number; max: number; check: (s: GameState, uids: string[]) => boolean; text: string }
export const LINK_REQS: Record<string, LinkReq> = {
  'cross-sheep': { min: 2, max: 2, check: (s, u) => new Set(u.map((x) => data(s, x).name)).size === 2, text: '2 monsters with different names' },
  'sp-little-knight': { min: 2, max: 2, check: (s, u) => u.every((x) => data(s, x).monsterKind !== 'normal'), text: '2 Effect Monsters' },
  'salamangreat-almiraj': { min: 1, max: 1, check: (s, u) => u.every((x) => s.cards[x].normalSummoned && (data(s, x).atk ?? 0) <= 1000), text: '1 Normal Summoned monster with 1000 or less ATK' },
  'ancient-warriors-oath-double-dragon-lords': { min: 2, max: 2, check: () => false, text: '2 Beast-Warrior monsters, including a WIND "Ancient Warriors" monster' },
};
export function validateLink(s: GameState, player: PlayerId, linkUid: string, materials: string[], zone: Location): string | null {
  const c = card(s, linkUid);
  if (c.loc.zone !== 'extra' || c.owner !== player) return 'That monster is not in your Extra Deck';
  const req = LINK_REQS[c.cardId];
  if (!req) return 'This Link Monster is not supported by the engine';
  if (materials.length < req.min || materials.length > req.max) return `Needs ${req.text}`;
  const mine = faceUpMonsters(s, player).map((m) => m.uid);
  for (const m of materials) if (!mine.includes(m)) return 'Materials must be face-up monsters you control';
  if (new Set(materials).size !== materials.length) return 'Duplicate material';
  if (!req.check(s, materials)) return `Materials must be ${req.text}`;
  const rating = getCard(c.cardId).linkRating ?? 0;
  let total = 0;
  for (const m of materials) { const d = data(s, m); total += d.monsterKind === 'link' ? (d.linkRating ?? 1) : 1; }
  if (total !== rating && materials.length !== rating) return `Link Rating ${rating} requires materials totaling ${rating}`;
  if (s.players[player].flags.onlyBeastWarriorLinkMaterial && materials.some((m) => data(s, m).monsterType !== 'Beast-Warrior')) return 'Only Beast-Warrior monsters can be used as Link Material this turn (Tri-Brigade Fraktall)';
  if (extraDeckRestricted(s, player, c.cardId)) return 'You cannot Special Summon non-"Lunalight" monsters from the Extra Deck right now (Lunalight Silver Hound)';
  // zone: EMZ (if available) or a zone pointed to by a link monster that is NOT among the materials
  const matSet = new Set(materials);
  const emz = usableExtraZones(s, player);
  const linkedAfter: Location[] = [];
  for (const m of faceUpMonsters(s, player)) if (!matSet.has(m.uid)) for (const z of pointedZonesOf(s, m.uid)) linkedAfter.push(z);
  const ok = emz.some((z) => sameLoc(z, zone)) || linkedAfter.some((z) => sameLoc(z, zone) && (zoneOccupant(s, player, z) === null || matSet.has(zoneOccupant(s, player, z)!)));
  if (!ok) return 'Link Monsters must be Summoned to your Extra Monster Zone or a zone a Link Monster points to';
  return null;
}
import { pointedZones as pointedZonesOf } from './state';
export function performLink(s: GameState, player: PlayerId, linkUid: string, materials: string[], zone: Location) {
  const err = validateLink(s, player, linkUid, materials, zone);
  if (err) throw new EngineError(err);
  const fromExtra = materials.some((m) => ['fusion', 'xyz', 'link'].includes(data(s, m).monsterKind ?? ''));
  for (const m of materials) toGY(s, m, { byEffect: false });
  const c = card(s, linkUid);
  c.linkMaterialFromExtra = fromExtra;
  c.controller = player;
  placeMonster(s, linkUid, zone, 'attack');
  markSummon(s, linkUid, 'link', player, 'extra');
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
  const wolf = p.pzone.some((u) => u && s.cards[u].cardId === 'lunalight-wolf');
  const ok = (uid: string) => {
    const d = data(s, uid);
    if (d.cardType !== 'monster' || d.monsterKind === 'link' || d.monsterKind === 'xyz') return false;
    const lv = d.level ?? 0;
    if (!(lv > sc[0] && lv < sc[1])) return false;
    if (wolf && d.archetype !== 'Lunalight') return false;
    return true;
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
export function performPendulum(s: GameState, player: PlayerId, uids: string[], zones: Location[]) {
  const err = validatePendulum(s, player, uids, zones);
  if (err) throw new EngineError(err);
  const p = s.players[player];
  p.pendulumSummonUsed = true;
  uids.forEach((u, i) => {
    const c = card(s, u);
    const from = c.loc.zone;
    c.controller = player;
    placeMonster(s, u, zones[i], 'attack');
    markSummon(s, u, 'pendulum', player, from);
  });
}

export function monstersOnField(s: GameState, player: PlayerId) { return fieldMonsters(s, player); }
export function atkOf(s: GameState, uid: string) { return currentAtk(s, uid); }
