// Procedural surfaces: tileable textures from typed arrays, and the materials of land, road and kerb.
// ormMap: R occlusion, G roughness, B height. Tintable surfaces are near white and take their colour from the material.
import * as THREE from 'three';
import { lampsLit } from './prints.js';
import { rng, clamp, sat, lerp, smooth, TAU } from '../core.js';

/* ---------- tileable field toolkit ---------- */
let N = 256; // size of the surface being made
const field = (v = 0) => { const a = new Float32Array(N * N); if (v) a.fill(v); return a; };
const wrap = (i, n) => ((i % n) + n) % n;
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
// periodic gradient noise added into `out`; fx, fy are whole cells per tile
function perlin(out, fx, fy, seed, amp) {
  const R = rng(seed * 7919 + fx * 31 + fy), gx = new Float32Array(fx * fy), gy = new Float32Array(fx * fy);
  for (let i = 0; i < gx.length; i++) { const a = R() * TAU; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const C0 = new Int32Array(N), C1 = new Int32Array(N), TX = new Float32Array(N), SX = new Float32Array(N);
  for (let x = 0; x < N; x++) { const px = (x * fx) / N, ix = px | 0; C0[x] = ix % fx; C1[x] = (ix + 1) % fx; TX[x] = px - ix; SX[x] = fade(px - ix); }
  for (let y = 0, i = 0; y < N; y++) {
    const py = (y * fy) / N, iy = py | 0, ty = py - iy, sy = fade(ty), r0 = (iy % fy) * fx, r1 = ((iy + 1) % fy) * fx;
    for (let x = 0; x < N; x++, i++) {
      const c0 = C0[x], c1 = C1[x], tx = TX[x], sx = SX[x];
      const a = gx[r0 + c0] * tx + gy[r0 + c0] * ty, b = gx[r0 + c1] * (tx - 1) + gy[r0 + c1] * ty;
      const c = gx[r1 + c0] * tx + gy[r1 + c0] * (ty - 1), d = gx[r1 + c1] * (tx - 1) + gy[r1 + c1] * (ty - 1);
      const u = a + (b - a) * sx, v = c + (d - c) * sx;
      out[i] += (u + (v - u) * sy) * amp;
    }
  }
  return out;
}
// fractal noise around 0.5, roughly 0..1. Each shape is computed once; a seed only shifts it (it tiles, so any shift does).
const NOISE = new Map(); let sweeping = false; // emptied once start-up is over
function fbm(fx, fy, oct, seed, gain = 0.5) {
  const key = [N, fx, fy, oct, gain].join();
  let base = NOISE.get(key);
  if (!base) {
    base = field(0.5); let a = 0.75;
    for (let k = 0, x = fx, y = fy; k < oct && x <= N && y <= N; k++, x *= 2, y *= 2, a *= gain) perlin(base, x, y, 7 + k * 13, a);
    NOISE.set(key, base);
  }
  const o = new Float32Array(N * N), dx = (seed * 97) % N, dy = (seed * 57) % N;
  for (let y = 0; y < N; y++) { const row = ((y + dy) % N) * N; o.set(base.subarray(row + dx, row + N), y * N); o.set(base.subarray(row, row + dx), y * N + N - dx); }
  return o;
}
// periodic cell noise: nearest and second distance (in cells), a random id per cell and the offset to the point
function worley(cx, cy, seed, jit = 0.9) {
  const R = rng(seed * 104729 + 5), n = cx * cy, px = new Float32Array(n), py = new Float32Array(n), id = new Float32Array(n);
  for (let i = 0; i < n; i++) { px[i] = 0.5 + (R() - 0.5) * jit; py[i] = 0.5 + (R() - 0.5) * jit; id[i] = R(); }
  const d1 = field(), d2 = field(), ids = field(), ox = field(), oy = field();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x * cx) / N, v = (y * cy) / N, iu = u | 0, iv = v | 0, i = y * N + x; let a = 9, b = 9, k = 0, ax = 0, ay = 0;
    for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) {
      const c = wrap(iv + j, cy) * cx + wrap(iu + l, cx), dx = u - (iu + l + px[c]), dy = v - (iv + j + py[c]), d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; k = c; ax = dx; ay = dy; } else if (d < b) b = d;
    }
    d1[i] = Math.sqrt(a); d2[i] = Math.sqrt(b); ids[i] = id[k]; ox[i] = ax; oy[i] = ay;
  }
  return { d1, d2, id: ids, ox, oy };
}
// bilinear wrapped read at pixel coordinates
function at(a, x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, x0 = wrap(ix, N), x1 = wrap(ix + 1, N), y0 = wrap(iy, N) * N, y1 = wrap(iy + 1, N) * N;
  return lerp(lerp(a[y0 + x0], a[y0 + x1], fx), lerp(a[y1 + x0], a[y1 + x1], fx), fy);
}
/* ---------- the paint set: colour (sRGB 0..255), height 0..1, roughness 0..1 ---------- */
const sheet = () => ({ c: new Float32Array(N * N * 3), h: field(), r: field(0.8) });
const put = (s, i, col, k = 1) => { s.c[i * 3] = col[0] * k; s.c[i * 3 + 1] = col[1] * k; s.c[i * 3 + 2] = col[2] * k; };
const blend = (s, i, col, a) => { if (a <= 0) return; if (a > 1) a = 1; const c = s.c, j = i * 3; c[j] += (col[0] - c[j]) * a; c[j + 1] += (col[1] - c[j + 1]) * a; c[j + 2] += (col[2] - c[j + 2]) * a; };
const mul = (s, i, k) => { s.c[i * 3] *= k; s.c[i * 3 + 1] *= k; s.c[i * 3 + 2] *= k; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ramp = (stops, t) => { t = sat(t) * (stops.length - 1); const i = Math.min(stops.length - 2, t | 0); return mix3(stops[i], stops[i + 1], t - i); };
const each = (f) => { for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) f(i, x, y, x / N, y / N); };
// a tapered stroke (blade, straw, hair, scratch) from tile coords, wrapped; fn(i, t along 0..1, side -1..1, cover)
function stroke(x, y, ang, len, wid, bend, fn) {
  x *= N; y *= N; len *= N; wid = Math.max(0.6, wid * N);
  const steps = Math.ceil(len), reach = Math.ceil(wid);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps, a = ang + bend * (t - 0.5), w = wid * (1 - t * 0.8) * 0.5 + 0.35, nx = -Math.sin(a), ny = Math.cos(a);
    for (let k = -reach; k <= reach; k++) {
      const c = sat(w - Math.abs(k) + 0.5); if (!c) continue;
      fn(wrap(Math.round(y + ny * k), N) * N + wrap(Math.round(x + nx * k), N), t, k / (w + 0.5), c);
    }
    x += Math.cos(a); y += Math.sin(a);
  }
}

