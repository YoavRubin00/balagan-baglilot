import { Hall, TICK } from './world.js';
import { allowed } from './rules.js';
const KEY = /^[a-z0-9-]{3,16}$/;
export function attach(wss, { place = '' } = {}) {
  const hall = new Hall(40, { weapons: process.env.WEAPONS_OFF !== '1', kill: allowed('kill', process.env), over: allowed('over', process.env) }), inst = Math.random().toString(36).slice(2, 8), born = Date.now();
  let timer = null;
  const run = () => { if (!timer) timer = setInterval(() => { hall.tick(Date.now()); if (!hall.count) { clearInterval(timer); timer = null; } }, TICK); };
  wss.on('connection', (ws, req) => {
    const q = new URL(req.url, 'http://x').searchParams;
    if (process.env.GAME_OFF === '1') { ws.send('{"t":"closed"}'); return ws.close(); }
    const key = q.get('w');
    const send = d => { if (ws.readyState === 1 && ws.bufferedAmount < 200_000) ws.send(d); };
    let w, p;
    // Wait for a profile before allocating a world or announcing a player.
    const timeout = setTimeout(() => ws.close(), 4000);
    function join(profile) {
      clearTimeout(timeout);
      w = hall.pick(KEY.test(key ?? '') ? key : '');
      p = w?.join(send, profile);
      if (!p) { ws.send('{"t":"full"}'); return ws.close(); }
      ws.send(JSON.stringify(w.hello(p, Date.now(), { inst, up: Date.now() - born, here: hall.count, place })));
      w.all({ t: 'new', id: p.id, name: p.name, look: p.look }, p);
      run();
    }
    ws.on('message', (d, bin) => {
      if (ws.readyState !== 1) return;
      const isBin = typeof bin === 'boolean' ? bin : Buffer.isBuffer(d);
      if (!p) {
        if (isBin || d.length > 300) return ws.close();
        let m;
        try { m = JSON.parse(d.toString()); } catch { return ws.close(); }
        if (m?.t !== 'join' || typeof m.name !== 'string' || !Number.isInteger(m.look)) return ws.close();
        return join({ name: m.name, look: m.look });
      }
      const now = Date.now(); if (now - p.win > 1000) { p.win = now; p.msgs = 0; } if (++p.msgs > 45) return p.msgs > 300 ? ws.close() : undefined;
      if (isBin) return w.state(p, d);
      const s = d.toString(); if (s.length > 300) return;
      try { w.say(p, JSON.parse(s), now); } catch { }
    });
    ws.on('close', () => { clearTimeout(timeout); if (p) { w.leave(p); hall.close(w); } });
    ws.on('error', () => { });
    // Older tabs wait for a greeting. Rejoin anonymously without reading a profile from the URL.
    if (q.has('n')) join({});
  });
  return hall;
}
