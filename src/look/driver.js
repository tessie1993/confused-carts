// The six drivers: one smooth skinned mesh each on a shared skeleton. Origin is the seat, forward -z, metres.
// The rest pose sits with both hands on the wheel. No bone has a turn of its own at rest, so a rotation means the same on every driver:
// x below 0 leans forward and opens the jaw, y above 0 turns to the driver's left (-x), z above 0 tips to the left.
import * as THREE from 'three';
import { U } from '../print.js';
import { TAU } from '../core.js';
import drivers2 from './drivers2.js';
import drivers3 from './drivers3.js';
import { Field, PAT, Shape, coat, curve, lighter, outline, palette, place } from './shape.js';

const V = THREE.Vector3, PI = Math.PI, BOTH = [-1, 1], { sin, cos, abs, max, min, hypot, exp } = Math;
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'crestL', 'crestR', 'hat', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'tail1', 'tail2', 'tail3'];
const UP = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', crestL: 'head', crestR: 'head', hat: 'head', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR', tail1: 'hips', tail2: 'tail1', tail3: 'tail2' };
const NO = Object.fromEntries(BONES.map((b, i) => [b, i]));
// The steering wheel in seat space: middle, tilt about x, radius of the rim, angle of the hands from the top. The cart draws it, the hands hold it.
export const WHEEL = { p: [0, 0.79, -0.86], tilt: -0.62, r: 0.37, hold: 0.95 };
// Place on the rim at angle a (from the top, right is above 0) while the wheel is turned by `turn` (right is above 0).
export function rim(a, out = new V()) { const y = cos(a) * WHEEL.r; return out.set(sin(a) * WHEEL.r + WHEEL.p[0], WHEEL.p[1] + y * cos(WHEEL.tilt), WHEEL.p[2] + y * sin(WHEEL.tilt)); }

/* ---------- palette ---------- */
const [GOLD, LAC, LAC2, ROBE, ROBE2, SASH, CORD, FUR, FUR2, FUR3, GLOVE, BOOT, EYE, LID, BROW, MOUTH, TONGUE, TOOTH, NOSE, HORN, HAIR, BAG, BAG2, MARK] = Array.from({ length: 24 }, (_, i) => i);
const lac = (c, o) => ({ c, r: 0.32, k: 1, f: -0.02, ...o }), fur = (c, o) => ({ c, r: 0.88, pat: PAT.fur, f: 9, sheen: 0.8, ...o }), cloth = (c, o) => ({ c, r: 0.8, pat: PAT.cloth, f: 17, sheen: 0.7, ...o }), skin = (c, o) => ({ c, r: 0.4, k: 0.8, ...o });
const CREAM = 0xfff0d2, RED = 0xdf2a1c;
const BASE = {
  [GOLD]: { c: 0xffb52e, r: 0.26, m: 1, k: 0.35 }, [LAC]: lac(RED), [LAC2]: lac(0x23243a), [ROBE]: cloth(0x2c3558), [ROBE2]: cloth(CREAM), [SASH]: cloth(RED), [CORD]: { c: CREAM, r: 0.6, pat: PAT.cloth, f: 14, sheen: 0.4 }, [FUR]: fur(0xd9cfc0), [FUR2]: fur(0xfff0d6), [FUR3]: fur(0x33202a),
  [GLOVE]: { c: 0x2a2230, r: 0.6, k: 0.2, sheen: 0.5 }, [BOOT]: { c: 0x2a2230, r: 0.55, k: 0.25, sheen: 0.4 }, [EYE]: { c: 0x3a1c10, r: 0.1, k: 1, pat: PAT.eye }, [LID]: fur(0xd9cfc0), [BROW]: { c: 0x2a1a1c, r: 0.8, pat: PAT.brow, sheen: 0.5 }, [MOUTH]: { c: 0x3c0a12, r: 0.6, k: 0.2 }, [TONGUE]: { c: 0xf0707a, r: 0.35, k: 0.8 }, [TOOTH]: { c: 0xfffaf0, r: 0.2, k: 1, pat: PAT.tooth },
  [NOSE]: { c: 0x17131c, r: 0.25, k: 0.9 }, [HORN]: { c: 0xffc04a, r: 0.32, m: 0.9, k: 0.6 }, [HAIR]: fur(RED, { f: 11, sheen: 1 }), [BAG]: { c: 0xb87a44, r: 0.6, k: 0.2 }, [BAG2]: { c: CREAM, r: 0.7 }, [MARK]: fur(RED),
};

/* ---------- soft shapes that know their bones ---------- */
// A tag is a bone name, or a list of [name, share].
const tagOf = (b, s) => (typeof b === 'string' ? [[NO[b + (s ? (s < 0 ? 'L' : 'R') : '')], 1]] : b.map(([n, k]) => [NO[n + (s && NO[n] === undefined ? (s < 0 ? 'L' : 'R') : '')], k]));
class Flesh extends Field {
  constructor(sym = true, soft = 0.055) { super(sym); this.tag = [[0, 1]]; this.soft = soft; }
  on(b, s) { this.tag = tagOf(b, s); return this; }
  put(...a) { super.put(...a); this.L[this.L.length - 1].tag = this.tag; return this; }
  // tapered rope whose tag changes along the way
  rope(m, pts, rad, n, tag, o = {}, s = 0) { const c = curve(pts), f = typeof rad === 'function' ? rad : () => rad; let a = c(0); for (let i = 0; i < n; i++) { const b = c((i + 1) / n); this.on(tag((i + 0.5) / n), s).cone(m, a.toArray(), b.toArray(), f(i / n), f((i + 1) / n), { ...o, k: i ? (o.kk ?? 0.05) : o.k }); a = b; } return this; }
  // bone shares at a place: near shapes pull, far ones do not
  shares(x, y, z, W) {
    W.fill(0); let m = 1e9; const L = this.L, D = (this.D ||= []); for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.op) { D[i] = 1e9; continue; } D[i] = q.away(x, y, z); if (D[i] < m) m = D[i]; }
    for (let i = 0; i < L.length; i++) { const e = (D[i] - m) / this.soft; if (e > 7) continue; const w = exp(-e); for (const [b, k] of L[i].tag) if (w * k > W[b]) W[b] = w * k; } return W;
  }
}
const along = (names) => (t) => { const v = Math.min(0.9999, max(0, t)) * names.length - 0.5, i = Math.floor(v), f = v - i; return i < 0 ? names[0] : i >= names.length - 1 ? names[names.length - 1] : [[names[i], 1 - f], [names[i + 1], f]]; };

/* ---------- the collector with weights ---------- */
const ALL = new Float32Array(BONES.length), four = [0, 0, 0, 0], share = [0, 0, 0, 0];
function top4(W) { let s = 0; for (let j = 0; j < 4; j++) { let b = 0, w = -1; for (let i = 0; i < W.length; i++) if (W[i] > w) { w = W[i]; b = i; } four[j] = w > 0 ? b : 0; share[j] = max(0, w); W[b] = -1; } for (let j = 0; j < 4; j++) { if (share[j] < share[0] * 0.04) share[j] = 0; s += share[j]; } for (let j = 0; j < 4; j++) share[j] /= s; }
export class Body extends Shape {
  constructor(k) { super(k); this.J = []; this.W = []; this.tag = [[0, 1]]; this.like = null; this.org = [0, 0, 0]; }
  // what follows hangs rigidly on a bone; org moves it there. A field as `like` gives cloth the weights of the body under it.
  on(b, s, org) { this.tag = b instanceof Flesh ? null : tagOf(b, s); this.like = b instanceof Flesh ? b : null; this.org = org || [0, 0, 0]; return this; }
  push(x, y, z, ...a) { const o = this.org; super.push(x + o[0], y + o[1], z + o[2], ...a); if (this.like) { top4(this.like.shares(x, y, z, ALL)); for (let j = 0; j < 4; j++) { this.J.push(four[j]); this.W.push(share[j]); } } else for (let j = 0; j < 4; j++) { const t = this.tag[j]; this.J.push(t ? t[0] : 0); this.W.push(t ? t[1] : 0); } }
  field(F, h, tris, uv, org) { this.on(F, 0, org); return super.field(F, h, tris, uv); }
  build() { const g = super.build(), n = this.J.length, W = new Uint8Array(n); for (let i = 0; i < n; i += 4) { let s = 0; for (let j = 1; j < 4; j++) s += W[i + j] = Math.round(this.W[i + j] * 255); W[i] = 255 - s; } g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.J), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); return g; }
}
// a frame from three axes
const frame = (x, y, z, p) => new THREE.Matrix4().makeBasis(x, y, z).setPosition(p), v3 = (a) => new V(...a);
const uvUp = (x, y, z) => [Math.atan2(x, z) * 0.7, -y], uvHead = (x, y, z) => [Math.atan2(x, y + 0.3) * 0.7, z];
// Where a ray first meets a field: a frame whose -z looks out of the surface.
function stick(F, o, d, sink = 0, roll = 0) { // o: start, d: way of the ray; far away for a front view, close to skip a snout
  const p = v3(o), k = v3(d).normalize(), e = 0.01; let n = null; for (let i = 0; i < 60 && p.z < 0.1; i++) { const e = F.eval(p.x, p.y, p.z); if (e < 0.002) { n = 1; break; } p.addScaledVector(k, min(e, 0.3)); }
  const slope = () => new V(F.eval(p.x + e, p.y, p.z) - F.eval(p.x - e, p.y, p.z), F.eval(p.x, p.y + e, p.z) - F.eval(p.x, p.y - e, p.z), F.eval(p.x, p.y, p.z + e) - F.eval(p.x, p.y, p.z - e)).normalize(); if (!n) { p.set(o[0], o[1], -0.12); for (let i = 0; i < 6; i++) p.addScaledVector(slope(), -F.eval(p.x, p.y, p.z)); } // missed: the nearest place
  n = slope(); const z = n.clone().negate(), x = new V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p.addScaledVector(n, -sink)).multiply(new THREE.Matrix4().makeRotationZ(roll)); }

/* ---------- the skeleton ---------- */
// Joints of the right side in seat space; the left side is their mirror.
const JOINTS = {
  hips: [0, 0.22, 0.12], spine: [0, 0.48, 0.13], chest: [0, 0.8, 0.12], neck: [0, 1.16, 0.08], head: [0, 1.4, 0.06], jaw: [0, 1.5, -0.12], crest: [0.4, 1.95, 0.05], hat: [0, 2.05, 0],
  arm: [0.36, 1.02, 0.08], fore: [0.68, 0.78, -0.3], leg: [0.2, 0.2, -0.04], shin: [0.42, 0.58, -0.52], foot: [0.37, 0.36, -0.94], tail1: [0, 0.25, 0.4], tail2: [0.3, 0.6, 0.68], tail3: [0.5, 1.05, 0.75],
};
const N0 = new V(0, -sin(WHEEL.tilt), cos(WHEEL.tilt)); // out of the wheel, toward the driver
function joints(o = {}) {
  const j = { ...JOINTS, ...o }, P = {}; for (const b in j) { if (['crest', 'arm', 'fore', 'hand', 'leg', 'shin', 'foot'].includes(b)) for (const s of BOTH) P[b + (s < 0 ? 'L' : 'R')] = [s * j[b][0], j[b][1], j[b][2]]; else P[b] = j[b]; }
  for (const s of BOTH) { const G = rim(s * WHEEL.hold), e = v3(P[s < 0 ? 'foreL' : 'foreR']), w = G.clone().addScaledVector(N0, 0.13); w.addScaledVector(e.sub(w).normalize(), 0.12); P[s < 0 ? 'handL' : 'handR'] = w.toArray(); } return P;
}

