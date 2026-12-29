// The name of the game as a modelled thing: lacquer letters with gold rims on one dark plate, a cart wheel for the o, the vermilion sun behind.
//   shootLogo(studio, { w }) -> picture of the two lines; shootEmblem(studio, { w }) -> square app picture; shootParts(studio, { w }) -> layers for the page to move.
// Letters are the outlines of Dela Gothic One (SIL Open Font License 1.1, the Dela Gothic Project Authors), 500 units to the em.
// How it is built: an outline becomes a field of distances to its edge. The mesh is cut out of a fine grid along the edge, and the
// shader works out bead, groove and pillow for every pixel from that distance, so bevels are clean at any size and never break.
import * as THREE from 'three';

const GLYPH = {
  C: 'm20 180q0 90 54 142q53 52 166 52q158 0 212-109q-46-15-106-47q-14 28-46 42q-31 14-64 14q-48 0-71-26q-23-25-23-62q0-40 25-65q25-25 77-25q42 0 66 13q24 14 36 44q41-22 105-49q-25-61-83-85q-59-24-128-24q-113 0-166 48q-54 48-54 137',
  n: 'm215 0q3 74 3 136q0 22-11 34q-11 14-27 14q-16 0-28-15q-12-15-14-41q0-38 0-54q0-34 2-74l-120 0q4 72 4 136q0 64-4 137q33-1 50-1q19 0 51 1l15-73q11 40 36 59q24 19 56 19q30 0 52-13q22-13 34-36q11-23 11-51l0-72q0-66 3-106',
  f: 'm130 290q0-8 6-13q7-5 19-5l66 0l0-88q-41 3-66 4q1-94 4-188l-119 0q1 59 1 186q-11 0-36-2l0 88l35 0l0 10q0 38 16 66q16 28 45 42q28 14 65 14q29 0 59-9q-10-37-20-91l-3-16q-11 10-24 15q-14 5-24 5q-10 0-16-4q-6-2-8-8q0-2 0-6',
  u: 'm324 137q0-73 4-137q-32 2-51 2q-17 0-51-2l-14 74q-12-40-36-60q-24-19-57-19q-30 0-52 13q-22 14-33 36q-12 22-12 50l0 72q0 67-2 107l112 0q-2-73-2-145q0-22 10-36q11-12 28-12q15 0 27 13q11 14 14 38l0 11q1 40 1 54q0 35-2 77l120 0q-4-63-4-136',
  s: 'm15 42l53 72q22-16 55-26q33-9 56-9q23 0 35 6q12 7 12 17q0 8-6 12q-6 4-16 4q-7 0-15 0q-9 0-13-1q-26-3-54-3q-44 0-72 17q-28 17-28 55q0 44 42 68q41 24 122 24q39 0 79-11q41-11 71-34l-57-58q-29 15-53 21q-25 6-50 6q-18 0-30-6q-12-8-12-16q0-8 5-12q5-4 13-4q9 0 24 2q36 2 54 2q52 0 81-17q29-17 29-53q0-54-42-79q-42-24-116-24q-42 0-86 12q-43 11-81 35',
  e: 'm284 125l-162 0q4-22 19-36q16-13 45-13q21 0 40 8q18 8 29 23q33-17 89-35q-16-36-56-56q-41-21-106-21q-86 0-126 39q-41 40-41 104q0 62 41 101q40 39 126 39q50 0 88-17q38-17 58-47q20-30 20-70q0-12-2-19m-221 42l118 0q-6 16-19 26q-14 9-36 9q-24 0-40-9q-16-9-23-26',
  d: 'm344 194q0-100 3-194l-113 0l2 60q-15-34-42-49q-28-16-66-16q-32 0-58 19q-26 18-40 50q-15 32-15 70q0 37 15 70q14 34 40 54q26 20 60 20q39 0 67-16q27-16 41-50q0 28-2 91q-2 61-2 86l113 0q-3-93-3-195m-108-58q0 27-15 40q-15 12-39 12q-22 0-38-14q-15-14-15-38q0-25 14-41q14-16 38-16q25 0 40 14q15 13 15 43',
  a: 'm340 83l0-80q0-5-9-5q-12 0-31 0q-44 0-58 19q-14 19-14 49l0 12q-14-40-42-60q-28-20-70-20q-50 0-76 20q-25 20-25 59q0 33 21 51q22 18 67 26q-38 26-76 46q30 38 69 58q38 20 93 20q77 0 114-33q37-33 37-103m-220 14q30 4 74 4q19 0 26 4q8 4 8 12q0 6-8 10q-7 4-20 4q-26 0-46-8q-19-9-34-26m108-38l0 13q-12-6-26-9q-14-4-35-6l-18-4q-28-5-28-18q0-15 26-15q28 0 51 11q22 10 30 28',
  r: 'm136 199q21 75 104 75q15 0 28-2l-16-112q-36 14-58 14q-29 0-42-17q-14-17-14-45l0-33q0-35 2-79l-120 0q4 72 4 136q0 64-4 137q33-1 50-1q19 0 51 1',
  t: 'm246 184q-46 2-84 4l0-53q0-27 12-42q12-15 42-15q11 0 22 2q-2-19-2-38q0-9 0-41q-22-4-36-5q-16-1-40-1q-58 0-82 28q-24 29-24 79l0 84q-24 0-49-2l0 88q26 0 44 16q18 17 21 40l136 0q-25-35-56-56l96 0',
  迷: 'm454 100q10 1 44 6q-12-20-16-42q-4-22-6-58q-90-4-152-4q-83 0-133 8q-50 8-87 26q-24-16-72-39l-3 10q-9 37-15 59q-6 23-16 44q13 2 24 8q11 4 18 10l0 36l-30 0l0 82l136 0l0-70q52 10 88 26l-84 0l0 50q-64 20-142 33l30 87q82-20 136-38l-10 36l88 9q10-48 13-82l-81-11q-2 10-4 21l-4 16l-12-37l106 0l0 93l100 0l0-93l122 0l0-84l-86 0q40-18 102-28q-28-33-54-74m22 270q-14-56-19-84l-81 11q2 33 12 82m-242-273q20-5 40-8q-19 32-40 60m280-61q-30 19-56 45l0-46l-100 0l0 45q-28-27-58-45q44-4 106-4q56 0 108 5',
  走: 'm502 110q-11-24-15-46q-3-23-7-58q-56-4-156-4q-74 0-118 5q-44 5-76 17q-7-15-14-25q-57 21-111 25q29 46 43 90q13 44 13 80l113 0q0-44-10-86q14-5 28-7l0 108l-179 0l0 75l179 0l0 11l-160 0l0 73l160 0l0 15l116 0l0-15l160 0l0-73l-160 0l0-11l179 0l0-75l-179 0l0-14l160 0l0-83l-160 0l0-18l10 0q44 0 87 4q43 4 97 12',
  車: 'm482 370l0-70l-180 0l0-11l164 0l0-178l-164 0l0-11l180 0l0-78l-180 0l0-26l-104 0l0 26l-180 0l0 78l180 0l0 11l-164 0l0 178l164 0l0 11l-180 0l0 70l180 0l0 15l104 0l0-15m-104-132l-54 0l0-13l54 0m158 0l0 13l-54 0l0-13m-158-45l0-14l54 0l0 14m104-14l54 0l0 14l-54 0',
};const V3 = THREE.Vector3, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const col = (h) => new THREE.Color(h), GOLD = col(0xffd070), IVORY = col(0xfff6e2), HONEY = col(0xffbe50), INDIGO = col(0x232c6e), RED = col(0xc6301e), DEEP = col(0x8e1210), PINK = col(0xffb3c4), ROSE = col(0xe8507c), BLUE = col(0x2f8fb8);

