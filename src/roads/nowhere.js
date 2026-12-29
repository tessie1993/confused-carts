// Nowhere in Particular: the last cup, four roads for people who already know how to drive.
import { arc } from './kit.js';

const D = Math.PI / 180;
// A road drawn as a closed polygon. Every corner is rounded with radius `r` (r: 0 keeps the point as it is), heights and
// widths run evenly from one corner to the next, and straights get a node every 40 m so that the curve stays straight.
function path(corners, R = 60, open = false) {
  const n = corners.length, unit = (a, b) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return [x / l, z / l, l]; };
  const cut = corners.map((b, i) => {
    const a = corners[(i + n - 1) % n], c = corners[(i + 1) % n], u = unit(a, b), v = unit(b, c), r = b.r ?? R;
    const turn = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    if (!r || turn < 0.05) return { pts: [[b.x, b.z]], mid: 0 };
    const t = r * Math.tan(turn / 2), sd = Math.sign(u[0] * v[1] - u[1] * v[0]), x0 = b.x - u[0] * t, z0 = b.z - u[1] * t, cx = x0 - u[1] * r * sd, cz = z0 + u[0] * r * sd;
    const a0 = Math.atan2(z0 - cz, x0 - cx), k = Math.max(2, Math.ceil(turn / (26 * D)));
    return { pts: Array.from({ length: k + 1 }, (_, j) => [cx + r * Math.cos(a0 + sd * turn * j / k), cz + r * Math.sin(a0 + sd * turn * j / k)]), mid: k >> 1 };
  });
  const all = [], at = []; // at: index in `all` of the middle of every corner
  cut.forEach((c, i) => {
    at.push(all.length + c.mid);
    for (const p of c.pts) all.push(p);
    const p = c.pts[c.pts.length - 1], q = cut[(i + 1) % n].pts[0], l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = open && i === n - 1 ? 0 : Math.ceil(l / 40);
    for (let j = 1; j < m; j++) all.push([p[0] + (q[0] - p[0]) * j / m, p[1] + (q[1] - p[1]) * j / m]);
  });
  const cum = [0]; for (let i = 1; i <= all.length; i++) cum.push(cum[i - 1] + Math.hypot(all[i % all.length][0] - all[i - 1][0], all[i % all.length][1] - all[i - 1][1]));
  const total = cum[all.length];
  const out = all.map(([x, z], i) => {
    let k = n - 1; for (let j = 0; j < n; j++) if (at[j] <= i) k = j; // the corner last passed
    const a = corners[k], b = corners[(k + 1) % n], s0 = cum[at[k]], s1 = cum[at[(k + 1) % n]];
    const u = (((cum[i] - s0) % total) + total) % total / ((((s1 - s0) % total) + total) % total || 1);
    const node = { x, z, y: a.y + (b.y - a.y) * u, w: a.w + (b.w - a.w) * u };
    if (at[k] === i) { if (a.mark) node.mark = a.mark; if (a.loop) node.loop = a.loop; }
    return node;
  });
  return out.filter((p, i) => p.mark || p.loop || !i || Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z) > 7);
}
const P = (x, z, y, w, mark, o) => ({ x, z, y, w, mark, ...o });

