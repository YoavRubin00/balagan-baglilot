// Clear afternoon sky, sun light, image-based skylight and aerial perspective.
// One analytic sky model (odSky*) is shared by the sky dome, the PMREM
// environment, the water reflection and the fog chunk, so distant geometry
// always dissolves into exactly the sky colour behind it.
import * as THREE from 'three';
import { SUN, compassToDir } from './world/layout.js';
import { QUALITY } from './quality.js';

export const sunDir = compassToDir(SUN.azimuthDeg, SUN.elevationDeg, new THREE.Vector3());

// Linear-light values: a late afternoon sun (39 deg) in a clear sky.
export const SUN_COLOR = new THREE.Color().setRGB(1.0, 0.885, 0.738, THREE.LinearSRGBColorSpace);
export const SUN_INTENSITY = 5.15;
export const ENV_INTENSITY = 1.0;
export const FOG_DENSITY = 1 / 900; // per metre at sea level

const v3 = (v) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`;
const c3 = (c) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;

// Base sky radiance (no clouds, no sun disc). Below the horizon it returns the horizon colour.
export const SKY_BASE_GLSL = /* glsl */ `
const vec3 OD_SUN = ${v3(sunDir)};
const vec3 OD_SUNCOL = ${c3(SUN_COLOR)};
const float OD_SUN_I = ${SUN_INTENSITY.toFixed(3)};

float odSunSide(vec3 d) {
  vec2 hd = d.xz / max(length(d.xz), 1e-4);
  vec2 hs = normalize(OD_SUN.xz);
  return clamp(dot(hd, hs) * 0.5 + 0.5, 0.0, 1.0); // 1 toward the sun, 0 opposite
}

// Sun glow: Henyey-Greenstein forward-scattering lobe (g = 0.86) for the broad warm
// hotspot, plus the photographed sun: a blown white-yellow core ~4-5 deg across (lens
// flare of an over-exposed sun) fading through cream into gold; the true disc sits
// hidden inside the clipped core.
vec3 odSunGlow(float mu, float lobe, float core) {
  const float g = 0.8;
  float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.0796;
  float th = sqrt(max(2.0 * (1.0 - mu), 0.0));          // angle from the sun (rad)
  vec3 c = vec3(1.0, 0.95, 0.86) * 0.10 * hg * lobe;
  float disc = 1.0 - smoothstep(0.0095, 0.0125, th);
  c += core * (vec3(1.0, 0.97, 0.9) * 5.0 * exp(-pow(th / 0.03, 1.5)) + vec3(1.0, 0.95, 0.86) * 0.7 * exp(-th / 0.09) + vec3(14.0, 13.0, 11.5) * disc);
  return c;
}
vec3 odSunBand(vec3 d) { return vec3(0.0); }

vec3 odSkyBase(vec3 d, float glowScale) {
  float e = max(d.y, 0.0);
  // pale haze over the coast, a clean blue above it, deeper overhead
  vec3 col = mix(vec3(0.270, 0.523, 0.856), vec3(0.088, 0.246, 0.535), smoothstep(0.22, 0.95, e));
  col = mix(vec3(0.560, 0.720, 0.930), col, smoothstep(0.05, 0.34, e));
  col = mix(vec3(0.925, 0.848, 0.764), col, smoothstep(0.0, 0.14, e));
  col *= 0.94 + 0.16 * pow(odSunSide(d), 2.0) * (1.0 - e);
  return col + odSunGlow(dot(d, OD_SUN), 1.0, glowScale);
}

