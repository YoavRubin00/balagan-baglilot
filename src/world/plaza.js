// The inside of the mall: two gates, an open inner street between two rows of shops, and two shops you can walk into.
// Everything stands in the open air (the front row's shade does the lighting), so no light is added to the scene.
import * as THREE from 'three';
import { QUALITY } from '../quality.js';
import { registerLod } from './lod.js';
import { Buf, WF, lbox, cyl, signQuad } from './hotels.js';
import { mulberry32 } from '../textures/noise.js';
import { SHOP_GLSL } from './mall.js';

const LOW = QUALITY.tier === 'low';
const box = (b, ...a) => lbox(b, WF, ...a);
const WARM = [1.0, 0.86, 0.68];

// Paving, tiles and shop floors in one material: the pattern is chosen by the vertex colour's alpha-like key in uv2.x
function floorMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aKind;\nflat varying vec2 vKind;\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind; vWp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec2 vKind;\nvarying vec3 vWp;\nfloat fh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float k = vKind.x; vec2 p = vWp.xz; vec3 c;
          float fw = fwidth(p.x) + fwidth(p.y);
          if (k < 0.5) {            // the street: long pale slabs, a dark drain line, a warm band every few metres
            vec2 g = vec2(p.x / 0.6, p.y / 1.2); g.y += 0.5 * mod(floor(g.x), 2.0); vec2 id = floor(g), f = fract(g);
            c = vec3(0.60, 0.565, 0.51) * (0.86 + 0.2 * fh(id)); float bandZ = step(0.86, fract(p.y / 9.0)); c = mix(c, vec3(0.42, 0.30, 0.24) * (0.85 + 0.25 * fh(id + 3.0)), bandZ);
            float j = max(step(f.x, 0.014 * 1.0), step(f.y, 0.008)); c *= mix(1.0 - 0.35 * j, 0.99, smoothstep(0.02, 0.2, fw));
            float dr = step(abs(abs(p.x + 49.5) - 4.55), 0.09); c = mix(c, vec3(0.10) + 0.10 * step(0.5, fract(p.y * 12.0)), dr);
          } else if (k < 1.5) {     // shop: polished light concrete
            vec2 id = floor(p / 1.2), f = fract(p / 1.2); c = vec3(0.66, 0.64, 0.61) * (0.95 + 0.06 * fh(id)); c *= 1.0 - 0.18 * max(step(f.x, 0.006), step(f.y, 0.006)) * (1.0 - smoothstep(0.02, 0.1, fw));
          } else {                  // food: small black and cream checks
            vec2 id = floor(p / 0.3); c = mix(vec3(0.72, 0.67, 0.58), vec3(0.16, 0.20, 0.17), mod(id.x + id.y, 2.0)); c = mix(c, vec3(0.44, 0.435, 0.375), smoothstep(0.08, 0.4, fw));
          }
          diffuseColor.rgb = c; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(${WARM.map((v) => v.toFixed(2)).join(',')}) * vKind.y;`);
  };
  m.customProgramCacheKey = () => 'plaza-floor-v1'; return m;
}

// Things lit by the shop's own lamps: their colour glows a little by itself.
function indoorMaterial(k = 0.42) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec3 wn = inverseTransformDirection(normal, viewMatrix); totalEmissiveRadiance += diffuseColor.rgb * vec3(${WARM.map((v) => v.toFixed(2)).join(',')}) * ${k.toFixed(2)} * (0.72 + 0.28 * wn.y + 0.1 * wn.x); }`); };
  m.customProgramCacheKey = () => 'plaza-indoor-' + k; return m;
}

// Side walls full of goods: the same shelves the shop windows draw, on a real wall.
function shelfMaterial(st, seed, tint) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8 }), t = new THREE.Color(tint);
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;\nconst vec3 vTint = vec3(${t.r.toFixed(3)}, ${t.g.toFixed(3)}, ${t.b.toFixed(3)});\n${SHOP_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mshelf(vec2(-vWp.x, vWp.y - 0.15), ${st.toFixed(1)}, ${seed.toFixed(3)});`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(${WARM.map((v) => v.toFixed(2)).join(',')}) * (0.36 + 0.10 * vWp.y / 4.0);`);
  };
  m.customProgramCacheKey = () => `plaza-shelf-${st}-${seed}-${tint}`; return m;
}