/* ---------- parts everybody has ---------- */
const side = (P, b, s) => P[b + (s < 0 ? 'L' : 'R')];
// A gloved fist closed round the rim: palm, three fingers over the front, thumb inside. z: size
function fist(F, m, s, z = 1) {
  const a = s * WHEEL.hold, G = rim(a), Y = new V(0, cos(WHEEL.tilt), sin(WHEEL.tilt)), r = new V(sin(a), 0, 0).addScaledVector(Y, cos(a)), t = new V(cos(a), 0, 0).addScaledVector(Y, -sin(a)).multiplyScalar(-s), at = (T, R, N) => G.clone().addScaledVector(t, T * z).addScaledVector(r, R * z).addScaledVector(N0, N * z).toArray(); // t runs up along the rim toward the top
  F.on('hand', s); F.ell(m, [0, 0, 0], 1, { M: frame(t, r, N0, G.clone().addScaledVector(N0, 0.115 * z).addScaledVector(r, 0.02 * z)).scale(new V(0.145 * z, 0.13 * z, 0.09 * z)), k: 0.04 });
  for (let i = 0; i < 3; i++) { const T = -0.095 + i * 0.09, e = i === 1 ? 0.012 : 0; F.chain(m, [at(T, 0.07, 0.12), at(T, 0.135 + e, 0.03), at(T, 0.115 + e, -0.075), at(T, 0.02, -0.105)], (q) => (0.056 - q * 0.008) * z, 4, { k: 0.03, kk: 0.012 }); }
  F.chain(m, [at(0.07, -0.05, 0.13), at(0.15, -0.115, 0.06), at(0.13, -0.09, -0.05)], (q) => (0.058 - q * 0.012) * z, 3, { k: 0.04, kk: 0.012 });
}
function foot(F, m, P, s, z = 1, o = {}) { const a = side(P, 'foot', s), up = o.up ?? 0.5; F.on('foot', s).cone(m, a, [a[0] + s * 0.02, a[1] - 0.02 + up * 0.1, a[2] - 0.14 * z], 0.13 * z, 0.125 * z, { k: 0.05 }).ell(m, [a[0] + s * 0.05, a[1] + 0.02 + up * 0.2 * z, a[2] - 0.27 * z], [0.15 * z, 0.13 * z, 0.17 * z], { k: 0.08, r: [up * 1.1, -s * 0.2, 0] }); }
// limbs as ropes of cones. Forearms are meshed on their own: they touch knees and belly at rest and must not weld to them; the ball at the elbow hides the joint
function limbs(F, P, o = {}) {
  const { arm = [0.16, 0.13, 0.105], leg = [0.19, 0.145, 0.11], sleeve = ROBE, fore = sleeve, trews = ROBE, shin = trews } = o;
  for (const s of BOTH) { const A = side(P, 'arm', s), E = side(P, 'fore', s), H = side(P, 'hand', s), L = side(P, 'leg', s), K = side(P, 'shin', s), T = side(P, 'foot', s);
    F.on('arm', s).cone(sleeve, A, E, arm[0], arm[1], { k: 0.12 }); const X = new Flesh(false); (F.apart ||= []).push(X); X.on('fore', s).cone(fore, E, H, arm[1] * (fore === sleeve ? 1.02 : 0.95), arm[2]); F.on('leg', s).cone(trews, L, K, leg[0], leg[1], { k: 0.09 }).on('shin', s).cone(shin, K, T, leg[1], leg[2], { k: 0.05 }); }
}
const eyes = (S, F, x, y, r, o = {}) => BOTH.forEach((s) => { const z = o.from ?? -4, k = (o.in ?? 0) * (-0.3 - z); S.eye(r, r * (o.tall || 1.18), r * (o.dome || 0.5), [EYE, LID, () => -1], stick(F, [s * (x - k), y, z], [s * (o.in ?? 0), 0, 1], r * (o.sink ?? 0.12), s * (o.roll || 0)).multiply(new THREE.Matrix4().makeScale(s, 1, 1)), 18, 5); });
// brows sit just out of the surface above the eyes; pts on the right side, z is found by a ray
function brows(S, F, pts, rad, o = {}) { for (const s of BOTH) { const q = pts.map(([x, y]) => { const m = stick(F, [s * x, y, o.from ?? -4], [0, 0, 1], -(o.out ?? 0.03)); return [m.elements[12], m.elements[13], m.elements[14]]; }); S.tube(q, rad, BROW, { flat: o.flat ?? 0.6, up: [0, 0, 1] }, 8, 8); } }
// The mouth is a flat cut into the snout: y on the seam at depth z, tz how much it climbs to the back, zc where it ends, hx half its width.
// The jaw is the piece that was cut out, so a shut mouth leaves nothing but the painted line.
const seam = (m, z) => m.y + m.tz * (z - m.z), GAP = 0.01;
const slab = (m, up, L, zc) => { const a = Math.atan(m.tz), n = [0, cos(a), -sin(a)], d = up ? 0.5 + GAP : -0.5, z = zc - L; return { p: [0, seam(m, z) + n[1] * d, z + n[2] * d], r: [-a, 0, 0] }; };
function mouthUp(F, m) { const c = slab(m, false, 1, m.zc), L = F.L.filter((q) => !q.op), deep = (x, y, z) => -F.eval(x, y, z, L); F.on('head').box(MOUTH, c.p, [m.hx || 1.4, 0.5, 1], 0.03, { r: c.r, cut: 1, k: 0.004 }); F.paint(MOUTH, (x, y, z) => max(y - seam(m, z) - 0.008, z - m.zc - 0.02, abs(x) - (m.hx || 9) - 0.02, 0.03 - deep(x, y, z))); }
function jawOf(C, m) {
  const J = new Flesh(true, 0.05); if (m.hx) { C.skull(J); J.L = J.L.filter((q) => q.tag.length === 1 && q.tag[0][0] === NO.head); for (const q of J.L) q.tag = [[NO.jaw, 1]]; } C.chin?.(J); const L = J.L.filter((q) => !q.op), c = slab(m, true, 1.2, m.zc + 1); J.on('jaw').box(MOUTH, c.p, [1.4, 0.5, 1.2], 0.01, { r: c.r, cut: 1, k: 0.004 });
  if (m.hx) { J.box(MOUTH, [0, 0, m.zc + 1.004], [1.4, 1.4, 1], 0.01, { cut: 1, k: 0.004 }); for (const s of BOTH) J.box(MOUTH, [s * (m.hx + 0.996), 0, 0], [1, 1.4, 1.4], 0.01, { cut: 1, k: 0.004 }); }
  if (m.bowl) { const z = m.zc - m.bowl[1] * 0.9; J.ell(MOUTH, [0, seam(m, z), z], [m.bowl[0], 0.085, m.bowl[1]], { cut: 1, k: 0.01 }); } // hollow behind the lower lip
  J.paint(MOUTH, (x, y, z) => max(seam(m, z) - GAP - 0.01 - y, 0.03 + J.eval(x, y, z, L))).paint(MOUTH, (x, y, z) => (m.bowl ? hypot(x / m.bowl[0], (y - seam(m, z)) / 0.085, (z - m.zc + m.bowl[1] * 0.9) / m.bowl[1]) - 1.12 : 1)); return J;
}

/* ---------- characters ---------- */
// How to add a driver: add a sheet to WHO under the id of the roster; everything else (skin, face, far model, shadow, moves, cart seat) follows from it.
// 1 J: own joints (right side and middle; what is left out comes from JOINTS). Proportions first: node test/moves-soft.mjs shows them in a second.
// 2 look: colours and surfaces by palette slot (cloth, lac, fur, skin above; the rest falls back to BASE). ROBE, LAC, GLOVE ... are only names.
// 3 trunk(F, P): soft body, rounded shapes tagged with bones: F.on('chest').ell(...); limbs() and foot() do arms and legs, bake() the gloves.
// 4 skull(F): head in head space (head = its middle in seat space). mouth: seam height y at depth z, climb tz, end zc, half width hx, bowl; mouthUp and jawOf cut it, chin(F) adds to the jaw.
//   flat: 1 for a mouth without a cut: the sheet lays its own on the skin and gives the lower edge to the jaw bone (Kasa).
//   blank: -1 or 1, the side of an eye without an iris. jaw: widest turn. brow: [x, y, z, reach] of the right brow. calm: face at rest. Thin things that must not weld get their own Flesh and S.field.
// 5 more(S, F, P, B, J): dress and details, S.on(bone, side, origin): eyes, brows, collar, belt, bow, sode (shoulder plates), cuffs, plume (feather, fin, petal), crest, plus everything Shape can do.
//   S.on(B) instead of a bone gives cloth the weights of the body under it. 6 tail(F, P, S): a rope over tail1 to tail3.
// Check: node test/moves-clip.mjs (hands in heads), node test/drivers-look.mjs (real pictures); aim for 10000 to 14000 triangles before thinning, under 200 ms.
const MAN = (id) => ({
  J: {}, head: [0, 1.72, 0], mouth: { y: -0.2, tz: 0.3, z: -0.55, zc: -0.3, x: 0.4, w: 0.012 }, jaw: 0.5, brow: [0.24, 0.2, -0.5, 0.09],
  trunk(F, P) { F.on('hips').ell(ROBE, [0, 0.24, 0.1], [0.34, 0.25, 0.3]).on('spine').ell(LAC, [0, 0.55, 0.12], [0.34, 0.3, 0.27], { k: 0.12 }).on('chest').ell(LAC, [0, 0.88, 0.1], [0.38, 0.26, 0.27], { k: 0.12 }).on([['chest', 0.5], ['neck', 0.5]]).cone(ROBE, [0, 1.0, 0.08], [0, 1.2, 0.07], 0.2, 0.16, { k: 0.08 }); limbs(F, P); for (const s of BOTH) foot(F, BOOT, P, s); },
  skull(F) { F.on('neck').cone(FUR, [0, -0.6, 0.08], [0, -0.35, 0.05], 0.16, 0.16).on('head').ell(FUR, [0, 0, 0], [0.5, 0.46, 0.48], { k: 0.1 }).ell(FUR2, [0, -0.16, -0.42], [0.24, 0.2, 0.26], { k: 0.12 }); F.both((s) => F.on('crest', s).cone(FUR, [s * 0.3, 0.3, 0.03], [s * 0.44, 0.7, 0.05], 0.16, 0.05, { k: 0.06, flat: 0.5 })); },
  chin(F) { F.on('jaw').ell(FUR2, [0, -0.2, -0.38], [0.23, 0.16, 0.26]); },
  more(S, F) { eyes(S.on('head', 0, this.head), F, 0.23, 0.0, 0.14); brows(S, F, [[0.12, 0.19], [0.24, 0.24], [0.36, 0.2]], (t) => 0.035 + 0.01 * sin(t * PI)); S.on('jaw', 0, this.head).ball([0.1, 0.03, 0.15], TONGUE, { p: [0, -0.2, -0.4], r: [-0.29, 0, 0] }); },
  tail(F, P) { F.rope(FUR, [[0, 0.25, 0.32], P.tail2, P.tail3, [0.5, 1.5, 0.7]], (t) => 0.08 + 0.1 * sin(t * PI), 8, along(['tail1', 'tail2', 'tail3'])); },
  look: {},
});
/* ---------- samurai dress ---------- */
const ringAt = (a, b, d) => { const y = v3(b).sub(v3(a)).normalize(), x = new V(0, 0, 1).cross(y).normalize(); return frame(x, y, x.clone().cross(y), v3(a).lerp(v3(b), d)); }; // y along a limb, z near the world's z
// hanging shoulder plates laced with cords
function sode(S, P, o = {}) { const { m = LAC, w = 0.2, h = 0.13, n = 3, out = 0.17, up = 0.13, tilt = 0.5, cord = CORD } = o; for (const s of BOTH) { const A = side(P, 'arm', s); S.on('arm', s, A); for (let i = 0; i < n; i++) { const M = place({ p: [s * (out + i * 0.055), up - i * h * 1.05, 0.0], r: [0, s * PI / 2, 0] }).multiply(place({ r: [-tilt + i * 0.12, 0, 0] })); S.plate([[-w, -h * 0.62], [w, -h * 0.62], [w * 0.94, h * 0.62], [-w * 0.94, h * 0.62]], 0.05, [m, GOLD, (x, y) => -h * 0.36 - y], { M, bend: (q) => { q.z -= q.x * q.x * 1.3; } }); if (cord >= 0 && i) for (const x of [-0.5, 0, 0.5]) S.ball([0.022, h * 0.42, 0.018], cord, { M: M.clone().multiply(place({ p: [x * w * 1.3, h * 0.5, 0.035 - (x * w * 1.3) ** 2 * 1.3] })) }, 6, 4); } } }
// crossed collar of a robe: a flat band from the nape over the shoulders to the sash
// A band of cloth that lies on the trunk: rough points are enough, every place of the curve is moved to `out` above the skin.
const TRUNK = [0, 1, 2, 3], core = (B) => (B.core ||= Object.assign(new Flesh(), { L: B.L.filter((q) => q.tag.every(([b]) => TRUNK.includes(b))) })); // the body without arms and legs
function lay(F, p, out) { const e = 0.01; for (let i = 0; i < 6; i++) { const d = F.eval(...p), g = [0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] += e; b[k] -= e; return F.eval(...a) - F.eval(...b); }), l = hypot(...g) || 1; p = p.map((c, k) => c + (g[k] / l) * (out - d)); } return p; }
function strap(S, B, pts, r, m, out = 0.012, n = 12, o = {}) { const c = curve(pts), F = core(B); S.on(B).tube(Array.from({ length: n + 1 }, (_, i) => lay(F, c(i / n).toArray(), out)), r, m, { flat: 0.55, up: [0, 0.6, -1], ...o }, 8, n + 2); }
function collar(S, B, y, r, z0, front, m = ROBE2, o = {}) { for (const s of BOTH) strap(S, B, [[0, y + 0.03, z0 + r * 1.2], [s * r * 0.9, y + 0.04, z0 + r * 0.45], [s * r * 0.95, y - 0.03, z0 - r * 0.8], [s * r * 0.4, y - 0.2, front - 0.1], [-s * r * 0.45, y - 0.4, front - 0.1]], o.r || 0.055, m, s < 0 ? 0.01 : 0.024, 14); S.on(B); }
function belt(S, B, y, rx, rz, z, h = 0.09, m = SASH) { S.on(B); S.lathe(outline([[0.94, -h], [1.03, -h, 0.03], [1.05, h, 0.03], [0.94, h]], 0.03, 2, false), m, { p: [0, y, z], s: [rx, 1, rz] }, 28); }
function bow(S, tag, p, z = 1, m = SASH) { S.on(tag, 0, p); for (const s of BOTH) { S.petal(0.26 * z, 0.2 * z, 0.1 * z, m, { r: [0.3, 0, -s * 1.25], tip: 0.8, root: 0.6 }, 8, 6); S.petal(0.36 * z, 0.13 * z, 0.04, m, { p: [s * 0.03, -0.02, 0], r: [0.25, 0, PI + s * 0.35], tip: 0.15, root: 0.2 }, 7, 5); } S.ball([0.075 * z, 0.065 * z, 0.06 * z], m, {}, 10, 7); }
function cuffs(S, P, r0, r1, m, a = 0.35, b = 0.92, o = {}) { for (const s of BOTH) { const E = side(P, 'fore', s), W = side(P, 'hand', s), l = v3(E).distanceTo(v3(W)); S.on('fore', s).lathe(outline([[r0 - 0.07, 0], [r0, 0, 0.02], [r1, l * (b - a), 0.02], [r1 - 0.08, l * (b - a)]], 0.02, 2, false), m, { M: ringAt(E, W, a), ...o }, 18); } }
const plume = (S, m, p, r, l, w, o = {}) => S.petal(l, w, o.d || 0.07, m, { p, r, curl: 0.15, ...o }, 7, 6);
const crest = (S, id, M, r) => { S.lathe(outline([[1.1, -0.12], [1.1, 0.1, 0.06], [0.94, 0.12, 0.04], [0.9, 0.03, 0.02], [0.02, 0.05]], 0.05, 2, false), [GOLD, LAC, (x, y, z) => 0.91 - hypot(x, z)], { M: M.clone().multiply(place({ s: r })).multiply(place({ r: [PI / 2, 0, 0] })) }, 18); };

