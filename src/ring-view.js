// What Bumper Ring adds to the picture while you play: a camera that sees the neighbours and the drop, the lanterns
// riding over every cart, and the few words only the ring says. The rules are in ring.js, the arena in look/sets/ring.js.
import * as THREE from 'three';
import { ChaseCam } from './stage.js';
import { Kit, paperLamp, propMat, C } from './look/props.js';
import { RING, cutsAt } from './ring.js';
import { damp, clamp } from './core.js';

export class ArenaCam extends ChaseCam {
  constructor(cam, sim, stage) {
    super(cam); this.sim = sim; this.stage = stage;
    const k = new Kit({ q: 1 }); k.ao = false; paperLamp(k, 0, 0, 0, 0.34, C.verm);
    const m = this.lamps = new THREE.InstancedMesh(k.build(), propMat.many, sim.r.length * RING.lives); m.name = 'lanterns'; m.frustumCulled = false; stage.root.add(m);
    this.M = new THREE.Matrix4(); this.p = {}; this.at = {}; this.s = new THREE.Vector3();
  }
  update(track, R0, dt, t, portrait) {
    const r = R0.r, first = !this.init; this.init = true;
    if (r.fall <= 0) { // while you are in the air over the sea the camera stays where it was and watches
      this.ld = first || Math.abs(R0.rd - this.ld) > 40 ? R0.rd : damp(this.ld, R0.rd, 9, dt);
      this.x = first ? R0.rx : damp(this.x, R0.rx, 5, dt);
    }
    const back = portrait ? 19 : 15.5, high = portrait ? 15 : 11.5;
    const e = track.at(this.ld - back, this.x * 0.7, high, this.p); this.c.position.set(e.x, e.y, e.z); this.c.up.set(0, 1, 0);
    const a = track.at(this.ld + 7, this.x * 0.85, 0.5, this.at); if (r.fall > 0) { const q = track.at(R0.rd, R0.rx, Math.max(-6, R0.rh), {}); this.c.lookAt(q.x, q.y, q.z); } else this.c.lookAt(a.x, a.y, a.z);
    const fov = (portrait ? 74 : 58) + clamp(r.v - 32, 0, 25) * 0.25; this.fov = first ? fov : damp(this.fov, fov, 4, dt);
    this.spring(Math.min(dt, 0.1)); if (this.shake > 0) { this.c.translateX(this.px * this.shake); this.c.translateY(this.py * this.shake); this.c.translateZ(this.pz * this.shake); }
    this.trauma = Math.max(0, this.trauma - dt * 1.7); const s = this.trauma * Math.sqrt(this.trauma) * this.shake; if (s > 0) { this.c.rotateX((Math.sin(t * 61) + Math.sin(t * 37)) * 0.013 * s); this.c.rotateY((Math.sin(t * 53 + 2) + Math.sin(t * 29)) * 0.013 * s); this.c.rotateZ(Math.sin(t * 47 + 4) * 0.03 * s); }
    if (Math.abs(this.c.fov - this.fov) > 0.02) { this.c.fov = this.fov; this.c.updateProjectionMatrix(); }
    this.hang(t);
  }
  // Lanterns over the carts, in a row across the picture.
  hang(t) {
    const q = this.c.quaternion, right = this.s.set(1, 0, 0).applyQuaternion(q), M = this.M; let n = 0;
    for (const R of this.stage.racers) {
      const r = R.r, P = R.pos; if (r.out || r.fall > 0 || !P) continue;
      for (let k = 0; k < r.lives; k++) { const o = (k - (r.lives - 1) / 2) * 0.82; M.makeRotationFromQuaternion(q); M.setPosition(P.x + right.x * o, P.y + 3.7 + Math.sin(t * 3 + k + r.i) * 0.08, P.z + right.z * o); this.lamps.setMatrixAt(n++, M); }
    }
    this.lamps.count = n; this.lamps.instanceMatrix.needsUpdate = true;
  }
}

// Called once for every event of a frame in the ring.
export function ringSay(game, e, me) {
  const ui = game.ui, mine = e.r === me;
  if (e.type === 'ringwarn') ui.toast('Planks breaking', { kind: 'big' });
  else if (e.type === 'ringbreak') game.kick(0.45);
  else if (e.type === 'lantern') {
    const by = game.cart(e.by);
    if (mine) { ui.toast(by && by !== me ? by.name + ' sent you over' : 'Over you go', { kind: 'bad', who: by && by !== me ? by.char.id : undefined }); ui.splat('water'); }
    else if (by === me) { ui.toast('Sent ' + e.r.name + ' over', { kind: 'gold', pri: 2, who: e.r.char.id }); game.word('Splash!', 'gold'); }
  }
}
// The ring's numbers for the HUD.
export function ringHud(h, sim, r) {
  const n = cutsAt(sim.t); h.gapText = ''; h.coins = 0; h.lives = r.lives; h.bumps = r.bumps; h.timeLeft = Math.max(0, RING.time - Math.max(0, sim.t));
  h.breaking = n < RING.cuts && sim.t > 0 && (n + 1) * RING.every - sim.t <= RING.warn;
}
