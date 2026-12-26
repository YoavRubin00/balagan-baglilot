// The way to a goal: the complex as 2 m cells with a price for each (asphalt is cheap for a car, paving dear, a wall nearly
// impossible), a field of "how far to go" spread once from the goal, and the player's path read off it downhill. All of it in
// slices of a few milliseconds, so a phone never stutters. Pure (no three, no DOM).
import { SITE, NAT, ASP, PAVE, groundKind } from '../world/site/plan.js';

const C = 2, B = SITE.bounds, NX = Math.floor((B.x1 - B.x0) / C), NZ = Math.floor((B.z1 - B.z0) / C), N = NX * NZ, WALL = 60;
const cx = (i) => B.x0 + (i + 0.5) * C, cz = (j) => B.z0 + (j + 0.5) * C;
export const cellOf = (x, z) => { const i = Math.floor((x - B.x0) / C), j = Math.floor((z - B.z0) / C); return Math.max(0, Math.min(NZ - 1, j)) * NX + Math.max(0, Math.min(NX - 1, i)); };
const STEP = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
const PRICE = { car: { [NAT]: 3, [ASP]: 1, [PAVE]: 1.7, 3: 6 }, foot: { [NAT]: 1.5, [ASP]: 1.12, [PAVE]: 1, 3: 2.2 } };

export function createRoute({ grid, groundAt, inside = () => true }) {
  const price = { car: null, foot: null };
  const solid = (x, z, r) => { const y = groundAt(x, z); return grid().query(x - r, z - r, x + r, z + r, (q) => (q.min ? q.max.y > y + 0.45 && q.min.y < y + 1.6 && x + r > q.min.x && x - r < q.max.x && z + r > q.min.z && z - r < q.max.z : (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + r) ** 2)); };
  function* prepare(who) {
    const P = new Float32Array(N), T = PRICE[who], shut = new Uint8Array(N), spots = [[0, 0], [0.55, 0.55], [-0.55, 0.55], [0.55, -0.55], [-0.55, -0.55]];
    for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) { const x = cx(i), z = cz(j), c = j * NX + i; shut[c] = !inside(x, z) || (who === 'car' ? solid(x, z, 1.05) : spots.every(([a, b]) => solid(x + a, z + b, 0.3))) ? 1 : 0; P[c] = shut[c] ? WALL : T[groundKind(x, z)]; } yield; }
    // keep off the walls where there is room: it looks right, and a car needs it
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const c = j * NX + i; if (!shut[c] && (shut[c + 1] || shut[c - 1] || shut[c + NX] || shut[c - NX])) P[c] *= who === 'car' ? 2 : 1.35; }
    price[who] = P;
  }
  // Dial's buckets: the field from the goal outward
  function* spread(who, goal) {
    if (!price[who]) yield* prepare(who); const P = price[who], F = new Float32Array(N).fill(Infinity), Q = [], K = 2, settled = new Uint8Array(N); F[goal] = 0; Q[0] = [goal]; let n = 0;
    for (let b = 0; b < Q.length; b++) { const L = Q[b]; if (!L) continue; for (let k = 0; k < L.length; k++) {
      const c = L[k], f = F[c]; if (settled[c]) continue; settled[c] = 1; const i = c % NX, j = (c - i) / NX;
      for (const [di, dj, d] of STEP) { const a = i + di, e = j + dj; if (a < 0 || e < 0 || a >= NX || e >= NZ) continue; const o = e * NX + a; if (di && dj && (P[j * NX + a] >= WALL || P[e * NX + i] >= WALL)) continue; const w = Math.fround(f + d * (P[c] + P[o]) / 2); if (w < F[o]) { F[o] = w; (Q[Math.floor(w * K)] ??= []).push(o); } }
      if ((++n & 1023) === 0) yield;
    } Q[b] = null; }
    return F;
  }
  // downhill from a point, then pulled straight wherever the straight way is no dearer
  function trace(F, P, x, z, gx, gz) {
    let c = cellOf(x, z); if (!isFinite(F[c])) return null; const cells = [c];
    for (let n = 0; n < 900 && F[c] > 0; n++) { const i = c % NX, j = (c - i) / NX; let best = c; for (const [di, dj] of STEP) { const a = i + di, e = j + dj; if (a < 0 || e < 0 || a >= NX || e >= NZ) continue; const o = e * NX + a; if (di && dj && (P[j * NX + a] >= WALL || P[e * NX + i] >= WALL)) continue; if (F[o] < F[best]) best = o; } if (best === c) break; cells.push(c = best); }
    const at = (k) => [cx(cells[k] % NX), cz(Math.floor(cells[k] / NX))], out = [[x, z]]; let k = 0;
    while (k < cells.length - 1) {
      let to = k + 1; for (let m = Math.min(cells.length - 1, k + 26); m > k + 1; m--) { const [ax, az] = at(k), [bx, bz] = at(m), L = Math.hypot(bx - ax, bz - az); let sum = 0, n = 0, ok = true; for (let s = 0; s <= L; s += 0.9) { const p = P[cellOf(ax + (bx - ax) * s / L, az + (bz - az) * s / L)]; if (p >= WALL) { ok = false; break; } sum += p; n++; } if (ok && sum / n * L <= (F[cells[k]] - F[cells[m]]) * 1.06 + 0.6) { to = m; break; } }
      k = to; out.push(at(k));
    }
    if (out.length > 1) out[out.length - 1] = [gx, gz]; else out.push([gx, gz]);
    // round the corners
    let L = out; for (let r = 0; r < 2; r++) { const S = [L[0]]; for (let i = 0; i + 1 < L.length; i++) { const [a, b] = [L[i], L[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(0.25, 2.5 / Math.max(d, 0.01)); if (i) S.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); if (i + 2 < L.length) S.push([b[0] - (b[0] - a[0]) * t, b[1] - (b[1] - a[1]) * t]); } S.push(L[L.length - 1]); L = S; } return L;
  }

  let job = null, field = null, key = '', want = '', path = null, len = 0, t = 0; const from = { x: 1e9, z: 1e9 }, goal = { x: 0, z: 0 };
  return {
    get path() { return path; }, get length() { return len; }, get busy() { return !!job; },
    clear() { job = null; field = null; key = want = ''; path = null; len = 0; from.x = 1e9; },
    // g: { x, z } or null; who: 'car' | 'foot'
    update(dt, p, g, who, ms = 2.5) {
      if (!g) { if (want) this.clear(); return null; }
      const k = `${who}:${cellOf(g.x, g.z)}`; goal.x = g.x; goal.z = g.z;
      if (k !== want) { want = k; job = spread(who, cellOf(g.x, g.z)); }
      if (job) { const t0 = performance.now(); let r; do r = job.next(); while (!r.done && performance.now() - t0 < ms); if (r.done) { job = null; field = r.value; key = want; from.x = 1e9; } }
      t -= dt; if (field && t <= 0 && (from.x - p.x) ** 2 + (from.z - p.z) ** 2 > 1.4) { t = 0.15; from.x = p.x; from.z = p.z; const n = trace(field, price[key.split(':')[0]], p.x, p.z, goal.x, goal.z); path = n; len = 0; if (n) for (let i = 1; i < n.length; i++) len += Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1]); }
      return path;
    },
    // where the path first gets more than r from a point (the way out of the search)
    leaves(z, r) { if (!path) return null; let far = null; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < d; s += 1) { const x = a[0] + (b[0] - a[0]) * s / d, w = a[1] + (b[1] - a[1]) * s / d; if (Math.hypot(x - z.x, w - z.z) > r) return { x, z: w }; far = { x, z: w }; } } return far; },
  };
}
