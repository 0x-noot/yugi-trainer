/**
 * M2 Kewl Tune AI — an abstract model of the Kewl Tune Synchro engine and a small memoized search over it.
 *
 * The real engine is only used to read the state. The model knows: your face-up monsters with a Level, the Tuners in
 * your hand (possible hand materials through the "Kewl Tune" clause), the Synchro Monsters left in the Extra Deck, the
 * Kewl Tune cards left in the Deck (for Track Maker / Kewl Tune Synchro searches), which once-per-turn effects are
 * spent, and how many of the opponent's cards the material triggers can still remove (Mix: a monster, Reco: a
 * Spell/Trap, Track Maker: any card). It searches Synchro Summons (+ Kewl Tune Synchro activations) to depth 6 and
 * scores the end state with a simple board value. Deterministic: options are explored in a fixed order.
 */
import { getCard } from '../../cards';
import type { GameState, PlayerId } from '../../engine/types';
import {
  faceUpMonsters, levelOf, hasLevel, isTunerNow, attributeOf, fieldMonsters, spellTrapsControlled, allFieldCards, other, hoptKey,
} from '../../engine/state';
import { cannotBeDestroyed, summonForbidden } from '../../engine/continuous';
import { clauseActive } from '../../engine/effects/opp/m2_kewltune';

export const ID = {
  CUE: 'kewl-tune-cue', RECO: 'kewl-tune-reco', MIX: 'kewl-tune-mix', CLIP: 'kewl-tune-clip', HARMONIA: 'fydraulis-harmonia',
  JJ: 'jj-kewl-tune', KTS: 'kewl-tune-synchro', OVERTAKE: 'synchro-overtake', GENESIS: 'duelist-genesis', FV: 'the-fallen-and-the-virtuous',
  OVER_TUNING: 'over-tuning', REFRAMING: 'mannadium-reframing', PROSPERITY: 'pot-of-prosperity',
  B2B: 'kewl-tune-b2b', CRACKLE: 'kewl-tune-crackle', RS: 'kewl-tune-rs', REMIX: 'kewl-tune-remix', TM: 'kewl-tune-track-maker',
  LW: 'kewl-tune-loudness-war', ZALEN: 'zalen-the-shackled-dragon', PEGASUS: 'wind-pegasus-ignister', MALONG: 'golden-cloud-beast-malong',
  VISAS: 'visas-amritara', ECCLESIA: 'ecclesia-and-the-dark-dragon', ALBION: 'albion-the-branded-dragon',
  ASH: 'ash-blossom-and-joyous-spring', BELLE: 'ghost-belle-and-haunted-mansion', OGRE: 'ghost-ogre-and-snow-rabbit', VEILER: 'effect-veiler',
  DROLL: 'droll-and-lock-bird', IMPERM: 'infinite-impermanence',
} as const;
const CLAUSE_IDS = new Set<string>([ID.CUE, ID.RECO, ID.MIX, ID.CLIP, ID.TM]);
const MATERIAL_TRIGGER = new Set<string>([ID.CUE, ID.RECO, ID.MIX, ID.CLIP, ID.TM]);

/** Board value of a face-up monster of yours. */
export const FIELD_VALUE: Record<string, number> = {
  [ID.B2B]: 100, [ID.ZALEN]: 65, [ID.REMIX]: 55, [ID.LW]: 48, [ID.RS]: 45, [ID.VISAS]: 35, [ID.TM]: 25, [ID.MALONG]: 25, [ID.CRACKLE]: 22,
  [ID.PEGASUS]: 20, [ID.ECCLESIA]: 20, [ID.HARMONIA]: 25, [ID.CUE]: 8, [ID.RECO]: 8, [ID.MIX]: 8, [ID.CLIP]: 8,
};
/** Value of a card kept in the hand (interaction, or a resource for the opponent's turn). */
export const HAND_VALUE: Record<string, number> = {
  [ID.ASH]: 40, [ID.IMPERM]: 40, [ID.VEILER]: 35, [ID.OGRE]: 30, [ID.DROLL]: 30, [ID.BELLE]: 25, [ID.HARMONIA]: 25, [ID.CLIP]: 18, [ID.KTS]: 30,
  [ID.FV]: 25, [ID.CUE]: 6, [ID.RECO]: 4, [ID.MIX]: 4, [ID.JJ]: 5, [ID.GENESIS]: 6, [ID.OVERTAKE]: 8, [ID.OVER_TUNING]: 4, [ID.PROSPERITY]: 6,
};
export function fieldValue(id: string): number { return FIELD_VALUE[id] ?? Math.round((getCard(id).atk ?? 0) / 250); }
export function handValue(id: string): number { return HAND_VALUE[id] ?? 8; }
/** Removal bonus per material trigger that finds a target. */
const REMOVAL = 30;
const MINOR = 3;

