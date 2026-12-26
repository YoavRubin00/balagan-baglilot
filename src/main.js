import * as THREE from 'three';
import { createSky } from './sky.js';
import { createPost } from './renderer/post.js';
import { createDynProps } from './world/props-dyn.js';
import { buildCarsGlb, preloadCars, mirrorHide } from './world/cars-glb.js'; // Blender-modelled cars (procedural fallback)
import { Walker } from './player/walker.js';
import { buildSite } from './world/site/index.js';
import { looseThings } from './world/site/props.js';
import { BUILDING_BOXES } from './world/site/plan.js';
import { EYE_HEIGHT, CURB_HEIGHT, SPAWN } from './world/layout.js';
import { updateLod } from './world/lod.js'; // DISTRICT: per-block distance culling
import { createAudio } from './audio/index.js'; // SOUND agent: synthesized spatial audio
import { preloadPeople } from './world/mixamo.js'; // PEOPLE: Mixamo characters, clip library, skates
import { buildCrowd } from './world/crowd.js'; // PEOPLE: walkers, joggers, skaters, sitters, drivers
import { QUALITY, IS_TOUCH, gameCanvas } from './quality.js';
import { createPad } from './player/pad.js';
import { createTouchControls } from './player/touch.js';
import { createAvatar } from './player/avatar.js';
import { createFootCamera, TP } from './player/foot-camera.js';
import { loadViewPref, saveViewPref } from './player/view-pref.js';
import { createGame } from './game/index.js';
import { loadMe, lookOf } from './game/look.js';
import { createVehicles } from './vehicles/index.js';
import { createFastTravel } from './player/fasttravel.js';
import { buildTraffic } from './world/traffic.js'; // TRAFFIC: cars cruising the drive, crosswalks, the 11 ST signal
import { createExitDrivers } from './world/exit-driver.js';
import { createMinimap } from './ui/minimap.js';
import { createBigMap } from './ui/bigmap.js';
import { createRadioUi } from './ui/radio-ui.js';
import { createStart } from './ui/start.js';
import { releaseGeometryAfterUpload, releaseCanvasesAfterUpload } from './renderer/memory.js';
import { edgeDistance, softDistance, extentBounds, EDGE_SOFT } from './world/extent.js';
import { createGpuTimer } from './renderer/gpu-timer.js';
import { createStepper } from './capture/stepper.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') === '1';
// ?capture=1 (tools/record-demo-day.mjs): frame-stepped, offline audio, an autopilot and a
// cinematic camera play the demo day mission; ?fps= the frame rate, ?seconds= the audio length
const CAPTURE = !SHOT && params.get('capture') === '1';
const CAPTURE_FPS = Math.max(1, parseInt(params.get('fps') ?? '60', 10) || 60);
const FROZEN_TIME = 12.0;

preloadCars();
const peopleLoad = preloadPeople();
const renderer = new THREE.WebGLRenderer({ canvas: gameCanvas, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
renderer.debug.checkShaderErrors = location.search.includes('debug');   // (asking the driver for its log stalls the load)
// render scale: the tier's base scale, stepped down / up by the dynamic resolution below.
// The base pixel ratio respects both the tier's DPR cap and its pixel budget, so a 4K or
// high-DPI screen renders about as many pixels as a 1080p one.
const baseDpr = () => Math.max(0.5, Math.min(window.devicePixelRatio, QUALITY.maxDpr,
  Math.sqrt(QUALITY.maxPixels / (window.innerWidth * window.innerHeight))));
let renderScale = QUALITY.renderScale;
// the first frames start at half resolution and ramp up, so the first (heaviest) GPU
// submissions stay small
let startScale = SHOT || CAPTURE ? 1 : 0.5;
const pixelRatio = () => baseDpr() * renderScale * startScale;
renderer.setPixelRatio(pixelRatio());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const TONE = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping };
renderer.toneMapping = TONE[params.get('tm')] ?? THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = parseFloat(params.get('exp') ?? '0.62');
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // static casters; set needsUpdate when something moves
renderer.info.autoReset = false;
document.body.appendChild(renderer.domElement);

// A lost WebGL context (the driver reset after a GPU timeout, or memory pressure): stop
// drawing, say so, and reload once at a lighter tier. ?gpureset marks that reload, so a
// second loss shows a manual button instead of looping.
const LIGHTER = { high: 'medium', medium: 'low', low: 'low' };
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  renderer.setAnimationLoop(null);
  window.__contextLost = true;
  const again = params.has('gpureset');
  const next = new URL(location.href);
  next.searchParams.set('quality', LIGHTER[QUALITY.tier]);
  next.searchParams.set('gpureset', '1');
  next.searchParams.delete('ultra');
  const box = document.createElement('div');
  box.id = 'gpu-reset';
  box.innerHTML = again
    ? '<p>המסך נתקע שוב.</p><p class="sub">כנראה שהמכשיר צריך גרסה קלה יותר.</p><button type="button">לטעון בגרסה קלה</button>'
    : '<p>המסך נתקע לרגע. טוענים מחדש בגרסה קלה יותר…</p>';
  document.body.appendChild(box);
  document.getElementById('loader')?.remove();
  document.body.classList.remove('loading');
  document.getElementById('start')?.remove();
  if (again) {
    next.searchParams.set('quality', 'low');
    box.querySelector('button').addEventListener('click', () => location.replace(next));
  } else if (!SHOT) setTimeout(() => location.replace(next), 1800);
}, false);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 30000);

// LOADER hook: report a build phase to the loading screen (index.html) and, outside ?shot mode,
// yield one painted frame so it can repaint between the synchronous build steps.
const bootTimes = window.__bootTimes = [];
const bootMark = (label) => bootTimes.push([label, Math.round(performance.now())]);
let lastPaint = 0;
const nextFrame = (force = false) => {
  if (SHOT || (!force && performance.now() - lastPaint < 12)) return;
  return new Promise((r) => {
    const done = () => { lastPaint = performance.now(); r(); };
    const frame = requestAnimationFrame(() => { clearTimeout(t); setTimeout(done, 0); });
    const t = setTimeout(() => { cancelAnimationFrame(frame); done(); }, 120);
  });
};
const loadStep = (fraction, label) => {
  bootMark(label);
  window.__loadProgress?.(fraction, label);
  return nextFrame();
};