/* ---------- outlines ---------- */
// Loops of points of one letter: size in metres per em, stretched upward by `tall`, turned by r and moved to x, y (the letter's own middle stays the pivot).
export function letter(ch, { size = 1, tall = 1, r = 0, x = 0, y = 0 } = {}) {
  const t = GLYPH[ch].match(/[mlq]|-?\d+/g), out = []; let i = 0, cx = 0, cy = 0, L, op; const n = () => +t[i++];
  while (i < t.length) {
    if (/[mlq]/.test(t[i])) op = t[i++];
    if (op === 'm') { out.push((L = [])); L.push([(cx += n()), (cy += n())]); } else if (op === 'l') L.push([(cx += n()), (cy += n())]);
    else { const ax = cx + n(), ay = cy + n(), bx = cx + n(), by = cy + n(), k = clamp(Math.round(Math.hypot(bx - cx, by - cy) / 9), 2, 9); for (let j = 1; j <= k; j++) { const u = j / k, v = 1 - u; L.push([v * v * cx + 2 * u * v * ax + u * u * bx, v * v * cy + 2 * u * v * ay + u * u * by]); } cx = bx; cy = by; }
  }
  let a = 1e9, b = -1e9; for (const l of out) for (const p of l) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); } const mx = (a + b) / 2, my = 140, s = size / 500, c = Math.cos(r), d = Math.sin(r);
  return out.map((l) => l.map(([px, py]) => { const u = (px - mx) * s, v = (py - my) * s * tall; return [x + u * c - v * d, y + u * d + v * c]; }));
}
const ring = (x, y, r, n = 48) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);
const slab = (x, y, w, h, r, n = 6) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([sx, sy, q]) => Array.from({ length: n + 1 }, (_, i) => { const a = ((q + i / n) * Math.PI) / 2; return [x + sx * (w / 2 - r) + Math.cos(a) * r, y + sy * (h / 2 - r) + Math.sin(a) * r]; }));

