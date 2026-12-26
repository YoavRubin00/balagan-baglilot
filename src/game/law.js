// The law here is the parking inspector. Trouble fills reports (0 to 5): one inspector on foot, then two, then patrol
// cars. After a robbery, or once people have been killed, it is the mall's security, in black: being caught costs the loot, and
// from three stars they shoot. Caught = a ₪500 ticket. They search a circle round the last place they saw the player (red on the map);
// out of their sight outside it they give up soon, inside it slowly. Neither of them drives into anyone.
import * as THREE from 'three';
import { PATHS, at } from '../world/traffic-sim.js';
import { MAIN_STREET, EAST_STREET } from '../world/layout.js';
import { gap } from '../world/crowd-react.js';
import { createUniform } from './uniform.js';
import { createHolder } from './hold.js';
import { LIST, WEAPONS } from './weapons.js';
import { RULES } from './rules.js';
const zoneR = (s) => 24 + 7 * s;
const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), pick = (a) => a[Math.floor(Math.random() * a.length)];
const SAY = { start: ['אהלן! רישיון ורכב!', 'רגע אחד, אדוני!', 'עמוד! זה סימון אדום!', 'חנית על כחול-לבן?!'], chase: ['יש לי את כל היום!', 'הדו״ח כבר מודפס!', 'אני רץ מרתון, אח שלי!', 'תעצור, זה רק 500!'], lost: ['נו, נגמר לי הנייר', 'טוב, אשלח בדואר'], got: ['תחתום פה ופה', 'יום נעים!', 'אפשר לערער באתר'] };
const SEC = { start: ['אבטחה! לעצור!', 'עצור! לשים את התיק!', 'קוד 3 במתחם, קוד 3!'], chase: ['לסגור את השערים!', 'הוא רץ לחניון!', 'יש לי פה בורח!', 'תביאו את הרכב!'], lost: ['איבדתי אותו, קשר', 'אני חוזר לעמדה'], got: ['התיק אצלי', 'סגור, תפסנו'] };
const GUARD = [[1.0, 0.78, 0.04, 0.96], [0.035, 0.04, 0.07, 0.95], [0.02, 0.02, 0.02, 0.9]], BLACK = [[0.012, 0.014, 0.02, 0.97], [0.012, 0.013, 0.018, 0.97], [0.008, 0.008, 0.01, 0.95]];
const GONE = ['הם מחפשים אותך ליד השירותים.', 'הם עדיין בתור ליציאה מהחניון.', 'המצלמה הזאת לא עבדה מ־2019.'], BUSTED = ['השלל חזר לקופה. אפשר לקבל זיכוי.', 'השלל חזר לקופה, בניכוי עמלת אשראי.', 'השלל חזר לקופה. נשארה השקית.'];
const HELD = ['₪500 והרחקה מהמתחם. עד מחר.', '₪500 ושיחה ארוכה עם מנהל האבטחה.', '₪500. גם הקפה עלינו לא היה.'];
const ESCAPED = ['מצאת חניה. בנתניה.', 'מצאת חניה. בהרצליה, רבע שעה הליכה.', 'מצאת חניה! אה, לא. זה קטנוע.', 'הפקח יצא להפסקת צהריים.'];