/* ---------- the surfaces ---------- */
// running-bond boards along u, `rows` of them across v
function boards(rows, o) {
  const s = sheet(), R = rng(o.seed), grain = fbm(3, 96, 4, o.seed, 0.6), warp = fbm(4, 4, 3, o.seed + 9), fine = fbm(24, 128, 2, o.seed + 3), stain = fbm(5, 5, 4, o.seed + 5);
  const B = [];
  for (let j = 0; j < rows; j++) { const a = R(), b = a + 0.35 + R() * 0.3; B.push({ cuts: [a, b % 1], tone: [R(), R()], shift: [R() * N, R() * N], knot: [R(), R.range(0.3, 0.7), R() < 0.7 ? R.range(0.012, 0.028) : 0] }); }
  each((i, x, y, u, v) => {
    const py = v * rows, j = py | 0, t = py - j, b = B[j], [c0, c1] = b.cuts, seg = wrap(u - c0, 1) < wrap(c1 - c0, 1) ? 0 : 1;
    const du = Math.min(wrap(u - c0, 1), wrap(c0 - u, 1), wrap(u - c1, 1), wrap(c1 - u, 1)), edgeV = Math.min(t, 1 - t) / rows, edge = Math.min(du, edgeV);
    let kx = wrap(u - b.knot[0] + 0.5, 1) - 0.5, ky = (t - b.knot[1]) / rows; const kr = b.knot[2] ? Math.hypot(kx * 0.45, ky) / b.knot[2] : 9, knot = sat(1.6 - kr);
    const gy = y + b.shift[seg] + (warp[i] - 0.5) * N * 0.09 + (knot > 0 ? Math.sign(ky) * knot * N * 0.014 : 0);
    const g = at(grain, x, gy), ring = 0.5 + 0.5 * Math.sin(g * 34), tone = b.tone[seg];
    let col = ramp(o.cols, tone * 0.7 + (g - 0.5) * 0.9 + 0.15);
    put(s, i, col, 0.9 + ring * 0.16 + (at(fine, x, gy) - 0.5) * 0.35);
    blend(s, i, o.cols[0], sat(1.4 - kr * 1.1) * 0.85);
    mul(s, i, 1 + (stain[i] - 0.5) * o.stain);
    const bevel = smooth(0, 0.011, edge), gap = smooth(0.0022, 0.0042, edge);
    s.h[i] = bevel * (0.82 + ring * 0.05 + (tone - 0.5) * 0.12) * (0.4 + 0.6 * gap) + (g - 0.5) * 0.12 - knot * 0.05;
    mul(s, i, 0.3 + 0.7 * gap);
    blend(s, i, o.wear, smooth(0.035, 0.004, edge) * gap * sat(stain[i] * 2.2 - 0.8) * 0.45);
    s.r[i] = o.rough + (g - 0.5) * 0.2 + (1 - gap) * 0.3 - (stain[i] - 0.5) * 0.25;
    // nail heads near the ends
    const nd = Math.hypot(du - 0.022, (Math.abs(t - 0.5) - 0.28) / rows);
    if (o.nails && nd < 0.008) { const a = smooth(0.008, 0.005, nd); blend(s, i, o.nails, a); s.h[i] += a * 0.06; s.r[i] -= a * 0.25; }
  });
  return s;
}
const step01 = (v, at) => (v > at ? 1 : 0);
const MAKERS = {
  asphalt() {
    const s = sheet(), w = worley(110, 110, 3), w2 = worley(48, 48, 8), blot = fbm(4, 4, 5, 11), grit = fbm(128, 128, 2, 12), crk = worley(3, 3, 21), wob = fbm(12, 12, 4, 22), cm = fbm(3, 3, 3, 23);
    each((i, x, y) => {
      const stone = smooth(0.62, 0.3, w.d1[i]), id = w.id[i], big = smooth(0.34, 0.22, w2.d1[i]) * (w2.id[i] > 0.55 ? 1 : 0);
      const k = 0.93 + (blot[i] - 0.5) * 0.3 + (grit[i] - 0.5) * 0.35;
      put(s, i, [104, 105, 112], k);
      blend(s, i, id > 0.92 ? [196, 186, 172] : id > 0.78 ? [150, 142, 138] : id < 0.3 ? [68, 70, 80] : [118, 119, 126], stone * 0.6);
      blend(s, i, [158, 150, 142], big * 0.55);
      const ox = x + (wob[i] - 0.5) * N * 0.16, oy = y + (wob[wrap(y + 37, N) * N + wrap(x + 91, N)] - 0.5) * N * 0.16;
      const crack = smooth(0.026, 0.008, at(crk.d2, ox, oy) - at(crk.d1, ox, oy)) * smooth(0.5, 0.62, cm[i]);
      blend(s, i, [48, 46, 52], crack * 0.9);
      s.h[i] = 0.35 + stone * 0.4 * (0.5 + id * 0.5) + big * 0.25 + (grit[i] - 0.5) * 0.3 - crack * 0.15;
      s.r[i] = 0.86 - stone * 0.14 - big * 0.1 - crack * 0.4;
    });
    return s;
  },
  wood: () => boards(8, { seed: 41, cols: [[88, 54, 36], [138, 94, 60], [172, 126, 82], [190, 152, 108]], stain: 0.45, rough: 0.7, wear: [208, 178, 136], nails: [62, 58, 62] }),
  kawara() {
    const s = sheet(), C = 6, Rw = 6, R = rng(91), id = new Float32Array(C * Rw).map(() => R()), m = fbm(6, 6, 5, 92), g = fbm(32, 32, 2, 93);
    each((i, x, y, u, v) => {
      const px = u * C, c = px | 0, t = px - c, round = t < 0.42, k = round ? (t - 0.21) / 0.21 : (t - 0.71) / 0.29;
      const py = v * Rw + (round ? 0.5 : 0), j = py | 0, f = py - j, tid = id[(j % Rw) * C + c];
      // the lower edge of each tile (small f) stands proud and throws the step shadow
      const prof = round ? 0.52 + 0.42 * Math.sqrt(Math.max(0, 1 - k * k)) : 0.16 + 0.2 * k * k;
      const lip = round ? smooth(0, 0.035, f) : smooth(0, 0.05, f);
      s.h[i] = prof + (1 - f) * 0.16 * lip + (round ? (f < 0.1 ? 0.04 : 0) : 0) + (g[i] - 0.5) * 0.03;
      put(s, i, ramp([[60, 70, 92], [84, 96, 116], [108, 118, 132]], tid * 0.8 + (m[i] - 0.5) * 0.8 + 0.1), 0.95 + (g[i] - 0.5) * 0.25);
      blend(s, i, [112, 128, 78], smooth(0.78, 0.9, m[i] + (round ? 0 : 0.04)) * 0.35);
      mul(s, i, (0.45 + 0.55 * lip) * (round ? 1 : 0.6 + 0.4 * sat(1 - k * k * 0.7)) * (1 - 0.25 * smooth(0.8, 1, f)));
      blend(s, i, [176, 186, 200], round && f < 0.09 && f > 0.035 ? 0.3 : 0);
      s.r[i] = 0.38 + (m[i] - 0.5) * 0.45 + (1 - lip) * 0.3;
    });
    return s;
  },
  cobble() {
    const s = sheet(), w = worley(6, 6, 101, 0.8), wob = fbm(9, 9, 3, 102), g = fbm(32, 32, 3, 103), m = fbm(4, 4, 3, 104);
    each((i, x, y) => {
      const ox = x + (wob[i] - 0.5) * N * 0.06, oy = y + (at(wob, x + N * 0.37, y + N * 0.11) - 0.5) * N * 0.06;
      const e = at(w.d2, ox, oy) - at(w.d1, ox, oy), id = w.id[wrap(Math.round(oy), N) * N + wrap(Math.round(ox), N)], st = smooth(0.05, 0.11, e);
      const dome = smooth(0.05, 0.42, e);
      put(s, i, ramp([[160, 150, 146], [184, 170, 154], [198, 180, 154], [166, 164, 168]], id), 0.93 + (g[i] - 0.5) * 0.22 + dome * 0.09);
      const moss = smooth(0.48, 0.7, m[i]);
      blend(s, i, mix3([112, 94, 74], [110, 138, 58], moss), 1 - st);
      blend(s, i, [126, 148, 70], st * moss * smooth(0.2, 0.08, e) * 0.5);
      s.h[i] = st * (0.42 + dome * 0.46 + (id - 0.5) * 0.08 + (g[i] - 0.5) * 0.07) + (1 - st) * 0.14;
      s.r[i] = st ? 0.6 + (g[i] - 0.5) * 0.18 : 0.95;
    });
    return s;
  },
  cliff() {
    const s = sheet(), wob = fbm(3, 3, 4, 121), ridge = fbm(5, 9, 4, 122), g = fbm(32, 32, 3, 123), w = worley(5, 2, 124), R = rng(125);
    const bands = []; let v = 0; while (v < 0.97) { const t = R.range(0.1, 0.22); bands.push([v, Math.min(1, v + t), R(), R()]); v += t; } bands[bands.length - 1][1] = 1;
    each((i, x, y, u, v0) => {
      const vv = wrap(v0 + (wob[i] - 0.5) * 0.16 + (ridge[i] - 0.5) * 0.02, 1); let b = bands[0]; for (const q of bands) if (vv >= q[0]) b = q;
      const t = (vv - b[0]) / (b[1] - b[0]), ox = x + (ridge[i] - 0.5) * N * 0.12, oy = y + (g[i] - 0.5) * N * 0.02;
      const crack = smooth(0.07, 0.01, at(w.d2, ox, oy) - at(w.d1, ox, oy)), r = 1 - Math.abs(ridge[i] - 0.5) * 2;
      put(s, i, ramp([[180, 148, 116], [200, 168, 128], [218, 190, 146], [190, 166, 138], [202, 150, 112]], b[2]), 0.94 + (ridge[i] - 0.5) * 0.26 + (g[i] - 0.5) * 0.12 + t * 0.1);
      mul(s, i, (1 - crack * 0.18) * (0.84 + 0.16 * smooth(0, 0.24, t)));
      blend(s, i, [236, 214, 180], smooth(0.84, 0.97, t) * 0.4);
      blend(s, i, [118, 144, 68], smooth(0.9, 0.99, t) * smooth(0.52, 0.66, wob[i]) * (b[3] > 0.65 ? 1 : 0));
      s.h[i] = 0.25 + smooth(0, 0.22, t) * (0.3 + b[3] * 0.26) + (r - 0.6) * 0.18 + (g[i] - 0.5) * 0.05 - crack * 0.1;
      s.r[i] = 0.9;
    });
    return s;
  },
  grass() {
    const s = sheet(), R = rng(131), m = fbm(5, 5, 5, 132), g = fbm(64, 64, 3, 133), soil = fbm(7, 7, 4, 134);
    each((i) => { put(s, i, mix3([102, 146, 50], [126, 164, 56], m[i]), 0.96 + (g[i] - 0.5) * 0.16); blend(s, i, [146, 118, 76], smooth(0.72, 0.84, soil[i]) * 0.55); s.h[i] = 0.15 + (g[i] - 0.5) * 0.25; s.r[i] = 0.92; });
    const tones = [[110, 160, 52], [128, 176, 58], [146, 188, 66], [104, 152, 54], [158, 188, 74]];
    for (let n = 0; n < 2100; n++) {
      const x = R(), y = R(), i0 = ((y * N) | 0) * N + ((x * N) | 0); if (soil[i0] > 0.65 && R() < 0.88) continue;
      const col = tones[Math.min(4, (sat(m[i0] * 1.8 - 0.4 + (R() - 0.5) * 0.7) * 5) | 0)], lift = R();
      stroke(x, y, Math.PI / 2 + R.range(-1.3, 1.3), R.range(0.03, 0.065), R.range(0.008, 0.015), R.range(-1, 1), (i, t, side, c) => { const h = 0.25 + lift * 0.3 + t * 0.4; if (h < s.h[i]) return; blend(s, i, col, c); mul(s, i, 1 + (t - 0.55) * 0.28 * c + side * 0.05 * c); s.h[i] = h; });
    }
    // clover and tiny flowers
    for (let n = 0; n < 18; n++) {
      const cx = R(), cy = R();
      if (soil[((cy * N) | 0) * N + ((cx * N) | 0)] > 0.6) continue;
      for (let k = 0; k < 9; k++) {
        const x = cx + R.range(-0.04, 0.04), y = cy + R.range(-0.04, 0.04), a0 = R() * TAU, rr = R.range(0.012, 0.017), px = rr * N, k2 = R.range(0.85, 1.15);
        for (let l = 0; l < 3; l++) {
          const a = a0 + (l * TAU) / 3, lx = x * N + Math.cos(a) * px, ly = y * N + Math.sin(a) * px, q = Math.ceil(px);
          for (let dy = -q; dy <= q; dy++) for (let dx = -q; dx <= q; dx++) { const d = Math.hypot(dx, dy) / px; if (d > 1) continue; const i = wrap(Math.round(ly) + dy, N) * N + wrap(Math.round(lx) + dx, N); put(s, i, d > 0.45 && d < 0.72 ? [146, 190, 84] : [112, 164, 58], k2 * (0.85 + d * 0.25)); s.h[i] = 0.86 - d * d * 0.15; s.r[i] = 0.75; }
        }
      }
      if (n % 5 === 0) for (let k = 0; k < 4; k++) { const x = (cx + R.range(-0.05, 0.05)) * N, y = (cy + R.range(-0.05, 0.05)) * N, q = Math.max(1, Math.round(N * 0.006)); for (let dy = -q; dy <= q; dy++) for (let dx = -q; dx <= q; dx++) { if (dx * dx + dy * dy > q * q) continue; const i = wrap(Math.round(y) + dy, N) * N + wrap(Math.round(x) + dx, N); put(s, i, dx * dx + dy * dy <= q ? [246, 204, 70] : [250, 244, 232]); s.h[i] = 1; } }
    }
    return s;
  },
  soil() {
    const s = sheet(), m = fbm(5, 5, 4, 135), g = fbm(32, 32, 3, 136), w = worley(14, 14, 137);
    each((i) => {
      const peb = w.id[i] > 0.7 ? smooth(0.36, 0.22, w.d1[i]) : 0;
      put(s, i, ramp([[134, 100, 70], [162, 124, 84], [184, 148, 102]], m[i] * 1.8 - 0.4), 0.95 + (g[i] - 0.5) * 0.3);
      blend(s, i, [188, 170, 142], peb * 0.8);
      s.h[i] = 0.35 + (m[i] - 0.5) * 0.4 + (g[i] - 0.5) * 0.2 + peb * (0.36 - w.d1[i]) * 1.4; s.r[i] = 0.92 - peb * 0.2;
    });
    return s;
  },
  sand() {
    const s = sheet(), wob = fbm(3, 3, 3, 141), g = fbm(128, 128, 2, 142), m = fbm(6, 6, 4, 143), R = rng(144);
    each((i, x, y, u, v) => {
      const p = u * 14 + Math.sin(v * TAU) * 0.7 + (wob[i] - 0.5) * 1.1, f = p - Math.floor(p), ridge = Math.pow(Math.sin(f * Math.PI), 0.7), grain = R();
      put(s, i, [224, 204, 164], 0.93 + (g[i] - 0.5) * 0.3 + (m[i] - 0.5) * 0.14 + ridge * 0.08);
      if (grain > 0.93) blend(s, i, grain > 0.975 ? [252, 244, 222] : [150, 128, 104], 0.7);
      s.h[i] = ridge * 0.75 + (g[i] - 0.5) * 0.18 + grain * 0.04; s.r[i] = grain > 0.985 ? 0.3 : 0.92;
    });
    return s;
  },
  snow() {
    const s = sheet(), a = fbm(4, 4, 5, 151), b = fbm(16, 16, 4, 152), R = rng(153), w = worley(14, 14, 154);
    each((i) => {
      const dent = smooth(0.34, 0.1, w.d1[i]) * (w.id[i] > 0.78 ? 1 : 0), h = sat(a[i] * 0.8 + b[i] * 0.3 - 0.05 - dent * 0.16), spark = R();
      put(s, i, mix3([206, 220, 246], [250, 251, 254], sat(h * 1.7 - 0.35)));
      if (spark > 0.985) put(s, i, [255, 255, 255]);
      s.h[i] = h + spark * 0.025; s.r[i] = spark > 0.985 ? 0.12 : 0.66 + (b[i] - 0.5) * 0.3;
    });
    return s;
  },
  ice() {
    const s = sheet(), a = fbm(3, 3, 5, 181), b = fbm(12, 12, 4, 182), w = worley(4, 4, 183), w2 = worley(11, 11, 184), wob = fbm(10, 10, 4, 185);
    each((i, x, y) => {
      const ox = x + (wob[i] - 0.5) * N * 0.13, oy = y + (at(wob, x + N * 0.4, y + N * 0.2) - 0.5) * N * 0.13;
      const big = 1 - smooth(0.006, 0.028, at(w.d2, ox, oy) - at(w.d1, ox, oy)), fine = (1 - smooth(0.01, 0.04, at(w2.d2, ox, oy) - at(w2.d1, ox, oy))) * smooth(0.45, 0.62, b[i]);
      put(s, i, ramp([[108, 166, 214], [150, 200, 236], [204, 232, 250]], a[i] * 1.5 - 0.3 + (b[i] - 0.5) * 0.4));
      blend(s, i, [246, 252, 255], big * 0.9 + fine * 0.55);
      s.h[i] = 0.5 - big * 0.2 - fine * 0.08; s.r[i] = 0.1 + big * 0.4 + smooth(0.62, 0.8, a[i]) * 0.3;
    });
    return s;
  },
  // two woven mats side by side, 2 by 4 metres, with the dark cloth edging of the long sides
  tatami() {
    const s = sheet(), g = fbm(64, 64, 3, 191), m = fbm(3, 3, 4, 192);
    each((i, x, y, u, v) => {
      const c = u < 0.5 ? 0 : 1, t = (u * 2) % 1, end = wrap(v + c * 0.5, 1), weave = 0.5 + 0.5 * Math.sin(end * 150 * TAU), cord = 0.5 + 0.5 * Math.sin(t * 9 * TAU);
      put(s, i, mix3([182, 178, 106], [212, 201, 128], sat(m[i] * 1.6 - 0.3 + c * 0.25)), 0.9 + weave * 0.12 + cord * 0.04 + (g[i] - 0.5) * 0.18);
      const side = smooth(0.075, 0.062, Math.min(t, 1 - t)), seam = smooth(0.006, 0.002, Math.min(end, 1 - end));
      blend(s, i, [36, 74, 62], side); blend(s, i, [196, 160, 80], side * step01(Math.abs(Math.sin(end * 48 * TAU)) * Math.abs(Math.sin(t * 52)), 0.55) * 0.8); blend(s, i, [60, 52, 36], seam);
      s.h[i] = 0.5 + weave * 0.09 + cord * 0.05 + side * 0.12 - seam * 0.3; s.r[i] = 0.8 - side * 0.1;
    });
    return s;
  },
  // big temple flags, laid in running courses
  stone() {
    const s = sheet(), R = rng(201), id = Array.from({ length: 12 }, () => [R(), R()]), wob = fbm(10, 10, 4, 202), g = fbm(48, 48, 3, 203), m = fbm(4, 4, 4, 204), w = worley(3, 3, 205);
    each((i, x, y, u, v) => {
      const uu = u + (wob[i] - 0.5) * 0.014, vv = v + (at(wob, x + N * 0.3, y + N * 0.6) - 0.5) * 0.014, row = wrap(Math.floor(vv * 3), 3), px = uu * 2 + id[row][0], col = wrap(Math.floor(px), 2), t = px - Math.floor(px), f = vv * 3 - Math.floor(vv * 3);
      const e = Math.min(Math.min(t, 1 - t) / 2, Math.min(f, 1 - f) / 3), st = smooth(0.006, 0.014, e), k = id[3 + row * 2 + col];
      const crack = (1 - smooth(0.004, 0.014, at(w.d2, x + wob[i] * 40, y) - at(w.d1, x + wob[i] * 40, y))) * smooth(0.6, 0.72, m[i]);
      put(s, i, ramp([[150, 146, 150], [186, 176, 164], [168, 170, 176], [200, 190, 172]], k[1]), 0.88 + (g[i] - 0.5) * 0.3 + (m[i] - 0.5) * 0.16);
      blend(s, i, [74, 68, 62], (1 - st) * 0.95); blend(s, i, [96, 90, 86], crack * 0.8); blend(s, i, [118, 136, 72], (1 - st) * smooth(0.55, 0.75, m[i]));
      s.h[i] = st * (0.6 + smooth(0.01, 0.06, e) * 0.2 + (k[0] - 0.5) * 0.08 + (g[i] - 0.5) * 0.08) - crack * 0.1 + 0.1; s.r[i] = st ? 0.55 + (g[i] - 0.5) * 0.25 : 0.95;
    });
    return s;
  },
  plank: () => boards(9, { seed: 211, cols: [[190, 144, 92], [222, 180, 124], [240, 206, 152], [250, 226, 180]], stain: 0.2, rough: 0.6, wear: [255, 238, 200], nails: [120, 100, 90] }),
  // a pale, even cloud: soft round puffs with a little shade between them, so it reads as a road and not as stone
  cloud() {
    const s = sheet(), a = fbm(3, 3, 3, 221), w = worley(6, 6, 222, 1), wob = fbm(7, 7, 3, 224);
    each((i, x, y) => {
      const ox = x + (wob[i] - 0.5) * N * 0.06, puff = Math.sqrt(sat(1 - at(w.d1, ox, y) * 0.95)), h = sat(puff * 0.85 + (a[i] - 0.5) * 0.25);
      put(s, i, ramp([[186, 182, 222], [214, 208, 236], [238, 228, 240], [252, 246, 246]], h * 1.25 - 0.18));
      s.h[i] = h; s.r[i] = 0.95;
    });
    return s;
  },
  // black cooled stone, broken into plates with thin fire in the cracks
  lavarock() {
    const s = sheet(), w = worley(5, 5, 231), w2 = worley(13, 13, 232), wob = fbm(9, 9, 4, 233), g = fbm(40, 40, 3, 234), m = fbm(3, 3, 4, 235);
    each((i, x, y) => {
      const ox = x + (wob[i] - 0.5) * N * 0.12, oy = y + (at(wob, x + N * 0.31, y + N * 0.57) - 0.5) * N * 0.12;
      const e = at(w.d2, ox, oy) - at(w.d1, ox, oy), e2 = at(w2.d2, ox, oy) - at(w2.d1, ox, oy), hot = smooth(0.42, 0.62, m[i]);
      const crack = Math.max((1 - smooth(0.012, 0.045, e)) * (0.45 + 0.55 * hot), (1 - smooth(0.01, 0.04, e2)) * hot * 0.8);
      put(s, i, [50, 44, 50], 0.8 + (g[i] - 0.5) * 0.9 + (m[i] - 0.5) * 0.3);
      blend(s, i, [120, 36, 18], (1 - smooth(0.04, 0.14, e)) * hot * 0.5);
      blend(s, i, mix3([255, 74, 10], [255, 190, 60], sat(crack * 2 - 1.2)), crack);
      s.h[i] = sat(smooth(0.01, 0.16, e) * 0.55 + (g[i] - 0.5) * 0.35 + 0.2 - crack * 0.25); s.r[i] = 0.62 + (g[i] - 0.5) * 0.3;
    });
    return s;
  },
  moon() {
    const s = sheet(), a = fbm(4, 4, 5, 241), g = fbm(48, 48, 3, 242), w = worley(6, 6, 243), w2 = worley(19, 19, 244);
    each((i) => {
      let h = 0.5 + (a[i] - 0.5) * 0.35 + (g[i] - 0.5) * 0.14, rim = 0, pit = 0;
      for (const [W, size, k] of [[w, 0.36, 1], [w2, 0.3, 0.55]]) { if (W.id[i] < 0.45) continue; const d = W.d1[i] / (size * (0.5 + W.id[i] * 0.6)); const bowl = smooth(1, 0.55, d), lip = Math.max(0, 1 - Math.abs(d - 1.05) * 4); h += (lip * 0.16 - bowl * 0.22) * k; rim = Math.max(rim, lip * k); pit = Math.max(pit, bowl * k); }
      put(s, i, mix3([150, 150, 170], [214, 210, 214], sat(a[i] * 1.7 - 0.35)), 0.93 + (g[i] - 0.5) * 0.25);
      blend(s, i, [112, 112, 140], pit * 0.55); blend(s, i, [246, 242, 232], rim * 0.7);
      s.h[i] = sat(h); s.r[i] = 0.9;
    });
    return s;
  },
  mud() {
    const s = sheet(), wob = fbm(3, 5, 4, 161), g = fbm(24, 24, 3, 162), m = fbm(4, 4, 4, 163), w = worley(16, 16, 164);
    each((i, x, y, u, v) => {
      const uu = u + (wob[i] - 0.5) * 0.09; let rut = 0, tread = 0, bank = 0;
      for (const c of [0.2, 0.34, 0.66, 0.8]) { const d = Math.abs(wrap(uu - c + 0.5, 1) - 0.5); const r = smooth(0.062, 0.022, d); if (r > rut) { rut = r; tread = smooth(0.25, 0.4, Math.abs(wrap(v * 26 + d * 30, 1) - 0.5)); } bank = Math.max(bank, smooth(0.03, 0, Math.abs(d - 0.066))); }
      const clod = smooth(0.5, 0.18, w.d1[i]) * (w.id[i] > 0.5 ? 1 : 0.2) * (1 - rut);
      const h = 0.5 - rut * 0.3 + bank * 0.14 + clod * 0.13 + (g[i] - 0.5) * 0.16 + (m[i] - 0.5) * 0.3 - tread * rut * 0.09;
      const water = smooth(0.25, 0.17, h);
      put(s, i, ramp([[96, 66, 46], [138, 98, 64], [172, 132, 88]], h * 1.3 - 0.15), 0.95 + (g[i] - 0.5) * 0.2);
      blend(s, i, [200, 164, 112], clod * sat(g[i] * 2 - 0.8) * 0.5);
      blend(s, i, [92, 74, 62], water);
      s.h[i] = lerp(h, 0.21, water); s.r[i] = lerp(0.72 - rut * 0.34 + (g[i] - 0.5) * 0.4, 0.04, water);
    });
    return s;
  },
  plaster() {
    const s = sheet(), wob = fbm(4, 4, 4, 171), a = fbm(6, 6, 5, 172), g = fbm(96, 96, 2, 173), m = fbm(2, 3, 4, 174), w = worley(40, 40, 175);
    each((i, x, y) => {
      const sw = at(a, x + (wob[i] - 0.5) * N * 0.4, y + (wob[i] - 0.5) * N * 0.2), pit = smooth(0.16, 0.05, w.d1[i]) * (w.id[i] > 0.86 ? 1 : 0);
      put(s, i, [240, 235, 222], 0.98 + (sw - 0.5) * 0.09 + (g[i] - 0.5) * 0.07);
      blend(s, i, [196, 180, 152], smooth(0.56, 0.8, m[i]) * 0.3);
      mul(s, i, 1 - pit * 0.2);
      s.h[i] = 0.5 + (sw - 0.5) * 0.7 + (g[i] - 0.5) * 0.25 - pit * 0.3; s.r[i] = 0.9;
    });
    return s;
  },
};

