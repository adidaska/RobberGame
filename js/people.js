// Cartoon robbers on foot: striped jersey, flat cap, mask and a bag of loot.
import * as THREE from 'three';
import { part, merge, box, cyl, ball, ring } from './geo.js';
import { uberMaterial, RIG } from './lit.js';

function robber() {
  const g = [], S = { c: '#eec09a', r: .7 }, T = { c: '#2a2f45', r: .85 }, add = (geo, o, rig = [0, 0]) => g.push(part(geo, { ...o, rig }));
  // jersey: stacked rings make crisp stripes
  const prof = [[.90, .2], [.97, .235], [1.04, .25], [1.11, .255], [1.18, .255], [1.25, .25], [1.32, .235], [1.39, .2], [1.45, .12]];
  for (let i = 0; i < prof.length - 1; i++) { const [y, r] = prof[i], [Y, q] = prof[i + 1]; add(cyl(q, r, Y - y, 14, true), { c: i % 2 ? '#f2ead8' : '#17181f', r: .9, p: [0, (y + Y) / 2, 0], s: [1, 1, .74] }); }
  add(ball(.2, 14, 8), { ...T, p: [0, .9, 0], s: [1.02, .55, .78] });
  add(ring(.2, .02, 6, 16).rotateX(Math.PI / 2), { c: '#6b3f1f', r: .6, p: [0, .955, 0], s: [1.06, 1, .8] });
  add(cyl(.06, .07, .1, 10), { ...S, p: [0, 1.47, 0] });
  // big cartoon head (front is -z)
  add(ball(.205, 20, 14), { ...S, p: [0, 1.66, 0], s: [1, 1.05, .98] });
  add(ball(.05, 10, 8), { c: '#e39a78', r: .6, p: [0, 1.63, -.215] });
  for (const x of [-1, 1]) { add(ball(.045, 8, 6), { ...S, p: [x * .2, 1.65, 0] }); add(ball(.043, 10, 8), { c: '#fff', r: .3, e: .5, p: [x * .078, 1.705, -.19] }); add(ball(.02, 8, 6), { c: '#0a0a0a', r: .3, p: [x * .07, 1.705, -.23] }); }
  add(cyl(.211, .211, .1, 22, true), { c: '#0c0c10', r: .8, p: [0, 1.705, 0] });
  add(ball(.13, 12, 8), { c: '#6d5a50', r: .9, p: [0, 1.555, -.075], s: [1.15, .75, 1] }); // stubble
  add(ball(.222, 18, 8), { c: '#3a4257', r: .95, p: [0, 1.79, .02], s: [1.08, .55, 1.1] });
  add(cyl(.15, .17, .025, 16), { c: '#2c3345', r: .9, p: [0, 1.785, -.17], o: [-.12, 0, 0], s: [1, 1, .8] });
  // legs: thigh, shin, shoe
  for (const [i, x] of [[1, -.1], [2, .1]]) {
    add(cyl(.095, .078, .44, 10), { ...T, p: [x, .68, 0] }, [i, 0]);
    add(ball(.08, 10, 6), { ...T, p: [x, .46, 0] }, [i, 1]); add(cyl(.076, .066, .36, 10), { ...T, p: [x, .28, 0] }, [i, 1]);
    add(ball(.1, 12, 8), { c: '#17110d', r: .4, p: [x, .06, -.06], s: [.85, .62, 1.55] }, [i, 1]);
  }
  // arms: left holds the sack over the shoulder, right pumps
  for (const [i, x] of [[3, -.27], [4, .27]]) {
    add(ball(.085, 10, 8), { c: '#17181f', r: .9, p: [x, 1.36, 0] }, [i, 0]); add(cyl(.066, .056, .26, 10), { c: '#f2ead8', r: .9, p: [x, 1.25, 0] }, [i, 0]);
    if (i === 4) { add(cyl(.055, .046, .24, 10), { c: '#17181f', r: .9, p: [x, 1.02, 0] }, [i, 1]); add(ball(.062, 10, 8), { c: '#17181f', r: .5, p: [x, .88, 0] }, [i, 1]); }
    else { add(cyl(.05, .055, .3, 10), { c: '#17181f', r: .9, p: [x + .05, 1.25, -.12], o: [.95, 0, -.3] }, [i, 0]); add(ball(.062, 10, 8), { c: '#17181f', r: .5, p: [x + .08, 1.36, -.2] }, [i, 0]); }
  }
  add(ball(.27, 16, 12), { c: '#c7a56a', r: .95, p: [-.16, 1.2, .37], s: [1, 1.12, .9] }); add(cyl(.09, .05, .14, 10), { c: '#b8945a', r: .95, p: [-.17, 1.51, .27], o: [-.5, 0, 0] }); add(ring(.062, .016, 6, 12).rotateX(Math.PI / 2), { c: '#6b3f1f', p: [-.17, 1.47, .3], o: [-.5, 0, 0] });
  add(box(.03, .24, .012), { c: '#2f6b3a', r: .9, p: [-.16, 1.2, .612] });
  for (const [dy, dx] of [[.07, 0], [0, 0], [-.07, 0]]) add(box(.13, .03, .012), { c: '#2f6b3a', r: .9, p: [-.16 + dx, 1.2 + dy, .614] });
  for (const [dy, dx] of [[.035, -.05], [-.035, .05]]) add(box(.03, .07, .012), { c: '#2f6b3a', r: .9, p: [-.16 + dx, 1.2 + dy, .614] });
  return merge(g);
}

