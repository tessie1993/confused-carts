// Things Too Big: a tea party seen from mouse height, a whale that is also a hill, drums in a storm and one stopped wave.
// Big single things are built with Kit and hung straight under the world root (they must never be culled as "far").
import * as THREE from 'three';
import { C, Kit, geom, propMat } from '../props.js';
import { TAU, clamp, lerp, mod, rng, smooth } from '../../core.js';
import { LANE } from '../../track.js';
import { wind } from '../shared.js';

/* ---------- shared ---------- */
// A mesh of its own from a Kit. It stands at the origin unless a hook moves it.
function own(ctx, name, fn, { cast = false } = {}) {
  const k = new Kit({ q: ctx.q, print: ctx.print }); k.ao = false; k.snow = false; k.solid = true; k.big = true; fn(k);
  const m = new THREE.Mesh(k.build(), propMat.one); m.name = name; m.receiveShadow = ctx.q > 0; m.castShadow = cast && ctx.q > 0; m.userData.noCast = !m.castShadow; ctx.root.add(m); return m;
}
// moving things: world.js freezes all matrices after building, so set them by hand
const moved = (m) => { m.updateMatrix(); m.matrixWorld.copy(m.matrix); };
// every few metres of every lane
function lanes(track) {
  const out = [], list = [[0, 0, track.N], ...track.branches.map((b) => [b.n, b.s0, b.s1])];
  for (const [n, a, b] of list) { const F = track.fs[n]; for (let s = a; s < b; s += 4) { const i = mod(s, track.N); out.push({ n, s, x: F.px[i], y: F.py[i], z: F.pz[i], w: Math.max(F.wl[i], F.wr[i]), floor: F.floor[i] }); } }
  return out;
}
const boxOf = (list) => { const b = [1e9, -1e9, 1e9, -1e9]; for (const p of list) { b[0] = Math.min(b[0], p.x); b[1] = Math.max(b[1], p.x); b[2] = Math.min(b[2], p.z); b[3] = Math.max(b[3], p.z); } return b; };
// is a thing of radius r, between heights y0 and y1, clear of every lane?
const free = (L, x, z, r, y0 = -1e9, y1 = 1e9) => !L.some((p) => p.y > y0 - 2 && p.y < y1 + 6 && Math.hypot(p.x - x, p.z - z) < r + p.w + 1);
// A grid of points (i along nu, j along nv), coloured cell by cell. Both faces, so it reads from inside as well.
function skin(k, mat, P, colour, keep = () => true) {
  const nu = P.length - 1, nv = P[0].length - 1, flatP = []; for (const row of P) for (const p of row) flatP.push(...p);
  const idx = []; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const N = geom(flatP, idx).attributes.normal.array, groups = new Map();
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    if (!keep(i, j)) continue; const c = colour(i, j); let g = groups.get(c); if (!g) groups.set(c, (g = { p: [], n: [], x: [] }));
    for (const side of [1, -1]) {
      const at = g.p.length / 3;
      for (const [u, v] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) { const t = (u * (nv + 1) + v) * 3; g.p.push(...P[u][v]); g.n.push(N[t] * side, N[t + 1] * side, N[t + 2] * side); }
      if (side > 0) g.x.push(at, at + 1, at + 2, at + 2, at + 1, at + 3); else g.x.push(at, at + 2, at + 1, at + 2, at + 3, at + 1);
    }
  }
  for (const [c, g] of groups) k.add(mat, geom(g.p, g.x, g.n), { c, wear: 0.04 });
}
// instanced copies of one Kit geometry that a hook moves
function herd(ctx, fn, count, name) {
  const k = new Kit({ q: ctx.q, print: ctx.print }); k.ao = false; k.snow = false; k.solid = true; k.big = true; fn(k);
  const m = new THREE.InstancedMesh(k.build(), propMat.many, count); m.name = name; m.frustumCulled = false; m.userData.noCast = true; ctx.root.add(m);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  m.set = (i, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => m.setMatrixAt(i, M.compose(p.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), s.set(sx, sy, sz)));
  return m;
}
const paint = (m) => { m.instanceMatrix.needsUpdate = true; };

