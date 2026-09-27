/**
 * M2 Kewl Tune — shared machinery for the deck module.
 *
 * - The "Kewl Tune" material clause printed on Cue, Reco, Clip, Mix and Track Maker: "If this card on the field would be
 *   used as Synchro Material, 1 Tuner in your hand can be used as 1 of the other materials." The engine's Synchro
 *   command only takes face-up monsters, so a hand material goes through a Summon procedure registered here (an inherent
 *   Synchro Summon: it opens the Summon-negation window, Solemn Warning works) and through `offerSynchro` for the
 *   "then immediately after this effect resolves, you can Synchro Summon" clauses (engine rule `summonAfterResolution`:
 *   negatable when that effect was Chain Link 1, not when it was chained to something — B2B always is).
 * - Player restrictions ("you cannot Special Summon, except Tuners", "…from the Extra Deck, except Synchro Monsters",
 *   Harmonia's lock) are engine restrictions (`registerRestriction` / `addRestriction`). The `turnMem` / `duelMem` markers
 *   are still written because the M2 AI and checks read them.
 * - `claimed()`: cards shared with other opponent decks are registered only if no other module did it first.
 */
import { getCard, inArchetype, mentions } from '../../../../cards';
import type { CardData } from '../../../../cards/types';
import type { GameState, Location, PlayerId, PromptOption, ChainLink } from '../../../types';
import { effectsOf, IllegalChoice, type Ctx } from '../../types';
import { continuousOf, summonForbidden, effectsNegated, registerRestriction, addRestriction } from '../../../continuous';
import { synchroReq, registerProcedure } from '../../../summon';
import {
  currentName, faceUpMonsters, inMonsterZone, isTunerNow, levelOf, hasLevel, toGY, placeMonster, log, summonableZones,
  freeMainZones, usableExtraZones, other, fieldMonsters, isOnField, destroy, emit,
} from '../../../state';
import { isMonsterEffect, negateLink, sourceOf, specialSummon, summonAfterResolution, type SpecialSummonOpts } from '../../../commands';

// ---------------------------------------------------------------------------------------------------------------
// Card ids
// ---------------------------------------------------------------------------------------------------------------
export const CUE = 'kewl-tune-cue';
export const RECO = 'kewl-tune-reco';
export const MIX = 'kewl-tune-mix';
export const CLIP = 'kewl-tune-clip';
export const HARMONIA = 'fydraulis-harmonia';
export const JJ = 'jj-kewl-tune';
export const KTS = 'kewl-tune-synchro';
export const OVERTAKE = 'synchro-overtake';
export const GENESIS = 'duelist-genesis';
export const FV = 'the-fallen-and-the-virtuous';
export const OVER_TUNING = 'over-tuning';
export const REFRAMING = 'mannadium-reframing';
export const B2B = 'kewl-tune-b2b';
export const CRACKLE = 'kewl-tune-crackle';
export const RS = 'kewl-tune-rs';
export const REMIX = 'kewl-tune-remix';
export const TRACK_MAKER = 'kewl-tune-track-maker';
export const LOUDNESS_WAR = 'kewl-tune-loudness-war';
export const ZALEN = 'zalen-the-shackled-dragon';
export const PEGASUS = 'wind-pegasus-ignister';
export const MALONG = 'golden-cloud-beast-malong';
export const VISAS = 'visas-amritara';
export const ECCLESIA = 'ecclesia-and-the-dark-dragon';
export const ALBION = 'albion-the-branded-dragon';

/** Synchro Monsters of the M2 Extra Deck (they get the hand-material procedure). */
export const M2_SYNCHROS = [B2B, CRACKLE, RS, REMIX, TRACK_MAKER, LOUDNESS_WAR, ZALEN, PEGASUS, MALONG, VISAS, ECCLESIA];
/** Cards whose "If this card on the field would be used as Synchro Material, 1 Tuner in your hand can be used…" clause. */
export const CLAUSE = new Set([CUE, RECO, CLIP, MIX, TRACK_MAKER]);

export const isKewlTune = (name: string) => inArchetype(name, 'Kewl Tune');
export const isKewlTuneMonster = (d: CardData) => d.cardType === 'monster' && isKewlTune(d.name);
export const nameOfId = (id: string) => getCard(id).name;

