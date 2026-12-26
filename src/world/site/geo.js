// Small geometry kit for the complex: a triangle buffer that remembers colour and surface pattern, boxes in a wall's own
// frame, tubes, signs, and the furniture and leaves the base game already had.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../textures/noise.js';

const UP = [0, 1, 0];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const neg = (a) => [-a[0], -a[1], -a[2]];

// position, normal, colour, uv (metres along the wall and up) and a surface pattern (materials.js clad())
export class Buf {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.sty = []; this.c = [1, 1, 1]; this.s = 0; }
  color(hex, k = 1) { const c = new THREE.Color(hex); this.c = [c.r * k, c.g * k, c.b * k]; return this; }
  style(s) { this.s = s; return this; }
  v(p, n, uv) {
    this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.col.push(this.c[0], this.c[1], this.c[2]); this.sty.push(this.s);
    if (uv) this.uv.push(uv[0], uv[1]); else if (Math.abs(n[1]) > 0.7) this.uv.push(p[0], p[2]); else { const l = Math.hypot(n[0], n[2]) || 1; this.uv.push((-p[0] * n[2] + p[2] * n[0]) / l, p[1]); }
  }
  tri(a, b, c, na, nb = na, nc = na) { this.v(a, na); this.v(b, nb); this.v(c, nc); }
  quad(a, b, c, d, na, nb = na, nc = na, nd = na) {
    if (dot(cross(sub(b, a), sub(c, a)), add(add(na, nb), nc)) < 0) { this.tri(a, c, b, na, nc, nb); this.tri(a, d, c, na, nd, nc); } else { this.tri(a, b, c, na, nb, nc); this.tri(a, c, d, na, nc, nd); }
  }
  quadUV(a, b, c, d, n, ua, ub, uc, ud) {
    if (dot(cross(sub(b, a), sub(c, a)), n) < 0) { this.v(a, n, ua); this.v(c, n, uc); this.v(b, n, ub); this.v(a, n, ua); this.v(d, n, ud); this.v(c, n, uc); } else { this.v(a, n, ua); this.v(b, n, ub); this.v(c, n, uc); this.v(a, n, ua); this.v(c, n, uc); this.v(d, n, ud); }
  }
  geometry({ color = true, style = false, uv = true } = {}) {
    const g = new THREE.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    A('position', this.pos, 3); A('normal', this.nrm, 3); if (color) A('color', this.col, 3); if (uv) A('uv', this.uv, 2); if (style) A('aSty', this.sty, 1);
    this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.sty = []; return g;
  }
  get empty() { return this.pos.length === 0; }
}
// a wall's own frame: x along it (t), y up, z out of it (n)
export const WF = { o: [0, 0, 0], X: [1, 0, 0], Y: UP, Z: [0, 0, 1] };
export const frame = (o, t) => ({ o: [o[0], 0, o[1]], X: [t[0], 0, t[1]], Y: UP, Z: [t[1], 0, -t[0]] });
export const P = (F, x, y, z) => [F.o[0] + F.X[0] * x + F.Y[0] * y + F.Z[0] * z, F.o[1] + F.X[1] * x + F.Y[1] * y + F.Z[1] * z, F.o[2] + F.X[2] * x + F.Y[2] * y + F.Z[2] * z];
// box in a frame. skip: '+x', '-x', ... faces nobody sees
export function lbox(b, F, x0, x1, y0, y1, z0, z1, skip = '') {
  if (!skip.includes('+x')) b.quad(P(F, x1, y0, z0), P(F, x1, y1, z0), P(F, x1, y1, z1), P(F, x1, y0, z1), F.X);
  if (!skip.includes('-x')) b.quad(P(F, x0, y0, z0), P(F, x0, y1, z0), P(F, x0, y1, z1), P(F, x0, y0, z1), neg(F.X));
  if (!skip.includes('+y')) b.quad(P(F, x0, y1, z0), P(F, x1, y1, z0), P(F, x1, y1, z1), P(F, x0, y1, z1), F.Y);
  if (!skip.includes('-y')) b.quad(P(F, x0, y0, z0), P(F, x1, y0, z0), P(F, x1, y0, z1), P(F, x0, y0, z1), neg(F.Y));
  if (!skip.includes('+z')) b.quad(P(F, x0, y0, z1), P(F, x1, y0, z1), P(F, x1, y1, z1), P(F, x0, y1, z1), F.Z);
  if (!skip.includes('-z')) b.quad(P(F, x0, y0, z0), P(F, x1, y0, z0), P(F, x1, y1, z0), P(F, x0, y1, z0), neg(F.Z));
}
export const box = (b, ...a) => lbox(b, WF, ...a);
export const fquad = (b, F, x0, x1, y0, y1, z) => b.quad(P(F, x0, y0, z), P(F, x1, y0, z), P(F, x1, y1, z), P(F, x0, y1, z), F.Z);
// a picture on a wall, read the right way round from outside
export function signQuad(b, c, N, w, h, uv, off = 0.012) {
  c = add(c, scl(N, off)); const hw = scl(norm(cross(UP, N)), w / 2), hh = [0, h / 2, 0], p = (sx, sy) => add(add(c, scl(hw, sx)), scl(hh, sy));
  b.quadUV(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), N, [uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]);
}
export function cyl(b, p0, p1, r, seg, ref, a0 = 0, a1 = Math.PI * 2, caps = false, tip = r) {
  const A = norm(sub(p1, p0));
  const B = norm(sub(ref, scl(A, dot(ref, A))));
  const C = cross(A, B);
  let prev = null;
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg;
    const d = add(scl(B, Math.cos(a)), scl(C, Math.sin(a)));
    const q0 = add(p0, scl(d, r)), q1 = add(p1, scl(d, tip));
    if (prev) {
      b.quad(prev.q0, q0, q1, prev.q1, prev.d, d, d, prev.d);
      if (caps) {
        b.tri(p0, prev.q0, q0, neg(A), neg(A), neg(A));
        b.tri(p1, q1, prev.q1, A, A, A);
      }
    }
    prev = { q0, q1, d };
  }
}
// flat shape from rings, lying at height y (or following h(x, z))
export function flat(rings, y, { up = true } = {}) {
  const pts = rings.flat(), v = rings.map((r) => r.map((p) => new THREE.Vector2(p[0], p[1]))), tri = THREE.ShapeUtils.triangulateShape(v[0], v.slice(1)), pos = new Float32Array(tri.length * 9), nrm = new Float32Array(tri.length * 9); let k = 0;
  for (const t of tri) { const [a, b, c] = t.map((i) => pts[i]), s = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), o = (s < 0) === up ? [a, b, c] : [a, c, b]; for (const p of o) { pos[k] = p[0]; pos[k + 1] = y; pos[k + 2] = p[1]; nrm[k + 1] = up ? 1 : -1; k += 3; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); return g;
}
export { mergeGeometries, mulberry32 };
// Four asymmetric boughs, shared by the branch generator and the leaf cards.
// Four little icosahedra give the same triangle count as one subdivided ball.
export function branchTips(seed) {
  const r = mulberry32(seed);
  const tips = [[r() * .38 - .19, .42 + r() * .22, r() * .38 - .19]];
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.094 + r() * .63, reach = .42 + r() * .23;
    tips.push([Math.sin(angle) * reach, r() * .38 - .24, Math.cos(angle) * reach]);
  }
  return tips;
}
export function crownGeometry(seed, n = 130) {
  const rnd = mulberry32(seed), tips = branchTips(seed), cp = new THREE.IcosahedronGeometry(.34, 0).attributes.position;
  const pos = [], nor = [], uv = [];
  for (const [cx,cy,cz] of tips) for (let i=0; i<cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    pos.push(cx + x, cy + y * .87, cz + z);
    nor.push(x * 2.9, y * 2.9 + .25, z * 2.9);
    uv.push(.02,.98);
  }
  const N = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    const tip = tips[k % tips.length], r = .29 + .225 * rnd();
    N.set(rnd() * 2 - 1, rnd() * 1.85 - .85, rnd() * 2 - 1).normalize();
    const c = [tip[0] + N.x * r, tip[1] + N.y * r * .9, tip[2] + N.z * r];
    t.crossVectors(N, Math.abs(N.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(); b.crossVectors(N, t); const a = rnd() * 6.28, s = 0.2 + rnd() * 0.13; u.copy(t).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)); w.crossVectors(N, u).normalize().applyAxisAngle(u, (rnd() - 0.5) * 1.5);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [c[0] + (u.x * i + w.x * j) * s, c[1] + (u.y * i + w.y * j) * s, c[2] + (u.z * i + w.z * j) * s]; pos.push(...p); const l = Math.hypot(...p) || 1; nor.push(p[0] / l * 0.7 + N.x * 0.3, p[1] / l * 0.7 + N.y * 0.3 + 0.12, p[2] / l * 0.7 + N.z * 0.3); uv.push(0.12 + (i + 1) * 0.43, 0.12 + (j + 1) * 0.37); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}

