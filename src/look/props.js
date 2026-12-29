// Buildings, festival people, roadside objects and the three giant landmarks, all built in code.
// Every builder returns { near, far? }: geometries for the one material they all share, so a model is one draw call.
// Vertex data: colour (square root of the light, alpha = share of the instance colour), aMat (roughness, metal, glow, grain) and,
// where something moves, aFx (sway or bob, arm side, arm pivot).
import * as THREE from 'three';
import { lampsLit } from './prints.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, hash, lerp, clamp, TAU } from '../core.js';
import { wind, PAL } from './shared.js';

export const C = {
  verm: 0xd63a22, vermD: 0x9c2a1e, black: 0x2a2630, wood: 0xa8683f, woodD: 0x5c3a2c, woodL: 0xc98f5c, plaster: 0xf2e6cc,
  stone: 0xa9a49a, stoneD: 0x77736f, stoneL: 0xc6beb0, moss: 0x6f8a44, tile: 0x45587e, tileBrown: 0x6c4c58, tileGreen: 0x2f6a66,
  gold: PAL.gold, bronze: 0x6f9c80, paper: 0xffd9a0, paperLit: 0xffc25a, cream: PAL.cream, indigo: 0x2c3d6e, snow: 0xf1f5fc,
  leaf: 0x3f7a3c, leafL: 0x8fbf55, pine: 0x2e5c48, pineL: 0x5f9460, sakura: 0xff9ab4, sakuraL: 0xffd6de,
  water: 0x3f9ec0, skin: 0xffd2aa, straw: 0xe3bf72, hair: 0x2e2230, pink: 0xff7f86, white: 0xfaf6ee,
};

/* ---------- the shared material ---------- */
const NOISE = /* glsl */`
float pH(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float pN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(pH(i),pH(i+vec3(1,0,0)),f.x),mix(pH(i+vec3(0,1,0)),pH(i+vec3(1,1,0)),f.x),f.y),mix(mix(pH(i+vec3(0,0,1)),pH(i+vec3(1,0,1)),f.x),mix(pH(i+vec3(0,1,1)),pH(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// Per print: how bright lit paper glows, and a little light on everything so that nothing turns into a black patch.
const uGlow = { value: 0.9 }, uLift = { value: 0.03 };
const GLOW = { sunset: [0.75, 0.05], night: [1.6, 0.11], winter: [0.6, 0.03], storm: [1.05, 0.07], dawn: [0.75, 0.04], noon: [0.55, 0.02], ember: [1.2, 0.07], aurora: [1.6, 0.11] };
const SURF = { matte: [0.84, 0, 0, 1], lacquer: [0.3, 0, 0, 0.35], gold: [0.3, 0.9, 0, 0], glow: [0.9, 0, 1, 0], cloth: [0.92, 0, 0, 0], roof: [0.46, 0.22, 0, 0.7] };

function propMaterial(name) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: wind.time, uWindK: wind.strength, uWindDir: wind.dir, uGlow, uLift });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aMat; attribute vec4 aFx; uniform float uTime, uWindK; uniform vec2 uWindDir; varying vec4 vMat; varying vec3 vObj;
float pPhase(){
#ifdef USE_INSTANCING
  vec3 o=instanceMatrix[3].xyz;
#else
  return position.x*.11+position.z*.13;
#endif
#ifdef USE_INSTANCING
  return fract(sin(dot(o.xz,vec2(12.9898,78.233)))*43758.5453)*6.2831;
#endif
}
float pArm(float ph){ return aFx.y*(sin(uTime*(5.5+mod(ph,1.7))+ph)*.42-.05); }`)
      .replace('#include <color_vertex>', `vColor=vec4(color.rgb*color.rgb,1.); vMat=aMat;
#ifdef USE_INSTANCING_COLOR
  if(color.a>0.) vColor.rgb=instanceColor.rgb*color.a;
#endif`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
if(aFx.y!=0.){ float a=pArm(pPhase()); float c=cos(a), n=sin(a); objectNormal.xy=mat2(c,n,-n,c)*objectNormal.xy; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vObj=position;
if(aFx.x!=0.||aFx.y!=0.){ float ph=pPhase();
  if(aFx.y!=0.){ float a=pArm(ph); float c=cos(a), n=sin(a); vec2 piv=aFx.zw; transformed.xy=piv+mat2(c,n,-n,c)*(transformed.xy-piv); }
  if(aFx.x<0.) transformed.y+=abs(sin(uTime*(5.5+mod(ph,1.7))*.5+ph*.5))*.22*-aFx.x;
  else if(aFx.x>0.){ float w=aFx.x*uWindK, t=uTime*3.6+ph+position.x*2.6+position.y*1.3; transformed+=normal*(sin(t)+.4*sin(t*2.3+1.7))*w*.55*sign(normal.z+normal.x+.001); transformed.x+=uWindDir.x*sin(uTime*1.7+ph+position.y)*w*.25; } }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vMat; varying vec3 vObj; uniform float uGlow, uLift;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float grain=.5;
#if defined(Q) && Q>0
if(vMat.w>.05){ grain = pN(vObj*vec3(2.6,.9,2.6))*.65 +
#if Q>1
 pN(vObj*9.)*.35;
#else
 .175;
#endif
 grain=mix(.5,grain,vMat.w*(1.-smoothstep(40.,110.,length(vViewPosition)))); }
#endif
diffuseColor.rgb*=(.77+.46*grain)*(1.-.35*vMat.z);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMat.x+(grain-.5)*.5,.05,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMat.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=vColor.rgb*uGlow*vMat.z+diffuseColor.rgb*uLift*(1.-vMat.z);');
  };
  mat.customProgramCacheKey = () => 'prop'; mat.name = name; return mat;
}
/** The material of everything here: `one` for single meshes, `many` for instanced ones. */
export const propMat = { one: propMaterial('prop'), many: propMaterial('props') };
export function propLight(print) { const g = GLOW[print] || GLOW.sunset; uGlow.value = g[0]; uLift.value = g[1]; }

/* ---------- geometry helpers ---------- */
const V = THREE.Vector3, _v = new V(), _n = new V(), _c = new THREE.Color(), _d = new THREE.Color();
export function geom(pos, idx, nor) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g;
}
function indexed(g) { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g; }
export const creased = (g, a = 0.6) => indexed(toCreasedNormals(g, a));

// Box with chamfered edges, 44 triangles. Edge normals blend between faces, so it reads as rounded.
function chamfer(w, h, d, b) {
  const H = [w / 2, h / 2, d / 2], P = [], N = [], I = [], id = (c, a) => c * 3 + a;
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) { const s = c & (1 << k) ? 1 : -1; P.push(s * (H[k] - (k === a ? 0 : b))); N.push(k === a ? s : 0); }
  const tri = (a, c, e) => { // wind outward
    const A = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], u = [0, 1, 2].map((k) => P[c * 3 + k] - A[k]), v = [0, 1, 2].map((k) => P[e * 3 + k] - A[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * (A[0] + P[c * 3] + P[e * 3]) + n[1] * (A[1] + P[c * 3 + 1] + P[e * 3 + 1]) + n[2] * (A[2] + P[c * 3 + 2] + P[e * 3 + 2]) >= 0) I.push(a, c, e); else I.push(a, e, c);
  };
  const quad = (a, c, e, f) => { tri(a, c, e); tri(a, e, f); };
  for (let a = 0; a < 3; a++) for (const s of [0, 1]) { const u = 1 << ((a + 1) % 3), v = 1 << ((a + 2) % 3), o = s << a; quad(id(o, a), id(o | u, a), id(o | u | v, a), id(o | v, a)); }
  for (let a = 0; a < 3; a++) { const b1 = (a + 1) % 3, b2 = (a + 2) % 3; for (const s of [0, 1]) for (const t of [0, 1]) { const o = (s << b1) | (t << b2), u = o | (1 << a); quad(id(o, b1), id(u, b1), id(u, b2), id(o, b2)); } }
  for (let c = 0; c < 8; c++) tri(id(c, 0), id(c, 1), id(c, 2));
  return geom(P, I, N);
}

// A beam with a bevelled rectangular section swept along x. at(t) -> [x, y, halfHeight, halfDepth, z]
export function sweep(n, at) {
  const P = [], I = [], N8 = 8, sec = (hh, hd, b) => [[-hd, -hh + b], [-hd + b, -hh], [hd - b, -hh], [hd, -hh + b], [hd, hh - b], [hd - b, hh], [-hd + b, hh], [-hd, hh - b]];
  for (let i = 0; i <= n; i++) { const [x, y, hh, hd, z = 0] = at(i / n), b = Math.min(hh, hd) * 0.3; for (const [sz, sy] of sec(hh, hd, b)) P.push(x, y + sy, z + sz); }
  for (let i = 0; i < n; i++) for (let k = 0; k < N8; k++) { const a = i * N8 + k, b = i * N8 + (k + 1) % N8; I.push(a, a + N8, b, b, a + N8, b + N8); }
  for (const [end, dir] of [[0, 1], [n, -1]]) for (let k = 1; k < N8 - 1; k++) { const a = end * N8; if (dir > 0) I.push(a, a + k, a + k + 1); else I.push(a, a + k + 1, a + k); }
  return creased(geom(P, I), 0.9);
}

/* ---------- the kit: collects coloured pieces per material ---------- */
export class Kit {
  constructor(o = {}, d) {
    this.q = o.q ?? 2; this.d = d ?? this.q; // d: detail of the shapes (2 full, 1 lighter, 0 far)
    this.snow = o.snow ?? o.print === 'winter'; this.lit = o.lit ?? lampsLit(o.print); this.print = o.print;
    this.bev = this.d > 1 ? 0.3 : 0.7; this.list = []; this.M = new THREE.Matrix4(); this.R = rng(o.seed ?? 7); this.ao = true;
  }
  // Run fn with everything moved, turned about y and scaled.
  with(p, ry, s, fn) {
    const keep = this.M; this.M = keep.clone().multiply(new THREE.Matrix4().compose(new V(...p), new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), ry), typeof s === 'number' ? new V(s, s, s) : new V(...s)));
    fn(); this.M = keep; return this;
  }
  // Run fn with everything placed by a world matrix.
  on(m, fn) { const keep = this.M; this.M = m; fn(this); this.M = keep; return this; }
  add(mat, g, o = {}) {
    if (this.d < 1 && !this.solid) { g.computeBoundingBox(); const b = g.boundingBox, q = o.s || [1, 1, 1]; if (Math.max((b.max.x - b.min.x) * q[0], (b.max.y - b.min.y) * q[1], (b.max.z - b.min.z) * q[2]) < (this.big ? 1.6 : 0.36)) { g.dispose(); return this; } } // too small to see from afar
    const type = g.type; indexed(g); g.deleteAttribute('uv');
    const P = g.attributes.position, n = P.count, col = new Float32Array(n * 3), tint = new Float32Array(n), fx = new Float32Array(n * 4);
    let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const y = P.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; }
    _c.set(o.c ?? 0xffffff); if (o.g != null) _d.set(o.g);
    const k = 1 + (this.R() - 0.5) * (o.wear ?? 0.14); // no two boards are the same shade
    for (let i = 0; i < n; i++) {
      const t = o.g == null ? 0 : (P.getY(i) - lo) / (hi - lo || 1);
      col[i * 3] = (o.g == null ? _c.r : lerp(_c.r, _d.r, t)) * k; col[i * 3 + 1] = (o.g == null ? _c.g : lerp(_c.g, _d.g, t)) * k; col[i * 3 + 2] = (o.g == null ? _c.b : lerp(_c.b, _d.b, t)) * k;
      tint[i] = o.tint ?? 0;
      if (o.sway) fx[i * 4] = typeof o.sway === 'function' ? o.sway(P.getX(i), P.getY(i), P.getZ(i)) : o.sway;
      if (o.arm) { fx[i * 4 + 1] = o.arm[0]; fx[i * 4 + 2] = o.arm[1]; fx[i * 4 + 3] = o.arm[2]; }
    }
    const m = new THREE.Matrix4(); if (o.m) m.copy(o.m); else m.compose(new V(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new V(...(o.s || [1, 1, 1])));
    m.premultiply(this.M); g.applyMatrix4(m);
    const N = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      const y = P.getY(i), ny = N.getY(i);
      let a = 1;
      if (this.ao && !o.noAo) { if (y < 1.4) a *= 0.7 + 0.3 * clamp(y / 1.4, 0, 1); if (ny < -0.35) a *= 0.72; }
      col[i * 3] *= a; col[i * 3 + 1] *= a; col[i * 3 + 2] *= a;
      if (o.moss && ny > 0.45) { const w = clamp((ny - 0.45) * 2.2, 0, 1) * clamp(hash(P.getX(i), P.getZ(i)) * 1.8, 0, 1); _d.set(C.moss); col[i * 3] = lerp(col[i * 3], _d.r, w); col[i * 3 + 1] = lerp(col[i * 3 + 1], _d.g, w); col[i * 3 + 2] = lerp(col[i * 3 + 2], _d.b, w); }
      if (this.snow && !o.noSnow && (mat === 'matte' || mat === 'lacquer') && ny > 0.6 && !tint[i]) { const w = clamp((ny - 0.6) * 4, 0, 1); _d.set(C.snow); col[i * 3] = lerp(col[i * 3], _d.r, w); col[i * 3 + 1] = lerp(col[i * 3 + 1], _d.g, w); col[i * 3 + 2] = lerp(col[i * 3 + 2], _d.b, w); }
    }
    this.list.push([mat, g, fx, col, tint, OPEN.has(type) && mat === 'cloth' && !this.solid]); return this;
  }
  box(mat, w, h, d, o = {}) { const b = o.b ?? Math.min(0.14, Math.min(w, h, d) * 0.22); return this.add(mat, this.d < 1 || b <= 0 || (o.b == null ? Math.min(w, h, d) < this.bev : Math.min(w, h, d) < this.bev * 0.6) ? new THREE.BoxGeometry(w, h, d) : chamfer(w, h, d, b), o); }
  // Dressed stone: a face and four bevels, 10 triangles. The back is left open; z is out.
  slab(mat, w, h, d, o = {}) {
    if (this.d < 1) return this.box(mat, w, h, d, o);
    const x = w / 2, y = h / 2, z = d / 2, b = o.b ?? Math.min(0.14, Math.min(w, h) * 0.18), P = [], I = [];
    for (const [a, c, e] of [[x, y, -z], [x, y, z - b], [x - b, y - b, z]]) P.push(-a, -c, e, a, -c, e, a, c, e, -a, c, e);
    for (const r of [0, 4]) for (let i = 0; i < 4; i++) { const p = r + i, q = r + (i + 1) % 4; I.push(p, q, q + 4, p, q + 4, p + 4); }
    I.push(8, 9, 10, 8, 10, 11);
    return this.add(mat, creased(geom(P, I), 0.95), o);
  }
  // Square timber from a to b.
  beam(mat, a, b, t, o = {}) {
    const A = new V(...a), B = new V(...b), dir = B.clone().sub(A), L = dir.length(), m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new V(1, 0, 0), dir.normalize()), new V(1, 1, 1));
    return this.box(mat, L, t, o.t2 ?? t, { b: 0, ...o, m });
  }
  cyl(mat, rb, rt, h, seg, o = {}) { seg = Math.max(3, this.d < 1 ? Math.ceil(seg * 0.6) : seg); const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open); return this.add(mat, seg <= 8 && !o.smooth ? creased(g, 0.5) : g, o); }
  lathe(mat, pts, seg, o = {}) { if (this.d < 1) seg = Math.max(4, Math.ceil(seg * 0.6)); const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg); return this.add(mat, creased(g, o.crease ?? 0.7), o); }
  ball(mat, r, o = {}, ws = 10, hs = 8) { if (this.d < 1) { ws = Math.ceil(ws * 0.6); hs = Math.ceil(hs * 0.6); } return this.add(mat, new THREE.SphereGeometry(r, Math.max(4, ws), Math.max(3, hs)), o); }
  poly(mat, type, r, o = {}) { return this.add(mat, type === 8 ? new THREE.OctahedronGeometry(r) : new THREE.TetrahedronGeometry(r), o); }
  tube(mat, pts, r, sides, segs, o = {}) { return this.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), this.d < 1 ? Math.ceil(segs * 0.5) : segs, r, this.d < 1 ? Math.min(4, sides) : sides, false), o); }
  torus(mat, R, r, sides, segs, o = {}) { return this.add(mat, new THREE.TorusGeometry(R, r, this.d < 1 ? 3 : sides, this.d < 1 ? Math.ceil(segs * 0.5) : segs, o.arc ?? TAU), o); }
  disc(mat, r, seg, o = {}) { return this.add(mat, new THREE.CircleGeometry(r, seg), o); }
  // Lumpy rock or leaf clump. soft: round shading for leaves.
  blob(mat, r, seed, det, o = {}) {
    if (this.d < 1) det = Math.max(0, det - 1);
    const g = new THREE.IcosahedronGeometry(r, det), P = g.attributes.position, R = rng(seed), amp = o.amp ?? 0.28;
    const w = Array.from({ length: 5 }, () => [R.range(-1, 1), R.range(-1, 1), R.range(-1, 1), R.range(2, 5), R() * 6]);
    for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).divideScalar(r); let k = 1; for (const q of w) k += Math.sin((_v.x * q[0] + _v.y * q[1] + _v.z * q[2]) * q[3] + q[4]) * amp * 0.4; P.setXYZ(i, _v.x * r * k, _v.y * r * k, _v.z * r * k); }
    if (o.soft) { for (let i = 0; i < P.count; i++) { _n.fromBufferAttribute(P, i).normalize(); g.attributes.normal.setXYZ(i, _n.x, _n.y, _n.z); } return this.add(mat, g, o); }
    return this.add(mat, creased(g, o.crease ?? 0.55), o);
  }
  // Packs all pieces into one geometry. Open cloth gets a second side of its own, so the material can stay one sided.
  build() {
    let n = 0, m = 0, moves = false; for (const [, g, fx, , , two] of this.list) { const k = two ? 2 : 1; n += g.attributes.position.count * k; m += g.index.count * k; if (!moves) moves = fx.some((v) => v !== 0); }
    const P = new Float32Array(n * 3), N = new Int8Array(n * 4), K = new Uint8Array(n * 4), S = new Uint8Array(n * 4), F = moves ? new Float32Array(n * 4) : null, I = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let v = 0, w = 0;
    for (const [mat, g, fx, col, tint, two] of this.list) {
      const p = g.attributes.position.array, q = g.attributes.normal.array, c = g.attributes.position.count, ix = g.index.array, sf = SURF[mat];
      for (let side = 1; side >= (two ? -1 : 1); side -= 2) {
        for (let i = 0; i < c; i++) {
          const a = (v + i) * 4, b = i * 3; P[(v + i) * 3] = p[b]; P[(v + i) * 3 + 1] = p[b + 1]; P[(v + i) * 3 + 2] = p[b + 2];
          for (let j = 0; j < 3; j++) { N[a + j] = Math.round(q[b + j] * 127 * side); K[a + j] = Math.min(255, Math.round(Math.sqrt(Math.max(0, col[b + j])) * 255)); }
          K[a + 3] = tint[i] * 255; for (let j = 0; j < 4; j++) { S[a + j] = sf[j] * 255; if (F) F[a + j] = fx[i * 4 + j]; }
        }
        for (let i = 0; i < ix.length; i += 3) { I[w++] = v + ix[i]; I[w++] = v + ix[i + (side > 0 ? 1 : 2)]; I[w++] = v + ix[i + (side > 0 ? 2 : 1)]; }
        v += c;
      }
      g.dispose();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(K, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(S, 4, true)); if (F) g.setAttribute('aFx', new THREE.BufferAttribute(F, 4));
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); this.list = []; return g;
  }
}
const OPEN = new Set(['PlaneGeometry', 'CircleGeometry', 'ShapeGeometry']);
// Build near and far versions of one model.
function make(fn, o = {}, far = true) {
  const near = new Kit(o); fn(near); const out = { near: near.build() };
  if (far) { const k = new Kit(o, 0); fn(k); out.far = k.build(); }
  return out;
}

