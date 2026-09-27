/**
 * One view of the eight meta opponents for Duel Mode and the Locals Simulator, whatever module shape implements them
 * (Full M1–M3 in src/opponents/<deck>, Lite M4–M8 in src/opponents/lite). Side plans are normalized; a module without
 * a side plan (or not registered yet) degrades to "no change" and the baseline AI.
 */
import { META_DECKS, metaDeck, type DeckList, type MetaDeckId } from '../cards/decks';
import { opponentFor, type OpponentModule } from '../engine/opponents';
import type { AI } from '../engine/ai';

export interface SideLine { card: string; count: number; why?: string }
export interface OppSidePlan { deck: DeckList; in: SideLine[]; out: SideLine[]; notes: string }
export interface OppInfo {
  id: MetaDeckId;
  name: string;
  fidelity: 'full' | 'lite';
  /** Share of all top cuts / renormalized weight (Locals draws opponents with it). */
  share: number;
  weight: number;
  deck: DeckList;
  /** True when a real opponent module is registered (false = baseline AI placeholder). */
  implemented: boolean;
  notes: string;
  /** A fresh AI for one game. */
  createAI: () => AI;
  sidePlan: (vsDeck: string, goingFirst: boolean) => OppSidePlan;
  /** When this deck may choose (coin flip won / lost the previous game): go first? */
  prefersFirst: boolean;
}

type AnyModule = OpponentModule & {
  createAI?: () => AI;
  sidePlan?: (vs: string, opts?: { goingFirst?: boolean }) => unknown;
  prefersFirst?: boolean;
};
function swaps(x: unknown): SideLine[] {
  if (!x) return [];
  if (Array.isArray(x)) return x.filter((o) => o && typeof o.card === 'string').map((o) => ({ card: o.card, count: Number(o.count) || 0, why: o.why })).filter((o) => o.count > 0);
  if (typeof x === 'object') return Object.entries(x as Record<string, number>).map(([card, count]) => ({ card, count: Number(count) || 0 })).filter((o) => o.count > 0);
  return [];
}
function normalizePlan(raw: unknown, fallback: DeckList): OppSidePlan {
  const r = (raw ?? {}) as { deck?: DeckList; in?: unknown; out?: unknown; notes?: unknown };
  const notes = Array.isArray(r.notes) ? r.notes.join(' ') : typeof r.notes === 'string' ? r.notes : '';
  const deck = r.deck && r.deck.main && r.deck.extra ? r.deck : fallback;
  return { deck, in: swaps(r.in), out: swaps(r.out), notes };
}

export function opponentInfo(id: MetaDeckId): OppInfo {
  const meta = metaDeck(id);
  const mod = opponentFor(id) as AnyModule;
  const implemented = mod.ai.id !== 'baseline';
  const deck = mod.deck ?? meta.deck;
  return {
    id, name: meta.name, fidelity: meta.fidelity, share: meta.share, weight: meta.weight, deck, implemented,
    notes: mod.notes ?? '',
    createAI: () => (mod.createAI ? mod.createAI() : mod.ai),
    sidePlan: (vs, goingFirst) => {
      if (!mod.sidePlan) return { deck, in: [], out: [], notes: 'No side plan: the main list is used.' };
      try { return normalizePlan(mod.sidePlan(vs, { goingFirst }), deck); } catch { return { deck, in: [], out: [], notes: 'Side plan unavailable: the main list is used.' }; }
    },
    prefersFirst: mod.prefersFirst ?? true,
  };
}
export const ALL_OPPONENTS: MetaDeckId[] = META_DECKS.map((d) => d.id);
export function allOpponents(): OppInfo[] { return ALL_OPPONENTS.map(opponentInfo); }
