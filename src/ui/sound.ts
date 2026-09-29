/**
 * Synthesized sound cues (Web Audio, no audio files). Respects Settings.sound / volume.
 * Everything goes through one master bus (gentle compressor + a short "cavern" echo) so cues sit together.
 * API: configureSound(on, vol) · unlockAudio() · play(cue) · playEvents(events) · cuesForEvents(events).
 */
export type Cue = 'select' | 'summon' | 'summon-extra' | 'search' | 'draw' | 'set' | 'flip' | 'activate' | 'resolve' | 'gy' | 'destroy' | 'banish' | 'negate' | 'chain' | 'damage' | 'lp-gain' | 'attack' | 'win' | 'lose' | 'good' | 'bad' | 'great' | 'phase' | 'turn' | 'respond' | 'ui' | 'complete';
let ctx: AudioContext | null = null;
let bus: { input: GainNode; echo: GainNode } | null = null;
let enabled = true;
let volume = 0.5;
export function configureSound(on: boolean, vol: number) { enabled = on; volume = Math.max(0, Math.min(1, vol)); if (bus && ctx) bus.input.gain.setTargetAtTime(volume, ctx.currentTime, 0.02); }
function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    if (!bus) {
      const input = ctx.createGain(); input.gain.value = volume;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
      const delay = ctx.createDelay(0.5); delay.delayTime.value = 0.13;
      const fb = ctx.createGain(); fb.gain.value = 0.22;
      const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2400;
      const echo = ctx.createGain(); echo.gain.value = 0.18;
      input.connect(comp); comp.connect(ctx.destination);
      input.connect(delay); delay.connect(damp); damp.connect(fb); fb.connect(delay); damp.connect(echo); echo.connect(ctx.destination);
      bus = { input, echo };
    }
    return ctx;
  } catch { return null; }
}
/** Call once on the first user gesture so the context is allowed to play. */
export function unlockAudio() { const c = ac(); if (c && c.state === 'suspended') void c.resume(); }

