// The Sumo Ring: a clay ring that floats on sake casks over the sea, a straw rope round its edge, planks that break
// away round the outside, stands on rafts and a little shrine in the middle. docs/more.md, 3.
import { C, Kit, paperLamp, propMat, roof } from '../props.js';
import { RING, cutsAt } from '../../ring.js';
import { hash, sign } from '../../core.js';

const CLAY = 0xe2b06c, CLAYD = 0xa86c44, SAND = 0xf3d79c;

/* ---------- the giants: two friendly wrestlers wade inside the ring, one at each end, where the straight before it looks ---------- */
const BIG = 1;
const SKIN = 0xf0b48a, SKINL = 0xfbd0aa, SKIND = 0xc97f5e, HAIR = 0x2b2230, BLUSH = 0xf4605a, PAPER = 0xfff8ea;

// Everything is built round its own pivot, facing +z, with y = 0 at the water line.
const PARTS = {
  body(k) {
    k.lathe('matte', [[0.1, -3], [6.4, -2.4], [8.1, -0.2], [8.3, 2], [7.3, 4.4], [6.3, 6], [6.8, 8], [6.5, 9.5], [4.8, 10.8], [2.6, 11.5], [0.1, 11.7]], 20, { c: SKIN, g: SKINL, s: [1.06, 1, 0.82], crease: 0.9, noAo: true });
    k.ball('matte', 6.2, { c: SKIN, g: SKINL, p: [0, 3.5, 2.5], s: [1.12, 0.86, 0.9], wear: 0, noAo: true }, 16, 11);
    k.torus('matte', 0.55, 0.22, 3, 8, { c: SKIND, p: [0, 3.5, 8.02], s: [1, 1.2, 0.6] });
    for (const e of [-1, 1]) {
      k.ball('matte', 2.9, { c: SKIN, g: SKINL, p: [e * 2.75, 8.2, 3.5], s: [1.1, 0.8, 0.75], wear: 0, noAo: true }, 10, 7);
      k.tube('matte', [[e * 0.25, 7.3, 5.6], [e * 2.8, 6.05, 5.55], [e * 5.2, 7, 4.3]], 0.17, 3, 8, { c: SKIND }); // the crease under each side of the chest
      k.ball('matte', 0.4, { c: 0xd9806a, p: [e * 3.1, 8, 5.68], s: [1, 1, 0.5] }, 6, 4);
      k.ball('matte', 2.9, { c: SKIN, g: SKINL, p: [e * 6.1, 9, 0.4], s: [1, 0.95, 1], wear: 0, noAo: true }, 10, 7);
    }
    // the great belt in his own colour, a gold cord on it, the apron and the paper streamers
    const loop = (rx, zf, zb, y, dip) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2, c = Math.cos(a); return [Math.sin(a) * rx, y - dip * Math.max(0, c), c * (c > 0 ? zf : zb)]; });
    k.tube('cloth', loop(8.7, 8.2, 7, 1.7, 0.7), 1.05, 6, 24, { c: 0xffffff, tint: 1 });
    k.tube('lacquer', loop(9.65, 9.15, 7.95, 1.75, 0.7), 0.24, 3, 24, { c: C.gold });
    k.box('cloth', 4.6, 3.6, 0.5, { c: 0xffffff, tint: 1, p: [0, -0.2, 9], b: 0 });
    k.box('lacquer', 4.8, 0.45, 0.62, { c: C.gold, p: [0, 0.1, 9], b: 0 });
    for (const x of [-6, -3.6, 0, 3.6, 6]) { const z = Math.sqrt(1 - (x / 9.6) ** 2) * 9 + 0.55; for (let j = 0; j < 3; j++) k.box('matte', 0.95, 1.05, 0.14, { c: PAPER, p: [x + (j & 1 ? 0.45 : -0.1), 0.55 - j * 0.85, z], r: [0, Math.asin(x / 11), 0.38 * (j & 1 ? -1 : 1)], b: 0, noAo: true }); }
  },
  head(k) {
    k.lathe('matte', [[0.1, -2.5], [2.3, -2.2], [3.7, -1.1], [3.85, 0.2], [3.3, 1.8], [2.1, 2.9], [0.1, 3.35]], 18, { c: SKIN, g: SKINL, s: [1.05, 1, 0.92], crease: 0.9, noAo: true });
    k.lathe('lacquer', [[3.45, 1.45], [3.3, 2.15], [2.3, 3.15], [1.1, 3.6], [0.1, 3.7]], 16, { c: HAIR, p: [0, 0.05, -0.35], r: [-0.14, 0, 0], s: [1.06, 1, 0.96], noAo: true });
    k.ball('lacquer', 3.2, { c: HAIR, p: [0, 0.5, -1.15], s: [1.14, 0.95, 0.85] }, 10, 7);
    k.cyl('lacquer', 0.75, 0.6, 1, 8, { c: HAIR, p: [0, 3.9, -0.5], smooth: true }); // the topknot
    k.torus('matte', 0.68, 0.2, 3, 10, { c: PAPER, p: [0, 4.2, -0.5], r: [Math.PI / 2, 0, 0] });
    k.ball('lacquer', 1, { c: HAIR, p: [0, 4.75, 0.35], s: [1.1, 0.5, 1.8], r: [-0.25, 0, 0] }, 8, 6);
    for (const e of [-1, 1]) {
      k.ball('lacquer', 0.72, { c: PAPER, p: [e * 1.35, 0.55, 3.2], s: [1, 1.1, 0.55], noAo: true }, 7, 5);
      k.ball('lacquer', 0.42, { c: 0x1c1620, p: [e * 1.25, 0.48, 3.55], s: [1, 1.15, 0.55] }, 6, 4);
      k.ball('glow', 0.13, { c: 0xffffff, p: [e * 1.1, 0.68, 3.8] }, 5, 3);
      k.tube('matte', [[e * 0.5, 1.55, 3.55], [e * 1.45, 2.05, 3.4], [e * 2.4, 1.6, 2.9]], 0.26, 4, 6, { c: HAIR });
      k.ball('matte', 1.0, { c: BLUSH, p: [e * 2.45, -0.45, 2.78], s: [1, 0.72, 0.4], r: [0, e * 0.7, 0], noAo: true }, 8, 6);
      k.ball('matte', 0.85, { c: SKIN, p: [e * 4.0, 0.2, 0], s: [0.45, 1, 0.8] }, 7, 5);
    }
    k.ball('matte', 0.75, { c: 0xeb9c78, p: [0, -0.2, 3.45], s: [1.15, 0.85, 0.8] }, 8, 6);
    k.ball('matte', 1.35, { c: 0x7a2430, p: [0, -1.35, 2.85], s: [1.15, 0.58, 0.45], noAo: true }, 10, 7); // a big grin
    k.ball('matte', 0.7, { c: 0xf47a7a, p: [0, -1.75, 3.2], s: [1.2, 0.5, 0.5] }, 6, 4);
    k.box('matte', 1.7, 0.32, 0.2, { c: PAPER, p: [0, -0.92, 3.4], b: 0 });
    // the lost gull that took his topknot for a rock
    k.ball('matte', 0.75, { c: PAPER, p: [1.75, 4.05, 0.2], s: [0.8, 0.8, 1.25], noAo: true }, 7, 5);
    k.ball('matte', 0.48, { c: PAPER, p: [1.75, 4.85, 0.9], noAo: true }, 6, 4);
    k.cyl('lacquer', 0.18, 0.02, 0.6, 5, { c: 0xf2a02c, p: [1.75, 4.78, 1.55], r: [Math.PI / 2, 0, 0] });
    for (const e of [-1, 1]) { k.ball('lacquer', 0.09, { c: 0x1c1620, p: [1.75 + e * 0.34, 4.98, 1.2] }, 5, 3); k.ball('matte', 0.55, { c: 0x8d9bb0, p: [1.75 + e * 0.6, 4.15, -0.05], s: [0.22, 0.75, 1.4], r: [-0.2, 0, 0] }, 6, 4); }
  },
  arm(k, e) { // from the shoulder: down and out to the elbow, then forward to an open hand
    k.tube('matte', [[0, 0, 0], [e * 1.8, -2.2, 0.3], [e * 2.1, -3.6, 1.4]], 1.8, 8, 5, { c: SKIN });
    k.ball('matte', 1.85, { c: SKIN, p: [e * 2.1, -3.6, 1.4], wear: 0 }, 8, 6);
    k.tube('matte', [[e * 2.1, -3.6, 1.4], [e * 1.6, -3.8, 3.6], [e * 1.0, -3.6, 5.6]], 1.55, 8, 5, { c: SKIN });
    k.torus('matte', 1.5, 0.22, 3, 10, { c: 0xffffff, tint: 1, p: [e * 1.15, -3.63, 5.1], r: [0, -e * 0.29, 0] }); // wristband
    k.ball('matte', 1.75, { c: SKINL, p: [e * 0.85, -3.45, 6.6], s: [0.7, 1.15, 1], wear: 0, noAo: true }, 10, 7);
    for (let j = 0; j < 4; j++) k.ball('matte', 0.46, { c: SKINL, p: [e * 0.8, -2.35 - j * 0.72, 7.95 - Math.abs(j - 1.3) * 0.2], s: [1, 0.85, 1.5] }, 6, 4);
    k.ball('matte', 0.55, { c: SKINL, p: [e * 0.2, -2.1, 6.7], s: [0.9, 1.6, 0.9] }, 6, 4);
  },
  foam(k) { // a ragged ring of radius 1, flat on the water
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = 1 + (hash(i, 7) - 0.5) * 0.09; k.ball('matte', 0.1 + hash(i, 3) * 0.05, { c: 0xffffff, p: [Math.sin(a) * r, 0, Math.cos(a) * r], s: [1.25, 0.28, 0.7], r: [0, a, 0], noAo: true, wear: 0 }, 5, 3); }
  },
};