export class Robbers {
  constructor(scene, routes, onCaught) {
    this.onCaught = onCaught;
    const n = routes.length, geo = robber(); this.n = n;
    this.run = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    geo.setAttribute('iRun', this.run);
    geo.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3));
    geo.setAttribute('iGlow', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const m = this.mesh = new THREE.InstancedMesh(geo, uberMaterial('robber', { rig: true }), n);
    m.castShadow = true; m.frustumCulled = false;
    const dm = m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + RIG).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = pose(transformed);'); };
    scene.add(m);
    this.list = routes.map((r, i) => ({ ...r, s: r.start, t: i * 1.7, v: 4.2 + (i % 3) * .5, air: null, held: 0, pos: new THREE.Vector3(), yaw: 0 }));
    this.o = new THREE.Object3D();
  }
  // Back on the beat, somewhere on the same block but well away from the car
  respawn(r, car) { const L = r.half * 8; for (let k = 0; k < 8; k++) { r.s += L * .3; if (!car || Math.hypot(this.route(r).x - car.pos.x, this.route(r).z - car.pos.z) > 28) break; } r.air = null; r.held = 0; }
  route(r) {
    const h = r.half, L = h * 8, s = ((r.s % L) + L) % L, k = Math.min(3, s / (2 * h) | 0), u = s - k * 2 * h - h;
    const [x, z, yaw] = [[u, -h, -Math.PI / 2], [h, u, Math.PI], [-u, h, Math.PI / 2], [-h, -u, 0]][k];
    return { x: r.x + x, z: r.z + z, yaw };
  }
  // Each robber laps a block along its pavement. Smarter behaviour belongs to the chase step.
  update(dt, car) {
    const o = this.o;
    this.list.forEach((r, i) => {
      if (r.air) {
        const a = r.air; a.t += dt; a.v.y -= 14 * dt; r.pos.addScaledVector(a.v, dt);
        if (r.pos.y < .1) { r.pos.y = .1; a.v.multiplyScalar(.0); a.spin = 0; }
        o.position.copy(r.pos); o.rotation.set(a.v.y || a.spin ? a.t * 9 : -Math.PI / 2, r.yaw, 0, 'YXZ');
        if (a.t > 4) this.respawn(r, car);
      } else if (r.held) {
        r.held += dt; o.position.copy(r.pos); o.rotation.set(0, r.yaw, 0); if (r.held > 4) this.respawn(r, car);
      } else {
        r.s += r.v * dt; r.t += r.v * dt * 2.35;
        const { x, z, yaw } = this.route(r), bx = r.pos.x, bz = r.pos.z; r.pos.set(x, .17, z);
        let dy = yaw - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.yaw += dy * Math.min(1, dt * 9 || 1);
        // Touching the car's body always counts: a fast hit knocks him flying, a slow one is an arrest
        const ex = x - car.pos.x, ez = z - car.pos.z, along = ex * car.dir.x + ez * car.dir.z, across = ex * -car.dir.z + ez * car.dir.x;
        if (Math.abs(along) < 3.0 && Math.abs(across) < 1.3) {
          if (Math.abs(car.speed) > 3.5) r.air = { t: 0, spin: 1, v: new THREE.Vector3(car.dir.x * car.speed * .7, 6.5, car.dir.z * car.speed * .7) };
          else { r.held = .001; if (Math.hypot(bx - x, bz - z) < 1) r.pos.set(bx, .17, bz); }
          this.onCaught?.(!!r.air);
        }
        o.position.copy(r.pos); o.rotation.set(0, r.yaw, 0);
      }
      o.scale.setScalar(1.06); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix);
      this.run.setXY(i, r.t, r.held ? -1 : r.air ? .5 : 1);
    });
    this.mesh.instanceMatrix.needsUpdate = true; this.run.needsUpdate = true;
  }
}
