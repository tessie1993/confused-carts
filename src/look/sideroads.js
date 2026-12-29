// The side roads: a tall landmark at every split, a gate, and a world of its own along each of them.
import * as THREE from 'three';
import { TAU, hash } from '../core.js';
import { LANE } from '../track.js';
import { C, creased, geom, paperLamp, plate, roof, shoji, stoneBase, sweep, models } from './props.js';

const circle = (r, n = 28, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);
const turn = (a) => new THREE.Matrix4().makeRotationY(a), size = (x, y = x, z = x) => new THREE.Matrix4().makeScale(x, y, z);

// A carp streamer swimming on the wind, mouth at the origin, body toward -z.
function carp(k, L, c, c2, mat = 'cloth') {
  const r = L * 0.13; k.lathe(mat, [[r * 0.9, 0], [r * 1.05, L * 0.12], [r * 1.1, L * 0.35], [r * 0.85, L * 0.7], [r * 0.45, L * 0.95]], 10, { c, g: c2, r: [-Math.PI / 2 + 0.08, 0, 0], noAo: true, crease: 1.4, sway: (x, y) => (y / L) * 0.7 });
  k.torus('cloth', r * 0.93, r * 0.12, 4, 12, { c: C.white, noAo: true });
  for (const s of [-1, 1]) { k.ball('cloth', r * 0.34, { c: C.white, p: [s * r * 0.92, r * 0.25, -L * 0.13], s: [0.4, 1, 1], noAo: true }, 8, 6); k.ball('cloth', r * 0.17, { c: C.black, p: [s * r * 1.06, r * 0.25, -L * 0.12], s: [0.4, 1, 1], noAo: true }, 6, 5); }
  for (const s of [-1, 1]) plate(k, 'cloth', [[0, 0], [L * 0.24, L * 0.2], [L * 0.2, -L * 0.02]], 0, { c, p: [0, L * 0.075, -L * 0.94], r: [0, Math.PI / 2, s * 0.35 - 0.1], s: [1, s, 1], sway: 0.7 });
}
// Tall sign on two posts with a small roof, readable from far off.
function signBoard(k, c, emblem) {
  for (const x of [-2.6, 2.6]) k.cyl('lacquer', 0.42, 0.34, 34, 8, { c: C.verm, p: [x, 0, 0], smooth: true });
  for (const y of [8.5, 16.6]) k.box('lacquer', 7.4, 0.55, 0.6, { c: C.black, p: [0, y, 0] });
  k.box('lacquer', 6, 7, 0.5, { c, p: [0, 12.5, 0], b: 0.15 }); for (const s of [-1, 1]) k.on(k.M.clone().multiply(new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI)), () => { plate(k, 'glow', circle(2.3), 0, { c: 0xffe2a8, p: [0, 12.6, 0.3] }); emblem(k); });
  roof(k, { w: 4.6, d: 1.9, y: 17, h: 1.9, ridge: 2.8, tile: 0.8, rows: 2, trim: C.vermD });
}

