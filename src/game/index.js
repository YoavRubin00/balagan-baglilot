// The game on top of the city: the weapons, the inspectors, money, the reactions' words, input. main.js calls update() once
// a frame after the player's body has been posed and keeps everything else as it was.
import * as THREE from 'three';
import { groundKind, PAVE } from '../world/layout.js';
import { createWeapons, WEAPONS } from './weapons.js';
import { createFx } from './fx.js';
import { createBubbles } from './bubbles.js';
import { createGameHud } from './hud.js';
import { createLaw } from './law.js';
import { settings } from './settings.js';
import { createOnline } from '../net/online.js';
import { createHeist } from './heist.js';
import { createMissions } from './missions.js';
import { createCall } from './call.js';
import { createRoute } from './route.js';
import { createGuide } from './guide.js';
import { createLife } from './life.js';
import { createRunOver } from './runover.js';
import { RULES, readRules } from './rules.js';
import { tumble } from '../world/crowd-react.js';

const HINTS = {
  car: 'רכב מושאל, חניה התפנתה.', taxi: 'רכב מושאל. <b>הנהג כבר התקשר לפקח</b>', shot: 'מה זה הרעש הזה?', hit: 'ככה לא מבקשים הנחה.', mall: 'נסיעה בתוך המתחם.', guard: 'פגעת בפקח. <b>זה כבר אישי</b>', kill: 'ירי במתחם.', ran: 'פגע וברח.', fist: 'ככה לא תופסים תור.',
};
// the shopping streets, where cars don't belong
const inStreets = (x, z) => x > -72 && x < 8 && z > -56 && z < 316 && groundKind(x, z) === PAVE;
export function createGame({ scene, camera, renderer, walker, people, vehicles, traffic, avatar, assets, TP, walkWorld, beach, audio, tills = [], touch: getTouch, capture = false, params = new URLSearchParams() }) {
  settings.apply(); readRules(params); if (params.get('weapons') === '0') WEAPONS.on = false;
  const groundAt = (x, z) => beach.groundAt(x, z), fx = createFx(scene, { groundAt }), hud = createGameHud(), v = new THREE.Vector3();
  const headOf = (A, out) => { if (A.isPlayer) return out.set(walker.pos.x, walker.feetY + 1.95, walker.pos.y); const B = A.P.bones.Head; if (A.visible) { B.getWorldPosition(out); out.y += 0.24; } else out.set(A.x, 1.9 + groundAt(A.x, A.z), A.z); return out; };
  const bubbles = createBubbles({ camera, headOf, near: capture ? 30 : 24 });
  const me = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, speed: 0, riding: false, dead: false };
  const player = () => { const c = vehicles.current; me.riding = !!c; me.dead = !!life?.dead; me.x = walker.pos.x; me.z = walker.pos.y; me.yaw = c ? c.yaw : walker.yaw; me.vx = c ? c.vx : walker.vel.x; me.vz = c ? c.vz : walker.vel.y; me.speed = c ? Math.hypot(c.vx, c.vz) : walker.speed; return me; };
  const RX = people.reactTo?.({ getGrid: () => vehicles.world.grid, inside: walkWorld.inside, getPlayer: player, say: (A, t) => bubbles.say(A, t) });
  let cash = 1000, timeScale = 1, mallT = 0, ridden = null, hornT = 0, crashT = 0, life = null, stats = { hits: 0, tickets: 0, escapes: 0, kills: 0, deaths: 0 };
  const money = (d) => { cash += d; hud.money(cash); }; hud.money(cash, true);
  const audioApi = { fx: (n, p) => { audio.fx?.(n, p); const c = { shot: 'ירייה', boom: 'בום של פלאפל', slap: 'סטירה של כפכף' }[n]; if (c) hud.caption(c); }, horn: (h) => audio.horn(h), speak: (u, f) => audio.speak?.(u, f), hush: () => audio.hush?.(), fetchVoice: (u) => audio.fetchVoice?.(u) };
  const law = createLaw({ scene, people, vehicles, camera, player, grid: () => vehicles.world.grid, hud, audio: audioApi, bubbles, groundAt, money });
  law.onTicket = () => { stats.tickets++; missions.caught(); api.onEvent?.('ticket'); }; law.onEscape = () => { stats.escapes++; heist.keep(); api.onEvent?.('escape'); }; law.onBust = () => heist.lose();
  law.onFire = ({ A, from, hit, dmg }) => {   // the security shoots: at the player, or past them
    const p = player(), to = v.set(p.x + (hit ? 0 : (Math.random() - 0.5) * 2.2), groundAt(p.x, p.z) + (hit ? 1.2 : 0.02), p.z + (hit ? 0 : (Math.random() - 0.5) * 2.2)), d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, l = Math.hypot(d.x, d.y, d.z) || 1; d.x /= l; d.y /= l; d.z /= l; fx.flash(from, d); if (hit && !p.riding) life.hurt(dmg, { dx: d.x, dz: d.z }); else if (hit) { fx.sparks({ x: p.x - d.x * 0.9, y: to.y - 0.3, z: p.z - d.z * 0.9 }, { x: -d.x, y: 0.2, z: -d.z }); audioApi.fx('thump', { x: p.x, y: 1, z: p.z }); } else fx.dust(to, { x: 0, y: 1, z: 0 });
  };

  const isTouch = () => !!getTouch?.()?.enabled, assist = () => { const a = settings.get('assist'); return a === 'max' ? 12 : a === 'off' ? 0.01 : isTouch() ? 7.5 : 2.2; };
  const weapons = createWeapons({
    scene, camera, avatar, walker, people, vehicles, traffic, TP, grid: vehicles.world.grid, groundAt, fx, audio: audioApi, hud, settings: { assist, calm: () => settings.get('calm') || capture, magnet: () => isTouch() || !!walker.pad?.on },
    onSelf: (k, dx, dz) => { life.hurt(70 * k, { dx, dz, power: 5 * k, fall: true, air: 2 + 2 * k, flip: 1 }); },
    onShot: (e) => { if (!e.boom && e.weapon.id !== 'water') online.shot(weapons.index, e.at, e.v ?? e.dir); if (e.boom) law.crime(0.35, HINTS.shot); else if (e.weapon.id === 'pistol') law.crime(0.12, HINTS.shot); api.onEvent?.('shot', e); },
    onHit: ({ weapon, A, dx, dz, what, head, k }) => { stats.hits++; hud.mark(what === 'dead' ? 2 : head ? 1 : 0); const fist = weapon.id === 'fist'; if (A.remote) { online.hit(A, fist ? 6 : weapon.id === 'pistol' ? 0 : weapons.index, dx, dz, k, head); law.crime(0.34, HINTS.hit); } else harm(A, what, fist ? HINTS.fist : HINTS.hit, HINTS.kill, fist || weapon.id === 'flipflop' ? 0.26 : 0.3); api.onEvent?.('hit', { weapon, A, what }); },
  });

  // what the law makes of it, and the people around
  function harm(A, what, soft, hard, k) {
    if (what !== 'dead') return law.crime(A.guard ? (RULES.kill ? 0.8 : 1) : k, A.guard ? HINTS.guard : soft); stats.kills++; law.crime(A.guard ? 1.2 : 0.8, hard, true); RX?.trigger({ kind: 'crash', x: A.x, z: A.z, radius: 24 }); api.onEvent?.('kill', { A });
  }

  // --- the others in this world, and what they do to this player
  const self = { free: null, pw: { hands: 0, cower: 0 }, index: 0, heading: 0, P: null }, esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  function knock(m, by) {
    if (life.dead || (vehicles.riding && !m.dead)) return; if (vehicles.riding) vehicles.dismount(); const car = m.w === 7, r = life.hurt(m.dmg ?? 0, { dx: m.dx, dz: m.dz, power: car ? Math.min(24, (m.sp ?? 5) * 1.5) : m.w === 3 ? 6 : 2.6, fall: !!m.fall, air: m.air ?? 0, flip: car ? -1 : 1, turns: (m.sp ?? 0) > 13 ? 1 : 0, last: !!m.dead });
    if (r === 'dead') { if (by) hud.task(`תודה ל<b>${esc(by)}</b>.`, 4); return api.onEvent?.('fell', { by }); } if (r !== 'down') return audioApi.fx('thump', { x: walker.pos.x, y: 1, z: walker.pos.y });
    audioApi.fx('thump', { x: walker.pos.x, y: 1, z: walker.pos.y }); const loss = Math.max(0, Math.min(50, cash)); if (loss) money(-loss); hud.task(`נפלת${by ? `, תודה ל<b>${esc(by)}</b>` : ''}.${loss ? ` נשפכו ₪${loss}.` : ''}`, 3.4); api.onEvent?.('fell', { by });
  }
  const online = createOnline({ scene, camera, assets, vehicles, beach, walker, people, weapons, bubbles, hud, onHitMe: knock, onDown: (R) => { stats.kills++; hud.task(`<b>${esc(R.name)}</b> בדרך למגרש הגרירה.`, 3.4); law.crime(1, HINTS.kill, true); }, onCount: (n) => api.onCount?.(n), onStatus: (s) => api.onStatus?.(s) });
  // --- robbing tills, and the missions
  const heist = createHeist({ tills, people, weapons, walker, vehicles, camera, law, hud, audio: audioApi, bubbles, fx, money, groundAt, key: () => (isTouch() ? 'כפתור הכוונת' : 'X'), onEvent: (k, t) => { if (k === 'robbed') missions.robbed(t); api.onEvent?.(k, t); } });
  const route = createRoute({ grid: () => vehicles.world.grid, groundAt, inside: walkWorld.inside }), guide = createGuide({ scene, camera, groundAt, route, calm: () => settings.get('calm') }), call = createCall({ hud, audio: audioApi, weapons, walker, vehicles, dead: () => !!life?.dead || !!self.free });
  const missions = createMissions({ player, vehicles, heist, law, hud, audio: audioApi, money, call, route, capture }); hud.onPhone = () => missions.tap();
  life = createLife({ walker, self, hud, audio: audioApi, law, vehicles, weapons, money, cash: () => cash, avatarThird: () => api.needThird, calm: () => settings.get('calm') || capture, onDeath: () => { stats.deaths++; heist.lose(); missions.caught(); online.died(); api.onEvent?.('died'); } });
  const runOver = createRunOver({ people, vehicles, online: () => online, audio: audioApi, fx, groundAt, onHit: ({ A, what, speed }) => { stats.hits++; harm(A, what, HINTS.ran, HINTS.ran, 0.5); if (what !== 'dead') RX?.trigger({ kind: 'crash', x: A.x, z: A.z, radius: 12 + speed }); api.onEvent?.('ran', { A, what, speed }); } });
  vehicles.ahead = (c, dt) => runOver.ahead(c, dt);
  const st = {}; function state() {
    const e = vehicles.currentEntry, c = e?.v; st.weapon = c ? 0 : weapons.index + 1; st.aiming = !c && weapons.aiming; st.firing = !c && weapons.firing && weapons.current?.mode === 'stream'; st.pitch = walker.pitch;
    if (c) Object.assign(st, { mode: e.kind === 'car' ? 1 : 2, x: c.x, z: c.z, yaw: c.yaw, vx: c.vx, vz: c.vz, airY: c.airY, steer: c.steer }); else Object.assign(st, { mode: life.dead ? 4 : self.free ? 3 : 0, x: walker.pos.x, z: walker.pos.y, yaw: walker.yaw, vx: walker.vel.x + walker.push.x, vz: walker.vel.y + walker.push.y, airY: walker.airY, steer: 0 }); return st;
  }

  // --- hands on the keys: the left button or G (no mouse needed) fires, X or the right button aims, Q or the wheel switches, 1-4 pick, 0 puts away. F is for cars (vehicles/index.js)
  const on = () => walker.active && !vehicles.riding && !self.free && !api.paused, typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');
  const pick = (i) => { if (!WEAPONS.on) return; weapons.select(i); if (i >= 0 && api.needThird) api.needThird(); };
  const cycle = (s) => { const n = weapons.list.length; let i = weapons.index + s; if (i >= n) i = -1; if (i < -1) i = n - 1; pick(i); };
  const fire = (down) => weapons.trigger(down), seat = () => walker.active && !api.paused && vehicles.currentEntry?.kind === 'car' && !vehicles.mounting;   // (empty hands punch; from a car it is the pistol, out of the window)
  addEventListener('keydown', (e) => {
    if (e.repeat || typing()) return; if (e.code === 'KeyT' && walker.active && missions.tap()) return; if (e.code === 'KeyG' && seat()) return fire(true); if (!on()) return;
    if (/^(Digit|Numpad)\d$/.test(e.code)) { const k = +e.code.slice(-1); if (k >= 1 && k <= weapons.list.length) pick(k - 1 === weapons.index ? -1 : k - 1); else if (k === 0) pick(-1); }
    else if (e.code === 'KeyQ') cycle(1); else if (e.code === 'KeyG') fire(true); else if (e.code === 'KeyX') weapons.holdAim(true); else if (e.code === 'KeyR') weapons.reload();
  }, true);
  addEventListener('keyup', (e) => { if (e.code === 'KeyG') fire(false); if (e.code === 'KeyX') weapons.holdAim(false); });
  const dom = renderer.domElement;
  addEventListener('mousedown', (e) => { const s = seat(); if (!(on() || s) || !(walker.locked || (e.target === dom && params.has('autostart')))) return; if (e.button === 0) weapons.trigger(true); if (e.button === 2 && !s) weapons.holdAim(true); });
  addEventListener('mouseup', (e) => { if (e.button === 0) weapons.trigger(false); if (e.button === 2) weapons.holdAim(false); }); addEventListener('blur', () => { weapons.trigger(false); weapons.holdAim(false); });
  dom.addEventListener('contextmenu', (e) => e.preventDefault()); let wheelAt = 0; addEventListener('wheel', (e) => { if (!on() || performance.now() - wheelAt < 140 || Math.abs(e.deltaY) < 4) return; wheelAt = performance.now(); cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });

  const api = {
    online, self, heist, missions, route, guide, call, bindAvatar(a) { avatar = a; weapons.bind(a); }, onCount: null, onStatus: null,
    hud, bubbles, fx, law, weapons, stats, settings, player, headOf, money, paused: false, halt: false, get cash() { return cash; }, set cash(n) { cash = n; hud.money(n, true); }, pick, cycle, fire, reload: () => weapons.reload(), life, RX, needThird: null, onEvent: null,
    start() { hud.show(true); life.show(true); }, get aim() { return weapons.aiming ? walker.yaw : null; },
    get timeScale() { return timeScale; },
    honk(h) { RX?.trigger({ kind: 'horn', x: h.x, z: h.z, radius: 11 }); },
    // before the bodies: how fast the world runs (a ticket slows it for a moment)
    pre(dt) { const want = api.halt ? 0.02 : law.slow > 0 ? 0.32 : 1; law.slow = Math.max(0, law.slow - dt); timeScale += (want - timeScale) * Math.min(1, dt * 9); if (settings.get('calm') || capture) timeScale = api.halt ? 0.02 : 1; online.pre(dt * timeScale); return dt * timeScale; },
    update(dt, raw = dt) {
      const p = player(), e = vehicles.currentEntry;
      if (e !== ridden) { if (e && !ridden && !e.npc) { const near = people.agents.some((A) => !A.hidden && !A.dead && Math.hypot(A.x - p.x, A.z - p.z) < 26); if (e.origin === 'traffic') law.crime(1, HINTS.taxi); else if (e.origin === 'parked' && !e.owned && near) law.crime(0.6, HINTS.car); e.owned = true; api.onEvent?.('ride', e); } ridden = e; if (e) { weapons.trigger(false); weapons.holdAim(false); } }
      if (p.riding) {
        hornT -= dt; if ((walker.key('KeyH') || walker.pad?.horn) && hornT <= 0) { hornT = 1.2; RX?.trigger({ kind: 'horn', x: p.x, z: p.z, radius: 15 }); }
        const h = vehicles.current.hit; crashT -= dt; if (h && h.material !== 'person' && h.speed > 3.2 && crashT <= 0) { crashT = 1; RX?.trigger({ kind: 'crash', x: h.px, z: h.pz, radius: 6 + h.speed }); law.crime(0.2 + h.speed * 0.03, 'שפשוף קטן.'); }
        mallT = inStreets(p.x, p.z) && p.speed > 2 ? mallT + dt : Math.max(0, mallT - dt); if (mallT > 4) { mallT = -14; law.crime(0.8, HINTS.mall); }
      }
      life.update(dt);
      if (self.free) {
        const F = self.free; F.t += dt; if (!F.dead && (F.t > 3.6 || p.riding)) self.free = null;
        else { if (F.thrown) { tumble(F, dt); if (F.t > F.down) { F.thrown = false; F.fx *= F.flip; F.fz *= F.flip; } } self.x = walker.pos.x; self.z = walker.pos.y; self.P = avatar?.P; if (self.P?.root.visible) { self.heading = self.P.root.rotation.y; RX?.pose(self); } }
      }
      TP.fall = THREE.MathUtils.damp(TP.fall ?? 0, self.free && (self.free.dead || self.free.t < 3) ? 1 : 0, 5, dt);
      weapons.update(dt, { riding: p.riding || !!vehicles.mounting || !!self.free, car: seat() ? vehicles.current : null }); heist.update(dt); law.update(dt); law.ease = missions.state === 'on' && missions.step < 2 ? 0.45 : 1; missions.update(dt, walker.active); { const g = missions.target; route.update(raw, p, g ? g.to ?? g : null, p.riding ? 'car' : 'foot'); guide.update(raw, g, p); } if (!api.paused && !api.halt) call.update(raw); fx.update(dt, renderer.domElement.height); hud.update(raw); online.tick(raw, state());
    },
    // after the crowd has moved: the bubbles stick to where the heads are now
    post(dt) { guide.post(); law.post(dt); online.post(dt); bubbles.update(dt); },
  };
  return api;
}
