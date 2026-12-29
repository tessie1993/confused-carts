// What sits round a cart: one simple ring per bumper, below the seat and outside the wheels, so the camera behind reads it.
import * as THREE from 'three';
import { Shape, coat, outline, palette } from './shape.js';

const PI = Math.PI, TAU = PI * 2, { sin, cos, abs, sign, hypot } = Math;
const [MAIN, BAND, GOLD, DARK, PALE, ALT] = [0, 1, 2, 3, 4, 5];
const lac = (c, o) => ({ c, r: 0.34, k: 1, ...o }), metal = (c, o) => ({ c, r: 0.3, m: 1, k: 0.4, ...o });
// body, band, gold, shade, pale, second colour
const LOOKS = {
  rubber: [{ c: 0x24242e, r: 0.7 }, lac(0xffc629), metal(0xffb52e), { c: 0x121218, r: 0.8 }, lac(0xfff0d2), lac(0xdf2a1c)],
  spring: [metal(0xdfe6f2, { r: 0.22 }), lac(0xdf2a1c), metal(0xffb52e), lac(0x2b2b40), lac(0xfff0d2), metal(0xaab4c8)],
  iron: [metal(0x4a4c5c, { r: 0.46 }), metal(0x2a2b36, { r: 0.5 }), metal(0xc58a3a), { c: 0x17181f, r: 0.6 }, metal(0x8a8c9c), lac(0x6a2a22)],
  mochi: [{ c: 0xfffaf0, r: 0.62, sheen: 0.5 }, { c: 0xff9fbc, r: 0.62, sheen: 0.5 }, metal(0xffb52e), { c: 0xe8dcc8, r: 0.7 }, lac(0xffffff), { c: 0x8fca6a, r: 0.62, sheen: 0.5 }],
  drum: [lac(0xd32a1e), { c: 0xf6e3b8, r: 0.6 }, metal(0xffb52e), lac(0x1d1b2e), { c: 0xfff6dc, r: 0.55 }, lac(0x2b3a86)],
  cat: [{ c: 0xfff6ec, r: 0.8, sheen: 0.7 }, { c: 0xff8fab, r: 0.6, sheen: 0.4 }, metal(0xffb52e), lac(0xdf2a1c), lac(0xfff0d2), { c: 0xf08a24, r: 0.8, sheen: 0.7 }],
  cracker: [lac(0xe0261a), metal(0xffb52e), metal(0xffd878), { c: 0x3a2a20, r: 0.8 }, lac(0xfff0d2), lac(0x2f8f4a)],
};
// The line round the cart: a rounded box, wheels inside. t runs 0..1 from the nose.
let A = 1.95, B = 3.25, Z = -0.3; const Y = 0.62;
const sq = (v) => sign(v) * abs(v) ** 0.55;
export const ringAt = (t, grow = 0) => { const a = t * TAU; return [sq(sin(a)) * (A + grow), Y, Z - sq(cos(a)) * (B + grow)]; };
const out = (t) => { const p = ringAt(t), q = ringAt(t + 0.004), r = ringAt(t - 0.004), x = q[2] - r[2], z = -(q[0] - r[0]), l = hypot(x, z) || 1; return [x / l, z / l, p]; };
// a closed band: rad across, `up` squeezes its height, mat(i) paints a stretch
function loop(S, rad, sides, n, mat, { up = 1, y = 0, wob } = {}) {
  S.grid(sides, n, (i, j) => { const t = (j % n) / n, a = (i / sides) * TAU, [ox, oz, p] = out(t), r = rad * (wob ? wob(t) : 1), c = cos(a), s = sin(a); return [p[0] + ox * c * r, p[1] + y + s * r * up, p[2] + oz * c * r, ox * c, s / up, oz * c, t * 14, i / sides]; }, mat);
}
// frame at a spot of the loop: local +z looks out of the ring
const spot = (t, y = 0, push = 0) => { const [ox, oz, p] = out(t); return new THREE.Matrix4().makeRotationY(Math.atan2(ox, oz)).setPosition(p[0] + ox * push, p[1] + y, p[2] + oz * push); };

