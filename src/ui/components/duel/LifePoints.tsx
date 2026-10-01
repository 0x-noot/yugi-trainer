import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../theme';

/** Life Points with a counting animation, a floating delta (−1800 / +1000) and a shake on damage. */
export function LifePoints(props: { lp: number; side: 'you' | 'opp'; size?: 'sm' | 'md' | 'lg'; start?: number; label?: string }) {
  const [shown, setShown] = useState(props.lp);
  const [deltas, setDeltas] = useState<{ id: number; v: number }[]>([]);
  const [hurt, setHurt] = useState(0);
  const prev = useRef(props.lp);
  const raf = useRef(0);
  useEffect(() => {
    const from = prev.current, to = props.lp;
    prev.current = to;
    if (from === to) return;
    const id = Date.now() + Math.random();
    setDeltas((d) => [...d.slice(-2), { id, v: to - from }]);
    const t = setTimeout(() => setDeltas((d) => d.filter((x) => x.id !== id)), 1500);
    if (to < from) setHurt((h) => h + 1);
    if (prefersReducedMotion() || document.documentElement.classList.contains('anim-off')) { setShown(to); return () => clearTimeout(t); }
    const t0 = performance.now(), dur = Math.min(900, 280 + Math.abs(to - from) / 8);
    cancelAnimationFrame(raf.current);
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(from + (to - from) * e));
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { clearTimeout(t); };
  }, [props.lp]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const start = props.start ?? 8000;
  const pct = Math.max(0, Math.min(100, (props.lp / start) * 100));
  const low = props.lp <= start * 0.25;
  const size = props.size ?? 'md';
  const num = size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-lg' : 'text-2xl';
  const bar = props.side === 'opp' ? 'from-carnelian-600 to-carnelian-400' : 'from-lapis-600 to-lapis-400';
  return (
    <div className={`relative min-w-0 ${hurt ? 'fx-shake' : ''}`} key={hurt} aria-live="polite" aria-label={`${props.label ?? (props.side === 'you' ? 'Your' : "Opponent's")} Life Points: ${props.lp}`}>
      <div className="flex items-baseline gap-1.5">
        <span className={`text-[0.625rem] font-bold uppercase tracking-[0.16em] ${props.side === 'opp' ? 'text-carnelian-300' : 'text-lapis-300'}`}>LP</span>
        <span className={`font-num leading-none ${num} ${low ? 'text-rose-300' : 'text-ink-100'}`}>{shown}</span>
      </div>
      <div className={`mt-1 overflow-hidden rounded-full bg-white/[0.09] ${size === 'sm' ? 'h-1' : 'h-1.5'}`}><div className={`h-full rounded-full bg-gradient-to-r ${bar}`} style={{ width: `${pct}%`, transition: 'width 700ms var(--ease-out)' }} /></div>
      {deltas.map((d) => <span key={d.id} className={`fx-float pointer-events-none absolute -top-3 right-0 font-num text-lg ${d.v < 0 ? 'text-rose-300' : 'text-emerald-300'}`} style={{ textShadow: '0 1px 6px rgb(0 0 0 / 0.5)' }}>{d.v > 0 ? '+' : '−'}{Math.abs(d.v)}</span>)}
    </div>
  );
}
