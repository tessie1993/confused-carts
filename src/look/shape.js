// Shapes from code. Field: soft shapes that melt into each other (signed distances), baked once into a smooth mesh.
// Shape: collects baked fields, turned parts, tubes, plates and petals in one small mesh. Colours are numbers of a palette (see coat below):
// each corner knows two materials and how far it is from the line between them, so markings stay sharp on a coarse mesh.
import * as THREE from 'three';
import { toCreasedNormals, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';
import { U } from '../print.js';

let ready = false; export const shapesReady = MS.supported ? MS.ready.then(() => { ready = true; }, () => {}) : Promise.resolve();
const TAU = Math.PI * 2, M4 = THREE.Matrix4, V3 = THREE.Vector3, E = new THREE.Euler(), Q = new THREE.Quaternion(), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const place = ({ p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) => new M4().compose(new V3(...p), Q.setFromEuler(E.set(r[0], r[1], r[2], 'YXZ')).clone(), typeof s === 'number' ? new V3(s, s, s) : new V3(...s));
// smooth curve through points
export function curve(pts) { const c = new THREE.CatmullRomCurve3(pts.map((q) => new V3(...q)), false, 'centripetal'); return (t, o = new V3()) => c.getPoint(clamp(t, 0, 1), o); }

const toM = (o) => (!o ? place() : o.isMatrix4 ? o : o.M ? o.M : place(o));

/* ---------- fields ---------- */
const ELL = 0, CONE = 1, BOX = 2, TOR = 3, BIG = 1e9;
class Prim { constructor(t, m, k, op, M, a, b, c, d) { // op 0 join, 1 cut away, 2 only paint
  const e = new M4().copy(M).invert().elements, w = M.elements, sc = Math.min(Math.hypot(w[0], w[1], w[2]), Math.hypot(w[4], w[5], w[6]), Math.hypot(w[8], w[9], w[10])), big = Math.max(Math.hypot(w[0], w[1], w[2]), Math.hypot(w[4], w[5], w[6]), Math.hypot(w[8], w[9], w[10]));
  this.t = t; this.m = m; this.k = k; this.op = op; this.a = a; this.b = b; this.c = c; this.d = d; this.s = sc; this.e0 = e[0]; this.e1 = e[1]; this.e2 = e[2]; this.e4 = e[4]; this.e5 = e[5]; this.e6 = e[6]; this.e8 = e[8]; this.e9 = e[9]; this.e10 = e[10]; this.e12 = e[12]; this.e13 = e[13]; this.e14 = e[14];
  this.v = new Float64Array(8); const l = t === CONE ? c : 0; this.cx = w[12] + (w[4] * l) / 2; this.cy = w[13] + (w[5] * l) / 2; this.cz = w[14] + (w[6] * l) / 2; this.R = big * (t === ELL ? Math.max(a, b, c) : t === CONE ? l / 2 + Math.max(a, b) : t === BOX ? Math.hypot(a, b, c) : a + b);
  if (t === CONE) { const rr = a - b, l2 = l * l; this.v[0] = l2; this.v[1] = rr; this.v[2] = l2 - rr * rr; this.v[3] = 1 / l2; }
}
  away(x, y, z) { return dist(this, x, y, z); } }
// distance to one shape; cones run from the origin along local y
function dist(q, x, y, z) {
  const X = q.e0 * x + q.e4 * y + q.e8 * z + q.e12, Y = q.e1 * x + q.e5 * y + q.e9 * z + q.e13, Z = q.e2 * x + q.e6 * y + q.e10 * z + q.e14, a = q.a, b = q.b, c = q.c;
  if (q.t === ELL) { const u = X / a, v = Y / b, w = Z / c, k0 = Math.sqrt(u * u + v * v + w * w), m = u / a, n = v / b, o = w / c, k1 = Math.sqrt(m * m + n * n + o * o); return k1 < 1e-9 ? -Math.min(a, b, c) * q.s : (k0 * (k0 - 1) / k1) * q.s; }
  if (q.t === CONE) { const l = c, l2 = q.v[0], rr = q.v[1], a2 = q.v[2], il = q.v[3], yy = Y * l, zz = yy - l2, h = (X * X + Z * Z) * l2 * l2, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * h; let r; if (a2 <= 0) r = rr > 0 ? Math.sqrt(X * X + Y * Y + Z * Z) - a : Math.sqrt(X * X + Z * Z + (Y - l) * (Y - l)) - b; else if (Math.sign(zz) * a2 * z2 > k) r = Math.sqrt(h + z2) * il - b; else if (Math.sign(yy) * a2 * y2 < k) r = Math.sqrt(h + y2) * il - a; else r = (Math.sqrt(h * a2 * il) + yy * rr) * il - a; return r * q.s; }
  if (q.t === BOX) { const r = q.d, u = Math.abs(X) - a + r, v = Math.abs(Y) - b + r, w = Math.abs(Z) - c + r, U = u > 0 ? u : 0, V = v > 0 ? v : 0, W = w > 0 ? w : 0; return (Math.sqrt(U * U + V * V + W * W) + Math.min(Math.max(u, v, w), 0) - r) * q.s; }
  const g = Math.sqrt(X * X + Z * Z) - a; return (Math.sqrt(g * g + Y * Y) - b) * q.s;
}
export class Field {
  constructor(sym = false) { this.L = []; this.T = [new M4()]; this.fn = []; this.sym = sym; } // sym: left and right are the same, half the work
  in(o, f) { this.T.push(this.T[this.T.length - 1].clone().multiply(place(o))); f(this); this.T.pop(); return this; }
  put(t, m, o, a, b, c, d) { const M = this.T[this.T.length - 1].clone().multiply(o.M || place(o)); this.L.push(new Prim(t, m, o.k ?? 0.15, o.cut ? 1 : o.paint ? 2 : 0, M, a, b, c, d)); return this; }
  ell(m, p, r, o = {}) { return typeof r === 'number' ? this.put(ELL, m, { ...o, p }, r, r, r, 0) : this.put(ELL, m, { ...o, p, r: o.r }, ...r, 0); }
  box(m, p, h, d = 0.08, o = {}) { return this.put(BOX, m, { ...o, p }, h[0], h[1], h[2], d); }
  ring(m, p, R, r, o = {}) { return this.put(TOR, m, { ...o, p }, R, r, 0, 0); }
  // from a to b with radii; flat squeezes it along its own z before turning (roll)
  cone(m, a, b, ra, rb, o = {}) { const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(1e-4, d.length()); d.divideScalar(l); const M = new M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d)); M.setPosition(...a); if (o.flat) M.multiply(new M4().makeRotationY(o.roll || 0)).scale(new V3(1, 1, o.flat)); return this.put(CONE, m, { ...o, M }, ra, rb, l, 0); }
  chain(m, pts, rad, n = 6, o = {}) { const c = curve(pts), f = typeof rad === 'function' ? rad : () => rad; let a = c(0); for (let i = 0; i < n; i++) { const b = c((i + 1) / n); this.cone(m, a.toArray(), b.toArray(), f(i / n), f((i + 1) / n), { ...o, k: i ? (o.kk ?? 0.05) : o.k }); a = b; } return this; }
  paint(m, f) { this.fn.push({ m, f }); return this; } // f(x, y, z, normal) below 0: painted
  both(f) { f(1); f(-1); return this; }
  eval(x, y, z, L = this.L) {
    let d = BIG; for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.op === 2) continue; const k = q.k, u = x - q.cx, v = y - q.cy, w = z - q.cz, far = Math.sqrt(u * u + v * v + w * w) - q.R; if (q.op === 0 ? far > d + k : far > k - d) continue;
      let e = dist(q, x, y, z); if (q.op === 1) { e = -e; const h = Math.max(k - Math.abs(d - e), 0); d = Math.max(d, e) + (k > 0 ? (h * h) / (4 * k) : 0); } else { const h = Math.max(k - Math.abs(d - e), 0); d = Math.min(d, e) - (k > 0 ? (h * h) / (4 * k) : 0); } }
    return d;
  }
  box3() { const b = new THREE.Box3(), v = new V3(); for (const q of this.L) if (!q.op) { v.set(q.cx, q.cy, q.cz); b.expandByPoint(v.clone().addScalar(q.R)); b.expandByPoint(v.addScalar(-q.R)); } return b; }
  // who owns the surface here: out = [material, neighbour, distance to the line between them]
  owner(x, y, z, n, out) {
    let a = -1, da = BIG, b = -1, db = BIG; const L = this.L;
    for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.op) continue; const e = dist(q, x, y, z); if (q.m === a) da = Math.min(da, e); else if (e < da) { b = a; db = da; a = q.m; da = e; } else if (e < db) { b = q.m; db = e; } }
    let g = b < 0 ? 1 : (db - da) * 0.6; if (b < 0) b = a;
    const add = (m, e) => { if (e < 0) { if (m === a) g = Math.max(g, -e); else { b = a; a = m; g = -e; } } else if (m !== a && e < g) { b = m; g = e; } };
    for (let i = 0; i < L.length; i++) if (L[i].op === 2) add(L[i].m, dist(L[i], x, y, z)); for (const f of this.fn) add(f.m, f.f(x, y, z, n));
    out[0] = a; out[1] = b; out[2] = g; return out;
  }
  // Baked surface: positions and triangles. h is the cell size; blocks far from the surface are skipped.
  mesh(h) {
    const B = this.box3(), o = B.min.clone().subScalar(h * 1.5), S = 8, nb = ['x', 'y', 'z'].map((k) => Math.ceil((B.max[k] - o[k] + h * 1.5) / h / S)), sym = this.sym && (nb[0] += nb[0] & 1) && !!(o.x = (-nb[0] * S * h) / 2), half = nb[0] / 2, nx = nb[0] * S + 1, ny = nb[1] * S + 1, nz = nb[2] * S + 1, val = new Float32Array(nx * ny * nz).fill(NaN), id = new Int32Array(nx * ny * nz).fill(-1), solid = this.L.filter((q) => q.op !== 2), P = [], I = [], H = (h * S * Math.sqrt(3)) / 2, live = [], on = new Set();
    for (let c = 0; c < nb[2]; c++) for (let b = 0; b < nb[1]; b++) for (let a = nb[0] - 1; a >= 0; a--) {
      if (sym && a < half) { const k0 = `${nb[0] - 1 - a},${b},${c}`; if (!on.has(k0)) continue; live.push(a, b, c); for (let k = c * S; k <= c * S + S; k++) for (let j = b * S; j <= b * S + S; j++) for (let i = a * S, n = (k * ny + j) * nx; i <= a * S + S; i++) val[n + i] = val[n + nx - 1 - i]; continue; }
      const x = o.x + (a + 0.5) * S * h, y = o.y + (b + 0.5) * S * h, z = o.z + (c + 0.5) * S * h, d = this.eval(x, y, z, solid); if (Math.abs(d) > H * 1.3) continue;
      const L = solid.filter((q) => Math.hypot(x - q.cx, y - q.cy, z - q.cz) - q.R < (q.op ? H + q.k : Math.max(d, 0) + H * 2 + q.k)); live.push(a, b, c); if (sym) on.add(`${a},${b},${c}`);
      for (let k = c * S; k <= c * S + S; k++) for (let j = b * S; j <= b * S + S; j++) for (let i = a * S, n = (k * ny + j) * nx + i; i <= a * S + S; i++, n++) if (val[n] !== val[n]) val[n] = this.eval(o.x + i * h, o.y + j * h, o.z + k * h, L);
    }
    const D = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], ED = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7], g = new Float64Array(8);
    const cells = (f) => { for (let l = 0; l < live.length; l += 3) for (let k = live[l + 2] * S, k1 = k + S; k < k1; k++) for (let j = live[l + 1] * S, j1 = j + S; j < j1; j++) for (let i = live[l] * S, n = (k * ny + j) * nx + i, i1 = i + S; i < i1; i++, n++) f(i, j, k, n); };
    cells((i, j, k, n) => { let s = 0; for (let c = 0; c < 8; c++) { g[c] = val[n + D[c]]; if (g[c] < 0) s++; } if (!s || s === 8) return; let x = 0, y = 0, z = 0, m = 0;
      for (let e = 0; e < 24; e += 2) { const a = ED[e], b = ED[e + 1]; if (g[a] < 0 === g[b] < 0) continue; const t = g[a] / (g[a] - g[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; }
      id[n] = P.length / 3; P.push(o.x + (i + x / m) * h, o.y + (j + y / m) * h, o.z + (k + z / m) * h); });
    const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); }, X = 1, Y = nx, Z = nx * ny;
    cells((i, j, k, n) => { const s = val[n] < 0; if (j && k && s !== val[n + X] < 0) quad(id[n - Y - Z], id[n - Z], id[n], id[n - Y], s); if (i && k && s !== val[n + Y] < 0) quad(id[n - X - Z], id[n - X], id[n], id[n - Z], s); if (i && j && s !== val[n + Z] < 0) quad(id[n - X - Y], id[n - Y], id[n], id[n - X], s); });
    return { P: new Float32Array(P), I: new Uint32Array(I) };
  }
}