/* ---------- the six ---------- */
const WHO = {
  // Aiko: long neck, long beak, a parcel she will deliver whatever happens.
  crane: {
    J: { spine: [0, 0.44, 0.13], chest: [0, 0.74, 0.13], neck: [0, 1.02, 0.13], head: [0, 1.93, 0.0], jaw: [0, 1.99, -0.24], crest: [0.12, 2.32, 0.02], hat: [0, 2.34, -0.05], arm: [0.29, 0.94, 0.1], fore: [0.66, 0.84, -0.26], leg: [0.15, 0.2, -0.04], shin: [0.45, 0.76, -0.48], foot: [0.38, 0.36, -0.95], tail1: [0, 0.3, 0.38], tail2: [0, 0.42, 0.62], tail3: [0, 0.5, 0.85] },
    head: [0, 2.08, -0.05], mouth: { y: -0.075, tz: 0.1, z: -0.4, zc: -0.27, x: 0.1, w: 0.009, half: 0.2, end: 0.03, soft: 0.12 }, jaw: 0.42, brow: [0.18, 0.2, -0.2, 0.07], back: [0, 0.8, 0.7], calm: { browL: 0.25, browR: 0.25, smile: 0.35 },
    look: { [ROBE]: cloth(0xd8241a), [ROBE2]: cloth(0xfff3dc), [LAC]: lac(0xfff0d8), [SASH]: cloth(0x26304f), [FUR]: { c: 0xfffaf0, r: 0.75, pat: PAT.feather, f: 5, sheen: 0.45 }, [FUR2]: fur(0xfffaf0), [FUR3]: fur(0x1d1c2c), [GLOVE]: { c: 0x20202f, r: 0.55, k: 0.3, sheen: 0.6 }, [BOOT]: lac(0xd8241a, { f: 0 }), [LID]: fur(0xf3e6d8), [BROW]: { c: 0x1d1c2c, r: 0.8, pat: PAT.brow, sheen: 0.6 }, [HORN]: { c: 0xf0a83a, r: 0.35, k: 0.7 }, [MARK]: fur(0xe02a1c), [BAG]: cloth(0x2f5fa8, { sheen: 0.4 }), [BAG2]: cloth(CREAM), [EYE]: { c: 0x40200e } },
    trunk(F, P) {
      F.on('hips').ell(ROBE2, [0, 0.24, 0.1], [0.27, 0.22, 0.25]).on('spine').ell(ROBE, [0, 0.5, 0.13], [0.22, 0.26, 0.19], { k: 0.1 }).on('chest').ell(ROBE, [0, 0.8, 0.12], [0.29, 0.24, 0.22], { k: 0.1 }).on([['chest', 0.6], ['neck', 0.4]]).cone(ROBE, [0, 0.9, 0.12], [0, 1.03, 0.13], 0.19, 0.14, { k: 0.06 });
      limbs(F, P, { arm: [0.12, 0.13, 0.12], leg: [0.15, 0.062, 0.05], sleeve: ROBE, fore: FUR2, trews: ROBE2, shin: FUR3 }); for (const s of BOTH) { const K = side(P, 'shin', s); F.on([['leg', 0.5], ['shin', 0.5]], s).ell(FUR3, K, 0.082, { k: 0.03 }); foot(F, BOOT, P, s, 0.92); }
    },
    skull(F) { F.rope(FUR2, [[0, -1.12, 0.17], [0, -0.82, 0.25], [0, -0.45, 0.22], [0, -0.08, 0.06]], (t) => 0.135 - t * 0.035, 9, (t) => (t < 0.6 ? 'neck' : [['neck', 1.6 - t], ['head', t - 0.4]]), { kk: 0.03 }); F.on('head').ell(FUR2, [0, 0.02, 0], [0.28, 0.27, 0.32], { k: 0.1 }).ell(HORN, [0, -0.05, -0.24], [0.13, 0.12, 0.12], { k: 0.05 }).cone(HORN, [0, -0.05, -0.28], [0, -0.13, -0.95], 0.115, 0.03, { k: 0.04 }); F.both((s) => F.ell(FUR2, [s * 0.14, -0.05, -0.1], [0.16, 0.16, 0.17], { k: 0.08 }));
      F.paint(FUR3, (x, y, z) => max(y + 0.17 + z * 0.35, z - 0.19 - max(0, -0.35 - y) * 0.05, -1.0 - y, -0.2 - z)).paint(MARK, (x, y, z) => max(hypot(x, z - 0.02) * 0.9 - 0.21, 0.12 - y)); },
    chin(F) { F.on('jaw').cone(HORN, [0, -0.075, -0.24], [0, -0.135, -0.88], 0.1, 0.024).ell(HORN, [0, -0.09, -0.24], [0.11, 0.08, 0.1], { k: 0.04 }); },
    more(S, F, P, B) {
      const H = this.head; eyes(S.on('head', 0, H), F, 0.165, 0.045, 0.125, { tall: 1.25, in: 0.12, dome: 0.6 }); brows(S, F, [[0.09, 0.195], [0.17, 0.235], [0.25, 0.21]], (t) => 0.02 + 0.012 * sin(t * PI)); S.on('jaw', 0, H).ball([0.05, 0.018, 0.2], TONGUE, { p: [0, -0.09, -0.5], r: [-0.1, 0, 0] });
      for (const s of BOTH) { S.on('crest', s, H); for (let i = 0; i < 3; i++) plume(S, i === 1 ? FUR3 : MARK, [s * (0.05 + i * 0.03), 0.24 - i * 0.02, 0.02 + i * 0.07], [0.35 + i * 0.35, 0, -s * (0.12 + i * 0.2)], 0.5 - i * 0.07, 0.13, { curl: 0.35, d: 0.05 }); } S.on('hat', 0, H); plume(S, FUR2, [0, 0.25, -0.06], [0.1, 0, 0], 0.56, 0.13, { curl: 0.45, d: 0.05 });
      collar(S, B, 1.0, 0.17, 0.13, -0.09); belt(S, B, 0.53, 0.235, 0.205, 0.13, 0.085); sode(S, P, { w: 0.15, h: 0.11, n: 3, out: 0.14, up: 0.1 });
      // feathers under the arms: her wings
      for (const s of BOTH) { const E = v3(side(P, 'fore', s)), W = v3(side(P, 'hand', s)), A = v3(side(P, 'arm', s)); for (let i = 0; i < 5; i++) { const t = i / 4, p = E.clone().lerp(W, t * 0.75 - 0.05); S.on('fore', s); plume(S, [FUR, FUR3, (x, y) => y - 0.3 + t * 0.08], p.toArray(), [PI - 0.15 - 0.95 * (1 - t), s * 0.5, -s * (0.75 - t * 0.25)], 0.52 - t * 0.17, 0.17, { curl: 0.12, d: 0.045 }); } for (let i = 0; i < 2; i++) { const p = A.clone().lerp(E, 0.55 + i * 0.35); S.on('arm', s); plume(S, [FUR, FUR3, (x, y) => y - 0.28], p.toArray(), [PI - 1.05, s * 0.6, -s * 0.6], 0.42 + i * 0.05, 0.17, { curl: 0.12, d: 0.045 }); } }
      cuffs(S, P, 0.135, 0.135, [ROBE2, GOLD, (x, y) => 0.025 - y], 0.72, 0.95);
      // the parcel: a box in a blue wrapping cloth with a knot, straps and a paper label
      S.on('chest', 0, [0, 0.76, 0.52]); const Q = new Flesh(true); Q.tag = [[NO.chest, 1]]; Q.box(BAG, [0, 0, 0], [0.31, 0.26, 0.19], 0.07).ell(BAG, [0, 0.27, 0], [0.12, 0.09, 0.09], { k: 0.12 }); Q.both((s) => Q.cone(BAG, [s * 0.04, 0.3, 0], [s * 0.24, 0.46, 0.02], 0.055, 0.075, { k: 0.05, flat: 0.5 }));
      S.field(Q, 0.05, 700, (x, y, z) => [x, y], [0, 0.76, 0.52]); S.on('chest', 0, [0, 0.76, 0.52]); S.lathe(outline([[0.125, 0], [0.165, 0], [0.165, 0.022], [0.125, 0.022]], 0.008, 1), BAG2, { p: [-0.03, 0, 0.186], r: [PI / 2, 0, 0] }, 24); for (const a of [-0.75, 0, 0.75]) S.petal(0.17, 0.08, 0.03, BAG2, { p: [-0.03 + sin(a) * 0.02, -0.08, 0.2], r: [0, 0, -a] }, 6, 5); S.plate([[-0.12, -0.08], [0.12, -0.08], [0.12, 0.08], [-0.12, 0.08]], 0.02, [BAG2, MARK, (x, y) => 0.035 - hypot(x - 0.05, y + 0.01)], { p: [0.16, -0.14, 0.195], r: [0, 0, -0.12] });
      S.on(B); for (const s of BOTH) S.tube([[s * 0.2, 0.92, 0.38], [s * 0.2, 1.02, 0.14], [s * 0.2, 0.9, -0.1], [s * 0.21, 0.62, -0.06], [s * 0.23, 0.55, 0.3]], 0.026, BAG2, { flat: 0.5 }, 6, 12);
    },
    tail(F, P, S) { for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.34; S.on(i % 2 ? 'tail2' : 'tail1', 0, [0, 0.34, 0.36]); plume(S, i % 2 ? FUR3 : [FUR, FUR3, (x, y) => y - 0.34], [sin(a) * 0.1, 0.02 - abs(a) * 0.04, 0], [1.15, a, 0], 0.6 - abs(a) * 0.12, 0.2, { curl: -0.35, d: 0.05 }); } },
  },
  // Ren: small, wiry, all ears and tail, a mask pushed up on the forehead.
  fox: {
    J: { hips: [0, 0.2, 0.12], spine: [0, 0.4, 0.13], chest: [0, 0.62, 0.12], neck: [0, 0.88, 0.08], head: [0, 1.08, 0.06], jaw: [0, 1.25, -0.2], crest: [0.3, 1.74, 0.04], hat: [0, 1.8, -0.12], arm: [0.27, 0.8, 0.08], fore: [0.64, 0.74, -0.28], leg: [0.17, 0.18, -0.04], shin: [0.4, 0.5, -0.5], tail1: [0, 0.24, 0.36], tail2: [0.42, 0.5, 0.52], tail3: [0.66, 1.0, 0.6] },
    size: 1.1, head: [0, 1.44, 0], mouth: { y: -0.185, tz: 0.2, z: -0.55, zc: -0.32, hx: 0.2, bowl: [0.095, 0.17], x: 0.2, w: 0.012, half: 0.36, end: 0.03, soft: 0.17 }, jaw: 0.5, brow: [0.24, 0.24, -0.38, 0.08], calm: { lidL: 0.28, lidR: 0.16, browL: -0.2, browR: 0.35, smile: 0.7 },
    look: { [ROBE]: cloth(0x27305a), [ROBE2]: cloth(0xe8381f), [LAC]: lac(0x27305a), [SASH]: cloth(0xe8381f), [FUR]: fur(0xf57f1e), [FUR2]: fur(0xfff0d6), [FUR3]: fur(0x33202a), [GLOVE]: { c: 0x3a2430, r: 0.7, sheen: 0.8 }, [BOOT]: { c: 0x33202a, r: 0.7, sheen: 0.8 }, [LID]: fur(0xe06a12), [BROW]: { c: 0x33202a, r: 0.8, pat: PAT.brow, sheen: 0.6 }, [EYE]: { c: 0xb0600c }, [BAG2]: { c: 0xfffaf0, r: 0.28, k: 1 }, [MARK]: { c: 0xe02a1c, r: 0.3, k: 1 } },
    trunk(F, P) { F.on('hips').ell(ROBE, [0, 0.24, 0.1], [0.27, 0.21, 0.25]).on('spine').ell(ROBE, [0, 0.44, 0.13], [0.23, 0.22, 0.2], { k: 0.1 }).on('chest').ell(ROBE, [0, 0.68, 0.12], [0.29, 0.21, 0.22], { k: 0.1 }).on([['chest', 0.5], ['neck', 0.5]]).cone(ROBE, [0, 0.76, 0.1], [0, 0.92, 0.08], 0.18, 0.15, { k: 0.06 }); limbs(F, P, { arm: [0.12, 0.105, 0.085], leg: [0.15, 0.11, 0.085], shin: FUR3 }); for (const s of BOTH) foot(F, BOOT, P, s, 0.95); },
    skull(F) {
      F.on('neck').cone(FUR2, [0, -0.6, 0.09], [0, -0.3, 0.04], 0.15, 0.17).on('head').ell(FUR, [0, 0.02, 0.02], [0.47, 0.4, 0.42], { k: 0.08 }).cone(FUR2, [0, -0.14, -0.28], [0, -0.17, -0.74], 0.21, 0.09, { k: 0.12 }).ell(NOSE, [0, -0.095, -0.83], [0.085, 0.066, 0.07], { k: 0.02 });
      F.both((s) => { F.on('head').cone(FUR2, [s * 0.26, -0.14, -0.08], [s * 0.72, -0.34, 0.06], 0.23, 0.02, { k: 0.1 }).cone(FUR2, [s * 0.3, -0.08, 0.0], [s * 0.72, -0.12, 0.12], 0.2, 0.02, { k: 0.08 }).on('crest', s).cone(FUR, [s * 0.27, 0.27, 0.05], [s * 0.5, 1.0, 0.1], 0.23, 0.035, { k: 0.08, flat: 0.5 }); });
      F.paint(FUR, (x, y, z) => max(-0.02 - y + abs(x) * 0.5 - max(0, -z - 0.35) * 0.55, z + 0.02)).paint(FUR3, (x, y) => 0.72 - y).paint(ROBE2, (x, y, z, n) => max(hypot((abs(x) - 0.34 - (y - 0.45) * 0.31) * 1.8, y - 0.44) - 0.165, n[2] + 0.35));
    },
    more(S, F, P, B) {
      const H = this.head; eyes(S.on('head', 0, H), F, 0.235, 0.05, 0.15, { roll: 0.2, tall: 1.12, in: 0.1 }); brows(S, F, [[0.09, 0.225], [0.22, 0.29], [0.37, 0.3]], (t) => 0.034 - 0.016 * t, { out: 0.02 }); S.on('jaw', 0, H).ball([0.08, 0.02, 0.19], TONGUE, { p: [0, -0.19, -0.46], r: [-0.2, 0, 0] });
      S.on('head', 0, H).ball([0.105, 0.08, 0.085], NOSE, { p: [0, -0.07, -0.865] }, 14, 9); for (const s of BOTH) { for (const [x, z, l] of [[0.1, -0.68, 0.085], [0.155, -0.52, 0.06], [0.06, -0.76, 0.05]]) S.petal(l, 0.055, 0.045, TOOTH, { p: [s * x, seam(this.mouth, z) + 0.025, z], r: [PI, 0, 0], tip: 0.95, root: 0.05 }, 6, 4); for (let i = 0; i < 2; i++) S.tube([[s * 0.13, -0.12 - i * 0.03, -0.62], [s * 0.36, -0.08 - i * 0.07, -0.66]], (t) => 0.006 * (1.2 - t), FUR3, {}, 4, 3); }
      const M = new Flesh(true); M.on('hat').in({ p: [-0.13, 0.52, -0.13], r: [0.75, 0.2, 0.26] }, (m) => { m.ell(BAG2, [0, 0, 0], [0.24, 0.26, 0.09]).ell(BAG2, [0, -0.12, -0.08], [0.09, 0.075, 0.12], { k: 0.06 }).ell(NOSE, [0, -0.1, -0.21], [0.03, 0.025, 0.025], { k: 0.01 }); for (const s of BOTH) m.cone(BAG2, [s * 0.13, 0.17, 0], [s * 0.2, 0.36, 0.0], 0.075, 0.02, { k: 0.04, flat: 0.6 }); }); M.sym = false; S.field(M, 0.034, 620, (x, y) => [x, y], H); { const K = place({ p: [-0.13, 0.52, -0.13], r: [0.75, 0.2, 0.26] }), on = (o) => ({ M: K.clone().multiply(place(o)) }); S.on('hat', 0, H); for (const s of BOTH) { S.ball([0.06, 0.014, 0.012], NOSE, on({ p: [s * 0.1, 0.035, -0.083], r: [0, -s * 0.3, s * 0.4] }), 8, 4).petal(0.13, 0.035, 0.02, MARK, on({ p: [s * 0.08, 0.09, -0.085], r: [0.2, -s * 0.3, -s * 0.9] }), 6, 4).petal(0.1, 0.03, 0.02, MARK, on({ p: [s * 0.1, -0.09, -0.083], r: [0, -s * 0.4, -s * 1.3] }), 6, 4).petal(0.13, 0.06, 0.02, MARK, on({ p: [s * 0.14, 0.2, -0.052], r: [0, 0, -s * 0.34] }), 6, 4); } S.petal(0.12, 0.05, 0.025, GOLD, on({ p: [0, 0.08, -0.09], r: [0.15, 0, 0] }), 6, 4); }
      collar(S, B, 0.87, 0.18, 0.1, -0.12); belt(S, B, 0.42, 0.24, 0.21, 0.13, 0.075); bow(S, 'spine', [0, 0.44, 0.36], 0.8); sode(S, P, { w: 0.14, h: 0.1, n: 2, out: 0.13, up: 0.09 }); cuffs(S, P, 0.115, 0.1, [LAC, GOLD, (x, y) => 0.03 - y], 0.4, 0.9);
    },
    tail(F, P) { F.rope(FUR, [[0, 0.24, 0.3], [0.36, 0.38, 0.5], [0.66, 0.85, 0.58], [0.74, 1.4, 0.6], [0.6, 1.86, 0.52]], (t) => 0.09 + 0.2 * sin(min(1, t * 1.04) ** 1.15 * PI) ** 0.8, 11, along(['tail1', 'tail2', 'tail3']), { kk: 0.07 }); F.paint(FUR2, (x, y, z) => 1.42 - y + 0.06 * sin(Math.atan2(x - 0.7, z - 0.58) * 6)); },
  },
  // Namiko: round calm head, whiskers, ears and sleeves like fins, a sash tied like a fantail.
  koi: {
    J: { spine: [0, 0.44, 0.13], chest: [0, 0.7, 0.12], neck: [0, 0.94, 0.08], head: [0, 1.02, 0.06], jaw: [0, 1.33, -0.3], crest: [0.5, 1.6, 0.08], hat: [0, 1.98, 0.05], arm: [0.29, 0.86, 0.08], fore: [0.7, 0.8, -0.26], tail1: [0, 0.42, 0.36], tail2: [0, 0.62, 0.52], tail3: [0, 0.85, 0.64] },
    size: 1.07, head: [0, 1.52, 0], mouth: { y: -0.26, tz: 0.3, z: -0.52, zc: -0.4, hx: 0.24, bowl: [0.13, 0.07], drop: 0.05, x: 0.2, w: 0.011, half: 0.3, end: 0.02, soft: 0.16 }, jaw: 0.42, brow: [0.3, 0.27, -0.42, 0.08], calm: { lidL: 0.42, lidR: 0.42, browL: 0.35, browR: 0.35, smile: 0.4 },
    look: { [ROBE]: cloth(0x2f7fc0), [ROBE2]: cloth(0xfff6ea), [LAC]: lac(0x1f6fb8), [SASH]: { c: 0xffb52e, r: 0.45, pat: PAT.cloth, f: 9, sheen: 0.8, m: 0.3 }, [FUR]: { c: 0xfffaf4, r: 0.3, k: 1 }, [FUR2]: { c: 0xffe3d6, r: 0.35, k: 1 }, [FUR3]: { c: 0xff6a1c, r: 0.3, k: 1 }, [GLOVE]: { c: 0xfff6ea, r: 0.45, k: 0.6 }, [BOOT]: { c: 0xfff6ea, r: 0.5, k: 0.4 }, [LID]: { c: 0xffc4b0, r: 0.4, k: 0.8 }, [BROW]: { c: 0xff6a1c, r: 0.4, k: 0.8, pat: PAT.brow }, [EYE]: { c: 0x1d5078 }, [NOSE]: { c: 0xf58a74, r: 0.3, k: 1 }, [HORN]: { c: 0xffb48c, r: 0.35, k: 1 }, [HAIR]: { c: 0xff7a30, r: 0.35, k: 1, pat: PAT.bands, f: 9 }, [MARK]: { c: 0xff5a18, r: 0.3, k: 1 }, [BAG]: { c: 0x8fd0f0, r: 0.35, k: 1, pat: PAT.bands, f: 9 }, [BAG2]: { c: 0xfffaf4, r: 0.35, k: 1, pat: PAT.bands, f: 9 } },
    trunk(F, P) { F.on('hips').ell(ROBE, [0, 0.24, 0.1], [0.3, 0.23, 0.28]).on('spine').ell(ROBE, [0, 0.48, 0.13], [0.23, 0.24, 0.2], { k: 0.1 }).on('chest').ell(ROBE, [0, 0.75, 0.12], [0.28, 0.22, 0.21], { k: 0.1 }).on([['chest', 0.5], ['neck', 0.5]]).cone(FUR2, [0, 0.82, 0.1], [0, 1.05, 0.07], 0.15, 0.14, { k: 0.05 }); limbs(F, P, { arm: [0.13, 0.16, 0.18], leg: [0.17, 0.13, 0.1], trews: ROBE, shin: ROBE2 }); for (const s of BOTH) foot(F, BOOT, P, s, 0.92); },
    skull(F) { F.on('head').ell(FUR, [0, 0, 0.02], [0.57, 0.5, 0.54]).ell(FUR, [0, -0.2, -0.34], [0.3, 0.2, 0.26], { k: 0.16 }); F.ell(NOSE, [0, -0.222, -0.545], [0.165, 0.05, 0.085], { k: 0.035, r: [-0.2, 0, 0] }).ell(NOSE, [0, -0.312, -0.525], [0.13, 0.05, 0.08], { k: 0.035, r: [-0.2, 0, 0] }); F.paint(MARK, (x, y, z) => hypot(x * 0.9 + 0.1, y - 0.42, z + 0.12) - 0.4).paint(MARK, (x, y, z) => hypot(x - 0.52, y + 0.02, z - 0.12) - 0.24).paint(MARK, (x, y, z) => hypot(x + 0.3, y - 0.05, z - 0.5) - 0.3).paint(FUR2, (x, y, z) => hypot((abs(x) - 0.4) * 1.0, (y + 0.16) * 1.5, (z + 0.3) * 0.6) - 0.1); },
    more(S, F, P, B) {
      const H = this.head; eyes(S.on('head', 0, H), F, 0.33, 0.02, 0.165, { in: -0.22, tall: 1.15, dome: 0.55 }); brows(S, F, [[0.2, 0.25], [0.31, 0.3], [0.42, 0.26]], (t) => 0.022 + 0.012 * sin(t * PI)); S.on('jaw', 0, H).ball([0.08, 0.02, 0.1], TONGUE, { p: [0, -0.25, -0.46], r: [-0.29, 0, 0] });
      for (const s of BOTH) { S.on('head', 0, H).tube([[s * 0.2, -0.22, -0.52], [s * 0.36, -0.34, -0.62], [s * 0.5, -0.5, -0.56], [s * 0.6, -0.48, -0.46]], (t) => 0.032 - t * 0.018, HORN, {}, 7, 10); S.tube([[s * 0.12, -0.13, -0.58], [s * 0.24, -0.12, -0.72], [s * 0.36, -0.2, -0.74]], (t) => 0.026 - t * 0.014, HORN, {}, 6, 7);
        S.on('crest', s, H); for (let i = 0; i < 4; i++) plume(S, [i % 2 ? HAIR : BAG2, GOLD, () => -1], [s * 0.5, 0.12 - i * 0.07, 0.08 + i * 0.05], [0.35 + i * 0.12, s * 0.5, -s * (0.75 + i * 0.38)], 0.58 - i * 0.07, 0.25, { curl: 0.25, d: 0.05 }); }
      S.on('hat', 0, H); for (let i = 0; i < 7; i++) { const t = i / 6, y = 0.47 - 0.62 * (t - 0.32) * (t - 0.32); plume(S, i % 2 ? HAIR : BAG2, [0, 0, 0], [0, 0, 0], 0.3 + 0.24 * sin(min(1, 0.25 + t) * PI * 0.8), 0.24, { d: 0.06, tip: 0.6, root: 0.6, M: place({ p: [0, y - 0.03, -0.2 + t * 0.52], r: [0.25 + t * 0.95, 0, 0] }).multiply(place({ r: [0, PI / 2, 0] })) }); } // dorsal fin: rays that lean back S.on('hat', 0, H); for (const [x, y, z, r] of [[-0.34, 0.4, -0.2, 0.07], [-0.27, 0.46, -0.16, 0.045]]) S.ball(r, GOLD, { p: [x, y, z] }, 10, 7); S.tube([[-0.18, 0.5, -0.1], [-0.36, 0.42, -0.18], [-0.56, 0.3, -0.24]], 0.016, GOLD, {}, 6, 4);
      collar(S, B, 0.9, 0.17, 0.12, -0.1); belt(S, B, 0.5, 0.25, 0.22, 0.13, 0.12);
      for (const s of BOTH) { const E = v3(side(P, 'fore', s)), W = v3(side(P, 'hand', s)); S.on('fore', s); for (let i = 0; i < 4; i++) { const t = i / 3, p = E.clone().lerp(W, 0.02 + t * 0.72); plume(S, i === 3 ? BAG2 : i % 2 ? BAG : ROBE, p.toArray(), [PI - 0.25 - 1.0 * (1 - t), s * 0.5, -s * (0.7 - t * 0.2)], 0.66 - t * 0.2, 0.34 - t * 0.04, { curl: 0.2, d: 0.05, tip: 0.35 }); } } cuffs(S, P, 0.19, 0.2, [ROBE2, SASH, (x, y) => 0.03 - y], 0.72, 0.9);
    },
    tail(F, P, S) { for (const s of BOTH) for (let i = 0; i < 3; i++) { S.on(i ? 'tail2' : 'tail1', 0, [0, 0.52, 0.36]); plume(S, [HAIR, BAG2, HAIR][i], [s * 0.04, 0, 0.02 + i * 0.03], [0.5 - i * 0.1, 0, -s * (0.35 + i * 0.5)], 0.95 - i * 0.12, 0.36, { curl: 0.2, d: 0.07, tip: 0.4, root: 0.8 }); } S.on('tail1', 0, [0, 0.52, 0.38]).ball([0.12, 0.1, 0.08], SASH, {}, 12, 8); },
  },
  // Ryo: all neck, snout and self-importance.
  dragon: {
    J: { chest: [0, 0.76, 0.1], neck: [0, 1.08, 0.12], head: [0, 1.96, 0.04], jaw: [0, 1.98, -0.2], crest: [0.2, 2.4, 0.08], hat: [0, 2.46, -0.1], arm: [0.42, 0.98, 0.04], fore: [0.68, 0.84, -0.34], shin: [0.44, 0.56, -0.5], tail1: [0, 0.25, 0.4], tail2: [-0.44, 0.45, 0.6], tail3: [-0.72, 0.9, 0.66] },
    head: [0, 2.14, -0.04], mouth: { y: -0.19, tz: 0.12, z: -0.6, zc: -0.26, bowl: [0.14, 0.22], x: 0.24, w: 0.012, half: 0.36, end: 0.04, soft: 0.17 }, jaw: 0.5, brow: [0.2, 0.36, -0.32, 0.07], calm: { lidL: 0.3, lidR: 0.3, browL: -0.15, browR: 0.3, smile: 0.25, lookY: -0.15 },
    look: { [ROBE]: cloth(0x8c1f2e), [ROBE2]: cloth(0xffd98a), [LAC]: lac(0xc8241a), [LAC2]: lac(0x173a3a), [SASH]: cloth(0xffb52e), [CORD]: { c: 0xffe0a0, r: 0.6 }, [FUR]: { c: 0x23a57c, r: 0.34, m: 0.1, k: 0.9, pat: PAT.scales, f: 5.5 }, [FUR2]: { c: 0xf9e0a0, r: 0.45, k: 0.5, pat: PAT.bands, f: 7 }, [FUR3]: { c: 0x23a57c, r: 0.36, k: 0.9 }, [GLOVE]: { c: 0x17705a, r: 0.45, k: 0.7 }, [BOOT]: { c: 0x17705a, r: 0.45, k: 0.7 }, [LID]: { c: 0x178062, r: 0.4, k: 0.8 }, [BROW]: { c: 0xffc04a, r: 0.8, pat: PAT.brow, sheen: 1 }, [EYE]: { c: 0xd08a10 }, [NOSE]: { c: 0x0e5a46, r: 0.4, k: 0.8 }, [HAIR]: fur(0xf0401c, { f: 11, sheen: 1 }), [HORN]: { c: 0xffc860, r: 0.35, m: 0.7, k: 0.6 }, [BAG]: cloth(0xc8241a), [MARK]: { c: 0xffd23a, r: 0.2, m: 0.5, k: 1 } },
    trunk(F, P) { F.on('hips').ell(ROBE, [0, 0.24, 0.1], [0.34, 0.24, 0.3]).on('spine').ell(ROBE, [0, 0.46, 0.12], [0.31, 0.22, 0.25], { k: 0.1 }).on('chest').ell(LAC, [0, 0.8, 0.02], [0.46, 0.34, 0.37], { k: 0.05 }); limbs(F, P, { arm: [0.15, 0.125, 0.1], leg: [0.19, 0.14, 0.11], sleeve: ROBE, shin: LAC2 }); for (const s of BOTH) foot(F, BOOT, P, s, 1.05); F.paint(LAC2, (x, y, z) => max(abs(y - 0.72 - x * x * 0.4) - 0.035, abs(x) - 0.4)); },
    skull(F) {
      F.rope(FUR, [[0, -1.12, 0.12], [0, -0.85, 0.24], [0, -0.45, 0.22], [0, -0.05, 0.06]], (t) => 0.225 - t * 0.045, 9, (t) => (t < 0.6 ? 'neck' : [['neck', 1.6 - t], ['head', t - 0.4]]), { kk: 0.05 }); F.on('head').ell(FUR3, [0, 0.02, 0], [0.36, 0.31, 0.37], { k: 0.12 }).ell(FUR3, [0, -0.09, -0.46], [0.25, 0.19, 0.42], { k: 0.12 }).ell(FUR2, [0, -0.24, -0.4], [0.2, 0.12, 0.4], { k: 0.06 });
      F.both((s) => { F.on('head').ell(FUR3, [s * 0.14, 0.03, -0.76], [0.1, 0.095, 0.1], { k: 0.07 }).ell(NOSE, [s * 0.15, 0.04, -0.86], [0.04, 0.035, 0.04], { paint: 1 }).ell(FUR3, [s * 0.2, 0.3, -0.24], [0.15, 0.07, 0.13], { k: 0.06, r: [0, 0, s * 0.3] }).cone(HAIR, [s * 0.26, -0.08, 0.02], [s * 0.62, -0.1, 0.26], 0.16, 0.02, { k: 0.05 }).cone(HAIR, [s * 0.26, -0.18, 0.04], [s * 0.5, -0.36, 0.24], 0.14, 0.02, { k: 0.05 }); });
      F.paint(FUR2, (x, y, z) => max(y + 0.32, z - 0.14 + max(0, y + 0.55) * 0.25, abs(x) - 0.13));
    },
    chin(F) { F.on('jaw').ell(FUR2, [0, -0.17, -0.42], [0.225, 0.15, 0.4]).ell(FUR3, [0, -0.2, -0.16], [0.24, 0.15, 0.2], { k: 0.08 }).cone(HAIR, [0, -0.3, -0.66], [0, -0.6, -0.74], 0.075, 0.012, { k: 0.04 }); },
    more(S, F, P, B) {
      // mane: flames down the nape, every second one to the other side
      for (let i = 0; i < 11; i++) { const t = i / 10, c = curve([[0, 0.36, 0.1], [0, 0.2, 0.33], [0, -0.35, 0.42], [0, -0.85, 0.42]])(t), s = i % 2 ? 1 : -1; S.on(t < 0.4 ? 'head' : t < 0.6 ? [['head', 0.5], ['neck', 0.5]] : 'neck', 0, this.head); for (const k of [0, 1]) plume(S, HAIR, [s * (k ? -0.09 : 0.03), c.y, c.z - 0.06 - k * 0.05], [0.95 + t * 0.5, s * (k ? -0.6 : 0.22), 0], 0.42 - t * 0.12 - k * 0.08, 0.26 - t * 0.05, { d: 0.13, tip: 0.85, curl: -0.25 }); }
      const H = this.head; eyes(S.on('head', 0, H), F, 0.205, 0.155, 0.145, { roll: 0.1, tall: 1.15, in: 0.08, from: -0.62, dome: 0.6 });
      for (const s of BOTH) { S.on('head', 0, H); for (let i = 0; i < 3; i++) S.petal(0.24 - i * 0.03, 0.1, 0.07, BROW, { p: [s * (0.1 + i * 0.075), 0.33 + i * 0.02, -0.36 + i * 0.05], r: [-0.2, -s * 0.5, -s * (0.85 + i * 0.14)], tip: 0.9, curl: 0.2 }, 6, 5); S.on('head', 0, H).tube([[s * 0.2, -0.04, -0.76], [s * 0.48, 0.03, -0.86], [s * 0.74, -0.14, -0.7], [s * 0.9, -0.08, -0.55]], (t) => 0.026 - t * 0.016, HORN, {}, 6, 11); for (const [z, x] of [[-0.8, 0.12], [-0.62, 0.19]]) S.petal(0.075, 0.06, 0.05, TOOTH, { p: [s * x, seam(this.mouth, z) + 0.02, z], r: [PI, 0, 0], tip: 0.95, root: 0.05 }, 6, 4);
        S.on('crest', s, H).tube([[s * 0.17, 0.22, 0.02], [s * 0.3, 0.5, 0.16], [s * 0.4, 0.68, 0.42], [s * 0.36, 0.86, 0.6]], (t) => 0.075 - t * 0.058, HORN, {}, 8, 10).tube([[s * 0.31, 0.52, 0.18], [s * 0.5, 0.68, 0.14], [s * 0.52, 0.84, 0.06]], (t) => 0.052 - t * 0.038, HORN, {}, 7, 5); }
      S.on('jaw', 0, H).ball([0.1, 0.025, 0.24], TONGUE, { p: [0, -0.18, -0.5], r: [-0.12, 0, 0] });
      const M = place({ p: [0.05, 0.31, 0.0], r: [0.05, 0, -0.22] }); S.on('hat', 0, H).lathe(outline([[0.1, 0], [0.145, 0, 0.02], [0.155, 0.07, 0.02], [0.115, 0.07]], 0.02, 2, false), GOLD, { M }, 16); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; S.petal(0.15, 0.1, 0.04, GOLD, { M: M.clone().multiply(place({ r: [0, a, 0] })).multiply(place({ p: [0, 0.045, 0.13], r: [0.15, 0, 0] })), tip: 0.8, root: 0.1 }, 6, 4).ball(0.026, MARK, { M: M.clone().multiply(place({ r: [0, a, 0] })).multiply(place({ p: [0, 0.2, 0.16] })) }, 7, 5); }
      S.on('chest').lathe(outline([[0.23, 1.0], [0.3, 1.02, 0.03], [0.29, 1.13, 0.03], [0.22, 1.12]], 0.03, 2, false), GOLD, { p: [0, 0, 0.1] }, 24); crest(S, 'dragon', stick(B, [0, 0.86, -3], [0, 0, 1], -0.01).multiply(place({ r: [0, PI, 0] })), 0.13); belt(S, B, 0.5, 0.35, 0.3, 0.1, 0.07); sode(S, P, { w: 0.2, h: 0.13, n: 3, out: 0.17, up: 0.15 }); cuffs(S, P, 0.15, 0.13, [LAC, GOLD, (x, y) => 0.035 - y], 0.35, 0.9);
      S.on(B).surf(12, 9, (u, v) => { const x = (u - 0.5) * 2, w = 0.3 + v * 0.26; return [x * w, 1.08 - v * 0.78, 0.4 + v * 0.22 - x * x * (0.22 - v * 0.1) + 0.025 * sin(u * 22) * v, x * w, v, 0.045 - min(v < 0.5 ? 1 : (1 - v) * 0.78, (1 - abs(x)) * w)]; }, [BAG, GOLD], { wrap: false }).surf(12, 6, (u, v) => { const x = (u - 0.5) * 2, w = 0.3 + v * 0.26; return [x * w, 1.08 - v * 0.78, 0.385 + v * 0.22 - x * x * (0.22 - v * 0.1) + 0.025 * sin(u * 22) * v, x * w, v]; }, ROBE, { wrap: false, flip: 1 });
    },
    tail(F, P, S) { const pts = [[0, 0.24, 0.32], [-0.4, 0.36, 0.52], [-0.72, 0.78, 0.62], [-0.8, 1.3, 0.6]]; F.rope(FUR, pts, (t) => 0.15 - t * 0.085, 9, along(['tail1', 'tail2', 'tail3']), { kk: 0.04 }); S.on('tail3', 0, [-0.8, 1.24, 0.6]); for (let i = 0; i < 5; i++) plume(S, HAIR, [0, 0, 0], [0.25 * cos(i * 1.256), 0, 0.5 * sin(i * 1.256)], 0.5 - (i % 2) * 0.1, 0.2, { d: 0.12, tip: 0.9, curl: 0.2 * cos(i) }); },
  },
  // Goro: a wardrobe with a tiny gentle head.
  beetle: {
    J: { spine: [0, 0.48, 0.14], chest: [0, 0.84, 0.13], neck: [0, 1.14, 0.0], head: [0, 1.24, -0.08], jaw: [0, 1.32, -0.34], crest: [0.17, 1.62, -0.2], hat: [0, 1.66, -0.3], arm: [0.6, 1.06, 0.1], fore: [0.92, 0.72, -0.28], leg: [0.24, 0.2, -0.04], shin: [0.45, 0.5, -0.5] },
    size: 1.04, head: [0, 1.44, -0.18], fist: 1.28, mouth: { y: -0.13, tz: 0.35, z: -0.26, zc: -0.2, hx: 0.17, bowl: [0.13, 0.1], drop: 0.07, x: 0.14, w: 0.01, half: 0.24, end: 0.02, soft: 0.13 }, jaw: 0.45, brow: [0.13, 0.17, -0.24, 0.06], back: [0, 0.9, 0.7], calm: { lidL: 0.14, lidR: 0.14, browL: 0.45, browR: 0.45, smile: 0.6 },
    look: { [ROBE]: cloth(0x3a2c6e), [ROBE2]: cloth(0xe9d8ff), [LAC]: { c: 0x5a34b0, r: 0.26, m: 0.45, k: 1, irid: 0.65, f: -0.02 }, [LAC2]: lac(0x2a1f58), [SASH]: cloth(0xffb52e), [CORD]: { c: 0xffd27a, r: 0.6 }, [FUR]: { c: 0x4a3590, r: 0.35, k: 0.9, irid: 0.2 }, [FUR2]: { c: 0xd3bdf8, r: 0.45, k: 0.6 }, [FUR3]: { c: 0x2c2350, r: 0.35, k: 0.9 }, [GLOVE]: { c: 0x33265e, r: 0.4, k: 0.8 }, [BOOT]: { c: 0x33265e, r: 0.4, k: 0.8 }, [LID]: { c: 0xa98be0, r: 0.45, k: 0.6 }, [BROW]: { c: 0x2c2350, r: 0.6, pat: PAT.brow }, [EYE]: { c: 0xa85a10 }, [HORN]: { c: 0x4a2f96, r: 0.28, m: 0.45, k: 1, irid: 0.6 }, [NOSE]: { c: 0x2c2350, r: 0.3, k: 1 } },
    trunk(F, P) {
      F.on('hips').ell(ROBE, [0, 0.24, 0.1], [0.38, 0.25, 0.32]).on('spine').ell(LAC2, [0, 0.52, 0.13], [0.42, 0.28, 0.32], { k: 0.1 }).on('chest').ell(LAC, [0, 0.9, 0.12], [0.58, 0.32, 0.36], { k: 0.08 }).ell(LAC, [0, 0.86, -0.06], [0.4, 0.24, 0.24], { k: 0.1 }); limbs(F, P, { arm: [0.22, 0.19, 0.2], leg: [0.22, 0.18, 0.14], sleeve: ROBE, shin: LAC2 }); for (const s of BOTH) foot(F, BOOT, P, s, 1.2);
      F.paint(LAC2, (x, y, z) => max(abs(x) - 0.03, z)).paint(LAC2, (x, y, z) => max(abs(y - 0.74 - x * x * 0.3) - 0.025, abs(x) - 0.5));
    },
    skull(F) { F.on('neck').cone(FUR3, [0, -0.34, 0.12], [0, -0.1, 0.03], 0.22, 0.18).on('head').ell(FUR, [0, 0.04, 0.02], [0.31, 0.29, 0.31], { k: 0.08 }).ell(FUR2, [0, -0.05, -0.1], [0.255, 0.23, 0.22], { k: 0.03 }).ell(FUR2, [0, -0.08, -0.31], [0.055, 0.042, 0.04], { k: 0.03 }); F.on([['hat', 1]]).rope(HORN, [[0, 0.2, -0.16], [0, 0.42, -0.42], [0, 0.78, -0.5], [0, 1.08, -0.36]], (t) => 0.125 - t * 0.035, 10, () => 'hat', { k: 0.07, kk: 0.06 }); F.both((s) => F.rope(HORN, [[0, 1.02, -0.38], [s * 0.26, 1.12, -0.38], [s * 0.42, 1.4, -0.26]], (t) => 0.095 - t * 0.07, 5, () => 'hat', { k: 0.05 })); F.paint(GOLD, (x, y, z) => abs(y - 0.36) - 0.035 + (z > 0 ? 1 : 0)).paint(GOLD, (x, y) => 1.3 - y); },
    more(S, F, P, B) {
      const H = this.head; eyes(S.on('head', 0, H), F, 0.125, 0.035, 0.105, { tall: 1.25, in: -0.1, dome: 0.55 }); brows(S, F, [[0.06, 0.2], [0.13, 0.215], [0.2, 0.18]], (t) => 0.018 + 0.008 * sin(t * PI), { out: 0.015 }); S.on('jaw', 0, H).ball([0.06, 0.016, 0.08], TONGUE, { p: [0, -0.13, -0.22], r: [-0.34, 0, 0] });
      for (const s of BOTH) S.on('crest', s, H).tube([[s * 0.17, 0.24, -0.06], [s * 0.38, 0.42, -0.2], [s * 0.56, 0.4, -0.36]], (t) => 0.02 + (t > 0.8 ? 0.028 : 0), FUR3, {}, 6, 9);
      // shoulders: round domes with rolled gold rims
      for (const s of BOTH) { S.on('arm', s, side(P, 'arm', s)); for (let i = 0; i < 2; i++) S.lathe(outline([[0.2, -0.13], [0.37, -0.12, 0.03], [0.36, 0.12, 0.12], [0.22, 0.3, 0.12], [0.001, 0.32]], 0.05, 4, false), [LAC, GOLD, (x, y) => -0.055 - y], { p: [s * (0.02 + i * 0.09), 0.1 - i * 0.2, 0], r: [0, 0, -s * (0.3 + i * 0.4)], s: [1, 1, 0.95] }, 24); S.ball([0.06, 0.05, 0.06], GOLD, { p: [s * 0.115, 0.405, 0], r: [0, 0, -s * 0.3] }, 9, 6); }
      for (const s of BOTH) { const E = side(P, 'fore', s), W = side(P, 'hand', s); S.on('fore', s).lathe(outline([[0.12, 0], [0.24, -0.02, 0.04], [0.29, 0.06, 0.05], [0.225, 0.17, 0.08], [0.215, 0.3, 0.05], [0.245, 0.42, 0.03], [0.12, 0.43]], 0.03, 3, false), [LAC, GOLD, (x, y) => max(0.095 - y, y - 0.375, 0.025 - abs(y - 0.24))], { M: ringAt(E, W, 0.06) }, 24); } belt(S, B, 0.46, 0.45, 0.35, 0.12, 0.09); crest(S, 'beetle', stick(B, [0, 0.94, -3], [0, 0, 1], -0.01).multiply(place({ r: [0, PI, 0] })), 0.12);
      // wing cases on his back
      for (const s of BOTH) S.on('chest', 0, [0, 0.72, 0.36]).surf(16, 10, (u, v) => { const a = (u - 0.5) * PI, th = v * 1.6; return [s * (0.015 + cos(a) * sin(th) * 0.62), -sin(a) * sin(th) * 0.6, cos(th) * 0.42 - 0.02, u, v, max(0.03 - (1 - v) * 0.55, 0.028 - cos(a) * sin(th) * 0.55)]; }, [LAC, GOLD], { wrap: false, flip: s < 0 });
    },
  },
  // Ponta: a pear with a hat, a bag and an offer.
  tanuki: {
    J: { hips: [0, 0.24, 0.1], spine: [0, 0.5, 0.1], chest: [0, 0.86, 0.1], neck: [0, 1.08, 0.06], head: [0, 1.16, 0.05], jaw: [0, 1.34, -0.2], crest: [0.38, 1.84, 0.02], hat: [0, 1.5, 0.3], arm: [0.36, 0.95, 0.08], fore: [0.72, 0.72, -0.28], leg: [0.28, 0.2, -0.1], shin: [0.5, 0.46, -0.55], tail1: [0, 0.24, 0.44], tail2: [0.5, 0.45, 0.6], tail3: [0.78, 0.9, 0.64] },
    size: 1.12, head: [0, 1.5, 0], mouth: { y: -0.215, tz: 0.28, z: -0.46, zc: -0.32, hx: 0.23, bowl: [0.15, 0.1], drop: 0.04, x: 0.22, w: 0.012, half: 0.38, end: 0.04, soft: 0.18 }, jaw: 0.5, brow: [0.24, 0.26, -0.36, 0.09], back: [-0.5, 0.7, 0.5], calm: { lidL: 0.12, lidR: 0.0, browL: -0.1, browR: 0.6, smile: 0.9 },
    look: { [ROBE]: cloth(0xf07a9a), [ROBE2]: cloth(0xfff0d2), [LAC]: lac(0x3f6a48), [SASH]: cloth(0x3f6a48), [FUR]: fur(0xa86a38), [FUR2]: fur(0xf9e4ba), [FUR3]: fur(0x46302e), [GLOVE]: { c: 0x46302e, r: 0.75, sheen: 0.8 }, [BOOT]: { c: 0x46302e, r: 0.75, sheen: 0.8 }, [LID]: fur(0x6a4636), [BROW]: { c: 0xfff0d2, r: 0.8, pat: PAT.brow, sheen: 0.6 }, [EYE]: { c: 0x5a2c10 }, [HAIR]: { c: 0xf0ca80, r: 0.8, pat: PAT.straw, f: 9, sheen: 0.3 }, [HORN]: { c: 0x4f9e38, r: 0.6, k: 0.15, sheen: 0.4 }, [BAG]: { c: 0x9a5a30, r: 0.5, k: 0.35 }, [BAG2]: { c: 0xfff6e4, r: 0.3, k: 1 }, [MARK]: { c: 0xb87840, r: 0.88, pat: 11, f: 2.6, sheen: 0.8 }, [CORD]: { c: 0xdf2a1c, r: 0.5, sheen: 0.5 } },
    trunk(F, P) { F.on([['hips', 0.7], ['spine', 0.3]]).ell(FUR, [0, 0.42, 0.04], [0.52, 0.42, 0.48]).on('chest').ell(ROBE, [0, 0.86, 0.1], [0.37, 0.27, 0.29], { k: 0.16 }).on([['chest', 0.5], ['neck', 0.5]]).cone(FUR, [0, 0.98, 0.08], [0, 1.16, 0.05], 0.2, 0.18, { k: 0.06 }); limbs(F, P, { arm: [0.16, 0.15, 0.13], leg: [0.2, 0.15, 0.12], sleeve: ROBE, trews: FUR3 }); for (const s of BOTH) foot(F, BOOT, P, s, 1.08); F.paint(ROBE, (x, y, z) => max(0.36 - y, -max(y - 0.8, z + 0.3, 0.24 - abs(x)))).paint(FUR2, (x, y, z) => max(z + 0.02, y - 1.06, abs(x) - (y > 0.36 ? 0.14 + (1.0 - y) * 0.2 : 0.3), 0.14 - y)); },
    skull(F) {
      F.on('head').ell(FUR, [0, 0.02, 0.0], [0.52, 0.41, 0.42]).ell(FUR2, [0, -0.16, -0.36], [0.24, 0.18, 0.25], { k: 0.1 }).ell(NOSE, [0, -0.06, -0.6], [0.1, 0.075, 0.07], { k: 0.02 }); F.both((s) => { F.on('head').cone(FUR2, [s * 0.28, -0.12, -0.08], [s * 0.72, -0.26, 0.04], 0.25, 0.04, { k: 0.1 }).ell(FUR3, [s * 0.26, 0.0, -0.36], [0.24, 0.175, 0.24], { paint: 1, r: [0, 0, s * 0.5] }).on('crest', s).ell(FUR3, [s * 0.39, 0.42, 0.0], [0.18, 0.2, 0.09], { k: 0.05 }).ell(FUR2, [s * 0.39, 0.42, -0.09], [0.1, 0.11, 0.06], { paint: 1 }); });
    },
    more(S, F, P, B) {
      const H = this.head; eyes(S.on('head', 0, H), F, 0.235, 0.03, 0.145, { tall: 1.18 }); brows(S, F, [[0.1, 0.235], [0.22, 0.3], [0.36, 0.27]], (t) => 0.05 - 0.02 * abs(t - 0.4), { out: 0.02 }); S.on('jaw', 0, H).ball([0.1, 0.022, 0.13], TONGUE, { p: [0, -0.21, -0.42], r: [-0.27, 0, 0] });
      S.on('head', 0, H); for (const s of BOTH) S.plate([[-0.045, -0.05], [0.045, -0.05], [0.045, 0.04], [-0.045, 0.04]], 0.03, TOOTH, { p: [s * 0.047, seam(this.mouth, -0.57) - 0.012, -0.565], bevel: 0.012 });
      const M = place({ p: [0, 0.0, 0.33], r: [1.12, 0, 0.1], s: 0.86 }), hat = []; for (let i = 0; i <= 7; i++) { const t = i / 7; hat.push([0.86 * (1 - t) + 0.012, 0.42 * t ** 0.85, 0.5, 0.86]); } S.on('hat', 0, H).lathe(hat, HAIR, { ua: 5, M }, 36).lathe(outline([[0.1, 0.36], [0.82, -0.02], [0.9, -0.03, 0.02], [0.9, 0.02, 0.02], [0.84, 0.03]], 0.02, 2, false), [HAIR, ROBE, (x, y, z) => hypot(x, z) - 0.8], { M }, 36).lathe(outline([[0.42, 0.21], [0.45, 0.215], [0.38, 0.3], [0.34, 0.29]], 0.015, 1, false), CORD, { M }, 28); for (const s of BOTH) S.tube([[s * 0.5, 0.02, 0.24], [s * 0.46, -0.2, 0.05], [s * 0.28, -0.36, -0.12], [0, -0.41, -0.16]], 0.016, CORD, {}, 5, 8);
      S.on('crestL', 0, H).petal(0.52, 0.4, 0.03, HORN, { p: [-0.02, 0.4, -0.12], r: [0.25, 0.25, 0.32], curl: 0.3, cup: 0.5, tip: 0.75, root: 0.5 }, 12, 9);
      for (const s of BOTH) strap(S, B, [[s * 0.1, 1.06, 0.33], [s * 0.22, 1.08, 0.1], [s * 0.165, 0.95, -0.2], [s * 0.19, 0.78, -0.3], [s * 0.225, 0.6, -0.4], [s * 0.27, 0.36, -0.4]], 0.05, ROBE2, 0.012, 14); strap(S, B, [[0.2, 1.06, 0.34], [0.27, 1.04, 0.05], [0.2, 0.9, -0.2], [0, 0.72, -0.35], [-0.24, 0.56, -0.4], [-0.45, 0.5, -0.2], [-0.56, 0.5, 0.12]], 0.03, BAG, 0.04, 16, { flat: 0.6 });
      // the bag of a salesman: flap, buckle, a bottle and a price tag
      const O = [-0.62, 0.62, 0.34]; const Q = new Flesh(false); Q.tag = tagOf([['hips', 0.5], ['spine', 0.5]]); Q.box(BAG, [0, 0, 0], [0.15, 0.2, 0.26], 0.07).box(BAG, [-0.03, 0.1, 0], [0.15, 0.13, 0.28], 0.05, { k: 0.01 }); S.field(Q, 0.05, 420, (x, y, z) => [z, y], O); S.on([['hips', 0.5], ['spine', 0.5]], 0, O); S.ball([0.03, 0.045, 0.045], GOLD, { p: [-0.185, 0.0, 0] }, 8, 6).lathe(outline([[0.02, 0], [0.1, 0], [0.13, 0.1], [0.05, 0.2], [0.07, 0.27], [0.02, 0.28]], 0.04, 2, false), [BAG2, CORD, (x, y) => 0.02 - abs(y - 0.2)], { p: [0.02, 0.18, -0.08], r: [0.1, 0, 0.25] }, 14).tube([[0, 0.2, 0.1], [-0.06, 0.4, 0.14]], 0.05, HORN, {}, 8, 4).plate([[-0.07, -0.1], [0.07, -0.1], [0.07, 0.07], [0, 0.12], [-0.07, 0.07]], 0.015, [BAG2, CORD, (x, y) => 0.02 - hypot(x, y - 0.06)], { p: [-0.2, -0.12, 0.12], r: [0, PI / 2, 0.1] });
    },
    tail(F, P) { F.rope(MARK, [[0.05, 0.24, 0.4], [0.42, 0.34, 0.58], [0.74, 0.72, 0.64], [0.84, 1.2, 0.62]], (t) => 0.13 + 0.15 * sin(min(1, t * 1.02) ** 0.9 * PI) ** 0.7, 9, along(['tail1', 'tail2', 'tail3']), { kk: 0.07 }); F.paint(FUR3, () => 0.5); },
  },
};
// More drivers in files of their own: each exports a function that takes these helpers and gives sheets by id.
export const KIT = { BASE, GOLD, LAC, LAC2, ROBE, ROBE2, SASH, CORD, FUR, FUR2, FUR3, GLOVE, BOOT, EYE, LID, BROW, MOUTH, TONGUE, TOOTH, NOSE, HORN, HAIR, BAG, BAG2, MARK, lac, fur, cloth, skin, BOTH, Flesh, along, belt, bow, brows, collar, core, crest, cuffs, eyes, foot, frame, lay, limbs, plume, ringAt, seam, side, sode, stick, strap, tagOf, v3 };
for (const more of [drivers2, drivers3]) Object.assign(WHO, more(KIT));
const sheet = (id) => WHO[id] || MAN(id);

