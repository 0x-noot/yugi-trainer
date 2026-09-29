/**
 * Content BoardSpec (src/content/types.ts, card NAMES) → engine GameState (card ids), through the engine's own
 * `scenario()` builder. Used by the Gotcha Gym, the Ground School / Academy table drills, the Judge Trainer's
 * "can I respond?" drills and the Matchup Lab.
 */
import '../engine';
import { findCardByName, getCard } from '../cards';
import { DEFAULT_DECK, expandDeck } from '../cards/decks';
import { scenario, type FieldSpec, type ScenarioSpec, type SideSpec, type SpellSpec } from '../engine/scenario';
import type { GameState, Phase as EnginePhase, SummonKind } from '../engine/types';
import type { BoardSpec, CardName, FieldMonster, FieldSpellTrap, Phase, PlayerSetup, TokenName } from '../content/types';

/** Filler for the opponent's hidden hand and Deck: a vanilla-ish card that never interacts. */
export const FILLER = 'gemini-elf';

/** Engine card id for a content card name. Throws for names the engine does not know (e.g. "Mech Beast Token"). */
export function cardIdOf(name: CardName | TokenName | string): string {
  const c = findCardByName(name);
  if (!c) throw new Error(`No engine card named "${name}"`);
  return c.id;
}
export function hasEngineCard(name: string): boolean { return !!findCardByName(name); }
/** Card names (of a list) that the card pool no longer knows (content that names a card the engine data does not include). */
export function missingCards(names: Iterable<string | undefined>): string[] {
  const out: string[] = [];
  for (const n of names) if (n && !findCardByName(n) && !out.includes(n)) out.push(n);
  return out;
}
/**
 * Cards of a content board the engine does not know. Such content is gated with this (the Gym, the table drills and the
 * respond drills skip it) instead of crashing.
 */
export function boardMissingCards(board: BoardSpec | undefined): string[] {
  if (!board) return [];
  const names: (string | undefined)[] = [];
  for (const side of [board.you, board.opp]) {
    if (!side) continue;
    names.push(...(side.hand ?? []), ...(side.gy ?? []), ...(side.banished ?? []), ...(side.deck ?? []), ...(side.extra ?? []));
    for (const m of side.monsters ?? []) names.push(m.card, ...(m.materials ?? []));
    for (const st of side.spellTraps ?? []) names.push(st.card);
    if (side.fieldSpell) names.push(side.fieldSpell.card);
  }
  for (const l of board.chain ?? []) names.push(l.card);
  return missingCards(names);
}
export const nameOfId = (id: string): string => getCard(id).name;

export function enginePhase(p: Phase): EnginePhase {
  switch (p) {
    case 'battle-start': case 'battle-step': case 'damage-step': case 'battle-end': return 'battle';
    default: return p;
  }
}
const MZ: Record<string, number> = { M1: 0, M2: 1, M3: 2, M4: 3, M5: 4 };
const SZ: Record<string, number> = { S1: 0, S2: 1, S3: 2, S4: 3, S5: 4 };
const KIND: Record<string, SummonKind> = { normal: 'normal', tribute: 'tribute', special: 'special', ritual: 'ritual', fusion: 'fusion', synchro: 'synchro', xyz: 'xyz', link: 'link', set: 'normal' };

function monster(m: FieldMonster): FieldSpec {
  const id = cardIdOf(m.card);
  const f: FieldSpec = { id };
  if (m.zone === 'EMZ-L') f.emz = 0;
  else if (m.zone === 'EMZ-R') f.emz = 1;
  else if (m.zone) f.zone = MZ[m.zone];
  f.position = m.position === 'atk' ? 'attack' : 'defense';
  if (m.position === 'set') f.faceUp = false;
  if (m.trapMonster) f.asTrapMonster = true;
  const by = m.summonedBy ?? (m.trapMonster ? 'special' : 'normal');
  f.special = !['normal', 'tribute', 'set'].includes(by);
  f.summonKind = KIND[by];
  if (m.summonedThisTurn) f.summonedThisTurn = true;
  if (m.materials?.length) f.materials = m.materials.map(cardIdOf);
  if (m.negated) f.negated = true;
  return f;
}
function spellTrap(c: FieldSpellTrap): SpellSpec {
  const sp: SpellSpec = { id: cardIdOf(c.card), faceUp: c.faceUp };
  if (c.zone) sp.zone = SZ[c.zone];
  if (!c.faceUp && c.setThisTurn) sp.setThisTurn = true;
  return sp;
}

export interface SideExtras {
  /** Extra cards (ids) that must be in this player's Main Deck. */
  deck?: string[];
  /** Extra cards (ids) for this player's Extra Deck (the opponent has none unless given). */
  extra?: string[];
  /** Extra known hand cards (ids). */
  hand?: string[];
}
export interface BuildOptions {
  seed?: number;
  you?: SideExtras;
  opp?: SideExtras;
  /** Number of filler cards in the opponent's Deck (default 12, so they never deck out during a drill). */
  oppFiller?: number;
}

