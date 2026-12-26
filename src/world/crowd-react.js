// How the crowd reacts: hands up when aimed at, running or cowering from a bang, falling over and getting up again,
// a word about it in a bubble. While it lasts the person is off their path (A.free) and finds their own way round the
// walls; then they walk back and go on. Whoever runs out of health stays where they fell until nobody is looking, and then
// someone like them turns up elsewhere (RULES.kill; off: everyone gets up). Nobody bleeds.
import * as THREE from 'three';
import { ik2, setWorldQuat } from './mixamo.js';
import { RULES } from '../game/rules.js';

const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const UP = new THREE.Vector3(0, 1, 0);

export const gap = (p, x, z) => { const dx = x - p.x, dz = z - p.z; if (!p.riding) return Math.hypot(dx, dz); const c = Math.cos(p.yaw), n = Math.sin(p.yaw); return 0.75 + Math.hypot(Math.max(0, Math.abs(dx * n + dz * c) - 2.45), Math.max(0, Math.abs(dx * c - dz * n) - 0.98)); };
export const SAY = {   // ('for him|for her' where Hebrew needs it)
  hands: ['רגע רגע רגע!', 'קח הכול, רק לא את החניה', 'באתי רק להחליף מידה!', 'הארנק באוטו. האוטו? אין לי מושג איפה', 'אני עוד בתשלומים!', 'יש לי פה רק קופונים', 'זה היה במבצע, נשבע|זה היה במבצע, נשבעת'],
  flee: ['וואי וואי וואי', 'איפה חניתי?!', 'תשמרו לי מקום בתור!', 'אני מחזיר את זה מחר!|אני מחזירה את זה מחר!', 'אמאאא!', 'לא שווה את ההנחה!', 'הזמנתי משלוח, ביי!'],
  cower: ['אני לא פה', 'שיעבור, שיעבור', 'אני בובת ראווה', 'לא ראיתי כלום'],
  hit: ['איי! החולצה חדשה!', 'הגב! הגב!', 'מי זרק?!', 'רגע, זה טחינה?'],
  up: ['יש לי גיס עורך דין', 'צילמתי הכול', 'מהיום רק אונליין', 'אני רוצה לדבר עם המנהל', 'מזל שאני בכושר'],
  horn: ['מה הצפירות?!', 'הצופר לא עושה חניה', 'שנייה, נשמה!', 'גם לי יש ידיים!'],
  bump: ['סליחה?!', 'יש פה תור!', 'לאט לאט, נשמה', 'העיניים בטלפון, אה?'],
  car: ['זאת מדרכה!', 'מי נתן לך רישיון?!', 'אין פה חניה, אין!', 'וואלה נהיגה'],
  hello: ['התפנתה חניה?', 'את החניה הזאת כבר תפסו?', 'איפה השירותים?', 'זה התור לקופה?', 'יש לך שקל לעגלה?', 'חניתי בקומה מינוס… משהו', 'רק מסתכל, תודה|רק מסתכלת, תודה'],
  clerk: ['יש כרטיס מועדון?', 'שקית זה עוד 40 אגורות', 'שנייה, אני בהפסקה', 'המידה הזאת רק באתר', 'זה לא במבצע, זה ליד המבצע'],
  rob: ['קחו, קחו הכול!', 'רוצים שקית? חינם, חינם!', 'המנהל בחופש!', 'זה כולל מע״מ?', 'אני פה רק עד שש!'],
  wet: ['קר! קר! קר!', 'היה צריך את זה, 38 מעלות', 'הרגע עשיתי פן!', 'תודה, באמת'],
};

