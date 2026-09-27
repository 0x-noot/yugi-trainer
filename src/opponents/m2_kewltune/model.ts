/**
 * M2 Kewl Tune AI — an abstract model of the Kewl Tune Synchro engine and a small memoized search over it.
 *
 * The real engine is only used to read the state. The model knows: your face-up monsters with a Level, the Tuners in
 * your hand (possible hand materials through the "Kewl Tune" clause), the Synchro Monsters left in the Extra Deck, the
 * Kewl Tune cards left in the Deck (for Track Maker / Kewl Tune Synchro searches), which once-per-turn effects are
 * spent, and how many of the opponent's cards the material triggers can still remove (Mix: a monster, Reco: a
 * Spell/Trap, Track Maker: any card). It searches Synchro Summons (+ Kewl Tune Synchro activations) up to depth 6 and
 * scores the end state with a simple board value. Deterministic: options are explored in a fixed order, and each AI
 * decision gets a fixed node budget with iterative deepening (`planDecision`), so no decision takes more than ~250 ms
 * on a laptop (before: up to ~2 s on some turn-1 hands).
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
  /** Order-free signatures of `ed` / `deckKT` (interned codes, sorted) kept up to date by applyMove: cheap memo keys. */
  edSig: string;
  deckSig: string;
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

// Memo keys: card ids interned to one-character codes (the codes only ever serve as equality keys, never as an order that
// could change a decision, so the interning order does not matter).
const CODE = new Map<string, string>();
function code(id: string): string { let c = CODE.get(id); if (c === undefined) { c = String.fromCharCode(0x100 + CODE.size); CODE.set(id, c); } return c; }
const sig = (ids: string[]) => ids.map(code).sort().join('');
const removeOne = (sg: string, ch: string) => { const i = sg.indexOf(ch); return i < 0 ? sg : sg.slice(0, i) + sg.slice(i + 1); };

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
    field, handT, ed, deckKT, edSig: sig(ed), deckSig: sig(deckKT),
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

export function movesOf(st: AState, ownTurn: boolean, firstOnly = false): AMove[] {
  const out: AMove[] = [];
  if (ownTurn && st.ktsHand > 0 && st.ktsLeft > 0) for (const id of uniq(st.deckKT).filter((x) => x !== ID.KTS)) out.push({ t: 'kts', add: id });
  if (st.budget <= 0 || (firstOnly && out.length)) return out;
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
      if (firstOnly && out.length) return;
      const k = `${sid}|${mats.map((m) => `${code(m.id)}${m.clause ? 'c' : ''}${m === hand ? 'h' : ''}`).sort().join('')}`;
      if (seen.has(k)) return; seen.add(k);
      out.push({ t: 'synchro', id: sid, mats: mats.map((m) => m.uid), hand: hand?.uid ?? null });
    };
    rec(0, [], 0);
    if (firstOnly && out.length) return out;
  }
  return out;
}

