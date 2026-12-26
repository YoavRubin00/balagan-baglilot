// First-person walker: pointer-lock mouse look (drag-to-look fallback), WASD with smooth
// acceleration, ground following over curbs, sand, seawall steps and the lifeguard tower
// stairs, circle-vs-box/circle collisions, head bob and sway synced to the step cycle,
// Space to jump (collisions stay at ground level; soft landing dip).
import * as THREE from 'three';
import { settings } from '../game/settings.js';
import { EYE_HEIGHT, SEA_LEVEL } from '../world/layout.js';

const WALK = 2.1, JOG = 4.7, STROLL = 7.4;   // m/s: the stick barely pushed, the ordinary pace, running (Shift, the stick all the way)
const RADIUS = 0.3;
const STEP_UP = 0.46;                   // highest ledge that can be stepped onto
const MAX_WADE = 0.5;                   // deepest water the walker goes into
const BOB = 0.025;                      // m, vertical head bob at walking pace
const GRAVITY = 9.8;
const JUMP_V = Math.sqrt(2 * GRAVITY * 0.45);   // 0.45 m apex
const DIP_K = 120;                      // landing dip spring stiffness (1/s^2)

// Physical keys keep their position on a Hebrew keyboard. Embedded browsers
// sometimes send only key (e.g. ש for A and an apostrophe for W).
const KEY_FALLBACK = new Map(Object.entries({
  w: 'KeyW', "'": 'KeyW', a: 'KeyA', 'ש': 'KeyA', s: 'KeyS', 'ד': 'KeyS', d: 'KeyD', 'ג': 'KeyD',
  i: 'KeyI', 'ן': 'KeyI', j: 'KeyJ', 'ח': 'KeyJ', k: 'KeyK', 'ל': 'KeyK', l: 'KeyL', 'ך': 'KeyL',
  arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowright: 'ArrowRight', arrowleft: 'ArrowLeft',
  ' ': 'Space', shift: 'ShiftLeft',
}));
const controlCode = e => e.code && e.code !== 'Unidentified' ? e.code : KEY_FALLBACK.get(e.key?.toLowerCase());
const editing = t => t?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName);
const WALK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);

