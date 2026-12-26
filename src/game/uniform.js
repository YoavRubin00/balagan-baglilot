// The inspector's kit: a cap, sunglasses and a moustache, so nobody mistakes them for a shopper. Knocked over = the cap flies off; back on their feet = it is back on.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const ball = (sx, sy, sz, x, y, z, c, { seg = 14, half = false, rz = 0, rx = 0 } = {}) => {
  const g = new THREE.SphereGeometry(1, seg, half ? 7 : 9, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI); g.scale(sx, sy, sz); g.rotateZ(rz); g.rotateX(rx); g.translate(x, y, z);
  const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([col.r, col.g, col.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
let capGeo, faceGeo, signMat;
function parts() {   // in centimetres, on the head bone: y up, z to the front
  capGeo ??= mergeGeometries([ball(9.3, 9.6, 11.2, 0, 12.6, 2.2, 0xffffff, { seg: 24, half: true }), ball(8.1, 0.75, 8.4, 0, 12.7, 11.6, 0x1a1c22, { seg: 20, rx: 0.16 }), ball(0.9, 0.5, 0.9, 0, 22.2, 2.2, 0x1a1c22, { seg: 8 })]);
  faceGeo ??= mergeGeometries([ball(3.15, 2.35, 0.9, -3.45, 9.0, 11.3, 0x0c0d10), ball(3.15, 2.35, 0.9, 3.45, 9.0, 11.3, 0x0c0d10), ball(7.8, 0.32, 0.4, 0, 10.4, 10.9, 0xc9a24a, { seg: 8 }), ball(2.7, 0.95, 1.0, -1.75, 3.6, 12.0, 0x241812, { rz: 0.24 }), ball(2.7, 0.95, 1.0, 1.75, 3.6, 12.0, 0x241812, { rz: -0.24 })]);
  if (!signMat) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#15171c'; g.font = '900 54px "Heebo Sign", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('פקח', 64, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; signMat = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8 }); }
}
const FIT = { bryce: { k: 1.1, y: -0.6, z: 1.5, fy: 0.3, fz: 1.75 }, lewis: { k: 1.07, y: -0.5, z: -0.1, fy: 0, fz: 0 } };   // (each head is a little different)
export function createUniform(A, scene, groundAt) {
  parts(); const fit = FIT[A.P.asset.name] ?? FIT.lewis, head = A.P.bones.Head; head.updateWorldMatrix(true, false); const s = 0.01 / new THREE.Vector3().setFromMatrixScale(head.matrixWorld).x;
  const cap = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), dome = new THREE.Mesh(capGeo, mat), face = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 })), sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), signMat);
  sign.position.set(0, 16.4, 12.75); sign.rotation.x = -0.36; dome.castShadow = true; cap.add(dome, sign); face.scale.setScalar(s); face.position.set(0, fit.fy * s, fit.fz * s); const wear = () => { head.add(cap); cap.position.set(0, fit.y * s, fit.z * s); cap.quaternion.identity(); cap.scale.setScalar(s * fit.k); }; wear(); head.add(face);
  A.P.root.traverse((o) => { if (o.isMesh && o.material?.userData?.hair) o.material.visible = false; });
  let off = false; const v = new THREE.Vector3(), w = new THREE.Vector3();
  const back = () => { if (!off) return; off = false; wear(); };
  return {
    cap, face, back, color(dark) { mat.color.set(dark ? 0x16181d : 0xffc60a); sign.visible = !dark; back(); },
    update(dt) {
      const F = A.free, down = !A.hidden && F?.mode === 'fall' && F.t < F.down + 1.2;
      if (down && !off) { off = true; scene.attach(cap); v.set(F.fx * 1.7 + F.fz * 0.7, 3.5, F.fz * 1.7 - F.fx * 0.7); w.set(7, 4, 5); }
      else if (!down) back(); if (!off) return; const y = groundAt(cap.position.x, cap.position.z) - 0.11;
      if (cap.position.y > y || v.y > 0) { v.y -= 9.8 * dt; cap.position.addScaledVector(v, dt); cap.rotation.x += w.x * dt; cap.rotation.y += w.y * dt; cap.rotation.z += w.z * dt; } if (cap.position.y < y) { cap.position.y = y; cap.rotation.set(0, cap.rotation.y, 0); }
    },
  };
}