export interface Mon { uid: string; id: string; lvl: number; tuner: boolean; synchro: boolean; clause: boolean; kewl: boolean; light: boolean }
export interface AState {
  field: Mon[];
  /** Monsters in hand usable as a hand material (Tuners with a Level). */
  handT: Mon[];
  /** Synchro Monster card ids left in the Extra Deck (with repeats). */
  ed: string[];
  /** Kewl Tune cards in the Deck (card ids, with repeats) that a search can add. */
  deckKT: string[];
  ktsHand: number;
  ktsLeft: number;
  tmSearch: boolean;
  crackleRevive: boolean;
  /** Material triggers already used this turn (card ids). */
  matUsed: string[];
  /** Removable opponent cards: monsters (Mix), Spells/Traps (Reco), any (Track Maker). */
  tgt: { mon: number; st: number; any: number };
  tunerOnly: boolean;
  /** Pending "add 1 Kewl Tune monster except Level N" triggers (Reco/Mix just Summoned) — resolved first. */
  adds: number[];
  /** Synchro Summons still possible (Infinity in your own Main Phase; 1 for "then immediately after this effect resolves"). */
  budget: number;
  bonus: number;
  /** For in-model uids of added cards. */
  seq: number;
}

const mkMon = (uid: string, id: string, lvl: number, clause: boolean): Mon => {
  const d = getCard(id);
  return { uid, id, lvl, tuner: !!d.isTuner, synchro: d.monsterKind === 'synchro', clause, kewl: d.name.includes('Kewl Tune'), light: d.attribute === 'LIGHT' };
};
export function monFromCard(s: GameState, uid: string, onField: boolean): Mon {
  const c = s.cards[uid];
  const d = getCard(c.cardId);
  return { uid, id: c.cardId, lvl: levelOf(s, uid), tuner: isTunerNow(s, uid), synchro: d.monsterKind === 'synchro' && !c.trapMonster, clause: onField ? clauseActive(s, uid) : CLAUSE_IDS.has(c.cardId), kewl: d.name.includes('Kewl Tune'), light: (onField ? attributeOf(s, uid) : d.attribute) === 'LIGHT' };
}
export function usedHopt(s: GameState, p: PlayerId, cardId: string, key: string): boolean { return s.players[p].hopt.includes(hoptKey(getCard(cardId).name, key)); }

/** Opponent cards the material triggers can remove (not "cannot be destroyed by card effects"). */
export function removableTargets(s: GameState, p: PlayerId): AState['tgt'] {
  const o = other(p);
  const src = { player: p, activated: true, targets: true, monsterEffect: true };
  const mon = fieldMonsters(s, o).filter((m) => !cannotBeDestroyed(s, m, 'effect', src)).length;
  const st = spellTrapsControlled(s, o).filter((c) => !cannotBeDestroyed(s, c, 'effect', src)).length;
  return { mon, st, any: allFieldCards(s, o).length };
}

