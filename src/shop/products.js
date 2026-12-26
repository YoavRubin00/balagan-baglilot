// Shelf coordinates in metres, facing +Z. Bake the static shapes into two finishes
// per shelf. There are no shared meshes, materials, textures or random values.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, half = PI / 2;
const ink = 0x171b21, rubber = 0x28272a, ash = 0x535050, brass = 0xeab471, steel = 0xc2c3bd;
const red = 0xc7442c, cream = 0xf5dfb2, ochre = 0xf2ab39, teal = 0x106460, blue = 0x17304a;
const wood = 0x915239, maple = 0xc28452, walnut = 0x5f3526;
const paint = [red, teal, ochre, blue, cream, wood];

// Colours live on the vertices so differently painted objects still batch together.
function parts() {
  const groups = [[], []];
  let frame = new THREE.Matrix4();
  function at(x, y, z, pitch, yaw, roll, draw) {
    const prev = frame;
    const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
    frame = prev.clone().multiply(local.setPosition(x, y, z));
    draw();
    frame = prev;
  }
  function add(g, color, x, y, z, gloss = 0) {
    g.translate(x, y, z).applyMatrix4(frame);
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, c = new THREE.Color(color);
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    groups[gloss].push(g);
  }
  function box(c, x, y, z, w, h, d, bevel = 0, gloss = 0) {
    add(bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d), c, x, y, z, gloss);
  }
  function disc(c, x, y, z, r, depth, gloss = 0, sides = 20) {
    add(new THREE.CylinderGeometry(r, r, depth, sides).rotateX(half), c, x, y, z, gloss);
  }
  function ring(c, x, y, z, ri, ro, start = 0, arc = 2 * PI, gloss = 0) {
    add(new THREE.RingGeometry(ri, ro, Math.max(5, Math.round(32 * arc / (2 * PI))), 1, start, arc), c, x, y, z, gloss);
  }
  function lathe(c, x, y, z, profile, front = false, gloss = 0) {
    const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 24);
    if (front) g.rotateX(half);
    add(g, c, x, y, z, gloss);
  }
  function rod(c, a, b, radius) {
    const delta = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
    const g = new THREE.CylinderGeometry(radius, radius, delta.length(), 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
    add(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1);
  }
  function finish(parent, foliage) {
    groups.forEach((list, gloss) => {
      if (!list.length) return;
      const material = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: gloss ? 0.29 : 0.72, metalness: gloss ? 0.46 : 0,
        side: foliage && !gloss ? THREE.DoubleSide : THREE.FrontSide,
      });
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      for (const g of list) g.dispose();
    });
  }
  return { add, at, box, disc, ring, lathe, rod, finish };
}

function vinyl({ disc, ring }, label) {
  disc(0x10131a, 0, 0, 0, 0.151, 0.003, 1, 32);
  for (const angle of [0.42, PI + 0.42]) ring(0x353b46, 0, 0, 0.002, 0.053, 0.148, angle, 0.33, 1);
  for (let r = 0.065; r < 0.15; r += 0.021) ring(0x282b32, 0, 0, 0.0026, r, r + 0.002);
  disc(label, 0, 0, 0.002, 0.047, 0.0016);
  ring(cream, 0, 0, 0.003, 0.039, 0.041);
  disc(ink, 0, 0, 0.003, 0.004, 0.002, 0, 8);
}

// Four original, wordless sleeve prints, with the disc peeking out behind the jacket.
function records(p, i) {
  const { at, box, ring, disc } = p, k = i % 4;
  box(walnut, 0, 0.014, 0, 0.355, 0.028, 0.21, 0.008);
  box(brass, 0, 0.034, 0.085, 0.327, 0.018, 0.012, 0, 1);
  box(wood, 0, 0.089, -0.03, 0.237, 0.122, 0.026);
  at(-0.053, 0.185, 0.047, -0.18, 0, 0, () => {
    at(0.116, 0, -0.008, 0, 0, 0, () => vinyl(p, paint[i % 6]));
    box([red, cream, blue, teal][k], 0, 0, 0, 0.316, 0.316, 0.01);
    if (k === 0) {
      disc(ochre, 0.03, 0.02, 0.0057, 0.105, 0.001, 0, 32);
      for (let j = 0; j < 7; j++) {
        box(j < 3 ? blue : ink, 0, -0.14 + j * 0.021, 0.007, 0.312, 0.021 - j * 0.0026, 0.001);
      }
      disc(cream, -0.105, 0.097, 0.006, 0.016, 0.001);
    } else if (k === 1) {
      for (let j = 0; j < 5; j++) {
        const r = 0.044 + j * 0.024;
        ring([red, wood, ochre, teal, blue][j], 0, 0, 0.006, r - 0.016, r, j * 0.35, 4.65);
      }
      disc(ink, 0, 0, 0.006, 0.021, 0.001);
    } else if (k === 2) {
      for (let j = 0; j < 5; j++) {
        const x = (j - 2) * 0.053, y = 0.077 * Math.sin(j * 1.5);
        box([teal, cream, red, ochre, cream][j], x, y / 2, 0.006, 0.042, 0.21 - Math.abs(y), 0.001);
      }
      disc(red, 0.106, 0.1, 0.007, 0.022, 0.001);
    } else {
      disc(cream, -0.055, 0.064, 0.006, 0.071, 0.001, 0, 32);
      for (let j = 0; j < 4; j++) {
        const r = 0.15 - j * 0.033;
        ring([blue, red, ochre, wood][j], 0, -0.098, 0.007, r - 0.029, r, 0, PI);
      }
    }
  });
}