/** Another module (M1/M3…) already registered this card: do not register it twice. Our own ids start with "m2-". */
export function claimed(cardId: string): boolean {
  return effectsOf(cardId).some((e) => !e.id.startsWith('m2-')) || continuousOf(cardId).some((d) => !d.id.startsWith('m2-'));
}

// ---------------------------------------------------------------------------------------------------------------
// Small helpers shared by the card files
// ---------------------------------------------------------------------------------------------------------------
export const top = (s: GameState): ChainLink | undefined => s.chain[s.chain.length - 1];
/** Material trigger: "If this card is sent to the GY as Synchro Material". */
export const sentAsSynchroMaterial = (ev: { t: string; uid?: string; asMaterial?: string }, uid: string) => ev.t === 'toGY' && ev.uid === uid && ev.asMaterial === 'synchro';
/** Summon trigger: "If this card is Normal or Special Summoned" (Flip Summons excluded). */
export const summonedNotFlip = (ev: { t: string; uid?: string; kind?: string }, uid: string) => ev.t === 'summon' && ev.uid === uid && ev.kind !== 'flip';
export const specialSummonedEv = (ev: { t: string; uid?: string; kind?: string }, uid: string) => ev.t === 'summon' && ev.uid === uid && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip';
/** Was this card Synchro Summoned the last time it entered the field? (scans the event log backwards) */
export function lastSummonKind(s: GameState, uid: string): string | undefined {
  for (let i = s.events.length - 1; i >= 0; i--) { const e = s.events[i]; if (e.t === 'summon' && e.uid === uid) return e.kind; }
  return undefined;
}
export function hasTunerInFieldOrGY(s: GameState, p: PlayerId): boolean {
  if (faceUpMonsters(s, p).some((m) => isTunerNow(s, m.uid))) return true;
  return s.players[p].gy.some((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && !!d.isTuner; });
}
export function tunersInGYs(s: GameState): number {
  let n = 0;
  for (const p of [0, 1] as PlayerId[]) for (const u of s.players[p].gy) { const d = getCard(s.cards[u].cardId); if (d.cardType === 'monster' && d.isTuner) n++; }
  return n;
}
/** First free zone for a monster Special Summoned by this deck's effects (no zone prompt: zones never matter for Kewl Tune). */
export function autoZone(s: GameState, p: PlayerId, fromExtra: boolean): Location | undefined {
  return summonableZones(s, p, { fromExtra, needsLink: false })[0];
}
/** Special Summon by effect with an automatic zone (the controller still picks the battle position). */
export function summonTo(ctx: Ctx, uid: string, o: SpecialSummonOpts = {}): boolean {
  const player = o.player ?? ctx.player;
  const zone = autoZone(ctx.s, player, ctx.s.cards[uid].loc.zone === 'extra');
  if (!zone) { log(ctx.s, `No Monster Zone available for ${currentName(ctx.s, uid)}`); return false; }
  return specialSummon(ctx, uid, { choosePosition: true, zone, ...o });
}
export function canSpecialSummonNow(s: GameState, p: PlayerId, cardId: string): boolean {
  return freeMainZones(s, p).length > 0 && summonForbidden(s, p, cardId, 'special', true) === null;
}
/** "negate that effect, and if you do, destroy that card" (Zalen) — destroys the card if it is still the same card on the field. */
export function negateLinkThenDestroy(ctx: Ctx, linkId: number, by: string) {
  const s = ctx.s;
  const l = s.chain.find((x) => x.id === linkId);
  if (!l || l.negated) return;
  negateLink(s, l.id, by, 'effect');
  const c = s.cards[l.uid];
  if (!c) return;
  if (isOnField(c) && c.entryId === l.entryId) { destroy(s, c.uid, 'effect', { src: sourceOf(ctx) }); return; }
  if (c.loc.zone === 'hand' && l.fromZone === 'hand') { emit(s, { t: 'destroy', uid: c.uid, by: 'effect', player: c.controller, byPlayer: ctx.player }); toGY(s, c.uid, { byEffect: true, byPlayer: ctx.player }); }
}

