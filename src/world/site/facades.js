// The walls of the complex. Along the shopping streets: a row of shop units on two levels, a gallery with a black railing,
// signs, lamps under the gallery. Along the outside: plain cladding, white wavy fins toward the highway, posters, service doors.
import { SITE, ROOMS } from './plan.js';
import { Buf, frame, P, lbox, fquad, signQuad, flat, mulberry32, cyl } from './geo.js';

export const Y = { base: 0.15, glass: 4.3, sign0: 4.42, sign1: 6.05, slab0: 6.2, slab1: 6.55, rail: 7.62, up0: 6.65, up1: 9.7, top0: 9.85 };
const CHUNK = 64, S0 = -0.25;                                        // S0: how far the shop glass stands back

// geometry collected per material and per 64 m square
export function createBins() {
  const m = new Map();
  return {
    all: () => m.values(),
    get(kind, x, z) {
      const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK), k = `${kind}|${i}|${j}`; let b = m.get(k);
      if (!b) { m.set(k, b = { kind, buf: new Buf(), box: { x0: i * CHUNK, x1: (i + 1) * CHUNK, z0: j * CHUNK, z1: (j + 1) * CHUNK } }); b.buf.fr = []; b.buf.rm = []; b.buf.tn = []; }
      return b.buf;
    },
  };
}

// [colour, surface pattern] of one house front, and how often it comes
const LOOK = [[0xf1eee7, 0, 5], [0xe4ddd0, 1, 4], [0xb7b8b6, 1, 4], [0x2c2e32, 2, 3], [0x9c5238, 3, 2], [0xa27242, 4, 2], [0xf3f2ee, 5, 3], [0x26282b, 1, 3], [0xd8d6d0, 6, 2], [0x8fb3c4, 1, 1], [0xb52468, 1, 1], [0xe3b32b, 1, 1]];
const BAG = LOOK.flatMap((l) => Array(l[2]).fill(l));
const STYLE = { fashion: 0, shoes: 1, food: 2, cafe: 2, tech: 3, paper: 4, toys: 4, sport: 4, mangal: 4, vacant: 5 };

// everyday shops that need no joke, for the rest of the streets
const PLAIN = [['אופטיקה', 'tech'], ['מאפייה', 'food'], ['תכשיטים', 'paper'], ['ספרים', 'paper'], ['פרחים', 'paper'], ['שעונים', 'tech'], ['צעצועים', 'toys'], ['כלי בית', 'toys'], ['קוסמטיקה', 'paper'], ['גלידה', 'food'], ['מתנות', 'toys'], ['תיקים', 'shoes'], ['מצעים', 'fashion'], ['בגדי ים', 'fashion'], ['ג׳ינס', 'fashion'], ['תינוקות', 'fashion'], ['ספורט', 'sport'], ['מספרה', 'tech'], ['סושי', 'food'], ['המבורגר', 'food'], ['קפה', 'cafe'], ['חיות מחמד', 'toys'], ['בית מרקחת', 'paper'], ['סלולר', 'tech']];
const PAL = [['#f6f4ef', '#1c1d20'], ['#1c1d20', '#f6f4ef'], ['#e9e3d8', '#4a3527'], ['#22323f', '#e9f1f4'], ['#f4d9d2', '#7a2a2f'], ['#dfe8da', '#2b4a33'], ['#3b2a24', '#f3dfc4'], ['#ffffff', '#b3282d']];
export const PLAIN_SHOPS = PLAIN.map(([name, kind], i) => ({ id: 'p' + i, name, kind, icon: null, ground: PAL[(i * 3) % PAL.length][0], ink: PAL[(i * 3) % PAL.length][1], w: 2 }));
export const SOON = { id: 'soon', name: 'בקרוב', kind: 'vacant', icon: null, ground: '#f4f2ee', ink: '#34363a', w: 2 };

const isIn = (w) => w && w.L >= 3.2 && (w.f === 'in' || (w.b === 'spine' && w.f === 'east' && w.L > 100 && w.a[0] > 0));
const depthOf = (w) => (w.gap >= 10 ? 2.6 : w.gap >= 7.5 ? 2.0 : 1.5);