function speakers({ box, disc, lathe, ring }, i) {
  const finish = i % 3, h = [0.425, 0.396, 0.448][finish];
  const rim = [wood, maple, walnut][finish], cone = [cream, ink, ochre][finish];
  box(ink, 0, 0.012, 0, 0.224, 0.024, 0.194);
  box(rim, 0, h / 2 + 0.02, 0, 0.28, h, 0.255, 0.012);
  box([ink, cream, rubber][finish], 0, h / 2 + 0.02, 0.128, 0.252, h - 0.024, 0.008, 0.004);
  // Recessed woofer, radiused surround, cone and convex dust cap.
  disc(rubber, 0, 0.166, 0.134, 0.114, 0.005, 0, 32);
  ring(brass, 0, 0.166, 0.138, 0.109, 0.112, 0, 2 * PI, 1);
  lathe(ash, 0, 0.166, 0.138, [[0.104, 0], [0.098, 0.011], [0.091, 0.011], [0.087, 0.005]], true);
  lathe(cone, 0, 0.166, 0.138, [[0.087, 0.005], [0.033, -0.001]], true);
  lathe(ink, 0, 0.166, 0.138, [[0.034, -0.001], [0.026, 0.011], [0, 0.017]], true, 1);
  const y = h - 0.068;
  disc(rubber, 0, y, 0.135, 0.054, 0.009);
  lathe(brass, 0, y, 0.14, [[0.042, 0], [0.04, 0.007], [0.021, 0]], true, 1);
  disc(ink, 0, y, 0.142, 0.021, 0.007);
  for (const side of [-1, 1]) {
    disc(ash, side * 0.087, y, 0.134, 0.023, 0.005);
    disc(0x090c11, side * 0.087, y, 0.137, 0.018, 0.002);
  }
}

function deck(p, i) {
  const { box, at, disc, rod } = p;
  // An inclined shop cradle shows the platter even from a low viewing angle.
  box(ink, 0, 0.017, 0, 0.392, 0.034, 0.327, 0.008);
  box(walnut, 0, 0.129, -0.130, 0.34, 0.197, 0.036);
  at(0, 0.165, -0.019, 0.689, 0, 0, () => {
    box([wood, blue, cream, walnut][i % 4], 0, 0, 0, 0.45, 0.071, 0.36, 0.012);
    box(ash, 0, 0.037, 0, 0.431, 0.005, 0.342, 0, 1);
    at(-0.042, 0.061, 0, -half, 0, 0, () => {
      disc(steel, 0, 0, -0.012, 0.158, 0.021, 1, 32);
      vinyl(p, paint[i % 6]);
      disc(brass, 0, 0, 0.008, 0.005, 0.015, 1, 8);
    });
    at(0.161, 0.063, -0.104, -half, 0, 0, () => disc(ink, 0, 0, 0, 0.035, 0.047));
    rod(steel, [0.164, 0.096, -0.149], [0.15, 0.096, 0.064], 0.005);
    rod(steel, [0.15, 0.096, 0.064], [0.085, 0.082, 0.092], 0.005);
    box(red, 0.084, 0.076, 0.092, 0.028, 0.019, 0.021);
    box(rubber, 0.16, 0.099, -0.133, 0.032, 0.026, 0.035, 0.005);
    for (const x of [0.15, 0.182]) box(brass, x, 0.043, 0.134, 0.024, 0.008, 0.029, 0, 1);
  });
}

function phones({ box, at, add, disc, rod }, i) {
  const trim = [brass, steel, brass][i % 3], pad = [ink, walnut, rubber][i % 3];
  box(wood, 0, 0.013, 0, 0.222, 0.026, 0.171, 0.009);
  rod(trim, [0, 0.025, 0], [0, 0.307, 0], 0.011);
  box(walnut, 0, 0.31, 0, 0.094, 0.026, 0.068, 0.012);
  at(0, 0.218, 0, 0, i % 2 ? -0.64 : 0.64, 0, () => {
    add(new THREE.TorusGeometry(0.114, 0.012, 6, 20, PI).scale(1, 1, 2.1), pad, 0, 0, 0);
    add(new THREE.TorusGeometry(0.134, 0.003, 5, 18, PI), trim, 0, 0, 0, 1);
    for (const s of [-1, 1]) {
      rod(trim, [s * 0.134, 0, 0], [s * 0.13, -0.081, 0], 0.005);
      box(pad, s * 0.121, -0.009, 0, 0.033, 0.031, 0.039, 0.006);
      at(s * 0.091, -0.069, 0, 0, s * half, 0, () => {
        disc(pad, 0, 0, -0.014, 0.069, 0.044);
        disc(trim, 0, 0, 0.016, 0.066, 0.019, 1);
        disc(paint[i % 6], 0, 0, 0.031, 0.06, 0.017, 1);
        disc(trim, 0, 0, 0.044, 0.024, 0.009, 1);
        add(new THREE.TorusGeometry(0.053, 0.016, 7, 18), pad, 0, 0, -0.036);
      });
    }
  });
}

