// Small DSP toolkit for the ahead-of-time instruments: random, filters, modal banks, tables, ensembles. No DOM.
export const TAU = Math.PI * 2, CR = 32; // CR = control block in samples
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
export const db = (x) => 10 ** (x / 20);
export const cents = (c) => Math.exp(c * 5.776226504666211e-4);
export const soft = (x) => { if (x > 3) return 1; if (x < -3) return -1; const y = x * x; return x * (27 + y) / (27 + 9 * y); }; // close to tanh, much cheaper

export class Rng {
  constructor(seed) { let h = (seed | 0) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); this.s = (h ^ (h >>> 13)) | 1; }
  u() { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s; return (s >>> 0) / 4294967296; }
  n() { return this.u() * 2 - 1; }
  g() { return (this.u() + this.u() + this.u() + this.u() - 2) * 1.73; } // about normal, sigma 1
  r(a, b) { return a + (b - a) * this.u(); }
}
export const NM = 131071;
export const NZ = (() => { const a = new Float32Array(NM + 2), r = new Rng(77); for (let i = 0; i < NM + 2; i++) a[i] = r.n(); return a; })();

// Slow random curve, about -1..1, sampled at control rate.
export class Wob {
  constructor(r, rate, crate) { this.r = r; this.d = rate / crate; this.x = r.u(); this.a = r.n(); this.b = r.n(); }
  next() { this.x += this.d * (0.6 + 0.8 * this.r.u()); if (this.x >= 1) { this.x -= 1; if (this.x >= 1) this.x = 0; this.a = this.b; this.b = this.r.n(); } const k = this.x; return this.a + (this.b - this.a) * k * k * (3 - 2 * k); }
}

