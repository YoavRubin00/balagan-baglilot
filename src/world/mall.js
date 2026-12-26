// The mall front: two long storeys of glass shops under white wavy fins, sails on the roof and a dark tower behind.
// It replaces the base's hotel row and returns the same interface (footprints / chairs / tables).
import * as THREE from 'three';
import { HOTEL, CURB_HEIGHT, CROSS_STREETS, CROSS, DISTRICT } from './layout.js';
import { QUALITY } from '../quality.js';
import { registerLod } from './lod.js';
import { Buf, WF, lbox, cyl, signQuad, paintMaterial, chairGeometry, tableGeometry, shrubGeometry, leafTexture } from './hotels.js';
import { mulberry32 } from '../textures/noise.js';
import { SHOPS } from '../data/shops.js';
import { loadSignFonts, drawSigns, drawBoards } from './logos.js';
import { buildPlaza } from './plaza.js';

const G = CURB_HEIGHT, FX = HOTEL.frontX, BAY = 6;
const Y = { glass: 4.3, sign0: 4.4, sign1: 6.08, canopy0: 6.2, canopy1: 6.52, top: 12.6, roof: 13.1 };
const GX = FX - 0.45;               // the shop glass stands back a little
const CANOPY = 2.7;                 // roof over the pavement
const LOW = QUALITY.tier === 'low';
// The middle block is a real place: a front row 12 m deep with two gates and two walk-in shops, an inner street, a back row.
export const MALL = { z0: -70, z1: 70, front: FX, inner: FX - 12, back: FX - 27, depth: 12, pad: 1, G, GX, BAY, Y };
export const GATE = { id: 'gate', name: 'מתחם הבלגן', icon: 'cart', kind: 'gate', ground: '#1f2a44', ink: '#ffd95e', w: 2 };
const WALK_IN = new Set(['casserole', 'dunam']);
const box = (b, ...a) => lbox(b, WF, ...a);
// what the window shows: 0 clothes, 1 shoes, 2 food / cafe, 3 screens, 4 shelves, 5 covered (free unit)
const STYLE = { fashion: 0, shoes: 1, food: 2, cafe: 2, tech: 3, paper: 4, toys: 4, sport: 4, mangal: 4, vacant: 5 };

// Every bay of the front, in order. The street gaps stay open.
function plan() {
  const units = [], rnd = mulberry32(4519), blocks = [];
  const edges = CROSS_STREETS.map((c) => c.z).sort((a, b) => a - b);
  for (let i = 0; i < edges.length - 1; i++) blocks.push([edges[i] + CROSS.gap, edges[i + 1] - CROSS.gap]);
  blocks.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
  const mid = ['supercoal', 'pitajct', 'avocado', 'gate', 'balance', 'nobattery', 'dunam', 'gate', 'casserole', 'adivehadas'].map((id) => (id === 'gate' ? GATE : SHOPS.find((s) => s.id === id)));
  const queue = [...mid, ...SHOPS.filter((s) => !mid.includes(s))]; let again = 0;
  for (const [a, b] of blocks) {
    const near = Math.abs((a + b) / 2) < DISTRICT.zMax + 5, n = Math.floor((b - a) / BAY), pad = (b - a - n * BAY) / 2;
    // the shops nearest the start stand in the middle block
    let z = a + pad, left = n;
    while (left > 0) {
      let s = near ? queue.shift() : null;
      if (near && !s) { const k = again++; s = k % 3 === 1 ? { id: 'free' + k, name: '', kind: 'vacant', ground: '#f4f2ee', ink: '#333', w: 2 } : SHOPS[(k * 7 + 3) % SHOPS.length]; }
      let w = Math.min(s ? s.w : 3, left); if (left - w === 1) w = Math.min(left, w + 1);
      units.push({ s, z0: z, z1: z + w * BAY, w, near, seed: rnd(), block: [a, b], gate: s === GATE, open: a < 0 && b > 0 && WALK_IN.has(s?.id) });
      z += w * BAY; left -= w;
    }
  }
  return { units, blocks };
}

// The back row of the inner street.
function backRow() {
  const rnd = mulberry32(977), out = []; let z = MALL.z0 + MALL.pad;
  for (const id of ['samson', 'streetcat', 'pigeon', 'melting', 'zahara', 'pile', 'kafkafox', 'live', 'rutisecret']) {
    const s = SHOPS.find((q) => q.id === id), w = Math.min(s.w, Math.round((MALL.z1 - MALL.pad - z) / BAY)); if (w <= 0) break;
    out.push({ s, z0: z, z1: z + w * BAY, w, near: true, seed: rnd(), block: [MALL.z0, MALL.z1] }); z += w * BAY;
  }
  const left = Math.round((MALL.z1 - MALL.pad - z) / BAY); if (left > 0) { out[out.length - 1].z1 += left * BAY; out[out.length - 1].w += left; }
  return out;
}
// where the open doorway of a walk-in shop stands (the same spot on both sides, so you can run straight through)
export const doorAt = (u, side = 1) => { const mid = (u.z0 + u.z1) / 2, k = Math.min((u.z1 - u.z0) / 4, 3); return mid + k * side; };

// Clean white render: the base's warm / cool sunset balance, no stains.
function whiteMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 0.72 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      #ifdef USE_FOG
      {
        vec3 wn = inverseTransformDirection(normal, viewMatrix); float vert = 1.0 - abs(wn.y);
        float sf = dot(normalize(wn.xz + 1e-5), normalize(OD_SUN.xz));
        float lit = smoothstep(0.2, 0.85, sf) * vert;
        reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.0, 0.85, 0.67), lit);
        vec3 irr = reflectedLight.indirectDiffuse; float L = dot(irr, vec3(0.3, 0.59, 0.11));
        reflectedLight.indirectDiffuse = mix(mix(irr, L * vec3(0.92, 0.98, 1.08), 0.5), L * vec3(1.05, 0.96, 0.86) * 0.7, lit);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.10, 0.08, 0.06) * max(-wn.y, 0.0);
      }
      #endif`);
  };
  m.customProgramCacheKey = () => 'mall-white-v1';
  return m;
}

