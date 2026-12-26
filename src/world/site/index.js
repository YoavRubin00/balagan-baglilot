// The complex, built from open map data (src/data/site.js): ground, walls and shops, landmarks, plants, the shops you enter,
// and where people walk, sit and stand. Everything the rest of the game needs from the place comes back in one object.
import * as THREE from 'three';
import { groundAt, buildingAt } from './plan.js';
import { MAIN_STREET, EAST_STREET, lineX } from '../layout.js';
import { SHOPS } from '../../data/shops.js';
import { loadSignFonts, drawSigns, drawBoards } from '../logos.js';
import { registerLod } from '../lod.js';
import { QUALITY } from '../../quality.js';
import { buildGround } from './ground.js';
import { createBins, buildFacades, PLAIN_SHOPS, SOON } from './facades.js';
import { buildLandmarks } from './landmarks.js';
import { buildProps, widthAt } from './props.js';
import { buildShops } from './shops.js';
import { chairGeometry, tableGeometry } from './geo.js';
import { cladMaterial, metalMaterial, matteMaterial, lampMaterial, railMaterial, shopGlassMaterial, darkGlassMaterial, signMaterial, posterMaterial } from './materials.js';

const LOW = QUALITY.tier === 'low', NAMES = [
  { id: 'gate', name: 'מתחם הבלגן', icon: 'cart', ink: '#ffd95e', ground: '#1f2a44' }, { id: 'tower', name: 'מגדל הבלגן', icon: null, ink: '#ff3b30', ground: '#101216' }, { id: 'cinema', name: 'חיים בסרט', icon: null, ink: '#ffd95e', ground: '#141518' },
  { id: 'fuel', name: 'עוד טיפה', icon: null, ink: '#d8372f', ground: '#ffffff' }, { id: 'wash', name: 'שטיפה עם הסבר', icon: null, ink: '#1b57a6', ground: '#ffffff' }, { id: 'store', name: 'חטיף לדרך', icon: null, ink: '#d8372f', ground: '#ffffff' }, { id: 'grill', name: 'על האש ועל הכביש', icon: null, ink: '#ff8a3c', ground: '#26282b' },
  { id: 'north', name: 'הרצליה   נתניה', icon: null, ink: '#ffffff', ground: '#1b57a6' }, { id: 'south', name: 'תל אביב', icon: null, ink: '#ffffff', ground: '#1b57a6' },
];

