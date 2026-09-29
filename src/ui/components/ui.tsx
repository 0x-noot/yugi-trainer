/**
 * Shared UI primitives (docs/DESIGN.md → Components). Screens compose these instead of re-styling by hand:
 * PageHeader · Section · ArtTile · EmptyState · LoadingState · ErrorState · ErrorBoundary · Segmented · Toggle ·
 * Track · Ring · Stat · BackLink · Dialog · ConfirmDialog.
 */
import { Component, useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CardArt } from './CardTile';
import { Icon, type IconName } from './Icon';
import { href } from '../router';

/** Screen title block. With `art`, becomes a hero with the card's artwork fading in on the right. */
/**
 * Display titles (Marcellus) with their numbers in Plex: Marcellus draws "1" like "I" and "0" like "O" ("Round 1",
 * "Locals #652", "0–2"). Strings only; other nodes are returned unchanged.
 */
export function numerals(title: ReactNode): ReactNode {
  if (typeof title !== 'string' || !/\d/.test(title)) return title;
  return title.split(/(\d[\d,.]*)/).map((part, i) => (/^\d/.test(part) ? <span key={i} className="font-num">{part}</span> : part));
}

export function PageHeader(props: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; art?: string; actions?: ReactNode; children?: ReactNode; compact?: boolean; className?: string }) {
  if (!props.art) {
    return (
      <header className={`rise ${props.className ?? ''}`}>
        {props.eyebrow && <div className="eyebrow">{props.eyebrow}</div>}
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <h1 className={`font-display ${props.compact ? 'text-2xl' : 'text-3xl sm:text-[2.125rem]'} leading-tight text-ink-100`}>{numerals(props.title)}</h1>
          {props.actions && <div className="flex flex-wrap gap-2">{props.actions}</div>}
        </div>
        {props.subtitle && <p className="mt-2 max-w-2xl text-base text-ink-300">{props.subtitle}</p>}
        {props.children}
      </header>
    );
  }
  return (
    <header className={`panel-strong relative overflow-hidden rise ${props.className ?? ''}`}>
      <CardArt cardId={props.art} className="absolute inset-y-0 right-0 h-full w-[62%] sm:w-1/2" opacity={0.62} fade />
      <div className="hero-scrim absolute inset-0" />
      <div className={`relative ${props.compact ? 'p-5' : 'p-6 sm:p-8'}`}>
        {props.eyebrow && <div className="eyebrow">{props.eyebrow}</div>}
        <h1 className={`mt-1.5 max-w-xl font-display ${props.compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-[2.5rem]'} leading-[1.1] text-ink-100`}>{numerals(props.title)}</h1>
        {props.subtitle && <p className="mt-2 max-w-xl text-base text-ink-200">{props.subtitle}</p>}
        {props.children}
        {props.actions && <div className="mt-5 flex flex-wrap gap-2">{props.actions}</div>}
      </div>
    </header>
  );
}

export function Section(props: { title?: ReactNode; eyebrow?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={props.className} id={props.id}>
      {(props.title || props.eyebrow || props.action) && (
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            {props.eyebrow && <div className="eyebrow">{props.eyebrow}</div>}
            {props.title && <h2 className="font-display text-xl text-ink-100 sm:text-2xl">{numerals(props.title)}</h2>}
          </div>
          {props.action}
        </div>
      )}
      {props.children}
    </section>
  );
}

