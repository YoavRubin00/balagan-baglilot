// One world = one room in the memory of one server instance. Pure logic, no sockets, so the tests can drive it.
export const CAP = 24;              // players in a world
export const TICK = 100;            // ms between snapshots
export const REC = 14;              // bytes per player in a snapshot
export const IDLE_CAR = 90_000;     // a car left alone goes back to where it belongs
export const REACH = 95;            // m: a hit from further away is not believed
export const SAFE = 5_000;          // ms after a fall in which nobody can knock you down again
export const BACK = 7_000;          // ms after dying (3.9 s of them on the ground) in which nothing touches you
export const NEAR = 12;             // m: a car further away than this ran nobody over
const HURT = [40, 12, 0, 170, 0, 0, 26, 0];   // by weapon number: pistol, flip-flop, water, falafel, ..., 6 bare hands
const REST = 7_000, HEAL = 10;      // left alone this long (ms), health comes back at this rate (a second)
const mode = r => r[1] & 7, at = r => [r.readInt16LE(2) / 25, r.readInt16LE(4) / 25];
const vec = (a, m) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? a.map(v => Math.round(Math.max(-m, Math.min(m, v)) * 100) / 100) : null;
import { cleanName } from './name.js';
export { cleanName };
export class World {
  constructor(key, now = Date.now(), { weapons = true, kill = true, over = true } = {}) { this.weapons = weapons; this.kill = kill; this.over = over; this.key = key; this.born = now; this.players = new Map(); this.cars = new Map(); this.spots = new Map(); this.seed = (Math.random() * 2 ** 31) | 0; this.score = new Map(); }
  get full() { return this.players.size >= CAP; }
  freeId() { for (let i = 1; i < 256; i++) if (!this.players.has(i)) return i; return 0; }
  join(send, { name, look = 0 } = {}) {
    if (this.full) return null;
    const id = this.freeId(), p = { id, send, name: cleanName(name) || 'שחקן ' + id, look: look & 255, rec: null, at: 0, msgs: 0, win: 0, hitWin: 0, hits: 0, safe: 0, fell: 0, hp: 100, hurtAt: 0 };
    this.players.set(id, p);
    return p;
  }
  hello(p, now, extra) {
    return { t: 'hi', id: p.id, name: p.name, seed: this.seed, clock: now - this.born, key: this.key, weapons: this.weapons ? 1 : 0, kill: this.kill ? 1 : 0, over: this.over ? 1 : 0,
      players: [...this.players.values()].filter(o => o !== p).map(o => ({ id: o.id, name: o.name, look: o.look })),
      cars: [...this.cars].map(([k, c]) => [k, c.by, c.pos]), spots: [...this.spots].map(([k, by]) => [k, by]), ...extra };
  }
  all(msg, but) { const s = typeof msg === 'string' ? msg : JSON.stringify(msg); for (const o of this.players.values()) if (o !== but) o.send(s); }
  leave(p, now = Date.now()) {
    if (this.players.get(p.id) !== p) return;
    this.players.delete(p.id);
    for (const [k, c] of this.cars) if (c.by === p.id) { c.by = 0; c.free = now; if (p.rec) c.pos = [...at(p.rec), +(p.rec[6] / 256 * Math.PI * 2).toFixed(2)]; this.all({ t: 'left', k, pos: c.pos }); }
    for (const [k, by] of this.spots) if (by === p.id) this.spots.delete(k);
    this.all({ t: 'bye', id: p.id });
  }
  // position record from a client, 13 bytes without the id. Kept as it is and handed on once per tick.
  state(p, buf) { if (buf.length !== REC) return; const r = Buffer.from(buf); r[0] = p.id; p.rec = r; }
  say(p, m, now = Date.now()) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'car') {               // first come, first served; everyone hears the same answer
      const k = m.k | 0; if (k < 0 || k > 4095) return;
      const c = this.cars.get(k);
      if (c && c.by && c.by !== p.id) return p.send(JSON.stringify({ t: 'car', k, by: c.by, no: 1 }));
      for (const [k2, c2] of this.cars) if (c2.by === p.id && k2 !== k) { c2.by = 0; c2.free = now; this.all({ t: 'left', k: k2, pos: c2.pos }); }
      this.cars.set(k, { by: p.id, pos: c?.pos ?? null, free: 0 });
      this.all({ t: 'car', k, by: p.id });
    } else if (m.t === 'left') {
      const c = this.cars.get(m.k | 0); if (!c || c.by !== p.id) return;
      const pos = vec(m.pos, 900);
      c.by = 0; c.pos = pos; c.free = now;
      this.all({ t: 'left', k: m.k | 0, pos }, p);
    } else if (m.t === 'spot') {       // a parking spot: one owner at a time
      const k = m.k | 0; if (k < 0 || k > 4095) return;
      if (m.off) { if (this.spots.get(k) === p.id) { this.spots.delete(k); this.all({ t: 'spot', k, by: 0 }); } return; }
      const by = this.spots.get(k);
      if (by && by !== p.id) return p.send(JSON.stringify({ t: 'spot', k, by, no: 1 }));
      this.spots.set(k, p.id); this.all({ t: 'spot', k, by: p.id });
    } else if (m.t === 'shot') {       // seen and heard by the others; it hurts nobody by itself
      const o = vec(m.o, 900), d = vec(m.d, 60); if (!this.weapons || !o || !d) return;
      this.all({ t: 'shot', id: p.id, w: m.w & 7, o, d }, p);
    } else if (m.t === 'hit') {        // knocked over: only someone on foot, near enough, and not twice in a row
      const v = this.players.get(m.id | 0); if (!this.weapons || !v || v === p || !v.rec || !p.rec || mode(v.rec) || now < v.safe) return;
      if (now - p.hitWin > 1000) { p.hitWin = now; p.hits = 0; } if (++p.hits > 5) return;
      const w = m.w & 7, [ax, az] = at(p.rec), [bx, bz] = at(v.rec), d = Math.hypot(ax - bx, az - bz); if (d > (w === 6 ? 5 : REACH)) return;
      const k = Math.max(0, Math.min(1, Number.isFinite(+m.k) ? +m.k : 1));
      this.hurt(p, v, m, now, { w, dmg: Math.round(HURT[w] * k * (m.h && !w ? 4 : 1)), fall: w === 1 || w === 3 });
    } else if (m.t === 'over') {       // run over: by someone driving, moving by their own account, right there
      const v = this.players.get(m.id | 0); if (!this.over || !v || v === p || !v.rec || !p.rec || mode(v.rec) || now < v.safe || (mode(p.rec) !== 1 && mode(p.rec) !== 2)) return;
      const own = Math.hypot(p.rec.readInt8(8), p.rec.readInt8(9)) / 4, [ax, az] = at(p.rec), [bx, bz] = at(v.rec); if (own < 2.5 || Math.hypot(ax - bx, az - bz) > NEAR) return;
      const sp = Math.max(0, Math.min(+m.sp || 0, own + 6, 45)); if (sp < 3) return;
      this.hurt(p, v, m, now, { w: 7, dmg: sp >= 7.8 ? 220 : Math.round((sp - 1.6) * 13), fall: true, sp: +sp.toFixed(1) });
    } else if (m.t === 'died') {       // not by another player (the mall's security): the same few seconds of peace
      p.hp = 100; p.safe = now + BACK;
    } else if (m.t === 'do') {         // emotes, horn, ready-made phrases. No free text anywhere.
      this.all({ t: 'do', id: p.id, e: m.e & 63 }, p);
    } else if (m.t === 'ping') p.send(JSON.stringify({ t: 'pong', c: m.c, clock: now - this.born }));
  }
  // one player hurts another. Without `kill` this is only a fall, and nobody falls twice in a row
  hurt(p, v, m, now, { w, dmg, fall, sp = 0 }) {
    const dx = +m.dx || 0, dz = +m.dz || 0, l = Math.hypot(dx, dz) || 1, out = { t: 'hit', id: v.id, by: p.id, w, dx: +(dx / l).toFixed(2), dz: +(dz / l).toFixed(2) }; if (sp) out.sp = sp;
    if (!this.kill) { v.safe = now + SAFE; return this.all({ ...out, fall: 1 }); }
    if (now - v.hurtAt > REST) v.hp = Math.min(100, v.hp + (now - v.hurtAt - REST) / 1000 * HEAL); v.hurtAt = now; v.hp -= dmg; out.dmg = dmg;
    if (v.hp <= 0) { v.hp = 100; v.hurtAt = 0; v.safe = now + BACK; out.dead = 1; } else if (fall && now > v.fell) { v.fell = now + SAFE + 1000; out.fall = 1; }
    this.all(out);
  }
  tick(now = Date.now()) {
    for (const [k, c] of this.cars) if (!c.by && c.free && now - c.free > IDLE_CAR) { this.cars.delete(k); this.all({ t: 'back', k }); }
    const recs = []; for (const p of this.players.values()) if (p.rec) recs.push(p.rec);
    if (!recs.length) return;
    const head = Buffer.alloc(6); head[0] = 2; head[1] = recs.length; head.writeUInt32LE((now - this.born) >>> 0, 2);
    const buf = Buffer.concat([head, ...recs]);
    for (const p of this.players.values()) p.send(buf);
  }
}
export class Hall {                   // all the worlds of one instance
  constructor(max = 40, opts = {}) { this.worlds = new Map(); this.max = max; this.opts = opts; }
  pick(key) {
    if (key) { const w = this.worlds.get(key); if (w) return w.full ? null : w; if (key.startsWith('p-')) return this.open(key); }   // (an open world that is gone: whichever one is open now)
    let best = null; for (const w of this.worlds.values()) if (!w.full && !w.key.startsWith('p-') && (!best || w.players.size > best.players.size)) best = w;
    return best ?? this.open('g' + (this.worlds.size + 1) + Math.random().toString(36).slice(2, 5));
  }
  open(key) { if (this.worlds.size >= this.max) return null; const w = new World(key, Date.now(), this.opts); this.worlds.set(key, w); return w; }
  close(w) { if (!w.players.size) this.worlds.delete(w.key); }
  tick(now) { for (const w of this.worlds.values()) w.tick(now); }
  get count() { let n = 0; for (const w of this.worlds.values()) n += w.players.size; return n; }
}
