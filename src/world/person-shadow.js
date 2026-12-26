// The sun shadow of a walking figure: the shadow map is redrawn a few times a second, so people don't
// cast into it. Each figure has a second skinned mesh whose vertices are laid down along the sun onto
// the ground it stands on. The fragments get exact ground depth (overlapping limbs darken once), and
// darken by the direct share of the light there, so ground already in a building's shade stays as it is.
import * as THREE from 'three';
import { SUN, compassToDir } from './layout.js';

const SUN_DIR = compassToDir(SUN.azimuthDeg, SUN.elevationDeg, new THREE.Vector3());
const FOG = 1 / 600, SHADOW_GAIN = 1.0;
const f5 = (v) => v.toFixed(5);

// Projected sun shadow for one figure (same skeleton, same geometry).
export const SH_SHARED = {
  uSun: { value: SUN_DIR.clone() },
  uInvProj: { value: new THREE.Matrix4() },
  uProj: { value: new THREE.Matrix4() },
  uViewport: { value: new THREE.Vector4(0, 0, 1, 1) },
};
export function shadowMaterial(per) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  m.fog = false;
  m.transparent = true;
  m.depthWrite = true;
  // The default LessEqual lets the hair cards, face and limbs all multiply
  // the same pixel. The depth below is constant across overlapping triangles.
  m.depthFunc = THREE.LessDepth;
  m.toneMapped = false;
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.ZeroFactor;
  m.blendDst = THREE.SrcColorFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = THREE.OneFactor;
  const decl = /* glsl */ `
    uniform vec3 uSun;
    uniform float uBaseY, uWallX, uTerraceY, uStrength;
`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SH_SHARED, per);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${decl}
        vec3 odProject(vec3 p) {
          return p - uSun * ((p.y - uBaseY) / uSun.y);
        }`)
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nobjectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed = odProject(transformed);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${decl}
        uniform mat4 uInvProj, uProj;
        uniform vec4 uViewport;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        // exact ground point under this pixel: every shadow layer gets the same depth, so
        // overlapping body parts darken the ground only once
        vec2 odNdc = (gl_FragCoord.xy - uViewport.xy) / uViewport.zw * 2.0 - 1.0;
        vec4 odV = uInvProj * vec4(odNdc, -1.0, 1.0);
        vec3 odDir = normalize(transpose(mat3(viewMatrix)) * normalize(odV.xyz / odV.w));
        vec3 odO = cameraPosition;
        float odT = 1e5;
        bool odWall = false;
        if (odDir.y < -1e-4) {
          odT = (uBaseY - odO.y) / odDir.y;
        }
        vec3 odP = odO + odDir * odT;
        if ((odP.x < uWallX + 0.03 || odDir.y >= -1e-4) && odDir.x < 0.0) {
          odT = (uWallX + 0.03 - odO.x) / odDir.x; odP = odO + odDir * odT; odWall = true;
        }
        vec3 odQ = odP - odDir * (0.035 + 0.0006 * odT);
        vec4 odClip = uProj * viewMatrix * vec4(odQ, 1.0);
        gl_FragDepth = 0.5 * odClip.z / odClip.w + 0.5;
        normal = normalize((viewMatrix * vec4(odWall ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        // darken by what the sun adds here (nothing where the ground is already in shadow),
        // with a uniform density across overlapping parts, fading into haze
        vec3 odD = reflectedLight.directDiffuse, odI = reflectedLight.indirectDiffuse;
        // (the scene's ground materials read darker in shade than this lambert ratio: gain.
        // One darkening for all channels, a touch warm: a per-channel ratio turned warm sand
        // into a pale blue-grey ghost)
        const vec3 odL = vec3(0.2126, 0.7152, 0.0722);
        float odDl = dot(odD, odL), odIl = dot(odI, odL);
        float odS = clamp(odDl / max(odDl + odIl, 1e-5) * ${f5(SHADOW_GAIN)}, 0.0, 0.75);
        if (odS * uStrength < 0.002) discard;
        vec3 odRatio = (1.0 - odS) * mix(vec3(1.0), vec3(1.0, 0.985, 0.96), odS);
        float odK = uStrength * 0.89 * exp(-odT * ${f5(FOG)});
        gl_FragColor = vec4(mix(vec3(1.0), odRatio, odK), 1.0);
        if (uStrength > 5.0) gl_FragColor = vec4(vec3(odS) * (uStrength - 5.0), 1.0);`);
  };
  m.customProgramCacheKey = () => 'people-shadow-v3';
  return m;
}
