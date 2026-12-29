// Track maths. A track is a smooth centre line sampled every metre, with a frame (tangent, right, up),
// half width, cross-section curl and a list of zones. Racers live in (s, x, h) track space.
// Side roads: every shortcut or split route is lane n, and lives at x = n * LANE + (offset from its own centre line).
// s always counts along the main road, so places, laps and distances need no special case; `rate` says how fast s runs on a side road.
import { clamp, lerp, mod, sat, smooth, hash } from './core.js';
import { isOpen, lay } from './roadkit.js';
import { arc } from './roads/kit.js';
import { ROADS } from './roads/index.js';
import RINGS from './roads/ring.js';

export const LANE = 1000;
export const laneOf = (x) => Math.round(x / LANE);
export const LAYOUTS = {
  eight: {
    name: 'Rainbow Crossing', jp: '虹の辻', length: 2800,
    blurb: 'The figure eight. Leap over your own tail under a rainbow.',
    nodes: () => [
      { x: 400, z: 40, y: 10, w: 10, mark: 'start' },
      { x: 400, z: -50, y: 10, w: 10 },
      { x: 414, z: -130, y: 11, w: 9.5, mark: 'hook' },
      { x: 412, z: -205, y: 13, w: 9.5 },
      { x: 362, z: -262, y: 16, w: 10 },
      { x: 296, z: -236, y: 19, w: 10 },
      { x: 284, z: -165, y: 22, w: 9.5 },
      { x: 262, z: -92, y: 25, w: 9.5, mark: 'hookEnd' },
      { x: 200, z: -62, y: 28, w: 10 },
      { x: 158, z: -104, y: 31, w: 10 },
      { x: 118, z: -124, y: 33, w: 9 },
      { x: 70, z: -82, y: 37, w: 9, mark: 'preJump' },
      { x: 0, z: 0, y: 38, w: 9, mark: 'cross' },
      { x: -78, z: 91, y: 34, w: 10 },
      { x: -140, z: 162, y: 31, w: 10, mark: 'postJump' },
      { x: -196, z: 232, y: 29, w: 10 },
      { x: -272, z: 262, y: 26, w: 10 },
      { x: -330, z: 214, y: 23, w: 10 },
      { x: -316, z: 146, y: 20, w: 9.5 },
      { x: -346, z: 88, y: 16, w: 9.5, mark: 'bowEnd' },
      { x: -396, z: 40, y: 13, w: 9, mark: 'flood0' },
      { x: -409, z: -20, y: 13.5, w: 9, mark: 'flood' },
      { x: -406, z: -90, y: 12, w: 9 },
      { x: -396, z: -170, y: 11, w: 10 },
      { x: -346, z: -240, y: 10, w: 10.5 },
      { x: -270, z: -258, y: 9, w: 10 },
      { x: -198, z: -218, y: 7, w: 9.5 },
      { x: -146, z: -164, y: 6, w: 9, mark: 'tunnel0' },
      { x: -78, z: -92, y: 5, w: 9 },
      { x: -6, z: -8, y: 4, w: 9, mark: 'under' },
      { x: 48, z: 53, y: 4, w: 8.5 },
      { x: 88, z: 99, y: 4, w: 7.5, loop: { r: 25, shift: 21 }, mark: 'loop' },
      { x: 164, z: 176, y: 5, w: 8.5, mark: 'postLoop' },
      { x: 216, z: 226, y: 6, w: 9 },
      { x: 242, z: 296, y: 7, w: 9.5 },
      { x: 298, z: 350, y: 8, w: 10 },
      { x: 368, z: 326, y: 9, w: 10 },
      { x: 392, z: 252, y: 10, w: 10, mark: 'lastEnd' },
      { x: 400, z: 150, y: 10, w: 10 },
    ],
    branches: (m, L) => [
      { id: 'bamboo', hint: 'mud, hold BOOST', soft: 0.37, pace: 0.95, name: 'Bamboo Cut', jp: '竹の抜け道', kind: 'mud', s0: m.hook - 6, s1: m.hookEnd - 22, side: -1, w: 4.6, nodes: [{ x: 362, z: -196, y: 15 }, { x: 330, z: -204, y: 17 }], gifts: [[0.5, 3]] },
      { id: 'moon', hint: 'jump, needs speed', pace: 0.66, name: 'Moon Leap', jp: '月飛び', kind: 'leap', s0: m.postJump + 24, s1: m.bowEnd + 22, side: 1, w: 5.2, nodes: [{ x: -240, z: 206, y: 27 }], ramp: [0.3, 0.46], gap: [0.46, 0.7], pads: [[0.22, 0]] },
      { id: 'market', hint: 'market, smooth road', pace: 0.8, name: 'Fish Market', jp: '魚市場', kind: 'market', s0: m.postLoop + 16, s1: m.lastEnd + 66, side: -1, w: 4.8, nodes: [{ x: 300, z: 262, y: 10 }, { x: 374, z: 226, y: 11 }], objects: [{ type: 'daikon', f: 0.52, x: -2.2 }, ], gifts: [[0.26, 3]] },
    ],
    zones: (m, L) => {
      const jump = m.cross;
      return [
        { type: 'crowd', s0: L - 130, s1: L + 76 },
        { type: 'ramp', s0: jump - 68, s1: jump - 24, h: 3.6 },
        { type: 'gap', s0: jump - 24, s1: jump + 24 },
        { type: 'rainbow', s: jump },
        { type: 'falls', s: jump, off: 40, w: 34 },
        { type: 'flood', s0: m.flood0 - 26, s1: m.flood0 + 178 },
        { type: 'tunnel', s0: m.tunnel0 + 6, s1: m.tunnel0 + 196, r: 12.5, hw: 19.5 },
      ];
    },
    place: (m, L) => {
      const T = m.tunnel0;
      return {
        pads: [[210, -4], [m.cross - 80, 0], [m.postJump + 150, -5], [m.flood + 95, 4], [T + 62, 15], [T + 105, -15], [m.loop - 42, 0], [m.postLoop + 40, 5]],
        gifts: [[330, 9], [m.cross + 98, 9], [m.flood - 78, 9], [T + 145, 15], [m.postLoop + 90, 9], [L - 56, 9]],
        hazards: [
          { type: 'lantern', s: 484, n: 2, gap: 30 },
          { type: 'bell', s: 560 },
          { type: 'cat', s: m.postJump + 85, side: 1 },
          { type: 'whirl', s: m.postJump + 260 },
         
          { type: 'daruma', s0: T - 50, s1: T - 235 },
          { type: 'lantern', s: m.postLoop + 170, n: 2, gap: 26 },
        ],
        objects: [
          { type: 'pins', s: 262, x: 3 },
          { type: 'shoji', s: 500 },
          { type: 'sumo', s: m.cross + 118 },
          { type: 'daikon', s: m.postJump + 190, x: -3 }, { type: 'daikon', s: m.postJump + 203, x: 3 },
          { type: 'umbrella', s: m.flood - 35, x: -5 },
          
          { type: 'koinobori', s: m.under + 14, x: 3.5 },
          { type: 'drum', s: m.postLoop + 118, x: 0 },
          
          { type: 'daikon', s: L - 46, x: -5 },
        ],
      };
    },
  },
  river: {
    name: 'Carp Stream', jp: '鯉の川', length: 2300,
    blurb: 'Wide, wet and fast. Three flooded bridges and a long torii bore.',
    nodes: () => [
      { x: 300, z: 60, y: 14, w: 10, mark: 'start' },
      { x: 300, z: -40, y: 14, w: 10 },
      { x: 292, z: -120, y: 15, w: 10 },
      { x: 238, z: -178, y: 17, w: 10, mark: 'essA' },
      { x: 168, z: -170, y: 18, w: 9.5 },
      { x: 122, z: -118, y: 18, w: 9.5 },
      { x: 56, z: -104, y: 18, w: 9.5, mark: 'essB' },
      { x: 2, z: -152, y: 19, w: 9.5 },
      { x: -42, z: -214, y: 20, w: 9.5, mark: 'floodA' },
      { x: -118, z: -238, y: 20, w: 9.5 },
      { x: -190, z: -206, y: 19, w: 10, mark: 'bend' },
      { x: -232, z: -148, y: 17, w: 9.5 },
      { x: -298, z: -130, y: 15, w: 9.5 },
      { x: -352, z: -84, y: 13, w: 9 },
      { x: -368, z: -10, y: 12, w: 9, mark: 'tunnel0' },
      { x: -372, z: 72, y: 10, w: 9 },
      { x: -356, z: 156, y: 9, w: 9.5 },
      { x: -296, z: 214, y: 9, w: 10, mark: 'pin' },
      { x: -226, z: 196, y: 9, w: 10 },
      { x: -196, z: 130, y: 10, w: 10, mark: 'floodB' },
      { x: -146, z: 74, y: 11, w: 9.5 },
      { x: -84, z: 92, y: 13, w: 9.5 },
      { x: -40, z: 150, y: 16, w: 9.5, mark: 'preJump' },
      { x: 26, z: 196, y: 21, w: 9.5, mark: 'cross' },
      { x: 92, z: 226, y: 18, w: 10 },
      { x: 160, z: 226, y: 16, w: 10, mark: 'floodC' },
      { x: 208, z: 174, y: 15, w: 9.5 },
      { x: 252, z: 160, y: 14, w: 9.5 },
      { x: 288, z: 128, y: 14, w: 10 },
    ],
    branches: (m, L) => [
      { id: 'reeds', hint: 'mud, hold BOOST', soft: 0.26, pace: 1.45, name: 'Reed Shallows', jp: '葦の浅瀬', kind: 'mud', s0: m.essA - 96, s1: m.essB - 26, side: -1, w: 4.8, nodes: [{ x: 246, z: -130, y: 16 }, { x: 184, z: -76, y: 17 }, { x: 128, z: -72, y: 18 }], gifts: [[0.5, 3]] },
      { id: 'roofs', hint: 'roofs, jump at the end', pace: 1.15, take: 0.65, name: 'Rooftop Run', jp: '屋根走り', kind: 'high', s0: m.bend - 30, s1: m.tunnel0 - 40, side: -1, w: 5.4, nodes: [{ x: -230, z: -110, y: 26 }, { x: -330, z: -96, y: 24 }], ramp: [0.5, 0.62], gap: [0.62, 0.74], pads: [[0.3, 0]], gifts: [[0.42, 3.4]] },
      { id: 'cave', hint: 'water, best for Koi', pace: 1.2, drag: 2.4, name: 'Carp Cave', jp: '鯉の洞', kind: 'water', s0: m.pin - 86, s1: m.floodB + 150, side: -1, w: 5, nodes: [{ x: -300, z: 134, y: 8 }, { x: -236, z: 60, y: 8 }, { x: -160, z: 36, y: 10 }], flood: [0.2, 0.85], gifts: [[0.62, 3]] },
    ],
    zones: (m, L) => [
      { type: 'crowd', s0: L - 70, s1: L + 130 },
      { type: 'flood', s0: m.floodA - 20, s1: m.floodA + 150 },
      { type: 'tunnel', s0: m.tunnel0 - 20, s1: m.tunnel0 + 180, r: 12.5, hw: 19.5 },
      { type: 'flood', s0: m.floodB - 20, s1: m.floodB + 150 },
      { type: 'ramp', s0: m.cross - 64, s1: m.cross - 20, h: 3.6 },
      { type: 'gap', s0: m.cross - 20, s1: m.cross + 24 },
      { type: 'rainbow', s: m.cross },
      { type: 'falls', s: m.cross, off: 38, w: 30 },
      { type: 'flood', s0: m.floodC - 34, s1: m.floodC + 60 },
    ],
    place: (m, L) => {
      const T = m.tunnel0;
      return {
        pads: [[120, 0], [m.floodA + 60, 5], [m.bend, -5], [T + 50, 15], [T + 95, -15], [m.floodB + 70, 0], [m.cross - 72, 0], [m.cross + 60, 5]],
        gifts: [[260, 9], [m.floodA + 100, 9], [T + 135, 15], [m.floodB + 110, 9], [m.cross + 90, 9]],
        hazards: [
         
          { type: 'whirl', s: m.bend + 90 },
          { type: 'cat', s: m.bend + 190, side: -1 },
          { type: 'bell', s: m.cross + 118 },
          { type: 'lantern', s: m.floodB + 40, n: 3, gap: 22 },
          { type: 'daruma', s0: L - 90, s1: L - 230 },
        ],
        objects: [
          { type: 'umbrella', s: 210, x: 5 }, { type: 'koinobori', s: m.floodA + 96, x: -4 },
          { type: 'drum', s: m.bend + 40, x: 2 }, { type: 'daikon', s: m.bend + 150, x: 0 },
          { type: 'sumo', s: T - 108 }, { type: 'shoji', s: m.floodB - 45 },
          { type: 'pins', s: m.floodB + 100, x: -3 }, 
        ],
      };
    },
  },
  spine: {
    name: "Dragon's Spine", jp: '龍の背', length: 3000,
    blurb: 'Two loops, a rollercoaster ridge and nowhere to rest.',
    nodes: () => [
      { x: 0, z: 390, y: 20, w: 10, mark: 'start' },
      { x: 90, z: 390, y: 20, w: 10 },
      { x: 170, z: 378, y: 21, w: 10 },
      { x: 232, z: 330, y: 23, w: 9.5, mark: 'sweep' },
      { x: 300, z: 304, y: 26, w: 9.5 },
      { x: 352, z: 248, y: 29, w: 9.5 },
      { x: 368, z: 160, y: 30, w: 8, loop: { r: 25, shift: -21 }, mark: 'loop' },
      { x: 356, z: 60, y: 32, w: 9 },
      { x: 334, z: -30, y: 42, w: 9.5, mark: 'ridge' },
      { x: 318, z: -110, y: 53, w: 9.5 },
      ...arc(256, -190, 60, 0, 440, 15, 60, 27, 9.5).map((n, i) => (i === 0 ? { ...n, mark: 'coil' } : i === 15 ? { ...n, mark: 'coilEnd' } : n)),
      { x: 176, z: -252, y: 26, w: 9.5, mark: 'dip' },
      { x: 104, z: -216, y: 34, w: 9.5 },
      { x: 30, z: -186, y: 36, w: 9, mark: 'preJump' },
      { x: -52, z: -162, y: 36, w: 9, mark: 'cross' },
      { x: -128, z: -146, y: 31, w: 10 },
      { x: -204, z: -140, y: 28, w: 10, mark: 'postJump' },
      { x: -290, z: -144, y: 27, w: 10 },
      { x: -346, z: -108, y: 26, w: 10, mark: 'backA' },
      { x: -330, z: -46, y: 25, w: 10 },
      { x: -262, z: -20, y: 24, w: 10 },
      { x: -226, z: 32, y: 23, w: 10, mark: 'backB' },
      { x: -262, z: 84, y: 22, w: 10 },
      { x: -334, z: 98, y: 21, w: 9.5 },
      { x: -372, z: 150, y: 20, w: 9.5, mark: 'backC' },
      { x: -376, z: 236, y: 20, w: 8, loop: { r: 24, shift: 20 }, mark: 'loop2' },
      { x: -352, z: 324, y: 19, w: 9, mark: 'tunnel0' },
      { x: -286, z: 384, y: 18, w: 9 },
      { x: -190, z: 398, y: 18, w: 9 },
      { x: -90, z: 392, y: 19, w: 10 },
    ],
    branches: (m, L) => [
      { id: 'goat', hint: 'mud, hold BOOST', soft: 0.45, pace: 0.84, name: 'Goat Path', jp: '山羊道', kind: 'mud', s0: m.postJump + 30, s1: m.backB - 66, side: -1, w: 4.8, nodes: [{ x: -290, z: -100, y: 27 }, { x: -296, z: -58, y: 26 }], stub: 24, round: 18, gifts: [[0.5, 3]] },
      { id: 'cliff', hint: 'jump, needs speed', pace: 1.34, take: 0.9, name: 'Cliff Leap', jp: '崖飛び', kind: 'leap', s0: m.backB + 4, s1: m.loop2 - 52, side: 1, w: 5.2, nodes: [{ x: -270, z: 58, y: 25 }, { x: -352, z: 64, y: 24 }], ramp: [0.34, 0.48], gap: [0.48, 0.68], pads: [[0.26, 0]] },
    ],
    zones: (m, L) => [
      { type: 'crowd', s0: L - 60, s1: L + 150 },
      { type: 'ramp', s0: m.cross - 66, s1: m.cross - 22, h: 3.6 },
      { type: 'gap', s0: m.cross - 22, s1: m.cross + 24 },
      { type: 'rainbow', s: m.cross },
      { type: 'falls', s: m.cross, off: 38, w: 30 },
      { type: 'flood', s0: m.postJump - 10, s1: m.postJump + 90 },
      { type: 'tunnel', s0: m.tunnel0 - 10, s1: m.tunnel0 + 175, r: 12.5, hw: 19.5 },
    ],
    place: (m, L) => {
      const T = m.tunnel0;
      return {
        pads: [[150, 0], [m.loop - 40, 0], [m.ridge, 4], [m.dip, -4], [m.cross - 76, 0], [m.postJump + 100, 5], [T + 50, -15], [T + 95, 15]],
        gifts: [[230, 9], [m.ridge - 40, 9], [m.dip + 60, 9], [m.postJump + 60, 9], [T + 130, 15]],
        hazards: [
          { type: 'lantern', s: 290, n: 2, gap: 24 }, { type: 'bell', s: m.ridge + 50 },
          { type: 'daruma', s0: m.dip - 20, s1: m.dip - 190 }, { type: 'whirl', s: m.dip + 110 },
          { type: 'cat', s: m.postJump + 22, side: 1 },
        ],
        objects: [
          { type: 'shoji', s: 250 }, { type: 'pins', s: 190, x: -3 }, { type: 'drum', s: m.ridge + 100, x: 0 },
          { type: 'daikon', s: m.dip + 30, x: 3 }, { type: 'umbrella', s: m.dip + 75, x: -5 },
          { type: 'sumo', s: m.postJump + 130 }, 
          { type: 'koinobori', s: L - 110, x: 4 }, 
        ],
      };
    },
  },
  ...ROADS,
  ...RINGS, // the arena of Bumper Ring (open: true, not a road)
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function expand(nodes, scale) {
  // Turn loop markers into rings of nodes with explicit up vectors.
  const base = nodes.map((n) => ({ ...n, p: [n.x * scale, n.y, n.z * scale], up: [0, 1, 0] }));
  const out = [];
  base.forEach((n, i) => {
    if (!n.loop) { out.push(n); return; }
    const prev = base[mod(i - 1, base.length)].p, next = base[mod(i + 1, base.length)].p;
    const { r, shift } = n.loop;
    let d = norm([next[0] - prev[0], 0, next[2] - prev[2]]);
    const side = [-d[2], 0, d[0]]; // right of travel
    const p0 = add(n.p, side, -shift / 2);
    out.push({ ...n, p: add(p0, d, -34), loop: null, mark: null });
    const N = 20;
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2, t = smooth(0, 1, k / N) * 0.6 + (k / N) * 0.4;
      let p = add(p0, d, r * Math.sin(a));
      p = add(p, side, shift * t);
      p[1] += r * (1 - Math.cos(a));
      out.push({ p, w: n.w, up: norm(add([0, Math.cos(a), 0], d, -Math.sin(a))), mark: k === 0 ? n.mark : k === N ? n.mark + 'End' : null, inLoop: true });
    }
    out.push({ ...n, p: add(add(p0, d, 34), side, shift), loop: null, mark: null });
  });
  return out;
}