const whiteColor = (geo) => { geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); geo.deleteAttribute('uv'); return geo.index ? geo.toNonIndexed() : geo; };
const merge = (list) => { const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const n = list.reduce((a, l) => a + l.attributes[k].array.length, 0), arr = new Float32Array(n); let o = 0; for (const l of list) { arr.set(l.attributes[k].array, o); o += l.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(arr, 3)); } return out; };
// a garment on its hanger, seen from the side: neck, shoulders, a slightly flared hem (1 m long, hanging down from y 0)
function garment() {
  const s = new THREE.Shape(); [[0.05, 0], [0.2, -0.07], [0.215, -0.3], [0.19, -0.34], [0.21, -1], [-0.21, -1], [-0.19, -0.34], [-0.215, -0.3], [-0.2, -0.07], [-0.05, 0]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return whiteColor(new THREE.ExtrudeGeometry(s, { depth: 0.036, bevelEnabled: false }).translate(0, 0, -0.018).rotateY(Math.PI / 2));
}
// a shop dummy in three pieces that take their own colour: the shirt, the trousers, the body
function dummyParts() {
  const tube = (r0, r1, a, b) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), geo = new THREE.CylinderGeometry(r1, r0, d.length(), 10, 1).translate(0, d.length() / 2, 0); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return whiteColor(geo.translate(...a)); };
  const lathe = (pts, sz) => whiteColor(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 14).scale(1, 1, sz)), ball = (r, y, sx, sy, sz) => whiteColor(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(0, y, 0));
  const top = [lathe([[0.165, 0.88], [0.162, 1.0], [0.142, 1.12], [0.17, 1.3], [0.19, 1.42], [0.15, 1.5], [0.06, 1.54]], 0.62)], low = [lathe([[0.02, 0.84], [0.16, 0.88], [0.168, 0.96], [0.15, 1.06]], 0.66)], skin = [tube(0.048, 0.044, [0, 1.5, 0], [0, 1.64, 0.01]), ball(0.098, 1.73, 0.86, 1.2, 1.0), whiteColor(new THREE.CylinderGeometry(0.26, 0.27, 0.025, 20).translate(0, 0.0125, 0))];
  for (const s of [-1, 1]) { low.push(tube(0.05, 0.085, [s * 0.1, 0.08, s * 0.05], [s * 0.085, 0.94, 0])); skin.push(tube(0.035, 0.05, [s * 0.1, 0.04, s * 0.05 + 0.1], [s * 0.1, 0.09, s * 0.05 - 0.02])); top.push(tube(0.056, 0.044, [s * 0.185, 1.44, 0], [s * 0.25, 1.17, -0.02])); skin.push(tube(0.038, 0.028, [s * 0.25, 1.18, -0.02], [s * 0.24, 0.93, 0.09])); }
  return { top: merge(top), low: merge(low), skin: merge(skin) };
}

// Indoor jokes, on hanging cards and passage posters.
const CARDS = [
  ['#c42f26', '#fff6ea', '1+1', 'השני אצל אמא'], ['#12233f', '#ffd95e', 'מידה אחת', 'של מישהו אחר'],
  ['#fff6ea', '#c42f26', 'סוף עונה', 'איזו? לא ברור'], ['#1f6b3b', '#fff6ea', 'רק מסתכלים', 'כולם אומרים את זה'],
  ['#f4ead6', '#2f5d3a', 'דונם וחצי בלאפה', 'עם צ׳יפס בפנים'], ['#ffd54a', '#2a2413', 'הזמנה 412', 'עכשיו מגישים: 96'],
  ['#e8e6ef', '#3b3a55', 'איפה אתם?', 'ליד החנות עם הבגדים'], ['#1d1c1b', '#ff8a3c', 'יציאה', 'גם זו לא מובילה לאוטו'],
];
function cardAtlas(s = 0.5) {
  const cv = document.createElement('canvas'); cv.width = 2048 * s; cv.height = 2048 * s; const c = cv.getContext('2d'); c.scale(s, s);
  const cells = CARDS.map(([bg, ink, big, small], i) => {
    const x = (i % 2) * 1024, y = Math.floor(i / 2) * 512; c.save(); c.beginPath(); c.rect(x, y, 1024, 512); c.clip(); c.fillStyle = bg; c.fillRect(x, y, 1024, 512); c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink;
    let px = 190; do { c.font = `900 ${px}px "Heebo Sign", Arial`; px -= 6; } while (c.measureText(big).width > 920); c.fillText(big, x + 512, y + 200);
    px = 84; do { c.font = `700 ${px}px "Heebo Text", Arial`; px -= 3; } while (c.measureText(small).width > 900); c.fillText(small, x + 512, y + 376); c.restore();
    return [(x + 2) / 2048, 1 - (y + 510) / 2048, (x + 1022) / 2048, 1 - (y + 2) / 2048];
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { cells, mat: new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.34, side: THREE.DoubleSide }) };
}

