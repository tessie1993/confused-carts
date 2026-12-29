// Six samurai animals and their carts. Forward is -z, ground is y = 0, units are metres.
// Every cart is baked once per detail level into a few smooth meshes (look/shape.js) and shared by all races.
import * as THREE from 'three';
import { DETAIL } from './geo.js';
import { U } from './print.js';
import { TAU, damp, clamp } from './core.js';
import { DriverRig, WHEEL, wheelShape } from './look/driver.js';
import { Moves } from './look/moves.js';
import { Field, PAT, Shape, coat, curve, lighter, outline, palette, place } from './look/shape.js';
import { makeBumper } from './look/bumpers.js';
import { waveFlag } from './look/flag.js';
import { PAINTS } from './roster.js';
import carts2 from './look/carts2.js';
import carts3 from './look/carts3.js';

const V = THREE.Vector3, PI = Math.PI, BOTH = [-1, 1], { sin, cos, abs, max, min, hypot } = Math;
// Palette numbers. Every cart has the same list with its own colours.
const [TRIM, MAIN, SEC, DARK, SEAT, FUR, FUR2, FUR3, EYE, RUB, TREAD, HUB, PIPE, LACE, NOSE, SILK, SILK2, HORN, HORN2, ROBE, MARK, HELM, PLUME, LID] = Array.from({ length: 24 }, (_, i) => i);
const GOLD = 0xffb52e, INK = 0x15162a, CREAM = 0xfff0d2, RED = 0xdf2a1c;
const lac = (c, o) => ({ c, r: 0.34, k: 1, f: -0.022, ...o }), fur = (c, o) => ({ c, r: 0.88, pat: PAT.fur, f: 9, sheen: 0.8, ...o });
const BASE = {
  [TRIM]: { c: GOLD, r: 0.24, m: 1, k: 0.35 }, [DARK]: { c: 0x23243a, r: 0.42, k: 0.55 }, [SEAT]: { c: 0x3a2030, r: 0.55, k: 0.15, sheen: 0.3 }, [EYE]: { c: 0x3a1c10, r: 0.1, k: 1, pat: PAT.eye }, [RUB]: { c: 0x1b1b22, r: 0.72, pat: PAT.rubber }, [TREAD]: { c: 0x202028, r: 0.8, pat: 10, f: 1 },
  [PIPE]: { c: 0xf0c070, r: 0.3, m: 1, k: 0.2, pat: PAT.brushed, f: 1 }, [NOSE]: { c: 0x17131c, r: 0.25, k: 0.9 }, [ROBE]: { c: 0x2c3558, r: 0.8, pat: PAT.cloth, f: 9, sheen: 0.7 }, [LACE]: { c: CREAM, r: 0.6, pat: PAT.cloth, f: 14, sheen: 0.4 }, [HORN2]: { c: GOLD, r: 0.3, m: 1, k: 0.6 }, [SEC]: lac(CREAM), [PLUME]: { c: RED, r: 0.8, pat: PAT.fur, f: 11, sheen: 1 }, [MARK]: lac(RED),
};
const LOOKS = {
  crane: { [MAIN]: lac(0xd8241a), [SEC]: lac(0xfff6e4, { r: 0.4 }), [FUR]: { c: 0xfffaf0, r: 0.75, pat: PAT.feather, f: 4.2, sheen: 0.45 }, [FUR2]: { c: 0xfffaf0, r: 0.8, pat: PAT.fur, f: 9, sheen: 0.5 }, [FUR3]: { c: 0x1d1c2c, r: 0.7, pat: PAT.fur, f: 9, sheen: 0.9 }, [HUB]: lac(0xd8241a), [HELM]: lac(0xc91f18), [SILK]: { c: 0xff4030 }, [SILK2]: { c: 0xd8241a }, [HORN]: { c: 0xe9a53a, r: 0.35, k: 0.7 }, [ROBE]: { c: 0xf7e9cf }, [LID]: fur(0xfffaf0), [MARK]: fur(0xd8241a) },
  fox: { [MAIN]: lac(0xe8641a), [FUR]: fur(0xf07f22), [FUR2]: fur(0xfff0d6), [FUR3]: fur(0x33202a), [HUB]: lac(0xe0301c), [HELM]: lac(0x262a4c), [SILK]: { c: 0xff3a24 }, [SILK2]: { c: 0xc81f16 }, [HORN]: { c: GOLD }, [LID]: fur(0xd96a18), [SEC]: lac(CREAM), [EYE]: { c: 0xb0600c } },
  koi: { [MAIN]: lac(0x1f7fc0), [SEC]: lac(0xf2f8ff, { r: 0.3 }), [FUR]: { c: 0xfff8f0, r: 0.3, k: 1, pat: PAT.scales, f: 4.4 }, [FUR2]: { c: 0xfffaf4, r: 0.3, k: 1 }, [FUR3]: { c: 0xff6a1c, r: 0.3, k: 1, pat: PAT.scales, f: 4.4 }, [HUB]: lac(0xf2f8ff), [HELM]: lac(0x1b6fb4), [SILK]: { c: GOLD }, [SILK2]: { c: 0xe08a1c }, [HORN]: { c: 0xffb48c, r: 0.35, k: 1 }, [LID]: { c: 0xf5dfd0, r: 0.4, k: 1 }, [MARK]: { c: 0xff5a18, r: 0.3, k: 1 }, [PLUME]: { c: 0xff7a30, r: 0.35, k: 1, pat: PAT.bands, f: 7 }, [NOSE]: { c: 0xf08a70, r: 0.3, k: 1 }, [ROBE]: { c: 0xf2f0ea } },
  dragon: { [MAIN]: lac(0x12805f), [SEC]: lac(0x0d5c4a), [FUR]: { c: 0x1f9c78, r: 0.34, m: 0.15, k: 0.9, pat: PAT.scales, f: 3.6 }, [FUR2]: { c: 0xf6dc9c, r: 0.45, k: 0.5, pat: PAT.bands, f: 4.5 }, [FUR3]: { c: 0x1b8a6a, r: 0.36, k: 0.9 }, [HUB]: lac(0xd32a1e), [HELM]: lac(0x173a3a), [SILK]: { c: 0xff3a24 }, [SILK2]: { c: 0xc81f16 }, [HORN]: { c: 0xffc04a, r: 0.32, m: 0.9, k: 0.6 }, [LID]: { c: 0x1b8a6a, r: 0.4, k: 0.8 }, [EYE]: { c: 0xd08a10 }, [PLUME]: { c: 0xf0401c, r: 0.75, pat: PAT.fur, f: 9, sheen: 1 }, [NOSE]: { c: 0x0e5a46, r: 0.4, k: 0.8 } },
  beetle: { [MAIN]: lac(0x4a2f96, { m: 0.35, irid: 0.42 }), [SEC]: lac(0x2a1f58), [FUR]: { c: 0x5a3aa8, r: 0.26, m: 0.55, k: 1, irid: 0.7 }, [FUR2]: { c: 0xbfa4f0, r: 0.4, k: 0.8 }, [FUR3]: { c: 0x2c2350, r: 0.35, k: 0.9, irid: 0.15 }, [HUB]: lac(0x6a45c0), [HELM]: { c: 0x4a2f96, r: 0.28, m: 0.5, k: 1, irid: 0.6 }, [SILK]: { c: GOLD }, [SILK2]: { c: 0xd08a1c }, [HORN]: { c: 0x33265e, r: 0.3, m: 0.3, k: 1, irid: 0.3 }, [LID]: { c: 0x3a2a70, r: 0.35, k: 1 }, [EYE]: { c: 0xe08a10 }, [ROBE]: { c: 0x2c2350 } },
  tanuki: { [MAIN]: lac(0xff86a6), [SEC]: lac(CREAM), [FUR]: fur(0x9a6236), [FUR2]: fur(0xf6e0b6), [FUR3]: fur(0x46302e), [HUB]: lac(0xff86a6), [HELM]: { c: 0xecc67c, r: 0.8, pat: PAT.straw, f: 7, sheen: 0.3 }, [SILK]: { c: 0xff86a6 }, [SILK2]: { c: 0xe0597e }, [MARK]: { c: 0xb87840, r: 0.88, pat: 11, f: 2.05, sheen: 0.8 }, [HORN]: { c: 0x5fa04c, r: 0.45, k: 0.6 }, [LID]: fur(0x46302e), [EYE]: { c: 0x5a2c10 }, [ROBE]: { c: 0x3f5a48 }, [DARK]: { c: 0x3a2a2c } },
};