/* ================================================================== the tea party */
function teaCup(k, r, h, c, band) {
  k.lathe('lacquer', [[0, 0.6], [r * 0.55, 0.6], [r * 0.62, 0], [r * 0.7, 0], [r * 0.72, 1.4], [r * 0.95, h * 0.5], [r, h], [r * 0.9, h], [r * 0.86, h * 0.55], [r * 0.6, h * 0.22], [0, h * 0.2]], 20, { c });
  k.torus('lacquer', r * 0.93, r * 0.045, 3, 24, { c: band, p: [0, h * 0.72, 0], r: [Math.PI / 2, 0, 0] });
  k.disc('lacquer', r * 0.87, 20, { c: 0x8a9a2e, p: [0, h * 0.82, 0], r: [-Math.PI / 2, 0, 0] });
}
const ORANGE = 0xe89448, CREAM = 0xf6ead2, BROWN = 0x8a4a2a, HEAD = [26, 14, 20], TAIL = [[-38, 9, 6], [-40, 7, 24], [-20, 6, 34], [6, 6, 36], [26, 7, 30]];
// the sleeping cat in two pieces; d 1 close by, d 0 far off (fewer faces, no whiskers, bolder eyes)
function catBody(k, d) {
  const n = d ? 24 : 14, v = d ? 16 : 9;
  k.ball('cloth', 1, { c: ORANGE, p: [0, 17, -6], s: [40, 20, 30] }, n, v);
  k.ball('cloth', 1, { c: CREAM, p: [8, 10, 10], s: [28, 12, 18] }, d ? 18 : 10, d ? 12 : 7);
  k.ball('cloth', 1, { c: ORANGE, p: [-22, 14, 2], s: [22, 17, 22] }, d ? 18 : 10, d ? 12 : 7); // the haunch
  for (let i = 0; i < 6; i++) k.torus('cloth', 20.2 - Math.abs(i - 2.5) * 1.3, 1.5, d ? 5 : 3, d ? 24 : 12, { c: i % 2 ? BROWN : 0xb8642c, p: [-20 + i * 8.6, 17, -6], r: [0, Math.PI / 2, 0], s: [1.45, 0.98 - Math.abs(i - 2.5) * 0.02, 1], arc: Math.PI });
}
function catHead(k, d) {
  k.ball('cloth', 1, { c: ORANGE, p: [0, 0, 0], s: [18, 15.5, 16] }, d ? 24 : 12, d ? 16 : 8);
  k.ball('cloth', 1, { c: CREAM, p: [0, -5, 9.5], s: [11, 7.5, 9] }, d ? 16 : 8, d ? 10 : 6);
  k.ball('lacquer', 1.9, { c: 0xd8606a, p: [0, -2.4, 18], s: [1.2, 0.8, 0.8] }, d ? 8 : 6, d ? 6 : 4);
  for (const e of [-1, 1]) {
    k.cyl('cloth', 7, 0.3, 11, 4, { c: ORANGE, p: [e * 11, 15, -1], r: [0, 0, -e * 0.45] }); k.cyl('cloth', 4.2, 0.2, 7.5, 4, { c: 0xf4a0a0, p: [e * 10.8, 14, 1.6], r: [0, 0, -e * 0.45] });
    k.tube('matte', [[e * 3.4, 2.2, 15.4], [e * 7, 0.8, 15.6], [e * 10.6, 2.4, 13.6]], d ? 0.55 : 1.1, d ? 5 : 3, d ? 10 : 6, { c: 0x2a2030 }); // shut eyes
    if (d) for (let j = 0; j < 3; j++) k.tube('matte', [[e * 6, -5 - j * 1.6, 15.5], [e * 18, -4 - j * 2.6, 16], [e * 27, -6 - j * 3.4, 13]], 0.22, 3, 10, { c: 0xfffaf0 });
  }
  for (let j = -1; j <= 1; j++) k.tube('cloth', [[j * 5, 11, 11], [j * 4, 14.6, 5], [j * 3.4, 15.4, -3]], 1.1, d ? 4 : 3, d ? 10 : 6, { c: BROWN });
}
// where the second sight of it is: in front of the round window (x and z are set when the room is built)
const win = { x: 0, z: 0, y: 9, s: 1.3 };
const teahouse = {
  *build(ctx) {
    const { track, root, R, q } = ctx, m = track.marks, L = lanes(track), o = {}, FLOOR = 1.2;
    const box = boxOf(L), X0 = box[0] - 110, X1 = box[1] + 110, Z0 = box[2] - 110, Z1 = box[3] + 110, W = X1 - X0, D = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
    // tatami: long mats laid crosswise, each bound with dark cloth
    own(ctx, 'tatami', (k) => {
      const mw = 62, md = 31;
      for (let i = 0, x = X0; x < X1; i++, x += mw) for (let j = 0, z = Z0; z < Z1; j++, z += md) {
        const tone = [0xc9bf7c, 0xbdb470, 0xd1c886][(i * 2 + j + (R() < 0.2 ? 1 : 0)) % 3];
        k.box('matte', mw - 0.4, 2, md - 0.4, { c: tone, p: [x + mw / 2, FLOOR - 1, z + md / 2], b: 0 });
        for (const e of [-1, 1]) k.box('cloth', mw - 0.4, 0.3, 2.2, { c: (i + j) % 2 ? 0x24355e : 0x2f4a3a, p: [x + mw / 2, FLOOR + 0.05, z + md / 2 + e * (md / 2 - 1.3)], b: 0 });
        if (q > 1) for (let n = 1; n < 4; n += 2) k.box('matte', mw - 2, 0.12, 0.5, { c: 0xa89e5e, p: [x + mw / 2, FLOOR, z + 6 + n * 4.8], b: 0 });
      }
    });
    // the room: paper walls in their frames, beams, a ceiling, and a big round window full of evening
    own(ctx, 'room', (k) => {
      const H = 150;
      for (const [len, px, pz, ry] of [[W, cx, Z0, 0], [W, cx, Z1, Math.PI], [D, X0, cz, Math.PI / 2], [D, X1, cz, -Math.PI / 2]]) k.with([px, 0, pz], ry, 1, () => {
        k.box('matte', len, H, 2, { c: 0xf0e0bc, p: [0, H / 2, -2], b: 0 });
        k.box('lacquer', len, 9, 4, { c: C.woodD, p: [0, 4, 0], b: 0 }); k.box('lacquer', len, 5, 5, { c: C.woodD, p: [0, 72, 0], b: 0 }); k.box('lacquer', len, 9, 6, { c: C.wood, p: [0, H, 0], b: 0 });
        const n = Math.round(len / 88);
        for (let i = 0; i <= n; i++) k.box('lacquer', 7, H, 6, { c: C.woodD, p: [-len / 2 + (i * len) / n, H / 2, 0], b: 0 });
        for (let x = -len / 2 + 14.6; x < len / 2; x += 14.6) k.box('matte', 1, 66, 1, { c: C.wood, p: [x, 39, -0.6], b: 0 });
        for (let y = 22; y < 70; y += 16) k.box('matte', len, 1, 1, { c: C.wood, p: [0, y, -0.6], b: 0 });
      });
      // the window, at the end of the room that the first straight drives at
      const wr = 62, ring = (r) => [X1 - 4, 66, cz - 20, r];
      const [wx, wy, wz] = ring(wr);
      win.x = X1 - 46; win.z = cz - 20;
      k.with([wx, wy, wz], -Math.PI / 2, 1, () => {
        k.disc('glow', wr, 40, { c: 0xf2a45a, p: [0, 0, 0] });
        k.disc('glow', wr * 0.32, 24, { c: 0xffd27a, p: [-14, -6, 0.3] });
        k.torus('lacquer', wr, 4.5, 6, 48, { c: C.woodD, p: [0, 0, 1] });
        for (let x = -36; x <= 36; x += 24) k.box('lacquer', 2.2, 2 * Math.sqrt(wr * wr - x * x), 2, { c: C.woodD, p: [x, 0, 1.4], b: 0 });
        for (const y of [-26, 12]) k.box('lacquer', 2 * Math.sqrt(wr * wr - y * y), 2.2, 2, { c: C.woodD, p: [0, y, 1.6], b: 0 });
        // a plum branch across the glow
        k.tube('matte', [[-wr, -30, 3], [-30, -8, 3], [-6, 4, 3], [24, 30, 3], [34, 44, 3]], 1.6, 5, 24, { c: 0x2a2030 });
        k.tube('matte', [[-22, -4, 3], [-4, 24, 3], [-12, 40, 3]], 0.9, 4, 12, { c: 0x2a2030 });
        for (let i = 0; i < 22; i++) k.ball('lacquer', R.range(1.2, 2.2), { c: i % 3 ? C.sakura : C.verm, p: [R.range(-30, 40), R.range(-6, 46), 3.4] }, 6, 4);
      });
      k.with([win.x, FLOOR, win.z], -Math.PI / 2, 1, () => {
        const w = 104 * win.s, h = win.y - FLOOR, d = 58 * win.s;
        k.box('lacquer', w, h - 3, d, { c: 0x4a1812, p: [0, (h - 3) / 2, 0], b: 0 }); k.box('cloth', w + 4, 3, d + 4, { c: 0x2c3d6e, p: [0, h - 1.5, 0], b: 0 });
        for (const e of [-1, 1]) { k.box('gold', w * 0.4, 1, 1, { c: C.gold, p: [e * w * 0.24, h * 0.55, d / 2 + 0.4], b: 0 }); k.ball('gold', 1.8, { c: C.gold, p: [e * w * 0.24, h * 0.4, d / 2 + 0.6] }, 6, 4); }
      });
      k.box('matte', W, 2, D, { c: 0x6a4630, p: [cx, H + 12, cz], b: 0 });
      for (let x = X0 + 60; x < X1; x += 120) k.box('lacquer', 9, 12, D, { c: C.woodD, p: [x, H + 6, cz], b: 0 });
      for (let z = Z0 + 80; z < Z1; z += 160) k.box('lacquer', W, 8, 7, { c: C.wood, p: [cx, H + 9, z], b: 0 });
    });

    // the low table under the high part of the road
    const top = L.filter((p) => p.n === 0 && p.s >= m.table && p.s <= m.edge), tb = boxOf(top), tx0 = tb[0] - 2, tx1 = tb[1] - 6, tz0 = tb[2] - 42, tz1 = tb[3] + 22, TY = 27.6;
    own(ctx, 'table', (k) => {
      k.box('lacquer', tx1 - tx0, 3.4, tz1 - tz0, { c: 0x7a2418, p: [(tx0 + tx1) / 2, TY - 1.8, (tz0 + tz1) / 2], b: 0.6 });
      for (const z of [tz0, tz1]) k.box('gold', tx1 - tx0, 0.7, 0.9, { c: C.gold, p: [(tx0 + tx1) / 2, TY - 0.6, z], b: 0 });
      for (const x of [tx0 + 9, (tx0 + tx1) / 2, tx1 - 9]) for (const z of [tz0 + 8, tz1 - 8]) { if (!free(L, x, z, 7, 0, TY - 4)) continue; k.box('lacquer', 11, TY - 4, 11, { c: 0x4a1812, p: [x, (TY - 4) / 2 + 0.6, z], b: 1.4 }); }
      // gold arrowheads on the road before it runs off the end of the table
      const pt = (s, x) => { const p = track.at(s, x, 0.12, {}); return [p.x, p.y, p.z]; };
      for (let j = 0; j < 4; j++) { const s = m.edge - 62 + j * 14, w = track.f.w[track.idx(s)] * 0.6; k.tube('gold', [pt(s, -w), pt(s + 7, 0), pt(s, w)], 0.6, 4, 8, { c: C.gold }); }
    }, { cast: true });

    // wherever the road is off both floor and table it rides on hanging cloth: indigo with cream stripes
    own(ctx, 'runners', (k) => {
      let n = 0;
      for (let s = 0; s < track.N; s += 9, n++) {
        const i = track.idx(s), f = track.f; if (f.py[i] < 8 || !f.floor[i] || !f.floor[track.idx(s + 9)] || (s >= m.table - 8 && s < m.edge - 8)) continue;
        for (const e of [-1, 1]) {
          const a = track.at(s, e * (f.w[i] + 0.4), -1.7, {}), b = track.at(s + 9.2, e * (f.w[track.idx(s + 9)] + 0.4), -1.7, {}), P = [[[a.x, a.y, a.z], [a.x, FLOOR, a.z]], [[b.x, b.y, b.z], [b.x, FLOOR, b.z]]];
          if (free(L, (a.x + b.x) / 2, (a.z + b.z) / 2, -6, FLOOR, a.y - 7)) skin(k, 'cloth', P, () => (n % 4 === 0 ? 0xf2e6cc : n % 2 ? 0x2c3d6e : 0x37508a));
        }
      }
      for (const b of track.branches) for (let s = b.s0 + 40; s < b.s1 - 40; s += 34) { // and the side roads on stacked sweets
        const i = track.idx(s); if (!b.f.floor[i] || b.f.py[i] < 9 || b.id === 'chopsticks') continue;
        const x = b.f.px[i], z = b.f.pz[i], h = b.f.py[i] - 2; if (!free(L.filter((p) => p.n !== b.n), x, z, 4, 0, h)) continue;
        for (let y = FLOOR, j = 0; y < h - 1; y += 4.6, j++) k.cyl('matte', 4.2, 4.2, Math.min(4.4, h - y), 12, { c: [0xf2b8c4, 0xfaf1de, 0x9ab86a][j % 3], p: [x, y + Math.min(4.4, h - y) / 2, z], smooth: true });
      }
      // and the marks on the ruler
      const ruler = track.branches.find((b) => b.id === 'ruler');
      if (ruler) for (let s = ruler.s0 + 30, n = 0; s < ruler.s1 - 30; s += 4, n++) k.on(ctx.basis(s, ruler.n * LANE, 0).clone(), () => { for (const e of [-1, 1]) k.box('lacquer', n % 5 ? 1.2 : 2.4, 0.1, 0.35, { c: C.black, p: [e * (ruler.w - (n % 5 ? 0.6 : 1.2)), 0.08, 0], b: 0 }); });
    });

    // chopsticks as long as a street, and the bowl they rest across
    const chop = track.branches.find((b) => b.id === 'chopsticks');
    if (chop) own(ctx, 'chopsticks', (k) => {
      const at = (f, x, h) => { const p = track.at(chop.s0 + f * (chop.s1 - chop.s0), chop.n * LANE + x, h, {}); return [p.x, p.y, p.z]; };
      for (const e of [-1, 1]) for (const [a, b] of [[0.06, chop.gap[0] - 0.01], [chop.gap[1] + 0.01, 0.94]]) {
        const pts = Array.from({ length: 6 }, (_, i) => at(lerp(a, b, i / 5), e * (chop.w + 1.4), -0.2));
        k.tube('lacquer', pts, 1.3, 8, 24, { c: 0xb0301e }); k.ball('gold', 1.5, { c: C.gold, p: pts[0] }); k.ball('gold', 1.5, { c: C.gold, p: pts[5] });
      }
      const mid = at((chop.gap[0] + chop.gap[1]) / 2, 0, 0), y = mid[1];
      k.lathe('lacquer', [[0, TY], [13, TY], [14, TY + 0.6], [25, y - 3.4], [23.5, y - 3.4], [13, TY + 1.4], [0, TY + 1.4]], 28, { c: 0x24355e, p: [mid[0], 0, mid[2]] });
      k.disc('lacquer', 19, 28, { c: 0xc07a30, p: [mid[0], TY + 3.2, mid[2]], r: [-Math.PI / 2, 0, 0] });
      for (let i = 0; i < 9; i++) { const a = i * 2.4; k.ball('matte', 2.2, { c: i % 3 ? 0x6f9a4a : 0xf4a0a8, p: [mid[0] + Math.cos(a) * (4 + i), TY + 3.2, mid[2] + Math.sin(a) * (4 + i)], s: [1, 0.4, 1] }, 8, 5); }
    });
    yield;

    // tea cups as high as houses, on the table and on the mats, with saucers
    const steam = [], cups = [];
    own(ctx, 'cups', (k) => {
      const place = (x, z, y, r, h, keepY) => { if (!free(L, x, z, r * 1.25, y, y + h) || Math.hypot(x - win.x, z - win.z) < 80 + r || cups.some((c) => Math.hypot(c[0] - x, c[1] - z) < c[2] + r + 4)) return false; cups.push([x, z, r * 1.25]); const c = R.pick([0x3f6a8a, 0x9c3a30, 0xeae0c8, 0x5a7a5a, 0x2c3d6e]); k.with([x, y, z], R() * TAU, 1, () => { k.cyl('matte', r * 1.25, r * 1.35, 0.9, 24, { c: C.woodL, p: [0, 0.45, 0], smooth: true }); k.with([0, 0.9, 0], 0, 1, () => teaCup(k, r, h, c, c === 0xeae0c8 ? C.verm : C.cream)); }); steam.push([x, y + h, z, r]); return true; };
      for (let s = m.table - 20, n = 0; s < m.edge - 10; s += 30) { const p = track.at(s, (n % 2 ? 1 : -1) * 25, 0, o), r = R.range(7, 10); if (p.x > tx0 + r && p.x < tx1 - r && p.z > tz0 + r && p.z < tz1 - r && place(p.x, p.z, TY, r, r * 1.6)) n++; }
      for (let s = 40, n = 0; s < track.N; s += 68) { if (s > m.table - 60 && s < m.edge + 20) continue; const sd = n++ % 2 ? 1 : -1, r = R.range(9, 14), p = track.at(s, sd * (track.f.w[s] + r * 1.25 + R.range(7, 22)), 0, o); place(p.x, p.z, FLOOR, r, r * 1.7); }
      // sweets, dice and a spool left about
      for (let i = 0, got = 0; i < 200 && got < 14; i++) {
        const x = R.range(X0 + 20, X1 - 20), z = R.range(Z0 + 20, Z1 - 20), r = R.range(6, 11); if (!free(L, x, z, r, 0, 14) || Math.hypot(x - cat.x, z - cat.z) < 85 || Math.hypot(x - win.x, z - win.z) < 80 || (x > tx0 - 12 && x < tx1 + 12 && z > tz0 - 12 && z < tz1 + 12)) continue; got++;
        const kind = got % 3;
        if (kind === 0) for (let j = 0; j < 3; j++) k.ball('matte', r * 0.55, { c: [0xf4a0b4, 0xfaf1de, 0x8fbf55][j], p: [x + (j - 1) * r * 0.95, FLOOR + r * 0.55, z] }, 12, 8);
        else if (kind === 1) { k.box('lacquer', r * 1.4, r * 1.4, r * 1.4, { c: 0xf4ecd8, p: [x, FLOOR + r * 0.7, z], r: [0, R() * 3, 0], b: r * 0.12 }); k.ball('lacquer', r * 0.24, { c: C.verm, p: [x, FLOOR + r * 1.4, z], s: [1, 0.2, 1] }, 10, 6); }
        else { k.cyl('matte', r * 0.6, r * 0.6, r, 14, { c: [C.verm, C.indigo, 0x2f8a6a][i % 3], p: [x, FLOOR + r * 0.7, z], smooth: true }); for (const y of [0.1, 1.3]) k.cyl('matte', r * 0.85, r * 0.85, r * 0.2, 14, { c: C.woodL, p: [x, FLOOR + r * y, z], smooth: true }); }
      }
      // a very tall paper floor lamp in two corners
      for (const [x, z] of [[X1 - 70, Z0 + 60], [X0 + 60, Z1 - 60]]) { k.cyl('lacquer', 14, 14, 4, 10, { c: C.black, p: [x, FLOOR + 2, z] }); k.box('glow', 24, 48, 24, { c: 0xd99a56, p: [x, FLOOR + 30, z], b: 0 }); for (const e of [-1, 1]) for (const f of [-1, 1]) k.box('lacquer', 2, 56, 2, { c: C.black, p: [x + e * 12.4, FLOOR + 30, z + f * 12.4], b: 0 }); k.box('lacquer', 27, 3, 27, { c: C.black, p: [x, FLOOR + 56, z], b: 0 }); }
    });

    // the teapot the road goes through
    const tz = track.zone('tunnel')[0];
    if (tz) own(ctx, 'teapot', (k) => {
      const s0 = tz.s0 - 4, s1 = tz.s1 + 4, NU = q ? 22 : 14, NV = q ? 28 : 18, P = [], mid = track.at((s0 + s1) / 2, 0, 0, {});
      const rad = (u) => 19 + 17 * Math.sin(Math.PI * clamp(u * 0.9 + 0.05, 0, 1));
      for (let i = 0; i <= NU; i++) {
        const u = i / NU, s = lerp(s0, s1, u), r = rad(u), row = [];
        for (let j = 0; j <= NV; j++) { const a = -0.5 + (j / NV) * (Math.PI + 1), p = track.at(s, 0, 0, o); row.push([p.x + p.rx * Math.cos(a) * r * 1.12, p.y + 4 + Math.sin(a) * r, p.z + p.rz * Math.cos(a) * r * 1.12]); }
        P.push(row);
      }
      skin(k, 'lacquer', P, (i, j) => { const band = j < 5 || j > NV - 6; return i < 1 || i >= NU - 1 ? C.gold : band ? 0x24355e : (i + Math.floor(j / 2)) % 5 === 0 && j % 2 === 0 ? 0x2c4a7e : 0xd8e4d8; });
      for (const [s, r] of [[s0, rad(0)], [s1, rad(1)]]) k.on(ctx.basis(s, 0, 4).clone(), () => k.torus('gold', r, 1.3, 6, 32, { c: C.gold, s: [1.12, 1, 1], arc: Math.PI + 1, r: [0, 0, -0.5] }));
      const um = track.at((s0 + s1) / 2, 0, 0, o), top = um.y + 4 + rad(0.5), rx = um.rx, rz = um.rz, at = (side, y) => [mid.x + rx * side, mid.y + y, mid.z + rz * side];
      k.lathe('lacquer', [[0, 4], [9, 4], [17, 1], [18, -2]], 20, { c: 0x24355e, p: [mid.x, top, mid.z] }); k.ball('gold', 5, { c: C.gold, p: [mid.x, top + 8, mid.z] }, 12, 8);
      // spout to one side, handle to the other
      k.tube('lacquer', [at(36, 8), at(52, 14), at(60, 30), at(72, 42)], 6, 10, 20, { c: 0xd8e4d8 }); k.torus('gold', 6.2, 0.9, 6, 20, { c: C.gold, p: at(72, 42), r: [Math.PI / 2, 0, 0] });
      k.tube('lacquer', [at(-36, 30), at(-58, 34), at(-64, 16), at(-52, 2), at(-34, 2)], 5, 10, 28, { c: 0x24355e });
      steam.push([...at(72, 46), 14]);
    }, { cast: true });
    yield;

    // steam: slow soft puffs over everything that is hot
    if (steam.length) {
      const N = Math.min(steam.length * 3, [24, 40, 60][q]), puff = herd(ctx, (k) => k.ball('cloth', 1, { c: 0xfff8ec }, 6, 4), N, 'steam');
      const up = (t) => { for (let i = 0; i < N; i++) { const [x, y, z, r] = steam[i % steam.length], u = mod(t * 0.11 + i * 0.37, 1), a = r * 0.28 * Math.sin(u * Math.PI); puff.set(i, x + Math.sin(u * 5 + i) * r * 0.3, y + 2 + u * r * 2.2, z + Math.cos(u * 4 + i) * r * 0.3, a, a * 0.75, a); } paint(puff); };
      up(0); ctx.hook({ update: up });
    }
    // the cat: curled up, asleep, breathing, the end of its tail twitching
    const { x, z, r: K } = cat, paste = track.branches.find((b) => b.id === 'paste'), pi = track.idx((paste.s0 + paste.s1) / 2), look = Math.atan2(paste.f.px[pi] - x, paste.f.pz[pi] - z);
    const body = own(ctx, 'cat', (k) => {
      catBody(k, 1);
      // tail wrapped round the front
      k.tube('cloth', TAIL.slice(0, 3), 6.4, 10, 24, { c: ORANGE }); k.ball('cloth', 6.4, { c: ORANGE, p: TAIL[0] }, 12, 8);
    }, { cast: true });
    const P = TAIL[2], rel = (p) => [p[0] - P[0], p[1] - P[1], p[2] - P[2]];
    const tip = own(ctx, 'cattail', (k) => { k.tube('cloth', TAIL.slice(2).map(rel), 6.4, 10, 20, { c: ORANGE }); k.ball('cloth', 6.5, { c: CREAM, p: rel(TAIL[4]) }, 12, 8); k.ball('cloth', 6.4, { c: ORANGE, p: [0, 0, 0] }, 12, 8); }, { cast: true });
    const head = own(ctx, 'cathead', (k) => catHead(k, 1), { cast: true });
    // and it is the first thing the start straight drives at: asleep on a chest under the round window, tail hanging
    const wx = win.x, wz = win.z, WY = win.y, WS = win.s, WL = -Math.PI / 2;
    const napper = own(ctx, 'windowcat', (k) => { catBody(k, 0); k.with(HEAD, 0.15, 1, () => catHead(k, 0)); });
    const hang = own(ctx, 'windowtail', (k) => { k.tube('cloth', [[0, 0, 0], [-2, -5, 9], [0, -17, 10], [-5, -27, 10], [3, -33, 10]], 5.6, 7, 16, { c: ORANGE }); k.ball('cloth', 6, { c: CREAM, p: [3, -33, 10] }, 8, 6); k.ball('cloth', 5.6, { c: ORANGE, p: [0, 0, 0] }, 8, 6); });
    const flick = (t) => Math.pow(Math.max(0, Math.sin(t * 1.1)), 4) * Math.sin(t * 11);
    const zz = herd(ctx, (k) => { for (const [y, rz] of [[1, 0], [0, 0.78], [-1, 0]]) k.box('lacquer', rz ? 2.8 : 2, 0.45, 0.45, { c: 0x2c3d6e, p: [0, y, 0], r: [0, 0, rz], b: 0 }); }, 6, 'zzz');
    const s = K / 60, cs = Math.cos(look), sn = Math.sin(look), H = HEAD;
    const sleep = (t) => {
      const b = Math.sin(t * 1.5), breathe = b * b * Math.sign(b);
      body.position.set(x, FLOOR, z); body.rotation.y = look; body.scale.set(s * (1 + breathe * 0.012), s * (1 + breathe * 0.055), s * (1 + breathe * 0.02)); moved(body);
      head.position.set(x + (cs * H[0] + sn * H[2]) * s, FLOOR + (H[1] + breathe * 0.7) * s, z + (-sn * H[0] + cs * H[2]) * s); head.rotation.set(0.12 - breathe * 0.02, look + 0.15, -0.22); head.scale.setScalar(s); moved(head);
      for (let i = 0; i < 3; i++) { const u = mod(t * 0.22 + i / 3, 1), a = (1.6 + u * 3.4) * Math.sin(Math.min(1, u * 1.2) * Math.PI); zz.set(i, head.position.x + u * 22 * cs, head.position.y + 24 * s + u * 34, head.position.z - u * 22 * sn, a, a, a, look, 0, Math.sin(u * 7) * 0.3); }
      tip.position.set(x + (cs * P[0] + sn * P[2]) * s, FLOOR + P[1] * s, z + (-sn * P[0] + cs * P[2]) * s); tip.rotation.set(0, look + flick(t) * 0.28, 0); tip.scale.setScalar(s); moved(tip);
      napper.position.set(wx, WY, wz); napper.rotation.y = WL; napper.scale.set(WS, WS * (1 + breathe * 0.07), WS); moved(napper);
      hang.position.set(wx - 30 * WS, WY + 5 * WS, wz - 24 * WS); hang.rotation.set(flick(t + 2) * 0.35, WL, Math.sin(t * 0.8) * 0.06); hang.scale.setScalar(WS); moved(hang);
      for (let i = 0; i < 3; i++) { const u = mod(t * 0.22 + i / 3, 1), a = (2.4 + u * 4) * Math.sin(Math.min(1, u * 1.2) * Math.PI); zz.set(i + 3, wx - 24, WY + 36 * WS + u * 36, wz + 40 * WS + u * 26, a, a, a, WL, 0, Math.sin(u * 7) * 0.3); }
      paint(zz);
    };
    sleep(0); ctx.hook({ update: sleep });
  },
};
// where the cat lies, worked out once per build: the middle of the round end of the road
let cat = { x: 0, z: 0, r: 70 };
const catSpot = (track) => {
  const m = track.marks, f = track.f, L = lanes(track), a = [f.px[m.cat0], f.pz[m.cat0]], b = [f.px[m.cat1], f.pz[m.cat1]], cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
  let best = null, score = -1e9;
  for (let x = cx - 180; x <= cx + 220; x += 10) for (let z = cz - 180; z <= cz + 140; z += 10) {
    let near = 1e9; for (const p of L) near = Math.min(near, Math.hypot(p.x - x, p.z - z) - p.w);
    const v = Math.min(near, 90) - Math.hypot(x - cx, z - cz) * 0.25; if (v > score) { score = v; best = { x, z, r: clamp(near - 14, 34, 72) }; }
  }
  return best;
};
const buildTea = teahouse.build; teahouse.build = function* (ctx) { cat = catSpot(ctx.track); yield* buildTea(ctx); };