// Sun shadow re-renders redraw every caster in the shadow box, so all requests (the viewer
// moving the box, LOD changes, a ridden vehicle) are coalesced to at most 5 per second.
const SHADOW_GAP = 0.2;
let shadowWanted = true, shadowAt = -Infinity;
const requestShadow = () => { shadowWanted = true; };

// The convolution shader for the sky and car reflections is expensive to
// link on a cold driver. Queue those links before decoding the models. r186's
// public compileCubemapShader only covers conversion, not the GGX filter.
// Only the 1×1 target gets GPU storage. No reflections are drawn here.
function precompileReflections() {
  const proto = THREE.PMREMGenerator.prototype;
  if (THREE.REVISION !== '186' || !proto._setSize || !proto._allocateTargets ||
      !renderer.extensions.has('KHR_parallel_shader_compile')) return () => {};
  const generators = [];
  const scratch = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  renderer.setRenderTarget(scratch);
  try {
    for (const size of new Set([256, { high: 256, medium: 128, low: 64 }[QUALITY.tier]])) {
      const gen = new THREE.PMREMGenerator(renderer);
      generators.push(gen);
      gen._setSize(size);
      gen._allocateTargets().dispose();
      const plane = gen._lodMeshes?.[1];
      if (!plane || !gen._ggxMaterial) continue;
      plane.material = gen._ggxMaterial;
      renderer.compile(plane, camera);
    }
  } finally { renderer.setRenderTarget(null); scratch.dispose(); }
  return () => { for (const gen of generators) gen.dispose(); generators.length = 0; };
}
const releaseFilters = precompileReflections();
await loadStep(0.1, 'מדליקים את השמש…'); // LOADER
// Site geometry and sign canvases don't touch the renderer. Build them while
// the driver links the sky program. Both must finish before the car probe.
const skyLoad = createSky(renderer, scene, { requestShadow }).then(s => { bootMark('sky'); return s; });
await loadStep(0.2, 'בונים את המתחם…'); // LOADER
const [sky, { beach, hotels }] = await Promise.all([skyLoad, buildSite(scene, nextFrame)]);
const post = createPost(renderer, scene, camera, {
  ...(params.has('bloom') ? { bloomStrength: parseFloat(params.get('bloom')) } : {}),
  samples: QUALITY.msaa, bloom: QUALITY.bloom, fxaa: QUALITY.fxaa,
});

// Queue each group once, while the CPU is still assembling the next group.
// Compile against the game's actual lights and target, including hidden LODs.
const direct = params.has('nopost');
const target = direct ? null : post.composer.readBuffer;
const programs = [], variants = new Set();
function queuePrograms() {
  const batch = new Set();
  scene.traverse((o) => {
    if (!o.material) return;
    // These bodies are culled by the crowd system. Three still skins every
    // vertex of each clone just to obtain a centre for opaque draw sorting.
    // The shared bind geometry already gives us that centre. Leave the
    // transparent projected shadows and any actually culled meshes alone.
    if (o.isSkinnedMesh && !o.frustumCulled && !o.boundingSphere && !o.material.transparent) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      o.boundingSphere = o.geometry.boundingSphere.clone();
    }
    for (const m of [].concat(o.material)) {
      const key = `${m.id}|${o.isInstancedMesh ? 'i' : ''}${o.isBatchedMesh ? 'b' : ''}${o.isSkinnedMesh ? 's' : ''}${o.receiveShadow ? 'r' : ''}${o.instanceColor ? 'c' : ''}`;
      if (!variants.has(key)) { variants.add(key); batch.add(o); }
    }
  });
  if (!batch.size) return;
  // Only the target scene contributes lights.
  const objects = { traverse(fn) { batch.forEach(fn); }, traverseVisible() {} };
  renderer.setRenderTarget(target);
  try { programs.push(renderer.compileAsync(objects, camera, scene)); }
  finally { renderer.setRenderTarget(null); }
  bootMark(`compile ${batch.size} variants`);
}
queuePrograms();
await loadStep(0.55, 'מחנים את הרכבים…'); // LOADER
const cars = await buildCarsGlb(scene, renderer);
releaseFilters();
const traffic = buildTraffic(scene, { kit: cars.traffic, shot: SHOT });
window.__traffic = traffic;
queuePrograms();
await loadStep(0.72, 'פותחים את החנויות…'); // LOADER

// --- walking: buildings, cars, counters and planters are boxes; posts, trees and people are circles
const things = hotels.userData.mall;
const walkWorld = {
  heightAt: beach.heightAt,
  // (the drivable hero car collides as the vehicle's moving circles instead of its box)
  boxes: [...BUILDING_BOXES.map((b) => ({ min: { x: b.x0, y: -5, z: b.z0 }, max: { x: b.x1, y: b.h, z: b.z1 } })), ...cars.colliders.filter((c) => !(c.hero && cars.drive && !SHOT)), ...things.walls],
  circles: [...things.solids],
  bounds: { ...extentBounds(QUALITY.tier), soft: EDGE_SOFT.walker },
  inside: (x, z) => edgeDistance(x, z, QUALITY.tier) >= 0, softDistance: (x, z) => softDistance(x, z, QUALITY.tier), softWidth: EDGE_SOFT.walker,
};
// things a car sends flying: cones, bins, shopping trolleys
const dynProps = SHOT ? null : createDynProps(scene, { ...looseThings(), groundAt: (x, z) => beach.groundAt(x, z), requestShadow });
if (dynProps) walkWorld.circles.push(...dynProps.colliders);
window.__props = dynProps;
const controls = new Walker(camera, renderer.domElement, walkWorld);
controls.set(SPAWN.x, CURB_HEIGHT + EYE_HEIGHT, SPAWN.z, SPAWN.heading, 2);
window.__walker = controls;
window.__cars = cars;
window.__mirrorHide = mirrorHide;

