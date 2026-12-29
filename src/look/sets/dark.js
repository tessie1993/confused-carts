// After Dark: the stage sets of four night roads. Everything is Kit pieces, a few instanced kinds and some things that move.
// The edge of every road is marked by small lamps every few metres: that is how you read a bend at night.
import * as THREE from 'three';
import { C, Kit, plate, paperLamp, propMat, roof, shoji } from '../props.js';
import { Geo } from '../../geo.js';
import { LANE } from '../../track.js';
import { TAU, rng, hash } from '../../core.js';

/* ---------- shared ---------- */
const V = THREE.Vector3;
const kitOpt = (c) => ({ q: c.q, print: c.print });
const build = (c, fn, d) => { const k = new Kit(kitOpt(c), d); k.ao = false; k.big = true; fn(k); return k.build(); };
const mesh = (c, geo, name) => { const m = new THREE.Mesh(geo, propMat.one); m.name = name; m.receiveShadow = c.q > 0; m.userData.noCast = true; c.root.add(m); return m; };
// One big piece, never hidden with distance.
const piece = (c, name, m, fn) => { const g = build(c, (k) => k.on(m, fn)); return mesh(c, g, name); };
const at = (c, s, X, x, h = 0) => c.basis(s, X + x, h).clone();
const turn = (m, a) => m.multiply(new THREE.Matrix4().makeRotationY(a));
const size = (m, s) => m.multiply(new THREE.Matrix4().makeScale(s, s, s));
// A kind that stands around in numbers: built once, instanced.
const def = (c, kind, fn, end = 420) => c.props.def(kind, (o) => { const k = new Kit(o); k.ao = false; fn(k); return { near: k.build() }; }, 0, 0, end);
const put = (c, kind, m, col = null) => c.put(kind, 0, 0, 0, 0, 1, col, m);
const lanesOf = (t) => [[0, 0, t.N, null], ...t.branches.map((b) => [b.n, b.s0, b.s1, b])];

// Is there room for something of radius r that reaches from y0 to y1? Looks at every lane.
function room(c) {
  const pts = [], t = c.track;
  for (const [n, a, b] of lanesOf(t)) { const f = t.fs[n]; for (let i = a; i < b; i += 4) { const j = ((i % t.N) + t.N) % t.N; pts.push(f.px[j], f.py[j], f.pz[j], Math.max(f.wl[j], f.wr[j]) + 1); } }
  return (x, z, r, y0, y1) => { for (let i = 0; i < pts.length; i += 4) { const y = pts[i + 1]; if (y > y1 || y + 7 < y0) continue; const d = r + pts[i + 3]; if ((pts[i] - x) ** 2 + (pts[i + 2] - z) ** 2 < d * d) return false; } return true; };
}
// Places along the main road, beside it: fn(x, y, z, s, side, heading) for every free one.
function beside(c, free, { every, out, r, from = 0, to = c.N, up = 20 }, fn) {
  const o = {};
  for (let s = from, n = 0; s < to; s += every, n++) for (const side of n % 2 ? [1, -1] : [-1, 1]) {
    c.track.at(s, side * (c.track.val('w', s) + out + r), 0, o);
    if (!free(o.x, o.z, r, o.y - 14, o.y + up) || c.taken.some((q) => Math.hypot(q[0] - o.x, q[1] - o.z) < q[2] + r * 0.6)) continue;
    if (fn(o.x, o.y, o.z, s, side, Math.atan2(-o.tx, -o.tz))) { c.taken.push([o.x, o.z, r]); break; }
  }
}
// Little lamps along both edges of every road: main road in one colour, each side road in another.
function edges(c, kind, main, side, every = 11) {
  const t = c.track, o = {};
  for (const [n, a, b, br] of lanesOf(t)) {
    const f = t.fs[n], from = a + (br ? 8 : 4);
    for (let s = from; s < b - 2; s += br ? every - 2 : every) {
      const i = t.idx(s); if (!f.floor[i] || f.curl[i] > 0.01) continue;
      for (const sd of [-1, 1]) {
        const x = n * LANE + sd * ((sd < 0 ? f.wl[i] : f.wr[i]) + 1.05); t.at(s, x, 0, o);
        if (!c.clear(o.x, o.y, o.z, -0.3, 5)) continue;
        put(c, kind, at(c, s, 0, x), br ? side : main);
      }
    }
  }
}
// Moving instanced things: list of items, place(item, t, obj) sets obj's position, rotation and scale.
function herd(c, name, geo, n, place, colours) {
  const im = new THREE.InstancedMesh(geo, propMat.many, n), o = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < n; i++) im.setColorAt(i, col.set(colours ? colours[i % colours.length] : 0xffffff));
  im.name = name; im.frustumCulled = false; im.userData.noCast = true; c.root.add(im);
  const update = (t) => { for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); place(i, t, o); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; };
  update(0); c.hook({ update, dispose: () => im.dispose() });
  return im;
}
// One moving mesh: pose(t, mesh), then its matrices are set by hand (the world is frozen after building).
function mover(c, m, pose) {
  const update = (t) => { pose(t, m); m.updateMatrix(); m.matrixWorld.copy(m.matrix); };
  update(0); c.hook({ update }); return m;
}
// Soft dots of light moved by the graphics card. move edits c (centre), p (corner) and vC (colour); size in metres.
function sparks(c, list, move) {
  if (!list.length) return;
  const g = new Geo().cut([[-1, 0], [0, -1], [1, 0], [0, 1]], { c: 0xffffff }).build();
  const m = c.flock(g, list, `float sz=1.; ${move} vec3 vv=normalize(uEye-c), rr=normalize(cross(vec3(0.,1.,0.),vv)); p=(rr*position.x+cross(vv,rr)*position.y)*sz;`, { ...c.SOFT }, 'float a=max(0.,1.-length(vQ)); gl_FragColor=vec4(vC*a*(a+.5),a*.35);');
  c.root.add(m);
}
const many = (c, n, fn) => Array.from({ length: Math.round(n * [0.5, 0.75, 1][c.q]) }, (_, i) => fn(i));