// Garage paint: which of each cart's own finishes are its lacquer (first list) and its trim (second). The rider keeps their own clothes.
const PAINTED = { crane: [[SEC], [MAIN, HUB, MARK]], fox: [[MAIN, HUB], [SEC]], koi: [[MAIN], [SEC, HUB]], dragon: [[FUR, FUR3, MAIN], [FUR2, HUB]], beetle: [[FUR3, FUR, MAIN], [SEC, HUB]], tanuki: [[FUR, MAIN, MARK], [FUR2, SEC, HUB]] };
const CART_PARTS = ['body', 'tail', 'left', 'right', 'rear', 'front'];

/* ---------- parts every cart has ---------- */
const FRONT = { x: 1.29, z: -2.0, r: 0.64, w: 0.5 }, REAR = { x: 1.29, z: 1.55, r: 0.88, w: 0.64 }, SEATP = [0, 1.24, 0.3], EXH = [0.62, 1.0, 3.0];
const uvBody = (x, y, z) => [Math.atan2(x, y - 0.9) * 0.9, z], uvUp = (x, y, z) => [Math.atan2(x, z) * 0.7, -y], uvHead = (x, y, z) => [Math.atan2(x, y + 0.3) * 0.7, z];
// Where a ray first meets a field: a frame whose -z looks out of the surface.
function stick(F, o, d, sink = 0, roll = 0) { const p = new V(...o), k = new V(...d).normalize(); for (let i = 0; i < 60; i++) { const e = F.eval(p.x, p.y, p.z); if (e < 0.002) break; p.addScaledVector(k, min(e, 0.3)); } const e = 0.01, n = new V(F.eval(p.x + e, p.y, p.z) - F.eval(p.x - e, p.y, p.z), F.eval(p.x, p.y + e, p.z) - F.eval(p.x, p.y - e, p.z), F.eval(p.x, p.y, p.z + e) - F.eval(p.x, p.y, p.z - e)).normalize(); const z = n.clone().negate(), x = new V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p.addScaledVector(n, -sink)).multiply(new THREE.Matrix4().makeRotationZ(roll)); }
const eyes = (S, F, x, y, r, o = {}) => BOTH.forEach((s) => S.eye(r, r * (o.tall || 1.18), r * (o.dome || 0.5), [EYE, LID, () => -1], stick(F, [s * x, y, o.z ?? -4], [s * (o.in ?? 0), 0, 1], r * 0.12, s * (o.roll || 0)).multiply(new THREE.Matrix4().makeScale(s, 1, 1))));

function wheel(S, { r: R, w: W }, x, s) {
  const M = place({ p: [x, 0, 0], r: [0, 0, -s * PI / 2] }), h = W / 2, ri = R * 0.66, T = outline([[ri, -h * 0.72], [R * 0.86, -h, 0.09], [R, -h * 0.72, 0.09], [R, h * 0.72, 0.09], [R * 0.86, h, 0.09], [ri, h * 0.72]], 0.03, 2, false); // tyre
  S.lathe(T, [RUB, TREAD, (a, y, b) => hypot(a, b) - R * 0.955], lat(M, { ua: 18 / TAU, l0: true }), 30);
  S.lathe(outline([[R * 0.45, h * 0.32], [ri - 0.05, h * 0.55], [ri + 0.035, h * 0.9, 0.03], [ri + 0.06, h * 0.72]], 0.03, 2, false), [HUB, TRIM, (a, y, b) => hypot(a, b) - ri + 0.055], lat(M), 26); // rim with a gold lip
  S.lathe(outline([[0.02, h * 0.12], [R * 0.5, h * 0.12], [ri, h * 0.4]], 0.02, 1, false), DARK, lat(M), 18);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; S.tube([[0.05, h * 0.86, 0], [ri * 0.55, h * 0.72, 0], [ri * 1.0, h * 0.66, 0]].map(([q, y]) => [q * sin(a), y, q * cos(a)]), (t) => R * (0.12 - 0.045 * sin(t * PI) + 0.02 * t), HUB, { M, flat: 0.55, up: [0, 1, 0], roll: PI / 2 }, 7, 4); }
  S.lathe(outline([[R * 0.27, h * 0.6], [R * 0.27, h * 1.0, 0.04], [R * 0.19, h * 1.06, 0.03], [R * 0.1, h * 1.26, 0.05], [0, h * 1.28]], 0.03, 2, false), TRIM, lat(M), 14); // cap
  S.lathe(outline([[ri * 0.98, -h * 0.72], [0.02, -h * 0.6]], 0.02, 1, false), DARK, lat(M), 14);
}
const lat = (M, o = {}) => ({ M, ...o });

// Crests, on a gold ringed medal of radius 1 facing +z
const CREST = {
  crane: (S, f) => { for (const s of BOTH) for (let i = 0; i < 4; i++) S.petal(0.72 - i * 0.07, 0.24, 0.1, SEC, f({ p: [s * 0.05, -0.28 + i * 0.05, 0.06], r: [0, 0, -s * (0.55 + i * 0.42)] }), 6, 4); S.ball(0.15, MARK, f({ p: [0, 0.36, 0.08], s: [1, 1, 0.6] }), 8, 6); },
  fox: (S, f) => S.plate([[-0.62, 0.72], [-0.28, 0.3], [0, 0.36], [0.28, 0.3], [0.62, 0.72], [0.58, 0.02], [0, -0.7], [-0.58, 0.02]], 0.12, SEC, { ...f({ p: [0, 0, 0.07] }), bevel: 0.03 }),
  koi: (S, f) => { for (let i = 0; i < 3; i++) S.lathe(outline([[0.62 - i * 0.22, -0.05], [0.74 - i * 0.22, -0.05], [0.74 - i * 0.22, 0.06], [0.62 - i * 0.22, 0.06]], 0.03, 1), i % 2 ? TRIM : SEC, { ...f({ p: [0, -0.3, 0.05], r: [PI / 2, 0, 0] }), a0: PI / 2, a1: PI * 1.5 }, 14); },
  dragon: (S, f) => { for (let i = 0; i < 3; i++) S.petal(0.78, 0.42, 0.12, TRIM, f({ p: [0.12 * cos(i * 2.09), 0.12 * sin(i * 2.09), 0.06], r: [0, 0, i * 2.09] }), 7, 5); S.ball(0.2, SEC, f({ p: [0, 0, 0.1], s: [1, 1, 0.6] }), 9, 6); },
  beetle: (S, f) => { S.tube([[0, -0.68, 0.06], [0, 0.1, 0.09], [0, 0.4, 0.08]], 0.12, TRIM, f({}), 7, 4); for (const s of BOTH) S.tube([[0, 0.3, 0.08], [s * 0.42, 0.42, 0.08], [s * 0.6, 0.78, 0.06]], (t) => 0.13 - t * 0.09, TRIM, f({}), 7, 5); },
  tanuki: (S, f) => S.petal(1.35, 0.95, 0.14, HORN, f({ p: [0, -0.66, 0.04] }), 9, 6),
};
function medal(S, id, M, r, bg = MAIN) {
  const f = (o) => ({ M: M.clone().multiply(new THREE.Matrix4().makeScale(r, r, r)).multiply(place(o)) }), g = f({ r: [PI / 2, 0, 0] });
  S.lathe(outline([[1.12, -0.12], [1.12, 0.1, 0.06], [0.96, 0.12, 0.04], [0.92, 0.03, 0.02], [0.02, 0.05]], 0.05, 2, false), [TRIM, bg, (x, y, z) => 0.93 - hypot(x, z)], g, 20); CREST[id](S, f);
}