// --- SOUND hook: audio starts on the click-to-start gesture; never in ?shot mode ---
const audio = createAudio({ voices: QUALITY.audioVoices, offline: CAPTURE ? { seconds: parseFloat(params.get('seconds') ?? '80') || 80, sampleRate: 48000 } : null });
window.__audio = audio;
audio.setAutoSteps(false);   // the walker drives the footsteps

// --- PEOPLE hook: Mixamo passers-by (the procedural figures if the models don't load);
// their circle colliders move with them ---
await nextFrame();
const peopleAssets = await peopleLoad;
const people = buildCrowd(scene, peopleAssets, { beach, hotels, walker: controls, shot: SHOT, mode: params.get('people'), getCars: () => traffic.cars });
walkWorld.circles.push(...people.colliders, ...traffic.colliders);
window.__people = people;
// a traffic car's driver getting out when the player takes the car
const exitDrivers = createExitDrivers(scene, { heightAt: (x, z) => beach.groundAt(x, z) });
walkWorld.circles.push(...exitDrivers.colliders);
window.__exitDrivers = exitDrivers;
// --- on foot: first or third person (C / V, the touch camera button; kept across reloads)
const footView = { mode: SHOT ? 'fp' : CAPTURE ? 'tp' : loadViewPref('foot') };
let avatar = null, footCam = null;

// --- rideable beach cruiser, lifeguard ATV and the drivable convertible (E); parked colliders block the walker
await nextFrame();
const vehicles = createVehicles(scene, {
  footView: () => footView.mode,
  onFootToggle: () => setFootView(footView.mode === 'tp' ? 'fp' : 'tp'),
  onMount: (e, door, fromTp) => avatar?.enter(e, door, fromTp),
  onDismount: (e, fromTp) => {
    avatar?.exit(e, fromTp);
    if (fromTp && footCam) { footCam.snap(); footCam.blendFrom(camera, 0.8); }
  },
  walker: controls, camera, beach, audio, renderer, shot: SHOT && !params.has('vehicles'),   // ?shot=1&vehicles: show them for close-ups
  staticBoxes: walkWorld.boxes, staticCircles: walkWorld.circles.filter((c) => !people.colliders.includes(c) && !exitDrivers.colliders.includes(c) && !traffic.colliders.includes(c) && !c.knock),
  dynamicCircles: [...people.colliders, ...traffic.colliders, ...exitDrivers.colliders, ...(dynProps?.colliders ?? [])],
  props: dynProps,
  onDriverOut: (info, car, door, face) => exitDrivers.start(info, car, door, face),
  requestShadow,
  getTouch: () => touch,
  car: cars.drive ?? null,
  // open world: the parked fleet is drivable (enter at a door), the player's body seated in it
  fleet: cars.fleet ?? null, kit: cars.traffic ?? null, traffic,
  seatPlayer: (view) => people.seatPlayer?.(view),
});
walkWorld.circles.push(...vehicles.colliders);
window.__vehicles = vehicles;
// the third-person camera (its arm stops at the static colliders and the cars standing near)
// and the player's body (the seated driver's character); none in the ?shot harness
const camCircles = [];
function nearCarCircles() {
  camCircles.length = 0;
  const px = controls.pos.x, pz = controls.pos.y;
  for (const e of vehicles.list) {
    if (e.kind !== 'car' || e.v.ridden || Math.abs(e.v.x - px) > 10 || Math.abs(e.v.z - pz) > 10) continue;
    for (const c of e.v.circlesWorld) camCircles.push(c);
  }
  for (const c of traffic.colliders) if (c.r > 0.3 && Math.abs(c.x - px) < 10 && Math.abs(c.z - pz) < 10) camCircles.push(c);
}
footCam = createFootCamera({ grid: vehicles.world.grid, groundAt: beach.groundAt, extra: () => camCircles });
const me = loadMe();   // the player's name and look (game/look.js)
const makeAvatar = (look) => (!SHOT && peopleAssets ? createAvatar(scene, peopleAssets, { walker: controls, groundAt: beach.groundAt, waterDepthAt: beach.waterDepthAt, doorsOf: (e) => vehicles.doorsOf(e), look }) : null);
avatar = makeAvatar(me.look);
function setLook(look) {
  if (!avatar || !peopleAssets) return; me.look = look; avatar.dispose(); avatar = window.__avatar = makeAvatar(look); people.setLook?.(lookOf(look, peopleAssets.chars), cars); game?.bindAvatar(avatar);
}
window.__setLook = setLook;
function footPitchLimits() {
  const tp = footView.mode === 'tp';
  controls.pitchMin = tp ? TP.pitchMin : -1.48;
  controls.pitchMax = tp ? TP.pitchMax : 1.48;
  controls.pitch = THREE.MathUtils.clamp(controls.pitch, controls.pitchMin, controls.pitchMax);
}
function setFootView(mode) {
  if (SHOT || mode === footView.mode) return;
  if (!vehicles.riding) footCam.blendFrom(camera, 0.4);
  if (mode === 'tp') footCam.snap();
  footView.mode = mode;
  saveViewPref('foot', mode);
  footPitchLimits();
}
footPitchLimits();
window.__footView = { get mode() { return footView.mode; }, set: setFootView, toggle: () => vehicles.toggleView() };
window.__footCam = footCam;
window.__avatar = avatar;
// FASTTRAVEL: 1-0 (touch: the pin button) jump to ten places; on foot the body and the camera snap there
const fastTravel = createFastTravel({ walker: controls, vehicles, shot: SHOT, onArrive: ({ riding }) => { if (!riding) { avatar?.exit(null, false); footCam.snap(); footCam.blendFrom(camera, 0.01); } requestShadow(); } });
window.__fastTravel = fastTravel;
// the art-deco minimap (N hides it, Shift+N north up): you and the saved car
const _mmDir = new THREE.Vector3();
const seen = {
  getPose: () => {
    camera.getWorldDirection(_mmDir);
    const foot = !vehicles.riding;   // (the body, not the third-person camera behind it)
    return { x: foot ? controls.pos.x : camera.position.x, z: foot ? controls.pos.y : camera.position.z, heading: Math.atan2(_mmDir.x, -_mmDir.z) };
  },
  getGoal: () => game?.missions.target ?? null, getOthers: () => game?.online.on() ?? [],
  getRoute: () => game?.route.path ?? null, getZone: () => game?.law.zone ?? null, getFoes: () => game?.law.foes ?? [],
};
const minimap = createMinimap({
  shot: SHOT, ...seen, getSpeed: () => (vehicles.riding ? Math.abs(vehicles.current?.lon ?? 0) : 0), onTap: () => bigmap?.show(),
  getSaved: () => { const e = vehicles.saved; return e && e !== vehicles.currentEntry ? { x: e.v.x, z: e.v.z } : null; },
});
window.__minimap = minimap;
// the big map: M, or a tap on the small one. The world nearly stands still while it is open
const bigmap = SHOT ? null : createBigMap({ ...seen, getTask: () => game?.missions.text ?? '', onOpen: () => { controls.active = false; controls.keys.clear(); touch?.setEnabled(false); if (game) game.halt = true; if (controls.locked) document.exitPointerLock?.(); }, onClose: () => { if (game) game.halt = false; if (start?.open) return; controls.active = true; if (touch) touch.setEnabled(true); else if (start) controls.lock(); } });
window.__bigmap = bigmap;
window.__mall = hotels.userData.mall;
// the car radio: Q (touch: the radio button) steps Off -> three stations -> Off while in a car
const radioUi = createRadioUi({ shot: SHOT });
const radioNext = () => {
  if (vehicles.currentEntry?.kind !== 'car') return;
  const i = audio.radio.next();
  radioUi.show(audio.radio.name, i);
};
addEventListener('keydown', (ev) => { if (ev.code === 'KeyQ' && !ev.repeat && !SHOT && vehicles.riding) radioNext(); });
window.__radio = { next: radioNext, get station() { return audio.radio.station; }, get name() { return audio.radio.name; }, ui: radioUi };
// what the hero's rear-view mirror draws besides the cars (world/cars-glb.js)
const MIRRORED = new Set(['site', 'parked-paint', 'parked-dark', 'parked-trim', 'parked-tyre']);
for (const o of scene.children) if (MIRRORED.has(o.name) || o.material?.name === 'Sky') o.userData.mirror = true;
people.setVehicles?.(vehicles);          // people step round the player's bike / ATV / car
// THE GAME: weapons, inspectors, money, what people do and say about it (src/game)
const game = SHOT || !people.reactTo ? null : createGame({ scene, camera, renderer, walker: controls, people, vehicles, traffic, avatar, assets: peopleAssets, tills: hotels.userData.mall?.tills ?? [], TP, walkWorld, beach, audio, touch: () => touch, capture: CAPTURE, params });
if (game) game.needThird = () => setFootView('tp');
window.__game = game;
if (peopleAssets) people.setLook?.(lookOf(me.look, peopleAssets.chars), cars);
people.attachDrivers?.(traffic, cars);   // seated drivers in the traffic, the player's body at the wheel
queuePrograms(); // link the character shaders while the UI and audio are set up

