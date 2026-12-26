// Jump to a place on the map through a quick fade. Each destination is resolved when it is used: a spot the walker could
// stand on, clear of every collider by a little more than the walker's radius.
import { EYE_HEIGHT, SEA_LEVEL, PLACES, SPAWN } from '../world/layout.js';

const R_CLEAR = 0.38;                 // m: the walker's 0.3 m radius and a margin
const MAX_WADE = 0.5, FADE = 0.35;    // s each way
export const DESTINATIONS = [...Object.entries(PLACES).map(([id, p], i) => ({ key: String(i + 1), id, ...p })), { key: '0', id: 'start', name: 'נקודת ההתחלה', x: SPAWN.x, z: SPAWN.z, heading: SPAWN.heading }];
const deg = (r) => (r * 180) / Math.PI;
// compass heading (0 = toward -z, 90 = toward +x) from (x, z) toward (tx, tz)
export const headingTo = (x, z, tx, tz) => ((deg(Math.atan2(tx - x, -(tz - z))) % 360) + 360) % 360;

// Whether the walker could stand at (x, z) with its feet at feetY (walker.js blocked(), with
// a margin): inside the world, not in deep water, clear of the circles and of the boxes
// between the feet and the head.
export function standable(world, x, z, feetY, r = R_CLEAR, avoid = []) {
  const b = world.bounds;
  if (world.inside ? !world.inside(x, z) : b && (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1)) return false;
  if (SEA_LEVEL - feetY > MAX_WADE * 0.5) return false;
  const head = feetY + 1.8;
  for (const c of world.circles) {
    if (c.disabled) continue;
    const dx = x - c.x, dz = z - c.z, rr = r + c.r;
    if (dx * dx + dz * dz < rr * rr) return false;
  }
  for (const c of avoid) { const rr = r + c.r; if ((x - c.x) ** 2 + (z - c.z) ** 2 < rr * rr) return false; }
  for (const q of world.boxes) {
    if (q.disabled || q.max.y < feetY + 0.05 || q.min.y > head) continue;
    const cx = Math.max(q.min.x, Math.min(x, q.max.x)), cz = Math.max(q.min.z, Math.min(z, q.max.z));
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return false;
  }
  return true;
}

// Nearest standable spot to (x, z), in rings out to maxR. level: the surface to stand on
// (a deck height: only spots on it count), else the ground.
export function findSpot(world, x, z, { level = null, maxR = 6, avoid = [], accept = null } = {}) {
  for (let r = 0; r <= maxR + 1e-6; r += 0.35) {
    const n = r === 0 ? 1 : Math.max(8, Math.round((2 * Math.PI * r) / 0.35));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const y = world.heightAt(px, pz, level ?? -Infinity);
      if (level != null && Math.abs(y - level) > 0.02) continue;
      if (accept && !accept(px, pz, y)) continue;
      if (standable(world, px, pz, y, R_CLEAR, avoid)) return { x: px, z: pz, feetY: y };
    }
  }
  return null;
}

const CSS = `
#ft-fade { position: fixed; inset: 0; z-index: 6; pointer-events: none; opacity: 0; transition: opacity ${FADE}s ease; background: #0f1115; }
#ft-fade.on { opacity: 1; }
#ft-toast { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 104px); transform: translate(-50%, -6px); z-index: 7; pointer-events: none; opacity: 0;
  transition: opacity 0.4s ease, transform 0.4s ease; direction: rtl; text-align: center; color: #fff; font: 900 24px/1.2 "Heebo Sign", Arial, sans-serif; text-shadow: 0 2px 10px rgba(0, 0, 0, 0.7), 0 0 2px rgba(0, 0, 0, 0.9); white-space: nowrap; }
#ft-toast.show { opacity: 1; transform: translate(-50%, 0); }
`;
// walker, vehicles: the game's; onArrive({ riding }): after each jump (camera snaps, shadow)
export function createFastTravel({ walker, vehicles, shot = false, onArrive = null } = {}) {
  const none = { travel: () => false, attachTouch() {}, destinations: DESTINATIONS, busy: false };
  if (shot || typeof document === 'undefined') return none;
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const fade = document.createElement('div'), toast = document.createElement('div'); fade.id = 'ft-fade'; toast.id = 'ft-toast'; document.body.append(fade, toast);
  let timer = 0, busy = false;
  const show = (t) => { toast.textContent = t; toast.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => toast.classList.remove('show'), 2000); };
  function jump(d) {
    if (vehicles.currentEntry && !vehicles.dismount()) { show('אין פה מקום לצאת מהרכב'); return null; }
    const s = findSpot(walker.world, d.x, d.z, { maxR: 9 }); if (!s) return false;
    walker.set(s.x, s.feetY + EYE_HEIGHT, s.z, d.heading ?? headingTo(s.x, s.z, -20, 164), 0); walker.keys.clear(); walker.vel.set(0, 0); walker.jumpReq = false; if (walker.pedals) walker.pedals.gas = walker.pedals.brake = walker.pedals.hand = 0;
    onArrive?.({ riding: false }); return true;
  }
  function travel(key) {
    const d = DESTINATIONS.find((q) => q.key === String(key) || q.id === key); if (!d || busy || vehicles.mounting) return false;
    busy = true; fade.classList.add('on');
    setTimeout(() => {
      let ok = false; try { ok = jump(d); } catch (err) { console.error('fast travel', err); }
      if (ok) show(d.name); else if (ok === false) show('אין שם מקום לעמוד');
      requestAnimationFrame(() => fade.classList.remove('on')); setTimeout(() => { busy = false; }, FADE * 1000);
    }, FADE * 1000);
    return true;
  }
  return { travel, attachTouch() {}, destinations: DESTINATIONS, get busy() { return busy; } };
}
