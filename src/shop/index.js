import * as THREE from 'three';
import { choices, shopData } from './data.js';
import { addProducts } from './products.js';
import { wood, flooring, wallSurface, poster, signArt, falloff } from './surfaces.js';

export { shopData } from './data.js';
const PI = Math.PI;
const looks = {
  honey: { bulb: 0xffcd87, sky: 0xffedd7, blue: 0xb9d5fa, fill: 1.12, power: 6.5 },
  day: { bulb: 0xffefd0, sky: 0xe7f3ff, blue: 0xfff4dc, fill: 1.7, power: 5 },
  night: { bulb: 0xff9661, sky: 0x8e97ff, blue: 0x9568ff, fill: .68, power: 4.4 },
};

export function disposeShop(group) {
  group.removeFromParent();
  const resources = new Set();
  group.traverse(o => {
    if (o.isInstancedMesh || o.isLight) o.dispose?.();
    if (o.geometry) resources.add(o.geometry);
    if (o.material) for (const m of [].concat(o.material)) {
      resources.add(m);
      if (m.map) resources.add(m.map);
    }
  });
  for (const asset of resources) asset.dispose();
}

// The entrance looks towards -Z, floor at y=0. A caller can rotate or move
// the entire shop via the returned group. Preview lighting is opt-in so
// adding a store to the game never relights the rest of the city.
export function buildShop(scene, data, { studio = false } = {}) {
  const d = shopData(data), look = looks[d.light], group = new THREE.Group();
  group.name = 'shop';
  group.userData.shop = d;
  const finish = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: .68, ...options });
  const brass = finish(0xe5ae63, { metalness: .46, roughness: .31 });
  const black = finish(0x222127, { metalness: .26, roughness: .45 });
  const oak = finish(0xffffff, { map: wood(), roughness: .52 });
  const espresso = finish(0x804d36, { map: oak.map });
  const lamp = new THREE.MeshBasicMaterial({color: look.bulb, toneMapped: false});
  const fall = falloff();
  const cube = new THREE.BoxGeometry(1,1,1), plane = new THREE.PlaneGeometry(1,1);
  const batches = new Map(), slots = [], spills = [];
  function mesh(geo, mat, x, y, z, shadow = true) {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.receiveShadow = o.castShadow = shadow;
    group.add(o);
    return o;
  }
  function box(mat, x, y, z, w, h, depth) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(new THREE.Matrix4().makeScale(w, h, depth).setPosition(x, y, z));
  }
  function panel(mat, x, y, z, w, h, yaw = 0, flat = false, shadow = true) {
    const o = mesh(plane, mat, x, y, z, shadow);
    o.scale.set(w, h, 1);
    o.rotation.set(flat ? -PI/2 : 0, yaw, 0);
    return o;
  }
  function soft(x, y, z, w, h, opacity, flat, color) {
    const mat = new THREE.MeshBasicMaterial({
      map: fall, color: color ?? 0x100b0a, opacity, transparent: true,
      blending: color ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false,
    });
    if (color) spills.push(mat);
    return panel(mat,x,y,z,w,h,0,flat,false);
  }
  function tiled(tex, x, y) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(x,y);
    return tex;
  }

  // A continuous interior with a recessed ceiling, skirting and a real floor.
  const wall = finish(0xffffff, { map: tiled(wallSurface(d.wall, choices.color[d.color][1]), 3, 1.7) });
  panel(wall,0,1.9,0,6.42,3.8);
  const floor = finish(0xffffff, { map: tiled(flooring(d.floor), 3, 4), roughness: .48 });
  panel(floor,0,0,4,6.45,8,0,true);
  panel(finish(0x342c28),0,3.8,4,6.45,8,0,true).rotation.x = PI/2;
  for (let i=0; i<15; i++) box(black,0,3.745,.26+i*.54,6.4,.105,.08);
  for (const side of [-1,1]) {
    panel(wall,side*3.2,1.9,4,8,3.8,-side*PI/2);
    box(espresso,side*3.16,.083,4,.08,.166,8);
    box(espresso,side*3.13,3.56,4,.14,.23,8);
    box(lamp,side*3.08,3.433,4,.025,.02,8);
    for (let i=0; i<2; i++) {
      const z=1.71+i*1.91;
      box(black,side*3.154,1.92,z,.08,1.7,1.3);
      panel(finish(0xffffff,{ map:poster(i ? -side : side) }),side*3.105,1.92,z,1.2,1.6,-side*PI/2);
    }
    // The low listening benches under the prints.
    for (const z of [1.25,3.02]) box(black,side*2.89,.18,z,.44,.36,.075);
    box(oak,side*2.89,.39,2.135,.58,.08,2.14);
    box(finish(0x934328),side*2.89,.505,2.135,.53,.15,2.12);
    soft(side*2.82,.006,2.135,1.3,3.4,.72,true);
  }
  box(espresso,0,3.55,.12,6.4,.25,.24);
  box(brass,0,3.46,.249,6.4,.017,.017);
  // Marquee: warm enamel or illuminated dimensional lettering.
  const sign = new THREE.MeshBasicMaterial({
    map: signArt(d.name, d.sign, d.color === 'oat'), transparent:true, depthWrite:false, toneMapped:false,
  });
  panel(sign,0,2.97,.062,4.35,.816,0,false,false).renderOrder = 3;
  const halo = soft(0,2.95,.018,4.7,1.15,.38,false,look.bulb);
  halo.visible = d.sign === 'glow';

  const frame = d.shelves === 'steel' ? black : oak;
  function products(i,x,y,z,width) {
    const shelf = new THREE.Group();
    shelf.name = 'display-' + i;
    shelf.userData.slot = i;
    shelf.position.set(x,y,z);
    const contact = soft(x,y+.003,z,width*1.12,.46,.72,true);
    contact.visible = d.items[i] !== 'empty';
    slots.push({ shelf, contact, width });
    addProducts(shelf, d.items[i], width, i * 3);
    group.add(shelf);
  }

  // Drawers, pulls, edge trims, under-shelf strips and narrow webs.
  box(black,0,.08,.35,5.96,.16,.58);
  box(espresso,0,.35,.339,6.06,.48,.666);
  for (let i=0; i<9; i++) {
    const x = (i-4)*.67;
    box(oak,x,.35,.684,.655,.446,.038);
    box(brass,x,.442,.718,.128,.024,.034);
  }
  if (d.shelves !== 'float') for (const x of [-3,-1,1,3]) {
    box(frame,x,1.512,.312,.067,1.9,.58);
    box(brass,x,1.512,.61,.017,1.9,.013);
  }
  for (let row=0; row<3; row++) {
    const y = 1.83-row*.6;
    box(frame,0,y-.032,.336,6.095,.064,.66);
    box(brass,0,y-.029,.67,6.09,.009,.01);
    for (let col=0; col<3; col++) {
      const x = 2-col*2;
      const k = row*3 + col;
      box(lamp,x,y+.505,.482,1.82,.015,.024);
      soft(x,y+.33,.008,2.68,.76,.46,false,look.bulb);
      soft(x,y+.074,.012,2.68,.36,.65,false);
      products(k,x,y,.34,1.83);
    }
  }
  box(frame,0,2.403,.313,6.095,.104,.625);
  soft(0,.007,.619,8.2,1.02,.8,true);
  // Centre table with a slatted plinth and a raised, brass-edged oak top.
  const tableZ = 2.5;
  soft(0,.006,tableZ,3.7,1.9,.85,true);
  box(black,0,.081,tableZ,1.99,.16,.66);
  box(espresso,0,.479,tableZ,2.06,.67,.738);
  for (let i=-17; i<=17; i++) box(oak,i*.059,.479,tableZ+.384,.041,.659,.038);
  box(brass,0,.801,tableZ,2.19,.026,.87);
  box(oak,0,.858,tableZ,2.23,.09,.9);
  products(9,0,.903,tableZ,2.13);

  const shade = new THREE.LatheGeometry([[.25,0],[.25,.035],[.215,.045],[.18,.15],[.109,.194],[.056,.205],[.056,.26]].map(([x,y]) => new THREE.Vector2(x,y)),32);
  const disk = new THREE.CylinderGeometry(.246,.246,.014,32);
  for (const side of [-1,1]) {
    const x = side*2.17, z = 1.39;
    box(black,x,3.462,z,.018,.674,.018);
    mesh(shade,black,x,2.9,z,false);
    mesh(disk,lamp,x,2.897,z,false);
    mesh(new THREE.TorusGeometry(.248,.009,6,36),brass,x,2.913,z,false).rotation.x = PI/2;
    soft(x,2.85,z+.05,.78,.51,.24,false,look.bulb);
    soft(x,2.68,.009,1.9,1.83,.26,false,look.bulb);
  }
  for (const [m, list] of batches) {
    const batch = new THREE.InstancedMesh(cube,m,list.length);
    list.forEach((matrix,i) => batch.setMatrixAt(i,matrix));
    batch.castShadow = batch.receiveShadow = m !== lamp;
    group.add(batch);
  }
  if (studio) {
    group.add(new THREE.HemisphereLight(look.sky,0xdeae90,look.fill));
    const sun = new THREE.DirectionalLight(look.blue, d.light === 'day' ? 2.18 : 1.55);
    sun.position.set(-3,5,5);
    sun.target.position.set(0,1,0);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera,{ left:-4.6,right:4.6,top:3.7,bottom:-3.7,near:.1,far:15 });
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias = .012;
    sun.shadow.bias = -.00028;
    group.add(sun, sun.target);
    for (const x of [-2.17,0,2.17]) {
      const light = new THREE.PointLight(look.bulb, look.power,5,2);
      light.position.set(x,2.71,Math.abs(x)>1 ? 1.28 : 1.85);
      group.add(light);
    }
  }
  // Keep GPU buffers and procedural textures between edits. The three shelf
  // structures have different geometry and require a fresh room.
  function repaint(material, map) {
    material.map.dispose();
    material.map = map;
  }
  group.updateShop = value => {
    const next = shopData(value);
    const prev = group.userData.shop;
    if (next.shelves !== prev.shelves) return false;
    const colorChanged = next.color !== prev.color;
    if (colorChanged || next.wall !== prev.wall)
      repaint(wall, tiled(wallSurface(next.wall, choices.color[next.color][1]), 3, 1.7));
    if (next.floor !== prev.floor) repaint(floor, tiled(flooring(next.floor), 3, 4));
    if (next.name !== prev.name || next.sign !== prev.sign || colorChanged) {
      repaint(sign, signArt(next.name, next.sign, next.color === 'oat'));
      halo.visible = next.sign === 'glow';
    }
    if (next.light !== prev.light) {
      const lighting = looks[next.light];
      lamp.color.set(lighting.bulb);
      for (const m of spills) m.color.set(lighting.bulb);
      for (const light of group.children) {
        if (light.isHemisphereLight) {
          light.color.set(lighting.sky);
          light.intensity = lighting.fill;
        } else if (light.isDirectionalLight) {
          light.color.set(lighting.blue);
          light.intensity = next.light === 'day' ? 2.18 : 1.55;
        } else if (light.isPointLight) {
          light.color.set(lighting.bulb);
          light.intensity = lighting.power;
        }
      }
    }
    slots.forEach(({ shelf, contact, width }, i) => {
      if (next.items[i] === prev.items[i]) return;
      for (const mesh of shelf.children.slice()) disposeShop(mesh);
      addProducts(shelf, next.items[i], width, i * 3);
      contact.visible = next.items[i] !== 'empty';
    });
    group.userData.shop = next;
    return true;
  };
  scene.add(group);
  return group;
}
