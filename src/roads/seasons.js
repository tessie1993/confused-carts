// The Four Seasons cup: a frozen lake, a long snowy descent, stacked hairpins and a short pink bowl.
import { arc } from './kit.js';

// A node list written as [x, z, y, w, mark] rows, with arcs (already node objects) mixed in.
const nodes = (rows) => rows.flatMap((r) => (Array.isArray(r[0]) || typeof r[0] === 'object' ? r : [r.length > 4 ? { x: r[0], z: r[1], y: r[2], w: r[3], mark: r[4] } : { x: r[0], z: r[1], y: r[2], w: r[3] }]));
const mark = (list, i, name) => list.map((n, j) => (j === i ? { ...n, mark: name } : n));

/* ---------- Glass Lake ---------- */
let frozen = [], planks = [0, 0]; // filled from the marks when a track is made, read when its road is painted
const glassDeck = (s) => (s > planks[0] && s < planks[1] ? 'plank' : frozen.some((z) => s > z.s0 && s < z.s1) ? 'ice' : 'asphalt');
const glass = {
  name: 'Glass Lake', jp: '硝子湖', length: 2650, print: 'dawn', music: 'river',
  blurb: 'A frozen lake, a red bridge and carp far larger than advertised. Brakes are a rumour.',
  nodes: () => nodes([
    [0, 260, 8, 12.5, 'start'], [140, 262, 8, 12.5], [268, 232, 8, 12], [346, 160, 8, 11.5, 'eastA'], [345, 62, 8, 11.5], [300, -14, 8, 11], [298, -100, 8, 11, 'eastB'],
    [350, -182, 8, 11.5], [338, -270, 8, 11.5], [258, -308, 8, 11.5, 'north'], [170, -272, 8, 11], [118, -208, 9, 11, 'bridgeA'], [52, -146, 18, 11, 'bridge'], [-22, -96, 9, 11, 'bridgeB'],
    [-108, -90, 8, 12], [-184, -156, 8, 12, 'sweep'], [-248, -240, 8, 12], [-338, -244, 8, 12.5], [-398, -166, 8, 12], [-372, -58, 8, 11.5, 'westA'], [-326, 22, 8, 11.5, 'westB'],
    [-362, 122, 8, 12], [-330, 220, 8, 12], [-232, 266, 8, 12.5, 'home'], [-112, 262, 8, 12.5],
  ]),
  branches: (m, L) => [
    { id: 'stubble', hint: 'mud, but no ice', soft: 0.32, pace: 0.96, name: 'Reed Stubble', jp: '枯れ葦', kind: 'mud', s0: m.eastB - 20, s1: m.north + 4, side: -1, w: 4.8, nodes: [{ x: 292, z: -200, y: 8 }], gifts: [[0.5, 3]] },
    { id: 'fishhole', hint: 'jump, needs speed', pace: 0.9, name: 'Fishing Hole', jp: '釣り穴', kind: 'leap', s0: m.sweep - 24, s1: m.westA + 20, side: -1, w: 5, nodes: [{ x: -262, z: -142, y: 8 }, { x: -320, z: -112, y: 8 }], ramp: [0.34, 0.47], gap: [0.47, 0.62], pads: [[0.25, 0]] },
    { id: 'thinice', hint: 'thin ice, best for Koi', pace: 0.92, drag: 2, name: 'Thin Ice', jp: '薄氷', kind: 'water', s0: m.westB + 44, s1: m.home + 24, side: -1, w: 5, nodes: [{ x: -288, z: 136, y: 8 }, { x: -262, z: 210, y: 8 }], flood: [0.22, 0.8], gifts: [[0.62, 3]] },
  ],
  zones: (m, L) => {
    planks = [m.bridgeA - 24, m.bridgeB + 24];
    frozen = [[210, m.eastB - 90], [m.north + 40, m.bridgeA - 24], [m.bridgeB + 24, m.sweep - 90], [m.sweep, m.westB - 40], [m.home + 60, L - 110]].map(([s0, s1]) => ({ type: 'ice', s0, s1 }));
    return [
      { type: 'crowd', s0: L - 90, s1: L + 90 }, ...frozen,
      // open water under the red bridge: marks of no length keep the land from rising under its arches
      ...Array.from({ length: Math.ceil((m.bridgeB - m.bridgeA + 40) / 12) }, (_, i) => ({ type: 'gap', s0: m.bridgeA - 20 + i * 12, s1: m.bridgeA - 19.6 + i * 12 })),
    ];
  },
  place: (m, L) => ({
    pads: [[150, -5], [m.eastA + 20, 4], [m.eastB, 0], [m.bridge - 70, 0], [m.sweep + 90, -5], [m.westB - 10, 0], [m.home + 90, 5]],
    gifts: [[215, 11], [m.eastB - 110, 10], [m.bridgeA - 30, 10], [m.sweep - 90, 11], [m.westB - 50, 10], [L - 70, 11]],
    hazards: [
      { type: 'daikon', s: m.north + 60, x: -4 },
      { type: 'whirl', s: m.sweep + 120 },
      { type: 'lantern', s: m.westB + 90, n: 2, gap: 28 },
    ],
    objects: [
      { type: 'pins', s: 300, x: 4 }, { type: 'pins', s: 312, x: -5 },
      { type: 'sumo', s: m.eastA + 90 },
      { type: 'daikon', s: m.bridgeB + 60, x: 4 }, { type: 'daikon', s: m.bridgeB + 80, x: -4 },
      { type: 'umbrella', s: m.sweep + 40, x: 5 },
      { type: 'pins', s: m.home + 130, x: 0 },
    ],
  }),
  theme: { set: 'glass', land: 3, ground: { sea: 1.5, reach: 40, hill: 0, steep: 0.6 }, deck: glassDeck, hr: 46, seed: 31, crowd: [0xd63a22, 0xfaf6ee, 0x2c3d6e, 0x3f9ec0, 0xe8a23a], plants: { a: ['pine', 'pine', 'cedar'], b: ['cedar', 'pine'], low: ['moss', 'fern'], line: 0.2, wild: 240 }, skip: ['hero', 'sea', 'piers', 'marks', 'kites', 'strings', 'torii', 'dress', 'petals'] },
};