/* ---------- Lantern River ---------- */
// A colossal paper lantern hung over the road between two masts.
function greatLantern(k, w) {
  for (const s of [-1, 1]) {
    k.cyl('lacquer', 1.5, 1.0, 62, 10, { c: C.verm, p: [s * (w + 5), 17, 0], smooth: true });
    k.cyl('matte', 3, 2.4, 5, 8, { c: C.stone, p: [s * (w + 5), 0, 0] });
    k.beam('lacquer', [s * (w + 5), 36, 0], [s * (w - 4), 46, 0], 1, { c: C.vermD });
  }
  k.box('lacquer', w * 2 + 17, 1.8, 2.2, { c: C.black, p: [0, 47, 0] });
  roof(k, { w: w + 10, d: 3.4, y: 48, h: 3.6, ridge: w + 3, tile: 1.4, rows: 2 });
  k.cyl('matte', 0.3, 0.3, 4, 6, { c: C.black, p: [0, 44.5, 0] });
}
function lanternBody(k) { // centre at 0, 26 m high
  const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12, a = Math.PI * (0.16 + t * 0.68); prof.push([Math.sin(a) * 11.5 * (i % 2 ? 1.03 : 0.98), (t - 0.5) * 24]); }
  k.lathe('glow', prof, 20, { c: 0xa8481c, g: 0xc07028, noAo: true, crease: 1.2, wear: 0.02 });
  for (const s of [-1, 1]) { k.cyl('lacquer', 6, 6, 2.4, 20, { c: C.black, p: [0, s * 12.6, 0] }); k.torus('gold', 6.1, 0.3, 5, 24, { c: C.gold, p: [0, s * 13.6, 0], r: [Math.PI / 2, 0, 0] }); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.box('cloth', 0.35, 7, 0.35, { c: C.gold, p: [Math.sin(a) * 3.6, -17, Math.cos(a) * 3.6] }); }
  // a painted carp on both faces, simple and very pleased
  for (const s of [-1, 1]) k.with([0, 0, s * 12], s > 0 ? 0 : Math.PI, 1, () => {
    plate(k, 'lacquer', [[-5, 0], [-2, 2.8], [2.5, 2], [4, 0.3], [6.5, 2.6], [5.8, 0], [6.5, -2.6], [4, -0.3], [2.5, -2], [-2, -2.8]], 0.3, { c: C.vermD });
    k.ball('lacquer', 0.6, { c: C.white, p: [-3, 0.7, 0.3], s: [1, 1, 0.3] }); k.ball('lacquer', 0.3, { c: C.black, p: [-3, 0.7, 0.55], s: [1, 1, 0.3] });
  });
}
function edgePaper(k) { // wooden stake with a paper box of light
  k.box('matte', 0.3, 1.3, 0.3, { c: C.woodD, p: [0, 0.5, 0], b: 0 });
  k.box('glow', 0.72, 0.8, 0.72, { c: 0xffe4b0, p: [0, 1.5, 0], b: 0, tint: 1 });
  k.box('matte', 0.95, 0.14, 0.95, { c: C.black, p: [0, 1.98, 0], b: 0 });
}
function teaHouse(k) { // on stilts, floor at 0, front towards +z
  for (const x of [-5.4, 0, 5.4]) for (const z of [-3.4, 3.4]) k.cyl('matte', 0.35, 0.3, 16, 6, { c: C.woodD, p: [x, -8, z], smooth: true });
  k.box('matte', 13, 0.6, 9, { c: C.wood, p: [0, 0, 0], b: 0.1 });
  k.box('matte', 10.4, 4.2, 5.8, { c: C.plaster, p: [0, 2.4, -0.8], b: 0 });
  for (const x of [-3.4, 0, 3.4]) shoji(k, 3.1, 3.4, [x, 2.2, 2.14], { cols: 2, rows: 3 });
  roof(k, { w: 7.2, d: 5.4, y: 4.6, h: 3.4, ridge: 3.6, tile: 1.1, rows: 3 });
  for (const x of [-5.8, 5.8]) { k.box('lacquer', 0.3, 1.4, 0.3, { c: C.verm, p: [x, 1, 4.2], b: 0 }); paperLamp(k, x, 3.4, 4.4, 0.8); }
  k.box('lacquer', 12, 0.2, 0.2, { c: C.verm, p: [0, 1.4, 4.3], b: 0 });
}
function* lanterns(c) {
  const t = c.track, free = room(c), m = t.marks, R = rng(311), o = {};
  def(c, 'dkPaper', edgePaper); edges(c, 'dkPaper', 0xffb050, 0x66e0c8);
  // the hero hangs over the road and sways a little
  const hs = m.jetty1 + 40, w = t.val('w', hs), M = at(c, hs, 0, 0);
  piece(c, 'greatLanternGate', M, (k) => greatLantern(k, w));
  const p = new V(0, 26, 0).applyMatrix4(M), ry = new THREE.Euler().setFromRotationMatrix(M, 'YXZ').y, lamp = mesh(c, build(c, lanternBody), 'greatLantern');
  mover(c, lamp, (time, me) => { me.position.copy(p); me.rotation.set(Math.sin(time * 0.6) * 0.03, ry, Math.sin(time * 0.83) * 0.045, 'YXZ'); });
  for (const sd of [-1, 1]) { t.at(hs, sd * (w + 5), 0, o); c.taken.push([o.x, o.z, 5]); }
  yield;
  // tea houses on stilts
  def(c, 'dkTeaHouse', teaHouse, 600);
  let n = 0;
  beside(c, free, { every: 130, out: 9, r: 9, from: 70 }, (x, y, z, s) => { if (n >= 15) return false; n++; const mm = new THREE.Matrix4().makeRotationY(c.face(x, z)); mm.setPosition(x, y - 0.5, z); put(c, 'dkTeaHouse', mm); return true; });
  // moored punts with a lamp
  def(c, 'dkPunt', (k) => { k.box('matte', 2.4, 0.9, 8, { c: C.woodD, p: [0, 0, 0], b: 0.35 }); k.box('matte', 1.6, 0.3, 7, { c: C.wood, p: [0, 0.5, 0], b: 0 }); for (const z of [-4.6, 4.6]) k.box('matte', 1, 0.7, 1.8, { c: C.woodD, p: [0, 0.5, z], r: [z < 0 ? 0.4 : -0.4, 0, 0] }); k.cyl('matte', 0.08, 0.08, 2.6, 4, { c: C.black, p: [0, 1.7, -2.6] }); paperLamp(k, 0, 3.2, -2.6, 0.6); });
  for (let i = 0, got = 0; i < 400 && got < [14, 22, 32][c.q]; i++) { const s = R.int(c.N), sd = R() < 0.5 ? -1 : 1; t.at(s, sd * R.range(18, 40), 0, o); if (!free(o.x, o.z, 5, c.SEA - 3, c.SEA + 6) || c.land.height(o.x, o.z) > c.SEA - 0.6) continue; got++; const mm = new THREE.Matrix4().makeRotationY(Math.atan2(o.tx, o.tz) + R.range(-0.3, 0.3)); mm.setPosition(o.x, c.SEA + 0.2, o.z); put(c, 'dkPunt', mm); }
  yield;
  // the thousand lights: little paper boats of light drifting down the river (towards +x)
  const paper = new Geo().box(1.5, 1.3, 1.5, { c: 0xffc266, p: [0, 0.9, 0] }).box(2.3, 0.25, 2.3, { c: 0x7a3a20, p: [0, 0.1, 0] }).build();
  const list = [];
  for (let i = 0, got = 0; i < 4000 && got < [380, 620, 900][c.q]; i++) { const s = R.int(c.N), sd = R() < 0.5 ? -1 : 1; t.at(s, sd * R.range(3, 62), 0, o); if (c.land.height(o.x, o.z) > c.SEA - 0.2) continue; got++; list.push([o.x, c.SEA + 0.1, o.z, R() * 6.28]); }
  c.root.add(c.flock(paper, list, 'float u=mod(t*.09+ph*.159,1.); c.x+=u*46.-23.; c.z+=sin(t*.2+ph*3.)*2.2; c.y+=sin(t*1.3+ph*5.)*.12; p*=1.25*smoothstep(0.,.08,u)*(1.-smoothstep(.92,1.,u));', {}, 'float f=vQ.y>.3?1.:.55; gl_FragColor=vec4(mix(vC*f,haze(vC,vW),.2),.55);'));
  // fireflies over the reeds
  sparks(c, many(c, 180, () => { const s = R.int(c.N), sd = R() < 0.5 ? -1 : 1; t.at(s, sd * (t.val('w', s) + R.range(3, 16)), 0, o); return [o.x, o.y + R.range(0.5, 5), o.z, R() * 6.28]; }), 'c+=vec3(sin(t*.7+ph*3.),sin(t*1.1+ph*5.)*.6,cos(t*.6+ph*2.))*1.5; sz=.3*step(-.3,sin(t*2.3+ph*9.)); vC=vec3(.85,1.,.45);');
}