/* ---------- distance field on a grid ---------- */
const grid = (loops, pad, h) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const l of loops) for (const [x, y] of l) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } const nx = Math.ceil((c - a + 2 * pad) / h) + 1, ny = Math.ceil((d - b + 2 * pad) / h) + 1; return { x: a - pad, y: b - pad, h, nx, ny, d: new Float32Array(nx * ny).fill(-9) }; };
const segments = (loops) => loops.flatMap((l) => l.map((p, i) => { const q = l[(i + 1) % l.length]; return [p[0], p[1], q[0], q[1]]; }));
// Distance to the edge, up to R, positive inside. `inside`: known field that already has the sign.
function distance(g, seg, R, inside) {
  const { nx, ny, h } = g, D = new Float32Array(nx * ny).fill(R * R);
  for (const [ax, ay, bx, by] of seg) {
    const ux = bx - ax, uy = by - ay, l = ux * ux + uy * uy || 1e-9, i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R - g.x) / h)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + R - g.x) / h)), j0 = Math.max(0, Math.floor((Math.min(ay, by) - R - g.y) / h)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by) + R - g.y) / h));
    for (let j = j0; j <= j1; j++) for (let i = i0, k = j * nx + i0; i <= i1; i++, k++) { const px = g.x + i * h - ax, py = g.y + j * h - ay; let t = (px * ux + py * uy) / l; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = px - ux * t, dy = py - uy * t, q = dx * dx + dy * dy; if (q < D[k]) D[k] = q; }
  }
  for (let j = 0; j < ny; j++) {
    const y = g.y + j * h + 1e-6, X = []; if (!inside) { for (const [ax, ay, bx, by] of seg) if (ay > y !== by > y) X.push([ax + ((y - ay) / (by - ay)) * (bx - ax), by > ay ? 1 : -1]); X.sort((a, b) => a[0] - b[0]); }
    for (let i = 0, k = j * nx, w = 0, q = 0; i < nx; i++, k++) { const x = g.x + i * h; while (q < X.length && X[q][0] < x) w += X[q++][1]; D[k] = Math.sqrt(D[k]) * ((inside ? inside[k] > 0 : w) ? 1 : -1); }
  }
  return D;
}
// Union of two fields with a soft weld of width k.
const weld = (A, B, k) => { for (let i = 0; i < A.length; i++) { const a = A[i], b = B[i]; if (b < -0.59) continue; const q = Math.max(k - Math.abs(a - b), 0) / k; A[i] = Math.max(a, b) + q * q * k * 0.25; } };

// Closes holes: everything the outside cannot reach becomes inside.
const fill = (g) => { const { nx, d } = g, seen = new Uint8Array(d.length), Q = [0]; seen[0] = 1; while (Q.length) { const k = Q.pop(); for (const q of [k - 1, k + 1, k - nx, k + nx]) if (q >= 0 && q < d.length && !seen[q] && d[q] <= 0) { seen[q] = 1; Q.push(q); } } for (let k = 0; k < d.length; k++) if (d[k] <= 0 && !seen[k]) d[k] = 0.2; };

const blur = ({ d, nx }, n = 5) => { for (let k = 0; k < n * 2; k++) { const s = k & 1 ? nx : 1, a = Float32Array.from(d); for (let i = s; i < d.length - s; i++) d[i] = (a[i - s] + 2 * a[i] + a[i + s]) / 4; } };

