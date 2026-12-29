// Stage sets of the cup Soup to Start: a bowl you race over, a bath house you drive through, a lost stone fox, kites as big as houses.
import * as THREE from 'three';
import { TAU, rng } from '../../core.js';
import { isOpen } from '../../roadkit.js';
import { LANE } from '../../track.js';
import { gust } from '../../roadkit.js';
import { C, Kit, paperLamp, plate, propMat, roof, shoji } from '../props.js';

const circle = (r, n = 24, x = 0, y = 0, sy = 1) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r * sy]);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- shared helpers ---------- */
// A mesh of its own, for what must be seen from across the course or has to move. Its origin is (x, y, z).
function solid(ctx, name, x, y, z, ry, fn) {
  const k = new Kit({ q: ctx.q, print: ctx.print }); k.ao = false; k.snow = false; k.big = true; fn(k);
  const m = new THREE.Mesh(k.build(), propMat.one); m.name = name; m.position.set(x, y, z); m.rotation.y = ry; m.userData.noCast = true; m.receiveShadow = ctx.q > 0; ctx.root.add(m); return m;
}
const moved = (m) => { m.updateMatrix(); m.matrixWorld.copy(m.matrix); };
// Spots beside the roads: free of every lane, not on top of another piece, and clear of the side road mouths.
function ground(ctx) {
  const { track, clear, taken, land } = ctx, o = {};
  const at = (s, x, h = 0) => { track.at(s, x, h, o); return { x: o.x, y: o.y, z: o.z, rx: o.rx, rz: o.rz, tx: o.tx, tz: o.tz }; };
  // d metres beyond the rail on side sd of lane n. ry turns the piece's +z toward the road.
  const spot = (s, sd, d, r, n = 0, up = 30) => {
    const X = n * LANE, p = at(s, X + sd * (track.edge(s, sd, X) + d));
    if (!track.F(X).floor[track.idx(s)] || !clear(p.x, p.y, p.z, r, up, 0, n, s) || taken.some((t) => Math.hypot(t[0] - p.x, t[1] - p.z) < t[2] + r)) return null;
    if (!n && track.branches.some((b) => sd === b.side && (Math.abs(track.delta(s, b.s0)) < 60 || Math.abs(track.delta(s, b.s1)) < 60))) return null;
    taken.push([p.x, p.z, r]); p.ry = Math.atan2(-p.rx * sd, -p.rz * sd); p.g = land.height(p.x, p.z); p.s = s; return p;
  };
  return { at, spot };
}
// A stone foot that carries a piece standing higher than the ground.
const foot = (k, ctx, p, r, c = C.stoneD) => { const d = p.y - Math.max(p.g, ctx.SEA - 3) + 1.5; if (d > 0.4) k.cyl('matte', r * 1.12, r, d, 8, { c, p: [0, -d / 2 - 0.1, 0] }); };
// Run fn in a kit of this stretch of road, standing at spot p and turned to face the road.
const stand = (ctx, name, p, fn) => ctx.kit(name + Math.floor(p.s / 220)).on(new THREE.Matrix4().makeRotationY(p.ry).setPosition(p.x, p.y, p.z), fn);
// Soft round puffs that rise and fade: steam. list: [x, y, z, phase]
function steam(ctx, list, size, rise, colour, alpha = 0.34, speed = 0.11) {
  if (!list.length || !ctx.q) return;
  const g = new THREE.CircleGeometry(1, 10); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  const c = new THREE.Color(colour).convertLinearToSRGB(), n = (v) => v.toFixed(3);
  const m = ctx.flock(g, list, `float f=fract(t*${n(speed)}+ph); vec3 v=normalize(uEye-c), r=normalize(cross(vec3(0.,1.,0.),v)); c.y+=f*${n(rise)}; c.x+=sin(t*.5+ph*17.)*f*3.+f*f*4.; p=(r*position.x+cross(v,r)*position.y)*${n(size)}*(.35+f); vC=vec3(smoothstep(0.,.2,f)*(1.-f)*smoothstep(${n(size * 1.5)},${n(size * 5)},distance(uEye,c)),0.,0.);`, { ...ctx.SOFT, depthWrite: false },
    `float a=max(0.,1.-length(vQ)); a=min(1.,a*1.6)*vC.r*${n(alpha)}; gl_FragColor=vec4(vec3(${n(c.r)},${n(c.g)},${n(c.b)})*a,a);`);
  m.renderOrder = 4; ctx.root.add(m);
}
// Little flat things that tumble down: leaves.
function falling(ctx, n, colour, size, seed) {
  if (!ctx.q) return;
  const R = rng(seed), o = {}, list = [];
  for (let i = 0; i < n; i++) { const s = R() * ctx.N; ctx.track.at(s, R.range(-16, 16), 0, o); list.push([o.x, o.y, o.z, R()]); }
  const g = new THREE.CircleGeometry(1, 4); g.scale(1, 0.34, 1); const c = new THREE.Color(colour), col = []; for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = ctx.flock(g, list, `float f=fract(t*.07+ph); c.y+=13.*(1.-f); c.x+=sin(t*.9+ph*31.)*2.5; c.z+=cos(t*.7+ph*23.)*2.5; float a=t*(1.5+ph*2.); p*=${size.toFixed(2)}; p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy; p.yz*=mat2(.7,.7,-.7,.7);`, { side: THREE.DoubleSide });
  ctx.root.add(m);
}

