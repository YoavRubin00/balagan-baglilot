// Robbing a till: aim at whoever stands behind it and keep aiming while it empties. The alarm goes off part of the way
// through, and from then on it is mall security, not a parking inspector. Money is safe only once they have lost you.
import * as THREE from 'three';
const pick = (a) => a[Math.floor(Math.random() * a.length)], TIME = 8.5, TICK = 0.5, REST = 170;
export const TILLS = {
  casserole: { name: 'קסטרולה', of: 'של קסטרולה', min: 1900, max: 2700 }, dunam: { name: 'מק דונם', of: 'של מק דונם', min: 900, max: 1400 },
  cart: { name: 'עגלת הקפה', of: 'של עגלת הקפה', min: 38, max: 38, note: 'יש פה ₪38. כולם שילמו באפליקציה.' },
};
const EMPTY = ['הקופה ריקה. יש מבצע 1+1 על כלום.', 'הקופה ריקה, הרגע היו פה.', 'אין יותר מזומן. אפשר זיכוי.'];
export function createHeist({ tills, people, weapons, walker, vehicles, camera, law, hud, audio, bubbles, fx, money, groundAt, key = () => 'X', onEvent = () => {} }) {
  const L = tills.filter((t) => TILLS[t.id]).map((t) => ({ ...t, ...TILLS[t.id], clerk: people.agents.find((A) => A.clerk === t.id) ?? null, state: 'full', total: 0, got: 0, k: 0, tick: 0, cool: 0, alarm: 0 })), dir = new THREE.Vector3(); let cur = null, said = 0, loot = 0, beep = 0;
  const api = {
    list: L, get loot() { return loot; }, get current() { return cur; },
    // what was taken in this chase: lost when caught, kept when they give up
    lose() { const n = loot; loot = 0; if (n) money(-n); return n; }, keep() { const n = loot; loot = 0; return n; },
    refill(id) { const t = L.find((q) => q.id === id); if (t) Object.assign(t, { state: 'full', cool: 0, k: 0, got: 0 }); },
    update(dt) {
      said -= dt; for (const t of L) { if (t.cool > 0 && (t.cool -= dt) <= 0) { t.state = 'full'; t.k = t.got = 0; } if (t.alarm > 0) { t.alarm -= dt; } }
      const ringing = L.find((t) => t.alarm > 0); if (ringing && (beep -= dt) <= 0) { beep = 0.62; audio.fx('alarm', { x: ringing.x, y: 3.2, z: ringing.z }); fx.puff(ringing.x, groundAt(ringing.x, ringing.z) + 3.2, ringing.z, 0, 0, 0, { size: 1.1, grow: 0.6, color: [2.4, 0.12, 0.06], a: 0.55, life: 0.3, glow: true }); }
      let best = null, bd = 7; if (walker.active && !vehicles.riding && !(walker.stun > 0)) for (const t of L) { const d = Math.hypot(t.clerkAt.x - walker.pos.x, t.clerkAt.z - walker.pos.y); if (d < bd && people.reactions.seen({ x: walker.pos.x, z: walker.pos.y }, t.clerkAt.x, t.clerkAt.z) !== false) { bd = d; best = t; } }
      if (cur && cur !== best) { hud.progress(null); if (cur.state === 'open') cur.cool = Math.max(cur.cool, 60); } cur = best; if (!best) return; const t = best, armed = weapons.index >= 0;
      if (t.state === 'empty') { if (bd < 4 && armed && weapons.aim > 0.5 && said <= 0) { said = 6; hud.task(pick(EMPTY), 2.6); } return; }
      if (!armed || weapons.aim < 0.5) { hud.progress(t.state === 'open' ? t.k : null, 'להמשיך לכוון על הקופה'); if (bd < 4.6 && said <= 0 && t.state === 'full') { said = 14; hud.task(`לשדוד את הקופה ${t.of}: לשלוף נשק ולכוון <b>${key()}</b>`, 3.6); } return; }
      camera.getWorldDirection(dir); const dx = t.clerkAt.x - camera.position.x, dz = t.clerkAt.z - camera.position.z, off = Math.abs(Math.atan2(dir.x * dz - dir.z * dx, dir.x * dx + dir.z * dz)); if (off > 0.3 && weapons.target !== t.clerk) { if (t.state === 'open') hud.progress(t.k, 'להמשיך לכוון על הקופה'); return; }
      if (t.state === 'full') { t.state = 'open'; t.total = t.min + Math.round(Math.random() * (t.max - t.min) / 10) * 10; t.k = t.got = 0; t.tick = 0.7; t.rang = false; t.cool = 0; onEvent('robbing', t); }
      if (t.clerk) { people.reactions.aimAt(t.clerk, walker.pos.x, walker.pos.y); if (t.clerk.free?.mode === 'fall') return hud.progress(t.k, 'רגע, הקופה על הרצפה'); }
      t.k = Math.min(1, t.k + dt / (t.total < 100 ? 3 : TIME)); t.tick -= dt; hud.progress(t.k, `מרוקנים את הקופה ${t.of}`);
      if (t.tick <= 0) { t.tick = TICK; const n = Math.round(t.total * t.k) - t.got; if (n > 0) { t.got += n; loot += n; money(n); audio.fx('bills', { x: t.x, y: 1.3, z: t.z }); const y = groundAt(t.x, t.z) + 1.25; for (let i = 0; i < 3; i++) fx.note(t.x, y, t.z, (walker.pos.x - t.x) * 0.9 + (Math.random() - 0.5) * 1.8, 1.8 + Math.random() * 1.6, (walker.pos.y - t.z) * 0.9 + (Math.random() - 0.5) * 1.8, pick([0x8fc49a, 0xd98f8f, 0x8fb0e0, 0xe3b565])); } }
      if (!t.rang && t.k > (t.total < 100 ? 0.99 : 0.35)) { t.rang = true; if (t.total >= 100) { t.alarm = 26; law.rob(); hud.caption('אזעקה'); } }
      if (t.k >= 1) { t.state = 'empty'; t.cool = REST; const n = t.total - t.got; if (n > 0) { loot += n; money(n); } hud.progress(null); audio.fx('till', { x: t.x, y: 1.3, z: t.z }); hud.task(t.note ?? `₪${t.total.toLocaleString('en-US')} בתיק. <b>עכשיו לברוח</b>`, 4); onEvent('robbed', t); }
    },
  };
  return api;
}