/* ================================================================== the whale */
const whale = {
  *build(ctx) {
    const { track, root, R, q, SEA } = ctx, m = track.marks, L = lanes(track), f = track.f, o = {};
    const main = L.filter((p) => p.n === 0), back = L.filter((p) => { const s = mod(p.s, track.N); return s > m.head - 40 && s < m.fling + 20; });
    const xHead = f.px[m.head] + 112, xTail = f.px[m.fling] - 8, zc = back.reduce((a, p) => a + p.z, 0) / back.length, W = 82;
    // the back rises just under whatever road runs over it
    const roofAt = (x) => { let a = 0, w = 0; for (const p of back) { const d = p.x - x, k = Math.exp(-d * d / 500); a += p.y * k; w += k; } return w > 1e-6 ? a / w - 1.8 : 20; };
    const NU = q ? 80 : 46, NV = q ? 30 : 20, P = [], Y0 = SEA - 7;
    const near = (x, z, r) => L.filter((p) => Math.abs(p.x - x) < r && Math.abs(p.z - z) < r);
    for (let i = 0; i <= NU; i++) {
      const u = i / NU, x = lerp(xTail, xHead + 34, u), nose = x > xHead - 40 ? Math.sqrt(Math.max(0, 1 - ((x - xHead + 40) / 74) ** 2)) : 1, stock = lerp(0.3, 1, smooth(0, 0.34, u)), head = smooth(xHead - 170, xHead - 80, x), H = (Math.max(6, roofAt(Math.min(x, xHead - 20))) - Y0) * (1 + 0.18 * head), ex = lerp(2.6, 4.6, head), row = [];
      for (let j = 0; j <= NV; j++) {
        const v = (j / NV) * 2 - 1, z = zc + v * W * stock * Math.max(0.02, nose); let y = Y0 + H * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), ex)), 0.5) * lerp(0.25, 1, Math.sqrt(Math.max(0, nose)));
        // held under each lane, then let rise gently, so the road is never walled in
        for (const p of near(x, z, 46)) { if (p.n && track.branches[p.n - 1].id === 'gullet') continue; const cap = p.y - 2.6 + Math.max(0, Math.hypot(p.x - x, p.z - z) - p.w - 7) * 0.22; if (y > cap) y = cap; }
        row.push([x, y, z]);
      }
      P.push(row);
    }
    // the mouth: whatever would block the side road through the head is left open
    const gullet = track.branches.find((b) => b.id === 'gullet'), gl = L.filter((p) => gullet && p.n === gullet.n);
    const hole = (i, j) => { const c = [0, 1, 2].map((a) => (P[i][j][a] + P[i + 1][j + 1][a]) / 2); return !gl.some((p) => Math.hypot(p.x - c[0], p.z - c[2]) < p.w + 8 && c[1] > p.y - 3 && c[1] < p.y + 15); };
    own(ctx, 'whale', (k) => {
      skin(k, 'matte', P, (i, j) => { const y = (P[i][j][1] + P[i + 1][j + 1][1]) / 2; const top = SEA + 7 + 6 * smooth(xHead - 190, xHead - 90, P[i][j][0]); return y < top ? 0xf6ecd8 : y < top + 2.5 ? 0x8fb0d0 : (i * 7 + j * 3) % 17 === 0 ? 0x4c74ac : (i + j * 5) % 23 === 0 ? 0x1b2c5a : j % 5 === 0 ? 0x223a70 : 0x2b4a86; }, hole);
      // eyes, barnacles and the creases of the throat
      // the face sits on whatever the skin turned out to be: find its side at a place and height
      const side = (x, y, e) => { const i = clamp(Math.round((x - xTail) / (xHead + 34 - xTail) * NU), 0, NU); let best = P[i][e > 0 ? NV : 0]; for (let j = 0; j <= NV; j++) { const p = P[i][j]; if ((p[2] - zc) * e > 0 && p[1] >= y && Math.abs(p[2] - zc) > Math.abs(best[1] >= y ? best[2] - zc : 0)) best = p; } return best[2] + e * 1.5; };
      for (const e of [-1, 1]) {
        // one huge eye well forward, proud of the skin, so that it is seen from the road
        const ex = xHead - 8, ez = side(ex, 14, e) + e * 2;
        k.ball('lacquer', 12, { c: 0xfaf6ee, p: [ex, 16, ez], s: [1.25, 1, 0.6] }, 18, 12); k.ball('lacquer', 7.2, { c: 0x1a1624, p: [ex + 3, 15.5, ez + e * 4.6], s: [1, 1.05, 0.55] }, 14, 10); k.ball('glow', 2.3, { c: 0xffffff, p: [ex + 6, 19, ez + e * 8.4] }, 8, 6);
        k.torus('lacquer', 16.5, 3, 6, 22, { c: 0x1b2c5a, p: [ex, 19, ez + e * 0.5], arc: Math.PI, s: [1.15, 0.85, 1] });
        // the throat grooves, long dark furrows down the pale belly
        for (const y of [-1.5, 2, 5.5]) k.tube('lacquer', [-175, -130, -90, -55, -25, 0].map((d) => [xHead + d, y, side(xHead + d, y, e) - e * 0.6]), 0.9, 4, 30, { c: 0x5a6f9c });
        // a long contented mouth
        k.tube('lacquer', [[-150, 1.5], [-95, -0.5], [-50, 0], [-18, 2], [2, 8]].map(([d, y]) => [xHead + d, SEA + 9 + y, side(xHead + d, SEA + 9 + y, e)]), 1.5, 5, 30, { c: 0x1a1624 });
      }
      for (let n = 0; n < [50, 90, 140][q]; n++) {
        const i = 4 + R.int(NU - 10), j = 2 + R.int(NV - 4), p = P[i][j]; if (p[1] < SEA + 1 || !free(L, p[0], p[2], 1, p[1] - 4, p[1] + 5)) continue;
        k.cyl('matte', 1.7, 0.7, 1.4, 7, { c: n % 4 ? 0xd8d4c4 : 0xa8b0a0, p: [p[0], p[1] + 0.4, p[2]] });
      }
      // flippers lying on the water, one under the barnacle road
      for (const e of [-1, 1]) {
        const bx = f.px[m.hole0] - 40, z0 = zc + e * (W - 12), len = e > 0 ? Math.max(40, f.pz[m.fin0] - z0 - 8) : 70, F = [];
        for (let i = 0; i <= 10; i++) { const u = i / 10, w = 30 * Math.sin(Math.PI * (0.18 + u * 0.8)), cx = bx - u * 34, z = z0 + e * u * len, y = lerp(9, SEA + 1.2, smooth(0, 0.5, u)); F.push([[cx - w, y - 2, z], [cx, y + 2.2, z], [cx + w * 0.7, y - 2, z]]); }
        skin(k, 'lacquer', F, (i, j) => (i % 3 === 2 ? 0x4c74ac : j ? 0x2b4a86 : 0x1b2c5a));
      }
      // the mouth seen from the road: a great gape in the side of the head, then ribs of pink. Only where there is whale round it, never over open water.
      for (let s = gullet.s0 + 0.12 * (gullet.s1 - gullet.s0), n = 0; s < gullet.s0 + 0.84 * (gullet.s1 - gullet.s0); s += 9) {
        const i = track.idx(s), x = gullet.f.px[i], z = gullet.f.pz[i], nose = x > xHead - 40 ? Math.sqrt(Math.max(0, 1 - ((x - xHead + 40) / 74) ** 2)) : 1;
        if (Math.abs(z - zc) > W * nose + 6 || !free(main, x, z, gullet.w + 1, gullet.f.py[i] - 3, gullet.f.py[i] + 12)) continue;
        const k0 = n++, R0 = gullet.w + 3.6;
        k.on(ctx.basis(s, gullet.n * LANE, 0).clone(), () => {
          k.torus('lacquer', R0, k0 ? 1.4 : 3.2, 6, 24, { c: k0 % 2 ? 0xc85a6a : 0xe07a82, arc: Math.PI, s: [1, 1.15, 1] });
          if (!k0) { // the lips, and a row of teeth above and at the sides
            k.torus('lacquer', R0 + 4.2, 2.6, 6, 28, { c: 0x2b4a86, arc: Math.PI, s: [1.08, 1.2, 1] });
            for (let a = 0.22; a < 2.95; a += 0.3) k.cyl('lacquer', 0.1, 1.7, a > 0.9 && a < 2.25 ? 3.6 : 5.6, 6, { c: 0xfaf6ee, p: [Math.cos(a) * (R0 - 2.6), Math.sin(a) * (R0 - 2.6) * 1.15, 1.4], r: [0, 0, a - Math.PI / 2] });
          }
          if (k0 === 3) k.ball('glow', 1.3, { c: 0xffa060, p: [0, R0 + 0.4, 0] });
        });
      }
    });
    yield;

    // the tail: two broad flukes under the place where you are thrown from, slowly beating
    const a = track.at(m.fling + 16, 0, 0, {}), dir = Math.atan2(-a.tx, -a.tz);
    const tail = own(ctx, 'fluke', (k) => {
      for (const e of [-1, 1]) {
        const F = [];
        for (let i = 0; i <= 12; i++) { const u = i / 12, x = e * u * 58, chord = 30 * (1 - u * u) + 3, back2 = u * u * 30 + 12, y = 44 * Math.pow(u, 2.4); F.push([[x, y, back2 - chord * 0.5], [x, y + 3.4 * (1 - u), back2], [x, y, back2 + chord * 0.55 - (1 - u) * 8]]); }
        skin(k, 'lacquer', F, (i, j) => (j && i > 2 && i < 10 ? 0x8fb0d0 : i > 9 ? 0x1b2c5a : 0x2b4a86));
      }
      k.ball('lacquer', 1, { c: 0x2b4a86, p: [0, 0, 6], s: [12, 6, 22] }, 16, 10);
    }, { cast: true });
    const beat = (t) => { tail.position.set(a.x - a.tx * 4, a.y - 17 + Math.sin(t * 1.3) * 2.5, a.z - a.tz * 4); tail.rotation.set(Math.sin(t * 1.3) * 0.16, dir, 0, 'YXZ'); moved(tail); };
    beat(0); ctx.hook({ update: beat });

    // the spout: it goes up from the blowhole, between the two ways over it
    const h = track.marks.crest, hb = track.branches.find((b) => b.id === 'blowhole'), hi = hb ? track.idx((hb.s0 + hb.s1) / 2) : h, bx = (f.px[h] + hb.f.px[hi]) / 2, bz = (f.pz[h] + hb.f.pz[hi]) / 2, by = Math.min(f.py[h], hb.f.py[hi]) - 4;
    own(ctx, 'blowhole', (k) => { k.torus('lacquer', 6, 2.2, 8, 24, { c: 0x1b2c5a, p: [bx, by, bz], r: [Math.PI / 2, 0, 0] }); k.disc('matte', 5.4, 20, { c: 0x16233c, p: [bx, by + 0.6, bz], r: [-Math.PI / 2, 0, 0] }); });
    const N = [40, 70, 110][q], drop = herd(ctx, (k) => k.ball('lacquer', 1, { c: 0xe4f4ff }, 6, 5), N, 'spout');
    const spout = (t) => {
      for (let i = 0; i < N; i++) { const u = mod(t * 0.55 + i * 0.618, 1), a2 = i * 2.4, out = u * u * (8 + (i % 5) * 2.6), y = by + 4 * 60 * u * (1 - u * 0.55) * (0.75 + (i % 7) * 0.05), s = (0.7 + (i % 4) * 0.35) * (1 - u * 0.6) * (0.75 + 0.25 * Math.sin(t * 0.9)); drop.set(i, bx + Math.cos(a2) * out, y, bz + Math.sin(a2) * out, s * (0.9 + 3 * smooth(by + 25, by + 90, y))); }
      paint(drop);
    };
    spout(0); ctx.hook({ update: spout });
    yield;

    // little islands of rock with a pine on top, boats, and gulls over the back
    const box = boxOf(L);
    own(ctx, 'stacks', (k) => {
      for (let i = 0, got = 0; i < 300 && got < 16; i++) {
        const x = R.range(box[0] - 160, box[1] + 160), z = R.range(box[2] - 160, box[3] + 160), r = R.range(6, 15); if (!free(L, x, z, r + 14) || (Math.abs(z - zc) < W + 30 && x > xTail - 90 && x < xHead + 50)) continue; got++;
        const top = r * R.range(0.8, 1.6);
        k.blob('matte', r, got, 2, { c: 0x6a6472, g: 0xb0a89a, moss: true, amp: 0.3, p: [x, SEA + top * 0.3, z], s: [1, top / r, 1] });
        const y = SEA + top * 1.15; k.cyl('matte', 0.9, 0.6, 7, 6, { c: C.woodD, p: [x, y + 2.5, z] });
        for (let j = 0; j < 3; j++) k.blob('matte', 6 - j * 1.5, got * 3 + j, 1, { c: j % 2 ? C.pineL : C.pine, p: [x + j - 1, y + 6 + j * 2.6, z], s: [1.2, 0.42, 1.2], soft: true });
      }
    });
    for (let i = 0, got = 0; i < 200 && got < [6, 12, 18][q]; i++) { const s = R.int(track.N), sd = R() < 0.5 ? -1 : 1, p = track.at(s, sd * R.range(30, 130), 0, o); if (!free(L, p.x, p.z, 16) || (Math.abs(p.z - zc) < W + 14 && p.x > xTail - 90 && p.x < xHead + 40)) continue; got++; ctx.put('boat', p.x, SEA - 0.4, p.z, R() * 6, R.range(1, 1.8), R.pick([C.cream, 0xffd2c4, 0xf4c860])); }
    const G = [10, 18, 26][q], gulls = herd(ctx, (k) => { k.ball('matte', 0.5, { c: 0xfaf6ee, s: [0.8, 0.7, 2] }, 6, 4); for (const e of [-1, 1]) k.box('matte', 2.6, 0.14, 0.9, { c: 0xfaf6ee, p: [e * 1.4, 0.3, 0], r: [0, 0, e * 0.25], b: 0 }); }, G, 'gulls');
    const wheel = (t) => { for (let i = 0; i < G; i++) { const a2 = t * (0.12 + (i % 4) * 0.02) + i * 2.1, r = 50 + (i * 37) % 110; gulls.set(i, f.px[m.crest] + Math.cos(a2) * r, 82 + (i % 5) * 6 + Math.sin(t + i) * 2, zc + Math.sin(a2) * r * 0.7, 1.6, 1.6 * (1 + Math.sin(t * 6 + i) * 0.4), 1.6, Math.atan2(-Math.sin(a2), Math.cos(a2) * 0.7)); } paint(gulls); };
    wheel(0); ctx.hook({ update: wheel });

    breaching(ctx);
  },
};