/* ---------- Snow Monkey Pass ---------- */
const monkey = {
  name: 'Snow Monkey Pass', jp: '雪猿峠', length: 2900, print: 'winter', music: 'eight',
  blurb: 'Downhill all the way, past monkeys sitting in hot water. To get back up, climb into the cannon.',
  nodes: () => nodes([
    [180, -302, 66, 10.5, 'start'], [70, -306, 64, 10.5], [-40, -298, 61, 10], [-150, -310, 58, 10, 'topA'], [-250, -272, 54, 10], [-272, -182, 50, 10], [-190, -124, 46, 10, 'topB'],
    [-78, -136, 43, 10, 'ridgeA'], [34, -112, 41, 10], [82, -38, 37, 10, 'bulge'], [28, 36, 34, 10], [-80, 40, 31, 10, 'ridgeB'], [-180, 20, 28, 10.5, 'poolA'], [-282, 50, 25, 10.5], [-328, 140, 21, 11], [-280, 236, 17, 10.5],
    [-180, 252, 15, 10.5, 'poolB'], [-86, 192, 14, 10], [4, 170, 13, 10], [92, 222, 12, 10, 'low'], [182, 290, 11, 10.5], [282, 288, 10, 11], [350, 236, 10, 11],
    [368, 150, 10, 11, 'gun'], [370, 40, 28, 11], [368, -76, 50, 11], [362, -180, 64, 11, 'gunEnd'], [330, -268, 68, 11], [264, -302, 68, 10.5],
  ]),
  branches: (m, L) => [
    { id: 'trail', hint: 'mud, hold BOOST', soft: 0.34, pace: 0.96, name: 'Monkey Trail', jp: '猿の抜け道', kind: 'mud', s0: m.topA - 24, s1: m.topB + 10, side: -1, w: 4.8, nodes: [{ x: -186, z: -218, y: 52 }], gifts: [[0.5, 3]] },
    { id: 'gorge', hint: 'gorge, needs speed', pace: 0.88, name: 'Banana Gorge', jp: '猿飛び谷', kind: 'leap', s0: m.ridgeA - 4, s1: m.ridgeB + 6, side: 1, w: 5.2, nodes: [{ x: -26, z: -66, y: 40 }, { x: -30, z: -10, y: 34 }], ramp: [0.33, 0.47], gap: [0.47, 0.63], pads: [[0.24, 0]] },
    { id: 'bath', hint: 'through the bath, best for Koi', pace: 0.9, drag: 2.2, name: 'Monkey Bath', jp: '猿の湯', kind: 'water', s0: m.poolA - 6, s1: m.poolB + 18, side: -1, w: 5.2, nodes: [{ x: -222, z: 104, y: 22 }, { x: -214, z: 180, y: 18 }], flood: [0.24, 0.78], gifts: [[0.5, 3]] },
  ],
  zones: (m, L) => [
    { type: 'crowd', s0: L - 70, s1: L + 110 },
    { type: 'cannon', s0: m.gun, s1: m.gunEnd, h: 26 },
    // a ravine under the flight: marks of no length keep the land from rising to the road that is not there
    ...Array.from({ length: Math.max(0, Math.ceil((m.gunEnd - m.gun - 50) / 12)) }, (_, i) => ({ type: 'gap', s0: m.gun + 22 + i * 12, s1: m.gun + 22.4 + i * 12 })),
    { type: 'ice', s0: m.bulge - 40, s1: m.bulge + 60, k: 0.8 },
    { type: 'ice', s0: m.low - 30, s1: m.low + 90 },
  ],
  place: (m, L) => ({
    pads: [[140, 0], [m.topB + 40, 4], [m.ridgeB + 30, -4], [m.poolB + 70, 0], [m.gun - 50, 0], [m.gunEnd + 24, 4]],
    gifts: [[250, 9], [m.ridgeA - 46, 9], [m.ridgeB + 70, 9], [m.poolA - 40, 9], [m.low + 30, 9], [m.gun - 24, 9]],
    hazards: [
      { type: 'daruma', s0: m.topA + 90, s1: m.topA - 90 },
      { type: 'whirl', s: m.topB + 90 },
      { type: 'daruma', s0: m.poolA - 30, s1: m.ridgeB + 30 },
      { type: 'lantern', s: m.low - 20, n: 2, gap: 26 },
      { type: 'daruma', s0: m.gun - 90, s1: m.low + 60 },
    ],
    objects: [
      { type: 'pins', s: 350, x: -3 },
      { type: 'daikon', s: m.bulge + 20, x: -3 }, { type: 'daikon', s: m.bulge + 34, x: 3 },
      { type: 'drum', s: m.poolB + 120, x: 0 },
      { type: 'umbrella', s: m.ridgeA + 40, x: 4 },
      { type: 'sumo', s: m.low + 130 },
    ],
  }),
  theme: { set: 'monkey', land: 2, ground: { sea: -30, reach: 110, hill: 22, steep: 1.1 }, hr: 44, seed: 47, deck: (s) => (s < 260 || s > 2560 ? 'stone' : 'snow'), crowd: [0xd63a22, 0x2c3d6e, 0x8a5a44, 0xf2e6cc, 0x3f8a6a], plants: { a: ['cedar', 'cedar', 'pine'], b: ['cedar', 'bamboo', 'pine'], low: ['fern', 'moss', 'fern'], line: 0.85, wild: 320 }, skip: ['hero', 'marks', 'kites', 'torii', 'petals'] },
};

