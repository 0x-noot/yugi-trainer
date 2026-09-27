import { useState } from 'react';
import type { Command, GameState } from '../../../engine/types';
import type { LegalMove } from '../../../engine/legal';
import { currentName } from '../../../engine/state';
import { getCard } from '../../../cards';
import { CardTile } from '../CardTile';
import { Icon } from '../Icon';
import { ConfirmDialog, Toggle } from '../ui';
import { describeWindow, handTrapDrawback, lpCostOf, type Drawback } from './info';

const EYEBROW: Record<string, string> = { summon: 'Summon negation window', attack: 'Attack declared', trigger: 'Trigger effects', response: 'Your response', quick: 'Open window' };

/** The effect text part of a move label ("Solemn Warning (Set): Pay 2000 LP: …" → "Pay 2000 LP: …"). */
export function moveEffectText(m: LegalMove): string {
  const i = m.label.indexOf(': ');
  return i >= 0 ? m.label.slice(i + 2) : m.label;
}
export function moveSourceTag(s: GameState, m: LegalMove): string | null {
  if (!m.uid) return null;
  const c = s.cards[m.uid];
  if (!c) return null;
  if (c.loc.zone === 'hand') return 'from hand';
  if (c.loc.zone === 'stz' && !c.faceUp) return 'Set';
  if (c.loc.zone === 'gy') return 'from GY';
  if (c.loc.zone === 'banished') return 'banished';
  if (c.loc.zone === 'mmz' || c.loc.zone === 'emz') return 'on field';
  return null;
}

