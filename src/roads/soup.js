// Soup to Start: four friendly roads with one big idea each.
// Nodes are [x, z, height, half width, mark]; K stretches the drawing to about its lap length.
const draw = (K, rows) => () => rows.map(([x, z, y, w, mark]) => ({ x: x * K, z: z * K, y, w, mark }));
const by = (K, x, z, y) => ({ x: x * K, z: z * K, y });

// Broth currents: stretches of 62 m where one half carries you and the other holds you, then they change sides.
const broth = (s0, n, first = 1) => Array.from({ length: n }, (_, i) => {
  const a = s0 + i * 62, fast = (i % 2 ? -1 : 1) * first, half = (sd, v) => ({ type: 'current', s0: a, s1: a + 56, x0: sd > 0 ? 0.08 : -1, x1: sd > 0 ? 1 : -0.08, v });
  return [half(fast, 12), half(-fast, -9)];
}).flat();

const K1 = 1.3, K2 = 1.05, K3 = 1.3, K4 = 1.43;

export default {
  noodle: {
    name: 'Noodle Canal', jp: '饂飩運河', length: 2200, print: 'noon', music: 'river',
    blurb: 'Lunch is bigger than you. Stay in the fast broth, or take the noodle and hope it is cooked.',
    theme: { set: 'noodle', land: 0, ground: { sea: -14, reach: 34, hill: 5, steep: 0.8 }, hr: 46,
      // the noodle bridge stands in open air: the bowl is under it, not a hill
      spans: (track) => track.branches.filter((b) => b.id === 'chopsticks').flatMap((b) => [[b.n, b.s0 + 24, b.s1 - 24], [0, b.s0 + 10, b.s1 - 10]]), seed: 17, crowd: [0xd63a22, 0xf2e6cc, 0x2c3d6e, 0xe8a23a, 0x2f7a5a], plants: { a: ['pine', 'maple_orange', 'pine'], b: ['bamboo', 'pine', 'maple'], low: ['azalea', 'fern', 'camellia'], line: 0.6, wild: 160 }, deck: (s) => (s > 590 && s < 900 ? 'plank' : 'asphalt'), surfaces: ['plank'], // boards over the wavy stretch of canal
      skip: ['hero', 'kites', 'marks', 'strings'] },
    nodes: draw(K1, [
      [262, 90, 8, 10, 'start'], [262, 0, 8, 10], [262, -80, 8, 10], [256, -150, 9, 10, 'canalEnd'],
      [230, -205, 11, 10], [182, -232, 13, 10, 'chili0'], [136, -214, 14, 10], [116, -138, 15, 10], [70, -106, 16, 10.5, 'bulge'], [26, -136, 17, 10],
      [4, -215, 18, 10, 'chili1'], [-44, -240, 19, 10.5], [-92, -206, 21, 11, 'bowlA'],
      [-157, -191, 22, 11, 'bridge0'], [-211, -156, 23, 11], [-234, -94, 23, 11, 'west'], [-218, -30, 23, 11], [-168, 8, 23, 11], [-108, 14, 22, 11, 'bridge1'],
      [-48, 0, 20, 10.5], [0, 20, 18, 10, 'ladle0'], [38, 66, 16, 10], [52, 130, 14, 10], [56, 196, 12, 10, 'south'], [100, 224, 10, 10], [186, 224, 9, 10, 'ladle1'], [248, 198, 8, 10],
    ]),
    branches: (m) => [
      // mud straight across the wavy noodle: shorter, but you sink without a boost
      { id: 'chili', hint: 'chili paste, hold BOOST', name: 'Chili Paste', jp: '辣油の近道', kind: 'mud', soft: 0.42, pace: 0.95, s0: m.chili0, s1: m.chili1, side: 1, w: 4.8, nodes: [by(K1, 98, -234, 16)], gifts: [[0.5, 3]] },
      // one noodle across the giant bowl, broken in the middle
      { id: 'chopsticks', hint: 'thin noodle, one jump', name: 'Noodle Bridge', jp: '麺の橋', kind: 'leap', take: 0.45, pace: 0.96, s0: m.bridge0, s1: m.bridge1, side: -1, w: 4.4, nodes: [by(K1, -152, -122, 25), by(K1, -140, -62, 25)], ramp: [0.4, 0.54], gap: [0.54, 0.68], pads: [[0.3, 0]] },
      // fling yourself off the ladle over the small bowl
      { id: 'ladle', hint: 'ladle jump, needs speed', name: 'Ladle Fling', jp: 'お玉投げ', kind: 'leap', pace: 1.08, s0: m.ladle0, s1: m.ladle1, side: -1, w: 5, nodes: [by(K1, 92, 92, 15), by(K1, 140, 168, 13)], ramp: [0.38, 0.52], gap: [0.52, 0.68], pads: [[0.22, 0]] },
    ],
    zones: (m, L) => [
      { type: 'crowd', s0: L - 130, s1: L + 76 },
      ...broth(262, 2), ...broth(m.west - 90, 3, -1), ...broth(m.south - 30, 2),
    ],
    more: (m) => [{ type: 'kettle', s: m.bulge - 8, x: -4 }, { type: 'kappa', s: m.west + 110, x: 3 }],
    place: (m, L) => ({
      pads: [[180, 0], [m.bulge + 40, -4], [m.west + 40, 6], [m.bridge1 - 30, -5], [m.south - 8, 0], [L - 110, 4]],
      gifts: [[m.chili0 - 75, 9], [m.bridge0 - 70, 9], [m.west + 150, 9], [m.ladle0 - 55, 9], [m.ladle1 + 95, 9]],
      hazards: [
        { type: 'whirl', s: m.bulge + 10 },
        { type: 'whirl', s: m.west + 20 },
        { type: 'lantern', s: m.bridge1 - 60, n: 2, gap: 24 },
        { type: 'whirl', s: L - 160 },
      ],
      objects: [
        { type: 'daikon', s: 215, x: 4 }, { type: 'daikon', s: m.bulge - 45, x: -3 }, { type: 'daikon', s: m.bulge - 32, x: 3 },
        { type: 'drum', s: m.west - 30, x: 0 }, { type: 'umbrella', s: m.west + 75, x: -5 },
        { type: 'pins', s: m.south + 30, x: 2 }, { type: 'koinobori', s: m.ladle1 + 40, x: -3 },
      ],
    }),
  },
  bath: {
    name: 'Steam and Slippers', jp: '湯けむり横丁', length: 2300, print: 'night', music: 'eight',
    blurb: 'A hot spring town. The road goes through the bath house. Please do not splash the guests.',
    theme: { set: 'bath', land: 1, ground: { sea: -20, reach: 100, hill: 14, steep: 0.6 }, hr: 40, seed: 29, crowd: [0x2c3d6e, 0xf2e6cc, 0xd63a22, 0x7a5aa0, 0xf2e6cc], plants: { a: ['maple', 'maple_orange', 'pine'], b: ['bamboo', 'maple', 'cherry'], low: ['camellia', 'azalea', 'fern', 'moss'], line: 0.5, wild: 200 }, deck: (s) => (s > 1508 && s < 1616 ? 'tatami' : 'stone'), surfaces: ['stone', 'tatami'], skip: ['hero', 'kites', 'marks', 'strings'] },
    nodes: draw(K2, [
      [-190, 175, 6, 10, 'start'], [-90, 178, 6, 10], [10, 176, 7, 10], [105, 170, 8, 10, 'highEnd'],
      [170, 148, 10, 9.5], [184, 94, 12, 9.5], [170, 46, 13, 9.5], [130, 24, 14, 10, 'turn1'], [62, 22, 16, 10], [-26, 34, 18, 10], [-78, 22, 19, 10], [-102, -12, 20, 10, 'turn2'],
      [-98, -60, 22, 10], [-62, -90, 24, 10], [14, -94, 26, 10], [96, -80, 27, 10], [170, -92, 28, 10], [214, -138, 29, 10, 'climb'],
      [200, -196, 30, 10], [140, -218, 30, 10, 'porch'], [60, -218, 30, 10.5, 'bath0'], [-40, -218, 30, 10.5, 'bath1'], [-126, -218, 30, 10],
      [-200, -198, 27, 10, 'fall0'], [-240, -140, 23, 10], [-246, -70, 18, 10, 'mid'], [-218, -8, 15, 10], [-242, 52, 12, 10, 'fall1'], [-300, 84, 9, 10], [-316, 140, 7, 10], [-276, 172, 6, 10],
    ]),
    branches: (m) => [
      // wade through the open bath: short, warm and slow
      { id: 'tub', hint: 'hot water, wade or boost', name: 'Open-Air Bath', jp: '露天風呂', kind: 'water', pace: 1.02, drag: 2.3, soft: 0.3, s0: m.highEnd - 20, s1: m.turn1 + 75, side: -1, w: 5.6, nodes: [by(K2, 122, 118, 10), by(K2, 108, 62, 13)], flood: [0.2, 0.82], gifts: [[0.55, 3]] },
      // over the roofs, past the washing
      { id: 'roofs', hint: 'roofs, jump the alley', name: 'Laundry Roofs', jp: '洗濯屋根', kind: 'high', take: 0.5, pace: 0.98, s0: m.climb - 130, s1: m.porch + 125, side: -1, w: 4.8, nodes: [by(K2, 130, -130, 33), by(K2, 85, -165, 35), by(K2, 45, -188, 33)], ramp: [0.42, 0.55], gap: [0.55, 0.68], pads: [[0.3, 0]] },
      // mud behind the inns, where the slippers went
      { id: 'alley', hint: 'muddy alley, hold BOOST', name: 'Back Alley', jp: '裏路地', kind: 'mud', soft: 0.4, pace: 0.96, s0: m.turn2 - 140, s1: m.turn2 + 190, side: 1, w: 4.6, nodes: [by(K2, -20, -2, 20), by(K2, -48, -32, 21), by(K2, -28, -62, 23)] },
    ],
    zones: (m, L) => [
      { type: 'crowd', s0: L - 120, s1: L + 76 },
      // warm floods: a lip in the road, then the hot water behind it
      { type: 'ramp', s0: m.fall0 + 6, s1: m.fall0 + 46, h: 3.6 }, { type: 'flood', s0: m.fall0 + 52, s1: m.fall0 + 108 },
      { type: 'ramp', s0: m.fall1 - 66, s1: m.fall1 - 26, h: 3.6 }, { type: 'flood', s0: m.fall1 - 20, s1: m.fall1 + 40 },
      { type: 'tide', s0: m.highEnd - 215, s1: m.highEnd - 130, period: 13 },
    ],
    more: (m) => [{ type: 'kettle', s: m.turn1 + 70, x: -5 }, { type: 'kettle', s: m.turn1 + 90, x: 0 }, { type: 'kettle', s: m.turn1 + 110, x: 5 }, { type: 'frog', s: m.porch - 10 }, { type: 'kettle', s: m.mid + 20, x: 3 }],
    place: (m, L) => ({
      pads: [[150, 0], [m.turn2 - 180, -4], [m.climb - 40, 4], [m.porch + 160, 0], [m.mid - 70, 0], [L - 120, -4]],
      gifts: [[m.highEnd - 78, 9], [m.turn2 - 165, 9], [m.climb - 180, 9], [m.porch + 215, 9], [m.mid + 70, 9]],
      hazards: [
        { type: 'daruma', s0: m.turn2 + 320, s1: m.turn2 + 190 },
        { type: 'whirl', s: m.porch + 195 },
        { type: 'bell', s: m.mid - 20 },
        { type: 'cat', s: L - 175, side: -1 },
      ],
      objects: [
        { type: 'umbrella', s: m.highEnd - 250, x: 5 }, { type: 'sumo', s: m.porch + 310 },
        { type: 'daikon', s: m.mid + 34, x: -3 }, { type: 'shoji', s: m.porch + 262 }, { type: 'drum', s: m.turn1 - 20, x: 0 },
      ],
    }),
  },
  bamboo: {
    name: 'Bamboo Maze', jp: '竹の迷い道', length: 2350, print: 'dawn', music: 'eight',
    blurb: 'The path splits, then changes its mind. The stone fox knows the way and is lying about it.',
    theme: { set: 'bamboo', land: 1, ground: { sea: -20, reach: 110, hill: 13, steep: 0.55 }, hr: 36, seed: 41, crowd: [0x3f8a5a, 0xf2e6cc, 0xd63a22, 0x6f9a4a, 0x2c3d6e], plants: { a: ['bamboo'], b: ['bamboo', 'bamboo', 'bamboo', 'maple'], low: ['fern', 'moss', 'fern', 'camellia'], line: 0.8, wild: 300 }, deck: (s) => (s > 1180 && s < 1420 ? 'stone' : 'asphalt'), surfaces: ['stone'], skip: ['hero', 'kites', 'marks', 'strings'] },
    nodes: draw(K3, [
      [-90, 215, 10, 10, 'start'], [10, 218, 10, 10], [110, 208, 11, 10], [182, 180, 13, 9.5, 'east0'], [194, 112, 15, 9.5], [144, 82, 16, 9.5],
      [78, 36, 18, 9.5], [108, -26, 19, 9.5, 'north0'], [190, -34, 21, 9.5], [228, -96, 23, 9.5], [208, -168, 25, 9.5], [146, -200, 26, 9.5],
      [76, -192, 26, 9.5, 'north1'], [44, -140, 24, 10], [-12, -104, 22, 10], [-62, -140, 21, 10], [-116, -214, 20, 10], [-180, -220, 20, 10],
      [-228, -180, 21, 9.5], [-236, -122, 22, 10.5, 'west0'], [-236, -40, 23, 11], [-236, 42, 22, 11], [-236, 118, 19, 10.5, 'west1'], [-208, 188, 14, 10], [-160, 212, 11, 10],
    ]),
    branches: (m) => [
      // mud through the thick of it: always open
      { id: 'bamboo', hint: 'mud, hold BOOST', name: 'Panda Shortcut', jp: '笹の抜け道', kind: 'mud', soft: 0.4, pace: 0.95, s0: m.north0 + 20, s1: m.north1 + 10, side: -1, w: 4.8, nodes: [by(K3, 128, -84, 21), by(K3, 122, -146, 24)], gifts: [[0.5, 3]] },
      // the door that is never the same: left on laps 1 and 3, right on lap 2
      { id: 'foxdoor', hint: 'smooth, laps 1 and 3', laps: [1, 3], take: 0.6, name: 'Fox Door', jp: '狐の戸', kind: 'high', pace: 1.1, s0: m.west0, s1: m.west1, side: -1, w: 5.4, nodes: [by(K3, -186, -74, 24), by(K3, -176, 0, 27), by(K3, -188, 70, 23)], pads: [[0.3, 0], [0.62, 0]], gifts: [[0.48, 3]] },
      { id: 'cranedoor', hint: 'a jump, lap 2 only', laps: [2], take: 0.6, name: 'Crane Door', jp: '鶴の戸', kind: 'leap', pace: 1.12, s0: m.west0, s1: m.west1, side: 1, w: 5.4, nodes: [by(K3, -290, -74, 25), by(K3, -296, 0, 26), by(K3, -288, 70, 23)], ramp: [0.4, 0.54], gap: [0.54, 0.69], pads: [[0.24, 0]] },
      // opens late: straight through the middle of the first bend
      { id: 'lantern', hint: 'narrow, from lap 2', laps: [2, 3], take: 0.55, name: 'Late Gate', jp: '遅い門', kind: 'high', pace: 0.95, s0: m.east0 - 40, s1: m.north0 - 70, side: -1, w: 4.4, nodes: [by(K3, 122, 138, 16), by(K3, 84, 82, 18)] },
    ],
    zones: (m, L) => [
      { type: 'crowd', s0: L - 100, s1: L + 70 },
      { type: 'dark', s0: m.north1 + 20, s1: m.north1 + 200 },
      { type: 'ramp', s0: m.east0 + 130, s1: m.east0 + 172, h: 2.6 },
    ],
    more: (m) => [{ type: 'frog', s: m.north0 + 130 }, { type: 'frog', s: m.north1 + 180, side: -1 }, { type: 'kappa', s: m.west0 + 110, x: -4 }],
    place: (m, L) => ({
      pads: [[190, 0], [m.east0 + 90, 4], [m.north0 + 70, -3], [m.north1 + 90, 0], [m.north1 + 250, 4], [L - 130, -4]],
      gifts: [[m.east0 - 110, 9], [m.north0 - 90, 9], [m.north0 + 170, 9], [m.west0 - 60, 9], [m.west1 + 90, 9]],
      hazards: [
        { type: 'bell', s: m.north0 + 90 },
        { type: 'daruma', s0: m.north1 + 160, s1: m.north1 + 40 },
        { type: 'whirl', s: m.west0 + 60 },
        { type: 'lantern', s: m.west1 + 130, n: 2, gap: 24 },
      ],
      objects: [
        { type: 'shoji', s: m.north0 + 210 }, { type: 'daikon', s: 220, x: 3 }, { type: 'drum', s: m.north1 - 20 - 190, x: 0 },
        { type: 'pins', s: m.west0 + 160, x: -3 }, { type: 'umbrella', s: m.west1 + 40, x: 4 },
      ],
    }),
  },
  kites: {
    name: 'Kite Cliffs', jp: '凧の崖', length: 2400, print: 'noon', music: 'spine',
    blurb: 'Very high, very windy. The kites are on strings. You are not.',
    theme: { set: 'kites', land: 2, ground: { sea: -44, reach: 72, hill: 34, steep: 1.3 }, hr: 40, seed: 53, crowd: [0xd63a22, 0xf2e6cc, 0x2f86a4, 0xe8a23a, 0x2c3d6e], plants: { a: ['pine', 'pine', 'cedar'], b: ['pine', 'maple_orange', 'pine'], low: ['fern', 'moss', 'azalea'], line: 0.45, wild: 200 }, deck: (s) => (s > 190 && s < 575 ? 'stone' : s > 1630 && s < 1955 ? 'plank' : 'asphalt'), surfaces: ['stone', 'plank'], skip: ['hero', 'kites', 'marks', 'strings'] },
    nodes: draw(K4, [
      [-176, -128, 22, 10, 'start'], [-132, -172, 27, 10], [-84, -220, 34, 10, 'climb'], [-30, -274, 41, 9.5], [-6, -300, 43, 9.5], [24, -312, 44, 9.5, 'peak'], [54, -298, 44, 9.5], [76, -272, 44, 9.5],
      [128, -220, 43, 10, 'ne0'], [172, -176, 41, 10], [212, -138, 37, 10], [231, -108, 36, 10, 'east'], [213, -76, 34, 9.5], [198, -56, 33, 9.5], [148, -6, 29, 10], [96, 46, 25, 10], [60, 90, 22, 9.5, 'waist'],
      [40, 144, 20, 9.5], [92, 192, 18, 9.5], [88, 260, 17, 9.5], [50, 296, 16, 9.5], [-22, 298, 16, 9.5, 'tail'], [-60, 262, 17, 9.5], [-32, 204, 18, 9.5], [-62, 148, 19, 9.5], [-72, 98, 19, 10, 'waist1'],
      [-118, 52, 19, 10], [-170, 0, 20, 10, 'sw'], [-214, -40, 20, 10], [-232, -70, 21, 10], [-214, -94, 21, 10],
    ]),
    branches: (m) => [
      // the goats' way across the top
      { id: 'goat', hint: 'mud, hold BOOST', name: 'Goat Ledge', jp: '山羊の棚', kind: 'mud', soft: 0.42, pace: 0.95, s0: m.climb, s1: m.ne0 + 10, side: 1, w: 4.8, nodes: [by(K4, -12, -232, 41), by(K4, 62, -224, 44)], gifts: [[0.5, 3]] },
      // off the east point
      { id: 'cliff', hint: 'jump, needs speed', name: 'Cliff Hop', jp: '崖っぷち', kind: 'leap', pace: 1.06, take: 0.5, s0: m.east - 45, s1: m.waist - 20, side: 1, w: 5.2, nodes: [by(K4, 148, -100, 37), by(K4, 120, -40, 33), by(K4, 72, 4, 29)], ramp: [0.34, 0.48], gap: [0.48, 0.66], pads: [[0.24, 0]] },
    ],
    zones: (m, L) => [
      { type: 'crowd', s0: L - 80, s1: L + 80 },
      { type: 'ramp', s0: m.ne0 + 20, s1: m.ne0 + 64, h: 3.6 }, { type: 'gap', s0: m.ne0 + 64, s1: m.ne0 + 112 },
      { type: 'falls', s: m.ne0 + 88, off: 40, w: 24 },
      { type: 'wind', s0: m.climb - 30, s1: m.climb + 90, side: 1, force: 14, period: 5 },
      { type: 'wind', s0: m.east + 40, s1: m.east + 190, side: -1, force: 15, period: 6, ph: 2 },
      { type: 'wind', s0: m.tail + 40, s1: m.tail + 170, side: 1, force: 13, period: 4.5, ph: 1 },
      { type: 'wind', s0: m.sw - 40, s1: m.sw + 90, side: -1, force: 15, period: 5, ph: 3 },
    ],
    more: (m) => [{ type: 'whale', s: m.tail - 60, x: 0 }, { type: 'kettle', s: m.waist + 70, x: 3 }],
    place: (m, L) => ({
      pads: [[170, 0], [m.peak, -3], [m.ne0 - 6, 0], [m.east + 50, 4], [m.tail - 130, 0], [m.sw - 90, 0], [L - 120, 4]],
      gifts: [[m.climb - 70, 9], [m.ne0 - 40, 9], [m.waist + 20, 9], [m.tail + 40, 9], [m.sw + 110, 9]],
      hazards: [
        { type: 'cat', s: m.east + 130, side: 1 },
        { type: 'daruma', s0: m.tail - 60, s1: m.tail - 200 },
        { type: 'whirl', s: m.tail + 110 },
        { type: 'bell', s: m.sw + 30 },
      ],
      objects: [
        { type: 'umbrella', s: m.east - 30, x: 0 }, { type: 'umbrella', s: m.waist - 10, x: -4 }, { type: 'umbrella', s: m.sw + 60, x: 4 },
        { type: 'koinobori', s: m.tail + 80, x: -3 }, { type: 'drum', s: m.waist + 130, x: 0 }, { type: 'daikon', s: 230, x: -4 },
      ],
    }),
  },
};
