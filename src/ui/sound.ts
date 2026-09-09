/** Synthesized sound cues (Web Audio). No audio assets. Respects Settings.sound / volume. */
export type Cue = 'select' | 'summon' | 'search' | 'gy' | 'banish' | 'negate' | 'chain' | 'damage' | 'attack' | 'win' | 'lose' | 'good' | 'bad' | 'great' | 'phase' | 'ui' | 'complete';
let ctx: AudioContext | null = null;
let enabled = true;
let volume = 0.5;
export function configureSound(on: boolean, vol: number) { enabled = on; volume = Math.max(0, Math.min(1, vol)); }
function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try { ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); if (ctx.state === 'suspended') void ctx.resume(); return ctx; } catch { return null; }
}
/** Call once on the first user gesture so the context is allowed to play. */
export function unlockAudio() { const c = ac(); if (c && c.state === 'suspended') void c.resume(); }

function tone(c: AudioContext, t0: number, freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; slideTo?: number; attack?: number } = {}) {
  const o = c.createOscillator(); const g = c.createGain();
  o.type = opts.type ?? 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
  const peak = (opts.gain ?? 0.3) * volume;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack ?? 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(c: AudioContext, t0: number, dur: number, gain = 0.25, hp = 800) {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = c.createGain(); g.gain.setValueAtTime(gain * volume, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(c.destination); src.start(t0); src.stop(t0 + dur);
}
const last: Record<string, number> = {};
export function play(cue: Cue) {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const now = c.currentTime;
  if (last[cue] && now - last[cue] < 0.05) return; // de-dupe bursts
  last[cue] = now;
  switch (cue) {
    case 'ui': tone(c, now, 900, 0.05, { gain: 0.08, type: 'triangle' }); break;
    case 'select': tone(c, now, 660, 0.07, { gain: 0.12, type: 'triangle' }); break;
    case 'phase': tone(c, now, 440, 0.12, { gain: 0.1, type: 'sine', slideTo: 550 }); break;
    case 'summon': tone(c, now, 392, 0.18, { gain: 0.22, type: 'triangle' }); tone(c, now + 0.08, 587, 0.25, { gain: 0.2, type: 'triangle' }); tone(c, now + 0.16, 784, 0.35, { gain: 0.18, type: 'sine' }); break;
    case 'search': tone(c, now, 1046, 0.12, { gain: 0.14 }); tone(c, now + 0.07, 1318, 0.14, { gain: 0.14 }); tone(c, now + 0.14, 1568, 0.22, { gain: 0.12 }); break;
    case 'gy': tone(c, now, 160, 0.22, { gain: 0.25, type: 'sine', slideTo: 90 }); noise(c, now, 0.12, 0.08, 300); break;
    case 'banish': noise(c, now, 0.35, 0.18, 1500); tone(c, now, 900, 0.35, { gain: 0.1, type: 'sine', slideTo: 200 }); break;
    case 'negate': tone(c, now, 220, 0.28, { gain: 0.28, type: 'sawtooth', slideTo: 110 }); tone(c, now, 233, 0.28, { gain: 0.2, type: 'square', slideTo: 117 }); break;
    case 'chain': tone(c, now, 1200, 0.05, { gain: 0.12, type: 'square' }); tone(c, now + 0.07, 1600, 0.06, { gain: 0.1, type: 'square' }); break;
    case 'attack': noise(c, now, 0.25, 0.22, 600); tone(c, now, 300, 0.2, { gain: 0.12, type: 'triangle', slideTo: 700 }); break;
    case 'damage': noise(c, now, 0.18, 0.3, 200); tone(c, now, 120, 0.4, { gain: 0.3, type: 'sine', slideTo: 60 }); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(c, now + i * 0.11, f, 0.5, { gain: 0.22, type: 'triangle' })); tone(c, now + 0.45, 1318, 0.9, { gain: 0.2 }); break;
    case 'lose': [400, 330, 262].forEach((f, i) => tone(c, now + i * 0.18, f, 0.4, { gain: 0.2, type: 'triangle' })); break;
    case 'great': [784, 988, 1175, 1568].forEach((f, i) => tone(c, now + i * 0.08, f, 0.35, { gain: 0.18, type: 'triangle' })); break;
    case 'good': tone(c, now, 659, 0.15, { gain: 0.18, type: 'triangle' }); tone(c, now + 0.1, 988, 0.3, { gain: 0.16, type: 'triangle' }); break;
    case 'bad': tone(c, now, 330, 0.18, { gain: 0.18, type: 'triangle' }); tone(c, now + 0.15, 247, 0.3, { gain: 0.16, type: 'triangle' }); break;
    case 'complete': [523, 659, 784, 1046, 1318].forEach((f, i) => tone(c, now + i * 0.09, f, 0.45, { gain: 0.2, type: 'triangle' })); noise(c, now + 0.4, 0.5, 0.06, 3000); break;
  }
}
/** Map engine events produced by the latest command to cues. */
export function cuesForEvents(events: { t: string; [k: string]: unknown }[]): Cue[] {
  const out: Cue[] = [];
  for (const e of events) {
    if (e.t === 'summon' && e.kind !== 'set') out.push('summon');
    else if (e.t === 'toHand' && (e.from === 'deck')) out.push('search');
    else if (e.t === 'toGY') out.push('gy');
    else if (e.t === 'banished') out.push('banish');
    else if (e.t === 'negate' || e.t === 'negateCard') out.push('negate');
    else if (e.t === 'activate') out.push('chain');
    else if (e.t === 'attack') out.push('attack');
    else if (e.t === 'lp' && (e.delta as number) < 0) out.push('damage');
    else if (e.t === 'phase') out.push('phase');
    else if (e.t === 'illegal') out.push('bad');
  }
  // keep it musical: at most 3 distinct cues, negate/summon/search prioritized
  const prio: Cue[] = ['negate', 'damage', 'summon', 'search', 'attack', 'banish', 'gy', 'chain', 'phase', 'bad'];
  const uniq = [...new Set(out)].sort((a, b) => prio.indexOf(a) - prio.indexOf(b));
  return uniq.slice(0, 3);
}
export function playEvents(events: { t: string; [k: string]: unknown }[]) {
  const cues = cuesForEvents(events);
  cues.forEach((cue, i) => setTimeout(() => play(cue), i * 140));
}