function catmull(nodes, step) {
  // Centripetal Catmull-Rom through the nodes, closed.
  const pts = [], n = nodes.length;
  for (let i = 0; i < n; i++) {
    const a = nodes[mod(i - 1, n)], b = nodes[i], c = nodes[(i + 1) % n], d = nodes[(i + 2) % n];
    const t0 = 0, t1 = t0 + Math.sqrt(len(sub(b.p, a.p))), t2 = t1 + Math.sqrt(len(sub(c.p, b.p))), t3 = t2 + Math.sqrt(len(sub(d.p, c.p)));
    const m = Math.max(2, Math.ceil(len(sub(c.p, b.p)) / step));
    for (let j = 0; j < m; j++) {
      const u = j / m, t = lerp(t1, t2, u);
      const mix = (p, q, ta, tb) => add(mul(p, (tb - t) / (tb - ta)), q, (t - ta) / (tb - ta));
      const A1 = mix(a.p, b.p, t0, t1), A2 = mix(b.p, c.p, t1, t2), A3 = mix(c.p, d.p, t2, t3);
      const B1 = mix(A1, A2, t0, t2), B2 = mix(A2, A3, t1, t3);
      pts.push({ p: mix(B1, B2, t1, t2), up: norm(add(mul(b.up, 1 - u), c.up, u)), w: lerp(b.w, c.w, smooth(0, 1, u)), loop: !!(b.inLoop && c.inLoop), mark: j === 0 ? b.mark : null });
    }
  }
  return pts;
}

