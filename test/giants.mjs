// The giants without a browser: node test/giants.mjs out.png '{"ids":["namazu"],"states":["sleep","angry"],"views":["front","chase"],"cell":300,"q":2}'
import { count, load, painter } from './soft.mjs';
const [out = '/tmp/giants.png', opt = '{}'] = process.argv.slice(2), { ids = ['namazu', 'daruma', 'tengu'], masks = false, states = ['calm'], views = ['front', 'back'], cell = 300, q = 2, size = 0, at = null } = JSON.parse(opt);
const { THREE, makeGiant, maskShapes, maskLook, bakedGiants, shapesReady } = await load(`export { makeGiant, maskShapes, maskLook, bakedGiants } from './src/look/giants.js'; export { shapesReady } from './src/look/shape.js';`); await shapesReady; const Sheet = painter(THREE);
const VIEW = { front: [-0.5, 0.28, -1], back: [0.35, 0.5, 1], side: [1, 0.15, -0.05], chase: [0, 0.32, 1], top: [0, 1, 0.3], head: [-0.35, 0.3, -1], face: [0, 0.1, -1], three: [0.8, 0.35, -0.8] };
const STATE = { calm: { lost: 0 }, hit: { lost: 2, hurt: 0.7, awake: true }, awake: { lost: 3, awake: true }, angry: { lost: 4, awake: true }, warn: { lost: 4, awake: true, warn: 0.9, dir: 1 }, hot: { lost: 4, awake: true, warn: 1, hot: true, dir: 1, u: 0.4, t: 0.15 }, curve: { lost: 1, steer: 1 }, beaten: { lost: 5, beaten: true } };
const W = cell * 2, S = new Sheet(W * views.length, W * ids.length * states.length); let row = 0; const got = {};
for (const id of ids) for (const st of states) {
  const g = makeGiant(id, q), s = { v: 45, steer: 0, lost: 0, hurt: 0, awake: false, beaten: false, warn: 0, hot: false, dir: 1, ...STATE[st] }; for (let i = 0; i < 100; i++) { g.pose?.(1 / 60, i / 60, s); g.look(1 / 60, i / 60, s); }
  if (masks) { const HY = { daruma: 6.75, namazu: 4.75, tengu: 6.95 }[id]; maskShapes(q).slice(0, 5 - s.lost).forEach((m, k) => { const o = new THREE.Mesh(m, { uniforms: maskLook(), defines: {} }); o.position.set((k - 2) * 1.2, HY - Math.abs(k - 2) * 0.45, 0.6); g.root.add(o); }); }
  if (row === 0 || !got[id]) got[id] = { ...count(g.root), ms: Math.round(bakedGiants.ms[id]) };
  views.forEach((w, i) => { const e = new THREE.Vector3(...VIEW[w]).normalize(), r = size || (w === 'head' || w === 'face' ? 2.5 : 5), y = at?.[1] ?? (w === 'head' || w === 'face' ? 2.6 : 2.3), z = at?.[2] ?? (w === 'head' || w === 'face' ? -1.5 : 0.3), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 300); cam.position.copy(e).multiplyScalar(r / Math.tan(Math.PI / 18)).add(new THREE.Vector3(at?.[0] ?? 0, y, z)); cam.lookAt(at?.[0] ?? 0, y, z); S.draw(g.root, cam, i * W, row * W, W, e.z < 0 ? [-0.5, 0.75, -0.7] : [0.5, 0.75, 0.6]); }); row++;
}
S.half().save(out); console.log(JSON.stringify(got), JSON.stringify(bakedGiants.ms), out);
