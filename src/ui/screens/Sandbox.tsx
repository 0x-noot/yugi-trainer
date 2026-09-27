import { useRef, useState } from 'react';
import { useStore } from '../store';
import { expandDeck } from '../../cards/decks';
import { createGame } from '../../engine/state';
import { useGame } from '../useGame';
import { GameTable, type CoachMessage, LogView } from '../components/GameTable';
import { seedFromString } from '../../engine/rng';
import type { GameState } from '../../engine/types';
import { scripted, rules } from '../../opponents/policies';
import { Icon } from '../components/Icon';
import { Dialog, PageHeader } from '../components/ui';

export default function Sandbox(props: { seed?: string }) {
  const deck = useStore((s) => s.deck);
  const autoPass = useStore((s) => s.settings.autoPassQuick ?? false);
  const setSettings = useStore((s) => s.setSettings);
  const [seed, setSeed] = useState(props.seed ?? 'sandbox');
  const build = (sd: string) => createGame({ seed: seedFromString(sd), decks: [{ main: expandDeck(deck.main), extra: expandDeck(deck.extra) }, { main: expandDeck(deck.main), extra: expandDeck(deck.extra) }], draw: 5, first: 0 });
  const game = useGame(() => build(seed), scripted('beatdown', [rules.beatdown()]), { allowAutoPass: true });
  const fileRef = useRef<HTMLInputElement>(null);
  const [showLog, setShowLog] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const coach: CoachMessage[] = [];
  if (game.state.lastError) coach.push({ category: 'LEGALITY', title: 'Not allowed', body: game.state.lastError });
  if (loadError) coach.push({ category: 'LEGALITY', title: 'Could not load that file', body: loadError });
  const save = () => { const blob = new Blob([JSON.stringify(game.state)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `dfs-scenario-${Date.now()}.json`; a.click(); };
  const load = async (f: File) => { try { const s = JSON.parse(await f.text()) as GameState; if (!s.players || !s.cards) throw new Error('Not a saved scenario.'); game.reset(s); setLoadError(null); } catch (e) { setLoadError(e instanceof Error ? e.message : String(e)); } };
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Sandbox" title="Free tabletop" compact subtitle="Your deck vs a mirror deck piloted by a simple beatdown script (it attacks and passes). Undo anything, save a position, replay the log." />
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Sandbox controls">
        <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); game.reset(build(seed)); }}>
          <label htmlFor="sb-seed" className="text-sm text-ink-400">Seed</label>
          <input id="sb-seed" className="input !w-32 !py-2 text-sm" value={seed} onChange={(e) => setSeed(e.target.value)} />
          <button className="btn-primary btn-sm" type="submit"><Icon name="refresh" size={15} />New duel</button>
        </form>
        <button className="btn-ghost btn-sm" onClick={save}><Icon name="download" size={15} />Save position</button>
        <button className="btn-ghost btn-sm" onClick={() => fileRef.current?.click()}><Icon name="upload" size={15} />Load</button>
        <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
        <button className="btn-ghost btn-sm" onClick={() => setShowLog(true)}><Icon name="list" size={15} />Replay log</button>
      </div>
      <GameTable state={game.state} onMove={(c) => game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} coach={coach} onUndo={game.undo} canUndo={game.canUndo} showAllMoves hideOppHand
        autoPass={{ value: autoPass, onChange: (v) => setSettings({ autoPassQuick: v }) }} opponentName="Beatdown mirror" />
      {showLog && <Dialog title="Duel log" onClose={() => setShowLog(false)} size="lg"><LogView s={game.state} limit={500} /></Dialog>}
    </div>
  );
}
