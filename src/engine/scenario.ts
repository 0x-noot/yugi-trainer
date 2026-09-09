import { getCard } from '../cards';
import { DEFAULT_DECK, expandDeck } from '../cards/decks';
import { emptyState, newInstance, shuffleDeck, placeMonster, placeSpellTrap, placeScale, EngineError } from './state';
import type { GameState, PlayerId, Phase } from './types';

export interface SideSpec {
  hand?: string[];
  deckTop?: string[];
  /** If true (default for player 0) the rest of the default deck fills the Deck. */
  fillDeck?: boolean | { main: string[]; extra: string[] };
  extra?: string[] | 'default' | 'none';
  gy?: string[];
  banished?: string[];
  faceUpExtra?: string[];
  field?: { id: string; zone?: number; position?: 'attack' | 'defense'; faceUp?: boolean; special?: boolean; fromExtra?: boolean; materials?: string[]; negated?: boolean; emz?: 0 | 1 }[];
  spells?: { id: string; faceUp?: boolean; activatedThisTurn?: boolean; setLastTurn?: boolean }[];
  scales?: { left?: string; right?: string };
  lp?: number;
  normalSummonUsed?: boolean;
  summonsThisTurn?: number;
}
export interface ScenarioSpec {
  seed?: number;
  me: SideSpec;
  opp?: SideSpec;
  turn?: number;
  turnPlayer?: PlayerId;
  phase?: Phase;
  shuffle?: boolean;
}

/** Build a deterministic game state for puzzles, lessons and tests. Cards not placed explicitly are drawn from the default deck. */
export function scenario(spec: ScenarioSpec): GameState {
  const s = emptyState(spec.seed ?? 7);
  s.turn = spec.turn ?? 1;
  s.turnPlayer = spec.turnPlayer ?? 0;
  s.phase = spec.phase ?? 'main1';
  build(s, 0, spec.me, true);
  build(s, 1, spec.opp ?? {}, false);
  if (spec.shuffle ?? true) { shuffleDeck(s, 0); shuffleDeck(s, 1); }
  // deckTop must stay on top after the shuffle
  for (const p of [0, 1] as PlayerId[]) {
    const spec_ = p === 0 ? spec.me : spec.opp ?? {};
    if (spec_.deckTop?.length) {
      const top = spec_.deckTop.map((id) => { const uid = s.players[p].deck.find((u) => s.cards[u].cardId === id && !s.players[p].deck.slice(0, 0).includes(u)); if (!uid) throw new EngineError(`deckTop ${id} not in deck`); s.players[p].deck.splice(s.players[p].deck.indexOf(uid), 1); return uid; });
      s.players[p].deck = [...top, ...s.players[p].deck];
    }
  }
  s.events = []; s.eventCursor = 0; s.openCursor = 0;
  return s;
}

