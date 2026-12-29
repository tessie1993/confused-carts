// Puts the simulation on stage: racers, gifts, hazards, objects, projectiles and all the effects they trigger.
import * as THREE from 'three';
import { Geo, blob } from './geo.js';
import { printMat, customMat, col, U } from './print.js';
import { ClearView, VIEW, ceiling } from './clearview.js';
import { RacerModel } from './beasts.js';
import { Particles, Ribbon, Shadow, PT, bubbleMat, flameGeo, flameMat, Show, glowMat } from './fx.js';
import { TIER } from './look/materials.js';
import { road, propMat } from './look/props.js';
import { padMat, padGeo } from './look/road.js';
import { PAL, TAU, clamp, damp, hash, lerp, mod, smooth } from './core.js';
import { DRIFT, CYCLE } from './sim.js';
import { boostTier } from './audio.js';
import { LANE, laneOf } from './track.js';
import { ConquerLook } from './look/conquer.js';

const HOTPINK = 0xff3f8c, HOTGOLD = 0xffb000, DUST = 0xdcb58e, MUD = 0x3b2415, MUD2 = 0x54341d;
// Per boost tier: flame length and width, ring size, exhaust spark size.
const FLAME = [[0.7, 0.8], [1.1, 1], [1.7, 1.25]], RING = [10, 15, 20], EXHAUST = [0.6, 0.9, 1.25], LINES = [0.35, 0.65, 1];
const BACK = [0.3, 0.6, 1.1], BUZZ = [20, 40, 70], SLOW = new Set(['blast', 'daruma', 'ram', 'frog']);
const POKE = { use: 'throw', land: 'land', bump: 'bump', trick: 'trick', driftgold: 'gold', hit: 'hit' };
// Where a drift charge stands: 0 building, 1 pink, 2 gold (tested first), 3 past gold.
const mark = (r) => { if (!r.drift) return 0; const c = r.charge; return c >= DRIFT.gold[0] && c <= DRIFT.gold[1] ? 2 : c >= DRIFT.pink[0] && c <= DRIFT.pink[1] ? 1 : c > DRIFT.gold[1] ? 3 : 0; };

const { ink: INK, vermilion: RED, gold: GOLD, cream: CREAM, sakura: SAKURA, water: WATER, indigo: INDIGO } = PAL;
const circ = (r, n = 20, ry = r) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * ry]);
const once = {}; const G = (k, f) => (once[k] ||= f());

