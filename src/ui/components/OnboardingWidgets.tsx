import { useEffect, useMemo, useRef, useState } from 'react';
import { MAT_TOUR } from '../../tutorials/onboarding';
import { scenario } from '../../engine/scenario';
import { useGame } from '../useGame';
import { GameTable, type CoachMessage, type Hint } from './GameTable';
import { legalMoves } from '../../engine/legal';
import { fieldMonsters } from '../../engine/state';
import { getCard } from '../../cards';

/** Interactive tour of the playmat: an abstract mat with tappable regions. */
export function MatTourWidget(props: { onDone: () => void }) {
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [cur, setCur] = useState<string>('hand');
  const info = MAT_TOUR.find((m) => m.key === cur)!;
  const mark = (k: string) => { setCur(k); const n = new Set(seen); n.add(k); setSeen(n); if (n.size >= MAT_TOUR.length) props.onDone(); };
  const Z = (p: { k: string; label: string; cls?: string; span?: number }) => <button onClick={() => mark(p.k)} aria-pressed={cur === p.k} className={`zone !aspect-auto min-h-[46px] px-1 !text-[0.625rem] !leading-tight transition-[box-shadow,background-color] duration-150 ${cur === p.k ? 'zone-pointed !text-sky-100' : seen.has(p.k) ? '!bg-emerald-500/10 !text-emerald-200' : 'hover:!bg-white/[0.06]'} ${p.cls ?? ''}`} style={p.span ? { gridColumn: `span ${p.span}` } : undefined}>{p.label}</button>;
  return (
    <div className="panel p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2"><span className="eyebrow">Playmat tour</span><span className="text-xs tabular-nums text-ink-400">{seen.size}/{MAT_TOUR.length} zones</span></div>
      <div className="mat mt-3 grid grid-cols-7 gap-1.5 rounded-2xl p-2 text-center">
        <Z k="opp" label="Opp Deck" /><Z k="opp" label="Opp Spells & Traps" span={5} /><Z k="opp" label="Opp Extra" />
        <Z k="opp" label="Opp GY" /><Z k="opp" label="Opp Monsters" span={5} /><Z k="opp" label="Opp Field" />
        <Z k="banished" label="Opp Banish" /><div /><Z k="emz" label="EMZ" cls="zone-emz" /><div /><Z k="emz" label="EMZ" cls="zone-emz" /><div /><Z k="banished" label="Banished" />
        <Z k="deck" label="Field" cls="zone-field" /><Z k="mmz" label="Your Monsters ×5" span={5} /><Z k="gy" label="GY" />
        <Z k="extra" label="Extra Deck" /><Z k="pend" label="S/T · Pend" cls="zone-pend" /><Z k="stz" label="Spells & Traps ×3" span={3} /><Z k="pend" label="S/T · Pend" cls="zone-pend" /><Z k="deck" label="Deck" />
        <Z k="hand" label="Your hand (5 cards)" span={7} />
      </div>
      <div className="pop mt-3 rounded-2xl bg-sky-500/10 p-4 shadow-[inset_3px_0_0_rgb(var(--sky-400)),0_0_0_1px_rgb(var(--sky-400)/0.25)]" key={cur}><div className="font-display text-lg text-ink-100">{info.title}</div><div className="mt-1 text-base leading-relaxed text-ink-200">{info.text}</div></div>
      <div className="mt-2 text-sm text-ink-400">{seen.size >= MAT_TOUR.length ? '✓ You have seen every zone.' : 'Tap the zones you have not visited yet.'}</div>
    </div>
  );
}

/** A tiny real board: The Man with the Mark in hand, exactly one line to follow. */
export function FirstActionWidget(props: { onDone: () => void; onStep?: (step: number) => void }) {
  const game = useGame(() => scenario({ me: { hand: ['the-man-with-the-mark'] }, seed: 5 }));
  const reported = useRef(false);
  const s = game.state;
  const done = useMemo(() => fieldMonsters(s, 0).some((m) => m.cardId === 'the-man-with-the-mark') && s.players[0].hand.some((u) => s.cards[u].cardId === 'treasures-of-the-kings'), [s]);
  const moves = legalMoves(s, 0);
  const step = !fieldMonsters(s, 0).length ? 0 : s.window?.kind === 'trigger' ? 1 : s.pending ? 2 : done ? 3 : 1;
  useEffect(() => { props.onStep?.(step); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (done && !reported.current) { reported.current = true; props.onDone(); } }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const expected = step === 0 ? moves.find((m) => m.label.startsWith('Normal Summon')) : step === 1 ? moves.find((m) => m.label.startsWith('The Man with the Mark:')) : undefined;
  const hint: Hint | null = expected ? { moveLabel: expected.label, uids: expected.uid ? [expected.uid] : [], text: step === 0 ? 'Tap The Man with the Mark in your hand, then "Normal Summon The Man with the Mark".' : 'Its effect triggered. Tap its action.' } : s.pending ? (s.pending.prompt.options.some((o) => o.label === 'Treasures of the Kings') ? { text: 'Pick Treasures of the Kings.', pickLabel: 'Treasures of the Kings' } : { text: 'Add it to your hand.', pickLabel: /hand/i }) : null;
  const coach: CoachMessage[] = done ? [{ category: 'RULE', title: 'Perfect.', body: 'The Man with the Mark is on the field and Treasures of the Kings is in your hand. Next turn you would activate it: it Sets an Apophis Trap from your Deck and becomes "Temple of the Kings".' }] : [{ category: 'OBJECTIVE', title: 'Summon The Man with the Mark and use its effect', body: 'Follow the glow. Nothing can go wrong here: every action is legal and the opponent has no cards.' }];
  return (
    <div className="panel p-2 sm:p-3">
      <GameTable state={s} onMove={(c) => game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} hint={hint} coach={coach} showAllMoves compact onUndo={game.undo} canUndo={game.canUndo} />
      {done && <div className="pop mt-3 flex items-center justify-center gap-2 text-center text-sm text-emerald-200">✓ First action complete — {getCard('the-man-with-the-mark').name} is on your field.</div>}
    </div>
  );
}
