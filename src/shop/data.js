import { cleanName as filterName } from '../../server/name.js';

// A single, closed set of shop choices. No file names, URLs, HTML or external assets.
export const choices = {
  color: {
    lagoon: ['לגונה', '#276462'], clay: ['חמרה', '#a7533d'], ink: ['דיו', '#303d55'],
    sage: ['מרווה', '#8c9574'], oat: ['פשתן', '#e1c8a6'], fig: ['שזיף', '#713e59'],
  },
  wall: { plaster: ['טיח'], brick: ['לבנים'], slats: ['פסי עץ'] },
  floor: { walnut: ['אגוז'], stone: ['טרצו'], check: ['שחמט'] },
  light: { honey: ['שעת הזהב', '#ffb454'], day: ['אור יום', '#fff3d6'], night: ['אחרי החשכה', '#ac94ff'] },
  sign: { glow: ['אותיות אור'], plate: ['שלט אמייל'], paint: ['דפוס'] },
  shelves: { timber: ['עץ מלא'], steel: ['פלדה'], float: ['צפים'] },
  items: { records: ['תקליטים'], deck: ['פטיפונים'], speakers: ['רמקולים'], radio: ['מכשירי רדיו'], phones: ['אוזניות'], plant: ['עציצים'], empty: ['מדף ריק'] },
};
export const DEFAULT_NAME = 'סיבוב חוזר';
const initial = {
  color: 'lagoon', wall: 'slats', floor: 'walnut', light: 'honey', sign: 'glow', shelves: 'timber',
  // Read right-to-left, top to bottom. Last entry is the central display table.
  items: ['plant', 'records', 'speakers', 'records', 'radio', 'records', 'phones', 'speakers', 'plant', 'deck'],
};

export function cleanName(value) {
  if (typeof value !== 'string') return '';
  const name = filterName(value).trim();
  const flat = name.replace(/[^a-zA-Zא-ת]/gu, '').toLowerCase();
  return !flat || /gta|ביג/.test(flat) ? '' : name;
}
export function shopData(value) {
  const v = value && typeof value === 'object' ? value : {};
  const data = { v: 1, name: cleanName(v.name) || DEFAULT_NAME };
  for (const key of Object.keys(initial)) {
    const valid = (id, fallback) => typeof id === 'string' && Object.hasOwn(choices[key], id) ? id : fallback;
    data[key] = key === 'items'
      ? initial.items.map((id, i) => valid(Array.isArray(v.items) && v.items[i], id))
      : valid(v[key], initial[key]);
  }
  return data;
}
export const STORE = 'balagan.shop.v1';
export function readShop() {
  try { return shopData(JSON.parse(localStorage.getItem(STORE))); } catch { return shopData(); }
}
export function saveShop(data) {
  try { localStorage.setItem(STORE, JSON.stringify(shopData(data))); return true; } catch { return false; }
}
