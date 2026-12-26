// Touch controls, portrait first. Left half: a floating joystick. Anywhere else: drag to look. The right thumb has the big
// fire button (dragging from it also looks), aim, jump and what is in the hand. In a car the left thumb only steers, and the
// right one has pedals: gas, brake (which goes on into reverse) and the handbrake; the thumb can slide from one to the other.
// The button to get in or out shows only when it can do something.
import { ICONS, WEAPONS, LIST } from '../game/weapons.js';
import { settings } from '../game/settings.js';
const R = 52;            // px, joystick throw
const B = 'env(safe-area-inset-bottom, 0px)', RT = 'env(safe-area-inset-right, 0px)', L = 'env(safe-area-inset-left, 0px)', T = 'env(safe-area-inset-top, 0px)';
const CSS = `
html.touch, html.touch body { touch-action: none; overscroll-behavior: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
#touch { position: fixed; inset: 0; z-index: 5; pointer-events: none; opacity: 0; visibility: hidden; transition: opacity .3s; -webkit-tap-highlight-color: transparent; direction: rtl; font-family: "Heebo Text", Arial, sans-serif; }
#touch.on { opacity: 1; visibility: visible; }
#touch .ring { position: absolute; left: 0; top: 0; border-radius: 50%; box-sizing: border-box; }
#touch .stick { width: ${R * 2 + 24}px; height: ${R * 2 + 24}px; margin: ${-(R + 12)}px 0 0 ${-(R + 12)}px; border: 2px solid rgba(255,255,255,.55); background: rgba(12,14,20,.22); opacity: 0; transition: opacity .2s; }
#touch .knob { width: 52px; height: 52px; margin: -26px 0 0 -26px; background: rgba(255,255,255,.88); opacity: 0; transition: opacity .2s; }
#touch .show.ring { opacity: 1; transition-duration: .06s; }
#touch .hint { left: calc(${L} + 74px); top: auto; bottom: calc(${B} + 108px); width: 104px; height: 104px; margin: 0 0 -52px -52px; border: 2px dashed rgba(255,255,255,.6); display: grid; place-items: center; font-size: 15px; text-shadow: 0 1px 6px #000; color: #fff; transition: opacity .8s; } #touch .hint.gone { opacity: 0; }
#touch button { position: absolute; pointer-events: auto; padding: 0; margin: 0; border: 0; border-radius: 50%; background: rgba(12,14,20,.52); color: #fff; display: grid; place-items: center; touch-action: none; -webkit-tap-highlight-color: transparent; transition: transform .1s, opacity .2s; font: 700 16px/1 "Heebo Text", Arial, sans-serif; }
#touch button.down { transform: scale(.92); } #touch button[hidden] { display: none; }
#touch svg { display: block; width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
#touch .fire { width: 84px; height: 84px; right: calc(${RT} + 20px); bottom: calc(${B} + 92px); background: #ffd21f; color: #15171c; } #touch .fire svg { width: 42px; height: 42px; }
#touch .aim { width: 56px; height: 56px; right: calc(${RT} + 112px); bottom: calc(${B} + 142px); } #touch .aim.down, #touch .aim.held { background: #fff; color: #15171c; }
#touch .jump { width: 56px; height: 56px; right: calc(${RT} + 114px); bottom: calc(${B} + 74px); }
#touch .gun { width: 56px; height: 56px; right: calc(${RT} + 34px); bottom: calc(${B} + 188px); }
#touch .ride { min-width: 96px; height: 50px; padding: 0 20px; border-radius: 12px; right: calc(${RT} + 20px); bottom: calc(${B} + 26px); background: #fff; color: #15171c; font: 900 18px/1 "Heebo Sign", Arial, sans-serif; }
#touch .menu, #touch .cam { width: 42px; height: 42px; top: calc(${T} + 48px); border-radius: 10px; } #touch .menu { left: calc(${L} + 130px); } #touch .cam { left: calc(${L} + 178px); }
.set-big #touch .ride { font-size: 22px; height: 58px; } .set-contrast #touch button { background: #000; box-shadow: 0 0 0 2px #fff; } .set-contrast #touch .fire { background: #ffd21f; }
#touch .ped { position: absolute; pointer-events: auto; box-sizing: border-box; display: none; place-items: center; align-content: center; gap: 5px; touch-action: none; border-radius: 16px; color: #fff; font: 900 17px/1 "Heebo Sign", Arial, sans-serif; background: rgba(12,14,20,.5); border: 2px solid rgba(255,255,255,.5); transition: background .08s, transform .08s; } #touch.car .ped { display: grid; } #touch.two .ped.hb { display: none; }
#touch .ped::before { content: ''; width: 58%; height: 26px; border-radius: 5px; background: repeating-linear-gradient(0deg, rgba(255,255,255,.75) 0 3px, transparent 3px 8px); }
#touch .ped.gas { width: 82px; height: 128px; right: calc(${RT} + 14px); bottom: calc(${B} + 22px); } #touch .ped.gas::before { height: 60px; } #touch .ped.brk { width: 78px; height: 92px; right: calc(${RT} + 104px); bottom: calc(${B} + 22px); }
#touch .ped.hb { width: 60px; height: 60px; border-radius: 50%; right: calc(${RT} + 113px); bottom: calc(${B} + 124px); font-size: 13px; line-height: 1.05; text-align: center; } #touch .ped.hb::before { display: none; }
#touch .ped.down { transform: scale(.95); } #touch .ped.gas.down { background: #2f9e4f; } #touch .ped.brk.down, #touch .ped.hb.down { background: #c8352b; }
.set-contrast #touch .ped { background: #000; border-color: #fff; } .set-big #touch .ped { font-size: 21px; } .set-big #touch .ped.hb { font-size: 15px; }
#touch.car .hint { width: 148px; height: 58px; border-radius: 29px; margin: 0 0 -29px -62px; font-size: 0; } #touch.car .hint::before { content: '\\25c2\\2002הגה\\2002\\25b8'; direction: ltr; unicode-bidi: isolate; font-size: 17px; line-height: 54px; }
#touch.car .stick { width: ${R * 2 + 56}px; height: 62px; margin: -31px 0 0 ${-(R + 28)}px; border-radius: 31px; background: linear-gradient(90deg, rgba(255,255,255,.3), rgba(12,14,20,.3) 30% 70%, rgba(255,255,255,.3)); }
#touch.car .fire { width: 62px; height: 62px; right: calc(${RT} + 24px); bottom: calc(${B} + 162px); } #touch.car .fire svg { width: 32px; height: 32px; } #touch.car .fire.none { display: none; }
#touch.car .aim { width: 50px; height: 50px; right: calc(${RT} + 96px); bottom: calc(${B} + 196px); } #touch.car .gun { width: 50px; height: 50px; right: calc(${RT} + 30px); bottom: calc(${B} + 236px); }
#touch.car .ride { right: calc(${RT} + 92px); bottom: calc(${B} + 256px); min-width: 78px; height: 42px; padding: 0 14px; font-size: 16px; }
@media (orientation: landscape) { #touch.car .ped.gas { height: 112px; } #touch.car .fire { bottom: calc(${B} + 142px); } #touch.car .aim { right: calc(${RT} + 194px); bottom: calc(${B} + 26px); } #touch.car .gun { right: calc(${RT} + 194px); bottom: calc(${B} + 86px); } #touch.car .ride { right: calc(${RT} + 104px); bottom: calc(${B} + 196px); } }
@media (orientation: landscape) { #touch .fire { bottom: calc(${B} + 34px); } #touch .aim { bottom: calc(${B} + 88px); } #touch .jump { bottom: calc(${B} + 20px); } #touch .gun { bottom: calc(${B} + 132px); right: calc(${RT} + 30px); } #touch .ride { right: calc(${RT} + 190px); bottom: calc(${B} + 22px); } #touch .hint { bottom: calc(${B} + 84px); } }
`;
const I = {
  aim: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/>', jump: '<path d="M5 14l7-7 7 7M5 20l7-7 7 7"/>', horn: '<path d="M3 10h3l8-5v14l-8-5H3z"/><path d="M17.5 9.5q2 2.5 0 5M20 7q3.6 5 0 10"/>',
  radio: '<rect x="3" y="8.5" width="18" height="11" rx="2"/><path d="M7 8.500L16 4"/><circle cx="8.500" cy="14" r="2.500"/><path d="M14 12.500h4M14 15.500h4"/>', cam: '<path d="M4 8h3.500l1.500-2.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.400"/>', menu: '<path d="M5 7h14M5 12h14M5 17h14"/>', fist: '<path d="M6.500 11V8.200a1.600 1.600 0 013.200 0V7.300a1.600 1.600 0 013.200 0v.400a1.600 1.600 0 013.200 0v.800a1.500 1.500 0 013 0V14c0 3.500-2.300 6-6 6h-1.500C8 20 5 17.500 5 14.500V13a2 2 0 012-2h4.500a1.700 1.700 0 010 3.400H9"/>', hand: '<path d="M7 12V7a1.500 1.500 0 013 0V5a1.500 1.500 0 013 0v2a1.500 1.500 0 013 0v2.500a1.500 1.500 0 013 0V15q0 5-6 5-4 0-6-4l-2-3.500q1-1.500 2 0z"/>',
};
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

