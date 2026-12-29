// Stage sets of the Four Seasons cup: Glass Lake, Snow Monkey Pass, Maple Switchbacks, Petal Speedway.
import * as THREE from 'three';
import { Geo } from '../../geo.js';
import { LANE } from '../../track.js';
import { TAU, rng, lerp } from '../../core.js';
import { C, Kit, creased, paperLamp, plate, propMat, roof, shoji } from '../props.js';

const V = THREE.Vector3;
const ring = (r, n = 20, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);

/* ---------- shared helpers ---------- */
// A kit for one large thing. `d` 1 gives lighter shapes for things that come in numbers.
function newKit(ctx, d) { const k = new Kit({ q: ctx.q, print: ctx.print }, d); k.ao = false; k.snow = !!ctx.P.snow; k.big = true; k.bev = 3; return k; }
function mesh(ctx, fn, o = {}) {
  const k = newKit(ctx, o.d); fn(k); const m = new THREE.Mesh(k.build(), propMat.one);
  m.receiveShadow = ctx.q > 0; m.castShadow = ctx.q > 0 && !!o.cast; m.userData.noCast = !m.castShadow; m.name = o.name || 'set';
  (o.to || ctx.root).add(m); return m;
}
// One shape in many places, in squares of 260 m, so only what is ahead gets drawn. list: [x, y, z, ry, s]. `small`: made of fewer pieces.
function many(ctx, name, fn, list, small) {
  if (!list.length) return;
  const k = newKit(small ? { ...ctx, q: Math.max(0, ctx.q - 1) } : ctx, Math.min(1, ctx.q)); k.big = false; k.bev = 0.7; fn(k);
  const g = k.build(), m = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new V(0, 1, 0), p = new V(), s = new V(), cells = new Map(); let last;
  for (const e of list) { const id = list.length < 10 ? 0 : Math.floor(e[0] / 260) + ',' + Math.floor(e[2] / 260); cells.has(id) ? cells.get(id).push(e) : cells.set(id, [e]); }
  for (const l of cells.values()) {
    const im = last = new THREE.InstancedMesh(g, propMat.many, l.length); l.forEach(([x, y, z, ry = 0, sc = 1], i) => im.setMatrixAt(i, m.compose(p.set(x, y, z), Q.setFromAxisAngle(up, ry), s.set(sc, sc, sc))));
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.length * 3).fill(1), 3);
    im.computeBoundingSphere(); im.receiveShadow = ctx.q > 0; im.castShadow = false; im.userData.noCast = true; im.userData.moves = true; im.name = name; ctx.root.add(im);
  }
  return last;
}
// Places in the road's own terms. x is given for the unmirrored road, `ds` metres after a mark.
function frame(ctx) {
  const { track } = ctx, mx = track.mirror ? -1 : 1, M = track.marks, o = {};
  const at = (mark, ds = 0, x = 0, lane = 0) => { const s = (M[mark] ?? 0) + ds; track.at(s, lane * LANE + x * mx, 0, o); return { x: o.x, y: o.y, z: o.z, s, ry: Math.atan2(-o.tx, -o.tz), tx: o.tx, tz: o.tz }; };
  const b = (id) => track.branches.find((q) => q.id === id);
  return { mx, M, at, b };
}
// Spots beside the main road, one every `gap` metres with random side and distance, where nothing is in the way.
function beside(ctx, R, gap, near, far, room, fn) {
  const { track, clear, taken, N } = ctx, o = {};
  for (let s = 40; s < N - 30; s += gap * R.range(0.7, 1.3)) for (let k = 0; k < 4; k++) {
    const sd = R() < 0.5 ? -1 : 1; track.at(s, sd * (track.edge(s, sd) + R.range(near, far)), 0, o);
    if (!clear(o.x, o.y, o.z, room, 14, 2) || taken.some((t) => Math.hypot(t[0] - o.x, t[1] - o.z) < t[2] + room)) continue;
    fn(o, sd, s); taken.push([o.x, o.z, room]); break;
  }
}
const q0 = (n, ctx) => Math.round(n * [0.45, 0.75, 1][ctx.q]);

