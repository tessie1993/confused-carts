// Things that stand around the course in numbers. Every kind has a near and a far shape; each frame the ones in view are
// written into two instanced meshes, so a kind costs at most two draw calls however many there are.
import * as THREE from 'three';
import { lampsLit } from './prints.js';
import { models, road, propMat, PEOPLE } from './props.js';
import { upload } from './plants.js';
import { folk, minders, roadside } from './folk.js';

// kind: [model, near distance on mid, casts a shadow, seen up to]
const KIND = {
  house: [(o) => models.house(o), 62, 1], pagoda: [(o) => models.pagoda(o), 85, 1], stall: [(o) => models.stall(o), 42, 1, 420], terrace: [(o) => models.terrace(o), 70, 0], mill: [(o) => models.mill(o), 70, 1], belfry: [(o) => models.belfry(o), 80, 1], stairs: [(o) => models.stairs(o), 70, 1],
  plinth: [(o) => models.plinth(o), 0, 0], tunnelTorii: [(o) => models.torii(15.4, 26, undefined, o), 46, 1], bigTorii: [(o) => models.torii(17, 14, undefined, o), 80, 1], lantern: [(o) => models.lantern(o), 24, 1, 230], chochin: [(o) => models.chochin(o), 40, 1, 420],
  rock: [(o) => models.rock(o), 36, 1, 330], railpost: [(o) => models.railpost(o), 26, 1, 300], nobori: [(o) => models.nobori(o), 40, 0, 420], flag: [(o) => models.flag(o), 46, 0, 420], kite: [(o) => models.kite(o), 70, 0], boat: [(o) => models.boat(undefined, o), 90, 0],
  goat: [(o) => models.goat(o), 40, 1, 260], heron: [(o) => models.heron(o), 40, 0, 260], cairn: [(o) => models.cairn(o), 36, 1, 260], foxShrine: [(o) => models.foxShrine(o), 60, 1, 420], ropeRail: [(o) => models.ropeRail(6, o), 34, 0, 300],
  arrowL: [(o) => road.arrowBoard(-1, o), 0, 0, 420], arrowR: [(o) => road.arrowBoard(1, o), 0, 0, 420],
  ...roadside,
};
// The crowd is one kind with several shapes: all of them up close, two from afar. Colours differ from person to person.
const CROWD = [[0, 1], [0, 1, 4, 5, 6], PEOPLE.map((p, i) => i)], AFAR = 6; // 6 wears a hat

