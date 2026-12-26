// The way in: who you are, what you look like, the terms, and the button. The same panel is the pause menu and the settings.
// The world is live behind it, with the player's own character facing the camera.
import { CHARS, TOPS, unpack, pack, saveMe } from '../game/look.js';
import { settings } from '../game/settings.js';

export const TERMS = 1;   // raise when the terms change: everyone is asked again
const CSS = `
body > canvas:focus { outline: none; }
#pc-controls { position:fixed; left:20px; top:65px; z-index:4; direction:rtl; color:white; pointer-events:none; font:700 15px/1.25 "Heebo Text", Arial, sans-serif; text-shadow:0 1px 2px #15171c; display:grid; justify-items:end; gap:6px; }
#pc-controls div { background:rgba(15,18,25,.79); border-radius:9px; padding:7px 10px; display:flex; align-items:center; gap:7px; }
#pc-controls kbd { background:#fff; color:#15171c; box-shadow:0 2px #a5a8ae; text-shadow:none; border-radius:4px; font:800 13px/1.2 Arial; padding:3px 6px; direction:ltr; }
#pc-controls strong {color:#ffdf65}
#pc-controls [hidden], .touch #pc-controls, .capture #pc-controls, .in-menu #pc-controls, #pc-controls[hidden] {display:none}
#start { position: fixed; inset: 0; z-index: 20; direction: rtl; color: #fff; font-family: "Heebo Text", Arial, sans-serif; pointer-events: none; opacity: 0; visibility: hidden; transition: opacity .25s, visibility 0s linear .25s; --ink: #15171c; --sign: #ffd21f; --line: rgba(255,255,255,.3); }
#start.on { opacity: 1; visibility: visible; transition: opacity .25s; }
#start .turn { position: absolute; inset: 0; pointer-events: auto; touch-action: none; cursor: grab; }
#start .pane { position: absolute; inset-block: 0; right: 0; width: min(430px, 46vw); box-sizing: border-box; padding: calc(env(safe-area-inset-top, 0px) + 30px) calc(env(safe-area-inset-right, 0px) + 34px) 22px 34px; background: rgba(21,23,28,.96); pointer-events: auto; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; touch-action: pan-y; }
#start h1 { align-self: flex-start; margin: 0 0 14px; padding: .06em .3em .13em; background: var(--sign); color: var(--ink); font: 900 clamp(34px, 3.6vw, 50px)/1.05 "Heebo Sign", Arial, sans-serif; border-radius: .1em; }
#start h2 { margin: 0 0 14px; font: 900 27px/1.2 "Heebo Sign", Arial, sans-serif; }
#start p { margin: 0; font-size: 17px; line-height: 1.5; text-wrap: pretty; }
#start .lead { margin-bottom: 22px; }
#start label.f, #start .cap { display: block; margin-bottom: 7px; font-size: 16px; }
#start input[type=text] { width: 100%; box-sizing: border-box; padding: 11px 14px 12px; border: 2px solid #fff; border-radius: 10px; background: #fff; color: var(--ink); font: 700 20px/1.3 "Heebo Text", Arial, sans-serif; }
#start input[type=text]::placeholder { color: #6b7180; opacity: 1; }
#start .who { display: flex; align-items: center; gap: 12px; margin: 18px 0 4px; }
#start .who > div { flex: 1; }
#start .arrow { width: 46px; height: 46px; border-radius: 10px; border: 2px solid var(--line); background: none; color: #fff; cursor: pointer; display: grid; place-items: center; } #start .arrow svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
#start .tops { display: grid; grid-template-columns: repeat(4, 34px); gap: 10px 16px; justify-content: center; } #start .tops button { width: 34px; height: 30px; padding: 0; border-radius: 8px; border: 2px solid rgba(255,255,255,.4); cursor: pointer; position: relative; } #start .tops button::after { content: ''; position: absolute; inset: -5px -8px; } #start .tops button[aria-checked=true] { outline: 3px solid var(--sign); outline-offset: 2px; border-color: var(--ink); }
#start .ok { display: flex; gap: 11px; align-items: flex-start; margin: 18px 0 16px; font-size: 15px; line-height: 1.45; cursor: pointer; } #start .ok input { flex: none; width: 24px; height: 24px; margin: 0; accent-color: var(--sign); } #start .ok.miss { color: #ffb3a5; } #start .ok.miss input { outline: 3px solid #ff7a63; outline-offset: 2px; }
#start a { color: #ffe27a; text-underline-offset: 3px; }
#start .go { padding: 15px 20px 17px; border: 0; border-radius: 12px; background: var(--sign); color: var(--ink); cursor: pointer; font: 900 27px/1.1 "Heebo Sign", Arial, sans-serif; } #start .go:hover { background: #ffdf57; } #start .go:active { transform: translateY(2px); }
#start .two { margin-top: 10px; padding: 11px 16px 12px; border: 2px solid rgba(255,255,255,.55); border-radius: 12px; background: none; color: #fff; cursor: pointer; font: 700 18px/1.2 "Heebo Text", Arial, sans-serif; } #start .two:hover, #start .arrow:hover { background: rgba(255,255,255,.1); }
#start .msg { min-height: 1.45em; margin-top: 9px; font-size: 15px; line-height: 1.45; color: #a5f0a0; overflow-wrap: anywhere; }
#start .keys { margin: 4px 0 0; display: grid; grid-template-columns: auto 1fr auto 1fr; gap: 9px 9px; font-size: 14px; align-items: baseline; } #start .set .keys { grid-template-columns: auto 1fr; font-size: 15px; } #start .keys dt { justify-self: start; padding: 2px 8px 3px; border: 1.5px solid var(--line); border-radius: 6px; } #start .keys dd { margin: 0; }
html.touch #start .keys, html.touch #start .dk { display: none; }
#start .foot { margin-top: auto; padding-top: 18px; font-size: 14px; line-height: 1.5; color: #d3d6dd; } #start .foot nav { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-bottom: 6px; } #start .foot button { padding: 0; border: 0; background: none; color: #ffe27a; font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
#start .row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 11px 0; border-bottom: 1px solid rgba(255,255,255,.15); font-size: 17px; line-height: 1.35; cursor: pointer; } #start .row small { display: block; font-size: 14px; color: #d3d6dd; }
#start .row input[type=checkbox] { flex: none; appearance: none; width: 52px; height: 30px; margin: 0; border-radius: 15px; background: #565c69; position: relative; cursor: pointer; transition: background .15s; } #start .row input[type=checkbox]::after { content: ''; position: absolute; top: 4px; right: 4px; width: 22px; height: 22px; border-radius: 50%; background: #fff; transition: transform .15s; } #start .row input[type=checkbox]:checked { background: var(--sign); } #start .row input[type=checkbox]:checked::after { transform: translateX(-22px); background: var(--ink); }
#start .row select { flex: none; padding: 7px 10px 8px; border-radius: 8px; border: 2px solid #fff; background: #fff; color: var(--ink); font: 700 16px/1.2 "Heebo Text", Arial, sans-serif; }
#start :focus-visible { outline: 3px solid #8fb8ff; outline-offset: 3px; }
#start [hidden] { display: none !important; }
@media (orientation: portrait) {
  #start .pane { inset: auto 0 0; width: auto; max-height: 74%; padding: 18px 20px calc(env(safe-area-inset-bottom, 0px) + 14px); border-radius: 20px 20px 0 0; } #start h1 { font-size: 34px; margin-bottom: 10px; } #start .lead { display: none; } #start label.f { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  #start .who { margin: 12px 0 0; } #start .ok { margin: 13px 0 12px; } #start .foot { padding-top: 6px; font-size: 13px; } #start.menu .pane { max-height: 84%; }
}
@media (orientation: landscape) and (max-height: 500px) { #start .pane { width: min(470px, 56vw); padding-block: 14px; } #start h1 { font-size: 28px; margin-bottom: 8px; } #start .lead { display: none; } #start .who { margin: 9px 0 0; } #start .ok { margin: 10px 0; } #start .go { padding-block: 10px 12px; font-size: 22px; } }
.set-big #start p, .set-big #start .row, .set-big #start label.f { font-size: 20px; } .set-big #start .ok, .set-big #start .foot, .set-big #start .keys { font-size: 18px; } .set-contrast #start .pane { background: #000; } body.in-menu #minimap, body.in-menu #gh, body.in-menu #radio-card, body.in-menu #ride-prompt, body.in-menu #drive-hud { opacity: 0 !important; }
#here { position: fixed; z-index: 5; left: calc(env(safe-area-inset-left, 0px) + 20px); top: calc(env(safe-area-inset-top, 0px) + 20px); direction: rtl; padding: 6px 13px 7px; border: 0; border-radius: 9px; background: rgba(12,14,20,.55); color: #fff; font: 700 15px/1.25 "Heebo Text", Arial, sans-serif; opacity: 0; visibility: hidden; transition: opacity .3s; cursor: pointer; } #here.on { opacity: 1; visibility: visible; } #here::before { content: ''; display: inline-block; width: 9px; height: 9px; margin-inline-end: 7px; border-radius: 50%; background: #74e08b; } #here.wait::before { background: #ffd21f; } #here.off::before { background: #ff8a75; }
html.touch #here { left: calc(env(safe-area-inset-left, 0px) + 130px); top: calc(env(safe-area-inset-top, 0px) + 14px); font-size: 14px; padding: 5px 10px 6px; } .set-big #here { font-size: 19px; } .set-contrast #here { background: #000; } html.capture #here, html.capture #start { display: none !important; }
`;
const SHORT = [['WASD', 'תנועה או חצים'], ['עכבר', 'להסתכל, לירות'], ['F', 'רכב'], ['M', 'מפה'], ['1 עד 4', 'מה ביד'], ['X', 'לכוון, לשדוד'], ['Esc', 'הפסקה']];
const KEYS = [['WASD', 'ללכת עם המקשים או החצים. ברכב W לגז, S לבלם ולרוורס'], ['רווח', 'לקפוץ. ברכב: בלם יד'], ['עכבר', 'להסתכל, וקליק לירות'], ['G', 'לירות בלי עכבר'], ['Shift', 'לרוץ'], ['F', 'להיכנס לרכב ולצאת'], ['1 עד 4', 'לבחור מה ביד'], ['X', 'לכוון. מול קופה: שוד'], ['R', 'לטעון מחדש'], ['T', 'לענות לטלפון, ולדלג על משפט'], ['M', 'המפה הגדולה'], ['N', 'להסתיר את המפה הקטנה'], ['C', 'להחליף מצלמה'], ['H', 'צופר'], ['U', 'להשתיק את המשחק'], ['Esc', 'הפסקה והגדרות']];
const ROWS = [['calm', 'מסך רגוע', 'בלי רעידות, הבזקים והילוך איטי'], ['big', 'טקסט גדול'], ['contrast', 'ניגודיות גבוהה'], ['captions', 'כיתוב לצלילים', 'למי שמשחק בלי קול'], ['autorun', 'הליכה בלי להחזיק', 'נגיעה אחת קדימה, והדמות ממשיכה']];
const arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export function createStart({ me, avatar, onLook, onEnter, onResume, audio, room = '' }) {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'start' }));
  const quality = new URLSearchParams(location.search).get('quality') ?? localStorageGet('balagan.quality') ?? 'auto';
  el.innerHTML = `<div class="turn" aria-hidden="true"></div>
  <main class="pane" role="dialog" aria-modal="true" aria-labelledby="st-h">
    <section class="home">
      <h1 id="st-h">בלגן בגלילות</h1>
      <p class="lead">מתחם קניות, רכבים, ופקחים בלי רחמים. כל מי שנכנס נמצא באותו עולם.</p>
      <label class="f" for="st-name">השם שלך במשחק</label>
      <input id="st-name" type="text" maxlength="14" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="איך לקרוא לך?" />
      <div class="who"><button class="arrow prev" type="button" aria-label="הדמות הקודמת">${arrow('M9 5l7 7-7 7')}</button><div class="tops" role="radiogroup" aria-label="צבע החולצה">${TOPS.map((c, i) => `<button type="button" role="radio" aria-checked="false" aria-label="${['תכלת', 'לבן', 'כחול כהה', 'אלמוג', 'צהוב', 'טורקיז', 'שחור', 'ירוק'][i]}" style="background:#${c.toString(16).padStart(6, '0')}"></button>`).join('')}</div><button class="arrow next" type="button" aria-label="הדמות הבאה">${arrow('M15 5l-7 7 7 7')}</button></div>
      <label class="ok"><input type="checkbox" id="st-ok" /><span>קראתי והסכמתי ל<a href="legal.html#terms" target="_blank" rel="noopener">תנאי השימוש</a> ול<a href="legal.html#privacy" target="_blank" rel="noopener">מדיניות הפרטיות</a>. גילי 16 ומעלה, או שיש לי אישור מהורה.</span></label>
      <div style="display:flex;flex-direction:column"><button class="go" type="button">נכנסים</button><button class="two friends" type="button">לשחק עם חברים</button></div>
      <div class="msg" role="status" aria-live="polite"></div>
      <dl class="keys">${SHORT.map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join('')}</dl>
    </section>
    <section class="set" hidden>
      <h2>הגדרות</h2>
      ${ROWS.map(([k, t, s]) => `<label class="row"><span>${t}${s ? `<small>${s}</small>` : ''}</span><input type="checkbox" data-k="${k}" /></label>`).join('')}
      <label class="row"><span>עזרה בכיוון</span><select data-k="assist"><option value="auto">רגילה</option><option value="max">מקסימלית</option><option value="off">כבויה</option></select></label>
      <label class="row"><span>קול</span><input type="checkbox" data-sound checked /></label>
      <label class="row"><span>איכות תמונה<small>השינוי טוען את המשחק מחדש</small></span><select data-q><option value="auto">אוטומטית</option><option value="low">קלה</option><option value="medium">בינונית</option><option value="high">גבוהה</option></select></label>
      <h2 class="dk" style="margin:22px 0 10px;font-size:21px">מקשים</h2><dl class="keys">${KEYS.map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join('')}</dl>
      <p class="dk" style="margin-top:14px;font-size:15px">אפשר גם בלי עכבר: J ו־L מסובבים את המבט, I ו־K למעלה ולמטה, G יורה, X מכוון.</p>
      <div style="display:flex;flex-direction:column;margin-top:14px"><button class="go back" type="button">סיימתי</button></div>
    </section>
    <footer class="foot"><nav><a href="a/shop/" class="studio-link">עיצוב חנות</a><button type="button" class="opts">הגדרות</button><a href="legal.html#access" target="_blank" rel="noopener">נגישות</a><a href="legal.html#terms" target="_blank" rel="noopener">תנאים ופרטיות</a><a href="legal.html#credits" target="_blank" rel="noopener">קרדיטים</a></nav>משחק עצמאי. אין קשר לשום מתחם קניות, חנות או מותג.</footer>
  </main>`;
  const $ = (s) => el.querySelector(s), home = $('.home'), set = $('.set'), name = $('#st-name'), ok = $('#st-ok'), okRow = $('.ok'), go = $('.home .go'), msg = $('.msg'), tops = [...el.querySelectorAll('.tops button')];
  const here = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'here', type: 'button' }));
  const hints = document.body.appendChild(document.createElement('aside'));
  hints.id = 'pc-controls';
  hints.innerHTML = '<div><kbd>W A S D</kbd> או <kbd>← ↑ ↓ →</kbd><strong>לתנועה</strong></div><div><kbd>Shift</kbd> לריצה <kbd>F</kbd> לרכב <kbd>T</kbd> למענה</div><div><kbd>U</kbd><span></span></div>';
  const [walk, actions, soundHint] = hints.children;
  const speaker = soundHint.querySelector('span');
  let movingUntil = 0, soundUntil = 0, lastAudio = '';
  let mode = 'off', spin = 0, drag = null, u = unpack(me.look), sent = null, key = room, last = 0, status = 'off', count = 1, inside = false;
  name.value = me.name; if (me.ok === TERMS) okRow.hidden = true;
  const say = (t, bad = false) => { msg.textContent = t; msg.style.color = bad ? '#ffb3a5' : ''; };
  if (room) say('הוזמנת לעולם של חברים.');
  const paint = () => tops.forEach((b, i) => { const on = i === u.top; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  const look = () => { me.look = pack(u.who, u.top, u.bottom); paint(); onLook(me.look); };
  paint();
  const step = (d) => { u.who = (u.who + d + CHARS.length) % CHARS.length; spin = 0; look(); };
  $('.prev').onclick = () => step(-1); $('.next').onclick = () => step(1);
  tops.forEach((b, i) => { b.onclick = () => { u.top = i; look(); }; b.onkeydown = (e) => { const d = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); u.top = (i + d + 8) % 8; look(); tops[u.top].focus(); }; });
  ok.onchange = () => { okRow.classList.remove('miss'); say(''); };
  name.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') go.click(); }; for (const t of ['keyup', 'keypress']) name.addEventListener(t, (e) => e.stopPropagation());
  go.onclick = () => {
    if (!okRow.hidden && !ok.checked) { okRow.classList.add('miss'); say('צריך לסמן שהתנאים מקובלים עליך.', true); ok.focus(); return; }
    me.name = name.value.trim().slice(0, 14); me.ok = TERMS; saveMe({ name: me.name, look: me.look, ok: TERMS }); okRow.hidden = true;
    const join = { name: me.name, look: me.look, room: key }, now = JSON.stringify(join), first = !inside; inside = true; api.close(); if (now !== sent) { sent = now; onEnter(join, first); } else onResume();
  };
  $('.friends').onclick = async () => {
    if (!/^p-/.test(key)) { key = `p-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => (b % 36).toString(36)).join('')}`; const q = new URL(location.href); q.searchParams.set('w', key); history.replaceState(null, '', q); }
    const link = `${location.origin}${location.pathname}?w=${key}`;
    if (navigator.share && document.documentElement.classList.contains('touch')) { try { await navigator.share({ title: 'בלגן בגלילות', text: 'נפגשים במתחם?', url: link }); say('מי שנכנס מהקישור יהיה איתך באותו עולם.'); return; } catch (e) { if (e.name === 'AbortError') { say('העולם מוכן. אפשר לשלוח את הקישור גם אחר כך.'); return; } } }
    try { await navigator.clipboard.writeText(link); say('הקישור הועתק. מי שנכנס ממנו יהיה איתך באותו עולם.'); } catch { say(link); }
  };
  // --- settings
  for (const i of el.querySelectorAll('[data-k]')) { const k = i.dataset.k, box = i.type === 'checkbox'; if (box) i.checked = !!settings.get(k); else i.value = settings.get(k); i.onchange = () => settings.set(k, box ? i.checked : i.value); }
  const sound = $('[data-sound]'); sound.onchange = () => audio.setMuted(!sound.checked);
  const q = $('[data-q]'); q.value = quality; q.onchange = () => { try { localStorage.setItem('balagan.quality', q.value); } catch { /* private mode */ } const n = new URL(location.href); n.searchParams.delete('quality'); location.replace(n); };
  const view = (s) => { home.hidden = s; set.hidden = !s; el.classList.toggle('menu', s); $('.opts').hidden = s; sound.checked = !audio.muted; $('.pane').scrollTop = 0; (s ? set.querySelector('input') : go).focus({ preventScroll: true }); };
  $('.opts').onclick = () => view(true); $('.back').onclick = () => view(false);
  // --- turning the character by hand
  const turn = $('.turn'); turn.onpointerdown = (e) => { drag = { x: e.clientX, s: spin }; turn.setPointerCapture(e.pointerId); }; turn.onpointermove = (e) => { if (drag) spin = drag.s - (e.clientX - drag.x) * 0.011; }; turn.onpointerup = turn.onpointercancel = () => { drag = null; };
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (!set.hidden) view(false); else if (inside) go.click(); return; }
    if (e.key !== 'Tab') return; const f = [...$('.pane').querySelectorAll('button, input, select, a')].filter((n) => n.offsetParent && n.tabIndex >= 0), a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  const pill = () => {
    const t = { joining: 'מתחברים…', lost: 'הקו נפל, מתחברים שוב', full: 'העולם מלא, מחפשים מקום', closed: 'השרת סגור, משחקים לבד', away: 'הפסקה' }[status] ?? (count > 1 ? `${count} שחקנים כאן` : 'רק אני כאן');
    here.textContent = t; here.className = status === 'on' ? 'on' : status === 'off' ? '' : status === 'closed' || status === 'lost' ? 'on off' : 'on wait'; if (mode !== 'off') here.classList.remove('on');
  };
  here.setAttribute('aria-label', 'שחקנים והזמנת חברים'); here.onclick = () => api.onMenu?.();
  const api = {
    el, onMenu: null, get mode() { return mode; }, get open() { return mode !== 'off'; }, get inside() { return inside; },
    show(kind = 'start') { mode = kind; document.body.classList.add('in-menu'); $('#st-h').textContent = kind === 'pause' ? 'הפסקה' : 'בלגן בגלילות'; $('.lead').hidden = kind === 'pause'; go.textContent = kind === 'pause' ? 'חוזרים למשחק' : 'נכנסים'; if (!room) say(''); el.classList.add('on'); view(false); pill(); last = 0; },
    close() { mode = 'off'; document.body.classList.remove('in-menu'); el.classList.remove('on'); document.activeElement?.blur?.(); pill(); },
    refreshControls(walker, riding, mapOpen) {
      const now = performance.now();
      if (mode !== 'off' || mapOpen || !walker.active) { if (!hints.hidden) hints.hidden = true; return; }
      if (!movingUntil && (riding || Math.hypot(walker.vel.x, walker.vel.y) > 1)) movingUntil = now + 6000;
      const done = !!movingUntil && now > movingUntil;
      if (walk.hidden !== done) actions.hidden = walk.hidden = done;
      const state = audio.muted ? 'מושתק · להפעלה' : audio.running ? 'קול פעיל · להשתקה' : 'להפעלת הקול';
      if (state !== lastAudio) { lastAudio = state; speaker.textContent = state; soundUntil = now + 4500; }
      const hide = done && !audio.muted && audio.running && now > soundUntil;
      if (hints.hidden !== hide) hints.hidden = hide;
    },
    setCount(n) { count = n; pill(); }, setStatus(s) { status = s; pill(); }, get status() { return status; },
    // the camera in front of the character, in the part of the screen the panel leaves free
    camera(cam, dt, root, fov = cam.fov) {
      if (mode === 'off') return false; const W = innerWidth, H = innerHeight, tall = H > W, r = $('.pane').getBoundingClientRect(), P = root.position; last += dt;
      const a = root.rotation.y + spin + (settings.get('calm') ? 0.35 : 0.35 + Math.sin(last * 0.35) * 0.12), y = P.y + (tall ? 1.24 : 1.12);
      // (tall: as far back as shows the head and most of the body above the sheet)
      const free = Math.max(0.2, (r.top - 8) / H), d = tall ? Math.min(6, 1.62 / (2 * Math.tan(fov * Math.PI / 360) * free)) : 3.35;
      cam.position.set(P.x + Math.sin(a) * d, y + 0.12, P.z + Math.cos(a) * d); cam.lookAt(P.x, y - (tall ? 0.18 : 0.1), P.z);
      cam.setViewOffset(W, H, tall ? 0 : Math.round((W - r.left) / 2), tall ? Math.round((H - r.top) / 2) : 0, W, H); return true;
    },
  };
  return api;
}
function localStorageGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
