// The three giants of the boss races, sculpted with the same tools as the drivers: Dai the wish doll, Namazu the sleeping catfish, Kuro the mountain spirit.
// They are modelled at driver size and shown about twice as big in cart units (the boss race scales the whole cart once more). Forward is -z, the road is y 0.
//   const g = makeGiant(id, q); parent.add(g.root); g.body is the group that rocks, rears and bows (its rest height is g.y);
//   g.look(dt, T, s) moves everything that belongs to the character: eyes, whiskers, wings, wave, cracks. s: { v, steer, lost 0..5 pieces, awake, hurt 0..1, beaten, warn 0..1, hot, dir }.
import * as THREE from 'three';
import { TAU, clamp, damp } from '../core.js';
import { DriverRig, KIT } from './driver.js';
import { PAT, Shape, coat, curve, lighter, outline, palette, place } from './shape.js';
import { adopt } from './materials.js';

const { sin, cos, abs, min, max, PI, hypot, exp } = Math, V = THREE.Vector3;
const { BASE, GOLD, LAC, LAC2, ROBE, ROBE2, SASH, CORD, FUR, FUR2, FUR3, GLOVE, BOOT, EYE, LID, BROW, MOUTH, TONGUE, TOOTH, NOSE, HORN, HAIR, BAG, BAG2, MARK, lac, fur, cloth, BOTH, Flesh, lay, stick } = KIT;
export const GIANTS = { daruma: { k: 2.05, y: 1.7 }, namazu: { k: 2, y: 1.55 }, tengu: { k: 2.1, y: 2.15 } };
export const bakedGiants = { ms: {}, tris: {} };
const DET = [0.55, 0.78, 1], shape = (q) => new Shape(DET[q]);

/* ---------- small helpers ---------- */
class Spring { constructor(x = 0) { this.x = x; this.v = 0; } to(t, k, c, dt) { const n = max(1, Math.ceil(dt / 0.012)); for (let i = 0, h = dt / n; i < n; i++) { this.v += ((t - this.x) * k - this.v * c) * h; this.x += this.v * h; } return this.x; } }
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const add = (g, mat, parent, p, cast = true) => { const o = new THREE.Mesh(g, mat); o.castShadow = cast; o.receiveShadow = true; if (mat.depth) o.customDepthMaterial = mat.depth; if (p) o.position.set(...p); parent.add(o); return o; };
const group = (parent, p) => { const o = new THREE.Group(); if (p) o.position.set(...p); parent.add(o); return o; };
const colours = (look) => palette(Array.from({ length: 24 }, (_, i) => (i === EYE ? { ...BASE[i], ...look[i] } : look[i] || BASE[i])));
// A cloth or patch laid on a body: at(u, v) gives rough places, line(u, v) the border between two materials.
function drape(S, F, na, nb, at, out, m, line, hem) {
  const P = []; for (let b = 0; b <= nb; b++) for (let a = 0; a <= na; a++) P.push(lay(F, at(a / na, b / nb), typeof out === 'function' ? out(a / na, b / nb) : out)); const g = (a, b) => P[clamp(b, 0, nb) * (na + 1) + clamp(a, 0, na)];
  let way = 0; S.grid(na, nb, (a, b) => { const p = g(a, b), x = g(a + 1, b), X = g(a - 1, b), y = g(a, b + 1), Y = g(a, b - 1), u = x.map((c, i) => c - X[i]), w = y.map((c, i) => c - Y[i]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (!way) { const o = lay(F, p, 0.2); way = (o[0] - p[0]) * n[0] + (o[1] - p[1]) * n[1] + (o[2] - p[2]) * n[2] < 0 ? -1 : 1; } n = n.map((c) => c * way); return [...p, ...n, a / na * 2, b / nb * 2, line ? line(a / na, b / nb) : -1]; }, typeof m === 'number' ? [m, m] : m);
  if (hem) { const [r, hm] = hem, row = (f, n) => S.tube(Array.from({ length: n + 1 }, (_, i) => f(i)), r, hm, {}, 6, n); row((i) => g(i, 0), na); row((i) => g(i, nb), na); row((i) => g(0, i), nb); row((i) => g(na, i), nb); }
}
// Glowing cracks that wander over a field. starts: [place, way]. Returns a mesh in stages: more of it is drawn with every piece the giant loses.
function crackle(F, starts, o = {}) {
  const { seed = 7, step = 0.2, n = 5, r = 0.03, part } = o, R = rnd(seed), S = new Shape(0.8), ends = []; if (part) part(S);
  for (const [p0, d0] of starts) {
    const walk = (p, d, left, w, deep) => { const pts = [p]; for (let i = 0; i < left; i++) { const j = 0.35 + R() * 0.6, a = new V(...p), b = new V(...d).normalize(), up = new V(...lay(F, p, 0.2)).sub(a).normalize(); b.applyAxisAngle(up, abs(j) * (i % 2 ? 1 : -1)); p = lay(F, a.addScaledVector(b, step * (0.7 + R() * 0.6)).toArray(), 0.004); pts.push(p); if (deep < 2 && R() < 0.34 && i < left - 1) walk(p, b.clone().applyAxisAngle(up, (R() < 0.5 ? -1 : 1) * 1.1).toArray(), Math.ceil((left - i) * 0.6), w * 0.75, deep + 1); }
      if (pts.length < 2) return; const m = Math.max(3, pts.length * 2); S.tube(pts.map((q) => lay(F, q, -r * 0.5)), (t) => r * 1.9 * w * (1 - t * 0.85), 1, {}, 5, m); S.tube(pts.map((q) => lay(F, q, r * 0.62 * w)), (t) => r * w * (1 - t * 0.9), 0, {}, 5, m); };
    walk(lay(F, p0, 0.004), d0, n, 1, 0); ends.push(S.i.length);
  }
  const g = S.build(); g.userData.ends = ends; return g;
}
const crackCoat = (swim) => { const m = coat({ ...palette([{ c: 0xffa022, r: 0.9 }, { c: 0x2a0806, r: 0.9 }]), ...swim, uFill: { value: 2 }, uRim: { value: 0 } }, { q: 0, swim: !!swim }); return m; };
/** Long soft things with spring motion: whiskers, tassels. list: [{ pts, r(t), m, out }]; they live in the frame of `root`, fixed to `body`. */
class Strands {
  constructor(list, mat, root, { n = 6, stiff = 60, q = 1, sides = 8, wind = 1, sag = 9 } = {}) {
    this.n = n; this.stiff = stiff; this.wind = wind; this.sag = sag; const S = shape(q), J = [], W = []; this.L = [];
    for (const [k, { pts, r, m, more }] of list.entries()) {
      const c = curve(pts), P = Array.from({ length: n + 1 }, (_, i) => c(i / n)), b0 = S.p.length / 3; S.tube(Array.from({ length: 25 }, (_, i) => c(i / 24).toArray()), r, m, {}, sides, n * 5); const end = S.p.length / 3;
      const put = (t) => { const x = clamp(t, 0, 0.9999) * n - 0.5, i = Math.floor(x), f = x - i; J.push(k * n + clamp(i, 0, n - 1), k * n + clamp(i + 1, 0, n - 1), 0, 0); W.push(1 - f, f, 0, 0); };
      const len = S.u[(end - 1) * 2 + 1] || 1; for (let i = b0; i < end; i++) put(S.u[i * 2 + 1] / len); if (more) { more(S, c(1), c(0.98)); for (let i = end; i < S.p.length / 3; i++) put(1); }
      this.L.push({ rest: P, dir: P.slice(1).map((p, i) => p.clone().sub(P[i])), len: P.slice(1).map((p, i) => p.distanceTo(P[i])), at: P.map((p) => p.clone()), old: P.map((p) => p.clone()), bend: P.map((p, i) => (i && i < n ? p.clone().sub(P[i - 1].clone().add(P[i + 1]).multiplyScalar(0.5)) : new V())) });
    }
    const g = S.build(); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(J), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(W), 4));
    const o = (this.mesh = new THREE.SkinnedMesh(g, mat)); o.castShadow = true; o.frustumCulled = false; const B = []; for (const s of this.L) for (let i = 0; i < n; i++) { const b = new THREE.Bone(); b.position.copy(s.rest[i]); b.matrixAutoUpdate = false; b.updateMatrix(); o.add(b); B.push(b); } root.add(o); o.updateMatrixWorld(true); o.bind(new THREE.Skeleton(B), o.matrixWorld.clone()); this.B = B; this.fresh = true;
    this.t = new V(); this.d = new V(); this.e = new V(); this.q = new THREE.Quaternion(); this.r = new THREE.Quaternion(); this.one = new V(1, 1, 1); this.p = new V(); this.s = new V();
  }
  // M: the body in the frame of the strands; push: wind and the pull of curves
  step(dt, M, push, wave) {
    M.decompose(this.p, this.r, this.s); const k = this.s.x, { n, t, d, e } = this, h = min(dt, 0.033), sub = 2, hh = h / sub; if (this.fresh) { for (const s of this.L) for (let i = 0; i <= n; i++) s.old[i].copy(s.at[i].copy(s.rest[i]).applyMatrix4(M)); this.fresh = false; }
    for (let u = 0; u < sub; u++) for (const [si, s] of this.L.entries()) {
      s.at[0].copy(s.rest[0]).applyMatrix4(M); s.old[0].copy(s.at[0]);
      for (let i = 1; i <= n; i++) { const p = s.at[i], o = s.old[i], f = i / n; t.copy(s.rest[i]).applyMatrix4(M); d.copy(p).sub(o).multiplyScalar(exp(-2.6 * hh)); o.copy(p); p.add(d); e.copy(t).sub(p).multiplyScalar(this.stiff * (1.25 - f)); e.addScaledVector(push, this.wind * f * k); e.y -= this.sag * f * 0.4; if (wave) { const a = wave.t * wave.f - i * 1.1 + si * 1.7; e.x += sin(a) * wave.a * f; e.y += cos(a * 0.8) * wave.a * f; } p.addScaledVector(e, hh * hh); }
      for (let i = 1; i < n; i++) { d.copy(s.at[i - 1]).add(s.at[i + 1]).multiplyScalar(0.5).add(e.copy(s.bend[i]).multiplyScalar(k).applyQuaternion(this.r)).sub(s.at[i]).multiplyScalar(0.3); s.at[i].add(d); }
      for (let it = 0; it < 3; it++) for (let i = 0; i < n; i++) { const a = s.at[i], b = s.at[i + 1], L = s.len[i] * k; d.copy(b).sub(a); const l = d.length() || 1, m = (l - L) / l; if (i) { a.addScaledVector(d, m * 0.4); b.addScaledVector(d, -m * 0.6); } else b.addScaledVector(d, -m); }
    }
    this.L.forEach((s, j) => { for (let i = 0; i < n; i++) { const b = this.B[j * n + i]; t.copy(s.dir[i]).applyQuaternion(this.r).normalize(); d.copy(s.at[i + 1]).sub(s.at[i]).normalize(); this.q.setFromUnitVectors(t, d).multiply(this.r); b.matrix.compose(s.at[i], this.q, this.s); b.matrixWorldNeedsUpdate = true; } });
  }
  dispose() { this.mesh.skeleton.dispose(); }
}
const CACHE = new Map(), once = (key, f) => { let g = CACHE.get(key); if (!g) CACHE.set(key, (g = f())); return g; }; // shapes stay for the next race
// eyes and brows with the painted, moving face of the drivers
function faceOf(U, q, brow) { const V4 = (...a) => ({ value: new THREE.Vector4(...a) }), f = { uF0: V4(0, 0, 0, 0), uF1: V4(0, 0, 0, 0), uF2: V4(1, 0, 0, 0), uCheek: V4(0, 0, 0, 1), uJaw: V4(0, 0, 0, 0), uCorner: V4(0, -9, 0, 0.01), uBrowP: V4(...brow), uMo: V4(0, 0, 0, -99), uMp: V4(0, 0, 0, 0), uLook: { value: new THREE.Vector2() } }; return { mat: coat({ ...U, ...f }, { q, face: 1 }), lids: f.uF0.value, mood: f.uF1.value, iris: f.uF2.value, to: f.uLook.value }; }
class Giant {
  constructor(id, q, look) { const { k, y } = GIANTS[id]; this.id = id; this.q = q; this.k = k; this.y = y; this.root = new THREE.Group(); this.body = group(this.root, [0, y, 0]); this.skin = group(this.body); this.skin.scale.setScalar(k); this.U = colours(look); this.mats = []; this.mat = this.own(coat({ ...this.U }, { q })); this.push = new V(); this.M = new THREE.Matrix4(); this.wake = 0; this.down = 0; this.roll = 0; this.pitch = 0; this.turn = 0; this.rage = 0; }
  own(m) { adopt(m); this.mats.push(m); return m; }
  // the crack mesh of a body; stage by stage with the pieces lost
  cracks(g, parent, swim) { const mat = this.own(crackCoat(swim)), o = add(g, mat, parent, null, false); o.receiveShadow = false; o.visible = false; (this.crack ||= []).push(o); return o; }
  common(dt, T, s) {
    this.rage = damp(this.rage, s.beaten ? 0 : s.lost >= 4 ? 1 : s.lost / 8, 3, dt); this.wake = damp(this.wake, s.beaten ? 0 : s.awake || s.hurt > 0 ? 1 : 0, 7, dt);
    const glow = this.rage * (0.75 + 0.25 * sin(T * 9) * sin(T * 3.7)) + (s.hurt || 0) * 0.8; for (const o of this.crack || []) { const e = o.geometry.userData.ends, n = min(e.length, Math.ceil((s.lost / 4) * e.length)); o.visible = n > 0 && !s.beaten; o.geometry.setDrawRange(0, n ? e[n - 1] : 0); o.material.uniforms.uFill.value = 1.6 + glow * 5; }
    this.push.set(-(s.steer || 0) * 26, 0, 6 + (s.v || 0) * 0.5);
  }
  inRoot() { this.body.updateMatrix(); this.skin.updateMatrix(); return this.M.multiplyMatrices(this.body.matrix, this.skin.matrix); }
  // how the whole body stands, rocks and falls. s.yaw: turned to the chaser, s.shake: rattled, s.u: 0..1 through the blow itself
  pose(dt, T, s) {
    const b = this.body, down = (this.down = damp(this.down, s.beaten ? 1 : 0, 3.5, dt)), yaw = s.yaw || 0, shake = s.shake || 0, st = s.steer || 0, warn = s.hot ? 0 : s.warn || 0, dir = s.dir || 1;
    if (this.id === 'daruma') { // rocks on his round bottom, leans hard before he swings, lies down when beaten
      const lean = s.hot ? -dir * sin((s.u || 0) * PI) * 1.15 : warn ? dir * warn * 0.55 + sin(T * 30) * 0.05 * warn : sin(T * 3.3) * 0.11 - st * 0.1; this.roll = damp(this.roll, lean, s.hot ? 22 : 7, dt);
      b.rotation.set(sin(T * 2.2) * 0.06 - down * 0.2, yaw, this.roll * (cos(yaw) >= 0 ? 1 : -1) + shake + down * (1.35 + sin(T * 2.6) * 0.16)); b.position.set(down * 0.5, this.y + down * 0.75, 0);
    } else if (this.id === 'namazu') { // rears up and thumps; belly up when beaten
      const rear = s.hot ? (s.t < 0.5 ? min(1, s.t * 6) * 0.3 - 0.3 * max(0, 1 - s.t * 6) : 0) : -sin(warn * PI * 0.5) * 0.55; this.pitch = damp(this.pitch, rear, 12, dt); this.roll = damp(this.roll, st * -0.14, 8, dt);
      b.rotation.set(-this.pitch, yaw, this.roll + shake + down * (PI + sin(T * 1.7) * 0.07)); b.position.y = this.y + sin(this.turn * 0.5) * 0.14 + max(0, -this.pitch) * 1.4 - down * 0.2;
    } else { this.roll = damp(this.roll, st * -0.2 + dir * warn * 0.22, 6, dt); b.rotation.set(-0.04, yaw, this.roll + shake); b.position.y = this.y + sin(T * 2.7) * 0.2 - down * 0.35; }
  }
  dispose() { this.root.removeFromParent(); this.strands?.dispose(); this.rig?.dispose(); for (const m of this.mats) { m.dispose(); m.depth?.dispose(); } }
}