/* ---------- shared architecture ---------- */
// Hip roof with a sweeping curve, turned-up corners, rows of barrel tiles, ridges and a timber soffit.
// w, d: half size at the eaves. ridge: half length of the top ridge along x (0 makes a pyramid).
export function roof(k, { w, d, y, h, ridge = 0, lift = h * 0.34, c = C.tile, tile = 0.8, rows = 4, trim = C.vermD, rafters = false, ornament = true, snow = k.snow, hips = false }) {
  if (k.d < 2) { tile *= k.d ? 1.5 : 3; rows = k.d ? Math.max(2, rows - 1) : 2; }
  const top = Math.max(0.02, ridge), amp = k.d ? Math.min(tile * 0.22, 0.45) : 0, step = k.d ? tile * 0.1 : 0;
  const pt = (side, u, t, lay = 0) => {
    const flare = 1 + 0.055 * Math.pow(Math.abs(u), 4) * (1 - t);
    let x, z; if (side === 0) { x = u * lerp(w, top, t); z = d * (1 - t); } else if (side === 2) { x = -u * lerp(w, top, t); z = -d * (1 - t); } else if (side === 1) { x = lerp(w, top, t); z = -u * d * (1 - t); } else { x = -lerp(w, top, t); z = u * d * (1 - t); }
    return [x * flare, y + h * (0.42 * t + 0.58 * t * t * t) + lift * Math.pow(Math.abs(u), 4) * (1 - t) * (1 - t) + lay, z * flare];
  };
  const base = new THREE.Color(c), hex = (m) => _d.copy(base).multiplyScalar(m).getHex();
  const surf = (mat, side, nu, ts, lay, colour, o = {}) => { // grid over one side; ts = [[t, extra height]]
    const P = [], I = [], col = [];
    for (let j = 0; j < ts.length; j++) for (let i = 0; i <= nu; i++) { P.push(...pt(side, i / nu * 2 - 1, ts[j][0], ts[j][1] + lay(i))); }
    for (let j = 0; j + 1 < ts.length; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (o.flip) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, b, a + 1, b + 1); }
    k.add(mat, geom(P, I), { c: colour, ...o, noAo: true, wear: o.wear ?? 0.1 });
    return col;
  };
  for (let side = 0; side < 4; side++) {
    const half = side % 2 ? d : w, n = k.d ? Math.max(3, Math.round(half * 2 / tile)) : 3, nu = k.d ? n * 2 : 6;
    for (let j = 0; j < rows; j++) { // one course of tiles, its lower edge sitting proud of the course below
      const t0 = j / rows, t1 = (j + 1) / rows, ts = [[t0, step], [t1, 0]];
      if (!k.d) { surf('roof', side, nu, ts, () => 0, c); continue; }
      const P = [], I = [], cols = [];
      for (const [t, e] of ts) for (let i = 0; i <= nu; i++) { P.push(...pt(side, i / nu * 2 - 1, t, e + (i % 2 ? amp : 0))); cols.push((i % 2 ? 1.32 : 0.7) * (e ? 1.14 : 0.86)); }
      for (let i = 0; i < nu; i++) { const a = i, b = a + nu + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = geom(P, I); k.add('roof', g, { c, noAo: true, wear: 0.12 });
      const C3 = k.list[k.list.length - 1][3]; for (let i = 0; i < cols.length * 3; i++) C3[i] *= cols[(i / 3) | 0];
    }
    const nu2 = k.d ? Math.max(6, Math.ceil(half / tile) * 2) : 4, th = Math.max(0.12, tile * 0.34);
    surf('matte', side, nu2, [[0, -th], [0.3, -th], [0.62, -th * 0.6]], () => 0, C.woodD, { flip: true, noSnow: true }); // soffit
    surf('lacquer', side, nu2, [[0, -th], [0, step + 0.02]], () => 0, trim, { noSnow: true }); // eave board
    if (k.d && ornament) { // round tile ends along the eave
      const r = Math.min(tile * 0.23, 0.4);
      for (let i = 0; i < n; i++) { const u = (i * 2 + 1) / (n * 2) * 2 - 1, p = pt(side, u, 0, step + amp * 0.5), ry = [0, Math.PI / 2, Math.PI, -Math.PI / 2][side]; const q = pt(side, u, 0.02, 0), out = new V(p[0] - q[0], 0, p[2] - q[2]).normalize().multiplyScalar(0.06); k.add('roof', new THREE.CircleGeometry(r, k.big ? 3 : 5), { c: hex(1.7), p: [p[0] + out.x, p[1], p[2] + out.z], r: [0, ry, 0], noAo: true }); }
    }
    if (rafters && k.d > 1) { const n2 = Math.round(half * 2 / (tile * 1.6)); for (let i = 1; i < n2; i++) { const u = i / n2 * 2 - 1; k.beam('matte', pt(side, u, 0.02, -th * 1.35), pt(side, u * 0.97, 0.34, -th * 1.35), th * 0.55, { c: C.woodL, noSnow: true }); } }
    if (snow) surf('matte', side, k.d ? 8 : 3, [[0.1, amp * 1.15], [0.16, amp + tile * 0.24], [0.5, amp + tile * 0.26], [1, amp + tile * 0.2]], (i) => (i % 2 ? 0.02 : 0), C.snow, { wear: 0.02 });
  }
  if (!k.d) return;
  const rr = k.big ? Math.min(tile * 0.24, 0.45) : Math.min(tile * 0.19, 0.24), sides = k.d > 1 && !hips ? 5 : 4;
  for (const [side, u] of [[0, 1], [0, -1], [2, 1], [2, -1]]) { // hip ridges, ending in an upturned tip
    const line = (hips ? [0, 0.2, 0.6, 1] : [0, 0.14, 0.4, 0.7, 1]).map((t) => pt(side, u, t, rr * 0.75 + amp * 0.4));
    k.tube('roof', line, rr, sides, k.d > 1 && !hips ? 6 : 3, { c: hex(0.72), noAo: true });
    if (ornament || hips) { const [a, b] = line; const out = [a[0] + (a[0] - b[0]) * 0.14, a[1] + rr * 2.0, a[2] + (a[2] - b[2]) * 0.14]; k.beam('gold', a, out, rr * 1.15, { c: C.gold, noAo: true }); }
  }
  if (ridge > 0.2) {
    const ry = y + h;
    k.box('roof', ridge * 2 + rr * 2, rr * 2.4, rr * 2.2, { c: hex(0.8), p: [0, ry + rr * 0.8, 0], noAo: true });
    k.cyl('roof', rr * 1.1, rr * 1.1, ridge * 2 + rr * 2.6, sides + 2, { c: hex(1.25), p: [0, ry + rr * 2.3, 0], r: [0, 0, Math.PI / 2], noAo: true });
    if (ornament) for (const s of [-1, 1]) { // demon tile and a golden fish tail
      k.box('roof', rr * 1.5, rr * 4.0, rr * 3.4, { c: hex(0.65), p: [s * (ridge + rr * 1.6), ry + rr * 1.5, 0], noAo: true });
      k.tube('gold', [[s * ridge, ry + rr * 3, 0], [s * (ridge - rr * 0.8), ry + rr * 5, 0], [s * (ridge + rr * 1.1), ry + rr * 6.4, 0]], rr * 0.6, 5, 6, { c: C.gold, noAo: true });
    }
  } else if (ornament) k.ball('gold', rr * 2.2, { c: C.gold, p: [0, y + h + rr, 0], s: [1, 1.3, 1], noAo: true }, 7, 5);
}

// Sliding paper screen in the xy plane, centred on p, facing +z: glowing paper, timber frame and lattice.
export function shoji(k, w, h, p, { cols = 3, rows = 4, frame = C.woodD, ry = 0 } = {}) {
  k.with(p, ry, 1, () => {
    k.add('glow', new THREE.PlaneGeometry(w, h), { c: k.lit ? C.paperLit : C.paper, g: k.lit ? 0xffe2a0 : 0xffefd0, noAo: true, wear: 0.05 });
    const t = Math.min(w, h) * 0.065, bar = (bw, bh, x, y, z = 0.05) => k.add('matte', new THREE.PlaneGeometry(bw, bh), { c: frame, p: [x, y, z], noSnow: true, noAo: true });
    bar(w + t * 2, t * 1.6, 0, h / 2); bar(w + t * 2, t * 2, 0, -h / 2); for (const q of [-1, 0, 1]) bar(t * (q ? 1.5 : 1), h, q * w / 2, 0, 0.065);
    if (k.d) { for (let i = 1; i < cols * 2; i++) if (i !== cols) bar(t * 0.4, h, (i / (cols * 2) - 0.5) * w, 0, 0.075); for (let j = 1; j < rows; j++) bar(w, t * 0.4, 0, (j / rows - 0.5) * h, 0.075); }
  });
}
// Hanging paper lantern with black caps; y is its middle.
export function paperLamp(k, x, y, z, r, c = C.verm, mat = 'glow') {
  const prof = [], n = k.d > 1 && !k.big ? 6 : 4;
  for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI * (0.12 + t * 0.76); prof.push([Math.sin(a) * r * (i % 2 ? 1.04 : 0.97), (t - 0.5) * r * 2.4]); }
  k.lathe(mat, prof, k.d > 1 && !k.big ? 9 : 6, { c, p: [x, y, z], noAo: true, crease: 1.2 });
  for (const s of [-1, 1]) k.cyl('lacquer', r * 0.5, r * 0.5, r * 0.28, 6, { c: C.black, p: [x, y + s * r * 1.24, z] });
  if (k.d > 1) k.cyl('cloth', r * 0.04, r * 0.2, r * 0.8, 5, { c: C.gold, p: [x, y - r * 1.75, z], sway: 0.06 });
}
// Cloth hanging from its top edge in the xy plane (noren, pennant); sways more lower down.
function drape(k, w, h, p, o = {}) {
  const g = new THREE.PlaneGeometry(w, h, o.sx ?? 2, k.d ? o.sy ?? 3 : 1); g.translate(0, -h / 2, 0);
  k.add('cloth', g, { ...o, p, noAo: true, sway: (x, y) => (-y / h) * (o.amp ?? 0.14) });
}
// A plant in a glazed pot.
function pot(k, x, y, z, s = 1, flower = 0) {
  k.lathe('lacquer', [[0.01, 0], [0.26, 0], [0.4, 0.32], [0.34, 0.54], [0.42, 0.6], [0.3, 0.6]], 8, { c: [C.indigo, 0x7a3b2e, 0x2f6a66][Math.abs(Math.round(x * 3)) % 3], p: [x, y, z], s: [s, s, s] });
  k.blob('matte', 0.42 * s, 3 + Math.round(x), 1, { c: C.leaf, g: C.leafL, p: [x, y + 0.82 * s, z], soft: true, amp: 0.45 });
  if (flower && k.d > 1) for (let i = 0; i < 5; i++) k.poly('matte', 8, 0.1 * s, { c: flower, p: [x + Math.cos(i * 1.26) * 0.34 * s, y + (0.9 + (i % 2) * 0.22) * s, z + Math.sin(i * 1.26) * 0.34 * s] });
}
// Low-walled block of dressed stones.
export function stoneBase(k, w, h, d, y, c = C.stone, per = 1.6) {
  if (!k.d) return k.box('matte', w, h, d, { c, p: [0, y, 0] });
  k.box('matte', w - 0.2, h - 0.08, d - 0.2, { c: C.stoneD, p: [0, y - 0.04, 0], b: 0 });
  for (const [len, half, ry] of [[w, d / 2, 0], [w, d / 2, Math.PI], [d, w / 2, Math.PI / 2], [d, w / 2, -Math.PI / 2]]) {
    const n = Math.max(1, Math.round(len / per)), cell = len / n;
    k.with([0, y, 0], ry, 1, () => { for (let i = 0; i < n; i++) k.slab('matte', cell - 0.07, h, 0.42, { c, p: [-len / 2 + (i + 0.5) * cell, 0, half - 0.19 + (k.R() - 0.5) * 0.04], b: Math.min(0.12, h * 0.2), wear: 0.3, moss: true }); });
  }
}

/* ---------- roadside models ---------- */
function toriiBuild(k, w, h, colour) {
  const big = k.d > 1;
  for (const s of [-1, 1]) {
    k.cyl('lacquer', 0.9, 0.72, h + 3, big ? 16 : 10, { c: colour, p: [s * w, h / 2 - 1.5, 0], smooth: true });
    k.cyl('lacquer', 1.08, 1.0, 2.0, big ? 16 : 10, { c: C.black, p: [s * w, -0.2, 0], smooth: true });
    k.lathe('matte', [[1.75, -1.2], [1.75, -0.35], [1.45, -0.05], [1.0, 0.1]], 8, { c: C.stone, p: [s * w, 0.1, 0], moss: true });
    k.torus('gold', 1.04, 0.11, 6, big ? 16 : 8, { c: C.gold, p: [s * w, 0.86, 0], r: [Math.PI / 2, 0, 0] });
    k.cyl('lacquer', 1.0, 0.88, 0.55, 12, { c: C.black, p: [s * w, h - 0.1, 0] });
    for (const t of [-1, 1]) k.box('lacquer', 0.34, 1.0, 1.3, { c: C.black, p: [s * w + t * 0.9, h - 2.8, 0] }); // wedges
  }
  k.box('lacquer', w * 2 + 3.6, 1.0, 0.82, { c: colour, p: [0, h - 2.8, 0] });
  const n = big ? 16 : 8, curve = (ext, dy, hh, hd) => (u) => { const t = u * 2 - 1; return [t * (w + ext), h + dy + Math.pow(Math.abs(t), 2.6) * 1.55, hh * (1 + Math.pow(Math.abs(t), 6) * 0.18), hd]; };
  k.add('lacquer', sweep(n, curve(3.6, 0.15, 0.55, 0.62)), { c: colour });
  k.add('lacquer', sweep(n, curve(4.5, 1.12, 0.42, 0.95)), { c: C.black, noSnow: true });
  k.add('roof', sweep(n, curve(4.75, 1.6, 0.13, 1.14)), { c: C.tile });
  for (const s of [-1, 1]) k.box('gold', 0.2, 1.0, 2.1, { c: C.gold, p: [s * (w + 4.5), h + 2.67, 0] });
  if (k.snow) k.add('matte', sweep(n, curve(4.6, 1.88, 0.2, 1.02)), { c: C.snow, wear: 0.02 });
  // name board in a gold frame
  k.box('gold', 2.3, 2.75, 0.5, { c: C.gold, p: [0, h - 1.15, 0] });
  k.box('lacquer', 1.8, 2.25, 0.62, { c: C.black, p: [0, h - 1.15, 0] });
  for (const z of [-0.34, 0.34]) for (const [bw, bh, x, y] of [[1.0, 0.16, 0, 0.6], [0.16, 0.9, 0, 0.2], [0.8, 0.14, 0, 0.05], [0.14, 0.7, -0.35, -0.55], [0.14, 0.7, 0.35, -0.55], [0.9, 0.14, 0, -0.45]]) k.box('gold', bw, bh, 0.05, { c: C.gold, p: [x, h - 1.15 + y, z], b: 0 });
  // sacred straw rope with paper streamers, sagging under the board
  const sag = (u) => [(u * 2 - 1) * (w - 0.7), h - 3.5 - (1 - Math.pow(u * 2 - 1, 2)) * Math.min(1.1, w * 0.08), 0.5];
  if (k.d) {
    k.tube('matte', [0, 0.25, 0.5, 0.75, 1].map(sag), 0.24, 6, big ? 20 : 10, { c: C.straw });
    for (let i = 1; i < 8; i++) { const [x, y, z] = sag(i / 8); for (let j = 0; j < 3; j++) k.add('cloth', new THREE.PlaneGeometry(0.42, 0.45), { c: C.white, p: [x + (j % 2) * 0.24, y - 0.35 - j * 0.38, z + 0.05], sway: 0.03 + j * 0.03, noAo: true }); }
  }
}

