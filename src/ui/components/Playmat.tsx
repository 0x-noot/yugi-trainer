import { getCard } from '../../cards';
import type { GameState, PlayerId, CardInstance } from '../../engine/types';
import { CardTile } from './CardTile';
import { pointedZones } from '../../engine/state';
import { useIsPhone } from '../useMedia';

export interface PlaymatProps {
  state: GameState;
  selected?: string | null;
  hintUids?: string[];
  onSelect?: (uid: string) => void;
  onOpenPile?: (player: PlayerId, pile: 'gy' | 'banished' | 'extra' | 'deck') => void;
  compact?: boolean;
}

function Zone(props: { label?: string; kind?: 'emz' | 'pend' | 'normal'; uid: string | null; s: GameState; selected?: string | null; hint?: boolean; onSelect?: (uid: string) => void; pointed?: boolean }) {
  const inst = props.uid ? props.s.cards[props.uid] : null;
  const cls = props.kind === 'emz' ? 'zone-emz' : props.kind === 'pend' ? 'zone-pend' : '';
  return (
    <div className={`zone ${cls} ${props.pointed ? 'zone-pointed' : ''} ${props.hint && !inst ? 'zone-hint' : ''}`}>
      {inst ? <CardTile inst={inst} fill selected={props.selected === inst.uid} hint={props.hint} onClick={() => props.onSelect?.(inst.uid)} className="absolute inset-[3px] !h-auto !w-auto" /> : <span className="select-none px-1 text-center leading-tight">{props.label}</span>}
    </div>
  );
}
function Pile(props: { label: string; count: number; top?: CardInstance | null; faceUp?: boolean; onClick?: () => void; highlight?: boolean }) {
  return (
    <div role="button" tabIndex={0} onClick={props.onClick} onKeyDown={(e) => e.key === 'Enter' && props.onClick?.()} className={`zone cursor-pointer ${props.highlight ? 'zone-pointed' : ''} hover:bg-white/10`} title={props.label}>
      {props.top ? <CardTile inst={props.top} faceDown={!props.faceUp} fill static className="pointer-events-none absolute inset-[3px] !h-auto !w-auto" /> : <span className="px-1 text-center leading-tight">{props.label}</span>}
      <span className="absolute -right-1.5 -top-1.5 z-20 min-w-[22px] rounded-full bg-night-700 px-1.5 py-0.5 text-center text-2xs font-bold text-moon-100 shadow" style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.2)' }}>{props.count}</span>
      {props.top && <span className="absolute bottom-[3px] left-[3px] right-[3px] z-10 rounded-b-[5px] bg-black/70 py-0.5 text-center text-[9px] font-semibold uppercase tracking-wider text-moon-200">{props.label}</span>}
    </div>
  );
}
/** Phone: piles become a compact strip of buttons with counts. */
function PileStrip(props: { s: GameState; p: PlayerId; onOpenPile?: PlaymatProps['onOpenPile'] }) {
  const ps = props.s.players[props.p];
  const items: { k: 'deck' | 'extra' | 'gy' | 'banished'; label: string; n: number; hot?: boolean }[] = [
    { k: 'deck', label: 'Deck', n: ps.deck.length }, { k: 'extra', label: 'Extra', n: ps.extra.length, hot: ps.extra.some((u) => props.s.cards[u].faceUp) }, { k: 'gy', label: 'GY', n: ps.gy.length }, { k: 'banished', label: 'Banished', n: ps.banished.length },
  ];
  return (
    <div className="flex justify-center gap-1.5">
      {items.map((i) => <button key={i.k} onClick={() => props.onOpenPile?.(props.p, i.k)} className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold ${i.hot ? 'bg-sky-500/15 text-sky-100 ring-1 ring-sky-400/50' : 'bg-white/[0.06] text-moon-200 hairline'} active:scale-[0.96]`}><span>{i.label}</span><span className="rounded-full bg-night-700 px-1.5 text-2xs text-moon-100">{i.n}</span></button>)}
    </div>
  );
}

export function Playmat(props: PlaymatProps) {
  const { state: s, selected, onSelect } = props;
  const phone = useIsPhone();
  const hint = new Set(props.hintUids ?? []);
  const pointed = (p: PlayerId) => { const out = new Set<string>(); for (const u of [...s.players[p].mmz, ...s.emz]) if (u && s.cards[u].controller === p) for (const z of pointedZones(s, u)) out.add(`${z.zone}${z.index}`); return out; };
  const pm = pointed(0), po = pointed(1);
  const short = props.compact || phone;
  const zone = (p: PlayerId, kind: 'mmz' | 'stz', i: number) => {
    const ps = s.players[p];
    if (kind === 'stz' && (i === 0 || i === 4)) {
      const side = i === 0 ? 0 : 1; const pz = ps.pzone[side];
      return <Zone key={`${p}${kind}${i}`} kind="pend" label={pz ? undefined : short ? 'Pend' : 'Pendulum'} uid={pz ?? ps.stz[i]} s={s} selected={selected} hint={!!pz && hint.has(pz)} onSelect={onSelect} />;
    }
    const uid = kind === 'mmz' ? ps.mmz[i] : ps.stz[i];
    return <Zone key={`${p}${kind}${i}`} label={kind === 'mmz' ? (short ? `M${i + 1}` : `Monster ${i + 1}`) : short ? 'S/T' : 'Spell/Trap'} uid={uid} s={s} selected={selected} hint={!!uid && hint.has(uid)} onSelect={onSelect} pointed={kind === 'mmz' && (p === 0 ? pm : po).has(`mmz${i}`)} />;
  };
  const pile = (p: PlayerId, which: 'gy' | 'banished' | 'extra' | 'deck') => {
    const ps = s.players[p]; const list = ps[which];
    const top = list.length ? s.cards[which === 'deck' || which === 'extra' ? list[0] : list[list.length - 1]] : null;
    const faceUp = which === 'gy' || which === 'banished' || (which === 'extra' && !!top?.faceUp);
    return <Pile label={which === 'gy' ? 'GY' : which === 'banished' ? 'Banished' : which === 'extra' ? 'Extra' : 'Deck'} count={list.length} top={top} faceUp={faceUp} onClick={() => props.onOpenPile?.(p, which)} highlight={which === 'extra' && list.some((u) => s.cards[u].faceUp)} />;
  };
  const emz = (i: number) => { const uid = s.emz[i]; return <Zone kind="emz" label={`EMZ ${i === 0 ? 'L' : 'R'}`} uid={uid} s={s} selected={selected} hint={!!uid && hint.has(uid)} onSelect={onSelect} pointed={!uid && pm.has(`emz${i}`)} />; };
  const fieldZone = (p: PlayerId) => <Zone label="Field" uid={s.players[p].field} s={s} selected={selected} onSelect={onSelect} />;
  const empty = <div />;

  if (phone) {
    // 5 columns, piles as strips, Field Zone folded into the strips (rarely used by this deck).
    return (
      <div className="mat w-full rounded-2xl p-2">
        <PileStrip s={s} p={1} onOpenPile={props.onOpenPile} />
        <div className="mt-2 grid grid-cols-5 gap-1.5">{[4, 3, 2, 1, 0].map((i) => zone(1, 'stz', i))}{[4, 3, 2, 1, 0].map((i) => zone(1, 'mmz', i))}</div>
        <div className="my-2 grid grid-cols-5 gap-1.5">{empty}{emz(0)}<div className="flex items-center justify-center"><div className="h-8 w-8 rounded-full bg-[radial-gradient(circle_at_35%_35%,#f6f4ff,#8f5cf7_70%)] opacity-60 shadow-glow" /></div>{emz(1)}{empty}</div>
        <div className="grid grid-cols-5 gap-1.5">{[0, 1, 2, 3, 4].map((i) => zone(0, 'mmz', i))}{[0, 1, 2, 3, 4].map((i) => zone(0, 'stz', i))}</div>
        <div className="mt-2"><PileStrip s={s} p={0} onOpenPile={props.onOpenPile} /></div>
      </div>
    );
  }
  const w = props.compact ? 66 : 84;
  return (
    <div className="mat mx-auto w-fit max-w-full overflow-x-auto rounded-3xl p-3">
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(7, ${w}px)`, gridAutoRows: `${Math.round(w * 1.4)}px` }}>
        {pile(1, 'deck')}{[4, 3, 2, 1, 0].map((i) => zone(1, 'stz', i))}{pile(1, 'extra')}
        {pile(1, 'gy')}{[4, 3, 2, 1, 0].map((i) => zone(1, 'mmz', i))}{fieldZone(1)}
        {pile(0, 'banished')}{empty}{emz(0)}<div className="flex items-center justify-center"><div className="h-10 w-10 rounded-full bg-[radial-gradient(circle_at_35%_35%,#f6f4ff,#8f5cf7_70%)] opacity-60 shadow-glow" /></div>{emz(1)}{empty}{pile(1, 'banished')}
        {fieldZone(0)}{[0, 1, 2, 3, 4].map((i) => zone(0, 'mmz', i))}{pile(0, 'gy')}
        {pile(0, 'extra')}{[0, 1, 2, 3, 4].map((i) => zone(0, 'stz', i))}{pile(0, 'deck')}
      </div>
    </div>
  );
}

export function Hand(props: { state: GameState; player: PlayerId; selected?: string | null; hintUids?: string[]; onSelect?: (uid: string) => void; hidden?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  const hand = props.state.players[props.player].hand;
  const hint = new Set(props.hintUids ?? []);
  const phone = useIsPhone();
  return (
    <div className={`flex items-end gap-2 py-2 ${phone ? 'overflow-x-auto px-1 scrollbar-thin' : 'flex-wrap justify-center'}`}>
      {hand.length === 0 && <div className="w-full text-center text-xs text-moon-500">{props.player === 0 ? 'Your hand is empty' : "Opponent's hand is empty"}</div>}
      {hand.map((u, i) => <div key={u} className="rise shrink-0" style={{ ['--i' as string]: i }}><CardTile inst={props.state.cards[u]} faceDown={props.hidden} size={props.size ?? 'md'} selected={props.selected === u} hint={hint.has(u)} onClick={() => props.onSelect?.(u)} title={props.hidden ? 'Opponent card' : getCard(props.state.cards[u].cardId).name} /></div>)}
    </div>
  );
}
