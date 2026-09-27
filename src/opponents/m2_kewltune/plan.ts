/**
 * M2 Kewl Tune AI — option evaluation on top of the abstract model: every "which card / which mode" decision of an
 * extender (JJ, Over Tuning, Synchro Overtake, B2B, Remix, Clip, Kewl Tune Synchro) is scored by the best board the
 * Synchro search can reach afterwards.
 */
import { getCard } from '../../cards';
import type { GameState, PlayerId } from '../../engine/types';
import { faceUpMonsters, isTunerNow, other } from '../../engine/state';
import { summonForbidden } from '../../engine/continuous';
import { abstractState, search, staticValue, usedHopt, ID, type AState } from './model';

export type Extra = Parameters<typeof abstractState>[2];
export interface Opt<T> { choice: T; value: number; gain: number }

const isMyMain = (s: GameState, p: PlayerId) => s.turnPlayer === p && (s.phase === 'main1' || s.phase === 'main2');
export function canSS(s: GameState, p: PlayerId, cardId: string): boolean {
  return s.players[p].mmz.includes(null) && summonForbidden(s, p, cardId, 'special', true) === null;
}
export function stateWith(s: GameState, p: PlayerId, extra: Extra = {}, o: { budget?: number; tunerOnly?: boolean } = {}): AState {
  const st = abstractState(s, p, extra);
  if (o.budget !== undefined) st.budget = o.budget;
  if (o.tunerOnly) st.tunerOnly = true;
  return st;
}
export function valueWith(s: GameState, p: PlayerId, extra: Extra = {}, o: { budget?: number; tunerOnly?: boolean } = {}): number {
  return search(stateWith(s, p, extra, o), { ownTurn: isMyMain(s, p) }).value;
}
/** Value of doing nothing more (no Synchro Summon from here). */
export function restValue(s: GameState, p: PlayerId): number { return staticValue(stateWith(s, p, {}, { budget: 0 })); }
export function baseValue(s: GameState, p: PlayerId): number { return valueWith(s, p, {}, isMyMain(s, p) ? {} : { budget: 0 }); }

/** Pending "add" trigger of a Reco/Mix that is about to be Summoned (its once-per-turn not used yet). */
export function addsFor(s: GameState, p: PlayerId, cardId: string): number[] {
  if (cardId === ID.RECO && !usedHopt(s, p, ID.RECO, 'add')) return [3];
  if (cardId === ID.MIX && !usedHopt(s, p, ID.MIX, 'add')) return [2];
  return [];
}
function firstIn(list: string[], s: GameState, id: string): string | undefined { return list.find((u) => s.cards[u].cardId === id); }
const kewlDeckIds = (s: GameState, p: PlayerId) => [...new Set(s.players[p].deck.map((u) => s.cards[u].cardId).filter((id) => { const d = getCard(id); return d.cardType === 'monster' && d.name.includes('Kewl Tune'); }))];

// ---------------------------------------------------------------------------------------------------------------
// JJ "Kewl Tune": Tribute 1 Tuner; add or Special Summon 1 "Kewl Tune" monster from the Deck
// ---------------------------------------------------------------------------------------------------------------
export interface JJChoice { tribute: string | null; id: string; mode: 'add' | 'ss' }
export function jjOptions(s: GameState, p: PlayerId, afterTribute = false): Opt<JJChoice>[] {
  const ps = s.players[p];
  const tributes: (string | null)[] = [];
  if (afterTribute) tributes.push(null);
  else { const seen = new Set<string>(); for (const m of faceUpMonsters(s, p)) if (isTunerNow(s, m.uid)) { const k = `${m.cardId}${m.negated ? 'n' : ''}`; if (!seen.has(k)) { seen.add(k); tributes.push(m.uid); } } }
  const base = afterTribute ? valueWith(s, p, {}, { tunerOnly: true }) : baseValue(s, p);
  const out: Opt<JJChoice>[] = [];
  for (const t of tributes) for (const id of kewlDeckIds(s, p)) {
    const u = firstIn(ps.deck, s, id)!;
    const modes: ('add' | 'ss')[] = [];
    if (!ps.flags.noAddFromDeck) modes.push('add');
    if (summonForbidden(s, p, id, 'special', true) === null && (ps.mmz.includes(null) || (!!t && s.cards[t].loc.zone === 'mmz'))) modes.push('ss');
    for (const mode of modes) {
      const extra: Extra = mode === 'add' ? { fieldRemove: t ? [t] : [], handAdd: [u] } : { fieldRemove: t ? [t] : [], fieldAdd: [u], adds: addsFor(s, p, id) };
      const v = valueWith(s, p, extra, { tunerOnly: true });
      out.push({ choice: { tribute: t, id, mode }, value: v, gain: v - base });
    }
  }
  return out;
}
export function best<T>(opts: Opt<T>[]): Opt<T> | undefined {
  let b: Opt<T> | undefined;
  for (const o of opts) if (!b || o.value > b.value + 1e-9) b = o;
  return b;
}

