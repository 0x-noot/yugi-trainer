import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getCard } from '../../cards';
import type { Command, GameState, PlayerId } from '../../engine/types';
import { legalMoves, type LegalMove } from '../../engine/legal';
import { effectsOf } from '../../engine/effects/types';
import { cardSupport } from '../../engine/effects/registry';
import { Playmat, Hand, matWidth, type PileKind } from './Playmat';
import { CardTile, statLine, typeLine } from './CardTile';
import { PromptModal } from './PromptModal';
import { eventText, eventLines, phaseName } from '../eventText';
import { useStore } from '../store';
import { currentAtk, currentDef, currentName, faceUpExtraCount } from '../../engine/state';
import { useIsPhone } from '../useMedia';
import { playEvents, play as playCue } from '../sound';
import { Icon, type IconName } from './Icon';
import { Dialog, EmptyState } from './ui';
import { useBoardFx, type FxFrame } from './duel/fx';
import { LifePoints } from './duel/LifePoints';
import { PhaseBar } from './duel/PhaseBar';
import { ChainStack } from './duel/ChainStack';
import { ResponseDock, DrawbackConfirm, moveEffectText } from './duel/ResponseDock';
import { describeWindow, handTrapDrawback, restrictionsOf, type Drawback } from './duel/info';
import { isMultiPrompt } from '../../engine/ai';

export { eventText };

export interface CoachMessage { category: 'LEGALITY' | 'RULE' | 'STRATEGY' | 'RESOURCE' | 'INTERACTION' | 'LETHAL' | 'FOLLOW-UP' | 'OBJECTIVE' | 'CHECKPOINT' | 'INFO'; title: string; body: string }
export interface Hint { uids?: string[]; moveLabel?: RegExp | string; /** Recommended answer(s) for the pending prompt (highlighted in the prompt dialog). */ pickLabel?: RegExp | string | (RegExp | string)[]; text?: string }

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
  /** false = show the opponent's hand face-up (training). Default: only its size. */
  hideOppHand?: boolean;
  compact?: boolean;
  extraPanel?: React.ReactNode;
  title?: string;
  /** Show the "Auto-pass open windows" switch in quick windows (free play: Sandbox, Duel). */
  autoPass?: { value: boolean; onChange: (v: boolean) => void };
  /** Names shown on the player strips. */
  opponentName?: string;
  playerName?: string;
}

const CAT: Record<CoachMessage['category'], { icon: IconName; cls: string }> = {
  LEGALITY: { icon: 'ban', cls: 'text-rose-200 bg-rose-500/10 [--bar:var(--rose-400)]' },
  RULE: { icon: 'book', cls: 'text-sky-200 bg-sky-500/10 [--bar:var(--sky-400)]' },
  STRATEGY: { icon: 'compass', cls: 'text-amber-200 bg-amber-500/10 [--bar:var(--amber-400)]' },
  RESOURCE: { icon: 'recycle', cls: 'text-emerald-200 bg-emerald-500/10 [--bar:var(--emerald-400)]' },
  INTERACTION: { icon: 'zap', cls: 'text-fuchsia-200 bg-fuchsia-500/10 [--bar:var(--fuchsia-400)]' },
  LETHAL: { icon: 'swords', cls: 'text-red-200 bg-red-500/10 [--bar:var(--red-400)]' },
  'FOLLOW-UP': { icon: 'arrow-right', cls: 'text-teal-200 bg-teal-500/10 [--bar:var(--teal-400)]' },
  OBJECTIVE: { icon: 'target', cls: 'text-arcane-200 bg-arcane-500/10 [--bar:var(--arcane-400)]' },
  CHECKPOINT: { icon: 'flag', cls: 'text-arcane-200 bg-arcane-500/10 [--bar:var(--arcane-400)]' },
  INFO: { icon: 'info', cls: 'text-ink-200 bg-white/[0.04] [--bar:var(--ink-400)]' },
};

/** Coach messages: objective, rule, strategy… each with its category color and icon. */
export function CoachPanel(props: { messages: CoachMessage[] }) {
  if (!props.messages.length) return null;
  return (
    <div className="space-y-2">
      {props.messages.map((m, i) => (
        <div key={`${m.category}:${m.title}`} className={`rise rounded-2xl px-4 py-3 shadow-[inset_3px_0_0_rgb(var(--bar)),0_0_0_1px_var(--hairline)] ${CAT[m.category].cls}`} style={{ ['--i' as string]: i }}>
          <div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em]"><Icon name={CAT[m.category].icon} size={14} />{m.category.replace('-', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</div>
          <div className="mt-1 font-display text-base leading-snug text-ink-100">{m.title}</div>
          {m.body && <div className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-200">{m.body}</div>}
        </div>
      ))}
    </div>
  );
}

const canSee = (s: GameState, uid: string) => { const c = s.cards[uid]; return !!c && (c.faceUp || c.controller === 0 || c.owner === 0); };