/** Build the abstract state from the real one. `extra` lets callers apply hypothetical changes first. */
export function abstractState(s: GameState, p: PlayerId, extra: { handAdd?: string[]; handRemove?: string[]; fieldAdd?: string[]; fieldRemove?: string[]; adds?: number[]; ktsUsed?: number } = {}): AState {
  const ps = s.players[p];
  const rm = new Set([...(extra.fieldRemove ?? []), ...(extra.handRemove ?? [])]);
  const field = faceUpMonsters(s, p).filter((m) => hasLevel(s, m.uid) && !rm.has(m.uid)).map((m) => monFromCard(s, m.uid, true));
  for (const u of extra.fieldAdd ?? []) if (!field.some((m) => m.uid === u)) field.push(monFromCard(s, u, false));
  const handIds = ps.hand.filter((u) => !rm.has(u)).concat((extra.handAdd ?? []).filter((u) => !ps.hand.includes(u)));
  const handT = handIds.filter((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && !!d.isTuner && d.monsterKind !== 'xyz' && d.monsterKind !== 'link'; }).map((u) => monFromCard(s, u, false));
  const ed = ps.extra.filter((u) => !s.cards[u].faceUp && getCard(s.cards[u].cardId).monsterKind === 'synchro').map((u) => s.cards[u].cardId);
  const addedIds = new Set([...(extra.handAdd ?? []), ...(extra.fieldAdd ?? [])]);
  // Droll & Lock Bird: nothing can be added from the Deck for the rest of the turn (searches and Kewl Tune Synchro are dead).
  const deckKT = ps.flags.noAddFromDeck ? [] : ps.deck.filter((u) => !addedIds.has(u) && getCard(s.cards[u].cardId).name.includes('Kewl Tune')).map((u) => s.cards[u].cardId);
  const ktsUsedNow = ps.activatedNames.filter((n) => n === 'Kewl Tune Synchro').length + (extra.ktsUsed ?? 0);
  const tunerOnly = !!ps.flags.turnMem['m2:tunerOnly'];
  return {
    field, handT, ed, deckKT,
    ktsHand: handIds.filter((u) => s.cards[u].cardId === ID.KTS).length,
    ktsLeft: Math.max(0, 2 - ktsUsedNow),
    tmSearch: !usedHopt(s, p, ID.TM, 'search'),
    crackleRevive: !usedHopt(s, p, ID.CRACKLE, 'revive'),
    matUsed: [...MATERIAL_TRIGGER].filter((id) => usedHopt(s, p, id, 'material')),
    tgt: removableTargets(s, p),
    tunerOnly: tunerOnly || summonForbidden(s, p, ID.PEGASUS, 'synchro', false) !== null,
    adds: extra.adds ?? [],
    budget: s.turnPlayer === p && (s.phase === 'main1' || s.phase === 'main2') ? 99 : 0,
    bonus: 0, seq: 0,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------------------------------------------
export type AMove =
  | { t: 'synchro'; id: string; mats: string[]; hand: string | null }
  | { t: 'kts'; add: string }
  | { t: 'add'; id: string | null };

function reqOk(id: string, mats: Mon[]): boolean {
  const allT = mats.every((m) => m.tuner);
  const named = (n: string) => mats.some((m) => m.id === n);
  switch (id) {
    case ID.REMIX: return allT && named(ID.MIX);
    case ID.RS: return allT && named(ID.RECO);
    case ID.CRACKLE: return allT && named(ID.CLIP);
    case ID.TM: return allT && mats.some((m) => m.kewl);
    case ID.LW: return allT;
    case ID.B2B: case ID.ZALEN: return mats.some((t) => t.tuner && mats.every((x) => x === t || x.synchro));
    case ID.VISAS: return mats.some((l) => l.light && mats.every((x) => x === l || x.tuner));
    default: return mats.filter((m) => m.tuner).length === 1;
  }
}
function uniq<T>(xs: T[]): T[] { return [...new Set(xs)]; }

export function movesOf(st: AState, ownTurn: boolean): AMove[] {
  const out: AMove[] = [];
  if (ownTurn && st.ktsHand > 0 && st.ktsLeft > 0) for (const id of uniq(st.deckKT).filter((x) => x !== ID.KTS)) out.push({ t: 'kts', add: id });
  if (st.budget <= 0) return out;
  const edIds = uniq(st.ed).filter((id) => !st.tunerOnly || !!getCard(id).isTuner);
  const seen = new Set<string>();
  const field = st.field;
  const anyClause = field.some((m) => m.clause);
  const handT: Mon[] = [];
  if (anyClause) { const hs = new Set<string>(); for (const h of st.handT) if (!hs.has(h.id)) { hs.add(h.id); handT.push(h); } }
  for (const id of edIds) {
    const target = getCard(id).level ?? 0;
    const rec = (i: number, acc: Mon[], sum: number) => {
      if (sum === target && acc.length >= 2) push(id, acc, null);
      if (acc.length >= 1 && acc.some((m) => m.clause)) for (const h of handT) if (sum + h.lvl === target) push(id, [...acc, h], h);
      if (acc.length >= 4) return;
      for (let j = i; j < field.length; j++) { if (sum + field[j].lvl > target) continue; acc.push(field[j]); rec(j + 1, acc, sum + field[j].lvl); acc.pop(); }
    };
    const push = (sid: string, mats: Mon[], hand: Mon | null) => {
      if (!reqOk(sid, mats)) return;
      const k = `${sid}|${mats.map((m) => `${m.id}${m.clause ? 'c' : ''}${m === hand ? 'h' : ''}`).sort().join(',')}`;
      if (seen.has(k)) return; seen.add(k);
      out.push({ t: 'synchro', id: sid, mats: mats.map((m) => m.uid), hand: hand?.uid ?? null });
    };
    rec(0, [], 0);
  }
  return out;
}

export function applyMove(st: AState, mv: AMove): AState {
  const n: AState = { ...st, field: st.field.slice(), handT: st.handT.slice(), ed: st.ed.slice(), deckKT: st.deckKT.slice(), matUsed: st.matUsed.slice(), tgt: { ...st.tgt }, adds: st.adds.slice() };
  const addCard = (id: string) => {
    const i = n.deckKT.indexOf(id); if (i >= 0) n.deckKT.splice(i, 1);
    const d = getCard(id);
    if (id === ID.KTS) n.ktsHand++;
    else if (d.cardType === 'monster' && d.isTuner) n.handT.push(mkMon(`add${n.seq++}`, id, d.level ?? 0, CLAUSE_IDS.has(id)));
    else n.bonus += handValue(id);
  };
  if (mv.t === 'add') { n.adds.shift(); if (mv.id) addCard(mv.id); return n; }
  if (mv.t === 'kts') { n.ktsHand--; n.ktsLeft--; n.tunerOnly = true; n.budget = Math.max(n.budget, 1); addCard(mv.add); return n; }
  n.budget--;
  // Synchro
  const matSet = new Set(mv.mats);
  const mats = [...n.field.filter((m) => matSet.has(m.uid)), ...n.handT.filter((m) => matSet.has(m.uid))];
  n.field = n.field.filter((m) => !matSet.has(m.uid));
  n.handT = n.handT.filter((m) => !matSet.has(m.uid));
  n.ed.splice(n.ed.indexOf(mv.id), 1);
  const d = getCard(mv.id);
  n.field.push(mkMon(`syn${n.seq++}`, mv.id, d.level ?? 0, CLAUSE_IDS.has(mv.id)));
  for (const m of mats) {
    if (MATERIAL_TRIGGER.has(m.id) && !n.matUsed.includes(m.id)) {
      if (m.id === ID.MIX && n.tgt.mon > 0) { n.bonus += REMOVAL; n.tgt.mon--; n.tgt.any--; n.matUsed.push(m.id); }
      else if (m.id === ID.RECO && n.tgt.st > 0) { n.bonus += REMOVAL; n.tgt.st--; n.tgt.any--; n.matUsed.push(m.id); }
      else if (m.id === ID.TM && n.tgt.any > 0) { n.bonus += REMOVAL; n.tgt.any--; n.matUsed.push(m.id); }
      else if (m.id === ID.CUE || m.id === ID.CLIP) { n.bonus += MINOR; n.matUsed.push(m.id); }
    }
    if (m.id === ID.CRACKLE && n.crackleRevive) { n.crackleRevive = false; n.field.push(mkMon(`rev${n.seq++}`, ID.CRACKLE, 5, false)); n.bonus += MINOR; }
  }
  if (mv.id === ID.TM && n.tmSearch) { n.tmSearch = false; n.adds.push(-1); }
  if (mv.id === ID.CRACKLE) n.bonus += MINOR;
  return n;
}
/** Track Maker's search adds any "Kewl Tune" card (encoded as adds level -1 = any, KTS included). */
function addMoves(st: AState): AMove[] {
  const lv = st.adds[0];
  const ids = uniq(st.deckKT).filter((id) => { const d = getCard(id); return lv === -1 ? true : d.cardType === 'monster' && d.level !== lv; });
  return [...ids.map((id) => ({ t: 'add' as const, id })), { t: 'add', id: null }];
}

export function staticValue(st: AState): number {
  let v = st.bonus;
  for (const m of st.field) v += fieldValue(m.id);
  for (const h of st.handT) v += handValue(h.id);
  v += st.ktsHand * handValue(ID.KTS);
  return v;
}
/** Real cards are keyed by uid (plans name them); cards created inside the search by card id. */
const monKey = (m: Mon) => (/^(syn|add|rev)\d/.test(m.uid) ? m.id : m.uid) + (m.clause ? 'c' : '');
const keyOf = (st: AState, ownTurn: boolean) => [
  st.field.map(monKey).sort().join(','), st.handT.map(monKey).sort().join(','), st.ed.slice().sort().join(','),
  st.deckKT.slice().sort().join(','), st.ktsHand, st.ktsLeft, st.tmSearch ? 1 : 0, st.crackleRevive ? 1 : 0, st.matUsed.slice().sort().join(','),
  `${st.tgt.mon}/${st.tgt.st}/${st.tgt.any}`, st.tunerOnly ? 1 : 0, st.adds.join(','), ownTurn ? 1 : 0, Math.min(st.budget, 9),
].join('|');

export interface PlanResult { value: number; plan: AMove[] }
/** Exact search results are pure functions of the abstract state, so they are shared across calls (bounded cache).
 *  Results cut short by the node budget are kept only for the current call (the cache never changes a decision). */
const MEMO = new Map<string, { gain: number; plan: AMove[] }>();
/** Best reachable value (and the move sequence) from this state. */
export function search(root: AState, opts: { ownTurn: boolean; depth?: number } = { ownTurn: true }): PlanResult {
  if (MEMO.size > 60000) MEMO.clear();
  const local = new Map<string, { gain: number; plan: AMove[] }>();
  const depth0 = opts.depth ?? 6;
  let nodes = 0; let cuts = 0;
  const rec = (st: AState, depth: number): { gain: number; plan: AMove[] } => {
    const key = `${depth}|${keyOf(st, opts.ownTurn)}`;
    const hit = MEMO.get(key) ?? local.get(key);
    if (hit) return hit;
    nodes++;
    const cuts0 = cuts;
    const base = staticValue(st) - st.bonus;
    let best = { gain: st.adds.length ? -1e9 : base, plan: [] as AMove[] };
    if (depth > 0 && nodes >= 20000) cuts++;
    if (depth > 0 && nodes < 20000) {
      const ms = st.adds.length ? addMoves(st) : movesOf(st, opts.ownTurn);
      for (const mv of ms) {
        const child = applyMove(st, mv);
        const r = rec(child, mv.t === 'add' ? depth : depth - 1);
        const g = r.gain + (child.bonus - st.bonus);
        if (g > best.gain + 1e-9) best = { gain: g, plan: [mv, ...r.plan] };
      }
    }
    if (st.adds.length && best.gain === -1e9) best = { gain: base, plan: [] };
    (cuts === cuts0 ? MEMO : local).set(key, best);
    return best;
  };
  const r = rec(root, depth0);
  return { value: root.bonus + r.gain, plan: r.plan };
}
export function bestValue(st: AState, ownTurn = true): number { return search(st, { ownTurn }).value; }