/* ====================================================================== Glass Lake */
// Big carp swimming under the road ice. Each one is a flat shape in road coordinates (v along, u across),
// laid again on the deck every frame, so it bends with the road. One mesh for each stretch of ice.
function roadCarp(ctx) {
  const { track } = ctx, o = {}, sat = (v) => Math.max(0, Math.min(1, v));
  const col = (h) => new THREE.Color(h).lerp(new THREE.Color(0x4f9fd0), 0.2), pale = new THREE.Color(0xd8f2ff);
  const kinds = [[0xf2500a, 0xfff6ea], [0x14141c, 0xe0261a], [0xfff6ea, 0xf2500a], [0xd8201a, 0x14141c]];
  // the shape of one carp, length 1
  const shape = (base, patch, seed) => {
    const R = rng(seed), V0 = [], I = [], blobs = Array.from({ length: 5 }, (_, i) => [R.range(-0.09, 0.09), 0.36 - i * 0.17 + R.range(-0.04, 0.04), R.range(0.07, 0.12)]);
    const vert = (u, v, c, al) => V0.push([u, v, c, al]) - 1;
    const strip = (rows, fn) => { let prev; for (let r = 0; r <= rows; r++) { const row = fn(r / rows); if (prev) for (let j = 0; j + 1 < row.length; j++) I.push(prev[j], prev[j + 1], row[j], row[j], prev[j + 1], row[j + 1]); prev = row; } };
    const half = (t) => 0.18 * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.04 + t * 0.945)), 0.75) * (0.42 + 0.58 * sat(t * 1.6));
    strip(22, (t) => { const v = t - 0.5, w = half(t); return [-1.3, -1, -0.66, -0.33, 0, 0.33, 0.66, 1, 1.3].map((e) => { const u = e * w, rim = Math.abs(e) > 1.1, on = blobs.some(([bu, bv, br]) => Math.hypot(u - bu, (v - bv) * 0.8) < br); return vert(u, v, rim ? pale : col(on ? patch : base), rim ? 0 : Math.abs(e) > 0.9 ? 0.55 : 0.86); }); });
    strip(5, (t) => { const v = -0.46 - t * 0.24, w = 0.03 + t * 0.17; return [-1, -0.5, 0, 0.5, 1].map((e) => vert(e * w, v + (e ? 0 : t * 0.09), col(t > 0.55 ? patch : base), 0.8 - t * 0.45)); });
    for (const sd of [-1, 1]) for (const [v, len] of [[0.2, 0.17], [-0.15, 0.1]]) strip(3, (t) => [vert(sd * (0.12 + t * len), v + 0.03 - t * len * 0.7, col(base), 0.75 - t * 0.5), vert(sd * (0.12 + t * len * 0.55), v - 0.07 - t * len * 0.8, pale, 0.55 - t * 0.45)]);
    for (const sd of [-1, 1]) { const u = sd * 0.075, v = 0.37, c = vert(u, v, col(0x05060c), 0.95), ring6 = Array.from({ length: 6 }, (_, i) => vert(u + Math.cos(i) * 0.022, v + Math.sin(i * 1.047) * 0.022, col(0x05060c), 0.9)); ring6.forEach((q, i) => I.push(c, q, ring6[(i + 1) % 6])); }
    return { V0, I };
  };
  let n = 0;
  return track.zone('ice').map((z, zi) => {
    const len = z.s1 - z.s0, count = Math.max(2, Math.round(len / 48)), fish = [];
    for (let i = 0; i < count; i++, n++) {
      const L = 11 + (n * 7) % 6, [b, p] = kinds[n % 4];
      // the first two wait just past the first ice; the rest are spread along their stretch
      const at = zi === 0 && i < 2 ? 8 + i * 30 : zi === 0 ? 72 + (i - 2) * (len - 72) / (count - 2) : (i + 0.5) * len / count;
      fish.push({ L, at, x: [-0.45, 0.4, 0.05, -0.2, 0.5][n % 5], v: 14 + (n % 3) * 2, ph: n * 1.9, ...shape(b, p, 200 + n) });
    }
    const total = fish.reduce((a, f) => a + f.V0.length, 0), P = new Float32Array(total * 3), Cl = new Float32Array(total * 4), I = [];
    let base = 0; for (const f of fish) { for (const i of f.I) I.push(base + i); f.V0.forEach(([, , c], i) => Cl.set([c.r, c.g, c.b], (base + i) * 4)); base += f.V0.length; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(Cl, 4)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    m.renderOrder = 0.1; m.userData.noCast = true; m.userData.moves = true; m.name = 'roadkoi'; ctx.root.add(m);
    // the road is asked for a few places along each fish only, and only near the camera; its points follow those
    const RIBS = 14, V1 = -0.72, STEP = 1.24 / (RIBS - 1), B = new Float32Array(RIBS * 7), MIN = new THREE.Vector3(), FAR = 230 * 230;
    g.boundingSphere = new THREE.Sphere(); const box = new THREE.Box3();
    const update = (t, eye) => {
      let k = 0, near = false; box.makeEmpty();
      for (const f of fish) {
        const s = z.s0 + (f.at + f.v * t) % len, w = track.val('w', s), x = f.x * Math.max(0, w - 1.5) + Math.sin(t * 0.4 + f.ph) * 1.2;
        track.at(s, x, 0.085, o); MIN.set(o.x, o.y, o.z);
        const show = !eye || MIN.distanceToSquared(eye) < FAR; if (!show) { if (!f.gone) { f.gone = true; for (let i = 0; i < f.V0.length; i++) Cl[(k + i) * 4 + 3] = 0; g.attributes.color.needsUpdate = true; } k += f.V0.length; continue; }
        f.gone = false; near = true; box.expandByPoint(MIN);
        for (let r = 0; r < RIBS; r++) {
          const v = V1 + r * STEP, sv = s + v * f.L, tail = sat(0.35 - v); track.at(sv, x, 0.085, o);
          const b = r * 7, sway = Math.sin(v * 5.5 + t * 4 + f.ph) * f.L * 0.075 * tail * tail;
          B[b] = o.x + o.rx * sway; B[b + 1] = o.y + o.ry * sway; B[b + 2] = o.z + o.rz * sway; B[b + 3] = o.rx * f.L; B[b + 4] = o.ry * f.L; B[b + 5] = o.rz * f.L; B[b + 6] = sat(Math.min(sv - z.s0, z.s1 - sv) / 7);
        }
        for (const [u, v, , al] of f.V0) {
          const q = Math.min(RIBS - 1.001, Math.max(0, (v - V1) / STEP)), a = (q | 0) * 7, c = q - (q | 0), d = 1 - c;
          for (let e = 0; e < 3; e++) P[k * 3 + e] = B[a + e] * d + B[a + 7 + e] * c + (B[a + 3 + e] * d + B[a + 10 + e] * c) * u;
          Cl[k * 4 + 3] = al * (B[a + 6] * d + B[a + 13] * c); k++;
        }
      }
      m.visible = near; if (!near) return;
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; box.getBoundingSphere(g.boundingSphere); g.boundingSphere.radius += 14;
    };
    update(0); return update;
  });
}
// The giant: a whole koi that jumps across the road, nose along +Z.
function koiLeaper(k) {
  k.lathe('lacquer', [[0.01, -11], [1.3, -8], [3, -3], [3.8, 2], [3.4, 6.5], [2.2, 9.5], [0.01, 11]], 16, { c: 0xfff4e6, r: [Math.PI / 2, 0, 0], noAo: true, crease: 1.6 });
  for (const [z, a, r, c] of [[6, 0.1, 2.6, 0xf0521e], [2, 2, 2.3, 0xf0521e], [-1, -1.5, 2.5, 0xf0521e], [-4.5, 0.7, 1.8, 0x1c1a22], [3, -2.9, 2.6, 0xf0521e], [8, 3, 1.3, 0x1c1a22]]) { const d = 3.5 - Math.abs(z - 1) * 0.22; k.ball('lacquer', r, { c, p: [Math.sin(a) * d, Math.cos(a) * d, z], r: [0, 0, -a], s: [1, 0.35, 1.25], noAo: true }, 10, 8); }
  const flat = (pts, p, c = 0xf0642a) => plate(k, 'lacquer', pts, 0.3, { c, p, r: [-Math.PI / 2, 0, 0], noAo: true });
  flat([[0, 0], [5.5, -7], [0, -4.5], [-5.5, -7]], [0, 0, -10]);
  plate(k, 'lacquer', [[0, 0], [-2, 4], [-7, 5], [-8, 0]], 0.3, { c: 0xf0642a, p: [0, 2.8, 2], r: [0, -Math.PI / 2, 0], noAo: true });
  for (const s of [-1, 1]) {
    flat([[0, 0], [s * 7, -4], [s * 5, -6], [0, -3]], [s * 3, -0.8, 4]);
    k.ball('lacquer', 0.9, { c: C.white, p: [s * 2.3, 1.2, 8], noAo: true }, 10, 8); k.ball('lacquer', 0.5, { c: C.black, p: [s * 3, 1.4, 8.3], noAo: true }, 8, 6);
    k.tube('lacquer', [[s * 1, -0.2, 10.5], [s * 3, -0.8, 11.5], [s * 4, -2.4, 10]], 0.22, 5, 10, { c: 0xf0a03a, noAo: true });
  }
}
// The one that came up for air.
function koiHead(k) {
  k.lathe('lacquer', [[11.5, -6], [12, 0], [11.2, 7], [9.4, 14], [7.4, 19], [6, 22]], 22, { c: 0xfff0e0, g: 0xf0642a, noAo: true, crease: 1.6 });
  k.torus('lacquer', 6, 1.6, 8, 24, { c: 0xff8a80, p: [0, 22.2, 0], r: [Math.PI / 2, 0, 0], noAo: true });
  k.disc('matte', 5.6, 20, { c: 0x4a1220, p: [0, 21.6, 0], r: [-Math.PI / 2, 0, 0], noAo: true });
  for (const s of [-1, 1]) {
    k.ball('lacquer', 3.1, { c: C.white, p: [s * 8.4, 14, 3], noAo: true }, 16, 12);
    k.ball('lacquer', 1.7, { c: C.black, p: [s * 10.4, 14.6, 4.4], noAo: true }, 12, 9);
    k.ball('glow', 0.45, { c: C.white, p: [s * 11.6, 15.4, 5], noAo: true }, 6, 5);
    k.tube('lacquer', [[s * 3.5, 21.4, 4.6], [s * 8, 24, 8], [s * 12, 18, 10], [s * 13, 11, 9]], 0.65, 7, 18, { c: 0xf0a03a, noAo: true });
    plate(k, 'lacquer', [[0, 0], [s * 10, 6], [s * 13, -1], [s * 11, -5], [s * 4, -4]], 0.6, { c: 0xf0642a, p: [s * 10.4, 3, -1], noAo: true });
  }
  for (const [y, a, rr, c] of [[5, 0.5, 4.2, 0xf0642a], [11, -1.1, 3.6, C.black], [16, 2.6, 3.2, 0xf0642a], [3, 3.4, 3.8, C.black], [17, -2.4, 2.4, 0xf0642a]]) k.ball('lacquer', rr, { c, p: [Math.sin(a) * (11.6 - y * 0.24), y, Math.cos(a) * (11.6 - y * 0.24)], r: [0, a, 0], s: [1, 1.15, 0.25], noAo: true }, 12, 9);
  plate(k, 'lacquer', [[0, 0], [4, 8], [9, 11], [10, 5], [7, -2]], 0.6, { c: 0xf0642a, p: [0, 6, -10.5], r: [0, Math.PI / 2, 0], noAo: true });
}
function iceSheet(ctx, y) {
  const P = [], N = [], Col = [], I = [], radii = [0, 16, 34, 56, 82, 112, 146, 184, 228, 280, 340, 420, 520, 660, 900, 1300, 2200, 4600], A = 72, c = new THREE.Color(), R = rng(17);
  const noise = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.031 + Math.sin(z * 0.023) * 2) * Math.cos(z * 0.027 + Math.sin(x * 0.019) * 1.7);
  const [cx, cz] = ctx.centre;
  for (let j = 0; j < radii.length; j++) for (let i = 0; i <= A; i++) {
    const a = (i % A) / A * TAU, x = cx + Math.cos(a) * radii[j], z = cz + Math.sin(a) * radii[j]; P.push(x, y, z); N.push(0, 1, 0);
    c.set(0x3f86ac).lerp(new THREE.Color(0xe4f2fa), Math.pow(noise(x, z), 4) * (j < 14 ? 1 : 0.3)); Col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j + 1 < radii.length; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0, envMapIntensity: 0.35, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  m.receiveShadow = ctx.q > 0; m.userData.noCast = true; m.name = 'ice'; m.renderOrder = -2; ctx.root.add(m);
  // long white cracks
  const Q = [], J = [], n = q0(120, ctx);
  for (let k = 0; k < n; k++) {
    let x = cx + R.range(-430, 430), z = cz + R.range(-430, 430), a = R() * TAU, w = R.range(0.12, 0.3);
    for (let i = 0; i < 7; i++) { const L = R.range(6, 16), nx = x + Math.cos(a) * L, nz = z + Math.sin(a) * L, px = -Math.sin(a) * w, pz = Math.cos(a) * w, v = Q.length / 3; Q.push(x + px, y + 0.03, z + pz, x - px, y + 0.03, z - pz, nx + px * 0.6, y + 0.03, nz + pz * 0.6, nx - px * 0.6, y + 0.03, nz - pz * 0.6); J.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); x = nx; z = nz; a += R.range(-0.7, 0.7); w *= 0.82; }
  }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); cg.setIndex(J); cg.computeVertexNormals();
  const cm = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.6, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide })); cm.userData.noCast = true; cm.name = 'cracks'; ctx.root.add(cm);
}
// What says "ice" from the driving seat: snow ploughed into banks along both edges and white scratches on the deck.
function iceTrim(ctx) {
  const { track } = ctx, R = rng(29), o = {}, P = (s, x, h) => { track.at(s, x, h, o); return [o.x, o.y, o.z]; };
  for (const z of track.zone('ice')) mesh(ctx, (k) => {
    for (let s = z.s0; s < z.s1 - 4; s += 9) for (const sd of [-1, 1]) {
      const p = P(s + R.range(0, 4), sd * (track.val('w', s) + 2.2), 0.7), r = R.range(1.3, 2);
      k.blob('matte', r, R.int(99), 0, { c: C.snow, p, s: [1.2, 0.6, 1.2], noAo: true });
    }
    for (let s = z.s0; s < z.s1 - 8; s += 5) {
      const w = track.val('w', s) - 1, x = R.range(-w, w), len = R.range(3, 8), dx = R.range(-1.6, 1.6), t = R.range(0.07, 0.16);
      k.beam('glow', P(s, x, 0.12), P(s + len, Math.max(-w, Math.min(w, x + dx)), 0.12), t, { c: 0xcfeaf8, t2: 0.02, noAo: true });
    }
  }, { name: 'icetrim', d: 1 });
}
// The red bridge: rails and piers that follow the deck, and two bows that the road runs through.
function redBridge(ctx, F, ice) {
  const { track } = ctx, M = F.M, s0 = M.bridgeA - 24, s1 = M.bridgeB + 24, o = {}, P = (s, x, h) => { track.at(s, x, h, o); return [o.x, o.y, o.z]; };
  mesh(ctx, (k) => {
    for (let s = s0; s < s1; s += 6) for (const sd of [-1, 1]) {
      const w = track.val('w', s) + 1.1, a = P(s, sd * w, 0), b = P(s + 6, sd * w, 0);
      k.cyl('lacquer', 0.34, 0.3, 2.6, 7, { c: C.verm, p: [a[0], a[1] + 1.2, a[2]], smooth: true }); k.ball('gold', 0.46, { c: C.gold, p: [a[0], a[1] + 2.8, a[2]] }, 8, 6);
      for (const h of [1.0, 2.1]) k.beam('lacquer', [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.26, { c: C.verm });
      k.beam('lacquer', [a[0], a[1] - 0.9, a[2]], [b[0], b[1] - 0.9, b[2]], 1.5, { c: C.vermD, t2: 0.8 });
    }
    for (let s = s0 + 8; s < s1 - 14; s += 20) {
      for (const sd of [-1, 1]) {
        const w = track.val('w', s) * 0.8, a = P(s, sd * w, -1.6), b = P(s + 20, sd * w, -1.6), m = P(s + 10, sd * w, -2.4);
        if (a[1] - ice > 1) k.beam('lacquer', [a[0], ice - 2, a[2]], a, 1.2, { c: C.verm });
        if (m[1] - ice > 3) k.tube('lacquer', [[a[0], ice - 0.5, a[2]], [lerp(a[0], m[0], 0.55), lerp(ice, m[1], 0.75), lerp(a[2], m[2], 0.55)], m, [lerp(b[0], m[0], 0.55), lerp(ice, m[1], 0.75), lerp(b[2], m[2], 0.55)], [b[0], ice - 0.5, b[2]]], 0.55, 6, 14, { c: C.verm, noAo: true });
      }
    }
    // the two great bows
    const len = s1 - s0, bow = (sd, t) => { const s = s0 + t * len, w = track.val('w', s) + 4.5; const p = P(s, sd * w, 0); return [p[0], lerp(ice - 2, p[1], Math.sin(t * Math.PI) ** 0.35) + 30 * Math.sin(t * Math.PI), p[2]]; };
    for (const sd of [-1, 1]) {
      const pts = Array.from({ length: 17 }, (_, i) => bow(sd, i / 16));
      k.tube('lacquer', pts, 1.5, 9, 72, { c: C.verm, noAo: true }); k.tube('lacquer', pts.map((p) => [p[0], p[1] + 2.4, p[2]]), 0.55, 6, 72, { c: C.black, noAo: true });
      for (let i = 2; i <= 14; i++) { const p = pts[i], s = s0 + (i / 16) * len, q = P(s, sd * (track.val('w', s) + 1.1), 2); k.beam('lacquer', q, p, 0.4, { c: C.vermD }); k.ball('gold', 1.5, { c: C.gold, p: [p[0], p[1], p[2]] }, 8, 6); }
      for (const t of [0, 1]) { const p = bow(sd, t); k.cyl('matte', 3.4, 2.8, 5, 8, { c: C.stone, p: [p[0], ice + 0.6, p[2]] }); }
    }
    for (const t of [0.3, 0.5, 0.7]) { const a = bow(-1, t), b = bow(1, t); k.beam('lacquer', a, b, 1.1, { c: C.verm }); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 2.6, (a[2] + b[2]) / 2]; paperLamp(k, m[0], m[1], m[2], 1.8, C.verm); }
  }, { cast: true, name: 'bridge' });
}
const glassHut = (k) => { // a snow house with someone's light inside
  const pts = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push([Math.cos(a) * 3.6 + 0.001, Math.sin(a) * 3.8]); }
  k.lathe('matte', pts, 14, { c: 0xdfeaf6, g: 0xffffff, noAo: true, crease: 1.6 });
  k.box('glow', 1.9, 2.1, 0.5, { c: 0xffb45a, p: [0, 1.05, 3.35] }); k.torus('matte', 1.15, 0.42, 6, 12, { c: 0xf4f8ff, p: [0, 1.6, 3.6], arc: Math.PI });
};
const fisher = (k) => { // one patient angler on a box, the hole, the rod
  k.disc('matte', 1.1, 12, { c: 0x1d4560, p: [0, 0.06, 2.3], r: [-Math.PI / 2, 0, 0] }); k.torus('matte', 1.15, 0.22, 5, 14, { c: C.snow, p: [0, 0.1, 2.3], r: [Math.PI / 2, 0, 0] });
  k.box('matte', 1.2, 0.8, 1.1, { c: C.wood, p: [0, 0.4, 0] }); k.ball('matte', 0.85, { c: C.indigo, p: [0, 1.55, 0], s: [1, 1.15, 0.9] }, 8, 6); k.ball('matte', 0.55, { c: C.skin, p: [0, 2.75, 0.1] }, 8, 6);
  k.lathe('matte', [[1.05, 0], [0.5, 0.4], [0.01, 0.62]], 10, { c: C.straw, p: [0, 3.05, 0.1] }); k.beam('matte', [0.4, 1.6, 0.5], [0.2, 2.6, 2.3], 0.1, { c: C.woodD }); k.beam('cloth', [0.2, 2.6, 2.3], [0.2, 0.1, 2.3], 0.03, { c: C.black });
  k.cyl('matte', 0.4, 0.5, 0.8, 8, { c: C.woodL, p: [1.4, 0.4, 0.5] });
};
const snowLantern = (k) => {
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; k.beam('matte', [Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5], [Math.cos(a) * 0.6, 1.8, Math.sin(a) * 0.6], 0.42, { c: C.stone }); }
  k.cyl('matte', 1.0, 1.0, 0.3, 8, { c: C.stoneD, p: [0, 1.9, 0] }); k.cyl('glow', 0.7, 0.7, 1.0, 6, { c: 0xffc468, p: [0, 2.55, 0] }); k.cyl('matte', 2.2, 0.3, 0.9, 8, { c: C.stone, p: [0, 3.5, 0] }); k.cyl('matte', 1.7, 0.2, 0.6, 8, { c: C.snow, p: [0, 4.05, 0] }); k.ball('matte', 0.35, { c: C.stoneL, p: [0, 4.5, 0] }, 6, 5);
};
const tent = (c) => (k) => { k.cyl('cloth', 2.6, 0.15, 3.6, 6, { c, p: [0, 1.8, 0] }); k.cyl('matte', 0.08, 0.08, 1.4, 5, { c: C.black, p: [0, 4.1, 0] }); plate(k, 'cloth', [[0, 0], [1.5, -0.4], [0, -0.8]], 0, { c: C.white, p: [0, 4.8, 0], sway: (x) => x * 0.3 }); k.box('matte', 1.3, 1.7, 0.2, { c: C.black, p: [0, 0.85, 2.1], r: [-0.5, 0, 0] }); };
const stuckBoat = (k) => { // frozen in since autumn
  k.lathe('matte', [[0.01, -5], [1.4, -3.6], [2.1, 0], [1.6, 3.4], [0.01, 5]], 8, { c: C.woodD, g: C.wood, p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0.12], s: [1, 1, 0.55] });
  k.cyl('matte', 0.2, 0.14, 8, 6, { c: C.woodD, p: [0.3, 4.5, 0], r: [0, 0, -0.14] }); plate(k, 'cloth', [[0, 0], [3.2, -0.4], [2.6, -3.4], [0, -3.8]], 0, { c: C.cream, p: [0.8, 8, 0], sway: (x) => x * 0.15 });
  for (const [x, z] of [[2.6, 1], [-2.4, -2], [1.8, -3.6], [-2, 3]]) k.blob('matte', 0.9, Math.round(x * 9 + z), 0, { c: C.snow, p: [x, 0.2, z], s: [1.3, 0.6, 1] });
};