function lanternBuild(k) {
  const S = C.stone, hex = k.d > 1 ? 6 : 5;
  k.lathe('matte', [[0.001, -0.2], [0.82, -0.2], [0.82, 0.14], [0.62, 0.34], [0.4, 0.42]], hex, { c: C.stoneD, moss: true, crease: 0.4 });
  k.lathe('matte', [[0.34, 0.4], [0.24, 0.62], [0.2, 1.12], [0.29, 1.2], [0.29, 1.34], [0.2, 1.42], [0.23, 1.86]], 8, { c: S, moss: true, crease: 0.4 });
  k.lathe('matte', [[0.22, 1.84], [0.6, 2.02], [0.66, 2.2], [0.001, 2.2]], hex, { c: S, moss: true, crease: 0.4 });
  k.cyl('glow', 0.34, 0.34, 0.56, hex, { c: k.lit ? 0xffb046 : 0xffc878, p: [0, 2.48, 0], noAo: true });
  for (let i = 0; i < hex; i++) { const a = i / hex * TAU; k.box('matte', 0.1, 0.6, 0.1, { c: S, p: [Math.sin(a) * 0.39, 2.48, Math.cos(a) * 0.39], r: [0, a, 0] }); }
  k.lathe('matte', [[0.001, 2.74], [0.58, 2.76], [1.04, 2.86], [1.08, 3.02], [0.72, 3.06], [0.34, 3.3], [0.14, 3.42]], hex, { c: C.stoneD, moss: true, crease: 0.45 });
  if (k.snow) k.lathe('matte', [[0.001, 3.5], [0.3, 3.44], [0.74, 3.16], [1.0, 3.08], [1.02, 3.0]], hex, { c: C.snow, noAo: true });
  k.lathe('matte', [[0.1, 3.4], [0.22, 3.52], [0.2, 3.66], [0.001, 3.84]], 8, { c: S });
}

function chochinBuild(k) {
  k.lathe('matte', [[0.001, -0.3], [0.5, -0.3], [0.5, 0.1], [0.3, 0.32], [0.12, 0.36]], 6, { c: C.stone, moss: true });
  k.tube('lacquer', [[0, -0.3, 0], [0, 2.4, 0], [0.02, 4.2, 0], [-0.22, 4.95, 0], [-0.72, 5.12, 0], [-1.15, 4.92, 0]], 0.1, k.d > 1 ? 7 : 5, 16, { c: C.black });
  k.tube('gold', [[0, 3.95, 0], [-0.25, 4.45, 0], [-0.6, 4.62, 0]], 0.045, 4, 6, { c: C.gold });
  k.ball('gold', 0.16, { c: C.gold, p: [0, 4.25, 0] }, 7, 5);
  k.cyl('matte', 0.025, 0.025, 0.36, 4, { c: C.black, p: [-1.15, 4.74, 0] });
  paperLamp(k, -1.15, 3.75, 0, 0.6, k.lit ? 0xff6a30 : 0xf0552c);
  if (k.d) { const prof = [[0.63, -0.16], [0.645, 0], [0.63, 0.16]]; k.lathe('glow', prof, k.d > 1 ? 10 : 6, { c: 0xffd27a, p: [-1.15, 3.75, 0], noAo: true }); }
}

// Posts at the back, striped awning that takes the instance colour, goods on the counter.
function stallBuild(k) {
  k.box('matte', 4.2, 0.9, 1.7, { c: C.wood, p: [0, 0.55, 0] });
  k.box('matte', 4.5, 0.18, 2.0, { c: C.woodL, p: [0, 1.09, 0] });
  if (k.d) for (let i = 0; i < 6; i++) k.box('matte', 0.6, 0.82, 0.08, { c: i % 2 ? C.woodL : C.wood, p: [-1.75 + i * 0.7, 0.55, 0.88] });
  for (const x of [-2.05, 2.05]) for (const z of [-0.9, 0.9]) k.box('matte', 0.18, z < 0 ? 3.75 : 3.0, 0.18, { c: C.woodD, p: [x, z < 0 ? 1.85 : 1.5, z], b: 0.04 });
  const stripes = k.d > 1 ? 10 : k.d ? 6 : 2, sw = 5 / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = -2.5 + (i + 0.5) * sw, on = i % 2 === 0, col = on ? { c: C.verm, tint: 1 } : { c: C.white };
    const g = new THREE.PlaneGeometry(sw, 2.45, 1, k.d ? 4 : 1); g.rotateX(-Math.PI / 2);
    const P = g.attributes.position; for (let j = 0; j < P.count; j++) { const t = P.getZ(j) / 2.45 + 0.5; P.setY(j, 3.85 - t * 0.85 + Math.sin(t * Math.PI) * 0.14); P.setZ(j, P.getZ(j) + 0.12); } g.computeVertexNormals();
    k.add('cloth', g, { ...col, noAo: true });
    if (k.d) { const v = new THREE.CircleGeometry(sw / 2, 6, Math.PI, Math.PI); k.add('cloth', v, { ...col, p: [x, 2.78, 1.35], s: [1, 0.9, 1], sway: 0.03, noAo: true }); k.add('cloth', new THREE.PlaneGeometry(sw, 0.24), { ...col, p: [x, 2.9, 1.35], noAo: true }); }
    g.translate(x, 0, 0);
    if (k.snow) k.box('matte', sw, 0.16, 1.6, { c: C.snow, p: [x, 3.6, -0.12], r: [0.33, 0, 0], b: 0.06 });
  }
  k.beam('matte', [-2.5, 3.83, -1.08], [2.5, 3.83, -1.08], 0.12, { c: C.woodD });
  drape(k, 4.0, 1.7, [0, 3.45, -0.93], { c: C.indigo, sx: 8, amp: 0.05 });
  k.disc('cloth', 0.5, 12, { c: C.white, p: [0, 2.65, -0.86] }); k.disc('cloth', 0.26, 10, { c: C.verm, p: [0, 2.65, -0.84] });
  if (!k.d) return;
  const fruit = [C.gold, C.verm, C.sakura];
  for (let i = -1; i <= 1; i++) { k.box('matte', 1.05, 0.2, 0.85, { c: C.woodD, p: [i * 1.3, 1.28, 0.2] }); for (let j = 0; j < (k.d > 1 ? 6 : 3); j++) k.ball('lacquer', 0.17, { c: fruit[i + 1], p: [i * 1.3 - 0.3 + (j % 3) * 0.3 + (j > 2 ? 0.13 : 0), 1.48 + (j > 2 ? 0.02 : 0), 0.04 + Math.floor(j / 3) * 0.32] }, 6, 4); }
  for (const x of [-1.75, 1.75]) paperLamp(k, x, 2.35, 1.2, 0.26, k.lit ? 0xffb050 : 0xffd080);
}

function terraceBuild(k) {
  const seg = k.d > 1 ? 24 : k.d ? 18 : 12;
  [[9, 0], [6.4, 1.5], [3.8, 3]].forEach(([r, y], i) => {
    const g = new THREE.CylinderGeometry(r * 0.95, r, 1.5, seg, 1, true), P = g.attributes.position;
    for (let j = 0; j < P.count; j++) { const a = Math.atan2(P.getZ(j), P.getX(j)), f = 1 + 0.035 * Math.sin(a * 5 + i * 2) + 0.02 * Math.sin(a * 11 + i); P.setX(j, P.getX(j) * f); P.setZ(j, P.getZ(j) * f * 0.8); }
    k.add('matte', creased(g, 0.8), { c: C.stoneD, g: C.stone, p: [0, y + 0.55, 0], moss: true, wear: 0.05 });
    if (k.d > 1) for (let j = 0; j < 18; j++) { const a = j / 18 * TAU + i, f = 1 + 0.035 * Math.sin(a * 5 + i * 2); k.slab('matte', 1.2, 0.55, 0.32, { c: C.stoneL, p: [Math.cos(a) * r * 0.975 * f, y + 0.35 + (j % 2) * 0.55, Math.sin(a) * r * 0.975 * f * 0.8], r: [0, Math.atan2(Math.cos(a) * 0.8, Math.sin(a)), 0], wear: 0.35, moss: true }); }
    for (let row = 0; row < (i === 2 ? 1 : 2); row++) { // rounded tea hedges
      const rr = r - 0.75 - row * 1.15, hg = new THREE.TorusGeometry(rr, 0.52, k.d > 1 ? 5 : 4, seg + 6), Q = hg.attributes.position;
      for (let j = 0; j < Q.count; j++) { const a = Math.atan2(Q.getY(j), Q.getX(j)), f = 1 + 0.35 * Math.abs(Math.sin(a * rr * 1.7)); const cx = Math.cos(a) * rr, cy = Math.sin(a) * rr; Q.setXYZ(j, cx + (Q.getX(j) - cx) * f, cy + (Q.getY(j) - cy) * f, Q.getZ(j) * f); }
      hg.rotateX(-Math.PI / 2); hg.computeVertexNormals();
      k.add('matte', hg, { c: C.leaf, g: C.leafL, p: [0, y + 1.5, 0], s: [1, 1, 0.8] });
    }
    k.disc('matte', r * 0.95, seg, { c: 0x8a9a4a, p: [0, y + 1.31, 0], r: [-Math.PI / 2, 0, 0], s: [1, 0.8, 1] });
  });
  k.blob('matte', 1.5, 8, 1, { c: C.leaf, g: C.leafL, p: [0, 4.75, 0], s: [1.3, 0.75, 1.1], soft: true });
}

// Wheel in the xy plane, axle along z, centred on the origin.
function wheelBuild(k, r, n) {
  const seg = k.d > 1 ? Math.round(24 + r) : k.d ? 24 : 14;
  for (const z of [-r * 0.14, r * 0.14]) {
    k.torus('matte', r, r * 0.05, 4, seg, { c: C.wood, p: [0, 0, z] });
    k.torus('matte', r * 0.82, r * 0.028, 3, seg, { c: C.woodL, p: [0, 0, z] });
    k.torus('gold', r * 0.3, r * 0.028, 3, 12, { c: C.gold, p: [0, 0, z * 1.05] });
    for (let i = 0; i < n; i++) { const a = i / n * TAU; k.beam('lacquer', [0, 0, z], [Math.cos(a) * r, Math.sin(a) * r, z], r * 0.055, { t2: r * 0.035, c: C.verm }); }
  }
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * TAU, c = Math.cos(a), s = Math.sin(a);
    k.box('matte', r * 0.24, r * 0.05, r * 0.42, { c: i % 2 ? 0xe0ac72 : C.woodL, p: [c * r * 1.07, s * r * 1.07, 0], r: [0, 0, a], wear: 0.3 });
    if (k.d) k.box('matte', r * 0.05, r * 0.16, r * 0.38, { c: C.wood, p: [c * r * 1.17 - s * r * 0.02, s * r * 1.17 + c * r * 0.02, 0], r: [0, 0, a] });
  }
  k.cyl('lacquer', r * 0.13, r * 0.13, r * 0.44, 12, { c: C.black, r: [Math.PI / 2, 0, 0], smooth: true });
  k.cyl('gold', r * 0.06, r * 0.06, r * 0.52, 8, { c: C.gold, r: [Math.PI / 2, 0, 0] });
}

// Small timber house body: plaster walls, posts and rails. Origin at the floor.
function walls(k, w, h, d, y, beam = C.woodD) {
  k.box('matte', w, h, d, { c: C.plaster, p: [0, y + h / 2, 0], wear: 0.04 });
  const nx = Math.max(2, Math.round(w / 1.75)), nz = Math.max(2, Math.round(d / 2.4));
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) k.box('matte', 0.24, h, 0.2, { c: beam, p: [-w / 2 + i / nx * w, y + h / 2, s * d / 2], b: 0 });
  for (let i = 1; i < nz; i++) for (const s of [-1, 1]) k.box('matte', 0.2, h, 0.24, { c: beam, p: [s * w / 2, y + h / 2, -d / 2 + i / nz * d], b: 0 });
  for (const t of [0.1, h - 0.16]) k.box('matte', w + 0.34, 0.24, d + 0.34, { c: beam, p: [0, y + t, 0], b: k.d > 1 ? 0.05 : 0 });
}

function houseBuild(k) {
  stoneBase(k, 8, 0.8, 6, 0, C.stone, 2.8);
  k.with([0, 0, -0.35], 0, 1, () => walls(k, 7, 3.0, 4.6, 0.4));
  k.box('matte', 7.4, 0.2, 1.25, { c: C.woodL, p: [0, 0.5, 2.45] }); // verandah
  k.box('matte', 2.2, 0.3, 0.7, { c: C.stoneL, p: [0, 0.14, 3.35] });
  const z = 1.98;
  shoji(k, 2.5, 2.1, [0, 1.75, z]);
  for (const x of [-2.55, 2.55]) shoji(k, 1.25, 1.2, [x, 1.95, z], { cols: 2, rows: 3 });
  for (const s of [-1, 1]) shoji(k, 1.6, 1.2, [s * 3.56, 1.95, -0.35], { cols: 2, rows: 3, ry: s * Math.PI / 2 });
  shoji(k, 2.4, 1.2, [0, 1.95, -2.68], { cols: 2, rows: 3, ry: Math.PI });
  for (let i = 0; i < 3; i++) drape(k, 0.82, 1.05, [-0.86 + i * 0.86, 3.0, z + 0.2], { c: C.indigo, amp: 0.1 });
  if (k.d) { k.disc('cloth', 0.24, 10, { c: C.white, p: [0, 2.58, z + 0.24] }); k.beam('matte', [-1.45, 3.04, z + 0.18], [1.45, 3.04, z + 0.18], 0.09, { c: C.woodL }); }
  for (const x of [-1.75, 1.75]) paperLamp(k, x, 2.55, 2.6, 0.3, k.lit ? 0xff8a3a : 0xf4603a);
  if (k.d) { pot(k, -3.35, 0.6, 2.65, 0.95, C.sakura); pot(k, 3.3, 0.6, 2.65, 0.8); }
  if (k.d > 1) for (const x of [-3.62, 3.62]) k.box('matte', 0.2, 2.9, 0.2, { c: C.woodD, p: [x, 2.0, 2.95], b: 0.04 });
  roof(k, { w: 5.0, d: 3.9, y: 3.45, h: 2.75, ridge: 2.35, c: C.tileBrown, tile: 1.55, rows: 3, trim: C.woodD });
}

