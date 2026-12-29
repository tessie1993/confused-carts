// After Dark: a river of lights, a wedding with two doors, the roofs of a castle and a factory that fires you.
// Rows are [x, z, height, half width, mark]; +z is south on the plan. Side road points are [x, z, height].
import { arc } from './kit.js';

const rows = (list) => list.flatMap((r) => (Array.isArray(r) ? [{ x: r[0], z: r[1], y: r[2], w: r[3], mark: r[4] }] : [r]));
const pt = (x, z, y) => ({ x, z, y });

/* ---------- Lantern River: two banks of one snaking river ---------- */
const bend = (x) => 80 * Math.sin((x / 430) * Math.PI * 2);
const bank = (x, sd, y, w, mark) => [Math.round(x), Math.round(bend(x) + sd * 88), y, w, mark];
const bulb = (cx, a, y, w, mark) => { const t = (a / 180) * Math.PI; return [Math.round(cx + 108 * Math.cos(t)), Math.round(bend(cx) + 108 * Math.sin(t)), y, w, mark]; };
const river = () => rows([
  bank(-220, 1, 9, 11, 'start'), bank(-150, 1, 9, 11), bank(-75, 1, 9, 10.5), bank(0, 1, 9, 10.5, 'jetty0'), bank(55, 1, 10, 10), bank(108, 1, 11, 10), bank(160, 1, 10, 10), bank(215, 1, 8, 10.5, 'jetty1'), bank(280, 1, 7, 11, 'dip0'),
  bank(340, 1, 7, 11), bulb(365, 60, 8, 11), bulb(365, 15, 10, 11, 'lockE'), bulb(365, -30, 12, 11), bulb(365, -75, 12, 11),
  bank(300, -1, 11, 10.5), bank(235, -1, 9, 10.5, 'dip1'), bank(160, -1, 7, 11), bank(80, -1, 7, 11), bank(0, -1, 8, 10.5, 'wade0'), bank(-55, -1, 9, 10), bank(-108, -1, 10, 10), bank(-160, -1, 9, 10), bank(-215, -1, 9, 10.5, 'wade1'), bank(-290, -1, 9, 10.5, 'tow0'),
  bank(-345, -1, 9, 10.5), bulb(-370, -120, 9, 10.5), bulb(-370, -165, 8, 11), bulb(-370, 150, 7, 11), bulb(-370, 105, 7, 11), bank(-305, 1, 8, 11, 'tow1'),
]);
// half the river pushes you on, half holds you back; `first` says which half is which
const flow = (s0, s1, first) => [{ type: 'current', s0, s1, x0: first > 0 ? 0.08 : -1, x1: first > 0 ? 1 : -0.08, v: 12 }, { type: 'current', s0, s1, x0: first > 0 ? -1 : 0.08, x1: first > 0 ? -0.08 : 1, v: -9 }];

