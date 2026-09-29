import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { getCard } from '../../cards';
import type { GameState, PlayerId, CardInstance } from '../../engine/types';
import { CardTile } from './CardTile';
import { pointedZones, currentAtk, currentDef, originalAtk, originalDef, faceUpExtraCount } from '../../engine/state';
import { useIsPhone } from '../useMedia';
import { cardArt } from '../../cards/images';
import type { FxFrame, Ghost } from './duel/fx';

export type PileKind = 'gy' | 'banished' | 'extra' | 'deck';
/** Max width of the mat on tablet / desktop (strips and the phase row align to it). */
export const matWidth = (compact?: boolean) => (compact ? 620 : 740);
export interface PlaymatProps {
  state: GameState;
  selected?: string | null;
  hintUids?: string[];
  onSelect?: (uid: string) => void;
  onOpenPile?: (player: PlayerId, pile: PileKind) => void;
  compact?: boolean;
  /** Cards with a legal action ('act') or a legal response in the current window ('respond'): they glow. */
  actionable?: Map<string, 'act' | 'respond'>;
  /** Animation frame from `useBoardFx` (summons, flips, attacks, cards leaving the field). */
  fx?: FxFrame;
}

const isTrapOrQuickPlay = (id: string) => { const d = getCard(id); return d.cardType === 'trap' || (d.cardType === 'spell' && d.spellKind === 'quick-play'); };