// TRAFFIC inputs: pedestrians (who have right of way on the crosswalks) and obstacles in
// the lanes (the player on foot, every ride vehicle, the cyclist)
function trafficPeds() {
  const out = [];
  if (!vehicles.riding) out.push({ x: controls.pos.x, z: controls.pos.y });
  if (people.peds) out.push(...people.peds());
  else for (const p of Object.values(people.people ?? {})) if (p.visible && p.name !== 'cyclist') out.push({ x: p.x, z: p.z });
  return out;
}
function trafficObstacles() {
  const out = [];
  // (with velocities, so the cars brake for where things will be; `player` for the startle beep)
  if (!vehicles.riding) out.push({ x: controls.pos.x, z: controls.pos.y, r: 0.35, v: 0, vx: controls.vel?.x ?? 0, vz: controls.vel?.y ?? 0, player: true });
  for (const e of vehicles.list) {
    const v = e.v, moving = v.ridden && Math.hypot(v.vx, v.vz) > 0.3;
    for (const c of v.circlesWorld) out.push({ x: c.x, z: c.z, r: c.r, v: v.ridden ? Math.max(0, v.lon) : 0, vx: moving ? v.vx : 0, vz: moving ? v.vz : 0, player: !!v.ridden });
  }
  for (const p of Object.values(people.people ?? {})) if (p.name === 'cyclist' && p.state === 'ride') out.push({ x: p.x, z: p.z, r: 0.5, v: p.speed });
  exitDrivers.obstacles(out);
  return out;
}

const stepLog = [];
window.__stepLog = stepLog;
controls.onStep = ({ x, z, feetY, speed, land }) => {
  const surface = audio.surfaceAt(x, z);
  stepLog.push({ x: +x.toFixed(2), z: +z.toFixed(2), y: +feetY.toFixed(2), surface, land });
  if (stepLog.length > 400) stepLog.shift();
  audio.footstep(surface, { gain: land ? 1.3 : Math.min(1.25, 0.8 + speed * 0.1) });   // a jump lands a little harder
};