// Shapes stay in memory between races of the same weather and level.
const shapes = { key: '', map: new Map() };
export class Scatter {
  constructor({ q, print }) {
    this.q = q; this.o = { q, print }; this.kinds = new Map(); this.group = new THREE.Group(); this.group.name = 'props'; this.list = []; this.F = new THREE.Frustum(); this.pv = new THREE.Matrix4(); this.s = new THREE.Sphere();
    const key = q + (print === 'winter' ? 's' : lampsLit(print) ? 'n' : ''); if (shapes.key !== key) { for (const m of shapes.map.values()) { m.near.dispose(); m.far?.dispose(); } shapes.map.clear(); shapes.key = key; }
  }
  def(kind, make, near = 40, cast = 0, end = 420) { KIND[kind] = [make, near, cast, end]; shapes.map.delete(kind); }
  put(kind, m, c, v = 0) { let k = this.kinds.get(kind); if (!k) this.kinds.set(kind, (k = [])); k.push([m.clone(), c, v]); if (kind === 'stall') for (const [who, at, robe] of minders(k.length)) this.put(who, at.premultiply(m), robe); }
  // Makes the shapes one by one; yields so the loading screen can breathe.
  *work() {
    const col = new THREE.Color(), c = new THREE.Vector3();
    for (const [kind, l] of this.kinds) {
      const crowd = kind === 'crowd', [make, near, cast, end = 1300] = crowd ? [null, [18, 24, 26][this.q], 0, 300] : KIND[kind], G = [];
      for (const i of crowd ? CROWD[this.q] : [0]) { const id = crowd ? 'person' + i : kind; let g = shapes.map.get(id); if (!g) { shapes.map.set(id, (g = crowd ? folk(i, this.o) : make(this.o))); yield; } G.push(g); }
      const g = G[0], n = l.length, vn = G.length, far = crowd ? [g.far, (G[CROWD[this.q].indexOf(AFAR)] || G[1]).far] : g.far ? [g.far] : null, k = { kind, n, v: new Uint8Array(n).map((_, i) => l[i][2] % vn), near: near * [0.7, 1, 1.7][this.q], end: end * [0.8, 1, 1.3][this.q], mat: new Float32Array(n * 16), col: new Float32Array(n * 3).fill(1), at: new Float32Array(n * 4), lv: new Int8Array(n).fill(-2) };
      g.near.boundingSphere || g.near.computeBoundingSphere(); const S = g.near.boundingSphere;
      l.forEach(([m, h], i) => { m.toArray(k.mat, i * 16); if (h != null) col.set(h).toArray(k.col, i * 3); c.copy(S.center).applyMatrix4(m).toArray(k.at, i * 4); k.at[i * 4 + 3] = S.radius * m.getMaxScaleOnAxis(); });
      const mesh = (geo, shadow) => { const im = new THREE.InstancedMesh(geo, propMat.many, n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.count = 0; im.visible = false; im.name = kind; im.receiveShadow = this.q > 0; im.castShadow = shadow; im.userData.moves = true; this.group.add(im); return im; };
      k.a = G.map((g) => mesh(g.near, !!cast && this.q > 0)); k.b = near > 0 && far && (this.q > 0 || crowd || (g.near.index || g.near.attributes.position).count > 1500) ? far.map((g) => mesh(g, false)) : null; this.list.push(k);
    }
    this.kinds.clear();
  }
  update(camera) {
    camera.updateMatrixWorld(); const { F, s } = this, E = camera.matrixWorld.elements, x = E[12], y = E[13], z = E[14]; F.setFromProjectionMatrix(this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let j = 0; j < this.list.length; j++) {
      const k = this.list[j]; let dirty = false; const fly = k.kind === 'heron';
      for (let i = 0; i < k.n; i++) {
        const o = i * 4, r = k.at[o + 3], d = Math.hypot(k.at[o] - x, k.at[o + 1] - y, k.at[o + 2] - z) - r; s.center.set(k.at[o], k.at[o + 1], k.at[o + 2]); s.radius = r + 5;
        const lv = d < k.end && (d < 10 || F.intersectsSphere(s)) ? (d < k.near || !k.b ? 0 : 1) : -1; if (lv !== k.lv[i] || (fly && lv === 0)) { k.lv[i] = lv; dirty = true; }
      }
      if (!dirty) continue; for (let i = 0; i < k.a.length; i++) k.a[i].count = 0; if (k.b) for (let i = 0; i < k.b.length; i++) k.b[i].count = 0;
      for (let i = 0; i < k.n; i++) {
        const lv = k.lv[i]; if (lv < 0) continue; const set = lv ? k.b : k.a, im = set[k.v[i] % set.length], a = im.instanceMatrix.array, c = im.instanceColor.array, p = im.count * 16, q = im.count++ * 3; for (let e = 0; e < 16; e++) a[p + e] = k.mat[i * 16 + e]; c[q] = k.col[i * 3]; c[q + 1] = k.col[i * 3 + 1]; c[q + 2] = k.col[i * 3 + 2];
        if (fly && !lv) { const dx = a[p + 12] - x, dz = a[p + 14] - z, d = Math.hypot(dx, dz) || 1, t = Math.min(1, Math.max(0, (52 - d) / 34)); a[p + 13] += t * t * 11; a[p + 12] += (dx / d) * t * t * 9; a[p + 14] += (dz / d) * t * t * 9; } // herons leave when the carts come
      }
      for (let i = 0; i < k.a.length; i++) this.send(k.a[i]); if (k.b) for (let i = 0; i < k.b.length; i++) this.send(k.b[i]);
    }
  }
  send(im) { im.visible = im.count > 0; if (im.count) { upload(im.instanceMatrix, im.count); upload(im.instanceColor, im.count); } }
  dispose() { for (const m of this.group.children) m.dispose(); this.list.length = 0; }
}
