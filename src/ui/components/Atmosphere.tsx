import { useEffect, useRef } from 'react';

/** A quiet real-time canvas layer: drifting gold dust and a pointer-lit temple haze. */
export function Atmosphere() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    const pointer = { x: 0.68, y: 0.2, tx: 0.68, ty: 0.2 };
    const motes = Array.from({ length: reduce ? 20 : 56 }, (_, i) => ({
      x: ((i * 47) % 101) / 101,
      y: ((i * 83) % 97) / 97,
      r: 0.45 + ((i * 13) % 19) / 13,
      speed: 0.000025 + ((i * 7) % 11) * 0.000004,
      phase: i * 0.73,
    }));
    const resize = () => {
      width = innerWidth; height = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.6);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const move = (e: PointerEvent) => { pointer.tx = e.clientX / Math.max(1, width); pointer.ty = e.clientY / Math.max(1, height); };
    const draw = (time: number) => {
      pointer.x += (pointer.tx - pointer.x) * 0.025;
      pointer.y += (pointer.ty - pointer.y) * 0.025;
      ctx.clearRect(0, 0, width, height);
      const glow = ctx.createRadialGradient(pointer.x * width, pointer.y * height, 0, pointer.x * width, pointer.y * height, Math.max(width, height) * 0.62);
      glow.addColorStop(0, 'rgba(54, 101, 215, .105)');
      glow.addColorStop(0.36, 'rgba(30, 58, 138, .045)');
      glow.addColorStop(1, 'rgba(5, 8, 20, 0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
      for (const m of motes) {
        const y = ((m.y - time * m.speed) % 1 + 1) % 1;
        const x = m.x + Math.sin(time * 0.00018 + m.phase) * 0.018;
        const alpha = 0.12 + 0.16 * (0.5 + Math.sin(time * 0.001 + m.phase) * 0.5);
        ctx.beginPath(); ctx.arc(x * width, y * height, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(228, 188, 91, ${alpha})`; ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    resize(); addEventListener('resize', resize); addEventListener('pointermove', move, { passive: true });
    if (reduce) draw(0); else raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('pointermove', move); };
  }, []);
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-0 opacity-80" aria-hidden />;
}