// what a shop window shows: palette, figures, shelves (used by the glass and by the real walls inside)
export const SHOP_GLSL = `
        float mh(float x) { return fract(sin(x * 91.73) * 43758.5453); }
        float mh2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float mbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        vec3 mpal(float h) { return h < 0.16 ? vec3(0.82, 0.78, 0.70) : h < 0.3 ? vec3(0.09, 0.09, 0.10) : h < 0.44 ? vec3(0.62, 0.22, 0.18) : h < 0.58 ? vec3(0.17, 0.27, 0.42) : h < 0.7 ? vec3(0.78, 0.52, 0.20) : h < 0.84 ? vec3(0.32, 0.42, 0.28) : vec3(0.80, 0.62, 0.62); }
        // a dressed window figure, 1.8 m tall, standing at the origin
        vec4 mfig(vec2 p, float s) {
          float px = fwidth(p.y) + 1e-4; float a = 0.0; vec3 c = vec3(0.0); vec3 skin = vec3(0.70, 0.62, 0.54);
          float dress = step(0.5, mh(s + 3.1));
          float legs = min(mbox(p - vec2(-0.09, 0.45), vec2(0.055, 0.45), 0.04), mbox(p - vec2(0.10, 0.45), vec2(0.055, 0.45), 0.04));
          vec3 lc = dress > 0.5 ? skin : mpal(mh(s + 9.0)) * 0.7;
          float k = 1.0 - smoothstep(-px, px, legs); c = mix(c, lc, k); a = max(a, k);
          float head = length((p - vec2(0.0, 1.69)) * vec2(1.25, 1.0)) - 0.105; head = min(head, mbox(p - vec2(0.0, 1.55), vec2(0.035, 0.07), 0.02));
          k = 1.0 - smoothstep(-px, px, head); c = mix(c, skin, k); a = max(a, k);
          float arm = min(mbox(p - vec2(-0.235 - 0.05 * (1.45 - p.y), 1.12), vec2(0.04, 0.34), 0.035), mbox(p - vec2(0.235 + 0.05 * (1.45 - p.y), 1.12), vec2(0.04, 0.34), 0.035));
          k = 1.0 - smoothstep(-px, px, arm); c = mix(c, mix(mpal(mh(s + 1.0)), skin, dress), k); a = max(a, k);
          float wv = mix(0.17, 0.17 + 0.17 * smoothstep(1.05, 0.5, p.y), dress);
          float body = mbox(p - vec2(0.0, mix(1.17, 0.98, dress)), vec2(wv + 0.03 * smoothstep(1.2, 1.45, p.y), mix(0.33, 0.52, dress)), 0.06);
          k = 1.0 - smoothstep(-px, px, body); vec3 bc = mpal(mh(s + 1.0)) * (0.86 + 0.14 * sin(p.x * 60.0 + s)); c = mix(c, bc, k); a = max(a, k);
          return vec4(c * (0.75 + 0.25 * smoothstep(-0.25, 0.25, p.x)), a);
        }
        vec3 mshelf(vec2 q, float st, float sd) {     // q: along, up (m)
          float px = fwidth(q.y) + fwidth(q.x);
          if (st < 0.5) {                              // rails of clothes, two high
            float r = floor(q.y / 1.75), v = fract(q.y / 1.75) * 1.75, i = floor(q.x / 0.085), h = mh2(vec2(floor(i / 5.0) + sd * 40.0, r));
            float len = 0.35 + 0.35 * mh2(vec2(floor(i / 9.0) + sd * 11.0, r + 3.0));
            float cloth = step(1.5 - len * 2.0, v) * step(v, 1.5) * step(q.y, 3.5);
            return mix(vec3(0.80, 0.77, 0.72), mpal(h) * (0.72 + 0.4 * mh2(vec2(i, r))) , cloth * (1.0 - smoothstep(0.1, 0.5, px)) + cloth * 0.7 * smoothstep(0.1, 0.5, px));
          }
          float sh = st < 1.5 ? 0.42 : 0.52, r = floor(q.y / sh), v = fract(q.y / sh), w = st < 1.5 ? 0.33 : 0.26, i = floor(q.x / w + mh(r + sd) * 3.0), u = fract(q.x / w + mh(r + sd) * 3.0);
          float h = mh2(vec2(i, r + sd * 31.0)); vec3 wall = st < 1.5 ? vec3(0.86, 0.84, 0.80) : vec3(0.72, 0.60, 0.46);
          vec3 it = st < 1.5 ? mpal(h) : mix(mpal(h), vTint, 0.25) * 1.15;
          float hh = st < 1.5 ? 0.34 + 0.12 * step(u, 0.4) : 0.45 + 0.4 * mh2(vec2(i, r + 5.0));
          float on = step(0.1, u) * step(u, 0.9) * step(0.08, v) * step(v, hh) * step(0.5, r) * step(q.y, 3.3) * step(0.08, h);
          vec3 c = mix(wall * (0.55 + 0.45 * v), it, on); c = mix(c, vec3(0.95, 0.90, 0.80), step(v, 0.07) * step(q.y, 3.4));
          return mix(c, (wall + it) * 0.45, smoothstep(0.3, 1.0, px));
        }`;

// Shop glass: every pixel looks into a real room behind the pane (a ray against the room's six walls),
// so walking past moves the shelves, the clothes and the lamps the way a real window does.
function shopGlass() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a0c0f, roughness: 0.08, envMapIntensity: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aShop;\nattribute vec3 aTint;\nattribute vec3 aSide;\nflat varying vec4 vShop;\nflat varying vec3 vTint;\nflat varying vec3 vSide;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShop = aShop;\nvTint = aTint;\nvSide = aSide;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        flat varying vec4 vShop;   // style, seed, z0, z1
        flat varying vec3 vTint;
        flat varying vec3 vSide;   // x of the glass, +1 looks to the sea / -1 away, 1 = the low sun reaches it
