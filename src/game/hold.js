// Anyone holding anything: the models, and the arms that carry, raise, aim and throw them. Used by the player's own body and by
// every other player seen in the world.
import * as THREE from 'three';
import { ik2, setWorldQuat, measureGrip } from '../world/mixamo.js';
const UP = new THREE.Vector3(0, 1, 0);

// --- models, +z is where they point, the origin is in the palm
export function models() {
  const mat = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), G = {};
  const part = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = false; g.add(o); return o; };
  const box = (...a) => new THREE.BoxGeometry(...a), tube = (r0, r1, l, n = 14) => new THREE.CylinderGeometry(r1, r0, l, n).rotateX(Math.PI / 2);
  { const g = G.flipflop = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, -0.14); s.bezierCurveTo(0.05, -0.145, 0.045, -0.05, 0.043, 0); s.bezierCurveTo(0.06, 0.06, 0.056, 0.14, 0, 0.142); s.bezierCurveTo(-0.05, 0.14, -0.052, 0.06, -0.038, 0); s.bezierCurveTo(-0.04, -0.06, -0.05, -0.145, 0, -0.14);
    const sole = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 14 }).rotateX(Math.PI / 2); part(g, sole, mat(0xf4f1e8, 0.8), 0, 0, 0.06); part(g, sole.clone(), mat(0x1f6fd0, 0.7), 0, -0.016, 0.06);
    for (const k of [-1, 1]) part(g, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.004, 0.13), new THREE.Vector3(k * 0.02, 0.055, 0.09), new THREE.Vector3(k * 0.04, 0.002, 0.01)), 10, 0.0065, 6), mat(0x1f6fd0, 0.5)); }
  { const g = G.water = new THREE.Group(), a = mat(0x35c26b, 0.25), b = mat(0xff8a1f, 0.25), t = new THREE.MeshStandardMaterial({ color: 0x9fdcff, roughness: 0.05, transparent: true, opacity: 0.55 }); part(g, box(0.034, 0.055, 0.2), a, 0, 0.055, 0.07); part(g, box(0.03, 0.1, 0.04), a, 0, -0.012, 0, -0.25); part(g, tube(0.02, 0.013, 0.09), b, 0, 0.06, 0.2); part(g, new THREE.CapsuleGeometry(0.042, 0.07, 5, 14).rotateX(Math.PI / 2), t, 0, 0.118, 0.03); part(g, tube(0.016, 0.016, 0.02), b, 0, 0.118, -0.07); part(g, box(0.012, 0.03, 0.012), b, 0, 0.012, 0.045); g.userData.muzzle = [0, 0.06, 0.25]; }
  { const g = G.falafel = new THREE.Group(), pipe = mat(0x2f6b3c, 0.45, 0.3), cream = mat(0xf0e6cf, 0.8), red = mat(0xc42f26, 0.5), ball = mat(0xa8672a, 0.95), brass = mat(0xc9a24a, 0.3, 0.8); part(g, tube(0.062, 0.062, 0.78, 20), pipe, 0, 0.1, 0.06); part(g, tube(0.064, 0.092, 0.12, 20), brass, 0, 0.1, 0.5); for (const z of [-0.2, 0.0, 0.2]) part(g, tube(0.066, 0.066, 0.035, 20), z ? cream : red, 0, 0.1, z); part(g, tube(0.08, 0.064, 0.09, 20), brass, 0, 0.1, -0.35);
    part(g, box(0.03, 0.11, 0.04), mat(0x1f2124), 0, 0.0, 0.02, -0.2); part(g, box(0.03, 0.09, 0.035), mat(0x1f2124), 0, 0.01, 0.27); part(g, new THREE.CylinderGeometry(0.09, 0.05, 0.12, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0e6cf, side: THREE.DoubleSide, roughness: 0.8 }), 0, 0.225, -0.08); for (const [x, y, z] of [[0, 0.27, -0.08], [0.04, 0.262, -0.05], [-0.04, 0.265, -0.1], [0.02, 0.262, -0.125], [-0.03, 0.262, -0.04], [0, 0.1, 0.5]]) part(g, new THREE.IcosahedronGeometry(0.036, 2), ball, x, y, z); g.userData.muzzle = [0, 0.1, 0.58]; }
  { const g = G.pistol = new THREE.Group(), d = mat(0x1d1f23, 0.35, 0.7), k = mat(0x2a2c30, 0.8); part(g, box(0.026, 0.032, 0.175), d, 0, 0.066, 0.06); part(g, box(0.024, 0.018, 0.15), k, 0, 0.042, 0.055); part(g, box(0.026, 0.1, 0.04), k, 0, -0.006, -0.004, -0.22); part(g, new THREE.TorusGeometry(0.019, 0.003, 5, 12).rotateY(Math.PI / 2), k, 0, 0.018, 0.042); part(g, tube(0.006, 0.006, 0.012), mat(0x050505), 0, 0.066, 0.15); part(g, box(0.004, 0.006, 0.006), d, 0, 0.085, 0.14); g.userData.muzzle = [0, 0.066, 0.17]; }
  return G;
}