/* ---------- Maple Switchbacks ---------- */
// Two ladders of hairpins: up the west one, along the top under the tea house, down the east one.
const maple = {
  name: 'Maple Switchbacks', jp: '紅葉坂', length: 2400, print: 'sunset', music: 'spine',
  blurb: 'Six hairpins stacked on one red mountain. The mud between them is technically a road.',
  nodes: () => nodes([
    [130, 230, 8, 10, 'start'], [10, 230, 8, 10], [-130, 232, 9, 10], [-214, 232, 10, 10],
    arc(-258, 191, 41, -90, -270, 5, 12, 20, 10),
    [-202, 150, 22, 9, 'cutA0'], [-168, 150, 23, 9], [-132, 150, 25, 9],
    arc(-98, 120, 30, -90, 90, 4, 27, 33, 9.5),
    [-132, 90, 35, 9], [-168, 90, 36, 9], [-202, 90, 38, 9, 'cutA1'],
    arc(-254, 60, 30, -90, -270, 4, 41, 47, 9.5),
    [-190, 30, 49, 9.5], [-90, 34, 53, 10], [10, 20, 58, 10, 'house'], [110, 34, 55, 10], [210, 30, 51, 9.5, 'top'],
    arc(274, 60, 30, 90, -90, 4, 49, 43, 9.5),
    [198, 90, 41, 9, 'cutB0'], [162, 90, 39, 9], [126, 90, 37, 9],
    arc(94, 120, 30, 90, 270, 4, 35, 29, 9.5),
    [126, 150, 27, 9], [162, 150, 25, 9], [198, 150, 24, 9, 'cutB1'],
    arc(266, 191, 41, 90, -90, 5, 20, 11, 10),
    [186, 232, 9, 10],
  ]),
  branches: (m, L) => [
    { id: 'ladder', hint: 'steep mud, hold BOOST', soft: 0.34, pace: 0.95, name: 'Badger Scramble', jp: '狸の抜け道', kind: 'mud', s0: m.cutA0, s1: m.cutA1, side: -1, w: 4.6, nodes: [{ x: -128, z: 134, y: 29 }, { x: -128, z: 106, y: 31 }], stub: 20, round: 14 },
    { id: 'slide', hint: 'mud slide, hold BOOST', soft: 0.34, pace: 0.95, name: 'Leaf Slide', jp: '落葉すべり', kind: 'mud', s0: m.cutB0, s1: m.cutB1 - 0, side: -1, w: 4.6, nodes: [{ x: 124, z: 106, y: 32 }, { x: 124, z: 134, y: 30 }], stub: 20, round: 14 },
  ],
  zones: (m, L) => [{ type: 'crowd', s0: L - 80, s1: L + 70 }],
  place: (m, L) => ({
    pads: [[60, 3], [200, -3], [m.cutA1 + 30, 0], [m.house - 70, 0], [m.house + 70, 3], [m.cutB0 - 40, 0]],
    gifts: [[110, 9], [m.cutA0 - 30, 8], [m.house - 120, 9], [m.top - 10, 9], [m.cutB0 - 30, 8], [m.cutB1 + 40, 9]],
    hazards: [
      { type: 'daikon', s: 300, x: 3 },
      { type: 'daruma', s0: m.house - 20, s1: m.house - 140 },
      { type: 'lantern', s: m.house + 90, n: 2, gap: 24 },
    ],
    objects: [
      { type: 'koinobori', s: m.house + 30, x: -3 },
      { type: 'drum', s: m.cutA1 - 4, x: 3 },
      { type: 'umbrella', s: m.top - 60, x: 4 },
      { type: 'daikon', s: L - 60, x: -4 },
    ],
  }),
  theme: { set: 'maple', land: 2, ground: { sea: -34, reach: 110, hill: 20, steep: 1.3 }, hr: 70, seed: 59, deck: (s) => (s > 1230 && s < 1390 ? 'plank' : 'asphalt'), crowd: [0xd63a22, 0xe8842a, 0xf4c860, 0x2c3d6e, 0x6f9a4a], plants: { a: ['maple', 'maple', 'maple_orange'], b: ['maple_orange', 'maple', 'cedar'], low: ['fern', 'azalea', 'moss'], line: 0.8, wild: 420 }, skip: ['hero', 'marks', 'kites', 'torii', 'sea'] },
};