const M = {
  lantern: () => { const g = new Geo(); g.lathe([[0.45, -1.35], [1.1, -1.0], [1.42, -0.3], [1.42, 0.3], [1.1, 1.0], [0.45, 1.35]], { c: RED, glow: 1, id: 0.4 }, 18); for (const y of [-0.9, -0.45, 0, 0.45, 0.9]) g.torus(Math.sqrt(Math.max(0, 1 - (y / 1.9) ** 2)) * 1.44, 0.045, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], c: INK }, 20, 4); g.cyl(0.55, 0.55, 0.3, { p: [0, 1.45, 0], c: INK }, 14).cyl(0.55, 0.55, 0.3, { p: [0, -1.45, 0], c: INK }, 14); for (const z of [-1, 1]) { g.cut([[-0.36, 0.5], [0, 0.1], [0.36, 0.5], [0.55, 0.32], [0.18, -0.06], [0.55, -0.44], [0.36, -0.62], [0, -0.24], [-0.36, -0.62], [-0.55, -0.44], [-0.18, -0.06], [-0.55, 0.32]], { p: [0, 0.06, z * 1.46], c: GOLD }); } g.tube([[0, 1.6, 0], [0.1, 2, 0], [0.35, 2.25, 0]], 0.05, { c: CREAM }, 5, 5).add(blob(0.2, 4, 0.5, 0), { p: [0.38, 2.32, 0], c: GOLD, glow: 1 }); return g.build(); },
  target: () => new Geo().add(new THREE.RingGeometry(0.82, 1, 32), { c: RED, glow: 1, r: [-Math.PI / 2, 0, 0], id: 0.7 }).add(new THREE.RingGeometry(0.0, 0.26, 20), { c: RED, glow: 1, r: [-Math.PI / 2, 0, 0], id: 0.6 }).build(),
  fan: () => { const g = new Geo(), a0 = -1.25, pts = [[0, -0.2]]; for (let i = 0; i <= 16; i++) { const a = a0 + i / 16 * 2.5; pts.push([Math.sin(a) * 4.6, Math.cos(a) * 4.6 + (i % 2) * 0.16]); } g.cut(pts, { depth: 0.18, c: CREAM, p: [0, 0, -0.09] }); for (let i = 0; i <= 8; i++) { const a = a0 + i / 8 * 2.5; g.box(0.14, 4.7, 0.3, { p: [Math.sin(a) * 2.3, Math.cos(a) * 2.3, 0], r: [0, 0, -a], c: INK }); } for (const z of [-0.14, 0.14]) { g.cut(circ(1.25, 26), { p: [0, 3, z], c: RED }); for (let i = 0; i < 3; i++) g.cut([[-0.9, 0], [0, 0.3], [0.9, 0], [0, 0.12]], { p: [(i - 1) * 1.9, 1.9 + (i % 2) * 0.5, z], c: WATER }); } g.ball(0.34, { p: [0, -0.1, 0], c: GOLD }, 10, 8); return g.build(); },
  fanBase: () => new Geo().cyl(0.5, 0.35, 3.4, { p: [0, 1.2, 0], c: RED }, 10).cyl(1.1, 1.3, 0.9, { p: [0, -0.2, 0], c: INK }, 12).build(),
  cat: () => { const g = new Geo(); g.ball(2.1, { p: [0, 2, 0], s: [1, 1.08, 0.92], c: 0xfffaf0 }, 20, 14).ball(1.75, { p: [0, 5.1, 0], s: [1.08, 0.9, 0.95], c: 0xfffaf0 }, 20, 14); for (const s of [-1, 1]) { g.cone(0.62, 1.2, { p: [s * 1.12, 6.55, 0], r: [0, 0, -s * 0.35], c: s > 0 ? 0xf08a24 : INK }, 5).cone(0.34, 0.75, { p: [s * 1.09, 6.45, -0.28], r: [0, 0, -s * 0.35], c: SAKURA }, 5).ball(0.75, { p: [s * 1.15, 0.45, -1.35], s: [1, 0.72, 1.2], c: 0xfffaf0 }, 12, 8); g.torus(0.36, 0.075, { p: [s * 0.68, 5.35, -1.6], r: [0.1, 0, 0], c: INK }, 12, 5, Math.PI); for (let i = -1; i <= 1; i++) g.box(0.95, 0.05, 0.05, { p: [s * 1.45, 4.75 + i * 0.17, -1.25], r: [0, s * 0.5, s * i * 0.18], c: INK }); } g.ball(0.13, { p: [0, 5.0, -1.72], c: SAKURA }, 8, 6).tube([[-0.42, 4.72, -1.62], [-0.2, 4.6, -1.7], [0, 4.76, -1.74], [0.2, 4.6, -1.7], [0.42, 4.72, -1.62]], 0.05, { c: INK }, 5, 12); g.add(blob(0.9, 8, 0.4, 1, 0.5), { p: [1, 6, 0.4], c: 0xf08a24 }); g.torus(1.5, 0.2, { p: [0, 3.75, 0], r: [Math.PI / 2, 0, 0], c: RED }, 22, 7).ball(0.42, { p: [0, 3.45, -1.55], c: GOLD }, 12, 9).cut(circ(0.75, 20, 1.15), { p: [0.55, 1.75, -2.0], r: [0.1, 0, -0.25], depth: 0.16, c: GOLD }); g.tube([[-0.05, 1.3, 1.6], [0.2, 0.6, 2.6], [1.2, 1.1, 3]], 0.4, { c: 0xfffaf0, cap: 0.3 }, 9, 10); return g.build(); },
  catArm: () => new Geo().tube([[0, 0, 0], [0.55, 1.1, -0.3], [0.5, 2.35, -0.6]], (t) => 0.62 - t * 0.12, { c: 0xfffaf0, cap: 0.2 }, 11, 10).ball(0.62, { p: [0.5, 2.45, -0.65], c: 0xfffaf0 }, 12, 9).torus(0.52, 0.13, { p: [0.52, 1.7, -0.45], r: [1.3, 0, 0], c: RED }, 14, 6).build(),
  rice: () => new Geo().cut([[-0.85, -0.6], [0.85, -0.6], [1.0, -0.2], [0.25, 0.95], [-0.25, 0.95], [-1.0, -0.2]], { round: 24, depth: 0.7, p: [0, 0, -0.35], c: 0xfffaf0 }).box(0.75, 0.62, 0.76, { p: [0, -0.42, 0], c: INK }).build(),
  splat: () => { const p = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, r = 1.75 + Math.sin(a * 5) * 0.4 + Math.sin(a * 3 + 1) * 0.3; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return new Geo().cut(p, { r: [-Math.PI / 2, 0, 0], c: 0xfffaf0 }).cut(circ(0.5), { r: [-Math.PI / 2, 0, 0], p: [0.4, 0.02, 0.2], c: 0xe4dccb }).build(); },
  jar: () => { const g = new Geo(); g.lathe([[0.45, 0], [0.95, 0.4], [1.12, 1.0], [0.9, 1.6], [0.5, 1.85], [0.55, 2.05]], { c: 0x6a4f9a, g: 0x9b82c9 }, 18).cyl(0.62, 0.55, 0.35, { p: [0, 2.15, 0], c: CREAM }, 14).torus(0.56, 0.08, { p: [0, 1.98, 0], r: [Math.PI / 2, 0, 0], c: RED }, 16, 5); const sp = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = t * TAU * 1.6, r = 0.62 * (1 - t * 0.85); const x = Math.cos(a) * r, y = 1.02 + Math.sin(a) * r; sp.push([x, y]); } for (const s of [-1, 1]) g.tube(sp.map(([x, y]) => [x, y, s * (Math.sqrt(Math.max(0, 1.24 - x * x)) + 0.02)]), 0.075, { c: GOLD }, 5, 30); return g.build(); },
  daikon: () => { const g = new Geo(); g.tube([[-1.9, 0.12, 0.1], [-0.8, 0.45, 0], [0.4, 0.52, 0], [1.3, 0.5, 0]], (t) => 0.06 + Math.sin(Math.min(1, t * 1.15) * 1.62) * 0.46, { c: 0xfffaf0, paint: (x) => (x > 0.75 ? { c: 0xc9dba0, id: 0.6 } : null) }, 12, 18).ball(0.48, { p: [1.28, 0.5, 0], s: [0.45, 1, 1], c: 0xc9dba0 }, 10, 8); for (let i = -2; i <= 2; i++) g.cut([[0, 0], [0.5, 0.28], [1.4, 0.16], [1.7, 0], [1.4, -0.16], [0.5, -0.28]], { p: [1.35, 0.55, i * 0.12], r: [i * 0.5 + 0.8, i * 0.42, 0.35 + Math.abs(i) * -0.1], c: i % 2 ? 0x7fa670 : 0x4f8468 }); for (const x of [-0.9, -0.2, 0.4]) g.torus(0.46, 0.02, { p: [x, 0.48, 0], r: [0, Math.PI / 2, 0], c: 0xd8cbb0 }, 14, 4); return g.build(); },
  umbrella: () => { const g = new Geo(); g.cyl(0.07, 0.07, 3.6, { p: [0, 1.6, 0], c: INK }, 6); for (let i = 0; i < 16; i++) { g.add(new THREE.ConeGeometry(2.35, 1.05, 1, 1, true, i / 16 * TAU, TAU / 16), { p: [0, 3.35, 0], c: i % 4 === 1 ? CREAM : RED, id: 0.2 + (i % 2) * 0.12 }); } g.torus(1.5, 0.05, { p: [0, 3.27, 0], r: [Math.PI / 2, 0, 0], c: CREAM }, 24, 4).cone(0.22, 0.45, { p: [0, 4.0, 0], c: INK }, 8); return g.build(); },
  sumo: () => { const g = new Geo(), S = 0xffcfa0; g.ball(1.7, { p: [0, 2.0, 0], s: [1.12, 0.96, 0.98], c: S }, 20, 14).ball(1.15, { p: [0, 3.35, 0.1], s: [1.3, 0.72, 0.85], c: S }, 16, 10).ball(0.75, { p: [0, 4.35, -0.12], c: S }, 14, 10).ball(0.72, { p: [0, 4.6, 0.02], s: [1, 0.75, 1], c: INK }, 12, 8).ball(0.26, { p: [0, 5.2, 0.05], s: [1, 0.7, 1.5], c: INK }, 8, 6).torus(1.72, 0.3, { p: [0, 1.35, 0], r: [Math.PI / 2, 0, 0], s: [1.05, 0.95, 1], c: RED }, 22, 8).box(1.0, 1.15, 0.3, { p: [0, 0.75, -1.65], c: RED }); for (let i = -2; i <= 2; i++) g.box(0.1, 0.8, 0.1, { p: [i * 0.32, 0.6, -1.85], c: GOLD }); for (const s of [-1, 1]) { g.tube([[s * 0.8, 1.2, 0], [s * 1.5, 0.75, -0.2], [s * 1.45, 0.05, -0.2]], (t) => 0.72 - t * 0.25, { c: S }, 10, 7).ball(0.45, { p: [s * 1.45, 0.1, -0.4], s: [1, 0.55, 1.4], c: S }, 10, 6); g.ball(0.07, { p: [s * 0.27, 4.42, -0.83], c: INK }, 6, 5).box(0.34, 0.08, 0.08, { p: [s * 0.28, 4.62, -0.78], r: [0, 0, s * 0.35], c: INK }).ball(0.14, { p: [s * 0.4, 4.18, -0.72], s: [1, 0.7, 0.5], c: SAKURA }, 7, 5); } g.box(0.3, 0.07, 0.08, { p: [0, 4.05, -0.82], c: INK }); return g.build(); },
  sumoArm: (s) => new Geo().tube([[0, 0, 0], [s * 0.7, 0.05, -0.7], [s * 0.45, 0.35, -1.6]], (t) => 0.5 - t * 0.14, { c: 0xffcfa0 }, 9, 8).ball(0.42, { p: [s * 0.42, 0.42, -1.75], s: [1, 1.25, 0.5], c: 0xffcfa0 }, 10, 7).build(),
  shoji: (w, k) => { const g = new Geo(), h = 4.6, x = w; g.box(x * 2, h, 0.08, { p: [0, h / 2, 0], c: 0xfff6dc, glow: 1, id: 0.3 }); for (let i = 0; i <= 5; i++) g.box(0.13, h, 0.2, { p: [-x + i * x * 0.4, h / 2, 0], c: 0x6b3d33 }); for (let i = 0; i <= 5; i++) g.box(x * 2, 0.13, 0.2, { p: [0, i * h / 5, 0], c: 0x6b3d33 }); g.box(x * 2 + 0.3, 0.35, 0.35, { p: [0, h, 0], c: [RED, WATER, GOLD][k] }); const m = [circ(0.85), [[0, 1], [0.95, -0.7], [-0.95, -0.7]], [[-0.75, -0.75], [0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]]][k]; for (const z of [-0.13, 0.13]) g.cut(m, { p: [0, h * 0.52, z], c: [RED, WATER, GOLD][k] }); return g.build(); },
  koinobori: () => { const g = new Geo(); g.add(new THREE.CylinderGeometry(2.7, 1.9, 9, 22, 14, true), { r: [-Math.PI / 2, 0, 0], p: [0, 2.8, 3], c: WATER, paint: (x, y) => { const row = Math.floor((y + 4.5) / 1.1); return y > 3.3 ? { c: CREAM, id: 0.7 } : row % 2 ? { c: 0x2c6f9a, id: 0.4 + (row % 3) * 0.05 } : { c: WATER, id: 0.25 }; } }); g.torus(2.72, 0.24, { p: [0, 2.8, -1.5], c: RED }, 26, 8); for (const s of [-1, 1]) g.ball(0.75, { p: [s * 2.35, 3.8, -0.45], s: [0.5, 1, 1], c: 0xfffaf0 }, 12, 9).ball(0.36, { p: [s * 2.68, 3.85, -0.55], s: [0.5, 1, 1], c: INK }, 9, 7).cut([[0, 0], [1.6, 0.8], [1.9, -0.4], [0.2, -0.8]].map(([a, b]) => [a * s, b]), { p: [s * 2.2, 2.6, 2], r: [0, s * -0.8, 0], depth: 0.08, c: GOLD }).cyl(0.16, 0.16, 7.4, { p: [s * 3.2, 2.6, -1.5], c: INK }, 7).ball(0.3, { p: [s * 3.2, 6.4, -1.5], c: GOLD }, 9, 7); g.box(6.6, 0.2, 0.2, { p: [0, 5.9, -1.5], c: INK }); return g.build(); },
  pin: () => { const g = new Geo(); g.lathe([[0.62, 0], [0.7, 0.3], [0.62, 1.2], [0.4, 1.62]], { c: RED, id: 0.3 }, 14).ball(0.56, { p: [0, 2.1, 0], c: 0xffe0b8 }, 14, 10).ball(0.58, { p: [0, 2.2, 0.06], s: [1, 0.92, 1], c: INK }, 14, 9).ball(0.5, { p: [0, 2.05, -0.12], s: [0.98, 0.9, 1], c: 0xffe0b8 }, 12, 9); g.torus(0.66, 0.06, { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0], c: GOLD }, 16, 5).torus(0.62, 0.05, { p: [0, 1.05, 0], r: [Math.PI / 2, 0, 0], c: CREAM }, 16, 5); for (const s of [-1, 1]) g.box(0.15, 0.04, 0.05, { p: [s * 0.19, 2.12, -0.59], c: INK }); g.ball(0.06, { p: [0, 1.9, -0.6], c: RED }, 6, 5); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.cut(circ(0.1, 8), { p: [Math.cos(a) * 0.15, 0.8 + Math.sin(a) * 0.15, -0.72], c: GOLD }); } return g.build(); },
  rocket: () => { const g = new Geo(); g.cyl(0.3, 0.3, 1.3, { r: [Math.PI / 2, 0, 0], c: RED }, 12).cone(0.4, 0.75, { p: [0, 0, -1.0], r: [-Math.PI / 2, 0, 0], c: GOLD }, 12).cyl(0.32, 0.32, 0.2, { p: [0, 0, 0.2], r: [Math.PI / 2, 0, 0], c: CREAM }, 12).cyl(0.05, 0.05, 3, { p: [0, -0.3, 1.2], r: [Math.PI / 2, 0, 0], c: 0xc99a55 }, 5); return g.build(); },
  mochi: () => { const g = new Geo(); g.add(blob(1.35, 2, 0.2, 2, 0.55), { p: [0, 0.55, 0], c: 0xfffaf0 }).add(blob(0.9, 5, 0.2, 2, 0.6), { p: [0, 1.25, 0], c: 0xfffaf0 }).ball(0.34, { p: [0, 1.85, 0], c: 0xf08a24 }, 10, 7).cut([[0, 0], [0.5, 0.18], [0.75, 0], [0.4, -0.14]], { p: [0.05, 2.08, 0], r: [-0.8, 0, 0.3], c: 0x4f8468 }); for (const s of [-1, 1]) for (const z of [-1, 1]) g.ball(0.09, { p: [s * 0.4, 0.75, z * 1.24], c: INK }, 6, 5); return g.build(); },
  fire: () => { const g = new Geo(); g.lathe([[0, 0], [0.75, 0.35], [0.85, 0.9], [0.5, 1.7], [0.12, 2.6], [0, 2.9]], { c: WATER, glow: 1 }, 14).lathe([[0, 0], [0.45, 0.3], [0.48, 0.7], [0.2, 1.4], [0, 1.8]], { p: [0, 0.15, -0.55], c: CREAM, glow: 1 }, 10); for (const s of [-1, 1]) g.ball(0.11, { p: [s * 0.24, 0.85, -0.98], c: INK }, 6, 5); return g.build(); },
  enso: () => { const g = new Geo(); for (const [a, r] of [[0, 0], [1.05, 1], [2.1, 2]]) g.add(new THREE.TorusGeometry(2.7, 0.13, 6, 44, 5.4), { r: [0, a, r], c: r === 1 ? CREAM : WATER, glow: 1, id: 0.2 + r * 0.2 }); return g.build(); },
  cloud: () => { const g = new Geo(); [[0, 0, 0, 1.7], [1.7, -0.2, 0.3, 1.2], [-1.7, -0.15, 0.2, 1.3], [0.6, -0.1, 1.3, 1.2], [-0.7, 0, -1.2, 1.2]].forEach(([x, y, z, r], i) => g.ball(r, { p: [x, y, z], s: [1, 0.72, 1], c: 0xfffaf0, id: 0.2 + i * 0.12 }, 14, 10)); return g.build(); },
  flame: () => { const g = new Geo(); g.cone(1.15, 6, { r: [Math.PI / 2, 0, 0], p: [0, 0, -3], c: 0xf08a24, glow: 1 }, 12).cone(0.7, 7.4, { r: [Math.PI / 2, 0, 0], p: [0, 0, -3.8], c: GOLD, glow: 1 }, 10); return g.build(); },
  // giant frog, facing away from you: its striped rump is the ramp and it looks back over its shoulder
  frog: () => {
    const g = new Geo(), GR = 0x4f9a3e, GL = 0x8cc850, DK = 0x357536, BE = 0xf6e7b0;
    g.ball(2.2, { p: [0, 1.7, 0], s: [1.12, 0.72, 1.15], c: DK, g: GL, gp: 0.8 }, 26, 18).ball(1.75, { p: [0, 1.2, -0.5], s: [1.1, 0.7, 1.05], c: BE }, 20, 12).ball(1.5, { p: [0, 2.72, -1.6], s: [1.22, 0.72, 0.95], c: GR, g: GL }, 24, 16);
    g.add(new THREE.CylinderGeometry(1.15, 1.35, 0.24, 28).scale(1, 1, 1.6), { p: [0, 1.98, 2.0], r: [0.43, 0, 0], c: RED }).torus(1.24, 0.09, { p: [0, 2.09, 1.95], r: [0.43 - Math.PI / 2, 0, 0], s: [0.96, 1.52, 1], c: GOLD }, 30, 6);
    for (let i = 0; i < 3; i++) g.cut([[-0.8, 0], [0, 0.55], [0.8, 0], [0.8, 0.35], [0, 0.9], [-0.8, 0.35]], { p: [0, 1.57 + i * 0.34, 3.05 - i * 0.75], r: [-1.14, 0, 0], depth: 0.05, c: i === 1 ? CREAM : GOLD, glow: 1 });
    for (const s of [-1, 1]) {
      g.ball(1.05, { p: [s * 1.25, 4.0, -1.5], c: GR, g: GL }, 18, 13).ball(0.84, { p: [s * 1.3, 4.16, -0.92], c: 0xfffaf0 }, 18, 13).ball(0.44, { p: [s * 1.22, 4.18, -0.2], s: [1, 1.2, 0.6], c: INK }, 13, 10).ball(0.14, { p: [s * 1.22 + 0.16, 4.42, 0.02], c: 0xffffff, glow: 1 }, 7, 6);
      g.add(new THREE.SphereGeometry(0.93, 18, 8, 0, TAU, 0, 1.15), { p: [s * 1.3, 4.17, -0.94], r: [0.35, 0, -s * 0.12], c: DK, g: GR });
      g.ball(1.2, { p: [s * 2.1, 1.15, 0.9], s: [0.72, 0.95, 1.25], c: DK, g: GR }, 16, 11).ball(0.55, { p: [s * 2.5, 0.28, 0.25], s: [1, 0.45, 1.6], c: GR }, 12, 8); for (const k of [-1, 0, 1]) g.ball(0.24, { p: [s * (2.5 + k * 0.34), 0.2, 1.15], c: GL }, 9, 7);
      g.tube([[s * 1.4, 1.7, -1.4], [s * 2.15, 1.0, -1.7], [s * 1.95, 0.25, -2.15]], (t) => 0.42 - t * 0.12, { c: GR }, 11, 10).ball(0.42, { p: [s * 1.95, 0.2, -2.3], s: [1.2, 0.45, 1.1], c: GR }, 11, 7); for (const k of [-1, 0, 1]) g.ball(0.2, { p: [s * 1.95 + k * 0.34, 0.16, -2.72], c: GL }, 8, 6);
      for (const [x, y, z, r] of [[1.55, 2.8, 0.1, 0.36], [0.95, 3.1, -0.3, 0.22], [2.05, 2.2, -0.5, 0.28], [1.75, 2.35, 0.75, 0.2]]) g.ball(r, { p: [s * x, y, z], s: [1, 0.4, 1], c: DK }, 10, 7);
      g.ball(0.3, { p: [s * 1.35, 2.75, -2.62], s: [1, 0.6, 0.5], c: SAKURA }, 9, 6);
    }
    g.tube([[-1.5, 2.55, -2.6], [-0.7, 2.28, -3.0], [0, 2.38, -3.1], [0.7, 2.28, -3.0], [1.5, 2.55, -2.6]], 0.08, { c: INK }, 6, 18).ball(0.26, { p: [0, 1.55, -2.3], c: GOLD }, 10, 8).torus(1.62, 0.17, { p: [0, 1.9, -1.55], r: [Math.PI / 2 - 0.25, 0, 0], c: RED }, 26, 7); return g.build();
  },
  cheek: () => new Geo().ball(0.95, { s: [1, 0.9, 1], c: 0xfff1c9 }, 14, 10).build(),
  // the kettle's faces: asleep, angry
  eyesShut: () => { const g = new Geo(); for (const s of [-1, 1]) g.torus(0.34, 0.08, { p: [s * 0.7, 0, 0], r: [0, 0, Math.PI], c: CREAM }, 12, 5, Math.PI); return g.build(); },
  eyesOpen: () => { const g = new Geo(); for (const s of [-1, 1]) g.ball(0.46, { p: [s * 0.7, 0, -0.1], s: [1, 1, 0.5], c: 0xfffaf0 }, 12, 9).ball(0.2, { p: [s * 0.7, 0, 0.14], s: [1, 1, 0.5], c: INK }, 8, 6); g.torus(0.3, 0.09, { p: [0, -0.7, 0.1], c: CREAM }, 14, 6); return g.build(); },
  hotRing: () => new Geo().add(new THREE.RingGeometry(2.7, 3.3, 28), { c: GOLD, glow: 1, r: [-Math.PI / 2, 0, 0], id: 0.7 }).build(),
  zed: () => new Geo().box(1.0, 0.24, 0.12, { p: [0, 0.5, 0], c: INK }).box(1.25, 0.24, 0.12, { r: [0, 0, 0.76], c: INK }).box(1.0, 0.24, 0.12, { p: [0, -0.5, 0], c: INK }).build(),
  // river imp holding up a parcel: run into it and your gift changes
  kappa: () => {
    const g = new Geo(), GR = 0x4fae8c, GD = 0x2f7f6c, SH = 0x7a5232, BE = 0xf6e7b0;
    g.ball(1.15, { p: [0, 1.35, 0], s: [1.05, 1.15, 0.9], c: GD, g: GR }, 20, 14).ball(1.28, { p: [0, 1.5, -0.42], s: [1.04, 1.12, 0.66], c: 0x54341f, g: SH }, 18, 12).torus(1.27, 0.13, { p: [0, 1.5, -0.3], s: [1.02, 1.1, 1], c: 0xe0b060 }, 26, 7);
    for (const [x, y] of [[0, 1.5], [0.55, 1.95], [-0.55, 1.95], [0.55, 1.0], [-0.55, 1.0], [0, 2.4], [0, 0.65]]) g.add(new THREE.CylinderGeometry(0.2, 0.33, 0.14, 6), { p: [x, y, -1.2 + Math.hypot(x, y - 1.5) * 0.2], r: [-Math.PI / 2, 0, 0], c: 0x9a6a3e });
    g.ball(0.8, { p: [0, 1.25, 0.58], s: [1, 1.15, 0.5], c: BE }, 16, 11); for (let i = 0; i < 3; i++) g.torus(0.62 - i * 0.05, 0.03, { p: [0, 0.9 + i * 0.35, 0.72], s: [1, 0.3, 0.5], c: 0xd8c080 }, 16, 4, Math.PI);
    g.ball(1.08, { p: [0, 3.0, 0.1], s: [1.14, 0.95, 1], c: 0x3f9a7c, g: 0x6cc8a4 }, 22, 15).ball(0.62, { p: [0, 2.68, 1.02], s: [1.25, 0.42, 0.85], c: 0xffc04a }, 16, 9).ball(0.5, { p: [0, 2.47, 0.98], s: [1.15, 0.36, 0.8], c: 0xd98a24 }, 14, 8);
    g.lathe([[0.001, 0], [0.62, 0.02], [0.86, 0.2], [0.78, 0.24], [0.56, 0.12], [0.001, 0.1]], { p: [0, 3.86, 0], c: CREAM }, 22).cyl(0.66, 0.66, 0.03, { p: [0, 4.03, 0], c: 0x6fd0e0, glow: 1 }, 20);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, w = 1 + (i % 2) * 0.12; g.cut([[-0.2, 0], [0.2, 0], [0.13, -0.42], [0, -0.72], [-0.13, -0.42]], { p: [Math.sin(a) * 0.74, 3.95, Math.cos(a) * 0.74], r: [-0.75 * w, a, 0], order: 'YXZ', depth: 0.07, c: i % 2 ? 0x23303a : 0x34454e }); }
    for (const s of [-1, 1]) {
      g.ball(0.34, { p: [s * 0.46, 3.2, 0.9], c: 0xfffaf0 }, 14, 10).ball(0.18, { p: [s * 0.42, 3.2, 1.16], s: [1, 1.15, 0.6], c: INK }, 10, 8).ball(0.06, { p: [s * 0.42 + 0.07, 3.3, 1.28], c: 0xffffff, glow: 1 }, 6, 5).ball(0.2, { p: [s * 0.82, 2.72, 0.78], s: [1, 0.6, 0.5], c: SAKURA }, 9, 6);
      g.tube([[s * 0.85, 2.05, 0.1], [s * 1.55, 2.35, 0.32], [s * 1.75, 3.2, 0.34], [s * 1.35, 4.25, 0.24]], (t) => 0.3 - t * 0.07, { c: GR }, 10, 14).ball(0.32, { p: [s * 1.3, 4.36, 0.24], s: [1.2, 0.7, 1.1], c: 0x6cc8a4 }, 10, 8);
      g.tube([[s * 0.5, 0.75, 0.1], [s * 0.72, 0.35, 0.2], [s * 0.72, 0.1, 0.3]], 0.3, { c: GR }, 9, 6).ball(0.42, { p: [s * 0.76, 0.1, 0.5], s: [1.1, 0.36, 1.35], c: 0xe0a030 }, 12, 7);
    }
    return g.build();
  },
  chev: () => new Geo().cut([[0, 1.1], [1.0, 0], [0.55, 0], [0, 0.6], [-0.55, 0], [-1.0, 0]], { depth: 0.12, c: RED, glow: 1 }).build(),
};
// Shield: a thin rim round the back and sides, open in front.
const shieldMat = () => once.shieldMat || (once.shieldMat = glowMat(0x9fe4ff, 0.25));
function shieldGeo() { const band = new THREE.CylinderGeometry(2.7, 2.7, 0.8, 32, 1, true, -Math.PI * 0.62, Math.PI * 1.24), top = new THREE.TorusGeometry(2.7, 0.07, 5, 40, Math.PI * 1.24).rotateX(Math.PI / 2).rotateY(Math.PI * 0.12).translate(0, 0.42, 0), parts = [band.toNonIndexed(), top.toNonIndexed(), top.toNonIndexed(), top.toNonIndexed()]; parts[2].translate(0, -0.84, 0); const pos = []; for (const g of parts) pos.push(...g.attributes.position.array); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; }
function waveGeo(w) { // the great wave: hollow face, clawed foam
  const g = new Geo(), n = 16, prof = [[-4.5, 0], [-3, 0.9], [-1.4, 3.0], [-0.5, 4.9], [0.7, 6.0], [2.2, 6.1], [3.2, 5.2], [2.5, 5.5], [1.4, 5.2], [0.6, 3.9], [0.3, 2.2], [0.8, 0.7], [1.8, 0]];
  const pos = [], idx = []; for (let j = 0; j <= n; j++) { const x = (j / n * 2 - 1) * w, k = 0.82 + 0.18 * Math.sin(j * 1.7) + 0.1 * Math.sin(j * 0.6 + 1); for (const [z, y] of prof) pos.push(x, y * k, -z); } const m = prof.length; for (let j = 0; j < n; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; idx.push(a, a + 1, a + m, a + m, a + 1, a + m + 1); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); g.add(q, { c: 0x2c6f9a, paint: (x, y, z) => { const s = Math.sin(y * 3.2 + Math.sin(x * 0.7)); return y > 4.7 ? { c: CREAM, id: 0.8 } : s > 0.35 ? { c: 0x9fd0d8, id: 0.55 } : { c: s < -0.5 ? 0x23507f : WATER, id: 0.35 }; } });
  for (let j = 0; j <= n * 2; j++) { const x = (j / n - 1) * w, r = 0.35 + hash(j, 3) * 0.45; g.ball(r, { p: [x, 5.0 + hash(j, 1) * 0.9, -3.0 - hash(j, 2) * 0.8], c: 0xfffaf0 }, 7, 5).tube([[x, 5.2, -3], [x + 0.2, 4.5, -3.8], [x, 3.8, -3.7]], (t) => 0.22 * (1.1 - t), { c: CREAM }, 5, 4); } return g.build();
}