// ---------------------------------------------------------------------------------------------------------------
// Over Tuning: Special Summon 1 Tuner from hand / Deck / GY
// ---------------------------------------------------------------------------------------------------------------
export function overTuningOptions(s: GameState, p: PlayerId): Opt<string>[] {
  const ps = s.players[p];
  const base = baseValue(s, p);
  const out: Opt<string>[] = []; const seen = new Set<string>();
  for (const [z, list] of [['hand', ps.hand], ['deck', ps.deck], ['gy', ps.gy]] as const) for (const u of list) {
    const d = getCard(s.cards[u].cardId);
    if (d.cardType !== 'monster' || !d.isTuner || !canSS(s, p, d.id)) continue;
    const k = `${d.id}@${z}`; if (seen.has(k)) continue; seen.add(k);
    const v = valueWith(s, p, { fieldAdd: [u], handRemove: z === 'hand' ? [u] : [], adds: addsFor(s, p, d.id) });
    out.push({ choice: u, value: v, gain: v - base });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Synchro Overtake: add or Special Summon a named Synchro Material (Remix → Mix, RS → Reco, Crackle → Clip)
// ---------------------------------------------------------------------------------------------------------------
const NAMED: Record<string, string> = { [ID.REMIX]: ID.MIX, [ID.RS]: ID.RECO, [ID.CRACKLE]: ID.CLIP };
export interface OvertakeChoice { reveal: string; material: string; mode: 'add' | 'ss' }
export function overtakeOptions(s: GameState, p: PlayerId): Opt<OvertakeChoice>[] {
  const ps = s.players[p];
  const base = baseValue(s, p);
  const out: Opt<OvertakeChoice>[] = [];
  for (const [syn, mat] of Object.entries(NAMED)) {
    if (!ps.extra.some((u) => !s.cards[u].faceUp && s.cards[u].cardId === syn)) continue;
    for (const z of ['deck', 'gy'] as const) {
      const u = firstIn(ps[z], s, mat);
      if (!u) continue;
      if (!(z === 'deck' && ps.flags.noAddFromDeck)) { const v = valueWith(s, p, { handAdd: [u] }); out.push({ choice: { reveal: syn, material: u, mode: 'add' }, value: v, gain: v - base }); }
      if (canSS(s, p, mat)) { const v = valueWith(s, p, { fieldAdd: [u], adds: addsFor(s, p, mat) }); out.push({ choice: { reveal: syn, material: u, mode: 'ss' }, value: v, gain: v - base }); }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Opponent's-turn engine: B2B, Remix, Clip, Set Kewl Tune Synchro (1 immediate Synchro Summon)
// ---------------------------------------------------------------------------------------------------------------
export interface ReviveChoice { target: string; mode: 'add' | 'ss' }
export function b2bOptions(s: GameState, p: PlayerId): Opt<ReviveChoice>[] {
  const ps = s.players[p];
  const base = restValue(s, p);
  const pool = [...ps.gy, ...ps.banished.filter((u) => s.cards[u].faceUp)].filter((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && !!d.isTuner && d.level !== 10; });
  const out: Opt<ReviveChoice>[] = []; const seen = new Set<string>();
  for (const u of pool) {
    const k = `${s.cards[u].cardId}@${s.cards[u].loc.zone}`; if (seen.has(k)) continue; seen.add(k);
    const id = s.cards[u].cardId;
    const vAdd = valueWith(s, p, { handAdd: [u] }, { budget: 1 });
    out.push({ choice: { target: u, mode: 'add' }, value: vAdd, gain: vAdd - base });
    if (canSS(s, p, id)) { const vSS = valueWith(s, p, { fieldAdd: [u] }, { budget: 1 }) + (addsFor(s, p, id).length ? 6 : 0); out.push({ choice: { target: u, mode: 'ss' }, value: vSS, gain: vSS - base }); }
  }
  return out;
}
export interface RemixChoice { add: string; ss: string }
export function remixOptions(s: GameState, p: PlayerId, remixUid: string | null): Opt<RemixChoice>[] {
  const ps = s.players[p];
  const base = restValue(s, p);
  const pool = ps.gy.filter((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && !!d.isTuner && d.monsterKind !== 'synchro'; });
  const out: Opt<RemixChoice>[] = []; const seen = new Set<string>();
  for (const a of pool) for (const b of pool) {
    if (a === b) continue;
    const k = `${s.cards[a].cardId}>${s.cards[b].cardId}`; if (seen.has(k)) continue; seen.add(k);
    const v = valueWith(s, p, { fieldRemove: remixUid ? [remixUid] : [], handAdd: [a], fieldAdd: canSS(s, p, s.cards[b].cardId) || remixUid ? [b] : [] }, { budget: 1, tunerOnly: true }) + (addsFor(s, p, s.cards[b].cardId).length ? 6 : 0);
    out.push({ choice: { add: a, ss: b }, value: v, gain: v - base });
  }
  return out;
}
export function clipGain(s: GameState, p: PlayerId, clipUid: string): number {
  const v = valueWith(s, p, { handRemove: [clipUid], fieldAdd: [clipUid] }, { budget: 1, tunerOnly: true });
  return v - restValue(s, p);
}
/** Kewl Tune Synchro activated when you cannot freely Synchro Summon afterwards (Set, on the opponent's turn): the add + 1 immediate Tuner Synchro. */
export function ktsAddOptions(s: GameState, p: PlayerId, immediateOnly: boolean): Opt<string>[] {
  const ps = s.players[p];
  const base = immediateOnly ? restValue(s, p) : baseValue(s, p);
  const out: Opt<string>[] = []; const seen = new Set<string>();
  if (ps.flags.noAddFromDeck) return out;
  for (const u of ps.deck) {
    const d = getCard(s.cards[u].cardId);
    if (!d.name.includes('Kewl Tune') || d.id === ID.KTS || seen.has(d.id)) continue;
    seen.add(d.id);
    const v = valueWith(s, p, { handAdd: [u], ktsUsed: 0 }, immediateOnly ? { budget: 1, tunerOnly: true } : { tunerOnly: true });
    out.push({ choice: u, value: v, gain: v - base });
  }
  return out;
}
export function oppOf(p: PlayerId): PlayerId { return other(p); }
