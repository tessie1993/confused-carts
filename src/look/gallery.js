// The picture gallery: every drawing of the menus and the race display as a photo of a real 3D model.
//   const g = new Gallery(renderer, q); g.onpic = (name, url) => ...; for (const _ of g.work()) await idle; or: await g.want('bust:fox')
// One step of work() makes one picture. Models are made for the picture and thrown away; the drivers use the shared shapes of the race.
import * as THREE from 'three';
import { RacerModel } from '../beasts.js';
import { ROSTER, byId } from '../roster.js';
import { TAU, clamp, lerp, mod, rng } from '../core.js';
import { Track, LAYOUTS } from '../track.js';
import { PRINTS } from '../world.js';
import { Field, PAT, Shape, coat, curve, outline, palette, place } from './shape.js';
import { adopt } from './materials.js';
import { Studio } from './still.js';
import { hero, models, propMat } from './props.js';
import { makeBumper, ringAt, BUMPER_IDS } from './bumpers.js';
import { extraEmblems } from './emblems2.js';
import { PORTRAITS, portrait } from './portraits.js';

const PI = Math.PI, { sin, cos, abs, hypot, min, max } = Math, V3 = THREE.Vector3, BOTH = [-1, 1];

/* ---------- the lacquer box: one material, 24 finishes ---------- */
const [GOLD, PALE, RED, CREAM, BLACK, INDIGO, WHITE, WOOD, YELLOW, LEAF, PINK, BLUE, ORANGE, DKGOLD, FOAM, PURPLE, SILVER, BRONZE, CLOTH, ROPE, STORM, SAND, GRASS, ROCK] = Array.from({ length: 24 }, (_, i) => i);
const lac = (c, o) => ({ c, r: 0.32, k: 1, ...o });
const FINISH = [
  { c: 0xffb52e, r: 0.2, m: 0.9, k: 0.5 }, { c: 0xffd878, r: 0.3, m: 0.85, k: 0.3 }, lac(0xdf2a1c), lac(0xfff0d2), lac(0x1d1b2e, { r: 0.28 }), lac(0x2b3a86), lac(0xfffaf2, { r: 0.42, sheen: 0.12 }), { c: 0xb87a44, r: 0.55, k: 0.35, pat: PAT.brushed, f: 0.7 },
  lac(0xffcf3a, { sheen: 0.5 }), lac(0x4fa83e), lac(0xff7fa2), lac(0x1b7fd0), lac(0xff8a1c, { sheen: 0.3 }), { c: 0xa8650f, r: 0.35, m: 0.9, k: 0.3 }, lac(0xbfeaff, { r: 0.2, sheen: 0.3 }), { c: 0x6a3fc8, r: 0.24, m: 0.5, k: 1, irid: 0.55 },
  { c: 0xdfe6f2, r: 0.2, m: 1, k: 0.5 }, { c: 0xe08a4e, r: 0.24, m: 1, k: 0.5 }, { c: 0xe23222, r: 0.75, pat: PAT.cloth, f: 9, sheen: 0.8 }, { c: 0xe9c98a, r: 0.8, pat: PAT.straw, f: 7, sheen: 0.4 }, lac(0x7280ba, { r: 0.4 }), { c: 0xffc244, r: 0.7, sheen: 1.6 },
  { c: 0x74b944, r: 0.7, k: 0.25, sheen: 0.5 }, { c: 0x9a7f74, r: 0.75, k: 0.15 },
];
let COAT; const lacquer = () => { if (!COAT) { COAT = coat(palette(FINISH), { q: 1 }); fine(COAT); } return COAT; };
const fine = (m) => { adopt(m); m.defines.Q = 1; return m; }; // the studio paints with the full brush on every phone

/* ---------- building ---------- */
class Set3 extends THREE.Group {
  // f(S): fill a Shape; k detail
  lac(f, o, k = 1) { const S = new Shape(k); f(S); return this.mesh(S.build(), lacquer(), o, true); }
  mesh(g, m, o = {}, own = false) { const q = new THREE.Mesh(g, m); q.applyMatrix4(o.isMatrix4 ? o : place(o)); q.castShadow = !o.still; q.receiveShadow = !m.isMeshBasicMaterial; q.userData.own = own; this.add(q); return q; }
  // a soft light: colour, size, strength
  halo(c, r, a, p, o = {}) { const g = new THREE.RingGeometry(0.001, r, 40, 10), P = g.attributes.position, C = new Float32Array(P.count * 4), k = new THREE.Color(c); for (let i = 0; i < P.count; i++) C.set([k.r, k.g, k.b, a * (1 - hypot(P.getX(i), P.getY(i)) / r) ** 2], i * 4); g.setAttribute('color', new THREE.BufferAttribute(C, 4)); const q = this.mesh(g, glowMat(), { p, still: 1, ...o }, true); q.userData.free = 1; q.renderOrder = -5; return q; }
  drop() { this.traverse((q) => { if (q.isMesh && q.userData.own) q.geometry.dispose(); }); }
}
let GLOW, SEE; const glowMat = () => (GLOW ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
const on = (M, o) => ({ M: M.clone().multiply(place(o)) }), lie = { r: [PI / 2, 0, 0] };
// clear glass or a ghost: only the rim and the lights can be seen
const glass = (c, lo = 0.08, hi = 0.85) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.08, transparent: true, emissive: c, emissiveIntensity: 0.55 }), u = { value: new THREE.Vector2(lo, hi) }; m.onBeforeCompile = (s) => { s.uniforms.uGl = u; s.fragmentShader = 'uniform vec2 uGl;\n' + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n float gf=1.-abs(dot(normalize(normal),normalize(vViewPosition))); gl_FragColor.a=clamp(mix(uGl.x,uGl.y,gf*gf)+dot(reflectedLight.directSpecular,vec3(.3)),0.,1.);'); }; return fine(m); };

// The ox-cart wheel of the festival: axis y, radius 1 before scaling
function cartWheel(S, M, { rim = RED, spoke = CREAM, hub = GOLD, tyre = GOLD, n = 8, w = 0.13 } = {}) {
  S.lathe(outline([[0.72, -w], [0.94, -w], [0.94, w], [0.72, w]], 0.12, 5), rim, { M }, 56).lathe(outline([[0.9, -w * 1.15], [1.03, -w * 1.15], [1.03, w * 1.15], [0.9, w * 1.15]], 0.07, 4), tyre, { M }, 64);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; S.tube([[0.1 * sin(a), 0, 0.1 * cos(a)], [0.45 * sin(a), 0, 0.45 * cos(a)], [0.78 * sin(a), 0, 0.78 * cos(a)]], (t) => 0.075 - 0.03 * sin(t * PI) + 0.012 * t, spoke, { M, ends: false }, 8, 5); }
  S.lathe(outline([[0.001, -w * 2], [0.16, -w * 1.9, 0.09], [0.25, -w * 1.1, 0.05], [0.25, w * 1.1, 0.05], [0.16, w * 1.9, 0.09], [0.001, w * 2.1]], 0.05, 4, false), hub, { M }, 28).lathe(outline([[0.22, -w * 1.25], [0.3, -w * 1.25], [0.3, w * 1.25], [0.22, w * 1.25]], 0.03, 3), BLACK, { M }, 28);
}
const FLAME = [[0, -1], [0.42, -0.86], [0.66, -0.45], [0.6, 0.02], [0.4, 0.36], [0.36, 0.12], [0.2, 0.42], [0.1, 0.98], [-0.14, 0.62], [-0.3, 0.26], [-0.38, 0.42], [-0.62, 0.0], [-0.66, -0.48], [-0.42, -0.86]];
const flame = (S, M, mats = [RED, ORANGE, YELLOW], d = 0.34) => mats.forEach((m, i) => { const k = [1, 0.7, 0.4][i]; S.plate(FLAME.map(([x, y]) => [x * k, (y + 1) * k - 1 + i * 0.06]), d * (1 - i * 0.12), m, { ...on(M, { p: [0, 0, i * d * 0.42] }), smooth: 64, bevel: d * 0.36, crease: 1.1 }); });
const leafPts = (l, w) => { const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([w * sin(PI * t ** 0.8) * (1 - t * 0.25), t * l]); } for (let i = 9; i > 0; i--) { const t = i / 10; P.push([-w * sin(PI * t ** 0.8) * (1 - t * 0.25), t * l]); } return P; };
const starPts = (n, R, r, a0 = PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const q = i % 2 ? r : R, a = a0 + (i / n) * PI; return [cos(a) * q, sin(a) * q]; });
const spiral = (a, r0, r1, turns, n = 40, dir = 1) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = a + dir * t * turns * TAU, r = lerp(r0, r1, t); return [cos(q) * r, sin(q) * r, 0]; });
// oval gold coin, axis y, long along z, 1 long
const koban = (S, o) => { const M = o.M || place(o), R = M.clone().multiply(place({ s: [0.62, 1, 1] })); S.lathe(outline([[0.001, -0.045], [0.46, -0.045], [0.5, 0], [0.46, 0.055], [0.41, 0.055], [0.38, 0.03], [0.001, 0.03]], 0.02, 2, false), GOLD, { M: R }, 26); for (const [z, w] of [[-0.24, 0.13], [-0.16, 0.16], [0.12, 0.17], [0.2, 0.16], [0.28, 0.12]]) S.tube([[-w, 0.035, z], [w, 0.035, z]], 0.018, DKGOLD, { M, ends: false }, 5, 2); S.lathe(outline([[0.05, 0.02], [0.095, 0.02], [0.095, 0.05], [0.05, 0.05]], 0.01, 1), DKGOLD, on(M, { p: [0, 0, -0.02] }), 12); };

/* ---------- the pictures ---------- */
// Each entry: f(set, id) builds and returns { az, el (degrees), fov, box [left, bottom, right, top] of the frame from -1 to 1, ...shoot options }
const SIZE = { wheel: [256, 256], face: [160, 160], bust: [420, 420], cart: [420, 280], gift: [128, 128], menu: [128, 128], skill: [128, 128], mode: [300, 380], road: [420, 420], bump: [160, 160], sky: [220, 130], star: [64, 64], coin: [64, 64], cup: [200, 220] };

const IDLE = { v: 30, steer: 0, slipA: 0, psi: 0, scale: 1, spin: 0, spinDir: 1, confuse: 0, turbo: 0, trick: 0, vh: 0, air: false, drift: 0 };
const PAINT_OF = { rigid: {}, swim: { swim: 1 }, cloth: { silk: 1 }, fur: { face: 1 } }, FUR = {}; // one set of driver materials for all, or every picture would compile again
function racer(G, id, st = {}, ghost) {
  const m = new RacerModel(byId(id)), u = m.u; G.model = m; m.root.rotation.y = PI; m.moves.auto = false; if (st.clip) m.moves.freeze(...st.clip); for (let i = 0; i < 24; i++) m.update(0.9 + i / 60, 1 / 60, { ...IDLE, ...st }); Object.assign(m.rig.face, m.rig.calm, st.face); u.uBlink.value = 0; u.uRim.value = 0.6; m.tilt.rotation.set(0, 0, st.roll || 0); m.tilt.position.y = 0; if (st.kit) { m.wear(st.kit); m.mats.forEach(fine); }
  for (const k in PAINT_OF) { const c = (FUR[k] ||= fine(coat(Object.fromEntries(Object.entries(m[k].uniforms).map(([n, v]) => [n, { ...v }])), { ...PAINT_OF[k], q: 1 }))); for (const n in c.uniforms) c.uniforms[n].value = m[k].uniforms[n].value; }
  m.root.traverse((o) => { if (!o.isMesh) return; for (const k in FUR) if (o.material === m[k]) { o.material = FUR[k]; if (FUR[k].depth) o.customDepthMaterial = FUR[k].depth; } }); G.add(m.root); return m;
}
// the driver alone, or only the named parts of them (see DriverRig.part)
const HEAD = ['head', 'jaw', 'crestL', 'crestR', 'hat'], alone = (m, bones) => { for (const o of [...m.parts, m.scarf]) o.visible = o === m.rig.mesh; if (bones) m.rig.part(bones); };

