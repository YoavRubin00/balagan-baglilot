// Playing together: the other players' bodies, names, cars and shots, and what this player does told to the server.
// The crowd and the traffic are each player's own; players, the cars they drive, shots and knock-downs are shared.
import * as THREE from 'three';
import { SPAWN } from '../world/layout.js';
import { createNet, Track, DELAY, MODE } from './net.js';
import { createAvatar } from '../player/avatar.js';
import { createHolder } from '../game/hold.js';
import { LIST, WEAPONS } from '../game/weapons.js';
import { PHRASES } from './phrases.js';
import { RULES, serverRules } from '../game/rules.js';
import { tumble } from '../world/crowd-react.js';

const CSS = `#names { position: fixed; inset: 0; z-index: 2; pointer-events: none; overflow: hidden; direction: rtl; }
#names b { position: absolute; left: 0; top: 0; font: 700 14px/1 "Heebo Text", Arial, sans-serif; color: #fff; text-shadow: 0 0 3px #000, 0 1px 4px rgba(0,0,0,.8); white-space: nowrap; opacity: 0; will-change: transform; }
.set-big #names b { font-size: 19px; } .set-contrast #names b { background: #000; padding: 4px 7px; border-radius: 6px; text-shadow: none; }`;
const BODIES = ['hatch', 'sedan', 'wagon', 'coupe', 'crossover', 'suv', 'pickup', 'hero', 'bike', 'atv'], FALL = 2.2, UPT = 1.4, NEAR_NAME = 35;
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt)), clamp = THREE.MathUtils.clamp;