function giants(c, out, hook) {
  const { THREE, track, root, q, SEA } = c, o = {};
  const part = (name, n, ...a) => { const k = new Kit({ q: Math.max(1, q), print: c.print }); k.ao = false; PARTS[name](k, ...a); const m = new THREE.InstancedMesh(k.build(), propMat.many, n); m.name = 'sumo' + name + (a[0] || ''); m.frustumCulled = false; m.receiveShadow = q > 0; m.userData.noCast = true; root.add(m); return m; };
  const body = part('body', 2), head = part('head', 2), arms = [-1, 1].map((e) => part('arm', 2, e)), foam = part('foam', 4);
  // outside the two bends, straight ahead when a cart comes down the straight: they stand where a row of banners would be, right of the score boxes
  const at = [0.72 / 8, 4.72 / 8].map((f) => { const p = track.at(f * track.length, 0, 0, o), x = p.x + o.rx * out * 30, z = p.z + o.rz * out * 30; return { x, z, ry: Math.atan2(p.x - x, p.z - z) }; });
  [C.indigo, C.verm].forEach((col, i) => { const k = new THREE.Color(col); body.setColorAt(i, k); for (const a of arms) a.setColorAt(i, k); });
  const B = new THREE.Matrix4(), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const set = (mesh, i, x, y, z, rx, ry, rz, base, s = 1) => { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.setScalar(s)); if (base) M.premultiply(base); mesh.setMatrixAt(i, M); };
  const ease = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const move = (t) => {
    at.forEach((w, i) => {
      const u = (((t + i * 3) % 6) + 6) % 6; // every 6 s: arms wide and high, then the clap
      const lift = ease(0, 0.6, u) * (1 - ease(1.5, 2.3, u)), shut = ease(0.65, 0.85, u) * (1 - ease(1.35, 1.9, u)), jolt = u > 0.85 && u < 1.6 ? Math.sin((u - 0.85) * 22) * Math.exp(-(u - 0.85) * 6) : 0;
      const bob = Math.sin(t * 1.3 + i * 2) * 0.25 - jolt * 0.4;
      B.compose(P.set(w.x, SEA - 0.6 + bob, w.z), Q.setFromEuler(E.set(0, w.ry + Math.sin(t * 0.45 + i * 2) * 0.3, Math.sin(t * 0.9 + i) * 0.045, 'YXZ')), S.setScalar(BIG));
      body.setMatrixAt(i, B);
      set(head, i, 0, 12.3, 1.0, Math.sin(t * 1.1 + i) * 0.04 - lift * 0.12 + jolt * 0.2, Math.sin(t * 0.7 + i * 4) * 0.25, Math.sin(t * 0.55 + i) * 0.1, B);
      arms.forEach((a, j) => { const e = j ? 1 : -1; set(a, i, e * 6.6, 9.1, 1.0, -lift * (1.25 - shut * 0.5) + Math.sin(t * 1.3 + i + j) * 0.04, e * (lift * 0.3 - shut * 1.45), 0, B); });
      set(foam, i, w.x, SEA + 0.2, w.z, 0, t * 0.12, 0, null, (10.2 + Math.sin(t * 1.3 + i * 2) * 0.25) * BIG);
      const run = (u - 0.85) / 2.4; // the ring the clap sends out
      set(foam, 2 + i, w.x, SEA + 0.25, w.z, 0, -t * 0.2, 0, null, run > 0 && run < 1 ? (10 + run * 5) * BIG : 0);
    });
    for (const m of [body, head, ...arms, foam]) m.instanceMatrix.needsUpdate = true;
  };
  let was = null; move(0);
  hook({ update(t) { if (t !== was) move((was = t)); } });
}

