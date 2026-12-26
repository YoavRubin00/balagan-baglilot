// The telephone: it rings with a face on it, a real voice talks (sounding like a phone), the words stand under it for as long as
// that sentence takes, and the player holds the phone to the ear and goes on walking or driving. Without the recording files it is
// the same thing in writing.
import { VOICE } from '../data/voice.js';
const read = (s) => 1.5 + s.length * 0.062;
export function createCall({ hud, audio, weapons, walker, vehicles, dead = () => false }) {
  let who = null, queue = [], cur = null, t = 0, state = 'off', beat = 0, onEnd = null, lift = 0, rest = 0;
  // a line: the id of a recording, or plain words
  const line = (x) => { const v = VOICE[x]; return v ? { text: v.text, sec: v.sec + 0.28, url: `voice/${v.file}` } : { text: x, sec: read(x), url: null }; };
  function next() {
    cur = queue.shift() ?? null; if (!cur) { audio.hush?.(); state = 'off'; rest = 0.5; const f = onEnd; onEnd = null; hud.phone(null); f?.(); return; }
    t = 0; hud.phone({ who: who.name, face: who.face, text: cur.text, talking: true }); if (cur.url) { const c = cur; audio.speak?.(cur.url, () => (cur === c ? t : 99)); }
  }
  const api = {
    get state() { return state; }, get line() { return cur; }, get lift() { return lift; },
    // it rings; the answer starts `lines`
    ring(w, lines, end) { who = w; queue = lines.map(line); onEnd = end; state = 'ring'; t = beat = 0; for (const q of queue) if (q.url) audio.fetchVoice?.(q.url); hud.phone({ who: w.name, face: w.face, text: 'מתקשר אליך', ring: true }); },
    answer() { if (state !== 'ring') return false; state = 'talk'; next(); return true; }, skip() { if (state !== 'talk') return false; next(); return true; },
    // one sentence in the middle of things (the line is still open); replaces whatever was being said
    say(w, ids, end = null) { audio.hush?.(); who = w; queue = [].concat(ids).map(line); onEnd = end; state = 'talk'; next(); },
    stop() { if (state === 'off') return; state = 'off'; queue = []; cur = null; onEnd = null; audio.hush?.(); hud.phone(null); },
    update(raw) {
      if (state === 'ring') { t += raw; if ((beat -= raw) <= 0) { beat = 2.4; audio.fx('ring', { x: walker.pos.x, y: 1.4, z: walker.pos.y }); try { if (document.documentElement.classList.contains('touch')) navigator.vibrate?.([220, 120, 220]); } catch { /* not allowed yet */ } } if (t > 9) api.answer(); }   // (nobody misses the story because of a button)
      else if (state === 'talk') { t += raw; if (t > cur.sec) next(); }
      const up = state === 'talk' && !vehicles.riding && !vehicles.mounting && !dead() && weapons.aim < 0.3 && !walker.key('KeyG'); lift += ((up ? 1 : 0) - lift) * Math.min(1, raw * (up ? 6 : 8)); weapons.holder?.call(lift);
    },
  };
  return api;
}