// UI: the start panel (also the pause menu), the touch controls, and joining the others
const hud = document.getElementById('hud');
const note = document.getElementById('note');
const say = (t) => { note.textContent = t; note.classList.add('show'); clearTimeout(say.t); say.t = setTimeout(() => note.classList.remove('show'), 3200); };
let touch = null, start = null;
function begin() {
  audio.start();
  game?.start();
  controls.active = true;
}
function enableTouch() {
  if (touch || SHOT) return;
  touch = createTouchControls(controls, { audio, game: () => game, onRide: () => vehicles.toggle(), onCamera: () => vehicles.toggleView(), onRadio: () => radioNext(), onMenu: () => pause() });
  window.__touch = touch;
  if (controls.active && !controls.locked) touch.setEnabled(true);
}
// a controller: read once a frame, before the walker and the cars
const pad = SHOT || CAPTURE ? null : createPad(controls, { vehicles, game: () => game, onMenu: () => pause(), onRadio: () => radioNext(), onCamera: () => vehicles.toggleView() });
function pause() {
  if (!start || start.open) return; bigmap?.show(false);
  controls.active = false; controls.keys.clear(); touch?.setEnabled(false); if (game) game.paused = true;
  if (controls.locked) document.exitPointerLock?.();
  start.show('pause');
}
function resume() {
  camera.clearViewOffset(); if (game) game.paused = false; begin();
  if (vehicles.riding) requestShadow(); else { footCam.snap(); footCam.blendFrom(camera, 0.7); }
  if (touch) touch.setEnabled(true); else controls.lock();
}
if (!SHOT) {
  if (IS_TOUCH) enableTouch();
  else addEventListener('touchstart', enableTouch, { once: true, passive: true, capture: true });
  const room = /^[a-z0-9-]{3,16}$/.test(params.get('w') ?? '') ? params.get('w') : '';
  if (params.has('autostart') || CAPTURE) {
    // testing and filming: straight in, no pointer lock (&join: with the others)
    begin();
    touch?.setEnabled(true);
    if (params.has('join')) game?.online.start({ name: params.get('name') ?? '', look: me.look, room, fixed: !!room, invited: !!room });
  } else {
    start = window.__start = createStart({
      me, room, audio, onLook: setLook,
      onEnter: (o, first) => { game?.online.start({ ...o, fixed: !!o.room, invited: !!room && o.room === room }); resume(); if (first) say(touch ? 'גוררים כדי להסתכל מסביב' : 'לתנועה לחצו על החצים או על WASD'); },
      onResume: resume,
    });
    if (game) { game.onCount = (n) => start.setCount(n); game.onStatus = (s) => start.setStatus(s); }
    start.onMenu = pause; start.show('start');
    controls.onLockChange = (locked) => { if (locked) controls.active = true; else if (!start.open && !bigmap?.open && !controls.dragLook && !touch?.enabled) pause(); };
    controls.onLockError = ({ dragLook }) => { controls.active = true; if (dragLook) say('גוררים עם העכבר כדי להסתכל'); };
    // (the browser may refuse the lock once: a click on the scene asks again)
    renderer.domElement.addEventListener('click', () => { if (!start.open && !controls.locked && !controls.dragLook && !touch?.enabled) controls.lock(); });
  }
  window.addEventListener('keydown', (e) => {
    if (start?.open || e.repeat) return;
    if (e.code === 'KeyM' && (controls.active || bigmap?.open)) return bigmap?.show(); if (bigmap?.open) { if (e.code === 'Escape') bigmap.show(false); return; }
    if (e.code === 'KeyU') {
      const mute = !audio.muted && audio.running;
      if (!mute) audio.start();
      audio.setMuted(mute);
      say(mute ? 'בלי קול' : 'עם קול');
    }
    if (e.code === 'Escape' && !controls.locked) pause();
  });
  if (params.has('hud')) hud.classList.remove('hidden');
}
// A tall screen sees too little to the sides at the camera's own angle, so the angle is opened up there. The modules
// that set camera.fov keep reading their own value; only the matrix is wider.
const wide = (own) => (camera.aspect >= 1 ? own : Math.min(own * 1.5, Math.max(own, 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(own * 0.8) / 2) / camera.aspect) * 180 / Math.PI)));
const fitPortrait = () => { if (camera.aspect >= 1) return; const own = camera.fov; camera.fov = wide(own); camera.updateProjectionMatrix(); camera.fov = own; };
const viewportSize = new THREE.Vector2();
function onResize() {
  const w = window.innerWidth, h = window.innerHeight, ratio = pixelRatio();
  if (!w || !h) return;
  renderer.getSize(viewportSize);
  // setPixelRatio already resizes the backing buffers. Don't clear the
  // canvas and reallocate the post-processing chain twice during warmup.
  if (ratio !== renderer.getPixelRatio()) {
    renderer.setPixelRatio(ratio);
    post.setPixelRatio(ratio);
  }
  if (viewportSize.x !== w || viewportSize.y !== h) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    post.setSize(w, h);
  }
}
window.addEventListener('resize', onResize);
// mobile: the new size can settle a little after the rotation event
window.addEventListener('orientationchange', () => { onResize(); setTimeout(onResize, 350); });
window.visualViewport?.addEventListener('resize', () => {
  if (renderer.domElement.width !== Math.floor(window.innerWidth * renderer.getPixelRatio())) onResize();
});

