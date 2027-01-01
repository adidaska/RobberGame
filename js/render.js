// Desktop look: planar reflections, volumetric light, bloom and grading.
// Quest look: one pass straight to the headset, with the same grade applied inside the materials.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { lit, U } from './lit.js';

// Filmic curve plus a split tone: violet-blue shadows, warm highlights, slightly rich colour
const GRADE = /* glsl */`
vec3 grade(vec3 c){
  c = max(c, 0.);
  c = c*(2.51*c + .03)/(c*(2.43*c + .59) + .14);
  c = clamp(c, 0., 1.);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, 1.14);
  c += vec3(.012, .004, .045) * (1. - smoothstep(0., .35, l));
  c *= mix(vec3(1.), vec3(1.05, 1., .93), smoothstep(.4, 1., l));
  return clamp(c, 0., 1.);
}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }', `${GRADE}\nvec3 CustomToneMapping( vec3 color ) { return grade(color * toneMappingExposure); }`);

/* ---------- sky ---------- */
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d;
      float h(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
      void main(){ vec3 n = normalize(d); float y = max(n.y, 0.);
        vec3 c = mix(vec3(.050, .040, .15), vec3(.012, .020, .095), smoothstep(0., .35, y)); c = mix(c, vec3(.004, .006, .034), smoothstep(.3, 1., y));
        c += vec3(.36, .12, .26) * exp(-y*13.) * .22;
        // distant skyline
        float a = atan(n.x, n.z)*26., id = floor(a), top = .025 + .10*h(vec2(id, 3.)) * (.4 + .6*h(vec2(floor(id/5.), 7.)));
        if (n.y < top) { c = mix(vec3(.016, .018, .07), vec3(.04, .032, .115), exp(-y*24.)); vec2 g = vec2(fract(a)*7., n.y*210.), w = floor(g); vec2 f = fract(g);
          if (h(w + id*13.) > .72 && f.x > .25 && f.x < .8 && f.y > .25 && f.y < .75 && n.y > .004) c += vec3(.8, .5, .24)*.4*h(w*1.7 + id); }
        else { vec2 s = vec2(atan(n.x, n.z)*110., n.y*110.), k = floor(s); float r = h(k); c += step(.985, r) * smoothstep(.14, .0, length(fract(s) - .5)) * (.5 + r) * smoothstep(.05, .4, y); }
        vec3 m = normalize(vec3(-.55, .42, -.72)); float md = dot(n, m); c += vec3(1.5, 1.42, 1.25) * smoothstep(.99915, .9993, md) * (.75 + .25*h(floor(n.xy*70.))) + vec3(.16, .18, .34) * pow(max(md, 0.), 60.);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), mat); m.frustumCulled = false; m.renderOrder = -10; m.name = 'sky';
  return m;
}
export function makeEnv(renderer) {
  const s = new THREE.Scene(); s.add(makeSky()); const p = new THREE.PMREMGenerator(renderer);
  const box = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  box('#ffb066', 5, 10, 5, 2, .4, 2, 7); box('#ff5a7a', 5, -10, 4, -4, .4, 1.4, 5); box('#5fe9ff', 5, 3, 3.4, -11, 6, .8, .4); box('#ffc27a', 9, -5, 8, 7, 1.4, .2, 1.4); box('#ffc27a', 9, 6, 8, 8, 1.4, .2, 1.4); box('#8f9cff', 1.6, 0, 13, 0, 9, .2, 9);
  box('#0a0a12', 1, 0, -4, 0, 40, .5, 40); box('#151628', 1, 13, 2, -3, .5, 9, 30); box('#151628', 1, -13, 2, 3, .5, 9, 30);
  const t = p.fromScene(s, .02, .1, 1000).texture; p.dispose(); return t;
}

/* ---------- wet street ---------- */
export const road = { uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 1 } };
export function makeRoad(surf, P, size) {
  const m = lit(Object.assign(new THREE.MeshStandardMaterial({ ...surf.asphalt, normalScale: new THREE.Vector2(.35, .35), envMapIntensity: .8 }), { name: 'road' }), (s) => {
    Object.assign(s.uniforms, road);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uReflM; varying vec4 vRefl;').replace('#include <uv_vertex>', 'vMapUv = vNormalMapUv = vRoughnessMapUv = (modelMatrix*vec4(position,1.)).xz * .22;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvRefl = uReflM * vec4(vWP, 1.);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uRefl; uniform float uReflOn; varying vec4 vRefl; float puddle, paint;
        float band(float x, float c, float w){ float f = fwidth(x) + .004; return 1. - smoothstep(w - f, w + f, abs(x - c)); }
        float roadPaint(float a, float b, vec2 p){ // a across, b along (from the crossing)
          float A = abs(a), B = abs(b), o = 0.;
          if (B > 12.) { o = max(o, band(A, .16, .06)); o = max(o, band(A, 4.7, .05) * step(fract(p.x*.0 + b*.25), .5)); }
          o = max(o, band(B, 9.0, 1.15) * step(A, 6.6) * smoothstep(.0, .06, .27 - abs(fract(a*.8) - .5)));
          o = max(o, band(B, 11.2, .17) * step(a*sign(b), -.35) * step(A, 6.6));
          return o; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 pp = vWP.xz, m2 = mod(pp + ${P / 2}., ${P}.) - ${P / 2}.; float rx = step(abs(m2.x), 7.), rz = step(abs(m2.y), 7.);
        paint = 0.; if (rx > .5 && rz < .5) paint = roadPaint(m2.x, m2.y, pp); else if (rz > .5 && rx < .5) paint = roadPaint(-m2.y, m2.x, pp);
        vec4 lowf = texture2D(map, pp*.021); float wl = texture2D(roughnessMap, pp*.017).g, wm = texture2D(roughnessMap, pp*.07 + .3).g;
        float yellow = rx > .5 && rz < .5 ? step(abs(m2.x), .5)*step(12., abs(m2.y)) : step(abs(m2.y), .5)*step(12., abs(m2.x));
        diffuseColor.rgb *= .75 + lowf.r*1.6;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.62, .6, .55), vec3(.75, .45, .08), yellow), paint * (.5 + .4*smoothstep(.80, .68, wm)));
        puddle = smoothstep(.735, .765, wl*.6 + wm*.4);
        diffuseColor.rgb *= 1. - .45*puddle;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.42, .06, puddle);')
      .replace('#include <normal_fragment_maps>', 'vec3 flatN = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(normal, flatN, puddle*.93));')
      .replace('#include <opaque_fragment>', `
        vec3 V = normalize(cameraPosition - vWP), N2 = inverseTransformDirection(normal, viewMatrix);
        float F = .05 + .95*pow(1. - max(dot(N2, V), 0.), 5.); float wet = mix(.38, 1., puddle);
        if (uReflOn > .5) {
          vec2 uv = vRefl.xy/vRefl.w + N2.xz*vec2(.055, .09)*mix(1., .35, puddle); vec3 r = vec3(0.); float W = 0., lod = mix(3.2, .4, puddle), sp = mix(.05, .008, puddle);
          for (int i = -3; i <= 3; i++) { float w = 1. - abs(float(i))*.22; r += textureLod(uRefl, uv + vec2(0., float(i)*sp), lod).rgb * w; W += w; }
          outgoingLight = outgoingLight*(1. - F*wet*.7) + min(r/W, vec3(1.1)) * (F*.55 + .09) * wet; // capped so puddles never bloom
        } else outgoingLight += texture2D(uLM, (vWP.xz - V.xz*3.)/480. + .5).rgb * (F*.9 + .05) * wet * .35;
        #include <opaque_fragment>`);
  });
  const g = new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2), r = new THREE.Mesh(g, m); r.receiveShadow = true; r.name = 'road'; return r;
}