export function sideRoads({ track, root, put, basis, free0, kit, q, R, grow, sheet, falls, foot, clear, soft, seat, rock }) {
  const o = {}, step = [1.6, 1.25, 1][q], shafts = [];
  const at = (s, x, h = 0) => basis(s, x, h).clone(), free = (s, x, h, r, lane, up = 8) => { track.at(s, x, h, o); return clear(o.x, o.y, o.z, r, up, 0, lane, s); };
  for (const b of track.branches) {
    const X = b.n * LANE, w = b.w, sd = b.side, key = b.id, len = b.s1 - b.s0, mid = b.s0 + len / 2, G = (s, m, fn) => kit(key + Math.floor(s / 90)).on(m, fn);
    const span = (from, to, gap, fn) => { for (let s = b.s0 + from; s < b.s1 - to; s += gap) if (b.f.floor[track.idx(s)]) fn(s); };
    // the landmark: tall, just past the split, on the far side
    const lm = (() => { for (const d of [34, 50, 68, 24, 90]) for (const k of [sd, -sd]) { const s = b.s0 + d, x = X + k * (w + 6); if (free(s, x, 0, 4.5, b.n)) return { s, x, q: k }; } return null; })();
    if (lm) {
      const m = at(lm.s, lm.x, 0);
      if (key === 'market') kit(key + 'mark').on(m, (k) => { k.cyl('lacquer', 0.5, 0.28, 40, 8, { c: C.black, p: [0, 5, 0], smooth: true }); k.ball('gold', 0.9, { c: C.gold, p: [0, 25.6, 0] }); [[C.verm, 0xffb060, 23, 10], [C.indigo, 0x9fd0e8, 18.6, 8.5], [C.gold, 0xfff0c0, 14.8, 7]].forEach(([c, c2, y, L]) => k.with([0, y, -0.6], 0, 1, () => carp(k, L, c, c2))); });
      else if (key === 'goat') { kit(key + 'mark').on(m, (k) => { for (let i = 0; i < 6; i++) k.blob('matte', 3.4 - i * 0.42, 60 + i, 2, { c: 0x77706e, g: 0xc4baaa, moss: true, amp: 0.2, p: [Math.sin(i * 2.1) * 0.5, -1 + i * 3, Math.cos(i * 1.7) * 0.4], s: [1.15, 0.62, 1], noAo: true }); }); put('goat', 0, 0, 0, 0, 1, null, at(lm.s, lm.x, 16.1).multiply(size(1.9)).multiply(turn(lm.q > 0 ? Math.PI : 0))); }
      else if (key === 'cave') kit(key + 'mark').on(m, (k) => { k.blob('matte', 5.2, 71, 2, { c: 0x5c5a66, g: 0xa8a098, moss: true, amp: 0.4, p: [lm.q * 1.8, 4, 0], s: [1, 1.3, 1], noAo: true }); k.cyl('lacquer', 0.4, 0.3, 26, 8, { c: C.black, p: [0, 6, 0], smooth: true }); k.with([0, 18, 4.5], 0, 1, () => { k.ball('glow', 2, { c: 0xe0662a, g: 0xffc070, s: [0.75, 1, 2.1], p: [0, 0, -4], noAo: true }, 14, 10); for (const s of [-1, 1]) { plate(k, 'glow', [[0, 0], [2.6, 2.2], [2.1, 0.1]], 0, { c: C.verm, p: [0, 0, -7.4], r: [0, Math.PI / 2, 0], s: [1, s, 1] }); k.ball('lacquer', 0.4, { c: C.black, p: [s * 1.2, 0.5, -1.1] }, 8, 6); } }); });
      else if (key === 'roofs') kit(key + 'mark').on(m, (k) => { // fire watch tower
        for (const x of [-1, 1]) for (const z of [-1, 1]) k.beam('matte', [x * 2.6, -12, z * 2.6], [x * 1.5, 17, z * 1.5], 0.42, { c: C.woodD }); for (const y of [-4, 3, 10]) for (let i = 0; i < 4; i++) k.with([0, y, 0], i * Math.PI / 2, 1, () => { const e = 2.6 - (y + 12) * 0.038; k.beam('matte', [-e, 0, e], [e, 0, e], 0.26, { c: C.wood }); k.beam('matte', [-e, 0, e], [e * 0.9, 6.6, e * 0.9], 0.2, { c: C.wood }); });
        k.box('matte', 5.4, 0.4, 5.4, { c: C.woodL, p: [0, 17, 0] }); for (let i = 0; i < 4; i++) k.with([0, 17, 0], i * Math.PI / 2, 1, () => { k.box('lacquer', 5.4, 0.2, 0.2, { c: C.verm, p: [0, 1.4, 2.6] }); k.box('matte', 0.24, 4, 0.24, { c: C.woodD, p: [2.4, 2, 2.4], b: 0 }); }); k.lathe('gold', [[0.9, 0], [0.8, 0.4], [0.6, 1.4], [0.01, 1.8]], 12, { c: C.bronze, p: [0, 18.6, 0] }); roof(k, { w: 3.7, d: 3.7, y: 21, h: 2.4, tile: 0.8, rows: 2 }); paperLamp(k, 0, 15.4, 2.9, 0.9); });
      else kit(key + 'mark').on(m, (k) => signBoard(k, key === 'moon' ? C.indigo : key === 'bamboo' ? 0x2f6a52 : C.verm, (k) => { if (key === 'moon') plate(k, 'lacquer', circle(1.9, 24, 0.9, 0.4), 0, { c: C.indigo, p: [0, 12.6, 0.36] }); else if (key === 'bamboo') { for (const x of [-0.7, 0.1, 0.9]) k.box('lacquer', 0.34, 3.4, 0.1, { c: 0x2f7a4a, p: [x, 12.6, 0.36], b: 0 }); } else if (key === 'cliff') plate(k, 'lacquer', [[-1.7, -1.2], [-0.5, 1.2], [0.2, 0], [0.8, 0.9], [1.8, -1.2]], 0, { c: C.verm, p: [0, 12.6, 0.36] }); else for (const x of [-0.9, 0, 0.9]) plate(k, 'lacquer', [[-0.12, -1.6], [0.12, -1.6], [0.5, 1.5], [0.2, 1.7]], 0, { c: 0x4f7a3a, p: [x, 12.6, 0.36] }); }));
    }

    if (key === 'bamboo') {
      span(18, 18, 4.8 * step, (s) => { for (const e of [-1, 1]) for (let k = 0; k < 2; k++) { const x = X + e * (w + 3.6 + (b.f.k[track.idx(s)] * e > 0.003 ? 4 : 0) + k * 3.4 + R() * 1.2), ss = s + R() * 2; if (free(ss, x, 0, 1.5, b.n)) grow('bamboo', o.x, o.y - 0.4, o.z, R.range(1, 1.2)); } });
      span(36, 36, 17, (s) => { if (free(s, X, 0, 1, b.n)) shafts.push(at(s, X + R.range(-w, w), 0)); });
      for (let d = 0; d < 80; d += 6) { const s = mid + d, x = X + sd * (w + 3.4); if (!free(s, x, 0, 2.4, b.n)) continue; put('foxShrine', 0, 0, 0, 0, 1, null, at(s, x, 0).multiply(turn(-sd * Math.PI / 2)).multiply(size(1.15))); break; }
    }
    if (key === 'market') {
      const kind = 'arcade'; span(34, 34, 8, (s) => { if ([-1, 0, 1].every((e) => free(s, X + e * (w + 2.2), 0, 1, b.n))) put(kind, 0, 0, 0, 0, 1, R.pick([C.indigo, 0x9c3a30, 0x2f6a66, C.indigo]), at(s, X, 0)); });
      span(34, 34, 8, (s) => { for (const e of [-1, 1]) if (free(s, X + e * (w + 2.4), 0, 0.8, b.n)) G(s, at(s, X, 0), (k) => k.box('matte', 2, 0.24, 7.9, { c: C.wood, p: [e * (w + 2.7), -0.16, 0], b: 0 })); });
    }
    if (key === 'reeds') {
      span(14, 14, 3 * step, (s) => { for (const e of [-1, 1]) { const x = X + e * (w + 3 + R() * 4); if (free(s, x, 0, 1.4, b.n)) grow('reeds', o.x, o.y - 0.5, o.z, R.range(1.3, 2)); } });
      span(20, 20, 4, (s) => { for (const e of [-1, 1]) if (free(s, X + e * (w + 1.3), 0, 0.3, b.n)) G(s, at(s, X, 0), (k) => { k.box('matte', 1.2, 0.25, 3.7, { c: R() < 0.5 ? C.woodL : C.wood, p: [e * (w + 1.2), -0.05 + R() * 0.12, 0], r: [0, (R() - 0.5) * 0.12, 0], b: 0.05 }); if (R() < 0.3) k.cyl('matte', 0.17, 0.14, 2.4, 6, { c: C.woodD, p: [e * (w + 1.8), 0.1, 0] }); }); });
      span(40, 40, 26, (s) => { const e = R() < 0.5 ? -1 : 1, x = X + e * (w + 2.2); if (free(s, x, 0, 0.8, b.n)) put('heron', o.x, o.y + 0.1, o.z, R() * 6, 1.35); });
    }
    if (key === 'roofs') {
      let n = 0;
      span(30, 30, 12 * step, (s) => { n++; for (const e of [-1, 1]) for (const [d, h] of [[10, -7.5], [24, -12]]) { const x = X + e * (w + d + R() * 3); if (free(s, x, h, 7, b.n, 14) && (d < 12 || q > 0)) seat('house', o.x, o.y, o.z, Math.round(R() * 4) * Math.PI / 2 + Math.atan2(o.rx, o.rz), 1.45); }
        const m = at(s, X, 0), e = n % 2 ? 1 : -1;
        if (free(s, X + e * (w + 2), 0, 0.8, b.n)) G(s, m, (k) => { k.box('matte', 1.3, 8, 1.3, { c: 0x9a5a48, p: [e * (w + 2), -2, 0], b: 0.08 }); k.box('matte', 1.8, 0.4, 1.8, { c: C.stoneD, p: [e * (w + 2), 2.1, 0] }); });
        if (n % 3 === 0 && [-1, 1].every((k) => free(s, X + k * (w + 1.6), 0, 0.3, b.n))) G(s, m, (k) => { for (const e of [-1, 1]) k.cyl('matte', 0.17, 0.13, 13, 6, { c: C.woodD, p: [e * (w + 1.6), 4, 0] }); k.tube('matte', [[-w - 1.6, 10.4, 0], [0, 9.9, 0], [w + 1.6, 10.4, 0]], 0.04, 4, 6, { c: C.black }); for (let i = -2; i <= 2; i++) { const g = new THREE.PlaneGeometry(1.2, 1.4 + (i & 1) * 0.5, 2, 3), h = 1.4 + (i & 1) * 0.5; g.translate(0, -h / 2, 0); k.add('cloth', g, { c: [C.white, C.indigo, C.verm, 0x2f8a84, C.gold][i + 2], p: [i * w * 0.36, 10.02 + Math.abs(i) * 0.1, 0], sway: (x, y) => (-y / h) * 0.3, noAo: true }); } }); });
    }
    if (key === 'cave') { // a carp grotto: rough rock all round, paper carp swimming under the roof, water light low down
      const s0 = b.s0 + 50, s1 = b.s1 - 46, NA = q ? 18 : 12, Rx = w + 2.6, H = 10.6, rows = [], gap = q ? 3.5 : 5; for (let s = s0; s <= s1; s += gap) rows.push(s);
      const lump = (s, a) => Math.sin(s * 0.21 + a * 2.1) * 0.5 + Math.sin(s * 0.47 - a * 4.3) * 0.3 + Math.sin(s * 0.93 + a * 7.9) * 0.2;
      const pt = (s, i, out) => { const a = (i / NA * 2 - 1) * Math.PI / 2, x = Math.sin(a), k = out ? 1.34 + 0.16 * lump(s * 0.8, a * 0.8) : 1 + 0.1 * (lump(s, a) + 1) * Math.min(1, Math.abs(Math.abs(x) - 1) * 6 + 0.35), y = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 3.4)), 0.3), foot = i === 0 || i === NA; track.at(s, X + x * Rx * k, foot ? (out ? -5 : -1.2) : y * H * k, o); return [o.x, o.y, o.z]; };
      const ok = rows.map((s) => [-1, -0.5, 0, 0.5, 1].every((e) => free(s, X + e * (Rx + 1.5), 2, 1, b.n))), len2 = Math.ceil(64 / gap);
      for (const out of [0, 1]) for (let from = 0; from + 1 < rows.length; from += len2) {
        const P = [], K = [], I = [], to = Math.min(rows.length, from + len2 + 1); for (let j = from; j < to; j++) for (let i = 0; i <= NA; i++) { P.push(...pt(rows[j], i, out)); const e = Math.sin(i / NA * Math.PI), v = out ? 0.8 : 0.62 - e * 0.3; K.push(v, v * (out ? 1 : 0.96), v * (out ? 1 : 1.08)); }
        for (let j = from; j + 1 < to; j++) if (ok[j] && ok[j + 1]) for (let i = 0; i < NA; i++) { const a = (j - from) * (NA + 1) + i, d = a + NA + 1; if (out) I.push(a, d, a + 1, a + 1, d, d + 1); else I.push(a, a + 1, d, d, a + 1, d + 1); }
        if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, rock()); m.name = 'cave'; m.receiveShadow = q > 0; m.userData.noCast = !out; root.add(m);
      }
      for (let j = 2, n = 0; j < rows.length - 2; j += q ? 3 : 5) { if (!ok[j]) continue; const s = rows[j], e = n++ % 2 ? 1 : -1; G(s, at(s, X, 0), (k) => {
        if (n % 2) k.with([e * w * 0.42, 7.9, -1.5], Math.PI + e * 0.2, 1, () => { k.cyl('matte', 0.03, 0.03, 2, 4, { c: C.black, p: [0, 1.4, -1.2] }); carp(k, 4.4, n % 4 === 1 ? 0xf0703a : 0xf6d9b0, n % 4 === 1 ? 0xffd9a8 : 0xf08a50, 'glow'); });
        else paperLamp(k, -e * (w + 1), 5.6, 0, 0.62, 0xffb060);
        for (const v of [-1, 1]) { k.blob('matte', 1.1 + hash(j, v) * 0.7, j + v, 1, { c: 0x6a5a58, g: 0x9c8a80, amp: 0.35, p: [v * (w + 1.9), 0, hash(v, j) * 4], s: [1, 0.8, 1.3], noAo: true }); if ((j + v) % 2) for (let i = 0; i < 3; i++) k.poly('glow', 8, 0.24 + hash(i, j) * 0.2, { c: i ? 0x3fd0c0 : 0x9fe8d8, s: [0.6, 1.8, 0.6], p: [v * (w + 1.4) + (hash(i, j, 3) - 0.5) * 0.8, 0.5, hash(j, i) * 3 - 1], r: [0, 0, -v * 0.3], noAo: true }); } }); }
      for (const j of [ok.indexOf(true), ok.lastIndexOf(true)]) if (j >= 0) { const s = rows[j], m = at(s, X, 0); G(s, m, (k) => { for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, z = j < 4 ? 1 : -1; k.blob('matte', 2 + hash(i, j) * 1.1, i + j, 1, { c: 0x8a7468, g: 0xc0ab92, moss: true, amp: 0.34, p: [Math.cos(a) * (Rx + 2.2), Math.sin(a) * (H + 1.7) - 0.6, z * hash(j, i)], noAo: true }); } }); }
    }
    if (key === 'goat' || key === 'cliff') {
      let n = 0;
      span(16, 16, 6, (s) => { n++; for (const e of [-1, 1]) if (free(s, X + e * (w + 1.2), 0, 0.2, b.n)) put('ropeRail', 0, 0, 0, 0, 1, null, at(s, X + e * (w + 1.2), 0));
        if (key !== 'goat') return;
        if (n % 2 && free(s, X + sd * (w + 4.6), -5, 3, b.n)) put('rock', o.x, o.y - 1, o.z, R() * 6, R.range(1.4, 2.2));
        if (n % 5 === 0 && free(s, X - sd * (w + 2.6), 0, 0.9, b.n)) put('cairn', o.x, o.y - 0.1, o.z, R() * 6, 1);
        if (n % 7 === 3 && free(s, X + sd * (w + 3.6), 0, 1.4, b.n)) { put('rock', o.x, o.y - 0.3, o.z, 1, 0.95); put('goat', 0, 0, 0, 0, 1, null, at(s, X + sd * (w + 3.6), 0.9).multiply(size(1.15)).multiply(turn(sd > 0 ? Math.PI : 0))); } });
    }
    if (b.gap) {
      const g0 = b.s0 + b.gap[0] * len, g1 = b.s0 + b.gap[1] * len;
      if (key === 'cliff') {
        for (const [s, dir] of [[g0, -1], [g1, 1]]) G(s, at(s, X, 0), (k) => { for (let i = -3; i <= 3; i++) k.box('matte', 0.8, 0.3, 2 + hash(i + 5, dir) * 3, { c: i % 2 ? C.wood : C.woodL, p: [i * w / 3.4, -0.9 - hash(i + 9, dir), dir], r: [dir * (0.3 + hash(i + 2, dir) * 0.5), 0, i * 0.05] }); });
        const s = (g0 + g1) / 2, m = at(s, X, -3), fall = new THREE.Mesh(sheet(w * 2 + 8, m.elements[13] - falls.sea, 4), falls.mat); fall.applyMatrix4(m); root.add(fall); foot.push([m.elements[12], falls.sea + 1, m.elements[14], 18]);
        const e = [44, 30, 60, 22, 78].map((d) => g1 + d).find((s) => [-1, 1].every((v) => free(s, X + v * (w + 1.9), 0, 0.3, b.n)));
        if (e != null) kit(key + 'gate').on(at(e, X, 0), (k) => { for (const v of [-1, 1]) k.cyl('lacquer', 0.5, 0.4, 17, 9, { c: C.verm, p: [v * (w + 2), 5.5, 0], smooth: true }); k.box('lacquer', w * 2 + 4.6, 4.2, 0.4, { c: C.verm, p: [0, 11.4, 0], b: 0.12 }); for (const v of [-1, 1]) { plate(k, 'glow', circle(1.7), 0, { c: 0xffe2a8, p: [0, 11.4, v * 0.23], r: [0, v > 0 ? 0 : Math.PI, 0] }); plate(k, 'lacquer', circle(0.85, 20), 0, { c: C.verm, p: [0, 11.4, v * 0.27], r: [0, v > 0 ? 0 : Math.PI, 0] }); } roof(k, { w: w + 3.6, d: 1.6, y: 13.9, h: 1.6, ridge: w + 1, tile: 0.8, rows: 2 }); });
      }
      if (key === 'moon') { // a ring gate over the landing and a huge pale moon behind it
        kit(key + 'gate').on(at(g1 + 6, X, 0), (k) => { k.torus('lacquer', w + 4.4, 0.75, 10, 44, { c: C.verm, p: [0, 3.4, 0], noAo: true }); for (const z of [-0.5, 0.5]) k.torus('gold', w + 5.0, 0.16, 5, 44, { c: C.gold, p: [0, 3.4, z], noAo: true }); for (const v of [-1, 1]) paperLamp(k, v * (w + 1.6), 9.6, 0, 0.7); });
        for (const d of [110, 80, 150, 190, 60]) { track.at(g0, X, 0, o); const x = o.x + o.tx * d, y = o.y + (d > 100 ? 30 : 20), z = o.z + o.tz * d; if (!clear(x, y - 26, z, 16, 46)) continue; const mm = at(g0, X, 0); mm.setPosition(x, y, z); root.add(moonDisc(mm)); break; }
      }
    }
  }
  if (shafts.length) { // light falling through the bamboo
    const P = [], U2 = [], I = [], v = new THREE.Vector3();
    shafts.forEach((m, i) => { for (const [x, y] of [[-1.1, 0], [1.1, 0], [3.4, 13], [2.2, 13]]) { v.set(x, y, 0).applyMatrix4(m); P.push(v.x, v.y, v.z); } U2.push(0, 0, 1, 0, 1, 1, 0, 1); const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2)); g.setIndex(I); g.computeBoundingSphere();
    root.add(new THREE.Mesh(g, soft('varying vec2 vT; varying float vD; uniform vec3 uEye; void main(){ vT=uv; vD=length(position-uEye); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', 'varying vec2 vT; varying float vD; void main(){ float a=sin(vT.x*3.1416)*sin(vT.y*3.1416)*.22*smoothstep(8.,30.,vD); gl_FragColor=vec4(vec3(1.,.90,.55)*a,0.); }')));
  }
  // A glowing moon with soft seas and a halo, painted by its shader.
  function moonDisc(m) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), soft('varying vec2 vT; void main(){ vT=uv*2.-1.; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', '#COMMON\nvarying vec2 vT; void main(){ float r=length(vT)/.6, w=fwidth(r)*1.5, d=1.-smoothstep(1.-w,1.,r), n=vnoise(vT*4.+3.)*.6+vnoise(vT*11.)*.3+vnoise(vT*27.)*.1; vec3 c=mix(vec3(1.,.95,.82),vec3(1.,.82,.66),smoothstep(.42,.68,n)); c=mix(c,vec3(1.,.80,.62),r*r*.5); float halo=pow(clamp(1.-(r-1.)/.66,0.,1.),3.)*.4; gl_FragColor=vec4(mix(vec3(1.,.80,.58)*halo,c*1.12,d),d); }'));
    o.applyMatrix4(m); return o;
  }
}

