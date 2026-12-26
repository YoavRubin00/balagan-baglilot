// Every surface of the complex, drawn by small shader patterns instead of downloaded pictures: cladding, glass you look
// into, dark curtain wall, railings, paving, asphalt, earth.
import * as THREE from 'three';
import { SHOP_GLSL } from './window-glsl.js';

const NOISE = /* glsl */ `
float sh(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 16.0 + 0.5))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777216.0; }
float sn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(sh(i), sh(i + vec2(1.0, 0.0)), u.x), mix(sh(i + vec2(0.0, 1.0)), sh(i + vec2(1.0, 1.0)), u.x), u.y); }
float sf(vec2 p) { return sn(p) * 0.5 + sn(p * 2.03 + 17.1) * 0.27 + sn(p * 4.1 + 3.3) * 0.15 + sn(p * 8.3 + 9.7) * 0.08; }`;
const std = (o) => new THREE.MeshStandardMaterial(o);

// cladding. aSty: 0 smooth render, 1 big panels, 2 upright metal slats, 3 brick, 4 wood boards, 5 fine ribs, 6 small tiles
export function cladMaterial() {
  const m = std({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSty;\nflat varying float vSty;\nvarying vec2 vM;\nvarying float vWy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSty = aSty; vM = uv; vWy = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying float vSty;\nvarying vec2 vM;\nvarying float vWy;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 c = diffuseColor.rgb; float fw = max(fwidth(vM.x), fwidth(vM.y)), k = vSty; vec2 g, id, f;
          float big = sf(vM * 0.35); c *= 0.93 + 0.14 * big; c *= 0.985 + 0.03 * sn(vM * 14.0) * (1.0 - smoothstep(0.01, 0.06, fw));
          if (k > 0.5 && k < 1.5) { g = vM / vec2(1.5, 0.9); id = floor(g); f = fract(g); c *= 0.955 + 0.07 * sh(id); float j = max(step(f.x, 0.008), step(f.y, 0.013)); c *= 1.0 - mix(0.5 * j, 0.01, smoothstep(0.012, 0.06, fw)); }
          else if (k < 2.5 && k > 1.5) { float x = fract(vM.x / 0.16), a = smoothstep(0.0, 0.16, x) * (1.0 - smoothstep(0.62, 0.72, x)); c *= mix(0.34 + 0.8 * a, 0.82, smoothstep(0.03, 0.12, fw)); }
          else if (k < 3.5 && k > 2.5) { g = vM / vec2(0.25, 0.077); g.x += 0.5 * mod(floor(g.y), 2.0); id = floor(g); f = fract(g); float mo = max(step(f.x, 0.045), step(f.y, 0.14)), a = 1.0 - smoothstep(0.012, 0.05, fw); c *= mix(1.0, 0.78 + 0.42 * sh(id), a); c = mix(c, vec3(0.52, 0.49, 0.44), mix(0.13, mo * 0.8, a)); }
          else if (k < 4.5 && k > 3.5) { g = vM / vec2(2.6, 0.14); g.x += sh(vec2(floor(g.y), 3.0)); id = floor(g); f = fract(g); float a = 1.0 - smoothstep(0.02, 0.07, fw); c *= 0.74 + 0.42 * sh(id); c *= 0.9 + 0.2 * sn(vec2(vM.x * 2.0 + id.y * 9.0, vM.y * 60.0)) * a; c *= 1.0 - 0.6 * max(step(f.y, 0.06), step(f.x, 0.003)) * a; }
          else if (k < 5.5 && k > 4.5) { float x = fract(vM.x / 0.08); c *= mix(0.72 + 0.4 * abs(x - 0.5) * 2.0, 0.92, smoothstep(0.02, 0.06, fw)); }
          else if (k > 5.5) { g = vM / 0.3; id = floor(g); f = fract(g); float a = 1.0 - smoothstep(0.02, 0.08, fw); c *= mix(1.0, 0.92 + 0.12 * sh(id), a); c *= 1.0 - 0.3 * max(step(f.x, 0.02), step(f.y, 0.02)) * a; }
          // Uneven dust above the base course and runoff below the gallery.
          float streak = sn(vec2(vM.x * 2.2, vM.y * 0.12));
          c *= mix(vec3(.61,.58,.52),vec3(1.0),smoothstep(.05,.5+.65*streak,vWy));
          c *= 1.0 - .18 * smoothstep(.47,.87,streak) * (1.0 - smoothstep(.0,2.8,abs(vWy - 6.45)));
          diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vSty > 1.5 && vSty < 2.5) roughnessFactor = 0.42;');
  };
  m.customProgramCacheKey = () => 'site-clad-1'; return m;
}