function* build(c) {
  const { THREE, track, root, q, R, SEA, put, hook, centre } = c, L = track.length, o = {}, o2 = {};
  let turn = 0; for (let i = 0; i < track.N; i++) turn += track.f.k[i];
  const out = -sign(turn) || -1, W = RING.half, fixed = W - RING.cuts * RING.cut; // the outer side, the same one the rules use
  const at = (s, x, h) => { const p = track.at(s, x, h, o); return [p.x, p.y, p.z]; };
  const mesh = (k, name) => { const m = new THREE.Mesh(k.build(), propMat.one); m.name = name; m.receiveShadow = q > 0; m.userData.noCast = true; root.add(m); return m; };

  /* ---------- the fixed clay ---------- */
  const deck = new Kit({ q, print: c.print }); deck.ao = false;
  const strip = (x0, h0, x1, h1, col, n = 120) => { // a band round the ring between two lines of (x, h)
    const P = [], I = [];
    for (let i = 0; i <= n; i++) P.push(...at((i / n) * L, x0, h0), ...at((i / n) * L, x1, h1));
    for (let i = 0; i < n; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0 && h0 === h1) { g.setIndex(I.map((_, i) => I[i - (i % 3) + [0, 2, 1][i % 3]])); g.computeVertexNormals(); }
    deck.add('matte', g, { c: col, noAo: true, wear: 0 });
  };
  const top = (a, b, col, h = -0.06) => strip(Math.min(a, b), h, Math.max(a, b), h, col);
  const inner = -out * W, mid = out * fixed;
  top(inner, mid, CLAY);
  top(inner + out * 1.6, inner + out * 2.8, SAND, -0.02);
  // the drop inside: warning stripes, red and white in turn, and a gold lip on the wall
  { const N = 188, P = [[], []];
    for (let i = 0; i < N; i++) { const a = (i / N) * L, b = ((i + 1) / N) * L, A = at(a, inner, -0.01), B = at(a, inner + out * 1.4, -0.01), C0 = at(b, inner, -0.01), D = at(b, inner + out * 1.4, -0.01); P[i & 1].push(...(out > 0 ? [...A, ...C0, ...B, ...B, ...C0, ...D] : [...A, ...B, ...C0, ...B, ...D, ...C0])); }
    P.forEach((v, j) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < v.length; i += 9) for (let n = 0; n < 3; n++) [v[i + 3 + n], v[i + 6 + n]] = [v[i + 6 + n], v[i + 3 + n]]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); } deck.add('matte', g, { c: j ? C.white : C.verm, noAo: true, wear: 0 }); }); }
  strip(inner, -0.5, inner, -0.02, C.gold); strip(inner, -0.02, inner, -0.5, C.gold);
  for (const [x, col] of [[inner, CLAYD], [mid, C.woodD]]) { strip(x, -0.06, x, -1.3, col); strip(x, -1.3, x, -0.06, col); } // the two walls, seen from either side
  strip(inner, -1.3, mid, -1.3, C.woodD); strip(mid, -1.3, inner, -1.3, C.woodD);
  // ring marks on the clay that stays: a white circle with the two starting lines in it, four times round
  for (let i = 0; i < 4; i++) deck.on(c.basis((i / 4 + 0.07) * L, -out * 5, 0).clone(), (k) => { k.torus('matte', 6.4, 0.2, 4, 36, { c: C.white, p: [0, -0.13, 0], r: [Math.PI / 2, 0, 0] }); for (const e of [-1, 1]) k.box('matte', 4.6, 0.1, 0.55, { c: C.white, p: [0, -0.04, e * 1.7], b: 0 }); });
  yield;
  // casks that carry it, down into the water
  at(0, 0, 0); const depth = o.y - SEA;
  for (let i = 0; i < 40; i++) for (const x of [inner + out * 3, mid - out * 2]) {
    const s = (i / 40) * L + (x === inner + out * 3 ? 0 : L / 80);
    deck.on(c.basis(s, x, 0).clone(), (k) => { const h = depth - 0.6; k.cyl('lacquer', 2.0, 2.2, h, 12, { c: i % 2 ? C.cream : C.straw, p: [0, -1.3 - h / 2, 0], smooth: true }); for (const y of [-1.8, -1.3 - h * 0.75]) k.torus('matte', 2.18, 0.16, 3, 12, { c: C.woodD, p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); if (i % 4 === 0) k.box('lacquer', 0.2, 1.8, 2.2, { c: C.verm, p: [sign(x) * 2.1, -1.3 - h / 2, 0], b: 0 }); });
  }
  mesh(deck, 'ringdeck'); yield;

  /* ---------- the planks that go ---------- */
  const unit = (fn) => { const k = new Kit({ q: 1, print: c.print }); k.ao = false; fn(k); return k.build(); };
  const many = (geo, n, name) => { const m = new THREE.InstancedMesh(geo, propMat.many, n); m.name = name; m.frustumCulled = false; m.receiveShadow = q > 0; m.userData.noCast = true; root.add(m); return m; };
  const P = 150, planks = many(unit((k) => k.box('matte', 1, 1, 1, { c: 0xffffff, tint: 1, b: 0, wear: 0 })), P * RING.cuts, 'planks'), list = [];
  const M = new THREE.Matrix4(), E = new THREE.Matrix4(), V = new THREE.Vector3(), col = new THREE.Color(), WOOD = [0xd99a5c, 0xc4844a, 0xe8b274, 0xb87442];
  for (let band = 0; band < RING.cuts; band++) for (let i = 0; i < P; i++) {
    const s = ((i + (band % 2) * 0.5) / P) * L, x = out * (W - RING.cut * (band + 0.5)), len = Math.hypot(...at(s + L / P, x, 0).map((v, j) => v - at(s, x, 0)[j]));
    const n = list.length, m = c.basis(s + L / P / 2, x, -0.3).clone(), tone = WOOD[(hash(i, band) * 4) & 3];
    m.scale(V.set(RING.cut - 0.08, 0.46, len - 0.12)); planks.setMatrixAt(n, m); planks.setColorAt(n, col.set(tone));
    list.push({ m, band, tone, late: hash(n, 3) * 0.7, spin: hash(n, 5) * 2 - 1 });
  }
  yield;
  // the straw rope: one bundle after another; the outer one steps in as the planks go
  const bale = unit((k) => { k.cyl('matte', 0.58, 0.58, 1, 7, { c: 0xffffff, tint: 1, r: [Math.PI / 2, 0, 0], smooth: true, wear: 0 }); k.cyl('matte', 0.63, 0.63, 0.16, 7, { c: C.woodL, r: [Math.PI / 2, 0, 0], smooth: true, open: true }); });
  const B = 160, ropes = many(bale, B * 2, 'tawara');
  for (let i = 0; i < B * 2; i++) ropes.setColorAt(i, col.set([C.straw, C.straw, C.verm, C.white][i % 4]));
  const rope = (first, x, h = 0.3) => { for (let i = 0; i < B; i++) { const s = (i / B) * L, len = Math.hypot(...at(s + L / B, x, 0).map((v, j) => v - at(s, x, 0)[j])); M.copy(c.basis(s + L / B / 2, x, h)); M.scale(V.set(1, 1, len * 0.98)); ropes.setMatrixAt(first + i, M); } ropes.instanceMatrix.needsUpdate = true; };
  rope(0, inner); rope(B, out * W);

  let cuts = 0, was = -1;
  const place = (t) => {
    const n = cutsAt(t), warn = n < RING.cuts && (n + 1) * RING.every - t <= RING.warn && t > 0;
    let moved = false, tinted = false;
    for (let i = 0; i < list.length; i++) {
      const p = list[i], gone = p.band < n, next = p.band === n && warn;
      if (gone) {
        const tau = t - (p.band + 1) * RING.every - p.late;
        if (tau > 3 && p.done) continue;
        M.copy(p.m);
        if (tau > 0) { E.makeRotationZ(p.spin * tau * 2.4); M.multiply(E); M.elements[13] -= 11 * tau * tau; if (tau > 3) { M.makeScale(0, 0, 0); p.done = true; } }
        planks.setMatrixAt(i, M); p.moved = moved = true;
      } else if (next) { M.copy(p.m); M.elements[13] += Math.abs(Math.sin(t * 26 + i * 1.7)) * 0.28; planks.setMatrixAt(i, M); planks.setColorAt(i, col.set(Math.sin(t * 11) > 0 ? C.verm : C.gold)); p.moved = moved = p.tinted = tinted = true; }
      else if (p.moved || p.tinted) { planks.setMatrixAt(i, p.m); planks.setColorAt(i, col.set(p.tone)); p.moved = p.tinted = p.done = false; moved = tinted = true; }
    }
    if (moved) planks.instanceMatrix.needsUpdate = true;
    if (tinted) planks.instanceColor.needsUpdate = true;
    if (n !== cuts) { cuts = n; rope(B, out * (W - n * RING.cut)); }
  };
  hook({ update(t) { if (t !== was) place((was = t)); } });
  yield;

  /* ---------- round about: stands on rafts, poles with lanterns, the shrine in the middle ---------- */
  const around = new Kit({ q, print: c.print }); around.ao = false;
  const colors = [0xd8486a, 0x3a62b4, 0x2f9a90, 0xe8a23a, 0xc23a2a, 0x7a5aa0];
  for (let j = 0; j < 8; j++) {
    const s0 = ((j + 0.25) / 8) * L, x0 = out * (W + 15);
    at(s0, x0, 0); const base = SEA - o.y + 0.9;
    around.on(c.basis(s0, x0, 0).clone(), (k) => {
      k.box('matte', 13, 1.2, 17, { c: C.wood, p: [0, base - 0.6, 0], b: 0.2 });
      for (let row = 0; row < 4; row++) k.box('matte', 2.2, 1.2 + row * 1.3, 16, { c: row % 2 ? C.wood : C.woodL, p: [out * (-3.6 + row * 2.3), base + 0.6 + row * 0.65, 0], b: 0 });
      k.box('cloth', 0.12, 1.3, 16.4, { c: j % 2 ? C.verm : C.indigo, p: [-out * 5.1, base + 0.7, 0], b: 0 });
      for (const e of [-1, 1]) { k.cyl('lacquer', 0.3, 0.3, 14, 7, { c: C.black, p: [out * 4.5, base + 7, e * 8.2], smooth: true }); paperLamp(k, -out * 5, base + 3, e * 8, 0.8, e > 0 ? C.gold : C.verm); }
      roof(k, { w: 4, d: 9.5, y: base + 13.5, h: 2.4, ridge: 0, tile: 1.4, rows: 2, ornament: false, c: j % 2 ? C.tileBrown : C.tile });
    });
    for (let row = 0; row < 4; row++) for (let a = 0; a < [5, 7, 9][q]; a++) {
      const s = s0 + ((a + R() * 0.5) / [5, 7, 9][q] - 0.5) * 14, x = x0 + out * (-3.6 + row * 2.3), h = base + 1.2 + row * 1.3, p = track.at(s0, x, h, o2), off = s - s0;
      put('crowd', p.x + o2.tx * off, p.y, p.z + o2.tz * off, Math.atan2(o2.rx * out, o2.rz * out) + R.range(-0.25, 0.25), R.range(1.3, 1.5), R.pick(colors), null, R.int(8));
    }
  }
  yield;
  const [cx, cz] = centre, m = new THREE.Matrix4().setPosition(cx, SEA, cz);
  around.on(m, (k) => {
    k.blob('matte', 15, 11, 2, { c: C.stoneD, g: C.stoneL, p: [0, -3, 0], s: [1, 0.62, 1.5], moss: true });
    k.box('matte', 13, 1.4, 13, { c: C.stone, p: [0, 6.6, 0], b: 0.3 });
    for (const x of [-4, 4]) for (const z of [-4, 4]) k.cyl('lacquer', 0.55, 0.55, 7, 9, { c: C.verm, p: [x, 10.6, z], smooth: true });
    roof(k, { w: 8, d: 8, y: 14, h: 4.5, tile: 1.1, rows: 3, rafters: true });
    k.cyl('lacquer', 3.2, 3.2, 3.4, 16, { c: C.vermD, p: [0, 10.4, 0], r: [Math.PI / 2, 0, 0], smooth: true }); for (const z of [-1.75, 1.75]) k.cyl('matte', 2.9, 2.9, 0.12, 16, { c: C.cream, p: [0, 10.4, z], r: [Math.PI / 2, 0, 0], smooth: true }); // the great drum
    for (const e of [-1, 1]) { for (const x of [-6.5, 6.5]) k.cyl('lacquer', 0.8, 0.7, 14, 10, { c: C.verm, p: [x, 10, e * 19], smooth: true }); k.box('lacquer', 18, 1.3, 1.5, { c: C.black, p: [0, 17.4, e * 19], b: 0.2 }); k.box('lacquer', 15, 0.8, 1.1, { c: C.verm, p: [0, 15.2, e * 19], b: 0.1 }); k.tube('matte', [[-6.5, 13.4, e * 19], [0, 11.9, e * 19], [6.5, 13.4, e * 19]], 0.7, 7, 14, { c: C.straw }); for (let i = -2; i <= 2; i++) k.box('cloth', 0.7, 2, 0.08, { c: C.white, p: [i * 2.2, 11.2 + Math.abs(i) * 0.4, e * 19], b: 0 }); }
  });
  // tall banners in the water between the stands
  for (let j = 0; j < 8; j++) for (let i = -1; i <= 1; i++) {
    if (j % 4 === 0) continue; // a giant stands here
    const s = ((j + 0.75) / 8) * L + i * 4.5, x = out * (W + 11);
    at(s, x, 0); const base = SEA - o.y, col = colors[(j + i + 7) % colors.length];
    around.on(c.basis(s, x, 0).clone(), (k) => { k.cyl('matte', 0.18, 0.18, 14, 5, { c: C.woodD, p: [0, base + 7, 0], open: true }); k.box('cloth', 0.12, 9, 2.4, { c: col, p: [0, base + 9, 1.35], b: 0 }); k.box('cloth', 0.16, 2, 2, { c: C.cream, p: [0, base + 10.5, 1.35], b: 0 }); k.ball('matte', 0.4, { c: C.gold, p: [0, base + 14.2, 0] }, 6, 5); });
  }
  mesh(around, 'ringaround'); yield;

  giants(c, out, hook); yield;

  /* ---------- the sea: big carp leap out of it, inside the ring and outside ---------- */
  const fish = unit((k) => { k.ball('matte', 1, { c: C.verm, s: [0.55, 0.8, 1.7] }, 8, 6); k.ball('matte', 0.75, { c: C.white, p: [0, 0.25, 0.3], s: [0.66, 0.7, 1.1] }, 8, 6); k.cyl('matte', 0.9, 0.05, 1.3, 4, { c: C.verm, p: [0, 0, -2], r: [Math.PI / 2, 0, 0] }); });
  const carp = [];
  for (let i = 0; i < 28; i++) { const s = ((i + R() * 0.6) / 28) * L, p = track.at(s, i % 2 ? out * (W + R.range(4, 9)) : -out * (W + R.range(4, 12)), 0, o2); carp.push([p.x, SEA, p.z, R() * 40]); }
  root.add(c.flock(fish, carp, 'float u=fract(t*.19+ph*.137)*2.6, a=ph*5.; float air=step(u,1.), v=min(u,1.); p*=1.5*air; float k=(.5-v)*2.2; p.yz=mat2(cos(k),sin(k),-sin(k),cos(k))*p.yz; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; c.y+=sin(v*3.14159)*6.5-1.; c.xz+=vec2(-sin(a),cos(a))*(v-.5)*7.;'));
}

export default { ring: { build } };