const lanterns = {
  name: 'Lantern River', jp: '灯籠流し', length: 2500, print: 'night', music: 'dark',
  blurb: 'A thousand paper lights drift down the river. Some of the water is going your way.',
  nodes: river,
  branches: (m) => [
    { id: 'jetty', hint: 'jetty, one jump', name: 'Broken Jetty', jp: '壊れ桟橋', kind: 'leap', pace: 0.95, take: 0.5, s0: m.jetty0 - 10, s1: m.jetty1 + 10, side: -1, w: 4.8, nodes: [pt(108, 118, 9)], ramp: [0.36, 0.5], gap: [0.5, 0.66], pads: [[0.24, 0]] },
    { id: 'wade', hint: 'wade across, best for Koi', name: 'Lantern Wade', jp: '灯の浅瀬', kind: 'water', pace: 1, drag: 2.2, soft: 0.28, s0: m.wade0 - 10, s1: m.wade1 - 26, side: -1, w: 5.6, nodes: [pt(-108, -116, 8)], flood: [0.16, 0.84], gifts: [[0.55, 3]] },
    { id: 'towpath', hint: 'towpath mud, hold BOOST', name: 'Towpath', jp: '曳舟道', kind: 'mud', pace: 0.95, soft: 0.42, s0: m.tow0 + 22, s1: m.tow1 + 6, side: -1, w: 4.8, nodes: [pt(-398, 56, 8)] },
  ],
  zones: (m, L) => [
    { type: 'crowd', s0: L - 120, s1: L + 80 },
    { type: 'flood', s0: m.dip0 - 20, s1: m.dip0 + 100 }, ...flow(m.dip0 - 30, m.dip0 + 110, 1),
    { type: 'flood', s0: m.dip1 + 40, s1: m.dip1 + 190 }, ...flow(m.dip1 + 30, m.dip1 + 110, -1), ...flow(m.dip1 + 115, m.dip1 + 200, 1),
    { type: 'dark', s0: m.lockE - 40, s1: m.lockE + 130 },
    ...flow(m.tow1 + 20, m.tow1 + 110, -1),
  ],
  place: (m, L) => ({
    pads: [[170, 0], [m.lockE - 60, -4], [m.lockE + 110, 4], [m.dip1 + 10, 0], [m.tow0 - 70, -4], [m.tow1 + 130, 5]],
    gifts: [[m.jetty0 - 75, 9], [m.dip0 - 45, 9], [m.wade0 - 75, 9], [m.tow0 - 60, 9], [L - 60, 9]],
    hazards: [
      { type: 'lantern', s: m.lockE + 40, n: 2, gap: 26 },
      { type: 'whirl', s: m.dip1 + 70 },
      { type: 'bell', s: m.wade1 + 30 },
      { type: 'daruma', s0: m.tow1 + 260, s1: m.tow1 + 150 },
    ],
    objects: [
      { type: 'koinobori', s: 215, x: 4 }, { type: 'umbrella', s: m.lockE - 100, x: 5 },
      { type: 'daikon', s: m.dip1 - 20, x: -3 }, { type: 'daikon', s: m.dip1 - 6, x: 3 },
      { type: 'drum', s: m.wade1 - 40, x: 0 },
    ],
  }),
  theme: { set: 'lanterns', land: 3, ground: { sea: -2, reach: 34, hill: 5, steep: 0.5 }, hr: 34, seed: 61, crowd: [0xd63a22, 0xf2e6cc, 0xe8a23a, 0x2c3d6e, 0xff7f86], plants: { a: ['cherry', 'pine'], b: ['bamboo', 'maple'], low: ['reeds', 'fern', 'camellia'], line: 0.25, wild: 120 }, deck: 'plank', skip: ['hero', 'kites', 'marks', 'strings', 'piers'] },
};