export class Stage {
  constructor(sim, scene, world) {
    Object.assign(this, { sim, scene, world }); this.track = sim.track; this.root = new THREE.Group(); scene.add(this.root); this.base = printMat({ gloss: 0.5 }); this.o = {}; this.m4 = new THREE.Matrix4(); this.v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; this.t = 0; this.q = new THREE.Quaternion();
    this.fx = new Particles(this.root); this.pool = {}; this.po = {}; this.pz = {}; this.eu = new THREE.Euler(); this.tmp = new THREE.Object3D(); this.own = [bubbleMat()];
    this.racers = sim.r.map((r) => { const m = new RacerModel(r.char); m.wear?.({ bumper: r.bumper, paint: r.paint }); m.root.matrixAutoUpdate = false; this.root.add(m.root); const sh = new Shadow(this.root, this.track); const rib = [0, 1].map(() => new Ribbon(this.root, r.char.id === 'crane' ? 0.24 : 0.3, 18)); const mk = (k) => { const q = new THREE.Mesh(G(k, M[k]), this.base); q.visible = false; m.root.add(q); return q; }; const enso = new THREE.Mesh(G('shield', shieldGeo), shieldMat()); enso.visible = false; m.root.add(enso); const cloud = mk('cloud'), flame = mk('flame'); enso.position.y = 2; const chev = mk('chev'); chev.position.y = 6; const bub = new THREE.Mesh(G('bubble', () => new THREE.SphereGeometry(3.3, 20, 14)), this.own[0]); bub.position.y = 1.9; bub.visible = false; m.root.add(bub); const fm = flameMat(); this.own.push(fm); const jets = [-1, 1].map((s) => { const q = new THREE.Mesh(G('jet', flameGeo), fm); q.position.set(s * 1.45, 0.75, 1.15); q.visible = false; m.lean.add(q); return q; }); return { r, m, sh, rib, enso, cloud, flame, chev, bub, fm, jets, tier: 0, boost: 0, flash: 0, told: false, surf: 0, up: [0, 1, 0], fw: [0, 0, 1], rt: [1, 0, 0], at: { x: 0, y: 0, z: 0 }, tip: new THREE.Vector3(), em: 0, rd: r.d, rx: r.x, rh: r.h }; });
    const pads = new THREE.Mesh(padGeo(this.track, sim.pads), padMat()); pads.receiveShadow = true; pads.userData.noCast = true; this.own.push(pads.material); this.root.add(pads); const inst = (k, n) => { const m = new THREE.InstancedMesh(G(k, () => road[k]().near), propMat.many, Math.max(1, n)); m.count = n; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(m); return m; };
    this.giftM = inst('gift', sim.gifts.length); this.coinM = inst('coin', sim.coins.length); this.giftS = sim.gifts.map(() => 1);
    this.hz = sim.hazards.map((h) => this.hazard(h)); this.ob = sim.objects.map((o) => this.object(o));
    this.ghost = null; this.show = new Show(this, G('gift', () => road.gift().near), propMat.many); this.cq = new ConquerLook(this); this.focus = sim.r[0];
  }
  mesh(k, f = M[k], key = k) { const m = new THREE.Mesh(f ? G(key, f) : G(key, () => road[k]().near), f && k !== 'bellFrame' ? this.base : propMat.one); this.root.add(m); return m; }
  put(m, s, x, h, yaw = 0, sc = 1, pitch = 0, roll = 0) {
    const o = this.track.at(s, x, h, this.o), M4 = this.m4.makeBasis(this.v[0].set(o.rx, o.ry, o.rz), this.v[1].set(o.ux, o.uy, o.uz), this.v[2].set(-o.tx, -o.ty, -o.tz)); m.position.set(o.x, o.y, o.z); m.quaternion.setFromRotationMatrix(M4); if (yaw || pitch || roll) m.quaternion.multiply(this.q.setFromEuler(this.eu.set(pitch, yaw, roll, 'YXZ'))); m.scale.setScalar(sc); return o;
  }
  hazard(h) {
    const w = this.track.val('w', h.s ?? h.s0), g = {};
    switch (h.type) {
      case 'lantern': g.m = this.mesh('lantern'); g.t = this.mesh('target'); g.t.position.y = 0; break;
      case 'bell': g.f = this.mesh('bellFrame', () => road.bellFrame(w).near, 'bf' + w.toFixed(1)); this.put(g.f, h.s, 0, 0); g.m = this.mesh('bell'); g.sh = new Shadow(this.root, this.track, 1.7, 1.7); break;
      case 'fan': g.b = this.mesh('fanBase'); this.put(g.b, h.s, h.side * (w + 2.6), 0); g.m = this.mesh('fan'); break;
      case 'cat': g.m = this.mesh('cat'); this.put(g.m, h.s, h.side * (w + 6), 0, h.side * 0.9 + (h.side > 0 ? Math.PI * 0 : 0)); g.m.rotateY(Math.PI * 0 + h.side * 0.75); g.a = this.mesh('catArm'); g.rice = [0, 1, 2, 3].map(() => this.mesh('rice')); g.spl = [0, 1, 2, 3].map(() => this.mesh('splat')); g.tg = this.mesh('target'); break;
      case 'whirl': { const n = 150, q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.28, 0, 0, 0, 0.17, 0, 0.32, 0, 0, 0, -0.17, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i / n), 1)); q.instanceCount = n; g.m = new THREE.Mesh(q, customMat('attribute float aI; varying vec3 vC,vW; varying float vI; uniform float uTime; void main(){ float h=fract(aI*7.3+uTime*.35); float r=.5+h*h*3.4; float a=aI*41.+uTime*(9.-h*4.); vec3 p=vec3(cos(a)*r,h*8.5,sin(a)*r); float s=a*1.7; mat2 m=mat2(cos(s),-sin(s),sin(s),cos(s)); vec3 q=position*1.5; q.xy=m*q.xy; q.xz=m*q.xz; vC=mix(vec3(1.,.584,.682),vec3(1.,.945,.79),step(.66,fract(aI*13.7))); vI=fract(aI*17.); vec4 w=modelMatrix*vec4(p+q,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', '#COMMON\nvarying vec3 vC,vW; varying float vI; void main(){ gl_FragColor=vec4(haze(vC*uGrade,vW),.05+vI*.9); }')); g.m.frustumCulled = false; this.root.add(g.m); g.sh = new Shadow(this.root, this.track, 2, 2); break; }
      case 'daruma': g.m = this.mesh('daruma'); g.sh = new Shadow(this.root, this.track, 2.1, 2.1); break;
    } return g;
  }
  object(o) {
    const g = {}, w = this.track.val('w', o.s);
    switch (o.type) {
      case 'shoji': g.m = this.mesh('shoji', () => M.shoji(w * 0.3, o.door), 'sh' + o.door + w.toFixed(1)); break;
      case 'pins': g.m = this.mesh('pin'); break;
      case 'frog': g.m = this.mesh('frog'); g.cheeks = [-1, 1].map((s) => { const q = new THREE.Mesh(G('cheek', M.cheek), this.base); q.position.set(s * 1.75, 2.35, -1.7); g.m.add(q); return q; }); g.tg = this.mesh('target'); g.sh = new Shadow(this.root, this.track, 4.4, 4.6); break;
      case 'kettle': g.m = this.mesh('kettle'); g.parts = ['lid', 'eyesShut', 'eyesOpen'].map((k) => { const q = new THREE.Mesh(G(k, M[k] || (() => road[k]().near)), M[k] ? this.base : propMat.one); g.m.add(q); return q; }); g.parts[1].position.set(0, 1.85, 2.02); g.parts[2].position.set(0, 1.9, 2.0); g.tg = this.mesh('hotRing'); break;
      case 'whale': g.m = this.mesh('whale'); g.z = [0, 1, 2].map(() => this.mesh('zed')); g.sh = new Shadow(this.root, this.track, 4, 7.5); break;
      case 'kappa': { g.m = this.mesh('kappa'); const p = new THREE.Mesh(G('gift', () => road.gift().near), propMat.one); p.position.set(0, 5.05, 0.2); p.scale.set(1.62, 0.95, 0.95); g.m.add(p); break; }
      case 'sumo': g.m = this.mesh('sumo'); g.arms = [-1, 1].map((s) => { const a = new THREE.Mesh(G('sumoArm' + s, () => M.sumoArm(s)), this.base); a.position.set(s * 1.2, 3.35, -0.2); g.m.add(a); return a; }); break;
      default: g.m = this.mesh(o.type);
    } g.k = 1; return g;
  }
  use(k, i, f, key) { const p = (this.pool[key || k] ||= []); while (p.length <= i) p.push(this.mesh(k, f, key)); p[i].visible = true; return p[i]; }

  // World position of a racer (interpolated), written to v.
  posOf(R, h, v) { const o = this.track.at(R.rd, R.rx, R.rh + h, this.o); return v.set(o.x, o.y, o.z); }
  update(dt, a, focus) {
    this.t += dt; const { sim, track, fx } = this, t = sim.t - (1 - a) / 120, T = this.t, L = sim.L, near = (s) => mod(s - focus.d + L / 2, L) - L / 2;
    this.world.tick?.(t, dt, focus.lap || 0);
    for (const R of this.racers) {
      const r = R.r; R.rd = lerp(r.pd ?? r.d, r.d, a); R.rx = lerp(r.px ?? r.x, r.x, a); R.rh = lerp(r.ph ?? r.h, r.h, a); if (Math.abs(r.d - R.rd) > 4) R.rd = r.d;
      const dn = near(R.rd), vis = Math.abs(dn) < 420; R.m.root.visible = vis; R.m.root.userData.dim = dn > (TIER.q > 1 ? 60 : 24) || dn < -14; R.sh.m.visible = false; for (const q of R.rib) if (!vis) q.m.visible = false; if (!vis) continue;
      if (r.held) R.rh += 3.6; // the caught rival sits high on the horn, where everyone can see
      const o = track.at(R.rd, R.rx, R.rh, this.o); this.m4.makeBasis(this.v[0].set(o.rx, o.ry, o.rz), this.v[1].set(o.ux, o.uy, o.uz), this.v[2].set(-o.tx, -o.ty, -o.tz)); this.m4.setPosition(o.x, o.y, o.z); R.m.root.matrix.copy(this.m4); R.m.root.matrixWorldNeedsUpdate = true;
      const pos = R.pos = R.at, up = R.up, rt = R.rt, fw = R.fw; pos.x = o.x; pos.y = o.y; pos.z = o.z; up[0] = o.ux; up[1] = o.uy; up[2] = o.uz; rt[0] = o.rx; rt[1] = o.ry; rt[2] = o.rz; fw[0] = o.tx; fw[1] = o.ty; fw[2] = o.tz;
      this.world.wake?.(r.i, o.x, o.z, o.tx * r.v, o.tz * r.v); if (!R.told) { R.told = true; R.m.setPlayer?.(r === focus); }
      R.boost = r.turbo > 0 ? Math.max(R.boost, boostTier(r.turboKind)) : 0; if (R.flash > 0) R.flash -= dt;
      R.m.update(T, dt, r);
      R.m.fade.value = r.ghost > 0 ? 0.42 : r.fall > 0.9 ? 0.5 : (r.invuln > 0 || r.mercy > 0) && r.spin <= 0 && Math.sin(T * 30) > 0.3 ? 0.7 : 1; if (r.flat > 0) R.m.squash = 0.35; if (r !== focus) { const E = U.uEye.value, q = Math.hypot(E.x - o.x, E.y - o.y - 1.5, E.z - o.z); if (q < 9) R.m.fade.value = Math.min(R.m.fade.value, clamp((q - 3.6) / 5, 0.1, 1)); }
      const ti = R.m.tint; if (r.over > 0.3) ti.set(0.87, 0.19, 0.13, 0.25 + 0.2 * Math.sin(T * 18)); else if (r.toast > 0) ti.set(0.1, 0.07, 0.08, 0.55); else if (r.horn > 0) ti.set(1, 0.73, 0.2, 0.35 + 0.15 * Math.sin(T * 20)); else if (r.ghost > 0) ti.set(0.6, 0.85, 1, 0.5); else if (R.flash > 0) ti.set(1, 0.82, 0.25, Math.min(0.6, R.flash * 4)); else ti.w = 0;
      if (!r.air || r.h < 14) R.sh.set(R.rd, R.rx, Math.max(0, R.rh - r.g), r.scale);
      const blink = r.shield < 1.5 && Math.sin(T * 20) > 0; R.enso.visible = r.shield > 0; R.bub.visible = false; R.enso.visible = R.enso.visible && !blink; if (R.enso.visible) { const k = r.scale * (1 + Math.sin(T * 7) * 0.025); R.enso.rotation.y = Math.sin(T * 3) * 0.05; R.enso.scale.setScalar(k); R.bub.scale.set(k * (1 + Math.sin(T * 11) * 0.02), k * 0.9, k * 1.08); }
      const surf = sim.t < R.surf && r.fall <= 0; R.cloud.visible = surf || r.out || (r.fall > 0 && r.fall < 0.95); if (R.cloud.visible) R.cloud.position.y = -0.7;
      const jet = r.turbo > 0; if (jet) { const k = r.turboKind, c = k === 'pink' ? HOTPINK : k === 'gold' && R.chain > 1 ? 0xbfe4ff : k === 'gold' || k === 'sling' ? HOTGOLD : k === 'whale' || k === 'kettle' ? 0x8fd8ff : 0xff5a1e; R.fm.uniforms.uC.value.setHex(c, THREE.LinearSRGBColorSpace); } R.jets.forEach((q, i) => { q.visible = jet; if (jet) { const f = 0.85 + Math.sin(T * 47 + i * 2.3) * 0.15, out = Math.min(1, r.turbo * 4), [len, wide] = FLAME[R.boost - 1]; q.scale.set(out * f * wide, out * f * wide, out * len * (1.1 + Math.sin(T * 31 + i) * 0.22)); } });
      R.flame.visible = r.breath > 0; if (R.flame.visible) { R.flame.position.set(0, 2, -4); const k = 1.3 + Math.sin(T * 40) * 0.12; R.flame.scale.set(k, k, k * 1.3); }
      const lead = sim.mode !== 'trial' && r.place === 1 && r !== focus && sim.phase === 'race'; R.chev.visible = lead; if (lead) { R.chev.position.y = 6.4 + Math.sin(T * 5) * 0.3; R.chev.rotation.z = Math.PI; R.chev.rotation.y = T * 2; }
      // trails
      const fast = r.boosting || r.turbo > 0 || r.drift, tips = R.m.b.tips;
      R.rib.forEach((b, i) => { const s = i ? 1 : -1, p = R.tip; if (tips) { R.m.root.updateMatrixWorld(true); tips[i].getWorldPosition(p); } else p.set(pos.x + rt[0] * s * 1.35 + up[0] * 0.25 - fw[0] * 1.4, pos.y + rt[1] * s * 1.35 + up[1] * 0.25 - fw[1] * 1.4, pos.z + rt[2] * s * 1.35 + up[2] * 0.25 - fw[2] * 1.4); const ch = r.charge, c = r.drift ? (ch >= DRIFT.gold[0] && ch <= DRIFT.gold[1] ? GOLD : ch >= DRIFT.pink[0] && ch <= DRIFT.pink[1] ? SAKURA : INK) : r.turbo > 0 ? RED : INK; b.push(p, tips ? up[0] * 0.4 + rt[0] * 0.8 : rt[0], tips ? up[1] * 0.4 + rt[1] * 0.8 : rt[1], tips ? up[2] * 0.4 + rt[2] * 0.8 : rt[2], dt, tips ? (r.v > 45 ? (fast ? 1 : 0.72) : 0) : fast ? 1 : 0, c); });
      // continuous particles
      R.em += dt; const step = r === focus ? 0.022 : 0.05; let guard = 0; while (R.em > step && guard++ < 3) { R.em -= step; this.emitFor(R, r, T); }
      if (R.em > step) R.em = 0;
    }
    // gifts and coins
    const tmp = this.tmp;
    const G1 = this.giftM, C1 = this.coinM; let n = 0; // only what is near and there is drawn
    for (let i = 0; i < sim.gifts.length; i++) { const g = sim.gifts[i], on = g.off < sim.t, s = (this.giftS[i] = damp(this.giftS[i], on ? 1 : 0, on ? 6 : 30, dt)), d = near(g.s); if (s < 0.02 || d > 300 || d < -110) continue; this.put(tmp, g.s, g.x, 1.45 + Math.sin(T * 2.6 + i) * 0.22, T * 1.6 + i, s); tmp.updateMatrix(); G1.setMatrixAt(n++, tmp.matrix); }
    G1.count = n; G1.visible = n > 0; G1.instanceMatrix.needsUpdate = true; n = 0;
    for (let i = 0; i < sim.coins.length; i++) { const g = sim.coins[i], d = near(g.s); if (g.off >= sim.t || d > 260 || d < -110) continue; this.put(tmp, g.s, g.x, 1.3, T * 3 + i * 0.4, 1); tmp.updateMatrix(); C1.setMatrixAt(n++, tmp.matrix); }
    C1.count = n; C1.visible = n > 0; C1.instanceMatrix.needsUpdate = true;
    sim.hazards.forEach((h, i) => this.moveHazard(h, this.hz[i], T, dt, near)); sim.objects.forEach((o, i) => this.moveObject(o, this.ob[i], T, dt, near));
    // projectiles from pools
    for (const k in this.pool) for (const m of this.pool[k]) m.visible = false;
    sim.rockets.forEach((q, i) => { const m = this.use('rocket', i); this.put(m, q.d, q.x, q.h, 0, 1.35, 0, T * 9); if (q.wait <= 0 && Math.random() < 0.8) { const o = this.o; fx.add(PT.spark, o.x - o.tx * 1.8, o.y, o.z - o.tz * 1.8, { c: Math.random() < 0.5 ? GOLD : RED, s: 0.9, life: 0.4, w: 6 }); fx.add(PT.puff, o.x - o.tx * 2.4, o.y, o.z - o.tz * 2.4, { c: CREAM, s: 0.9, grow: 1.2, life: 0.6 }); } });
    sim.mochis.forEach((q, i) => { const m = this.use('mochi', i); const k = q.fly > 0 ? Math.min(1, q.fly / 0.8) : 0; this.put(m, k ? q.d + (near(q.sd) - near(q.d)) * k : q.d, k ? lerp(q.x, q.sx, k) : q.x, Math.sin(k * Math.PI) * 7, T * (k ? 9 : 0.5), 1 + Math.sin(T * 6 + i) * 0.05, k * 4); });
    this.focus = focus; this.events(); this.show.update(dt, T); this.cq.update(dt, T, focus); this.ambient(dt, focus); fx.update(dt);
  }
  // Reusable particle options: inherit k of the cart's speed.
  opt(R, k, c, sz, life) { const o = this.po, v = R.r.v * k; o.vx = R.fw[0] * v; o.vy = R.fw[1] * v; o.vz = R.fw[2] * v; o.c = c; o.s = sz; o.life = life; o.g = 0; o.drag = 1; o.grow = 0; o.w = 0; o.r = null; return o; }
  // Particle at a spot on the cart: a to the right, b up, c behind.
  near(R, type, a, b, c, o) { const p = R.pos, u = R.up, f = R.fw, q = R.rt; this.fx.add(type, p.x + q[0] * a + u[0] * b - f[0] * c, p.y + q[1] * a + u[1] * b - f[1] * c, p.z + q[2] * a + u[2] * b - f[2] * c, o); }
  emitFor(R, r, T) {
    const f = R.fw, q = R.rt, rnd = () => Math.random() * 2 - 1;
    if (r.turbo > 0) { const n = R.boost || 1; for (const s of [-1, 1]) { const o = this.opt(R, 0.6, n === 3 && Math.random() < 0.3 ? CREAM : Math.random() < 0.5 ? HOTGOLD : RED, EXHAUST[n - 1], 0.18 + n * 0.08); o.w = 8; this.near(R, PT.spark, s * 1.5 + rnd() * 0.2, 0.7 + rnd() * 0.3, 3.4, o); if (n > 1 && Math.random() < 0.4) { const p = this.opt(R, 0.35, n === 3 ? HOTGOLD : CREAM, 0.5 + n * 0.3, 0.3); p.grow = n * 1.4; this.near(R, PT.puff, s * 1.4, 0.6, 3.8, p); } if (n === 3 && Math.random() < 0.5) this.near(R, PT.streak, s * (2 + Math.random()), 0.6 + Math.random() * 1.5, 1, this.opt(R, 0.3, CREAM, 2.2, 0.18)); } }
    else if (r.boosting) for (const s of [-1, 1]) { const o = this.opt(R, 0.55, Math.random() < 0.5 ? GOLD : CREAM, 1, 0.3); o.w = 8; this.near(R, PT.spark, s * 0.7 + rnd() * 0.2, 1 + rnd() * 0.3, 2.2, o); }
    const tier = mark(r), hc = tier === 2 ? (R.chain > 0 ? 0xbfe4ff : HOTGOLD) : HOTPINK, big = tier === 2 ? 1.55 : 1;
    if (tier !== R.tier) {
      const up = tier === 2 || (tier === 1 && R.tier === 0); R.tier = tier;
      if (up) { for (const s of [-1, 1]) { this.near(R, PT.glint, s * 1.6, 0.8, 0.8, this.opt(R, 0.9, hc, 3.6 * big, 0.22)); const o = this.opt(R, 0.8, hc, 1, 0.3); o.grow = 12 * big; this.near(R, PT.ring, s * 1.5, 0.6, 0.9, o); for (let i = 0; i < 5; i++) { const p = this.opt(R, 0.6, hc, big, 0.45); p.vx += rnd() * 9; p.vy += 4 + Math.random() * 7; p.vz += rnd() * 9; p.g = 18; this.near(R, PT.glint, s * 1.5, 0.5, 0.9, p); } }
        if (tier === 2) { R.flash = 0.16; this.near(R, PT.glint, 0, 2.2, 0.4, this.opt(R, 1, 0xffe08a, 4.2, 0.14)); } }
    }
    if (r.drift && !r.air) for (const s of [-1, 1]) {
      if (tier === 1 || tier === 2) { this.near(R, PT.glint, s * 1.55, 0.35 + Math.random() * 0.25, 0.9, this.opt(R, 0.92, hc, 1.5 * big, 0.09)); const o = this.opt(R, 0.45, hc, 0.95 * big, 0.4); o.vx += q[0] * s * 3 + rnd() * 3; o.vy += 3 + Math.random() * 6; o.vz += q[2] * s * 3 + rnd() * 3; o.g = 20; this.near(R, PT.glint, s * 1.5, 0.25, 1.1, o); }
      else { const o = this.opt(R, 0.4, tier === 3 ? 0x6f7396 : DUST, 0.8, 0.4); o.vy += 2; o.grow = 1.8; this.near(R, PT.puff, s * 1.4, 0.3, 1.2, o); if (Math.random() < 0.3) { const p = this.opt(R, 0.45, CREAM, 0.6, 0.3); p.vy += 4; p.g = 14; this.near(R, PT.spark, s * 1.45, 0.2, 1, p); } }
    }
    // sliding wide: the loaded outer wheel smokes
    if (r.wide > 0.15 && !r.air) { const s = -Math.sign(r.steer || r.drift || 1), o = this.opt(R, 0.8, 0xfffaf0, 1.2, 0.5); o.vy += 2.5; o.grow = 3.6; this.near(R, PT.puff, s * 1.6 + rnd() * 0.3, 0.3, 1.1, o); }
    // soft ground throws clods
    if (!r.air && r.v > 16 && this.track.F(r.x).mud[this.track.idx(r.d)] > 0.2) for (const s of [-1, 1]) { const o = this.opt(R, 0.82, Math.random() < 0.7 ? MUD : MUD2, 0.22 + Math.random() * 0.34, 0.5); o.w = 9; o.vx += q[0] * s * 5 + rnd() * 3; o.vy += 3 + Math.random() * 6; o.vz += q[2] * s * 5 + rnd() * 3; o.g = 26; this.near(R, PT.paper, s * 1.7, 0.3, 1.1, o); }
    if (!r.air && r.v > 20 && this.track.val('flood', r.d, r.x) > 0.3) for (const s of [-1, 1]) { const o = this.opt(R, 0.45, Math.random() < 0.5 ? 0xfffaf0 : WATER, 0.9, 0.5); o.vx += q[0] * s * 7; o.vz += q[2] * s * 7; o.vy = 5 + Math.random() * 6; o.g = 24; o.r = 0; this.near(R, PT.drop, s * 1.45, 0.3, 0.6, o); if (Math.random() < 0.2) { const p = this.opt(R, 0.35, 0xeaf6f4, 1, 0.45); p.grow = 3; p.vy += 1.5; this.near(R, PT.puff, s * 1.6, 0.2, 1.6, p); } }
    if (this.sim.t < R.surf) { this.near(R, PT.streak, rnd() * 3, rnd() + 1, -3, this.opt(R, 0.15, 0xffffff, 2.4, 0.25)); const o = this.opt(R, 0.5, 0xf4f6ff, 1.2, 0.5); o.grow = 2.5; this.near(R, PT.puff, rnd() * 1.6, -0.3, 1.8, o); }
    if (r.over > 0.2) { const o = this.opt(R, 0.7, 0x9aa0b8, 0.9, 0.7); o.vy += 5; o.grow = 1.6; this.near(R, PT.puff, rnd() * 0.5, 2.4, 0.5, o); }
    if (r.confuse > 0) { const o = this.opt(R, 0.95, Math.random() < 0.5 ? GOLD : 0x9b82c9, 0.9, 0.45); o.vy += 1.5; o.drag = 0; o.w = 6; this.near(R, PT.swirl, rnd() * 1.1, 4.8 + rnd() * 0.5, 0, o); }
    if (r.sticky > 0) { const o = this.opt(R, 0.5, 0xfffaf0, 0.9, 0.5); o.vy += 3; o.g = 14; this.near(R, PT.drop, rnd(), 0.4, 0.8, o); }
    if (r.draft > 0.3 && !r.turbo) { const o = this.opt(R, 0.2, CREAM, 2, 0.22); o.r = 0; this.near(R, PT.streak, rnd() * 2.2, 1 + Math.random() * 2, -6, o); }
    if (r.breath > 0) for (let i = 0; i < 2; i++) { const o = this.opt(R, 1, i ? 0xf08a24 : RED, 1.4, 0.5); o.vx += f[0] * 45 + q[0] * rnd() * 9; o.vy = f[1] * 60 + 2; o.vz += f[2] * 45 + q[2] * rnd() * 9; o.grow = 5; this.near(R, PT.puff, rnd(), 1.8 + rnd() * 0.6, -6, o); }
    if (r.soar > 0 && this.sim.t >= R.surf) { const o = this.opt(R, 0.4, CREAM, 0.8, 0.7); o.w = 6; o.g = 3; this.near(R, PT.petal, rnd() * 3, 1.5 + rnd(), 1, o); }
    if (r.stall > 0 || (this.sim.phase === 'countdown' && r.rev > 0.5)) { const o = this.opt(R, 0, r.stall > 0 ? 0x6f7396 : CREAM, 0.8, 0.6); o.vx = -f[0] * 6; o.vy = 2; o.vz = -f[2] * 6; o.grow = 2; this.near(R, PT.puff, rnd() * 1.2, 0.4, 1.8, o); }
  }
  moveHazard(h, g, T, dt, near) {
    const d = near(h.cs ?? h.s), vis = Math.abs(d) < 330; for (const k in g) { const q = g[k]; if (Array.isArray(q)) q.forEach((m) => { m.visible = false; }); else if (q instanceof Shadow) q.m.visible = false; else q.visible = vis; } if (!vis) return;
    switch (h.type) {
      case 'lantern': { const u = h.st, on = h.on; g.m.visible = !!on; g.t.visible = on && u > 1.6; this.put(g.m, h.s, h.x, h.h + 1.4, Math.sin(T) * 0.3, u > 4.2 ? 1 + 0.16 * Math.sin(T * (22 + (u - 4.2) * 40)) : 1); if (g.t.visible) this.put(g.t, h.s, h.x, 0.09, 0, u > 4.2 ? 6.2 : 2 + 1.2 * Math.sin(T * 9) * 0.2); break; }
      case 'bell': this.put(g.m, h.s, 0, 10, 0, 1, 0, h.ang); g.sh.set(h.s, h.x, 2); break;
      case 'fan': this.put(g.m, h.s, h.side * (this.track.val('w', h.s) + 2.6), 3.4, Math.PI / 2, 1, 0, Math.sin(T * 9) * 0.42 * (0.12 + h.on)); if (h.on > 0.3 && Math.random() < dt * 60) { const o = this.track.at(h.s + (Math.random() * 2 - 1) * 20, h.side * this.track.val('w', h.s) * 0.9, 0.8 + Math.random() * 3, this.o); const c = Math.random(); this.fx.add(c < 0.4 ? PT.petal : PT.puff, o.x, o.y, o.z, { vx: -o.rx * h.side * 30, vz: -o.rz * h.side * 30, vy: 1, drag: 0.4, c: c < 0.4 ? SAKURA : CREAM, s: c < 0.4 ? 0.7 : 0.9, grow: 1, life: 0.7, w: 8 }); } break;
      case 'cat': { const w = this.track.val('w', h.s), sd = h.side; this.put(g.m, h.s, sd * (w + 6), 0, sd * Math.PI * 0.32, 1.15); g.a.position.copy(g.m.position); g.a.quaternion.copy(g.m.quaternion); g.a.scale.copy(g.m.scale); g.a.translateX(-1.9); g.a.translateY(3.2); g.a.rotateX(h.u < 0.25 ? -Math.sin(h.u * 12.5) * 1.1 : Math.sin(T * 3) * 0.1);
        h.rice?.forEach((q, i) => { const k = q.age / 1.1; if (k < 1) { g.rice[i].visible = true; this.put(g.rice[i], lerp(h.s, q.s, k), lerp(sd * (w + 4), q.x, k), 6.5 * (1 - k) + Math.sin(k * Math.PI) * 5 + 0.6, T * 7, 0.95); if (i === 0) { g.tg.visible = true; this.put(g.tg, q.s, q.x, 0.09, 0, 2.2); } } else if (q.age < 5) { g.spl[i].visible = true; this.put(g.spl[i], q.s, q.x, 0.07, q.n, Math.min(1.25, (q.age - 1.05) * 9) * Math.min(1, (5 - q.age) * 3)); } }); break; }
      case 'whirl': this.put(g.m, h.cs, h.x, 0); g.sh.set(h.cs, h.x, 0.5); break;
      case 'daruma': g.m.visible = !!h.on; if (h.on) { this.put(g.m, h.cs, h.x, h.h, Math.PI, 1, 0); g.m.rotateX(-h.u * (h.s0 - h.s1) / 2.05); g.sh.set(h.cs, h.x, h.h - 2); } break;
    }
  }
  // The new timed objects: everything follows sim.pose, so the picture matches the collisions.
  moveTimed(o, g, T, dt, vis) {
    g.m.visible = vis; if (g.tg) g.tg.visible = false; if (g.sh) g.sh.m.visible = false; if (g.z) for (const q of g.z) q.visible = false; if (!vis) return;
    const t = this.sim.t, p = this.sim.pose(o, t, this.pz), on = o.off < t, fx = this.fx;
    const spot = (x, h, ds = 0) => this.track.at(o.s + ds, x, h, this.o), puff = (x, h, ds, c, sz, vy, life) => { const w = spot(x, h, ds); fx.add(PT.puff, w.x, w.y, w.z, { vx: (Math.random() - 0.5) * 2, vy, vz: (Math.random() - 0.5) * 2, drag: 0.6, c, s: sz, grow: sz * 1.3, life }); };
    switch (o.type) {
      case 'frog': {
        const crouch = p.hot ? smooth(2.4, 2.9, p.u) : 0, land = p.air ? 0 : Math.max(0, 1 - p.u / 0.3), k = p.air;
        this.put(g.m, o.s, p.x, p.h, Math.sign(p.from) * (k ? 1.1 : 0.85), 1.5, k ? Math.cos(k * Math.PI) * 0.35 : 0);
        g.m.scale.y *= 1 - crouch * 0.26 - land * 0.35 + (k ? Math.sin(k * Math.PI) * 0.15 : Math.sin(T * 3) * 0.025) - (on ? 0 : 0.2); g.m.scale.x *= 1 + crouch * 0.12 + land * 0.22;
        const puffed = 0.35 + (p.hot ? 0.75 + Math.sin(T * 22) * 0.2 : Math.max(0, Math.sin(T * 2.4)) * 0.2); g.cheeks.forEach((q) => q.scale.setScalar(puffed));
        g.tg.visible = p.hot || !!k; if (g.tg.visible) this.put(g.tg, o.s, -p.from, 0.1, 0, 5 + Math.sin(T * 14) * 0.5);
        g.sh.set(o.s, p.x, p.h);
        break; }
      case 'kettle': {
        const hot = p.hot; this.put(g.m, o.s, p.x, 0, 0, 1.4, 0, hot ? Math.sin(T * 38) * 0.06 : 0); if (!on) g.m.scale.y *= 0.85;
        const [lid, shut, open] = g.parts; lid.position.set(0, 2.98 + (hot ? Math.abs(Math.sin(T * 17)) * 0.55 : 0), 0); lid.rotation.z = hot ? Math.sin(T * 23) * 0.18 : 0; shut.visible = !hot; open.visible = hot;
        g.tg.visible = hot; if (hot) this.put(g.tg, o.s, p.x, 0.1, 0, 1.25 + Math.sin(T * 12) * 0.1);
        if (Math.random() < dt * (hot ? 26 : 3)) puff(p.x + 4, hot ? 4.8 : 4.6, 0, hot ? 0xffffff : CREAM, hot ? 1.3 : 0.6, hot ? 13 : 3, hot ? 0.8 : 0.9);
        if (hot && Math.random() < dt * 14) puff(p.x, 5.6, 0, 0xffffff, 1.6, 16, 0.7);
        break; }
      case 'whale': {
        this.put(g.m, o.s, p.x, 0.25 + Math.sin(T * 1.3) * 0.25, 0, 1.4, Math.sin(T * 1.3 + 1) * 0.04); g.m.scale.y *= 1 + Math.sin(T * 1.9) * 0.05;
        g.sh.set(o.s, p.x, 2);
        g.z.forEach((q, i) => { const u = mod(T * 0.45 + i / 3, 1); q.visible = on; this.put(q, o.s + 3, p.x + 2 + u * 3 + Math.sin(u * 7) * 0.5, 6 + u * 5.5, 0, (0.7 + u * 1.2) * (1 - smooth(0.8, 1, u)) + 0.01, 0, -0.2); });
        if (Math.random() < dt * 7) puff(p.x + (Math.random() - 0.5) * 5, 0.5, (Math.random() - 0.5) * 7, 0xf4f6ff, 1.1, 0.5, 1);
        break; }
      case 'kappa': {
        const up = smooth(1.3, 1.6, p.u) * (1 - smooth(3.05, 3.3, p.u)); g.m.visible = up > 0.01;
        this.put(g.m, o.s, p.x, -8 * (1 - up) + Math.sin(T * 9) * 0.1, Math.sin(T * 3) * 0.25, on ? 1.4 : 1, 0, Math.sin(T * 6) * 0.08);
        if (!p.hot && p.u < 1.3) { if (Math.random() < dt * 30) { const w = spot(p.x + (Math.random() - 0.5) * 3, 0.3, (Math.random() - 0.5) * 3); fx.add(PT.drop, w.x, w.y, w.z, { vy: 5 + Math.random() * 5, g: 16, c: Math.random() < 0.5 ? 0xfffaf0 : WATER, s: 0.9, life: 0.55, r: 0 }); } if (Math.random() < dt * 5) { const w = spot(p.x, 0.3); fx.add(PT.ring, w.x, w.y, w.z, { c: 0xfffaf0, s: 2, grow: 8, life: 0.6 }); } }
        break; }
    }
  }
  moveObject(o, g, T, dt, near) {
    if (CYCLE[o.type]) return this.moveTimed(o, g, T, dt, Math.abs(near(o.s)) < 330);
    const vis = Math.abs(near(o.s)) < 330, on = o.off < this.sim.t; g.k = damp(g.k, on ? 1 : 0, on ? 5 : 40, dt); g.m.visible = vis && g.k > 0.02; if (!g.m.visible) return; const k = g.k;
    switch (o.type) {
      case 'drum': this.put(g.m, o.s, o.x, 0, T * 0.3, 1); g.m.scale.y = on ? 1 + Math.sin(T * 8) * 0.04 : 0.5; g.m.visible = vis; break;
      case 'jar': this.put(g.m, o.s, o.x, 0, T * 1.2, k * 1.1, Math.sin(T * 4) * 0.08, Math.cos(T * 4) * 0.08); break;
      case 'umbrella': this.put(g.m, o.s, o.x, 0.2 + Math.abs(Math.sin(T * 2)) * 0.5, T * 1.5, k); break;
      case 'sumo': { const x = this.sim.sumoX(o), st = Math.sin(T * 5.4); this.put(g.m, o.s, x, Math.max(0, st) * 0.35, Math.PI, k, 0, st * 0.14); g.arms.forEach((a, i) => { a.rotation.x = Math.sin(T * 9 + i * 3.1) * 0.5; }); break; }
      case 'koinobori': this.put(g.m, o.s, o.x, 0.2 + Math.sin(T * 2) * 0.15); break;
      case 'pins': this.put(g.m, o.s, o.x, 0, Math.PI, k, 0, Math.sin(T * 5 + o.j) * 0.05); break;
      default: this.put(g.m, o.s, o.x, 0, o.type === 'daikon' ? 0.5 + o.id : 0, k);
    }
  }
  events() {
    const { fx, sim } = this, v = this.v[0]; const P = (s, x, h) => { const o = this.track.at(s, x, h, this.o); return [o.x, o.y, o.z]; };
    for (const e of sim.events) {
      const R = e.r ? this.racers[e.r.i] : null, at = (h) => (R?.pos ? [R.pos.x, R.pos.y + h, R.pos.z] : [0, -999, 0]), mv = R?.fw ? { vx: R.fw[0] * e.r.v * 0.7, vz: R.fw[2] * e.r.v * 0.7 } : {};
      for (let i = 0; i < this.racers.length; i++) this.racers[i].m.event?.(e, sim.r[i]); // every driver hears of everything: they act, laugh and look
      const poke = POKE[e.type];
      if (poke && R) { const o = e.type === 'bump' ? e.o : null, side = o ? Math.sign(o.x - e.r.x) || 1 : 0; R.m.poke?.(poke, side); if (o) this.racers[o.i]?.m.poke?.(poke, -side); }
      this.show.event(e);
      if (e.type === 'driftgold' && R) R.chain = e.chain || 0; else if (e.type === 'driftpink' && R) R.chain = e.chain || 0; else if (e.type === 'driftfail' && R) R.chain = 0;
      switch (e.type) {
        case 'explode': this.boom(P(e.s, e.x, Math.max(1.5, e.h)), P(e.s, e.x, 0.3), e.kind); break;
        case 'shove': if (R?.pos) { const k = -e.dir; for (let i = 0; i < 7; i++) fx.add(PT.puff, R.pos.x + R.rt[0] * k * 1.7 + R.fw[0] * (i - 3) * 0.7, R.pos.y + 0.4, R.pos.z + R.rt[2] * k * 1.7 + R.fw[2] * (i - 3) * 0.7, { ...mv, vx: (mv.vx || 0) + R.rt[0] * k * (6 + Math.random() * 6), vz: (mv.vz || 0) + R.rt[2] * k * (6 + Math.random() * 6), vy: 1 + Math.random() * 3, drag: 2.4, c: i % 3 ? DUST : CREAM, s: 0.9, grow: 2.6, life: 0.4 }); fx.add(PT.streak, R.pos.x + R.rt[0] * k * 2.2, R.pos.y + 1.4, R.pos.z + R.rt[2] * k * 2.2, { ...mv, c: CREAM, s: 1.6, life: 0.16 }); } break;
        case 'bumped': case 'clash': case 'parry': { if (!R?.pos) break; const o = e.type === 'clash' ? e.o.i : e.by, A = this.racers[o], far = !A?.pos, big = e.type === 'clash' || e.n > 1;
          const p = far ? at(1.3) : [(R.pos.x + A.pos.x) / 2, (R.pos.y + A.pos.y) / 2 + 2, (R.pos.z + A.pos.z) / 2], hard = big ? 1.4 : 1;
          fx.add(PT.ring, ...p, { ...mv, c: e.type === 'parry' ? 0x9fe4ff : GOLD, s: 1.4 * hard, grow: 17 * hard, life: 0.22 }); fx.add(PT.glint, ...p, { ...mv, c: HOTGOLD, s: 6 * hard, life: 0.18 });
          fx.burst(PT.spark, ...p, big ? 26 : 18, 18, { ...mv, c: [CREAM, HOTGOLD, RED], s: 1.8, life: 0.38, w: 6 }); this.dust([p[0], p[1] - 1.6, p[2]], big ? 16 : 11, 11, mv);
          R.m.squash = 0.62; R.m.poke?.('bump', e.dir || 1); if (!far) { A.m.squash = 0.72; A.m.poke?.('bump', -(e.dir || 1)); }
          break; }
        case 'conquered': fx.burst(PT.paper, ...at(2.5), e.chain ? 8 : 20, 11, { ...mv, c: [CREAM, RED, GOLD], s: 0.6, life: 0.9, g: 12, w: 9 }); fx.add(PT.ring, ...at(1.5), { ...mv, c: GOLD, s: 1, grow: 20, life: 0.35 }); break;
        case 'freed': for (let i = 0; i < 6; i++) fx.add(PT.puff, ...at(2.5), { ...mv, vx: (mv.vx || 0) + (Math.random() - 0.5) * 8, vy: 4 * Math.random(), c: CREAM, s: 1.2, grow: 3, life: 0.6 }); break;
        case 'grandmuddle': fx.kiku(...at(5), 9, [RED, GOLD, CREAM]); for (let i = 0; i < 6; i++) this.sky(R, 0.2 * i); break;
        case 'pinball': fx.burst(PT.spark, ...at(1.2), 18, 17, { ...mv, c: [HOTGOLD, CREAM], s: 1.2, life: 0.4, w: 7 }); fx.add(PT.glint, ...at(1.6), { ...mv, c: CREAM, s: 4, life: 0.2 }); if (R) R.m.squash = 0.68; break;
        case 'ringout': fx.burst(PT.paper, ...at(1.5), 22, 13, { ...mv, c: [RED, GOLD, CREAM], s: 0.7, life: 0.9, g: 16, w: 9 }); break;
        case 'frogcroak': fx.add(PT.ring, ...P(e.s, e.x, 3), { c: CREAM, s: 2, grow: 16, life: 0.5 }); break;
        case 'frogslam': { const p = P(e.s, e.x, 0.4); fx.add(PT.ring, ...p, { c: CREAM, s: 4, grow: 44, life: 0.45 }); fx.add(PT.ring, ...p, { c: DUST, s: 2, grow: 28, life: 0.55 }); this.dust(p, 16, 17, {}); fx.burst(PT.paper, ...p, 10, 11, { c: [0x5fa446, DUST, CREAM], s: 0.7, life: 0.7, vy: 7, g: 24, w: 9 }); break; }
        case 'froghop': this.dust(at(0.4), 6, 8, mv); break;
        case 'frogride': fx.burst(PT.glint, ...at(1), 10, 11, { ...mv, c: [HOTGOLD, CREAM, 0x9fe06a], s: 1.1, life: 0.45 }); if (R) R.m.squash = 1.3; break;
        case 'kettlewhistle': for (let i = 0; i < 6; i++) { const p = P(e.s, e.x, 4 + i); fx.add(PT.puff, ...p, { vy: 10 + i * 2, c: 0xffffff, s: 1.4, grow: 3, life: 0.7 }); } break;
        case 'kettlepop': { const p = P(e.s, e.x, 1); fx.add(PT.ring, ...p, { c: 0xffffff, s: 3, grow: 30, life: 0.35 }); for (let i = 0; i < 14; i++) fx.add(PT.puff, p[0] + (Math.random() - 0.5) * 3, p[1] + i * 0.5, p[2] + (Math.random() - 0.5) * 3, { ...mv, vy: 8 + Math.random() * 12, c: 0xffffff, s: 1.8, grow: 4, life: 0.7 }); if (R) R.m.squash = 1.35; break; }
        case 'kettleclunk': fx.add(PT.ring, ...at(1.5), { ...mv, c: INK, s: 1, grow: 14, life: 0.3 }); fx.burst(PT.spark, ...at(1.5), 10, 12, { ...mv, c: [HOTGOLD, CREAM], s: 1, life: 0.35 }); if (R) R.m.squash = 0.65; break;
        case 'whale': if (R) R.surf = sim.t + 1.15; this.crown(P(e.s, e.x, 3), 14, 7, 20, mv); for (let i = 0; i < 8; i++) fx.add(PT.puff, ...at(0.5), { ...mv, vx: (mv.vx || 0) + (Math.random() - 0.5) * 14, vy: 3 * Math.random(), c: 0xf4f6ff, s: 2, grow: 4, life: 0.7 }); break;
        case 'kappa': this.crown(P(e.s, e.x, 0.3), 16, 9, 12, {}); break;
        case 'kappaswap': this.crown(P(e.s, e.x, 0.3), 14, 10, 12, mv); fx.burst(PT.paper, ...at(3), 14, 10, { ...mv, c: [GOLD, RED, CREAM], s: 0.7, life: 0.7, g: 10, w: 9 }); fx.add(PT.glint, ...at(3.5), { ...mv, c: HOTGOLD, s: 5, life: 0.3 }); break;
        case 'turbo': { const n = boostTier(e.kind); fx.add(PT.ring, ...at(1.5), { ...mv, drag: 0.2, c: n === 2 ? CREAM : GOLD, s: 1, grow: RING[n - 1], life: 0.25 + n * 0.05 }); if (n === 3) fx.add(PT.ring, ...at(1.5), { ...mv, drag: 0.6, c: CREAM, s: 1, grow: 30, life: 0.22 }); fx.burst(PT.spark, ...at(1.2), 4 + n * 6, 8 + n * 4, { ...mv, c: [GOLD, RED, CREAM], s: 0.7 + n * 0.2, life: 0.5, w: 6 }); if (R) R.m.squash = 0.86 - n * 0.08; break; }
        case 'hit': if (e.kind === 'slick') break; fx.burst(PT.spark, ...at(1.8), 16, 16, { ...mv, c: [CREAM, RED, INK], s: 1.4, life: 0.5, w: 5 }); fx.add(PT.ring, ...at(1.5), { ...mv, c: INK, s: 1, grow: 14, life: 0.3 }); if (R) R.m.squash = 0.6; break;
        case 'shieldpop': fx.add(PT.ring, ...at(1.9), { ...mv, c: 0x9fe4ff, s: 6, grow: 22, life: 0.3 }); fx.burst(PT.glint, ...at(1.8), 18, 15, { ...mv, c: [WATER, CREAM, 0x9fe4ff], s: 1, life: 0.45 }); break;
        case 'box': fx.burst(PT.paper, ...P(e.s, e.x, 1.5), 14, 12, { ...mv, c: [GOLD, RED, CREAM, SAKURA], s: 0.55, life: 0.8, w: 9, g: 12 }); break;
        case 'coin': fx.burst(PT.spark, ...P(e.s, e.x, 1.3), 5, 7, { ...mv, c: GOLD, s: 0.8, life: 0.35, w: 7 }); break;
        case 'spill': fx.burst(PT.dot, ...at(2), 12, 12, { ...mv, c: GOLD, s: 0.8, life: 0.8, g: 20 }); break;
        case 'smash': { const p = P(e.s, e.x, 1.5), c = { jar: [0x6a4f9a, 0x9b82c9, GOLD], daikon: [0xfffaf0, 0x7fa670], shoji: [0xfff6dc, 0x6b3d33], pin: [RED, GOLD, 0xffe0b8], daruma: [RED, CREAM], sumo: [CREAM, GOLD] }[e.kind] || [CREAM]; fx.burst(PT.paper, ...p, e.kind === 'shoji' ? 40 : 18, e.kind === 'shoji' ? 18 : 14, { ...mv, c, s: e.kind === 'shoji' ? 0.9 : 0.65, life: 1, w: 10, g: 16 }); if (e.kind === 'pin' || e.kind === 'sumo') fx.add(PT.spark, ...p, { c: CREAM, s: 4, life: 0.25 }); break; }
        case 'land': if (e.v > 5) { const wet = e.flood > 0.2, hard = clamp(e.v / 22, 0.3, 1); if (wet) this.crown(at(0.3), 8 + Math.round(hard * 10), 7 + hard * 6, 8 + hard * 6, mv); else { fx.add(PT.ring, ...at(0.3), { ...mv, c: CREAM, s: 2, grow: 10 + hard * 14, life: 0.3 }); this.dust(at(0.3), 5 + Math.round(hard * 9), 7 + hard * 8, mv); } if (R) R.m.squash = clamp(1 - e.v * 0.022, 0.6, 1); } break;
        case 'splash': this.crown(at(0.4), 22, 14, 17, mv, this.track.def.theme?.splash); fx.burst(PT.drop, ...at(0.6), 14, 12, { ...mv, vy: 8, up: 1, c: [this.track.def.theme?.splash ?? WATER, 0xfffaf0], s: 1.2, g: 24, life: 0.8 }); break;
        case 'wavebreak': this.crown(P(e.s, 0, 0.5), 22, 15, 18, {}); fx.burst(PT.drop, ...P(e.s, 0, 3), 24, 16, { c: [WATER, 0xfffaf0], s: 1.4, g: 20, life: 0.9 }); break;
        case 'wall': fx.burst(PT.spark, ...at(1), 9, 10, { ...mv, c: [GOLD, CREAM], s: 0.9, life: 0.35, w: 6 }); break;
        case 'bump': fx.burst(PT.spark, ...at(1.3), 7, 9, { ...mv, c: [CREAM, GOLD], s: 1, life: 0.3 }); break;
        case 'ability': fx.kiku(...at(2.5), 5, [e.r.char.col, GOLD, CREAM]); if (e.r.char.id === 'tanuki') for (let i = 0; i < 16; i++) fx.add(PT.puff, ...at(1.5), { ...mv, vx: (mv.vx || 0) + (Math.random() - 0.5) * 16, vy: 6 * Math.random(), c: CREAM, s: 2, grow: 4, life: 0.8 }); break;
        case 'swapped': for (let i = 0; i < 14; i++) fx.add(PT.puff, ...at(1.5), { ...mv, vx: (mv.vx || 0) + (Math.random() - 0.5) * 16, vy: 6 * Math.random(), c: SAKURA, s: 2, grow: 4, life: 0.8 }); break;
        case 'lap': case 'finish': if (this.sim.mode !== 'trial' || e.type === 'finish') for (let i = 0; i < (e.type === 'finish' ? 7 : 2); i++) this.sky(R, 0.25 * i); break;
        case 'overheat': for (let i = 0; i < 12; i++) fx.add(PT.puff, ...at(2), { ...mv, vx: (mv.vx || 0) + (Math.random() - 0.5) * 10, vy: 4 + Math.random() * 6, c: 0x6f7396, s: 1.4, grow: 3, life: 0.9 }); break;
        case 'rocketstart': for (let i = 0; i < 14; i++) fx.add(PT.puff, ...at(0.5), { vx: -R.fw[0] * 14 * Math.random(), vz: -R.fw[2] * 14 * Math.random() , vy: 3 * Math.random(), c: CREAM, s: 1.6, grow: 5, life: 0.9 }); break;
        case 'gong': fx.add(PT.ring, ...at(3), { c: GOLD, s: 2, grow: 50, life: 0.6 }); break;
        case 'out': fx.kiku(...at(3), 8, [INDIGO, CREAM, WATER]); break;
      }
    }
  }
  // Firework shell, white flash, fire ball, rolling smoke, scraps and a ring on the ground.
  boom(p, floor, kind) {
    const fx = this.fx, lant = kind === 'lantern';
    fx.kiku(...p, lant ? 9 : 7, lant ? [RED, GOLD, CREAM] : [SAKURA, GOLD, WATER]);
    fx.add(PT.dot, ...p, { c: 0xffe08a, s: 13, grow: 20, life: 0.14 });
    for (let i = 0; i < 9; i++) { const x = Math.random() * 2 - 1, z = Math.random() * 2 - 1; fx.add(PT.dot, p[0] + x, p[1] + Math.random(), p[2] + z, { vx: x * 8, vy: 2 + Math.random() * 7, vz: z * 8, drag: 3, c: i % 2 ? 0xff5a1e : HOTGOLD, s: 3.4, life: 0.34 }); fx.add(PT.puff, p[0] + x * 2, p[1] + Math.random() * 2, p[2] + z * 2, { vx: x * 5, vy: 3 + Math.random() * 3, vz: z * 5, c: i % 3 ? 0x8a7486 : CREAM, s: 2, grow: 3.5, life: 0.6 + Math.random() * 0.4 }); }
    fx.burst(PT.paper, ...p, 12, 15, { c: [RED, INK, CREAM], s: 0.6, life: 0.9, g: 22, vy: 6, w: 10 });
    fx.add(PT.ring, ...floor, { c: HOTGOLD, s: 3, grow: 34, life: 0.35 });
  }
  dust(p, n, sp, mv) { for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.random() * 0.4, v = sp * (0.7 + Math.random() * 0.5); this.fx.add(PT.puff, p[0] + Math.cos(a) * 1.4, p[1], p[2] + Math.sin(a) * 1.4, { vx: (mv.vx || 0) + Math.cos(a) * v, vy: 1 + Math.random() * 2.5, vz: (mv.vz || 0) + Math.sin(a) * v, drag: 2.6, c: i % 3 ? DUST : CREAM, s: 1.1, grow: 2.4, life: 0.5 }); } }
  // Splash: a crown of drops thrown outward, foam and a ring on the surface.
  crown(p, n, sp, vy, mv, tint = WATER) { const fx = this.fx; fx.add(PT.ring, ...p, { ...mv, c: 0xfffaf0, s: 2, grow: sp * 3, life: 0.4 }); for (let i = 0; i < n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), k = 0.85 + Math.random() * 0.3; fx.add(PT.drop, p[0] + c, p[1], p[2] + s, { vx: (mv.vx || 0) + c * sp * k, vy: vy * k, vz: (mv.vz || 0) + s * sp * k, g: 32, drag: 0.6, c: i % 3 && tint === WATER ? 0xfffaf0 : tint, s: 1.2, life: 0.6, r: 0 }); if (i % 3 === 0) fx.add(PT.puff, p[0] + c * 1.5, p[1], p[2] + s * 1.5, { vx: (mv.vx || 0) + c * sp * 0.5, vy: 2, vz: (mv.vz || 0) + s * sp * 0.5, c: 0xeaf6f4, s: 1.3, grow: 3, life: 0.45 }); } }
  sky(R, delay = 0) { if (!R?.pos) return; const s = R.rd + 40 + Math.random() * 120, sd = Math.random() < 0.5 ? -1 : 1; const o = this.track.at(s, sd * (18 + Math.random() * 40), 28 + Math.random() * 26, {}); (this.sched ||= []).push({ t: this.t + delay + Math.random() * 0.2, p: [o.x, o.y, o.z], c: [[RED, GOLD], [SAKURA, CREAM], [WATER, CREAM], [GOLD, CREAM]][Math.floor(Math.random() * 4)] }); }
  ambient(dt, focus) {
    if (this.sched?.length) this.sched = this.sched.filter((q) => { if (q.t > this.t) return true; this.fx.kiku(...q.p, 15 + Math.random() * 9, q.c); this.onBoom?.(); return false; });
    const F = this.racers[focus.i]; if (!F?.pos) return; const P = this.world.print; if (!P.rain) this.amb = (this.amb || 0) + dt * 26; while (this.amb > 1) { this.amb--; const o = this.track.at(F.rd + 12 + Math.random() * 55, (Math.random() * 2 - 1) * 26, 1 + Math.random() * 14, this.o); this.fx.add(P.snow ? PT.dot : PT.petal, o.x, o.y, o.z, { vx: (Math.random() - 0.3) * 5, vy: P.ember ? 1.4 : -1.6, vz: (Math.random() - 0.5) * 5, c: P.snow ? 0xffffff : this.track.def.theme?.motes ?? P.motes ?? (Math.random() < 0.75 ? SAKURA : CREAM), s: P.snow ? 0.24 : 0.42, life: 2.2, w: 3, drag: 0.1 }); }
    if (this.finalLap) { this.fw = (this.fw || 0) - dt; if (this.fw <= 0) { this.fw = 0.7 + Math.random() * 0.9; this.sky(F); } }
  }
  // Every camera kick and buzz, by event. A bump is yours whichever cart the event names first.
  impact(e, mine, dist, game) {
    const cam = game.cam, pad = game.input, me = game.me, buzz = (ms, pri, k = 1) => pad.rumble(k, ms, pri);
    if (e.type === 'bumped' || e.type === 'clash') { // a small punch of the camera and, offline, 40 ms of stillness
      const clash = e.type === 'clash', gave = clash ? e.o === me : e.by === me.i; if (!mine && !gave) return;
      const away = clash ? Math.sign(me.x - (mine ? e.o : e.r).x) || 1 : mine ? e.dir : -e.dir;
      cam.punch?.(away * (mine ? 0.6 : 0.35), 0, clash ? 0.25 : 0); cam.kick(mine || clash ? 0.34 : 0.22); buzz(mine ? 60 : 35, 2); if (!game.net) this.stopAt = performance.now(); return;
    }
    if (e.type === 'rule') return cam.kick(0.4);
    if (e.type === 'explode' && dist < 26) cam.kick(0.65 * (1 - dist / 26));
    if (e.type === 'bump') { if (e.r !== me && e.o !== me) return; const other = e.r === me ? e.o : e.r; cam.punch?.((Math.sign(me.x - other.x) || 1) * 0.35, 0, 0); cam.kick(0.22); return buzz(25, 2); }
    if (!mine) return;
    switch (e.type) {
      case 'turbo': { const n = boostTier(e.kind) - 1; cam.punch?.(0, 0, BACK[n]); buzz(BUZZ[n], 2); break; }
      case 'hit': cam.kick(0.85); this.hitF = 1; pad.rumble(0.9, 260, 3); if (SLOW.has(e.kind)) this.slowAt = performance.now(); break;
      case 'overheat': pad.rumble(0.6, 250, 2); break;
      case 'slam': cam.punch?.(0, -0.6, 0); cam.kick(0.7); break;
      case 'land': if (e.v > 8) { cam.punch?.(0, -0.45 * Math.min(1.5, e.v / 24), 0); buzz(40, 2); } break;
      case 'wall': { const off = me.x - Math.round(me.x / 1000) * 1000; cam.punch?.(-(Math.sign(off) || 1) * 0.3, 0, 0); cam.kick(0.2); buzz(35, 2); break; }
      case 'smash': if (e.kind === 'shoji') cam.kick(0.4); break;
    }
  }
  // Screen effects and the drift buzz, once a frame; also tells the sound where the cart is.
  impactFrame(dt, game) {
    const r = game.me, u = game.printer.u, n = r.turbo > 0 ? Math.max(this.racers[r.i].boost, boostTier(r.turboKind)) : 0;
    this.lines = damp(this.lines || 0, game.paused ? 0 : n ? LINES[n - 1] : r.boosting ? 0.3 : 0, 7, dt); u.uSpeed.value = this.lines;
    this.hitF = Math.max(0, (this.hitF || 0) - dt * 5); u.uHit.value = this.hitF * 0.35;
    this.confF = damp(this.confF || 0, r.confuse > 0 ? 1 : 0, 5, dt); u.uConf.value = this.confF * game.store.options.shake;
    const z = mark(r), was = this.zone || 0;
    if (z !== was && !game.paused) { if (z === 2) game.input.rumble(1, 35, 1); else if (z === 1 && was === 0) game.input.rumble(1, 15, 1); this.zone = z; }
    this.sense(game);
  }
  sense(game) {
    const a = game.au, r = game.me; if (!a) return; const tr = this.track, n = Math.round(r.x / 1000), id = n ? tr.branches[n - 1]?.n === n ? tr.branches[n - 1].id : this.lane(n) : null;
    a.wide = r.wide || 0; a.mud = r.air ? 0 : tr.F(r.x).mud[tr.idx(r.d)]; a.market = id === 'market'; a.cave = id === 'cave';
    // the nearest other cart on the same road (the game may replace this with its own)
    let best = null, gap = 14; for (const q of this.sim.r) if (q !== r && !q.out && Math.round(q.x / 1000) === n) { const g = Math.hypot(mod(q.d - r.d + this.sim.L / 2, this.sim.L) - this.sim.L / 2, q.x - r.x); if (g < gap) { gap = g; best = q; } }
    const v = this.rv ||= { char: '', gap: 0, pan: 0 }; if (best) { v.char = best.char.id; v.gap = gap; v.pan = clamp((best.x - r.x) / 10, -0.7, 0.7); } a.rival = best ? v : null;
  }
  lane(n) { for (const b of this.track.branches) if (b.n === n) return b.id; return null; }
  // A short freeze of the race after your own big hit. Offline only: the caller decides.
  timeScale() { if (this.stopAt !== undefined && performance.now() - this.stopAt < 40) return 0.01;
    return this.slowAt !== undefined && performance.now() - this.slowAt < 70 ? 0.1 : 1; }
  // Where a held gift would go: dots on the road, forwards or back. null puts them away.
  aimLine(r, dir) {
    let m = this.aimM; const g = r.gift, way = g && !(r.giftRoll > 0) ? dir || this.sim.aimDefault(g) : 0;
    if (dir === null || dir === undefined || !this.sim.aimDefault(g)) { if (m) m.visible = false; return; }
    if (!m) { const q = new THREE.CircleGeometry(0.42, 14); q.rotateX(-Math.PI / 2); m = this.aimM = new THREE.InstancedMesh(q, new THREE.MeshBasicMaterial({ color: HOTGOLD, transparent: true, opacity: 0.9, depthWrite: false }), 14); m.frustumCulled = false; m.renderOrder = 5; this.root.add(m); this.own.push(m.material); }
    m.visible = way !== 0; if (!way) return; const lane = Math.round(r.x / 1000) * 1000, drift = g === 'temari' ? Math.tan(r.psi) * 0.9 + r.steer * 0.05 : 0, run = (this.t * 9) % 5;
    for (let i = 0; i < 14; i++) {
      const s = 5 + i * 5 + run, d = r.d + way * s, w = this.track.val('w', d, r.x), x = lane + clamp(r.x - lane + drift * s * way, -w, w), o = this.track.at(d, x, 0.16, this.o), k = Math.min(1, (75 - s) / 25);
      this.m4.set(o.rx * k, o.ux * k, -o.tx * k, o.x, o.ry * k, o.uy * k, -o.ty * k, o.y, o.rz * k, o.uz * k, -o.tz * k, o.z, 0, 0, 0, 1); m.setMatrixAt(i, this.m4);
    }
    m.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.root); this.own.forEach((m) => m.dispose()); this.root.traverse((m) => { if (m.isMesh && !Object.values(once).includes(m.geometry)) m.geometry.dispose(); m.skeleton?.dispose(); }); }
}