function pagodaBuild(k) {
  stoneBase(k, 9, 0.9, 9, 0.05, C.stone, 2.25);
  k.box('matte', 8.2, 0.35, 8.2, { c: C.stoneL, p: [0, 0.65, 0] });
  for (let i = 0; i < 3; i++) k.box('matte', 2.2, 0.22, 0.55, { c: C.stoneL, p: [0, 0.11 + i * 0.22, 5.5 - i * 0.45] });
  let y = 0.8;
  for (let i = 0; i < 5; i++) {
    const w = 2.9 - i * 0.34;
    k.box('matte', w * 2, 2.55, w * 2, { c: C.plaster, p: [0, y + 1.27, 0], wear: 0.04 });
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [-0.34, 1], [0.34, 1], [-0.34, -1], [0.34, -1], [1, -0.34], [1, 0.34], [-1, -0.34], [-1, 0.34]]) k.cyl('lacquer', 0.17, 0.17, 2.55, 5, { c: C.verm, p: [a * w, y + 1.27, b * w], open: true });
    for (const t of [0.12, 2.25]) k.box('lacquer', w * 2 + 0.4, 0.22, w * 2 + 0.4, { c: C.verm, p: [0, y + t, 0] });
    for (let s = 0; s < 4; s++) k.with([0, y, 0], s * Math.PI / 2, 1, () => {
      if (s === 0 || k.lit) shoji(k, w * 0.56, 1.45, [0, 1.15, w + 0.04], { cols: 1, rows: 3 });
      else { k.box('matte', w * 0.56, 1.45, 0.1, { c: C.woodD, p: [0, 1.15, w + 0.02] }); k.box('matte', 0.07, 1.45, 0.06, { c: C.gold, p: [0, 1.15, w + 0.09], b: 0 }); }
      if (i > 0 && k.d > 1) { k.box('lacquer', w * 2 + 0.95, 0.11, 0.11, { c: C.verm, p: [0, 0.82, w + 0.5], b: 0 }); for (const j of [-0.5, 0, 0.5]) k.add('lacquer', new THREE.PlaneGeometry(0.11, 0.66), { c: C.verm, p: [j * (w * 2 + 0.9), 0.52, w + 0.53] }); }
    });
    if (i > 0) k.box('matte', w * 2 + 1.1, 0.14, w * 2 + 1.1, { c: C.woodD, p: [0, y + 0.16, 0], b: 0 });
    const e = w + 2.0 - i * 0.05;
    roof(k, { w: e, d: e, y: y + 2.62, h: i === 4 ? 2.5 : 1.55, lift: 0.75, c: C.tile, tile: i === 4 ? 1.0 : 1.5, rows: 2, ornament: i === 4, hips: true });
    if (k.d > 1 && i === 4) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.cyl('gold', 0.16, 0.08, 0.3, 6, { c: C.gold, p: [a * e * 0.98, y + 2.95, b * e * 0.98] });
    y += 3.4;
  }
  y += 1.0;
  k.cyl('gold', 0.14, 0.08, 5.2, 7, { c: C.gold, p: [0, y + 2.4, 0] });
  k.box('gold', 0.9, 0.5, 0.9, { c: C.gold, p: [0, y + 0.3, 0] });
  for (let i = 0; i < 5; i++) k.torus('gold', 0.52 - i * 0.05, 0.11, 4, k.d > 1 ? 9 : 7, { c: C.gold, p: [0, y + 1.1 + i * 0.6, 0], r: [Math.PI / 2, 0, 0] });
  k.ball('gold', 0.3, { c: C.gold, p: [0, y + 4.5, 0], s: [1, 1.4, 1] }, 8, 6);
}

function millBuild(k) {
  k.with([-1.4, 0, -3.6], 0, 1, () => {
    stoneBase(k, 5.6, 0.9, 5.2, 0, C.stone, 1.9);
    walls(k, 5, 3.3, 4.6, 0.4);
    shoji(k, 1.7, 1.8, [-1.1, 1.7, 2.34], { cols: 2 });
    shoji(k, 1.5, 1.1, [-2.56, 2.2, 0], { cols: 2, rows: 3, ry: -Math.PI / 2 });
    roof(k, { w: 3.6, d: 3.3, y: 3.75, h: 2.3, ridge: 1.3, c: C.tileBrown, tile: 0.85, rows: 3, trim: C.woodD });
    if (k.d) { pot(k, -2.4, 0.45, 2.75, 0.8, C.sakura); for (const [x, z] of [[0.6, 2.9], [1.3, 2.75]]) k.lathe('matte', [[0.01, 0], [0.34, 0], [0.42, 0.42], [0.3, 0.82], [0.01, 0.84]], 8, { c: C.straw, p: [x, 0.42, z] }); }
  });
  k.with([1.4, 3.6, 0.4], 0, 1, () => wheelBuild(k, 4.0, 10));
  k.box('lacquer', 8, 0.3, 2.6, { c: C.water, p: [1.4, -0.05, 0.4], b: 0.05, noSnow: true });
  for (const z of [-1.0, 1.8]) { stoneBase(k.with([1.4, 0, z], 0, 1, () => {}), 0, 0, 0, 0); k.box('matte', 8.4, 0.55, 0.45, { c: C.stone, p: [1.4, 0.1, z], moss: true }); }
  for (const z of [-0.45, 1.25]) { k.box('matte', 0.3, 3.9, 0.3, { c: C.woodD, p: [1.4, 1.8, z] }); k.beam('matte', [0.2, 0, z], [1.4, 2.6, z], 0.18, { c: C.woodD }); k.beam('matte', [2.6, 0, z], [1.4, 2.6, z], 0.18, { c: C.woodD }); }
  k.beam('matte', [-3.6, 8.1, -0.5], [1.3, 8.1, -0.5], 0.22, { c: C.wood, t2: 0.7 }); // sluice feeding the wheel
  k.beam('lacquer', [-3.6, 8.28, -0.5], [1.3, 8.28, -0.5], 0.14, { c: C.water, t2: 0.45 });
  k.box('matte', 0.24, 8.1, 0.24, { c: C.woodD, p: [-3.4, 4.0, -0.5] });
}

// Bronze temple bell with bands and rows of studs; y is its mouth.
function bell(k, y, s) {
  k.lathe('gold', [[1.75, 0], [1.98, 0.08], [1.82, 0.5], [1.66, 1.6], [1.56, 2.9], [1.34, 3.5], [0.9, 3.85], [0.3, 4.0], [0.001, 4.02]], k.d > 1 ? 20 : 10, { c: C.bronze, p: [0, y, 0], s: [s, s, s], crease: 0.9, noAo: true });
  for (const [h, r] of [[0.62, 1.82], [1.6, 1.68], [2.65, 1.6]]) k.torus('gold', r * s, 0.07 * s, 4, k.d > 1 ? 20 : 10, { c: C.gold, p: [0, y + h * s, 0], r: [Math.PI / 2, 0, 0] });
  if (k.d > 1) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; for (const h of [2.95, 3.3]) k.poly('gold', 8, 0.11 * s, { c: C.gold, p: [Math.cos(a) * (h > 3 ? 1.42 : 1.56) * s, y + h * s, Math.sin(a) * (h > 3 ? 1.42 : 1.56) * s] }); }
  k.torus('gold', 0.45 * s, 0.14 * s, 5, 12, { c: C.bronze, p: [0, y + 4.3 * s, 0] });
}

function belfryBuild(k) {
  stoneBase(k, 8, 2.0, 8, 1.0, C.stone, 2);
  k.box('matte', 8.4, 0.4, 8.4, { c: C.stoneL, p: [0, 2.2, 0] });
  for (let i = 0; i < 5; i++) k.box('matte', 2.4, 0.45 * (i + 1), 0.5, { c: C.stoneL, p: [0, 0.225 * (i + 1), 6.3 - i * 0.48] });
  const lean = (x, z, y) => [x * (3.0 - y * 0.028), y, z * (3.0 - y * 0.028)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.tube('lacquer', [lean(x, z, 2.3), lean(x, z, 11), lean(x, z, 19.8)], 0.44, k.d > 1 ? 8 : 5, 3, { c: C.verm });
    k.cyl('matte', 0.85, 0.65, 0.5, 8, { c: C.stoneD, p: [x * 2.93, 2.6, z * 2.93] });
    k.cyl('gold', 0.52, 0.52, 0.4, 8, { c: C.gold, p: lean(x, z, 3.3) });
  }
  for (let s = 0; s < 4; s++) k.with([0, 0, 0], s * Math.PI / 2, 1, () => {
    for (const y of [5.2, 10.8]) { const e = 3.0 - y * 0.028; k.box('lacquer', e * 2 + 1.1, 0.42, 0.3, { c: C.verm, p: [0, y, e] }); }
    const e = 3.0 - 13.6 * 0.028;
    k.box('lacquer', 7.0, 0.16, 0.16, { c: C.verm, p: [0, 14.0, 3.25] });
    if (k.d) for (let j = 0; j <= 6; j++) k.box('lacquer', 0.14, 1.0, 0.14, { c: C.verm, p: [(j / 6 - 0.5) * 6.8, 13.5, 3.25], b: 0 });
    k.box('lacquer', e * 2 + 1.2, 0.5, 0.4, { c: C.verm, p: [0, 18.9, 2.45] });
  });
  k.box('matte', 6.9, 0.45, 6.9, { c: C.wood, p: [0, 12.9, 0] });
  roof(k, { w: 4.9, d: 4.9, y: 10.9, h: 1.35, lift: 0.8, tile: 0.95, rows: 2, ornament: false });
  bell(k, 14.4, 1);
  k.beam('lacquer', [-2.6, 19.0, 0], [2.6, 19.0, 0], 0.45, { c: C.black });
  k.cyl('matte', 0.3, 0.3, 3.4, 8, { c: C.woodL, p: [0, 15.6, 3.2], r: [Math.PI / 2 - 0.05, 0, 0], smooth: true });
  for (const z of [2.2, 4.3]) k.beam('matte', [0, 15.6, z], [0, 19.0, 2.4], 0.09, { c: C.straw });
  roof(k, { w: 5.4, d: 5.4, y: 19.6, h: 4.0, lift: 1.2, ridge: 1.2, tile: 0.95, rows: 3, rafters: true });
}

function stairsBuild(k) {
  for (let i = 0; i < 9; i++) { // stone flight
    k.box('matte', 3.4, 0.55 * (i + 1), 1.02, { c: i % 2 ? C.stone : C.stoneL, p: [0, 0.275 * (i + 1), 8 - i], wear: 0.2, moss: i < 3 });
    if (k.d) for (const x of [-2.0, 2.0]) k.box('matte', 0.6, 0.55 * (i + 1) + 0.3, 1.0, { c: C.stoneD, p: [x, 0.275 * (i + 1) + 0.15, 8 - i], moss: true });
  }
  stoneBase(k.with([0, 0, 0], 0, 1, () => {}), 0.3, 0.3, 0.3, -1);
  k.with([0, 0, -3], 0, 1, () => { stoneBase(k, 8, 4.8, 6, 2.4, C.stone, 2); k.box('matte', 8.3, 0.3, 6.3, { c: C.stoneL, p: [0, 4.85, 0] }); if (k.d) for (const h of [0.9, 2.5]) for (const x of [-2.9, 2.9]) k.box('matte', 1.9, 1.3, 0.3, { c: C.stone, p: [x, h, 3.0], moss: true, wear: 0.3 }); });
  k.with([0, 5, -3.4], 0, 1, () => {
    walls(k, 4.6, 2.7, 3.2, 0, C.verm);
    shoji(k, 2.0, 2.0, [0, 1.25, 1.74], { frame: C.vermD });
    for (const s of [-1, 1]) shoji(k, 1.2, 1.1, [s * 2.36, 1.5, 0], { cols: 2, rows: 3, ry: s * Math.PI / 2, frame: C.vermD });
    for (const x of [-1.6, 1.6]) paperLamp(k, x, 1.9, 2.15, 0.28, k.lit ? 0xffb050 : 0xfff0d0);
    k.box('gold', 0.8, 0.5, 0.1, { c: C.gold, p: [0, 2.55, 1.8] });
  });
  roof(k, { w: 3.7, d: 2.9, y: 7.75, h: 2.1, ridge: 1.4, c: C.tileGreen, tile: 0.75, rows: 3 });
  k.with([0, 0, 9], 0, 1, () => { // little gate at the foot
    for (const x of [-1, 1]) { k.cyl('lacquer', 0.27, 0.22, 4.4, 10, { c: C.verm, p: [x * 2.1, 2.1, 0], smooth: true }); k.cyl('lacquer', 0.34, 0.34, 0.6, 10, { c: C.black, p: [x * 2.1, 0.3, 0] }); }
    k.box('lacquer', 5.0, 0.3, 0.3, { c: C.verm, p: [0, 3.5, 0] });
    k.add('lacquer', sweep(k.d ? 8 : 3, (u) => { const t = u * 2 - 1; return [t * 3.1, 4.35 + t * t * t * t * 0.4, 0.17, 0.3]; }), { c: C.verm });
    k.add('lacquer', sweep(k.d ? 8 : 3, (u) => { const t = u * 2 - 1; return [t * 3.25, 4.68 + t * t * t * t * 0.45, 0.14, 0.38]; }), { c: C.black });
  });
}

function noboriBuild(k) {
  k.box('matte', 0.7, 0.5, 0.7, { c: C.stone, p: [0, 0.12, 0] });
  k.cyl('lacquer', 0.11, 0.08, 9, 7, { c: C.black, p: [0, 4.0, 0] });
  k.cyl('lacquer', 0.05, 0.05, 1.75, 5, { c: C.black, p: [0.82, 8.33, 0], r: [0, 0, Math.PI / 2] });
  k.ball('gold', 0.2, { c: C.gold, p: [0, 8.62, 0], s: [1, 1.3, 1] }, 8, 6);
}

// The cloth of a banner; colour comes from the instance.
function flagBuild(k) {
  const sway = (x, y) => clamp((x - 0.1) / 1.5, 0, 1) * (0.14 + (8.3 - y) * 0.035);
  const sheet = (w, h, x, y, z, sx, sy, o) => { const g = new THREE.PlaneGeometry(w, h, k.d ? sx : 1, k.d ? sy : 3); g.translate(x, y, z); k.add('cloth', g, { noAo: true, sway, wear: 0.02, ...o }); };
  sheet(1.5, 6.2, 0.86, 5.2, 0, 4, 14, { c: C.verm, tint: 1 });
  for (const z of [-0.035, 0.035]) {
    for (const [y, h] of [[2.55, 0.34], [3.1, 0.16], [8.14, 0.2]]) sheet(1.5, h, 0.86, y, z, 4, 1, { c: C.cream });
    for (const [r, c, dz] of [[0.54, C.cream, 1], [0.27, C.verm, 1.9]]) { const g = new THREE.CircleGeometry(r, k.d ? 16 : 8); g.translate(0.86, 6.9, z * dz); k.add('cloth', g, { c, noAo: true, sway }); }
    if (k.d) for (const [bw, bh, x, y] of [[0.8, 0.1, 0.86, 5.8], [0.1, 0.75, 0.86, 5.5], [0.66, 0.1, 0.86, 5.35], [0.12, 0.5, 0.6, 4.75], [0.12, 0.5, 1.12, 4.75], [0.7, 0.1, 0.86, 4.65], [0.82, 0.1, 0.86, 4.1], [0.1, 0.45, 0.86, 3.85]]) sheet(bw, bh, x, y, z * 1.3, 2, 1, { c: C.cream });
  }
}

function kiteBuild(k) {
  const shape = (pts, z, o) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); const g = new THREE.ShapeGeometry(s); g.translate(0, 0, z); k.add('cloth', g, { noAo: true, ...o }); };
  const sq = (r) => [[0, -r * 1.35], [r, 0.1], [r * 0.72, r], [-r * 0.72, r], [-r, 0.1]];
  const circ = (r, x = 0, y = 0, n = 18) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);
  shape(sq(1.7), 0, { c: C.cream });
  for (const z of [-1, 1]) {
    shape(sq(1.42), z * 0.03, { c: C.verm }); shape(circ(0.84), z * 0.06, { c: C.cream });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; shape(circ(0.28, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 12), z * 0.09, { c: C.indigo }); }
    for (const x of [-1.1, 1.1]) shape(circ(0.17, x * 0.8, 0.85, 10), z * 0.09, { c: C.gold });
  }
  for (const [a, b] of [[[0, -2.29], [0, 1.7]], [[-1.7, 0.17], [1.7, 0.17]], [[-1.22, 1.7], [1.22, 1.7]]]) k.beam('matte', [...a, 0], [...b, 0], 0.07, { c: C.woodL });
  for (const s of [-1, 0, 1]) {
    const g = new THREE.PlaneGeometry(0.3, 7, 1, k.d ? 14 : 4); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const t = 0.5 - P.getY(i) / 7; P.setXYZ(i, P.getX(i) + s * (0.5 + t * 0.9) + Math.sin(t * 9 + s) * 0.45 * t, -t * 7 + (s ? -1.1 : -2.1), 0); }
    k.add('cloth', g, { c: s ? C.gold : C.water, noAo: true, sway: (x, y) => clamp((-y - 1.2) / 6, 0, 1) * 0.7 });
  }
}

function rockBuild(k) {
  const o = { c: 0x6f6a69, g: 0xc4baaa, moss: true, amp: 0.22, wear: 0.04, crease: 0.95 };
  k.blob('matte', 1.55, 5, 2, { ...o, p: [0, 0.45, 0], s: [1.1, 0.82, 1] });
  k.blob('matte', 0.85, 9, 1, { ...o, p: [1.62, 0.18, 0.55], s: [1, 0.85, 1] });
  k.blob('matte', 0.55, 13, 1, { ...o, p: [-1.35, 0.05, 0.8] });
  if (k.d > 1) for (let i = 0; i < 9; i++) { const a = i * 0.7, x = Math.cos(a) * 1.85, z = Math.sin(a) * 1.6; k.poly('matte', 4, 0.38, { c: i % 2 ? C.leafL : C.leaf, p: [x, 0.14, z], r: [-0.3, a, 0.2], s: [0.55, 1.35, 0.55], noAo: true }); }
}