function resample(pts, N) {
  const n = pts.length, cum = [0];
  for (let i = 0; i < n; i++) cum.push(cum[i] + len(sub(pts[(i + 1) % n].p, pts[i].p)));
  const L = cum[n], out = [], marks = {};
  pts.forEach((q, i) => { if (q.mark) marks[q.mark] = cum[i]; });
  let k = 0;
  for (let i = 0; i < N; i++) {
    const s = (i / N) * L;
    while (cum[k + 1] < s) k++;
    const u = (s - cum[k]) / (cum[k + 1] - cum[k] || 1), a = pts[k], b = pts[(k + 1) % n];
    out.push({ p: add(mul(a.p, 1 - u), b.p, u), up: norm(add(mul(a.up, 1 - u), b.up, u)), w: lerp(a.w, b.w, u), loop: a.loop });
  }
  return { out, L, marks };
}

export class Track {
  constructor(id = 'eight', mirror = false) {
    const def = LAYOUTS[id];
    this.id = id; this.def = def; this.mirror = mirror; this.name = def.name;
    const L = def.length, N = L;
    // Solve the plan scale so that the finished lap is exactly the advertised length.
    let scale = 1, res;
    for (let it = 0; it < 9; it++) {
      res = resample(catmull(expand(def.nodes(), scale), 1.5), N);
      if (it < 8) scale *= 1 + (L - res.L) / res.L * 1.05;
    }
    this.scale = scale; this.length = L; this.N = N;
    let P = res.out;
    // Smooth positions so curvature has no steps at the nodes.
    const blur = (get, set, rad, pass) => {
      for (let q = 0; q < pass; q++) {
        const src = P.map(get);
        for (let i = 0; i < N; i++) {
          let acc = [0, 0, 0], wsum = 0;
          const R = P[i].loop ? Math.min(4, rad) : rad;
          for (let j = -R; j <= R; j++) { const w = R + 1 - Math.abs(j); acc = add(acc, src[mod(i + j, N)], w); wsum += w; }
          set(P[i], mul(acc, 1 / wsum));
        }
      }
    };
    blur((q) => q.p, (q, v) => { q.p = v; }, 14, 3);
    blur((q) => q.up, (q, v) => { q.up = norm(v); }, 5, 2);
    // Zero s at the start line, then respace evenly.
    const i0 = Math.round((res.marks.start / res.L) * N) % N;
    P = [...P.slice(i0), ...P.slice(0, i0)];
    const re = resample(P, N);
    P = re.out;
    const f = this.f = {};
    for (const k of ['px', 'py', 'pz', 'tx', 'ty', 'tz', 'rx', 'ry', 'rz', 'ux', 'uy', 'uz', 'k', 'w', 'curl', 'ramp', 'floor', 'flood', 'wl', 'wr', 'rate', 'mud', 'lid', 'ice', 'low']) f[k] = new Float32Array(N);
    const mx = mirror ? -1 : 1;
    P.forEach((q) => { q.p[0] *= mx; q.up[0] *= mx; });
    const T = P.map((q, i) => norm(sub(P[(i + 1) % N].p, P[mod(i - 1, N)].p)));
    const curv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const up = norm(sub(P[i].up, mul(T[i], dot(P[i].up, T[i])))), r = cross(T[i], up);
      const dT = sub(T[(i + 4) % N], T[mod(i - 4, N)]);
      curv[i] = dot(dT, r) / 8;
    }
    const cs = new Float32Array(N);
    for (let i = 0; i < N; i++) { let a = 0; for (let j = -9; j <= 9; j++) a += curv[mod(i + j, N)]; cs[i] = a / 19; }
    for (let i = 0; i < N; i++) {
      // Bank into corners.
      let up = norm(sub(P[i].up, mul(T[i], dot(P[i].up, T[i]))));
      let r = cross(T[i], up);
      let b = 0; for (let j = -20; j <= 20; j += 4) b += cs[mod(i + j, N)]; b /= 11;
      const roll = P[i].loop ? 0 : clamp(b * 26, -0.24, 0.24);
      up = norm(add(mul(up, Math.cos(roll)), r, Math.sin(roll)));
      r = norm(cross(T[i], up));
      const set = (n, v) => { f[n + 'x'][i] = v[0]; f[n + 'y'][i] = v[1]; f[n + 'z'][i] = v[2]; };
      set('p', P[i].p); set('t', T[i]); set('r', r); set('u', up);
      f.k[i] = cs[i]; f.w[i] = P[i].w; f.floor[i] = 1;
    }
    this.marks = {};
    for (const k in res.marks) this.marks[k] = mod(Math.round((res.marks[k] / res.L) * N) - i0, N);
    this.loops = [];
    for (let i = 0; i < N; i++) if (P[i].loop && !P[mod(i - 1, N)].loop) { let j = i; while (P[j % N].loop) j++; this.loops.push({ s0: i, s1: j }); }
    this.zones = def.zones(this.marks, L);
    for (const z of this.zones) {
      if (z.type === 'tunnel') for (let i = Math.floor(z.s0 - 45); i < z.s1 + 45; i++) {
        const k = mod(i, N), t = Math.min(smooth(z.s0 - 45, z.s0 + 15, i), 1 - smooth(z.s1 - 15, z.s1 + 45, i));
        f.curl[k] = t / z.r; f.w[k] = lerp(f.w[k], z.hw, t);
      }
      if (z.type === 'ramp') for (let i = Math.ceil(z.s0); i <= z.s1; i++) { const t = (i - z.s0) / (z.s1 - z.s0); f.ramp[mod(i, N)] = z.h * t * t * (0.55 + 0.45 * t); }
      if (z.type === 'gap') for (let i = Math.ceil(z.s0) + 1; i < z.s1; i++) f.floor[mod(i, N)] = 0;
      if (z.type === 'flood') for (let i = Math.floor(z.s0); i < z.s1; i++) f.flood[mod(i, N)] = Math.min(1, Math.min(i - z.s0, z.s1 - i) / 14);
    }
    f.wl.set(f.w); f.wr.set(f.w); f.rate.fill(1);
    this._t = {}; this.fs = [f]; this.branches = [];
    for (const b of def.branches?.(this.marks, L) || []) this.sideRoad(b, scale, mx);
    this.feats = lay(this, mx); this.tides = this.feats.filter((z) => z.type === 'tide');
    this.place = def.place(this.marks, L);
    if (mirror) this.place = JSON.parse(JSON.stringify(this.place));
    this.lids();
  }
  // lid = 1 where something is above the road (tunnel, loop, another road): whoever flies stays low there. It starts 24 m early.
  lids() {
    const N = this.N, S = 4;
    for (let a = 0; a < this.fs.length; a++) {
      const A = this.fs[a], b = this.branches[a - 1], lid = new Uint8Array(N), i0 = b ? b.s0 : 0, i1 = b ? b.s1 : N;
      for (let i = i0; i < i1; i += S) {
        let up = !b && A.curl[i] > 0.01 ? 1 : 0;
        for (let c = 0; c < this.fs.length && !up; c++) {
          const C = this.fs[c], q = this.branches[c - 1];
          for (let j = q ? q.s0 : 0; j < (q ? q.s1 : N); j += S) { const dy = C.py[j] - A.py[i], r = C.w[j] + 5; if (dy > 3 && dy < 17 && (C.px[j] - A.px[i]) ** 2 + (C.pz[j] - A.pz[i]) ** 2 < r * r) { up = 1; break; } }
        }
        if (up) lid[i] = 1;
      }
      if (!b) for (const l of this.loops) for (let i = l.s0; i < l.s1; i++) lid[mod(i, N)] = 1;
      for (let i = i0; i < i1; i++) for (let j = -8; j <= 24; j++) if (lid[mod(i + j, N)]) { A.lid[i] = 1; break; }
    }
  }
  // A side road from s0 to s1. It leaves beside the main road, on the `side` (-1 left, 1 right), and comes back beside it on `side1`.
  sideRoad(b, scale, mx) {
    const N = this.N, f = this.f, n = this.branches.length + 1, s0 = Math.round(b.s0), s1 = Math.round(b.s1), K = s1 - s0, side = b.side * mx, side1 = (b.side1 ?? b.side) * mx, wb = b.w, o = {};
    const x0 = side * (f.w[mod(s0, N)] + 1.4 + wb), x1 = side1 * (f.w[mod(s1, N)] + 1.4 + wb);
    // plan: straight out, along the control points, straight back in, with every corner rounded off
    const P = (s, x) => { this.at(s, x, 0, o); return [o.x, o.y, o.z]; }, dir = (s, k) => { const i = mod(s, N); return [f.tx[i] * k, f.ty[i] * k, f.tz[i] * k]; }, a0 = P(s0, x0), a1 = P(s1, x1), H = b.stub || 34, ctl = [a0, add(a0, dir(s0, H))];
    for (const q of b.nodes) ctl.push(q.f != null ? P(s0 + q.f * K, (q.off || 0) * mx).map((v, i) => v + (i === 1 ? q.up || 0 : 0)) : [q.x * scale * mx, q.y, q.z * scale]);
    ctl.push(add(a1, dir(s1, -H)), a1);
    let line = []; for (let i = 0; i < ctl.length - 1; i++) { const m = Math.max(1, Math.round(len(sub(ctl[i + 1], ctl[i])))); for (let j = 0; j < m; j++) line.push(add(mul(ctl[i], 1 - j / m), ctl[i + 1], j / m)); } line.push(a1); const n0 = line.length;
    for (let pass = 0; pass < 3; pass++) line = line.map((p, i) => { const R = Math.min(b.round || 24, i, n0 - 1 - i); let a = [0, 0, 0], ws = 0; for (let j = -R; j <= R; j++) { const w = R + 1 - Math.abs(j); a = add(a, line[i + j], w); ws += w; } return mul(a, 1 / ws); });
    const cum = [0]; for (let i = 1; i < n0; i++) cum.push(cum[i - 1] + len(sub(line[i], line[i - 1]))); const M = cum[n0 - 1];
    const Q = []; for (let i = 0, k = 0; i <= K; i++) { const d = (i / K) * M; while (k < n0 - 2 && cum[k + 1] < d) k++; const u = clamp((d - cum[k]) / (cum[k + 1] - cum[k] || 1), 0, 1); Q.push(add(mul(line[k], 1 - u), line[k + 1], u)); }
    const g = {}; for (const k in f) g[k] = Float32Array.from(f[k]);
    // outside its own stretch the lane is the main road moved sideways, so cameras and trails never see a seam
    for (let i = 0; i < N; i++) { const x = i < (s0 + s1) / 2 ? x0 : x1; g.px[i] += f.rx[i] * x; g.py[i] += f.ry[i] * x; g.pz[i] += f.rz[i] * x; g.w[i] = g.wl[i] = g.wr[i] = wb; }
    const step = M / K, T = Q.map((q, i) => i === 0 ? [f.tx[s0], f.ty[s0], f.tz[s0]] : i === K ? [f.tx[mod(s1, N)], f.ty[mod(s1, N)], f.tz[mod(s1, N)]] : norm(sub(Q[i + 1], Q[i - 1])));
    const flatR = T.map((t) => norm(cross(t, [0, 1, 0]))), kk = T.map((t, i) => { const a = Math.max(0, i - 4), c = Math.min(K, i + 4); return dot(sub(T[c], T[a]), flatR[i]) / ((c - a) * step); });
    const ks = kk.map((_, i) => { let a = 0, w = 0; for (let j = -7; j <= 7; j++) if (kk[i + j] != null) { a += kk[i + j]; w++; } return a / w; });
    for (let i = 0; i <= K; i++) {
      const m = mod(s0 + i, N), e = Math.min(smooth(0, 26, i), 1 - smooth(K - 26, K, i)), roll = clamp(ks[i] * 13, -0.22, 0.22);
      let up = norm(add(mul([0, 1, 0], Math.cos(roll)), flatR[i], Math.sin(roll))); this.at(m, i < K / 2 ? x0 : x1, 0, o); up = norm(add(mul([o.ux, o.uy, o.uz], 1 - e), up, e)); up = norm(sub(up, mul(T[i], dot(up, T[i])))); const r = norm(cross(T[i], up));
      const set = (k, v) => { g[k + 'x'][m] = v[0]; g[k + 'y'][m] = v[1]; g[k + 'z'][m] = v[2]; }; set('p', Q[i]); set('t', T[i]); set('r', r); set('u', up);
      g.k[m] = ks[i]; g.rate[m] = 1 / step; g.curl[m] = g.ramp[m] = g.flood[m] = g.ice[m] = g.low[m] = 0; g.floor[m] = 1; g.mud[m] = b.kind === 'mud' ? Math.min(1, Math.min(i, K - i) / 18) : 0;
    }
    const at = (q) => s0 + q * K;
    if (b.ramp) for (let i = Math.ceil(at(b.ramp[0])); i <= at(b.ramp[1]); i++) { const t = (i - at(b.ramp[0])) / ((b.ramp[1] - b.ramp[0]) * K); g.ramp[mod(i, N)] = (b.lift || 3.6) * t * t * (0.55 + 0.45 * t); }
    if (b.gap) for (let i = Math.ceil(at(b.gap[0])) + 1; i < at(b.gap[1]); i++) g.floor[mod(i, N)] = 0;
    if (b.flood) for (let i = Math.floor(at(b.flood[0])); i < at(b.flood[1]); i++) g.flood[mod(i, N)] = Math.min(1, Math.min(i - at(b.flood[0]), at(b.flood[1]) - i) / 10);
    // the main road grows a slip road before the fork and gives it back after the merge
    const grow = 1.4 + 2 * wb, W0 = side > 0 ? f.wr : f.wl, W1 = side1 > 0 ? f.wr : f.wl;
    for (let i = 0; i < 46; i++) { const m = mod(s0 - i, N); W0[m] = Math.max(W0[m], f.w[m] + grow * (1 - smooth(14, 46, i))); }
    for (let i = 0; i < 70; i++) { const m = mod(s1 + i, N); W1[m] = Math.max(W1[m], f.w[m] + grow * (1 - smooth(8, 70, i))); }
    this.fs.push(g); this.branches.push({ ...b, gate: mod(s0 - 90, N), n, s0, s1, side, side1, x0, x1, len: M, f: g });
  }
  laneOf(x) { return laneOf(x); }
  open(b, lap) { return isOpen(b, lap); }
  // Arrays of the lane that x lies in, and the x of that lane's centre line.
  F(x) { return this.fs[laneOf(x)] || this.f; }
  // Distance from the centre line to the rail on side sd (-1 or 1).
  edge(s, sd, x = 0) { const F = this.F(x), i = this.idx(s); return sd > 0 ? F.wr[i] : F.wl[i]; }
  zone(type) { return this.zones.filter((z) => z.type === type); }
  idx(s) { return mod(Math.floor(s), this.N); }
  val(name, s, x = 0) {
    const N = this.N; s = mod(s, N); const i = Math.floor(s), u = s - i, a = this.F(x)[name];
    return a[i] + (a[(i + 1) % N] - a[i]) * u;
  }
  // Interpolated frame at s, written into `o`.
  frame(s, o = {}, x = 0) {
    const f = this.F(x), N = this.N; s = mod(s, N);
    const i = Math.floor(s), j = (i + 1) % N, u = s - i;
    for (const n of FN) o[n] = f[n][i] + (f[n][j] - f[n][i]) * u;
    return o;
  }
  // World position + orientation for a point in track space.
  at(s, x, h, o = {}) {
    const F = this.frame(s, this._t, x), c = F.curl; if (x > 500 || x < -500) x -= laneOf(x) * LANE;
    let rx = x, uy = 0, sn = 0, cs = 1;
    if (c > 1e-4) { const a = c * x; sn = Math.sin(a); cs = Math.cos(a); rx = sn / c; uy = (1 - cs) / c; }
    // surface normal and lateral direction
    o.ux = F.ux * cs - F.rx * sn; o.uy = F.uy * cs - F.ry * sn; o.uz = F.uz * cs - F.rz * sn;
    o.rx = F.rx * cs + F.ux * sn; o.ry = F.ry * cs + F.uy * sn; o.rz = F.rz * cs + F.uz * sn;
    o.tx = F.tx; o.ty = F.ty; o.tz = F.tz;
    o.x = F.px + F.rx * rx + F.ux * uy + o.ux * h;
    o.y = F.py + F.ry * rx + F.uy * uy + o.uy * h;
    o.z = F.pz + F.rz * rx + F.uz * uy + o.uz * h;
    return o;
  }
  // Shortest signed distance along the lap from a to b.
  delta(a, b) { const L = this.length; let d = mod(b - a, L); return d > L / 2 ? d - L : d; }
}
const FN = ['px', 'py', 'pz', 'tx', 'ty', 'tz', 'rx', 'ry', 'rz', 'ux', 'uy', 'uz', 'k', 'w', 'curl', 'ramp', 'flood'];
