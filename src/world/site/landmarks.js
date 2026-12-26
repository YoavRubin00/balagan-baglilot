// What makes the place recognisable from far away: the white sails over the square, the dark tower, the finned drum at the
// south end, the cinema, the petrol station, bridges, the highway's furniture and the hazy city around.
import * as THREE from 'three';
import { SITE, hwyX, HWY_HALF, buildingAt, edgesOf, building, KERB } from './plan.js';
import { MAIN_STREET, SQUARE, lineX } from '../layout.js';
import { Buf, WF, frame, P, lbox, box, fquad, cyl, signQuad, flat, mulberry32, norm, sub, cross } from './geo.js';
import { Y } from './facades.js';
import { sailMaterial } from './materials.js';

const FAR = 1e4;                                                      // (bins are per place; big landmarks stay in their own square)

export function buildLandmarks({ group, bins, signs, boards, walls, solids }) {
  const at = (k, x, z) => bins.get(k, x, z), wall = (x0, x1, z0, z1, y1 = 60, y0 = -5) => walls.push({ min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });
  const sgn = (x, y, z, N, w, h, cell, off = 0.02) => signQuad(at('sign', x, z), [x, y, z], N, w, h, cell, off);

  // --- the sails: five four-cornered tents on white masts, corners alternately high and low
  {
    const S = new Buf(), n = 14, rnd = mulberry32(31), z0 = SQUARE.z0 - 1.6, z1 = SQUARE.z1 + 1.6, span = 13.2, x0 = -49, M = [];
    for (let i = 0; i < 5; i++) {
      const xa = x0 + i * (span - 1.7), xb = xa + span, f = i % 2, hi = 18.5 + rnd() * 2, lo = 13.6 + rnd() * 0.8, C = [[xa, f ? hi : lo, z0], [xb, f ? lo : hi, z0], [xb, f ? hi : lo, z1], [xa, f ? lo : hi, z1]];
      const pt = (u, v) => { const k = 0.11, uu = u + (0.5 - u) * k * 4 * v * (1 - v) * 2 * Math.abs(u - 0.5), vv = v + (0.5 - v) * k * 4 * u * (1 - u) * 2 * Math.abs(v - 0.5), a = (1 - uu) * (1 - vv), b = uu * (1 - vv), c = uu * vv, d = (1 - uu) * vv; return [C[0][0] * a + C[1][0] * b + C[2][0] * c + C[3][0] * d, C[0][1] * a + C[1][1] * b + C[2][1] * c + C[3][1] * d + 0.0, C[0][2] * a + C[1][2] * b + C[2][2] * c + C[3][2] * d]; };
      const nr = (u, v) => { const e = 0.01, q = norm(cross(sub(pt(u, v + e), pt(u, v - e)), sub(pt(u + e, v), pt(u - e, v)))); return q[1] < 0 ? [-q[0], -q[1], -q[2]] : q; };
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const u = a / n, v = b / n, u1 = (a + 1) / n, v1 = (b + 1) / n; S.quad(pt(u, v), pt(u1, v), pt(u1, v1), pt(u, v1), nr(u, v), nr(u1, v), nr(u1, v1), nr(u, v1)); }
      for (const [k, c] of C.entries()) M.push([c[0], c[1], c[2], k < 2 ? 1 : -1]);
    }
    const mesh = new THREE.Mesh(S.geometry({ color: false }), sailMaterial()); mesh.name = 'sails'; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
    const done = []; for (const [x, y, z, s] of M) {
      const m = at('metal', x, z); m.color(0xe9e9e6); if (y < 16) { cyl(m, [x, y, z], [x, 12.6, z - s * 1.2], 0.03, 5, [1, 0, 0]); continue; }
      const bz = z + s * 2.2, bx = x; if (done.some((d) => Math.hypot(d[0] - bx, d[1] - bz) < 2.4)) { cyl(m, [x, y, z], [done.at(-1)[0], y + 0.4, done.at(-1)[1]], 0.025, 5, [1, 0, 0]); continue; } done.push([bx, bz]);
      cyl(m, [bx, KERB, bz], [x, y + 0.6, z - s * 0.2], 0.17, 12, [1, 0, 0]); cyl(m, [x, y + 0.5, z - s * 0.2], [x, 12.8, z - s * 3.6], 0.02, 4, [1, 0, 0]); if (!buildingAt(bx, bz, 0.1)) solids.push({ x: bx, z: bz, r: 0.24 });
    }
  }

  // --- the tower: a sheer dark box, 188 m
  {
    const H = 188.6, poly = [[-80.5, 100], [-50, 100], [-50, 143.5], [-72.6, 143.5], [-80.5, 136.2]], D = new Buf(), y0 = 13.6; const sg = poly.reduce((a, p, i) => { const q = poly[(i + 1) % poly.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
    poly.forEach((a, i) => { const c = poly[(i + 1) % poly.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), N = [(c[1] - a[1]) / L * sg, 0, -(c[0] - a[0]) / L * sg]; D.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], H, c[1]], [a[0], H, a[1]], N); });
    const t = flat([poly], H - 1.4).attributes.position.array; for (let i = 0; i < t.length; i += 3) D.v([t[i], t[i + 1], t[i + 2]], [0, 1, 0]);
    const b = at('dark', -65, 122); for (const k of ['pos', 'nrm', 'col', 'uv', 'sty']) for (const v of D[k]) b[k].push(v);
    // red letters near the top, on the three sides people see from the road and the fields
    const c = signs.cells.tower, w = 27, h = w / c.aspect, T = new Buf(); signQuad(T, [-65, 178, 100], [0, 0, -1], w, h, c.sign, 0.3); signQuad(T, [-50, 178, 122], [1, 0, 0], w * 1.2, h * 1.2, c.sign, 0.3); signQuad(T, [-80.5, 178, 118], [-1, 0, 0], w * 1.1, h * 1.1, c.sign, 0.3);
    const m = new THREE.Mesh(T.geometry({ color: false }), group.userData.signMat); m.name = 'tower-letters'; group.add(m);
  }

  // --- the drum: upright white fins round the south end of the long building, the name of the place on a dark board
  {
    const cx = -8, cz = -49.2, rx = 11.4, rz = 9.2, N = 132, e = 3.4, c = at('clad', cx, cz), d = at('dark', cx, cz), pt = (a, k = 0) => { const s = Math.sin(a), q = Math.cos(a), r = Math.pow(Math.pow(Math.abs(q) / rx, e) + Math.pow(Math.abs(s) / rz, e), -1 / e) + k; return [cx + q * r, cz + s * r]; };
    for (let i = 0; i < N; i++) {
      const a = i / N * 6.28318, b = (i + 1) / N * 6.28318, p = pt(a), q = pt(b), n = norm([p[0] - cx, 0, (p[1] - cz) * 1.2]); if (p[1] > -40.8) continue;
      d.quad([p[0], 4.6, p[1]], [q[0], 4.6, q[1]], [q[0], 13.2, q[1]], [p[0], 13.2, p[1]], n);
      const w = 0.5 + 0.5 * Math.sin(a * 5 + 0.6), dep = 0.35 + 0.65 * w, o = pt(a, dep), t = [-n[2] * 0.06, 0, n[0] * 0.06]; c.color(0xf5f4f0).style(0);
      const y0 = 4.4 + 0.5 * Math.sin(a * 3), y1 = 13.9 + 0.7 * Math.sin(a * 4 + 1); for (const s of [1, -1]) c.quad([p[0] + t[0] * s, y0, p[1] + t[2] * s], [o[0] + t[0] * s, y0, o[1] + t[2] * s], [o[0] + t[0] * s, y1, o[1] + t[2] * s], [p[0] + t[0] * s, y1, p[1] + t[2] * s], [t[0] * s * 16, 0, t[2] * s * 16]);
      c.quad([o[0] - t[0], y0, o[1] - t[2]], [o[0] + t[0], y0, o[1] + t[2]], [o[0] + t[0], y1, o[1] + t[2]], [o[0] - t[0], y1, o[1] - t[2]], n);
      c.color(0xe2e0da); c.quad([p[0], 4.6, p[1]], [q[0], 4.6, q[1]], [cx, 4.6, cz], [cx, 4.6, cz], [0, -1, 0]);
    }
    const m = at('metal', cx, cz), g = signs.cells.gate; m.color(0x191b1f); const zf = cz - rz - 1.15; box(m, cx - 7.2, cx + 7.2, 8.1, 11.1, zf - 0.12, zf + 0.5); sgn(cx, 9.6, zf - 0.12, [0, 0, -1], Math.min(13.4, 2.3 * g.aspect), Math.min(2.3, 13.4 / g.aspect), g.sign);
  }

  // --- the cinema
  {
    const h = building('cinema').h; for (const e of edgesOf('cinema')) {
      const t = [(e.c[0] - e.a[0]) / e.L, (e.c[1] - e.a[1]) / e.L], F = frame(e.a, t); if (e.L < 0.3) continue;
      const m0 = P(F, e.L / 2, 0, 0), front = e.n[1] > 0.6 && e.L > 8 && m0[2] > -130; for (let s = 0; s < e.L - 0.01; s += 16) { const q = Math.min(e.L, s + 16), o = P(F, (s + q) / 2, 0, 0), c = at('clad', o[0], o[2]); c.color(Math.floor(s / 16) % 3 === 1 ? 0x6e1f27 : 0x2b2d33).style(1); fquad(c, F, s, q, -0.1, h, 0); const m = at('metal', o[0], o[2]); m.color(0x17181b); lbox(m, F, s, q, h, h + 0.12, -0.35, 0.1); }
      if (front) { const g = at('dark', m0[0], m0[2]); fquad(g, F, 0.6, e.L - 0.6, 0.15, 6.4, 0.06); }
    }
    // entrance canopy, letters and posters on the north side
    const a = [5.86, -106.84], c = [-7.32, -105.19], L = Math.hypot(c[0] - a[0], c[1] - a[1]), F = frame(a, [(c[0] - a[0]) / L, (c[1] - a[1]) / L]), out = F.Z[2] > 0 ? 1 : -1, m = at('metal', 0, -106), b = at('clad', 0, -106), L2 = at('lamp', 0, -106), cell = signs.cells.cinema;
    b.color(0xf0eee8).style(0); lbox(b, F, -0.5, L + 0.5, 6.5, 7.1, 0, 4.2 * out); for (let q = 0.5; q < L; q += 1.1) L2.quad(P(F, q - 0.12, 6.49, 0.6 * out), P(F, q + 0.12, 6.49, 0.6 * out), P(F, q + 0.12, 6.49, 3.8 * out), P(F, q - 0.12, 6.49, 3.8 * out), [0, -1, 0]);
    m.color(0x141518); lbox(m, F, 0.2, L - 0.2, 9.6, 13.2, 0, 0.5 * out); const Z = [F.Z[0] * out, 0, F.Z[2] * out], p = P(F, L / 2, 11.4, 0.5 * out); signQuad(at('sign', p[0], p[2]), p, Z, Math.min(L - 1.4, 2.5 * cell.aspect), Math.min(2.5, (L - 1.4) / cell.aspect), cell.sign, 0.03);
    // the long side toward the complex carries three big posters
    const s0 = [-7.3, -110.3], s1 = [-83.1, -122.6], SL = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]), G = frame(s0, [(s1[0] - s0[0]) / SL, (s1[1] - s0[1]) / SL]), o2 = G.Z[2] > 0 ? 1 : -1;
    for (let i = 0; i < 4; i++) { const q = 12 + i * 17.5, pp = P(G, q, 9.6, 0.16 * o2); m.color(0x17181b); lbox(at('metal', pp[0], pp[2]), G, q - 6.2, q + 6.2, 6.4, 12.8, 0, 0.14 * o2); signQuad(at('poster', pp[0], pp[2]), pp, [G.Z[0] * o2, 0, G.Z[2] * o2], 12, 6, boards.cells[(i * 3 + 2) % boards.cells.length], 0.01); }
  }

  // --- the petrol station: a white roof on posts over the pumps, with the station's little buildings around it
  {
    const x0 = 32.46, x1 = 43, z0 = -55.56, z1 = -8.06, c = at('clad', 38, -30), m = at('metal', 38, -30), L = at('lamp', 38, -30), cell = signs.cells.fuel; c.color(0xf3f2ee).style(0); box(c, x0, x1, 5.3, 6.2, z0, z1); c.color(0xd8372f); for (const [a, b, d, e] of [[x0 - 0.03, x1 + 0.03, z0 - 0.03, z0 + 0.02], [x0 - 0.03, x1 + 0.03, z1 - 0.02, z1 + 0.03], [x0 - 0.03, x0 + 0.02, z0, z1], [x1 - 0.02, x1 + 0.03, z0, z1]]) box(c, a, b, 5.3, 5.62, d, e);
    for (let z = z0 + 6; z < z1 - 3; z += 8.8) {
      const x = (x0 + x1) / 2; c.color(0xc9c8c4); box(c, x - 0.7, x + 0.7, 0, 0.16, z - 2.4, z + 2.4); m.color(0xe7e6e2); box(m, x - 0.2, x + 0.2, 0.16, 5.3, z - 2.1, z - 1.7); box(m, x - 0.2, x + 0.2, 0.16, 5.3, z + 1.7, z + 2.1); wall(x - 0.75, x + 0.75, z - 2.45, z + 2.45, 2.4);
      for (const q of [-0.65, 0.65]) { c.color(0xf6f5f2); box(c, x - 0.32, x + 0.32, 0.16, 1.75, z + q - 0.45, z + q + 0.45); c.color(0xd8372f); box(c, x - 0.33, x + 0.33, 1.45, 1.77, z + q - 0.46, z + q + 0.46); m.color(0x15171a); for (const s of [-1, 1]) { box(m, x + s * 0.33 - 0.01, x + s * 0.33 + 0.01, 1.05, 1.36, z + q - 0.25, z + q + 0.25); cyl(m, [x + s * 0.36, 1.1, z + q + 0.38], [x + s * 0.42, 0.45, z + q + 0.4], 0.022, 5, [1, 0, 0]); } }
      for (const q of [-2.2, 2.2]) L.quad([x + q - 0.5, 5.29, z - 0.5], [x + q + 0.5, 5.29, z - 0.5], [x + q + 0.5, 5.29, z + 0.5], [x + q - 0.5, 5.29, z + 0.5], [0, -1, 0]);
    }
    const w = 0.8 * cell.aspect; sgn(x1 + 0.03, 5.8, -20, [1, 0, 0], w, 0.8, cell.sign); sgn(x1 + 0.03, 5.8, -45, [1, 0, 0], w, 0.8, cell.sign); sgn(37.7, 5.8, z1 + 0.03, [0, 0, 1], w, 0.8, cell.sign); sgn(37.7, 5.8, z0 - 0.03, [0, 0, -1], w, 0.8, cell.sign);
    for (const [id, col, st, name] of [['wash1', 0xe8e6e0, 1, 'wash'], ['wash2', 0xdfe6ea, 1, null], ['kiosk', 0xf1eee7, 1, 'store'], ['kiosk2', 0xa27242, 4, null], ['grill', 0x26282b, 1, 'grill'], ['hall', 0xd9d7d1, 1, null]]) {
      const B = building(id), es = edgesOf(id), xs = B.p.map((p) => p[0]), zs = B.p.map((p) => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2, q = at('clad', mx, mz), mm = at('metal', mx, mz), g = at('dark', mx, mz);
      for (const e of es) { const F = frame(e.a, [(e.c[0] - e.a[0]) / e.L, (e.c[1] - e.a[1]) / e.L]); q.color(col).style(st); fquad(q, F, 0, e.L, -0.1, B.h, 0); if (e.L > 3.5) fquad(g, F, 0.5, e.L - 0.5, 0.6, Math.min(3, B.h - 1.2), 0.04); mm.color(0x26282b); lbox(mm, F, -0.12, e.L + 0.12, B.h, B.h + 0.16, -0.4, 0.14); }
      const r = flat([B.p], B.h + 0.05).attributes.position.array; q.color(0xb9bab8).style(0); for (let i = 0; i < r.length; i += 3) q.v([r[i], r[i + 1], r[i + 2]], [0, 1, 0]);
      if (name) { const e = es.reduce((a, b) => (b.L > a.L ? b : a)), F = frame(e.a, [(e.c[0] - e.a[0]) / e.L, (e.c[1] - e.a[1]) / e.L]), ce = signs.cells[name], p = P(F, e.L / 2, B.h - 0.55, 0.05); const hh = Math.min(0.9, (e.L - 0.8) / ce.aspect); signQuad(at('sign', p[0], p[2]), p, F.Z, hh * ce.aspect, hh, ce.sign, 0.03); }
    }
  }

  // --- bridges over the main street, at gallery height
  for (const z of [62, 119, 206, 256]) {
    const c0 = lineX(MAIN_STREET, z), hit = (s) => { let x = c0; while (Math.abs(x - c0) < 14 && !buildingAt(x, z)) x += s * 0.1; return x; }, xa = hit(-1) + 1.4, xb = hit(1) - 1.4; if (xb - xa < 2) continue; const c = at('clad', c0, z), m = at('metal', c0, z), R = at('rail', c0, z); c.color(0xd9d7d1).style(0); box(c, xa, xb, Y.slab0 + 0.02, Y.slab1 - 0.02, z - 1.35, z + 1.35);
    for (const s of [-1, 1]) { const q = z + s * 1.35; m.color(0x1b1c1f); box(m, xa, xb, Y.slab0 - 0.12, Y.slab1 + 0.08, q - 0.05, q + 0.05); box(m, xa, xb, Y.rail - 0.05, Y.rail, q - 0.035, q + 0.035); R.quadUV([xa, Y.slab1 + 0.1, q], [xb, Y.slab1 + 0.1, q], [xb, Y.rail - 0.05, q], [xa, Y.rail - 0.05, q], [0, 0, s], [xa, 0], [xb, 0], [xb, 1], [xa, 1]); }
  }

  // --- the foot bridge over the highway
  {
    const a = [47, -134], b = [91, -140], L = Math.hypot(b[0] - a[0], b[1] - a[1]), F = frame(a, [(b[0] - a[0]) / L, (b[1] - a[1]) / L]), c = at('clad', 69, -137), m = at('metal', 69, -137), R = at('rail', 69, -137); c.color(0xcfcdc7).style(0); lbox(c, F, -6, L + 6, 5.9, 6.35, -1.6, 1.6); m.color(0x5d7f8c); for (const s of [-1, 1]) { lbox(m, F, -6, L + 6, 5.75, 6.5, s * 1.6 - 0.06, s * 1.6 + 0.06); lbox(m, F, -6, L + 6, 8.6, 8.7, s * 1.6 - 0.05, s * 1.6 + 0.05); for (let q = -6; q <= L + 6.01; q += 2.8) lbox(m, F, q - 0.045, q + 0.045, 6.4, 8.65, s * 1.6 - 0.045, s * 1.6 + 0.045); R.quadUV(P(F, -6, 6.5, s * 1.6), P(F, L + 6, 6.5, s * 1.6), P(F, L + 6, 8.6, s * 1.6), P(F, -6, 8.6, s * 1.6), F.Z, [0, 0], [L, 0], [L, 1], [0, 1]); }
    const mid = P(F, (hwyX(-137, 'near') + hwyX(-137, 'far')) / 2 - 47, 0, 0); for (const p of [P(F, -3, 0, 0), mid, P(F, L + 3, 0, 0)]) { c.color(0xb9b7b1); box(c, p[0] - 0.4, p[0] + 0.4, -0.1, 5.9, p[2] - 0.9, p[2] + 0.9); wall(p[0] - 0.45, p[0] + 0.45, p[2] - 0.95, p[2] + 0.95, 6); }
    for (const [q, s] of [[-6, -1], [L + 6, 1]]) for (let i = 0; i < 34; i++) { const y = 6.2 - i * 0.185; c.color(0xc4c2bc); lbox(c, F, Math.min(q + s * i * 0.3, q + s * (i + 1) * 0.3), Math.max(q + s * i * 0.3, q + s * (i + 1) * 0.3), y - 0.3, y, -1.5, 1.5); }
  }

  // --- the highway's edge: W-beam rail, tall lamps in the middle, a blue road sign, hedges come from props.js
  {
    const lampPosts = [], rail = (side, which, z0, z1) => { for (let z = z0; z < z1; z += 8) { const xa = hwyX(z, which) + side, xb = hwyX(z + 8, which) + side, L = Math.hypot(xb - xa, 8), F = frame([xa, z], [(xb - xa) / L, 8 / L]), m = at('metal', xa, z); m.color(0xa9adb0); for (const [y0, y1, d] of [[0.62, 0.74, 0.06], [0.5, 0.62, 0.015], [0.4, 0.5, 0.06]]) lbox(m, F, 0, L, y0, y1, -d, d, '-x+x'); m.color(0x7d8185); for (const q of [0.2, 4.2]) lbox(m, F, q - 0.05, q + 0.05, -0.05, 0.72, -0.04, 0.04); } };
    rail(-HWY_HALF - 0.7, 'near', -300, 440); rail(HWY_HALF + 0.7, 'near', -300, 440); rail(-HWY_HALF - 0.7, 'far', -300, 440); rail(HWY_HALF + 0.7, 'far', -300, 440);
    for (let z = -280; z < 440; z += 36) lampPosts.push([(hwyX(z, 'near') + hwyX(z, 'far')) / 2, z]);
    for (const [x, z] of lampPosts) { const m = at('metal', x, z), L = at('lamp', x, z); m.color(0x9a9ea2); cyl(m, [x, -0.1, z], [x, 11.6, z], 0.11, 8, [1, 0, 0]); for (const s of [-1, 1]) { cyl(m, [x, 11.4, z], [x + s * 2.6, 12.1, z], 0.05, 6, [0, 0, 1]); box(m, x + s * 2.9 - 0.45, x + s * 2.9 + 0.45, 12.06, 12.2, z - 0.16, z + 0.16); L.quad([x + s * 2.9 - 0.36, 12.05, z - 0.12], [x + s * 2.9 + 0.36, 12.05, z - 0.12], [x + s * 2.9 + 0.36, 12.05, z + 0.12], [x + s * 2.9 - 0.36, 12.05, z + 0.12], [0, -1, 0]); } solids.push({ x, z, r: 0.2 }); }
    for (const [z, which, dir, cell] of [[-52, 'near', -1, 'north'], [216, 'far', 1, 'south']]) {   // (the face looks at the cars that come)
      const x = hwyX(z, which), e = HWY_HALF + 1.6, m = at('metal', x, z), c = at('clad', x, z), ce = signs.cells[cell]; m.color(0x8a8f93); for (const s of [-1, 1]) { box(m, x + s * e - 0.18, x + s * e + 0.18, -0.1, 8.6, z - 0.18, z + 0.18); solids.push({ x: x + s * e, z, r: 0.3 }); } box(m, x - e, x + e, 7.9, 8.3, z - 0.16, z + 0.16); box(m, x - e, x + e, 6.6, 6.8, z - 0.1, z + 0.1);
      c.color(0x1b57a6).style(0); box(c, x - 6.4, x + 6.4, 5.7, 8.7, z + dir * 0.2 - 0.05, z + dir * 0.2 + 0.05); const h = 1.55; sgn(x, 7.2, z + dir * 0.25, [0, 0, dir], h * ce.aspect, h, ce.sign, 0.03);
    }
  }

  // --- the city around, soft in the haze
  {
    const rnd = mulberry32(808), list = []; const put = (x, z, w, d, h) => list.push([x, z, w, d, h]);
    for (let i = 0; i < 70; i++) put(-260 + rnd() * 330, -620 - rnd() * 900, 16 + rnd() * 18, 16 + rnd() * 18, 30 + rnd() * rnd() * 170);      // Tel Aviv, south
    for (let i = 0; i < 60; i++) put(-420 - rnd() * 520, -260 + rnd() * 900, 18 + rnd() * 20, 14 + rnd() * 14, 14 + rnd() * 26);               // Ramat Hasharon, east
    for (let i = 0; i < 46; i++) put(-120 + rnd() * 420, 620 + rnd() * 760, 16 + rnd() * 22, 16 + rnd() * 20, 18 + rnd() * rnd() * 90);          // Herzliya, north
    // Step the towers down to the low blocks at the edge of the fields. These
    // all use the same draw as the skyline, beyond the playable perimeter.
    for (const [x,z,w,d,h] of list.slice()) if (h > 47) {
      put(x,z,w*.55,d*.61,h+2.6+rnd()*3.5);
      if (rnd()<.65) put(x+w*.64,z+d*.44,w*.83,d*.9,h*.69);
    }
    for (let i=0; i<86; i++) {
      put(-385-rnd()*205,-410+rnd()*1030,16+rnd()*25,15+rnd()*19,6+rnd()*15);
      if (i%2 === 0) put(-450+rnd()*450,512+rnd()*175,20+rnd()*28,19+rnd()*14,8+rnd()*23);
    }
    const mat = new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9});
    mat.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vSw = (instanceMatrix * vec4(position, 1.0)).xyz;
          // The grove instances are the dark palette. Exclude them from the window pattern.
          #ifdef USE_INSTANCING_COLOR
            if (instanceColor.r < .31) vSw.y = -1.;
          #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 grid = vec2((vSw.x+vSw.z)/3.7,vSw.y/3.2);
          float litPane = step(.34,fract(grid.y))*step(.29,fract(grid.x));
          float distant = smoothstep(.24,.85,max(fwidth(grid.x),fwidth(grid.y)));
          diffuseColor.rgb *= mix(vec3(1.),vec3(.32,.41,.51),mix(litPane,.48,distant)*step(3.,vSw.y));`);
    };
    mat.customProgramCacheKey = () => 'site-city-2';
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(); list.forEach(([x, z, w, d, h], i) => { q.setFromAxisAngle(up, rnd() * 1.5); im.setMatrixAt(i, M.compose(new THREE.Vector3(x, -0.2, z), q, new THREE.Vector3(w, h, d))); im.setColorAt(i, c.set([0xd9d4c8, 0xc6c4be, 0xe4e0d6, 0xa9b2b8][i % 4])); }); im.name = 'city'; im.computeBoundingSphere(); group.add(im);

    // Two overlapping belts of distant olive-green crowns break up the
    // horizon. One instanced draw. No new gameplay objects or shadow casters.
    const belt = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0), mat, 544);
    const anchor = new THREE.Vector3(), size = new THREE.Vector3();
    for (let i=0; i<belt.count; i++) {
      const a = i * 2*Math.PI/272, far = i>=272, radius = 1+rnd()*.125 + (far ? .32 : 0);
      const x = -97+Math.cos(a)*370*radius, z = 76+Math.sin(a)*453*radius;
      const height = 4 + 3*Math.sin(a*16) + rnd()*6 + (far ? 4 : 0);
      const west = hwyX(z,'near') - HWY_HALF - 20, east = hwyX(z,'far') + HWY_HALF + 20;
      anchor.set(x > west && x < east ? (x < (west+east)/2 ? west : east) : x,-.6,z);
      size.set(6+rnd()*9, height, 6+rnd()*8);
      belt.setMatrixAt(i,M.compose(anchor,q.setFromAxisAngle(up,rnd()*6.28),size));
      belt.setColorAt(i,c.set([0x586341,0x68704d,0x869263,0x687958][i%4]));
    }
    belt.name = 'distant-groves';
    belt.computeBoundingSphere();
    group.add(belt);
  }
  void FAR; void WF;
}