/* ---------- Grumpy Volcano: up the flank, round the rim, down inside ---------- */
const marked = (list, names) => list.map((q, i) => (names[i] ? { ...q, mark: names[i] } : q));
const volcanoNodes = () => [
  ...path([
    P(120, 300, 6, 10.5, 'start', { r: 0 }),
    P(300, 300, 11, 10, 'foot', { r: 40 }),
    P(300, 172, 18, 9, 'ash0', { r: 36 }),
    P(212, 120, 23, 9, 'ashMid', { r: 34 }),
    P(222, 26, 29, 9, 'ash1', { r: 34 }),
    P(318, -30, 36, 9.5, 'flank', { r: 36 }),
    P(300, -200, 48, 9.5, 'shoulder', { r: 42 }),
    P(130, -214, 55, 9, 'lip', { r: 44 }),
    P(62, -163, 59, 8.5, null, { r: 0 }),
  ], 60, true),
  // the rim: most of the way round, ash in your face
  ...marked(arc(0, 0, 150, 90, 390, 12, 60, 57, 8.5), { 0: 'rim', 4: 'west', 8: 'southrim', 11: 'dive' }),
  // the coil: in from the rim and down to the lake
  ...marked([[415, 130, 54], [440, 117, 51], [468, 112, 48], [498, 108, 45], [528, 104, 42], [558, 100, 40], [588, 96, 38], [618, 94, 36], [648, 92, 34], [678, 90, 32], [708, 88, 30], [738, 85, 28], [768, 81, 25], [798, 78, 23], [828, 75, 21], [858, 72, 19], [888, 70, 17], [918, 69, 15], [948, 68, 14], [978, 68, 13]]
    .map(([a, r, y]) => ({ x: r * Math.cos(a * D), z: -r * Math.sin(a * D), y, w: 8.5 })), { 2: 'coil', 8: 'coilW', 12: 'shelf', 17: 'lake' }),
  // out through the wall
  { x: 34, z: 74, y: 12.5, w: 8.5 }, { x: 56, z: 96, y: 12, w: 9, mark: 'bore' }, { x: 64, z: 130, y: 11, w: 9.5 }, { x: 64, z: 180, y: 9, w: 10 }, { x: 62, z: 228, y: 8, w: 10, mark: 'out' }, { x: 66, z: 272, y: 7, w: 10 }, { x: 88, z: 297, y: 6, w: 10.5 },
];

// The palace changes its floor from room to room. The corners' places are known once the track is laid (see zones).
let rooms = null;
const floorAt = (s) => (!rooms || s < rooms.r1 ? 'tatami' : s < rooms.r4 ? 'stone' : s < rooms.r6 ? 'plank' : s < rooms.r7 ? 'stone' : s < rooms.r10 ? 'tatami' : s < rooms.r11 ? 'plank' : s < rooms.r12 ? 'moon' : 'tatami');

