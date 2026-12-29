// What ice, wind, currents, tides, cannons, trains and closed gates look like. The rules are in ../roadkit.js.
// Still pieces go into kits (one mesh each, culled by the world); only what moves or shines has a mesh of its own.
import * as THREE from 'three';
import { clamp, hash, lerp, mod, sat, TAU } from '../core.js';
import { CANNON, gust, isOpen, tide, train } from '../roadkit.js';
import { LANE } from '../track.js';
import { customMat, SOFT } from '../print.js';
import { C, Kit, propMat } from './props.js';
import { floodMat } from './water.js';
import { surface } from './surfaces.js';

const V3 = THREE.Vector3, M4 = THREE.Matrix4;

export function buildFeats(track, ctx) {
  const { q, print, kit } = ctx, group = new THREE.Group(), live = [], wakes = [], mats = [], o = {};
  group.name = 'feats';
  const M = new M4(), M2 = new M4(), Mz = new M4(), ZERO = new M4().makeScale(0, 0, 0), I = new M4();
  const lift = (lane, s) => track.fs[lane].ramp[track.idx(s)];
  const pt = (lane, s, x, h) => { track.at(s, lane * LANE + x, h + lift(lane, s), o); return [o.x, o.y, o.z]; };
  // local axes on the road: x right, y up, z back toward whoever is coming
  const place = (m, lane, s, x, h) => { track.at(s, lane * LANE + x, h + lift(lane, s), o); m.set(o.rx, o.ux, -o.tx, o.x, o.ry, o.uy, -o.ty, o.y, o.rz, o.uz, -o.tz, o.z, 0, 0, 0, 1); return m; };
  const edge = (lane, s, sd) => track.edge(s, sd, lane * LANE);
  const near = (eye, at, r) => !eye || (eye.x - at.x) ** 2 + (eye.z - at.z) ** 2 < r * r;
  const middle = (z) => { track.at((z.s0 + z.s1) / 2, z.lane * LANE, 0, o); return { x: o.x, y: o.y, z: o.z, r: (z.s1 - z.s0) / 2 }; };
  const add = (mesh, cast = false) => { mesh.castShadow = cast && q > 0; mesh.receiveShadow = q > 0; mesh.userData.noCast = !mesh.castShadow; group.add(mesh); return mesh; };
  const own = (m) => { mats.push(m); return m; };
  // a model of one's own, built like every prop
  const model = (fn) => { const k = new Kit({ q, print }); k.ao = false; k.snow = false; fn(k); return k.build(); };
  const many = (geo, n, cast) => { const m = new THREE.InstancedMesh(geo, propMat.many, n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO); m.frustumCulled = false; m.userData.moves = true; return add(m, cast); };
  // a strip of road: fn(t across 0..1, s) -> [x, h]; per vertex extras from `extra(t, s, x)`
  const ribbon = (lane, s0, s1, cols, fn, extra, name, size) => {
    const p = [], n = [], e = [], ix = [], rows = Math.max(2, Math.ceil((s1 - s0) / 3)), F = track.fs[lane];
    for (let r = 0; r <= rows; r++) {
      const s = lerp(s0, s1, r / rows);
      for (let j = 0; j <= cols; j++) { const c = fn(j / cols, s); p.push(...pt(lane, s, c[0], c[1])); n.push(o.ux, o.uy, o.uz); e.push(...extra(j / cols, s, c[0])); }
      if (r && F.floor[track.idx(s)] && F.floor[track.idx(s - 3)]) for (let j = 0; j < cols; j++) { const a = (r - 1) * (cols + 1) + j, b = a + cols + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute(name, new THREE.Float32BufferAttribute(e, size)); g.setIndex(ix); g.computeBoundingSphere(); return g;
  };
  const across = (lane, inset = 0) => (t, s) => lerp(-edge(lane, s, -1) + inset, edge(lane, s, 1) - inset, t);
  const ends = (z, s, e = 12) => sat(Math.min(s - z.s0, z.s1 - s) / e);

  /* ---------- ice: a glossy blue skin with cracks, and crystals along both edges ---------- */
  function ice(z) {
    const S = surface('ice', q), x = across(z.lane, 0.1), k = kit('feat' + z.id);
    const g = ribbon(z.lane, z.s0, z.s1, 6, (t, s) => [x(t, s), 0.035], (t, s, xx) => [1, 1, 1, Math.min(1, 0.12 + ends(z, s, 10))], 'color', 4);
    const P = g.attributes.position, rows = P.count / 7, uv = new Float32Array(P.count * 2);
    for (let r = 0; r < rows; r++) { const s = lerp(z.s0, z.s1, r / (rows - 1)); for (let j = 0; j <= 6; j++) uv.set([x(j / 6, s) / S.scale, s / S.scale], (r * 7 + j) * 2); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const m = own(new THREE.MeshStandardMaterial({ map: S.map, color: 0xd6ecff, roughness: q > 0 ? 0.13 : 0.3, metalness: 0.05, vertexColors: true, transparent: q > 0, opacity: 0.84, depthWrite: q === 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    if (q > 0) { m.normalMap = S.normalMap; m.normalScale.set(0.4, 0.4); }
    add(new THREE.Mesh(g, m)).name = 'ice';
    for (let s = z.s0; s <= z.s1; s += q > 0 ? 7 : 12) for (const sd of [-1, 1]) {
      if (!track.fs[z.lane].floor[track.idx(s)]) continue; const h = hash(s, sd), big = s - z.s0 < 7 || z.s1 - s < 7 ? 2 : 1;
      place(M, z.lane, s, sd * (edge(z.lane, s, sd) + 0.35), 0); k.on(M, () => { for (let i = 0; i < 3; i++) k.poly('lacquer', 8, 0.55 * big, { c: i ? 0xbfe4ff : 0xffffff, p: [(i - 1) * 0.4, (0.5 + (i === 1 ? 0.5 : 0) + h * 0.3) * big, (i - 1) * 0.5], s: [0.55, 1.6 + (i === 1 ? 0.8 : 0), 0.55], r: [(i - 1) * 0.3, h * 6, sd * -0.15], noSnow: true }); });
    }
  }

  /* ---------- wind: koi on poles on the windward side, and streaks that cross the road ---------- */
  const STREAK_V = `attribute vec3 aAcross; attribute vec4 aP; uniform float uT, uK; varying vec2 vQ; varying vec3 vW;
void main(){ float h=fract(uT*aP.w+aP.z), head=h*1.6-.3, back=head-aP.x*.3; vec3 p=position+aAcross*back; p.y+=aP.y*(.05+.07*uK)+sin(back*7.+aP.z*30.)*.35; vQ=vec2(aP.x, smoothstep(-.3,0.,head)*(1.-smoothstep(1.,1.3,head))); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const STREAK_F = `#COMMON
uniform float uK; varying vec2 vQ; varying vec3 vW; void main(){ float a=uK*(1.-vQ.x)*vQ.y*.85; vec3 c=haze(vec3(.95,.98,1.),vW); gl_FragColor=vec4(c*a,a*.75); }`;
  function wind(z) {
    const side = z.side || 1, from = -side, k = kit('feat' + z.id), at = [], H = 9;
    for (let s = z.s0 + 4; s <= z.s1 - 2; s += q > 0 ? 13 : 20) {
      if (!track.fs[z.lane].floor[track.idx(s)]) continue; const x = from * (edge(z.lane, s, from) + 1.3); at.push([s, x]);
      place(M, z.lane, s, x, 0); k.on(M, () => { k.cyl('lacquer', 0.22, 0.15, H + 1.2, 7, { c: C.black, p: [0, (H + 1.2) / 2 - 0.6, 0] }); k.ball('gold', 0.34, { c: C.gold, p: [0, H + 0.75, 0] }, 8, 6); k.torus('gold', 0.62, 0.07, 4, 10, { c: C.gold, p: [side * 0.35, H, 0], r: [0, Math.PI / 2, 0] }); });
    }
    const L = 5.2, sock = model((k) => { // mouth at the origin, body toward +x
      const bands = [[0, 0.7, 0.72], [0.16, 0.76, 0.76], [0.34, 0.68, 0.72], [0.52, 0.56, 0.6], [0.7, 0.42, 0.46], [0.86, 0.26, 0.34]];
      for (let i = 0; i < bands.length - 1; i++) { const [u, r] = bands[i], [u1, , r1] = bands[i + 1]; k.cyl('cloth', r, r1, (u1 - u) * L, 9, { c: i % 2 ? 0xfff6e6 : 0xffffff, tint: i % 2 ? 0 : 1, p: [(u + u1) / 2 * L, 0, 0], r: [0, 0, -Math.PI / 2], open: true }); }
      for (const s of [-1, 1]) { k.ball('cloth', 0.24, { c: 0xfff6e6, p: [0.7, 0.2, s * 0.68], s: [1, 1, 0.4] }, 8, 6); k.ball('cloth', 0.12, { c: C.black, p: [0.7, 0.2, s * 0.8] }, 6, 5); k.box('cloth', 1.3, 0.9, 0.06, { c: 0xffffff, tint: 1, p: [L * 0.92, s * 0.42, 0], r: [0, 0, s * 0.55], b: 0 }); }
    });
    const socks = many(sock, at.length * 2, false), col = new THREE.Color(), tones = [C.verm, C.indigo, C.gold, 0x2f8a94];
    at.forEach((_, i) => { socks.setColorAt(i * 2, col.set(tones[i % 4])); socks.setColorAt(i * 2 + 1, col.set(tones[(i + 2) % 4])); });
    // streaks
    const p = [], a = [], d = [], ix = []; let n = 0;
    for (let s = z.s0; s < z.s1; s += q > 1 ? 2.4 : q ? 4 : 7) {
      const h1 = hash(s, 1), h2 = hash(s, 2), w = edge(z.lane, s, -1) + edge(z.lane, s, 1), A = pt(z.lane, s, from * (edge(z.lane, s, from) + 2), 0.5 + h1 * h1 * 6), B = pt(z.lane, s + 3, side * (edge(z.lane, s, side) + 2), 0.5 + h1 * h1 * 6), len = w + 4;
      for (const [u, v] of [[0, -1], [1, -1], [1, 1], [0, 1]]) { p.push(...A); a.push(B[0] - A[0], B[1] - A[1], B[2] - A[2]); d.push(u, v, h2, (1.1 + h1 * 0.6) * 22 / len); }
      ix.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aAcross', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(d, 4)); g.setIndex(ix);
    const U = { uT: { value: 0 }, uK: { value: 0 } }, streaks = new THREE.Mesh(g, own(customMat(STREAK_V, STREAK_F, U, SOFT))); streaks.frustumCulled = false; streaks.renderOrder = 4; streaks.visible = false; add(streaks).receiveShadow = false;
    const mid = middle(z);
    live.push((t, dt, lap, eye) => {
      const see = near(eye, mid, mid.r + 420); socks.visible = see; if (!see) { streaks.visible = false; return; }
      const G = gust(z, t), K = G.k; U.uT.value = t; U.uK.value = Math.max(K, G.soon * 0.22); streaks.visible = U.uK.value > 0.01;
      for (let i = 0; i < at.length; i++) for (let j = 0; j < 2; j++) {
        const ph = i * 1.7 + j * 2.9, calm = G.soon ? -0.85 + Math.sin(t * 9 + ph) * 0.38 : -1.38 + Math.sin(t * 2.1 + ph) * 0.07, ang = lerp(calm, -0.05 + Math.sin(t * 17 + ph) * 0.05, K);
        place(M, z.lane, at[i][0], at[i][1], H - j * 3); M.multiply(M2.makeRotationY((side < 0 ? Math.PI : 0) + Math.sin(t * (3 + 9 * K) + ph) * 0.12)).multiply(Mz.makeRotationZ(ang)); socks.setMatrixAt(i * 2 + j, M);
      }
      socks.instanceMatrix.needsUpdate = true;
    });
  }

  /* ---------- current: a strip of running liquid with arrows that go where it takes you ---------- */
  const FLOW_V = `attribute vec4 aFlow; varying vec4 vF; varying vec3 vW; void main(){ vF=aFlow; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
  const FLOW_F = `#COMMON
uniform float uT, uV, uLen; uniform vec3 deep, body, bright; varying vec4 vF; varying vec3 vW;
void main(){
  float u=vF.x, s=vF.y, W=vF.z, x=(u-.5)*W, dir=sign(uV), run=s-uV*uT*1.3;
  float n=vnoise(vec2(x*.9, run*.22))*.65+vnoise(vec2(x*2.3+7., (s-uV*uT*1.8)*.55))*.35;
  vec3 c=mix(deep, body, smoothstep(.25,.8,n));
  float k=fract((run + dir*abs(x)*1.1)/11.), aa=fwidth(s)/11.+.01;
  float big=min(1.,(W*.5-.7)/max(abs(x),.01));
  float arrow=smoothstep(.0,aa,k)*(1.-smoothstep(.26,.26+aa,k))*smoothstep(W*.5-.55,W*.5-.9,abs(x));
  c=mix(c, bright, arrow);
  float edgeD=W*.5-abs(x), lace=vnoise(vec2(x*3., run*.9));
  float foam=(1.-smoothstep(.25,.85,edgeD+(lace-.5)*.7))+smoothstep(.78,.92,n)*.45;
  c=mix(c, vec3(1.,.97,.9), clamp(foam,0.,1.));
  float a=clamp(.84+arrow*.16+foam*.16,0.,1.)*smoothstep(0.,9.,min(vF.w, uLen-vF.w));
  c=haze(c,vW);
  gl_FragColor=vec4(c*a, a*(1.-arrow*.22));
}`;
  function current(z) {
    const v = z.v || 10, x0 = z.x0, x1 = z.x1, half = (s) => track.fs[z.lane].w[track.idx(s)], tone = v > 0 ? [0xa85a0a, 0xeaa022, 0xfff09a] : [0x0d3a7a, 0x1f78c4, 0xb4f2ff];
    const col = (h) => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace), custom = z.colour != null;
    const deep = custom ? col(z.colour).multiplyScalar(0.62) : col(tone[0]), body = custom ? col(z.colour) : col(tone[1]), bright = custom ? col(z.colour).lerp(col(0xffffff), 0.65) : col(tone[2]);
    const g = ribbon(z.lane, z.s0, z.s1, 4, (t, s) => [lerp(x0, x1, t) * half(s), 0.125], (t, s) => [t, s, Math.abs(x1 - x0) * half(s), s - z.s0], 'aFlow', 4);
    const U = { uT: { value: 0 }, uV: { value: v }, uLen: { value: z.s1 - z.s0 }, deep: { value: deep }, body: { value: body }, bright: { value: bright } };
    const m = own(customMat(FLOW_V, FLOW_F, U, { ...SOFT, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })), mesh = new THREE.Mesh(g, m); mesh.renderOrder = -0.5; add(mesh).name = 'current';
    live.push((t) => { U.uT.value = t; });
  }

  /* ---------- tide: a sheet of water that comes over the road and goes again; striped poles show how high ---------- */
  function tides(z) {
    const x = across(z.lane, -0.3), k = kit('feat' + z.id);
    const g = ribbon(z.lane, z.s0, z.s1, 8, (t, s) => [x(t, s), Math.sin(s * 0.4 + t * 9) * 0.015 - 0.45 * (1 - ends(z, s, 14))], (t, s) => [Math.max(0, 1 - Math.min(Math.min(s - z.s0, z.s1 - s) / 9, Math.min(t, 1 - t) * 10))], 'aShore', 1);
    const m = own(floodMat({ q, print })), mesh = add(new THREE.Mesh(g, m)); mesh.renderOrder = -1; mesh.visible = false; mesh.userData.moves = true; mesh.name = 'tide'; wakes.push(m);
    for (let s = z.s0; s <= z.s1; s += 14) for (const sd of [-1, 1]) {
      if (!track.fs[z.lane].floor[track.idx(s)]) continue; place(M, z.lane, s, sd * (edge(z.lane, s, sd) + 0.9), 0);
      k.on(M, () => { for (let i = 0; i < 5; i++) k.cyl('lacquer', 0.3, 0.3, 0.7, 7, { c: i % 2 ? 0xfff6e6 : 0x1f6fb0, p: [0, i * 0.7, 0] }); k.ball('gold', 0.34, { c: C.gold, p: [0, 3.4, 0] }, 8, 6); });
    }
    const mid = middle(z);
    live.push((t, dt, lap, eye) => {
      const h = tide(z, t); mesh.visible = h > 0.02 && near(eye, mid, mid.r + 600); if (!mesh.visible) return;
      mesh.matrix.makeTranslation(0, -0.25 + 0.68 * h, 0); mesh.matrixWorld.copy(mesh.matrix);
    });
  }

  /* ---------- cannon: an iron and lacquer mouth that swallows the road, a hoop and cushions where you come down ---------- */
  // a tube along the road: rings at distances `rows`, centre height and radius per row; inward true shows its inside
  function barrel(lane, rows, seg, inward) {
    const p = [], n = [], ix = [];
    rows.forEach(([s, cy, r], i) => {
      place(M, lane, s, 0, cy); const e = M.elements;
      for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, c = Math.cos(a), d = Math.sin(a), nx = e[0] * c + e[4] * d, ny = e[1] * c + e[5] * d, nz = e[2] * c + e[6] * d, k = inward ? -1 : 1; p.push(e[12] + nx * r, e[13] + ny * r, e[14] + nz * r); n.push(nx * k, ny * k, nz * k); }
      if (i) for (let j = 0; j < seg; j++) { const a = (i - 1) * (seg + 1) + j, b = a + seg + 1; if (inward) ix.push(a, b, a + 1, a + 1, b, b + 1); else ix.push(a, a + 1, b, b, a + 1, b + 1); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
  }
  function cannon(z) {
    const D = z.s1 - z.s0, H = z.h || CANNON.h, arc = (a) => 4 * H * clamp(a / D, 0, 1) * (1 - clamp(a / D, 0, 1)), seg = q > 0 ? 24 : 14;
    const W = track.fs[z.lane].w[track.idx(z.s0 - 4)], cy = 4.5, R = Math.hypot(W + 1.2, cy), k = kit('gatefeat' + z.id);
    const rows = [-2, 3, 8, 13, 18].map((a) => [z.s0 + a, cy + arc(a), R * (1 - 0.014 * Math.max(0, a))]);
    k.add('lacquer', barrel(z.lane, rows, seg, false), { c: 0x2a2c3c, noAo: true, wear: 0 });
    k.add('matte', barrel(z.lane, rows.map(([s, c, r]) => [s, c, r - 0.5]), seg, true), { c: 0x5a1512, noAo: true, wear: 0 });
    const ring = (s, c, r, t, mat, col) => { place(M, z.lane, s, 0, c); k.on(M, () => k.torus(mat, r, t, 8, seg * 2, { c: col, noAo: true, wear: 0 })); };
    const [s0, c0, r0] = rows[0];
    ring(s0, c0, r0 + 0.35, 1.25, 'lacquer', C.verm); ring(s0 - 1.1, c0, r0 + 0.4, 0.28, 'gold', C.gold); ring(s0 - 1.1, c0, r0 - 0.55, 0.22, 'glow', 0xffa63a);
    for (const i of [1, 2, 3, 4]) { const [s, c, r] = rows[i]; ring(s, c, r + 0.15, 0.55, i % 2 ? 'gold' : 'lacquer', i % 2 ? C.gold : C.verm); if (i < 4) ring(s, c, r - 0.5, 0.16, 'glow', i % 2 ? 0xffd25a : 0xff6a2a); }
    place(M, z.lane, s0, 0, c0); k.on(M, () => {
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; if (Math.sin(a) * (r0 + 1) + c0 < 0.5) continue; k.poly('gold', 4, 0.75, { c: 0xfff1c9, p: [Math.cos(a) * (r0 - 0.9), Math.sin(a) * (r0 - 0.9), 1.1], s: [0.9, 0.9, 1.6] }); } // teeth
      for (const sd of [-1, 1]) { const x = sd * (r0 + 2.1), y = 2.2 - c0; k.torus('matte', 3.4, 0.55, 6, 22, { c: C.woodD, p: [x, y, -4], r: [0, Math.PI / 2, 0] }); k.cyl('gold', 0.9, 0.9, 1.6, 10, { c: C.gold, p: [x, y, -4], r: [0, 0, Math.PI / 2] }); for (let j = 0; j < 4; j++) k.box('matte', 0.45, 6.6, 0.55, { c: C.wood, p: [x, y, -4], r: [j * Math.PI / 4, 0, 0], b: 0 }); }
      k.tube('matte', [[0, r0 + 1, 0], [1.2, r0 + 3.4, 0.6], [-0.4, r0 + 5, 1], [1.6, r0 + 6.2, 1.4]], 0.22, 5, 14, { c: 0xe8d6a0 }); k.poly('glow', 8, 0.95, { c: 0xffc23a, p: [1.6, r0 + 6.4, 1.4] });
    });
    // where you come down: a hoop, a cushion on the lip and rings painted on the road
    const l = kit('gatefeat' + z.id + 'land'), W1 = track.fs[z.lane].w[track.idx(z.s1 + 2)], R1 = Math.hypot(W1 + 1.4, cy);
    place(M, z.lane, z.s1 - 2, 0, cy); l.on(M, () => { const n = 20; for (let i = 0; i < n; i++) l.torus('lacquer', R1, 0.8, 7, 5, { c: i % 2 ? 0xfff6e6 : C.verm, arc: TAU / n, r: [0, 0, i / n * TAU], noAo: true, wear: 0.03 }); l.torus('glow', R1 - 1, 0.14, 4, 48, { c: 0xffd25a }); });
    place(M, z.lane, z.s1 - 4, 0, -0.55); l.on(M, () => { const w = W1 * 2 + 1, n = 9; for (let i = 0; i < n; i++) l.cyl('cloth', 1.1, 1.1, w / n, 10, { c: i % 2 ? 0xfff6e6 : C.verm, p: [(i + 0.5) / n * w - w / 2, 0, 0], r: [0, 0, Math.PI / 2] }); });
    place(M, z.lane, z.s1 + 9, 0, 0.06); l.on(M, () => [6.5, 4.4, 2.3].forEach((r, i) => l.torus('lacquer', r, 0.34, 3, 36, { c: i % 2 ? 0xfff6e6 : C.verm, r: [Math.PI / 2, 0, 0], s: [1, 1, 0.18], noAo: true })));
  }

  /* ---------- train: rails in the road, warning lamps, a little steam train with a face ---------- */
  const WARN_V = `attribute vec2 aW; varying vec2 vW2; varying vec3 vW; void main(){ vW2=aW; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
  const WARN_F = `#COMMON
uniform float uT, uOn; varying vec2 vW2; varying vec3 vW;
void main(){ float on=uOn*(vW2.y<.5 ? step(.5,fract(uT*2.2+vW2.x)) : .35+.65*step(.45,fract(vW2.x-uT*2.2))); vec3 c=mix(vec3(.30,.04,.05), vec3(1.,.30,.16), on); float a=vW2.y<.5 ? 1. : .12+.8*on; c=haze(c,vW); gl_FragColor=vec4(c*a, a*(1.-on*.45)); }`;
  function rails(z) {
    const x = z.x || 0, k = kit('feat' + z.id), dir = z.dir || -1, floor = (s) => track.fs[z.lane].floor[track.idx(s)];
    for (let s = z.s0; s < z.s1 - 0.1; s += 4) {
      const s1 = Math.min(z.s1, s + 4); if (!floor(s) || !floor(s1)) continue;
      for (const e of [-1.35, 1.35]) { const a = pt(z.lane, s, x + e, 0.1), b = pt(z.lane, s1, x + e, 0.1); k.beam('gold', a, b, 0.2, { c: 0xc4c8d8, t2: 0.24, noSnow: true }); }
      for (const d of [0, 2]) { place(M, z.lane, s + d, x, 0.035); k.on(M, () => k.box('matte', 4.3, 0.07, 0.85, { c: 0x4a2c22, b: 0, noSnow: true })); }
    }
    // end stops: a portal the train comes out of and goes into
    for (const s of [z.s0, z.s1]) { place(M, z.lane, s, x, 0); k.on(M, () => { for (const e of [-2.7, 2.7]) { k.box('lacquer', 0.6, 6.4, 0.6, { c: C.black, p: [e, 3, 0] }); k.box('gold', 0.8, 0.4, 0.8, { c: C.gold, p: [e, 6.3, 0] }); } k.box('lacquer', 7, 0.7, 0.9, { c: C.verm, p: [0, 6.8, 0] }); }); }
    const p = [], a = [], ix = []; let n = 0;
    const quad = (A, B, C2, D, ph, kind) => { p.push(...A, ...B, ...C2, ...D); for (let i = 0; i < 4; i++) a.push(ph, kind); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
    for (let s = z.s0; s <= z.s1; s += 38) for (const sd of [-1, 1]) {
      if (!floor(s)) continue; const w = sd * (edge(z.lane, s, sd) + 0.8);
      place(M, z.lane, s, w, 0); k.on(M, () => { k.cyl('lacquer', 0.18, 0.14, 4.6, 7, { c: C.black, p: [0, 2.2, 0] }); for (const r of [-0.75, 0.75]) k.box('lacquer', 2.3, 0.34, 0.14, { c: C.gold, p: [0, 4.7, 0], r: [0, 0, r], b: 0 }); k.box('matte', 2, 0.9, 0.3, { c: C.black, p: [0, 3.3, 0] }); });
      for (const [e, ph] of [[-0.52, 0], [0.52, 0.5]]) { const c = [pt(z.lane, s - 0.2, w + e, 3.3)]; for (let i = 0; i < 8; i++) c.push(pt(z.lane, s - 0.2, w + e + Math.cos(i / 8 * TAU) * 0.42, 3.3 + Math.sin(i / 8 * TAU) * 0.42)); for (let i = 1; i <= 8; i++) quad(c[0], c[i], c[i % 8 + 1], c[0], ph + (sd > 0 ? 0.5 : 0), 0); }
    }
    for (let s = z.s0 + 3; s < z.s1 - 4; s += 5) { if (!floor(s) || !floor(s + 3)) continue; // chevrons between the rails, pointing the way the train goes
      const tip = s + (dir > 0 ? 2.6 : 0), base = s + (dir > 0 ? 1 : 1.6), t = dir > 0 ? 1.1 : -1.1;
      for (const e of [-1, 1]) quad(pt(z.lane, tip, x, 0.09), pt(z.lane, base, x + e * 1.1, 0.09), pt(z.lane, base - t, x + e * 1.1, 0.09), pt(z.lane, tip - t, x, 0.09), (s * dir) / -20, 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(a, 2)); g.setIndex(ix); g.computeBoundingSphere();
    const U = { uT: { value: 0 }, uOn: { value: 0 } }, warn = new THREE.Mesh(g, own(customMat(WARN_V, WARN_F, U, { ...SOFT, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }))); warn.renderOrder = -1; add(warn).name = 'warn';
    // the train: front toward -z
    const wheels = (k, zs) => { for (const zz of zs) for (const e of [-1, 1]) { k.cyl('lacquer', 0.72, 0.72, 0.32, 10, { c: C.black, p: [e * 1.45, 0.8, zz], r: [0, 0, Math.PI / 2] }); k.cyl('gold', 0.26, 0.26, 0.4, 8, { c: C.gold, p: [e * 1.47, 0.8, zz], r: [0, 0, Math.PI / 2] }); } };
    const engine = model((k) => {
      wheels(k, [-3.8, -1.2, 1.6, 4.2]); k.box('lacquer', 3, 0.6, 12.4, { c: C.black, p: [0, 1.15, 0.1] });
      k.cyl('lacquer', 1.6, 1.6, 7.2, 14, { c: 0x23222c, p: [0, 2.95, -2], r: [Math.PI / 2, 0, 0] });
      for (const zz of [-5.3, -2.6, 0.3]) k.torus('gold', 1.64, 0.13, 4, 20, { c: C.gold, p: [0, 2.95, zz] });
      k.cyl('lacquer', 0.5, 0.85, 1.7, 10, { c: C.black, p: [0, 5.1, -3.9] }); k.torus('gold', 0.86, 0.16, 4, 14, { c: C.gold, p: [0, 5.95, -3.9], r: [Math.PI / 2, 0, 0] }); k.ball('gold', 0.62, { c: C.gold, p: [0, 4.5, -1.2] }, 10, 8);
      k.box('lacquer', 3.5, 3.4, 4, { c: C.verm, p: [0, 3.1, 3.8] }); k.box('lacquer', 4, 0.45, 4.8, { c: C.black, p: [0, 5, 3.8] });
      for (const e of [-1, 1]) k.box('glow', 0.08, 1.1, 1.5, { c: 0xffd27a, p: [e * 1.78, 3.7, 3.8], b: 0 });
      // the face: a cream plate, two lamp eyes with pupils, brows and a toothy grille
      k.cyl('lacquer', 1.85, 1.85, 0.5, 18, { c: C.verm, p: [0, 2.95, -5.75], r: [Math.PI / 2, 0, 0] }); k.cyl('lacquer', 1.55, 1.55, 0.5, 18, { c: 0xfff0d4, p: [0, 2.95, -5.9], r: [Math.PI / 2, 0, 0] });
      for (const e of [-1, 1]) { k.ball('glow', 0.5, { c: 0xfff3b0, p: [e * 0.66, 3.35, -6.1], s: [1, 1, 0.5] }, 10, 8); k.ball('lacquer', 0.19, { c: C.black, p: [e * 0.6, 3.3, -6.35], s: [1, 1, 0.5] }, 8, 6); k.box('lacquer', 0.95, 0.2, 0.14, { c: C.black, p: [e * 0.68, 3.98, -6.2], r: [0, 0, e * 0.28], b: 0 }); }
      k.box('lacquer', 1.7, 0.5, 0.2, { c: C.black, p: [0, 2.3, -6.15] }); for (let i = -2; i <= 2; i++) k.box('lacquer', 0.2, 0.3, 0.1, { c: 0xfff6e6, p: [i * 0.32, 2.38, -6.28], b: 0 });
      for (let i = -3; i <= 3; i++) k.beam('gold', [i * 0.55, 1.2, -6], [i * 0.72, 0.25, -7], 0.2, { c: C.gold });
    });
    const car = model((k) => {
      wheels(k, [-3.3, 3.3]); k.box('lacquer', 3, 0.5, 10, { c: C.black, p: [0, 1.1, 0] });
      k.box('lacquer', 3.4, 2.9, 9.6, { c: C.verm, p: [0, 2.8, 0] }); k.box('lacquer', 3.9, 0.35, 10.2, { c: C.black, p: [0, 4.4, 0] }); k.cyl('lacquer', 1.3, 1.3, 9.8, 10, { c: 0x23222c, p: [0, 4.4, 0], r: [Math.PI / 2, 0, 0], s: [1.1, 1, 0.45] });
      k.box('gold', 3.46, 0.18, 9.66, { c: C.gold, p: [0, 2.2, 0], b: 0 });
      for (const e of [-1, 1]) for (let i = -2; i <= 2; i++) k.box('glow', 0.08, 1.1, 1.2, { c: 0xffd27a, p: [e * 1.73, 3.25, i * 1.8], b: 0 });
      for (const zz of [-4.83, 4.83]) { k.box('glow', 1.3, 1, 0.08, { c: 0xffd27a, p: [0, 3.3, zz], b: 0 }); for (const e of [-1, 1]) k.ball('glow', 0.24, { c: 0xff3a2a, p: [e * 1.3, 1.9, zz] }, 8, 6); }
    });
    const head = add(new THREE.Mesh(engine, propMat.one), true); head.userData.moves = true; head.frustumCulled = false; head.visible = false; head.name = 'engine';
    const cars = many(car, 3, true); cars.name = 'cars';
    const puffs = many(model((k) => k.ball('matte', 1, { c: 0xf4f2f6 }, 8, 6)), q > 0 ? 9 : 5, false);
    const mid = middle(z), where = (s) => sat(Math.min(s - z.s0 + 3, z.s1 + 3 - s) / 7);
    live.push((t, dt, lap, eye) => {
      const P = train(z, t, track.length), k2 = P.len / 46; U.uT.value = t; U.uOn.value = P.warn ? 1 : 0;
      const see = P.on && near(eye, mid, mid.r + 600); cars.visible = puffs.visible = see; if (!see) { head.visible = false; return; }
      const turn = P.dir < 0 ? Math.PI : 0;
      const pose = (m, s, sc) => { place(m, z.lane, mod(s, track.length), x, 0.12); m.multiply(M2.makeRotationY(turn)).multiply(Mz.makeScale(sc, sc, sc * k2)); return m; };
      let s = P.s - P.dir * 6.8 * k2, sc = where(s); head.visible = sc > 0.01; if (head.visible) { pose(head.matrix, s, sc); head.matrixWorld.copy(head.matrix); }
      for (let i = 0; i < 3; i++) { s = P.s - P.dir * (18.8 + i * 11) * k2; sc = where(s); if (sc > 0.01) cars.setMatrixAt(i, pose(M, s, sc)); else cars.setMatrixAt(i, ZERO); }
      cars.instanceMatrix.needsUpdate = true;
      const chim = P.s - P.dir * 2.9 * k2, v = z.v || 48;
      for (let i = 0; i < puffs.count; i++) {
        const age = mod(t * 1.5 + i / puffs.count, 1), ps = chim - P.dir * v * age * 0.55, size = (0.5 + age * 2.1) * (1 - age * age) * 1.3 * where(ps);
        if (size < 0.05 || where(chim) < 0.3) puffs.setMatrixAt(i, ZERO); else { place(M, z.lane, mod(ps, track.length), x + Math.sin(i * 2.4) * age * 2, 6.2 + age * 4.5); M.multiply(M2.makeScale(size, size, size)); puffs.setMatrixAt(i, M); }
      }
      puffs.instanceMatrix.needsUpdate = true;
    });
  }

  /* ---------- side roads that are open on some laps only: two leaves, and a board that counts the laps ---------- */
  function doors(b) {
    const s = b.s0 + 3, w = b.w + 0.5, of = b.lapsOf || 3, k = kit('gatefeat_door' + b.n), pw = Math.min(3.1, (w * 2 - 0.6) / of), Y = 8.9;
    place(M, b.n, s, 0, 0); k.on(M, () => {
      for (const e of [-1, 1]) { k.box('lacquer', 0.85, 11.6, 0.85, { c: C.black, p: [e * (w + 0.35), 5.4, 0] }); k.box('gold', 1.05, 0.5, 1.05, { c: C.gold, p: [e * (w + 0.35), 11.2, 0] }); }
      k.box('lacquer', w * 2 + 2.4, 0.6, 1.1, { c: C.verm, p: [0, Y + 2, 0] }); k.box('lacquer', w * 2 + 0.8, 0.4, 0.7, { c: C.verm, p: [0, Y - 1.85, 0] });
      for (let i = 0; i < of; i++) {
        const x = (i - (of - 1) / 2) * pw, on = isOpen(b, i), pan = pw - 0.22;
        k.box(on ? 'glow' : 'matte', pan, 3.1, 0.3, { c: on ? 0xe8b84a : 0x2a2238, p: [x, Y, 0], b: 0.05, noSnow: true });
        const n = i % 5 + 1, gap = Math.min(0.55, pan / (n + 0.6)); // i + 1 brush strokes
        for (let j = 0; j < n; j++) k.box('lacquer', gap * 0.52, 2 - hash(i, j) * 0.3, 0.12, { c: on ? C.black : 0xa89cb8, p: [x + (j - (n - 1) / 2) * gap, Y + 0.3, 0.2], r: [0, 0, (hash(j, i) - 0.5) * 0.2 - 0.08], b: 0.03 });
        if (on) k.torus('lacquer', 0.34, 0.11, 4, 14, { c: C.verm, p: [x, Y - 1.05, 0.22] }); else for (const r of [-0.75, 0.75]) k.box('lacquer', 1.1, 0.2, 0.12, { c: C.verm, p: [x, Y - 1.05, 0.22], r: [0, 0, r], b: 0 });
      }
    });
    // the frame round this lap's board
    const frame = add(new THREE.Mesh(model((k) => { for (const e of [-1, 1]) { k.box('glow', pw + 0.1, 0.26, 0.3, { c: 0x9ff8ff, p: [0, e * 1.66, 0], b: 0 }); k.box('glow', 0.26, 3.5, 0.3, { c: 0x9ff8ff, p: [e * (pw / 2), 0, 0], b: 0 }); } k.poly('glow', 4, 0.55, { c: 0x9ff8ff, p: [0, 2.7, 0], s: [1, 1.3, 0.5] }); }), propMat.one)); frame.userData.moves = true; frame.name = 'lapframe';
    // one leaf, one metre wide, hinge at x = 0; both faces dressed
    const leaf = model((k) => {
      k.box('lacquer', 0.97, 4.3, 0.3, { c: 0x8e1c18, p: [0.5, 2.45, 0], b: 0.03 }); for (const y of [0.45, 2.45, 4.45]) k.box('lacquer', 1, 0.34, 0.46, { c: C.black, p: [0.5, y, 0], b: 0 });
      for (const zz of [-0.19, 0.19]) { for (const e of [-1, 1]) k.box('lacquer', 0.09, 2.2, 0.06, { c: 0xfff1c9, p: [0.5, 1.45 + (e > 0 ? 2 : 0), zz], r: [0, 0, e * 0.42], b: 0 }); for (const x of [0.12, 0.38, 0.62, 0.88]) for (const y of [0.45, 4.45]) k.ball('gold', 0.13, { c: C.gold, p: [x, y, zz * 1.3], s: [0.3, 1, 0.6] }, 6, 5); }
    });
    const leaves = many(leaf, 2, true); leaves.name = 'leaves';
    let a = null, shown = -1;
    live.push((t, dt, lap) => {
      const open = isOpen(b, lap), want = open ? 1.66 : 0, i = mod(Math.max(0, lap | 0), of);
      if (i !== shown) { shown = i; place(frame.matrix, b.n, s, (i - (of - 1) / 2) * pw, Y); frame.matrix.multiply(M2.makeTranslation(0, 0, 0.3)).decompose(frame.position, frame.quaternion, frame.scale); frame.matrixWorld.copy(frame.matrix); }
      const was = a; a = a == null ? want : a + clamp(want - a, -dt * 2.6, dt * 2.6); if (a === was) return;
      for (const e of [-1, 1]) { place(M, b.n, s, e * w, 0); M.multiply(M2.makeRotationY(e < 0 ? a : Math.PI - a)).multiply(Mz.makeScale(w - 0.04, 1, 1)); leaves.setMatrixAt(e < 0 ? 0 : 1, M); }
      leaves.instanceMatrix.needsUpdate = true;
    });
  }

  const BUILD = { ice, wind, current, tide: tides, cannon, train: rails };
  for (const z of track.feats) BUILD[z.type]?.(z);
  for (const b of track.branches) if (b.laps) doors(b);
  for (const up of live) up(0, 0, 0, null);
  return {
    group,
    update(t, dt, lap = 0, eye = null) { for (let i = 0; i < live.length; i++) live[i](t, dt, lap, eye); },
    wake(...a) { for (let i = 0; i < wakes.length; i++) wakes[i].setCart(...a); },
    dispose() { group.traverse((m) => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); }); for (const m of mats) m.dispose(); },
  };
}
