// The shops' logos. Every drawing here is our own: it draws the joke in the invented name,
// and never traces, recolours or imitates a real company's mark.
// Each one draws inside a 100 x 100 box: (c = 2d context, ink, paper).
const T = Math.PI * 2;
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, T); c.fill(); };
const oval = (c, x, y, rx, ry, a = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, T); c.fill(); };
const line = (c, w, ...p) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const poly = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const path = (c, d, stroke) => { const p = new Path2D(d); stroke ? c.stroke(p) : c.fill(p); };

export const LOGOS = {
  cart(c, ink, paper) {            // the shopping cart with the one wheel that goes its own way
    c.strokeStyle = ink; c.lineWidth = 7; c.lineCap = 'round'; path(c, 'M6 14 L20 16 L32 64 L80 64', true); c.fillStyle = ink; poly(c, 24, 26, 92, 30, 82, 56, 31, 56);
    c.strokeStyle = paper; line(c, 3.4, 44, 28, 46, 55); line(c, 3.4, 60, 29, 60, 55); line(c, 3.4, 76, 30, 73, 55); line(c, 3.4, 27, 41, 88, 43); c.fillStyle = ink; dot(c, 40, 82, 9); c.save(); c.translate(78, 80); c.rotate(0.9); rr(c, -13, -5, 26, 10, 5); c.restore(); c.strokeStyle = ink; line(c, 4, 92, 70, 98, 64); line(c, 4, 94, 82, 101, 82);
  },
  coal(c, ink, paper) {            // glowing lumps under a small flame
    c.fillStyle = ink; path(c, 'M50 8 C66 24 70 34 62 46 C58 52 42 52 38 46 C32 36 44 30 50 8 Z');
    path(c, 'M8 78 L20 58 L38 56 L46 74 L36 92 L14 92 Z'); path(c, 'M50 74 L60 55 L82 57 L93 76 L84 92 L58 92 Z');
    c.strokeStyle = paper; line(c, 4, 18, 78, 28, 70, 34, 80); line(c, 4, 62, 80, 72, 68, 82, 78);
  },
  pita(c, ink, paper) {            // half a pita at a road junction arrow
    c.fillStyle = ink; c.beginPath(); c.arc(50, 52, 42, 0, Math.PI); c.closePath(); c.fill();
    for (const [x, r] of [[20, 9], [38, 12], [58, 12], [78, 10]]) dot(c, x, 46, r);
    c.fillStyle = paper; for (const [x, y] of [[34, 68], [52, 78], [66, 64]]) dot(c, x, y, 3.4);
  },
  avocado(c, ink, paper) {
    c.fillStyle = ink; path(c, 'M50 6 C66 6 66 28 74 44 C90 74 72 96 50 96 C28 96 10 74 26 44 C34 28 34 6 50 6 Z');
    c.fillStyle = paper; path(c, 'M50 16 C60 16 60 34 66 48 C78 72 66 87 50 87 C34 87 22 72 34 48 C40 34 40 16 50 16 Z');
    c.fillStyle = ink; dot(c, 50, 66, 14);
  },
  bowl(c, ink, paper) {            // hummus plate from above with a well and beans
    c.fillStyle = ink; dot(c, 50, 50, 44); c.fillStyle = paper; dot(c, 50, 50, 35); c.strokeStyle = ink; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); for (let i = 0; i < 60; i++) { const a = i * 0.17, r = 27 - i * 0.3; c[i ? 'lineTo' : 'moveTo'](50 + Math.cos(a) * r, 50 + Math.sin(a) * r); } c.stroke();
    c.fillStyle = ink; oval(c, 46, 47, 7, 4.5, 0.6); oval(c, 57, 54, 7, 4.5, -0.4);
  },
  coins(c, ink, paper) {           // a leaning pile of coins
    c.fillStyle = ink; [[46, 84], [52, 69], [45, 54], [54, 39], [49, 24]].forEach(([x, y]) => { rr(c, x - 32, y - 6, 64, 12, 6); });
    c.fillStyle = paper; [[46, 84], [52, 69], [45, 54], [54, 39], [49, 24]].forEach(([x, y]) => { for (let k = -2; k < 3; k++) c.fillRect(x + k * 11 - 1, y - 3, 2.4, 6); });
  },
  pencil(c, ink, paper) {          // a pencil with a mouse cable for a tail
    c.save(); c.translate(50, 44); c.rotate(-0.7); c.fillStyle = ink; c.fillRect(-10, -40, 20, 52); poly(c, -10, 14, 10, 14, 0, 34); c.fillStyle = paper; c.fillRect(-10, -30, 20, 4); c.restore();
    c.strokeStyle = ink; c.lineWidth = 5; c.lineCap = 'round'; path(c, 'M74 74 C88 92 60 98 52 86 C44 74 24 80 18 92', true);
  },
  plot(c, ink, paper) {            // a ploughed dunam behind a fence, sun coming up
    c.fillStyle = ink; c.beginPath(); c.arc(50, 40, 20, Math.PI, 0); c.fill();
    poly(c, 4, 92, 30, 46, 70, 46, 96, 92); c.strokeStyle = paper; for (const k of [-3, -1.6, -0.5, 0.5, 1.6, 3]) line(c, 3.6, 50 + k * 6, 47, 50 + k * 16, 92);
  },
  pot(c, ink, paper) {
    c.fillStyle = ink; rr(c, 16, 40, 68, 44, 14); rr(c, 4, 48, 92, 9, 4); rr(c, 12, 28, 76, 9, 4); dot(c, 50, 20, 8);
    c.fillStyle = paper; path(c, 'M50 76 C32 64 38 50 50 58 C62 50 68 64 50 76 Z');
  },
  laces(c, ink) {                  // two laces that tie into one bow
    c.strokeStyle = ink; c.lineWidth = 8; c.lineCap = 'round'; path(c, 'M50 52 C20 10 -4 40 50 52 C104 40 80 10 50 52', true); path(c, 'M50 52 C40 70 26 74 20 92', true); path(c, 'M50 52 C60 70 74 74 80 92', true);
    c.fillStyle = ink; dot(c, 50, 52, 8);
  },
  lemon(c, ink, paper) {
    c.fillStyle = ink; path(c, 'M14 58 C14 34 38 22 58 28 C74 30 88 44 88 60 C88 82 66 94 46 90 C28 88 14 76 14 58 Z'); path(c, 'M60 24 C62 6 84 2 94 8 C92 24 76 32 60 24 Z');
    c.strokeStyle = paper; line(c, 3, 62, 23, 88, 10); c.lineWidth = 4; c.beginPath(); c.arc(50, 60, 22, 0.2, 2.2); c.stroke();
  },
  zebra(c, ink, paper) {           // a coffee cup wearing zebra stripes
    c.fillStyle = ink; rr(c, 14, 34, 58, 48, 14); c.lineWidth = 8; c.strokeStyle = ink; c.beginPath(); c.arc(74, 54, 14, -1.3, 1.3); c.stroke(); rr(c, 8, 87, 72, 7, 3);
    c.save(); c.beginPath(); c.roundRect(14, 34, 58, 48, 14); c.clip(); c.strokeStyle = paper; for (const x of [22, 36, 50, 64]) { c.lineWidth = 5.5; c.beginPath(); c.moveTo(x + 6, 30); c.quadraticCurveTo(x - 8, 56, x + 5, 86); c.stroke(); } c.restore();
    c.strokeStyle = ink; c.lineCap = 'round'; c.lineWidth = 5; path(c, 'M32 26 C26 18 38 16 32 6', true); path(c, 'M52 26 C46 18 58 16 52 6', true);
  },
  meter(c, ink, paper) {           // a taxi meter that never stops
    c.fillStyle = ink; rr(c, 10, 28, 80, 54, 10); rr(c, 34, 12, 32, 13, 5); c.fillStyle = paper; rr(c, 20, 40, 60, 22, 4);
    c.fillStyle = ink; for (const x of [26, 44, 62]) { rr(c, x, 44, 11, 14, 2); c.fillStyle = paper; c.fillRect(x + 3.6, 47, 3.8, 8); c.fillStyle = ink; } c.fillStyle = paper; for (const x of [28, 50, 72]) dot(c, x, 72, 4);
  },
  sock(c, ink, paper) {
    c.fillStyle = ink; path(c, 'M34 8 L66 8 L66 50 C66 58 82 60 88 72 C94 86 82 94 68 92 C46 90 34 74 34 56 Z'); c.fillStyle = paper; c.fillRect(34, 19, 32, 5); c.fillRect(34, 29, 32, 5);
    c.fillStyle = ink; for (const [x, y, r] of [[16, 24, 8], [12, 48, 5], [22, 66, 6]]) { c.lineWidth = 4; c.strokeStyle = ink; c.beginPath(); c.arc(x, y, r, 0, T); c.stroke(); }
  },
  camel(c, ink) {                  // two humps heading south
    c.fillStyle = ink; path(c, 'M8 34 C14 26 26 28 27 38 L30 56 C34 40 42 28 50 44 C56 28 70 28 74 48 C84 50 88 60 86 72 L84 92 L77 92 L76 72 C68 76 56 76 46 73 L45 92 L38 92 L36 70 C26 66 20 58 19 46 L10 43 Z');
  },
  pigeon(c, ink, paper) {
    c.fillStyle = ink; path(c, 'M12 34 L24 28 C28 14 46 12 52 26 C56 36 58 44 72 50 L96 58 L74 70 C64 84 38 84 28 66 C22 54 24 46 24 38 Z'); c.fillStyle = paper; dot(c, 36, 28, 4); path(c, 'M42 50 C50 62 62 64 74 60 C64 72 46 70 42 50 Z');
    c.strokeStyle = ink; c.lineCap = 'round'; line(c, 4, 44, 78, 42, 92, 34, 93); line(c, 4, 56, 76, 56, 92, 48, 94);
  },
  peak(c, ink, paper) {            // a pizza slice standing up as a snowy peak
    c.fillStyle = ink; poly(c, 50, 6, 94, 86, 6, 86); rr(c, 4, 82, 92, 13, 6); c.fillStyle = paper; path(c, 'M50 6 L66 36 L58 32 L52 42 L44 32 L35 35 Z'); dot(c, 40, 62, 7); dot(c, 62, 68, 7);
  },
  cat(c, ink, paper) {             // a street cat in a cape
    c.fillStyle = ink; path(c, 'M50 40 C80 40 92 58 98 90 C82 78 66 84 50 82 Z'); path(c, 'M14 20 L26 30 C32 27 42 27 48 30 L60 18 L60 48 C60 62 50 68 37 68 C24 68 14 62 14 48 Z'); c.fillStyle = paper; oval(c, 28, 46, 4, 6); oval(c, 46, 46, 4, 6); poly(c, 34, 55, 40, 55, 37, 59);
  },
  mustache(c, ink) {               // the uncle: hat and moustache, no face
    c.fillStyle = ink; rr(c, 28, 10, 44, 26, 8); rr(c, 12, 33, 76, 8, 4); path(c, 'M50 64 C44 54 30 54 24 64 C18 74 8 72 4 66 C6 84 26 90 38 82 C44 78 48 74 50 70 C52 74 56 78 62 82 C74 90 94 84 96 66 C92 72 82 74 76 64 C70 54 56 54 50 64 Z');
  },
  keyhole(c, ink, paper) {         // a chatty keyhole
    c.fillStyle = ink; path(c, 'M50 6 C78 6 94 24 94 46 C94 68 76 84 54 85 L34 98 L36 83 C18 78 6 64 6 46 C6 24 22 6 50 6 Z'); c.fillStyle = paper; dot(c, 50, 38, 12); poly(c, 44, 44, 56, 44, 62, 70, 38, 70);
  },
  hair(c, ink, paper) {            // a phone with a very strong head of hair
    c.fillStyle = ink; path(c, 'M50 6 C82 4 90 28 88 52 C88 70 94 80 90 92 C82 92 76 86 74 76 L26 76 C24 86 18 92 10 92 C6 80 12 70 12 52 C10 28 18 4 50 6 Z'); c.fillStyle = paper; rr(c, 30, 28, 40, 64, 7); c.fillStyle = ink; rr(c, 35, 36, 30, 44, 2); dot(c, 50, 86, 2.8);
  },
  cups(c, ink, paper) {            // a tower of espresso cups about to fall
    c.fillStyle = ink; [[48, 80, 0], [53, 58, 0.06], [46, 36, -0.1], [55, 15, 0.16]].forEach(([x, y, a]) => { c.save(); c.translate(x, y); c.rotate(a); path(c, 'M-24 -9 L24 -9 C24 6 14 11 0 11 C-14 11 -24 6 -24 -9 Z'); c.lineWidth = 4; c.strokeStyle = ink; c.beginPath(); c.arc(25, -2, 6, -1.4, 1.4); c.stroke(); c.restore(); }); rr(c, 14, 92, 70, 6, 3);
  },
  glasses(c, ink) {                // grandma's glasses on a chain
    c.strokeStyle = ink; c.lineWidth = 8; c.beginPath(); c.arc(28, 46, 18, 0, T); c.stroke(); c.beginPath(); c.arc(72, 46, 18, 0, T); c.stroke(); line(c, 7, 46, 44, 54, 44);
    c.fillStyle = ink; for (let i = 0; i <= 14; i++) { const t = i / 14; dot(c, 8 + 84 * t, 50 + Math.sin(t * Math.PI) * 42, 3.2); }
  },
  flip(c, ink, paper) {
    c.save(); c.translate(50, 50); c.rotate(0.35); c.fillStyle = ink; path(c, 'M-4 -44 C18 -46 26 -26 20 -6 C16 10 22 22 18 34 C14 48 -14 48 -18 34 C-22 20 -16 10 -20 -8 C-24 -26 -20 -42 -4 -44 Z'); c.strokeStyle = paper; c.lineWidth = 6.5; c.lineCap = 'round'; path(c, 'M0 -27 C-4 -14 -12 -8 -16 6', true); path(c, 'M0 -27 C6 -14 12 -8 15 6', true); c.restore();
  },
  gear(c, ink, paper) {
    c.save(); c.translate(50, 50); c.fillStyle = ink; for (let i = 0; i < 9; i++) { c.rotate(T / 9); c.fillRect(-8, -46, 16, 20); } dot(c, 0, 0, 34); c.restore(); c.fillStyle = paper; dot(c, 50, 50, 21); c.fillStyle = ink; poly(c, 38, 46, 44, 40, 48, 44, 52, 44, 56, 40, 62, 46, 58, 50, 58, 62, 42, 62, 42, 50);
  },
  blocks(c, ink, paper) {          // a small house from toy cubes
    c.fillStyle = ink; rr(c, 14, 58, 34, 34, 4); rr(c, 52, 58, 34, 34, 4); rr(c, 33, 22, 34, 33, 4); poly(c, 28, 20, 50, 3, 72, 20); c.fillStyle = paper; dot(c, 31, 75, 7); poly(c, 69, 66, 78, 82, 60, 82); c.fillRect(43, 32, 14, 14);
  },
  cone(c, ink, paper) {
    c.fillStyle = ink; poly(c, 28, 52, 72, 52, 50, 96); path(c, 'M18 46 C14 20 32 6 50 6 C68 6 86 20 82 46 C80 54 74 52 74 60 C74 72 64 70 64 60 C62 52 54 54 54 62 C54 68 46 68 46 58 C44 50 36 52 34 58 C32 66 24 64 24 56 C22 52 19 50 18 46 Z'); c.fillStyle = paper; oval(c, 38, 24, 5, 9, 0.6); dot(c, 16, 80, 0.1);
  },
};