// Aerial-perspective colour: the sky just above the horizon in that direction.
vec3 odHaze(vec3 d) {
  vec3 hd = normalize(vec3(d.x, max(d.y, 0.0) * 0.5 + 0.004, d.z));
  // only part of the forward-scattering lobe: a 40 m slab of air toward the sun is not the whole sky
  return odSkyBase(hd, 0.0) - odSunGlow(dot(hd, OD_SUN), 0.7, 0.0);
}
`;

// Height-attenuated haze, exact along slanted rays. Requires odHaze.
export const FOG_FN_GLSL = /* glsl */ `
vec3 odApplyFog(vec3 col, vec3 offs, float density) {
  float fDist = length(offs);
  vec3 fDir = offs / max(fDist, 1e-4);
  const float fH = 120.0;
  float fDy = offs.y / fH;
  float fK = abs(fDy) > 1e-3 ? (1.0 - exp(-fDy)) / fDy : 1.0;
  // the complex itself stays crisp; the far bank of the highway and the skyline sink into a pale haze
  float fOd = density * exp(-max(cameraPosition.y, 0.0) / fH) * max(fDist - 60.0, 0.0) * mix(0.45, 1.0, smoothstep(150.0, 600.0, fDist)) * fK;
  return mix(col, odHaze(fDir), 1.0 - exp(-fOd));
}
`;

export const SKY_FULL_GLSL = /* glsl */ `
${SKY_BASE_GLSL}
#ifndef OD_CORE
#define OD_CORE 1.0
#endif

#ifndef WIND_OFFSET
#define WIND_OFFSET vec2(0.0)
#endif
float odHash(vec2 p) {
  // (whole numbers: with fractions the compiler rounds the same corner differently in two neighbouring cells, and it shows)
  uvec2 q = uvec2(ivec2(floor(p * 16.0 + 0.5))) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777216.0;
}
float odNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);   // (no creases along the cells)
  return mix(mix(odHash(i), odHash(i + vec2(1, 0)), u.x),
             mix(odHash(i + vec2(0, 1)), odHash(i + vec2(1, 1)), u.x), u.y);
}
float odFbm(vec2 p) {
  float a = 0.5, s = 0.0;
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < ${QUALITY.cloudOctaves}; i++) { s += a * odNoise(p); p = r * p * 2.03 + 17.1; a *= 0.5; }
  return s;
}

// round puffs that melt into each other (the hard edges between cells showed as shards in the light)
float odPuffs(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float m = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 r = o + vec2(odHash(i + o), odHash(i + o + 19.7)) * 0.9 - f;
    m += exp(-6.0 * dot(r, r));
  }
  return clamp(1.0 + log(m + 1e-3) / 4.5, 0.0, 1.0);
}

// Low altocumulus / small cumulus patches near the horizon: large-scale coverage
// times packed round puffs (Worley), so they read as clumps rather than smears.
float odCloudField(vec2 q) {
  vec2 w = vec2(odFbm(q * 0.35 + 3.3), odFbm(q * 0.35 + 7.9)) - 0.5;
  vec2 qs = q + w * 1.8;
  float cov = odFbm(qs * 0.26 + 1.7);
  float torn = odFbm(qs * 1.3 + w * 2.0 + 4.0);
  float pf = odPuffs(qs * 1.6 + 5.0);
  return cov * 0.78 + torn * 0.36 + pf * 0.09 - 0.075;
}

// Cloud plane projection, less flattened toward the horizon than a true plane
// (radial/tangential ratio (y + 0.1) / 0.55) so distant puffs keep some height.
vec2 odCloudUv(vec3 d) { return d.xz / pow(max(d.y, 0.0) + 0.1, 0.55) * 1.1; }