// Gate over the mouth of a side road and the striped nose where the roads part.
export function mouth(k, W, tone, lit) {
  for (const s of [-1, 1]) { k.cyl('lacquer', 0.5, 0.42, 9, 10, { c: C.verm, p: [s * W, 3.6, 0], smooth: true }); k.cyl('lacquer', 0.62, 0.62, 1.4, 10, { c: C.black, p: [s * W, 0.1, 0], smooth: true }); k.torus('gold', 0.6, 0.08, 4, 10, { c: C.gold, p: [s * W, 0.84, 0], r: [Math.PI / 2, 0, 0] }); paperLamp(k, s * (W - 1), 5, 0, 0.5); }
  k.box('lacquer', W * 2 + 1.4, 0.5, 0.55, { c: C.verm, p: [0, 6.2, 0] });
  k.add('lacquer', sweep(k.d ? 12 : 6, (u) => { const t = u * 2 - 1; return [t * (W + 1.7), 8.2 + t * t * t * t * 0.7, 0.34, 0.5]; }), { c: C.verm }); k.add('roof', sweep(k.d ? 12 : 6, (u) => { const t = u * 2 - 1; return [t * (W + 2.1), 8.72 + t * t * t * t * 0.8, 0.18, 0.75]; }), { c: C.tile });
  k.box('gold', W * 1.3 + 0.2, 1.75, 0.3, { c: C.gold, p: [0, 7.1, 0.3] }); k.box('lacquer', W * 1.3 - 0.1, 1.45, 0.4, { c: tone, p: [0, 7.1, 0.34], b: 0.05 });
  for (let i = -1; i <= 1; i++) plate(k, 'glow', [[-0.55, -0.6], [0, -0.05], [0.55, -0.6], [0.55, -0.1], [0, 0.45], [-0.55, -0.1]], 0, { c: lit ? 0xffe0a0 : 0xffd890, p: [i * W * 0.38, 7.15, 0.56] });
}
export function nose(k) {
  k.box('lacquer', 0.6, 1.1, 5, { c: C.black, p: [0, 0.4, -2.2] }); [C.verm, C.white, C.verm].forEach((c, i) => k.box('lacquer', 1.5, 0.5, 0.34, { c, p: [0, 1.1 + i * 0.5, 0.2], b: 0.06 })); k.ball('glow', 0.36, { c: 0xffb040, p: [0, 2.75, 0.2] }, 9, 7);
}
export const arcadeOf = (w) => (o) => models.arcade(w, o);
