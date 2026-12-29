// The people of the land: sculpted festival folk for the front rows, three ways to cheer, and the cast of the story (narrator, shopkeepers, crow, stork).
//   folk(n, { q, print })  -> { near, far } for the crowd, in place of the peg people of props.js: propMat.many, instance colour for the robe, feet at y 0, facing -z, about 2.75 m
//   cast(id, detail)       -> one geometry for propMat.one; detail 2: portraits, 1: story scenes near the camera, 0: at the road. Ids: CASTING
// Every body part is a soft shape of its own, baked and thinned out, so the lines between two colours are sharp with few triangles.
import * as THREE from 'three';
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';
import { Field, curve, shapesReady } from './shape.js';
import { C, Kit, plate } from './props.js';
import { TAU, smooth } from '../core.js';

const { PI, sin, cos, sqrt, abs, max, min, round } = Math, BOTH = [-1, 1]; let ready = false; shapesReady.then(() => { ready = true; });
// Detail: cell of the bake, share of the triangles, sides of turned parts. 0 phones and rows further back, 1 near, 2 portraits.
const FINE = [{ h: 0.07, k: 0.55, n: 7 }, { h: 0.055, k: 1.1, n: 10 }, { h: 0.032, k: 7, n: 22 }], CHILD = { h: 0.09, k: 0.32, n: 5 };

/* ---------- soft shape -> thin mesh ---------- */
function bake(F, L, tris) {
  const { P, I } = F.mesh(L.h), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals(); const want = round(tris * L.k) * 3; if (!ready || I.length <= want) return g;
  const N = g.attributes.normal.array, [J] = MS.simplifyWithAttributes(I, P, 3, N, 3, [0.25, 0.25, 0.25], null, want, 0.3, []), map = new Int32Array(P.length / 3).fill(-1), Q = [], M = [], X = []; for (const i of J) { if (map[i] < 0) { map[i] = Q.length / 3; Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); M.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); } X.push(map[i]); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); o.setIndex(X); return o;
}
// Depth of the surface seen from the front at x, y.
const front = (F, x, y) => { let z = -1.4; for (let i = 0; i < 40; i++) { const d = F.eval(x, y, z); if (d < 0.002) break; z += max(0.004, d * 0.8); } return z; };

/* ---------- who they are ---------- */
// hair: bun, band, short, bob, bald, hat. pose: wave (both arms up), clap, punch (one fist up, the other hand on the hip), hold (for a thing in the right hand), rest
const WHO = [
  { robe: C.verm, long: 1, hair: 'bun', pose: 'clap', eye: 'happy', sash: C.gold }, { hair: 'band', pose: 'punch', crest: 1 }, { hair: 'hat', pose: 'wave', fan: 1, belly: 1 }, { hair: 'short', pose: 'rest', rider: 1 },
  { hair: 'bob', pose: 'wave', small: 1 }, { hair: 'bald', pose: 'clap', long: 1, eye: 'happy', beard: 1, sash: C.straw }, { hair: 'hat', pose: 'punch', long: 1, sash: C.gold }, { hair: 'short', pose: 'wave', mask: 1, crest: 1 },
];
const CAST = {
  narrator: { robe: 0x4a5cae, sash: C.gold, long: 1, hair: 'cap', cap: 0x2f3a78, beard: 2, eye: 'happy', brow: 1, pose: 'hold', brush: 1, white: 1, belly: 1 },
  thief: { robe: 0x4a3f63, sash: C.verm, long: 1, hair: 'cap', cap: 0x2f3a78, beard: 2, brow: 1, pose: 'hold', brush: 1, white: 1, belly: 1, foxface: 1 },
  tea: { robe: 0x5f8f5a, sash: C.cream, long: 1, hair: 'bun', eye: 'happy', pose: 'hold', tray: 1, apron: C.white },
  tinker: { robe: 0xc8642e, sash: C.indigo, hair: 'band', pose: 'hold', spanner: 1, apron: 0x3a4a80, belly: 1, brow: 1, stub: 1 },
  grandma: { robe: 0xb9a2d8, sash: C.gold, long: 1, skin: 0x8563c4, hair: 'scarf', cap: 0xf1ebf6, horn: 0x5a3f8f, glasses: 1, eye: 'happy', pose: 'hold', tray: 1, apron: C.white, belly: 1 },
  paper: { robe: 0x8a5aa8, sash: C.gold, long: 1, hair: 'bob', eye: 'happy', pose: 'hold', lamp: 1, apron: C.paper },
};
export const CASTING = [...Object.keys(CAST), 'crow', 'stork', 'map'];

