// Minimap, bottom left: the complex from above, drawn once from the site data (streets, paving, buildings, the highway)
// into a canvas and moved and turned under the disc by a CSS transform, with the markers: you, the goal and the way to it, other
// players, your car, and in a chase the red circle they search and the ones who search it. A tap opens the big map. North is the side of +z, so "up" on the page is turned half a circle from the game's own heading.
import { SITE, hwyX, HWY_HALF, ROOMS } from '../world/site/plan.js';

const CSS = `
#minimap { position: fixed; left: calc(env(safe-area-inset-left, 0px) + 36px); bottom: calc(env(safe-area-inset-bottom, 0px) + 32px);
  z-index: 4; width: 150px; height: 150px; pointer-events: none; opacity: 0; transition: opacity 0.6s ease; }
#minimap.show { opacity: 1; }
#minimap .disc { position: absolute; inset: 3px; border-radius: 50%; overflow: hidden; background: rgba(40, 30, 28, 0.35);
  box-shadow: 0 0 0 1px rgba(24, 14, 8, 0.7), 0 2px 14px rgba(20, 12, 8, 0.55); transform: translateZ(0); }
#minimap .map { position: absolute; left: -3px; top: -3px; transform-origin: 0 0; will-change: transform; }
#minimap .map canvas { display: block; }
#minimap .saved { position: absolute; left: -3px; top: -3px; width: 6px; height: 6px; background: rgba(255, 246, 228, 0.95); border: 1px solid rgba(120, 72, 40, 0.8); will-change: transform; }
#minimap .goal { position: absolute; left: -8px; top: -8px; width: 16px; height: 16px; box-sizing: border-box; border: 2px solid #15171c; border-radius: 50%; background: radial-gradient(circle, #15171c 2.4px, #ffd21f 3px); will-change: transform; }
#minimap .map svg { position: absolute; inset: 0 auto auto 0; width: auto; height: auto; overflow: visible; } #minimap .way { fill: none; stroke-linejoin: round; stroke-linecap: round; }
#minimap .foe { position: absolute; left: -4px; top: -4px; width: 8px; height: 8px; border-radius: 50%; background: #ff3b2e; box-shadow: 0 0 0 1.5px #fff; will-change: transform; }
#minimap .tap { position: absolute; inset: 0; border: 0; padding: 0; margin: 0; background: none; border-radius: 50%; display: none; } html.touch #minimap .tap { display: block; pointer-events: auto; }
#minimap .mate { position: absolute; left: -4px; top: -4px; width: 8px; height: 8px; border-radius: 50%; background: #74e08b; box-shadow: 0 0 0 1.5px #14161c; will-change: transform; }
#minimap svg { position: absolute; inset: 0; width: 150px; height: 150px; overflow: visible; }
#minimap .compass { will-change: transform; }
#minimap .compass text { font: 900 12px "Heebo Sign", Arial, sans-serif; fill: #fff; }
#minimap .compass .badge { fill: rgba(18, 22, 32, 0.9); stroke: rgba(255, 255, 255, 0.85); stroke-width: 1; }
#minimap .you { inset: auto; left: 50%; top: 50%; width: 24px; height: 24px; transform: translate(-50%, -50%); filter: drop-shadow(0 0 2px rgba(20, 12, 8, 0.8)); }
html.touch #minimap { left: calc(env(safe-area-inset-left, 0px) + 12px); top: calc(env(safe-area-inset-top, 0px) + 12px); bottom: auto; scale: 0.72; transform-origin: 0 0; }
`;
const SIZE = 150, PX = 1.6;            // css px; map pixels per metre (offscreen)
const VIEW = 0.62;                     // css px per metre on the minimap (~120 m across)
export const MAP = { x0: SITE.bounds.x0, x1: SITE.bounds.x1, z0: SITE.bounds.z0 - 60, z1: SITE.bounds.z1 + 60 };

