// The Lost Planet: a small round world that turns under six carts. Every sign on it leads back to where you are.
// Runs in a worker while the game is being built, or between two building jobs: `build` rests after every small job.
//   const p = new LostPlanet(renderer, { char, print, q, por }); const job = p.build(); each picture: job.next(); p.frame(t, dt);
// Measures: metres. The crown of the ball is the origin of `stage`; the road runs round the x axis, the carts drive to -z and the ball turns towards them.
import * as THREE from 'three';
import { lampsLit } from './prints.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, clamp, damp, lerp, mod, rng, smooth } from '../core.js';
import { DETAIL } from '../geo.js';
import { RacerModel } from '../beasts.js';
import { DriverRig } from './driver.js';
import { ROSTER, byId } from '../roster.js';
import { Printer, U, col } from '../print.js';
import { PT, Particles } from '../fx.js';
import { LOOK, setPrint } from './materials.js';
import { buildSky, cloudBank } from './sky.js';
import { kerbMat, roadMat, surface } from './surfaces.js';
import { C, Kit, models, paperLamp, plate, propLight, propMat, roof } from './props.js';
import { forest } from './plants.js';
import { folk } from './folk.js';
import { Field, shapesReady } from './shape.js';
import { LIGHT } from './shared.js';

const { sin, cos, abs, PI, sqrt, exp, hypot, min, max } = Math, V = THREE.Vector3, M4 = THREE.Matrix4;
const LAP = 252, R = LAP / TAU, HW = 8.6, KERB = 0.95, SIDE = R - HW + 3, SPEED = 17, RAMP = { s: 128, x: 3.6, w: 2.7, l: 5.5, h: 1.25 };
let shapes = false; shapesReady.then(() => { shapes = true; });
const mat = (o) => { const g = new THREE.Color(o); return [g.r, g.g, g.b]; };

/* ---------- the ball ---------- */
const HILLS = [[33, 27, 15, 5], [66, -25, 13, 4], [104, 24, 12, 3.5], [136, 33, 14, 5], [186, -28, 14, 5], [222, 27, 13, 4.5], [12, -30, 14, 5]], POND = { s: 158, u: 22, r: 8 };
const gap = (a, b) => mod(a - b + LAP / 2, LAP) - LAP / 2; // the short way along the lap
// How far the ground stands above the plain ball at s metres along the lap and u metres to the side.
function rise(s, u) {
  const t = abs(u) - HW - KERB; if (t < 0) return -0.55; const a = (s / LAP) * TAU, k = smooth(1.5, 13, t); let h = -0.12 + k * (sin(a * 7 + u * 0.21) * 0.5 + sin(a * 13 - u * 0.33 + 1) * 0.35 + 0.5) + (u > 0 ? 7.5 * smooth(3, 22, t) : 0); // the bank behind the road rises, so the far things look over the carts
  for (const [hs, hu, r, y] of HILLS) { const d = hypot(gap(s, hs), u - hu) / r; if (d < 1) h += y * (1 - d * d) ** 2 * k; }
  const d = hypot(gap(s, POND.s), u - POND.u) / POND.r; return lerp(h, 6.2, 1 - smooth(1.05, 1.7, d)) - 1.6 * (1 - smooth(0.66, 1.02, d)); // the pond lies in a level place
}
// Point of the ball (h above the ground there or, raw, above the road level). Out: position and the way up.
const N = new V(), Pt = new V();
function spot(s, u, h = 0, raw = false) {
  const a = (s / LAP) * TAU, side = u < 0 ? -1 : 1, f = max(0, abs(u) - HW - KERB) / 34, x = side * (min(abs(u), HW + KERB) + SIDE * sin(f)), r = R * cos(f), up = h + (raw ? 0 : rise(s, u));
  let nx = (side * sin(f)) / SIDE, nr = cos(f) / R; const l = hypot(nx, nr); nx /= l; nr /= l; N.set(nx, nr * cos(a), -nr * sin(a)); return Pt.set(x, r * cos(a), -r * sin(a)).addScaledVector(N, up);
}
const Bk = new V(), Rt = new V(), RY = new M4();
// A frame that stands there: y up, -z along the lap, then turned by ry.
function stand(s, u, h = 0, ry = 0, k = 1, raw = false, out = new M4()) { const a = (s / LAP) * TAU; spot(s, u, h, raw); Bk.set(0, sin(a), cos(a)); Rt.crossVectors(N, Bk).normalize(); Bk.crossVectors(Rt, N); return out.makeBasis(Rt, N, Bk).multiply(RY.makeRotationY(ry)).scale(Rt.set(k, k, k)).setPosition(Pt); }

