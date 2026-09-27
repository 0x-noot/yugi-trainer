/**
 * M3 Elfnote — shared helpers for the card modules (center Main Monster Zone, Level modifiers, Synchro Summons made by
 * an effect, zone prompts, and the engine housekeeping this deck needs).
 *
 * Engine gaps worked around here (requested in docs/ENGINE_REQUESTS.md):
 * - Level modifiers: `levelOf` only reads printed Levels. This deck keeps its own modifiers in `card.mem.m3Lv`
 *   (`lvl()`), honoured by every Synchro Summon this module performs (EPP, Accel Synchro Stardust) and by F.A. Dawn Dragster.
 *   The engine's own `synchroSummon` command still reads printed Levels.
 * - "Immediately after this effect resolves, you can Synchro Summon": when the effect resolved as Chain Link 1 the Summon
 *   happens in an open game state, so the opponent gets a Summon-negation window (Solemn Warning can negate the June
 *   Pride Synchro Summon). We place the monster during the resolution and open the engine's own Summon window from a
 *   state effect right after the Chain (`openPendingSummon`), hiding the events from trigger collection until the
 *   Summon is completed or negated (`restoreCursor`). Mid-Chain (Chain Link 2+) the Summon is completed at once (no window).
 * - Attack restrictions: the engine has no "cannot declare attacks except…" hook; June Pride's and Terminus's locks are
 *   maintained as `cannotAttack` flags by `refreshAttackLocks` (run after every action).
 */
import { getCard, isExtraDeckCard } from '../../../../cards';
import type { CardData } from '../../../../cards/types';
import type { CardInstance, GameState, Location, PlayerId, PromptOption } from '../../../types';
import { IllegalChoice, effectsOf, type Ctx } from '../../types';
import { registerContinuous, continuousOf, effectsNegated, summonForbidden, type ContinuousDef } from '../../../continuous';
import {
  levelOf, hasLevel, faceUpMonsters, fieldMonsters, summonableZones, usableExtraZones, sameLoc, toGY, placeMonster, markSummon, log, currentName,
  inMonsterZone, freeMainZones,
} from '../../../state';
import { beginSummon, specialSummon, type SpecialSummonOpts } from '../../../commands';
import { synchroReq, runMaterialHooks, subsets } from '../../../summon';
import { opts } from '../../helpers';

export const CENTER = 2;
export const ID = {
  lucina: 'elfnote-lucina', tinia: 'elfnote-tinia', regina: 'elfnote-regina', fortuna: 'elfnote-fortuna', epp: 'elfnote-power-patron',
  vidolium: 'vidolium-the-unstable-power-patron-of-unity', junoldo: 'junoldo-the-shadespirit-power-patron', medius: 'medius-the-pure',
  harmonia: 'fydraulis-harmonia', welcome: 'elfnotes-welcome-home', rhapsodia: 'elfnotes-rhapsodia-of-madness',
  terminus: 'prohibited-power-patron-portal-terminus', june: 'elfnote-june-pride', strelitzia: 'elfnote-seraphim-strelitzia',
  blackRose: 'black-rose-dragon', crystalWing: 'crystal-wing-synchro-dragon', stardust: 'stardust-dragon', accel: 'accel-synchro-stardust-dragon',
  pegasus: 'wind-pegasus-ignister', malong: 'golden-cloud-beast-malong', archethys: 'ravenous-crocodragon-archethys',
  junora: 'junora-the-power-patron-of-tuning', librarian: 'tg-hyper-librarian', chaosAngel: 'chaos-angel', b2b: 'kewl-tune-b2b',
  dawn: 'fa-dawn-dragster', arcanite: 'arcanite-magician', santa: 'santa-claws', illusionGate: 'illusion-gate', sloth: 'pot-of-sloth',
} as const;

// ---------------------------------------------------------------------------------------------------------------- names
export const isElfnoteName = (name: string) => name.includes('Elfnote');
/** "Elfnote" card: name rule, plus Junoldo ("This card is always treated as an "Elfnote" card"). */
export function isElfnoteCard(d: CardData): boolean { return isElfnoteName(d.name) || d.id === ID.junoldo; }
export function isElfnoteMonster(d: CardData): boolean { return d.cardType === 'monster' && isElfnoteCard(d); }
export function isPowerPatron(d: CardData): boolean { return d.name.includes('Power Patron'); }
export function origAttr(s: GameState, uid: string): string | undefined { return getCard(s.cards[uid].cardId).attribute; }
export function cardName(s: GameState, uid: string): string { return getCard(s.cards[uid].cardId).name; }
export function isSynchroCard(s: GameState, uid: string): boolean { return getCard(s.cards[uid].cardId).monsterKind === 'synchro' && !s.cards[uid].trapMonster; }

