// Mixing desk for the rendered soundtrack: strips, computed hall, drum crush, glue, true peak limiter, and the
// stem codec. Everything works on short stereo blocks and keeps its state, so a piece can be rendered bar by bar.
// All dynamics are gains worked out from the whole mix and applied to every stem alike: the stems add up exactly.
export const SR = 32000, BLK = 256, TAU = Math.PI * 2;
export const LAYERS = ['base', 'drums', 'drive', 'lead', 'choir'];
export const db = (x) => 10 ** (x / 20);
const F = (n = BLK) => new Float32Array(n);
export const pair = (n = BLK) => [F(n), F(n)];

/* ---------- equaliser: bands [type, Hz, dB or 0, Q], types hp lp ls hs pk ---------- */
function coef([type, f, g = 0, q = 0.707], sr = SR) {
  const w = TAU * Math.min(f, sr * 0.47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (g / 40); let b0, b1, b2, a0, a1, a2;
  if (type === 'lp' || type === 'hp') { const s = type === 'lp' ? 1 : -1; b1 = s * (1 - s * c); b0 = b2 = Math.abs(b1) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'pk') { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  else { const h = type === 'hs' ? 1 : -1, k = 2 * Math.sqrt(A) * al; b0 = A * (A + 1 + h * (A - 1) * c + k); b1 = -2 * h * A * (A - 1 + h * (A + 1) * c); b2 = A * (A + 1 + h * (A - 1) * c - k); a0 = A + 1 - h * (A - 1) * c + k; a1 = 2 * h * (A - 1 - h * (A + 1) * c); a2 = A + 1 - h * (A - 1) * c - k; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
export class Eq {
  constructor(bands, sr = SR) { this.c = bands.map((b) => coef(b, sr)); this.z = new Float64Array(this.c.length * 4); }
  run(L, R, n) {
    const z = this.z;
    for (let k = 0; k < this.c.length; k++) {
      const [b0, b1, b2, a1, a2] = this.c[k], o = k * 4; let p = z[o], q = z[o + 1], r = z[o + 2], s = z[o + 3];
      for (let i = 0; i < n; i++) { const x = L[i], y = b0 * x + p; p = b1 * x - a1 * y + q; q = b2 * x - a2 * y; L[i] = y; const u = R[i], v = b0 * u + r; r = b1 * u - a1 * v + s; s = b2 * u - a2 * v; R[i] = v; }
      z[o] = p + 1e-20; z[o + 1] = q; z[o + 2] = r + 1e-20; z[o + 3] = s;
    }
  }
}
// Warm, slightly uneven soft clip. k = how hard, 0 = off.
export function warm(x, k, n) { const b = 0.12, o = Math.tanh(b), g = 1 / (k * (1 - o * o)); for (let i = 0; i < n; i++) x[i] = (Math.tanh(x[i] * k + b) - o) * g; }

/* ---------- linked compressor: listens to the sum of a list of stereo buses, returns one gain curve ---------- */
export class Comp {
  constructor({ th = -20, ra = 3, at = 0.01, re = 0.15, knee = 6, up = 0, hp = 0 }) { Object.assign(this, { th, ra, knee, up }); this.a = 1 - Math.exp(-16 / (at * SR)); this.r = 1 - Math.exp(-16 / (re * SR)); this.e = 0; this.g = db(up); this.s = [0, 0]; this.h = hp ? 1 - Math.exp(-TAU * hp / SR) : 0; this.max = 0; }
  curve(buses, out, n) {
    let g = this.g, [lo, lr] = this.s; const h = this.h;
    for (let i = 0; i < n; i += 16) {
      let p = 0; const e = Math.min(n, i + 16);
      for (let j = i; j < e; j++) { let l = 0, r = 0; for (let b = 0; b < buses.length; b++) { l += buses[b][0][j]; r += buses[b][1][j]; } if (h) { lo += h * (l - lo); lr += h * (r - lr); l -= lo; r -= lr; } p += l * l + r * r; }
      const lv = 10 * Math.log10(p / (e - i) + 1e-10), o = lv - this.th, k = this.knee; let c = o <= -k / 2 ? 0 : o >= k / 2 ? o : (o + k / 2) ** 2 / (2 * k); c *= 1 - 1 / this.ra;
      this.e += (c - this.e) * (c > this.e ? this.a : this.r); if (this.e > this.max) this.max = this.e;
      const t = db(this.up - this.e), d = (t - g) / (e - i); for (let j = i; j < e; j++) { g += d; out[j] = g; }
    }
    this.g = g; this.s = [lo + 1e-20, lr];
  }
}

/* ---------- the hall ---------- */
// Early reflections by the image method: a shoebox hall, a spaced pair of ears, every section on its own seat.
const HALL = { w: 24, l: 34, h: 14, ear: [0, 13, 3.2] };
export function seat(x, depth, size = 1) {
  const W = HALL.w * size, Lh = HALL.l * size, H = HALL.h * size, src = [x * 8 * size, (11 - depth * 9) * size, 1.4], out = [[], []];
  for (const side of [0, 1]) {
    const ear = [(side ? 0.7 : -0.7), HALL.ear[1] * size, HALL.ear[2]], d0 = Math.hypot(src[0] - ear[0], src[1] - ear[1], src[2] - ear[2]);
    for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const o = Math.abs(i) + Math.abs(j) + Math.abs(k); if (!o || o > 3) continue;
      const ix = i * W + (i % 2 ? -src[0] : src[0]), iy = j % 2 ? (j < 0 ? -src[1] : 2 * Lh - src[1]) : src[1], iz = k % 2 ? (k < 0 ? -src[2] : 2 * H - src[2]) : src[2], d = Math.hypot(ix - ear[0], iy - ear[1], iz - ear[2]), t = (d - d0) / 343;
      const pan = (ix - ear[0]) / d, g = d0 / d * 0.8 ** o * (1 + (side ? 0.45 : -0.45) * pan) * (o % 2 ? -1 : 1); if (t > 0.004 && t < 0.115) out[side].push([Math.round(t * SR), g]);
    }
    out[side].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); out[side].length = Math.min(9, out[side].length);
    const e = Math.sqrt(out[side].reduce((s, q) => s + q[1] ** 2, 0)); for (const q of out[side]) q[1] /= e;
  }
  return out;
}
function tap3(b, o, p, [d0, g0], [d1, g1], [d2, g2], g, n) { const a0 = p - d0, a1 = p - d1, a2 = p - d2; g0 *= g; g1 *= g; g2 *= g; for (let i = 0; i < n; i++) o[i] += b[(a0 + i) & 4095] * g0 + b[(a1 + i) & 4095] * g1 + b[(a2 + i) & 4095] * g2; }
class Early {
  constructor(taps) { this.t = taps; this.b = pair(4096); this.p = 0; this.z = [0, 0]; }
  run(L, R, oL, oR, g, n) {
    const p = this.p, a = 0.62;
    for (let s = 0; s < 2; s++) {
      const x = s ? R : L, y = s ? L : R, b = this.b[s]; let z = this.z[s]; for (let i = 0; i < n; i++) { z += a * (x[i] * 0.75 + y[i] * 0.25 - z); b[(p + i) & 4095] = z; } this.z[s] = z + 1e-20;
      const o = s ? oR : oL, t = this.t[s]; for (let k = 0; k + 2 < t.length; k += 3) tap3(b, o, p + 4096, t[k], t[k + 1], t[k + 2], g, n);
    }
    this.p = (p + n) & 4095;
  }
}
// Late field: 16 delay lines, Hadamard feedback, frequency dependent decay, slow movement in half the lines.
const LINES = [907, 1021, 1153, 1289, 1429, 1583, 1741, 1907, 2069, 2237, 2411, 2593, 2777, 2963, 3163, 3361];
const DIFF = [[113, 163, 241, 337], [127, 179, 229, 353]];
// Walsh-Hadamard transform over the lines, two stages at a time.
function had4(a, b, c, d, n) { for (let i = 0; i < n; i++) { const p = a[i], q = b[i], r = c[i], s = d[i], x = p + q, y = p - q, z = r + s, w = r - s; a[i] = x + z; b[i] = y + w; c[i] = x - z; d[i] = y - w; } }
function had2(a, b, n) { for (let i = 0; i < n; i++) { const p = a[i], q = b[i]; a[i] = p + q; b[i] = p - q; } }
function had(o, N, n) {
  for (let a = 0; a < N; a += 4) had4(o[a], o[a + 1], o[a + 2], o[a + 3], n);
  if (N === 16) for (let a = 0; a < 4; a++) had4(o[a], o[a + 4], o[a + 8], o[a + 12], n); else for (let a = 0; a < 4; a++) had2(o[a], o[a + 4], n);
}
function still(b, at, y, n, d, al, g0, gl, st) { let z = st[0], q = st[1]; for (let i = 0; i < n; i++) { z += d * (b[(at + i) & 4095] - z); q += al * (z - q); y[i] = g0 * z + gl * q; } st[0] = z + 1e-20; st[1] = q; }
function moving(b, at, m, dm, y, n, d, al, g0, gl, st) { let z = st[0], q = st[1]; for (let i = 0; i < n; i++) { const u = at + i + m, j = u | 0, v = b[j & 4095]; m += dm; z += d * (v + (b[(j + 1) & 4095] - v) * (u - j) - z); q += al * (z - q); y[i] = g0 * z + gl * q; } st[0] = z + 1e-20; st[1] = q; }
export class Hall {
  constructor({ rt = 2.2, hi = 0.42, size = 1, lines = 16, low = 1.1, period = SR * 60 } = {}) {
    this.n = lines; const pick = lines === 16 ? LINES : LINES.filter((_, i) => i % 2); this.len = pick.map((l) => Math.min(3900, Math.round(l * size) | 1));
    this.buf = pick.map(() => F(4096)); this.p = 0; this.o = pick.map(() => F()); this.st = pick.map(() => new Float64Array(2)); this.at = 0;
    this.w = pick.map((_, k) => TAU * Math.max(1, Math.round((0.35 + 0.8 * k / lines) * period / SR)) / period); // whole turns per loop, so the second lap meets the same hall
    this.g = this.len.map((l) => 10 ** (-3 * l / (SR * rt))); this.k = this.len.map((l) => { const r = 10 ** (-3 * l / (SR * rt * hi)) / 10 ** (-3 * l / (SR * rt)); return (1 - r) / (1 + r) * 1.25; }).map((k) => Math.min(0.85, k)); // one pole damping
    this.gl = this.len.map((l) => 10 ** (-3 * l / (SR * rt * low)) / 10 ** (-3 * l / (SR * rt)) - 1);
    this.ap = DIFF.map((d) => d.map((l) => ({ b: F(512), l: Math.round(l * size) }))); this.ap_p = 0; this.t = pair(); this.quiet = 1e9;
  }
  // input x (stereo, overwritten), adds to oL, oR
  run(x, oL, oR, g, n) {
    let e = 0; for (let i = 0; i < n; i += 4) e += x[0][i] * x[0][i] + x[1][i] * x[1][i]; this.quiet = e > 1e-12 ? 0 : this.quiet + n; if (this.quiet > SR * 7) { this.at += n; return; }
    for (let s = 0; s < 2; s++) for (const a of this.ap[s]) { const b = a.b, y = x[s]; let r = (this.ap_p - a.l + 1024) & 511, w = this.ap_p; for (let i = 0; i < n; i++) { const d = b[r], v = y[i] - 0.62 * d; b[w] = v; y[i] = d + 0.62 * v; r = (r + 1) & 511; w = (w + 1) & 511; } }
    this.ap_p = (this.ap_p + n) & 511;
    const N = this.n, p = this.p, o = this.o, al = 1 - Math.exp(-TAU * 260 / SR);
    for (let k = 0; k < N; k++) {
      const b = this.buf[k], y = o[k], g0 = this.g[k], d = 1 - this.k[k], gl = this.gl[k] * g0, at = p - this.len[k] + 8192;
      if (k & 1) { const w = this.w[k], m0 = 5 * Math.sin(k * 1.7 + w * this.at), m1 = 5 * Math.sin(k * 1.7 + w * (this.at + n)); moving(b, at, m0, (m1 - m0) / n, y, n, d, al, g0, gl, this.st[k]); } else still(b, at, y, n, d, al, g0, gl, this.st[k]);
    }
    this.at += n;
    const s0 = g * 0.5;
    for (let k = 0; k < N; k++) { const y = o[k], a = (k & 2 ? -s0 : s0), b = ((k >> 1) ^ (k >> 2)) & 1 ? -s0 : s0; if (k & 1) for (let i = 0; i < n; i++) oR[i] += y[i] * a; else for (let i = 0; i < n; i++) oL[i] += y[i] * b; }
    const h = 1 / Math.sqrt(N); had(o, N, n);
    for (let k = 0; k < N; k++) { const b = this.buf[k], y = o[k], q = x[k & 1], sg = k & 4 ? -0.35 : 0.35; for (let i = 0; i < n; i++) b[(p + i) & 4095] = y[i] * h + q[i] * sg; }
    this.p = (p + n) & 4095;
  }
}

/* ---------- strips ---------- */
// bus: eq, warm (drive), comp, seat [x, depth], width, gain dB, early dB, hall dB, wait = extra time before the hall
export const STRIPS = {
  drums: { eq: [['hp', 32], ['pk', 62, 1, 0.9], ['pk', 310, -3.5, 0.9], ['pk', 1300, 5, 0.5], ['pk', 3600, 4.5, 0.7], ['hs', 7500, 2.5]], warm: 2, comp: { th: -12, ra: 2, at: 0.03, re: 0.12, up: 1 }, crush: { th: -34, ra: 8, at: 0.003, re: 0.16, up: 15, mix: 0.2 }, seat: [0, 0.75], width: 1.35, gain: 0, early: -11, hall: -14.5, wait: 0.012 },
  low: { eq: [['hp', 34], ['pk', 85, 1, 0.8], ['pk', 260, -2.5, 0.8], ['pk', 620, 2.5, 0.9], ['pk', 1000, 8, 0.45], ['lp', 9000]], warm: 2.6, comp: { th: -20, ra: 3, at: 0.014, re: 0.14, up: 2 }, seat: [0, 0.3], width: 0.5, gain: 1, early: -26, hall: -34, wait: 0 },
  strings: { eq: [['hp', 60], ['pk', 380, -1.5, 0.8], ['pk', 2600, 1, 0.8], ['hs', 7000, 1.5]], warm: 0.7, comp: { th: -23, ra: 2, at: 0.03, re: 0.25, up: 1.5 }, seat: [-0.35, 0.55], width: 1.7, gain: 0, early: -10, hall: -11, wait: 0.018 },
  plucked: { eq: [['hp', 85], ['pk', 260, -2, 0.9], ['pk', 3300, 1.5, 0.8], ['hs', 8000, 2]], warm: 0.8, comp: { th: -20, ra: 2.4, at: 0.014, re: 0.16, up: 1.5 }, seat: [0.3, 0.25], width: 1.5, gain: 0, early: -13, hall: -13.5, wait: 0.024 },
  winds: { eq: [['hp', 150], ['pk', 420, -1.5, 0.8], ['pk', 2500, 1.5, 0.9], ['hs', 6500, -3]], warm: 0.7, comp: { th: -21, ra: 2.5, at: 0.012, re: 0.2, up: 1.5 }, seat: [0.1, 0.35], width: 1, gain: 0, early: -13, hall: -11, wait: 0.03 },
  brass: { eq: [['hp', 65], ['pk', 330, -2, 0.8], ['pk', 1700, 1.5, 0.8], ['hs', 6500, 1]], warm: 1, comp: { th: -21, ra: 2.5, at: 0.02, re: 0.2, up: 1.5 }, seat: [0.45, 0.8], width: 1.5, gain: 0, early: -9, hall: -11, wait: 0.015 },
  choir: { eq: [['hp', 110], ['pk', 350, -2, 0.8], ['pk', 2800, 2, 0.8], ['hs', 8000, 2]], warm: 0.6, comp: { th: -23, ra: 2, at: 0.03, re: 0.3, up: 1.5 }, seat: [-0.1, 0.95], width: 1.8, gain: 0, early: -10, hall: -8, wait: 0.012 },
  synth: { eq: [['hp', 110], ['pk', 300, -2.5, 0.8], ['hs', 7000, 1]], warm: 0.8, comp: { th: -24, ra: 2, at: 0.02, re: 0.2, up: 1 }, seat: [0, 0.6], width: 1.7, gain: 0, early: -18, hall: -14, wait: 0.02 },
};
// The same music, another place and hour. Section gains in dB, hall, and a tilt over the whole mix.
export const PRINTS = {
  sunset: {},
  night: { gain: { synth: 3, low: 1.5, choir: 1.5, plucked: -1, brass: -1.5, strings: -0.5 }, hall: { rt: 2.8, hi: 0.36 }, wet: 2.5, eq: [['ls', 140, 1.5], ['hs', 5200, -2.5]] },
  winter: { gain: { drums: -2, brass: -2.5, synth: -1, plucked: 1.5, winds: 2, choir: 2.5, strings: 0.5 }, hall: { rt: 3.1, hi: 0.55, size: 1.1 }, wet: 3.5, eq: [['ls', 180, -1.5], ['pk', 700, -1, 0.7], ['hs', 5000, 1.5]] },
};
PRINTS.aurora = PRINTS.night; // a cold night with curtains in it sounds like a night
export const ROOMS = { river: { rt: 2.6, hi: 0.5 }, spine: { rt: 2.9, hi: 0.36, size: 1.12 }, final: { rt: 2 }, title: { rt: 2.9 }, menu: { rt: 2.6 }, defeat: { rt: 2.8 } };
const MASTER = [['hp', 28], ['pk', 210, -1, 0.7], ['pk', 3400, 1.5, 0.6], ['hs', 6500, 6.5, 0.6]];

const TP = (() => { const o = []; for (let p = 1; p < 4; p++) { const c = new Float64Array(12); for (let i = 0; i < 12; i++) { const x = i - 5 - p / 4, w = Math.cos(Math.PI * x / 13) ** 2; c[i] = Math.sin(Math.PI * x) / (Math.PI * x) * w; } o.push(c); } return o; })();
const LA = 64;
class Limiter {
  constructor(ceil = -1.8) { this.c = db(ceil); this.t = new Float32Array(LA).fill(1); this.m = new Float32Array(LA).fill(1); this.i = 0; this.sum = LA; this.r = 1; this.re = 1 - Math.exp(-1 / (0.09 * SR)); this.h = [new Float64Array(12 + BLK), new Float64Array(12 + BLK)]; this.min = 1; }
  curve(L, R, out, n) {
    const pk = this.pk ||= F(); pk.fill(0);
    [L, R].forEach((x, s) => { const h = this.h[s]; let m = 0; for (let i = 0; i < 12; i++) h[i] = h[n + i] || 0; for (let i = 0; i < n; i++) { h[12 + i] = x[i]; }
      for (let i = 0; i < n + 12; i++) { const a = Math.abs(h[i]); if (a > m) m = a; } const hot = m > this.c * 0.6;
      for (let i = 0; i < n; i++) { let p = Math.abs(x[i]); if (hot) for (let q = 0; q < 3; q++) { const c = TP[q]; let v = 0; for (let k = 0; k < 12; k++) v += h[i + 1 + k] * c[k]; if (v < 0) v = -v; if (v > p) p = v; } if (p > pk[i]) pk[i] = p; } });
    const { t, m } = this; let i0 = this.i, sum = this.sum, r = this.r, low = this.low ?? 1, lowAt = this.lowAt ?? 0;
    for (let i = 0; i < n; i++) {
      const g = pk[i] > this.c ? this.c / pk[i] : 1; t[i0] = g; if (g <= low) { low = g; lowAt = 0; } else if (++lowAt >= LA) { low = 1; for (let k = 0; k < LA; k++) { const a = (i0 - k + LA) % LA; if (t[a] < low) { low = t[a]; lowAt = k; } } }
      r = low < r ? low : r + (low - r) * this.re; sum += r - m[i0]; m[i0] = r; i0 = (i0 + 1) % LA; const v = sum / LA; out[i] = v; if (v < this.min) this.min = v;
    }
    let s = 0; for (let k = 0; k < LA; k++) s += m[k]; Object.assign(this, { i: i0, sum: s, r, low, lowAt });
  }
}

/* ---------- the desk ---------- */
export class Desk {
  constructor({ layers = LAYERS, id = '', print = 'sunset', trim = 0, lite = false, raw = false, period = SR * 60 } = {}) {
    const pr = PRINTS[print] || {}; this.layers = layers; this.strips = []; this.pr = pr; this.raw = raw; this.trim = db(trim); this.lite = lite;
    this.room = { rt: 2.3, ...ROOMS[id], ...pr.hall, period }; this.out = layers.map(() => pair()); this.send = layers.map(() => pair()); this.hall = layers.map((l) => new Hall({ ...this.room, lines: lite || l === 'lead' || l === 'drive' ? 8 : 16 })); this.hq = layers.map(() => new Eq([['hp', 190], ['pk', 420, -2.5, 0.7], ['hs', 5500, -1.5]]));
    this.comps = {}; this.gc = F(); this.g2 = F(); this.sum = pair(); this.glue = new Comp({ th: -16, ra: 1.7, at: 0.035, re: 0.25, knee: 8, hp: 90, up: 0.5 }); this.eq = layers.map(() => new Eq([...MASTER, ...(pr.eq || [])])); this.side = layers.map(() => [0, 0]);
    this.lim = new Limiter(); this.dl = layers.map(() => pair(LA)); this.dp = 0; this.wet = db((pr.wet || 0));
  }
  strip(layer, sec) {
    let s = this.strips.find((q) => q.layer === layer && q.sec === sec); if (s) return s;
    const d = STRIPS[sec] || STRIPS.synth; s = { layer, sec, d, x: pair(), eq: new Eq(d.eq), er: new Early(seat(...d.seat, this.room.size || 1)), g: db(d.gain + (this.pr.gain?.[sec] || 0)), e: db(d.early) * this.wet, h: db(d.hall) * this.wet, pre: pair(2048), pp: 0, w: Math.round(d.wait * SR), idle: 1e9, on: false };
    this.strips.push(s); return s;
  }
  // Buses hold this block's dry notes in strip.x; result lands in this.out[layer], LA samples late.
  run(n) {
    const { layers, out, send, gc, g2 } = this; for (let l = 0; l < layers.length; l++) { out[l][0].fill(0); out[l][1].fill(0); send[l][0].fill(0); send[l][1].fill(0); }
    const secs = {}; for (const s of this.strips) { if (s.on) s.idle = 0; else s.idle += n; s.on = false; if (s.idle > SR * 0.5) continue; (secs[s.sec] ||= []).push(s); }
    for (const sec of Object.keys(secs).sort((a, b) => (b === 'drums') - (a === 'drums'))) {
      const list = secs[sec], d = list[0].d; for (const s of list) { s.eq.run(s.x[0], s.x[1], n); if (d.warm) { warm(s.x[0], d.warm, n); warm(s.x[1], d.warm, n); } }
      const c = (this.comps[sec] ||= { a: new Comp(d.comp), b: d.crush && new Comp(d.crush) }), bus = list.map((s) => s.x); c.a.curve(bus, gc, n); if (sec === 'low' && secs.drums) { (this.yield ||= new Comp({ th: -17, ra: 2.5, at: 0.004, re: 0.09 })).curve(secs.drums.map((s) => s.x), g2, n); for (let i = 0; i < n; i++) gc[i] *= g2[i]; } // the bass makes room for the big drums
      if (c.b) { c.b.curve(bus, g2, n); for (let i = 0; i < n; i++) gc[i] += g2[i] * d.crush.mix; }
      for (const s of list) {
        const [L, R] = s.x, l = layers.indexOf(s.layer), oL = out[l][0], oR = out[l][1], w = d.width, g = s.g;
        for (let i = 0; i < n; i++) { const m = (L[i] + R[i]) * 0.5, q = (L[i] - R[i]) * 0.5 * w, k = gc[i] * g; oL[i] += (L[i] = (m + q) * k); oR[i] += (R[i] = (m - q) * k); }
        const [a, b] = s.pre, S = send[l], p = s.pp; for (let i = 0; i < n; i++) { a[(p + i) & 2047] = L[i] * s.h; b[(p + i) & 2047] = R[i] * s.h; const j = (p + i - s.w) & 2047; S[0][i] += a[j]; S[1][i] += b[j]; } s.pp = (p + n) & 2047;
        s.er.run(L, R, oL, oR, s.e, n);
      }
    }
    for (const s of this.strips) if (s.idle > SR * 0.5 && s.idle < SR * 0.8) { const l = layers.indexOf(s.layer); s.x[0].fill(0); s.x[1].fill(0); s.er.run(s.x[0], s.x[1], out[l][0], out[l][1], s.e, n); s.pre[0].fill(0); s.pre[1].fill(0); }
    const [sL, sR] = this.sum; sL.fill(0); sR.fill(0); const sc = 1 - Math.exp(-TAU * 130 / SR), tr = this.trim;
    for (let l = 0; l < layers.length; l++) {
      this.hq[l].run(send[l][0], send[l][1], n); this.hall[l].run(send[l], out[l][0], out[l][1], 1, n); const [L, R] = out[l]; this.eq[l].run(L, R, n);
      let [z, y] = this.side[l]; for (let i = 0; i < n; i++) { const m = (L[i] + R[i]) * 0.5 * tr, s = (L[i] - R[i]) * 0.5 * tr; z += sc * (s - z); const h = s - z; y += sc * (h - y); const q = h - y; L[i] = m + q; R[i] = m - q; sL[i] += L[i]; sR[i] += R[i]; } this.side[l] = [z + 1e-20, y]; // bass stays in the middle
    }
    if (this.raw) return;
    this.glue.curve([this.sum], gc, n); for (let i = 0; i < n; i++) { sL[i] *= gc[i]; sR[i] *= gc[i]; } this.lim.curve(sL, sR, g2, n);
    for (let l = 0; l < layers.length; l++) for (let s = 0; s < 2; s++) { const x = out[l][s], d = this.dl[l][s]; let p = this.dp; for (let i = 0; i < n; i++) { const v = x[i] * gc[i]; x[i] = d[p] * g2[i]; d[p] = v; p = (p + 1) % LA; } }
    this.dp = (this.dp + n) % LA;
  }
}
export const LATE = LA; // samples the desk delays the sound

/* ---------- stem codec: prediction in blocks of 64, the rest in 4, 6 or 8 bits, whatever keeps the error 46 dB under the sound ---------- */
const PRED = [[0, 0], [0.97, 0], [1.9, -0.93], [1.6, -0.75]], Q = 64, HUSH = 1.4e-4;
const STEP = new Float32Array(64); for (let i = 0; i < 64; i++) STEP[i] = 2 ** (-i / 3) / 8;
let TMP = new Uint8Array(0);
export function pack(x) {
  const n = x.length; if (TMP.length < n * 1.1 + 128) TMP = new Uint8Array(Math.ceil(n * 1.1 + 128)); const u = TMP; let p1 = 0, p2 = 0, peak = 0, o = 0; for (let i = 0; i < n; i++) { const a = x[i] < 0 ? -x[i] : x[i]; if (a > peak) peak = a; } if (peak < 6e-5) return null;
  for (let s = 0; s < n; s += Q) {
    const e = Math.min(n, s + Q); let m0 = 0, m1 = 0, m2 = 0, m3 = 0, h1 = p1, h2 = p2, w = 0;
    for (let i = s; i < e; i++) { const v = x[i], a = Math.abs(v), b1 = Math.abs(v - 0.97 * h1), c = Math.abs(v - 1.9 * h1 + 0.93 * h2), d = Math.abs(v - 1.6 * h1 + 0.75 * h2); if (a > m0) m0 = a; if (b1 > m1) m1 = b1; if (c > m2) m2 = c; if (d > m3) m3 = d; h2 = h1; h1 = v; w += v * v; }
    const best = Math.max(1e-7, Math.min(m0, m1, m2, m3)), k = best <= m0 && m0 <= best * 1.0001 ? 0 : best === m1 ? 1 : best === m2 ? 2 : 3, want = 3.46 * Math.max(HUSH, 0.005 * Math.sqrt(w / (e - s)));
    let bits = 0, lim = 7; if (best * 1.15 / 7 > want) { bits = 1; lim = 31; if (best * 1.06 / 31 > want) { bits = 2; lim = 127; } }
    let q = Math.floor(-3 * Math.log2(Math.max(best * (bits ? bits > 1 ? 1.02 : 1.06 : 1.15) / lim, 1e-9) * 8)); q = q < 0 ? 0 : q > 63 ? 63 : q; const st = STEP[q], [a1, a2] = PRED[k]; u[o++] = (k << 6) | q; u[o++] = bits;
    let hold = 0, have = 0; const B = 4 + 2 * bits; for (let i = s; i < s + Q; i++) { const p = a1 * p1 + a2 * p2; let v = i < e ? Math.round((x[i] - p) / st) : 0; v = v > lim ? lim : v < -lim ? -lim : v; hold = (hold << B) | (v + lim); have += B; while (have >= 8) { have -= 8; u[o++] = (hold >> have) & 255; } hold &= (1 << have) - 1; p2 = p1; p1 = p + v * st; }
  }
  return u.slice(0, o);
}
export function unpack(u, out) {
  const n = out.length; let p1 = 0, p2 = 0, o = 0;
  for (let s = 0; s < n; s += Q) {
    const h = u[o++], bits = u[o++], st = STEP[h & 63], a1 = PRED[h >> 6][0], a2 = PRED[h >> 6][1], e = s + Q < n ? s + Q : n;
    if (bits === 2) { for (let i = s; i < e; i++) { const v = a1 * p1 + a2 * p2 + (u[o + i - s] - 127) * st; p2 = p1; p1 = v; out[i] = v; } o += 64; }
    else if (bits === 0) { for (let i = s; i < e; i++) { const j = i - s, c = u[o + (j >> 1)], v = a1 * p1 + a2 * p2 + ((j & 1 ? c & 15 : c >> 4) - 7) * st; p2 = p1; p1 = v; out[i] = v; } o += 32; }
    else { for (let i = s; i < e; i++) { const j = i - s, t = o + (j >> 2) * 3, f = j & 3, c = f === 0 ? u[t] >> 2 : f === 1 ? ((u[t] & 3) << 4) | (u[t + 1] >> 4) : f === 2 ? ((u[t + 1] & 15) << 2) | (u[t + 2] >> 6) : u[t + 2] & 63, v = a1 * p1 + a2 * p2 + (c - 31) * st; p2 = p1; p1 = v; out[i] = v; } o += 48; }
  }
  return out;
}

/* ---------- loudness (ITU-R BS.1770), used to level instruments and to measure ---------- */
export function kweigh(L, R = L) { const a = Float32Array.from(L), b = Float32Array.from(R); new Eq([['hs', 1650, 4, 0.707], ['hp', 38, 0, 0.5]]).run(a, b, a.length); return [a, b]; }
export function loudness(L, R = L, gate = true) {
  const [a, b] = kweigh(L, R), w = Math.round(SR * 0.4), h = w >> 2, p = []; for (let i = 0; i + w <= a.length || !p.length; i += h) { let s = 0; for (let j = i; j < Math.min(a.length, i + w); j++) s += a[j] * a[j] + b[j] * b[j]; p.push(s / w); }
  const lu = (x) => -0.691 + 10 * Math.log10(x + 1e-12), max = lu(Math.max(...p)), avg = (q) => q.reduce((s, x) => s + x, 0) / Math.max(1, q.length); if (!gate) return { max };
  let q = p.filter((x) => lu(x) > -70); const g = lu(avg(q)) - 10; q = q.filter((x) => lu(x) > g); return { lufs: lu(avg(q)), max, blocks: p.map(lu) };
}