/* ---------- the six carts ---------- */
// F: the soft hull, S: hard parts of the same mesh, X: { tail, left, right } moving extras
function hull(F, m = MAIN, o = {}) {
  F.sym = true; const L = o.low ?? DARK; F.box(o.low ? m : DARK, [0, 0.6, 0.1], [0.78, 0.2, 2.3], 0.16).ell(m, [0, 0.98, 1.15], [o.w || 0.96, 0.56, 1.6], { k: 0.12 }).ell(m, [0, 0.92, -1.35], [0.74, 0.48, 1.55], { k: 0.3 }).box(m, [0, 1.68, 1.12], [0.56, 0.52, 0.16], 0.16, { r: [-0.2, 0, 0], k: 0.3 }).ell(SEAT, [0, 1.95, 0.05], [0.66, 1.0, 1.05], { k: 0.12, cut: 1 });
  F.paint(SEAT, (x, y, z) => hypot(x / 0.7, (y - 1.95) / 1.05, (z - 0.05) / 1.1) * 0.7 - 0.7); if (o.low) F.paint(L, (x, y, z) => max(y - 0.86 - sin(z * 1.3 + 0.8) * 0.09, -1.62 - z)); F.both((s) => { F.cone(L, [s * 0.5, 0.64, FRONT.z], [s * 1.12, 0.64, FRONT.z], 0.13, 0.1, { k: 0.08 }); F.cone(L, [s * 0.5, 0.86, REAR.z], [s * 1.12, 0.88, REAR.z], 0.2, 0.15, { k: 0.08 }); });
}
// Mudguard over a wheel from angle a to b (0 is up, + is back): a crowned, rounded band with a ridge and a gold rim. o.end(t) shapes its width.
const sp = (v, e) => Math.sign(v) * abs(v) ** e;
function arch(S, m, w, a, b, wide, o = {}) {
  for (const s of BOTH) S.surf(18, 22, (u, v0) => { const v = 0.5 - 0.5 * cos(v0 * PI) * 0.6 - 0.2 * (1 - 2 * v0), e = max(0, 1 - abs(2 * v - 1) ** 5), t = a + (b - a) * v, A = u * TAU, W = (0.66 + 0.34 * sin(min(1, v * 1.1) * PI * 0.8)) * wide * (e + 1e-4) ** 0.42, c = sp(cos(A), 0.6), n = sp(sin(A), 0.75), H = (n > 0 ? 0.1 + (o.crown ?? 0.1) * (1 - c * c) + (o.ridge ?? 0.05) * max(0, 1 - abs(c) * 5) : 0.03) * (e + 1e-4) ** 0.4, R = w.r + (o.lift ?? 0.15) + (o.rise ? o.rise(v) : 0) + n * H + 0.02 * (1 - c * c), x = c * W * 0.5; return [s * (w.x + (o.dx || 0)) + x, w.r + cos(t) * R, w.z + sin(t) * R, x, t * w.r, o.line ? o.line(x, v, s) : 0.052 - min((0.5 - abs(c) * 0.5) * W, ((0.5 - abs(v - 0.5)) * (b - a)) * w.r)]; }, m.length ? m : [m, TRIM]);
}
function kit(S, id, F) { // exhausts, steering wheel, crest on the seat, tow bar
  for (const s of BOTH) { S.tube([[s * 0.45, 0.72, 1.9], [s * 0.6, 0.68, 2.4], [s * EXH[0], EXH[1] - 0.08, 2.72], [s * EXH[0], EXH[1], EXH[2]]], (t) => 0.125 + t * 0.03, PIPE, {}, 12, 9); S.lathe(outline([[0.13, -0.16], [0.2, -0.14, 0.02], [0.235, 0.1, 0.02], [0.19, 0.1, 0.02], [0.14, -0.08]], 0.02, 2), TRIM, { p: [s * EXH[0], EXH[1], EXH[2]], r: [PI / 2 - 0.1, 0, 0] }, 18).lathe(outline([[0.15, 0], [0.01, 0]], 0.01, 1, false), DARK, { p: [s * EXH[0], EXH[1], EXH[2]], r: [PI / 2 - 0.1, 0, 0] }, 12); }
  S.tube([[0, SEATP[1] + WHEEL.p[1] - 0.02, SEATP[2] + WHEEL.p[2] - 0.02], [0, 1.3, -1.12]], 0.06, DARK, {}, 7, 2); // steering column
  if (id !== 'koi') medal(S, id, stick(F, [0, 1.86, 3], [0, 0, -1], -0.02).multiply(place({ r: [0, PI, 0] })), 0.33, id === 'fox' ? HELM : id === 'koi' ? HELM : MAIN);
}
const CARTS = {
  crane(F, S, X, k) {
    hull(F, SEC, { low: MAIN }); F.chain(FUR, [[0, 1.0, -1.7], [0, 1.35, -2.5], [0, 2.0, -2.85], [0, 2.42, -2.95]], (t) => 0.5 - t * 0.27, 7, { k: 0.3 }).ell(FUR2, [0, 2.5, -3.02], [0.29, 0.28, 0.34], { k: 0.12 }).cone(HORN, [0, 2.48, -3.25], [0, 2.36, -3.72], 0.12, 0.03, { k: 0.04 });
    F.paint(FUR3, (x, y, z) => max(1.55 - y + (z + 2.8) * 0.2, y - 2.42 - (z + 3.0) * 0.5, z + 1.9)).ell(MARK, [0, 2.8, -3.0], [0.22, 0.2, 0.3], { paint: 1 }).paint(MAIN, (x, y, z) => max(abs(x) - 0.2 - (z - 1.2) * 0.1, 1.45 - z, 1 - y)); S.field(F, 0.075, 7600, uvBody); eyes(S, F, 0.2, 2.54, 0.075); arch(S, MAIN, FRONT, -1.05, 1.35, 0.72); kit(S, 'crane', F);
    // wings: three rows of feathers fanned over the rear wheels, black tips
    const wing = (s) => { const W = new Shape(k), G = new Field(); G.chain(FUR2, [[0, 0, -0.75], [s * 0.42, 0.22, -0.55], [s * 0.72, 0.2, 0.05]], (t) => 0.23 - t * 0.09, 5, { k: 0.05 }); G.paint(MAIN, (x, y, z) => z + 0.42 + abs(x) * 0.3); W.field(G, 0.07, 420, (x, y, z) => [x, z]);
      const row = (n, l, w, y, m, a0, a1, z0) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), a = a0 + (a1 - a0) * t, L = l * (1 - 0.32 * abs(t - 0.45)); W.petal(L, w, 0.07, m(L), { p: [s * (0.06 + t * 0.62), y - i * 0.012 + 0.1 * sin(t * PI), z0 + t * 0.35], r: [PI / 2 - 0.1 + 0.18 * t, s * 0.1, 0, ...[]], ...{ M: place({ p: [s * (0.05 + t * 0.66), y + 0.12 * sin(t * PI) - i * 0.014, z0 + t * 0.42], r: [0, s * a, 0] }).multiply(place({ r: [PI / 2 + 0.1, 0, 0] })) }, curl: 0.18, cup: -0.5 }, 7, 7); } };
      row(8, 2.05, 0.4, 0.0, (L) => [FUR, FUR3, (x, y) => y - L * 0.68], 0.05, 1.2, -0.5); row(7, 1.25, 0.36, 0.09, () => FUR, 0.05, 1.1, -0.55); row(6, 0.72, 0.32, 0.17, () => MAIN, 0.05, 1.0, -0.58); return W; };
    X.left = { s: wing(-1), p: [-0.92, 1.9, 0.55] }; X.right = { s: wing(1), p: [0.92, 1.9, 0.55] };
    const T = new Shape(k); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.24; T.petal(1.35 - abs(i - 3) * 0.1, 0.42, 0.08, [FUR, FUR3, (x, y) => y - 0.72], { M: place({ p: [(i - 3) * 0.09, 1.12 - abs(i - 3) * 0.05, 2.15], r: [0, a, 0] }).multiply(place({ r: [PI / 2 - 0.42, 0, 0] })), curl: 0.12 }, 8, 7); } X.tail = T;
  },
  fox(F, S, X, k) {
    hull(F, MAIN, { low: SEC }); F.ell(FUR, [0, 1.16, -2.3], [0.74, 0.56, 0.78], { k: 0.2 }).cone(FUR2, [0, 1.0, -2.75], [0, 0.94, -3.36], 0.4, 0.17, { k: 0.16 }).ell(NOSE, [0, 1.05, -3.52], [0.15, 0.12, 0.11], { k: 0.03 }); F.both((s) => { F.cone(FUR2, [s * 0.4, 0.98, -2.5], [s * 0.98, 0.86, -2.62], 0.34, 0.04, { k: 0.14 }).cone(FUR, [s * 0.42, 1.55, -2.1], [s * 0.66, 2.12, -1.86], 0.27, 0.05, { k: 0.1, flat: 0.5 }).ell(FUR3, [s * 0.68, 2.2, -1.84], [0.2, 0.26, 0.2], { paint: 1 }); });
    F.paint(FUR, (x, y, z) => max(1.06 - y + abs(x) * 0.6, z + 2.4)).paint(FUR3, (x, y, z, n) => max(hypot((abs(x) - 0.5 - (y - 1.8) * 0.3) * 1.9, y - 1.8) - 0.17, n[2] + 0.35)); S.field(F, 0.075, 8600, uvBody); eyes(S, F, 0.36, 1.34, 0.17, { roll: 0.15 }); arch(S, FUR3, FRONT, -1.0, 1.4, 0.74, { ridge: 0 }); arch(S, [MAIN, SEC], REAR, -1.3, 1.35, 0.94, { rise: (v) => 0.2 * v * v, line: (x, v) => { const a = x * 3.4; return (v - 0.74 - (abs(a - Math.round(a)) - 0.25) * 0.3) * 1.6; } }); kit(S, 'fox', F);
    const T = new Shape(k), G = new Field(), P = [[0, 1.1, 2.05], [0, 1.2, 2.7], [0, 1.65, 3.2], [0, 2.3, 3.3], [0, 2.95, 2.95]]; G.chain(FUR, P, (t) => 0.17 + 0.33 * sin(min(1, t * 1.02) ** 0.95 * PI) ** 0.75, 10, { k: 0.1, kk: 0.08 });
    for (let i = 0; i < 12; i++) { const l = i % 3, a = (((i / 3) | 0) / 4) * TAU + l * 0.5, y = 1.75 + l * 0.42, w = 0.3 - l * 0.05; G.cone(FUR, [cos(a) * w, y, 3.24 + sin(a) * w * 0.9], [cos(a) * (w + 0.28), y + 0.42, 3.16 + sin(a) * (w + 0.26)], 0.2, 0.03, { k: 0.1 }); } G.paint(FUR2, (x, y, z) => { const a = (Math.atan2(x, z - 3.1) / TAU) * 7; return (2.3 + (abs(a - Math.round(a)) - 0.25) * 0.75 - y) * 0.6; }); T.field(G, 0.07, 2300, (x, y, z) => [Math.atan2(x, z - 2.6) * 0.5, y + z]); X.tail = T;
  },
  koi(F, S, X, k) {
    hull(F, MAIN); F.ell(FUR, [0, 1.2, -1.75], [0.78, 0.66, 1.4], { k: 0.12 }).ell(FUR2, [0, 1.12, -2.75], [0.58, 0.46, 0.62], { k: 0.3 }).ring(NOSE, [0, 1.02, -3.3], 0.17, 0.085, { r: [PI / 2 - 0.1, 0, 0], s: [1.35, 1, 0.8], k: 0.06 }).ell(FUR, [0, 1.35, 1.75], [0.72, 0.55, 1.35], { k: 0.12 }); F.both((s) => { F.chain(HORN, [[s * 0.34, 0.95, -3.18], [s * 0.6, 0.78, -3.38], [s * 0.86, 0.84, -3.3]], (t) => 0.06 - t * 0.025, 4, { k: 0.04 });  });
    const spot = [[0.2, 1.7, -2.2, 0.55], [-0.45, 1.6, -1.35, 0.42], [0.35, 1.8, 1.5, 0.5], [-0.3, 1.75, 2.3, 0.42], [-0.55, 1.4, -2.75, 0.3]]; F.paint(FUR3, (x, y, z) => { let d = 9; for (const q of spot) d = min(d, hypot(x - q[0], (y - q[1]) * 0.7, z - q[2]) - q[3] - 0.05 * sin(x * 9 + z * 7)); return d; }); S.field(F, 0.075, 8600, uvBody); eyes(S, F, 0.5, 1.35, 0.15, { in: -0.3 }); arch(S, [MAIN, SEC], FRONT, -1.0, 1.4, 0.74, { rise: (v) => 0.16 * v ** 3, line: (x, v) => (v - 0.8) * 1.1 + 0.06 * abs(sin(x * 13.5)) }); arch(S, [MAIN, SEC], REAR, -1.35, 1.2, 0.96, { rise: (v) => 0.3 * v ** 3, crown: 0.16, line: (x, v) => (v - 0.8) * 1.6 + 0.09 * abs(sin(x * 10.5)) });  kit(S, 'koi', F);
    S.plate([[-0.75, -0.1], [-0.55, 0.42], [-0.1, 0.72], [0.4, 0.6], [0.95, 0.75], [0.8, 0.3], [0.75, -0.1], [0, 0.05]], 0.12, PLUME, { p: [0, 1.9, 2.0], r: [0, -PI / 2, 0], smooth: 26, bevel: 0.05 });
    const T = new Shape(k), G = new Field(); G.chain(FUR, [[0, 1.35, 2.4], [0, 1.42, 2.95], [0, 1.5, 3.2]], (t) => 0.46 - t * 0.26, 5, { k: 0.05 }); G.paint(FUR3, (x, y, z) => 1.62 - y + abs(z - 2.7)); T.field(G, 0.075, 500, uvBody); for (const [a, l, w] of [[1.12, 1.5, 0.52], [0.72, 1.3, 0.46], [0.3, 1.0, 0.44], [-0.15, 0.9, 0.42], [-0.55, 0.95, 0.42]]) T.petal(l, w, 0.12, [PLUME, SEC, (x, y) => y - l * 0.74 + abs(x) * 0.5], { M: place({ p: [0, 1.52, 2.98], r: [-a, 0, 0] }).multiply(place({ r: [PI / 2, 0, 0] })).multiply(place({ r: [0, PI / 2, 0] })), root: 0.6 }, 8, 8); X.tail = T;
    for (const s of BOTH) { const W = new Shape(k); for (let i = 0; i < 4; i++) W.petal(1.15 - i * 0.14, 0.42, 0.07, i ? PLUME : SEC, { M: place({ p: [0, -i * 0.02, i * 0.08], r: [0, s * (1.15 - i * 0.32), 0] }).multiply(place({ r: [PI / 2 + 0.25, 0, 0] })), curl: 0.2 }, 8, 7); X[s < 0 ? 'left' : 'right'] = { s: W, p: [s * 0.62, 1.2, -1.3] }; }
  },
  dragon(F, S, X, k) {
    hull(F, FUR, { low: FUR2 }); F.ell(FUR, [0, 1.2, -2.2], [0.66, 0.5, 0.8], { k: 0.25 }).ell(FUR, [0, 1.12, -3.0], [0.46, 0.28, 0.56], { k: 0.2 }).ell(FUR2, [0, 0.86, -2.85], [0.4, 0.18, 0.62], { k: 0.06 }); F.both((s) => { F.ell(FUR3, [s * 0.24, 1.32, -3.4], [0.15, 0.13, 0.15], { k: 0.1 }).ell(NOSE, [s * 0.25, 1.34, -3.54], [0.06, 0.05, 0.05], { paint: 1 }).ell(FUR3, [s * 0.36, 1.58, -2.72], [0.24, 0.12, 0.18], { k: 0.08, r: [0, 0, s * 0.35] }); for (let i = 0; i < 3; i++) F.cone(PLUME, [s * 0.5, 1.4 - i * 0.24, -2.0], [s * (0.98 - i * 0.05), 1.62 - i * 0.32, -1.35 + i * 0.05], 0.24, 0.03, { k: 0.06 }); });
    S.field(F, 0.075, 8600, uvBody); eyes(S, F, 0.34, 1.42, 0.13, { roll: 0.25 }); arch(S, FUR, FRONT, -1.0, 1.35, 0.74); arch(S, FUR, REAR, -1.35, 1.3, 0.96, { rise: (v) => 0.14 * v * v }); kit(S, 'dragon', F);
    for (const s of BOTH) { S.tube([[s * 0.32, 1.6, -2.1], [s * 0.62, 2.05, -1.95], [s * 0.6, 2.4, -1.55]], (t) => 0.1 - t * 0.065, HORN, {}, 9, 8).tube([[s * 0.6, 2.02, -1.95], [s * 0.92, 2.2, -2.05]], (t) => 0.07 - t * 0.05, HORN, {}, 7, 4).tube([[s * 0.36, 1.22, -3.4], [s * 0.85, 1.35, -3.45], [s * 1.25, 1.1, -3.0], [s * 1.6, 1.25, -2.8]], (t) => 0.045 - t * 0.03, HORN, {}, 6, 12); for (let i = 0; i < 4; i++) { const a = -0.75 + i * 0.5; S.petal(0.34, 0.26, 0.1, HORN, { p: [s * REAR.x, REAR.r + cos(a) * 1.14, REAR.z + sin(a) * 1.14], r: [a + 0.35, 0, 0], tip: 0.95 }, 7, 5); } }
    for (let i = 0; i < 4; i++) S.petal(0.55 - i * 0.05, 0.34, 0.12, PLUME, { p: [0, 1.5 - i * 0.04, 1.75 + i * 0.28], r: [0.75, 0, 0], curl: 0.3, tip: 0.9 }, 8, 6);
    const T = new Shape(k), G = new Field(), P = [[0, 1.05, 2.1], [0, 1.15, 2.7], [0, 1.6, 3.1], [0, 2.15, 3.1], [0, 2.5, 2.9]]; G.chain(FUR, P, (t) => 0.42 - t * 0.27, 9, { k: 0.05, kk: 0.05 }); G.paint(FUR2, (x, y, z) => 1); T.field(G, 0.075, 1000, (x, y, z) => [Math.atan2(x, z - 2.3) * 0.45, y + z]); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; T.petal(0.95 - (i % 2) * 0.2, 0.5, 0.26, PLUME, { M: place({ p: [cos(a) * 0.06, 2.42, 2.95 + sin(a) * 0.06] }).multiply(place({ r: [0, a, 0] })).multiply(place({ r: [0.42, 0, 0] })), curl: -0.2, tip: 0.9 }, 7, 6); } for (let i = 0; i < 4; i++) { const q = curve(P)(0.2 + i * 0.17); T.petal(0.3, 0.24, 0.1, HORN, { p: [0, q.y + 0.1 - i * 0.05, q.z + 0.28 - i * 0.02], r: [1.0 - i * 0.18, 0, 0], tip: 0.95 }, 6, 4); } X.tail = T;
  },
  beetle(F, S, X, k) {
    hull(F, FUR3); F.ell(FUR, [0, 1.12, -1.95], [0.95, 0.52, 0.95], { k: 0.1 }).ell(FUR3, [0, 1.02, -2.72], [0.52, 0.36, 0.5], { k: 0.12 }); F.chain(HORN, [[0, 1.2, -2.8], [0, 1.45, -3.3], [0, 1.95, -3.5], [0, 2.3, -3.35]], (t) => 0.24 - t * 0.08, 12, { k: 0.12, kk: 0.012 }); F.both((s) => { F.chain(TRIM, [[0, 2.24, -3.37], [s * 0.34, 2.36, -3.36], [s * 0.52, 2.62, -3.2]], (t) => 0.15 - t * 0.1, 5, { k: 0.06 }); F.chain(FUR3, [[s * 0.8, 1.0, -0.6], [s * 1.35, 1.15, -0.5], [s * 1.5, 0.62, -0.35]], (t) => 0.17 - t * 0.09, 5, { k: 0.08 }); F.ell(TRIM, [s * 1.36, 1.16, -0.5], 0.13, { k: 0.02 }); });
    F.ell(FUR3, [0, 1.3, 1.85], [1.25, 0.62, 1.55], { k: 0.15 }); S.field(F, 0.075, 7600, uvBody); eyes(S, F, 0.4, 1.12, 0.15, { in: -0.2, tall: 1.05 }); arch(S, FUR, FRONT, -1.0, 1.3, 0.76, { crown: 0.16 }); kit(S, 'beetle', F);
    // wing cases that lift with speed
    for (const s of BOTH) { const W = new Shape(k); // half a dome, open below, with a rolled gold rim and a crest of commas
      W.surf(26, 14, (u, v) => { const a = (u - 0.5) * PI, th = v * 1.62, y = cos(th), q = sin(th) * (1 + 0.05 * max(0, v - 0.9) * 10), rib = 1 + 0.012 * cos(u * PI * 8) * sin(v * PI); return [s * (0.03 + cos(a) * q * 1.5 * rib), y * 0.98 * rib - 0.1, 1.15 + sin(a) * q * 1.85 * rib, u * 5, v * 1.7, max(0.05 - (1 - v) * 1.5, 0.05 - cos(a) * q * 1.5, 0.2 - hypot((u - 0.62) * 4.2, (v - 0.55) * 1.7), 0.13 - hypot((u - 0.72) * 4.2, (v - 0.72) * 1.7))]; }, [FUR, TRIM], { wrap: false, flip: s < 0 });
      W.surf(12, 7, (u, v) => { const a = (u - 0.5) * PI, th = v * 1.6; return [s * (0.05 + cos(a) * sin(th) * 1.44), cos(th) * 0.92 - 0.11, 1.15 + sin(a) * sin(th) * 1.79, 0, 0]; }, FUR3, { wrap: false, flip: s > 0 });
      X[s < 0 ? 'left' : 'right'] = { s: W, p: [0, 1.46, 0.7] }; }
  },
  tanuki(F, S, X, k) {
    hull(F, FUR, { w: 1.02, low: FUR2 }); F.ell(FUR, [0, 1.02, 1.3], [1.05, 0.66, 1.45], { k: 0.2 }).ell(FUR, [0, 1.18, -2.25], [0.8, 0.58, 0.76], { k: 0.2 }).ell(FUR2, [0, 1.0, -2.95], [0.38, 0.27, 0.42], { k: 0.12 }).ell(NOSE, [0, 1.14, -3.36], [0.16, 0.12, 0.11], { k: 0.03 }); F.both((s) => { F.cone(FUR2, [s * 0.42, 1.0, -2.4], [s * 1.0, 0.86, -2.5], 0.36, 0.06, { k: 0.14 }).ell(FUR3, [s * 0.62, 1.76, -2.05], [0.26, 0.28, 0.15], { k: 0.06 }).ell(FUR2, [s * 0.62, 1.76, -2.18], [0.14, 0.16, 0.1], { paint: 1 }).ell(FUR3, [s * 0.4, 1.28, -2.85], [0.34, 0.24, 0.34], { paint: 1, r: [0, 0, s * 0.45] }); });
    S.field(F, 0.075, 8600, uvBody); eyes(S, F, 0.36, 1.3, 0.13); arch(S, MAIN, FRONT, -1.0, 1.35, 0.74, { crown: 0.15, ridge: 0 }); arch(S, MAIN, REAR, -1.3, 1.35, 0.96, { crown: 0.18, ridge: 0 }); kit(S, 'tanuki', F); S.petal(0.75, 0.55, 0.07, HORN, { p: [0, 1.7, -2.35], r: [0.75, 0.3, 0.2], curl: 0.25 }, 10, 8);
    S.lathe(outline([[0.02, 0], [0.24, 0], [0.31, 0.16], [0.26, 0.36], [0.1, 0.46], [0.16, 0.56], [0.17, 0.7], [0.02, 0.72]], 0.06, 2, false), [SEC, MAIN, (x, y) => abs(y - 0.46) < 0.04 ? 0.02 : -0.05], { p: [0.75, 1.55, 1.3], r: [0.1, 0, -0.18] }, 16);
    const T = new Shape(k), G = new Field(), P = [[0, 1.2, 2.2], [0, 1.3, 2.75], [0, 1.65, 3.2], [0, 2.15, 3.3], [0, 2.6, 3.1]]; G.chain(MARK, P, (t) => 0.26 + 0.3 * sin(min(1, t * 1.02) ** 0.9 * PI) ** 0.7, 10, { k: 0.1, kk: 0.08 }); G.paint(FUR3, () => 0.5); const c = curve(P), at = Array.from({ length: 25 }, (_, i) => c(i / 24)); T.field(G, 0.075, 1400, (x, y, z) => { let b = 9, t = 0; at.forEach((q, i) => { const e = hypot(y - q.y, z - q.z); if (e < b) { b = e; t = i; } }); const q = at[t], g = at[min(24, t + 1)], h = at[max(0, t - 1)], u = g.y - h.y, v = g.z - h.z; return [Math.atan2(x, z - 2.6) * 0.5, (t / 24) * 1.95 + ((y - q.y) * u + (z - q.z) * v) / hypot(u, v)]; }); X.tail = T;
  },
};