// ---------------------------------------------------------------------------------------------------------------- center
export function isCenter(c: CardInstance | Location): boolean {
  const loc = 'loc' in c ? c.loc : c;
  return loc.zone === 'mmz' && loc.index === CENTER;
}
export function centerUid(s: GameState, p: PlayerId): string | null { return s.players[p].mmz[CENTER]; }
/** "switch the locations of this card in your Main Monster Zone and the monster in your center Main Monster Zone" */
export function canSwitchWithCenter(s: GameState, c: CardInstance): boolean {
  if (c.loc.zone !== 'mmz' || c.loc.index === undefined || c.loc.index < 0 || c.loc.index === CENTER || !c.faceUp) return false;
  const other = s.players[c.controller].mmz[CENTER];
  return !!other && other !== c.uid;
}
export function switchWithCenter(s: GameState, uid: string): boolean {
  const c = s.cards[uid];
  if (!canSwitchWithCenter(s, c)) return false;
  const P = s.players[c.controller];
  const other = P.mmz[CENTER]!;
  const i = c.loc.index!;
  P.mmz[i] = other; P.mmz[CENTER] = uid;
  s.cards[other].loc = { zone: 'mmz', index: i };
  c.loc = { zone: 'mmz', index: CENTER };
  log(s, `${currentName(s, uid)} switches locations with ${currentName(s, other)}: it is now in the center Main Monster Zone`);
  return true;
}

// ---------------------------------------------------------------------------------------------------------------- levels
interface LvMod { d: number; turn: number | null }
/** Current Level including this module's modifiers (EPP +3, Strelitzia -3, Malong ±1, Dawn Dragster -2). */
export function lvl(s: GameState, uid: string): number {
  if (!hasLevel(s, uid)) return 0;
  const c = s.cards[uid];
  const mods = (c.mem?.m3Lv as LvMod[] | undefined) ?? [];
  const n = levelOf(s, uid) + mods.filter((m) => m.turn === null || m.turn === s.turn).reduce((a, m) => a + m.d, 0);
  return Math.max(1, n);
}
/** Change a monster's Level (until the end of this turn, or while it stays face-up on the field). */
export function addLevel(s: GameState, uid: string, d: number, untilEndOfTurn: boolean) {
  const c = s.cards[uid];
  const mods = [...((c.mem?.m3Lv as LvMod[] | undefined) ?? []), { d, turn: untilEndOfTurn ? s.turn : null }];
  c.mem = { ...(c.mem ?? {}), m3Lv: mods };
  log(s, `${currentName(s, uid)} is now Level ${lvl(s, uid)}${untilEndOfTurn ? ' (until the end of this turn)' : ''}`);
}