/* ---------- The Fox Wedding: the plan is the bride's own head ---------- */
const foxwed = {
  name: 'The Fox Wedding', jp: '狐の嫁入り', length: 2500, print: 'night', music: 'dark',
  blurb: 'A wedding of paper foxes. Every door is the right one on some other lap, and the signs are family.',
  nodes: () => rows([
    [20, 296, 10, 10.5, 'start'], [92, 262, 10, 10.5], [178, 206, 11, 10], [252, 190, 12, 10], [306, 160, 13, 9.5], [298, 110, 14, 9.5], [316, 70, 15, 9.5], [336, 26, 16, 9.5], [316, -46, 18, 10],
    [316, -130, 20, 10], [312, -220, 22, 10], [290, -292, 24, 10, 'earR'], [240, -306, 24, 10], [188, -266, 22, 10], [138, -222, 20, 10, 'brow0'], [70, -178, 18, 10],
    [0, -158, 17, 10, 'brow'], [-70, -178, 18, 10], [-138, -222, 20, 10, 'brow1'], [-188, -266, 22, 10], [-240, -306, 24, 10, 'earL'], [-290, -292, 24, 10], [-312, -220, 22, 10], [-316, -130, 20, 10], [-312, -40, 18, 10, 'tuft0'],
    [-336, 28, 16, 9.5], [-346, 74, 15, 9.5], [-316, 108, 14, 9.5], [-296, 142, 13, 9.5], [-286, 180, 12, 9.5], [-244, 202, 11, 9.5], [-178, 206, 11, 10, 'tuft1'], [-92, 262, 10, 10.5], [-42, 292, 10, 10.5],
  ]),
  branches: (m) => [
    // the first pair of doors, across the brow
    { id: 'whitedoor', hint: 'straight over, laps 1 and 3', laps: [1, 3], take: 0.6, name: 'Bride Door', jp: '嫁の戸', kind: 'high', pace: 0.95, s0: m.brow0, s1: m.brow1, side: 1, w: 5.2, nodes: [pt(60, -250, 23), pt(-60, -250, 23)], pads: [[0.5, 0]], gifts: [[0.32, 3]] },
    { id: 'reddoor', hint: 'long way, lap 2 only', laps: [2], take: 0.6, name: 'Groom Door', jp: '婿の戸', kind: 'high', pace: 1.12, s0: m.brow0, s1: m.brow1, side: -1, w: 5.2, nodes: [pt(76, -122, 17), pt(0, -100, 15), pt(-76, -122, 17)], pads: [[0.3, 0], [0.7, 0]], gifts: [[0.5, 3]] },
    // the second pair, past the left whiskers
    { id: 'auntdoor', hint: 'mud, lap 2 only', laps: [2], take: 0.6, name: "Aunt's Door", jp: '叔母の戸', kind: 'mud', soft: 0.42, pace: 0.95, s0: m.tuft0 - 30, s1: m.tuft1 + 20, side: -1, w: 4.8, nodes: [pt(-264, 56, 16), pt(-240, 150, 13)] },
    { id: 'uncledoor', hint: 'a jump, laps 1 and 3', laps: [1, 3], take: 0.6, name: "Uncle's Door", jp: '叔父の戸', kind: 'leap', pace: 1.12, s0: m.tuft0 - 30, s1: m.tuft1 + 20, side: 1, w: 5.2, nodes: [pt(-400, 60, 17), pt(-372, 168, 14), pt(-290, 250, 12)], ramp: [0.4, 0.53], gap: [0.53, 0.67], pads: [[0.26, 0]] },
  ],
  zones: (m, L) => [
    { type: 'crowd', s0: L - 100, s1: L + 70 },
    { type: 'dark', s0: m.earL + 30, s1: m.tuft0 - 90 },
    { type: 'ramp', s0: m.earR - 150, s1: m.earR - 108, h: 2.8 },
  ],
  place: (m, L) => ({
    pads: [[170, 0], [m.earR - 170, 0], [m.earR + 80, -4], [m.earL + 70, 4], [m.earL + 160, -4], [m.tuft1 + 90, 0]],
    gifts: [[m.earR - 190, 9], [m.brow0 - 70, 9], [m.brow1 + 100, 9], [m.tuft0 - 80, 9], [m.tuft1 + 70, 9]],
    hazards: [
      { type: 'lantern', s: m.earR - 60, n: 2, gap: 24 },
      { type: 'bell', s: m.brow1 + 60 },
      { type: 'whirl', s: m.tuft0 - 130 },
      { type: 'cat', s: m.tuft1 + 130, side: 1 },
    ],
    objects: [
      { type: 'shoji', s: 280 }, { type: 'umbrella', s: m.earR - 215, x: -4 }, { type: 'drum', s: m.brow1 + 130, x: 0 },
      { type: 'shoji', s: m.earL + 120 }, { type: 'daikon', s: m.tuft1 + 30, x: 3 },
    ],
  }),
  theme: { set: 'foxwed', land: 1, ground: { sea: -22, reach: 90, hill: 13, steep: 0.6 }, hr: 40, seed: 67, crowd: [0x1f1c34, 0xf2e6cc, 0xd63a22, 0x2c3d6e, 0xfaf6ee], plants: { a: ['cedar', 'cedar', 'maple'], b: ['bamboo', 'maple', 'cedar'], low: ['fern', 'moss', 'camellia'], line: 0.55, wild: 260 }, deck: 'stone', skip: ['hero', 'kites', 'marks', 'strings'] },
};