// More carts in files of their own: each exports a function that takes these helpers and gives, by id,
// { look, paint: [lacquer slots, trim slots], crest(S, f), cart(F, S, X, k), skill() shapes, want(r) when to show them, flow(model, t, open, r) for the moving parts }.
const KIT = { TRIM, MAIN, SEC, DARK, SEAT, FUR, FUR2, FUR3, EYE, RUB, TREAD, HUB, PIPE, LACE, NOSE, SILK, SILK2, HORN, HORN2, ROBE, MARK, HELM, PLUME, LID, BOTH, EXH, FRONT, REAR, SEATP, lac, fur, arch, eyes, hull, kit, medal, stick, uvBody, uvHead, uvUp }, MORE = {};
for (const more of [carts2, carts3]) for (const [id, c] of Object.entries(more(KIT))) { MORE[id] = c; LOOKS[id] = c.look; PAINTED[id] = c.paint; CREST[id] = c.crest; CARTS[id] = c.cart; }

/* ---------- baking ---------- */
const CACHE = new Map(); export const bake = { ms: {}, tris: {} };
function build(id, q) {
  const key = id + q; if (CACHE.has(key)) return CACHE.get(key); const t0 = performance.now(), k = [0.5, 0.75, 1][q], goal = [4600, 6900, 12500][q], F = new Field(), S = new Shape(k), X = {}; CARTS[id](F, S, X, k); const W = new Shape(k), W1 = new Shape(k), WS = wheelShape(new Shape(k), NOSE, TRIM);
  // what stands around a corner: hull, driver and wheels in one rough field
  const A = new Field(); A.L.push(...F.L.filter((p) => p.op !== 2)); A.in({ p: SEATP }, (a) => a.ell(0, [0, 0.6, 0], [0.5, 0.6, 0.4], { k: 0.05 }).ell(0, [0, 1.98, 0], [0.8, 0.8, 0.8], { k: 0.02 })); A.both((s) => { A.ell(0, [s * REAR.x, REAR.r, REAR.z], [0.26, 0.8, 0.8], { k: 0.02 }); A.ell(0, [s * FRONT.x, FRONT.r, FRONT.z], [0.2, 0.55, 0.55], { k: 0.02 }); });
  S.shade(A); if (X.tail) X.tail.shade(F, null, 0.8); for (const e of ['left', 'right']) if (X[e]) X[e].s.shade(F, { p: X[e].p }, 0.7);
  for (const s of BOTH) wheel(W, REAR, s * REAR.x, s); wheel(W1, FRONT, 0, 1);
  const G = { body: S, wheel: WS, rear: W, front: W1, tail: X.tail, left: X.left?.s, right: X.right?.s }, near = {}, far = {}; let n = 0; for (const e in G) if (G[e]) { near[e] = G[e].build(); n += G[e].tris * (e === 'front' ? 2 : 1); }
  for (const e in near) near[e] = lighter(near[e], goal / n, 0.02, true); n = 0; for (const e in near) n += (near[e].index.count / 3) * (e === 'front' ? 2 : 1);
  let m = 0; const part = {}; for (const e in G) if (G[e]) part[e] = G[e].tris; bake.parts = { ...bake.parts, [id]: part }; for (const e in near) { far[e] = lighter(near[e], min(1, 1900 / n)); m += (far[e].index.count / 3) * (e === 'front' ? 2 : 1); } const at = { left: X.left?.p, right: X.right?.p }; bake.ms[key] = performance.now() - t0; bake.tris[key] = [n, m]; const o = { near, far, at }; CACHE.set(key, o); return o;
}
let SCARF; const scarf = () => { if (SCARF) return SCARF; const S = new Shape(1); for (const j of [0, 1]) S.grid(4, 24, (a, b) => { const u = b / 24, w = (0.05 + sin(u * 2.6) * 0.09) * (u > 0.97 ? 0.75 : 1), e = a / 2 - 1; return [e * w, (1 - e * e) * 0.04, 0, -e * 0.5, 1, 0, j, u]; }, j ? [SILK2, TRIM, () => -1] : [SILK, TRIM, () => -1]); const g = S.build(); g.boundingSphere.center.set(0, 0, 1); g.boundingSphere.radius = 2.6; return (SCARF = g); };