// --- furniture and leaves (from the base game)
export function chairGeometry() {
  const parts = [];
  const bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(g); };
  // bistro chair: slatted seat in a frame, two back uprights with three curved-back
  // slats, splayed legs
  bx(0.42, 0.025, 0.03, 0, 0.45, 0.195); bx(0.42, 0.025, 0.03, 0, 0.45, -0.195);
  bx(0.03, 0.025, 0.42, 0.195, 0.45, 0); bx(0.03, 0.025, 0.42, -0.195, 0.45, 0);
  for (let i = 0; i < 5; i++) bx(0.36, 0.018, 0.06, 0, 0.455, -0.15 + i * 0.075);
  for (const x of [-0.19, 0.19]) bx(0.028, 0.46, 0.028, x, 0.69, -0.21);
  for (let i = 0; i < 3; i++) {
    const y = 0.64 + i * 0.1;
    for (let k = 0; k < 4; k++) bx(0.1, 0.05, 0.02, -0.15 + k * 0.1, y, -0.215 - 0.018 * Math.cos((k - 1.5) * 0.7));
  }
  for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) {
    const g = new THREE.CylinderGeometry(0.012, 0.014, 0.46, 5);
    g.rotateZ(-x * 0.25).rotateX(z * 0.25).translate(x * 1.06, 0.225, z * 1.06);
    parts.push(g.toNonIndexed());
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}
export function tableGeometry() {
  const top = new THREE.BoxGeometry(0.7, 0.03, 0.7); top.translate(0, 0.745, 0);
  const pole = new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6); pole.translate(0, 0.37, 0);
  const base = new THREE.CylinderGeometry(0.22, 0.25, 0.03, 12); base.translate(0, 0.015, 0);
  return mergeGeometries([top.toNonIndexed(), pole.toNonIndexed(), base.toNonIndexed()]);
}
export function umbrellaGeometry() {
  const n = 12;
  const g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const r = Math.max(Math.abs(x), Math.abs(z));
    const q = r > 1e-4 ? Math.min(Math.abs(x), Math.abs(z)) / r : 1;
    p.setY(i, 0.34 * (1 - r) - 0.07 * r * (1 - q));
  }
  const parts = [g.toNonIndexed()];
  for (let s = 0; s < 4; s++) {
    const v = new THREE.PlaneGeometry(2, 0.2).translate(0, -0.1, 1).rotateY((s * Math.PI) / 2);
    parts.push(v.toNonIndexed());
  }
  const m = mergeGeometries(parts);
  m.computeVertexNormals();
  return m;
}
let LEAF_TEX = null;
export function leafTexture() {
  if (LEAF_TEX) return LEAF_TEX;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const rnd = mulberry32(515);
  c.fillStyle = '#98a697'; c.fillRect(0, 0, 8, 8);
  for (let i = 0; i < 54; i++) {
    const x = 18 + rnd() * 96, y = 18 + rnd() * 96, a = rnd() * Math.PI, l = 7 + rnd() * 7;
    const v = 173 + rnd() * 82;
    c.fillStyle = `rgb(${v * 0.97 | 0},${v | 0},${v * 0.86 | 0})`;
    c.beginPath(); c.ellipse(x, y, l, l * 0.42, a, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(40,50,30,0.5)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  LEAF_TEX = new THREE.CanvasTexture(cv);
  LEAF_TEX.colorSpace = THREE.SRGBColorSpace;
  return LEAF_TEX;
}
export function shrubGeometry() {
  const rnd = mulberry32(8181);
  const core = mergeVertices(new THREE.IcosahedronGeometry(0.4, 2).deleteAttribute('normal').deleteAttribute('uv'));
  const cp = core.attributes.position;
  const v = new THREE.Vector3();
  const lobe = (d) => 0.86 + 0.12 * Math.sin(d.x * 5.1 + 1.3) * Math.sin(d.z * 4.3 + 0.7) + 0.08 * Math.sin(d.y * 6.0 + d.x * 3.0);
  for (let i = 0; i < cp.count; i++) {
    v.fromBufferAttribute(cp, i).normalize();
    const r = 0.4 * lobe(v) * (0.9 + 0.12 * rnd());
    cp.setXYZ(i, v.x * r, v.y * r * (v.y < -0.3 ? 0.7 : 0.92), v.z * r);
  }
  core.computeVertexNormals();
  const cn = core.index ? core.toNonIndexed() : core;
  cn.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cn.attributes.position.count * 2).fill(0.02), 2));
  const pos = [], nor = [], uv = [];
  const n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let k = 0; k < 90; k++) {
    n.set(rnd() * 2 - 1, rnd() * 1.6 - 0.5, rnd() * 2 - 1).normalize();
    const r = 0.5 * lobe(n) * (0.82 + 0.28 * rnd());
    c.copy(n).multiplyScalar(r); c.y *= n.y < -0.3 ? 0.75 : 0.92;
    // card roughly tangent to the surface, tilted at random
    t.crossVectors(n, Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    b.crossVectors(n, t);
    const a = rnd() * 6.28, tilt = (rnd() - 0.5) * 1.2;
    const u = t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
    const w = n.clone().cross(u).normalize().applyAxisAngle(u, tilt);
    const sz = 0.2 + rnd() * 0.12;
    const quad = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
    for (const [qx, qy, qu, qv] of quad) {
      const P = c.clone().addScaledVector(u, qx * sz * 0.5).addScaledVector(w, qy * sz * 0.5);
      pos.push(P.x, P.y, P.z);
      const N = P.clone().normalize().lerp(n, 0.4).normalize();
      nor.push(N.x, N.y, N.z);
      uv.push(0.12 + qu * 0.86, 0.12 + qv * 0.86);
    }
  }
  const cards = new THREE.BufferGeometry();
  cards.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cards.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  cards.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return mergeGeometries([cn, cards]);
}