function* glassBuild(ctx) {
  const { q, R, hook, clear, taken } = ctx, F = frame(ctx), ice = 7.45;
  iceSheet(ctx, ice); iceTrim(ctx); yield;
  redBridge(ctx, F, ice); yield;
  const carps = roadCarp(ctx); yield;
  // the giant: over the road near 490 m every 9 s, in the air from 5.2 s, so the first lap sees it
  const leaper = mesh(ctx, koiLeaper, { name: 'leaper' }), ends = [-34, 34].map((x) => { const o = {}; ctx.track.at(490, x * F.mx, 0, o); return new V(o.x, ice, o.z); });
  const eye = new V(), turn = new THREE.Matrix4(), up = new V(0, 1, 0), arc = (u, out) => { out.lerpVectors(ends[0], ends[1], u); out.y = ice - 4 + 18 * Math.sin(u * Math.PI); return out; };
  const leap = (t) => { const u = ((t + 3.8) % 9) / 3; leaper.visible = u < 1; if (u >= 1) return; arc(u, leaper.position); arc(u + 0.02, eye); leaper.quaternion.setFromRotationMatrix(turn.lookAt(eye, leaper.position, up)); leaper.updateMatrix(); leaper.matrixWorld.copy(leaper.matrix); };
  mesh(ctx, (k) => { for (const p of ends) { k.disc('lacquer', 7, 20, { c: 0x14405c, p: [p.x, ice + 0.06, p.z], r: [-Math.PI / 2, 0, 0] }); k.torus('matte', 7.3, 0.7, 5, 20, { c: C.snow, p: [p.x, ice + 0.2, p.z], r: [Math.PI / 2, 0, 0] }); } }, { name: 'leapholes' });
  for (const p of ends) taken.push([p.x, p.z, 9]);
  const swimTo = (t, eye) => { for (const c of carps) c(t, eye); leap(t); };
  swimTo(0); yield;
  // the big one, up through a hole, to the left of the start
  let spot = null; for (const [ds, x] of [[300, 44], [330, 52], [270, 52], [300, -46], [260, -62], [200, -80]]) { const p = F.at('start', ds, x); if (clear(p.x, ice, p.z, 20, 60)) { spot = p; break; } }
  if (spot) {
    const face = F.at('start', 30, 0), ry = Math.atan2(face.x - spot.x, face.z - spot.z);
    const head = mesh(ctx, koiHead, { cast: true, name: 'bigkoi' }); head.rotation.order = 'YXZ'; head.rotation.y = ry;
    mesh(ctx, (k) => {
      k.disc('lacquer', 16, 30, { c: 0x14405c, p: [spot.x, ice + 0.06, spot.z], r: [-Math.PI / 2, 0, 0] });
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + R() * 0.2, d = 16.5 + R() * 3; k.box('matte', R.range(4, 7), 0.8, R.range(3, 6), { c: 0xcfe6f4, p: [spot.x + Math.cos(a) * d, ice + 0.6, spot.z + Math.sin(a) * d], r: [R.range(-0.45, 0.45), -a, R.range(-0.45, 0.45)] }); }
    }, { name: 'hole' });
    const bob = (t) => { head.position.set(spot.x, ice - 2.5 + Math.sin(t * 0.9) * 1.6, spot.z); head.rotation.x = -0.12 + Math.sin(t * 0.55) * 0.1; head.rotation.z = Math.sin(t * 0.37) * 0.07; head.updateMatrix(); head.matrixWorld.copy(head.matrix); };
    bob(0); hook({ update(t, dt, lap, eye) { swimTo(t, eye); bob(t); } }); taken.push([spot.x, spot.z, 26]);
  } else hook({ update: (t, dt, lap, eye) => swimTo(t, eye) });
  yield;
  // roadside: snow houses, anglers, lanterns, tents, boats that waited too long
  const lists = [[], [], [], [], [], []], on = (o) => Math.abs(o.y - 8) < 1.5;
  beside(ctx, R, 20 / [0.45, 0.75, 1][q], 5, 26, 4.5, (o, sd) => { if (!on(o)) return; const k = R.int(6), road = Math.atan2(o.rx * -sd, o.rz * -sd); lists[k].push([o.x, ice, o.z, k === 4 ? R() * 6 : road + R.range(-0.3, 0.3), R.range(0.9, 1.25)]); });
  [glassHut, fisher, snowLantern, tent(C.verm), stuckBoat, tent(0x3a62b4)].forEach((fn, i) => many(ctx, 'glass' + i, fn, lists[i]));
}