export function createLaw({ scene, people, vehicles, camera, player, grid, hud, audio, bubbles, groundAt, money, wasRiding = () => false }) {
  const guards = people.agents.filter((A) => A.guard), cars = [], arms = new Map(), hide = (A) => { if (A.dead) people.reactions.reset(A); A.hp = undefined; A.gun = 0; A.hidden = true; A.going = false; A.free = null; A.col.r = 0; A.P.setVisible(false); }; guards.forEach(hide); const kit = new Map(); let sec = false, heat = 0, hidden = 0, caught = 0, jail = false, siren = 0, talk = 0, lastStars = 0, grace = 0, spawnT = 0, met = false, wander = 0; const zone = { x: 0, z: 0, r: 0 }, hunt = { x: 0, z: 0 }; const RX = () => people.reactions, v = new THREE.Vector3(), v2 = new THREE.Vector3(), rt = new THREE.Vector3();
  const stars = () => Math.max(0, Math.min(5, Math.ceil(heat - 0.001))), inView = (x, z) => { v.set(x, groundAt(x, z) + 1, z).project(camera); return v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.1; };

  // grave: someone died. With three stars that brings the security, not the inspectors
  function crime(k, why, grave = false) { if (grace > 0 && !grave) return; if (grave) grace = 0; const s0 = stars(); heat = clamp(Math.max(heat, 0) + k * api.ease, 0, 5); hidden = 0; if (!s0 || grave) { const p = player(); zone.x = p.x; zone.z = p.z; } const s = stars(); if (s > s0) { hud.heat(s); if (!s0) { const w = sec ? 'האבטחה בדרך אליך' : 'הפקח בדרך אליך'; hud.task(why ? `${why} <b>${w}</b>` : `<b>${w}</b>`, 4); } } if (grave && !sec && s >= 3) { force(); hud.task(why ? `${why} <b>האבטחה בדרך אליך</b>` : '<b>האבטחה בדרך אליך</b>', 4); } }
  function force() { sec = true; jail = true; for (const A of guards) if (!A.hidden && !A.dead) { if (inView(A.x, A.z)) dismiss(A); else hide(A); } for (const e of cars) e.leaving = true; spawnT = 2; }
  const lines = () => (sec ? SEC : SAY);

  function spawnGuard(A) {   // behind the player's back if there is room, in a clear line to them if possible
    const p = player(); let best = null; const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (let i = 0; i < 42; i++) { const a = Math.random() * 6.283, r = (sec ? 25 : 17) + Math.random() * 15, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (RX().solid(x, z, 0.5) || Math.abs(groundAt(x, z) - groundAt(p.x, p.z)) > 0.8) continue; const score = (inView(x, z) ? 0 : 2) + (RX().seen({ x, z }, p.x, p.z) ? 3 : 0) - (Math.sin(a) * fx + Math.cos(a) * fz) * 0.5; if (!best || score > best.score) best = { x, z, score }; }
    if (!best) return false; A.hidden = false; A.going = false; A.visible = true; A.P.setVisible(true); A.hp = undefined; A.gun = 0; A.shotT = 1.2; if (sec && !arms.has(A) && scene) arms.set(A, createHolder(scene, A.P)); A.P.setTints(sec ? BLACK : GUARD); if (!kit.has(A) && scene) kit.set(A, createUniform(A, scene, groundAt)); kit.get(A)?.color(sec); A.x = best.x; A.z = best.z; A.at.x = best.x; A.at.z = best.z; A.heading = Math.atan2(p.x - A.x, p.z - A.z); A.speed = 0; A.far = 0; A.bestD = 1e9; RX().chase(A, 5.2 + Math.random() * 0.5); if (!sec) { audio.fx?.('whistle', { x: A.x, y: 1.6, z: A.z }); hud.caption('שריקה של פקח'); } bubbles.say(A, pick(lines().start)); return true;
  }
  // the security's pistols: in the open, seeing the player, from three stars up. The faster the player moves the more they miss
  function shoot(A, d, sees, p, dt, s) {
    const on = sec && RULES.kill && WEAPONS.on && s >= 3 && sees && d < 30 && !p.dead && A.free?.mode === 'chase'; A.gun = damp(A.gun ?? 0, on ? 1 : 0, on ? 6 : 4, dt); if (A.free?.mode === 'chase') A.free.v = on ? (d < 7.5 ? 0 : d < 14 ? 2.1 : 5) : 5.4;
    if (!on) { A.shotT = Math.max(A.shotT ?? 0, 0.6 + Math.random() * 0.5); return; } if ((A.shotT -= dt) > 0 || A.gun < 0.85) return; A.shotT = 0.85 + Math.random() * 0.8; A.kick = 1;
    const m = arms.get(A)?.muzzle(LIST[0], v2) ?? v2.set(A.x, groundAt(A.x, A.z) + 1.4, A.z), hit = Math.random() < clamp(1.05 - d / 32, 0.15, 0.9) * (p.riding ? 0.5 : p.speed > 3.2 ? 0.34 : p.speed > 1 ? 0.5 : 0.72); audio.fx?.('shot', { x: m.x, y: m.y, z: m.z }); api.onFire?.({ A, from: m, hit, dmg: 7 + Math.random() * 4 });
  }
  function dismiss(A, line) { if (line) bubbles.say(A, pick(line)); RX().leave(A); A.going = true; }

  // --- the patrol car: drives at the player, slows for people, backs out when it is stuck
  const lampA = new THREE.MeshBasicMaterial({ color: 0xffb000 }), lampB = new THREE.MeshBasicMaterial({ color: 0xffb000 }), bar = new THREE.MeshStandardMaterial({ color: 0x22252b, roughness: 0.5 }), signs = {};
  function livery(e, dark) {
    let sign = signs[dark]; if (!sign) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = dark ? '#15171c' : '#ffd21f'; g.fillRect(0, 0, 512, 128); g.fillStyle = dark ? '#f4f4f0' : '#15171c'; for (let i = -2; i < 12; i++) { g.beginPath(); g.moveTo(i * 60, 128); g.lineTo(i * 60 + 30, 128); g.lineTo(i * 60 + 46, 100); g.lineTo(i * 60 + 16, 100); g.fill(); } g.font = '900 78px "Heebo Sign", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(dark ? 'אבטחה' : 'פיקוח חניה', 256, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; sign = signs[dark] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }); }
    const S = e.v.spec, g = new THREE.Group(), top = S.eye[1] + 0.4, w = S.width; const box = (a, b, c, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(x, y, z); g.add(o); }; box(w * 0.62, 0.05, 0.24, bar, 0, top, 0.1); box(w * 0.24, 0.11, 0.2, lampA, -w * 0.17, top + 0.07, 0.1); box(w * 0.24, 0.11, 0.2, lampB, w * 0.17, top + 0.07, 0.1);
    for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.36), sign); o.position.set(s * (w / 2 + 0.012), 0.72, 0.05); o.rotation.y = s * Math.PI / 2; g.add(o); } e.drive.root.add(g); e.lights = g;
  }
  const brain = { stuck: 0, back: 0, side: 1 }, q0 = {};
  function think(e, dt) {
    const c = e.v, B = (e.brain ??= { ...brain }), p = player(), lost = hidden > 1.2; let tx = lost ? hunt.x : p.x + p.vx * 0.5, tz = lost ? hunt.z : p.z + p.vz * 0.5;
    const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), sp = c.lon; let err = wrap(Math.atan2(-dx, -dz) - c.yaw);
    const ray = (o, len) => { const h = c.yaw + o, sx = -Math.sin(h), cz = -Math.cos(h); for (let k = 2.6; k < len; k += 0.8) { const x = c.x + sx * k, z = c.z + cz * k; if (grid().query(x - 0.55, z - 0.55, x + 0.55, z + 0.55, (q) => (q.min ? q.max.y > c.groundY + 0.3 && q.min.y < c.groundY + 1.2 && x + 0.5 > q.min.x && x - 0.5 < q.max.x && z + 0.5 > q.min.z && z - 0.5 < q.max.z : Math.hypot(q.x - x, q.z - z) < q.r + 0.5))) return k; } return len; };
    const len = 5 + Math.abs(sp) * 0.9, L = ray(0.42, len), R = ray(-0.42, len), M = ray(0, len + 3); if (Math.min(L, R, M) < len && Math.min(L, R, M) < d) err = L > R ? Math.max(err, 0) + 0.9 * (1 - R / len) + (M < len ? 0.5 : 0) : Math.min(err, 0) - 0.9 * (1 - L / len) - (M < len ? 0.5 : 0);
    let near = 99; for (const A of people.agents) { if (A.hidden || A.dead) continue; const rx = A.x - c.x, rz = A.z - c.z, f = -Math.sin(c.yaw) * rx - Math.cos(c.yaw) * rz, s = Math.abs(Math.cos(c.yaw) * rx - Math.sin(c.yaw) * rz); if (f > 0 && f < 14 && s < 1.7) near = Math.min(near, f); } if (!p.riding && d < 14 && !lost) near = Math.min(near, d); if (lost && d < 9) near = Math.min(near, d);
    const want = near < 14 ? Math.max(0, (near - 4.6) * 1.1) : clamp(Math.min(27, 8 + d * 0.55) * (1 - Math.min(0.75, Math.abs(err) * 0.6)) * clamp(M / (len + 3), 0.3, 1), 3.5, 28);
    if (B.back > 0) { B.back -= dt; return { throttle: -0.8, steer: B.side, hard: false, hop: false, handbrake: false, brake: 0 }; }
    if (Math.abs(sp) < 0.7 && want > 2) { B.stuck += dt; if (B.stuck > 1.3) { B.stuck = 0; B.back = 1.3; B.side = Math.sign(err) || 1; B.fails = (B.fails ?? 0) + 1; } } else { B.stuck = 0; if (sp > 5) B.fails = 0; }
    return { throttle: sp > want + 1.5 ? -0.7 : sp > want ? 0 : 1, steer: clamp(-err * 1.7, -1, 1), hard: d > 14, hop: false, handbrake: false, brake: want < 0.5 && sp < 2 ? 1 : 0 };
  }
  function spawnCar() {
    const p = player(); let best = null;   // on a road or a wide street, out of sight, with the nose toward the player if possible
    const offer = (x, z, yaw) => { const d = Math.hypot(x - p.x, z - p.z); if (d < 42 || d > 125) return; const score = (inView(x, z) ? 0 : 2) + ((-Math.sin(yaw) * (p.x - x) - Math.cos(yaw) * (p.z - z)) / d) * 1.2 - Math.abs(d - 70) / 60 + Math.random() * 0.8; if ((!best || score > best.score) && vehicles.clear(x, z, yaw)) best = { x, z, yaw, score }; };
    for (const P of PATHS) { if (P.hwy) continue; for (let s = Math.random() * 14; s < P.len; s += 14) { at(P, s, q0); offer(q0.x, q0.z, Math.atan2(-q0.hx, -q0.hz)); } }
    for (const L of [MAIN_STREET, EAST_STREET]) for (let i = 0; i + 1 < L.length; i++) { const [a, b] = [L[i], L[i + 1]], yaw = Math.atan2(a[0] - b[0], a[1] - b[1]); offer(b[0], b[1], yaw); offer(b[0], b[1], yaw + Math.PI); }
    if (!best) return; const e = vehicles.spawnNpc(sec ? 'suv' : Math.random() < 0.5 ? 'crossover' : 'hatch', sec ? 0x15171b : 0xf4f4f0, best, think); if (!e) return; livery(e, sec); e.v.lon = 8; e.v.vx = -Math.sin(best.yaw) * 8; e.v.vz = -Math.cos(best.yaw) * 8; cars.push(e); hud.caption('סירנה מתקרבת');
  }

  function ticket() {
    const p = player(), g = guards.find((A) => !A.hidden && !A.going && !A.dead), was = sec; if (was) { const lost = api.onBust?.() ?? 0; if (!lost || jail) money(-500); hud.big('נתפסת', pick(lost && !jail ? BUSTED : HELD), 3.6); } else { money(-500); hud.big('קיבלת דו״ח ₪500', pick(['חניה כפולה בלב', 'חסימת מעבר לסיילים', 'עמידה באדום לבן', 'נשימה בכחול לבן']), 3.4); } audio.fx?.(was ? 'thump' : 'till', { x: p.x, y: 1.4, z: p.z }); if (!was) hud.caption('קופה רושמת'); if (g) bubbles.say(g, pick(lines().got)); sec = jail = false; heat = 0; caught = 0; grace = 6; hud.heat(0); api.slow = 1.6;
    for (const A of guards) if (!A.hidden && !A.dead) dismiss(A); for (const e of cars) e.leaving = true; api.onTicket?.();
  }
  function escaped() { const n = lastStars; if (sec) hud.big('ברחת מהאבטחה', pick(GONE), 3.6); else { money(100 * n); hud.big('התחמקת מהדו״ח', pick(ESCAPED), 3.6); } for (const A of guards) if (!A.hidden && !A.dead) dismiss(A, lines().lost); sec = jail = false; heat = 0; hud.heat(0); for (const e of cars) e.leaving = true; api.onEscape?.(); }

  const api = {
    get zone() { return stars() && !player().dead ? Object.assign(zone, { r: zoneR(stars()) }) : null; }, get lost() { return hidden; }, get foes() { const L = []; for (const A of guards) if (!A.hidden && !A.dead && !A.going) L.push(A); for (const e of cars) if (!e.leaving) L.push(e.v); return L; },
    slow: 0, ease: 1, crime, ticket, onBust: null, get security() { return sec; },
    // a till was robbed: security, at once and in force
    rob() { if (!sec) { sec = true; for (const A of guards) if (!A.hidden && !A.dead) hide(A); for (const e of cars) e.leaving = true; } grace = 0; heat = Math.max(heat, 2.4); crime(0.2); hud.heat(stars()); spawnT = 6; }, guards, cars, get heat() { return heat; }, get stars() { return stars(); },
    set(n) { heat = n; hidden = 0; hud.heat(stars()); },
    onFire: null, force,
    // the player is out of it: everyone goes home, nothing is paid
    calm() { heat = 0; caught = 0; lastStars = 0; sec = jail = false; hud.heat(0); for (const A of guards) if (!A.hidden && !A.dead) dismiss(A); for (const e of cars) e.leaving = true; },
    clear() { heat = 0; caught = 0; lastStars = 0; sec = jail = false; hud.heat(0); guards.forEach(hide); for (const e of cars.splice(0)) vehicles.removeNpc(e); },
    update(dt) {
      for (const k of kit.values()) k.update(dt);
      grace = Math.max(0, grace - dt); const s = stars(), p = player(), wantG = grace > 0 || p.dead ? 0 : p.riding ? Math.min(sec ? 2 : 1, s) : s >= 5 ? 4 : s >= 4 ? 3 : s >= 3 ? 2 : s ? 1 : 0, wantC = grace > 0 || p.dead ? 0 : s >= 5 ? 3 : s >= 4 ? 2 : s >= 2 ? 1 : 0; spawnT -= dt;
      let seen = false, on = 0;
      for (const A of guards) {
        if (A.hidden) continue; const d = gap(p, A.x, A.z);
        if (A.dead) { if ((!A.visible && d > 14 && A.deadT > 6) || d > 90) hide(A); continue; }
        if (A.going || !s) { if (!A.going) dismiss(A, lines().lost); if (d > 45 || (d > 16 && !inView(A.x, A.z))) hide(A); continue; }
        on++; if (!A.free) RX().chase(A, 5.4); const sees = d < 30 && RX().seen(A, p.x, p.z); if (sees && d < 26) seen = true; shoot(A, d, sees, p, dt, s); if (d < A.bestD - 1) { A.bestD = d; A.far = 0; } else A.far += dt; if (A.far > 7 && (d > 40 || !inView(A.x, A.z)) && d > 14) { hide(A); on--; continue; }
        if (d < 1.55 && A.free?.mode === 'chase' && !vehicles.mounting && !p.dead && !(p.riding && p.speed > 2.5)) { caught += dt * (p.riding ? 1.1 : 1.8); }
      }
      const lost = hidden > 1.2; if ((wander -= dt) <= 0 || !lost) { wander = 4; const a = Math.random() * 6.283, r = lost ? 6 + Math.random() * zoneR(s) * 0.6 : 0; hunt.x = zone.x + Math.sin(a) * r; hunt.z = zone.z + Math.cos(a) * r; } for (const A of guards) if (A.free?.mode === 'chase') A.free.to = lost ? hunt : null;   // they don't know where you are
      if (seen) met = true; const fresh = !met || hidden < 2.5;   // out of sight: nobody new turns up beside them
      if (on < wantG && spawnT <= 0 && fresh) { const A = guards.find((g) => g.hidden); spawnT = sec && s >= 3 ? 2.4 : 1.2; if (A) spawnGuard(A); }
      const chasing = cars.filter((e) => !e.leaving);
      for (const e of [...cars]) {
        const d = Math.hypot(e.v.x - p.x, e.v.z - p.z); if (!s) e.leaving = true; if (!e.leaving && (d < 12 || (d < 46 && RX().seen(e.v, p.x, p.z)))) seen = true;
        if (e.leaving) e.npc = (q) => ({ throttle: q.v.lon > 0.5 ? -0.6 : 0, steer: 0, hard: false, hop: false, brake: 1 });
        if ((e.leaving && (d > 55 || (d > 20 && !inView(e.v.x, e.v.z)))) || (!e.leaving && ((e.brain?.fails ?? 0) > 3 || d > 170) && !inView(e.v.x, e.v.z))) { vehicles.removeNpc(e); cars.splice(cars.indexOf(e), 1); continue; }
        if (!e.leaving && !p.dead && !(sec && s >= 3 && RULES.kill && WEAPONS.on && !p.riding) && d < (p.riding ? 5.2 : 4.4) && p.speed < 1.6 && Math.abs(e.v.lon) < 3) caught += dt * 0.9;
      }
      if (chasing.length < wantC && spawnT <= 0 && fresh) { spawnT = 2.5; spawnCar(); }
      if (cars.length) { siren += dt; const k = (siren * 2.2) % 1; lampA.color.setHex(k < 0.5 ? 0xffc020 : 0x4a3000).multiplyScalar(k < 0.5 ? 3 : 1); lampB.color.setHex(k >= 0.5 ? 0xffc020 : 0x4a3000).multiplyScalar(k >= 0.5 ? 3 : 1); if (siren > 1.15 && chasing.length) { siren = 0; const e = chasing[0]; audio.fx?.('siren', { x: e.v.x, y: 1.6, z: e.v.z }); } }
      talk -= dt; if (on && talk <= 0) { talk = 5 + Math.random() * 4; const A = guards.find((g) => !g.hidden && !g.going && !g.dead && g.free?.mode === 'chase'); if (A) bubbles.say(A, pick(lines().chase)); }
      caught = Math.max(0, caught - dt * 0.6); if (caught > 1 && s) return ticket();
      if (s) { lastStars = Math.max(s, s === lastStars ? 0 : lastStars); if (seen) { zone.x = p.x; zone.z = p.z; } const out = Math.hypot(p.x - zone.x, p.z - zone.z) > zoneR(s), need = 5 + s; hidden = seen || p.dead || (!met && on + chasing.length < 1) ? 0 : hidden + dt * (out ? 1 : 0.4); hud.heat(s, hidden > 0.6); hud.escape(hidden > 0.6 ? hidden / need : null, out ? 'לא רואים אותך' : 'מחפשים אותך בעיגול האדום'); if (hidden > need) escaped(); } else { lastStars = 0; met = false; hud.escape(null); }
    },
    // after the crowd has moved: the pistols in their hands
    post(dt) {
      for (const [A, H] of arms) {
        A.kick = Math.max(0, (A.kick ?? 0) - dt * 6); if (A.hidden || A.dead || !A.visible || !((A.gun ?? 0) > 0.02)) { H.hide(); continue; }
        const p = player(); H.shoulder(v2); v.set(p.x, groundAt(p.x, p.z) + 1.25, p.z).sub(v2).normalize(); H.pose(LIST[0], { a: A.gun, d: v, right: rt.set(-Math.cos(A.heading), 0, Math.sin(A.heading)), swing: A.kick });
      }
    },
  };
  return api;
}
