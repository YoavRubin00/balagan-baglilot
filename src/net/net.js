// The line to the server: who is here, where they are ten times a second, and the few things that happen between players.
// Everyone is drawn a little in the past (DELAY), between two known states, so they move smoothly.
export const REC = 14, HEAD = 6, SEND = 100, DELAY = 180, AHEAD = 250;
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// which line a room is on: the open world has its own, and friends' rooms are spread over six by name. Each line is one small
// server, and two friends with the same link always ask the same one.
export const LINES = 6, line = (room) => { if (!room?.startsWith('p-')) return 'ws'; let h = 7; for (const c of room) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `r${h % LINES}`; };
export const MODE = { foot: 0, car: 1, bike: 2, down: 3, dead: 4 };
export function encode(m, b = new DataView(new ArrayBuffer(REC))) {
  b.setUint8(0, 0); b.setUint8(1, (m.mode & 7) | (m.aiming ? 8 : 0) | ((m.weapon & 7) << 4) | (m.firing ? 128 : 0));
  b.setInt16(2, clamp(Math.round(m.x * 25), -32768, 32767), true); b.setInt16(4, clamp(Math.round(m.z * 25), -32768, 32767), true);
  b.setUint8(6, Math.round((((m.yaw % TAU) + TAU) % TAU) / TAU * 256) & 255); b.setInt8(7, clamp(Math.round((m.pitch ?? 0) * 80), -127, 127));
  b.setInt8(8, clamp(Math.round(m.vx * 4), -127, 127)); b.setInt8(9, clamp(Math.round(m.vz * 4), -127, 127)); b.setUint8(10, clamp(Math.round((m.airY ?? 0) * 20), 0, 255));
  b.setUint8(11, m.body ?? 0); b.setUint8(12, m.color ?? 0); b.setInt8(13, clamp(Math.round((m.steer ?? 0) * 180), -127, 127)); return b;
}
export function decode(b, o = 0) {
  const f = b.getUint8(o + 1);
  return { id: b.getUint8(o), mode: f & 7, aiming: !!(f & 8), weapon: (f >> 4) & 7, firing: !!(f & 128), x: b.getInt16(o + 2, true) / 25, z: b.getInt16(o + 4, true) / 25, yaw: b.getUint8(o + 6) / 256 * TAU, pitch: b.getInt8(o + 7) / 80, vx: b.getInt8(o + 8) / 4, vz: b.getInt8(o + 9) / 4, airY: b.getUint8(o + 10) / 20, body: b.getUint8(o + 11), color: b.getUint8(o + 12), steer: b.getInt8(o + 13) / 180 };
}
// one player's last second or so; at(t) is where they were at server time t
export class Track {
  constructor() { this.q = []; }
  push(t, s) { const q = this.q; if (q.length && t <= q[q.length - 1].t) return; q.push({ t, s }); while (q.length > 14) q.shift(); }
  get last() { return this.q[this.q.length - 1] ?? null; }
  at(t, out = {}) {
    const q = this.q; if (!q.length) return null; let i = q.length - 1; while (i > 0 && q[i].t > t) i--; const a = q[i], b = q[i + 1];
    if (t < a.t) return Object.assign(out, a.s);
    if (!b) { const k = Math.min(AHEAD, t - a.t) / 1000; Object.assign(out, a.s); out.x += a.s.vx * k; out.z += a.s.vz * k; return out; }
    const T = (b.t - a.t) / 1000, u = (t - a.t) / (b.t - a.t); Object.assign(out, u < 0.5 ? a.s : b.s);
    if (Math.hypot(b.s.x - a.s.x, b.s.z - a.s.z) > 6 + 45 * T) return out;   // (moved by a jump, not on foot: no gliding across the city)
    const u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = -2 * u3 + 3 * u2, h3 = u3 - u2, soft = T < 0.45 ? 1 : 0;
    for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) { out[p] = soft ? h0 * a.s[p] + h1 * T * a.s[v] + h2 * b.s[p] + h3 * T * b.s[v] : a.s[p] + (b.s[p] - a.s[p]) * u; out[v] = a.s[v] + (b.s[v] - a.s[v]) * u; }
    out.yaw = a.s.yaw + wrap(b.s.yaw - a.s.yaw) * u; for (const k of ['pitch', 'airY', 'steer']) out[k] = a.s[k] + (b.s[k] - a.s[k]) * u; return out;
  }
}
const BACKOFF = [1000, 2000, 4000, 8000];
export function createNet({ on = {}, url = null, now = () => performance.now(), Socket = globalThis.WebSocket } = {}) {
  let mates = 0, ws = null, want = null, tries = 0, timer = 0, dead = 0, off = Infinity, acc = 0, lastSent = null, sentAt = 0, hidT = 0, status = 'off';
  const buf = new DataView(new ArrayBuffer(REC)), set = (s) => { if (s === status) return; status = s; on.status?.(s); };
  const base = () => url ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/${line(want?.room)}`;
  const api = {
    id: 0, room: '', get status() { return status; }, get live() { return status === 'on'; },
    clock() { return now() - off; },
    // invited: came with a friend's link, so an empty room may mean the wrong copy of the server: ask again a few times
    start(o) { want = { ...o, seek: o.invited && o.room ? 5 : 0, inst: null, same: 0 }; tries = mates = 0; open(); }, stop() { want = null; clearTimeout(timer); clearTimeout(dead); drop(); set('off'); },
    send(m) { if (status === 'on' && ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    // the player's own state, once a frame; goes out ten times a second while it changes, once a second when it does not
    tick(dt, me) {
      acc += dt * 1000; if (status !== 'on' || acc < SEND) return; acc = Math.min(acc - SEND, SEND); if (ws.readyState !== 1 || ws.bufferedAmount > 4000) return; encode(me, buf);
      const s = new Uint8Array(buf.buffer).join(), t = now(); if (s === lastSent && t - sentAt < 1000) return; lastSent = s; sentAt = t; ws.send(buf.buffer.slice(0));
    },
  };
  function drop() { const w = ws; ws = null; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch { /* already closed */ } } off = Infinity; lastSent = null; }
  function again(ms) { clearTimeout(timer); clearTimeout(dead); if (!want) return; timer = setTimeout(open, ms ?? BACKOFF[Math.min(tries++, 3)] * (0.8 + Math.random() * 0.4)); }
  function lost() { const was = status === 'on'; if (was && want && mates > 0 && want.room?.startsWith('p-')) Object.assign(want, { seek: 5, inst: null, same: 0 }); mates = 0; drop(); if (was) on.lost?.(); if (want) { set('lost'); again(); } }
  function open() {
    clearTimeout(timer); clearTimeout(dead); drop(); if (!want) return; if (status !== 'lost') set('joining');
    const room = want.room ? '?' + new URLSearchParams({ w: want.room }) : '';
    try { ws = new Socket(base() + room); } catch { return lost(); }
    // A nickname never belongs in the request URL, including when reconnecting.
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name: want.name ?? '', look: want.look ?? 0 }));
    ws.binaryType = 'arraybuffer'; dead = setTimeout(lost, 4500); ws.onclose = lost; ws.onerror = () => { };
    ws.onmessage = ({ data }) => {
      if (typeof data !== 'string') { const b = new DataView(data); if (b.getUint8(0) !== 2) return; const n = b.getUint8(1), t = b.getUint32(2, true), o = now() - t; off = o < off ? o : off + Math.min(0.4, (o - off) * 0.01); for (let i = 0; i < n; i++) on.state?.(t, decode(b, HEAD + i * REC)); return; }
      let m; try { m = JSON.parse(data); } catch { return; }
      if (m.t === 'hi') {
        clearTimeout(dead); tries = 0; mates = m.players?.length ?? 0;
        if (want.seek > 0 && !mates) { want.seek--; want.same = m.inst === want.inst ? want.same + 1 : 0; want.inst = m.inst; if (want.same < 2) { drop(); return again(350); } } want.seek = 0; api.id = m.id; api.room = m.key; want.room = m.key; off = now() - m.clock; on.hi?.(m); set('on'); return;
      }
      if (m.t === 'new') mates++; else if (m.t === 'bye') mates = Math.max(0, mates - 1);
      if (m.t === 'full') { drop(); set('full'); if (!want.fixed) want.room = ''; return again(12_000); } if (m.t === 'closed') { want = null; drop(); return set('closed'); }
      on[m.t]?.(m);
    };
  }
  // a tab in the background for a minute gives its place to someone else, and comes back when looked at
  globalThis.document?.addEventListener('visibilitychange', () => { clearTimeout(hidT); if (document.hidden) hidT = setTimeout(() => { if (want) { clearTimeout(timer); clearTimeout(dead); const was = status === 'on'; drop(); if (was) on.lost?.(); set('away'); } }, 60_000); else if (status === 'away' && want) { tries = 0; open(); } });
  return api;
}
