// The ground of the complex as numbers: what lies under a point and how high it is. Pure (no three, no DOM: runs in Node).
// Frame: x+ = west (Highway 2, the fields), z+ = north, y up, metres. Drawn from src/data/site.js (open map data).
import { SITE } from '../../data/site.js';

export { SITE };
export const NAT = 0, ASP = 1, PAVE = 2, BED = 3;                    // earth and dry grass, asphalt, paving, planting
export const KERB = 0.15, EARTH = -0.04, BED_H = 0.19;
const HEIGHT = [EARTH, 0, KERB, BED_H], C = 0.5;                       // C: cell size
const B = SITE.bounds, NX = Math.round((B.x1 - B.x0) / C), NZ = Math.round((B.z1 - B.z0) / C);
const kind = new Uint8Array(NX * NZ);

// even-odd scan fill of every outline (holes included) into the cell grid
function fill(shapes, k) {
  for (const s of shapes) {
    const edges = [];
    for (const r of [s.o, ...s.h]) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; if (a[1] !== b[1]) edges.push(a[1] < b[1] ? [a[1], b[1], a[0], b[0]] : [b[1], a[1], b[0], a[0]]); }
    edges.sort((p, q) => p[0] - q[0]);
    let live = [], e = 0;
    for (let j = 0; j < NZ; j++) {
      const z = B.z0 + (j + 0.5) * C;
      while (e < edges.length && edges[e][0] <= z) live.push(edges[e++]);
      live = live.filter((q) => q[1] > z); if (!live.length) { if (e >= edges.length) break; continue; }
      const xs = live.map((q) => q[2] + (q[3] - q[2]) * (z - q[0]) / (q[1] - q[0])).sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const i0 = Math.max(0, Math.ceil((xs[i] - B.x0) / C - 0.5)), i1 = Math.min(NX - 1, Math.floor((xs[i + 1] - B.x0) / C - 0.5));
        for (let q = i0; q <= i1; q++) kind[j * NX + q] = k;
      }
    }
  }
}
fill(SITE.ground.asphalt, ASP); fill(SITE.ground.pave, PAVE); fill(SITE.ground.bed, BED);
fill(SITE.buildings.map((b) => ({ o: b.p, h: [] })), PAVE);           // (floors inside are level with the paving, so nothing slopes at a wall)

// Highway 2: the centre line of each carriageway at z ('near' runs north, 'far' runs south)
export function hwyX(z, which = 'near') {
  const { z0, step } = SITE.hwy, L = SITE.hwy[which], f = Math.max(0, Math.min(L.length - 1.001, (z - z0) / step)), i = Math.floor(f);
  return L[i] + (L[i + 1] - L[i]) * (f - i);
}
export const HWY_HALF = SITE.hwy.w / 2;
const onHwy = (x, z) => Math.abs(x - hwyX(z, 'near')) < HWY_HALF || Math.abs(x - hwyX(z, 'far')) < HWY_HALF;

// what lies under (x, z)
export function groundKind(x, z) {
  const i = Math.floor((x - B.x0) / C), j = Math.floor((z - B.z0) / C);
  if (i < 0 || j < 0 || i >= NX || j >= NZ) return onHwy(x, z) ? ASP : NAT;
  return kind[j * NX + i];
}
const hAt = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : HEIGHT[kind[j * NX + i]]);
// walking / rolling height: the kerbs are half-metre slopes for feet and wheels (they look like steps)
export function groundAt(x, z) {
  const u = (x - B.x0) / C - 0.5, v = (z - B.z0) / C - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  return (hAt(i, j) * (1 - a) + hAt(i + 1, j) * a) * (1 - b) + (hAt(i, j + 1) * (1 - a) + hAt(i + 1, j + 1) * a) * b;
}
// fine ride bumps: paving joints, earth and planting (zero on the asphalt)
export function bumpAt(x, z) {
  const k = groundKind(x, z);
  if (k === ASP) return 0;
  if (k === PAVE) return 0.002 * (Math.sin(x * 9.1) * Math.sin(z * 8.3) + 1);
  return 0.0075 * (Math.sin(x * 1.9 + Math.sin(z * 0.7)) * Math.sin(z * 2.3 - x * 0.4) + 1) + 0.0025 * Math.sin(x * 5.3 + z * 4.1);
}

// every wall as an axis-aligned box (thin slices along the slanted ones)
// Shops you can walk into, cut out of their building. a, c: the ends of the shop front (the outside is n = (tz, -tx)), d: how deep it goes.
export const ROOMS = [
  { id: 'casserole', b: 'spine', a: [3.61, 106.3], c: [3.61, 91.3], d: 11.5 },
  { id: 'dunam', b: 'midN', a: [-5.04, 134.6], c: [-5.04, 147.6], d: 11 },
].map((r) => { const L = Math.hypot(r.c[0] - r.a[0], r.c[1] - r.a[1]), t = [(r.c[0] - r.a[0]) / L, (r.c[1] - r.a[1]) / L], n = [t[1], -t[0]], q = [r.a[0] - n[0] * r.d, r.a[1] - n[1] * r.d]; return { ...r, L, t, n, x0: Math.min(r.a[0], r.c[0], q[0]), x1: Math.max(r.a[0], r.c[0], q[0]), z0: Math.min(r.a[1], r.c[1], q[1]), z1: Math.max(r.a[1], r.c[1], q[1]) }; });
export const roomAt = (x, z) => ROOMS.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) ?? null;
const less = (q, r) => { if (q.id !== r.b || r.x0 >= q.x1 || r.x1 <= q.x0 || r.z0 >= q.z1 || r.z1 <= q.z0) return [q]; const out = [], z0 = Math.max(q.z0, r.z0), z1 = Math.min(q.z1, r.z1); if (q.z0 < r.z0) out.push({ ...q, z1: r.z0 }); if (q.z1 > r.z1) out.push({ ...q, z0: r.z1 }); if (q.x0 < r.x0) out.push({ ...q, x1: r.x0, z0, z1 }); if (q.x1 > r.x1) out.push({ ...q, x0: r.x1, z0, z1 }); return out; };
export const BUILDING_BOXES = ROOMS.reduce((L, r) => L.flatMap((q) => less(q, r)), SITE.buildings.filter((b) => b.id !== 'fuel').flatMap((b) => b.b.map(([x0, x1, z0, z1]) => ({ id: b.id, x0, x1, z0, z1, h: b.h }))));
const grid = new Map(), CELL = 16, gk = (i, j) => i * 4096 + j;
for (const q of BUILDING_BOXES) for (let i = Math.floor(q.x0 / CELL); i <= Math.floor(q.x1 / CELL); i++) for (let j = Math.floor(q.z0 / CELL); j <= Math.floor(q.z1 / CELL); j++) { const k = gk(i + 64, j + 64); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
export function buildingAt(x, z, pad = 0) {
  const c = grid.get(gk(Math.floor(x / CELL) + 64, Math.floor(z / CELL) + 64)); if (!c) return null;
  for (const q of c) if (x > q.x0 - pad && x < q.x1 + pad && z > q.z0 - pad && z < q.z1 + pad) return q.id;
  return null;
}
export const building = (id) => SITE.buildings.find((b) => b.id === id);
// footprint of a building as closed corners, walked so that the outside is on the right: n = (tz, -tx)
export const edgesOf = (id) => { const p = building(id).p; return p.map((a, i) => { const c = p[(i + 1) % p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); return { a, c, L, n: [(c[1] - a[1]) / L, -(c[0] - a[0]) / L] }; }); };
