// The whole complex on the screen, north up: where you are, where to, the way there, and who is after you. M, or a tap on the small map.
import { SITE } from '../world/site/plan.js';
import { drawStatic, MAP, points } from './minimap.js';
import { PLACES } from '../world/layout.js';
import { SHOPS } from '../data/shops.js';
const CROP = { x0: -205, x1: 112, z0: -118, z1: 352 };
const CSS = `
#bigmap { position: fixed; inset: 0; z-index: 8; display: none; place-items: center; background: rgba(10,12,18,.86); direction: rtl; font-family: "Heebo Text", Arial, sans-serif; color: #fff; touch-action: none; } #bigmap.on { display: grid; }
#bigmap .sheet { position: relative; overflow: hidden; border-radius: 12px; box-shadow: 0 0 0 2px rgba(255,255,255,.55), 0 20px 80px #000; background: #3b3a33; } #bigmap .sheet > canvas, #bigmap .sheet > svg { position: absolute; left: 0; top: 0; }
#bigmap .n { position: absolute; transform: translate(-50%, -50%); font: 700 13px/1.05 "Heebo Text", Arial, sans-serif; text-align: center; text-shadow: 0 0 3px #15171c, 0 0 3px #15171c, 0 1px 5px #000; max-width: 108px; pointer-events: none; } #bigmap .n.p { font: 900 16px/1.05 "Heebo Sign", Arial, sans-serif; } #bigmap .n.g { color: #ffd21f; font: 900 17px/1.05 "Heebo Sign", Arial, sans-serif; margin-top: 24px; }
#bigmap .bar { position: absolute; left: 0; right: 0; bottom: calc(env(safe-area-inset-bottom, 0px) + 14px); text-align: center; pointer-events: none; font-size: 18px; font-weight: 700; text-shadow: 0 1px 8px #000; } #bigmap .bar b { color: #ffd21f; }
#bigmap button { position: absolute; top: calc(env(safe-area-inset-top, 0px) + 12px); left: calc(env(safe-area-inset-left, 0px) + 12px); height: 46px; padding: 0 20px; border: 0; border-radius: 12px; background: #ffd21f; color: #15171c; font: 900 18px/1 "Heebo Sign", Arial, sans-serif; cursor: pointer; }
.set-big #bigmap .n { font-size: 17px; } .set-big #bigmap .bar { font-size: 23px; } .set-contrast #bigmap { background: #000; }`;
export function createBigMap({ getPose, getGoal, getRoute, getZone, getFoes, getOthers, getTask = () => '', onOpen = () => {}, onClose = () => {} }) {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'bigmap' })); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'מפת המתחם');
  el.innerHTML = '<div class="sheet"></div><div class="bar"></div><button type="button">חוזרים למשחק</button>'; const sheet = el.querySelector('.sheet'), bar = el.querySelector('.bar'), btn = el.querySelector('button'); let on = false, k = 1, svg = null, base = null;
  const W = CROP.x1 - CROP.x0, H = CROP.z1 - CROP.z0, X = (x) => (CROP.x1 - x) * k, Z = (z) => (CROP.z1 - z) * k;   // (west is +x and north is +z: both run backwards here)
  function layout() {
    k = Math.min((innerWidth - 20) / W, (innerHeight - 84) / H); sheet.style.width = `${W * k}px`; sheet.style.height = `${H * k}px`; base ??= drawStatic(2.4); const d = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas'); c.width = W * k * d; c.height = H * k * d; c.style.width = `${W * k}px`; c.style.height = `${H * k}px`;
    const g = c.getContext('2d'), s = base.scale; g.translate(c.width, c.height); g.rotate(Math.PI); g.drawImage(base, (CROP.x0 - MAP.x0) * s, (CROP.z0 - MAP.z0) * s, W * s, H * s, 0, 0, c.width, c.height);
    sheet.replaceChildren(c); svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', W * k); svg.setAttribute('height', H * k); sheet.append(svg);
    const name = (t, x, z, cls = '') => { const n = document.createElement('div'); n.className = `n ${cls}`; n.textContent = t; n.style.left = `${X(x)}px`; n.style.top = `${Z(z)}px`; sheet.append(n); return n; };
    for (const p of Object.values(PLACES)) if (p.x > CROP.x0 && p.x < CROP.x1 && p.z > CROP.z0 && p.z < CROP.z1) name(p.name, p.x, p.z, 'p'); for (const [id, x, z] of [['casserole', 9, 98.5], ['dunam', -11, 141]]) { const s2 = SHOPS.find((q) => q.id === id); if (s2) name(s2.name, x, z); }
    goalName = name('', 0, 0, 'g');
  }
  let goalName = null;
  function draw() {
    const p = getPose(), g = getGoal(), z = getZone(), r = getRoute(), out = []; if (!p) return;
    if (z) out.push(`<circle cx="${X(z.x)}" cy="${Z(z.z)}" r="${z.r * k}" fill="rgba(226,38,30,.32)" stroke="#ff4a3d" stroke-width="3"/>`);
    if (r && r.length > 1) { const d = points(r.map((q) => [X(q[0]), Z(q[1])])); out.push(`<path d="${d}" fill="none" stroke="#15171c" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#ffd21f" stroke-width="5.500" stroke-linejoin="round" stroke-linecap="round"/>`); }
    for (const o of getOthers()) out.push(`<circle cx="${X(o.x)}" cy="${Z(o.z)}" r="6" fill="#74e08b" stroke="#15171c" stroke-width="2"/>`); for (const o of getFoes()) out.push(`<circle cx="${X(o.x)}" cy="${Z(o.z)}" r="6" fill="#ff3b2e" stroke="#fff" stroke-width="1.500"/>`);
    if (g) out.push(`<circle cx="${X(g.x)}" cy="${Z(g.z)}" r="11" fill="#ffd21f" stroke="#15171c" stroke-width="3"/><circle cx="${X(g.x)}" cy="${Z(g.z)}" r="3.500" fill="#15171c"/>`);
    out.push(`<path d="M0 -13L9.500 10L0 4.500L-9.500 10Z" transform="translate(${X(p.x)} ${Z(p.z)}) rotate(${p.heading * 180 / Math.PI + 180})" fill="#fff" stroke="#15171c" stroke-width="2.200" stroke-linejoin="round"/>`); svg.innerHTML = out.join('');
    goalName.textContent = g ? 'לכאן' : ''; if (g) { goalName.style.left = `${X(g.x)}px`; goalName.style.top = `${Z(g.z)}px`; } const t = getTask(); if (bar.dataset.t !== t) { bar.dataset.t = t; bar.innerHTML = t; }
  }
  const api = {
    el, get open() { return on; },
    show(v = !on) { if (v === on) return; on = v; el.classList.toggle('on', on); document.documentElement.classList.toggle('mapped', on); if (on) { layout(); draw(); onOpen(); btn.focus({ preventScroll: true }); } else { btn.blur(); onClose(); } },
    update() { if (on) draw(); },
  };
  btn.onclick = () => api.show(false); addEventListener('resize', () => { if (on) { layout(); draw(); } }); return api;
}