/* ---------- Namazu: asleep under his blanket, in his own wave ---------- */
const FISH = {
  [FUR]: { c: 0x3d6f8c, r: 0.16, k: 1 }, [FUR2]: { c: 0xf0e4c4, r: 0.24, k: 1 }, [FUR3]: { c: 0x20425e, r: 0.16, k: 1 }, [ROBE]: { c: 0x2f7f9c, r: 0.24, k: 1 }, [HAIR]: { c: 0x9fd3d8, r: 0.3, k: 0.8 }, [ROBE2]: cloth(0xfff2d8), [SASH]: cloth(0xe0301f), [MARK]: { c: 0xd98d84, r: 0.22, k: 1 }, [HORN]: { c: 0xffc04a, r: 0.3, m: 0.8, k: 0.6 },
  [LID]: { c: 0x35637f, r: 0.2, k: 1 }, [EYE]: { c: 0x7a5a08 }, [BROW]: { c: 0x16304a, r: 0.35, k: 0.6, pat: PAT.brow }, [BAG]: { c: 0xecc67c, r: 0.8, pat: PAT.straw, f: 14, sheen: 0.3 }, [MOUTH]: { c: 0x6a1a26, r: 0.4, k: 0.5 }, [NOSE]: { c: 0x16304a, r: 0.25, k: 1 }, [LAC]: { c: 0x1668a0, r: 0.1, k: 1 }, [LAC2]: { c: 0x0e3f78, r: 0.12, k: 1 }, [BAG2]: { c: 0xfffaf0, r: 0.4, k: 0.5 },
};
const SEAM = -0.1; // the line of the mouth
const fishHead = (F) => { F.ell(FUR, [0, 0.02, -0.84], [0.98, 0.5, 0.82]); F.both((s) => F.ell(FUR, [s * 0.66, -0.06, -0.86], [0.36, 0.3, 0.46], { k: 0.12 })); return F; };
const fishPaint = (F) => {
  const blot = [[0.0, -0.3, 0.34], [0.42, 0.25, 0.26], [-0.5, 0.0, 0.24], [-0.2, 0.75, 0.3], [0.3, 1.0, 0.22], [0.05, 1.5, 0.26], [-0.55, -0.95, 0.16], [0.6, -0.55, 0.15], [0.12, -1.25, 0.13]];
  F.paint(FUR3, (x, y, z) => { let d = 9; for (const [a, b, r] of blot) d = min(d, hypot(x - a, (z - b) * 0.8) - r - 0.05 * sin(x * 13 + z * 9)); return max(d, 0.02 - y); }); F.paint(FUR2, (x, y, z) => y + 0.17 + 0.05 * sin(z * 7) + max(0, z) * -0.05); return F;
};
function fishField() {
  const F = fishHead(new Flesh()); F.ell(FUR, [0, 0.03, 0.15], [0.82, 0.56, 0.95], { k: 0.3 }).ell(FUR, [0, 0.03, 0.95], [0.52, 0.46, 0.85], { k: 0.3 }).ell(FUR, [0, 0.05, 1.65], [0.24, 0.34, 0.75], { k: 0.25 }); F.both((s) => F.ell(FUR, [s * 0.44, 0.37, -1.1], [0.23, 0.19, 0.22], { k: 0.09 }));
  fishPaint(F); const L = F.L.slice(), G = new Flesh(); G.L = L; // G: whole, for laying things on
  F.box(FUR2, [0, SEAM - 0.5, -1.2], [1.5, 0.5, 0.78], 0.02, { cut: 1, k: 0.01 }).ell(MOUTH, [0, SEAM - 0.02, -0.98], [0.8, 0.16, 0.6], { cut: 1, k: 0.02 }); F.paint(MOUTH, (x, y, z) => max(hypot(x / 0.86, (y - SEAM) / 0.24, (z + 0.98) / 0.68) - 1, (F.eval(x, y, z, L) + 0.035)) * 0.5); return [F, G];
}
function fishParts(q) {
  const t0 = performance.now(), [F, G] = fishField(), uv = (x, y, z) => [Math.atan2(x, y) * 0.7, z], o = {}, k = DET[q];
  const S = shape(q); S.field(F, 0.062, 5200, uv);
  // fat lip along the edge of the mouth, nostrils, freckles of gold
  const rimAt = (t, y, out = 0) => { const a = (t - 0.5) * 2.9; return lay(G, [sin(a) * 1.0, y, -0.82 - cos(a) * 0.84], out); };
  S.tube(Array.from({ length: 23 }, (_, i) => rimAt(i / 22, SEAM + 0.045, 0.0)), (t) => 0.035 + 0.042 * sin(t * PI) ** 0.5, MARK, {}, 9, 34);
  for (const s of BOTH) { const p = lay(G, [s * 0.17, 0.14, -1.7], 0.0); S.ball([0.045, 0.035, 0.045], NOSE, { p }, 8, 6); for (const [x, z, r] of [[0.7, -0.75, 0.035], [0.78, -0.55, 0.026], [0.62, -0.5, 0.022], [0.8, -0.95, 0.024]]) S.ball([r, r * 0.6, r], HORN, { p: lay(G, [s * x, 0.3, z], 0.002) }, 8, 5); }
  // the blanket: red and cream squares, a stuffed hem, and it never slips
  drape(S, G, 32, 20, (u, v) => { const a = (u - 0.5) * 3.5; return [sin(a) * 0.95, cos(a) * 0.66 + 0.03, -0.42 + v * 1.36 + 0.05 * cos(a * 2)]; }, (u, v) => 0.05 + 0.012 * sin(u * 25) * sin(v * 19), [ROBE2, SASH], (u, v) => sin(u * TAU * 4) * sin(v * TAU * 2.5) * 0.09, [0.045, SASH]);
  // fins on the back, tail like a fan
  for (let i = 0; i < 3; i++) S.petal(0.46 - i * 0.08, 0.3, 0.06, [ROBE, HAIR, (x, y) => y - 0.25 + i * 0.05], { p: lay(G, [0, 0.6, 1.08 + i * 0.2], -0.06), r: [0.75, 0, 0], curl: 0.3 }, 9, 8);
  for (const [a, l] of [[0.35, 0.92], [0.85, 0.8], [1.35, 0.66], [1.85, 0.72], [2.35, 0.86]]) S.petal(l, 0.42, 0.055, [ROBE, HAIR, (x, y) => y - l * 0.6 + 0.04 * cos(x * 40)], { p: [0, 0.04, 2.22], r: [a, 0, 0], M: place({ p: [0, 0.04, 2.22], r: [a, 0, 0] }).multiply(place({ r: [0, PI / 2, 0] })), curl: 0, root: 0.6, tip: 0.35 }, 10, 9);
  o.skin = S.build(); const n0 = S.tris; if (k > 0.7) o.skin = lighter(o.skin, min(1, [0, 8200, 12500][q] / n0), 0.02, true);
  // lower jaw, turning at its corners
  const J = fishHead(new Flesh()); for (const p of J.L) p.m = FUR2; J.box(FUR2, [0, SEAM + 0.99, -0.8], [1.6, 1, 1.6], 0.01, { cut: 1, k: 0.02 }).box(FUR2, [0, 0, 0.52], [1.6, 1.5, 1], 0.01, { cut: 1, k: 0.02 }).ell(MOUTH, [0, SEAM + 0.02, -0.95], [0.74, 0.15, 0.56], { cut: 1, k: 0.03 }); J.paint(MOUTH, (x, y, z) => (hypot(x / 0.8, (y - SEAM - 0.02) / 0.21, (z + 0.95) / 0.62) - 1) * 0.5);
  const A = shape(q), org = [0, 0.1, 0.5]; A.field(J, 0.055, 1300, uv, { p: org }); A.tube(Array.from({ length: 21 }, (_, i) => { const p = rimAt(0.02 + (i / 20) * 0.96, SEAM - 0.05, -0.005); return [p[0], p[1] + org[1], p[2] + org[2]]; }), (t) => 0.03 + 0.05 * sin(t * PI) ** 0.5, MARK, {}, 9, 30); A.ball([0.34, 0.07, 0.36], TONGUE, { p: [0, SEAM - 0.05 + org[1], -1.0 + org[2]], r: [0.1, 0, 0] }, 14, 9); o.jaw = A.build();
  // eyes and brows
  const E = shape(max(1, q)), H = new Flesh(); H.L = G.L; for (const s of BOTH) { const r = 0.185, d = [-s * 0.28, -0.35, 1], c = [s * 0.45, 0.4, -1.16], M = stick(H, c.map((x, i) => x - d[i] * 1.2), d, r * 0.1, -s * 0.1); E.eye(r, r * 0.98, r * 0.62, [EYE, LID, () => -1], M.clone().multiply(new THREE.Matrix4().makeScale(s, 1, 1)), 22, 6); const a = place({ p: [0, 0, 0] }); a.copy(M); E.tube([[-0.2, 0.13, 0.0], [-0.05, 0.205, -0.03], [0.1, 0.2, -0.02], [0.23, 0.1, 0.04]].map(([x, y, z]) => new V(x * s, y, z - 0.04).applyMatrix4(a).toArray()), (t) => 0.026 + 0.022 * sin(t * PI), BROW, {}, 8, 10); }
  o.eyes = E.build();
  // side fin, hat, bubble
  const W = shape(q); for (let i = 0; i < 4; i++) W.petal(0.72 - i * 0.09, 0.34, 0.07, [ROBE, HAIR, (x, y) => y - 0.44 + i * 0.05], { M: place({ r: [0, 0, -1.25] }).multiply(place({ r: [0.5 + i * 0.38, 0, 0] })).multiply(place({ r: [0, PI / 2, 0] })), root: 0.5, curl: 0.12 }, 9, 8); o.fin = W.build();
  const T = shape(q); T.lathe(outline([[0.3, 0.015], [0.375, -0.02, 0.012], [0.385, 0.01, 0.012], [0.2, 0.12, 0.05], [0.07, 0.27, 0.05], [0.01, 0.285]], 0.02, 3, false), BAG, {}, 30).lathe(outline([[0.36, -0.018], [0.01, 0.06]], 0.01, 1, false), BAG, {}, 20); T.tube(Array.from({ length: 17 }, (_, i) => [cos((i / 16) * TAU) * 0.215, 0.115, sin((i / 16) * TAU) * 0.215]), 0.028, SASH, { ends: false }, 7, 36); T.ball(0.06, SASH, { p: [0, 0.3, 0] }, 12, 8); for (const s of BOTH) T.petal(0.17, 0.085, 0.03, SASH, { p: [s * 0.02, 0.12, 0.215], r: [0.5, 0, PI + s * 0.5], tip: 0.2 }, 7, 5); o.hat = T.build();
  o.crack = crackle(G, [[[0.35, 0.5, -0.62], [1, 0, -1]], [[-0.3, 0.5, -0.75], [-1, 0, -0.6]], [[0, 0.6, 1.0], [0.4, 0, 1]], [[0.7, 0.1, 1.0], [0, -0.2, 1]], [[-0.7, 0.2, 1.0], [0, 0.2, 1]], [[-0.85, 0.2, -0.4], [0, -0.4, -1]], [[0.85, 0.2, -0.4], [0, -0.4, -1]], [[0, 0.55, -0.6], [0, 0, -1]]], { seed: 11 });
  bakedGiants.ms['namazu' + q] = performance.now() - t0; return { ...o, hatAt: lay(G, [0.04, 0.6, -0.86], -0.02) };
}
// The wave he rides: a ring of water that keeps breaking outward. Its colours are fixed to the shape, only the places move.
class Swell {
  constructor(q, mat, root) {
    this.na = [48, 72, 96][q]; this.P = [[-1.5, 0.3], [-0.55, 0.42], [-0.1, 0.8], [0.3, 1.2], [0.66, 1.38], [1.0, 1.26], [1.14, 1.0], [0.86, 0.98], [0.74, 0.62], [0.95, 0.24], [1.45, 0.0]]; const S = new Shape(1), nj = this.P.length - 1; this.nj = nj;
    const row = (i, j) => [i, j, 0, 0, 1, 0, 0, 0]; for (const [a, b, m, f] of [[0, 2, [LAC2, LAC], (i, j) => 0.12 * sin(i * PI / 4 + j) - 0.02], [2, 3, [LAC, LAC2], (i, j) => 0.12 * sin(i * PI / 4 + 2 + j) - 0.02], [3, 4, [LAC, BAG2], (i, j) => (j - 0.5 + 0.45 * cos(i * PI / 4 + 0.4)) * 0.16], [4, 7, [BAG2, BAG2], () => -1], [7, 8, [BAG2, LAC], (i, j) => (j - 0.5 + 0.45 * cos(i * PI / 4)) * 0.12], [8, nj, [LAC, LAC2], (i, j) => 0.1 * sin(i * PI / 4 + j * 0.9) - 0.02]]) S.grid(this.na, b - a, (i, j) => [...row(i, j + a), f(i, j + a)], m);
    this.n = S.p.length / 3; this.id = new Uint16Array(this.n * 2); for (let i = 0; i < this.n; i++) { this.id[i * 2] = S.p[i * 3]; this.id[i * 2 + 1] = S.p[i * 3 + 1]; } const g = (this.g = new THREE.BufferGeometry()), s = S.build(); for (const k in s.attributes) g.setAttribute(k, s.attributes[k]);
    const I = []; for (let i = 0, k = s.index.array; i < k.length; i += 3) { const [a, b, c] = [k[i], k[i + 1], k[i + 2]], X = (q) => this.id[q * 2], Y = (q) => this.id[q * 2 + 1], z = (X(b) - X(a)) * (Y(c) - Y(a)) - (Y(b) - Y(a)) * (X(c) - X(a)); I.push(a, ...(z > 0 ? [b, c] : [c, b])); } g.setIndex(I); g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    this.m = add(g, mat, root, null, false); this.m.frustumCulled = false; this.X = new Float32Array((this.na + 1) * (nj + 1) * 3); this.N = new Float32Array(this.X.length); this.h = 1;
  }
  step(dt, T, calm, power) {
    this.h = damp(this.h, calm ? 0.35 : 1 + power * 0.45, 4, dt); const { na, nj, X, N, P } = this, w = nj + 1;
    for (let i = 0; i <= na; i++) { const a = ((i % na) / na) * TAU, s = sin(a), c = cos(a), back = max(0, -c), front = max(0, c), A = 1.86 - back * 0.3, L = c > 0 ? 3.6 : 3.9, nx = s / A, nz = -c / L, nl = hypot(nx, nz), ph = abs(s) * 2 - c * 4.2 + T * 5.2, h = this.h * (0.95 + front * 0.05 - back * 0.45 + 0.24 * sin(ph) + 0.09 * sin(i * 2.9 + T * 7)), curl = 0.85 + 0.3 * sin(ph + 0.7), claw = 0.17 * cos(i * PI / 4 + 0.4) + 0.06 * cos(i * PI * 0.5);
      for (let j = 0; j < w; j++) { const [r, y] = P[j], lip = j >= 5 && j <= 7 ? 1 : 0, R = r * (j > 2 && j < 9 ? curl : 1) + lip * claw, k = (i * w + j) * 3; X[k] = s * A + (nx / nl) * R; X[k + 1] = 0.04 + y * (j < nj ? h * 1.18 : 1) - lip * claw * 0.9 * h; X[k + 2] = 0.35 - c * L + (nz / nl) * R; } }
    for (let i = 0; i <= na; i++) for (let j = 0; j < w; j++) { const k = (i * w + j) * 3, l = (((i + na - 1) % na) * w + j) * 3, r = (((i + 1) % na) * w + j) * 3, u = (i * w + min(nj, j + 1)) * 3, d = (i * w + max(0, j - 1)) * 3, ax = X[r] - X[l], ay = X[r + 1] - X[l + 1], az = X[r + 2] - X[l + 2], bx = X[u] - X[d], by = X[u + 1] - X[d + 1], bz = X[u + 2] - X[d + 2]; let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax; const q = -127 / (hypot(x, y, z) || 1); N[k] = x * q; N[k + 1] = y * q; N[k + 2] = z * q; }
    const p = this.g.attributes.position, n = this.g.attributes.normal; for (let v = 0; v < this.n; v++) { const k = (this.id[v * 2] * w + this.id[v * 2 + 1]) * 3; for (let e = 0; e < 3; e++) { p.array[v * 3 + e] = X[k + e]; n.array[v * 4 + e] = N[k + e]; } } p.needsUpdate = n.needsUpdate = true;
  }
}
class Namazu extends Giant {
  constructor(q) {
    super('namazu', q, FISH); const P = once('fish' + q, () => fishParts(q)), sw = (this.sw = { uSwim: { value: new THREE.Vector4(0, 0.11, 0.05, 2.1) }, uBend: { value: new THREE.Vector4(0, 0, 0, -0.35) } }), B = this.skin;
    this.fish = this.own(coat({ ...this.U, ...sw }, { q, swim: 1 })); add(P.skin, this.fish, B); this.cracks(P.crack, B, sw); this.jaw = group(B, [0, -0.1, -0.5]); add(P.jaw, this.mat, this.jaw);
    const f = (this.face = faceOf(this.U, q, [0.45, 0.6, -1.2, 0.06])); this.own(f.mat); add(P.eyes, f.mat, B, null, false); this.fins = BOTH.map((s) => { const g = group(B, [s * 0.86, -0.12, -0.22]); g.scale.x = s; add(P.fin, this.mat, g); return g; });
    this.hat = group(B, P.hatAt); add(P.hat, this.mat, this.hat); this.tip = [new Spring(-0.12), new Spring(0.2), new Spring()];
    this.bubble = add(once('bubble' + q, () => new THREE.SphereGeometry(1, 20, 14)), this.own(new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.42, roughness: 0.05, clearcoat: 1, depthWrite: false })), B, [0.18, 0.12, -1.74], false); this.air = 0; this.grow = 0;
    const w = (s, p, len, r) => ({ pts: p.map(([x, y, z]) => [s * x, y, z]), r: (t) => r * (1 - t) ** 0.7 + 0.008, m: FUR3 }); this.strands = new Strands([...BOTH.map((s) => w(s, [[0.86, 0.0, -1.24], [1.25, 0.14, -1.6], [1.7, 0.22, -1.35], [2.02, 0.05, -0.7], [2.2, 0.1, 0.1], [2.3, 0.3, 0.8]], 0, 0.062)), ...BOTH.map((s) => w(s, [[0.36, -0.3, -1.46], [0.44, -0.46, -1.6], [0.58, -0.52, -1.5], [0.76, -0.46, -1.2], [0.92, -0.4, -0.9]], 0, 0.038))], this.mat, this.root, { q, stiff: 46, sag: 5, n: 8 });
    this.wave = new Swell(q, this.mat, this.root); this.turn = 0; this.look(0.016, 0, { v: 0, steer: 0, lost: 0 });
  }
  look(dt, T, s) {
    this.common(dt, T, s); const w = this.wake, f = this.face, hurt = s.hurt || 0, warn = s.warn || 0, sleep = 1 - w; this.turn += dt * (2.6 + (s.v || 0) * 0.07 + w * 1.5);
    const S = this.sw.uSwim.value, B = this.sw.uBend.value; S.x = this.turn; S.y = 0.1 + w * 0.05; S.z = 0.05 + (s.hot ? 0.09 : 0); B.x = damp(B.x, (s.steer || 0) * -0.13, 4, dt); B.y = damp(B.y, warn > 0 && !s.hot ? 0.16 : s.hot ? -0.12 : 0, 9, dt);
    // asleep: slow breath, one eye checks now and then whether it is morning yet
    const peek = sleep > 0.9 && !s.beaten && T % 7 > 6.2 ? 0.55 : 0, breath = sin(T * 1.7), dz = s.beaten ? 1 : 0; f.lids.set(clamp(sleep * 1.0 - peek + w * (hurt > 0.2 ? 0 : 0.34 - this.rage * 0.1), 0, 1), clamp(sleep + w * (hurt > 0.2 ? 0 : 0.22), 0, 1), w * (hurt > 0.2 ? 1 : -0.4 - this.rage * 0.6) + peek * 0.8, w * (hurt > 0.2 ? 1 : -0.4 - this.rage * 0.6)); if (dz) f.lids.set(0, 0, 0.6, 0.6); f.mood.set(0, sleep * 0.05, dz, 0); f.iris.x = hurt > 0.2 ? 0.6 : 1; f.to.set(sin(T * 0.9) * 0.4 * w, 0.1 * w);
    this.jaw.rotation.x = -(sleep * (0.09 + 0.07 * breath) + w * (0.05 + 0.06 * sin(T * 11) * this.rage + hurt * 0.25) + warn * (s.hot ? 0.1 : 0.42)); this.skin.scale.set(this.k * (1 + 0.012 * breath * sleep), this.k * (1 + 0.02 * breath * sleep), this.k);
    for (const [i, g] of this.fins.entries()) { const e = i ? 1 : -1; g.rotation.set(0.1 + sin(this.turn * 0.8 + i * 0.5) * 0.22, e * (-0.25 + cos(this.turn * 0.8) * 0.25), e * (0.1 + sin(this.turn * 0.8 + 1) * 0.3 + warn * 0.4)); }
    const h = this.tip; this.hat.rotation.set(h[0].to(-0.12 + w * 0.06, 90, 5, dt), 0.2, h[1].to(0.2 + (s.steer || 0) * 0.3 + hurt * sin(T * 26) * 0.5, 80, 4, dt)); this.hat.position.y = this.hatY ??= this.hat.position.y; this.hat.position.y += max(0, h[2].to(hurt > 0.5 ? 0.3 : 0, 120, 7, dt));
    // the sleep bubble, until somebody pops it
    this.grow = sleep > 0.8 && !s.beaten ? min(1, this.grow + dt * 0.7) : 0; const b = this.grow * (0.13 + 0.07 * breath); this.bubble.visible = b > 0.02; this.bubble.scale.set(b, b * 1.06, b); this.bubble.position.set(0.18 + b * 0.35, 0.13 + b * 0.3, -1.71 - b * 0.75);
    this.strands.step(dt, this.inRoot(), this.push, { t: T, f: 2.4 + w * 1.6, a: 7 + w * 7 }); this.wave.step(dt, T, s.beaten, warn);
  }
}