// what lies on the ground. kind: 0 asphalt, 1 paving, 2 planting, 3 earth and fields, 4 highway (uv.x = metres from its centre)
export function groundMaterial(kind, offset = 0) {
  const m = std({ color: 0xffffff, roughness: kind === 1 ? 0.72 : 0.95, metalness: 0, polygonOffset: offset !== 0, polygonOffsetFactor: offset, polygonOffsetUnits: offset * 4 });
  const body = [`
      float a = sf(p * 0.11), b = sn(p * 31.0), n = 1.0 - smoothstep(0.01, 0.07, fw);
      c = vec3(.195,.182,.163) * (.69 + .62 * a); c *= 1.0 + (b - .5) * .51 * n;
      c += vec3(.09,.087,.082) * step(.93, sh(floor(p * 62.0))) * n;
      rough = .69 + .20 * a + .08 * n * (b - .5);
      float cr = abs(sn(p * 0.55 + sf(p * 1.3) * 1.6) - 0.5); c *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.012, cr)) * smoothstep(0.45, 0.6, sf(p * 0.05 + 3.0)) * (1.0 - smoothstep(0.02, 0.1, fw));
      vec2 repairUv = p / vec2(5.2, 9.1) + .3 + .012 * b;
      float pt = step(.88, sh(floor(repairUv))), edge = max(abs(fract(repairUv.x)-.5),abs(fract(repairUv.y)-.5));
      c *= 1.0 - pt * (.19 + .23 * smoothstep(.487,.5,edge) * n);
      float oil = smoothstep(.62,.9,sn(p*.8+40.0)); c *= 1.0 - .29 * oil; rough -= .16 * oil;`, `
      vec2 g = p / vec2(0.3, 0.6); g.y += 0.5 * mod(floor(g.x), 2.0); vec2 id = floor(g), f = fract(g); float n = 1.0 - smoothstep(0.02, 0.12, fw), h = sh(id);
      c = vec3(0.415, 0.405, 0.390) * (1.0 + (h - 0.5) * 0.30 * mix(0.25, 1.0, n)); c = mix(c, vec3(0.30, 0.295, 0.290), step(0.88, sh(id + 7.0)) * mix(0.3, 0.75, n)); c = mix(c, vec3(0.50, 0.475, 0.44), step(0.90, sh(id + 19.0)) * mix(0.3, 0.7, n));
      vec2 dist = (.5 - abs(f - .5)) * vec2(.3,.6);
      float joint = min(dist.x,dist.y), aa = max(.001,fw*.55);
      float j = min(1.0,.005/aa) * (1.0 - smoothstep(.005-aa,.005+aa,joint));
      c *= 1.0 - .57 * j - .12 * (1.0 - smoothstep(.004,.015,joint)) * n;
      c *= .98 + .15 * (sn(p * 36.0) - .5) * n;
      c *= vec3(1.065,1.012,.95) * (.74 + .46 * sf(p * .16));
      float gum = step(.9965, sh(floor(p * 9.0))) * n; c *= 1.0 - .35 * gum; rough = .58 + .21 * h + .12 * j;`, `
      float a = sf(p * .56), b = sn(p * 23.0);
      c = mix(vec3(.22,.157,.083),vec3(.147,.219,.071), smoothstep(.27,.56,a));
      c *= 1.0 + (b-.5) * (1.0 - smoothstep(.015,.12,fw)) + .34 * (sn(p*4.2)-.5);`, `
      float a = sf(p * 0.02), b = sf(p * 0.35), d = sn(p * 9.0); vec3 dry = vec3(0.300, 0.250, 0.150), soil = vec3(0.205, 0.140, 0.085), gr = vec3(0.115, 0.150, 0.055); c = mix(dry, gr, smoothstep(0.42, 0.62, b * 0.6 + a * 0.5)); c = mix(c, soil, smoothstep(0.55, 0.72, sf(p * 0.06 + 9.0)) * 0.7);
      vec2 q = vec2(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34); float field = smoothstep(112.0, 118.0, p.x); vec2 fd = floor(q / vec2(210.0, 150.0)); float fh = sh(fd + 2.0); float fur = 0.5 + 0.5 * sin(q.x * 6.2831 / 1.5 + sn(q * 0.2) * 1.2);
      vec3 plough = soil * 1.12 * mix(1.0, 0.68 + 0.6 * fur, 1.0 - smoothstep(0.15, 0.7, fw)); vec3 crop = mix(vec3(0.110, 0.165, 0.045), soil, 0.45 - 0.45 * fur * (1.0 - smoothstep(0.15, 0.7, fw))); c = mix(c, fh < 0.55 ? plough : fh < 0.82 ? crop : dry * 1.05, field); c *= 0.78 + 0.44 * d * (1.0 - smoothstep(0.03, 0.2, fw)) + 0.22 * smoothstep(0.03, 0.2, fw);`, `
      float u = vUv2.x, a = sf(vec2(p.x * 0.3, p.y * 0.04)), n = 1.0 - smoothstep(0.02, 0.1, fw); c = vec3(.181,.17,.155) * (.77 + .46 * a); c *= 1.0 + (sn(p * 29.0) - 0.5) * 0.4 * n;
      float lane = abs(fract(u / 3.65) - 0.5); c *= 1.0 - 0.13 * smoothstep(0.32, 0.18, abs(lane - 0.24)) * step(abs(u), 7.3); float w = max(0.075, fwidth(u) * 0.6), d1 = step(fract(p.y / 12.0), 0.34), wear = 0.55 + 0.4 * sn(p * 7.0);
      float ln = 0.0; for (int i = -1; i <= 1; i++) ln = max(ln, (1.0 - smoothstep(w * 0.8, w * 1.2, abs(u - float(i) * 3.65))) * d1); ln = max(ln, 1.0 - smoothstep(w * 0.8, w * 1.2, abs(u * vUv2.y - 7.35))); c = mix(c, vec3(0.62, 0.62, 0.60), ln * wear * min(1.0, 0.09 / w));
      float yl = 1.0 - smoothstep(w * 0.8, w * 1.2, abs(u * vUv2.y + 7.35)); c = mix(c, vec3(0.66, 0.44, 0.05), yl * wear * min(1.0, 0.09 / w)); c *= mix(1.0, 0.9, step(7.5, abs(u)));`][kind];
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec2 vUv2;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvWp = position; vUv2 = ${kind === 4 ? 'uv' : 'vec2(0.0)'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;\nvarying vec2 vUv2;\nfloat gRough;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec2 p = vWp.xz; float fw = max(fwidth(p.x), fwidth(p.y)), rough = -1.0; vec3 c; ${body}\n diffuseColor.rgb *= c; gRough = rough; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (gRough > 0.0) roughnessFactor = gRough;');
    if (kind === 4) s.vertexShader = s.vertexShader.replace('attribute vec2 uv;', 'attribute vec2 uv;');
  };
  if (kind === 4) m.defines = { ...m.defines, USE_UV: '' };
  m.customProgramCacheKey = () => 'site-ground-1-' + kind; return m;
}

