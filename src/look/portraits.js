// Portraits of everybody in the story who does not drive a cart of the shop: people, birds, the map and the big fish. Dai and Kuro have carts, so they are photographed as drivers. The gallery asks for them as 'bust:<id>'.
import * as THREE from 'three';
import { cast, CASTING } from './folk.js';
import { makeGiant } from './giants.js';
import { propMat } from './props.js';

const V = THREE.Vector3, PI = Math.PI;
// what must fit the frame: x, y, z of the middle and the half size; then the angle of the eye
const SHOT = { map: [[0, 1.5, 0], 1.6, -10], stork: [[0, 2.2, -0.2], 1.15, -28], crow: [[0, 1.5, 0.1], 0.98, -28], narrator: [[0.12, 2.06, 0], 1.0, -14], thief: [[0.12, 2.06, 0], 1.0, -14], grandma: [[0, 2.2, 0], 1.08, -14], namazu: [[0, 2.5, -1.2], 3.3, -24] };
export const PORTRAITS = [...CASTING, 'namazu'];
const ball = (c, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8).translate(...c)); m.geometry.computeBoundingSphere(); return m; };
/** Puts the figure into the set G of the gallery and returns the picture's settings, null for a driver. */
export function portrait(G, id) {
  if (!PORTRAITS.includes(id)) return null; const [mid, half, az] = SHOT[id] || [[0, 2.0, 0], 0.95, -16], turn = new THREE.Group(), mark = ball([-mid[0], mid[1], -mid[2]], half); turn.rotation.y = PI; G.extra ||= [];
  if (id === 'namazu') {
    const g = makeGiant(id, 2), s = { v: 0, steer: 0, lost: 0, hurt: 0, awake: false, beaten: false, warn: 0, hot: false, dir: 1 }; for (let i = 0; i < 40; i++) { g.pose?.(1 / 60, i / 60, s); g.look(1 / 60, i / 60, s); }
    turn.add(g.root); G.add(turn); G.extra.push(g);
  } else { const g = cast(id, 2); turn.add(new THREE.Mesh(g, propMat.one)); turn.children[0].castShadow = turn.children[0].receiveShadow = true; G.add(turn); G.extra.push(g); }
  G.extra.push(mark.geometry, mark.material); return { az, el: 5, fov: 20, fit: [mark], box: [-0.95, -0.95, 0.95, 0.95], key: [0.1, 0.55, 0.9], back: [-0.9, 0.5, -0.7], rim: 2.2, sun: 3.0, exposure: 1.15, size: half * 2.4 };
}
