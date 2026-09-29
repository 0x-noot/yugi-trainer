import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { expandDeck } from '../../cards/decks';
import { createGame } from '../../engine/state';
import type { GameState } from '../../engine/types';
import { useGame } from '../useGame';
import { GameTable, type CoachMessage } from '../components/GameTable';
import { CardTile } from '../components/CardTile';
import { getCard } from '../../cards';
import { seedFromString } from '../../engine/rng';
import { navigate } from '../router';
import { Icon } from '../components/Icon';
import { PageHeader, Segmented } from '../components/ui';
import { fieldMonsters } from '../../engine/state';
import { classifyHand, type HandAction } from '../../tutorials/handClassifier';

const ACTION_LABEL: Record<HandAction, string> = { play: 'Play', set: 'Set', hold: 'Hold' };
const BAGOOSKA = 'number-41-bagooska-the-terribly-tired-tapir';
/** Your end board after playing the hand: a monster on the field and 2+ Set cards counts as solid. */
function boardOf(s: GameState) {
  const mons = fieldMonsters(s, 0);
  const setCount = s.players[0].stz.filter((u) => u && !s.cards[u].faceUp).length;
  return { monsters: mons.map((m) => getCard(m.cardId).name), setCount, bagooska: mons.some((m) => m.cardId === BAGOOSKA), solid: mons.length > 0 && setCount >= 2 };
}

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
    const b = boardOf(game.state);
    coach.push({ category: b.solid ? 'FOLLOW-UP' : 'STRATEGY', title: `Board: ${b.monsters.length ? b.monsters.join(', ') : 'no monster'}, ${b.setCount} Set card(s)`, body: b.bagooska && b.setCount >= 2 ? 'The core board: Bagooska in Defense Position shuts off their monster effects that were in Defense, with Traps Set behind it.' : b.solid ? 'A solid board: a monster to hold the field and Traps Set for their turn.' : `Reference plan: ${plan.plan}` });
  }
  const correctN = hand.filter((u) => answers[u] === truth[u]?.action).length;
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Opening Hand Lab" title="Play, Set or Hold?" art="primite-lordly-lode" compact
        subtitle="Five random cards from your deck. Decide what each card does this turn, check it against the plan, then play the hand out on the real table.">
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Segmented label="Turn order" value={goingFirst ? 'first' : 'second'} onChange={(v) => { setGoingFirst(v === 'first'); setChecked(false); setAnswers({}); if (v === 'second') setPhase('classify'); }} options={[{ value: 'first', label: 'Going first' }, { value: 'second', label: 'Going second' }]} />
          <button className="btn-ghost btn-sm" onClick={newHand}><Icon name="refresh" size={15} />New hand</button>
          <span className="chip chip-sm tabular-nums" title="Share this seed to replay the same hand">seed {seed}</span>
        </div>
      </PageHeader>
      {phase === 'classify' && (
        <section className="panel p-5 sm:p-6">
          <h2 className="font-display text-xl leading-snug text-ink-100">{goingFirst ? 'Your turn 1: what do you play, Set, and keep in hand?' : 'Their turn 1, then your turn 2: what do you hold for their turn, and what waits for yours?'}</h2>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-400"><span><b className="text-ink-200">Play</b> = activate or Normal Summon</span><span><b className="text-ink-200">Set</b> = face-down in a Spell & Trap Zone</span><span><b className="text-ink-200">Hold</b> = keep in hand{goingFirst ? '' : ' (hand traps for their turn)'}</span></div>
          <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">{hand.map((u, i) => { const id = game.state.cards[u].cardId; const ok = answers[u] === truth[u]?.action; return (
            <div key={u} className="rise flex flex-col items-center gap-2" style={{ ['--i' as string]: i }}>
              <CardTile cardId={id} size="lg" className="!w-full max-w-[9rem]" static />
              <div className="grid w-full max-w-[9rem] grid-cols-3 gap-1 rounded-xl bg-white/[0.04] p-1 shadow-[0_0_0_1px_var(--hairline)]" role="radiogroup" aria-label={`${getCard(id).name}: play, Set or hold`}>{(['play', 'set', 'hold'] as HandAction[]).map((a) => { const on = answers[u] === a; return <button key={a} role="radio" aria-checked={on} disabled={checked} onClick={() => setAnswers((prev) => ({ ...prev, [u]: a }))} className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors duration-150 ${on ? (checked ? (ok ? 'bg-emerald-500 text-on-accent' : 'bg-rose-500 text-on-accent') : 'bg-arcane-500 text-on-accent') : 'text-ink-300 hover:bg-white/[0.07]'}`}>{ACTION_LABEL[a]}</button>; })}</div>
              {checked && <div className={`pop w-full max-w-[9rem] text-xs leading-snug ${ok ? 'text-emerald-200' : 'text-rose-200'}`}><b>{ok ? '✓ ' : `→ ${ACTION_LABEL[truth[u].action]}. `}</b>{truth[u].why}</div>}
            </div>); })}</div>
          <div className="mt-6 flex flex-wrap items-center gap-3">{!checked ? <><button className="btn-primary" disabled={hand.some((u) => !answers[u])} onClick={check}>Check</button><span className="text-sm tabular-nums text-ink-400">{Object.keys(answers).filter((k) => hand.includes(k)).length}/{hand.length} decided</span></> : <>
            <span className={`font-num text-lg ${correctN === hand.length ? 'text-emerald-300' : 'text-ink-100'}`}>{correctN}/{hand.length}</span><span className="text-sm text-ink-300">correct · hand: <b className="text-ink-100">{plan.verdict}</b></span>
            {goingFirst && <button className="btn-ore" onClick={() => setPhase('play')}>Play the hand<Icon name="arrow-right" size={16} /></button>}
          </>}</div>
          {checked && <div className="pop mt-4 rounded-2xl bg-white/[0.04] p-4 text-base leading-relaxed text-ink-100 shadow-[0_0_0_1px_var(--hairline)]"><div className="eyebrow mb-1">The plan</div>{plan.plan}</div>}
        </section>
      )}
      {phase !== 'classify' && (
        <>
          <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Hand controls">{phase === 'play' && <button className="btn-primary btn-sm" onClick={() => { setPhase('review'); bump('combosAttempted'); if (boardOf(game.state).solid) bump('combosDone'); }}><Icon name="flag" size={15} />Evaluate my board</button>}<button className="btn-ghost btn-sm" onClick={() => { game.reset(build()); setPhase('play'); }}><Icon name="refresh" size={15} />Replay same hand</button><button className="btn-quiet btn-sm" onClick={() => setPhase('classify')}><Icon name="arrow-left" size={15} />Back to classify</button></div>
          <GameTable state={game.state} onMove={(c) => game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} coach={coach} onUndo={game.undo} canUndo={game.canUndo} showAllMoves />
        </>
      )}
    </div>
  );
}