export function applyMove(st: AState, mv: AMove): AState {
  // Copy-on-write: the child shares every array this move does not change (arrays are never mutated in place).
  const n: AState = { ...st };
  const addCard = (id: string) => {
    const i = n.deckKT.indexOf(id); if (i >= 0) { n.deckKT = n.deckKT.slice(); n.deckKT.splice(i, 1); n.deckSig = removeOne(n.deckSig, code(id)); }
    const d = getCard(id);
    if (id === ID.KTS) n.ktsHand++;
    else if (d.cardType === 'monster' && d.isTuner) n.handT = [...n.handT, mkMon(`add${n.seq++}`, id, d.level ?? 0, CLAUSE_IDS.has(id))];
    else n.bonus += handValue(id);
  };
  if (mv.t === 'add') { n.adds = st.adds.slice(1); if (mv.id) addCard(mv.id); return n; }
  if (mv.t === 'kts') { n.ktsHand--; n.ktsLeft--; n.tunerOnly = true; n.budget = Math.max(n.budget, 1); addCard(mv.add); return n; }
  n.budget--;
  // Synchro
  const mats: Mon[] = [];
  const field: Mon[] = [];
  for (const m of st.field) (mv.mats.includes(m.uid) ? mats : field).push(m);
  if (mv.hand !== null || st.handT.some((m) => mv.mats.includes(m.uid))) {
    const handT: Mon[] = [];
    for (const m of st.handT) (mv.mats.includes(m.uid) ? mats : handT).push(m);
    n.handT = handT;
  }
  const ei = n.ed.indexOf(mv.id);
  if (ei >= 0) { n.ed = n.ed.slice(); n.ed.splice(ei, 1); n.edSig = removeOne(n.edSig, code(mv.id)); }
  const d = getCard(mv.id);
  field.push(mkMon(`syn${n.seq++}`, mv.id, d.level ?? 0, CLAUSE_IDS.has(mv.id)));
  n.field = field;
  let matUsed = st.matUsed; let tgt = st.tgt;
  const use = (id: string) => { if (matUsed === st.matUsed) matUsed = matUsed.slice(); matUsed.push(id); };
  const hit = (k: 'mon' | 'st' | null) => { if (tgt === st.tgt) tgt = { ...tgt }; if (k) tgt[k]--; tgt.any--; n.bonus += REMOVAL; };
  for (const m of mats) {
    if (MATERIAL_TRIGGER.has(m.id) && !matUsed.includes(m.id)) {
      if (m.id === ID.MIX && tgt.mon > 0) { hit('mon'); use(m.id); }
      else if (m.id === ID.RECO && tgt.st > 0) { hit('st'); use(m.id); }
      else if (m.id === ID.TM && tgt.any > 0) { hit(null); use(m.id); }
      else if (m.id === ID.CUE || m.id === ID.CLIP) { n.bonus += MINOR; use(m.id); }
    }
    if (m.id === ID.CRACKLE && n.crackleRevive) { n.crackleRevive = false; field.push(mkMon(`rev${n.seq++}`, ID.CRACKLE, 5, false)); n.bonus += MINOR; }
  }
  n.matUsed = matUsed; n.tgt = tgt;
  if (mv.id === ID.TM && n.tmSearch) { n.tmSearch = false; n.adds = [...st.adds, -1]; }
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
const isModelUid = (u: string) => u.startsWith('syn') || u.startsWith('add') || u.startsWith('rev');
const monKey = (m: Mon) => (isModelUid(m.uid) ? code(m.id) : m.uid) + (m.clause ? 'c' : '');
const keyOf = (st: AState, ownTurn: boolean) => [
  st.field.map(monKey).sort().join(','), st.handT.map(monKey).sort().join(','), st.edSig, st.deckSig,
  st.ktsHand, st.ktsLeft, st.tmSearch ? 1 : 0, st.crackleRevive ? 1 : 0, st.matUsed.map(code).sort().join(''),
  `${st.tgt.mon}/${st.tgt.st}/${st.tgt.any}`, st.tunerOnly ? 1 : 0, st.adds.join(','), ownTurn ? 1 : 0, Math.min(st.budget, 9),
].join('|');

export interface PlanResult { value: number; plan: AMove[] }

// ---------------------------------------------------------------------------------------------------------------
// Search control: a deterministic work budget per AI decision + iterative deepening
// ---------------------------------------------------------------------------------------------------------------
/**
 * Fresh search nodes one AI decision may expand (all the `search` calls it makes together: option scoring, rollouts,
 * prompt answers). Calibrated so the slowest decisions stay well under 300 ms on a laptop; typical decisions use a small
 * fraction of it. A node budget (never the clock) keeps every decision deterministic: the same state gives the same
 * command on any machine, so replays and resumed games never diverge.
 */
export const DECISION_NODE_BUDGET = 24000;
/** Deepest Synchro/Kewl Tune Synchro sequence the search looks at. */
export const MAX_DEPTH = 6;
class BudgetExceeded extends Error {}
type Node = { gain: number; plan: AMove[]; trunc: boolean };
const ctl = { active: false, depth: MAX_DEPTH, left: Infinity, truncated: false, memo: new Map<string, Node>(), nodes: 0 };
/** Work done by the last decision (tests / benchmarks). */
export const lastDecision = { nodes: 0, depth: 0 };
/**
 * Run one AI decision with iterative deepening: the whole decision is computed with the search limited to depth 1, 2, …,
 * MAX_DEPTH, and the result of the deepest run that finished within `DECISION_NODE_BUDGET` nodes is returned. Every option
 * of a decision is therefore compared at the same depth. It stops early when no search was cut by the depth limit (a
 * deeper run would decide the same). The memo lives for one decision only, so the work — and the answer — depend on the
 * state alone.
 */
export function planDecision<T>(fn: () => T, budget = DECISION_NODE_BUDGET): T {
  if (ctl.active) return fn();
  ctl.active = true; ctl.memo = new Map(); ctl.left = budget; ctl.nodes = 0;
  try {
    let result: { v: T } | null = null;
    for (let d = 1; d <= MAX_DEPTH; d++) {
      ctl.depth = d; ctl.truncated = false;
      try { result = { v: fn() }; } catch (e) { if (e instanceof BudgetExceeded) break; throw e; }
      lastDecision.depth = d;
      if (!ctl.truncated) break;
    }
    if (!result) {
      // Not even depth 1 fit (never seen in practice): decide greedily with one-move lookahead and no budget.
      ctl.depth = 1; ctl.left = Infinity; ctl.memo = new Map();
      result = { v: fn() }; lastDecision.depth = 1;
    }
    return result.v;
  } finally { lastDecision.nodes = ctl.nodes; ctl.active = false; ctl.left = Infinity; ctl.memo = new Map(); }
}
/** Best reachable value (and the move sequence) from this state, within the current decision's depth and budget. */
export function search(root: AState, opts: { ownTurn: boolean; depth?: number } = { ownTurn: true }): PlanResult {
  const inside = ctl.active;
  // Outside a decision (checks, tools): one standalone search with its own memo and budget, deepened the same way.
  const memo = inside ? ctl.memo : new Map<string, Node>();
  let left = DECISION_NODE_BUDGET;
  let truncated = false;
  const rec = (st: AState, depth: number): Node => {
    const key = `${depth}|${keyOf(st, opts.ownTurn)}`;
    const hit = memo.get(key);
    if (hit) { if (hit.trunc) truncated = true; return hit; }
    if (inside) { if (--ctl.left < 0) throw new BudgetExceeded(); ctl.nodes++; } else if (--left < 0) throw new BudgetExceeded();
    const base = staticValue(st) - st.bonus;
    let best: Node = { gain: st.adds.length ? -1e9 : base, plan: [], trunc: false };
    let trunc = false;
    // At the depth limit only "is there a move left?" matters (the search was cut there): stop at the first one.
    const ms = st.adds.length ? addMoves(st) : movesOf(st, opts.ownTurn, depth <= 0);
    if (depth > 0) {
      for (const mv of ms) {
        const child = applyMove(st, mv);
        const r = rec(child, mv.t === 'add' ? depth : depth - 1);
        if (r.trunc) trunc = true;
        const g = r.gain + (child.bonus - st.bonus);
        if (g > best.gain + 1e-9) best = { gain: g, plan: [mv, ...r.plan], trunc: false };
      }
    } else if (ms.length) trunc = true;
    if (st.adds.length && best.gain === -1e9) best = { gain: base, plan: [], trunc: false };
    best = { ...best, trunc };
    if (trunc) truncated = true;
    memo.set(key, best);
    return best;
  };
  const maxDepth = opts.depth ?? MAX_DEPTH;
  if (inside) {
    const r = rec(root, Math.min(maxDepth, ctl.depth));
    if (truncated && ctl.depth < maxDepth) ctl.truncated = true;
    return { value: root.bonus + r.gain, plan: r.plan };
  }
  let out: PlanResult = { value: staticValue(root), plan: [] };
  for (let d = 1; d <= maxDepth; d++) {
    truncated = false;
    try { const r = rec(root, d); out = { value: root.bonus + r.gain, plan: r.plan }; } catch (e) { if (e instanceof BudgetExceeded) break; throw e; }
    if (!truncated) break;
  }
  return out;
}
export function bestValue(st: AState, ownTurn = true): number { return search(st, { ownTurn }).value; }