vec4 odClouds(vec3 d, float detail) {
  if (d.y <= 0.0) return vec4(0.0);
  vec2 q = odCloudUv(d) * 1.15 + 3.7 + WIND_OFFSET;
  float n = odCloudField(q), fine = odNoise(q * 9.0) * 0.6 + odNoise(q * 19.0) * 0.4;
  vec2 away = odCloudUv(OD_SUN) * 1.15 + 3.7 + WIND_OFFSET - q, toSun = away / (length(away) + 0.6);
  float n2 = detail > 0.5 ? odCloudField(q + toSun * 0.14) : n - 0.02;
  float nb = detail > 0.5 ? odCloudField(odCloudUv(normalize(d - vec3(0.0, 0.02, 0.0))) * 1.15 + 3.7 + WIND_OFFSET) : n;
  float low = smoothstep(0.62, 0.12, d.y), th = 0.605 - 0.035 * low, nn = n + (fine - 0.5) * 0.124 + (odNoise(q * 48.0) - 0.5) * 0.026;
  float dens = smoothstep(th - 0.011, th + 0.029, nn) * smoothstep(0.02, 0.09, d.y);
  float thick = smoothstep(th + 0.01, th + 0.12, nn), lit = clamp((n - n2) * 12.0 + 0.62, 0.0, 1.0), under = clamp((n - nb) * 8.0 + 0.4, 0.0, 1.0) * thick;
  vec3 col = mix(vec3(0.60, 0.67, 0.77), vec3(1.67, 1.51, 1.34), smoothstep(0.2, 0.8, lit)); col = mix(col, vec3(0.62, 0.68, 0.77), under * 0.7);
  col = mix(col, vec3(0.80, 0.85, 0.90), smoothstep(0.22, 0.03, d.y) * 0.6);
  // thin high streaks
  vec2 cq = d.xz / (d.y + 0.12); float ci = odFbm(vec2(cq.x * 0.8 + cq.y * 0.3, cq.y * 4.0 - cq.x * 0.4) + 11.0);
  float ciD = smoothstep(0.58, 0.85, ci) * smoothstep(0.1, 0.25, d.y) * 0.24;
  float a = clamp(dens, 0.0, 1.0) * 0.92; col = mix(vec3(1.0, 1.02, 1.05), col, a / max(a + ciD * (1.0 - a), 1e-4)); a = a + ciD * (1.0 - a);
  return vec4(col, a);
}

// mode 0: visible sky (sun disc). mode 1: skylight environment. mode 2: water reflection.
vec3 odSky(vec3 d, float mode) {
  vec3 hd = normalize(vec3(d.x, max(d.y, 0.0), d.z));
  vec3 col = odSkyBase(hd, mode < 0.5 ? OD_CORE : 0.0);
  vec4 cl = odClouds(d, mode > 1.5 ? 0.0 : 1.0);
  col = mix(col, cl.rgb, cl.a);
  // water: the sun's aureole reaches it only through the glitter (spec lobe), not as a broad tint
  if (mode > 1.5) col -= odSunGlow(dot(hd, OD_SUN), 0.75, 0.0) * (1.0 - cl.a);
  // (and the gold horizon under the sun reaches the near water only in the glitter path:
  // off-path wave faces there read steel-grey rather than tinted orange)
  if (mode > 1.5) col = mix(col, dot(col, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.93, 0.95, 1.02), 0.5 * pow(odSunSide(hd), 3.0));

  if (mode < 0.5) {
    // a little glare in the air in front of the clouds: only right at the sun do they burn out
    col += odSunGlow(dot(hd, OD_SUN), 0.12, 0.15) * cl.a + odSunBand(hd) * 0.4 * cl.a;
  } else if (mode < 1.5) {
    // Skylight: the open dome, a little less blue than it looks, and the pale bounce off paving and white walls below
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(col, vec3(l) * vec3(1.015, 1.0, 1.012), 0.77); col *= 1.20;
    float g = smoothstep(0.06, -0.12, d.y); col = mix(col, vec3(0.46, 0.408, 0.353), g);
  }
  return col;
}
`;

function makeSkyMaterial(mode) {
  return new THREE.ShaderMaterial({
    name: mode === 1 ? 'SkyEnv' : 'Sky',
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    // uCore: the photographed sun's blown core (0 in the cars' reflection probe, whose paint
    // and chrome get the sun from the direct light instead)
    uniforms: { uCore: { value: 1 }, uWind: { value: new THREE.Vector2() } },
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uCore;
      uniform vec2 uWind;
      #define WIND_OFFSET uWind
      #define OD_CORE uCore
      ${SKY_FULL_GLSL}
      void main() {
        gl_FragColor = vec4(odSky(normalize(vDir), ${mode.toFixed(1)}), 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
}

// Replace three's fog with height-attenuated, view-direction-tinted haze.
function installAerialPerspective() {
  THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vFogOffset;
#endif`;
  THREE.ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogOffset = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;
