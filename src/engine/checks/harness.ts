/**
 * Regression-check harness. A check drives the real engine through `legalMoves` labels (exactly what a player sees)
 * and answers prompts by option label, then asserts on the resulting state. Player 0 is "you"; player 1 is driven
 * by a scripted policy (`opp(...)`) or the baseline AI.
 */
import { apply } from '../commands';
import { legalMoves } from '../legal';
import { step, answer, settle, passivePolicy, type OpponentPolicy } from '../driver';
import type { GameState, Prompt, PromptOption } from '../types';
import { getCard } from '../../cards';
import { currentName } from '../state';
import { defaultAnswer, isMultiPrompt } from '../ai';

export interface Player { s: GameState; policy: OpponentPolicy }
export class CheckError extends Error { constructor(m: string) { super(m); this.name = 'CheckError'; } }
/** Start from a state (and let the opponent act first if it holds priority / it is its turn). */
export function start(s: GameState, policy: OpponentPolicy = passivePolicy): Player { return { s: settle(s, policy), policy }; }
export type Pick = string | RegExp | unknown[];

const labelOf = (x: { label: string; group?: string }) => (x.group ? `${x.label} [${x.group}]` : x.label);
export function play(p: Player, label: string | RegExp, ...picks: Pick[]): Player { return playImpl(p, label, false, ...picks); }
/** Like play, but keep priority afterwards (do not auto-pass the response window). */
export function playHold(p: Player, label: string | RegExp, ...picks: Pick[]): Player { return playImpl(p, label, true, ...picks); }
function playImpl(p: Player, label: string | RegExp, hold: boolean, ...picks: Pick[]): Player {
  const moves = legalMoves(p.s, 0);
  const m = moves.find((x) => (typeof label === 'string' ? x.label.includes(label) : label.test(x.label)));
  if (!m) throw new CheckError(`No legal move matching ${label}. Legal:\n  ${moves.map((x) => x.label).join('\n  ')}${p.s.pending ? `\nPending: ${p.s.pending.prompt.title}` : ''}${p.s.lastError ? `\nLast error: ${p.s.lastError}` : ''}`);
  let s = step(p.s, m.cmd, p.policy);
  if (s.lastError) throw new CheckError(`Engine error on "${m.label}": ${s.lastError}`);
  for (const pick of picks) {
    if (!s.pending && s.window && s.window.player === 0) s = step(s, { type: 'pass' }, p.policy);
    if (!s.pending) throw new CheckError(`No pending prompt to answer with ${String(pick)} after ${m.label}. Log: ${lastLog(s)}`);
    if (s.pending.prompt.player !== 0) throw new CheckError(`The pending prompt is for the opponent: ${s.pending.prompt.title}`);
    s = answer(s, resolvePick(s.pending.prompt, pick), p.policy);
    if (s.lastError) throw new CheckError(`Engine error answering "${String(pick)}" for "${m.label}": ${s.lastError}`);
    if (s.pending?.error) throw new CheckError(`Illegal choice "${String(pick)}": ${s.pending.error}`);
  }
  if (s.pending) throw new CheckError(`Still pending after "${m.label}": ${s.pending.prompt.title} — options: ${s.pending.prompt.options.map(labelOf).join(' | ')}`);
  if (!hold && s.window && s.window.player === 0 && s.window.kind !== 'trigger') {
    s = step(s, { type: 'pass' }, p.policy);
    if (s.pending) throw new CheckError(`Chain resolution needs a choice after "${m.label}": ${s.pending.prompt.title} — options: ${s.pending.prompt.options.map(labelOf).join(' | ')}`);
  }
  return { s, policy: p.policy };
}
/** Pass priority (answering follow-up prompts with picks). */
export function pass(p: Player, ...picks: Pick[]): Player {
  if (!p.s.window || p.s.window.player !== 0) throw new CheckError(`You do not hold priority (window: ${JSON.stringify(p.s.window)})`);
  let s = step(p.s, { type: 'pass' }, p.policy);
  if (s.lastError) throw new CheckError(`Engine error on pass: ${s.lastError}`);
  for (const pick of picks) {
    if (!s.pending) throw new CheckError(`No pending prompt to answer with ${String(pick)} after pass. Log: ${lastLog(s)}`);
    s = answer(s, resolvePick(s.pending.prompt, pick), p.policy);
    if (s.pending?.error) throw new CheckError(`Illegal choice "${String(pick)}": ${s.pending.error}`);
  }
  return { s, policy: p.policy };
}
/** Is a move with this label legal for you right now? */
export function canPlay(p: Player, label: string | RegExp): boolean {
  return legalMoves(p.s, 0).some((x) => (typeof label === 'string' ? x.label.includes(label) : label.test(x.label)));
}
export function resolvePick(pr: Prompt, pick: Pick): unknown {
  if (Array.isArray(pick)) return pick.map((x) => (typeof x === 'string' || x instanceof RegExp ? matchOption(pr.options, x as string | RegExp) : x));
  const v = matchOption(pr.options, pick as string | RegExp);
  return isMultiPrompt(pr) ? [v] : v; // a single pick for a "choose 1" multi-select
}
function matchOption(options: PromptOption[], pick: string | RegExp): unknown {
  const o = options.find((x) => (typeof pick === 'string' ? labelOf(x) === pick || x.label === pick : pick.test(labelOf(x))));
  if (!o) throw new CheckError(`No option matching ${pick}. Options: ${options.map(labelOf).join(' | ')}`);
  return o.value;
}