/* ====================================================================== Snow Monkey Pass */
const FUR = 0x9d8468, FURL = 0xd9c7a6, FACE = 0xe4665a;
// A snow monkey sitting, 10 high, looking to +z. o: towel, arms ('soak' on a rim, 'lap'), legs
function monkey(k, o = {}) {
  const n = (a) => (o.low ? Math.max(4, Math.round(a / 2)) : a), fine = o.low ? 1 : 2; // low: the little ones beside the road, a few metres high
  const fur = { c: FUR, g: FURL, noAo: true, soft: true, amp: 0.12, noSnow: true };
  k.blob('matte', 3.1, 3, fine, { ...fur, p: [0, 2.9, -0.2], s: [1.05, 1.1, 0.92] });
  k.ball('matte', 2.2, { c: FURL, p: [0, 2.6, 1.25], s: [0.95, 1.05, 0.7], noAo: true }, n(14), n(10));
  k.blob('matte', 2.45, 9, fine, { ...fur, p: [0, 6.9, 0], s: [1.14, 1, 0.98] });
  k.ball('matte', 1.75, { c: FACE, p: [0, 6.65, 1.35], s: [0.98, 1.02, 0.66], noAo: true }, n(16), n(12));
  for (const s of [-1, 1]) {
    k.ball('matte', 0.66, { c: FACE, p: [s * 0.62, 7.35, 2.05], s: [1, 0.85, 0.6], noAo: true }, n(10), n(8));
    k.torus('matte', 0.4, 0.09, n(5), n(10), { c: C.black, p: [s * 0.68, 7.22, 2.5], arc: Math.PI, noAo: true }); // eyes shut: bliss
    k.ball('matte', 0.85, { c: FUR, p: [s * 2.65, 7.3, -0.1], s: [0.55, 1, 0.8], noAo: true }, n(8), n(6));
    k.ball('matte', 0.5, { c: FACE, p: [s * 2.9, 7.3, 0.15], s: [0.4, 1, 0.8], noAo: true }, n(8), n(6));
    k.ball('matte', 0.13, { c: C.black, p: [s * 0.22, 6.35, 2.62], noAo: true }, n(6), n(5));
    k.ball('matte', 0.5, { c: 0xff8a94, p: [s * 1.2, 6.25, 2.05], s: [1, 0.55, 0.4], noAo: true }, n(8), n(6));
    const arm = o.arms === 'soak' ? [[s * 2.3, 4.6, 0], [s * 4.3, 3.9, 0.4], [s * 5.2, 3.6, 2.6]] : [[s * 2.3, 4.6, 0.1], [s * 3.3, 2.7, 1.7], [s * 1.4, 1.7, 3]];
    k.tube('matte', arm, 0.85, n(8), n(14), { c: FUR, noAo: true }); k.ball('matte', 0.95, { c: FACE, p: arm[2], s: [1, 0.65, 1.15], noAo: true }, n(8), n(6));
    if (o.legs !== false) { k.blob('matte', 1.55, 20 + s, 1, { ...fur, p: [s * 2.3, 1.2, 1.2], s: [1, 0.85, 1.3] }); k.ball('matte', 0.85, { c: FACE, p: [s * 2.5, 0.5, 3.1], s: [1, 0.55, 1.4], noAo: true }, n(8), n(6)); }
  }
  k.torus('matte', 0.62, 0.11, n(5), n(12), { c: 0x6c2a22, p: [0, 5.85, 2.3], r: [0, 0, Math.PI], arc: Math.PI, noAo: true });
  if (o.towel !== false) { k.box('cloth', 2.9, 0.55, 2.3, { c: C.white, p: [0.15, 9.45, 0.1], r: [0, 0.2, 0.07], b: 0.2 }); k.box('cloth', 2.5, 0.45, 2.0, { c: C.white, p: [0.05, 9.95, 0.1], r: [0, 0.25, -0.05], b: 0.18 }); k.box('cloth', 0.45, 0.62, 2.34, { c: o.stripe ?? C.verm, p: [0.75, 9.46, 0.1], r: [0, 0.2, 0.07], b: 0 }); }
}
// A hot pool with a ring of stones; returns its water height.
function pool(ctx, x, y, z, r, seed) {
  const R = rng(seed), g = ctx.land.ground(x, z) ?? y - 12;
  mesh(ctx, (k) => {
    k.cyl('matte', r * 1.04, r * 1.02, Math.max(3, y - g + 6), 22, { c: C.stoneD, g: C.stone, p: [x, y - Math.max(3, y - g + 6) / 2 - 0.4, z], smooth: true });
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + R() * 0.15, s = R.range(0.13, 0.2) * r; k.blob('matte', s, i + seed, 1, { c: 0x7b7470, g: 0xc3bcb0, p: [x + Math.cos(a) * r, y - s * 0.2, z + Math.sin(a) * r], s: [1.2, 0.8, 1], moss: false }); }
  }, { cast: true, name: 'poolrim' });
  const w = new THREE.Mesh(new THREE.CircleGeometry(r * 1.02, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x62c3bd, roughness: 0.08, transparent: true, opacity: 0.82, depthWrite: false }));
  w.position.set(x, y + 0.1, z); w.userData.noCast = true; w.name = 'poolwater'; ctx.root.add(w);
  return y;
}
// Puffs that rise, swell and vanish. spots: [x, y, z, radius]
function steam(ctx, spots, per) {
  const n = spots.length * per, R = rng(5); if (!n) return;
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8890a0, roughness: 1, transparent: true, opacity: 0.2, depthWrite: false }), n);
  const list = []; for (const [x, y, z, r] of spots) for (let i = 0; i < per; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r; list.push([x + Math.cos(a) * d, y, z + Math.sin(a) * d, R()]); }
  const m = new THREE.Matrix4(), set = (t) => { for (let i = 0; i < list.length; i++) { const [x, y, z, ph] = list[i], u = (t * 0.11 + ph) % 1, s = (0.6 + u * 4.5) * Math.min(1, (1 - u) * 3) * Math.min(1, u * 6); m.makeScale(s, s * 0.8, s); m.setPosition(x + u * 6, y + 0.5 + u * 19, z); im.setMatrixAt(i, m); } im.instanceMatrix.needsUpdate = true; };
  set(0); im.frustumCulled = false; im.userData.noCast = true; im.userData.moves = true; im.name = 'steam'; ctx.root.add(im); ctx.hook({ update: set });
}
// The one sitting over the road: the carts go between its feet.
function straddler(k, w) {
  const fur = { c: FUR, g: FURL, noAo: true, soft: true, amp: 0.12, noSnow: true };
  for (const s of [-1, 1]) {
    k.tube('matte', [[s * (w + 5), -14, 0], [s * (w + 6.5), 4, -2], [s * (w + 8), 17, 2], [s * (w * 0.4), 22, 0]], 3.6, 10, 20, { c: FUR, noAo: true });
    k.ball('matte', 4.4, { c: FACE, p: [s * (w + 5), 0.4, 2.5], s: [0.8, 0.55, 1.4], noAo: true }, 12, 9);
  }
  k.with([0, 17, 0], 0, 2.25, () => monkey(k, { legs: false, arms: 'lap' }));
}
const smallMonkey = (towel) => (k) => k.with([0, 0, 0], 0, 0.24, () => monkey(k, { towel, low: true }));
const snowMonkeyRock = (k) => { k.blob('matte', 1.7, 31, 1, { c: 0x716a68, g: 0xb7b0a6, p: [0, 0.4, 0], s: [1.3, 0.7, 1.1] }); k.with([0, 1.2, 0], 0, 0.26, () => monkey(k, { towel: false, low: true })); };
const onsenSign = (k) => { // the old three-threads-of-steam sign
  for (const x of [-1.8, 1.8]) k.cyl('matte', 0.22, 0.2, 5, 6, { c: C.woodD, p: [x, 2.5, 0] });
  k.box('matte', 4.6, 3.6, 0.3, { c: C.cream, p: [0, 5.4, 0], b: 0.1 }); k.torus('lacquer', 1.3, 0.18, 4, 18, { c: C.verm, p: [0, 4.9, 0.22], r: [0, 0, Math.PI], arc: Math.PI, s: [1, 0.7, 1] });
  for (const x of [-0.65, 0, 0.65]) k.tube('lacquer', [[x, 4.7, 0.22], [x + 0.28, 5.3, 0.22], [x - 0.2, 6, 0.22], [x + 0.12, 6.6, 0.22]], 0.13, 4, 12, { c: C.verm });
  roof(k, { w: 2.8, d: 0.9, y: 7.3, h: 1, ridge: 1.6, tile: 0.7, rows: 2 });
};
const bambooFence = (k) => { for (let i = -5; i <= 5; i++) k.cyl('matte', 0.17, 0.15, 2.6 + (i % 2) * 0.35, 6, { c: i % 3 ? 0xb9a660 : 0x97a455, p: [i * 0.5, 1.3, 0] }); for (const y of [0.8, 2]) k.box('matte', 5.6, 0.2, 0.3, { c: C.woodD, p: [0, y, 0.18] }); };
const buckets = (k) => { for (const [x, y, z] of [[-0.8, 0, 0], [0.8, 0, 0.2], [0, 1.1, 0.1]]) { k.cyl('matte', 0.68, 0.78, 1.05, 10, { c: C.woodL, p: [x, y + 0.52, z] }); k.torus('lacquer', 0.75, 0.07, 4, 12, { c: C.bronze, p: [x, y + 0.75, z], r: [Math.PI / 2, 0, 0] }); } };

