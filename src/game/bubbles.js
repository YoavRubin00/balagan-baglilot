// What people say: a few speech bubbles that follow heads. Decoration only (aria-hidden); nothing in the game depends on reading them.
import * as THREE from 'three';
const CSS = `
#bubbles { position: fixed; inset: 0; z-index: 3; pointer-events: none; overflow: hidden; direction: rtl; }
#bubbles div { position: absolute; left: 0; top: 0; max-width: 230px; padding: 7px 13px 8px; border-radius: 15px; background: #fffdf6; color: #1b1a19; font: 700 16px/1.2 "Heebo Text", Arial, sans-serif; white-space: nowrap; box-shadow: 0 3px 14px rgba(20, 12, 6, 0.28); opacity: 0; will-change: transform; transition: opacity 0.16s; }
#bubbles div.on { opacity: 1; } #bubbles div::after { content: ''; position: absolute; left: 50%; bottom: -7px; margin-left: -8px; border: 8px solid transparent; border-bottom: 0; border-top-color: #fffdf6; }
#bubbles.big div { font-size: 21px; } @media (max-width: 520px) { #bubbles div { font-size: 14.5px; } #bubbles.big div { font-size: 19px; } }`;
export function createBubbles({ camera, headOf, max = 5, near = 24 }) {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const root = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'bubbles', ariaHidden: 'true' })), v = new THREE.Vector3();
  const L = Array.from({ length: max }, () => ({ el: root.appendChild(document.createElement('div')), A: null, t: 0 }));
  return {
    root,
    say(A, text, secs = 0) {
      if (!text || camera.position.distanceTo(headOf(A, v)) > near) return; const b = L.find((q) => q.A === A) ?? L.find((q) => q.t <= 0) ?? L.reduce((a, q) => (q.t < a.t ? q : a));
      b.A = A; b.t = secs || 1.5 + text.length * 0.055; b.el.textContent = text; b.w = b.el.offsetWidth; b.h = b.el.offsetHeight;
    },
    update(dt) {
      for (const b of L) {
        if (b.t <= 0) continue; b.t -= dt; headOf(b.A, v); const d = camera.position.distanceTo(v); v.project(camera); const on = b.t > 0.12 && v.z < 1 && d < near + 4 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.2;
        b.el.classList.toggle('on', on); if (!on) continue; const k = Math.max(0.62, Math.min(1.05, 7 / d)), W = innerWidth, H = innerHeight, x = Math.max(b.w / 2 + 6, Math.min(W - b.w / 2 - 6, (v.x + 1) / 2 * W)), y = Math.max(b.h + 6, (1 - v.y) / 2 * H - 12);
        b.el.style.transform = `translate(${(x - b.w / 2).toFixed(1)}px, ${(y - b.h).toFixed(1)}px) scale(${k.toFixed(3)})`; b.el.style.transformOrigin = '50% 100%';
      }
    },
  };
}
