// Traffic round the complex, pure maths (no three, no DOM: runs in Node tests): Highway 2, Yael Man street,
// the south road and the road by the fields, along the real lanes of src/data/site.js.
// Every car drives along a path (a lane) with the Intelligent Driver Model: it follows the nearest thing ahead
// on its lane - a car, someone on a crossing, the player, a car cutting in from another lane - and so slows,
// stops short and pulls away smoothly. Where a neighbour lane runs alongside, a car stuck behind something moves over.
// A path ends out of sight; the car comes back at the start of some path as another car, far from the viewer.
// A car: { path, s (along it), off (metres to the right of the lane's centre), x, z, hx, hz (heading), v, len, ... }
import { SITE } from './site/plan.js';

export const LANE_HALF = 1.15;        // half width of a car's swept path
export const IDM = { a: 1.4, b: 2.2, T: 1.35, s0: 2.4, s0Stop: 0.7, s0Obst: 2.2, delta: 4 };
const BRAKE_HARD = 5.5;               // m/s2: beyond this a car can't stop for a crossing: it goes
const PREDICT = 1.0;                  // s: things are also tested where they will be
const SWERVE = 0.9;                   // m: the most a car edges over round a partial block
const STARTLE = { closing: 6, cross: 1.5, every: 8 };   // startle beep: m/s, s, s
const HWY_Z = [-430, 580];            // the drawn stretch of the highway lanes (they run on into the haze)

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- the lanes
export const PATHS = SITE.paths.map((q) => {
  const pts = q.k === 'hwy' ? q.p.filter((p) => p[1] > HWY_Z[0] && p[1] < HWY_Z[1]) : q.p, n = pts.length;
  const s = new Float64Array(n), cap = new Float64Array(n).fill(q.v * 1.15);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  // slower in the bends (sideways 2.4 m/s2), and slowing down in time for them
  const K = q.k === 'hwy' ? 1 : 3;
  for (let i = K; i < n - K; i++) {
    const a = pts[i - K], b = pts[i], c = pts[i + K], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))) / ((l1 + l2) / 2);
    if (turn > 1e-4) cap[i] = Math.min(cap[i], Math.max(4, Math.sqrt(2.4 / turn)));
  }
  for (let i = n - 2; i >= 0; i--) cap[i] = Math.min(cap[i], Math.sqrt(cap[i + 1] ** 2 + 2 * 1.5 * (s[i + 1] - s[i])));
  const cuts = SITE.crossings.map((c, k) => {      // where the lane runs over each pedestrian crossing
    let s0 = Infinity, s1 = -Infinity;
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 8; j++) { const f = j / 8, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f; if (x > c[0] && x < c[1] && z > c[2] && z < c[3]) { const v = s[i] + (s[i + 1] - s[i]) * f; s0 = Math.min(s0, v); s1 = Math.max(s1, v); } }
    return s0 < Infinity ? { k, s0, s1 } : null;
  }).filter(Boolean);
  return { id: q.id, hwy: q.k === 'hwy', v: q.v, pts, s, cap, n, len: s[n - 1], cuts, beside: [] };
});
PATHS.forEach((p, i) => { p.i = i; });
// lanes that run side by side (a car may move between them)
for (const [a, b] of [['n0', 'n1'], ['n1', 'n2'], ['n2', 'n3'], ['s0', 's1'], ['s1', 's2'], ['s2', 's3'], ['in0', 'in1'], ['out0', 'out1']]) { const p = PATHS.find((q) => q.id === a), r = PATHS.find((q) => q.id === b); if (p && r) { p.beside.push(r); r.beside.push(p); } }