/* ---------- baking ---------- */
const CACHE = new Map(); export const baked = { ms: {}, tris: {} };
const GOAL = [[3600, 900], [7200, 1500], [11500, 1900]];
function bake(id, q) {
  const key = id + q; if (CACHE.has(key)) return CACHE.get(key); const t0 = performance.now(), k = [0.55, 0.8, 1][q], C = sheet(id), P = joints(C.J), S = new Body(k), H = C.head, m = C.mouth;
  const B = new Flesh(); C.trunk(B, P); S.field(B, C.cell || 0.052, 2600, uvUp); for (const X of B.apart || []) S.field(X, 0.05, 260, uvUp);
  for (const s of BOTH) { const G = new Flesh(false); fist(G, GLOVE, s, C.fist || 1); S.field(G, 0.032, 800, (x, y, z) => [x, y]); } // two meshes: big thumbs meet on the wheel
  const F = new Flesh(true, 0.05); C.skull(F); if (m && !m.flat) mouthUp(F, m); S.field(F, C.cellHead || 0.045, 2600, uvHead, H);
  const J = m && !m.flat && jawOf(C, m); if (J) S.field(J, 0.04, 480, uvHead, H);
  if (C.tail) { const T = new Flesh(false, 0.06); C.tail(T, P, S); if (T.L.length) S.field(T, 0.06, 700, C.uvTail || ((x, y, z) => [Math.atan2(x, z) * 0.4, y + abs(x) * 0.5])); }
  C.more(S, F, P, B, J); S.on('hips');
  const g = S.build(), n = S.tris, near = lighter(g, min(1, GOAL[q][0] / n), 0.02, true), a = near.index.count / 3, far = lighter(near, min(1, GOAL[q][1] / a), 0.12); let top = 0; { const p = near.attributes.position; for (let i = 0; i < p.count; i++) top = max(top, p.getY(i)); }
  const o = { near, far, P, C, height: top }; baked.ms[key] = performance.now() - t0; baked.tris[key] = [n, a, far.index.count / 3]; CACHE.set(key, o); return o;
}

