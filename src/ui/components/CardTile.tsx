import { useState } from 'react';
import { getCard, hasCard } from '../../cards';
import type { CardData } from '../../cards/types';
import type { CardInstance } from '../../engine/types';
import { getCardImageUrl, cardArt } from '../../cards/images';
import { useStore } from '../store';

export function cardClass(d: CardData): string {
  if (d.cardType === 'spell') return 'card-spell';
  if (d.cardType === 'trap') return 'card-trap';
  if (d.isPendulum) return 'card-pendulum';
  if (d.monsterKind === 'fusion') return 'card-fusion';
  if (d.monsterKind === 'xyz') return 'card-xyz';
  if (d.monsterKind === 'link') return 'card-link';
  return 'card-effect';
}
export function shortName(name: string): string {
  return name.replace(/^Brotherhood of the Fire Fist - /, '').replace(/^Fire Formation - /, '').replace(' & Joyous Spring', '').replace(', the Primal Being', '').replace('Infinite Impermanence', 'Imperm').replace('Number 41: Bagooska the Terribly Tired Tapir', 'Bagooska').replace('Number 60: Dugares the Timeless', 'Dugares');
}
export function statLine(d: CardData): string {
  if (d.cardType === 'spell') return `${cap(d.spellKind ?? 'normal')} Spell`;
  if (d.cardType === 'trap') return `${cap(d.trapKind ?? 'normal')} Trap`;
  if (d.monsterKind === 'xyz') return `Rank ${d.rank} · ${d.atk}/${d.def}`;
  if (d.monsterKind === 'link') return `LINK-${d.linkRating} · ${d.atk}`;
  return `Lv${d.level}${d.scale !== undefined ? ` · ◆${d.scale}` : ''} · ${d.atk}/${d.def}`;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const SIZES = { xs: 'w-11', sm: 'w-16', md: 'w-24', lg: 'w-36', xl: 'w-52' } as const;

export function CardTile(props: { cardId?: string; inst?: CardInstance; faceDown?: boolean; size?: keyof typeof SIZES; selected?: boolean; hint?: boolean; onClick?: () => void; badge?: string; className?: string; title?: string; fill?: boolean; static?: boolean }) {
  const { inst } = props;
  const template = useStore((s) => s.settings.imageTemplate);
  const [broken, setBroken] = useState(false);
  const id = props.cardId ?? inst?.cardId;
  const faceDown = props.faceDown ?? (inst ? !inst.faceUp && (inst.loc.zone === 'mmz' || inst.loc.zone === 'emz' || inst.loc.zone === 'stz' || inst.loc.zone === 'deck' || inst.loc.zone === 'extra') : false);
  const size = props.size ?? 'md';
  const sz = props.fill ? 'w-full h-full' : SIZES[size];
  if (!id || !hasCard(id)) return <div className={`${sz} aspect-[5/7]`} />;
  const d = getCard(id);
  const img = !broken ? getCardImageUrl(d, template) : null;
  const negated = inst?.negated;
  const defense = inst?.position === 'defense';
  const treated = inst?.treatedAsName && inst.treatedAsName !== d.name;
  const textSize = size === 'xs' ? 'text-[7px]' : size === 'sm' ? 'text-[8px]' : size === 'md' ? 'text-[10px]' : 'text-xs';
  const Tag: 'button' | 'div' = props.static ? 'div' : 'button';
  return (
    <Tag {...(props.static ? {} : { type: 'button' as const })} onClick={props.onClick} title={props.title ?? d.name} className={`card-btn block ${sz} ${props.fill ? '' : 'aspect-[5/7] shrink-0'} ${defense ? 'card-defense' : ''} ${props.selected ? 'card-selected' : ''} ${props.hint ? 'card-hint' : ''} ${negated ? 'card-negated' : ''} ${props.className ?? ''}`}>
      <div className={`card-tile ${faceDown ? 'card-back' : cardClass(d)}`}>
        {faceDown ? (
          <div className="flex h-full items-center justify-center"><div className="h-2/5 w-3/5 rounded-full border border-luna-300/40 bg-luna-500/20" /></div>
        ) : img ? (
          <img src={img} alt={d.name} className="card-face h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} draggable={false} />
        ) : (
          <>
            <div className={`px-1 pt-1 font-semibold leading-tight text-moon-100 ${textSize}`}>{shortName(d.name)}</div>
            <div className={`mt-auto px-1 pb-1 text-moon-300/90 ${textSize}`}>{statLine(d)}</div>
          </>
        )}
        {treated && !faceDown && <div className="absolute inset-x-0 bottom-0 bg-luna-600/90 px-1 py-0.5 text-center text-[9px] font-bold leading-tight text-white">as {shortName(inst!.treatedAsName!)}</div>}
        {inst && inst.materials.length > 0 && <div className="absolute -bottom-1 -right-1 z-10 rounded-full bg-gold-400 px-1.5 text-[10px] font-bold text-night-900 shadow">{inst.materials.length}</div>}
        {negated && <div className="absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 bg-rose-600/90 py-0.5 text-center text-[9px] font-bold uppercase tracking-wider text-white">Negated</div>}
        {props.badge && <div className="absolute left-0 top-0 z-10 rounded-br-md bg-luna-500 px-1.5 py-0.5 text-[9px] font-bold text-white">{props.badge}</div>}
      </div>
    </Tag>
  );
}

/** Cropped card artwork used as decorative background (never for rules). */
export function CardArt(props: { cardId: string; className?: string; fade?: boolean; opacity?: number }) {
  if (!hasCard(props.cardId)) return null;
  const d = getCard(props.cardId);
  return <img src={cardArt(d)} alt="" aria-hidden className={`pointer-events-none select-none object-cover ${props.fade ? 'art-fade' : ''} ${props.className ?? ''}`} style={{ opacity: props.opacity ?? 0.5 }} draggable={false} />;
}