function* monkeyBuild(ctx) {
  const { q, R, track, clear, taken } = ctx, F = frame(ctx), steams = [];
  // the big bath: inside the far loop, with the side road running past its rim
  const b = F.b('bath'), o = {};
  if (b) {
    const s = (b.s0 + b.s1) / 2;
    let p = null; for (const d of [46, 52, 40, 60]) { track.at(s, b.n * LANE + b.side * (b.w + d), 0, o); if (clear(o.x, o.y, o.z, 30, 60)) { p = { x: o.x, y: o.y, z: o.z, d }; break; } }
    if (p) {
      track.at(s - 40, b.n * LANE, 0, o); const ry = Math.atan2(o.x - p.x, o.z - p.z), y = pool(ctx, p.x, p.y + 1, p.z, 30, 3);
      mesh(ctx, (k) => k.with([p.x, y - 8, p.z], ry, 3.6, () => monkey(k, { arms: 'soak', legs: false })), { cast: true, name: 'bigmonkey' });
      mesh(ctx, (k) => {
        const c = Math.cos(ry), sn = Math.sin(ry), put = (dx, dz, sc, turn, stripe) => k.with([p.x + c * dx + sn * dz, y - 2.4 * sc, p.z - sn * dx + c * dz], ry + turn, sc, () => monkey(k, { arms: 'soak', legs: false, stripe }));
        put(-19, 9, 1.15, 0.7, C.indigo); put(19, 7, 0.9, -0.8, 0x2f8a94);
        k.cyl('matte', 3.2, 3.6, 2.6, 14, { c: C.woodL, p: [p.x + sn * 22 + c * 6, y + 0.8, p.z + c * 22 - sn * 6] }); // a floating tray with tea
        k.ball('lacquer', 1.3, { c: C.indigo, p: [p.x + sn * 22 + c * 6, y + 3, p.z + c * 22 - sn * 6] }, 10, 8);
      }, { cast: true, name: 'bathers' });
      steams.push([p.x, y, p.z, 26]); taken.push([p.x, p.z, 40]);
    }
  }
  yield;
  // one too big to move, sitting over the road
  { const p = F.at('bulge', -20, 0), w = track.val('w', p.s) + 1.5; mesh(ctx, (k) => k.with([p.x, p.y, p.z], p.ry, 1, () => straddler(k, w)), { cast: true, name: 'straddler' }); for (const sd of [-1, 1]) taken.push([p.x + Math.cos(p.ry) * sd * (w + 6), p.z - Math.sin(p.ry) * sd * (w + 6), 9]); }
  yield;
  // two more pools on the way down, each with a bather as big as a house
  for (const [mark, ds, x, sc, seed] of [['start', 150, -42, 1.9, 11], ['topB', 60, 40, 1.7, 13], ['low', 40, -40, 2.2, 17], ['poolB', 70, 38, 1.6, 19]]) {
    let p = null; for (const k of [1, -1]) for (const e of [0, 12, 26]) if (!p) { const t = F.at(mark, ds, (x + Math.sign(x) * e) * k); if (clear(t.x, t.y, t.z, 6 * sc + 2, 30, 2) && !taken.some((u) => Math.hypot(u[0] - t.x, u[1] - t.z) < u[2] + 6 * sc)) p = t; }
    if (!p) continue;
    const near = F.at(mark, ds - 40, 0), y = pool(ctx, p.x, p.y + 0.4, p.z, 5.6 * sc, seed);
    mesh(ctx, (k) => k.with([p.x, y - 2.6 * sc, p.z], Math.atan2(near.x - p.x, near.z - p.z), sc, () => monkey(k, { arms: 'soak', legs: false, stripe: seed % 2 ? C.indigo : C.verm })), { cast: true, name: 'bather' });
    steams.push([p.x + Math.sign(p.x - near.x) * 4 * sc, y, p.z + Math.sign(p.z - near.z) * 4 * sc, 2.5 * sc]); // behind the bather, not over its face
    taken.push([p.x, p.z, 6.6 * sc]);
  }
  yield;
  // down in the ravine under the cannon flight: a string of hot pools with bathers, seen from the air
  const gun = track.zones.find((z) => z.type === 'cannon');
  if (gun) { // all in one mesh and one sheet of water: two draw calls
    const spots = [[0.3, -20, 13], [0.46, 16, 17], [0.64, -10, 15], [0.8, 26, 11]].map(([f, x, r], i) => { const t = track.at(gun.s0 + f * (gun.s1 - gun.s0), x, 0, {}); return { t, r, i, g: ctx.land.ground(t.x, t.z) ?? -30 }; })
      .map((p) => ({ ...p, y: Math.max(p.g, -30) + 2 })).filter((p) => p.y <= p.t.y - 20); // only where the ground is well below the flight
    if (spots.length) {
      mesh(ctx, (k) => { for (const { t, r, i, g, y } of spots) {
        const R = rng(41 + i), h = Math.max(3, y - g + 6);
        k.cyl('matte', r * 1.04, r * 1.02, h, 14, { c: C.stoneD, g: C.stone, p: [t.x, y - h / 2 - 0.4, t.z], smooth: true });
        for (let j = 0; j < 14; j++) { const a = j / 14 * TAU, q = R.range(0.18, 0.27) * r; k.blob('matte', q, j + i, 1, { c: 0x7b7470, g: 0xc3bcb0, p: [t.x + Math.cos(a) * r, y - q * 0.2, t.z + Math.sin(a) * r], s: [1.2, 0.8, 1], moss: false }); }
        k.with([t.x, y - r * 0.3, t.z], Math.atan2(-t.tx, -t.tz), r * 0.18, () => monkey(k, { arms: 'soak', legs: false, low: true, stripe: i % 2 ? C.indigo : C.verm }));
        steams.push([t.x + t.tx * r * 0.8, y, t.z + t.tz * r * 0.8, r * 0.3]);
      } }, { name: 'ravinebaths' });
      const w = new THREE.InstancedMesh(new THREE.CircleGeometry(1.02, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x62c3bd, roughness: 0.08, transparent: true, opacity: 0.82, depthWrite: false }), spots.length), m = new THREE.Matrix4();
      spots.forEach(({ t, r, y }, i) => w.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(t.x, y + 0.1, t.z)));
      w.computeBoundingSphere(); w.userData.noCast = true; w.name = 'poolwater'; ctx.root.add(w);
    }
  }
  yield;
  steam(ctx, steams, q0(12, ctx));
  // small monkeys that watch the race, signs, fences, buckets
  const lists = [[], [], [], [], [], []];
  beside(ctx, R, 15 / [0.45, 0.75, 1][q], 2.6, 9, 2.6, (o2, sd) => { const k = [0, 1, 2, 2, 3, 4, 4, 5][R.int(8)], road = Math.atan2(o2.rx * -sd, o2.rz * -sd); lists[k].push([o2.x, o2.y - 0.5, o2.z, road + R.range(-0.4, 0.4), k < 3 ? R.range(0.9, 1.35) : 1]); });
  [smallMonkey(true), smallMonkey(false), snowMonkeyRock, onsenSign, bambooFence, buckets].forEach((fn, i) => many(ctx, 'monkey' + i, fn, lists[i], true));
}

