// Procedural 1950s city. Everything repeated is instanced, grouped in 2x2-block chunks so that
// chunks outside the view or beyond the fog cost nothing.
import * as THREE from 'three';
import { part, merge, box, cyl, ball, ring, tube, slab, slabTube, rng } from './geo.js';
import { lit, uberMaterial, LM_SIZE, U } from './lit.js';
import { SIGNS } from './textures.js';
import { civilian } from './vehicles.js';

export const P = 64, N = 6, LOT = 21, WALK = 25; // block pitch, blocks per side, half building lot, half kerb line
export const PLAY = 2 * P + 10.2;                // the barricade line: level with the outer buildings' fronts
const CH = { c: '#d9dee3', r: .15, m: 1 }, IRON = { c: '#24463c', r: .45, m: .3 }, STONE = { c: '#d8cdb8', r: .8 };

/* ---------- instanced kit ---------- */
function kit() {
  const k = {}, W = { c: '#efe6d2', r: .6 };
  const pane = (w, h, p, e = .42) => part(new THREE.PlaneGeometry(w, h), { c: '#ffffff', r: .08, m: 0, e, p });
  // Window faces +z, origin at centre, 1.3 x 1.9
  const frame = (hi) => [
    part(box(1.3, .1, .14), { ...W, p: [0, .95, .05] }), part(box(1.56, .13, .3), { ...STONE, p: [0, -1.0, .12] }), part(box(1.56, .18, .2), { ...STONE, p: [0, 1.1, .08] }),
    ...(hi ? [part(box(.1, 1.9, .14), { ...W, p: [-.62, 0, .05] }), part(box(.1, 1.9, .14), { ...W, p: [.62, 0, .05] }), part(box(1.2, .08, .1), { ...W, p: [0, .03, .05] }), part(box(.05, 1.8, .06), { ...W, p: [0, 0, .04] })] : []),
  ];
  k.window = { hi: merge([...frame(true), pane(1.24, 1.86, [0, 0, .02])]), lo: merge([part(box(1.5, .14, .2), { ...STONE, p: [0, -1.0, .1] }), pane(1.24, 1.86, [0, 0, .03])]) };
  // Arched window with shutters
  const sh = { c: '#ffffff', r: .7, t: 1 };
  k.shutter = { hi: merge([...frame(true), pane(1.24, 1.86, [0, 0, .02]), ...[-1, 1].flatMap((x) => [part(box(.5, 1.95, .08), { ...sh, p: [x * .95, 0, .05] }), ...[-.6, -.2, .2, .6].map((y) => part(box(.38, .06, .05), { c: '#c8c8c8', r: .7, t: 1, p: [x * .95, y, .1] }))])]), lo: k.window.lo };
  // Shop front, 1 unit wide module scaled along x: plinth, glass, fascia
  k.shop = { hi: merge([part(box(1, .55, .22), { c: '#ffffff', r: .5, t: 1, p: [0, .275, .08] }), part(box(1, .8, .3), { c: '#ffffff', r: .5, t: 1, p: [0, 3.55, .1] }), part(box(1, .1, .42), { ...STONE, p: [0, 3.98, .14] }),
    ...[-.485, .485, -.16, .16].map((x) => part(box(.03, 2.65, .18), { ...CH, p: [x, 1.85, .08] })), part(box(1, .06, .16), { ...CH, p: [0, 2.6, .08] }), pane(.98, 2.6, [0, 1.85, .03], .425)]) };
  k.door = { hi: merge([part(box(1.5, 3.0, .3), { ...STONE, p: [0, 1.5, .05] }), part(box(1.1, 2.4, .1), { c: '#ffffff', r: .4, t: 1, p: [0, 1.2, .2] }), pane(.8, .9, [0, 1.7, .26]), pane(1.1, .4, [0, 2.7, .21]), part(ball(.05, 8, 6), { c: '#e0b04a', m: 1, r: .2, p: [.42, 1.1, .29] }), part(box(1.9, .17, .8), { ...STONE, p: [0, .08, .45] })]) };
  // Striped awning, 1 unit wide
  { const n = 9, g = []; for (let i = 0; i < n; i++) { const x = (i + .5) / n - .5, o = i % 2 ? { c: '#f4ecd8', r: .85 } : { c: '#ffffff', r: .85, t: 1 }; g.push(part(box(1 / n, .05, 1.75), { ...o, p: [x, .34, .8], o: [.44, 0, 0] }), part(cyl(.5 / n, .5 / n, .05, 8).rotateX(Math.PI / 2), { ...o, p: [x, -.1, 1.57], s: [1, 3.4, 1] })); } k.awning = { hi: merge(g) }; }
  k.cornice = { hi: merge([part(box(1, .22, .3), { ...STONE, t: .35, p: [0, .1, .1] }), part(box(1, .22, .55), { ...STONE, t: .35, p: [0, .32, .2] }), part(box(1, .16, .8), { ...STONE, t: .35, p: [0, .5, .3] }), ...Array.from({ length: 10 }, (_, i) => part(box(.035, .2, .34), { ...STONE, t: .35, p: [(i + .5) / 10 - .5, .02, .24] }))]) };
  k.belt = { hi: part(box(1, .24, .22), { ...STONE, t: .25, p: [0, 0, .08] }) };
  k.neon = { hi: part(cyl(.055, .055, 1, 6).rotateZ(Math.PI / 2), { c: '#ffffff', e: 3.2, r: .4 }) };
  k.escape = { hi: merge([part(box(3.2, .05, 1.1), { c: '#1b1d22', r: .6, m: .5, p: [0, 0, .62] }), ...[.45, .9].flatMap((y) => [part(box(3.2, .04, .04), { c: '#1b1d22', r: .6, m: .5, p: [0, y, 1.15] }), ...[-1.6, 1.6].map((x) => part(box(.04, .04, 1.1), { c: '#1b1d22', r: .6, p: [x, y, .62] }))]),
    ...Array.from({ length: 9 }, (_, i) => part(box(.03, .9, .03), { c: '#1b1d22', r: .6, p: [-1.6 + i * .4, .45, 1.15] })), ...[.45, .95].map((z) => part(box(4.1, .08, .05), { c: '#1b1d22', r: .6, p: [0, -1.65, z], o: [0, 0, .93] })), ...Array.from({ length: 8 }, (_, i) => part(box(.24, .03, .5), { c: '#1b1d22', r: .6, p: [-1.08 + i * .31, -3.1 + i * .415, .7] }))]) };
  // Street furniture
  const lampPts = [[0, 5.2, 0], [0, 6.3, .1], [0, 6.75, .75], [0, 6.6, 1.55], [0, 6.35, 1.8]];
  k.lamp = { hi: merge([part(cyl(.19, .26, .5, 10), { ...IRON, p: [0, .25, 0] }), part(cyl(.13, .19, .5, 10), { ...IRON, p: [0, .7, 0] }), part(cyl(.065, .1, 4.6, 8), { ...IRON, p: [0, 3.1, 0] }), part(ring(.1, .035, 5, 10).rotateX(Math.PI / 2), { ...IRON, p: [0, 5.2, 0] }), part(tube(lampPts, .05, 14, 6), IRON), part(tube([[0, 5.3, 0], [0, 5.5, .5], [0, 6.1, .62], [0, 6.72, .7]], .025, 8, 5), IRON),
    part(cyl(.07, .42, .34, 16, true), { ...IRON, p: [0, 6.15, 1.8] }), part(cyl(.4, .06, .33, 16, true), { c: '#fff3d8', r: .5, e: .7, p: [0, 6.14, 1.8], o: [Math.PI, 0, 0] }), part(ball(.17, 12, 8), { c: '#ffd9a0', e: 6, p: [0, 6.03, 1.8] })]) };
  const sig = (y, c, i) => [part(ball(.1, 10, 6), { c, e: i, r: .3, p: [0, y, .13] }), part(cyl(.13, .13, .16, 10, true).rotateX(Math.PI / 2), { c: '#6b4a10', r: .5, p: [0, y + .02, .18] })];
  const head = (green) => [part(box(.36, 1.05, .3), { c: '#d99a1c', r: .4 }), ...sig(.32, green ? '#3a0808' : '#ff2a1a', green ? .3 : 5), ...sig(0, '#5a3a06', .4), ...sig(-.32, green ? '#35ffa0' : '#062a18', green ? 4 : .3)];
  const place = (gs, p, ry) => gs.map((g) => g.clone().rotateY(ry).translate(...p));
  k.signal = { hi: merge([part(cyl(.07, .12, 5.4, 8), { ...IRON, p: [0, 2.7, 0] }), part(cyl(.18, .22, .5, 10), { ...IRON, p: [0, .25, 0] }), part(tube([[0, 5.2, 0], [0, 5.5, 1.2], [0, 5.55, 3.6]], .045, 10, 6), IRON), ...place(head(true), [0, 4.95, 3.5], Math.PI / 2), ...place(head(true), [0, 4.95, 3.5], -Math.PI / 2).map((g) => g), ...place(head(false), [0, 3.4, .2], 0)]) };
  k.hydrant = { hi: merge([part(cyl(.15, .17, .55, 12), { c: '#d5281f', r: .35, p: [0, .3, 0] }), part(cyl(.2, .2, .06, 12), { c: '#d5281f', r: .35, p: [0, .06, 0] }), part(ball(.17, 12, 6), { c: '#d5281f', r: .35, p: [0, .58, 0], s: [1, .9, 1] }), part(cyl(.05, .05, .1, 6), { c: '#e8c25a', m: .8, r: .3, p: [0, .76, 0] }), part(cyl(.07, .07, .46, 8).rotateZ(Math.PI / 2), { c: '#e8c25a', m: .8, r: .3, p: [0, .42, 0] }), part(cyl(.09, .09, .2, 8).rotateX(Math.PI / 2), { c: '#e8c25a', m: .8, r: .3, p: [0, .4, .14] })]) };
  k.mail = { hi: merge([part(box(.56, .7, .5), { c: '#24509a', r: .35, p: [0, .75, 0] }), part(cyl(.25, .25, .56, 14).rotateZ(Math.PI / 2), { c: '#24509a', r: .35, p: [0, 1.1, 0] }), part(box(.4, .04, .05), { c: '#c33226', p: [0, 1.05, .25] }), ...[[-.22, -.18], [.22, -.18], [-.22, .18], [.22, .18]].map(([x, z]) => part(box(.07, .42, .07), { c: '#1b3a70', p: [x, .21, z] }))]) };
  const PH = { c: '#c02a22', r: .3 };
  k.phone = { hi: merge([part(box(1.0, .16, 1.0), { ...PH, p: [0, .08, 0] }), part(box(1.05, .3, 1.05), { ...PH, p: [0, 2.45, 0] }), part(box(.85, .12, .85), { ...PH, p: [0, 2.65, 0] }), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(box(.1, 2.3, .1), { ...PH, p: [x * .45, 1.25, z * .45] })), part(box(.8, .16, 1.07), { c: '#fff3d0', e: 1.6, p: [0, 2.45, 0] }), part(box(1.07, .16, .8), { c: '#fff3d0', e: 1.6, p: [0, 2.45, 0] }),
    ...[.75, 1.3, 1.85].flatMap((y) => [part(box(.82, .04, .92), { ...PH, p: [0, y, 0] })]), part(box(.8, 2.1, .02), { c: '#8fdcd8', e: .32, r: .1, p: [0, 1.25, .44] }), part(box(.8, 2.1, .02), { c: '#8fdcd8', e: .32, r: .1, p: [0, 1.25, -.44] }), part(box(.02, 2.1, .8), { c: '#8fdcd8', e: .32, r: .1, p: [.44, 1.25, 0] }), part(box(.02, 2.1, .8), { c: '#8fdcd8', e: .32, r: .1, p: [-.44, 1.25, 0] })]) };
  k.bench = { hi: merge([...[0, .14, .28].map((z) => part(box(1.7, .05, .11), { c: '#8a5a33', r: .7, p: [0, .48, z - .1] })), ...[.66, .84].map((y) => part(box(1.7, .11, .05), { c: '#8a5a33', r: .7, p: [0, y, -.2] })), ...[-.7, .7].map((x) => part(box(.06, .9, .4), { ...IRON, p: [x, .4, 0], s: [1, .55, 1] }))]) };
  k.bin = { hi: merge([part(cyl(.26, .22, .75, 14), { ...IRON, p: [0, .38, 0] }), part(ring(.26, .03, 6, 16).rotateX(Math.PI / 2), { ...IRON, p: [0, .76, 0] })]) };
  const L = (c, x, y, z, s) => part(new THREE.IcosahedronGeometry(1, 1), { c, r: .85, t: 1, p: [x, y, z], s: [s, s * .86, s], o: [x, y, z], flat: true });
  k.tree = { hi: merge([part(tube([[0, 0, 0], [.05, 1.4, 0], [-.05, 2.6, .05]], .12, 6, 6), { c: '#5a3a2a', r: .9 }), part(tube([[0, 1.9, 0], [.5, 2.6, .2], [.7, 3.1, .3]], .06, 5, 5), { c: '#5a3a2a', r: .9 }), L('#fff', 0, 3.6, 0, 1.25), L('#ddd', .9, 3.2, .4, .85), L('#eee', -.8, 3.1, -.3, .9), L('#f4f4f4', .1, 4.4, -.2, .85), L('#ccc', -.2, 3.0, .85, .7), part(box(1.3, .05, 1.3), { c: '#241a16', r: 1, p: [0, .02, 0] })]) };
  // Rooftops
  const wood = { c: '#7a4a30', r: .85 };
  k.tank = { hi: merge([part(cyl(1.5, 1.6, 2.6, 16), { ...wood, p: [0, 3.6, 0] }), part(cyl(.08, 1.75, 1.1, 16), { c: '#4a5560', r: .6, p: [0, 5.45, 0] }), ...[2.7, 3.6, 4.5].map((y) => part(ring(1.58, .035, 4, 20).rotateX(Math.PI / 2), { c: '#2b2b2e', p: [0, y, 0] })), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(box(.14, 2.4, .14), { c: '#2b2b2e', p: [x, 1.2, z] })), part(box(2.3, .1, .1), { c: '#2b2b2e', p: [0, 1.2, 1], o: [0, 0, .7] }), part(box(2.3, .1, .1), { c: '#2b2b2e', p: [0, 1.2, 1], o: [0, 0, -.7] })]) };
  k.vent = { hi: merge([part(box(1.8, 1.0, 1.3), { c: '#8b949c', r: .5, m: .4, p: [0, .55, 0] }), part(cyl(.45, .45, .12, 14), { c: '#2a2d33', r: .6, p: [0, 1.1, 0] }), part(cyl(.18, .18, 1.6, 8), { c: '#8b949c', r: .4, m: .6, p: [1.5, .8, .3] }), part(cyl(.3, .1, .3, 8), { c: '#8b949c', r: .4, m: .6, p: [1.5, 1.7, .3] })]) };
  k.chimney = { hi: merge([part(box(.9, 1.8, .9), { c: '#8a4636', r: .9, p: [0, .9, 0] }), part(box(1.1, .16, 1.1), { ...STONE, p: [0, 1.8, 0] }), part(cyl(.14, .18, .5, 8), { c: '#b0603f', p: [-.2, 2.1, 0] }), part(cyl(.14, .18, .5, 8), { c: '#b0603f', p: [.22, 2.1, 0] })]) };
  k.aerial = { hi: merge([part(cyl(.03, .03, 3, 5), { c: '#99a', m: .8, p: [0, 1.5, 0] }), ...[2.9, 2.6, 2.3].map((y, i) => part(cyl(.018, .018, 1.7 - i * .3, 4).rotateZ(Math.PI / 2), { c: '#99a', m: .8, p: [0, y, 0] }))]) };
  // Police sawhorse: striped beam on two A-frames with a red lantern
  { const legs = [-.95, .95].flatMap((x) => [-1, 1].map((d) => part(box(.09, 1.15, .07), { c: '#d9cdb2', r: .8, p: [x, .54, d * .2], o: [d * -.36, 0, 0] })));
    const beam = Array.from({ length: 8 }, (_, i) => part(box(.3, .26, .09), { c: i % 2 ? '#f4ecd8' : '#d9481f', r: .6, p: [-1.05 + i * .3, 1.0, 0] }));
    k.barrier = { hi: merge([...legs, ...beam, part(box(2.1, .1, .06), { c: '#d9cdb2', r: .8, p: [0, .45, 0] }), part(cyl(.08, .1, .07, 10), { c: '#22252b', r: .5, p: [.9, 1.17, 0] }), part(cyl(.075, .075, .16, 10), { c: '#ff2a16', e: 3.5, r: .2, p: [.9, 1.28, 0] }), part(cyl(.03, .09, .07, 10), { c: '#22252b', r: .5, p: [.9, 1.39, 0] })]) }; }
  k.bollard = { hi: merge([part(cyl(.17, .2, .95, 10), { c: '#f4ecd8', r: .7, p: [0, .48, 0] }), part(cyl(.185, .19, .2, 10), { c: '#d9481f', r: .6, p: [0, .66, 0] }), part(ball(.17, 10, 6), { c: '#f4ecd8', r: .7, p: [0, .95, 0], s: [1, .5, 1] })]) };
  for (const t of ['sedan', 'convertible', 'taxi']) k[t] = { hi: civilian(t), lo: civilian(t, true) };
  k.lamp.lo = merge([part(cyl(.08, .16, 5.4, 5, true), { ...IRON, p: [0, 2.7, 0] }), part(tube(lampPts, .05, 5, 4), IRON), part(cyl(.07, .42, .34, 8, true), { ...IRON, p: [0, 6.15, 1.8] }), part(ball(.17, 6, 4), { c: '#ffd9a0', e: 6, p: [0, 6.03, 1.8] })]);
  { const h = (g) => [part(box(.36, 1.05, .3), { c: '#d99a1c', r: .4 }), part(box(.17, .17, .1), { c: g ? '#35ffa0' : '#ff2a1a', e: g ? 4 : 5, p: [0, g ? -.32 : .32, .14] })];
    k.signal.lo = merge([part(cyl(.07, .12, 5.4, 5, true), { ...IRON, p: [0, 2.7, 0] }), part(tube([[0, 5.2, 0], [0, 5.5, 1.2], [0, 5.55, 3.6]], .045, 5, 4), IRON), ...place(h(true), [0, 4.95, 3.5], Math.PI / 2), ...place(h(true), [0, 4.95, 3.5], -Math.PI / 2), ...place(h(false), [0, 3.4, .2], 0)]); }
  { const b = (c, x, y, z, s) => part(new THREE.IcosahedronGeometry(1, 0), { c, r: .85, t: 1, p: [x, y, z], s: [s, s * .9, s], flat: true });
    k.tree.lo = merge([part(cyl(.1, .13, 2.6, 4, true), { c: '#5a3a2a', r: .9, p: [0, 1.3, 0] }), b('#fff', 0, 3.6, 0, 1.4), b('#ddd', .9, 3.2, .4, 1), b('#eee', -.8, 3.1, -.3, 1.05), b('#f4f4f4', .1, 4.4, -.2, .95)]); }
  k.escape.lo = merge([part(box(3.2, .05, 1.1), { c: '#1b1d22', p: [0, 0, .62] }), part(box(3.2, .05, .04), { c: '#1b1d22', p: [0, .9, 1.15] }), part(box(4.1, .1, .5), { c: '#1b1d22', p: [0, -1.65, .7], o: [0, 0, .93] })]);
  k.tank.lo = merge([part(cyl(1.5, 1.6, 2.6, 8), { ...wood, p: [0, 3.6, 0] }), part(cyl(.08, 1.75, 1.1, 8), { c: '#4a5560', r: .6, p: [0, 5.45, 0] }), part(box(2.1, 2.4, .14), { c: '#1b1b1e', p: [0, 1.2, 0] })]);
  k.bin.lo = part(cyl(.26, .22, .78, 8), { ...IRON, p: [0, .39, 0] });
  k.hydrant.lo = merge([part(cyl(.12, .18, .75, 7), { c: '#d5281f', r: .35, p: [0, .37, 0] }), part(cyl(.07, .07, .46, 5).rotateZ(Math.PI / 2), { c: '#e8c25a', m: .8, r: .3, p: [0, .42, 0] })]);
  k.awning.lo = merge([-.4, -.2, 0, .2, .4].map((x, i) => part(box(.2, .05, 1.75), { c: i % 2 ? '#f4ecd8' : '#ffffff', r: .85, t: i % 2 ? 0 : 1, p: [x, .34, .8], o: [.44, 0, 0] })));
  k.cornice.lo = merge([part(box(1, .22, .3), { ...STONE, t: .35, p: [0, .1, .1] }), part(box(1, .3, .7), { ...STONE, t: .35, p: [0, .42, .25] })]);
  return k;
}