// scale: metres per tile. relief: metres of height (normal strength). ao: occlusion strength.
const INFO = {
  asphalt: { scale: 5, relief: 0.022, ao: 1.0 },
  wood: { scale: 4, relief: 0.05, ao: 1.3 },
  kawara: { scale: 2.6, relief: 0.17, ao: 1.3 },
  cobble: { scale: 3.2, relief: 0.14, ao: 1.5 },
  cliff: { scale: 16, relief: 0.7, ao: 0.9 },
  grass: { scale: 4.5, relief: 0.11, ao: 1.4 },
  soil: { scale: 4, relief: 0.09, ao: 1.0 },
  sand: { scale: 3.5, relief: 0.08, ao: 0.8 },
  snow: { scale: 5, relief: 0.2, ao: 0.6 },
  mud: { scale: 7, relief: 0.24, ao: 1.3 },
  ice: { scale: 9, relief: 0.03, ao: 0.4 },
  tatami: { scale: 4, relief: 0.03, ao: 0.6 },
  stone: { scale: 6, relief: 0.09, ao: 1.0 },
  plank: { scale: 4.5, relief: 0.035, ao: 1.0 },
  cloud: { scale: 9, relief: 0.16, ao: 0.25 },
  lavarock: { scale: 6, relief: 0.14, ao: 0.9 },
  moon: { scale: 9, relief: 0.22, ao: 0.8 },
  plaster: { scale: 3, relief: 0.014, ao: 0.5 },
};