/* ---------- smaller roadside pieces ---------- */
function railpostBuild(k) {
  k.cyl('lacquer', 0.3, 0.26, 1.7, k.d > 1 ? 12 : 7, { c: C.verm, p: [0, 0.85, 0], smooth: true });
  k.cyl('lacquer', 0.34, 0.34, 0.3, 10, { c: C.black, p: [0, 0.15, 0] });
  k.lathe('gold', [[0.31, 1.62], [0.34, 1.76], [0.24, 1.82], [0.38, 2.04], [0.34, 2.18], [0.001, 2.42]], 10, { c: C.gold });
}
// One post and a span of sagging rope toward -z.
function ropeRailBuild(k, len = 6) {
  k.cyl('matte', 0.17, 0.13, 2.1, 7, { c: C.wood, p: [0, 0.75, 0], r: [0.03, 0, -0.02] });
  k.cyl('matte', 0.17, 0.02, 0.2, 7, { c: C.woodD, p: [0.015, 1.9, 0.03] });
  for (const [y, r] of [[1.5, 0.07], [0.85, 0.055]]) {
    k.tube('matte', [[0, y, 0], [0.02, y - 0.3, -len / 2], [0, y, -len]], r, 5, k.d > 1 ? 10 : 6, { c: C.straw });
    k.torus('matte', 0.17, 0.065, 4, 8, { c: C.straw, p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
  }
}
function cairnBuild(k) {
  [[0.9, 0.3], [0.72, 0.95], [0.58, 1.5], [0.44, 1.97], [0.3, 2.35], [0.2, 2.62]].forEach(([r, y], i) => k.blob('matte', r, 40 + i, i < 1 ? 2 : 1, { c: i % 2 ? 0xa59e94 : 0x8b857f, g: 0xc4bbab, p: [(hash(i, 2) - 0.5) * 0.16, y, (hash(i, 5) - 0.5) * 0.16], s: [1.1, 0.55, 1], amp: 0.24, moss: i < 3 }));
  if (k.d) { drape(k, 0.5, 0.55, [0, 1.3, 0.66], { c: C.verm, amp: 0.05 }); k.torus('matte', 0.6, 0.06, 4, 14, { c: C.straw, p: [0, 1.25, 0], r: [Math.PI / 2, 0, 0] }); }
}
// Goat facing +x.
function goatBuild(k) {
  const fur = 0xe9e1d0, o = { c: 0xcabfae, g: fur, noAo: true };
  k.ball('matte', 0.55, { ...o, p: [0, 1.0, 0], s: [1.3, 0.85, 0.85] }, 10, 8);
  k.beam('matte', [0.45, 1.15, 0], [0.78, 1.55, 0], 0.32, { c: fur });
  k.ball('matte', 0.3, { c: fur, p: [0.88, 1.66, 0], s: [1.05, 0.95, 0.9] }, 9, 7);
  k.cyl('matte', 0.19, 0.12, 0.34, 7, { c: 0xf4eee0, p: [1.13, 1.55, 0], r: [0, 0, -Math.PI / 2 - 0.3], smooth: true });
  k.ball('matte', 0.07, { c: C.pink, p: [1.29, 1.51, 0] }, 6, 4);
  for (const z of [-1, 1]) {
    k.poly('lacquer', 8, 0.055, { c: C.black, p: [1.07, 1.73, z * 0.21] });
    k.cyl('matte', 0.1, 0.01, 0.34, 4, { c: fur, p: [0.78, 1.75, z * 0.34], r: [z * 1.9, 0, 0.3] });
    k.tube('matte', [[0.86, 1.9, z * 0.13], [0.72, 2.2, z * 0.2], [0.46, 2.24, z * 0.28]], 0.055, 5, 6, { c: 0x8a7458 });
    for (const x of [-0.45, 0.45]) { k.cyl('matte', 0.09, 0.13, 0.66, 6, { c: fur, p: [x, 0.42, z * 0.24], smooth: true }); k.cyl('matte', 0.11, 0.09, 0.16, 6, { c: 0x5a4a44, p: [x, 0.08, z * 0.24] }); }
  }
  k.cyl('matte', 0.12, 0.01, 0.4, 5, { c: fur, p: [1.06, 1.28, 0], r: [0, 0, Math.PI - 0.25] });
  k.cyl('matte', 0.11, 0.02, 0.35, 5, { c: fur, p: [-0.78, 1.28, 0], r: [0, 0, 0.9] });
  k.torus('lacquer', 0.2, 0.045, 4, 10, { c: C.verm, p: [0.66, 1.4, 0], r: [Math.PI / 2, 0.65, 0] }); k.ball('gold', 0.08, { c: C.gold, p: [0.85, 1.27, 0] }, 6, 4);
}
// Heron standing, facing -z.
function heronBuild(k) {
  const w = 0xf4f2ea;
  k.ball('matte', 0.45, { c: 0xdfe3e8, g: w, p: [0, 1.5, 0.05], s: [0.8, 0.85, 1.55], noAo: true }, 10, 7);
  k.tube('matte', [[0, 1.6, -0.5], [0, 1.95, -0.78], [0, 2.25, -0.62], [0, 2.55, -0.72], [0, 2.66, -0.9]], 0.085, 6, 12, { c: w, noAo: true });
  k.ball('matte', 0.17, { c: w, p: [0, 2.68, -0.96], s: [0.85, 0.9, 1.15] }, 9, 7);
  k.cyl('lacquer', 0.075, 0.01, 0.62, 5, { c: C.gold, p: [0, 2.64, -1.38], r: [-Math.PI / 2 - 0.08, 0, 0] });
  k.tube('lacquer', [[0, 2.82, -0.95], [0, 2.86, -0.6], [0, 2.72, -0.35]], 0.025, 4, 6, { c: C.black });
  for (const s of [-1, 1]) {
    k.poly('lacquer', 8, 0.04, { c: C.black, p: [s * 0.13, 2.72, -1.04] });
    k.ball('matte', 0.4, { c: 0xaeb9c6, p: [s * 0.27, 1.55, 0.18], s: [0.28, 0.62, 1.45], r: [0.12, s * 0.1, 0] }, 7, 5);
    k.beam('matte', [s * 0.14, 1.25, 0], [s * 0.16, 0.66, 0.14], 0.065, { c: 0xc58a3a }); k.beam('matte', [s * 0.16, 0.66, 0.14], [s * 0.16, -0.05, 0], 0.055, { c: 0xc58a3a });
    for (const a of [-0.5, 0, 0.5]) k.beam('matte', [s * 0.16, 0.02, 0], [s * 0.16 + Math.sin(a) * 0.3, 0.02, -Math.cos(a) * 0.3], 0.045, { c: 0xc58a3a });
  }
  for (const x of [-0.12, 0, 0.12]) k.cyl('matte', 0.1, 0.01, 0.55, 4, { c: 0x6f7c92, p: [x, 1.4, 0.86], r: [Math.PI / 2 + 0.35, 0, x] });
}
// Small fox shrine with two white foxes, facing +z.
function fox(k, x, z, face) {
  const w = 0xf6f2e8;
  k.with([x, 0, z], face, 1, () => {
    k.box('matte', 0.85, 0.6, 1.0, { c: C.stone, p: [0, 0.3, 0], moss: true });
    k.lathe('matte', [[0.001, 0.6], [0.34, 0.62], [0.3, 0.95], [0.19, 1.3], [0.14, 1.45]], 7, { c: w, p: [0, 0, -0.06] });
    k.ball('matte', 0.25, { c: w, p: [0, 1.62, 0.06] }, 8, 6);
    k.cyl('matte', 0.13, 0.03, 0.26, 6, { c: w, p: [0, 1.56, 0.34], r: [Math.PI / 2, 0, 0], smooth: true });
    k.ball('lacquer', 0.04, { c: C.black, p: [0, 1.57, 0.48] }, 5, 4);
    for (const s of [-1, 1]) { k.cyl('matte', 0.11, 0.005, 0.34, 4, { c: w, p: [s * 0.15, 1.92, 0.02], r: [0, 0, -s * 0.25] }); k.cyl('lacquer', 0.055, 0.003, 0.2, 4, { c: C.verm, p: [s * 0.145, 1.9, 0.08], r: [0, 0, -s * 0.25] }); k.box('lacquer', 0.08, 0.025, 0.03, { c: C.black, p: [s * 0.11, 1.67, 0.29], r: [0, 0, s * 0.35], b: 0 }); k.cyl('matte', 0.08, 0.07, 0.62, 6, { c: w, p: [s * 0.14, 0.92, 0.22] }); }
    k.tube('matte', [[0, 0.75, -0.3], [0.05, 1.05, -0.62], [0, 1.5, -0.58], [0, 1.75, -0.4]], 0.14, 5, 6, { c: w });
    drape(k, 0.44, 0.36, [0, 1.43, 0.27], { c: C.verm, amp: 0.03 });
  });
}
function foxShrineBuild(k) {
  stoneBase(k.with([0, 0, 0], 0, 1, () => {}), 0.3, 0.3, 0.3, -1);
  k.with([0, 0, -0.4], 0, 1, () => stoneBase(k, 4.4, 0.8, 3.0, 0.3, C.stone, 2.2));
  k.with([0, 0.7, -0.9], 0, 1, () => {
    walls(k, 2.0, 1.7, 1.3, 0, C.verm);
    shoji(k, 0.95, 1.15, [0, 0.75, 0.82], { cols: 2, rows: 3, frame: C.vermD });
  });
  roof(k, { w: 1.75, d: 1.35, y: 2.45, h: 1.0, ridge: 0.7, c: C.tileGreen, tile: 0.6, rows: 2 });
  for (const s of [-1, 1]) {
    fox(k, s * 1.55, 0.35, -s * 0.3);
    k.cyl('lacquer', 0.14, 0.12, 4.0, 8, { c: C.verm, p: [s * 2.2, 2.0, 0.9], smooth: true });
    drape(k, 0.55, 1.9, [s * 1.9, 3.55, 0.95], { c: s < 0 ? C.verm : C.white, amp: 0.2 });
    k.cyl('matte', 0.16, 0.12, 0.3, 7, { c: C.white, p: [s * 0.65, 0.85, 0.75] });
  }
  k.box('lacquer', 4.8, 0.2, 0.2, { c: C.verm, p: [0, 3.55, 0.9] });
  k.add('lacquer', sweep(k.d ? 8 : 3, (u) => { const t = u * 2 - 1; return [t * 2.8, 4.1 + t * t * t * t * 0.3, 0.14, 0.24, 0.9]; }), { c: C.black });
  k.box('lacquer', 0.6, 0.45, 0.14, { c: C.black, p: [0, 3.85, 0.9] });
}
// Market arcade over a road of half width w: timber frame, striped eaves, lanterns and drying fish.
function arcadeBuild(k, w = 9) {
  for (const q of [-1, 1]) {
    k.box('matte', 0.5, 11, 0.5, { c: C.woodD, p: [q * (w + 1.6), 4.5, 0] });
    k.box('matte', 1.0, 0.6, 1.0, { c: C.stone, p: [q * (w + 1.6), 0.2, 0], moss: true });
    k.beam('matte', [q * (w + 1.5), 7.8, 0], [q * (w - 1.0), 10.2, 0], 0.3, { c: C.woodD });
    const len = w * 0.85, n = k.d ? 6 : 2;
    for (let i = 0; i < n; i++) { // striped eaves, along z
      const z = -3.9 + (i + 0.5) * 7.8 / n, o = i % 2 ? { c: C.white } : { c: C.indigo, tint: 1 };
      k.add('cloth', new THREE.PlaneGeometry(len, 7.8 / n, k.d ? 3 : 1, 1), { ...o, p: [q * (w * 0.75 + 0.8), 10.25, z], r: [-Math.PI / 2, -q * 0.17, 0], noAo: true });
      if (k.d) k.add('cloth', new THREE.CircleGeometry(3.9 / n, 6, Math.PI, Math.PI), { ...o, p: [q * (w * 0.75 + 0.8 + len / 2 * 0.985), 10.25 - len / 2 * 0.17 - 0.05, z], r: [0, Math.PI / 2, 0], sway: 0.02, noAo: true });
    }
    for (const z of [-3.9, 3.9]) k.beam('matte', [q * (w * 0.33), 10.95, z], [q * (w * 1.17 + 0.8), 9.52, z], 0.18, { c: C.woodD });
    paperLamp(k, q * (w + 0.7), 6.6, 0, 0.6, q < 0 ? C.verm : C.gold);
    k.beam('matte', [q * (w + 1.6), 7.6, 0], [q * (w + 0.7), 7.6, 0], 0.15, { c: C.woodD });
    for (let i = 0; i < 2; i++) k.box('matte', 1.4, 1.1, 1.4, { c: i ? C.woodL : C.wood, p: [q * (w + 2.9 + i * 0.3), 0.55 + i * 1.12, i * 0.3 - 0.8], r: [0, i * 0.5, 0] });
  }
  k.box('matte', w * 2 + 3.6, 0.44, 0.44, { c: C.woodD, p: [0, 10.3, 0] });
  k.box('matte', w * 2 + 3.0, 0.2, 0.2, { c: C.wood, p: [0, 11.2, 0] });
  for (let i = -2; i <= 2; i++) if (i % 2 === 0) { // fish hung up to dry
    const x = i * w * 0.38, c = [0x8fb0c4, 0xd88a6a, 0x9aa8b8][(i + 3) % 3];
    k.cyl('matte', 0.03, 0.03, 0.8, 4, { c: C.straw, p: [x, 9.75, 0] });
    k.ball('lacquer', 0.45, { c, g: 0xf2efe6, p: [x, 8.6, 0], s: [0.55, 1.7, 1] }, 9, 8);
    k.cyl('lacquer', 0.5, 0.02, 0.6, 4, { c, p: [x, 9.45, 0], s: [1, 1, 0.3] });
    for (const z of [-0.43, 0.43]) k.ball('lacquer', 0.09, { c: C.black, p: [x, 8.15, z] }, 5, 4);
  }
}

/* ---------- boat and bridge ---------- */
// Sailing boat, bow along +x, waterline at y = 0. The sail takes the instance colour.
function boatBuild(k, sail = C.cream) {
  k.ao = false;
  const xs = [-9, -7.4, -4, 0, 4, 7.5, 9.6, 11], half = [1.5, 2.0, 2.35, 2.45, 2.2, 1.5, 0.7, 0.06], deck = [3.0, 2.4, 2.1, 2.05, 2.2, 2.6, 3.0, 3.45], keel = [1.2, 0.1, -0.3, -0.3, -0.1, 0.5, 1.6, 3.0];
  const ring = (i) => [[deck[i], half[i]], [lerp(keel[i], deck[i], 0.55), half[i] * 0.93], [lerp(keel[i], deck[i], 0.15), half[i] * 0.55], [keel[i], 0]];
  const loft = (j0, j1, mat, col, o = {}) => { for (const s of [-1, 1]) { const P = [], I = []; for (let i = 0; i < xs.length; i++) for (let j = j0; j <= j1; j++) { const [y, z] = ring(i)[j]; P.push(xs[i], y, z * s); } const m = j1 - j0 + 1; for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; if (s > 0) I.push(a, a + 1, b, b, a + 1, b + 1); else I.push(a, b, a + 1, a + 1, b, b + 1); } k.add(mat, geom(P, I), { c: col, ...o }); } };
  loft(0, 1, 'lacquer', C.vermD); loft(1, 3, 'matte', C.woodD);
  { const P = [], I = []; for (let i = 0; i < xs.length; i++) P.push(xs[i], deck[i] - 0.25, -half[i] * 0.96, xs[i], deck[i] - 0.25, half[i] * 0.96); for (let i = 0; i < xs.length - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } k.add('matte', geom(P, I), { c: C.woodL }); }
  { const P = [], I = []; const [y, z] = ring(0)[0]; P.push(-9, y, -z, -9, y, z, -9, ring(0)[2][0], -ring(0)[2][1], -9, ring(0)[2][0], ring(0)[2][1], -9, keel[0], 0); I.push(0, 2, 1, 1, 2, 3, 2, 4, 3); k.add('matte', geom(P, I), { c: C.woodD }); }
  for (const s of [-1, 1]) k.tube('gold', xs.map((x, i) => [x, deck[i] + 0.06, half[i] * s]), 0.13, 5, 24, { c: C.gold });
  k.box('matte', 3.6, 1.6, 2.8, { c: C.plaster, p: [-4.6, 2.7, 0] });
  for (const s of [-1, 1]) shoji(k, 2.6, 1.0, [-4.6, 2.75, s * 1.44], { cols: 2, rows: 2, ry: s > 0 ? 0 : Math.PI });
  roof(k, { w: 2.5, d: 2.1, y: 3.5, h: 1.1, ridge: 1.0, c: C.tileGreen, tile: 0.55, rows: 2 });
  k.cyl('matte', 0.24, 0.14, 14, 8, { c: C.woodD, p: [1.2, 9.0, 0], smooth: true });
  k.with([1.2, 0, 0.45], 1.15, 1, () => {
    const g = new THREE.PlaneGeometry(9, 9, 10, 8), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const u = P.getX(i) / 4.5, v = P.getY(i) / 4.5; P.setX(i, P.getX(i) * (1 - 0.09 * (v + 1))); P.setZ(i, (1 - u * u) * (1 - v * v * 0.5) * 1.2); } g.computeVertexNormals();
    k.add('cloth', g, { c: sail, tint: 1, p: [0, 11, 0], sway: (x) => (1 - Math.abs(x) / 4.6) * 0.1, noAo: true });
    for (const y of [6.5, 9.5, 12.5, 15.5]) { const t = (y - 11) / 4.5, wd = 9.2 * (1 - 0.09 * (t + 1)), bz = (1 - t * t * 0.5) * 1.2; k.tube('matte', [[-wd / 2, y, 0.02], [0, y, bz + 0.06], [wd / 2, y, 0.02]], 0.1, 4, 8, { c: C.woodD }); }
    k.disc('cloth', 1.5, 20, { c: C.verm, p: [0, 11, 1.32] });
  });
  drape(k, 2.2, 0.9, [2.4, 16.2, 0], { c: C.verm, amp: 0.3, sx: 6 });
  k.ball('gold', 0.25, { c: C.gold, p: [1.2, 16.3, 0] }, 7, 5);
  for (const [x, y] of [[9.8, 4.1], [-8.4, 4.0]]) { k.beam('matte', [x, y - 1.2, 0], [x, y + 0.9, 0], 0.12, { c: C.woodD }); paperLamp(k, x, y + 0.2, 0, 0.45); }
}
// Arched timber bridge in world space from a to b, 5 m wide.