/** A pressable tile with card art on the right: navigation cards, modes, matchups, puzzles. */
export function ArtTile(props: { title: ReactNode; sub?: ReactNode; art?: string; href?: string; onClick?: () => void; i?: number; meta?: ReactNode; badge?: ReactNode; minH?: string; disabled?: boolean; className?: string; ariaLabel?: string; /** A choice tile that is currently chosen (arcane ring + check; aria-pressed). */ selected?: boolean }) {
  const body = (
    <>
      {props.art && <CardArt cardId={props.art} className="absolute inset-y-0 right-0 h-full w-1/2 transition-transform duration-500 ease-out group-hover:scale-[1.04]" opacity={0.5} />}
      <div className="tile-scrim absolute inset-0" />
      <div className="relative flex h-full flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="font-display text-lg leading-snug text-ink-100">{props.title}</div>
          <span className="flex shrink-0 items-center gap-1.5">{props.badge}{props.selected && <span className="flex h-6 w-6 items-center justify-center rounded-full bg-arcane-500 text-on-accent" aria-hidden><Icon name="check" size={14} strokeWidth={2.6} /></span>}</span>
        </div>
        {props.sub && <div className="mt-1 max-w-[70%] text-sm leading-snug text-ink-300">{props.sub}</div>}
        {props.meta && <div className="mt-auto pt-3">{props.meta}</div>}
      </div>
    </>
  );
  const cls = `tile group rise block p-4 ${props.minH ?? 'min-h-[8rem]'} ${props.disabled ? 'pointer-events-none opacity-60' : ''} ${props.selected ? '![box-shadow:0_0_0_2px_rgb(var(--arcane-400)),var(--shadow-2)]' : ''} ${props.className ?? ''}`;
  const style = { ['--i' as string]: props.i ?? 0 };
  if (props.href) return <a href={props.href} className={cls} style={style} aria-label={props.ariaLabel}>{body}</a>;
  return <button type="button" onClick={props.onClick} className={`${cls} w-full`} style={style} disabled={props.disabled} aria-label={props.ariaLabel} aria-pressed={props.selected === undefined ? undefined : props.selected}>{body}</button>;
}

export function EmptyState(props: { icon?: IconName; title: ReactNode; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={`panel flex flex-col items-center px-6 py-10 text-center ${props.className ?? ''}`}>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-crystal-400"><Icon name={props.icon ?? 'ankh'} size={24} /></span>
      <div className="mt-3 font-display text-lg text-ink-100">{props.title}</div>
      {props.body && <p className="mt-1 max-w-sm text-sm text-ink-300">{props.body}</p>}
      {props.action && <div className="mt-4">{props.action}</div>}
    </div>
  );
}

export function Spinner(props: { size?: number; className?: string }) {
  const s = props.size ?? 20;
  return <svg width={s} height={s} viewBox="0 0 24 24" className={`spin ${props.className ?? ''}`} aria-hidden><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" /><path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
}
export function LoadingState(props: { label?: string; className?: string }) {
  return <div className={`flex items-center justify-center gap-3 py-10 text-sm text-ink-300 ${props.className ?? ''}`} role="status"><Spinner className="text-arcane-300" />{props.label ?? 'Loading…'}</div>;
}

export function ErrorState(props: { title?: string; detail?: string; onRetry?: () => void }) {
  return (
    <div className="panel mx-auto max-w-xl p-6 text-center" role="alert">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-300"><Icon name="alert" size={24} /></span>
      <div className="mt-3 font-display text-xl text-ink-100">{props.title ?? 'Something went wrong on this screen'}</div>
      <p className="mt-1 text-sm text-ink-300">Your progress is safe. Try again, or head back to the flight plan.</p>
      {props.detail && <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-white/[0.04] p-3 text-left text-xs text-ink-300 hairline">{props.detail}</pre>}
      <div className="mt-4 flex justify-center gap-2">{props.onRetry && <button className="btn-primary" onClick={props.onRetry}><Icon name="refresh" />Try again</button>}<a className="btn-ghost" href={href('home')}>Home</a></div>
    </div>
  );
}

/** Catches render errors of one screen so the shell (nav) stays usable. Reset by changing `resetKey` (the route). */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidUpdate(prev: { resetKey?: string }) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  componentDidCatch(error: Error) { console.error('[screen error]', error); }
  render() {
    if (this.state.error) return <ErrorState detail={this.state.error.message} onRetry={() => this.setState({ error: null })} />;
    return this.props.children;
  }
}

