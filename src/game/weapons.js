// What you can hold. Each weapon is one row of data; WEAPONS.on = false takes them all out (the "shopping only" version).
// No blood. How much each one takes is `dmg` (a person has 100, a hit to the head counts four times); what happens to whoever
// is hit is decided in world/crowd-react.js, and between players on the server.
import * as THREE from 'three';
import { createHolder, models } from './hold.js';
import { ik2 } from '../world/mixamo.js';

export const WEAPONS = { on: true };
export const LIST = [
  { id: 'pistol', name: 'אקדח', mode: 'ray', rate: 0.24, range: 80, power: 2.3, dmg: 40, mag: 12, load: 1.35, r: 0.05, sound: 'shot', alarm: 48, hold: 'pistol' },
  { id: 'flipflop', name: 'כפכף', mode: 'throw', rate: 0.55, speed: 21, g: 7, power: 3.2, dmg: 12, r: 0.12, sound: 'whoosh', alarm: 7, hold: 'high' },
  { id: 'water', name: 'אקדח מים', mode: 'stream', rate: 0.05, speed: 17, g: 9, power: 0, r: 0.1, sound: 'squirt', alarm: 0, hold: 'pistol', auto: true },
  { id: 'falafel', name: 'בזוקת פלאפל', mode: 'throw', rate: 1.15, speed: 30, g: 6, power: 5, dmg: 170, r: 0.14, blast: 3.4, sound: 'launch', alarm: 42, hold: 'shoulder' },
];
export const FIST = { id: 'fist', name: 'ידיים', mode: 'melee', rate: 0.44, reach: 1.6, power: 2.1, dmg: 26, alarm: 7 };
const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, UP = new THREE.Vector3(0, 1, 0);

export const ICONS = {
  none: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12m0-1V5a1.5 1.5 0 0 1 3 0v6m0 0V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2 6.5-5.500 6.500S6.500 18.500 5 15.500l-1-2c-.5-1.200 1-2 2-1l2 2"/>',
  flipflop: '<path d="M12 2.500c3.500 0 4.500 4 4 7.500-.4 2.700-1 4-.6 7 .3 2.600-1 4.500-3.400 4.500S8.300 19.600 8.600 17c.4-3-.2-4.300-.6-7-.5-3.500.500-7.500 4-7.500Z"/><path d="M12 6.500c-.5 3-2 4.500-3.500 5.500M12 6.500c.5 3 2 4.500 3.500 5.500"/>',
  water: '<path d="M3 9h11v4H9l-1.500 7H4l1-7H3Zm11 1h4v2h-4M6 9V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3"/><path d="M20.500 9.500v3M22.500 8v6"/>',
  falafel: '<path d="M2 11h15l4-1.500v7L17 15H2Z"/><circle cx="19" cy="13" r="1.200"/><path d="M6 15v4M11 15v4M6 11l-1.500-4h7L10 11"/>',
  pistol: '<path d="M2.500 7h18v4H11l-1 2H8l-1.500 6H3l1.500-8h-2Z"/><path d="M11 11c0 1.500-.5 2-1.500 2"/>',
};

