// Distance culling for the extended district: per-block objects are shown only while the
// viewer is within a tier-dependent distance of their z range (frustum culling handles the
// rest). Objects register with a kind:
//   'detail' - small parts of a block (window frames, furniture, patios, street furniture)
//   'cars'   - parked-car rows
// plus update hooks (palm crown LOD). updateLod(camera) returns true when something changed.
import { QUALITY } from '../quality.js';

const RADIUS = {
  high: { detail: 170, cars: 260, palmNear: 150 },
  medium: { detail: 130, cars: 190, palmNear: 110 },
  low: { detail: 80, cars: 120, palmNear: 70 },
};
export const LOD = RADIUS[QUALITY.tier] ?? RADIUS.high;

const items = [];
const hooks = [];
let lastX = NaN, lastZ = NaN;

// box: { x0, x1, z0, z1 }; r: a distance (m) or a kind
export function registerLod(obj, box, r = 'detail') { items.push({ obj, ...box, r: typeof r === 'number' ? r : LOD[r] ?? LOD.detail }); }
// fn(cameraPosition) -> true if it changed anything
export function registerLodHook(fn) { hooks.push(fn); }

export function updateLod(camera) {
  const { x, z } = camera.position;
  if (Math.hypot(x - lastX, z - lastZ) < 2) return false;
  lastX = x; lastZ = z;
  let changed = false;
  for (const it of items) {
    const v = Math.hypot(Math.max(0, it.x0 - x, x - it.x1), Math.max(0, it.z0 - z, z - it.z1)) < it.r;
    if (it.obj.visible !== v) { it.obj.visible = v; changed = true; }
  }
  for (const fn of hooks) if (fn(camera.position)) changed = true;
  return changed;
}
window.__lod = { items, LOD };