/* ====================================================================== Maple Switchbacks */
// A mountain from a side profile, lumpy, red with leaves.
function crag(k, prof, amp, seg, p, seed, c, g) {
  const pts = []; for (let i = 0; i + 1 < prof.length; i++) for (let j = 0; j < 3; j++) pts.push([lerp(prof[i][0], prof[i + 1][0], j / 3) * (j === 1 ? 1.08 : j === 2 ? 0.94 : 1), lerp(prof[i][1], prof[i + 1][1], j / 3)]); pts.push(prof[prof.length - 1]);
  const geo = new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), seg), Q = geo.attributes.position;
  for (let i = 0; i < Q.count; i++) { const y = Q.getY(i), x = Q.getX(i), z = Q.getZ(i); if (Math.hypot(x, z) < 0.1) continue; const a = Math.atan2(z, x), m = 1 + amp * (Math.sin(a * 3 + y * 0.05 + seed) + 0.6 * Math.sin(a * 7 + y * 0.13) + 0.45 * Math.sin(a * 13 - y * 0.21 + seed * 2)); Q.setX(i, x * m); Q.setZ(i, z * m); }
  k.add('matte', creased(geo, 0.65), { c, g, p, noAo: true, wear: 0.05 });
}
const leafClump = (k, x, y, z, r, seed, c, g) => k.blob('matte', r, seed, 1, { c, g, p: [x, y, z], s: [1.15, 0.75, 1.1], soft: true, amp: 0.55, noAo: true });
const REDS = [[0xb0261c, 0xe8502a], [0xd8481e, 0xf4922e], [0x8c1c24, 0xc8382c], [0xe07a1c, 0xf8c23c]];
function teaHouse(k, mx, reach, ground) {
  // local frame of the road: x to the right, the road under the middle; the mountain is at -mx
  const X = (x) => x * mx, H = 15, a = -reach, b = 17, mid = (a + b) / 2, len = b - a;
  k.box('matte', len, 1.4, 30, { c: C.wood, p: [X(mid), H, 0], b: 0.3 });
  for (const z of [-13.5, -4.5, 4.5, 13.5]) k.box('lacquer', len + 2, 1.1, 1.2, { c: C.vermD, p: [X(mid), H - 1.2, z] });
  for (const z of [-13.5, 13.5]) {
    k.beam('lacquer', [X(b - 1), ground, z], [X(b - 2), H - 1, z], 1.4, { c: C.verm }); // stilts beyond the road, down the slope
    k.beam('lacquer', [X(a + 4), H - 26, z], [X(-19), H - 1.4, z], 1.2, { c: C.vermD }); // braces out of the rock
    for (let y = ground + 12; y < H - 8; y += 14) k.box('lacquer', 1.1, 0.7, 27, { c: C.verm, p: [X(b - 1.2), y, 0] });
  }
  for (let x = a + 2; x <= b; x += 4.2) for (const z of [-14.6, 14.6]) { k.box('lacquer', 0.35, 2.4, 0.35, { c: C.verm, p: [X(x), H + 1.8, z], b: 0 }); }
  for (const z of [-14.6, 14.6]) k.box('lacquer', len, 0.4, 0.5, { c: C.verm, p: [X(mid), H + 3, z] });
  k.box('lacquer', 0.5, 0.4, 29.6, { c: C.verm, p: [X(b - 0.4), H + 3, 0] });
  // the house itself, right over the road
  const hx = -5;
  k.box('matte', 24, 9, 17, { c: C.plaster, p: [X(hx), H + 5.2, 0] });
  for (const x of [-12, -4, 4, 12]) for (const z of [-8.7, 8.7]) k.box('matte', 0.9, 9.4, 0.9, { c: C.woodD, p: [X(hx + x), H + 5.3, z] });
  for (const s of [-1, 1]) for (const x of [-8, 0, 8]) shoji(k, 6.6, 6.6, [X(hx + x), H + 4.6, s * 8.7], { cols: 3, rows: 3, ry: s > 0 ? 0 : Math.PI });
  roof(k, { w: 17, d: 12.5, y: H + 10.2, h: 6.5, ridge: 8, c: C.tileBrown, tile: 1.7, rows: 4 });
  k.box('matte', 13, 5.5, 9, { c: C.plaster, p: [X(hx), H + 16.5, 0] });
  for (const s of [-1, 1]) shoji(k, 8, 3.6, [X(hx), H + 17, s * 4.7], { cols: 3, rows: 2, ry: s > 0 ? 0 : Math.PI });
  roof(k, { w: 11, d: 7.5, y: H + 19.4, h: 5.5, ridge: 4, c: C.tileBrown, tile: 1.5, rows: 3 });
  for (let x = -12; x <= 14; x += 6.5) for (const z of [-14.8, 14.8]) paperLamp(k, X(x), H - 2.8, z, 1.25, x % 13 ? C.verm : C.gold);
  for (let i = -3; i <= 3; i++) plate(k, 'cloth', [[-1.6, 0], [1.6, 0], [1.6, -3], [-1.6, -3]], 0, { c: i % 2 ? C.indigo : C.verm, p: [X(hx + i * 3.4), H + 9.4, 9.6], sway: (x, y) => -y * 0.08 });
  // the kettle that has been on since spring
  k.lathe('lacquer', [[0.01, 0], [3.4, 0.4], [4.4, 2.6], [3.8, 5], [1.6, 6], [0.01, 6.2]], 16, { c: 0x34303c, p: [X(11), H + 0.7, 9], noAo: true });
  k.tube('lacquer', [[X(14.6), H + 3.4, 9], [X(17.5), H + 5, 9], [X(18.6), H + 7.4, 9]], 0.7, 7, 10, { c: 0x34303c });
  k.torus('lacquer', 2.6, 0.32, 5, 16, { c: C.gold, p: [X(11), H + 6.8, 9], arc: Math.PI });
  // a red parasol and a bench for brave guests
  for (const z of [-9, 3]) { k.cyl('matte', 0.18, 0.18, 6, 6, { c: C.woodD, p: [X(12), H + 3.6, z - 3] }); k.lathe('cloth', [[4, 0], [2.2, 1], [0.01, 1.6]], 14, { c: C.verm, p: [X(12), H + 6.2, z - 3] }); k.box('cloth', 3, 0.8, 5, { c: C.verm, p: [X(9.5), H + 1.2, z - 3] }); }
}
const parasol = (k) => { k.cyl('matte', 0.14, 0.14, 5, 6, { c: C.woodD, p: [0, 2.5, 0] }); k.lathe('cloth', [[3, 0], [1.7, 0.8], [0.01, 1.25]], 12, { c: C.verm, p: [0, 4.6, 0] }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.beam('matte', [0, 4.55, 0], [Math.cos(a) * 2.9, 4.6, Math.sin(a) * 2.9], 0.07, { c: C.straw }); } k.box('cloth', 4.2, 0.35, 1.6, { c: C.verm, p: [0, 1.15, 1.9] }); for (const x of [-1.8, 1.8]) k.box('matte', 0.3, 1.1, 1.3, { c: C.woodD, p: [x, 0.55, 1.9] }); };
const badger = (k) => { // a pot-bellied badger in a straw hat, holding a flask
  k.ball('matte', 1.5, { c: 0x7a5638, p: [0, 1.6, 0], s: [1, 1.15, 0.95] }, 12, 9); k.ball('matte', 1.15, { c: 0xf0e0c0, p: [0, 1.4, 0.75], s: [1, 1.1, 0.7] }, 10, 8);
  k.ball('matte', 1.0, { c: 0x7a5638, p: [0, 3.7, 0.1] }, 12, 9); k.ball('matte', 0.5, { c: 0xf0e0c0, p: [0, 3.45, 0.85], s: [1.2, 0.8, 1] }, 8, 6);
  for (const s of [-1, 1]) { k.ball('matte', 0.4, { c: 0x2e2230, p: [s * 0.45, 3.95, 0.8], s: [1.1, 0.9, 0.6] }, 8, 6); k.ball('lacquer', 0.16, { c: C.white, p: [s * 0.42, 3.98, 1.07] }, 6, 5); k.ball('matte', 0.5, { c: 0x5c3a2c, p: [s * 0.8, 0.35, 0.7], s: [1, 0.7, 1.4] }, 8, 6); }
  k.ball('matte', 0.18, { c: C.black, p: [0, 3.55, 1.32] }, 6, 5); k.lathe('matte', [[1.9, 0], [0.9, 0.5], [0.01, 0.9]], 14, { c: C.straw, p: [0, 4.4, 0], r: [-0.18, 0, 0.1] });
  k.cyl('lacquer', 0.42, 0.55, 1, 10, { c: C.cream, p: [1.45, 1.3, 0.8] }); k.cyl('lacquer', 0.16, 0.3, 0.6, 8, { c: C.indigo, p: [1.45, 2.05, 0.8] });
  k.blob('matte', 0.8, 4, 0, { c: 0x5c3a2c, p: [-0.3, 1, -1.4], s: [1, 0.8, 1.3] });
};
const arrowBoard = (dir) => (k) => { // a gold chevron on black, pointing the way the road turns, with a lantern on top
  for (const x of [-1.5, 1.5]) k.box('matte', 0.3, 2.6, 0.3, { c: C.woodD, p: [x, 1.3, -0.15] });
  k.box('lacquer', 4.4, 2.6, 0.3, { c: C.black, p: [0, 3.4, 0] });
  plate(k, 'glow', [[-1.5, 1], [-0.1, 1], [1.5, 0], [-0.1, -1], [-1.5, -1], [0.1, 0]].map(([x, y]) => [x * dir, y]), 0.12, { c: C.gold, p: [0, 3.4, 0.22] });
  paperLamp(k, 0, 5.6, 0, 0.7, C.verm);
};
const stoneLamp = (k) => { k.cyl('matte', 0.7, 0.55, 2.2, 6, { c: C.stone, p: [0, 1.1, 0] }); k.box('matte', 1.5, 0.3, 1.5, { c: C.stoneD, p: [0, 2.3, 0] }); k.box('glow', 0.9, 1, 0.9, { c: 0xffc468, p: [0, 2.95, 0] }); k.cyl('matte', 1.5, 0.15, 0.9, 4, { c: C.stoneD, p: [0, 3.9, 0], r: [0, Math.PI / 4, 0] }); };
const leafPile = (k) => { for (const [x, y, z, r, i] of [[0, 0.3, 0, 1.6, 0], [1.3, 0.1, 0.5, 0.9, 1], [-1.2, 0.1, -0.4, 1.0, 3]]) k.blob('matte', r, i + 40, 0, { c: REDS[i][0], g: REDS[i][1], p: [x, y, z], s: [1, 0.45, 1], amp: 0.6 }); k.beam('matte', [0.4, 0, 0], [2.6, 3.4, -0.6], 0.16, { c: C.woodD }); plate(k, 'matte', [[-0.8, 0], [0.8, 0], [0.4, 1.1], [-0.4, 1.1]], 0.1, { c: C.straw, p: [2.6, 3.2, -0.6], r: [0, 0, -0.6] }); };
// Leaves (or petals) falling around the given places, moved in the shader.
function falling(ctx, spots, per, colour, drop, size) {
  const R = rng(23), leaf = new Geo().cut([[0, 0.5], [0.16, 0.14], [0.5, 0.2], [0.24, -0.06], [0.34, -0.4], [0, -0.18], [-0.34, -0.4], [-0.24, -0.06], [-0.5, 0.2], [-0.16, 0.14]], { c: colour }).build(), list = [];
  for (const [x, y, z, r] of spots) for (let i = 0; i < per; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r; list.push([x + Math.cos(a) * d, y, z + Math.sin(a) * d, R() * 40]); }
  if (list.length) ctx.root.add(ctx.flock(leaf, list, `float u=fract(t*.07+ph*.137); float a=t*2.+ph*7.; p*=${size.toFixed(2)}*smoothstep(0.,.08,u)*smoothstep(1.,.9,u); p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz; p.xz=mat2(cos(ph),sin(ph),-sin(ph),cos(ph))*p.xz; c.y+=(1.-u)*${drop.toFixed(1)}-${(drop * 0.45).toFixed(1)}; c.x+=sin(t*.9+ph)*3.+u*7.; c.z+=cos(t*.7+ph*2.)*2.5;`, { side: THREE.DoubleSide }));
}