/* ---------- The Fox Wedding ---------- */
const FUR = 0xf4e6cc, FURR = 0xc8502c;
// A colossal seated paper fox, facing +z, 34 m high. bride: white hood; else black hat.
function bigFox(k, bride) {
  const paper = { noAo: true, wear: 0.03 };
  k.ball('glow', 7, { c: 0x6a5a48, p: [0, 7, -2], s: [1.05, 1.15, 1.2], ...paper }, 18, 14); // haunches
  k.ball('glow', 5.4, { c: 0x6e5c48, p: [0, 15, 0], s: [1, 1.5, 1], ...paper }, 16, 12);
  for (const s of [-1, 1]) {
    k.cyl('glow', 1.5, 1.2, 14, 10, { c: 0x66564a, p: [s * 2.8, 7, 5.2], ...paper });
    k.ball('lacquer', 1.9, { c: FURR, p: [s * 2.8, 0.8, 6], s: [1, 0.7, 1.4] });
    k.ball('glow', 3, { c: 0x6a5a48, p: [s * 6, 3.5, 1], s: [0.9, 1.2, 1.6], ...paper });
  }
  k.ball('glow', 6, { c: 0x76644c, p: [0, 25, 2], s: [1.05, 0.95, 0.95], ...paper }, 20, 14); // head
  k.lathe('glow', [[3.4, 0], [2.2, 3], [0.9, 5.6], [0.01, 6.2]], 14, { c: 0x82705a, p: [0, 23.6, 6], r: [Math.PI / 2 + 0.12, 0, 0], ...paper });
  k.ball('lacquer', 0.9, { c: C.black, p: [0, 22.9, 12.2] });
  for (const s of [-1, 1]) {
    k.lathe('lacquer', [[2.6, 0], [1.6, 3.6], [0.01, 7.4]], 4, { c: FUR, p: [s * 4, 28.6, 1], r: [0, 0, -s * 0.32], crease: 0.4 });
    k.lathe('lacquer', [[1.4, 0], [0.8, 2.6], [0.01, 4.8]], 4, { c: C.verm, p: [s * 4.2, 29.4, 2.2], r: [0, 0, -s * 0.32], crease: 0.4 });
    k.box('lacquer', 3, 0.55, 0.5, { c: C.black, p: [s * 2.6, 26.6, 7.3], r: [0, s * 0.45, s * 0.3], b: 0.1 }); // closed happy eyes
    k.box('lacquer', 2.2, 0.4, 0.4, { c: C.verm, p: [s * 3.8, 24.2, 6.7], r: [0, s * 0.6, s * 0.12], b: 0 });
    k.box('lacquer', 2, 0.4, 0.4, { c: C.verm, p: [s * 3.9, 23.2, 6.4], r: [0, s * 0.6, -s * 0.1], b: 0 });
  }
  k.tube('glow', [[0, 4, -8], [5, 6, -12], [9, 14, -11], [8, 22, -8]], 3, 10, 14, { c: 0x6a5a48, ...paper });
  k.ball('lacquer', 3.4, { c: FURR, p: [8, 23.4, -7.6], s: [1, 1.5, 1] });
  if (bride) { k.ball('cloth', 7.4, { c: C.white, p: [0, 28.4, -1.6], s: [1.15, 0.62, 1.05], noAo: true }, 18, 8); k.torus('lacquer', 6, 0.55, 5, 20, { c: C.verm, p: [0, 27.6, 1.6], r: [Math.PI / 2 - 0.3, 0, 0] }); }
  else { k.box('lacquer', 4.6, 5, 4.6, { c: C.black, p: [0, 32.6, 0], r: [-0.15, 0, 0], b: 0.8 }); k.box('lacquer', 8, 0.5, 6.4, { c: C.black, p: [0, 30.4, 0.3], b: 0.2 }); }
  k.ball('lacquer', 3, { c: bride ? C.verm : C.indigo, p: [0, 19, 3], s: [1.9, 0.5, 1.7] }); // collar
  k.ball('gold', 1.2, { c: C.gold, p: [0, 17.6, 7.8] });
}
function parasolBig(k, w) { // a red paper parasol held over the road, its stick beside it
  k.cyl('lacquer', 0.6, 0.6, 46, 8, { c: C.black, p: [w + 6, 21, -5] });
  k.beam('lacquer', [w + 6, 42, -5], [0, 46, 0], 0.8, { c: C.black });
  k.lathe('glow', [[17, 0], [12, 3], [6, 5.2], [0.01, 6.2]], 24, { c: 0x7a1c12, p: [0, 42.5, 0], crease: 0.35, noAo: true });
  k.torus('lacquer', 17, 0.35, 5, 32, { c: C.white, p: [0, 42.5, 0], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.beam('matte', [0, 45, 0], [Math.sin(a) * 16.6, 42.3, Math.cos(a) * 16.6], 0.25, { c: C.black }); if (i % 2 === 0) paperLamp(k, Math.sin(a) * 16.6, 40.6, Math.cos(a) * 16.6, 0.9, C.gold); }
}
// The guests: a fox made of a paper lantern, about 3.4 m, facing +z.
function guest(k) {
  k.ball('glow', 1.05, { c: 0xb8884c, p: [0, 1.6, 0], s: [1, 1.25, 1], noAo: true }, 9, 7);
  k.ball('glow', 0.8, { c: 0xc89c64, p: [0, 3.2, 0.2], noAo: true }, 9, 7);
  k.lathe('matte', [[0.45, 0], [0.2, 0.55], [0.01, 0.75]], 6, { c: C.white, p: [0, 3.05, 0.8], r: [Math.PI / 2, 0, 0] });
  k.ball('lacquer', 0.14, { c: C.black, p: [0, 3.05, 1.55] }, 5, 4);
  for (const s of [-1, 1]) { k.lathe('lacquer', [[0.34, 0], [0.01, 0.95]], 4, { c: C.verm, p: [s * 0.52, 3.72, 0.1], r: [0, 0, -s * 0.35] }); k.box('lacquer', 0.34, 0.09, 0.08, { c: C.black, p: [s * 0.34, 3.38, 0.94], r: [0, 0, s * 0.35], b: 0 }); k.cyl('matte', 0.16, 0.16, 0.7, 5, { c: C.black, p: [s * 0.45, 0.35, 0] }); }
  k.cyl('lacquer', 1.12, 1.12, 0.22, 10, { c: C.black, p: [0, 1.6, 0], tint: 1 });
  k.tube('glow', [[0, 0.9, -0.8], [0, 1.4, -1.9], [0, 2.7, -2]], 0.34, 5, 6, { c: 0xc89c64, noAo: true });
}
function guestShade(k) { guest(k); k.cyl('matte', 0.05, 0.05, 2.2, 4, { c: C.black, p: [1.1, 3, 0] }); k.lathe('glow', [[1.7, 0], [1, 0.45], [0.01, 0.7]], 10, { c: 0xa02c1c, p: [1.1, 4.1, 0], crease: 0.35, noAo: true }); }
function signPost(k, variant) { // a post with planks that point anywhere but the right way
  k.cyl('matte', 0.28, 0.24, 7.4, 6, { c: C.woodD, p: [0, 3.2, 0] });
  const tips = variant ? [[5.9, 0.5, 2.7], [4.5, -0.3, -0.35], [3.1, 0.1, 1.57]] : [[6.1, 3.3, -0.2], [4.6, 0.2, 0.75]];
  for (const [y, ry, tilt] of tips) k.with([0, y, 0], ry, 1, () => k.with([0, 0, 0.32], 0, 1, () => {
    const cs = Math.cos(tilt), sn = Math.sin(tilt), rot = (x, z) => [x * cs - z * sn, x * sn + z * cs];
    plate(k, 'glow', [[-1.4, -0.55], [1.6, -0.55], [2.7, 0], [1.6, 0.55], [-1.4, 0.55]].map((q) => rot(...q)), 0.16, { c: 0x8a785c });
    for (const x of [-0.8, 0.1, 1]) { const [a, b] = rot(x, 0); k.ball('lacquer', 0.22, { c: C.indigo, p: [a, b, 0.14], s: [1, 1, 0.4] }, 6, 4); }
  }));
  paperLamp(k, 0, 7.7, 0, 0.55, 0x7fb4d8);
}
function redShade(k) { k.cyl('matte', 0.09, 0.09, 4, 5, { c: C.black, p: [0, 1.8, 0] }); k.lathe('glow', [[2.5, 0], [1.6, 0.6], [0.01, 1]], 14, { c: 0x8c2416, p: [0, 3.5, 0], crease: 0.35, noAo: true }); k.torus('lacquer', 2.5, 0.09, 4, 16, { c: C.white, p: [0, 3.5, 0], r: [Math.PI / 2, 0, 0] }); k.box('lacquer', 2.6, 0.6, 1.1, { c: C.vermD, p: [0, 0.3, 1.4] }); }
function edgeFox(k) { // a thin black post carrying fox fire
  k.box('lacquer', 0.24, 1.4, 0.24, { c: C.black, p: [0, 0.5, 0], b: 0 });
  k.poly('glow', 8, 0.55, { c: 0xffffff, p: [0, 1.7, 0], s: [1, 1.35, 1], tint: 1, noAo: true });
}
function* foxwed(c) {
  const t = c.track, free = room(c), m = t.marks, R = rng(523), o = {};
  def(c, 'dkFoxFire', edgeFox); edges(c, 'dkFoxFire', 0xbfe4ff, 0xffa040);
  // the couple: bride and groom lean over the road from both sides, under one parasol
  const hs = 205, w = t.val('w', hs);
  for (const sd of [-1, 1]) {
    const M = turn(at(c, hs, 0, sd * (w + 12), -2), -sd * Math.PI / 2 * 0.62);
    piece(c, sd < 0 ? 'bride' : 'groom', M, (k) => bigFox(k, sd < 0));
    t.at(hs, sd * (w + 12), 0, o); c.taken.push([o.x, o.z, 11]);
  }
  piece(c, 'parasol', at(c, hs, 0, 0), (k) => parasolBig(k, w));
  yield;
  // torii gates that promise something
  for (const s of [m.earR + 60, m.brow, m.earL + 190, m.tuft1 + 140]) c.put('bigTorii', 0, 0, 0, 0, 1, null, at(c, s, 0, 0));
  def(c, 'dkSignA', (k) => signPost(k, 0)); def(c, 'dkSignB', (k) => signPost(k, 1)); def(c, 'dkShade', redShade);
  let n = 0;
  beside(c, free, { every: 95, out: 3, r: 2.6, from: 130 }, (x, y, z, s, sd, ry) => { put(c, n++ % 2 ? 'dkSignA' : 'dkSignB', turn(at(c, s, 0, sd * (t.val('w', s) + 5.6)), R.range(-0.5, 0.5))); return true; });
  for (const b of t.branches) for (const d of [-55, -30]) { const s = b.s0 + d, x = b.side * (t.val('w', s) + 5); t.at(s, x, 0, o); if (free(o.x, o.z, 2, o.y - 4, o.y + 9)) put(c, 'dkSignB', turn(at(c, s, 0, x), d)); }
  beside(c, free, { every: 64, out: 5, r: 3, from: 40 }, (x, y, z, s, sd, ry) => { put(c, 'dkShade', turn(at(c, s, 0, sd * (t.val('w', s) + 8)), -sd * Math.PI / 2)); return true; });
  beside(c, free, { every: 210, out: 8, r: 5, from: 330 }, (x, y, z, s, sd, ry) => { c.put('foxShrine', x, y - 1, z, c.face(x, z), 1.3); return true; });
  yield;
  // the procession: guests hop along beside the road, all going the same way, mostly
  const legs = [[260, m.earR - 80], [m.earR + 90, m.brow0 - 30], [m.brow1 + 30, m.earL - 40], [m.earL + 80, m.tuft0 - 60], [m.tuft1 + 40, c.N - 40]];
  const spots = [];
  legs.forEach(([a, b], j) => { const sd = j % 2 ? -1 : 1; for (let s = a, i = 0; s < b && i < 12; s += 8.5, i++) spots.push({ a, b, s, sd, i }); });
  const walk = (name, fn, list) => herd(c, name, build(c, fn, 1), list.length, (i, time, ob) => {
    const q = list[i], len = q.b - q.a, s = q.a + ((q.s - q.a + time * 3.2) % len), ww = t.val('w', s);
    t.at(s, q.sd * (ww + 5.2), 0, o);
    const hop = Math.abs(Math.sin(time * 4 + q.i * 0.9)), fade = Math.min(1, (s - q.a) / 5, (q.b - s) / 5);
    ob.position.set(o.x, o.y + hop * 0.6 - 0.1, o.z); ob.rotation.set(0, Math.atan2(o.tx, o.tz), Math.sin(time * 4 + q.i * 0.9) * 0.09); ob.scale.setScalar((q.i % 5 === 0 ? 1.25 : 1) * Math.max(0.01, fade));
  }, [0xd63a22, 0x2c3d6e, 0x2a2630, 0xe8a23a, 0x2f6a66]);
  walk('guests', guest, spots.filter((q) => q.i % 4));
  walk('guestShades', guestShade, spots.filter((q) => !(q.i % 4)));
  // fox fire drifting through the trees
  sparks(c, many(c, 300, () => { const s = R.int(c.N), sd = R() < 0.5 ? -1 : 1; t.at(s, sd * (t.val('w', s) + R.range(7, 40)), 0, o); return [o.x, o.y + R.range(1, 16), o.z, R() * 6.28]; }), 'c+=vec3(sin(t*.3+ph*3.)*2.,sin(t*.9+ph*5.)*1.6,cos(t*.4+ph*2.)*2.); sz=.55+.25*sin(t*5.+ph*11.); vC=vec3(.35,.72,1.);');
}

/* ---------- Castle Roofs ---------- */
// A hall under the road: white walls, a tiled skirt roof just below the deck. Top (the deck) at 0, 16 m wide, 14 m long.
function hall(k) {
  k.box('matte', 17, 62, 12, { c: C.plaster, p: [0, -34, 0], b: 0 });
  for (const s of [-1, 1]) for (const z of [-3, 3]) { k.box('glow', 0.1, 2.2, 2, { c: 0xc88a3c, p: [s * 8.56, -8, z], b: 0 }); k.box('matte', 0.3, 0.3, 2.6, { c: C.woodD, p: [s * 8.62, -6.7, z], b: 0 }); }
  k.box('matte', 17.3, 0.6, 12.3, { c: C.woodD, p: [0, -10.5, 0], b: 0 });
  k.box('roof', 20, 0.5, 13, { c: C.tile, p: [0, -17, 0], b: 0 });
  for (const s of [-1, 1]) for (const z of [-3, 3]) k.box('glow', 0.1, 2.2, 2, { c: 0xc88a3c, p: [s * 8.56, -14, z], b: 0 });
  for (const s of [-1, 1]) { // sloping tiles on both flanks, with a white ridge at the eave
    k.box('roof', 5.6, 0.55, 13.6, { c: C.tile, p: [s * 10.2, -3.6, 0], r: [0, 0, -s * 0.42], b: 0 });
    for (let z = -6; z <= 6; z += 2) k.cyl('roof', 0.28, 0.28, 5.6, 5, { c: 0x6c80a8, p: [s * 10.2, -3.25, z], r: [0, 0, Math.PI / 2 - s * 0.42] });
    k.box('matte', 0.7, 0.7, 13.6, { c: C.white, p: [s * 12.75, -4.75, 0], b: 0 });
    k.box('matte', 0.5, 0.5, 13.6, { c: C.white, p: [s * 8.2, -1.5, 0], b: 0 });
  }
}
function andon(k) { // low white lamp on a tile block
  k.box('roof', 0.8, 0.5, 0.8, { c: C.tile, p: [0, 0.2, 0], b: 0 });
  k.box('glow', 0.66, 0.9, 0.66, { c: 0xfff2d4, p: [0, 0.95, 0], b: 0, tint: 1 });
  k.box('matte', 0.92, 0.16, 0.92, { c: C.black, p: [0, 1.5, 0], b: 0 });
}
function keep(k, base) { // the white keep: stone base down to `base`, five storeys, golden fish on top
  const stone = [[46, base], [40, base * 0.5 + 6], [34, 12]];
  for (let i = 0; i + 1 < stone.length; i++) { const [a, y0] = stone[i], [b, y1] = stone[i + 1]; k.cyl('matte', a * 1.3, b * 1.3, y1 - y0, 4, { c: i ? C.stone : C.stoneD, p: [0, (y0 + y1) / 2, 0], r: [0, Math.PI / 4, 0] }); }
  let y = 12;
  [[31, 25, 12], [25, 20, 11], [20, 16, 10], [15, 12, 10], [10.5, 8.5, 10]].forEach(([w, d, h], i) => {
    k.box('matte', w * 2, h, d * 2, { c: C.white, p: [0, y + h / 2, 0], b: 0.3 });
    for (const [len, half, ry] of [[w, d, 0], [w, d, Math.PI], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]]) k.with([0, y, 0], ry, 1, () => {
      const n = Math.max(2, Math.floor(len / 4.6));
      for (let j = 0; j < n; j++) { const x = (j - (n - 1) / 2) * (len * 1.7 / n); k.box('glow', 2.2, 3.2, 0.2, { c: 0xd8963c, p: [x, h * 0.55, half + 0.1], b: 0 }); k.box('matte', 0.3, 3.4, 0.3, { c: C.black, p: [x, h * 0.55, half + 0.18], b: 0 }); k.box('matte', 2.9, 0.45, 0.6, { c: C.woodD, p: [x, h * 0.55 + 1.9, half + 0.2], b: 0 }); }
      k.box('matte', len * 2 + 0.2, 0.7, 0.3, { c: C.black, p: [0, 0.6, half + 0.1], b: 0 });
    });
    roof(k, { w: w + 5, d: d + 5, y: y + h - 1.4, h: i < 4 ? 5 : 8, ridge: i < 4 ? w - 4 : w * 0.6, tile: 1.7, rows: 3, c: C.tileGreen, trim: C.white });
    if (i === 1 || i === 3) for (const s of [-1, 1]) k.with([0, y + h - 0.6, s * (d + 1.5)], s > 0 ? 0 : Math.PI, 1, () => { plate(k, 'matte', [[-6.5, 0], [0, 6], [6.5, 0]], 1.2, { c: C.white }); plate(k, 'gold', [[-1.3, 1.4], [0, 3.4], [1.3, 1.4]], 0.4, { c: C.gold, p: [0, 0, 0.9] }); for (const e of [-1, 1]) k.beam('roof', [e * 7.4, -0.3, 0.3], [0, 6.8, 0.3], 0.9, { c: C.tileGreen }); });
    y += h + 1.2;
  });
  for (const s of [-1, 1]) k.tube('gold', [[s * 6, y + 5, 0], [s * 4.6, y + 7.5, 0], [s * 6.4, y + 10, 0], [s * 8, y + 9.4, 0]], 1, 7, 10, { c: C.gold, noAo: true });
}
function gateHouse(k, w, down) { // the great gate: the road goes out through the lord's front door
  for (const s of [-1, 1]) {
    k.box('matte', 8, 13 + down, 11, { c: C.stone, p: [s * (w + 6), (13 - down) / 2 - 0.5, 0], b: 0.6 });
    for (let y = 2; y < 12; y += 3.2) k.box('matte', 8.3, 0.25, 11.3, { c: C.stoneD, p: [s * (w + 6), y, 0], b: 0 });
    k.box('matte', 0.8, 11, 7, { c: C.woodD, p: [s * (w + 1.7), 5.5, -6], r: [0, s * 0.3, 0] }); // the doors stand open
    for (let y = 2; y < 11; y += 2.6) for (const z of [-8, -6, -4]) k.ball('gold', 0.3, { c: C.gold, p: [s * (w + 1.2), y, z] }, 6, 4);
    paperLamp(k, s * (w - 0.5), 9.6, 6.2, 1.3, C.white);
  }
  k.box('lacquer', w * 2 + 6, 1.6, 9, { c: C.black, p: [0, 13, 0] });
  k.box('matte', w * 2 + 16, 7, 9, { c: C.white, p: [0, 17.2, 0], b: 0.2 });
  for (const s of [-1, 1]) for (let x = -3; x <= 3; x++) { k.box('glow', 2.2, 2.8, 0.2, { c: 0xd8963c, p: [x * 4.2, 17.4, s * 4.6], b: 0 }); k.box('matte', 0.3, 3, 0.3, { c: C.black, p: [x * 4.2, 17.4, s * 4.75], b: 0 }); }
  roof(k, { w: w + 12, d: 8, y: 20.4, h: 6.4, ridge: w + 2, tile: 1.3, rows: 3, c: C.tileGreen, trim: C.white });
}
function turret(k) { // corner tower, ground to y 0, then two storeys
  k.box('matte', 11, 60, 11, { c: C.stone, p: [0, -30, 0], b: 0.8 });
  k.box('matte', 9, 7, 9, { c: C.white, p: [0, 3.5, 0], b: 0.2 }); roof(k, { w: 6.6, d: 6.6, y: 6.4, h: 2.6, ridge: 3, tile: 1.3, rows: 2 });
  k.box('matte', 6, 5, 6, { c: C.white, p: [0, 10.5, 0], b: 0.2 }); roof(k, { w: 5, d: 5, y: 12.6, h: 3.6, ridge: 1.6, tile: 1.2, rows: 2 });
  for (let i = 0; i < 4; i++) k.with([0, 0, 0], i * Math.PI / 2, 1, () => { k.box('glow', 1.6, 2, 0.2, { c: 0xd8963c, p: [0, 3.8, 4.6], b: 0 }); k.box('glow', 1.3, 1.6, 0.2, { c: 0xd8963c, p: [0, 10.6, 3.1], b: 0 }); });
}
function ninja(k) { // peeks over the roof, waves, hides. facing +z
  k.box('matte', 1.5, 1.8, 1, { c: 0x2a2c50, p: [0, 1.3, 0], b: 0.35 });
  k.ball('matte', 0.85, { c: 0x2a2c50, p: [0, 2.9, 0] }, 10, 8);
  k.box('matte', 1.2, 0.42, 0.3, { c: C.skin, p: [0, 3, 0.7], b: 0.1 });
  for (const s of [-1, 1]) { k.ball('lacquer', 0.13, { c: C.black, p: [s * 0.28, 3, 0.88] }, 5, 4); k.beam('matte', [s * 0.7, 1.9, 0], [s * 1.5, s > 0 ? 3.4 : 1, 0.2], 0.38, { c: 0x2a2c50 }); }
  k.box('cloth', 1.5, 0.28, 0.9, { c: C.verm, p: [0, 2.2, 0], b: 0 });
  k.box('cloth', 0.3, 0.2, 1.6, { c: C.verm, p: [0.5, 2.2, -1], r: [0.25, 0.2, 0], b: 0 });
}
function* castle(c) {
  const t = c.track, free = room(c), m = t.marks, R = rng(641), o = {}, f = t.f;
  def(c, 'dkAndon', andon); edges(c, 'dkAndon', 0xffe6b0, 0x70e8d0);
  // the keep in the middle of the coil
  let x = 0, z = 0, n = 0; for (let s = m.coil; s < m.coil + 550; s += 10) { x += f.px[s % c.N]; z += f.pz[s % c.N]; n++; } x /= n; z /= n;
  const toStart = Math.atan2(f.px[0] - x, f.pz[0] - z), base = c.SEA - 3;
  piece(c, 'keep', new THREE.Matrix4().makeRotationY(Math.round(toStart / (Math.PI / 2)) * (Math.PI / 2)).setPosition(x, 0, z), (k) => keep(k, base));
  c.taken.push([x, z, 60]);
  yield;
  piece(c, 'gateHouse', at(c, 8, 0, 0), (k) => gateHouse(k, t.val('w', 8), 18));
  for (const sd of [-1, 1]) { t.at(8, sd * (t.val('w', 8) + 6), 0, o); c.taken.push([o.x, o.z, 8]); }
  // halls under the road: you are driving on their roofs
  def(c, 'dkHall', hall, 640);
  for (const [n, a, b, br] of lanesOf(t)) {
    const F = t.fs[n];
    for (let s = a + (br ? 45 : 6); s < (br ? b - 45 : b); s += 15) {
      const i = t.idx(s); if (!F.floor[i] || !F.floor[t.idx(s + 7)] || !F.floor[t.idx(s - 7)]) continue;
      t.at(s, n * LANE, 0, o); const w = t.val('w', s, n * LANE), k = (w + 1.2) / 8.5;
      if (!free(o.x, o.z, w * 0.85 + 2, -80, o.y - 4)) continue;
      const mm = new THREE.Matrix4().makeRotationY(Math.atan2(o.tx, o.tz)).multiply(new THREE.Matrix4().makeScale(k, 1, 1.08)); mm.setPosition(o.x, o.y - 0.6, o.z); put(c, 'dkHall', mm);
      c.taken.push([o.x, o.z, w + 6]);
    }
  }
  // the terrace the crowd stands on at the start
  for (let s = c.N - 120; s <= c.N + 66; s += 12) {
    t.at(s, 0, 0, o); const w = t.val('w', s);
    c.kit('dkTerrace').on(at(c, s, 0, 0), (k) => k.box('matte', w * 2 + 27, 40, 12.6, { c: C.stone, p: [0, -21.4, 0], b: 0 }));
  }
  yield;
  def(c, 'dkTurret', turret, 700);
  let got = 0;
  beside(c, free, { every: 170, out: 14, r: 8, from: 120 }, (px, py, pz, s, sd) => { if (got++ > 11) return false; const mm = new THREE.Matrix4().makeRotationY(c.face(px, pz)); mm.setPosition(px, py - 2, pz); put(c, 'dkTurret', mm); return true; });
  for (const s of [m.west0 - 20, m.north0, m.east, m.yard1]) for (const sd of [-1, 1]) { const w = t.val('w', s); t.at(s, sd * (w + 3), 0, o); if (c.clear(o.x, o.y, o.z, 1.5, 9)) c.put('nobori', o.x, o.y - 0.5, o.z, Math.atan2(o.tx, o.tz)); }
  // ninjas who think nobody can see them
  const hide = [];
  for (let s = 180, j = 0; s < c.N - 100; s += 67, j++) { const sd = j % 2 ? 1 : -1, x1 = sd * (t.val('w', s) + 3.6); t.at(s, x1, 0, o); if (f.floor[t.idx(s)] && free(o.x, o.z, 1.4, o.y - 3, o.y + 5)) hide.push({ x: o.x, y: o.y, z: o.z, ry: Math.atan2(-o.rx * sd, -o.rz * sd) * 0.5 + Math.atan2(-o.tx, -o.tz) * 0.5, ph: R() * 6 }); }
  herd(c, 'ninjas', build(c, ninja, 1), hide.length, (i, time, ob) => { const q = hide[i], u = Math.max(0, Math.min(1, Math.sin(time * 1.4 + q.ph) * 2.5 + 0.9)); ob.position.set(q.x, q.y - 4.2 + u * 3.8, q.z); ob.rotation.set(0, q.ry, Math.sin(time * 9 + q.ph) * 0.06); ob.scale.setScalar(1.15); });
  // sky lanterns rising past the keep
  sparks(c, many(c, 110, () => { const a = R() * TAU, r = R.range(130, 330); return [x + Math.cos(a) * r, 0, z + Math.sin(a) * r, R() * 6.28]; }), 'float u=fract(t*.012+ph*.159); c.y=c.y+u*150.; c.x+=sin(t*.1+ph*4.)*9.; sz=2.1*smoothstep(0.,.1,u)*(1.-u); vC=vec3(1.,.62,.25);');
}