/* ---------- textures ---------- */
const CACHE = new Map();
const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
function texture(data, q, srgb) {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = [2, 4, 8][q]; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
const BIG = new Set(['asphalt', 'wood', 'kawara', 'cobble', 'mud', 'tatami', 'stone', 'plank', 'lavarock']);
function enlarge(s) {
  const n = N, was = [s.h, s.r, s.c[0]]; N = n * 2;
  const big = sheet(), grain = fbm(128, 128, 2, 17);
  for (let y = 0, i = 0; y < N; y++) {
    const y0 = (y >> 1) * n, y1 = (((y >> 1) + (y & 1)) % n) * n;
    for (let x = 0; x < N; x++, i++) {
      const x0 = x >> 1, x1 = (x0 + (x & 1)) % n, a = y0 + x0, b = y0 + x1, c = y1 + x0, d = y1 + x1, g = grain[i] - 0.5;
      for (let k = 0; k < 3; k++) big.c[i * 3 + k] = (s.c[a * 3 + k] + s.c[b * 3 + k] + s.c[c * 3 + k] + s.c[d * 3 + k]) * 0.25 * (1 + g * 0.14);
      big.h[i] = (s.h[a] + s.h[b] + s.h[c] + s.h[d]) * 0.25 + g * 0.035; big.r[i] = (s.r[a] + s.r[b] + s.r[c] + s.r[d]) * 0.25;
    }
  }
  return big;
}
// height averaged over a neighbourhood, for occlusion: a quarter size copy, blurred, read back bilinearly
function around(h) {
  const M = N >> 2, a = new Float32Array(M * M), b = new Float32Array(M * M), o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[(y >> 2) * M + (x >> 2)] += h[y * N + x] / 16;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) b[y * M + x] = (a[y * M + ((x + M - 1) % M)] + a[y * M + x] + a[y * M + ((x + 1) % M)]) / 3;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) a[y * M + x] = (b[((y + M - 1) % M) * M + x] + b[y * M + x] + b[((y + 1) % M) * M + x]) / 3;
  for (let y = 0, i = 0; y < N; y++) {
    const v = (y - 1.5) / 4, j = Math.floor(v), fy = v - j, r0 = ((j + M) % M) * M, r1 = ((j + 1 + M) % M) * M;
    for (let x = 0; x < N; x++, i++) {
      const u = (x - 1.5) / 4, l = Math.floor(u), fx = u - l, c0 = (l + M) % M, c1 = (l + 1 + M) % M;
      o[i] = (a[r0 + c0] * (1 - fx) + a[r0 + c1] * fx) * (1 - fy) + (a[r1 + c0] * (1 - fx) + a[r1 + c1] * fx) * fy;
    }
  }
  return o;
}
export function surface(name, q = 2) {
  const key = name + q; let out = CACHE.get(key); if (out) return out;
  const info = INFO[name]; if (!info) throw new Error('no surface ' + name);
  N = q > 0 ? 256 : 128;
  let s = MAKERS[name]();
  if (q > 1 && BIG.has(name)) s = enlarge(s);
  const c = new Uint8Array(N * N * 4), n = new Uint8Array(N * N * 4), o = new Uint8Array(N * N * 4), h = s.h;
  const soft = around(h), k = (info.relief * N) / (2 * info.scale), avg = [0, 0, 0]; let rough = 0;
  for (let y = 0, i = 0; y < N; y++) {
    const ym = wrap(y - 1, N) * N, yp = wrap(y + 1, N) * N, row = y * N;
    for (let x = 0; x < N; x++, i++) {
      const j = i * 4;
      const sx = (h[row + (x + 1 === N ? 0 : x + 1)] - h[row + (x ? x - 1 : N - 1)]) * k, sy = (h[yp + x] - h[ym + x]) * k, l = 127.5 / Math.sqrt(sx * sx + sy * sy + 1);
      n[j] = 127.5 - sx * l; n[j + 1] = 127.5 - sy * l; n[j + 2] = 127.5 + l; n[j + 3] = 255;
      const occ = clamp(1 - (soft[i] - h[i]) * info.ao * 1.6, 0.35, 1), r = clamp(s.r[i], 0.04, 1);
      o[j] = occ * 255; o[j + 1] = r * 255; o[j + 2] = sat(h[i]) * 255; o[j + 3] = 255;
      const shade = 0.75 + 0.25 * occ; // a little of the occlusion stays in direct sun too
      const cr = clamp(s.c[i * 3] * shade, 0, 255), cg = clamp(s.c[i * 3 + 1] * shade, 0, 255), cb = clamp(s.c[i * 3 + 2] * shade, 0, 255);
      c[j] = cr; c[j + 1] = cg; c[j + 2] = cb; c[j + 3] = 255; avg[0] += cr; avg[1] += cg; avg[2] += cb; rough += r;
    }
  }
  out = { map: texture(c, q, true), normalMap: texture(n, q), ormMap: texture(o, q), scale: info.scale };
  out.map.userData = { avg: new THREE.Color().setRGB(...avg.map((v) => lin(v / (N * N * 255)))), rough: rough / (N * N) };
  CACHE.set(key, out); if (NOISE.size && !sweeping) { sweeping = true; setTimeout(() => { NOISE.clear(); sweeping = false; }, 0); } return out;
}