const MAKE = {
  face(G, id) {
    const m = racer(G, id); alone(m, HEAD); const B = m.rig.bones; for (const b in B) B[b].rotation.set(0, 0, 0); B.neck.rotation.x = 0.04;
    return { az: -21, el: 5, fov: 18, box: [-0.98, -1.0, 0.98, 0.98], key: [-0.05, 0.55, 0.85], back: [-0.9, 0.7, -0.6], rim: 4.5, sun: 3.9, exposure: 1.28 };
  },
  cart(G, id) {
    racer(G, id, { steer: 0.7, v: 40, roll: 0 });
    return { az: -36, el: 15, fov: 26, box: [-0.95, -0.92, 0.95, 0.94], key: [0.15, 0.8, 0.7], back: [-0.9, 0.6, -0.7], rim: 2.4, size: 5 };
  },
};
// Spins on the loading screen: dead centre, seen through a very long lens, lit from the eye.
MAKE.wheel = (G) => { G.lac((S) => cartWheel(S, place(lie), { spoke: CREAM, rim: RED })); return { pos: [0, 0, 60], at: [0, 0, 0], fov: 2 * Math.atan(1.05 / 60) * (180 / PI), size: 1.6, key: [0, 0.12, 1], back: [0, 0, -1], rim: 0, sun: 1.5, env: 1.15, exposure: 1.3 }; };
const GIFT = {
  none(G) {
    G.lac((S) => { const F = new Field(); F.box(PALE, [0, 0, 0], [0.98, 0.82, 0.98], 0.16).box(PALE, [0, 0.62, 0], [1.08, 0.26, 1.08], 0.14, { k: 0.02 }); F.paint(RED, (x) => abs(x) - 0.24).paint(RED, (x, y, z) => abs(z) - 0.24); S.field(F, 0.085, 5200);
      for (const s of BOTH) { S.tube([[0, 0.92, 0], [s * 0.42, 1.42, 0.05], [s * 0.98, 1.5, 0.1], [s * 0.86, 1.04, 0.14], [0, 0.94, 0.05]], (t) => 0.13 + 0.09 * sin(t * PI), RED, { flat: 0.42, up: [0, 0, 1], roll: PI / 2 }, 12, 24); S.petal(0.95, 0.42, 0.08, RED, { p: [s * 0.08, 0.95, 0.12], r: [1.15, s * 0.6, 0], tip: 0.12, curl: -0.25 }, 10, 8); } S.ball([0.25, 0.2, 0.25], GOLD, { p: [0, 0.99, 0.06] }, 18, 12); });
    return { az: -32, el: 22 };
  },
  // the chevrons of the boost pads
  turbo(G) {
    G.lac((S) => { [[1.0, PALE, 1], [0.12, ORANGE, 0.94], [-0.72, RED, 0.88]].forEach(([y, m, k], i) => S.plate([[0, 0.95], [1.12, -0.15], [1.12, -0.78], [0, 0.32], [-1.12, -0.78], [-1.12, -0.15]].map(([x, z]) => [x * k, z * k]), 0.42, m, { p: [0, y, -i * 0.1], bevel: 0.13, crease: 0.9 })); });
    return { az: -24, el: -12, roll: 0.5 };
  },
  temari(G) {
    const one = (S, p, r, a, rot) => { const M = place({ p, r: rot, s: r }); S.ball(1, a, { M }, 36, 24);
      for (const X of [[0, 0, 0], [PI, 0, 0], [PI / 2, 0, 0], [-PI / 2, 0, 0], [0, 0, PI / 2], [0, 0, -PI / 2]]) { const q = on(M, { r: X }).M; S.lathe(outline([[0.001, 1.0], [0.1, 1.0], [0.07, 1.05], [0.001, 1.06]], 0.02, 1, false), GOLD, { M: q }, 12);
        for (let j = 0; j < 12; j++) S.surf(8, 8, (u, v) => { const t = 0.1 + v * 0.56, w = (j % 2 ? 0.2 : 0.27) * sin(PI * v ** 0.75), f = (j / 12) * TAU + (w * (u - 0.5)) / sin(t), R = 1.006 + 0.03 * sin(PI * u) * sin(PI * v); return [sin(t) * cos(f) * R, cos(t) * R, sin(t) * sin(f) * R, 0, 0]; }, j % 2 ? PALE : CREAM, { M: q, wrap: false }); } };
    G.lac((S) => { one(S, [-0.92, 0.35, -0.9], 0.72, BLUE, [0.4, 0.5, 0.2]); one(S, [0.95, 0.15, -0.8], 0.72, PINK, [0.2, 0.9, 0.5]); one(S, [0, -0.25, 0.4], 1, RED, [0.65, 0.45, 0.3]); }); return { az: 0, el: 10 };
  },
  rocket(G) {
    G.lac((S) => { const M = place({ r: [0, 0, -0.72] }), f = (o) => on(M, o); S.lathe(outline([[0.001, -0.8], [0.4, -0.8], [0.42, 0.75], [0.001, 0.75]], 0.05, 2, false), [RED, CREAM, (x, y) => 0.13 - abs(abs(y) - 0.42)], f({}), 30); for (const y of [-0.78, -0.27, 0.27, 0.74]) S.lathe(outline([[0.36, y - 0.05], [0.46, y - 0.05], [0.46, y + 0.05], [0.36, y + 0.05]], 0.03, 2), GOLD, f({}), 28);
      S.lathe(outline([[0.001, 0.76], [0.58, 0.76, 0.05], [0.3, 1.25, 0.2], [0.001, 1.72]], 0.04, 3, false), GOLD, f({}), 30); S.tube([[0.44, 0.5, -0.1], [0.47, -0.8, -0.1], [0.5, -2.1, -0.1]], 0.075, WOOD, f({}), 8, 8); S.lathe(outline([[0.001, -1.0], [0.22, -1.02], [0.3, -0.78], [0.001, -0.78]], 0.02, 1, false), BLACK, f({}), 20); flame(S, f({ p: [0, -1.42, 0.02], r: [PI, 0, 0], s: [0.58, 0.62, 0.8] }).M); });
    return { az: 12, el: 6 };
  },
  mochi(G) {
    G.lac((S) => { const F = new Field(); F.ell(WHITE, [0, 0.62, 0], [1.32, 0.62, 1.2], { k: 0.1 }).ell(WHITE, [0, 1.42, 0], [0.88, 0.48, 0.82], { k: 0.09 }).ell(WHITE, [0, 0.1, 0], [1.5, 0.16, 1.35], { k: 0.25 }); [[-1.45, 0.5, 0.34], [1.5, 0.35, 0.3], [0.65, 1.3, 0.34], [-0.5, 1.4, 0.26]].forEach(([x, z, r]) => F.ell(WHITE, [x, 0.06, z], [r, 0.11, r], { k: 0.3 })); F.cone(WHITE, [0.8, 0.8, 0.8], [0.9, 0.3, 1.0], 0.2, 0.16, { k: 0.3 }); S.field(F, 0.09, 5200);
      S.ball([0.42, 0.37, 0.42], ORANGE, { p: [0, 2.16, 0] }, 24, 16).tube([[0, 2.5, 0], [0.02, 2.66, 0]], 0.05, WOOD, {}, 6, 2); S.petal(0.85, 0.46, 0.1, LEAF, { p: [0.03, 2.55, 0], r: [0.25, 0, -1.05], curl: 0.15 }, 14, 10); });
    return { az: -16, el: 14, sun: 3, exposure: 1.3 };
  },
  shield(G) {
    const S = G.lac((S) => { S.lathe(outline([[0.94, -0.12], [1.2, -0.12, 0.06], [1.2, 0.1, 0.08], [0.98, 0.18, 0.06], [0.94, 0.02]], 0.05, 3), GOLD, lie, 48).lathe(outline([[1.18, -0.08], [1.29, -0.08], [1.29, 0.04], [1.18, 0.04]], 0.03, 2), RED, lie, 48); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; S.ball(0.075, PALE, { p: [cos(a) * 1.09, sin(a) * 1.09, 0.13] }, 10, 7); }
      const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([sin(t * 1.35) * 0.98, 0.02 + 0.26 * cos(t * 1.6)]); } S.lathe(P.reverse().map(([x, y]) => [x, y, x * 0.42, 1]), BLUE, lie, 48);
      TOMOE(S, place({ p: [0, 0, 0.22] }), 1, FOAM); });
    return { az: -18, el: 8 };
  },
  gong(G) {
    G.lac((S) => { S.lathe(outline([[0.001, -0.1], [0.92, -0.1], [1.0, 0.02, 0.08], [0.94, 0.12, 0.05], [0.66, 0.06], [0.62, 0.12, 0.05], [0.4, 0.13], [0.36, 0.3, 0.12], [0.001, 0.34]], 0.04, 3, false), GOLD, lie, 48); for (const r of [0.8, 0.5]) S.lathe(outline([[r - 0.02, 0.05], [r + 0.02, 0.05], [r + 0.02, 0.13], [r - 0.02, 0.13]], 0.012, 1), DKGOLD, lie, 40);
      for (const s of BOTH) { S.tube([[s * 1.28, -1.3, 0], [s * 1.22, 1.15, 0]], 0.12, RED, { ends: false }, 12, 3).ball([0.24, 0.12, 0.24], BLACK, { p: [s * 1.28, -1.3, 0] }, 14, 8).tube([[s * 0.55, 0.78, 0], [s * 0.6, 1.02, 0]], 0.035, ROPE, {}, 6, 2); S.lathe(outline([[0.1, -0.05], [0.16, -0.05], [0.16, 0.05], [0.1, 0.05]], 0.02, 1), GOLD, { p: [s * 1.265, -0.9, 0] }, 14); }
      S.tube([[-1.62, 1.28, 0], [-0.8, 1.1, 0], [0, 1.06, 0], [0.8, 1.1, 0], [1.62, 1.28, 0]], 0.13, BLACK, { ends: false }, 12, 14).tube([[-1.64, 1.38, 0], [-0.8, 1.2, 0], [0, 1.16, 0], [0.8, 1.2, 0], [1.64, 1.38, 0]], 0.1, RED, { ends: false }, 10, 14);
      S.tube([[1.45, -1.05, 0.75], [0.72, -0.35, 0.6]], 0.06, WOOD, { ends: false }, 8, 3).ball([0.27, 0.27, 0.27], CLOTH, { p: [0.62, -0.26, 0.58] }, 16, 12).lathe(outline([[0.05, -0.08], [0.1, -0.08], [0.1, 0.08], [0.05, 0.08]], 0.02, 1), GOLD, { p: [0.85, -0.47, 0.63], r: [0, 0, 0.8] }, 12); });
    return { az: -14, el: 5 };
  },
  kite(G) {
    G.lac((S) => { const M = place({ p: [0.1, 0.35, 0], r: [0.1, 0, 0.62], s: 1.35 }), f = (o) => on(M, o), D = (k) => [[0, 1.3 * k], [0.92 * k, 0.15 * k], [0, -1.25 * k], [-0.92 * k, 0.15 * k]]; S.plate(D(1.07), 0.08, GOLD, f({ p: [0, 0, -0.05] })).plate(D(1), 0.14, RED, { ...f({}), bevel: 0.05 }).plate(D(0.56), 0.1, CREAM, { ...f({ p: [0, 0.02, 0.08] }), bevel: 0.03 }); S.lathe(outline([[0.001, 0], [0.2, 0], [0.18, 0.08], [0.001, 0.12]], 0.03, 2, false), RED, f({ p: [0, 0.06, 0.12], r: [PI / 2, 0, 0] }), 20); S.tube([[0, 1.3, 0.05], [0, -1.25, 0.05]], 0.035, WOOD, f({ p: [0, 0, -0.14] }), 6, 2);
      for (const [x, m, l] of [[-0.1, RED, 1], [0.16, YELLOW, 0.8]]) S.tube([[x * 0.3, -1.15, 0], [x - 0.22, -1.45, 0.1], [x + 0.18, -1.45 - 0.35 * l, 0], [x - 0.12, -1.45 - 0.75 * l, 0.12], [x + 0.2, -1.45 - 1.05 * l, 0]], (t) => 0.05 + 0.13 * min(1, t * 4), m, { ...f({}), flat: 0.22, up: [1, 0, 0] }, 12, 26);
      S.tube([[-0.1, 0.4, 0.15], [-0.75, 0.1, 0.75], [-0.75, -0.55, 0.9], [-0.95, -0.95, 0.8]], 0.05, ROPE, {}, 8, 18); S.lathe(outline([[0.1, -0.05], [0.18, -0.05], [0.18, 0.05], [0.1, 0.05]], 0.03, 2), GOLD, { p: [-0.97, -1.02, 0.8], r: [PI / 2, 0, 0] }, 16); S.tube([[-0.98, -1.16, 0.8], [-1.02, -1.5, 0.8], [-0.84, -1.82, 0.8], [-0.44, -1.76, 0.8], [-0.34, -1.4, 0.8]], (t) => 0.13 - max(0, t - 0.75) * 0.44, GOLD, {}, 12, 20); });
    return { az: 0, el: 0 };
  },
};
MAKE.gift = (G, id) => ({ box: [-0.93, -0.93, 0.93, 0.93], fov: 24, rim: 2.2, ...GIFT[id](G) });

/* ---------- shared props ---------- */
const TOMOE = (S, M, r, m) => { for (let i = 0; i < 3; i++) { const f = on(M, { r: [0, 0, (i / 3) * TAU + 0.5], s: r }), c = (t) => { const q = t * 2.2, k = lerp(0.4, 0.68, t); return [cos(q) * k, sin(q) * k, 0]; }; S.tube([0, 0.25, 0.5, 0.75, 1].map(c), (t) => 0.2 * (1 - t) ** 0.8 + 0.012, m, { ...f, flat: 0.6 }, 12, 18); S.ball([0.21, 0.21, 0.13], m, on(f.M, { p: [0.4, 0, 0.01] }), 16, 10); } };
// ring around an upright axis: inner radius, height, width, half height
const band = (S, M, r, y, w, h, m = GOLD, seg = 28) => S.lathe(outline([[r, y - h], [r + w, y - h], [r + w, y + h], [r, y + h]], min(w, h) * 0.6, 2), m, { M }, seg);
// open folding fan in the xy plane, pivot at the origin
function fan(S, M, { R = 1.5, a = 1.1, body = RED, trim = PALE, n = 9 } = {}) {
  S.surf(n * 4, 6, (u, v) => { const q = (u - 0.5) * 2 * a, r = lerp(0.42, 1, v) * R, z = (abs(((u * n) % 1) - 0.5) - 0.25) * 0.22 * v; return [sin(q) * r, cos(q) * r, z, u, v, v - 0.8]; }, [body, trim], { M, wrap: false });
  for (let i = 0; i <= n; i++) { const q = (i / n - 0.5) * 2 * a, e = i === 0 || i === n, k = R * (e ? 1.02 : 0.96); S.tube([[0, 0, e ? 0.04 : 0], [sin(q) * k, cos(q) * k, e ? 0.04 : -0.02]], e ? 0.065 : 0.035, e ? BLACK : WOOD, { M, ends: false }, 6, 2); }
  S.tube(Array.from({ length: 13 }, (_, i) => { const q = (i / 12 - 0.5) * 2 * a; return [sin(q) * R, cos(q) * R, 0]; }), 0.045, trim, { M, ends: false }, 8, 30); S.ball([0.11, 0.11, 0.1], GOLD, on(M, { p: [0, 0, 0.06] }), 12, 8);
}
// trophy, foot at y 0, about 3.4 high
function cup(S, M, m = GOLD, trim = RED) {
  const L = (p, q, seg = 40, o = 0.05) => S.lathe(outline(p, o, 3, false), q, { M }, seg);
  L([[0.001, 0], [0.98, 0, 0.05], [0.98, 0.3, 0.06], [0.84, 0.36, 0.04], [0.84, 0.62, 0.08], [0.001, 0.66]], BLACK); band(S, M, 0.95, 0.31, 0.08, 0.05, m, 44);
  L([[0.62, 0.62], [0.6, 0.72, 0.06], [0.26, 0.9, 0.12], [0.17, 1.15, 0.1], [0.3, 1.26, 0.06], [0.3, 1.36, 0.06], [0.18, 1.44, 0.05], [0.36, 1.58, 0.1], [0.92, 1.95, 0.35], [1.12, 2.7, 0.3], [1.24, 3.3, 0.05], [1.12, 3.34, 0.04], [0.98, 2.7, 0.2], [0.6, 2.0, 0.2], [0.001, 1.9]], m, 48);
  band(S, M, 1.18, 3.29, 0.13, 0.08, m, 48); band(S, M, 1.13, 3.03, 0.08, 0.05, trim, 48);
  for (const s of BOTH) S.tube([[s * 1.12, 2.98, 0], [s * 1.62, 3.12, 0], [s * 1.82, 2.68, 0], [s * 1.5, 2.2, 0], [s * 1.0, 2.06, 0], [s * 0.98, 2.3, 0], [s * 1.2, 2.34, 0]], (t) => 0.125 - t * 0.055, m, { M }, 12, 34);
  cartWheel(S, on(M, { p: [0, 2.52, 1.16], r: [PI / 2 - 0.16, 0, 0], s: [0.55, 0.62, 0.55] }).M, { rim: trim, spoke: CREAM, hub: m, tyre: m });
}
function drum(S, M) { // barrel lying on its side, skin toward +z
  const A = on(M, lie).M; S.lathe(outline([[0.98, -0.8], [1.2, -0.3, 0.3], [1.2, 0.3, 0.3], [0.98, 0.8]], 0.2, 5, false), RED, { M: A }, 48); for (const y of [-0.8, 0.8]) band(S, A, 0.9, y, 0.17, 0.08, GOLD, 48);
  S.lathe(outline([[0.95, 0.8], [0.95, 0.9, 0.06], [0.001, 0.93]], 0.05, 2, false), CREAM, { M: A }, 40); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; S.ball(0.055, PALE, on(M, { p: [cos(a) * 1.05, sin(a) * 1.05, 0.66] }), 8, 6); } TOMOE(S, on(M, { p: [0, 0, 0.93] }).M, 0.92, BLACK);
}
function helmet(S) { // facing +z
  const O = place(), F = place({ p: [0, 0.42, 1.1], r: [PI / 2 - 0.12, 0, 0] }); S.lathe(outline([[1.06, 0, 0.02], [1.04, 0.45, 0.3], [0.62, 1.0, 0.45], [0.001, 1.14]], 0.4, 8, false), INDIGO, {}, 56); band(S, O, 1.02, 0.01, 0.11, 0.07, GOLD, 56);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + PI / 6; S.tube([[1.07, 0], [1.07, 0.42], [0.9, 0.78], [0.55, 1.03], [0.1, 1.15]].map(([r, y]) => [sin(a) * r, y, cos(a) * r]), 0.035, GOLD, {}, 6, 14); } S.ball([0.17, 0.13, 0.17], GOLD, { p: [0, 1.17, 0] }, 14, 9);
  S.lathe(outline([[1.0, 0.02], [1.42, -0.14, 0.05], [1.42, -0.08, 0.02], [1.0, 0.1]], 0.02, 2), BLACK, { a0: -1.05, a1: 1.05 }, 30).tube(Array.from({ length: 9 }, (_, i) => { const a = -1.05 + (i / 8) * 2.1; return [sin(a) * 1.42, -0.11, cos(a) * 1.42]; }), 0.045, GOLD, { ends: false }, 8, 24);
  for (let i = 0; i < 4; i++) { const r = 1.1 + i * 0.13, y = -0.12 - i * 0.24; S.lathe(outline([[r, y], [r + 0.16, y - 0.27, 0.03], [r + 0.22, y - 0.25, 0.03], [r + 0.05, y + 0.02]], 0.02, 2), i % 2 ? RED : BLACK, { a0: 1.2, a1: TAU - 1.2 }, 44); }
  for (const s of BOTH) { S.plate([[0, 0], [0.12, 0.34], [0.62, 0.42], [0.74, 0.08], [0.46, -0.2], [0.05, -0.18]].map(([x, y]) => [x * s, y]), 0.09, RED, { p: [s, -0.1, 0.62], r: [0, s * 0.5, 0], smooth: 30, bevel: 0.03 }).ball([0.13, 0.13, 0.06], GOLD, { p: [s * 1.34, 0.02, 0.47] }, 14, 8);
    S.plate([[0.04, 0], [0.4, 0.02], [0.9, 0.42], [1.2, 1.05], [1.2, 1.75], [1.02, 1.2], [0.72, 0.8], [0.38, 0.5], [0.04, 0.4]].map(([x, y]) => [x * s, y]), 0.12, GOLD, { p: [0, 0.32, 1.02], r: [-0.12, 0, 0], smooth: 48, bevel: 0.045 }); S.tube([[s * 1.02, -0.3, 0.35], [s * 0.72, -0.95, 0.62], [s * 0.12, -1.25, 0.72]], 0.075, CLOTH, {}, 9, 14).tube([[0, -1.25, 0.74], [s * 0.16, -1.5, 0.76], [s * 0.2, -1.8, 0.72]], (t) => 0.06 + t * 0.05, CLOTH, {}, 8, 8); }
  S.ball([0.29, 0.1, 0.29], RED, { M: F }, 24, 12).ball([0.11, 0.09, 0.09], CLOTH, { p: [0, -1.25, 0.74] }, 10, 8); band(S, F, 0.27, 0.02, 0.09, 0.05, PALE);
}