const FX_CLASSES = ['fx-summon', 'fx-summon-extra', 'fx-flip', 'fx-set', 'fx-attack-up', 'fx-attack-down', 'fx-hit', 'fx-activate'];
/** Restart a CSS animation on an element that stays mounted (no remount = no image flash). */
function restartFx(el: HTMLElement | null, classes: string[]) {
  if (!el) return;
  el.classList.remove(...FX_CLASSES);
  if (!classes.length) return;
  void el.offsetWidth; // reflow so the same animation can play again
  el.classList.add(...classes);
}
/** Wraps a field card; plays its effect classes for the current frame without remounting the card. */
function FxWrap(props: { uid: string; fx?: FxFrame; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const f = props.fx, u = props.uid;
  const sm = f?.summon.get(u);
  const innerCls = f ? (sm ? [sm === 'extra' ? 'fx-summon-extra' : 'fx-summon'] : f.flip.has(u) ? ['fx-flip'] : f.set.has(u) ? ['fx-set'] : []) : [];
  const att = f?.attack.get(u);
  const outerCls = f ? [...(att ? [att === 'up' ? 'fx-attack-up' : 'fx-attack-down'] : f.hit.has(u) ? ['fx-hit'] : []), ...(f.activate.has(u) ? ['fx-activate'] : [])] : [];
  useLayoutEffect(() => { restartFx(outer.current, outerCls); restartFx(inner.current, innerCls); }, [f?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={outer} className="absolute inset-[3px]">
      <div ref={inner} className="relative h-full w-full">{props.children}{sm && <span key={f!.n} className="fx-ring" />}</div>
    </div>
  );
}
function GhostCard(props: { g: Ghost }) {
  const { g } = props;
  const cls = g.kind === 'destroy' ? 'fx-ghost-destroy' : g.kind === 'banish' ? 'fx-ghost-banish' : 'fx-ghost-leave';
  return (
    <div className={`pointer-events-none absolute inset-[3px] z-20 ${cls}`} style={{ animationDelay: `calc(${g.delay}ms * var(--fx))` }} aria-hidden>
      <CardTile inst={g.inst} fill static variant="field" peek={!g.faceUp && g.controller === 0} />
    </div>
  );
}

export function Playmat(props: PlaymatProps) {
  const { state: s, selected, onSelect, fx } = props;
  const phone = useIsPhone();
  const hint = new Set(props.hintUids ?? []);
  const pointed = (p: PlayerId) => { const out = new Set<string>(); for (const u of [...s.players[p].mmz, ...s.emz]) if (u && s.cards[u].controller === p) for (const z of pointedZones(s, u)) out.add(`${z.zone}${z.index}`); return out; };
  const pm = pointed(0), po = pointed(1);
  const ghostsBySlot = new Map<string, Ghost[]>();
  for (const g of fx?.ghosts ?? []) ghostsBySlot.set(g.slot, [...(ghostsBySlot.get(g.slot) ?? []), g]);
  const chainNo = (c: CardInstance) => { const i = s.chain.findIndex((l) => l.uid === c.uid && l.entryId === c.entryId); return i >= 0 ? i + 1 : undefined; };

  const fieldCard = (c: CardInstance) => {
    const d = getCard(c.cardId);
    const inMz = c.loc.zone === 'mmz' || c.loc.zone === 'emz';
    const monster = inMz && c.faceUp && (d.cardType === 'monster' || !!c.trapMonster);
    const stats = monster ? { atk: currentAtk(s, c.uid), def: currentDef(s, c.uid), baseAtk: originalAtk(s, c.uid), baseDef: originalDef(s, c.uid) } : undefined;
    const setThisTurn = !c.faceUp && c.loc.zone === 'stz' && c.setTurn === s.turn && c.canActivateSetTurn !== s.turn && isTrapOrQuickPlay(c.cardId);
    return (
      <FxWrap uid={c.uid} fx={fx}>
        <CardTile inst={c} fill variant="field" selected={selected === c.uid} hint={hint.has(c.uid)} onClick={() => onSelect?.(c.uid)} className="absolute inset-0 !h-auto !w-auto"
          stats={stats} actionable={props.actionable?.get(c.uid) ?? false} chainLink={chainNo(c)} summoning={!!s.summoning?.uids.includes(c.uid) && s.window?.kind === 'summon'}
          setThisTurn={setThisTurn} peek={!c.faceUp && c.controller === 0} />
      </FxWrap>
    );
  };
  const slot = (key: string, uid: string | null, label: string, cls = '', extra?: { pointed?: boolean; title?: string }) => {
    const inst = uid ? s.cards[uid] : null;
    const ghosts = ghostsBySlot.get(key) ?? [];
    return (
      <div key={key} className={`zone ${cls} ${extra?.pointed ? 'zone-pointed' : ''} ${uid && hint.has(uid) && !inst ? 'zone-hint' : ''}`} title={extra?.title}>
        {inst ? fieldCard(inst) : <span className="pointer-events-none px-0.5 text-center">{label}</span>}
        {ghosts.map((g) => <GhostCard key={g.key} g={g} />)}
      </div>
    );
  };
  const zone = (p: PlayerId, kind: 'mmz' | 'stz', i: number) => {
    const ps = s.players[p];
    if (kind === 'stz' && (i === 0 || i === 4)) {
      const pz = ps.pzone[i === 0 ? 0 : 1];
      return slot(`${p}:stz:${i}`, pz ?? ps.stz[i], 'S/T', 'zone-pend', { title: 'Spell & Trap Zone (also a Pendulum Zone)' });
    }
    const uid = kind === 'mmz' ? ps.mmz[i] : ps.stz[i];
    return slot(`${p}:${kind}:${i}`, uid, kind === 'mmz' ? '' : 'S/T', '', { pointed: kind === 'mmz' && (p === 0 ? pm : po).has(`mmz${i}`), title: kind === 'mmz' ? `Main Monster Zone ${i + 1}` : 'Spell & Trap Zone' });
  };
  const pile = (p: PlayerId, which: PileKind) => {
    const ps = s.players[p]; const list = ps[which];
    const top = list.length ? s.cards[which === 'deck' || which === 'extra' ? list[0] : list[list.length - 1]] : null;
    const faceUp = which === 'gy' || which === 'banished' || (which === 'extra' && !!top?.faceUp);
    const name = which === 'gy' ? 'GY' : which === 'banished' ? 'Banish' : which === 'extra' ? 'Extra' : 'Deck';
    const full = which === 'gy' ? 'Graveyard' : which === 'banished' ? 'Banished cards' : which === 'extra' ? 'Extra Deck' : 'Deck';
    const up = which === 'extra' ? faceUpExtraCount(s, p) : 0;
    return (
      <button type="button" key={`${p}:${which}`} onClick={() => props.onOpenPile?.(p, which)} className={`zone zone-pile ${up ? 'zone-pend-up' : ''}`} title={up ? `${up} face-up in the Extra Deck (Pendulum Monsters that left the field). Tap for details.` : undefined} aria-label={`${p === 0 ? 'Your' : "Opponent's"} ${full}: ${list.length} card${list.length === 1 ? '' : 's'}${up ? `, ${up} face-up` : ''}`}>
        {top ? <CardTile inst={top} faceDown={!faceUp} fill static variant="field" className="pointer-events-none absolute inset-[3px] !h-auto !w-auto" /> : <span className="px-0.5 text-center">{name}</span>}
        <span className="pile-count">{list.length}</span>
        {up > 0 && <span className="pile-up" aria-hidden>{up}<svg viewBox="0 0 10 10" width="8" height="8"><path d="M5 2L9 8H1Z" fill="currentColor" /></svg></span>}
        {top && <span className="absolute inset-x-[3px] bottom-[3px] z-10 rounded-b-[4px] bg-black/70 py-px text-center text-[0.5625rem] font-bold uppercase tracking-wider text-[#f2ede3]">{name}</span>}
      </button>
    );
  };
  const emz = (i: number) => { const uid = s.emz[i]; return slot(`emz:${i}`, uid, 'EMZ', 'zone-emz', { pointed: !uid && pm.has(`emz${i}`), title: 'Extra Monster Zone' }); };
  const fieldZone = (p: PlayerId) => slot(`${p}:field`, s.players[p].field, 'Field', 'zone-field', { title: 'Field Zone' });
  const half = (p: PlayerId) => {
    const f = s.players[p].field ? s.cards[s.players[p].field!] : null;
    return { art: f && f.faceUp ? cardArt(getCard(f.cardId)) : null };
  };
  const ho = half(1), hm = half(0);
  const gap = phone ? 'gap-1' : 'gap-1.5';
  const cols = { gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' };
  const maxW = phone ? undefined : matWidth(props.compact);

  return (
    <div className={`mat mx-auto w-full ${phone ? 'rounded-2xl p-1.5' : 'rounded-3xl p-2.5'}`} style={{ maxWidth: maxW }} aria-label="Duel field">
      <div className={`mat-half ${ho.art ? 'mat-field' : ''} p-1`} aria-label="Opponent's half">
        {ho.art && <img className="mat-art" src={ho.art} alt="" aria-hidden />}
        <div className={`grid ${gap}`} style={cols}>
          {pile(1, 'deck')}{[4, 3, 2, 1, 0].map((i) => zone(1, 'stz', i))}{pile(1, 'extra')}
          {pile(1, 'gy')}{[4, 3, 2, 1, 0].map((i) => zone(1, 'mmz', i))}{fieldZone(1)}
        </div>
      </div>
      <div className={`grid ${gap} px-1 ${phone ? 'py-1' : 'py-1.5'}`} style={cols}>
        {pile(1, 'banished')}<div />{emz(0)}
        <div className="flex items-center justify-center" aria-hidden>
          <div className={`flex items-center justify-center rounded-full ${phone ? 'h-7 w-7' : 'h-10 w-10'} ${s.turnPlayer === 0 ? 'bg-arcane-500/15 shadow-[0_0_0_1px_rgb(var(--arcane-400)/0.5)]' : 'bg-rival-500/15 shadow-[0_0_0_1px_rgb(var(--rival-400)/0.5)]'}`}>
            <svg viewBox="0 0 100 60" className={phone ? 'w-5' : 'w-7'}><g fill="none" stroke="rgb(var(--ore-400))" strokeWidth="5" strokeLinecap="round"><path d="M38 27C28 19 14 17 3 19M38 35C28 31 16 31 6 33" /><path d="M62 27C72 19 86 17 97 19M62 35C72 31 84 31 94 33" /></g><path d="M50 12L59 29L50 50L41 29Z" fill="rgb(var(--crystal-400))" /></svg>
          </div>
        </div>
        {emz(1)}<div />{pile(0, 'banished')}
      </div>
      <div className={`mat-half ${hm.art ? 'mat-field' : ''} p-1`} aria-label="Your half">
        {hm.art && <img className="mat-art" src={hm.art} alt="" aria-hidden />}
        <div className={`grid ${gap}`} style={cols}>
          {fieldZone(0)}{[0, 1, 2, 3, 4].map((i) => zone(0, 'mmz', i))}{pile(0, 'gy')}
          {pile(0, 'extra')}{[0, 1, 2, 3, 4].map((i) => zone(0, 'stz', i))}{pile(0, 'deck')}
        </div>
      </div>
    </div>
  );
}

/** A player's hand. Your cards slide in when drawn or added; a crowded hand overlaps like a fan. */
export function Hand(props: { state: GameState; player: PlayerId; selected?: string | null; hintUids?: string[]; onSelect?: (uid: string) => void; hidden?: boolean; size?: 'xs' | 'sm' | 'md' | 'lg'; actionable?: Map<string, 'act' | 'respond'>; fx?: FxFrame; emptyText?: string }) {
  const hand = props.state.players[props.player].hand;
  const hint = new Set(props.hintUids ?? []);
  const phone = useIsPhone();
  const size = props.size ?? (phone ? 'sm' : 'md');
  const crowded = hand.length > (phone ? 5 : 8);
  const overlap = crowded ? (size === 'md' ? '-ml-5' : size === 'sm' ? '-ml-3' : '-ml-2') : '';
  return (
    <div className={`flex items-end py-2 ${crowded ? '' : 'gap-2'} ${phone ? 'no-scrollbar overflow-x-auto px-2' : 'flex-wrap justify-center'} ${crowded && phone ? 'justify-start' : 'justify-center'}`} aria-label={props.player === 0 ? `Your hand, ${hand.length} cards` : `Opponent's hand, ${hand.length} cards`}>
      {hand.length === 0 && <div className="w-full py-3 text-center text-xs text-ink-400">{props.emptyText ?? (props.player === 0 ? 'Your hand is empty' : "Opponent's hand is empty")}</div>}
      {hand.map((u, i) => {
        const drawn = props.fx?.draw.has(u);
        const sel = props.selected === u;
        return (
          <div key={u} className={`relative shrink-0 transition-transform duration-200 ease-out ${i > 0 ? overlap : ''} ${drawn ? 'fx-draw' : ''} ${sel ? 'z-10 -translate-y-2' : ''}`} style={{ ['--i' as string]: drawn ? [...props.fx!.draw].indexOf(u) : 0 }}>
            <CardTile inst={props.state.cards[u]} faceDown={props.hidden} size={size} selected={sel} hint={hint.has(u)} onClick={props.onSelect ? () => props.onSelect!(u) : undefined} static={!props.onSelect} actionable={props.actionable?.get(u) ?? false} title={props.hidden ? 'Opponent card' : getCard(props.state.cards[u].cardId).name} />
          </div>
        );
      })}
    </div>
  );
}
