// What a car does to someone in its way (RULES.over). Slowly it only pushes them aside, faster it knocks them down, and at
// speed it throws them. Called by the car the player drives, just before it moves: whoever is about to be touched is hit by
// how fast the car closes on them and stops being an obstacle, so the car goes on with a little less speed.
import { RULES } from './rules.js';
export const SHOVE = 1, KNOCK = 3.2, KILL = 7.8;       // m/s at the point of contact
export const carDamage = (v) => (v >= KILL ? 220 : v >= KNOCK ? (v - 1.6) * 13 : 0);
export function createRunOver({ people, vehicles, online = () => null, audio, fx, groundAt, onHit = () => {} }) {
  const out = { n: 0, x: 0, z: 0, v: 0 }; let clock = 0;
  // how fast v closes on a point it will touch within dt (0: it will not)
  function touch(v, x, z, r, dt, q) {
    let best = 0; const mx = v.vx * dt * 1.3, mz = v.vz * dt * 1.3, l2 = mx * mx + mz * mz;
    for (const c of v.circlesWorld) {
      let k = l2 > 1e-9 ? ((x - c.x) * mx + (z - c.z) * mz) / l2 : 0; k = k < 0 ? 0 : k > 1 ? 1 : k; const dx = x - c.x - mx * k, dz = z - c.z - mz * k, d = Math.hypot(dx, dz); if (d > c.r + r + 0.06) continue;
      const nx = d > 1e-4 ? dx / d : 0, nz = d > 1e-4 ? dz / d : 0, close = Math.max(v.vx * nx + v.vz * nz, 0.02); if (close > best) { best = close; q.nx = nx; q.nz = nz; }
    }
    return best;
  }
  const q = { nx: 0, nz: 0 };
  function slow(v, k) { v.vx *= 1 - k; v.vz *= 1 - k; v.lon *= 1 - k; }
  return {
    // v: the car the player drives. Says whether anyone was hit (for the jolt and the sound), or null
    ahead(v, dt) {
      if (!RULES.over) return null; clock += dt; out.n = 0; out.v = 0; const RX = people.reactions, reach = (v.spec.length ?? 4.5) / 2 + 1.6 + Math.hypot(v.vx, v.vz) * dt; if (!RX) return null;
      for (const A of people.agents) {
        if (A.hidden || A.dead || Math.abs(A.x - v.x) > reach || Math.abs(A.z - v.z) > reach) continue; const close = touch(v, A.x, A.z, 0.3, dt, q); if (!close) continue;
        A.col.r = 0; if (clock < (A.ranT ?? 0) || close < 0.4) continue;
        const sp = Math.hypot(v.vx, v.vz) || 1, ux = v.vx / sp, uz = v.vz / sp, down = A.free?.mode === 'fall'; let what = '';
        if (down ? close > 2 : close >= KNOCK) {
          const fast = close >= KILL; what = RX.hurt(A, down ? 60 + close * 6 : carDamage(close), { dx: ux * 0.75 + q.nx * 0.45, dz: uz * 0.75 + q.nz * 0.45, power: fast ? Math.min(13, sp * 0.72) : close * 0.95, fall: true, air: fast && !down ? Math.min(5.2, 1.5 + sp * 0.15) : 0, flip: -1, turns: sp > 13 ? 1 : 0 });
          audio.fx('thump', { x: A.x, y: 0.8, z: A.z }); fx.dust({ x: A.x, y: groundAt(A.x, A.z) + 0.6, z: A.z }, { x: ux, y: 0.5, z: uz }, [0.8, 0.78, 0.74], 0.9); slow(v, fast ? 0.055 : 0.09); A.ranT = clock + (down ? 0.8 : 0.5); out.n++; out.x = A.x; out.z = A.z; out.v = Math.max(out.v, close); onHit({ A, what, speed: close });
        } else if (!down && close >= SHOVE && A.free?.mode !== 'stagger') { RX.start(A, 'stagger', { fx: q.nx, fz: q.nz, slide: 1 + close * 1.1, sx: v.x, sz: v.z }); RX.speak(A, 'car', 0.7); A.ranT = clock + 0.4; }
      }
      // other players on foot: the server decides, this only says it happened
      const net = online(); if (net) for (const w of vehicles.walkers) {
        if (!w.R || w.r <= 0 || Math.abs(w.x - v.x) > reach || Math.abs(w.z - v.z) > reach) continue; const close = touch(v, w.x, w.z, 0.3, dt, q); if (!close) continue; if (close >= KNOCK) { w.r = 0; if (clock < (w.R.ranT ?? 0)) continue; const sp = Math.hypot(v.vx, v.vz) || 1; w.R.ranT = clock + 1; net.over(w.R, close, v.vx / sp, v.vz / sp); audio.fx('thump', { x: w.x, y: 0.8, z: w.z }); slow(v, 0.06); out.n++; out.x = w.x; out.z = w.z; out.v = Math.max(out.v, close); }
      }
      return out.n ? out : null;
    },
  };
}