// Dynamic resolution: if frames average over ~22 ms (under ~45 fps) for 2 s, step the
// render scale down (to 0.6 at least); step back up after a long calm stretch. A scale
// that had to be abandoned is not retried for a while (and longer each time), so it
// never oscillates. Off in ?shot mode and with ?dynres=0.
const DYN = {
  on: !SHOT && !CAPTURE && params.get('dynres') !== '0',
  min: 0.6, max: QUALITY.renderScale, step: 0.1,
  acc: 0, n: 0, slow: 0, fast: 0, hold: IS_TOUCH ? 3 : 1.5, clock: 0,
  failed: new Map(),   // scale -> { until, backoff }: scales that proved too heavy
};
const scaleKey = (s) => Math.round(s * 100);
function setRenderScale(s) {
  renderScale = Math.round(s * 100) / 100;
  onResize();
}
function dynamicResolution(rawDt) {
  if (!DYN.on || document.hidden) return;
  DYN.clock += rawDt;
  if (DYN.hold > 0) { DYN.hold -= rawDt; return; }       // settle after start / a change
  if (rawDt > 0.25) return;                              // a hitch (tab switch, GC), not load
  DYN.acc += rawDt; DYN.n++;
  if (DYN.acc < 0.5) return;
  const avg = DYN.acc / DYN.n;                           // mean frame time over ~0.5 s
  DYN.acc = 0; DYN.n = 0;
  DYN.slow = avg > 0.022 ? DYN.slow + 0.5 : 0;
  DYN.fast = avg < 0.0185 ? DYN.fast + 0.5 : 0;
  if (DYN.slow >= (IS_TOUCH ? 2 : 1) && renderScale > DYN.min + 1e-3) {
    // the scale we just left was too heavy: don't retry it for a while (longer each time)
    const f = DYN.failed.get(scaleKey(renderScale));
    const backoff = f ? Math.min(f.backoff * 2, 300) : 15;
    DYN.failed.set(scaleKey(renderScale), { until: DYN.clock + backoff, backoff });
    DYN.slow = DYN.fast = 0; DYN.hold = 1.5;
    setRenderScale(Math.max(DYN.min, renderScale - DYN.step));
  } else if (DYN.fast >= 4 && renderScale < DYN.max - 1e-3) {
    const next = Math.min(DYN.max, renderScale + DYN.step / 2);
    if (DYN.clock > (DYN.failed.get(scaleKey(next))?.until ?? 0)) {
      DYN.slow = DYN.fast = 0; DYN.hold = 2;
      setRenderScale(next);
    }
  }
}
// GPU time guard: the CPU-side frame time above can't see a GPU that is falling behind
// until the driver resets it. Where the timer extension exists, a single frame over 250 ms
// or three in a row over 50 ms step the render scale and the sun shadow map down at once.
const gpuTimer = SHOT || CAPTURE || params.get('gpuguard') === '0' ? null : createGpuTimer(renderer.getContext());
const GUARD = { n: 0, worst: 0, last: 0, slow: 0, since: 10, drops: [], fake: [] };
function gpuGuard() {
  if (!gpuTimer) return;
  const results = gpuTimer.poll();
  while (GUARD.fake.length) results.push({ ms: GUARD.fake.shift(), tag: frames });
  for (const { ms, tag } of results) {
    GUARD.n++; GUARD.last = ms; GUARD.worst = Math.max(GUARD.worst, ms);
    if (tag < GUARD.since) continue;   // the first frames, or drawn before the last step down
    GUARD.slow = ms > 50 ? GUARD.slow + 1 : 0;
    if (ms <= 250 && GUARD.slow < 3) continue;
    GUARD.slow = 0;
    GUARD.since = frames + 1;
    if (renderScale > DYN.min + 1e-3) {
      const f = DYN.failed.get(scaleKey(renderScale));
      const backoff = f ? Math.min(f.backoff * 2, 600) : 60;
      DYN.failed.set(scaleKey(renderScale), { until: DYN.clock + backoff, backoff });
      DYN.slow = DYN.fast = 0; DYN.hold = 2;
      setRenderScale(Math.max(DYN.min, renderScale - DYN.step));
    }
    sky.lowerShadow();
    GUARD.drops.push({ frame: frames, ms: Math.round(ms), scale: renderScale, shadowMap: sky.sun.shadow.mapSize.x });
  }
}
window.__gpuGuard = () => ({
  timer: !!gpuTimer, samples: GUARD.n, worstMs: +GUARD.worst.toFixed(2), lastMs: +GUARD.last.toFixed(2),
  drops: GUARD.drops, shadowMap: sky.sun.shadow.mapSize.x,
});
window.__gpuGuardFake = (...ms) => GUARD.fake.push(...ms);   // test hook: pretend slow GPU frames
window.__loseContext = () => renderer.forceContextLoss();   // test hook: context-loss recovery
window.__dynres = () => ({ scale: renderScale, pixelRatio: renderer.getPixelRatio(), on: DYN.on });

// Harness hooks
let fps = 0;
window.__groundHeight = (x, z) => beach.groundAt(x, z);
window.__beach = beach;
window.__scene = scene;
window.__renderer = renderer;
window.__camera = camera;
window.__setCam = (x, y, z, heading, pitch) => {
  controls.set(x, y, z, heading, pitch);
};
window.__renderInfo = () => ({
  calls: renderer.info.render.calls,
  triangles: renderer.info.render.triangles,
  geometries: renderer.info.memory.geometries,
  textures: renderer.info.memory.textures,
  programs: renderer.info.programs?.length ?? 0,
  shadowRenders,
  fps: Math.round(fps * 10) / 10,
});
// rough VRAM estimate (MB): framebuffer + post targets + shadow map + scene textures
window.__gpuBudget = () => {
  const px = renderer.domElement.width * renderer.domElement.height;
  const mb = (b) => +(b / 1048576).toFixed(1);
  const samples = QUALITY.msaa || 1;
  const post = px * 8 * samples + px * 8 * (samples > 1 ? 2 : 1)   // MSAA half-float + resolve + ping-pong
    + (QUALITY.bloom ? px * 8 * 0.67 : 0);                          // bloom mip chain (~2/3 of full res, x2)
  const sm = sky.sun.shadow.mapSize, shadow = sm.x * sm.y * 4;
  let tex = 0;
  const seen = new Set();
  scene.traverse((o) => {
    for (const m of [].concat(o.material ?? [])) {
      for (const v of Object.values(m)) {
        if (!v?.isTexture || seen.has(v)) continue;
        seen.add(v);
        const im = v.image, [w, h] = v.userData.size ?? [im?.width ?? 0, im?.height ?? 0], d = im?.depth ?? 1;
        tex += w * h * d * 4 * (v.generateMipmaps !== false && !v.isDataTexture ? 1.33 : 1);
      }
    }
  });
  return { canvasMP: +(px / 1e6).toFixed(2), postMB: mb(post + px * 4), shadowMB: mb(shadow), texturesMB: mb(tex), totalMB: mb(post + px * 4 + shadow + tex) };
};
window.__sceneReady = false;