// ---------------------------------------------------------------------------------------------------------------
// Player restrictions (stored in flags, enforced by anchored continuous effects)
// ---------------------------------------------------------------------------------------------------------------
export const LOCK = {
  /** "you cannot Special Summon for the rest of this turn, except Tuners" (Cue, JJ, Kewl Tune Synchro). */
  tunerOnly: 'm2:tunerOnly',
  /** "you cannot Special Summon (monsters) from the Extra Deck … except Synchro Monsters" (Synchro Overtake, Over Tuning). */
  edSynchroOnly: 'm2:edSynchroOnly',
  /** Harmonia: "you cannot activate the effects of monsters Special Summoned from the Extra Deck until the end of your next turn …, except Synchro Monsters" (duelMem: last turn number). */
  harmonia: 'm2:harmoniaUntil',
};
registerRestriction({
  id: LOCK.tunerOnly, label: 'You cannot Special Summon for the rest of this turn, except Tuners',
  forbidSummon: (_s, _p, cardId, kind) => (kind !== 'normal' && kind !== 'tribute' && kind !== 'flip' && !getCard(cardId).isTuner ? 'You cannot Special Summon for the rest of this turn, except Tuners' : null),
});
registerRestriction({
  id: LOCK.edSynchroOnly, label: 'You cannot Special Summon from the Extra Deck this turn, except Synchro Monsters',
  forbidSummon: (_s, _p, _cardId, kind) => (kind === 'fusion' || kind === 'xyz' || kind === 'link' ? 'You cannot Special Summon from the Extra Deck this turn, except Synchro Monsters' : null),
});
registerRestriction({
  id: LOCK.harmonia, label: 'Fydraulis Harmonia: no effects of monsters Special Summoned from the Extra Deck, except Synchro Monsters',
  forbidActivation: (_s, _p, c, eff) => {
    if (!isMonsterEffect(c.cardId, eff, c.loc.zone) || !inMonsterZone(c) || !c.fromExtra || !c.special) return null;
    return getCard(c.cardId).monsterKind === 'synchro' ? null : 'Fydraulis Harmonia: you cannot activate the effects of monsters Special Summoned from the Extra Deck, except Synchro Monsters';
  },
});
export function lockTunerOnly(s: GameState, p: PlayerId, by: string) {
  const f = s.players[p].flags;
  if (!f.turnMem[LOCK.tunerOnly]) log(s, `${by}: for the rest of this turn ${p === 0 ? 'you' : 'the opponent'} cannot Special Summon, except Tuners`);
  f.turnMem[LOCK.tunerOnly] = true;
  addRestriction(s, p, LOCK.tunerOnly);
}
export function lockExtraDeckSynchroOnly(s: GameState, p: PlayerId, by: string) {
  const f = s.players[p].flags;
  if (!f.turnMem[LOCK.edSynchroOnly]) log(s, `${by}: for the rest of this turn ${p === 0 ? 'you' : 'the opponent'} cannot Special Summon from the Extra Deck, except Synchro Monsters`);
  f.turnMem[LOCK.edSynchroOnly] = true;
  addRestriction(s, p, LOCK.edSynchroOnly);
}
/** Harmonia: "until the end of your next turn" (turn number `until`). */
export function lockHarmonia(s: GameState, p: PlayerId, until: number) {
  s.players[p].flags.duelMem[LOCK.harmonia] = Math.max(Number(s.players[p].flags.duelMem[LOCK.harmonia] ?? -1), until);
  addRestriction(s, p, LOCK.harmonia, { untilTurn: until });
}

// ---------------------------------------------------------------------------------------------------------------
// Synchro Summons with the hand-material clause
// ---------------------------------------------------------------------------------------------------------------
/** The clause of this face-up monster applies (it is a clause card, face-up in a Monster Zone, its effects not negated). */
export function clauseActive(s: GameState, uid: string): boolean {
  const c = s.cards[uid];
  return !!c && CLAUSE.has(c.cardId) && inMonsterZone(c) && c.faceUp && !effectsNegated(s, c);
}
/** Why these materials cannot Synchro Summon that monster (null = legal). Field materials: face-up monsters you control;
 *  at most 1 Tuner from your hand, only if a field material's clause applies. */