/* ---------- modes ---------- */
// waving flag on its pole: checks or a sun
const flag = (S, M, mats, f) => { S.surf(44, 30, (u, v) => { const x = u * 1.75, y = (v - 0.5) * 1.25; return [0.06 + x, 1.35 + y + 0.07 * sin(x * 2.6), 0.16 * sin(x * 3.4 + v * 0.6) * min(1, u * 3), u, v, f(x, y)]; }, mats, { M, wrap: false }); S.tube([[0, -1.4, 0], [0, 2.1, 0]], 0.06, BLACK, { M, ends: false }, 10, 3).ball([0.13, 0.17, 0.13], GOLD, on(M, { p: [0, 2.2, 0] }), 14, 9); };
const checks = (n) => (x, y) => { const a = x * n + 0.001, b = (y + 0.625) * n, q = (abs(Math.floor(a) + Math.floor(b)) % 2) * 2 - 1, e = (t) => 0.5 - abs(t - Math.floor(t) - 0.5); return (q * min(e(a), e(b))) / n; };
const HOLD = new THREE.MeshBasicMaterial({ colorWrite: false });
const MODE = {
  race(G) { G.lac((S) => { cup(S, place({ s: 0.95 }), GOLD); flag(S, place({ p: [1.0, 1.55, -0.9], r: [0, 0.12, -0.42], s: [0.95, 1.05, 1] }), [CREAM, BLACK], checks(3.2)); flag(S, place({ p: [-1.0, 1.55, -0.75], r: [0, -0.12, 0.42], s: [-0.95, 1.05, 1] }), [CLOTH, CREAM], (x, y) => 0.36 - hypot(x - 0.85, y)); }); return { az: 0, el: 7 }; },
  trial(G) {
    const H = G.lac((S) => { const T = (p, m, seg, o) => S.lathe(outline(p, 0.05, 4, false), m, o || {}, seg); for (const y of BOTH) { const M = place({ s: [1, y, 1] }); T([[0.001, 1.42], [1.02, 1.42, 0.06], [1.02, 1.6, 0.06], [0.88, 1.66], [0.82, 1.8, 0.06], [0.001, 1.84]], RED, 44, { M }); band(S, M, 0.98, 1.51, 0.11, 0.05, GOLD, 44); T([[0.001, 1.34], [0.7, 1.34], [0.7, 1.44], [0.001, 1.44]], GOLD, 32, { M }); } for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; T([[0.001, -1.45], [0.09, -1.45], [0.06, -0.9, 0.1], [0.12, 0, 0.3], [0.06, 0.9, 0.1], [0.09, 1.45], [0.001, 1.45]], GOLD, 14, { p: [sin(a) * 0.86, 0, cos(a) * 0.86] }); }
      T([[0.001, -1.33], [0.6, -1.32, 0.05], [0.56, -1.05, 0.12], [0.3, -0.72, 0.1], [0.001, -0.42]], SAND, 36); T([[0.001, 0.02], [0.05, 0.04], [0.3, 0.32, 0.1], [0.56, 0.72, 0.12], [0.5, 0.82, 0.04], [0.001, 0.74]], SAND, 36); S.tube([[0, 0.05, 0], [0, -0.5, 0]], 0.03, SAND, { ends: false }, 8, 2); });
    const L = new THREE.LatheGeometry(outline([[0.6, -1.36], [0.72, -1.1, 0.2], [0.5, -0.5, 0.3], [0.08, 0, 0.12], [0.5, 0.5, 0.3], [0.72, 1.1, 0.2], [0.6, 1.36]], 0.2, 8, false).map(([x, y]) => new THREE.Vector2(x, y)), 48); G.extra = [glass(0xcfeaff, 0.05, 0.75), glass(0x5cd0ff, 0.3, 1)]; G.mesh(L, G.extra[0], { still: 1 }, true).renderOrder = 4;
    G.halo(0xffc24a, 1.9, 0.75, [0, -0.2, -1.1]); const m = racer(G, 'crane', { v: 40, steer: 0.3 }), g = m.root, ghost = []; g.scale.setScalar(0.62); g.position.set(1.35, -1.75, -1.6); g.rotation.y = -0.75; g.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = false; if (o === m.scarf) o.visible = false; o.material = G.extra[1]; o.renderOrder = 2; const d = new THREE.Mesh(o.geometry, HOLD); d.renderOrder = 1; ghost.push([o, d]); }); for (const [o, d] of ghost) o.add(d);
    return { az: -8, el: 8, fit: [H], box: [-0.86, -0.3, 0.2, 0.93] };
  },
  knockout(G) {
    G.lac((S) => { const F = new Field(); [[0, 0.5, 0, 0.95], [-1.0, 0.25, 0.05, 0.72], [1.02, 0.3, 0, 0.7], [-0.5, 0.95, -0.1, 0.62], [0.55, 1.0, -0.1, 0.55], [-1.6, 0.02, 0, 0.42], [1.62, 0.05, 0, 0.42], [0.1, 0.1, 0.45, 0.6]].forEach(([x, y, z, r]) => F.ell(STORM, [x, y, z], [r, r * 0.88, r * 0.85], { k: 0.12 })); F.box(STORM, [0, -0.75, 0], [2.2, 0.35, 1.5], 0.05, { cut: 1, k: 0.25 }); S.field(F, 0.1, 6500);
      const curl = (x, y, z, r, d, m) => S.tube(spiral(d > 0 ? PI : 0, r, r * 0.12, 1.35, 22, -d).map(([a, b]) => [x + a, y + b, z]), (t) => 0.085 * (1 - t * 0.45), m, {}, 9, 34); curl(-0.95, 0.35, 0.72, 0.5, 1, FOAM); curl(0.98, 0.42, 0.68, 0.46, -1, FOAM); curl(0.08, 0.72, 0.92, 0.42, 1, WHITE);
      const Z = [[0.1, 0.9], [0.55, 0.9], [0.32, 0.3], [0.62, 0.3], [-0.12, -0.95], [0.06, -0.12], [-0.25, -0.12]]; for (const [x, y, k, r] of [[-1.35, -0.75, 0.85, 0.12], [1.42, -0.72, 0.78, -0.1]]) S.plate(Z, 0.24, PALE, { p: [x, y, 0.1], s: k, r: [0, 0, r], bevel: 0.07 });
      cartWheel(S, place({ p: [0.02, -1.35, 0.25], r: [PI / 2 - 0.1, 0.35, 0.3], s: 0.92 })); S.tube([[-0.62, -0.25, 0.3], [-0.95, -0.75, 0.5], [-0.7, -1.2, 0.72], [-0.25, -0.78, 0.62], [-0.45, -0.45, 0.5]], (t) => 0.2 * (1 - t * 0.7), STORM, {}, 12, 24).tube([[0.62, -0.25, 0.3], [0.98, -0.8, 0.45], [0.72, -1.25, 0.72], [0.3, -0.85, 0.66]], (t) => 0.19 * (1 - t * 0.7), STORM, {}, 12, 24); });
    return { az: 0, el: 2, rim: 3 };
  },
  confusion(G) {
    G.lac((S) => { const P = [[0, -2.0, 0], [0.16, -1.1, 0.05], [-0.16, -0.1, 0], [0.14, 0.9, 0], [0, 1.75, 0]], C = curve(P); S.tube(P, (t) => 0.17 - t * 0.03, WOOD, {}, 14, 28);
      const arrow = (t, a, tilt, m, l = 1.35, k = 1) => { const p = C(t); S.plate([[-0.4, -0.24], [l - 0.42, -0.24], [l - 0.42, -0.42], [l, 0], [l - 0.42, 0.42], [l - 0.42, 0.24], [-0.4, 0.24], [-0.22, 0]].map(([x, y]) => [x * k, y * k]), 0.16, m, { p: [p.x, p.y, p.z + 0.2], r: [0, a, tilt], bevel: 0.05 }).ball(0.07, GOLD, { p: [p.x, p.y, p.z + 0.32] }, 10, 7); };
      arrow(0.93, -0.35, 0.25, RED, 1.5); arrow(0.78, PI + 0.4, 0.14, PALE, 1.45); arrow(0.62, 0.5, -0.32, BLUE, 1.4); arrow(0.46, PI - 0.3, -0.2, PINK, 1.35); arrow(0.32, -0.2, 0.42, LEAF, 1.2, 0.92); S.ball([0.23, 0.27, 0.23], GOLD, { p: [0, 1.9, 0] }, 18, 12);
      S.tube(spiral(0.6, 0.35, 1.85, 2.6, 60).map(([x, y]) => [x, y + 0.25, -0.75]), (t) => 0.06 + 0.13 * t * (1 - max(0, t - 0.9) * 8), PURPLE, {}, 12, 110); S.lathe(outline([[0.001, -2.1], [0.75, -2.1, 0.06], [0.6, -1.88, 0.1], [0.001, -1.8]], 0.05, 3, false), GRASS, {}, 30); });
    return { az: -6, el: 6 };
  },
  coins(G) {
    const R = rng(12), S = new Shape(1); koban(S, {}); const g = S.build(), put = (M) => G.mesh(g, lacquer(), M, true); G.halo(0xffb637, 2.1, 0.55, [0, 0.4, -1.4]);
    for (let l = 0; l < 7; l++) { const r = 1.62 - l * 0.26, n = l === 6 ? 1 : Math.round(r * 9); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + l * 0.7 + R() * 0.3, k = l === 6 ? 0 : r + R.range(-0.1, 0.1); put(on(place({ p: [sin(a) * k, -1.5 + l * 0.19 + R() * 0.08, cos(a) * k * 0.85], r: [(l ? 0.5 : 0.1) + R.range(-0.15, 0.2), a, 0] }), { r: [R.range(-0.15, 0.15), R() * TAU, R.range(-0.15, 0.15)] }).M); } }
    put(place({ p: [0.05, 1.0, 0.1], r: [PI / 2 - 0.1, 0.5, 0.16], s: 1.6 })); G.lac((T) => { for (const [x, y, k] of [[-1.05, 0.95, 0.3], [1.15, 0.5, 0.24], [0.95, 1.65, 0.18]]) T.plate(starPts(4, 1, 0.26), 0.3, PALE, { p: [x, y, 0.4], s: k, bevel: 0.1 }); });
    return { az: 0, el: 20 };
  },
};
// a small cart for the crowded pictures, standing where asked
const small = (G, id, p, ry, sc = 1, st = {}) => { const g = new THREE.Group(), own = G.model, m = racer(G, id, { v: 20, ...st }); G.model = own || m; m.root.rotation.y = ry; g.add(m.root); g.position.set(...p); g.scale.setScalar(sc); G.add(g); return m; };
// a question mark, standing at p
const what = (S, p, k, mat) => { const M = place({ p, s: k }); S.tube([[-0.55, 0.75, 0], [-0.4, 1.3, 0], [0.2, 1.45, 0], [0.62, 1.05, 0], [0.45, 0.6, 0], [0.02, 0.32, 0], [0, -0.1, 0]], 0.2, mat, { M, ends: false }, 8, 22); S.ball(0.27, mat, on(M, { p: [0, -0.62, 0] }), 10, 7); };
// Two carts nose to nose on a round sumo ring with its straw rope, above the sea.
MODE.ring = (G) => {
  const H = G.lac((S) => { S.lathe(outline([[0.001, -1.3], [5.6, -1.3, 0.2], [6.9, -0.2, 0.2], [6.9, 0, 0.1], [0.001, 0]], 0.3, 4, false), [SAND, RED, (x, y) => -0.35 - y], {}, 56); const rope = (r, y, t, m, n) => S.tube(Array.from({ length: 33 }, (_, i) => [cos((i / 32) * TAU) * r, y, sin((i / 32) * TAU) * r]), t, m, { ends: false }, 8, n);
    rope(5.5, 0.14, 0.34, ROPE, 80); rope(7.3, -1.25, 0.5, BLUE, 56); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; S.ball([0.75, 0.42, 0.75], FOAM, { p: [cos(a) * 7.4, -1.15, sin(a) * 7.4] }, 8, 6); } for (const [x, z, k] of [[-0.5, -0.4, 0.7], [0.55, 0.6, 0.55], [0.1, -1.4, 0.45]]) S.plate(starPts(6, 1.1, 0.4), 0.14, PALE, { p: [x, 1.9 + z * 0.4, z], s: k, bevel: 0.04 }); });
  small(G, 'beetle', [3.55, 0, 0.1], PI / 2, 0.92); small(G, 'tanuki', [-3.55, 0, -0.1], -PI / 2, 0.92, { kit: { bumper: 'mochi' } });
  return { az: 14, el: 30, rim: 2, fit: [H], box: [-0.97, -0.28, 0.97, 0.86] };
};
// A cart leading a row of small carts with paper flags, all of them puzzled.
MODE.conquer = (G) => {
  const line = [['fox', [1.6, 0, -2.6]], ['koi', [-1.5, 0, -6.6]], ['dragon', [1.0, 0, -10.6]]];
  small(G, 'crane', [-0.9, 0, 1.6], -0.5, 1.05);
  line.forEach(([id, p]) => small(G, id, p, -0.25, 0.55));
  G.lac((S) => { line.forEach(([, [x, , z]], i) => { const M = place({ p: [x + 1.5, 2.5, z], s: [0.85, 0.85, 0.85] }); flag(S, M, [CREAM, RED], (a, b) => 0.38 - hypot(a - 0.85, b)); what(S, [x - 0.5, 4.5 + (i % 2) * 0.3, z], 1.05, [PALE, YELLOW, PINK][i]); }); });
  return { az: 24, el: 22, rim: 2.4, box: [-0.98, -0.34, 0.98, 0.94] };
};
MAKE.mode = (G, id) => ({ box: [-0.93, -0.3, 0.93, 0.94], fov: 24, rim: 2.4, ...MODE[id](G) });