/** Remaining copies of each Primite Traps Main Deck card after the cards placed elsewhere are taken out. */
function deckMainFor(placed: string[], required: string[]): string[] {
  const counts: Record<string, number> = { ...DEFAULT_DECK.main };
  for (const id of placed) if (counts[id] !== undefined) counts[id] = Math.max(0, counts[id] - 1);
  const want: Record<string, number> = {};
  for (const id of required) want[id] = (want[id] ?? 0) + 1;
  const list = expandDeck(DEFAULT_DECK.main);
  // scenario() subtracts the placed cards again from this list, so add back what they would take away.
  for (const [id, n] of Object.entries(want)) {
    const have = counts[id] ?? 0;
    for (let i = have; i < n; i++) list.push(id);
  }
  return list;
}

function placedIds(p: PlayerSetup, extraHand: string[] = []): string[] {
  const out: string[] = [];
  for (const n of p.hand ?? []) out.push(cardIdOf(n));
  out.push(...extraHand);
  for (const m of p.monsters ?? []) { out.push(cardIdOf(m.card)); for (const x of m.materials ?? []) out.push(cardIdOf(x)); }
  for (const c of p.spellTraps ?? []) out.push(cardIdOf(c.card));
  if (p.fieldSpell) out.push(cardIdOf(p.fieldSpell.card));
  for (const n of p.gy ?? []) out.push(cardIdOf(n));
  for (const n of p.banished ?? []) out.push(cardIdOf(n));
  return out;
}

function side(p: PlayerSetup, isMe: boolean, extras: SideExtras = {}, oppFiller = 12): SideSpec {
  const hand = [...(p.hand ?? []).map(cardIdOf), ...(extras.hand ?? [])];
  if (!isMe) for (let i = 0; i < (p.handHidden ?? 0); i++) hand.push(FILLER);
  const spells: SpellSpec[] = [...(p.spellTraps ?? []).map(spellTrap)];
  if (p.fieldSpell) spells.push(spellTrap(p.fieldSpell));
  const deckReq = [...(p.deck ?? []).map(cardIdOf), ...(extras.deck ?? [])];
  const s: SideSpec = {
    lp: p.lp,
    hand,
    field: (p.monsters ?? []).map(monster),
    spells,
    gy: (p.gy ?? []).map(cardIdOf),
    banished: (p.banished ?? []).map(cardIdOf),
    normalSummonUsed: p.normalSummonUsed,
  };
  if (isMe) {
    s.fillDeck = { main: deckMainFor(placedIds(p, extras.hand), deckReq), extra: [] };
    const extra = expandDeck(DEFAULT_DECK.extra);
    for (const id of [...(p.extra ?? []).map(cardIdOf), ...(extras.extra ?? [])]) {
      const have = extra.filter((x) => x === id).length;
      const want = [...(p.extra ?? []).map(cardIdOf), ...(extras.extra ?? [])].filter((x) => x === id).length;
      for (let i = have; i < want; i++) extra.push(id);
    }
    // Extra Deck monsters placed on the field come out of this list (scenario() takes them).
    s.extra = extra;
  } else {
    const main = [...deckReq];
    // scenario() subtracts placed cards from the fill list: add those copies back so the required ones stay in the Deck.
    const placed = placedIds(p, extras.hand);
    for (const id of new Set(deckReq)) for (const x of placed) if (x === id) main.push(id);
    for (let i = 0; i < oppFiller + (p.handHidden ?? 0); i++) main.push(FILLER);
    s.fillDeck = { main, extra: [] };
    s.extra = [...(p.extra ?? []).map(cardIdOf), ...(extras.extra ?? [])];
  }
  return s;
}

/** Your side of a content board as an engine SideSpec (Matchup Lab "your setup" boards). */
export function setupSide(p: PlayerSetup): SideSpec { return side(p, true); }

/** Engine ScenarioSpec for a content board (the caller may still adjust the result with `buildBoard`'s hook). */
export function boardToScenario(b: BoardSpec, o: BuildOptions = {}): ScenarioSpec {
  const turn = b.turn && b.turn > 0 ? b.turn : b.turnPlayer === 'you' ? 1 : 2;
  return {
    seed: o.seed ?? 11,
    turn,
    turnPlayer: b.turnPlayer === 'you' ? 0 : 1,
    phase: enginePhase(b.phase),
    me: side(b.you, true, o.you),
    opp: side(b.opp, false, o.opp, o.oppFiller),
  };
}

/** Build the engine state for a content board. */
export function buildBoard(b: BoardSpec, o: BuildOptions = {}): GameState {
  const s = scenario(boardToScenario(b, o));
  // Extra Deck monsters placed on the field by scenario() were created even if absent from the Extra Deck list: fine.
  return s;
}