/* ---------- Castle Roofs: round the baileys, once around the white keep, down through the gate ---------- */
const coil = arc(0, 0, 96, 270, 675, 18, 24, 42, 9.5).map((n, i) => (i === 0 ? { ...n, mark: 'coil' } : i === 18 ? { ...n, mark: 'coilEnd' } : n));
const castle = {
  name: 'Castle Roofs', jp: '天守走り', length: 2850, print: 'aurora', music: 'dark',
  blurb: 'Over the tiles, once around the white keep and out by the front door. The lord has not been told.',
  nodes: () => rows([
    [60, 250, 9, 10.5, 'start'], [-40, 250, 9, 10.5], [-140, 250, 10, 10], [-236, 236, 12, 10], [-296, 180, 14, 10], [-308, 90, 16, 10, 'west0'], [-308, -10, 20, 10], [-306, -110, 23, 10], [-284, -196, 25, 10], [-220, -244, 26, 10, 'north0'],
    [-130, -252, 27, 10], [-60, -232, 27, 10], [-50, -180, 26, 9.5], [-92, -148, 26, 9.5], [-160, -122, 25, 9.5, 'north1'], [-202, -62, 24, 9.5], [-214, 14, 24, 9.5], [-190, 72, 24, 9.5], [-124, 96, 24, 10, 'entry'],
    ...coil,
    [142, -16, 41, 10, 'leave'], [190, -66, 37, 10], [222, -128, 33, 10], [268, -150, 30, 10], [304, -108, 28, 10], [312, -20, 24, 10, 'east'], [312, 70, 19, 10], [302, 150, 15, 10, 'yard0'], [260, 222, 11, 10.5], [176, 250, 9, 10.5, 'yard1'],
  ]),
  branches: (m) => [
    { id: 'gable', hint: 'ridge jump, needs speed', name: 'Gable Jump', jp: '破風飛び', kind: 'leap', pace: 0.95, take: 0.5, s0: m.west0 + 40, s1: m.north0 + 40, side: 1, w: 5, nodes: [pt(-262, -60, 25), pt(-252, -160, 28)], ramp: [0.34, 0.48], gap: [0.48, 0.64], pads: [[0.24, 0]] },
    { id: 'ledge', hint: 'thin ledge, keep steady', name: 'Ninja Ledge', jp: '忍び返し', kind: 'high', pace: 1.02, take: 0.5, s0: m.north0 + 40, s1: m.north1 + 90, side: -1, w: 4.4, nodes: [pt(-164, -200, 30), pt(-198, -150, 30), pt(-240, -80, 27)], pads: [[0.35, 0]], gifts: [[0.55, 3]] },
    { id: 'kitchen', hint: 'kitchen yard, hold BOOST', name: 'Kitchen Yard', jp: '台所口', kind: 'mud', pace: 0.95, soft: 0.42, s0: m.yard0 - 70, s1: m.yard1 + 24, side: 1, w: 4.8, nodes: [pt(262, 150, 12), pt(222, 200, 10)], gifts: [[0.5, 3]] },
  ],
  zones: (m, L) => [
    { type: 'crowd', s0: L - 120, s1: L + 70 },
    // the two roof jumps: off the top of the coil, and from one hall to the next on the east side
    { type: 'ramp', s0: m.leave - 30, s1: m.leave + 14, h: 3.6 }, { type: 'gap', s0: m.leave + 14, s1: m.leave + 60 },
    { type: 'ramp', s0: m.east - 16, s1: m.east + 28, h: 3.6 }, { type: 'gap', s0: m.east + 28, s1: m.east + 74 },
  ],
  place: (m, L) => ({
    pads: [[150, 0], [m.west0 - 40, -4], [m.entry - 40, 0], [m.coil + 200, 4], [m.coil + 420, -4], [m.leave - 45, 0], [m.east - 32, 0]],
    gifts: [[260, 9], [m.west0 + 10, 9], [m.entry - 70, 9], [m.coil + 300, 9], [m.yard0 - 40, 9]],
    hazards: [
      { type: 'bell', s: m.north1 - 60 },
      { type: 'cat', s: m.north1 + 70, side: -1 },
      { type: 'daruma', s0: m.coil + 330, s1: m.coil + 150 },
      { type: 'lantern', s: m.coil + 480, n: 2, gap: 24 },
    ],
    objects: [
      { type: 'shoji', s: 205 }, { type: 'sumo', s: m.entry - 130 }, { type: 'daikon', s: m.coil + 60, x: -3 },
      { type: 'drum', s: m.coil + 240, x: 0 }, { type: 'pins', s: m.east + 130, x: 2 }, { type: 'koinobori', s: L - 180, x: -3 },
    ],
  }),
  theme: { set: 'castle', land: 3, ground: { sea: -9, reach: 3, hill: 0, steep: 2 }, hr: 40, seed: 71, crowd: [0x2c3d6e, 0xf2e6cc, 0x9c2a1e, 0x2f6a66, 0xe8a23a], plants: { a: ['pine', 'cherry', 'pine'], b: ['pine', 'maple'], low: ['azalea', 'fern', 'camellia'], line: 0.3, wild: 160 }, deck: 'tile', skip: ['hero', 'kites', 'marks', 'strings', 'piers', 'gate'] },
};