/* ---------- Dai: a wish doll the size of a house, on a cushion, on a cart ---------- */
const DOLL = {
  [FUR]: { c: 0xd9200f, r: 0.17, k: 1 }, [FUR2]: { c: 0xffe4c0, r: 0.4, k: 0.7 }, [FUR3]: { c: 0x9c130c, r: 0.2, k: 1 }, [HAIR]: { c: 0x1c1720, r: 0.62, k: 0.3, pat: PAT.fur, f: 8, sheen: 1 }, [BROW]: { c: 0x18141c, r: 0.7, pat: PAT.brow, sheen: 0.8 }, [EYE]: { c: 0x3a2018 }, [LID]: { c: 0xf0c8a0, r: 0.45, k: 0.5 }, [MARK]: { c: 0xffc04a, r: 0.26, m: 0.9, k: 0.7 },
  [NOSE]: { c: 0x18141c, r: 0.5, k: 0.5 }, [CORD]: { c: 0xf0d9a4, r: 0.8, pat: PAT.straw, f: 16, sheen: 0.4 }, [ROBE2]: { c: 0xfffaf0, r: 0.75, k: 0.1 }, [SASH]: cloth(0xffb52e), [ROBE]: cloth(0x4a2f7c, { f: 11 }), [LAC]: lac(0x1c1a26, { f: 0 }), [LAC2]: lac(0xb81812, { f: 0 }), [BAG]: { c: 0xf4cfa0, r: 0.75, k: 0.1 }, [BAG2]: { c: 0xd8301e, r: 0.7, pat: PAT.cloth, f: 14, sheen: 1 }, [TONGUE]: { c: 0xff9a80, r: 0.45, k: 0.6 },
};
function dollField() {
  const F = new Flesh(); F.ell(FUR, [0, 0.78, 0.04], [1.0, 0.78, 0.94]).ell(FUR, [0, 1.46, 0.03], [0.82, 0.72, 0.78], { k: 0.32 }).ell(FUR, [0, 0.26, 0.04], [0.8, 0.3, 0.76], { k: 0.2 });
  F.put(3, FUR, { M: place({ p: [0, 1.4, -0.52], r: [PI / 2 + 0.06, 0, 0], s: [1.06, 1, 0.94] }), k: 0.16 }, 0.6, 0.13, 0, 0); // the hood round the face
  const G = new Flesh(); G.L = F.L.slice(); F.ell(FUR2, [0, 1.4, -1.0], [0.57, 0.52, 0.36], { cut: 1, k: 0.05 }).ell(FUR2, [0, 1.35, -0.52], [0.46, 0.4, 0.26], { k: 0.06 }); F.both((s) => F.ell(FUR2, [s * 0.27, 1.24, -0.66], [0.16, 0.13, 0.13], { k: 0.07 })); F.ell(FUR2, [0, 1.37, -0.79], [0.1, 0.085, 0.1], { k: 0.05 });
  F.paint(FUR2, (x, y, z) => max((hypot(x / 0.585, (y - 1.4) / 0.53) - 1) * 0.5, z + 0.3)); F.paint(TONGUE, (x, y, z) => max(hypot(abs(x) - 0.36, y - 1.22) - 0.085, z + 0.4)); return [F, G];
}
function dollParts(q) {
  const t0 = performance.now(), [F, G] = dollField(), k = DET[q], o = {}, S = shape(q), uv = (x, y, z) => [Math.atan2(x, z), y], at = (a, y, out = 0) => lay(G, [sin(a) * 0.98, y, -cos(a) * 0.95], out); S.field(F, 0.062, 5600, uv);
  const line = (pts, r, m, n, out = 0.006, H = G) => { const c = curve(pts); S.tube(Array.from({ length: n + 1 }, (_, i) => lay(H, c(i / n).toArray(), out)), r, m, {}, 7, n); };
  // gold round the face, folds of the robe on the belly, wind and waves on the sides
  S.tube(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU, p = stick(F, [sin(a) * 0.585, 1.4 + cos(a) * 0.53, -4], [0, 0, 1], -0.008).elements; return [p[12], p[13], p[14]]; }), 0.03, MARK, { ends: false }, 7, 64);
  for (const s of BOTH) { for (let i = 0; i < 3; i++) line([[s * (0.1 + i * 0.17), 0.86 - i * 0.02, -0.95], [s * (0.2 + i * 0.2), 0.6, -0.95], [s * (0.16 + i * 0.19), 0.34, -0.9]], (t) => 0.045 * sin(0.35 + t * 2.6), MARK, 14);
    const curl = (a0, y0, r, d) => Array.from({ length: 12 }, (_, i) => { const t = i / 11, w = -0.8 + t * 5.6, e = r * (1 - t * 0.78); return at(s * (a0 + (d * cos(w) * e) / 0.95), y0 + sin(w) * e, 0); }); line(curl(1.75, 1.24, 0.3, 1), (t) => 0.045 * (1.1 - t * 0.7), MARK, 26); line(curl(1.35, 0.5, 0.2, -1), (t) => 0.034 * (1.1 - t * 0.7), MARK, 20); line([at(s * 1.15, 1.9, 0), at(s * 1.7, 1.84, 0), at(s * 2.2, 1.66, 0)], (t) => 0.04 * sin(0.3 + t * 2.7), MARK, 10); }
  // moustache and side whiskers, painted thick
  for (const s of BOTH) { const m = (pts, r, n) => line(pts, r, HAIR, n, 0.012, F); m([[s * 0.04, 1.27, -0.9], [s * 0.18, 1.24, -0.9], [s * 0.34, 1.18, -0.85], [s * 0.48, 1.3, -0.8], [s * 0.42, 1.36, -0.8]], (t) => 0.055 * (1.1 - t) + 0.008, 16); m([[s * 0.46, 1.16, -0.75], [s * 0.4, 1.06, -0.75], [s * 0.3, 1.0, -0.75]], (t) => 0.05 * sin(0.4 + t * 2.4), 8); S.ball([0.022, 0.018, 0.02], NOSE, { p: lay(F, [s * 0.04, 1.33, -0.9], 0) }, 7, 5); }
  // the plaster on the back of somebody who has never fallen over
  const patch = (a, y, roll, w, h, m, out) => { const c = cos(roll), e = sin(roll); drape(S, G, 12, 6, (u, v) => { const x = (u - 0.5) * w, z = (v - 0.5) * h; return at(PI + a + (x * c - z * e) / 0.95, y + x * e + z * c); }, (u, v) => out + 0.012 * min(1, sin(u * PI) * 4) * min(1, sin(v * PI) * 4), m); }; patch(0.36, 1.62, 0.7, 0.78, 0.24, BAG, 0.012); patch(0.36, 1.62, -0.85, 0.78, 0.24, BAG, 0.03); patch(0.36, 1.62, -0.85, 0.26, 0.19, ROBE2, 0.042); patch(-0.75, 1.2, 0.5, 0.46, 0.16, BAG, 0.012);
  // a holy rope round the belly with paper streamers and a knot as big as his opinion of himself
  const rope = (a, out) => at(a, 0.74 + 0.04 * cos(a), out); for (let j = 0; j < 3; j++) S.tube(Array.from({ length: 121 }, (_, i) => { const a = (i / 120) * TAU, w = a * 13 + (j * TAU) / 3, p = rope(a, 0.055 + 0.05 * cos(w)); return [p[0], p[1] + 0.05 * sin(w), p[2]]; }), 0.056, CORD, { ends: false }, 6, 120);
  for (const a of [-2.3, -1.55, 1.55, 2.3]) { const p = rope(a, 0.12); S.plate([[-0.07, 0], [0.07, 0], [0.07, -0.16], [0.15, -0.16], [0.15, -0.34], [0.23, -0.34], [0.17, -0.52], [0.06, -0.46], [0.06, -0.3], [-0.02, -0.3], [-0.02, -0.13], [-0.07, -0.13]], 0.022, ROBE2, { p, r: [0, PI - a, 0], s: [1.05, 1, 1], bend: (v) => { v.z += v.y * -0.12 + sin(v.y * 14) * 0.02; } }); }
  const knot = rope(PI, 0.13); for (const s of BOTH) { S.tube([[0, 0, 0], [s * 0.2, 0.2, 0.06], [s * 0.48, 0.2, 0.08], [s * 0.52, 0.0, 0.08], [s * 0.26, -0.06, 0.05], [0, 0, 0.02]].map(([x, y, z]) => [knot[0] + x, knot[1] + y, knot[2] + z]), 0.075, CORD, {}, 9, 26); } S.ball([0.14, 0.12, 0.1], CORD, { p: [knot[0], knot[1], knot[2] + 0.03] }, 14, 10);
  o.skin = S.build(); if (k > 0.7) o.skin = lighter(o.skin, min(1, [0, 8800, 13500][q] / S.tris), 0.02, true); o.knot = knot;
  // the beard is a jaw: it goes up and down when he is cross. Behind it, teeth.
  const A = shape(q), org = [0, 1.12, -0.66]; for (let j = 0; j < 4; j++) for (let i = 0, n = 11 - j * 2; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, l = (0.86 - x * x * 0.42) * (1 - j * 0.17); A.petal(l, 0.21, 0.12, HAIR, { p: [x * (0.33 - j * 0.045), -0.03 + x * x * 0.1 - j * 0.012, -0.1 + x * x * 0.1 - j * 0.045], r: [0.62 - x * x * 0.12 + j * 0.05, 0, PI + x * (0.62 - j * 0.05) + (i % 2 ? 0.05 : -0.05)], tip: 0.88, root: 0.35, curl: 0.42 + (i % 2) * 0.1 }, 8, 8); }
  A.tube([[-0.21, 0.035, -0.09], [-0.1, 0.005, -0.15], [0, -0.005, -0.17], [0.1, 0.005, -0.15], [0.21, 0.035, -0.09]], (t) => 0.03 + 0.014 * sin(t * PI), TONGUE, {}, 8, 14); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.058; A.ball([0.029, 0.035, 0.022], TOOTH, { p: [x, 0.035 + x * x * 0.4, -0.12 + x * x * 1.2] }, 8, 6); } o.beard = A.build();
  const E = shape(max(1, q)); { E.ball([0.2, 0.1, 0.06], MOUTH, { p: [0, 1.17, -0.735] }, 16, 10); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.06; E.ball([0.03, 0.036, 0.022], TOOTH, { p: [x, 1.215 - x * x * 0.3, -0.785 + x * x * 1.1] }, 8, 6); }}
  for (const s of BOTH) { const r = 0.185, M = stick(F, [s * 0.255, 1.535, -4], [0, 0, 1], r * 0.06, 0); E.eye(r, r * 1.08, r * 0.5, [EYE, LID, () => -1], M.clone().multiply(new THREE.Matrix4().makeScale(s, 1, 1)), 24, 6); const B = [[0.02, 0.17, -0.1], [0.12, 0.28, -0.12], [0.3, 0.33, -0.09], [0.46, 0.24, -0.0], [0.5, 0.15, 0.05]].map(([x, y, z]) => [s * (0.03 + x), 1.48 + y, -0.745 + z]); E.tube(B, (t) => 0.05 + 0.045 * sin(min(1, t * 1.2) * PI) - t * 0.035, BROW, { flat: 0.75, up: [0, 0, 1] }, 10, 18); for (let i = 0; i < 3; i++) E.petal(0.2 - i * 0.02, 0.09, 0.06, BROW, { p: [s * (0.3 + i * 0.08), 1.77 - i * 0.025, -0.83 + i * 0.03], r: [-0.1, 0, -s * (0.75 + i * 0.3)], tip: 0.9 }, 7, 6); }
  o.eyes = E.build();
  // a crown for a much smaller head
  const C = shape(q); C.lathe(outline([[0.17, 0], [0.205, 0, 0.012], [0.215, 0.05, 0.012], [0.2, 0.07, 0.01], [0.2, 0.09], [0.17, 0.09]], 0.012, 2, false), GOLD, {}, 26); C.ball([0.165, 0.11, 0.165], BAG2, { p: [0, 0.07, 0] }, 16, 9); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; C.petal(0.17, 0.12, 0.035, GOLD, { M: place({ r: [0, a, 0] }).multiply(place({ p: [0, 0.06, 0.195], r: [0.14, 0, 0] })), tip: 0.95, root: 0.2 }, 8, 6); C.ball(0.028, LAC2, { p: [sin(a) * 0.222, 0.235, cos(a) * 0.222] }, 9, 6); } o.crown = C.build();
  // cushion and toy wagon
  const Z = shape(q), U = new Flesh(); U.box(ROBE, [0, 0.5, 0], [0.86, 0.09, 0.86], 0.09, { k: 0.02 }); for (const a of BOTH) for (const b of BOTH) U.ell(ROBE, [a * 0.84, 0.53, b * 0.84], [0.17, 0.09, 0.17], { k: 0.12 }); U.ell(ROBE, [0, 0.62, 0], [0.8, 0.1, 0.8], { k: 0.1 }); Z.field(U, 0.07, 900, (x, y, z) => [x, z]);
  for (const a of BOTH) for (const b of BOTH) { Z.ball(0.06, SASH, { p: [a * 0.99, 0.55, b * 0.99] }, 10, 7); Z.lathe(outline([[0.005, -0.22], [0.085, -0.23, 0.012], [0.055, -0.03, 0.02], [0.02, 0.01]], 0.02, 2, false), SASH, { p: [a * 1.03, 0.53, b * 1.03], r: [b * -0.35, 0, a * 0.35] }, 12); }
  Z.plate([[-0.8, -0.98], [0.8, -0.98], [0.92, -0.86], [0.92, 0.86], [0.8, 0.98], [-0.8, 0.98], [-0.92, 0.86], [-0.92, -0.86]], 0.14, [LAC2, LAC, (x, y, z) => abs(z) - 0.05], { p: [0, 0.35, 0], r: [PI / 2, 0, 0], bevel: 0.04 }); for (const s of BOTH) { Z.tube([[s * 0.93, 0.35, -0.8], [s * 0.93, 0.35, 0.8]], 0.026, GOLD, {}, 6, 3); Z.tube([[s * 0.76, 0.35, 0.985], [-s * 0.0, 0.35, 0.985]], 0.026, GOLD, {}, 6, 3); Z.tube([[0, 0.3, s * 0.62], [0, 0.31, s * 0.62]], 0.02, GOLD, {}, 5, 2); }
  o.base = Z.build();
  const X = shape(q); for (const s of BOTH) { X.lathe(outline([[0.12, -0.12], [0.27, -0.12, 0.02], [0.33, -0.1, 0.04], [0.33, 0.1, 0.04], [0.27, 0.12, 0.02], [0.12, 0.12]], 0.03, 3, false), [LAC, GOLD, (x, y, z) => 0.016 - abs(hypot(x, z) - 0.275)], { p: [s * 0.98, 0, 0], r: [0, 0, PI / 2] }, 30); X.lathe(outline([[0.16, -0.09], [0.02, -0.09]], 0.01, 1, false), LAC2, { p: [s * 0.98, 0, 0], r: [0, 0, PI / 2] }, 20); X.lathe(outline([[0.02, 0.1], [0.3, 0.1]].reverse(), 0.01, 1, false), LAC2, { p: [s * 0.98, 0, 0], r: [0, 0, PI / 2] }, 20); for (let i = 0; i < 4; i++) { const a = (i / 4) * PI; X.tube([[s * 1.09, cos(a) * 0.26, sin(a) * 0.26], [s * 1.09, -cos(a) * 0.26, -sin(a) * 0.26]], 0.026, GOLD, {}, 6, 2); } X.ball([0.07, 0.08, 0.08], GOLD, { p: [s * 1.1, 0, 0] }, 12, 8); } X.tube([[-0.95, 0, 0], [0.95, 0, 0]], 0.06, LAC, {}, 8, 2); o.axle = X.build();
  o.crack = crackle(G, [[[0.75, 1.75, -0.3], [-0.3, -1, 0.4]], [[-0.4, 1.9, 0.6], [0.6, -1, 0]], [[-0.9, 0.6, -0.5], [0.4, 0.6, -0.2]], [[0.9, 0.5, 0.45], [0, 1, 0.3]], [[0.1, 0.35, -0.95], [0.6, 0.5, 0]], [[-0.75, 0.6, 0.7], [0.3, 1, 0]], [[-0.7, 1.8, 0.1], [-0.3, -1, 0]], [[0.3, 0.3, 0.95], [-0.5, 0.4, 0]]], { seed: 5, r: 0.034 });
  bakedGiants.ms['doll' + q] = performance.now() - t0; return o;
}
class Doll extends Giant {
  constructor(q) {
    super('daruma', q, DOLL); const P = once('doll' + q, () => dollParts(q)), B = (this.in = group(this.skin, [0, 0.62 - this.y / this.k, 0])), low = group(this.root); low.scale.setScalar(this.k); add(P.skin, this.mat, B); this.cracks(P.crack, B);
    this.jaw = group(B, [0, 1.12, -0.66]); add(P.beard, this.mat, this.jaw); const f = (this.face = faceOf(this.U, q, [0.2, 1.72, -0.85, 0.07])); this.own(f.mat); f.iris.w = -1; add(P.eyes, f.mat, B, null, false);
    this.crown = group(B, [0.12, 2.1, 0.0]); add(P.crown, this.mat, this.crown); this.tip = [new Spring(), new Spring(-0.22), new Spring()]; this.squash = new Spring(1);
    this.base = add(P.base, this.mat, low); this.wheels = BOTH.map((s) => { const o = add(P.axle, this.mat, low, [0, 0.33, s * 0.6]); return o; });
    const c = P.knot, tuft = (S, p, b) => { const M = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, -1, 0), p.clone().sub(b).normalize())).setPosition(p); S.ball(0.085, SASH, { M }, 12, 8); S.lathe(outline([[0.005, -0.34], [0.13, -0.35, 0.015], [0.08, -0.08, 0.03], [0.03, 0]], 0.02, 2, false), [SASH, MARK, (x, y) => 0.02 - abs(y + 0.1)], { M }, 14); };
    this.strands = new Strands(BOTH.map((s) => ({ pts: [[c[0] + s * 0.06, c[1] - 0.04, c[2] + 0.02], [c[0] + s * 0.16, c[1] - 0.16, c[2] + 0.14], [c[0] + s * 0.24, c[1] - 0.34, c[2] + 0.2], [c[0] + s * 0.28, c[1] - 0.5, c[2] + 0.22]].map(([x, y, z]) => [x, y + 0.62 - this.y / this.k, z]), r: () => 0.045, m: CORD, more: tuft })), this.mat, this.root, { q, n: 5, stiff: 24, sag: 22, wind: 0.8 }); this.look(0.016, 0, { v: 0, steer: 0, lost: 0 });
  }
  look(dt, T, s) {
    this.common(dt, T, s); const f = this.face, hurt = s.hurt || 0, warn = s.hot ? 0 : s.warn || 0, r = this.rage, sure = s.beaten ? 0 : 1; for (const w of this.wheels) w.rotation.x -= ((s.v || 0) * dt) / (0.33 * this.k);
    // very sure of himself; when beaten, the second eye has its wish at last
    f.iris.w = s.beaten ? 0 : -1; f.iris.y = damp(f.iris.y, s.beaten ? 1 : 0, 3, dt); f.iris.x = hurt > 0.2 ? 0.62 : 1; const br = s.beaten ? 0.8 : hurt > 0.2 ? 0.9 : -0.25 - r * 0.6 - warn * 0.3, lid = s.beaten ? 0 : hurt > 0.2 ? 0 : 0.12 + r * 0.1; f.lids.set(0, lid, br * 0.8, br + (sure && r < 0.3 ? 0.2 * sin(T * 0.8) : 0)); if (T % 4 < 0.12) f.lids.y = 1; f.mood.y = s.beaten ? 0.7 : 0; f.to.set(sin(T * 0.7) * 0.3, (s.dir && warn ? 0 : 0.05)); if (warn) f.to.x = (s.dir || 0) * 0.8;
    const jaw = s.beaten ? 0.35 : hurt * 0.5 + warn * 0.38 + (s.hot ? 0.5 : 0) + r * 0.12 * (1 + sin(T * 13)) + max(0, sin(T * 1.9)) * 0.04; this.jaw.position.y = 1.12 - jaw * 0.16; this.jaw.rotation.set(jaw * 0.3, 0, sin(T * 3.3) * 0.03);
    const h = this.tip; this.crown.rotation.set(h[0].to((s.v || 0) * -0.001 + hurt * 0.4 * sin(T * 21), 110, 5, dt), 0, h[1].to(-0.22 - this.body.rotation.z * 0.8, 70, 3.5, dt)); this.crown.position.y = 2.1 + max(0, h[2].to(hurt > 0.5 ? 0.35 : 0, 130, 7, dt)); const q = this.squash.to(1 + hurt * 0.12 * sin(T * 24) - warn * 0.05, 160, 9, dt); this.in.scale.set(2 - q, q, 2 - q);
    this.strands.step(dt, this.inRoot(), this.push);
  }
}