/* ---------- main menu ---------- */
const MENU = {
  quick(G) { G.lac((S) => { flame(S, place({ p: [-0.85, 0.62, -0.3], r: [0, 0, 0.95], s: [1.1, 1.4, 1] })); flame(S, place({ p: [-1.0, -0.35, -0.35], r: [0, 0, 1.25], s: [0.6, 0.85, 1] })); cartWheel(S, place({ p: [0.35, -0.1, 0.2], r: [PI / 2, 0, 0] })); }); return { az: 14, el: 4 }; },
  campaign(G) {
    G.lac((S) => { const Z = (x) => 0.16 * sin(x * 2.2) + 0.05, sun = (x, y) => 0.44 - hypot(x - 0.12, y - 0.14), wide = (n, m, f, c) => S.surf(n, m, (u, v) => { const x = (u - 0.5) * 2.5, [y, z] = f(x, v); return [x, y, Z(x) + z, u, v]; }, c, { wrap: false }); wide(44, 30, (x, v) => [(v - 0.5) * 1.6, 0], [CREAM, RED, sun]); wide(36, 6, (x, v) => [lerp(-0.79, -0.42 + 0.17 * sin(x * 2.6 + 1) + 0.06 * sin(x * 7), v), 0.015], BLUE); for (const y of BOTH) wide(30, 2, (x, v) => [y * (0.74 + (v - 0.5) * 0.12), 0.02], GOLD);
      for (const s of BOTH) { const M = place({ p: [s * 1.38, 0, Z(s * 1.25) - 0.03] }); S.lathe(outline([[0.001, -0.84], [0.25, -0.84], [0.25, 0.84], [0.001, 0.84]], 0.05, 2, false), RED, { M }, 28); for (const y of BOTH) { S.lathe(outline([[0.001, 0], [0.13, 0], [0.13, 0.12], [0.22, 0.16], [0.22, 0.3], [0.001, 0.36]], 0.04, 2, false), GOLD, on(M, { p: [0, y * 0.83, 0], s: [1, y, 1] }), 22); band(S, M, 0.23, y * 0.7, 0.06, 0.05); } } });
    return { az: -16, el: 10, roll: 0.08 };
  },
  online(G) {
    G.lac((S) => { fan(S, place({ p: [0, 0.12, -0.2], r: [0, 0, 0.42] }), { R: 1.85, a: 1.28, n: 10 }); fan(S, place({ p: [0, -0.12, -0.2], r: [0, 0, PI + 0.42] }), { R: 1.85, a: 1.28, n: 10, body: BLUE, trim: CREAM });
      const M = place({ p: [0, 0, 0.45], r: [0.35, 0.4, 0.2], s: 0.8 }), land = (x, y, z) => (sin(x * 3.1 + 1.3) * cos(z * 2.7 + y * 1.2) + 0.6 * sin(y * 4.2 + x * 2 + 0.6) - 0.32) * 0.12; S.ball(1, [BLUE, LEAF, land], { M }, 56, 36); band(S, on(M, { r: [0.2, 0, -0.35] }).M, 1.12, 0, 0.12, 0.05, GOLD, 48); });
    return { az: -10, el: 6 };
  },
  board(G) { G.lac((S) => cup(S, place(), GOLD)); return { az: -14, el: 9 }; },
  options(G) {
    G.lac((S) => { drum(S, place({ p: [0, 0.2, 0] })); for (const s of BOTH) { for (const z of [0.38, -0.38]) S.tube([[s * 0.95, -0.2, z], [s * 1.05, -0.75, z], [s * 1.25, -1.3, z]], 0.12, BLACK, { ends: false }, 10, 6); S.tube([[s * 1.25, -1.3, -0.62], [s * 1.25, -1.3, 0.62]], 0.13, BLACK, {}, 10, 3).tube([[s * 0.42, 0.72, 1.15], [s * 1.35, 1.6, 1.5]], 0.1, WOOD, {}, 10, 4).ball(0.17, CREAM, { p: [s * 0.4, 0.7, 1.15] }, 12, 8); } });
    return { az: -24, el: 12 };
  },
  rider(G) { G.lac(helmet); return { az: -26, el: 8 }; },
};
MAKE.menu = (G, id) => ({ box: [-0.93, -0.93, 0.93, 0.93], fov: 24, rim: 2.2, ...MENU[id](G) });

/* ---------- skills ---------- */
const SKILLS = {
  crane(G) {
    G.lac((S) => { for (const s of BOTH) { const M = place({ p: [s * 0.16, -0.1, 0] }), f = (a, l, w, m, z) => S.petal(l, w, 0.13, m, { ...on(M, { p: [s * 0.1, 0, z], r: [0, 0, -s * a] }), root: 0.7, tip: 0.3, curl: 0.06 }, 12, 12); for (let i = 0; i < 7; i++) { const l = 1.95 - i * 0.14; f(0.55 + i * 0.2, l, 0.5, [WHITE, BLACK, (x, y) => y - l * 0.78 + abs(x) * 0.3], i * 0.045); } for (let i = 0; i < 5; i++) f(0.62 + i * 0.27, 1.12 - i * 0.06, 0.44, WHITE, 0.36 + i * 0.03); for (let i = 0; i < 5; i++) f(0.5 + i * 0.3, 0.62, 0.32, RED, 0.5 + i * 0.03); }
      S.ball([0.34, 0.34, 0.24], RED, { p: [0, -0.12, 0.62] }, 22, 14); band(S, place({ p: [0, -0.12, 0.62], r: [PI / 2, 0, 0] }), 0.31, 0, 0.13, 0.08, GOLD, 32); S.plate([[0, -1.45], [0.62, -0.78], [0.62, -0.42], [0, -0.98], [-0.62, -0.42], [-0.62, -0.78]], 0.26, GOLD, { p: [0, 0, 0.45], bevel: 0.08 }); });
    return { az: 0, el: 0, exposure: 1.05 };
  },
  fox(G) {
    G.lac((S) => { flame(S, place({ p: [0, 0.35, -0.75], s: [1.95, 1.75, 1] }), [BLUE, FOAM, WHITE], 0.4);
      const F = new Field(true); F.ell(WHITE, [0, -0.1, 0], [0.92, 0.84, 0.5], { k: 0.1 }).ell(WHITE, [0, -0.52, 0.36], [0.36, 0.34, 0.5], { k: 0.32 }).ell(BLACK, [0, -0.44, 0.84], [0.13, 0.1, 0.08], { k: 0.03 }); F.both((s) => { F.cone(WHITE, [s * 0.52, 0.42, -0.04], [s * 0.86, 1.28, -0.12], 0.36, 0.06, { k: 0.12, flat: 0.5 }).cone(RED, [s * 0.58, 0.56, 0.12], [s * 0.8, 1.08, 0.02], 0.17, 0.04, { paint: 1 }); F.ell(BLACK, [s * 0.42, 0.02, 0.45], [0.25, 0.085, 0.3], { paint: 1, r: [0, 0, s * 0.42] }).ell(RED, [s * 0.66, -0.36, 0.3], [0.07, 0.3, 0.4], { paint: 1, r: [0, 0, s * -0.9] }).ell(RED, [s * 0.56, -0.56, 0.3], [0.06, 0.24, 0.4], { paint: 1, r: [0, 0, s * -0.8] }); }); F.ell(RED, [0, 0.42, 0.4], [0.1, 0.24, 0.4], { paint: 1 }).ell(GOLD, [0, 0.72, 0.3], [0.09, 0.09, 0.4], { paint: 1 }); S.field(F, 0.07, 7000); });
    return { az: -10, el: 2, exposure: 1.05 };
  },
  koi(G) {
    G.lac((S) => { const P = [[-1.35, -1.0], [-1.18, -0.1], [-0.62, 0.78], [0.25, 1.05], [0.95, 0.62], [0.98, 0.02], [0.52, -0.2], [0.22, 0.12], [0.42, 0.4]], inn = (k, d) => P.slice(0, 9 - k).map(([x, y], i) => { const a = P[max(0, i - 1)], b = P[min(8, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); return [x + ((b[1] - a[1]) / l) * d, y - ((b[0] - a[0]) / l) * d, 0.02 * k]; });
      [[0, 0, INDIGO, 0.3], [2, 0.36, BLUE, 0.27], [3, 0.7, FOAM, 0.2], [4, 0.98, BLUE, 0.2]].forEach(([k, d, m, r]) => S.tube(inn(k, d), (t) => r * (1 - 0.72 * t ** 2), m, { flat: 1.3 }, 14, 40));
      const c = curve(inn(0, 0)), R = rng(4); for (let i = 0; i < 26; i++) { const t = 0.3 + (i / 25) * 0.6, q = c(t), e = c(t + 0.02), a = Math.atan2(e.y - q.y, e.x - q.x), r = lerp(0.27, 0.15, i / 25) * R.range(0.85, 1.15), k = R.range(0.04, 0.24); S.ball(r, WHITE, { p: [q.x - sin(a) * k, q.y + cos(a) * k, R.range(-0.05, 0.22)] }, 14, 10); if (i % 4 === 3) S.tube([[0, 0, 0], [0.26, 0.04, 0.05], [0.42, -0.18, 0.05]], (u) => 0.13 * (1 - u) + 0.015, WHITE, { p: [q.x - sin(a) * 0.34, q.y + cos(a) * 0.34, 0.12], r: [0, 0, a] }, 8, 8); }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) S.lathe(outline([[0.001, 0], [0.46 - j * 0.2, 0], [0.44 - j * 0.2, 0.1], [0.001, 0.14]], 0.05, 2, false), j ? FOAM : BLUE, { p: [-1.0 + i * 0.66, -1.12, 0.3 + (i % 2) * 0.12 + j * 0.1], r: [PI / 2, 0, 0] }, 28); for (const [x, y, r] of [[1.42, 0.98, 0.12], [1.5, 0.45, 0.09], [0.95, 1.32, 0.09]]) S.ball(r, PALE, { p: [x, y, 0.1] }, 12, 8); });
    return { az: 0, el: 0 };
  },
  dragon(G) { G.lac((S) => { for (const s of BOTH) flame(S, place({ p: [s * 0.95, -0.35, -0.3], r: [0, 0, s * -0.32], s: [s * 0.62, 0.75, 0.9] })); flame(S, place({ s: [1.25, 1.35, 1.1] })); S.tube(Array.from({ length: 9 }, (_, i) => { const a = -1.15 + (i / 8) * 2.3; return [sin(a) * 1.55, -1.42 + (1 - cos(a)) * 0.35, cos(a) * 0.5]; }), (t) => 0.05 + 0.11 * sin(t * PI), GOLD, {}, 10, 26); }); return { az: 0, el: 4 }; },
  beetle(G) {
    G.lac((S) => { const F = new Field(true); F.ell(PURPLE, [0, -0.85, 0], [0.95, 0.68, 0.6], { k: 0.1 }).ell(PURPLE, [0, -0.35, 0.25], [0.55, 0.4, 0.42], { k: 0.12 }); F.both((s) => F.cone(PURPLE, [s * 0.62, -0.75, 0.2], [s * 1.12, -0.5, 0.3], 0.18, 0.12, { k: 0.12 })); S.field(F, 0.085, 3600);
      const H = new Field(true); H.chain(GOLD, [[0, -0.25, 0.45], [0, 0.25, 0.75], [0, 0.72, 0.55]], (t) => 0.27 - t * 0.05, 10, { k: 0.06, kk: 0.012 }); H.both((s) => H.chain(GOLD, [[0, 0.66, 0.58], [s * 0.5, 0.86, 0.5], [s * 0.86, 1.18, 0.4], [s * 0.88, 1.6, 0.35]], (t) => 0.22 - t * 0.15, 14, { k: 0.12, kk: 0.012 }).chain(GOLD, [[s * 0.42, 0.82, 0.5], [s * 0.4, 1.16, 0.45], [s * 0.3, 1.36, 0.45]], (t) => 0.14 - t * 0.1, 8, { k: 0.08, kk: 0.012 })); S.field(H, 0.07, 4200); band(S, place({ p: [0, -0.08, 0.57], r: [0.6, 0, 0] }), 0.23, 0, 0.1, 0.07, RED);
      for (const s of BOTH) S.ball(0.14, PALE, { p: [s * 0.4, -0.28, 0.56] }, 14, 10).ball(0.075, BLACK, { p: [s * 0.4, -0.27, 0.65] }, 10, 7); });
    return { az: -8, el: 4, rim: 3 };
  },
  tanuki(G) {
    G.lac((S) => { const M = place({ p: [0.1, -1.0, 0], r: [0, 0, 0.12] }); S.plate(leafPts(2.05, 0.86), 0.3, LEAF, { M, bevel: 0.13, crease: 1.2, smooth: 60 }); S.tube([[0, -0.32, 0.05], [0.02, 0.4, 0.2], [0, 1.2, 0.2], [0, 1.85, 0.16]], (t) => 0.085 - t * 0.055, PALE, { M }, 8, 14); for (const s of BOTH) for (let i = 0; i < 3; i++) S.tube([[0, 0.45 + i * 0.42, 0.19], [s * 0.28, 0.66 + i * 0.42, 0.2], [s * (0.52 - i * 0.1), 0.92 + i * 0.4, 0.15]], (t) => 0.05 - t * 0.03, PALE, { M }, 6, 8);
      for (const s of [0, 1]) { const A = place({ r: [0, 0, s * PI] }), c = (a) => [cos(a) * 1.36, sin(a) * 1.36, 0.05]; S.tube([-0.75, -0.35, 0.05, 0.45, 0.72].map(c), (t) => 0.13 + 0.04 * t, GOLD, { M: A, ends: false }, 12, 24).ball(0.13, GOLD, on(A, { p: c(-0.75) }), 10, 7); S.plate([[0, 0.55], [0.48, -0.12], [-0.48, -0.12]], 0.28, GOLD, { ...on(A, { p: c(0.76), r: [0, 0, 0.82] }), bevel: 0.07 }); } });
    return { az: 0, el: 0 };
  },
};
Object.assign(SKILLS, extraEmblems({ M: Array.from({ length: 24 }, (_, i) => i), band, fan, flame, starPts, spiral, on }));
MAKE.skill = (G, id) => ({ box: [-0.93, -0.93, 0.93, 0.93], fov: 24, rim: 2.6, back: [0.8, 0.7, -0.5], ...SKILLS[id](G) });

