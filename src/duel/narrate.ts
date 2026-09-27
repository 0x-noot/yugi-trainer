/** Replay-log narration of engine events (Duel/Locals copy of the table's log text; kept here to stay independent of src/ui). */
import { getCard } from '../cards';
import type { GameEvent, GameState } from '../engine/types';

const n = (s: GameState, uid: string) => { const c = s.cards[uid]; return c ? getCard(c.cardId).name : uid; };
const who = (p: number) => (p === 0 ? 'You' : 'Opponent');
export const phaseName = (p: string): string => ({ draw: 'Draw Phase', standby: 'Standby Phase', main1: 'Main Phase 1', battle: 'Battle Phase', main2: 'Main Phase 2', end: 'End Phase' } as Record<string, string>)[p] ?? p;

export function narrate(s: GameState, ev: GameEvent): string | null {
  switch (ev.t) {
    case 'log': return ev.text;
    case 'illegal': return `✖ ${ev.text}`;
    case 'summon': return `${who(ev.player)}: ${ev.kind.charAt(0).toUpperCase() + ev.kind.slice(1)} Summon ${n(s, ev.uid)}`;
    case 'set': return `${who(ev.player)} Set a card${ev.byEffect ? ' (by effect)' : ''}`;
    case 'summonNegated': return `⊘ The Summon of ${n(s, ev.uid)} is negated by ${ev.by}`;
    case 'activate': return `▶ ${who(ev.player)}: ${ev.label}`;
    case 'resolve': return ev.negated ? `⊘ negated: ${n(s, ev.uid)}` : null;
    case 'negate': return `⊘ Chain Link negated by ${ev.by}`;
    case 'lp': return `${ev.player === 0 ? 'Your' : "Opponent's"} LP ${ev.delta > 0 ? '+' : ''}${ev.delta} (${ev.reason})`;
    case 'destroy': return `${n(s, ev.uid)} destroyed by ${ev.by}`;
    case 'attack': return `⚔ ${n(s, ev.attacker)} attacks ${ev.target ? n(s, ev.target) : 'directly'}`;
    case 'phase': return `— ${phaseName(ev.phase)} (Turn ${ev.turn}, ${ev.turnPlayer === 0 ? 'you' : 'opponent'})`;
    case 'draw': return `${who(ev.player)} drew ${ev.uids.length}`;
    case 'banished': return `${n(s, ev.uid)} → banished`;
    case 'toHand': return ev.from === 'deck' ? null : `${n(s, ev.uid)} → hand (from ${ev.from})`;
    case 'fusionSummonDone': return null;
    default: return null;
  }
}
export function narration(s: GameState, limit = 4000): string[] {
  return s.events.map((e) => narrate(s, e)).filter((x): x is string => !!x).slice(-limit);
}