// Big shapes a skill adds: great wings, scoop horn, tea kettle. Built on first use from the cart's own materials, then only shown.
const once = {}, SKILL = {
  crane: () => BOTH.map((s) => { const S = new Shape(1), F = new Field(); F.chain(FUR2, [[0, 0, -0.45], [s * 1.7, 0.3, -0.85], [s * 3.3, 0.1, -0.25]], (t) => 0.27 - t * 0.17, 8, { k: 0.05 }); F.paint(MAIN, (x) => 0.9 - abs(x)); S.field(F, 0.09, 700, (x, y, z) => [z, x]);
    const row = (n, l, w, y, m, z) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), L = l * (0.75 + 0.5 * sin(t * 2.5)); S.petal(L, w, 0.09, m(L), { M: place({ p: [s * (0.15 + t * 3.1), y - i * 0.012 + 0.12 * sin(t * PI), z - 0.35 * sin(t * 2.4)], r: [0, s * t * t * 1.25, 0] }).multiply(place({ r: [PI / 2 + 0.06, 0, 0] })), curl: 0.14, cup: -0.4 }, 8, 7); } };
    row(12, 2.1, 0.56, 0, (L) => [FUR, FUR3, (x, y) => y - L * 0.7], 0); row(10, 1.25, 0.52, 0.1, () => FUR, -0.05); row(9, 0.7, 0.46, 0.19, () => MAIN, -0.1); return { g: S.build(), p: [s * 0.4, 2.0, -0.1], s }; }),
  beetle: () => { const S = new Shape(1), F = new Field(); F.chain(HORN, [[0, 0, 0], [0, 0.3, -1.2], [0, 1.8, -2.2], [0, 3.6, -2.0]], (t) => 0.62 - t * 0.33, 14, { k: 0.1, kk: 0.012 }); F.both((s) => F.chain(TRIM, [[0, 3.45, -2.05], [s * 1.0, 3.9, -2.05], [s * 1.8, 5.2, -1.7]], (t) => 0.38 - t * 0.31, 8, { k: 0.18 })); S.field(F, 0.12, 2600, (x, y, z) => [x, y]).lathe(outline([[0.4, -0.12], [0.62, -0.12], [0.62, 0.12], [0.4, 0.12]], 0.07, 2), TRIM, { p: [0, 0.35, -1.25], r: [-1.0, 0, 0] }, 24); return [{ g: S.build(), p: [0, 1.5, -2.2], s: 0 }]; },
  tanuki: () => { const S = new Shape(1), F = new Field(); S.lathe(outline([[0.02, 0.1], [0.9, 0.1], [2.0, 0.6, 0.4], [2.25, 1.5, 0.4], [1.95, 2.5, 0.5], [1.0, 3.0, 0.1], [0.95, 2.85], [0.02, 2.85]], 0.1, 5, false), DARK, {}, 40).lathe(outline([[2.12, 1.45], [2.42, 1.5], [2.42, 1.72], [2.1, 1.78]], 0.07, 2), TRIM, {}, 40).lathe(outline([[0.02, 2.9], [1.02, 2.95], [0.95, 3.15, 0.1], [0.3, 3.4, 0.1], [0.02, 3.42]], 0.05, 3, false), HUB, {}, 28).ball(0.28, TRIM, { p: [0, 3.62, 0] }).tube([[-1.7, 2.4, 0], [-1.35, 4.1, 0], [0, 4.7, 0], [1.35, 4.1, 0], [1.7, 2.4, 0]], 0.17, MAIN, {}, 10, 24);
    F.chain(FUR, [[0, 1.0, 2.0], [0, 0.9, 2.9], [0, 1.6, 3.6], [0, 2.4, 3.6]], (t) => 0.3 + 0.34 * sin(t ** 0.9 * PI), 10, { k: 0.1 }).paint(FUR3, (x, y, z) => { const v = (y + z) * 0.95; return (abs(v - Math.round(v)) - 0.25) * 0.5; }); F.both((s) => F.ell(FUR3, [s * 1.0, 3.1, 0], [0.42, 0.5, 0.2], { k: 0.05 }).ell(FUR2, [s * 1.0, 3.1, -0.16], [0.24, 0.3, 0.14], { paint: 1 })); S.field(F, 0.11, 2200, (x, y, z) => [x, y]); for (const s of BOTH) S.eye(0.42, 0.48, 0.2, [EYE, LID, () => -1], { p: [s * 0.75, 2.0, -1.93], r: [0.25, s * -0.38, 0] }); return [{ g: S.build(), p: [0, 0, 0], s: 0 }]; },
};