/* ---------- coin, stars, cups ---------- */
MAKE.coin = (G) => { G.lac((S) => { S.lathe(outline([[0.001, -0.1], [0.8, -0.1], [0.82, -0.16], [1.0, -0.16, 0.05], [1.0, 0.16, 0.05], [0.82, 0.16], [0.8, 0.1], [0.001, 0.1]], 0.03, 2, false), GOLD, lie, 44); const Q = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]]; S.plate(Q(0.28), 0.3, GOLD, { bevel: 0.04 }).plate(Q(0.18), 0.34, BLACK, { bevel: 0.02 }); for (let i = 0; i < 4; i++) S.tube([[-0.16, 0.56, 0.11], [0.16, 0.56, 0.11]], 0.05, DKGOLD, { r: [0, 0, (i * PI) / 2] }, 6, 2); }); return { az: -28, el: 10, fov: 24 }; };
// a cut star: every half point is one flat face; z below 0 looks like a hollow
function facets(R, r, z) { const P = starPts(5, R, r), v = []; for (let i = 0; i < 10; i++) v.push(0, 0, z, ...P[i], 0, ...P[(i + 1) % 10], 0); const g = new THREE.BufferGeometry(), a = new THREE.Float32BufferAttribute(v, 3); g.setAttribute('position', a); g.computeVertexNormals(); if (z < 0) for (let i = 0; i < 30; i++) a.setZ(i, 0); return g; }
MAKE.star = (G, id) => {
  const lit = id === 'on'; G.lac((S) => { S.plate(starPts(5, 1.14, 0.62), 0.24, lit ? DKGOLD : INDIGO, { p: [0, 0, -0.1], bevel: 0.08 }).add(lit ? facets(1.0, 0.52, 0.42) : facets(0.92, 0.5, -0.5), lit ? GOLD : BLACK, place({ p: [0, 0, 0.03] })); });
  return { az: 0, el: 0, fov: 20, box: [-0.96, -0.96, 0.96, 0.96], ...(lit ? { env: 1.1 } : { sun: 2.4 }) };
};
MAKE.cup = (G, id) => { G.lac((S) => cup(S, place(), [GOLD, SILVER, BRONZE][id - 1], [RED, INDIGO, LEAF][id - 1])); return { az: -14, el: 9, fov: 22, env: 1.05 }; };

// a moment of each driver's own act: clip and second, face, part of the body that must fit the frame
const ACT = { crane: { clip: ['idle_menu', 2.6] }, fox: { clip: ['idle_menu', 1.9] }, koi: { clip: ['idle_menu', 2.4] }, dragon: { clip: ['idle_menu', 3.0] }, beetle: { clip: ['idle_menu', 2.4] }, tanuki: { clip: ['idle_menu', 1.2] }, cat: { clip: ['idle_menu', 6.15] }, rabbit: { clip: ['pick_me', 1.66] }, kasa: { clip: ['pick_me', 2.84] } };
// Kuro's wings and fan reach far past the face, so this bust is fitted to the head alone.
const CLOSE = { tengu: { bones: [...HEAD, 'neck'], box: [-0.66, -0.3, 0.66, 0.9] } };
MAKE.bust = (G, id) => {
  const o = portrait(G, id); if (o) return o; // the people and giants of the story
  const m = racer(G, id, ACT[id]), c = CLOSE[id]; alone(m); m.scarf.visible = true;
  return { az: -20, el: 5, fov: 20, only: m.rig.vertices(c?.bones || [...HEAD, 'neck', 'armL', 'armR']), fit: [m.rig.mesh], box: c?.box || [-0.95, -0.55, 0.95, 0.96], key: [0.1, 0.55, 0.9], back: [-0.9, 0.5, -0.7], rim: 2.6, sun: 3.2, exposure: 1.18 };
};

/* ---------- bumpers on their own, for the garage and the goals ---------- */
// Close up on the front corner, where each ring shows what it is made of; the whole loop would be a thin line in a small tile.
MAKE.bump = (G, id) => { const m = makeBumper(id, {}, 2); fine(m.material); G.extra = [m.material]; G.mesh(m.geometry, m.material, {}, false); const c = ringAt(0.1), mark = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 8).translate(...c)); mark.geometry.computeBoundingSphere(); G.extra.push(mark.geometry, mark.material); return { az: 38, el: 34, fov: 22, rim: 2, fit: [mark], box: [-0.96, -0.96, 0.96, 0.96], size: 4 }; };

