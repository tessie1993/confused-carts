// Things Too Big: four roads where something next to you is far too large, or you are far too small.
// Nodes are [x, z, height, half width, mark]; K stretches the drawing to about its lap length.
const draw = (K, rows) => () => rows.map(([x, z, y, w, mark]) => ({ x: x * K, z: z * K, y, w, mark }));
const by = (K, x, z, y) => ({ x: x * K, z: z * K, y });
const crowd = (L) => ({ type: 'crowd', s0: L - 120, s1: L + 76 });
// a jump off a lip at s: ramp, then nothing
const jump = (s, len = 46) => [{ type: 'ramp', s0: s - 44, s1: s, h: 3.6 }, { type: 'gap', s0: s, s1: s + len }];

const K1 = 1.2, K2 = 1.33, K3 = 1.3, K4 = 1.22;

export default {
  // Shaped like a spoon: a long table, and a round way about the cat at the end of it.
  teahouse: {
    name: "The Giant's Tea", jp: '巨人の茶会', length: 2300, print: 'sunset', music: 'big',
    blurb: 'You are the size of a mouse. The cat is asleep. Drive as if you want it to stay that way.',
    theme: { set: 'teahouse', land: 3, ground: { sea: -6, reach: 40, hill: 0, steep: 1 }, hr: 40, seed: 61, crowd: [0xd63a22, 0xf2e6cc, 0x2c3d6e, 0x6f9a4a, 0xe8a23a], plants: { a: ['bamboo'], b: ['bamboo'], low: ['moss'], line: 0, wild: 0 }, deck: (s) => (s > 600 && s < 1350 ? 'plank' : 'tatami'), surfaces: ['tatami', 'plank'], skip: ['hero', 'sea', 'land', 'clouds', 'birds', 'lamps', 'marks', 'kites', 'torii', 'piers', 'strings', 'petals', 'dress'] },
    nodes: draw(K1, [
      [-150, 56, 4, 10, 'start'], [-60, 40, 4, 10], [40, 30, 4, 10], [150, 30, 4, 10, 'mat'], [236, 22, 6, 10], [290, -12, 12, 10], [288, -62, 20, 10], [246, -92, 27, 10],
      [188, -90, 30, 10, 'table'], [140, -56, 30, 9.5], [96, -36, 30, 9.5], [40, -40, 30, 9.5], [0, -68, 30, 10], [-40, -86, 30, 10, 'pot0'],
      [-120, -88, 30, 10], [-200, -90, 30, 10, 'pot1'], [-264, -94, 30, 10], [-312, -102, 30, 10.5, 'edge'], [-378, -124, 23, 11], [-446, -138, 17, 10.5],
      [-532, -102, 11, 10], [-582, -20, 7, 10, 'cat0'], [-584, 76, 4, 10], [-536, 156, 4, 10], [-448, 196, 4, 10], [-354, 176, 4, 10, 'cat1'], [-268, 108, 4, 10], [-214, 72, 4, 10],
    ]),
    branches: (m) => [
      // a ruler laid across the corner
      { id: 'ruler', hint: 'thin ruler, no rails to spare', name: 'Ruler Ramp', jp: '定規の坂', kind: 'market', pace: 0.94, take: 0.45, s0: m.mat - 40, s1: m.table - 10, side: -1, w: 4.4, nodes: [by(K1, 212, -4, 11), by(K1, 240, -56, 22)], gifts: [[0.5, 2.6]] },
      // two chopsticks over the soup bowl, with a bit missing
      { id: 'chopsticks', hint: 'chopsticks, one jump', name: 'Chopstick Bridge', jp: '箸の橋', kind: 'leap', take: 0.55, pace: 1.02, s0: m.table - 20, s1: m.pot0 - 10, side: 1, w: 4.6, nodes: [by(K1, 128, -100, 33), by(K1, 66, -106, 34), by(K1, 6, -102, 32)], ramp: [0.38, 0.52], gap: [0.52, 0.66], pads: [[0.24, 0]] },
      // straight through the sweet bean paste, past the whiskers
      { id: 'paste', hint: 'bean paste, hold BOOST', name: 'Bean Paste', jp: '餡の近道', kind: 'mud', soft: 0.4, pace: 0.96, s0: m.cat0 - 40, s1: m.cat1 + 40, side: -1, w: 4.8, nodes: [by(K1, -506, 24, 5), by(K1, -480, 110, 4)], gifts: [[0.5, 3]] },
    ],
    zones: (m, L) => [
      crowd(L),
      { type: 'tunnel', s0: m.pot0 + 24, s1: m.pot1 - 24, r: 12.5, hw: 19.5 },
      ...jump(m.edge, 46),
    ],
    place: (m, L) => ({
      pads: [[170, 0], [m.mat + 60, -3], [m.table + 40, 4], [m.pot1 + 20, 0], [m.edge + 110, -4], [m.cat1 + 90, 3]],
      gifts: [[m.mat - 80, 9], [m.table - 60, 9], [m.pot0 - 60, 9], [m.pot1 + 40, 9], [m.cat0 - 80, 9], [m.cat1 + 130, 9]],
      hazards: [
        { type: 'daruma', s0: m.table - 90, s1: m.table - 260 },
        { type: 'whirl', s: m.table + 110 },
        { type: 'lantern', s: m.pot1 + 4, n: 2, gap: 24 },
        { type: 'cat', s: m.cat0 + 110, side: -1 },
      ],
      objects: [
        { type: 'pins', s: 240, x: 3 }, { type: 'daikon', s: m.mat + 30, x: -4 }, { type: 'drum', s: m.table + 20, x: -3 },
        { type: 'shoji', s: m.cat0 + 30 }, { type: 'daikon', s: m.cat1 + 50, x: 3 }, { type: 'daikon', s: m.cat1 + 62, x: -3 },
        { type: 'umbrella', s: L - 190, x: -5 },
      ],
    }),
  },
  // A long whale of a loop: the sea beside it, the back over it, and the tail that sends you home.
  whale: {
    name: "Whale's Back", jp: '鯨の背', length: 2500, print: 'dawn', music: 'big',
    blurb: 'The hill is alive and it has not noticed you. Please keep it that way until the tail.',
    theme: { set: 'whale', land: 3, ground: { sea: -4, reach: 40, hill: 0, steep: 1 }, hr: 40, seed: 67, crowd: [0x2c3d6e, 0xf2e6cc, 0x2f86a4, 0xd63a22, 0xf2e6cc], plants: { a: ['pine'], b: ['pine'], low: ['moss'], line: 0, wild: 0 }, deck: 'plank', surfaces: ['plank'], skip: ['hero', 'land', 'lamps', 'marks', 'kites', 'strings', 'petals', 'dress', 'torii'] },
    nodes: draw(K2, [
      [-200, 110, 6, 10, 'start'], [-110, 112, 6, 10, 'fin0'], [-34, 162, 6, 10], [44, 180, 6, 10], [116, 170, 6, 10], [186, 176, 7, 10, 'fin1'],
      [282, 164, 9, 10, 'jaw'], [354, 102, 13, 10], [372, 10, 21, 10], [328, -62, 30, 10], [240, -80, 38, 10, 'head'],
      [150, -64, 48, 10, 'hole0'], [92, -98, 54, 9.5], [24, -104, 57, 9.5, 'crest'], [-36, -78, 55, 9.5], [-84, -36, 49, 10, 'hole1'],
      [-150, -22, 40, 9.5], [-214, -14, 33, 10, 'fling'], [-290, -40, 32, 10], [-372, -112, 26, 10], [-424, -70, 22, 10], [-374, 18, 17, 10], [-428, 90, 12, 10], [-420, 168, 7, 10], [-336, 176, 6, 11, 'splash'], [-264, 126, 6, 10.5],
    ]),
    branches: (m) => [
      // over the flipper: barnacles all the way
      { id: 'barnacle', hint: 'barnacles, hold BOOST', name: 'Barnacle Row', jp: '藤壺の道', kind: 'mud', soft: 0.42, pace: 0.96, s0: m.fin0 - 20, s1: m.fin1 + 20, side: -1, w: 4.8, nodes: [by(K2, -20, 110, 9), by(K2, 70, 112, 10)], gifts: [[0.5, 3]] },
      // in at the mouth, out on top of the head
      { id: 'gullet', hint: 'in the mouth, wet', name: 'Down the Hatch', jp: '鯨の口', kind: 'water', pace: 1.04, drag: 2.2, soft: 0.3, s0: m.jaw - 50, s1: m.head - 10, side: -1, w: 5.2, nodes: [by(K2, 290, 78, 14), by(K2, 280, 4, 27)], flood: [0.14, 0.5], gifts: [[0.6, 3]] },
      // straight over the blowhole
      { id: 'blowhole', hint: 'over the spout, needs speed', name: 'Blowhole Hop', jp: '潮吹き飛び', kind: 'leap', take: 0.5, pace: 1, s0: m.hole0 - 10, s1: m.hole1 + 10, side: -1, w: 5, nodes: [by(K2, 84, -42, 58), by(K2, 24, -38, 62), by(K2, -30, -34, 58)], ramp: [0.36, 0.5], gap: [0.5, 0.65], pads: [[0.22, 0]] },
    ],
    zones: (m, L) => [
      crowd(L),
      { type: 'tide', s0: m.fin1 - 130, s1: m.fin1 - 40, period: 13 },
      { type: 'cannon', s0: m.fling + 10, s1: m.splash - 20, h: 26 },
    ],
    more: (m) => [{ type: 'kettle', s: m.crest - 6, x: -3 }, { type: 'kettle', s: m.crest + 26, x: 4 }, { type: 'frog', s: m.head + 20 }, { type: 'kappa', s: m.fin0 + 40, x: 3 }],
    place: (m, L) => ({
      pads: [[170, 0], [m.fin1 + 30, -4], [m.head + 30, 3], [m.hole1 + 40, 0], [m.splash + 40, 0], [L - 100, 4]],
      gifts: [[m.fin0 - 80, 9], [m.jaw - 90, 9], [m.head + 50, 9], [m.hole1 + 70, 9], [m.splash + 80, 9]],
      hazards: [
        { type: 'whirl', s: m.fin0 + 130 },
        { type: 'daruma', s0: m.head - 20, s1: m.head - 170 },
        { type: 'lantern', s: m.hole1 + 90, n: 2, gap: 22 },
        { type: 'cat', s: m.splash + 140, side: 1 },
      ],
      objects: [
        { type: 'daikon', s: 240, x: 3 }, { type: 'umbrella', s: m.fin1 + 70, x: -5 }, { type: 'koinobori', s: m.crest + 60, x: -2 },
        { type: 'pins', s: m.hole1 + 30, x: 3 }, { type: 'drum', s: m.splash + 110, x: 0 },
      ],
    }),
  },
  // A bolt of lightning out, and the long way round home.
  drums: {
    name: 'Thunder Drums', jp: '雷太鼓', length: 2300, print: 'storm', music: 'big',
    blurb: 'Drums, clouds, and very little gravity. The thunder is not angry with you. It is practising.',
    theme: { set: 'drums', land: 2, ground: { sea: -46, reach: 40, hill: 0, steep: 1 }, hr: 40, seed: 71, crowd: [0xd63a22, 0xf4c860, 0x2c3d6e, 0xf2e6cc, 0x7a5aa0], plants: { a: ['pine'], b: ['pine'], low: ['moss'], line: 0, wild: 0 }, deck: 'cloud', surfaces: ['cloud'], skip: ['hero', 'sea', 'land', 'birds', 'lamps', 'marks', 'kites', 'piers', 'strings', 'petals', 'dress', 'torii'] },
    nodes: draw(K3, [
      [-20, 244, 24, 10.5, 'start'], [-12, 176, 24, 10.5], [16, 126, 26, 10.5, 'bolt0'], [64, 66, 28, 11], [112, 6, 30, 10.5], [146, -38, 30, 10], [144, -72, 30, 10], [110, -82, 30, 10, 'kink'], [60, -76, 30, 10], [38, -98, 30, 10],
      [50, -136, 30, 10, 'bolt1'], [84, -194, 32, 11], [124, -262, 34, 10.5], [158, -316, 34, 10], [150, -356, 34, 10, 'tip'], [104, -374, 33, 10], [30, -356, 32, 10], [-56, -292, 30, 10, 'west0'],
      [-124, -218, 28, 10.5], [-170, -124, 26, 11], [-192, -30, 24, 11], [-196, 56, 22, 10.5, 'west1'], [-186, 144, 22, 10], [-152, 244, 23, 10], [-98, 300, 24, 10], [-42, 296, 24, 10.5],
    ]),
    branches: (m) => [
      // wading through a cloud
      { id: 'cloudcut', hint: 'soft cloud, hold BOOST', name: 'Through the Cloud', jp: '雲抜け', kind: 'mud', soft: 0.4, pace: 0.96, s0: m.kink - 150, s1: m.kink + 60, side: -1, w: 4.8, nodes: [by(K3, 114, -44, 30)], gifts: [[0.5, 3]] },
      // the high bolt: skips the whole tip
      { id: 'zap', hint: 'one big jump', name: 'Short Circuit', jp: '稲妻の近道', kind: 'leap', take: 0.45, pace: 0.95, s0: m.tip - 150, s1: m.west0 - 20, side: -1, w: 5, nodes: [by(K3, 100, -300, 36), by(K3, 50, -312, 35)], ramp: [0.38, 0.52], gap: [0.52, 0.68], pads: [[0.24, 0]] },
      // a second row of drums, small ones, each a bounce
      { id: 'roll', hint: 'bouncy drums', name: 'Drum Roll', jp: '連打の道', kind: 'high', take: 0.45, pace: 1.02, s0: m.west0 + 30, s1: m.west1 + 40, side: -1, w: 5.4, nodes: [by(K3, -116, -126, 30), by(K3, -138, -30, 30), by(K3, -142, 56, 27)], objects: [0.24, 0.34, 0.44, 0.54, 0.64, 0.74].map((f, i) => ({ type: 'drum', f, x: i % 2 ? 1.6 : -1.6 })) },
    ],
    zones: (m, L) => [
      crowd(L),
      ...[m.bolt0 + 90, m.bolt1 + 110, m.west1 - 150].flatMap((s) => [...jump(s, 52), { type: 'low', s0: s - 30, s1: s + 100 }]),
    ],
    place: (m, L) => ({
      pads: [[165, 0], [m.bolt0, 0], [m.bolt1 - 10, 0], [m.tip + 60, 4], [m.west1 - 240, 0], [L - 110, -4]],
      gifts: [[m.bolt0 - 40, 9], [m.kink - 190, 9], [m.tip - 120, 9], [m.west0 - 60, 9], [m.west1 + 80, 9]],
      hazards: [
        { type: 'bell', s: m.kink + 10 },
        { type: 'lantern', s: m.tip + 10, n: 2, gap: 24 },
        { type: 'daruma', s0: m.west1 + 250, s1: m.west1 + 90 },
      ],
      objects: [
        { type: 'drum', s: 215, x: -3 }, { type: 'drum', s: 235, x: 3 }, { type: 'daikon', s: m.kink - 20, x: 3 },
        { type: 'umbrella', s: m.bolt1 - 60, x: -4 }, { type: 'pins', s: m.west0 + 20, x: 2 }, { type: 'drum', s: m.west1 + 40, x: 0 },
      ],
    }),
  },
  // One wave, stopped in the middle of falling on everybody.
  greatwave: {
    name: 'Under the Great Wave', jp: '大波の下', length: 2400, print: 'noon', music: 'big',
    blurb: 'A very large wave has stopped just short of landing. Nobody knows for how long, so hurry.',
    theme: { set: 'greatwave', land: 3, ground: { sea: -6, reach: 40, hill: 0, steep: 1 }, hr: 40, seed: 73, crowd: [0x2c3d6e, 0xf2e6cc, 0xd63a22, 0x2f86a4, 0xf4c860], plants: { a: ['pine'], b: ['pine'], low: ['moss'], line: 0, wild: 0 }, deck: 'plank', surfaces: ['plank'], skip: ['hero', 'land', 'lamps', 'marks', 'kites', 'strings', 'petals', 'dress', 'torii'] },
    nodes: draw(K4, [
      [-200, 200, 6, 10, 'start'], [-100, 208, 6, 10], [0, 212, 6, 10, 'wash0'], [104, 204, 7, 10], [194, 166, 8, 10], [250, 96, 10, 10, 'wash1'],
      [262, 14, 12, 10, 'wave0'], [240, -76, 14, 10], [180, -148, 15, 10], [96, -196, 15, 10], [4, -214, 15, 10], [-84, -212, 14, 10, 'wave1'],
      [-180, -204, 11, 10], [-270, -170, 9, 10], [-318, -98, 8, 10, 'boat0'], [-296, -30, 8, 10], [-236, -14, 8, 10], [-180, -36, 9, 10], [-146, 4, 9, 10], [-178, 48, 8, 10], [-246, 74, 8, 10, 'boat1'], [-306, 126, 7, 10], [-318, 176, 6, 10], [-276, 200, 6, 10],
    ]),
    branches: (m) => [
      // cut the corner through the backwash
      { id: 'backwash', hint: 'wade the backwash', name: 'Backwash', jp: '引き波', kind: 'water', pace: 1.02, drag: 2.3, soft: 0.3, s0: m.wash0 + 20, s1: m.wash1 + 50, side: -1, w: 5.2, nodes: [by(K4, 118, 150, 6), by(K4, 184, 100, 9)], flood: [0.2, 0.8], gifts: [[0.55, 3]] },
      // over the top of the thing
      { id: 'crest', hint: 'over the top, jump the foam', name: 'Ride the Crest', jp: '波頭越え', kind: 'leap', take: 0.45, pace: 1.04, s0: m.wave0 - 60, s1: m.wave1 + 80, side: -1, w: 5, nodes: [by(K4, 212, -20, 30), by(K4, 168, -98, 48), by(K4, 84, -154, 54), by(K4, -8, -168, 48), by(K4, -92, -154, 30)], ramp: [0.44, 0.54], gap: [0.54, 0.65], pads: [[0.34, 0]], gifts: [[0.24, 3]] },
      // boats that stopped mid bob make a road
      { id: 'boats', hint: 'hop along the boats', name: 'Boat Hop', jp: '舟渡り', kind: 'leap', take: 0.5, pace: 0.98, s0: m.boat0 - 40, s1: m.boat1 + 70, side: 1, w: 5, nodes: [by(K4, -346, -34, 10), by(K4, -340, 60, 10)], ramp: [0.38, 0.52], gap: [0.52, 0.66], pads: [[0.24, 0]] },
    ],
    zones: (m, L) => [
      crowd(L),
      { type: 'tunnel', s0: m.wave0 + 30, s1: m.wave1 - 20, r: 12.5, hw: 19.5 },
      { type: 'tide', s0: m.wave1 + 110, s1: m.wave1 + 200, period: 12 },
    ],
    more: (m) => [{ type: 'whale', s: m.wave1 + 40, x: -2 }, { type: 'kappa', s: m.boat1 + 40, x: 3 }],
    place: (m, L) => ({
      pads: [[175, 0], [m.wave0 - 10, 3], [m.wave0 + 140, 15], [m.wave0 + 230, -15], [m.wave1 + 20, 0], [m.boat1 + 60, -3]],
      gifts: [[m.wash0 - 70, 9], [m.wave0 - 100, 9], [m.wave0 + 190, 15], [m.wave1 + 70, 9], [m.boat0 - 70, 9], [m.boat1 + 80, 9]],
      hazards: [
        { type: 'whirl', s: m.wash0 + 40 },
        { type: 'daruma', s0: m.wave1 - 40, s1: m.wave0 + 80 },
        { type: 'whirl', s: m.boat0 + 60 },
        { type: 'lantern', s: m.boat1 + 110, n: 2, gap: 24 },
      ],
      objects: [
        { type: 'daikon', s: 225, x: -3 }, { type: 'koinobori', s: m.wave0 - 80, x: 4 }, { type: 'drum', s: m.wave1 + 150, x: 2 },
        { type: 'umbrella', s: m.boat0 - 30, x: -5 }, { type: 'pins', s: m.boat0 + 120, x: 3 },
      ],
    }),
  },
};
