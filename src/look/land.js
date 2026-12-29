// The land under and beside the road: one height field for the whole course. It rises to meet every road that is not a
// bridge, falls away in cliffs and beaches to the sea, and never comes above the lowest road over a spot.
import * as THREE from 'three';
import { rng, lerp, clamp, smooth } from '../core.js';
import { groundBlend } from './surfaces.js';

function noise2(seed) {
  const S = 64, R = rng(seed), g = new Float32Array(S * S); for (let i = 0; i < g.length; i++) g[i] = R();
  const v = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let u = x - ix, w = y - iy; u *= u * (3 - 2 * u); w *= w * (3 - 2 * w); const a = (iy & 63) * S, b = ((iy + 1) & 63) * S, c = ix & 63, d = (ix + 1) & 63; return lerp(lerp(g[a + c], g[a + d], u), lerp(g[b + c], g[b + d], u), w); };
  return (x, y) => v(x, y) * 0.55 + v(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + v(x * 4.7, y * 4.7 + 9) * 0.15;
}

// roads: { n, px, py, pz, rx, ry, rz, wl, wr, open } flat lists of samples, open = 1 where water must pass below.
// theme: { sea, reach, hill, steep }. isles: [{ x, z, r, h }] extra hills standing in the water.
export function buildLand({ roads: F, theme, print, q, isles = [], seed = 5 }) {
  const { sea, reach, hill, steep } = theme, step = q > 0 ? 7 : 10, pad = 190;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < F.n; i++) { x0 = Math.min(x0, F.px[i]); x1 = Math.max(x1, F.px[i]); z0 = Math.min(z0, F.pz[i]); z1 = Math.max(z1, F.pz[i]); }
  const size = Math.max(x1 - x0, z1 - z0) + pad * 2, n = Math.ceil(size / step), W = n + 1, N = W * W, S = n * step; x0 = (x0 + x1) / 2 - S / 2; z0 = (z0 + z1) / 2 - S / 2;
  const cap = new Float32Array(N).fill(1e9), near = new Float32Array(N).fill(1e9), dry = new Float32Array(N).fill(1e9), wet = new Float32Array(N).fill(1e9), sum = new Float32Array(N), wgt = new Float32Array(N), H = new Float32Array(N), B = 96, m = Math.ceil(B / step);
  for (let i = 0; i < F.n; i++) {
    const X = F.px[i], Z = F.pz[i], ci = Math.round((X - x0) / step), cj = Math.round((Z - z0) / step), open = F.open[i];
    for (let j = Math.max(0, cj - m); j <= Math.min(n, cj + m); j++) for (let k = Math.max(0, ci - m); k <= Math.min(n, ci + m); k++) {
      const dx = x0 + k * step - X, dz = z0 + j * step - Z, r2 = dx * dx + dz * dz; if (r2 > B * B) continue; const v = j * W + k, r = Math.sqrt(r2), lat = clamp(dx * F.rx[i] + dz * F.rz[i], -F.wl[i], F.wr[i]), d = Math.max(0, r - (lat > 0 ? F.wr[i] : F.wl[i]));
      const y = F.py[i] + lat * F.ry[i] - (d < 2 ? 0.75 : 0.5), top = y + (d < 8 ? 0 : (d - 8) * 0.05) + (d < 20 ? 0 : (d - 20) * steep); if (top < cap[v]) cap[v] = top;
      if (d < near[v]) near[v] = d; if (open) { if (d < wet[v]) wet[v] = d; } else { if (d < dry[v]) dry[v] = d; const w = Math.exp(-r2 / 1700); sum[v] += w * F.py[i]; wgt[v] += w; }
    }
  }
  const na = noise2(seed), nb = noise2(seed + 1), nc = noise2(seed + 2);
  for (let j = 0; j <= n; j++) for (let k = 0; k <= n; k++) {
    const v = j * W + k, x = x0 + k * step, z = z0 + j * step, a = na(x / 95, z / 95), b = nb(x / 60, z / 60), c = nc(x / 21, z / 21); let h = sea - 11;
    if (dry[v] < 1e8) {
      const edge = reach * (0.45 + a * 1.1), soft = smooth(0.5, 0.62, b) * 0.5, t = (1 - smooth(edge * (0.72 - soft), edge, dry[v] + (c - 0.5) * 12)) * smooth(9, 30, wet[v] + (c - 0.5) * 14);
      const land = sum[v] / Math.max(1e-6, wgt[v]) - 0.5 + (b - 0.42) * hill * smooth(14, 60, near[v]) * 2 + (c - 0.5) * 3 * smooth(6, 24, near[v]); h = lerp(sea - 11, land, t);
    }
    for (const I of isles) { const r = Math.hypot(I.x - x, I.z - z) + (c - 0.5) * I.r * 0.7; if (r < I.r * 1.4) h = Math.max(h, lerp(sea - 11, sea + I.h * (0.8 + (b - 0.5) * 0.5), 1 - smooth(I.r * (I.soft ?? 0.7), I.r * 1.3, r))); }
    const up = h - sea; if (up > 0) h = sea + up - 3.4 * (1 - Math.exp(-up / 3.4)); else h = sea + up * 0.7; // a shelf at the water line: beaches
    if (h > sea + 6 && t2(x, z, v)) h += (c - 0.5) * 5; H[v] = Math.min(h, cap[v]);
  }
  // No lone spikes or knife ridges: a point never stands above its third highest neighbour by more than a little.
  for (let pass = 0; pass < 3; pass++) for (let j = 1; j < n; j++) for (let k = 1; k < n; k++) {
    const v = j * W + k; let a = -1e9, b = -1e9, c = -1e9; if (H[v] < sea) continue;
    for (let dj = -W; dj <= W; dj += W) for (let dk = -1; dk < 2; dk++) { if (!dj && !dk) continue; const h = H[v + dj + dk]; if (h > a) { c = b; b = a; a = h; } else if (h > b) { c = b; b = h; } else if (h > c) c = h; }
    if (H[v] > c + 2.5) H[v] = c + 2.5;
  }
  function t2(x, z, v) { return near[v] > 24; }
  const get = (k, j) => H[Math.min(n, Math.max(0, j)) * W + Math.min(n, Math.max(0, k))];
  const inside = (x, z) => x > x0 && z > z0 && x < x0 + S && z < z0 + S;
  // Height of the ground as drawn (the two triangles of a cell).
  const height = (x, z) => { const u = (x - x0) / step, w = (z - z0) / step; if (u < 0 || w < 0 || u >= n || w >= n) return sea - 11; const k = u | 0, j = w | 0, a = u - k, b = w - j, A = H[j * W + k], D = H[(j + 1) * W + k + 1]; return a > b ? A + (H[j * W + k + 1] - A) * a + (D - H[j * W + k + 1]) * b : A + (H[(j + 1) * W + k] - A) * b + (D - H[(j + 1) * W + k]) * a; };
  const slope = (x, z) => Math.hypot(height(x + 3, z) - height(x - 3, z), height(x, z + 3) - height(x, z - 3)) / 6;

  const group = new THREE.Group(), mat = groundBlend({ q, print, water: sea, shore: 2.6 }), T = Math.round(224 / step); group.name = 'land';
  for (let tj = 0; tj < n; tj += T) for (let ti = 0; ti < n; ti += T) {
    const id = new Map(), P = [], Nn = [], I = [], vert = (k, j) => { const key = j * W + k; let i = id.get(key); if (i === undefined) { id.set(key, (i = P.length / 3)); P.push(x0 + k * step, H[key], z0 + j * step); const nx = get(k - 1, j) - get(k + 1, j), nz = get(k, j - 1) - get(k, j + 1), l = Math.hypot(nx, 2 * step, nz); Nn.push(nx / l, (2 * step) / l, nz / l); } return i; };
    for (let j = tj; j < Math.min(n, tj + T); j++) for (let k = ti; k < Math.min(n, ti + T); k++) { if (Math.max(H[j * W + k], H[j * W + k + 1], H[(j + 1) * W + k], H[(j + 1) * W + k + 1]) < sea - 0.6) continue; const a = vert(k, j), b = vert(k + 1, j), c = vert(k, j + 1), d = vert(k + 1, j + 1); I.push(a, c, d, a, d, b); }
    if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setIndex(I); g.computeBoundingSphere();
    const o = new THREE.Mesh(g, mat); o.receiveShadow = q > 0; o.name = 'land'; o.userData.noCast = true; group.add(o);
  }
  // A crag that stands in the sea on its own, too steep for the height field: rock with a green top.
  const pillars = [];
  const pillar = (x, z, r, top, sd = 1, wall = null) => { // wall [nx, nz, d]: a smooth face d metres out, for a waterfall
    const R = rng(sd * 97 + 3), foot = sea - 4, hh = top - foot, A = q > 0 ? 40 : 24, ph = [R() * 6, R() * 6, R() * 6, R() * 6], rings = [[0, 0], [0.45, 0.35], [0.8, 0.1], [0.95, -0.5], [1, -2]], P = [], I = [], Y = q > 0 ? 12 : 7;
    for (let i = 1; i <= Y; i++) { const t = i / Y; rings.push([1.02 - 0.16 * Math.sin(t * 2.6) + 0.34 * t * t * t, -2 - (hh - 2) * t]); }
    rings.forEach(([k, y], j) => { for (let i = 0; i <= A; i++) { const a = (i % A) / A * Math.PI * 2, wob = 1 + 0.09 * Math.sin(a * 2 + ph[0]) + 0.07 * Math.sin(a * 3 + ph[1]) + 0.05 * Math.sin(a * 7 + ph[2]) + (j > 4 ? 0.06 * Math.sin(a * 5 + y * 0.16 + ph[3]) + 0.035 * Math.sin(a * 13 + y * 0.31) + (nc(a * 6 + x, y / 7) - 0.5) * 0.12 : 0); let dx = Math.cos(a) * r * k * wob, dz = Math.sin(a) * r * k * wob; if (wall && j > 2) { const e = dx * wall[0] + dz * wall[1] - wall[2]; if (e > 0) { dx -= wall[0] * e; dz -= wall[1] * e; } } P.push(x + dx, top + y + (j < 3 ? Math.sin(a * 2 + ph[0]) * 0.3 * k : 0), z + dz); } });
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); { const N2 = g.attributes.normal; for (let j = 0; j < rings.length; j++) { const a = j * (A + 1), b = a + A, nx = N2.getX(a) + N2.getX(b), ny = N2.getY(a) + N2.getY(b), nz = N2.getZ(a) + N2.getZ(b), l = Math.hypot(nx, ny, nz) || 1; for (const e of [a, b]) N2.setXYZ(e, nx / l, ny / l, nz / l); } for (let i = 0; i <= A; i++) N2.setXYZ(i, 0, 1, 0); }
    const o = new THREE.Mesh(g, mat); o.receiveShadow = q > 0; o.name = 'crag'; group.add(o); pillars.push({ x, z, r, top }); return o;
  };
  // How close the sea bed is to the surface, for the colour of the shallows and the foam at the edge.
  const depth = () => {
    const D = 256, d = new Uint8Array(D * D); for (let j = 0; j < D; j++) for (let k = 0; k < D; k++) { const x = x0 + ((k + 0.5) / D) * S, z = z0 + ((j + 0.5) / D) * S; let v = 1 - (sea - height(x, z)) / 6.5; for (const p of pillars) v = Math.max(v, 1 - (Math.hypot(p.x - x, p.z - z) - p.r * 1.22) / 14); d[j * D + k] = clamp(v, 0, 1) * 255; }
    const t = new THREE.DataTexture(d, D, D, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { map: t, box: [x0, z0, S] };
  };
  // Ground for planting: the height, or the top of a crag, or null over water.
  const ground = (x, z) => { for (const p of pillars) if (Math.hypot(p.x - x, p.z - z) < p.r * 0.82) return p.top - 0.1; if (!inside(x, z)) return null; const h = height(x, z); return h > sea + 1.4 ? h : null; };
  return { group, mat, height, slope, ground, pillar, depth, box: [x0, z0, S], sea };
}