// ---------------------------------------------------------------------------------------------------------------- zones
export function zoneName(z: Location): string {
  if (z.zone === 'emz') return `Extra Monster Zone ${z.index === 0 ? 'Left' : 'Right'}`;
  return z.index === CENTER ? 'Center Main Monster Zone' : `Main Monster Zone ${(z.index ?? 0) + 1}`;
}
export function dedupeZones(zs: Location[]): Location[] { const out: Location[] = []; for (const z of zs) if (!out.some((o) => sameLoc(o, z))) out.push(z); return out; }
/** Zones where `uid` could be Special Summoned by an effect right now. */
export function ssZones(s: GameState, p: PlayerId, uid: string): Location[] {
  const c = s.cards[uid];
  const d = getCard(c.cardId);
  const fromExtra = c.loc.zone === 'extra';
  return summonableZones(s, p, { fromExtra, needsLink: fromExtra && (d.monsterKind === 'link' || (!!d.isPendulum && c.faceUp)) });
}
/** Zone prompt with a descriptive title ("<card>: choose a Monster Zone"); the AI reads the card name in the title. */
export function pickZone(ctx: Ctx, uid: string, zones: Location[], player: PlayerId = ctx.player): Location {
  if (!zones.length) throw new IllegalChoice('No available Monster Zone');
  if (zones.length === 1) return zones[0];
  return ctx.choose<Location>(`${cardName(ctx.s, uid)}: choose a Monster Zone`, zones.map((z) => ({ label: zoneName(z), value: z })), { player });
}
/** Special Summon by effect, asking for the zone (or only the center). Returns false if it could not be Summoned. */
export function ssWithZone(ctx: Ctx, uid: string, o: SpecialSummonOpts & { onlyCenter?: boolean } = {}): boolean {
  const p = o.player ?? ctx.player;
  const d = getCard(ctx.s.cards[uid].cardId);
  if (summonForbidden(ctx.s, p, d.id, o.kind ?? 'special', true)) { log(ctx.s, `${d.name} cannot be Special Summoned right now`); return false; }
  let zones = ssZones(ctx.s, p, uid);
  if (o.onlyCenter) zones = zones.filter((z) => isCenter(z));
  if (!zones.length) { log(ctx.s, `No Monster Zone available for ${d.name}`); return false; }
  const zone = pickZone(ctx, uid, zones, p);
  return specialSummon(ctx, uid, { ...o, zone });
}
export function canSSFrom(s: GameState, p: PlayerId, uid: string): boolean {
  return ssZones(s, p, uid).length > 0 && summonForbidden(s, p, s.cards[uid].cardId, 'special', true) === null;
}

// ---------------------------------------------------------------------------------------------------------------- Synchro by effect
/** Engine-equivalent Synchro validation that uses this module's Levels (`lvl`). */
export function synchroOk(s: GameState, p: PlayerId, synchroUid: string, mats: string[]): string | null {
  const c = s.cards[synchroUid];
  const d = getCard(c.cardId);
  if (c.loc.zone !== 'extra' || c.faceUp || c.owner !== p) return 'That monster is not face-down in your Extra Deck';
  const why = summonForbidden(s, p, d.id, 'synchro', false); if (why) return why;
  const req = synchroReq(d.id); if (!req) return 'This Synchro Monster is not supported';
  const mine = faceUpMonsters(s, p).map((m) => m.uid);
  if (!mats.every((m) => mine.includes(m)) || new Set(mats).size !== mats.length) return 'Materials must be face-up monsters you control';
  for (const m of mats) {
    if (!hasLevel(s, m)) return 'Xyz and Link Monsters have no Level';
    if ((s.cards[m].mem ?? {})['no-synchro-material-turn'] === s.turn) return `${currentName(s, m)} cannot be used as Synchro Material this turn`;
  }
  const tuners = mats.filter((m) => req.tuner(s, m));
  const rest = mats.filter((m) => !tuners.includes(m));
  if (tuners.length < req.tuners[0] || tuners.length > req.tuners[1]) return `Needs ${req.text}`;
  if (rest.length < req.nonTuners[0] || rest.length > req.nonTuners[1] || !rest.every((m) => req.nonTuner(s, m))) return `Needs ${req.text}`;
  if (req.check && !req.check(s, mats)) return `Needs ${req.text}`;
  const total = mats.reduce((a, m) => a + lvl(s, m), 0);
  if (total !== (d.level ?? 0)) return `The Levels of the materials must add up to ${d.level} (they add up to ${total})`;
  if (synchroZones(s, p, mats).length === 0) return 'No zone available';
  return null;
}
export function synchroZones(s: GameState, p: PlayerId, mats: string[]): Location[] {
  return dedupeZones([
    ...summonableZones(s, p, { fromExtra: true, needsLink: false }),
    ...mats.map((m) => s.cards[m].loc).filter((l) => l.zone === 'mmz' || (l.zone === 'emz' && usableExtraZones(s, p).length === 0)),
  ]);
}
/** Valid material sets (up to `limit`) for a Synchro Monster, using this module's Levels. */
export function synchroCombos(s: GameState, p: PlayerId, synchroUid: string, limit = 12, mustInclude?: string): string[][] {
  const mons = faceUpMonsters(s, p).map((m) => m.uid);
  const out: string[][] = [];
  for (const combo of subsets(mons, 2, Math.min(mons.length, 4))) {
    if (mustInclude && !combo.includes(mustInclude)) continue;
    if (synchroOk(s, p, synchroUid, combo) === null) { out.push(combo); if (out.length >= limit) break; }
  }
  return out;
}
export function synchroCandidates(s: GameState, p: PlayerId, filter: (d: CardData) => boolean): string[] {
  const out: string[] = [];
  for (const u of s.players[p].extra) {
    const c = s.cards[u];
    if (c.faceUp) continue;
    const d = getCard(c.cardId);
    if (d.monsterKind !== 'synchro' || !filter(d) || out.some((x) => s.cards[x].cardId === c.cardId)) continue;
    if (synchroCombos(s, p, u, 1).length) out.push(u);
  }
  return out;
}
/**
 * "Synchro Summon 1 … using monsters you control" performed by an effect. Offers "Do not Synchro Summon" when optional.
 * `window`: the effect was Chain Link 1, so the Summon happens in an open game state and can be negated (Solemn Warning).
 */