function build(s: GameState, p: PlayerId, side: SideSpec, isMe: boolean) {
  const ps = s.players[p];
  ps.lp = side.lp ?? 8000;
  const fill = side.fillDeck ?? isMe;
  const remaining: Record<string, number> = {};
  const list = fill === true ? DEFAULT_DECK : typeof fill === 'object' ? { main: Object.fromEntries(fill.main.map((x) => [x, 0])), extra: {} } : null;
  if (fill === true) { for (const [id, n] of Object.entries(DEFAULT_DECK.main)) remaining[id] = n; }
  else if (typeof fill === 'object') for (const id of fill.main) remaining[id] = (remaining[id] ?? 0) + 1;
  void list;
  const take = (id: string) => { getCard(id); if (remaining[id] !== undefined && remaining[id] > 0) remaining[id]--; };
  const mk = (id: string, zone: 'hand' | 'gy' | 'banished' | 'deck' | 'extra', faceUp = false) => { take(id); const c = newInstance(s, id, p, { zone }); ps[zone].push(c.uid); c.faceUp = zone === 'gy' || zone === 'banished' ? true : faceUp; return c; };
  for (const id of side.hand ?? []) mk(id, 'hand');
  for (const id of side.gy ?? []) mk(id, 'gy');
  for (const id of side.banished ?? []) mk(id, 'banished');
  const extraSpec = side.extra ?? (isMe ? 'default' : 'none');
  const extraIds = extraSpec === 'default' ? expandDeck(DEFAULT_DECK.extra) : extraSpec === 'none' ? [] : extraSpec;
  const extraRemaining = extraIds.slice();
  const takeExtra = (id: string) => { const i = extraRemaining.indexOf(id); if (i >= 0) extraRemaining.splice(i, 1); };
  for (const id of side.faceUpExtra ?? []) { takeExtra(id); mk(id, 'extra', true); }
  for (const f of side.field ?? []) {
    const d = getCard(f.id);
    const fromExtra = f.fromExtra ?? (d.monsterKind === 'fusion' || d.monsterKind === 'xyz' || d.monsterKind === 'link');
    if (fromExtra) takeExtra(f.id); else take(f.id);
    const c = newInstance(s, f.id, p, { zone: 'hand' });
    ps.hand.push(c.uid);
    const loc = f.emz !== undefined ? { zone: 'emz' as const, index: f.emz } : { zone: 'mmz' as const, index: f.zone ?? ps.mmz.indexOf(null) };
    placeMonster(s, c.uid, loc, f.position ?? 'attack', f.faceUp ?? true);
    c.special = f.special ?? fromExtra; c.fromExtra = fromExtra; c.summonedTurn = -1;
    if (f.negated) c.negated = 'field';
    for (const mid of f.materials ?? []) { take(mid); const m = newInstance(s, mid, p, { zone: 'mmz', index: -1 }); c.materials.push(m.uid); }
  }
  for (const sp of side.spells ?? []) {
    take(sp.id);
    const c = newInstance(s, sp.id, p, { zone: 'hand' });
    ps.hand.push(c.uid);
    placeSpellTrap(s, c.uid, sp.faceUp ?? true);
    if (sp.activatedThisTurn) c.activatedTurn = s.turn;
    if (sp.setLastTurn) c.setTurn = s.turn - 1;
    if (!sp.faceUp && !sp.setLastTurn) c.setTurn = s.turn - 1;
  }
  if (side.scales?.left) { take(side.scales.left); const c = newInstance(s, side.scales.left, p, { zone: 'hand' }); ps.hand.push(c.uid); placeScale(s, c.uid, 0); }
  if (side.scales?.right) { take(side.scales.right); const c = newInstance(s, side.scales.right, p, { zone: 'hand' }); ps.hand.push(c.uid); placeScale(s, c.uid, 1); }
  for (const id of side.deckTop ?? []) mk(id, 'deck');
  for (const [id, n] of Object.entries(remaining)) for (let i = 0; i < n; i++) mk(id, 'deck');
  for (const id of extraRemaining) mk(id, 'extra');
  ps.normalSummonUsed = side.normalSummonUsed ?? false;
  ps.summonsThisTurn = side.summonsThisTurn ?? 0;
  s.events = [];
}

export function findUid(s: GameState, p: PlayerId, zone: 'hand' | 'gy' | 'banished' | 'deck' | 'extra', id: string, nth = 0): string {
  const list = s.players[p][zone].filter((u) => s.cards[u].cardId === id);
  if (!list[nth]) throw new EngineError(`No ${id} in ${zone}`);
  return list[nth];
}
export function fieldUid(s: GameState, p: PlayerId, id: string): string {
  for (const u of [...s.players[p].mmz, ...s.emz, ...s.players[p].stz, ...s.players[p].pzone, s.players[p].field]) if (u && s.cards[u].cardId === id && s.cards[u].controller === p) return u;
  throw new EngineError(`No ${id} on field`);
}
