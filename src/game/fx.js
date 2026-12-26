// Small things that fly: falafel balls, crumbs, casings, drops, puffs of smoke, flashes and the splats they leave.
import * as THREE from 'three';
import { QUALITY } from '../quality.js';
const LOW = QUALITY.tier === 'low', N = LOW ? 90 : 220, M = LOW ? 160 : 420, D = LOW ? 24 : 60;

const E3 = new THREE.Euler();
// our own play money: a coloured card with a pale frame and a round mark (no real banknote is drawn)
function noteGeometry() {
  const pos = [], col = [], quad = (x0, x1, z0, z1, y, k) => { for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { pos.push(x, y, z); col.push(k, k, k); } };
  quad(-0.075, 0.075, -0.036, 0.036, 0, 1.25); quad(-0.068, 0.068, -0.029, 0.029, 0.0006, 0.85); quad(-0.02, 0.02, -0.02, 0.02, 0.0012, 1.4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g;
}
export function createFx(scene, { groundAt }) {
  // solid bits: one instanced draw
  const bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), N), B = Array.from({ length: N }, () => ({ life: 0 }));
  bits.setColorAt(0, new THREE.Color(1, 1, 1)); bits.frustumCulled = false; bits.castShadow = false; let bi = 0;
  // banknotes: thin flat cards that flutter
  const NB = LOW ? 24 : 60, notes = new THREE.InstancedMesh(noteGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), NB), Q = Array.from({ length: NB }, () => ({ life: 0 })); notes.setColorAt(0, new THREE.Color(1, 1, 1)); notes.frustumCulled = false; let ni = 0;
  // soft bits: points with their own size, colour and opacity
  const pos = new Float32Array(M * 3), col = new Float32Array(M * 4), siz = new Float32Array(M), P = Array.from({ length: M }, () => ({ life: 0 })); let pi = 0;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('aCol', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('aSize', new THREE.BufferAttribute(siz, 1).setUsage(THREE.DynamicDrawUsage));
  const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uH: { value: 700 } },
    vertexShader: 'attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uH; void main() { vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uH * projectionMatrix[1][1] / max(0.2, -mv.z); }',
    fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = abs(vC.a) * (1.0 - smoothstep(0.15, 1.0, d)); if (a < 0.004) discard; gl_FragColor = vec4(vC.rgb * a, vC.a < 0.0 ? 0.0 : a); }' });   // (alpha below 0: light that adds)
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 6;
  // splats: flat marks on walls and floors
  const marks = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 11), new THREE.MeshStandardMaterial({ roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), D); marks.setColorAt(0, new THREE.Color(1, 1, 1)); marks.frustumCulled = false; let di = 0;
  { const p = marks.geometry.attributes.position; for (let i = 1; i < p.count; i++) { const k = 0.62 + 0.42 * Math.abs(Math.sin(i * 2.7 + 0.6)); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } p.setXYZ(p.count - 1, p.getX(1), p.getY(1), 0); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), c = new THREE.Color(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < N; i++) bits.setMatrixAt(i, zero); for (let i = 0; i < D; i++) marks.setMatrixAt(i, zero);
  for (let i = 0; i < NB; i++) notes.setMatrixAt(i, zero);
  scene.add(bits, pts, marks, notes); let awake = 0;
  const api = {
    bit(x, y, z, vx, vy, vz, { r = 0.03, color = 0xb9762f, life = 2, bounce = 0.35, stretch = 1 } = {}) { Object.assign(B[bi], { x, y, z, vx, vy, vz, r, life, max: life, bounce, stretch, spin: Math.random() * 6 }); bits.setColorAt(bi, c.set(color).multiplyScalar(0.8 + Math.random() * 0.4)); bits.instanceColor.needsUpdate = true; bi = (bi + 1) % N; awake = 1; },
    note(x, y, z, vx, vy, vz, color) { Object.assign(Q[ni], { x, y, z, vx, vy, vz, life: 4.5, a: Math.random() * 6, b: Math.random() * 6, w: 5 + Math.random() * 5 }); notes.setColorAt(ni, c.set(color)); notes.instanceColor.needsUpdate = true; ni = (ni + 1) % NB; awake = 1; },
    puff(x, y, z, vx, vy, vz, { size = 0.3, grow = 0.6, color = [0.8, 0.78, 0.74], a = 0.5, life = 0.8, g = 0, drag = 2, glow = false } = {}) { Object.assign(P[pi], { x, y, z, vx, vy, vz, size, grow, color, a, life, max: life, g, drag, glow }); pi = (pi + 1) % M; awake = 1; },
    mark(p, n, r, color) { q.setFromUnitVectors(Z, v.set(n.x, n.y, n.z).normalize()); m.compose(v.set(p.x + n.x * 0.012, p.y + n.y * 0.012, p.z + n.z * 0.012), q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.random() * 6)), s.set(r, r * (0.8 + Math.random() * 0.4), r)); marks.setMatrixAt(di, m); marks.setColorAt(di, c.set(color)); marks.instanceColor.needsUpdate = marks.instanceMatrix.needsUpdate = true; di = (di + 1) % D; },
    // ready-made bursts
    falafel(p) {
      for (let i = 0; i < (LOW ? 16 : 34); i++) { const a = Math.random() * 6.28, h = 1.5 + Math.random() * 3.5; api.bit(p.x, p.y + 0.15, p.z, Math.cos(a) * h, 2 + Math.random() * 4.5, Math.sin(a) * h, { r: 0.022 + Math.random() * 0.03, color: [0xb9762f, 0x9a5c22, 0xd08a3a, 0x5f7a2c][i % 4], life: 2.5 + Math.random() * 1.5 }); }
      for (let i = 0; i < (LOW ? 18 : 40); i++) { const a = Math.random() * 6.28, h = Math.random() * 3.6; api.puff(p.x, p.y + 0.2, p.z, Math.cos(a) * h, 1.5 + Math.random() * 3.5, Math.sin(a) * h, { size: 0.05 + Math.random() * 0.09, grow: 0.04, color: [0.93, 0.87, 0.72], a: 0.95, life: 0.9 + Math.random() * 0.5, g: 9, drag: 0.6 }); }
      for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28; api.puff(p.x, p.y + 0.3, p.z, Math.cos(a) * 1.6, 0.6 + Math.random(), Math.sin(a) * 1.6, { size: 0.5, grow: 1.8, color: [0.86, 0.79, 0.66], a: 0.34, life: 1.1 + Math.random() * 0.7 }); }
      api.puff(p.x, p.y + 0.35, p.z, 0, 0, 0, { size: 1.5, grow: 5, color: [1.6, 1.1, 0.5], a: 0.8, life: 0.13, glow: true });
    },
    dust(p, n, color = [0.8, 0.77, 0.72], k = 1) { for (let i = 0; i < 6 * k; i++) api.puff(p.x, p.y, p.z, n.x * 1.4 + (Math.random() - 0.5) * 1.2, n.y * 1.4 + Math.random() * 0.8, n.z * 1.4 + (Math.random() - 0.5) * 1.2, { size: 0.09, grow: 0.7, color, a: 0.5, life: 0.5 + Math.random() * 0.4 }); },
    sparks(p, n) { for (let i = 0; i < 10; i++) api.puff(p.x, p.y, p.z, n.x * 3 + (Math.random() - 0.5) * 4, 1 + Math.random() * 3, n.z * 3 + (Math.random() - 0.5) * 4, { size: 0.035, grow: 0, color: [2.4, 1.5, 0.5], a: 0.9, life: 0.35, g: 9, drag: 0.5, glow: true }); },
    drops(p, n, k = 6) { for (let i = 0; i < k; i++) api.puff(p.x, p.y, p.z, n.x * 1.2 + (Math.random() - 0.5) * 2, 0.6 + Math.random() * 1.8, n.z * 1.2 + (Math.random() - 0.5) * 2, { size: 0.035 + Math.random() * 0.03, grow: 0, color: [0.8, 0.9, 0.96], a: 0.75, life: 0.5, g: 9, drag: 0.4 }); },
    flash(p, d) { api.puff(p.x + d.x * 0.08, p.y + d.y * 0.08, p.z + d.z * 0.08, 0, 0, 0, { size: 0.42, grow: 0, color: [2.6, 1.8, 0.8], a: 0.95, life: 0.05, glow: true }); for (let i = 0; i < 4; i++) api.puff(p.x, p.y, p.z, d.x * (1 + i) + (Math.random() - 0.5) * 0.4, d.y + 0.3, d.z * (1 + i) + (Math.random() - 0.5) * 0.4, { size: 0.08, grow: 0.5, color: [0.75, 0.74, 0.72], a: 0.26, life: 0.55 }); },
    update(dt, viewH) {
      if (!awake) return; let any = 0; pm.uniforms.uH.value = viewH * 0.5;
      for (let i = 0; i < N; i++) { const b = B[i]; if (b.life <= 0) continue; b.life -= dt; any = 1; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const g = groundAt(b.x, b.z) + b.r; if (b.y < g) { b.y = g; b.vy = Math.abs(b.vy) * b.bounce; if (b.vy < 0.4) b.vy = 0; b.vx *= 0.62; b.vz *= 0.62; } const k = b.life > 0 ? Math.min(1, b.life / 0.4) * b.r : 0; q.setFromAxisAngle(v.set(1, b.spin, 0.4).normalize(), b.spin + b.x * 9 + b.z * 9); bits.setMatrixAt(i, m.compose(v.set(b.x, b.y, b.z), q, s.set(k, k, k * b.stretch))); }
      for (let i = 0; i < NB; i++) { const b = Q[i]; if (b.life <= 0) continue; b.life -= dt; any = 1; const g = groundAt(b.x, b.z) + 0.012, down = b.y <= g + 0.001; if (!down) { const f = Math.exp(-1.7 * dt); b.vx *= f; b.vz *= f; b.vy = Math.max(-1.1, b.vy - 9.8 * dt); b.a += b.w * dt; b.b += b.w * 0.6 * dt; b.x += (b.vx + Math.sin(b.a) * 0.5) * dt; b.z += (b.vz + Math.cos(b.b) * 0.5) * dt; b.y = Math.max(g, b.y + b.vy * dt); } const k = Math.min(1, Math.max(0, b.life) / 0.4); q.setFromEuler(E3.set(down ? 0 : Math.sin(b.a) * 0.9, b.b, down ? 0 : Math.cos(b.a) * 0.9)); notes.setMatrixAt(i, m.compose(v.set(b.x, b.y, b.z), q, s.set(k, k, k))); } notes.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < M; i++) { const p = P[i]; if (p.life <= 0) { if (siz[i]) siz[i] = col[i * 4 + 3] = 0; continue; } p.life -= dt; any = 1; const k = Math.max(0, p.life / p.max), f = Math.exp(-p.drag * dt); p.vx *= f; p.vz *= f; p.vy = p.vy * f - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; pos.set([p.x, p.y, p.z], i * 3); siz[i] = p.size + p.grow * (1 - k); col.set([...p.color, p.a * (p.glow ? -k : k)], i * 4); }
      bits.instanceMatrix.needsUpdate = true; for (const a of ['position', 'aCol', 'aSize']) pg.attributes[a].needsUpdate = true; awake = any;
    },
  };
  return api;
}