/* ---------- a person ---------- */
function person(k, w, L, tint) {
  const o = { noAo: true, sway: tint ? -1 : 0, wear: 0.02 }, robe = tint ? { c: 0xffffff, tint: 1 } : { c: w.robe ?? 0x3f62b4 }, put = (F, tris, q) => k.add(q.mat || 'cloth', bake(F, L, tris), { ...o, ...q }), n = L.n, fine = L.k > 3, ball = (r, q, a = n, b = max(4, n - 3)) => { if (L.k < 1) { a = min(a, 6); b = min(b, 4); } k.add(q.mat || 'cloth', new THREE.SphereGeometry(r, a, b), { ...o, ...q }); };
  // robe or short coat
  const B = new Field(true); if (w.long) B.cone(0, [0, 0.36, 0], [0, 1.05, 0], 0.47, 0.35, { k: 0.1 }); else B.cone(0, [0, 0.84, 0], [0, 1.1, 0], 0.45, 0.36, { k: 0.1 }); B.ell(0, [0, 1.28, 0], [0.4, 0.36, 0.32], { k: 0.14 }); BOTH.forEach((s) => B.ell(0, [s * 0.28, 1.46, 0.01], [0.17, 0.13, 0.17], { k: 0.1 })); if (w.belly) B.ell(0, [0, 1.0, -0.14], [0.42, 0.34, 0.36], { k: 0.14 }); B.box(0, [0, w.long ? -0.2 : 0.2, 0], [1, w.long ? 0.42 : 0.44, 1], 0.03, { cut: 1, k: 0.05 }); put(B, w.long ? 190 : 170, robe);
  if (!w.long) for (const s of BOTH) k.add('cloth', new THREE.CylinderGeometry(0.2, 0.14, 0.62, n, 1, true), { c: w.legs ?? 0x2c2a42, p: [s * 0.2, 0.43, 0], ...o });
  for (const s of BOTH) ball(0.17, { c: C.white, p: [s * 0.2, 0.1, -0.09], s: [0.86, 0.62, 1.45] }, n, 5);
  // sash with a bow behind, collar in a V
  const y0 = w.long ? 1.02 : 0.9, ring = (y, r, h, c) => { const P = []; for (let i = 0; i <= 3; i++) P.push([0, (i / 3 - 0.5) * h]); k.add('cloth', hug(B, y, h, r, max(10, n + 4)), { c, ...o }); }; ring(y0, 0.02, 0.24, w.sash ?? C.white);
  if (w.long) for (const s of BOTH) ball(0.17, { c: w.sash ?? C.white, p: [s * 0.15, y0 + 0.05, -front(B, 0, y0) + 0.03], s: [1.1, 0.8, 0.5], r: [0, 0, s * 0.4] }, 6, 4);
  if (w.crest) k.add('cloth', new THREE.CircleGeometry(0.17, n), { c: C.white, p: [0, 1.32, 0.36], r: [-0.12, 0, 0], ...o });
  { const z = (x, y) => front(B, x, y) - 0.012; for (const s of BOTH) { const pts = [[s * 0.2, 1.62, 0.02], [s * 0.17, 1.55, 0], [s * 0.09, 1.38, 0], [s * -0.05, 1.18, 0]].map(([x, y, d], i) => new THREE.Vector3(x, y, i ? z(x, y) : -0.12)); k.add('cloth', strap(pts, 0.055, B, fine ? 14 : 4), { c: w.apron ? C.cream : C.white, ...o }); } }
  if (w.apron) k.add('cloth', bib(B, fine ? 12 : 5, w.long ? 0.42 : 0.66), { c: w.apron, ...o });
  // head
  const H = new Field(true); H.ell(0, [0, 2.05, 0], [0.49, 0.47, 0.46], { k: 0.05 }).ell(0, [0, 1.84, -0.12], [0.33, 0.24, 0.3], { k: 0.12 }); BOTH.forEach((s) => H.ell(0, [s * 0.25, 1.9, -0.27], [0.17, 0.15, 0.15], { k: 0.1 }).ell(0, [s * 0.5, 2.0, 0.05], [0.07, 0.12, 0.08], { k: 0.04 })); H.ell(0, [0, 1.97, -0.47], w.beard > 1 ? [0.1, 0.08, 0.1] : [0.06, 0.05, 0.07], { k: 0.04 }).cone(0, [0, 1.5, 0.02], [0, 1.75, 0], 0.17, 0.17, { k: 0.06 }); put(H, 150, { c: w.skin ?? (w.skin ?? C.skin) });
  face(k, w, H, L, o, ball); hair(k, w, H, L, o, put, ball);
  // arms
  const arms = { wave: [1, 1], clap: [2, 2], punch: [3, 1], hold: [3, 4], rest: [3, 3] }[w.pose] || [1, 1]; BOTH.forEach((s, i) => arm(k, w, s, arms[i], L, o, robe, put, ball));
  if (w.rider) k.with([0, 1.86, 0.34], 0, 0.66, () => { person(k, { hair: 'bob', pose: 'wave', robe: C.verm, legs: C.gold }, fine ? L : CHILD, 0); });
}
// A band that follows the body all round at height y.
function hug(F, y, h, out, n) {
  const P = [], I = [], rows = [-0.5, 0, 0.5], at = (a, yy) => { let r = 0.9; const c = cos(a), s = sin(a); for (let i = 0; i < 30; i++) { const d = F.eval(c * r, yy, s * r); if (d < 0.003) break; r -= max(0.004, d * 0.8); } return r; };
  for (const t of rows) for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, r = at(a, y + t * h) + out + (t ? 0.004 : 0.022); P.push(cos(a) * r, y + t * h, sin(a) * r); } for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// A flat ribbon along points, lying on the body.
function strap(pts, w, F, n) {
  const c = new THREE.CatmullRomCurve3(pts), P = [], I = [], e = 0.02, N = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { c.getPoint(i / n, p); c.getTangent(i / n, T); N.set(F.eval(p.x + e, p.y, p.z) - F.eval(p.x - e, p.y, p.z), F.eval(p.x, p.y + e, p.z) - F.eval(p.x, p.y - e, p.z), F.eval(p.x, p.y, p.z + e) - F.eval(p.x, p.y, p.z - e)).normalize(); S.crossVectors(T, N).normalize(); for (const [a, b] of [[-w, 0], [0, 0.022], [w, 0]]) P.push(p.x + S.x * a + N.x * b, p.y + S.y * a + N.y * b, p.z + S.z * a + N.z * b); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 3; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); outward(g, N.set(0, 0, -1)); return g;
}
function outward(g, d) { const n = g.attributes.normal, I = g.index.array; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i) * d.x + n.getY(i) * d.y + n.getZ(i) * d.z; if (s < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.computeVertexNormals(); } }
function bib(F, n, lo) { const P = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const y = lo + (1.36 - lo) * (j / n), half = y > 1.05 ? 0.2 : 0.33, x = (i / n - 0.5) * 2 * half; P.push(x, y, front(F, x, y) - 0.02); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); outward(g, new THREE.Vector3(0, 0, -1)); return g; }