const CASTS = ['body', 'driver', 'rear'], NOBODY = []; // on phones the shadow of a rival is made of its big shapes
// A driver whose own model is not built yet rides in an old one, painted in its own two colours.
const BORROW = { daruma: 'beetle', kappa: 'koi', cat: 'tanuki', rabbit: 'crane', kasa: 'fox', tengu: 'dragon' };
export class RacerModel {
  constructor(char) {
    const id = CARTS[char.id] ? char.id : BORROW[char.id] || 'crane', own = id === char.id, q = DETAIL.k >= 1 ? 2 : DETAIL.k >= 0.7 ? 1 : 0, dye = (i) => (own ? null : PAINTED[id][0].includes(i) ? { c: char.col } : PAINTED[id][1].includes(i) ? { c: char.col2 } : null); this.char = char; this.art = id; this.root = new THREE.Group(); const T = (this.tilt = new THREE.Group()), B = (this.beast = new THREE.Group()); this.root.add(T); T.add(B);
    const P = palette(Array.from({ length: 24 }, (_, i) => ({ ...BASE[i], ...(i === SILK || i === SILK2 ? { r: 0.55, sheen: 0.9 } : 0), ...LOOKS[id][i], ...dye(i) }))), M = (o) => coat(this.u ? { ...this.u, ...o?.u } : { ...P }, { q, ...o }); this.u = null; this.rigid = M(); this.u = this.rigid.uniforms; const bend = { uSwim: { value: new THREE.Vector4(0, 0.1, 0.04, 1.1) }, uBend: { value: new THREE.Vector4(0, 0, 0, 2.2) } };
    this.swim = M({ swim: 1, u: bend }); this.cloth = M({ silk: 1, u: { uSilk: { value: new THREE.Vector4(0, 0, 0, 0) } } }); this.tint = this.u.uTint.value; this.fade = this.u.uFade; this.rim = this.u.uRim;
    const G = (this.geo = build(id, q)), parts = (this.parts = []), add = (k, parent, p, m = this.rigid) => { if (!G.near[k]) return null; const o = new THREE.Mesh(G.near[k], m); if (p) o.position.set(...p); o.castShadow = o.receiveShadow = true; o.userData.k = k; parent.add(o); parts.push(o); return o; };
    add('body', B); this.tail = add('tail', B, null, this.swim); if (this.tail) this.tail.customDepthMaterial = this.swim.depth; this.flaps = [add('left', B, G.at.left), add('right', B, G.at.right)];
    this.seat = new THREE.Group(); this.seat.position.set(...SEATP); B.add(this.seat); const u = this.u, R = (this.rig = new DriverRig(id, q, { uTint: u.uTint, uFade: u.uFade, uRim: u.uRim, uPale: u.uPale })); this.fur = R.mat; this.rider = R.root; this.seat.add(R.root); R.mesh.userData.k = 'driver'; parts.push(R.mesh); this.moves = new Moves(R, char); this.pose = this.moves.pose; this.seat.scale.setScalar(R.size);
    this.hold = add('wheel', this.seat, WHEEL.p); this.hold.rotation.x = WHEEL.tilt;
    this.scarf = new THREE.Mesh(scarf(), this.cloth); this.scarf.position.set(...(R.scarf || [0.18, R.rest.neck[1] - 0.04, 0.32])).sub(new V(...R.rest.chest)); this.scarf.castShadow = false; this.scarf.receiveShadow = true; this.scarf.userData.noCast = true; this.scarf.customDepthMaterial = this.cloth.depth; R.bones.chest.add(this.scarf);
    this.wheels = add('rear', T, [0, REAR.r, REAR.z]); this.front = BOTH.map((s) => { const g = new THREE.Group(); g.position.set(s * FRONT.x, FRONT.r, FRONT.z); g.scale.x = s; T.add(g); return { g, w: add('front', g) }; });
    // The boost flames of the stage hang on `lean`: it sits where the exhaust pipes end.
    this.lean = new THREE.Group(); this.lean.scale.set(EXH[0] / 1.45, 0.72, 0.9); this.lean.position.set(0, EXH[1] - 0.75 * 0.72, EXH[2] - 1.15 * 0.9); T.add(this.lean);
    const tip = (s) => { const o = new THREE.Object3D(), f = this.flaps[s < 0 ? 0 : 1]; o.position.set(s * 1.35, 0.05, 1.0); f.add(o); return o; }; this.b = { tips: char.id === 'crane' ? [tip(-1), tip(1)] : null };
    this.spinA = 0; this.trickA = 0; this.roll = 0; this.pitch = 0; this.squash = 1; this.wind = 0; this.seed = (id.charCodeAt(0) + id.length) % 7; this.ph = 0; this.open = 0; this.steer = 0; this.isFar = false;
    this.side = 0; this.cast = this.paid = 9; this.pound = 0; this.told = this.skilled = false; this.gang = []; this.eye = new V();
  }
  // What the garage changes: the lacquer of the cart (the baked shapes stay shared, only this cart gets its own colours) and the ring round it.
  wear({ paint = 'own', bumper = 'rubber' } = {}) {
    const q = DETAIL.k >= 1 ? 2 : DETAIL.k >= 0.7 ? 1 : 0, p = PAINTS[paint], col = p?.col !== undefined && PAINTED[this.art];
    if (col && !this.own) { const u = { ...this.u, uPA: { value: this.u.uPA.value.map((v) => v.clone()) } }, { uSwim, uBend } = this.swim.uniforms; this.own = { u, rigid: coat(u, { q }), swim: coat({ ...u, uSwim, uBend }, { q, swim: 1 }) }; }
    if (col) { const c = new THREE.Color(), A = this.own.u.uPA.value; this.u.uPA.value.forEach((v, i) => A[i].copy(v)); col.forEach((slots, k) => { c.set(k ? p.col2 : p.col); for (const i of slots) Object.assign(A[i], { x: c.r, y: c.g, z: c.b }); }); }
    for (const o of this.parts) if (CART_PARTS.includes(o.userData.k)) { const m = col ? this.own : this; o.material = o.userData.k === 'tail' ? m.swim : m.rigid; if (o.userData.k === 'tail') o.customDepthMaterial = m.swim.depth; }
    if (this.bumper !== bumper) { if (this.ring) { this.tilt.remove(this.ring); this.ring.material.dispose(); } this.bumper = bumper; this.tilt.add((this.ring = makeBumper(bumper, this.u, q))); }
    this.mats = [this.own?.rigid, this.own?.swim, this.ring.material].filter(Boolean); const faded = !!this.rigid.defines.FADE; for (const m of this.mats) if (!!m.defines.FADE !== faded) { if (faded) m.defines.FADE = 1; else delete m.defines.FADE; m.needsUpdate = true; }
  }
  // The player's cart stands out: a stronger rim of light and slightly paler colours.
  setPlayer(on) { this.mine = on; this.rim.value = on ? 0.9 : 0.35; this.u.uPale.value = on ? 0.04 : 0; for (const o of this.parts) o.userData.noCast = !on && DETAIL.k < 1 && !CASTS.includes(o.userData.k); }
  // A short act: 'throw', 'land', 'bump' (side -1 or 1), 'trick', 'gold', 'hit'. Silent once the race tells its events itself.
  poke(kind, side = 0) { if (!this.told) this.moves.play(kind, { side: side < 0 ? -1 : 1, power: 1 }); }
  // Every event of the race, for every driver: the drivers react to what they do and to what is done to them.
  event(e, r) {
    this.told = true; this.moves.event(e, r);
    // for carts that take part in their own skill: seconds since each tap (see `flow`)
    if (e.r && e.r.i === r.i) { if (e.type === 'ability') { this.cast = 0; this.paid = 9; } else if (e.type === 'skillend' && (e.n ?? 0) >= 0) this.paid = 0; else if (e.type === 'pound') this.pound = e.perfect ? 1.5 : 1; }
  }
  // Fewer triangles when the eye is far away.
  detail() { const e = this.root.matrixWorld.elements, c = U.uEye.value, d = hypot(e[12] - c.x, e[13] - c.y, e[14] - c.z), w = this.mine || DETAIL.k >= 1 ? 48 : 27, far = d > (this.isFar ? w * 0.88 : w); if (far === this.isFar) return; this.isFar = far; const G = far ? this.geo.far : this.geo.near; for (const o of this.parts) if (G[o.userData.k]) o.geometry = G[o.userData.k]; this.rig.setLod(far); }
  update(t, dt, r) {
    this.detail(); this.steer = damp(this.steer, r.steer, 10, dt); this.wheels.rotation.x -= (r.v * dt) / REAR.r; for (const f of this.front) { f.w.rotation.x -= (r.v * dt) / FRONT.r; f.g.rotation.y = -this.steer * 0.42; }
    this.spinA = r.spin > 0 ? this.spinA + r.spinDir * dt * 13 * min(1, r.spin * 1.4 + 0.25) : damp(this.spinA, Math.round(this.spinA / TAU) * TAU, 12, dt);
    this.trickA = r.trick > 0 ? (1 - r.trick / 0.6) * TAU : 0;
    this.roll = damp(this.roll, -r.steer * 0.13 - r.slipA * 0.3, 9, dt); this.pitch = damp(this.pitch, clamp(-(r.boosting || r.turbo > 0 ? -0.07 : 0) + (r.air ? clamp(r.vh * 0.018, -0.25, 0.25) : 0), -0.3, 0.3), 7, dt);
    this.squash = damp(this.squash, 1, 9, dt); const L = this.tilt;
    L.rotation.set(this.pitch, -(r.psi * 0.9 + r.slipA) + this.spinA + (r.confuse > 0 ? sin(t * 9) * 0.22 : 0), this.roll + this.trickA * (r.slipA < 0 ? -1 : 1), 'YXZ');
    L.position.y = this.trickA ? 1.2 * sin((this.trickA / TAU) * PI) : 0; L.scale.set(r.scale * (2 - this.squash), r.scale * this.squash, r.scale);
    if (r.shove > 0) { const k = sin((1 - r.shove / 0.28) * PI) * r.shoveDir; L.rotation.z -= k * 0.55; L.rotation.y -= k * 0.3; L.position.y += abs(k) * 0.6; } // the lunge: up on two wheels
    if (r.wob > 0) { const k = min(1, r.wob / 0.3); L.rotation.z += sin(t * 23) * 0.15 * k; L.rotation.y += sin(t * 15) * 0.13 * k; } // bumped: still driving, only just
    this.act(t, dt, r); this.flow(t, dt, r); this.skill(t, dt, r);
  }
  // Skill poses and shapes: great wings, horn, wave ride, raised neck, stone kettle, and the carried or flung rider.
  skill(t, dt, r) {
    const id = this.char.id, on = (r.act || 0) > 0, L = this.tilt;
    if (r.held) { L.rotation.z += Math.sin(t * 19) * 0.55; L.rotation.x += Math.sin(t * 13 + 1) * 0.4; }
    if (r.flung > 0) { L.rotation.x -= r.flung * 9; L.rotation.z += r.flung * 5; }
    if (r.surf > 0 && id === 'koi') { L.rotation.x += 0.1 + Math.sin(t * 5) * 0.05; L.rotation.z -= r.steer * 0.3; L.position.y += Math.sin(t * 6.5) * 0.18; }
    if (on && id === 'dragon' && !(r.breath > 0)) L.rotation.x += Math.min(1, (r.actT || 0) * 3) * 0.2;
    if (r.breath > 0) L.rotation.x -= 0.07;
    const want = id === 'crane' ? on || r.dive > 0 : id === 'beetle' ? on || r.horn > 0 : id === 'tanuki' ? r.stone > 0 : !!MORE[id]?.want?.(r, this);
    this.grow = damp(this.grow || 0, want ? 1 : 0, want ? 14 : 9, dt); const k = this.grow;
    if (!this.shapes) { const make = SKILL[id] || MORE[id]?.skill; if (!want || !make) return; this.shapes = (once[id] ||= make()).map((d) => { const q = new THREE.Mesh(d.g, this.rigid); q.position.set(...d.p); q.userData.s = d.s; q.castShadow = q.receiveShadow = true; L.add(q); return q; }); }
    const show = k > 0.03; for (const q of this.shapes) { q.visible = show; if (show) q.scale.setScalar(k); }
    if (id === 'crane' && show) { const dive = r.dive > 0; for (const q of this.shapes) { const s = q.userData.s; q.rotation.z = s * (dive ? 0.85 : 0.08 + Math.sin(t * 7) * 0.22); q.rotation.y = s * (dive ? -0.6 : 0); } if (dive) L.rotation.x -= 0.45; }
    if (id === 'tanuki') { this.beast.visible = this.wheels.visible = !show; if (this.ring) this.ring.visible = !show; for (const f of this.front) f.g.visible = !show; if (show) this.shapes[0].rotation.y = Math.sin(t * 9) * 0.12; }
  }
  // The other carts in the same scene group: rivals to look at.
  peers(r) { this.root.userData.r = r; const G = this.gang; G.length = 0; if (r.d === undefined || !this.root.parent) return NOBODY; for (const o of this.root.parent.children) { const q = o.userData.r; if (q && q !== r && o.visible) G.push(q); } return G; }
  // The driver: acts, hands on the wheel, face. In the menus they look at the camera.
  act(t, dt, r) {
    const m = this.moves; m.others = this.peers(r); if (r.d === undefined) { m.camera = this.eye; this.rider.worldToLocal(this.eye.copy(U.uEye.value)); }
    if (!this.told) { const on = (r.act || 0) > 0; if (on !== !!this.skilled) { this.skilled = on; if (r.d !== undefined) m.play(on ? 'skill_start' : 'skill_end', { side: 1 }); } }
    m.update(t, dt, r); this.hold.rotation.set(WHEEL.tilt, 0, 0); this.hold.rotateZ(-this.rig.turn); waveFlag(this, dt);
  }
  // What moves by itself: tail, wings, blinking, breath, scarf. Numbers only, no new objects.
  flow(t, dt, r) {
    const id = this.art, v = clamp(r.v / 60, 0, 1.3), B = this.beast, s = this.swim.uniforms, f = this.flaps; this.side = damp(this.side, -r.steer * 0.9 - (r.slipA || 0) * 1.6, 3.5, dt); this.wind += dt * (5 + v * 9); this.ph += dt * (5 + v * 9);
    const S = s.uSwim.value, D = s.uBend.value; S.x = this.ph * (id === 'koi' ? 1.1 : 0.7); S.y = id === 'koi' ? 0.3 : id === 'crane' ? 0.04 : 0.12; S.z = 0.04 + v * 0.03; D.x = this.side * 0.55; D.y = -v * 0.1 + sin(t * 2.1 + this.seed) * 0.03;
    const w = this.cloth.uniforms.uSilk.value; w.x = this.side; w.y = v; w.z = this.wind; B.position.y = sin(this.ph * 1.3) * 0.012 * (1 + v * 2);
    const b = (t * 0.31 + this.seed * 0.37) % 1.3; this.u.uBlink.value = r.spin > 0 ? 0.55 : max(0, 1 - abs(b - 0.05) * 26); this.u.uLook.value.set(clamp(this.pose.look * 0.5, -1, 1), 0);
    this.cast += dt; this.paid += dt; this.open = damp(this.open, r.air || r.soar > 0 ? 1 : r.turbo > 0 ? 0.6 : 0, 6, dt); const o = min(1.3, this.open + this.moves.wing); // the driver's acts open the wings too
    if (id === 'crane') { const a = 0.06 + o * 0.34 + sin(this.ph * (0.8 + o)) * (0.035 + o * 0.16), c = r.steer * 0.1; f[0].rotation.set(0, o * -0.35, -a + c); f[1].rotation.set(0, o * 0.35, a + c); }
    else if (id === 'beetle') { const a = o * 0.42 + sin(t * 60) * 0.02 * o; f[0].rotation.set(-a * 0.35, -a * 0.6, -a * 0.5); f[1].rotation.set(-a * 0.35, a * 0.6, a * 0.5); }
    else if (id === 'koi') { const a = sin(this.ph * 0.8) * 0.16; f[0].rotation.set(0, a * 0.6 - this.steer * 0.25, -0.1 - o * 0.5 + a); f[1].rotation.set(0, -a * 0.6 - this.steer * 0.25, 0.1 + o * 0.5 - a); }
    else MORE[id]?.flow?.(this, t, o, r, dt);
  }
  dispose() { this.rig.dispose(); for (const m of [this.rigid, this.swim, this.cloth]) { m.dispose(); m.depth?.dispose(); } }
}
export function demo(ctx) { return shown(ctx); }

