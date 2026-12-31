// 1950s cars, modelled in code. Front of the car is -z.
import * as THREE from 'three';
import { part, merge, box, cyl, ball, ring, tube, loft, stations } from './geo.js';
import { lit, uberMaterial } from './lit.js';
import { makeLivery, LIV } from './textures.js';

const WHEELS = [-1.62, 1.55], WR = .37;
const CH = { c: '#dfe4ea', r: .12, m: 1 };

const hull = (n, a = 32) => loft(stations([
  { z: -2.62, w: .78, y0: .34, y1: .74, n: 5 }, { z: -2.45, w: .9, y0: .28, y1: .86, n: 5 }, { z: -1.6, w: .97, y0: .28, y1: .9, n: 5 },
  { z: 0, w: .98, y0: .26, y1: .9, n: 5 }, { z: 1.5, w: .97, y0: .28, y1: .88, n: 5 }, { z: 2.4, w: .88, y0: .36, y1: .84, n: 5 }, { z: 2.66, w: .76, y0: .46, y1: .74, n: 5 },
], n), a);
const hood = (n = 12, a = 20) => loft(stations([{ z: -2.58, w: .34, y0: .5, y1: .82, n: 3 }, { z: -2.3, w: .5, y0: .6, y1: .98, n: 3 }, { z: -.86, w: .66, y0: .6, y1: 1.07, n: 3 }, { z: -.6, w: .66, y0: .6, y1: .98, n: 3 }], n), a);
const trunk = (n = 12, a = 20) => loft(stations([{ z: 1.0, w: .7, y0: .6, y1: .98, n: 3 }, { z: 1.35, w: .7, y0: .6, y1: 1.04, n: 3 }, { z: 2.3, w: .56, y0: .55, y1: .92, n: 3 }, { z: 2.62, w: .4, y0: .5, y1: .76, n: 3 }], n), a);
const fender = (x) => loft(stations([{ z: -2.66, w: .15, y0: .6, y1: .9, x, n: 2.4 }, { z: -2.45, w: .19, y0: .56, y1: .99, x, n: 2.4 }, { z: -1.4, w: .2, y0: .56, y1: 1.0, x, n: 2.4 }, { z: .1, w: .1, y0: .6, y1: .86, x: x * 1.05, n: 2.4 }], 14), 14);
const fin = (x) => loft(stations([{ z: .2, w: .1, y0: .6, y1: .86, x: x * 1.05, n: 2.4 }, { z: 1.4, w: .17, y0: .56, y1: 1.0, x, n: 2.4 }, { z: 2.5, w: .11, y0: .56, y1: 1.13, x: x * 1.03, n: 2.2 }, { z: 2.74, w: .07, y0: .62, y1: 1.1, x: x * 1.03, n: 2.2 }], 14), 14);
const roof = () => loft(stations([{ z: -.5, w: .56, y0: 1.47, y1: 1.5, n: 3 }, { z: -.3, w: .66, y0: 1.45, y1: 1.56, n: 3 }, { z: .4, w: .69, y0: 1.44, y1: 1.6, n: 3 }, { z: 1.05, w: .62, y0: 1.43, y1: 1.54, n: 3 }, { z: 1.25, w: .54, y0: 1.42, y1: 1.46, n: 3 }], 12), 24);
// Windows: a tapered box, wider at the belt than at the roof
function glass() {
  const b = [[-.8, -.98], [.8, -.98], [.8, 1.62], [-.8, 1.62]], t = [[-.6, -.4], [.6, -.4], [.58, 1.18], [-.58, 1.18]], p = [];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, A = [b[i][0], .9, b[i][1]], B = [b[j][0], .9, b[j][1]], D = [t[i][0], 1.48, t[i][1]], E = [t[j][0], 1.48, t[j][1]]; p.push(...A, ...D, ...B, ...B, ...D, ...E); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
const strut = (a, b, r) => tube([a, a.map((v, i) => (v + b[i]) / 2), b], r, 2, 5);
function pillars(o) {
  const g = [];
  for (const x of [-1, 1]) {
    g.push(part(strut([x * .8, .9, -.96], [x * .6, 1.49, -.4], .032), o), part(strut([x * .82, .9, .14], [x * .635, 1.5, .24], .036), o),
      part(strut([x * .8, .9, 1.55], [x * .585, 1.48, 1.12], .075), o), part(strut([x * .81, .9, 1.0], [x * .62, 1.49, .86], .028), o));
  }
  return g;
}
function wheel(cap = true) {
  const g = [
    part(cyl(WR, WR, .2, 28).rotateZ(Math.PI / 2), { c: '#0c0c0e', r: .9 }),
    part(ring(WR - .035, .035, 6, 28).rotateY(Math.PI / 2), { c: '#0c0c0e', r: .9, p: [.09, 0, 0] }),
    part(new THREE.RingGeometry(.21, .315, 28).rotateY(Math.PI / 2), { c: cap ? '#efeade' : '#7d766a', r: .7, p: [.104, 0, 0] }),
    part(cyl(.205, .205, .03, 24).rotateZ(Math.PI / 2), cap ? { ...CH, p: [.1, 0, 0] } : { c: '#4a2c1c', r: .85, m: .3, p: [.095, 0, 0] }),
  ];
  if (cap) g.push(part(ball(.13, 16, 8), { ...CH, p: [.1, 0, 0], s: [.45, 1, 1] }), part(ring(.17, .012, 5, 24).rotateY(Math.PI / 2), { ...CH, p: [.117, 0, 0] }));
  else for (let k = 0; k < 5; k++) g.push(part(cyl(.022, .022, .05, 6).rotateZ(Math.PI / 2), { c: '#777', r: .5, m: 1, p: [.12, Math.cos(k * 1.257) * .11, Math.sin(k * 1.257) * .11] }));
  return merge(g);
}

// Chrome, lamps and trim shared by the hero cars
function trim(police) {
  const ch = police ? CH : { c: '#8b8377', r: .48, m: .9 }, g = [];
  const bump = (z, dir) => tube([[-.99, .47, z - dir * .42], [-.88, .46, z - dir * .06], [-.4, .45, z], [.4, .45, z], [.88, .46, z - dir * .06], [.99, .47, z - dir * .42]], .062, 24, 8);
  g.push(part(bump(-2.78, -1), police ? ch : { ...ch, o: [0, 0, .035] }), part(bump(2.84, 1), ch));
  g.push(part(bump(-2.77, -1), { ...ch, s: [.97, .5, 1], p: [0, .125, 0] }));
  for (const x of [-.36, .36]) for (const z of [-2.82, 2.88]) g.push(part(ball(.075, 12, 8), { ...ch, p: [x, .47, z], s: [.9, 1.5, .9] }));
  // grille: dark mouth, chrome frame and teeth
  g.push(part(box(1.12, .2, .06), { c: '#050506', r: .6, p: [0, .66, -2.625] }));
  g.push(part(tube([[-.6, .6, -2.63], [-.56, .77, -2.65], [0, .8, -2.68], [.56, .77, -2.65], [.6, .6, -2.63]], .024, 20, 6), ch));
  for (let i = -5; i <= 5; i++) if (police || (i !== 1 && i !== 2 && i !== -4)) g.push(part(cyl(.017, .017, .19, 6), { ...ch, p: [i * .1, .665, -2.665] }));
  g.push(part(box(1.14, .024, .04), { ...ch, p: [0, .665, -2.68] }));
  // hood ornament and centre spear
  g.push(part(loft([{ z: -2.42, w: .008, y0: 1.0, y1: 1.02, n: 2 }, { z: -2.2, w: .026, y0: .99, y1: 1.075, n: 2 }, { z: -1.9, w: .008, y0: 1.02, y1: 1.05, n: 2 }], 8), ch));
  for (const x of [-1, 1]) {
    const dead = !police && x > 0;
    g.push(part(ring(.118, .026, 8, 24), { ...ch, p: [x * .75, .775, -2.665] }));
    g.push(part(ball(.112, 18, 10), dead ? { c: '#0a0a0a', r: .3, p: [x * .75, .775, -2.64], s: [1, 1, .5] } : { c: '#fff2cf', r: .1, e: 5, p: [x * .75, .775, -2.64], s: [1, 1, .5] }));
    g.push(part(ball(.045, 10, 6), { c: '#ff9a2c', r: .2, e: 1.2, p: [x * .75, .58, -2.63] }));
    g.push(part(ball(.075, 12, 8), { c: '#ff1a10', r: .2, e: police || x < 0 ? 3 : 0, p: [x * .775, .9, 2.74], s: [.75, 1.5, .7] }), part(ring(.08, .014, 6, 18), { ...ch, p: [x * .775, .9, 2.755], s: [.8, 1.5, 1] }));
    // side spear, sills, door handles, wheel-arch lips
    if (police || x < 0) g.push(part(tube([[x * .965, .79, -2.2], [x * 1.0, .775, -.8], [x * 1.0, .765, .6], [x * .985, .75, 1.7], [x * .92, .74, 2.45]], .013, 20, 5), ch));
    g.push(part(box(.03, .045, 2.1), { ...ch, p: [x * .955, .3, 0] }));
    for (const z of [-.12, .86]) g.push(part(box(.03, .024, .16), { ...ch, p: [x * 1.0, .835, z] }));
    for (const z of WHEELS) g.push(part(ring(.475, .022, 6, 24, Math.PI).rotateY(Math.PI / 2), { ...(police ? CH : { c: '#57301c', r: .9 }), p: [x * .962, .37, z] }));
    if (police || x < 0) g.push(part(cyl(.01, .01, .16, 6), { ...ch, p: [x * .93, .98, -.72] }), part(cyl(.075, .075, .025, 16).rotateX(Math.PI / 2), { ...ch, p: [x * .96, 1.07, -.72] }));
  }
  for (const z of WHEELS) g.push(part(cyl(.47, .47, 1.72, 24, true).scale(-1, 1, 1).rotateZ(Math.PI / 2), { c: '#050505', r: 1, p: [0, .37, z] }), part(box(.06, .7, .7), { c: '#030303', r: 1, p: [0, .5, z] }));
  g.push(part(box(.34, .15, .015), { c: police ? '#f0c33c' : '#b9ad8a', r: .5, p: [0, .6, 2.70] }), part(box(.27, .075, .02), { c: '#1c2536', r: .6, p: [0, .6, 2.70] }));
  g.push(...pillars(police ? { c: '#ece8dc', r: .3 } : { c: '#54605a', r: .6 }));
  g.push(part(strut([-.52, .98, -.92], [-.05, 1.12, -.78], .008), ch), part(strut([.05, .98, -.92], [.5, 1.12, -.78], .008), ch)); // wipers
  if (police) {
    g.push(part(cyl(.13, .15, .05, 20), { ...CH, p: [0, 1.625, .32] }));
    // roof siren horn and whip aerial
    g.push(part(cyl(.03, .09, .2, 14).rotateX(Math.PI / 2), { ...CH, p: [.32, 1.66, .2] }), part(cyl(.03, .03, .08, 8), { ...CH, p: [.32, 1.6, .24] }));
    g.push(part(cyl(.006, .01, 1.0, 5), { ...CH, p: [-.7, 1.45, 2.1], o: [.22, 0, 0] }));
  } else {
    g.push(part(box(.42, .02, .5), { c: '#7a3a1c', r: .95, p: [.2, 1.05, -1.4], o: [.04, .1, .03] })); // hood patch
    g.push(part(box(.36, .004, .05), { c: '#b8b2a0', r: .9, p: [-.3, 1.3, -.612], o: [.77, 0, .5] })); // tape on the screen
  }
  return merge(g);
}

function interior(police) {
  const seat = { c: police ? '#5b1f22' : '#4a3b2a', r: .6 }, dash = { c: police ? '#1a1d26' : '#33403e', r: .35 }, g = [];
  g.push(part(box(1.56, .2, .34), { ...dash, p: [0, .92, -.86] }), part(cyl(.08, .08, 1.56, 16).rotateZ(Math.PI / 2), { ...dash, p: [0, 1.0, -.73] }));
  g.push(part(box(1.5, .018, .012), { ...CH, p: [0, .93, -.683] }), part(box(1.5, .018, .012), { ...CH, p: [0, .87, -.683] }));
  for (const [x, r] of [[-.36, .085], [-.56, .05], [-.16, .05]]) {
    g.push(part(ring(r, .01, 6, 24), { ...CH, p: [x, .97, -.64] }), part(cyl(r, r, .012, 24).rotateX(Math.PI / 2), { c: '#ffdf9c', r: .4, e: .28, p: [x, .97, -.646] }));
    g.push(part(box(.006, r * .8, .006), { c: '#c22', r: .5, e: 1, p: [x + r * .22, 0.97 + r * .22, -.634], o: [0, 0, -.8] }));
  }
  for (let i = 0; i < 9; i++) g.push(part(box(.012, .06, .012), { ...CH, p: [.08 + i * .03, .99, -.645] })); // radio grille
  g.push(part(box(1.5, .16, .5), { ...seat, p: [0, .62, .35] }), part(box(1.5, .55, .16), { ...seat, p: [0, .84, .62], o: [-.16, 0, 0] }), part(box(1.5, .5, .16), { ...seat, p: [0, .82, 1.4], o: [-.16, 0, 0] }));
  g.push(part(box(1.2, .02, 1.3), { c: '#3d3533', r: .95, p: [0, 1.54, .52] }), part(box(1.9, .02, 3), { c: '#0c0c0c', r: 1, p: [0, .5, .2] }));
  g.push(part(box(.24, .065, .02), { c: '#8b93a4', r: .06, m: 1, p: [0, 1.45, -.4] }));
  for (const x of [-1, 1]) g.push(part(box(.05, .42, 2.3), { ...dash, p: [x * .86, .74, .1] }), part(box(.05, .03, 2.3), { ...CH, p: [x * .85, .955, .1] }));
  return merge(g);
}
function steering() {
  const g = [part(ring(.2, .014, 8, 36), { c: '#efe7d2', r: .35 }), part(ring(.13, .007, 6, 28, Math.PI), { ...CH, o: [0, 0, Math.PI] }), part(cyl(.045, .05, .04, 16).rotateX(Math.PI / 2), CH), part(cyl(.024, .024, .4, 8).rotateX(Math.PI / 2), { c: '#1a1d26', r: .5, p: [0, 0, -.22] })];
  for (const a of [0, Math.PI, Math.PI * 1.5]) g.push(part(box(.19, .02, .012), { ...CH, p: [Math.cos(a) * .1, Math.sin(a) * .1, 0], o: [0, 0, a] }));
  return merge(g);
}

export const EYE = new THREE.Vector3(-.36, 1.27, .36);

export function heroCar(kind) {
  const police = kind === 'police', car = new THREE.Group(), body = new THREE.Group(), L = makeLivery(kind);
  const paintMat = lit(new THREE.MeshPhysicalMaterial({ roughness: police ? .22 : .6, metalness: 0, clearcoat: police ? 1 : .1, clearcoatRoughness: .06 }), (s) => {
    s.uniforms.uSide = { value: L.side }; s.uniforms.uRgh = { value: L.rough }; s.uniforms.uTop = { value: new THREE.Color(L.top) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP, vLN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position; vLN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLP, vLN; uniform sampler2D uSide, uRgh; uniform vec3 uTop;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (abs(vLP.x) > .5) { float a = distance(vLP.yz, vec2(.37, ${WHEELS[0].toFixed(2)})), b = distance(vLP.yz, vec2(.37, ${WHEELS[1].toFixed(2)})); if (min(a, b) < .47) discard; }
        float su = (vLP.z - ${LIV.z0.toFixed(2)})/${(LIV.z1 - LIV.z0).toFixed(2)};
        vec2 suv = vec2(su, (vLP.y - ${LIV.y0.toFixed(2)})/${(LIV.y1 - LIV.y0).toFixed(2)});
        vec4 sd = texture2D(uSide, suv);
        float side = smoothstep(.35, .5, abs(vLN.x)) * step(.6, abs(vLP.x));
        // lettering has to read left to right on both flanks
if (vLP.x > 0. && vLP.z > -.96 && vLP.z < .98) { float m = (vLP.z < .02 ? -.96 : 1.02) - vLP.z; sd = texture2D(uSide, vec2((m - ${LIV.z0.toFixed(2)})/${(LIV.z1 - LIV.z0).toFixed(2)}, suv.y)); }
        vec3 topc = uTop;
        float seam = min(abs(abs(vLP.x) - .56) + step(vLP.z, -2.35), 1.);
        if (vLP.z < -.6 && vLP.y > .8) topc *= .35 + .65*smoothstep(.004, .012, seam);
        ${police ? '' : 'topc = mix(topc, texture2D(uSide, vec2(su, .5 + vLP.x*.45)).rgb, step(.0, vLP.z + .9)*step(vLP.z, 9.)*.8);'}
        diffuseColor.rgb = mix(topc, sd.rgb, side);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, texture2D(uRgh, suv).g, side);');
  });
  paintMat.name = 'paint-' + kind;
  const paintGeo = merge([hull(36), hood(), trunk(), fender(-.75), fender(.75), fin(-.75), fin(.75)].map((g) => part(g)));
  if (!police) { // dents
    const p = paintGeo.attributes.position, N = paintGeo.attributes.normal;
    for (const [x, y, z, r, d] of [[.95, .7, -2.0, .45, .11], [-.95, .6, .5, .4, .07], [.6, 1.0, -1.6, .35, .06], [-.8, .9, 2.4, .4, .1], [.97, .6, 1.0, .3, .07]])
      for (let i = 0; i < p.count; i++) { const k = 1 - Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z) / r; if (k > 0) p.setXYZ(i, p.getX(i) - N.getX(i) * k * d, p.getY(i) - N.getY(i) * k * d, p.getZ(i) - N.getZ(i) * k * d); }
  }
  const uber = uberMaterial('hero', { instanced: false });
  const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; body.add(m); return m; };
  add(paintGeo, paintMat);
  add(part(roof(), { c: police ? '#ece8dc' : '#4c5a56', r: police ? .25 : .7 }), uber);
  add(trim(police), uber);
  const win = add(glass(), lit(Object.assign(new THREE.MeshStandardMaterial({ color: '#0a1016', roughness: .05, metalness: .3, transparent: true, opacity: .62 }), { name: 'glass' })), false);
  const cabin = uberMaterial('cabin', { instanced: false, dim: .3 });
  add(interior(police), cabin, false);
  const wheelRim = new THREE.Group(); wheelRim.position.set(-.36, .96, -.34); wheelRim.rotation.x = -.42;
  const rim = new THREE.Mesh(steering(), cabin); wheelRim.add(rim); body.add(wheelRim);

  let beacon = null;
  if (police) {
    beacon = new THREE.Mesh(part(ball(.12, 20, 12), { c: '#ff1c12', r: .15, e: 1, p: [0, 0, 0], s: [1, 1.25, 1] }), lit(new THREE.MeshStandardMaterial({ color: '#ff2014', emissive: '#ff1a0c', emissiveIntensity: 5, roughness: .2 })));
    beacon.material.name = 'beacon'; beacon.position.set(0, 1.69, .32); body.add(beacon);
  }
  car.add(body);
  const wheels = [], gA = wheel(true), gB = wheel(false);
  WHEELS.forEach((z, a) => [-1, 1].forEach((x) => {
    const st = new THREE.Group(), w = new THREE.Mesh(!police && (a ^ (x > 0)) ? gB : gA, uber);
    st.position.set(x * .85, WR, z); if (x < 0) st.scale.x = 1; w.castShadow = true;
    const flip = new THREE.Group(); flip.rotation.y = x < 0 ? Math.PI : 0; flip.add(w); st.add(flip); car.add(st);
    wheels.push({ steer: a === 0 ? st : null, spin: w, side: x });
  }));
  return { group: car, body, wheels, rim, beacon, win, police };
}