#endif`;
  THREE.ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying vec3 vFogOffset;
  uniform float fogDensity;
  ${SKY_BASE_GLSL}
  ${FOG_FN_GLSL}
#endif`;
  THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  gl_FragColor.rgb = odApplyFog(gl_FragColor.rgb, vFogOffset, fogDensity);
#endif`;
}

// Light bounced up from the sunlit ground (pavement, sand) onto every downward-facing
// surface: ledge, awning, canopy and roof undersides, which the sky probe cannot light.
function installGroundBounce() {
  THREE.ShaderChunk.aomap_fragment += /* glsl */ `
#ifdef STANDARD
  {
    vec3 odBn = inverseTransformDirection( normal, viewMatrix );
    reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3( 0.16, 0.145, 0.12 ) * max( -odBn.y, 0.0 );
  }
#endif`;
}

// Contact-hardening sun shadows (PCSS-style) on the orthographic sun map.
// Blocker distance is found by re-testing the comparison sampler at depth offsets
// of 0.5-25 m; the penumbra is the sun disc's (0.0093 x distance). A regular 8x8
// bilinear grid keeps it free of stipple.
function installSmoothShadows(shadowCam, mapSize) {
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  const a = src.indexOf('float radius = shadowRadius * texelSize.x;');
  const b = src.indexOf(') * 0.2;', a);
  if (a < 0 || b < 0) throw new Error('smooth shadow patch: three shadowmap chunk changed');
  const f = (v) => v.toFixed(5);
  // world size of the map; metres per texel follow the live map size (texelSize), so the
  // map can be resized at run time without a recompile
  const ext = [shadowCam.right - shadowCam.left, shadowCam.top - shadowCam.bottom];
  const range = shadowCam.far - shadowCam.near;
  const taps = QUALITY.shadowTaps, tapC = (taps - 1) / 2;   // taps x taps bilinear grid  // receiver-to-blocker distance (m): integral of blocker occupancy over depth offset.
  // full: 3x3 ring x 6 depths (54 samples); lite: centre + 4 diagonals x 4 depths (20)
  const blockerSearch = QUALITY.shadowFilter === 'full' ? /* glsl */ `
				for ( int i = -1; i <= 1; i ++ ) {
					for ( int j = -1; j <= 1; j ++ ) {
						vec2 uv = shadowCoord.xy + vec2( float( i ), float( j ) ) * sr;
						float b0 = 1.0 - texture( shadowMap, vec3( uv, zr ) );
						float b1 = 1.0 - texture( shadowMap, vec3( uv, zr - 0.5 / odRange ) );
						float b2 = 1.0 - texture( shadowMap, vec3( uv, zr - 1.5 / odRange ) );
						float b3 = 1.0 - texture( shadowMap, vec3( uv, zr - 4.0 / odRange ) );
						float b4 = 1.0 - texture( shadowMap, vec3( uv, zr - 10.0 / odRange ) );
						float b5 = 1.0 - texture( shadowMap, vec3( uv, zr - 25.0 / odRange ) );
						bSum += b0;
						dSum += 0.25 * ( b0 + b1 ) + 0.5 * ( b1 + b2 ) + 1.25 * ( b2 + b3 ) + 3.0 * ( b3 + b4 ) + 7.5 * ( b4 + b5 ) + 20.0 * b5;
					}
				}` : /* glsl */ `
				for ( int k = 0; k < 5; k ++ ) {
					vec2 uv = shadowCoord.xy + ( k == 4 ? vec2( 0.0 ) : vec2( k < 2 ? - 0.7 : 0.7, ( k & 1 ) == 0 ? - 0.7 : 0.7 ) ) * sr;
					float b0 = 1.0 - texture( shadowMap, vec3( uv, zr ) );
					float b1 = 1.0 - texture( shadowMap, vec3( uv, zr - 1.5 / odRange ) );
					float b2 = 1.0 - texture( shadowMap, vec3( uv, zr - 5.0 / odRange ) );
					float b3 = 1.0 - texture( shadowMap, vec3( uv, zr - 25.0 / odRange ) );
					bSum += b0;
					dSum += 0.75 * ( b0 + b1 ) + 1.75 * ( b1 + b2 ) + 10.0 * ( b2 + b3 ) + 20.0 * b3;
				}`;
  const code = /* glsl */ `
				vec2 odTexM = vec2( ${f(ext[0])}, ${f(ext[1])} ) * texelSize;
				const float odRange = ${f(range)};
				float zr = shadowCoord.z;
				// minimum filter: 1.5 texels, or ~1 screen pixel of ground (1 / gl_FragCoord.w
				// = view depth) so thin shadows don't alias at grazing angles
				float minM = max( 1.5 * max( odTexM.x, odTexM.y ), 1.2 * 0.0015 / gl_FragCoord.w );
				// blocker search ring no wider than thin casters, so none are skipped
				vec2 sr = max( minM, 0.08 ) / odTexM * texelSize;
				float bSum = 0.0, dSum = 0.0;
				${blockerSearch}
				if ( bSum < 0.001 ) {
					shadow = 1.0;
				} else {
					// the sun's disc gives 0.0093 x blocker distance; kept tighter so long trunk bars
					// and fringed crowns stay readable far from their casters
					float pen = max( 0.0016 * dSum / bSum, minM );
					vec2 rT = clamp( pen / odTexM, vec2( 1.0 ), vec2( 6.0 ) );
					vec2 stp = rT * texelSize / ${f(tapC)};
					shadow = 0.0;
					for ( int i = 0; i < ${taps}; i ++ ) {
						for ( int j = 0; j < ${taps}; j ++ ) {
							vec2 o = ( vec2( float( i ), float( j ) ) - ${f(tapC)} ) * stp;
							shadow += texture( shadowMap, vec3( shadowCoord.xy + o, zr ) );
						}
					}
					shadow /= ${(taps * taps).toFixed(1)};
				}`;
  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, a) + code + src.slice(b + ') * 0.2;'.length);
}