/* ---------- outlines for turned and swept parts: [x, y, nx, ny] ---------- */
// Corner points with rounded edges; flat faces keep exact normals. closed: a ring of material, seen from outside when the points run counter-clockwise.
export function outline(pts, r = 0.03, seg = 2, closed = true) {
  const n = pts.length, out = [], nor = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], R = Math.min(p[2] ?? r, Math.hypot(p[0] - a[0], p[1] - a[1]) * 0.49, Math.hypot(p[0] - b[0], p[1] - b[1]) * 0.49); if (!closed && (i === 0 || i === n - 1)) { const q = i ? nor(a, p) : nor(p, b); out.push([p[0], p[1], ...q]); continue; }
    const n0 = nor(a, p), n1 = nor(p, b), la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(p[0] - b[0], p[1] - b[1]), s = [p[0] + ((a[0] - p[0]) / la) * R, p[1] + ((a[1] - p[1]) / la) * R], e = [p[0] + ((b[0] - p[0]) / lb) * R, p[1] + ((b[1] - p[1]) / lb) * R];
    for (let j = 0; j <= seg; j++) { const t = j / seg, u = 1 - t, x = n0[0] * u + n1[0] * t, y = n0[1] * u + n1[1] * t, l = Math.hypot(x, y) || 1; out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1], x / l, y / l]); }
  }
  if (closed) out.push([...out[0]]); return out;
}