export function buildFacades({ bins, shops, signs, boards, lod }) {
  const W = SITE.walls.map((w) => ({ ...w, t: [(w.c[0] - w.a[0]) / w.L, (w.c[1] - w.a[1]) / w.L], h: SITE.buildings.find((b) => b.id === w.b).h })), near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02;
  for (const w of W) { w.N = [w.t[1], -w.t[0]]; w.next = W.find((q) => q.b === w.b && near(q.a, w.c)); if (w.next) w.next.prev = w; w.F = frame(w.a, w.t); w.shop = isIn(w); w.d = depthOf(w); }
  // --- units
  const units = [], rnd = mulberry32(7741);
  for (const w of W) {
    if (!w.shop) continue;
    const rooms = ROOMS.filter((r) => r.b === w.b && Math.abs((r.a[0] - w.a[0]) * w.N[0] + (r.a[1] - w.a[1]) * w.N[1]) < 0.05).map((r) => { const s = (r.a[0] - w.a[0]) * w.t[0] + (r.a[1] - w.a[1]) * w.t[1], e = (r.c[0] - w.a[0]) * w.t[0] + (r.c[1] - w.a[1]) * w.t[1]; return { r, s: Math.min(s, e), e: Math.max(s, e) }; }).filter((q) => q.s > -0.5 && q.e < w.L + 0.5);
    const put = (s, e, room = null) => { const n = room ? 1 : Math.max(1, Math.round((e - s) / 8.4)); for (let i = 0; i < n; i++) { const x0 = s + (e - s) * i / n, x1 = s + (e - s) * (i + 1) / n, m = P(w.F, (x0 + x1) / 2, 0, 0); units.push({ w, x0, x1, room, x: m[0], z: m[2], seed: rnd() }); } };
    let s = 0; for (const q of rooms.sort((a, b) => a.s - b.s)) { if (q.s - s > 1.2) { put(s, q.s); s = q.s; } put(s, w.L - q.e < 1.2 ? w.L : q.e, q.r.id); s = w.L - q.e < 1.2 ? w.L : q.e; } if (w.L - s > 0.5) put(s, w.L);
  }
  // who is where: our own shops nearest the start and the square, the everyday ones further out
  const named = shops.filter((s) => !units.some((u) => u.room === s.id)), rank = (u) => Math.min(Math.hypot(u.x - 0.4, u.z - 122), Math.hypot(u.x + 14, u.z - 164) + 4, Math.hypot(u.x + 14, u.z - 40) + 26) + u.seed * 9;
  const free = units.filter((u) => !u.room && u.x1 - u.x0 > 4).sort((a, b) => rank(a) - rank(b)); let k = 0;
  for (const u of units) if (u.room) u.s = shops.find((s) => s.id === u.room);
  for (const u of free) { u.s = k < named.length ? named[k] : k % 9 === 4 ? SOON : PLAIN_SHOPS[(k * 7 + 5) % PLAIN_SHOPS.length]; k++; }
  for (const u of units) u.s ??= SOON;
  let look = BAG[0], left = 0, wasW = null;
  for (const u of units) { if (left-- <= 0 || u.w !== wasW) { let l; do l = BAG[Math.floor(rnd() * BAG.length)]; while (l === look); look = l; left = rnd() < 0.45 ? 1 : 0; u.cap = Math.floor(rnd() * 3) * 0.42; } else u.cap = units[units.indexOf(u) - 1].cap; u.look = look; wasW = u.w; }
  const hex = (h) => parseInt(h.slice(1), 16), lin = (h) => { const c = new Buf().color(hex(h)).c; return c; };

  function pane(u, x0, x1, y0, y1, yb, s, z = S0) {
    const w = u.w, g = bins.get('glass', u.x, u.z), n0 = g.pos.length / 3; fquad(g, w.F, x0, x1, y0, y1, z); const o = P(w.F, x0, 0, z), n1 = g.pos.length / 3, c = lin(s.ground), st = STYLE[s.kind] ?? 0, sd = (u.seed * 7.13 + yb * 0.37) % 1;
    for (let i = n0; i < n1; i++) { g.fr.push(o[0], o[2], w.t[0], w.t[1]); g.rm.push(x1 - x0, yb, st, sd); g.tn.push(c[0], c[1], c[2], w.gap > 40 ? 99 : w.gap); }
  }
  const post = (b, F, x, y0, y1, z, r) => lbox(b, F, x - r, x + r, y0, y1, z - r, z + r, '-y');
  function sign(u, y, h, s, maxW, z) { const cell = signs.cells[s.id]; if (!cell) return 0; let w = h * cell.aspect; if (w > maxW) { h *= maxW / w; w = maxW; } const b = bins.get('sign', u.x, u.z); signQuad(b, P(u.w.F, (u.x0 + u.x1) / 2, y, z), u.w.F.Z, w, h, cell.sign, 0.015); return w; }

  for (const u of units) {
    const { w, x0, x1, s } = u, F = w.F, c = bins.get('clad', u.x, u.z), m = bins.get('metal', u.x, u.z), L = bins.get('lamp', u.x, u.z), wd = x1 - x0, h = w.h + u.cap, [col, sty] = u.look, small = wd < 4;
    c.color(col).style(sty);
    // ground floor: two piers, the glass standing back between them, the sign band above
    const p = small ? 0.25 : 0.3 + 0.25 * (u.seed > 0.5), a = x0 + p, b = x1 - p;
    for (const [q0, q1] of [[x0, a], [b, x1]]) lbox(c, F, q0, q1, Y.base, Y.glass, S0, 0.04, '-z-y+y');
    lbox(c, F, x0, x1, Y.glass, Y.slab0, S0, 0.04, '-z+y');
    if (!u.room) {
      pane(u, a, b, Y.base, Y.glass, Y.base, s);
      m.color(0x17181b).style(0); lbox(m, F, a, b, Y.base, Y.base + 0.12, S0, S0 + 0.06, '-y-z'); lbox(m, F, a, b, Y.glass - 0.08, Y.glass, S0, S0 + 0.06, '+y-z');
      const n = Math.max(2, Math.round((b - a) / 1.9)), dr = Math.floor(n / 2 - (u.seed > 0.6)); for (let i = 0; i <= n; i++) lbox(m, F, a + (b - a) * i / n - 0.025, a + (b - a) * i / n + 0.025, Y.base, Y.glass, S0, S0 + 0.05, '-y+y-z');
      const d0 = a + (b - a) * dr / n, d1 = a + (b - a) * (dr + 1) / n; lbox(m, F, d0, d1, 2.75, 2.82, S0, S0 + 0.06, '-z'); m.color(0xb9bcc0); lbox(m, F, d1 - 0.2, d1 - 0.165, 0.95, 1.75, S0 + 0.05, S0 + 0.09);
    }
    // Brushed kick plates, card readers and a narrow intercom faceplate.
    // Kept in the existing metal batches and limited to full-width bays.
    if (!small && !u.room && s !== SOON) {
      m.color(0x807c71);
      for (const [q0,q1] of [[x0,a],[b,x1]]) lbox(m,F,q0,q1,Y.base,Y.base+.17,.04,.068,'-z-y');
      const x = (x1+b)/2;
      m.color(0x23272a); lbox(m,F,x-.082,x+.082,1.2,1.48,.046,.091,'-z');
      m.color(0x858880); fquad(m,F,x-.063,x+.063,1.224,1.335,.093);
      m.color(0x9bd9b8); fquad(m,F,x-.032,x+.032,1.414,1.434,.093);
    }
    // the shop's own board: its colours, its letters
    const bc = hex(s.ground), full = u.seed < 0.45 || small, bw = full ? wd - 0.1 : Math.min(wd - 1, 7.2), mx = (x0 + x1) / 2; c.color(bc).style(0); lbox(c, F, mx - bw / 2, mx + bw / 2, Y.sign0, Y.sign1, 0.04, 0.16, '-z');
    sign(u, (Y.sign0 + Y.sign1) / 2, 1.16, s, bw - 0.5, 0.16);
    if (!small && !full) { m.color(0x17181b); for (const q of [-1, 1]) lbox(m, F, mx + q * (bw / 2 + 0.05) - 0.04, mx + q * (bw / 2 + 0.05) + 0.04, Y.sign0 - 0.04, Y.sign1 + 0.04, 0.04, 0.2, '-z'); }
    // a small sign that sticks out over the pavement
    const cell = signs.cells[s.id]; if (cell?.icon && s.icon && !small) { const bx = u.seed < 0.5 ? x0 + 0.1 : x1 - 0.1, G2 = frame([P(F, bx, 0, 0)[0], P(F, bx, 0, 0)[2]], [F.Z[0], F.Z[2]]); m.color(0x17181b); lbox(m, G2, 0.05, 1.05, 4.02, 4.06, -0.02, 0.02); const sb = bins.get('sign', u.x, u.z), cc = P(G2, 0.6, 3.52, 0); c.color(bc); lbox(c, G2, 0.17, 1.03, 3.09, 3.95, -0.035, 0.035); signQuad(sb, cc, G2.Z, 0.72, 0.72, cell.icon, 0.05); signQuad(sb, cc, [-G2.Z[0], 0, -G2.Z[2]], 0.72, 0.72, cell.icon, 0.05); }
    // upper floor
    const up = u.seed > 0.62 || s === SOON ? PLAIN_SHOPS[Math.floor(u.seed * 977) % PLAIN_SHOPS.length] : s, kind = Math.floor(u.seed * 53) % 5; c.color(col).style(sty);
    if (small || kind === 4) {                       // closed front with a poster or slats
      fquad(c, F, x0, x1, Y.slab0, h, 0.04); if (!small) { if (u.seed * 31 % 1 < 0.5) { const pw = Math.min(wd - 1.4, 6), ph = pw / 2, bb = bins.get('poster', u.x, u.z), ce = boards.cells[Math.floor(u.seed * 791) % boards.cells.length]; m.color(0x17181b); lbox(m, F, mx - pw / 2 - 0.07, mx + pw / 2 + 0.07, 9.4 - ph / 2 - 0.07, 9.4 + ph / 2 + 0.07, 0.04, 0.12, '-z'); signQuad(bb, P(F, mx, 9.4, 0.12), F.Z, pw, ph, ce, 0.01); } else { c.color(0x8a6038).style(4); for (let q = x0 + 0.4; q < x1 - 0.3; q += 0.32) lbox(c, F, q, q + 0.09, 6.9, 11.2, 0.04, 0.26, '-z-y'); } }
    } else {
      const q = kind === 1 ? 0.9 : 0.45, ya = Y.up0, yb = kind === 2 ? 9.1 : Y.up1; for (const [q0, q1] of [[x0, x0 + q], [x1 - q, x1]]) lbox(c, F, q0, q1, Y.slab0, yb, S0, 0.04, '-z-y+y'); lbox(c, F, x0, x1, yb, h, S0, 0.04, '-z+y');
      pane({ ...u, seed: (u.seed * 3.7) % 1 }, x0 + q, x1 - q, ya, yb, Y.slab1, up); m.color(0x17181b); const n = Math.max(2, Math.round((wd - q * 2) / 2.1)); for (let i = 0; i <= n; i++) { const qx = x0 + q + (wd - q * 2) * i / n; lbox(m, F, qx - 0.025, qx + 0.025, ya, yb, S0, S0 + 0.05, '-y+y-z'); }
      const bh = 1.02, by = yb + 0.72; c.color(hex(up.ground)).style(0); if (kind !== 3) lbox(c, F, mx - wd * 0.36, mx + wd * 0.36, by - bh / 2, by + bh / 2, 0.04, 0.14, '-z'); sign(u, by, 0.8, kind === 3 ? { ...up } : up, wd * 0.66, 0.14);
    }
    m.color(0x2a2c30); lbox(m, F, x0, x1, h, h + 0.1, -0.35, 0.09); if (u.cap) { c.color(col).style(sty); for (const q of [x0, x1]) lbox(c, F, q - 0.02, q + 0.02, w.h - 0.4, h, -0.35, 0.03, '-z-y'); fquad(c, F, x0, x1, w.h - 0.4, h, -0.35); }
    // lamps under the gallery
    const nl = Math.max(1, Math.round(wd / 2.6)); for (let i = 0; i < nl; i++) { const q = x0 + wd * (i + 0.5) / nl, z = w.d * 0.55; L.quad(P(F, q - 0.09, Y.slab0 - 0.006, z - 0.09), P(F, q + 0.09, Y.slab0 - 0.006, z - 0.09), P(F, q + 0.09, Y.slab0 - 0.006, z + 0.09), P(F, q - 0.09, Y.slab0 - 0.006, z + 0.09), [0, -1, 0]); }
  }

  // --- the gallery of the upper floor, all along each street wall
  for (const w of W) {
    if (!w.shop) continue;
    const F = w.F, d = w.d, end = (q, sgn) => { if (!q) return 0; const conv = sgn * (w.t[0] * q.N[0] + w.t[1] * q.N[1]) > 0.5; return q.shop ? (conv ? q.d : -q.d) : 0; }, e0 = end(w.prev, -1), e1 = end(w.next, 1), g0 = -Math.max(0, e0), g1 = w.L + Math.max(0, e1);
    for (let s = g0; s < g1 - 0.01; s += 16) {                         // in pieces, so each lands in its own square
      const e = Math.min(g1, s + 16), o = P(F, (s + e) / 2, 0, 1), c = bins.get('clad', o[0], o[2]), m = bins.get('metal', o[0], o[2]); c.color(0xd9d7d1).style(0); lbox(c, F, s, e, Y.slab0, Y.slab1, 0, d, (s > g0 + 0.01 ? '-x' : '') + (e < g1 - 0.01 ? '+x' : '') + '-z+z');
      m.color(0x1b1c1f); const r0 = Math.max(s, e0 < 0 ? -e0 : g0), r1 = Math.min(e, e1 < 0 ? w.L + e1 : g1); if (r1 - r0 < 0.1) continue;
      lbox(m, F, r0, r1, Y.slab0 - 0.05, Y.slab1 + 0.06, d, d + 0.07, '-z'); lbox(m, F, r0, r1, Y.rail - 0.05, Y.rail, d - 0.05, d + 0.02); const R = bins.get('rail', o[0], o[2]), pts = [P(F, r0, Y.slab1 + 0.12, d - 0.015), P(F, r1, Y.slab1 + 0.12, d - 0.015), P(F, r1, Y.rail - 0.05, d - 0.015), P(F, r0, Y.rail - 0.05, d - 0.015)]; R.quadUV(...pts, F.Z, [r0, 0], [r1, 0], [r1, 1], [r0, 1]);
      for (let q = Math.ceil(r0 / 2) * 2; q < r1; q += 2) lbox(m, F, q - 0.02, q + 0.02, Y.slab1, Y.rail, d - 0.035, d + 0.005, '-y+y');
    }
    for (const [x, on, sg] of [[g0, e0 === 0 && !w.prev?.shop, -1], [g1, e1 === 0 && !w.next?.shop, 1]]) if (on) { const o = P(F, x, 0, d / 2), m = bins.get('metal', o[0], o[2]), R = bins.get('rail', o[0], o[2]), N = [F.X[0] * sg, 0, F.X[2] * sg]; m.color(0x1b1c1f); lbox(m, F, x - 0.03, x + 0.03, Y.rail - 0.05, Y.rail, 0, d); lbox(m, F, x - 0.035, x + 0.035, Y.slab0 - 0.05, Y.slab1 + 0.06, 0, d); R.quadUV(P(F, x, Y.slab1 + 0.12, 0), P(F, x, Y.slab1 + 0.12, d), P(F, x, Y.rail - 0.05, d), P(F, x, Y.rail - 0.05, 0), N, [0, 0], [d, 0], [d, 1], [0, 1]); }
    // slim round columns where the street is wide
    if (w.gap >= 12 && w.L > 14) for (let q = 5.2; q < w.L - 3; q += 8.4) { const a = P(F, q, Y.base, d - 0.16), b = P(F, q, Y.slab0, d - 0.16); const m = bins.get('metal', a[0], a[2]); m.color(0x1b1c1f); cyl(m, a, b, 0.075, 8, [1, 0, 0]); }
  }

  // --- the outer sides
  for (const w of W) {
    if (w.shop) continue;
    const F = w.F, h = w.h, o0 = P(F, w.L / 2, 0, 0);
    if (w.L < 3.2) { const c = bins.get('clad', o0[0], o0[2]), m = bins.get('metal', o0[0], o0[2]); c.color(0xd9d7d1).style(0); fquad(c, F, 0, w.L, -0.1, h, 0); m.color(0x2a2c30); lbox(m, F, 0, w.L, h, h + 0.1, -0.35, 0.09); continue; }
    const west = w.f === 'west' && w.L > 9 && w.b === 'spine', step = 12, r = mulberry32(Math.round(w.a[0] * 13 + w.a[1] * 7) >>> 0);
    for (let s = 0, i = 0; s < w.L - 0.01; i++) {
      const e = w.L - s < step * 1.5 ? w.L : s + step, o = P(F, (s + e) / 2, 0, 1), c = bins.get('clad', o[0], o[2]), m = bins.get('metal', o[0], o[2]), t = i % 4;
      if (west) {
        c.color(0x8d9297).style(1); fquad(c, F, s, e, -0.1, h, 0); c.color(0x3a3d41).style(0); lbox(c, F, s, e, -0.1, 0.9, 0, 0.05, '-z-y');
        c.color(0xf5f4f0).style(0); for (let q = Math.ceil(s / 0.62) * 0.62; q < e; q += 0.62) { const g = q + w.a[1] * 0.7, a = 0.5 + 0.5 * Math.sin(g * 0.33 + 0.9 * Math.sin(g * 0.12)), y0 = 3.5 + 0.9 * Math.sin(g * 0.21), y1 = h + 0.25 + 0.5 * Math.sin(g * 0.17 + 1.2); lbox(c, F, q - 0.05, q + 0.05, y0, y1, 0.02, 0.24 + 0.55 * a, '-z'); }
      } else {
        const col = [0xe9e6df, 0xc3c4c2, 0xf1efe9, 0x55585c][(t + Math.floor(r() * 2)) % 4]; c.color(col).style(1); fquad(c, F, s, e, -0.1, h, 0); c.color(0x3a3d41).style(0); lbox(c, F, s, e, -0.1, 0.7, 0, 0.05, '-z-y');
        const mx = (s + e) / 2; if (e - s > 7) {
          if (t === 1) { const pw = 8 * Math.min(1, (e - s) / 10), ph = pw / 2, y = 7.4, bb = bins.get('poster', o[0], o[2]), ce = boards.cells[Math.floor(r() * 97) % boards.cells.length]; m.color(0x17181b); lbox(m, F, mx - pw / 2 - 0.1, mx + pw / 2 + 0.1, y - ph / 2 - 0.1, y + ph / 2 + 0.1, 0, 0.16, '-z'); signQuad(bb, P(F, mx, y, 0.16), F.Z, pw, ph, ce, 0.01); }
          else if (t === 2) { const g = bins.get('dark', o[0], o[2]); fquad(g, F, s + 0.8, e - 0.8, 7.2, 10.6, 0.03); m.color(0x2a2c30); lbox(m, F, s + 0.7, e - 0.7, 10.6, 10.72, 0, 0.5, '-z'); }
          else if (t === 3) { m.color(0x6d7176); lbox(m, F, mx - 1.9, mx + 1.9, 0, 3.6, 0, 0.06, '-z-y'); m.color(0x4d5156); for (let y = 0.3; y < 3.5; y += 0.3) lbox(m, F, mx - 1.85, mx + 1.85, y, y + 0.02, 0.06, 0.085, '-z'); m.color(0x2a2c30); lbox(m, F, mx - 2.3, mx + 2.3, 3.8, 3.92, 0, 1.3, '-z'); }
          else { m.color(0x3c4045); lbox(m, F, mx - 0.55, mx + 0.55, 0, 2.2, 0, 0.05, '-z-y'); c.color(0xf5f4f0).style(0); for (let q = s + 0.5; q < e - 0.3; q += 0.75) lbox(c, F, q, q + 0.12, 4.2, h - 0.6, 0, 0.3, '-z'); }
        }
      }
      m.color(0x2a2c30); lbox(m, F, s, e, h, h + 0.1, -0.35, 0.09); s = e;
    }
  }

  // --- roofs with their machines
  for (const b of SITE.buildings) {
    if (!['spine', 'island', 'midN', 'mid', 'midS', 'eastS', 'east', 'tower'].includes(b.id)) continue;
    const g = flat([b.p], b.h - 0.35), xs = b.p.map((p) => p[0]), zs = b.p.map((p) => p[1]), R = bins.get('roof:' + b.id, (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2); R.color(0xaeb0ae).style(0); const q = g.attributes.position.array; for (let i = 0; i < q.length; i += 3) R.v([q[i], q[i + 1], q[i + 2]], [0, 1, 0]);
    if (b.id === 'tower') continue;
    const r = mulberry32(b.p.length * 77); for (const [x0, x1, z0, z1] of b.b) { if (x1 - x0 < 9 || z1 - z0 < 7) continue; const n = Math.min(14, Math.floor((x1 - x0) * (z1 - z0) / 170)); for (let i = 0; i < n; i++) { const x = x0 + 4 + r() * (x1 - x0 - 8), z = z0 + 3 + r() * (z1 - z0 - 6), c = bins.get('clad', x, z); c.color([0xc9ccce, 0x9da1a4, 0xb8b3a8][Math.floor(r() * 3)]).style(5); const sx = 0.8 + r() * 1.6, sz = 0.8 + r() * 1.4, y = b.h - 0.35; lbox(c, { o: [x, 0, z], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] }, -sx, sx, y, y + 1 + r() * 1.3, -sz, sz, '-y'); } }
  }
  return { units, walls: W };
}