const MAKE = {
  rubber(S) { loop(S, 0.27, 7, 44, [MAIN, BAND, (x, y, z) => (sin((x * 2.2 + z * 2.2) * 1.7) > 0.86 ? 0.02 : -0.05)], { up: 0.9 }); },
  spring(S) {
    loop(S, 0.1, 3, 24, ALT);
    for (const t of [0.15, 0.33, 0.5, 0.67, 0.85]) { const M = spot(t), P = []; for (let i = 0; i <= 14; i++) { const u = i / 14, a = u * TAU * 2.5; P.push([cos(a) * 0.23, sin(a) * 0.23, u * 0.44]); } S.grid(3, 14, (i, j) => { const q = P[j], a = (i / 3) * TAU, nx = q[0] / 0.23, ny = q[1] / 0.23, r = 0.07; return [q[0] + nx * cos(a) * r, q[1] + ny * cos(a) * r, q[2] + sin(a) * r, nx * cos(a), ny * cos(a), sin(a), 0, 0]; }, MAIN, { M }); S.lathe([[0.3, 0.44, 0, 1], [0.001, 0.58, 0, 1]], BAND, { M: M.clone().multiply(new THREE.Matrix4().makeRotationX(PI / 2)) }, 9); }
  },
  iron(S) {
    loop(S, 0.21, 5, 30, MAIN, { up: 1.7 }); loop(S, 0.08, 3, 24, GOLD, { y: 0.38 });
    const g = new THREE.OctahedronGeometry(0.14); for (let i = 0; i < 16; i++) S.add(g, GOLD, spot((i + 0.5) / 16, 0, 0.21));
  },
  mochi(S) {
    loop(S, 0.31, 6, 32, MAIN, { wob: (t) => 1 + 0.28 * abs(sin(t * TAU * 6)) });
    for (let i = 0; i < 6; i++) S.ball([0.35, 0.31, 0.35], i % 2 ? BAND : ALT, { M: spot((i + 0.5) / 6, 0.06, 0.08) }, 6, 4);
  },
  drum(S) {
    loop(S, 0.1, 3, 24, DARK);
    for (const t of [0, 0.19, 0.36, 0.5, 0.64, 0.81]) { const M = spot(t, 0.04, 0.06).multiply(new THREE.Matrix4().makeRotationX(PI / 2)); S.lathe([[0.3, -0.2, 1, 0], [0.39, 0, 1, 0], [0.3, 0.2, 1, 0]], MAIN, { M }, 10).lathe([[0.3, 0.2, 0.7, 0.7], [0.33, 0.24, 0, 1], [0.001, 0.25, 0, 1]], [BAND, GOLD, (x, y, z) => hypot(x, z) - 0.27], { M }, 10); }
  },
  cat(S) {
    loop(S, 0.09, 3, 16, DARK);
    const big = new THREE.SphereGeometry(1, 8, 5), bean = new THREE.IcosahedronGeometry(1, 0), N = bean.attributes.normal, P = bean.attributes.position, T = (x, y, z, a, b, c) => new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(a, b, c)); for (let i = 0; i < P.count; i++) { const l = hypot(P.getX(i), P.getY(i), P.getZ(i)); N.setXYZ(i, P.getX(i) / l, P.getY(i) / l, P.getZ(i) / l); }
    [0.22, 0.4, 0.6, 0.78].forEach((t, k) => { const M = spot(t, 0.02, 0.1); S.add(big, k % 2 ? ALT : MAIN, M.clone().multiply(T(0, 0, 0, 0.46, 0.43, 0.26))); S.add(bean, BAND, M.clone().multiply(T(0, -0.09, 0.24, 0.22, 0.17, 0.09))); for (const x of [-0.25, 0, 0.25]) S.add(bean, BAND, M.clone().multiply(T(x, 0.2 - abs(x) * 0.3, 0.22, 0.11, 0.11, 0.08))); });
  },
  cracker(S) {
    loop(S, 0.06, 3, 30, GOLD, { y: 0.02 });
    const g = new THREE.CylinderGeometry(0.15, 0.15, 0.66, 5); for (let i = 0; i < 24; i++) S.add(g, [i % 4 === 2 ? ALT : MAIN, BAND, (x, y) => abs(y) - 0.22], spot(i / 24, 0.02, 0.12).multiply(new THREE.Matrix4().makeRotationZ(i % 2 ? 0.17 : -0.17)));
  },
};
const CACHE = new Map();
/** The baked ring of one type. Shared by every cart that wears it. */
export function bumperGeo(id, k = 1) {
  const key = id + k; let g = CACHE.get(key); if (!g) { const S = new Shape(1); (MAKE[id] || MAKE.rubber)(S); g = S.build(); CACHE.set(key, g); } return g;
}
/** The same ring drawn small and round, with its parts at full size: the whole of it reads in a small picture. */
export function bumperToken(id) {
  const was = [A, B, Z]; [A, B, Z] = [1.25, 1.45, 0]; const S = new Shape(1); (MAKE[id] || MAKE.rubber)(S); const g = S.build(); [A, B, Z] = was; return g;
}
/** A ring for one cart. u: the cart's own shared uniforms (tint, fade, rim), so the ring fades with it. */
export function makeBumper(id, u = {}, q = 2) {
  const m = new THREE.Mesh(bumperGeo(id), coat({ ...u, ...palette(LOOKS[id] || LOOKS.rubber) }, { q })); m.name = 'bumper'; m.castShadow = m.receiveShadow = true; return m;
}
export const BUMPER_IDS = Object.keys(MAKE);
