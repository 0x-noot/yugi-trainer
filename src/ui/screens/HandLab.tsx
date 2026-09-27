import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { expandDeck } from '../../cards/decks';
import { createGame } from '../../engine/state';
import { useGame } from '../useGame';
import { GameTable, type CoachMessage } from '../components/GameTable';
import { CardTile } from '../components/CardTile';
import { getCard } from '../../cards';
import { seedFromString } from '../../engine/rng';
import { navigate } from '../router';
import { fieldMonsters } from '../../engine/state';
import { classifyHand, type HandAction } from '../../tutorials/handClassifier';

const ACTION_LABEL: Record<HandAction, string> = { play: 'Play', set: 'Set', hold: 'Hold' };

/** Opening Hand Lab: classify each card (Play / Set / Hold, going first or second), then play the hand out. */
export default function HandLab(props: { seed?: string; second?: string }) {
  const deck = useStore((s) => s.deck);
  const bump = useStore((s) => s.bumpStat);
  const update = useStore((s) => s.update);
  const [seed, setSeed] = useState(props.seed ?? String(Date.now() % 100000));
  const [goingFirst, setGoingFirst] = useState(props.second !== '1');
  const build = (sd = seed) => createGame({ seed: seedFromString(sd), decks: [{ main: expandDeck(deck.main), extra: expandDeck(deck.extra) }, { main: [], extra: [] }], draw: 5, first: 0 });
  const game = useGame(() => build());
  const [phase, setPhase] = useState<'classify' | 'play' | 'review'>('classify');
  const [answers, setAnswers] = useState<Record<string, HandAction>>({});
  const [checked, setChecked] = useState(false);
  const hand = game.state.players[0].hand;
  const ids = hand.map((u) => game.state.cards[u].cardId);
  const plan = useMemo(() => classifyHand(ids, goingFirst), [ids.join(','), goingFirst]); // eslint-disable-line react-hooks/exhaustive-deps
  const truth = Object.fromEntries(hand.map((u, i) => [u, plan.advice[i]]));
  const reset = (sd: string) => { setSeed(sd); game.reset(build(sd)); setPhase('classify'); setAnswers({}); setChecked(false); };
  const newHand = () => { const s2 = String(Math.floor(Math.random() * 1e6)); reset(s2); navigate('hands', { seed: s2, ...(goingFirst ? {} : { second: '1' }) }); };
  const check = () => {
    setChecked(true);
    const correct = hand.filter((u) => answers[u] === truth[u].action).length;
    update((p) => {
      p.stats.handsPracticed++; p.stats.startsTotal += hand.length; p.stats.startsCorrect += correct;
      p.curriculum.handCards += hand.length; p.curriculum.handCorrect += correct;
      for (const u of hand) if (answers[u] !== truth[u].action) p.stats.cardMisplays[game.state.cards[u].cardId] = (p.stats.cardMisplays[game.state.cards[u].cardId] ?? 0) + 1;
    });
  };
  const coach: CoachMessage[] = [];
  if (game.state.lastError) coach.push({ category: 'LEGALITY', title: 'Not allowed', body: game.state.lastError });
  if (phase === 'play') coach.push({ category: 'OBJECTIVE', title: 'Play the hand (going first)', body: plan.plan });
  if (phase === 'review') {
    const setCount = game.state.players[0].stz.filter((u) => u && !game.state.cards[u].faceUp).length;
    const temple = !!game.state.players[0].field;
    coach.push({ category: temple ? 'FOLLOW-UP' : 'STRATEGY', title: `Board: ${temple ? 'Temple of the Kings, ' : ''}${setCount} Set card(s)${fieldMonsters(game.state, 0).length ? `, ${fieldMonsters(game.state, 0).map((m) => getCard(m.cardId).name).join(', ')}` : ''}`, body: temple && setCount >= 3 ? 'A full Odion board: Temple up and 3+ Set cards (Verdict of Anubis is live).' : `Reference plan: ${plan.plan}` });
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><div className="eyebrow">Opening Hand Lab</div><h1 className="font-display text-2xl">Play, Set or Hold?</h1></div>
        <div className="flex flex-wrap gap-2 text-xs"><span className="chip">seed {seed}</span>
          <button className={goingFirst ? 'chip-luna' : 'chip'} onClick={() => { setGoingFirst(true); setChecked(false); setAnswers({}); }}>Going first</button>
          <button className={!goingFirst ? 'chip-luna' : 'chip'} onClick={() => { setGoingFirst(false); setChecked(false); setAnswers({}); setPhase('classify'); }}>Going second</button>
          <button className="btn-ghost !py-1" onClick={newHand}>New hand</button></div>
      </div>
      {phase === 'classify' && (
        <div className="panel p-4">
          <div className="font-display text-xl">{goingFirst ? 'Your turn 1: what do you play, Set, and keep in hand?' : 'Their turn 1, then your turn 2: what do you hold for their turn, and what waits for yours?'}</div>
          <div className="text-sm text-moon-300">Play = activate or Normal Summon · Set = Set face-down in a Spell & Trap Zone · Hold = keep in hand{goingFirst ? '' : ' (hand traps for their turn)'}</div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">{hand.map((u) => { const id = game.state.cards[u].cardId; const ok = answers[u] === truth[u]?.action; return (
            <div key={u} className="flex flex-col items-center gap-2"><CardTile cardId={id} size="lg" static />
              <div className="flex w-full gap-1">{(['play', 'set', 'hold'] as HandAction[]).map((a) => <button key={a} disabled={checked} onClick={() => setAnswers({ ...answers, [u]: a })} className={`min-h-[36px] flex-1 rounded-lg text-xs font-semibold ${answers[u] === a ? (checked ? (ok ? 'bg-emerald-500/25 text-emerald-100' : 'bg-rose-500/25 text-rose-100') : 'bg-luna-500/30 text-luna-100') : 'bg-white/[0.06] text-moon-300'}`}>{ACTION_LABEL[a]}</button>)}</div>
              {checked && <div className={`text-[11px] leading-snug ${ok ? 'text-emerald-200' : 'text-rose-200'}`}>{ok ? '✓' : `→ ${ACTION_LABEL[truth[u].action]}`} {truth[u].why}</div>}
            </div>); })}</div>
          <div className="mt-3 flex flex-wrap items-center gap-2">{!checked ? <button className="btn-primary" disabled={hand.some((u) => !answers[u])} onClick={check}>Check</button> : <>
            <span className="text-sm text-moon-200">{hand.filter((u) => answers[u] === truth[u].action).length}/{hand.length} correct · hand: <b>{plan.verdict}</b></span>
            {goingFirst && <button className="btn-primary" onClick={() => setPhase('play')}>Play the hand →</button>}
          </>}</div>
          {checked && <div className="mt-3 rounded-xl bg-white/5 p-3 text-sm text-moon-100 hairline"><span className="eyebrow">Plan · </span>{plan.plan}</div>}
        </div>
      )}
      {phase !== 'classify' && (
        <>
          <div className="flex flex-wrap gap-2 text-xs">{phase === 'play' && <button className="btn-primary !py-1" onClick={() => { setPhase('review'); bump('combosAttempted'); if (game.state.players[0].field) bump('combosDone'); }}>Evaluate my board</button>}<button className="btn-ghost !py-1" onClick={() => { game.reset(build()); setPhase('play'); }}>Replay same hand</button><button className="btn-ghost !py-1" onClick={() => setPhase('classify')}>Back to classify</button></div>
          <GameTable state={game.state} onMove={(c) => game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} coach={coach} onUndo={game.undo} canUndo={game.canUndo} showAllMoves />
        </>
      )}
    </div>
  );
}