/* ---------- the collector ---------- */
const v = new V3(), w = new V3(), n3 = new THREE.Matrix3(), own = [0, 0, 0], nr = [0, 0, 0], ZERO = [0, 0];
export class Shape {
  // k: detail, 1 full, less for phones
  constructor(k = 1) { this.k = k; this.p = []; this.n = []; this.u = []; this.m = []; this.i = []; }
  seg(n, min = 3) { return Math.max(min, Math.round(n * this.k)); }
  // m: material number, or [a, b, f(x, y, z)]: b where f is above 0 (local coordinates, metres)
  push(x, y, z, a, b, c, U, W, m, ao = 1) { this.p.push(x, y, z); this.n.push(a, b, c); this.u.push(U, W); this.m.push(m[0], m[1], clamp(m[2] / 0.25, -1, 1), ao); }
  mat(m, x, y, z) { if (typeof m === 'number') { own[0] = own[1] = m; own[2] = -1; } else { own[0] = m[0]; own[1] = m[1]; own[2] = m[2](x, y, z); } return own; }
  // any three geometry
  add(g, m, o) { const M = toM(o), P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, b = this.p.length / 3; n3.getNormalMatrix(M); const flip = M.determinant() < 0; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const q = this.mat(m, v.x, v.y, v.z); v.applyMatrix4(M); w.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); this.push(v.x, v.y, v.z, w.x, w.y, w.z, T ? T.getX(i) : 0, T ? T.getY(i) : 0, q); }
    const I = g.index, c = I ? I.count : P.count; for (let i = 0; i < c; i += 3) { const a = I ? I.getX(i) : i, d = I ? I.getX(i + 1) : i + 1, e = I ? I.getX(i + 2) : i + 2; this.i.push(b + a, b + (flip ? e : d), b + (flip ? d : e)); } return this; }
  // A baked field. h cell size, tris wanted; uv(x, y, z) gives metres across and along.
  field(F, h, tris, uv, o) {
    const { P, I } = F.mesh(h / Math.min(1, Math.sqrt(this.k) * 1.05)), T = Math.round(tris * this.k); let J = I, p = P; if (ready && I.length / 3 > T) { [J] = MS.simplify(I, P, 3, T * 3, 0.02, ['RegularizeLight']); }
    const M = o && toM(o), map = new Int32Array(P.length / 3).fill(-1); let cnt = 0; if (M) n3.getNormalMatrix(M); const e = 0.004;
    const X = [], Own = [], Oth = [], G = []; // per corner: place and normal, owner, neighbour, distance to the line
    for (let q = 0; q < J.length; q++) { const a = J[q]; if (map[a] < 0) { map[a] = cnt++; let x = p[a * 3], y = p[a * 3 + 1], z = p[a * 3 + 2], gx = 0, gy = 0, gz = 0;
      for (let r = 0; r < 2; r++) { const A = F.eval(x + e, y - e, z - e), B = F.eval(x - e, y - e, z + e), C = F.eval(x - e, y + e, z - e), D = F.eval(x + e, y + e, z + e); gx = A - B - C + D; gy = -A - B + C + D; gz = -A + B - C + D; const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const d = (A + B + C + D) / 4; if (Math.abs(d) < 0.0015) break; if (!r) { const m = clamp(d, -h, h); x -= gx * m; y -= gy * m; z -= gz * m; } }
      nr[0] = gx; nr[1] = gy; nr[2] = gz; F.owner(x, y, z, nr, own); X.push(x, y, z, gx, gy, gz); Own.push(own[0]); Oth.push(own[1]); G.push(own[2]); } }
    const AO = X.length ? new Float32Array(cnt) : ZERO; for (let i = 0; i < cnt; i++) AO[i] = occ(F, X[i * 6], X[i * 6 + 1], X[i * 6 + 2], X[i * 6 + 3], X[i * 6 + 4], X[i * 6 + 5]);
    // Each triangle speaks about one pair of materials only, so the line between two never turns ragged; corners with several pairs are doubled.
    const seen = new Map(), t3 = [0, 0, 0], g3 = [0, 0, 0];
    for (let q = 0; q < J.length; q += 3) {
      for (let r = 0; r < 3; r++) t3[r] = map[J[q + r]]; const a = Own[t3[0]]; let b = -1, best = BIG; for (const u of t3) if (Own[u] !== a) b = Own[u];
      if (b < 0) { b = a; for (const u of t3) if (G[u] < best) { best = G[u]; b = Oth[u]; } for (let r = 0; r < 3; r++) g3[r] = Oth[t3[r]] === b ? G[t3[r]] : Math.max(G[t3[r]], 0.12); }
      else for (let r = 0; r < 3; r++) { const u = t3[r], o = Own[u] === a ? b : a; if (Own[u] !== a && Own[u] !== b) { g3[r] = 0; continue; } g3[r] = G[u]; if (Oth[u] === o) continue; g3[r] = BIG; for (const w of t3) if (Own[w] === o) { const l = Math.hypot(X[u * 6] - X[w * 6], X[u * 6 + 1] - X[w * 6 + 1], X[u * 6 + 2] - X[w * 6 + 2]); g3[r] = Math.min(g3[r], Math.max(0.01, l - (Oth[w] === Own[u] ? G[w] : l / 2))); } }
      const A = Math.min(a, b), B = Math.max(a, b);
      for (let r = 0; r < 3; r++) { const u = t3[r], g = Math.round(Math.min(g3[r], 0.25) * 90), k = ((u * 32 + A) * 32 + B) * 32 + g; let n = seen.get(k); if (n === undefined) { n = this.p.length / 3; seen.set(k, n); const x = X[u * 6], y = X[u * 6 + 1], z = X[u * 6 + 2], gx = X[u * 6 + 3], gy = X[u * 6 + 4], gz = X[u * 6 + 5], t = uv ? uv(x, y, z, gx, gy, gz) : ZERO; own[0] = A; own[1] = B; own[2] = A === B || Own[u] === A ? -g3[r] : g3[r];
        if (M) { v.set(x, y, z).applyMatrix4(M); w.set(gx, gy, gz).applyMatrix3(n3).normalize(); this.push(v.x, v.y, v.z, w.x, w.y, w.z, t[0], t[1], own, AO[u]); } else this.push(x, y, z, gx, gy, gz, t[0], t[1], own, AO[u]); } this.i.push(n); }
    }
    return this;
  }
  // Surface over a grid: f(a, b) -> [x, y, z, nx, ny, nz, u, v] with a in 0..na, b in 0..nb
  grid(na, nb, f, m, o) { const M = toM(o), b0 = this.p.length / 3, flip = M.determinant() < 0; n3.getNormalMatrix(M); for (let b = 0; b <= nb; b++) for (let a = 0; a <= na; a++) { const q = f(a, b), t = q[8] !== undefined ? ((own[0] = m[0]), (own[1] = m[1]), (own[2] = q[8]), own) : this.mat(m, q[0], q[1], q[2]); v.set(q[0], q[1], q[2]).applyMatrix4(M); w.set(q[3], q[4], q[5]).applyMatrix3(n3).normalize(); this.push(v.x, v.y, v.z, w.x, w.y, w.z, q[6] || 0, q[7] || 0, t); }
    for (let b = 0; b < nb; b++) for (let a = 0; a < na; a++) { const A = b0 + b * (na + 1) + a, B = A + 1, C = A + na + 1, D = C + 1; if (flip) this.i.push(A, C, B, B, C, D); else this.i.push(A, B, C, B, D, C); } return this; }
  // Turned part about y. prof: list from outline(); part of a turn from a0 to a1 gets end caps; rib(angle) widens it.
  lathe(prof, m, o = {}, seg = 24) {
    const { a0 = 0, a1 = TAU, rib, ua = 0.8, l0 } = o, n = this.seg(seg, 9), full = a1 - a0 > 6.28, L = [0]; for (let i = 1; i < prof.length; i++) L.push(L[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1])); const mid = l0 ? L[L.length - 1] / 2 : 0;
    this.grid(prof.length - 1, n, (i, j) => { const a = a0 + ((a1 - a0) * j) / n, q = prof[i], k = rib ? rib(a, q[1]) : 1, s = Math.sin(a), c = Math.cos(a); return [q[0] * k * s, q[1], q[0] * k * c, q[2] * s, q[3], q[2] * c, a * ua, L[i] - mid]; }, m, o);
    if (!full) for (const e of [0, 1]) { const a = e ? a1 : a0, s = Math.sin(a), c = Math.cos(a), sg = e ? 1 : -1, C = [0, 0]; for (const q of prof) { C[0] += q[0] / prof.length; C[1] += q[1] / prof.length; } this.fan(prof.map((q) => [q[0] * s, q[1], q[0] * c]), [C[0] * s, C[1], C[0] * c], [c * sg, 0, -s * sg], m, o, e); } return this;
  }
  fan(ring, c, nr, m, o, flip) { const M = toM(o), b0 = this.p.length / 3; if (M.determinant() < 0) flip = !flip; n3.getNormalMatrix(M); w.set(...nr).applyMatrix3(n3).normalize(); const k = w.clone(); for (const q of [c, ...ring]) { const t = this.mat(m, q[0], q[1], q[2]); v.set(...q).applyMatrix4(M); this.push(v.x, v.y, v.z, k.x, k.y, k.z, 0, 0, t); } for (let i = 1; i < ring.length; i++) this.i.push(b0, flip ? b0 + i : b0 + i + 1, flip ? b0 + i + 1 : b0 + i); return this; }
  // Round or flat tube along points. rad(t) radius, o.flat squeezes, o.roll turns the section, o.up keeps it upright
  tube(pts, rad, m, o = {}, sides = 10, seg = 14) {
    const c = curve(pts), f = typeof rad === 'function' ? rad : () => rad, n = this.seg(sides, 4), s = this.seg(seg, 3), P = [], N = [], B = [], R = [], up = new V3(...(o.up || [0, 1, 0])), LN = []; let l = 0;
    for (let i = 0; i <= s; i++) { const t = o.ends === false ? i / s : 0.5 - 0.5 * Math.cos((i / s) * Math.PI) * 0.35 - 0.325 * (1 - (2 * i) / s), p = c(t); P.push(p); R.push(Math.max(1e-4, f(t))); l += i ? p.distanceTo(P[i - 1]) : 0; LN.push(l); }
    for (let i = 0; i <= s; i++) { const T = new V3().subVectors(P[Math.min(s, i + 1)], P[Math.max(0, i - 1)]).normalize(); let q; if (o.up || !i) { q = up.clone(); if (Math.abs(q.dot(T)) > 0.98) q.set(0, 0, 1); q.addScaledVector(T, -q.dot(T)).normalize(); } else q = N[i - 1].clone().addScaledVector(T, -N[i - 1].dot(T)).normalize(); N.push(q); B.push(new V3().crossVectors(T, q)); }
    const fl = o.flat || 1, ro = o.roll || 0, x = new V3();
    return this.grid(n, s, (a, i) => { const A = (a / n) * TAU, ca = Math.cos(A), sa = Math.sin(A), cr = Math.cos(ro), sr = Math.sin(ro), nx = ca * fl, ny = sa, px = ca * cr - sa * fl * sr, py = ca * sr + sa * fl * cr, qx = nx * cr - ny * sr, qy = nx * sr + ny * cr, dr = (R[Math.min(s, i + 1)] - R[Math.max(0, i - 1)]) / Math.max(1e-4, LN[Math.min(s, i + 1)] - LN[Math.max(0, i - 1)]), r = R[i]; x.crossVectors(N[i], B[i]).normalize(); const L = Math.hypot(qx, qy) || 1;
      return [P[i].x + (N[i].x * px + B[i].x * py) * r, P[i].y + (N[i].y * px + B[i].y * py) * r, P[i].z + (N[i].z * px + B[i].z * py) * r, (N[i].x * qx + B[i].x * qy) / L - x.x * dr, (N[i].y * qx + B[i].y * qy) / L - x.y * dr, (N[i].z * qx + B[i].z * qy) / L - x.z * dr, ((a / n) * TAU - Math.PI) * 0.3, LN[i]]; }, m, o.M || o);
  }
  // Flat cut-out with rounded rim. pts [x, y]; bend(v) may curl it; smooth: curve through the points
  plate(pts, d, m, o = {}) {
    let q = pts.map((a) => new THREE.Vector2(...a)); if (o.smooth) q = new THREE.SplineCurve([...q, q[0]]).getPoints(this.seg(o.smooth, 8)).slice(0, -1); const b = o.bevel ?? Math.min(0.03, d * 0.45); let g = new THREE.ExtrudeGeometry(new THREE.Shape(q), { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: this.k > 0.8 ? 2 : 1, curveSegments: 6 }); g.translate(0, 0, b - d / 2); g.deleteAttribute('uv');
    if (o.bend) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); o.bend(v); P.setXYZ(i, v.x, v.y, v.z); } } g = mergeVertices(toCreasedNormals(g, o.crease ?? 0.7), 1e-4); return this.add(g, m, o.M || o);
  }
  // Free surface: f(u, v) -> [x, y, z, u2, v2, line], u and v from 0 to 1; its normals come from the function itself
  surf(na, nb, f, m, o = {}) { const A = this.seg(na, 4), B = this.seg(nb, 3), e = 0.004; return this.grid(A, B, (a, b) => { const u = a / A, w0 = b / B, q = f(u, w0), w = Math.min(0.992, Math.max(0.008, w0)), p = o.wrap === false ? f(Math.min(1, u + e), w) : f((u + e) % 1, w), n = o.wrap === false ? f(Math.max(0, u - e), w) : f((u + 1 - e) % 1, w), r = f(u, Math.min(1, w + e)), s = f(u, Math.max(0, w - e)), x = p[0] - n[0], y = p[1] - n[1], z = p[2] - n[2], X = r[0] - s[0], Y = r[1] - s[1], Z = r[2] - s[2], k = o.flip ? -1 : 1; return [q[0], q[1], q[2], k * (y * Z - z * Y), k * (z * X - x * Z), k * (x * Y - y * X), q[3] || 0, q[4] || 0, q[5]]; }, m, o.M || o); }
  // Leaf, feather, fin or petal: a cushioned blade from the origin along +y, wide w, thick d; curl bends the tip back (+z), cup hollows it.
  petal(l, wd, d, m, o = {}, na = 8, nb = 8) {
    const { curl = 0, cup = 0, tip = 0.5, root = 0.35 } = o, A = this.seg(na, 6), B = this.seg(nb, 4), wide = o.shape || ((t) => { const a = Math.min(1, t / root), b = Math.min(1, (1 - t) / tip); return (0.35 + 0.65 * Math.sin((a * Math.PI) / 2)) * Math.sqrt(Math.max(0, 1 - (1 - b) * (1 - b))); }), pt = (a, t) => { const an = (a / A) * TAU, W = wide(t) * wd * 0.5, x = Math.cos(an) * W, y = Math.sin(an) * d * 0.5 * Math.min(1, wide(t) * 1.6), k = curl * t * t; return [x, t * l * (1 - 0.15 * Math.abs(curl) * t), y + k * l + (cup * x * x) / wd]; };
    return this.grid(A, B, (a, b) => { const t = b / B, p = pt(a, t), e = pt(a + 0.25, t), c = pt(a - 0.25, t), g = pt(a, Math.min(0.985, t + 0.02)), h = pt(a, Math.min(0.985, t + 0.02) - 0.04); let ux = e[0] - c[0], uy = e[1] - c[1], uz = e[2] - c[2]; const vx = g[0] - h[0], vy = g[1] - h[1], vz = g[2] - h[2]; if (Math.hypot(ux, uy, uz) < 1e-6) { const an = (a / A) * TAU; return [...p, Math.cos(an) * 0.2, 1, Math.sin(an) * 0.2, p[0], p[1]]; } return [...p, uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, p[0], p[1]]; }, m, o.M || o);
  }
  ball(r, m, o, a = 16, b = 11) { const A = this.seg(a, 6), B = this.seg(b, 4), R = typeof r === 'number' ? [r, r, r] : r; return this.grid(A, B, (i, j) => { const t = Math.PI - (j / B) * Math.PI, s = Math.sin(t), x = Math.cos((i / A) * TAU) * s, y = Math.cos(t), z = -Math.sin((i / A) * TAU) * s; return [x * R[0], y * R[1], z * R[2], x / R[0], y / R[1], z / R[2], (i / A) * TAU * R[0], y * R[1]]; }, m, o); }
  // Domed eye facing -z; uv runs from -1 to 1 for the painted eye
  eye(rx, ry, d, m, o, a = 14, b = 4) { const A = this.seg(a, 8), B = this.seg(b, 2); return this.grid(A, B, (i, j) => { const t = (i / A) * TAU, r = j / B, x = -Math.cos(t) * r, y = Math.sin(t) * r, z = Math.sqrt(Math.max(0, 1 - r * r * 0.92)); return [x * rx, y * ry, -z * d, x / rx, y / ry, -z / d, x, y]; }, m, o); }
  // Shade the corners by what is around them. F: field in the same space (o moves this shape into it)
  shade(F, o, k = 1) { const M = o && place(o), P = this.p, N = this.n; for (let i = 0; i < P.length / 3; i++) { v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); w.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); if (M) { v.applyMatrix4(M); w.transformDirection(M); } const q = occ(F, v.x, v.y, v.z, w.x, w.y, w.z); this.m[i * 4 + 3] = Math.min(this.m[i * 4 + 3], 1 - (1 - q) * k); } return this; }
  get tris() { return this.i.length / 3; }
  build() {
    const n = this.p.length / 3, g = new THREE.BufferGeometry(), N = new Int8Array(n * 4), A = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { const l = Math.hypot(this.n[i * 3], this.n[i * 3 + 1], this.n[i * 3 + 2]) || 1; for (let j = 0; j < 3; j++) N[i * 4 + j] = Math.round((this.n[i * 3 + j] / l) * 127); const m = this.m; A[i * 4] = m[i * 4]; A[i * 4 + 1] = m[i * 4 + 1]; A[i * 4 + 2] = Math.round((m[i * 4 + 2] * 0.5 + 0.5) * 255); A[i * 4 + 3] = Math.round(clamp(m[i * 4 + 3], 0, 1) * 255); }
    // every triangle faces the way its corners say
    const I = this.i, P = this.p, O = this.n; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], q = P[c] - P[a], r = P[c + 1] - P[a + 1], t = P[c + 2] - P[a + 2]; if ((y * t - z * r) * (O[a] + O[b] + O[c]) + (z * q - x * t) * (O[a + 1] + O[b + 1] + O[c + 1]) + (x * r - y * q) * (O[a + 2] + O[b + 2] + O[c + 2]) < 0) { const k = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = k; } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2)); g.setAttribute('aM', new THREE.BufferAttribute(A, 4)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}
