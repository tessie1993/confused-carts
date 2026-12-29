// Stage sets of the cup Nowhere in Particular: a volcano with a temper, rabbits on the moon, a haunted railway and a palace of wrong rooms.
import * as THREE from 'three';
import { TAU, clamp, hash, lerp, mod, rng, sat } from '../../core.js';
import { LANE } from '../../track.js';
import { tide } from '../../roadkit.js';
import { customMat } from '../../print.js';
import { C, Kit, paperLamp, propMat, roof, shoji } from '../props.js';

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
const mtx = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? S.set(s, s, s) : S.set(...s));

/* ---------- shared helpers ---------- */
function build(ctx, fn, big = false) { const k = new Kit({ q: ctx.q, print: ctx.print }); k.ao = false; k.snow = false; k.big = big; fn(k); return k.build(); }
// A mesh of its own: the hero, or anything that moves. Its origin is (x, y, z).
function solid(ctx, name, fn, x = 0, y = 0, z = 0, ry = 0, big = true) {
  const m = new THREE.Mesh(build(ctx, fn, big), propMat.one); m.name = name; m.userData.noCast = true; m.receiveShadow = ctx.q > 0; ctx.root.add(m); set(m, mtx(x, y, z, ry)); return m;
}
// Until the world has settled the set (world.js, end of build) the place is kept in position and turn too, because it works out every matrix once more from those.
function set(m, M) { if (m.matrixWorldAutoUpdate) M.decompose(m.position, m.quaternion, m.scale); m.matrixAutoUpdate = false; m.matrix.copy(M); m.matrixWorld.copy(M); }
// Many of one thing. list: matrices.
function many(ctx, name, fn, list) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(build(ctx, fn), propMat.many, list.length); list.forEach((M, i) => m.setMatrixAt(i, M)); m.name = name; m.userData.noCast = true; m.receiveShadow = ctx.q > 0; m.computeBoundingSphere(); ctx.root.add(m); return m;
}
// Many still things: joined into one mesh per 320 m square of ground, which the world drops when it is far.
function strew(ctx, fn, list) { for (const M of list) ctx.kit('nw' + Math.floor(M.elements[12] / 320) + '_' + Math.floor(M.elements[14] / 320)).on(M, fn); }
// A place given in the drawing of the road (see roads/nowhere.js), turned over on a mirrored road.
const drawn = (track, x, z) => [x * track.scale * (track.mirror ? -1 : 1), z * track.scale];
// Spots beside the road: free of every lane, off the other pieces, away from the side road mouths.
function spots(ctx) {
  const { track, clear, taken } = ctx, o = {};
  const at = (s, x, h = 0) => { track.at(s, x, h, o); return { x: o.x, y: o.y, z: o.z, rx: o.rx, rz: o.rz, tx: o.tx, tz: o.tz, s }; };
  const spot = (s, sd, d, r, n = 0, up = 14) => {
    const X = n * LANE, p = at(s, X + sd * (track.edge(s, sd, X) + d));
    if (!track.F(X).floor[track.idx(s)] || track.F(X).curl[track.idx(s)] > 0.001 || !clear(p.x, p.y - 1, p.z, r, up, 0, n, s) || taken.some((t) => Math.hypot(t[0] - p.x, t[1] - p.z) < t[2] + r * 0.6)) return null;
    if (!n && track.branches.some((b) => sd === b.side && (Math.abs(track.delta(s, b.s0)) < 40 || Math.abs(track.delta(s, b.s1)) < 40))) return null;
    taken.push([p.x, p.z, r]); p.ry = Math.atan2(-p.rx * sd, -p.rz * sd); p.sd = sd; return p;
  };
  // every `gap` metres along the main road from s0 to s1, on changing sides: a list of spots
  const row = (s0, s1, gap, d, r, sides = 0, up) => { const out = []; for (let s = s0, i = 0; s < s1; s += gap, i++) for (const sd of sides ? [-1, 1] : [hash(Math.floor(s), 7) < 0.5 ? -1 : 1]) { const p = spot(s, sd, d, r, 0, up); if (p) out.push(p); } return out; };
  return { at, spot, row };
}
// Stone feet under pieces that stand higher than the ground.
const plinth = (ctx, list, r, c = C.stoneD) => strew(ctx, (k) => k.cyl('matte', r * 1.2, r, 1, 7, { c, p: [0, -0.5, 0] }), list.map((p) => mtx(p.x, p.y - 0.05, p.z, 0, [1, clamp(p.y - Math.max(ctx.SEA, ctx.land.height(p.x, p.z)) + 1.5, 0.3, 90), 1])));
const seated = (list, s = 1, turn = 0) => list.map((p) => mtx(p.x, p.y, p.z, p.ry + turn, typeof s === 'function' ? s(p) : s));
const vary = (lo, hi) => (p) => lerp(lo, hi, hash(Math.floor(p.s), 3));
const count = (ctx, gap) => gap * [1.8, 1.3, 1][ctx.q];

