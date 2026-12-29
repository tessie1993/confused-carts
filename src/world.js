// Everything around the race. The painting is done by the modules in look/; this file says what stands where.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { U, customMat, col, SOFT } from './print.js';
import { setPrint, LOOK } from './look/materials.js';
import { lampsLit } from './look/prints.js';
import { buildLand } from './look/land.js';
import { buildRoad } from './look/road.js';
import { buildSky, cloudBank } from './look/sky.js';
import { waterMat, floodMat, fallsMat, mist } from './look/water.js';
import { forest, grassField, petals } from './look/plants.js';
import { planting } from './look/planting.js';
import { groundBlend, surface } from './look/surfaces.js';
import { C, Kit, hero, models, paperLamp, plate, propLight, propMat, roof, sweep } from './look/props.js';
import { Scatter } from './look/scatter.js';
import { SETS } from './look/sets/index.js';
import { buildFeats } from './look/roadfeats.js';
import { arcadeOf, mouth, nose, sideRoads } from './look/sideroads.js';
import { PAL, TAU, lerp, rng } from './core.js';
import { LANE } from './track.js';

export const PRINTS = {
  sunset: { name: 'Vermilion Dusk', jp: '夕焼', sky: [0xffdc9a, 0xffa873, 0xf6867a, 0x5b86a8, 0x253a66], sun: 0xdf3022, sunEl: 0.27, sunR: 0.205, haze: 0xffb98c, haze2: 0xffdca0, shade: 0x3a3f78, fog: 0.00125, grade: [1, 1, 1], sea: [0x3f8fae, 0xffd0a0], cloud: [0xfff1c9, 0xffb79a], fuji: [0x2c4474, 0xf0a08a], road: 0x5d6f9a, leaf: 1 },
  night: { name: 'Festival Night', jp: '夜祭', sky: [0x6d6aa6, 0x3e4b86, 0x253a6b, 0x18254c, 0x10162f], sun: 0xfff1c9, sunEl: 0.42, sunR: 0.12, haze: 0x4a5490, haze2: 0x7c72a8, shade: 0x141a44, fog: 0.0013, grade: [0.80, 0.82, 1.0], amb: [0x5a66a4, 0x54487a, 0x8fa2e0], sea: [0x1f4370, 0x5a5f9c], cloud: [0xb9bfe4, 0x6e76b4], fuji: [0x1a2550, 0x4a5490], road: 0x666a86, leaf: 1 },
  winter: { name: 'First Snow', jp: '初雪', sky: [0xfff0dc, 0xf3cfc6, 0xb9cbd8, 0x7fa9c4, 0x3f6d98], sun: 0xe8604c, sunEl: 0.2, sunR: 0.15, haze: 0xe9d6d2, haze2: 0xfff0dc, shade: 0x4a5f96, fog: 0.0017, grade: [1, 1, 1.02], amb: [0x7f8fb4, 0x877f94, 0xffe6cc], sea: [0x5b93b0, 0xe9d6d2], cloud: [0xffffff, 0xc4d4e4], fuji: [0x47689a, 0xdcd2d8], road: 0x53648c, snow: 1 },
  storm: { name: 'Great Wave', jp: '嵐', sky: [0x9fb0a6, 0x6f8790, 0x4a6579, 0x2f4a63, 0x182a42], sun: 0xf0a03a, sunEl: 0.24, sunR: 0.14, haze: 0x8296a0, haze2: 0x9fb0a6, shade: 0x22365c, fog: 0.0021, grade: [0.92, 0.98, 1], amb: [0x74849a, 0x666e74, 0xd8cca4], sea: [0x1f5a82, 0x8296a0], cloud: [0xaebbb8, 0x4f6675], fuji: [0x2d4a68, 0x9aa894], road: 0x506788, rain: 1 },
  dawn: { name: 'Mist at Dawn', jp: '朝霧', sky: [0xffe4da, 0xf8bcc8, 0xc4e6d6, 0x8ac6c4, 0x4f86a8], sun: 0xf07a80, sunEl: 0.18, sunR: 0.17, haze: 0xe4d6d2, haze2: 0xd8ece0, shade: 0x3f6078, fog: 0.0019, grade: [1, 1, 1], amb: [0x86a8b0, 0x9a8a8c, 0xffd8cc], sea: [0x5aa0a4, 0xf4c8c4], cloud: [0xfff0ec, 0xf2b8c4], fuji: [0x4a7488, 0xd8c4cc], road: 0x5a6a94, leaf: 1 },
  noon: { name: 'High Summer', jp: '真夏', sky: [0xdff2fa, 0xa6d8f8, 0x6cbaf2, 0x3c93e6, 0x1c62c4], sun: 0xffc63a, sunEl: 0.52, sunR: 0.14, haze: 0xbcdcf2, haze2: 0xe4f4fc, shade: 0x34589c, fog: 0.001, grade: [1, 1, 1], amb: [0x7fa8e0, 0x8a8a70, 0xfff0d8], sea: [0x1f8cc0, 0xbcdcf2], cloud: [0xffffff, 0xc4daf6], fuji: [0x3a66a4, 0xc4dcf0], road: 0x5a6a9c, leaf: 1 },
  ember: { name: 'Ash and Ember', jp: '灰と火', sky: [0xff8a42, 0xd0462c, 0x8e2628, 0x521a2a, 0x24101e], sun: 0xffb43a, sunEl: 0.2, sunR: 0.17, haze: 0x9a4436, haze2: 0xe0703c, shade: 0x2a1428, fog: 0.0017, grade: [1, 0.95, 0.93], amb: [0x8a4a52, 0x6a3a30, 0xffa878], sea: [0x3a2030, 0xc85432], cloud: [0xd8785a, 0x5a2a30], fuji: [0x120a0e, 0x52201e], road: 0x5a5272, ember: 1, motes: 0xff7418 },
  aurora: { name: 'Northern Silk', jp: '極光', sky: [0x3a7a78, 0x1e5466, 0x123058, 0x0a1a42, 0x050c28], sun: 0xe4fff4, sunEl: 0.36, sunR: 0.09, haze: 0x24485c, haze2: 0x3a7a78, shade: 0x0c1c3a, fog: 0.0012, grade: [0.8, 0.9, 1.0], amb: [0x3a8a86, 0x54487a, 0x8fd8d0], sea: [0x123a58, 0x3a8a80], cloud: [0x8ac8c4, 0x3a6a8c], fuji: [0x10243c, 0x2a5c68], road: 0x5a6a84, motes: 0x9affda },
};
// Each course is its own place: horizon, island ground and tree mix.
const THEMES = {
  eight: { land: 0, ground: { sea: -20, reach: 78, hill: 8, steep: 0.7 } }, // festival harbour
  river: { land: 1, ground: { sea: -18, reach: 105, hill: 17, steep: 0.6 } }, // tea country
  spine: { land: 2, ground: { sea: -42, reach: 80, hill: 34, steep: 1.2 } }, // mountain temple
};
let SEA = -20;
/* ---------- cloud banks between the islands ---------- */
function clouds(track, print, q, land, dir) {
  const R = rng(77), list = [], f = track.f, N = track.N, lanes = [[f, 0, N], ...track.branches.map((b) => [b.f, b.s0, b.s1])]; // side roads too: no cloud may cross a lane
  const put = (x, y, z, s) => { for (const [q, a, b] of lanes) for (let i = a; i < b; i += 12) { const dy = q.py[i] - y; if (dy > -s * 0.2 - 10 && dy < s * 0.55 + 10 && Math.hypot(q.px[i] - x, q.pz[i] - z) < s * 0.62 + 26) return; } list.push([x, y, z, s]); };
  const n = q > 0 ? 1 : 0.6, low = SEA + 5;
  for (let i = 0; i < 26 * n; i++) { const a = R() * TAU, r = R.range(480, 1050), s = R.range(150, 330); put(Math.cos(a) * r, low + s * 0.1, Math.sin(a) * r, s); }
  if (land === 2) for (let i = 0; i < 60 * n; i++) { const a = R() * TAU, r = R.range(60, 620), s = R.range(90, 190); put(Math.cos(a) * r, low + R.range(0, 12) + s * 0.08, Math.sin(a) * r, s); } // the mountain stands in a sea of cloud
  return cloudBank(list, q, print, dir, SEA);
}