/* ====================================================================== noodle ====================================================================== */
const NOODLE = 0xffe294, BROTH = 0xd9861f;
// A wavy noodle through the given points.
const strand = (k, pts, r, c = NOODLE) => k.tube('lacquer', pts, r, 6, Math.max(8, pts.length * 3), { c, noAo: true, wear: 0.1 });
function naruto(k, r, o = {}) {
  k.with(o.p || [0, 0, 0], o.ry || 0, 1, () => {
    const petals = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU, q = r * (1 + 0.07 * Math.cos(a * 10)); return [Math.cos(a) * q, Math.sin(a) * q]; }), flat = o.flat ? [-Math.PI / 2, 0, 0] : [0, 0, 0];
    k.with([0, 0, 0], 0, 1, () => {
      const P = (x, y, z) => (o.flat ? [x, z, -y] : [x, y, z]);
      plate(k, 'lacquer', petals, r * 0.34, { c: C.white, r: flat });
      for (const v of o.flat ? [1] : [1, -1]) { const pts = Array.from({ length: 26 }, (_, i) => { const t = i / 25, a = t * TAU * 1.7 * v, q = r * (0.08 + t * 0.62); return P(Math.cos(a) * q, Math.sin(a) * q, v * r * 0.2); }); k.tube('lacquer', pts, r * 0.085, 5, 40, { c: 0xf0607a, noAo: true }); }
    });
  });
}
function bowl(ctx, x, z, R, rim, name, rich) {
  const base = ctx.SEA - 3, H = rim - base, red = 0xc8321f;
  ctx.taken.push([x, z, R + 3]);
  return solid(ctx, name, x, 0, z, 0, (k) => {
    const seg = rich ? 56 : 32, y = (t) => base + H * t;
    // outside, the lip, and the white inside down to under the broth
    k.lathe('lacquer', [[R * 0.42, y(0)], [R * 0.45, y(0.14)], [R * 0.7, y(0.26)], [R * 0.88, y(0.48)], [R * 0.98, y(0.75)], [R * 1.02, y(1)]], seg, { c: red, noAo: true, wear: 0 });
    k.lathe('lacquer', [[R * 1.02, y(1)], [R * 1.0, rim + 1.1], [R * 0.955, rim + 0.6]], seg, { c: C.gold, noAo: true, wear: 0 });
    k.lathe('lacquer', [[R * 0.955, rim + 0.6], [R * 0.9, rim - H * 0.14], [R * 0.8, rim - H * 0.26]], seg, { c: C.cream, noAo: true, wear: 0 });
    // the broth, with a paler ring where the fat floats
    k.lathe('lacquer', [[R * 0.89, rim - 4.2], [R * 0.55, rim - 4.0], [0.1, rim - 4.0]], seg, { c: BROTH, noAo: true, wear: 0 });
    // the meander band every ramen bowl wears: square hooks all round, leaning with the wall
    const n = rich ? 34 : 18, u = TAU * R / n / 6, a0 = rim - 3 * u - 0.8;
    for (let i = 0; i < n; i++) k.with([0, 0, 0], i / n * TAU, 1, () => {
      const zz = R * 1.012, bar = (px, py, w, h) => k.box('lacquer', w * u, h * u, 0.7, { c: C.cream, p: [px * u, a0 + py * u, zz], b: 0, noAo: true, wear: 0 });
      bar(0, 2.5, 5, 0.8); bar(-2.1, 0, 0.8, 5); bar(0, -2.1, 4.2, 0.8); bar(1.7, -0.6, 0.8, 3); bar(0.4, 0.5, 2.6, 0.8);
    });
    for (const t of [0.5, 0.46]) k.torus('lacquer', R * 0.93 + (t - 0.56) * R * 0.4, 0.5, 5, seg, { c: C.cream, p: [0, y(t), 0], r: [Math.PI / 2, 0, 0], noAo: true });
    // what floats in it
    const Q = rng(name.length * 71), spot = (i, r0, r1) => { const a = i * 2.4 + Q() * 0.8, d = R * Q.range(r0, r1); return [Math.cos(a) * d, rim - 3.9, Math.sin(a) * d]; };
    for (let i = 0; i < (rich ? 46 : 14); i++) { const p = spot(i, 0.05, 0.72), a = Q() * TAU, pts = []; for (let j = 0; j < 7; j++) pts.push([p[0] + Math.cos(a) * (j - 3) * R * 0.05 + Math.sin(j * 2.2 + i) * 2.2, p[1] + 0.2 + Math.sin(j * 1.7 + i) * 0.5, p[2] + Math.sin(a) * (j - 3) * R * 0.05 + Math.cos(j * 1.9 + i) * 2.2]); strand(k, pts, R * 0.012); }
    for (let i = 0; i < (rich ? 5 : 2); i++) naruto(k, R * 0.11, { p: spot(i * 5 + 1, 0.4, 0.74), flat: true });
    for (let i = 0; i < (rich ? 5 : 1); i++) { const p = spot(i * 3 + 2, 0.35, 0.72); k.ball('lacquer', R * 0.105, { c: C.white, p: [p[0], p[1] - 1, p[2]], s: [1, 0.55, 1.3], noAo: true }, 14, 8); k.ball('lacquer', R * 0.052, { c: 0xffa41c, p: [p[0], p[1] + R * 0.035, p[2]], s: [1, 0.6, 1.2], noAo: true }, 10, 8); }
    for (let i = 0; i < (rich ? 4 : 1); i++) { const p = spot(i * 7 + 4, 0.45, 0.7); k.cyl('lacquer', R * 0.14, R * 0.14, 1.4, 18, { c: 0x9a5236, p: [p[0], p[1], p[2]], smooth: true }); k.cyl('lacquer', R * 0.095, R * 0.095, 1.6, 16, { c: 0xe2a380, p: [p[0], p[1], p[2]], smooth: true }); k.torus('lacquer', R * 0.05, R * 0.014, 4, 10, { c: 0xf2d8c0, p: [p[0], p[1] + 0.9, p[2]], r: [Math.PI / 2, 0, 0], noAo: true }); }
    for (let i = 0; i < (rich ? 3 : 1); i++) { const a = 3.6 + i * 0.2; k.box('matte', R * 0.2, R * 0.3, 0.5, { c: 0x1d3a2c, p: [Math.cos(a) * R * 0.76, rim - 2 + R * 0.1, Math.sin(a) * R * 0.76], r: [0, -a + Math.PI / 2 + i * 0.1, 0.06 * i], b: 0 }); }
    for (let i = 0; i < (rich ? 70 : 20); i++) { const p = spot(i, 0.05, 0.8); k.torus('lacquer', R * 0.016 + Q() * 0.4, 0.3, 4, 9, { c: i % 3 ? 0x6fae3c : 0xc8e07a, p: [p[0], p[1] + 0.2, p[2]], r: [Math.PI / 2 + Q() * 0.3, 0, 0], noAo: true }); }
  });
}
// The noodle itself: thick strands under and beside a lane from a to b.
function noodleRail(ctx, lane, a, b, thick, seed) {
  const { track } = ctx, o = {}, X = lane * LANE, floor = (s) => track.F(X).floor[track.idx(s)];
  let runs = [], run = [];
  for (let s = a; s <= b; s += 5) { if (floor(s)) run.push(s); else if (run.length) { runs.push(run); run = []; } }
  if (run.length) runs.push(run);
  for (const rows of runs) for (let from = 0; from < rows.length - 1; from += 22) {
    const part = rows.slice(from, from + 23); if (part.length < 3) continue;
    const k = ctx.kit('noodle' + lane + '_' + Math.floor(part[0] / 110)), gap = lane && !floor(part[part.length - 1] + 6);
    for (const [e, h, r, off, ph] of [[-1, -0.35, thick, 0.75, 0], [1, -0.35, thick, 0.75, 2], [-1, -1.7, thick * 1.3, -1.6, 4], [1, -1.7, thick * 1.3, -1.6, 1]]) {
      const pts = part.map((s, i) => { const w = track.edge(s, e, X), sag = gap && i > part.length - 4 ? (i - part.length + 4) ** 2 * 0.5 : 0; track.at(s, X + e * (w + off + Math.sin(s * 0.19 + ph + seed) * 0.45), h + Math.cos(s * 0.23 + ph) * 0.3 - sag, o); return [o.x, o.y, o.z]; });
      strand(k, pts, r);
    }
  }
}
// Giant bowls beside the road, to be met early: a heap of noodles over the rim and chopsticks lifting one bite.
function feast(ctx, x, z, R, rim, name, toX, toZ) {
  bowl(ctx, x, z, R, rim, name, false);
  solid(ctx, name + 'Lift', x, 0, z, Math.atan2(toX - x, toZ - z), (k) => {
    for (let i = 0; i < 26; i++) { const a = i * 2.39, d = R * 0.6 * Math.sqrt((i + 0.5) / 26), c = Math.cos(a), t = Math.sin(a), px = c * d, pz = t * d, h = rim + 3 + (R * 0.6 - d) * 0.45; strand(k, [[px - t * 14, rim - 3, pz + c * 14], [px - t * 6, h, pz + c * 6], [px + t * 3, h - 3, pz - c * 3], [px + t * 13, rim - 3, pz - c * 13]], R * 0.022); }
    const top = rim + R * 0.85;
    for (const e of [-1, 1]) { k.beam('lacquer', [e * 2, top - 2, 3], [e * R * 0.3, top + R * 0.45, -R * 0.45], R * 0.07, { c: 0xb5722f }); k.beam('lacquer', [e * R * 0.22, top + R * 0.32, -R * 0.32], [e * R * 0.31, top + R * 0.47, -R * 0.47], R * 0.08, { c: 0x9c2a1e }); }
    for (let i = 0; i < 9; i++) { const x0 = (i - 4) * R * 0.022; strand(k, [[x0, top, 0], [x0 * 2 + Math.sin(i) * 2, top - R * 0.3, 3], [x0 * 2.6 - Math.sin(i * 2) * 2, top - R * 0.6, 1], [x0 * 3.4, rim - 1, 4]], R * 0.018); }
    naruto(k, R * 0.14, { p: [0, top - 3, 5] });
  });
}
// Over each new pair of currents: an orange curtain with arrows above the fast half, a blue one with bars above the slow half.
function brothSigns(ctx) {
  const { track } = ctx, o = {};
  track.zones.filter((z) => z.type === 'current').forEach((z, i) => {
    const s = z.s0 - 3, w = track.val('w', s), M = ctx.basis(s, 0, 0).clone(), e = M.elements, fast = z.v > 0;
    track.at(s, 1, 0, o); const sx = Math.sign((o.x - e[12]) * e[0] + (o.y - e[13]) * e[1] + (o.z - e[14]) * e[2]) || 1, side = (z.x0 + z.x1 > 0 ? 1 : -1) * sx;
    ctx.kit('broth' + Math.floor(i / 2)).on(M, () => {
      const k = ctx.kit('broth' + Math.floor(i / 2)), cx = side * (w + 0.4) / 2, W = w - 0.4;
      k.cyl('lacquer', 0.45, 0.4, 16, 6, { c: C.black, p: [side * (w + 1.8), 4.5, 0] });
      k.box('lacquer', w + 2.2, 0.7, 0.7, { c: C.black, p: [side * (w + 1.8) / 2, 12.4, 0], b: 0 });
      k.box('glow', W, 4.2, 0.2, { c: fast ? 0xff8a14 : 0x1650a8, p: [cx, 9.7, 0], b: 0 });
      for (const v of [-1, 1]) for (let j = -1; j <= 1; j++) {
        const x = cx + j * W * 0.3, bar = (y, len, a, dx) => k.box('glow', len, 0.6, 0.1, { c: C.white, p: [x + dx, y, v * 0.16], r: [0, 0, a], b: 0 });
        if (fast) for (const y of [8.8, 10.5]) { bar(y, 1.7, 0.75, -0.55); bar(y, 1.7, -0.75, 0.55); } else if (j === 0) for (const y of [8.9, 10.5]) bar(y, W * 0.7, 0, 0);
      }
    });
  });
}
// The wavy stretch is a canal of noodles: broth troughs beside the boards and giant noodles looping over them.
function canal(ctx, a, b) {
  const { track, clear } = ctx, o = {};
  for (const sd of [-1, 1]) {
    let run = [], n = 0;
    const flush = () => {
      if (run.length > 1) {
        const k = ctx.kit('canal' + (sd > 0 ? 'R' : 'L') + n++);
        const strip = (i0, i1, c) => {
          const p = [], nr = [], ix = [];
          run.forEach((r, i) => { p.push(...r[i0], ...r[i1]); nr.push(0, 1, 0, 0, 1, 0); if (i) { const q = i * 2 - 2; if (sd > 0) ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); else ix.push(q, q + 2, q + 1, q + 2, q + 3, q + 1); } });
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setIndex(ix); k.add('lacquer', g, { c, noAo: true, wear: 0 });
        };
        strip(0, 1, BROTH); strip(1, 2, 0xc8321f); strip(2, 3, 0x8e2216);
        for (let j = 0; j < 3; j++) strand(k, run.map((r, i) => { const t = 0.2 + j * 0.3 + Math.sin(i * 1.3 + j * 2) * 0.13; return [r[0][0] + (r[1][0] - r[0][0]) * t, r[0][1] + 0.35 + Math.sin(i * 0.9 + j) * 0.3, r[0][2] + (r[1][2] - r[0][2]) * t]; }), 0.6);
      }
      run = [];
    };
    for (let s = a; s <= b; s += 6) {
      const w = track.edge(s, sd, 0), P = (d, h) => { track.at(s, sd * (w + d), h, o); return [o.x, o.y, o.z]; };
      track.at(s, sd * (w + 11), 0, o);
      if (!clear(o.x, o.y, o.z, 3, 6, 0, 0, s)) { flush(); continue; }
      run.push([P(0.9, 0.45), P(11, 0.45), P(12, 1.5), P(12.6, -5)]);
      if (run.length >= 17) { const last = run[run.length - 1]; flush(); run = [last]; }
    }
    flush();
  }
  for (let s = a + 12, i = 0; s < b; s += 42, i++) {
    if (ctx.fork(s, 20)) continue;
    const w = track.val('w', s);
    ctx.kit('arch' + Math.floor(i / 3)).on(ctx.basis(s, 0, 0).clone(), () => {
      const k = ctx.kit('arch' + Math.floor(i / 3));
      for (let j = 0; j < 3; j++) strand(k, Array.from({ length: 13 }, (_, m) => { const t = m / 12, x = (t * 2 - 1) * (w + 4.5); return [x, -0.5 + Math.pow(Math.sin(t * Math.PI), 0.45) * (13 + j * 1.1) + Math.sin(m * 2 + j * 2) * 0.5, (j - 1) * 1.2 + Math.sin(m * 1.6 + j) * 0.8]; }), 0.55);
      naruto(k, 2.2, { p: [(i % 2 ? 1 : -1) * w * 0.5, 14.2, 0] });
    });
  }
}
const noodle = {
  dress(I, place, R) { if (R() < 0.5) place('house', R.range(1.2, 1.6)); if (R() < 0.45) place('stall', 1.5); if (R() < 0.2) place('house', 1.2); if (R() < 0.7) place('lantern', 1.3); },
  *build(ctx) {
    const { track, q, R, N, clear, land } = ctx, G = ground(ctx), o = {}, puffs0 = [];
    const bridge = track.branches.find((b) => b.id === 'chopsticks'), ladle = track.branches.find((b) => b.id === 'ladle');
    // the great bowl sits under the noodle bridge, inside the sweep of the road
    const pm = G.at(bridge.s0 + 0.5 * (bridge.s1 - bridge.s0), bridge.n * LANE), pw = G.at(track.marks.west, 0);
    const cx = pm.x, cz = pm.z; // the bridge runs right across the middle
    let Rb = 82; for (let i = 0; i < N; i += 4) Rb = Math.min(Rb, Math.hypot(track.f.px[i] - cx, track.f.pz[i] - cz) - track.f.w[i] - 7);
    const rim = 20; bowl(ctx, cx, cz, Rb, rim, 'bowlBig', true); yield;
    // a lump of noodles held up by two chopsticks, high enough to see from the start line; it dips in and out
    const ux = (pw.x - pm.x), uz = (pw.z - pm.z), ul = Math.hypot(ux, uz), tx = cx + ux / ul * Rb * 0.55, tz = cz + uz / ul * Rb * 0.55;
    const lift = solid(ctx, 'chopsticks', tx, 0, tz, Math.atan2(-ux, -uz), (k) => {
      const top = rim + 58;
      for (const s of [-1, 1]) { k.beam('lacquer', [s * 2.2, top - 2, 4], [s * 9, top + 34, -34], 3.4, { c: 0xb5722f }); k.beam('lacquer', [s * 6.4, top + 20, -20], [s * 9.4, top + 36, -36], 3.9, { c: 0x9c2a1e }); }
      for (let i = 0; i < 16; i++) { const a = i * 2.39, x = Math.cos(a) * (1 + i % 5 * 0.8), zz = Math.sin(a) * (1 + i % 4); const pts = [[x * 0.4, top + 1.5 + (i % 3), zz * 0.4 - 1]]; for (let j = 0; j < 8; j++) { const t = j / 7; pts.push([x * (1 + t * 2.4) + Math.sin(j * 2.1 + i) * 1.6, top - 1 - t * (top - rim + 6), zz * (1 + t * 2) + 3 + Math.cos(j * 1.8 + i) * 1.6]); } strand(k, pts, 0.75); }
      naruto(k, 6, { p: [2, top - 6, 5] });
    });
    ctx.hook({ update(t) { lift.position.y = Math.sin(t * 0.55) * 3.2; lift.rotation.z = Math.sin(t * 0.31) * 0.025; moved(lift); } }); yield;
    // the second bowl under the ladle leap, and the ladle that throws you
    const lg = (ladle.gap[0] + ladle.gap[1]) / 2, mid = G.at(ladle.s0 + lg * (ladle.s1 - ladle.s0), ladle.n * LANE);
    let r2 = 30; for (let i = 0; i < N; i += 4) r2 = Math.min(r2, Math.hypot(track.f.px[i] - mid.x, track.f.pz[i] - mid.z) - track.f.w[i] - 5);
    if (r2 > 12) bowl(ctx, mid.x, mid.z, r2, mid.y - 7, 'bowlSmall', false);
    const lip = G.at(ladle.s0 + ladle.gap[0] * (ladle.s1 - ladle.s0) - 3, ladle.n * LANE);
    solid(ctx, 'ladle', lip.x, lip.y - 2.2, lip.z, Math.atan2(lip.tx, lip.tz), (k) => { // a china spoon under the ramp
      k.lathe('lacquer', [[0.1, -4.4], [5, -3.8], [8.2, -1.6], [8.8, 0.2], [8, 0.1], [4.6, -2.6], [0.1, -3.2]], 28, { c: C.white, s: [0.95, 1, 1.5], noAo: true });
      k.tube('lacquer', [[0, -1.5, -11], [0, -3, -20], [0, -1, -30], [0, 8, -38]], 2.1, 10, 24, { c: C.white, noAo: true });
      k.torus('lacquer', 8.4, 0.4, 5, 36, { c: C.indigo, p: [0, 0.15, 0], r: [Math.PI / 2, 0, 0], s: [0.95, 1.5, 1], noAo: true });
    }); yield;
    // two more bowls, met early: one ahead of the start line, one ahead past the first turns
    for (const [from, f, l, big, rim, name] of [[20, 205, -76, 56, 34, 'bowlStart'], [460, 265, 12, 44, 36, 'bowlTurn']]) {
      const a = G.at(from, 0), x = a.x + a.tx * f + a.rx * l, z = a.z + a.tz * f + a.rz * l;
      let r = big; for (const f of track.fs) for (let i = 0; i < f.px.length; i += 4) if (f.floor[i]) r = Math.min(r, Math.hypot(f.px[i] - x, f.pz[i] - z) - f.w[i] - 8);
      if (r > 20) { feast(ctx, x, z, r, rim, name, a.x, a.z); for (let i = 0; i < 6; i++) puffs0.push([x + Math.cos(i * 2.4) * r * 0.5, rim, z + Math.sin(i * 2.4) * r * 0.5, R()]); }
    }
    yield;
    brothSigns(ctx); canal(ctx, track.marks.bulge - 70, track.marks.bulge + 230); yield;
    // noodles carry the noodle bridge, and the wavy stretch of canal is made of them too
    noodleRail(ctx, bridge.n, bridge.s0 + 26, bridge.s1 - 26, 0.62, 1);
    noodleRail(ctx, 0, track.marks.bulge - 120, track.marks.bulge + 120, 0.6, 2); yield;
    // roadside: giant narutomaki, soy bottles, chopsticks across the road, noren gates, pots on the boil
    const puffs = [...puffs0];
    for (let i = 0; i < (q ? 30 : 18); i++) { const a = i * 2.39, d = Math.sqrt((i + 0.5) / 30) * Rb * 0.75; puffs.push([cx + Math.cos(a) * d, rim - 2, cz + Math.sin(a) * d, R()]); }
    let kind = 0;
    for (let s = 120; s < N - 70; s += 47) {
      const sd = R() < 0.5 ? -1 : 1, p = G.spot(s, sd, 6.5, 3.4) || G.spot(s + 9, -sd, 6.5, 3.4); if (!p) continue;
      const n = kind++ % 3;
      if (n === 0) stand(ctx, 'deco', p, (k) => { foot(k, ctx, p, 2.2); k.cyl('lacquer', 2.6, 2.2, 1, 12, { c: C.indigo, p: [0, 0.4, 0], smooth: true }); naruto(k, 3.2, { p: [0, 4, 0] }); });
      else if (n === 1) stand(ctx, 'deco', p, (k) => { foot(k, ctx, p, 2.6); k.lathe('lacquer', [[0.1, 0], [2.5, 0.2], [2.8, 2], [2.6, 5.2], [1.3, 6.8], [1.1, 7.6]], 14, { c: 0x4a2416, noAo: true }); k.lathe('lacquer', [[1.25, 7.5], [1.35, 8.2], [0.8, 8.9], [0.1, 9]], 12, { c: C.verm }); k.tube('lacquer', [[1.2, 8.1, 0], [2.3, 8.5, 0]], 0.28, 6, 4, { c: C.verm }); k.cyl('lacquer', 2.86, 2.72, 2.4, 14, { c: C.cream, p: [0, 3.4, 0], smooth: true }); plate(k, 'lacquer', circle(0.85, 18), 0, { c: C.verm, p: [0, 3.4, 2.95] }); });
      else { stand(ctx, 'deco', p, (k) => { foot(k, ctx, p, 3); k.cyl('matte', 2.8, 2.4, 1.6, 10, { c: C.stone, p: [0, 0.6, 0] }); k.lathe('lacquer', [[2.1, 1.3], [3.2, 2.6], [3.3, 4.6], [3, 5.2]], 14, { c: C.black }); k.cyl('lacquer', 2.9, 2.9, 0.2, 14, { c: BROTH, p: [0, 4.9, 0], smooth: true }); for (const e of [-1, 1]) k.torus('lacquer', 0.7, 0.18, 5, 8, { c: C.black, p: [e * 3.35, 4, 0], r: [Math.PI / 2, 0, 0] }); k.ball('glow', 0.5, { c: 0xff7a2a, p: [0, 1.2, 2.5] }, 8, 6); }); for (let j = 0; j < 3; j++) puffs.push([p.x, p.y + 5, p.z, R()]); }
    }
    yield;
    // a pair of huge chopsticks crossed over the road, and noren curtains on a frame
    let n = 0;
    for (let s = 175; s < N - 150; s += 235) {
      for (let d = 0; d < 90; d += 10) {
        const i = track.idx(s + d), w = track.f.w[i]; if (!ctx.flat(s + d) || ctx.fork(s + d, 45) || Math.abs(track.f.k[i]) > 0.012) continue;
        if (![-1, 1].every((e) => { const p = G.at(s + d, e * (w + 5)); return clear(p.x, p.y, p.z, 2, 24, 0, 0, s + d); })) continue;
        ctx.kit('over' + n).on(ctx.basis(s + d, 0, 0).clone(), (k) => {
          if (n % 2) { for (const e of [-1, 1]) { k.beam('lacquer', [e * (w + 6), -4, e * 0.9], [-e * (w - 1), 23, e * 0.9], 1.7, { c: 0xb5722f }); k.beam('lacquer', [-e * (w - 5), 20.3, e * 0.9], [-e * (w - 1), 23, e * 0.9], 2, { c: C.verm }); } for (let j = 0; j < 7; j++) { const x = (j - 3) * 0.75; strand(k, [[x, 15.4, 0], [x * 1.4 + Math.sin(j) * 0.6, 13.4, 0.3], [x * 1.6, 11.2 + (j % 3) * 0.5, -0.2], [x * 1.5 - 0.3, 9.6 + (j % 2), 0]], 0.3); } }
          else { for (const e of [-1, 1]) k.cyl('lacquer', 0.5, 0.45, 18, 8, { c: C.black, p: [e * (w + 2.6), 5, 0], smooth: true }); k.box('lacquer', w * 2 + 8, 0.8, 0.8, { c: C.black, p: [0, 13.6, 0] }); for (let j = 0; j < 7; j++) { const x = (j - 3) * (w * 2 + 3) / 7; k.box('cloth', (w * 2 + 3) / 7 - 0.3, 3.6, 0.12, { c: j % 2 ? C.verm : C.indigo, p: [x, 11.4, 0], b: 0 }); for (const v of [-1, 1]) plate(k, 'cloth', circle(0.8, 14), 0, { c: C.cream, p: [x, 11.4, v * 0.1], r: [0, v > 0 ? 0 : Math.PI, 0] }); } for (const e of [-1, 1]) paperLamp(k, e * (w + 2.6), 14.8, 0, 0.9); }
        });
        n++; break;
      }
    }
    yield;
    steam(ctx, puffs, 7, 34, ctx.NIGHT ? 0x8f93b8 : 0xfff0dc, 0.3, 0.09);
  },
};