export function synchroError(s: GameState, player: PlayerId, synchroUid: string, materials: string[]): string | null {
  const c = s.cards[synchroUid];
  if (!c || c.loc.zone !== 'extra' || c.owner !== player || c.faceUp) return 'That monster is not face-down in your Extra Deck';
  const d = getCard(c.cardId);
  if (d.monsterKind !== 'synchro') return `${d.name} is not a Synchro Monster`;
  const why = summonForbidden(s, player, c.cardId, 'synchro', false);
  if (why) return why;
  const req = synchroReq(c.cardId);
  if (!req) return 'This Synchro Monster is not supported by the engine';
  if (materials.length < 2) return 'A Synchro Summon needs 2 or more materials';
  if (new Set(materials).size !== materials.length) return 'Duplicate material';
  const mine = new Set(faceUpMonsters(s, player).map((m) => m.uid));
  const hand = materials.filter((m) => !mine.has(m));
  for (const m of hand) { const mc = s.cards[m]; if (!mc || mc.loc.zone !== 'hand' || mc.owner !== player) return 'Materials must be face-up monsters you control (plus at most 1 Tuner from your hand)'; }
  if (hand.length > 1) return 'Only 1 Tuner in your hand can be used as Synchro Material';
  if (hand.length === 1) {
    if (getCard(s.cards[hand[0]].cardId).cardType !== 'monster' || !isTunerNow(s, hand[0])) return 'The material from your hand must be a Tuner';
    if (!materials.some((m) => mine.has(m) && clauseActive(s, m))) return 'A Tuner in your hand can be used only together with a face-up "Kewl Tune" monster whose material clause applies';
  }
  for (const m of materials) {
    if (s.cards[m].mem?.['no-synchro-material-turn'] === s.turn) return `${currentName(s, m)} cannot be used as Synchro Material this turn`;
    if (!hasLevel(s, m)) return 'Xyz and Link Monsters have no Level';
  }
  const tuners = materials.filter((m) => req.tuner(s, m));
  const rest = materials.filter((m) => !tuners.includes(m));
  if (tuners.length < req.tuners[0] || tuners.length > req.tuners[1]) return `Needs ${req.text}`;
  if (rest.length < req.nonTuners[0] || rest.length > req.nonTuners[1] || !rest.every((m) => req.nonTuner(s, m))) return `Needs ${req.text}`;
  if (req.check && !req.check(s, materials)) return `Needs ${req.text}`;
  const total = materials.reduce((a, m) => a + levelOf(s, m), 0);
  if (total !== (d.level ?? 0)) return `The Levels of the materials must add up to ${d.level} (they add up to ${total})`;
  const fieldZoneFreed = materials.some((m) => { const mc = s.cards[m]; return inMonsterZone(mc); });
  if (!fieldZoneFreed && freeMainZones(s, player).length === 0 && usableExtraZones(s, player).length === 0) return 'No zone for the Synchro Monster';
  return null;
}
export interface SynchroCombo { synchro: string; materials: string[] }
export interface ComboOpts {
  /** Only Tuner Synchro Monsters ("Synchro Summon 1 Tuner Synchro Monster"). */
  tunerOnly?: boolean;
  /** require: exactly 1 hand material; allow: 0 or 1; forbid: field only. */
  hand?: 'require' | 'allow' | 'forbid';
  /** Only this Extra Deck card. */
  only?: string;
  /** Max combos per Synchro Monster. */
  perCard?: number;
  /** Stop after this many combos in total. */
  max?: number;
}
/** Legal (Synchro Monster, materials) combinations, deduplicated by card names. */
export function synchroCombos(s: GameState, player: PlayerId, o: ComboOpts = {}): SynchroCombo[] {
  const out: SynchroCombo[] = [];
  const handMode = o.hand ?? 'allow';
  const field = faceUpMonsters(s, player).filter((m) => hasLevel(s, m.uid)).map((m) => m.uid);
  const anyClause = field.some((u) => clauseActive(s, u));
  const handT: string[] = [];
  if (anyClause && handMode !== 'forbid') {
    const seen = new Set<string>();
    for (const u of s.players[player].hand) {
      const d = getCard(s.cards[u].cardId);
      if (d.cardType !== 'monster' || !d.isTuner || !hasLevel(s, u) || seen.has(d.id)) continue;
      seen.add(d.id); handT.push(u);
    }
  }
  if (handMode === 'require' && !handT.length) return out;
  const lv = new Map<string, number>();
  for (const u of [...field, ...handT]) lv.set(u, levelOf(s, u));
  const eds: string[] = [];
  const seenEd = new Set<string>();
  for (const u of s.players[player].extra) {
    const c = s.cards[u];
    if (c.faceUp || (o.only && u !== o.only)) continue;
    const d = getCard(c.cardId);
    if (d.monsterKind !== 'synchro' || seenEd.has(d.id)) continue;
    if (o.tunerOnly && !d.isTuner) continue;
    seenEd.add(d.id); eds.push(u);
  }
  const keyOf = (syn: string, mats: string[]) => `${s.cards[syn].cardId}|${mats.map((m) => `${s.cards[m].cardId}${s.cards[m].loc.zone === 'hand' ? '@h' : ''}`).sort().join('+')}`;
  const seenKeys = new Set<string>();
  for (const syn of eds) {
    const target = getCard(s.cards[syn].cardId).level ?? 0;
    let found = 0;
    const tryCombo = (mats: string[]) => {
      if (found >= (o.perCard ?? 99) || (o.max && out.length >= o.max)) return;
      const k = keyOf(syn, mats);
      if (seenKeys.has(k)) return;
      if (synchroError(s, player, syn, mats) !== null) return;
      seenKeys.add(k); out.push({ synchro: syn, materials: mats }); found++;
    };
    // subsets of field materials (sum pruned), optionally + 1 hand Tuner
    const rec = (i: number, acc: string[], sum: number) => {
      if (found >= (o.perCard ?? 99) || (o.max && out.length >= o.max)) return;
      if (sum === target && acc.length >= 2 && handMode !== 'require') tryCombo(acc.slice());
      if (acc.length >= 1 && handT.length) for (const h of handT) if (sum + lv.get(h)! === target && acc.length + 1 >= 2) tryCombo([...acc, h]);
      if (acc.length >= 5) return;
      for (let j = i; j < field.length; j++) {
        const l = lv.get(field[j])!;
        if (sum + l > target) continue;
        acc.push(field[j]); rec(j + 1, acc, sum + l); acc.pop();
      }
    };
    rec(0, [], 0);
    if (o.max && out.length >= o.max) break;
  }
  return out;
}
export function comboLabel(s: GameState, c: SynchroCombo): string {
  return `${currentName(s, c.synchro)} (${c.materials.map((m) => `${currentName(s, m)}${s.cards[m].loc.zone === 'hand' ? ' [hand]' : ''}`).join(' + ')})`;
}
/**
 * Perform a Synchro Summon "immediately after this effect resolves". Engine rule (`summonAfterResolution`, RULES_SCOPE §4):
 * if the effect resolved as Chain Link 1 the Summon happens after the Chain and the opponent may negate it (Solemn
 * Warning); chained to something else it happens mid-Chain and cannot be negated.
 */