/* ---------- roads: a table-top island in a lacquer tray, with the true road on it ---------- */
const [ASPH, SEA2, MOSS, BARK, SAKU] = [STORM, SILVER, PURPLE, ROPE, PINK]; // these finishes look different on the island
let LAND; const island = () => (LAND ||= fine(coat(palette(FINISH.map((q, i) => ({ [ASPH]: { c: 0x9489c4, r: 0.7, k: 0.3 }, [GRASS]: { c: 0x74b552, r: 0.85, k: 0.2 }, [SEA2]: lac(0x35b4dc, { r: 0.12 }), [MOSS]: { c: 0x2f7d4a, r: 0.7, k: 0.35, sheen: 0.6 }, [BARK]: { c: 0x8a5636, r: 0.7 }, [SAKU]: { c: 0xff9dbb, r: 0.65, k: 0.3, sheen: 0.9 }, [BLUE]: { c: 0x0c4c92, r: 0.35, k: 0.4 }, [CLOTH]: { c: 0x1a6fc0, r: 0.5, k: 0.3 }, [BRONZE]: { c: 0x2c3f9c, r: 0.5, k: 0.3 }, [SAND]: { c: 0x62bfe6, r: 0.5, k: 0.3 }, [INDIGO]: { c: 0x2f3f94, r: 0.75, k: 0 }, [WHITE]: { c: 0xf6f1ea, r: 0.6, k: 0.3 } })[i] || q)), { q: 1 })));
// el: height of the eye, V: how much steeper than life, R: width of the land beside the road
const PLACE = { eight: { V: 1.7, R: 74, az: 68 }, river: { V: 2.4, R: 74, az: -66 }, spine: { V: 1.6, R: 74, az: -84 } };
// A road without a place of its own gets one from its shape: the long side across the picture, the start towards the front.
function placeOf(T) {
  const f = T.f, N = T.N; let mx = 0, mz = 0, xx = 0, zz = 0, xz = 0, lo = 1e9, hi = -1e9; for (let i = 0; i < N; i += 8) { mx += f.px[i]; mz += f.pz[i]; lo = min(lo, f.py[i]); hi = max(hi, f.py[i]); } const n = Math.ceil(N / 8); mx /= n; mz /= n;
  for (let i = 0; i < N; i += 8) { const x = f.px[i] - mx, z = f.pz[i] - mz; xx += x * x; zz += z * z; xz += x * z; }
  let az = -0.5 * Math.atan2(2 * xz, xx - zz); if ((f.px[0] - mx) * sin(az) + (f.pz[0] - mz) * cos(az) < 0) az += PI;
  return { V: clamp(110 / max(20, hi - lo), 1.1, 2.4), R: 74, az: az * (180 / PI) };
}
// The ground: what lies under the two colours of the island.
function landOf(id, D, T) {
  const zone = (t) => T.zones.some((z) => z.type === t), a = D.theme?.plants?.a || [];
  if (id === 'moon') return [INDIGO, CREAM];
  if (id === 'volcano') return [BLACK, BARK];
  if (D.print === 'winter' || zone('ice')) return [SAND, WHITE];
  if (a.filter((q) => q.startsWith('maple')).length * 2 > a.length) return [BARK, ORANGE];
  if (D.print === 'night' || zone('dark')) return [INDIGO, MOSS];
  return [ROCK, GRASS];
}
// The thing a road is known by, about one unit high, standing on the ground. A road that has none gets a question mark.
const boxAt = (S, x, y, z, w, h, d, m) => { const Q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]; S.plate(Q, d, m, { p: [x, y, z], bevel: 0.02 }); };
const roof = (S, y, r, h, m) => S.lathe(outline([[0.001, y], [r, y], [r * 0.45, y + h * 0.55], [0.001, y + h]], 0.02, 2, false), m, { r: [0, PI / 4, 0] }, 4);
const tree = (S, m) => { S.tube([[0, -0.05, 0], [0.05, 0.3, 0], [-0.02, 0.55, 0]], 0.08, BARK, {}, 8, 6); for (const [x, y, z, r] of [[0, 0.82, 0, 0.3], [-0.3, 0.66, 0.05, 0.22], [0.31, 0.7, -0.04, 0.24], [0.05, 0.66, 0.28, 0.22], [-0.06, 0.68, -0.27, 0.22]]) S.ball(r, m, { p: [x, y, z] }, 14, 10); };
const keep = (S, wall, tile) => { [[0.9, 0], [0.64, 0.34], [0.4, 0.66]].forEach(([w, y]) => { boxAt(S, 0, y + 0.11, 0, w * 0.72, 0.24, w * 0.6, wall); roof(S, y + 0.22, w * 0.68, 0.17, tile); }); S.ball(0.06, GOLD, { p: [0, 1.07, 0] }, 8, 6); };
const SYMBOL = {
  noodle(S) { S.lathe(outline([[0.001, 0], [0.25, 0], [0.27, 0.08], [0.6, 0.5, 0.2], [0.62, 0.58], [0.54, 0.58], [0.001, 0.52]], 0.04, 4, false), [RED, CREAM, (x, y) => 0.3 - y], {}, 40); for (let i = 0; i < 4; i++) S.tube([0, 1, 2, 3, 4].map((k) => [-0.42 + k * 0.21, 0.58 + 0.04 * sin(k * 2 + i), -0.3 + i * 0.2 + 0.06 * sin(k * 3)]), 0.045, CREAM, {}, 8, 14); for (const x of [0.1, 0.26]) S.tube([[x - 0.05, 0.5, 0], [x + 0.35, 1.15, -0.1]], 0.035, WOOD, {}, 6, 2); },
  bath(S) { S.lathe(outline([[0.001, 0], [0.55, 0], [0.62, 0.36], [0.5, 0.36], [0.001, 0.28]], 0.04, 3, false), [WOOD, FOAM, (x, y, z) => hypot(x, z) - 0.5], {}, 28); for (const [x, y, r] of [[-0.18, 0.55, 0.19], [0.12, 0.74, 0.15], [-0.05, 0.98, 0.12], [0.2, 1.14, 0.08]]) S.ball(r, WHITE, { p: [x, y, 0] }, 14, 10); },
  bamboo(S) { for (const [x, z, h] of [[-0.34, 0.1, 1.0], [-0.12, -0.2, 1.2], [0.16, 0.12, 0.9], [0.38, -0.1, 1.08]]) { S.tube([[x, 0, z], [x * 1.1, h, z]], 0.06, LEAF, {}, 8, 2); for (let y = 0.25; y < h; y += 0.27) S.tube([[x, y, z], [x, y + 0.03, z]], 0.078, CREAM, {}, 8, 1); S.ball([0.2, 0.05, 0.08], LEAF, { p: [x + 0.16, h - 0.05, z] }, 8, 6); } },
  kites(S) { S.plate([[0, 0.48], [0.4, 0.05], [0, -0.55], [-0.4, 0.05]], 0.07, RED, { p: [0, 0.9, 0], r: [0, 0, -0.3], bevel: 0.02 }).plate([[0, 0.2], [0.17, 0.02], [0, -0.22], [-0.17, 0.02]], 0.09, CREAM, { p: [0, 0.9, 0], r: [0, 0, -0.3], bevel: 0.02 }); S.tube([[-0.16, 0.38, 0], [-0.3, 0.2, 0], [-0.1, 0.08, 0], [-0.32, -0.05, 0]], 0.025, BLACK, {}, 6, 20); },
  glass(S) { for (const [x, z, r, h, a] of [[0, 0, 0.22, 1.15, 0], [-0.3, 0.1, 0.16, 0.75, 0.4], [0.3, -0.05, 0.17, 0.82, -0.35], [0.08, 0.3, 0.12, 0.5, -0.15]]) S.lathe(outline([[0.001, -0.05], [r, 0], [r, h * 0.72], [0.001, h]], 0.02, 1, false), [FOAM, WHITE, (px, y) => y - h * 0.72], { p: [x, 0, z], r: [0, 0, a] }, 6); },
  monkey(S) { S.tube([[-0.45, 0.34, 0], [0.5, 0.78, 0]], (t) => 0.23 - t * 0.04, BLACK, {}, 16, 4); S.tube([[0.47, 0.765, 0], [0.55, 0.8, 0]], 0.25, GOLD, {}, 16, 1); for (const z of [-0.27, 0.27]) S.tube([[-0.2, 0.25, z - 0.04], [-0.2, 0.25, z + 0.04]], 0.25, WOOD, {}, 18, 1).ball(0.07, GOLD, { p: [-0.2, 0.25, z * 1.3] }, 8, 6); S.ball(0.14, BLACK, { p: [0.72, 1.0, 0] }, 12, 8); },
  maple(S) { tree(S, RED); },
  petals(S) { tree(S, SAKU); for (const [x, y, z] of [[0.55, 0.45, 0.2], [-0.55, 0.3, 0.1], [0.4, 0.15, -0.3]]) S.ball([0.08, 0.03, 0.06], SAKU, { p: [x, y, z] }, 8, 6); },
  teahouse(S) { S.ball([0.46, 0.36, 0.46], LEAF, { p: [0, 0.36, 0] }, 24, 16).ball([0.2, 0.07, 0.2], CREAM, { p: [0, 0.72, 0] }, 14, 8).ball(0.08, GOLD, { p: [0, 0.82, 0] }, 10, 8); S.tube([[0.38, 0.32, 0], [0.62, 0.44, 0], [0.74, 0.7, 0]], (t) => 0.1 - t * 0.05, LEAF, {}, 10, 8); S.tube([[-0.4, 0.56, 0], [-0.7, 0.52, 0], [-0.66, 0.24, 0], [-0.4, 0.2, 0]], 0.055, LEAF, {}, 10, 12); },
  whale(S) { S.ball([0.62, 0.36, 0.38], BLUE, { p: [0.08, 0.34, 0] }, 28, 18).ball([0.5, 0.2, 0.34], CREAM, { p: [0.16, 0.22, 0] }, 20, 12); S.tube([[-0.4, 0.36, 0], [-0.68, 0.5, 0], [-0.78, 0.72, 0]], (t) => 0.16 - t * 0.1, BLUE, {}, 10, 8); S.plate([[0, 0], [-0.3, 0.14], [-0.2, 0.26], [0, 0.14], [0.2, 0.26], [0.3, 0.14]], 0.07, BLUE, { p: [-0.78, 0.68, 0], bevel: 0.02 }); for (const x of [-0.14, 0, 0.14]) S.tube([[0.2, 0.66, 0], [0.2 + x, 0.98, 0], [0.2 + x * 2, 0.86, 0]], 0.035, FOAM, {}, 6, 8); for (const z of [-0.33, 0.33]) S.ball(0.05, BLACK, { p: [0.45, 0.42, z] }, 8, 6); },
  drums(S) { S.lathe(outline([[0.001, -0.36], [0.4, -0.36], [0.5, 0, 0.3], [0.4, 0.36], [0.001, 0.36]], 0.03, 3, false), [CREAM, RED, (x, y) => 0.33 - abs(y)], { p: [0, 0.6, 0], r: [PI / 2, 0, 0] }, 32); for (const x of [-0.42, 0.42]) S.tube([[x, -0.02, 0], [x * 0.6, 0.45, 0]], 0.07, BLACK, {}, 8, 2); },
  greatwave(S) { S.tube([[-0.7, 0.05, 0], [-0.35, 0.25, 0], [-0.1, 0.75, 0], [0.25, 0.95, 0], [0.55, 0.78, 0], [0.5, 0.5, 0], [0.3, 0.52, 0]], (t) => 0.3 * (1 - t * 0.8), BLUE, { flat: 1.4 }, 14, 40); for (const [x, y, r] of [[0.1, 1.08, 0.11], [0.36, 1.04, 0.13], [0.62, 0.9, 0.12], [0.68, 0.68, 0.09], [0.56, 0.45, 0.07], [0.85, 0.55, 0.05]]) S.ball(r, WHITE, { p: [x, y, 0.05] }, 10, 8); },
  lanterns(S) { S.lathe(outline([[0.001, 0.2], [0.24, 0.2], [0.44, 0.55, 0.3], [0.24, 0.92], [0.001, 0.92]], 0.03, 4, false), [RED, YELLOW, (x, y) => 0.08 - abs(y - 0.55)], {}, 24); for (const y of [0.16, 0.95]) S.tube([[0, y - 0.05, 0], [0, y + 0.05, 0]], 0.25, BLACK, {}, 18, 1); S.ball([0.6, 0.05, 0.45], FOAM, { p: [0, 0.02, 0] }, 24, 8); },
  foxwed(S) { for (const x of [-0.42, 0.42]) S.tube([[x * 1.08, -0.02, 0], [x, 0.92, 0]], 0.08, RED, {}, 10, 2); S.tube([[-0.66, 0.96, 0], [0, 0.9, 0], [0.66, 0.96, 0]], 0.09, BLACK, {}, 10, 8).tube([[-0.52, 0.7, 0], [0.52, 0.7, 0]], 0.055, RED, {}, 8, 2); for (const x of [-0.17, 0.17]) { boxAt(S, x, 0.32, 0, 0.3, 0.6, 0.05, CREAM); boxAt(S, x, 0.32, 0.03, 0.03, 0.6, 0.03, WOOD); boxAt(S, x, 0.32, 0.03, 0.3, 0.03, 0.03, WOOD); } },
  castle(S) { keep(S, WHITE, INDIGO); },
  fireworks(S) { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, m = [GOLD, RED, FOAM][i % 3]; S.tube([[cos(a) * 0.14, 0.92 + sin(a) * 0.14, 0], [cos(a) * 0.5, 0.92 + sin(a) * 0.5, 0]], (t) => 0.02 + t * 0.03, m, {}, 6, 2).ball(0.06, m, { p: [cos(a) * 0.62, 0.92 + sin(a) * 0.62, 0] }, 8, 6); } S.ball(0.1, WHITE, { p: [0, 0.92, 0] }, 10, 8); S.tube([[-0.2, 0, 0], [-0.04, 0.45, 0], [0, 0.7, 0]], 0.02, GOLD, {}, 6, 6); },
  volcano(S) { S.lathe(outline([[0.001, -0.05], [0.8, 0], [0.45, 0.35, 0.3], [0.24, 0.66], [0.001, 0.58]], 0.03, 4, false), [RED, BLACK, (x, y, z) => y - 0.5 - 0.09 * sin(Math.atan2(x, z) * 5)], {}, 36); S.ball(0.14, ORANGE, { p: [0, 0.68, 0] }, 12, 8); for (const [x, y, r] of [[0.08, 0.92, 0.14], [-0.08, 1.12, 0.17], [0.1, 1.3, 0.13]]) S.ball(r, INDIGO, { p: [x, y, 0] }, 12, 8); },
  moon(S) { S.ball(0.52, CREAM, { p: [0, 0.75, 0] }, 32, 22); for (const [x, y, r] of [[-0.18, 0.95, 0.13], [0.22, 0.72, 0.09], [-0.1, 0.55, 0.07]]) S.ball([r, r, 0.04], PALE, { p: [x, y, 0.49] }, 14, 8); S.tube(Array.from({ length: 25 }, (_, i) => [cos((i / 24) * TAU) * 0.76, 0.75 + sin((i / 24) * TAU) * 0.2, sin((i / 24) * TAU) * 0.76]), 0.025, GOLD, { ends: false }, 6, 40); },
  ghost(S) { S.tube([[-0.15, 0.42, 0], [0.5, 0.42, 0]], 0.24, BLACK, {}, 16, 2); S.tube([[0.5, 0.42, 0], [0.56, 0.42, 0]], 0.26, GOLD, {}, 16, 1); boxAt(S, -0.4, 0.52, 0, 0.46, 0.6, 0.48, RED); boxAt(S, -0.4, 0.85, 0, 0.58, 0.08, 0.58, BLACK); for (const x of [-0.46, -0.1, 0.28]) for (const z of [-0.26, 0.26]) S.tube([[x, 0.15, z - 0.03], [x, 0.15, z + 0.03]], 0.14, GOLD, {}, 14, 1); S.tube([[0.34, 0.6, 0], [0.34, 0.86, 0]], (t) => 0.07 + t * 0.04, BLACK, {}, 10, 2); for (const [x, y, r] of [[0.26, 1.04, 0.11], [0.04, 1.15, 0.14]]) S.ball(r, WHITE, { p: [x, y, 0] }, 12, 8); },
  palace(S) { keep(S, CREAM, GOLD); for (const x of [-0.56, 0.56]) { boxAt(S, x, 0.24, 0, 0.22, 0.5, 0.22, RED); roof(S, 0.48, 0.24, 0.22, GOLD); } },
};
const unknown = (S) => what(S, [0, 0.55, 0], 0.55, GOLD);
MAKE.road = (G, id) => {
  const D = LAYOUTS[id], T = new Track(id), f = T.f, N = T.N, made = !PLACE[id], o = PLACE[id] || placeOf(T), { V, R } = o, big = max(...f.px) - min(...f.px), W = made ? clamp(max(big, max(...f.pz) - min(...f.pz)) / 26, 24, 34) : 24, lo = min(...f.py), Y = (y) => (y - lo) * V + 16, st = 4, n = Math.round(N / st), P = [];
  // the road in metres, heights stretched; the loops keep their round shape and grow
  const loop = (i) => T.loops.find((l) => mod(i - l.s0, N) <= l.s1 - l.s0);
  for (let j = 0; j < n; j++) { const i = (j * st) % N, l = loop(i); let x = f.px[i], y = Y(f.py[i]), z = f.pz[i]; if (l) { const a = l.s0 % N, b = l.s1 % N, t = mod(i - l.s0, N) / (l.s1 - l.s0), q = (k) => lerp(f[k][a], f[k][b], t), g = 2; x = q('px') + (x - q('px')) * g; z = q('pz') + (z - q('pz')) * g; y = Y(q('py')) + (f.py[i] - q('py')) * g; } P.push({ x, y, z, i, l: !!l, r: [f.rx[i], f.ry[i], f.rz[i]], u: [f.ux[i], f.uy[i], f.uz[i]] }); }
  const xs = P.map((p) => p.x), zs = P.map((p) => p.z), cx = (min(...xs) + max(...xs)) / 2, cz = (min(...zs) + max(...zs)) / 2, hx = (max(...xs) - min(...xs)) / 2 + R + 52, hz = (max(...zs) - min(...zs)) / 2 + R + 52, k = 0.01, C = P.filter((p, j) => (j % 3 === 0 && !p.l) || (p.l && p.u[1] > 0.93)), X = new Float32Array(C.length), Z = new Float32Array(C.length), H = new Float32Array(C.length); C.forEach((p, j) => { p.x -= cx; p.z -= cz; X[j] = p.x; Z[j] = p.z; H[j] = p.y; }); for (const p of P) if (!C.includes(p)) { p.x -= cx; p.z -= cz; }
  // ground: near the road at its height, never above any road, a hill between; out[0] height, out[1] metres to the shore
  const out = [0, 0, 0], ground = (x, z) => { let d = 1e9, w = 0, h = 0, cap = 1e9; for (let j = 0; j < X.length; j++) { const a = X[j] - x, b = Z[j] - z, e = a * a + b * b; if (e < d) d = e; if (e < 26000) { const q = 1 / (e * e + 9e4); w += q; h += H[j] * q; } if (e < 6400) { const c = H[j] - 7 + max(0, Math.sqrt(e) - W - 6) * 0.8; if (c < cap) cap = c; } } d = Math.sqrt(d);
    const wob = sin(x * 0.045 + 1) * cos(z * 0.038) * 9 + sin(x * 0.11 + z * 0.09) * 4, e = R + wob - d, top = w ? min(h / w - 7 + max(0, min(1, (d - 30) / 40)) * (6 + wob * 0.5), cap) : 0, t = clamp((e + 5) / 15, 0, 1); out[0] = lerp(-14, max(5, top), 1 - (1 - t) ** 2.6); out[1] = e; out[2] = d; return out; };
  const K = { s: k }, put = (g, x, y, z, s, ry = 0, m = island(), own = true) => G.mesh(g, m, { p: [x * k, y * k, z * k], r: [0, ry, 0], s: s * k }, own), lay = (fn) => { G.lac(fn, K).material = island(); };
  lay((S) => {
    const c = made ? max(7.5, max(hx, hz) / 68) : 7.5, na = Math.round((hx * 2) / c), nb = Math.round((hz * 2) / c), Q = new Float32Array((na + 1) * (nb + 1) * 2); for (let b = 0; b <= nb; b++) for (let a = 0; a <= na; a++) { const q = ground(a * c - hx, b * c - hz), i = (b * (na + 1) + a) * 2; Q[i] = q[0]; Q[i + 1] = q[1]; }
    const at = (a, b) => Q[(clamp(b, 0, nb) * (na + 1) + clamp(a, 0, na)) * 2]; S.grid(na, nb, (a, b) => { const i = (b * (na + 1) + a) * 2; const x = a * c - hx, z = b * c - hz, e = (abs(x / hx) ** 3.2 + abs(z / hz) ** 3.2) ** (1 / 3.2), g = e > 1 ? 1 / e : 1; return [x * g, Q[i], z * g, at(a - 1, b) - at(a + 1, b), 2 * c, at(a, b - 1) - at(a, b + 1), 0, 0, (Q[i + 1] - 5) * 0.02]; }, made ? landOf(id, D, T) : [ROCK, GRASS]);
  });
  // tray: a rounded square of lacquer with a gold lip, the sea in it
  const ring = (a, g) => { const c = cos(a), s = sin(a), e = 0.62; return [Math.sign(c) * abs(c) ** e * (hx + g), Math.sign(s) * abs(s) ** e * (hz + g)]; };
  lay((S) => {
    const n = 120, prof = outline([[2, -34], [26, -34, 8], [30, 16, 5], [22, 22, 4], [4, 22, 4], [0, -4]], 4, 3, false); S.grid(prof.length - 1, n, (i, j) => { const a = (j / n) * TAU, q = prof[i], p = ring(a, q[0]), b = ring(a + 0.01, q[0]), d = ring(a - 0.01, q[0]), l = hypot(b[0] - d[0], b[1] - d[1]) || 1, X = (b[1] - d[1]) / l, Z = -(b[0] - d[0]) / l; return [p[0], q[1], p[1], X * q[2], q[3], Z * q[2], 0, 0, q[1] > 12 ? 0.2 : -0.2]; }, [BLACK, GOLD]);
    S.grid(20, 110, (i, j) => { const v = (i / 20) ** 0.7, p = ring((j / 110) * TAU, 2), x = p[0] * v, z = p[1] * v, q = ground(x, z), w = 0.018 * sin(x * 0.05 + z * 0.02) + 0.012 * sin(z * 0.06 - x * 0.03); return [x, 0, z, w, 1, -w * 0.7, 0, 0, clamp(0.14 + q[1] * 0.014, -0.24, 0.24)]; }, [BLUE, SEA2]);
  });
  // the road
  const zone = (t) => T.zones.filter((z) => z.type === t), hole = (p) => !f.floor[p.i], from = max(0, P.findIndex(hole)), runs = [[]]; for (let j = 0; j < n; j++) { const p = P[(from + j) % n]; if (hole(p)) { if (runs.at(-1).length) runs.push([]); } else runs.at(-1).push(p); }
  if (!P.some(hole)) runs[0].push(P[0]); const L = runs.filter((r) => r.length > 1).flat(), len = L.length, at = (p, a, h) => { const q = h + f.ramp[p.i] * 2; return [p.x + p.r[0] * a + p.u[0] * q, p.y + p.r[1] * a + p.u[1] * q, p.z + p.r[2] * a + p.u[2] * q]; };
  const strip = (S, a0, h0, a1, h1, nr, m, line) => runs.forEach((pts) => pts.length > 1 && S.grid(1, pts.length - 1, (a, j) => { const p = pts[j], v = at(p, a ? a1 : a0, a ? h1 : h0), d = nr[0], e = nr[1]; return [...v, p.r[0] * d + p.u[0] * e, p.r[1] * d + p.u[1] * e, p.r[2] * d + p.u[2] * e, 0, 0, line ? line(p, j) : -1]; }, m));
  lay((S) => {
    strip(S, -W, 0, W, 0, [0, 1], [ASPH, SEA2], (p) => (f.flood[p.i] - 0.5) * 0.4); strip(S, -W - 8, -8, W + 8, -8, [0, -1], [CREAM, RED], (p) => (p.l ? 1 : -1)); const red = (p) => (abs(f.curl[p.i]) > 0.006 && Math.floor(p.i / 20) % 2 ? -0.2 : 0.2);
    for (const s of BOTH) { strip(S, s * W, 3, s * (W + 8), 3, [0, 1], [RED, CREAM], red); strip(S, s * W, 0, s * W, 3, [-s, 0], [RED, CREAM], red); strip(S, s * (W + 8), 3, s * (W + 8), -8, [s, 0], [CREAM, CREAM]); }
    // stilts, gate, tunnel of red gates, rainbow
    for (let j = 0; j < len; j += 9) { const p = L[j]; if (p.l) continue; for (const s of BOTH) { const a = at(p, s * W * 0.7, -6), y = ground(a[0], a[2])[0]; if (a[1] - y > 9) S.tube([[a[0], a[1], a[2]], [a[0], y - 3, a[2]]], 2.1, RED, { ends: false }, 8, 1); } }
    const hoop = (p, r, m, t) => S.tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (PI + 0.3) - 0.15; return at(p, cos(a) * r, sin(a) * r * 1.05); }), t, m, { ends: false }, 8, 16); for (const z of zone('tunnel')) for (let s = z.s0; s <= z.s1; s += 30) hoop(P[Math.round(mod(s, N) / st) % n], W + 9, RED, 5);
    const o0 = P[0], G0 = (a, h, b = 0) => { const v = at(o0, a, h); return [v[0] + f.tx[0] * b, v[1], v[2] + f.tz[0] * b]; }, bow = (y, w, h, t, m) => S.tube([-1, -0.5, 0, 0.5, 1].map((q) => G0(q * w, y + q * q * h)), t, m, {}, 10, 10); for (const s of BOTH) S.tube([G0(s * (W + 13), -8), G0(s * (W + 10), 84)], 5.6, RED, { ends: false }, 12, 2); bow(62, W + 21, 0, 4.4, RED); bow(84, W + 32, 9, 6.4, RED); bow(95, W + 36, 11, 5.6, BLACK); S.ball(8, GOLD, { p: G0(0, 74) });
    for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) S.grid(1, 1, (i, j) => [...G0((a + i) * 8 - W, 0.6, (b + j) * 8 - 12), 0, 1, 0], (a + b) % 2 ? BLACK : WHITE);
    if (made) for (const b of T.branches) { const F = b.f, Q = [[]]; for (let s = b.s0; s <= b.s1; s += st) { const i = mod(s, N); if (!F.floor[i]) { if (Q.at(-1).length) Q.push([]); continue; } Q.at(-1).push({ v: [F.px[i] - cx, Y(F.py[i]) + 2, F.pz[i] - cz], r: [F.rx[i], F.ry[i], F.rz[i]], w: min(F.w[i], 9) * 1.7 }); }
      for (const q of Q) if (q.length > 1) S.grid(1, q.length - 1, (a, j) => { const p = q[j], e = a ? p.w : -p.w; return [p.v[0] + p.r[0] * e, p.v[1] + p.r[1] * e, p.v[2] + p.r[2] * e, 0, 1, 0, 0, 0, -1]; }, [CREAM, SAND]); }
    const rb = zone('rainbow')[0] && P[Math.round(zone('rainbow')[0].s / st) % n]; if (rb) [RED, ORANGE, YELLOW, LEAF, BLUE, SAKU].forEach((m, i) => S.tube(Array.from({ length: 13 }, (_, j) => { const a = (j / 12) * PI, r = 98 - i * 8; return [rb.x + rb.r[0] * cos(a) * r, rb.y - 6 + sin(a) * r, rb.z + rb.r[2] * cos(a) * r]; }), 4.4, m, { ends: false }, 8, 26));
  });
  // trees, the mountain and the landmark of the place
  const R1 = rng(9), geo = (fn) => { const S = new Shape(0.8); fn(S); return S.build(); }, pine = geo((S) => { S.tube([[0, -4, 0], [0, 10, 0]], 2, BARK, {}, 6, 2); for (const [y, r, h] of [[6, 11, 15], [15, 8.6, 13], [23, 6, 13]]) S.lathe(outline([[0.01, y], [r, y - 1.5, 2], [r * 0.45, y + h * 0.5, 2], [0.01, y + h]], 1, 2, false), MOSS, {}, 12); }), puff = (m) => geo((S) => { S.tube([[0, -4, 0], [1, 6, 0], [0, 14, 0]], 1.9, BARK, {}, 6, 3); for (const [x, y, z, r] of [[0, 21, 0, 9], [-7, 17, 2, 6.5], [7, 18, -1, 7], [1, 17, 7, 6.5], [-1, 26, -2, 6.5]]) S.ball(r, m, { p: [x, y, z] }, 12, 8); }), cane = () => geo((S) => { for (const [x, z, h] of [[-4, 1, 24], [1, -3, 31], [5, 3, 20]]) { S.tube([[x, -4, z], [x, h, z]], 1.3, LEAF, {}, 6, 1); S.ball([6, 2.2, 3], LEAF, { p: [x + 3, h, z] }, 8, 6); } }), LEAVES = { pine: () => pine, cedar: () => pine, maple: () => puff(RED), maple_orange: () => puff(ORANGE), cherry: () => puff(SAKU), bamboo: cane }, KIND = { eight: [puff(SAKU), puff(SAKU), pine], river: [puff(LEAF), pine, puff(SAKU)], spine: [pine, pine, puff(ORANGE)] }[id] || [0, 1, 2].map((i) => { const a = D.theme?.plants?.a || ['pine'], m = (LEAVES[a[i % a.length]] || (() => puff(LEAF)))(); return m; }), spots = [];
  // a clear round spot of radius r inside the tray that hides no road behind it; the furthest back wins
  const ry = o.az / 57.3, ba = -sin(ry), bc = -cos(ry), away = (x, z) => { let d = 1e9; for (let j = 0; j < X.length; j++) d = min(d, (X[j] - x) ** 2 + (Z[j] - z) ** 2); return Math.sqrt(d); };
  const free = (x, z, r, h) => { for (let t = 0; t <= 1; t += 0.25) if (away(x + ba * h * t, z + bc * h * t) < W + 9 + r * (1 - t * 0.75)) return false; return spots.every((q) => hypot(q[0] - x, q[1] - z) > q[2] + r); };
  const spot = (r, h, back) => { for (; r > 30; r -= 8, h *= 0.93) { let e = -1e9, b = 0; const a = hx - r - 4, c = hz - r - 4; for (let x = -a; x <= a; x += 18) for (let z = -c; z <= c; z += 18) { const q = (x * ba + z * bc) * back - hypot(x, z) * 0.1; if (q > e && (abs(x) / a) ** 3 + (abs(z) / c) ** 3 < 1 && free(x, z, r, h)) { e = q; b = [x, z, r]; } } if (b) { spots.push(b); return b; } } return spots[spots.push([0, 0, 30]) - 1]; };
  { const [x, z, r] = spot(150, 150, 1), S = new Shape(1); S.lathe(outline([[0.001, -0.1], [1.0, -0.1], [0.92, 0.03], [0.62, 0.34, 0.1], [0.36, 0.78, 0.1], [0.19, 1.14, 0.05], [0.13, 1.18, 0.03], [0.001, 1.12]], 0.05, 5, false), [INDIGO, WHITE, (x, y, z) => (y - 0.68 - 0.07 * sin(Math.atan2(x, z) * 7)) * 0.5], {}, 64); put(S.build(), x, 0, z, r); }
  if (made) { const [x, z, r] = spot(96, 130, 0.3), y = max(ground(x, z)[0], 0) - 2, S = new Shape(1); (SYMBOL[id] || unknown)(S); put(S.build(), x, y, z, r * 1.25, ry + 0.3); }
  else { const [x, z, r] = spot(id === 'spine' ? 64 : 74, 120, id === 'spine' ? -0.3 : 0.2), y = ground(x, z)[0], q = id === 'spine' ? models.pagoda({ q: 1 }).near : hero(id, { q: 1, sea: 0 }).near; q.computeBoundingBox(); const s = (r * 2.5) / q.boundingBox.max.y, t = ry + 0.35, up = max(y, 0) - 4; put(q, x, up, z, s, t, propMat.one); if (id === 'river') put(models.wheel(32, 16, { q: 1 }).near, x + 16 * s * sin(t), up + 34 * s, z + 16 * s * cos(t), s, t, propMat.one); }
  const trees = spots.length + 44; for (let i = 0; i < 1600 && spots.length < trees; i++) { const x = R1.range(-hx, hx), z = R1.range(-hz, hz), [y, e] = ground(x, z); if (e < 14 || !free(x, z, 9, 26)) continue; spots.push([x, z, 9]); put(KIND[Math.floor(R1() ** 1.3 * 3)], x, y - 1, z, R1.range(0.95, 1.2), R1() * 6); }
  return { az: o.az, el: 47, fov: 16, box: [-0.98, -0.97, 0.98, 0.97], size: 6, exposure: 1.25 };
};