/* ---------- Firework Factory ---------- */
function bigRocket(k, w) { // stands over the road on four legs; the road runs between them
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    k.beam('lacquer', [s * (w + 6), -2, e * 11], [s * 5, 27, e * 4], 2.2, { c: C.black });
    k.box('matte', 5, 2.4, 5, { c: C.stone, p: [s * (w + 6), -0.6, e * 11] });
    for (let y = 2; y < 12; y += 4) k.beam('gold', [s * (w + 5.6 - y * 0.4), y, e * 10.6], [s * (w + 5.6 - y * 0.4), y + 1.6, e * 10], 2.6, { c: C.gold });
  }
  k.lathe('lacquer', [[6, 22], [9.5, 25], [10, 40], [10, 62], [9.2, 66]], 24, { c: C.verm, crease: 0.9 });
  for (const [y, c] of [[30, C.cream], [34, C.indigo], [56, C.cream]]) k.cyl('lacquer', 10.15, 10.15, 2.4, 24, { c, p: [0, y, 0], open: true, smooth: true });
  k.lathe('lacquer', [[11, 66], [8.4, 74], [4.4, 82], [0.01, 88]], 24, { c: C.indigo, crease: 0.9 });
  k.ball('gold', 1.6, { c: C.gold, p: [0, 88.4, 0] });
  for (let i = 0; i < 4; i++) k.with([0, 0, 0], i * Math.PI / 2 + Math.PI / 4, 1, () => plate(k, 'lacquer', [[8.6, 44], [19, 24], [19, 18], [8.6, 28]], 1.2, { c: C.gold }));
  k.cyl('lacquer', 4.4, 6.4, 4, 16, { c: C.black, p: [0, 20.6, 0] });
  k.cyl('glow', 3.6, 3.6, 0.3, 16, { c: 0xffa030, p: [0, 18.5, 0] });
  // a face, because every firework has one
  for (const v of [-1, 1]) k.with([0, 0, 0], v > 0 ? 0 : Math.PI, 1, () => {
    for (const s of [-1, 1]) { k.ball('glow', 2.2, { c: 0xa8a090, p: [s * 3.6, 49, 9.3], s: [1, 1.2, 0.35] }); k.ball('lacquer', 0.9, { c: C.black, p: [s * 3.3, 48.7, 10], s: [1, 1.2, 0.5] }); k.box('lacquer', 3.8, 0.8, 0.8, { c: C.black, p: [s * 3.6, 52.4, 9.6], r: [0, s * 0.35, s * 0.28], b: 0.2 }); }
    k.torus('lacquer', 3, 0.55, 6, 14, { c: C.black, p: [0, 44, 9.8], r: [0, 0, Math.PI], arc: Math.PI });
  });
}
function tube(k) { // a giant paper mortar, 17 m, mouth up, tint on the paper
  k.cyl('matte', 3.6, 3.8, 2, 12, { c: C.woodD, p: [0, 0.6, 0] });
  k.cyl('glow', 2.9, 2.9, 14, 14, { c: 0x4a4038, p: [0, 8.4, 0], tint: 0.55, open: true, smooth: true, noAo: true });
  for (const y of [2.4, 8.4, 15.4]) k.torus('lacquer', 3, 0.3, 4, 16, { c: C.gold, p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
  k.disc('glow', 2.9, 14, { c: 0xc86820, p: [0, 14.8, 0], r: [-Math.PI / 2, 0, 0] });
  k.tube('matte', [[2.9, 3, 0], [4.4, 2.6, 1], [4.2, 0.4, 2.4]], 0.14, 4, 8, { c: C.cream });
  k.ball('glow', 0.45, { c: 0xffd060, p: [4.2, 0.5, 2.4] }, 6, 4);
}
function shed(k) { // factory shed, door and windows towards +z
  k.box('matte', 17, 8, 11, { c: 0x9a5240, p: [0, 3, 0], b: 0.15 });
  for (const x of [-5.5, 5.5]) { k.box('glow', 3.6, 2.8, 0.2, { c: 0xd89038, p: [x, 4, 5.55], b: 0 }); k.box('matte', 0.3, 2.9, 0.3, { c: C.black, p: [x, 4, 5.7], b: 0 }); k.box('matte', 3.8, 0.3, 0.3, { c: C.black, p: [x, 4, 5.7], b: 0 }); }
  k.box('matte', 4.4, 5.4, 0.3, { c: C.woodD, p: [0, 1.7, 5.55], b: 0 });
  for (let x = -6; x <= 6; x += 4) { plate(k, 'matte', [[-2.1, 0], [2.1, 0], [2.1, 3]], 11.4, { c: C.tile, p: [x, 7, 0] }); k.box('glow', 0.2, 1.8, 9, { c: 0xc88030, p: [x + 2.2, 8.5, 0], b: 0 }); }
  k.cyl('matte', 1.2, 0.9, 12, 8, { c: 0x7a3a30, p: [6.5, 11, -3] }); k.cyl('lacquer', 1.15, 1.15, 0.8, 8, { c: C.black, p: [6.5, 17.2, -3] });
}
function barrels(k) { for (const [x, y, z] of [[0, 0, 0], [2.3, 0, 0.3], [1.1, 0, 2], [1.2, 2.4, 0.7]]) { k.cyl('matte', 1.05, 1.05, 2.3, 10, { c: C.wood, p: [x, y + 1.15, z] }); for (const h of [0.4, 1.9]) k.cyl('lacquer', 1.12, 1.12, 0.25, 10, { c: C.black, p: [x, y + h, z], open: true }); k.cyl('lacquer', 0.7, 0.7, 0.1, 8, { c: C.verm, p: [x, y + 2.35, z] }); } }
function target(k) { // a scorched practice target
  for (const s of [-1, 1]) k.beam('matte', [s * 2.6, 0, -0.5], [s * 1.6, 7, -0.3], 0.35, { c: C.woodD });
  [[3.4, C.cream], [2.5, C.verm], [1.6, C.cream], [0.75, C.verm]].forEach(([r, c], i) => k.cyl('glow', r, r, 0.3, 18, { c: i % 2 ? 0x9a2a14 : 0x8a8068, p: [0, 5.2, i * 0.08], r: [Math.PI / 2, 0, 0], noAo: true }));
  k.ball('matte', 1, { c: 0x3a3034, p: [2, 6.6, 0.2], s: [1, 0.8, 0.3] });
}
function edgeFuse(k) { // striped bollard with a bulb
  for (let i = 0; i < 3; i++) k.cyl('lacquer', 0.26, 0.26, 0.4, 6, { c: i % 2 ? C.cream : C.verm, p: [0, 0.2 + i * 0.4, 0], open: true });
  k.ball('glow', 0.52, { c: 0xffffff, p: [0, 1.6, 0], tint: 1 }, 7, 5);
}
function wheel(k) { // a catherine wheel facing +z, centre at 0
  k.torus('lacquer', 6, 0.35, 5, 24, { c: C.verm }); k.torus('lacquer', 3, 0.25, 4, 16, { c: C.gold });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.beam('matte', [0, 0, 0], [Math.cos(a) * 6, Math.sin(a) * 6, 0], 0.3, { c: C.woodL }); k.cyl('glow', 0.5, 0.5, 2.2, 6, { c: i % 2 ? 0xffd050 : 0xff6030, p: [Math.cos(a) * 6, Math.sin(a) * 6, 0], r: [0, 0, a] }); }
  k.ball('gold', 0.9, { c: C.gold });
}
function* fireworks(c) {
  const t = c.track, free = room(c), m = t.marks, R = rng(757), o = {};
  def(c, 'dkFuse', edgeFuse); edges(c, 'dkFuse', 0xffd060, 0x58d8ff);
  const hs = 232, w = t.val('w', hs);
  piece(c, 'bigRocket', at(c, hs, 0, 0), (k) => bigRocket(k, w));
  for (const sd of [-1, 1]) { t.at(hs, sd * (w + 6), 0, o); c.taken.push([o.x, o.z, 12]); }
  yield;
  // the wheels of sparks
  const geo = build(c, wheel), spots = [];
  for (const [s, sd] of [[m.finL1 - 20, -1], [m.gun1 - 60, 1], [m.land1 + 40, -1], [m.nose, -1], [m.nose1 + 60, 1], [m.land2 + 60, -1], [c.N - 70, 1], [110, -1]]) {
    const x = sd * (t.val('w', s) + 10); t.at(s, x, 0, o); if (!free(o.x, o.z, 7, o.y - 2, o.y + 18)) continue;
    const M = at(c, s, 0, x), ry = new THREE.Euler().setFromRotationMatrix(M, 'YXZ').y - sd * 0.5, p = new V(o.x, o.y + 9, o.z), j = spots.length;
    c.kit('dkWheelPosts').on(M, (k) => { k.cyl('lacquer', 0.6, 0.45, 12, 8, { c: C.black, p: [0, 3, -1] }); k.box('matte', 3.4, 1.4, 3.4, { c: C.stone, p: [0, -0.4, -1] }); });
    const me = mesh(c, geo, 'sparkWheel'); mover(c, me, (time, q) => { q.position.copy(p); q.rotation.set(0, ry, time * (j % 2 ? -2.4 : 3.1), 'YXZ'); });
    spots.push({ p, ry, dir: j % 2 ? -1 : 1 }); c.taken.push([o.x, o.z, 8]);
  }
  // sparks thrown off the rims: each wheel's plane is turned by its heading
  for (const q of spots) sparks(c, many(c, 46, (i) => [q.p.x, q.p.y, q.p.z, R() * 6.28]), `float u=fract(t*1.3+ph*7.31); float a=ph*9.+t*${(q.dir * 2.8).toFixed(1)}; float rad=6.+u*6.; vec3 rt=vec3(${Math.cos(q.ry).toFixed(3)},0.,${(-Math.sin(q.ry)).toFixed(3)}); c+=rt*cos(a)*rad+vec3(0.,sin(a)*rad-u*u*5.,0.); sz=.75*(1.-u); vC=mix(vec3(1.,.95,.6),vec3(1.,.3,.05),u);`);
  yield;
  // tubes, sheds, powder and targets
  def(c, 'dkTube', tube, 700); def(c, 'dkShed', shed, 640); def(c, 'dkBarrels', barrels, 300); def(c, 'dkTarget', target, 420);
  let n = 0;
  beside(c, free, { every: 118, out: 12, r: 11, from: 130, to: m.nose0 - 40 }, (x, y, z, s, sd) => { const mm = new THREE.Matrix4().makeRotationY(c.face(x, z)); mm.setPosition(x, y - 0.6, z); put(c, 'dkShed', mm); return true; });
  beside(c, free, { every: 118, out: 12, r: 11, from: m.nose1 + 40 }, (x, y, z) => { const mm = new THREE.Matrix4().makeRotationY(c.face(x, z)); mm.setPosition(x, y - 0.6, z); put(c, 'dkShed', mm); return true; });
  beside(c, free, { every: 57, out: 6, r: 4.6, from: 60 }, (x, y, z, s, sd) => {
    const cols = [C.verm, C.indigo, 0x2f8a84, C.gold, 0x8a4a9a]; let ok = false;
    for (let i = 0; i < 3; i++) { const x1 = sd * (t.val('w', s) + 9 + i * 1.5); t.at(s + i * 8.5 - 8, x1, 0, o); if (!free(o.x, o.z, 4, o.y - 2, o.y + 18)) continue; const mm = new THREE.Matrix4().makeScale(1, 0.8 + hash(s, i) * 0.45, 1); mm.setPosition(o.x, o.y - 0.5, o.z); put(c, 'dkTube', mm, cols[(n + i) % 5]); ok = true; } n++; return ok;
  });
  beside(c, free, { every: 83, out: 2, r: 2.4, from: 100 }, (x, y, z, s, sd) => { put(c, 'dkBarrels', turn(at(c, s, 0, sd * (t.val('w', s) + 3.6)), hash(s, sd) * 6)); return true; });
  // the testing range at the nose
  for (let s = m.nose0; s < m.nose1; s += 26) for (const sd of [-1, 1]) { const x = sd * (t.val('w', s) + 8 + hash(s, sd) * 6); t.at(s, x, 0, o); if (free(o.x, o.z, 4, o.y - 2, o.y + 9)) put(c, 'dkTarget', turn(at(c, s, 0, x), -sd * 0.6)); }
  yield;
  // rockets bursting over the factory, and smoke-light from the chimneys
  let cx = 0, cz = 0; for (let s = 0; s < c.N; s += 25) { cx += t.f.px[s]; cz += t.f.pz[s]; } cx /= Math.ceil(c.N / 25); cz /= Math.ceil(c.N / 25);
  const cols = ['vec3(1.,.35,.2)', 'vec3(1.,.82,.3)', 'vec3(.35,.9,1.)', 'vec3(1.,.45,.85)', 'vec3(.55,1.,.45)'];
  const list = [];
  for (let b = 0; b < 9; b++) { const a = b / 9 * TAU, r = 150 + hash(b, 2) * 230, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = 85 + hash(b, 7) * 70; for (let i = 0; i < [22, 34, 50][c.q]; i++) list.push([x, y, z, b * 100 + R() * 99]); }
  sparks(c, list, `float b=floor(ph/100.), r1=fract(ph*.6180339), r2=fract(ph*.7548777*7.); float u=fract(t*.23+b*.37); float e=1.-pow(1.-u,3.); float an=r1*6.2832, zz=r2*2.-1.; vec3 d=vec3(cos(an)*sqrt(1.-zz*zz), zz, sin(an)*sqrt(1.-zz*zz)); c+=d*e*34.; c.y-=u*u*16.; sz=2.4*(1.-u)*(1.-u)+.3*step(u,.8); float k=mod(b,5.); vC=k<.5?${cols[0]}:k<1.5?${cols[1]}:k<2.5?${cols[2]}:k<3.5?${cols[3]}:${cols[4]};`);
}

export default {
  lanterns: { build: lanterns, dress: (I, place, R) => { if (R() < 0.5) place('lantern', 1.3); if (R() < 0.35) place('house', 1.2); if (R() < 0.6) place('rock', 1.2); } },
  foxwed: { build: foxwed, dress: (I, place, R) => { if (R() < 0.5) place('lantern', 1.3); if (R() < 0.2) place('pagoda', 1.1); place('rock', R.range(0.8, 1.8)); } },
  castle: { build: castle, dress: (I, place, R) => { if (R() < 0.6) place('house', 1.4); if (R() < 0.3) place('house', 1.2); if (R() < 0.25) place('pagoda', 1.1); if (R() < 0.5) place('lantern', 1.3); } },
  fireworks: { build: fireworks, dress: (I, place, R) => { if (R() < 0.4) place('house', 1.3); if (R() < 0.4) place('rock', 1.4); if (R() < 0.3) place('lantern', 1.3); } },
};