/* ====================================================================== bath ====================================================================== */
// A slipper three metres long, toe toward +z.
function slipper(k, c, s = 1) {
  k.with([0, 0, 0], 0, s, () => {
    plate(k, 'matte', circle(1, 20, 0, 0, 1.75), 0.45, { c: 0xe8c48a, p: [0, 0.3, 0], r: [-Math.PI / 2, 0, 0] });
    k.lathe('cloth', [[1.04, 0], [0.92, 0.6], [0.55, 1], [0.05, 1.12]], 16, { c, p: [0, 0.45, 0.78], s: [1, 1, 0.9], noAo: true });
    k.torus('cloth', 0.62, 0.09, 4, 12, { c: C.white, p: [0, 1.42, 0.78], r: [Math.PI / 2, 0, 0], noAo: true });
  });
}
// The round sign of the bath house: a tub and three lines of steam, facing +z.
function yuSign(k, face = 'glow') {
  plate(k, face, circle(6.2, 32), face === 'glow' ? 0 : 0.3, { c: C.cream, p: [0, 0, 0] }); k.torus('lacquer', 6.3, 0.6, 6, 36, { c: 0xb8332a });
  k.torus('lacquer', 3.6, 0.7, 6, 20, { c: C.verm, p: [0, -0.8, 0.5], r: [0, 0, Math.PI], arc: Math.PI, s: [1, 0.8, 1] });
  for (const x of [-1.9, 0, 1.9]) k.tube('lacquer', [[x, -0.6, 0.5], [x + 0.8, 0.8, 0.5], [x - 0.6, 2.3, 0.5], [x + 0.4, 3.9, 0.5]], 0.42, 6, 14, { c: C.verm });
}
const bath = {
  dress(I, place, R) { if (R() < 0.8) place('house', R.range(1.25, 1.6)); if (R() < 0.6) place('house', 1.2); if (I.r > 34 && R() < 0.3) place('pagoda', 1.05); if (R() < 0.8) place('lantern', 1.4); },
  *build(ctx) {
    const { track, q, R, N, T, SEA, land } = ctx, G = ground(ctx), m = track.marks, puffs = [];
    const s0 = m.porch + 140, s1 = m.porch + 252, mid = (s0 + s1) / 2, half = (s1 - s0) / 2, p = G.at(mid, 0), w = track.val('w', mid), W = w + 3.2;
    const g = Math.max(SEA - 3, land.height(p.x, p.z));
    ctx.taken.push([p.x, p.z, half + 8]);
    // the bath house: the road runs in at one end and out at the other
    const M = ctx.basis(mid, 0, 0).clone();
    const house = solid(ctx, 'bathhouse', 0, 0, 0, 0, (k) => {
      k.on(M, () => {
        const red = 0xb8332a, wall = 0xf0e0bc;
        for (const e of [-1, 1]) {
          // stone footing, a wooden walkway, and walls full of lit windows
          k.box('matte', 7, p.y - g + 2, half * 2 + 3, { c: C.stoneD, g: C.stone, p: [e * (W + 3.5), -(p.y - g) / 2 - 1.1, 0], b: 0 });
          k.box('matte', 8, 0.6, half * 2 + 3, { c: C.wood, p: [e * (W + 3), -0.3, 0], b: 0 });
          for (let z = -half; z <= half + 0.1; z += 9.3) k.box('lacquer', 0.9, 13.5, 0.9, { c: red, p: [e * W, 6.5, z], b: 0.12 });
          for (let z = -half + 4.65, i = 0; z < half; z += 9.3, i++) {
            k.box('matte', 0.5, 2.2, 8.4, { c: C.woodD, p: [e * (W + 0.2), 1.1, z], b: 0 });
            shoji(k, 8.2, 4.8, [e * W, 4.7, z], { cols: 5, rows: 3, ry: -e * Math.PI / 2 });
            k.box('matte', 0.5, 1.6, 8.4, { c: wall, p: [e * (W + 0.2), 8, z], b: 0 });
            shoji(k, 8.2, 2.8, [e * W, 10.4, z], { cols: 6, rows: 2, ry: -e * Math.PI / 2 });
            paperLamp(k, e * (W - 1.2), 8.6, z + 4.6, 0.8, i % 2 ? C.gold : C.verm);
          }
          k.box('lacquer', 0.8, 0.9, half * 2, { c: red, p: [e * W, 12.4, 0] });
          // the outer face, seen from the town
          k.box('matte', 1, 12, half * 2, { c: wall, p: [e * (W + 6), 6, 0], b: 0 });
          for (let z = -half + 5, i = 0; z < half; z += 9.3, i++) { k.on(M, () => shoji(k, 6, 4, [e * (W + 6.6), 4, z], { cols: 4, rows: 3, ry: e * Math.PI / 2 })); shoji(k, 6, 3, [e * (W + 6.6), 9.2, z], { cols: 4, rows: 2, ry: e * Math.PI / 2 }); }
          k.with([e * (W + 6), 12.6, 0], Math.PI / 2, 1, () => roof(k, { w: half + 3, d: 3.8, y: 0, h: 3, ridge: half + 1, tile: 1.3, rows: 3, ornament: false }));
        }
        for (let z = -half; z <= half + 0.1; z += 9.3) k.box('lacquer', W * 2, 0.9, 0.7, { c: red, p: [0, 13.2, z], b: 0.1 });
        // three great roofs over the hall, and a tower in the middle that puffs
        for (const z of [-half * 0.64, 0, half * 0.64]) k.with([0, 0, z], Math.PI / 2, 1, () => roof(k, { w: half * 0.34, d: W + 4, y: 14.4, h: 6.5, ridge: half * 0.14, tile: 1.4, rows: 4, c: C.tileGreen }));
        let y = 20;
        for (const [r, h] of [[9, 7], [6.8, 6.5], [4.8, 6]]) { k.box('lacquer', r * 2, h, r * 2, { c: wall, p: [0, y + h / 2, 0], b: 0.2 }); for (let i = 0; i < 4; i++) k.with([0, 0, 0], i * Math.PI / 2, 1, () => { for (const x of [-0.55, 0, 0.55]) shoji(k, r * 0.46, h * 0.55, [x * r, y + h * 0.5, r + 0.1], { cols: 2, rows: 3 }); for (const x of [-1, 1]) k.box('lacquer', 0.6, h, 0.6, { c: red, p: [x * r, y + h / 2, r], b: 0.1 }); }); roof(k, { w: r + 3.4, d: r + 3.4, y: y + h, h: 3.4, tile: 1, rows: 3 }); y += h + 2.6; }
        // the chimney, and a giant slipper where a weathercock would be
        k.cyl('matte', 3.4, 2.6, 46, 14, { c: 0x9a5a48, p: [-(W + 16), 21, 18], smooth: true }); for (const yy of [30, 42]) k.cyl('lacquer', 3.2, 3.1, 1.4, 14, { c: C.cream, p: [-(W + 16), yy, 18], smooth: true });
        k.cyl('lacquer', 0.4, 0.4, 8, 8, { c: C.black, p: [0, y + 3, 0], smooth: true }); k.with([0, y + 6, 0], Math.PI / 2, 4.2, () => slipper(k, C.verm));
        // both doors: a red frame, curtains high above the carts, and the steam sign
        for (const v of [-1, 1]) k.with([0, 0, v * (half + 1.2)], v > 0 ? 0 : Math.PI, 1, () => {
          for (const e of [-1, 1]) { k.box('lacquer', 1.8, 16, 1.8, { c: red, p: [e * W, 7.5, 0], b: 0.25 }); k.box('matte', 7.4, 12.4, 0.8, { c: wall, p: [e * (W + 4.6), 6.2, -0.4], b: 0 }); shoji(k, 4.4, 5.4, [e * (W + 4.6), 5.4, 0.2], { cols: 3, rows: 4 }); paperLamp(k, e * (W - 1.6), 8.4, 1.4, 1.3); }
          k.box('lacquer', W * 2 + 3, 1.6, 1.8, { c: red, p: [0, 14.4, 0], b: 0.25 });
          for (let j = 0; j < 6; j++) { const x = (j - 2.5) * (W * 2 - 2) / 6; k.box('cloth', (W * 2 - 2) / 6 - 0.35, 3.8, 0.12, { c: C.indigo, p: [x, 11.6, 0.3], b: 0 }); if (j === 2 || j === 3) continue; plate(k, 'cloth', circle(0.9, 14), 0, { c: C.cream, p: [x, 11.6, 0.4] }); }
          roof(k, { w: W + 8, d: 4.6, y: 15.4, h: 4, ridge: W + 3, tile: 1.1, rows: 3, rafters: true });
          k.with([0, 24.4, 1.6], 0, 1, () => yuSign(k));
        });
      });
    });
    house.receiveShadow = q > 0; yield;
    { const at = (x, y, z) => V(x, y, z).applyMatrix4(M); for (let i = 0; i < 9; i++) { const c = at(-(W + 16), 45, 18); puffs.push([c.x, c.y, c.z, i / 9]); } for (let i = 0; i < 8; i++) { const c = at((i % 2 ? 1 : -1) * (W + 8), 4, -half + i * half / 4); puffs.push([c.x, c.y, c.z, R()]); } }
    // the gate of the bath town, met in the first seconds: the sign of the house to come, and a slipper on each post
    { const s = 230, gw = track.val('w', s) + 2.6;
      ctx.kit('bathgate').on(ctx.basis(s, 0, 0).clone(), (k) => k.with([0, 0, 0], 0, 1, () => {
        for (const e of [-1, 1]) { k.box('lacquer', 1.6, 17, 1.6, { c: 0xb8332a, p: [e * gw, 6.5, 0], b: 0.25 }); k.with([e * gw, 14.8, 0], -e * 0.35, 2, () => slipper(k, e > 0 ? C.verm : 0x2f8a6a)); paperLamp(k, e * (gw - 1.8), 9, 0, 1.3); }
        k.box('lacquer', gw * 2 + 3, 1.4, 1.4, { c: 0xb8332a, p: [0, 13.2, 0], b: 0.25 });
        for (let j = 0; j < 6; j++) k.box('cloth', (gw * 2 - 2) / 6 - 0.35, 2.6, 0.12, { c: C.indigo, p: [(j - 2.5) * (gw * 2 - 2) / 6, 11.2, 0], b: 0 });
        k.with([0, 13.4, 0.9], 0, 0.65, () => yuSign(k, 'lacquer'));
      }));
      for (const e of [-1, 1]) { const a = G.at(s, e * (gw + 1)); for (let i = 0; i < 3; i++) puffs.push([a.x, a.y, a.z, i / 3]); } }
    yield;
    // warm floods are announced: the steam sign at both kerbs before the lip, and geysers along the water
    const jets = [];
    track.zone('flood').forEach((z, n) => {
      const lip = track.zone('ramp').find((r) => Math.abs(track.delta(r.s1, z.s0)) < 20), s = (lip ? lip.s0 : z.s0) - 14;
      for (const sd of [-1, 1]) ctx.kit('floodsign' + n).on(ctx.basis(s, sd * (track.edge(s, sd) + 2.2), 0).clone(), (k) => k.with([0, 0, 0], 0, 1, () => {
        k.box('lacquer', 0.6, 14, 0.6, { c: 0xb8332a, p: [0, 1, 0], b: 0.1 }); k.with([0, 10, 0], 0, 0.55, () => yuSign(k, 'lacquer'));
      }));
      for (let u = z.s0 + 4; u < z.s1; u += 24) for (const sd of [-1, 1]) { const a = G.at(u, sd * (track.val('w', u) + 1.6)); for (let i = 0; i < 9; i++) jets.push([a.x, a.y, a.z, i / 9 + u * 0.013 % 0.1]); }
    });
    steam(ctx, jets, 3.2, 24, ctx.NIGHT ? 0xdce8ff : 0xffffff, 0.8, 0.55);
    yield;
    // the row of slippers on the way in, two by two and all the wrong way round
    for (let s = m.porch + 20, i = 0; s < s0 - 8; s += 8.5, i++) for (const sd of [-1, 1]) {
      const a = G.spot(s, sd, 3.4, 1.9); if (!a) continue;
      ctx.kit('slippers' + Math.floor(i / 5)).on(ctx.basis(s, sd * (track.edge(s, sd) + 3.4), 0).clone(), (k) => { k.box('matte', 5, 0.5, 8, { c: C.woodD, p: [0, -0.3, 0], b: 0.1 }); foot(k, ctx, a, 1.6, C.woodD); for (const x of [-1.15, 1.15]) k.with([x, 0, 0], sd < 0 && i % 3 === 1 ? 0 : Math.PI, 1, () => slipper(k, [C.verm, C.indigo, 0x2f8a6a, C.gold][i % 4])); });
    }
    yield;
    // roadside: hot pools with bathers, towers of buckets, towels on lines, inns at the kerb
    const heads = []; let kind = 0;
    for (let s = 110; s < N - 60; s += 31) {
      if (s > s0 - 100 && s < s1 + 15) continue;
      const sd = R() < 0.5 ? -1 : 1, n = kind++ % 4, far = n === 0 ? 10 : 6.5, rr = n === 0 ? 7 : n === 3 ? 6 : 3;
      const a = G.spot(s, sd, far, rr) || G.spot(s + 7, -sd, far, rr); if (!a) continue;
      if (n === 0) { // a small open bath
        stand(ctx, 'pool', a, (k) => { foot(k, ctx, a, 6.2); k.cyl('lacquer', 5.6, 5.6, 0.5, 18, { c: 0x6fc4c0, p: [0, 0.15, 0], smooth: true }); for (let i = 0; i < 14; i++) { const t = i / 14 * TAU; k.blob('matte', 1.25, i + (s | 0), 1, { c: 0x6e6a70, g: 0xb0a89c, p: [Math.cos(t) * 6, 0.3, Math.sin(t) * 6], s: [1, 0.75, 1], noAo: true }); } k.cyl('matte', 0.9, 0.75, 1.1, 10, { c: C.woodL, p: [6.4, 1.3, -1] }); });
        for (let j = 0; j < 3; j++) { const t = R() * TAU; heads.push([a.x + Math.cos(t) * R.range(1, 3.5), a.y + 0.6, a.z + Math.sin(t) * R.range(1, 3.5), R() * TAU]); }
        for (let j = 0; j < 4; j++) puffs.push([a.x + R.range(-3, 3), a.y + 0.6, a.z + R.range(-3, 3), R()]);
      } else if (n === 1) stand(ctx, 'tubs', a, (k) => { foot(k, ctx, a, 2.4); const bucket = (x, y, z) => { k.cyl('matte', 1.15, 1.35, 1.7, 12, { c: C.woodL, p: [x, y + 0.85, z], smooth: true }); for (const yy of [0.35, 1.35]) k.cyl('lacquer', 1.34, 1.34, 0.18, 12, { c: C.bronze, p: [x, y + yy, z], smooth: true }); }; for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) bucket((i - (2 - row) / 2) * 2.7, row * 1.75, 0); });
      else if (n === 2) stand(ctx, 'towels', a, (k) => { foot(k, ctx, a, 1); for (const x of [-3, 3]) k.cyl('matte', 0.2, 0.16, 6.4, 6, { c: C.woodD, p: [x, 3, 0] }); k.box('matte', 6.6, 0.14, 0.14, { c: C.woodD, p: [0, 5.9, 0], b: 0 }); for (let i = 0; i < 4; i++) k.box('cloth', 1.15, 2.2 + (i % 2) * 0.7, 0.08, { c: [C.white, C.indigo, C.white, C.verm][i], p: [-2.1 + i * 1.4, 4.7 - (i % 2) * 0.35, 0], b: 0 }); });
      else { stand(ctx, 'inn', a, (k) => { foot(k, ctx, a, 4.6, C.stone); k.box('matte', 8, 5.2, 4.6, { c: C.plaster, p: [0, 2.6, 0], b: 0.1 }); for (const x of [-2.2, 2.2]) shoji(k, 2.8, 2.8, [x, 2.2, 2.35], { cols: 3, rows: 3 }); k.box('matte', 8.4, 0.35, 5, { c: C.woodD, p: [0, 5.3, 0] }); k.box('matte', 7, 3, 3.8, { c: C.woodL, p: [0, 7, 0], b: 0.1 }); for (const x of [-2, 0, 2]) shoji(k, 1.6, 2, [x, 7, 1.95], { cols: 2, rows: 2 }); roof(k, { w: 5.4, d: 3.4, y: 8.6, h: 2.8, ridge: 3, tile: 0.9, rows: 3 }); for (let i = -2; i <= 2; i++) k.box('cloth', 1.05, 1.3, 0.1, { c: i % 2 ? C.verm : C.indigo, p: [i * 1.15, 4.25, 2.6], b: 0 }); paperLamp(k, -3.9, 3.8, 3, 0.7); paperLamp(k, 3.9, 3.8, 3, 0.7); }); }
    }
    yield;
    for (const z of track.zone('flood')) for (let s = z.s0; s < z.s1; s += 9) for (const sd of [-1, 1]) { const a = G.at(s, sd * (track.val('w', s) + 1)); puffs.push([a.x, a.y, a.z, R()]); }
    // the open-air bath: a wooden rim, boulders, steam and the regulars leaning on it
    const tub = track.branches.find((b) => b.id === 'tub'), tl = tub.s1 - tub.s0;
    for (let s = tub.s0 + tub.flood[0] * tl, i = 0; s < tub.s0 + tub.flood[1] * tl; s += 4, i++) for (const sd of [-1, 1]) {
      const x = tub.n * LANE + sd * (tub.w + 0.9), a = G.at(s, x);
      if (!ctx.clear(a.x, a.y, a.z, 0.5, 8, 0, tub.n, s)) continue;
      ctx.kit('tub' + Math.floor(i / 12)).on(ctx.basis(s, x, 0).clone(), (k) => {
        k.box('matte', 1.1, 1.1, 4.1, { c: i % 2 ? C.woodL : C.wood, p: [0, 0.1, 0], b: 0.2 });
        if (i % 3 === 0) k.blob('matte', 1.3, i * 2 + sd, 1, { c: 0x6e6a70, g: 0xb0a89c, p: [sd * 1.5, 0, 0], s: [1, 0.8, 1], noAo: true });
      });
      if ((i + (sd > 0 ? 2 : 0)) % 5 === 1) { const h = G.at(s, x + sd * 1.8); heads.push([h.x, h.y + 0.5, h.z, R() * TAU]); }
      if (i % 2 === (sd > 0 ? 0 : 1)) puffs.push([a.x, a.y + 0.4, a.z, R()]);
    }
    // bathers who bob, each with a folded towel on the head
    if (heads.length) {
      const k = new Kit({ q, print: ctx.print }); k.ao = false; k.snow = false;
      k.ball('matte', 0.95, { c: C.skin, p: [0, 0.4, 0] }, 9, 7); k.box('cloth', 1.1, 0.4, 0.9, { c: C.white, p: [0, 1.4, 0], b: 0.15 }); for (const e of [-1, 1]) k.box('lacquer', 0.3, 0.07, 0.05, { c: C.black, p: [e * 0.36, 0.55, 0.92], b: 0 }); k.ball('matte', 0.16, { c: C.pink, p: [0, 0.3, 0.95] }, 6, 5);
      const crew = new THREE.InstancedMesh(k.build(), propMat.many, heads.length), D = new THREE.Object3D(); crew.frustumCulled = false; crew.name = 'bathers';
      const pose = (t) => { heads.forEach(([x, y, z, ph], i) => { D.position.set(x, y + Math.sin(t * 1.3 + ph) * 0.18, z); D.rotation.y = ph + Math.sin(t * 0.4 + ph * 3) * 0.7; D.updateMatrix(); crew.setMatrixAt(i, D.matrix); }); crew.instanceMatrix.needsUpdate = true; };
      pose(0); ctx.root.add(crew); ctx.hook({ update: pose });
    }
    steam(ctx, puffs, 5, 20, ctx.NIGHT ? 0xaaaed0 : 0xfff2e4, 0.45, 0.13);
  },
};

