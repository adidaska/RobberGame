// Small modelling helpers: build coloured parts and merge them into one geometry.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rng = (a) => () => {
  a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

// c colour, r roughness, m metalness, e emissive, t tint amount, p position, o rotation, s scale
export function part(g, { c = '#fff', r = .7, m = 0, e = 0, t = 0, p = [0, 0, 0], o = [0, 0, 0], s = [1, 1, 1], rig = null, flat = false } = {}) {
  g = g.index ? g.toNonIndexed() : g.clone();
  if (flat) g.computeVertexNormals();
  g.applyMatrix4(M.compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...o)), new THREE.Vector3(...s)));
  const n = g.attributes.position.count, col = new Float32Array(n * 3), am = new Float32Array(n * 4);
  C.set(c);
  for (let i = 0; i < n; i++) { col.set([C.r, C.g, C.b], i * 3); am.set([r, m, e, t], i * 4); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position);
  out.setAttribute('normal', g.attributes.normal);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('aM', new THREE.BufferAttribute(am, 4));
  if (rig) {
    const a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) a.set(rig, i * 2);
    out.setAttribute('aRig', new THREE.BufferAttribute(a, 2));
  }
  return out;
}
export const merge = (parts) => mergeGeometries(parts.flat());

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const ball = (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b);
export const ring = (R, r, a = 6, b = 20, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc);
export const tube = (pts, r, seg = 16, sides = 6, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', .3), seg, r, sides, closed);

export function roundRect(w, d, r) {
  const s = new THREE.Shape(), x = w / 2, y = d / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// Flat slab with rounded corners, lying on y = 0..h
export function slab(w, d, h, r, seg = 6) {
  return new THREE.ExtrudeGeometry(roundRect(w, d, r), { depth: h, bevelEnabled: false, curveSegments: seg }).rotateX(-Math.PI / 2);
}
// Neon tube following a slab's edge
export function slabTube(w, d, r, rad, y) {
  const pts = roundRect(w, d, r).getPoints(6).map((p) => new THREE.Vector3(p.x, y, -p.y));
  pts.pop();
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0), 72, rad, 5, true);
}

// Skin a surface through cross-sections along z. Each station: {z, w half width, y0, y1, x centre, n squareness}
export function loft(st, around = 24) {
  const pos = [], idx = [];
  const sgnpow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (const { z, w, y0, y1, x = 0, n = 4 } of st) for (let i = 0; i < around; i++) {
    const a = (i + .5) / around * Math.PI * 2;
    pos.push(x + w * sgnpow(Math.cos(a), 2 / n), (y0 + y1) / 2 + (y1 - y0) / 2 * sgnpow(Math.sin(a), 2 / n), z);
  }
  for (let s = 0; s < st.length - 1; s++) for (let i = 0; i < around; i++) {
    const j = (i + 1) % around, a = s * around + i, b = s * around + j, c = a + around, d = b + around;
    idx.push(a, b, c, b, d, c);
  }
  for (const [s, f] of [[0, 1], [st.length - 1, 0]]) {
    const q = st[s], k = pos.length / 3; pos.push(q.x || 0, (q.y0 + q.y1) / 2, q.z);
    for (let i = 0; i < around; i++) { const a = s * around + i, b = s * around + (i + 1) % around; f ? idx.push(k, b, a) : idx.push(k, a, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Smooth interpolation of sparse stations
export function stations(keys, n) {
  const out = [], f = ['w', 'y0', 'y1', 'x', 'n'], def = { x: 0, n: 4 };
  for (let i = 0; i <= n; i++) {
    const z = keys[0].z + (keys.at(-1).z - keys[0].z) * i / n;
    let k = 0; while (k < keys.length - 2 && z > keys[k + 1].z) k++;
    const a = keys[k], b = keys[k + 1]; let t = (z - a.z) / (b.z - a.z); t = t * t * (3 - 2 * t);
    const o = { z }; for (const p of f) { const u = a[p] ?? def[p], v = b[p] ?? def[p]; o[p] = u + (v - u) * t; }
    out.push(o);
  }
  return out;
}
