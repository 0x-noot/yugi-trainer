/**
 * Matchup Lab "practice their turn": the opponent's AI (a Full opponent module, src/opponents/<deck>/) plays its line
 * from a hand built around the line's starters, on a board where you hold a chosen Primite Traps setup and must interrupt.
 * Degrades gracefully when the module is missing (Stage 2 opponent agents) or throws.
 */
import '../engine';
import { scenario, type ScenarioSpec, type SideSpec } from '../engine/scenario';
import { OPPONENT_MODULES, type OpponentModule } from '../engine/opponents';
import { policyFromAI, settle, step, answer, type OpponentPolicy } from '../engine/driver';
import type { GameState, PlayerId } from '../engine/types';
import { metaDeck, type MetaDeckId } from '../cards/decks';
import { findCardByName, getCard } from '../cards';
import { MATCHUPS } from '../content';
import type { MatchupId, OppLine } from '../content/types';
import { defaultAnswer } from '../engine/ai';

export interface PracticeSetup { id: 'traps' | 'second' | 'bagooska'; title: string; desc: string; me: () => SideSpec }
/** Your side of the practice board: the three positions Primite Traps usually faces their turn from. */
export const SETUPS: PracticeSetup[] = [
  {
    id: 'traps', title: 'Your Set Traps', desc: 'Gil Garth (Defense) and Primite Lordly Lode face-up; Torrential Tribute, Bottomless Trap Hole, Storming Mirror Force and Infinite Impermanence Set; Ash Blossom in hand.',
    me: () => ({ field: [{ id: 'gil-garth', zone: 2, position: 'defense' }], spells: [{ id: 'primite-lordly-lode' }, { id: 'torrential-tribute', faceUp: false }, { id: 'bottomless-trap-hole', faceUp: false }, { id: 'storming-mirror-force', faceUp: false }, { id: 'infinite-impermanence', faceUp: false }], hand: ['ash-blossom-and-joyous-spring'], fillDeck: true }),
  },
  { id: 'second', title: 'Going second: hand traps', desc: 'You control nothing. Hand: Ash Blossom, Infinite Impermanence, Droll & Lock Bird, Nibiru, Primite Lordly Lode.', me: () => ({ hand: ['ash-blossom-and-joyous-spring', 'infinite-impermanence', 'droll-and-lock-bird', 'nibiru-the-primal-being', 'primite-lordly-lode'], fillDeck: true }) },
  {
    id: 'bagooska', title: 'Bagooska Defense lock', desc: 'The going-first core line: Number 41: Bagooska in Defense Position (Gil Garth + Gemini Elf), Primite Lordly Lode; Bottomless Trap Hole and Magic Cylinder Set; Ash Blossom in hand.',
    me: () => ({ field: [{ id: 'number-41-bagooska-the-terribly-tired-tapir', zone: 2, position: 'defense', materials: ['gil-garth', 'gemini-elf'] }], spells: [{ id: 'primite-lordly-lode' }, { id: 'bottomless-trap-hole', faceUp: false }, { id: 'magic-cylinder', faceUp: false }], hand: ['ash-blossom-and-joyous-spring'], fillDeck: true }),
  },
];

/** The registered opponent module for a deck, or null (no fallback to the baseline AI: practice needs the real lines). */
export function opponentModule(id: MatchupId): OpponentModule | null {
  return OPPONENT_MODULES.find((m) => m.id === id) ?? null;
}
/** The AI's own description of its lines, when the module exposes one. */
export function moduleLines(mod: OpponentModule | null): { name: string; ai?: string }[] {
  const m = mod as unknown as { lines?: { name?: string; id?: string; ai?: string }[]; LINES?: { name?: string; id?: string }[] } | null;
  const ls = m?.lines ?? m?.LINES ?? [];
  return Array.isArray(ls) ? ls.map((l) => ({ name: l.name ?? l.id ?? 'line', ai: (l as { ai?: string }).ai })) : [];
}