// One canvas for every sign: name + logo, transparent, drawn once at start.
// cell = { sign: [u0, v0, u1, v1], icon: [...], aspect }.
const FONTS = {
  heebo: '900 PX "Heebo Sign"', rubik: '800 PX "Rubik Sign"', plex: '700 PX "Plex Sign"', frank: '900 PX "Frank Sign"', thin: '700 PX "Heebo Text"',
};
const STYLE = {
  supercoal: 'heebo', pitajct: 'rubik', avocado: 'plex', fulhummus: 'thin', balance: 'heebo', nobattery: 'plex', dunam: 'rubik', casserole: 'frank', adivehadas: 'frank', limonana: 'rubik',
  zebra: 'heebo', monet: 'heebo', clean: 'plex', southface: 'heebo', pigeon: 'frank', hermon: 'rubik', streetcat: 'heebo', mydod: 'frank', rutisecret: 'frank', samson: 'plex', pile: 'frank',
  zahara: 'frank', kafkafox: 'rubik', missingbolt: 'plex', live: 'heebo', melting: 'rubik',
};

export async function loadSignFonts() {
  const list = [['Heebo Sign', 'heebo9', 900], ['Heebo Text', 'heebo7', 700], ['Rubik Sign', 'rubik8', 800], ['Plex Sign', 'plex7', 700], ['Frank Sign', 'frank9', 900]];
  await Promise.all(list.map(async ([n, f, w]) => { try { const face = new FontFace(n, `url(fonts/${f}.woff2)`, { weight: String(w) }); await face.load(); document.fonts.add(face); } catch { /* the system font stands in */ } }));
}