const timer = new THREE.Timer();
timer.connect(document);
let elapsed = 0, frames = 0, fpsAcc = 0, fpsFrames = 0, shadowRenders = 0;

// main-thread work per frame (ms), for the perf gate: window.__frameCpu()
const cpuMs = new Float32Array(600);
let cpuN = 0;
window.__frameCpu = (reset = false) => {
  const n = Math.min(cpuN, cpuMs.length), a = Array.from(cpuMs.subarray(0, n)).sort((x, y) => x - y);
  const p = (f) => (n ? +a[Math.min(n - 1, Math.floor(n * f))].toFixed(2) : 0);
  if (reset) cpuN = 0;
  return { n, p50: p(0.5), p95: p(0.95), max: p(1) };
};
// ?prof: per-section main-thread ms (exponential averages), window.__prof()
const PROF = params.has('prof') ? {} : null;
let profT = 0;
const profFrame = {};
const prof = (k) => { if (!PROF) return; const n = performance.now(); PROF[k] = (PROF[k] ?? 0) * 0.97 + (n - profT) * 0.03; profFrame[k] = +(n - profT).toFixed(2); profT = n; };
window.__prof = () => PROF && Object.fromEntries(Object.entries(PROF).map(([k, v]) => [k, +v.toFixed(2)]));
function frame(t) {
  const cpu0 = performance.now();
  profT = cpu0;
  timer.update(t);
  const rawDt = timer.getDelta();
  const dt = game ? game.pre(Math.min(rawDt, 0.1)) : Math.min(rawDt, 0.1);
  dynamicResolution(rawDt);
  gpuGuard();
  elapsed = SHOT ? FROZEN_TIME : elapsed + dt;
  fpsAcc += rawDt; fpsFrames++;
  if (fpsAcc >= 0.5) { fps = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0; }

  prof('misc');
  if (!SHOT) {
    pad?.update(rawDt);
    if (!vehicles.riding) controls.update(dt);
    prof('walker');
    vehicles.update(dt);
    prof('vehicles');
    // on foot: the third-person camera (or a first-person one easing in), the body and its shadow
    const riding = vehicles.riding;
    if (!riding) {
      if (footView.mode === 'tp') { nearCarCircles(); footCam.update(controls, dt, camera); } else footCam.blendOnto(camera, dt);
    }
    avatar?.update(dt, { body: !riding && (footView.mode === 'tp' || footCam.blending), camera, riding, mounting: vehicles.mounting, aim: game?.weapons.aiming });
    game?.update(dt, rawDt);
    prof('avatar');
    director?.update(dt);   // CAPTURE: the autopilot's keys and the cinematic camera
  }
  touch?.frame();
  if (!touch && start) start.refreshControls(controls, vehicles.riding, bigmap?.open);
  if (start?.open && avatar?.P?.root) { avatar.P.root.visible = true; start.camera(camera, rawDt, avatar.P.root, wide(camera.fov)); }
  fitPortrait();
  if (!SHOT) {
    audio.update(dt, camera); // SOUND: listener pose + auto footsteps
    // the radio is heard in a car (the convertible and speed let the wind in)
    const re = vehicles.currentEntry;
    audio.radio.cabin({ inside: re?.kind === 'car', open: re?.origin === 'hero', speed: re ? Math.abs(re.v.lon) : 0 });
  }
  prof('audio');
  sky.update(camera, elapsed);
  if (updateLod(camera)) requestShadow(); // DISTRICT
  prof('sky+lod');
  people.update(dt, camera); // PEOPLE
  game?.post(dt);
  if (!SHOT) exitDrivers.update(dt, camera);
  dynProps?.update(dt, camera);
  prof('people');
  // (the hero's mirror waits a frame when the sun shadow is about to re-render)
  cars.update(dt, null, camera, shadowWanted && t / 1000 - shadowAt >= SHADOW_GAP);
  prof('cars');
  if (!SHOT) {
    traffic.update(dt, { camera, peds: trafficPeds(), obstacles: trafficObstacles() }); // TRAFFIC
    audio.traffic(traffic.audioList());
    for (const h of traffic.honks()) { audio.horn(h); game?.honk(h); }
  }
  prof('traffic');
  if (!SHOT) { minimap.update(); bigmap?.update(); }

  renderer.info.reset();
  const now = t / 1000;
  if (shadowWanted && (SHOT || now - shadowAt >= SHADOW_GAP)) {
    renderer.shadowMap.needsUpdate = true;
    shadowWanted = false;
    shadowAt = now;
  }
  const shadowNow = renderer.shadowMap.needsUpdate;
  if (shadowNow) shadowRenders++;
  gpuTimer?.begin(frames);
  prof('pre-render');
  const profT0 = performance.now();
  if (CAPTURE && params.has('dry')) { /* (capture dry run: the autopilot without drawing) */ }
  else if (params.has('nopost')) renderer.render(scene, camera);
  else post.render(elapsed);
  gpuTimer?.end();
  prof('render');
  frames++;

  if (!hud.classList.contains('hidden') && frames % 15 === 0) {
    const i = window.__renderInfo(), p = camera.position;
    hud.textContent = `${i.fps} fps · ${i.calls} calls · ${(i.triangles / 1000).toFixed(0)}k tris · ` +
      `x ${p.x.toFixed(1)} y ${p.y.toFixed(1)} z ${p.z.toFixed(1)} · ${QUALITY.tier} ×${renderer.getPixelRatio().toFixed(2)}`;
  }
  if (startScale < 1 && frames % 8 === 0) { startScale = Math.min(1, startScale + 0.125); onResize(); }
  if (frames <= 3 || frames === 10) bootMark('frame ' + frames);
  if (frames === 10) window.__sceneReady = true;
  cpuMs[cpuN++ % cpuMs.length] = performance.now() - cpu0;
  if (PROF) {
    const log = (window.__frameLog ??= []);
    log.push([+(performance.now() - cpu0).toFixed(2), shadowNow ? 1 : 0, renderer.info.render.calls, +(PROF.render ?? 0).toFixed(2), +(performance.now() - profT0).toFixed(2)]);
    if (log.length > 1200) log.shift();
    const ms = performance.now() - cpu0;
    if (ms > 9) {
      const slow = (window.__slowFrames ??= []);
      slow.push({ ms: +ms.toFixed(1), frame: frames, shadow: shadowNow, calls: renderer.info.render.calls, programs: renderer.info.programs?.length, ...profFrame });
      if (slow.length > 200) slow.shift();
    }
  }
}