/* ---------- a driver to use ---------- */
// share: uniforms (uTint, uFade, uRim, uPale ...) taken from the cart, so both change together.
export function buildDriver(id, q = 2, share = {}) {
  const D = bake(id, q), { P, C } = D, m = C.mouth, H = C.head, at = (p) => new V(p[0] + H[0], p[1] + H[1], p[2] + H[2]), bones = {};
  for (const b of BONES) { const o = (bones[b] = new THREE.Bone()), u = UP[b]; o.name = b; o.position.set(...P[b]); if (u) { o.position.sub(v3(P[u])); bones[u].add(o); } }
  const c = m ? at([m.x ?? 0.2, seam(m, m.zc), m.zc]) : new V(), br = C.brow || [0, 0, 0, 0], my = m ? H[1] + m.y : 0, mz = m ? H[2] + m.z : 0;
  const face = { uF0: { value: new THREE.Vector4(0, 0, 0, 0) }, uF1: { value: new THREE.Vector4(0, 0.25, 0, C.jaw ?? 0.5) }, uF2: { value: new THREE.Vector4(1, 0, 0, C.blank || (C.one ? 2 : 0)) }, uCheek: { value: new THREE.Vector4(c.x + 0.12, c.y + 0.12, c.z + 0.02, (m?.soft ?? 0.2) * 0.75) }, uJaw: { value: new THREE.Vector4(...P.jaw, m?.drop ?? 0) }, uCorner: { value: new THREE.Vector4(c.x, c.y, c.z, m?.soft ?? 0.2) }, uBrowP: { value: new THREE.Vector4(br[0] + H[0], br[1] + H[1], br[2] + H[2], br[3]) }, uMo: { value: new THREE.Vector4(my, m ? m.tz : 0, mz, m ? H[2] + m.zc : -99) }, uMp: { value: new THREE.Vector4(m ? m.half ?? 0.45 : 0, m ? m.w ?? 0.012 : 0, m ? m.end ?? 0.02 : 0, m ? 1 : 0) } };
  const mat = coat({ ...palette(Array.from({ length: 24 }, (_, i) => (i === EYE ? { ...BASE[i], ...C.look[i] } : C.look[i] || BASE[i]))), uTrim: { value: new THREE.Color(0xffc04a) }, uLook: { value: new THREE.Vector2() }, ...face, ...share }, { q, face: 1 });
  const mesh = new THREE.SkinnedMesh(D.near, mat); mesh.name = 'driver'; mesh.customDepthMaterial = mat.depth; mat.shadowSide = THREE.FrontSide; /* thin fins would shade their own rims */ mesh.castShadow = mesh.receiveShadow = true; mesh.add(bones.hips); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(BONES.map((b) => bones[b])), new THREE.Matrix4()); mesh.boundingSphere = new THREE.Sphere(new V(0, 1.3, 0), 2.6); mesh.boundingBox = new THREE.Box3(new V(-2, -0.4, -2), new V(2, 3.4, 2));
  const sock = {}, put = (n, b, p) => { const o = (sock[n] = new THREE.Object3D()); o.position.copy(p).sub(v3(P[b])); bones[b].add(o); }; put('handL', 'handL', rim(-WHEEL.hold)); put('handR', 'handR', rim(WHEEL.hold)); put('back', 'chest', v3(C.back || [0, 0.8, 0.45])); put('hatTop', 'hat', new V(0, D.height, 0)); // hands: the point on the rim inside the fist
  const len = (a, b) => v3(P[a]).distanceTo(v3(P[b])), arm = [len('armR', 'foreR'), len('foreR', 'handR')];
  return { mesh, near: D.near, far: D.far, bones, height: D.height, reach: arm[0] + arm[1], arm, rest: P, sock, mat, face };
}
// face: { lidL, lidR 0 open 1 shut, browL, browR -1 angry 1 surprised, mouth 0 shut 1 wide, smile -1..1, lookX (1 is the driver's right), lookY, dizzy 0..1, star 0..1, iris 1 (0.6 panic), blush 0..1 }. Both lids at 1 draw a shut eye, an arch while smiling. Setting a value is enough.
class Face { constructor(f, look) { this.a = f.uF0.value; this.b = f.uF1.value; this.d = f.uF2.value; this.c = look.value; } }
for (const [n, v, k] of [['lidL', 'a', 'x'], ['lidR', 'a', 'y'], ['browL', 'a', 'z'], ['browR', 'a', 'w'], ['mouth', 'b', 'x'], ['smile', 'b', 'y'], ['dizzy', 'b', 'z'], ['iris', 'd', 'x'], ['star', 'd', 'y'], ['blush', 'd', 'z'], ['lookX', 'c', 'x'], ['lookY', 'c', 'y']]) Object.defineProperty(Face.prototype, n, { get() { return this[v][k]; }, set(q) { this[v][k] = q; }, enumerable: true });
export class DriverRig {
  constructor(id, q = 2, share) {
    this.id = id; this.d = buildDriver(id, q, share); const d = this.d; this.root = new THREE.Group(); this.root.name = 'rig'; this.mesh = d.mesh; this.root.add(d.mesh); this.bones = d.bones; this.sock = d.sock; this.rest = d.rest; this.arm = d.arm; this.reach = d.reach; this.height = d.height; this.mat = d.mat; this.wheel = WHEEL; this.turn = 0; // turn: angle of the steering wheel, right is above 0
    this.face = new Face(d.face, d.mat.uniforms.uLook); this.scarf = sheet(id).scarf; this.sheet = sheet(id); this.look = this.sheet.look; this.after = this.sheet.after; /* a last word after the moves of every frame */ this.size = this.sheet.size || 1; // size: how much bigger the cart shows driver and wheel
    this.calm = { lidL: 0, lidR: 0, browL: 0, browR: 0, mouth: 0, smile: 0.25, lookX: 0, lookY: 0, dizzy: 0, iris: 1, star: 0, blush: 0, ...sheet(id).calm }; Object.assign(this.face, this.calm); this.isFar = false; // calm: the face at rest
  }
  setLod(far) { if (far === this.isFar) return; this.isFar = far; this.mesh.geometry = far ? this.d.far : this.d.near; }
  // Corners that hang mostly on these bones, and the driver cut down to them (for portraits).
  vertices(names) { const g = this.d.near, J = g.attributes.skinIndex, on = names.map((n) => NO[n]), L = []; for (let i = 0; i < J.count; i++) if (on.includes(J.getX(i))) L.push(i); return L; }
  part(names) { const g = this.d.near, L = (this.mesh.userData.part = this.vertices(names)), on = new Uint8Array(g.attributes.position.count), I = g.index.array, K = []; for (const i of L) on[i] = 1; for (let i = 0; i < I.length; i += 3) if (on[I[i]] && on[I[i + 1]] && on[I[i + 2]]) K.push(I[i], I[i + 1], I[i + 2]); const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(K); this.mesh.geometry = o; }
  // back to the rest pose
  reset() { for (const b of BONES) { const o = this.bones[b]; o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.position.set(...this.rest[b]); if (UP[b]) o.position.sub(v3(this.rest[UP[b]])); } }
  dispose() { this.root.removeFromParent(); this.mesh.skeleton.dispose(); this.mat.dispose(); this.mat.depth.dispose(); } // shapes stay for the next race
}
// The steering wheel itself, middle at the origin, before its tilt.
export function wheelShape(S, dark, gold) { S.add(new THREE.TorusGeometry(WHEEL.r, 0.048, S.seg(8, 5), S.seg(28, 12)), dark, place()); S.ball([0.12, 0.12, 0.06], gold, {}, 12, 6); for (const a of [0, 2.1, -2.1]) S.tube([[0, 0, 0], [sin(a) * WHEEL.r * 0.96, -cos(a) * WHEEL.r * 0.96, 0]], 0.034, gold, {}, 6, 2); return S; }
