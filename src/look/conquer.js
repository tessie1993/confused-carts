// What Confuse and Conquer looks like: question marks round a muddled head, a paper flag with the boss's face
// on every follower, followers drawn small as ducklings, loyal nonsense in speech bubbles, rice flying to the boss.
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { beast } from '../logo.js';
import { emblem } from '../story/cast.js';
import { shout } from '../story/index.js';
import { isMode, MARKS } from '../conquer.js';
import { PAL, TAU, damp } from '../core.js';

const DUCK = 0.78; // how small a follower is drawn
const once = {};
// A fat question mark about 2 m tall: a gold hook and dot with a dark one a little behind, so it reads on any sky.
function question() {
  const g = new Geo(), hook = [[-0.5, 1.35, 0], [-0.3, 1.82, 0], [0.22, 1.86, 0], [0.54, 1.5, 0], [0.36, 1.08, 0], [0.02, 0.86, 0], [0, 0.52, 0]];
  for (const [r, c, z] of [[0.3, PAL.ink, -0.14], [0.19, 0xffc21f, 0.06]]) g.tube(hook.map((p) => [p[0], p[1], z]), r, { c, glow: 1, cap: 0.5 }, 8, 22).ball(r * 1.25, { p: [0, 0, z], c, glow: 1 }, 10, 8);
  return g.build();
}
const grain = () => new Geo().ball(0.42, { s: [0.8, 1.25, 0.8], c: 0xfffaf0, glow: 1 }, 8, 6).ball(0.3, { p: [0.22, -0.3, 0.1], c: PAL.gold, glow: 1 }, 7, 5).build();

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texture(c) { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
// The boss's face on cream paper with a red border and a ragged tail.
const flags = new Map();
function flagTexture(id) {
  let f = flags.get(id); if (f) return f;
  const c = canvas(256, 200), g = c.getContext('2d'), paper = () => {
    g.clearRect(0, 0, 256, 200); g.beginPath(); g.moveTo(4, 4); g.lineTo(252, 4); g.lineTo(222, 100); g.lineTo(252, 196); g.lineTo(4, 196); g.closePath();
    g.fillStyle = '#fff3cf'; g.fill(); g.lineWidth = 18; g.strokeStyle = '#e23a26'; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#1d1430'; g.stroke();
  };
  paper(); f = texture(c); flags.set(id, f);
  let svg = emblem(id) || beast(id);
  svg = svg.replace('<svg ', `<svg width="200" height="200" ${svg.includes('xmlns') ? '' : 'xmlns="http://www.w3.org/2000/svg" '}`);
  const img = new Image(); img.onload = () => { paper(); g.drawImage(img, 26, 6, 188, 188); f.needsUpdate = true; }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return f;
}
// A speech bubble with its tail downwards. Redrawn only when somebody says something new.
function paintBubble(c, text) {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.font = '700 46px system-ui, sans-serif';
  const words = text.split(' '), lines = ['']; for (const w of words) { const q = lines.at(-1) ? lines.at(-1) + ' ' + w : w; if (g.measureText(q).width > 440 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = q; }
  const two = lines.slice(0, 3), w = Math.min(500, Math.max(...two.map((l) => g.measureText(l).width)) + 44), h = two.length * 52 + 24, x = (c.width - w) / 2, y = c.height - h - 30;
  g.beginPath(); g.roundRect(x, y, w, h, 26); g.moveTo(c.width / 2 - 20, y + h); g.lineTo(c.width / 2, c.height - 4); g.lineTo(c.width / 2 + 22, y + h);
  g.lineWidth = 12; g.strokeStyle = '#1d1430'; g.stroke(); g.fillStyle = '#fffaf0'; g.fill();
  g.fillStyle = '#1d1430'; g.textAlign = 'center'; g.textBaseline = 'middle'; two.forEach((l, i) => g.fillText(l, c.width / 2, y + 38 + i * 52));
}

export class ConquerLook {
  constructor(stage) {
    this.stage = stage; this.sim = stage.sim; this.n = 0; this.m4 = new THREE.Matrix4();
    once.q ||= question(); once.grain ||= grain(); once.pole ||= new Geo().cyl(0.09, 0.11, 5, { p: [0, 2.5, 0], c: PAL.ink }, 8).ball(0.22, { p: [0, 5.1, 0], c: PAL.gold }, 8, 6).build(); once.cloth ||= new THREE.PlaneGeometry(2.7, 2.1, 6, 1);
    const cloth = once.cloth.attributes.position; if (!once.waved) { once.waved = true; for (let i = 0; i < cloth.count; i++) cloth.setZ(i, Math.sin(cloth.getX(i) * 2.6) * 0.14); }
    this.carts = stage.racers.map((R) => ({ R, marks: null, flag: null, bubble: null, duck: 0, said: -9, next: 0, boss: -1, n: 0 }));
    this.grains = Array.from({ length: 24 }, () => ({ t: 1, m: null, a: new THREE.Vector3(), b: null }));
    this.tick = -1;
  }
  marks(c) {
    if (c.marks) return c.marks; const g = (c.marks = new THREE.Group());
    for (let i = 0; i < MARKS - 1; i++) { const m = new THREE.Mesh(once.q, this.stage.base); m.userData.noCast = true; g.add(m); }
    c.R.m.root.add(g); return g;
  }
  flag(c) {
    if (c.flag) return c.flag; const g = (c.flag = new THREE.Group()), pole = new THREE.Mesh(once.pole, this.stage.base);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 }); this.stage.own.push(mat);
    const cloth = c.cloth = new THREE.Mesh(once.cloth, mat); cloth.position.set(1.42, 3.9, 0); cloth.userData.noCast = true; pole.userData.noCast = true; g.add(pole, cloth); g.position.set(0.9, 0.6, 1.3); c.R.m.root.add(g); return g;
  }
  bubble(c) {
    if (c.bubble) return c.bubble; const cv = canvas(512, 220), tex = texture(cv), mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true });
    this.stage.own.push(mat, tex); const s = (c.bubble = new THREE.Sprite(mat)); s.center.set(0.5, 0); s.renderOrder = 9; s.userData.noCast = true; s.userData.cv = cv; s.onBeforeRender = (_r, _s, cam) => (this.cam = cam); c.R.m.root.add(s); return s;
  }
  // A sentence that runs off the picture or under the buttons is not shown at all.
  whole(s) {
    const cam = this.cam; if (!cam) return true; s.updateWorldMatrix(true, false);
    const m = s.matrixWorld.elements, k = Math.hypot(m[0], m[1], m[2]), v = this.v3 ||= new THREE.Vector3();
    v.setFromMatrixPosition(s.matrixWorld).applyMatrix4(cam.matrixWorldInverse); if (v.z > -1) return false;
    const x = v.x, y = v.y, z = v.z;
    for (const [dx, dy] of [[-0.5, 0], [0.5, 1]]) { v.set(x + dx * k, y + dy * k * (s.scale.y / s.scale.x), z).applyMatrix4(cam.projectionMatrix); if (Math.abs(v.x) > 0.96 || v.y < -0.45 || v.y > 0.8) return false; }
    return true;
  }
  say(c, t) {
    const r = c.R.r, id = c.R.r.char.id, line = shout(id, 'joined', (this.sim.seed || 1) + r.i * 71 + ++this.n); if (!line) return;
    const s = this.bubble(c); paintBubble(s.userData.cv, line); s.material.map.needsUpdate = true; c.said = t; c.next = t + 5.5 + (r.i % 3);
  }
  // T: seconds of drawing time. focus: the cart the camera follows.
  update(dt, T, focus) {
    const sim = this.sim; let talking = 0;
    for (const c of this.carts) if (c.bubble && T - c.said < 2.2) talking++;
    for (const c of this.carts) {
      const R = c.R, r = R.r, follows = r.boss >= 0, seen = R.m.root.visible;
      c.duck = damp(c.duck, follows ? 1 : 0, 7, dt); R.duck = c.duck;
      if (c.duck > 0.01) { const k = 1 - (1 - DUCK) * c.duck; this.m4.makeScale(k, k, k); R.m.root.matrix.multiply(this.m4); R.m.root.matrixWorldNeedsUpdate = true; }
      const mine = follows && r.boss === focus.i; if (!!R.m.root.userData.duck !== mine) R.m.root.userData.duck = mine; // my own ducklings are never cut away
      const far = R.pos && focus !== r ? Math.abs(r.d - focus.d) : 0, big = Math.max(1, Math.min(2.2, far / 24));
      // muddle marks
      if (r.muddle > 0 && seen) {
        const g = this.marks(c); g.visible = true;
        g.children.forEach((m, i) => { m.visible = i < r.muddle; if (!m.visible) return; const a = T * 3.2 + (i / Math.max(1, r.muddle)) * TAU, s = (r.muddle > 1 ? 1.2 : 1) * big * (1 + 0.12 * Math.sin(T * 9 + i)); m.position.set(Math.cos(a) * 1.7, 4.5 + Math.sin(T * 5 + i) * 0.2, Math.sin(a) * 1.7); m.scale.setScalar(r === focus ? s * 0.62 : s); m.rotation.z = Math.sin(a * 2) * 0.25; });
      } else if (c.marks) c.marks.visible = false;
      // the flag and the bubble
      if (follows && seen) {
        if (c.boss !== r.boss) { c.boss = r.boss; this.flag(c); c.cloth.material.map = flagTexture(sim.r[r.boss].char.id); c.cloth.material.needsUpdate = true; this.say(c, T + (talking > 0 ? 0.5 : 0)); talking++; }
        const g = this.flag(c); g.visible = true; g.rotation.z = Math.sin(T * 4 + r.i) * 0.06; g.scale.setScalar(Math.min(1.5, big)); c.cloth.rotation.y = Math.sin(T * 7 + r.i * 2) * 0.22;
        if (T > c.next && talking < 1 && far < 60) { this.say(c, T); talking++; }
      } else { c.boss = -1; if (c.flag) c.flag.visible = false; }
      if (c.bubble) {
        const age = T - c.said; c.bubble.visible = follows && seen && age >= 0 && age < 2.2 && far < 90;
        if (c.bubble.visible) { const k = Math.min(1, age * 7) * big * (focus.boss === r.i ? 0.8 : 1); c.bubble.scale.set(6.6 * k, 2.84 * k, 1); c.bubble.position.set(mine ? (r.gangNo & 1 ? 1.6 : -1.6) : 0, mine ? 4.6 : 6.3, 0); c.bubble.visible = this.whole(c.bubble); }
      }
    }
    // in the mode: a grain of rice hops from every follower to the boss, so anybody can see where the points come from
    if (isMode(sim) && sim.t > 0) {
      const beat = Math.floor(sim.t * 1.5);
      if (beat !== this.tick) { this.tick = beat; for (const c of this.carts) { const r = c.R.r; if (r.boss < 0 || !c.R.m.root.visible || Math.abs(r.d - focus.d) > 90) continue; const q = this.grains.find((g) => g.t >= 1); if (!q) break; if (!q.m) { q.m = new THREE.Mesh(once.grain, this.stage.base); q.m.userData.noCast = true; this.stage.root.add(q.m); } q.t = 0; q.from = c.R; q.b = this.stage.racers[r.boss]; } }
    }
    for (const q of this.grains) {
      if (!q.m) continue; if (q.t < 1) q.t += dt / 0.55; q.m.visible = q.t < 1; if (!q.m.visible || !q.from.pos || !q.b.pos) continue;
      const a = q.from.pos, b = q.b.pos, k = q.t; q.m.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + 2.2 + Math.sin(k * Math.PI) * 3.2, a.z + (b.z - a.z) * k); q.m.rotation.set(k * 9, k * 7, 0);
    }
  }
}
