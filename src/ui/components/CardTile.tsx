import { useState, type ReactNode } from 'react';
import { getCard, hasCard } from '../../cards';
import type { CardData } from '../../cards/types';
import type { CardInstance } from '../../engine/types';
import { getCardImageUrl, cardArt } from '../../cards/images';
import { useStore, DEFAULT_IMAGE_TEMPLATE } from '../store';

/** Background class of a card's frame color (also the text-only fallback). */
export function cardClass(d: CardData): string {
  if (d.cardType === 'spell') return 'card-spell';
  if (d.cardType === 'trap') return 'card-trap';
  if (d.isPendulum) return 'card-pendulum';
  switch (d.monsterKind) {
    case 'fusion': return 'card-fusion';
    case 'xyz': return 'card-xyz';
    case 'link': return 'card-link';
    case 'synchro': return 'card-synchro';
    case 'ritual': return 'card-ritual';
    case 'token': return 'card-token';
    case 'normal': return 'card-normal';
    default: return 'card-effect';
  }
}
export function shortName(name: string): string {
  return name.replace(', the Primal Being', '').replace('Infinite Impermanence', 'Imperm').replace('Number 41: Bagooska the Terribly Tired Tapir', 'Bagooska').replace('Number 60: Dugares the Timeless', 'Dugares').replace(' - Soldier of Light and Darkness', '').replace('Ash Blossom & Joyous Spring', 'Ash Blossom');
}
export function statLine(d: CardData): string {
  if (d.cardType === 'spell') return `${cap(d.spellKind ?? 'normal')} Spell`;
  if (d.cardType === 'trap') return `${cap(d.trapKind ?? 'normal')} Trap`;
  if (d.monsterKind === 'xyz') return `Rank ${d.rank} · ${d.atk}/${d.def}`;
  if (d.monsterKind === 'link') return `LINK-${d.linkRating} · ${d.atk}`;
  return `Lv${d.level}${d.scale !== undefined ? ` · ◆${d.scale}` : ''} · ${d.atk}/${d.def}`;
}
/** The type line of a card as printed: "[Spellcaster / Effect]", "Continuous Trap", etc. */
export function typeLine(d: CardData): string {
  if (d.cardType !== 'monster') return statLine(d);
  const kind = d.monsterKind === 'effect' ? 'Effect' : cap(d.monsterKind ?? 'effect');
  return `${d.attribute ?? ''} · ${d.monsterType ?? ''} / ${d.isPendulum ? 'Pendulum / ' : ''}${d.isTuner ? 'Tuner / ' : ''}${kind}`.replace(/^ · /, '');
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const SIZES = { xs: 'w-11', sm: 'w-16', md: 'w-24', lg: 'w-36', xl: 'w-52' } as const;

export interface CardTileProps {
  cardId?: string;
  inst?: CardInstance;
  faceDown?: boolean;
  size?: keyof typeof SIZES;
  selected?: boolean;
  hint?: boolean;
  onClick?: () => void;
  badge?: string;
  className?: string;
  title?: string;
  /** Fill the parent (zones) instead of a fixed width. */
  fill?: boolean;
  /** Render as a non-interactive <div>. */
  static?: boolean;
  /** 'full' = the whole card scan (hand, lists, dialogs). 'field' = artwork in a colored frame + stat plate (the mat). */
  variant?: 'full' | 'field';
  /** Current stats for field monsters (the plate turns green/red when modified). */
  stats?: { atk: number; def: number; baseAtk?: number; baseDef?: number };
  /** Glow: the card has a legal action ('act') or can respond in the current window ('respond'). */
  actionable?: 'act' | 'respond' | false;
  /** Chain Link number while this card's effect is on the Chain. */
  chainLink?: number;
  /** "Would be Summoned" (Summon-negation window). */
  summoning?: boolean;
  /** Face-down Spell/Trap Set this turn that cannot be activated yet. */
  setThisTurn?: boolean;
  /** Your own face-down card: show its artwork through the back (you know what you Set). */
  peek?: boolean;
  /** Extra overlay content (animations, stamps). */
  children?: ReactNode;
  ariaLabel?: string;
}

export function CardTile(props: CardTileProps) {
  const { inst } = props;
  const template = useStore((s) => s.settings.imageTemplate);
  const [broken, setBroken] = useState(false);
  const id = props.cardId ?? inst?.cardId;
  const faceDown = props.faceDown ?? (inst ? !inst.faceUp && (inst.loc.zone === 'mmz' || inst.loc.zone === 'emz' || inst.loc.zone === 'stz' || inst.loc.zone === 'deck' || inst.loc.zone === 'extra' || inst.loc.zone === 'field') : false);
  const size = props.size ?? 'md';
  const sz = props.fill ? 'w-full h-full' : SIZES[size];
  if (!id || !hasCard(id)) return <div className={`${sz} aspect-[5/7]`} />;
  const d = getCard(id);
  const field = props.variant === 'field';
  const customTemplate = !!template && template !== DEFAULT_IMAGE_TEMPLATE && template !== 'none';
  const img = broken || template === 'none' ? null : field && !customTemplate ? cardArt(d) : getCardImageUrl(d, template);
  const negated = !!inst?.negated;
  const defense = inst?.position === 'defense';
  const treated = inst?.treatedAsName && inst.treatedAsName !== d.name;
  const trapMon = !!inst?.trapMonster && (inst.loc.zone === 'mmz' || inst.loc.zone === 'emz');
  const small = size === 'xs' || size === 'sm';
  const textSize = size === 'xs' ? 'text-[7px]' : size === 'sm' ? 'text-[8px]' : size === 'md' ? 'text-[10px]' : 'text-xs';
  const Tag: 'button' | 'div' = props.static ? 'div' : 'button';
  const hidden = faceDown && !props.peek;
  const label = props.ariaLabel ?? (hidden && inst?.controller !== 0 ? 'Face-down card' : `${d.name}${faceDown ? ', Set face-down' : ''}${defense ? ', Defense Position' : ''}${negated ? ', negated' : ''}${trapMon ? ', Trap Monster' : ''}`);
  const frame = trapMon ? 'card-trap' : cardClass(d);
  const showStats = field && !faceDown && props.stats && (d.cardType === 'monster' || trapMon);
  const atkCls = props.stats && props.stats.baseAtk !== undefined ? (props.stats.atk > props.stats.baseAtk ? 'stat-up' : props.stats.atk < props.stats.baseAtk ? 'stat-down' : '') : '';
  const defCls = props.stats && props.stats.baseDef !== undefined ? (props.stats.def > props.stats.baseDef ? 'stat-up' : props.stats.def < props.stats.baseDef ? 'stat-down' : '') : '';
  const glow = props.actionable === 'respond' ? 'card-respond' : props.actionable === 'act' ? 'card-actionable' : '';
  return (
    <Tag {...(props.static ? {} : { type: 'button' as const, 'aria-pressed': props.selected ? true : undefined })} onClick={props.onClick} title={props.title ?? (hidden && inst?.controller !== 0 ? 'Face-down card' : d.name)} aria-label={props.static ? undefined : label}
      style={{ containerType: 'inline-size' }} className={`card-btn block ${props.fill ? '' : 'relative'} ${sz} ${props.fill ? '' : 'aspect-[5/7] shrink-0'} ${props.selected ? 'card-selected' : ''} ${props.hint ? 'card-hint' : ''} ${glow} ${negated ? 'card-negated' : ''} ${trapMon ? 'card-trapmon' : ''} ${props.summoning ? 'card-summoning' : ''} ${props.className ?? ''}`}>
      <div className={`card-rot h-full w-full ${defense ? 'card-defense' : ''}`}>
        <div className={`card-tile ${faceDown ? 'card-back' : field ? `${frame} card-frame` : cardClass(d)}`}>
          {faceDown ? (
            props.peek && img ? <div className="absolute inset-[22%_18%] overflow-hidden rounded-[3px] opacity-80 shadow-[0_0_0_1px_rgb(219_175_76/0.7)]"><img src={field ? img : cardArt(d)} alt="" className="card-face h-full w-full object-cover" draggable={false} onError={() => setBroken(true)} /></div> : null
          ) : img ? (
            <img src={img} alt={props.static ? d.name : ''} className={`card-face card-art h-full w-full object-cover ${field ? '' : ''}`} loading="lazy" onError={() => setBroken(true)} draggable={false} />
          ) : (
            <div className="card-face flex h-full flex-col">
              <div className={`px-1 pt-1 font-semibold leading-tight text-[#fff] ${textSize}`}>{shortName(d.name)}</div>
              <div className={`mt-auto px-1 pb-1 text-[#fff]/80 ${textSize}`}>{statLine(d)}</div>
            </div>
          )}
          {treated && !faceDown && !small && <div className="absolute inset-x-0 top-0 z-10 truncate bg-gold-500/90 px-1 py-px text-center text-[8px] font-bold leading-tight text-[#1a1305]" style={{ fontSize: 'clamp(6px, 12cqw, 9px)' }}>{shortName(inst!.treatedAsName!)}</div>}
          {negated && <div className="absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 bg-rose-600/90 py-px text-center font-bold uppercase tracking-wider text-[#fff]" style={{ fontSize: 'clamp(6px, 13cqw, 9px)' }}>Negated</div>}
          {props.badge && <div className="absolute left-0 top-0 z-10 rounded-br-md bg-lapis-500 px-1.5 py-0.5 text-[9px] font-bold text-on-accent">{props.badge}</div>}
          {props.setThisTurn && <div className="absolute bottom-[6%] left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/60 p-[2px] text-[#f0d79a]" title="Set this turn: cannot be activated until your opponent's turn / next turn"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" /></svg></div>}
        </div>
      </div>
      {showStats && (
        <div className={`stat-plate ${defense ? 'stat-plate-def' : ''}`} style={{ fontSize: 'clamp(7px, 18cqw, 13px)' }} aria-hidden>
          {defense ? <><span className="opacity-60">{props.stats!.atk}</span><span className="opacity-50">/</span><span className={defCls}>{props.stats!.def}</span></> : <span className={atkCls}>{props.stats!.atk}</span>}
        </div>
      )}
      {trapMon && !small && <span className="badge-dot -left-1 -top-1 bg-[#b0386f] px-1 py-[2px] text-[7px] tracking-wider text-[#fff]" title="Trap Monster: a monster that is still a Trap Card">TRAP</span>}
      {inst && inst.materials.length > 0 && <span className="badge-dot -right-1 -top-1 h-4 min-w-[16px] bg-gold-400 px-1 text-[9px] text-[#1a1305]" title={`${inst.materials.length} material(s) attached`}>{inst.materials.length}</span>}
      {inst?.counters && Object.entries(inst.counters).filter(([, n]) => n > 0).slice(0, 1).map(([k, n]) => <span key={k} className="badge-dot -bottom-1 -right-1 h-4 min-w-[16px] bg-sky-500 px-1 text-[9px] text-[#fff]" title={`${k}: ${n}`}>{n}</span>)}
      {props.chainLink !== undefined && <span className="badge-dot -left-1.5 top-1/3 h-5 min-w-[20px] bg-gold-400 px-1 text-[9px] text-[#1a1305] fx-link-in" title={`Chain Link ${props.chainLink}`}>{props.chainLink}</span>}
      {props.children}
    </Tag>
  );
}

/** Cropped card artwork used as decorative background (never for rules). */
export function CardArt(props: { cardId: string; className?: string; fade?: boolean; opacity?: number }) {
  if (!hasCard(props.cardId)) return null;
  const d = getCard(props.cardId);
  return <img src={cardArt(d)} alt="" aria-hidden className={`pointer-events-none select-none object-cover ${props.fade ? 'art-fade' : ''} ${props.className ?? ''}`} style={{ opacity: props.opacity ?? 0.5 }} draggable={false} />;
}