renderer.shadowMap.needsUpdate = true;
releaseGeometryAfterUpload(scene);
await loadStep(0.8, 'צובעים את החזיתות…'); // LOADER: shader compile phase
queuePrograms();
// Warm-up in small steps so no single task (or GPU submission) runs for seconds:
// upload the textures a few at a time, then tiny-resolution renders of a few objects at a
// time (culling off) that build their shadow-depth programs and upload their geometry,
// then one of the whole frame for the post-processing passes.
{
  const textures = new Set();
  scene.traverse((o) => {
    for (const m of [].concat(o.material ?? [])) for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
  });
  releaseCanvasesAfterUpload(textures);
  await Promise.all(programs);
  programs.length = 0;
  variants.clear();
  bootMark('compiled');
  // The uploads run in the GPU process and the driver finishes them (storage, mipmaps) at
  // first use, so each texture is also sampled once by a 1x1 draw, and the work is paced by
  // size (a painted frame per ~24 MB), not by main-thread time.
  const probe = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
  const probeScene = new THREE.Scene().add(probe);
  const probeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  probeCam.position.z = 1;
  const probeRT = new THREE.WebGLRenderTarget(1, 1);
  let t = performance.now(), bytes = 0;
  const px = new Uint8Array(4);
  const settle = async () => {
    renderer.readRenderTargetPixels(probeRT, 0, 0, 1, 1, px);   // wait for this chunk's GPU work
    await loadStep(0.86, 'עוד רגע נכנסים…');
    t = performance.now(); bytes = 0;
  };
  for (const tex of textures) {
    const w = tex.image?.width ?? 0, h = tex.image?.height ?? 0;
    renderer.initTexture(tex);
    if (!tex.isCubeTexture && !tex.isData3DTexture && !tex.isDataArrayTexture && !tex.isRenderTargetTexture) {
      probe.material.map = tex;
      renderer.setRenderTarget(probeRT);
      renderer.render(probeScene, probeCam);
      renderer.setRenderTarget(null);
    }
    bytes += w * h * 4;
    if (!SHOT && (bytes > 24e6 || performance.now() - t > 40)) await settle();
  }
  if (!SHOT) await settle();
  probeRT.dispose();
  probe.geometry.dispose();
  probe.material.dispose();
  bootMark('textures');
  await loadStep(0.9, 'עוד רגע נכנסים…');
  const pr = renderer.getPixelRatio();
  const tiny = Math.min(pr, 160 / window.innerWidth);
  renderer.setPixelRatio(tiny);
  post.setPixelRatio(tiny);
  // units: top-level objects, with big groups (hotels, street) split into their children
  const units = [];
  for (const o of scene.children) {
    if (o.isLight) continue;
    if (o.isGroup && o.children.length > 4) units.push(...o.children); else units.push(o);
  }
  const shown = units.map((u) => u.visible);
  const trisOf = (u) => {
    let n = 0;
    u.traverse((o) => {
      const g = o.geometry;
      if (g?.attributes?.position) n += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
    });
    return n;
  };
  let batch = [], tris = 0, n = 0, queued = 0;
  const flush = async () => {
    if (!batch.length) return;
    const culled = [];
    units.forEach((u) => { u.visible = false; });
    for (const u of batch) {
      u.visible = shown[units.indexOf(u)];
      u.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    }
    renderer.shadowMap.needsUpdate = true;
    const t0 = performance.now();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    const d = performance.now() - t0;
    if (d > 100) bootMark(`warm batch ${n} ${Math.round(d)} ms: ${batch.map((u) => u.name || u.type).join(' ')}`);
    for (const o of culled) o.frustumCulled = true;
    queued += tris;
    batch = []; tris = 0; n++;
    // Bound both CPU time and submitted GPU work even on a fast CPU.
    if (queued >= 1.6e6 || performance.now() - lastPaint >= 12) {
      await nextFrame(true);
      queued = 0;
    }
  };
  for (const u of units) {
    batch.push(u);
    tris += trisOf(u);
    if (tris >= 800e3 || batch.length >= 48) await flush();
  }
  await flush();
  units.forEach((u, i) => { u.visible = shown[i]; });
  bootMark(`warm ${n} batches`);
  await loadStep(0.92, 'עוד רגע נכנסים…');
  if (direct) renderer.render(scene, camera); else post.render(elapsed);
  renderer.setPixelRatio(pr);
  post.setPixelRatio(pr);
  renderer.shadowMap.needsUpdate = true;
  bootMark('warm render');
}
window.__loadProgress?.(0.94, 'עוד רגע נכנסים…'); // LOADER
// CAPTURE: the take is stepped a frame at a time by the recorder (window.__capture)
// (a take is a script the recorder puts in window.__take: start(), update(dt), done)
const director = CAPTURE ? { start() { window.__take?.start?.(); }, update(dt) { window.__take?.update?.(dt); }, get done() { return !!window.__take?.done; } } : null;
if (CAPTURE) {
  document.getElementById('loader')?.remove();
  document.body.classList.remove('loading');
  window.__director = director;
  window.__capture = createStepper({ frame, audio, director, fps: CAPTURE_FPS });
} else renderer.setAnimationLoop(frame);
