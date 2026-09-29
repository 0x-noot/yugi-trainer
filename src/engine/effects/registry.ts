/**
 * Card registry helpers shared by every deck module (src/engine/effects/primite, generic, opp/<deck>).
 *
 * A module registers everything about its cards itself — no shared switch statement:
 *   register([...EffectDef])            activated effects (effects/types.ts)
 *   registerContinuous([...])           continuous effects (continuous.ts)
 *   registerProcedure([...])            Summon procedures (summon.ts)
 *   registerFusion/Synchro/Xyz/Link()   material requirements (summon.ts)
 *   registerSummonCondition()           printed Summon conditions (continuous.ts)
 *   registerDelayed()                   "during the End Phase of this turn …" actions
 *   setSupport(id, level, notes)        what the Library shows (full / partial / data-only + why)
 */
import { getCard } from '../../cards';
import type { DelayedAction, GameState } from '../types';
import { effectsOf, explicitSupport, type CardSupport } from './types';
import { continuousOf } from '../continuous';
import { proceduresOf, hasSummonProcedure } from '../summon';

export const delayedActions = new Map<string, (s: GameState, d: DelayedAction) => void>();
/** Register a named End Phase action; schedule it with `s.delayed.push({ kind: 'endPhase', action: id, uid, turn: s.turn, ... })`. */
export function registerDelayed(id: string, fn: (s: GameState, d: DelayedAction) => void) { delayedActions.set(id, fn); }

/** Engine support of a card, for the Library and the Deck Editor. */
export function cardSupport(cardId: string): CardSupport {
  const explicit = explicitSupport(cardId);
  if (explicit) return explicit;
  const d = getCard(cardId);
  if (d.cardType === 'monster' && (d.monsterKind === 'normal' || d.monsterKind === 'token')) {
    return hasSummonProcedure(cardId) ? { level: 'full', notes: 'Normal Monster (no effect)' } : { level: 'data-only', notes: 'Summon procedure not supported' };
  }
  const n = effectsOf(cardId).length + continuousOf(cardId).length + proceduresOf(cardId).length;
  const isExtra = d.cardType === 'monster' && ['fusion', 'synchro', 'xyz', 'link'].includes(d.monsterKind ?? '');
  if (n > 0) return { level: 'full' };
  if (isExtra && hasSummonProcedure(cardId)) return { level: 'partial', notes: 'Can be Summoned; its effects are not implemented yet' };
  return { level: 'data-only', notes: 'Card data only: its effects are not simulated' };
}
