// Missions: Jacky calls, then one clear thing to do at a time. Where to go is `target`; the light, the arrows on the ground, the
// maps and the mark on the screen (guide.js) all follow it. Data first, so the next mission is a new object in the list. A line that
// has a recording under its id (data/voice.js) is spoken; without one its words here are shown. Progress is kept on this device only.
import { VOICE } from '../data/voice.js';
const KEY = 'balagan.progress', pick = (a) => a[Math.floor(Math.random() * a.length)], nis = (n) => `₪${Math.round(n).toLocaleString('en-US')}`;
export const JACKY = { x: -108.4, z: 24 };       // the big car park, by the first row
const WHO = { name: 'ג׳קי מהחניון', face: 'img/jacky.webp' };
export const MISSIONS = [{
  id: 'm1', name: 'בלי החזר, רק זיכוי', who: WHO,
  // id of the recording: the words when there is none
  call: { 'm1-call-1': 'הלו? נשמה! זה ג׳קי מהחניון.', 'm1-call-2': 'קניתי חולצה. רציתי להחזיר. אמרו לי: בלי החזר, רק זיכוי.', 'm1-call-3': 'זיכוי! לי!', 'm1-call-4': 'אז ככה. לוקחים רכב, נכנסים לרחוב הראשי, מרוקנים קופה אחת, והכסף אליי.', 'm1-call-5': 'הכול מסומן על המפה. ובלי דו״ח!' },
  steps: [
    { kind: 'car', text: 'להיכנס ל<b>רכב</b> עם החץ הצהוב' },
    { kind: 'go', x: -3.4, z: 98, r: 6.5, text: 'לנסוע לפי החצים עד <b>החנות המסומנת</b>', say: 'm1-car' },
    { kind: 'rob', till: 'casserole', text: 'להיכנס ברגל ולרוקן את <b>הקופה</b>', say: 'm1-shop' },
    { kind: 'lose', text: 'לצאת מ<b>העיגול האדום</b> ושלא יראו אותך', risky: true, say: 'm1-run' },
    { kind: 'go', x: -105.4, z: JACKY.z, r: 6, text: 'להביא את הכסף ל<b>ג׳קי</b> בחניון', risky: true, say: 'm1-lost' },
  ],
  pay: 1500, done: ['ג׳קי לקח את הכסף. בזיכוי.', 'ג׳קי מוסר תודה, וקיזז לך את החניה.'], bye: { 'm1-bye-1': 'אלופים! עכשיו יש לי חולצה, וגם כסף.', 'm1-bye-2': 'לא ללכת רחוק. יש לי עוד קבלות.' }, failed: { 'm1-fail': 'אמרתי בלי דו״ח! נו, עוד פעם, מההתחלה.' },
}];
const lines = (o) => Object.entries(o).map(([id, t]) => (VOICE[id] ? id : t));
export function createMissions({ player, vehicles, heist, law, hud, audio, money, call, route, capture = false }) {
  let done = {}, cur = null, step = 0, wait = 4, state = 'idle', target = null, lookT = 0, failT = 0, moneyIn = 0, bye = null; try { done = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* private mode */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch { /* private mode */ } }, next = () => MISSIONS.find((m) => !done[m.id]) ?? null, here = () => { const p = player(); return { x: p.x, y: 1.4, z: p.z }; };
  const goal = () => { const s = cur.steps[step]; hud.task(s.text, 0); audio.fx('blip', here()); lookT = 0; target = null; if (s.say && VOICE[s.say]) call.say(cur.who, s.say); else if (call.state === 'talk') call.stop(); };
  function begin(m) { cur = m; step = 0; state = 'on'; moneyIn = 0; for (const s of m.steps) if (s.till) heist.refill(s.till); hud.big(m.name, 'משימה ראשונה', 2.6); goal(); api.onEvent?.('mission', { id: m.id }); }
  function advance() { step++; if (step < cur.steps.length) return goal(); finish(); }
  function finish() {
    const m = cur; done[m.id] = 1; save(); state = 'idle'; cur = null; target = null; hud.clearGoal(); call.stop(); money(m.pay); hud.big('המשימה הושלמה', `+${nis(m.pay + moneyIn)}. ${pick(m.done)}`, 5); audio.fx('passed', here()); wait = 25; bye = { m, t: 5.4 }; api.onEvent?.('passed', { id: m.id });
  }
  const api = {
    onEvent: null, get state() { return state; }, get current() { return cur; }, get step() { return step; }, get target() { return state === 'on' ? target : null; }, get ringing() { return state === 'ring'; }, get text() { return state === 'on' ? cur.steps[step].text : ''; },
    // answer the phone, hear the next line, or start again after failing
    tap() { if (state === 'failed' && failT <= 0) { call.stop(); begin(cur); return true; } if (call.answer()) { state = 'call'; return true; } return call.skip(); },
    start(id = 'm1') { call.stop(); begin(MISSIONS.find((m) => m.id === id)); }, reset() { done = {}; save(); }, call(m = next()) { if (!m) return; cur = m; state = 'ring'; call.ring(m.who, lines(m.call), () => begin(m)); },
    robbed(t) { if (state !== 'on') return; const s = cur.steps[step]; if (s.kind === 'rob' && s.till === t.id) { moneyIn = t.total; advance(); } },
    caught() { if (state !== 'on') return; const s = cur.steps[step]; if (s.kind === 'rob') heist.refill(s.till); if (!s.risky) return; state = 'failed'; target = null; failT = 3.6; hud.clearGoal(); call.stop(); },
    update(dt, live) {
      if (!live) return; const p = player();
      if (state === 'idle') { if (bye && (bye.t -= dt) <= 0) { call.say(bye.m.who, lines(bye.m.bye)); bye = null; } wait -= dt; if (wait <= 0 && !capture && next() && !law.stars && call.state === 'off') api.call(); }
      else if (state === 'ring') { if (call.state === 'talk') state = 'call'; }
      else if (state === 'failed') { if (failT > 0 && (failT -= dt) <= 0) call.say(cur.who, lines(cur.failed), () => hud.phone({ who: cur.who.name, face: cur.who.face, text: 'מתחילים שוב?', again: true })); }
      else if (state === 'on') {
        const s = cur.steps[step]; lookT -= dt;
        if (s.kind === 'car') { if (p.riding) return advance(); if (lookT <= 0) { lookT = 1; const c = vehicles.freeNear(p.x, p.z)[0], still = target && vehicles.freeNear(target.x, target.z)[0]; if (c && (!still || Math.hypot(still.x - target.x, still.z - target.z) > 1 || Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(target.x - p.x, target.z - p.z) - 4)) target = { x: c.x, z: c.z, r: 0, up: 2.7 }; } }
        else if (s.kind === 'go') { target ??= { x: s.x, z: s.z, r: s.r, up: 3 }; if (Math.hypot(p.x - s.x, p.z - s.z) < s.r) { if (s.risky && law.stars) { if (lookT <= 0) { lookT = 6; hud.task('קודם לברוח, אחר כך לג׳קי.', 3); } } else return advance(); } }
        else if (s.kind === 'rob') { if (!target) { const t = heist.list.find((q) => q.id === s.till); if (t) target = { x: t.x, z: t.z, r: 0, up: 2.35, low: true }; } }
        else if (s.kind === 'lose') {   // the way out of the circle, on the way to where the money goes
          if (!law.stars) return advance(); const n = cur.steps.slice(step + 1).find((q) => q.kind === 'go'), z = law.zone; if (n && lookT <= 0) { lookT = 0.5; const e = z && Math.hypot(p.x - z.x, p.z - z.z) < z.r + 4 ? route.leaves(z, z.r + 6) : null, to = { x: n.x, z: n.z }; target = { ...(e ?? to), r: 0, up: 3, beam: false, exit: !!e, to }; }
        }
      }
    },
  };
  return api;
}