// soft contact shade from three steps out along the normal
const STEP = [0.07, 0.2, 0.48], WT = [2.2, 1.25, 0.62];
function occ(F, x, y, z, a, b, c) { let s = 0; for (let i = 0; i < 3; i++) { const h = STEP[i], d = F.eval(x + a * h, y + b * h, z + c * h); if (d < h) s += (h - Math.max(d, -0.1)) * WT[i]; } return clamp(1.04 - s, 0.12, 1); }

// A light copy for far away: same corners, fewer triangles. ratio of the triangles to keep.
export function lighter(g, ratio, err = 0.12, pack) {
  if (!ready || ratio >= 1) return g; const P = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.aM.array, c = P.length / 3, at = new Float32Array(c * 4), I = new Uint32Array(g.index.array); for (let i = 0; i < c; i++) { for (let j = 0; j < 3; j++) at[i * 4 + j] = N[i * 4 + j] / 127; at[i * 4 + 3] = A[i * 4 + 2] / 255; }
  const T = Math.max(12, Math.round((I.length / 3) * ratio)) * 3; let [J] = MS.simplifyWithAttributes(I, P, 3, at, 4, [0.4, 0.4, 0.4, pack ? 0.9 : 0.3], null, T, err, pack ? [] : ['Prune', 'Permissive']); if (!pack && J.length > T * 1.35) [J] = MS.simplifySloppy(I, P, 3, null, T, 0.2);
  const o = new THREE.BufferGeometry();
  if (pack) { const map = new Int32Array(c).fill(-1); let n = 0; J = J.map((i) => (map[i] < 0 ? (map[i] = n++) : map[i])); for (const k in g.attributes) { const a = g.attributes[k], S = a.itemSize, B = new a.array.constructor(n * S); for (let i = 0; i < c; i++) if (map[i] >= 0) for (let j = 0; j < S; j++) B[map[i] * S + j] = a.array[i * S + j]; o.setAttribute(k, new THREE.BufferAttribute(B, S, a.normalized)); } } else for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
  o.setIndex(new THREE.BufferAttribute(c > 65535 ? J : new Uint16Array(J), 1)); o.boundingSphere = g.boundingSphere; return o;
}