/* ====================================================================== bamboo ====================================================================== */
const STONE = 0xb4ac9c, MOSSY = 0x7d8a5a;
// A sitting stone fox, about 9 units tall, facing +z. headless: the head is built apart so that it can turn.
function stoneFox(k, headless) {
  k.blob('matte', 2.6, 5, 2, { c: MOSSY, g: STONE, amp: 0.08, p: [0, 2.3, -0.6], s: [0.95, 1.05, 1.1], noAo: true });
  k.cyl('matte', 1.9, 1.15, 4.6, 14, { c: STONE, p: [0, 4.2, 0.2], r: [0.12, 0, 0], smooth: true });
  for (const e of [-1, 1]) { k.cyl('matte', 0.55, 0.42, 4.4, 9, { c: STONE, p: [e * 0.95, 2.2, 1.7], smooth: true }); k.ball('matte', 0.66, { c: STONE, p: [e * 0.95, 0.35, 2.1], s: [1, 0.6, 1.35] }); k.blob('matte', 1.25, 9 + e, 1, { c: STONE, amp: 0.1, p: [e * 1.9, 1.4, -0.4], s: [0.75, 1.1, 1.4] }); }
  k.tube('matte', [[0, 1.2, -2.6], [1.8, 1.8, -3.9], [2.9, 4.4, -3.6], [2.4, 7, -3]], 0.85, 9, 18, { c: STONE }); k.ball('matte', 1.25, { c: C.cream, p: [2.3, 7.6, -2.9], s: [1, 1.4, 1] });
  plate(k, 'cloth', [[-1.7, 0.4], [1.7, 0.4], [1.1, -1.6], [0, -2.2], [-1.1, -1.6]], 0, { c: C.verm, p: [0, 5.6, 1.9], r: [-0.12, 0, 0] }); k.torus('cloth', 1.32, 0.24, 6, 20, { c: C.verm, p: [0, 6.1, 0.45], r: [Math.PI / 2 + 0.12, 0, 0], noAo: true });
  if (!headless) foxHead(k, 6.7);
}
function foxHead(k, y) {
  k.with([0, y, 0.5], 0, 1, () => {
    k.ball('matte', 1.6, { c: STONE, p: [0, 1, 0], s: [1.05, 0.95, 1] }, 16, 12);
    k.cyl('matte', 0.95, 0.22, 2.2, 12, { c: STONE, p: [0, 0.6, 1.9], r: [Math.PI / 2, 0, 0], smooth: true }); k.ball('lacquer', 0.3, { c: C.black, p: [0, 0.62, 3.05] });
    for (const e of [-1, 1]) {
      k.cyl('matte', 0.72, 0.02, 2.1, 4, { c: STONE, p: [e * 0.98, 2.95, -0.15], r: [0, 0, -e * 0.28] }); k.cyl('lacquer', 0.4, 0.02, 1.3, 4, { c: C.verm, p: [e * 0.98, 2.8, 0.2], r: [0, 0, -e * 0.28] });
      // eyes shut tight, one brow up: it has no idea
      k.box('lacquer', 0.75, 0.13, 0.1, { c: C.black, p: [e * 0.68, 1.3, 1.47], r: [0, e * 0.4, e * 0.16], b: 0 }); k.box('lacquer', 0.8, 0.14, 0.1, { c: C.verm, p: [e * 0.7, 1.82 + (e > 0 ? 0.28 : 0), 1.32], r: [0, e * 0.45, e > 0 ? 0.35 : -0.05], b: 0 });
    }
  });
}
// A board with a big arrow on it, pointing along +x (dir 1) or -x. It faces +z and -z.
function arrow(k, y, dir, size = 1) {
  k.with([0, y, 0], 0, size, () => {
    k.box('matte', 6.4, 2.8, 0.4, { c: 0xf2dfb0, p: [0, 0, 0], b: 0.12 });
    for (const v of [-1, 1]) plate(k, 'lacquer', [[-2.3, -0.4], [0.6, -0.4], [0.6, -1.05], [2.6, 0], [0.6, 1.05], [0.6, 0.4], [-2.3, 0.4]], 0, { c: C.verm, p: [0, 0, v * 0.24], r: [0, v > 0 ? 0 : Math.PI, dir * v > 0 ? 0 : Math.PI] });
  });
}
// A stand of tall bare stems with a little leaf at the top: a few hundred triangles, so the forest can be deep and high.
function culms(seed) {
  const R = rng(seed), P = [], Col = [], c = new THREE.Color();
  const tri = (a, b, d, hex) => { c.setHex(hex); for (const v of [a, b, d]) { P.push(v[0], v[1], v[2]); Col.push(c.r, c.g, c.b); } };
  for (let n = 0; n < 6; n++) {
    const a = n * 2.4, d = n ? 0.8 + R() * 1.8 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, h = R.range(22, 33), r = R.range(0.22, 0.38), lx = R.range(-1.6, 1.6), lz = R.range(-1.6, 1.6), col = R.pick([0x7fa83c, 0x5f9040, 0x9ab44a, 0x46763a]);
    const at = (t, u, w) => [x + lx * t * t + Math.cos(u) * w, h * t, z + lz * t * t + Math.sin(u) * w];
    for (let j = 0; j < 3; j++) for (let e = 0; e < 4; e++) {
      const t0 = j / 3, t1 = (j + 0.97) / 3, u = e * TAU / 4 + n, v = u + TAU / 4, r0 = r * (1 - t0 * 0.5), r1 = r * (1 - t1 * 0.5), sh = e < 2 ? col : new THREE.Color(col).multiplyScalar(0.7).getHex();
      tri(at(t0, u, r0 * 1.18), at(t1, v, r1), at(t0, v, r0 * 1.18), sh); tri(at(t0, u, r0 * 1.18), at(t1, u, r1), at(t1, v, r1), sh);
    }
    for (let j = 0; j < 8; j++) {
      const q_ = at(R.range(0.55, 1.02), 0, 0), u = R() * TAU, L = R.range(1.4, 2.8), mx = q_[0] + Math.cos(u) * L, mz = q_[2] + Math.sin(u) * L, y = q_[1] + R.range(-0.8, 0.5), wx = -Math.sin(u) * 0.4, wz = Math.cos(u) * 0.4;
      tri(q_, [mx + wx, y, mz + wz], [mx - wx, y - 0.2, mz - wz], R.pick([0x86b43e, 0x5c8c34, 0xa8c850])); tri([mx + wx, y, mz + wz], [q_[0] + Math.cos(u) * L * 1.9, y - 1, q_[2] + Math.sin(u) * L * 1.9], [mx - wx, y - 0.2, mz - wz], 0x74a238);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3)); g.computeVertexNormals(); return g;
}
const bamboo = {
  dress(I, place, R) { if (R() < 0.5) place('lantern', 1.4); if (R() < 0.18) place('house', 1.2); if (R() < 0.6) place('rock', R.range(1, 2.4)); },
  *build(ctx) {
    const { track, q, R, N, T, SEA, land, grow } = ctx, G = ground(ctx), o = {}, m = track.marks;
    // the lost fox sits in the middle of the east loop, and the road goes all round it
    const cs = [m.north0 + 40, m.north1 - 40, m.north0 + 200].map((s) => G.at(s, 0));
    let fx = 0, fz = 0; for (const c of cs) { fx += c.x / 3; fz += c.z / 3; }
    const room = (x, z) => { let d = 1e9; for (const [f, a, b] of [[track.f, 0, N], ...track.branches.map((b) => [b.f, b.s0, b.s1])]) for (let i = a; i < b; i += 4) d = Math.min(d, Math.hypot(f.px[i % N] - x, f.pz[i % N] - z) - f.w[i % N]); return d; };
    let best = [fx, fz, room(fx, fz)]; for (let x = fx - 80; x <= fx + 80; x += 10) for (let z = fz - 80; z <= fz + 80; z += 10) { const d = Math.min(room(x, z), 30); if (d > best[2] + 0.5) best = [x, z, d]; }
    [fx, fz] = best; const sc = Math.max(2.8, Math.min(4.6, best[2] / 6.5)), gy = Math.max(SEA + 2, land.height(fx, fz)), from = G.at(m.north0 - 30, 0), ry = Math.atan2(from.x - fx, from.z - fz), base = Math.max(gy, from.y - 4) + 17;
    ctx.taken.push([fx, fz, 6 * sc]);
    // clearings, so that the lost fox can be seen from the road
    { let last = -999, got = 0; // wherever the road heads at the fox, the forest opens in a long ride toward it
      for (let s = 0; s < N && got < 6; s += 10) {
        const c = G.at(s, 0), dx = fx - c.x, dz = fz - c.z, d = Math.hypot(dx, dz); if (s - last < 90 || d < 50 || d > 330 || (dx * c.tx + dz * c.tz) / d < 0.9) continue; last = s; got++;
        for (let t = 8; t < d - 6 * sc; t += 9) ctx.taken.push([c.x + dx / d * t, c.z + dz / d * t, 7 + t / d * 8]);
      } }
    solid(ctx, 'fox', fx, base, fz, ry, (k) => {
      k.cyl('matte', 5 * sc, 4.6 * sc, base - gy + 4, 12, { c: C.stoneD, g: C.stone, p: [0, -(base - gy + 4) / 2, 0] }); k.box('matte', 8.4 * sc, 0.8 * sc, 8.4 * sc, { c: C.stone, p: [0, 0, 0], moss: true });
      k.with([0, 0.4 * sc, 0], 0, sc, () => stoneFox(k, true));
      // it holds up the arrow itself, and the arrow points back the way you came
      k.with([-5.2 * sc, 0, 2 * sc], 0, sc * 0.7, () => { k.cyl('matte', 0.35, 0.3, 11, 8, { c: C.woodD, p: [0, 5, 0] }); arrow(k, 11.4, -1, 1.5); });
    });
    const head = solid(ctx, 'foxhead', fx, base + 0.4 * sc, fz, ry, (k) => k.with([0, 0, 0], 0, sc, () => foxHead(k, 6.7)));
    ctx.hook({ update(t) { const u = (t + 100) % 9; head.rotation.y = ry + Math.sin(t * 0.7) * 0.55; head.rotation.z = u > 6 ? Math.sin((u - 6) / 3 * Math.PI) * 0.09 : 0; moved(head); } }); yield;
    // and it is here too, dead ahead of the start line. Nobody can say how.
    {
      const a = G.at(0, 0), l = Math.hypot(a.tx, a.tz);
      for (let d = 210; d < 420; d += 12) {
        const x = a.x + a.tx / l * d, z = a.z + a.tz / l * d; if (room(x, z) < 16) continue;
        const g = Math.max(SEA - 2, land.height(x, z)), y = Math.max(g, a.y) + 14;
        ctx.taken.push([x, z, 16]); for (let t = 80; t < d - 20; t += 9) ctx.taken.push([a.x + a.tx / l * t, a.z + a.tz / l * t, t > d - 110 ? 12 : 4]);
        solid(ctx, 'fox2', x, y, z, Math.atan2(a.x - x, a.z - z) + 0.35, (k) => {
          k.cyl('matte', 9, 8, y - g + 4, 10, { c: C.stoneD, g: C.stone, p: [0, -(y - g + 4) / 2, 0] }); k.with([0, 0, 0], 0, 2.8, () => stoneFox(k, false));
          k.with([9.5, 0, 3], 0, 1.8, () => { k.cyl('matte', 0.35, 0.3, 11, 8, { c: C.woodD, p: [0, 5, 0] }); arrow(k, 11.4, 1, 1.3); });
        });
        break;
      }
    } yield;
    // the forest closes in: more bamboo right at the kerb, taller behind
    const lanes = [[0, 0, N], ...track.branches.map((b) => [b.n, b.s0 + 24, b.s1 - 24])];
    for (const [lane, a, b] of lanes) for (let s = a; s < b; s += [18, 14, 12][q]) for (const sd of [-1, 1]) {
      if (!lane && track.branches.some((c) => sd === c.side && ((s > c.s0 - 70 && s < c.s0 + 50) || (s > c.s1 - 50 && s < c.s1 + 50)))) continue;
      const X = lane * LANE, w = track.edge(s, sd, X), d = R.range(3, 7.5);
      track.at(s + R.range(-2, 2), X + sd * (w + d), 0, o); const y = land.ground(o.x, o.z);
      if (y != null && o.y - y < 9 && ctx.clear(o.x, o.y, o.z, 1.4, 20) && !ctx.taken.some((t) => Math.hypot(t[0] - o.x, t[1] - o.z) < t[2])) grow('bamboo', o.x, y - 0.3, o.z, R.range(0.95, 1.35));
    }
    yield;
    // behind the leaves, the tall stems: in chunks, so that what is behind you is not drawn
    {
      const geo = [culms(5), culms(9)], mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x16240c }), D = new THREE.Object3D(), bins = new Map();
      const mouths = track.branches.flatMap((c) => [c.s0, c.s1]);
      for (let s = 40, i = 0; s < N; s += [26, 21, 18][q], i++) for (const sd of [-1, 1]) for (const [d0, d1] of q ? [[8, 13], [17, 30]] : [[9, 18]]) {
        if (d0 < 12 && mouths.some((m_) => Math.abs(track.delta(s, m_)) < 55)) continue;
        track.at(s + R.range(-4, 4), sd * (track.edge(s, sd) + R.range(d0, d1)), 0, o); const y = land.ground(o.x, o.z), k = R.range(0.8, 1.15);
        if (y == null || o.y - y > 9 || y - o.y > 12 || room(o.x, o.z) < 6.5 || ctx.taken.some((t) => Math.hypot(t[0] - o.x, t[1] - o.z) < t[2] + 3)) continue;
        const key = s / 300 | 0; if (!bins.has(key)) bins.set(key, []); D.position.set(o.x, y - 0.5, o.z); D.rotation.y = R() * TAU; D.scale.set(1, k, 1); D.updateMatrix(); bins.get(key).push(D.matrix.clone());
      }
      for (const [key, list] of bins) { const mesh = new THREE.InstancedMesh(geo[key & 1], mat, list.length); mesh.name = 'culms'; list.forEach((m_, i) => mesh.setMatrixAt(i, m_)); mesh.computeBoundingSphere(); mesh.userData.noCast = true; ctx.root.add(mesh); }
    }
    yield;
    // light falling between the stems, thickest where the race begins
    {
      const P = [], Col = [], I = [], v = new THREE.Vector3();
      for (let s = 55, i = 0; s < N - 60; s += s < 600 ? 34 : 90, i++) {
        const sd = i % 3 ? -1 : 1, w = track.edge(s, sd), M = ctx.basis(s, sd * w * 0.5, 0), top = R.range(20, 26), lean = sd * R.range(7, 11), half = R.range(1, 2.2), k = P.length / 3;
        for (const [y, x, b] of [[0, 0, 0.05], [top, lean, 0.34]]) for (const [dx, f_] of [[-half, 0], [0, 1], [half, 0]]) { v.set(x + dx * (y ? 0.6 : 1.5), y, 0).applyMatrix4(M); P.push(v.x, v.y, v.z); Col.push(b * f_, b * f_ * 0.9, b * f_ * 0.5); }
        I.push(k, k + 1, k + 4, k, k + 4, k + 3, k + 1, k + 2, k + 5, k + 1, k + 5, k + 4);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3)); g.setIndex(I);
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); mesh.name = 'shafts'; mesh.userData.noCast = true; ctx.root.add(mesh);
    }
    // over every door that changes, a sign high enough to read from far off: green arrow open, red cross shut
    for (const b of track.branches) if (b.laps) {
      const s = b.s0 + 3, at = G.at(s, b.n * LANE), ry = Math.atan2(-at.tx, -at.tz);
      const [yes, no] = [true, false].map((on) => solid(ctx, on ? 'dooropen' : 'doorshut', at.x, at.y + 16.5, at.z, ry, (k) => {
        k.cyl('glow', 3.6, 3.6, 0.4, 20, { c: on ? 0x39e06a : 0xff3a28, r: [Math.PI / 2, 0, 0] }); k.torus('lacquer', 3.7, 0.3, 5, 24, { c: C.black });
        if (on) plate(k, 'matte', [[-0.8, -2.4], [0.8, -2.4], [0.8, 0], [2.1, 0], [0, 2.6], [-2.1, 0], [-0.8, 0]], 0, { c: C.white, p: [0, 0, 0.35] });
        else for (const r of [-1, 1]) k.box('matte', 5.2, 1.1, 0.2, { c: C.white, p: [0, 0, 0.35], r: [0, 0, r * Math.PI / 4], b: 0 });
      }));
      const show = (lap) => { const on = isOpen(b, lap); yes.visible = on; no.visible = !on; };
      show(0); ctx.hook({ update(t, dt, lap) { show(lap); } });
    }
    yield;
    // and somebody else is lost in here: a panda as big as a house, leaning out of the stems with a shoot
    // on the outside of the first bend, looking down the straight the carts come from
    for (let s = 336; s < 460; s += 8) {
      const a = G.spot(s, 1, 8, 7); if (!a || a.g < a.y - 9) continue;
      const from = track.at(s - 80, 0, 0, {}), BIG = 1.35; a.ry = Math.atan2(from.x - a.x, from.z - a.z);
      const white = 0xf4f0e4;
      const body = solid(ctx, 'panda', a.x, a.y, a.z, a.ry, (k) => {
        foot(k, ctx, a, 6);
        k.ball('matte', 4.6, { c: white, p: [0, 4, 0], s: [1.1, 1, 0.9] }, 14, 10);
        for (const e of [-1, 1]) { k.ball('matte', 2.1, { c: C.black, p: [e * 4, 5, 1.6], s: [0.8, 1.5, 0.9] }, 10, 8); k.ball('matte', 2.2, { c: C.black, p: [e * 3, 1.2, 3], s: [1, 0.8, 1.3] }, 10, 8); }
        k.cyl('lacquer', 0.55, 0.65, 13, 7, { c: 0x9ab84a, p: [0, 6.2, 4.6], r: [0, 0, 0.9] });
      });
      const head = solid(ctx, 'pandahead', a.x, a.y + 10 * BIG, a.z, a.ry, (k) => {
        k.ball('matte', 3.6, { c: white, p: [0, 1, 0.6], s: [1.12, 0.95, 1] }, 16, 12);
        for (const e of [-1, 1]) { k.ball('matte', 1.35, { c: C.black, p: [e * 3, 4, 0.2] }, 10, 8); k.ball('matte', 1.15, { c: C.black, p: [e * 1.45, 1.5, 3.7], s: [0.85, 1.2, 0.5] }, 10, 8); k.ball('glow', 0.35, { c: white, p: [e * 1.3, 1.7, 4.35] }, 8, 6); }
        k.ball('lacquer', 0.6, { c: C.black, p: [0, 0.2, 4.2], s: [1.3, 0.8, 0.8] }, 8, 6);
      });
      ctx.hook({ update(t) { head.rotation.z = Math.sin(t * 0.9) * 0.22; head.position.y = a.y + 10 * BIG + Math.abs(Math.sin(t * 4.4)) * 0.3; moved(head); } });
      body.scale.setScalar(BIG); head.scale.setScalar(BIG); body.updateMatrix();
      break;
    }
    yield;
    // roadside: little foxes with arrows that are all wrong, giant shoots, fences, lanterns
    let kind = 0;
    for (let s = 90; s < N - 60; s += 34) {
      const sd = R() < 0.5 ? -1 : 1, a = G.spot(s, sd, 5.2, 2.6) || G.spot(s + 8, -sd, 5.2, 2.6); if (!a) continue;
      const n = kind++ % 3;
      if (n === 0) stand(ctx, 'fox', a, (k) => { foot(k, ctx, a, 2); k.box('matte', 3.6, 1.2, 3.6, { c: C.stoneD, g: C.stone, p: [0, 0.4, 0], moss: true }); k.with([0, 0.9, 0], 0, 0.5, () => stoneFox(k, false)); k.cyl('matte', 0.18, 0.16, 5.4, 6, { c: C.woodD, p: [2.6, 2.6, 0] }); k.with([2.6, 0, 0], 0, 1, () => arrow(k, 5.6, kind % 2 ? 1 : -1, 0.55)); });
      else if (n === 1) stand(ctx, 'shoot', a, (k) => { foot(k, ctx, a, 2); for (const [x, z, h] of [[0, 0, 6], [2, 0.6, 3.4], [-1.7, -0.4, 2.4]]) for (let i = 0; i < 6; i++) { const t = i / 6; k.cyl('matte', h * 0.27 * (1 - t * 0.82), h * 0.27 * (1 - (t + 0.2) * 0.82), h * 0.24, 7, { c: i % 2 ? 0x7a4a30 : 0x9a6a38, g: 0xc8a85a, p: [x, h * (t * 0.94 + 0.08), z], r: [0, i * 1.1, 0.04] }); if (i > 2) k.cyl('matte', 0.22, 0.01, h * 0.25, 4, { c: C.leafL, p: [x + (i % 2 ? 0.35 : -0.35) * (1 - t), h * (t + 0.16), z], r: [0, 0, i % 2 ? -0.5 : 0.5] }); } });
      else stand(ctx, 'fence', a, (k) => { foot(k, ctx, a, 1.2); for (let i = -4; i <= 4; i++) k.cyl('lacquer', 0.3, 0.26, 3.2 + (i % 2) * 0.5, 7, { c: i % 3 ? 0x8fae4a : 0xc8b45a, p: [i * 0.66, 1.4, 0], smooth: true }); for (const y of [0.9, 2.3]) k.box('lacquer', 6, 0.22, 0.5, { c: C.black, p: [0, y, 0], b: 0 }); paperLamp(k, 3.6, 3.6, 0, 0.6, C.gold); });
    }
    yield;
    // tall bamboo tied into arches over the path
    let n = 0;
    for (const [lane, a, b] of [[0, 140, N - 120], ...track.branches.map((c) => [c.n, c.s0 + 55, c.s1 - 45])]) for (let s = a; s < b; s += lane ? 38 : 112) {
      const X = lane * LANE, i = track.idx(s), f = track.F(X), w = f.w[i]; if (!f.floor[i] || (!lane && (!ctx.flat(s) || ctx.fork(s, 40))) || Math.abs(f.k[i]) > 0.02) continue;
      if (![-1, 1].every((e) => { const c = G.at(s, X + e * (w + 3)); return ctx.clear(c.x, c.y, c.z, 1.2, 20, 0, lane, s); })) continue;
      ctx.kit('arch' + (n++ >> 1)).on(ctx.basis(s, X, 0).clone(), (k) => {
        for (const e of [-1, 1]) for (let j = 0; j < 2; j++) { const z = j * 1.5 - 0.7, pts = [[e * (w + 2.6 + j), -3, z], [e * (w + 2.4 + j), 7, z], [e * (w * 0.72), 12.4 + j, z], [e * 1.5, 14 + j, z], [-e * 2.6, 13.4 + j, z]]; k.tube('lacquer', pts, 0.34, 7, 20, { c: j ? 0x6f9a3a : 0x9ab84a, noAo: true }); const curve = new THREE.CatmullRomCurve3(pts.map((q_) => V(...q_))); for (const t of [0.15, 0.32, 0.5, 0.68]) { const c = curve.getPoint(t), d = curve.getTangent(t); k.torus('lacquer', 0.38, 0.09, 4, 8, { c: 0xe0d890, m: new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), V(1, 1, 1)), noAo: true }); } }
        k.torus('cloth', 0.85, 0.16, 4, 10, { c: C.verm, p: [0, 14.3, 0], r: [0, Math.PI / 2, 0], noAo: true }); if (n % 2) paperLamp(k, 0, 11.6, 0, 0.8, C.gold);
      });
    }
    yield;
    falling(ctx, q > 1 ? 520 : 240, 0x9fc24a, 0.42, 8);
  },
};