// Cuts the part of the grid where the field is above 0 into triangles; gives points, triangles and the edge as pairs of points.
function cut(g) {
  const { nx, ny, h, d } = g, P = [], T = [], E = [], id = new Map(), node = (i, j) => { const k = j * nx + i; let n = id.get(k); if (n === undefined) { n = P.length; id.set(k, n); const at = (a, b) => d[clamp(b, 0, ny - 1) * nx + clamp(a, 0, nx - 1)]; P.push([g.x + i * h, g.y + j * h, (at(i + 1, j) - at(i - 1, j)) / (2 * h), (at(i, j + 1) - at(i, j - 1)) / (2 * h), d[k], k]); } return n; };
  const grad = (k, ax) => { const s = ax ? nx : 1; return ((d[k + s] ?? 0) - (d[k - s] ?? 0)) / (2 * h); };
  const edge = (a, b) => { if (d[a] < d[b]) [a, b] = [b, a]; const key = -1 - (a * nx * ny + b); let n = id.get(key); if (n === undefined) { n = P.length; id.set(key, n); const t = clamp(d[a] / (d[a] - d[b]), 0.02, 0.98), m = (u, v) => mix(u, v, t); P.push([g.x + h * m(a % nx, b % nx), g.y + h * m(Math.floor(a / nx), Math.floor(b / nx)), m(grad(a), grad(b)), m(grad(a, 1), grad(b, 1)), 0, a]); } return n; };
  const nd = (k) => node(k % nx, Math.floor(k / nx));
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx + 1, e = a + nx; if (d[a] <= 0 && d[b] <= 0 && d[c] <= 0 && d[e] <= 0) continue;
    for (const t of (i + j) & 1 ? [[a, b, c], [a, c, e]] : [[a, b, e], [b, c, e]]) {
      const s = t.map((k) => d[k] > 0), n = s[0] + s[1] + s[2]; if (!n) continue; if (n === 3) { T.push(nd(t[0]), nd(t[1]), nd(t[2])); continue; }
      const q = n === 1 ? s.indexOf(true) : s.indexOf(false); const p = t[q], u = t[(q + 1) % 3], v = t[(q + 2) % 3], x = edge(p, u), y = edge(p, v);
      if (n === 1) { T.push(nd(p), x, y); E.push([x, y]); } else { T.push(x, nd(u), nd(v), x, nd(v), y); E.push([y, x]); }
    }
  }
  return { P, T, E };
}

/* ---------- meshes ---------- */
// Every mesh carries colour and aR: gradient of the field, distance to the edge (below 0: plain part), metal of a plain part or shade of a relief.
class Bag {
  constructor() { this.p = []; this.n = []; this.c = []; this.r = []; this.i = []; }
  v(x, y, z, nx, ny, nz, c, a, b, d, w) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r, c.g, c.b); this.r.push(a, b, d, w); return this.p.length / 3 - 1; }
  // Relief: bead of width B at the edge, then a face that rises over F. z0: height of the edge, deep: thickness below it. face(x, y): colour, shade(k): 0..1 per grid point.
  relief(g, { B, F, z0 = 0, deep = 0.3, face, side, sideM = 0, shade }) {
    const { P, T, E } = cut(g), base = this.p.length / 3, up = (d) => (d < B ? Math.sqrt(Math.max(0, 1 - (1 - (2 * d) / B) ** 2)) * B * 0.5 : (d < B + F ? Math.sqrt(1 - (1 - (d - B) / F) ** 2) : 1) * F * 0.8);
    for (const [x, y, gx, gy, d, k] of P) { const l = Math.max(Math.hypot(gx, gy), 0.35), s = d < B + F ? 0.7 : 0, q = Math.hypot(1, s); this.v(x, y, z0 + up(d), (-gx / l) * (s / q), (-gy / l) * (s / q), 1 / q, face(x, y), gx, gy, d, shade ? shade[k] : 1); }
    for (const t of T) this.i.push(base + t); if (!deep) return this;
    const W = new Map(), wall = (n) => { let q = W.get(n); if (q === undefined) { const [x, y, gx, gy] = P[n], l = -Math.hypot(gx, gy) || -1, a = gx / l, b = gy / l, e = Math.min(0.05, deep * 0.3); q = this.p.length / 3; W.set(n, q); this.v(x, y, z0, a * 0.8, b * 0.8, 0.6, side, 0, 0, -1, sideM); this.v(x, y, z0 - e, a, b, 0, side, 0, 0, -1, sideM); this.v(x, y, z0 - deep + e, a, b, 0, side, 0, 0, -1, sideM); this.v(x - a * e * 0.6, y - b * e * 0.6, z0 - deep, a * 0.7, b * 0.7, -0.7, side, 0, 0, -1, sideM); } return q; };
    for (const [a, b] of E) { const u = wall(a), v = wall(b); for (let k = 0; k < 3; k++) this.i.push(u + k, u + k + 1, v + k, v + k, u + k + 1, v + k + 1); } return this;
  }
  // Any three geometry as a plain part.
  add(geo, c, metal = 0, m) { if (m) geo.applyMatrix4(m); const base = this.p.length / 3, p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) this.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), c, 0, 0, -1, metal); if (geo.index) for (const i of geo.index.array) this.i.push(base + i); else for (let i = 0; i < p.count; i++) this.i.push(base + i); geo.dispose(); return this; }
  mesh(mat) { const g = new THREE.BufferGeometry(), a = (k, v, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), n)); a('position', this.p, 3); a('normal', this.n, 3); a('color', this.c, 3); a('aR', this.r, 4); g.setIndex(this.i); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
}