${SHOP_GLSL}`)
      .replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
        {
          vec3 I = normalize(vFogOffset), wp = cameraPosition + vFogOffset, nW = vec3(1.0, 0.0, 0.0);
          float st = vShop.x, sd = vShop.y, z0 = vShop.z, z1 = vShop.w, gx = vSide.x;
          if (vSide.y < 0.0) { I.x = -I.x; wp.x = 2.0 * gx - wp.x; }
          float D = 7.0 + 3.0 * mh(sd * 3.3), yb = ${G.toFixed(2)}, yt = 4.05;
          vec3 rd = I; rd.x = min(rd.x, -1e-3); rd.y = abs(rd.y) < 1e-4 ? (rd.y < 0.0 ? -1e-4 : 1e-4) : rd.y; rd.z = abs(rd.z) < 1e-4 ? (rd.z < 0.0 ? -1e-4 : 1e-4) : rd.z;
          float tx = (-D) / rd.x, ty = ((rd.y > 0.0 ? yt : yb) - wp.y) / rd.y, tz = ((rd.z > 0.0 ? z1 : z0) - wp.z) / rd.z;
          float t = min(tx, min(ty, tz)); vec3 p = wp + rd * t; float dep = gx - p.x;
          vec3 alb; float glow = 0.0;
          vec3 warm = st > 2.5 && st < 3.5 ? vec3(0.95, 1.0, 1.06) : vec3(1.0, 0.86, 0.68);
          if (t == ty && rd.y > 0.0) {                 // ceiling: rows of spots, or light lines
            vec2 g = vec2(dep, p.z - z0); float spot = 1.0 - smoothstep(0.05, 0.12, length(fract(g / vec2(1.6, 1.3)) - 0.5) * 1.4);
            float ln = step(abs(fract(g.y / 2.4) - 0.5), 0.03); glow = (st > 2.5 && st < 3.5 ? ln : spot) * 2.6; alb = vec3(0.70, 0.69, 0.67);
          } else if (t == ty) {                        // floor
            vec2 g = vec2(dep, p.z); float pl = st > 1.5 && st < 2.5 ? mh2(floor(vec2(g.x / 1.1 + floor(g.y / 0.16) * 0.37, g.y / 0.16))) : 0.5;
            alb = mix(vec3(0.62, 0.60, 0.57), vec3(0.46, 0.33, 0.22) * (0.75 + 0.5 * pl), step(1.5, st) * step(st, 2.5));
            alb *= 0.94 + 0.06 * step(0.02, min(fract(g.x / 0.8), fract(g.y / 0.8)));
          } else if (t == tx) {                        // back wall
            vec2 q = vec2(p.z - z0, p.y - yb);
            if (st > 1.5 && st < 2.5) {                // counter with lit menu boards
              float bz = fract(q.x / 1.7), by = q.y; float bd = step(0.06, bz) * step(bz, 0.94) * step(2.25, by) * step(by, 3.2);
              float tx2 = step(0.45, mh2(floor(vec2(q.x * 7.0, by * 11.0)))) * step(0.12, bz) * step(bz, 0.6);
              alb = mix(vTint * 0.55 + 0.12, mix(vec3(0.05), vec3(0.95, 0.9, 0.8), tx2), bd); glow = bd * tx2 * 0.5;
              alb = mix(alb, vec3(0.52, 0.36, 0.24), step(by, 1.1)); alb = mix(alb, vec3(0.9), step(abs(by - 1.12), 0.04));
              alb = mix(alb, mshelf(vec2(q.x, by), 4.0, sd), step(1.25, by) * step(by, 2.15) * 0.9);
            } else if (st > 2.5 && st < 3.5) { float sc = step(0.08, fract(q.x / 2.2)) * step(1.2, q.y) * step(q.y, 2.5); vec3 im = 0.5 + 0.5 * cos(6.28 * (q.x * 0.18 + q.y * 0.3 + vec3(0.0, 0.33, 0.67) + sd)); alb = mix(vec3(0.86), im, sc); glow = sc * 0.7; }
            else alb = mshelf(q, st, sd);
          } else {                                     // side walls
            vec2 q = vec2(dep, p.y - yb); alb = st > 1.5 && st < 2.5 ? mix(vTint * 0.6 + 0.15, vec3(0.6, 0.45, 0.32), step(q.y, 1.2)) : mshelf(q, st > 2.5 && st < 3.5 ? 1.0 : st, sd + 0.3);
          }
          vec3 inside = alb * warm * (0.62 - 0.028 * dep) * (0.7 + 0.3 * smoothstep(0.0, 3.0, p.y)) + warm * glow;
          // the low sun reaches deep into the shop through the glass
          float s1 = dep / max(OD_SUN.x, 0.05), sy = p.y + s1 * OD_SUN.y, sz = p.z + s1 * OD_SUN.z;
          float sunIn = step(sy, ${Y.glass.toFixed(2)} - 0.1) * step(z0, sz) * step(sz, z1) * step(0.06, abs(fract((sz - z0) / 2.0) - 0.5) * 2.0 - 0.0) * step(0.03, fract((sz - z0) / 2.0));
          vec3 nIn = t == tx ? vec3(1.0, 0.0, 0.0) : t == ty ? vec3(0.0, rd.y > 0.0 ? -1.0 : 1.0, 0.0) : vec3(0.0, 0.0, rd.z > 0.0 ? -1.0 : 1.0);
          inside += alb * directLight.color * 0.2 * max(dot(nIn, OD_SUN), 0.0) * sunIn * vSide.z;
          // tables, rails and people further in, then the window display itself
          for (int k = 0; k < 2; k++) {
            float pd = k == 0 ? 3.1 : 0.85, tp = -pd / rd.x; if (tp > t) continue;
            vec3 q = wp + rd * tp; if (q.z < z0 + 0.15 || q.z > z1 - 0.15) continue;
            float yy = q.y - yb; vec4 o = vec4(0.0); float along = q.z - z0;
            float light = k == 0 ? 0.5 : 0.62;
            if (st < 0.5) {
              float cw = k == 0 ? 2.1 : 1.25, id = floor(along / cw), u = (fract(along / cw) - 0.5) * cw, h = mh2(vec2(id + sd * 57.0, float(k)));
              if (k == 0) { float bar = step(abs(yy - 1.42), 0.02) * step(abs(u), 0.72); float i = floor(u / 0.07), cl = step(abs(u), 0.66) * step(0.75 + 0.25 * mh(i + h * 30.0), yy) * step(yy, 1.38); vec3 cc = mpal(mh(floor(i / 4.0) + h * 91.0)) * (0.7 + 0.5 * mh(i + 0.3)); o = vec4(mix(vec3(0.2), cc, cl), max(bar, cl)); float leg = step(abs(abs(u) - 0.7), 0.02) * step(yy, 1.42); o = mix(o, vec4(vec3(0.2), 1.0), leg); }
              else if (h < 0.82) { o = mfig(vec2(u + (h - 0.4) * 0.3, yy - 0.12), h * 17.0); float ped = step(abs(u + (h - 0.4) * 0.3), 0.4) * step(yy, 0.12); o = mix(o, vec4(0.85, 0.83, 0.80, 1.0), ped); }
            } else if (st < 1.5) {
              float cw = k == 0 ? 1.8 : 0.9, id = floor(along / cw), u = (fract(along / cw) - 0.5) * cw, h = mh2(vec2(id + sd * 57.0, float(k))); float top = 0.35 + 0.55 * h;
              float ped = step(abs(u), 0.3) * step(yy, top); o = vec4(mix(vec3(0.9, 0.88, 0.85), vTint, step(0.6, h)), ped);
              vec2 b = vec2(u * (h > 0.5 ? 1.0 : -1.0), yy - top); float shoe = max(mbox(b - vec2(0.0, 0.05), vec2(0.17, 0.05), 0.045), -1.0); shoe = min(shoe, mbox(b - vec2(-0.08, 0.12), vec2(0.07, 0.07), 0.04)); float on = 1.0 - smoothstep(-0.004, 0.004, shoe); vec3 sc = mpal(mh(id + sd * 9.0)); sc = mix(sc, vec3(0.95), step(b.y, 0.035)); o = mix(o, vec4(sc, 1.0), on);
            } else if (st < 2.5) {
              float cw = k == 0 ? 2.4 : 1.9, id = floor(along / cw), u = (fract(along / cw) - 0.5) * cw, h = mh2(vec2(id + sd * 57.0, float(k)));
              float lamp = 1.0 - smoothstep(-0.01, 0.01, length((vec2(u, yy - 2.75)) * vec2(1.0, 1.35)) - 0.2); float cord = step(abs(u), 0.008) * step(2.8, yy);
              float tab = step(abs(u), 0.42) * step(abs(yy - 0.74), 0.025) + step(abs(u), 0.025) * step(yy, 0.74); float ch = step(abs(abs(u) - 0.66), 0.2) * step(abs(yy - 0.45), 0.025) + step(abs(abs(u) - 0.85), 0.02) * step(yy, 0.9) + step(abs(abs(u) - 0.48), 0.015) * step(yy, 0.45);
              o = vec4(vec3(0.33, 0.22, 0.14), clamp(tab + ch + cord, 0.0, 1.0)); o = mix(o, vec4(vec3(1.0, 0.78, 0.45) * 3.2, 1.0), lamp * (k == 0 ? 1.0 : 0.0));
            } else if (st < 3.5) {
              float cw = 2.2, id = floor(along / cw), u = (fract(along / cw) - 0.5) * cw; float tab = step(abs(u), 0.95) * step(abs(yy - 0.88), 0.04) + step(abs(abs(u) - 0.85), 0.04) * step(yy, 0.88); float ph = step(abs(fract(u / 0.32) - 0.5), 0.13) * step(abs(u), 0.8) * step(0.94, yy) * step(yy, 1.14); o = vec4(mix(vec3(0.92, 0.88, 0.82), vec3(0.25, 0.6, 1.0) * 1.8, ph), clamp(tab + ph, 0.0, 1.0));
            } else if (st < 4.5) {
              float cw = k == 0 ? 2.6 : 1.5, id = floor(along / cw), u = (fract(along / cw) - 0.5) * cw, h = mh2(vec2(id + sd * 57.0, float(k))); float hg = 0.7 + 0.8 * h; vec2 g = floor(vec2(u / 0.24 + 50.0, yy / 0.26)); float pile = step(abs(u), 0.62 - 0.3 * floor(yy / 0.26) * 0.26 / hg) * step(yy, hg); vec3 pc = mix(mpal(mh2(g + id)), vTint, 0.35); pc *= 0.75 + 0.25 * step(0.06, fract(u / 0.24)) * step(0.06, fract(yy / 0.26)); o = vec4(pc, pile);
            }
            vec3 lt = warm * light + directLight.color * 0.17 * vSide.z * (k == 1 ? 1.0 : step(yy + pd * OD_SUN.y / OD_SUN.x, 4.0));
            inside = mix(inside, o.rgb * lt, o.a);
          }
          if (st > 4.5) {                              // a free unit: white film with one line of holes for peeking
            float peek = 1.0 - smoothstep(0.1, 0.13, length(vec2(fract((wp.z - z0) / 3.0) - 0.5, (wp.y - 1.55) / 3.0) * 3.0));
            vec3 film = mix(vec3(0.93, 0.91, 0.87), vTint, step(wp.y, 0.75)); film *= 0.96 + 0.04 * sin(wp.z * 2.1 + wp.y);
            inside = mix(film * (directLight.color * 0.26 * OD_SUN.x * vSide.z + vec3(0.12, 0.125, 0.14) * (2.0 - vSide.z)), inside * 0.3, peek);
          }
          // the street in the glass: sky, a dark line of parked cars, the pane's own small tilt
          float pane = floor((wp.z - z0) / 2.0) + sd * 50.0;
          vec3 nT = normalize(nW + vec3(0.0, (mh(pane) - 0.5) * 0.02, (mh(pane + 7.0) - 0.5) * 0.03)); vec3 R = reflect(I, nT);
          float cosT = clamp(dot(-I, nT), 0.0, 1.0), F = 0.05 + 0.95 * pow(1.0 - cosT, 5.0); F = min(1.0, F * 1.25);
          vec3 Rs = normalize(vec3(R.x, max(R.y, 0.0), R.z)); vec3 sky = odSkyBase(Rs, 0.0) + min(odSunGlow(dot(Rs, OD_SUN), 0.0, 0.5), vec3(0.9, 0.62, 0.38)) * (0.45 + 0.55 * mh(pane + 3.0));
          float hor = (1.25 - wp.y) / 9.0 + 0.03 * mh(floor(atan(R.z, R.x) * 9.0)); vec3 refl = mix(vec3(0.09, 0.08, 0.075), sky, smoothstep(hor - 0.01, hor + 0.02, R.y));
          if (vSide.z < 0.5) { float bh = (12.6 - wp.y) / 12.0; vec3 opp = mix(vec3(0.22, 0.19, 0.155), vec3(0.13, 0.125, 0.12), step(0.32, R.y)); refl = mix(opp, sky, smoothstep(bh - 0.01, bh + 0.02, R.y / max(R.x, 0.05))); }
          outgoingLight = inside * vec3(0.93, 0.97, 0.95) * (1.0 - F) + refl * F;
        }
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'mall-shop-glass-v4';
  return m;
}

// Dark curtain-wall glass (upper floor and the tower): mirrors the evening sky pane by pane.
function darkGlass() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 0.12, envMapIntensity: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWn;\nfloat dgh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
      .replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
        {
          vec3 I = normalize(vFogOffset), wp = cameraPosition + vFogOffset, n = normalize(vWn);
          float along = abs(n.x) > abs(n.z) ? wp.z : wp.x; vec2 g = vec2(along / 1.5, wp.y / 3.9), id = floor(g), f = fract(g);
          vec3 Tn = normalize(cross(vec3(0.0, 1.0, 0.0), n)); float a = dgh(id), b = dgh(id + 9.1);
          vec3 nT = normalize(n + Tn * (a - 0.5) * 0.035 + vec3(0.0, (b - 0.5) * 0.03, 0.0)); vec3 R = reflect(I, nT);
          vec3 Rs = normalize(vec3(R.x, max(R.y, 0.0), R.z)); vec3 sky = odSkyBase(Rs, 0.0) + min(odSunGlow(dot(Rs, OD_SUN), 0.0, 0.5), vec3(2.2, 1.5, 0.85)); sky = mix(sky, vec3(0.10, 0.09, 0.085), smoothstep(0.01, -0.03, R.y));
          float cosT = clamp(dot(-I, nT), 0.0, 1.0), F = 0.22 + 0.78 * pow(1.0 - cosT, 5.0);
          float fw = max(fwidth(g.x), fwidth(g.y)); float mull = max(step(f.x, 0.035), step(f.y, 0.03)) * (1.0 - smoothstep(0.25, 0.7, fw)) + 0.05 * smoothstep(0.25, 0.7, fw);
          float lamp = step(0.9, dgh(id + 3.3)) * smoothstep(0.35, 0.9, f.y) * (0.4 + 0.6 * smoothstep(0.0, 0.2, f.x) * smoothstep(1.0, 0.8, f.x));
          vec3 inner = vec3(0.022, 0.028, 0.036) + lamp * vec3(0.22, 0.15, 0.08) * (0.5 + 0.5 * a);
          outgoingLight = mix(inner * (1.0 - F) + sky * vec3(0.80, 0.90, 1.0) * F, vec3(0.05, 0.05, 0.055), mull);
        }
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'mall-dark-glass-v2';
  return m;
}

const wave = (z, y) => 0.72 + 0.46 * Math.sin(z * 0.2 + Math.sin(y * 0.5 + z * 0.045) * 1.25) + 0.17 * Math.sin(z * 0.47 - y * 0.62);

export async function buildMall(scene, pause = null) {
  await loadSignFonts();
  const group = new THREE.Group(); group.name = 'hotels';
  const { units, blocks } = plan(), rnd = mulberry32(77);
  const white = whiteMaterial(), paint = paintMaterial(), glassMat = shopGlass(), dark = darkGlass();
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35 });
  const signs = drawSigns([...SHOPS, GATE], QUALITY.signAtlas), boards = drawBoards(QUALITY.signAtlas * 0.5);
  const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const signTex = tex(signs.canvas), boardTex = tex(boards.canvas);
  // (blended, not cut out: thin letters stay whole from far away. The atlas is premultiplied so the edges don't darken)
  signTex.premultiplyAlpha = true;
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, transparent: true, depthWrite: false, roughness: 0.45, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.4, side: THREE.DoubleSide });
  signMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (diffuseColor.a < 0.01) discard;\ndiffuseColor.rgb /= diffuseColor.a;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance /= diffuseColor.a;'); };
  signMat.customProgramCacheKey = () => 'mall-sign-v2';
  const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.55, emissive: 0xffffff, emissiveMap: boardTex, emissiveIntensity: 0.12 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffd9a0, emissiveIntensity: 2.2 });
  const chairs = [], tables = [], umbrellas = [], plants = [];
  const quad = new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2), c = new THREE.Color();
  let tY = performance.now(), boardI = 0;

  // One row of shops. o: D depth, M a matrix that turns the finished row (null = facing the road), side / gx / sun for the glass.
  const row = (list, { D = FX - HOTEL.backX, M = null, side = 1, gx = GX, sun = 1, street = true } = {}) => {
    const BX = FX - D, turn = (x, y, z) => { const v = new THREE.Vector3(x, y, z); return M ? v.applyMatrix4(M) : v; }, spin = side < 0 ? Math.PI : 0;
    const near = list[0].near, base = new THREE.Group(), detail = new THREE.Group(), z0 = list[0].z0, z1 = list[list.length - 1].z1;
    const W = new Buf(), C = new Buf(), F = new Buf(), S = new Buf(), BD = new Buf(), DG = new Buf(), L = new Buf(), FN = new Buf();
    for (const q of [C, F]) { q.w = [100, 3, 0.12]; q.e = [0, 0, 0]; q.b = [1, 1, 1, 0]; }
    // the shell: end walls, roof, the band above the shops, the parapet
    if (side > 0) { box(W, BX, FX, Y.canopy1, Y.roof, z0 - 0.5, z0); box(W, BX, FX, Y.canopy1, Y.roof, z1, z1 + 0.5);
    box(W, BX, FX + 0.12, 0, Y.canopy1, z0 - 0.5, z0); box(W, BX, FX + 0.12, 0, Y.canopy1, z1, z1 + 0.5); }
    if (side > 0) box(W, BX, FX - 0.35, Y.top - 0.1, Y.top, z0, z1, { '-x': true }); box(W, FX - 0.6, FX + 0.05, Y.top - 0.35, Y.roof, z0, z1);
    box(W, FX - 0.45, FX + 0.05, Y.canopy1, Y.canopy1 + 0.75, z0, z1);
    // the long white roof over the pavement, with a thin shadow line
    box(W, FX - 0.3, FX + CANOPY, Y.canopy0 + 0.06, Y.canopy1, z0 - 0.5, z1 + 0.5); box(W, FX - 0.3, FX + CANOPY - 0.12, Y.canopy0 - 0.06, Y.canopy0 + 0.06, z0 - 0.4, z1 + 0.4);
    // upper floor glass, one strip behind the fins
    DG.quad([FX - 0.32, Y.canopy1 + 0.7, z0], [FX - 0.32, Y.canopy1 + 0.7, z1], [FX - 0.32, Y.top - 0.3, z1], [FX - 0.32, Y.top - 0.3, z0], [1, 0, 0]);
    // every few units a plain white panel with a big poster interrupts the fins
    const plain = []; if (near) list.forEach((u, i) => { if (i % 4 === 2 && u.w >= 2) plain.push([u.z0 + 0.2, u.z0 + Math.min(u.w, 3) * BAY - 0.2]); });
    for (const [p0, p1] of plain) {
      box(W, FX - 0.3, FX + 0.5, Y.canopy1, Y.roof + 0.5, p0, p1); const w = Math.min(p1 - p0 - 1.2, 11), h = w / 2, cz = (p0 + p1) / 2, cy = (Y.canopy1 + Y.roof + 0.7) / 2;
      const uv = boards.cells[boardI++ % boards.cells.length]; signQuad(BD, [FX + 0.52, cy, cz], [1, 0, 0], w, h, uv); C.color(0x2a2a2c); for (const [ya, yb, za, zb] of [[cy + h / 2, cy + h / 2 + 0.08, cz - w / 2 - 0.08, cz + w / 2 + 0.08], [cy - h / 2 - 0.08, cy - h / 2, cz - w / 2 - 0.08, cz + w / 2 + 0.08], [cy - h / 2, cy + h / 2, cz - w / 2 - 0.08, cz - w / 2], [cy - h / 2, cy + h / 2, cz + w / 2, cz + w / 2 + 0.08]]) box(C, FX + 0.5, FX + 0.62, ya, yb, za, zb);
    }
    // the wavy fins
    const step = near ? (LOW ? 0.7 : 0.42) : 2.2, segs = near ? (LOW ? 5 : 9) : 1, th = near ? 0.045 : 0.12, y0 = Y.canopy1 + 0.02;
    for (let z = z0 + 0.3; z < z1; z += step) {
      if (plain.some(([p0, p1]) => z > p0 - 0.1 && z < p1 + 0.1)) continue;
      const top = Y.roof + 0.45 + 0.8 * Math.sin(z * 0.11 + 0.7), xb = FX - 0.05; let py = y0, px = FX + wave(z, y0);
      for (let i = 1; i <= segs; i++) { const y = y0 + (top - y0) * i / segs, x = FX + wave(z, y); FN.quad([px, py, z - th], [px, py, z + th], [x, y, z + th], [x, y, z - th], [1, 0, 0]); for (const s of [-1, 1]) FN.quad([xb, py, z + s * th], [px, py, z + s * th], [x, y, z + s * th], [xb, y, z + s * th], [0, 0, s]); py = y; px = x; }
      FN.quad([xb, py, z - th], [px, py, z - th], [px, py, z + th], [xb, py, z + th], [0, 1, 0]);
    }
    // shop by shop
    const panes = [], mine = [];
    for (const u of list) {
      const s = u.s, A = u.z0 + 0.18, Bz = u.z1 - 0.18, mid = (A + Bz) / 2, len = Bz - A;
      if (u.gate) {   // an open passage through the row: only the pillars, the big sign and the two hanging ones
        box(W, FX - 0.6, FX + 0.1, 0, Y.canopy0, u.z0 - 0.18, A); C.color(s.ground); box(C, FX - 0.6, FX + 0.3, Y.glass + 0.35, Y.sign1 + 0.02, A, Bz);
        const cell = signs.cells[s.id], h = 1.25; signQuad(S, [FX + 0.29, (Y.glass + 0.35 + Y.sign1) / 2, mid], [1, 0, 0], h * cell.aspect, h, cell.sign);
        for (let z = A + 0.6; z < Bz; z += 1.2) L.quad([FX + 0.302, Y.glass + 0.42, z - 0.05], [FX + 0.302, Y.glass + 0.42, z + 0.05], [FX + 0.302, Y.glass + 0.52, z + 0.05], [FX + 0.302, Y.glass + 0.52, z - 0.05], [1, 0, 0]);
        continue;
      }
      box(W, FX - 0.6, FX + 0.1, 0, Y.canopy0, u.z0 - 0.18, A); if (u === list[list.length - 1]) box(W, FX - 0.6, FX + 0.1, 0, Y.canopy0, Bz, u.z1 + 0.18);
      box(W, FX - 0.6, FX - 0.1, Y.sign1, Y.canopy0, A, Bz);
      C.color(s ? s.ground : '#d8d5ce'); box(C, FX - 0.6, FX + 0.06, Y.glass, Y.sign1, A, Bz);
      F.color(0x202226); if (!u.open) box(F, GX - 0.05, GX + 0.09, G, G + 0.14, A, Bz); box(F, GX - 0.05, GX + 0.07, Y.glass - 0.08, Y.glass, A, Bz);
      const doorZ = mid + (u.seed < 0.5 ? -1 : 1) * Math.min(len / 4, 3);
      for (let z = A; z <= Bz + 0.01; z += (Bz - A) / Math.round((Bz - A) / 2)) if (!u.open || Math.abs(z - doorAt(u, side)) > 1.9) box(F, GX - 0.05, GX + 0.07, G, Y.glass, z - 0.035, z + 0.035);
      if (u.open) { const d = doorAt(u, side); F.color(0x202226); for (const k of [-1, 1]) box(F, GX - 0.08, GX + 0.12, G, 3.1, d + k * 1.75 - 0.06, d + k * 1.75 + 0.06); box(F, GX - 0.08, GX + 0.12, 3.0, 3.12, d - 1.8, d + 1.8); }
      if (s && s.kind !== 'vacant' && !u.open) { F.color(0x3a3c40); for (const k of [-1, 1]) { box(F, GX + 0.0, GX + 0.1, G, 2.75, doorZ + k * 1.0 - 0.05, doorZ + k * 1.0 + 0.05); box(F, GX + 0.08, GX + 0.14, 0.95, 1.35, doorZ + k * 0.09 - 0.02, doorZ + k * 0.09 + 0.02); } box(F, GX, GX + 0.1, 2.68, 2.78, doorZ - 1, doorZ + 1); }
      if (!u.open) panes.push({ u, A, Bz });
      if (near && s && signs.cells[s.id]) {
        const cell = signs.cells[s.id], h = Math.min(1.3, (len - 0.5) / cell.aspect); signQuad(S, [FX + 0.05, (Y.sign0 + Y.sign1) / 2 - 0.02, mid], [1, 0, 0], h * cell.aspect, h, cell.sign);
        // the small sign that hangs across the pavement
        const bz = u.z0 + 0.9; C.color(s.ground); box(C, FX + 1.05, FX + 2.05, 4.55, 5.5, bz - 0.05, bz + 0.05); F.color(0x202226); box(F, FX + 1.2, FX + 1.23, 5.5, Y.canopy0, bz - 0.015, bz + 0.015); box(F, FX + 1.87, FX + 1.9, 5.5, Y.canopy0, bz - 0.015, bz + 0.015);
        for (const n of [-1, 1]) signQuad(S, [FX + 1.55, 5.025, bz + n * 0.002], [0, 0, n], 0.82, 0.82, cell.icon);
        for (let z = A + 1; z < Bz; z += 2) L.quad([FX + 1.3, Y.canopy0 - 0.065, z - 0.09], [FX + 1.48, Y.canopy0 - 0.065, z - 0.09], [FX + 1.48, Y.canopy0 - 0.065, z + 0.09], [FX + 1.3, Y.canopy0 - 0.065, z + 0.09], [0, -1, 0]);
      }
      if (near && s && (s.kind === 'cafe' || s.kind === 'food')) for (let z = A + 1.6; z < Bz - 1.2; z += 2.7) { if (Math.abs(z - doorZ) < 1.5) continue; if (u.open && Math.abs(z - doorAt(u, side)) < 2.6) continue; const x = FX + 1.25, tp = turn(x, G, z); tables.push({ x: tp.x, y: G, z: tp.z, color: 0xe9e6df }); for (const k of [-1, 1]) { const p = turn(x + 0.05 * k, G, z + k * 0.62); chairs.push({ x: p.x, y: G, z: p.z, rot: (k > 0 ? Math.PI : 0) + spin, color: c.set(s.ink).getHex() }); } }
      if (near && u.w > 1 && !list.some((g) => g.gate && Math.abs(g.z0 - u.z1) < 0.1)) mine.push({ x: FX + 0.55, y: G + 0.42, z: u.z1 - 0.05, s: 0.55 });
    }
    for (const p of mine) { const q = turn(p.x, p.y, p.z); plants.push({ ...p, x: q.x, z: q.z }); C.color(0xe6e2da); box(C, p.x - 0.34, p.x + 0.34, G, G + 0.5, p.z - 0.55, p.z + 0.55); }

    const add = (buf, mat, where = base, o = {}) => { if (buf.empty) return null; const g = buf.geometry(); if (M) g.applyMatrix4(M); if (mat !== paint) for (const k of ['aW', 'aE', 'aB']) g.deleteAttribute(k); if (![paint, metal].includes(mat)) g.deleteAttribute('color'); const m = new THREE.Mesh(g, mat); m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true; where.add(m); return m; };
    add(W, white); add(C, paint); add(F, metal, detail); add(FN, white); add(S, signMat, base, { cast: false }); add(BD, boardMat, base, { cast: false }); add(DG, dark, base, { cast: false, receive: false }); add(L, lampMat, detail, { cast: false, receive: false });
    const gl = new THREE.InstancedMesh(quad.clone(), near ? glassMat : dark, panes.length), aS = new Float32Array(panes.length * 4), aT = new Float32Array(panes.length * 3), aD = new Float32Array(panes.length * 3), mm = new THREE.Matrix4();
    panes.forEach(({ u, A, Bz }, i) => { mm.makeScale(1, Y.glass - G, Bz - A).setPosition(GX, (Y.glass + G) / 2, (A + Bz) / 2); if (M) mm.premultiply(M); gl.setMatrixAt(i, mm); const wz = [turn(0, 0, A).z, turn(0, 0, Bz).z].sort((p, q) => p - q); aS.set([STYLE[u.s?.kind] ?? 0, u.seed, ...wz], i * 4); aD.set([gx, side, sun], i * 3); c.set(u.s?.kind === 'vacant' ? '#ff6b4a' : u.s?.ground ?? '#cccccc'); aT.set([c.r, c.g, c.b], i * 3); });
    gl.geometry.setAttribute('aShop', new THREE.InstancedBufferAttribute(aS, 4)); gl.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(aT, 3)); gl.geometry.setAttribute('aSide', new THREE.InstancedBufferAttribute(aD, 3)); gl.computeBoundingSphere(); base.add(gl);
    group.add(base, detail); const lz = [turn(0, 0, z0).z, turn(0, 0, z1).z]; registerLod(detail, Math.min(...lz), Math.max(...lz), 'detail');
  };
  let plaza = null;
  for (const [a, b] of blocks) {
    const list = units.filter((u) => u.block[0] === a); if (!list.length || Math.abs((a + b) / 2) > QUALITY.hotelFar) continue;
    if (a < 0 && b > 0) {   // the walk-in block: front row with two faces, inner street, back row
      row(list, { D: MALL.depth });
      row(list.map((u) => ({ ...u, z0: -u.z1, z1: -u.z0 })).reverse(), { D: MALL.depth, side: -1, sun: 0, street: false, gx: MALL.inner + (FX - GX), M: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(MALL.front + MALL.inner, 0, 0) });
      const inside = backRow(); row(inside, { D: MALL.depth, sun: 0, street: false, gx: MALL.back + (GX - FX), M: new THREE.Matrix4().makeTranslation(MALL.back - FX, 0, 0) });
      plaza = await buildPlaza(group, { list, inside, MALL, doorAt, signs, signMat, lampMat, metal, white, paint, chairs, tables, plants });
    } else row(list);
    if (pause && performance.now() - tY > 100) { await pause(); tY = performance.now(); }
  }

  // furniture
  const furn = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 }), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const place = (geo, mat, items, sc) => { if (!items.length) return; const im = new THREE.InstancedMesh(geo, mat, items.length), m = new THREE.Matrix4(); items.forEach((it, i) => { q.setFromAxisAngle(up, it.rot ?? 0); m.compose(new THREE.Vector3(it.x, it.y, it.z), q, sc ? sc(it) : new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m); if (it.color !== undefined) im.setColorAt(i, c.set(it.color)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im); };
  place(chairGeometry(), furn, chairs); place(tableGeometry(), furn, tables);
  const leaf = new THREE.MeshStandardMaterial({ roughness: 0.85, map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
  place(shrubGeometry(), leaf, plants.flatMap((p) => [-0.28, 0.28].map((d) => ({ ...p, z: p.z + d, rot: rnd() * 6, color: [0x4a6632, 0x56703a, 0x3f5a2c][Math.floor(rnd() * 3)] }))), (p) => new THREE.Vector3(p.s * 1.1, p.s * 1.25, p.s * 1.1));

  sails(group, rnd); tower(group, dark, white);
  group.userData.footprints = blocks.filter(([a, b]) => !(a < 0 && b > 0)).map(([a, b]) => ({ z0: a, z1: b, fx: FX }));
  Object.assign(group.userData, { mall: plaza });   // walls, solids, walking lanes, seats (world/plaza.js)
  group.userData.chairs = chairs.map(({ x, y, z, rot }) => ({ x, y, z, rot })); group.userData.tables = tables.map(({ x, y, z }) => ({ x, y, z }));
  scene.add(group); return group;
}

// White stretched-cloth sails over the inner street, seen above the roof line.
function sails(group, rnd) {
  const pos = [], idx = [], N = LOW ? 5 : 9, mast = new Buf(), zMax = Math.min(330, QUALITY.hotelFar);
  for (let z = -zMax; z < zMax; z += 21) {
    if (CROSS_STREETS.some((k) => Math.abs(k.z - z) < 12)) continue;
    const w = 17 + rnd() * 5, d = 13, x0 = FX - 4.5, hi = 17.5 + rnd() * 2.4, lo = 14 + rnd() * 0.8, flip = rnd() < 0.5, base = pos.length / 3;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {   // a saddle: two high corners, two low, edges pulled inward
      const u = i / N, v = j / N, h = (flip ? u * v + (1 - u) * (1 - v) : u * (1 - v) + (1 - u) * v), pinch = 1 - 0.16 * Math.sin(Math.PI * v), pinch2 = 1 - 0.16 * Math.sin(Math.PI * u);
      pos.push(x0 - d / 2 + (0.5 - u) * d * pinch, lo + (hi - lo) * h + 0.5 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), z + (v - 0.5) * w * pinch2);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = base + i * (N + 1) + j; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
    for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { const h = flip ? u * v + (1 - u) * (1 - v) : u * (1 - v) + (1 - u) * v, x = x0 - d / 2 + (0.5 - u) * d, zz = z + (v - 0.5) * w; cyl(mast, [x + (u ? -0.6 : 0.6), 12, zz + (v ? 0.6 : -0.6)], [x, lo + (hi - lo) * h + 0.35, zz], 0.11, 8, [1, 0, 0]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const cloth = new THREE.MeshStandardMaterial({ color: 0xfbf8f1, roughness: 0.8, side: THREE.DoubleSide });
  cloth.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
    #ifdef USE_FOG
    float sL = dot(reflectedLight.directDiffuse, vec3(0.3, 0.59, 0.11)); reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, sL * vec3(1.08, 1.0, 0.92), 0.65);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.94, 0.86) * OD_SUN_I * 0.045;   // the low sun glows through the cloth
    #endif`); }; cloth.customProgramCacheKey = () => 'mall-sail-v2';
  const m = new THREE.Mesh(g, cloth); m.castShadow = m.receiveShadow = true; group.add(m);
  const mg = mast.geometry(); for (const k of ['aW', 'aE', 'aB', 'color']) mg.deleteAttribute(k); const mm = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.4, metalness: 0.3 })); mm.castShadow = true; group.add(mm);
}