export function synchroSummonByEffect(ctx: Ctx, filter: (d: CardData) => boolean, who: string, o: { window: boolean; optional: boolean; mustInclude?: string }): string | null {
  const s = ctx.s; const p = ctx.player;
  const cands = synchroCandidates(s, p, filter).filter((u) => !o.mustInclude || synchroCombos(s, p, u, 1, o.mustInclude).length > 0);
  if (!cands.length) { log(s, `${who}: no Synchro Monster can be Synchro Summoned`); return null; }
  const options: PromptOption[] = opts(s, cands, (u) => ({ hint: getCard(s.cards[u].cardId).materials }));
  if (o.optional) options.push({ label: 'Do not Synchro Summon', value: null });
  const pick = ctx.choose<string | null>(`${who}: Synchro Summon 1 Synchro Monster`, options);
  if (!pick) return null;
  const name = cardName(s, pick);
  const combos = synchroCombos(s, p, pick, 12, o.mustInclude);
  if (!combos.length) throw new IllegalChoice(`No valid materials for ${name}`);
  const mats = ctx.choose<string[]>(`${name}: choose the Synchro Materials`, combos.map((c) => ({ label: c.map((u) => `${currentName(s, u)} (Lv${lvl(s, u)})`).join(' + '), value: c })));
  const err = synchroOk(s, p, pick, mats); if (err) throw new IllegalChoice(err);
  const zone = pickZone(ctx, pick, synchroZones(s, p, mats));
  performSynchroByEffect(ctx, pick, mats, zone, o.window);
  return pick;
}
export function performSynchroByEffect(ctx: Ctx, synchroUid: string, mats: string[], zone: Location, windowWanted: boolean) {
  const s = ctx.s; const p = ctx.player;
  const c = s.cards[synchroUid];
  // Only monsters carrying this module's pending-Summon hook can wait for the Summon-negation window.
  const window = windowWanted && PENDING_HOOKED.has(c.cardId);
  c.summonMaterials = mats.map((m) => s.cards[m].cardId);
  for (const m of mats) toGY(s, m, { asMaterial: 'synchro' });
  c.controller = p;
  placeMonster(s, synchroUid, zone, 'attack');
  runMaterialHooks(s, synchroUid, c.summonMaterials, 'synchro');
  if (window) {
    c.mem = { ...(c.mem ?? {}), m3PendingSummon: p };
    log(s, `${cardName(s, synchroUid)} would be Synchro Summoned (right after the Chain: your opponent may negate the Summon)`);
  } else {
    markSummon(s, synchroUid, 'synchro', p, 'extra');
    log(s, `Synchro Summon ${cardName(s, synchroUid)} (during the Chain: it cannot be negated)`);
  }
}
/** State effect: open the engine's Summon-negation window for a Summon queued by `performSynchroByEffect`. */
function openPendingSummon(s: GameState, self: CardInstance) {
  const p = self.mem?.m3PendingSummon as PlayerId | undefined;
  if (p === undefined) return;
  if (s.chain.length || s.summoning || s.window || s.result) return;
  delete self.mem!.m3PendingSummon;
  if (!inMonsterZone(self)) return;
  const tm = s.players[p].flags.turnMem;
  if (typeof tm.m3CursorRestore !== 'number') tm.m3CursorRestore = s.eventCursor;
  // Hide the materials' "sent to the GY" events until the Summon is completed or negated (they are collected then).
  s.eventCursor = s.events.length;
  beginSummon(s, p, [self.uid], 'synchro', ['extra']);
}
function restoreCursor(s: GameState) {
  if (s.chain.length || s.summoning || s.window) return;
  for (const p of [0, 1] as PlayerId[]) {
    const tm = s.players[p].flags.turnMem;
    if (typeof tm.m3CursorRestore === 'number') { s.eventCursor = Math.min(s.eventCursor, tm.m3CursorRestore); delete tm.m3CursorRestore; }
  }
}

