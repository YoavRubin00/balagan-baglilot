// While driving: the speed on an arc, km/h and what the gearbox is doing, bottom right (under the map on a phone, where the pedals leave room).
// Plus the fade the recovery and the edge of the world use.
const CSS = `
#drive-hud { position: fixed; right: calc(env(safe-area-inset-right, 0px) + 34px); bottom: calc(env(safe-area-inset-bottom, 0px) + 26px);
  z-index: 4; width: 168px; pointer-events: none; opacity: 0; transform: translateY(6px); direction: rtl;
  transition: opacity 0.3s, transform 0.3s; color: #fff; text-align: center; filter: drop-shadow(0 1px 5px rgba(12, 14, 20, 0.75)); }
#drive-hud.show { opacity: 1; transform: none; }
#drive-hud svg { display: block; width: 168px; height: 92px; overflow: visible; }
#drive-hud .num { margin-top: -56px; font: 900 50px/1 "Heebo Sign", Arial, sans-serif; font-variant-numeric: tabular-nums; }
#drive-hud .unit { margin-top: 4px; font: 700 15px/1.2 "Heebo Text", Arial, sans-serif; }
#drive-hud .gear { min-height: 1.3em; font: 700 14px/1.3 "Heebo Text", Arial, sans-serif; color: #ffd21f; }
.set-big #drive-hud .unit, .set-big #drive-hud .gear { font-size: 19px; }
html.touch #drive-hud { right: auto; bottom: auto; left: calc(env(safe-area-inset-left, 0px) + 18px); top: calc(env(safe-area-inset-top, 0px) + 134px); scale: 0.56; transform-origin: 0 0; }
#drive-fade { position: fixed; inset: 0; z-index: 6; pointer-events: none; opacity: 0; transition: opacity 0.4s ease;
  background: radial-gradient(ellipse at 50% 60%, #f3dcc4 0%, #d9bca6 60%, #b99d8f 100%); }
#drive-fade.on { opacity: 1; }
`;

const R = 70, CX = 84, CY = 82, FROM = -110, TO = 110;   // arc: deg from straight up
const pt = (deg, r) => [CX + r * Math.sin(deg * Math.PI / 180), CY - r * Math.cos(deg * Math.PI / 180)];
const arc = (a, b, r) => { const [x0, y0] = pt(a, r), [x1, y1] = pt(b, r); return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };

export function createHud({ units = 'mph' } = {}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.id = 'drive-hud';
  const ticks = [];
  for (let k = 0; k <= 12; k++) {
    const d = FROM + (TO - FROM) * k / 12, [x0, y0] = pt(d, R + 4), [x1, y1] = pt(d, R + (k % 3 ? 7 : 10));
    ticks.push(`<line x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}" />`);
  }
  el.innerHTML = `
    <svg viewBox="0 0 168 92" aria-hidden="true">
      <g fill="none" stroke="rgba(255, 255, 255, 0.75)" stroke-width="1.6">${ticks.join('')}</g>
      <path d="${arc(FROM, TO, R - 2)}" fill="none" stroke="rgba(12, 14, 20, 0.45)" stroke-width="7" stroke-linecap="round" />
      <path class="sweep" d="" fill="none" stroke="#ffd21f" stroke-width="5" stroke-linecap="round" />
    </svg>
    <div class="num">0</div>
    <div class="unit">${units === 'kmh' ? 'קמ״ש' : 'מייל בשעה'}</div>
    <div class="gear"></div>`;
  document.body.appendChild(el);
  const fade = document.createElement('div');
  fade.id = 'drive-fade';
  document.body.appendChild(fade);
  const num = el.querySelector('.num'), gear = el.querySelector('.gear'), sweep = el.querySelector('.sweep');
  const k = units === 'kmh' ? 3.6 : 2.237, full = units === 'kmh' ? 200 : 120;
  let shown = false, lastN = -1, lastG = '', lastA = -1;
  return {
    el,
    // v: the ridden vehicle (null hides the HUD)
    update(v, on = true) {
      const show = !!v && on;
      if (show !== shown) { shown = show; el.classList.toggle('show', show); }
      if (!show) return;
      const n = Math.round(Math.abs(v.lon) * k);
      if (n !== lastN) { lastN = n; num.textContent = String(n); }
      const a = Math.round(Math.min(1, n / full) * 200) / 200;
      if (a !== lastA) { lastA = a; sweep.setAttribute('d', a > 0.004 ? arc(FROM, FROM + (TO - FROM) * a, R - 2) : ''); }
      const g = !v.engineOn ? (v.stalled ? 'המנוע נכבה' : 'מתניעים') : v.reverse || v.lon < -0.3 ? 'רוורס' : '';
      if (g !== lastG) { lastG = g; gear.textContent = g; }
    },
    get visible() { return shown; },
    // fade to the morning haze and back: fn runs at the full cover
    fadeThrough(fn, hold = 0.4) {
      fade.classList.add('on');
      setTimeout(() => { fn(); setTimeout(() => fade.classList.remove('on'), 120); }, hold * 1000);
    },
    get fading() { return fade.classList.contains('on'); },
  };
}