const n0 = (L) => L.n;
function face(k, w, H, L, o, ball) {
  const fine = L.k > 3, ey = 2.05, ex = 0.18;
  if (w.foxface) { const M = new Field(true); M.ell(0, [0, 2.0, -0.42], [0.4, 0.34, 0.14], { k: 0.05 }).ell(0, [0, 1.86, -0.6], [0.13, 0.11, 0.16], { k: 0.08 }); BOTH.forEach((s) => M.cone(0, [s * 0.27, 2.24, -0.4], [s * 0.37, 2.56, -0.36], 0.12, 0.02, { k: 0.05 })); k.add('lacquer', bake(M, L, 90), { c: 0xfff6dc, ...o }); for (const s of BOTH) { ball(0.09, { mat: 'lacquer', c: 0x1c1420, p: [s * 0.17, 2.05, front(M, 0.17, 2.05) - 0.002], s: [1.25, 0.5, 0.35], r: [0, 0, s * 0.35] }, 8, 5); for (const e of [0, 1]) ball(0.05, { c: C.verm, p: [s * (0.2 + e * 0.04), 1.9 - e * 0.07, front(M, 0.2 + e * 0.04, 1.9 - e * 0.07) - 0.002], s: [1.6, 0.32, 0.3], r: [0, 0, s * 0.2] }, 6, 4); } ball(0.04, { mat: 'lacquer', c: 0x1c1420, p: [0, 1.9, -0.76], s: [1.3, 0.9, 0.8] }, 7, 5); return; }
  for (const s of BOTH) {
    const z = front(H, ex, ey);
    if (w.glasses) { const gz = front(H, 0.21, ey) - 0.05; ball(0.185, { mat: 'lacquer', c: 0xffffff, p: [s * 0.21, ey, gz + 0.03], s: [1, 1, 0.3], r: [0, s * -0.2, 0] }); ball(0.075, { mat: 'lacquer', c: 0x1c1420, p: [s * 0.19, ey - 0.01, gz - 0.035], s: [0.9, 1.15, 0.4] }); ball(0.024, { c: 0xffffff, p: [s * 0.19 - 0.025, ey + 0.035, gz - 0.07] }, 8, 6); k.add('gold', new THREE.TorusGeometry(0.19, 0.024, 6, n0(L) + 8), { c: C.gold, p: [s * 0.21, ey, gz], r: [0, s * -0.2, 0], ...o }); }
    else if (w.eye === 'happy') k.add('lacquer', new THREE.TorusGeometry(0.075, 0.02, fine ? 6 : 3, fine ? 16 : 5, PI * 0.86), { c: 0x1c1420, p: [s * ex, ey - 0.03, z - 0.012], r: [-0.1, PI + s * -0.34, 0.22 * 1], ...o });
    else { ball(0.088, { mat: 'lacquer', c: 0x1c1420, p: [s * ex, ey, z + 0.012], s: [0.72, 1.12, 0.42], r: [0, s * -0.32, 0] }, fine ? 18 : 7, fine ? 14 : 5); ball(0.026, { c: 0xffffff, p: [s * ex - 0.025, ey + 0.04, z - 0.03], s: [1, 1.1, 0.5] }, fine ? 9 : 4, fine ? 7 : 3); }
    if (w.brow || fine) ball(0.08, { c: w.white ? 0xf6f2ea : C.hair, p: [s * 0.19, ey + (w.white ? 0.19 : 0.17), front(H, 0.19, ey + 0.18) - 0.01], s: w.white ? [1.35, 0.5, 0.5] : [1.05, 0.24, 0.35], r: [0, s * -0.36, s * (w.brow ? 0.22 : -0.14)] }, fine ? 12 : 6, fine ? 8 : 4);
    ball(0.085, { c: 0xff8a84, p: [s * 0.31, 1.89, front(H, 0.31, 1.89) + 0.012], s: [1, 0.72, 0.28], r: [0, s * -0.62, 0] }, fine ? 14 : 6, fine ? 8 : 3);
  }
  if (w.beard > 1) { const D = new Field(true); D.ell(0, [0, 1.74, -0.32], [0.3, 0.16, 0.18], { k: 0.08 }).cone(0, [0, 1.66, -0.38], [0, 1.1, -0.5], 0.23, 0.05, { k: 0.1 }); BOTH.forEach((s) => D.cone(0, [s * 0.05, 1.86, -0.5], [s * 0.3, 1.78, -0.42], 0.065, 0.03, { k: 0.03 }).ell(0, [s * 0.36, 1.86, -0.18], [0.12, 0.2, 0.16], { k: 0.08 })); k.add('cloth', bake(D, L, 110), { c: 0xf8f4ec, ...o }); return; }
  k.add('cloth', new THREE.CircleGeometry(0.105, fine ? 20 : 6, PI, PI), { c: 0x7c2230, p: [0, 1.875, front(H, 0, 1.84) - 0.02], r: [0.12, PI, 0], ...o }); if (fine) k.add('cloth', new THREE.CircleGeometry(0.06, 14, PI, PI), { c: 0xf0787c, p: [0, 1.835, front(H, 0, 1.82) - 0.026], r: [0.12, PI, 0], ...o });
  if (w.beard) ball(0.15, { c: 0xf4f0e8, p: [0, 1.65, -0.36], s: [1.1, 0.9, 0.6] }, 7, 5); if (w.stub && fine) ball(0.2, { c: 0x5a4a50, p: [0, 1.67, -0.27], s: [1.1, 0.4, 0.7] }, 16, 10);
}
function hair(k, w, H, L, o, put, ball) {
  const c = { c: w.white ? 0xf2eee6 : w.hair === 'bald' ? 0xe8e4de : C.hair }, F = new Field(true), n = L.n, cut = (y) => { F.ell(0, [0, 1.93, -0.5], [0.45, 0.4, 0.46], { cut: 1, k: 0.05 }).box(0, [0, y - 0.6, 0], [1, 0.6, 1], 0.05, { cut: 1, k: 0.06 }); };
  if (w.hair === 'bald') { BOTH.forEach((s) => F.ell(0, [s * 0.46, 1.98, 0.16], [0.13, 0.17, 0.2], { k: 0.05 })); F.ell(0, [0, 1.92, 0.4], [0.32, 0.15, 0.12], { k: 0.12 }); put(F, 70, c); return; }
  if (w.hair === 'scarf') {
    const G = new Field(true); G.ell(0, [0, 2.12, 0.05], [0.56, 0.53, 0.53], { k: 0.05 }).ell(0, [0, 1.93, -0.52], [0.47, 0.4, 0.47], { cut: 1, k: 0.05 }).box(0, [0, 1.3, 0], [1, 0.5, 1], 0.03, { cut: 1, k: 0.05 }).cone(0, [0, 1.86, 0.44], [0, 1.6, 0.66], 0.16, 0.04, { k: 0.12 }); put(G, 110, { c: w.cap });
    const T = new Field(); T.cone(0, [0, 2.5, -0.12], [0, 2.98, -0.26], 0.11, 0.075, { k: 0.05 }); BOTH.forEach((s) => T.chain(0, [[0, 2.9, -0.25], [s * 0.14, 3.02, -0.28], [s * 0.24, 3.2, -0.3]], (t) => 0.075 - 0.03 * t, 6, { k: 0.04 })); put(T, 70, { mat: 'lacquer', c: w.horn }); return;
  }
  { const m = L.k < 3 ? 0.045 : 0; F.ell(0, [0, 2.1, 0.05 + m * 0.5], [0.545 + m, 0.52 + m, 0.52 + m], { k: 0.05 }); }
  if (w.hair === 'bob') { cut(1.72); BOTH.forEach((s) => F.ell(0, [s * 0.4, 1.86, 0.06], [0.17, 0.26, 0.3], { k: 0.08 }).ell(0, [s * 0.2, 2.36, -0.36], [0.26, 0.15, 0.14], { k: 0.05 })); }
  else { cut(w.hair === 'bun' ? 1.72 : 1.8); if (w.hair === 'bun') { F.ell(0, [0, 2.68, 0.2], [0.23, 0.2, 0.23], { k: 0.04 }); BOTH.forEach((s) => F.ell(0, [s * 0.3, 2.34, -0.24], [0.24, 0.2, 0.22], { k: 0.07 })); } if (w.hair === 'short') BOTH.forEach((s) => F.ell(0, [s * 0.14, 2.52, -0.16], [0.2, 0.12, 0.26], { k: 0.05 })); }
  put(F, w.hair === 'hat' ? 60 : 110, c);
  if (w.hair === 'bun') { ball(0.075, { mat: 'lacquer', c: C.verm, p: [0.3, 2.58, -0.02] }, 6, 5); k.add('gold', new THREE.CylinderGeometry(0.016, 0.016, 0.62, 5), { c: C.gold, p: [0, 2.66, 0.2], r: [0, 0.4, 1.25], ...o }); }
  if (w.hair === 'band') { k.add('cloth', new THREE.TorusGeometry(0.525, 0.052, 4, n + 6), { c: C.white, p: [0, 2.24, 0.02], r: [PI / 2 + 0.1, 0, 0], s: [1, 0.98, 1.3], ...o }); ball(0.1, { c: C.verm, p: [0, 2.275, -0.53], s: [1, 0.8, 0.35] }, 7, 4); for (const s of BOTH) k.add('cloth', new THREE.ConeGeometry(0.07, 0.3, 4), { c: C.white, p: [s * 0.09, 2.27, 0.62], r: [0.7, 0, s * 1.1], ...o }); }
  if (w.hair === 'hat') { k.add('cloth', new THREE.LatheGeometry([[0.88, -0.03], [0.9, 0.0], [0.5, 0.2], [0.2, 0.36], [0.001, 0.42]].map((p) => new THREE.Vector2(...p)), n + 5), { c: 0xd9ac58, g: 0xf4d48c, p: [0, 2.36, 0.06], r: [0.2, 0, 0], ...o }); k.add('cloth', new THREE.LatheGeometry([[0.001, 0.36], [0.45, 0.17], [0.88, -0.03]].map((p) => new THREE.Vector2(...p)), n + 5), { c: 0xa87c3c, p: [0, 2.35, 0.06], r: [0.2, 0, 0], ...o }); k.add('cloth', new THREE.CylinderGeometry(0.36, 0.44, 0.08, n + 2, 1, true), { c: C.verm, p: [0, 2.6, 0.11], r: [0.2, 0, 0], ...o }); }
  if (w.hair === 'cap') { const G = new Field(true); G.ell(0, [0, 2.28, 0.03], [0.58, 0.32, 0.54], { k: 0.05 }).cone(0, [0, 2.45, 0.04], [0, 2.84, 0.22], 0.33, 0.2, { k: 0.12 }); G.box(0, [0, 1.6, 0], [1, 0.62, 1], 0.03, { cut: 1, k: 0.04 }); put(G, 110, { c: w.cap }); k.add('gold', new THREE.TorusGeometry(0.575, 0.045, 5, n + 8), { c: C.gold, p: [0, 2.26, 0.03], r: [PI / 2, 0, 0], s: [1, 0.94, 1], ...o }); ball(0.09, { mat: 'gold', c: C.gold, p: [0, 3.03, 0.28] }, n, n - 2); }
  if (w.mask) { k.add('lacquer', new THREE.SphereGeometry(0.27, n, max(5, n - 3)), { c: C.white, p: [-0.47, 2.32, -0.2], s: [0.42, 1, 0.9], r: [0, 0.6, 0.15], ...o }); for (const q of BOTH) k.add('lacquer', new THREE.ConeGeometry(0.1, 0.26, 5), { c: C.verm, p: [-0.5 - q * 0.05, 2.6, -0.2 + q * 0.14], r: [q * 0.25, 0, 0.1], ...o }); }
}
// kind 1: up in the air, 2: before the chest, clapping, 3: hand on the hip, 4: holds something before the body
function arm(k, w, s, kind, L, o0, robe, put, ball) {
  const n = L.n, fine = L.k > 3, S = [s * 0.33, 1.44, 0], J = { 1: [[s * 0.6, 1.62, -0.04], [s * 0.76, 2.2, -0.12]], 2: [[s * 0.6, 1.2, -0.2], [s * 0.1, 1.42, -0.62]], 3: [[s * 0.72, 1.2, 0.02], [s * 0.44, 0.98, -0.2]], 4: [[s * 0.62, 1.16, -0.18], [s * 0.42, 1.34, -0.66]] }[kind], [E, h] = J, mid = E.map((v, i) => v + (h[i] - v) * (kind === 1 ? 0.45 : 0.55));
  const mv = kind === 1 ? [s, s * 0.36, 1.42] : kind === 2 ? [s * 0.28, s * 0.36, 0.4] : null, o = { ...o0, ...(mv && o0.sway ? { arm: mv } : 0) };
  const F = new Field(); F.cone(0, S, E, 0.17, 0.19, { k: 0.05 }).cone(0, E, mid, 0.18, 0.2, { k: 0.08 }); F.ell(0, [mid[0] * 0.55 + E[0] * 0.45 + (kind === 1 ? s * 0.05 : 0), min(mid[1], E[1]) + (kind === 1 ? 0.02 : -0.1), (mid[2] + E[2]) / 2], kind === 1 ? [0.13, 0.27, 0.13] : [0.13, 0.24, 0.17], { k: 0.1 }); k.add('cloth', bake(F, L, 62), { ...robe, ...(robe.tint ? { tint: 0.9 } : 0), ...o });
  const A = new Field(); A.cone(0, mid, h, 0.085, 0.075, { k: 0.04 }).ell(0, h, [0.115, 0.125, 0.11], { k: 0.05 }); if (fine) { const d = new THREE.Vector3(h[0] - mid[0], h[1] - mid[1], h[2] - mid[2]).normalize(); for (let i = 0; i < 3; i++) A.ell(0, [h[0] + d.x * 0.09 + (i - 1) * 0.055 * (kind === 1 ? 1 : 0.4), h[1] + d.y * 0.09, h[2] + d.z * 0.09 + (kind === 1 ? 0 : (i - 1) * 0.02)], [0.045, 0.07, 0.045], { k: 0.03 }); A.ell(0, [h[0] - s * 0.1, h[1] + 0.02, h[2] - 0.03], [0.045, 0.07, 0.045], { k: 0.03 }); } k.add('cloth', bake(A, L, 34), { c: w.skin ?? (w.skin ?? C.skin), ...o });
  if (kind === 1 && w.fan && s > 0) { k.add('cloth', new THREE.CylinderGeometry(0.02, 0.02, 0.4, 5), { c: C.woodL, p: [h[0], h[1] + 0.16, h[2] - 0.03], ...o }); k.add('cloth', new THREE.CylinderGeometry(0.31, 0.31, 0.03, n + 5), { c: C.white, p: [h[0], h[1] + 0.56, h[2] - 0.03], r: [PI / 2, 0, 0], ...o }); k.add('cloth', new THREE.CylinderGeometry(0.15, 0.15, 0.04, n + 3), { c: C.verm, p: [h[0], h[1] + 0.56, h[2] - 0.03], r: [PI / 2, 0, 0], ...o }); }
  if (kind === 4) thing(k, w, h, L, o0, ball);
}
function thing(k, w, [x, y, z], L, o, ball) {
  const n = L.n + 3; if (w.brush) { k.add('lacquer', new THREE.CylinderGeometry(0.045, 0.045, 1.5, n), { c: 0xb9772c, p: [x + 0.12, y + 0.3, z - 0.02], r: [0.1, 0, -0.28], ...o }); const F = new Field(); F.cone(0, [0, 0, 0], [0, 0.42, 0], 0.115, 0.015, { k: 0.06 }).ell(0, [0, 0.08, 0], [0.13, 0.14, 0.13], { k: 0.05 }); k.add('cloth', bake(F, L, 60), { c: 0xf4efe2, g: 0x1a1522, p: [x + 0.33, y + 1.04, z + 0.055], r: [0.1, 0, -0.28], ...o }); k.add('gold', new THREE.CylinderGeometry(0.075, 0.06, 0.12, n), { c: C.gold, p: [x + 0.325, y + 1.0, z + 0.05], r: [0.1, 0, -0.28], ...o }); }
  if (w.tray) { k.add('lacquer', new THREE.LatheGeometry([[0.001, 0], [0.42, 0], [0.46, 0.07], [0.43, 0.07], [0.4, 0.03], [0.001, 0.03]].map((p) => new THREE.Vector2(...p)), n + 6), { c: C.vermD, p: [x - 0.05, y + 0.11, z - 0.12], ...o }); const pot = new THREE.LatheGeometry([[0.001, 0], [0.13, 0], [0.19, 0.1], [0.15, 0.22], [0.05, 0.26], [0.03, 0.3], [0.001, 0.31]].map((p) => new THREE.Vector2(...p)), n + 2); k.add('lacquer', pot, { c: 0x2f7a68, p: [x - 0.15, y + 0.14, z - 0.12], ...o }); k.add('lacquer', new THREE.TorusGeometry(0.12, 0.018, 5, 12, PI), { c: C.woodD, p: [x - 0.15, y + 0.34, z - 0.12], ...o }); for (const [a, b] of [[0.14, -0.1], [0.12, 0.14]]) k.add('lacquer', new THREE.CylinderGeometry(0.075, 0.055, 0.11, n), { c: C.cream, p: [x + a, y + 0.2, z - 0.12 + b], ...o }); }
  if (w.spanner) { k.add('gold', new THREE.BoxGeometry(0.1, 0.8, 0.06), { c: 0xb8bcc8, p: [x, y + 0.3, z - 0.05], ...o }); for (const e of [0.72, -0.12]) k.add('gold', new THREE.TorusGeometry(0.13, 0.055, 6, n + 4, PI * 1.5), { c: 0xb8bcc8, p: [x, y + e, z - 0.05], r: [0, 0, e > 0 ? PI * 0.75 : PI * 1.75], ...o }); }
  if (w.lamp) { k.add('matte', new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), { c: C.woodD, p: [x, y + 0.12, z - 0.3], r: [PI / 2 - 0.35, 0, 0], ...o }); k.add('glow', new THREE.LatheGeometry([[0.1, -0.3], [0.22, -0.2], [0.27, 0], [0.22, 0.2], [0.1, 0.3]].map((p) => new THREE.Vector2(...p)), n + 5), { c: C.verm, p: [x, y - 0.12, z - 0.7], ...o }); for (const e of BOTH) k.add('lacquer', new THREE.CylinderGeometry(0.12, 0.12, 0.06, n), { c: C.black, p: [x, y - 0.12 + e * 0.31, z - 0.7], ...o }); }
}

