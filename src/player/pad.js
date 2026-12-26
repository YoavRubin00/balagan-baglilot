// A game controller, laid out the way people know from open-world games. Driving: right trigger gas, left trigger brake (and
// on into reverse), right bumper handbrake, left stick steers. On foot: left trigger aims, right trigger uses what is in the
// hand, A runs, X jumps. Y gets in and out. The state is its own object (walker.pad), merged where keys and touch are read.
const DEAD = 0.14, curve = (v) => { const a = Math.abs(v); return a < DEAD ? 0 : Math.sign(v) * ((a - DEAD) / (1 - DEAD)) ** 1.55; };
export function createPad(walker, { vehicles, game = () => null, onMenu, onRadio, onCamera, get = () => navigator.getGamepads?.() ?? [] } = {}) {
  const P = walker.pad = { on: false, x: 0, y: 0, gas: 0, brake: 0, hand: 0, run: false, horn: false }, was = new Array(20).fill(false); let idle = 0;
  const clear = () => { P.x = P.y = P.gas = P.brake = P.hand = 0; P.run = P.horn = false; };
  return {
    state: P,
    // once a frame, before the walker and the cars read their input
    update(dt) {
      let g = null; for (const q of get()) if (q?.connected !== false && q?.axes?.length >= 2 && q.buttons?.length >= 10) { g = q; break; } if (!g) { if (P.on) { P.on = false; clear(); game()?.weapons.trigger(false); game()?.weapons.holdAim(false); } return; }
      const val = (i) => g.buttons[i]?.value ?? 0, down = (i) => val(i) > 0.35, hit = (i) => down(i) && !was[i], up = (i) => !down(i) && was[i], x = curve(g.axes[0] ?? 0), y = -curve(g.axes[1] ?? 0), lx = curve(g.axes[2] ?? 0), ly = curve(g.axes[3] ?? 0);
      if (x || y || lx || ly || g.buttons.some((b) => b.pressed)) { P.on = true; idle = 0; } else if ((idle += dt) > 20) P.on = false;
      const G = game(), W = G?.weapons, live = walker.active && !G?.paused;
      if (live) {
        const car = vehicles.riding, k = W?.aiming ? 0.55 : 1; P.x = x; P.y = y; if (lx || ly) walker.look(lx * 3.1 * k * dt, ly * 2.0 * k * dt);
        P.gas = car ? val(7) : 0; P.brake = car ? val(6) : 0; P.hand = car && (down(5) || down(0)) ? 1 : 0; P.horn = car && down(10); P.run = !car && down(0);
        if (car) { if (hit(4)) W?.trigger(true); if (up(4)) W?.trigger(false); if (hit(15) || hit(14)) onRadio?.(); }
        else { if (hit(6)) W?.holdAim(true); if (up(6)) W?.holdAim(false); if (hit(7)) G?.fire(true); if (up(7)) G?.fire(false); if (hit(4) || hit(15)) G?.cycle(1); if (hit(14)) G?.cycle(-1); if (hit(2)) walker.jump(); if (hit(1)) G?.reload?.(); }
        if (hit(3)) vehicles.toggle(); if (hit(11)) onCamera?.(); if (hit(12)) G?.missions.tap(); if (hit(9)) onMenu?.();
      } else clear();
      for (let i = 0; i < was.length; i++) was[i] = down(i);
    },
  };
}