/** The duel table: player strips, mat, hand, response dock, Chain stack, actions, log. */
export function GameTable(props: GameTableProps) {
  const { state: s } = props;
  const [selected, setSelected] = useState<string | null>(null);
  const [pile, setPile] = useState<{ player: PlayerId; pile: PileKind } | null>(null);
  const [inspect, setInspect] = useState<{ uid?: string; cardId?: string } | null>(null);
  const [tab, setTab] = useState<'actions' | 'log'>('actions');
  const [sheet, setSheet] = useState<null | 'card' | 'respond' | 'more'>(null);
  const [confirm, setConfirm] = useState<{ move: LegalMove; drawback: Drawback } | null>(null);
  const phone = useIsPhone();
  const autoSingle = useStore((st) => st.settings.autoSingleChoice);
  const soundOn = useStore((st) => st.settings.sound);
  const ruleHints = useStore((st) => st.settings.showRuleHints);
  const fx = useBoardFx(s);

  // sound cues for new events, an attention cue when you get priority, a chime when your turn starts
  const seen = useRef(s.events.length);
  const hadWindow = useRef(false);
  useEffect(() => {
    if (!soundOn) { seen.current = s.events.length; return; }
    if (s.events.length > seen.current) playEvents(s.events.slice(seen.current) as { t: string }[]);
    else if (s.lastError) playCue('bad');
    if (fx.flip.size) setTimeout(() => playCue('flip'), 60);
    const mine = !!s.window && s.window.player === 0 && s.window.kind !== 'trigger';
    if (mine && !hadWindow.current && s.events.length > seen.current) setTimeout(() => playCue('respond'), 380);
    hadWindow.current = mine;
    if (s.result) setTimeout(() => playCue(s.result!.winner === 0 ? 'win' : 'lose'), 300);
    seen.current = s.events.length;
  }, [s.events.length, s.lastError, soundOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // a selected card that left (or changed) is deselected
  useEffect(() => { if (selected && (!s.cards[selected] || (s.cards[selected].loc.zone !== 'hand' && s.cards[selected].loc.zone !== 'mmz' && s.cards[selected].loc.zone !== 'emz' && s.cards[selected].loc.zone !== 'stz' && s.cards[selected].loc.zone !== 'field' && s.cards[selected].loc.zone !== 'pzone'))) setSelected(null); }, [s, selected]);

  const moves = useMemo(() => legalMoves(s, 0), [s]);
  const hint = props.hint;
  const hintMove = useMemo(() => (hint?.moveLabel ? moves.find((m) => (typeof hint.moveLabel === 'string' ? m.label.includes(hint.moveLabel) : hint.moveLabel!.test(m.label))) : undefined), [moves, hint]);
  const hintUids = useMemo(() => { const u = new Set(hint?.uids ?? []); if (hintMove?.uid) u.add(hintMove.uid); return [...u]; }, [hint, hintMove]);
  const windowMine = !!s.window && s.window.player === 0 && !s.pending;
  const actionable = useMemo(() => { const m = new Map<string, 'act' | 'respond'>(); for (const x of moves) if (x.uid && x.kind !== 'pass' && x.kind !== 'phase') m.set(x.uid, windowMine ? 'respond' : 'act'); return m; }, [moves, windowMine]);
  const selMoves = selected ? moves.filter((m) => m.uid === selected) : [];
  const generalMoves = moves.filter((m) => !m.uid);
  const pending = s.pending;

  // auto-answer single-option prompts (Settings)
  useEffect(() => {
    if (pending && autoSingle && pending.prompt.options.length === 1 && !isMultiPrompt(pending.prompt) && !pending.error) { const t = setTimeout(() => props.onAnswer(pending.prompt.options[0].value), 0); return () => clearTimeout(t); }
  }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps
  // phone: close the card sheet once its card has nothing to do
  useEffect(() => { if (sheet === 'respond' && !windowMine) setSheet(null); }, [windowMine, sheet]);

  const doMove = (m: LegalMove) => {
    const d = handTrapDrawback(s, m);
    if (d) { setConfirm({ move: m, drawback: d }); return; }
    props.onMove(m.cmd, m); setSelected(null); setSheet(null);
  };
  const select = (u: string) => {
    const next = u === selected ? null : u;
    setSelected(next); setTab('actions');
    if (phone && next) setSheet('card');
    if (soundOn) playCue('select');
  };
  const openInspect = (x: { uid?: string; cardId?: string }) => { if (x.uid && !canSee(s, x.uid)) return; setInspect(x); };

  const moveButton = (m: LegalMove, i: number, opts: { thumb?: boolean } = {}) => {
    const isHint = !!hintMove && hintMove.label === m.label;
    const eff = m.effect;
    const drawback = handTrapDrawback(s, m);
    const c = m.uid ? s.cards[m.uid] : null;
    return (
      <div key={`${m.label}:${i}`} className={`flex items-stretch gap-1 rounded-xl transition-[background-color,box-shadow] duration-150 ${isHint ? 'bg-ore-400/10 shadow-[0_0_0_1.5px_rgb(var(--ore-400))]' : 'bg-white/[0.05] shadow-[0_0_0_1px_var(--hairline)] hover:bg-white/[0.09]'}`}>
        {opts.thumb && c && <span className="flex shrink-0 items-center pl-1.5"><CardTile cardId={c.cardId} size="xs" static /></span>}
        <button type="button" className="min-h-[44px] min-w-0 flex-1 px-3 py-2 text-left text-sm font-medium leading-snug text-ink-100 active:scale-[0.99]" onClick={() => doMove(m)} aria-label={m.label}>
          {isHint && <Icon name="star" size={14} className="-mt-0.5 mr-1 inline text-ore-300" />}{m.label}
          {drawback && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-rose-500/15 px-1.5 py-px align-middle text-[0.625rem] font-bold uppercase tracking-wider text-rose-200"><Icon name="alert" size={11} />drawback</span>}
        </button>
        {eff?.rule && ruleHints && m.uid && <button type="button" className="my-1 mr-1 flex min-w-[40px] items-center justify-center rounded-lg text-arcane-300 hover:bg-white/[0.08]" title="Explain the rule" aria-label={`Explain: ${m.label}`} onClick={() => openInspect({ uid: m.uid })}><Icon name="info" size={17} /></button>}
      </div>
    );
  };
  const phaseMoves = generalMoves.filter((m) => m.kind === 'phase');
  const otherGeneral = generalMoves.filter((m) => m.kind !== 'phase' && !(windowMine && m.kind === 'pass'));
  const cardMoves = moves.filter((m) => m.uid);
  const oppLp = s.players[1].lp, myLp = s.players[0].lp;
  const info = describeWindow(s);

  const resultBanner = s.result && (
    <div className="pop pointer-events-none absolute inset-x-0 top-1/2 z-30 mx-auto w-fit -translate-y-1/2 rounded-2xl px-6 py-4 text-center shadow-overlay" style={{ background: s.result.winner === 0 ? 'linear-gradient(180deg, rgb(var(--ore-400) / 0.95), rgb(var(--ore-600) / 0.95))' : 'linear-gradient(180deg, rgb(var(--base-600) / 0.96), rgb(var(--base-800) / 0.96))' }} role="status">
      <div className={`font-display text-3xl ${s.result.winner === 0 ? 'text-[#1a1305]' : 'text-ink-100'}`}>{s.result.winner === 0 ? 'Victory' : s.result.winner === 1 ? 'Defeat' : 'Draw'}</div>
      <div className={`mt-0.5 text-sm ${s.result.winner === 0 ? 'text-[#3a2a08]' : 'text-ink-300'}`}>Duel over: {s.result.winner === 0 ? 'You win' : s.result.winner === 1 ? 'You lose' : 'Draw'} · {s.result.reason}</div>
    </div>
  );
  const banner = fx.banner && s.cards[fx.banner.uid] && (fx.banner.player === 1 || s.cards[fx.banner.uid].faceUp || s.cards[fx.banner.uid].controller === 0) && (
    <div key={fx.n} className="fx-banner pointer-events-none absolute left-1/2 top-[38%] z-30 flex max-w-[92%] items-center gap-3 rounded-2xl py-2 pl-2 pr-4 shadow-overlay" style={{ background: fx.banner.player === 1 ? 'linear-gradient(90deg, rgb(var(--rival-600) / 0.95), rgb(var(--base-800) / 0.95))' : 'linear-gradient(90deg, rgb(var(--arcane-600) / 0.95), rgb(var(--base-800) / 0.95))' }} aria-hidden>
      <CardTile cardId={fx.banner.cardId} size="xs" static />
      <div className="min-w-0 text-[#f2ede3]"><div className="text-[0.625rem] font-bold uppercase tracking-[0.16em] opacity-80">{fx.banner.player === 1 ? 'Opponent activates' : 'You activate'} · CL{fx.banner.chainNo}</div><div className="truncate font-display text-base leading-tight">{getCard(fx.banner.cardId).name}</div></div>
    </div>
  );
  const matBlock = (
    <div className="relative">
      <Playmat state={s} selected={selected} hintUids={hintUids} onSelect={select} onOpenPile={(player, p) => setPile({ player, pile: p })} compact={props.compact} actionable={actionable} fx={fx} />
      {banner}
      {resultBanner}
    </div>
  );
  const errorLine = s.lastError && <div className="pop flex items-start gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-100 shadow-[0_0_0_1px_rgb(var(--rose-400)/0.45)]" role="alert"><Icon name="ban" size={16} className="mt-0.5 text-rose-300" /><span>{s.lastError}</span></div>;
  const modals = (
    <>
      {pending && <PromptModal prompt={pending.prompt} state={s} error={pending.error} onAnswer={props.onAnswer} onCancel={props.onCancelPrompt} hint={hint?.pickLabel === undefined ? undefined : Array.isArray(hint.pickLabel) ? hint.pickLabel : [hint.pickLabel]} />}
      {pile && <PileModal s={s} player={pile.player} pile={pile.pile} onClose={() => setPile(null)} onInspect={(u) => openInspect({ uid: u })} />}
      {inspect && (inspect.cardId || (inspect.uid && s.cards[inspect.uid])) && <InspectModal s={inspect.uid ? s : undefined} uid={inspect.uid} cardId={inspect.cardId} onClose={() => setInspect(null)} />}
      {confirm && <DrawbackConfirm drawback={confirm.drawback} onCancel={() => setConfirm(null)} onConfirm={() => { const m = confirm.move; setConfirm(null); props.onMove(m.cmd, m); setSelected(null); setSheet(null); }} />}
    </>
  );
  // did the opponent act since your last command? (their activations, Summons, Sets, attacks, their turn's phases)
  const oppActs = s.events.slice(fx.since).filter((e) => ((e.t === 'activate' || e.t === 'summon' || e.t === 'set') && e.player === 1) || (e.t === 'attack' && s.cards[e.attacker]?.controller === 1) || (e.t === 'phase' && e.turnPlayer === 1)).length;
  const oppDidThings = oppActs > 0;
  const recent = eventLines(s, fx.since).filter((l) => l.tone !== 'info');

  // ---------------------------------------------------------------------------------------------------- phone
  if (phone) {
    const primary = (selected ? selMoves : [...moves.filter((m) => m.kind === 'phase' || m.kind === 'pendulum'), ...(props.showAllMoves ? [] : [])]).slice(0, 3);
    return (
      <div className="pb-24">
        <PlayerStrip s={s} p={1} name={props.opponentName} compact fx={fx} onOpenLog={() => { setTab('log'); setSheet('more'); }} recentCount={oppDidThings ? recent.length : 0} hideHand={props.hideOppHand !== false} lp={oppLp} />
        {props.hideOppHand === false && <Hand state={s} player={1} hidden={false} size="xs" />}
        {hint?.text ? <div className="pop my-1.5 flex gap-2 rounded-xl bg-ore-400/10 px-3 py-2 text-sm text-ink-100 shadow-[0_0_0_1px_rgb(var(--ore-400)/0.5)]"><Icon name="bulb" size={16} className="mt-0.5 text-ore-300" /><span>{hint.text}</span></div>
          : props.coach && props.coach.length > 0 ? <button className="my-1.5 flex w-full items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2 text-left text-sm shadow-[0_0_0_1px_var(--hairline)]" onClick={() => { setTab('actions'); setSheet('more'); }}><Icon name={CAT[props.coach[0].category].icon} size={16} className="text-arcane-300" /><span className="min-w-0 flex-1 truncate text-ink-100">{props.coach[0].title}</span><Icon name="chevron-right" size={16} className="text-ink-400" /></button> : <div className="h-1.5" />}
        {matBlock}
        <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5">
          <PhaseBar state={s} compact />
          <div className="w-24 shrink-0"><LifePoints lp={myLp} side="you" size="sm" /></div>
        </div>
        <Restrictions s={s} p={0} />
        {(s.chain.length > 0 || fx.resolved.length > 0) && <button className="mt-1.5 w-full text-left" onClick={() => { setTab('actions'); setSheet('more'); }} aria-label="Open the Chain"><ChainStack state={s} fx={fx} compact className="panel p-2.5" /></button>}
        <Hand state={s} player={0} selected={selected} hintUids={hintUids} onSelect={select} actionable={actionable} fx={fx} />
        {errorLine}
        {/* sticky action bar, above the bottom tab bar */}
        {!pending && (
          <div className="fixed inset-x-0 z-30 px-2" style={{ bottom: 'calc(3.75rem + env(safe-area-inset-bottom))' }}>
            {windowMine && info ? (
              <div className={`panel-strong pop flex items-center gap-2 p-2 ${info.tone === 'opp' ? '[box-shadow:inset_3px_0_0_rgb(var(--rival-400)),var(--shadow-3)]' : ''}`}>
                <button className="min-w-0 flex-1 px-1 text-left" onClick={() => setSheet('respond')}><span className="block truncate text-[0.6875rem] font-bold uppercase tracking-[0.12em] text-crystal-400">{moves.filter((m) => m.kind !== 'pass').length} response{moves.filter((m) => m.kind !== 'pass').length === 1 ? '' : 's'}</span><span className="block truncate text-sm font-medium text-ink-100">{info.title}</span></button>
                <button className="btn-primary btn-sm !min-h-[40px]" onClick={() => setSheet('respond')}>Respond</button>
                {generalMoves.filter((m) => m.kind === 'pass').map((m) => <button key={m.label} className={`${hintMove?.label === m.label ? 'btn-ore' : 'btn-ghost'} btn-sm !min-h-[40px]`} onClick={() => doMove(m)} aria-label={m.label}>Pass</button>)}
              </div>
            ) : (
              <div className="panel-strong flex items-center gap-1.5 p-1.5">
                <div className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
                  {primary.length === 0 && <span className="px-2 py-2.5 text-xs text-ink-400">{cardMoves.length ? 'Tap a glowing card to see its actions' : 'Nothing to do right now'}</span>}
                  {primary.map((m, i) => { const isHint = hintMove?.label === m.label; return <button key={i} onClick={() => doMove(m)} aria-label={m.label} className={`btn-sm shrink-0 whitespace-nowrap !min-h-[40px] ${isHint ? 'btn-ore' : m.kind === 'phase' ? (i === 0 ? 'btn-primary' : 'btn-ghost') : 'btn-primary'}`}>{isHint && <Icon name="star" size={13} />}{m.label.length > 30 ? `${m.label.slice(0, 28)}…` : m.label}</button>; })}
                </div>
                <button className="btn-ghost btn-icon !min-h-[40px]" onClick={() => setSheet('more')} aria-label="Actions, Chain and log"><Icon name="list" /></button>
              </div>
            )}
          </div>
        )}
        {sheet === 'respond' && windowMine && (
          <Dialog onClose={() => setSheet(null)} ariaLabel="Respond" z={55} bodyClassName="!px-2 !pb-3">
            <ResponseDock state={s} moves={moves} onMove={(cmd, m) => { setSheet(null); props.onMove(cmd, m); }} hintLabel={hintMove?.label} onInspect={(id) => openInspect({ cardId: id })} autoPass={props.autoPass} className="!shadow-none !bg-transparent" />
          </Dialog>
        )}
        {sheet === 'card' && selected && s.cards[selected] && (
          <Dialog onClose={() => { setSheet(null); setSelected(null); }} ariaLabel="Card actions" z={55}>
            <SelectedCard s={s} uid={selected} onInspect={() => openInspect({ uid: selected })} large />
            <div className="mt-3 space-y-1.5">{selMoves.map((m, i) => moveButton(m, i))}{selMoves.length === 0 && <div className="rounded-xl bg-white/[0.04] px-3 py-3 text-sm text-ink-300">No legal action with this card right now.</div>}</div>
          </Dialog>
        )}
        {sheet === 'more' && (
          <Dialog onClose={() => setSheet(null)} ariaLabel="Table details" z={55} title={props.title}>
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-white/[0.04] p-1" role="tablist">{(['actions', 'log'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={`min-h-[40px] rounded-lg text-xs font-bold uppercase tracking-[0.14em] transition-colors ${tab === t ? 'bg-base-600 text-ink-100 shadow-sm' : 'text-ink-400'}`} onClick={() => setTab(t)}>{t === 'actions' ? 'Actions' : 'Log'}</button>)}</div>
            {tab === 'actions' && <div className="space-y-2">{props.coach && <CoachPanel messages={props.coach} />}{props.extraPanel}<ChainStack state={s} fx={fx} onInspect={(id) => openInspect({ cardId: id })} />{!windowMine && cardMoves.map((m, i) => moveButton(m, i, { thumb: true }))}{[...otherGeneral, ...phaseMoves].map((m, i) => moveButton(m, 100 + i))}{props.onUndo && <button className="btn-ghost w-full" disabled={!props.canUndo} onClick={() => { props.onUndo!(); setSheet(null); }}><Icon name="undo" />Undo</button>}</div>}
            {tab === 'log' && <LogView s={s} since={fx.since} />}
          </Dialog>
        )}
        {modals}
      </div>
    );
  }

  // ---------------------------------------------------------------------------------------------------- desktop
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="min-w-0 space-y-2">
        <PlayerStrip s={s} p={1} name={props.opponentName} fx={fx} hideHand={props.hideOppHand !== false} lp={oppLp} onOpenLog={() => setTab('log')} recentCount={0} width={matWidth(props.compact)} />
        {props.hideOppHand === false && <Hand state={s} player={1} hidden={false} size="sm" />}
        {matBlock}
        <div className="mx-auto flex w-full items-center justify-between gap-3 px-1" style={{ maxWidth: matWidth(props.compact) }}>
          <PhaseBar state={s} />
          <div className="flex min-w-0 items-center gap-3">
            <Restrictions s={s} p={0} inline />
            <div className="w-36"><LifePoints lp={myLp} side="you" /></div>
          </div>
        </div>
        <Hand state={s} player={0} selected={selected} hintUids={hintUids} onSelect={select} size={props.compact ? 'sm' : 'md'} actionable={actionable} fx={fx} />
        <div className="mx-auto" style={{ maxWidth: matWidth(props.compact) }}>{errorLine}</div>
      </div>
      <aside className="min-w-0 space-y-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:pb-2 scrollbar-thin" aria-label="Table controls">
        {props.title && <div className="eyebrow">{props.title}</div>}
        {windowMine && <ResponseDock state={s} moves={moves} onMove={(cmd, m) => { setSelected(null); props.onMove(cmd, m); }} hintLabel={hintMove?.label} onInspect={(id) => openInspect({ cardId: id })} autoPass={props.autoPass} />}
        <ChainStack state={s} fx={fx} onInspect={(id) => openInspect({ cardId: id })} className="panel p-3" />
        {hint?.text && <div className="pop flex gap-2.5 rounded-2xl bg-ore-400/10 px-4 py-3 text-sm leading-relaxed shadow-[inset_3px_0_0_rgb(var(--ore-400)),0_0_0_1px_rgb(var(--ore-400)/0.35)]"><Icon name="bulb" size={17} className="mt-0.5 text-ore-300" /><div><div className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-ore-300">Hint</div><div className="mt-0.5 text-ink-100">{hint.text}</div></div></div>}
        {props.coach && <CoachPanel messages={props.coach} />}
        {oppDidThings && !windowMine && <RecentFeed s={s} since={fx.since} onOpenLog={() => setTab('log')} />}
        {props.extraPanel}
        <div className="panel overflow-hidden">
          <div className="grid grid-cols-2 gap-1 p-1.5" role="tablist">
            {(['actions', 'log'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-[10px] text-xs font-bold uppercase tracking-[0.14em] transition-colors duration-150 ${tab === t ? 'bg-base-600 text-ink-100 shadow-sm' : 'text-ink-400 hover:bg-white/[0.05] hover:text-ink-200'}`} onClick={() => setTab(t)}><Icon name={t === 'actions' ? 'hand' : 'list'} size={14} />{t === 'actions' ? 'Actions' : 'Log'}</button>)}
          </div>
          <div className="scrollbar-thin max-h-[46vh] overflow-y-auto px-2 pb-2">
            {tab === 'actions' && (
              <div className="space-y-1.5">
                {selected && s.cards[selected] && <SelectedCard s={s} uid={selected} onInspect={() => openInspect({ uid: selected })} onClose={() => setSelected(null)} />}
                {selected && selMoves.length === 0 && <div className="rounded-xl bg-white/[0.03] px-3 py-2.5 text-sm text-ink-300">No legal action with this card right now.</div>}
                {selMoves.map((m, i) => moveButton(m, i))}
                {!selected && !windowMine && (props.showAllMoves ? cardMoves.length > 0 && <><div className="label px-1 pt-1">All legal actions</div>{cardMoves.map((m, i) => moveButton(m, i, { thumb: true }))}</> : cardMoves.length > 0 && <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-2.5 text-sm text-ink-300"><Icon name="hand" size={16} className="text-arcane-300" />Select a glowing card to see what it can do.</div>)}
                {!selected && windowMine && <div className="rounded-xl bg-white/[0.03] px-3 py-2.5 text-sm text-ink-300">You hold priority: answer in the panel above, or select a card to read it.</div>}
                {otherGeneral.map((m, i) => moveButton(m, 200 + i))}
              </div>
            )}
            {tab === 'log' && <LogView s={s} since={fx.since} />}
          </div>
          {(phaseMoves.length > 0 || props.onUndo) && (
            <div className="flex flex-wrap gap-1.5 p-2" style={{ boxShadow: '0 -1px 0 var(--hairline)' }}>
              {phaseMoves.map((m, i) => { const isHint = hintMove?.label === m.label; return <button key={m.label} className={`${isHint ? 'btn-ore' : i === 0 ? 'btn-primary' : 'btn-ghost'} btn-sm flex-1 !min-h-[40px] whitespace-nowrap`} onClick={() => doMove(m)} aria-label={m.label}>{isHint && <Icon name="star" size={13} />}{m.label}</button>; })}
              {props.onUndo && <button className="btn-quiet btn-sm !min-h-[40px]" disabled={!props.canUndo} onClick={props.onUndo} aria-label="Undo"><Icon name="undo" size={16} />Undo</button>}
            </div>
          )}
        </div>
      </aside>
      {modals}
    </div>
  );
}

/** Name, hand size, restrictions and Life Points of one player. */
function PlayerStrip(props: { s: GameState; p: PlayerId; name?: string; compact?: boolean; width?: number; fx: FxFrame; hideHand: boolean; lp: number; onOpenLog?: () => void; recentCount: number }) {
  const { s, p } = props;
  const hand = s.players[p].hand.length;
  const hit = props.fx.directHit === p;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; el.classList.remove('fx-shake'); if (!hit) return; void el.offsetWidth; el.classList.add('fx-shake'); }, [props.fx.n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
    <div ref={ref} className="mx-auto flex w-full items-center justify-between gap-3 px-1" style={{ maxWidth: props.width }}>
      <div className="flex min-w-0 items-center gap-2">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${p === 1 ? 'bg-rival-500/15 text-rival-300 shadow-[0_0_0_1px_rgb(var(--rival-400)/0.45)]' : 'bg-arcane-500/15 text-arcane-300'}`}><Icon name={p === 1 ? 'swords' : 'user'} size={16} /></span>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-ink-100">{props.name ?? (p === 1 ? 'Opponent' : 'You')}</div>
          <div className="flex items-center gap-1.5 text-2xs text-ink-400">
            {props.hideHand && <span className="inline-flex items-center gap-1" aria-label={`${hand} cards in hand`}><span className="flex">{Array.from({ length: Math.min(hand, 7) }).map((_, i) => <span key={i} className={`card-back relative -ml-1 h-3.5 w-2.5 rounded-[2px] first:ml-0 ${props.fx.oppDraw && i >= hand - props.fx.oppDraw ? 'fx-draw' : ''}`} style={{ boxShadow: '0 0 0 1px rgb(0 0 0 / 0.3)' }} />)}</span><span className="tabular-nums">{hand} in hand</span></span>}
            <span className="tabular-nums">· Deck {s.players[p].deck.length}</span>
            {props.recentCount > 0 && props.onOpenLog && <button className="ml-1 rounded-full bg-rival-500/15 px-1.5 py-px font-semibold text-rival-200" onClick={props.onOpenLog}>what happened ›</button>}
          </div>
        </div>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        {!props.compact && <Restrictions s={s} p={p} inline />}
        <div className={props.compact ? 'w-24' : 'w-36'}><LifePoints lp={props.lp} side={p === 1 ? 'opp' : 'you'} size={props.compact ? 'sm' : 'md'} /></div>
      </div>
    </div>
    {props.compact && <Restrictions s={s} p={p} />}
    </>
  );
}

/** Restriction chips (Lordly Lode, Droll, Called by the Grave…) with the full explanation on tap / hover. */
function Restrictions(props: { s: GameState; p: PlayerId; inline?: boolean }) {
  const list = restrictionsOf(props.s, props.p);
  const [open, setOpen] = useState<string | null>(null);
  if (!list.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1 ${props.inline ? 'justify-end' : 'mt-1 px-0.5'}`}>
      {list.map((r) => (
        <span key={r.key} className="relative">
          <button type="button" onClick={() => setOpen(open === r.key ? null : r.key)} title={r.detail} className={`inline-flex min-h-[26px] items-center gap-1 rounded-full px-2 text-[0.6875rem] font-semibold ${r.tone === 'lock' ? 'bg-rose-500/10 text-rose-200 shadow-[0_0_0_1px_rgb(var(--rose-400)/0.4)]' : 'bg-sky-500/10 text-sky-200 shadow-[0_0_0_1px_rgb(var(--sky-400)/0.4)]'}`}><Icon name={r.tone === 'lock' ? 'lock' : 'info'} size={12} />{r.label}</button>
          {open === r.key && <span className="pop absolute right-0 top-full z-40 mt-1 block w-64 rounded-xl bg-base-600 p-3 text-left text-sm leading-relaxed text-ink-100 shadow-overlay" role="tooltip">{r.detail}</span>}
        </span>
      ))}
    </div>
  );
}

/** "What just happened": the opponent's actions since your last move. */
function RecentFeed(props: { s: GameState; since: number; onOpenLog: () => void }) {
  const lines = eventLines(props.s, props.since).filter((l) => l.tone !== 'info');
  if (!lines.length) return null;
  const shown = lines.slice(-6);
  return (
    <section className="panel p-3" aria-label="What just happened">
      <div className="mb-1.5 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-[0.14em] text-rival-300">Since your last action</span><button className="text-xs font-medium text-arcane-300 hover:text-arcane-200" onClick={props.onOpenLog}>Full log ›</button></div>
      <ol className="space-y-1 text-sm leading-snug">{lines.length > shown.length && <li className="text-xs text-ink-400">+{lines.length - shown.length} earlier…</li>}{shown.map((l) => <li key={l.i} className={l.tone === 'bad' ? 'text-rose-200' : l.tone === 'act' ? 'text-ink-100' : 'text-ink-300'}>{l.text}</li>)}</ol>
    </section>
  );
}

function SelectedCard(props: { s: GameState; uid: string; onInspect: () => void; onClose?: () => void; large?: boolean }) {
  const c = props.s.cards[props.uid];
  const visible = canSee(props.s, props.uid);
  const d = getCard(c.cardId);
  const onField = c.loc.zone === 'mmz' || c.loc.zone === 'emz';
  return (
    <div className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-2.5 shadow-[0_0_0_1px_var(--hairline)]">
      <CardTile inst={c} size={props.large ? 'lg' : 'md'} faceDown={!visible} static />
      <div className="min-w-0 flex-1 text-sm">
        {visible ? <>
          <div className="font-display text-lg leading-snug text-ink-100">{currentName(props.s, c.uid)}</div>
          <div className="text-ink-300">{c.trapMonster && onField ? `Trap Monster · Lv${c.trapMonster.level} ${c.trapMonster.attribute}` : statLine(d)}</div>
          {d.cardType === 'monster' || (c.trapMonster && onField) ? onField && c.faceUp && <div className="mt-0.5 tabular-nums text-ink-200">Now {currentAtk(props.s, c.uid)} ATK / {currentDef(props.s, c.uid)} DEF · {c.position === 'defense' ? 'Defense' : 'Attack'} Position</div> : null}
          <div className="mt-1.5 flex flex-wrap gap-1">
            {!c.faceUp && c.loc.zone !== 'hand' && <span className="chip chip-sm">Set</span>}
            {c.negated && <span className="chip-bad chip-sm">Negated</span>}
            {c.trapMonster && onField && <span className="chip chip-sm !text-fuchsia-200">Still a Trap Card</span>}
            {c.materials.length > 0 && <span className="chip-ore chip-sm">{c.materials.length} material{c.materials.length > 1 ? 's' : ''}</span>}
            {c.treatedAsName && c.treatedAsName !== d.name && <span className="chip-arcane chip-sm">Treated as "{c.treatedAsName}"</span>}
          </div>
          <button className="btn-ghost btn-sm mt-2" onClick={props.onInspect}><Icon name="eye" size={15} />Read card</button>
        </> : <><div className="font-display text-lg text-ink-100">Face-down card</div><div className="text-ink-300">Your opponent's Set card. You will see it when it is flipped or activated.</div></>}
      </div>
      {props.onClose && <button className="btn-quiet btn-icon -mr-1 -mt-1 !min-h-[36px] !w-9" onClick={props.onClose} aria-label="Deselect"><Icon name="x" size={16} /></button>}
    </div>
  );
}

/** The Chain (legacy name kept for other screens). */
export function ChainView(props: { s: GameState; fx?: FxFrame }) {
  return <ChainStack state={props.s} fx={props.fx} showEmpty />;
}

const TONE: Record<string, string> = { phase: 'text-arcane-200 font-semibold', bad: 'text-rose-200', good: 'text-emerald-200/90', act: 'text-ink-100', summon: 'text-ore-200', move: 'text-ink-300', lp: 'text-ink-200', battle: 'text-rival-200', info: 'text-ink-300' };
/** The duel log, newest at the bottom; the latest step is highlighted. */
export function LogView(props: { s: GameState; limit?: number; since?: number }) {
  const lines = eventLines(props.s).slice(-(props.limit ?? 80));
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [lines.length]);
  if (!lines.length) return <div className="px-1 py-3 text-sm text-ink-400">Nothing has happened yet.</div>;
  return (
    <ol className="space-y-0.5 text-sm leading-snug">
      {lines.map((l) => l.tone === 'phase'
        ? <li key={l.i} className="flex items-center gap-2 pb-0.5 pt-2 text-2xs font-bold uppercase tracking-[0.14em] text-ink-400"><span className="h-px flex-1 bg-white/[0.08]" />{l.text.replace(/^— /, '')}<span className="h-px flex-1 bg-white/[0.08]" /></li>
        : <li key={l.i} className={`rounded-md px-1.5 py-0.5 ${TONE[l.tone]} ${props.since !== undefined && l.i >= props.since ? 'bg-white/[0.04]' : ''}`}>{l.player === 1 && <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-rival-400 align-middle" />}{l.player === 0 && <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-arcane-400 align-middle" />}{l.text}</li>)}
      <div ref={end} />
    </ol>
  );
}

function PileModal(props: { s: GameState; player: PlayerId; pile: PileKind; onClose: () => void; onInspect: (u: string) => void }) {
  const list = props.s.players[props.player][props.pile];
  const faceUp = props.pile === 'gy' || props.pile === 'banished';
  const title = `${props.player === 0 ? 'Your' : "Opponent's"} ${props.pile === 'gy' ? 'Graveyard' : props.pile === 'extra' ? 'Extra Deck' : props.pile === 'banished' ? 'banished cards' : 'Deck'}`;
  const ordered = props.pile === 'deck' ? [...list].sort((a, b) => getCard(props.s.cards[a].cardId).name.localeCompare(getCard(props.s.cards[b].cardId).name)) : [...list].reverse();
  return (
    <Dialog title={<>{title} <span className="text-ink-400">({list.length})</span></>} onClose={props.onClose} size="lg">
      {props.pile === 'deck' && props.player === 0 && <div className="mb-3 flex items-start gap-2 rounded-xl bg-white/[0.04] px-3 py-2 text-sm text-ink-300"><Icon name="info" size={16} className="mt-0.5" />Your Deck is face-down; it is listed here only as a training aid (sorted by name, no order information).</div>}
      {(props.pile === 'gy' || props.pile === 'banished') && list.length > 0 && <div className="mb-3 text-sm text-ink-400">Newest first. Tap a card to read it.</div>}
      {props.pile === 'extra' && (() => {
        const up = faceUpExtraCount(props.s, props.player);
        return (
          <div className={`mb-3 flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${up ? 'bg-teal-500/10 text-ink-200 shadow-[0_0_0_1px_rgb(var(--teal-400)/0.45)]' : 'bg-white/[0.04] text-ink-300'}`} role="note">
            <Icon name="info" size={16} className="mt-0.5 shrink-0" />
            <span><b className="font-semibold text-ink-100">{up} face-up.</b> The Pendulum rule: a Pendulum Monster (Odd-Eyes Arc Pendulum Dragon, Odd-Eyes Rebellion Dragon) that would go from the field to the GY (destroyed, Tributed, used as material) is placed face-up in the Extra Deck instead. Both players can see those cards; effects that look at "your GY" cannot use them. A detached Xyz Material, or a Pendulum card discarded or sent from the hand or Deck, still goes to the GY. Pendulum Summoning is not simulated.</span>
          </div>
        );
      })()}
      {!list.length ? <EmptyState icon="cards" title="Empty" body={props.pile === 'gy' ? 'No cards in this Graveyard yet.' : props.pile === 'banished' ? 'Nothing has been banished.' : 'No cards here.'} className="!shadow-none" /> : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {ordered.map((u) => {
            const c = props.s.cards[u];
            const show = (faceUp && !(props.pile === 'banished' && !c.faceUp && props.player === 1)) || (props.pile === 'extra' && (props.player === 0 || c.faceUp)) || (props.pile === 'deck' && props.player === 0);
            return <div key={u} className="flex flex-col items-center gap-1"><CardTile inst={{ ...c, position: null }} faceDown={!show} size="md" className="!w-full" onClick={() => show && props.onInspect(u)} badge={props.pile === 'extra' && c.faceUp ? 'FACE-UP' : undefined} />{show && <span className="line-clamp-2 w-full text-center text-2xs leading-tight text-ink-300">{getCard(c.cardId).name}</span>}</div>;
          })}
        </div>
      )}
    </Dialog>
  );
}

/** A card's full page: art, official text, implemented effects and engine support. */
export function InspectModal(props: { s?: GameState; uid?: string; cardId?: string; onClose: () => void; footer?: ReactNode }) {
  const inst = props.s && props.uid ? props.s.cards[props.uid] : undefined;
  const cardId = props.cardId ?? inst!.cardId;
  const d = getCard(cardId);
  const effs = effectsOf(cardId);
  const sup = cardSupport(cardId);
  const onField = inst && (inst.loc.zone === 'mmz' || inst.loc.zone === 'emz');
  return (
    <Dialog title={inst && props.s ? currentName(props.s, inst.uid) : d.name} eyebrow={typeLine(d)} onClose={props.onClose} size="lg" z={70} footer={props.footer}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="pop mx-auto w-44 shrink-0 sm:mx-0 sm:w-52"><CardTile cardId={cardId} size="xl" className="!w-full" static /></div>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <span className="chip chip-sm">{statLine(d)}</span>
            {d.banStatus && <span className="chip-warn chip-sm">{d.banStatus}</span>}
            <span className={`chip-sm ${sup.level === 'full' ? 'chip-good' : sup.level === 'partial' ? 'chip-warn' : 'chip'}`}>engine: {sup.level}</span>
          </div>
          {inst && props.s && onField && inst.faceUp && (d.cardType === 'monster' || inst.trapMonster) && <div className="rounded-xl bg-white/[0.04] px-3 py-2 text-sm text-ink-200 shadow-[0_0_0_1px_var(--hairline)]">On the field: <b className="tabular-nums text-ink-100">{currentAtk(props.s, inst.uid)} ATK / {currentDef(props.s, inst.uid)} DEF</b>{inst.trapMonster ? ` · Trap Monster (Level ${inst.trapMonster.level} ${inst.trapMonster.attribute} ${inst.trapMonster.race}), still a Trap Card` : ''}{inst.negated ? ' · effects negated' : ''}{inst.materials.length ? ` · materials: ${inst.materials.map((m) => getCard(props.s!.cards[m].cardId).name).join(', ')}` : ''}</div>}
          {d.pendulumText && <div className="rounded-xl bg-teal-500/10 p-3 text-base leading-relaxed shadow-[0_0_0_1px_rgb(var(--teal-400)/0.35)]"><div className="label !text-teal-300">Pendulum Effect</div><div className="mt-1 text-ink-100">{d.pendulumText}</div></div>}
          <div className="whitespace-pre-line rounded-xl bg-white/[0.04] p-4 text-base leading-relaxed text-ink-100 shadow-[0_0_0_1px_var(--hairline)]">{d.officialText}</div>
          {effs.length > 0 && <div className="space-y-2"><div className="label">How the simulator plays it</div>{effs.map((e) => <div key={e.id} className="rounded-xl bg-white/[0.03] p-3 text-sm shadow-[0_0_0_1px_var(--hairline)]"><div className="font-semibold text-arcane-200">{e.label}</div><div className="mt-0.5 text-xs text-ink-400">{e.kind === 'trigger' ? 'Trigger Effect' : e.kind === 'quick' ? 'Quick Effect' : e.kind === 'ignition' ? 'Ignition Effect' : e.kind === 'pendulum' ? 'Pendulum Effect' : e.kind === 'trap' ? 'Trap activation' : e.kind === 'spell' ? 'Spell activation' : e.kind}{e.opt === 'hard' ? ' · hard once per turn' : e.opt === 'soft' ? ' · soft once per turn' : ''}{e.speed ? ` · Spell Speed ${e.speed}` : ''}</div>{e.rule && <div className="mt-1.5 leading-relaxed text-ink-200">{e.rule}</div>}</div>)}</div>}
          {sup.notes && <div className="flex gap-2 rounded-xl bg-white/[0.03] p-3 text-sm text-ink-300"><Icon name="info" size={16} className="mt-0.5" />{sup.notes}</div>}
          {effs.length === 0 && d.cardType === 'monster' && d.monsterKind !== 'normal' && <div className="text-sm text-amber-200">Engine support: data-only (effects not simulated).</div>}
        </div>
      </div>
    </Dialog>
  );
}

export { phaseName, moveEffectText };