/* ---------- skies: one little landscape in four kinds of weather ---------- */
const SKY = {
  sunset: { top: 0x3f63b4, mid: 0xff8f6e, low: 0xffdc8c, disc: 0xff5a35, at: [-2.2, 5.2], r: 3.9, glow: 0xffb060, sea: CLOTH, land: MOSS, key: [-0.4, 0.5, 0.75], sunC: 0xffc890, rimC: 0xff9a70, sun: 3.6, cloud: [0xffe3cf, 0xff9d8c] },
  night: { top: 0x070f30, mid: 0x1c2f78, low: 0x6a58b4, disc: 0xfff3cc, at: [-4.6, 8.2], r: 2.1, glow: 0x9db4ff, sea: BRONZE, land: MOSS, key: [-0.5, 0.7, 0.4], sunC: 0x9db8ff, rimC: 0x8fa8ff, sun: 1.9, amb: 0.5, cloud: [0x5a6cc0, 0x2c3a86], lit: 1 },
  winter: { top: 0x5f97dc, mid: 0xb4d4f4, low: 0xffe6d6, disc: 0xfff6e0, at: [-4.4, 7.4], r: 1.9, glow: 0xffffff, sea: SAND, land: WHITE, key: [-0.5, 0.6, 0.7], sunC: 0xffeedd, rimC: 0xa8ccff, sun: 2.5, cloud: [0xffffff, 0xc4d6ee], snow: 1 },
  storm: { top: 0x1c2740, mid: 0x46587c, low: 0xd89a6c, disc: 0, at: [0, 0], r: 0, glow: 0xffb27a, sea: CLOTH, land: MOSS, key: [-0.7, 0.5, 0.5], sunC: 0xffcfa4, rimC: 0x9db8ff, sun: 2.0, amb: 0.62, cloud: [0x76839e, 0x2b354c], rain: 1 },
  dawn: { top: 0x5a9cb8, mid: 0xbfe4d4, low: 0xf8c0c8, disc: 0xfff0e4, at: [-3, 4.4], r: 2.6, glow: 0xffb0b8, sea: CLOTH, land: MOSS, key: [-0.5, 0.45, 0.75], sunC: 0xffd0c4, rimC: 0xff9ab0, sun: 2.8, cloud: [0xfff0ec, 0xf2b8c4] },
  noon: { top: 0x1c62c4, mid: 0x56aaf0, low: 0xd4ecf8, disc: 0xffc63a, at: [-5, 8], r: 1.9, glow: 0xfff0c0, sea: CLOTH, land: MOSS, key: [-0.4, 0.8, 0.6], sunC: 0xfff0d8, rimC: 0xbcdcff, sun: 3.4, cloud: [0xffffff, 0xc4daf6] },
  ember: { top: 0x2a101e, mid: 0x8e2628, low: 0xff8a42, disc: 0xffd070, at: [-2.4, 5], r: 3.0, glow: 0xff7030, sea: BRONZE, land: 0x3a2630, key: [-0.4, 0.5, 0.7], sunC: 0xff9458, rimC: 0xff5a30, sun: 2.8, cloud: [0xd8785a, 0x5a2a30] },
  aurora: { top: 0x050c28, mid: 0x1e6a6a, low: 0x4a4c94, disc: 0xf0fff8, at: [-4.6, 8.2], r: 1.7, glow: 0x80ffd0, sea: BRONZE, land: WHITE, key: [-0.5, 0.7, 0.4], sunC: 0xa8e8e0, rimC: 0x80ffd0, sun: 2.0, amb: 0.55, cloud: [0x3a9a90, 0x4a3a86], lit: 1 },
};
const skyOf = (p) => { const [low, mid, , , top] = p.sky; return { ...SKY.sunset, low, mid, top, disc: p.sun, glow: p.haze, at: [-2.2, (p.sunEl ?? 0.3) * 18], r: (p.sunR ?? 0.15) * 18, cloud: [p.haze2, p.haze], ...(p.snow ? { snow: 1, land: WHITE } : {}), ...(p.rain ? { rain: 1 } : {}) }; };
MAKE.sky = (G, id) => {
  const o = SKY[id] || skyOf(PRINTS[id]), R = rng(12), c = new THREE.Color(), d = new THREE.Color(), m = island(), wind = o.rain ? 0.35 : 0;
  // flat colour that light does not touch: f(x, y) gives [colour, colour, mix, strength]
  const paint = (g, f, p) => { const P = g.attributes.position, C = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) { const [a, b = a, t = 0, k = 1] = f(P.getX(i), P.getY(i)); c.set(a).lerp(d.set(b), clamp(t, 0, 1)); C.set([c.r, c.g, c.b, k], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(C, 4)); const q = G.mesh(g, glowMat(), { p, still: 1 }, true); q.renderOrder = p[2]; return q; };
  paint(new THREE.PlaneGeometry(64, 44, 1, 44), (x, y) => (y < 5 ? [o.low, o.mid, y / 5] : [o.mid, o.top, (y - 5) / 8]), [0, 0, -40]);
  if (o.r) { G.halo(o.glow, o.r * 3.2, 0.75, [o.at[0], o.at[1], -39]).renderOrder = -39; paint(new THREE.CircleGeometry(o.r, 48), (x, y) => [o.disc, o.glow, 0.25 - y / o.r / 2], [o.at[0], o.at[1], -38]); }
  if (o.lit) for (let i = 0; i < 46; i++) paint(new THREE.CircleGeometry(R.range(0.05, 0.14), 6), () => [0xfff2d0], [R.range(-20, 20), R.range(5, 15), -39.5]);
  // clouds: rows of soft pills
  for (const [x, y, s] of o.rain ? [[-9, 11.2, 2.3], [1, 12, 2.6], [10, 11, 2.4], [-15, 9.6, 1.8], [16, 9.2, 1.7], [4.5, 10, 1.7]] : [[-11.5, 6.8, 1], [9.6, 10.4, 1.2], [3, 11.6, 0.8]]) for (const [a, b, r] of [[-2.2, 0, 0.75], [-0.9, 0.45, 1.1], [0.7, 0.3, 1], [2.1, 0, 0.7]]) paint(new THREE.CircleGeometry(r * s, 28), (u, v) => [o.cloud[1], o.cloud[0], 0.5 + v / r / s / 1.6], [x + a * s, y + b * s, -34 + a * 0.1]);
  G.lac((S) => {
    // sea, mountain, far hills
    const A = o.rain ? 0.34 : 0.05, wave = (x, z) => sin(x * 0.9 + z * 0.5) * A + sin(z * 1.1 - x * 0.35) * A * 0.7; S.grid(60, 50, (i, j) => { const x = (i / 60 - 0.5) * 60, z = 8 - (j / 50) ** 1.4 * 42, e = 0.1; return [x, wave(x, z) - 0.6, z, wave(x - e, z) - wave(x + e, z), 2 * e, wave(x, z - e) - wave(x, z + e), 0, 0, o.rain ? (wave(x, z) - A * 1.05) * 0.8 : -1]; }, [o.sea, o.rain ? FOAM : SAND]);
    S.lathe(outline([[0.001, -0.1], [1.25, -0.1], [1.02, 0.03], [0.62, 0.3, 0.1], [0.34, 0.62, 0.1], [0.17, 0.9, 0.05], [0.11, 0.94, 0.03], [0.001, 0.89]], 0.05, 5, false), [INDIGO, WHITE, (x, y, z) => (y - (o.snow ? 0.32 : 0.56) - 0.06 * sin(Math.atan2(x, z) * 7)) * 0.5], { p: [5, -0.8, -26], s: 9.6 }, 72);
    for (const [x, z, w, h] of [[-13, -20, 7, 2.4], [16, -22, 7, 2.2]]) S.ball(1, o.land, { p: [x, -0.8, z], s: [w, h, 3] }, 28, 14);
    // the near shore with its gate and pine
    S.ball(1, o.snow ? WHITE : GRASS, { p: [-4.6, -1.3, 2.4], s: [3.9, 1.9, 2.4] }, 40, 20).ball(1, o.snow ? WHITE : GRASS, { p: [4.6, -1.4, 3.4], s: [2.7, 1.55, 2] }, 40, 20);
    const pad = (x, y, z, w) => { S.ball(1, MOSS, { p: [x, y, z], s: [w, w * 0.42, w * 0.8] }, 20, 12); if (o.snow) S.ball(1, WHITE, { p: [x, y + w * 0.16, z], s: [w * 0.92, w * 0.36, w * 0.72] }, 20, 12); };
    S.tube([[-5.6, 0, 2.2], [-5.3, 1.5, 2.2], [-6, 2.8, 2.2], [-5.4 + wind, 4.3, 2.2]], (t) => 0.27 - t * 0.14, BARK, {}, 10, 14).tube([[-5.7, 2.2, 2.2], [-4.7, 2.7, 2.5], [-3.9 + wind, 2.9, 2.5]], 0.11, BARK, {}, 8, 8); pad(-5.2 + wind, 4.5, 2.2, 1.35); pad(-6.8, 3.4, 2, 1.1); pad(-3.8 + wind, 3.1, 2.5, 1.0); pad(-4.4 + wind, 5.1, 2, 0.8);
    for (const s of BOTH) S.tube([[-2.6 + s * 1.02, -0.8, 1], [-2.6 + s * 0.92, 2.5, 1]], 0.15, RED, { ends: false }, 12, 2); S.tube([[-3.75, 1.85, 1], [-1.45, 1.85, 1]], 0.11, RED, {}, 10, 2).tube([-1, -0.5, 0, 0.5, 1].map((t) => [-2.6 + t * 1.55, 2.55 + t * t * 0.2, 1]), 0.17, RED, {}, 10, 10).tube([-1, -0.5, 0, 0.5, 1].map((t) => [-2.6 + t * 1.68, 2.8 + t * t * 0.24, 1]), 0.14, o.snow ? WHITE : BLACK, {}, 10, 10);
  }).material = m;
  const L = models.lantern({ q: 1, print: id, snow: o.snow, lit: o.lit }).near; L.computeBoundingBox(); const s = 2.9 / (L.boundingBox.max.y - L.boundingBox.min.y); G.mesh(L, propMat.one, { p: [4.05, 0.05 - L.boundingBox.min.y * s, 3.4], r: [0, 0.4, 0], s }, true);
  if (o.lit || o.rain) G.halo(0xffa040, 1.9, 0.8, [3.72, 2.0, 4.6]);
  if (o.lit) for (const [x, y] of [[-0.3, 5.0], [-1.0, 3.3], [3.4, 5.3], [0.6, 3.9]]) { G.lac((S) => S.lathe(outline([[0.001, -0.42], [0.2, -0.42], [0.34, 0.1, 0.1], [0.26, 0.42, 0.08], [0.001, 0.46]], 0.05, 3, false), ORANGE, { p: [x, y, -2] }, 18)); G.halo(0xffb050, 1.1, 0.95, [x, y - 0.1, -1.5]); }
  if (o.snow) for (let i = 0; i < 60; i++) paint(new THREE.CircleGeometry(R.range(0.04, 0.12), 10), () => [0xffffff], [R.range(-7, 7), R.range(-1, 7), R.range(4, 6)]);
  if (o.rain) { for (let i = 0; i < 60; i++) { const q = paint(new THREE.PlaneGeometry(0.035, R.range(0.7, 1.5)), () => [0xcfe0ff, 0, 0, 0.6], [R.range(-8, 8), R.range(-1, 8), R.range(4, 6)]); q.rotation.z = -0.3; q.updateMatrix(); }
    const bolt = [[0.5, 5.2], [-0.9, 2.2], [0, 2.4], [-0.7, 0], [1.3, 3.1], [0.4, 2.9], [1.5, 5.2]]; G.lac((S) => S.plate(bolt, 0.3, YELLOW, { p: [-6.6, 3.4, -20], s: 1.35, bevel: 0.05, smooth: 0 })); G.halo(0xffe9a0, 7, 0.55, [-6, 7, -21]); }
  const k = o.amb || 1; return { pos: [0, 2.5, 15], at: [0, 2.75, 0], fov: 27, size: 9, key: o.key, sun: o.sun, sunC: o.sunC, rimC: o.rimC, rim: 1.6, glow: id, exposure: 1.2, amb: { uAmb0: AMB.uAmb0.clone().multiplyScalar(k), uAmb1: AMB.uAmb1, uAmb2: AMB.uAmb2.clone().multiplyScalar(k), uAmb3: AMB.uAmb3 } };
};