export function drawSigns(shops, scale = 1) {
  const CW = 1024, CH = 156, cols = 2, rows = Math.ceil(shops.length / cols);
  const cv = document.createElement('canvas'); cv.width = CW * cols * scale; cv.height = Math.ceil(rows * CH * scale / 4) * 4;
  const c = cv.getContext('2d'); c.scale(scale, scale);
  const W = CW * cols, H = cv.height / scale, cells = {};
  shops.forEach((s, i) => {
    const x = (i % cols) * CW, y = Math.floor(i / cols) * CH, px = 104;
    c.save(); c.beginPath(); c.rect(x, y, CW, CH); c.clip();
    c.font = FONTS[STYLE[s.id] ?? 'heebo'].replace('PX', px + 'px') + ', Arial'; c.direction = 'rtl'; c.textBaseline = 'middle'; c.textAlign = 'right'; c.fillStyle = s.ink;
    const ic = LOGOS[s.icon] ? 154 : 12, tw = Math.min(c.measureText(s.name).width, CW - 190), total = tw + ic + 6, x1 = x + CW - 10;   // the logo opens the sign on the right, the name follows leftward
    c.save(); c.translate(x1 - 128, y + 14); c.scale(1.28, 1.28); c.lineJoin = 'round'; c.lineCap = 'round'; LOGOS[s.icon]?.(c, s.ink, s.ground); c.restore();
    c.fillText(s.name, x1 - ic, y + CH / 2 + 6, CW - 190); c.restore();
    const uv = (a, b, d, e) => [a / W, 1 - e / H, d / W, 1 - b / H];
    cells[s.id] = { sign: uv(x1 - total, y + 2, x + CW - 4, y + CH - 2), icon: uv(x1 - 132, y + 10, x1 + 4, y + 146), aspect: (total + 6) / (CH - 4) };
  });
  return { canvas: cv, cells };
}

