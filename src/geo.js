// Tiny modelling kit: glue primitives into one mesh with vertex colours. Colours are written as sRGB hex and turned into light once, in build().
import * as THREE from 'three';
import { rng, lerp } from './core.js';
const LIN = THREE.LinearSRGBColorSpace, m4 = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), e = new THREE.Euler(), qn = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color();

export const DETAIL = { k: 1 }; // how fine the carts are, set with the quality level

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.u = []; this.i = []; this.id = 0.13; }
  next() { this.id = (this.id + 0.381966) % 1; if (this.id > 0.985) this.id = 0.05; return this.id; }
  // o: p position, r rotation, s scale, c colour, g second colour (gradient along local y), glow (shines by itself), mat (extra matrix), flat; id is no longer used
  add(geo, o = {}) {
    if (o.flat && geo.index) geo = geo.toNonIndexed(), geo.computeVertexNormals();
    const s = o.s == null ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s, r = o.r || [0, 0, 0], p = o.p || [0, 0, 0];
    m4.compose(pv.set(...p), qn.setFromEuler(e.set(r[0], r[1], r[2], o.order || 'XYZ')), sv.set(...s)); if (o.mat) m4.premultiply(o.mat); nm.getNormalMatrix(m4);
    const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv, base = this.p.length / 3;
    const ink = (o.id ?? this.next()) + (o.glow ? 1 : 0); c1.setHex(o.c ?? 0xffffff, LIN);
    let y0 = 0, y1 = 1; if (o.g != null) { c2.setHex(o.g, LIN); geo.computeBoundingBox(); y0 = geo.boundingBox.min.y; y1 = geo.boundingBox.max.y; }
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const ly = (v.y - y0) / (y1 - y0 || 1), lx = v.x, lyy = v.y, lz = v.z; v.applyMatrix4(m4); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      let cr = c1.r, cg = c1.g, cb = c1.b, kk = ink;
      if (o.g != null) { const t = Math.pow(ly, o.gp || 1); cr = lerp(cr, c2.r, t); cg = lerp(cg, c2.g, t); cb = lerp(cb, c2.b, t); }
      if (o.paint) { const q = o.paint(lx, lyy, lz); if (q != null) { const h = q.c ?? q; cr = ((h >> 16) & 255) / 255; cg = ((h >> 8) & 255) / 255; cb = (h & 255) / 255; if (q.id) kk = q.id; } }
      this.c.push(cr, cg, cb); this.k.push(kk); this.u.push(UV ? UV.getX(i) : 0, UV ? UV.getY(i) : 0);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.i.push(base + geo.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(base + i);
    return this;
  }
  box(w, h, d, o) { return this.add(new THREE.BoxGeometry(w, h, d), o); }
  ball(r, o, a = 14, b = 10) { return this.add(new THREE.SphereGeometry(r, a, b), o); }
  cyl(r0, r1, h, o, n = 12, open = false) { return this.add(new THREE.CylinderGeometry(r1, r0, h, n, 1, open), o); }
  cone(r, h, o, n = 12) { return this.add(new THREE.ConeGeometry(r, h, n), o); }
  torus(r, t, o, a = 20, b = 8, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, t, b, a, arc), o); }
  lathe(pts, o, n = 16) { return this.add(new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), n), o); }
  // Tube along points with a radius function r(t).
  tube(pts, rad, o, n = 8, seg = 18) {
    const cu = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(cu, seg, 1, n), P = g.attributes.position, c = new THREE.Vector3(), f0 = typeof rad === 'function' ? rad : () => rad, cp = o && o.cap, f = cp ? (t) => f0(t) * Math.sqrt(Math.min(1, Math.max(0.0004, (1 - t) / cp))) : f0;
    for (let i = 0; i <= seg; i++) { cu.getPointAt(i / seg, c); for (let j = 0; j <= n; j++) { const k = i * (n + 1) + j, R = f(i / seg); P.setXYZ(k, c.x + (P.getX(k) - c.x) * R, c.y + (P.getY(k) - c.y) * R, c.z + (P.getZ(k) - c.z) * R); } }
    return this.add(g, o);
  }
  // Flat cut-out from 2D points (x,y), optional thickness and curve through points.
  cut(pts, o = {}) {
    const sh = new THREE.Shape(); if (o.round) sh.setFromPoints(new THREE.SplineCurve([...pts, pts[0]].map((q) => new THREE.Vector2(...q))).getPoints(o.round)); else sh.setFromPoints(pts.map((q) => new THREE.Vector2(...q)));
    const g = o.depth ? new THREE.ExtrudeGeometry(sh, { depth: o.depth, bevelEnabled: false, curveSegments: 4 }) : new THREE.ShapeGeometry(sh, 6);
    return this.add(g, o);
  }
  build() {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n), n = this.k.length, c = new Float32Array(n * 4), lin = (v) => (v < 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) c[i * 4 + j] = lin(this.c[i * 3 + j]); c[i * 4 + 3] = this.k[i] >= 1 ? 0 : 1; } // alpha 0 marks lamps
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.setAttribute('uv', F(this.u, 2));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingSphere(); return g;
  }
}
// Lumpy rock/foliage blob.
export function blob(r, seed, amp = 0.25, det = 2, flat = 1, soft = true) {
  const g = new THREE.IcosahedronGeometry(r, det), P = g.attributes.position, R = rng(seed), w = Array.from({ length: 5 }, () => [R.range(-1, 1), R.range(-1, 1), R.range(-1, 1), R.range(1.2, 3), R() * 6]);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r; let k = 1; for (const q of w) k += Math.sin((x * q[0] + y * q[1] + z * q[2]) * q[3] + q[4]) * amp * 0.35; P.setXYZ(i, x * r * k, y * r * k * flat, z * r * k); }
  g.computeVertexNormals(); if (soft) for (let i = 0; i < P.count; i++) { v.set(P.getX(i), P.getY(i) / (flat * flat), P.getZ(i)).normalize(); g.attributes.normal.setXYZ(i, v.x, v.y, v.z); } return g;
}