export function createTouchControls(walker, { audio, game = () => null, onRide, onCamera, onRadio, onMenu } = {}) {
  document.documentElement.classList.add('touch');
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const root = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'touch' }));
  root.innerHTML = `<div class="ring hint">ללכת</div><div class="ring stick"></div><div class="ring knob"></div>
  <button class="fire" type="button"></button><button class="aim" type="button"></button><button class="jump" type="button"></button><button class="gun" type="button"></button>
  <div class="ped gas" role="button" aria-label="גז">גז</div><div class="ped brk" role="button" aria-label="בלם, ואחר כך רוורס">בלם</div><div class="ped hb" role="button" aria-label="בלם יד">בלם<br>יד</div>
  <button class="ride" type="button" hidden></button><button class="menu" type="button" aria-label="הפסקה והגדרות">${svg(I.menu)}</button><button class="cam" type="button" aria-label="להחליף מצלמה">${svg(I.cam)}</button>`;
  const $ = (s) => root.querySelector(s), stickEl = $('.stick'), knobEl = $('.knob'), hintEl = $('.hint'), fire = $('.fire'), aim = $('.aim'), jump = $('.jump'), gun = $('.gun'), rideBtn = $('.ride');
  const stick = { x: 0, y: 0 }; walker.stick = stick;
  const pedals = walker.pedals = { gas: 0, brake: 0, hand: 0 }, PED = [['gas', $('.ped.gas')], ['brake', $('.ped.brk')], ['hand', $('.ped.hb')]], feet = new Map();   // feet: touch id -> pedal
  let move = null, look = null, enabled = false, car = null, holding = false, face = '';
  const W = () => game()?.weapons;

  const place = (el, x, y) => { el.style.transform = `translate3d(${x}px, ${y}px, 0)`; };
  function releaseMove(all = false) {
    // (walking without holding: a full push keeps going until the next touch)
    const keep = !all && settings.get('autorun') && !car && Math.hypot(stick.x, stick.y) > 0.7; move = null; if (!keep) stick.x = stick.y = 0;
    stickEl.classList.remove('show'); knobEl.classList.remove('show');
  }
  function releaseAll() { releaseMove(true); look = null; W()?.trigger(false); W()?.holdAim(false); holding = false; aim.classList.remove('held'); feet.clear(); press1(); walker.keys.delete('KeyH'); for (const b of root.querySelectorAll('.down')) b.classList.remove('down'); }
  // the pedals: whichever one the thumb is on, or nearest to after sliding off
  function press1() { for (const [k, el] of PED) { const on = [...feet.values()].includes(k); pedals[k] = on ? 1 : 0; el.classList.toggle('down', on); } }
  const pedalAt = (x, y) => { let best = null, bd = 46; for (const [k, el] of PED) { const r = el.getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < bd) { bd = d; best = k; } } return best; };
  for (const [k, el] of PED) {
    el.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); for (const t of e.changedTouches) feet.set(t.identifier, k); press1(); }, { passive: false });
    el.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); for (const t of e.changedTouches) if (feet.has(t.identifier)) feet.set(t.identifier, pedalAt(t.clientX, t.clientY)); press1(); }, { passive: false });
    for (const n of ['touchend', 'touchcancel']) el.addEventListener(n, (e) => { for (const t of e.changedTouches) feet.delete(t.identifier); press1(); });
    el.addEventListener('mousedown', () => { feet.set('m', k); press1(); });   // (a mouse on a touch laptop)
  }
  addEventListener('mouseup', () => { if (feet.delete('m')) press1(); });
  function onStart(e) {
    if (!enabled || e.target.closest?.('#touch button, #touch .ped, #start, #loader, #here, .phone, #minimap, #bigmap')) return; e.preventDefault();
    for (const t of e.changedTouches) {
      if (!move && t.clientX < innerWidth * 0.48 && t.clientY > innerHeight * 0.3) {
        move = { id: t.identifier, x0: t.clientX, y0: t.clientY }; stick.x = stick.y = 0; place(stickEl, t.clientX, t.clientY); place(knobEl, t.clientX, t.clientY); stickEl.classList.add('show'); knobEl.classList.add('show'); hintEl.classList.add('gone');
      } else if (!look) look = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  }
  function onMove(e) {
    if (!enabled) return; if (move || look) e.preventDefault(); const k = 4.3 / Math.max(innerWidth, innerHeight, 1);
    for (const t of e.changedTouches) {
      if (move && t.identifier === move.id) {
        let dx = t.clientX - move.x0, dy = car ? 0 : t.clientY - move.y0; const d = Math.hypot(dx, dy);
        // past the rim the base follows the thumb, so turning back answers at once
        if (d > R * 1.35) { const s = (d - R * 1.35) / d; move.x0 += dx * s; move.y0 += dy * s; place(stickEl, move.x0, move.y0); dx = t.clientX - move.x0; dy = car ? 0 : t.clientY - move.y0; }
        const m = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx); stick.x = Math.cos(a) * m; stick.y = -Math.sin(a) * m; place(knobEl, move.x0 + Math.cos(a) * m * R, move.y0 + Math.sin(a) * m * R);
      } else if (look && t.identifier === look.id) {
        const dx = t.clientX - look.x, dy = t.clientY - look.y, fast = 1 + Math.min(0.9, Math.hypot(dx, dy) / 40), slow = W()?.aiming ? 0.55 : 1; walker.look(dx * k * fast * slow, dy * k * 0.8 * slow); look.x = t.clientX; look.y = t.clientY;
      }
    }
  }
  function onEnd(e) { for (const t of e.changedTouches) { if (move && t.identifier === move.id) releaseMove(); if (look && t.identifier === look.id) look = null; } }
  const opt = { passive: false };
  document.addEventListener('touchstart', onStart, opt); document.addEventListener('touchmove', onMove, opt); document.addEventListener('touchend', onEnd, opt); document.addEventListener('touchcancel', onEnd, opt);
  // iOS Safari: no pinch or double-tap zoom on the scene (the panels keep theirs)
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, (e) => { if (!e.target.closest?.('#start')) e.preventDefault(); }, opt);
  for (const ev of ['resize', 'orientationchange', 'blur']) addEventListener(ev, releaseAll);

  const press = (btn, fn, up = null, looks = false) => {
    btn.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); btn.classList.add('down'); const t = e.changedTouches[0]; if (looks && !look) look = { id: t.identifier, x: t.clientX, y: t.clientY }; fn(); }, opt);
    const end = (e) => { if (e.cancelable) e.preventDefault(); btn.classList.remove('down'); up?.(); }; btn.addEventListener('touchend', end, opt); btn.addEventListener('touchcancel', end, opt);
    btn.addEventListener('click', (e) => { e.preventDefault(); fn(); if (up) setTimeout(up, 180); });   // (a mouse, or a screen reader)
  };
  press(fire, () => { W()?.trigger(true); }, () => { W()?.trigger(false); }, true);
  // aim: a tap keeps it up, another tap lets it down
  press(aim, () => { if (car) { walker.keys.add('KeyH'); return; } const w = W(); if (!w) return; if (w.index < 0) game().pick(0); holding = !holding; w.holdAim(holding); aim.classList.toggle('held', holding); aim.setAttribute('aria-pressed', holding); }, () => walker.keys.delete('KeyH'));
  press(jump, () => walker.jump()); press(gun, () => { if (car) onRadio?.(); else game()?.cycle(1); }); press(rideBtn, () => onRide?.()); press($('.cam'), () => onCamera?.()); press($('.menu'), () => onMenu?.());
  const set = (b, icon, label) => { b.innerHTML = svg(icon); b.setAttribute('aria-label', label); };
  function draw() {
    const w = W(), id = (car ? 'car ' : '') + (w?.current?.id ?? 'none') + WEAPONS.on; if (id === face) return; face = id; fire.classList.toggle('none', !WEAPONS.on || (!!car && car !== 'car'));
    if (car) { set(aim, I.horn, 'צופר'); set(gun, I.radio, 'רדיו'); set(fire, ICONS[LIST[0].id], 'לירות מהחלון'); } else { set(fire, ICONS[w?.current?.id] ?? I.fist, w?.current ? `להשתמש: ${w.current.name}` : 'מכה'); set(aim, I.aim, 'לכוון'); set(gun, ICONS[w?.list[(w.index + 1)]?.id] ?? I.hand, 'להחליף מה שביד'); }
    if (!w?.current || car) { holding = false; aim.classList.remove('held'); }
  }
  set(jump, I.jump, 'לקפוץ'); draw();

  return {
    stick, root, get enabled() { return enabled; }, syncMute() {},
    setEnabled(on) { enabled = !!on; root.classList.toggle('on', enabled); if (!enabled) releaseAll(); },
    frame() { if (enabled) { draw(); if (move && holding === false && W()?.index < 0) aim.classList.remove('held'); } },
    // mode: 'ride' (a bike or ATV in reach), 'enter' (a car's door in reach), 'off' (riding), null; kind: the vehicle
    setRide(mode, kind) {
      const was = car; car = mode === 'off' ? kind : null; if (was !== car) { releaseAll(); face = ''; if (car) hintEl.classList.remove('gone'); } rideBtn.hidden = !mode; rideBtn.textContent = mode === 'off' ? 'יוצאים' : kind === 'car' ? 'נכנסים לרכב' : 'עולים'; jump.hidden = !!car; root.classList.toggle('car', !!car); root.classList.toggle('two', car === 'bike');
    },
  };
}