// Billboards: our own jokes about a day at the mall. No real shop, person or price is named.
export const BOARDS = [
  ['#ff5a36', '#fff6ea', 'מצאת חניה?', 'צלם. אף אחד לא יאמין לך'],
  ['#12233f', '#ffd95e', 'רק נכנסים לחמש דקות', 'סטטיסטית: שלוש שעות וארבעים'],
  ['#f7e3d0', '#8a2f3c', 'סבתא זהרה', 'הקולקציה החדשה. לבשת משהו חם?'],
  ['#1d1c1b', '#ff8a3c', 'סופר פחם', 'שישי בצהריים זה עכשיו'],
  ['#d8efe4', '#1f6b3b', 'כפכפוקס', 'נעל אחת מתנה. השנייה עלינו'],
  ['#ffd54a', '#2a2413', 'איפה חנינו?', 'קומה מינוס משהו, ליד העמוד'],
  ['#e8e6ef', '#3b3a55', 'הבעל מחכה בספסל', 'כל הספסלים תפוסים'],
  ['#ffffff', '#c0392b', 'פיצה חרמון', 'שיא הגבינה'],
];
export function drawBoards(scale = 1) {
  const W = 2048, H = 2048, cv = document.createElement('canvas'); cv.width = W * scale; cv.height = H * scale; const c = cv.getContext('2d'); c.scale(scale, scale);
  const cells = BOARDS.map(([bg, ink, big, small], i) => {
    const x = (i % 2) * 1024, y = Math.floor(i / 2) * 512; c.save(); c.beginPath(); c.rect(x, y, 1024, 512); c.clip(); c.fillStyle = bg; c.fillRect(x, y, 1024, 512); c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink;
    let px = 170; do { c.font = `900 ${px}px "Heebo Sign", Arial`; px -= 6; } while (c.measureText(big).width > 920); c.fillText(big, x + 512, y + 205);
    px = 76; do { c.font = `700 ${px}px "Heebo Text", Arial`; px -= 3; } while (c.measureText(small).width > 900); c.fillText(small, x + 512, y + 372); c.restore();
    return [(x + 2) / W, 1 - (y + 510) / H, (x + 1022) / W, 1 - (y + 2) / H];
  });
  return { canvas: cv, cells };
}
