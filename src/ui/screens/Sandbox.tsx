import { useRef, useState } from 'react';
import { useStore } from '../store';
import { expandDeck } from '../../cards/decks';
import { createGame } from '../../engine/state';
import { useGame } from '../useGame';
import { GameTable, type CoachMessage, LogView } from '../components/GameTable';
import { seedFromString } from '../../engine/rng';
import type { GameState } from '../../engine/types';
import { scripted, rules } from '../../opponents/policies';

export default function Sandbox(props: { seed?: string }) {
  const deck = useStore((s) => s.deck);
  const [seed, setSeed] = useState(props.seed ?? 'sandbox');
  const build = (sd: string) => createGame({ seed: seedFromString(sd), decks: [{ main: expandDeck(deck.main), extra: expandDeck(deck.extra) }, { main: expandDeck(deck.main), extra: expandDeck(deck.extra) }], draw: 5, first: 0 });
  const game = useGame(() => build(seed), scripted('beatdown', [rules.beatdown()]));
  const fileRef = useRef<HTMLInputElement>(null);
  const [showLog, setShowLog] = useState(false);
  const coach: CoachMessage[] = [];
  if (game.state.lastError) coach.push({ category: 'LEGALITY', title: 'Not allowed', body: game.state.lastError });
  const save = () => { const blob = new Blob([JSON.stringify(game.state)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `dfs-scenario-${Date.now()}.json`; a.click(); };
  const load = async (f: File) => { const s = JSON.parse(await f.text()) as GameState; game.reset(s); };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h1 className="font-display text-xl">Sandbox</h1><div className="text-xs text-moon-400">Your deck vs. a mirror deck piloted by a simple beatdown script (attacks, passes). Full duel AI and IRL mode are V2.</div></div>
        <div className="flex flex-wrap gap-2 text-xs">
          <input className="w-28 rounded bg-night-700 px-2 py-1" value={seed} onChange={(e) => setSeed(e.target.value)} />
          <button className="btn-ghost !py-1" onClick={() => game.reset(build(seed))}>New duel</button>
          <button className="btn-ghost !py-1" onClick={save}>Save scenario</button>
          <button className="btn-ghost !py-1" onClick={() => fileRef.current?.click()}>Load</button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
          <button className="btn-ghost !py-1" onClick={() => setShowLog(!showLog)}>Replay log</button>
        </div>
      </div>
      <GameTable state={game.state} onMove={(c) => game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} coach={coach} onUndo={game.undo} canUndo={game.canUndo} showAllMoves hideOppHand />
      {showLog && <div className="panel max-h-80 overflow-y-auto p-3"><LogView s={game.state} limit={500} /></div>}
    </div>
  );
}