/* ---------- Kuro: the small one's own body on a cloud of his making, with real wings and the big fan ---------- */
function kuroParts(q, big) {
  const o = {}, S = shape(q);
  // one wing, right side, from the shoulder: arm, three rows of feathers
  S.tube([[0, 0, 0], [0.36, 0.3, 0.1], [0.82, 0.42, 0.16], [1.3, 0.3, 0.2]], (t) => 0.085 - t * 0.05, HAIR, {}, 8, 14);
  const arm = curve([[0, 0, 0], [0.36, 0.3, 0.1], [0.82, 0.42, 0.16], [1.3, 0.3, 0.2]]), row = (n, l0, l1, w, m, z, a0, a1, tip) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), p = arm(0.06 + t * 0.94); S.petal(l0 + (l1 - l0) * sin(t * 1.9), w, 0.05, m(i), { p: [p.x, p.y - 0.02, p.z + z + i * 0.004], r: [0.12, 0, -(a0 + (a1 - a0) * t ** 1.3)], tip, root: 0.45, curl: 0.12 }, 8, 9); } };
  row(11, 0.62, 1.2, 0.26, () => [HAIR, BAG, (x, y) => 0.02 - abs(y - 0.56)], 0.0, PI + 0.15, PI - 1.95, 0.55); row(9, 0.42, 0.72, 0.24, () => BAG, 0.05, PI + 0.12, PI - 1.75, 0.6); row(8, 0.24, 0.36, 0.2, (i) => (i % 2 ? HAIR : BAG), 0.09, PI + 0.1, PI - 1.5, 0.7); o.wing = S.build();
  // the feather fan
  const A = shape(q); A.tube([[0, -0.24, 0], [0, 0.42, 0]], (t) => 0.036 + 0.012 * cos(t * 6), LAC2, {}, 8, 8); A.ball([0.1, 0.09, 0.06], GOLD, { p: [0, 0.44, 0] }, 12, 8); A.ball(0.05, SASH, { p: [0, -0.27, 0] }, 10, 7); for (const s of BOTH) A.petal(0.3, 0.07, 0.03, SASH, { p: [0, -0.28, 0], r: [0.2, 0, PI + s * 0.25], tip: 0.2 }, 6, 6);
  for (let i = 0; i < 11; i++) { const a = (i - 5) * 0.255; A.petal(0.98 - abs(i - 5) * 0.035, 0.3, 0.05, [LEAF, MARK, (x, y) => y - 0.7 + 0.05 * cos(x * 30)], { p: [sin(a) * 0.05, 0.43, abs(i - 5) * -0.006 + (i % 2) * 0.012], r: [0, 0, -a], tip: 0.55, root: 0.5 }, 8, 9); } for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.32; for (const z of BOTH) A.petal(0.42, 0.17, 0.035, [ROBE2, SASH, (x, y) => y - 0.3], { p: [sin(a) * 0.04, 0.42, z * 0.04], r: [z * 0.04, 0, -a], tip: 0.7 }, 7, 6); } o.fan = A.build();
  // the cloud: curls of cream with a blue belly
  const F = new Flesh(false); const L = [[0, -0.02, 0.1, 0.62, 0.24, 0.6], [-0.55, -0.02, 0.0, 0.36, 0.22, 0.4], [0.56, 0.0, 0.1, 0.38, 0.24, 0.42], [-0.3, 0.02, -0.5, 0.36, 0.2, 0.3], [0.34, -0.02, -0.52, 0.34, 0.2, 0.3], [-0.42, 0.03, 0.6, 0.4, 0.24, 0.36], [0.4, 0.0, 0.66, 0.38, 0.22, 0.36], [0, 0.0, 0.98, 0.32, 0.18, 0.32], [0.08, -0.03, 1.36, 0.2, 0.11, 0.26], [-0.05, -0.05, 1.66, 0.11, 0.06, 0.2]]; for (const [x, y, z, a, b, c] of L) F.ell(PUFF, [x, y, z], [a, b, c], { k: 0.09 }); F.paint(PUFF2, (x, y, z) => y + 0.05 + 0.035 * sin(x * 9 + z * 5));
  const C = shape(q); C.field(F, 0.06, 2600, (x, y, z) => [x, z]); for (const [x, z, r, d] of [[-0.62, 0.12, 0.2, 1], [0.64, 0.2, 0.2, -1], [-0.45, 0.72, 0.2, -1], [0.44, 0.78, 0.19, 1], [-0.34, -0.6, 0.16, 1], [0.38, -0.62, 0.16, -1]]) { const n = [x * 1.0, 0.75, (z - 0.1) * 0.8], M = new THREE.Matrix4().lookAt(new V(...n), new V(), new V(0, 1, 0)), P = Array.from({ length: 13 }, (_, i) => { const t = i / 12, w = t * 7.2, e = r * (1 - t * 0.85); return lay(F, new V(cos(w) * e * d, sin(w) * e, 0).applyMatrix4(M).add(new V(x, 0.12, z)).toArray(), -0.004); }); C.tube(P, (t) => 0.026 * (1.05 - t * 0.6), PUFF2, {}, 6, 30); } o.cloud = C.build();
  // cracks on the red face and nose, in the space of the head
  const H = new Flesh(); big.skull(H); o.crack = crackle(H, [[[0.12, 0.42, -0.25], [0.5, -0.4, 0]], [[-0.3, 0.05, -0.35], [-0.2, -1, 0]], [[0.05, 0.12, -0.5], [0, 0.1, -1]], [[0.3, 0.0, -0.3], [0.2, -1, 0]]], { seed: 9, r: 0.02, step: 0.12, n: 4 }); return o;
}
const LEAF = 22, PUFF = 11, PUFF2 = 13; // free places in his palette
class Kuro extends Giant {
  constructor(q) {
    super('tengu', q, {}); const R = (this.rig = new DriverRig('tenguBig', q)), C = this.skin; adopt(R.mat); this.shift = group(C, [0, -0.62, -0.1]); this.shift.add(R.root); R.mesh.frustumCulled = false;
    const P = once('kuro' + q, () => { const t0 = performance.now(), o = kuroParts(q, R.sheet); bakedGiants.ms['kuro' + q] = performance.now() - t0; return o; }), L = R.look; const mat = (this.dress = this.own(coat(colours({ ...L, [LEAF]: { c: 0x2f9a72, r: 0.5, k: 0.4, pat: PAT.feather, f: 5, sheen: 0.8 }, [PUFF]: { c: 0xfff6e2, r: 0.75, sheen: 0.8 }, [PUFF2]: { c: 0x9fc4dc, r: 0.7, sheen: 0.5 } }), { q })));
    const on = (b, p) => { const g = new THREE.Group(), z = R.rest[b]; g.position.set(p[0] - z[0], p[1] - z[1], p[2] - z[2]); R.bones[b].add(g); return g; }; this.wings = BOTH.map((s) => { const g = on('chest', [s * 0.14, 1.0, 0.42]); g.scale.setScalar(1.12); g.scale.x *= s; add(P.wing, mat, g); return g; });
    const h = R.sock.handR; this.fan = group(h); this.fan.scale.setScalar(1.5); add(P.fan, mat, this.fan); this.cloud = group(this.body, [0, 0.62 - this.y, 0]); this.cloud.scale.set(this.k * 1.12, this.k * 0.95, this.k * 1.05); add(P.cloud, mat, this.cloud);
    const H = R.sheet.head; this.cracks(P.crack, on('head', H)); this.way = { a: new V(), b: new V(), c: new V(), t: new V(), u: new V(), q: new THREE.Quaternion(), r: new THREE.Quaternion() }; this.lift = new Spring(); this.look(0.016, 0, { v: 0, steer: 0, lost: 0 });
  }
  look(dt, T, s) {
    this.common(dt, T, s); const B = this.rig.bones, f = this.rig.face, c = this.rig.calm, hurt = s.hurt || 0, warn = s.warn || 0, r = this.rage, bow = (this.bow = damp(this.bow || 0, s.beaten ? 1 : 0, 3.5, dt)), st = s.steer || 0, dir = s.dir || 1;
    // the fan goes up slowly and comes down like a door
    const up = this.lift.to(s.hot ? -1 : warn, s.hot ? 260 : 60, s.hot ? 20 : 12, dt), idle = 1 - min(1, abs(up)); B.hips.position.y = this.rig.rest.hips[1] + sin(T * 2.7) * 0.02; B.spine.rotation.set(0.1 * up - bow * 0.4, dir * up * -0.35, st * -0.12); B.chest.rotation.set(0.14 * up - bow * 0.4 + 0.02 * sin(T * 2), dir * up * -0.3, st * -0.1); B.neck.rotation.x = bow * -0.15 - up * 0.1; B.head.rotation.set(-0.08 + 0.05 * sin(T * 1.3) - bow * 0.22 + hurt * 0.2 * sin(T * 30), dir * up * 0.35 + 0.18 * sin(T * 0.8) * idle, st * 0.12);
    // arms by the way they should point: seen from the front the fan is on the left
    const p = this.way, w = max(0, up), d = max(0, -up), mixin = (o, a, b, c, e) => o.set(...a).multiplyScalar(idle * (1 - bow)).addScaledVector(p.t.set(...b), w * (1 - bow)).addScaledVector(p.t.set(...c), d * (1 - bow)).addScaledVector(p.t.set(...e), bow).normalize(), sway = 0.12 * sin(T * 4);
    this.arm('R', mixin(p.a, [0.8, -0.5, -0.1], [0.85, 0.5, 0.25], [0.6, -0.1, -0.8], [0.7, -0.6, -0.4]), mixin(p.b, [0.45, 0.65 + sway, -0.6], [0.35, 0.95, 0.15], [-0.3, -0.3, -0.9], [0.1, -0.1, -0.95]), mixin(p.c, [0.45, 0.9, -0.1 + sway], [0.5, 0.85, 0.45], [-0.55, -0.1, -0.85], [0.7, 0.1, -0.7])); this.arm('L', p.a.set(-0.8, -0.6 + hurt, 0.05).normalize(), p.b.set(0.1, -0.2 + hurt, -0.9).normalize());
    const fl = sin(T * (s.hot ? 15 : 5.2)), amp = 0.2 + warn * 0.1 + (s.hot ? 0.25 : 0), open = 0.1 + warn * 0.35 - bow * 0.75; this.wings.forEach((g, i) => { const e = i ? 1 : -1; g.rotation.set(-0.12, e * (-0.25 - bow * 0.7 + 0.18 * sin(T * 5.2 + 0.9)), e * (open + fl * amp)); });
    for (const [i, b] of [B.crestL, B.crestR].entries()) b.rotation.set(0.12 * sin(T * 6 + i) - warn * 0.3, 0, (i ? -1 : 1) * (0.05 + r * 0.2)); for (const [i, b] of [B.tail1, B.tail2, B.tail3].entries()) b.rotation.set(0.15 * sin(T * 3 - i), st * -0.2 + 0.1 * sin(T * 2.2 - i), 0); B.hat.rotation.z = hurt * 0.4 * sin(T * 24);
    const hit = hurt > 0.2; f.lidL = s.beaten ? 1 : hit ? 0 : T % 5 < 0.12 ? 1 : c.lidL - r * 0.1; f.lidR = s.beaten ? 1 : hit ? 0 : T % 5 < 0.12 ? 1 : c.lidR - r * 0.1; f.browL = hit ? 1 : s.beaten ? 0.5 : c.browL - r * 0.6 - warn * 0.3; f.browR = hit ? 1 : s.beaten ? 0.5 : c.browR * (1 - r) - r * 0.8 - warn * 0.5; f.mouth = hit ? 0.8 : s.hot ? 1 : warn * 0.4 + r * 0.15 * (1 + sin(T * 12)); f.smile = s.beaten ? 0.5 : c.smile * (1 - r) - r * 0.4; f.iris = hit ? 0.6 : 1; f.lookX = 0.3 * sin(T * 0.8);
    this.cloud.position.y = 0.62 - this.y + sin(T * 2.7 - 0.6) * 0.06; this.cloud.rotation.set(0.03 * sin(T * 2), 0, st * -0.12);
  }
  // point upper arm, forearm (and what the hand holds) along ways given in the space of the chest
  arm(s, a, b, hold) {
    const z = this.rig.rest, B = this.rig.bones, p = this.way, dir = (x, y, o) => o.set(z[y + s][0] - z[x + s][0], z[y + s][1] - z[x + s][1], z[y + s][2] - z[x + s][2]).normalize(); B['arm' + s].quaternion.setFromUnitVectors(dir('arm', 'fore', p.u), a); p.q.setFromUnitVectors(dir('fore', 'hand', p.u), b); B['fore' + s].quaternion.copy(B['arm' + s].quaternion).invert().multiply(p.q); B['hand' + s].rotation.set(0, 0, 0);
    if (hold) { p.r.setFromUnitVectors(p.u.set(0, 1, 0), hold); this.fan.quaternion.copy(p.q).invert().multiply(p.r); }
  }
  /** Two paper copies: the same body and pose in washed-out colours, to be pressed flat by the caller. */
  copies(n) {
    const pale = (U) => { const o = { uPA: { value: U.uPA.value.map((c, i) => (i === EYE ? c.clone() : new THREE.Vector4(c.x * 0.5 + 0.5, c.y * 0.5 + 0.46, c.z * 0.5 + 0.36, 0.95))) }, uPB: { value: U.uPB.value.map((b) => new THREE.Vector4(0, 0, b.z === PAT.brow || b.z === PAT.eye ? b.z : 0, 0)) }, uPC: { value: U.uPC.value } }; return o; }, u = this.rig.mat.uniforms, skin = this.own(coat({ ...u, ...pale(u) }, { q: 0, face: 1 })), dress = this.own(coat(pale(this.dress.uniforms), { q: 0 }));
    return (this.twins = Array.from({ length: n }, () => { const w = new THREE.Group(), b = group(w), L = []; w.visible = false; this.root.updateMatrixWorld(true); // every part of the body as a loose mesh; places are copied each frame
      const me = this.rig.mesh, k = new THREE.SkinnedMesh(me.geometry, skin); k.bindMode = 'detached'; k.bind(me.skeleton, me.bindMatrix); k.matrixAutoUpdate = false; k.frustumCulled = false; b.add(k); L.push([k, me]); for (const src of [...this.wings, this.fan]) { const a = src.children[0], o = new THREE.Mesh(a.geometry, dress); o.matrixAutoUpdate = false; b.add(o); L.push([o, a]); } return { w, b, L }; }));
  }
  mirrorTwins() { this.body.updateWorldMatrix(true, true); this.M.copy(this.body.matrixWorld).invert(); for (const t of this.twins || []) { if (!t.w.visible) continue; for (const [o, a] of t.L) { o.matrix.multiplyMatrices(this.M, a.matrixWorld); o.matrixWorldNeedsUpdate = true; if (o.isSkinnedMesh) o.bindMatrixInverse.copy(a.matrixWorld).invert(); } } }
}