export class Walker {
  // world: { heightAt(x, z, currentY), boxes: [{min,max}], circles: [{x,z,r}], bounds: {x0,x1,z0,z1},
  //   optional inside(x, z), softDistance(x, z), softWidth (world/extent.js) }
  constructor(camera, dom, world) {
    this.camera = camera;
    this.dom = dom;
    this.world = world;
    this.yaw = 0;
    this.pitch = 0;
    this.pos = new THREE.Vector2();     // feet x, z
    this.feetY = 0;
    this.vel = new THREE.Vector2();
    this.keys = new Set();
    this.walkTap = null;
    this.virtualKeys = null;            // set by simulate()
    this.stick = null;                  // { x: strafe, y: forward } in [-1, 1], touch joystick
    this.locked = false;
    this.stun = 0;                      // s: knocked over, no walking or jumping
    this.push = new THREE.Vector2();    // m/s: thrown aside, fades by itself
    this._active = false;               // independent of pointer lock
    this.stepDist = 0;
    this.phase = 0;                     // step cycle (radians, pi per step)
    this.bobAmp = 0;
    this.onStep = null;                 // (info) => {}
    this.onLockChange = null;
    this.onLockError = null;            // ({ dragLook }) => {}, after a failed lock request
    this.dragLook = false;
    this.unlockedAt = -1e9;
    this.promiseLock = false;           // requestPointerLock() returns a promise (errors come through it)
    this.retried = false;
    this.retryTimer = 0;
    this.skipMoves = 0;
    this.airY = 0;                      // feet above the followed ground during a jump
    this.vy = 0;
    this.jumpReq = false;
    this.dip = 0; this.dipV = 0;        // landing dip of the head (spring)
    this.speed = 0;                     // ground speed actually made good (m/s)
    this.strideWalk = 0.75;             // m per step walking / at the Shift pace (player/avatar.js
    this.strideRun = 0.95;              //   sets its body's)
    this.pitchMin = -1.48;              // look limits (+-85 deg; the third-person view narrows them)
    this.pitchMax = 1.48;
    camera.rotation.order = 'YXZ';

    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === dom;
      if (this.locked === was) return;
      // A late lock response must not reactivate the character behind the menu.
      if (this.locked && !this.active) { document.exitPointerLock?.(); return; }
      if (this.locked) { this.dragLook = false; this.retried = false; this.skipMoves = 2; }
      else if (was) this.unlockedAt = performance.now();
      this.onLockChange?.(this.locked);
    });
    document.addEventListener('pointerlockerror', () => { if (!this.promiseLock) this.lockFailed(); });
    let dragging = false;
    dom.addEventListener('mousedown', () => { dragging = this.active; });
    window.addEventListener('mouseup', () => { dragging = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.active || (!this.locked && !(this.dragLook && dragging))) return;
      // the first events after locking, and Chrome's occasional spurious warps, jump the view
      if (this.locked && this.skipMoves > 0) { this.skipMoves--; return; }
      if (!Number.isFinite(e.movementX + e.movementY) || Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      const k = this.locked ? 0.0021 : 0.004;
      this.yaw -= e.movementX * k;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * k, this.pitchMin, this.pitchMax);
    });
    // Capture the controls before a focused overlay can swallow them. Leave
    // forms, menu navigation and browser shortcuts alone.
    window.addEventListener('keydown', (e) => {
      if (!this.active || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || editing(e.target)) return;
      const code = controlCode(e);
      if (!code) return;
      if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat && WALK_KEYS.has(code)) this.walkTap = { code, start: e.timeStamp, remaining: 0 };
      this.keys.add(code);
      // walking without holding (a setting): one press of forward starts it, back or another press stops it
      if (!e.repeat && settings.get('autorun')) { if (code === 'KeyW' || code === 'ArrowUp') this.cruise = !this.cruise; else if (code === 'KeyS' || code === 'ArrowDown') this.cruise = false; }
      if (!e.repeat && code === 'Space') this.jumpReq = true;
    }, true);
    window.addEventListener('keyup', e => {
      const code = controlCode(e);
      if (!this.keys.delete(code) || this.walkTap?.code !== code) return;
      // Both events can arrive between two frames. Keep a short step only
      // for a press which the simulation has never seen, never a held key.
      this.walkTap.remaining = THREE.MathUtils.clamp((e.timeStamp - this.walkTap.start) / 1000, 0.04, 0.12);
    }, true);
    const release = () => { dragging = false; this.releaseKeys(); };
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
    document.addEventListener('focusin', e => { if (editing(e.target)) release(); });
  }

  releaseKeys() { this.keys.clear(); this.walkTap = null; this.cruise = false; this.jumpReq = false; }
  get active() { return this._active; }
  set active(enabled) {
    this._active = enabled;
    if (!enabled) { clearTimeout(this.retryTimer); this.retried = false; this.releaseKeys(); }
  }

  // Call straight from a click handler (needs the user gesture).
  lock() {
    clearTimeout(this.retryTimer);
    const el = this.dom;
    if (!this.active || this.locked) return;
    el.tabIndex = -1;
    el.focus?.({ preventScroll: true });
    if (!el.requestPointerLock) { this.lockFailed(true); return; }
    // Keep the desktop's pointer sensitivity instead of using raw mouse
    // counts, which can turn tiny movements into jumps on high-DPI mice.
    try {
      const request = el.requestPointerLock();
      this.promiseLock = !!request?.then;
      request?.catch(() => this.lockFailed());
    } catch { this.lockFailed(); }
  }

  lockFailed(unsupported = false) {
    if (!this.active || this.locked) return;
    // Chrome refuses a re-lock for ~1 s after leaving it with Esc; the click's activation
    // is still valid a moment later, so retry once when that has passed
    const since = performance.now() - this.unlockedAt;
    if (!unsupported && since < 1500 && !this.retried) {
      this.retried = true;
      this.retryTimer = setTimeout(() => this.lock(), Math.max(0, 1150 - since));
      return;
    }
    this.retried = false;
    // A denied request should leave both walking and looking available.
    this.dragLook = true;
    this.onLockError?.({ dragLook: this.dragLook });
  }

  // Touch input: look by a drag delta (radians), queue a jump.
  look(dYaw, dPitch) {
    this.yaw -= dYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dPitch, this.pitchMin, this.pitchMax);
  }
  jump() { if (this.active) this.jumpReq = true; }

  // Harness / teleport. Compass heading: 0 = north (-z), 90 = east (+x). y = eye height.
  set(x, y, z, headingDeg, pitchDeg) {
    this.walkTap = null;
    this.pos.set(x, z);
    this.feetY = y - EYE_HEIGHT;
    this.vel.set(0, 0);
    this.yaw = -THREE.MathUtils.degToRad(headingDeg);
    this.pitch = THREE.MathUtils.degToRad(pitchDeg);
    this.bobAmp = 0;
    this.airY = 0; this.vy = 0; this.dip = 0; this.dipV = 0; this.jumpReq = false;
    this.camera.position.set(x, y, z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
  // put the walker on the walkable surface at (x, z) (currentY picks deck vs ground)
  teleport(x, z, headingDeg = this.heading, pitchDeg = THREE.MathUtils.radToDeg(this.pitch), currentY = -Infinity) {
    const g = this.world.heightAt(x, z, currentY);
    this.set(x, g + EYE_HEIGHT, z, headingDeg, pitchDeg);
  }
  get heading() { return -THREE.MathUtils.radToDeg(this.yaw); }

  key(...codes) { const k = this.virtualKeys ?? this.keys; return codes.some((c) => k.has(c)); }

  update(dt) {
    dt = Math.min(dt, 0.05);
    if (!(dt > 0)) return;
    if (this.stun > 0) { this.stun -= dt; this.jumpReq = false; }
    const moving = (this.active || this.virtualKeys) && !(this.stun > 0);
    // looking with the keyboard alone: J L turn, I K up and down
    if (this.active) { const jl = (this.key('KeyL') ? 1 : 0) - (this.key('KeyJ') ? 1 : 0), ik = (this.key('KeyK') ? 1 : 0) - (this.key('KeyI') ? 1 : 0); if (jl || ik) this.look(jl * 1.9 * dt, ik * 1.1 * dt); }
    if (!settings.get('autorun')) this.cruise = false;
    let f = moving ? (this.cruise || this.key('KeyW', 'ArrowUp') ? 1 : 0) - (this.key('KeyS', 'ArrowDown') ? 1 : 0) : 0;
    let r = moving ? (this.key('KeyD', 'ArrowRight') ? 1 : 0) - (this.key('KeyA', 'ArrowLeft') ? 1 : 0) : 0;
    const tap = this.walkTap;
    if (tap) {
      if (moving && !this.virtualKeys && !f && !r && tap.remaining > 0) {
        if (tap.code === 'KeyW' || tap.code === 'ArrowUp') f = 1;
        else if (tap.code === 'KeyS' || tap.code === 'ArrowDown') f = -1;
        else r = tap.code === 'KeyD' || tap.code === 'ArrowRight' ? 1 : -1;
        tap.remaining -= dt;
      } else this.walkTap = null;
      if (tap.remaining <= 0) this.walkTap = null;
    }
    let speed = this.key('ShiftLeft', 'ShiftRight') ? STROLL : JOG;
    // analog stick (touch joystick, controller): deflection sets the pace, from a walk to a run
    const pad = this.pad?.on && (this.pad.x || this.pad.y) ? this.pad : null, st = pad ?? this.stick;
    if (moving && !f && !r && st) {
      const m = Math.min(1, Math.hypot(st.x, st.y));
      if (m > 0.08) {
        f = st.y; r = st.x;
        speed = pad?.run || (!pad && m > 0.95) ? STROLL : m < 0.55 ? WALK * Math.max(0.35, m / 0.55) : JOG * (0.88 + 0.24 * (m - 0.55) / 0.45);   // (a walk, or a run: nothing in between)
      }
    }
    if (this.aiming) speed = Math.min(speed * 0.8, 2.6);
    // wading: slower the deeper the water (to 30% slower at the wading limit)
    const wet = SEA_LEVEL + 0.1 - this.feetY;
    if (wet > 0) speed *= 1 - 0.3 * Math.min(1, wet / (MAX_WADE + 0.1));
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let tx = -sy * f + cy * r, tz = -cy * f - sy * r;
    const tl = Math.hypot(tx, tz);
    if (tl > 0) { tx = (tx / tl) * speed; tz = (tz / tl) * speed; }
    // soft ends of the walkable world (the open road ends): walking on toward one slows to a stop
    const W = this.world, B = W.bounds;
    if (W.softDistance && tl > 0) {
      const d0 = W.softDistance(this.pos.x, this.pos.y), soft = W.softWidth ?? 14;
      if (d0 < soft && W.softDistance(this.pos.x + tx * 0.2, this.pos.y + tz * 0.2) < d0) {
        const k = Math.pow(THREE.MathUtils.clamp(d0 / soft, 0, 1), 0.75);
        tx *= k; tz *= k;
      }
    } else if (B.soft) {
      const room = tz < 0 ? this.pos.y - B.z0 : B.z1 - this.pos.y;
      tz *= Math.pow(THREE.MathUtils.clamp(room / B.soft, 0, 1), 0.75);
    }
    // smooth acceleration, quicker to stop than to start
    const a = 1 - Math.exp(-dt * (tl > 0 ? 6 : 9));
    this.vel.x += (tx - this.vel.x) * a;
    this.vel.y += (tz - this.vel.y) * a;
    if (this.vel.lengthSq() < 1e-6) this.vel.set(0, 0);

    const before = this.pos.clone();
    this.move((this.vel.x + this.push.x) * dt, (this.vel.y + this.push.y) * dt);
    if (this.push.x || this.push.y) { this.push.multiplyScalar(Math.exp(-dt * 4.5)); if (this.push.lengthSq() < 0.01) this.push.set(0, 0); }
    const moved = this.pos.distanceTo(before);
    const v = moved / dt;
    this.speed = v;
    if (moved < this.vel.length() * dt * 0.3) this.vel.multiplyScalar(0.5);   // pushing into a wall

    // ground following: step up quickly, settle down a little softer
    const g = this.world.heightAt(this.pos.x, this.pos.y, this.feetY);
    const k = g > this.feetY ? 16 : 11;
    this.feetY += (g - this.feetY) * (1 - Math.exp(-dt * k));
    if (Math.abs(g - this.feetY) < 0.002) this.feetY = g;

    // jump: a ballistic offset above the followed ground. Collisions, ledges and the deck
    // are still resolved at ground level, so a jump never clears a railing or a wall.
    const airborne = this.airY > 0 || this.vy > 0;
    if ((this.jumpReq || (this.virtualKeys && this.key('Space'))) && !airborne && Math.abs(g - this.feetY) < 0.05) {
      this.vy = JUMP_V;
    }
    this.jumpReq = false;
    if (this.airY > 0 || this.vy > 0) {
      this.vy -= GRAVITY * dt;
      this.airY += this.vy * dt;
      if (this.airY <= 0) {
        const impact = -this.vy;
        this.airY = 0; this.vy = 0;
        this.dipV -= impact * 0.3;
        this.onStep?.({ x: this.pos.x, z: this.pos.y, feetY: this.feetY, speed: v, land: true, impact });
        this.stepDist = 0;
      }
    }
    // landing dip: critically damped spring
    this.dipV += (-DIP_K * this.dip - 2 * Math.sqrt(DIP_K) * this.dipV) * dt;
    this.dip += this.dipV * dt;

    // step cycle: stride from distance walked (no steps in the air)
    const stride = v > 2.6 ? this.strideRun : this.strideWalk;
    const inAir = this.airY > 0;
    this.bobAmp += ((v > 0.2 && !inAir ? Math.min(1, v / WALK) : 0) - this.bobAmp) * (1 - Math.exp(-dt * 5));
    if (!inAir && v > 0.2) {
      this.phase += (moved / stride) * Math.PI;
      this.stepDist += moved;
      if (this.stepDist >= stride) {
        this.stepDist -= stride;
        this.onStep?.({ x: this.pos.x, z: this.pos.y, feetY: this.feetY, speed: v });
      }
    } else if (!inAir && this.stepDist > 0) {
      this.stepDist = Math.max(0, this.stepDist - dt * 0.5);   // next step comes promptly when walking resumes
    }
    this.apply();
  }

  apply() {
    // head bob: lowest at each foot strike, small lateral sway and roll with the stride
    const b = this.bobAmp;
    const bob = -BOB * b * (1 - Math.abs(Math.sin(this.phase)));
    const sway = 0.012 * b * Math.sin(this.phase * 0.5);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    this.camera.position.set(this.pos.x + cy * sway, this.feetY + this.airY + EYE_HEIGHT + bob + this.dip, this.pos.y - sy * sway);
    this.camera.rotation.set(this.pitch + 0.004 * b * Math.sin(this.phase * 2), this.yaw, 0.0035 * b * Math.sin(this.phase * 0.5));
  }

  // Move with sliding collisions (axis-separated, then push-out).
  move(dx, dz) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1));
    for (let i = 0; i < steps; i++) {
      this.tryAxis(dx / steps, 0);
      this.tryAxis(0, dz / steps);
    }
  }

  tryAxis(dx, dz) {
    if (!dx && !dz) return true;
    const nx = this.pos.x + dx, nz = this.pos.y + dz;
    if (this.blocked(nx, nz, true)) return false;
    this.pos.set(nx, nz);
    return true;
  }

  // world: inside(x, z) (world/extent.js) when given, else the bounds rectangle; colliders
  // flagged disabled (a parked car that has been driven off) are skipped
  blocked(x, z, stepping = false) {
    const W = this.world, b = W.bounds;
    if (W.inside ? !W.inside(x, z) : x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return true;
    const g = W.heightAt(x, z, this.feetY);
    if (g - this.feetY > STEP_UP) return true;
    if (SEA_LEVEL - g > MAX_WADE) return true;
    const feet = this.feetY, head = feet + 1.8;
    for (const c of W.circles) {
      if (c.disabled || c.r <= 0) continue;
      const dx = x - c.x, dz = z - c.z, rr = RADIUS + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      // A passing car or pedestrian can overlap a stationary player. Allow
      // only steps that reduce the overlap. Spawn and teleport checks stay strict.
      if (stepping && d2 > (this.pos.x - c.x) ** 2 + (this.pos.y - c.z) ** 2) continue;
      return true;
    }
    for (const q of W.boxes) {
      if (q.disabled || q.max.y < feet + 0.05 || q.min.y > head) continue;  // below the feet, or overhead
      const cx = Math.max(q.min.x, Math.min(x, q.max.x)), cz = Math.max(q.min.z, Math.min(z, q.max.z));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < RADIUS * RADIUS) return true;
    }
    return false;
  }

  // Test hook: hold `keys` for `seconds` of simulated time. Returns the path.
  simulate(keys, seconds, dt = 1 / 60) {
    this.virtualKeys = new Set(keys);
    const log = [];
    for (let t = 0; t < seconds; t += dt) {
      this.update(dt);
      if (log.length === 0 || t - log[log.length - 1].t >= 0.25) log.push({ t, x: +this.pos.x.toFixed(2), z: +this.pos.y.toFixed(2), y: +this.feetY.toFixed(3) });
    }
    this.virtualKeys = null;
    return log;
  }
}