export function synchroNow(ctx: Ctx, synchroUid: string, materials: string[]): boolean {
  const s = ctx.s; const p = ctx.player;
  const err = synchroError(s, p, synchroUid, materials);
  if (err) { log(s, `Synchro Summon not possible: ${err}`); return false; }
  const c = s.cards[synchroUid];
  const d = getCard(c.cardId);
  const matNames = materials.map((m) => currentName(s, m));
  c.summonMaterials = materials.map((m) => s.cards[m].cardId);
  for (const m of materials) toGY(s, m, { asMaterial: 'synchro' });
  const zone = autoZone(s, p, true);
  if (!zone) { log(s, 'No zone for the Synchro Monster'); return false; }
  c.controller = p;
  placeMonster(s, synchroUid, zone, 'attack');
  log(s, `Synchro Summon ${d.name} (${matNames.join(' + ')})`);
  summonAfterResolution(ctx, [synchroUid], 'synchro', ['extra']);
  return true;
}
/** "…then immediately after this effect resolves, you can Synchro Summon 1 (Tuner) Synchro Monster." */
export function offerSynchro(ctx: Ctx, o: { tunerOnly: boolean; title: string }): string | null {
  const combos = synchroCombos(ctx.s, ctx.player, { tunerOnly: o.tunerOnly, hand: 'allow', perCard: 6, max: 40 });
  if (!combos.length) { log(ctx.s, `${o.title}: no Synchro Summon is possible`); return null; }
  const options: PromptOption[] = combos.map((c) => ({ label: comboLabel(ctx.s, c), value: { synchro: c.synchro, materials: c.materials }, uid: c.synchro, group: 'Synchro Summon', hint: c.materials.filter((m) => ctx.s.cards[m].loc.zone === 'hand').join(',') }));
  options.push({ label: 'Do not Synchro Summon', value: null });
  const pick = ctx.choose<SynchroCombo | null>(o.title, options);
  if (!pick) return null;
  return synchroNow(ctx, pick.synchro, pick.materials) ? pick.synchro : null;
}

