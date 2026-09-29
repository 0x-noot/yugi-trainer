import { useMemo, useState } from 'react';
import { FIRST_ACTION, MAT_TOUR } from '../../tutorials/onboarding';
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

/**
 * A tiny real board (FIRST_ACTION): Primite Lordly Lode in hand. Activate it and add Primite Drillbeam, then use its
 * second effect: declare Gil Garth and Special Summon it from the Deck. Exactly one line to follow.
 */
export function FirstActionWidget(props: { onDone: () => void }) {
  const game = useGame(() => scenario({ me: { hand: [...FIRST_ACTION.hand] }, seed: 5 }));
  const s = game.state;
  const searchName = getCard(FIRST_ACTION.search).name;
  const declareName = getCard(FIRST_ACTION.declare).name;
  const lodeName = getCard(FIRST_ACTION.hand[0]).name;
  const hasSearch = s.players[0].hand.some((u) => s.cards[u].cardId === FIRST_ACTION.search);
  const summoned = fieldMonsters(s, 0).some((m) => m.cardId === FIRST_ACTION.declare);
  const done = useMemo(() => hasSearch && summoned, [hasSearch, summoned]);
  const moves = legalMoves(s, 0);
  const lodeMoves = moves.filter((m) => m.label.startsWith(`${lodeName}:`));
  const expected = s.pending || done ? undefined : !hasSearch ? lodeMoves.find((m) => /Activate/.test(m.label)) : lodeMoves.find((m) => /Declare/.test(m.label));
  const prompt = s.pending?.prompt;
  const hint: Hint | null = expected
    ? { moveLabel: expected.label, uids: expected.uid ? [expected.uid] : [], text: !hasSearch ? `Tap ${lodeName} in your hand, then its "Activate" action.` : `Now its second effect: tap ${lodeName} on the field, then "Declare a Normal Monster name".` }
    : prompt
      ? prompt.options.some((o) => o.label === searchName) ? { text: `Take ${searchName}: your removal for their turn.`, pickLabel: searchName }
        : prompt.options.some((o) => o.label === declareName) ? { text: `Declare ${declareName}: a Level 4 that becomes Xyz Material with your Normal Summon.`, pickLabel: declareName }
          : /zone/i.test(prompt.title ?? '') ? { text: 'Pick any Main Monster Zone.', pickLabel: /Main Monster Zone/ } : { text: 'Follow the highlighted choice.' }
      : null;
  const coach: CoachMessage[] = done
    ? [{ category: 'RULE', title: 'Perfect.', body: `${declareName} is on the field in Defense Position and ${searchName} is in your hand. With a Normal Summon (Gemini Elf) you could now make Number 41: Bagooska. Note the restriction: for the rest of this turn you cannot activate effects of Special Summoned monsters on the field.` }]
    : [{ category: 'OBJECTIVE', title: `Activate ${lodeName}, then Summon ${declareName}`, body: 'Follow the glow. Nothing can go wrong here: every action is legal and the opponent has no cards.' }];
  if (done && !(game as unknown as { _d?: boolean })._d) { (game as unknown as { _d?: boolean })._d = true; setTimeout(props.onDone, 0); }
  return (
    <div className="panel p-2 sm:p-3">
      <GameTable state={s} onMove={(c) => game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} hint={hint} coach={coach} showAllMoves compact onUndo={game.undo} canUndo={game.canUndo} />
      {done && <div className="pop mt-3 flex items-center justify-center gap-2 text-center text-sm text-emerald-200">✓ First action complete: {declareName} is on your field and {searchName} is in your hand.</div>}
    </div>
  );
}