function gripOf(p) { try { const s = Object.values(p.bones).map((b) => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]); p.restPose(); const g = measureGrip(p); for (const [b, a, c, d] of s) { b.position.copy(a); b.quaternion.copy(c); b.scale.copy(d); } return g; } catch { return null; } }

export function createHolder(scene, P) {
  const G = models(), rig = new THREE.Group(), grip = gripOf(P); rig.name = 'held'; scene.add(rig); for (const g of Object.values(G)) { g.visible = false; rig.add(g); }
  // the phone: always in the left hand, so the right one keeps whatever it holds
  const cell = new THREE.Group(); cell.name = 'cell'; cell.visible = false; scene.add(cell); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.152, 0.0095), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.35, metalness: 0.4 })), s = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.142), new THREE.MeshBasicMaterial({ color: 0x9fd0ff })), c = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.028, 0.003), new THREE.MeshStandardMaterial({ color: 0x2b2e36, roughness: 0.2, metalness: 0.6 })); s.position.z = 0.0049; c.position.set(0.018, 0.056, -0.006); cell.add(b, s, c); }
  const Lf = new THREE.Vector3(), Fw = new THREE.Vector3(), A = new THREE.Vector3(), Q0 = new THREE.Quaternion();
  const H = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Vector3(), T = new THREE.Vector3(), pole = new THREE.Vector3(), hd = new THREE.Vector3(), O = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Vector3(), mt = new THREE.Matrix4(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), qa = new THREE.Quaternion();
  function curl(side, k) { const g = grip?.[side]; if (!g) return; for (const j of g.joints) j.b.quaternion.copy(j.q0).multiply(qa.setFromAxisAngle(j.axis, (j.f === 'Thumb' ? 0.45 : [0, 1.0, 1.15, 0.75][j.k]) * k)); }
  return {
    G, rig, P,
    // the phone at the left ear, k 0..1
    call(k) {
      cell.visible = k > 0.35 && P.root.visible; if (k < 0.02 || !P.root.visible) return; const B = P.bones, y = P.root.rotation.y, g = grip?.Left; P.root.updateMatrixWorld(true); Fw.set(Math.sin(y), 0, Math.cos(y)); Lf.set(Math.cos(y), 0, -Math.sin(y));
      B.Head.getWorldPosition(H); H.addScaledVector(UP, -0.07).addScaledVector(Lf, 0.118).addScaledVector(Fw, 0.085); pole.copy(Lf).multiplyScalar(0.5).addScaledVector(UP, -1).addScaledVector(Fw, 0.55); ik2(B.LeftArm, B.LeftForeArm, B.LeftHand, H, pole, k);
      A.copy(UP).addScaledVector(Fw, -0.5).addScaledVector(Lf, -0.06).normalize(); N.copy(Lf).multiplyScalar(-1).addScaledVector(Fw, 0.12); N.addScaledVector(A, -N.dot(A)).normalize();
      if (g) { m1.makeBasis(g.F, g.N, T.crossVectors(g.F, g.N)); m2.makeBasis(A, N, E.crossVectors(A, N)); B.LeftHand.getWorldQuaternion(Q0); setWorldQuat(B.LeftHand, Q0.slerp(qa.setFromRotationMatrix(m2.multiply(m1.transpose())), k)); B.LeftHand.updateMatrixWorld(true); } curl('Left', 0.42 * k);
      B.LeftHand.getWorldPosition(cell.position); cell.position.addScaledVector(A, 0.085).addScaledVector(N, 0.034); m2.makeBasis(E.crossVectors(A, N), A, N); cell.quaternion.setFromRotationMatrix(m2);
    },
    shoulder(out) { P.root.updateMatrixWorld(true); return P.bones.RightArm.getWorldPosition(out); },
    hide() { for (const g of Object.values(G)) g.visible = false; },
    muzzle(w, out) { rig.updateMatrixWorld(true); const m = G[w.id].userData.muzzle; return m ? out.set(...m).applyMatrix4(G[w.id].matrixWorld) : out.copy(rig.position); },
    // w: the row; a: how far raised (0..1); d: unit aim direction; right: the holder's right; swing: 1 just fired -> 0; gone: the hand is empty for a moment
    pose(w, { a, d, right, swing = 0, gone = false }) {
      for (const k in G) G[k].visible = !!w && k === w.id && !gone && P.root.visible; if (!w || !P.root.visible) return;
      const B = P.bones, rec = swing * swing; P.root.updateMatrixWorld(true); B.RightArm.getWorldPosition(S);
      if (a > 0.01) {
        if (w.hold === 'pistol') { H.copy(S).addScaledVector(d, 0.47 - rec * 0.05).addScaledVector(right, -0.1).addScaledVector(UP, -0.02 + rec * 0.05); pole.copy(right).multiplyScalar(0.5).addScaledVector(UP, -1); }
        else if (w.hold === 'shoulder') { H.copy(S).addScaledVector(d, 0.24 - rec * 0.08).addScaledVector(right, 0.03).addScaledVector(UP, -0.1); pole.copy(right).multiplyScalar(0.8).addScaledVector(UP, -1); }
        else { const k = swing > 0 ? 1 - swing : 0, th = swing > 0 ? THREE.MathUtils.lerp(-0.6, 1.35, Math.min(1, k * 2.2)) : -0.75 + 0.05 * Math.sin(performance.now() / 300); H.copy(S).addScaledVector(d, 0.42 * Math.sin(th)).addScaledVector(UP, 0.42 * Math.cos(th)).addScaledVector(right, 0.1); pole.copy(right); }
        ik2(B.RightArm, B.RightForeArm, B.RightHand, H, pole, a);
        if (w.hold !== 'high') { B.LeftArm.getWorldPosition(E); if (w.hold === 'pistol') T.copy(H).addScaledVector(right, -0.045).addScaledVector(UP, -0.035).addScaledVector(d, 0.005); else T.copy(H).addScaledVector(d, 0.27).addScaledVector(right, -0.03); pole.copy(right).multiplyScalar(-0.7).addScaledVector(UP, -1); ik2(B.LeftArm, B.LeftForeArm, B.LeftHand, T, pole, a); curl('Left', 0.85 * a); }
      }
      curl('Right', 0.95);
      // the hand turns to point along the barrel
      B.RightHand.getWorldPosition(H); B.RightForeArm.getWorldPosition(E); hd.copy(H).sub(E).normalize(); const along = a > 0.5 ? C.copy(d) : C.copy(hd), g = grip?.Right;
      if (g && w.hold !== 'high') { N.copy(right).multiplyScalar(-1); N.addScaledVector(along, -N.dot(along)).normalize(); m1.makeBasis(g.F, g.N, T.crossVectors(g.F, g.N)); m2.makeBasis(along, N, E.crossVectors(along, N)); setWorldQuat(B.RightHand, qa.setFromRotationMatrix(m2.multiply(m1.transpose()))); B.RightHand.updateMatrixWorld(true); }
      rig.position.copy(H).addScaledVector(along, 0.085).addScaledVector(right, -0.022);
      const up = a > 0.5 ? UP : (Math.abs(along.y) > 0.85 ? pole.set(Math.sin(P.root.rotation.y), 0, Math.cos(P.root.rotation.y)) : UP); mt.lookAt(along, O.set(0, 0, 0), up); rig.quaternion.setFromRotationMatrix(mt); if (w.hold === 'high') rig.position.copy(H).addScaledVector(hd, 0.1);
      if (rec > 0.01 && w.hold !== 'high') rig.rotateX(-rec * 0.12);
    },
    dispose() { rig.removeFromParent(); cell.removeFromParent(); },
  };
}