/* ---------- people: round festival folk, about 2.75 m, facing -z ---------- */
const KINDS = [
  { id: 'kimono', hair: 'bun', colour: 0xd8486a, long: true },
  { id: 'happi', hair: 'band', colour: 0x2e6cc4 },
  { id: 'farmer', hair: 'hat', colour: 0x4f8f5a, fan: true },
  { id: 'father', hair: 'short', colour: 0x46508c, rider: true },
  { id: 'child', hair: 'bob', colour: 0xffa526, small: true },
  { id: 'elder', hair: 'bald', colour: 0x7a5a9a, long: true, fan: true },
  { id: 'dancer', hair: 'hat', colour: 0xe0503a, long: true },
  { id: 'masked', hair: 'short', colour: 0x2a9a98, mask: true },
];
// One head with face and hair at height y, size r.
function head(k, y, r, style, sway) {
  const o = { noAo: true, sway, wear: 0.03 };
  k.add('cloth', new THREE.SphereGeometry(r, 8, 6), { c: C.skin, p: [0, y, 0], ...o });
  for (const s of [-1, 1]) {
    k.add('cloth', new THREE.OctahedronGeometry(r * 0.13), { c: C.hair, p: [s * r * 0.34, y + r * 0.02, -r * 0.95], s: [0.85, 1.25, 0.6], ...o });
    k.add('cloth', new THREE.CircleGeometry(r * 0.15, 5), { c: C.pink, p: [s * r * 0.56, y - r * 0.24, -r * 0.835], r: [0, Math.PI + s * -0.6, 0], ...o });
  }
  k.add('cloth', new THREE.CircleGeometry(r * 0.17, 5, Math.PI, Math.PI), { c: 0x8c2f34, p: [0, y - r * 0.3, -r * 0.975], r: [0.22, Math.PI, 0], ...o });
  const cap = (frac, c) => k.add('cloth', new THREE.SphereGeometry(r * 1.07, 8, 3, 0, TAU, 0, Math.PI * frac), { c, p: [0, y + r * 0.02, r * 0.04], r: [0.5, 0, 0], ...o });
  if (style !== 'bald') cap(0.46, style === 'band' ? 0x1f1c2a : C.hair);
  if (style === 'bun') { k.add('cloth', new THREE.SphereGeometry(r * 0.44, 7, 5), { c: C.hair, p: [0, y + r * 1.02, r * 0.3], ...o }); k.add('cloth', new THREE.OctahedronGeometry(r * 0.24), { c: C.white, p: [r * 0.55, y + r * 0.9, -r * 0.2], ...o }); }
  if (style === 'bob') for (const s of [-1, 1]) k.add('cloth', new THREE.SphereGeometry(r * 0.38, 6, 4), { c: C.hair, p: [s * r * 0.92, y - r * 0.05, r * 0.18], ...o });
  if (style === 'band') { k.add('cloth', new THREE.CylinderGeometry(r * 1.09, r * 1.09, r * 0.2, 10, 1, true), { c: C.white, p: [0, y + r * 0.45, 0], r: [0.12, 0, 0], ...o }); k.add('cloth', new THREE.OctahedronGeometry(r * 0.17), { c: C.verm, p: [0, y + r * 0.5, -r * 1.08], s: [1, 1, 0.4], ...o }); }
  if (style === 'bald') { for (const s of [-1, 1]) k.add('cloth', new THREE.SphereGeometry(r * 0.3, 5, 4), { c: 0xe8e4de, p: [s * r * 0.86, y, r * 0.2], ...o }); k.add('cloth', new THREE.SphereGeometry(r * 0.3, 6, 4), { c: 0xe8e4de, p: [0, y - r * 0.62, -r * 0.72], s: [1.4, 0.8, 0.7], ...o }); }
  if (style === 'hat') { k.add('cloth', new THREE.ConeGeometry(r * 1.75, r * 0.8, 12, 1, true), { c: C.straw, p: [0, y + r * 0.98, r * 0.18], r: [0.3, 0, 0], ...o }); k.add('cloth', new THREE.CylinderGeometry(r * 0.66, r * 0.78, r * 0.16, 10, 1, true), { c: C.verm, p: [0, y + r * 1.05, r * 0.2], r: [0.3, 0, 0], ...o }); }
}
// Raised arm from the shoulder; the shader waves it about the shoulder.
function arm(k, side, sx, sy, len, c, tint, sway, fan) {
  const ex = sx + side * len * 0.7, ey = sy + len * 0.72, m = [side, side * Math.abs(sx), sy], o = { noAo: true, sway, arm: m };
  const d = new V(ex - sx, ey - sy, 0), q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.clone().normalize());
  k.add('cloth', new THREE.CylinderGeometry(len * 0.25, len * 0.15, d.length(), 6, 1, true), { c, tint, m: new THREE.Matrix4().compose(new V((sx + ex) / 2, (sy + ey) / 2, -0.02), q, new V(1, 1, 0.8)), ...o });
  k.add('cloth', new THREE.OctahedronGeometry(len * 0.17, 0), { c: C.skin, p: [ex + side * len * 0.08, ey + len * 0.09, -0.02], ...o });
  if (fan) { k.add('cloth', new THREE.CircleGeometry(len * 0.5, 8, -0.2, Math.PI + 0.4), { c: C.white, p: [ex + side * len * 0.12, ey + len * 0.22, -0.05], r: [0, 0, -side * 0.5], ...o }); k.add('cloth', new THREE.CircleGeometry(len * 0.17, 8), { c: C.verm, p: [ex + side * len * 0.2, ey + len * 0.46, -0.07], ...o }); k.add('cloth', new THREE.CircleGeometry(len * 0.17, 8), { c: C.verm, p: [ex + side * len * 0.2, ey + len * 0.46, -0.03], ...o }); }
}
function personBuild(k, n) {
  const t = KINDS[n], s = t.small ? 0.78 : 1; k.ao = false; k.solid = true;
  const bob = -1, o = { noAo: true, sway: bob, wear: 0.03 }, col = t.colour;
  k.with([0, 0, 0], 0, s, () => {
    if (!k.d) { // far: about 110 triangles
      k.add('cloth', new THREE.LatheGeometry([[0.5, 0.05], [0.46, 0.9], [0.5, 1.25], [0.2, 1.62]].map((p) => new THREE.Vector2(...p)), 6), { c: col, tint: 1, ...o });
      k.add('cloth', new THREE.CylinderGeometry(0.5, 0.5, 0.2, 6, 1, true), { c: t.long ? C.gold : C.white, p: [0, 0.94, 0], ...o });
      k.add('cloth', new THREE.SphereGeometry(0.5, 7, 5), { c: C.skin, p: [0, 2.0, 0], ...o });
      k.add('cloth', new THREE.SphereGeometry(0.54, 7, 3, 0, TAU, 0, Math.PI * 0.5), { c: C.hair, p: [0, 2.04, 0.06], r: [0.5, 0, 0], ...o });
      if (t.hair === 'hat') k.add('cloth', new THREE.ConeGeometry(0.86, 0.36, 7, 1, true), { c: C.straw, p: [0, 2.5, 0.09], r: [0.3, 0, 0], ...o });
      for (const q of [-1, 1]) k.add('cloth', new THREE.ConeGeometry(0.16, 0.85, 4, 1, true), { c: col, tint: 0.85, p: [q * 0.66, 1.7, 0], r: [0, 0, Math.PI + q * -0.78], sway: bob, noAo: true, arm: [q, q * 0.38, 1.38] });
      if (t.rider) k.add('cloth', new THREE.OctahedronGeometry(0.34), { c: C.verm, p: [0, 2.85, 0], ...o });
      return;
    }
    for (const q of [-1, 1]) {
      if (!t.long) k.add('cloth', new THREE.CylinderGeometry(0.16, 0.14, 0.62, 6, 1, true), { c: 0x2c2a42, p: [q * 0.2, 0.42, 0], ...o });
      k.add('cloth', new THREE.SphereGeometry(0.17, 6, 4), { c: 0x6a3f30, p: [q * 0.2, 0.12, -0.07], s: [1, 0.7, 1.4], ...o });
    }
    const body = t.long ? [[0.001, 0.2], [0.5, 0.2], [0.46, 0.55], [0.44, 0.95], [0.52, 1.28], [0.36, 1.55], [0.001, 1.66]] : [[0.001, 0.66], [0.56, 0.68], [0.5, 0.98], [0.47, 1.28], [0.34, 1.55], [0.001, 1.66]];
    k.add('cloth', new THREE.LatheGeometry(body.map((p) => new THREE.Vector2(...p)), 8), { c: col, tint: 1, ...o });
    k.add('cloth', new THREE.CylinderGeometry(0.49, 0.5, 0.22, 9, 1, true), { c: t.long ? C.gold : C.white, p: [0, t.long ? 0.98 : 0.86, 0], ...o });
    // crossed collar and a crest on the back
    for (const q of [-1, 1]) k.add('cloth', new THREE.PlaneGeometry(0.11, 0.56), { c: C.white, p: [q * 0.11, 1.33, -0.475 - (q > 0 ? 0.008 : 0)], r: [0.2, Math.PI, q * -0.42], ...o });
    k.add('cloth', new THREE.CircleGeometry(0.17, 7), { c: C.white, p: [0, 1.25, 0.51], r: [-0.2, 0, 0], ...o });
    if (t.long) k.add('cloth', new THREE.PlaneGeometry(0.46, 0.32), { c: C.gold, p: [0, 1.0, 0.54], ...o });
    arm(k, -1, -0.38, 1.38, 0.78, col, 0.85, bob, t.fan);
    arm(k, 1, 0.38, 1.38, 0.78, col, 0.85, bob, false);
    head(k, 2.03, 0.52, t.hair, bob);
    if (t.mask) { // festival fox mask worn on the side of the head
      k.add('cloth', new THREE.SphereGeometry(0.27, 8, 5), { c: C.white, p: [-0.46, 2.3, -0.25], s: [0.5, 1, 1], r: [0, 0.9, 0], ...o });
      for (const q of [-1, 1]) k.add('cloth', new THREE.ConeGeometry(0.09, 0.24, 4), { c: C.verm, p: [-0.5, 2.58, -0.25 + q * 0.13], ...o });
    }
    if (t.rider) k.with([0, 1.98, 0.3], 0, 0.62, () => { // child riding on the shoulders
      k.add('cloth', new THREE.LatheGeometry([[0.001, 0.7], [0.5, 0.72], [0.45, 1.2], [0.3, 1.5], [0.001, 1.6]].map((p) => new THREE.Vector2(...p)), 8), { c: C.verm, ...o });
      for (const q of [-1, 1]) k.add('cloth', new THREE.CylinderGeometry(0.17, 0.14, 0.85, 5, 1, true), { c: 0xffd27a, p: [q * 0.5, 0.62, -0.42], r: [1.0, 0, q * 0.25], ...o });
      arm(k, -1, -0.35, 1.32, 0.75, C.verm, 0, bob); arm(k, 1, 0.35, 1.32, 0.75, C.verm, 0, bob);
      head(k, 2.0, 0.55, 'bob', bob);
    });
  });
}

