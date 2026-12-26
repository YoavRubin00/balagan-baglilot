import * as THREE from 'three';

// Painted here, never sourced from an image or a player-supplied URL.
function paint(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  let seed = 119;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  draw(c, random);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function grain(c, rng, count, opacity) {
  c.globalAlpha = opacity;
  for (let i = 0; i < count; ++i) {
    c.fillStyle = rng() < .5 ? '#fff' : '#000';
    c.fillRect(rng() * c.canvas.width, rng() * c.canvas.height, 1.5, 1.5);
  }
  c.globalAlpha = 1;
}
export function wood(floor = false) {
  return paint(768, 512, (c, r) => {
    c.fillStyle = '#39221c';
    c.fillRect(0, 0, 768, 512);
    const boards = floor ? 12 : 1;
    for (let i = 0; i < boards; ++i) {
      const y = 512 * i / boards, h = 512 / boards;
      c.fillStyle = ['#995736', '#aa6845', '#9d5b39','#b5744a','#a45e3a'][Math.floor(r() * 5)];
      c.fillRect(0, y, 768, h - (floor ? 1.6 : 0));
      if (floor) {
        c.fillStyle = '#321b1490';
        c.fillRect(Math.floor(r() * 760), y, 1.6, h);
        c.fillStyle = '#ffe1b34a';
        c.fillRect(0,y,768,1.1);
      }
      for (let line = 0; line < h * 2; ++line) {
        const a = y + r() * h, start = r() * 768;
        c.strokeStyle = r() < .6 ? '#421a1230' : '#fdd49f30';
        c.lineWidth = .35 + r() * 1.6;
        c.beginPath();
        for (let x = start - 190; x < start + 190; x += 6)
          c.lineTo(x, a + Math.sin(x / 65 + a * .08) * 1.5 + Math.sin(x * .044 + a * .07) * .44);
        c.stroke();
      }
    }
    grain(c, r, 32000, .12);
  });
}

export function flooring(id) {
  if (id === 'walnut') return wood(true);
  return paint(512, 512, (c, r) => {
    c.fillStyle = '#877b68';
    c.fillRect(0,0,512,512);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      c.fillStyle = id === 'check' && (i + j) % 2 ? '#373836' : '#d4c6b1';
      c.fillRect(i * 128, j * 128, 127, 127);
    }
    if (id === 'stone') for (let i = 0; i < 3900; ++i) {
      c.fillStyle = ['#986652', '#685447', '#ece5cc', '#57706c','#ac8362'][i % 5];
      const x = r() * 512, y = r() * 512, a = r() * 5;
      c.beginPath(); c.moveTo(x-a,y); c.lineTo(x,y-a*.6); c.lineTo(x+a,y+a*r());
      c.lineTo(x-a*r(),y+a); c.fill();
    }
    grain(c, r, 32000, .085);
  });
}

export function wallSurface(id, color) {
  return paint(512, 512, (c, r) => {
    c.fillStyle = color;
    c.fillRect(0,0,512,512);
    if (id === 'slats') {
      const g = c.createLinearGradient(0,0,20,0);
      g.addColorStop(0,'#0009'); g.addColorStop(.17,'#0006'); g.addColorStop(.25,'#fff3');
      g.addColorStop(.34,'#fff1'); g.addColorStop(.91,'#0000'); g.addColorStop(1,'#0006');
      for (let i = 0; i < 512; i+= 16) {
        c.save(); c.translate(i,0); c.scale(.8,1); c.fillStyle = g; c.fillRect(0,0,20,512); c.restore();
      }
    }
    if (id === 'brick') for (let j = 0; j < 16; j++) for (let i = -1; i < 6; i++) {
      const x = (i + .5 * (j % 2)) * 512/6, y = j * 32;
      c.fillStyle = '#0b12154d'; c.fillRect(x,y,512/6,32);
      c.fillStyle = color; c.fillRect(x+1,y+1,83,30);
      c.fillStyle = r() > .5 ? '#eee1' : '#0001'; c.fillRect(x+1,y+1,83,30);
      c.fillStyle = '#fff2'; c.fillRect(x+1,y+1,83,1.5);
    }
    grain(c, r, 60000, .1);
  });
}

export function signArt(name, style, dark) {
  return paint(1536, 288, (c) => {
    const glow = style === 'glow';
    if (style === 'plate') {
      c.fillStyle = '#25272a';
      c.beginPath(); c.roundRect(10, 8, 1516, 272, 28); c.fill();
      c.strokeStyle = '#d19e57'; c.lineWidth = 6; c.stroke();
    }
    const ink = dark && style === 'paint' ? '#232c30' : '#ffedc2';
    if (glow) { c.shadowColor = '#ff9f37'; c.shadowBlur = 30; }
    c.fillStyle = ink;
    c.font = '900 201px "Heebo Sign", Arial, sans-serif';
    c.direction = 'rtl'; c.textAlign = 'right'; c.textBaseline = 'middle';
    const width = Math.min(1140, c.measureText(name).width);
    const end = 768 + (width + 255) / 2;
    c.fillText(name, end - 255, 161, 1140);
    const x = end - 119;
    c.lineWidth = 15; c.strokeStyle = ink;
    c.beginPath(); c.arc(x, 144, 100, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 9;
    for (const a of [-.45, Math.PI - .45]) for (const radius of [53, 73]) {
      c.beginPath(); c.arc(x, 144, radius, a, a + 1.2); c.stroke();
    }
    c.beginPath(); c.arc(x, 144, 23, 0, Math.PI * 2); c.fill();
  });
}

export function poster(side) {
  return paint(384, 512, (c, r) => {
    c.fillStyle = '#efc68b'; c.fillRect(0,0,384,512);
    c.fillStyle = side > 0 ? '#b33d25' : '#136364'; c.fillRect(16,16,352,480);
    c.fillStyle = '#ffbd55'; c.beginPath(); c.arc(192,191,119,0,7); c.fill();
    for (let i = 0; i < 16; i++) {
      c.fillStyle = ['#18282b','#f3ad6b','#da5f31','#1b474c'][Math.floor(i/4)];
      c.beginPath(); c.moveTo(16,198+i*15); c.bezierCurveTo(146,80+i*23,210,407+i*4,368,197+i*15);
      c.lineTo(368,496); c.lineTo(16,496); c.fill();
    }
    grain(c,r,42000,.15);
  });
}

// Ambient contact, and warm light spilling on the wall behind the lamps.
export function falloff() {
  return paint(128,128,c => {
    const g = c.createRadialGradient(64,64,0,64,64,64);
    for (const [k, a] of [[0,1],[.35,.78],[.68,.24],[1,0]]) g.addColorStop(k, 'rgba(255,255,255,'+a+')');
    c.fillStyle = g; c.fillRect(0,0,128,128);
  });
}
