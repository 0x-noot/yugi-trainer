import { it, expect } from 'vitest';
import '../src/engine';
import { createGame } from '../src/engine/state';
import { PRIMITE_TRAPS_DECK, META_DECKS, expandDeck } from '../src/cards/decks';
import { baselineAI, type AI, answerCmd } from '../src/engine/ai';
import { apply } from '../src/engine/commands';
import { legalMoves } from '../src/engine/legal';
import type { GameState, PlayerId, Command } from '../src/engine/types';

function rnd(seed: { v: number }) { seed.v = (seed.v * 1103515245 + 12345) & 0x7fffffff; return seed.v / 0x7fffffff; }
function randomAI(seed: { v: number }): AI { return { id: 'random', decide(s: GameState, p: PlayerId) {
  if (s.pending) { const pr = s.pending.prompt; if (pr.max > 1 || pr.min !== 1) { const k = Math.min(pr.options.length, Math.max(pr.min, 1)); return answerCmd(s, pr.options.slice(0, k).map((o) => o.value)); } return answerCmd(s, pr.options[Math.floor(rnd(seed) * pr.options.length)].value); }
  const mv = legalMoves(s, p).filter((m) => m.kind !== 'position');
  const act = mv.filter((m) => m.kind !== 'phase' && m.kind !== 'pass');
  if (act.length && rnd(seed) < 0.7) return act[Math.floor(rnd(seed) * act.length)].cmd;
  const passes = mv.filter((m) => m.kind === 'phase' || m.kind === 'pass');
  return passes.length ? passes[Math.floor(rnd(seed) * passes.length)].cmd : { type: 'pass' };
} }; }
function invariants(s: GameState): string | null {
  const seen = new Map<string, string>();
  const note = (u: string, where: string) => { if (seen.has(u)) return `${u} in ${seen.get(u)} and ${where}`; seen.set(u, where); return null; };
  for (const p of [0, 1] as const) {
    const ps = s.players[p];
    for (const z of ['deck', 'hand', 'gy', 'banished', 'extra'] as const) for (const u of ps[z]) { const e = note(u, `${p}.${z}`); if (e) return e; if (s.cards[u].loc.zone !== z) return `${u} listed in ${z} but loc ${s.cards[u].loc.zone}`; }
    for (const [i, u] of ps.mmz.entries()) if (u) { const e = note(u, `${p}.mmz${i}`); if (e) return e; const c = s.cards[u]; if (c.loc.zone !== 'mmz' || c.loc.index !== i || c.controller !== p) return `${u} mmz mismatch ${JSON.stringify(c.loc)} ctrl ${c.controller}`; }
    for (const [i, u] of ps.stz.entries()) if (u) { const e = note(u, `${p}.stz${i}`); if (e) return e; const c = s.cards[u]; if (c.loc.zone !== 'stz' || c.loc.index !== i) return `${u} stz mismatch`; }
    if (ps.field) { const e = note(ps.field, `${p}.field`); if (e) return e; }
    if (ps.lp < 0) return 'negative LP';
  }
  for (const [i, u] of s.emz.entries()) if (u) { const e = note(u, `emz${i}`); if (e) return e; }
  for (const c of Object.values(s.cards)) for (const m of c.materials) { const e = note(m, `mat of ${c.uid}`); if (e) return e; }
  return null;
}
it('random-play fuzz: Primite Traps vs every deck keeps the board invariants (no card in two places, no exceptions)', () => {
  let games = 0, turns = 0, illegal = 0, acts = 0, sums = 0, negs = 0;
  const decks = [{ id: 'primite', deck: PRIMITE_TRAPS_DECK }, ...META_DECKS.map((m) => ({ id: m.id, deck: m.deck }))];
  for (const d of decks) for (let g = 0; g < 3; g++) {
    const seed = { v: 1234 + g * 77 + d.id.length * 13 };
    let s = createGame({ seed: seed.v, decks: [{ main: expandDeck(PRIMITE_TRAPS_DECK.main), extra: expandDeck(PRIMITE_TRAPS_DECK.extra) }, { main: expandDeck(d.deck.main), extra: expandDeck(d.deck.extra) }] });
    games++;
    const ais = [randomAI(seed), g % 3 === 2 ? baselineAI : randomAI(seed)];
    for (let i = 0; i < 3000 && !s.result && s.turn < 14; i++) {
      const p = s.pending ? s.pending.prompt.player : s.window ? s.window.player : s.turnPlayer;
      const cmd: Command = ais[p].decide(s, p);
      const n = apply(s, cmd);
      if (n.lastError) { illegal++; const f = apply(s, s.window ? { type: 'pass' } : s.pending ? answerCmd(s, s.pending.prompt.options[0].value) : { type: 'endTurn' }); if (f.lastError) throw new Error(`stuck: ${f.lastError} after ${n.lastError}`); s = f; }
      else s = n;
      const bad = invariants(s);
      if (bad) throw new Error(`invariant: ${bad} after ${JSON.stringify(cmd).slice(0, 200)}`);
    }
    turns += s.turn;
    acts += s.events.filter((e) => e.t === 'activate').length; sums += s.events.filter((e) => e.t === 'summon').length; negs += s.events.filter((e) => e.t === 'negate' || e.t === 'summonNegated').length;
  }
  console.log({ games, avgTurns: turns / games, illegal, acts, sums, negs });
  expect(games).toBeGreaterThan(0);
});