const paint = (g, f) => { const u = g.attributes.uv, K = []; for (let i = 0; i < u.count; i++) K.push(...mat(f(u.getY(i)))); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); };
function groundGeo(q) {
  const ns = q > 1 ? 210 : 126, half = q > 1 ? 30 : 19, us = []; for (let i = 0; i <= half; i++) { const t = i / half; us.push(HW + KERB - 0.35 + 53 * (t * 0.45 + t * t * 0.55)); }
  const rows = [...us.map((v) => -v).reverse(), ...us], W = rows.length, P = [], K = [], T = [], I = [], c = new THREE.Color(), lawn = mat(0xdce688).map((v) => v * 1.15), dark = mat(0x9ad872).map((v) => v * 0.95), dry = mat(0xffd888).map((v) => v * 1.3), soil = mat(0xe0b080).map((v) => v * 1.3), sand = mat(0xffe6b8).map((v) => v * 1.9);
  for (let i = 0; i <= ns; i++) for (const u of rows) {
    const s = (i / ns) * LAP, p = spot(s, u), a = (s / LAP) * TAU; P.push(p.x, p.y, p.z); T.push(s / 6, u / 6); const t = abs(u) - HW - KERB, m = 0.5 + 0.5 * sin(a * 9 + u * 0.35) * sin(a * 5 - u * 0.22 + 2), w = 0.5 + 0.5 * sin(a * 17 + u * 0.6);
    const pond = hypot(gap(s, POND.s), u - POND.u) / POND.r, sh = 1 - smooth(0.98, 1.3, pond), e = 1 - smooth(0.2, 1.7, t + w * 0.7); for (let j = 0; j < 3; j++) { let v = lerp(lerp(lawn[j], dark[j], m), dry[j], smooth(0.72, 1, w) * 0.5); v = lerp(v, soil[j], e * 0.8); K.push(lerp(v, sand[j], sh)); }
  }
  for (let i = 0; i < ns; i++) for (let j = 0; j < W - 1; j++) { if (j === half) continue; const a = i * W + j, b = a + W; I.push(a, b + 1, b, a, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.userData.per = I.length / ns; g.userData.ns = ns; g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j < W; j++) { const a = j, b = ns * W + j; Rt.fromBufferAttribute(n, a).add(Bk.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, Rt.x, Rt.y, Rt.z); n.setXYZ(b, Rt.x, Rt.y, Rt.z); } return twice(g, I); // no seam where the lap closes
}
// Two laps of triangles one after the other: any part of the lap is one run of them.
const twice = (g, I) => { g.setIndex([...I, ...I]); return g; };
const part = (g, from, len) => { const { per, ns } = g.userData, a = Math.floor((mod(from, LAP) / LAP) * ns); g.setDrawRange(a * per, Math.ceil((len / LAP) * ns) * per); };
function ringGeo(ns, prof) { // prof: [across, height, uvx] pieces of a road that goes all the way round
  const P = [], T = [], I = [], W = prof.length; for (let i = 0; i <= ns; i++) { const a = (i / ns) * TAU; for (const [x, h, u] of prof) { P.push(x, (R + h) * cos(a), -(R + h) * sin(a)); T.push(u, (i / ns) * LAP); } }
  for (let i = 0; i < ns; i++) for (let j = 0; j < W - 1; j++) { if (prof[j + 1][3]) continue; const a = i * W + j, b = a + W; I.push(a, b + 1, b, a, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.userData.per = I.length / ns; g.userData.ns = ns; g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j < W; j++) { const b = ns * W + j; Rt.fromBufferAttribute(n, j).add(Bk.fromBufferAttribute(n, b)).normalize(); n.setXYZ(j, Rt.x, Rt.y, Rt.z); n.setXYZ(b, Rt.x, Rt.y, Rt.z); } return twice(g, I);
}
const crown = (x) => 0.1 * (1 - (x / HW) ** 2);
const roadGeo = (q) => ringGeo(q > 1 ? 216 : 168, Array.from({ length: 9 }, (_, i) => { const x = -HW + (i * HW) / 4; return [x, crown(x), x]; }));
const kerbGeo = (q) => { const o = []; for (const s of [-1, 1]) { const p = [[0, -0.02], [0.12, 0.13], [0.3, 0.17], [KERB - 0.12, 0.14], [KERB, -0.25]].map(([a, h]) => [s * (HW + a), h, a]); if (s < 0) p.reverse(); p.forEach((v, i) => o.push([...v, s > 0 && i === 0])); } return ringGeo(q > 1 ? 216 : 168, o); };

/* ---------- signs ---------- */
const WORDS = [['THIS WAY', 'r'], ['THIS WAY', 'l'], ['FINISH?', 'r'], ['START', 'l'], ['ALSO START', 'r'], ['HOME', 'l'], ['NOT HERE', 'r'], ['AGAIN', 'l']], INK = '#2a2438';
function signSheet() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
  WORDS.forEach(([w], i) => { const x = (i % 2) * 256, y = (i >> 1) * 128; g.fillStyle = ['#fff1d2', '#ffd25c', '#f6f0e4', '#ff8f6a'][(i * 3) % 4]; g.fillRect(x, y, 256, 128); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; let k = 62; do g.font = `900 ${k}px "Dela Gothic One", "Arial Black", Impact, sans-serif`; while (g.measureText(w).width > 214 && (k -= 3) > 20); g.fillText(w, x + 128, y + 68); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return t;
}
// One post with boards that disagree. Gives the painted faces as well: [matrix, word].
function signpost(k, faces, words, seed) {
  const r = rng(seed), lean = r.range(-0.09, 0.09), base = k.M.clone(), post = new M4().makeRotationZ(lean); k.on(base.clone().multiply(post), () => {
    const H = 1.7 + words.length * 1.15; k.cyl('matte', 0.2, 0.15, H, 8, { c: C.wood, p: [0, H / 2 - 0.2, 0], smooth: true }); k.ball('lacquer', 0.27, { c: C.verm, p: [0, H - 0.1, 0] }, 10, 7); k.cyl('matte', 0.62, 0.42, 0.4, 8, { c: C.stone, p: [0, 0.05, 0], moss: true });
    words.forEach((w, i) => { const d = WORDS[w][1] === 'r' ? 1 : -1, y = H - 0.85 - i * 1.13, m = k.M.clone().multiply(new M4().makeRotationFromEuler(new THREE.Euler(0, r.range(-0.3, 0.3), r.range(-0.13, 0.13)))).multiply(new M4().makeTranslation(d * 0.35, y, 0.24)); k.on(m, () => plate(k, 'matte', [[-1.55 * d, -0.48], [1.3 * d, -0.48], [1.95 * d, 0], [1.3 * d, 0.48], [-1.55 * d, 0.48], [-1.38 * d, 0]], 0.16, { c: C.woodL })); faces.push([m, w]); });
  });
}
function faceGeo(faces) {
  const P = [], T = [], N3 = [], I = [], v = new V(), n = new V(); for (const [m, w] of faces) { const d = WORDS[w][1] === 'r' ? 1 : -1, x0 = -1.3, x1 = 1.3, off = d * -0.06; for (const back of [0, 1]) { const b = P.length / 3; for (const [x, y] of [[x0, -0.4], [x1, -0.4], [x1, 0.4], [x0, 0.4]]) { const z = back ? -0.13 : 0.13; v.set((back ? -x : x) + off, y, z).applyMatrix4(m); P.push(v.x, v.y, v.z); n.set(0, 0, back ? -1 : 1).transformDirection(m); N3.push(n.x, n.y, n.z); T.push((w % 2) / 2 + ((x - x0) / 2.6) * 0.5, 1 - (w >> 1) / 4 - (0.5 - y / 0.8) / 4); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
}
// Ready models carry the same four attributes as a kit; the sway one is filled in where it is missing.
function bakeIn(list) { const out = []; for (const [g0, m, c] of list) { const g = g0.clone(); if (!g.attributes.aFx) g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); const n = g.attributes.normal, a = new Float32Array(n.count * 3), v = new V(); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i).transformDirection(m); a.set([v.x, v.y, v.z], i * 3); } g.deleteAttribute('normal'); g.applyMatrix4(m); const N8 = new Int8Array(n.count * 4); for (let i = 0; i < n.count; i++) for (let j = 0; j < 3; j++) N8[i * 4 + j] = Math.round(a[i * 3 + j] * 127); g.setAttribute('normal', new THREE.BufferAttribute(N8, 4, true)); if (c) tint(g, c); out.push(g); } const g = mergeGeometries(out); g.computeBoundingSphere(); return g; }
const tint = (g, c) => { const q = new THREE.Color(c), K = g.attributes.color, a = K.array; for (let i = 0; i < K.count; i++) { const w = a[i * 4 + 3] / 255; if (w > 0) { a[i * 4] = sqrt(q.r * w) * 255; a[i * 4 + 1] = sqrt(q.g * w) * 255; a[i * 4 + 2] = sqrt(q.b * w) * 255; a[i * 4 + 3] = 0; } } };

// Copies of one shape round the lap: only those that can be seen are drawn.
class Many {
  constructor(geo, material, items, parent, name, tall = 0.6) { this.tall = tall; // items: { m, s, c }
    const n = items.length, im = (this.im = new THREE.InstancedMesh(geo, material, max(1, n))); this.items = items; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max(1, n) * 3).fill(1), 3); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.name = name; im.count = 0; im.userData.moves = true; parent.add(im);
  }
  window(at, see) { const { im, items } = this, [lo, hi] = see(this.tall); let n = 0; for (const q of items) { const g = gap(q.s, at); if (g < lo || g > hi) continue; im.setMatrixAt(n, q.m); im.setColorAt(n++, q.c); } im.count = n; im.visible = n > 0 && !im.userData.wait; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
}
// A small thick cloud, one smooth body of many balls, with a cool belly.
function cloudGeo(q) {
  const r = rng(12), F = new Field(); for (const [x, y, z, a] of [[0, 0.1, 0, 1.25], [-1.35, -0.1, 0.2, 0.95], [1.4, -0.05, -0.1, 1.0], [-2.4, -0.3, -0.1, 0.62], [2.5, -0.3, 0.2, 0.66], [0.5, 0.75, 0.1, 0.85], [-0.7, 0.62, -0.2, 0.75], [0.3, -0.2, 0.95, 0.8], [-0.9, -0.25, 0.9, 0.66], [0.7, -0.2, -0.9, 0.75], [-0.6, -0.25, -0.95, 0.7], [1.6, 0.45, 0.3, 0.55], [3.2, -0.42, 0, 0.36], [-3.0, -0.42, 0.1, 0.34]]) F.ell(0, [x, y, z], [a, a * 0.8, a * 0.92], { k: 0.12 }); F.box(0, [0, -1.6, 0], [5, 0.75, 4], 0.1, { cut: 1, k: 0.35 });
  const { P, I } = F.mesh(q > 1 ? 0.18 : 0.42), g = new THREE.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals(); const N8 = g.attributes.normal, K = new Uint8Array(n * 4), S = new Uint8Array(n * 4), lo = mat(0xe2cfe6), hi = mat(0xfffaf2);
  for (let i = 0; i < n; i++) { const w = smooth(-0.75, 0.35, P[i * 3 + 1] + N8.getY(i) * 0.35 + r() * 0.03); for (let j = 0; j < 3; j++) K[i * 4 + j] = sqrt(lerp(lo[j], hi[j], w)) * 255; S[i * 4] = 250; S[i * 4 + 2] = 46; } g.setAttribute('color', new THREE.BufferAttribute(K, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(S, 4, true)); g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); return g;
}

// A cloth carp on a pole, mouth to the wind.
function koi(k, x, y, l, c) {
  const w = l * 0.15, prof = [[0.93, 0], [1.02, 0.05], [1.05, 0.25], [0.98, 0.45], [0.74, 0.68], [0.42, 0.86], [0.2, 0.93]].map(([a, t]) => [a * w, t * l]), turn = [0, 0, -PI / 2], wave = (px, py) => (py / l) ** 1.5 * 0.5, o = { p: [x, y, 0], r: turn, sway: wave, noAo: true, wear: 0 }; k.lathe('cloth', prof, 12, { ...o, c }); k.lathe('cloth', prof.slice(0, 3).map(([a, t]) => [a * 1.03, t * 0.62]), 12, { ...o, c: C.cream }); k.lathe('cloth', [[prof[3][0] * 1.03, prof[3][1]], [prof[4][0] * 1.06, prof[4][1] * 0.94]], 12, { ...o, c: C.gold });
  for (const e of [-1, 1]) { plate(k, 'cloth', [[0, l * 0.86], [e * w * 1.7, l * 1.16], [e * w * 0.7, l * 1.07], [0, l * 1.0]], 0, { ...o, c }); k.ball('lacquer', w * 0.36, { c: C.white, p: [x + l * 0.13, y + w * 0.35, e * w * 0.9], s: [1, 1, 0.5], noAo: true }, 8, 6); k.ball('lacquer', w * 0.2, { c: C.black, p: [x + l * 0.12, y + w * 0.36, e * w * 1.08], s: [1, 1, 0.5], noAo: true }, 7, 5); }
}

/* ---------- the drivers ---------- */
const SECT = 9;
const PACK = [ // where each one likes to be: metres ahead of the first cart, metres to the side, how much they weave
  { s: 0, x: 0, w: 0.9 }, { s: -5.2, x: -4.6, w: 1.5 }, { s: -7.5, x: 3.9, w: 1.6 }, { s: -12.5, x: -1.2, w: 2.2 }, { s: -16, x: 5.2, w: 1.4 },
];
const RIVALS = ['fox', 'tanuki', 'koi', 'dragon', 'beetle', 'kappa', 'crane'];
const state = (i) => ({ i, v: SPEED * 1.7, steer: 0, slipA: 0, psi: 0, scale: 1, spin: 0, spinDir: 1, confuse: 0, turbo: 0, trick: 0, vh: 0, air: false, drift: 0, d: 0, x: 0, h: 0, shove: 0, shoveDir: 1, wob: 0, boosting: false });
const rampAt = (rel, x) => (abs(x - RAMP.x) < RAMP.w + 0.6 && rel > 0 && rel < RAMP.l ? (rel / RAMP.l) * RAMP.h : 0);

const D = new THREE.Object3D();
export class LostPlanet {
  constructor(renderer, { char = 'crane', print = 'sunset', q = 1, por = true } = {}) {
    Object.assign(this, { r: renderer, char, print, q: clamp(q, 0, 2), por, t: 0, turn: 0, carts: [], jobs: [] }); DETAIL.k = [0.5, 0.75, 1][this.q];
    this.printer = new Printer(renderer); this.printer.setLevel(this.q, 1); { const g = this.printer.rig, h = 34, c = g.sun.shadow.camera; g.half = h; Object.assign(c, { left: -h, right: h, top: h, bottom: -h }); c.updateProjectionMatrix(); g.sun.shadow.normalBias = 0.12; }
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, 0.3, 5000); this.stage = new THREE.Group(); this.scene.add(this.stage); this.ball = new THREE.Group(); this.ball.position.y = -R; this.stage.add(this.ball); this.pack = new THREE.Group(); this.stage.add(this.pack);
    this.at = new V(); this.eye = new V(); this.w = this.h = 1; this.fx = null; this.dust = 0;
  }
  // The weather: air, lamps, sky. Order as in the race.
  lamps(print) {
    this.print = print; setPrint(print, false); propLight(print); const d = LOOK.dir; U.uSun.value.copy(d); U.uLit.value.copy(d); U.uNight.value = lampsLit(print) ? 1 : 0; U.uWet.value = print === 'storm' ? 1 : 0;
    const P = AIR[print] || AIR.sunset; U.uHaze.value.copy(col(P[0])); U.uHaze2.value.copy(col(P[1])); U.uAmbT.value.copy(col(P[2])); U.uAmbB.value.copy(col(P[3])); U.uSunC.value.copy(col(P[4])); U.uSkyR.value.copy(col(P[5])); this.stage.rotation.y = Math.atan2(d.x, d.z) + 1.95; this.stage.updateMatrixWorld(true);
  }
  weather(print) {
    this.lamps(print);    this.sky?.dispose(); this.sky = buildSky(print, this.q); LOOK.envScene = this.sky.envScene; this.scene.add(this.sky.group);
  }
  mesh(g, m, o = {}) { const k = new THREE.Mesh(g, m); k.castShadow = !!o.cast; k.receiveShadow = o.get !== false; if (!o.cast) k.userData.noCast = true; k.name = o.name || ''; (o.in || this.ball).add(k); this.printer.age = 0; return k; }
  ground(print) {
    const q = this.q, s = surface('grass', q), snow = print === 'winter', m = new THREE.MeshStandardMaterial({ map: s.map, vertexColors: true, roughness: 0.95, metalness: 0 }); if (q > 0) { m.normalMap = s.normalMap; m.normalScale.set(0.8, 0.8); } m.color.set(snow ? 0xffffff : 0xffffff); if (snow) { m.map = null; m.vertexColors = false; m.color.set(0xe8eef8); } return m;
  }
  // The first picture needs three small programs: a painted sky, one plain lit material for ball, road and kerbs, and the tone curve. Better things replace them one by one.
  draft() {
    const L = LIGHT[this.print] || LIGHT.sunset, c = [[-1, L.fog], [0, L.fog], [0.06, L.low], [0.3, L.mid], [0.85, L.top], [1, L.top]].map(([y, h]) => [y, mat(h)]), g = new THREE.SphereGeometry(900, 24, 24), P = g.attributes.position, K = []; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 900; let n = 1; while (n < c.length - 1 && y > c[n][0]) n++; const [a, A] = c[n - 1], [b, B] = c[n], t = clamp((y - a) / (b - a), 0, 1); for (let j = 0; j < 3; j++) K.push(lerp(A[j], B[j], t)); } g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }), e = new THREE.Scene(); this.haze = new THREE.Mesh(g, m); this.haze.frustumCulled = false; this.haze.renderOrder = -10; this.scene.add(this.haze); e.add(new THREE.Mesh(g, m)); LOOK.envScene = e;
  }
  // Puts things into the picture once their programs are ready, so no picture waits for one. `o` are in the scene already.
  *show(...o) {
    const r = this.r, P = this.printer; for (const m of o) { m.visible = true; m.userData.wait = true; } P.age = 0; P.scan(this.scene); r.setRenderTarget(P.post.rt); let ok = false; const L = o.map((m) => r.compileAsync(m, this.cam, this.scene)); r.setRenderTarget(null); Promise.all(L).then(() => { ok = true; }, () => { ok = true; }); for (const m of o) m.visible = false;
    for (let n = 0; n < 240 && !ok; n++) yield; for (const m of o) { m.visible = true; m.userData.wait = false; } this.seen = 1e9;
  }
  // A better material for a mesh that is in the picture already.
  *swap(mesh, m) { const t = new THREE.Mesh(mesh.geometry, m); t.receiveShadow = true; t.userData.noCast = true; mesh.parent.add(t); yield* this.show(t); t.removeFromParent(); mesh.material = m; this.printer.age = 0; }
  // One more step of the finished picture: its programs are made ready off screen first.
  *pass(...mats) { const p = this.printer.post, r = this.r, o = new THREE.Group(); for (const m of mats) o.add(new THREE.Mesh(p.quad.geometry, m)); r.setRenderTarget(p.aoA || p.ldr); let ok = false; r.compileAsync(o, p.cam, o).then(() => { ok = true; }, () => { ok = true; }); r.setRenderTarget(null); for (let n = 0; n < 240 && !ok; n++) yield; }
  *build() {
    const q = this.q, post = this.printer.post, ao = post.u.uAO.value, lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }); post.u.uAO.value = 0; this.printer.bloom = 0; this.lamps(this.print); this.draft();
    this.floor = this.mesh(groundGeo(q), lit, { name: 'ground' }); this.road = this.mesh(roadGeo(q), lit, { name: 'road' }); this.kerb = this.mesh(kerbGeo(q), lit, { name: 'kerb' }); paint(this.road.geometry, () => 0x5a5fae); paint(this.kerb.geometry, (s) => (mod(s, 4) < 2 ? 0xfff0dc : 0xd22c1c)); this.fx = new Particles(this.scene); this.fx.m.visible = false; yield; // the first picture
    while (!shapes) yield;
    yield* this.addCart(this.char, 0); this.fx.ready = true; yield* this.swap(this.road, roadMat({ q, print: this.print, half: HW, length: LAP }));
    const sky = buildSky(this.print, q), dome = sky.group.children[0], bake = dome.onBeforeRender, still = () => {}; dome.onBeforeRender = still; const env = sky.envScene.children[0]; env.onBeforeRender = still; yield; for (const _ of sky.work(this.r)) yield; yield; this.scene.add(sky.group); yield* this.show(dome); dome.onBeforeRender = env.onBeforeRender = bake; this.sky = sky; this.haze.visible = false; LOOK.envScene = sky.envScene; LOOK.version++; yield;
    yield* this.swap(this.kerb, kerbMat({ q, print: this.print })); surface('grass', q); yield; yield* this.swap(this.floor, this.ground(this.print)); yield* this.scenery(0); if (q) { yield* this.pass(post.pre, post.down, post.up); this.printer.bloom = 1; yield; }
    const ids = RIVALS.filter((c) => c !== this.char && ROSTER.some((o) => o.id === c)); for (let i = 1; i < PACK.length; i++) { yield* this.addCart(ids[i - 1], i); yield* this.scenery(i); }
    yield* this.addCart(ids[PACK.length - 1], 5, true); if (q) { yield* this.pass(post.ao, post.aoBlur); post.u.uAO.value = ao; } yield; this.whole = true;
  }
  *addCart(id, i, wrong = false) {
    new DriverRig(id, this.q).dispose(); yield; const m = new RacerModel(byId(id)); m.wear({ bumper: 'rubber' }); m.setPlayer(i === 0); const r = state(i), c = { m, r, i, id, wrong, p: PACK[i] || { s: 0, x: -5.4, w: 0.4 }, seed: i * 1.73, vy: 0, ox: 0, hit: 0 }; m.root.userData.racer = true; if (i) { m.wheels.userData.noCast = m.ring.userData.noCast = this.q < 2; m.hold.userData.noCast = true; } else for (const o of m.parts) if (['wheel', 'tail'].includes(o.userData.k)) o.userData.noCast = true;
    if (i) this.thin(m, this.q < 2 && (i > 0 || wrong)); (wrong ? this.stage : this.pack).add(m.root); this.place(m.root, c.p.s, c.p.x, 0, 0); m.root.visible = false; yield; yield* this.show(m.root); if (wrong) m.root.visible = false; this.carts[i] = c; this.printer.age = 0;
  }
  // The others are drawn with fewer calls: hull, wings and front wheels in one piece.
  thin(m, rough) {
    m.scarf.visible = false; const one = (G) => { const L = []; for (const k of ['body', 'left', 'right']) if (G[k]) { const g = G[k].clone(), p = m.geo.at[k]; if (p) g.applyMatrix4(new M4().makeTranslation(...p)); L.push(g); } if (rough) for (const { g: f } of m.front) { const g = G.front.clone().applyMatrix4(new M4().makeTranslation(...f.position.toArray()).scale(f.scale)); if (f.scale.x < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; } L.push(g); } if (rough) L.push(G.rear.clone().translate(...m.wheels.position.toArray())); return L.length > 1 ? mergeGeometries(L) : L[0]; };
    const near = one(m.geo.near), far = one(m.geo.far); if (rough) { m.geo.near = m.geo.far; m.rig.setLod(true); m.detail = () => {}; for (const o of m.parts) if (m.geo.far[o.userData.k]) o.geometry = m.geo.far[o.userData.k]; } if (near && far) { m.geo = { ...m.geo, near: { ...m.geo.near, body: rough ? far : near }, far: { ...m.geo.far, body: far } }; const b = m.parts.find((o) => o.userData.k === 'body'); b.geometry = rough ? far : near; for (const f of m.flaps) if (f) f.visible = false; if (rough) { for (const f of m.front) f.g.visible = false; m.wheels.visible = m.hold.visible = false; m.rig.mesh.userData.noCast = true; m.hull = far; } }
  }
  /* ---------- what stands on the ball ---------- */
  *scenery(step) {
    const q = this.q, o = { q, d: max(q, 1), print: this.print }, put = Array.from({ length: SECT }, () => []), R0 = rng(31), kit = new Kit(o), part = (s) => put[Math.floor((mod(s, LAP) / LAP) * SECT)], flush = (s) => { if (kit.list.length) part(s).push([kit.build(), new M4()]); }, on = (s, u, ry, fn, k = 1, h = 0) => { kit.on(stand(s, u, h, ry, k), fn); flush(s); }, take = (g, s, u, ry = 0, k = 1, c, h = 0) => part(s).push([g, stand(s, u, h, ry, k), c]), W = HW + KERB, lod = q > 1 ? 'near' : 'far';
    // Everything firm in one piece per part of the lap; what is there already is baked in again.
    const done = () => { this.sect ||= []; put.forEach((L, i) => { if (!L.length) return; const old = this.sect[i], g = bakeIn(old ? [[old.geometry, new M4()], ...L] : L); L.length = 0; if (old) { old.geometry.dispose(); old.geometry = g; } else this.sect[i] = this.mesh(g, propMat.one, { cast: true, name: 'things' }); }); this.seen = 1e9; }, self = this, firm = function* () { const n = self.sect?.length ? self.sect.filter(Boolean) : []; done(); yield; const L = self.sect.filter((m) => m && !n.includes(m)); if (L.length) yield* self.show(...L); };
    if (step === 0) {
      const T = models.torii(HW * 2 + 4.6, 11.5, C.verm, o).near; for (const s of [46, 52.5, 59]) take(T, s, 0, 0, 1, null, 0.4); yield;
      const L = models.lantern(o); for (const s of [14, 30, 66, 78, 98, 140, 174, 194, 240]) take(q > 1 ? L.near : L.far, s, W + 1.6, -PI / 2); yield* firm();
      for (const [s, h, n] of [[24, 10.4, 6], [92, 10, 6], [112, 10.8, 5], [150, 10, 6], [182, 10.6, 6], [212, 10, 6], [230, 10.6, 5]]) { const w = W + 0.9; kit.on(stand(s, 0, 0, 0, 1, true), (k) => { for (const e of [-1, 1]) { k.cyl('lacquer', 0.2, 0.15, h + 1.6, 8, { c: C.verm, p: [e * w, h / 2 - 0.2, 0], smooth: true }); k.ball('gold', 0.26, { c: C.gold, p: [e * w, h + 0.7, 0] }, 8, 6); } const y = (x) => h - 1.5 * (1 - (x / w) ** 2); k.tube('matte', Array.from({ length: 7 }, (_, i) => { const x = -w + (i * w) / 3; return [x, y(x) + 0.3, 0]; }), 0.05, 4, 12, { c: C.black }); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w * 1.86; paperLamp(k, x, y(x) - 0.75, 0, 0.62, i % 2 ? C.gold : C.verm); } }); flush(s); yield; } yield* firm();
    } else if (step === 1) yield* this.trees();
    else if (step === 3) {
      take(models.pagoda(o).near, 238, 27, 0.5, 0.7); take(models.house(o).near, 86, 23, -1.3, 0.8); take(models.house(o).near, 128, 27, -1.8, 0.75); yield; take(models.stall(o).near, 22, 14.6, -PI / 2, 1); take(models.pagoda(o)[lod], 122, -44, -0.7, 0.55); take(models.torii(7, 7, C.verm, o)[lod], 34, -40, 0.7, 1); take(models.torii(7, 7, C.verm, o)[lod], 196, -38, -0.5, 1); take(models.house(o)[lod], 80, -42, 1.2, 0.8); take(models.house(o)[lod], 160, -40, 2.2, 0.8); take(models.foxShrine(o)[lod], 226, -40, 1, 1.2); yield; take(models.stall(o).near, 110, 14.6, -PI / 2, 1); take(models.belfry(o)[lod], 74, 27, -1.2, 0.8); yield* firm();
    } else if (step === 2) {
      // the start, or one of them
      kit.on(stand(0.5, 0, 0, 0, 1, true), (k) => { const w = HW + 2.6; for (const s of [-1, 1]) { k.box('lacquer', 1.5, 10, 1.5, { c: C.verm, p: [s * w, 4.6, 0], b: 0.2 }); k.box('matte', 2.6, 1.2, 2.6, { c: C.stone, p: [s * w, -0.2, 0], b: 0.2, moss: true }); for (const y of [1.6, 8.4]) k.box('gold', 1.75, 0.4, 1.75, { c: C.gold, p: [s * w, y, 0], b: 0.06 }); } k.box('gold', w * 2 + 0.6, 2.5, 0.5, { c: C.gold, p: [0, 7.6, 0], b: 0.06 }); k.box('lacquer', w * 2 + 0.2, 2.1, 0.7, { c: C.cream, p: [0, 7.6, 0], b: 0.05 }); for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) k.box('lacquer', 0.8, 0.8, 0.74, { c: C.black, p: [(i - 11.5) * 0.8, 7.2 + j * 0.8, 0], b: 0 }); roof(k, { w: w + 3, d: 2.4, y: 9.9, h: 2.1, ridge: w + 0.9, tile: 0.9, rows: 3 }); }); flush(0.5);
      yield* firm();
      // a small holy mountain with snow, and its smaller brothers
      on(196, 33, 0, (k) => { k.lathe('matte', [[0.01, 19], [1.5, 18.6], [3.1, 14.6], [5.4, 9.8], [8.6, 5.2], [12.6, 1.6], [17, -2]], 28, { c: 0x55659a, g: 0x7f8fc4, noAo: true, crease: 0.9 }); k.lathe('matte', [[0.01, 19.16], [1.62, 18.75], [3.0, 15.2], [3.6, 13.6], [4.35, 12.3]], 28, { c: 0xffffff, noAo: true, crease: 1.2, wear: 0 }); }); yield;
      // the stand
      for (let i = 0; i < 6; i++) on(206 + i * 4.1, W + 1.6, -PI / 2, (k) => { for (let r = 0; r < 3; r++) { k.box('matte', 4.15, 0.9 + r * 0.95, 1.7, { c: r % 2 ? C.wood : 0xb87a4c, p: [0, 0.1 + r * 0.47, -0.9 - r * 1.7], b: 0 }); } k.box('cloth', 4.1, 0.95, 0.08, { c: i % 2 ? C.verm : C.white, p: [0, 0.5, 0.2], b: 0 }); k.box('lacquer', 4.15, 0.14, 0.16, { c: C.woodD, p: [0, 1.02, 0.2], b: 0 }); }); yield;
      const cols = [0xd8486a, 0x3a62b4, 0x2f9a90, 0xe8a23a, 0xc23a2a], P = [0, 2, 4].map((n) => folk(n, o)), crowd = P.map(() => []); yield; for (let i = 0; i < 6; i++) for (let r = 0; r < 3; r++) for (const e of [-1, 1]) { if (R0() < 0.26) continue; const m = stand(206 + i * 4.1, W + 1.6, 0, -PI / 2).multiply(new M4().makeTranslation(e + R0.range(-0.2, 0.2), 0.52 + r * 0.95, -0.9 - r * 1.7)).multiply(RY.makeRotationY(PI + R0.range(-0.3, 0.3))).multiply(new M4().makeScale(0.82, 0.82, 0.82)), s = 206 + i * 4.1; crowd[R0.int(3)].push({ m, s, c: new THREE.Color(R0.pick(cols)) }); } if (q) { const M = crowd.map((L, i) => this.add(new Many(P[i].near, propMat.many, L, this.ball, 'people', 0.25)).im); for (const m of M) m.castShadow = q > 1; yield* this.show(...M); }
      for (const [s, u] of [[26, 19], [102, 17], [134, 18], [188, 20], [248, 17]]) on(s, u, 0.6, (k) => { k.cyl('lacquer', 0.2, 0.12, 11.5, 8, { c: C.woodL, p: [0, 5.4, 0], smooth: true }); k.ball('gold', 0.34, { c: C.gold, p: [0, 11.3, 0] }, 9, 6); [[0x3a3550, 4.4], [C.verm, 3.6], [0x3f8fc4, 2.9]].forEach(([c, l], i) => koi(k, 0.2, 9.9 - i * 1.75, l, c)); }); yield;
      const nb = models.nobori(o).near, fl = models.flag(o)[lod]; for (const [s, u] of [[204, 18.5], [213, 19], [222, 19], [231, 18], [8, 13], [146, 13], [118, 13], [40, 13], [88, 13]]) { take(nb, s, u, 0.4); take(fl, s, u, 0.4, 1, R0.pick([C.verm, C.indigo, 0x2f8a94, C.gold]), 0.2); } yield* firm();
    } else {
      const faces = []; for (const [s, u, ry, w] of [[19, W + 2.4, -0.5, [0, 1, 5]], [71, W + 2.4, -0.5, [2, 3, 6]], [124, W + 2.4, -0.45, [4, 1, 7]], [168, W + 2.4, -0.5, [0, 5, 1]], [189, W + 2.4, -0.5, [7, 2]], [246, W + 2.4, -0.5, [6, 3, 4]]]) on(s, u, PI + ry, (k) => signpost(k, faces, w, s)); yield;
      kit.on(stand(RAMP.s, RAMP.x, 0.04, 0, 1, true), (k) => { const { w, l, h } = RAMP, a = Math.atan2(h, l), L = hypot(h, l); for (let i = 0; i < 6; i++) k.box('matte', w * 2, 0.16, L / 6 - 0.05, { c: i % 2 ? C.woodL : C.wood, p: [0, ((i + 0.5) / 6) * h - 0.02, -((i + 0.5) / 6) * l], r: [a, 0, 0], b: 0 }); for (const s of [-1, 1]) { k.box('lacquer', 0.24, 0.3, L, { c: C.verm, p: [s * w, h / 2 + 0.06, -l / 2], r: [a, 0, 0], b: 0 }); k.box('matte', 0.2, h, 0.2, { c: C.woodD, p: [s * (w - 0.2), h / 2, -l + 0.15], b: 0 }); } k.box('gold', 1.6, 0.05, 0.32, { c: C.gold, p: [-0.5, h * 0.62 + 0.1, -l * 0.6], r: [a, 0.75, 0], b: 0 }); k.box('gold', 1.6, 0.05, 0.32, { c: C.gold, p: [0.5, h * 0.62 + 0.1, -l * 0.6], r: [a, -0.75, 0], b: 0 }); }); flush(RAMP.s);
      // the pond
      kit.on(stand(POND.s, POND.u, 0, 0), (k) => { k.cyl('lacquer', POND.r * 1.02, POND.r * 1.02, 0.1, 30, { c: 0x2f8fb4, p: [0, 1.0, 0], smooth: true, noAo: true, noSnow: true, wear: 0 }); for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU; k.blob('matte', R0.range(0.5, 0.95), i, 1, { c: C.stone, p: [cos(a) * POND.r, 1.5, sin(a) * POND.r], s: [1, 0.7, 1], moss: true }); } }); take(models.heron(o)[lod], POND.s + 2, POND.u + 2, 1, 1.3, null, 1.0); take(models.boat(true, o)[lod], POND.s - 1.5, POND.u - 2, 0.7, 0.42, null, 1.1); flush(POND.s); yield* firm(); yield* this.show(this.mesh(faceGeo(faces), new THREE.MeshStandardMaterial({ map: signSheet(), roughness: 0.7 }), { name: 'words' }));
      yield* this.flyers(o);
    }
  }
  add(m) { (this.many ||= []).push(m); this.seen = 1e9; this.printer.age = 0; return m; }
  // Only the part of the lap that can stand above the rim of the ball is drawn. tall: how far past the rim a thing of that kind still shows.
  window() {
    const at = this.turn * R, e = this.eye, d = hypot(e.x, e.y + R, e.z), c = Math.atan2(-e.z, e.y + R) * R, rim = Math.acos(min(1, R / d)), near = c + 12 + max(0, d - R - 12) * 1.3; if (this.seen !== 1e9 && abs(gap(at, this.seen)) < 2.5 && abs(c - this.seenC) < 2.5) return; this.seen = mod(at, LAP); this.seenC = c;
    const see = (tall) => { const w = min(LAP / 2, (rim + tall) * R); return [c - w, min(c + w, near)]; }, [lo, hi] = see(0.06); for (const m of [this.floor, this.road, this.kerb]) part(m.geometry, at + lo, min(LAP, hi - lo)); for (const m of this.many || []) m.window(at, see);
    const [a, b] = see(0.6), w = LAP / SECT; (this.sect || []).forEach((m, i) => { const g = gap((i + 0.5) * w, at); m.visible = !m.userData.wait && g > a - w / 2 && g < b + w / 2; });
  }
  *trees() {
    const q = this.q, W = HW + KERB, r = rng(99), kinds = q ? ['cherry', 'pine', 'maple', 'azalea'] : ['cherry', 'pine', 'azalea'], F = forest(kinds.map((type) => ({ type, x: 0, y: -999, z: 0 })), { q, print: this.print }); yield; const at = Object.fromEntries(kinds.map((k) => [k, []])), taken = [[122, -44, 8], [34, -40, 5], [196, -38, 5], [80, -42, 8], [160, -40, 8], [226, -40, 6], [238, 27, 9], [128, 27, 8], [84, 23, 8], [22, 14.6, 5], [110, 14.6, 5], [74, 27, 6], [196, 33, 13], [217, 15, 9], [208, 15, 7], [228, 15, 7], [POND.s, POND.u, 9.5]];
    const grow = (kind, s, u, k, room) => { if (!at[kind] || taken.some(([a, b, c]) => hypot(gap(s, a), u - b) < c * 0.8 + room || (u < 0 && u > -31 && kind !== 'azalea'))) return; taken.push([s, u, room]); at[kind].push(stand(s, u, -0.12, r() * TAU, k)); };
    for (const [s, u] of [[34, 16], [50, 15], [62, 16], [95, 15], [101, 17], [132, 16], [176, 15], [184, 17], [2, 16], [30, -32], [66, -33], [104, -32], [146, -32], [180, -33], [250, -32]]) grow('cherry', s, u, r.range(0.75, 0.95), 2.5);
    for (let i = 0; i < 190; i++) { const s = r() * LAP, d = r() < 0.6 ? -1 : 1, u = d * (W + r.range(d < 0 ? 22 : 5, d < 0 ? 46 : 36)); grow(r.pick(['pine', 'maple', 'cherry', 'pine', 'cherry']), s, u, r.range(0.6, 0.95), 2.6); }
    for (let i = 0; i < 150; i++) grow('azalea', r() * LAP, (r() < 0.5 ? -1 : 1) * (W + r.range(1.1, 11)), r.range(0.7, 1.25), 0.4);
    yield; for (const k of kinds) {
      const lod = q > 1 ? '' : '1', src = F.children.find((c) => c.name === k + lod), L = at[k].map((m) => { const v = r.range(0.88, 1.1), e = m.elements; return { m, s: mod((Math.atan2(-e[14], e[13]) / TAU) * LAP, LAP), c: new THREE.Color(v, v * r.range(0.95, 1.03), v) }; });
      const t = new Many(src.geometry, src.material, L, this.ball, k, k === 'azalea' ? 0.12 : 0.5); t.im.customDepthMaterial = F.children[0].customDepthMaterial; t.im.castShadow = k !== 'azalea'; this.add(t); yield* this.show(t.im);
    }
    this.wood = F;
  }
  *flyers(o) {
    // the sea of cloud the ball swims in
    const r = rng(5), L = []; for (let i = 0; i < 40; i++) { const a = r() * TAU, k = i / 40, d = 150 + 520 * k + r.range(-20, 40), w = r.range(80, 130) + 190 * k; L.push([cos(a) * d, -62 + 14 * k - r.range(0, 26), sin(a) * d, w]); } this.bank = cloudBank(L, this.q, this.print, LOOK.dir); this.scene.add(this.bank.group); yield* this.show(this.bank.group.children[0]);
    const k = new Kit(o); 
    this.orbs = { a: [[15, 24, 0.05, 5.6, 1.5], [29, 14, -0.04, 0.6, 2.1], [17, 34, 0.06, 2.4, 1.6], [14, 30, -0.045, 3.6, 2], [24, 4, 0.05, 4.9, 1.7]], im: new THREE.InstancedMesh(cloudGeo(this.q), propMat.many, 5) }; const im = this.orbs.im; im.receiveShadow = false; im.frustumCulled = false; im.name = 'clouds'; this.stage.add(im); const m = this.carts[3]?.m; if (m?.hull) { this.taxi = new THREE.Mesh(m.hull, m.rigid); this.taxi.userData.noCast = true; this.owner = m; this.taxi.name = 'taxi'; this.stage.add(this.taxi); } yield* this.show(im, ...(this.taxi ? [this.taxi] : []));
    k.torus('matte', 0.5, 0.25, 9, 18, { c: 0x2a2734, r: [0, PI / 2, 0], noAo: true }); k.cyl('gold', 0.3, 0.3, 0.34, 14, { c: C.gold, r: [0, 0, PI / 2], smooth: true, noAo: true }); this.loose = this.mesh(k.build(), propMat.one, { cast: true, in: this.stage, name: 'wheel' }); this.loose.visible = false; this.loose.userData.wait = false; yield;
  }
  resize(w, h) { this.w = w; this.h = h; this.por = w < h * 0.85; this.printer.size(w, h, 1); const c = this.cam, mid = this.por ? 0.47 : 0.42; c.aspect = w / h; c.fov = this.por ? 60 : 40; c.setViewOffset(w, h, 0, (0.5 - mid) * h, w, h); c.updateProjectionMatrix(); }

  /* ---------- one picture ---------- */
  drive(c, t, dt) {
    const { r, p, m, seed } = c; if (c.wrong) return this.lost(c, t, dt); const w = 0.55 + (c.i % 3) * 0.12, was = r.x, home = p.x + sin(t * w + seed) * p.w + sin(t * w * 2.3 + seed * 2) * p.w * 0.25; c.ox = damp(c.ox, 0, 1.6, dt); const x = clamp(home + c.ox, -HW + 1.3, HW - 1.3), s = p.s + sin(t * 0.37 + seed * 1.9) * (c.i ? 1.6 : 0.7), vx = dt > 0 ? clamp((x - was) / dt, -9, 9) : 0; r.x = this.t < 0.1 ? x : damp(was, x, 9, dt); r.d = 1000 + s;
    const st = clamp(vx / 3.2, -1, 1); r.steer = damp(r.steer, st, 6, dt); const slide = c.i && sin(t * 0.43 + seed * 3) > 0.45; r.drift = slide ? st || 1 : 0; r.slipA = damp(r.slipA, slide ? clamp(st, -1, 1) * 0.42 : 0, 5, dt); r.psi = damp(r.psi, Math.atan2(vx, SPEED) * 1.2, 7, dt);
    const rel = s + this.turn * R; c.s = s; const ry = rampAt(gap(rel, RAMP.s), r.x), g = crown(r.x) + ry; if (!r.air) { if (c.g !== undefined && c.g > 0.6 && g < c.g - 0.4) { r.air = true; c.vy = 6.4; r.h = c.g; m.event({ type: 'jump' }, r); if (c.i % 2) { r.trick = 0.6; m.event({ type: 'trick' }, r); } } else r.h = g; } else { c.vy -= 15 * dt; r.h += c.vy * dt; if (r.h <= g) { r.h = g; r.air = false; m.event({ type: 'land', v: 7 }, r); m.squash = 0.8; for (let i = 0; i < 6; i++) this.puff(c, (i % 2) * 2 - 1, 1.2); } } c.g = r.air ? 0 : g; r.vh = r.air ? c.vy : 0; r.trick = max(0, r.trick - dt); r.shove = max(0, r.shove - dt); r.wob = max(0, r.wob - dt);
    this.place(m.root, s, r.x, r.h, 0); if (slide && !r.air) for (const e of [-1, 1]) if (Math.random() < dt * 26) this.spark(c, e);
  }
  place(o, s, x, h, ry) { const a = s / R; o.position.set(x, (R + h) * cos(a) - R, -(R + h) * sin(a)); o.rotation.set(-a, ry, 0, 'XYZ'); }
  world(c, x, y, z) { this.at.set(x, y, z); return c.m.root.localToWorld(this.at); }
  spark(c, e) { const p = this.world(c, e * 1.1, 0.2, 1.7), b = this.stage.rotation.y, v = 5 + Math.random() * 4, sx = e * 1.5 * Math.random(); this.fx.add(Math.random() < 0.5 ? PT.spark : PT.dot, p.x, p.y, p.z, { vx: sin(b) * v + cos(b) * sx, vz: cos(b) * v - sin(b) * sx, vy: 2 + Math.random() * 2.5, g: 9, s: 0.5 + Math.random() * 0.4, life: 0.4, c: [0xffc24a, 0xff9a3a, 0x8fd0ff][c.i % 3] }); }
  puff(c, e, k = 0.8) { const p = this.world(c, e * 1.0, 0.25, 1.9), b = this.stage.rotation.y; this.fx.add(PT.puff, p.x, p.y, p.z, { vx: sin(b) * 6, vz: cos(b) * 6, vy: 0.8, s: k, grow: 1.8, life: 0.7, c: 0xe9d6c4 }); }
  // One cart comes the wrong way round, sure that it leads.
  lost(c, t, dt) { const T = 12, u = mod(t - 4, T), s = 34 - u * 14, on = t > 4 && s > -60; c.m.root.visible = on; if (!on) return; const r = c.r; r.x = 6.2 + sin(t * 1.3) * 0.5; r.d = undefined; r.d = 1000 + s; r.steer = sin(t * 1.3) * 0.2; r.v = 26; this.place(c.m.root, s, r.x, crown(r.x), PI); if (s < 6 && !c.beep) { c.beep = true; c.m.event({ type: 'honk' }, r); } if (s > 20) c.beep = false; }
  // Rubber rings: carts that touch push each other away, with an act for both.
  bump(t, dt) {
    const L = this.carts; for (let i = 0; i < PACK.length; i++) for (let j = i + 1; j < PACK.length; j++) {
      const a = L[i], b = L[j]; if (!a || !b || abs(a.s - b.s) > 5.4) continue; const dx = b.r.x - a.r.x, d = dx < 0 ? -1 : 1, deep = 4.1 - abs(dx); if (deep <= 0 || abs((a.r.h || 0) - (b.r.h || 0)) > 1.4) continue; const k = min(1, dt * 9) * deep; a.ox -= d * k * 0.7; b.ox += d * k * 0.7;
      if (t > (a.hit || 0) && t > (b.hit || 0) && !a.r.air && !b.r.air) { a.hit = b.hit = t + 2.6; const [p, q, e] = (i + Math.floor(t)) % 2 ? [a, b, d] : [b, a, -d]; p.r.shove = 0.28; p.r.shoveDir = e; p.m.event({ type: 'shove', dir: e }, p.r); q.r.wob = 0.45; q.ox += e * 0.7; q.m.event({ type: 'bumped', dir: e, power: 0.8 }, q.r); this.world(p, e * 2, 0.8, 0); const w = this.at; this.fx.burst(PT.spark, w.x, w.y, w.z, 7, 5, { s: 0.6, life: 0.35, c: [0xffe08a, 0xffffff], g: 6 }); }
    }
  }
  frame(t, dt) {
    if (this.todo && this.todo.next().done) this.todo = null;
    dt = min(dt, 0.05); this.t = t; U.uTime.value = t; this.turn += (SPEED * dt) / R; this.ball.rotation.x = this.turn; this.sky?.update(dt, t); this.bank?.update(dt, t, this.cam);
    this.bump(t, dt); for (const c of this.carts) if (c) { this.drive(c, t, dt); if (c.m.root.visible) c.m.update(t, dt, c.r); }
    if (this.orbs && !this.orbs.im.userData.wait) { this.orbs.a.forEach(([h, u, w, a, k], i) => { this.place(D, (a + t * w * 1.6) * R, u, h + sin(t * 0.6 + a) * 0.6, a); D.rotation.set(0, this.stage.rotation.y * -0.5 + i, 0); D.scale.setScalar(k); D.updateMatrix(); this.orbs.im.setMatrixAt(i, D.matrix); if (this.taxi && !i) { this.taxi.position.copy(D.position); this.taxi.position.y += 1.05 * k + sin(t * 1.7) * 0.08; this.taxi.rotation.set(sin(t * 1.1) * 0.05, D.rotation.y + PI / 2, sin(t * 1.4) * 0.07); } }); this.orbs.im.instanceMatrix.needsUpdate = true; }
    if (this.loose && !this.loose.userData.wait) { const T = 17, u = mod(t - 7, T), s = -34 + u * 9.5, on = t > 7 && s < 30; this.loose.visible = on; if (on) { const x = -2.4 + sin(u * 0.9) * 3.2, hop = abs(sin(u * 3.1)) * 1.1; this.place(this.loose, s, x, 0.75 + hop, 0); this.spin = (this.spin || 0) - dt * 26; this.loose.rotateX(this.spin); } }
    this.look(t, dt); this.fall(t, dt); if (this.fx) { this.fx.update(dt); if (!this.fx.ready) this.fx.m.visible = false; } this.at.set(0, 0, 0); this.window(); this.printer.shadows(this.scene, this.at, !!this.carts[0]); this.printer.render(this.scene, this.cam);
  }
  // Petals in the wind of the drive.
  fall(t, dt) { if (!this.fx || !this.wood) return; this.dust += dt * (this.q ? 9 : 5); while (this.dust > 1) { this.dust--; const b = this.stage.rotation.y, a = this.at.set(-9 + Math.random() * 18, 0.5 + Math.random() * 7, -16); a.applyMatrix4(this.stage.matrixWorld); const v = SPEED * (0.7 + Math.random() * 0.4); this.fx.add(PT.petal, a.x, a.y, a.z, { vx: sin(b) * v, vz: cos(b) * v, vy: 0.4, drag: 0.1, g: 0.5, s: 0.16 + Math.random() * 0.1, life: 2.4, w: 4 + Math.random() * 4, c: this.print === 'winter' ? 0xffffff : Math.random() < 0.5 ? 0xffb6c8 : 0xff95ae }); } }
  // Low before the carts most of the time. Once all is there the eye swings out now and then, far enough to see how small this world is.
  look(t, dt) {
    const c = this.cam, por = this.por; this.out = (this.out || 0) + (this.whole ? dt : 0); const u = mod(this.out + 11, 19), w = this.whole ? smooth(12, 14.6, u) * (1 - smooth(16.6, 19, u)) : 0, a = (por ? -0.8 : -0.66) + sin(t * 0.16) * 0.22, d = por ? 17 : 16, h = (por ? 3.7 : 3.9) + sin(t * 0.21) * 0.5;
    this.wide = w; const e = this.eye.set(sin(a) * d + sin(t * 0.9) * 0.05, h + sin(t * 1.3) * 0.04, -cos(a) * d); this.at.set(por ? 0.9 : 0, por ? 1.5 : 1.2, por ? 1.7 : 4); if (w > 0) { e.lerp(N.set(...(por ? [-88, 6, -116] : [-60, 9, -66])), w); this.at.lerp(N.set(0, por ? -24 : -11, 0), w); }
    c.position.copy(e).applyMatrix4(this.stage.matrixWorld); this.at.applyMatrix4(this.stage.matrixWorld); c.lookAt(this.at); c.updateMatrixWorld(); const g = this.printer.rig, half = w > 0.3 ? 50 : 34, s = g.sun.shadow.camera; if (g.half !== half) { g.half = half; Object.assign(s, { left: -half, right: half, top: half, bottom: -half }); s.updateProjectionMatrix(); }
  }
  set(char, print) {
    if (print && print !== this.print) { this.weather(print); this.job = null; const q = this.q; this.road.material = roadMat({ q, print, half: HW, length: LAP }); this.kerb.material = kerbMat({ q, print }); this.floor.material = this.ground(print); this.bank && (this.scene.remove(this.bank.group), (this.bank = null)); this.printer.age = 0; }
    if (char && char !== this.char) { this.char = char; this.todo = this.recast(char); }
  }
  // Another driver in front. The old one stays until the new one is ready; one who was among the others changes places.
  *recast(char) {
    while (!this.whole) yield; const old = this.carts[0], i = this.carts.findIndex((c) => c?.id === char), was = this.carts[i]; if (!i) return; yield* this.addCart(char, 0); this.drop(old); if (was) { yield* this.addCart(old.id, i, was.wrong); this.drop(was); }
  }
  drop(c) { c.m.root.removeFromParent(); if (this.taxi && c.m === this.owner) { this.taxi.removeFromParent(); this.taxi = null; } c.m.dispose(); }
  dispose() { this.sky?.dispose(); this.bank?.dispose(); this.wood?.dispose(); this.scene.traverse((o) => { if (o.isMesh && !o.userData.k) o.geometry.dispose(); }); for (const c of this.carts) c?.m.dispose?.(); this.printer.post.dispose?.(); this.printer.rig.sun.shadow.map?.dispose(); }
}
// Screen colours for the flat effects: haze, bright haze, sky light, ground light, sun, reflection.
const AIR = { dawn: [0xe4d6d2, 0xd8ece0, 0x86a8b0, 0x9a8a8c, 0xffd8cc, 0xf8bcc8], noon: [0xbcdcf2, 0xe4f4fc, 0x7fa8e0, 0x8a8a70, 0xfff0d8, 0xa6d8f8], ember: [0x9a4436, 0xe0703c, 0x8a4a52, 0x6a3a30, 0xffa878, 0xd0462c], aurora: [0x24485c, 0x3a7a78, 0x3a8a86, 0x54487a, 0x8fd8d0, 0x1e5466], sunset: [0xffb98c, 0xffdca0, 0x6f789e, 0x86646c, 0xffd49a, 0xffa873], night: [0x4a5490, 0x7c72a8, 0x5a66a4, 0x54487a, 0x8fa2e0, 0x3e4b86], winter: [0xe9d6d2, 0xfff0dc, 0x7f8fb4, 0x877f94, 0xffe6cc, 0xf3cfc6], storm: [0x8296a0, 0x9fb0a6, 0x74849a, 0x666e74, 0xd8cca4, 0x6f8790] };