/* ---------- flooded bridges ---------- */
// Shallow running water over the bridges, and the falls it makes over both edges.
function flood(track, print, q) {
  const grp = new THREE.Group(), o = {}, mat = floodMat({ q, print }), foot = [];
  const wet = [...track.zone('flood').map((z) => ({ ...z, X: 0 })), ...track.branches.filter((b) => b.flood || b.id === 'reeds').map((b) => { const q = b.flood || [0.14, 0.86]; return { s0: b.s0 + q[0] * (b.s1 - b.s0), s1: b.s0 + q[1] * (b.s1 - b.s0), X: b.n * LANE, side: 1 }; })];
  for (const z of wet) {
    const p = [], n = [], a = [], ix = []; let row = 0; const M = 10;
    for (let s = z.s0; s <= z.s1; s += 3) {
      const wl = track.val('wl', s, z.X), wr = track.val('wr', s, z.X), end = Math.min(s - z.s0, z.s1 - s), h = 0.10 * Math.min(1, end / 8) - 0.02;
      for (let j = 0; j <= M; j++) { const x = lerp(-wl, wr, j / M); track.at(s, z.X + x, h + Math.sin(s * 0.3 + j) * 0.012, o); p.push(o.x, o.y, o.z); n.push(o.ux, o.uy, o.uz); a.push(Math.max(0, 1 - Math.min(end / 7, (x + wl) / 1.6, (wr - x) / 1.6))); if (row && j < M) { const b = row * (M + 1) + j; ix.push(b, b - M - 1, b + 1, b - M - 1, b - M, b + 1); } }
      row++;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aShore', new THREE.Float32BufferAttribute(a, 1)); g.setIndex(ix); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = q > 0; m.renderOrder = -1; grp.add(m);
    if (z.side) continue;
    const P = [], A = [], N = [], I = []; let k = 0;
    for (const sd of [-1, 1]) for (let s = z.s0 + 12; s < z.s1 - 14; s += 3) {
      for (const ss of [s, s + 3]) { const w = track.edge(ss, sd, z.X); track.at(ss, z.X + sd * (w + 0.75), 0.1, o); const x = o.x, y = o.y, zz = o.z, H = y - SEA; for (const t of [0, 0.03, 0.12, 0.35, 1]) { const out = Math.sqrt(t) * 5; P.push(x + o.rx * sd * out, y - t * H, zz + o.rz * sd * out); N.push(o.rx * sd, 0.2, o.rz * sd); A.push(ss * sd, -t * H, H, 0); } }
      for (let j = 0; j < 4; j++) I.push(k + j, k + j + 1, k + j + 5, k + j + 5, k + j + 1, k + j + 6); k += 10; if (Math.round(s - z.s0) % 9 === 0) { const e = P.length - 3; foot.push([P[e], SEA + 1, P[e + 2], 9]); }
    }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g2.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g2.setAttribute('aS', new THREE.Float32BufferAttribute(A, 4)); g2.setIndex(I); grp.add(new THREE.Mesh(g2, fallsMat({ q, print })));
  }
  return { group: grp, mat, foot };
}
// A hanging sheet of water, W wide and H high, its lip in the middle of the top edge.
function sheet(W, H, nx = 8, bow = 0) {
  const g = new THREE.PlaneGeometry(W, H, nx, 14), P = g.attributes.position, A = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), t = Math.pow(Math.max(0, H / 2 - P.getY(i)) / H, 1.8); A.set([x, -t * H, H, 0], i * 4); P.setXYZ(i, x * (1 + t * 0.2), -t * H, Math.min(4, Math.sqrt(t * H) * 0.7) - Math.pow(Math.abs(x) / W * 2, 2) * bow); }
  g.setAttribute('aS', new THREE.BufferAttribute(A, 4)); g.computeVertexNormals(); return g;
}

/* ---------- small things that drift, wheel or blink in the air ---------- */
// geo instanced at list [x,y,z,phase]; `move` edits p (local) and c (centre).
function flock(geo, list, move, extra = {}, frag = 'gl_FragColor=vec4(haze(vC*uGrade,vW)*.5+vC*uGrade*.5,1.);') {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); g.setAttribute('color', geo.attributes.color); g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = list.length;
  const m = customMat('attribute vec4 color; attribute vec4 aA; varying vec3 vC,vW; varying vec2 vQ; uniform float uTime; uniform vec3 uEye; void main(){ vec3 p=position, c=aA.xyz; float t=uTime, ph=aA.w; vC=pow(color.rgb,vec3(.4545)); vQ=position.xy; ' + move + ' vW=c+p; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', '#COMMON\nvarying vec3 vC,vW; varying vec2 vQ; void main(){ ' + frag + ' }', {}, extra);
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