/* ---------- birds ---------- */
// Crow: big beak, small red scarf, a bag for parcels. Stork: long legs and neck, a blue cap of the post.
function bird(k, crow, L) {
  const o = { noAo: true, wear: 0.02 }, c = crow ? 0x343049 : 0xfaf6ee, hi = crow ? 0x5a5688 : 0xffffff, ink = 0x15121c, put = (F, t, q) => k.add(q.mat || 'cloth', bake(F, L, t), { ...o, ...q }), n = L.n + 2, y = crow ? 0 : 0.75, hy = crow ? 1.72 : 2.45, hz = crow ? -0.28 : -0.42, fine = L.k > 3;
  const B = new Field(true); B.ell(0, [0, 0.95 + y, 0.08], [0.46, 0.5, 0.56], { k: 0.12 }).cone(0, [0, 0.9 + y, 0.5], [0, 0.72 + y, 1.15], 0.26, 0.07, { k: 0.18 }); if (crow) B.ell(0, [0, hy, hz], [0.43, 0.4, 0.42], { k: 0.2 }).cone(0, [0, 1.2, -0.05], [0, 1.6, -0.2], 0.36, 0.34, { k: 0.16 }); else B.chain(0, [[0, 1.8, -0.25], [0, 2.0, -0.62], [0, 2.25, -0.5], [0, hy, hz]], (t) => 0.2 - 0.05 * sin(t * PI), 8, { k: 0.08 }).ell(0, [0, hy, hz], [0.31, 0.3, 0.33], { k: 0.08 }); if (crow) for (const [x, a] of [[0, 0.32], [0.1, 0.2]]) B.cone(0, [x, hy + 0.32, hz + 0.05], [x * 2, hy + 0.36 + a, hz + 0.24], 0.07, 0.01, { k: 0.05 }); put(B, 260, { mat: crow ? 'lacquer' : 'cloth', c, g: hi });
  const K = new Field(true); if (crow) K.cone(0, [0, hy - 0.04, hz - 0.3], [0, hy - 0.16, hz - 1.0], 0.17, 0.035, { k: 0.05 }).ell(0, [0, hy + 0.0, hz - 0.52], [0.13, 0.13, 0.26], { k: 0.06 }); else K.cone(0, [0, hy - 0.02, hz - 0.22], [0, hy - 0.14, hz - 1.2], 0.115, 0.02, { k: 0.05 }); put(K, 70, { mat: 'lacquer', c: crow ? 0xe8a02c : 0xf0662a });
  for (const s of BOTH) {
    const ex = crow ? 0.24 : 0.2, ez = front(B, ex, hy + 0.08); ball(0.125, C.white, [s * ex, hy + 0.08, ez + 0.03], [0.9, 1.1, 0.45], 'lacquer'); ball(0.068, ink, [s * (ex - 0.02), hy + 0.07, ez - 0.02], [0.9, 1.15, 0.4], 'lacquer'); ball(0.022, 0xffffff, [s * (ex - 0.02) - 0.02, hy + 0.11, ez - 0.05], [1, 1, 0.5], 'cloth');
    const W = new Field(); for (let i = 0; i < 4; i++) W.cone(0, [s * 0.44, 1.12 + y - i * 0.07, -0.1 + i * 0.12], [s * (0.5 - i * 0.02), 0.72 + y - i * 0.03, 0.5 + i * 0.14], 0.13, 0.05, { k: 0.05 }); W.ell(0, [s * 0.42, 1.08 + y, 0.0], [0.12, 0.24, 0.28], { k: 0.08 }); put(W, 90, { mat: crow ? 'lacquer' : 'cloth', c: crow ? 0x272338 : 0x2c2a3c, g: crow ? 0x4a4678 : 0xf4f0ea });
    k.add('matte', new THREE.CylinderGeometry(0.045, 0.045, 0.55 + y, 6), { c: crow ? 0xe8a02c : 0xf0662a, p: [s * 0.18, 0.28 + y / 2, 0.08], ...o }); for (const a of [-0.5, 0, 0.5]) k.add('matte', new THREE.ConeGeometry(0.05, 0.3, 5), { c: crow ? 0xe8a02c : 0xf0662a, p: [s * 0.18 + sin(a) * 0.13, 0.04, 0.02 - cos(a) * 0.13], r: [-PI / 2, 0, -a], ...o });
  }
  function ball(r, cc, p, sc, m) { k.add(m, new THREE.SphereGeometry(r, fine ? 18 : 8, fine ? 14 : 6), { c: cc, p, s: sc, ...o }); }
  if (crow) { k.add('cloth', new THREE.TorusGeometry(0.36, 0.085, fine ? 10 : 5, n + 6), { c: C.verm, p: [0, 1.33, -0.12], r: [PI / 2 + 0.3, 0, 0], ...o }); const T = new Field(); T.cone(0, [0.12, 1.3, -0.44], [0.24, 0.92, -0.56], 0.07, 0.11, { k: 0.05 }); put(T, 30, { c: C.verm }); }
  const G = new Field(true); G.box(0, [0, 0, 0], [0.24, 0.19, 0.1], 0.06); k.add('cloth', bake(G, L, 50), { c: 0x9a6236, p: [crow ? -0.5 : -0.46, 0.78 + y, -0.02], r: [0, PI / 2, 0], ...o }); k.add('cloth', new THREE.TorusGeometry(0.5, 0.028, 4, n + 8), { c: 0x6c4326, p: [-0.02, 1.08 + y, 0.02], r: [0, 0.15, 0.62], s: [1.02, 0.72, 1], ...o }); k.add('gold', new THREE.SphereGeometry(0.045, 7, 5), { c: C.gold, p: [-0.62, 0.76 + y, -0.02], ...o });
  if (!crow) { const P = new Field(true); P.ell(0, [0, hy + 0.23, hz + 0.02], [0.33, 0.16, 0.33], { k: 0.04 }).ell(0, [0, hy + 0.17, hz - 0.3], [0.24, 0.04, 0.2], { k: 0.04 }); put(P, 70, { c: 0x3f6fc4 }); k.add('gold', new THREE.SphereGeometry(0.055, 8, 6), { c: C.gold, p: [0, hy + 0.27, hz - 0.31], ...o }); }
}