/** Their opening hand: the line's starters + other cards of their deck, 5 cards (6 on turn 2 after the draw is simulated by the engine). */
export function practiceHand(id: MatchupId, line: OppLine | undefined, size = 5): string[] {
  const deck = opponentModule(id)?.deck ?? metaDeck(id as MetaDeckId).deck;
  const hand: string[] = [];
  for (const n of line?.needs ?? []) { const c = findCardByName(n); if (c && (deck.main[c.id] ?? 0) > hand.filter((x) => x === c.id).length) hand.push(c.id); }
  const rest = Object.keys(deck.main).filter((c) => !hand.includes(c));
  for (const c of rest) { if (hand.length >= size) break; hand.push(c); }
  return hand.slice(0, size);
}

export function practiceSpec(id: MatchupId, setup: PracticeSetup, lineId?: string, seed = 5): ScenarioSpec {
  const m = MATCHUPS.find((x) => x.id === id)!;
  const line = m.lines.find((l) => l.id === lineId) ?? m.lines[0];
  const deck = opponentModule(id)?.deck ?? metaDeck(id as MetaDeckId).deck;
  return { seed, turn: 2, turnPlayer: 1, phase: 'main1', me: setup.me(), opp: { hand: practiceHand(id, line), fillDeck: deck } };
}
export function practiceState(id: MatchupId, setup: PracticeSetup, lineId?: string, seed = 5): GameState { return scenario(practiceSpec(id, setup, lineId, seed)); }

/** Wrap an AI policy so a failing opponent module cannot crash the lab (it passes / ends its turn instead). */
export function safePolicy(mod: OpponentModule): OpponentPolicy {
  const fresh = (mod as unknown as { createAI?: () => OpponentModule['ai'] }).createAI?.() ?? mod.ai;
  const p = policyFromAI(fresh);
  return {
    id: `${p.id}-safe`,
    act: (s, moves) => { try { return p.act(s, moves); } catch { return null; } },
    choose: (s, prompt) => { try { return p.choose(s, prompt); } catch { return defaultAnswer(prompt); } },
  };
}

/** What happened in a practice turn: your activations and their negated / resolved activations. */
export function practiceReview(s: GameState): { mine: string[]; theirResolved: string[]; theirNegated: string[]; summonsNegated: string[] } {
  const name = (u: string) => getCard(s.cards[u].cardId).name;
  const mine: string[] = []; const their = new Map<number, string>(); const theirResolved: string[] = []; const theirNegated: string[] = []; const summonsNegated: string[] = [];
  for (const e of s.events) {
    if (e.t === 'activate') { if (e.player === 0) mine.push(name(e.uid)); else their.set(e.linkId, e.label); }
    else if (e.t === 'resolve' && their.has(e.linkId)) (e.negated ? theirNegated : theirResolved).push(their.get(e.linkId)!);
    else if (e.t === 'summonNegated' && e.player === (1 as PlayerId)) summonsNegated.push(name(e.uid));
  }
  return { mine, theirResolved, theirNegated, summonsNegated };
}

/** Play their whole turn with you passing every window (tests, and the "watch their line" button). Never throws. */
export function runTheirTurn(s0: GameState, mod: OpponentModule, maxSteps = 400): { s: GameState; error?: string } {
  const policy = safePolicy(mod);
  let s = s0;
  try {
    for (let i = 0; i < maxSteps; i++) {
      s = settle(s, policy, { autoPassQuick: true });
      if (s.result || s.turn > s0.turn) return { s };
      if (s.pending && s.pending.prompt.player === 0) { const p = s.pending.prompt; s = answer(s, defaultAnswer(p), policy); continue; }
      if (s.window && s.window.player === 0) { s = step(s, { type: 'pass' }, policy); continue; }
      return { s };
    }
    return { s, error: 'step budget exhausted' };
  } catch (e) {
    return { s, error: e instanceof Error ? e.message : String(e) };
  }
}

/** The AI's own side plan against Primite Traps for games 2–3, when the module exposes one. */
export function moduleSidePlan(mod: OpponentModule | null): { in: { card: string; count: number; why?: string }[]; out: { card: string; count: number; why?: string }[]; notes?: string } | null {
  const f = (mod as unknown as { sidePlan?: (vs: string) => unknown } | null)?.sidePlan;
  if (typeof f !== 'function') return null;
  try {
    const p = f('primite') as { in?: { card: string; count: number; why?: string }[]; out?: { card: string; count: number; why?: string }[]; notes?: string };
    return p && Array.isArray(p.in) && Array.isArray(p.out) ? { in: p.in, out: p.out, notes: p.notes } : null;
  } catch { return null; }
}