/* ====================================================================== kites ====================================================================== */
// A kite W wide whose middle is at (0, 0, 0), painted face toward +z. style: which face.
function kiteFace(k, W, style) {
  const h = W * 0.6, c = [0xf6efe0, 0xd63a22, 0x2c3d6e, 0xf2b42c][style % 4], c2 = [0xd63a22, 0xf6efe0, 0xf2b42c, 0x2c3d6e][style % 4];
  const shape = style % 4 === 2 ? [[0, h * 1.15], [W * 0.62, 0], [0, -h * 1.15], [-W * 0.62, 0]] : style % 4 === 3 ? circle(W * 0.55, 6) : [[-W / 2, -h], [W / 2, -h], [W / 2, h], [-W / 2, h]];
  plate(k, 'cloth', shape, 0, { c }); plate(k, 'cloth', shape.map(([x, y]) => [x * 1.07, y * 1.07]), 0, { c: c2, p: [0, 0, -0.2] });
  const blot = (r, x, y, col, z, sy = 1) => plate(k, 'cloth', circle(W * r, 20, 0, 0, sy), 0, { c: col, p: [W * x, W * y, z] });
  if (style % 4 === 0) { for (const e of [-1, 1]) { blot(0.13, e * 0.2, 0.12, C.black, 0.25); blot(0.05, e * 0.23, 0.15, C.white, 0.45); plate(k, 'cloth', [[-W * 0.16, 0], [W * 0.16, W * 0.02], [W * 0.14, W * 0.07], [-W * 0.14, W * 0.05]], 0, { c: C.black, p: [e * W * 0.2, W * 0.29, 0.3], r: [0, 0, e * 0.3] }); blot(0.08, e * 0.33, -0.08, C.pink, 0.3, 0.6); } blot(0.1, 0, -0.24, C.verm, 0.3, 1.25); }
  else if (style % 4 === 1) { for (const e of [-1, 1]) { blot(0.17, e * 0.21, 0.08, C.white, 0.25); blot(0.06, e * 0.16, 0.08, C.black, 0.45); } plate(k, 'cloth', [[-W * 0.3, -W * 0.22], [-W * 0.1, -W * 0.16], [W * 0.1, -W * 0.27], [W * 0.3, -W * 0.18], [W * 0.1, -W * 0.34], [-W * 0.1, -W * 0.24]], 0, { c: C.black, p: [0, 0, 0.35] }); }
  else if (style % 4 === 2) { blot(0.2, 0, 0.06, C.white, 0.25); blot(0.11, 0.03, 0.04, C.black, 0.45); blot(0.035, 0.07, 0.09, C.white, 0.65); for (let i = -2; i <= 2; i++) plate(k, 'cloth', [[-W * 0.02, 0], [W * 0.02, 0], [0, W * 0.13]], 0, { c: C.gold, p: [i * W * 0.07, W * 0.27 - Math.abs(i) * W * 0.012, 0.35], r: [0, 0, -i * 0.22] }); }
  else for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; blot(0.12, Math.cos(a) * 0.24, Math.sin(a) * 0.24, i % 2 ? C.verm : C.white, 0.25 + (i % 2) * 0.05); }
  if (style % 4 === 3) blot(0.14, 0, 0, C.indigo, 0.5);
  for (const [a, b] of [[[-W / 2, -h], [W / 2, h]], [[W / 2, -h], [-W / 2, h]], [[-W / 2, 0], [W / 2, 0]]]) k.beam('matte', [a[0] * 0.95, a[1] * 0.95, -0.55], [b[0] * 0.95, b[1] * 0.95, -0.55], W * 0.018, { c: C.woodD });
  for (const e of [-1, 0, 1]) { const x = e * W * 0.34, L = W * (e ? 0.55 : 0.8); plate(k, 'cloth', [[-W * 0.045, -h], [W * 0.045, -h], [W * 0.02, -h - L], [-W * 0.02, -h - L]], 0, { c: e ? c2 : C.white, p: [x, 0, -0.1], sway: (px, py) => Math.min(1.4, Math.max(0, (-h - py) / L) * W * 0.07) }); }
}
// A kite on a string: the mesh stands at the anchor, so turning it a little swings the whole thing.
function flyer(ctx, ax, ay, az, kx, ky, kz, W, style, ry, ph, draw = (k) => kiteFace(k, W, style), amp = 1) {
  const dx = kx - ax, dy = ky - ay, dz = kz - az;
  const m = solid(ctx, 'kite', ax, ay, az, 0, (k) => {
    const face = new THREE.Matrix4().compose(V(dx, dy, dz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, ry, 0, 'YXZ')), V(1, 1, 1));
    k.on(face, () => draw(k)); k.M = new THREE.Matrix4();
    for (const [u, v] of [[-0.4, 0.45], [0.4, 0.45], [0, -0.4]]) { const p = V(u * W, v * W, 0).applyMatrix4(face); k.tube('matte', [[0, 0, 0], [p.x * 0.5, p.y * 0.5 - W * 0.12, p.z * 0.5], [p.x, p.y, p.z]], Math.max(0.09, W * 0.006), 4, 12, { c: C.cream }); }
  });
  ctx.hook({ update(t) { m.rotation.set(Math.sin(t * 0.7 + ph) * 0.028 * amp, Math.sin(t * 0.23 + ph * 2) * 0.03 * amp, Math.sin(t * 0.9 + ph * 3) * 0.045 * amp); moved(m); } });
}
// The reel a string is wound on, on a trestle.
function reel(k, s, c) {
  k.with([0, 0, 0], 0, s, () => {
    for (const x of [-1.6, 1.6]) { k.beam('matte', [x, -0.2, -1.2], [x, 2.4, 0], 0.3, { c: C.woodD }); k.beam('matte', [x, -0.2, 1.2], [x, 2.4, 0], 0.3, { c: C.woodD }); k.cyl('lacquer', 1.5, 1.5, 0.3, 14, { c: C.verm, p: [x * 0.7, 2.4, 0], r: [0, 0, Math.PI / 2], smooth: true }); }
    k.cyl('matte', 0.95, 0.95, 2.2, 12, { c, p: [0, 2.4, 0], r: [0, 0, Math.PI / 2], smooth: true }); k.cyl('matte', 0.18, 0.18, 4.4, 6, { c: C.black, p: [0, 2.4, 0], r: [0, 0, Math.PI / 2] });
  });
}
// The four great kites over the start: carp, dragon train, warrior, crane. All in the kite's own plane, facing +z.
const disc = (k, r, x, y, c, z, sx = 1, sy = 1, n = 16) => plate(k, 'cloth', circle(r, n).map(([a, b]) => [a * sx, b * sy]), 0, { c, p: [x, y, z] });
const flat = (k, pts, c, z = 0, sway = 0) => plate(k, 'cloth', pts, 0, { c, p: [0, 0, z], sway });
const tail = (k, x, y, w, L, c) => flat(k, [[x - w, y], [x + w, y], [x + w * 0.4, y - L], [x - w * 0.4, y - L]], c, -0.3, (px, py) => Math.min(1.5, Math.max(0, (y - py) / L) * 1.5));
function carp(k) { // head to the right, 54 long
  flat(k, [[27, 3], [22, 9], [10, 11], [-6, 8], [-18, 4], [-27, 12], [-24, 0], [-27, -12], [-18, -4], [-6, -8], [10, -11], [22, -9], [27, -3]], C.verm);
  flat(k, [[22, -8], [10, -11], [-6, -8], [-18, -3], [-4, -3], [12, -5]], 0xf6efe0, 0.2);
  for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) disc(k, 2.7, 8 - i * 6, j * 4.4 + (i % 2) * 1.6, i % 2 ? C.gold : 0xf6efe0, 0.3 + i * 0.03 + j * 0.01, 0.8, 1, 10);
  disc(k, 4.2, 20, 2.5, 0xf6efe0, 0.5); disc(k, 2.3, 20.8, 2.5, C.black, 0.7); disc(k, 0.8, 21.8, 3.4, 0xf6efe0, 0.9);
  flat(k, [[13, 8], [-2, 17], [0, 7]], 0x2c3d6e, -0.2, 0.4); flat(k, [[10, -9], [-1, -17], [1, -8]], 0x2c3d6e, -0.2, 0.4);
}
function warrior(k) { // a scowling face under a horned helmet, 34 wide
  flat(k, [[-17, -20], [17, -20], [17, 20], [-17, 20]], 0x2c3d6e, -0.4); flat(k, [[-15.5, -18.5], [15.5, -18.5], [15.5, 18.5], [-15.5, 18.5]], 0xf6efe0, -0.2);
  disc(k, 11, 0, -3, 0xe9a77c, 0, 1, 1.15, 20);
  flat(k, [[-14, 5], [-10, 14], [0, 17], [10, 14], [14, 5], [0, 8]], C.black, 0.3);
  for (const e of [-1, 1]) { flat(k, [[e * 2, 11], [e * 13, 23], [e * 9, 11]], C.gold, 0.5); disc(k, 3, e * 5, 1, 0xf6efe0, 0.5, 1.2, 0.8); disc(k, 1.6, e * 4.4, 0.8, C.black, 0.7); flat(k, [[e * 1.5, 3], [e * 10, 8.5], [e * 10, 5.5], [e * 2, 1.5]], C.black, 0.9); flat(k, [[e * 1, -8], [e * 11, -5], [e * 7, -9], [e * 1, -10]], C.black, 0.6); }
  disc(k, 2.6, 0, 12.5, C.verm, 0.7); flat(k, [[-5, -11], [5, -11], [3, -14], [-3, -14]], C.verm, 0.5); flat(k, [[-1.5, 0], [1.5, 0], [3, -6], [-3, -6]], 0xc97b55, 0.4);
  for (const x of [-13, 13]) tail(k, x, -20, 2, 15, C.verm);
}
function crane(k) { // wings up, 56 across
  for (const e of [-1, 1]) { flat(k, [[e * 2, 2], [e * 12, 13], [e * 28, 20], [e * 25, 12], [e * 18, 4], [e * 3, -5]], 0xfdf8ee, e * 0.05); flat(k, [[e * 19, 16.5], [e * 28, 20], [e * 25, 12], [e * 20, 8]], C.black, 0.3); }
  disc(k, 7, 0, -2, 0xfdf8ee, 0.4, 0.9, 1.25); flat(k, [[-1.6, 3], [1.6, 3], [1.2, 16], [-1.2, 16]], C.black, 0.6); disc(k, 3, 0, 17, 0xfdf8ee, 0.8); disc(k, 1.7, 0, 19, C.verm, 1); disc(k, 0.55, 1.2, 17, C.black, 1.2);
  flat(k, [[2, 17], [10, 15], [2, 15.5]], C.gold, 0.7); flat(k, [[-7, -8], [7, -8], [5, -17], [0, -13], [-5, -17]], C.black, 0.2);
  for (const x of [-2.5, 2.5]) tail(k, x, -10, 0.9, 20, C.verm);
}
function dragon(k) { // a head and a train of round kites running back into the distance
  for (let i = 12; i >= 1; i--) {
    const u = i / 12, x = i * 5.4, y = Math.sin(i * 0.75) * 5 + i * 1.1, z = -i * 1.6, r = 5.6 - u * 2.6, c = i % 2 ? C.verm : 0x2f8a6a;
    disc(k, r * 1.12, x, y, C.gold, z - 0.2, 1, 1, 14); disc(k, r, x, y, c, z, 1, 1, 14); disc(k, r * 0.5, x, y, 0xf6efe0, z + 0.2, 1, 1, 10);
    for (const e of [-1, 1]) flat(k, [[x - 0.5, y + e * r], [x + 0.5, y + e * r], [x + 2.5, y + e * (r + 4)]], 0xf6efe0, z - 0.3, 0.5);
  }
  disc(k, 10, -3, 0, C.gold, 0.4, 1.1, 1); disc(k, 8.6, -3, 0, 0x2f8a6a, 0.6, 1.1, 1);
  for (const e of [-1, 1]) { flat(k, [[-3 + e * 3, 6], [-3 + e * 11, 17], [-3 + e * 8, 5]], C.gold, 0.3); disc(k, 2.7, -3 + e * 4, 2, 0xf6efe0, 0.9); disc(k, 1.4, -3 + e * 4, 1.8, C.black, 1.1); flat(k, [[-3 + e * 6, -3], [-3 + e * 18, -1], [-3 + e * 15, -8]], 0xf6efe0, 0.5, 0.8); }
  flat(k, [[-10, -3], [4, -3], [1, -9], [-7, -9]], C.verm, 0.8); for (let i = 0; i < 4; i++) flat(k, [[-8.5 + i * 3.4, -3], [-6.5 + i * 3.4, -3], [-7.5 + i * 3.4, -6]], 0xf6efe0, 1);
}
function greatKites(ctx, G) {
  const a = G.at(0, 0), ry = Math.atan2(-a.tx, -a.tz);
  // [metres ahead of the line, metres right of it, height over it, half height to keep off the roads, painter]
  [[180, -58, 29, 14, carp], [235, -16, 37, 22, warrior], [180, 70, 24, 18, crane], [250, 32, 31, 14, dragon]].forEach(([d, x, h, low, draw], i) => {
    const px = a.x + a.tx * d + a.rx * x, pz = a.z + a.tz * d + a.rz * x; let y = a.y + h;
    for (let j = 0; j < 8 && !ctx.clear(px, y - low, pz, 30, low * 2, 0); j++) y += 4;
    const bx = px + a.tx * 30 + a.rx * Math.sign(x) * 14, bz = pz + a.tz * 30 + a.rz * Math.sign(x) * 14;
    flyer(ctx, bx, Math.max(ctx.SEA, ctx.land.height(bx, bz)), bz, px, y, pz, 34, 0, ry, i * 1.9, draw, 1.5);
  });
}
// Leaves torn across the road, the way the gust will push. They stir while it gathers and fly while it blows.
function gustLeaves(ctx) {
  const { track } = ctx, list = [], R = rng(911), o = {}, zones = track.zone('wind');
  for (const z of zones) for (let i = 0; i < 60; i++) {
    const s = z.s0 - 25 + R() * (z.s1 - z.s0 + 25), sd = z.side || 1, h = R.range(1, 6), ends = [-sd, sd].map((e) => { track.at(s, e * (track.edge(s, e) + 8), h, o); return V(o.x, o.y, o.z); });
    list.push({ z, a: ends[0], b: ends[1], u: R(), ph: R() * TAU, k: R.range(0.8, 1.3) });
  }
  if (!list.length) return;
  const k = new Kit({ q: ctx.q, print: ctx.print }); k.ao = false; k.snow = false;
  plate(k, 'cloth', [[-0.6, 0], [0, 0.3], [0.6, 0], [0, -0.3]], 0, { c: 0xf08a24 });
  const mesh = new THREE.InstancedMesh(k.build(), propMat.many, list.length), D = new THREE.Object3D(); mesh.frustumCulled = false; mesh.name = 'gustleaves'; ctx.root.add(mesh);
  let last = 0;
  const pose = (t) => {
    const dt = Math.min(0.1, Math.max(0, t - last)); last = t;
    list.forEach((l, i) => {
      const g = gust(l.z, t); l.u = (l.u + dt * (0.03 + g.soon * 0.08 + g.k * 0.75) * l.k) % 1;
      D.position.lerpVectors(l.a, l.b, l.u); D.position.y += Math.sin(l.u * 9 + l.ph) * 0.7; D.rotation.set(t * 3 * l.k + l.ph, l.ph, t * (2 + 6 * g.k) + l.ph); D.scale.setScalar(l.k * Math.min(1, Math.min(l.u, 1 - l.u) * 8)); D.updateMatrix(); mesh.setMatrixAt(i, D.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  pose(0); ctx.hook({ update: pose });
}
// Past every jump: a target painted where you come down, between two tall flags seen from the take off.
function landings(ctx) {
  const { track, N } = ctx;
  for (let n = 0; n <= track.branches.length; n++) {
    const X = n * LANE, floor = track.F(X).floor;
    for (let s = 1; s < N; s++) {
      if (!floor[s - 1] || floor[s]) continue;
      let e = s; while (e < s + 90 && !floor[track.idx(e)]) e++;
      if (e >= s + 90 || e - s < 8) continue;
      const at = e + 14, wl = track.edge(at, -1, X), wr = track.edge(at, 1, X), r = Math.min(wl, wr) * 0.7, k = ctx.kit('landing' + n);
      k.on(ctx.basis(at, X, 0), () => { [C.verm, 0xf6efe0, C.verm, 0xf6efe0].forEach((c, i) => k.cyl('matte', r * (1 - i * 0.25), r * (1 - i * 0.25), 0.04, 20, { c, p: [0, 0.05 + i * 0.03, 0], noAo: true, noSnow: true })); });
      for (const sd of [-1, 1]) k.on(ctx.basis(at, X + sd * ((sd < 0 ? wl : wr) + 1.2), 0), () => { k.cyl('lacquer', 0.3, 0.22, 13, 7, { c: C.black, p: [0, 6, 0] }); k.ball('gold', 0.6, { c: C.gold, p: [0, 12.8, 0] }, 8, 6); k.box('cloth', 3.6, 3, 0.1, { c: C.verm, p: [-sd * 2, 10.6, 0], b: 0, sway: 0.5 }); k.box('cloth', 1.6, 1.3, 0.14, { c: 0xf6efe0, p: [-sd * 2, 10.6, 0], b: 0, sway: 0.5 }); });
    }
  }
}
const kites = {
  dress(I, place, R) { if (R() < 0.3) place('stairs', 1.05); else if (R() < 0.3) place('pagoda', 1.1); if (R() < 0.4) place('house', 1.3); if (R() < 0.6) place('lantern', 1.35); },
  *build(ctx) {
    const { track, q, R, N, SEA, land } = ctx, G = ground(ctx), m = track.marks, [hx, hz] = ctx.hero;
    // the grandfather kite over the middle of the course, tied to a reel as big as a house
    const gy = Math.max(SEA + 3, land.height(hx, hz)), home = G.at(0, 0), ry = Math.atan2(home.x - hx, home.z - hz);
    ctx.taken.push([hx, hz, 26]);
    solid(ctx, 'bigreel', hx, gy, hz, ry, (k) => { k.cyl('matte', 17, 15, 9, 16, { c: C.stoneD, g: C.stone, p: [0, -2, 0] }); k.with([0, 2.4, 0], 0, 1, () => reel(k, 7.5, C.cream)); });
    flyer(ctx, hx, gy + 20, hz, hx - Math.sin(ry) * 22, 128, hz - Math.cos(ry) * 22, 56, 0, ry, 0); yield;
    greatKites(ctx, G); gustLeaves(ctx); landings(ctx); yield;
    // kites as big as houses, tied beside the road and leaning out over it
    let n = 1;
    for (const [s, sd, W, lean, up] of [[m.climb + 30, -1, 17, 0.2, 30], [m.peak + 10, -1, 20, 0.9, 25], [m.ne0 + 150, -1, 15, 0.1, 34], [m.east + 90, -1, 18, 1, 24], [m.waist + 60, -1, 16, 0.3, 30], [m.tail + 20, -1, 22, 0.7, 29], [m.sw + 20, -1, 17, 1, 24], [m.sw + 170, -1, 14, 0.2, 28]]) {
      let p = null; for (let d = 0; d < 70 && !p; d += 10) p = G.spot(s + d, sd, 9, 3) || G.spot(s + d, -sd, 9, 3); if (!p) continue;
      const road = G.at(p.s, 0), gx = p.x + (road.x - p.x) * lean, gz = p.z + (road.z - p.z) * lean;
      stand(ctx, 'anchor', p, (k) => { foot(k, ctx, p, 2.6); reel(k, 1.5, [C.cream, C.verm, C.gold][n % 3]); k.cyl('lacquer', 0.3, 0.24, 7, 8, { c: C.verm, p: [3.2, 3.4, 0], smooth: true }); k.box('cloth', 2.6, 1.3, 0.08, { c: n % 2 ? C.verm : C.white, p: [4.6, 6, 0], b: 0, sway: 0.5 }); });
      flyer(ctx, p.x, p.y + 3.6, p.z, gx, p.y + Math.max(up, W * 1.4 + 7), gz, W, n, Math.atan2(-road.tx, -road.tz), n * 1.7); n++; yield;
    }
    // small ones everywhere, high up
    for (let i = 0; i < [14, 24, 36][q]; i++) { const s = R.int(N), sd = R() < 0.5 ? -1 : 1, o = G.at(s, sd * R.range(30, 110)), y = o.y + R.range(22, 55), k = R.range(1.2, 3); if (ctx.clear(o.x, y - 9 * k, o.z, 3 * k, 14 * k, 3)) { const turn = R() * 6, c = R.pick([C.verm, C.white, C.gold, 0x2f86a4]); if (i % 3) ctx.put('kite', o.x, y, o.z, turn, k, c); } } // every third is left out: the great kites pay with it
    yield;
    // roadside: pinwheels that spin, drying racks of spare kites, wind socks, kite shops and cairns
    const wheels = []; let kind = 0;
    for (let s = 100; s < N - 60; s += 29) {
      const sd = R() < 0.5 ? -1 : 1, a = G.spot(s, sd, 4.6, 2.6) || G.spot(s + 8, -sd, 4.6, 2.6); if (!a) continue;
      const c = kind++ % 4;
      if (c === 0) { stand(ctx, 'pin', a, (k) => { foot(k, ctx, a, 1.6); for (const [x, h] of [[-2.2, 5], [0, 7.6], [2.2, 4.2]]) k.cyl('matte', 0.16, 0.14, h, 6, { c: C.woodD, p: [x, h / 2, 0] }); }); const cs = Math.cos(a.ry), sn = Math.sin(a.ry); for (const [x, h, r] of [[-2.2, 5, 1.6], [0, 7.6, 2.1], [2.2, 4.2, 1.3]]) wheels.push([a.x + cs * x + sn * 0.4, a.y + h, a.z - sn * x + cs * 0.4, a.ry, r, R()]); }
      else if (c === 1) stand(ctx, 'rack', a, (k) => { foot(k, ctx, a, 2); for (const x of [-3.6, 3.6]) k.cyl('matte', 0.24, 0.2, 7, 6, { c: C.woodD, p: [x, 3.3, 0] }); k.box('matte', 7.6, 0.22, 0.22, { c: C.woodD, p: [0, 6.4, 0], b: 0 }); for (let i = 0; i < 3; i++) k.with([-2.4 + i * 2.4, 4.3, 0.2], 0, 1, () => kiteFace(k, 2, kind + i)); });
      else if (c === 2) stand(ctx, 'sock', a, (k) => { foot(k, ctx, a, 1); k.cyl('lacquer', 0.3, 0.2, 14, 8, { c: C.black, p: [0, 6.5, 0], smooth: true }); k.ball('gold', 0.45, { c: C.gold, p: [0, 13.7, 0] }); for (const [y, col, L] of [[12.6, C.verm, 6], [10.2, C.indigo, 5], [8.2, 0x2f8a6a, 4]]) { k.lathe('cloth', [[0.85, 0], [1, L * 0.2], [0.75, L * 0.65], [0.3, L]], 10, { c: col, g: C.cream, p: [0.3, y, 0], r: [0, 0, -Math.PI / 2 - 0.12], noAo: true, sway: (x) => Math.min(1.2, Math.max(0, x) / L) }); for (const v of [-1, 1]) { k.ball('cloth', 0.3, { c: C.white, p: [0.9, y + 0.1, v * 0.85] }, 8, 6); k.ball('cloth', 0.14, { c: C.black, p: [0.95, y + 0.1, v * 1.1] }, 6, 5); } } });
      else stand(ctx, 'cairn', a, (k) => { foot(k, ctx, a, 2); for (let i = 0; i < 4; i++) k.blob('matte', 2 - i * 0.4, (s | 0) + i, 1, { c: 0x77706e, g: 0xbab0a2, moss: true, amp: 0.3, p: [Math.sin(i * 2) * 0.3, i * 1.8, 0], s: [1.2, 0.75, 1] }); k.cyl('matte', 0.1, 0.1, 3, 5, { c: C.woodD, p: [0, 7.6, 0] }); k.box('cloth', 1.8, 1, 0.06, { c: C.verm, p: [1, 8.4, 0], b: 0, sway: 0.6 }); });
    }
    yield;
    if (wheels.length) {
      const k = new Kit({ q, print: ctx.print }); k.ao = false; k.snow = false;
      for (let i = 0; i < 6; i++) k.with([0, 0, 0], 0, 1, () => plate(k, 'cloth', [[0, 0], [0.18, 1], [0.8, 0.62]], 0, { c: [C.verm, C.white, C.gold, C.white, 0x2f86a4, C.white][i], r: [0, 0, i / 6 * TAU] }));
      k.ball('gold', 0.14, { c: C.gold, p: [0, 0, 0.1] }, 8, 6);
      const mesh = new THREE.InstancedMesh(k.build(), propMat.many, wheels.length), D = new THREE.Object3D(); mesh.frustumCulled = false; mesh.name = 'pinwheels'; D.rotation.order = 'YXZ';
      const pose = (t) => { wheels.forEach(([x, y, z, ry_, r, ph], i) => { D.position.set(x, y, z); D.rotation.set(0, ry_, -t * (2.5 + ph * 3) - ph * 6); D.scale.setScalar(r); D.updateMatrix(); mesh.setMatrixAt(i, D.matrix); }); mesh.instanceMatrix.needsUpdate = true; };
      pose(0); ctx.root.add(mesh); ctx.hook({ update: pose });
    }
    // rope rails along the exposed edges where the wind blows
    for (const z of track.zone('wind')) for (let s = z.s0; s < z.s1; s += 6) { const sd = -(z.side || 1), M = ctx.basis(s, -sd * (track.edge(s, -sd) + 0.7), 0).clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)); ctx.put('ropeRail', 0, 0, 0, 0, 1, null, M); }
  },
};

export default { noodle, bath, bamboo, kites };
