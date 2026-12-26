// The game's own short sounds, made in code like the rest: a pop, a big soft boom, a slap, a squirt, a whistle, a till.
import { bq, chain, perc, rr } from './dsp.js';
import { createSpatial } from './spatial.js';

export function createFx(env) {
  const { ctx, B } = env;
  // The audio clock can pause or run slower than the wall clock during frame capture.
  // Only release the spatial source once its tail has actually played.
  const active = new Map();
  const place = (p, life, o = {}) => {
    const sp = createSpatial(env, { x: p.x, y: p.y ?? 1.4, z: p.z, ref: 6, rolloff: 1, airScale: 45, wet: 0.22, wetFall: 60, ...o });
    active.set(sp, ctx.currentTime + life + 0.3);
    return sp.input;
  };
  const noise = (out, t, { buf = B.white, type = 'lowpass', f = 2000, f2 = f, q = 0.7, peak = 0.5, a = 0.001, d = 0.1 }) => { const s = new AudioBufferSourceNode(ctx, { buffer: buf, loop: true }), g = new GainNode(ctx, { gain: 0 }), fl = bq(ctx, type, f, q); fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + a + d); perc(g.gain, t, peak, a, d); chain(s, fl, g, out); s.start(t, Math.random() * buf.duration); s.stop(t + a + d * 2.5); };
  const tone = (out, t, { type = 'sine', f = 200, f2 = f, peak = 0.4, a = 0.002, d = 0.15, glide = d }) => { const o = new OscillatorNode(ctx, { type, frequency: f }), g = new GainNode(ctx, { gain: 0 }); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + a + glide); perc(g.gain, t, peak, a, d); chain(o, g, out); o.start(t); o.stop(t + a + d * 2.5); };
  const S = {
    shot(p) { const o = place(p, 0.8, { ref: 9, wet: 0.4 }), t = ctx.currentTime + 0.002; noise(o, t, { f: 7000, f2: 500, peak: 0.9, d: 0.09 }); noise(o, t, { buf: B.brown, f: 900, f2: 90, peak: 0.9, d: 0.22 }); tone(o, t, { f: 170, f2: 45, peak: 0.6, d: 0.12 }); },
    boom(p) { const o = place(p, 1.8, { ref: 12, wet: 0.45 }), t = ctx.currentTime + 0.002; tone(o, t, { f: 120, f2: 30, peak: 1, d: 0.5, glide: 0.35 }); noise(o, t, { buf: B.brown, f: 1400, f2: 70, peak: 1, d: 0.6 }); noise(o, t, { f: 3000, f2: 300, peak: 0.45, d: 0.18 }); for (let i = 0; i < 9; i++) tone(o, t + 0.18 + i * rr(0.05, 0.09), { f: rr(300, 700), f2: rr(160, 260), peak: 0.13, d: 0.05 }); },
    thump(p) { const o = place(p, 0.5), t = ctx.currentTime + 0.002; tone(o, t, { f: 210, f2: 70, peak: 0.7, d: 0.14 }); noise(o, t, { f: 900, f2: 200, peak: 0.35, d: 0.1 }); },
    slap(p) { const o = place(p, 0.4), t = ctx.currentTime + 0.002; noise(o, t, { type: 'bandpass', f: 2400, f2: 900, q: 0.8, peak: 1, d: 0.05 }); noise(o, t + 0.012, { type: 'bandpass', f: 1200, f2: 500, q: 1, peak: 0.6, d: 0.06 }); },
    splat(p) { const o = place(p, 0.6), t = ctx.currentTime + 0.002; noise(o, t, { buf: B.pink, type: 'bandpass', f: 700, f2: 240, q: 1.4, peak: 0.9, a: 0.004, d: 0.13 }); tone(o, t + 0.02, { f: 360, f2: 120, peak: 0.25, d: 0.09 }); },
    whoosh(p) { const o = place(p, 0.5), t = ctx.currentTime + 0.002; noise(o, t, { buf: B.pink, type: 'bandpass', f: 500, f2: 1700, q: 1.6, peak: 0.45, a: 0.07, d: 0.12 }); },
    launch(p) { const o = place(p, 0.7), t = ctx.currentTime + 0.002; tone(o, t, { f: 95, f2: 210, peak: 0.9, d: 0.13 }); noise(o, t, { buf: B.pink, f: 1800, f2: 300, peak: 0.6, d: 0.16 }); },
    squirt(p) { const o = place(p, 0.3), t = ctx.currentTime + 0.002; noise(o, t, { type: 'bandpass', f: 3600, f2: 2600, q: 1.2, peak: 0.16, a: 0.01, d: 0.07 }); },
    whistle(p) { const o = place(p, 1.2, { ref: 10 }), t = ctx.currentTime + 0.002; for (const [a, d] of [[0, 0.16], [0.24, 0.42]]) { const c = new OscillatorNode(ctx, { type: 'sine', frequency: 2750 }), l = new OscillatorNode(ctx, { frequency: 38 }), lg = new GainNode(ctx, { gain: 170 }), g = new GainNode(ctx, { gain: 0 }); l.connect(lg).connect(c.frequency); perc(g.gain, t + a, 0.28, 0.01, d); chain(c, g, o); c.start(t + a); l.start(t + a); c.stop(t + a + d * 2); l.stop(t + a + d * 2); } },
    till(p) { const o = place(p, 1, { rolloff: 0.4 }), t = ctx.currentTime + 0.002; tone(o, t, { type: 'triangle', f: 1320, peak: 0.25, d: 0.12 }); tone(o, t + 0.09, { type: 'triangle', f: 1980, peak: 0.28, d: 0.4 }); noise(o, t + 0.02, { type: 'highpass', f: 5000, peak: 0.1, d: 0.06 }); },
    siren(p) { const o = place(p, 1.4, { ref: 14 }), t = ctx.currentTime + 0.002; tone(o, t, { type: 'triangle', f: 620, f2: 940, peak: 0.34, a: 0.05, d: 0.5, glide: 0.5 }); tone(o, t + 0.55, { type: 'triangle', f: 940, f2: 620, peak: 0.34, a: 0.05, d: 0.5, glide: 0.5 }); },
    alarm(p) { const o = place(p, 0.7, { ref: 16, wet: 0.3 }), t = ctx.currentTime + 0.002; tone(o, t, { type: 'square', f: 1180, peak: 0.2, a: 0.004, d: 0.2 }); tone(o, t + 0.3, { type: 'square', f: 880, peak: 0.2, a: 0.004, d: 0.2 }); },
    bills(p) { const o = place(p, 0.4, { rolloff: 0.4 }), t = ctx.currentTime + 0.002; for (let i = 0; i < 4; i++) noise(o, t + i * 0.045, { type: 'bandpass', f: rr(3200, 5200), q: 1.1, peak: 0.22, a: 0.004, d: 0.025 }); },
    ring(p) { const o = place(p, 2, { rolloff: 0 }), t = ctx.currentTime + 0.002; for (const s of [0, 0.75]) for (const [i, f] of [784, 988, 1175, 988].entries()) tone(o, t + s + i * 0.11, { type: 'triangle', f, peak: 0.17, d: 0.12 }); },
    blip(p) { const o = place(p, 0.4, { rolloff: 0 }), t = ctx.currentTime + 0.002; tone(o, t, { type: 'triangle', f: 880, peak: 0.13, d: 0.07 }); tone(o, t + 0.07, { type: 'triangle', f: 1320, peak: 0.12, d: 0.1 }); },
    passed(p) { const o = place(p, 3.2, { rolloff: 0, wet: 0.35 }), t = ctx.currentTime + 0.01; for (const [i, c] of [[0, [294, 370, 440]], [0.34, [330, 415, 494]], [0.68, [440, 554, 659, 880]]]) for (const f of c) { tone(o, t + i, { type: 'sawtooth', f, peak: 0.075, a: 0.012, d: i ? 1.1 : 0.3 }); tone(o, t + i, { type: 'triangle', f: f / 2, peak: 0.1, a: 0.01, d: i ? 1.2 : 0.3 }); } noise(o, t + 0.68, { type: 'highpass', f: 6000, peak: 0.12, d: 0.7 }); },
    empty(p) { const o = place(p, 0.2), t = ctx.currentTime + 0.002; noise(o, t, { type: 'bandpass', f: 3200, q: 3, peak: 0.3, d: 0.02 }); },
  };
  return {
    play(name, p) { if (active.size < 26) S[name]?.(p); },
    tick(now) {
      for (const [sp, end] of active) if (now >= end) { sp.dispose(); active.delete(sp); }
    },
  };
}
