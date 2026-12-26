// A recorded voice on the telephone: a clean recording goes through the narrow, slightly crushed band of a phone speaker, and
// everything else steps back while it talks. (The files stay clean; the phone is made here.)
import { bq } from './dsp.js';
export function createVoice(env) {
  const { ctx } = env, cache = new Map(); const out = new GainNode(ctx, { gain: 1.5 });
  const curve = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.1) / Math.tanh(2.1); }
  const crush = new WaveShaperNode(ctx, { curve }), mid = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1750, Q: 0.9, gain: 5 });
  const hp = bq(ctx, 'highpass', 380, 0.8), hp2 = bq(ctx, 'highpass', 300, 0.7), lp = bq(ctx, 'lowpass', 3500, 0.8), lp2 = bq(ctx, 'lowpass', 4200, 0.7);
  hp.connect(hp2).connect(mid).connect(crush).connect(lp).connect(lp2).connect(out).connect(env.voice);
  const duck = (on) => { for (const n of [env.dry, env.reverb]) n.gain.setTargetAtTime(on ? 0.34 : 1, ctx.currentTime, on ? 0.12 : 0.5); };
  let now = null;
  return {
    load(url) { if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch(() => null)); return cache.get(url); },
    // from: how far into the line to start (when the file arrived late)
    async play(url, from = () => 0) {
      this.stop();
      const me = (now = { s: null });
      const b = await this.load(url);
      if (now !== me) return;
      if (!b) { now = null; return; }
      const at = from();
      if (at > b.duration - 0.05) { now = null; return; }
      me.s = new AudioBufferSourceNode(ctx, { buffer: b });
      me.s.connect(hp);
      me.s.onended = () => { if (now === me) { now = null; duck(false); } };
      me.s.start(0, at < 0.12 ? 0 : at);
      duck(true);
    },
    stop(release = true) { try { now?.s?.stop(); } catch { /* not started */ } now = null; if (release) duck(false); },
  };
}