/* ---------- filters (in place) ---------- */
export function bq(type, f, q, sr, g = 0) {
  const w = TAU * Math.min(f, sr * 0.47) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (g / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b1 = -1 - c; b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'pk') { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  else { const h = type === 'hs' ? 1 : -1, k = 2 * Math.sqrt(A) * al; // shelves
    b0 = A * (A + 1 + h * (A - 1) * c + k); b1 = -2 * h * A * (A - 1 + h * (A + 1) * c); b2 = A * (A + 1 + h * (A - 1) * c - k);
    a0 = A + 1 - h * (A - 1) * c + k; a1 = 2 * h * (A - 1 - h * (A + 1) * c); a2 = A + 1 - h * (A - 1) * c - k; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
export function filt(x, c, n = x.length) {
  const b0 = c[0], b1 = c[1], b2 = c[2], a1 = c[3], a2 = c[4]; let z1 = 0, z2 = 0;
  for (let i = 0; i < n; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; }
  return x;
}
// State variable filter with a moving cutoff. fc(t) in Hz.
export function sweep(x, type, fc, q, sr) {
  const n = x.length, k = 1 / q; let s1 = 0, s2 = 0;
  for (let i = 0; i < n; i += CR) {
    const g = Math.tan(Math.PI * clamp(fc(i / sr), 15, sr * 0.45) / sr), a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, e = Math.min(n, i + CR);
    if (type === 'lp') for (let j = i; j < e; j++) { const v3 = x[j] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; x[j] = v2; }
    else if (type === 'bp') for (let j = i; j < e; j++) { const v3 = x[j] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; x[j] = v1 * k; }
    else for (let j = i; j < e; j++) { const v0 = x[j], v3 = v0 - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; x[j] = v0 - k * v1 - v2; }
  }
  return x;
}
export function onep(x, f, sr) { const a = 1 - Math.exp(-TAU * f / sr); let s = 0; for (let i = 0; i < x.length; i++) { s += a * (x[i] - s); x[i] = s; } return x; }
export function onehp(x, f, sr) { const a = 1 - Math.exp(-TAU * f / sr); let s = 0; for (let i = 0; i < x.length; i++) { s += a * (x[i] - s); x[i] -= s; } return x; }

// Parallel resonator bank: returns direct * x + sum of modes [f, Q, gain]. This is the instrument body.
export function bank(x, modes, sr, direct = 0, n = x.length) {
  const y = new Float32Array(x.length), C = [];
  if (direct) for (let i = 0; i < n; i++) y[i] = x[i] * direct;
  for (const [f, q, g] of modes) if (f < sr * 0.45) { const c = bq('bp', f, q, sr); C.push([c[0] * g, c[3], c[4]]); }
  while (C.length % 4) C.push([0, 0, 0]);
  for (let m = 0; m < C.length; m += 4) {
    const [g0, a0, b0] = C[m], [g1, a1, b1] = C[m + 1], [g2, a2, b2] = C[m + 2], [g3, a3, b3] = C[m + 3];
    let x1 = 0, x2 = 0, p0 = 0, q0 = 0, p1 = 0, q1 = 0, p2 = 0, q2 = 0, p3 = 0, q3 = 0;
    for (let i = 0; i < n; i++) {
      const v = x[i], d = v - x2; x2 = x1; x1 = v;
      const s0 = g0 * d - a0 * p0 - b0 * q0; q0 = p0; p0 = s0;
      const s1 = g1 * d - a1 * p1 - b1 * q1; q1 = p1; p1 = s1;
      const s2 = g2 * d - a2 * p2 - b2 * q2; q2 = p2; p2 = s2;
      const s3 = g3 * d - a3 * p3 - b3 * q3; q3 = p3; p3 = s3;
      y[i] += s0 + s1 + s2 + s3;
    }
  }
  return y;
}
// Same body for both sides, but each mode radiates a little differently to the left and the right.
export function skew(modes, k, seed) { const r = new Rng(seed); return modes.map(([f, q, g]) => [f * (1 + 0.012 * k * r.n()), q, g * (1 + 0.55 * k * r.n())]); }

/* ---------- struck bodies ---------- */
// Spectrum of a half-sine contact pulse of length tc: soft or slow sticks lose the high modes.
export const contact = (f, tc) => { const u = 2 * f * tc; return Math.abs(u - 1) < 0.02 ? 0.785 : Math.abs(Math.cos(Math.PI * f * tc) / (1 - u * u)) * 0.85 + 0.15 / (1 + u * u); };
// Adds decaying modes [f, amp, t60, phase?] to out from sample st. glide = relative rise at the hit, tau its time.
export function strike(out, st, modes, sr, gain = 1, glide = 0, tau = 0.06) {
  for (const [f0, a, t60, ph = 0] of modes) {
    if (f0 > sr * 0.45 || a === 0) continue;
    const am = Math.abs(a * gain); if (am < 2e-5) continue;
    const n = Math.min(out.length - st, Math.ceil(t60 * sr * Math.log10(am / 1e-5) / 3)); if (n < 8) continue;
    const r = Math.exp(-6.908 / (t60 * sr));
    let c = Math.cos(ph) * am * Math.sign(a), s = Math.sin(ph) * am * Math.sign(a), i = 0;
    if (glide > 0) {
      const e = Math.min(n, Math.ceil(tau * sr * Math.log(glide / 0.0004)));
      while (i < e) {
        const w = TAU * f0 * (1 + glide * Math.exp(-(i + CR / 2) / (tau * sr))) / sr, cw = r * Math.cos(w), sw = r * Math.sin(w), z = Math.min(n, i + CR);
        for (; i < z; i++) { out[st + i] += s; const t = c * cw - s * sw; s = c * sw + s * cw; c = t; }
      }
    }
    const w = TAU * f0 / sr, k = 2 * r * Math.cos(w), r2 = r * r;
    let y1 = s, y2 = (s * Math.cos(w) - c * Math.sin(w)) / r; // y[i], y[i-1]
    for (; i < n; i++) { out[st + i] += y1; const y = k * y1 - r2 * y2; y2 = y1; y1 = y; }
  }
  return out;
}
export function besselJ(m, x) { let s = 0; for (let i = 0; i < 64; i++) { const t = Math.PI * (i + 0.5) / 64; s += Math.cos(m * t - x * Math.sin(t)); } return s / 64; }
// Zeros of J_m, by scan and bisection: circular membrane modes sorted by frequency.
export const MEMBRANE = (() => {
  const l = [];
  for (let m = 0; m < 15; m++) { let p = besselJ(m, 0.5 + m * 0.8), x = 0.5 + m * 0.8, k = 0;
    while (k < 6 && x < 24) { const x1 = x + 0.1, q = besselJ(m, x1); if (p * q < 0) { let a = x, b = x1; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (besselJ(m, a) * besselJ(m, c) <= 0) b = c; else a = c; } l.push([m, ++k, (a + b) / 2]); } p = q; x = x1; } }
  return l.sort((a, b) => a[2] - b[2]);
})();

// Noise burst through a band pass, exponential decay t60, attack at.
export function puff(out, st, r, sr, { g = 1, f = 2000, q = 0.7, t = 0.05, at = 0.0005, type = 'bp', f1 = 0 }) {
  const n = Math.min(out.length - st, Math.ceil(sr * (t * 1.25 + at))); if (n < 4) return out;
  const a = new Float32Array(n), k = Math.exp(-6.908 / (t * sr)), ai = 1 / Math.max(1, at * sr); let o = (r.u() * NM) | 0, e = g;
  for (let i = 0; i < n; i++) { a[i] = NZ[(o + i) & NM] * e * (i * ai < 1 ? i * ai : 1); if (i * ai >= 1) e *= k; }
  if (f1) sweep(a, type, (u) => f * (f1 / f) ** Math.min(1, u / t), q, sr); else filt(a, bq(type, f, q, sr));
  for (let i = 0; i < n; i++) out[st + i] += a[i];
  return out;
}
// Early reflections of the place around a big source: a few filtered copies per side.
export function room(m, sr, { g = 0.3, size = 1, lp = 2600, seed = 1, dir = 1, wide = 0.25 } = {}) {
  const r = new Rng(seed), n = m.length, w = onep(Float32Array.from(m), lp, sr), L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = R[i] = m[i] * dir;
  for (const o of [L, R]) for (let k = 0; k < 9; k++) {
    const d = Math.round(sr * size * (0.009 + 0.0095 * k + 0.008 * r.u())), a = g * 0.86 ** k * (r.u() < 0.5 ? -1 : 1) * (1 - wide + 2 * wide * r.u());
    for (let i = d; i < n; i++) o[i] += w[i - d] * a;
  }
  return { L, R };
}
export const mono = (m) => ({ L: m, R: m });
// Place a mono sound: level difference plus a very small time and tone difference.
export function place(m, sr, pan, w = 0.0003) {
  const n = m.length, L = new Float32Array(n), R = new Float32Array(n), d = Math.round(Math.abs(pan) * w * 2 * sr), a = Math.cos((pan + 1) * Math.PI / 4) * 1.414, b = Math.sin((pan + 1) * Math.PI / 4) * 1.414;
  const dl = pan > 0 ? d : 0, dr = pan < 0 ? d : 0;
  for (let i = 0; i < n; i++) { if (i >= dl) L[i] = m[i - dl] * a; if (i >= dr) R[i] = m[i - dr] * b; }
  return { L, R };
}
// Half band filters: 23 taps, every second one zero.
const U2 = [1, 3, 5, 7, 9, 11].map((k) => Math.sin(Math.PI * k / 2) / (Math.PI * k / 2) * (0.42 + 0.5 * Math.cos(Math.PI * k / 12) + 0.08 * Math.cos(TAU * k / 12))), UG = 0.5 / U2.reduce((a, b) => a + b), [HA, HB, HC, HD, HE, HF] = U2.map((v) => v * UG);
export function up2(x, pad = 0) { const n = x.length, y = new Float32Array(2 * (n + pad)), p = new Float32Array(n + pad + 13); p.set(x, 6);
  for (let i = 0, q = 6, z = n + pad; i < z; i++, q++) { y[2 * i] = p[q]; y[2 * i + 1] = HA * (p[q] + p[q + 1]) + HB * (p[q - 1] + p[q + 2]) + HC * (p[q - 2] + p[q + 3]) + HD * (p[q - 3] + p[q + 4]) + HE * (p[q - 4] + p[q + 5]) + HF * (p[q - 5] + p[q + 6]); } return y; }
// Soft clip at twice the rate, so bright input does not fold back. In place.
export function drive2(x, k, bias = 0) {
  const n = x.length, u = up2(x, 6), y = new Float32Array(u.length + 24), o = soft(bias), g = 0.5 / k; for (let i = 0; i < u.length; i++) y[i + 12] = (soft(u[i] * k + bias) - o) * g;
  for (let i = 0; i < n; i++) { const c = 2 * i + 12; x[i] = y[c] + HA * (y[c - 1] + y[c + 1]) + HB * (y[c - 3] + y[c + 3]) + HC * (y[c - 5] + y[c + 5]) + HD * (y[c - 7] + y[c + 7]) + HE * (y[c - 9] + y[c + 9]) + HF * (y[c - 11] + y[c + 11]); } return x;
}