export function createOnline({ scene, camera, assets, vehicles, beach, walker, people, weapons, bubbles, hud, onHitMe = null, onDown = null, onCount = null, onStatus = null }) {
  let placed = false;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS })); const names = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'names', ariaHidden: 'true' }));
  const all = new Map(), keys = new Map(), paints = vehicles.paints, v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), dir = new THREE.Vector3(), right = new THREE.Vector3(), O = new THREE.Vector3(); let targets = [], built = 0, dodgeT = 0, myKey = -1, mine = null;
  const colorIx = (c) => { let i = paints.indexOf(c); if (i < 0) { const r = c >> 16, g = (c >> 8) & 255, b = c & 255; let bd = 1e9; paints.forEach((p, k) => { const d = (r - (p >> 16)) ** 2 + (g - ((p >> 8) & 255)) ** 2 + (b - (p & 255)) ** 2; if (d < bd) { bd = d; i = k; } }); } return Math.max(0, i); };

  // --- who is here
  function add(p) {
    if (all.has(p.id)) remove(p.id); const label = names.appendChild(document.createElement('b')); label.textContent = p.name;
    all.set(p.id, { id: p.id, remote: true, name: p.name, look: p.look, index: p.id, track: new Track(), s: {}, on: false, avatar: null, P: null, holder: null, w: null, ride: null, rideKey: -1, drive: { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, steer: 0 }, aim: 0, swing: 0, spray: 0, free: null, pw: { hands: 0, cower: 0 }, hidden: true, visible: false, x: 0, z: 0, heading: 0, label, shown: false });
    count();
  }
  function remove(id) { const R = all.get(id); if (!R) return; if (R.ride) leave(R); R.avatar?.dispose(); R.holder?.dispose(); R.label.remove(); all.delete(id); count(); }
  const count = () => { targets = [...all.values()]; weapons.extra = targets.filter((R) => R.P); onCount?.(all.size + 1); };
  function build(R) {
    const w = R.w = { pos: new THREE.Vector2(R.s.x, R.s.z), vel: new THREE.Vector2(), feetY: walker.world.heightAt(R.s.x, R.s.z, 0.6), airY: 0, vy: 0, yaw: R.s.yaw, speed: 0 };
    R.avatar = createAvatar(scene, assets, { walker: w, groundAt: beach.groundAt, waterDepthAt: beach.waterDepthAt, look: R.look }); R.P = R.avatar.P; R.holder = createHolder(scene, R.P); weapons.extra = targets.filter((q) => q.P);
  }

  // --- their cars
  const keyOf = (id) => { for (const [k, c] of keys) if (c.by === id) return k; return -1; };
  function ride(R) {
    const k = keyOf(R.id), s = R.s, body = BODIES[s.body] ?? 'hatch', D = R.drive; let e = k >= 0 ? vehicles.takeKey(k) : null; if (e && e.body !== body) e = null;
    if (!e) e = vehicles.spawnGuest(body, paints[s.color] ?? paints[0], { x: s.x, z: s.z, yaw: s.yaw }); if (!e) return; R.ride = e; R.rideKey = e.origin === 'guest' ? -1 : k; e.remote = D;
  }
  function leave(R) {
    const e = R.ride; R.ride = null; if (e.origin === 'guest') { vehicles.removeNpc(e); return; } e.remote = null; const c = keys.get(R.rideKey); if (c && !c.by && c.pos) vehicles.put(e, c.pos); else vehicles.put(e, null); R.rideKey = -1;
  }
  // someone else falls: for a moment, or for good (until they turn up again)
  const lie = (R, m, dead) => { const air = m.air ?? 0; R.free = { mode: 'fall', t: 0, delay: 0, down: dead ? Infinity : FALL, dead, fx: m.dx ?? 0, fz: m.dz ?? 1, slide: 0, ...(dead ? { limp: Array.from({ length: 5 }, Math.random) } : {}), ...(air ? { thrown: true, y: 0.02, vy: air, air: 2 * air / 9.8 + 0.12, flip: -1, turns: m.sp > 13 ? 1 : 0 } : {}) }; R.dead = dead; };
  const net = createNet({
    on: {
      status: (s) => { onStatus?.(s); },
      lost: () => { for (const id of [...all.keys()]) remove(id); },
      hi(m) {
        // everyone starts at the same spot: those who join stand in rows, not inside each other
        if (!placed && Math.hypot(walker.pos.x - SPAWN.x, walker.pos.y - SPAWN.z) < 0.5) { const k = m.id % 24, x = SPAWN.x + [0, 1.5, -1.5, 3][k % 4], z = SPAWN.z - Math.floor(k / 4) * 1.6; if (!walker.blocked(x, z)) walker.teleport(x, z); } placed = true;
        for (const id of [...all.keys()]) remove(id); for (const k of keys.keys()) vehicles.sendHome(k); keys.clear(); if (!m.weapons && WEAPONS.on) { weapons.select(-1); WEAPONS.on = false; } serverRules(m);
        for (const p of m.players) add(p); for (const [k, by, pos] of m.cars) { keys.set(k, { by, pos }); if (!by && pos) { const e = vehicles.takeKey(k); if (e) vehicles.put(e, pos); } }
        const e = vehicles.currentEntry; myKey = -1; if (e) claim(e); count();
      },
      new: add, bye: (m) => remove(m.id),
      state(t, s) { if (s.id === net.id) return; const R = all.get(s.id); if (R) R.track.push(t, s); },
      car(m) {
        const was = keys.get(m.k); keys.set(m.k, { by: m.by, pos: was?.pos ?? null }); if (m.by === net.id || myKey !== m.k) return;
        myKey = -1; vehicles.dismount(); hud.task('מישהו הקדים אותך לרכב הזה.', 3);
      },
      left(m) { keys.set(m.k, { by: 0, pos: m.pos }); if (targets.some((R) => R.ride && R.rideKey === m.k)) return; const e = vehicles.takeKey(m.k); if (e && m.pos) vehicles.put(e, m.pos); },
      back(m) { keys.delete(m.k); vehicles.sendHome(m.k); },
      shot(m) { const R = all.get(m.id), w = LIST[m.w]; if (!R?.P || !w) return; R.swing = 1; O.set(...m.o); if (R.visible && w.hold !== 'high') { R.holder.muzzle(w, v1); if (v1.distanceTo(O) < 3) O.copy(v1); } weapons.remote(m.w, O, dir.set(...m.d)); },
      hit(m) {
        const by = all.get(m.by)?.name ?? ''; m.air = m.sp >= 7.8 ? Math.min(5.2, 1.5 + m.sp * 0.15) : m.w === 3 && m.fall ? 3 : 0; if (m.id === net.id) { onHitMe?.(m, by); return; } const R = all.get(m.id); if (m.dead && m.by === net.id && R) { hud.mark?.(2); onDown?.(R); } if (!R?.P) return; if (m.dead || m.fall) lie(R, m, !!m.dead);
      },
      do(m) { const R = all.get(m.id); if (!R?.P || !R.visible) return; const p = PHRASES[m.e]; if (p) bubbles.say(R, p, 3.2); },
    },
  });
  vehicles.keep = (e) => keys.has(vehicles.keyOf(e));

  // --- what this player drives
  function claim(e) { myKey = vehicles.keyOf(e); if (myKey >= 0) net.send({ t: 'car', k: myKey }); }
  function unclaim(e) { if (myKey >= 0) net.send({ t: 'left', k: myKey, pos: [e.v.x, e.v.z, e.v.yaw] }); myKey = -1; }

  // a car driven by someone else coming at this player on foot: out of the way by itself
  function dodge(R, dt) {
    const s = R.drive, sp = Math.hypot(s.vx, s.vz); if (sp < 3 || dodgeT > 0 || vehicles.riding || !walker.active) return; const rx = walker.pos.x - s.x, rz = walker.pos.y - s.z, t = (rx * s.vx + rz * s.vz) / (sp * sp); if (t < 0 || t > 0.85) return;
    const mx = rx - s.vx * t, mz = rz - s.vz * t; if (Math.hypot(mx, mz) > 1.75) return; const g = Math.sign(mx * -s.vz + mz * s.vx) || 1; dodgeT = 0.9; let px = -s.vz / sp * g, pz = s.vx / sp * g; if (walker.blocked(walker.pos.x + px, walker.pos.y + pz)) { px = -px; pz = -pz; } walker.push.set(px * 7, pz * 7); walker.jumpReq = true; hud.task('קפצת הצידה.', 1.6);
  }

  const api = {
    net, all, keys, get count() { return all.size + 1; }, get room() { return net.room; }, names: () => targets.map((R) => R.name), on: () => targets.filter((R) => R.on).map((R) => ({ x: R.s.x, z: R.s.z })),
    start(o) { net.start(o); }, stop() { net.stop(); for (const id of [...all.keys()]) remove(id); },
    shot(i, from, d) { net.send({ t: 'shot', w: i, o: [from.x, from.y, from.z], d: [d.x, d.y, d.z] }); }, hit(R, i, dx, dz, k = 1, head = false) { net.send({ t: 'hit', id: R.id, w: i, dx, dz, k: +k.toFixed(2), h: head ? 1 : 0 }); }, over(R, sp, dx, dz) { net.send({ t: 'over', id: R.id, sp: +sp.toFixed(1), dx, dz }); }, died() { net.send({ t: 'died' }); }, say(i) { net.send({ t: 'do', e: i }); },
    // before the cars move: where everyone is now
    pre(dt) {
      if (net.status === 'off') return; dodgeT -= dt; const t = net.clock() - DELAY; built = 0; vehicles.walkers.length = 0;
      const e = vehicles.currentEntry; if (e !== mine) { if (mine) unclaim(mine); mine = e; if (e) claim(e); }
      for (const R of targets) {
        const last = R.track.last; R.on = !!last && t - last.t < 6000 && !!R.track.at(t, R.s); if (!R.on) { R.hidden = true; if (R.ride) leave(R); continue; }
        const s = R.s, car = s.mode === MODE.car || s.mode === MODE.bike; if (car) { Object.assign(R.drive, { x: s.x, z: s.z, yaw: s.yaw, vx: s.vx, vz: s.vz, steer: s.steer }); if (!R.ride) ride(R); if (!RULES.over) dodge(R, dt); } else { if (R.ride) leave(R); if (Math.abs(s.x - walker.pos.x) < 60 && Math.abs(s.z - walker.pos.y) < 60) vehicles.walkers.push({ x: s.x, z: s.z, r: s.mode === MODE.dead ? 0 : 0.35, person: true, R }); }
      }
    },
    // after this player's body: the others' bodies, arms, names
    post(dt) {
      const W = innerWidth, H = innerHeight;
      for (const R of targets) {
        if (!R.on) { if (R.avatar && R.visible) { R.avatar.hide(); R.holder.hide(); R.visible = false; } tag(R, false); continue; } if (!R.P) { if (built++ > 0) continue; build(R); }
        const s = R.s, far = Math.hypot(s.x - camera.position.x, s.z - camera.position.z), w = R.w; R.swing = Math.max(0, R.swing - dt * (LIST[s.weapon - 1]?.hold === 'high' ? 3.4 : 7)); if (R.free) { const F = R.free; F.t += dt; if (F.thrown) { tumble(F, dt); if (F.t > F.down) { F.thrown = false; F.fx *= F.flip; F.fz *= F.flip; } } if (F.t > F.down + UPT || (F.dead && s.mode !== MODE.dead && F.t > 1.5)) { R.free = null; R.dead = false; } } if (s.mode === MODE.dead && !R.free?.dead) lie(R, {}, true);
        if (far > 170) { if (R.visible) { R.avatar.hide(); R.holder.hide(); R.visible = false; } R.hidden = true; R.x = s.x; R.z = s.z; tag(R, false); continue; }
        R.P.setLevel(far < 15 ? 0 : 1);
        if (R.ride) {
          const seat = vehicles.seatOf(R.ride, v1, q1); R.avatar.sitAt(dt, seat, q1); R.holder.hide(); R.hidden = true; R.visible = true; R.x = s.x; R.z = s.z;
        } else {
          if (R.avatar.phase !== 'foot') { R.avatar.stand(); w.feetY = walker.world.heightAt(s.x, s.z, 0.6); }
          if (Math.hypot(w.pos.x - s.x, w.pos.y - s.z) > 5) w.feetY = walker.world.heightAt(s.x, s.z, 0.6); const g = walker.world.heightAt(s.x, s.z, w.feetY); w.feetY = damp(w.feetY, g, 14, dt); w.vy = dt > 0 ? damp(w.vy, (s.airY - w.airY) / dt, 20, dt) : 0; if (s.airY < 0.01) w.vy = 0; w.airY = s.airY; w.pos.set(s.x, s.z); w.vel.set(s.vx, s.vz); w.speed = Math.hypot(s.vx, s.vz); w.yaw = s.yaw;
          const down = !!R.free, wp = s.weapon ? LIST[s.weapon - 1] : null; R.aim = damp(R.aim, s.aiming && wp && !down ? 1 : 0, 14, dt); if (R.aim < 0.003) R.aim = 0;
          R.avatar.update(dt, { body: true, aim: R.aim > 0.4 }); R.visible = R.P.root.visible; R.hidden = false; R.x = s.x; R.z = s.z; R.heading = R.P.root.rotation.y; if (down) people.reactions?.pose(R);
          const cp = Math.cos(s.pitch); dir.set(-Math.sin(s.yaw) * cp, Math.sin(s.pitch), -Math.cos(s.yaw) * cp); right.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw)); if (down || !WEAPONS.on) R.holder.hide(); else R.holder.pose(wp, { a: R.aim, d: dir, right, swing: R.swing, gone: wp?.id === 'flipflop' && R.swing > 0 && R.swing < 0.8 });
          if (s.firing && wp?.mode === 'stream' && !down) { R.spray -= dt; if (R.spray <= 0) { R.spray = wp.rate; R.holder.muzzle(wp, O); v2.copy(dir).multiplyScalar(wp.speed); v2.y += 1.2; v2.x += (Math.random() - 0.5) * 0.7; v2.z += (Math.random() - 0.5) * 0.7; weapons.remote(s.weapon - 1, O, v2); } }
        }
        if (far < NEAR_NAME) { if (R.visible) R.P.bones.Head.getWorldPosition(v1); else v1.set(s.x, w.feetY + 1.7, s.z); v1.y += R.ride ? 0.75 : 0.34; v1.project(camera); const on = v1.z < 1 && Math.abs(v1.x) < 1.05 && Math.abs(v1.y) < 1.05; tag(R, on, far); if (on) { const k = clamp(9 / far, 0.62, 1.1); R.label.style.transform = `translate(${((v1.x + 1) / 2 * W).toFixed(1)}px, ${((1 - v1.y) / 2 * H).toFixed(1)}px) translate(-50%, -100%) scale(${k.toFixed(3)})`; } } else tag(R, false);
      }
    },
    tick(dt, me) { const e = vehicles.currentEntry; if (e) { me.body = BODIES.indexOf(e.body === 'hero' || e.origin === 'hero' ? 'hero' : e.body); me.color = colorIx(e.color ?? 0xb9bcbf); } net.tick(dt, me); },
  };
  function tag(R, on, far = 0) { const o = on ? clamp((NEAR_NAME - far) / 8, 0, 1) : 0; if (o === R.shown) return; R.shown = o; R.label.style.opacity = o.toFixed(2); }
  return api;
}
