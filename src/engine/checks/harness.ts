import { apply } from '../commands';
import { legalMoves } from '../legal';
import { step, answer, passivePolicy, type OpponentPolicy } from '../driver';
import type { GameState } from '../types';
import { getCard } from '../../cards';

export interface Player { s: GameState; policy: OpponentPolicy }
export class CheckError extends Error { constructor(m: string) { super(m); this.name = 'CheckError'; } }
export function start(s: GameState, policy: OpponentPolicy = passivePolicy): Player { return { s, policy }; }
export type Pick = string | RegExp | unknown[];

export function play(p: Player, label: string | RegExp, ...picks: Pick[]): Player { return playImpl(p, label, false, ...picks); }
export function playHold(p: Player, label: string | RegExp, ...picks: Pick[]): Player { return playImpl(p, label, true, ...picks); }
function playImpl(p: Player, label: string | RegExp, hold: boolean, ...picks: Pick[]): Player {
  const moves = legalMoves(p.s, 0);
  const m = moves.find((x) => (typeof label === 'string' ? x.label.includes(label) : label.test(x.label)));
  if (!m) throw new CheckError(`No legal move matching ${label}. Legal:\n  ${moves.map((x) => x.label).join('\n  ')}`);
  let s = step(p.s, m.cmd, p.policy);
  if (s.lastError) throw new CheckError(`Engine error on "${m.label}": ${s.lastError}`);
  for (const pick of picks) {
    if (!s.pending && s.window && s.window.player === 0) s = step(s, { type: 'pass' }, p.policy);
    if (!s.pending) throw new CheckError(`No pending prompt to answer with ${String(pick)} after ${m.label}. Log: ${lastLog(s)}`);
    s = answer(s, resolvePick(s, pick), p.policy);
    if (s.lastError) throw new CheckError(`Engine error answering "${String(pick)}" for "${m.label}": ${s.lastError}`);
    if (s.pending?.error) throw new CheckError(`Illegal choice "${String(pick)}": ${s.pending.error}`);
  }
  if (s.pending) throw new CheckError(`Still pending after "${m.label}": ${s.pending.prompt.title} — options: ${s.pending.prompt.options.map((o) => o.label).join(' | ')}`);
  if (!hold && s.window && s.window.player === 0 && s.window.kind !== 'trigger') {
    s = step(s, { type: 'pass' }, p.policy);
    if (s.pending) throw new CheckError(`Chain resolution needs a choice after "${m.label}": ${s.pending.prompt.title} — options: ${s.pending.prompt.options.map((o) => o.label).join(' | ')}`);
  }
  return { s, policy: p.policy };
}
function resolvePick(s: GameState, pick: Pick): unknown {
  const pr = s.pending!.prompt;
  if (Array.isArray(pick)) return pick.map((x) => (typeof x === 'string' || x instanceof RegExp ? matchOption(pr.options, x as string | RegExp) : x));
  return matchOption(pr.options, pick as string | RegExp);
}
function matchOption(options: { label: string; value: unknown; group?: string }[], pick: string | RegExp): unknown {
  const full = (x: { label: string; group?: string }) => (x.group ? `${x.label} [${x.group}]` : x.label);
  const o = options.find((x) => (typeof pick === 'string' ? full(x) === pick || x.label === pick : pick.test(full(x))));
  if (!o) throw new CheckError(`No option matching ${pick}. Options: ${options.map(full).join(' | ')}`);
  return o.value;
}
export function names(s: GameState, uids: (string | null)[]): string[] { return uids.filter((u): u is string => !!u).map((u) => getCard(s.cards[u].cardId).name); }
export function lastLog(s: GameState): string { return s.events.filter((e) => e.t === 'log' || e.t === 'illegal').slice(-5).map((e) => (e as { text: string }).text).join(' / '); }
export function fieldNames(s: GameState, p: 0 | 1 = 0): string[] { return names(s, [...s.players[p].mmz, ...s.emz.filter((u) => u && s.cards[u].controller === p)]); }
export function gyNames(s: GameState, p: 0 | 1 = 0): string[] { return names(s, s.players[p].gy); }
export function handNames(s: GameState, p: 0 | 1 = 0): string[] { return names(s, s.players[p].hand); }
export function expectEq<T>(actual: T, expected: T, what = 'value') { const a = JSON.stringify(actual), b = JSON.stringify(expected); if (a !== b) throw new CheckError(`${what}: expected ${b}, got ${a}`); }
export function expectTrue(v: unknown, what = 'condition') { if (!v) throw new CheckError(`${what}: expected truthy`); }
export function expectContains(arr: string[], x: string, what = 'list') { if (!arr.includes(x)) throw new CheckError(`${what}: expected to contain "${x}", got [${arr.join(', ')}]`); }
export function expectNotContains(arr: string[], x: string, what = 'list') { if (arr.includes(x)) throw new CheckError(`${what}: expected NOT to contain "${x}"`); }
export function expectHand(s: GameState, ...cards: string[]) { expectEq(handNames(s).sort(), cards.sort(), 'hand'); }
export function expectMatch(str: string | null, re: RegExp, what = 'text') { if (!str || !re.test(str)) throw new CheckError(`${what}: expected ${re} to match "${str}"`); }
export { apply, legalMoves, step, answer };