export async function buildSite(scene, pause = null) {
  const group = new THREE.Group(); group.name = 'site'; scene.add(group);
  const walls = [], solids = [], seats = [], stands = [], tills = [], chairs = [], tables = [], lanes = [], bins = createBins(), wait = async () => { if (pause) await pause(); };
  await loadSignFonts(); const signs = drawSigns([...SHOPS, ...PLAIN_SHOPS, SOON, ...NAMES], LOW ? 0.45 : 0.7), boards = drawBoards(LOW ? 0.35 : 0.6); await wait();
  const mats = { clad: cladMaterial(), metal: metalMaterial(), matte: matteMaterial(), lamp: lampMaterial(), rail: railMaterial(), glass: shopGlassMaterial(), dark: darkGlassMaterial(), sign: signMaterial(signs.canvas), poster: posterMaterial(boards.canvas) }; group.userData.signMat = mats.sign;
  const { units } = buildFacades({ bins, shops: SHOPS, signs, boards }); await wait();
  buildLandmarks({ group, bins, signs, boards, walls, solids }); await wait();
  buildProps({ group, bins, signs, walls, solids, seats, stands, chairs, tables }); await wait();
  buildGround(group, walls, solids, LOW ? 2 : 4); await wait();
  buildShops({ group, shops: SHOPS, signs, mats, walls, solids, seats, stands, tills, chairs, tables, lanes }); await wait();

  // --- one mesh per material and square
  const see = { clad: 0, dark: 0, glass: 420, poster: 0, sign: 260, metal: LOW ? 90 : 170, rail: LOW ? 110 : 190, lamp: 120 };
  for (const { kind, buf, box } of bins.all()) {
    if (buf.empty) continue; const roof = kind.startsWith('roof'), k = roof ? 'clad' : kind, glass = k === 'glass', n = buf.pos.length / 3, geo = buf.geometry({ color: k === 'clad' || k === 'metal', style: k === 'clad', uv: k !== 'glass' && k !== 'metal' && k !== 'lamp' && k !== 'dark' });
    if (glass) for (const [name, a] of [['aFrame', buf.fr], ['aRoom', buf.rm], ['aTint', buf.tn]]) { if (a.length !== n * 4) throw new Error('glass ' + name); geo.setAttribute(name, new THREE.Float32BufferAttribute(a, 4)); }
    const m = new THREE.Mesh(geo, mats[k]); m.name = 'site-' + k; m.castShadow = k === 'clad' || k === 'dark' || (k === 'metal' && !LOW); m.receiveShadow = k !== 'lamp'; if (k === 'rail') m.renderOrder = 2; if (k === 'sign') m.renderOrder = 1; group.add(m); if (!roof && see[k]) registerLod(m, box, see[k]);
  }
  // furniture
  const furn = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.1 }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  for (const [list, geo] of [[chairs, chairGeometry()], [tables, tableGeometry()]]) if (list.length) { const im = new THREE.InstancedMesh(geo, furn, list.length); list.forEach((t, i) => { im.setMatrixAt(i, M.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(up, t.rot ?? 0), one)); im.setColorAt(i, c.set(t.color)); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'furniture'; group.add(im); }

  // --- where people walk: both sides of each shopping street, round the square and the court, through the alleys, in from the car park
  const side = (line, z0, z1, s, st = 6) => { const pts = []; for (let z = z0; z <= z1; z += st) { const [a, b] = widthAt(line, z), off = Math.max(1.2, Math.min(2.75, (b - a) / 2 - 1.55)); pts.push([(a + b) / 2 + s * off, z]); } return pts; };
  lanes.push({ name: 'main-w', closed: false, half: 0.6, n: 6, pts: side(MAIN_STREET, -52, 150, 1) }, { name: 'main-e', closed: false, half: 0.6, n: 6, pts: side(MAIN_STREET, -52, 150, -1) }, { name: 'main-n', closed: false, half: 0.6, n: 3, pts: side(MAIN_STREET, 178, 284, 1) }, { name: 'main-n2', closed: false, half: 0.6, n: 3, pts: side(MAIN_STREET, 178, 284, -1) },
    { name: 'east', closed: false, half: 0.6, n: 4, pts: side(EAST_STREET, -36, 150, 1) }, { name: 'east2', closed: false, half: 0.6, n: 3, pts: side(EAST_STREET, 178, 276, -1) },
    { name: 'square', closed: true, half: 0.7, n: 4, pts: [[-1, 155.6], [-10, 159.6], [-18, 160.2], [-27, 163.8], [-41, 163.6], [-42, 171], [-31, 171], [-22.4, 168], [-20, 174], [-4, 174.2], [0.6, 172.5], [1.4, 164]] },
    { name: 'court', closed: true, half: 0.7, n: 2, pts: [[-6, 284], [-16, 292], [-28, 292], [-37, 296], [-37, 311], [-22, 309], [-5, 311]] }, { name: 'alley', closed: false, half: 0.8, n: 2, pts: [[-46, 68], [-30, 68], [-13, 67]] }, { name: 'alley2', closed: false, half: 0.8, n: 1, pts: [[-83, 91.6], [-62, 91.6], [-44, 91.6]] },
    { name: 'parking', closed: false, half: 0.9, n: 2, cross: true, pts: [[-150, 137], [-108, 137], [-82, 137.2], [-79.5, 150], [-70, 164.5], [-46, 164.5]] }, { name: 'cinema', closed: false, half: 0.8, n: 2, pts: [[-3, -98], [-24, -96], [-48, -97], [-62, -97]] });
  // people standing about, looking at a window or a phone
  const idle = ['idle_looking_around', 'idle_phone_talk_f', 'idle_standing', 'idle_happy', 'idle_breathing', 'idle_weight_shift_f']; let i = 0;
  for (const z of [84, 98.5, 104, 127, 140, 182, 197, 48, 34, 6, -12, 224]) { const [a, b] = widthAt(MAIN_STREET, z), s = i % 2 ? 1 : -1, x = s > 0 ? b - 1.15 : a + 1.15; if (!buildingAt(x, z, 0.4)) stands.push({ x, z, yaw: s * Math.PI / 2 + (i % 3 ? 0 : Math.PI * 0.8), clip: idle[i % idle.length] }); i++; }
  stands.push({ x: -17.6, z: 159.9, yaw: 0.4, clip: 'idle_phone_talk_f' }, { x: -8.4, z: 160.4, yaw: -0.6, clip: 'idle_happy' }, { x: -4.6, z: -96.6, yaw: 2.6, clip: 'idle_standing' });
  void lineX;
  const beach = { heightAt: groundAt, groundAt, waterDepthAt: () => 0, swashAt: () => ({ covered: false }), colliders: [], update() {} };
  return { group, beach, hotels: { userData: { footprints: [], chairs, tables, mall: { walls, solids, lanes, seats, stands, tills, units: units.map((u) => ({ id: u.s.id, x: u.x, z: u.z })) } } } };
}