/* ---------- bench ---------- */
async function shown({ scene, q, print, updates }) {
  const { shapesReady } = await import('./look/shape.js'), { adopt, setPrint, setTier } = await import('./look/materials.js'), { ROSTER } = await import('./roster.js'); await shapesReady; setTier(q); setPrint(print); DETAIL.k = [0.5, 0.7, 1][q]; const only = globalThis.ONLY;
  scene.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x6d6a78, roughness: 0.9 })), { receiveShadow: true })); const views = [], r = { v: 45, steer: 0.25, slipA: 0, psi: 0, scale: 1, spin: 0, spinDir: 1, confuse: 0, turbo: 0, trick: 0, vh: 0, air: false, drift: 0 };
  ROSTER.forEach((c, i) => { const m = new RacerModel(c), x = (i - 2.5) * 9; for (const a of [m.rigid, m.swim, m.cloth, m.fur]) adopt(a); m.root.position.x = x; m.setPlayer(i % 2 === 0); scene.add(m.root); updates.push((dt, t, cam) => { U.uEye.value.copy(cam.position); m.root.updateMatrixWorld(); for (let k = 0; k < 20; k++) m.update(t + k / 60, 1 / 60, r); });
    views.push({ name: c.id + '-b', pos: [x + 2.2, 6.2, 10.5], at: [x, 1.7, 0], fov: 34 }, { name: c.id + '-f', pos: [x - 6.2, 3.6, -8.8], at: [x, 1.8, 0], fov: 34 }); });
  views.push({ name: 'zoom', pos: [4.5 - 5, 1.6, -7], at: [4.5 - 0.4, 0.9, -2.2], fov: 22 }, { name: 'side', pos: [22.5 + 10, 2.6, 2.5], at: [22.5, 2, 0], fov: 32 }, { name: 'all', pos: [0, 9, 34], at: [0, 1.5, 0], fov: 44 }, { name: 'far', pos: [0, 16, 60], at: [0, 1.5, 0], fov: 26 }); console.warn(JSON.stringify(bake)); return views;
}
