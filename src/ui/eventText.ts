import { getCard } from '../cards';
import type { GameEvent, GameState } from '../engine/types';

const n = (s: GameState, uid: string) => { const c = s.cards[uid]; return c ? getCard(c.cardId).name : uid; };
export function eventText(s: GameState, ev: GameEvent): string | null {
  switch (ev.t) {
    case 'log': return ev.text;
    case 'illegal': return `✖ ${ev.text}`;
    case 'summon': return `${ev.player === 0 ? 'You' : 'Opponent'}: ${cap(ev.kind)} Summon ${n(s, ev.uid)}`;
    case 'set': return `${ev.player === 0 ? 'You' : 'Opponent'} Set a card${ev.byEffect ? ' (by effect)' : ''}`;
    case 'summonNegated': return `⊘ The Summon of ${n(s, ev.uid)} is negated by ${ev.by}`;
    case 'damageStep': return 'Damage Step';
    case 'reveal': return `${ev.player === 0 ? 'You' : 'Opponent'} revealed ${ev.uids.map((u) => n(s, u)).join(', ')}`;
    case 'toGY': return `${n(s, ev.uid)} → GY${ev.asFusionMaterial ? ' (Fusion Material)' : ev.byEffect ? ' (by effect)' : ''}`;
    case 'banished': return `${n(s, ev.uid)} → banished`;
    case 'toHand': return `${n(s, ev.uid)} → hand (from ${ev.from})`;
    case 'toExtra': return `${n(s, ev.uid)} → Extra Deck${ev.faceUp ? ' (face-up)' : ''}`;
    case 'toDeck': return `${n(s, ev.uid)} → Deck`;
    case 'activate': return `▶ CL${chainIndex(s, ev.linkId)}: ${ev.label}`;
    case 'resolve': return ev.negated ? `⊘ resolved (negated): ${n(s, ev.uid)}` : `✓ resolved: ${n(s, ev.uid)}`;
    case 'negate': return `⊘ Chain Link negated by ${ev.by}`;
    case 'negateCard': return `⊘ ${n(s, ev.uid)}'s effects negated by ${ev.by}`;
    case 'draw': return `${ev.player === 0 ? 'You' : 'Opponent'} drew ${ev.uids.length}`;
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
function chainIndex(_s: GameState, _id: number) { return '?'; }
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
export function phaseName(p: string): string { return ({ draw: 'Draw Phase', standby: 'Standby Phase', main1: 'Main Phase 1', battle: 'Battle Phase', main2: 'Main Phase 2', end: 'End Phase' } as Record<string, string>)[p] ?? p; }