// black steel, chrome, posts: colour per vertex
export const metalMaterial = () => std({ vertexColors: true, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide });
export const matteMaterial = () => std({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
export const lampMaterial = () => std({ color: 0xfff6e6, emissive: 0xffe2b4, emissiveIntensity: 1.6 });
// railing bars: one flat quad per run, the bars drawn on it (they melt into an even veil far away)
export function railMaterial() {
  const m = std({ color: 0x14161a, roughness: 0.5, metalness: 0.4, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float x = vUv.x / 0.115, w = 0.075, fw = fwidth(x), d = abs(fract(x) - 0.5); float a = 1.0 - smoothstep(w - fw * 0.5, w + fw * 0.5, d); diffuseColor.a = mix(a, 0.17, smoothstep(0.35, 0.9, fw)); if (diffuseColor.a < 0.02) discard; }'); };
  m.customProgramCacheKey = () => 'site-rail-1'; return m;
}
// white tent cloth: the sun comes through it
export function sailMaterial() {
  const m = std({ color: 0xf4f2ec, roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n#ifdef USE_FOG\n{ vec3 wn = inverseTransformDirection(normal, viewMatrix); reflectedLight.directDiffuse += diffuseColor.rgb * OD_SUNCOL * OD_SUN_I * 0.085 * max(-dot(wn, OD_SUN), 0.0); }\n#endif'); };
  m.customProgramCacheKey = () => 'site-sail-1'; return m;
}

// Shop glass. Every pixel looks into a room behind the pane, in the wall's own frame, so walking past moves the shelves and
// the lamps the way a real window does. aFrame: the pane's corner and the wall's direction. aRoom: width, floor height,
// what is sold, seed. aTint: the shop's colour and how far the opposite wall is.
export function shopGlassMaterial() {
  const m = std({ color: 0x0a0c0f, roughness: 0.08, envMapIntensity: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFrame;\nattribute vec4 aRoom;\nattribute vec4 aTint;\nflat varying vec4 vFrame;\nflat varying vec4 vRoom;\nflat varying vec4 vTin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFrame = aFrame; vRoom = aRoom; vTin = aTint;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nflat varying vec4 vFrame;\nflat varying vec4 vRoom;\nflat varying vec4 vTin;\n#define vTint vTin.rgb\n${SHOP_GLSL}`)
      .replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
        {
          vec3 Iw = normalize(vFogOffset), ww = cameraPosition + vFogOffset; vec2 Tw = vFrame.zw, Nw = vec2(Tw.y, -Tw.x), rw = ww.xz - vFrame.xy;
          vec3 I = vec3(dot(Iw.xz, Nw), Iw.y, dot(Iw.xz, Tw)), wp = vec3(dot(rw, Nw), ww.y, dot(rw, Tw)), S = vec3(dot(OD_SUN.xz, Nw), OD_SUN.y, dot(OD_SUN.xz, Tw)), nW = vec3(1.0, 0.0, 0.0);
          float sunny = step(0.05, S.x);
          float st = vRoom.z, sd = vRoom.w, z0 = 0.0, z1 = vRoom.x;
          float D = 7.0 + 3.0 * mh(sd * 3.3), yb = vRoom.y, yt = yb + 3.75;
          vec3 rd = I; rd.x = min(rd.x, -1e-3); rd.y = abs(rd.y) < 1e-4 ? (rd.y < 0.0 ? -1e-4 : 1e-4) : rd.y; rd.z = abs(rd.z) < 1e-4 ? (rd.z < 0.0 ? -1e-4 : 1e-4) : rd.z;
          float tx = (-D) / rd.x, ty = ((rd.y > 0.0 ? yt : yb) - wp.y) / rd.y, tz = ((rd.z > 0.0 ? z1 : z0) - wp.z) / rd.z;
          float t = min(tx, min(ty, tz)); vec3 p = wp + rd * t; float dep = -p.x;
          vec3 alb; float glow = 0.0;
          vec3 warm = st > 2.5 && st < 3.5 ? vec3(.95,1.,1.06) : mix(vec3(1.09,.81,.54),vec3(1.,.98,.92),sd);
          if (t == ty && rd.y > 0.0) {                 // ceiling: rows of spots, or light lines
            vec2 g = vec2(dep, p.z); float spot = 1.0 - smoothstep(0.05, 0.12, length(fract(g / vec2(1.6, 1.3)) - 0.5) * 1.4);
            float ln = step(abs(fract(g.y / 2.4) - 0.5), 0.03); glow = (st > 2.5 && st < 3.5 ? ln : spot) * 2.6; alb = vec3(0.70, 0.69, 0.67);
          } else if (t == ty) {                        // floor
            vec2 g = vec2(dep, p.z); float pl = st > 1.5 && st < 2.5 ? mh2(floor(vec2(g.x / 1.1 + floor(g.y / 0.16) * 0.37, g.y / 0.16))) : 0.5;
            alb = mix(vec3(0.62, 0.60, 0.57), vec3(0.46, 0.33, 0.22) * (0.75 + 0.5 * pl), step(1.5, st) * step(st, 2.5));
            alb *= 0.94 + 0.06 * step(0.02, min(fract(g.x / 0.8), fract(g.y / 0.8)));
          } else if (t == tx) {                        // back wall
            vec2 q = vec2(p.z, p.y - yb);
            if (st > 1.5 && st < 2.5) {                // counter with lit menu boards
              float bz = fract(q.x / 1.7), by = q.y; float bd = step(0.06, bz) * step(bz, 0.94) * step(2.25, by) * step(by, 3.2);
              // each board: a title, five lines with prices, and a dish on a plate
              float bi = floor(q.x / 1.7), bu = (bz - 0.06) / 0.88, bv = (by - 2.25) / 0.95, br = floor(bv / 0.13), bf = fract(bv / 0.13), bh = mh2(vec2(br + 3.0, bi + sd * 31.0));
              float tx2 = step(0.34, bf) * step(bf, 0.68) * step(0.07, bv) * step(bv, 0.77) * (step(0.17, bu) * step(bu, 0.29 + 0.18 * bh) * step(0.14, fract(bu * 10.0 + bh * 5.0)) + step(0.06, bu) * step(bu, 0.12));
              float hd = step(0.82, bv) * step(bv, 0.92) * step(0.06, bu) * step(bu, 0.47), dr = length(vec2((bu - 0.75) * 1.5, (bv - 0.45) * 0.95)), dish = 1.0 - smoothstep(0.29, 0.30, dr);
              vec3 food = mix(vec3(0.90, 0.60, 0.24), vec3(0.80, 0.30, 0.16), mh(bi * 3.7 + sd)) * (0.85 + 0.3 * mh2(floor(vec2(bu * 17.0, bv * 11.0)))), pic = mix(food, vec3(0.93), smoothstep(0.215, 0.225, dr));
              alb = mix(vTint * 0.55 + 0.12, mix(mix(vec3(0.05), vec3(0.95, 0.9, 0.8), tx2), mix(vTint * 1.3 + 0.1, pic, dish), max(hd, dish)), bd); glow = bd * (tx2 * 0.5 + hd * 0.35 + dish * 0.12);
              alb = mix(alb, vec3(0.52, 0.36, 0.24), step(by, 1.1)); alb = mix(alb, vec3(0.9), step(abs(by - 1.12), 0.04));
              alb = mix(alb, mshelf(vec2(q.x, by), 4.0, sd), step(1.25, by) * step(by, 2.15) * 0.9);
            } else if (st > 2.5 && st < 3.5) { float sc = step(0.08, fract(q.x / 2.2)) * step(1.2, q.y) * step(q.y, 2.5); vec3 im = 0.5 + 0.5 * cos(6.28 * (q.x * 0.18 + q.y * 0.3 + vec3(0.0, 0.33, 0.67) + sd)); alb = mix(vec3(0.86), im, sc); glow = sc * 0.7; }
            else alb = mshelf(q, st, sd);
          } else {                                     // side walls
            vec2 q = vec2(dep, p.y - yb); alb = st > 1.5 && st < 2.5 ? mix(vTint * 0.6 + 0.15, vec3(0.6, 0.45, 0.32), step(q.y, 1.2)) : mshelf(q, st > 2.5 && st < 3.5 ? 1.0 : st, sd + 0.3);
          }
          // Store-specific lighting, with a scalloped wash on the walls below the spotlights.
          float pool = smoothstep(.1,.95,cos((t == tx ? p.z : dep)*3.2+sd*12.)) * smoothstep(.35,3.6,p.y-yb);
          vec3 inside = alb * warm * (.47 + .19*sd - .025*dep + .34*pool) * (.68 + .32 * smoothstep(0.,3.,p.y-yb)) + warm * glow;
          inside += alb * vec3(0.55, 0.62, 0.72) * 0.55 * exp(-dep * 0.55);   // daylight near the glass
          float s1 = dep / max(S.x, 0.05), sy = p.y + s1 * S.y, sz = p.z + s1 * S.z;
          float sunIn = step(sy, yb + 4.05) * step(z0, sz) * step(sz, z1) * step(0.03, fract((sz - z0) / 2.0));
          vec3 nIn = t == tx ? vec3(1.0, 0.0, 0.0) : t == ty ? vec3(0.0, rd.y > 0.0 ? -1.0 : 1.0, 0.0) : vec3(0.0, 0.0, rd.z > 0.0 ? -1.0 : 1.0);
          inside += alb * directLight.color * 0.2 * max(dot(nIn, S), 0.0) * sunIn * sunny;
          // rails, tables and shelves further in, then the window display itself
          for (int k = 0; k < 2; k++) {
            float pd = k == 0 ? 3.1 : 0.85, tp = (-pd - wp.x) / rd.x; if (tp > t) continue;
            vec3 q = wp + rd * tp; if (q.z < z0 + 0.15 || q.z > z1 - 0.15) continue;
            float yy = q.y - yb; vec4 o = vec4(0.0); float along = q.z;
            float light = k == 0 ? 0.52 : 0.78;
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
              float cw = k == 0 ? 2.6 : 1.7, id = floor(along / cw), u = (fract(along / cw) - .5) * cw;
              float hg = .46+.38*mh(id+sd*17.0);
              float desk = step(abs(u),.62)*step(yy,hg);
              vec3 oak = vec3(.43,.245,.135) * (.9+.1*sin(u*73.));
              o = vec4(mix(oak,vec3(.86,.78,.63),step(hg-.06,yy)),desk);
              float cy = (yy-hg)*1.42;
              if (cy >= 0. && cy < 1.04 && abs(u)<.56) o = vec4(mshelf(vec2(u,cy+.52),4.,sd+id),1.);
            }
            vec3 lt = warm * light + directLight.color * 0.17 * sunny * (k == 1 ? 1.0 : step(yy + pd * S.y / max(S.x, 0.05), 4.0));
            inside = mix(inside, o.rgb * lt, o.a);
          }
          if (st > 4.5) {                              // a free unit: white film with one line of holes for peeking
            float peek = 1.0 - smoothstep(0.1, 0.13, length(vec2(fract(wp.z / 3.0) - 0.5, (wp.y - yb - 1.45) / 3.0) * 3.0));
            vec3 film = mix(vec3(0.93, 0.91, 0.87), vTint, step(wp.y - yb, 0.75)); film *= 0.96 + 0.04 * sin(wp.z * 2.1 + wp.y);
            inside = mix(film * (directLight.color * 0.26 * max(S.x, 0.0) + vec3(0.34, 0.36, 0.39)), inside * 0.3, peek);
          }
          // the street in the glass: the wall across (sunlit if it faces the sun) and the sky above it
          float pane = floor(wp.z / 2.0) + sd * 50.0;
          vec3 nT = normalize(nW + vec3(0.0, (mh(pane) - 0.5) * 0.018, (mh(pane + 7.0) - 0.5) * 0.026)); vec3 R = reflect(I, nT);
          float cosT = clamp(dot(-I, nT), 0.0, 1.0), F = 0.05 + 0.95 * pow(1.0 - cosT, 5.0); F = min(1.0, F * 1.3);
          vec3 Rs = vec3(R.x * Nw.x + R.z * Tw.x, max(R.y, 0.0), R.x * Nw.y + R.z * Tw.y); vec3 sky = odSkyBase(normalize(Rs), 0.0);
          float gap = max(vTin.a, 4.0), hit = wp.y + R.y / max(R.x, 0.03) * gap, hz = wp.z + R.z / max(R.x, 0.03) * gap;
          vec3 opp = mix(vec3(0.30, 0.31, 0.33), vec3(0.98, 0.95, 0.89), step(0.05, -S.x)) * (0.75 + 0.3 * mh(floor(hz / 7.0))); opp = mix(opp, vec3(0.13, 0.14, 0.16), step(0.12, fract(hz / 7.0)) * step(hit, 4.2) + step(0.12, fract(hz / 7.0)) * step(6.6, hit) * step(hit, 9.7)); opp = mix(opp, vec3(0.36, 0.35, 0.34), step(hit, 0.15));
          vec3 refl = gap > 40.0 ? mix(vec3(0.24, 0.24, 0.22), sky, smoothstep(-0.01, 0.03, R.y)) : mix(opp, sky, smoothstep(12.7, 13.0, hit));
          float gasket = smoothstep(.0,.19,min(min(wp.z,z1-wp.z),wp.y-yb));
          float glare = smoothstep(-.08,.22,R.y) * .09 + .043;
          outgoingLight = mix(inside * vec3(.93,.97,.95) * (.67+.33*gasket),refl, min(1.,F+glare));
        }
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'site-shop-glass-1'; return m;
}

// Dark curtain-wall glass (the tower, office floors): mirrors the sky pane by pane.
export function darkGlassMaterial() {
  const m = std({ color: 0x0b0e13, roughness: 0.12, envMapIntensity: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn;\nfloat dgh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
      .replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
        {
          vec3 I = normalize(vFogOffset), wp = cameraPosition + vFogOffset, n = normalize(vWn); vec3 Tn = normalize(cross(vec3(0.0, 1.0, 0.0), n));
          vec2 g = vec2(dot(wp, Tn) / 1.5, wp.y / 3.9), id = floor(g), f = fract(g); float a = dgh(id), b = dgh(id + 9.1);
          vec3 nT = normalize(n + Tn * (a - 0.5) * 0.03 + vec3(0.0, (b - 0.5) * 0.025, 0.0)); vec3 R = reflect(I, nT);
          vec3 sky = odSkyBase(normalize(vec3(R.x, max(R.y, 0.0), R.z)), 0.0) + min(odSunGlow(dot(R, OD_SUN), 0.0, 0.5), vec3(5.0)); sky = mix(sky, vec3(0.20, 0.19, 0.17), smoothstep(0.01, -0.03, R.y));
          float cosT = clamp(dot(-I, nT), 0.0, 1.0), F = 0.16 + 0.84 * pow(1.0 - cosT, 5.0);
          float fw = max(fwidth(g.x), fwidth(g.y)); float mull = mix(max(step(f.x, 0.04), step(f.y, 0.035)), 0.07, smoothstep(0.25, 0.7, fw)), sp = mix(step(f.y, 0.26), 0.26, smoothstep(0.3, 0.8, fw));
          vec3 inner = mix(vec3(0.030, 0.040, 0.052) * (0.7 + 0.9 * a), vec3(0.022, 0.026, 0.032), sp); float blind = step(0.72, dgh(id + 3.3)) * step(1.0 - 0.6 * b, f.y) * (1.0 - smoothstep(0.2, 0.6, fw)); inner = mix(inner, vec3(0.16, 0.16, 0.155), blind * 0.6);
          outgoingLight = mix(inner * (1.0 - F) + sky * vec3(0.66, 0.78, 0.90) * F, vec3(0.045, 0.047, 0.052), mull);
        }
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'site-dark-glass-1'; return m;
}

// lit pictures: shop signs (letters cut out by blending) and posters
export function signMaterial(canvas) {
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.premultiplyAlpha = true;
  const m = std({ map: t, transparent: true, depthWrite: false, roughness: 0.45, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (diffuseColor.a < 0.01) discard;\ndiffuseColor.rgb /= diffuseColor.a;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance /= diffuseColor.a;'); };
  m.customProgramCacheKey = () => 'site-sign-1'; return m;
}
export function posterMaterial(canvas, glow = 0.14, o = {}) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return std({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow, side: THREE.DoubleSide, ...o }); }
