import { useEffect, useMemo, useRef, useState } from 'react';
import { getCard } from '../../cards';
import type { Command, GameState, PlayerId } from '../../engine/types';
import { legalMoves, type LegalMove } from '../../engine/legal';
import { effectsOf } from '../../engine/effects/types';
import { Playmat, Hand } from './Playmat';
import { CardTile, statLine } from './CardTile';
import { PromptModal } from './PromptModal';
import { eventText, phaseName } from '../eventText';
import { useStore } from '../store';
import { currentAtk } from '../../engine/state';
import { useIsPhone } from '../useMedia';
import { playEvents, play as playCue } from '../sound';

export interface CoachMessage { category: 'LEGALITY' | 'RULE' | 'STRATEGY' | 'RESOURCE' | 'INTERACTION' | 'LETHAL' | 'FOLLOW-UP' | 'OBJECTIVE' | 'CHECKPOINT' | 'INFO'; title: string; body: string }
export interface Hint { uids?: string[]; moveLabel?: RegExp | string; pickLabel?: RegExp | string; text?: string }

export interface GameTableProps {
  state: GameState;
  onMove: (cmd: Command, move?: LegalMove) => void;
  onAnswer: (v: unknown) => void;
  onCancelPrompt: () => void;
  hint?: Hint | null;
  showAllMoves?: boolean;
  coach?: CoachMessage[];
  onUndo?: () => void;
  canUndo?: boolean;
  hideOppHand?: boolean;
  compact?: boolean;
  extraPanel?: React.ReactNode;
  title?: string;
}

const CAT_COLOR: Record<CoachMessage['category'], string> = { LEGALITY: 'text-rose-200 bg-rose-500/10 ring-rose-400/40', RULE: 'text-sky-200 bg-sky-500/10 ring-sky-400/40', STRATEGY: 'text-amber-200 bg-amber-500/10 ring-amber-400/40', RESOURCE: 'text-emerald-200 bg-emerald-500/10 ring-emerald-400/40', INTERACTION: 'text-fuchsia-200 bg-fuchsia-500/10 ring-fuchsia-400/40', LETHAL: 'text-red-200 bg-red-500/10 ring-red-400/40', 'FOLLOW-UP': 'text-teal-200 bg-teal-500/10 ring-teal-400/40', OBJECTIVE: 'text-luna-200 bg-luna-500/15 ring-luna-400/50', CHECKPOINT: 'text-luna-200 bg-luna-500/15 ring-luna-400/50', INFO: 'text-moon-200 bg-white/5 ring-white/10' };
const CAT_ICON: Record<CoachMessage['category'], string> = { LEGALITY: '⛔', RULE: '📖', STRATEGY: '♟', RESOURCE: '♻', INTERACTION: '⚡', LETHAL: '☠', 'FOLLOW-UP': '⏭', OBJECTIVE: '🎯', CHECKPOINT: '🚩', INFO: 'ℹ' };

export function CoachPanel(props: { messages: CoachMessage[] }) {
  if (!props.messages.length) return null;
  return (
    <div className="space-y-2">
      {props.messages.map((m, i) => (
        <div key={i} className={`rise rounded-2xl px-4 py-3 ring-1 ${CAT_COLOR[m.category]}`} style={{ ['--i' as string]: i }}>
          <div className="flex items-center gap-2 text-2xs font-bold uppercase tracking-[0.2em]"><span aria-hidden>{CAT_ICON[m.category]}</span>{m.category}</div>
          <div className="mt-1 font-display text-base text-moon-100">{m.title}</div>
          <div className="mt-1 whitespace-pre-line text-sm leading-relaxed text-moon-100/90">{m.body}</div>
        </div>
      ))}
    </div>
  );
}