/* ---------- the finish ---------- */
// Patterns: scales, fur, feathers, tread, painted eye, straw, brushed metal, cloth, belly bands.
export const PAT = { none: 0, scales: 1, fur: 2, feather: 3, rubber: 4, eye: 5, straw: 6, brushed: 7, cloth: 8, bands: 9, brow: 12, tooth: 13 }; const SLOTS = 24;
const VP = /* glsl */`
attribute vec4 aM; uniform vec4 uPA[${SLOTS}], uPB[${SLOTS}], uPC[${SLOTS}]; varying vec4 vA, vB, vPA, vPB, vX; varying vec4 vM; uniform float uTime;
#ifdef SWIM
uniform vec4 uSwim, uBend;
#endif
#ifdef SILK
uniform vec4 uSilk;
#endif
#ifdef FACE
uniform vec4 uF0, uF1, uCorner, uBrowP, uJaw; varying vec3 vR; float fJ, fB, fS, fK;
vec3 rx(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z); }
vec3 rz(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z); }
// fJ: turn of the jaw, fB: turn of a brow. fS: side, -1 left
void faceUp(){ vR=position; fS=position.x<0.?-1.:1.; fJ=0.; fB=0.; fK=0.;
 #ifdef USE_SKINNING
  fK=uF1.x*dot(skinWeight,vec4(lessThan(abs(skinIndex-5.),vec4(.5)))); fJ=-fK*uF1.w;
 #endif
  if(uPB[int(aM.x+.5)].z>11.5&&uPB[int(aM.x+.5)].z<12.5){ float b=fS<0.?uF0.z:uF0.w; fB=fS*(b<0.?-b*.5:-b*.12); }
}
#endif`;
const VN = /* glsl */`
#ifdef FACE
 faceUp(); if(fJ!=0.) objectNormal=rx(objectNormal,fJ); if(fB!=0.) objectNormal=rz(objectNormal,fB);
#endif
#ifdef SWIM
 { float k=max(0.,position.z-uBend.w), a=uSwim.x-position.z*uSwim.w, d=cos(a)*uSwim.y*uSwim.w*-k-uBend.x*k*.6; objectNormal=normalize(objectNormal+vec3(-objectNormal.z*0.,0.,-objectNormal.x*d)); }
#endif`;
// SWIM: a wave runs down +z from uBend.w on; uBend.xy lean it to the side and up. SILK: a strip laid out along uv.y in the wind; uSilk = side, speed, phase, seed.
// FACE: jaw, brows and mouth corners of a driver move in the shader. uF0 = lids left right, brows left right; uF1 = mouth, smile, dizzy, widest jaw.
const VT = /* glsl */`
#ifdef FACE
 { if(fJ!=0.) transformed=uJaw.xyz+rx(transformed-uJaw.xyz,fJ)-vec3(0.,uJaw.w*fK,0.); vec3 side=vec3(fS,1.,1.); if(uPB[int(aM.x+.5)].z>11.5&&uPB[int(aM.x+.5)].z<12.5){ float b=fS<0.?uF0.z:uF0.w; vec3 o=uBrowP.xyz*side; transformed=o+rz(transformed-o,fB); transformed.y+=uBrowP.w*(b<0.?b*.45:b); }
   vec3 q=(position-uCorner.xyz*side)/uCorner.w; float k=exp(-dot(q,q)*1.4)*uF1.y*uCorner.w; transformed+=k*vec3(fS*.18,.42,.12); }
#endif
#ifdef SWIM
 { float k=max(0.,position.z-uBend.w), a=uSwim.x-position.z*uSwim.w; transformed.x+=sin(a)*uSwim.y*k+uBend.x*k*k*.5; transformed.y+=cos(a*.8+.6)*uSwim.z*k+uBend.y*k*k*.5; }
#endif
#ifdef SILK
 { float u=uv.y, j=uv.x, v=min(uSilk.y,1.3), v1=min(1.,v), w=uSilk.z, a=w*1.2-u*5.5+j*2.1, b=w*.75-u*4.2+j*3.6, k=u*(.35+.65*u);
   vec3 c0=vec3((.55+j*.35)*u*(1.-.35*u)+uSilk.x*u*u*1.5+sin(b)*k*.22, u*(.62*v-.05-j*.22)-(1.-v1)*u*u*1.0+sin(a)*k*.26*(.4+v), u*(2.35-j*.6)*(.35+.65*v1));
   float tw=.5+sin(b*.8)*.6*u-j*.3; vec3 s=vec3(cos(tw),sin(tw),0.), up=normalize(vec3(-sin(tw),cos(tw),-cos(a)*.6*k*2.)); transformed=vec3(j*.05,-j*.05,0.)+c0+s*position.x+up*position.y; objectNormal=normalize(up*normal.y+s*normal.x); transformedNormal=normalize(normalMatrix*objectNormal); vNormal=transformedNormal; }
#endif`;
const VC = /* glsl */`
 { int a=int(aM.x+.5), b=int(aM.y+.5); vA=uPA[a]; vB=uPA[b]; vPA=uPB[a]; vPB=uPB[b]; vX=vec4(uPC[a].xy,uPC[b].xy); vM=vec4((aM.z/255.-.5)*.5,aM.w/255.,uv); }`;