/* ---------- parked civilian cars: one instanced geometry each ---------- */
export function civilian(kind, lo = false) {
  if (lo) {
    const P = { c: '#fff', r: .28, t: 1 }, g = [part(hull(6, 10), P), part(hood(4, 8), P), part(trunk(4, 8), P)];
    if (kind === 'convertible') g.push(part(box(1.4, .3, .14), { c: '#c9483a', p: [0, 1, .6] })); else g.push(part(glass(), { c: '#10181f', r: .06, m: .4 }), part(box(1.25, .1, 1.6), { c: '#fbf4e4', r: .3, p: [0, 1.5, .4] }));
    if (kind === 'taxi') g.push(part(box(.5, .16, .2), { c: '#ffd27a', e: 1.6, p: [0, 1.68, .3] }));
    for (const z of WHEELS) g.push(part(cyl(WR, WR, 2, 10).rotateZ(Math.PI / 2), { c: '#08090b', r: .9, p: [0, WR, z] }), part(cyl(.27, .27, 2.02, 10).rotateZ(Math.PI / 2), { c: '#efeade', p: [0, WR, z] }));
    for (const z of [-2.78, 2.84]) g.push(part(box(1.8, .12, .12), { ...CH, p: [0, .46, z] }));
    return merge(g);
  }
  const P = { c: '#ffffff', r: .28, t: 1 }, D = { c: '#08090b', r: .9 }, g = [];
  g.push(part(hull(14), P), part(hood(), P), part(trunk(), P), part(fender(-.75), P), part(fender(.75), P), part(fin(-.75), P), part(fin(.75), P));
  if (kind === 'convertible') {
    g.push(part(box(1.4, .1, .5), { c: '#e8dcc4', r: .6, p: [0, .93, .3] }), part(box(1.4, .3, .14), { c: '#c9483a', r: .6, p: [0, 1.0, .6] }), part(box(1.4, .3, .14), { c: '#c9483a', r: .6, p: [0, 1.0, 1.1] }));
    g.push(part(box(1.4, .02, 1.7), { c: '#120d0c', r: .9, p: [0, .905, .2] }), part(box(1.3, .4, .02), { c: '#22303c', r: .06, m: .4, p: [0, 1.1, -.74], o: [-.6, 0, 0] }), part(box(1.36, .03, .03), { ...CH, p: [0, 1.27, -.62] }));
  } else {
    g.push(part(glass(), { c: '#10181f', r: .06, m: .4 }), part(roof(), kind === 'taxi' ? { c: '#f6f0dc', r: .3 } : { c: '#fbf4e4', r: .3 }), ...pillars({ c: '#fbf4e4', r: .3 }));
    if (kind === 'taxi') g.push(part(box(.5, .16, .2), { c: '#ffd27a', r: .4, e: 1.6, p: [0, 1.68, .3] }));
  }
  const bump = (z, d) => tube([[-1.0, .47, z - d * .3], [-.5, .45, z], [.5, .45, z], [1.0, .47, z - d * .3]], .06, 10, 6);
  g.push(part(bump(-2.78, -1), CH), part(bump(2.84, 1), CH), part(box(1.1, .2, .05), { ...CH, p: [0, .66, -2.63] }), part(box(1.0, .05, .06), { c: '#111', p: [0, .7, -2.635] }), part(box(1.0, .05, .06), { c: '#111', p: [0, .62, -2.635] }));
  for (const x of [-1, 1]) {
    g.push(part(ball(.11, 10, 6), { c: '#cfd6da', r: .1, m: .5, p: [x * .75, .775, -2.64], s: [1, 1, .5] }), part(ball(.07, 8, 6), { c: '#a01410', r: .2, p: [x * .775, .9, 2.73], s: [.8, 1.5, .7] }));
    g.push(part(box(.02, .03, 4.4), { ...CH, p: [x * .985, .77, 0] }));
    for (const z of WHEELS) g.push(part(cyl(.47, .47, .04, 18).rotateZ(Math.PI / 2), { ...D, p: [x * .955, .37, z] }), part(cyl(WR, WR, .16, 18).rotateZ(Math.PI / 2), { ...D, p: [x * .92, WR, z] }), part(cyl(.28, .28, .02, 16).rotateZ(Math.PI / 2), { c: '#efeade', p: [x * 1.0, WR, z] }), part(ball(.18, 10, 6), { ...CH, p: [x * 1.0, WR, z], s: [.25, 1, 1] }));
  }
  return merge(g);
}
