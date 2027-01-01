import * as THREE from 'three';
import { makeSky, makeEnv, makeRoad, makeCones, Pipeline, road } from './render.js';
import { makeSurfaces, makeSigns } from './textures.js';
import { buildCity, bakeLights, P, PLAY, LOT } from './city.js';
import { heroCar, EYE } from './vehicles.js';
import { Robbers } from './people.js';
import { U } from './lit.js';

const $ = (id) => document.getElementById(id), qs = new URLSearchParams(location.search);
const say = async (t) => { $('load-text').textContent = t; await new Promise((r) => setTimeout(r, 20)); };

async function start() {
  await say('Laying the streets');
  const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.info.autoReset = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.15;
  const onQuest = /OculusBrowser|Quest/i.test(navigator.userAgent);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .08, 1200), rig = new THREE.Group(); scene.add(rig); rig.add(camera);
  scene.fog = new THREE.FogExp2(new THREE.Color(.034, .028, .105), .0085);
  const surf = makeSurfaces(); await say('Bending the neon'); const signs = await makeSigns();
  await say('Building the city'); scene.environment = makeEnv(renderer); scene.environmentIntensity = .4;
  const city = buildCity(scene, surf, signs); bakeLights(renderer, city.lights);
  const street = makeRoad(surf, P, 1600); scene.add(street, makeSky()); const cones = makeCones(city.lamps); scene.add(cones);
  scene.add(new THREE.HemisphereLight('#6f7fe0', '#3a2050', .4));
  const moon = new THREE.DirectionalLight('#9fb4ff', .85); moon.castShadow = true; moon.shadow.bias = -.0006; moon.shadow.normalBias = .06; scene.add(moon, moon.target);

  await say('Waxing the patrol car');
  const cars = { police: heroCar('police'), vigilante: heroCar('vigilante') }; let car = cars.police; scene.add(cars.police.group, cars.vigilante.group);
  const st = { pos: new THREE.Vector3(31, 0, 3.4), yaw: -Math.PI / 2, speed: 0, steer: 0, roll: 0, pitch: 0, dir: new THREE.Vector3() };
  const B = (i, j, s) => ({ x: (i - 2.5) * P, z: (j - 2.5) * P, half: 22.9, start: s });
  let tally = 0, toastT = 0;
  function caught(hit) { $('tally').textContent = `Robbers caught: ${++tally}`; const t = $('toast'); t.textContent = hit ? 'Got him!' : 'Hands up!'; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1600); }
  const robbers = new Robbers(scene, [B(3, 3, 20), B(3, 3, 14), B(3, 2, 104), B(2, 2, 70), B(2, 3, 48), B(3, 2, 98), B(4, 3, 30), B(1, 2, 12), B(5, 3, 150), B(3, 5, 150)], caught);
  const pipe = new Pipeline(renderer, scene, street);

  /* ---------- controls ---------- */
  let mode = 'look', tier = onQuest || qs.get('tier') === 'quest' ? 'quest' : 'high', scale = 1, W = 0, H = 0;
  const keys = {}, orbit = { a: 2.45, e: .13, r: 9.5, idle: 0 }, pad = { gas: 0, steer: 0 };
  function resize() { W = innerWidth; H = innerHeight; const pr = Math.min(devicePixelRatio, tier === 'quest' ? 1.25 : 1.5) * scale; if (!renderer.xr.isPresenting) { renderer.setPixelRatio(pr); renderer.setSize(W, H, false); } camera.aspect = W / H; camera.updateProjectionMatrix(); if (tier === 'high') pipe.setSize(W * pr, H * pr); }
  function setTier(t) { tier = t; const q = t === 'quest'; road.uReflOn.value = q ? 0 : 1; cones.visible = q; city.lightShadows(q); city.signMat.color.setScalar(q ? 1.5 : 2.1); const s = q ? 1024 : 2048; if (moon.shadow.mapSize.x !== s) { moon.shadow.mapSize.set(s, s); moon.shadow.map?.dispose(); moon.shadow.map = null; } press('tier', t); resize(); }
  function press(group, v) { document.querySelectorAll(`[data-${group}]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset[group] === v)); }
  const HINT = { look: 'Drag to look around, scroll to zoom', driver: 'Drive with the arrow keys or WASD', chase: 'Drive with the arrow keys or WASD', god: 'Drive with the arrow keys or WASD' };
  function setMode(m) { mode = m; press('mode', m); $('hint').textContent = HINT[m]; cam.snap = true; }
  function setCar(k) { car = cars[k]; for (const c in cars) cars[c].group.visible = c === k; press('car', k); }
  const cam = { p: new THREE.Vector3(), t: new THREE.Vector3(), snap: true, yaw: 0, lead: 6 };
  $('bar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.mode) setMode(b.dataset.mode); if (b.dataset.car) setCar(b.dataset.car); if (b.dataset.tier) setTier(b.dataset.tier); b.blur(); });
  addEventListener('keydown', (e) => { keys[e.code] = 1; if (/Arrow|Space/.test(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault(); const m = { Digit1: 'look', Digit2: 'driver', Digit3: 'chase', Digit4: 'god' }[e.code]; if (m) setMode(m); if (/Arrow|Key[WASD]/.test(e.code) && mode === 'look') setMode('chase'); });
  addEventListener('keyup', (e) => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  const ptr = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); orbit.idle = 0; });
  canvas.addEventListener('pointermove', (e) => { const p = ptr.get(e.pointerId); if (!p) return; if (ptr.size === 1) { orbit.a -= (e.clientX - p[0]) * .006; orbit.e = Math.min(1.35, Math.max(.03, orbit.e + (e.clientY - p[1]) * .005)); } ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) orbit.r = Math.min(70, Math.max(4.2, orbit.r * pinch / d)); pinch = d; } orbit.idle = 0; });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => { ptr.delete(e.pointerId); pinch = 0; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (mode === 'look') orbit.r = Math.min(70, Math.max(4.2, orbit.r * Math.exp(e.deltaY * .001))); }, { passive: false });
  addEventListener('resize', resize);

  /* ---------- driving: just enough to judge the look ---------- */
  function drive(dt) {
    const gas = Math.max(-1, Math.min(1, (keys.ArrowUp || keys.KeyW || 0) - (keys.ArrowDown || keys.KeyS || 0) + pad.gas)), turn = Math.max(-1, Math.min(1, (keys.ArrowLeft || keys.KeyA || 0) - (keys.ArrowRight || keys.KeyD || 0) + pad.steer));
    const s = st, brake = keys.Space || (gas < 0 && s.speed > .5), prev = s.speed;
    s.speed += (brake ? -Math.sign(s.speed) * 20 : gas * (gas > 0 ? 9 * (1 - s.speed / 24) : 5)) * dt; if (!gas) s.speed *= Math.exp(-.55 * dt); if (Math.abs(s.speed) < .05 && !gas) s.speed = 0; s.speed = Math.max(-6, s.speed);
    s.steer += (turn * (.56 / (1 + Math.abs(s.speed) * .055)) - s.steer) * Math.min(1, dt * 6);
    s.yaw += Math.tan(s.steer) * s.speed / 3.17 * dt; s.dir.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)); s.pos.addScaledVector(s.dir, s.speed * dt);
    // both ends of the car are tested, so the nose stops at a wall or barricade instead of going through
    for (const e of [1.75, -1.75]) for (const b of city.solids) { const dx = s.pos.x + s.dir.x * e - b.x, dz = s.pos.z + s.dir.z * e - b.z, h = LOT + 1.05, ox = h - Math.abs(dx), oz = h - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) s.pos.x += Math.sign(dx) * ox; else s.pos.z += Math.sign(dz) * oz; s.speed *= Math.exp(-5 * dt); } }
    for (const q of city.parked) { const dx = s.pos.x - q.x, dz = s.pos.z - q.z, d = Math.hypot(dx, dz); if (d < 2.3 && d > .01) { s.pos.x += dx / d * (2.3 - d); s.pos.z += dz / d * (2.3 - d); s.speed *= Math.exp(-5 * dt); } }
    for (const e of [1.75, -1.75]) for (const a of ['x', 'z']) { const q = s.pos[a] + s.dir[a] * e, over = Math.abs(q) - (PLAY - 1.5); if (over > 0) { s.pos[a] -= Math.sign(q) * over; s.speed *= Math.exp(-7 * dt); } }
    const out = (v) => { const m = ((v + P / 2) % P + P) % P - P / 2; return Math.abs(m) > 7; }; const y = out(s.pos.x) && out(s.pos.z) ? .17 : 0; s.pos.y += (y - s.pos.y) * Math.min(1, dt * 14);
    s.roll += (s.steer * s.speed * .022 - s.roll) * Math.min(1, dt * 5); s.pitch += ((s.speed - prev) / Math.max(dt, .001) * .0045 - s.pitch) * Math.min(1, dt * 5);
    car.group.position.copy(s.pos); car.group.rotation.y = s.yaw; car.body.rotation.set(s.pitch, 0, -s.roll); car.rim.rotation.z = s.steer * 4.5;
    for (const w of car.wheels) { if (w.steer) w.steer.rotation.y = s.steer; w.spin.rotation.x += -w.side * -s.speed * dt / .37 * -1; }
    // lights carried by the car
    const f = s.dir; U.uHeadPos.value.copy(s.pos).addScaledVector(f, 2.6).setY(s.pos.y + .78); U.uHeadDir.value.set(f.x, -.075, f.z).normalize(); U.uHeadCol.value.set(2.6, 2.2, 1.6).multiplyScalar(car.police ? 1 : .55);
    const a = U.uTime.value * 5.2; U.uSirenOn.value = car.police ? 1 : 0; U.uSirenPos.value.copy(s.pos).setY(s.pos.y + 1.75); U.uSirenDir.value.set(Math.cos(a), Math.sin(a)); if (car.beacon) car.beacon.material.emissiveIntensity = 3.5 + 2.5 * Math.sin(a);
  }
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  function place(dt) {
    const s = st, inside = mode === 'driver' || renderer.xr.isPresenting; car.win.visible = !inside; let fov = 50, far = tier === 'quest' ? 150 : 330;
    if (renderer.xr.isPresenting) { scene.fog.density = .0125; if (rig.parent !== car.body) { car.body.add(rig); rig.position.copy(EYE); rig.rotation.set(0, 0, 0); } return 150; }
    if (rig.parent !== scene) { scene.add(rig); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); }
    if (mode === 'driver') { fov = 68; car.body.updateWorldMatrix(true, false); v.copy(EYE).applyMatrix4(car.body.matrixWorld); w.set(EYE.x + s.steer * -.6, EYE.y - .10, -6).applyMatrix4(car.body.matrixWorld); camera.position.copy(v); camera.lookAt(w); }
    else {
      if (mode === 'look') { if (!ptr.size) orbit.idle += dt; if (orbit.idle > 4) orbit.a += dt * .045; const c = Math.cos(orbit.e) * orbit.r; v.set(s.pos.x + Math.sin(orbit.a) * c, s.pos.y + .75 + Math.sin(orbit.e) * orbit.r, s.pos.z + Math.cos(orbit.a) * c); w.copy(s.pos).setY(s.pos.y + 1.1 + orbit.r * .05); }
      else if (mode === 'chase') { fov = 58 + Math.abs(s.speed) * .35; v.copy(s.pos).addScaledVector(s.dir, -7.4).setY(s.pos.y + 3.1); w.copy(s.pos).addScaledVector(s.dir, 5).setY(s.pos.y + 1.2); }
      else { // overhead: the map turns so the car always drives up the screen
        fov = 42; far = 600; let d = s.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * (cam.snap ? 1 : 1 - Math.exp(-dt * 3.2));
        const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), lead = 6 + Math.max(0, s.speed) * .4; cam.lead = cam.snap ? lead : cam.lead + (lead - cam.lead) * (1 - Math.exp(-dt * 3));
        v.set(s.pos.x - fx * 26, s.pos.y + 74, s.pos.z - fz * 26); w.set(s.pos.x + fx * cam.lead, 0, s.pos.z + fz * cam.lead); }
      const k = cam.snap || mode !== 'chase' ? 1 : 1 - Math.exp(-dt * 7); cam.p.lerp(v, k); cam.t.lerp(w, k); cam.snap = false; camera.position.copy(cam.p); camera.lookAt(cam.t);
    }
    scene.fog.density = mode === 'god' ? .0022 : tier === 'quest' ? .0125 : .0085; if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * (dt ? Math.min(1, dt * 5) : 1); camera.updateProjectionMatrix(); } return far;
  }
  function vrInput() { pad.gas = pad.steer = 0; const s = renderer.xr.getSession?.(); if (!s) return; for (const i of s.inputSources) { const g = i.gamepad; if (!g) continue; const t = g.buttons[0]?.value || 0; if (i.handedness === 'right') pad.gas += t; else pad.gas -= t; const x = g.axes[2] || 0; if (Math.abs(x) > .12) pad.steer -= x; } }

  const wp = new THREE.Vector3(); let last = 0, slow = 0, frames = 0, acc = 0;
  function frame(now, xrf, forced) {
    const dt = forced ?? Math.min(.05, (now - last) / 1000 || 0); const raw = now - last; last = now; U.uTime.value += dt; vrInput(); drive(dt); robbers.update(dt, st);
    const far = place(dt); scene.updateMatrixWorld(); camera.getWorldPosition(wp); city.update(wp, far, tier === 'quest' ? -999 : 45);
    const S = mode === 'god' ? 95 : tier === 'quest' ? 34 : 52, sc = moon.shadow.camera; if (sc.right !== S) { sc.left = sc.bottom = -S; sc.right = sc.top = S; sc.near = 1; sc.far = 260; sc.updateProjectionMatrix(); }
    const tx = 2 * S / moon.shadow.mapSize.x * 4; w.set(Math.round((st.pos.x + (mode === 'god' ? 0 : st.dir.x * S * .4)) / tx) * tx, 0, Math.round((st.pos.z + (mode === 'god' ? 0 : st.dir.z * S * .4)) / tx) * tx); moon.target.position.copy(w); moon.position.copy(w).add(v.set(-66, 92, -86)); moon.target.updateMatrixWorld();
    renderer.info.reset(); if (tier === 'quest' || renderer.xr.isPresenting) renderer.render(scene, camera); else pipe.render(camera, city, 1.15);
    // hold a smooth frame rate by lowering resolution a little on slower machines
    if (!renderer.xr.isPresenting && forced == null && raw < 400) { acc += raw; if (++frames === 40) { const a = acc / 40; if (a > 24 && scale > .5) { if (++slow > 1) { scale = Math.max(.5, scale - .15); slow = 0; resize(); } } else slow = 0; frames = acc = 0; } }
  }
  setCar(qs.get('car') || 'police'); setMode(qs.get('mode') || 'look'); setTier(tier);
  if (navigator.xr?.isSessionSupported) navigator.xr.isSessionSupported('immersive-vr').then((ok) => { if (!ok) return; const b = $('vr'); b.hidden = false; renderer.xr.enabled = true; let was = tier;
    b.onclick = async () => { if (renderer.xr.isPresenting) return renderer.xr.getSession().end(); const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }); was = tier; setTier('quest'); renderer.xr.setReferenceSpaceType('local'); renderer.xr.setFoveation(1); await renderer.xr.setSession(s); s.addEventListener('end', () => { setTimeout(() => { setTier(was); resize(); }, 50); }); }; }).catch(() => {});
  await say('Rolling out'); resize(); frame(performance.now(), null, 0);
  $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 700);
  if (qs.has('test')) window.__g = { frame, step: (dt) => { drive(dt); robbers.update(dt, st); }, st, orbit, setMode, setCar, setTier, renderer, robbers, camera, scene, pad, cam };
  if (!qs.has('test') || qs.has('live')) renderer.setAnimationLoop(frame);
}
start().catch((e) => { console.error(e); $('load-text').textContent = 'The city could not load: ' + e.message; });
