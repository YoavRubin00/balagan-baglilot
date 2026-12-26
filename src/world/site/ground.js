// The ground: earth, asphalt, paving with kerbs, planting, Highway 2, and everything painted on the road.
import * as THREE from 'three';
import { SITE, hwyX, HWY_HALF, groundKind, ASP, KERB, BED_H, EARTH } from './plan.js';
import { flat, mergeGeometries } from './geo.js';
import { groundMaterial } from './materials.js';

const quadGeo = (list, y) => {                                     // list: [[x,z]*4] flat quads
  const pos = new Float32Array(list.length * 18), nrm = new Float32Array(list.length * 18); let k = 0;
  for (const q of list) { const s = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]), o = s < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of o) { pos[k] = q[i][0]; pos[k + 1] = q[i][2] ?? y; pos[k + 2] = q[i][1]; nrm[k + 1] = 1; k += 3; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); return g;
};
const strip = (pts, w, from, to, out, off = 0) => {               // a painted line along pts, between two distances
  let s = 0; for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1e-3) continue; const u = Math.max(0, from - s), v = Math.min(L, to - s); if (v > u) { const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx, p = (d, o) => [ax + tx * d + nx * (o + off), az + tz * d + nz * (o + off)]; out.push([p(u, -w / 2), p(v, -w / 2), p(v, w / 2), p(u, w / 2)]); } s += L; if (s > to) break; }
};
const lengthOf = (pts) => pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

// One linear, mipmapped mask for stationary contact shadows, accumulated dirt
// in the gutters and rubber wear exactly along the traffic simulation's paths.
// Painted just once. The renderer frees its CPU canvas after uploading it.
function streetWear(walls, solids, scale) {
  const canvas = document.createElement('canvas');
  canvas.width = 448 * scale; canvas.height = 672 * scale;
  const c = canvas.getContext('2d');
  c.fillStyle = 'white'; c.fillRect(0,0,canvas.width,canvas.height);
  c.scale(scale,scale); c.translate(320,260);
  c.lineJoin = c.lineCap = 'round';
  function stroke(path, bands) {
    for (const [width, opacity] of bands) {
      c.strokeStyle = 'rgba(0,0,0,' + opacity + ')';
      c.lineWidth = width;
      c.stroke(path);
    }
  }
  const edge = new Path2D(), building = new Path2D(), base = new Path2D(), wheels = new Path2D();
  function ring(path, points) {
    path.moveTo(...points[0]);
    for (let i = 1; i < points.length; ++i) path.lineTo(...points[i]);
    path.closePath();
  }
  for (const s of SITE.ground.asphalt) for (const r of [s.o,...s.h]) ring(edge,r);
  for (const b of SITE.buildings) if (b.id !== 'fuel') ring(building,b.p);
  for (const {min,max} of walls) if (min.y < .4) base.rect(min.x,min.z,max.x-min.x,max.z-min.z);
  for (const {x,z,r} of solids) {
    base.moveTo(x + r,z); base.arc(x,z,r,0,Math.PI * 2);
  }
  for (const {id,p} of SITE.paths) if (/^(in|out|e_)/.test(id)) for (const side of [-.78,.78]) {
    for (let i=0; i<p.length; ++i) {
      const a = p[Math.max(0,i-1)], b = p[Math.min(p.length-1,i+1)];
      const dx = b[0]-a[0], dz = b[1]-a[1], k = side / (Math.hypot(dx,dz) || 1);
      const x = p[i][0] - dz*k, z = p[i][1] + dx*k;
      if (i === 0) wheels.moveTo(x,z); else wheels.lineTo(x,z);
    }
  }
  stroke(wheels, [[1.2,.055],[.65,.085],[.32,.09]]);
  stroke(edge, [[1.55,.055],[.84,.11],[.38,.24]]);
  stroke(building, [[6,.07],[3.4,.1],[1.9,.14],[.75,.25],[.38,.25]]);
  stroke(base, [[1.7,.085],[.97,.16],[.6,.29],[.32,.28]]);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  return tex;
}

