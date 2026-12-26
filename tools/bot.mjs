// node tools/bot.mjs <what> [seconds] [x] [z]: a second player for checks on this machine only (never for footage shown as people).
// what: walk | drive | aim | fall. Prints what the server says.
import WebSocket from 'ws'; import { encode } from '../src/net/net.js';
const [what = 'walk', secs = 20, X = -46, Z = 14, key = ''] = process.argv.slice(2), ws = new WebSocket(`ws://localhost:5190/api/ws?n=${encodeURIComponent('נועה')}&l=${3 | 3 << 3}${key ? '&w=' + key : ''}`); let id = 0, t = 0; const log = [];
ws.on('message', (d, bin) => { if (bin || d[0] === 2) return; const m = JSON.parse(d.toString()); if (m.t === 'hi') { id = m.id; console.log('hi', m.key, 'with', m.players.length); if (what === 'drive') ws.send(JSON.stringify({ t: 'car', k: 26 })); } else log.push(m.t + (m.id ? ':' + m.id : '') + (m.by ? ' by ' + m.by : '') + (m.k !== undefined ? ' k' + m.k : '')); });
setInterval(() => {
  if (!id) return; t += 0.1; let s = { mode: 0, weapon: 0, aiming: false, x: +X, z: +Z, yaw: 0, pitch: 0, vx: 0, vz: 0, airY: 0, body: 0, color: 0, steer: 0 };
  if (what === 'walk') { const a = t * 0.7, r = 2; Object.assign(s, { x: +X + r * Math.cos(a), z: +Z + r * Math.sin(a), vx: -r * 0.7 * Math.sin(a), vz: r * 0.7 * Math.cos(a) }); }
  if (what === 'drive') { const v = 9, L = 60, u = (t * v) % (2 * L), back = u > L, z = back ? +Z - L + (u - L) : +Z - u; Object.assign(s, { mode: 1, x: +X, z, yaw: back ? Math.PI : 0, vz: back ? v : -v, body: 1, color: 5 }); }
  if (what === 'aim') { Object.assign(s, { weapon: 1, aiming: true, yaw: Math.PI, pitch: 0.02 }); if (Math.round(t * 10) % 15 === 0) { ws.send(JSON.stringify({ t: 'shot', w: 3, o: [+X, 1.45, +Z + 0.5], d: [0, 0, 1] })); ws.send(JSON.stringify({ t: 'hit', id: +process.env.HIT || 1, w: 3, dx: 0, dz: 1 })); } }
  ws.send(Buffer.from(encode(s).buffer));
}, 100); setTimeout(() => { console.log(log.join(' | ').slice(0, 900)); process.exit(); }, secs * 1000);
