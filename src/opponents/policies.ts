import type { GameState, Command, Prompt } from '../engine/types';
import type { LegalMove } from '../engine/legal';
import type { OpponentPolicy } from '../engine/driver';
import { getCard } from '../cards';
import { isMultiPrompt } from '../engine/ai';

export interface PolicyRule {
  id: string;
  /** Return the move to make (or null). */
  pick: (s: GameState, moves: LegalMove[]) => LegalMove | null;
  /** Answer prompts raised by this rule's activation. */
  choose?: (s: GameState, prompt: Prompt) => unknown;
  once?: boolean;
}
export function lastLinkName(s: GameState): string | null {
  const l = s.chain[s.chain.length - 1];
  return l ? getCard(l.cardId).name : null;
}
export function lastLinkEffect(s: GameState): string | null { return s.chain[s.chain.length - 1]?.effectId ?? null; }

const firstOption = (_s: GameState, p: Prompt) => (isMultiPrompt(p) ? p.options.slice(0, p.min).map((o) => o.value) : p.options[0].value);
const optionNamed = (name: string) => (_s: GameState, p: Prompt) => { const o = p.options.find((x) => x.label === name || x.label.startsWith(name)); return o ? o.value : firstOption(_s, p); };

export const rules = {
  ashOn: (targets: string[] | 'any', id = 'ash'): PolicyRule => ({ id, once: true, pick: (s, moves) => { const m = moves.find((x) => x.effect?.id === 'ash'); if (!m) return null; if (targets === 'any') return m; const name = lastLinkName(s); return name && targets.includes(name) ? m : null; } }),
  ashOnEffect: (effectIds: string[], id = 'ash-eff'): PolicyRule => ({ id, once: true, pick: (s, moves) => { const m = moves.find((x) => x.effect?.id === 'ash'); if (!m) return null; const e = lastLinkEffect(s); return e && effectIds.includes(e) ? m : null; } }),
  impermOn: (monsterName: string, id = 'imperm'): PolicyRule => ({ id, once: true, pick: (s, moves) => { const m = moves.find((x) => x.effect?.id === 'imperm'); if (!m) return null; const onField = s.players[0].mmz.concat(s.emz).some((u) => u && getCard(s.cards[u].cardId).name === monsterName && s.cards[u].faceUp && !s.cards[u].negated); return onField ? m : null; }, choose: optionNamed(monsterName) }),
  veilerOn: (monsterName: string, id = 'veiler'): PolicyRule => ({ id, once: true, pick: (s, moves) => { const m = moves.find((x) => x.effect?.id === 'veiler'); if (!m) return null; const onField = s.players[0].mmz.concat(s.emz).some((u) => u && getCard(s.cards[u].cardId).name === monsterName && s.cards[u].faceUp && !s.cards[u].negated); return onField ? m : null; }, choose: optionNamed(monsterName) }),
  droll: (id = 'droll'): PolicyRule => ({ id, once: true, pick: (_s, moves) => moves.find((x) => x.effect?.id === 'droll') ?? null }),
  nibiru: (id = 'nibiru'): PolicyRule => ({ id, once: true, pick: (_s, moves) => moves.find((x) => x.effect?.id === 'nibiru') ?? null }),
  ghostOgre: (id = 'ogre'): PolicyRule => ({ id, once: true, pick: (_s, moves) => moves.find((x) => x.effect?.id === 'ghost-ogre') ?? null }),
  fuwalos: (id = 'fuwalos'): PolicyRule => ({ id, once: true, pick: (_s, moves) => moves.find((x) => x.effect?.id === 'fuwalos') ?? null }),
  /** During the opponent's own turn: attack with everything, then end. */
  beatdown: (id = 'beatdown'): PolicyRule => ({ id, pick: (s, moves) => { if (s.turnPlayer !== 1) return null; const atk = moves.find((m) => m.kind === 'attack'); if (atk) return atk; if (s.phase === 'main1') return moves.find((m) => m.kind === 'phase') ?? null; return moves.find((m) => m.kind === 'phase') ?? null; } }),
};

export function scripted(id: string, ruleList: PolicyRule[]): OpponentPolicy {
  const used = new Set<string>();
  let active: PolicyRule | null = null;
  return {
    id,
    act(s, moves): Command | null {
      for (const r of ruleList) {
        if (r.once && used.has(r.id)) continue;
        const m = r.pick(s, moves);
        if (m) { used.add(r.id); active = r; return m.cmd; }
      }
      return null;
    },
    choose(s, prompt) { return active?.choose ? active.choose(s, prompt) : firstOption(s, prompt); },
  };
}
export const passive = scripted('passive', []);
