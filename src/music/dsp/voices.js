// Band limited wavetables, many-player sections, additive winds, moving formants, level matching. No DOM.
import { TAU, NM, NZ, bq, filt, clamp, up2 } from './core.js';
export const VB = 64; // control block of the section voices

const FFTW = new Map();
export function fft(re, im) {
  const n = re.length; let w = FFTW.get(n);
  if (!w) { w = { c: new Float64Array(n / 2), s: new Float64Array(n / 2) }; for (let i = 0; i < n / 2; i++) { w.c[i] = Math.cos(TAU * i / n); w.s[i] = Math.sin(TAU * i / n); } FFTW.set(n, w); }
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, st = n / len;
    for (let i = 0; i < n; i += len) for (let k = 0, m = 0; k < h; k++, m += st) { const a = i + k, b = a + h, c = w.c[m], s = w.s[m], x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
// One period from harmonic amplitudes amp(h, hz). phase(h) in radians. Unit rms, guard sample at the end.
const TABS = new Map();
export function table(key, f0, sr, amp, phase) {
  const id = key + '|' + Math.round(f0 * 4) + '|' + sr; let t = TABS.get(id); if (t) return t;
  if (TABS.size > 160) TABS.clear();
  const N = f0 < 90 ? 8192 : f0 < 360 ? 4096 : 2048, H = Math.min(N / 5, Math.floor(Math.min(sr * 0.43, 17000) / f0)) | 0, re = new Float64Array(N), im = new Float64Array(N);
  for (let h = 1; h <= H; h++) { const a = amp(h, h * f0) * (h > H * 0.85 ? (H - h + 1) / (H * 0.15 + 1) : 1), p = phase ? phase(h) : -Math.PI / 2; re[h] = a * Math.cos(p); im[h] = a * Math.sin(p); }
  fft(re, im); let e = 0; for (let i = 0; i < N; i++) e += re[i] * re[i]; e = 1 / Math.sqrt(e / N + 1e-20);
  t = new Float32Array(N + 1); for (let i = 0; i < N; i++) t[i] = re[i] * e; t[N] = t[0]; TABS.set(id, t); return t;
}
// Adds one player to L and R (the same array for mono, then gl is the gain). f(t) Hz, amp(t), bri(t) 0..1 along tabs (dark to bright). st = first sample, t counts from there.
export function player(L, R, sr, { st = 0, n = L.length - st, f, amp, bri, tabs, gl = 1, gr = 1, ph = 0 }) {
  n = Math.min(n, L.length - st); const N = tabs[0].length - 1, M = N - 1, top = tabs.length - 1; let p = ph * N, a = amp(0), k0 = -1, A, B, wa = 0, wb = 0; const inv = N / sr;
  for (let i = 0; i < n; i += VB) {
    const e = Math.min(n, i + VB), t = (i + VB) / sr, a1 = amp(t), da = (a1 - a) / VB, dp = f(t) * inv, b = top ? clamp(bri(t), 0, 1) * top : 0, k = top ? Math.min(top - 1, b | 0) : 0, x = top ? b - k : 0;
    if (a < 1e-5 && a1 < 1e-5) { a = a1; p = (p + dp * (e - i)) % N; continue; }
    if (k0 !== k) { A = tabs[Math.max(0, k)]; B = tabs[Math.min(top, k + 1)]; if (k0 >= 0) { if (k > k0) { wa = 0 + wb; wb = 0; } else { wb = wa; wa = 0; } } else { wa = 1 - x; wb = x; } k0 = k; }
    const dwa = (1 - x - wa) / VB, dwb = (x - wb) / VB;
    if (!top) for (let j = st + i, z = st + e; j < z; j++) { const q = p | 0, y = (A[q] + (p - q) * (A[q + 1] - A[q])) * a; L[j] += y * gl; R[j] += y * gr; a += da; p += dp; if (p >= N) p -= N; }
    else if (L === R) for (let j = st + i, z = st + e; j < z; j++) { const q = p | 0, r = p - q; L[j] += (wa * (A[q] + r * (A[q + 1] - A[q])) + wb * (B[q] + r * (B[q + 1] - B[q]))) * a * gl; a += da; wa += dwa; wb += dwb; p += dp; if (p >= N) p -= N; }
    else for (let j = st + i, z = st + e; j < z; j++) {
      const q = p | 0, r = p - q, y = (wa * (A[q] + r * (A[q + 1] - A[q])) + wb * (B[q] + r * (B[q + 1] - B[q]))) * a;
      L[j] += y * gl; R[j] += y * gr; a += da; wa += dwa; wb += dwb; p += dp; if (p >= N) p -= N;
    }
    a = a1; wa = 1 - x; wb = x;
  }
}
// Noise shaped by env(t), added to L and R as two different noises (width w) from sample st.
export function hiss(L, R, sr, r, env, { st = 0, n = L.length - st, w = 0.6 } = {}) {
  let o = (r.u() * NM) | 0, u = (r.u() * NM) | 0, a = env(0); n = Math.min(n, L.length - st);
  for (let i = 0; i < n; i += VB) { const e = Math.min(n, i + VB), a1 = env((i + VB) / sr), d = (a1 - a) / VB; if (a < 1e-6 && a1 < 1e-6) { a = a1; continue; }
    for (let j = i; j < e; j++) { const c = NZ[(o + j) & NM], s = NZ[(u + j) & NM] * w; L[st + j] += (c + s) * a; R[st + j] += (c - s) * a; a += d; } a = a1; }
}
// Formant filters in parallel; tracks = [{ f(t), bw, g(t) or number }]. Coefficients move every VB samples.
export function formants(x, tracks, sr, direct = 0) {
  const n = x.length, y = new Float32Array(n); if (direct) for (let i = 0; i < n; i++) y[i] = x[i] * direct;
  for (let m = 0; m < tracks.length; m++) { const T = tracks[m], sg = m & 1 ? -1 : 1; let s1 = 0, s2 = 0, g0 = typeof T.g === 'number' ? T.g : T.g(0);
    for (let i = 0; i < n; i += VB) { const e = Math.min(n, i + VB), t = i / sr, fr = clamp(T.f(t), 60, sr * 0.45), g = Math.tan(Math.PI * fr / sr), k = T.bw / fr, a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, gg = typeof T.g === 'number' ? T.g : T.g(t), dg = (gg - g0) / VB; let q = g0;
      for (let j = i; j < e; j++) { const v3 = x[j] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; y[j] += v1 * k * q * sg; q += dg; } g0 = gg; } }
  return y;
}
// Harmonic tone with every partial on its own: fill(t, amps) sets the amplitudes, f(t) the pitch.
const SN = (() => { const a = new Float32Array(8193); for (let i = 0; i <= 8192; i++) a[i] = Math.sin(TAU * i / 8192); return a; })();
export function partials(out, sr, H, f, fill, phOut) {
  const n = out.length, a = new Float64Array(H + 1), b = new Float64Array(H + 1), d = new Float64Array(H + 1); let p = 0; fill(0, a);
  for (let i = 0; i < n; i += VB) { const e = Math.min(n, i + VB), t = (i + VB) / sr, fr = f(t), dp = fr / sr; fill(t, b); let M = 0; for (let h = 1; h <= H; h++) { if (h * fr > sr * 0.43) b[h] = 0; d[h] = (b[h] - a[h]) / VB; if (a[h] > 1e-6 || b[h] > 1e-6) M = h; }
    for (let j = i; j < e; j++) { const x = p * 8192, q = x | 0, s = SN[q] + (x - q) * (SN[q + 1] - SN[q]), x2 = x + 2048 >= 8192 ? x - 6144 : x + 2048, q2 = x2 | 0, c2 = 2 * (SN[q2] + (x2 - q2) * (SN[q2 + 1] - SN[q2])); let y = 0, s0 = 0, s1 = s;
      for (let h = 1; h <= M; h++) { y += s1 * a[h]; a[h] += d[h]; const v = c2 * s1 - s0; s0 = s1; s1 = v; } out[j] += y; if (phOut) phOut[j] = p; p += dp; if (p >= 1) p -= 1; }
    for (let h = 1; h <= H; h++) a[h] = b[h]; }
  return out;
}
/* ---------- level ---------- */
// Loudest window of win seconds, after a gentle ear weighting (less below 90 Hz, a little more above 1.5 kHz).
export function loud(L, R, sr, win) {
  const w = Math.max(64, Math.round(win * sr / 4)), n = L.length, c = 1 - Math.exp(-TAU * 90 / sr), d = 1 - Math.exp(-TAU * 1500 / sr), E = []; let s = 0, u = 0, e = 0, m = 0;
  for (let i = 0; i < n; i++) { const x = (L[i] + R[i]) * 0.5, z = (L[i] - R[i]) * 0.5; s += c * (x - s); const h = x - s; u += d * (h - u); const y = h + 0.5 * (h - u); e += y * y + z * z; if (++m === w) { E.push(e); e = 0; m = 0; } }
  if (m) E.push(e); let b = 0; for (let i = 0; i < E.length; i++) { const v = E[i] + (E[i + 1] || 0) + (E[i + 2] || 0) + (E[i + 3] || 0); if (v > b) b = v; } return Math.sqrt(b / (w * 4));
}
export function peak(L, R) { let p = 0; for (let i = 0; i < L.length; i++) { const a = Math.abs(L[i]), b = Math.abs(R[i]); if (a > p) p = a; if (b > p) p = b; } return p; }
export function scale(L, R, g) { for (let i = 0; i < L.length; i++) L[i] *= g; if (R !== L) for (let i = 0; i < R.length; i++) R[i] *= g; }
// Cuts the silent end and fades the last few milliseconds.
export function trim(o, sr, floor = 2.5e-4) {
  let { L, R } = o, n = L.length; while (n > 64 && Math.abs(L[n - 1]) < floor && Math.abs(R[n - 1]) < floor) n--;
  n = Math.min(L.length, n + 32); if (n < L.length * 0.95) { const s = L === R; L = L.slice(0, n); R = s ? L : R.slice(0, n); }
  let end = 0; for (let i = Math.max(0, n - 600); i < n; i++) end = Math.max(end, Math.abs(L[i])); // still sounding where the buffer stops: a longer fade
  const f = Math.min(n, Math.round(end > 0.002 ? Math.min(n * 0.25, sr * 0.4) : sr * 0.006)); for (let i = 0; i < f; i++) { const g = (i / f) ** 1.5; L[n - 1 - i] *= g; if (R !== L) R[n - 1 - i] *= g; } return { L, R };
}
export const eq = (o, ...c) => { for (const k of c) { filt(o.L, k); if (o.R !== o.L) filt(o.R, k); } return o; };
export const bus = (n) => ({ L: new Float32Array(n), R: new Float32Array(n) });
export { bq };
// Twice the rate through a 23 tap half band filter: dark or low sounds are computed at half rate.
export function double(o) { const L = up2(o.L); return { L, R: o.R === o.L ? L : up2(o.R) }; }
