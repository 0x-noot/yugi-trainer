import { useState } from 'react';
import { CardArt } from '../../ui/components/CardTile';
import { getCard, hasCard } from '../../cards';
import { opponentInfo } from '../opponents';
import { chooseTurnOrder, confirmSide, beginGame, recordGame, saveProgress, score, wins, type MatchState } from '../match';
import { replayDuel, advance, createDuel, type DuelSession } from '../session';
import { DuelView } from './DuelView';
import { SideDeckEditor } from './SideDeckEditor';
import { ReviewPanel } from './ReviewPanel';

const OPP_ART: Record<string, string> = {
  M1: 'black-luster-soldier-soldier-of-light-and-darkness', M2: 'jj-kewl-tune', M3: 'elfnote-power-patron', M4: 'sky-striker-ace-raye', M5: 'ame-no-murakumo-no-mitsurugi',
  M6: 'whisker-blitzclique', M7: 'mirrorjade-the-iceblade-dragon', M8: 'invoked-mechaba',
};
export const oppArt = (id: string) => OPP_ART[id];

/**
 * A best-of-3 on screen: coin flip / turn-order choice, side decking between games, the games themselves (DuelView)
 * and the match result. `onChange` receives every match update (persist it); `onDone` fires when the match ends.
 */
export function MatchView(props: { match: MatchState; onChange: (m: MatchState) => void; onDone?: (m: MatchState) => void; title?: string; doneActions?: React.ReactNode }) {
  const m = props.match;
  const opp = opponentInfo(m.opponent);
  const [lastGame, setLastGame] = useState<DuelSession | null>(null);
  const update = (next: MatchState) => { props.onChange(next); if (next.stage === 'done' && m.stage !== 'done') props.onDone?.(next); };
  const header = (
    <section className="panel-strong relative mb-4 overflow-hidden">
      {oppArt(m.opponent) && <CardArt cardId={oppArt(m.opponent)} className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.35} fade />}
      <div className="relative flex items-center justify-between gap-3 p-3 sm:p-4">
        <div className="min-w-0">
          <div className="eyebrow">{props.title ?? 'Best of 3'}</div>
          <div className="truncate font-display text-xl text-ink-100 sm:text-2xl">vs {opp.name} <span className={`align-middle ${opp.fidelity === 'lite' ? 'chip-warn' : 'chip-arcane'} chip chip-sm`}>{opp.fidelity === 'lite' ? 'Lite' : 'Full'}</span></div>
        </div>
        <div className="shrink-0 text-right"><div className="label">Score</div><div className="font-num text-2xl text-ink-100 sm:text-3xl" aria-label={`Match score ${wins(m, 0)} to ${wins(m, 1)}`}>{wins(m, 0)} – {wins(m, 1)}</div></div>
      </div>
      {m.games.length > 0 && <div className="relative flex flex-wrap gap-1.5 px-4 pb-3">{m.games.map((g) => <span key={g.n} className={`chip chip-sm ${g.winner === 0 ? 'chip-good' : g.winner === 1 ? 'chip-bad' : ''}`}>G{g.n}: {g.winner === 0 ? 'W' : g.winner === 1 ? 'L' : 'D'} · you {g.first === 0 ? '1st' : '2nd'} · {g.turns} turns</span>)}</div>}
    </section>
  );

  if (m.stage === 'playing' && m.current) {
    const cur = m.current;
    return (
      <div>
        {header}
        <DuelView key={`${m.seed}-${m.games.length}`} title={`Game ${m.games.length + 1}`}
          initial={() => advance(cur.log.length ? replayDuel(cur.config, cur.log) : createDuel(cur.config))}
          onChange={(s) => { if (!s.state.result && s.log.length !== (m.current?.log.length ?? 0)) props.onChange(saveProgress(m, s)); }}
          onFinish={(s) => { setLastGame(s); update(recordGame(m, s)); }} />
      </div>
    );
  }
  if (m.stage === 'done') {
    const won = m.winner === 0;
    return (
      <div className="space-y-4">
        {header}
        <section className="panel p-5">
          <h2 className={`font-display text-3xl ${won ? 'text-emerald-200' : m.winner === 1 ? 'text-rose-200' : 'text-ink-100'}`}>{won ? 'Match won' : m.winner === 1 ? 'Match lost' : 'Match drawn'} <span className="font-num">{score(m)}</span></h2>
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-ink-400"><tr><th className="py-1">Game</th><th>You went</th><th>Result</th><th>Turns</th><th>Missed</th><th>Your side</th></tr></thead>
            <tbody>{m.games.map((g) => <tr key={g.n} className="border-t border-white/5"><td className="py-1.5">{g.n}</td><td>{g.first === 0 ? 'first' : 'second'}</td><td>{g.winner === 0 ? 'Win' : g.winner === 1 ? 'Loss' : 'Draw'} <span className="text-ink-400">({g.reason})</span></td><td className="tabular-nums">{g.turns}</td><td className="tabular-nums">{g.missed}</td><td className="text-xs text-ink-300">{Object.keys(g.userSide.in).length ? `+${Object.values(g.userSide.in).reduce((a, b) => a + b, 0)}` : '—'}</td></tr>)}</tbody>
          </table>
          {props.doneActions && <div className="mt-4 flex flex-wrap gap-2">{props.doneActions}</div>}
        </section>
        {lastGame && <ReviewPanel sess={lastGame} />}
      </div>
    );
  }
  return (
    <div>
      {header}
      {lastGame && <details className="panel mb-4 p-3"><summary className="cursor-pointer text-sm text-ink-200">Review of game {m.games.length}</summary><div className="mt-3"><ReviewPanel sess={lastGame} /></div></details>}
      {m.stage === 'choose' && (
        <section className="panel p-5">
          <div className="eyebrow">{m.games.length ? `You lost game ${m.games.length}` : 'Coin flip: you won'}</div>
          <h2 className="mt-1 font-display text-2xl">Go first or second?</h2>
          <p className="mt-1 text-sm text-ink-300">{m.games.length ? 'The loser of the previous game decides.' : 'The winner of the coin flip decides.'} Going first, Primite Traps gets its Bagooska lock and Set Traps up before they act; going second, it relies on Dark Ruler No More, Drillbeam and hand traps to break their board.</p>
          <div className="mt-4 flex flex-wrap gap-2"><button className="btn-primary" onClick={() => update(chooseTurnOrder(m, true))}>Go first</button><button className="btn-ghost" onClick={() => update(chooseTurnOrder(m, false))}>Go second</button></div>
        </section>
      )}
      {m.stage === 'side' && (
        <SideDeckEditor base={m.userBase} opponent={m.opponent} plan={m.userSide} goingFirst={m.nextFirst === 0}
          theirNotes={m.oppPlan ? `${m.oppPlan.notes}${m.oppPlan.in.length ? ` (in: ${m.oppPlan.in.map((x) => `${x.count}× ${hasCard(x.card) ? getCard(x.card).name : x.card}`).join(', ')})` : ''}` : undefined}
          onConfirm={(plan) => { const r = confirmSide(m, plan); if (!r.errors.length) update(r.match); }} />
      )}
      {m.stage === 'ready' && (
        <section className="panel p-5">
          <div className="eyebrow">Game {m.games.length + 1}</div>
          <h2 className="mt-1 font-display text-2xl">{m.nextFirst === 0 ? 'You go first' : 'They go first'}</h2>
          <p className="mt-1 text-sm text-ink-300">{m.games.length === 0 ? (m.coinWinner === 1 ? `They won the coin flip and chose to ${m.nextFirst === 1 ? 'go first' : 'let you go first'}.` : 'You won the coin flip.') : m.chooser === 1 ? `They lost game ${m.games.length} and chose to ${m.nextFirst === 1 ? 'go first' : 'go second'}.` : ''}</p>
          <button className="btn-primary mt-4" onClick={() => update(beginGame(m).match)}>Start game {m.games.length + 1}</button>
        </section>
      )}
    </div>
  );
}