/** A scripted opponent rule: when `when` holds (default always) and a legal move matches `move`, play it and answer its prompts with `answers`. */
export interface Rule { move: string | RegExp; when?: (s: GameState) => boolean; answers?: Pick[]; repeat?: boolean }
export function opp(...rules: Rule[]): OpponentPolicy {
  const used = new Set<number>();
  let queue: Pick[] = [];
  return {
    id: 'scripted',
    act(s, moves) {
      for (let i = 0; i < rules.length; i++) {
        const r = rules[i];
        if (used.has(i)) continue;
        if (r.when && !r.when(s)) continue;
        const m = moves.find((x) => (typeof r.move === 'string' ? x.label.includes(r.move) : r.move.test(x.label)));
        if (!m) continue;
        if (!r.repeat) used.add(i);
        queue = (r.answers ?? []).slice();
        return m.cmd;
      }
      return null;
    },
    choose(_s, prompt) {
      if (queue.length) return resolvePick(prompt, queue.shift()!);
      return defaultAnswer(prompt);
    },
  };
}
/** The chain link currently on top has this card name. */
export const topIs = (name: string) => (s: GameState) => { const l = s.chain[s.chain.length - 1]; return !!l && getCard(l.cardId).name === name; };

export function names(s: GameState, uids: (string | null)[]): string[] { return uids.filter((u): u is string => !!u).map((u) => getCard(s.cards[u].cardId).name); }
export function lastLog(s: GameState, n = 6): string { return s.events.filter((e) => e.t === 'log' || e.t === 'illegal').slice(-n).map((e) => (e as { text: string }).text).join(' / '); }
export function fieldNames(s: GameState, p: 0 | 1 = 0): string[] { return names(s, [...s.players[p].mmz, ...s.emz.filter((u) => u && s.cards[u].controller === p)]); }
export function stNames(s: GameState, p: 0 | 1 = 0): string[] { return names(s, [...s.players[p].stz, s.players[p].field]); }
export function gyNames(s: GameState, p: 0 | 1 = 0): string[] { return names(s, s.players[p].gy); }
export function handNames(s: GameState, p: 0 | 1 = 0): string[] { return names(s, s.players[p].hand); }
export function banishedNames(s: GameState, p: 0 | 1 = 0): string[] { return names(s, s.players[p].banished); }
export function currentNames(s: GameState, uids: string[]): string[] { return uids.map((u) => currentName(s, u)); }
export function expectEq<T>(actual: T, expected: T, what = 'value') { const a = JSON.stringify(actual), b = JSON.stringify(expected); if (a !== b) throw new CheckError(`${what}: expected ${b}, got ${a}`); }
export function expectTrue(v: unknown, what = 'condition') { if (!v) throw new CheckError(`${what}: expected truthy`); }
export function expectFalse(v: unknown, what = 'condition') { if (v) throw new CheckError(`${what}: expected falsy`); }
export function expectContains(arr: string[], x: string, what = 'list') { if (!arr.includes(x)) throw new CheckError(`${what}: expected to contain "${x}", got [${arr.join(', ')}]`); }
export function expectNotContains(arr: string[], x: string, what = 'list') { if (arr.includes(x)) throw new CheckError(`${what}: expected NOT to contain "${x}", got [${arr.join(', ')}]`); }
export function expectHand(s: GameState, ...cards: string[]) { expectEq(handNames(s).sort(), cards.sort(), 'hand'); }
export function expectMatch(str: string | null | undefined, re: RegExp, what = 'text') { if (!str || !re.test(str)) throw new CheckError(`${what}: expected ${re} to match "${str}"`); }
export { apply, legalMoves, step, answer };