/* ---------- chase camera, computed in track space so it follows loops and walls ---------- */
// Player's choice of distance: back, height, lens. Normal shows the road over the driver's head.
const VIEWS = { near: [0.8, 0.78, -1], normal: [1, 1, 0], far: [1.26, 1.26, 2] };
const ZOOM = { gold: 11, sling: 11, rocket: 11, gift: 11, pink: 7, kettle: 7, whale: 7 };
// Camera of each animal's skill: metres back and up, extra lens, extra tip down, roll with the steering.
const SKILLCAM = { crane: [11, 7.5, 4, 0.06, 0], fox: [6.5, 4.6, 12, 0, 0], koi: [11, 6, 5, -0.03, 0.1], dragon: [6.2, 3.4, 4, -0.02, 0], beetle: [14.5, 9.6, 6, 0, 0], tanuki: [10.5, 6.8, 4, 0, 0], daruma: [8.5, 5.4, 6, 0, 0], kappa: [8, 5.5, 3, 0, 0], cat: [11, 7.5, 6, 0.04, 0], rabbit: [13, 8, 4, 0.08, 0], kasa: [12, 8.5, 5, 0, 0], tengu: [11, 8, 6, 0.04, 0] };
export class ChaseCam {
  constructor(cam) {
    this.c = cam; this.shake = 1; this.trauma = 0; this.init = false; this.px = this.py = this.pz = this.vx = this.vy = this.vz = 0; this.clear = new ClearView();
    this.o = {}; this.a = {}; this.u = {}; this.w = {}; this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.f = new THREE.Vector3(); this.w0 = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.P = { rd: 0, rx: 0 }; this.reset(null);
  }
  reset(R) {
    this.x = this.lx = R ? R.rx : 0; this.h = R ? R.rh : 0; this.ld = R ? R.rd : 0; this.yaw = this.bend = this.side = this.narrow = this.bore = this.hold = this.wide = this.crowd = this.air = this.tipX = this.tipY = this.lat = this.hh = 0; this.from = null; this.fov = 58; this.back = 11; this.high = 6.8;
    this.sk = this.tilt = this.lean = this.acting = this.toss = this.push = 0; this.cam = null; this.flyD = this.flyX = this.flyT = 0; this.fell = false; this.fresh = true;
  }
  // Call once after a race is set up, so the see-through shaders are compiled with the rest.
  warm(scene) { this.clear.warm(scene); }
  cut(root) { return this.clear.cut(root); }
  kick(v) { this.trauma = Math.min(1, this.trauma + v); }
  // A shove in camera space, metres. A spring brings the view back.
  punch(x = 0, y = 0, z = 0) { this.px += x; this.py += y; this.pz += z; }
  spring(dt) {
    for (let n = Math.ceil(dt * 120), h = dt / n; n > 0; n--) {
      this.vx -= (180 * this.px + 18 * this.vx) * h; this.px += this.vx * h;
      this.vy -= (180 * this.py + 18 * this.vy) * h; this.py += this.vy * h;
      this.vz -= (180 * this.pz + 18 * this.vz) * h; this.pz += this.vz * h;
    }
  }
  // Finds the spot d metres ahead of the cart (behind when negative): sets this.s and this.ox, what to add to x there.
  // A side road runs s at its own rate, and before the split or after the merge the spot lies on the main road, banked or curled as it is.
  reach(track, R, d) {
    const n = laneOf(R.rx), b = n && track.branches[n - 1]; this.ox = 0;
    if (!b) { this.s = R.rd + d; const f = this.from; if (f && d < 0) { const e = mod(R.rd, track.length) + d - f.s1; if (e < 0) { this.s = R.rd + d - e + e * track.val('rate', (f.s0 + f.s1) / 2, f.n * LANE); this.ox = f.n * LANE - f.x1; } } return; } // just merged: behind the cart is still the side road
    const m = track.val('rate', (b.s0 + b.s1) / 2, R.rx), q = mod(R.rd, track.length), to0 = (b.s0 - q) / m, to1 = (b.s1 - q) / m; let e = d * m;
    if (d < to0) { e = b.s0 - q + d - to0; this.ox = b.x0 - n * LANE; } else if (d > to1) { e = b.s1 - q + d - to1; this.ox = b.x1 - n * LANE; }
    this.s = R.rd + e;
  }
  spot(track, R, d, x, h, o) { this.reach(track, R, d); return track.at(this.s, x + this.ox, h, o); }
  val(track, R, name, d) { this.reach(track, R, d); return track.val(name, this.s, R.rx + this.ox); }
  // 0 on open road, 1 when the driver needs the big picture: a tight bend, a jump, a crest, a fork or the spiral is coming.
  ahead(T, R) {
    let turn = 0, need = 0; const y0 = this.val(T, R, 'ty', 6);
    for (let n = 6; n <= 97; n += 7) { turn += this.val(T, R, 'k', n) * 7; if (n < 80) { const x = R.rx + this.ox; if (T.F(x).floor[T.idx(this.s)] === 0 || T.val('ramp', this.s, x) > 0.4) need = Math.max(need, 0.9); } }
    need = Math.max(need, smooth(0.55, 1.5, Math.abs(turn)), smooth(0.1, 0.24, y0 - this.val(T, R, 'ty', 55)));
    if (Math.abs(R.rx) < 500) for (let i = 0; i < T.branches.length; i++) { const d = T.delta(R.rd, T.branches[i].s0); if (d > 0 && d < 105) need = Math.max(need, 0.9); }
    return need;
  }
  ease(a, b, k, dt) { return this.fresh ? b : damp(a, b, k, dt); }
  update(track, R0, dt, t, portrait) {
    const r = R0.r, spd = clamp(r.v / 85, 0, 1), V = VIEWS[VIEW.dist] || VIEWS.normal, asp = this.c.aspect, R = this.P;
    const jump = track.delta(this.ld, R0.rd), sameLane = Math.abs(R0.rx - this.lx) < 500, fall = r.fall > 0;
    if (!this.init) { this.reset(R0); this.init = true; this.px = this.py = this.pz = this.vx = this.vy = this.vz = 0; }
    else if (Math.abs(jump) > 6 + Math.abs(r.v) * dt * 2) { // moved by magic: wait in the smoke, then fly there along the road. After a fall or onto another road: cut.
      if (sameLane && !fall && !this.fell && Math.abs(jump) < 260) { if (!(this.flyT > 0)) this.flyD = this.flyX = 0; this.flyD -= jump; this.flyX -= R0.rx - this.lx; this.x += R0.rx - this.lx; this.flyT = 0.65; } else if (Math.abs(jump) > 40) this.reset(R0);
    }
    const cut = this.fresh; this.ld = R0.rd; this.fell = fall; if (Math.abs(R0.rx - this.lx) > 500) { this.x += R0.rx - this.lx; this.from = laneOf(R0.rx) ? null : track.branches[laneOf(this.lx) - 1]; } if (this.from && track.delta(this.from.s1, R0.rd) > 40) this.from = null; this.lx = R0.rx;
    R.rd = R0.rd; R.rx = R0.rx; let fx = 0; if (this.flyT > 0) { this.flyT -= dt; const k = smooth(0.35, 0, this.flyT); R.rd += this.flyD * (1 - k); fx = this.flyX * (1 - k); if (laneOf(R.rx)) { const b = track.branches[laneOf(R.rx) - 1], q = mod(R0.rd, track.length); R.rd = clamp(R.rd, R0.rd + b.s0 - q, R0.rd + b.s1 - q); } }
    this.x = damp(this.x, R.rx, r.tube > 0 ? 6 : 8.5, dt); this.h = damp(this.h, R0.rh, R0.rh > this.h ? 6 : 9, dt); if (Math.abs(this.x - R.rx) > 8) this.x = R.rx;
    const lane = laneOf(R.rx) * LANE, curl = Math.max(this.val(track, R, 'curl', 0), this.val(track, R, 'curl', -12)) * 12.5, loop = smooth(0.92, 0.78, track.val('uy', R.rd, R.rx)) * (curl > 0.05 ? 0 : 1);
    // what is coming, and who is coming up behind
    this.wide = this.ease(this.wide, this.ahead(track, R) * (1 - loop), this.wide < 0.5 ? 2 : 1.6, dt);
    const at = R0.pos, fw = R0.fw; let c = 0; if (at) for (let i = 0; i < this.clear.rivals.length; i++) { const e = this.clear.rivals[i]; if (!e.visible) continue; const m = e.matrix.elements, x = m[12] - at.x, y = m[13] - at.y, z = m[14] - at.z, d = x * fw[0] + y * fw[1] + z * fw[2]; if (d < -2.5 && d > -20 && x * x + y * y + z * z - d * d < 100) c = Math.max(c, smooth(-20, -11, d)); } this.crowd = this.ease(this.crowd, c, c > this.crowd ? 2.4 : 1.2, dt);
    this.narrow = this.ease(this.narrow, lane ? 1 : 0, 2.6, dt); this.bore = this.ease(this.bore, clamp(curl * 1.1, 0, 1), 4, dt); this.air = this.ease(this.air, r.air ? 1 : 0, r.air ? 3 : 2, dt);
    // the biggest turbo so far sets the zoom until all of them have run out
    if (r.turbo > 0) this.hold = Math.max(this.hold, ZOOM[r.turboKind] || 4); else this.hold = 0;
    // the skill camera of this animal
    const id = r.char?.id, act = r.act ?? (id === 'crane' ? r.soar : id === 'fox' ? r.ghost : id === 'beetle' ? r.horn : 0), on = act > 0 && SKILLCAM[id]; if (on) this.cam = on; this.sk = this.ease(this.sk, on ? 1 : 0, on ? 5 : 3, dt); const K = this.cam, sk = K ? this.sk : 0;
    if (this.acting > 0 && !on && id === 'dragon') this.punch(0, 0, 0.8); this.acting = on ? 1 : 0;
    const load = r.load ?? -1; if (this.load >= 0 && load < 0) this.toss = 0.4; this.load = load; if (this.toss > 0) this.toss -= dt; this.push = damp(this.push, on && id === 'dragon' ? 1 : 0, 1.2, dt);
    const tall = 1 - smooth(0.6, 1.5, asp), open = this.wide * (1 - this.bore), free = 1 - sk;
    const fov = 54 + V[2] + spd * 6 + (r.boosting ? 2.5 : 0) + Math.max(this.hold, K ? K[2] * sk : 0) + this.crowd * 2; this.fov = this.ease(this.fov, fov, fov > this.fov ? 5 : 3, dt);
    let back = 10.9 + spd * 1.1 + open * 1.4 + this.crowd * 2 + (this.hold ? 0.8 : 0) + this.air * 1.4 - this.narrow - this.bore * 1.6 - loop * 1.2, high = 6.4 + spd * 0.6 + open * 1.3 + this.crowd * 0.6 + this.air * 0.6 - this.narrow * 0.3 - this.bore * 1.4 - loop * 2.9; // in the loop low, looking up the road
    if (K) { back = lerp(back, K[0] + this.crowd * free - this.push * 0.7, sk); high = lerp(high, K[1], sk); }
    const gang = Math.min(3, r.gang || 0) / 3; this.duck = this.ease(this.duck || 0, gang > 0 ? 0.55 + 0.45 * gang : 0, 2.5, dt); back += this.duck * 10; high += this.duck * 8;
    back *= V[0] * (1 + tall * 0.18); high *= lerp(1, V[1], 1 - this.bore * 0.6) * (1 + tall * 0.1);
    // stay under anything that crosses above the road
    if (!lane) { const C = ceiling(track), n = C.length, i = mod(Math.floor((R.rd - this.back) / 4), n); let top = 99; for (let j = 0; j < 12; j++) top = Math.min(top, C[(i + j) % n]); if (track.lid?.[track.idx(R.rd)] && !loop) top = Math.min(top, 10); high = Math.min(high, Math.max(3.4, top - 3.2)); }
    else if (track.branches[laneOf(R.rx) - 1]?.kind === 'water') { high = Math.min(high, 4.4); back = Math.min(back, 10); } // under the roof of the cave
    this.back = this.ease(this.back, back, 2.6, dt); this.high = this.ease(this.high, high, high < this.high ? 4 : 2.2, dt);
    // follow the way the cart travels, with a little of the drift angle, so a slide shows its side
    this.yaw = this.ease(this.yaw, clamp(r.psi * 0.45 + r.slipA * 0.26, -0.33, 0.33), 4.5, dt);
    // stand on the outside of the bend and look at its way out
    let k = 0; for (let n = 14; n <= 62; n += 8) k += this.val(track, R, 'k', n) / 7; k *= 1 - loop; this.bend = this.ease(this.bend, clamp(k * 330, -9, 9), 2.4, dt); this.side = this.ease(this.side, clamp(-k * 90, -2.2, 2.2) * (1 - this.narrow * 0.7) * (1 - this.bore), 2, dt);
    const dist = this.back, X = this.x + fx; this.reach(track, R, -dist); /* wall: in the tube the camera climbs only a little way up the side */ const F = track.F(R.rx + this.ox), i = track.idx(this.s), wall = 0.8 / Math.max(0.001, F.curl[i]), mid = laneOf(R.rx + this.ox) * LANE - this.ox, want = clamp(X + this.side - Math.sin(this.yaw) * dist * 0.75, mid + Math.min(0, Math.max(1 - F.wl[i], -wall)), mid + Math.max(0, Math.min(F.wr[i] - 1, wall))) - X;
    this.lat = this.ease(this.lat, want, 7, dt); const cx = X + this.lat, hy = Math.max(this.h * 0.8, track.val('ramp', this.s, cx + this.ox)), hh = this.hh = this.ease(this.hh, hy, hy > this.hh ? 9 : 6, dt);
    const o = track.at(this.s, cx + this.ox, this.high + hh, this.o), far = lerp(lerp(27, 25, loop), 20, this.bore) + (this.toss > 0 ? 25 : 0), a = this.spot(track, R, far, lerp(X, lane, 0.4) + Math.sin(this.yaw) * far * 0.45 + this.bend, 1 + hh * 0.6, this.a);
    // the horizon stays calm: outside loops and tunnels the road's lean hardly reaches the picture
    this.c.position.set(o.x, o.y, o.z); const u = this.spot(track, R, -1, cx, 0, this.u), full = Math.max(loop, this.bore), f0 = this.f.set(a.x, a.y, a.z).sub(this.c.position).normalize();
    { const hx = -f0.z, hz = f0.x, l = Math.hypot(hx, hz) || 1, side = (u.ux * hx + u.uz * hz) / l, calm = clamp(side * 0.3, -0.035, 0.035); this.v.set(hx / l * calm, 1, hz / l * calm).normalize(); this.w0.set(u.ux, u.uy, u.uz); this.v.lerp(this.w0, full).normalize(); }
    if (cut) this.up.copy(this.v); else this.up.lerp(this.v, 1 - Math.exp(-(full > 0.05 ? 14 : 8) * dt)).normalize(); this.c.up.copy(this.up); this.c.lookAt(a.x, a.y, a.z);
    // tall screens get a wider lens, so the edges of the road stay in the picture
    const f = 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * (1 + tall * 0.82)) * 180 / Math.PI, half = Math.tan(f * Math.PI / 360);
    // keep the cart inside its window: wheels a fifth above the bottom edge (upright: above the buttons), below the middle, never far to one side
    const p = this.spot(track, R, -0.75, R.rx + fx, Math.max(R0.rh, 0), this.w), v = this.v.set(p.x, p.y, p.z).sub(this.c.position).applyQuaternion(this.q.copy(this.c.quaternion).invert());
    if (v.z < 0) { const dn = Math.atan2(-v.y, -v.z), rt = Math.atan2(v.x, -v.z), low = portrait ? this.low ?? 0.43 : 0.6, lo = Math.atan(lerp(lerp(low, 0.78, loop), 0.1, this.duck) * half), hi = Math.atan(lerp(K ? lerp(low - 0.1, 0.2, sk) : low - 0.1, -0.08, this.duck) * half), sd = Math.atan((portrait ? 0.42 : 0.3) * half * asp); this.tipX = this.ease(this.tipX, dn > lo ? lo - dn : dn < hi && !fall ? hi - dn : 0, 10, dt); this.tipY = this.ease(this.tipY, rt > sd ? sd - rt : rt < -sd ? -sd - rt : 0, 18, dt); }
    this.c.rotateX(clamp(this.tipX, -0.5, 0.5) - (K ? K[3] * sk : 0)); this.c.rotateY(clamp(this.tipY, -0.9, 0.9));
    // open a window through whatever stands between the eye, the cart and the road ahead
    this.clear.update(R0.m.root, this.c.position); this.look(0, p, 1.7, 2.9); this.look(1, this.spot(track, R, 24, lerp(R.rx, lane, 0.5), 0.6, this.w), 1.2, 3.4); this.look(2, this.spot(track, R, 52, lane, 0.6, this.w), 1.2, 4.4);
    this.spring(Math.min(dt, 0.1)); if (this.shake > 0) { this.c.translateX(this.px * this.shake); this.c.translateY(this.py * this.shake); this.c.translateZ(this.pz * this.shake); }
    this.trauma = Math.max(0, this.trauma - dt * 1.7); const s = this.trauma * Math.sqrt(this.trauma) * this.shake; if (s > 0) { this.c.rotateX((Math.sin(t * 61) + Math.sin(t * 37)) * 0.013 * s); this.c.rotateY((Math.sin(t * 53 + 2) + Math.sin(t * 29)) * 0.013 * s); this.c.rotateZ(Math.sin(t * 47 + 4) * 0.03 * s); } this.c.rotateZ(-r.steer * lerp(0.014, K ? K[4] : 0, sk) * (sk > 0.5 ? 1 : this.shake));
    if (Math.abs(this.c.fov - f) > 0.02) { this.c.fov = f; this.c.updateProjectionMatrix(); } this.fresh = false;
  }
  look(i, p, up, rad) { this.clear.see(i, p.x + this.up.x * up, p.y + this.up.y * up, p.z + this.up.z * up, rad); }
}
