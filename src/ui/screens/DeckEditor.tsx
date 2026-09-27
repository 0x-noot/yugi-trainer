import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { allCards, getCard, isExtraDeckCard } from '../../cards';
import { DEFAULT_DECK, deckSize } from '../../cards/decks';
import { supportOf } from './Library';
import { CardTile } from '../components/CardTile';

export default function DeckEditor() {
  const deck = useStore((s) => s.deck);
  const setDeck = useStore((s) => s.setDeck);
  const [q, setQ] = useState('');
  const limit = (id: string) => { const b = getCard(id).banStatus; return b === 'forbidden' ? 0 : b === 'limited' ? 1 : b === 'semi-limited' ? 2 : 3; };
  const setCount = (zone: 'main' | 'extra' | 'side', id: string, n: number) => { const next = { ...deck, [zone]: { ...deck[zone] } }; if (n <= 0) delete next[zone][id]; else next[zone][id] = n; setDeck(next); };
  const problems = useMemo(() => { const out: string[] = []; const m = deckSize(deck.main), e = deckSize(deck.extra), sd = deckSize(deck.side); if (m < 40 || m > 60) out.push(`Main Deck must be 40–60 (now ${m})`); if (e > 15) out.push(`Extra Deck max 15 (now ${e})`); if (sd > 15) out.push(`Side Deck max 15 (now ${sd})`); const all: Record<string, number> = {}; for (const z of ['main', 'extra', 'side'] as const) for (const [id, n] of Object.entries(deck[z])) all[id] = (all[id] ?? 0) + n; for (const [id, n] of Object.entries(all)) if (n > limit(id)) out.push(`${getCard(id).name}: ${n} copies exceeds the F&L limit of ${limit(id)}`); return out; }, [deck]);
  const cards = allCards().filter((c) => c.archetype !== 'Token' && (!q || c.name.toLowerCase().includes(q.toLowerCase())));
  const Row = (p: { zone: 'main' | 'extra' | 'side'; id: string; n: number }) => (
    <div className="flex items-center gap-2 rounded-lg border border-white/10 px-2 py-1 text-sm"><CardTile cardId={p.id} size="xs" /><span className="flex-1 truncate">{getCard(p.id).name}</span><span className={`text-[10px] ${supportOf(p.id) === 'full' ? 'text-emerald-300' : 'text-amber-300'}`}>{supportOf(p.id)}</span><button className="chip" onClick={() => setCount(p.zone, p.id, p.n - 1)}>−</button><span className="w-4 text-center">{p.n}</span><button className="chip" onClick={() => setCount(p.zone, p.id, Math.min(limit(p.id), p.n + 1))}>+</button></div>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h1 className="font-display text-2xl">Deck Editor</h1><p className="text-sm text-moon-300">Mirror your physical list. Default: Primite Odion (Greenville 2026 winner, legalized for the 2026-09-21 list; 40/15/15). Unsupported cards are stored and viewable but never simulated.</p></div><button className="btn-ghost" onClick={() => setDeck(DEFAULT_DECK)}>Reset to boxed list</button></div>
      {problems.length > 0 && <div className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-3 text-sm text-rose-200">{problems.map((p) => <div key={p}>• {p}</div>)}</div>}
      <div className="grid gap-4 lg:grid-cols-3">
        {(['main', 'extra', 'side'] as const).map((z) => <div key={z} className="panel p-3"><div className="mb-2 font-display">{z === 'main' ? 'Main Deck' : z === 'extra' ? 'Extra Deck' : 'Side Deck'} ({deckSize(deck[z])})</div><div className="space-y-1">{Object.entries(deck[z]).sort((a, b) => getCard(a[0]).name.localeCompare(getCard(b[0]).name)).map(([id, n]) => <Row key={id} zone={z} id={id} n={n} />)}</div></div>)}
      </div>
      <div className="panel p-3"><div className="mb-2 flex items-center gap-2"><div className="font-display">Add cards</div><input className="flex-1 rounded-lg bg-night-700 px-3 py-1 text-sm" placeholder="Search known cards…" value={q} onChange={(e) => setQ(e.target.value)} /></div><div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">{cards.map((c) => { const z = isExtraDeckCard(c) ? 'extra' : 'main'; return <div key={c.id} className="flex items-center gap-2 text-sm"><CardTile cardId={c.id} size="xs" /><span className="flex-1 truncate">{c.name}</span>{c.banStatus && <span className="chip !py-0 text-[10px]">{c.banStatus}</span>}<button className="chip" onClick={() => setCount(z, c.id, (deck[z][c.id] ?? 0) + 1)}>+ {z}</button><button className="chip" onClick={() => setCount('side', c.id, (deck.side[c.id] ?? 0) + 1)}>+ side</button></div>; })}</div></div>
    </div>
  );
}
