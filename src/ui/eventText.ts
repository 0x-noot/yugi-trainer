import { getCard } from '../cards';
import type { GameEvent, GameState, PlayerId } from '../engine/types';

const n = (s: GameState, uid: string) => { const c = s.cards[uid]; return c ? getCard(c.cardId).name : uid; };
const who = (p: PlayerId) => (p === 0 ? 'You' : 'Opponent');

/** Plain text of one event (Chain Link numbers are resolved by `eventLines`, which walks the log in order). */
export function eventText(s: GameState, ev: GameEvent, chainNo?: number): string | null {
  switch (ev.t) {
    case 'log': return ev.text;
    case 'illegal': return `✖ ${ev.text}`;
    case 'summon': return `${who(ev.player)}: ${cap(ev.kind)} Summon ${n(s, ev.uid)}`;
    case 'set': return `${who(ev.player)} Set a card${ev.byEffect ? ' (by effect)' : ''}`;
    case 'summonNegated': return `⊘ The Summon of ${n(s, ev.uid)} is negated by ${ev.by}`;
    case 'damageStep': return 'Damage Step';
    case 'reveal': return `${who(ev.player)} revealed ${ev.uids.map((u) => n(s, u)).join(', ')}`;
    case 'toGY': return `${n(s, ev.uid)} → GY${ev.asFusionMaterial ? ' (Fusion Material)' : ev.asMaterial ? ` (${ev.asMaterial} material)` : ev.byEffect ? ' (by effect)' : ''}`;
    case 'banished': return `${n(s, ev.uid)} → banished${ev.faceDown ? ' face-down' : ''}`;
    case 'toHand': return `${n(s, ev.uid)} → hand (from ${ev.from === 'gy' ? 'GY' : ev.from})`;
    case 'toExtra': return `${n(s, ev.uid)} → Extra Deck${ev.faceUp ? ' (face-up)' : ''}`;
    case 'toDeck': return `${n(s, ev.uid)} → Deck`;
    case 'activate': return `▶ ${chainNo ? `CL${chainNo}` : 'Activate'}: ${ev.label}`;
    case 'resolve': return ev.negated ? `⊘ resolved (negated): ${n(s, ev.uid)}` : `✓ resolved: ${n(s, ev.uid)}`;
    case 'negate': return `⊘ Chain Link negated by ${ev.by}`;
    case 'negateCard': return `⊘ ${n(s, ev.uid)}'s effects negated by ${ev.by}`;
    case 'draw': return `${who(ev.player)} drew ${ev.uids.length}`;
    case 'lp': return `${ev.player === 0 ? 'Your' : "Opponent's"} LP ${ev.delta > 0 ? '+' : ''}${ev.delta} (${ev.reason})`;
    case 'destroy': return `${n(s, ev.uid)} destroyed by ${ev.by}`;
    case 'attack': return `${n(s, ev.attacker)} attacks ${ev.target ? n(s, ev.target) : 'directly'}`;
    case 'battleResult': return `Battle: ${ev.damage} damage${ev.destroyed.length ? `, destroyed ${ev.destroyed.map((u) => n(s, u)).join(', ')}` : ''}`;
    case 'phase': return `— ${phaseName(ev.phase)} (Turn ${ev.turn}, ${ev.turnPlayer === 0 ? 'you' : 'opponent'})`;
    case 'placeScale': return `${n(s, ev.uid)} placed in the Pendulum Zone`;
    case 'detach': return `Detached ${ev.materials.map((u) => n(s, u)).join(', ')} from ${n(s, ev.uid)}`;
    case 'attach': return `${n(s, ev.uid)} with materials ${ev.materials.map((u) => n(s, u)).join(', ')}`;
    case 'fusionSummonDone': return `Fusion Summon ${n(s, ev.uid)} using ${ev.materials.map((u) => n(s, u)).join(' + ')}`;
  }
  return null;
}

export type LineTone = 'phase' | 'bad' | 'good' | 'act' | 'summon' | 'move' | 'lp' | 'battle' | 'info';
export interface EventLine { i: number; text: string; tone: LineTone; player?: PlayerId; uid?: string }

/** Readable log lines for events [from, to) with correct Chain Link numbers. */
export function eventLines(s: GameState, from = 0, to = s.events.length): EventLine[] {
  const out: EventLine[] = [];
  let depth = 0;
  for (let i = 0; i < to; i++) {
    const ev = s.events[i];
    if (ev.t === 'activate') depth++;
    const cl = depth;
    if (ev.t === 'resolve') depth = Math.max(0, depth - 1);
    if (ev.t === 'phase') depth = 0;
    if (i < from) continue;
    const text = eventText(s, ev, ev.t === 'activate' ? cl : undefined);
    if (!text) continue;
    const tone: LineTone = ev.t === 'phase' ? 'phase' : ev.t === 'illegal' || ev.t === 'negate' || ev.t === 'negateCard' || ev.t === 'summonNegated' || (ev.t === 'resolve' && ev.negated) ? 'bad' : ev.t === 'activate' ? 'act' : ev.t === 'summon' || ev.t === 'fusionSummonDone' ? 'summon' : ev.t === 'lp' ? 'lp' : ev.t === 'attack' || ev.t === 'battleResult' || ev.t === 'destroy' ? 'battle' : ev.t === 'resolve' ? 'good' : ev.t === 'log' ? 'info' : 'move';
    const player = 'player' in ev ? (ev.player as PlayerId) : undefined;
    const uid = 'uid' in ev ? (ev.uid as string) : ev.t === 'attack' ? ev.attacker : undefined;
    out.push({ i, text, tone, player, uid });
  }
  return out;
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
export function phaseName(p: string): string { return ({ draw: 'Draw Phase', standby: 'Standby Phase', main1: 'Main Phase 1', battle: 'Battle Phase', main2: 'Main Phase 2', end: 'End Phase' } as Record<string, string>)[p] ?? p; }
export const PHASES: { id: string; short: string; name: string }[] = [
  { id: 'draw', short: 'DP', name: 'Draw Phase' }, { id: 'standby', short: 'SP', name: 'Standby Phase' }, { id: 'main1', short: 'M1', name: 'Main Phase 1' },
  { id: 'battle', short: 'BP', name: 'Battle Phase' }, { id: 'main2', short: 'M2', name: 'Main Phase 2' }, { id: 'end', short: 'EP', name: 'End Phase' },
];
