// How a player looks: one byte, chosen on the start screen, sent to the others and kept on this device.
import * as THREE from 'three';
export const CHARS = ['megan', 'bryce', 'elizabeth', 'lewis', 'sophie'];
export const TOPS = [0xb9d3e3, 0xf4f1ea, 0x243a5e, 0xe8756a, 0xf2c94c, 0x3fa9a6, 0x2b2b2e, 0x9bc46a];
export const BOTTOMS = [null, 0x22252b, 0xc8b894, 0x2d3b5a];
const lin = (h, a) => { const c = new THREE.Color(h); return [c.r, c.g, c.b, a]; };
export const pack = (who, top, bottom) => (who % 5) | ((top & 7) << 3) | ((bottom & 3) << 6);
export const unpack = (b) => ({ who: (b & 7) % 5, top: (b >> 3) & 7, bottom: (b >> 6) & 3 });
// the character's file and its clothes' colours, from what was loaded on this device
export function lookOf(b, chars) {
  const u = unpack(b & 255), have = Object.keys(chars), name = chars[CHARS[u.who]] ? CHARS[u.who] : have[u.who % have.length];
  return { name, tints: [lin(TOPS[u.top], 0.88), BOTTOMS[u.bottom] === null ? null : lin(BOTTOMS[u.bottom], 0.88), null] };
}
const KEY = 'balagan.me';
export function loadMe() { try { const m = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { name: String(m.name ?? '').slice(0, 14), look: Number.isInteger(m.look) ? m.look & 255 : pack(Math.floor(Math.random() * 5), Math.floor(Math.random() * 8), Math.floor(Math.random() * 4)), ok: m.ok ?? 0 }; } catch { return { name: '', look: 0, ok: 0 }; } }
export function saveMe(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* private mode */ } }