export async function buildPlaza(group, { list, MALL, doorAt, signs, signMat, lampMat, metal, white, paint, chairs, tables, plants }) {
  const { z0, z1, front, inner, back, G, GX, Y } = MALL, rnd = mulberry32(5150), g = new THREE.Group(); g.name = 'plaza';
  const walls = [], solids = [], lanes = [], seats = [], stands = [], tills = [];   // tills: where the money is (game/heist.js)
  const wall = (x0, x1, za, zb, y1 = 60) => walls.push({ min: { x: x0, y: -5, z: za }, max: { x: x1, y: y1, z: zb } });
  const W = new Buf(), C = new Buf(), M = new Buf(), L = new Buf(), CARD = new Buf(), IN = new Buf(), FL = new Buf(), GL = new Buf(), kinds = [];
  const { cells, mat: cardMat } = cardAtlas(LOW ? 0.35 : 0.5); let card = 0;
  const floor = (x0, x1, za, zb, y, kind, glow) => { FL.quad([x0, y, za], [x1, y, za], [x1, y, zb], [x0, y, zb], [0, 1, 0]); for (let i = 0; i < 6; i++) kinds.push(kind, glow); };
  const cloth = [], rails = [], dummies = [];           // instanced clothes, their racks, the shop dummies
  floor(back + 0.02, inner - 0.02, z0, z1, G + 0.006, 0, 0.03);

  // --- the two passages and the closed shops of the front row
  const xi = inner + 0.45, runs = []; let run = null;
  for (const u of list) {
    if (!u.gate && !u.open) { if (run && Math.abs(run[1] - u.z0) < 0.1) run[1] = u.z1; else runs.push(run = [u.z0, u.z1]); continue; }
    run = null; const A = u.z0 + 0.18, B = u.z1 - 0.18, mid = (A + B) / 2;
    if (u.gate) {
      floor(inner - 0.02, front, A, B, G + 0.006, 0, 0.05);
      box(W, inner, front - 0.6, Y.glass + 0.34, Y.glass + 0.5, A, B);
      for (const [z, s] of [[A, 1], [B, -1]]) {         // side walls with lit posters
        box(W, inner, front - 0.6, G, Y.glass + 0.4, s > 0 ? z - 0.18 : z, s > 0 ? z : z + 0.18);
        for (const x of [inner + 3.2, inner + 8.4]) { const cell = cells[(card++ * 3 + 6) % cells.length]; M.color(0x24262b); box(M, x - 2.1, x + 2.1, 1.05, 3.25, s > 0 ? z : z - 0.05, s > 0 ? z + 0.05 : z); signQuad(CARD, [x, 2.15, z + s * 0.005], [0, 0, s], 4, 2, cell); }
      }
      for (let x = inner + 1; x < front - 1; x += 1.5) L.quad([x, Y.glass + 0.33, A + 0.5], [x + 0.12, Y.glass + 0.33, A + 0.5], [x + 0.12, Y.glass + 0.33, B - 0.5], [x, Y.glass + 0.33, B - 0.5], [0, -1, 0]);
      wall(inner - 0.1, front + 0.1, u.z0 - 0.18, A + 0.02); wall(inner - 0.1, front + 0.1, B - 0.02, u.z1 + 0.18);
      continue;
    }
    // --- a walk-in shop: real walls, ceiling, floor, door gaps on both sides
    const food = u.s.kind === 'food', d = doorAt(u, 1), st = food ? 2 : 0, x0 = xi, x1 = GX;
    floor(x0 - 0.45, x1 + 0.05, A, B, G + 0.007, food ? 2 : 1, 0.3);
    IN.color(0xe9e5dd); IN.quad([x0 - 0.3, Y.glass, A], [x1 + 0.3, Y.glass, A], [x1 + 0.3, Y.glass, B], [x0 - 0.3, Y.glass, B], [0, -1, 0]);
    box(W, inner, front - 0.1, Y.glass + 0.02, Y.glass + 0.2, u.z0, u.z1);   // keeps the sun out
    for (let x = x0 + 0.9; x < x1 - 0.4; x += 1.6) for (let z = A + 0.9; z < B - 0.4; z += 1.5) L.quad([x - 0.09, Y.glass - 0.012, z - 0.09], [x + 0.09, Y.glass - 0.012, z - 0.09], [x + 0.09, Y.glass - 0.012, z + 0.09], [x - 0.09, Y.glass - 0.012, z + 0.09], [0, -1, 0]);
    const S = new Buf(); S.quad([x0, G, A + 0.02], [x1, G, A + 0.02], [x1, Y.glass, A + 0.02], [x0, Y.glass, A + 0.02], [0, 0, 1]); S.quad([x0, G, B - 0.02], [x1, G, B - 0.02], [x1, Y.glass, B - 0.02], [x0, Y.glass, B - 0.02], [0, 0, -1]);
    const sg = S.geometry(); for (const k of ['aW', 'aE', 'aB', 'color']) sg.deleteAttribute(k); const sm = new THREE.Mesh(sg, shelfMaterial(food ? 4 : 0, u.seed, u.s.ground)); sm.receiveShadow = true; g.add(sm);
    for (const [x, za, zb] of [[x1, A, d - 1.75], [x1, d + 1.75, B], [x0, A, d - 1.75], [x0, d + 1.75, B]]) { GL.quad([x, G, za], [x, Y.glass, za], [x, Y.glass, zb], [x, G, zb], [1, 0, 0]); wall(x - 0.12, x + 0.12, za, zb); }
    wall(inner, front, u.z0 - 0.18, A + 0.03); wall(inner, front, B - 0.03, u.z1 + 0.18);
    if (food) foodShop(u, A, B, d, x0, x1); else fashionShop(u, A, B, d, x0, x1);
  }
  for (const [a, b] of runs) wall(inner, front, a, b);
  wall(inner, front, z0 - 0.5, z0 + MALL.pad); wall(inner, front, z1 - MALL.pad, z1 + 0.5); wall(-80, back, z0 - 0.5, z1 + 0.5);

  function rack(x, z, along, pal) {                     // a rail 1.5 m long, dressed
    rails.push({ x, z, along }); solids.push({ x, z, r: 0.55 });
    for (let i = 0; i < 20; i++) cloth.push({ x: x + (along ? 0 : (i - 9.5) * 0.072), z: z + (along ? (i - 9.5) * 0.072 : 0), along, h: 0.62 + 0.3 * rnd(), c: pal[Math.floor(i / 4 + rnd() * 0.8) % pal.length] });
  }
  function figure(x, z, face, top, low, skin = 0xc8b8a6) {   // a shop dummy
    dummies.push({ x, z, face, top, low, skin }); solids.push({ x, z, r: 0.32 });
  }
  function hang(x, z, i, w = 1.9) { M.color(0x24262b); for (const s of [-1, 1]) box(M, x - 0.01, x + 0.01, 3.7, Y.glass, z + s * w * 0.4 - 0.01, z + s * w * 0.4 + 0.01); const cell = cells[i]; signQuad(CARD, [x - 0.058, 3.25, z], [1, 0, 0], w, w / 2, cell); signQuad(CARD, [x + 0.056, 3.25, z], [-1, 0, 0], w, w / 2, cell); }

  function fashionShop(u, A, B, d, x0, x1) {
    const pals = [[0xf0ece4, 0xd8cbb8, 0x2a2b30, 0x8a3a34], [0x27405f, 0x8fa6b8, 0xe8e2d4, 0xc98a3a], [0x4a5b3c, 0xb8b59a, 0x3a2c26, 0xd9a0a0], [0xb23b2e, 0xf2d8c8, 0x1d1e22, 0x6d7f8e]]; let p = 0;
    const free = (z) => Math.abs(z - d) > 2.3;
    for (const x of [x0 + 2.4, x0 + 5.2, x0 + 8.0]) for (let z = A + 1.9; z < B - 1.4; z += 2.5) if (free(z)) rack(x, z, true, pals[p++ % 4]);
    for (let z = A + 1.0; z < B - 0.6; z += 1.7) if (Math.abs(z - d) > 2.4) figure(x1 - 0.75, z, Math.PI / 2, pals[p % 4][0], pals[(p++ + 1) % 4][2]);
    for (let z = A + 1.4; z < B - 0.6; z += 2.6) if (Math.abs(z - d) > 2.4) figure(x0 + 0.75, z, -Math.PI / 2, pals[p % 4][1], pals[(p++ + 2) % 4][2]);
    // clothes hanging along both side walls
    for (const [z, s] of [[A + 0.36, 1], [B - 0.36, -1]]) { const pal = pals[s > 0 ? 1 : 2]; for (let x = x0 + 0.9; x < x1 - 1.4; x += 0.085) if (Math.floor((x - x0) / 1.9) * 1.9 + 1.75 > x - x0) cloth.push({ x, z, along: false, wall: true, h: 0.7 + 0.35 * rnd(), c: pal[Math.floor(x * 1.7) % 4] }); IN.color(0x2a2c30); box(IN, x0 + 0.8, x1 - 1.3, G + 1.68, G + 1.7, z - 0.012, z + 0.012); }
    // the till by the far wall
    const zc = d > (A + B) / 2 ? A + 1.3 : B - 1.3, xc = (x0 + x1) / 2 + 3.4; IN.color(0x2b2725); box(IN, xc - 1.2, xc + 1.2, G, G + 1.05, zc - 0.35, zc + 0.35); IN.color(0xd9c7a4); box(IN, xc - 1.26, xc + 1.26, G + 1.05, G + 1.1, zc - 0.41, zc + 0.41);
    M.color(0x15171a); box(M, xc - 0.35, xc + 0.1, G + 1.2, G + 1.5, zc - 0.03, zc + 0.0); box(M, xc - 0.14, xc - 0.1, G + 1.1, G + 1.22, zc - 0.03, zc + 0.02); wall(xc - 1.3, xc + 1.3, zc - 0.45, zc + 0.45, 1.3);
    hang((x0 + x1) / 2 + 1.4, d, 0); hang((x0 + x1) / 2 - 1.8, d + (d > (A + B) / 2 ? -4.6 : 4.6), 1); hang(x0 + 1.9, d, 3);
    tills.push({ id: u.s.id, x: xc - 0.12, z: zc, clerkAt: { x: xc, z: zc + (zc < d ? -0.72 : 0.72) } });
    stands.push({ x: xc, z: zc + (zc < d ? -0.72 : 0.72), yaw: zc < d ? 0 : Math.PI, clip: 'idle_standing', clerk: u.s.id }, { x: x0 + 3.7, z: d + (d > (A + B) / 2 ? -3.6 : 3.6), yaw: 1.2, clip: 'idle_looking_around' });
    lanes.push({ name: 'fashion', half: 0.7, closed: true, pts: [[x1 + 2.2, d], [x1 - 1.6, d], [x0 + 6.6, d], [x0 + 6.6, zc < d ? zc + 1.6 : zc - 1.6], [x0 + 3.8, zc < d ? zc + 1.6 : zc - 1.6], [x0 + 3.8, d + 0.7], [x0 + 6.6, d + 0.9], [x1 - 1.6, d + 0.9], [x1 + 2.2, d + 0.9]] });
  }
  function foodShop(u, A, B, d, x0, x1) {
    const zc = d > (A + B) / 2 ? A : B, s = zc === A ? 1 : -1, za = Math.min(zc + s * 2.1, zc + s * 2.8), zb = Math.max(zc + s * 2.1, zc + s * 2.8);
    IN.color(0x3a2a1e); box(IN, x0 + 1.2, x1 - 1.6, G, G + 1.02, za, zb); IN.color(0xe6dfd0); box(IN, x0 + 1.12, x1 - 1.52, G + 1.02, G + 1.08, za - 0.06, zb + 0.06); wall(x0 + 1.1, x1 - 1.5, za - 0.06, zb + 0.06, 1.3);
    IN.color(0x9aa0a4); box(IN, x0 + 0.8, x1 - 1.2, G, G + 0.92, zc + s * 0.1 - 0.05, zc + s * 0.75 + 0.05); wall(x0 + 0.7, x1 - 1.1, zc - 0.8, zc + 0.8, 1.2);
    for (let i = 0; i < 3; i++) signQuad(CARD, [x0 + 2.9 + i * 2.9, 3.35, zc + s * 2.0], [0, 0, s], 2.6, 1.3, cells[[4, 5, 4][i]]);
    IN.color(0x24262b); box(IN, x0 + 1.4, x1 - 1.6, 4.0, 4.1, zc + s * 1.98 - 0.03, zc + s * 1.98 + 0.03);
    for (const [i, x] of [x0 + 2.2, x0 + 4.4, x0 + 6.6].entries()) { M.color(0x15171a); box(M, x - 0.2, x + 0.2, G + 1.2, G + 1.48, zc + s * 2.45 - 0.02, zc + s * 2.45 + 0.02); if (i < 2) stands.push({ x: x + 0.5, z: zc + s * 1.55, yaw: s > 0 ? 0 : Math.PI, clip: i ? 'idle_happy' : 'idle_breathing', clerk: i ? u.s.id : null }); if (i === 1) tills.push({ id: u.s.id, x, z: zc + s * 2.45, clerkAt: { x: x + 0.5, z: zc + s * 1.55 } }); }
    const cols = [0xc4532f, 0x2f5d3a, 0xe2b04a]; let k = 0;
    for (const x of [x0 + 2.2, x0 + 4.9, x0 + 7.6]) for (const z of [d - 2.9, d + 2.9]) {
      if (z < Math.min(A, B) + 0.9 || z > Math.max(A, B) - 0.9 || (z > za - 1.6 && z < zb + 1.6)) continue;
      tables.push({ x, y: G, z, color: 0xf1ece0, indoor: true }); solids.push({ x, z, r: 0.42 });
      for (const q of [-1, 1]) { chairs.push({ x: x + q * 0.62, y: G, z, rot: q > 0 ? -Math.PI / 2 : Math.PI / 2, color: cols[k % 3], indoor: true }); solids.push({ x: x + q * 0.62, z, r: 0.27 }); if ((k + q) % 2 === 0) seats.push({ x: x + q * 0.62, y: G + 0.45, z, yaw: q > 0 ? -Math.PI / 2 : Math.PI / 2, clip: k % 2 ? 'sit_drinking' : 'sit_talking' }); }
      IN.color(0x2f5d3a); cyl(IN, [x, 2.75, z], [x, 2.95, z], 0.26, 14, [1, 0, 0]); L.quad([x - 0.17, 2.745, z - 0.17], [x + 0.17, 2.745, z - 0.17], [x + 0.17, 2.745, z + 0.17], [x - 0.17, 2.745, z + 0.17], [0, -1, 0]); M.color(0x24262b); box(M, x - 0.008, x + 0.008, 2.95, Y.glass, z - 0.008, z + 0.008); k++;
    }
    lanes.push({ name: 'food', half: 0.6, closed: false, pts: [[back + 6.5, d], [x0 - 1.5, d], [x0 + 3, d], [x1 - 1.6, d], [front + 3.4, d]] });
  }

  // --- the inner street: trees in white planters with benches, strings of bulbs, a coffee cart, the end frames
  const cx = (inner + back) / 2, bulbs = [], leaves = [];
  for (let z = z0 + 9; z < z1 - 6; z += 13.5) {
    const x = cx + (Math.round(z / 13.5) % 2 ? 0.5 : -0.5), blocked = list.some((u) => u.gate && z > u.z0 + 2 && z < u.z1 - 2); if (blocked) continue;
    C.color(0xeceae4); box(C, x - 0.8, x + 0.8, G, G + 0.62, z - 1.7, z + 1.7); C.color(0x4a3a2c); box(C, x - 0.68, x + 0.68, G + 0.62, G + 0.64, z - 1.58, z + 1.58); wall(x - 0.82, x + 0.82, z - 1.72, z + 1.72, 1.2);
    for (const dz of [-0.95, 0.95]) { C.color(0x5b4a3b); cyl(C, [x, G + 0.6, z + dz], [x + 0.06, G + 2.3, z + dz * 1.05], 0.075, 7, [1, 0, 0]); for (let i = 0; i < (LOW ? 3 : 6); i++) { const a = rnd() * 6.28, r = i ? 0.62 : 0; leaves.push({ x: x + Math.cos(a) * r, y: G + 2.75 + rnd() * 0.75, z: z + dz * 1.05 + Math.sin(a) * r, s: 1.35 + rnd() * 0.5 }); } }
    for (const s of [-1, 1]) { C.color(0x9a6a42); for (let i = 0; i < 4; i++) box(C, x + s * (0.9 + i * 0.115) - 0.05, x + s * (0.9 + i * 0.115) + 0.05, G + 0.4, G + 0.45, z - 1.3, z + 1.3); M.color(0x2a2c30); for (const dz of [-1.1, 1.1]) box(M, x + s * 1.07 - 0.22, x + s * 1.07 + 0.22, G, G + 0.4, z + dz - 0.03, z + dz + 0.03); }
    wall(x - 1.35, x + 1.35, z - 1.3, z + 1.3, 0.75);
    seats.push({ x: x + (rnd() < 0.5 ? -1.08 : 1.08), y: G + 0.45, z: z + (rnd() - 0.5) * 1.4, bench: true, clip: ['sit_idle_f', 'sit_looking_around', 'sit_drinking', 'sit_fidget_feet'][Math.floor(rnd() * 4)] });
    seats[seats.length - 1].yaw = seats[seats.length - 1].x > x ? Math.PI / 2 : -Math.PI / 2;
  }
  for (let z = z0 + 4; z < z1 - 2; z += 7) {
    const a = [inner - 0.15, 7.6, z], b = [back + 0.15, 7.6, z + (rnd() - 0.5) * 5], n = 14; let prev = a;
    for (let i = 1; i <= n; i++) { const t = i / n, p = [a[0] + (b[0] - a[0]) * t, 7.6 - 1.5 * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; M.color(0x1b1c1f); cyl(M, prev, p, 0.012, 3, [0, 0, 1]); if (i < n) bulbs.push([p[0], p[1] - 0.08, p[2]]); prev = p; }
  }
  {   // coffee cart "תקוע"
    const x = cx, z = 2; C.color(0x2f5d3a); box(C, x - 1.1, x + 1.1, G + 0.25, G + 1.15, z - 0.55, z + 0.55); C.color(0xf1ece0); box(C, x - 1.2, x + 1.2, G + 1.15, G + 1.2, z - 0.65, z + 0.65); C.color(0xf4efe4); box(C, x - 1.5, x + 1.5, G + 2.55, G + 2.65, z - 1.0, z + 1.0);
    for (let i = 0; i < 6; i++) { C.color(i % 2 ? 0xf4efe4 : 0xc42f26); box(C, x - 1.5 + i * 0.5, x - 1.0 + i * 0.5, G + 2.32, G + 2.56, z - 1.05, z - 1.01); box(C, x - 1.5 + i * 0.5, x - 1.0 + i * 0.5, G + 2.32, G + 2.56, z + 1.01, z + 1.05); }
    M.color(0x8d908c); for (const [a, b] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) box(M, x + a - 0.025, x + a + 0.025, G, G + 2.55, z + b - 0.025, z + b + 0.025); box(M, x - 0.5, x + 0.2, G + 1.2, G + 1.62, z - 0.25, z + 0.25); wall(x - 1.25, x + 1.25, z - 0.7, z + 0.7, 2.7);
    tills.push({ id: 'cart', x: x - 0.15, z, clerkAt: { x: x + 0.1, z: z + 0.98 } });
    stands.push({ x: x + 0.1, z: z + 0.98, yaw: Math.PI, clip: 'idle_happy', clerk: 'cart' }, { x: x - 0.4, z: z - 1.6, yaw: 0.2, clip: 'idle_phone_talk_f' });
  }
  for (const [z, s] of [[z0 - 0.3, -1], [z1 + 0.3, 1]]) {   // open ends, wide enough for a car, under the mall's name
    for (const x of [back + 0.4, inner - 0.4]) { box(W, x - 0.35, x + 0.35, 0, 7.4, z - 0.3, z + 0.3); wall(x - 0.38, x + 0.38, z - 0.33, z + 0.33); }
    C.color(0x1f2a44); box(C, back, inner, 5.7, 7.4, z - 0.26, z + 0.26); const cell = signs.cells.gate, h = 1.35; signQuad(CARD.sign ??= new Buf(), [cx, 6.55, z + s * 0.26], [0, 0, s], h * cell.aspect, h, cell.sign); signQuad(CARD.sign, [cx, 6.55, z - s * 0.26], [0, 0, -s], h * cell.aspect, h, cell.sign);
  }
  // lanes people walk: up and down both sides of the street, and in through each gate
  for (const x of [inner - 2.5, back + 2.5]) lanes.push({ name: 'street', half: 1.0, closed: false, pts: [[x, z0 - 4], [x, 0], [x, z1 + 4]] });
  for (const u of list.filter((q) => q.gate)) { const m = (u.z0 + u.z1) / 2; lanes.push({ name: 'gate', half: 2.4, closed: false, pts: [[front + 2.6, m], [inner - 1, m], [cx, m + 0.5], [back + 2.6, m + 3], [back + 2.6, m + 22 * (m < 0 ? 1 : -1)]] }); }

  // --- meshes
  const strip = (geo, keep) => { for (const k of ['aW', 'aE', 'aB']) geo.deleteAttribute(k); if (!keep) geo.deleteAttribute('color'); return geo; };
  const add = (b, mat, o = {}) => { if (!b || b.empty) return null; const geo = b.geometry(); if (mat !== paint) strip(geo, o.color); const m = new THREE.Mesh(geo, mat); m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true; g.add(m); return m; };
  for (const q of [C]) { q.w = [100, 3, 0.12]; }
  add(W, white); add(C, indoorMaterial(0.04), { color: true }); add(M, metal, { color: true, cast: false }); add(L, lampMat, { cast: false, receive: false }); add(CARD, cardMat, { cast: false });
  add(CARD.sign, signMat, { cast: false });
  const indoor = indoorMaterial(); add(IN, indoor, { color: true, cast: false });
  const fg = FL.geometry(); strip(fg); fg.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 2)); const fm = new THREE.Mesh(fg, floorMaterial()); fm.receiveShadow = true; g.add(fm);
  if (!GL.empty) { const m = add(GL, new THREE.MeshStandardMaterial({ color: 0xcfe0e0, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.2, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false }), { cast: false, receive: false }); m.renderOrder = 3; }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  if (cloth.length) {
    const im = new THREE.InstancedMesh(garment(), indoorMaterial(0.42), cloth.length); im.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(im.geometry.attributes.position.count * 3).fill(1), 3));
    cloth.forEach((t, i) => { q.setFromAxisAngle(up, (t.along ? Math.PI / 2 : 0) + (rnd() - 0.5) * 0.25); im.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, G + (t.wall ? 1.67 : 1.37), t.z), q, new THREE.Vector3(1, t.h, 1))); im.setColorAt(i, col.set(t.c).multiplyScalar(0.8 + rnd() * 0.35)); }); im.computeBoundingSphere(); g.add(im);
    const R = new Buf(); R.color(0x2a2c30); for (const { x, z, along } of rails) { const a = along ? [x, G + 1.4, z - 0.8] : [x - 0.8, G + 1.4, z], b = along ? [x, G + 1.4, z + 0.8] : [x + 0.8, G + 1.4, z]; cyl(R, a, b, 0.016, 5, along ? [1, 0, 0] : [0, 0, 1]); for (const p of [a, b]) { cyl(R, [p[0], G, p[2]], p, 0.016, 5, [1, 0, 0]); box(R, p[0] - (along ? 0.25 : 0.02), p[0] + (along ? 0.25 : 0.02), G, G + 0.03, p[2] - (along ? 0.02 : 0.25), p[2] + (along ? 0.02 : 0.25)); } }
    add(R, metal, { color: true, cast: false });
  }
  if (dummies.length) for (const [part, geo] of Object.entries(dummyParts())) {
    const im = new THREE.InstancedMesh(geo, indoorMaterial(0.36), dummies.length); im.castShadow = true;
    dummies.forEach((d, i) => { q.setFromAxisAngle(up, d.face); im.setMatrixAt(i, m4.compose(new THREE.Vector3(d.x, G, d.z), q, new THREE.Vector3(1, 1, 1))); im.setColorAt(i, col.set(d[part])); }); im.computeBoundingSphere(); g.add(im);
  }
  { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 7, 5), lampMat, bulbs.length); bulbs.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(...p))); im.computeBoundingSphere(); g.add(im); }
  for (const l of leaves) plants.push({ ...l, tree: true });
  group.add(g); registerLod(g, z0, z1, 'cars');
  return { walls, solids, lanes, seats, stands, tills, z0, z1, front, inner, back };
}