function* mapleBuild(ctx) {
  const { q, R, track, SEA, taken } = ctx, F = frame(ctx), p = F.at('house', 0, 0), reach = 55, M = F.at('house', 0, -105);
  // the red mountain, behind the top of the course
  mesh(ctx, (k) => {
    const top = p.y + 92, h = top - SEA;
    crag(k, [[104, 0], [82, h * 0.24], [66, h * 0.5], [52, h * 0.68], [32, h * 0.86], [14, h * 0.96], [0.001, h]], 0.07, q ? 40 : 26, [M.x, SEA, M.z], 2, 0x7a3a34, 0xc86a46);
    crag(k, [[46, 0], [30, h * 0.34], [13, h * 0.6], [0.001, h * 0.66]], 0.12, q ? 20 : 14, [M.x + p.tx * 70, SEA, M.z + p.tz * 70], 5, 0x70342e, 0xb85a3c);
    crag(k, [[40, 0], [26, h * 0.3], [11, h * 0.52], [0.001, h * 0.58]], 0.12, q ? 18 : 12, [M.x - p.tx * 74, SEA, M.z - p.tz * 74], 8, 0x70342e, 0xb85a3c);
    const rad = (y) => { const t = (y - SEA) / h; return t < 0.24 ? lerp(104, 82, t / 0.24) : t < 0.5 ? lerp(82, 66, (t - 0.24) / 0.26) : t < 0.68 ? lerp(66, 52, (t - 0.5) / 0.18) : t < 0.86 ? lerp(52, 32, (t - 0.68) / 0.18) : lerp(32, 0, (t - 0.86) / 0.14); };
    for (let i = 0, n = q0(120, ctx); i < n; i++) { const a = R() * TAU, y = lerp(p.y - 40, top + 2, Math.pow(R(), 0.9)), r = rad(y) * 0.97, x = M.x + Math.cos(a) * r, z = M.z + Math.sin(a) * r; if (Math.hypot(x - p.x, z - p.z) < 62 && Math.abs(y - p.y - 14) < 16) continue; leafClump(k, x, y, z, R.range(5, 10), i, ...R.pick(REDS)); }
    k.cyl('matte', 0.01, 16, 10, 10, { c: 0xf4e8e0, p: [M.x, top - 3, M.z] });
  }, { name: 'redmountain' });
  taken.push([M.x, M.z, 100]);
  // its two red arms, beyond the ends of the stack: every straight runs at one of them
  for (const [name, x, z, high, seed] of [['redwest', -420, 75, 115, 11], ['redeast', 440, 80, 72, 17]]) mesh(ctx, (k) => {
    const top = p.y + high, h = top - SEA, prof = [[1, 0], [0.8, 0.26], [0.62, 0.52], [0.44, 0.72], [0.2, 0.9], [0.001, 1]];
    crag(k, prof.map(([r, y]) => [r * 108, y * h]), 0.1, q ? 24 : 16, [x, SEA, z], seed, 0x7a3a34, 0xc86a46);
    const side = Math.sign(-x); // only the face that looks at the course gets trees
    for (let i = 0, n = q0(30, ctx); i < n; i++) { const a = R.range(-1.4, 1.4), t = R.range(0.25, 0.97), j = prof.findIndex((e) => e[1] >= t), [r0, y0] = prof[j - 1], [r1, y1] = prof[j], r = lerp(r0, r1, (t - y0) / (y1 - y0)) * 104; leafClump(k, x + side * Math.cos(a) * r, SEA + t * h, z + Math.sin(a) * r, R.range(9, 15), i + seed, ...R.pick(REDS)); }
  }, { name });
  yield;
  // arrow boards and a lantern round the outside of every hairpin, the first ones seen from the straight before it
  const boards = [[], []];
  {
    const a = {}, b = {}, turn = (s) => { track.at(s, 0, 0, a); track.at(s + 8, 0, 0, b); return a.tx * b.tz - a.tz * b.tx; }; // + is a right hander
    let from = -1, way = 0;
    for (let s = 0; s < ctx.N; s += 4) {
      const c = turn(s), w = Math.abs(c) > 0.13 ? Math.sign(c) : 0;
      if (w === way) continue;
      if (way && s - from > 50) for (const d of [-14, 4, 22, 40]) {
        const at = from + d, sd = -way; track.at(at, sd * (track.edge(at, sd) + 3.4), 0, a);
        if (ctx.clear(a.x, a.y, a.z, 0.5, 6)) boards[way > 0 ? 1 : 0].push([a.x, a.y - 0.3, a.z, Math.atan2(-a.tx, -a.tz), 1.4]);
      }
      way = w; from = s;
    }
  }
  [-1, 1].forEach((dir, i) => many(ctx, 'mapleArrow' + i, arrowBoard(dir), boards[i]));
  yield;
  // the tea house that hangs off it, over the road
  mesh(ctx, (k) => k.with([p.x, p.y, p.z], p.ry, 1, () => teaHouse(k, F.mx, reach, -Math.min(60, p.y - SEA))), { cast: true, name: 'teahouse' });
  taken.push([p.x, p.z, 24]);
  steam(ctx, [[p.x + Math.cos(p.ry) * F.mx * 18.6 + Math.sin(p.ry) * 9, p.y + 22, p.z - Math.sin(p.ry) * F.mx * 18.6 + Math.cos(p.ry) * 9, 1]], 8);
  yield;
  // leaves coming down on the hairpins
  const spots = []; for (const [mk, ds] of [['start', 40], ['cutA0', 0], ['cutA1', -40], ['house', -90], ['house', 0], ['house', 110], ['cutB0', 20], ['cutB1', 20]]) { const t = F.at(mk, ds, 0); spots.push([t.x, t.y + 6, t.z, 24]); }
  falling(ctx, spots, q0(24, ctx), 0xe0481e, 24, 1.1);
  const lists = [[], [], [], []];
  beside(ctx, R, 17 / [0.45, 0.75, 1][q], 3, 12, 3.4, (o, sd) => { const k = R.int(4), road = Math.atan2(o.rx * -sd, o.rz * -sd); lists[k].push([o.x, o.y - 0.6, o.z, road + R.range(-0.35, 0.35), R.range(0.95, 1.2)]); });
  [parasol, badger, stoneLamp, leafPile].forEach((fn, i) => many(ctx, 'maple' + i, fn, lists[i]));
}