const FP = /* glsl */`
varying vec4 vA, vB, vPA, vPB, vX, vM; uniform sampler2D tNoise; uniform vec4 uTint; uniform float uFade, uRim, uFill, uBlink, uPale; uniform vec2 uLook; uniform vec3 uSunL, uTrim;
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture2D(tNoise,(i+f+.5)/512.).x; }
float by2(vec2 a){ a=floor(a); return fract(a.x*.5+a.y*a.y*.75); }
// one layer of round scales, free edge toward +y: offset from the middle, edge, number
vec4 scale1(vec2 p){ float r=floor(p.y*2.)-1.; vec2 d; float k=0., x=0.; for(int i=0;i<3;i++){ k=r+float(i); x=p.x+mod(k,2.)*.5; d=vec2(fract(x)-.5,p.y-k*.5); if(dot(d,d)<.25) break; } return vec4(d,length(d),floor(x)*7.1+k*3.7); }
float gM, gK, gR, gAo, gSh, gIr; vec3 gC, gG;
#ifdef FACE
uniform vec4 uF0, uF1, uF2, uMo, uMp, uCheek; varying vec3 vR; uniform float uTime;
// The painted eye. e runs from -1 to 1, x outward; the way it looks, the lids and the spirals come from the uniforms.
void eyeball(vec2 e){ float s=vR.x<0.&&uF2.w<1.5?-1.:1., lid=s<0.?uF0.x:uF0.y, bw=s<0.?uF0.z:uF0.w, R=length(e), wide=max(0.,bw), an=max(0.,-bw); vec2 w=vec2(e.x*s,e.y), l=w-uLook*vec2(.30,.24)-vec2(-s*.05,-.02); bool none=uF2.w*s>.5&&uF2.w<1.5; if(none) l+=9.; float r=length(l*vec2(1.,.94)), a=max(fwidth(r),.004), ri=(.66-.09*wide)*uF2.x;
  vec3 ir=mix(vA.rgb*2.2,vA.rgb*.42,smoothstep(-.6,.42,l.y)); gC=vec3(.97,.955,.92)*(1.-.35*smoothstep(.35,.95,e.y)); gC=mix(gC,ir,smoothstep(ri+a,ri-a,r)); gC=mix(gC,vA.rgb*.12,smoothstep(ri+a,ri-a,r)*smoothstep(ri-.12,ri-.05,r)); gC=mix(gC,vec3(.006,.005,.012),smoothstep(ri*.62+a,ri*.62-a,length(l*vec2(1.06,.92))));
  float hi=smoothstep(.19+a,.19-a,length(l-vec2(.22,.30)))+.8*smoothstep(.085+a,.085-a,length(l-vec2(-.24,-.26)));
  if(uF2.y>.01){ float g=atan(l.x,l.y), q=r*(1.+.42*cos(g*5.))/ri, k=uF2.y; vec3 z=mix(vec3(1.,.95,.62),vec3(1.,.72,.12),smoothstep(-.3,.4,-l.y)); gC=mix(gC,mix(vA.rgb*.5,z,smoothstep(.74+a,.74-a,q)),k*smoothstep(ri*1.12+a,ri*1.12-a,r)); hi*=1.-k; }
  if(uF1.z>.01&&!none){ float g=atan(l.y,l.x)/6.2832, q=abs(fract(r*2.3-g*s-uTime*1.3*s)-.5), t=smoothstep(.30,.24,q); vec3 z=mix(vec3(.97,.95,.92),vA.rgb*.25+vec3(.02,.01,.03),t); float k=smoothstep(.35,.5,uF1.z); gC=mix(gC,z,k); hi*=1.-k; }
  float up=1.04-lid*(1.72+.3*step(.9,lid))+(1.-e.x*e.x)*(-.10+.12*lid)*step(.01,lid)+e.x*(an*.42-wide*.05)-an*.34, lo=-1.06+max(0.,uF1.y)*.34*(1.-.6*wide)+max(0.,uF1.y)*(1.-e.x*e.x)*.2; up=max(up,lo-.02);
  float b=max(fwidth(e.y),.004), on=max(smoothstep(-b,b,e.y-up),smoothstep(-b,b,lo-e.y)), ln=smoothstep(.13+b,.13-b,abs(e.y-up-.05)); gC=mix(gC,vec3(.015,.009,.014),smoothstep(.86,.93,R+max(0.,e.y)*.07)); gC=mix(gC,vB.rgb*(.82+.18*smoothstep(up,1.,e.y)),on); gC=mix(gC,vec3(.02,.012,.016),ln*max(step(.02,lid),step(.1,an))*step(R,.99)); 
  if(lid>.9){ float j=max(0.,uF1.y), yc=mix(-.30+.30*e.x*e.x,.22-.62*e.x*e.x,smoothstep(.15,.5,j)); on=1.; gC=mix(vB.rgb,vec3(.02,.012,.016),smoothstep(.10+b,.10-b,abs(e.y-yc))*smoothstep(.93,.86,abs(e.x))); }
  hi*=1.-on; gG=vec3(hi); gR=mix(.08,vB.w,on); gK=1.-on; }
#endif`;
const FA = /* glsl */`
#ifdef FADE
 if(by2(gl_FragCoord.xy*.5)*.25+by2(gl_FragCoord.xy)+.03>uFade) discard;
#endif
 { float mx=vM.x, rg=vPA.z>10.5?vPA.w:vPB.z>10.5?-vPB.w:0.; if(rg!=0.) mx=(.25-abs(fract(vM.w*abs(rg)+.02*sin(vM.z*40.))-.5))/rg; float w=max(fwidth(mx),.0006), t=smoothstep(-w,w,mx); vec4 c=mix(vA,vB,t), q=mix(vPA,vPB,t); vec2 x=mix(vX.xy,vX.zw,t), uv0=vM.zw; gC=c.rgb; gR=c.a; gM=q.x; gK=q.y; gSh=x.x; gIr=x.y; gAo=vM.y; gG=vec3(0.);
  int pat=int(t>.5?vPB.z+.5:vPA.z+.5); float fr=t>.5?vPB.w:vPA.w; vec2 p=uv0*fr, fw2=fwidth(p); float fw=max(fw2.x,fw2.y*(pat==2?.2:1.)), am=1.-smoothstep(.22,.8,fw);
  float line=max(vPA.w<0.?-vPA.w:0.,vPB.w<0.?-vPB.w:0.); if(line>0.&&abs(vM.x)<line){ float e=smoothstep(line+w,line-w,abs(vM.x)); gC=mix(gC,uTrim,e); gM=mix(gM,1.,e); gR=mix(gR,.28,e); }
  
#ifdef FACE
 if(pat==5) eyeball(uv0); else if(pat!=13&&vR.z<uMo.w+.2&&abs(vR.x)<uMp.x){ float t=vR.z-uMo.w, sm=max(0.,uF1.y), end=uMp.z+.10*sm, y=uMo.x+uMo.y*(vR.z-uMo.z)+(t>-.12?(t+.12)*(t+.12)*(1.5+4.*uF1.y):0.), wd=uMp.y*(1.-smoothstep(end-.12,end,t)), b=max(fwidth(vR.y),.002); gC=mix(gC,vec3(.035,.012,.014),smoothstep(wd+b,wd-b,abs(vR.y-y))*step(t,end)*uMp.w); if(uF2.z>.01){ vec3 q=(vec3(abs(vR.x),vR.yz)-uCheek.xyz)/uCheek.w; gC=mix(gC,vec3(.95,.18,.16),uF2.z*.6*smoothstep(1.,.35,length(q))); } }
  if(pat==5){}
#else
  if(false){}
#endif
  else if(pat==5){ vec2 e=uv0; vec2 l=e-uLook*.14; float r=length(l*vec2(1.,.93)), a=max(fwidth(r),.004), R=length(e); vec3 ir=mix(vA.rgb*1.7,vA.rgb*.30,smoothstep(-.75,.45,l.y)); gC=mix(vec3(.96,.95,.92),ir,smoothstep(.80+a,.80-a,r)); gC=mix(gC,vA.rgb*.10,smoothstep(.81+a,.81-a,r)*smoothstep(.68,.76,r)); gC=mix(gC,vec3(.004,.004,.010),smoothstep(.50+a,.50-a,length((l-vec2(0.,.05))*vec2(1.08,.9)))); gC=mix(gC,vec3(.012,.008,.014),smoothstep(.87,.92,R+max(0.,e.y)*.06));
   gG=vec3(1.)*(smoothstep(.23+a,.23-a,length(l-vec2(.27,.36)))+.75*smoothstep(.10+a,.10-a,length(l-vec2(-.30,-.30)))); float ld=1.-uBlink*2.05-.02, on=smoothstep(-.03,.03,e.y-ld); gC=mix(gC,vB.rgb*(.75+.25*step(.07,e.y-ld)),on); gG*=1.-on; gR=mix(.08,.6,on); gK=1.-on; }
#if Q<1
  else if(pat==1&&am>.01){ vec4 s=scale1(p); float ed=smoothstep(.28,.5,s.z); gC*=mix(1.,1.12-.6*ed*ed,am); }
#endif
#if Q>0
  else if(pat==1&&am>.01){ vec4 s=scale1(p); float rnd=fract(sin(s.w)*43.7), ed=smoothstep(.30,.5,s.z); gC*=mix(1.,(.86+.34*rnd)*(1.14-.74*ed*ed),am); gG=vec3(s.xy*vec2(1.5,1.1)+vec2(0.,-.18),0.)*am; gR=mix(gR,gR*.8+.12*ed,am); }
  else if(pat==3&&am>.01){ vec4 s=scale1(p*vec2(1.,.52)); float rnd=fract(sin(s.w)*43.7), ed=smoothstep(.32,.5,s.z), barb=vn(vec2(p.y*7.+abs(s.x)*16.,s.w))-.5; gC*=mix(1.,(.93+.14*rnd)*(1.05-.38*ed*ed)*(1.+barb*.12)*(1.-.18*smoothstep(.045,.01,abs(s.x))),am); gG=vec3(s.x*1.1+barb*.25,s.y*.7-.12,0.)*am; }
  else if(pat==2||pat==11){ if(pat==11) p=uv0*9.; vec2 q=vec2(p.x+vn(p*vec2(.35,.22))*1.7,p.y*.17); float a=vn(q), b=vn(q*vec2(2.7,2.1)+9.), m=(a-.5)*.62+(b-.5)*.38; float e=.35, dx=((vn(q+vec2(e,0.))-a)*.62+(vn((q+vec2(e*.6,0.))*vec2(2.7,2.1)+9.)-b)*.38); gC*=1.+m*.95*am; gG=vec3(-dx*2.6,0.,0.)*am; }
  else if(pat==6&&am>.01){ float s=sin(p.x*6.283), k=sin(p.y*6.283+(step(0.,s)-.5)*3.1416); gC*=mix(1.,(.80+.20*abs(s))*(.88+.14*k)*(.85+.3*vn(p*vec2(.9,.21))),am); gG=vec3(cos(p.x*6.283)*.55,cos(p.y*6.283)*.2,0.)*am; }
  else if(pat==7){ float a=vn(vec2(p.x*.5,p.y*22.)); gR+=(a-.5)*.22*am; gG=vec3(0.,(a-.5)*.22,0.)*am; gC*=.95+.1*a; }
  else if(pat==8&&am>.01){ vec2 s=sin(p*6.283); float a2=am*am*am; gC*=1.-.07*a2*(1.-abs(s.x*s.y)); gG=vec3(s*.10,0.)*a2; }
  else if(pat==4){ gR+=(vn(uv0*31.)-.5)*.12; gC*=.85+.3*vn(uv0*9.); }
  else if(pat==10&&am>.01){ float y=abs(uv0.y), c=fract(uv0.x+y*1.6), g=smoothstep(.0,.07,c)*smoothstep(.40,.33,c); g=max(g,smoothstep(.035,.02,y)); gC*=mix(1.,1.-.72*g,am); gR=.75; gG=vec3((smoothstep(.0,.07,c)-smoothstep(.33,.40,c))*(step(c,.07)+step(.33,c)*step(c,.4))*.8,0.,0.)*am; }
  else if(pat==9&&am>.01){ float y=fract(p.y), e=smoothstep(.0,.16,y)*smoothstep(1.,.86,y); gC*=mix(1.,.55+.45*e,am); gG=vec3(0.,(y-.5)*.9,0.)*am; }
#endif
  gC=mix(gC,vec3(1.),uPale); diffuseColor.rgb=gC; }`;
