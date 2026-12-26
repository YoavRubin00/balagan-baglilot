// Street furniture and plants: planters with benches and young trees, black lampposts, the square (pool, steps, parasols,
// the tall bag-shaped sign, the escalator), trees along the roads, pink oleanders by the highway, cones, bins and trolleys.
import * as THREE from 'three';
import { SITE, hwyX, HWY_HALF, groundKind, groundAt, buildingAt, NAT, BED, PAVE, ASP, KERB } from './plan.js';
import { MAIN_STREET, EAST_STREET, SQUARE, CAR, SPAWN, lineX } from '../layout.js';
import { frame, P, lbox, box, cyl, signQuad, mulberry32, branchTips, crownGeometry, leafTexture, umbrellaGeometry, mergeGeometries } from './geo.js';
import { Y } from './facades.js';
import { registerLod } from '../lod.js';
import { QUALITY } from '../../quality.js';

const LOW = QUALITY.tier === 'low', G = KERB;
// the free width of a street at z: [left x, right x]
export function widthAt(line, z, reach = 8.5) { const c = lineX(line, z), go = (s) => { let d = 0; while (d < reach && !buildingAt(c + s * d, z)) d += 0.1; return c + s * d; }; return [go(-1), go(1)]; }

export function buildProps({ group, bins, signs, walls, solids, seats, stands, chairs, tables }) {
  const rnd = mulberry32(2025), trees = [], bushes = [], at = (k, x, z) => bins.get(k, x, z), wall = (x0, x1, z0, z1, y1) => walls.push({ min: { x: x0, y: -1, z: z0 }, max: { x: x1, y: y1, z: z1 } });
  const lamp = (x, z, h = 4.6) => { const m = at('metal', x, z), L = at('lamp', x, z), y = groundAt(x, z); m.color(0x17181b); cyl(m, [x, y, z], [x, y + h, z], 0.055, 8, [1, 0, 0]); cyl(m, [x, y, z], [x, y + 0.5, z], 0.09, 8, [1, 0, 0]); box(m, x - 0.32, x + 0.32, y + h, y + h + 0.09, z - 0.16, z + 0.16); L.quad([x - 0.28, y + h - 0.004, z - 0.12], [x + 0.28, y + h - 0.004, z - 0.12], [x + 0.28, y + h - 0.004, z + 0.12], [x - 0.28, y + h - 0.004, z + 0.12], [0, -1, 0]); solids.push({ x, z, r: 0.12 }); };
  const tips = [91,182,273].map(branchTips);
  const tree = (x, z, s = 1, y = groundAt(x, z), solid = true) => {
    // Keep the seven random draws that determine the original street layout.
    const r = rnd() * 6.28, v = Math.floor(rnd() * 3), tone = rnd(), lean = (rnd() - .5) * .34;
    const width = s * (1.14 + rnd() * .54), height = s * (1.06 + rnd() * .46), depth = s * (1.08 + rnd() * .4);
    const h = (1.82 + .22 * tone) * s, base = [x+lean, y+h, z-lean*.6];
    const p = [base[0], y+h+.69*height, base[2]];
    const c = [0x839364,0x77885b,0xa0a969,0x7a9365,0x919d59][Math.floor(tone * 5)];
    trees.push({ x, z, r, v, p, s: [width,height,depth], c });
    const b = at('clad', x, z);
    b.color(0x705847, .84 + .36*tone).style(0);
    cyl(b, [x,y-.06,z], base, .114*s, 7, [1,0,0], 0, Math.PI*2, false, .057*s);
    const sn = Math.sin(r), cs = Math.cos(r);
    for (const [tx,ty,tz] of tips[v]) {
      const end = [p[0] + tx*width*cs + tz*depth*sn, p[1]+ty*height, p[2] + tz*depth*cs - tx*width*sn];
      cyl(b, [base[0],base[1]-.065*s,base[2]], end, .048*s, 4, [1,0,0], 0, Math.PI*2, false, .015*s);
    }
    if (solid) solids.push({ x, z, r: .2 });
  };
  const bench = (x, z, yaw, sit = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw), F = { o: [x, 0, z], X: [c, 0, -s], Y: [0, 1, 0], Z: [s, 0, c] }, b = at('clad', x, z), m = at('metal', x, z); b.color(0x9a6a42).style(4); for (let i = 0; i < 4; i++) lbox(b, F, -0.95, 0.95, G + 0.41, G + 0.45, -0.22 + i * 0.115, -0.12 + i * 0.115); m.color(0x1b1c1f); for (const q of [-0.8, 0.8]) lbox(m, F, q - 0.03, q + 0.03, G, G + 0.41, -0.22, 0.22); if (rnd() < sit) { const q = (rnd() - 0.5) * 0.9; seats.push({ x: x + c * q, y: G + 0.45, z: z - s * q, yaw, clip: ['sit_idle_f', 'sit_looking_around', 'sit_drinking', 'sit_fidget_feet'][Math.floor(rnd() * 4)] }); } };
  // a low black planter with a bench on each long side and one or two young trees
  const planter = (x, z, len = 3.4, n = 2, w = 0.72) => {
    const b = at('clad', x, z), y = G; b.color(0x1d1e21).style(0); box(b, x - w, x + w, y, y + 0.52, z - len / 2, z + len / 2); b.color(0x3b2c1f); box(b, x - w + 0.07, x + w - 0.07, y + 0.52, y + 0.535, z - len / 2 + 0.07, z + len / 2 - 0.07); wall(x - w, x + w, z - len / 2, z + len / 2, 0.9);
    for (let i = 0; i < n; i++) tree(x, z + (n > 1 ? (i - 0.5) * len * 0.55 : 0), 1.02 + rnd() * 0.22, y + 0.5, false);
    for (let q = -len / 2 + 0.35; q < len / 2; q += 0.55) bushes.push({ x: x + (rnd() - 0.5) * 0.5, y: y + 0.62, z: z + q, s: 0.3 + rnd() * 0.1, r: rnd() * 6, pink: 0 });
    for (const s of [-1, 1]) { bench(x + s * (w + 0.24), z, s * Math.PI / 2, 0.42); wall(x + s * (w + 0.24) - 0.23, x + s * (w + 0.24) + 0.23, z - 0.95, z + 0.95, 0.5); }
  };

  // --- the two shopping streets
  const gapNear = (z, list) => list.some(([a, b]) => z > a && z < b), MAINSKIP = [[20, 31], [58, 76], [86, 96], [115, 123], [148, 180], [202, 210], [252, 260], [SPAWN.z - 6, SPAWN.z + 3]], EASTSKIP = [[20, 30], [44, 54], [60, 76], [86, 98], [146, 180]];
  for (const [line, z0, z1, skip, st] of [[MAIN_STREET, -34, 274, MAINSKIP, 12.5], [EAST_STREET, -34, 274, EASTSKIP, 15]]) for (let z = z0, i = 0; z < z1; z += st, i++) {
    if (gapNear(z, skip)) continue; const [a, b] = widthAt(line, z), w = b - a, x = (a + b) / 2;
    if (w >= 10.4) { planter(x, z, 3.4, 2); if (i % 2) lamp(x, z + 3.6); } else { lamp(x, z); if (i % 2) { bench(x + 0.5, z + 2.4, Math.PI / 2, 0.5); solids.push({ x: x + 0.5, z: z + 2.4, r: 0.4 }); } }
  }
  for (const [x, z] of [[-33, 287], [-22, 300], [-10, 289], [-33, 306], [-9, 306]]) planter(x, z, 3.2, 1);

  // --- the main square, under the sails
  {
    const b = at('clad', -14, 164), m = at('metal', -14, 164);
    // shallow pool with a stone rim
    const px = -13.5, pz = 164.2; b.color(0xcfccc4).style(0); for (const [x0, x1, z0, z1] of [[px - 4.6, px + 4.6, pz - 2.9, pz - 2.5], [px - 4.6, px + 4.6, pz + 2.5, pz + 2.9], [px - 4.6, px - 4.2, pz - 2.5, pz + 2.5], [px + 4.2, px + 4.6, pz - 2.5, pz + 2.5]]) box(b, x0, x1, G, G + 0.42, z0, z1); b.color(0x5fb4c4).style(6); box(b, px - 4.2, px + 4.2, G, G + 0.12, pz - 2.5, pz + 2.5, '-y');
    const w = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 5).rotateX(-Math.PI / 2).translate(px, G + 0.33, pz), new THREE.MeshStandardMaterial({ color: 0x9fd8de, roughness: 0.04, transparent: true, opacity: 0.42, envMapIntensity: 1.4 })); w.name = 'pool'; w.receiveShadow = true; group.add(w); wall(px - 4.6, px + 4.6, pz - 2.9, pz + 2.9, 0.55);
    // wide wooden steps to sit on, facing the pool
    for (let i = 0; i < 3; i++) { b.color(0xa27242).style(4); box(b, px - 4.4 + i * 0.35, px + 4.4 - i * 0.35, G, G + 0.4 * (i + 1), 169.6 + i * 0.85, 172.2); } wall(px - 4.4, px + 4.4, 169.6, 172.2, 1.3); for (const [x, i, c] of [[-16.4, 0, 'sit_looking_around'], [-14.2, 1, 'sit_talking'], [-11.4, 0, 'sit_idle_f']]) seats.push({ x, y: G + 0.4 * (i + 1), z: 169.95 + i * 0.85, yaw: Math.PI, clip: c });
    // parasols with loungers
    const um = []; for (const [x, z] of [[-38.5, 157.6], [-33.6, 166.9], [-38.6, 167.2], [-25.4, 167.4]]) {
      um.push([x, G + 2.5, z]); m.color(0xe6e4de); cyl(m, [x, G, z], [x, G + 2.75, z], 0.03, 6, [1, 0, 0]); solids.push({ x, z, r: 0.12 }); b.color(0x2a2b2e).style(0); box(b, x - 0.3, x + 0.3, G, G + 0.08, z - 0.3, z + 0.3);
      for (const s of [-1, 1]) { b.color(0xf0ece2).style(0); box(b, x + s * 0.95 - 0.33, x + s * 0.95 + 0.33, G + 0.3, G + 0.4, z - 0.95, z + 0.55); const F = { o: [x + s * 0.95, 0, z + 0.55], X: [1, 0, 0], Y: [0, 0.707, 0.707], Z: [0, -0.707, 0.707] }; F.o[1] = G + 0.3; lbox(b, F, -0.33, 0.33, 0, 0.75, 0, 0.1); m.color(0x6d5a44); for (const q of [-0.8, 0.35]) box(m, x + s * 0.95 - 0.3, x + s * 0.95 + 0.3, G, G + 0.3, z + q - 0.03, z + q + 0.03); solids.push({ x: x + s * 0.95, z: z - 0.2, r: 0.55 }); }
    }
    const im = new THREE.InstancedMesh(umbrellaGeometry(), new THREE.MeshStandardMaterial({ color: 0xf3efe4, roughness: 0.85, side: THREE.DoubleSide }), um.length), M = new THREE.Matrix4(); um.forEach((p, i) => im.setMatrixAt(i, M.makeScale(1.45, 1, 1.45).setPosition(...p))); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'parasols'; group.add(im);
    // the tall sign shaped like a shopping bag
    const bx = 3.4, bz = 169.5; b.color(0x15161a).style(0); box(b, bx - 1.5, bx + 1.5, G, G + 4.3, bz - 0.55, bz + 0.55); m.color(0x15161a); for (const s of [-0.56, 0.56]) { const n = 12; let p = null; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n, q = [bx + Math.cos(a) * 0.75, G + 4.28 + Math.sin(a) * 1.05, bz + s * 0.9]; if (p) cyl(m, p, q, 0.05, 6, [0, 0, 1]); p = q; } } wall(bx - 1.55, bx + 1.55, bz - 0.6, bz + 0.6, 5);
    const g = signs.cells.gate, ic = g.icon; for (const s of [-1, 1]) { signQuad(at('sign', bx, bz), [bx, G + 2.7, bz + s * 0.55], [0, 0, s], 1.7, 1.7, ic, 0.02); signQuad(at('sign', bx, bz), [bx, G + 1.3, bz + s * 0.55], [0, 0, s], 2.7, 2.7 / g.aspect, g.sign, 0.02); }
    planter(-20.6, 158, 3.2, 1); planter(-6.4, 158.2, 3.2, 1); planter(-3.6, 168.4, 3.2, 1); for (const [x, z] of [[-29.6, 172.6], [-20, 171.8], [-1.6, 160.6], [-42.6, 162]]) lamp(x, z, 5.2);
    escalator(-33.8, -21.6, 155.9, 157.7); escalator(-32.4, -20.4, 282.4, 284.2, true);
  }
  // moving stairs (or plain black ones) from the ground to the gallery
  function escalator(x0, x1, z0, z1, plain = false) {
    const m = at('metal', (x0 + x1) / 2, z0), b = at('clad', (x0 + x1) / 2, z0), n = 32, H = Y.slab1 - G, L = x1 - x0; for (let i = 0; i < n; i++) { const xa = x0 + L * i / n, xb = x0 + L * (i + 1) / n, y = G + H * (i + 1) / n; m.color(plain ? 0x26282b : 0x4a4d52); box(m, xa, xb + 0.02, y - 0.24, y, z0 + 0.14, z1 - 0.14); }
    for (const z of [z0, z1]) { const q0 = [x0 - 0.5, G, z], q1 = [x1, G + H, z], F = { o: [q0[0], q0[1], z], X: [(q1[0] - q0[0]) / Math.hypot(q1[0] - q0[0], H), H / Math.hypot(q1[0] - q0[0], H), 0], Y: [0, 1, 0], Z: [0, 0, 1] }, len = Math.hypot(q1[0] - q0[0], H); m.color(0x17181b); lbox(m, F, 0, len, -0.35, 0.14, -0.1, 0.1); lbox(m, F, 0, len, 1.02, 1.1, -0.05, 0.05); if (plain) at('rail', x0, z).quadUV(P(F, 0, 0.14, 0), P(F, len, 0.14, 0), P(F, len, 1.02, 0), P(F, 0, 1.02, 0), [0, 0, 1], [0, 0], [len, 0], [len, 1], [0, 1]); else { b.color(0x8fa3a8).style(0); lbox(b, F, 0, len, 0.14, 1.02, -0.012, 0.012); } }
    b.color(0xd9d7d1).style(0); const zg = z0 - 1.2; box(b, x1 - 0.05, x1 + 2.4, Y.slab0, Y.slab1, zg, z1 + 0.1); m.color(0x17181b); box(m, x1 + 2.36, x1 + 2.44, Y.slab0 - 0.05, Y.rail, zg, z1 + 0.1); box(m, x1, x1 + 2.4, Y.slab0 - 0.05, Y.slab1 + 0.5, z1 + 0.08, z1 + 0.16); cyl(m, [x1 + 1.2, G, z1 - 0.3], [x1 + 1.2, Y.slab0, z1 - 0.3], 0.1, 8, [1, 0, 0]); solids.push({ x: x1 + 1.2, z: z1 - 0.3, r: 0.15 }); wall(x0 + 0.4, x0 + L * 0.36, z0 - 0.12, z1 + 0.12, 2.4); wall(x0 + L * 0.36, x1 - 4, z0 - 0.12, z0 + 0.1, 3);
  }

  // --- trees and lamps along the ring road, in the car park's beds and on the slope toward the highway
  for (let z = -56; z < 336; z += 10.5) { const x = -80.6; if (Math.hypot(x - CAR.x, z - CAR.z) < 12 || (z > 94 && z < 170) || groundKind(x, z) !== PAVE || buildingAt(x, z, 0.6)) continue; tree(x, z, 1.15 + rnd() * 0.3); }
  for (let z = -54; z < 370; z += 27) { let best = null; for (let x = -97; x < -85; x += 0.5) if (groundKind(x, z) !== ASP && groundKind(x - 0.8, z) !== ASP && groundKind(x + 0.8, z) !== ASP) best = x; if (best !== null) lamp(best, z, 8.4); }
  let nT = 0; for (let x = -262; x < 45 && nT < 170; x += 6.5) for (let z = -95; z < 398; z += 6.5) { const X = x + (rnd() - 0.5) * 4, Z = z + (rnd() - 0.5) * 4, k = groundKind(X, Z); if (k !== BED || buildingAt(X, Z, 1.5) || groundKind(X + 0.9, Z) === ASP || groundKind(X - 0.9, Z) === ASP) continue; if (rnd() < 0.6) { tree(X, Z, 1.1 + rnd() * 0.7); nT++; } else bushes.push({ x: X, y: groundAt(X, Z) + 0.35, z: Z, s: 0.7 + rnd() * 0.4, r: rnd() * 6, pink: rnd() < 0.4 ? 1 : 0 }); }
  for (let i = 0; i < (LOW ? 60 : 120); i++) { const z = -70 + rnd() * 460, x = 24 + rnd() * 36; if (groundKind(x, z) === NAT && !buildingAt(x, z, 3) && x < hwyX(z, 'near') - HWY_HALF - 6) tree(x, z, 1 + rnd() * 1.1); }
  for (let z = -120; z < 400; z += LOW ? 3.2 : 1.9) { const x = hwyX(z, 'near') - HWY_HALF - 2.6 - rnd() * 0.8; if (groundKind(x, z) === NAT && !buildingAt(x, z, 1.5) && Math.sin(z * 0.05) > -0.6) bushes.push({ x, y: 0.55 + rnd() * 0.25, z, s: 1.0 + rnd() * 0.45, r: rnd() * 6, pink: 1 }); }
  for (let i = 0; i < 90; i++) { const x = -104 - rnd() * 150, z = -60 + rnd() * 430; if (groundKind(x, z) === NAT) bushes.push({ x, y: 0.2, z, s: 0.5 + rnd() * 0.7, r: rnd() * 6, pink: rnd() < 0.2 ? 1 : 0 }); }
  for (const [x, z] of [[-150, 4], [-150, 40], [-150, 80], [-190, 4], [-190, 40], [-190, 80], [-230, 4], [-230, 40], [-230, 80], [-120, 100], [-170, 118], [-215, 118]]) { let X = x; for (let q = 0; q < 12 && groundKind(X, z) === ASP; q += 0.5) X = x + q; lamp(X, z, 9); }

  // --- leaves, drawn in squares of 128 m
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, map: leafTexture(), alphaTest: 0.35, side: THREE.DoubleSide }); mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * 0.08;\nreflectedLight.indirectDiffuse *= vec3(1.40, 1.26, 1.1);'); }; mat.customProgramCacheKey = () => 'site-leaf-1';
    const crowns = [1, 2, 3].map((s) => crownGeometry(s * 91, LOW ? 80 : 130)), flower = flowers(), pink = new THREE.MeshStandardMaterial({ color: 0xe47b91, roughness: 0.8, side: THREE.DoubleSide }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), cells = new Map();
    const put = (k, box, it) => { const key = k + '|' + box; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(it); }, sq = (x, z) => `${Math.floor(x / 128)}|${Math.floor(z / 128)}`;
    for (const t of trees) put('t' + t.v, sq(t.x,t.z), t);
    for (const b of bushes) { const it = { p: [b.x, b.y, b.z], s: [b.s, b.s * 0.8, b.s], r: b.r, c: b.pink ? 0x879453 : 0x769060 }; put('t' + (Math.floor(b.r * 7) % 3), sq(b.x, b.z), it); if (b.pink) put('f', sq(b.x, b.z), it); }
    for (const [key, list] of cells) {
      const [k, i, j] = key.split('|'), im = new THREE.InstancedMesh(k === 'f' ? flower : crowns[+k[1]], k === 'f' ? pink : mat, list.length); list.forEach((t, n) => { q.setFromAxisAngle(up, t.r); im.setMatrixAt(n, M.compose(new THREE.Vector3(...t.p), q, new THREE.Vector3(...t.s))); if (k !== 'f') im.setColorAt(n, c.set(t.c)); });
      im.castShadow = k !== 'f'; im.receiveShadow = true; im.name = 'leaves'; im.computeBoundingSphere(); group.add(im); registerLod(im, { x0: i * 128, x1: (+i + 1) * 128, z0: j * 128, z1: (+j + 1) * 128 }, k === 'f' ? 110 : LOW ? 130 : 260);
    }
  }
  void chairs; void tables; void stands; void SITE; void frame; void SQUARE;
}
function flowers() { const r = mulberry32(64), pos = [], nor = []; for (let i = 0; i < 46; i++) { const n = new THREE.Vector3(r() * 2 - 1, r() * 1.4 - 0.25, r() * 2 - 1).normalize(), t = new THREE.Vector3(0, 1, 0).cross(n).normalize(), b = n.clone().cross(t), l = 0.98 + r() * 0.12, s = 0.05 + r() * 0.05, c = [n.x * l, n.y * l * 0.9, n.z * l]; for (const [i2, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(c[0] + (t.x * i2 + b.x * j) * s, c[1] + (t.y * i2 + b.y * j) * s, c[2] + (t.z * i2 + b.z * j) * s); nor.push(n.x, n.y, n.z); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; }

// --- things a car can send flying (world/props-dyn.js): cones, bins, shopping trolleys
const tint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const bx = (w, h, d, x, y, z, hex) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
export function looseThings() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: THREE.DoubleSide }), wire = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide });
  const cone = mergeGeometries([tint(new THREE.CylinderGeometry(0.035, 0.16, 0.62, 16, 1, true).translate(0, 0.35, 0), 0xe8622a), tint(new THREE.CylinderGeometry(0.107, 0.127, 0.12, 16, 1, true).translate(0, 0.3, 0), 0xf2f0ea), bx(0.4, 0.04, 0.4, 0, 0.02, 0, 0x2a2a2a)]);
  const bin = mergeGeometries([bx(0.52, 0.86, 0.52, 0, 0.45, 0, 0x232427), bx(0.56, 0.05, 0.56, 0, 0.92, 0, 0x3a3c40), bx(0.32, 0.13, 0.54, 0, 0.76, 0, 0x0d0d0e), bx(0.4, 0.3, 0.535, 0, 0.42, 0, 0x9a6a42)]);
  const t = []; for (let i = 0; i <= 6; i++) { const y = 0.48 + i * 0.075, k = 1 + i * 0.03; for (const s of [-1, 1]) { t.push(bx(0.012, 0.012, 0.84 * k, s * 0.27 * k, y, 0, 0xb9bdc1), bx(0.54 * k, 0.012, 0.012, 0, y, s * 0.42 * k, 0xb9bdc1)); } } for (let i = 0; i < 7; i++) for (const s of [-1, 1]) t.push(bx(0.01, 0.46, 0.01, s * 0.285, 0.71, -0.42 + i * 0.14, 0xb9bdc1)); for (let i = 0; i < 6; i++) t.push(bx(0.012, 0.012, 0.84, -0.25 + i * 0.1, 0.475, 0, 0xb9bdc1)); t.push(bx(0.6, 0.045, 0.045, 0, 1.02, 0.52, 0xd8372f)); for (const s of [-1, 1]) t.push(bx(0.03, 0.03, 0.95, s * 0.24, 0.16, 0, 0x8d9195), bx(0.03, 0.88, 0.03, s * 0.26, 0.6, 0.46, 0x8d9195)); for (const x of [-0.24, 0.24]) for (const z of [-0.42, 0.42]) t.push(tint(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12).rotateZ(Math.PI / 2).translate(x, 0.06, z), 0x1a1a1c));
  const kinds = { cone: { mass: 4, lie: 0.16, parts: [{ geo: cone, mat }] }, bin: { mass: 26, lie: 0.26, parts: [{ geo: bin, mat }] }, cart: { mass: 17, lie: 0.28, parts: [{ geo: mergeGeometries(t), mat: wire }] } }, items = [], r = mulberry32(4141);
  const put = (kind, x, z, rot, rad) => { if (!buildingAt(x, z, 0.3)) items.push({ kind, x, z, rot, r: rad }); };
  for (const [line, step] of [[MAIN_STREET, 24], [EAST_STREET, 31]]) for (let z = -30, i = 0; z < 280; z += step, i++) { const [a, b] = widthAt(line, z); if (b - a < 7 || Math.abs(z - SPAWN.z) < 5) continue; put('bin', i % 2 ? a + 1.1 : b - 1.1, z, r() * 0.3, 0.34); }
  for (const [x, z] of [[-84.6, 128], [-84.6, 146], [-101, 96], [-109, 60], [-109, 18], [-20, -62], [-57, -60], [-14, -62.5]]) for (let i = 0; i < 3; i++) put('cone', x + (i - 1) * 1.5, z + (r() - 0.5), 0, 0.2);
  for (const [x, z] of [[-112, 40], [-113, 42.2], [-140, 62], [-168, 30], [-124, 96], [-190, 70], [-79.6, 134], [-9.4, 98.6], [-27.4, 155]]) put('cart', x, z, r() * 6.28, 0.42);
  return { kinds, items };
}