/* ---------- road objects of the hazards: same size and origin as the ones in stage.js ---------- */
const circle = (r, n, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);
// Flat or slightly thick shape in the xy plane.
export function plate(k, mat, pts, depth, o) {
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
  if (!depth) return k.add(mat, new THREE.ShapeGeometry(s), { noAo: true, ...o });
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: k.d > 1, bevelSize: depth * 0.25, bevelThickness: depth * 0.25, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -depth / 2); return k.add(mat, creased(g, 0.7), { noAo: true, ...o });
}
function giftBuild(k) { // centred on the origin
  const e = 1.35, o = { noAo: true, wear: 0 };
  k.box('lacquer', e, e, e, { ...o, c: 0xffc94a, g: 0xffdf7a, b: 0.16 });
  for (const s of [-1, 1]) { // glowing paper panels on the four sides
    k.add('glow', new THREE.PlaneGeometry(e * 0.74, e * 0.74), { ...o, c: 0xb08428, p: [0, 0, s * (e / 2 + 0.004)], r: [0, s > 0 ? 0 : Math.PI, 0] });
    k.add('glow', new THREE.PlaneGeometry(e * 0.74, e * 0.74), { ...o, c: 0xb08428, p: [s * (e / 2 + 0.004), 0, 0], r: [0, s * Math.PI / 2, 0] });
  }
  for (const [w, h, d] of [[e * 1.05, e * 1.05, e * 0.24], [e * 0.24, e * 1.06, e * 1.06]]) k.box('lacquer', w, h, d, { ...o, c: C.verm, b: 0 });
  for (const s of [-1, 1]) {
    k.torus('lacquer', 0.3, 0.11, 6, 12, { ...o, c: C.verm, p: [s * 0.28, e / 2 + 0.24, 0], r: [0, 0, s * 0.55], s: [1.1, 0.7, 1] });
    plate(k, 'cloth', [[-0.11, 0], [0.11, 0], [0.16, -0.55], [0, -0.42], [-0.16, -0.55]], 0, { c: C.verm, p: [s * 0.2, e / 2 + 0.06, 0.3], r: [-1.35, s * 0.5, 0] });
  }
  k.ball('gold', 0.17, { ...o, c: C.gold, p: [0, e / 2 + 0.14, 0] }, 8, 6);
}
function coinBuild(k) { // faces along z
  k.cyl('gold', 0.62, 0.62, 0.14, 18, { c: C.gold, r: [Math.PI / 2, 0, 0], s: [1, 1, 0.97], noAo: true, open: true, smooth: true });
  for (const s of [-1, 1]) {
    k.disc('glow', 0.53, 18, { c: 0x7a5410, p: [0, 0, s * 0.07], r: [0, s > 0 ? 0 : Math.PI, 0], noAo: true });
    k.torus('gold', 0.56, 0.075, 4, 18, { c: 0xffd75a, p: [0, 0, s * 0.075], noAo: true });
    plate(k, 'glow', [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]], 0, { c: 0x6a3c08, p: [0, 0, s * 0.085], r: [0, s > 0 ? 0 : Math.PI, 0] });
    if (k.d > 1) for (const [x, y] of [[0, 0.34], [0, -0.34], [0.34, 0], [-0.34, 0]]) k.box('gold', x ? 0.08 : 0.3, x ? 0.3 : 0.08, 0.04, { c: 0xfff0b0, p: [x, y, s * 0.085], b: 0, noAo: true });
  }
}
function templeBellBuild(k) { // hangs from the origin on its rope, mouth about 8.8 below
  const n = k.d > 1 ? 18 : 12;
  k.lathe('gold', [[0.001, -5.35], [0.58, -5.4], [1.1, -5.8], [1.3, -6.55], [1.38, -7.7], [1.63, -8.5], [1.75, -8.85], [1.5, -8.85], [1.3, -8.2]], n, { c: C.bronze, g: 0x8fc0a0, noAo: true, crease: 0.9 });
  for (const [y, r] of [[-6.1, 1.21], [-7.65, 1.39], [-8.55, 1.66]]) k.torus('gold', r, 0.075, 4, n, { c: C.gold, p: [0, y, 0], r: [Math.PI / 2, 0, 0], noAo: true });
  if (k.d) for (let i = 0; i < 4; i++) k.with([0, 0, 0], i * Math.PI / 2, 1, () => {
    k.box('gold', 0.09, 1.45, 0.07, { c: C.gold, p: [0, -6.87, 1.34], b: 0 });
    for (let a = -1; a <= 1; a++) for (const y of [-6.45, -6.8]) k.poly('gold', 8, 0.11, { c: 0x86b89a, p: [Math.sin(0.5 + a * 0.2) * 1.31, y, Math.cos(0.5 + a * 0.2) * 1.31], noAo: true });
    k.disc('gold', 0.27, 10, { c: C.gold, p: [0, -7.95, 1.53], r: [-0.22, 0, 0], noAo: true });
  });
  k.torus('lacquer', 0.3, 0.11, 6, 12, { c: C.black, p: [0, -5.15, 0] });
  k.tube('matte', [[0, 0, 0], [0.02, -2.5, 0], [0, -4.9, 0]], 0.11, 6, 4, { c: C.straw, noAo: true });
  for (const y of [-1.2, -4.4]) k.cyl('lacquer', 0.19, 0.19, 0.45, 8, { c: C.verm, p: [0, y, 0] });
  k.cyl('matte', 0.24, 0.24, 0.6, 8, { c: C.woodD, p: [0, -9.1, 0] });
}
function bellFrameBuild(k, w) { // across a road of half width w
  for (const s of [-1, 1]) {
    k.tube('lacquer', [[s * (w + 4), -0.4, 0], [s * (w + 2), 11, 0]], 0.55, 10, 2, { c: C.verm });
    k.lathe('matte', [[1.35, -0.4], [1.3, 0.45], [0.95, 0.75], [0.6, 0.85]], 8, { c: C.stone, p: [s * (w + 3.9), 0, 0], moss: true });
    k.torus('gold', 0.6, 0.09, 4, 10, { c: C.gold, p: [s * (w + 3.82), 1.25, 0], r: [Math.PI / 2, 0, 0] });
    k.beam('lacquer', [s * (w + 2.5), 7.9, 0], [s * (w - 0.4), 10.2, 0], 0.4, { c: C.verm });
    paperLamp(k, s * (w + 0.9), 8.2, 0.75, 0.5, k.lit ? 0xff8a3a : C.verm);
  }
  k.box('lacquer', w * 2 + 8, 0.9, 1.1, { c: C.verm, p: [0, 10.4, 0] });
  k.add('lacquer', sweep(k.d > 1 ? 14 : 8, (u) => { const t = u * 2 - 1; return [t * (w + 5.2), 11.15 + t * t * t * t * 0.8, 0.26, 0.85]; }), { c: C.black });
  k.add('roof', sweep(k.d > 1 ? 14 : 8, (u) => { const t = u * 2 - 1; return [t * (w + 5.4), 11.48 + t * t * t * t * 0.85, 0.11, 1.05]; }), { c: C.tile });
  k.box('gold', 1.6, 0.5, 1.5, { c: C.gold, p: [0, 9.85, 0] });
}
function drumBuild(k) { // lies flat: skin up at about 1.45, radius 2.95
  const n = k.d > 1 ? 26 : 14;
  k.lathe('lacquer', [[2.45, 0], [2.85, 0.32], [2.96, 0.7], [2.85, 1.08], [2.55, 1.38]], n, { c: 0x8c2a20, g: 0xc4482e, noAo: true });
  for (const y of [0.1, 1.34]) k.torus('gold', y > 1 ? 2.58 : 2.55, 0.11, 5, n, { c: C.gold, p: [0, y, 0], r: [Math.PI / 2, 0, 0], noAo: true });
  k.disc('matte', 2.52, n, { c: 0xfff0cc, p: [0, 1.43, 0], r: [-Math.PI / 2, 0, 0], noAo: true, noSnow: true });
  if (k.d) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; k.poly('gold', 8, 0.14, { c: 0xffe08a, p: [Math.cos(a) * 2.72, 1.13, Math.sin(a) * 2.72], noAo: true }); }
  k.add('lacquer', new THREE.RingGeometry(1.78, 1.98, n), { c: C.black, p: [0, 1.445, 0], r: [-Math.PI / 2, 0, 0], noAo: true });
  for (let i = 0; i < 3; i++) { // three commas
    const pts = [], a0 = i / 3 * TAU, at = (a, r) => [Math.cos(a0 + a) * r, Math.sin(a0 + a) * r];
    for (let j = 0; j <= 8; j++) pts.push(at(j / 8 * 2.3, 1.5));
    for (let j = 7; j > 0; j--) pts.push(at(j / 8 * 2.3, 1.5 - 0.95 * Math.pow(1 - j / 8, 0.8)));
    plate(k, 'lacquer', pts, 0, { c: i ? C.black : C.verm, p: [0, 1.45 + i * 0.002, 0], r: [-Math.PI / 2, 0, 0] });
    plate(k, 'lacquer', circle(0.45, 10, ...at(0.12, 1.03)), 0, { c: i ? C.black : C.verm, p: [0, 1.456, 0], r: [-Math.PI / 2, 0, 0] });
  }
}
function darumaBuild(k) { // centred, face toward -z
  const o = { noAo: true, wear: 0 };
  k.ball('lacquer', 2.05, { ...o, c: 0xb8251a, g: 0xee4428, s: [1.03, 1, 0.97] }, 20, 14);
  k.ball('matte', 1.42, { ...o, c: 0xffd9b0, p: [0, 0.38, -0.86], s: [1.05, 0.82, 0.92] }, 14, 10);
  k.torus('gold', 1.42, 0.09, 4, 24, { ...o, c: C.gold, p: [0, 0.38, -1.43], s: [1.02, 0.84, 1] });
  for (const s of [-1, 1]) {
    k.ball('lacquer', 0.5, { ...o, c: C.white, p: [s * 0.55, 0.55, -1.86], s: [1, 1, 0.55] }, 9, 7);
    if (s > 0) { k.ball('lacquer', 0.24, { ...o, c: C.black, p: [s * 0.53, 0.52, -2.1], s: [1, 1, 0.5] }, 9, 7); k.ball('glow', 0.07, { ...o, c: C.white, p: [s * 0.45, 0.62, -2.23] }, 5, 4); }
    k.tube('lacquer', [[s * 0.1, 0.98, -2.02], [s * 0.6, 1.36, -1.86], [s * 1.25, 1.05, -1.48]], 0.13, 5, 6, { ...o, c: C.black });
    k.tube('lacquer', [[s * 0.08, 0.02, -2.2], [s * 0.6, -0.22, -2.06], [s * 1.1, 0.12, -1.68]], 0.1, 4, 6, { ...o, c: C.black });
    k.disc('matte', 0.25, 10, { ...o, c: C.pink, p: [s * 0.95, 0.05, -1.96], r: [0, Math.PI + s * -0.5, 0] });
  }
  k.box('lacquer', 0.55, 0.09, 0.1, { ...o, c: 0x8c2a20, p: [0, -0.24, -2.19], b: 0 });
  for (let i = 0; i < 3; i++) k.torus('gold', 1.35 - i * 0.28, 0.075, 4, 16, { ...o, c: C.gold, p: [0, -0.95 - i * 0.02, -0.42], r: [1.2, 0, 0], arc: Math.PI });
  for (const s of [-1, 1]) k.torus('gold', 0.75, 0.08, 4, 14, { ...o, c: C.gold, p: [s * 2.06, -0.2, 0], r: [0, Math.PI / 2, 0], arc: Math.PI * 1.5 });
}
function kettleBuild(k) { // base at 0, face toward +z
  const n = k.d > 1 ? 20 : 14, IR = 0x39405e;
  k.lathe('lacquer', [[0.001, 0.35], [0.9, 0.35], [1.8, 0.8], [2.05, 1.6], [1.8, 2.4], [1.0, 2.85], [0.85, 3.02], [0.6, 3.0]], n, { c: IR, g: 0x66709a });
  for (const [y, r] of [[1.55, 2.06], [2.86, 1.0]]) k.torus('gold', r, 0.11, 5, n, { c: C.gold, p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
  if (k.d > 1) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.poly('lacquer', 8, 0.12, { c: 0x8890b8, p: [Math.cos(a) * 1.78, 2.45, Math.sin(a) * 1.78] }); }
  k.tube('lacquer', [[1.6, 1.4, 0], [2.6, 2.0, 0], [2.85, 3.1, 0]], 0.3, 9, 8, { c: IR });
  k.torus('gold', 0.31, 0.09, 4, 10, { c: C.gold, p: [2.85, 3.1, 0], r: [Math.PI / 2, -0.2, 0] });
  k.tube('lacquer', [[-1.55, 2.3, 0], [-1.3, 4.3, 0], [0, 4.85, 0], [1.3, 4.3, 0], [1.55, 2.3, 0]], 0.17, 6, 14, { c: C.verm });
  k.tube('matte', [[-0.75, 4.73, 0], [0, 4.87, 0], [0.75, 4.73, 0]], 0.24, 8, 8, { c: C.straw });
  for (const s of [-1, 1]) k.ball('gold', 0.26, { c: C.gold, p: [s * 1.55, 2.3, 0] }, 8, 6);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.cyl('lacquer', 0.24, 0.34, 0.7, 8, { c: C.black, p: [Math.cos(a) * 1.1, 0.32, Math.sin(a) * 1.1], smooth: true }); }
  for (const s of [-1, 1]) k.ball('matte', 0.3, { c: C.pink, p: [s * 1.15, 1.1, 1.62], s: [1, 0.6, 0.4] }, 9, 6);
}
function lidBuild(k) {
  k.lathe('gold', [[1.05, 0], [0.98, 0.16], [0.9, 0.3], [0.3, 0.5], [0.001, 0.52]], k.d > 1 ? 18 : 10, { c: C.gold, noAo: true });
  k.cyl('lacquer', 0.14, 0.18, 0.2, 8, { c: C.black, p: [0, 0.58, 0] });
  k.ball('lacquer', 0.32, { c: C.verm, p: [0, 0.82, 0], noAo: true }, 10, 8);
}
function whaleBuild(k) { // sleeping cloud whale, face toward -z, tail up behind
  const W = 0xe6eeff, B = 0x5d80c4, o = { noAo: true, wear: 0.02 };
  const soft = (r, c, p, s = [1, 1, 1], ws = 12, hs = 8, more = {}) => k.ball('matte', r, { ...o, c, p, s, ...more }, ws, hs);
  soft(2.3, B, [0, 1.8, -1.4], [1.2, 0.8, 1.45], 18, 12, { g: W });
  soft(1.6, 0x9cb4e4, [0, 1.6, 1.4], [1, 0.75, 1.3], 10, 8, { g: W });
  k.tube('matte', [[0, 1.5, 2.4], [0, 1.65, 4], [0, 2.6, 5], [0, 3.9, 5.2]], 0.62, 8, 8, { ...o, c: B });
  for (const s of [-1, 1]) {
    soft(1.5, B, [s * 1.35, 4.45, 5.25], [1.25, 0.45, 0.35], 9, 6, { r: [0, 0, s * 0.45] });
    soft(1.0, B, [s * 2.5, 1.0, -0.8], [1.3, 0.4, 0.75], 9, 6, { r: [0, s * 0.4, -s * 0.4] });
    k.torus('lacquer', 0.42, 0.09, 5, 10, { ...o, c: C.hair, p: [s * 2.6, 2.05, -2.6], r: [0, s * Math.PI / 2, Math.PI], arc: Math.PI });
    soft(0.4, C.sakura, [s * 2.45, 1.45, -2.2], [0.35, 0.6, 1], 8, 6);
    for (let i = 0; i < 4; i++) soft(1.0 - i * 0.12, 0xc4d2f0, [s * (1.9 - i * 0.3), 0.7, -2.6 + i * 1.5], [1, 0.85, 1], 8, 6, { g: 0xffffff });
  }
  for (const [x, z, r] of [[0, -3.9, 0.9], [-1, -3.4, 0.7], [1, -3.4, 0.7], [0, 2.9, 0.8]]) soft(r, 0xc4d2f0, [x, 0.65, z], [1.1, 0.75, 1], 8, 6, { g: 0xffffff });
  soft(0.85, B, [0, 3.45, -1.2], [1, 0.5, 1.3], 9, 6);
  for (const [x, y, r] of [[0, 4.35, 0.3], [-0.45, 4.7, 0.22], [0.5, 4.8, 0.18]]) soft(r, 0xffffff, [x, y, -1.2], [1, 1, 1], 6, 4);
}
// Warning board on a post at the outside of a bend, facing +z; turn is +1 or -1, the way the arrows point.
function arrowBoardBuild(k, turn) {
  k.cyl('lacquer', 0.19, 0.17, 4, 8, { c: C.black, p: [0, 1, -0.2] });
  k.box('lacquer', 3.4, 3.0, 0.2, { c: C.woodD, p: [0, 3.3, 0], b: 0.07 });
  k.box('lacquer', 3.05, 2.65, 0.08, { c: C.black, p: [0, 3.3, 0.1], b: 0 });
  for (const d of [-0.62, 0.62]) plate(k, 'glow', [[-0.55, 1.05], [0.05, 1.05], [0.75, 0], [0.05, -1.05], [-0.55, -1.05], [0.15, 0]].map(([x, y]) => [x * turn + d * turn, y]), 0, { c: 0xffd060, p: [0, 3.3, 0.15], wear: 0 });
  k.add('roof', sweep(6, (u) => { const t = u * 2 - 1; return [t * 2.1, 4.95 + t * t * 0.18, 0.11, 0.34]; }), { c: C.tile });
}
// Flat chevrons on the road, about 6 by 8, pointing to -z.
function arrowPadBuild(k) {
  for (let i = 0; i < 3; i++) {
    const v = [[0, 1.6], [3, -0.2], [3, -1.3], [0, 0.5], [-3, -1.3], [-3, -0.2]];
    plate(k, 'glow', v, 0, { c: [0xc85a14, 0xe0881c, 0xffc23c][i], p: [0, 0.06, 2.6 - i * 2.6], r: [-Math.PI / 2, 0, 0], wear: 0, noSnow: true });
  }
}
const hazard = (fn, o) => make((k) => { k.ao = false; k.snow = false; fn(k); }, o, false);
/** Replacements for the hazard shapes of stage.js; same names, size and origin. */
export const road = {
  gift: (o) => hazard(giftBuild, o),
  coin: (o) => hazard(coinBuild, o),
  bell: (o) => hazard(templeBellBuild, o),
  bellFrame: (w = 9, o) => make((k) => bellFrameBuild(k, w), o, false),
  drum: (o) => hazard(drumBuild, o),
  daruma: (o) => hazard(darumaBuild, o),
  kettle: (o) => hazard(kettleBuild, o),
  lid: (o) => hazard(lidBuild, o),
  whale: (o) => hazard(whaleBuild, o),
  arrowBoard: (turn = 1, o) => make((k) => arrowBoardBuild(k, turn), o, false),
  arrowPad: (o) => hazard(arrowPadBuild, o),
};