/* ---------- the five masks a giant can lose: smiling, cross, startled, winking, sad ---------- */
const [M_WHITE, M_RED, M_GREEN, M_GOLD, M_NIGHT, M_INK, M_PAPER, M_LIP, M_TRIM, M_TASSEL, M_BLUSH, M_WOOD, M_TEAR] = Array.from({ length: 13 }, (_, i) => i);
export const maskLook = () => palette([lac(0xfffaf0, { f: 0 }), lac(0xe0301c, { f: 0 }), lac(0x3f9c50, { f: 0 }), lac(0xffc23a, { f: 0 }), lac(0x2f3a78, { f: 0 }), { c: 0x17141f, r: 0.4, k: 0.6 }, lac(0xfffaf0, { f: 0 }), lac(0xc41f22, { f: 0 }), { c: 0xffb52e, r: 0.26, m: 1, k: 0.4 }, cloth(0xd8241a), { c: 0xff9d8a, r: 0.5, k: 0.5 }, { c: 0x8a5432, r: 0.7, pat: PAT.brushed, f: 1 }, { c: 0x7fd0f0, r: 0.05, k: 1 }]);
/** Five shapes, one unit high, looking to +z: at whoever comes from behind. */
export const maskShapes = (q = 2) => once('masks' + q, () => [M_WHITE, M_RED, M_GREEN, M_GOLD, M_NIGHT].map((c, i) => {
  const F = new Flesh(), S = shape(q), z0 = 0.06; F.ell(c, [0, 0, 0], [0.5, 0.62, 0.34]); const add2 = (m, p, r, o) => F.both((s) => F.ell(m, [p[0] * s, p[1], p[2]], r, o));
  if (i === 0) { add2(c, [0.24, -0.14, -0.2], [0.2, 0.18, 0.14], { k: 0.06 }); F.ell(c, [0, -0.02, -0.33], [0.07, 0.05, 0.05], { k: 0.04 }); F.paint(M_INK, (x, y, z) => 0.4 + abs(x) * abs(x) * -0.9 - y).paint(M_BLUSH, (x, y, z) => hypot(abs(x) - 0.27, y + 0.12) - 0.085); }
  if (i === 1) { add2(c, [0.2, 0.2, -0.24], [0.17, 0.07, 0.1], { k: 0.05, r: [0, 0, 0.35] }); F.both((s) => F.ell(c, [s * 0.2, 0.2, -0.24], [0.17, 0.07, 0.1], { k: 0.05, r: [0, 0, s * 0.35] })); F.ell(c, [0, -0.02, -0.34], [0.13, 0.09, 0.09], { k: 0.05 }).ell(M_LIP, [0, -0.3, -0.27], [0.24, 0.1, 0.1], { cut: 1, k: 0.03 }); F.paint(M_INK, (x, y, z) => (hypot(x / 0.24, (y + 0.3) / 0.1) - 1) * 0.1); }
  if (i === 2) { F.ell(c, [0, -0.06, -0.33], [0.11, 0.07, 0.07], { k: 0.05 }).ell(c, [0, -0.3, -0.26], [0.17, 0.17, 0.1], { k: 0.05 }).ell(M_INK, [0, -0.3, -0.36], [0.09, 0.1, 0.12], { cut: 1, k: 0.02 }); add2(c, [0.2, 0.14, -0.24], [0.16, 0.16, 0.1], { k: 0.05 }); F.paint(M_INK, (x, y, z) => hypot(x / 0.9, y + 0.3) - 0.105).paint(M_PAPER, (x, y, z) => 0.47 - y - 0.03 * cos(x * 30)); }
  if (i === 3) { F.ell(c, [0, 0.0, -0.33], [0.1, 0.08, 0.08], { k: 0.05 }).cone(c, [0.05, -0.26, -0.24], [0.15, -0.28, -0.43], 0.11, 0.075, { k: 0.05 }).ell(M_INK, [0.17, -0.285, -0.49], [0.035, 0.035, 0.06], { cut: 1, k: 0.01 }); F.paint(M_LIP, (x, y, z) => max(z + 0.4, y + 0.14)).paint(M_NIGHT, (x, y, z) => 0.34 + 0.1 * x - y); }
  if (i === 4) { F.ell(c, [0, -0.02, -0.33], [0.08, 0.1, 0.07], { k: 0.05 }); add2(c, [0.22, 0.1, -0.22], [0.16, 0.12, 0.1], { k: 0.05 }); F.paint(M_PAPER, (x, y, z) => max(abs(x) - 0.03 - max(0, y - 0.2) * 0.3, 0.22 - y)); }
  const G = new Flesh(); G.L = F.L.slice(); F.ell(M_WOOD, [0, 0, 0.1], [0.43, 0.55, 0.32], { cut: 1, k: 0.01 }).box(M_WOOD, [0, 0, 0.5 + z0], [1, 1, 0.5], 0.01, { cut: 1, k: 0.01 }); F.paint(M_WOOD, (x, y, z) => (hypot(x / 0.445, y / 0.565, (z - 0.1) / 0.33) - 1) * 0.3); S.field(F, 0.042, 1000, (x, y) => [x, y]);
  const on = (x, y, out = 0.004) => { const e = stick(G, [x, y, -3], [0, 0, 1], -out).elements; return [e[12], e[13], e[14]]; }, st = (pts, r, m, n = 9, o = {}) => { const c2 = curve(pts.map(([x, y]) => [x, y, 0])); S.tube(Array.from({ length: n + 1 }, (_, k) => { const p = c2(k / n); return on(p.x, p.y); }), r, m, { flat: 0.6, up: [0, 0, 1], ...o }, 6, n); }, dot = (x, y, a, b, m = M_INK) => S.ball([a, b, 0.03], m, { p: on(x, y, -0.012) }, 12, 7);
  for (const s of BOTH) {
    if (i === 0) { st([[s * 0.1, 0.07], [s * 0.2, 0.12], [s * 0.31, 0.06]], 0.024, M_INK); dot(s * 0.16, 0.3, 0.05, 0.03); }
    if (i === 1) { dot(s * 0.19, 0.08, 0.085, 0.055, M_PAPER); dot(s * 0.17, 0.08, 0.036, 0.04); const h = on(s * 0.24, 0.46, -0.03); S.tube([h, [h[0] + s * 0.07, h[1] + 0.16, h[2] - 0.05], [h[0] + s * 0.03, h[1] + 0.34, h[2] - 0.03]], (t) => 0.062 * (1.02 - t), M_TRIM, {}, 9, 9); const f = on(s * 0.13, -0.33, 0); S.tube([[f[0], f[1] - 0.05, f[2] - 0.02], [f[0], f[1] + 0.05, f[2] - 0.045]], (t) => 0.034 * (1.05 - t), M_PAPER, {}, 7, 5); }
    if (i === 2) { dot(s * 0.2, 0.15, 0.09, 0.1, M_PAPER); dot(s * 0.2, 0.15, 0.04, 0.045); st([[s * 0.1, 0.32], [s * 0.2, 0.36], [s * 0.3, 0.31]], 0.024, M_INK); }
    if (i === 3) { if (s > 0) st([[0.1, 0.1], [0.2, 0.16], [0.31, 0.09]], 0.026, M_INK); else { dot(-0.2, 0.13, 0.085, 0.08, M_PAPER); dot(-0.19, 0.12, 0.04, 0.045); } st([[s * 0.09, 0.25 + (s < 0 ? 0.03 : 0)], [s * 0.2, 0.29 + (s < 0 ? 0.03 : 0)], [s * 0.32, 0.23]], 0.024, M_INK); }
    if (i === 4) { dot(s * 0.2, 0.08, 0.075, 0.06, M_PAPER); dot(s * 0.19, 0.06, 0.032, 0.036); st([[s * 0.09, 0.27], [s * 0.2, 0.23], [s * 0.33, 0.12]], 0.03, M_PAPER); const p = on(s * 0.23, -0.08, 0.0); S.petal(0.15, 0.1, 0.06, M_TEAR, { p: [p[0], p[1] - 0.05, p[2] - 0.01], tip: 0.95, root: 0.6 }, 9, 7); }
    // cords and tassels at the ears
    S.ball(0.045, M_TRIM, { p: [s * 0.49, 0.05, 0.03] }, 9, 6); S.tube([[s * 0.5, 0.03, 0.03], [s * 0.56, -0.12, 0.03], [s * 0.55, -0.26, 0.03]], 0.018, M_TASSEL, {}, 5, 6); S.lathe(outline([[0.005, -0.2], [0.055, -0.19, 0.01], [0.035, -0.02, 0.015], [0.01, 0]], 0.012, 2, false), M_TASSEL, { p: [s * 0.55, -0.25, 0.03] }, 10);
  }
  if (i === 0) st([[-0.09, -0.28], [0, -0.32], [0.09, -0.28]], 0.032, M_LIP); if (i === 4) st([[-0.12, -0.34], [0, -0.28], [0.12, -0.34]], 0.03, M_PAPER);
  S.tube(Array.from({ length: 33 }, (_, k) => { const a = (k / 32) * TAU; return [cos(a) * 0.485, sin(a) * 0.605, 0.045]; }), 0.034, M_TRIM, { ends: false }, 6, 40); const g = S.build(); return lighter(g, min(1, [700, 1200, 1700][q] / S.tris), 0.03, true).rotateY(PI);
}));

const KIND = { namazu: Namazu, daruma: Doll, tengu: Kuro };
export function makeGiant(id, q = 2) { const t0 = performance.now(), g = new KIND[id](q); bakedGiants.ms[id] = performance.now() - t0; return g; }
