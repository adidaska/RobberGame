// All textures are painted at start-up; nothing is downloaded.
import * as THREE from 'three';
import { rng } from './geo.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true, repeat = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; return t;
};

// Height field to normal map (tiles)
function normalFrom(h, S, k) {
  const [c, g] = canvas(S, S), im = g.createImageData(S, S), at = (x, y) => h[((y + S) % S) * S + (x + S) % S];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k, l = 1 / Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    im.data[i] = (dx * l * .5 + .5) * 255; im.data[i + 1] = (dy * l * .5 + .5) * 255; im.data[i + 2] = (l * .5 + .5) * 255; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return tex(c, false);
}
function noise(S, cell, R) {
  const n = S / cell, v = Array.from({ length: n * n }, R), o = new Float32Array(S * S), f = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = x / cell, Y = y / cell, i = X | 0, j = Y | 0, u = f(X - i), w = f(Y - j), a = (p, q) => v[(q % n) * n + p % n];
    o[y * S + x] = (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - w) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * w;
  }
  return o;
}
function fbm(S, R, cells) { const o = new Float32Array(S * S); let a = .5; for (const c of cells) { const n = noise(S, c, R); for (let i = 0; i < o.length; i++) o[i] += n[i] * a; a *= .5; } return o; }

// Returns albedo (rgb) with roughness packed in alpha, plus a normal map.
function surface(S, k, fn) {
  const [c, g] = canvas(S, S), im = g.createImageData(S, S), h = new Float32Array(S * S);
  const [rc, rg] = canvas(S, S), rm = rg.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, [v, rough, height] = fn(x, y, i);
    im.data.set([v * 255, v * 255, v * 255, 255], i * 4); rm.data.set([0, rough * 255, 0, 255], i * 4); h[i] = height;
  }
  g.putImageData(im, 0, 0); rg.putImageData(rm, 0, 0);
  return { map: tex(c), roughnessMap: tex(rc, false), normalMap: normalFrom(h, S, k) };
}

export function makeSurfaces() {
  const S = 512, R = rng(7), grit = fbm(S, R, [8, 4, 2]), big = fbm(S, R, [128, 64, 32]);
  const tone = Array.from({ length: 512 }, R);
  // brick: 8 courses x 4 bricks per tile (2 m)
  const brick = surface(S, 3, (x, y, i) => {
    const ch = 32, cw = 128, row = y / ch | 0, X = (x + (row % 2) * 64) % S, col = X / cw | 0, u = X % cw, v = y % ch;
    const e = Math.min(u, cw - u, v, ch - v), b = Math.min(1, Math.max(0, (e - 1.5) / 3)), t = tone[row * 16 + col];
    return [(.92 * (1 - b) + (.66 + t * .28) * b) * (.86 + grit[i] * .16), .95 - b * .15, b + grit[i] * .25];
  });
  const stucco = surface(S, 2, (x, y, i) => [.8 + big[i] * .12 + grit[i] * .08, .85, grit[i] * .5 + big[i]]);
  // painted clapboard: 8 boards per tile
  const board = surface(S, 3, (x, y, i) => { const v = (y % 64) / 64, l = v > .93 ? .55 : 1; return [l * (.86 + grit[i] * .08 + tone[y / 64 | 0] * .06), .6, v * 1.5 + (v > .93 ? -1 : 0)]; });
  const asphalt = surface(S, 2.2, (x, y, i) => [.12 + grit[i] * .1 + big[i] * .07, .55 + big[i] * .4, grit[i] * .9 + big[i] * .5]);
  // 2 m paving slabs
  const paving = surface(S, 2.5, (x, y, i) => {
    const u = x % 256, v = y % 256, e = Math.min(u, 256 - u, v, 256 - v), b = Math.min(1, e / 4), t = tone[(y >> 8) * 2 + (x >> 8) + 90];
    return [(.35 + b * .3 + t * .12) * (.8 + grit[i] * .2 + big[i] * .12), .6 + big[i] * .3, b + grit[i] * .3];
  });
  return { brick, stucco, board, asphalt, paving };
}