/* ---------- the gallery ---------- */
const E = new V3(), CAM = new THREE.PerspectiveCamera();
// Puts the eye so that the set just fills the box of the frame.
function frame(G, o, w, h) {
  const a = (o.az || 0) * (PI / 180), e = (o.el || 0) * (PI / 180), d = new V3(sin(a) * cos(e), sin(e), cos(a) * cos(e)), P = [], B = o.box, m = new THREE.Matrix4(); G.updateMatrixWorld(true);
  for (const r of o.fit || [G]) r.traverse((q) => { if (!q.isMesh || !q.visible || q.userData.free) return; const p = q.geometry.attributes.position, L = q.isSkinnedMesh ? o.only || q.userData.part : null, n = L ? L.length : p.count, s = max(1, Math.floor(n / 700)); for (let i = 0; i < n; i += s) P.push((q.isSkinnedMesh ? q.getVertexPosition(L ? L[i] : i, E) : E.fromBufferAttribute(p, i)).applyMatrix4(q.matrixWorld).clone()); });
  const at = new THREE.Box3().setFromPoints(P).getCenter(new V3()), rad = P.reduce((r, p) => max(r, p.distanceTo(at)), 0); let D = rad * 5; const c = CAM; c.fov = o.fov; c.aspect = w / h; c.near = 0.01; c.far = 1e4; c.updateProjectionMatrix(); const t = Math.tan((o.fov * PI) / 360);
  for (let i = 0; i < 7; i++) { c.position.copy(at).addScaledVector(d, D); c.lookAt(at); if (o.roll) c.rotateZ(o.roll); c.updateMatrixWorld(); m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { E.copy(p).applyMatrix4(m); x0 = min(x0, E.x); x1 = max(x1, E.x); y0 = min(y0, E.y); y1 = max(y1, E.y); }
    const k = max((x1 - x0) / (B[2] - B[0]), (y1 - y0) / (B[3] - B[1])); E.setFromMatrixColumn(c.matrixWorld, 0); at.addScaledVector(E, ((x0 + x1) / 2 - ((B[0] + B[2]) / 2) * k) * D * t * c.aspect); E.setFromMatrixColumn(c.matrixWorld, 1); at.addScaledVector(E, ((y0 + y1) / 2 - ((B[1] + B[3]) / 2) * k) * D * t); D *= k; }
  E.setFromMatrixColumn(c.matrixWorld, 1); return { up: E.toArray(), at: at.toArray(), pos: at.clone().addScaledVector(d, D).toArray(), size: o.size || rad * 1.15 };
}
const AMB = { uAmb0: new V3(1.02, 0.93, 1.0), uAmb1: new V3(-0.14, 0, 0.16), uAmb2: new V3(0.18, 0.2, 0.42), uAmb3: new V3(0.14, 0.08, 0.02) }; // soft warm room, cool from the right
function picture(st, name) {
  const [k, id] = name.split(':'), [w, h] = SIZE[k], G = new Set3(), o = { amb: AMB, sunC: 0xffecd2, exposure: 1.22, fov: 26, box: [-0.94, -0.94, 0.94, 0.94], ...MAKE[k](G, id) };
  try { return st.shoot(G, { w, h, ...(o.pos ? {} : frame(G, o, w, h)), ...o }); } finally { G.drop(); for (const m of G.extra || []) m.dispose(); if (G.model) for (const k in FUR) { G.model[k].depth?.dispose(); G.model[k].dispose(); } }
}
const ids = ROSTER.map((r) => r.id), of = (k, l) => l.map((i) => `${k}:${i}`);
export const ORDER = ['wheel', ...of('face', ids), ...of('menu', Object.keys(MENU)), ...of('gift', Object.keys(GIFT)), ...of('skill', ids), ...of('mode', Object.keys(MODE)), ...of('bump', BUMPER_IDS), ...of('road', ['eight', 'river', 'spine']), ...of('sky', Object.keys(PRINTS)), 'star:on', 'star:off', 'coin', ...of('cart', ids), ...of('cup', [1, 2, 3])];

// A won bumper or paint, on a cart that turns on a lacquer dish. Fixed eye, so it does not breathe as it turns.
function showpiece(char, kit) {
  const G = new Set3(), turn = new THREE.Group(); G.lac((S) => { S.lathe(outline([[0.001, -0.45], [4.6, -0.45, 0.1], [4.8, -0.2, 0.1], [4.6, 0, 0.08], [0.001, 0]], 0.08, 3, false), [BLACK, GOLD, (x, y, z) => hypot(x, z) - 4.45], {}, 56); });
  const m = racer(G, char, { v: 20, kit }); m.root.rotation.y = 0; turn.add(m.root); G.add(turn);
  return { G, turn, free() { G.drop(); for (const q of m.mats || []) q.dispose(); for (const k in FUR) { m[k].depth?.dispose(); m[k].dispose(); } m.own?.rigid.dispose(); m.own?.swim.dispose(); } };
}
export class Gallery {
  constructor(renderer, q = 1) { this.r = renderer; this.q = q; this.urls = new Map(); this.busy = new Map(); this.onpic = null; }
  get(name) { return this.urls.get(name) || ''; }
  // Makes one picture right now and resolves with its address.
  want(name) {
    if (this.urls.has(name)) return Promise.resolve(this.get(name)); let p = this.busy.get(name);
    if (!p) { this.st ||= new Studio(this.r, { front: 2.2 }); const st = this.st; p = st.url(picture(st, name)).then((u) => { this.urls.set(name, u); this.busy.delete(name); this.onpic?.(name, u); return u; }); this.busy.set(name, p); } return p;
  }
  /** Turns the cart wearing `kit` into the canvas until the canvas leaves the page. */
  turn(canvas, char, kit) {
    this.st ||= new Studio(this.r, { front: 2.2 }); const st = this.st, w = canvas.width, h = canvas.height, c = canvas.getContext('2d'), P = showpiece(char, kit), t0 = performance.now(); let seen = false;
    const frame = () => {
      const t = (performance.now() - t0) / 1000; if (canvas.isConnected) seen = true; else if (seen || t > 2) return P.free();
      P.turn.rotation.y = 2.4 + t * 1.5; try { const pic = st.shoot(P.G, { w, h, pos: [0, 7.6, 18], at: [0, 0.85, 0], fov: 23, size: 6, ss: 1.5, amb: AMB, sunC: 0xffecd2, exposure: 1.22, rim: 2.2 }); c.clearRect(0, 0, w, h); c.drawImage(pic.canvas, 0, 0); } catch (e) { console.warn('turntable', e); return P.free(); }
      setTimeout(() => requestAnimationFrame(frame), 40);
    }; frame();
  }
  *work() { for (const n of ORDER) if (!this.urls.has(n) && !this.busy.has(n)) { this.want(n); yield n; } }
}
// for test/stills.mjs
export async function pictures(old) { const st = new Studio(old.r, { front: 2.2 }),  L = [], T = [], only = globalThis.ONLY || ''; for (const name of [...ORDER, ...of('bust', [...ids, ...PORTRAITS])]) { if (!name.includes(only)) continue; const t = performance.now(); L.push({ name, pic: picture(st, name) }); T.push(name + ' ' + Math.round(performance.now() - t)); } console.error(T.join(', ')); return L; }