/* ---------- storm rain: one instanced mesh that wraps around the camera ---------- */
function rain(n) {
  const R = rng(9), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 3 }, () => R())), 3)); g.instanceCount = n;
  const m = customMat(`attribute vec3 aA; uniform float uTime; uniform vec3 uEye; varying float vA; void main(){ vec3 B=vec3(56.,30.,56.), v=vec3(12.,-45.,0.); vec3 c=uEye+(fract(aA+(v*uTime-uEye)/B)-.5)*B; vec3 d=normalize(v), r=normalize(cross(d,c-uEye)); vA=position.y; vec3 p=c+r*position.x*.035-d*position.y*1.5; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `varying float vA; void main(){ float a=(1.-vA)*.5; gl_FragColor=vec4(vec3(.80,.88,.90)*a,a*.8); }`, {}, SOFT);
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; return mesh;
}

/* ---------- pieces built for one place ---------- */
function startGate(k, w) {
  for (const s of [-1, 1]) { k.box('lacquer', 2.2, 13, 2.2, { c: C.verm, p: [s * w, 5, 0], b: 0.3 }); k.box('lacquer', 2.9, 1.6, 2.9, { c: C.black, p: [s * w, 0.1, 0], b: 0.2 }); k.box('matte', 3.8, 1.4, 3.8, { c: C.stone, p: [s * w, -0.9, 0], b: 0.2, moss: true }); for (const y of [1.2, 9.7]) k.box('gold', 2.5, 0.5, 2.5, { c: C.gold, p: [s * w, y, 0], b: 0.08 }); k.beam('lacquer', [s * w, 6.4, 0], [s * (w - 3.4), 8.6, 0], 0.7, { c: C.verm }); }
  k.box('lacquer', w * 2 + 5, 1.3, 1.6, { c: C.verm, p: [0, 11.3, 0], b: 0.2 }); k.box('gold', w * 2 + 1.2, 3.0, 0.7, { c: C.gold, p: [0, 9, 0], b: 0.08 }); k.box('lacquer', w * 2 + 0.7, 2.6, 0.9, { c: 0xfff0d4, p: [0, 9, 0], b: 0.05 });
  const ring = (r, n = 24) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r]);
  for (const v of [-1, 1]) k.with([0, 0, 0], v > 0 ? 0 : Math.PI, 1, () => { for (let i = -4; i <= 4; i++) { const x = i * (w / 4.6), a = i % 2 ? C.verm : C.indigo; plate(k, 'lacquer', ring(1.0), 0, { c: a, p: [x, 9, 0.5] }); plate(k, 'lacquer', ring(0.78), 0, { c: C.white, p: [x, 9, 0.52] }); for (let j = 0; j < 3; j++) { const t = j / 3 * TAU + (i % 2 ? 0.5 : 0); plate(k, 'lacquer', ring(0.27, 12), 0, { c: a, p: [x + Math.cos(t) * 0.38, 9 + Math.sin(t) * 0.38, 0.54] }); } } });
  roof(k, { w: w + 4.6, d: 3.4, y: 12.1, h: 2.8, ridge: w + 1.4, tile: 0.9, rows: 3, rafters: true }); roof(k, { w: w * 0.45, d: 2.3, y: 15.2, h: 2.3, ridge: w * 0.24, tile: 0.7, rows: 2 });
  for (let i = -3; i <= 3; i++) paperLamp(k, i * (w / 3.6), 6.3, 0, 0.72, i % 2 ? C.gold : C.verm);
}
// A pair of posts that carries a road over low ground or water; feet: ground height below each post.
function pier(k, o, w, feet, wood, X) {
  const c = wood ? C.woodD : C.verm, mat = wood ? 'matte' : 'lacquer', top = -1.5, xs = [-w, w], y0 = feet.map((y) => y - o.y);
  xs.forEach((x, i) => { const h = top - y0[i] + 1; k.cyl(mat, 0.85, 0.7, h, 10, { c, p: [x, y0[i] - 1 + h / 2, 0], smooth: true, wear: 0.04 }); if (!wood) k.cyl('lacquer', 1.02, 0.98, 2.2, 10, { c: C.black, p: [x, y0[i] + 1.4, 0], smooth: true }); k.cyl('matte', 1.9, 1.5, 1.6, 8, { c: C.stoneD, p: [x, y0[i] + 0.1, 0] }); });
  k.box(mat, w * 2 + 3.4, 0.9, 1.3, { c, p: [0, top - 0.2, 0], b: 0.15 }); const lo = Math.max(y0[0], y0[1]);
  for (let y = top - 6; y > lo + 3; y -= 9) { k.box(mat, w * 2 + 1, 0.55, 0.7, { c, p: [0, y, 0], b: 0 }); if (y - 9 > lo + 1) for (const s of [-1, 1]) k.beam('matte', [-s * w, y, 0], [s * w, y - 9, 0], 0.4, { c: C.woodD }); }
}
const pennant = (k, a, b, y, n) => { k.tube('matte', [[a, y, 0], [(a + b) / 2, y - 1.4, 0], [b, y, 0]], 0.05, 4, 10, { c: C.black }); for (let i = 1; i < n; i++) { const t = i / n, x = lerp(a, b, t), h = y - 1.4 * 4 * t * (1 - t) * 0.98; plate(k, 'cloth', [[-0.5, 0], [0.5, 0], [0, -1.25]], 0, { c: [C.verm, C.white, C.indigo, C.gold][i % 4], p: [x, h, 0], sway: (px, py) => -py * 0.16 }); } };

/* ---------- assemble ---------- */
export function buildWorld(track, printId = 'sunset', quality = 1) {
  const P = PRINTS[printId], T = track.def.theme || THEMES[track.id] || THEMES.eight, SET = SETS[T.set], off = new Set(T.skip || []), hooks = [], root = new THREE.Group(), f = track.f, N = track.N, R = rng(4242), o = {}, q = quality < 0.6 ? 0 : quality < 0.9 ? 1 : 2, NIGHT = lampsLit(printId);
  SEA = T.ground.sea;
  setPrint(printId, !!track.mirror); propLight(printId); { const d = LOOK.dir, k = Math.cos(P.sunEl) / Math.hypot(d.x, d.z); U.uSun.value.set(d.x * k, Math.sin(P.sunEl), d.z * k); } U.uHaze.value.copy(col(P.haze)); U.uHaze2.value.copy(col(P.haze2)); U.uShade.value.copy(col(P.shade)); U.uFog.value = P.fog; { const am = P.amb || [0x6f789e, 0x86646c, 0xffd49a]; U.uAmbT.value.copy(col(am[0])); U.uAmbB.value.copy(col(am[1])); U.uSunC.value.copy(col(am[2])); U.uSkyR.value.copy(col(P.sky[1])); U.uLit.value.copy(LOOK.dir); } U.uGrade.value.set(...P.grade);
  U.uNight.value = NIGHT ? 1 : 0; U.uWet.value = P.rain ? 1 : 0;
  const sky = buildSky(printId, q, !!track.mirror); LOOK.envScene = sky.envScene; root.add(sky.group);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  const lanes = [[0, 0, N], ...track.branches.map((b) => [b.n, b.s0, b.s1])], jumps = track.zone('gap'), fallZones = track.zone('falls');
  // Where water passes under a road: the middle of the flooded bridges, and every jump.
  const spans = [...track.zone('flood').map((z) => [0, z.s0 + 24, z.s1 - 24]), ...jumps.map((z) => [0, z.s0 - 6, z.s1 + 6]), ...track.branches.filter((b) => b.gap).map((b) => [b.n, b.s0 + b.gap[0] * (b.s1 - b.s0) - 4, b.s0 + b.gap[1] * (b.s1 - b.s0) + 4]), ...(T.spans?.(track) || [])], open_ = (lane, i) => spans.some((z) => z[0] === lane && i > z[1] && i < z[2]);
  // Samples of every lane, for finding out what is free. `side` is the extra margin kept from side-road edges (greenery).
  const ff = { s: [], lane: [], px: [], py: [], pz: [], rx: [], rz: [], ry: [], wl: [], wr: [], w: [], curl: [], open: [] };
  for (const [lane, a, b] of lanes) { const l = track.fs[lane]; for (let i = a; i < b; i += 3) { ff.s.push(i); ff.lane.push(lane); for (const k of ['px', 'py', 'pz', 'rx', 'rz', 'ry', 'wl', 'wr', 'curl']) ff[k].push(l[k][i]); ff.w.push(Math.max(l.wl[i], l.wr[i])); ff.open.push(T.float || open_(lane, i) ? 1 : 0); } }
  const cells = new Map(), key = (a, b) => a * 4096 + b; for (let i = 0; i < ff.s.length; i++) { const k = key(Math.floor(ff.px[i] / 60), Math.floor(ff.pz[i] / 60)); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
  const around = (x, z, r, fn) => { for (let a = Math.floor((x - r) / 60); a <= Math.floor((x + r) / 60); a++) for (let b = Math.floor((z - r) / 60); b <= Math.floor((z + r) / 60); b++) { const l = cells.get(key(a, b)); if (l) for (const i of l) if (fn(i, Math.hypot(ff.px[i] - x, ff.pz[i] - z))) return; } };
  const clear = (x, y, z, r, up = 26, side = 0, own = -1, os = 0) => { let ok = true; around(x, z, r + 20, (i, d) => { if (d > r + 20 || (ff.lane[i] === own && Math.abs(ff.s[i] - os) < 30)) return; const dy = ff.py[i] - y; if (dy <= -8 || dy >= up) return; const w = ff.curl[i] > 0.01 ? 18 : (x - ff.px[i]) * ff.rx[i] + (z - ff.pz[i]) * ff.rz[i] > 0 ? ff.wr[i] : ff.wl[i]; if (d < w + Math.max(1, ff.lane[i] ? side : 0) + r) return !(ok = false); }); return ok; };
  const nearRoad = (x, z) => { let n = 1e9; for (let i = 0; i < ff.s.length; i += 4) n = Math.min(n, Math.hypot(ff.px[i] - x, ff.pz[i] - z)); return n; };
  const basis = (s, x, h) => { track.at(s, x, h, o); M.makeBasis(p3.set(o.rx, o.ry, o.rz), new THREE.Vector3(o.ux, o.uy, o.uz), new THREE.Vector3(-o.tx, -o.ty, -o.tz)); M.setPosition(o.x, o.y, o.z); return M; };
  const flat = (s) => { const i = track.idx(s); return f.floor[i] && f.curl[i] < 0.001 && !track.loops.some((l) => s > l.s0 - 40 && s < l.s1 + 40); };
  const fork = (s, r = 60) => track.branches.some((b) => Math.abs(track.delta(s, b.s0)) < r || Math.abs(track.delta(s, b.s1)) < r + 20);

  // Things in numbers go to the scatter, single pieces into kits that are joined per stretch of road.
  const was = new THREE.Vector3(1e9, 0, 0); // where the camera was: after a cut everything is chosen anew at once
  const pieces = []; // the fused pieces, hidden when far
  const props = new Scatter({ q, print: printId }), kits = new Map(), green = [], taken = [], FOOT = { house: 8, pagoda: 8, mill: 9, terrace: 9.5, stairs: 11, belfry: 7, stall: 4, rock: 1.6, lantern: 1, bigTorii: 3, nobori: 1, chochin: 1.6, foxShrine: 3.4, goat: 1.4, cairn: 1.2 }, BEND = new Set(['nobori', 'flag']);
  const put = (kind, x, y, z, ry = 0, s = 1, c = null, mat = null, v = 0) => { if (mat) M.copy(mat); else M.compose(p3.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), typeof s === 'number' ? s3.set(s, s, s) : s3.set(...s)); if (P.rain && BEND.has(kind)) M.elements[4] += 0.12 * M.elements[5]; const e = M.elements; if (FOOT[kind]) taken.push([e[12], e[14], FOOT[kind] * Math.hypot(e[0], e[2])]); props.put(kind, M, c, v); };
  const kit = (name) => { let k = kits.get(name); if (!k) { kits.set(name, (k = new Kit({ q, print: printId }))); k.ao = false; k.snow = !!P.snow; } return k; };
  const grow = (type, x, y, z, s) => green.push({ type, x, y, z, s, r: R() * TAU });
  // where the roadside lamps stand, and the warm pool each one throws on its own road
  const lamps = [], lamp = (s, X, x) => { track.at(s, X + x, 0, o); if (clear(o.x, o.y, o.z, 2.4, 8, 0, X / LANE, s)) lamps.push({ s, X, x }); };
  if (!off.has('lamps')) for (let s = 14; s < N - 8; s += 27) { const i = Math.floor(s); if (!f.floor[i] || f.curl[i] > 0.001 || track.loops.some((l) => s > l.s0 - 14 && s < l.s1 + 14)) continue; const sd = Math.floor(s / 27) % 2 ? 1 : -1; lamp(s, 0, sd * (track.edge(s, sd) + 1)); }
  for (const b of track.branches) { if (b.id === 'cave') continue; for (let s = b.s0 + 34; s < b.s1 - 30; s += 22) if (b.f.floor[track.idx(s)]) lamp(s, b.n * LANE, (Math.round(s / 22) % 2 ? 1 : -1) * (b.w + 1.1)); }

  // the hero landmark: a clear spot near the middle of the course, on an island of its own
  const HR = T.hr ?? ({ eight: 30, river: 40, spine: 74 }[track.id] || 40); let hx = 0, hz = 0, cx = 0, cz = 0;
  { let n = 0, best = 1e9; for (let i = 0; i < N; i += 20) { cx += f.px[i]; cz += f.pz[i]; n++; } cx /= n; cz /= n;
    const avoid = fallZones.flatMap((z) => [-1, 1].map((sd) => { track.at(z.s, sd * (z.off + 20), 0, o); return [o.x, o.z]; }));
    for (let x = -600; x <= 600; x += 30) for (let z = -600; z <= 600; z += 30) { const near = nearRoad(x, z); if (near < HR + 28 || avoid.some((a) => Math.hypot(a[0] - x, a[1] - z) < HR + 30)) continue; const sc = Math.hypot(x - cx, z - cz) + Math.abs(near - HR - 55); if (sc < best) { best = sc; hx = x; hz = z; } } }

  let wet = null, bank = null, trees = null, grass = null, blow = null, spin = null, built = false, beat = 0;
  // The building work, in small steps: the loading screen moves between them.
  function* build() {
    wet = flood(track, printId, q); const foot = wet.foot; yield;
    bank = clouds(track, printId, q, T.land, sky.sunDir); bank.group.visible = !off.has('clouds'); root.add(bank.group, wet.group); yield;
    const falls = { mat: fallsMat({ q, print: printId }), sea: SEA };
    for (const s of ['asphalt', 'plaster', 'grass', 'cliff', 'soil', 'sand', ...(P.snow ? ['snow'] : []), ...(track.loops.length || track.zone('tunnel').length ? ['wood'] : []), ...(track.id === 'river' ? ['kawara', 'cobble', 'mud'] : []), ...(T.surfaces || [])]) if (surface(s, q)) yield; // one picture at a time
    if (!T.noRoad) root.add(buildRoad(track, { print: printId, q, lamps, deck: T.deck })); yield;
    // land, with small islands out in the water
    const islets = [{ x: hx, z: hz, r: HR * (T.land === 2 ? 1.15 : 1.5), h: T.land === 2 ? 14 : 6 }]; { const r = rng(61); for (let i = 0; i < 40 && islets.length < 13; i++) { const x = cx + r.range(-560, 560), z = cz + r.range(-560, 560), k = r.range(16, 46); if (nearRoad(x, z) > k + 40 && islets.every((e) => Math.hypot(e.x - x, e.z - z) > e.r + k + 20)) islets.push({ x, z, r: k, h: r.range(6, T.land ? 38 : 20), soft: r.range(0.35, 0.8) }); } }
    const land = buildLand({ roads: { n: ff.s.length, ...ff }, theme: T.ground, print: printId, q, isles: islets, seed: T.seed ?? ({ eight: 5, river: 11, spine: 23 }[track.id] || 5) }); if (off.has('land')) Object.assign(land, { group: new THREE.Group(), ground: () => null, height: () => SEA - 11, depth: () => { const map = new THREE.DataTexture(new Uint8Array(4), 2, 2, THREE.RedFormat); map.needsUpdate = true; return { map, box: [land.box[0], land.box[1], 1e5] }; } }); root.add(land.group); yield; // a set may bring its own floor

    // Sets a building on the ground: level, turned as told, with a stone footing that reaches down on the low side.
    const seat = (kind, x, top, z, ry, s) => { const r = (FOOT[kind] || 6) * s * 0.62; let lo = 1e9, hi = -1e9; for (const [a, b] of [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) { const h = land.ground(x + a, z + b) ?? SEA - 2; lo = Math.min(lo, h); hi = Math.max(hi, h); } if (top != null && hi > top + 3) return false; const y = top != null ? Math.max(top, hi) : hi - (hi - lo) * 0.25; if (top == null && hi - lo > 7) return false; put(kind, x, y + 0.1, z, ry, s); const d = y - lo + 1.5; if (kind !== 'terrace') put('plinth', x, y + 0.25, z, ry, [(kind === 'house' ? 8.6 : 9) * s, d, (kind === 'house' ? 6.8 : 9) * s]); return true; };
    // what a set (src/look/sets) may use: see docs/more.md, 9
    const ctx = () => ({ THREE, track, root, print: printId, P, NIGHT, q, quality, R, T, SEA, N, land, props, put, kit, basis, flat, clear, seat, face, fork, grow, taken, foot, falls, sheet, flock, lamps, islets, addIsle, dress, hero: [hx, hz, HR], centre: [cx, cz], hook: (h) => hooks.push(h), kits, customMat, SOFT, propMat });
    const face = (x, z) => { let b = 1e9, a = 0; around(x, z, 90, (i, d) => { if (d < b) { b = d; a = Math.atan2(ff.px[i] - x, ff.pz[i] - z); } }); return a; };
    const isles = islets.slice(1), addIsle = (x, z, r, opt = {}) => { for (const e of isles) if (Math.hypot(e.x - x, e.z - z) < (e.r + r) * 0.7) return null; if (opt.force) land.pillar(x, z, r, opt.top, isles.length, opt.wall); const it = { x, z, r }; isles.push(it); return it; };
    const dress = (I) => {
      if (!I || off.has('dress')) return; const place = (kind, s = 1) => { for (let k = 0; k < 16; k++) { const a = R() * TAU, d = Math.sqrt(R()) * I.r * 0.9, x = I.x + Math.cos(a) * d, z = I.z + Math.sin(a) * d, y = land.ground(x, z), r = FOOT[kind] * s; if (y == null || y < SEA + 2.5 || land.slope(x, z) > 0.3 || !clear(x, y, z, r * 0.8, 30, 3) || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + r)) continue; if (kind === 'rock' || kind === 'lantern' || kind === 'stall') { put(kind, x, y - (kind === 'rock' ? 0.4 : 0.1), z, kind === 'stall' ? face(x, z) : R() * 6, s, kind === 'stall' ? R.pick([C.verm, C.indigo, PAL.water, C.gold]) : null); return true; } if (seat(kind, x, null, z, face(x, z) + R.range(-0.25, 0.25), s)) return true; } };
      if (SET?.dress) SET.dress(I, place, R, q);
      else if (T.land === 0) { if (I.r > 32 && R() < 0.35) place('pagoda', 1.15); if (R() < 0.9) place('house', R.range(1.3, 1.6)); if (R() < 0.5) place('house', 1.2); if (R() < 0.45) place('stall', 1.35); if (R() < 0.8) place('lantern', 1.3); }
      else if (T.land === 1) { if (R() < 0.35) place('terrace', R.range(0.8, 1.1)); if (R() < 0.32) place('mill', 1.1); if (R() < 0.5) place('house', 1.35); if (R() < 0.6) place('lantern', 1.3); }
      else { if (I.r > 30 && R() < 0.35) place('belfry', R.range(0.9, 1.2)); else if (R() < 0.5) place('stairs', 1.05); else if (R() < 0.35) place('pagoda', 1.1); if (R() < 0.7) place('lantern', 1.35); }
      for (let i = 0; i < 3 * quality; i++) place('rock', R.range(0.7, 2));
    };
    if (!off.has('hero')) { const y = (land.ground(hx, hz) ?? SEA) - 2, ry = Math.atan2(f.px[0] - hx, f.pz[0] - hz), m = new THREE.Mesh(hero(T.hero || track.id, { q, print: printId, sea: y }).near, propMat.one); m.position.set(hx, 0, hz); m.rotation.y = ry; m.userData.noCast = true; m.receiveShadow = q > 0; m.name = 'hero'; root.add(m); isles.push({ x: hx, z: hz, r: HR }); taken.push([hx, hz, HR * 0.9]);
      if (T.land === 1 && (T.hero || track.id) === 'river') { // the giant wheel turns, and its water pours off the back
        spin = new THREE.Mesh(models.wheel(32, 16, { q, print: printId, d: 1 }).near, propMat.one); spin.userData.noCast = true; spin.name = 'wheel'; const hold = new THREE.Group(); hold.position.set(hx, 34, hz); hold.rotation.y = ry; spin.position.z = 16; hold.add(spin); root.add(hold);
        const w = new THREE.Mesh(sheet(10, 68 - SEA, 3), falls.mat); w.position.set(0, 34, 17); hold.add(w); foot.push([hx + Math.sin(ry) * 20, SEA + 1, hz + Math.cos(ry) * 20, 16]); }
    } yield;
    // crags that pour water beside the great jump
    for (const z of fallZones) for (const sd of [-1, 1]) {
      let r = 0; for (const k of [27, 22, 17]) for (const e of [0, 6, 14, 24]) for (const ds of [0, -16, 16, -34, 34]) if (!r) { track.at(z.s + ds, sd * (z.off + k * 0.74 + e), 0, o); if (clear(o.x, SEA + 6, o.z, k * 1.02, 260, 0)) r = k; }
      if (!r) continue; const top = o.y + 30, x = o.x, zz = o.z, tx = o.tx, tz = o.tz, d = r * 0.84, wide = z.w * r / 27, wn = new THREE.Vector3(-o.rx * sd, 0, -o.rz * sd).normalize(), it = addIsle(x, zz, r, { top, force: true, wall: [wn.x, wn.z, d - 0.5] }); if (!it) continue; dress(it);
      const m = new THREE.Mesh(sheet(wide, top - SEA, 12, 1), falls.mat); m.position.set(x + wn.x * d, top + 0.3, zz + wn.z * d); m.rotation.y = Math.atan2(wn.x, wn.z); root.add(m);
      for (let i = -2; i <= 2; i++) foot.push([x + wn.x * (d + 5) + tx * i * 7, SEA + 1.5, zz + wn.z * (d + 5) + tz * i * 7, 22]);
    }
    if (!off.has('sea')) { const sea = new THREE.Mesh(new THREE.CircleGeometry(4700, 48).rotateX(-Math.PI / 2), waterMat({ q, print: printId, depth: land.depth() })); sea.position.y = SEA; sea.renderOrder = 900; sea.frustumCulled = false; sea.name = 'sea'; sea.geometry.setAttribute('aShore', new THREE.BufferAttribute(new Float32Array(sea.geometry.attributes.position.count), 1)); root.add(sea); }
    yield;

    // start straight: stands, crowd, banners, gate
    const colors = T.crowd || { eight: [0xd8486a, 0x3a62b4, 0x2f9a90, 0xe8a23a, 0xc23a2a], river: [0x6f9a4a, 0xd06a4a, 0x3f6aa4, 0xe0b04a, 0x8a4a7a], spine: [0x7a5aa0, 0x3f8a6a, 0xc8503a, 0xd8b45a, 0x3a5a9a] }[track.id], fits = (s, x, r) => { track.at(s, x, 0, o); return clear(o.x, o.y, o.z, r, 8); };
    for (const z of track.zone('crowd')) {
      for (let s = z.s0; s < z.s1; s += [4.2, 3.2, 2.5][q]) for (const sd of [-1, 1]) for (let row = 0; row < 4; row++) {
        const w = track.val('w', s), x = sd * (w + 4.3 + row * 1.7); if (R() < 0.1 || !fits(s, x, 0.8)) continue; track.at(s + R() * 0.8, x, 0.74 + row * 1.0, o); put('crowd', o.x, o.y, o.z, Math.atan2(o.rx * sd, o.rz * sd) + sd * 0.6 + R.range(-0.25, 0.25), R.range(0.86, 1.0), R.pick(colors), null, R.int(8));
      }
      for (let s = z.s0; s < z.s1; s += 6) for (const sd of [-1, 1]) {
        const w = track.val('w', s + 3), k = kit('stand' + Math.floor(s / 96) + sd); let any = false; for (let row = 0; row < 4; row++) { const x = sd * (w + 4.3 + row * 1.7); if (!fits(s + 3, x, 1.4)) continue; any = true; k.on(basis(s + 3, x, 0).clone(), () => { k.box('matte', 1.74, 0.9 + row, 6.04, { c: row % 2 ? C.wood : 0xb87a4c, p: [0, 0.27 + row * 0.5, 0], b: 0 }); k.box('matte', 0.3, 0.16, 6.04, { c: C.woodL, p: [-sd * 0.8, 0.76 + row, 0], b: 0 }); }); }
        if (any) { track.at(s + 3, sd * (w + 9), 0, o); taken.push([o.x, o.z, 7]); }
        if (any && fits(s + 3, sd * (w + 3.2), 0.4)) k.on(basis(s + 3, sd * (w + 3.2), 0).clone(), () => { k.box('cloth', 0.08, 0.95, 6.04, { c: Math.floor(s / 6) % 2 ? C.verm : C.white, p: [0, 0.3, 0], b: 0 }); k.box('lacquer', 0.16, 0.14, 6.04, { c: C.woodD, p: [0, 0.82, 0], b: 0 }); });
        if (Math.floor(s / 6) % 2 === 0 && fits(s, sd * (w + 12.2), 1.6)) { track.at(s, sd * (w + 12.2), 0, o); const c = R.pick([C.verm, C.indigo, 0x2f8a94, C.gold]), ry = Math.atan2(o.tx, o.tz) + (sd > 0 ? 0 : Math.PI); put('nobori', o.x, o.y, o.z, ry); put('flag', o.x, o.y + 0.2, o.z, ry, 1, c); }
      }
    }
    if (!off.has('gate')) kit('gate').on(basis(3, 0, 0).clone(), (k) => startGate(k, track.val('w', 0) + 2.6)); yield;

    // tunnel of torii, bridge railings, roadside lanterns
    const at = (kind, s, x, h, sc, flip, c) => { basis(s, x, h); if (flip) M.multiply(new THREE.Matrix4().makeRotationY(Math.PI)); if (sc) M.scale(s3.set(sc, sc, sc)); put(kind, 0, 0, 0, 0, 1, c, M.clone()); };
    if (!off.has('torii')) for (const z of track.zone('tunnel')) for (let s = z.s0 - 6; s <= z.s1 + 8; s += 10.5) at('tunnelTorii', s, 0, 0);
    for (const z of track.zone('flood')) for (let s = z.s0; s < z.s1; s += 5) for (const sd of [-1, 1]) at('railpost', s, sd * (track.edge(s, sd) + 0.5), 0.4);
    for (const l of lamps) at('chochin', l.s, l.X + l.x, 0, l.X ? 1.15 : 1.45, l.x > 0); // the lantern hangs on the outside, clear of helmets and camera
    { let n = 0; const special = (s) => track.zones.some((z) => (z.type === 'tunnel' || z.type === 'crowd' || z.type === 'gap') && s > (z.s0 ?? z.s) - 80 && s < (z.s1 ?? z.s) + 60);
      if (!off.has('marks')) for (let s0 = 300; s0 < N - 150; s0 += 310) { if (special(s0)) continue; let done = false;
        for (let s = s0; s < s0 + 80 && !done; s += 10) {
          if (n % 2 === 0) { if (flat(s) && !fork(s, 50) && Math.abs(f.k[track.idx(s)]) < 0.02 && [-1, 1].every((e) => { track.at(s, e * 17, 0, o); return clear(o.x, o.y, o.z, 1.2, 16, 0, 0, s); })) { at('bigTorii', s, 0, 0); done = true; } }
          else for (const sd of [1, -1]) { if (done) break; track.at(s, sd * (track.edge(s, sd) + 17), 0, o); const x = o.x, y = o.y, z = o.z; if (!clear(x, y, z, 9, 40, 3)) continue; const g = land.ground(x, z); if (g == null || g < y - 9) { addIsle(x, z, 16, { top: y - 1, force: true }); put('pagoda', x, y - 1, z, face(x, z), 1.35); } else done = seat('pagoda', x, null, z, face(x, z), 1.35); done = true; } }
        if (done) n++; } }
    if (!off.has('kites')) for (let i = 0; i < 26; i++) { const s = R.int(N), sd = R() < 0.5 ? -1 : 1; track.at(s, sd * R.range(24, 70), 0, o); const y = o.y + R.range(16, 42), ry = R() * 6, k = R.range(1, 2.4); if (clear(o.x, y - 9 * k, o.z, 3 * k, 14 * k, 3)) put('kite', o.x, y, o.z, ry, k); } // tails hang low: never over a lane

    // homes and shrines, spread along the road and over the islands
    for (const b of track.branches) props.def('arcade', arcadeOf(b.id === 'market' ? b.w : 5), 40, 0, 420);
    let cave = null; const rock = () => (cave ||= groundBlend({ q, print: printId === 'winter' ? 'sunset' : printId, water: SEA, shore: 2.6, vertexColors: true })); sideRoads({ rock, track, root, put, basis, kit, q, R, grow, sheet, falls, foot, clear, seat, soft: (v, g) => customMat(v, g, {}, SOFT) }); yield;
    for (let s = 0; s < N; s += 62) { const sd = (s / 62) % 2 ? 1 : -1, r = R.range(26, 52), i = Math.floor(s); if (jumps.some((z) => Math.abs(track.delta(s, (z.s0 + z.s1) / 2)) < 60) || track.loops.some((l) => s > l.s0 - 30 && s < l.s1 + 30)) continue; const off = R() < 0.35 ? 0 : sd * (f.w[i] + r * R.range(0.5, 1.0)); dress(addIsle(f.px[i] + f.rx[i] * off, f.pz[i] + f.rz[i] * off, r)); }
    for (const b of track.branches) for (const e of [0.3, 0.72]) { const s = b.s0 + e * (b.s1 - b.s0); track.at(s, b.n * LANE, 0, o); if (b.f.floor[track.idx(s)]) dress(addIsle(o.x, o.z, 24)); }
    for (const I of islets.slice(1)) dress(I); yield;

    // a gate over every side road and a striped nose where the roads part
    for (const b of track.branches) {
      const X = b.n * LANE, tone = { mud: 0x3f7458, leap: C.indigo, high: C.indigo, water: 0x2f86a4, market: 0xb06a1c }[b.kind] || C.vermD;
      kit('mouth' + b.n).on(basis(b.s0 + 14, X, 0).clone(), (k) => mouth(k, b.w + 1, tone, NIGHT)).on(basis(b.s0 + 3, b.side * (f.w[b.s0] + 0.7), 0).clone(), nose);
    }
    // arrow boards on the outside of every sharp bend
    for (const [lane, a, e] of [[0, 0, N], ...track.branches.map((b) => [b.n, b.s0 + 20, b.s1 - 20])]) { const l = track.fs[lane]; let next = 0;
      for (let s = a; s < e; s += 4) { const i = track.idx(s), k = l.k[i]; if (s < next || Math.abs(k) * 61 <= 1.4 || l.curl[i] > 0.001 || !l.floor[i] || track.loops.some((c) => !lane && s > c.s0 - 20 && s < c.s1 + 20)) continue; const turn = Math.sign(k), x = lane * LANE - turn * ((turn < 0 ? l.wr[i] : l.wl[i]) + 2.6); track.at(s, x, 3, o); if (!clear(o.x, o.y - 3, o.z, 1.4, 8)) continue; next = s + 17; put(turn > 0 ? 'arrowR' : 'arrowL', 0, 0, 0, 0, 1, null, basis(s, x, 0).clone().multiply(new THREE.Matrix4().makeRotationY(turn * 0.35))); } }
    if (SET?.build) yield* SET.build(ctx());
    { const F = buildFeats(track, ctx()); root.add(F.group); hooks.push(F); } yield;
    // piers under every stretch that stands clear of the ground
    if (!off.has('piers')) for (const [lane, a, b] of lanes) { const l = track.fs[lane], X = lane * LANE; for (let s = a + 12; s < b - 8; s += 26) {
      const i = track.idx(s); if (!l.floor[i] || l.curl[i] > 0.02 || track.loops.some((c) => !lane && s > c.s0 - 4 && s < c.s1 + 4)) continue; const w = l.w[i] * 0.66, feet = [-1, 1].map((e) => { track.at(s, X + e * w, -1.6, o); const g = Math.max(land.height(o.x, o.z), SEA - 3); let free = true; around(o.x, o.z, 24, (j, d) => { if (d < ff.w[j] + 2.4 && ff.py[j] < o.y - 3 && ff.py[j] > g - 3) return !(free = false); }); return free ? g : null; });
      track.at(s, X, 0, o); if (feet[0] == null || feet[1] == null || o.y - Math.min(...feet) < 5) continue; const y = o.y, m = basis(s, X, 0).clone(), e = m.elements; m.makeRotationY(Math.atan2(-e[8], -e[10]) + Math.PI); m.setPosition(e[12], y, e[14]); track.at(s, X, 0, o); m.setPosition(o.x, o.y, o.z); kit('pier' + Math.floor(o.x / 260) + ',' + Math.floor(o.z / 260)).on(m, (k) => pier(k, o, w, feet, T.land === 2)); } } yield;

    // harbour: a market street on boardwalks, paper lanterns strung high over the road, a moored fleet
    const open = (s) => flat(s) && !fork(s, 70) && !track.zones.some((z) => (z.type === 'gap' || z.type === 'ramp' || z.type === 'tunnel' || z.type === 'flood' || z.type === 'crowd') && s > (z.s0 ?? z.s) - 60 && s < (z.s1 ?? z.s) + 60);
    const launch = track.place.objects.filter((e) => e.type === 'umbrella' || e.type === 'drum');
    if (T.land === 0) for (let s = 170, streets = 0, last = -999; s < N - 200 && streets < 2; s += 10) { if (s < last + 500 || ![0, 30, 60, 80].every((d) => open(s + d) && Math.abs(f.k[track.idx(s + d)]) < 0.012)) continue; streets++; last = s;
      for (let d = 0; d < 80; d += 8) for (const sd of [-1, 1]) { const w = track.val('w', s + d), m = basis(s + d, sd * (w + 5), 0).clone(); if (!clear(o.x, o.y, o.z, 4.4, 8, 0, 0, s + d)) continue; kit('street' + streets).on(m, (k) => k.box('matte', 6.4, 0.6, 8.1, { c: d % 16 ? C.wood : 0xb87a4c, p: [0, -0.5, 0], b: 0.08 })); if (d % 16 === 0 || q > 1) put('stall', 0, 0, 0, 0, 1, R.pick([C.verm, C.indigo, 0x2f8a94, C.gold]), m.multiply(new THREE.Matrix4().makeRotationY(-sd * Math.PI / 2)).scale(s3.set(1.35, 1.35, 1.35))); } }
    if (!off.has('strings')) for (let s = 70, n = 0; s < N - 60 && n < (T.land ? 5 : 11); s += T.land ? 60 : 24) { if (!open(s) || (s > 320 && (s - 325) % 390 < 30) || track.place.hazards.some((e) => Math.abs(track.delta(e.cs ?? e.s ?? e.s0, s)) < 30) || launch.some((e) => Math.abs(track.delta(e.s, s)) < 70)) continue; n++; const w = track.val('w', s) + 2.4;
      kit('string' + Math.floor(s / 120)).on(basis(s, 0, 0).clone(), (k) => { for (const sd of [-1, 1]) k.cyl('lacquer', 0.2, 0.15, 14.6, 7, { c: C.black, p: [sd * w, 6.3, 0], smooth: true }); if (T.land) return pennant(k, -w, w, 13.2, 13); const Y = (u) => 11.4 + u * u * 2; k.tube('matte', [-1, -0.5, 0, 0.5, 1].map((u) => [u * w, Y(u), 0]), 0.05, 4, 12, { c: C.black }); for (let i = 0; i < 8; i++) { const u = (i + 0.5) / 4 - 1; paperLamp(k, u * w, Y(u) - 0.9, 0, 0.52, i % 2 ? C.gold : C.verm); } }); }
    if (T.land === 0) for (let i = 0, got = 0; i < 120 && got < [9, 16, 24][q]; i++) { const s = R.int(N), sd = R() < 0.5 ? -1 : 1, off = R.range(40, 240), x = f.px[s] + f.rx[s] * off * sd, z = f.pz[s] + f.rz[s] * off * sd, ry = R() * 6; if (land.height(x, z) > SEA - 4 || !clear(x, SEA, z, 12, 24)) continue; got++; put('boat', x, SEA - 0.5, z, ry, R.range(1, 1.7), R.pick([C.cream, C.cream, 0xffd2c4, 0xf4c860])); }
    if (T.land === 0) for (let i = 0, got = 0; i < 700 && got < [2, 4, 5][q]; i++) { const s = R.int(N), sd = R() < 0.5 ? -1 : 1, off = R.range(30, 130); track.at(s, sd * off, 0, o); const h = land.height(o.x, o.z) - SEA; if (h < 0.4 || h > 2.4 || taken.some((t) => Math.hypot(t[0] - o.x, t[1] - o.z) < 60)) continue; let a = -1; for (let j = 0; j < 12 && a < 0; j++) { const t = j / 12 * TAU; if ([18, 34, 50].every((d) => land.height(o.x + Math.sin(t) * d, o.z + Math.cos(t) * d) < SEA - 2 && clear(o.x + Math.sin(t) * d, SEA, o.z + Math.cos(t) * d, 6, 24))) a = t; } if (a < 0) continue; got++; taken.push([o.x, o.z, 8]); // a landing stage from the beach, two boats beside it
      const m = new THREE.Matrix4().makeRotationY(a).setPosition(o.x, SEA + 1.7, o.z); kit('stage' + got).on(m, (k) => { for (let j = 0; j < 12; j++) { k.box('matte', 5, 0.4, 3.9, { c: j % 2 ? C.wood : C.woodL, p: [0, 0, j * 4 - 2], b: 0.06 }); if (j % 2) for (const e of [-1, 1]) k.cyl('matte', 0.36, 0.3, 7, 7, { c: C.woodD, p: [e * 2.6, -2, j * 4 - 2], smooth: true }); } for (const e of [-1, 1]) paperLamp(k, e * 2.6, 2.4, 42, 0.6); }); for (const e of [-1, 1]) { p3.set(e * 6, -2.2, 26 + e * 8).applyMatrix4(m); put('boat', p3.x, p3.y, p3.z, a + Math.PI / 2, 1.05, e > 0 ? C.cream : 0xf4c860); } }
    yield;

    // everything that grows, around what stands already
    for (const b of track.branches) if (b.id === 'cave') for (let s = b.s0 + 44; s < b.s1 - 40; s += 6) { track.at(s, b.n * LANE, 0, o); taken.push([o.x, o.z, b.w + 5]); }
    const plan = planting({ track, lanes, land, clear, q, keep: taken, bare: (lane, s) => track.branches.some((b) => b.id === 'cave' && b.n === lane && s > b.s0 + 44 && s < b.s1 - 40) }); yield;
    trees = forest([...plan.list, ...green], { q, print: printId }); root.add(trees); yield;
    grass = grassField(plan.patches, { q, print: printId, ground: land.ground, clear: (x, y, z) => clear(x, y, z, 0.1, 6) }); root.add(grass); yield* grass.work();
    if (!P.snow && !P.rain && !P.ember && !off.has('petals')) root.add((blow = petals(T.land === 0 ? 240 : 110, { q, print: printId })));

    // the print's own weather and wildlife
    const list = (n, fn) => Array.from({ length: Math.round(n * quality) }, fn);
    const beside = (lo, hi, y0, y1) => () => { const s = R.int(N), sd = R() < 0.5 ? -1 : 1; track.at(s, sd * (f.w[s] + R.range(lo, hi)), 0, o); return [o.x, o.y + R.range(y0, y1), o.z, R() * 6.28]; };
    const low = () => { for (let k = 0; ; k++) { const s = R.int(N), sd = R() < 0.5 ? -1 : 1, off = R.range(18, 190), x = f.px[s] + f.rx[s] * off * sd, z = f.pz[s] + f.rz[s] * off * sd; if (k > 40 || land.height(x, z) < SEA - 3) return [x, SEA + 1.5, z, R() * 6.28]; } };
    if (NIGHT) {
      const lantern = new Geo().cyl(0.9, 1.15, 1.9, { c: 0xffb347, p: [0, 0.6, 0] }, 8, true).box(2.6, 0.35, 2.6, { c: PAL.vermilion, p: [0, -0.5, 0] }).build();
      const glow = 'float f=.85+.15*sin(vQ.y*3.); gl_FragColor=vec4(mix(vC*f,haze(vC,vW),.35),.5);';
      root.add(flock(lantern, list(T.land === 2 ? 30 : 110, low), 'p*=2.2; c.x+=sin(t*.11+ph)*5.; c.z+=cos(t*.09+ph*1.7)*5.; c.y+=sin(t+ph)*.35;', {}, glow)); // drifting lanterns on the water
      root.add(flock(lantern, list(70, beside(30, 110, 8, 55)), 'p*=1.3; c.y+=sin(t*.17+ph)*6.; c.x+=sin(t*.08+ph*2.)*7.;', {}, glow)); // and risen into the sky
      const dot = new Geo().cut([[-1, 0], [0, -1], [1, 0], [0, 1]], { c: 0xd8ff7a }).build();
      root.add(flock(dot, list(260, beside(3, 16, 0.5, 6)), 'c+=vec3(sin(t*.7+ph*3.),sin(t*1.1+ph*5.)*.6,cos(t*.6+ph*2.))*1.4; float k=.16*step(-.2,sin(t*2.3+ph*9.)); vec3 v=normalize(uEye-c), r=normalize(cross(vec3(0.,1.,0.),v)); p=(r*position.x+cross(v,r)*position.y)*k;', { ...SOFT }, 'float a=max(0.,1.-length(vQ)); gl_FragColor=vec4(vC*(a+.35),.8);'));
    }
    if (!lampsLit(printId) && !P.snow && !off.has('birds')) { // birds in V formation, wheeling over the course
      const bird = new Geo().cut([[0, 0.5], [2.2, -0.2], [0.3, -0.1], [0, -0.7], [-0.3, -0.1], [-2.2, -0.2]], { c: P.rain ? 0xe8e8e0 : 0x2a2448, r: [Math.PI / 2, 0, 0] }).build(), birds = [];
      for (let k = 0; k < (q ? 5 : 3); k++) for (let i = 0; i < 9; i++) birds.push([k, Math.ceil(i / 2), i % 2 ? 1 : -1, R()]);
      root.add(flock(bird, birds, 'float k=c.x, row=c.y, side=c.z, a=t*(.045+k*.006)+k*1.9; float rad=150.+k*55.; vec3 fw=vec3(-sin(a),0.,cos(a)), rt=vec3(fw.z,0.,-fw.x); float flap=sin(t*5.+ph*6.+row)*.6; p.y+=abs(p.x)*flap; p*=1.7; p=rt*p.x+fw*p.z+vec3(0.,p.y,0.); c=vec3(cos(a)*rad,62.+k*9.+row*.8,sin(a)*rad)-fw*row*5.+rt*row*side*4.;'));
    }
    if (P.ember) { // sparks rising out of the ash
      const spark = new Geo().cut([[-1, 0], [0, -1.4], [1, 0], [0, 1.4]], { c: 0xff8a2a }).build();
      root.add(flock(spark, list(300, beside(-6, 34, 0, 2)), 'float u=fract(t*.09+ph*.159); c+=vec3(sin(t*.9+ph*3.)*2.+u*6.,u*16.,cos(t*.7+ph*2.)*2.); float k=.13*(1.-u)*(.7+.3*sin(t*9.+ph*7.)); vec3 v=normalize(uEye-c), r=normalize(cross(vec3(0.,1.,0.),v)); p=(r*position.x+cross(v,r)*position.y)*k;', { ...SOFT }, 'float a=max(0.,1.-length(vQ)*.7); gl_FragColor=vec4(vC*(a+.4),a*.7);'));
    }
    if (P.rain) root.add(rain(quality < 0.6 ? 150 : 350));
    for (const z of track.zone('rainbow')) { // rainbow over the jump
      const cs = [PAL.vermilion, PAL.gold, PAL.cream, 0x7fc4a0, PAL.water, 0x6a4f9a], g = new Geo(); cs.forEach((c, i) => g.add(new THREE.RingGeometry(40 - i * 1.5, 41.5 - i * 1.5, 72, 1, 0, Math.PI), { c }));
      const m = new THREE.Mesh(g.build(), customMat('attribute vec4 color; varying vec3 vC,vW; varying float vY; void main(){ vC=pow(color.rgb,vec3(.4545)); vY=position.y; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', '#COMMON\nvarying vec3 vC,vW; varying float vY; void main(){ float a=.62*smoothstep(-4.,26.,vY); gl_FragColor=vec4((vC*.85+.1)*a,a*.55); }', {}, SOFT)); m.applyMatrix4(basis(z.s + 4, 0, -4)); root.add(m);
    }
    root.add(mist(foot, { q, print: printId }).mesh); yield;

    yield* props.work(); root.add(props.group);
    for (const [name, k] of kits) { if (!k.list.length) continue; const m = new THREE.Mesh(k.build(), propMat.one); m.name = name; m.receiveShadow = q > 0; m.castShadow = q > 0 && /^(gate|mouth|stand|street)/.test(name); m.userData.noCast = !m.castShadow; root.add(m); pieces.push(m); yield; }
    root.traverse((m) => { if (m.isMesh) { m.updateMatrix(); m.matrixAutoUpdate = false; } }); root.updateMatrixWorld(true); root.traverse((m) => { m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; });
  }
  return {
    root, print: P, landmark: [hx, hz],
    *bake(r) { yield* sky.work(r); if (!built) { built = 1; yield* build(); built = 2; } while (built < 2) yield; trees.bake(r); }, // safe to call twice at once, and again after a lost picture context
    wake(...a) { wet?.mat.setCart(...a); for (const h of hooks) h.wake?.(...a); },
    tick(t, dt, lap) { for (const h of hooks) h.update?.(t, dt, lap, was); }, // t: race time in seconds, so trains and tides match the race
    settle(cam) { trees.settle(cam); grass.update(0, 0, cam); props.update(cam); },
    lod(eye, cam) { if (!trees) return; const t = U.uTime.value; sky.update(0, t); bank.update(0, t, cam); if (Math.hypot(eye.x - was.x, eye.y - was.y, eye.z - was.z) > 25) this.settle(cam); was.copy(eye); const b = beat++ % 3; if (b === 0) trees.update(0, t, cam); else if (b === 1) grass.update(0, t, cam); else { props.update(cam); for (let i = 0; i < pieces.length; i++) { const m = pieces[i], S = m.geometry.boundingSphere, c = S.center; m.visible = Math.hypot(c.x - eye.x, c.z - eye.z) - S.radius < [330, 480, 800][q] * (S.radius > 24 ? 1.5 : 1); } } if (spin) { spin.rotation.z = -t * 0.16; spin.updateMatrix(); spin.matrixWorld.multiplyMatrices(spin.parent.matrixWorld, spin.matrix); } },
    dispose() { const keep = new Set(props.group.children); root.traverse((m) => { if (!keep.has(m)) m.geometry?.dispose(); }); sky.dispose(); bank?.dispose(); trees?.dispose(); grass?.dispose(); blow?.dispose(); props.dispose(); for (const h of hooks) h.dispose?.(); },
  };
}