/* ---------- the lacquer ---------- */
// The sky light of a sunset race is held here, the air is left out and the quality is set to high in the shader, so the logo looks the same at night, in the storm and on slow phones.
const AMB = [[1.75, 1.6, 1.58], [-0.16, -0.12, -0.08], [0.3, 0.3, 0.5], [0.3, 0.27, 0.24]].map((v) => ({ value: new V3(...v) }));
const VP = 'attribute vec4 aR; varying vec4 vR;\n', FP = '#undef Q\n#define Q 2\nuniform mat3 normalMatrix; uniform vec3 uB; uniform vec4 uRim; varying vec4 vR;\n';
const FC = /* glsl */`
float rd=vR.z, plain=step(vR.z,-.02), rw=fwidth(rd)+1e-5, bead=(1.-smoothstep(uB.x-rw,uB.x+rw*.3,rd))*(1.-plain), rs=max(length(vR.xy),.55); vec2 rg=vR.xy/rs; vec3 rn; float gr=1.;
{ float a=clamp(rd/uB.x*2.-1.,-.95,.85), b=clamp(1.-(rd-uB.x)/uB.y,0.,1.); float e=max(pow(b,uB.z)*.86,.2*(1.-smoothstep(uB.x+uB.y*.5,uB.x+uB.y*3.,rd))); vec3 f=normalize(vec3(-rg*e,sqrt(1.-e*e))); vec3 q=normalize(vec3(rg*a*mix(1.,.8,step(0.,a)),sqrt(1.-a*a))); rn=mix(f,q,bead); gr=mix(1.-.5*pow(b,5.),1.-.7*smoothstep(.25,.95,a),bead)*vR.w; gr=mix(gr*(1.-3.*bead*(1.-bead)),1.,plain); }
diffuseColor.rgb=mix(diffuseColor.rgb,uRim.rgb,bead); float metal=mix(bead*uRim.w,vR.w,plain); diffuseColor.rgb*=gr;`;
export function lacquer(B, F, { rim = GOLD, rimM = 1, pow = 1.5, rough = 0.34, coat = 1 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: coat, clearcoatRoughness: 0.06, roughness: rough }), u = { uB: { value: new V3(B, F, pow) }, uRim: { value: new THREE.Vector4(rim.r, rim.g, rim.b, rimM) } };
  const after = (s, k, t) => s.replace(`#include <${k}>`, `#include <${k}>\n${t}`);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); AMB.forEach((v, i) => (s.uniforms['uAmb' + i] = v)); s.uniforms.uAirK = { value: new THREE.Vector4() }; s.vertexShader = VP + after(s.vertexShader, 'begin_vertex', 'vR=aR;');
    let f = FP + s.fragmentShader; f = after(f, 'color_fragment', FC); f = after(f, 'metalnessmap_fragment', 'metalnessFactor=metal; roughnessFactor=mix(roughnessFactor,.28,metal);'); f = after(f, 'clearcoat_normal_fragment_maps', 'if(plain<.5){ normal=normalize(normalMatrix*rn); clearcoatNormal=normal; }');
    f = after(f, 'lights_physical_fragment', 'material.clearcoat*=(1.-metal*.7)*gr; totalEmissiveRadiance+=diffuseColor.rgb*metal*vec3(.2,.17,.13);\nfloat gl=dot(normal,normalize(vec3(-.42,.66,.62))); totalEmissiveRadiance+=vec3(1.,.93,.82)*smoothstep(.955,.985,gl)*mix(1.4,.6,metal)*gr;'); s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'logo3d'; return m;
}

