// What the twists look like: the crow and its ticking parcel, and the two gates of the fork. Rules are in twists.js.
import * as THREE from 'three';
import { Kit, C, propMat, paperLamp } from './props.js';
import { PT } from '../fx.js';
import { PARCEL, FATES } from '../twists.js';
import { RULES } from '../roster.js';
import { clamp, lerp } from '../core.js';

const TINT = { moon: 0x8a7ad8, hop: 0xe8a23a, giant: 0xd63a22, tiny: 0xff7f86, ice: 0x5ab8d8, gifts: 0x3f9a60, cool: 0xf2b830, pinball: 0xc23a8a, magnet: 0x3a62b4 };
const model = (fn) => { const k = new Kit({ q: 2 }); k.ao = false; fn(k); return k.build(); };
// Words on a board, painted once.
function board(text, w, h, colour) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d');
  g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#fff4dc'; g.lineWidth = 14; g.strokeRect(12, 12, c.width - 24, c.height - 24);
  g.fillStyle = '#fff4dc'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = c.height * 0.56; do { g.font = `900 ${size}px system-ui, sans-serif`; size -= 4; } while (g.measureText(text).width > c.width - 50 && size > 12);
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const plane = (map, w, h, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, ...o })); return m; };

export class TwistView {
  constructor(stage, track, camera) {
    this.camera = camera; this.stage = stage; this.track = track; this.o = {}; this.own = []; const root = new THREE.Group(); root.name = 'twists'; stage.root.add(root); this.root = root;
    const mesh = (g) => { const m = new THREE.Mesh(g, propMat.one); m.frustumCulled = false; m.visible = false; root.add(m); return m; };
    this.box = mesh(model((k) => { k.box('matte', 2, 1.8, 2, { c: C.woodL, b: 0.2 }); k.box('lacquer', 2.08, 0.3, 2.08, { c: C.verm, b: 0 }); k.box('lacquer', 0.3, 1.9, 2.1, { c: C.verm, b: 0 }); for (const s of [-1, 1]) k.torus('lacquer', 0.34, 0.1, 5, 10, { c: C.verm, p: [s * 0.34, 1.1, 0], r: [0, 0, s * 0.5] }); }));
    this.spark = mesh(model((k) => { k.tube('matte', [[0, 0.9, 0], [0.3, 1.5, 0], [0.1, 1.9, 0]], 0.07, 5, 8, { c: C.black }); paperLamp(k, 0.1, 2.1, 0, 0.2, C.gold); }));
    this.crow = mesh(model((k) => { k.ball('matte', 0.8, { c: C.black, s: [0.8, 0.8, 1.4] }); k.ball('matte', 0.5, { c: C.black, p: [0, 0.6, -1] }); k.cyl('lacquer', 0.18, 0.02, 0.7, 6, { c: C.gold, p: [0, 0.55, -1.7], r: [-Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) { k.ball('glow', 0.12, { c: C.white, p: [s * 0.3, 0.75, -1.35] }); k.box('matte', 2.6, 0.12, 1.1, { c: C.black, p: [s * 1.6, 0.3, 0], r: [0, 0, s * 0.28], b: 0 }); } k.box('matte', 0.9, 0.1, 1.2, { c: C.black, p: [0, 0.2, 1.4], b: 0 }); }));
    // the seconds, over the box
    this.digits = Array.from({ length: PARCEL.fuse }, (_, i) => board(String(i + 1), 1, 1, i < PARCEL.tick ? '#d63a22' : '#2a2630'));
    this.count = plane(this.digits[0], 2.2, 2.2, { depthTest: false, transparent: true }); this.count.renderOrder = 20; this.count.visible = false; root.add(this.count);
    this.gates = null; this.gone = 0; this.from = { x: 0, y: 0, z: 0 };
  }
  build(f) {
    const t = this.track, g = this.gates = new THREE.Group(); g.userData.d = f.d; this.root.add(g);
    for (const [side, rule] of [[-1, f.a], [1, f.b]]) {
      const half = t.edge(f.s, side) / 2, col = TINT[rule], x = side * half, hex = '#' + col.toString(16).padStart(6, '0'), o = t.at(f.s, x, 0, this.o), arch = new THREE.Group();
      arch.position.set(o.x, o.y, o.z); arch.lookAt(o.x - o.tx, o.y, o.z - o.tz); // its front faces the carts that come
      const w = half - 0.5;
      const m = new THREE.Mesh(model((k) => { for (const s of [-1, 1]) { k.box('lacquer', 0.9, 9, 0.9, { c: col, p: [s * w, 4.5, 0], b: 0.15 }); k.box('matte', 1.6, 0.8, 1.6, { c: C.stone, p: [s * w, 0.2, 0], b: 0.1 }); paperLamp(k, s * w, 10, 0, 0.6, C.gold); } k.box('lacquer', w * 2 + 2, 0.7, 1.1, { c: C.black, p: [0, 9.2, 0], b: 0.1 }); k.box('lacquer', w * 2, 0.4, 0.5, { c: col, p: [0, 5.6, 0], b: 0 }); }), propMat.one);
      arch.add(m);
      const sign = plane(board(RULES[rule].name, w * 1.9, 2.8, hex), w * 1.9, 2.8, { side: THREE.DoubleSide }); sign.position.set(0, 7.3, 0.1); arch.add(sign);
      arch.userData.rule = rule; g.add(arch);
    }
  }
  update(sim, t) {
    const p = sim.parcel, R = p ? this.stage.racers[p.i] : null, P = R?.pos;
    this.box.visible = this.spark.visible = this.count.visible = this.crow.visible = false;
    if (P) {
      const fall = p.st === 'fall' ? clamp((p.end - sim.t - PARCEL.fuse) / PARCEL.drop, 0, 1) : 0, hurry = 1 - p.t / PARCEL.fuse, beat = 1 + Math.max(0, Math.sin(t * (6 + hurry * 22))) * (0.08 + hurry * 0.25);
      const y = P.y + 4.3 + fall * 14;
      this.box.visible = this.spark.visible = true; this.box.position.set(P.x, y, P.z); this.spark.position.copy(this.box.position); this.box.scale.setScalar(beat); this.spark.scale.setScalar(beat); this.box.rotation.set(Math.sin(t * 9) * 0.15 * hurry, t * 1.5, Math.sin(t * 13) * 0.2 * hurry);
      this.from.x = P.x; this.from.y = y; this.from.z = P.z;
      if (fall > 0) { this.crow.visible = true; this.crow.position.set(P.x, y + 1.9, P.z); this.crow.rotation.set(0, Math.atan2(-R.fw[0], -R.fw[2]), Math.sin(t * 16) * 0.2); this.gone = 0; }
      else {
        this.count.visible = true; this.count.material.map = this.digits[clamp(Math.ceil(p.t), 1, PARCEL.fuse) - 1]; this.count.position.set(P.x, y + 2.5, P.z); this.count.quaternion.copy(this.camera.quaternion); this.count.scale.setScalar(p.t <= PARCEL.tick ? beat * 1.2 : 0.85);
        if (this.gone < 1.2) { this.gone += 1 / 60; const g = this.gone; this.crow.visible = true; this.crow.position.set(this.from.x + g * 9, this.from.y + 1.9 + g * g * 14, this.from.z); }
        if (Math.random() < 0.4) this.stage.fx.add(PT.spark, P.x, y + 2.2 * beat, P.z, { vy: 3 + Math.random() * 3, vx: (Math.random() - 0.5) * 5, vz: (Math.random() - 0.5) * 5, c: 0xffd060, s: 0.5, life: 0.35 });
      }
    }
    const f = sim.fate;
    if (f && !this.gates) this.build(f);
    if (this.gates) {
      this.gates.visible = !!f && (!f.pick || f.end - sim.t > 16.5); // they fold away once chosen
      if (f?.pick) for (const a of this.gates.children) { const k = clamp((18 - (f.end - sim.t)) / 1.5, 0, 1); a.scale.setScalar(a.userData.rule === f.pick ? 1 + k * 0.3 : lerp(1, 0.01, k)); }
    }
  }
  // The parcel goes off.
  bang(i) {
    const P = this.stage.racers[i]?.pos; if (!P) return; const fx = this.stage.fx, COL = [0xfff0c0, 0xffa030, 0xd63a22, 0x2a2630];
    for (let k = 0; k < 40; k++) { const a = k * 2.4, v = 6 + Math.random() * 16; fx.add(k % 4 ? PT.puff : PT.paper, P.x, P.y + 2 + Math.random() * 2, P.z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * 10, drag: 2.2, c: COL[k % 4], s: 1.2 + Math.random(), grow: 2.5, life: 0.5 + Math.random() * 0.4 }); }
    fx.add(PT.ring, P.x, P.y + 1, P.z, { c: 0xfff0c0, s: 3, grow: 26, life: 0.45 });
  }
}

// Called once for every event of a frame.
export function twistSay(game, e, me) {
  const ui = game.ui, mine = e.r === me;
  if (e.type === 'parcel') {
    if (e.from < 0) ui.toast(mine ? 'Hot parcel! Pass it' : 'Parcel for ' + e.r.name, { kind: mine ? 'bad' : 'info', pri: 2, who: e.r.char.id });
    else if (mine) { ui.toast('You have it', { kind: 'bad', pri: 2 }); game.word('Pass it!', 'bad'); game.kick(0.3); }
    else if (e.from === me.i) { game.word('Not mine!', 'gold'); ui.toast(e.r.name + ' has it', { kind: 'gold', who: e.r.char.id }); }
  } else if (e.type === 'parceltick') game.audio.event({ type: 'parceltick', left: e.left }, mine);
  else if (e.type === 'parcelbang') { game.tv?.bang(e.r.i); if (mine) { ui.splat('ink'); game.kick(1); game.word('Boom!', 'bad'); } else ui.toast('Boom! ' + e.r.name, { kind: 'info', who: e.r.char.id }); }
  else if (e.type === 'fate') ui.toast('Pick your fate', { kind: 'big' });
  else if (e.type === 'fatepick' && e.r) ui.toast((mine ? 'You chose ' : e.r.name + ' chose ') + RULES[e.rule].name, { kind: mine ? 'gold' : 'info', pri: 2, who: e.r.char.id });
}