/** One legal response as a card row (thumbnail, name, where from, effect text, costs, drawback flag). */
export function ResponseOption(props: { state: GameState; move: LegalMove; hinted?: boolean; onPick: () => void; onInspect?: (cardId: string) => void }) {
  const { state: s, move: m } = props;
  const c = m.uid ? s.cards[m.uid] : null;
  const tag = moveSourceTag(s, m);
  const cost = lpCostOf(m.label);
  const drawback = handTrapDrawback(s, m);
  return (
    <div className={`flex items-stretch gap-2 rounded-xl p-1.5 transition-[background-color,box-shadow] duration-150 ${props.hinted ? 'bg-gold-400/10 shadow-[0_0_0_1.5px_rgb(var(--gold-400))]' : 'bg-white/[0.05] shadow-[0_0_0_1px_var(--hairline)] hover:bg-white/[0.09]'}`}>
      {c && <button type="button" className="shrink-0 self-center" onClick={() => props.onInspect?.(c.cardId)} aria-label={`Read ${getCard(c.cardId).name}`}><CardTile cardId={c.cardId} size="xs" static /></button>}
      <button type="button" className="min-h-[44px] min-w-0 flex-1 rounded-lg px-1.5 py-1 text-left active:scale-[0.99]" onClick={props.onPick} aria-label={`${m.label}${drawback ? ' (drawback: confirm first)' : ''}`}>
        <span className="flex flex-wrap items-center gap-1.5">
          {props.hinted && <Icon name="star" size={14} className="text-gold-300" />}
          <span className="font-semibold leading-tight text-ink-100">{m.uid ? currentName(s, m.uid) : m.label}</span>
          {tag && <span className="rounded-full bg-white/[0.07] px-1.5 py-px text-[0.625rem] font-bold uppercase tracking-wider text-ink-300">{tag}</span>}
          {cost && <span className="rounded-full bg-amber-500/15 px-1.5 py-px text-[0.625rem] font-bold uppercase tracking-wider text-amber-200">cost {cost}</span>}
          {drawback && <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/15 px-1.5 py-px text-[0.625rem] font-bold uppercase tracking-wider text-rose-200"><Icon name="alert" size={11} />drawback</span>}
        </span>
        {m.uid && <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-ink-300">{moveEffectText(m)}</span>}
      </button>
    </div>
  );
}

/** Confirm a hand-activated Trap's drawback before sending the move. */
export function DrawbackConfirm(props: { drawback: Drawback; onConfirm: () => void; onCancel: () => void }) {
  const d = props.drawback;
  return (
    <ConfirmDialog eyebrow="Activation from the hand" title={d.title} tone="danger" confirmLabel="Activate from hand" cancelLabel="Keep it" onConfirm={props.onConfirm} onCancel={props.onCancel}>
      <ul className="space-y-2 text-base leading-relaxed text-ink-200">{d.lines.map((l, i) => <li key={i} className="flex gap-2"><Icon name={i === 0 ? 'lock' : 'info'} size={16} className={`mt-1 ${i === 0 ? 'text-rose-300' : 'text-ink-400'}`} /><span>{l}</span></li>)}</ul>
      {d.shutsOff.length > 0 && <div className="mt-3 rounded-xl bg-rose-500/10 p-3 text-sm shadow-[0_0_0_1px_rgb(var(--rose-400)/0.4)]"><div className="label !text-rose-300">Shuts off in your deck</div><div className="mt-1 text-ink-100">{d.shutsOff.join(' · ')}</div></div>}
    </ConfirmDialog>
  );
}

/**
 * "Opponent activated X — respond?" The prompt shown whenever you hold priority in a window: what happened, the
 * card that caused it, ONLY your legal responses (with costs and drawbacks), and Pass. Drawbacks are confirmed.
 */
export function ResponseDock(props: { state: GameState; moves: LegalMove[]; onMove: (cmd: Command, move?: LegalMove) => void; hintLabel?: string; onInspect?: (cardId: string) => void; autoPass?: { value: boolean; onChange: (v: boolean) => void }; className?: string }) {
  const s = props.state;
  const [confirm, setConfirm] = useState<{ move: LegalMove; drawback: Drawback } | null>(null);
  const info = describeWindow(s);
  if (!info || !s.window || s.window.player !== 0) return null;
  const responses = props.moves.filter((m) => m.kind !== 'pass');
  const pass = props.moves.find((m) => m.kind === 'pass');
  const src = info.sourceUid ? s.cards[info.sourceUid] : null;
  const showSrc = src && (src.faceUp || src.controller === 0 || info.kind === 'summon');
  const pick = (m: LegalMove) => { const d = handTrapDrawback(s, m); if (d) setConfirm({ move: m, drawback: d }); else props.onMove(m.cmd, m); };
  const tone = info.tone === 'opp' ? '[box-shadow:inset_3px_0_0_rgb(var(--carn-400)),var(--shadow-2)]' : info.tone === 'you' ? '[box-shadow:inset_3px_0_0_rgb(var(--lapis-400)),var(--shadow-2)]' : '';
  return (
    <section className={`panel pop overflow-hidden ${tone} ${props.className ?? ''}`} aria-label="Response window" aria-live="polite">
      <div className="flex items-start gap-3 p-3.5">
        {showSrc && <button type="button" className="shrink-0" onClick={() => props.onInspect?.(src!.cardId)} aria-label={`Read ${getCard(src!.cardId).name}`}><CardTile cardId={src!.cardId} size="sm" static summoning={info.kind === 'summon'} /></button>}
        <div className="min-w-0 flex-1">
          <div className={`eyebrow ${info.tone === 'opp' ? '!text-carnelian-300' : ''}`}>{EYEBROW[info.kind] ?? 'Response window'}</div>
          <div className="mt-0.5 font-display text-lg leading-snug text-ink-100">{info.title}{responses.length ? ' — respond?' : ''}</div>
          {info.detail && <div className="mt-1 text-sm leading-snug text-ink-300">{info.detail}</div>}
        </div>
      </div>
      <div className="space-y-1.5 px-3.5 pb-3.5">
        {responses.length > 0 && <div className="label">{responses.length === 1 ? 'Your legal response' : `Your ${responses.length} legal responses`}</div>}
        {responses.map((m, i) => <ResponseOption key={i} state={s} move={m} hinted={!!props.hintLabel && m.label === props.hintLabel} onPick={() => pick(m)} onInspect={props.onInspect} />)}
        {pass && (
          <button type="button" className={`${props.hintLabel === pass.label ? 'btn-gold' : 'btn-ghost'} mt-1 w-full`} onClick={() => props.onMove(pass.cmd, pass)}>
            {props.hintLabel === pass.label && <Icon name="star" size={15} />}{pass.label}
          </button>
        )}
        {props.autoPass && info.kind === 'quick' && (
          <div className="pt-1"><Toggle checked={props.autoPass.value} onChange={props.autoPass.onChange} label={<span className="text-sm">Auto-pass open windows</span>} description="Skip these windows on the opponent's turn (Chains and Summons still ask)." /></div>
        )}
      </div>
      {confirm && <DrawbackConfirm drawback={confirm.drawback} onCancel={() => setConfirm(null)} onConfirm={() => { const m = confirm.move; setConfirm(null); props.onMove(m.cmd, m); }} />}
    </section>
  );
}
