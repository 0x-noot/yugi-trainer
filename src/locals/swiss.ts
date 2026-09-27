/**
 * Swiss pairing + standings (Konami-style): 3 points per match win, 1 per draw, a bye is a 2–0 win. Tiebreakers:
 * opponents' match-win % (OMW%, floor 25%) then opponents' opponents' (OOMW%), then game-win %.
 * Pairing: round 1 random; later rounds top-down by points, never a rematch (backtracking), the bye goes to the
 * lowest-ranked player who has not had one.
 */
export interface SwissPlayer { id: string; name: string; deck: string; rating: number; isUser?: boolean; dropped?: boolean }
export interface SwissMatch { round: number; table: number; a: string; b: string | null; winner: string | null | undefined; games: [number, number] }
export interface Standing { id: string; name: string; deck: string; isUser: boolean; points: number; wins: number; losses: number; draws: number; omw: number; oomw: number; gw: number; rank: number }

export type Rand = () => number;
export function mulberry(seed: number): Rand {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffled<T>(xs: T[], rand: Rand): T[] { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const played = (ms: SwissMatch[]) => { const set = new Set<string>(); for (const m of ms) if (m.b) { set.add(`${m.a}|${m.b}`); set.add(`${m.b}|${m.a}`); } return set; };
const done = (m: SwissMatch) => m.winner !== undefined;

export function record(id: string, ms: SwissMatch[]) {
  let wins = 0, losses = 0, draws = 0, gw = 0, gl = 0;
  const opps: string[] = [];
  for (const m of ms) {
    if (!done(m) || (m.a !== id && m.b !== id)) continue;
    if (m.b === null) { wins++; gw += 2; continue; }
    const me = m.a === id ? 0 : 1;
    opps.push(me === 0 ? m.b : m.a);
    gw += m.games[me]; gl += m.games[1 - me];
    if (m.winner === null) draws++; else if (m.winner === id) wins++; else losses++;
  }
  return { wins, losses, draws, points: wins * 3 + draws, gw: gw + gl ? gw / (gw + gl) : 0, opps };
}
function mwp(id: string, ms: SwissMatch[]): number {
  const r = record(id, ms);
  const n = r.wins + r.losses + r.draws;
  return n ? Math.max(0.25, (r.wins * 3 + r.draws) / (n * 3)) : 0.25;
}
export function standings(players: SwissPlayer[], ms: SwissMatch[]): Standing[] {
  const omw = (id: string) => { const o = record(id, ms).opps; return o.length ? o.reduce((a, x) => a + mwp(x, ms), 0) / o.length : 0; };
  const rows = players.map((p) => {
    const r = record(p.id, ms);
    const opps = r.opps;
    return { id: p.id, name: p.name, deck: p.deck, isUser: !!p.isUser, points: r.points, wins: r.wins, losses: r.losses, draws: r.draws, omw: omw(p.id), oomw: opps.length ? opps.reduce((a, x) => a + omw(x), 0) / opps.length : 0, gw: r.gw, rank: 0 };
  });
  rows.sort((x, y) => y.points - x.points || y.omw - x.omw || y.oomw - x.oomw || y.gw - x.gw || x.name.localeCompare(y.name));
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

/** Pair a Swiss round. Returns [a, b|null] pairs (b null = bye); the user's pair (if any) is table 1. */
export function pairRound(players: SwissPlayer[], ms: SwissMatch[], round: number, rand: Rand): [string, string | null][] {
  const active = players.filter((p) => !p.dropped);
  const seen = played(ms);
  let order: string[];
  if (round === 1) order = shuffled(active.map((p) => p.id), rand);
  else {
    const st = standings(active, ms);
    // Shuffle within each point group so ties are not always paired the same way.
    const groups = new Map<number, string[]>();
    for (const r of st) { const g = groups.get(r.points) ?? []; g.push(r.id); groups.set(r.points, g); }
    order = [...groups.keys()].sort((a, b) => b - a).flatMap((k) => shuffled(groups.get(k)!, rand));
  }
  let bye: string | null = null;
  if (order.length % 2 === 1) {
    const hadBye = new Set(ms.filter((m) => m.b === null).map((m) => m.a));
    const cand = [...order].reverse().find((id) => !hadBye.has(id) && !players.find((p) => p.id === id)?.isUser) ?? [...order].reverse().find((id) => !hadBye.has(id)) ?? order[order.length - 1];
    bye = cand;
    order = order.filter((id) => id !== cand);
  }
  const pairs = pairNoRematch(order, seen) ?? greedy(order);
  const out: [string, string | null][] = pairs;
  if (bye) out.push([bye, null]);
  const userId = players.find((p) => p.isUser)?.id;
  out.sort((x, y) => (x[0] === userId || x[1] === userId ? -1 : y[0] === userId || y[1] === userId ? 1 : 0));
  return out;
}
function pairNoRematch(order: string[], seen: Set<string>): [string, string][] | null {
  const n = order.length;
  const used = new Array(n).fill(false);
  const out: [string, string][] = [];
  let budget = 20000;
  const rec = (): boolean => {
    if (--budget < 0) return false;
    const i = used.indexOf(false);
    if (i < 0) return true;
    used[i] = true;
    for (let j = i + 1; j < n; j++) {
      if (used[j] || seen.has(`${order[i]}|${order[j]}`)) continue;
      used[j] = true; out.push([order[i], order[j]]);
      if (rec()) return true;
      used[j] = false; out.pop();
    }
    used[i] = false;
    return false;
  };
  return rec() ? out : null;
}
function greedy(order: string[]): [string, string][] { const out: [string, string][] = []; for (let i = 0; i + 1 < order.length; i += 2) out.push([order[i], order[i + 1]]); return out; }

/** Single-elimination bracket seeds for a top cut of n (1 v n, 2 v n-1, …, arranged so 1 and 2 meet in the final). */
export function bracketSeeds(n: number): [number, number][] {
  if (n === 2) return [[1, 2]];
  const prev = bracketSeeds(n / 2);
  const out: [number, number][] = [];
  for (const [a, b] of prev) { out.push([a, n + 1 - a]); out.push([b, n + 1 - b]); }
  return out;
}