// one step of a body in the air (F: { y, vy, slide, hop }): up, down, one small bounce
export function tumble(F, dt) { if (!(F.y > 0)) return false; F.vy -= 9.8 * dt; F.y += F.vy * dt; if (F.y <= 0) { if (F.vy < -2.4 && !F.hop) { F.hop = 1; F.y = 0.01; F.vy *= -0.24; F.slide *= 0.62; } else F.y = 0; } return true; }
export function createReactions({ agents, heightAt, getGrid, inside, getPlayer, getVehicles, say = () => {} }) {
  let clock = 0, hush = 0;
  const speak = (A, k, chance = 1) => { if (A.dead) return; if (Math.random() < chance && clock > (A.quiet ?? 0)) { A.quiet = clock + 3.5; const t = pick(SAY[k]).split('|'); say(A, t[A.P.asset.fem ? t.length - 1 : 0]); } };
  const solid = (x, z, r = 0.28) => {
    if (!inside(x, z)) return true;
    const y = heightAt(x, z);
    return getGrid().query(x - r, z - r, x + r, z + r, (q) => {
      if (q.min) { if (q.max.y < y + 0.35 || q.min.y > y + 1.7) return false; const cx = clamp(x, q.min.x, q.max.x), cz = clamp(z, q.min.z, q.max.z); return (x - cx) ** 2 + (z - cz) ** 2 < r * r; }
      return (x - q.x) ** 2 + (z - q.z) ** 2 < (r + q.r * 0.9) ** 2;
    });
  };
  const probe = (x, z, h, len) => { const s = Math.sin(h), c = Math.cos(h); for (let d = 0.45; d <= len; d += 0.45) if (solid(x + s * d, z + c * d)) return d - 0.45; return len; };
  // the free heading nearest to `want`: { h, free }
  const OFF = [0, 0.4, 0.8, 1.25, 1.8, 2.5];
  function choose(A, want, len = 3.6) {
    const side = A.free.side ||= Math.random() < 0.5 ? 1 : -1; let best = null;
    for (const o of OFF) for (const s of o ? [side, -side] : [1]) {
      const h = want + o * s, f = probe(A.x, A.z, h, len); if (f >= len) { if (o) A.free.side = s; return { h, free: f }; }
      const score = f - o * 0.8; if (!best || score > best.score) best = { h, free: f, score };
    }
    return best;
  }
  const seen = (A, x, z) => {   // nothing solid between (a coarse look, chest height)
    const d = Math.hypot(x - A.x, z - A.z), n = Math.ceil(d / 0.7), y = heightAt(A.x, A.z) + 1.2;
    for (let i = 1; i < n; i++) { const px = A.x + (x - A.x) * i / n, pz = A.z + (z - A.z) * i / n; if (getGrid().query(px - 0.05, pz - 0.05, px + 0.05, pz + 0.05, (q) => q.min && q.max.y > y && q.min.y < y && px > q.min.x && px < q.max.x && pz > q.min.z && pz < q.max.z)) return false; }
    return true;
  };

  function start(A, mode, o = {}) {
    if (A.dead) return A.free;
    if (!A.free) {
      A.free = { mode, t: 0, k: 0 };
      if (A.seat) { A.free.seat = A.seat; A.free.home = { x: A.x, z: A.z, heading: A.heading, baseY: A.baseY }; A.seat = null; A.lift = A.free.home.baseY - heightAt(A.x, A.z); A.free.rise = 1; }
      else if (A.at) A.free.home = { x: (A.home ?? A.at).x, z: (A.home ?? A.at).z, heading: A.home?.heading ?? A.at.yaw };
    }
    Object.assign(A.free, { mode, t: 0 }, o); return A.free;
  }
  const flee = (A, x, z, delay = 0) => start(A, 'flee', { sx: x, sz: z, delay, dur: 4 + Math.random() * 4, v: 4.3 + Math.random() * 1.5, dir: null, look: 0 });

  // the parking inspectors: after the player until told to leave
  // how far from the player: from the car's side when they sit in one, so nobody ends up standing inside it
  const chase = (A, v = 5.4) => start(A, 'chase', { v, dir: null, look: 0, sx: A.x, sz: A.z });
  const leave = (A) => { const p = getPlayer(); start(A, 'leave', { sx: p.x, sz: p.z, v: 1.5, dir: null, look: 0, delay: 1.2 }); };
  const after = (A, F) => { if (A.guard) return A.going ? leave(A) : chase(A, A.pace ?? 5.4); if (A.stay) return start(A, 'back'); Math.random() < 0.6 ? flee(A, F.sx, F.sz) : start(A, 'back'); };

  // ev: { kind: 'shot' | 'boom' | 'crash' | 'horn' | 'aim', x, z, radius }
  function trigger(ev) {
    let spoke = 0;
    for (const A of agents) {
      if (A.hidden || A.guard || A.dead) continue; const d = Math.hypot(A.x - ev.x, A.z - ev.z); if (d > ev.radius) continue; const m = A.free?.mode;
      if (ev.kind === 'horn') { A.alert = clock + 4; A.lookT = 2; A.lookX = ev.x; A.lookZ = ev.z; if (!A.free && spoke < 1 && d < 10) { spoke++; speak(A, 'horn', 0.6); } continue; }
      if (m === 'fall' || A.jacky || (m === 'flee' && A.free.t < 1)) { if (m === 'flee') A.free.dur += 1; continue; }
      const delay = 0.08 + Math.random() * 0.3 + d * 0.012;
      if (A.stay) { start(A, 'hands', { sx: ev.x, sz: ev.z, hold: 4, delay }); continue; }   // (behind the counter: nowhere to run)
      if (d < 16 && Math.random() < 0.3) start(A, 'cower', { sx: ev.x, sz: ev.z, delay, dur: 3 + Math.random() * 3 }); else flee(A, ev.x, ev.z, delay);
      if (spoke < 3 && d < 18) { spoke++; speak(A, A.free.mode === 'cower' ? 'cower' : 'flee', 0.7); }
    }
  }
  function aimAt(A, x, z) {
    const F = A.free; if (F?.mode === 'hands') { F.hold = 1.1; F.sx = x; F.sz = z; return; }
    if (A.guard || (F && F.mode !== 'back' && F.mode !== 'cower')) return;
    start(A, 'hands', { sx: x, sz: z, hold: 1.1 }); speak(A, A.clerk ? 'rob' : 'hands');
  }
  // Health. who: a person of the crowd; o: { dx, dz, power (m/s), fall: knocked over even if it did not finish them, air (m/s
  // up: thrown), flip (which way they turn in the air), turns }. Says what became of them: 'dead', 'down', 'hurt' or ''.
  const FULL = (A) => (A.guard ? 140 : 100), spared = (A) => !RULES.kill || A.jacky || A.stay || A.seatOnly;
  function hurt(A, dmg, o = {}) {
    if (A.dead) return ''; A.hp = Math.min(FULL(A), A.hp ?? FULL(A)) - dmg; const { dx = 0, dz = 1, power = 2.4, fall = false, air = 0 } = o;
    if (A.hp <= 0 && !spared(A)) { die(A, o); return 'dead'; } if (A.hp <= 0) A.hp = 1;
    if (fall || !RULES.kill || A.jacky || A.stay) { hit(A, dx, dz, power); if (air) thrown(A, o); return 'down'; }
    const l = Math.hypot(dx, dz) || 1; if (A.free?.mode === 'fall') { A.free.down = Math.max(A.free.down, A.free.t + 0.6); return 'hurt'; }
    start(A, 'stagger', { fx: dx / l, fz: dz / l, slide: 1.2, sx: A.x - dx / l * 4, sz: A.z - dz / l * 4, wild: true }); speak(A, 'hit', 0.5); return 'hurt';
  }
  function die(A, o = {}) {
    const { dx = 0, dz = 1, power = 2.4, air = 0 } = o, l = Math.hypot(dx, dz) || 1, was = A.free?.mode === 'fall' ? A.free : null;
    A.quiet = 1e9; const F = start(A, 'fall', { fx: dx / l, fz: dz / l, slide: was && !air ? power * 0.4 : power, down: Infinity, delay: 0, dodge: 0, thrown: false, sx: A.x, sz: A.z, limp: Array.from({ length: 5 }, Math.random) });
    if (was) F.t = Math.max(0.6, was.t); A.dead = true; A.deadT = 0; A.hp = 0; A.speed = 0; if (air) thrown(A, o);
  }
  function thrown(A, { air = 3, flip = 1, turns = 0 }) { Object.assign(A.free, { t: 0, thrown: true, y: 0.02, vy: air, air: 2 * air / 9.8 + 0.12, flip, turns }); }
  // as good as new (someone else, really): used once the place where they fell is out of sight
  function reset(A) {
    const F = A.free; A.dead = false; A.hp = FULL(A); A.quiet = 0; A.speed = 0; A.deadT = 0; if (F?.lift0 !== undefined) A.lift = F.lift0; if (F?.home) { const H = F.home; A.x = H.x; A.z = H.z; A.heading = H.heading; if (F.seat) { A.seat = F.seat; A.lift = 0; A.baseY = H.baseY; } if (A.at) { A.at.x = H.x; A.at.z = H.z; A.at.yaw = H.heading; } }
    const own = new Set([A.loco, A.walk, A.idle, A.stepWalk]); for (const a of Object.values(A.fa ?? {})) if (a && !own.has(a)) a.setEffectiveWeight(0); if (A.kind === 'sit' || A.kind === 'stand') A.idle.setEffectiveWeight(1); if (A.pw) A.pw.hands = A.pw.cower = 0; A.free = null; A.ranT = 0;
  }
  // How early someone sees the player's car coming (s). With running over switched on not everyone looks up in time; the horn helps.
  function heed(A, v, full) {
    if (!RULES.over || !v.ridden) return full; if (clock < (A.alert ?? 0)) return full; if (!(A.heedT > clock)) A.heedK = Math.random(); A.heedT = clock + 3; return A.heedK < 0.45 ? 0.12 : 0.35 + A.heedK * 0.75;
  }

  // knocked over: (dx, dz) the push direction, power in m/s
  function hit(A, dx, dz, power = 2.4, word = 'hit') { if (A.dead) return; const l = Math.hypot(dx, dz) || 1; start(A, 'fall', { fx: dx / l, fz: dz / l, slide: power, down: 2.2 + Math.random() * 1.6, sx: A.x - dx / l * 3, sz: A.z - dz / l * 3 }); speak(A, word); }
  function splash(A, x, z) { A.quiet = Math.min(A.quiet ?? 0, clock); if (A.guard || A.free?.mode === 'fall') return; if (!A.free || A.free.mode === 'hands' || A.free.mode === 'back') { flee(A, x, z, 0.1); A.free.v = 2.8; A.free.dur = 2.5; speak(A, 'wet'); } }

  // everyday contact with the player: a bump, a word in passing
  function passing(A, dt) {
    const p = getPlayer(); if (!p || p.riding || A.free || A.guard) return; const d = Math.hypot(p.x - A.x, p.z - A.z);
    if (d < 0.78 && p.speed > 3) { start(A, 'stagger', { fx: (A.x - p.x) / d, fz: (A.z - p.z) / d, slide: 1.6, sx: p.x, sz: p.z }); speak(A, 'bump'); }
    else if (d < 2.4 && clock > hush && clock > (A.met ?? 0)) { A.met = clock + 45; if (Math.random() < 0.45) { hush = clock + 6; A.lookT = 2.5; A.lookX = p.x; A.lookZ = p.z; speak(A, A.clerk ? 'clerk' : 'hello'); } }
  }

  function dodgeCar(A) {
    for (const e of getVehicles()?.list ?? []) {
      const v = e.v, sp = Math.hypot(v.vx, v.vz); if (sp < 1.5) continue; const rx = A.x - v.x, rz = A.z - v.z; if (rx * rx + rz * rz > 400) continue;
      const t = (rx * v.vx + rz * v.vz) / (sp * sp); if (t < 0 || t > heed(A, v, 1.7)) continue; const mx = rx - v.vx * t, mz = rz - v.vz * t, half = (v.spec.width ?? 1.8) / 2;
      if (Math.hypot(mx, mz) > half + 1.3) continue; const s = Math.sign(mx * -v.vz + mz * v.vx) || 1; return Math.atan2(-v.vz * s, v.vx * s);
    }
    return null;
  }

  function step(A, dt) {
    const F = A.free; F.t += dt; let vT = 0, face = null, acc = 7;
    if (F.rise > 0) { F.rise = Math.max(0, F.rise - dt * 3.2); A.lift = (F.home.baseY - heightAt(A.x, A.z)) * F.rise; }
    const toward = Math.atan2(F.sx - A.x, F.sz - A.z);
    if (F.delay > 0) { F.delay -= dt; F.t = 0; A.speed = damp(A.speed, 0, 6, dt); return; }
    const car = F.mode !== 'fall' ? dodgeCar(A) : null;
    if (car !== null && !(F.dodge > 0)) { F.dodge = 0.5; F.dodgeH = car; if (probe(A.x, A.z, car, 1.5) < 1.2 && probe(A.x, A.z, car + Math.PI, 1.5) >= 1.2) F.dodgeH += Math.PI; speak(A, 'car', 0.5); }
    if (F.dodge > 0) { F.dodge -= dt; vT = 5; face = F.dodgeH; acc = 14; }
    else if (F.mode === 'hands') { face = toward; F.hold -= dt; if (F.hold <= 0) after(A, F); }
    else if (F.mode === 'cower') { if (F.t > F.dur) { Math.random() < 0.5 ? flee(A, F.sx, F.sz) : start(A, 'back'); } }
    else if (F.mode === 'flee') {
      F.look -= dt; const p = getPlayer(); if (p && Math.hypot(p.x - F.sx, p.z - F.sz) < 12) { F.sx = p.x; F.sz = p.z; }
      if (F.look <= 0 || F.dir === null) { F.look = 0.28; const c = choose(A, toward + Math.PI + 0.35 * Math.sin(A.index * 7 + F.t)); F.dir = c.h; if (c.free < 0.9) { start(A, 'cower', { dur: 2.5 + Math.random() * 3 }); speak(A, 'cower', 0.4); return; } }
      face = F.dir; vT = F.v; if (F.t > F.dur) start(A, 'back');
    } else if (F.mode === 'chase' || F.mode === 'leave') {
      const p = F.to ?? getPlayer(), d = gap(p, A.x, A.z), go = F.mode === 'chase' ? Math.atan2(p.x - A.x, p.z - A.z) : Math.atan2(A.x - F.sx, A.z - F.sz); F.look -= dt;
      if (F.look <= 0 || F.dir === null) { F.look = 0.22; F.dir = choose(A, go, F.mode === 'chase' ? Math.min(3.6, Math.max(0.5, d - 0.7)) : 3.6).h; } face = F.dir; vT = F.mode === 'leave' ? F.v : d > 1.3 ? F.v * (d < 3 ? 0.86 : 1) : 0; acc = 5; if (vT === 0) face = go;
    } else if (F.mode === 'stagger') { const s = Math.max(0, 1 - F.t * 2.6) * F.slide; slide(A, F.fx * s * dt, F.fz * s * dt); face = toward; if (F.t > 1.1) A.guard ? after(A, F) : F.wild ? (F.wild = false, flee(A, F.sx, F.sz), A.free.v *= 0.82, A.free.dur += 4) : start(A, 'back'); }
    else if (F.mode === 'fall') {
      A.speed = 0; F.lift0 ??= F.rise > 0 ? 0 : A.lift;
      if (F.thrown) {   // through the air, one small bounce, then sliding to a stop
        if (!tumble(F, dt)) F.slide = Math.max(0, F.slide - 10 * dt);
        slide(A, F.fx * F.slide * dt, F.fz * F.slide * dt);
        if (F.t > F.down) { F.thrown = false; F.fx *= F.flip; F.fz *= F.flip; F.slide = 0; slide(A, -F.fx * 0.95, -F.fz * 0.95, true); }   // (from here on they get up over their feet)
      } else { const s = Math.max(0, 1 - F.t * 1.5) * F.slide; slide(A, F.fx * s * dt, F.fz * s * dt); }
      if (F.t > F.down + 1.5) after(A, F); else if (F.t > F.down && !F.spoke) { F.spoke = 1; speak(A, 'up'); }
      return;
    } else if (F.mode === 'back') {   // walk home: to the nearest point of the path, the seat, the spot
      if (!F.goal) { if (F.home) F.goal = F.home; else { let b = 1e9; const q = {}; for (let s = 0; s <= A.path.total; s += 1) { A.path.at(s, q); const d = Math.hypot(q.x - A.x, q.z - A.z); if (d < b) { b = d; F.goal = { x: q.x, z: q.z, s }; } } } }
      const dx = F.goal.x - A.x, dz = F.goal.z - A.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz); F.look -= dt;
      if (d < 0.45) return settle(A, dt);
      if (F.t > 25 && (!A.visible || F.t > 50)) { A.x = F.goal.x; A.z = F.goal.z; return settle(A, 1); }
      if (!(F.look > 0)) { F.look = 0.4; F.dir = F.t > 14 || d < 1.6 ? want : choose(A, want, Math.min(3.6, d)).h; } face = F.dir; vT = Math.min(1.45, 0.5 + d); F.ghost = F.t > 14 || d < 1.6;
    }
    A.speed += (vT - A.speed) * (1 - Math.exp(-dt * acc)); if (A.speed < 0.03 && !vT) A.speed = 0;
    if (face !== null) A.heading += wrap(face - A.heading) * (1 - Math.exp(-dt * (F.mode === 'flee' ? 9 : 6)));
    if (A.speed > 0) { const h = F.dodge > 0 ? F.dodgeH : A.heading; slide(A, Math.sin(h) * A.speed * dt, Math.cos(h) * A.speed * dt, F.ghost); }
  }
  function slide(A, dx, dz, ghost = false) {
    if (ghost || !solid(A.x + dx, A.z + dz)) { A.x += dx; A.z += dz; } else if (!solid(A.x + dx, A.z)) A.x += dx; else if (!solid(A.x, A.z + dz)) A.z += dz; else if (solid(A.x, A.z, 0.2)) { A.x += dx; A.z += dz; }
  }
  function settle(A, dt) {
    const F = A.free, H = F.home;
    if (H) {   // back on the spot: turn, and sit down if that is what they were doing
      A.speed = 0; F.k = Math.min(1, F.k + dt * 2.4); A.x += (H.x - A.x) * Math.min(1, dt * 8); A.z += (H.z - A.z) * Math.min(1, dt * 8); A.heading += wrap(H.heading - A.heading) * Math.min(1, dt * 8);
      if (F.seat) A.lift = (H.baseY - heightAt(A.x, A.z)) * smooth(0, 1, F.k);
      if (F.k < 1) return; A.x = H.x; A.z = H.z; A.heading = H.heading;
      if (F.seat) { A.seat = F.seat; A.lift = 0; } if (A.at) { A.at.x = H.x; A.at.z = H.z; A.at.yaw = H.heading; }
    } else { A.s = F.goal.s; A.lat = 0; A.latT = 0; A.state = 'go'; A.blockedT = 0; A.dodgeT = 0; }
    const own = new Set([A.loco, A.walk, A.idle, A.stepWalk]); for (const a of Object.values(A.fa ?? {})) if (a && !own.has(a)) a.setEffectiveWeight(0);
    if (A.kind === 'sit' || A.kind === 'stand') A.idle.setEffectiveWeight(1);
    A.free = null;
  }

  function animate(A, dt) {
    const P = A.P, fem = P.asset.fem, F = A.free;
    if (!A.fa) { A.fa = { idle: P.action('idle_standing') ?? P.action('idle_breathing'), walk: P.action(fem ? 'walk_casual_f' : 'walk_casual_m'), run: P.action('run_f') ?? P.action('jog') }; for (const a of Object.values(A.fa)) if (a) a.play(); A.fs = { walk: P.speedOf(A.fa.walk.getClip().name), run: P.speedOf(A.fa.run.getClip().name) }; }
    const v = A.speed, run = smooth(2.2, 3, v), walk = (1 - run) * smooth(0.1, 0.5, v), sit = F?.seat ? Math.max(F.rise ?? 0, F.mode === 'back' ? smooth(0, 1, F.k) : 0) : 0;
    const W = new Map([[A.fa.idle, (1 - run - walk) * (1 - sit)], [A.fa.walk, walk * (1 - sit)], [A.fa.run, run * (1 - sit)]]); if (sit && A.idle) W.set(A.idle, sit);
    for (const a of new Set([A.loco, A.walk, A.idle, A.stepWalk, ...W.keys()])) if (a) a.setEffectiveWeight(damp(a.getEffectiveWeight(), W.get(a) ?? 0, 12, dt));
    A.fa.walk.timeScale = clamp(v / A.fs.walk, 0.5, 1.7); A.fa.run.timeScale = clamp(v / A.fs.run, 0.8, 1.75);
    if (A.dead && F?.t > (F.thrown ? F.air + 1.1 : 1.4) && !(F.y > 0)) F.still = (F.still ?? 0) + 1;   // (1: posed once more, then left as it is)
    if (!(F?.still > 1)) P.mixer.update(dt);
    const w = A.pw ??= { hands: 0, cower: 0 }, m = F?.delay > 0 ? '' : F?.mode; w.hands = damp(w.hands, m === 'hands' ? 1 : 0, 9, dt); w.cower = damp(w.cower, m === 'cower' ? 1 : 0, 8, dt);
  }

  // --- poses on top of the clips (the root is already in place)
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), R = new THREE.Vector3(), Fw = new THREE.Vector3(), pole = new THREE.Vector3(), foot = [new THREE.Vector3(), new THREE.Vector3()], fq = [new THREE.Quaternion(), new THREE.Quaternion()];
  const RESTS = [['Hips', 0.13], ['Spine2', 0.14], ['Head', 0.06], ['LeftLeg', 0.07], ['RightLeg', 0.07], ['LeftFoot', 0.06], ['RightFoot', 0.06], ['LeftHand', 0.03], ['RightHand', 0.03], ['LeftForeArm', 0.05], ['RightForeArm', 0.05]];   // how thick a body is there
  const bend = (b, a) => { b.getWorldQuaternion(q1); setWorldQuat(b, q2.setFromAxisAngle(R, a).multiply(q1)); };
  function pose(A) {
    const F = A.free, w = A.pw, B = A.P.bones, r = A.P.root; if (!w) return; let h = A.heading, flat = 1.5, tilt = 0, crouch = w.cower * 0.42, fling = 0; const limp = F?.dead ?? F?.limp ? smooth(0.35, 1, F.t) : 0;
    if (F?.mode === 'fall' && F.thrown) fling = F.t < F.air ? 0.95 : 0.4;
    else if (F?.mode === 'fall') {
      const t = F.t, up = t - F.down;
      if (up < 0) { const k = clamp(t / 0.55, 0, 1); tilt = k * k * (1 + 0.0) - (t > 0.55 ? 0.09 * Math.max(0, Math.sin((t - 0.55) * 11)) * Math.exp(-(t - 0.55) * 5) : 0); fling = Math.sin(Math.PI * Math.min(1, t / 0.9)) * 0.9 + (t > 0.55 ? 0.35 : 0); }
      else { const k = clamp(up / 1.4, 0, 1); tilt = 1 - smooth(0, 0.75, k); crouch = Math.max(crouch, 0.42 * Math.sin(Math.PI * smooth(0.25, 1, k))); fling = 0.35 * (1 - k); }
    } else if (F?.mode === 'stagger') tilt = 0.17 * Math.sin(Math.PI * Math.min(1, F.t / 0.7));
    let prone = false;
    if (F?.mode === 'fall') {   // nobody lands on their side: the body turns to its back or its front on the way down
      const d = wrap(Math.atan2(F.fx, F.fz) - h), e = Math.abs(d) > 1.6 ? wrap(d + Math.PI) : d, turn = e * (F.thrown ? smooth(0, 0.7, F.t / F.air) : clamp(tilt, 0, 1)); prone = (Math.abs(d) <= 1.6) === !(F.thrown && F.flip < 0); flat = prone ? 1.61 : 1.5;
      h += turn; r.quaternion.premultiply(q1.setFromAxisAngle(UP, turn));
    }
    Fw.set(Math.sin(h), 0, Math.cos(h)); R.set(Math.cos(h), 0, -Math.sin(h));   // (R: the body's left)
    r.updateMatrixWorld(true); const set = F?.still > 1; if (set) fling = 0;
    if (crouch > 0.01) {   // the hips drop over planted feet, the back rounds
      for (const [i, s] of ['Left', 'Right'].entries()) { B[s + 'Foot'].getWorldPosition(foot[i]); B[s + 'Foot'].getWorldQuaternion(fq[i]); }
      r.position.y -= crouch; r.updateMatrixWorld(true); const k = crouch / 0.42; bend(B.Spine1, 0.42 * k); bend(B.Spine2, 0.35 * k); bend(B.Head, 0.3 * k);
      for (const [i, s] of ['Left', 'Right'].entries()) { pole.copy(Fw).addScaledVector(R, i ? -0.35 : 0.35); ik2(B[s + 'UpLeg'], B[s + 'Leg'], B[s + 'Foot'], foot[i], pole); setWorldQuat(B[s + 'Foot'], fq[i]); }
    }
    if (w.hands > 0.01 || w.cower > 0.01 || fling > 0.01) for (const [i, s] of ['Left', 'Right'].entries()) {
      const sx = i ? -1 : 1, arm = B[s + 'Arm']; arm.getWorldPosition(v1); let k;
      if (w.hands >= w.cower && w.hands > fling) { k = w.hands; const j = 0.012 * Math.sin(clock * 31 + i * 2 + A.index); v2.copy(v1).addScaledVector(R, sx * (0.2 + j)).addScaledVector(Fw, 0.1); v2.y += 0.42 + j; pole.copy(R).multiplyScalar(sx).addScaledVector(UP, -0.35); }
      else if (w.cower > fling) { k = w.cower; B.Head.getWorldPosition(v2); v2.addScaledVector(R, sx * 0.09).addScaledVector(Fw, 0.03); v2.y += 0.16; pole.copy(Fw).addScaledVector(R, sx * 0.8); }
      else { k = Math.min(1, Math.max(fling, limp)); const L = F?.limp; v2.copy(v1).addScaledVector(R, sx * (L ? 0.24 + 0.2 * L[i] : 0.4)).addScaledVector(Fw, 0.12 - 0.08 * limp); v2.y += L ? 0.22 + (0.55 * L[i + 2] - 0.42) * limp : 0.22; pole.copy(R).multiplyScalar(sx).addScaledVector(UP, -0.4); }
      ik2(arm, B[s + 'ForeArm'], B[s + 'Hand'], v2, pole, k);
    }
    if (limp > 0.01 && !set) for (const [i, s] of ['Left', 'Right'].entries()) {   // the legs lie as they fell
      const sx = i ? -1 : 1, up = F.limp[4] > 0.5 === !i ? 0.24 : 0.05; B[s + 'Foot'].getWorldPosition(v2); v2.addScaledVector(R, sx * (0.04 + 0.14 * F.limp[i]) * limp).addScaledVector(Fw, 0.05 * limp); v2.y += up * F.limp[3 - i] * limp; pole.copy(R).multiplyScalar(sx * 0.9).addScaledVector(Fw, prone ? 0.06 : 0.45); ik2(B[s + 'UpLeg'], B[s + 'Leg'], B[s + 'Foot'], v2, pole, 1);
      if (prone) bend(B[s + 'Foot'], 1.05 * limp); else { B[s + 'Foot'].getWorldQuaternion(q1); setWorldQuat(B[s + 'Foot'], q2.setFromAxisAngle(UP, sx * 0.5 * limp).multiply(q1)); }
    }
    if (limp > 0.01 && !set) { B.Head.getWorldQuaternion(q1); setWorldQuat(B.Head, q2.setFromAxisAngle(UP, (F.limp[4] - 0.5) * 1.9 * limp).multiply(q1)); }
    if (F?.mode === 'fall' && F.thrown) {   // turning in the air round the hips
      const k = clamp(F.t / F.air, 0, 1), a = F.flip * k * (flat + 6.283 * F.turns), g = heightAt(A.x, A.z); q1.setFromAxisAngle(v1.set(F.fz, 0, -F.fx), a); r.quaternion.premultiply(q1); v2.set(0, 0.95, 0).applyQuaternion(q1);
      r.position.set(A.x - v2.x, g + F.y + THREE.MathUtils.lerp(0.95, 0.17, smooth(0.35, 1, k)) - v2.y, A.z - v2.z); r.updateMatrixWorld(true);
    } else if (tilt > 0.002) { const a = tilt * flat; v1.set(F.fz, 0, -F.fx); q1.setFromAxisAngle(v1, a); r.quaternion.premultiply(q1); r.position.y += 0.15 * Math.sin(a); r.updateMatrixWorld(true); }
    if (F?.mode === 'fall' && (tilt > 0.7 || F.thrown)) {   // ...and on the ground, not above it or in it
      if (!set) { const g = heightAt(A.x, A.z); let low = 1e9; for (const [n, q] of RESTS) if (B[n]) low = Math.min(low, B[n].getWorldPosition(v2).y - q); F.drop = (low - g - (F.y ?? 0)) * (F.thrown ? smooth(0.75, 1.05, F.t / F.air) : smooth(0.7, 1, tilt)); }
      r.position.y -= F.drop; r.updateMatrixWorld(true);
    }
  }

  return { chase, leave, trigger, aimAt, hit, hurt, reset, heed, splash, start, passing, step, animate, pose, solid, seen, speak, tick(dt) { clock += dt; }, get clock() { return clock; } };
}