/* ---------- the parts ---------- */
const TALL = 1.32, D = Math.PI / 180;
// Letter, x, y, size, turn in degrees; o is the wheel with x, y, radius, z.
const PLAN = [['C', -4.59, 1.12, 2, 14.4], ['o', -2.91, 1.35, 0.7, 0.24], ['n', -1.53, 1.52, 1.86, -3.5], ['f', -0.43, 1.38, 1.8, 6.4], ['u', 0.6, 1.52, 1.86, -4.6], ['s', 1.9, 1.29, 1.9, 4.2], ['e', 3.27, 1.45, 1.9, -10.1], ['d', 4.61, 1.2, 1.8, -9.4], ['C', -3.06, -1.18, 2.75, 10.2], ['a', -0.75, -0.82, 2.9, -5.5], ['r', 1.07, -1.01, 2.9, 4.2], ['t', 2.42, -1.04, 2.65, -6.7], ['s', 4.13, -1.11, 2.9, -11]];
// The square sign: a C that holds the wheel; wheel as x, y, radius, z.
const BADGE = [['C', -0.1, -0.46, 3.95, 4], ['o', 0.72, -0.02, 0.8, 0.5]];
const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n).rotateX(Math.PI / 2);
const arc = (cx, cy, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX')), new V3(1, 1, 1));

// The ox-cart wheel, facing +z, radius 1.
function wheel(bag, spokes = 8) {
  const r = 0.66, q = 0.05;
  bag.add(lathe([[1, -0.3], [1, 0.1], ...arc(1 - q, 0.12, q, 0, Math.PI, 10), [1 - 2 * q, 0.05], [r + 2 * q, 0.05], ...arc(r + q, 0.12, q, 0, Math.PI, 10), [r, -0.3]], 64), GOLD, 1);
  bag.add(lathe([[1 - 2 * q, 0.06], ...arc(1 - 2 * q - 0.06, 0.14, 0.06, 0, Math.PI / 2, 6), ...arc(r + 2 * q + 0.06, 0.14, 0.06, Math.PI / 2, Math.PI, 6), [r + 2 * q, 0.06]], 64), IVORY);
  for (let i = 0; i < spokes; i++) bag.add(lathe([[0.07, 0.2], [0.07, 0.3], [0.1, 0.36], [0.07, 0.42], [0.06, 0.56], [0.09, r + 0.02]], 14).rotateX(-Math.PI / 2), IVORY, 0, at(0, 0, 0.06, 0, 0, ((i + 0.5) / spokes) * TAU));
  bag.add(lathe([[0.3, -0.1], ...arc(0.24, 0.2, 0.06, 0, Math.PI, 8), [0.18, 0.1]], 40), GOLD, 1); bag.add(lathe([[0.19, 0.1], ...arc(0, 0.16, 0.19, 0, Math.PI / 2, 9)].map(([x, y]) => [Math.max(x, 0), y]), 40), RED);
}

// A cherry blossom of radius 1, facing +z.
function blossom(bag, m) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, c = Math.cos(a), s = Math.sin(a), R = [[0.1, 0], [0.3, 0.26], [0.62, 0.4], [0.88, 0.27], [0.99, 0.11], [0.88, 0], [0.99, -0.11], [0.88, -0.27], [0.62, -0.4], [0.3, -0.26]];
    const L = [new THREE.CatmullRomCurve3(R.map(([x, y]) => new V3(x * c - y * s, x * s + y * c, 0)), true).getPoints(40).slice(0, -1).map((p) => [p.x, p.y])], g = grid(L, 0.1, 0.05), q = bag.p.length; g.d = distance(g, segments(L), 0.4); blur(g, 1);
    bag.relief(g, { B: 0.01, F: 0.2, z0: 0, deep: 0.1, side: PINK, face: (x, y) => PINK.clone().lerp(ROSE, ss(0.5, 0.1, Math.hypot(x, y))) }); for (let k = q; k < bag.p.length; k += 3) bag.p[k + 2] += (bag.p[k] * c + bag.p[k + 1] * s) * 0.3 + (bag.p[k] * -s + bag.p[k + 1] * c) * 0.12;
  }
  bag.add(new THREE.SphereGeometry(0.17, 16, 10), GOLD, 1, at(0, 0, 0.1));
}