export const points = (L) => L.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('');
export function drawStatic(PX = 1.6) {
  const W = Math.ceil((MAP.x1 - MAP.x0) * PX), H = Math.ceil((MAP.z1 - MAP.z0) * PX), c = document.createElement('canvas'); c.width = W; c.height = H; c.scale = PX;
  const g = c.getContext('2d'); if (!g?.fillRect) return c;
  const X = (x) => (x - MAP.x0) * PX, Z = (z) => (z - MAP.z0) * PX;
  const ring = (r) => { r.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); g.closePath(); };
  const area = (list, col) => { g.fillStyle = col; for (const s of list) { g.beginPath(); ring(s.o); s.h.forEach(ring); g.fill('evenodd'); } };
  g.fillStyle = 'rgba(166, 156, 120, 0.82)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(66, 70, 78, 0.95)'; g.lineWidth = HWY_HALF * 2 * PX;
  for (const w of ['near', 'far']) { g.beginPath(); for (let z = MAP.z0; z <= MAP.z1; z += 8) g[z === MAP.z0 ? 'moveTo' : 'lineTo'](X(hwyX(z, w)), Z(z)); g.stroke(); }
  area(SITE.ground.asphalt, 'rgba(82, 86, 94, 0.95)'); area(SITE.ground.pave, 'rgba(214, 212, 206, 0.95)'); area(SITE.ground.bed, 'rgba(116, 146, 92, 0.95)');
  g.strokeStyle = 'rgba(255, 255, 255, 0.4)'; g.lineWidth = 1; for (const w of ['near', 'far']) { g.beginPath(); for (let z = MAP.z0; z <= MAP.z1; z += 8) g[z === MAP.z0 ? 'moveTo' : 'lineTo'](X(hwyX(z, w)), Z(z)); g.stroke(); }
  area(SITE.buildings.map((b) => ({ o: b.p, h: [] })), 'rgba(47, 62, 92, 0.98)'); g.strokeStyle = 'rgba(255, 255, 255, 0.55)'; g.lineWidth = 1.2; for (const b of SITE.buildings) { g.beginPath(); ring(b.p); g.stroke(); }
  g.fillStyle = 'rgba(255, 214, 92, 0.95)'; for (const r of ROOMS) g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * PX, (r.z1 - r.z0) * PX);
  return c;
}

