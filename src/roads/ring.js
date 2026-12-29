// The arena of Bumper Ring: a closed oval with no rails, 28 m wide, floating over the sea. Not a road: no cup, not on the
// road screen, and laps mean nothing. The planks and everything on them are drawn by look/sets/ring.js.
import { arc } from './kit.js';

const R = 56, H = 30, Y = 6, W = 14; // end radius, half a straight, height over the sea, half width
export default {
  ring: {
    name: 'Sumo Ring', jp: '土俵', length: 470, open: true, music: 'ring',
    blurb: 'No rails. Do not fall in the sea.',
    theme: { set: 'ring', land: 3, noRoad: true, float: true, ground: { sea: 1.2, reach: 0, hill: 0, steep: 1 }, hr: 16, seed: 41, crowd: [0xd8486a, 0x3a62b4, 0x2f9a90, 0xe8a23a, 0xc23a2a], plants: { a: ['pine'], b: ['pine'], low: ['moss'], line: 0, wild: 0 }, skip: ['hero', 'lamps', 'marks', 'kites', 'gate', 'torii', 'piers', 'strings', 'petals', 'dress'] },
    nodes: () => [
      { x: R, z: 0, y: Y, w: W, mark: 'start' },
      { x: R, z: -H * 0.95, y: Y, w: W },
      ...arc(0, -H, R, 24, 156, 5, Y, Y, W),
      { x: -R, z: -H * 0.95, y: Y, w: W },
      { x: -R, z: 0, y: Y, w: W },
      { x: -R, z: H * 0.95, y: Y, w: W },
      ...arc(0, H, R, 204, 336, 5, Y, Y, W),
      { x: R, z: H * 0.95, y: Y, w: W },
    ],
    zones: () => [],
    place: (m, L) => ({ pads: [], gifts: [0.14, 0.34, 0.54, 0.74, 0.94].map((q) => [q * L, 8]), hazards: [], objects: [] }),
  },
};