// position and heading at s along a path
export function at(p, s, out = {}) {
  s = Math.max(0, Math.min(p.len - 1e-6, s));
  let lo = 0, hi = p.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.s[m] <= s) lo = m; else hi = m; }
  const f = (s - p.s[lo]) / (p.s[hi] - p.s[lo]), a = p.pts[lo], b = p.pts[hi], h = (i) => { const u = p.pts[Math.max(0, i - 1)], v = p.pts[Math.min(p.n - 1, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[0] - u[0]) / l, (v[1] - u[1]) / l]; };
  const p0 = h(lo), p1 = h(hi); let hx = p0[0] + (p1[0] - p0[0]) * f, hz = p0[1] + (p1[1] - p0[1]) * f; const l = Math.hypot(hx, hz) || 1; hx /= l; hz /= l;
  out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f; out.hx = hx; out.hz = hz; out.cap = p.cap[lo] + (p.cap[hi] - p.cap[lo]) * f; return out;
}
// which lanes pass near a point: a 4 m grid holding the nearest stretch of every lane within ~7 m
const CELL = 4, near = new Map(), key = (i, j) => (i + 2048) * 8192 + (j + 2048);
for (const p of PATHS) for (let i = 0; i + 1 < p.n; i++) {
  const a = p.pts[i], b = p.pts[i + 1], L = p.s[i + 1] - p.s[i];
  for (let d = 0; d < L; d += 2) {
    const x = a[0] + (b[0] - a[0]) * d / L, z = a[1] + (b[1] - a[1]) * d / L;
    for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) {
      const ci = Math.floor(x / CELL) + u, cj = Math.floor(z / CELL) + v, dd = Math.hypot((ci + 0.5) * CELL - x, (cj + 0.5) * CELL - z); if (dd > 8) continue;
      const k = key(ci, cj); let m = near.get(k); if (!m) near.set(k, (m = [])); let e = m.find((q) => q.p === p && Math.abs(q.s - (p.s[i] + d)) < 40); if (!e) m.push({ p, s: p.s[i] + d, d: dd }); else if (dd < e.d) { e.s = p.s[i] + d; e.d = dd; }
    }
  }
}
const _q = {};
// fn(path, s, lat): every lane near (x, z), with the distance along it and to its right
export function onLanes(x, z, fn) {
  const m = near.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!m) return;
  for (const e of m) { let s = e.s; for (let k = 0; k < 2; k++) { at(e.p, s, _q); s += (x - _q.x) * _q.hx + (z - _q.z) * _q.hz; } if (s < -2 || s > e.p.len + 2) continue; at(e.p, s, _q); fn(e.p, s, -(x - _q.x) * _q.hz + (z - _q.z) * _q.hx, _q); }
}

// Model / colour dealer: bodies and paints are dealt from shuffled decks (every one before any repeats) and never
// match the car being followed; a classic convertible now and then.
export function createPicker({ kinds, lens, paints, classicLen = 5.76, classicShare = 0.05, classicFree = () => 0 }) {
  const decks = new Map();
  const deal = (src, rnd) => {
    let d = decks.get(src);
    if (!d || !d.length) { d = src.slice(); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } decks.set(src, d); }
    return d.pop();
  };
  return (rnd, prev) => {
    if ((classicFree() > 0 && !prev?.classic && rnd() < classicShare) || !kinds.length) return { model: 'classic', len: classicLen, classic: true };
    let model = deal(kinds, rnd);
    for (let t = 0; t < 4 && kinds.length > 1 && model === prev?.model; t++) model = deal(kinds, rnd);
    let color = deal(paints, rnd);
    for (let t = 0; t < 6 && paints.length > 1 && color === prev?.color; t++) color = deal(paints, rnd);
    return { model, len: lens[model] + 0.1, color };
  };
}