// One dark glass office tower behind the shops: the landmark you steer by.
function tower(group, dark, white) {
  const b = new Buf(), w = new Buf(), cx = -96, cz = -34, H = 158;
  const ring = (h0, h1, hx, hz, cut) => { const pts = [[hx, -hz + cut], [hx, hz - cut], [hx - cut, hz], [-hx + cut, hz], [-hx, hz - cut], [-hx, -hz + cut], [-hx + cut, -hz], [hx - cut, -hz]]; pts.forEach(([x, z], i) => { const [x2, z2] = pts[(i + 1) % 8], l = Math.hypot(x2 - x, z2 - z), n = [(z2 - z) / l, 0, -(x2 - x) / l]; const s = n[0] * (x + x2) + n[2] * (z + z2) < 0 ? -1 : 1; b.quad([cx + x, h0, cz + z], [cx + x2, h0, cz + z2], [cx + x2, h1, cz + z2], [cx + x, h1, cz + z], [n[0] * s, 0, n[2] * s]); }); };
  ring(0, 118, 15, 21, 4); ring(118, H, 12.5, 17, 4); ring(H, H + 7, 9, 12, 3);
  lbox(w, WF, cx - 15.4, cx + 15.4, 117.6, 118.6, cz - 21.4, cz + 21.4); lbox(w, WF, cx - 12.9, cx + 12.9, H - 0.4, H + 0.6, cz - 17.4, cz + 17.4);
  for (const [buf, mat] of [[b, dark], [w, white]]) { const g = buf.geometry(); for (const k of ['aW', 'aE', 'aB', 'color']) g.deleteAttribute(k); const m = new THREE.Mesh(g, mat); m.castShadow = mat === white; m.receiveShadow = mat === white; group.add(m); }
}