const PAINT = ['#b9453a', '#d9824a', '#dcb25a', '#5d9a8c', '#3f7f93', '#7d94c2', '#cf8a94', '#e4d5b4', '#8fa86a', '#a9674e', '#6a5a8c', '#c9a48a'];
const TRIM = ['#c8372d', '#2f8f83', '#2f5fa8', '#d8902c', '#8a3a7a', '#3c7a3c'];
const CARS = ['#c0392f', '#3fb0ac', '#f0c24a', '#e9e2cf', '#31507f', '#f08a98', '#7fb48a', '#5a2f4a'];
const WARM = ['#ffc777', '#ffb25a', '#ffe0a8', '#ff9d4a'], COOL = ['#7ff0e4', '#8ab8ff'];

export function buildCity(scene, surf, signTex) {
  const R = rng(1957), pick = (a) => a[R() * a.length | 0], K = kit();
  const chunks = new Map(), lights = [], solids = [], parked = [], lamps = [];
  const chunk = (x, z) => { const i = Math.min(2, Math.max(0, Math.floor(x / (2 * P) + 1.5))), j = Math.min(2, Math.max(0, Math.floor(z / (2 * P) + 1.5))), k = i * 3 + j; if (!chunks.has(k)) chunks.set(k, { inst: {}, signs: [], stat: [] }); return chunks.get(k); };
  const o = new THREE.Object3D(), T = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
  const col = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);
  const put = (type, x, y, z, ry = 0, s = [1, 1, 1], tint = WHITE, glow = WHITE) => {
    o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(...s); o.updateMatrix();
    (chunk(x, z).inst[type] ??= []).push({ m: o.matrix.clone(), tint, glow });
  };
  const light = (x, z, r, c, k) => lights.push({ x, z, r, c: col(c, k) });

  // Sign board: lit face(s) from the atlas, with a housing and tube border
  const sign = (name, x, y, z, ry, w, h, { depth = .18, bright = 1, both = false, border = true, glow = .8 } = {}) => {
    const s = SIGNS[name], ch = chunk(x, z), m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), [u0, v0, u1, v1] = s.uv;
    for (const f of both ? [0, Math.PI] : [0]) {
      const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array(12).fill(bright), 3)); g.translate(0, 0, depth / 2 + .012).rotateY(f).applyMatrix4(m); ch.signs.push(g);
    }
    const st = [part(box(w + .12, h + .12, depth), { c: '#1c1a22', r: .4, m: .3 })];
    if (border) for (const f of both ? [1, -1] : [1]) for (const [a, b, c, d] of [[0, h / 2, w, 0], [0, -h / 2, w, 0], [-w / 2, 0, h, 1], [w / 2, 0, h, 1]]) st.push(part(cyl(.035, .035, c, 5).rotateZ(d ? 0 : Math.PI / 2), { c: s.color, e: 3.4, p: [a, b, f * (depth / 2 + .03)] }));
    ch.stat.push(...st.map((g) => g.applyMatrix4(m)));
    if (glow) { const f = new THREE.Vector3(0, 0, 1.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); light(x + f.x, z + f.z, 9, s.color, glow); if (both) light(x - f.x, z - f.z, 9, s.color, glow); }
  };

  const walls = { brick: [], stucco: [], board: [] }, pads = [], roofs = [];
  // Building in a local frame: facade centre at (x,z), facing direction ry
  function building(x, z, ry, w, d, { side = 0, tall = 0, plain = false } = {}) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    const floors = 2 + (R() * 4 | 0) + tall, FH = 3.3, G = 4.1, H = G + floors * FH + .7, kind = R() < .5 ? 'brick' : R() < .75 ? 'stucco' : 'board';
    const tint = pick(PAINT), trim = pick(TRIM), T1 = col(tint), T2 = col(trim);
    const [bx, bz] = at(0, -d / 2); walls[kind].push({ x: bx, z: bz, ry, s: [w, H, d], t: col(tint) }); roofs.push({ x: bx, y: H, z: bz, ry, w, d });
    const n = Math.max(2, Math.floor(w / 2.5)), step = w / n, wt = R() < .3 ? 'shutter' : 'window';
    const glow = () => { const r = R(); return r < .5 ? col('#0b1220', .5) : r < .93 ? col(pick(WARM), .55 + R() * .8) : col(pick(COOL), .8); };
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const [a, b] = at((i + .5) * step - w / 2, .01); put(wt, a, G + f * FH + 1.75, b, ry, [1, 1, 1], T2, glow()); }
    if (side) { const m = Math.max(2, Math.floor(d / 2.8)), q = d / m; for (let f = 0; f < floors; f++) for (let i = 0; i < m; i++) { const [a, b] = at(side * (w / 2 + .01), -(i + .5) * q); put(wt, a, G + f * FH + 1.75, b, ry + side * Math.PI / 2, [1, 1, 1], T2, glow()); } }
    for (const [sw, sx, sz, r2] of [[w, 0, 0, 0], ...(side ? [[d, side * w / 2, -d / 2, side * Math.PI / 2]] : [])]) {
      const [a, b] = at(sx, sz); put('cornice', a, H - .5, b, ry + r2, [sw + (side ? .5 : 0), 1, 1], T1); put('belt', a, G + .1, b, ry + r2, [sw, 1, 1], T1);
      if (floors > 3 && R() < .5) put('belt', a, G + FH * (floors - 1) + .15, b, ry + r2, [sw, 1, 1], T1);
      if (r2) { const [e, g] = at(sx, sz); put('shop', e, .17, g, ry + r2, [sw - .4, 1, 1], T2, col(pick(WARM), .75)); }
    }
    // Street level
    const lit0 = R() < .82, gl = lit0 ? col(R() < .75 ? pick(WARM) : pick(COOL), 1.0) : col('#101826', .6), doorL = R() < .5 ? -1 : 1, sw = w - 2.1;
    { const [a, b] = at(-doorL * 1.0, 0); put('shop', a, .17, b, ry, [sw, 1, 1], T2, gl); if (lit0) { const [e, g] = at(0, 2.6); light(e, g, 6.5, '#' + gl.getHexString(), .5); }
      const [e, g] = at(doorL * (w / 2 - 1.0), 0); put('door', e, .17, g, ry, [1, 1, 1], col(pick(TRIM)), col('#ffc777', .8));
      if (R() < .62 && !plain) put('awning', a, 3.1, b + 0, ry, [sw * .98, 1, 1], T2);
      if (R() < .85 && !plain) { const q = 'h' + (R() * 12 | 0), W = Math.min(sw * .82, 4.6), [i, j] = at(-doorL * 1.0, .34); sign(q, i, 3.75, j, ry, W, W / 4, { glow: .7 }); } }
    if (R() < .42 && !plain) { const q = 'v' + (R() * 8 | 0), h = Math.min(6.4, floors * FH - 1.4), e = (R() < .5 ? -1 : 1) * (w / 2 - .5), [i, j] = at(e, 1.05); sign(q, i, G + h / 2 + 1.0, j, ry + Math.PI / 2, h / 4, h, { both: true, glow: .75, depth: .26 }); const [a, b] = at(e, .3); for (const y of [.3, .8]) put('neon', a, G + 1 + h * y, b, ry + Math.PI / 2, [1.0, .5, .5], WHITE, col('#000')); }
    if (R() < .24) { const cc = pick(['#ff7a3c', '#5fe9ff', '#ff4fa0']), [a, b] = at(0, .5); put('neon', a, H + .1, b, ry, [w, 1, 1], WHITE, col(cc)); if (side) { const [e, g] = at(side * (w / 2 + .5), -d / 2); put('neon', e, H + .1, g, ry + Math.PI / 2, [d, 1, 1], WHITE, col(cc)); } }
    else if (kind === 'brick' && w > 8 && R() < .6) { const [a, b] = at((R() - .5) * (w - 5), .1); for (let f = 1; f < floors; f++) put('escape', a, G + f * FH + .5, b, ry); }
    // Roof
    const [ra, rb] = at((R() - .5) * w * .4, -d * .55), r = R();
    if (r < .22 && w > 7) put('tank', ra, H, rb, ry); else if (r < .6) put('vent', ra, H, rb, ry + R());
    if (R() < .5) { const [a, b] = at(w * .32, -d * .75); put('chimney', a, H, b, ry); } if (R() < .4) { const [a, b] = at(-w * .3, -d * .4); put('aerial', a, H, b, R() * 3); }
    if (R() < .16 && w > 8) { const [a, b] = at(0, -1.2); sign('a' + (R() * 4 | 0), a, H + 3.1, b, ry, 7.2, 3.6, { bright: .5, border: false, glow: 0 }); for (const e of [-2.6, 2.6]) { const [i, j] = at(e, -1.5); chunk(i, j).stat.push(part(box(.16, 4.4, .16), { c: '#2a2d33', r: .6, p: [i, H + 2, j] })); } }
  }

  /* ---------- hand-built landmarks ---------- */
  const stat = (x, z, ry, parts) => { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, .17, z); chunk(x, z).stat.push(...parts.map((g) => g.applyMatrix4(m))); };
  const local = (x, z, ry) => (a, b) => [x + a * Math.cos(ry) + b * Math.sin(ry), z - a * Math.sin(ry) + b * Math.cos(ry)];
  function gasStation(x, z, ry) {
    const W = { c: '#efe3cf', r: .5 }, O = { c: '#ff7a30', e: 3.6 }, C = { c: '#5fe9ff', e: 3 }, g = [];
    g.push(part(slab(13, 8, .55, 2.6), { ...W, p: [0, 4.6, 5] }), part(slabTube(13.05, 8.05, 2.6, .06, 0), { ...O, p: [0, 4.68, 5] }), part(slabTube(13.05, 8.05, 2.6, .06, 0), { ...O, p: [0, 5.08, 5] }));
    g.push(part(slab(11, 6, .02, 2), { c: '#fff0d2', e: .7, p: [0, 4.57, 5] }));
    for (const a of [-3.6, 3.6]) {
      g.push(part(cyl(.3, .34, 4.6, 16), { ...W, p: [a, 2.3, 5] }), part(slab(3.4, 1.2, .2, .5), { ...STONE, p: [a, 0, 5] }));
      for (const e of [-1.05, 1.05]) g.push(part(slab(.62, .5, 1.45, .12), { c: '#d5302a', r: .25, p: [a + e, .2, 5] }), part(box(.44, .34, .52), { c: '#fdf6e2', e: .5, p: [a + e, 1.3, 5] }), part(ball(.24, 14, 10), { c: '#dffcff', e: 2, p: [a + e, 1.95, 5] }), part(tube([[a + e + .33, 1.2, 5], [a + e + .55, .6, 5], [a + e + .36, .5, 5.1]], .025, 8, 5), { c: '#111' }));
    }
    // kiosk with a rounded glass corner, upper bar, corrugated roof
    g.push(part(slab(13, 7, .5, 2), { ...W, p: [0, 0, -4.4] }), part(slab(12.8, 6.8, 2.7, 2), { c: '#7ff4ec', e: .4, r: .1, p: [0, .5, -4.4] }), part(slab(13.4, 7.4, .9, 2.2), { ...W, p: [0, 3.2, -4.4] }), part(slabTube(13.45, 7.45, 2.2, .06, 0), { ...O, p: [0, 3.32, -4.4] }), part(slabTube(13.45, 7.45, 2.2, .06, 0), { ...O, p: [0, 3.98, -4.4] }));
    for (let i = -5; i <= 5; i++) g.push(part(box(.1, 2.7, .1), { ...CH, p: [i * 1.05, 1.85, -.95] }));
    g.push(part(box(5.4, 2.8, 4.4), { c: '#d6b9a6', r: .8, p: [2.6, 5.5, -5] })); for (let i = 0; i < 16; i++) g.push(part(box(.36, .1, 5.6), { c: i % 2 ? '#e8edf2' : '#3a5f94', r: .5, p: [-.25 + i * .38, 7.2, -4.9], o: [.2, 0, 0] }));
    g.push(part(box(1.7, 1.3, .06), { c: '#7ff4ec', e: .7, p: [1.6, 5.7, -2.78] }), part(box(1, 2.1, .08), { c: '#5a3a30', p: [3.9, 5.1, -2.78] }));
    // pylon
    const arch = new THREE.Shape(); arch.moveTo(-1.5, 0); arch.lineTo(1.5, 0); arch.lineTo(1.5, 4.6); arch.absarc(0, 4.6, 1.5, 0, Math.PI); arch.lineTo(-1.5, 0);
    g.push(part(new THREE.ExtrudeGeometry(arch, { depth: .7, bevelEnabled: false, curveSegments: 14 }), { c: '#b8482f', r: .4, p: [-4.2, 5.1, 4.6] }));
    for (const zz of [4.58, 5.32]) g.push(part(tube(arch.getPoints(14).slice(0, -1).map((p) => [p.x, p.y, 0]), .06, 50, 5, true), { ...O, p: [-4.2, 5.1, zz] }));
    stat(x, z, ry, g); const at = local(x, z, ry);
    { const [a, b] = at(-4.2, 5.4); sign('h13', a, 9.6, b, ry, 2.6, .65, { border: false, glow: 0 }); const [e, f] = at(-1.2, 9.1); sign('h13', e, 5.05, f, ry, 2.4, .5, { border: false, glow: 0, depth: .05 }); }
    { const [a, b] = at(-2.7, -.62); sign('h10', a, 3.85, b, ry, 2.8, .66, { border: false, glow: 0 }); }
    for (const [a, b, r, c, k] of [[-3, 5, 10, '#ffdcae', 1.5], [3, 5, 10, '#ffdcae', 1.5], [0, 10, 11, '#ff7a30', .7], [-3, 0, 8, '#7ff4ec', .8], [3, 0, 8, '#7ff4ec', .8]]) { const [e, f] = at(a, b); light(e, f, r, c, k); }
    for (const [a, c, k] of [[-3.6, '#e9e2cf', 'convertible'], [2, '#3fb0ac', 'sedan']]) { const [e, f] = at(a, 7.6); car(k, e, f, ry + Math.PI / 2, c); }
  }
  function diner(x, z, ry) {
    const g = [], S = { c: '#cfd6dc', r: .22, m: .95 }, Rr = { c: '#ff4a5c', e: 3.2 }, C = { c: '#5fe9ff', e: 3 };
    g.push(part(slab(15, 6.4, 1.1, 2.8, 10), S), part(slab(14.8, 6.2, 1.6, 2.7, 10), { c: '#ffd79a', e: .45, r: .1, p: [0, 1.1, 0] }), part(slab(15.2, 6.6, .9, 2.9, 10), S, { p: [0, 2.7, 0] }).translate(0, 2.7, 0), part(slab(14, 5.4, .5, 2.5, 10), { c: '#b8322e', r: .4, p: [0, 3.6, 0] }));
    for (const y of [.25, .5, .75]) g.push(part(slabTube(15.04, 6.44, 2.8, .035, y), { c: '#c8372d', r: .3 }));
    g.push(part(slabTube(15.3, 6.7, 2.9, .06, 0), { ...Rr, p: [0, 2.85, 0] }), part(slabTube(15.3, 6.7, 2.9, .06, 0), { ...C, p: [0, 3.45, 0] }));
    for (let i = -5; i <= 5; i++) if (i) g.push(part(box(.12, 1.6, .12), { ...S, p: [i * 1.05, 1.9, 3.12] }));
    g.push(part(box(1.5, 2.6, .5), { ...S, p: [0, 1.3, 3.2] }), part(box(1.1, 2.1, .1), { c: '#c8372d', r: .3, p: [0, 1.15, 3.45] }), part(cyl(.3, .3, .04, 18).rotateX(Math.PI / 2), { c: '#ffe2ae', e: 1.2, p: [0, 1.6, 3.5] }), part(box(2.4, .18, 1.2), { ...STONE, p: [0, .05, 3.9] }));
    for (let i = 0; i < 6; i++) g.push(part(cyl(.2, .2, .08, 12), { c: '#c8372d', r: .3, p: [-4.4 + i * 1.7, 1.25, 1.8] }));
    for (const a of [-2.7, 2.7]) g.push(part(cyl(.07, .07, 1.2, 8), { ...S, p: [a, 4.6, 1] }));
    stat(x, z, ry, g); const at = local(x, z, ry), [a, b] = at(0, 1.0); sign('h0', a, 5.9, b, ry, 7, 1.75, { glow: 0, both: true });
    for (const [e, f, r, c, k] of [[-5, 5, 8, '#ffb070', .9], [0, 6, 9, '#ff5a6a', .8], [5, 5, 8, '#ffb070', .9], [0, -5, 9, '#5fe9ff', .5]]) { const [i, j] = at(e, f); light(i, j, r, c, k); }
  }
  function theatre(x, z, ry) {
    building(x, z, ry, 16, 16, { tall: 1, plain: true }); const g = [], at = local(x, z, ry);
    g.push(part(slab(9.6, 3.6, 1.5, .7), { c: '#e9dcc0', r: .4, p: [0, 4.0, 1.9] }), part(slab(9, 3.2, .03, .6), { c: '#fff0cc', e: 1, p: [0, 3.96, 1.9] }), part(slabTube(9.7, 3.7, .7, .06, 0), { c: '#ff4f6d', e: 3.4, p: [0, 4.1, 1.9] }), part(slabTube(9.7, 3.7, .7, .06, 0), { c: '#ffcf5a', e: 3.4, p: [0, 5.4, 1.9] }));
    for (let i = 0; i < 22; i++) g.push(part(ball(.07, 6, 4), { c: '#ffe2a0', e: 5, p: [-4.4 + i * .42, 4.28, 3.76] }));
    stat(x, z, ry, g); const [a, b] = at(0, 3.72); sign('h12', a, 4.95, b, ry, 6.6, 1.0, { border: false, glow: 0 }); const [e, f] = at(0, 1.3); sign('v6', e, 11.6, f, ry + Math.PI / 2, 2.3, 9.4, { both: true, depth: .5, glow: 1.4 });
    const [i, j] = at(0, 4); light(i, j, 12, '#ffd08a', 1.0);
  }
  function park(x, z) {
    pads.push({ x, z, s: [LOT * 2 - 2, .1, LOT * 2 - 2], grass: true });
    for (let i = 0; i < 30; i++) { const a = R() * 6.28, r = 7 + R() * 12, s = .9 + R() * .7; put('tree', x + Math.cos(a) * r, .2, z + Math.sin(a) * r, R() * 6, [s, s, s], col(pick(['#4f8a3f', '#7ba03a', '#c9762c', '#3f7a58']))); }
    for (let i = 0; i < 4; i++) put('bench', x + Math.sin(i * 1.571) * 5, .22, z + Math.cos(i * 1.571) * 5, i * 1.571 + Math.PI);
    stat(x, z, 0, [part(cyl(3, 3.2, .7, 24), { ...STONE, p: [0, .35, 0] }), part(cyl(2.7, 2.7, .05, 24), { c: '#4fe0ff', e: .3, r: .05, p: [0, .7, 0] }), part(cyl(.3, .5, 2, 10), { ...STONE, p: [0, 1.4, 0] }), part(cyl(1.1, .2, .4, 16), { ...STONE, p: [0, 2.3, 0] })]); light(x, z, 11, '#4fe0ff', .6);
  }
  const car = (kind, x, z, ry, c) => { put(kind, x, 0, z, ry, [1, 1, 1], col(c)); parked.push({ x, z }); };

  /* ---------- lay out blocks ---------- */
  const special = { '3,3': 'corner', '2,2': 'park', '2,3': 'theatre', '3,1': 'corner' };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const X = (i - (N - 1) / 2) * P, Z = (j - (N - 1) / 2) * P, sp = special[i + ',' + j], edge = i === 0 || j === 0 || i === N - 1 || j === N - 1;
    pads.push({ x: X, z: Z, s: [WALK * 2, .17, WALK * 2] }); solids.push({ x: X, z: Z });
    if (sp === 'park') park(X, Z);
    else for (let side = 0; side < 4; side++) {
      // sides 0/2 face +-z and own the corners, 1/3 face +-x and fill between
      const ry = side * Math.PI / 2, long = side % 2 === 0, depth = 13, half = long ? LOT : LOT - depth;
      if (sp === 'corner' && side !== 0 && side !== 1) { /* landmarks stand on this half of the block */
        if (side === 3) { gasStation(X - 10.5, Z - 12.2, Math.PI); diner(X + 11, Z - 14, Math.PI); } continue;
      }
      let w0 = -half; while (w0 < half - .1) {
        let w = 7 + R() * 5; if (half - w0 - w < 7) w = half - w0;
        if (sp === 'theatre' && side === 1 && w0 === -half) { w = 16; }
        const first = w0 === -half, last = w0 + w > half - .1, m = w0 + w / 2, fx = Math.cos(ry) * m + Math.sin(ry) * LOT, fz = -Math.sin(ry) * m + Math.cos(ry) * LOT;
        const d = depth - (long ? 0 : R() * 2);
        if (sp === 'theatre' && side === 1) theatre(X + fx, Z + fz, ry); else building(X + fx, Z + fz, ry, w - .06, d, { side: long && first ? -1 : long && last ? 1 : 0, tall: edge ? 2 + (R() * 4 | 0) : R() < .15 ? 3 : 0 });
        w0 += w;
      }
    }
    // street furniture along each kerb
    for (let side = 0; side < 4; side++) {
      const ry = side * Math.PI / 2, at = local(X, Z, ry), e = WALK - .75;
      for (const a of [-15, 3]) { const [x, z] = at(a, e); put('lamp', x, .17, z, ry); const [lx, lz] = at(a, e + 1.8); light(lx, lz, 11.5, '#ffc27a', 1.5); lamps.push(new THREE.Vector3(lx, 6.1, lz)); }
      { const [x, z] = at(23.6, e + .1); put('signal', x, .17, z, ry); }
      for (const a of [-9, 9.5, 16]) if (R() < .75) { const [x, z] = at(a, e); put('tree', x, .17, z, R() * 6, [.8, .85 + R() * .3, .8], col(pick(['#5c9440', '#86a63c', '#c9762c', '#4a8a5c']))); }
      const extra = [['hydrant', 20], ['mail', 18.5], ['phone', 12.8], ['bench', -5], ['bin', -3.4], ['bin', 13.9]];
      for (const [t, a] of extra) if (R() < .55) { const [x, z] = at(a, e - (t === 'phone' ? .2 : 0)); put(t, x, .17, z, ry + (t === 'bench' ? Math.PI : 0)); if (t === 'phone') light(x, z, 4, '#9ff0e8', .5); }
      if (!edge || R() < .3) for (const a of [-19.5, -12, -5.5, 1, 7.5, 14]) if (R() < .24 && !(sp === 'corner' && side === 2)) { const [x, z] = at(a, WALK + 1.35); const k = R(); car(k < .6 ? 'sedan' : k < .8 ? 'convertible' : 'taxi', x, z, ry - Math.PI / 2, k >= .8 ? '#f0b429' : pick(CARS)); }
    }
  }

  // Barricades where the streets leave the patrol area. A gap on each pavement lets robbers slip by.
  for (let side = 0; side < 4; side++) for (let r = -2; r <= 2; r++) {
    const ry = side * Math.PI / 2, at = local(0, 0, ry), a = r * P;
    for (const [da, db] of [[-5.5, .1], [-2.9, -.1], [2.9, -.1], [5.5, .1]]) { const [x, z] = at(a + da, PLAY + db); put('barrier', x, 0, z, ry + Math.PI + da * .012); }
    { const [x, z] = at(a, PLAY + .25); put('barrier', x, 0, z, ry + Math.PI); const [sx, sz] = at(a, PLAY + .05); sign('h15', sx, 1.85, sz, ry + Math.PI, 2.9, .72, { bright: .42, border: false, glow: 0, depth: .06 }); light(...at(a - 3, PLAY - 1), 7, '#ff4a2a', .7); light(...at(a + 3, PLAY - 1), 7, '#ff4a2a', .7); }
    for (const d of [-7.9, 7.9, -10.4, 10.4]) { const [x, z] = at(a + d, PLAY); put('bollard', x, .17, z); }
  }

  /* ---------- turn the lists into meshes ---------- */
  const uber = uberMaterial('kit'), statMat = uberMaterial('static', { instanced: false });
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, vertexColors: true }); signMat.color.setScalar(2.1);
  const group = new THREE.Group(); scene.add(group);
  const NOSHADOW = new Set(['window', 'shutter', 'neon', 'belt', 'aerial', 'door', 'shop']), lod = [], kitMeshes = [];
  for (const [k, ch] of chunks) {
    const g = new THREE.Group(); g.name = 'chunk' + k; group.add(g); ch.center = new THREE.Vector3(((k / 3 | 0) - 1) * 2 * P, 0, (k % 3 - 1) * 2 * P);
    for (const [t, list] of Object.entries(ch.inst)) {
      const mk = (src) => { const geo = src.clone(), a = new Float32Array(list.length * 3), b = new Float32Array(list.length * 3); list.forEach((q, i) => { q.tint.toArray(a, i * 3); q.glow.toArray(b, i * 3); }); geo.setAttribute('iTint', new THREE.InstancedBufferAttribute(a, 3)); geo.setAttribute('iGlow', new THREE.InstancedBufferAttribute(b, 3)); return geo; };
      const hi = mk(K[t].hi), m = new THREE.InstancedMesh(hi, uber, list.length); list.forEach((q, i) => m.setMatrixAt(i, q.m)); m.computeBoundingSphere();
      m.castShadow = !NOSHADOW.has(t); m.receiveShadow = true; m.userData.t = t; kitMeshes.push(m); g.add(m); if (K[t].lo) lod.push({ m, hi, lo: mk(K[t].lo), c: ch.center });
    }
    for (const [list, mat] of [[ch.signs, signMat], [ch.stat, statMat]]) if (list.length) { const m = new THREE.Mesh(merge(list), mat); m.castShadow = mat === statMat; m.receiveShadow = mat === statMat; m.name = mat === signMat ? 'signs' : 'static'; g.add(m); }
    ch.group = g;
  }
  // Textured boxes: UVs come from world position, so bricks stay the same size on every building
  const worldUV = (scale, flat) => (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iTint; varying vec3 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = iTint;')
      .replace('#include <uv_vertex>', `
        vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), lp = position*isc;
        vec2 wuv = abs(normal.y) > .5 ? ${flat ? '(instanceMatrix*vec4(position,1.)).xz' : 'lp.xz'} : abs(normal.x) > .5 ? lp.zy*vec2(-sign(normal.x), 1.) : lp.xy*vec2(sign(normal.z), 1.);
        wuv *= ${scale}; vMapUv = wuv; vNormalMapUv = wuv; vRoughnessMapUv = wuv;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vTint;');
  };
  const boxes = (name, s, list, scale, flat) => {
    if (!list.length) return; const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), a = new Float32Array(list.length * 3); list.forEach((q, i) => q.t.toArray(a, i * 3)); g.setAttribute('iTint', new THREE.InstancedBufferAttribute(a, 3));
    const mat = lit(Object.assign(new THREE.MeshStandardMaterial({ ...s }), { name }), worldUV(scale, flat)), m = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((q, i) => { o.position.set(q.x, q.y || 0, q.z); o.rotation.set(0, q.ry || 0, 0); o.scale.set(...q.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; m.name = name; group.add(m); return m;
  };
  boxes('brick', surf.brick, walls.brick, '.5'); boxes('stucco', surf.stucco, walls.stucco, '.25'); boxes('board', surf.board, walls.board, '.5');
  boxes('paving', surf.paving, pads.filter((p) => !p.grass).map((p) => ({ ...p, t: col('#cfc8d8') })), '.25', true);
  boxes('grass', surf.stucco, pads.filter((p) => p.grass).map((p) => ({ ...p, y: .14, t: col('#3f6b34') })), '.5', true);
  // parapets and tar roofs
  const par = []; for (const r of roofs) { par.push({ x: r.x, y: r.y - .02, z: r.z, ry: r.ry, s: [r.w - .5, .06, r.d - .5], t: col('#4a4552') }); for (const [a, b, w, d] of [[0, r.d / 2 - .12, r.w, .24], [0, -r.d / 2 + .12, r.w, .24], [r.w / 2 - .12, 0, .24, r.d], [-r.w / 2 + .12, 0, .24, r.d]]) { const [x, z] = local(r.x, r.z, r.ry)(a, b); par.push({ x, y: r.y, z, ry: r.ry, s: [w, .55, d], t: col('#b8ab98') }); } }
  boxes('roof', surf.stucco, par, '.3');

  return {
    group, lights, lamps, solids, parked, signMat,
    // Swap window detail with distance and hide chunks the fog has swallowed
    lightShadows(q) { for (const m of kitMeshes) m.castShadow = !q && !NOSHADOW.has(m.userData.t); },
    coarse(on) { for (const l of lod) { const g = on ? l.lo : l.want; if (l.m.geometry !== g) l.m.geometry = g; } },
    update(cam, far, near = 95) { for (const l of lod) { const g = cam.distanceTo(l.c) - 60 < near ? l.hi : l.lo; l.want = g; if (l.m.geometry !== g) l.m.geometry = g; } for (const c of chunks.values()) c.group.visible = cam.distanceTo(c.center) - 91 < far; },
  };
}

/* ---------- light map: every lamp and sign splatted into one top-down texture ---------- */
export function bakeLights(renderer, lights) {
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(lights.length * 3), b = new Float32Array(lights.length * 3); lights.forEach((l, i) => { a.set([l.x, l.z, l.r], i * 3); l.c.toArray(b, i * 3); });
  g.setAttribute('iL', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(b, 3)); g.instanceCount = lights.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true,
    vertexShader: `attribute vec3 iL, iC; varying vec2 v; varying vec3 c; void main(){ v = position.xy; c = iC; gl_Position = vec4((iL.xy + position.xy*iL.z*1.6)/${(LM_SIZE / 2).toFixed(1)}, 0., 1.); }`,
    fragmentShader: 'varying vec2 v; varying vec3 c; void main(){ float d = length(v)*1.6, k = max(1. - d/1.6, 0.); gl_FragColor = vec4(c * k*k*(3.-2.*k) / (1. + d*d*3.5) * .5, 1.); }',
  })); m.frustumCulled = false;
  const s = new THREE.Scene(); s.add(m); const cc = new THREE.Color(); renderer.getClearColor(cc); const ca = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
  U.uLM.value = rt.texture;
}