/* ---------- Firework Factory: the plan is one big rocket ---------- */
const fireworks = {
  name: 'Firework Factory', jp: '花火工場', length: 2750, print: 'night', music: 'dark',
  blurb: 'Two cannons and no paperwork. Today the firework is you.',
  nodes: () => rows([
    [90, 320, 10, 10.5, 'start'], [-20, 320, 10, 10.5], [-124, 322, 10, 10], [-196, 362, 10, 10, 'finL'], [-252, 344, 11, 10], [-250, 272, 12, 10], [-190, 196, 12, 10, 'finL1'], [-134, 140, 12, 10.5], [-124, 80, 12, 11, 'gun1'],
    [-124, -40, 20, 11], [-124, -160, 28, 11], [-124, -228, 30, 11, 'land1'], [-126, -296, 32, 11, 'nose0'], [-100, -370, 34, 10], [-48, -416, 34, 10], [4, -430, 34, 10, 'nose'], [56, -416, 34, 10], [106, -370, 34, 10], [132, -296, 32, 10, 'nose1'],
    [126, -228, 30, 10], [78, -184, 30, 9.5], [82, -130, 30, 9.5], [130, -92, 30, 10], [130, -30, 30, 11, 'gun2'], [130, 56, 22, 11], [130, 140, 13, 11], [132, 194, 11, 11, 'land2'],
    [190, 230, 11, 10], [246, 290, 11, 10, 'finR'], [244, 352, 10, 10], [184, 362, 10, 10], [138, 328, 10, 10.5, 'finR1'],
  ]),
  branches: (m) => [
    { id: 'fuse', hint: 'burnt ground, hold BOOST', name: 'Short Fuse', jp: '導火線', kind: 'mud', pace: 0.95, soft: 0.42, s0: m.finL - 60, s1: m.finL1 + 24, side: 1, w: 4.8, nodes: [pt(-192, 268, 11)], gifts: [[0.5, 3]] },
    { id: 'range', hint: 'testing range, jump the crater', name: 'Testing Range', jp: '試し打ち', kind: 'leap', pace: 0.98, take: 0.5, s0: m.nose0 - 10, s1: m.nose1 + 10, side: 1, w: 5, nodes: [pt(-52, -340, 36), pt(58, -340, 36)], ramp: [0.34, 0.48], gap: [0.48, 0.64], pads: [[0.24, 0]] },
    { id: 'powder', hint: 'narrow, through the powder store', name: 'Powder Store', jp: '火薬蔵', kind: 'high', pace: 1.05, take: 0.55, s0: m.land2 + 44, s1: m.finR1 + 40, side: 1, w: 4.4, nodes: [pt(188, 284, 11)], pads: [[0.5, 0]] },
  ],
  zones: (m, L) => [
    { type: 'crowd', s0: L - 90, s1: L + 70 },
    { type: 'cannon', s0: m.gun1, s1: m.land1, h: 30 },
    { type: 'cannon', s0: m.gun2, s1: m.land2, h: 26 },
  ],
  place: (m, L) => ({
    pads: [[140, 0], [m.gun1 - 30, 0], [m.land1 + 40, 4], [m.nose1 + 40, -4], [m.gun2 - 30, 0], [m.land2 + 30, -4], [L - 90, 4]],
    gifts: [[200, 9], [m.finL1 + 40, 9], [m.land1 + 20, 10], [m.nose1 + 90, 9], [m.gun2 - 50, 10], [L - 45, 9]],
    hazards: [
      { type: 'lantern', s: m.nose, n: 3, gap: 20 },
      { type: 'daruma', s0: m.gun2 - 20, s1: m.nose1 + 40 },
      { type: 'whirl', s: m.finL1 + 10 },
    ],
    objects: [
      { type: 'drum', s: m.nose1 + 20, x: -4 }, { type: 'pins', s: m.land1 + 60, x: 3 }, { type: 'daikon', s: m.finL1 - 30, x: 3 },
      { type: 'umbrella', s: 215, x: -5 }, { type: 'sumo', s: m.land2 + 110 },
    ],
  }),
  theme: { set: 'fireworks', land: 0, ground: { sea: -12, reach: 66, hill: 6, steep: 0.6 }, hr: 40, seed: 73, crowd: [0xd63a22, 0xf2e6cc, 0x2c3d6e, 0xe8a23a, 0x2f8a94], plants: { a: ['pine', 'maple_orange'], b: ['bamboo', 'pine'], low: ['fern', 'azalea'], line: 0.2, wild: 90 }, deck: 'asphalt', skip: ['hero', 'kites', 'marks', 'strings'] },
};

export default { lanterns, foxwed, castle, fireworks };
