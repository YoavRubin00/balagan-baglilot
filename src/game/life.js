// The player's own health: a bar under the map, a flash at the edge when hit, slowly back to full when left alone (to half, while the security is after them). At zero:
// "נגררת", a short look at it, and then the tow yard or the main street, all well again and ₪250 lighter.
import { RULES } from './rules.js';
import { SPAWN } from '../world/layout.js';
import { JACKY } from './missions.js';
const pick = (a) => a[Math.floor(Math.random() * a.length)], YARDS = [{ x: SPAWN.x, z: SPAWN.z, h: SPAWN.heading }, { x: 0.4, z: 110, h: 181 }, { x: JACKY.x + 7, z: JACKY.z + 8, h: 90 }];
const FROM = ['שחרור מהמגרש', 'דמי גרירה', 'גרירה, אחסנה ומע״מ'];
const CSS = `#life { position: fixed; left: calc(env(safe-area-inset-left, 0px) + 40px); bottom: calc(env(safe-area-inset-bottom, 0px) + 17px); width: 142px; height: 8px; z-index: 4; box-sizing: border-box; border-radius: 5px; background: rgba(12,14,20,.62); box-shadow: 0 0 0 1.5px rgba(12,14,20,.75); overflow: hidden; opacity: 0; transition: opacity .4s; pointer-events: none; }
#life.on { opacity: 1; } #life i { display: block; height: 100%; width: calc(var(--k, 1) * 100%); background: #74e08b; transition: width .18s; } #life.low i { background: #ff7a5c; } #life.low.on { animation: life .9s infinite; } @keyframes life { 50% { box-shadow: 0 0 0 3px rgba(255,122,92,.75); } } .set-calm #life.low.on { animation: none; }
html.touch #life { bottom: auto; top: calc(env(safe-area-inset-top, 0px) + 126px); left: calc(env(safe-area-inset-left, 0px) + 16px); width: 100px; height: 7px; } .set-big #life { height: 12px; } .set-contrast #life { background: #000; box-shadow: 0 0 0 2px #fff; }
#ouch { position: fixed; inset: 0; z-index: 3; pointer-events: none; opacity: 0; background: radial-gradient(ellipse at 50% 50%, rgba(20,8,6,0) 52%, rgba(150,44,24,.6) 100%); } #gray { position: fixed; inset: 0; z-index: 3; pointer-events: none; opacity: 0; transition: opacity .5s; backdrop-filter: grayscale(1) contrast(1.12); -webkit-backdrop-filter: grayscale(1) contrast(1.12); } #gray.on { opacity: 1; }`;
export function createLife({ walker, self, hud, audio, law, vehicles, weapons, money, cash, avatarThird, onDeath = () => {}, calm = () => false }) {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS })); const div = (id) => document.body.appendChild(Object.assign(document.createElement('div'), { id, ariaHidden: 'true' })), bar = div('life'), ouch = div('ouch'), gray = div('gray'); bar.innerHTML = '<i></i>';
  let hp = 100, quiet = 99, flash = 0, dead = 0, shown = -1, back = false;
  const fall = (dx, dz, o) => { const l = Math.hypot(dx, dz) || 1; self.free = { mode: 'fall', t: 0, delay: 0, down: 2.2, fx: dx / l, fz: dz / l, ...o }; walker.vel.set(0, 0); avatarThird()?.(); weapons.trigger(false); weapons.holdAim(false); };
  const api = {
    get hp() { return hp; }, get dead() { return dead > 0; }, set(n) { hp = n; }, fall,
    // dmg points; o: { dx, dz: the push, power, fall: knocked over, air: thrown, by: who (a name), last: the server says this was the last one }
    hurt(dmg, { dx = 0, dz = 1, power = 2.4, fall: over = false, air = 0, flip = -1, turns = 0, last = false } = {}) {
      if (dead) return 'dead'; if (RULES.kill) { hp = last ? 0 : Math.max(0, hp - dmg); quiet = 0; flash = Math.min(1, flash + 0.35 + dmg / 90); } const l = Math.hypot(dx, dz) || 1;
      if (RULES.kill && hp <= 0) { api.die({ dx, dz, power, air, flip, turns }); return 'dead'; }
      if (over && !self.free) { walker.stun = 3.5; fall(dx, dz, air ? { thrown: true, y: 0.02, vy: air, air: 2 * air / 9.8 + 0.12, flip, turns } : {}); walker.push.set(dx / l * power, dz / l * power); return 'down'; } walker.push.set(dx / l * 1.1, dz / l * 1.1); return 'hurt';
    },
    die({ dx = 0, dz = 1, power = 2.4, air = 0, flip = -1, turns = 0 } = {}) {
      hp = 0; dead = 0.001; back = false; walker.stun = 99; const l = Math.hypot(dx, dz) || 1; fall(dx, dz, { down: Infinity, dead: true, limp: Array.from({ length: 5 }, Math.random), ...(air ? { thrown: true, y: 0.02, vy: air, air: 2 * air / 9.8 + 0.12, flip, turns } : {}) }); walker.push.set(dx / l * power, dz / l * power); audio.fx('thump', { x: walker.pos.x, y: 1, z: walker.pos.y });
      const loss = Math.max(0, Math.min(250, cash())); onDeath(); if (loss) money(-loss); hud.big('נגררת', loss ? `₪${loss}, ${pick(FROM)}.` : 'הפעם זה עלינו.', 3.9); law.calm(); gray.classList.add('on');
    },
    revive() {
      const far = YARDS.map((y) => ({ y, d: Math.hypot(y.x - walker.pos.x, y.z - walker.pos.y) })).filter((o) => o.d > 24).sort((a, b) => a.d - b.d)[0]?.y ?? YARDS[0]; let { x, z } = far; for (let k = 0; k < 14 && walker.blocked(x, z); k++) { x = far.x + (Math.random() - 0.5) * 5; z = far.z + (Math.random() - 0.5) * 5; }
      law.clear(); walker.teleport(x, z, far.h, -4); walker.stun = 0; walker.push.set(0, 0); walker.vel.set(0, 0); walker.keys.clear(); self.free = null; hp = 100; quiet = 99; dead = 0; flash = 0; gray.classList.remove('on');
    },
    update(dt) {
      if (dead) { dead += dt; if (dead > 3.4 && !back) { back = true; if (vehicles.hud?.fadeThrough) vehicles.hud.fadeThrough(api.revive, 0.45); else api.revive(); } } else { quiet += dt; const top = law.stars >= 3 ? 50 : 100; if (quiet > 7 && hp < top) hp = Math.min(top, hp + dt * 10); }
      flash = Math.max(0, flash - dt * 1.7); ouch.style.opacity = (Math.max(flash * (calm() ? 0.35 : 0.9), !dead && hp < 30 ? 0.28 : 0)).toFixed(2); const k = Math.round(hp); if (k !== shown) { shown = k; bar.style.setProperty('--k', k / 100); bar.classList.toggle('low', k < 30); }
    },
    show(on) { bar.classList.toggle('on', on && RULES.kill); },
  };
  return api;
}