// The map: a folded sheet with a round road for a face. It can talk; nobody listens.
function sheet(k, L) {
  const o = { noAo: true, wear: 0.02 }, n = L.n + 6, ink = 0x2a1230, a = 0.3, zAt = (x) => (abs(x) < 0.42 ? -0.02 : -0.02 - (abs(x) - 0.42) * a);
  for (const i of [-1, 0, 1]) { const F = new Field(); F.box(0, [0, 0, 0], [0.43, 0.86, 0.025], 0.02); k.add('cloth', bake(F, L, 40), { c: i ? 0xf0dcae : 0xfaedc8, p: [i * 0.83, 1.62 - abs(i) * 0.05, i ? -0.1 : 0], r: [0, i * a, 0], ...o }); }
  for (const [x, y, w, h, c] of [[-0.86, 2.05, 0.26, 0.2, 0x8fb56a], [0.9, 1.3, 0.24, 0.26, 0x8fb56a], [-0.88, 1.2, 0.22, 0.16, 0x7fb7cc], [0.88, 1.98, 0.2, 0.14, 0x7fb7cc]]) k.add('cloth', new THREE.SphereGeometry(1, n, 6), { c, p: [x, y, zAt(x) - 0.03], s: [w, h, 0.018], r: [0, Math.sign(x) * a, 0], ...o });
  k.add('cloth', new THREE.TorusGeometry(0.52, 0.085, 8, n * 2), { c: 0xc4752a, p: [0, 1.6, -0.06], s: [1, 1, 0.6], ...o });
  for (const s of BOTH) {
    k.add('cloth', new THREE.ConeGeometry(0.17, 0.36, n), { c: 0xc4752a, p: [s * 0.36, 2.14, -0.06], r: [0, 0, s * -0.42], s: [1, 1, 0.45], ...o }); k.add('lacquer', new THREE.SphereGeometry(0.095, n, 10), { c: ink, p: [s * 0.18, 1.68, -0.06], s: [0.78, 1.15, 0.45], ...o }); k.add('cloth', new THREE.SphereGeometry(0.028, 8, 6), { c: 0xffffff, p: [s * 0.18 - 0.03, 1.73, -0.1], ...o });
    k.add('cloth', new THREE.SphereGeometry(0.09, n, 6), { c: 0xff8a84, p: [s * 0.32, 1.5, -0.04], s: [1, 0.7, 0.25], ...o }); k.add('cloth', new THREE.CapsuleGeometry(0.05, 0.42, 3, L.n), { c: 0x7a4a26, p: [s * 0.24, 0.5, -0.02], ...o }); k.add('cloth', new THREE.SphereGeometry(0.15, n, 8), { c: C.verm, p: [s * 0.25, 0.14, -0.1], s: [0.85, 0.65, 1.4], ...o });
    const A = new Field(); A.chain(0, [[s * 1.2, 1.4, -0.2], [s * 1.5, 1.3, -0.3], [s * 1.46, 1.66, -0.44]], 0.05, 8, { k: 0.04 }).ell(0, [s * 1.46, 1.74, -0.46], [0.12, 0.12, 0.1], { k: 0.04 }); k.add('cloth', bake(A, L, 50), { c: 0x7a4a26, ...o });
  }
  k.add('cloth', new THREE.TorusGeometry(0.09, 0.02, 6, n, PI), { c: ink, p: [0, 1.46, -0.04], ...o }); k.add('lacquer', new THREE.SphereGeometry(0.1, n, 8), { c: C.verm, p: [0.45, 1.36, -0.13], s: [1, 1, 0.6], ...o });
}

