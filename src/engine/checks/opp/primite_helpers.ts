/**
 * Helpers for the "AI versus Primite Traps" opponent checks (m*_primite.ts, lite_primite.ts): a passive you, and a
 * driver that fails the check when the AI makes an illegal move (the harness driver silently replaces it).
 * No `checks` export: nothing here runs on its own.
 */
import { apply } from '../../commands';
import { actor, answerCmd, defaultAnswer, type AI } from '../../ai';
import type { GameEvent, GameState, PlayerId } from '../../types';
import { CheckError, pass, type Player } from '../harness';

/** You never act: prompts get the default answer, windows are passed, your turns end at once. */
export const passiveUser: AI = {
  id: 'passive',
  decide: (s) => (s.pending ? answerCmd(s, defaultAnswer(s.pending.prompt)) : s.window ? { type: 'pass' } : { type: 'endTurn' }),
};
/** Drive the AI (player 1) against a passive you until `stop` holds; an illegal AI command fails the check. */
export function drive(state: GameState, opponent: AI, stop: (s: GameState) => boolean, max = 1500): GameState {
  let s = state;
  for (let i = 0; i < max && !s.result && !stop(s); i++) {
    const p: PlayerId = actor(s);
    const cmd = (p === 1 ? opponent : passiveUser).decide(s, p);
    const next = apply(s, cmd);
    if (next.lastError) throw new CheckError(`${p === 1 ? opponent.id : 'you'} made an illegal move (${JSON.stringify(cmd).slice(0, 120)}): ${next.lastError}`);
    s = next;
  }
  return s;
}
export const activated = (s: GameState, effectId: string, player: PlayerId = 1) => s.events.some((e) => e.t === 'activate' && e.effectId === effectId && e.player === player);
export const negatedBy = (s: GameState, by: string) => s.events.some((e) => e.t === 'negate' && e.by.includes(by));
/**
 * How many of `player`'s on-field monster effects resolved negated (the Bagooska lock negates at resolution: there is no
 * "negate" event, only a negated resolution).
 */
export function negatedFieldEffects(s: GameState, player: PlayerId = 1): number {
  const ids = new Set<number>();
  for (const e of s.events) if (e.t === 'activate' && e.player === player && e.cardType === 'monster' && (e.fromZone === 'mmz' || e.fromZone === 'emz')) ids.add(e.linkId);
  return s.events.filter((e) => e.t === 'resolve' && e.negated && ids.has(e.linkId)).length;
}
export const attacks = (s: GameState) => s.events.filter((e): e is Extract<GameEvent, { t: 'attack' }> => e.t === 'attack');
/** Pass your priority until you no longer hold it (the AI answers in between). */
export const passUntilQuiet = (p: Player): Player => {
  let q = p;
  for (let i = 0; i < 20 && q.s.window?.player === 0; i++) q = pass(q);
  return q;
};