interface ToneOpts { type?: OscillatorType; gain?: number; slideTo?: number; attack?: number; detune?: number; lp?: number }
function tone(c: AudioContext, t0: number, freq: number, dur: number, o: ToneOpts = {}) {
  const osc = c.createOscillator(); const g = c.createGain();
  osc.type = o.type ?? 'sine'; osc.frequency.setValueAtTime(freq, t0); if (o.detune) osc.detune.value = o.detune;
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
  const peak = o.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack ?? 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node: AudioNode = osc;
  if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); node = f; }
  node.connect(g); g.connect(bus!.input); osc.start(t0); osc.stop(t0 + dur + 0.03);
}
function noise(c: AudioContext, t0: number, dur: number, gain = 0.25, band: { type?: BiquadFilterType; freq: number; q?: number; sweepTo?: number } = { type: 'highpass', freq: 800 }) {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = band.type ?? 'highpass'; f.frequency.setValueAtTime(band.freq, t0); if (band.q) f.Q.value = band.q; if (band.sweepTo) f.frequency.exponentialRampToValueAtTime(band.sweepTo, t0 + dur);
  const g = c.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(bus!.input); src.start(t0); src.stop(t0 + dur);
}
/** A soft plucked chord with a glassy top partial (the "crystal chime"): used for good outcomes and summons. */
function harp(c: AudioContext, t0: number, freqs: number[], step = 0.07, dur = 0.5, gain = 0.16) {
  freqs.forEach((f, i) => { tone(c, t0 + i * step, f, dur, { type: 'triangle', gain, lp: 3200 }); tone(c, t0 + i * step, f * 2, dur * 0.6, { type: 'sine', gain: gain * 0.25 }); tone(c, t0 + i * step, f * 3, dur * 0.35, { type: 'sine', gain: gain * 0.08 }); });
}
const last: Record<string, number> = {};
export function play(cue: Cue) {
  if (!enabled || volume <= 0) return;
  const c = ac(); if (!c || !bus) return;
  const now = c.currentTime;
  if (last[cue] && now - last[cue] < 0.06) return; // de-dupe bursts
  last[cue] = now;
  switch (cue) {
    case 'ui': tone(c, now, 880, 0.045, { gain: 0.06, type: 'triangle' }); break;
    case 'select': tone(c, now, 700, 0.06, { gain: 0.08, type: 'triangle', lp: 2500 }); break;
    case 'phase': tone(c, now, 523, 0.14, { gain: 0.08, slideTo: 659 }); break;
    case 'turn': harp(c, now, [392, 523, 659], 0.06, 0.45, 0.11); break;
    case 'respond': tone(c, now, 988, 0.12, { gain: 0.1, type: 'sine' }); tone(c, now + 0.1, 1319, 0.2, { gain: 0.09, type: 'sine' }); break;
    case 'draw': noise(c, now, 0.09, 0.08, { type: 'bandpass', freq: 3000, q: 0.8, sweepTo: 5000 }); break;
    case 'set': noise(c, now, 0.07, 0.12, { type: 'lowpass', freq: 900 }); tone(c, now, 180, 0.08, { gain: 0.12, type: 'sine' }); break;
    case 'flip': noise(c, now, 0.12, 0.1, { type: 'bandpass', freq: 2200, q: 1.2, sweepTo: 900 }); tone(c, now + 0.03, 740, 0.12, { gain: 0.08, type: 'triangle' }); break;
    case 'summon': harp(c, now, [392, 587, 784], 0.07, 0.45, 0.16); break;
    case 'summon-extra': harp(c, now, [262, 392, 523, 784, 1046], 0.06, 0.7, 0.15); noise(c, now + 0.05, 0.6, 0.05, { type: 'highpass', freq: 5000 }); break;
    case 'search': harp(c, now, [1046, 1318, 1568], 0.06, 0.25, 0.1); break;
    case 'activate': tone(c, now, 660, 0.09, { gain: 0.12, type: 'square', lp: 1800 }); tone(c, now + 0.07, 990, 0.16, { gain: 0.1, type: 'triangle' }); break;
    case 'chain': tone(c, now, 1175, 0.05, { gain: 0.1, type: 'square', lp: 2600 }); tone(c, now + 0.06, 1568, 0.08, { gain: 0.08, type: 'square', lp: 2600 }); break;
    case 'resolve': tone(c, now, 784, 0.12, { gain: 0.08, type: 'triangle' }); tone(c, now + 0.05, 1175, 0.18, { gain: 0.06, type: 'sine' }); break;
    case 'gy': tone(c, now, 180, 0.22, { gain: 0.2, slideTo: 95 }); noise(c, now, 0.1, 0.05, { type: 'lowpass', freq: 500 }); break;
    case 'destroy': noise(c, now, 0.32, 0.2, { type: 'bandpass', freq: 1400, q: 0.7, sweepTo: 300 }); tone(c, now, 140, 0.3, { gain: 0.2, slideTo: 60 }); break;
    case 'banish': noise(c, now, 0.45, 0.13, { type: 'highpass', freq: 1800, sweepTo: 6000 }); tone(c, now, 880, 0.4, { gain: 0.08, slideTo: 1760 }); break;
    case 'negate': tone(c, now, 220, 0.3, { gain: 0.2, type: 'sawtooth', slideTo: 110, lp: 1400 }); tone(c, now, 233, 0.3, { gain: 0.14, type: 'square', slideTo: 117, lp: 1200 }); break;
    case 'attack': noise(c, now, 0.24, 0.18, { type: 'bandpass', freq: 700, q: 0.6, sweepTo: 2600 }); tone(c, now, 260, 0.2, { gain: 0.1, type: 'triangle', slideTo: 620 }); break;
    case 'damage': noise(c, now, 0.2, 0.22, { type: 'lowpass', freq: 600 }); tone(c, now, 110, 0.42, { gain: 0.26, slideTo: 55 }); break;
    case 'lp-gain': harp(c, now, [659, 880], 0.08, 0.35, 0.1); break;
    case 'win': harp(c, now, [523, 659, 784, 1046], 0.11, 0.6, 0.18); tone(c, now + 0.45, 1318, 0.9, { gain: 0.14 }); break;
    case 'lose': [392, 330, 262].forEach((f, i) => tone(c, now + i * 0.18, f, 0.45, { gain: 0.16, type: 'triangle', lp: 1800 })); break;
    case 'great': harp(c, now, [784, 988, 1175, 1568], 0.075, 0.4, 0.15); break;
    case 'good': harp(c, now, [659, 988], 0.09, 0.32, 0.14); break;
    case 'bad': tone(c, now, 311, 0.18, { gain: 0.14, type: 'triangle', lp: 1500 }); tone(c, now + 0.14, 233, 0.3, { gain: 0.12, type: 'triangle', lp: 1200 }); break;
    case 'complete': harp(c, now, [523, 659, 784, 1046, 1318], 0.085, 0.55, 0.16); noise(c, now + 0.4, 0.5, 0.04, { type: 'highpass', freq: 5000 }); break;
  }
}
/** Map engine events produced by the latest command to cues (at most 3, most important first). */
export function cuesForEvents(events: { t: string; [k: string]: unknown }[]): Cue[] {
  const out: Cue[] = [];
  for (const e of events) {
    if (e.t === 'summon' && e.kind !== 'set') out.push(['link', 'synchro', 'xyz', 'fusion', 'ritual'].includes(e.kind as string) ? 'summon-extra' : 'summon');
    else if (e.t === 'set') out.push('set');
    else if (e.t === 'toHand' && e.from === 'deck') out.push('search');
    else if (e.t === 'draw') out.push('draw');
    else if (e.t === 'destroy') out.push('destroy');
    else if (e.t === 'toGY') out.push('gy');
    else if (e.t === 'banished') out.push('banish');
    else if (e.t === 'negate' || e.t === 'negateCard' || e.t === 'summonNegated') out.push('negate');
    else if (e.t === 'activate') out.push('activate');
    else if (e.t === 'resolve') out.push('resolve');
    else if (e.t === 'attack') out.push('attack');
    else if (e.t === 'lp') out.push((e.delta as number) < 0 ? 'damage' : 'lp-gain');
    else if (e.t === 'phase') out.push('phase');
    else if (e.t === 'illegal') out.push('bad');
  }
  const prio: Cue[] = ['negate', 'damage', 'summon-extra', 'destroy', 'summon', 'attack', 'banish', 'search', 'activate', 'lp-gain', 'flip', 'set', 'gy', 'resolve', 'draw', 'chain', 'phase', 'bad'];
  const uniq = [...new Set(out)].sort((a, b) => prio.indexOf(a) - prio.indexOf(b));
  return uniq.slice(0, 3);
}
export function playEvents(events: { t: string; [k: string]: unknown }[]) {
  const cues = cuesForEvents(events);
  cues.forEach((cue, i) => setTimeout(() => play(cue), i * 150));
}