const FN = /* glsl */`
#if Q>0
 { vec3 q0=dFdx(-vViewPosition), q1=dFdy(-vViewPosition); vec2 s0=dFdx(vM.zw), s1=dFdy(vM.zw); vec3 b1=cross(q1,normal), b0=cross(normal,q0), T=b1*s0.x+b0*s1.x, B=b1*s0.y+b0*s1.y; float dd=max(dot(T,T),dot(B,B)); if(dd>0.&&gG.x+gG.y!=0.&&gG.z==0.) normal=normalize(normal+(T*gG.x+B*gG.y)*inversesqrt(dd)*.75); }
#endif
 if(gIr>0.){ float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.); vec3 h=.5+.5*cos(6.283*(vec3(.0,.33,.62)+nv*1.15+vM.w*.10)); diffuseColor.rgb=mix(diffuseColor.rgb,h*h*vec3(.62,.42,1.)*.9,gIr*(1.-nv*.35)); }`;
const FG = /* glsl */`
 { float nv=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.), up=(normal*mat3(viewMatrix)).y; totalEmissiveRadiance+=uSunL*nv*nv*nv*uRim*.5*smoothstep(-.2,.6,up)*gAo+diffuseColor.rgb*uFill*(1.-nv)*gAo*(1.-gM*.6); totalEmissiveRadiance+=diffuseColor.rgb*(uSunL*.35+.1)*gSh*nv*nv*(.6+.4*up)*gAo; if(gG.z>0.) totalEmissiveRadiance+=vec3(gG.z)*.9; }`;