/* ---------- neon signs and posters ---------- */
export const SIGNS = {};
const HX = [
  ['Rosie\u2019s Diner', 'Pacifico', '#ff8a3c'], ['BARBER', 'Bungee', '#5fe9ff'], ['Drug Store', 'Pacifico', '#7dffb0'], ['RECORDS', 'Limelight', '#ff5fa8'],
  ['Bakery', 'Pacifico', '#ffd25f'], ['PAWN SHOP', 'Bungee', '#ff6a4a'], ['Blue Note', 'Limelight', '#6fa8ff'], ['TAILOR', 'Limelight', '#ffc37a'],
  ['Flowers', 'Pacifico', '#ff8ad0'], ['HARDWARE', 'Bungee', '#ffb347'], ['Cafe', 'Pacifico', '#5fffe0'], ['BOWLING', 'Bungee', '#ff4f6d'],
  ['RIALTO', 'Limelight', '#ffcf5a'], ['GASOLINE', 'Bungee', '#5fe9ff'], ['Soda Fountain', 'Pacifico', '#ff9ad5'], ['ROAD CLOSED', 'Bungee', '#ff8a3c'],
];
const VX = [['HOTEL', '#ff5a3c'], ['BAR', '#ff4fa0'], ['LOANS', '#ffc14a'], ['JAZZ', '#6fb4ff'], ['STEAKS', '#ff6a3c'], ['DRUGS', '#6dffb4'], ['CINEMA', '#ffd15a'], ['BILLIARDS', '#5fe9ff']];
const ADS = [
  ['Atomic Cola', 'Tastes like tomorrow!', '#c8372d', '#ffe9c4'], ['Starline', 'The motor car with wings', '#1d6f8c', '#ffe08a'],
  ['Suds-O', 'Whiter in one wash', '#e8a33a', '#2b2350'], ['WANTED', 'Report all robbers. Dial O', '#efe2c0', '#7a1f1f'],
];
export async function makeSigns() {
  const fam = ['Pacifico', 'Bungee', 'Limelight'];
  await Promise.race([Promise.all(fam.map((f) => document.fonts.load(`60px "${f}"`))).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  const W = 1024, H = 2048, [c, g] = canvas(W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const cell = (name, x, y, w, h, color) => { SIGNS[name] = { uv: [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H], color, name }; };
  const neon = (t, x, y, font, size, col, max) => {
    do { g.font = `${size}px "${font}", Georgia, serif`; size -= 2; } while (g.measureText(t).width > max && size > 10);
    g.lineJoin = 'round';
    g.shadowColor = col; g.shadowBlur = 16; g.fillStyle = col; g.fillText(t, x, y);
    g.shadowBlur = 0; g.globalAlpha = .55; g.fillStyle = '#fff'; g.fillText(t, x, y); g.globalAlpha = 1;
    g.lineWidth = 2.5; g.strokeStyle = col; g.strokeText(t, x, y);
  };
  HX.forEach(([t, f, col], i) => {
    const x = (i % 2) * 512, y = (i >> 1) * 128; g.fillStyle = ['#130c1d', '#0c1420', '#1a0d12'][i % 3]; g.fillRect(x, y, 512, 128);
    if (t === 'ROAD CLOSED') { // painted board, not neon
      g.fillStyle = '#f3ead2'; g.fillRect(x, y, 512, 128); g.lineWidth = 8; g.strokeStyle = '#b3261e'; g.strokeRect(x + 9, y + 9, 494, 110); g.fillStyle = '#b3261e'; g.font = '56px "Bungee", Georgia, serif'; g.fillText(t, x + 256, y + 68, 450);
    } else neon(t, x + 256, y + 66, f, 84, col, 440);
    cell('h' + i, x, y, 512, 128, col);
  });
  VX.forEach(([t, col], i) => {
    const x = i * 128, y = 1024; g.fillStyle = i % 2 ? '#0d1322' : '#1c0c14'; g.fillRect(x, y, 128, 512);
    const s = Math.min(92, 470 / t.length); [...t].forEach((ch, k) => neon(ch, x + 64, y + 256 + (k - (t.length - 1) / 2) * s, 'Bungee', s * .92, col, 110));
    cell('v' + i, x, y, 128, 512, col);
  });
  ADS.forEach(([t, sub, bg, fg], i) => {
    const x = (i % 2) * 512, y = 1536 + (i >> 1) * 256; g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip();
    g.fillStyle = bg; g.fillRect(x, y, 512, 256); g.globalAlpha = .13; g.fillStyle = '#fff';
    for (let k = 0; k < 12; k++) { g.beginPath(); g.moveTo(x + 256, y + 256); const a = Math.PI + k * Math.PI / 12; g.arc(x + 256, y + 256, 420, a, a + Math.PI / 24); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = fg; g.font = `${t === 'WANTED' ? 88 : 80}px "${t === 'WANTED' ? 'Limelight' : 'Pacifico'}", Georgia, serif`; g.fillText(t, x + 256, y + 104, 470);
    g.font = '27px "Limelight", Georgia, serif'; g.fillText(sub, x + 256, y + 198, 460); g.restore(); cell('a' + i, x, y, 512, 256, bg);
  });
  return tex(c, true, false);
}

/* ---------- car liveries: side view, u = front to back, v = height ---------- */
export const LIV = { z0: -2.75, z1: 2.75, y0: .2, y1: 1.3 };
export function makeLivery(kind) {
  const W = 2048, H = 410, [c, g] = canvas(W, H), [rc, rg] = canvas(W, H), R = rng(21);
  const X = (z) => (z - LIV.z0) / (LIV.z1 - LIV.z0) * W, Y = (y) => (1 - (y - LIV.y0) / (LIV.y1 - LIV.y0)) * H;
  const police = kind === 'police';
  const base = police ? '#07080c' : '#3f5f5c';
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  rg.fillStyle = police ? '#003800' : '#009000'; rg.fillRect(0, 0, W, H);
  g.fillStyle = police ? '#ece8dc' : '#6b7a70'; g.fillRect(X(-.98), 0, X(1.0) - X(-.98), H);
  if (!police) { g.fillStyle = '#8a7a5c'; g.fillRect(X(.02), 0, X(1.0) - X(.02), H); }
  const line = (z, a = Y(.99), b = Y(.36)) => { g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(z), a); g.lineTo(X(z), b); g.stroke(); };
  [-.98, .02, 1.0].forEach((z) => line(z));
  g.beginPath(); g.moveTo(X(-.98), Y(.36)); g.lineTo(X(1), Y(.36)); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (police) {
    g.fillStyle = '#10131c'; g.font = '700 74px "Limelight", Georgia, serif'; g.fillText('POLICE', X(.5), Y(.66), 300);
    // six-point star
    g.translate(X(-.48), Y(.66)); g.fillStyle = '#c89b3c'; g.strokeStyle = '#5b4313'; g.lineWidth = 4; g.beginPath();
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 - Math.PI / 2, r = k % 2 ? 33 : 62; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#f4dfa3'; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0);
  } else {
    // where the old police paint was: a ghost of the lettering
    g.globalAlpha = .28; g.fillStyle = '#1d2220'; g.font = '700 74px "Limelight", Georgia, serif'; g.fillText('POLICE', X(.5), Y(.66), 300); g.globalAlpha = 1;
    const blotch = (x, y, r, col, rough) => { for (let k = 0; k < 26; k++) { const a = R() * 7, d = R() * r, q = r * (.12 + R() * .3); for (const [G, f] of [[g, col], [rg, rough]]) { G.fillStyle = f; G.beginPath(); G.arc(x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d, q, 0, 7); G.fill(); } } };
    for (let k = 0; k < 9; k++) blotch(R() * W, R() * H, 20 + R() * 34, ['#8b8f8c', '#787067'][k % 2], '#00e800');
    for (let k = 0; k < 34; k++) { const low = R() < .7; blotch(R() * W, low ? H - R() * 110 : R() * H, 8 + R() * 26, ['#6b3218', '#8a4520', '#4a2413'][k % 3], '#00f800'); }
    g.lineWidth = 2; for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(${R() < .5 ? '200,200,190' : '25,20,18'},.5)`; const x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + R() * 160, y + R() * 24 - 12); g.stroke(); }
    for (let k = 0; k < 11; k++) { const x = X(-.9 + R() * 2.4), y = Y(.45 + R() * .45); g.fillStyle = '#b9b5a8'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = '#050505'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  }
  return { side: tex(c, true, false), rough: tex(rc, false, false), top: base };
}