const dome = (r, R, z, n) => { const c = z - Math.sqrt(R * R - r * r), a = Math.acos(r / R); return arc(0, c, R, a, Math.PI / 2, n).map(([x, y]) => [Math.max(x, 0), y]); };
// Vermilion sun with a gold ring, radius r.
const sunMesh = (mat, r) => new Bag().add(lathe([[r, -0.3], ...arc(r - 0.11, 0, 0.11, 0, Math.PI, 10), [r - 0.22, -0.05]], 96), GOLD, 1).add(lathe([[r - 0.21, -0.06], ...dome(r - 0.27, r * 3.1, -0.05, 24)], 96), RED).mesh(mat);
// One relief letter per entry of the plan, and the plate that hugs them all: outlines swollen by `grow`, welded, holes closed, edge smoothed.
const loopsOf = (plan) => plan.map(([c, x, y, s, r]) => (c === 'o' ? [ring(x, y, s)] : letter(c, { size: s, tall: TALL, r: r * D, x, y })));
function letterMesh(mat, loops, [, x, y, s, r]) {
  const g = grid(loops, 0.06, 0.034), sn = Math.sin(r * D), cs = Math.cos(r * D); g.d = distance(g, segments(loops), 0.4); blur(g, 3);
  return new Bag().relief(g, { B: 0.085, F: 0.13, z0: 0.42, deep: 0.46, side: RED, face: (px, py) => IVORY.clone().lerp(HONEY, ss(0.12, -0.34, (-(px - x) * sn + (py - y) * cs) / s)) }).mesh(mat);
}
function plateMesh(mat, list, grow) {
  const g = grid(list.flat(), 0.62, 0.055), U = new Float32Array(g.d.length).fill(-0.7); for (const l of list) weld(U, distance(g, segments(l), 0.6), 0.5);
  const near = Float32Array.from(U), d0 = (g.d = U.map((v) => v + grow)); fill(g); blur(g); const { P, E } = cut(g); g.d = distance(g, E.map(([a, b]) => [P[a][0], P[a][1], P[b][0], P[b][1]]), 0.4, d0); blur(g, 2);
  return new Bag().relief(g, { B: 0.1, F: 0.12, z0: -0.06, deep: 0.55, side: DEEP, face: () => INDIGO, shade: near.map((v) => mix(0.45, 1, ss(-0.02, 0.24, -v))) }).mesh(mat);
}
// kind: 'wide' (the two lines) or 'emblem' (square). Children are named: sun, plate, blossom, sweet, letter0.., wheel, tag. Call userData.dispose() afterwards.
export function logoSet(kind = 'wide') {
  const root = new THREE.Group(), wide = kind !== 'emblem', LP = lacquer(0.085, 0.13), PM = lacquer(0.1, 0.12), BM = lacquer(0.01, 0.2, { rim: PINK, rimM: 0, pow: 1.2, rough: 0.5, coat: 0.5 }), plan = wide ? PLAN : BADGE, loops = loopsOf(plan);
  const put = (m, name, p, r = [0, 0, 0], s = 1, order = 0) => { m.name = name; m.position.set(...p); m.rotation.set(...r); m.scale.setScalar(s); m.renderOrder = order; root.add(m); return m; };
  plan.forEach((q, i) => { if (q[0] !== 'o') put(letterMesh(LP, loops[i], q), 'letter' + i, [0, 0, 0]); else { const W = new Bag(); wheel(W); put(W.mesh(LP), 'wheel', [q[1], q[2], q[4]], [-0.12, 0.16, 0.2], q[3] + 0.03); } });
  put(plateMesh(PM, loops, wide ? 0.28 : 0.2), 'plate', [0, 0, 0], undefined, 1, 8);
  put(sunMesh(PM, wide ? 3.05 : 2.6), 'sun', wide ? [0.05, 0.86, -0.95] : [0, 0, -0.95], undefined, 1, 9);
  const F = new Bag(); blossom(F); const f = F.mesh(BM); for (const [x, y, r, a] of wide ? [[4.42, 2.42, 0.5, 0.2], [3.72, 2.62, 0.28, 0.9], [-1.55, -2.36, 0.36, 0.6]] : [[1.72, -1.72, 0.66, 0.3], [0.95, -2.2, 0.38, 0.9]]) put(new THREE.Mesh(f.geometry, BM), 'blossom', [x, y, 0.12], [-0.15, 0.1, a], r).castShadow = true;
  if (wide) {
    // the lacquer tag and the snail-shell sweet
    const T = new Bag(), K = new Bag(), tl = [slab(0, 0, 1.02, 2.4, 0.2)], tg = grid(tl, 0.06, 0.04); tg.d = distance(tg, segments(tl), 0.4); T.relief(tg, { B: 0.085, F: 0.12, deep: 0.3, side: DEEP, face: () => RED });
    [...'迷走車'].forEach((c, i) => { const l = letter(c, { size: 0.7, tall: 0.95, y: 0.72 - i * 0.69 }), k = grid(l, 0.05, 0.015); k.d = distance(k, segments(l), 0.1); K.relief(k, { B: 0.004, F: 0.04, z0: 0.14, deep: 0.06, side: IVORY, face: () => IVORY }); });
    put(T.mesh(LP), 'tag', [-4.68, -1.72, 0.25], [0, 0.1, 0.12]).add(K.mesh(lacquer(0.004, 0.04, { rim: IVORY, rimM: 0 })));
    const pts = Array.from({ length: 90 }, (_, i) => { const u = i / 89, a = u * 2.6 * TAU, q = 0.03 + u * 0.4; return new V3(Math.cos(a) * q, Math.sin(a) * q, 0.27 - u * u * 0.12); });
    put(new Bag().add(lathe([[0.6, -0.2], [0.6, 0], ...arc(0.55, 0.05, 0.05, 0, Math.PI, 8), [0.49, 0.03]]), GOLD, 1).add(lathe([[0.5, 0], ...dome(0.5, 0.68, 0.02, 10)]), BLUE).add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 0.062, 8), IVORY).mesh(LP), 'sweet', [5.12, -0.12, 0.2], [-0.1, -0.2, 0], 0.88);
  }
  root.userData.dispose = () => root.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); q.material.dispose(); } }); return root;
}

