// Shared places and measures of the complex (metres, y up). x+ = west (Highway 2, the fields), z+ = north.
import { SITE, groundAt, groundKind, bumpAt, hwyX, HWY_HALF, KERB, NAT, ASP, PAVE, BED, buildingAt, roomAt } from './site/plan.js';

export { SITE, groundKind, bumpAt, hwyX, HWY_HALF, NAT, ASP, PAVE, BED };
export const CURB_HEIGHT = KERB, EYE_HEIGHT = 1.7;
export const SEA_LEVEL = -100;                                     // (there is no water here; the walker's wading rules never start)
export const groundHeight = groundAt;
// where people and vehicles may go: from the far side of the car park to the far side of Highway 2
export const AREA = { x0: -313, x1: 112, z0: -250, z1: 402 };

// The two shopping streets as centre lines (south to north), for walkers, lamps and the map.
export const MAIN_STREET = [[-21.3, -58], [-21.3, -36], [-19, -26], [-18.2, -13], [-15.4, 0], [-14, 12], [-12.6, 22], [-12, 34], [-10, 44], [-10, 74], [-7.4, 86], [-4, 100], [-1.6, 113], [1.4, 130], [1.5, 152], [1.6, 180], [1, 200], [0.2, 214], [-0.6, 232], [-4, 248], [-5, 268], [-7, 286]];
export const EAST_STREET = [[-56.7, -58], [-56.7, -6], [-54, 2], [-53.6, 14], [-52, 24], [-51, 36], [-50.6, 46], [-47.4, 54], [-46.6, 68], [-42, 80], [-41.9, 150], [-36, 168], [-34.3, 186], [-34.6, 240], [-39.6, 248], [-39.4, 276], [-34, 286]];
export const SQUARE = { x0: -44, x1: 6, z0: 153.5, z1: 175.5 };      // the main square under the sails
export const COURT = { x0: -40, x1: -2.5, z0: 280, z1: 314 };        // the north court
export const ALLEYS = [{ z: 25.6, x0: -49, x1: -16 }, { z: 68, x0: -47, x1: -10 }, { z: 49.3, x0: -83, x1: -50 }, { z: 91.6, x0: -83, x1: -42 }, { z: 164.5, x0: -84, x1: 1 }];
// x of a street's centre line at z
export function lineX(line, z) { let i = 0; while (i < line.length - 2 && line[i + 1][1] < z) i++; const [a, b] = [line[i], line[i + 1]]; return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, (z - a[1]) / (b[1] - a[1]))); }

export const SPAWN = { x: -73, z: 157, heading: 205 };               // by the west end of the square, the open car a few steps ahead
export const CAR = { x: -78.6, z: 168, yaw: Math.PI };               // the open car waits by the square, off the road
// places people get sent to and the map names
export const PLACES = {
  square: { x: -22, z: 164, name: 'הרחבה המרכזית' }, south: { x: -21.3, z: -56, name: 'הכניסה הדרומית' }, court: { x: -21, z: 296, name: 'החצר הצפונית' },
  parking: { x: -170, z: 50, name: 'החניון הגדול' }, cinema: { x: -60, z: -96, name: 'בית הקולנוע' }, fuel: { x: 28, z: -30, name: 'תחנת הדלק' }, tower: { x: -45, z: 122, name: 'המגדל' }, bridge: { x: 47, z: -134, name: 'הגשר מעל כביש 2' },
};

// Afternoon sun, high in the south-west. (The angle convention is the sky's own: 0 = toward -z, 90 = toward +x.)
// open sky above, or under a roof
export const sunny = (p) => !buildingAt(p.x, p.z) && !roomAt(p.x, p.z);
export const SUN = { azimuthDeg: 58, elevationDeg: 39 };
export function compassToDir(azimuthDeg, elevationDeg, target) {
  const az = (azimuthDeg * Math.PI) / 180, el = (elevationDeg * Math.PI) / 180;
  target.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  return target;
}