/** Inherent Synchro Summon that uses 1 Tuner from the hand (the clause). Opens the Summon-negation window like any Synchro Summon. */
export const HAND_SYNCHRO_LABEL = 'Synchro Summon with 1 Tuner from your hand ("Kewl Tune" material clause)';
registerProcedure(M2_SYNCHROS.map((id) => ({
  id: `m2-hand-synchro:${id}`, cardId: id, label: HAND_SYNCHRO_LABEL, from: ['extra' as const], kind: 'synchro' as const,
  condition: (s: GameState, p: PlayerId, uid: string) => synchroCombos(s, p, { only: uid, hand: 'require', max: 1 }).length > 0,
  perform: (ctx: Ctx) => {
    const combos = synchroCombos(ctx.s, ctx.player, { only: ctx.card.uid, hand: 'require', perCard: 30 });
    if (!combos.length) throw new IllegalChoice('No legal materials');
    const mats = ctx.choose<string[]>(`Synchro Materials for ${getCard(id).name}`, combos.map((c) => ({ label: comboLabel(ctx.s, c), value: c.materials })));
    const err = synchroError(ctx.s, ctx.player, ctx.card.uid, mats);
    if (err) throw new IllegalChoice(err);
    for (const m of mats) toGY(ctx.s, m, { asMaterial: 'synchro' });
    const zone = autoZone(ctx.s, ctx.player, true);
    if (!zone) throw new IllegalChoice('No zone for the Synchro Monster');
    return { materials: mats, zone };
  },
})));

// ---------------------------------------------------------------------------------------------------------------
// Material requirements (permissive reading of "1 Tuner + 1+ Synchro Monsters", see the M2 map's rules note)
// ---------------------------------------------------------------------------------------------------------------
const allTuners = (s: GameState, uids: string[]) => uids.every((u) => isTunerNow(s, u));
const hasNamed = (s: GameState, uids: string[], name: string) => uids.some((u) => currentName(s, u) === name);
const isSynchroMonster = (s: GameState, u: string) => getCard(s.cards[u].cardId).monsterKind === 'synchro' && !s.cards[u].trapMonster;
/** All materials go in the "tuner" bucket; `check` implements the real requirement. */
export function allInCheck(text: string, min: number, check: (s: GameState, uids: string[]) => boolean) {
  return { text, tuner: () => true, nonTuner: () => false, tuners: [min, 99] as [number, number], nonTuners: [0, 0] as [number, number], check };
}
export const REQ = {
  namedPlusTuners: (name: string) => allInCheck(`"${name}" + 1+ Tuners`, 2, (s, u) => allTuners(s, u) && hasNamed(s, u, name)),
  trackMaker: allInCheck('1 "Kewl Tune" Tuner + 1+ Tuners', 2, (s, u) => allTuners(s, u) && u.some((x) => isKewlTune(currentName(s, x)))),
  twoPlusTuners: allInCheck('2+ Tuners', 2, (s, u) => allTuners(s, u)),
  /** "1 Tuner + 1+ Synchro Monsters": 1 material is a Tuner, every other one is a Synchro Monster (Synchro Tuners allowed). */
  tunerPlusSynchros: allInCheck('1 Tuner + 1+ Synchro Monsters', 2, (s, u) => u.some((t) => isTunerNow(s, t) && u.every((x) => x === t || isSynchroMonster(s, x)))),
  /** "1+ Tuners + 1 LIGHT monster": 1 material is LIGHT, every other one is a Tuner. */
  visas: allInCheck('1+ Tuners + 1 LIGHT monster', 2, (s, u) => u.some((l) => getCard(s.cards[l].cardId).attribute === 'LIGHT' && u.every((x) => x === l || isTunerNow(s, x)))),
};

// ---------------------------------------------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------------------------------------------
export function mentionsAlbaz(d: CardData): boolean { return mentions(d, 'Fallen of Albaz'); }
export function oppOf(p: PlayerId): PlayerId { return other(p); }
export function myFieldTuners(s: GameState, p: PlayerId): string[] { return fieldMonsters(s, p).filter((m) => m.faceUp && isTunerNow(s, m.uid)).map((m) => m.uid); }