const FL = /* glsl */`
#ifdef USE_CLEARCOAT
 material.clearcoat*=gK*(.35+.65*gAo);
#endif`;
const FO = /* glsl */`
 reflectedLight.indirectDiffuse*=gAo*mix(vec3(1.),vec3(1.04,1.,.98),1.-gAo); reflectedLight.indirectSpecular*=gAo; reflectedLight.directDiffuse*=.45+.55*gAo;
#ifdef USE_CLEARCOAT
 clearcoatSpecularIndirect*=gAo;
#endif`;
// mats: list of { c colour, r roughness, m metal, k coat, pat, f pattern size (below 0: width of a gold line at its border), sheen, irid }
export function palette(mats) { const A = [], B = [], C = [], c = new THREE.Color(); for (let i = 0; i < SLOTS; i++) { const q = mats[i] || {}; c.set(q.c ?? 0xff00ff); A.push(new THREE.Vector4(c.r, c.g, c.b, q.r ?? 0.5)); B.push(new THREE.Vector4(q.m || 0, q.k || 0, q.pat || 0, q.f || 0)); C.push(new THREE.Vector4(q.sheen || 0, q.irid || 0, 0, 0)); } return { uPA: { value: A }, uPB: { value: B }, uPC: { value: C } }; }
export function coat(uniforms, { swim, silk, face, q = 2 } = {}) {
  const m = q > 0 && !silk ? new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.07 }) : new THREE.MeshStandardMaterial(); if (silk) m.side = THREE.DoubleSide; m.defines = { ...m.defines }; if (swim) m.defines.SWIM = 1; if (silk) m.defines.SILK = 1; if (face) m.defines.FACE = 1;
  m.uniforms = { uTime: U.uTime, tNoise: U.tNoise, uSunL: U.uSunL, uFill: U.uFill, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uFade: { value: 1 }, uRim: { value: 0.35 }, uBlink: { value: 0 }, uPale: { value: 0 }, uLook: { value: new THREE.Vector2() }, uTrim: { value: new THREE.Color(0xffc04a) }, ...uniforms };
  const after = (s, k, t) => s.replace(`#include <${k}>`, `#include <${k}>\n${t}`), vert = (s) => after(after(after(s, 'common', VP), 'beginnormal_vertex', VN), 'begin_vertex', VT);
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, m.uniforms); s.vertexShader = after(vert(s.vertexShader), 'project_vertex', VC); let f = s.fragmentShader; f = after(f, 'fog_pars_fragment', FP); f = after(f, 'color_fragment', FA); f = after(f, 'metalnessmap_fragment', 'roughnessFactor=clamp(gR,.05,1.); metalnessFactor=gM;'); f = after(f, 'normal_fragment_maps', FN); f = after(f, 'emissivemap_fragment', FG); f = after(f, 'lights_physical_fragment', FL); f = after(f, 'lights_fragment_end', FO); s.fragmentShader = f.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,uTint.rgb*uTint.rgb*.9,uTint.a);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'coat'; if (swim || silk || face) { const d = new THREE.MeshDepthMaterial(); d.defines = face ? { FACE: 1 } : swim ? { SWIM: 1 } : { SILK: 1 }; if (silk) d.side = THREE.DoubleSide; d.onBeforeCompile = (s) => { Object.assign(s.uniforms, m.uniforms); s.vertexShader = after(after(s.vertexShader, 'common', VP), 'begin_vertex', 'vec3 objectNormal=normal, transformedNormal=normal, vNormal=normal;\n' + (face ? 'faceUp();\n' : '') + VT); }; d.customProgramCacheKey = () => 'coatdepth'; m.depth = d; }
  return m;
}
