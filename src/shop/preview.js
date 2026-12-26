import * as THREE from 'three';
import { buildShop, disposeShop } from './index.js';

export function createPreview(canvas, focus, select) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The room is static between edits. During a drag, reuse the shadow map.
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1e1b19);
  const camera = new THREE.PerspectiveCamera(50,1,.05,32);
  const ray = new THREE.Raycaster();
  const clamp = THREE.MathUtils.clamp;
  const point = new THREE.Vector3();
  let store, hits, active = -1, yaw = .065, pitch = .03, zoom = false;
  let drag = null, queue = 0;

  function draw() {
    queue = 0;
    if (!store) return;
    const distance = zoom ? 4.6 : 6.3;
    const slot = zoom && active >= 0 ? hits[active] : null;
    const center = slot ? slot.getCenter(point) : point.set(0,1.76,0);
    const x = center.x * .83, y = center.y, z = center.z;
    const height = zoom ? Math.max(2.7,3.55/camera.aspect) : Math.max(4.4,6.87/camera.aspect);
    camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(height/2/distance));
    const lift = slot && active === 7 ? .94 : 0;
    camera.position.set(clamp(x + Math.sin(yaw)*distance,-2.76,2.76),clamp(y + pitch*distance + lift,.64,3.29), z + Math.cos(yaw)*distance);
    camera.lookAt(x,y,z);
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    focus.hidden = active < 0;
    if (active < 0) return;
    const {min,max} = hits[active];
    const rect = new THREE.Box2();
    for (const u of [min.x,max.x]) for (const v of [min.y,max.y]) {
      point.set(u,v,max.z).project(camera);
      rect.expandByPoint(new THREE.Vector2((1+point.x)/2,(1-point.y)/2));
    }
    const pc = a => a*100 + '%';
    Object.assign(focus.style,{left:pc(rect.min.x),top:pc(rect.min.y),width:pc(rect.max.x-rect.min.x),height:pc(rect.max.y-rect.min.y)});
  }

  function schedule() {
    if (!queue) queue = requestAnimationFrame(draw);
  }
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2200000/(w*h))));
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    schedule();
  });
  resize.observe(canvas);

  function tap(e) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera({
      x:2*(e.clientX-rect.left)/rect.width-1,
      y:1-2*(e.clientY-rect.top)/rect.height,
    },camera);
    let best = Infinity, index = -1;
    hits?.forEach((box,i) => {
      const p = ray.ray.intersectBox(box,point);
      if (p && p.distanceToSquared(camera.position) < best) {
        best = p.distanceToSquared(camera.position);
        index = i;
      }
    });
    if (index >= 0) select(index);
  }
  function aim(horizontal,vertical) {
    yaw = clamp(horizontal,-.46,.46);
    pitch = clamp(vertical,-.13,.22);
    schedule();
  }
  canvas.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, yaw,pitch,moved:false };
  });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const x = e.clientX - drag.x, y = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(x,y) < 6) return;
    drag.moved = true;
    aim(drag.yaw - x/canvas.clientWidth,drag.pitch + y/canvas.clientHeight*.68);
  });
  canvas.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved) tap(e);
    drag = null;
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('keydown', e => {
    const angles = { ArrowLeft:[-.09,0], ArrowRight:[.09,0], ArrowUp:[0,.055], ArrowDown:[0,-.055] };
    const delta = angles[e.key];
    if (delta) {
      e.preventDefault();
      aim(yaw + delta[0],pitch + delta[1]);
    }
  });
  return {
    update(data) {
      if (store?.updateShop(data)) {
        renderer.shadowMap.needsUpdate = true;
        schedule();
        return;
      }
      if (store) disposeShop(store);
      store = buildShop(scene,data,{studio:true});
      hits = Array.from({length:10},(_,i) => {
        const table = i === 9;
        const pos = store.getObjectByName('display-'+i).position;
        return new THREE.Box3().setFromCenterAndSize(
          new THREE.Vector3(pos.x,pos.y + (table ? .05 : .24),pos.z),
          new THREE.Vector3(table ? 2.23 : 1.96,table ? .85 : .58,table ? .9 : .65));
      });
      renderer.shadowMap.needsUpdate = true;
      schedule();
    },
    select(i) { active=i; schedule(); },
    zoom(on) { zoom=on; aim(0,on ? .11 : .03); },
  };
}