/* ---------- ground of one's own ---------- */
const NW = /* glsl */`
float nwH(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
float nwN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(nwH(i),nwH(i+vec2(1,0)),f.x),mix(nwH(i+vec2(0,1)),nwH(i+vec2(1,1)),f.x),f.y); }
`;
// Replaces grass with: two mottled tones, optional glowing cracks, optional checker of floor tiles (side of one tile in metres).
function earth(ctx, key, a, b, { crack = null, tile = 0, veins = [0.45, 0.75] } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.97, metalness: 0 }), U = { nwA: { value: new THREE.Color(a) }, nwB: { value: new THREE.Color(b) }, nwC: { value: new THREE.Color(crack ?? 0) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 nwW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nnwW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 nwW; uniform vec3 nwA, nwB, nwC;\n' + NW + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
vec2 nwP=nwW.xz+vec2(nwW.y*.7);
float n1=nwN(nwP*.035)*.6+nwN(nwP*.13)*.3+nwN(nwP*.6)*.1;
diffuseColor.rgb=mix(nwA,nwB,smoothstep(.3,.7,n1));
${tile ? `vec2 g=nwW.xz/${tile.toFixed(1)}; float ch=mod(floor(g.x)+floor(g.y),2.); vec2 e=abs(fract(g)-.5); diffuseColor.rgb=mix(nwA,nwB,ch)*(.86+.28*n1)*(1.-.45*smoothstep(.46,.49,max(e.x,e.y)));` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${crack != null ? 'float nc=abs(nwN(nwP*.055)+nwN(nwP*.21)*.35-.67); totalEmissiveRadiance+=nwC*(1.-smoothstep(.006,.03,nc))*smoothstep(' + veins[0].toFixed(2) + ',' + veins[1].toFixed(2) + ',nwN(nwP*.012+7.));' : ''}`);
  };
  m.customProgramCacheKey = () => 'nw-' + key;
  ctx.land.group.traverse((o) => { if (o.isMesh) o.material = m; });
  return m;
}
function plain(ctx, m, y) { const g = new THREE.Mesh(new THREE.CircleGeometry(1900, 40).rotateX(-Math.PI / 2), m); g.name = 'plain'; g.receiveShadow = false; ctx.root.add(g); set(g, mtx(0, y, 0)); return g; }
// Nothing grows here by itself.
const barren = (ctx) => { ctx.land.ground = () => null; };

// Soft puffs that rise from (x, y, z), swell and vanish.
function smoke(ctx, name, x, y, z, { n = 16, rise = 60, r = 9, speed = 0.06, c = 0x57505a, drift = [1, 0.4], mat = 'matte' } = {}) {
  const k = Math.max(5, Math.round(n * [0.5, 0.75, 1][ctx.q]));
  const m = many(ctx, name, (kit) => kit.blob(mat, 1, 5, 1, { c, amp: 0.25, soft: true }), Array.from({ length: k }, () => new THREE.Matrix4())); m.frustumCulled = false;
  const put = (t) => { for (let i = 0; i < k; i++) { const u = mod(t * speed + i / k, 1), s = r * (0.25 + u) * sat((1 - u) * 3) * sat(u * 12); m.setMatrixAt(i, mtx(x + drift[0] * u * u * rise + Math.sin(i * 2.3) * r * u, y + u * rise, z + drift[1] * u * u * rise + Math.cos(i * 1.7) * r * u, i, s)); } m.instanceMatrix.needsUpdate = true; };
  put(0); ctx.hook({ update: put });
}

/* ---------- Grumpy Volcano ---------- */
const LAVA_V = `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const LAVA_F = `#COMMON
uniform float uT; varying vec3 vW;
void main(){
  vec2 p=vW.xz*.11; float a=vnoise(p+vec2(uT*.11,-uT*.07)), b=vnoise(p*2.7-vec2(uT*.19,uT*.13));
  float v=a*.65+b*.35, crust=smoothstep(.46,.62,v);
  vec3 c=mix(vec3(1.,.66,.14), vec3(.93,.27,.05), smoothstep(.22,.46,v));
  c=mix(c, vec3(.22,.09,.10), crust);
  gl_FragColor=vec4(haze(c,vW),1.);
}`;
// Cooled lava: cracked plates with a lit and a shaded lip, ropy folds in places, gold seams and a few pools.
function lavaField(ctx) {
  const m = earth(ctx, 'basalt', 0x2a1f1e, 0x4a362e), old = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    old(s);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `vec2 nwV(vec2 g){ return vec2(nwH(g), nwH(g+5.3))*.8+.1; }
// x: distance to the nearest plate edge (in cells), y: a number for the plate, zw: from the plate centre to here
vec4 nwPlates(vec2 p){
  vec2 g=floor(p), f=fract(p), a=vec2(8.), b=vec2(8.), id=g; float d1=8., d2=8.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)), r=o+nwV(g+o)-f; float d=dot(r,r);
    if(d<d1){ d2=d1; b=a; d1=d; a=r; id=g+o; } else if(d<d2){ d2=d; b=r; } }
  return vec4(dot(.5*(a+b), normalize(b-a)), nwH(id+11.), -a);
}
void main() {`).replace('#include <emissivemap_fragment>', `vec2 nwQ=nwP+vec2(nwN(nwP*.11), nwN(nwP*.11+31.))*7.+vec2(nwN(nwP*.37+5.), nwN(nwP*.37+17.))*2.2;
float px=length(fwidth(nwP)), near=1.-smoothstep(.5,2.2,px);
vec4 big=nwPlates(nwQ/9.), small=nwPlates(nwQ/2.7+19.);
float rope=smoothstep(.52,.62,nwN(nwP*.021+3.));
float lit=dot(normalize(big.zw+1e-4), vec2(-.6,.8));
float tone=.72+.6*big.y+.35*lit*smoothstep(.22,.02,big.x);
tone*=mix(1., .8+.4*small.y+.3*dot(normalize(small.zw+1e-4), vec2(-.6,.8))*smoothstep(.2,.03,small.x), near*(1.-rope));
tone*=mix(1., .45+.55*smoothstep(0.,.07,small.x), near*(1.-rope));
float fold=sin(length(fract(nwQ/17.)-.5)*58.+nwN(nwP*.19)*7.);
tone*=1.+rope*near*(.55*fold+.3*smoothstep(.6,1.,fold));
tone*=.82+.36*nwN(nwP*1.7)*near+.18*(1.-near);
diffuseColor.rgb*=tone*mix(.3,1.,smoothstep(.0,.045+px/18.,big.x));
#include <emissivemap_fragment>
float hot=smoothstep(.38,.66,nwN(nwP*.016+7.));
float gap=nwN(nwP*.06+13.), seam=(1.-smoothstep(.004,.018+.05*gap+px/14.,big.x))*smoothstep(.2,.48,gap);
totalEmissiveRadiance+=mix(vec3(.85,.2,.01), vec3(1.,.55,.06), nwN(nwP*.3))*seam*(.3+.7*hot)*(1.-.6*smoothstep(1.5,6.,px));
vec2 pg=floor(nwP/38.);
if(nwH(pg+2.7)<.7){ vec2 pq=nwP-(pg+.3+.4*nwV(pg))*38.; float d=length(pq)/(4.+5.*nwH(pg+8.1))+(nwN(nwP*.23)-.5)*.9;
  float pool=1.-smoothstep(.92,1.02,d), skin=smoothstep(.5,.66,nwN(nwP*.33+4.));
  diffuseColor.rgb*=1.-.9*pool;
  diffuseColor.rgb*=1.-.5*(1.-pool)*(1.-smoothstep(1.,1.35,d));
  totalEmissiveRadiance=mix(totalEmissiveRadiance, mix(mix(vec3(.95,.55,.07), vec3(.75,.16,.01), smoothstep(.2,.95,d)), vec3(.12,.02,.01), skin*.8), pool); }`);
  };
  m.customProgramCacheKey = () => 'nw-lavafield';
  return m;
}

function* volcano(ctx) {
  const { track, q, root, T, SEA, land } = ctx, K = spots(ctx), m = track.marks, o = {};
  const ground = lavaField(ctx);
  barren(ctx); plain(ctx, ground, SEA - 0.4);
  // the pot of the crater: the ground is pushed down so the lake has room
  const LAKE = 52, level = 7;
  land.group.traverse((mesh) => { if (!mesh.isMesh) return; const P = mesh.geometry.attributes.position; let hit = false; for (let i = 0; i < P.count; i++) if (Math.hypot(P.getX(i), P.getZ(i)) < LAKE + 3 && P.getY(i) > level - 3) { P.setY(i, level - 3); hit = true; } if (hit) { mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere(); } });
  const U = { uT: { value: 0 } }, lavaM = customMat(LAVA_V, LAVA_F, U);
  const lake = new THREE.Mesh(new THREE.CircleGeometry(LAKE + 4, 48).rotateX(-Math.PI / 2), lavaM); lake.name = 'lake'; root.add(lake);

  // lava over the road: it rises and falls with the tide of the road, on the main road and on the ledge
  const sheets = track.feats.filter((z) => z.type === 'tide').map((z) => {
    const p = [], ix = [], rows = Math.ceil((z.s1 - z.s0) / 4), F = track.fs[z.lane];
    for (let r = 0; r <= rows; r++) {
      const s = lerp(z.s0, z.s1, r / rows), wl = track.edge(s, -1, z.lane * LANE), wr = track.edge(s, 1, z.lane * LANE), dip = -0.5 * (1 - sat(Math.min(s - z.s0, z.s1 - s) / 14));
      for (let j = 0; j <= 4; j++) { track.at(s, z.lane * LANE + lerp(-wl - 0.4, wr + 0.4, j / 4), dip + F.ramp[track.idx(s)], o); p.push(o.x, o.y, o.z); }
      if (r) for (let j = 0; j < 4; j++) { const a = (r - 1) * 5 + j; ix.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const mesh = new THREE.Mesh(g, lavaM); mesh.name = 'lavaflow'; root.add(mesh); set(mesh, mtx(0, -0.4, 0));
    return { z, mesh };
  });

  // the hero: the plug of the mountain, standing in the lake and not pleased about any of this
  const face = Math.atan2(...drawn(track, 90, -190)), ROCK = 0x565a78, DARK = 0x2a2a42;
  const head = (k) => {
    k.lathe('matte', [[34, 0], [24, 12], [17, 30], [15, 52], [20, 66], [24, 84], [21, 100], [13, 108], [9, 104], [0.01, 103]], 18, { c: DARK, g: ROCK, crease: 0.45 });
    for (let i = 0; i < 26; i++) { const a = i * 2.39, y = 4 + i * 3.6, r = y < 30 ? 30 - y * 0.45 : y < 60 ? 15 : 19; if (Math.cos(a) > 0.55 && y > 50) continue; k.blob('matte', 4 + hash(i, 2) * 4, 30 + i, 1, { c: i % 3 ? ROCK : DARK, p: [Math.sin(a) * r, y, Math.cos(a) * r], s: [1, 0.8, 1] }); }
    for (const e of [-1, 1]) {
      k.ball('matte', 7.4, { c: DARK, p: [e * 9, 82, 18.5], s: [1, 0.9, 0.55] }, 14, 10);
      k.ball('glow', 6.6, { c: 0xffd23a, p: [e * 9.4, 81, 21.5], s: [1, 0.82, 0.55] }, 14, 10); k.ball('lacquer', 2.6, { c: 0x200808, p: [e * 8, 79.6, 25], s: [1, 1.2, 0.5] }, 10, 8);
      k.blob('matte', 5.5, 90 + e, 1, { c: DARK, p: [e * 25, 76, 6], s: [0.6, 1.3, 0.8] }); // ears
    }
    k.blob('matte', 4.6, 8, 2, { c: ROCK, p: [0, 72, 23], s: [0.9, 1.2, 0.9], amp: 0.2 }); // nose
    k.ball('glow', 9, { c: 0xd83a0c, g: 0xffa028, p: [0, 59, 13], s: [1.35, 0.62, 0.7] }, 16, 10);
    k.tube('matte', [[-14, 54, 14], [-7, 62, 20], [0, 64, 21], [7, 62, 20], [14, 54, 14]], 2.4, 7, 18, { c: DARK }); // the mouth turns down
    k.tube('matte', [[-12, 53, 15], [0, 52, 20], [12, 53, 15]], 2, 7, 10, { c: DARK });
    for (const x of [-6, -2, 2, 6]) k.cyl('matte', 1.3, 0.01, 3.4, 5, { c: 0xd8cbb8, p: [x, 61 - Math.abs(x) * 0.2, 20], r: [Math.PI, 0, 0] });
    for (const [x, y, z, L] of [[-10, 104, 8, 30], [4, 107, 10, 18], [13, 100, -2, 40]]) k.tube('glow', [[x * 0.6, 105, z * 0.3], [x * 1.5, y - 4, z * 1.6], [x * 1.9, y - L, z * 2.1]], 1.3, 6, 12, { c: 0xff6a14, g: 0xffb030 });
  };
  const grump = solid(ctx, 'grump', head, 0, 0, 0, face);
  // a second head stands past the first corner and glares down the start straight
  const [hx, hz] = drawn(track, 415, 300), big = 1.3, look = Math.atan2(...drawn(track, -1, 0)), ahead = mtx(hx, -46, hz, look, big);
  const herald = new THREE.Mesh(grump.geometry, propMat.one); herald.name = 'herald'; herald.userData.noCast = true; root.add(herald); set(herald, ahead);
  // eyebrows of their own: they come down hard every few seconds
  const brows = [ahead, mtx(0, 0, 0, face)].flatMap((hold) => [-1, 1].map((e) => ({ e, hold, mesh: solid(ctx, 'brow' + e, (k) => k.blob('matte', 6, 70 + e, 2, { c: 0x14121e, amp: 0.25, s: [2.4, 0.7, 0.9] })) })));
  const frown = (t) => { const u = mod(t / 6, 1), k = sat((u - 0.55) * 7) * sat((0.95 - u) * 14); for (const b of brows) set(b.mesh, b.hold.clone().multiply(mtx(b.e * 10, 90.5 - k * 3.6, 24, 0, 1, 0, b.e * (0.4 + k * 0.16)))); };
  frown(0);
  smoke(ctx, 'ash', 0, 110, 0, { n: 22, rise: 120, r: 17, speed: 0.035 });
  // rocks it spits, high over everybody, back into the lake
  const bombs = many(ctx, 'bombs', (k) => { k.blob('glow', 2.2, 4, 1, { c: 0xff7a18, amp: 0.4 }); k.blob('matte', 1.8, 9, 1, { c: DARK, p: [0.7, 0.9, 0], amp: 0.5 }); }, Array.from({ length: q ? 9 : 5 }, () => new THREE.Matrix4()));
  bombs.frustumCulled = false;
  const spit = (t) => { for (let i = 0; i < bombs.count; i++) { const P = 3.6 + hash(i, 1) * 2, n = Math.floor(t / P + i * 0.37), u = mod(t / P + i * 0.37, 1), a = hash(n, i) * TAU, R = 18 + hash(i, n) * 30; bombs.setMatrixAt(i, mtx(Math.sin(a) * R * u, 106 * (1 - u) + level * u + 55 * 4 * u * (1 - u), Math.cos(a) * R * u, t * 3 + i, 0.6 + hash(n, 3) * 0.7)); } bombs.instanceMatrix.needsUpdate = true; };
  spit(0);
  ctx.hook({ update(t) { U.uT.value = t; frown(t); spit(t); for (const sh of sheets) { const h = tide(sh.z, t); sh.mesh.visible = h > 0.02; if (sh.mesh.visible) set(sh.mesh, mtx(0, -0.24 + 0.7 * h, 0)); } } });
  yield;

  // roadside: basalt organ pipes, burnt trees, hissing vents, jizo who came to calm it down, and warnings nobody read
  const L = track.length, step = (g) => count(ctx, g);
  const pipes = K.row(210, L - 30, step(46), 7, 4.5);
  strew(ctx, (k) => { for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 1.9 : 0, h = 4 + hash(i, 5) * 7 - (i ? 0 : -3); k.cyl('matte', 1.15, 1.15, h + 8, 6, { c: i % 2 ? 0x2e3654 : 0x48547a, p: [Math.sin(a) * r, h / 2 - 4, Math.cos(a) * r] }); if (i % 3 === 0) k.torus('glow', 1.17, 0.09, 3, 6, { c: 0xff6014, p: [Math.sin(a) * r, h * 0.55, Math.cos(a) * r], r: [Math.PI / 2, 0, 0] }); } }, seated(pipes, vary(0.7, 1.35)));
  const trees = K.row(236, L - 40, step(31), 4.5, 2.4);
  strew(ctx, (k) => { k.tube('matte', [[0, -2, 0], [0.3, 3, 0], [-0.4, 6, 0.3], [0.1, 8.6, 0]], 0.42, 6, 8, { c: 0x1a1a2c }); for (const [y, x, yy, z] of [[3.4, 2.6, 5.6, 0.6], [5.2, -2.4, 7.4, -0.5], [6.6, 1.6, 9.2, -1]]) { k.tube('matte', [[0, y, 0], [x * 0.6, y + 0.8, z * 0.5], [x, yy, z]], 0.17, 5, 6, { c: 0x1a1a2c }); k.ball('glow', 0.2, { c: 0xff7a20, p: [x, yy, z] }, 5, 4); } }, seated(trees, vary(0.8, 1.3), 1));
  plinth(ctx, trees, 1.3, 0x2e3654);
  const vents = K.row(330, L - 60, step(118), 4, 3);
  strew(ctx, (k) => { k.lathe('matte', [[2.8, -3], [1.8, 0.4], [0.9, 1.6], [0.6, 1.3], [0.01, 1.2]], 9, { c: 0x3a4260, crease: 0.4 }); k.disc('glow', 0.66, 9, { c: 0xffa024, p: [0, 1.34, 0], r: [-Math.PI / 2, 0, 0] }); }, seated(vents));
  for (const p of vents.filter((_, i) => i % 3 === 0).slice(0, q ? 4 : 2)) smoke(ctx, 'vent', p.x, p.y + 1.6, p.z, { n: 9, rise: 14, r: 1.7, speed: 0.3, c: 0xbab0b4, drift: [0.3, 0.1] });
  const jizo = []; for (const s of [m.foot - 60, m.shoulder - 70, m.lip + 30, m.rim + 100, m.coil - 60, m.out + 30, 120]) for (let i = 0; i < 4; i++) { const p = K.spot(s + i * 3, -1, 3, 1); if (p) jizo.push(p); }
  strew(ctx, (k) => { k.lathe('matte', [[0.9, -0.4], [0.86, 0.9], [0.6, 1.6], [0.3, 1.9], [0.01, 2]], 9, { c: C.stone }); k.ball('matte', 0.62, { c: C.stoneL, p: [0, 2.35, 0] }, 9, 7); k.lathe('cloth', [[0.72, 1.3], [0.45, 1.86]], 9, { c: C.verm }); for (const e of [-1, 1]) k.box('lacquer', 0.18, 0.05, 0.05, { c: C.black, p: [e * 0.22, 2.4, 0.6], r: [0, 0, -e * 0.3], b: 0 }); k.ball('cloth', 0.13, { c: 0x9fe0ff, p: [0.56, 2.66, 0.3], s: [0.8, 1.5, 0.8] }, 5, 4); }, seated(jizo));
  plinth(ctx, jizo, 1);
  const signs = [m.ash0 - 100, m.rim - 40, m.west - 100, m.coil + 10, m.shelf - 60].map((s) => K.spot(s, 1, 2.6, 2) || K.spot(s, -1, 2.6, 2)).filter(Boolean);
  strew(ctx, (k) => { for (const x of [-1.5, 1.5]) k.cyl('matte', 0.16, 0.16, 5, 6, { c: C.woodD, p: [x, 0.5, 0] }); k.box('matte', 4.4, 2.8, 0.25, { c: C.woodL, p: [0, 3.4, 0] }); k.box('lacquer', 4.6, 0.3, 0.4, { c: C.verm, p: [0, 4.9, 0] }); for (const e of [-1, 1]) { k.ball('lacquer', 0.3, { c: C.black, p: [e * 0.8, 3.45, 0.16], s: [1, 1, 0.3] }, 8, 6); k.box('lacquer', 1.1, 0.24, 0.1, { c: C.black, p: [e * 0.8, 4.05, 0.18], r: [0, 0, e * 0.42], b: 0 }); } k.torus('lacquer', 0.7, 0.14, 4, 10, { c: C.black, p: [0, 2.3, 0.16], arc: Math.PI }); }, seated(signs));
  plinth(ctx, signs, 1.6, 0x2e3654);
  // braziers instead of street lamps
  const fire = K.row(20, L - 20, step(58), 1.8, 0.9, 0, 8);
  strew(ctx, (k) => { k.cyl('matte', 0.26, 0.18, 2.6, 6, { c: C.black, p: [0, 1, 0] }); k.lathe('matte', [[0.01, 2.2], [0.75, 2.45], [0.95, 3.1]], 8, { c: 0x3a4260 }); k.blob('glow', 0.6, 3, 1, { c: 0xffa028, p: [0, 3.2, 0], s: [1, 1.3, 1], amp: 0.6 }); }, seated(fire));
  yield;
  // jagged basalt, boulders and little steam holes along the bare stretch
  const crags = K.row(196, 790, step(17), 2.5, 3.6, 1);
  for (const kind of [0, 1]) strew(ctx, (k) => {
    for (let i = 0; i < 5; i++) { const a = i * 2.4 + kind, r = i ? 1.6 : 0, h = (i ? 2.2 : 5.6) + hash(i, 8 + kind) * 3; k.cyl('matte', 1.05, 0.7, h + 4, 6, { c: i % 2 ? 0x2c2224 : 0x4a3a36, p: [Math.sin(a) * r, h / 2 - 2, Math.cos(a) * r], r: [(hash(i, 2) - 0.5) * 0.3, a, (hash(i, 4) - 0.5) * 0.3] }); }
    for (const [x, z, r] of [[2.7, 0.6, 1.3], [-1.9, 2.4, 0.9]]) k.blob('matte', r, 17 + kind + x, 1, { c: 0x3a2c2a, p: [x, r * 0.5, z], s: [1, 0.75, 1], amp: 0.45 });
    k.blob('glow', 0.45, 5 + kind, 0, { c: 0xff7a14, p: [0.9, 0.2, 2], s: [2, 0.4, 1], amp: 0.5 });
  }, seated(crags.filter((_, i) => i % 2 === kind), vary(0.65, 1.25), kind * 2));
  plinth(ctx, crags, 2.6, 0x2c2224);
  const holes = K.row(205, 780, step(44), 2, 1.6, 1);
  strew(ctx, (k) => { k.lathe('matte', [[1.7, -0.6], [1.1, 0.5], [0.65, 0.95], [0.4, 0.7], [0.01, 0.65]], 7, { c: 0x3a2c2a, crease: 0.4 }); k.disc('glow', 0.45, 7, { c: 0xffa024, p: [0, 0.74, 0], r: [-Math.PI / 2, 0, 0] }); }, seated(holes));
  plinth(ctx, holes, 1.3, 0x2c2224);
  // one mesh for all their steam
  const PUFF = 4, steam = many(ctx, 'steam', (k) => k.blob('matte', 1, 5, 0, { c: 0xc4b4b0, amp: 0.25, soft: true }), Array.from({ length: holes.length * PUFF }, () => new THREE.Matrix4()));
  if (steam) {
    const M = new THREE.Matrix4();
    const puff = (t) => { for (let i = 0; i < steam.count; i++) { const p = holes[Math.floor(i / PUFF)], u = mod(t * 0.32 + i / PUFF + p.s * 0.13, 1), s = 2 * (0.3 + u) * sat((1 - u) * 3) * sat(u * 8); steam.setMatrixAt(i, M.makeScale(s, s, s).setPosition(p.x + u * u * 2.5, p.y + 1.2 + u * 9, p.z + u * u)); } steam.instanceMatrix.needsUpdate = true; };
    puff(0); steam.computeBoundingSphere(); steam.boundingSphere.radius += 9; ctx.hook({ update: puff });
  }
}

/* ---------- Rabbit Moon ---------- */
const EARTH_F = `#COMMON
uniform float uT; varying vec3 vP, vN;
void main(){
  vec3 n=normalize(vN); float lon=atan(vP.z,vP.x)+uT*.02, lat=vP.y;
  vec2 p=vec2(lon*2.2, lat*3.4);
  float h=vnoise(p)*.6+vnoise(p*2.6+11.)*.28+vnoise(p*7.+3.)*.12;
  vec3 c=mix(vec3(.16,.42,.72), vec3(.42,.66,.36), smoothstep(.52,.56,h));
  c=mix(c, vec3(.82,.70,.45), smoothstep(.66,.72,h));
  c=mix(c, vec3(.97,.97,.94), max(smoothstep(.82,.9,abs(lat)), smoothstep(.62,.8,vnoise(p*vec2(.8,2.4)+vec2(uT*.05,9.)))*.75));
  float day=smoothstep(-.35,.65,dot(n,normalize(vec3(.5,.4,.75))));
  gl_FragColor=vec4(c*(.42+.68*day),1.);
}`;
const EARTH_V = `varying vec3 vP, vN; void main(){ vP=normalize(position); vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`;

// A sitting rabbit, about 3 units tall, nose toward +z.
function rabbit(k, s, { body = 0xfaf6ee, inner = 0xffb0bc, scarf = C.verm, paws = true, fur = 'cloth', top } = {}) {
  k.ball(fur, 1.0 * s, { c: body, g: top, p: [0, 1.0 * s, -0.15 * s], s: [1, 1.05, 1.1] }, 16, 12);
  k.ball(fur, 0.66 * s, { c: body, g: top, p: [0, 2.2 * s, 0.3 * s] }, 16, 12);
  k.ball(fur, 0.34 * s, { c: body, g: top, p: [0, 1.05 * s, -1.25 * s] }, 8, 6);
  for (const e of [-1, 1]) {
    k.ball(fur, 0.42 * s, { c: body, g: top, p: [e * 0.66 * s, 0.35 * s, 0.35 * s], s: [0.8, 0.75, 1.5] }, 10, 8);
    k.ball(fur, 0.22 * s, { c: body, g: top, p: [e * 0.36 * s, 3.2 * s, 0.1 * s], s: [0.95, 3.4, 0.6], r: [-0.1, 0, -e * 0.17] }, 10, 10);
    k.ball('cloth', 0.13 * s, { c: inner, p: [e * 0.37 * s, 3.22 * s, 0.22 * s], s: [0.85, 4.4, 0.4], r: [-0.1, 0, -e * 0.17] }, 8, 8);
    k.ball('lacquer', 0.1 * s, { c: 0x8a1820, p: [e * 0.3 * s, 2.34 * s, 0.9 * s], s: [0.8, 1.2, 0.6] }, 8, 6);
    k.ball('cloth', 0.14 * s, { c: inner, p: [e * 0.46 * s, 2.08 * s, 0.8 * s], s: [1, 0.7, 0.5] }, 6, 5);
    if (paws) k.ball(fur, 0.26 * s, { c: body, g: top, p: [e * 0.62 * s, 1.35 * s, 0.75 * s], s: [0.8, 0.8, 1.5] }, 8, 6);
  }
  k.ball('cloth', 0.09 * s, { c: C.pink, p: [0, 2.13 * s, 0.96 * s] }, 6, 5);
  k.torus('cloth', 0.56 * s, 0.14 * s, 5, 16, { c: scarf, p: [0, 1.75 * s, 0.14 * s], r: [Math.PI / 2 - 0.22, 0, 0] });
}
const mortar = (k, s) => { k.lathe('matte', [[0.55, 0], [0.62, 0.25], [0.5, 0.55], [0.82, 1.15], [0.9, 1.4], [0.72, 1.42], [0.6, 1.1], [0.01, 1.0]].map(([a, b]) => [a * s, b * s]), 14, { c: C.woodL }); k.torus('lacquer', 0.86 * s, 0.07 * s, 4, 18, { c: C.woodD, p: [0, 1.28 * s, 0], r: [Math.PI / 2, 0, 0] }); };
// head of the mallet at the origin's far end: the handle grows from (0, 0, 0) toward +z
const mallet = (k, s) => { k.cyl('matte', 0.09 * s, 0.09 * s, 2.2 * s, 7, { c: C.wood, p: [0, 0, 1.1 * s], r: [Math.PI / 2, 0, 0] }); k.cyl('matte', 0.42 * s, 0.42 * s, 1.05 * s, 12, { c: C.woodL, p: [0, 0, 2.2 * s] }); for (const y of [-0.4, 0.4]) k.torus('lacquer', 0.43 * s, 0.05 * s, 3, 14, { c: C.woodD, p: [0, y * s, 2.2 * s], r: [Math.PI / 2, 0, 0] }); for (const e of [-1, 1]) k.ball('cloth', 0.24 * s, { c: 0xfaf6ee, p: [e * 0.14 * s, 0, 0.35 * s] }, 8, 6); };

// Silver blue dust with craters painted in: a dark bowl and a rim lit from one side, in two sizes.
function regolith(ctx) {
  const m = earth(ctx, 'regolith', 0x707ca8, 0xaab6da), old = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    old(s);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `vec3 nwCrater(vec3 c, vec2 p, float cell, float keep){
  vec2 g=floor(p/cell); if(nwH(g+3.1)>keep) return c;
  float r=cell*(.17+.17*nwH(g+9.7)); vec2 q=p-(g+.5+(vec2(nwH(g),nwH(g+5.3))-.5)*(1.-2.*r/cell-.08))*cell;
  float d=length(q)/r, w=clamp(fwidth(d),.02,.3), side=dot(q/max(length(q),.001),vec2(-.6,.8));
  c=mix(c, c*(.52-.2*side*d), 1.-smoothstep(.86-w,.86+w,d));
  return mix(c, vec3(.62,.70,.92)*(.75+.4*side), smoothstep(.84-w,.9,d)*(1.-smoothstep(1.02,1.1+w,d)));
}
void main() {`).replace('#include <emissivemap_fragment>', `diffuseColor.rgb=nwCrater(nwCrater(diffuseColor.rgb, nwW.xz, 46., .8), nwW.xz+17., 15., .6);
#include <emissivemap_fragment>`);
  };
  m.customProgramCacheKey = () => 'nw-moondust';
  return m;
}