/* ---------- the three giants ---------- */
let SEA = -95, K = 1; // height of the ground they stand on, and how far their rocks are pressed to fit
const up = (h) => SEA + h * K;
function clump(k, x, y, z, r, seed, pink) {
  const o = { c: pink ? C.sakura : C.pine, g: pink ? C.sakuraL : C.pineL, p: [x, y, z], s: [1.15, 0.72, 1.1], soft: true, amp: 0.5, noAo: true };
  if (k.snow) o.g = 0xeaf2fa;
  k.blob('matte', r, seed, 1, o);
}
// Cliff from a side profile [[radius, height]], with ledges, strata and moss.
function crag(k, prof, amp, seg, p, seed, c = 0x6c6670, top = 0xb2a898) {
  if (p[1] === SEA && K !== 1) prof = prof.map(([r, y]) => [r, y * K]); const pts = []; for (let i = 0; i + 1 < prof.length; i++) for (let j = 0; j < 3; j++) pts.push([lerp(prof[i][0], prof[i + 1][0], j / 3) * (j === 1 ? 1.07 : j === 2 ? 0.95 : 1), lerp(prof[i][1], prof[i + 1][1], j / 3)]); // ledges
  pts.push(prof[prof.length - 1]);
  const g = new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), k.d > 1 ? seg : Math.round(seg * 0.6)), Q = g.attributes.position;
  for (let i = 0; i < Q.count; i++) { const y = Q.getY(i), x = Q.getX(i), z = Q.getZ(i), r = Math.hypot(x, z); if (r < 0.1) continue; const a = Math.atan2(z, x), m = 1 + amp * (Math.sin(a * 3 + y * 0.05 + seed) + 0.6 * Math.sin(a * 7 + y * 0.13) + 0.45 * Math.sin(a * 13 - y * 0.21 + seed * 2)) * 0.8 + (hash(seed, Math.round(a * 20), Math.round(y)) - 0.5) * amp * 0.7; Q.setX(i, x * m); Q.setZ(i, z * m); }
  k.add('matte', creased(g, 0.65), { c, g: k.snow ? C.snow : top, p, moss: true, noAo: true });
}
function keepBuild(k) { // the harbour's great paper lantern on its stone keep
  k.ao = false;
  const T = SEA + 13, H = 20 - T;
  crag(k, [[33, -3], [29, 3], [25, 9], [22, 13], [0.001, 13]], 0.035, 24, [0, SEA, 0], 2, 0x77726c, 0xb4ab9c);
  for (let j = 0; j < (k.d ? 3 : 0); j++) { const r = 28 - j * 1.9, n = 24; for (let i = 0; i < n; i++) { const a = (i + (j % 2) * 0.5) / n * TAU; k.slab('matte', r * TAU / n * 0.92, 3.6, 2.4, { c: (i + j) % 3 ? C.stone : C.stoneL, p: [Math.sin(a) * r, SEA + 3.2 + j * 3.9, Math.cos(a) * r], r: [-0.3, a, 0, 'YXZ'], b: 0.5, moss: true, wear: 0.3 }); } }
  k.cyl('matte', 11, 12.5, H, 8, { c: C.plaster, p: [0, T + H / 2, 0] });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.beam('lacquer', [Math.sin(a) * 11.2, T, Math.cos(a) * 11.2], [Math.sin(a) * 12.7, 20, Math.cos(a) * 12.7], 1.5, { c: C.verm }); }
  for (let s = 0; s < 4; s++) k.with([0, 0, 0], s * Math.PI / 2, 1, () => { shoji(k, 6.4, H * 0.3, [0, T + H * 0.22, 11.2], { cols: 2, rows: 3 }); shoji(k, 6.4, H * 0.2, [0, T + H * 0.84, 12.6], { cols: 2, rows: 2 }); });
  k.cyl('lacquer', 12.6, 12.6, 1.4, 8, { c: C.verm, p: [0, T + H * 0.44, 0] });
  roof(k, { w: 18, d: 18, y: T + H * 0.46, h: 5, lift: 3, tile: 3.2, rows: 3 });
  k.box('lacquer', 31, 2.4, 31, { c: C.verm, p: [0, 20.2, 0], b: 0.6 });
  k.box('matte', 27, 1.6, 27, { c: C.woodD, p: [0, 18.6, 0] });
  for (let s = 0; s < 4; s++) k.with([0, 21.4, 0], s * Math.PI / 2, 1, () => { k.box('lacquer', 31, 0.7, 0.7, { c: C.verm, p: [0, 3, 15.2] }); for (let i = 0; i <= 8; i++) k.box('lacquer', 0.7, 3.2, 0.7, { c: C.verm, p: [-15.2 + i * 3.8, 1.6, 15.2], b: 0 }); for (const x of [-9.5, 0, 9.5]) paperLamp(k, x, -5.2, 16.2, 1.5, C.paper); });
  const prof = [[9, 0]]; const ribs = k.d > 1 ? 18 : 12; for (let i = 0; i <= ribs; i++) { const t = i / ribs, a = 0.36 + t * 2.42; prof.push([Math.sin(a) * 25.6 * (i % 2 ? 1 : 0.955), 21 - Math.cos(a) * 21.5]); } prof.push([9, 42]);
  k.lathe('glow', prof, k.d > 1 ? 28 : 16, { c: 0xc8341a, p: [0, 23, 0], noAo: true, crease: 1.3, wear: 0.02 });
  for (const [y, r] of [[13.5, 24.9], [29, 24.9]]) k.torus('gold', r, 0.75, 4, 28, { c: C.gold, p: [0, 23 + y, 0], r: [Math.PI / 2, 0, 0] });
  k.lathe('glow', [[25.4, 15], [26.3, 18], [26.6, 21.2], [26.3, 24.5], [25.4, 27.5]], k.d > 1 ? 28 : 16, { c: 0xf0b45a, p: [0, 23, 0], noAo: true });
  for (let i = 0; i < 4; i++) k.with([0, 44.2, 0], i * Math.PI / 2, 1, () => { k.disc('lacquer', 6.4, 18, { c: C.indigo, p: [0, 0, 27.0] }); k.torus('gold', 6.4, 0.5, 3, 18, { c: C.gold, p: [0, 0, 27.0] }); for (let j = 0; j < 3; j++) { const a = j / 3 * TAU + 0.5; k.disc('lacquer', 1.9, 14, { c: C.cream, p: [Math.cos(a) * 2.5, Math.sin(a) * 2.5, 27.15] }); } });
  for (const y of [22.6, 65.4]) k.cyl('lacquer', 11.4, 11.4, 3.2, 20, { c: C.black, p: [0, y, 0] });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.cyl('lacquer', 0.9, 0.9, 5, 8, { c: C.verm, p: [Math.sin(a) * 10, 68.5, Math.cos(a) * 10] }); }
  roof(k, { w: 21, d: 21, y: 70, h: 12, lift: 4.2, ridge: 4, tile: 3, rows: 4 });
  k.cyl('gold', 1.0, 0.45, 15, 8, { c: C.gold, p: [0, 89, 0] });
  for (let i = 0; i < 4; i++) k.torus('gold', 2.4 - i * 0.35, 0.45, 5, 16, { c: C.gold, p: [0, 86 + i * 2.2, 0], r: [Math.PI / 2, 0, 0] });
  k.ball('glow', 2.6, { c: 0xffc040, p: [0, 98, 0] }, 12, 9);
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; clump(k, Math.sin(a) * (31 + (i % 3) * 2), SEA + 1 + (i % 4) * 1.2, Math.cos(a) * (31 + (i % 3) * 2), 6 + (i % 3), i, i % 4 === 0); }
}
function aqueductBuild(k) { // crag and timber aqueduct that carry the giant wheel
  k.ao = false;
  crag(k, [[31, 0], [22, 26], [22, 58], [15, 84], [17, 112], [10, 140], [0.001, 146]], 0.12, 26, [0, SEA, -20], 5);
  crag(k, [[34, 0], [25, 16], [14, 40], [0.001, 44]], 0.14, 20, [14, SEA, -8], 9);
  crag(k, [[18, 0], [13, 24], [8, 52], [0.001, 60]], 0.14, 14, [-24, SEA, -12], 13);
  const R = rng(31);
  for (let i = 0; i < 26; i++) { const a = R() * TAU, t = R(), y = up(12 + t * 100), r = lerp(30, 14, t) * 0.94; if (Math.cos(a) > 0.75) continue; clump(k, Math.sin(a) * r, y, Math.cos(a) * r - 20, R.range(3.5, 6.5), i, i % 5 === 0); }
  for (const y of [46, 60]) for (let i = 0; i < 5; i++) clump(k, (y - 53) * 0.9 + Math.sin(i * 1.3) * 9, y + 6 + (i % 2) * 3, -20 + Math.cos(i * 1.3) * 9, 7, y + i, i === 2);
  for (const x of [-1, 1]) for (const z of [10, -4]) {
    k.tube('lacquer', [[x * 12, SEA, z + 3], [x * 8.4, up(80), z + 0.8], [x * 6.6, 64, z]], 1.3, k.d > 1 ? 8 : 5, 6, { c: C.verm });
    k.cyl('matte', 3.2, 2.6, 4, 8, { c: C.stone, p: [x * 12, SEA + 2, z + 3] });
  }
  for (let j = 0; j < 7; j++) { const y = up(20 + j * 21), w = lerp(11.6, 6.6, j / 7); for (const z of [10.8, -3.4]) { k.box('lacquer', w * 2 + 2, 1.2, 1, { c: C.verm, p: [0, y, z], b: 0.2 }); if (j < 6) for (const s of [-1, 1]) k.beam('matte', [-s * w, y, z], [s * (w - 1), y + 20 * K, z], 0.7, { c: C.woodD }); } for (const x of [-w, w]) k.box('matte', 0.9, 0.9, 15, { c: C.woodD, p: [x, y, 3.4], b: 0 }); }
  for (let i = 0; i < (k.d ? 20 : 2); i++) { const n = k.d ? 20 : 2, z = -26 + (i + 0.5) * 42 / n; k.box('matte', 13, 1.4, 42 / n - 0.1, { c: i % 2 ? C.woodL : C.wood, p: [0, 65, z], wear: 0.25 }); for (const x of [-6, 6]) k.box('matte', 1, 4.2, 42 / n - 0.1, { c: i % 3 ? C.wood : C.woodD, p: [x, 67.6, z], wear: 0.25, b: 0.15 }); }
  for (const x of [-6, 6]) { k.box('lacquer', 1.4, 0.8, 42.4, { c: C.verm, p: [x, 70, -5], b: 0.2 }); }
  k.box('lacquer', 11, 0.6, 41.6, { c: C.water, p: [0, 67.4, -5], b: 0 });
  for (const x of [-7.4, 7.4]) for (const z of [-24, -14]) k.cyl('lacquer', 0.8, 0.8, 18, 8, { c: C.verm, p: [x, 74, z] });
  k.box('matte', 17, 1, 13, { c: C.wood, p: [0, 72.6, -19] });
  for (const s of [-1, 1]) { shoji(k, 9, 6.4, [0, 76.4, -19 + s * 5.2], { cols: 3, rows: 3, ry: s > 0 ? 0 : Math.PI }); paperLamp(k, s * 7.4, 76.6, -11.6, 1.3); }
  k.box('matte', 10, 8, 10, { c: C.plaster, p: [0, 77, -19] });
  roof(k, { w: 12.5, d: 10, y: 82.6, h: 8, ridge: 4.5, c: C.tileGreen, tile: 1.7, rows: 4 });
}
function templeBuild(k) { // the summit temple, its long stair and bell tower
  k.ao = false;
  crag(k, [[74, 0], [53, 30], [39, 72], [28, 112], [22, 138], [18, 150], [0.001, 153]], 0.09, 34, [0, SEA, 0], 3, 0x66646e, 0x9aa080);
  crag(k, [[30, 0], [20, 40], [11, 82], [0.001, 90]], 0.12, 16, [-44, SEA, 14], 7);
  crag(k, [[24, 0], [16, 30], [8, 62], [0.001, 70]], 0.12, 14, [46, SEA, -20], 11);
  const at = (t) => { const y = up(36 + t * 116), r = 62 - 45 * Math.pow(t, 0.62) + 5, a = Math.sin(t * 9) * 0.42; return [Math.sin(a) * r, y, Math.cos(a) * r, a]; };
  const ns = k.d ? 44 : 14;
  for (let i = 0; i < ns; i++) { const t = i / (ns - 1), [x, y, z, a] = at(t); k.box('matte', 10 - t * 3, 2.6, 34 / ns * 7, { c: i % 2 ? C.stoneL : C.stone, p: [x, y, z], r: [0, a, 0] }); if (i % 4 === 2) for (const q of [-1, 1]) { const px = x + Math.cos(a) * q * (6 - t * 1.5), pz = z - Math.sin(a) * q * (6 - t * 1.5); k.box('matte', 1.2, 3, 1.2, { c: C.stoneD, p: [px, y + 1, pz], r: [0, a, 0] }); k.box('glow', 1.4, 1.2, 1.4, { c: 0xffc468, p: [px, y + 3, pz], r: [0, a, 0] }); k.cyl('matte', 1.5, 0.2, 1, 4, { c: C.stoneD, p: [px, y + 4.2, pz], r: [0, a + Math.PI / 4, 0] }); } }
  for (const t of [0.1, 0.34, 0.58, 0.8]) { const [x, y, z, a] = at(t); k.with([x, y, z], a, 1, () => {
    for (const s of [-1, 1]) { k.cyl('lacquer', 0.95, 0.75, 13, 10, { c: C.verm, p: [s * 6.6, 5, 0] }); k.cyl('lacquer', 1.15, 1.15, 2, 10, { c: C.black, p: [s * 6.6, 0, 0] }); }
    k.box('lacquer', 16, 1.1, 1, { c: C.verm, p: [0, 8.4, 0] });
    for (const s of [-1, 1]) paperLamp(k, s * 4, 5.6, 0, 1.1, k.lit ? 0xffa040 : C.paper);
    k.add('lacquer', sweep(8, (u) => { const q = u * 2 - 1; return [q * 9.6, 11.6 + q * q * q * q * 1.6, 0.75, 0.9]; }), { c: C.verm });
    k.add('lacquer', sweep(8, (u) => { const q = u * 2 - 1; return [q * 10.2, 12.8 + q * q * q * q * 1.8, 0.45, 1.3]; }), { c: C.black });
  }); }
  k.cyl('matte', 27, 24, 6, 12, { c: C.stoneD, p: [0, 55, 0] });
  k.with([0, 0, 0], 0, 1, () => stoneBase(k, 36, 4, 32, 58, C.stone, 4.5));
  k.box('matte', 34, 1, 30, { c: C.stoneL, p: [0, 59.8, 0] });
  k.box('matte', 22, 10, 16, { c: C.plaster, p: [0, 65, 0] });
  for (let s = -1; s <= 1; s += 2) { for (let i = 0; i <= 5; i++) k.cyl('lacquer', 0.85, 0.85, 10, 8, { c: C.verm, p: [-13 + i * 5.2, 65, s * 10.5] }); for (const x of [-7.8, 0, 7.8]) shoji(k, 6.4, 7.4, [x, 64.6, s * 8.3], { cols: 2, rows: 3, ry: s > 0 ? 0 : Math.PI, frame: C.vermD }); shoji(k, 9, 6.4, [s * 11.3, 65, 0], { cols: 3, rows: 3, ry: s * Math.PI / 2, frame: C.vermD }); }
  k.box('lacquer', 28, 1.2, 22.6, { c: C.verm, p: [0, 70.2, 0], b: 0.3 });
  for (const x of [-10.4, -2.6, 2.6, 10.4]) paperLamp(k, x, 67.4, 11.6, 1.4, x * x < 10 ? C.paper : C.verm);
  roof(k, { w: 20, d: 17, y: 70.6, h: 8, lift: 3.4, ridge: 7, c: C.tileGreen, tile: 2.7, rows: 3 });
  k.box('matte', 14, 9, 10, { c: C.plaster, p: [0, 79, 0] });
  for (const x of [-7, 7]) for (const z of [-5, 5]) k.cyl('lacquer', 0.7, 0.7, 9, 8, { c: C.verm, p: [x, 79, z] });
  for (const s of [-1, 1]) shoji(k, 8, 3.4, [0, 80.4, s * 5.2], { cols: 3, rows: 2, ry: s > 0 ? 0 : Math.PI, frame: C.vermD });
  roof(k, { w: 14, d: 11.5, y: 83.2, h: 8, lift: 3, ridge: 4, c: C.tileGreen, tile: 2.4, rows: 3 });
  k.cyl('gold', 0.8, 0.25, 11, 7, { c: C.gold, p: [0, 98, 0] });
  for (let i = 0; i < 5; i++) k.torus('gold', 2.0 - i * 0.28, 0.34, 4, 14, { c: C.gold, p: [0, 94.5 + i * 1.7, 0], r: [Math.PI / 2, 0, 0] });
  const d = k.d; k.d = 0; k.with([26, 48, 4], 0, 2, () => belfryBuild(k)); k.d = d;
  crag(k, [[13, 0], [10, 24], [9, 46], [0.001, 49]], 0.1, 14, [26, 0, 4], 17);
  const R = rng(5);
  for (let i = 0; i < 32; i++) { const a = R() * TAU, t = R(), y = up(16 + t * 126), r = lerp(62, 21, Math.pow(t, 0.75)); if (Math.cos(a) > 0.66) continue; clump(k, Math.sin(a) * r, y, Math.cos(a) * r, R.range(4, 8), i, i % 6 === 0); }
}

/* ---------- exports ---------- */
/** Same names as the models in world.js. `o` is { q: 2|1|0, print, snow, lit }. */
export const models = {
  torii: (w = 15, h = 13, c = C.verm, o) => make((k) => toriiBuild(k, w, h, c), o),
  lantern: (o) => make(lanternBuild, o),
  chochin: (o) => make(chochinBuild, o),
  pagoda: (o) => make(pagodaBuild, o),
  house: (o) => make(houseBuild, o),
  stall: (o) => make(stallBuild, o),
  terrace: (o) => make(terraceBuild, o),
  wheel: (r = 4.6, n = 12, o) => make((k) => wheelBuild(k, r, n), o),
  mill: (o) => make(millBuild, o),
  belfry: (o) => make(belfryBuild, o),
  stairs: (o) => make(stairsBuild, o),
  nobori: (o) => make(noboriBuild, o),
  flag: (o) => make(flagBuild, o),
  kite: (o) => make(kiteBuild, o),
  rock: (o) => make(rockBuild, o),
  railpost: (o) => make(railpostBuild, o),
  plinth: (o) => make((k) => { k.ao = false; k.box('matte', 1, 1, 1, { c: C.stoneD, g: C.stone, p: [0, -0.5, 0], b: 0, noSnow: true, wear: 0 }); }, o, false),
  ropeRail: (len = 6, o) => make((k) => ropeRailBuild(k, len), o),
  cairn: (o) => make(cairnBuild, o),
  goat: (o) => make(goatBuild, o),
  heron: (o) => make(heronBuild, o),
  foxShrine: (o) => make(foxShrineBuild, o),
  arcade: (w = 9, o) => make((k) => arcadeBuild(k, w), o),
  boat: (sail, o) => make((k) => boatBuild(k, sail), o),
  /** Festival character n of PEOPLE, about 2.75 m tall, facing -z. */
  people: (n = 0, o) => make((k) => personBuild(k, n % KINDS.length), o),
};
export const PEOPLE = KINDS.map(({ id, colour }) => ({ id, colour }));
/** Giant landmark for course 'eight', 'river' or 'spine', standing at height o.sea. The river wheel is models.wheel(32, 16) at [0, 34, 16]. */
export function hero(id, o = {}) {
  SEA = o.sea ?? -95; K = id === 'river' ? (51 - SEA) / 146 : id === 'spine' ? (58 - SEA) / 153 : 1;
  const build = id === 'eight' ? keepBuild : id === 'river' ? aqueductBuild : templeBuild; return make((k) => { k.big = true; k.bev = 3; build(k); }, o, false);
}