// ---------------------------------------------------------------------------------------------------------------- locks
/** Neither player can declare attacks except with center monsters (June Pride); Terminus: only "Power Patron" monsters. */
export function refreshAttackLocks(s: GameState) {
  let june = false;
  for (const p of [0, 1] as PlayerId[]) {
    const u = s.players[p].mmz[CENTER];
    if (u) { const c = s.cards[u]; if (c.cardId === ID.june && c.faceUp && !effectsNegated(s, c)) june = true; }
  }
  for (const p of [0, 1] as PlayerId[]) {
    const terminus = s.players[p].flags.turnMem.m3TerminusLock === s.turn;
    for (const m of fieldMonsters(s, p)) {
      const lock = (june && !isCenter(m)) || (terminus && !isPowerPatron(getCard(m.cardId)));
      const had = !!m.mem?.m3AtkLock;
      if (lock && !had) { m.mem = { ...(m.mem ?? {}), m3AtkLock: true, m3AtkPrev: !!m.cannotAttack }; m.cannotAttack = true; }
      else if (!lock && had) { m.cannotAttack = m.mem!.m3AtkPrev ? true : undefined; delete m.mem!.m3AtkLock; delete m.mem!.m3AtkPrev; }
    }
  }
}
/** "You cannot Special Summon from the Extra Deck for the rest of this turn, except Synchro Monsters." */
export function setSynchroOnly(s: GameState, p: PlayerId) { s.players[p].flags.turnMem.m3SynchroOnly = s.turn; }
function nonSynchroExtra(cardId: string): boolean { const d = getCard(cardId); return isExtraDeckCard(d) && d.monsterKind !== 'synchro'; }
export function synchroOnlyReason(s: GameState, player: PlayerId, cardId: string): string | null {
  return s.players[player].flags.turnMem.m3SynchroOnly === s.turn && nonSynchroExtra(cardId) ? 'You cannot Special Summon from the Extra Deck this turn, except Synchro Monsters' : null;
}
export { nonSynchroExtra };

// ---------------------------------------------------------------------------------------------------------------- housekeeping anchors
function housekeeping(s: GameState) {
  restoreCursor(s);
  refreshAttackLocks(s);
}
/**
 * Continuous "anchors" that run the housekeeping above after every action. They live on this deck's own cards in the
 * locations where at least one of them always is (hand, field, GY), are unnegatable (they model rules, not effects).
 */
export function registerAnchors(cardIds: string[]) {
  const wheres: ContinuousDef['where'][] = ['monsterZone', 'spellTrapZone', 'gy', 'hand', 'banished'];
  const defs: ContinuousDef[] = [];
  for (const cardId of cardIds) for (const where of wheres) {
    defs.push({
      id: `m3-anchor-${cardId}-${where}`, cardId, where, unnegatable: true,
      stateEffect: (s) => housekeeping(s),
      forbidSummon: (s, _self, player, id) => synchroOnlyReason(s, player, id),
    });
  }
  registerContinuous(defs);
}
const PENDING_HOOKED = new Set<string>();
/** The Synchro Monsters an effect of this deck can Synchro Summon open their pending Summon window themselves. */
export function registerPendingSummonHooks(cardIds: string[]) {
  for (const id of cardIds) PENDING_HOOKED.add(id);
  registerContinuous(cardIds.map((cardId) => ({ id: `m3-pending-${cardId}`, cardId, where: 'monsterZone' as const, unnegatable: true, stateEffect: (s: GameState, self: CardInstance) => { openPendingSummon(s, self); housekeeping(s); } })));
}

// ---------------------------------------------------------------------------------------------------------------- misc
/** A card is already implemented by another module (shared cards: register only if nobody did). */
export function claimed(cardId: string): boolean { return effectsOf(cardId).length > 0 || continuousOf(cardId).length > 0; }
export function freeZonesOrField(s: GameState, p: PlayerId, fieldUids: string[]): boolean {
  return freeMainZones(s, p).length > 0 || fieldUids.some((u) => s.cards[u].loc.zone === 'mmz');
}