function* moon(ctx) {
  const { track, q, root, SEA, hero: [hx, hz], land } = ctx, K = spots(ctx), m = track.marks, L = track.length, step = (g) => count(ctx, g), R = rng(91);
  const dust = regolith(ctx);
  barren(ctx); plain(ctx, dust, SEA - 0.4);
  // craters on the dark plain and in among the legs of the road
  const craters = []; for (let i = 0; i < 260 && craters.length < [26, 40, 54][q]; i++) { const x = hx + R.range(-520, 520), z = hz + R.range(-560, 520), r = R.range(9, 34) * (i % 9 ? 1 : 2), y = land.height(x, z); if (y > SEA - 0.5 || !ctx.clear(x, SEA, z, r * 1.3, 60)) continue; craters.push(mtx(x, SEA - 0.4, z, R() * 6, [r, r * 0.55, r])); }
  for (const [x, z, r] of [[-62, -18, 38], [62, -18, 38], [0, 62, 17]]) { const [wx, wz] = drawn(track, x, z); craters.push(mtx(wx, SEA - 0.4, wz, 0, [r, r * 0.7, r])); }
  strew(ctx, (k) => k.lathe('matte', [[1.35, 0], [1.1, 0.2], [0.96, 0.27], [0.84, 0.2], [0.6, 0.04], [0.01, 0.02]], 22, { c: 0x4a5078, g: 0xc4cce8, crease: 0.9 }), craters);

  // the hero: one rabbit as big as a castle, straight ahead of the start, turned so the swing shows, and a smaller one to turn the cake
  const [bx, bz] = drawn(track, 206, 212), face = Math.atan2(track.f.px[0] - bx, track.f.pz[0] - bz) + (track.mirror ? -0.8 : 0.8), g0 = 6, S0 = 20;
  const there = (x, y, z) => mtx(bx, g0, bz, face).multiply(mtx(x * S0, y * S0, z * S0));
  // the world recomputes each mesh from its position once built, so the place has to be kept there too
  const put = (mesh, M) => { set(mesh, M); M.decompose(mesh.position, mesh.quaternion, mesh.scale); };
  const stand = (name, fn, M = mtx(bx, g0, bz, face)) => { const mesh = solid(ctx, name, fn); put(mesh, M); return mesh; };
  stand('dais', (k) => {
    k.lathe('matte', [[2.9 * S0, -8], [2.7 * S0, 2], [2.5 * S0, 3], [0.01, 3.1]], 30, { c: 0x3c4270, g: 0x8a92bc, crease: 0.5 }); k.cyl('matte', 1.6 * S0, 2.7 * S0, 30, 24, { c: 0x3c4270, p: [0, -20, 0], smooth: true });
    k.torus('glow', 2.56 * S0, 0.6, 4, 48, { c: 0xffa63c, p: [0, 3, 0], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = Math.sin(a) * 2.62 * S0, z = Math.cos(a) * 2.62 * S0; k.cyl('matte', 0.5, 0.5, 5, 6, { c: C.woodD, p: [x, 4, z] }); paperLamp(k, x, 9, z, 2.6, 0xffa63c); }
  }, mtx(bx, g0 - 1, bz, face));
  stand('rabbit', (k) => rabbit(k, S0, { paws: false, fur: 'glow', body: 0x767ea6, top: 0xcacbd8 }), mtx(bx, g0 + 2, bz, face));
  stand('mortar', (k) => mortar(k, S0 * 1.05), there(0, 0.12, 2.3));
  const cake = stand('mochi', (k) => k.ball('glow', 1, { c: 0xc8c2b0 }, 18, 12));
  const hammer = stand('mallet', (k) => mallet(k, S0));
  const helper = stand('helper', (k) => rabbit(k, S0 * 0.45, { scarf: C.indigo, fur: 'glow', body: 0x636a90, top: 0xaeb1c4 }));
  const thump = (t) => {
    const u = mod(t / 2.4, 1), up = u < 0.7 ? sat(u / 0.55) : 1 - sat((u - 0.7) / 0.1), hit = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 0; // slowly up, hold, down
    const ang = 0.62 - up * 1.95; // rotation about the paws
    put(hammer, mtx(bx, g0, bz, face).multiply(mtx(0, 1.85 * S0, 0.55 * S0, 0, 1, ang)));
    put(cake, there(0, 1.45 - hit * 0.12, 2.3).multiply(mtx(0, 0, 0, 0, [S0 * (0.66 + hit * 0.18), S0 * (0.34 - hit * 0.14), S0 * (0.66 + hit * 0.18)])));
    put(helper, there(0.4, 0.15 + Math.abs(Math.sin(u * TAU)) * 0.05, 3.7).multiply(mtx(0, 0, 0, Math.PI + (up < 0.4 && u > 0.1 ? Math.sin(t * 9) * 0.1 : 0))));
  };
  thump(0); ctx.hook({ update: thump });
  { const e = there(0, 1.7, 2.3).elements; smoke(ctx, 'steam', e[12], e[13], e[14], { n: 16, rise: 34, r: 5.5, speed: 0.14, c: 0x8c90a8, mat: 'glow', drift: [0.25, 0.3] }); }
  yield;

  // the earth, hung up like a paper lantern, beyond the rabbit and to one side
  const ep = [bx + (track.mirror ? -520 : 520), 170, bz - 300], U = { uT: { value: 0 } };
  const globe = new THREE.Mesh(new THREE.SphereGeometry(125, 40, 28), customMat(EARTH_V, EARTH_F, U)); globe.name = 'earth'; root.add(globe); put(globe, mtx(...ep, 0, 1, 0.2, 0.25));
  const caps = solid(ctx, 'earthcaps', (k) => { for (const e of [-1, 1]) { k.cyl('lacquer', 48, 48, 14, 20, { c: C.black, p: [0, e * 126, 0], smooth: true }); k.torus('gold', 48, 2.8, 4, 28, { c: C.gold, p: [0, e * 132, 0], r: [Math.PI / 2, 0, 0] }); } k.cyl('lacquer', 1.6, 1.6, 190, 5, { c: C.black, p: [0, 225, 0] }); k.lathe('cloth', [[2, -136], [9, -144], [13, -188], [0.01, -186]], 14, { c: C.verm }); k.ball('gold', 7, { c: C.gold, p: [0, -142, 0] }, 10, 8); }); put(caps, mtx(...ep));
  ctx.hook({ update(t) { U.uT.value = t; } });

  // little rabbits along the road, pounding in pairs
  const pairs = K.row(230, L - 40, step(92), 4.5, 3.6), s1 = 1.35;
  strew(ctx, (k) => { k.with([-2.0, 0, 0], Math.PI / 2, 1, () => rabbit(k, 1, { paws: false })); k.with([2.0, 0, 0], -Math.PI / 2, 0.85, () => rabbit(k, 1, { scarf: C.indigo })); mortar(k, 0.95); k.ball('cloth', 0.62, { c: 0xfffdf4, p: [0, 1.36, 0], s: [1, 0.45, 1] }, 10, 7); }, seated(pairs, s1));
  plinth(ctx, pairs, 4, 0x8a8694);
  const hammers = many(ctx, 'hammers', (k) => mallet(k, 1), pairs.map(() => new THREE.Matrix4()));
  if (hammers) {
    const bases = pairs.map((p) => mtx(p.x, p.y, p.z, p.ry, s1).multiply(mtx(-1.3, 1.6, 0, Math.PI / 2)));
    const bang = (t) => { bases.forEach((b, i) => { const u = mod(t / 1.3 + hash(i, 4), 1), up = u < 0.7 ? sat(u / 0.55) : 1 - sat((u - 0.7) / 0.12); hammers.setMatrixAt(i, b.clone().multiply(mtx(0, 0, 0, 0, 0.62, 0.2 - up * 1.7))); }); hammers.instanceMatrix.needsUpdate = true; };
    hammers.frustumCulled = false; bang(0); ctx.hook({ update: bang });
  }
  // moon viewing: dumplings on a stand, silver grass, stone lanterns, rims of small craters
  const dango = K.row(285, L - 60, step(143), 3.4, 2.2);
  strew(ctx, (k) => { k.box('matte', 2.6, 1.2, 2.6, { c: C.woodL, p: [0, 0.4, 0] }); k.box('matte', 3.4, 0.25, 3.4, { c: C.wood, p: [0, 1.1, 0] }); for (const [y, n] of [[1.7, 3], [2.55, 2], [3.35, 1]]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) k.ball('cloth', 0.5, { c: 0xfff8ea, p: [(i - (n - 1) / 2) * 0.92, y, (j - (n - 1) / 2) * 0.92] }, 10, 8); }, seated(dango));
  plinth(ctx, dango, 1.9, 0x8a8694);
  const grass = K.row(20, L - 20, step(29), 2.8, 1.2);
  strew(ctx, (k) => { for (let i = 0; i < 6; i++) { const a = i * 2.39, r = 0.25 + hash(i, 6) * 0.7, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 2 + hash(i, 8) * 1.6; k.tube('matte', [[x * 0.3, -0.4, z * 0.3], [x * 0.8, h * 0.6, z * 0.8], [x * 1.9, h, z * 1.9]], 0.05, 3, 5, { c: 0xcfc4a0 }); k.ball('cloth', 0.19, { c: 0xfff3d4, p: [x * 2.05, h + 0.12, z * 2.05], s: [1, 2.7, 1], r: [z * 0.5, 0, -x * 0.5] }, 5, 6); } }, seated(grass, vary(0.8, 1.4)));
  const lamps = K.row(14, L - 14, step(64), 1.8, 1, 0, 8);
  strew(ctx, (k) => { k.cyl('matte', 0.3, 0.22, 3, 7, { c: C.stone, p: [0, 1.2, 0] }); k.box('matte', 1.3, 0.25, 1.3, { c: C.stoneL, p: [0, 2.8, 0] }); k.ball('glow', 0.82, { c: 0xffe9a8, p: [0, 3.6, 0] }, 12, 9); k.lathe('matte', [[1.15, 4.2], [0.5, 4.6], [0.01, 4.85]], 8, { c: C.stoneD }); }, seated(lamps));
  const small = K.row(250, L - 40, step(74), 10, 5);
  strew(ctx, (k) => k.lathe('matte', [[1.3, -0.1], [1.05, 0.22], [0.85, 0.2], [0.6, 0.02], [0.01, 0]], 14, { c: 0x66627a, g: 0xd0cccc }), small.map((p) => mtx(p.x, p.y - 0.5, p.z, 0, vary(3, 6)(p))));
  // posts that say a very long jump is coming
  const posts = []; for (const z of track.zone('ramp')) for (const e of [-1, 1]) for (const d of [-26, -10, 6]) { const p = K.spot(z.s0 + d + 18, e, 2, 0.8); if (p) posts.push(p); }
  strew(ctx, (k) => { k.cyl('lacquer', 0.22, 0.22, 6, 7, { c: C.verm, p: [0, 2.4, 0] }); for (const y of [2.2, 4]) k.ball('glow', 0.5, { c: 0xfff0b0, p: [0, y + 1, 0] }, 8, 6); }, seated(posts));
  // both lips of each long jump: a bright bar across the road and a tall lantern pole at each corner
  const bars = [], poles = [], o = {};
  for (const z of track.zone('gap')) for (const s of [z.s0 - 1.5, z.s1 + 1.5]) {
    const w = [track.edge(s, -1, 0), track.edge(s, 1, 0)];
    track.at(s, (w[1] - w[0]) / 2, track.F(0).ramp[track.idx(s)] + 0.12, o); bars.push(mtx(o.x, o.y, o.z, Math.atan2(o.tx, o.tz), [w[0] + w[1], 1, 1]));
    for (const e of [-1, 1]) { track.at(s, e * (w[e > 0 ? 1 : 0] + 1.6), track.F(0).ramp[track.idx(s)], o); poles.push(mtx(o.x, o.y, o.z)); }
  }
  strew(ctx, (k) => k.box('glow', 1, 0.2, 2.4, { c: 0xffb030, b: 0 }), bars);
  strew(ctx, (k) => { k.cyl('lacquer', 0.4, 0.4, 16, 7, { c: C.verm, p: [0, 4, 0] }); paperLamp(k, 0, 13.6, 0, 1.7, 0xffb030); k.ball('glow', 0.8, { c: 0xfff0b0, p: [0, 16.4, 0] }, 10, 8); }, poles);
}

/* ---------- Ghost Train Line ---------- */
// A pale figure in a cap, one unit is a metre at scale 1; the waving arm is built apart.
function conductor(k, s) {
  const coat = 0x35507e, pale = 0xc8f4ee;
  k.lathe('cloth', [[0.02, 0.2], [0.5, 0.45], [0.38, 1.0], [0.95, 2.0], [0.82, 3.4], [0.5, 4.0], [0.3, 4.2]].map(([a, b]) => [a * s, b * s]), 16, { c: coat, g: coat });
  k.tube('glow', [[0, 0.5 * s, 0], [0.3 * s, -0.1 * s, -0.3 * s], [-0.1 * s, -0.7 * s, -0.9 * s]], 0.16 * s, 6, 10, { c: 0x9fe8e0 }); // no feet, a wisp
  k.ball('cloth', 0.78 * s, { c: pale, p: [0, 4.75 * s, 0] }, 18, 14);
  for (const e of [-1, 1]) { k.ball('lacquer', 0.14 * s, { c: 0x18203a, p: [e * 0.28 * s, 4.8 * s, 0.72 * s], s: [1, 1.5, 0.6] }, 10, 8); k.ball('glow', 0.05 * s, { c: 0xfff0a0, p: [e * 0.27 * s, 4.84 * s, 0.82 * s] }, 6, 5); k.ball('gold', 0.09 * s, { c: C.gold, p: [e * 0.2 * s, (3.3 - 0.5 * (e > 0)) * s, 0.86 * s] }, 6, 5); }
  k.torus('lacquer', 0.24 * s, 0.045 * s, 4, 12, { c: 0x18203a, p: [0, 4.38 * s, 0.7 * s], arc: Math.PI });
  k.cyl('lacquer', 0.7 * s, 0.82 * s, 0.55 * s, 18, { c: 0x1c2a4c, p: [0, 5.6 * s, 0], smooth: true }); k.cyl('lacquer', 0.84 * s, 0.84 * s, 0.14 * s, 18, { c: 0x10162a, p: [0, 5.3 * s, 0.14 * s], smooth: true }); k.torus('gold', 0.8 * s, 0.07 * s, 4, 24, { c: C.gold, p: [0, 5.46 * s, 0], r: [Math.PI / 2, 0, 0] }); k.poly('gold', 8, 0.2 * s, { c: C.gold, p: [0, 5.66 * s, 0.8 * s] });
  k.tube('cloth', [[-0.75 * s, 3.5 * s, 0], [-1.35 * s, 2.6 * s, 0.3 * s], [-1.3 * s, 2.2 * s, 0.9 * s]], 0.24 * s, 8, 10, { c: coat }); // the arm with the lantern
  k.ball('cloth', 0.22 * s, { c: 0xfaf6ee, p: [-1.3 * s, 2.15 * s, 0.95 * s] }, 8, 6);
  paperLamp(k, -1.3 * s, 1.4 * s, 0.95 * s, 0.45 * s, 0x7fe8c0);
}
const waving = (k, s) => { k.tube('cloth', [[0, 0, 0], [0.9 * s, 0.35 * s, 0], [1.5 * s, 1.2 * s, 0.1 * s]], 0.24 * s, 8, 10, { c: 0x35507e }); k.ball('cloth', 0.3 * s, { c: 0xfaf6ee, p: [1.55 * s, 1.35 * s, 0.1 * s], s: [1, 1.2, 0.6] }, 10, 8); for (let i = -1; i <= 1; i++) k.ball('cloth', 0.11 * s, { c: 0xfaf6ee, p: [(1.55 + i * 0.17) * s, 1.68 * s, 0.1 * s], s: [0.8, 1.7, 0.7] }, 6, 5); };

// The conductor's own skin: see-through teal with a pale rim, and no fog, so he reads from the start line.
const spectre = () => new THREE.ShaderMaterial({ transparent: true,
  vertexShader: `attribute vec4 color; varying vec3 vC, vN, vV; void main(){ vC=color.rgb; vN=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); vV=-p.xyz; gl_Position=projectionMatrix*p; }`,
  fragmentShader: `varying vec3 vC, vN, vV; void main(){ float l=dot(vC,vec3(.3,.6,.1)), r=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.);
    vec3 c=mix(vec3(.004,.05,.09), vec3(.42,.88,.78), smoothstep(.0,.75,l))+vec3(.12,.55,.46)*r;
    if(vC.r>.5&&vC.b<.6) c=vec3(1.,.82,.28);
    gl_FragColor=vec4(c, .8+.2*r); }` });
// Soft low mist: flat round puffs, thickest in the middle.
const mistMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  vertexShader: `varying vec2 vU; varying float vD; void main(){ vU=uv*2.-1.; vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }`,
  fragmentShader: `varying vec2 vU; varying float vD; void main(){ float a=max(0.,1.-dot(vU,vU)); gl_FragColor=vec4(.16,.42,.40, a*a*.7*smoothstep(8.,45.,vD)); }` });