/* a whole whale that leaps beside the road: one mesh drawn twice, and its white water */
const BL = 50; // nose at +z
function breachBody(k) {
  const PROF = [[0, 0.9], [0.1, 1.5], [0.25, 3.6], [0.42, 6.6], [0.6, 8.6], [0.76, 8.9], [0.88, 7.6], [0.95, 5.6], [0.985, 3.6], [1, 0.3]];
  const rad = (u) => { let i = 1; while (i < PROF.length - 1 && PROF[i][0] < u) i++; const a = PROF[i - 1], b = PROF[i]; return lerp(a[1], b[1], clamp((u - a[0]) / (b[0] - a[0]), 0, 1)); };
  const at = (u, a, out = 0) => [Math.cos(a) * (rad(u) + out), Math.sin(a) * (rad(u) * 0.94 + out), (u - 0.55) * BL];
  const NU = 30, NV = 36, P = [];
  for (let i = 0; i <= NU; i++) { const u = Math.sin((i / NU) * Math.PI / 2) * 0.5 + (i / NU) * 0.5, row = []; for (let j = 0; j <= NV; j++) row.push(at(u, (j / NV) * TAU - Math.PI / 2)); P.push(row); }
  // cream belly with grooves, deep blue back; j = 0 is the keel
  skin(k, 'lacquer', P, (i, j) => { const a = ((j + 0.5) / NV) * TAU - Math.PI / 2, y = Math.sin(a), u = (P[i][0][2] / BL) + 0.55, edge = lerp(-0.75, -0.02, smooth(0.12, 0.6, u)); return y < edge ? (u > 0.34 && u < 0.92 && j % 2 ? 0xc9a98a : 0xfff0d2) : y > 0.86 ? 0x173a80 : 0x2160b8; });
  for (const e of [-1, 1]) {
    const A = (a) => (e > 0 ? a : Math.PI - a);
    // eye, eyebrow and a long smile
    const ep = at(0.83, A(0.2), 0.1);
    k.ball('lacquer', 2.3, { c: 0xffffff, p: ep, s: [0.6, 1, 1] }, 12, 9); k.ball('lacquer', 1.35, { c: 0x120e1c, p: [ep[0] + e * 1.05, ep[1], ep[2] + 0.45] }, 10, 8); k.ball('glow', 0.42, { c: 0xffffff, p: [ep[0] + e * 2.3, ep[1] + 0.6, ep[2] + 0.9] }, 6, 5);
    k.tube('lacquer', [[0.64, 0.14], [0.68, -0.08], [0.76, -0.19], [0.86, -0.16], [0.94, -0.1], [0.99, -0.02]].map(([u, a]) => at(u, A(a), 0.15)), 0.5, 5, 24, { c: 0x120e1c });
    // long side fin, swept back and down
    const F = [];
    for (let i = 0; i <= 8; i++) { const v = i / 8, r = at(0.66, A(-0.5), -1), x = r[0] + e * v * 12, y = r[1] - v * 6, z = r[2] - v * v * 9, c = 3.4 * Math.sin(Math.PI * (0.2 + v * 0.78)); F.push([[x, y, z + c], [x, y + 0.9 * (1 - v), z], [x, y, z - c]]); }
    skin(k, 'lacquer', F, (i, j) => (i > 5 ? 0xfff0d2 : j ? 0x2160b8 : 0x173a80));
    // broad flukes with a notch between them
    const T = [];
    for (let i = 0; i <= 10; i++) { const v = i / 10, x = e * v * 15, y = v * v * 4, lead = -26.5 - 7 * v * v, trail = -32 - 4.5 * Math.sin(v * Math.PI * 0.75) - 3 * v; T.push([[x, y, lead], [x, y + (1 - v), (lead + trail) / 2], [x, y, v === 1 ? lead : trail]]); }
    skin(k, 'lacquer', T, (i, j) => (j ? 0x173a80 : 0x2160b8));
  }
}
function breaching(ctx) {
  const { track, SEA } = ctx, PER = 9, DUR = 4.4;
  // ahead of the start line at once, and ahead of 330 m when the carts get there (4 to 9 s), to the left, swimming across the view
  const spot = [[20, 150, 35, 0], [330, 150, 45, 4.4]].map(([s, ahead, left, t0]) => {
    const p = track.at(s, 0, 0, {}), l = Math.hypot(p.tx, p.tz), fx = p.tx / l, fz = p.tz / l, dx = -fz * 0.8 - fx * 0.6, dz = fx * 0.8 - fz * 0.6; // this heading keeps the whole leap off Barnacle Row
    return { x: p.x + fx * ahead + fz * left, z: p.z + fz * ahead - fx * left, dx, dz, yaw: Math.atan2(dx, dz), t0 };
  });
  const body = herd(ctx, breachBody, 2, 'breacher'), DROPS = 34, PADS = 14, JET = 16, EACH = 2 * (DROPS + PADS) + JET;
  const foam = herd(ctx, (k) => k.ball('lacquer', 1, { c: 0xf4fcff }, 7, 5), 2 * EACH, 'breach foam');
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), one = new THREE.Vector3(1.2, 1.2, 1.2), hole = new THREE.Vector3();
  const leap = (t) => {
    let n = 0;
    spot.forEach((w, k) => {
      const age = mod(t - w.t0, PER), u = age / DUR, up = u < 1;
      pos.set(w.x + w.dx * (u - 0.5) * 50, up ? SEA - 16 + 184 * u * (1 - u) : SEA - 90, w.z + w.dz * (u - 0.5) * 50);
      M.compose(pos, Q.setFromEuler(E.set(lerp(-0.95, 0.95, clamp(u, 0, 1)), w.yaw, -0.28)), one); body.setMatrixAt(k, M);
      // where it leaves and where it comes back down
      [[0.14, -1], [0.84, 1]].forEach(([at, side]) => {
        const since = age - at * DUR, live = since > -0.25 && since < 3, q = Math.max(0, since), sx = w.x + w.dx * side * 19, sz = w.z + w.dz * side * 19;
        for (let i = 0; i < DROPS; i++) { const a = i * 2.4, v = 0.5 + (i % 7) / 9, r = 4 + q * 7 * v, h = (15 + (i % 5) * 4) * q * v - 9 * q * q, s = live && h > -2 ? (0.6 + (i % 4) * 0.35) * (1 - q / 3.2) : 0; foam.set(n++, sx + Math.cos(a) * r, SEA + Math.max(0, h), sz + Math.sin(a) * r, s, s * 1.3, s); }
        for (let i = 0; i < PADS; i++) { const a = (i / PADS) * TAU, r = 7 + q * 5 + (i % 3), s = live ? (3.6 + (i % 3)) * (1 - q / 3.4) : 0; foam.set(n++, sx + Math.cos(a) * r, SEA + 0.2, sz + Math.sin(a) * r, s, s * 0.3, s); }
      });
      // the spout, straight up from the top of the head
      hole.set(0, 7.6, 13).applyMatrix4(M);
      for (let i = 0; i < JET; i++) { const v = mod(t * 1.1 + i / JET, 1), e = i % 2 ? 1 : -1, s = up && u > 0.12 && u < 0.8 ? 0.6 + v * 1.5 : 0, out = v * v * 6 * e; foam.set(n++, hole.x + w.dx * out, hole.y + v * 15 - v * v * 5, hole.z + w.dz * out, s); }
    });
    paint(body); paint(foam);
  };
  leap(0); ctx.hook({ update: leap });
}