export function GameTable(props: GameTableProps) {
  const { state: s } = props;
  const [selected, setSelected] = useState<string | null>(null);
  const [pile, setPile] = useState<{ player: PlayerId; pile: 'gy' | 'banished' | 'extra' | 'deck' } | null>(null);
  const [inspect, setInspect] = useState<string | null>(null);
  const [tab, setTab] = useState<'actions' | 'log' | 'chain'>('actions');
  const [sheet, setSheet] = useState(false);
  const phone = useIsPhone();
  const autoSingle = useStore((st) => st.settings.autoSingleChoice);
  const soundOn = useStore((st) => st.settings.sound);
  // sound cues for new events
  const seen = useRef(s.events.length);
  useEffect(() => { if (s.events.length > seen.current && soundOn) playEvents(s.events.slice(seen.current) as { t: string }[]); else if (s.lastError && soundOn) playCue('bad'); seen.current = s.events.length; }, [s.events.length, s.lastError, soundOn]);
  const moves = useMemo(() => legalMoves(s, 0), [s]);
  const hint = props.hint;
  const hintMove = useMemo(() => (hint?.moveLabel ? moves.find((m) => (typeof hint.moveLabel === 'string' ? m.label.includes(hint.moveLabel) : hint.moveLabel!.test(m.label))) : undefined), [moves, hint]);
  const hintUids = useMemo(() => { const u = new Set(hint?.uids ?? []); if (hintMove?.uid) u.add(hintMove.uid); return [...u]; }, [hint, hintMove]);
  const selMoves = selected ? moves.filter((m) => m.uid === selected) : [];
  const generalMoves = moves.filter((m) => !m.uid);
  const pending = s.pending;

  // auto-answer single-option prompts (settings)
  if (pending && autoSingle && pending.prompt.options.length === 1 && pending.prompt.max === 1 && !pending.error) {
    setTimeout(() => props.onAnswer(pending.prompt.options[0].value), 0);
  }

  const windowText = s.window ? (s.window.kind === 'trigger' ? 'Trigger window: activate your triggered effects in the order you want (CL1 first), then Done.' : s.window.kind === 'attack' ? 'Attack declared — response window.' : s.chain.length ? `Chain of ${s.chain.length}: ${s.window.player === 0 ? 'your response?' : 'opponent is responding…'}` : 'Response window') : null;

  const moveButton = (m: LegalMove, i: number) => {
    const isHint = hintMove && hintMove.label === m.label;
    const eff = m.effect;
    return (
      <div key={i} className={`flex items-stretch gap-1 rounded-xl transition-[background-color,box-shadow] ${isHint ? 'bg-gold-400/15 shadow-gold' : 'bg-white/[0.05] hover:bg-white/[0.09] hairline'}`}>
        <button className="min-h-[44px] flex-1 px-3 py-2 text-left text-sm font-medium leading-snug text-moon-100 active:scale-[0.98]" onClick={() => { props.onMove(m.cmd, m); setSelected(null); }}>{isHint && <span className="mr-1 text-gold-300">★</span>}{m.label}</button>
        {eff?.rule && <button className="my-1 mr-1 min-w-[36px] rounded-lg bg-white/5 text-xs font-bold text-luna-200 hover:bg-white/10" title="Explain the rule" onClick={() => setInspect(m.uid ?? null)}>?</button>}
      </div>
    );
  };

  const oppLp = s.players[1].lp, myLp = s.players[0].lp;
  const select = (u: string) => { const next = u === selected ? null : u; setSelected(next); setTab('actions'); if (phone && next) setSheet(true); if (soundOn) playCue('select'); };
  const primary = (selected ? selMoves : moves.filter((m) => m.kind === 'pass' || m.kind === 'phase' || m.kind === 'pendulum' || m.kind === 'activate')).slice(0, 4);
  if (phone) {
    return (
      <div className="pb-28">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto"><span className="chip !min-h-[26px] !px-2 text-2xs">T{s.turn} · {s.turnPlayer === 0 ? 'You' : 'Opp'}</span><span className="chip-luna !min-h-[26px] !px-2 text-2xs">{phaseName(s.phase)}</span>{s.result && <span className="chip-gold !min-h-[26px] !px-2 text-2xs">{s.result.winner === 0 ? 'You win' : 'You lose'}</span>}</div>
          <div className="flex gap-1.5"><LpBadge label="OPP" lp={oppLp} tone="rose" small /><LpBadge label="YOU" lp={myLp} tone="luna" small /></div>
        </div>
        {hint?.text ? <div className="pop mb-2 rounded-xl bg-gold-400/10 px-3 py-2 text-sm text-moon-100 ring-1 ring-gold-400/50"><span className="font-display text-2xs uppercase tracking-[0.2em] text-gold-300">Hint · </span>{hint.text}</div>
          : props.coach && props.coach.length > 0 ? <button className="mb-2 w-full rounded-xl bg-white/[0.05] px-3 py-2 text-left text-sm hairline" onClick={() => { setTab('actions'); setSheet(true); }}><span className="eyebrow">{props.coach[0].category} · </span><span className="text-moon-100">{props.coach[0].title}</span><span className="ml-1 text-moon-400">— tap for details</span></button> : null}
        <div className="text-center text-2xs text-moon-400">Opponent's hand: {s.players[1].hand.length}</div>
        <Playmat state={s} selected={selected} hintUids={hintUids} onSelect={select} onOpenPile={(player, p) => setPile({ player, pile: p })} compact />
        <Hand state={s} player={0} selected={selected} hintUids={hintUids} onSelect={select} size="md" />
        {windowText && <div className="pop mt-1 rounded-xl bg-luna-500/15 px-3 py-2 text-sm text-luna-100 ring-1 ring-luna-400/40">{windowText}</div>}
        {s.lastError && <div className="pop mt-1 rounded-xl bg-rose-500/15 px-3 py-2 text-sm text-rose-100 ring-1 ring-rose-400/40">⛔ {s.lastError}</div>}
        {/* sticky action bar */}
        <div className="fixed inset-x-0 bottom-[3.75rem] z-30 px-2">
          <div className="panel-strong flex items-center gap-1.5 p-1.5">
            <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto scrollbar-thin">
              {primary.length === 0 && <span className="px-2 text-xs text-moon-400">Tap a card to see its actions</span>}
              {primary.map((m, i) => { const isHint = hintMove && hintMove.label === m.label; return <button key={i} onClick={() => { props.onMove(m.cmd, m); setSelected(null); }} className={`shrink-0 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold active:scale-[0.96] ${isHint ? 'bg-gold-400/20 text-gold-100 shadow-gold' : m.kind === 'pass' || m.kind === 'phase' ? 'bg-white/[0.08] text-moon-100 hairline' : 'bg-luna-500/25 text-luna-100'}`}>{isHint ? '★ ' : ''}{m.label.length > 34 ? m.label.slice(0, 32) + '…' : m.label}</button>; })}
            </div>
            <button className="btn-ghost !min-h-[40px] !px-3" onClick={() => setSheet(true)}>☰</button>
          </div>
        </div>
        {sheet && (
          <div className="fixed inset-0 z-40 flex items-end bg-black/60" onClick={() => setSheet(false)}>
            <div className="panel-strong pop max-h-[75vh] w-full overflow-y-auto rounded-b-none p-3 pb-6" onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/20" />
              {selected && s.cards[selected] && <SelectedCard s={s} uid={selected} onInspect={() => setInspect(selected)} />}
              <div className="my-2 flex gap-1">{(['actions', 'chain', 'log'] as const).map((t) => <button key={t} className={`min-h-[36px] flex-1 rounded-xl px-2 text-xs font-semibold uppercase tracking-[0.14em] ${tab === t ? 'bg-luna-500/25 text-luna-100' : 'text-moon-400'}`} onClick={() => setTab(t)}>{t}{t === 'chain' && s.chain.length ? ` (${s.chain.length})` : ''}</button>)}</div>
              {tab === 'actions' && <div className="space-y-1.5">{props.coach && <CoachPanel messages={props.coach} />}{(selected ? selMoves : moves).map((m, i) => <div key={i}>{moveButton(m, i)}</div>)}{selected && selMoves.length === 0 && <div className="px-1 text-sm text-moon-300">No legal action with this card right now.</div>}{props.onUndo && <button className="btn-ghost w-full" disabled={!props.canUndo} onClick={props.onUndo}>↶ Undo</button>}</div>}
              {tab === 'chain' && <ChainView s={s} />}
              {tab === 'log' && <LogView s={s} />}
              <button className="btn-primary mt-3 w-full" onClick={() => setSheet(false)}>Back to the board</button>
            </div>
          </div>
        )}
        {pending && <PromptModal prompt={pending.prompt} state={s} error={pending.error} onAnswer={props.onAnswer} onCancel={props.onCancelPrompt} />}
        {pile && <PileModal s={s} player={pile.player} pile={pile.pile} onClose={() => setPile(null)} onInspect={(u) => setInspect(u)} />}
        {inspect && s.cards[inspect] && <InspectModal s={s} uid={inspect} onClose={() => setInspect(null)} />}
      </div>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="chip">Turn {s.turn} · {s.turnPlayer === 0 ? 'You' : 'Opponent'}</span>
            <span className="chip-luna">{phaseName(s.phase)}</span>
            {s.result && <span className="chip-gold">Duel over: {s.result.winner === 0 ? 'You win' : 'You lose'} · {s.result.reason}</span>}
          </div>
          <div className="flex items-center gap-2">
            <LpBadge label="OPP" lp={oppLp} tone="rose" />
            <LpBadge label="YOU" lp={myLp} tone="luna" />
          </div>
        </div>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-moon-400"><span>Opponent's hand: {s.players[1].hand.length}{s.players[1].hand.length > 0 && props.hideOppHand === false ? '' : ''}</span><span>Summons this turn: you {s.players[0].summonsThisTurn}</span></div>
        {props.hideOppHand === false && <Hand state={s} player={1} hidden={false} size="sm" />}
        <Playmat state={s} selected={selected} hintUids={hintUids} onSelect={select} onOpenPile={(player, p) => setPile({ player, pile: p })} compact={props.compact} />
        <Hand state={s} player={0} selected={selected} hintUids={hintUids} onSelect={select} size={props.compact ? 'sm' : 'md'} />
        {windowText && <div className="pop mt-2 rounded-xl bg-luna-500/15 px-4 py-2 text-sm text-luna-100 ring-1 ring-luna-400/40">{windowText}</div>}
        {s.lastError && <div className="pop mt-2 rounded-xl bg-rose-500/15 px-4 py-2 text-sm text-rose-100 ring-1 ring-rose-400/40">⛔ {s.lastError}</div>}
      </div>
      <aside className="min-w-0 space-y-3">
        {props.title && <div className="eyebrow">{props.title}</div>}
        {hint?.text && <div className="pop rounded-2xl bg-gold-400/10 px-4 py-3 text-sm leading-relaxed text-gold-200 ring-1 ring-gold-400/50"><span className="font-display text-xs uppercase tracking-[0.2em] text-gold-300">Hint</span><div className="mt-1 text-moon-100">{hint.text}</div></div>}
        {props.coach && <CoachPanel messages={props.coach} />}
        {props.extraPanel}
        <div className="panel overflow-hidden">
          <div className="flex gap-1 p-1.5">
            {(['actions', 'chain', 'log'] as const).map((t) => <button key={t} className={`min-h-[36px] flex-1 rounded-xl px-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${tab === t ? 'bg-luna-500/25 text-luna-100' : 'text-moon-400 hover:bg-white/5'}`} onClick={() => setTab(t)}>{t}{t === 'chain' && s.chain.length ? ` (${s.chain.length})` : ''}</button>)}
          </div>
          <div className="scrollbar-thin max-h-[46vh] overflow-y-auto p-2">
            {tab === 'actions' && (
              <div className="space-y-1.5">
                {selected && s.cards[selected] && <SelectedCard s={s} uid={selected} onInspect={() => setInspect(selected)} />}
                {selected && selMoves.length === 0 && <div className="px-1 text-sm text-moon-300">No legal action with this card right now.</div>}
                {selMoves.map(moveButton)}
                {(props.showAllMoves || !selected) && (
                  <>
                    {!selected && moves.filter((m) => m.uid).length > 0 && <div className="label px-1 pt-1">{props.showAllMoves ? 'All legal actions' : 'Select a card, or:'}</div>}
                    {(props.showAllMoves ? moves.filter((m) => m.uid) : []).map(moveButton)}
                  </>
                )}
                {generalMoves.map(moveButton)}
                {props.onUndo && <button className="btn-ghost w-full" disabled={!props.canUndo} onClick={props.onUndo}>↶ Undo</button>}
              </div>
            )}
            {tab === 'chain' && <ChainView s={s} />}
            {tab === 'log' && <LogView s={s} />}
          </div>
        </div>
      </aside>
      {pending && <PromptModal prompt={pending.prompt} state={s} error={pending.error} onAnswer={props.onAnswer} onCancel={props.onCancelPrompt} />}
      {pile && <PileModal s={s} player={pile.player} pile={pile.pile} onClose={() => setPile(null)} onInspect={(u) => setInspect(u)} />}
      {inspect && s.cards[inspect] && <InspectModal s={s} uid={inspect} onClose={() => setInspect(null)} />}
    </div>
  );
}

function SelectedCard(props: { s: GameState; uid: string; onInspect: () => void }) {
  const c = props.s.cards[props.uid]; const d = getCard(c.cardId);
  return (
    <div className="flex items-start gap-3 rounded-xl bg-white/5 p-2 hairline">
      <CardTile inst={c} size="md" faceDown={false} static />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-display text-base text-moon-100">{d.name}</div>
        <div className="text-moon-300">{statLine(d)}{d.cardType === 'monster' && (c.loc.zone === 'mmz' || c.loc.zone === 'emz') ? ` · now ${currentAtk(props.s, c.uid)} ATK` : ''}</div>
        {c.treatedAsName && <div className="text-luna-200">Treated as "{c.treatedAsName}" for Fusion</div>}
        <button className="btn-ghost mt-2 !min-h-[34px] !px-3 !py-1 text-xs" onClick={props.onInspect}>Read card</button>
      </div>
    </div>
  );
}
export function ChainView(props: { s: GameState }) {
  const { s } = props;
  if (!s.chain.length) return <div className="px-1 text-sm text-moon-300">No Chain. Chain Links resolve backwards: the LAST link resolves first.</div>;
  return (
    <div className="space-y-1.5">
      {[...s.chain].reverse().map((l, i) => (
        <div key={l.id} className={`rounded-xl px-3 py-2 text-sm ring-1 ${l.negated ? 'bg-rose-500/10 ring-rose-400/40 line-through' : 'bg-white/5 ring-white/10'}`}>
          <span className="font-display text-luna-200">CL{s.chain.length - i}</span> <span className="text-moon-400">({l.controller === 0 ? 'you' : 'opp'})</span> {l.label}{l.negated && <span className="ml-1 no-underline text-rose-200"> — negated by {l.negatedBy}</span>}
        </div>
      ))}
      <div className="px-1 text-xs text-moon-400">Resolves top → bottom.</div>
    </div>
  );
}
export function LogView(props: { s: GameState; limit?: number }) {
  const lines = props.s.events.map((e) => eventText(props.s, e)).filter((x): x is string => !!x).slice(-(props.limit ?? 60));
  return <div className="space-y-1 text-sm leading-snug">{lines.map((l, i) => <div key={i} className={l.startsWith('✖') ? 'text-rose-200' : l.startsWith('—') ? 'font-semibold text-luna-200' : 'text-moon-200'}>{l}</div>)}</div>;
}
function PileModal(props: { s: GameState; player: PlayerId; pile: 'gy' | 'banished' | 'extra' | 'deck'; onClose: () => void; onInspect: (u: string) => void }) {
  const list = props.s.players[props.player][props.pile];
  const faceUp = props.pile === 'gy' || props.pile === 'banished';
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3" onClick={props.onClose}>
      <div className="panel-strong max-h-[85vh] w-full max-w-3xl overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-xl">{props.player === 0 ? 'Your' : "Opponent's"} {props.pile === 'gy' ? 'Graveyard' : props.pile === 'extra' ? 'Extra Deck' : props.pile === 'banished' ? 'Banished cards' : 'Deck'} <span className="text-moon-400">({list.length})</span></h3><button className="btn-ghost" onClick={props.onClose}>Close</button></div>
        {props.pile === 'deck' && props.player === 0 && <div className="mb-3 text-sm text-moon-300">Your Deck is face-down; shown here only as a training aid (sorted, no order information).</div>}
        <div className="flex flex-wrap gap-3">
          {(props.pile === 'deck' ? [...list].sort((a, b) => getCard(props.s.cards[a].cardId).name.localeCompare(getCard(props.s.cards[b].cardId).name)) : [...list].reverse()).map((u) => {
            const c = props.s.cards[u];
            const show = faceUp || (props.pile === 'extra' && (props.player === 0 || c.faceUp)) || (props.pile === 'deck' && props.player === 0);
            return <CardTile key={u} inst={{ ...c, position: null }} faceDown={!show} size="md" onClick={() => show && props.onInspect(u)} badge={props.pile === 'extra' && c.faceUp ? 'FACE-UP' : undefined} />;
          })}
        </div>
      </div>
    </div>
  );
}
export function InspectModal(props: { s?: GameState; uid?: string; cardId?: string; onClose: () => void }) {
  const cardId = props.cardId ?? props.s!.cards[props.uid!].cardId;
  const d = getCard(cardId);
  const effs = effectsOf(cardId);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={props.onClose}>
      <div className="panel-strong max-h-[88vh] w-full max-w-3xl overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col items-start gap-5 sm:flex-row">
          <div className="pop mx-auto shrink-0 sm:mx-0"><CardTile cardId={cardId} size="xl" static /></div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-2xl">{d.name}</h3>
            <div className="mt-1 text-sm text-moon-300">{statLine(d)}{d.attribute ? ` · ${d.attribute} ${d.monsterType}` : ''}</div>
            {d.pendulumText && <div className="mt-3 rounded-xl bg-emerald-500/10 p-3 text-sm ring-1 ring-emerald-400/30"><div className="eyebrow !text-emerald-300">Pendulum Effect</div><div className="mt-1 text-moon-100">{d.pendulumText}</div></div>}
            <div className="mt-3 whitespace-pre-line rounded-xl bg-white/5 p-3 text-sm leading-relaxed text-moon-100 hairline">{d.officialText}</div>
            {effs.length > 0 && <div className="mt-4 space-y-2">{effs.map((e) => <div key={e.id} className="rounded-xl bg-white/[0.04] p-3 text-sm hairline"><div className="font-semibold text-luna-200">{e.label}</div><div className="text-xs text-moon-400">{e.kind === 'trigger' ? 'Trigger Effect' : e.kind === 'quick' ? 'Quick Effect' : e.kind === 'ignition' ? 'Ignition Effect' : e.kind === 'pendulum' ? 'Pendulum Effect' : e.kind}{e.opt === 'hard' ? ' · hard once per turn' : e.opt === 'soft' ? ' · soft once per turn' : ' · no once-per-turn'}</div>{e.rule && <div className="mt-1.5 leading-relaxed text-moon-200">{e.rule}</div>}</div>)}</div>}
            {effs.length === 0 && d.cardType === 'monster' && d.monsterKind !== 'normal' && <div className="mt-3 text-sm text-amber-200">Engine support: data-only (effects not simulated).</div>}
          </div>
        </div>
        <div className="mt-4 text-right"><button className="btn-primary" onClick={props.onClose}>Close</button></div>
      </div>
    </div>
  );
}

function LpBadge(props: { label: string; lp: number; tone: 'rose' | 'luna'; small?: boolean }) {
  const pct = Math.max(0, Math.min(100, (props.lp / 8000) * 100));
  const bar = props.tone === 'rose' ? 'from-rose-400 to-rose-600' : 'from-luna-300 to-luna-600';
  return (
    <div className={`flex flex-col gap-1 rounded-xl bg-white/5 hairline ${props.small ? 'min-w-[5.5rem] px-2 py-1' : 'min-w-[9rem] px-3 py-1.5'}`}>
      <div className="flex items-baseline justify-between gap-2"><span className={props.small ? 'text-2xs font-semibold uppercase tracking-wider text-moon-400' : 'label'}>{props.label}</span><span className={`font-display tabular-nums text-moon-100 ${props.small ? 'text-sm' : 'text-lg'}`}>{props.lp}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full bg-gradient-to-r ${bar} transition-[width] duration-500`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