function radio({ box, rod, disc }, i) {
  const tint = [red, teal, maple, cream][i % 4], trim = i % 2 ? steel : brass;
  for (const s of [-1, 1]) {
    box(ink, s * 0.132, 0.009, 0, 0.04, 0.018, 0.097);
    rod(trim, [s * 0.137, 0.23, 0], [s * 0.137, 0.309, 0], 0.008);
  }
  box(walnut, 0, 0.309, 0, 0.295, 0.028, 0.032, 0.013);
  box(tint, 0, 0.132, 0, 0.38, 0.236, 0.159, 0.023);
  box(trim, 0, 0.132, 0.08, 0.351, 0.196, 0.014, 0.006, 1);
  box(rubber, 0, 0.132, 0.087, 0.338, 0.183, 0.004);
  disc(ink, -0.076, 0.13, 0.09, 0.083, 0.003);
  for (let j = 0; j < 13; j++) box(cream, -0.076, 0.052 + j * 0.013, 0.095, 0.174, 0.006, 0.007);
  box(cream, 0.093, 0.179, 0.091, 0.127, 0.061, 0.006);
  for (let j = 0; j < 13; j++) box(wood, 0.041 + j * 0.0085, 0.181, 0.095, 0.002, j % 3 ? 0.015 : 0.029, 0.002);
  box(red, 0.063 + (i % 5) * 0.014, 0.179, 0.097, 0.004, 0.054, 0.003);
  for (const x of [0.061, 0.126]) {
    disc(trim, x, 0.093, 0.098, 0.028, 0.019, 1);
    disc(cream, x, 0.093, 0.108, 0.022, 0.007);
    box(ink, x, 0.108, 0.112, 0.002, 0.011, 0.002);
  }
}

function plant({ lathe, at, add, rod }, i) {
  const c = [teal, cream, red, ochre][i % 4], h = 0.121 + (i % 3) * 0.014;
  lathe(c, 0, 0, 0, [[0.068, 0], [0.081, 0.02], [0.094, h - 0.013], [0.098, h], [0.084, h]], false, 1);
  lathe(brass, 0, 0, 0, [[0.098, h - 0.009], [0.098, h - 0.002]], false, 1);
  lathe(0x352217, 0, 0, 0, [[0.086, h - 0.006], [0, h - 0.006]]);
  // Staggered waxy leaves on stems. A folded blade catches light down the spine.
  for (let j = 0; j < 15; j++) {
    const a = j / 15, t = h + 0.041 + 0.158 * a, spread = 0.086 - 0.06 * a;
    at(0, 0, 0, 0, j * 2.4 + i, 0, () => {
      rod(0x426745, [0, h - 0.01, 0], [0, t, spread], 0.0025);
      const vertices = [], indices = [];
      for (let k = 0; k <= 5; k++) {
        const u = k / 5, bulge = Math.sin(u * PI), w = 0.001 + 0.035 * bulge;
        const y = t + u * (0.12 * a - 0.052 * (1 - a)) + 0.036 * bulge, z = spread + u * 0.104;
        vertices.push(-w, y, z, 0, y + 0.012 * bulge, z, w, y, z);
        for (const b of [k * 3, k * 3 + 1]) if (k < 5) {
          indices.push(b, b + 3, b + 1, b + 1, b + 3, b + 4);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      add(g, [0x2c774f, 0x42875b, 0x306446, 0x709741][j % 4], 0, 0, 0);
    });
  }
}

const catalog = {
  records: [records, 0.46], speakers: [speakers, 0.31], deck: [deck, 0.48],
  phones: [phones, 0.34], radio: [radio, 0.415], plant: [plant, 0.405],
};

export function addProducts(parent, id, width, variant = 0) {
  if (!Object.hasOwn(catalog, id) || !Number.isFinite(width)) return;
  const [draw, size] = catalog[id], p = parts();
  const n = Math.floor(width / size), offset = Math.abs(Math.trunc(variant)) || 0;
  for (let j = 0; j < n; j++) {
    const x = width * ((j + 0.5) / n - 0.5), i = j + offset;
    const yaw = id === 'radio' || id === 'speakers' ? -Math.sign(x) * 0.095 : 0;
    p.at(x, 0, 0, 0, yaw, 0, () => {
      if (id === 'deck' && j % 2) records(p, i);
      else draw(p, id === 'speakers' ? Math.floor(j / 2) + offset : i);
    });
  }
  p.finish(parent, id === 'plant');
}