/* ====================================================================== Petal Speedway */
const PINKS = [[0xf6789a, 0xffb8cc], [0xff94ae, 0xffd6de], [0xe8608a, 0xff9ab4], [0xffb8c8, 0xfff0f2]];
function* petalsBuild(ctx) {
  const { q, R, track, land, taken } = ctx, F = frame(ctx), [cx, cz] = ctx.centre, g = land.ground(cx, cz) ?? ctx.SEA, top = 8;
  const bark = 0x7a4a46, barkL = 0x9a6654;
  const along = (mk, ds) => F.at(mk, ds, 0), over = [along('start', 70), along('outA', -30), along('bigA', 120), along('bigA', 480), along('inA', 260)];
  const clumps = [], flowers = [], flower = (x, y, z) => flowers.push([x, y, z, R() * 40]);
  mesh(ctx, (k) => {
    // trunk: two twisted stems and a skirt of roots
    for (const [dx, dz, r, tw] of [[0, 0, 13, 0], [8, -6, 8, 1.6], [-7, 7, 7, 3.4]]) k.tube('matte', [[cx + dx * 1.6, g - 4, cz + dz * 1.6], [cx + dx * 0.6, g + 16, cz + dz * 0.6], [cx + Math.sin(tw) * 4, g + 34, cz + Math.cos(tw) * 4], [cx + dx * 0.9, top + 48, cz + dz * 0.9]], r, q ? 14 : 9, 20, { c: bark, noAo: true });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, d = R.range(30, 46); k.tube('matte', [[cx + Math.cos(a) * 9, g + 9, cz + Math.sin(a) * 9], [cx + Math.cos(a + 0.15) * d * 0.6, g + 2.5, cz + Math.sin(a + 0.15) * d * 0.6], [cx + Math.cos(a) * d, g - 3, cz + Math.sin(a) * d]], 4.2, 7, 12, { c: barkL, noAo: true }); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, A = (f, r) => [cx + Math.cos(a + f) * r, 0, cz + Math.sin(a + f) * r], P = (f, r, y) => { const v = A(f, r); v[1] = y; return v; }; k.tube('matte', [P(0, 22, g - 2), P(0.35, 14.5, g + 13), P(0.8, 13.4, g + 30), P(1.15, 11.5, top + 36)], 1.7, 6, 16, { c: i % 3 ? barkL : 0xb8846a, noAo: true }); }
    // the straw rope of an old and important tree
    k.torus('matte', 17.5, 1.7, 8, q ? 40 : 24, { c: C.straw, p: [cx, g + 20, cz], r: [Math.PI / 2 + 0.05, 0, 0] });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; plate(k, 'cloth', [[-1, 0], [1, 0], [2, -3], [0.2, -3], [1.2, -6.5], [-1.4, -3.6], [0, -3.6]], 0, { c: C.white, p: [cx + Math.cos(a) * 19.4, g + 18.4, cz + Math.sin(a) * 19.4], r: [0, Math.PI / 2 - a, 0], noAo: true, sway: (x, y) => -y * 0.05 }); }
    // crown: short limbs all round
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU + R.range(-0.2, 0.2), d = R.range(48, 78), y = top + R.range(48, 70), ex = cx + Math.cos(a) * d, ez = cz + Math.sin(a) * d;
      k.tube('matte', [[cx, top + 36, cz], [cx + Math.cos(a) * d * 0.4, top + 56, cz + Math.sin(a) * d * 0.4], [ex, y, ez]], 3, 7, 14, { c: bark, noAo: true });
      for (let j = 0; j < 5; j++) clumps.push([ex + R.range(-15, 15), y + R.range(-6, 12), ez + R.range(-15, 15), R.range(9, 15)]);
    }
    for (let i = 0; i < 24; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 46; clumps.push([cx + Math.cos(a) * d, top + R.range(66, 88), cz + Math.sin(a) * d, R.range(12, 18)]); }
    // and long ones that reach right over the track
    for (const t of over) {
      const dx = t.x - cx, dz = t.z - cz, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, E = L + 16, P = (d, y) => [cx + ux * d, y, cz + uz * d];
      k.tube('matte', [P(6, top + 30), P(E * 0.2, top + 45), P(E * 0.35, top + 52), P(E * 0.55, lerp(top + 52, t.y + 36, 0.6))], 4.6, 8, 14, { c: bark, noAo: true });
      k.tube('matte', [P(E * 0.35, top + 52), P(E * 0.68, t.y + 36), P(L, t.y + 27), P(E, t.y + 21)], 2.8, 8, 20, { c: bark, noAo: true });
      for (let j = 0; j < 9; j++) { const d = lerp(E * 0.4, E, j / 8); clumps.push([cx + ux * d + R.range(-6, 6), (d > L - 26 ? t.y + 31 : top + 50) + R.range(-2, 7), cz + uz * d + R.range(-6, 6), R.range(5.5, 9)]); }
      // the end of each limb is a gate of weeping blossom, over and beside the road
      for (const s of [-20, -10, 0, 10, 20]) clumps.push([t.x - t.tz * s, t.y + 33 - Math.abs(s) * 0.14 + R.range(-1, 2), t.z + t.tx * s, R.range(4.5, 6)]);
      for (let j = 0; j < 22; j++) { const s = (j % 2 ? 1 : -1) * R.range(9, 26), a = R.range(-6, 6), low = Math.abs(s) > 17 ? R.range(7, 14) : R.range(17, 21); for (let y = 27; y > low; y -= 0.95) flower(t.x - t.tz * s + t.tx * a + R.range(-0.5, 0.5), t.y + y, t.z + t.tx * s + t.tz * a + R.range(-0.5, 0.5)); }
      for (const s of [-9, 0, 9]) { const x = t.x - uz * s * 0.2 + ux * s, z = t.z + ux * s * 0.2 + uz * s; k.beam('matte', [x, t.y + 27, z], [x, t.y + 17.5, z], 0.12, { c: C.black }); paperLamp(k, x, t.y + 15.6, z, 1.7, s ? C.verm : C.gold); }
    }
  }, { cast: true, name: 'bigcherry' });
  yield;
  mesh(ctx, (k) => { for (let i = 0; i < clumps.length; i++) { const [x, y, z, r] = clumps[i]; leafClump(k, x, y, z, r * 0.92, i + 7, ...PINKS[i % 4]); for (let j = 0, n = q0(22, ctx); j < n; j++) { const a = R() * TAU, h = R.range(-0.8, 1), d = Math.sqrt(1 - h * h) * r * 1.12; flower(x + Math.cos(a) * d, y + h * r * 0.76, z + Math.sin(a) * d); } } }, { name: 'blossom', d: q > 1 ? 2 : 1 });
  const bloom = new Geo().cut(ring(0.52, 5), { c: 0xffd0dc }).build();
  ctx.root.add(ctx.flock(bloom, flowers, `float a=ph*7.; p*=1.5+fract(ph*.37)*1.3; p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz; p.xz=mat2(cos(ph),sin(ph),-sin(ph),cos(ph))*p.xz; c.x+=sin(t*.9+ph)*.25;`, { side: THREE.DoubleSide }));
  taken.push([cx, cz, 48]);
  yield;
  // an arch of root over the mud road
  const b = F.b('roots');
  if (b) {
    const o = {}, s = (b.s0 + b.s1) / 2, P = (x, h, ds = 0) => { track.at(s + ds, b.n * LANE + x, h, o); return [o.x, o.y, o.z]; }, w = b.w + 3;
    // two strands of one old root twisting round each other, high enough to drive under
    const arch = (tw, off, ph) => Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI, c = Math.cos(a), h = Math.pow(Math.sin(a), 0.6); return P(-c * (w + 2) + Math.cos(a * tw + ph) * off, -3 + h * 19 + Math.sin(a * tw + ph) * off, Math.sin(a * tw + ph) * off * 1.3); });
    mesh(ctx, (k) => {
      k.tube('matte', arch(5, 0.6, 0), 2.5, 9, 40, { c: barkL, noAo: true }); k.tube('matte', arch(7, 2.3, 1), 1.2, 7, 48, { c: bark, noAo: true }); k.tube('matte', arch(6, 2.5, 4), 0.7, 6, 48, { c: 0xb8846a, noAo: true });
      const side = Math.hypot(P(-w, 0)[0] - cx, P(-w, 0)[2] - cz) < Math.hypot(P(w, 0)[0] - cx, P(w, 0)[2] - cz) ? -1 : 1, in1 = P(side * (w + 1), 9);
      k.tube('matte', [[cx, g + 14, cz], [lerp(cx, in1[0], 0.6), g + 18, lerp(cz, in1[2], 0.6)], in1], 2.6, 9, 24, { c: barkL, noAo: true });
      for (const e of [-1, 1]) for (const ds of [-6, 6]) k.tube('matte', [P(e * (w + 1.6), 5), P(e * (w + 3), 0.5, ds * 0.5), P(e * (w + 4), -3, ds)], 0.9, 6, 8, { c: barkL, noAo: true });
      for (const x of [-w * 0.55, 0, w * 0.55]) { const top0 = P(x, x ? 13.6 : 15), low = P(x, 12); k.beam('matte', top0, low, 0.14, { c: C.black }); paperLamp(k, low[0], low[1] - 0.8, low[2], 0.85, x ? C.verm : C.gold); }
      for (let i = 0; i < 9; i++) { const x = (i / 8 - 0.5) * w * 2.1, h = 15.2 - Math.pow(x / w, 2) * 4, v = P(x, h + 1.6, R.range(-2, 2)); leafClump(k, ...v, R.range(1.3, 2.2), i + 60, ...PINKS[i % 4]); }
    }, { cast: true, name: 'rootarch' });
  }
  falling(ctx, [[cx, top + 40, cz, 90], ...over.map((t) => [t.x, t.y + 16, t.z, 22])], q0(120, ctx), 0xffa8bc, 34, 0.8);
  yield;
  // picnics, barrels, lantern towers, streamers
  const mats = [[], [], [], [], []], sitters = [C.indigo, C.verm, 0x2f8a94, C.gold, 0xd8486a];
  beside(ctx, R, 14 / [0.45, 0.75, 1][q], 3.5, 22, 4, (o, sd) => {
    const k = [0, 0, 1, 2, 3, 4][R.int(6)], road = Math.atan2(o.rx * -sd, o.rz * -sd); mats[k].push([o.x, o.y - 0.7, o.z, road + R.range(-0.25, 0.25), 1]);
    if (k < 1) for (let i = 0; i < 2; i++) { const a = R() * TAU; ctx.put('crowd', o.x + Math.cos(a) * 2, o.y - 0.3, o.z + Math.sin(a) * 2, road + R.range(-1, 1), 0.85, R.pick(sitters), null, R.int(8)); }
  });
  [picnic, sakeStack, lampTower, streamer(0xff7f9a), streamer(C.indigo)].forEach((fn, i) => many(ctx, 'petal' + i, fn, mats[i]));
}
const picnic = (k) => { k.box('cloth', 6.4, 0.2, 5, { c: 0x2f62b0, p: [0, 0.1, 0] }); for (const [x, z] of [[-1, 0.2], [0.4, -0.6], [1.2, 0.8]]) { k.box('lacquer', 0.9, 0.55, 0.9, { c: C.black, p: [x, 0.5, z] }); k.box('lacquer', 0.7, 0.14, 0.7, { c: C.verm, p: [x, 0.85, z] }); } k.cyl('matte', 0.13, 0.13, 4.4, 6, { c: C.woodD, p: [-2.6, 2.2, -1.8] }); k.lathe('cloth', [[2.5, 0], [1.4, 0.7], [0.01, 1.05]], 12, { c: C.verm, p: [-2.6, 4.1, -1.8] }); };
const sakeStack = (k) => { for (const [x, y] of [[-1.35, 0], [0, 0], [1.35, 0], [-0.68, 1.45], [0.68, 1.45], [0, 2.9]]) { k.cyl('matte', 0.68, 0.68, 1.4, 12, { c: C.straw, g: C.cream, p: [x, y + 0.7, 0] }); for (const s of [0.25, 1.15]) k.torus('lacquer', 0.69, 0.07, 4, 12, { c: C.woodD, p: [x, y + s, 0], r: [Math.PI / 2, 0, 0] }); plate(k, 'lacquer', ring(0.38, 10), 0, { c: C.verm, p: [x, y + 0.7, 0.7] }); } };
const lampTower = (k) => { for (const x of [-2.4, 2.4]) k.cyl('matte', 0.2, 0.18, 8.4, 6, { c: C.woodD, p: [x, 4.2, 0] }); for (let row = 0; row < 3; row++) { k.box('matte', 5.4, 0.2, 0.3, { c: C.woodD, p: [0, 3.8 + row * 2.1, 0] }); for (let i = -1; i <= 1; i++) paperLamp(k, i * 1.55, 2.7 + row * 2.1, 0, 0.66, (i + row) % 2 ? C.cream : C.verm); } roof(k, { w: 3.4, d: 0.8, y: 8.6, h: 0.9, ridge: 2.4, tile: 0.7, rows: 2 }); };
const streamer = (c) => (k) => { k.cyl('lacquer', 0.18, 0.12, 12, 6, { c: C.black, p: [0, 6, 0] }); k.ball('gold', 0.36, { c: C.gold, p: [0, 12.3, 0] }, 8, 6); plate(k, 'cloth', [[0, 0], [2.2, 0], [2.2, -7.5], [1.1, -6.6], [0, -7.5]], 0, { c, p: [0.15, 11.7, 0], sway: (x) => x * 0.09 }); for (const y of [10.2, 8.4, 6.6]) plate(k, 'cloth', ring(0.6, 8), 0, { c: C.white, p: [1.25, y, 0.03], sway: 0.1 }); };

/* ====================================================================== */
export default {
  glass: { build: glassBuild },
  monkey: {
    build: monkeyBuild,
    dress(I, place, R) { if (R() < 0.6) place('house', R.range(1.25, 1.55)); if (R() < 0.3) place('pagoda', 1.1); if (R() < 0.8) place('lantern', 1.3); for (let i = 0; i < 2; i++) place('rock', R.range(0.8, 2)); },
  },
  maple: { build: mapleBuild },
  petals: {
    build: petalsBuild,
    dress(I, place, R) { if (R() < 0.45) place('house', R.range(1.25, 1.5)); if (R() < 0.22) place('pagoda', 1.15); if (R() < 0.6) place('stall', 1.3); if (R() < 0.8) place('lantern', 1.3); place('rock', R.range(0.7, 1.5)); },
  },
};