/* ---------- cheap light cones for the headset ---------- */
export function makeCones(lamps) {
  const g = new THREE.CylinderGeometry(.35, 3.6, 5.9, 20, 1, true).translate(0, -2.95, 0);
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float h, f; void main(){ h = -position.y/5.9; vec4 p = modelViewMatrix*instanceMatrix*vec4(position, 1.); vec3 n = normalize(normalMatrix*normal); f = pow(abs(dot(n, normalize(p.xyz))), 1.6); gl_Position = projectionMatrix*p; f *= exp(p.z*.016); }',
    fragmentShader: 'varying float h, f; void main(){ float a = f*pow(1. - h, 1.7)*.2; gl_FragColor = vec4(vec3(1., .72, .42)*a, 1.); }' }), lamps.length);
  const M = new THREE.Matrix4(); lamps.forEach((p, i) => m.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z))); m.computeBoundingSphere(); m.name = 'cones'; return m;
}

/* ---------- desktop pipeline ---------- */
const NL = 14;
export class Pipeline {
  constructor(renderer, scene, roadMesh) {
    this.r = renderer; this.scene = scene; this.road = roadMesh; const hf = { type: THREE.HalfFloatType };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...hf, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4);
    this.mix = new THREE.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: false }); this.vol = new THREE.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: false });
    this.refl = new THREE.WebGLRenderTarget(4, 4, { ...hf, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); road.uRefl.value = this.refl.texture;
    this.vcam = new THREE.PerspectiveCamera(); this.vcam.matrixAutoUpdate = true;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .34, .55, 1.0);
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
    this.vq = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: vs,
      uniforms: { tD: { value: this.main.depthTexture }, iP: { value: new THREE.Matrix4() }, cW: { value: new THREE.Matrix4() }, L: { value: Array.from({ length: NL }, () => new THREE.Vector4()) }, uHeadPos: U.uHeadPos, uHeadDir: U.uHeadDir, uHeadCol: U.uHeadCol, uSirenPos: U.uSirenPos, uSirenDir: U.uSirenDir, uSirenOn: U.uSirenOn, uTime: U.uTime },
      fragmentShader: `varying vec2 vUv; uniform sampler2D tD; uniform mat4 iP, cW; uniform vec4 L[${NL}]; uniform vec3 uHeadPos, uHeadDir, uHeadCol, uSirenPos; uniform vec2 uSirenDir; uniform float uSirenOn, uTime;
        float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }
        void main(){
          float z = texture2D(tD, vUv).r; vec4 v = iP*vec4(vUv*2. - 1., z*2. - 1., 1.); v /= v.w; vec3 ro = cW[3].xyz, rd = (cW*vec4(v.xyz, 1.)).xyz - ro; float D = min(length(rd), 75.); rd = normalize(rd);
          float j = ign(gl_FragCoord.xy); vec3 sum = vec3(0.);
          // Each lamp is marched only over the stretch of the ray that crosses its cone
          for (int i = 0; i < ${NL}; i++) { vec4 l = L[i]; if (l.w <= 0.) continue; vec3 o = l.xyz - vec3(0., 3., 0.) - ro; float b = dot(o, rd), h2 = dot(o, o) - b*b, R = 5.2; if (h2 > R*R) continue; float q = sqrt(R*R - h2), a = max(b - q, 0.), e = min(b + q, D); if (e <= a) continue;
            float ds = (e - a)/8.; for (int k = 0; k < 8; k++) { vec3 p = ro + rd*(a + (float(k) + j)*ds), d = p - l.xyz; float y = -d.y; if (y < 0.) continue; float r = length(d.xz)/(.22 + y*.62); sum += vec3(1., .7, .4) * l.w * ds * (1. - smoothstep(.45, 1., r)) / (1. + y*y*.35) * .075; } }
          float ds = min(D, 42.)/18.; for (int k = 0; k < 18; k++) { vec3 p = ro + rd*(float(k) + j)*ds, d = p - uHeadPos; float l = length(d); d /= l; float c = smoothstep(.90, .995, dot(d, uHeadDir)); sum += uHeadCol*c/(1. + l*l*.03)*ds*.011;
            if (uSirenOn > 0.) { vec3 s = p - uSirenPos; float S = length(s); s /= S; float bm = pow(max(dot(normalize(s.xz + 1e-4), uSirenDir), 0.), 40.)*exp(-abs(s.y)*7.); sum += vec3(1., .06, .04)*uSirenOn*bm/(1. + S*S*.05)*ds*.10; } }
          // thin ground mist that picks up the city glow
          float mist = 0.; if (rd.y < -.001 || rd.y > .001) { float A = exp(-max(ro.y, 0.)*.35)*(1. - exp(-rd.y*.35*D))/(rd.y*.35); mist = min(A, 60.); } sum += vec3(.05, .03, .11)*mist*.004;
          gl_FragColor = vec4(sum, 1.); }` }));
    this.mq = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: vs, uniforms: { t: { value: this.main.texture }, v: { value: this.vol.texture }, px: { value: new THREE.Vector2() } },
      fragmentShader: 'varying vec2 vUv; uniform sampler2D t, v; uniform vec2 px; void main(){ vec3 s = vec3(0.); for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) s += texture2D(v, vUv + (vec2(x, y) - .5)*px).rgb; gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(30.)) + s/16., 1.); }' }));
    this.fq = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: vs, uniforms: { t: { value: this.mix.texture }, e: { value: 1 }, uTime: U.uTime },
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float e, uTime; ${GRADE.replace('grade(', 'filmGrade(')}
        void main(){ vec2 q = vUv - .5; vec3 c = texture2D(t, vUv).rgb; c *= e*(1. - dot(q, q)*.85); c = filmGrade(c); gl_FragColor = sRGBTransferOETF(vec4(c, 1.)); gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + fract(uTime)*61., vec2(12.9898, 78.233)))*43758.5453) - .5)*.012; }` }));
  }
  setSize(w, h) { w = Math.max(2, w | 0); h = Math.max(2, h | 0); this.main.setSize(w, h); this.mix.setSize(w, h); this.vol.setSize(w >> 1, h >> 1); this.refl.setSize(w >> 1, h >> 1); this.bloom.setSize(w, h); this.mq.material.uniforms.px.value.set(2 / w, 2 / h); }
  mirror(cam) { // draw the city from below the street; the road samples it in screen space
    const v = this.vcam, up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), d = new THREE.Vector3(); cam.updateMatrixWorld(); p.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(d); up.set(0, 1, 0).transformDirection(cam.matrixWorld);
    v.position.set(p.x, -p.y, p.z); v.up.set(up.x, -up.y, up.z).negate(); // keep winding: reflect the basis, flip the image
    v.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse); v.updateMatrixWorld();
    road.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    this.road.visible = false; this.r.setRenderTarget(this.refl); this.r.clear(); this.r.render(this.scene, v); this.road.visible = true; // this pass also refreshed the shadow map, so the main pass can reuse it
  }
  render(cam, city, exposure) { const lamps = city.lamps;
    const r = this.r, u = this.vq.material.uniforms, c = cam.getWorldPosition(new THREE.Vector3());
    city.coarse(true); this.mirror(cam); city.coarse(false); r.shadowMap.autoUpdate = false; r.setRenderTarget(this.main); r.clear(); r.render(this.scene, cam); r.shadowMap.autoUpdate = true;
    const near = lamps.map((p) => [p, p.distanceTo(c)]).sort((a, b) => a[1] - b[1]); const last = near[Math.min(NL, near.length - 1)][1];
    u.L.value.forEach((l, i) => l.set(near[i][0].x, near[i][0].y, near[i][0].z, Math.min(1, (last - near[i][1]) / 9)));
    u.iP.value.copy(cam.projectionMatrixInverse); u.cW.value.copy(cam.matrixWorld);
    r.setRenderTarget(this.vol); this.vq.render(r); r.setRenderTarget(this.mix); this.mq.render(r);
    this.bloom.render(r, null, this.mix, 0, false);
    this.fq.material.uniforms.e.value = exposure; r.setRenderTarget(null); this.fq.render(r);
  }
}