export function buildGround(group, walls, solids, scale) {
  const add = (geo, mat, o = {}) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = o.receive ?? true; m.castShadow = false; m.name = o.name ?? 'ground'; m.renderOrder = o.order ?? 0; group.add(m); return m; };
  // earth, with the fields west of the highway
  add(new THREE.PlaneGeometry(3600, 3600, 24, 24).rotateX(-Math.PI / 2).translate(-60, EARTH, 80).deleteAttribute('uv'), groundMaterial(3, 3), { name: 'earth' });
  const wear = streetWear(walls, solids, scale);
  for (const [shapes, y, kind, name] of [[SITE.ground.asphalt,0,0,'asphalt'], [SITE.ground.pave,KERB,1,'paving'], [SITE.ground.bed,BED_H,2,'beds']]) {
    const geo = mergeGeometries(shapes.map(s => flat([s.o, ...s.h], y)));
    const p = geo.attributes.position, uv = new Float32Array(p.count*2);
    for (let i=0; i<p.count; i++) {
      uv[i*2] = (p.getX(i)+320)/448;
      uv[i*2+1] = (p.getZ(i)+260)/672;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv,2));
    const mat = groundMaterial(kind, kind === 0 ? 1 : 0);
    mat.map = wear;
    add(geo, mat, {name});
  }

  // kerbs: a pale stone edge wherever paving or planting meets the road
  const top = [], side = [];
  for (const [shapes, h] of [[SITE.ground.pave, KERB], [SITE.ground.bed, BED_H]]) for (const s of shapes) for (const r of [s.o, ...s.h]) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue; const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, n = Math.max(1, Math.ceil(L / 4));
    for (let k = 0; k < n; k++) {
      const u = L * k / n, v = L * (k + 1) / n, mx = a[0] + tx * (u + v) / 2, mz = a[1] + tz * (u + v) / 2, p = (d, o) => [a[0] + tx * d - tz * o, a[1] + tz * d + tx * o];
      const l = groundKind(mx - tz * 0.6, mz + tx * 0.6), q = groundKind(mx + tz * 0.6, mz - tx * 0.6), sg = l === ASP && q !== ASP ? 1 : q === ASP && l !== ASP ? -1 : 0; if (!sg) { if (l === 0 || q === 0) side.push([p(u, 0), p(v, 0), h, l === 0 ? 1 : -1]); continue; }
      side.push([p(u, 0), p(v, 0), h, sg]); top.push([p(u, 0), p(v, 0), p(v, -sg * 0.16), p(u, -sg * 0.16)].map((c) => [c[0], c[1], h + 0.006]));
    }
  }
  const kerb = new THREE.MeshStandardMaterial({ color: 0x8f8d88, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  { const pos = [], nrm = []; for (const [a, b, h, sg] of side) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L * sg, 0, (b[0] - a[0]) / L * sg]; for (const [q, y] of [[a, EARTH], [b, EARTH], [b, h], [a, EARTH], [b, h], [a, h]]) { pos.push(q[0], y, q[1]); nrm.push(...n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); add(mergeGeometries([g, quadGeo(top, KERB)]), kerb, { name: 'kerbs' }); }

  // the highway: two ribbons that carry their own lane lines
  const hp = [], hn = [], hu = []; const { z0, step } = SITE.hwy;
  for (const [which, s] of [['near', 1], ['far', -1]]) { const L = SITE.hwy[which]; for (let i = 0; i + 1 < L.length; i++) { const za = z0 + i * step, zb = za + step, w = HWY_HALF, c = [[L[i] - w, za, -w], [L[i] + w, za, w], [L[i + 1] + w, zb, w], [L[i + 1] - w, zb, -w]]; for (const k of [0, 2, 1, 0, 3, 2]) { hp.push(c[k][0], 0.005, c[k][1]); hn.push(0, 1, 0); hu.push(c[k][2], s); } } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(hn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(hu, 2)); add(g, groundMaterial(4), { name: 'highway' }); }

  // white paint: parking stalls, zebra crossings, lane dashes, stop lines; yellow: the edge of the ring road
  const white = [], yellow = [];
  for (const [x, z, yaw] of SITE.spots) { const c = Math.cos(yaw), s = Math.sin(yaw), p = (u, v) => [x + c * u + s * v, z - s * u + c * v]; for (const u of [-1.27, 1.27]) white.push([p(u - 0.05, -2.45), p(u + 0.05, -2.45), p(u + 0.05, 2.45), p(u - 0.05, 2.45)]); }
  for (const [x0, x1, za, zb] of SITE.crossings) { const alongX = x1 - x0 > zb - za; for (let q = (alongX ? x0 : za) + 0.3; q < (alongX ? x1 : zb) - 0.4; q += 1) { const a = alongX ? [q, za, q + 0.5, zb] : [x0, q, x1, q + 0.5]; if (groundKind((a[0] + a[2]) / 2, (a[1] + a[3]) / 2) === ASP) white.push([[a[0], a[1]], [a[2], a[1]], [a[2], a[3]], [a[0], a[3]]]); } }
  const path = (id) => SITE.paths.find((p) => p.id === id)?.p ?? [], nearRound = (x, z) => SITE.rounds.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 9);
  for (const [a, b] of [['in0', 'in1'], ['out0', 'out1']]) {
    const A = path(a), B = path(b), mid = []; let j = 0;
    for (const p of A) { let bd = 1e9; for (let i = Math.max(0, j - 12); i < Math.min(B.length, j + 40); i++) { const d = Math.hypot(B[i][0] - p[0], B[i][1] - p[1]); if (d < bd) { bd = d; j = i; } } mid.push(bd > 2 && bd < 5.5 && !nearRound(p[0], p[1]) ? [(p[0] + B[j][0]) / 2, (p[1] + B[j][1]) / 2] : null); }
    let run = []; const flush = () => { if (run.length > 2) { const L = lengthOf(run); for (let s = 0; s < L; s += 9) strip(run, 0.11, s, Math.min(L, s + 3), white); } run = []; };
    for (const m of mid) { if (m) run.push(m); else flush(); } flush();
  }
  for (const id of ['e_n', 'e_s']) { const p = path(id); let run = []; const flush = () => { if (run.length > 2) { const L = lengthOf(run); for (let s = 0; s < L; s += 9) strip(run, 0.11, s, Math.min(L, s + 3), white, 1.85); } run = []; }; for (const q of p) { if (!nearRound(q[0], q[1]) && groundKind(q[0], q[1]) === ASP) run.push(q); else flush(); } flush(); }
  const paint = (c, k) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 - k, polygonOffsetUnits: -8 });
  add(quadGeo(white, 0.008), paint(0xa9aaa6, 0), { name: 'paint', order: 1 }); if (yellow.length) add(quadGeo(yellow, 0.008), paint(0xb98a18, 1), { name: 'paint', order: 1 });
  return { hwyMid: (z) => (hwyX(z, 'near') + hwyX(z, 'far')) / 2 };
}