/** Single-choice segmented control / filter chips (radio semantics). */
export function Segmented<T extends string | number>(props: { value: T; options: { value: T; label: ReactNode; title?: string; count?: number }[]; onChange: (v: T) => void; label?: string; size?: 'sm' | 'md'; scroll?: boolean; tone?: 'arcane' | 'ore' }) {
  const on = props.tone === 'ore' ? 'bg-ore-400/15 text-ore-200 shadow-[0_0_0_1px_rgb(var(--ore-400)/0.55)]' : 'bg-arcane-500/15 text-arcane-200 shadow-[0_0_0_1px_rgb(var(--arcane-400)/0.6)]';
  return (
    <div role="radiogroup" aria-label={props.label} className={`flex gap-1.5 ${props.scroll ? 'no-scrollbar -mx-3 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:px-0' : 'flex-wrap'}`}>
      {props.options.map((o) => {
        const sel = o.value === props.value;
        return (
          <button key={String(o.value)} role="radio" aria-checked={sel} title={o.title} onClick={() => props.onChange(o.value)}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-[background-color,box-shadow,color] duration-150 active:scale-[0.96] ${props.size === 'sm' ? 'min-h-[32px] px-3 text-xs' : 'min-h-[36px] px-3.5 text-sm'} ${sel ? on : 'bg-white/[0.04] text-ink-300 shadow-[0_0_0_1px_var(--hairline-strong)] hover:bg-white/[0.08] hover:text-ink-100'}`}>
            {o.label}{o.count !== undefined && <span className={`tabular-nums ${sel ? 'opacity-80' : 'text-ink-500'}`}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Switch with a visible label; the whole row is the hit area. */
export function Toggle(props: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-4 ${props.disabled ? 'opacity-50' : ''}`}>
      <span className="min-w-0"><span className="block text-base text-ink-100">{props.label}</span>{props.description && <span className="block text-sm text-ink-400">{props.description}</span>}</span>
      <span className="relative inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" checked={props.checked} disabled={props.disabled} onChange={(e) => props.onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-white/[0.12] shadow-[inset_0_0_0_1px_var(--hairline-strong)] transition-colors duration-200 peer-checked:bg-arcane-500 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[rgb(var(--focus))]" />
        <span className="pointer-events-none absolute left-1 top-1 h-5 w-5 rounded-full bg-[#fff] shadow transition-transform duration-200 ease-out peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function Track(props: { value: number; tone?: 'arcane' | 'ore' | 'good' | 'sky'; className?: string; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, props.value)) * 100);
  const bar = props.tone === 'ore' ? 'bg-gradient-to-r from-ore-500 to-ore-300' : props.tone === 'good' ? 'bg-emerald-500' : props.tone === 'sky' ? 'bg-gradient-to-r from-sky-600 to-sky-400' : 'bg-gradient-to-r from-arcane-600 to-arcane-400';
  return <div className={`track ${props.className ?? ''}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={props.label}><span className={bar} style={{ width: `${pct}%` }} /></div>;
}

export function Ring(props: { value: number; size?: number; stroke?: number; children?: ReactNode; tone?: 'ore' | 'arcane'; label?: string }) {
  const size = props.size ?? 96, sw = props.stroke ?? 6, r = (size - sw) / 2, c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, props.value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={props.label}>
      <svg viewBox={`0 0 ${size} ${size}`} className="ring-progress" width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(var(--white) / 0.1)" strokeWidth={sw} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={props.tone === 'arcane' ? 'rgb(var(--arcane-400))' : 'rgb(var(--ore-400))'} strokeWidth={sw} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset 700ms var(--ease-out)' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{props.children}</div>
    </div>
  );
}

export function Stat(props: { label: ReactNode; value: ReactNode; hint?: ReactNode; tone?: 'ore' | 'arcane' | 'good' | 'bad' }) {
  const tone = props.tone === 'ore' ? 'text-ore-300' : props.tone === 'arcane' ? 'text-arcane-200' : props.tone === 'good' ? 'text-emerald-300' : props.tone === 'bad' ? 'text-rose-300' : 'text-ink-100';
  return <div className="panel-inset p-4"><div className="label">{props.label}</div><div className={`mt-1 font-num text-2xl ${tone}`}>{props.value}</div>{props.hint && <div className="mt-0.5 text-xs text-ink-400">{props.hint}</div>}</div>;
}

export function BackLink(props: { to: string; params?: Record<string, string>; label: string; onClick?: () => void }) {
  const cls = 'inline-flex min-h-[40px] items-center gap-1 rounded-lg pr-2 text-sm font-medium text-arcane-300 hover:text-arcane-200';
  if (props.onClick) return <button className={cls} onClick={props.onClick}><Icon name="chevron-left" size={16} />{props.label}</button>;
  return <a className={cls} href={href(props.to, props.params)}><Icon name="chevron-left" size={16} />{props.label}</a>;
}

let openDialogs = 0;
const dialogStack: number[] = [];
let dialogSeq = 0;
/**
 * Modal dialog. Centered on tablet/desktop, a bottom sheet on phones. Escape and the scrim close it (unless
 * `dismissable={false}`); focus moves into the dialog and returns to the trigger on close. Rendered in a portal.
 */
export function Dialog(props: { onClose?: () => void; title?: ReactNode; eyebrow?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'; dismissable?: boolean; headerAside?: ReactNode; bodyClassName?: string; z?: number; ariaLabel?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const dismissable = props.dismissable !== false && !!props.onClose;
  const onClose = useRef(props.onClose); onClose.current = props.onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const id = ++dialogSeq;
    dialogStack.push(id);
    ref.current?.focus({ preventScroll: true });
    openDialogs++;
    document.body.style.overflow = 'hidden';
    // Escape closes only the top-most dialog
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && dismissable && dialogStack[dialogStack.length - 1] === id) { e.stopPropagation(); onClose.current?.(); } };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); const k = dialogStack.indexOf(id); if (k >= 0) dialogStack.splice(k, 1); openDialogs--; if (!openDialogs) document.body.style.overflow = ''; prev?.focus?.({ preventScroll: true }); };
  }, [dismissable]);
  const w = props.size === 'sm' ? 'sm:max-w-md' : props.size === 'lg' ? 'sm:max-w-3xl' : props.size === 'xl' ? 'sm:max-w-5xl' : 'sm:max-w-xl';
  return createPortal(
    <div className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-4" style={{ zIndex: props.z ?? 60 }} role="presentation">
      <div className="fade-in absolute inset-0" style={{ background: 'var(--scrim)' }} onClick={() => dismissable && props.onClose?.()} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={props.title ? titleId : undefined} aria-label={props.title ? undefined : props.ariaLabel}
        className={`panel-strong dialog-in relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-b-none rounded-t-3xl outline-none sm:max-h-[88vh] sm:rounded-3xl ${w}`}>
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-white/20 sm:hidden" aria-hidden />
        {(props.title || props.eyebrow || props.onClose) && (
          <div className="flex shrink-0 items-start justify-between gap-3 px-5 pb-3 pt-3 sm:pt-5">
            <div className="min-w-0">
              {props.eyebrow && <div className="eyebrow">{props.eyebrow}</div>}
              {props.title && <h2 id={titleId} className="mt-0.5 font-display text-xl leading-snug text-ink-100 sm:text-2xl">{props.title}</h2>}
            </div>
            <div className="flex shrink-0 items-center gap-1">{props.headerAside}{props.onClose && dismissable && <button className="btn-quiet btn-icon -mr-2 -mt-1" onClick={props.onClose} aria-label="Close"><Icon name="x" size={20} /></button>}</div>
          </div>
        )}
        <div className={`scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5 ${props.bodyClassName ?? ''}`}>{props.children}</div>
        {props.footer && <div className="safe-bottom flex shrink-0 flex-wrap items-center justify-end gap-2 px-5 py-3" style={{ boxShadow: '0 -1px 0 var(--hairline)' }}>{props.footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog(props: { title: ReactNode; eyebrow?: ReactNode; children: ReactNode; confirmLabel: ReactNode; cancelLabel?: ReactNode; tone?: 'danger' | 'primary' | 'ore'; onConfirm: () => void; onCancel: () => void }) {
  const btn = props.tone === 'danger' ? 'btn-danger' : props.tone === 'ore' ? 'btn-ore' : 'btn-primary';
  return (
    <Dialog title={props.title} eyebrow={props.eyebrow} onClose={props.onCancel} size="sm" z={70}
      footer={<><button className="btn-ghost" onClick={props.onCancel}>{props.cancelLabel ?? 'Cancel'}</button><button className={btn} onClick={props.onConfirm} autoFocus>{props.confirmLabel}</button></>}>
      {props.children}
    </Dialog>
  );
}