export function createWeapons({ scene, camera, avatar, walker, people, vehicles, traffic, footCam, TP, grid, groundAt, fx, audio, onShot = () => {}, onHit = () => {}, onSelf = () => {}, hud = null, settings = {} }) {
  const G = models(), body = () => !!holder?.P.root.visible; let holder = null, cur = -1, aim = 0, hot = 0, cool = 0, swing = 0, kick = 0, trigger = false, holdAim = false, target = null, tick = 0, fov0 = camera.fov, dry = true, extra = [], clip = LIST[0].mag, load = 0, tap = 0, fovS = 0, punch = 0, blow = 0, side = 0;
  const flying = [], dir = new THREE.Vector3(), eye = new THREE.Vector3(), aimPt = new THREE.Vector3(), aimDir = new THREE.Vector3(0, 0, 1), muzzle = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3(), R = new THREE.Vector3(), hd = new THREE.Vector3();
  const bind = (av) => { holder?.dispose(); holder = av?.P ? createHolder(scene, av.P) : null; }; bind(avatar);
  const targets = function* () { yield* people.agents; yield* extra; };

  // --- what a line meets first: people, cars, walls, the ground
  function cast(o, d, max, skip = null) {
    let best = { t: max, kind: null };
    for (const A of targets()) {
      if (A.hidden || A.dead || A === skip) continue; const down = A.free?.mode === 'fall' && A.free.t > 0.5, r = down ? 0.7 : 0.3, top = down ? 0.45 : A.seat ? 1.35 : 1.78, ox = o.x - A.x, oz = o.z - A.z, a = d.x * d.x + d.z * d.z; if (a < 1e-6) continue;
      const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, k = b * b - a * c; if (k < 0) continue; const t = (-b - Math.sqrt(k)) / a; if (t < 0 || t > best.t) continue; const y = o.y + d.y * t - A.P.root.position.y; if (y < 0 || y > top) continue; best = { t, kind: 'person', A, head: !down && y > (A.seat ? 1.06 : 1.44) && Math.abs(ox * d.z - oz * d.x) / Math.sqrt(a) < 0.2 };
    }
    const disc = (c, h, ref) => { const ox = o.x - c.x, oz = o.z - c.z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, q = ox * ox + oz * oz - c.r * c.r, k = b * b - a * q; if (k < 0 || a < 1e-6) return; const t = (-b - Math.sqrt(k)) / a; if (t < 0 || t > best.t) return; const y = o.y + d.y * t; if (y < 0 || y > h) return; const nx = (ox + d.x * t) / c.r, nz = (oz + d.z * t) / c.r; best = { t, kind: 'car', n: { x: nx, y: 0, z: nz }, car: ref }; };
    for (const e of vehicles.list) if (!e.v.ridden) for (const c of e.v.circlesWorld) disc(c, e.v.groundY + 1.4, e); for (const c of traffic.colliders) if (c.r > 0.3) disc(c, 1.55, c);
    for (let s = 0; s < best.t; s += 7) {   // boxes, a stretch of the line at a time
      const e = Math.min(best.t, s + 7), x0 = o.x + d.x * s, x1 = o.x + d.x * e, z0 = o.z + d.z * s, z1 = o.z + d.z * e;
      grid.query(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), (q) => {
        if (!q.min) { if (q.r > 0.08) disc(q, 3, null); if (best.car === null && best.kind === 'car') best.kind = 'wall'; return false; }
        let a = -1e9, b = 1e9, n = null; for (const k of ['x', 'y', 'z']) { if (Math.abs(d[k]) < 1e-7) { if (o[k] < q.min[k] || o[k] > q.max[k]) return false; continue; } let u = (q.min[k] - o[k]) / d[k], w = (q.max[k] - o[k]) / d[k], sg = -1; if (u > w) { [u, w] = [w, u]; sg = 1; } if (u > a) { a = u; n = { x: 0, y: 0, z: 0, [k]: sg }; } b = Math.min(b, w); if (a > b) return false; }
        if (a > 0 && a < best.t) best = { t: a, kind: 'wall', n }; return false;
      });
      if (best.t < e) break;
    }
    if (d.y < -1e-4) { let t = (groundAt(o.x, o.z) - o.y) / d.y; if (t > 0 && t < best.t + 5) { t = (groundAt(o.x + d.x * t, o.z + d.z * t) - o.y) / d.y; if (t > 0 && t < best.t) best = { t, kind: 'ground', n: { x: 0, y: 1, z: 0 } }; } }
    best.p = { x: o.x + d.x * best.t, y: o.y + d.y * best.t, z: o.z + d.z * best.t }; return best;
  }
  const RX = () => people.reactions;

  // the point under the sight, helped toward a person close to it (more on touch screens)
  function sight(least = 0) {
    camera.getWorldDirection(dir); eye.copy(camera.position); const from = Math.hypot(eye.x - walker.pos.x, eye.z - walker.pos.y) + 0.35; eye.addScaledVector(dir, from);
    let hit = cast(eye, dir, 90); target = hit.kind === 'person' ? hit.A : null;
    if (!target) { const cone = Math.tan(THREE.MathUtils.degToRad(Math.max(least, settings.assist?.() ?? 2))); let bs = 1; for (const A of targets()) { if (A.hidden || A.dead || !A.visible) continue; T.set(A.x - eye.x, A.P.root.position.y + (A.free?.mode === 'fall' ? 0.3 : 1.15) - eye.y, A.z - eye.z); const l = T.dot(dir); if (l < 1 || l > 34) continue; const off = Math.sqrt(Math.max(0, T.lengthSq() - l * l)) / l / cone; if (off < bs && RX()?.seen(A, eye.x, eye.z) !== false) { bs = off; target = A; } } if (target) { aimPt.set(target.x, target.P.root.position.y + (target.free?.mode === 'fall' ? 0.3 : 1.15), target.z); return; } }
    aimPt.set(hit.p.x, hit.p.y, hit.p.z);
  }

  // someone hit: one of the crowd is hurt here; another player is told (theirs to fall); a shot by someone else only moves this crowd
  let foreign = false;
  function strike(w, A, dx, dz, power, { head = false, k = 1 } = {}) {
    const up = !!w.blast && k > 0.35, dmg = (w.dmg ?? 0) * k * (head ? 4 : 1); let what = '';
    if (!A.remote) what = RX()?.hurt(A, dmg, { dx, dz, power: up ? power * 1.25 : power, fall: w.id === 'flipflop' || !!w.blast, air: up ? 2.2 + 2.4 * k : 0, turns: up && k > 0.8 ? 1 : 0 }) ?? ''; if (!foreign) onHit({ weapon: w, A, dx, dz, power, dmg, head, what, k });
  }
  function land(w, h, d, from, theirs = false) { foreign = theirs; try { landed(w, h, d, from); } finally { foreign = false; } }
  function landed(w, h, d, from) {
    const p = h.p, n = h.n ?? { x: -d.x, y: 0.2, z: -d.z };
    if (w.id === 'water') { fx.drops(p, n, 3); if (h.A && !h.A.remote) RX()?.splash(h.A, from.x, from.z); return; }
    if (w.blast) {
      fx.falafel(p); audio.fx?.('boom', p); if (h.kind === 'wall' || h.kind === 'ground') { fx.mark(p, n, 0.55, 0xe9ddbb); for (let i = 0; i < 4; i++) fx.mark({ x: p.x + (n.x ? 0 : (Math.random() - 0.5) * 1.8), y: p.y + (n.y ? 0 : (Math.random() - 0.5) * 1.4), z: p.z + (n.z ? 0 : (Math.random() - 0.5) * 1.8) }, n, 0.08 + Math.random() * 0.14, [0xe9ddbb, 0xb9762f, 0x6f8a3a][i % 3]); }
      for (const A of targets()) { if (A.hidden || A.dead) continue; const dx = A.x - p.x, dz = A.z - p.z, l = Math.hypot(dx, dz); if (l < w.blast) { const k = clamp(1.15 - l / w.blast, 0, 1); strike(w, A, dx || d.x, dz || d.z, w.power * k, { k }); } }
      if (!foreign) { const dx = walker.pos.x - p.x, dz = walker.pos.y - p.z, l = Math.hypot(dx, dz); if (l < w.blast * 0.75) onSelf(clamp(1.1 - l / w.blast, 0, 1), dx || d.x, dz || d.z); }
      RX()?.trigger({ kind: 'boom', x: p.x, z: p.z, radius: w.alarm }); if (!foreign) onShot({ weapon: w, at: p, boom: true });
      const near = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); if (near < 22) kick = Math.max(kick, 1.4 * (1 - near / 22)); if (h.kind === 'car') carHit(h); return;
    }
    if (h.kind === 'person') { strike(w, h.A, d.x, d.z, w.power, { head: h.head }); audio.fx?.(w.id === 'flipflop' ? 'slap' : 'thump', p); fx.dust(p, n, [0.95, 0.92, 0.85], 0.7); }
    else if (h.kind === 'car') { fx.sparks(p, n); audio.fx?.('thump', p); carHit(h); }
    else if (h.kind) { fx.dust(p, n); if (w.mode === 'ray') fx.mark(p, n, 0.035, 0x26221e); audio.fx?.(w.id === 'flipflop' ? 'slap' : 'thump', p); }
    if (w.alarm && w.mode === 'throw') RX()?.trigger({ kind: 'crash', x: p.x, z: p.z, radius: h.kind === 'person' ? w.alarm : 3 });
  }
  function carHit(h) { audio.horn?.({ x: h.p.x, z: h.p.z, classic: false }); setTimeout(() => audio.horn?.({ x: h.p.x, z: h.p.z, classic: false }), 700); }

  // the hands: whoever is closest in front, within reach
  function hitOut() {
    let best = null, bd = FIST.reach; const fx = -Math.sin(walker.yaw), fz = -Math.cos(walker.yaw); for (const A of targets()) { if (A.hidden || A.dead) continue; const dx = A.x - walker.pos.x, dz = A.z - walker.pos.y, l = Math.hypot(dx, dz); if (l > bd || (l > 0.5 && (dx * fx + dz * fz) / l < 0.55)) continue; bd = l; best = A; }
    if (!best) return; const p = { x: best.x, y: walker.feetY + 1.35, z: best.z }; strike(FIST, best, fx, fz, FIST.power); audio.fx?.('thump', p); fx3(p); RX()?.trigger({ kind: 'crash', x: best.x, z: best.z, radius: FIST.alarm }); kick = Math.max(kick, 0.4);
  }
  const fx3 = (p) => fx.dust(p, { x: 0, y: 1, z: 0 }, [0.95, 0.92, 0.85], 0.5);
  function box() {   // one arm goes out, the other stays up in front of the face
    if (!holder || !body() || swing <= 0) return; const P = holder.P, B = P.bones, k = 1 - swing, ext = Math.sin(Math.PI * Math.min(1, k * 1.3)), w = Math.min(1, k * 7, swing * 5), F = T.set(-Math.sin(walker.yaw), 0, -Math.cos(walker.yaw)).clone(), Rt = walkerRight().clone(); P.root.updateMatrixWorld(true);
    for (const [i, s] of ['Right', 'Left'].entries()) { const sx = i ? -1 : 1, e = i === side ? ext : 0; B[s + 'Arm'].getWorldPosition(S); S.addScaledVector(F, 0.2 + 0.36 * e).addScaledVector(Rt, -sx * (0.04 + 0.1 * e)).addScaledVector(UP, 0.02 * e); hd.copy(Rt).multiplyScalar(sx * 0.7).addScaledVector(UP, -0.8); ik2(B[s + 'Arm'], B[s + 'ForeArm'], B[s + 'Hand'], S, hd, w); }
  }
  // out of the window of the car: from the side the shot goes to
  function fromCar(v) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw), sd = Math.sign((aimPt.x - v.x) * c - (aimPt.z - v.z) * s) || -1, o = (v.spec.width ?? 1.8) / 2 + 0.12; muzzle.set(v.x + c * sd * o - s * 0.25, v.groundY + 1.18, v.z - s * sd * o - c * 0.25); }
  function reload() { const w = LIST[0]; if (load > 0 || clip >= w.mag) return; load = w.load; audio.fx?.('empty', { x: walker.pos.x, y: 1.3, z: walker.pos.y }); hud?.ammo(clip, w.mag, true); }

  function fire(w, car = null) {
    if (w.mag) { if (load > 0) return; if (clip <= 0) return reload(); clip--; hud?.ammo(clip, w.mag); if (!clip) reload(); }
    cool = w.rate; hot = 2.2; swing = 1; sight(car ? 11 : 0); car ? fromCar(car) : track(); const from = muzzle.clone(); aimDir.copy(aimPt).sub(from); if (w.mode === 'throw' && target && target.speed > 0.3) { const T0 = aimDir.length() / w.speed, h = target.free?.dodge > 0 ? target.free.dodgeH : target.heading, k = target.speed * T0 * 0.82; aimDir.x += Math.sin(h) * k; aimDir.z += Math.cos(h) * k; }   // (someone running: throw to where they will be)
    const dist = aimDir.length(); aimDir.normalize();
    if (dist < 1.2 || (!car && aimDir.dot(dir) < 0.3)) aimDir.copy(dir);
    if (w.sound !== 'squirt' || (tick++ % 2 === 0)) audio.fx?.(w.sound, from);
    if (w.mode === 'ray') { fx.flash(from, aimDir); kick = Math.max(kick, 0.35); const h = cast(from, aimDir, w.range); land(w, h, aimDir, from); fx.bit(from.x, from.y, from.z, walkerRight().x * 1.6, 1.8, walkerRight().z * 1.6, { r: 0.012, color: 0xd6b24a, life: 1.5, stretch: 2.4 }); RX()?.trigger({ kind: 'shot', x: from.x, z: from.z, radius: w.alarm }); onShot({ weapon: w, at: from, dir: aimDir }); return; }
    const v = aimDir.clone().multiplyScalar(w.speed), t = Math.min(1.2, dist / w.speed); v.y += 0.5 * w.g * t;   // (lobbed to land on the sight)
    if (w.mode === 'stream') { v.x += (Math.random() - 0.5) * 0.7; v.y += (Math.random() - 0.5) * 0.7; v.z += (Math.random() - 0.5) * 0.7; }
    const o = { w, p: from, v, t: 0, mesh: null }; if (w.mode === 'throw') { o.mesh = w.id === 'flipflop' ? G.flipflop.clone() : new THREE.Mesh(ballGeo, ballMat); o.mesh.visible = true; o.mesh.position.copy(from); scene.add(o.mesh); } flying.push(o); onShot({ weapon: w, at: from, dir: aimDir, v });
    if (w.id === 'falafel') { kick = Math.max(kick, 0.5); fx.dust(from, aimDir, [0.9, 0.86, 0.76], 1.5); }
  }
  const ballGeo = new THREE.IcosahedronGeometry(0.11, 2), ballMat = new THREE.MeshStandardMaterial({ color: 0xa8672a, roughness: 0.95 }); { const p = ballGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.07 * Math.sin(x * 90 + y * 70) * Math.cos(z * 80 + y * 40); p.setXYZ(i, x * k, y * k, z * k); } ballGeo.computeVertexNormals(); }
  const walkerRight = () => R.set(Math.cos(walker.yaw), 0, -Math.sin(walker.yaw));

  function fly(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const o = flying[i]; o.t += dt; const l = o.v.length() * dt, d = T.copy(o.v).normalize().clone(), h = cast(o.p, d, l + o.w.r); 
      if (h.kind || o.t > 3) { if (h.kind) land(o.w, h, d, o.p, o.remote); o.mesh?.removeFromParent(); flying.splice(i, 1); continue; }
      o.p.addScaledVector(o.v, dt); o.v.y -= o.w.g * dt;
      if (o.mesh) { o.mesh.position.copy(o.p); o.mesh.rotation.x += dt * (o.w.id === 'flipflop' ? 22 : 9); o.mesh.rotation.y += dt * 5; if (o.w.blast) fx.puff(o.p.x, o.p.y, o.p.z, 0, 0.2, 0, { size: 0.1, grow: 0.35, color: [0.86, 0.8, 0.68], a: 0.3, life: 0.45 }); }
      else for (let k = 0; k < 2; k++) fx.puff(o.p.x - o.v.x * dt * k / 2, o.p.y - o.v.y * dt * k / 2, o.p.z - o.v.z * dt * k / 2, 0, 0, 0, { size: 0.05, grow: 0.05, color: [0.82, 0.92, 0.98], a: 0.55, life: 0.09 });
    }
  }

  // --- the arms and the thing in the hand (after the avatar has been posed)
  function track() {   // where the muzzle is
    const w = LIST[cur]; if (!w) return; if (body() && holder) { holder.muzzle(w, muzzle); return; }
    camera.getWorldDirection(hd); muzzle.set(walker.pos.x, walker.feetY + 1.42 + walker.airY, walker.pos.y).addScaledVector(hd, 0.5).addScaledVector(walkerRight(), 0.18);
  }
  function pose() {
    const w = LIST[cur]; if (!holder) return; if (!w || !body()) return holder.hide();
    camera.getWorldDirection(hd); T.copy(aimPt).sub(holder.shoulder(S)).normalize(); if (T.dot(hd) < 0.4) T.copy(hd);
    holder.pose(w, { a: aim * (load > 0 && w.mag ? 0.55 : 1), d: T.clone(), right: walkerRight(), swing, gone: w.id === 'flipflop' && cool > w.rate * 0.45 });
  }

  const api = {
    list: LIST, cast, flying, bind, get holder() { return holder; }, set extra(a) { extra = a; },
    get current() { return LIST[cur] ?? null; }, get index() { return cur; }, get aiming() { return (aim > 0.4 && cur >= 0) || punch > 0; }, reload, get clip() { return clip; }, get loading() { return load > 0; }, get target() { return target; }, get aim() { return aim; },
    select(i) { if (!WEAPONS.on) return; cur = i < -1 ? LIST.length - 1 : i >= LIST.length ? -1 : i; cool = Math.max(cool, 0.2); trigger = false; tap = 0; hud?.weapon(LIST[cur] ?? null); hud?.ammo(clip, LIST[cur]?.mag ?? 0, load > 0); },
    next(s = 1) { api.select(cur + s); }, trigger(on) { if (on && !trigger) { dry = false; tap = 0.5; } trigger = on; }, holdAim(on) { holdAim = on; }, get holding() { return holdAim; }, get firing() { return trigger && aim > 0.55 && cur >= 0; },
    fire(i = cur) { if (i >= 0) { if (i !== cur) api.select(i); aim = 1; fire(LIST[cur]); } },
    // a shot by someone else (multiplayer): the same flight and bang, seen from their hand
    remote(i, from, d) { const w = LIST[i]; if (!w || !WEAPONS.on) return; const p = new THREE.Vector3(from.x, from.y, from.z), v = new THREE.Vector3(d.x, d.y, d.z), sp = v.length(); v.normalize(); if (w.sound !== 'squirt' || tick++ % 2 === 0) audio.fx?.(w.sound, p); if (w.mode === 'ray') { fx.flash(p, v); land(w, cast(p, v, w.range), v, p, true); RX()?.trigger({ kind: 'shot', x: p.x, z: p.z, radius: w.alarm }); return; } const mesh = w.mode === 'throw' ? (w.id === 'flipflop' ? G.flipflop.clone() : new THREE.Mesh(ballGeo, ballMat)) : null; if (mesh) { mesh.visible = true; scene.add(mesh); } flying.push({ w, p, v: v.multiplyScalar(sp > 2 ? sp : w.speed), t: 0, mesh, remote: true }); },
    // car: the body of the car the player drives, when there is a free hand for the pistol
    update(dt, { riding = false, car = null } = {}) {
      const w = LIST[cur], on = !!w && !riding, pull = trigger || tap > 0; tap -= dt; cool -= dt;   // (a tap shorter than a frame, or while the arm is still coming up, counts)
      hot -= dt; punch -= dt; swing = Math.max(0, swing - dt * (w?.hold === 'high' ? 3.4 : !w && !riding ? 2.9 : 7));
      if (load > 0 && (load -= dt) <= 0) { clip = LIST[0].mag; audio.fx?.('blip', { x: walker.pos.x, y: 1.3, z: walker.pos.y }); hud?.ammo(clip, LIST[cur]?.mag || car ? LIST[0].mag : 0); }
      if (car && WEAPONS.on) { if (pull && cool <= 0 && !dry) { dry = true; tap = 0; fire(LIST[0], car); } if (hot > 0) sight(11); else target = null; }
      if (!w && !riding && WEAPONS.on) { if (pull && !dry && cool <= 0) { dry = true; tap = 0; cool = FIST.rate; swing = 1; side ^= 1; punch = 0.5; blow = 0.13; audio.fx?.('whoosh', { x: walker.pos.x, y: 1.3, z: walker.pos.y }); } if (blow > 0 && (blow -= dt) <= 0) hitOut(); } else blow = 0;
      kick = damp(kick, 0, 7, dt);
      if (on && pull && cool <= 0 && (w.auto || !dry)) { dry = true; if (aim > 0.55 || !body()) { tap = 0; fire(w); } else { hot = 2.2; dry = false; } }
      const want = on && (holdAim || hot > 0 || pull) ? 1 : 0; aim = damp(aim, want, want ? 14 : 6, dt); if (aim < 0.003) aim = 0;
      if (aim > 0.05) { sight(); if (target && !target.remote && w && w.id !== 'water' && aim > 0.6 && RX() && Math.hypot(target.x - walker.pos.x, target.z - walker.pos.y) < 22) RX().aimAt(target, walker.pos.x, walker.pos.y);
        // on a phone or a controller the sight is drawn a little toward whoever is under it
        if (target && settings.magnet?.() && !riding) { const wx = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dx = target.x - camera.position.x, dz = target.z - camera.position.z, l = Math.hypot(dx, dz), a = wx(Math.atan2(-dx, -dz) - walker.yaw), b = Math.atan2(target.P.root.position.y + 1.2 - camera.position.y, l) - walker.pitch; if (l > 1.5 && Math.abs(a) < 0.16) { walker.yaw += a * Math.min(1, dt * 2.6); if (Math.abs(b) < 0.2) walker.pitch += b * Math.min(1, dt * 1.6); } }
      } else if (!car) target = null;
      TP.arm = THREE.MathUtils.lerp(3.0, 1.75, aim) + 1.9 * (TP.fall ?? 0); TP.side = THREE.MathUtils.lerp(0.4, 0.52, aim); walker.aiming = aim > 0.4 || punch > 0; if (!riding) { const f = fov0 - 12 * aim + (settings.calm?.() ? 0 : 7) * clamp((walker.speed - 5) / 2.2, 0, 1) * (1 - aim); fovS = damp(fovS || f, f, 7, dt); if (Math.abs(camera.fov - fovS) > 0.05) { camera.fov = fovS; camera.updateProjectionMatrix(); } }
      fly(dt); if (on) { pose(); track(); } else { holder?.hide(); if (!w && !riding) box(); } hud?.sight((aim > 0.3 && on) || (!!car && hot > 0), !!target);
      if (kick > 0.02 && !settings.calm?.()) { camera.rotation.x += (Math.random() - 0.5) * 0.012 * kick; camera.rotation.y += (Math.random() - 0.5) * 0.012 * kick; }
    },
  };
  return api;
}
