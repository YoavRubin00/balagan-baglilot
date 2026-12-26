// "Where to": a tall yellow light over the goal that shows above the roofs, an arrow turning over it, chevrons running along
// the ground on the way there, and a mark on the screen with the distance, which goes to the edge when the goal is not in view.
import * as THREE from 'three';
export const GOLD = '#ffd21f';
const N = 15, clamp = THREE.MathUtils.clamp, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const CSS = `
#pin { position: fixed; left: 0; top: 0; z-index: 4; width: 0; height: 0; pointer-events: none; opacity: 0; transition: opacity .25s; will-change: transform; } #pin.on { opacity: 1; }
#pin svg { position: absolute; left: -17px; top: -17px; width: 34px; height: 34px; overflow: visible; } #pin.edge svg { left: -26px; top: -26px; width: 52px; height: 52px; }
#pin path { fill: ${GOLD}; stroke: #15171c; stroke-width: 1.6; stroke-linejoin: round; } #pin .disc { display: none; } #pin.edge .disc { display: block; }
#pin b { position: absolute; left: -60px; width: 120px; top: -44px; text-align: center; font: 900 17px/1 "Heebo Sign", Arial, sans-serif; color: #fff; direction: rtl; text-shadow: 0 0 3px #15171c, 0 1px 2px #15171c, 0 0 9px rgba(0,0,0,.7); } #pin.edge b { top: 31px; }
.set-big #pin b { font-size: 23px; } .set-contrast #pin b { background: #000; width: auto; left: 0; transform: translateX(-50%); padding: 3px 8px; white-space: nowrap; }
.in-menu #pin, .mapped #pin { opacity: 0; }`;