const EXTRA = new Map(); // the road helpers
const chunk = (name, from, to) => THREE.ShaderChunk[name].replaceAll(from, to);
const patch = (material, key, fn) => { material.onBeforeCompile = fn; material.customProgramCacheKey = () => key; };

/* ---------- land ---------- */
// Grass on the flat, bare soil where it steepens, layered rock on slopes and cliffs, sand near the water.
// World mapped, so it needs no uv; vertex colours multiply. water: height of the water surface (metres);
// shore: how far above it the sand reaches. Winter puts snow on the flat, storm darkens and wets.
export function groundBlend({ q = 2, print = 'sunset', water = 0, shore = 1.2, vertexColors = false, ...extra } = {}) {
  const snow = print === 'winter', wet = print === 'storm', dark = lampsLit(print), ash = print === 'ember';
  const G = surface(snow ? 'snow' : 'grass', q), K = surface('cliff', q), E = surface('soil', q), A = surface('sand', q);
  const m = new THREE.MeshStandardMaterial({ map: G.map, roughness: 1, metalness: 0, vertexColors, ...extra });
  if (q > 0) m.normalMap = G.normalMap;
  const flat = (s) => ({ value: s.map.userData.avg });
  const U = {
    tMacro: { value: macro() }, tRock: { value: K.map }, tRockN: { value: K.normalMap }, tSoil: { value: E.map }, tSand: { value: A.map },
    uGrass: flat(G), uRock: flat(K), uSoil: flat(E), uSand: flat(A), uWater: { value: water }, uShore: { value: shore },
  };
  m.userData = { surface: 'ground', q, uniforms: U };
  patch(m, `|ground${q}${snow ? 's' : wet ? 'w' : dark ? 'n' : ash ? 'a' : ''}`, (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vGp, vGn;\n' + sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      vec4 gp = vec4(transformed, 1.0); vec3 gn = objectNormal;
      #ifdef USE_INSTANCING
        gp = instanceMatrix * gp; gn = mat3(instanceMatrix) * gn;
      #endif
      vGp = (modelMatrix * gp).xyz; vGn = mat3(modelMatrix) * gn;`);
    sh.fragmentShader = 'varying vec3 vGp, vGn;\n#define vAirG (vGp - cameraPosition)\nuniform sampler2D tMacro, tRock, tRockN, tSoil, tSand; uniform vec3 uGrass, uRock, uSoil, uSand; uniform float uWater, uShore;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
      vec3 gn = normalize(vGn), p = vGp;
      float side = step(abs(gn.z), abs(gn.x));
      vec2 uvTop = p.xz, uvSide = vec2(mix(p.x, p.z, side), p.y);
      ${q > 0 ? `
      vec4 mac = texture2D(tMacro, p.xz / 73.0), mac2 = texture2D(tMacro, p.xz / 19.0 + 0.31);
      float wob = (mac2.g - 0.5) * 0.9 + (mac.g - 0.5) * 0.7 + (mac2.b - 0.5) * 0.15;` : `
      float wob = 0.14 * sin(p.x * 0.31 + sin(p.z * 0.17)) * sin(p.z * 0.23);`}
      float slope = 1.0 - gn.y + wob * 0.16;
      float wRock = smoothstep(0.22, 0.34, slope), wSoil = smoothstep(0.1, 0.19, slope);
      float h = p.y - uWater + wob * 1.3;
      float wSand = (1.0 - smoothstep(uShore * 0.55, uShore, h)) * (1.0 - wRock);
      ${q > 0 ? `
      // two sizes of grass, turned against each other, hide the repeat
      vec3 grass = texture2D(map, uvTop / ${G.scale.toFixed(2)}).rgb;
      vec3 far = texture2D(map, mat2(0.8, 0.6, -0.6, 0.8) * uvTop / ${(G.scale * 5.3).toFixed(2)}).rgb;
      grass = mix(grass, far, 0.45);
      grass = mix(grass, uGrass, .35 + .65 * smoothstep(8.0, 70.0, length(vAirG))) * (0.60 + 0.72 * mac.r)${snow ? '' : ' * vec3(.80, .84, .72)'};
      grass *= mix(vec3(1.0), ${snow ? 'vec3(0.93, 0.97, 1.05)' : 'vec3(1.22, 1.08, 0.7)'}, smoothstep(0.45, 0.72, mac.b * 0.6 + mac2.g * 0.4));
      vec3 soil = texture2D(tSoil, uvTop / ${E.scale.toFixed(2)}).rgb * (0.85 + 0.3 * mac2.r);
      vec3 sand = texture2D(tSand, uvTop / ${A.scale.toFixed(2)}).rgb * (0.9 + 0.2 * mac2.g);
      vec3 rock = texture2D(tRock, uvSide / ${K.scale.toFixed(2)}).rgb;
      ${q > 1 ? `// the other wall direction fades in instead of switching
      vec2 uvSide2 = vec2(mix(p.z, p.x, side), p.y);
      float turn = smoothstep(0.35, 0.5, min(abs(gn.x), abs(gn.z)) / (abs(gn.x) + abs(gn.z) + 1e-4));
      rock = mix(rock, texture2D(tRock, uvSide2 / ${K.scale.toFixed(2)}).rgb, turn);` : ''}
      rock *= 0.82 + 0.36 * mac.g;` : `
      float gfar = smoothstep(12.0, 70.0, length(vAirG)); vec3 grass = mix(texture2D(map, uvTop / ${G.scale.toFixed(2)}).rgb, uGrass, .25 + .75 * gfar) * (1.0 + 0.2 * sin(p.x * 0.071 + 2.0 * sin(p.z * 0.043)) * sin(p.z * 0.059 + sin(p.x * 0.037)) + 0.1 * sin(p.x * 0.31 + sin(p.z * 0.23) * 1.7) * sin(p.z * 0.37 + p.x * 0.11)), soil = uSoil, sand = uSand, rock = mix(texture2D(tRock, uvSide / ${K.scale.toFixed(2)}).rgb, uRock, .2 + .6 * gfar);`}
      ${snow ? `// winter rock: cold grey, with snow lying on uneven ledges
      rock = mix(vec3(dot(rock, vec3(.3, .6, .1))), rock, .3) * vec3(.80, .88, 1.0);
      float ly = p.y + 4.0 * sin(p.x * .05 + 1.3 * sin(p.z * .09)) + 3.0 * sin(p.z * .06), ledge = smoothstep(.15, .75, .55 * sin(ly * .31 + wob * 6.0) + .45 * sin(ly * .83 + 1.7 + wob * 9.0) + .25 * sin(p.x * .37 + p.z * .29 + ly * .2));
      rock = mix(rock, vec3(.74, .80, .92), ledge * (1.0 - .55 * smoothstep(.6, 1.0, slope))); sand = mix(sand, vec3(.74, .80, .92), .75);` : ''}
      vec3 col = mix(grass, soil, wSoil);
      sand = mix(sand, uSand, 0.45);
      col = mix(col, sand, wSand);
      col = mix(col, rock, wRock);
      float rough = mix(0.93, 0.84, wRock);
      float damp = 1.0 - smoothstep(0.12, 0.42, p.y - uWater + wob * 0.12);
      col *= 1.0 - 0.38 * damp; rough = mix(rough, 0.3, damp);
      ${wet ? 'col *= 0.68; rough *= 0.55;' : ''}
      ${dark ? 'col = mix(col, col * vec3(1.12, 1.16, 1.32) + vec3(.012, .016, .036), wRock);' : ''}
      ${ash ? 'col = mix(col, vec3(dot(col, vec3(.3, .6, .1))), .6) * vec3(.72, .6, .58);' : ''}
      diffuseColor.rgb *= col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP_TANGENTSPACE
        vec2 nuv = mix(uvTop / ${G.scale.toFixed(2)}, uvSide / ${K.scale.toFixed(2)}, step(0.5, wRock));
        vec3 mapN = mix(texture2D(normalMap, uvTop / ${G.scale.toFixed(2)}), texture2D(tRockN, uvSide / ${K.scale.toFixed(2)}), step(0.5, wRock)).xyz * 2.0 - 1.0;
        mapN.xy *= mix(0.38, 0.6, wRock) * (1.0 - 0.6 * wSand);
        normal = normalize(getTangentFrame(-vViewPosition, normal, nuv) * mapN);
      #endif`);
  });
  return m;
}