export function createMinimap({ shot = false, getPose, getSaved = () => null, getGoal = () => null, getOthers = () => [], getRoute = () => null, getZone = () => null, getFoes = () => [], getSpeed = () => 0, onTap = () => {} } = {}) {
  if (shot || typeof document === 'undefined') return { update() {}, toggle() {}, get visible() { return false; } };
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.id = 'minimap';
  // the map as a composited layer moved by a CSS transform (no per-frame canvas drawing), the
  // compass ticks and north point on a layer turned with it; the chevron and the rings fixed
  const r = SIZE / 2;
  const ticks = [0, 1, 2, 3].map((q) => { const a = q * Math.PI / 2 - Math.PI / 2, c = Math.cos(a), sn = Math.sin(a); return `<line x1="${(r + c * (r - 8)).toFixed(1)}" y1="${(r + sn * (r - 8)).toFixed(1)}" x2="${(r + c * (r - 1)).toFixed(1)}" y2="${(r + sn * (r - 1)).toFixed(1)}" stroke-width="${q ? 0.8 : 1.4}" />`; }).join('');
  el.innerHTML = `
    <div class="disc"><div class="map"></div><i class="saved"></i><i class="goal"></i></div><button class="tap" type="button" aria-label="מפה גדולה"></button>
    <svg class="compass" viewBox="0 0 ${SIZE} ${SIZE}"><g stroke="rgba(255, 255, 255, 0.85)">${ticks}</g>
      <circle class="badge" cx="${r}" cy="7" r="8.5" /><text x="${r}" y="7.5" text-anchor="middle" dominant-baseline="middle">צ</text></svg>
    <svg class="frame" viewBox="0 0 ${SIZE} ${SIZE}"><circle cx="${r}" cy="${r}" r="${r - 0.5}" stroke="rgba(24, 14, 8, 0.55)" stroke-width="1" fill="none" />
      <circle cx="${r}" cy="${r}" r="${r - 2.5}" stroke="rgba(255, 255, 255, 0.8)" stroke-width="1" fill="none" />
      <circle cx="${r}" cy="${r}" r="${r - 5.5}" stroke="rgba(255, 255, 255, 0.0)" stroke-width="0.7" fill="none" /></svg>
    <svg class="you" viewBox="-8 -8 16 16"><defs><linearGradient id="mm-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d8" /><stop offset="1" stop-color="#e9b765" /></linearGradient></defs>
      <path d="M0 -7 L5.2 5.4 L0 2.4 L-5.2 5.4 Z" fill="url(#mm-gold)" stroke="rgba(36, 20, 10, 0.95)" stroke-width="1.1" stroke-linejoin="round" /></svg>`;
  document.body.appendChild(el);
  const mapEl = el.querySelector('.map'), compass = el.querySelector('.compass'), you = el.querySelector('.you'), savedEl = el.querySelector('.saved'), goalEl = el.querySelector('.goal'), disc = el.querySelector('.disc'), mates = [], foes = []; el.querySelector('.tap').addEventListener('click', () => onTap());
  const map = drawStatic();
  map.style.width = `${map.width * VIEW / PX}px`;
  map.style.height = `${map.height * VIEW / PX}px`;
  mapEl.appendChild(map);
  mapEl.insertAdjacentHTML('beforeend', `<svg viewBox="${MAP.x0} ${MAP.z0} ${MAP.x1 - MAP.x0} ${MAP.z1 - MAP.z0}" style="width:${(MAP.x1 - MAP.x0) * VIEW}px;height:${(MAP.z1 - MAP.z0) * VIEW}px"><circle class="zone" fill="rgba(226,38,30,.38)" stroke="#ff4a3d" stroke-width="3" display="none"/><path class="way" stroke="#15171c" stroke-width="11"/><path class="way" stroke="#ffd21f" stroke-width="7"/></svg>`);
  const zoneEl = mapEl.querySelector('.zone'), ways = mapEl.querySelectorAll('.way'); let drawn = null, zk = '', zoom = 1;
  let on = true, northUp = false, frame = 0, last = '';
  el.classList.add('show');

  addEventListener('keydown', (ev) => {
    if (ev.code !== 'KeyN' || ev.repeat) return;
    if (ev.shiftKey) northUp = !northUp;
    else { on = !on; el.classList.toggle('show', on); }
  });

  function draw() {
    const p = getPose();
    if (!p) return;
    zoom += ((getSpeed() > 6 ? 0.72 : 1.12) - zoom) * 0.05; const rot = northUp ? Math.PI : -p.heading, k = VIEW * zoom;
    const deg = (rot * 180 / Math.PI).toFixed(1);
    const tx = (-(p.x - MAP.x0) * VIEW).toFixed(1), tz = (-(p.z - MAP.z0) * VIEW).toFixed(1);
    const key = deg + tx + tz + zoom.toFixed(3), R = getRoute(), Z = getZone(), zn = Z ? `${Z.x.toFixed(1)},${Z.z.toFixed(1)},${Z.r}` : '';
    if (R !== drawn) { drawn = R; const d = R && R.length > 1 ? points(R) : ''; for (const w of ways) w.setAttribute('d', d); }
    if (zn !== zk) { zk = zn; zoneEl.setAttribute('display', Z ? '' : 'none'); if (Z) { zoneEl.setAttribute('cx', Z.x); zoneEl.setAttribute('cy', Z.z); zoneEl.setAttribute('r', Z.r); } }
    if (key !== last) {
      last = key;
      mapEl.style.transform = `translate(${r}px, ${r}px) rotate(${deg}deg) scale(${zoom.toFixed(3)}) translate(${tx}px, ${tz}px)`;
      compass.style.transform = `rotate(${(+deg + 180).toFixed(1)}deg)`;
      you.style.transform = `translate(-50%, -50%) rotate(${northUp ? (p.heading * 180 / Math.PI + 180).toFixed(1) : 0}deg)`;
    }
    const pin = (q, s, turn = '', lim = r - 11) => { q.style.display = s ? 'block' : 'none'; if (!s) return; const dx = (s.x - p.x) * k, dz = (s.z - p.z) * k, c = Math.cos(rot), sn = Math.sin(rot); let sx = dx * c - dz * sn, sy = dx * sn + dz * c; const d = Math.hypot(sx, sy); if (d > lim) { sx *= lim / d; sy *= lim / d; } q.style.transform = `translate(${(r + sx).toFixed(1)}px, ${(r + sy).toFixed(1)}px)${turn}`; };
    pin(goalEl, getGoal()); const O = getOthers(); for (let i = 0; i < Math.max(O.length, mates.length); i++) pin(mates[i] ??= disc.insertBefore(Object.assign(document.createElement('i'), { className: 'mate' }), goalEl), O[i] ?? null);
    const X = getFoes(); for (let i = 0; i < Math.max(X.length, foes.length); i++) pin(foes[i] ??= disc.insertBefore(Object.assign(document.createElement('i'), { className: 'foe' }), goalEl), X[i] ?? null);
    // the saved car: an ivory lozenge (on the rim when off the map)
    const s = getSaved();
    savedEl.style.display = s ? 'block' : 'none';
    if (s) {
      const dx = (s.x - p.x) * k, dz = (s.z - p.z) * k, c = Math.cos(rot), sn = Math.sin(rot);
      let sx = dx * c - dz * sn, sy = dx * sn + dz * c;
      const d = Math.hypot(sx, sy), lim = r - 9;
      if (d > lim) { sx *= lim / d; sy *= lim / d; }
      savedEl.style.transform = `translate(${(r + sx).toFixed(1)}px, ${(r + sy).toFixed(1)}px) translate(-50%, -50%) rotate(45deg)`;
    }
  }

  return {
    el,
    // (every second frame; a transform write, the compositor does the rest)
    update() { if (on && (frame++ & 1) === 0) draw(); },
    toggle(v = !on) { on = v; el.classList.toggle('show', on); },
    setNorthUp(v) { northUp = !!v; },
    get visible() { return on; },
    get northUp() { return northUp; },
  };
}