/* ---------- Petal Speedway ---------- */
// An egg: a wide fast end in the west, a tighter one in the east, and the cherry tree in the middle.
const petals = {
  name: 'Petal Speedway', jp: '花の速道', length: 1950, print: 'noon', music: 'eight',
  blurb: 'A small pink bowl. Nowhere to hide, and everybody is right behind you.',
  nodes: () => nodes([
    [72, 149, 8, 13, 'start'], [180, 132, 10, 13, 'inA'],
    arc(274, 0, 115, -82, 82, 6, 13, 13, 13),
    [180, -132, 11, 13, 'outA'], [72, -149, 10, 13, 'back'],
    mark(arc(-144, 0, 175, 96, 264, 8, 10, 8, 13), 0, 'bigA'),
    [-36, 166, 8, 13, 'bigB'],
  ]),
  branches: (m, L) => [
    { id: 'thread', hint: 'thin line, jump, needs speed', pace: 0.86, take: 0.45, name: 'Petal Thread', jp: '花の一筋', kind: 'leap', s0: m.inA + 8, s1: m.outA + 4, side: -1, w: 3.8, nodes: [{ x: 257, z: 48, y: 13 }, { x: 257, z: -48, y: 13 }], ramp: [0.3, 0.45], gap: [0.45, 0.62], pads: [[0.2, 0]] },
    { id: 'roots', hint: 'mud past the trunk, hold BOOST', soft: 0.4, pace: 0.95, name: 'Root Cut', jp: '根の道', kind: 'mud', take: 0.25, s0: m.back + 30, s1: m.bigB - 40, side: -1, w: 4.6, nodes: [{ x: -205, z: -78, y: 9 }, { x: -205, z: 78, y: 9 }], gifts: [[0.5, 3]] },
  ],
  zones: (m, L) => [{ type: 'crowd', s0: L - 130, s1: L + 100 }],
  place: (m, L) => ({
    pads: [[110, -7], [110, 7], [m.outA + 40, 0], [m.back + 80, -8], [m.bigA + 90, 8], [m.bigA + 190, -8], [m.bigB, 0]],
    gifts: [[180, 12], [m.outA + 10, 12], [m.bigA + 130, 12], [L - 80, 12]],
    hazards: [{ type: 'daikon', s: m.bigA + 240, x: 6 }],
    objects: [
      { type: 'koinobori', s: m.outA + 90, x: 6 },
      { type: 'umbrella', s: m.bigA + 50, x: -8 },
      { type: 'drum', s: m.bigB - 60, x: 8 },
    ],
  }),
  theme: { set: 'petals', land: 1, ground: { sea: -14, reach: 130, hill: 8, steep: 0.5 }, hr: 40, seed: 67, crowd: [0xff9ab4, 0xffd6de, 0xd63a22, 0xfaf6ee, 0x3a62b4], plants: { a: ['cherry', 'cherry', 'cherry'], b: ['cherry', 'cherry', 'pine'], low: ['azalea', 'camellia', 'azalea', 'fern'], line: 0.95, wild: 340 }, skip: ['hero', 'marks', 'kites', 'torii', 'strings'] },
};

export default { glass, monkey, maple, petals };