export function createGuide({ scene, camera, groundAt, route, calm = () => false }) {
  const col = new THREE.Color(GOLD), g = new THREE.Group(); g.name = 'guide'; g.visible = false; scene.add(g);
  const ramp = (stops) => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const q = c.getContext('2d'), gr = q.createLinearGradient(0, 128, 0, 0); for (const [k, a] of stops) gr.addColorStop(k, `rgba(255,255,255,${a})`); q.fillStyle = gr; q.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); };
  const glow = (map, o) => new THREE.MeshBasicMaterial({ map, color: col, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, ...o });
  // (the light: full in the middle, gone at its sides, so it reads as light and not as a plank)
  const shaft = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, uniforms: { col: { value: col }, k: { value: 1 } },
    vertexShader: 'varying float h; varying vec3 n, e; void main() { h = position.y; vec4 w = modelMatrix * vec4(position, 1.0); n = normalize(vec3(normal.x, 0.0, normal.z)); e = vec3(cameraPosition.x - w.x, 0.0, cameraPosition.z - w.z); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 col; uniform float k; varying float h; varying vec3 n, e; void main() { float c = clamp(dot(normalize(n), normalize(e)), 0.0, 1.0), core = pow(c, 6.0); float a = (0.30 * c * c + 0.42 * core) * (1.0 - h) * (1.0 + 0.9 * exp(-h * 26.0)); gl_FragColor = vec4(mix(col, vec3(1.0, 0.93, 0.62), core * 0.6), clamp(a * k * 1.5, 0.0, 0.92)); \n#include <colorspace_fragment>\n }' });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0), shaft), ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0), glow(ramp([[0, 0.95], [0.25, 0.4], [1, 0]])));
  const s = new THREE.Shape([[0, -0.62], [0.62, 0.06], [0.24, 0.06], [0.24, 0.62], [-0.24, 0.62], [-0.24, 0.06], [-0.62, 0.06]].map((p) => new THREE.Vector2(...p))), ag = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, -0.1);
  { const n = ag.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const k = Math.abs(n.getZ(i)) > 0.8 ? 1 : 0.62 + 0.2 * n.getY(i); c.set([k, k, k], i * 3); } ag.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const arrow = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: col, vertexColors: true, toneMapped: false, fog: false }));
  g.add(beam, ring, arrow);
  const v0 = new THREE.Shape([[0, 0.5], [0.62, -0.1], [0.62, -0.5], [0, 0.1], [-0.62, -0.5], [-0.62, -0.1]].map((p) => new THREE.Vector2(...p))), cg = new THREE.ShapeGeometry(v0).rotateX(-Math.PI / 2);   // (points to -z)
  const way = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.86, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), N); way.name = 'guide-way'; way.frustumCulled = false; way.visible = false; way.renderOrder = 2; scene.add(way);
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const pin = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'pin' })); pin.setAttribute('aria-hidden', 'true');
  pin.innerHTML = `<svg viewBox="-17 -17 34 34"><circle class="disc" r="11.5" fill="rgba(18,20,28,.78)" stroke="${GOLD}" stroke-width="1.6"/><path d="M0 9L-9 -1.500h5.500V-9h7v7.500H9z"/></svg><b></b>`;
  const head = pin.querySelector('path'), label = pin.querySelector('b'), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let t = 0, flow = 0, shown = '', target = null, me = null, grow = 0;
  const M0 = new THREE.Matrix4().makeScale(0, 0, 0);

  function chevrons(path, dt, riding) {
    way.visible = !!path && path.length > 1; if (!way.visible) return; const gap = riding ? 5 : 2.7, first = riding ? 6.5 : 2.6, size = riding ? 1.9 : 0.95, end = first + gap * N; if (!calm()) flow = (flow + dt * (riding ? 7 : 2.6)) % gap;
    let i = 0, seg = 0, a = path[0], b = path[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), done = 0; const len = route.length;
    for (; i < N; i++) {
      const d = first + i * gap + flow; while (d > done + L && seg + 2 < path.length) { done += L; seg++; a = path[seg]; b = path[seg + 1]; L = Math.hypot(b[0] - a[0], b[1] - a[1]); }
      const k = d > len - 1.5 ? 0 : smooth(first, first + gap * 1.2, d) * (1 - smooth(end - gap * 3.5, end, d)) * size; if (!(k > 0.01) || !L) { way.setMatrixAt(i, M0); continue; }
      const f = (d - done) / L, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, y = groundAt(x, z), y2 = groundAt(x + ux * 0.5, z + uz * 0.5);
      way.setMatrixAt(i, M.compose(P.set(x, Math.max(y, y2) + 0.05, z), Q.setFromAxisAngle(up, Math.atan2(-ux, -uz)), S.set(k, 1, k)));
    }
    way.instanceMatrix.needsUpdate = true;
  }

  return {
    group: g, way, pin, get target() { return target; },
    // o: { x, z, r, up, beam } (null: nothing to show); p: the player
    update(dt, o, p) {
      t += dt; target = o; me = p; const path = route.path; chevrons(o ? path : null, dt, p.riding); g.visible = !!o; if (!o) { grow = 0; return; } grow = Math.min(1, grow + dt * 2.2);
      const y = groundAt(o.x, o.z), d = Math.hypot(o.x - camera.position.x, o.z - camera.position.z), lit = o.beam !== false; g.position.set(o.x, y, o.z);
      beam.visible = lit && !(o.low && d < 16); const w = Math.max(0.6, d * 0.0085); beam.scale.set(w, 64 * smooth(0, 1, grow), w); shaft.uniforms.k.value = (0.35 + 0.65 * smooth(5, 26, d)) * (calm() ? 1 : 0.94 + 0.06 * Math.sin(t * 3));
      ring.visible = lit && o.r > 0; if (ring.visible) ring.scale.set(o.r, 1.5 + (calm() ? 0 : 0.14 * Math.sin(t * 3)), o.r);
      arrow.visible = lit; arrow.position.y = (o.up ?? 3) + Math.max(0, d - 30) * 0.02 + (calm() ? 0 : 0.14 * Math.sin(t * 2.8)); arrow.rotation.y = calm() ? Math.atan2(camera.position.x - o.x, camera.position.z - o.z) : t * 1.9; arrow.scale.setScalar(clamp(d * 0.045, 0.85, 7));
    },
    // the mark on the screen, once the camera is final
    post() {
      const o = target; pin.classList.toggle('on', !!o && !!me && !me.dead); if (!o || !me) return; const far = route.path && route.length > 0 && !o.exit ? route.length : Math.hypot(o.x - me.x, o.z - me.z), W = innerWidth, H = innerHeight, touch = document.documentElement.classList.contains('touch'), tall = H > W, talk = !touch && document.querySelector('#gh .phone.on');
      const n = far < 100 ? Math.max(1, Math.round(far)) : Math.round(far / 10) * 10, s = `${n} מ׳`; if (s !== shown) label.textContent = shown = s;
      v.set(o.x, groundAt(o.x, o.z) + (o.beam === false ? 1.2 : (arrow.position.y + arrow.scale.y * 0.95)), o.z).applyMatrix4(camera.matrixWorldInverse.copy(camera.matrixWorld).invert()); const e = camera.projectionMatrix.elements, back = v.z > -0.3, x = back ? 9 : (v.x * e[0] / -v.z + 1) / 2 * W, y = back ? 9 : (1 - v.y * e[5] / -v.z) / 2 * H;
      const m = touch ? (tall ? [44, 176, W - 44, H - 330] : [150, 74, W - 250, H - 90]) : [70, 136, W - 70, H - (talk ? 250 : 150)], inside = !back && x > m[0] && x < m[2] && y < m[3], edge = !inside; pin.classList.toggle('edge', edge); let px = x, py = Math.max(y, m[1] - 30), a = 0;
      if (edge) { const h = Math.atan2(v.x, -v.z), ux = Math.sin(h), uy = -Math.cos(h) * (Math.abs(h) < 1 ? 0.35 : 1), cx = (m[0] + m[2]) / 2, cy = (m[1] + m[3]) / 2, k = Math.min((m[2] - m[0]) / 2 / Math.max(Math.abs(ux), 1e-3), (m[3] - m[1]) / 2 / Math.max(Math.abs(uy), 1e-3)); px = cx + ux * k; py = cy + uy * k; a = Math.atan2(uy, ux) * 180 / Math.PI - 90; }
      pin.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; head.style.transform = edge ? `rotate(${a.toFixed(1)}deg) scale(.86)` : '';
    },
  };
}