/* ---------- out ---------- */
// Soft shade: hems and undersides are darker. Works for the parts that take the colour of the instance as well.
function shade(g) { const P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color, a = K.array; for (let i = 0; i < P.count; i++) { const f = (0.72 + 0.28 * smooth(0, 1.3, P.getY(i))) * (N.getY(i) < -0.2 ? 0.8 : 1), q = sqrt(f); for (let j = 0; j < 3; j++) a[i * 4 + j] *= q; a[i * 4 + 3] = round(a[i * 4 + 3] * f); } return g; }
const kit = (o) => { const k = new Kit({ ...o, print: undefined, snow: false }, 2); k.ao = false; k.solid = true; return k; };
// The same people from far away, under 200 triangles: a robe, a round head with a face, two arms.
function distant(w) {
  const k = kit({ q: 1 }), o = { noAo: true, sway: -1, wear: 0.02 }, up = w.pose === 'wave' || w.pose === 'clap', robe = { c: 0xffffff, tint: 1, ...o }, F = new Field(true).ell(0, [0, 2.05, 0], [0.5, 0.48, 0.47]);
  k.add('cloth', new THREE.LatheGeometry([[0.45, 0.1], [0.38, 0.95], [0.43, 1.25], [0.16, 1.66]].map((p) => new THREE.Vector2(...p)), 7), robe); k.add('cloth', new THREE.CylinderGeometry(0.42, 0.42, 0.22, 7, 1, true), { c: w.sash ?? C.white, p: [0, 1.0, 0], ...o });
  k.add('cloth', new THREE.SphereGeometry(0.5, 7, 5), { c: w.skin ?? C.skin, p: [0, 2.05, 0], s: [1, 0.96, 0.94], ...o });
  const flat = (x, y, a, b, c, n, t = 0, u = TAU) => k.add('cloth', new THREE.CircleGeometry(1, n, t, u), { c, p: [x, y, front(F, x, y) - 0.022], r: [0, PI + x * 1.7, 0], s: [a, b, 1], ...o }); for (const s of BOTH) { flat(s * 0.18, 2.04, 0.085, 0.13, 0x1c1420, 5); flat(s * 0.31, 1.89, 0.085, 0.06, 0xff8a84, 4); } flat(0, 1.89, 0.1, 0.1, 0x7c2230, 3, PI, PI);
  if (w.hair !== 'bald') k.add('cloth', new THREE.SphereGeometry(0.56, 7, 3, 0, TAU, 0, PI * 0.52), { c: w.hair === 'cap' ? w.cap : C.hair, p: [0, 2.12, 0.09], r: [0.52, 0, 0], ...o }); if (w.hair === 'bun') k.add('cloth', new THREE.OctahedronGeometry(0.24), { c: C.hair, p: [0, 2.7, 0.2], ...o });
  if (w.hair === 'hat') k.add('cloth', new THREE.ConeGeometry(0.9, 0.42, 8), { c: 0xd9ac58, g: 0xf4d48c, p: [0, 2.56, 0.06], r: [0.2, 0, 0], ...o });
  for (const s of BOTH) { const lift = up || (w.pose === 'punch' && s < 0), a = [s * 0.32, 1.44, 0], b = lift ? [s * 0.74, 2.1, -0.1] : [s * 0.6, 1.0, -0.14], v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())), m = lift ? { arm: [s, s * 0.36, 1.42] } : 0;
    k.add('cloth', new THREE.CylinderGeometry(0.17, 0.12, v.length(), 4, 1, true), { ...robe, ...m, p: a.map((q, i) => (q + b[i]) / 2), r: [e.x, e.y, e.z] }); k.add('cloth', new THREE.OctahedronGeometry(0.13), { c: w.skin ?? C.skin, p: b, ...o, ...m }); }
  return shade(k.build());
}
export const folkMs = {};
export function folk(n = 0, o = {}) {
  const i = n % WHO.length, w = WHO[i], q = o.q ?? 2, t0 = performance.now(); const k = kit(o); k.with([0, 0, 0], 0, w.small ? 0.8 : 1, () => person(k, w, FINE[q > 1 ? 1 : 0], 1)); const near = shade(k.build()); folkMs[i] = performance.now() - t0; return { near, far: distant(w) };
}
export function cast(id, detail = 1) { const k = kit({ q: 2 }), L = detail < 0 ? CHILD : FINE[min(detail, 2)]; if (id === 'crow' || id === 'stork') bird(k, id === 'crow', L); else if (id === 'map') sheet(k, L); else person(k, CAST[id] || CAST.narrator, L, 0); return shade(k.build()); }
// People at the road that the scatter knows by name: every stall gets a shopkeeper behind its counter, every other one a crow on the roof.
const stand = (id) => (o) => ({ near: cast(id, o.q > 1 ? 1 : 0), far: distant({ ...CAST[id], pose: 'rest' }) }), KEEPERS = ['tea', 'tinker', 'paper'];
export const roadside = { ...Object.fromEntries(KEEPERS.map((id) => [id, [stand(id), 28, 0, 190]])), crow: [() => ({ near: cast('crow', -1) }), 0, 0, 90] };
const spot = (x, y, z, ry, s) => new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);
export const minders = (n) => [[KEEPERS[n % 3], spot((n % 2 ? 1 : -1) * 0.25, 0.2, -0.42, PI, 1), CAST[KEEPERS[n % 3]].robe], ...(n % 2 ? [['crow', spot(1.5, 3.84, -1.02, PI - 0.5, 0.5), null]] : [])];