export default {
  volcano: {
    name: 'Grumpy Volcano', jp: '怒り山', length: 3100, print: 'sunset', music: 'nowhere',
    blurb: 'Up the mountain, round its mouth, and down the throat. It has asked you not to.',
    theme: { set: 'volcano', splash: 0xff8a1c, motes: 0xff8a1c, land: 3, ground: { sea: -16, reach: 90, hill: 6, steep: 0.9 }, hr: 40, seed: 61, crowd: [0xd63a22, 0x2a2630, 0xe8a23a, 0xf2e6cc, 0x9c2a1e], plants: { a: ['pine', 'cedar'], b: ['pine', 'maple_orange'], low: ['moss', 'fern'], line: 0.2, wild: 80 }, deck: 'lavarock', skip: ['hero', 'sea', 'lamps', 'marks', 'kites', 'strings', 'torii', 'dress', 'petals', 'piers'] },
    nodes: volcanoNodes,
    branches: (m) => [
      // straight down the ash field, across the S of the climb
      { id: 'ash', hint: 'deep ash, hold BOOST', name: 'Ash Chute', jp: '灰の滑り道', kind: 'mud', soft: 0.42, pace: 0.95, s0: m.ash0 + 30, s1: m.ash1 + 70, side: 1, w: 4.4, nodes: [{ x: 250, z: 138, y: 22 }, { x: 254, z: 66, y: 27 }], gifts: [[0.5, 2.6]] },
      // a chord through the air inside the rim
      { id: 'leap', hint: 'jump into the crater', name: 'Rim Leap', jp: '火口飛び', kind: 'leap', take: 0.45, pace: 1.02, s0: m.west - 62, s1: m.southrim + 8, side: -1, w: 4.6, nodes: [{ x: -127, z: -18, y: 61 }, { x: -116, z: 52, y: 61 }], ramp: [0.36, 0.5], gap: [0.5, 0.66], pads: [[0.22, 0]] },
      // the ledge over the lake: short, and the lava visits
      { id: 'ledge', hint: 'lava comes and goes', name: 'Lava Ledge', jp: '溶岩の棚', kind: 'high', take: 0.5, pace: 1.04, s0: m.shelf + 30, s1: m.lake + 40, side: -1, w: 4.4, nodes: [{ x: -28, z: -36, y: 21 }, { x: -46, z: 2, y: 18 }], zones: [{ type: 'tide', f0: 0.3, f1: 0.75, period: 11, ph: 4 }], gifts: [[0.42, 2.4]] },
    ],
    zones: (m, L) => [
      { type: 'crowd', s0: L - 90, s1: L + 110 },
      { type: 'wind', s0: m.rim + 20, s1: m.rim + 190, side: 1, force: 11, period: 5.5 },
      { type: 'wind', s0: m.west + 70, s1: m.west + 190, side: -1, force: 13, period: 5, ph: 2 },
      { type: 'wind', s0: m.southrim + 60, s1: m.southrim + 200, side: 1, force: 14, period: 4.6, ph: 1 },
      { type: 'tide', s0: m.lake - 20, s1: m.lake + 70, period: 13, colour: 0xe8581c },
      { type: 'tunnel', s0: m.bore + 14, s1: m.bore + 96, r: 12.5, hw: 17 },
    ],
    more: (m) => [{ type: 'kettle', s: m.shoulder + 40, x: -4 }, { type: 'kettle', s: m.coilW - 40, x: 3 }, { type: 'kettle', s: m.lake - 60, x: -3 }],
    place: (m, L) => ({
      pads: [[170, 0], [m.flank + 40, 4], [m.shoulder + 60, -4], [m.rim - 30, 0], [m.southrim - 6, 3], [m.coil + 30, 0], [m.out + 10, -4]],
      gifts: [[m.ash0 - 110, 9], [m.shoulder - 20, 8.5], [m.west - 100, 8], [m.coil - 20, 8], [m.shelf - 75, 8], [m.out + 40, 9]],
      hazards: [
        { type: 'daruma', s0: m.shoulder - 10, s1: m.flank - 10 },
        { type: 'lantern', s: m.lip - 40, n: 2, gap: 24 },
        { type: 'cat', s: m.west + 40, side: 1 },
        { type: 'daruma', s0: m.coil + 190, s1: m.coil + 60 },
        { type: 'bell', s: m.out + 100 },
      ],
      objects: [
        { type: 'daikon', s: m.foot - 40, x: -4 }, { type: 'drum', s: m.flank - 30, x: 0 }, { type: 'daikon', s: m.lip + 10, x: 3 },
        { type: 'umbrella', s: m.dive - 10, x: -4 }, { type: 'sumo', s: m.coilW + 70 }, { type: 'pins', s: m.out + 60, x: 3 },
      ],
    }),
  },
  moon: {
    name: 'Rabbit Moon', jp: '月の兎', length: 2800, print: 'night', music: 'nowhere',
    blurb: 'The rabbits are making rice cake and will not be moving. You weigh almost nothing. Plan ahead.',
    theme: { set: 'moon', land: 3, ground: { sea: -30, reach: 70, hill: 7, steep: 0.6 }, hr: 58, seed: 67, crowd: [0xfaf6ee, 0xffd6de, 0xc9d3e6, 0xf2e6cc, 0xe8a23a], plants: { a: ['moss'], b: ['moss'], low: ['moss'], line: 0, wild: 0 }, deck: 'moon', skip: ['hero', 'sea', 'lamps', 'marks', 'kites', 'strings', 'torii', 'dress', 'petals', 'piers'] },
    // the road is the outline of a rabbit: a round face and two long ears
    nodes: () => path([
      P(-40, 185, 10, 11, 'start', { r: 0 }),
      P(90, 180, 10, 11, 'chin', { r: 40 }),
      P(182, 72, 14, 11, 'cheek', { r: 40 }),
      P(172, -62, 20, 10, 'brow', { r: 42 }),
      P(122, -138, 24, 10, 'earR0', { r: 40 }),
      P(206, -420, 44, 9.5, 'tipR0', { r: 38 }),
      P(132, -478, 46, 9.5, 'tipR1', { r: 38 }),
      P(94, -424, 44, 9.5, 'earR1', { r: 40 }),
      P(46, -158, 22, 10, 'notchR', { r: 34 }),
      P(-46, -158, 22, 10, 'notchL', { r: 34 }),
      P(-94, -424, 46, 9.5, 'earL0', { r: 40 }),
      P(-132, -478, 48, 9.5, 'tipL0', { r: 38 }),
      P(-206, -420, 46, 9.5, 'tipL1', { r: 38 }),
      P(-122, -138, 26, 10, 'earL1', { r: 40 }),
      P(-176, -56, 22, 10, 'templeL', { r: 42 }),
      P(-184, 78, 14, 11, 'cheekL', { r: 40 }),
      P(-100, 182, 10, 11, 'chinL', { r: 40 }),
    ]),
    branches: (m) => [
      // across the right ear below the tip, through deep moon dust
      { id: 'dust', hint: 'moon dust, hold BOOST', name: 'Ear Hole', jp: '耳の穴', kind: 'mud', soft: 0.42, pace: 0.95, s0: m.tipR0 - 150, s1: m.tipR1 + 135, side: -1, w: 4.6, nodes: [{ x: 160, z: -385, y: 40 }, { x: 112, z: -385, y: 40 }], gifts: [[0.5, 2.6]] },
      // over the biggest crater on the face
      { id: 'crater', hint: 'long jump, needs speed', name: 'Crater Hop', jp: '穴飛び', kind: 'leap', take: 0.5, pace: 1.04, s0: m.cheek - 80, s1: m.brow + 40, side: -1, w: 5, nodes: [{ x: 128, z: 46, y: 18 }, { x: 122, z: -44, y: 22 }], ramp: [0.3, 0.44], gap: [0.44, 0.72], pads: [[0.18, 0]] },
      // the whisker: a thin high line over the left cheek
      { id: 'whisker', hint: 'thin and high, two pads', name: 'The Whisker', jp: '兎のひげ', kind: 'high', take: 0.45, pace: 1.1, s0: m.earL1 + 6, s1: m.cheekL + 40, side: -1, w: 3.9, nodes: [{ x: -126, z: -70, y: 34 }, { x: -130, z: 34, y: 28 }], pads: [[0.3, 0], [0.64, 0]], gifts: [[0.48, 2.2]] },
    ],
    zones: (m, L) => [
      { type: 'crowd', s0: L - 90, s1: L + 100 },
      { type: 'low', s0: 260, s1: L - 130 },
      // two huge gaps: down the right ear, and down the left one
      { type: 'ramp', s0: m.earR1 + 24, s1: m.earR1 + 68, h: 3.6 }, { type: 'gap', s0: m.earR1 + 68, s1: m.earR1 + 156 },
      { type: 'ramp', s0: m.tipL1 + 60, s1: m.tipL1 + 104, h: 3.6 }, { type: 'gap', s0: m.tipL1 + 104, s1: m.tipL1 + 190 },
      { type: 'rainbow', s: m.earR1 + 112 },
    ],
    more: (m) => [{ type: 'frog', s: m.brow + 30 }, { type: 'frog', s: m.notchL + 60, side: -1 }, { type: 'frog', s: m.cheekL + 20 }],
    place: (m, L) => ({
      pads: [[170, 0], [m.cheek, -4], [m.earR1 + 14, 0], [m.notchR - 30, 4], [m.earL0 - 40, 0], [m.tipL1 + 50, 0], [m.chinL, 4]],
      gifts: [[m.cheek - 120, 10], [m.earR0 + 20, 9], [m.notchL + 30, 9], [m.earL0 + 10, 9], [m.earL1 - 36, 9], [m.chinL + 20, 10]],
      hazards: [
        { type: 'daruma', s0: m.notchL + 210, s1: m.notchL + 90 },
        { type: 'whirl', s: m.templeL },
        { type: 'bell', s: m.chin + 30 },
        { type: 'whirl', s: m.earR0 + 90 },
      ],
      objects: [
        { type: 'drum', s: 230, x: -4 }, { type: 'drum', s: m.earR0 + 170, x: 3 }, { type: 'drum', s: m.notchR + 10, x: 0 },
        { type: 'umbrella', s: m.tipL0 - 70, x: 3 }, { type: 'daikon', s: m.earL1 - 60, x: -3 }, { type: 'daikon', s: m.chinL - 40, x: 4 }, { type: 'sumo', s: m.templeL + 70 },
      ],
    }),
  },
  ghost: {
    name: 'Ghost Train Line', jp: '幽霊列車', length: 2900, print: 'aurora', music: 'nowhere',
    blurb: 'The road is also a railway. The timetable is from 1923 and every train on it is on time.',
    theme: { set: 'ghost', land: 3, ground: { sea: -15, reach: 62, hill: 9, steep: 0.6 }, hr: 46, seed: 71, crowd: [0x9ab8c8, 0xc9d3e6, 0x6d6aa6, 0xf2e6cc, 0x7fc4a0], plants: { a: ['cedar', 'pine'], b: ['bamboo', 'cedar'], low: ['moss', 'fern'], line: 0.25, wild: 70 }, deck: 'plank', skip: ['lamps', 'hero', 'kites', 'marks', 'strings', 'dress', 'petals', 'torii'] },
    // four lines of a shunting yard, one above the other, joined end to end
    nodes: () => path([
      P(60, 300, 8, 11, 'start', { r: 0 }),
      P(430, 300, 8, 11, 'se', { r: 58 }),
      P(430, 172, 12, 10, 'se2', { r: 58 }),
      P(190, 156, 14, 10.5, 'bendA', { r: 90 }),
      P(-90, 178, 16, 10.5, 'sw', { r: 52 }),
      P(-90, 48, 18, 10, 'sw2', { r: 52 }),
      P(120, 40, 18, 11, 'tun', { r: 0 }),
      P(400, 48, 20, 10, 'ne', { r: 55 }),
      P(400, -92, 24, 10, 'ne2', { r: 55 }),
      P(130, -108, 26, 11, 'north', { r: 90 }),
      P(-130, -86, 24, 11, 'nwest', { r: 90 }),
      P(-300, -96, 20, 10, 'nw', { r: 62 }),
      P(-310, 60, 16, 9.5, 'wmid', { r: 80 }),
      P(-240, 180, 12, 9.5, 'wlow', { r: 80 }),
      P(-270, 300, 8, 10, 'corner', { r: 55 }),
    ]),
    branches: (m) => [
      // through the goods yard, cutting the first pair of turns
      { id: 'yard', hint: 'goods yard mud, hold BOOST', name: 'Goods Yard', jp: '貨物置場', kind: 'mud', soft: 0.4, pace: 0.95, s0: m.se - 100, s1: m.se2 + 100, side: -1, w: 4.6, nodes: [{ x: 382, z: 256, y: 9 }, { x: 382, z: 216, y: 11 }], gifts: [[0.5, 2.6]] },
      // the conductor waves you up here: it is a platform, and it ends
      { id: 'platform', hint: 'wrong platform, ends in a jump', name: 'Wrong Platform', jp: '違うホーム', kind: 'high', take: 0.55, pace: 1.06, s0: m.ne2 + 40, s1: m.nwest - 24, side: -1, side1: -1, w: 4.4, nodes: [{ f: 0.3, off: -26, up: 3 }, { f: 0.7, off: -28, up: 3 }], ramp: [0.62, 0.74], gap: [0.74, 0.86], pads: [[0.24, 0], [0.55, 0]], gifts: [[0.4, 2.4]] },
      // wade the marsh behind the signal box
      { id: 'marsh', hint: 'marsh water, wade or boost', name: 'Signal Marsh', jp: '沼の近道', kind: 'water', soft: 0.3, pace: 1.05, drag: 2.2, s0: m.nw - 40, s1: m.wmid + 50, side: -1, w: 4.8, nodes: [{ x: -240, z: -30, y: 19 }, { x: -252, z: 26, y: 18 }], flood: [0.22, 0.8], gifts: [[0.55, 2.8]] },
    ],
    zones: (m, L) => [
      { type: 'crowd', s0: L - 130, s1: L + 90 },
      // against you on the yard line, against you in the dark, with you on the north line
      { type: 'train', s0: m.se2 + 70, s1: m.sw - 70, x: -4, dir: -1, period: 14, v: 46 },
      { type: 'train', s0: m.sw2 + 70, s1: m.ne - 60, x: 4, dir: -1, period: 12, v: 44, ph: 5 },
      { type: 'train', s0: m.ne2 + 60, s1: m.nw - 90, x: 4, dir: 1, period: 13, v: 50, ph: 2 },
      { type: 'tunnel', s0: m.tun - 70, s1: m.tun + 160, r: 12.5, hw: 17 },
      { type: 'dark', s0: m.tun - 80, s1: m.tun + 170 },
    ],
    more: (m) => [{ type: 'whale', s: m.bendA + 40, x: 3 }, { type: 'kappa', s: m.wlow, x: 3 }],
    place: (m, L) => ({
      pads: [[190, -4], [m.bendA - 50, 5], [m.sw2 + 20, 0], [m.tun + 40, -5], [m.north + 40, -5], [m.wmid + 70, 0], [L - 140, 4]],
      gifts: [[m.se - 165, 10], [m.sw - 50, 9], [m.ne - 30, 9], [m.ne2 - 5, 9], [m.nw - 135, 9], [m.wlow + 40, 9]],
      hazards: [
        { type: 'lantern', s: m.sw + 40, n: 2, gap: 24 },
        { type: 'bell', s: m.north + 130 },
        { type: 'cat', s: m.wlow - 70, side: 1 },
        { type: 'daruma', s0: m.corner + 140, s1: m.corner + 20 },
      ],
      objects: [
        { type: 'pins', s: m.bendA + 80, x: 4 }, { type: 'koinobori', s: m.sw2 + 40, x: -3 },
        { type: 'sumo', s: m.wmid + 30 }, { type: 'drum', s: m.tun + 110, x: -4 }, { type: 'umbrella', s: m.wlow + 80, x: 3 }, { type: 'daikon', s: m.north - 30, x: -5 },
      ],
    }),
  },
  palace: {
    name: 'Palace of Wrong Turns', jp: '迷宮御殿', length: 3400, print: 'sunset', music: 'nowhere',
    blurb: 'Every room you have ever driven through, in the wrong order. The floor plan has been asked to leave.',
    theme: { set: 'palace', land: 3, ground: { sea: -18, reach: 75, hill: 5, steep: 0.7 }, hr: 40, seed: 77, crowd: [0xd63a22, 0xf2b63c, 0x2c3d6e, 0x7a5aa0, 0xf2e6cc], plants: { a: ['cherry', 'pine'], b: ['maple', 'bamboo'], low: ['azalea', 'camellia', 'moss'], line: 0.2, wild: 120 }, deck: (s) => floorAt(s), surfaces: ['tatami', 'stone', 'plank', 'moon'], skip: ['hero', 'kites', 'marks', 'strings', 'dress'] },
    // room after room at right angles
    nodes: () => path([
      P(0, 330, 24, 11, 'start', { r: 0 }),
      P(300, 330, 24, 10.5, 'r1', { r: 60 }),
      P(300, 140, 26, 10, 'r2', { r: 60 }),
      P(120, 140, 28, 10, 'garden', { r: 44 }),
      P(120, -20, 30, 9.5, 'r3', { r: 44 }),
      P(320, -20, 32, 9.5, 'r4', { r: 44 }),
      P(320, -270, 36, 9.5, 'r5', { r: 60 }),
      P(40, -270, 38, 11, 'r6', { r: 62 }),
      P(40, -130, 36, 9.5, 'stairs', { r: 42 }),
      P(-130, -130, 18, 9.5, 'r7', { r: 42 }),
      P(-130, -270, 16, 9.5, 'r8', { r: 60 }),
      P(-340, -270, 14, 10, 'r9', { r: 60 }),
      P(-340, -150, 14, 9.5, 'loop', { r: 0, loop: { r: 22, shift: -20 } }),
      P(-340, -20, 14, 10, 'r10', { r: 58 }),
      P(-90, -20, 18, 9.5, 'r11', { r: 45 }),
      P(-90, 170, 22, 10, 'r12', { r: 45 }),
      P(-330, 170, 30, 10.5, 'r13', { r: 60 }),
      P(-330, 330, 30, 11, 'r14', { r: 60 }),
    ]),
    branches: (m) => [
      // the door that is never the same: inner door on laps 1 and 3, outer door on lap 2
      { id: 'blue', hint: 'blue door, laps 1 and 3', laps: [1, 3], take: 0.55, name: 'Blue Door', jp: '青の戸', kind: 'high', pace: 1.06, s0: m.r7 + 56, s1: m.r9 - 24, side: -1, w: 4.6, nodes: [{ x: -168, z: -218, y: 16 }, { x: -202, z: -244, y: 15 }], pads: [[0.45, 0]], gifts: [[0.62, 2.6]] },
      { id: 'gold', hint: 'gold door, lap 2 only', laps: [2], take: 0.9, name: 'Gold Door', jp: '金の戸', kind: 'leap', pace: 1.25, s0: m.r7 + 56, s1: m.r9 - 24, side: 1, side1: 1, w: 4.6, nodes: [{ x: -103, z: -252, y: 18 }, { x: -136, z: -298, y: 17 }, { x: -208, z: -300, y: 15 }], ramp: [0.32, 0.45], gap: [0.45, 0.59], pads: [[0.2, 0], [0.7, 0]], gifts: [[0.8, 2.6]] },
      // across the flower beds of the corridor that is a garden
      { id: 'beds', hint: 'flower beds, hold BOOST', name: 'Flower Beds', jp: '花壇越え', kind: 'mud', soft: 0.4, pace: 0.95, s0: m.garden - 110, s1: m.r3 + 60, side: 1, w: 4.6, nodes: [{ x: 162, z: 96, y: 28 }, { x: 156, z: 36, y: 30 }], gifts: [[0.5, 2.6]] },
    ],
    zones: (m, L) => (rooms = m) && [
      { type: 'crowd', s0: L - 40, s1: L + 110 },
      { type: 'ice', s0: m.r1 + 55, s1: m.r2 - 55 }, // the ballroom
      { type: 'wind', s0: m.r3 + 50, s1: m.r4 - 40, side: 1, force: 13, period: 5 }, // the open windows
      { type: 'tunnel', s0: m.r4 + 60, s1: m.r5 - 75, r: 12.5, hw: 17 }, // the cellar
      { type: 'dark', s0: m.r4 + 55, s1: m.r5 - 70 },
      { type: 'train', s0: m.r5 + 50, s1: m.r6 - 45, x: -4, dir: -1, period: 12, v: 44 }, // the dining hall
      { type: 'current', s0: m.r6 + 70, s1: m.r7 - 20, x0: -0.9, x1: 0.15, v: 11 }, // the staircase that is a river
      { type: 'tide', s0: m.r10 + 45, s1: m.r11 - 50, period: 12 }, // the bath
      { type: 'low', s0: m.r11 + 30, s1: m.r12 - 30 }, // the moon room
      { type: 'cannon', s0: m.r12 + 55, s1: m.r13 - 34, h: 24 }, // over the throne
      // the road ends in mid air and begins again
      { type: 'ramp', s0: L - 138, s1: L - 94, h: 3.6 }, { type: 'gap', s0: L - 94, s1: L - 48 },
      { type: 'rainbow', s: L - 71 },
    ],
    more: (m) => [{ type: 'frog', s: m.r3 - 40 }, { type: 'kettle', s: m.r9 + 30, x: -4 }, { type: 'kappa', s: m.r10 + 40, x: 3 }, { type: 'whale', s: m.r14 + 20, x: -3 }],
    place: (m, L) => ({
      pads: [[180, -5], [m.r2, 0], [m.r5 - 40, 4], [m.stairs + 20, 0], [m.loop - 72, 0], [m.r11 + 20, 0], [L - 150, 0], [m.r14 + 50, 4]],
      gifts: [[m.r1 - 80, 10], [m.garden - 140, 9], [m.r4 - 20, 9], [m.r7 - 60, 9], [m.r10 - 40, 9], [m.r13 + 20, 10]],
      hazards: [
        { type: 'whirl', s: m.r2 + 50 },
        { type: 'bell', s: m.r5 + 10 },
        { type: 'cat', s: m.r9 + 10, side: 1 },
        { type: 'lantern', s: m.r10 - 80, n: 2, gap: 24 },
        { type: 'daruma', s0: m.r14 + 100, s1: m.r13 + 20 },
      ],
      objects: [
        { type: 'shoji', s: m.r1 - 40 }, { type: 'pins', s: m.r2 - 100, x: 3 }, { type: 'sumo', s: m.r3 + 10 }, { type: 'daikon', s: m.r6 + 10, x: -4 },
        { type: 'umbrella', s: m.r8, x: 0 }, { type: 'koinobori', s: m.r11 - 10, x: -3 }, { type: 'drum', s: m.r14 - 20, x: 3 },
      ],
    }),
  },
};