/* ---------- road ---------- */
function helper(key, make) { let t = EXTRA.get(key); if (!t) { t = make(); EXTRA.set(key, t); } return t; }
// three unrelated soft noises: large scale variation, puddle shapes, fine break-up
const macro = () => helper('macro', () => {
  const was = N; N = 256; const a = fbm(4, 4, 5, 301), b = fbm(5, 5, 4, 302), c = fbm(16, 16, 4, 303, 0.65), d = new Uint8Array(N * N * 4);
  each((i) => { d[i * 4] = sat(a[i]) * 255; d[i * 4 + 1] = sat(b[i]) * 255; d[i * 4 + 2] = sat(c[i]) * 255; d[i * 4 + 3] = 255; });
  const t = texture(d, 1); N = was; return t;
});
const KINDS = { asphalt: 'asphalt', wood: 'wood', tile: 'kawara', rock: 'cobble', mud: 'mud', ice: 'ice', snow: 'snow', tatami: 'tatami', stone: 'stone', plank: 'plank', cloud: 'cloud', lavarock: 'lavarock', moon: 'moon' };
// decks of the newer roads keep the colours of their own picture; the dye only shades them
const TRUE = { ice: 0.82, snow: 0.8, tatami: 0.9, stone: 0.82, plank: 0.8, cloud: 0.8, lavarock: 1, moon: 0.85 };
// Ribbon with uv = (metres across from the centre, metres along). half: half width in metres;
// halfAttr: true reads it from a per-vertex attribute `aHalf`. flood: standing water. lines: paint (default asphalt only).
// The colour a road settles on, per kind and print, in linear light. The indigo road is the mark of the game.
const dye = (h, k = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };
const ROAD_DYE = {
  asphalt: { sunset: dye(0x59639c), night: dye(0x565b92), winter: dye(0x55638f), storm: dye(0x46567e), dawn: dye(0x5c6a98), noon: dye(0x58669e), ember: dye(0x646a9a), aurora: dye(0x52688a), any: dye(0x59639c) },
  wood: { any: dye(0xa9744c) }, tile: { any: dye(0x51618c) }, rock: { any: dye(0x8f8a98) }, mud: { any: dye(0x7c5638) }, bore: { any: dye(0xb0542c) },
  ...Object.fromEntries(Object.entries(TRUE).map(([k, v]) => [k, { any: [v, v, v] }])),
};
export function roadMat({ q = 2, kind = 'asphalt', print = 'sunset', half = 9, halfAttr = false, flood = false, bore = false, length = 1e6, lines = kind === 'asphalt' } = {}) {
  const s = surface(KINDS[kind], q), wet = print === 'storm', snow = print === 'winter', paint = lines;
  const m = new THREE.MeshStandardMaterial({ map: s.map, roughness: 1, metalness: 0 });
  if (q > 0) { m.normalMap = s.normalMap; m.roughnessMap = m.aoMap = s.ormMap; }
  const U = { tMacro: { value: macro() }, uHalf: { value: half }, uScale: { value: 1 / s.scale }, uFlat: { value: s.map.userData.rough }, uLen: { value: length }, uDye: { value: new THREE.Color(...(ROAD_DYE[bore ? 'bore' : kind][print] || ROAD_DYE[bore ? 'bore' : kind].any)) }, uAvg: { value: s.map.userData.avg }, uNightK: { value: lampsLit(print) ? 1 : 0 } };
  m.userData = { surface: kind, q, uniforms: U };
  const D = [paint && 'PAINT', bore && 'BORE', !['tile', 'mud', 'ice', 'tatami', 'cloud', 'lavarock'].includes(kind) && 'RACELINE', kind in TRUE && 'TRUE', wet && !bore && 'WET', snow && !bore && !['snow', 'cloud', 'lavarock', 'ice'].includes(kind) && 'SNOW', flood && 'FLOOD', halfAttr && 'HALFATTR'].filter(Boolean);
  m.defines = { ...m.defines, ROAD_Q: q, RD_KEEP: kind === 'asphalt' ? '.4' : bore ? '.55' : '.85', RD_BUMP: kind === 'asphalt' ? '.35' : bore ? '.4' : '.8' }; for (const d of D) m.defines['RD_' + d] = '';
  patch(m, `|road${kind}${q}${D.join()}`, (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `varying vec2 vRoad;
      #ifdef RD_HALFATTR
        attribute float aHalf, aPool; varying float vHalf, vPool;
      #endif
      ` + sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      vRoad = uv;
      #ifdef RD_HALFATTR
        vHalf = aHalf; vPool = aPool;
      #endif`);
    sh.fragmentShader = `#undef CLEAR
varying vec2 vRoad; uniform sampler2D tMacro; uniform float uHalf, uScale, uFlat, uLen, uNightK; uniform vec3 uDye, uAvg;
      #ifdef RD_HALFATTR
        varying float vHalf, vPool;
      #endif
      float rdHash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
      // coverage of |d| < w, softened over one pixel
      float rdBand(float d, float w) { float a = fwidth(d) * 0.75 + 0.004; return 1.0 - smoothstep(w - a, w + a, abs(d)); }
      ` + sh.fragmentShader
      .replace('#include <map_fragment>', `
      float x = vRoad.x, z = vRoad.y;
      #ifdef RD_HALFATTR
        float hw = vHalf;
      #else
        float hw = uHalf;
      #endif
      vec2 tuv = vRoad * uScale;
      #ifdef RD_BORE
        tuv *= .5;
      #endif
      vec4 tex = texture2D(map, tuv);
      #ifdef USE_ROUGHNESSMAP
        vec4 orm = texture2D(roughnessMap, tuv);
      #else
        vec4 orm = vec4(1.0, uFlat, 0.5, 1.0);
      #endif
      vec4 mac = texture2D(tMacro, vec2(x / 41.0, z / 53.0)), mac2 = texture2D(tMacro, vec2(x / 13.0 + 0.37, z / 17.0));
      // calm: the picture keeps half of its own contrast, takes the dye of the course, and fades to one tone far away
      float lum = dot(tex.rgb, vec3(.25, .6, .15)) / dot(uAvg, vec3(.25, .6, .15)), away = smoothstep(30.0, 150.0, length(vViewPosition));
      vec3 col = uDye * mix(mix(1.0, lum, RD_KEEP), 1.0, away * .7) * (0.88 + 0.24 * mac.r);
      #ifdef RD_TRUE
      col = uDye * mix(tex.rgb, uAvg, away * .6) * (0.88 + 0.24 * mac.r);
      #endif
      float rough = orm.g, flatten = 0.0;
      #ifdef RD_RACELINE
      { // the line everybody takes: two dark polished tyre tracks and skid marks
        float lx = (sin(z * 0.021) * 0.3 + sin(z * 0.0071 + 2.0) * 0.2) * hw;
        float dx = abs(x - lx) - 1.3, track = exp(-dx * dx * 2.2) * (0.55 + 0.9 * mac2.g), broad = exp(-(x - lx) * (x - lx) * 0.09);
        col *= 1.0 - 0.13 * track - 0.05 * broad; rough -= 0.16 * track + 0.04 * broad;
        float sk = exp(-pow((abs(x - lx * 0.6 - 1.5) - 1.3) * 7.0, 2.0)) * smoothstep(0.62, 0.72, texture2D(tMacro, vec2(0.21, z / 190.0)).g);
        col *= 1.0 - 0.22 * sk;
        // dust and grit swept to the sides
        float side = smoothstep(hw - 2.6, hw, abs(x) + (mac2.b - 0.5) * 2.0);
        #ifndef RD_TRUE
        col = mix(col, col * vec3(1.25, 1.02, .8), side * 0.5); rough += side * 0.08;
        #endif
      }
      #endif
      #ifdef RD_PAINT
      {
        float worn = smoothstep(0.2, 0.55, orm.b * 0.6 + mac2.b * 0.6), keep = 0.8 + 0.2 * worn;
        float dash = rdBand(x, 0.16) * rdBand(mod(z, 8.0) - 4.0, 2.0);
        float edge = rdBand(abs(x) - (hw - 0.95), 0.19);
        vec3 cream = vec3(0.92, 0.80, 0.56);
        col = mix(col, cream, max(dash, edge) * keep); rough = mix(rough, 0.45, max(dash, edge) * keep);
      }
      #endif
      #ifdef RD_BORE
      { // the torii bore: lacquered planks, gold and black ribs
        float rib = abs(fract(z / 21.0) - .5), g = 1.0 - smoothstep(.040, .043, rib), k = smoothstep(.040, .043, rib) * (1.0 - smoothstep(.070, .073, rib));
        col = mix(mix(col, vec3(.95, .50, .10), g), vec3(.02, .017, .03), k); rough = mix(.42, .3, g); flatten = max(g, k);
      }
      #endif
      #ifdef RD_WET
      {
        float pud = smoothstep(0.54, 0.62, mac2.g * 0.6 + mac.g * 0.4 + (0.5 - orm.b) * 0.18 + 0.05 * smoothstep(hw - 4.0, hw, abs(x)));
        col *= mix(0.86, 0.62, pud); rough = mix(rough * 0.42, 0.03, pud); flatten = max(0.35, pud);
      }
      #endif
      #ifdef RD_FLOOD
      {
        float pud = smoothstep(0.38, 0.48, mac2.g * 0.55 + mac.g * 0.45 + (0.5 - orm.b) * 0.2);
        col = mix(col * 0.62, col * 0.3 + vec3(0.015, 0.075, 0.09), pud); rough = mix(rough * 0.45, 0.02, pud); flatten = max(flatten, mix(0.3, 0.97, pud));
      }
      #endif
      #ifdef RD_SNOW
      {
        float edgeD = abs(x) + (mac2.g - 0.5) * 2.6 + (mac.b - 0.5) * 1.4 - hw;
        float bank = smoothstep(-1.9, -0.7, edgeD + (orm.b - 0.5) * 1.6);
        float dust = smoothstep(0.62, 0.3, orm.b) * smoothstep(0.45, 0.7, mac.r * 0.5 + mac2.b * 0.5) * 0.28;
        float sn = max(bank, dust);
        col = mix(col, vec3(0.74, 0.79, 0.9) * (0.9 + 0.2 * mac2.b), sn); rough = mix(rough, 0.68, sn); flatten = max(flatten, sn * 0.7);
      }
      #endif
      { float fs = min(z, uLen - z); if (fs < 2.2 && hw > 7.0) { vec2 k = floor(vec2(z < 100.0 ? z : z - uLen, x) / 1.1 + 40.0); col = mix(vec3(.03, .03, .05), vec3(.93, .88, .78), step(mod(k.x + k.y, 2.0), .5)); rough = .45; flatten = .8; } }
      diffuseColor.rgb *= col;`)
      .replace('#include <emissivemap_fragment>', `#ifdef RD_HALFATTR
        totalEmissiveRadiance += (diffuseColor.rgb + .02) * ${kind === 'mud' ? 'vec3(1.0, .62, .36)' : 'vec3(3.0, 1.45, .5)'} * vPool * uNightK;
      #endif
      #ifdef RD_BORE
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.1, .75, .5) * (.12 + .14 * uNightK);
      #endif${kind === 'lavarock' ? `
        totalEmissiveRadiance += vec3(2.4, .55, .06) * smoothstep(.12, .6, tex.r - tex.g * .8) * (.8 + .2 * sin(vRoad.y * .21));` : kind === 'moon' || kind === 'cloud' ? `
        totalEmissiveRadiance += diffuseColor.rgb * ${kind === 'moon' ? '.07' : '.1'};` : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, 0.02, 1.0);')
      .replace('#include <aomap_fragment>', chunk('aomap_fragment', 'texture2D( aoMap, vAoMapUv ).r', 'mix(orm.r, 1.0, flatten)'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #ifdef RD_WET // a low sun on a wet road shines, but never hides what lies on it
        reflectedLight.directSpecular /= 1.0 + 2.2 * reflectedLight.directSpecular; reflectedLight.indirectSpecular /= 1.0 + 0.9 * reflectedLight.indirectSpecular;
      #endif`)
      .replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 mapN = texture2D(normalMap, tuv).xyz * 2.0 - 1.0;
        mapN.xy *= (1.0 - flatten) * RD_BUMP * (1.0 - .7 * away);
        normal = normalize(tbn * mapN);
      #endif`);
  });
  return m;
}
// Kerb ribbon or blocks, same uv as the road (metres across, metres along): red and white paint with chips.
export function kerbMat({ q = 2, print = 'sunset', stripe = 2 } = {}) {
  const s = surface('plaster', q), wet = print === 'storm', snow = print === 'winter';
  const m = new THREE.MeshStandardMaterial({ map: s.map, roughness: 1, metalness: 0 });
  if (q > 0) { m.normalMap = s.normalMap; m.normalScale.set(1.5, 1.5); }
  const U = { tMacro: { value: macro() }, uStripe: { value: stripe } };
  m.userData = { q, uniforms: U };
  patch(m, `|kerb${q}${wet ? 'w' : snow ? 's' : ''}`, (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec2 vRoad;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vRoad = uv;');
    sh.fragmentShader = 'varying vec2 vRoad; uniform sampler2D tMacro; uniform float uStripe;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
      vec3 base = texture2D(map, vRoad / 1.8).rgb;
      float t = vRoad.y / (uStripe * 2.0), aa = fwidth(t) + 0.001;
      float red = smoothstep(-aa, aa, abs(fract(t) - 0.5) - 0.25);
      vec4 mac = texture2D(tMacro, vRoad / 3.3), mac2 = texture2D(tMacro, vRoad / 17.0 + 0.5);
      float joint = 1.0 - smoothstep(0.008, 0.014 + aa, abs(fract(t * 2.0 + 0.5) - 0.5) * 0.5);
      float chip = smoothstep(0.80, 0.84, mac.b + (mac2.r - 0.5) * 0.3) * .6;
      vec3 col = mix(vec3(0.93, 0.9, 0.83), vec3(0.70, 0.035, 0.018), red) * (0.72 + 0.32 * base);
      col = mix(col, vec3(0.3, 0.26, 0.22) * (0.6 + base), chip);
      col *= 1.0 - 0.28 * smoothstep(0.5, 0.75, mac2.g) - 0.45 * joint;
      float rough = mix(0.34 + mac.r * 0.2, 0.92, chip);
      if (vRoad.x > 10.0) { float bd = fract(vRoad.y / 1.25), pst = 1.0 - smoothstep(.42, .45, abs(fract(vRoad.y / 10.0) - .5)); col = mix(vec3(.115, .06, .05), vec3(.36, .055, .03), vRoad.x < 12.5 ? smoothstep(.86, .84, fract(vRoad.x)) * step(fract(vRoad.x), .3) : 0.0) * (.7 + .5 * base) * (1.0 - .4 * smoothstep(.08, .0, bd)); rough = .8; }
      ${wet ? 'col *= 0.7; rough *= 0.3;' : ''}
      ${snow ? 'float sn = vRoad.x > 10.0 ? 0.0 : smoothstep(0.46, 0.6, mac2.g * 0.7 + mac.b * 0.45); col = mix(col, vec3(0.76, 0.81, 0.92), sn); rough = mix(rough, 0.7, sn);' : ''}
      diffuseColor.rgb *= col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 mapN = texture2D(normalMap, vRoad / 1.8).xyz * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize(tbn * mapN);
      #endif`)
      .replace('#include <normal_fragment_begin>', chunk('normal_fragment_begin', 'vNormalMapUv', 'vRoad'));
  });
  return m;
}