function* ghost(ctx) {
  const { track, q, root, SEA, land } = ctx, K = spots(ctx), m = track.marks, L = track.length, step = (g) => count(ctx, g), o = {};
  // the hero: the conductor, as tall as a signal gantry is not, waving everybody the wrong way
  const [gx, gz] = drawn(track, 512, 302), face = Math.atan2(track.f.px[0] - gx, track.f.pz[0] - gz), g0 = Math.max(land.height(gx, gz), SEA), S0 = 18, skin = spectre();
  solid(ctx, 'clockfoot', (k) => { k.cyl('matte', 30, 27, 8, 20, { c: C.stoneD, p: [0, 0, 0] }); k.cyl('matte', 25, 25, 1.4, 20, { c: C.stone, p: [0, 4.6, 0] }); for (let i = 0; i < 12; i++) paperLamp(k, Math.sin(i / 12 * TAU) * 24, 8, Math.cos(i / 12 * TAU) * 24, 1.6, 0x7fe8c0); }, gx, g0 - 1, gz);
  const who = [], add = (name, x, y, z, ry, s) => { const body = solid(ctx, name, (k) => conductor(k, s), x, y, z, ry); const arm = solid(ctx, name + 'arm', (k) => waving(k, s)); body.material = arm.material = skin; who.push({ arm, base: mtx(x, y, z, ry).multiply(mtx(0.72 * s, 3.5 * s, 0.1 * s)), ph: who.length * 2 }); };
  add('conductor', gx, g0 + 6, gz, face, S0);
  // and a small one at the fork of the wrong platform, beckoning
  const plat = track.branches.find((b) => b.id === 'platform');
  if (plat) { const p = K.spot(plat.s0 - 14, -plat.side, 3, 3) || K.spot(plat.s0 - 24, -plat.side, 3, 3); if (p) add('usher', p.x, p.y + 0.8, p.z, Math.atan2(-p.tx, -p.tz) - p.sd * 0.3, 1.5); }
  const wave = (t) => { for (const w of who) set(w.arm, w.base.clone().multiply(mtx(0, 0, 0, 0, 1, 0, Math.sin(t * 3.4 + w.ph) * 0.45))); };
  wave(0); ctx.hook({ update: wave });
  yield;

  // two stations: a platform, a roof, a name board that cannot decide, a clock at thirteen o'clock, and people waiting
  const waiting = [];
  const station = (name, s0, s1, sd) => {
    for (let s = s0; s < s1; s += 12) {
      const p = K.spot(s, sd, 6.5, 4.6, 0, 16); if (!p) continue; const k = ctx.kit(name + Math.floor((s - s0) / 72)), foot = clamp(p.y - Math.max(land.height(p.x, p.z), SEA) + 1, 1, 30);
      k.on(mtx(p.x, p.y, p.z, p.ry), () => {
        k.box('matte', 11.6, 0.5, 8, { c: C.stoneL, p: [0, 0.8, 0] }); k.box('matte', 11.6, foot, 7.4, { c: 0x5a5468, p: [0, 0.55 - foot / 2, 0], b: 0 }); k.box('lacquer', 11.6, 0.16, 0.5, { c: 0xf2c040, p: [0, 1.1, 3.6], b: 0 });
        for (const x of [-4.6, 4.6]) k.box('matte', 0.4, 5.4, 0.4, { c: C.woodD, p: [x, 3.7, -2] });
        k.box('matte', 12, 0.3, 7, { c: 0x3c4a6e, p: [0, 6.5, -0.4], r: [0.14, 0, 0] }); k.box('lacquer', 12.1, 0.5, 0.2, { c: 0x7fe8c0, p: [0, 6, 3.1], b: 0 });
        if (Math.round((s - s0) / 12) % 3 === 1) { k.box('matte', 6, 1.7, 0.2, { c: C.cream, p: [0, 4.6, -2] }); for (let i = 0; i < 4; i++) k.box('lacquer', 0.8, 0.9 - (i % 2) * 0.35, 0.1, { c: C.black, p: [-1.8 + i * 1.2, 4.6, -1.86], r: [0, 0, hash(i, s) - 0.5], b: 0 }); paperLamp(k, -4, 4.8, 1.6, 0.55, 0xffb860); paperLamp(k, 4, 4.8, 1.6, 0.55, 0xffb860); }
        else { for (const x of [-2.4, 2.4]) { k.box('matte', 3, 0.3, 1.1, { c: C.wood, p: [x, 1.9, -1.6] }); k.box('matte', 3, 1, 0.2, { c: C.wood, p: [x, 2.7, -2.1] }); } }
      });
      for (let i = 0; i < 2; i++) waiting.push(mtx(p.x, p.y + 1.2, p.z, p.ry).multiply(mtx((hash(s, i) - 0.5) * 9, 0, hash(i, s) * 2.6 - 0.6, (hash(s, i + 3) - 0.5) * 0.9, 0.42 + hash(s, i + 5) * 0.14)));
    }
  };
  station('halt', -110, 230, -1); station('halt2', -100, 200, 1); station('terminus', m.north - 70, m.north + 110, 1); station('terminus2', m.north - 50, m.north + 80, -1);
  // the clock of the first station
  { const p = K.spot(150, -1, 7, 3, 0, 30); if (p) solid(ctx, 'clock', (k) => { k.box('matte', 4, 24, 4, { c: 0x4a4468, p: [0, 6, 0] }); roof(k, { w: 4, d: 4, y: 24, h: 4, tile: 0.9, rows: 2 }); k.cyl('glow', 3, 3, 0.5, 24, { c: 0xffefc0, p: [0, 19.5, 2.2], r: [Math.PI / 2, 0, 0], smooth: true }); k.torus('lacquer', 3, 0.3, 5, 28, { c: C.black, p: [0, 19.5, 2.5] }); for (let i = 0; i < 13; i++) k.box('lacquer', 0.16, 0.5, 0.1, { c: C.black, p: [Math.sin(i / 13 * TAU) * 2.3, 19.5 + Math.cos(i / 13 * TAU) * 2.3, 2.5], r: [0, 0, -i / 13 * TAU], b: 0 }); k.beam('lacquer', [0, 19.5, 2.6], [0.9, 21.4, 2.6], 0.24, { c: C.black }); k.beam('lacquer', [0, 19.5, 2.6], [-1.4, 19, 2.6], 0.3, { c: C.black }); }, p.x, p.y, p.z, p.ry); }
  // passengers without legs, bobbing while they wait
  const people = many(ctx, 'passengers', (k) => { k.lathe('glow', [[0.01, 0.1], [0.5, 0.9], [1.0, 2.4], [0.75, 3.4], [0.3, 3.7]], 10, { c: 0x4f7a8a, g: 0x9cc8cc }); k.ball('glow', 0.72, { c: 0xbfe0dc, p: [0, 4.2, 0] }, 10, 8); for (const e of [-1, 1]) k.ball('lacquer', 0.13, { c: 0x101828, p: [e * 0.27, 4.3, 0.66], s: [1, 1.5, 0.5] }, 6, 5); k.cyl('lacquer', 0.9, 0.9, 0.1, 12, { c: 0x241c34, p: [0, 4.8, 0] }); k.cyl('lacquer', 0.5, 0.55, 0.55, 10, { c: 0x241c34, p: [0, 5.1, 0] }); k.box('matte', 0.9, 0.7, 0.35, { c: 0x7a4a34, p: [1.0, 1.9, 0] }); }, waiting);
  if (people) { people.frustumCulled = false; ctx.hook({ update(t) { waiting.forEach((b, i) => { const M = b.clone(); M.elements[13] += Math.sin(t * 1.6 + i * 1.9) * 0.25; people.setMatrixAt(i, M); }); people.instanceMatrix.needsUpdate = true; } }); }

  // ghost-green lamps on leaning posts, in place of the warm ones
  const posts = K.row(34, L - 20, step(30), 1.6, 0.6);
  strew(ctx, (k) => { k.tube('lacquer', [[0, -1, 0], [0.3, 3, 0], [-0.1, 5.6, 0], [0, 6.2, 1.1]], 0.2, 5, 8, { c: C.black }); paperLamp(k, 0, 5, 1.2, 0.8, 0x6fe8b0); }, seated(posts));
  // bare crooked trees
  const trees = K.row(24, L - 20, step(36), 6, 2.2, 1);
  strew(ctx, (k) => { const c = 0x2a2438, limb = (pts, r) => k.tube('matte', pts, r, 5, 8, { c }); limb([[0, -1, 0], [0.5, 3, 0.2], [-0.6, 6, 0], [0.3, 9, -0.3], [1.4, 11, 0]], 0.55); limb([[-0.4, 5.4, 0], [-2.4, 6.6, 0.3], [-3, 8.8, 0], [-4.4, 9.2, 0]], 0.24); limb([[-0.1, 7.6, 0], [1.9, 8.4, -0.4], [2.6, 10.4, 0], [3.8, 10.2, 0]], 0.2); limb([[0.3, 9, -0.3], [-0.9, 10.8, 0], [-0.6, 12.4, 0.2]], 0.14); }, trees.map((p) => mtx(p.x, p.y - 1, p.z, hash(Math.floor(p.s), 11) * TAU, vary(0.8, 1.5)(p))));
  // old station signs, none of them straight
  const signs = [...K.row(46, 300, 46, 3.2, 2.4), ...K.row(340, L - 60, step(150), 3.2, 2.4)];
  strew(ctx, (k) => { for (const x of [-2.1, 2.1]) k.box('matte', 0.35, 5, 0.35, { c: C.woodD, p: [x, 2, 0] }); k.box('matte', 5.6, 2.3, 0.3, { c: 0xb8b09a, p: [0, 4.6, 0] }); k.box('lacquer', 5.6, 0.4, 0.34, { c: 0x2f6a66, p: [0, 3.9, 0], b: 0 }); for (let i = 0; i < 4; i++) { const x = -1.8 + i * 1.2; k.box('lacquer', 0.8, 0.16, 0.34, { c: C.black, p: [x, 5.2, 0], b: 0 }); k.box('lacquer', 0.16, 0.9, 0.34, { c: C.black, p: [x, 4.9, 0], r: [0, 0, (i % 3 - 1) * 0.4], b: 0 }); k.box('lacquer', 0.6, 0.14, 0.34, { c: C.black, p: [x, 4.55, 0], r: [0, 0, (i % 2) * 0.5], b: 0 }); } }, signs.map((p) => mtx(p.x, p.y, p.z, p.ry - p.sd * 0.5, 1, 0, (hash(Math.floor(p.s), 13) - 0.5) * 0.36)));
  // warning before every train: crossbucks on both sides and red lamps that wink by turns
  const xing = [];
  for (const z of track.zone('train')) for (const d of [75, 30]) for (const sd of [-1, 1]) { const s = z.s0 - d, p = K.spot(s, sd, 1.3, 0.5); if (p) xing.push(mtx(p.x, p.y, p.z, Math.atan2(-p.tx, -p.tz))); }
  strew(ctx, (k) => { k.cyl('matte', 0.3, 0.26, 9, 7, { c: 0xf2c040, p: [0, 3.5, 0] }); for (const a of [0.7, -0.7]) { k.box('matte', 4.2, 0.62, 0.24, { c: C.cream, p: [0, 7.4, 0.2], r: [0, 0, a] }); for (const e of [-1, 1]) k.box('lacquer', 0.8, 0.64, 0.28, { c: C.black, p: [e * 1.5 * Math.cos(a), 7.4 + e * 1.5 * Math.sin(a), 0.2], r: [0, 0, a], b: 0 }); } k.box('lacquer', 3, 1.3, 0.5, { c: C.black, p: [0, 5.2, 0] }); }, xing);
  const winks = [-1, 1].map((e) => many(ctx, 'wink' + e, (k) => k.ball('glow', 0.6, { c: 0xff3020 }, 10, 8), xing.map((M) => M.clone().multiply(mtx(e * 0.85, 5.2, 0.4)))));
  if (winks[0]) ctx.hook({ update(t) { const a = Math.sin(t * 6) > 0; winks[0].visible = a; winks[1].visible = !a; } });
  // low mist among the trees
  const mist = [];
  for (let s = 10, i = 0; s < L; s += step(17), i++) { const sd = i % 2 ? 1 : -1; track.at(s, sd * (track.edge(s, sd) + 6 + hash(i, 21) * 12), 0, o); if (ctx.clear(o.x, o.y, o.z, 3, 10)) mist.push(mtx(o.x, o.y + 0.4 + hash(i, 22) * 1.4, o.z, hash(i, 23) * TAU, [13 + hash(i, 24) * 9, 1, 9 + hash(i, 25) * 6])); }
  if (mist.length) { const g = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mistMat(), mist.length); mist.forEach((M, i) => g.setMatrixAt(i, M)); g.name = 'mist'; g.userData.noCast = true; g.computeBoundingSphere(); ctx.root.add(g); }

  // ghost lights that drift by the line
  const lights = []; for (let s = 40; s < L - 20; s += step(34)) { const sd = hash(Math.floor(s), 2) < 0.5 ? -1 : 1; track.at(s, sd * (track.edge(s, sd) + 4 + hash(Math.floor(s), 4) * 12), 0, o); if (track.f.curl[track.idx(s)] < 0.001 && ctx.clear(o.x, o.y, o.z, 2, 10)) lights.push([o.x, o.y + 4 + hash(Math.floor(s), 9) * 5, o.z]); }
  const wisps = many(ctx, 'wisps', (k) => { k.ball('glow', 0.7, { c: 0xa0fff0 }, 8, 6); k.tube('glow', [[0, 0.3, 0], [-0.7, 0.9, 0], [-1.7, 0.8, 0.2]], 0.24, 5, 8, { c: 0x58c8d8 }); }, lights.map((p) => mtx(...p)));
  if (wisps) { wisps.frustumCulled = false; ctx.hook({ update(t) { lights.forEach((p, i) => wisps.setMatrixAt(i, mtx(p[0] + Math.sin(t * 0.7 + i) * 2, p[1] + Math.sin(t * 1.9 + i * 2.7), p[2] + Math.cos(t * 0.5 + i * 1.3) * 2, t * 0.4 + i, 0.75 + 0.25 * Math.sin(t * 3 + i)))); wisps.instanceMatrix.needsUpdate = true; } }); }
  // the railway's own furniture: signals, telegraph poles, old wagons, luggage nobody came for
  const signals = K.row(200, L - 120, step(127), 2.6, 1.3);
  strew(ctx, (k) => { k.cyl('lacquer', 0.24, 0.2, 9, 7, { c: C.black, p: [0, 4, 0] }); k.box('lacquer', 1.5, 3.2, 1, { c: C.black, p: [0, 9.3, 0] }); k.ball('glow', 0.46, { c: 0xff3828, p: [0, 10.1, 0.5] }, 10, 8); k.ball('glow', 0.46, { c: 0x38ff9a, p: [0, 8.6, 0.5] }, 10, 8); k.box('matte', 3.4, 0.7, 0.2, { c: C.verm, p: [1.9, 7, 0], r: [0, 0, 0.5] }); k.box('matte', 0.7, 0.72, 0.22, { c: C.cream, p: [2.6, 7.38, 0], r: [0, 0, 0.5] }); }, seated(signals));
  const poles = K.row(70, L - 40, step(43), 5.5, 0.8);
  strew(ctx, (k) => { k.cyl('matte', 0.3, 0.22, 16, 6, { c: C.woodD, p: [0, 3, 0] }); for (const [y, w] of [[10.2, 3.4], [9, 2.6]]) { k.box('matte', w, 0.22, 0.22, { c: C.woodD, p: [0, y, 0] }); for (const e of [-1, 1]) k.ball('lacquer', 0.18, { c: 0x9fd8d0, p: [e * w * 0.45, y + 0.24, 0] }, 6, 5); } }, seated(poles));
  const wagons = K.row(260, L - 200, step(196), 11, 6);
  strew(ctx, (k) => { k.box('lacquer', 9, 0.5, 3.6, { c: C.black, p: [0, 1.2, 0] }); k.box('matte', 8.6, 3.4, 3.4, { c: 0x6a3040, p: [0, 3.1, 0] }); k.box('matte', 9, 0.4, 3.9, { c: 0x2c3450, p: [0, 5, 0] }); for (const x of [-3, 3]) for (const e of [-1, 1]) k.torus('lacquer', 0.75, 0.2, 5, 12, { c: C.black, p: [x, 0.8, e * 1.6] }); k.box('glow', 2, 1.5, 0.1, { c: 0x9fe8d0, p: [0, 3.3, 1.75], b: 0 }); for (const x of [-4.2, -1.6, 1.6, 4.2]) k.box('matte', 0.3, 3.4, 0.14, { c: C.woodD, p: [x, 3.1, 1.76], b: 0 }); }, seated(wagons));
  plinth(ctx, wagons, 3.4, 0x45405a);
  const bags = K.row(215, L - 90, step(83), 3, 1.8);
  strew(ctx, (k) => { [[0, 0.6, 0, 2.6, 1.2, 1.6, 0x7a4a34], [0.2, 1.65, 0, 2, 0.9, 1.3, 0x2c4a6e], [-0.2, 2.45, 0.1, 1.4, 0.7, 1, 0x8a2c2c], [1.9, 0.5, 0.3, 0.9, 1, 0.9, 0xc9a86a]].forEach(([x, y, z, w, h, d, c], i) => { k.box('matte', w, h, d, { c, p: [x, y, z], r: [0, i * 0.2 - 0.2, 0] }); k.box('gold', w * 0.12, h + 0.04, d + 0.04, { c: C.gold, p: [x, y, z], r: [0, i * 0.2 - 0.2, 0], b: 0 }); }); }, seated(bags));
  // the tunnel mouths are old station fronts with two lamps for eyes
  for (const z of track.zone('tunnel')) for (const [s, turn] of [[z.s0 - 12, 0], [z.s1 + 12, Math.PI]]) {
    const w = 19, k = ctx.kit('mouth' + Math.floor(s)); k.on(ctx.basis(s, 0, 0).clone().multiply(mtx(0, 0, 0, turn)), () => {
      for (const e of [-1, 1]) { k.box('matte', 4, 17, 3, { c: 0x5a4a6a, p: [e * (w + 1), 6, 0] }); k.ball('glow', 1.5, { c: 0xfff0a0, p: [e * 7, 18.6, 1.6], s: [1, 1.3, 0.5] }, 12, 9); k.ball('lacquer', 0.6, { c: C.black, p: [e * 7, 18.4, 2.4], s: [1, 1.3, 0.5] }, 8, 6); }
      k.box('matte', w * 2 + 6, 5, 2.6, { c: 0x4c3c5e, p: [0, 17, 0] }); roof(k, { w: w + 4, d: 2.6, y: 19.6, h: 3.4, ridge: w - 2, tile: 1.6, rows: 2 });
    });
  }
}