/* ---------- pictures ---------- */
const WIDE = 1.75, VIEW = { pos: [0, -4.9, 20], at: [0, 0.17, 0], fov: 18.5, size: 6, light: 0xfff0dc, keep: false, aspect: WIDE }, SQUARE = { ...VIEW, pos: [0, -3, 20], at: [0, -0.16, 0], fov: 15.3, size: 3.4, aspect: 1, ss: 2 };
const using = (kind, f) => { const s = logoSet(kind); try { return f(s); } finally { s.userData.dispose(); } };
export const shootLogo = (studio, { w = 900, ...o } = {}) => using('wide', (s) => studio.shoot(s, { ...VIEW, ss: w < 500 ? 2 : 1.5, w: Math.round(w), h: Math.round(w / WIDE), ...o }));
export const shootEmblem = (studio, { w = 256, ...o } = {}) => using('emblem', (s) => studio.shoot(s, { ...SQUARE, w, h: w, ...o }));

// The same picture in layers, back to front: { w, h, parts: [{ name, x, y, w, h, cx, cy, pic, frames? }] }. x, y, w, h are fractions of the whole picture, from its top left;
// cx, cy is the middle of the part's own box in the whole. `back` holds sun and plate with the shadows of everything on them. frames: the wheel turned bit by bit, a full loop looks endless.
export const shootParts = (studio, { w = 900, frames = 0, ...o } = {}) => using('wide', (set) => {
  const W = Math.round(w), H = Math.round(w / WIDE), opt = { ...VIEW, ss: w < 500 ? 2 : 1.5, ...o }, cam = new THREE.PerspectiveCamera(opt.fov, WIDE, 0.1, 400), v = new V3(), kids = [...set.children], back = (m) => m.name === 'sun' || m.name === 'plate', ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), own = new Map(), swap = (hide) => set.traverse((m) => { if (!m.isMesh) return; let k = m; while (k.parent !== set) k = k.parent; if (!own.has(m)) own.set(m, m.material); m.material = hide && !back(k) ? ghost : own.get(m); });
  cam.position.set(...opt.pos); cam.lookAt(...opt.at); cam.updateMatrixWorld(); set.updateMatrixWorld(true);
  const parts = [], shot = (name, list) => {
    let a = 1, b = 1, c = 0, d = 0; for (const k of list) k.traverse((m) => { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).project(cam); a = Math.min(a, v.x * 0.5 + 0.5); c = Math.max(c, v.x * 0.5 + 0.5); b = Math.min(b, 0.5 - v.y * 0.5); d = Math.max(d, 0.5 - v.y * 0.5); } });
    const x = Math.max(0, Math.floor(a * W) - 2), y = Math.max(0, Math.floor(b * H) - 2), pw = Math.min(W, Math.ceil(c * W) + 2) - x, ph = Math.min(H, Math.ceil(d * H) + 2) - y, q = { name, x: x / W, y: y / H, w: pw / W, h: ph / H, cx: (a + c) / 2, cy: (b + d) / 2 }, one = () => studio.shoot(set, { ...opt, w: pw, h: ph, crop: [q.x, q.y, q.w, q.h] });
    for (const k of kids) k.visible = list.includes(k) || name === 'back'; q.pic = one(); if (name === 'wheel' && frames) q.frames = Array.from({ length: frames }, (_, i) => { list[0].rotation.z = 0.2 - (i / frames) * (TAU / 8); return one(); }); parts.push(q);
  };
  swap(true); shot('back', kids.filter(back)); swap(false); let n = 0;
  for (const g of ['blossom', 'sweet', 'letter', 'wheel', 'tag']) for (const k of kids) if (k.name.startsWith(g)) shot(g === 'blossom' ? g + n++ : k.name, [k]);
  ghost.dispose(); return { w: W, h: H, parts };
});

export async function pictures(studio) {
  const only = globalThis.ONLY || '', out = [], put = (name, f) => { if (!name.includes(only)) return; const t = performance.now(), pic = f(); if (pic.parts) { const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = pic.w; cv.height = pic.h; for (const p of pic.parts) { c.drawImage((p.frames?.[1] || p.pic).canvas, p.x * pic.w, p.y * pic.h); } out.push({ name, pic: { canvas: cv, w: pic.w, h: pic.h }, layout: pic.parts.map(({ pic: _, frames: f, ...r }) => ({ ...r, frames: f?.length })) }, { name: 'logo:back', pic: pic.parts[0].pic }); } else out.push({ name, pic, ms: 0 }); out[out.length - 1].ms = Math.round(performance.now() - t); };
  put('logo:big', () => shootLogo(studio, { w: 900 })); put('logo:small', () => shootLogo(studio, { w: 380 })); put('emblem', () => shootEmblem(studio)); put('logo:parts', () => shootParts(studio, { w: 900, frames: 4 })); return out;
}
