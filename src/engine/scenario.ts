import { getCard } from '../cards';
import { DEFAULT_DECK, expandDeck, type DeckList } from '../cards/decks';
import { emptyState, newInstance, shuffleDeck, placeMonster, placeSpellTrap, placeScale, EngineError } from './state';
import type { GameState, PlayerId, Phase, PlayerFlags, SummonKind } from './types';

export interface FieldSpec {
  id: string;
  zone?: number;
  position?: 'attack' | 'defense';
  faceUp?: boolean;
  /** Special Summoned (default: true for Extra Deck monsters and Trap Monsters). */
  special?: boolean;
  fromExtra?: boolean;
  summonKind?: SummonKind;
  materials?: string[];
  negated?: boolean;
  emz?: 0 | 1;
  /** A Trap Card on the field as a Trap Monster (it Special Summoned itself). */
  asTrapMonster?: boolean;
  /** Summoned this turn (cannot change position; counts for "the turn it was Summoned"). */
  summonedThisTurn?: boolean;
}
export interface SpellSpec {
  id: string;
  faceUp?: boolean;
  /** Set this turn (a Set Trap cannot be activated). Default for face-down cards: Set on a previous turn. */
  setThisTurn?: boolean;
  activatedThisTurn?: boolean;
  /** @deprecated kept for old specs: face-down cards default to "Set last turn". */
  setLastTurn?: boolean;
  /** Spell & Trap Zone index (0-4). */
  zone?: number;
}
export interface SideSpec {
  hand?: string[];
  deckTop?: string[];
  /** Fill the rest of the Deck: true = the default (Primite Traps) list (default for player 0), a DeckList, or explicit ids. */
  fillDeck?: boolean | DeckList | { main: string[]; extra?: string[] };
  extra?: string[] | 'default' | 'none';
  gy?: string[];
  banished?: string[];
  faceUpExtra?: string[];
  field?: FieldSpec[];
  spells?: SpellSpec[];
  scales?: { left?: string; right?: string };
  lp?: number;
  normalSummonUsed?: boolean;
  summonsThisTurn?: number;
  flags?: Partial<PlayerFlags>;
  hopt?: string[];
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

/** Build a deterministic game state for puzzles, lessons and tests. */
export function scenario(spec: ScenarioSpec): GameState {
  const s = emptyState(spec.seed ?? 7);
  s.turn = spec.turn ?? 1;
  s.turnPlayer = spec.turnPlayer ?? 0;
  s.phase = spec.phase ?? 'main1';
  build(s, 0, spec.me, true);
  build(s, 1, spec.opp ?? {}, false);
  if (spec.shuffle ?? true) { shuffleDeck(s, 0); shuffleDeck(s, 1); }
  for (const p of [0, 1] as PlayerId[]) {
    const side = p === 0 ? spec.me : spec.opp ?? {};
    if (side.deckTop?.length) {
      const deck = s.players[p].deck;
      const top = side.deckTop.map((id) => { const uid = deck.find((u) => s.cards[u].cardId === id); if (!uid) throw new EngineError(`deckTop ${id} not in deck`); deck.splice(deck.indexOf(uid), 1); return uid; });
      s.players[p].deck = [...top, ...deck];
    }
  }
  s.events = []; s.eventCursor = 0; s.openCursor = 0; s.phaseStart = 0;
  return s;
}

function build(s: GameState, p: PlayerId, side: SideSpec, isMe: boolean) {
  const ps = s.players[p];
  ps.lp = side.lp ?? 8000;
  const fill = side.fillDeck ?? isMe;
  const remaining: Record<string, number> = {};
  let extraIds: string[] = [];
  if (fill === true) { Object.assign(remaining, DEFAULT_DECK.main); extraIds = expandDeck(DEFAULT_DECK.extra); }
  else if (fill && 'name' in fill) { Object.assign(remaining, (fill as DeckList).main); extraIds = expandDeck((fill as DeckList).extra); }
  else if (fill && typeof fill === 'object') { for (const id of (fill as { main: string[] }).main) remaining[id] = (remaining[id] ?? 0) + 1; extraIds = (fill as { extra?: string[] }).extra ?? []; }
  const take = (id: string) => { getCard(id); if (remaining[id] !== undefined && remaining[id] > 0) remaining[id]--; };
  const mk = (id: string, zone: 'hand' | 'gy' | 'banished' | 'deck' | 'extra', faceUp = false) => { take(id); const c = newInstance(s, id, p, { zone }); ps[zone].push(c.uid); c.faceUp = zone === 'gy' || zone === 'banished' ? true : faceUp; return c; };
  for (const id of side.hand ?? []) mk(id, 'hand');
  for (const id of side.gy ?? []) mk(id, 'gy');
  for (const id of side.banished ?? []) mk(id, 'banished');
  const extraSpec = side.extra ?? (isMe || (fill && fill !== true) ? 'default' : 'none');
  const extraList = extraSpec === 'default' ? extraIds : extraSpec === 'none' ? [] : extraSpec;
  const extraRemaining = extraList.slice();
  const takeExtra = (id: string) => { const i = extraRemaining.indexOf(id); if (i >= 0) extraRemaining.splice(i, 1); };
  for (const id of side.faceUpExtra ?? []) { takeExtra(id); mk(id, 'extra', true); }
  for (const f of side.field ?? []) {
    const d = getCard(f.id);
    const fromExtra = f.fromExtra ?? ['fusion', 'xyz', 'link', 'synchro'].includes(d.monsterKind ?? '');
    if (fromExtra) takeExtra(f.id); else take(f.id);
    const c = newInstance(s, f.id, p, { zone: 'hand' });
    ps.hand.push(c.uid);
    const loc = f.emz !== undefined ? { zone: 'emz' as const, index: f.emz } : { zone: 'mmz' as const, index: f.zone ?? ps.mmz.indexOf(null) };
    placeMonster(s, c.uid, loc, f.position ?? (d.monsterKind === 'link' ? 'attack' : 'attack'), f.faceUp ?? true);
    if (f.asTrapMonster) {
      if (!d.trapMonster) throw new EngineError(`${d.name} is not a Trap Monster`);
      c.trapMonster = d.trapMonster;
    }
    c.special = f.special ?? (fromExtra || !!f.asTrapMonster);
    c.fromExtra = fromExtra;
    c.summonKind = f.summonKind ?? (fromExtra ? (d.monsterKind as SummonKind) : c.special ? 'special' : 'normal');
    c.summonedTurn = f.summonedThisTurn ? s.turn : -1;
    if (!c.special) c.normalSummoned = true;
    if (f.negated) c.negated = 'field';
    for (const mid of f.materials ?? []) { take(mid); const m = newInstance(s, mid, p, { zone: 'mmz', index: -1 }); m.faceUp = true; c.materials.push(m.uid); }
  }
  for (const sp of side.spells ?? []) {
    take(sp.id);
    const c = newInstance(s, sp.id, p, { zone: 'hand' });
    ps.hand.push(c.uid);
    placeSpellTrap(s, c.uid, sp.faceUp ?? true, sp.zone);
    if (sp.activatedThisTurn) c.activatedTurn = s.turn;
    if (!c.faceUp) c.setTurn = sp.setThisTurn ? s.turn : s.turn - 1;
  }
  if (side.scales?.left) { take(side.scales.left); const c = newInstance(s, side.scales.left, p, { zone: 'hand' }); ps.hand.push(c.uid); placeScale(s, c.uid, 0); }
  if (side.scales?.right) { take(side.scales.right); const c = newInstance(s, side.scales.right, p, { zone: 'hand' }); ps.hand.push(c.uid); placeScale(s, c.uid, 1); }
  for (const id of side.deckTop ?? []) mk(id, 'deck');
  for (const [id, n] of Object.entries(remaining)) for (let i = 0; i < n; i++) mk(id, 'deck');
  for (const id of extraRemaining) mk(id, 'extra');
  ps.normalSummonUsed = side.normalSummonUsed ?? false;
  ps.summonsThisTurn = side.summonsThisTurn ?? 0;
  if (side.flags) ps.flags = { ...ps.flags, ...side.flags };
  if (side.hopt) ps.hopt = side.hopt.slice();
  s.events = [];
}

export function findUid(s: GameState, p: PlayerId, zone: 'hand' | 'gy' | 'banished' | 'deck' | 'extra', id: string, nth = 0): string {
  const list = s.players[p][zone].filter((u) => s.cards[u].cardId === id);
  if (!list[nth]) throw new EngineError(`No ${id} in ${zone}`);
  return list[nth];
}
export function fieldUid(s: GameState, p: PlayerId, id: string, nth = 0): string {
  const all = [...s.players[p].mmz, ...s.emz, ...s.players[p].stz, ...s.players[p].pzone, s.players[p].field].filter((u): u is string => !!u && s.cards[u].cardId === id && s.cards[u].controller === p);
  if (!all[nth]) throw new EngineError(`No ${id} on field`);
  return all[nth];
}
