// Shared lighting. Every city material gets the same extra light terms, so a street with
// hundreds of lamps and neon signs costs one texture read instead of hundreds of real lights.
import * as THREE from 'three';

export const LM_SIZE = 480; // metres of city covered by the light map

export const U = {
  uLM: { value: null },
  uTime: { value: 0 },
  uHeadPos: { value: new THREE.Vector3() },
  uHeadDir: { value: new THREE.Vector3(0, 0, -1) },
  uHeadCol: { value: new THREE.Color(0, 0, 0) },
  uSirenPos: { value: new THREE.Vector3() },
  uSirenDir: { value: new THREE.Vector2(1, 0) },
  uSirenOn: { value: 0 },
};

export const cityLightGLSL = /* glsl */`
uniform sampler2D uLM; uniform float uTime;
uniform vec3 uHeadPos, uHeadDir, uHeadCol, uSirenPos; uniform vec2 uSirenDir; uniform float uSirenOn;
vec3 cityLight(vec3 p, vec3 n){
  vec2 q = (p.xz + n.xz*1.4)/${LM_SIZE.toFixed(1)} + .5;
  vec3 c = texture2D(uLM, q).rgb;
  c *= exp(-max(p.y-4.5, 0.)*.17) * (n.y > 0. ? mix(.7, 1., n.y) : mix(.7, .35, -n.y));
  vec3 d = p - uHeadPos; float L = length(d); d /= max(L, .01);
  float cone = smoothstep(.80, .985, dot(d, uHeadDir));
  c += uHeadCol * cone * (max(dot(n, -d), 0.)*.9 + .1) / (1. + L*L*.006);
  if (uSirenOn > 0.) {
    vec3 s = p - uSirenPos; float S = length(s); s /= max(S, .01);
    float beam = pow(max(dot(normalize(s.xz + 1e-4), uSirenDir), 0.), 10.);
    c += vec3(3.4, .16, .1) * uSirenOn * (beam + .05) * (max(dot(n, -s), 0.) + .08) / (1. + S*S*.012) * smoothstep(1.3, 4., S); // the roof shades the car itself
  }
  return c;
}`;

// Adds the city light to any MeshStandardMaterial. `extra` can patch the shader further.
export function lit(mat, extra, dim = 1) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0;
        #endif
        vWP = (modelMatrix * wp0).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n${cityLightGLSL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 wN = inverseTransformDirection(normal, viewMatrix);
        totalEmissiveRadiance += cityLight(vWP, wN) * diffuseColor.rgb * (1. - .85*metalnessFactor)${dim < 1 ? ' * ' + dim.toFixed(2) : ''};`);
    extra?.(s);
  };
  mat.customProgramCacheKey = () => mat.name;
  return mat;
}

// One material for every prop. Vertex data: color, and aM = (roughness, metalness, emissive, tint amount).
// Instance data: iTint (paint colour) and iGlow (light colour for emissive parts).
export function uberMaterial(name, { instanced = true, rig = false, dim = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.name = name;
  return lit(m, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aM; varying vec4 vM; varying vec3 vTint, vGlow, vLP;
        ${instanced ? 'attribute vec3 iTint, iGlow;' : ''}
        ${rig ? RIG : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vM = aM; vLP = position;
        ${instanced ? 'vTint = iTint; vGlow = iGlow;' : 'vTint = vec3(1.); vGlow = vec3(1.);'}
        ${rig ? 'transformed = pose(transformed);' : ''}`);
    if (rig) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>',
      'vec3 objectNormal = pose(position + normal*.01) - pose(position); objectNormal = normalize(objectNormal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vM; varying vec3 vTint, vGlow, vLP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(1.), vTint, vM.w);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float dress = 1.;
        if (vM.z > .41 && vM.z < .43) { // window panes: curtains upstairs, a lit display behind shop glass
          vec2 q = vLP.xy; float along = vWP.x + vWP.z;
          ${instanced ? `if (vM.z > .422) {
            float y = q.y - .55, id = floor(along/.62), r = fract(sin(id*91.7)*4375.5), f = abs(fract(along/.62) - .5);
            dress = mix(1.5, .75, smoothstep(0., 2.6, y));
            float item = step(y, .35 + r*.95) * step(f, .18 + .2*fract(r*7.)*(1. - .55*step(.3 + r*.6, y)));
            dress *= 1. - .72*item; dress *= 1. - .5*step(abs(y - 1.75), .03); dress *= 1. - .35*step(abs(y - 2.0), .22)*step(.45, fract(along*2.3 + r*.2));
          } else {
            float c = abs(q.x)/.62, h = fract(sin(floor(along*.37)*17.3 + floor(vWP.y/3.3)*5.1)*913.);
            float open = .25 + .6*h; dress = c > open + .12*q.y ? .62 + .16*sin(q.x*46.) : 1.15 - .3*q.y;
            if (h > .72 && q.y > .9 - h*1.1) dress = .5 + .06*sin(q.y*40.);
          }` : ''}
        }
        totalEmissiveRadiance += vColor.rgb * vGlow * vM.z * dress;`);
  }, dim);
}

// Walk cycle done on the GPU, so any number of robbers is one draw call.
// aRig = (limb 0 body 1 legL 2 legR 3 armL 4 armR, 1 if below knee/elbow)
export const RIG = /* glsl */`
attribute vec2 aRig; attribute vec2 iRun;
vec3 rotX(vec3 p, float y, float a){ float c = cos(a), s = sin(a); p.y -= y; return vec3(p.x, y + c*p.y - s*p.z, s*p.y + c*p.z); }
vec3 pose(vec3 p){
  float limb = aRig.x, t = iRun.x, amp = iRun.y;
  if (amp < 0.) return limb > 2.5 ? rotX(p, 1.42, limb > 3.5 ? 2.75 : 2.0) : p; // caught: hands up
  float side = (limb == 1. || limb == 4.) ? 0. : 3.14159;
  float w = sin(t + side);
  if (limb > .5 && limb < 2.5) {
    if (aRig.y > .5) p = rotX(p, .46, (-.75 + .75*sin(t + side + 1.9)) * amp);
    p = rotX(p, .9, w * -.95 * amp);
  } else if (limb > 2.5 && limb < 3.5) {
    p = rotX(p, 1.42, w * .3 * amp);
  } else if (limb > 3.5) {
    if (aRig.y > .5) p = rotX(p, 1.14, 1.5 * amp);
    p = rotX(p, 1.42, w * -.9 * amp);
  }
  p = rotX(p, .9, -.16 * amp);
  p.y += abs(cos(t)) * .09 * amp;
  return p;
}`;