// opts: { count, seed, pickModel(rnd, prev) -> { model, len, classic, color } }
export function createTrafficSim({ count = 4, seed = 11, pickModel = () => ({ model: 'sedan', len: 4.8 }) } = {}) {
  const rnd = rng(seed), cars = [], hwy = PATHS.filter((p) => p.hwy), city = PATHS.filter((p) => !p.hwy);
  let t = 0, ids = 0;
  const clearT = SITE.crossings.map(() => 0);
  const things = PATHS.map(() => []);                 // per lane: what stands or moves on it this frame
  const place = (c) => { at(c.path, c.s, c._p); const p = c._p; c.x = p.x - p.hz * c.off; c.z = p.z + p.hx * c.off; c.hx = p.hx; c.hz = p.hz; c.dir = p.hz >= 0 ? 1 : -1; };
  function makeCar(path, s, prev = null) {
    const m = pickModel(rnd, prev), v0 = path.v * (0.86 + rnd() * 0.2);
    const c = { id: ++ids, path, s, off: 0, offV: 0, v: v0, v0, a: 0, len: m.len, model: m.model, classic: !!m.classic, color: m.color, _p: {}, hwy: path.hwy,
      braking: false, reason: null, blockedT: 0, stunT: 0, honk: 0, honked: false, hidden: false, respawns: 0, startleT: 0, honkAnim: 0, ignoreT: 0, laneT: rnd() * 4, moves: 0, active: true, progress: 0.5, speed: v0 };
    place(c); return c;
  }
  // the first spread: the highway takes most of the cars, the streets of the complex the rest
  const nCity = Math.max(2, Math.round(count * 0.36)), spread = (list, n) => { for (let i = 0; i < n; i++) { const p = list[i % list.length], k = Math.floor(i / list.length), m = Math.ceil(n / list.length); cars.push(makeCar(p, p.len * ((k + (i % list.length) / list.length * 0.5 + 0.1 + 0.4 * rnd()) / m), cars[cars.length - 1])); } };
  spread(city, Math.min(nCity, count)); spread(hwy, Math.max(0, count - nCity));

  function collect(peds, obstacles) {
    for (const l of things) l.length = 0;
    for (const o of obstacles) {
      const r = o.r ?? 0.3, vx = o.vx ?? 0, vz = o.vz ?? 0, moving = Math.hypot(vx, vz) > 0.3;
      onLanes(o.x, o.z, (p, s, lat, q) => { if (Math.abs(lat) < 5) things[p.i].push({ s, lat, r, v: moving ? vx * q.hx + vz * q.hz : 0, w: moving ? -vx * q.hz + vz * q.hx : 0, o, car: null }); });
    }
    // cars on other lanes that cross or join this one
    for (const c of cars) {
      if (c.hidden) continue;
      for (const k of [-0.36, 0, 0.36]) onLanes(c.x + c.hx * c.len * k, c.z + c.hz * c.len * k, (p, s, lat, q) => { if (p !== c.path && Math.abs(lat) < LANE_HALF + 1.6) things[p.i].push({ s, lat, r: 0.95, v: c.v * (c.hx * q.hx + c.hz * q.hz), w: c.v * (-c.hx * q.hz + c.hz * q.hx), o: null, car: c }); });
    }
    for (let i = 0; i < clearT.length; i++) { const c = SITE.crossings[i]; for (const p of peds) if (p.x > c[0] - 0.8 && p.x < c[1] + 0.8 && p.z > c[2] - 0.6 && p.z < c[3] + 0.6) { clearT[i] = 0.9; break; } }
  }
  // what a car on lane `p` at s must follow: the gap to it (bumper to bumper) and its speed
  function leader(c, p = c.path, s = c.s, off = c.off) {
    let gap = Infinity, vl = 0, s0 = IDM.s0, reason = null, hit = null, cut = false;
    const front = s + c.len / 2;
    for (const o of cars) { if (o === c || o.path !== p || o.hidden || o.s <= s) continue; const d = o.s - o.len / 2 - front; if (d < gap) { gap = Math.max(d, 0); vl = o.v; s0 = IDM.s0; reason = 'car'; hit = o; } }
    for (const q of things[p.i]) {
      if (q.car && (q.car === c || (c.ignoreT > 0))) continue;
      let pred = false; if (Math.abs(q.lat - off) > LANE_HALF + q.r) { if (Math.abs(q.lat + q.w * PREDICT - off) > LANE_HALF + q.r || Math.abs(q.w) < 0.4) continue; pred = true; }
      const d = q.s + (pred ? q.v * PREDICT : 0) - q.r - front; if (d < -c.len * 0.55 || d >= gap) continue;
      if (q.car && q.car.path !== p && q.car.s > 6 && q.s < s + c.len * 0.3) continue;       // (already beside me: it gives way)
      gap = Math.max(d, 0); vl = Math.max(0, q.v); s0 = IDM.s0Obst; reason = q.car ? 'merge' : 'obstacle'; hit = q.o ?? q.car; cut = pred;
    }
    const brake = (c.v * c.v) / (2 * BRAKE_HARD);
    for (const x of p.cuts) { const d = x.s0 - 1.6 - front; if (d > -0.4 && d < 60 && d < gap && clearT[x.k] > 0 && d > brake - 0.5) { gap = Math.max(d, 0); vl = 0; s0 = IDM.s0Stop; reason = 'crosswalk'; hit = null; } }
    return { gap, vl, s0, reason, hit, cut };
  }
  function swerve(c) {                                 // round something that only partly blocks the lane
    let best = 0;
    for (const q of things[c.path.i]) { if (q.car || q.s < c.s - c.len / 2 - q.r - 0.5 || q.s > c.s + c.len / 2 + 30 || Math.abs(q.v) + Math.abs(q.w) > 1) continue; const need = LANE_HALF + q.r + 0.25 - Math.abs(q.lat); if (need > 0 && need <= SWERVE && need > Math.abs(best)) best = -Math.sign(q.lat || 1) * need; }
    return best;
  }
  // move to a lane beside this one when it is clearly better and there is room
  function changeLane(c, L) {
    if (c.laneT > 0 || Math.abs(c.off) > 0.8 || !c.path.beside.length) return;
    const stuck = L.reason && L.gap < 14 + c.v * 1.6 && L.vl < c.v0 * 0.8 && L.reason !== 'crosswalk'; if (!stuck) return;
    c.laneT = 1.2 + rnd();
    for (const p of c.path.beside) {
      let to = null; onLanes(c.x, c.z, (q, s, lat) => { if (q === p && Math.abs(lat) < 5.2) to = { s, lat }; }); if (!to || to.s < 20 || to.s > p.len - 40) continue;
      let ok = true; for (const o of cars) if (o !== c && !o.hidden && o.path === p) { const d = o.s - to.s; if (d > 0 ? d < 11 + c.v * 0.5 : -d < 9 + Math.max(0, o.v - c.v) * 2.5) { ok = false; break; } }
      if (!ok) continue; const M = leader(c, p, to.s, 0); if (M.reason && M.gap < Math.max(L.gap + 8, 12)) continue;
      c.path = p; c.s = to.s; c.off = to.lat; c.moves++; c.laneT = 5; return;
    }
  }
  function tryRespawn(c, viewer) {
    const list = c.hwy ? hwy : city, p = list[Math.floor(rnd() * list.length)], a = p.pts[0]; if (viewer && Math.hypot(viewer.x - a[0], viewer.z - a[1]) < 130) return;
    let last = null; for (const o of cars) if (o !== c && !o.hidden && o.path === p && (!last || o.s < last.s)) last = o;
    if (last && last.s < 14 + p.v * (0.8 + rnd() * 2.6)) return;
    for (const o of cars) if (!o.hidden && Math.hypot(o.x - a[0], o.z - a[1]) < 17) return;      // (lanes that start together)
    const n = makeCar(p, 0, last); Object.assign(c, n, { id: c.id, respawns: c.respawns + 1, hidden: false });
  }

  const api = {
    cars, get time() { return t; }, get signal() { return 'green'; },
    // input: { peds: [{x, z}], obstacles: [{x, z, r, vx?, vz?, player?}], viewer: {x, z} }
    update(dt, { peds = [], obstacles = [], viewer = null } = {}) {
      dt = Math.min(dt, 0.1); t += dt; for (let i = 0; i < clearT.length; i++) clearT[i] = Math.max(0, clearT[i] - dt);
      collect(peds, obstacles);
      const n = dt > 0.034 ? 2 : 1, h = dt / n;
      for (let k = 0; k < n; k++) for (const c of cars) {
        if (c.hidden) { tryRespawn(c, viewer); continue; }
        if (c.stunT > 0) { c.stunT = Math.max(0, c.stunT - h); c.v = 0; c.a = 0; c.braking = true; c.reason = 'stunned'; c.speed = 0; continue; }     // bumped by the player: stopped, hazards on
        const L = leader(c); c.laneT -= h; c.ignoreT = Math.max(0, c.ignoreT - h); c.startleT = Math.max(0, c.startleT - h); c.honkAnim = Math.max(0, c.honkAnim - h);
        // a beep at the player: closing fast on them, or they cut across just ahead
        if (c.startleT <= 0 && L.reason === 'obstacle' && L.hit?.player) { const cl = c.v - L.vl; if ((cl > STARTLE.closing && L.gap < (cl * cl) / 6 + 4) || (L.cut && c.v > 1.5 && L.gap / c.v < STARTLE.cross)) { c.honk++; c.startleT = STARTLE.every; c.honkAnim = 1.1; c.startles = (c.startles ?? 0) + 1; } }
        changeLane(c, L);
        const want = Math.abs(c.off) > SWERVE + 0.3 ? 0 : swerve(c), rate = (0.35 + 0.16 * c.v) * h, d = Math.max(-rate, Math.min(rate, want - c.off)); c.off += d; c.offV = d / h;
        // the driver model, with the road's own speed limit in the bends
        const v0 = Math.max(1, Math.min(c.v0, c._p.cap ?? 99)); let acc = IDM.a * (1 - Math.pow(c.v / v0, IDM.delta));
        if (isFinite(L.gap)) { const ss = L.s0 + Math.max(0, c.v * IDM.T + (c.v * (c.v - L.vl)) / (2 * Math.sqrt(IDM.a * IDM.b))); acc -= IDM.a * (ss / Math.max(L.gap, 0.05)) ** 2; }
        acc = Math.max(-8, Math.min(IDM.a, acc)); c.v = Math.max(0, c.v + acc * h);
        if (L.reason && acc < 0 && c.v < 0.4 && L.gap < L.s0 + (L.reason === 'crosswalk' ? 2.5 : 0.6)) c.v = 0;
        const hold = L.reason === 'car' ? 1 : L.reason === 'crosswalk' ? 0.1 : 0.8; if (L.reason && L.gap - c.v * h < hold) c.v = Math.min(c.v, Math.max(0, (L.gap - hold) / h) * 0.5);
        c.s += c.v * h; c.a = acc; c.reason = L.reason; c.braking = acc < -0.35 || (c.v < 0.4 && !!L.reason && L.gap < 12);
        // blocked: two cars waiting for each other sort it out; anything else gets a horn after 4 s
        if (c.v < 0.2 && (L.reason === 'obstacle' || L.reason === 'merge')) { c.blockedT += h; if (L.reason === 'merge' && c.blockedT > 1.6 + (c.id % 5) * 0.5) { c.ignoreT = 3; c.blockedT = 0; } } else { c.blockedT = 0; c.honked = false; }
        if (c.blockedT > 4 && !c.honked) { c.honked = true; c.honk++; c.honkAnim = 1.1; }
        if (c.s >= c.path.len - 1) { c.hidden = true; c.v = 0; } else place(c);
        c.speed = c.v; c.progress = c.hidden ? 1 : 0.5; c.active = !c.hidden;
      }
      return api;
    },
    // the player takes car c (stopped): it leaves the lane; its slot comes back later as another car
    detach(c) { if (!c || c.hidden) return false; Object.assign(c, { hidden: true, v: 0, a: 0, off: 0, active: false, speed: 0 }); return true; },
  };
  return api;
}