export async function createSky(renderer, scene, { requestShadow = () => { renderer.shadowMap.needsUpdate = true; } } = {}) {
  installAerialPerspective();
  installGroundBounce();
  scene.fog = new THREE.FogExp2(0xffffff, FOG_DENSITY);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 64, 32), makeSkyMaterial(0));
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);

  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), makeSkyMaterial(1)));
  // build the sky shader for PMREM's linear half-float cube target in the background first:
  // compiled inside fromScene it blocks the page for about a second
  {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
    renderer.setRenderTarget(rt);
    const job = renderer.compileAsync(envScene, new THREE.PerspectiveCamera(90, 1, 0.1, 500));
    renderer.setRenderTarget(null);
    await job;
    rt.dispose();
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0, 0.1, 500);
  pmrem.dispose();
  scene.environment = envRT.texture;
  scene.environmentIntensity = ENV_INTENSITY;

  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY);
  sun.castShadow = true;
  // 4096-wide sun map at 'high' (8192 with ?ultra), smaller per tier
  const [smW, smH] = QUALITY.shadowMap;
  const fits = renderer.capabilities.maxTextureSize >= smW;
  sun.shadow.mapSize.set(fits ? smW : smW / 2, fits ? smH : smH / 2);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 1.5;
  scene.add(sun, sun.target);
  // bounce off the sunlit sand and street: lifts the backlit faces (seawall, path, the
  // shaded flanks) out of black when looking into the sunrise
  scene.add(new THREE.HemisphereLight(0xfff5e5, 0xecd5bf, 0.39));

  // The shadow box (~2 cm texels on the facades) follows the viewer along the street. It
  // is only ever translated by whole shadow texels in light space, so static casters
  // rasterize identically after a move and nothing shimmers or pops; re-rendered each
  // time the viewer has moved 0.5 m.
  const SPAN = QUALITY.tier === 'low' ? 44 : 60;
  fitShadow(sun, new THREE.Box3(new THREE.Vector3(-SPAN, -1.5, -SPAN), new THREE.Vector3(SPAN, 20, SPAN)));
  const sc = sun.shadow.camera;
  const base = sun.target.position.clone();
  const axX = new THREE.Vector3().setFromMatrixColumn(sc.matrixWorld, 0);
  const axY = new THREE.Vector3().setFromMatrixColumn(sc.matrixWorld, 1);
  let texX, texY;
  const texels = () => {
    texX = (sc.right - sc.left) / sun.shadow.mapSize.x;
    texY = (sc.top - sc.bottom) / sun.shadow.mapSize.y;
  };
  texels();
  let step = QUALITY.shadowStep * 2;
  const _d = new THREE.Vector3(), _c = new THREE.Vector3();
  let lastZ = NaN, lastX = NaN;
  // (the box is a square round the viewer, moved in whole steps)
  function placeShadow(x, z) {
    const sx = x;
    if (Math.abs(z - lastZ) < step && Math.abs(sx - lastX) < step) return;   // a re-render of the casters in the box
    lastZ = z; lastX = sx;
    _d.set(sx, 0, z);
    const u = _d.dot(axX), v = _d.dot(axY);
    // keep the along-light part, snap the two light-space image axes to whole texels
    _c.copy(_d).addScaledVector(axX, -u).addScaledVector(axY, -v)
      .addScaledVector(axX, Math.round(u / texX) * texX).addScaledVector(axY, Math.round(v / texY) * texY).add(base);
    sun.target.position.copy(_c);
    sun.position.copy(_c).addScaledVector(sunDir, 400);
    sun.updateMatrixWorld();
    sun.target.updateMatrixWorld();
    requestShadow();
  }
  requestShadow();
  installSmoothShadows(sc, sun.shadow.mapSize);

  return {
    dome,
    sun,
    // one step lighter sun shadows (GPU guard): half the map, half as many re-renders.
    // Returns false at the floor.
    lowerShadow() {
      const s = sun.shadow;
      if (s.mapSize.x <= 1024) return false;
      s.mapSize.multiplyScalar(0.5);
      s.map?.dispose();
      s.map = null;
      texels();
      step *= 2;
      lastZ = NaN;
      requestShadow();
      return true;
    },
    update(camera, time = 0) {
      dome.material.uniforms.uWind.value.set(time * 0.0024, time * 0.0006);
      dome.position.copy(camera.position);
      placeShadow(camera.position.x, camera.position.z);
    },
  };
}

function fitShadow(light, box) {
  const center = box.getCenter(new THREE.Vector3());
  light.position.copy(center).addScaledVector(sunDir, 400);
  light.target.position.copy(center);
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();

  const cam = light.shadow.camera;
  cam.position.copy(light.position);
  cam.lookAt(center);
  cam.updateMatrixWorld();
  const inv = cam.matrixWorldInverse;

  const lb = new THREE.Box3();
  const p = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
    lb.expandByPoint(p.applyMatrix4(inv));
  }
  cam.left = lb.min.x;
  cam.right = lb.max.x;
  cam.bottom = lb.min.y;
  cam.top = lb.max.y;
  cam.near = Math.max(0.5, -lb.max.z - 230);
  cam.far = -lb.min.z + 5;
  cam.updateProjectionMatrix();
}