/* ================================================================== the drums */
// one taiko of radius 1 whose skin is at y = 0; the body hangs below
function taiko(k, seg) {
  const body = [[0, -1.12], [0.8, -1.12], [0.92, -1.0], [1.06, -0.62], [1.05, -0.42], [0.92, -0.06], [0.86, -0.02]];
  k.lathe('lacquer', body, seg, { c: 0xc8221a, crease: 1.2 });
  k.disc('matte', 0.9, seg, { c: 0xf0dcb0, r: [-Math.PI / 2, 0, 0] });
  k.torus('lacquer', 0.9, 0.045, 5, seg, { c: C.black, p: [0, 0, 0], r: [Math.PI / 2, 0, 0] });
  k.torus('gold', 1.07, 0.035, 4, seg, { c: C.gold, p: [0, -0.52, 0], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < seg; i += 2) { const a = (i / seg) * TAU; k.poly('gold', 5, 0.05, { c: C.gold, p: [Math.cos(a) * 0.96, -0.13, Math.sin(a) * 0.96] }); }
  // the three commas, painted on the skin
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; k.disc('matte', 0.17, 12, { c: 0x2c3d6e, p: [Math.cos(a) * 0.2, 0.004 + i * 0.001, Math.sin(a) * 0.2], r: [-Math.PI / 2, 0, 0] }); k.torus('matte', 0.3, 0.035, 3, 8, { c: 0x2c3d6e, p: [0, 0.006, 0], r: [-Math.PI / 2, 0, a], arc: 1.5 }); }
}
// a giant taiko of radius 1 standing on its side, skin towards +z
function odaiko(k, seg) {
  const side = [Math.PI / 2, 0, 0];
  k.lathe('lacquer', [[0.86, -0.7], [1.02, -0.4], [1.08, 0], [1.02, 0.4], [0.86, 0.7]], seg, { c: 0xd21f14, r: side, crease: 1.2 });
  for (const e of [-1, 1]) {
    k.disc('matte', 0.87, seg, { c: 0xffe6b0, p: [0, 0, e * 0.7], r: [0, e > 0 ? 0 : Math.PI, 0] });
    k.torus('gold', 0.89, 0.075, 6, seg, { c: C.gold, p: [0, 0, e * 0.7] });
    k.torus('gold', 1.04, 0.04, 4, seg, { c: C.gold, p: [0, 0, e * 0.34] });
    for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU; k.ball('gold', 0.05, { c: C.gold, p: [Math.cos(a) * 0.99, Math.sin(a) * 0.99, e * 0.55] }, 4, 3); }
  }
  k.torus('lacquer', 0.6, 0.035, 4, seg, { c: 0xd21f14, p: [0, 0, 0.71] });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU, c = i ? 0x241a52 : 0xd21f14; k.disc('matte', 0.18, 14, { c, p: [Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0.72 + i * 0.002] }); k.torus('matte', 0.34, 0.06, 3, 10, { c, p: [0, 0, 0.715], r: [0, 0, a], arc: 1.6 }); }
  // a crown of gilt flames round the top and sides
  for (let j = 0; j < 16; j++) { const a = (j / 16) * TAU; if (Math.sin(a) < -0.6) continue; const h = j % 2 ? 0.34 : 0.55, d = 1.08 + h / 2; k.cyl('gold', 0.01, 0.13, h, 4, { c: C.gold, p: [Math.cos(a) * d, Math.sin(a) * d, 0], r: [0, 0, a - Math.PI / 2] }); }
}
// storm clouds with a warm gilt edge
const cloudMat = () => new THREE.ShaderMaterial({
  uniforms: { low: { value: new THREE.Color(0x180f45) }, high: { value: new THREE.Color(0x5b35a8) }, edge: { value: new THREE.Color(0xffb84a) }, flash: { value: 0 } },
  vertexShader: `varying vec3 vN, vV;
void main(){ vec4 w = vec4(position, 1.); vec3 n = normal;
#ifdef USE_INSTANCING
  w = instanceMatrix * w; mat3 m = mat3(instanceMatrix); n /= vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])); n = m * n;
#endif
  w = modelMatrix * w; vN = normalize(mat3(modelMatrix) * n); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 low, high, edge; uniform float flash; varying vec3 vN, vV;
void main(){ vec3 n = normalize(vN); float d = length(vV), f = 1. - abs(dot(n, vV / d));
  vec3 c = mix(low, high, smoothstep(-.5, .9, n.y));
  c += edge * pow(f, 2.6) * smoothstep(-.35, .5, n.y) * .85 + vec3(.35, .12, .4) * pow(f, 1.5) * .3 + vec3(.3, .35, .8) * flash * (.15 + f * .3);
  c = mix(c, vec3(.045, .022, .14), smoothstep(150., 800., d) * .7);
  gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
});
// the sky of this road only: indigo and violet, with gold where the clouds catch light
function thunderSky(root) {
  const set = (u, o) => { for (const n in o) u[n]?.value.set(o[n]); };
  const dome = root.getObjectByName('sky'), bank = root.getObjectByName('cloudBank');
  if (dome) {
    const m = dome.material;
    set(m.uniforms, { g0: 0xc0628c, g1: 0xffb765, g2: 0x6c3d9e, g3: 0x2e1f72, g4: 0x140f40, warmC: 0xffb24a, haloC: 0xffa850, wispC: 0x8a58c0, uAirA: 0x4c3488, uAirB: 0x8c5a9a, uAirG: 0xa86030 });
    m.fragmentShader = m.fragmentShader.replace('vec3 cc = cl.rgb', 'float lum = dot(cl.rgb, vec3(.3, .55, .15)) / max(cl.a, .001); vec3 tint = mix(vec3(.018, .009, .075), vec3(.13, .055, .32), smoothstep(.06, .24, lum)); tint = mix(tint, vec3(1., .52, .14), smoothstep(.24, .46, lum)); vec3 cc = tint * cl.a');
  }
  if (bank) set(bank.material.uniforms, { litC: 0xe89a58, topC: 0x5a389c, underC: 0x1c1250, sunC: 0xffb050 });
}
const drums = {
  *build(ctx) {
    const { track, R, q, SEA } = ctx, m = track.marks, L = lanes(track), f = track.f, o = {};
    thunderSky(ctx.root);
    // a thin gilt line outside both kerbs, so the road parts clearly from the cloud
    const gilt = (k) => {
      for (let s = 0; s < track.N; s += 6) for (const e of [-1, 1]) {
        const i = track.idx(s), j = track.idx(s + 6); if (!f.floor[i] || !f.floor[j] || f.curl[i] > 0.001) continue;
        const at = (n, q2) => { const p = track.at(n, e * ((e < 0 ? f.wl[q2] : f.wr[q2]) + 1.1), 0.25, {}); return [p.x, p.y, p.z]; };
        const P = at(s, i), Q = at(s + 6, j);
        if (L.some((l) => l.n && Math.abs(l.y - P[1]) < 3 && Math.hypot(l.x - P[0], l.z - P[2]) < l.w + 0.5)) continue;
        k.beam('glow', P, Q, 0.42, { c: 0xffb832 });
      }
    };
    // giant taiko beside the road: the stars of the show
    const giants = [], at0 = {};
    for (const [s, e, r] of [[95, -1, 15], [150, 1, 17], [262, -1, 14], [370, 1, 15], ...Array.from({ length: 14 }, (_, i) => [500 + i * 128, i % 2 ? 1 : -1, 13 + (i % 3) * 2])]) {
      for (const far of [0, 10, 22, 36]) {
        const i = track.idx(s), p = track.at(s, e * (f.w[i] + r + (s < 200 ? 18 : 7) + far), 0, at0);
        if (!free(L, p.x, p.z, r * 1.25) || giants.some((g) => Math.hypot(g[0] - p.x, g[2] - p.z) < g[3] + r + 4)) continue;
        // the skin looks back at the driver and a little in towards the road
        giants.push([p.x, p.y + r * 0.95, p.z, r, Math.atan2(-p.tx - e * p.rx * 0.6, -p.tz - e * p.rz * 0.6)]); break;
      }
    }
    // and two that hang right over the road, dead ahead of whoever comes
    for (const [s, up, r] of [[165, 26, 14], [640, 30, 14]]) { const p = track.at(s, 0, 0, at0); giants.push([p.x, p.y + up, p.z, r, Math.atan2(-p.tx, -p.tz), true]); }
    const big = herd(ctx, (k) => odaiko(k, q ? 20 : 14), giants.length, 'odaiko'); big.castShadow = false;
    const boom = (t) => { for (let i = 0; i < giants.length; i++) { const [x, y, z, r, a] = giants[i], u = mod(t * 0.9 + i * 0.37, 1.4), k = u < 0.25 ? 1 + Math.sin((u / 0.25) * Math.PI) * 0.06 : 1; big.set(i, x, y, z, r * k, r * k, r, a); } paint(big); };
    boom(0); ctx.hook({ update: boom });
    // rows of drums under every road
    const list = [];
    const under = (lane, s, x, y, z, r) => { for (const p of L) { if (p.y > y - 1.4 || p.y < y - r * 1.4) continue; if (p.n === lane && Math.abs(mod(p.s - s + 500, track.N) - 500) < 70) continue; if (Math.hypot(p.x - x, p.z - z) < r + p.w) return false; } return true; };
    for (const [lane, a, b] of [[0, 0, track.N], ...track.branches.map((br) => [br.n, br.s0 + 40, br.s1 - 40])]) {
      const F = track.fs[lane], step = lane ? 30 : 44;
      for (let s = a + 8; s < b; s += step) {
        const i = track.idx(s), w = lane ? F.wl[i] : F.w[i], r = w + (lane ? 4 : 7);
        if (!F.floor[i] || !F.floor[track.idx(s - r * 0.8)] || !F.floor[track.idx(s + r * 0.8)]) continue;
        const x = F.px[i], z = F.pz[i], y = F.py[i] - 1.95 - Math.abs(F.ty[i]) * r;
        if (!under(lane, mod(s, track.N), x, y, z, r)) continue;
        list.push([x, y, z, r, R() * TAU]);
      }
    }
    // a big one far below every jump, for the faint of heart
    for (const z of track.zone('gap')) { const p = track.at((z.s0 + z.s1) / 2, 0, 0, o); list.push([p.x, p.y - 17, p.z, 22, 0]); }
    const drum = herd(ctx, (k) => taiko(k, q ? 16 : 12), list.length, 'drums');
    drum.castShadow = false;
    const thump = (t) => { for (let i = 0; i < list.length; i++) { const [x, y, z, r, a] = list[i], u = mod(t * 0.9 + i * 0.29, 2), hit = u < 0.3 ? Math.sin((u / 0.3) * Math.PI) : 0; drum.set(i, x, y - hit * 0.5, z, r * (1 + hit * 0.025), r, r * (1 + hit * 0.025), a); } paint(drum); };
    thump(0); ctx.hook({ update: thump });
    yield;

    // the great ring of little drums, which the road goes through, twice as tall as anything
    const ring = (s, R0, n, extra) => own(ctx, 'ring' + s, (k) => {
      extra?.(k);
      const i = track.idx(s), p = track.at(s, 0, 0, {}), ry = Math.atan2(p.tx, p.tz), cy = f.py[i] + R0 * 0.55;
      k.with([p.x, cy, p.z], ry, 1, () => {
        k.torus('lacquer', R0, 2.6, 8, 56, { c: 0xc23a2a }); k.torus('gold', R0 + 4, 0.8, 5, 56, { c: C.gold }); k.torus('lacquer', R0 - 4, 0.6, 5, 56, { c: C.black });
        for (let j = 0; j < n; j++) { const a = (j / n) * TAU + 0.26; if (Math.sin(a) < -0.45) continue; k.with([Math.cos(a) * R0, Math.sin(a) * R0, 0], 0, 1, () => { k.cyl('lacquer', 6.6, 6.6, 6, 18, { c: 0x2c3d6e, r: [Math.PI / 2, 0, 0], smooth: true }); for (const e of [-1, 1]) { k.disc('matte', 6, 18, { c: 0xf0dcb0, p: [0, 0, e * 3.1], r: [0, e > 0 ? 0 : Math.PI, 0] }); k.torus('gold', 6.2, 0.5, 4, 20, { c: C.gold, p: [0, 0, e * 3] }); for (let c = 0; c < 3; c++) k.disc('matte', 1.5, 10, { c: c ? 0x2c3d6e : 0xc23a2a, p: [Math.cos(c / 3 * TAU) * 2.2, Math.sin(c / 3 * TAU) * 2.2, e * 3.2], r: [0, e > 0 ? 0 : Math.PI, 0] }); } }); }
        // flames of gilt round the outside
        for (let j = 0; j < 24; j++) { const a = (j / 24) * TAU; if (Math.sin(a) < -0.5) continue; k.cyl('gold', 2.4, 0.1, 9 + (j % 3) * 3, 4, { c: C.gold, p: [Math.cos(a) * (R0 + 10), Math.sin(a) * (R0 + 10), 0], r: [0, 0, a - Math.PI / 2] }); }
      });
    }, { cast: true });
    ring(m.tip - 26, 34, 10, gilt); ring(m.kink - 100, 27, 8); ring(m.west0 + 40, 27, 8);
    // two sticks as long as ships beat the air beside the first ring
    const p = track.at(m.tip - 26, 0, 0, {}), ry = Math.atan2(p.tx, p.tz);
    const sticks = herd(ctx, (k) => { k.cyl('matte', 2.4, 3.6, 62, 10, { c: C.woodL, p: [0, 31, 0], smooth: true }); k.ball('cloth', 7, { c: 0xf2e6cc, p: [0, 64, 0] }, 14, 10); k.torus('lacquer', 3.4, 1, 5, 16, { c: C.verm, p: [0, 8, 0], r: [Math.PI / 2, 0, 0] }); }, 2, 'sticks');
    const beat = (t) => { for (let n = 0; n < 2; n++) { const e = n * 2 - 1, u = mod(t * 0.62 + (e > 0 ? 0.5 : 0), 1), swing = u < 0.75 ? smooth(0, 0.75, u) : 1 - (u - 0.75) / 0.25; sticks.set(n, p.x + p.rx * e * 68, p.y - 14, p.z + p.rz * e * 68, 1, 1, 1, ry, 0, e * (1.05 - swing * 0.9)); } paint(sticks); };
    beat(0); ctx.hook({ update: beat });
    yield;

    // storm clouds: dark heaps far below and dark heaps off to the side
    const box = boxOf(L), puffs = [];
    for (let i = 0; i < 900 && puffs.length < [36, 60, 84][q]; i++) {
      const x = R.range(box[0] - 260, box[1] + 260), z = R.range(box[2] - 260, box[3] + 260), side = i % 4 === 0, r = side ? R.range(18, 34) : R.range(26, 55), y = side ? R.range(20, 90) : R.range(SEA - 4, SEA + 30);
      if (side ? !free(L, x, z, r * 1.9, y - r, y + r) : !free(L, x, z, r, y - r, y + r * 0.6)) continue;
      if (giants.some((g) => Math.hypot(g[0] - x, g[2] - z) < g[3] + r && Math.abs(g[1] - y) < g[3] + r * 0.5)) continue;
      puffs.push([x, y, z, r, R() * TAU]);
    }
    // each giant rides its own small cloud
    for (const [x, y, z, r, a, over] of giants) if (!over) puffs.push([x, y - r * 1.2, z, r * 0.85, a]);
    const balls = [[0, 0.1, 0, 1, 0.55, 0.85], [0.9, -0.1, 0.2, 0.7, 0.4, 0.65], [-0.85, -0.12, -0.1, 0.75, 0.42, 0.6], [0.25, 0.35, -0.3, 0.65, 0.45, 0.55], [-0.3, -0.05, 0.6, 0.6, 0.38, 0.55]];
    const cloud = herd(ctx, (k) => { for (const [x, y, z, sx, sy, sz] of balls) k.ball('cloth', 1, { p: [x, y, z], s: [sx, sy, sz] }, q ? 10 : 8, q ? 7 : 6); }, puffs.length, 'stormclouds');
    cloud.material = cloudMat();
    const drift = (t) => { for (let i = 0; i < puffs.length; i++) { const [x, y, z, r, a] = puffs[i]; cloud.set(i, x + Math.sin(t * 0.07 + a) * 7, y + Math.sin(t * 0.2 + a * 3) * 2, z, r, r, r, a); } paint(cloud); };
    drift(0); ctx.hook({ update: drift });
    // lightning: jagged gilt strokes with a violet fork, somewhere else each time
    const bolt = own(ctx, 'bolt', (k) => {
      const stroke = (P, w, c) => { for (let i = 0; i < P.length - 1; i++) k.beam('glow', [P[i][0], P[i][1], 0], [P[i + 1][0], P[i + 1][1], 0], w * (1 - i * 0.13), { c }); };
      stroke([[0, 0], [-6, -18], [2, -22], [-8, -46], [3, -40], [-2, -72]], 3.2, 0xfff2a0);
      stroke([[2, -22], [13, -34], [9, -38], [18, -56]], 1.6, 0xd0a8ff);
    });
    const flash = (t) => { const P = 1.7, n = Math.floor(t / P), u = t - n * P, c = giants[mod(n * 5, Math.max(1, giants.length))] || [0, 40, 0, 14], on = u < 0.2 || (u > 0.27 && u < 0.42); bolt.visible = on; cloud.material.uniforms.flash.value = on ? 0.6 : 0; bolt.position.set(c[0], c[1] + 80, c[2] + 6); bolt.rotation.y = c[4] || 0; bolt.scale.setScalar(1.15); moved(bolt); };
    flash(0); ctx.hook({ update: flash });
  },
};

/* ================================================================== the great wave */
const BLUES = [0x153a6c, 0x1d4c86, 0x2b66a0, 0x1a4278, 0x5a92bc, 0x1d4c86];
const FOAM = 0xf4fbff, FOAMB = 0xd4f0f6;
// colour up the back of the wave and down the inside of the curl, deep blue to teal to foam
const BACK = [0x071b4a, 0x08245c, 0x0a2f6e, 0x0b3d80, 0x0c4e8e, 0x0d6298, 0x0f789e, 0x17909f, 0x3cb0ae];
const UNDER = [0x3aa8ac, 0x178a9c, 0x0f7090, 0x0c5884, 0x0a4474, 0x093464, 0x082856, 0x071f4a];
// one slice of a wave, [sideways toward its side, height over the road]; point `lip` is where the foam starts
const HERO = { pts: [[68, -14], [52, 3], [39, 19], [26, 31], [8, 38], [-8, 36], [-20, 29], [-23, 21], [-17, 18], [-10, 23], [3, 27], [19, 24], [28, 13], [32, -14]], lip: 6 };
const CURL = { pts: [[74, -14], [52, 6], [36, 25], [18, 38], [0, 38], [-14, 31], [-23, 20], [-22, 13], [-17, 17], [-10, 23], [4, 25], [15, 21], [21, 11], [24, -14]], lip: 6 };
// a finger of foam: a tube that thins to a point and hooks back under
function claw(k, pts, r, q, both) {
  const C3 = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg = q ? 10 : 6, sides = 5, g = new THREE.TubeGeometry(C3, seg, r, sides, false), P = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { C3.getPointAt(i / seg, c); const t = both ? 0.08 + 0.92 * Math.sin(Math.PI * i / seg) : 1 - 0.94 * (i / seg) ** 1.3; for (let j = 0; j <= sides; j++) { const n = i * (sides + 1) + j; P.setXYZ(n, c.x + (P.getX(n) - c.x) * t, c.y + (P.getY(n) - c.y) * t, c.z + (P.getZ(n) - c.z) * t); } }
  k.add('lacquer', g, { c: FOAM, wear: 0.03 });
}
function breaker(ctx, L, crest, { s0, s1, side, shape, NU, name, step }) {
  const { track, R, q, SEA } = ctx, SUB = q ? 3 : 2, NP = shape.pts.length, NV = (NP - 1) * SUB, lipJ = shape.lip * SUB;
  const near = L.filter((p) => p.n !== 0 || (mod(p.s, track.N) > s0 - 80 && mod(p.s, track.N) < s1 + 80));
  const C2 = new THREE.SplineCurve(shape.pts.map(([a, b]) => new THREE.Vector2(a, b))), prof = Array.from({ length: NV + 1 }, (_, j) => C2.getPoint(j / NV)), P = [], lip = [], v2 = prof.map((v) => [v.x, v.y]);
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, s = lerp(s0, s1, u), env = smooth(0, 0.16, u) * (1 - smooth(0.86, 1, u)), tall = 1 + 0.24 * Math.sin(u * Math.PI) + 0.07 * Math.sin(u * 31), p = track.at(s, 0, 0, {}), row = [];
    v2.forEach(([a, b], j) => {
      const inside = j >= lipJ + SUB, h = lerp(SEA - p.y - 3, b < -6 ? SEA - p.y - 3 : b * (inside ? 1 : tall), env), off = lerp(a * 0.6 + Math.sign(a) * 12, a, env) * side;
      const x = p.x + p.rx * off, z = p.z + p.rz * off; let y = p.y + h;
      for (const l of near) if (Math.abs(l.x - x) < 26 && Math.abs(l.z - z) < 26) { const br = l.n && crest && l.n === crest.n; if (Math.hypot(l.x - x, l.z - z) < (br ? l.w + 5 : Math.min(l.w, 14) + 2) && y > l.y - 2.4 && y < l.y + (br ? 40 : 9)) y = Math.min(y, br ? l.y - 2.4 : SEA - 3); }
      row.push([x, y, z]);
    });
    P.push(row); if (env > 0.55) lip.push({ a: row[lipJ], b: row[lipJ + SUB], p, env });
  }
  shell(ctx, P, name, { s0, s1, NV, lipJ, SUB });
  own(ctx, name + 'lines', (k) => {
    // foam streaks that run up the back and round under the curl, the lines a woodcut would give it
    // a point of the skin between two rows
    const on = (fi, j) => { const i = Math.max(0, Math.min(NU - 1, Math.floor(fi))), t = clamp(fi - i, 0, 1), a = P[i][j], b = P[i + 1][j]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
    const gap = Math.max(2, Math.round((q ? 9 : 18) / ((s1 - s0) / NU)));
    for (let i = 3, n = 0; i < NU - 3; i += gap, n++) {
      const from = Math.floor(R.range(1.2, 4) * SUB), sway = R.range(3, 7) / ((s1 - s0) / NU);
      for (const [j0, j1] of [[from, lipJ], [lipJ + SUB, Math.floor(R.range(8.5, 12) * SUB)]]) {
        if (j1 - j0 < 3) continue;
        const pts = []; for (let j = j0; j <= j1; j += 2) { const t = (j - j0) / (j1 - j0); pts.push(on(i + sway * (t * t + 0.35 * Math.sin(t * 5 + n)), j)); }
        if (pts.length > 2) claw(k, pts, n % 2 ? 0.75 : 0.45, q, true);
      }
    }
    // a collar of foam where the skirts go into the sea
    for (let i = 1; i < NU; i += Math.max(1, Math.round(4.5 / ((s1 - s0) / NU)))) {
      for (const way of [1, -1]) {
        let j = way > 0 ? 0 : NV; while (j + way >= 0 && j + way <= NV && P[i][j + way][1] < SEA) j += way;
        const a = P[i][j], b = P[i][j + way]; if (!b || a[1] >= SEA || b[1] < SEA) continue;
        const t = (SEA - a[1]) / (b[1] - a[1]), x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t);
        if (free(L, x, z, 1, SEA - 2, SEA + 4)) k.blob('lacquer', R.range(2, 3.8), i + j, 1, { c: FOAM, g: 0xbfe6f0, amp: 0.55, p: [x, SEA, z], s: [1.2, 0.55, 1.2] });
      }
    }
  }, { cast: false });
  // hooked fingers of foam hanging off the lip, heaped foam along the top, spray stopped in mid air
  own(ctx, name + 'foam', (k) => {
    // the two open ends: a thick rim of foam with claws reaching round and in, so the mouth reads from far off
    for (const [i, way] of [[Math.ceil(NU * 0.12), -1], [Math.floor(NU * 0.88), 1]]) {
      const row = P[i], p = track.at(lerp(s0, s1, i / NU), 0, 0, {}), high = (v) => v[1] > p.y + 11;
      const rim = row.filter((v, j) => j >= 2 * SUB && high(v)); if (rim.length < 4) continue;
      claw(k, rim.filter((_, n) => n % 2 === 0).reverse(), 2.8, q);
      for (let j = 2 * SUB, n = 0; j <= NV - SUB; j++, n++) {
        const v = row[j]; if (!high(v)) continue;
        // ragged heaps all along the edge
        k.blob('lacquer', R.range(2.2, 4.6), j + i, 1, { c: FOAM, g: 0xcdeef4, amp: 0.7, p: [v[0] + p.tx * way * R.range(0, 2), v[1] + R.range(-1, 1), v[2] + p.tz * way * R.range(0, 2)] });
        if (j % (q ? 3 : 4)) continue;
        // claws reaching toward the middle of the arch
        const cx = p.x + p.rx * side * 6, cy = p.y + 14, cz = p.z + p.rz * side * 6, dx = cx - v[0], dy = cy - v[1], dz = cz - v[2], d = Math.hypot(dx, dy, dz) || 1, len = R.range(10, 15) * (j % 2 ? 0.65 : 1);
        const at = (o, f, dn) => [v[0] + (dx / d) * o + p.tx * way * f, v[1] + (dy / d) * o - dn, v[2] + (dz / d) * o + p.tz * way * f];
        claw(k, [at(-0.5, 0, 0), at(len * 0.45, len * 0.35, -len * 0.12), at(len * 0.85, len * 0.45, len * 0.15), at(len * 0.82, len * 0.42, len * 0.55), at(len * 0.55, len * 0.3, len * 0.48)], R.range(2, 2.9), q);
      }
    }
    for (let i = 1; i < lip.length - 1; i += step) {
      const { a, b, p, env } = lip[i], ox = -p.rx * side, oz = -p.rz * side;
      const bx = (a[0] + b[0]) / 2, by = (a[1] + b[1]) / 2 + 0.6, bz = (a[2] + b[2]) / 2, room = free(L, bx + ox * 3, bz + oz * 3, -4, by - 20, by - 6);
      for (let n = 0; n < 3; n++) {
        const len = R.range(5, n === 1 ? 12 : 8) * env * (room ? 1 : 0.4), sl = (n - 1) * 2.8 + R.range(-1, 1), at = (o, y, l) => [bx + ox * o + p.tx * l, by + y, bz + oz * o + p.tz * l];
        claw(k, [at(-0.5, 0.5, sl * 0.4), at(len * 0.55, 0.2, sl), at(len * 0.75, -len * 0.55, sl * 1.3), at(len * 0.5, -len * 0.92, sl * 1.4), at(len * 0.18, -len * 0.7, sl * 1.4)], R.range(1.2, 2) * env, q);
      }
      k.blob('lacquer', R.range(2.4, 3.8) * env, i, 1, { c: FOAM, g: 0xbfe6f0, amp: 0.5, p: [bx + ox * 0.5, by + 0.8, bz + oz * 0.5] });
      for (let n = 0; n < (q ? 4 : 2); n++) { const out = R.range(3, 16), y = by + R.range(-9, 11), x = bx + ox * out + R.range(-5, 5), z = bz + oz * out + R.range(-5, 5); if (free(L, x, z, 1, y - 5, y + 2)) k.poly('lacquer', 8, R.range(0.3, 1), { c: n % 3 ? FOAM : 0x9cdce4, p: [x, y, z] }); }
    }
  });
}
// the body of a wave: one smooth skin, colour flowing from row to row, ridged along the run of the water
function shell(ctx, P, name, { s0, s1, NV, lipJ, SUB }) {
  const NU = P.length - 1, pos = [], col = [], ix = [], c = new THREE.Color(), d = new THREE.Color(), foam = new THREE.Color(FOAM);
  const at = (i, j) => P[clamp(i, 0, NU)][clamp(j, 0, NV)];
  const ramp = (list, t) => { const x = clamp(t, 0, 1) * (list.length - 1), n = Math.min(list.length - 2, Math.floor(x)); c.setHex(list[n]).lerp(d.setHex(list[n + 1]), x - n); };
  for (let i = 0; i <= NU; i++) {
    const s = lerp(s0, s1, i / NU);
    for (let j = 0; j <= NV; j++) {
      const a = at(i - 1, j), b = at(i + 1, j), u = at(i, j - 1), v = at(i, j + 1), ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = v[0] - u[0], fy = v[1] - u[1], fz = v[2] - u[2];
      let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const nl = Math.hypot(nx, ny, nz) || 1;
      const wave = Math.sin(s * 0.85 + 2.2 * Math.sin(j * 0.17 + s * 0.02)), k = (0.8 * wave) / nl, p = P[i][j];
      pos.push(p[0] + nx * k, p[1] + ny * k, p[2] + nz * k);
      if (j <= lipJ) ramp(BACK, j / lipJ); else ramp(UNDER, (j - lipJ) / (NV - lipJ));
      c.multiplyScalar(1 + 0.22 * wave);
      // a scalloped edge of foam round the lip
      const edge = Math.abs(Math.sin(s * 0.22)) * SUB * 1.8 + 0.5;
      c.lerp(foam, smooth(lipJ - edge - 1, lipJ - edge + 1, j) * (1 - smooth(lipJ + SUB - 1, lipJ + SUB + 1, j)));
      col.push(c.r, c.g, c.b);
      if (i < NU && j < NV) { const m = i * (NV + 1) + j, n = m + NV + 1; ix.push(m, n, m + 1, m + 1, n, n + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  const M = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, envMapIntensity: 0.5 }));
  M.name = name; M.receiveShadow = ctx.q > 0; M.userData.noCast = true; ctx.root.add(M);
}
// the inside of the curl: the road rolled up into a tube of water, lit from above
function waterMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = wind.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSea; uniform float uTime; vec3 seaGlow;')
      .replace('#include <color_fragment>', `{ float x=vSea.x, z=vSea.y, t=uTime, up=clamp(abs(x)/19.5,0.,1.);
 vec3 c=mix(vec3(.004,.035,.11),vec3(.004,.19,.25),smoothstep(.3,.8,up)); c=mix(c,vec3(.12,.55,.55),smoothstep(.78,1.,up));
 float n=sin(x*.55+2.*sin(z*.09+t*.7))+sin(z*.17-t*1.3+2.*sin(x*.33)), net=pow(max(0.,1.-abs(n)*.6),5.);
 float lane=x*.3+.75*sin(z*.13+x*.22-t*.6)+.35*sin(z*.31-x*.55-t*1.1), dash=smoothstep(-.1,.9,sin(z*.075+floor(lane)*2.4-t*1.6+x*.08));
 float wd=.02+.1*dash*dash, line=1.-smoothstep(wd*.4,wd+.04,abs(fract(lane)-.5));
 float foam=line*dash, edge=1.-smoothstep(.12,.45,abs(abs(x)-10.+.35*sin(z*.4-t)));
 diffuseColor.rgb=mix(c,vec3(.7,.88,.92),max(foam*.85,edge*.7));
 seaGlow=c*(.12+.7*up*up)+vec3(.02,.22,.24)*net*(.25+.6*up)+vec3(.3,.5,.55)*foam*(.3+.5*up)+vec3(.25,.4,.45)*edge*.4; }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=seaGlow;');
  };
  m.customProgramCacheKey = () => 'wavebore'; m.name = 'wavebore'; return m;
}
const greatwave = {
  *build(ctx) {
    const { track, R, q, SEA } = ctx, m = track.marks, L = lanes(track), f = track.f, o = {};
    const tun = track.zone('tunnel')[0], s0 = tun.s0 - 46, s1 = tun.s1 + 40, crest = track.branches.find((b) => b.id === 'crest');
    // which side of the road the middle of the turn is on: the wave rises from there
    let mx = 0, mz = 0, n = 0; for (let s = tun.s0; s <= tun.s1; s += 8, n++) { mx += f.px[track.idx(s)]; mz += f.pz[track.idx(s)]; }
    const mid = track.at((tun.s0 + tun.s1) / 2, 0, 0, {}), inner = Math.sign((mx / n - mid.x) * mid.rx + (mz / n - mid.z) * mid.rz) || -1;
    const sea = waterMat(); ctx.root.getObjectByName('road')?.traverse((c) => { if (c.material?.defines && 'RD_BORE' in c.material.defines) c.material = sea; });
    breaker(ctx, L, crest, { s0, s1, side: inner, shape: CURL, NU: q ? 220 : 80, name: 'wave', step: q ? 3 : 3 });
    yield;
    // a second wave rearing over the first straight, so the start line looks straight into it
    breaker(ctx, L, crest, { s0: 135, s1: 300, side: -1, shape: HERO, NU: q ? 120 : 48, name: 'startwave', step: q ? 3 : 2 });
    yield;
    // lesser waves standing about the bay, each with its own hooked top
    const box = boxOf(L);
    own(ctx, 'swells', (k) => {
      for (let i = 0, got = 0; i < 500 && got < [12, 20, 30][q]; i++) {
        const x = R.range(box[0] - 220, box[1] + 220), z = R.range(box[2] - 220, box[3] + 220), r = R.range(14, 30); if (!free(L, x, z, r * 1.7, SEA, SEA + r)) continue; got++;
        k.with([x, SEA - 1.5, z], R() * TAU, r / 20, () => {
          const G = []; for (let a = 0; a <= 8; a++) { const u = a / 8, h = Math.sin(u * Math.PI) ** 0.8; G.push([[(u - 0.5) * 56, 0, 17], [(u - 0.5) * 50, h * 9, 6], [(u - 0.5) * 44, h * 17, -4], [(u - 0.5) * 42, h * 13.5, -10], [(u - 0.5) * 50, 0, -9]]); }
          skin(k, 'lacquer', G, (a, b) => (b === 2 ? 0xf4fbff : BLUES[(b + 1) % 4]));
          for (let a = 2; a <= 6; a++) k.tube('lacquer', [G[a][2], [G[a][2][0] + 1, G[a][2][1] - 0.5, G[a][2][2] - 8], [G[a][2][0] + 1.6, G[a][2][1] - 7, G[a][2][2] - 9]], 1.1, 5, 7, { c: 0xf4fbff });
        });
      }
    });
    // boats held in the water at odd angles: some under the hop road, some up in the spray
    const hop = track.branches.find((b) => b.id === 'boats');
    const hull = (k) => { k.ball('lacquer', 1, { c: C.wood, s: [3.6, 1.9, 9], p: [0, -0.4, 0] }, 10, 6); k.box('matte', 5.6, 0.5, 13, { c: C.woodL, p: [0, 0.5, 0], b: 0.2 }); for (const e of [-1, 1]) k.box('lacquer', 0.5, 0.8, 14, { c: C.verm, p: [e * 3, 0.8, 0], b: 0.1 }); for (let j = -2; j <= 2; j += 2) { k.ball('cloth', 0.75, { c: 0xffd2aa, p: [j % 2, 1.5, j * 2.1] }, 6, 4); k.box('cloth', 1.4, 1.2, 1, { c: 0x2c3d6e, p: [j % 2, 0.7, j * 2.1], b: 0.3 }); } };
    const list = [];
    if (hop) for (let s = hop.s0 + 44; s < hop.s1 - 40; s += 16) { const i = track.idx(s); if (!hop.f.floor[i]) continue; const x = hop.f.px[i], z = hop.f.pz[i]; if (free(L.filter((p) => p.n !== hop.n), x, z, 8, hop.f.py[i] - 8, hop.f.py[i])) list.push([x, hop.f.py[i] - 3.4, z, Math.atan2(hop.f.tx[i], hop.f.tz[i]) + 0.5, 0, 0.9]); }
    for (let i = 0, got = 0; i < 300 && got < [6, 9, 14][q]; i++) {
      const s = R.int(track.N), sd = R() < 0.5 ? -1 : 1, p = track.at(s, sd * R.range(26, 60), 0, o), y = R.range(SEA + 2, SEA + 26); if (!free(L, p.x, p.z, 14, y - 8, y + 8)) continue; got++;
      list.push([p.x, y, p.z, R() * TAU, R.range(-0.6, 0.6), 1.2]);
    }
    const boat = herd(ctx, hull, list.length, 'boats');
    const bob = (t) => { for (let i = 0; i < list.length; i++) { const [x, y, z, ry, tip, s] = list[i]; boat.set(i, x, y + Math.sin(t * 0.8 + i * 2) * 0.35, z, s, s, s, ry, tip * 0.5 + Math.sin(t * 0.6 + i) * 0.03, tip); } paint(boat); };
    bob(0); ctx.hook({ update: bob });
  },
};

export default { teahouse, whale, drums, greatwave };