/* ---------- Palace of Wrong Turns ---------- */
function* palace(ctx) {
  const { track, q, root, SEA, land } = ctx, K = spots(ctx), m = track.marks, L = track.length, step = (g) => count(ctx, g), o = {};
  earth(ctx, 'floor', 0x8c2c2e, 0xd8b878, { tile: 9 });
  const RED = C.verm, DK = 0x5c2030, GOLD = C.gold, CREAM = 0xf2e6cc;

  // the hero: a palace that could not be built, straight ahead of the start straight
  const [kx, kz] = drawn(track, 378, 330), face = Math.atan2(track.f.px[0] - kx, track.f.pz[0] - kz), g0 = track.f.py[0] - 2;
  const ROOF = 0xf0ac22, PLUM = 0x55308c;
  const keep = solid(ctx, 'keep', (k) => {
    const at = (x, y, z, rz = 0, ry = 0) => mtx(x, y, z, ry, 1, 0, rz);
    const tier = (M, w, h, wall, top = ROOF) => k.on(M, () => {
      k.box('lacquer', w * 2, h, w, { c: wall, p: [0, h / 2, 0], b: 0 });
      for (let i = -2; i <= 2; i++) { k.box('gold', 1.2, h, 1.2, { c: GOLD, p: [i * w * 0.5, h / 2, w / 2 + 0.3], b: 0 }); if (i < 2) k.box('glow', w * 0.24, h * 0.5, 0.4, { c: 0xe0a050, p: [(i + 0.5) * w * 0.5, h * 0.46, w / 2 + 0.2], b: 0 }); }
      k.box('lacquer', w * 2 + 3, 1.4, w + 3, { c: RED, p: [0, 0.7, 0], b: 0 });
      roof(k, { w: w + 6, d: w * 0.5 + 5, y: h, h: w * 0.24 + 3, ridge: w * 0.5, c: top, tile: 2.8, rows: 3, trim: RED });
    });
    k.lathe('matte', [[58, -50], [44, 6], [0.01, 6.2]], 4, { c: 0x4a3058, g: 0x8a5a78, r: [0, Math.PI / 4, 0], s: [1.25, 1, 0.75], crease: 0.3 });
    // the middle: five storeys that each lean their own way
    [[0, 5, 34, 19, 0, RED, ROOF], [3, 30, 26, 15, 0.08, PLUM, ROOF], [-4, 52, 20, 14, -0.13, RED, ROOF], [5, 73, 15, 12, 0.18, PLUM, RED], [-3, 91, 10, 10, -0.24, RED, ROOF]].forEach(([x, y, w, h, rz, c, top]) => tier(at(x, y, 0, rz), w, h, c, top));
    k.on(at(-1, 108, 0, -0.24), () => { k.cyl('gold', 1.4, 0.8, 12, 7, { c: GOLD, p: [0, 4, 0] }); for (const y of [4, 7, 10]) k.torus('gold', 3.2 - y * 0.18, 0.5, 4, 12, { c: GOLD, p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); k.ball('glow', 2.2, { c: 0xffd060, p: [0, 13, 0] }, 10, 8); });
    // one wing leans away, the other ends in a tower hung upside down
    tier(at(-68, -2, 4), 19, 22, PLUM); tier(at(-70, 29, 4, 0.2), 14, 14, RED); tier(at(-78, 50, 4, 0.42), 10, 13, PLUM);
    tier(at(68, -2, 4), 19, 26, PLUM); tier(at(70, 34, 4, -0.06), 14, 14, RED);
    tier(at(72, 100, 4, Math.PI + 0.08), 15, 15, RED); tier(at(70, 80, 4, Math.PI - 0.1), 10, 12, PLUM);
    // small houses adrift on their own rocks
    for (const [x, y, rz] of [[-120, 40, 0.45], [122, 58, -0.6]]) { tier(at(x, y, 0, rz), 11, 11, RED); k.on(at(x, y, 0, rz), () => k.lathe('matte', [[0.01, -20], [8, -11], [15, 0], [0.01, 0.2]], 8, { c: 0x6a4064, g: 0x9a6a70 })); }
    // doors in the sky, each left ajar
    for (const [x, y, z, rz, q] of [[-44, 84, 14, 0.3, 1], [42, 108, 6, -0.25, 0.85], [-104, 84, 0, -0.5, 0.9], [110, 100, -4, 1.45, 0.75], [-30, 120, -4, Math.PI - 0.2, 0.6]]) k.on(at(x, y, z, rz).multiply(mtx(0, 0, 0, 0, q)), () => {
      for (const e of [-1, 1]) k.box('lacquer', 2, 22, 2, { c: RED, p: [e * 7, 0, 0], b: 0 });
      k.box('gold', 18, 2, 3, { c: GOLD, p: [0, 11, 0], b: 0 }); k.box('gold', 16, 1.2, 2.6, { c: GOLD, p: [0, -11, 0], b: 0 });
      k.box('glow', 12, 20, 0.3, { c: 0x8a52d8, g: 0xffb070, p: [0, 0, -0.4], b: 0 });
      k.box('lacquer', 6, 20, 0.6, { c: PLUM, p: [-8.6, 0, 3], r: [0, -1, 0], b: 0 }); k.ball('gold', 0.8, { c: GOLD, p: [-9.6, 0, 5.6] }, 8, 6);
      roof(k, { w: 11, d: 3, y: 12, h: 4, ridge: 6, c: ROOF, tile: 2.4, rows: 2 });
    });
    // one stair climbs to nothing, another hangs from nothing
    for (let i = 0; i < 22; i++) {
      const c = i % 2 ? CREAM : RED;
      k.box('lacquer', 6, 1.6, 9, { c, p: [-16 - i * 2.9, 6 + i * 3.1, 34], b: 0 }); k.box('gold', 0.8, 5, 0.8, { c: GOLD, p: [-16 - i * 2.9, 9 + i * 3.1, 38], b: 0 });
      if (i < 17) { k.box('lacquer', 6, 1.6, 9, { c, p: [20 + i * 3, 104 - i * 3, 26], b: 0 }); k.box('gold', 0.8, 5, 0.8, { c: GOLD, p: [20 + i * 3, 101 - i * 3, 30], b: 0 }); }
    }
  }, kx, g0, kz, face);
  // it stands far off, so it gets less of the evening haze than the rest
  const clear = propMat.one.clone(); clear.customProgramCacheKey = () => 'palacefar';
  clear.onBeforeCompile = (sh, r) => { propMat.one.onBeforeCompile(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('fogColor, fogFactor', 'fogColor, fogFactor * 0.35')); };
  keep.material = clear;
  set(keep, mtx(kx, g0, kz, face, 1.12));

  // every room has a door: a frame over the road where the floor plan changes its mind
  const door = (s, c, c2) => {
    const w = track.val('w', s) + 2.2, M = ctx.basis(s, 0, 0).clone();
    if (track.f.curl[track.idx(s)] > 0.001 || !track.f.floor[track.idx(s)]) return;
    strew(ctx, (k) => {
      for (const e of [-1, 1]) { k.box('lacquer', 1.8, 14, 1.8, { c, p: [e * (w + 0.9), 6, 0] }); k.box('gold', 2.2, 0.8, 2.2, { c: GOLD, p: [e * (w + 0.9), 12.6, 0] }); for (let i = 1; i <= 3; i++) { shoji(k, 4.6, 7, [e * (w + 1.8 + i * 4.8 - 2.4), 4, 0], {}); k.box('lacquer', 0.6, 8.4, 0.8, { c: DK, p: [e * (w + 1.8 + i * 4.8), 3.6, 0] }); } k.box('lacquer', 15, 0.8, 1.1, { c: DK, p: [e * (w + 9), 8, 0] }); }
      k.box('lacquer', w * 2 + 4, 1.6, 1.6, { c: c2, p: [0, 13.6, 0] }); roof(k, { w: w + 3, d: 2.4, y: 14.4, h: 3, ridge: w - 1, tile: 1.3, rows: 2 });
      for (let i = -2; i <= 2; i++) paperLamp(k, i * w * 0.36, 11.4, 0, 0.7, i % 2 ? GOLD : RED);
    }, [M]);
  };
  [[m.r1 + 40, C.indigo, RED], [m.r2 - 40, RED, GOLD], [m.garden + 40, 0x2f6a46, CREAM], [m.r3 + 36, C.indigo, GOLD], [m.r4 + 32, DK, RED], [m.r5 + 34, RED, DK], [m.r6 + 44, 0x2f86a4, CREAM], [m.r9 + 38, DK, GOLD], [m.r11 + 16, 0x7a5aa0, CREAM]].forEach(([s, a, b]) => door(s, a, b));
  yield;

  const between = (a, b, gap, d, r, both = 1, up) => K.row(a, b, step(gap), d, r, both, up);
  // the ballroom: pillars and chandeliers over a floor of ice
  strew(ctx, (k) => { k.cyl('lacquer', 1.1, 1.1, 16, 10, { c: RED, p: [0, 6, 0], smooth: true }); for (const y of [0, 13.6]) k.cyl('gold', 1.5, 1.5, 0.8, 10, { c: GOLD, p: [0, y, 0] }); k.box('matte', 3, 0.7, 3, { c: DK, p: [0, 14.6, 0] }); }, seated(between(m.r1 + 60, m.r2 - 55, 30, 3, 1.8)));
  const hung = []; for (let s = m.r1 + 66; s < m.r2 - 50; s += 40) { track.at(s, 0, 13, o); hung.push([o.x, o.y, o.z, s]); }
  const lights = many(ctx, 'chandeliers', (k) => { k.cyl('lacquer', 0.1, 0.1, 9, 4, { c: C.black, p: [0, 5.5, 0] }); for (const [r, y] of [[3.2, 0], [1.9, 1.6]]) { k.torus('gold', r, 0.2, 4, 18, { c: GOLD, p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.ball('glow', 0.42, { c: 0xfff0b8, p: [Math.sin(a) * r, y + 0.5, Math.cos(a) * r] }, 7, 5); k.poly('gold', 8, 0.3, { c: 0xdff4ff, p: [Math.sin(a) * r, y - 0.8, Math.cos(a) * r] }); } } }, hung.map((p) => mtx(p[0], p[1], p[2])));
  if (lights) { lights.frustumCulled = false; ctx.hook({ update(t) { hung.forEach((p, i) => lights.setMatrixAt(i, mtx(p[0], p[1], p[2], 0, 1, Math.sin(t * 0.9 + i) * 0.06, Math.cos(t * 0.7 + i * 2) * 0.08))); lights.instanceMatrix.needsUpdate = true; } }); }
  // the corridor that is a garden: clipped hedges, blossom in pots, stepping stones up the wall
  const hedge = between(m.garden - 100, m.r3 + 20, 13, 2.4, 1.6);
  strew(ctx, (k) => { k.box('matte', 2.2, 2.4, 10, { c: 0x3c6e3a, p: [0, 0.8, 0], b: 0.6 }); for (let i = 0; i < 7; i++) k.blob('matte', 0.5, 4 + i, 1, { c: i % 2 ? 0xff9ab4 : 0xfff0f4, p: [1.1 * (hash(i, 1) - 0.5) * 2, 1.9 + hash(i, 2) * 0.4, -4.2 + i * 1.4] }); }, hedge.map((p) => mtx(p.x, p.y, p.z, Math.atan2(p.tx, p.tz))));
  strew(ctx, (k) => { k.lathe('lacquer', [[1.1, -0.2], [1.7, 1.2], [1.9, 2], [1.6, 2.1]], 12, { c: C.indigo }); k.tube('matte', [[0, 1.8, 0], [0.5, 4, 0], [-0.3, 6, 0.3]], 0.34, 5, 6, { c: C.woodD }); for (const [x, y, z, r] of [[-0.3, 7, 0.3, 2.2], [1.4, 6, -0.4, 1.4], [-1.8, 5.8, 0, 1.3]]) k.blob('matte', r, Math.round(r * 10), 2, { c: 0xff9ab4, g: 0xffd6de, p: [x, y, z], s: [1, 0.75, 1], soft: true }); }, seated(between(m.garden - 80, m.r3, 34, 6.5, 3, 1)));
  // the open windows
  strew(ctx, (k) => { k.box('matte', 8.4, 1.2, 1, { c: CREAM, p: [0, 1, 0] }); for (const x of [-4, 4]) k.box('lacquer', 0.6, 10, 0.8, { c: DK, p: [x, 5, 0] }); k.box('lacquer', 8.6, 0.7, 1, { c: DK, p: [0, 10.2, 0] }); for (const e of [-1, 1]) { k.box('matte', 0.2, 7.6, 3.4, { c: C.indigo, p: [e * 3.9, 5.6, 1.9], r: [0, e * 0.5, 0], b: 0 }); k.box('cloth', 2, 7.4, 0.2, { c: RED, p: [e * 2.7, 5.8, 0.4], r: [0, 0, e * 0.22], sway: (x, y) => Math.max(0, -y) * 0.16 }); } }, seated(between(m.r3 + 55, m.r4 - 40, 17, 3, 2.4)));
  // the cellar door's barrels, outside both mouths of the dark room
  strew(ctx, (k) => { for (const [x, y, z] of [[-1.3, 1.3, 0], [1.3, 1.3, 0], [0, 3.6, 0]]) { k.lathe('matte', [[0.01, -1.3], [1.0, -1.3], [1.25, 0], [1.0, 1.3], [0.01, 1.3]], 12, { c: C.woodL, p: [x, y, z] }); for (const h of [-0.8, 0.8]) k.torus('lacquer', 1.14, 0.1, 4, 14, { c: C.black, p: [x, y + h, z], r: [Math.PI / 2, 0, 0] }); } }, seated([...between(m.r4 + 14, m.r4 + 60, 11, 2.6, 2.4), ...between(m.r5 - 70, m.r5 - 20, 11, 2.6, 2.4)]));
  // the dining hall with a railway through it: cups as big as carts, chopsticks and bowls
  strew(ctx, (k) => { k.lathe('lacquer', [[1.8, 0], [2.6, 0.6], [3, 4.6], [2.7, 4.6], [2.3, 0.9], [0.01, 0.8]], 18, { c: CREAM }); k.torus('lacquer', 2.95, 0.18, 4, 22, { c: C.indigo, p: [0, 4.1, 0], r: [Math.PI / 2, 0, 0] }); k.torus('lacquer', 1.3, 0.35, 5, 12, { c: CREAM, p: [3.1, 2.6, 0] }); k.disc('matte', 2.6, 14, { c: 0x6a8a3a, p: [0, 3.9, 0], r: [-Math.PI / 2, 0, 0] }); k.cyl('matte', 4.4, 4.4, 0.4, 20, { c: C.indigo, p: [0, -0.2, 0], smooth: true }); }, seated(between(m.r5 + 55, m.r6 - 40, 34, 6, 4.2), vary(0.9, 1.3)));
  // the staircase that is a river: steps as wide as a house on both banks, and koi that climb them
  const stair = between(m.r6 + 55, m.r7 - 20, 9, 5.5, 3.4);
  strew(ctx, (k) => { for (let i = 0; i < 4; i++) { k.box('matte', 6, 1.1, 8.6 , { c: i % 2 ? C.woodL : C.wood, p: [0, i * 1.1 - 0.4, -i * 0.5] }); k.box('cloth', 6.1, 0.16, 2.6, { c: RED, p: [0, i * 1.1 + 0.2, -i * 0.5], b: 0 }); } k.box('lacquer', 0.5, 6, 0.5, { c: DK, p: [0, 6, 4] }); k.ball('gold', 0.55, { c: GOLD, p: [0, 9.2, 4] }, 8, 6); }, stair.map((p) => mtx(p.x, p.y - 1, p.z, p.ry)));
  plinth(ctx, stair, 3.2, DK);
  const fish = stair.filter((_, i) => i % 2 === 0);
  const koi = many(ctx, 'koi', (k) => { k.ball('lacquer', 1, { c: 0xfaf6ee, s: [0.6, 0.75, 2] }, 12, 8); k.ball('lacquer', 0.6, { c: RED, p: [0, 0.35, 0.3], s: [0.9, 0.8, 1.6] }, 10, 7); k.ball('cloth', 0.8, { c: RED, p: [0, 0, -2.4], s: [0.12, 1, 0.9] }, 8, 6); for (const e of [-1, 1]) k.ball('lacquer', 0.14, { c: C.black, p: [e * 0.5, 0.25, 1.4] }, 6, 5); }, fish.map(() => new THREE.Matrix4()));
  if (koi) { koi.frustumCulled = false; const hop = (t) => { fish.forEach((p, i) => { const u = mod(t * 0.45 + i * 0.31, 1); koi.setMatrixAt(i, mtx(p.x, p.y + 1 + Math.sin(u * Math.PI) * 7, p.z, p.ry, 1.1, lerp(-1.1, 1.1, u)).multiply(mtx(0, 0, lerp(3, -3, u)))); }); koi.instanceMatrix.needsUpdate = true; }; hop(0); ctx.hook({ update: hop }); }
  // the clock room with the loop
  const gears = between(m.r9 + 60, m.r10 - 10, 46, 7, 4.5, 1, 30);
  const wheels = many(ctx, 'gears', (k) => { k.torus('gold', 4.2, 0.6, 5, 24, { c: GOLD }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.box('gold', 1.1, 1.1, 0.8, { c: GOLD, p: [Math.cos(a) * 5, Math.sin(a) * 5, 0], r: [0, 0, a], b: 0 }); } for (let i = 0; i < 4; i++) k.box('lacquer', 8, 0.7, 0.5, { c: DK, r: [0, 0, i * Math.PI / 4], b: 0 }); }, gears.map(() => new THREE.Matrix4()));
  if (wheels) { wheels.frustumCulled = false; const turn = (t) => { gears.forEach((p, i) => wheels.setMatrixAt(i, mtx(p.x, p.y + 6, p.z, p.ry, 1).multiply(mtx(0, 0, 0, 0, 1, 0, (i % 2 ? 1 : -1) * t * 0.5)))); wheels.instanceMatrix.needsUpdate = true; }; turn(0); ctx.hook({ update: turn }); }
  // the bath, and the moon room where the furniture does not come down
  strew(ctx, (k) => { k.lathe('matte', [[2.6, -0.2], [3.2, 2.2], [2.8, 2.3], [2.3, 0.6], [0.01, 0.5]], 16, { c: C.woodL }); for (const h of [0.4, 1.7]) k.torus('gold', 2.7 + h * 0.22, 0.14, 4, 18, { c: GOLD, p: [0, h, 0], r: [Math.PI / 2, 0, 0] }); k.disc('glow', 2.6, 16, { c: 0x5ab0c8, p: [0, 1.8, 0], r: [-Math.PI / 2, 0, 0] }); k.ball('cloth', 0.7, { c: 0xffd23a, p: [0.8, 2.2, 0.4] }, 8, 6); k.ball('cloth', 0.45, { c: 0xffd23a, p: [0.8, 3, 0.7] }, 8, 6); }, seated(between(m.r10 + 45, m.r11 - 45, 24, 5, 3.4)));
  const drift = []; for (let s = m.r11 + 26; s < m.r12 - 20; s += step(15)) { const sd = drift.length % 2 ? 1 : -1; track.at(s, sd * (track.edge(s, sd) + 5 + hash(Math.floor(s), 1) * 8), 0, o); if (ctx.clear(o.x, o.y, o.z, 3, 18)) drift.push([o.x, o.y + 5 + hash(Math.floor(s), 2) * 8, o.z]); }
  const chairs = many(ctx, 'floating', (k) => { k.box('matte', 2.4, 0.3, 2.4, { c: C.wood }); k.box('cloth', 2.1, 0.3, 2.1, { c: 0x7a5aa0, p: [0, 0.3, 0] }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box('matte', 0.26, 2, 0.26, { c: C.woodD, p: [x, -1.1, z] }); k.box('matte', 2.4, 2.4, 0.26, { c: C.wood, p: [0, 1.4, -1.1] }); paperLamp(k, 2.8, 1.6, 0, 0.8, 0xffe070); }, drift.map((p) => mtx(...p)));
  if (chairs) { chairs.frustumCulled = false; const float = (t) => { drift.forEach((p, i) => chairs.setMatrixAt(i, mtx(p[0], p[1] + Math.sin(t * 0.8 + i * 2) * 1.6, p[2], t * 0.3 + i, 1, Math.sin(t * 0.5 + i) * 0.4, Math.cos(t * 0.4 + i) * 0.4))); chairs.instanceMatrix.needsUpdate = true; }; float(0); ctx.hook({ update: float }); }
  yield;

  // each room gets one bold thing: screens of gold, walls of paper doors, a sky of lanterns, tea for a giant
  const inside = (list) => list.map((p) => mtx(p.x, p.y - 0.3, p.z, p.ry));
  const screens = [...between(130, 275, 19, 4.5, 3.5), ...between(m.r8 + 30, m.r9 - 20, 19, 3.5, 3.5), ...between(m.r14 + 40, L - 160, 19, 3.5, 3.5)];
  strew(ctx, (k) => { for (let i = 0; i < 6; i++) k.with([(i - 2.5) * 2.9, 0, i % 2 ? 0.5 : -0.5], (i % 2 ? 1 : -1) * 0.34, 1, () => {
    k.box('lacquer', 3.2, 8.6, 0.3, { c: 0x2a1430, p: [0, 4.4, 0], b: 0 }); k.box('gold', 2.9, 7.8, 0.14, { c: 0xf0b838, p: [0, 4.4, 0.18], b: 0 });
    k.box('lacquer', 2.9, 1.4 + 1.5 * hash(i, 3), 0.1, { c: i % 2 ? 0x55308c : 0x3a2a78, p: [0, 1.4 + 0.7 * hash(i, 3), 0.28], b: 0 });
    if (i === 2 || i === 3) k.disc('lacquer', 1.3, 12, { c: RED, p: [i === 2 ? 0.6 : -0.6, 6, 0.3] });
  }); }, inside(screens));
  strew(ctx, (k) => { for (const e of [-1, 1]) { shoji(k, 5.6, 10, [e * 2.9, 5.6, e * 0.3], { frame: 0x2a1430, cols: 2, rows: 5 }); k.box('lacquer', 0.7, 12, 1, { c: RED, p: [e * 6, 5.6, 0], b: 0 }); k.disc('lacquer', 0.45, 10, { c: GOLD, p: [e * 0.9, 5, 0.6] }); } k.box('lacquer', 13, 1.2, 1.2, { c: RED, p: [0, 11.6, 0], b: 0 }); k.box('gold', 13.4, 0.4, 1.5, { c: GOLD, p: [0, 12.4, 0], b: 0 }); }, inside(between(m.r2 + 30, m.garden - 40, 13, 3, 3)));
  const sky = []; for (const [a, b] of [[m.r3 + 55, m.r4 - 40], [m.r7 + 20, m.r7 + 56], [m.r13 + 40, m.r14 - 40]]) for (let s = a; s < b; s += step(20)) if (track.f.curl[track.idx(s)] < 0.001) sky.push(s);
  for (const s of sky) { const w = track.val('w', s) + 2.5, M = ctx.basis(s, 0, 0).clone(); strew(ctx, (k) => {
    for (const e of [-1, 1]) k.box('lacquer', 0.8, 15, 0.8, { c: RED, p: [e * w, 6.5, 0], b: 0 });
    k.box('lacquer', w * 2 + 2, 0.5, 0.5, { c: 0x2a1430, p: [0, 13.6, 0], b: 0 });
    for (let i = -2; i <= 2; i++) paperLamp(k, i * w * 0.38, 11.6 - (i % 2 ? 0 : 1), 0, 1.25, i % 2 ? 0xffc040 : RED);
  }, [M]); }
  const teas = between(m.r12 - 30, m.r12 + 50, 30, 8, 6.5, 0).concat(between(m.r14 - 10, m.r14 + 36, 24, 8, 6.5), between(m.r1 + 70, m.r1 + 90, 30, 14, 6.5, 0));
  strew(ctx, (k) => { k.box('lacquer', 12, 1, 9, { c: 0x8a1c24, p: [0, 4, 0] }); k.box('gold', 12.3, 0.3, 9.3, { c: GOLD, p: [0, 3.5, 0], b: 0 }); for (const x of [-5, 5]) for (const z of [-3.5, 3.5]) k.box('lacquer', 1, 5, 1, { c: 0x2a1430, p: [x, 1, z] });
    k.lathe('lacquer', [[1.6, 0], [3, 1.4], [2.8, 3.2], [1.2, 4.2], [0.01, 4.4]], 16, { c: 0x55308c, p: [-2, 4.5, 0] }); k.ball('gold', 0.7, { c: GOLD, p: [-2, 9.2, 0] }, 8, 6); k.tube('lacquer', [[0.4, 6, 0], [2, 7, 0], [2.6, 8.6, 0]], 0.5, 6, 8, { c: 0x55308c }); k.torus('gold', 1.5, 0.35, 5, 14, { c: GOLD, p: [-4.8, 6.8, 0] });
    for (const [x, z] of [[3.6, 2], [3.8, -2.4]]) k.lathe('lacquer', [[0.8, 0], [1.4, 2], [1.15, 2], [0.01, 0.6]], 12, { c: CREAM, p: [x, 4.5, z] }); }, inside(teas));
  yield;

  // the throne room, which the road does not enter: you leave through the ceiling
  for (const z of track.zone('cannon')) {
    const D = z.s1 - z.s0;
    for (let s = z.s0 + 26; s < z.s1 - 8; s += 12) { const k = ctx.kit('throne' + Math.floor((s - z.s0) / 48)); k.on(ctx.basis(s, 0, -0.9).clone(), () => {
      k.box('cloth', 8, 0.2, 12.2, { c: 0xb8242a, p: [0, 0.2, 0], b: 0 }); for (const e of [-1, 1]) { k.box('gold', 0.6, 0.25, 12.2, { c: GOLD, p: [e * 4.2, 0.22, 0], b: 0 }); k.cyl('lacquer', 0.7, 0.7, 10, 8, { c: RED, p: [e * 9.5, 5, 0], smooth: true }); k.cyl('gold', 1, 1, 0.6, 8, { c: GOLD, p: [e * 9.5, 10, 0] }); paperLamp(k, e * 9.5, 8, 6, 0.9, GOLD);
        // a court that did not expect this
        for (const dz of [-3, 3]) { k.ball('cloth', 0.9, { c: e > 0 ? C.indigo : 0x2f6a46, p: [e * 6.4, 1, dz], s: [1, 0.9, 1.2] }, 10, 8); k.ball('cloth', 0.55, { c: C.skin, p: [e * 6, 2.1, dz] }, 10, 8); k.ball('lacquer', 0.3, { c: C.hair, p: [e * 6.1, 2.6, dz] }, 6, 5); } }
    }); }
    solid(ctx, 'throne', (k) => {
      for (let i = 0; i < 3; i++) k.box('lacquer', 15 - i * 3, 1.2, 10 - i * 2, { c: i % 2 ? GOLD : DK, p: [0, i * 1.2, -i] });
      k.box('gold', 7, 2, 4.6, { c: GOLD, p: [0, 4.6, -2.4] }); k.box('gold', 7.6, 9, 1.2, { c: GOLD, p: [0, 9, -4.6] }); k.box('cloth', 5.4, 7, 0.4, { c: 0xb8242a, p: [0, 8.8, -3.9] });
      for (const e of [-1, 1]) { k.box('gold', 1.2, 3.4, 4.6, { c: GOLD, p: [e * 4, 5.4, -2.4] }); k.ball('gold', 1, { c: GOLD, p: [e * 4, 14, -4.6] }, 10, 8); }
      // His Majesty is a cat and is asleep
      k.ball('cloth', 2.2, { c: 0xf4d8a0, p: [0, 7, -2], s: [1.3, 0.85, 1] }, 16, 12); k.ball('cloth', 1.3, { c: 0xf4d8a0, p: [1.6, 7.6, -0.5] }, 14, 10);
      for (const e of [-1, 1]) { k.cyl('cloth', 0.5, 0.01, 0.9, 6, { c: 0xf4d8a0, p: [1.6 + e * 0.75, 8.9, -0.5], r: [0, 0, -e * 0.35] }); k.box('lacquer', 0.6, 0.12, 0.1, { c: C.black, p: [1.6 + e * 0.5, 7.7, 0.8], b: 0 }); }
      k.tube('cloth', [[-2.4, 6.6, -2], [-3, 6, 0], [-1, 6, 0.8]], 0.45, 7, 10, { c: 0xd8a860 }); k.cyl('gold', 0.8, 1.05, 0.9, 8, { c: GOLD, p: [1.6, 9.2, -0.7] });
    }, ...(() => { track.at(z.s0 + D * 0.72, -16, -1, o); return [o.x, o.y, o.z, Math.atan2(o.rx, o.rz)]; })());
  }
  // the place where the road ends in mid air and begins again: a door standing in nothing, and floor boards that drift
  const gap = track.zone('gap')[0];
  if (gap) {
    const mid = (gap.s0 + gap.s1) / 2, bits = [];
    for (let i = 0; i < [14, 22, 30][q]; i++) { const s = gap.s0 + 4 + hash(i, 11) * (gap.s1 - gap.s0 - 8), sd = i % 2 ? 1 : -1, x = sd * (3 + hash(i, 12) * 16); track.at(s, x, -3 - hash(i, 13) * 7, o); bits.push([o.x, o.y, o.z]); }
    const tiles = many(ctx, 'boards', (k) => { k.box('matte', 4, 0.5, 4, { c: C.woodL }); k.box('cloth', 3.4, 0.1, 3.4, { c: 0x6a8a4a, p: [0, 0.3, 0], b: 0 }); }, bits.map((p) => mtx(...p)));
    tiles.frustumCulled = false; const float = (t) => { bits.forEach((p, i) => tiles.setMatrixAt(i, mtx(p[0], p[1] + Math.sin(t + i) * 0.8, p[2], i + t * 0.2, 1, Math.sin(t * 0.7 + i * 3) * 0.35, Math.cos(t * 0.6 + i) * 0.35))); tiles.instanceMatrix.needsUpdate = true; }; float(0); ctx.hook({ update: float });
    const w = track.val('w', mid) + 4; ctx.kit('gatehome').on(ctx.basis(mid, 0, 0).clone(), (k) => {
      for (const e of [-1, 1]) { k.box('lacquer', 1.4, 20, 1.4, { c: RED, p: [e * w, 6, 0] }); k.poly('gold', 8, 1.4, { c: GOLD, p: [e * w, -5, 0] }); shoji(k, 5, 12, [e * (w + 3.4), 8, 0], {}); }
      k.box('lacquer', w * 2 + 3, 1.6, 1.6, { c: DK, p: [0, 16.4, 0] }); roof(k, { w: w + 4, d: 2.2, y: 17.2, h: 3.4, ridge: w - 2, tile: 1.4, rows: 2 });
    });
  }
}

export default {
  volcano: { *build(ctx) { yield* volcano(ctx); } },
  moon: { *build(ctx) { yield* moon(ctx); } },
  ghost: { *build(ctx) { yield* ghost(ctx); } },
  palace: { *build(ctx) { yield* palace(ctx); } },
};
