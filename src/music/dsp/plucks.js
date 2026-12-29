// Koto, shamisen, biwa: digital waveguide strings with pick position, two polarisations, stiffness, sawari contact and a wooden or skin body.
import { TAU, hz, mix, cents, clamp, bank, skew, puff, room, onehp, onep, smooth, strike, Wob } from './core.js';

// One string polarisation, added to out from st. pitch(t) Hz; t1 = ring of the fundamental, t4 = ring at 4 kHz; saw = sawari depth.
function string(out, st, sr, r, { pitch, vel, pos, hard, t1, t4, saw = 0, saRef = 0.25, stiff = 0.25, gain = 1, damp = 1e9, dampT = 0.15, moving = true, grit = 0.1 }) {
  const n = out.length - st, f0 = pitch(0), w0 = TAU * f0 / sr, w4 = TAU * Math.min(4000 + f0, sr * 0.4) / sr;
  // one pole loop loss: b from the wanted ratio of losses at f0 and near 4 kHz
  const mag = (b, w) => (1 - b) / Math.sqrt(1 + b * b - 2 * b * Math.cos(w)), g1 = 10 ** (-3 / (f0 * t1)), g4 = 10 ** (-3 / (f0 * t4)); let lo = 0, hi = 0.95;
  for (let i = 0; i < 22; i++) { const b = (lo + hi) / 2; if (mag(b, w4) / mag(b, w0) * g1 > g4) lo = b; else hi = b; }
  const b = lo, g = Math.min(0.99995, g1 / mag(b, w0)), gd = Math.min(g, 10 ** (-3 / (f0 * dampT))), dk = TAU * 2.5 / sr, c = -stiff, apd = (w) => (2 * Math.atan2((1 - c) / (1 + c) * Math.tan(w / 2), 1)) / w;
  const lag = (w) => Math.atan2(b * Math.sin(w), 1 - b * Math.cos(w)) / w + apd(w) + (saw ? 1 + saw * saw * 0.55 : 0) - Math.atan(dk / w) / w; // dk = slow leak that keeps the one sided sawari from drifting
  const S = 4096, M = S - 1, dl = new Float32Array(S), N0 = sr / f0, W = Math.max(3, pos * N0), exc = new Float32Array(Math.ceil(N0 * 1.02) + 48);
  for (let i = 0; i < exc.length; i++) exc[i] = (i < W ? 1 - pos : i < N0 ? -pos : 0) * (1 + grit * r.n()) + (i < W ? grit * 0.5 * r.n() : 0);
  onep(exc, hard, sr); onep(exc, hard * 1.8, sr); const eg = vel * gain;
  let wp = 0, lp = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0, D = N0 - lag(w0), D1 = D, dD = 0, h0 = 0, h1 = 0, h2 = 0, h3 = 0, di = 0, gg = g, quiet = 0, dc = 0, top = 0, lvl = 0, gs = 1; const fall = 10 ** (-3 * 32 / (t1 * sr));
  const set = (d) => { di = Math.floor(d) - 1; const x = d - di; h0 = -(x - 1) * (x - 2) * (x - 3) / 6; h1 = x * (x - 2) * (x - 3) / 2; h2 = -x * (x - 1) * (x - 3) / 2; h3 = x * (x - 1) * (x - 2) / 6; }; set(D);
  for (let i = 0; i < n; i += 32) {
    const e = Math.min(n, i + 32), t = (i + 32) / sr; if (moving) { const f = pitch(t); D1 = Math.min(S - 8, sr / f - lag(TAU * f / sr)); dD = (D1 - D) / 32; } if (i / sr > damp) gg = Math.max(gd, gg - (g - gd) * 0.1); let mx = 0; if (saw && i > exc.length) { top = i < exc.length + 2 * N0 ? Math.max(top, lvl) : top * fall; gs = lvl > top ? Math.max(0.93, top / lvl) : 1; } // the buzzing contact may move energy upwards but never add any
    for (let j = i; j < e; j++) {
      if (dD !== 0) { D += dD; set(D); }
      const q = wp - di, x = h0 * dl[q & M] + h1 * dl[(q - 1) & M] + h2 * dl[(q - 2) & M] + h3 * dl[(q - 3) & M];
      lp = (1 - b) * x + b * lp; let y = lp * gg * gs; const ap = c * y + a1 - c * a2; a1 = y; a2 = ap; y = ap; // loss, then stiffness
      if (saw) { const k = saw * z2 / (Math.abs(z2) + saRef), v = k * y + z1 - k * z2; z1 = y; z2 = v; y = v; } // string wraps on the bridge while it swings one way
      if (j < exc.length) y += exc[j] * eg; dc += dk * (y - dc); y -= dc; if (y > 4 || y < -4) y = 0;
      dl[wp & M] = y; wp++; out[st + j] += y; if (y > mx) mx = y;
    }
    lvl = Math.max(mx, lvl * 0.8); D = moving ? D1 : D; if (mx < 1.5e-5 && i > exc.length) { if (++quiet > 40) break; } else quiet = 0;
  }
}
const K_BODY = [[82, 9, 0.5], [128, 14, 0.9], [176, 18, 0.8], [241, 20, 1], [318, 22, 0.8], [402, 24, 0.9], [523, 24, 0.7], [667, 26, 0.75], [842, 26, 0.55], [1080, 24, 0.55], [1390, 18, 0.8], [1820, 14, 0.95], [2450, 10, 1], [3300, 7, 0.9], [4600, 5, 0.6]];
const S_BODY = [[165, 5, 0.5], [298, 7, 0.9], [431, 8, 1], [587, 9, 1], [742, 9, 0.9], [933, 10, 0.95], [1180, 10, 0.8], [1490, 9, 0.8], [1930, 8, 0.75], [2560, 7, 0.75], [3350, 6, 0.6], [4500, 5, 0.4], [6200, 4, 0.2]];
const B_BODY = [[98, 8, 0.4], [147, 10, 0.8], [214, 12, 0.9], [305, 13, 1], [428, 14, 0.9], [566, 14, 0.8], [748, 13, 0.8], [990, 12, 0.7], [1330, 11, 0.7], [1790, 9, 0.7], [2480, 7, 0.65], [3500, 6, 0.5], [5100, 5, 0.3]];
function body(m, modes, sr, seed, direct, wide, rm) {
  const L = bank(m, skew(modes, wide, seed), sr, direct), R = bank(m, skew(modes, wide, seed + 1), sr, direct); if (!rm) return { L, R };
  const n = m.length, lp = onep(Float32Array.from(m), 3000, sr); for (const [o, k] of [[L, 0], [R, 3]]) for (let i = 0; i < 4; i++) { const d = Math.round(sr * (0.007 + 0.0083 * i + 0.0021 * k)), g = rm * 0.8 ** i * (i & 1 ? -1 : 1); for (let j = d; j < n; j++) o[j] += lp[j - d] * g; } return { L, R };
}
// Where the pitch goes: strong plucks start sharp, then press vibrato, slides, falls.
function contour({ midi, dur, art, to, r, vel }, { sharp, vibRate, vibDepth, vibDelay, slideT = 0.11, slideAt = 0.28 }) {
  const f = hz(midi) * cents(2.5 * r.n()), up = sharp * vel * vel, s = to != null ? to - midi : -2, at = Math.min(0.32, dur * slideAt), rate = vibRate * r.r(0.92, 1.08), dep = vibDepth * r.r(0.6, 1.2) * (dur > 0.55 ? 1 : 0);
  return (t) => { let c = up * Math.exp(-t / 0.07); if (art === 'sl') c += 100 * s * smooth((t - at) / slideT); if (dep && art !== 'mu' && art !== 'tr') { const u = smooth((t - vibDelay) / 0.35); if (u) c += dep * u * (0.5 - 0.5 * Math.cos(TAU * rate * (t - vibDelay))) * Math.exp(-Math.max(0, t - 1.4) * 0.9); } return f * cents(c); };
}
function strokes(art, dur, r, rate, vel) { if (art !== 'tr') return [[0, vel]]; const l = []; let t = 0, i = 0; while (t < dur - 0.02) { l.push([t, vel * mix(0.6, 1, Math.min(1, t / dur)) * (i++ & 1 ? 0.82 : 1) * r.r(0.9, 1.06)]); t += r.r(0.9, 1.1) / (rate * mix(0.85, 1.1, Math.min(1, t / dur))); } return l; }

export function koto(o) {
  const { midi, dur, vel, art, sr, r } = o, f0 = hz(midi), mu = art === 'mu', st = art === 'st', T1 = clamp(3.6 * (220 / f0) ** 0.42, 1, 5), ring = mu ? 0.3 : st ? dur + 0.35 : dur + 1.5, n = Math.ceil(sr * Math.min(6, ring)), m = new Float32Array(n), p = contour(o, { sharp: 9, vibRate: 5, vibDepth: 24, vibDelay: 0.3 });
  const S = strokes(art, dur, r, 12, vel); S.forEach(([t, v], i) => { const s = Math.round(t * sr), next = S[i + 1], hard = mix(900, 11500, v ** 1.2) * (art === 'lg' ? 0.55 : 1) * (mu ? 0.5 : 1), pos = clamp(r.r(0.1, 0.16) * (art === 'ac' ? 0.7 : 1), 0.05, 0.3), q = { vel: v, pos, hard, stiff: 0.32, damp: next ? next[0] - t - 0.004 : mu ? 0 : dur, dampT: next ? 0.03 : mu ? 0.16 : st ? 0.18 : 1.1, moving: art === 'sl' || dur > 0.55 || i === 0 };
    string(m, s, sr, r, { ...q, pitch: p, t1: T1, t4: 0.55 + 0.2 * v, gain: 0.72 }); string(m, s, sr, r, { ...q, pitch: (x) => p(x) * 1.0007, t1: T1 * 0.36, t4: 0.16, gain: 0.55, grit: 0.25 });
    puff(m, s, r, sr, { g: 0.32 * v, f: 3900, q: 0.8, t: 0.008, at: 0.0004 }); puff(m, s, r, sr, { g: 0.55 * v, f: 240, q: 0.9, t: 0.05, at: 0.001 }); }); // ivory pick, knock of the long wooden body
  if (!mu && !st) strike(m, 0, [[f0 * 1.5, 0.008, 2.2], [f0 * 2.003, 0.02, 2.4], [f0 * 0.75, 0.006, 2.5], [f0 * 3.004, 0.01, 1.6]].map(([f, a, t]) => [f, a * vel, Math.min(t, ring), r.n()]), sr); // the other strings answer
  onehp(m, 60, sr); return body(m, K_BODY, sr, 31, 0.75, 0.7, 0.07);
}
export function shamisen(o) {
  const { midi, dur, vel, art, sr, r } = o, f0 = hz(midi), mu = art === 'mu', st = art === 'st', T1 = clamp(1.35 * (260 / f0) ** 0.55, 0.45, 2), low = clamp((64 - midi) / 14, 0, 1), n = Math.ceil(sr * Math.min(4, (mu ? 0.3 : dur + (st ? 0.2 : 0.55)))), m = new Float32Array(n), p = contour(o, { sharp: 22, vibRate: 5.6, vibDepth: 18, vibDelay: 0.22, slideT: 0.07 });
  const S = strokes(art, dur, r, 13, vel); S.forEach(([t, v], i) => { const s = Math.round(t * sr), next = S[i + 1], q = { vel: v, pos: r.r(0.07, 0.12), hard: mix(2600, 11000, v) * (art === 'lg' ? 0.45 : 1), stiff: 0.15, saw: mu ? 0.12 : 0.3 + 0.28 * low, saRef: 0.12, damp: next ? next[0] - t - 0.004 : mu ? 0 : dur, dampT: next ? 0.03 : mu ? 0.09 : st ? 0.08 : 0.32, moving: art === 'sl' || dur > 0.55 || i === 0 };
    string(m, s, sr, r, { ...q, pitch: p, t1: T1, t4: 0.3 + 0.2 * low, gain: 0.7 }); string(m, s, sr, r, { ...q, pitch: (x) => p(x) * 0.9992, t1: T1 * 0.4, t4: 0.12, gain: 0.5, saw: q.saw * 0.6 });
    const hit = v * (art === 'lg' ? 0.15 : 1); puff(m, s, r, sr, { g: 0.9 * hit, f: 720, q: 0.7, t: 0.045, at: 0.0005 }); puff(m, s, r, sr, { g: 0.6 * hit, f: 3000, q: 0.6, t: 0.011, at: 0.0002 }); // the plectrum lands on the skin
    strike(m, s, [[196, 0.22, 0.11], [318, 0.3, 0.09], [470, 0.22, 0.07], [690, 0.16, 0.05], [1020, 0.1, 0.035]].map(([f, a, d]) => [f * (1 + 0.03 * r.n()), a, d, r.n()]), sr, hit * (art === 'ac' ? 1.5 : 0.8)); });
  onehp(m, 110, sr); return body(m, S_BODY, sr, 41, 0.35, 0.8, 0.06);
}
export function biwa(o) {
  const { midi, dur, vel, art, sr, r } = o, f0 = hz(midi), mu = art === 'mu', st = art === 'st', T1 = clamp(2.6 * (150 / f0) ** 0.45, 0.8, 3.6), n = Math.ceil(sr * Math.min(5.5, mu ? 0.35 : dur + (st ? 0.25 : 1.1))), m = new Float32Array(n), p = contour(o, { sharp: 26, vibRate: 4.4, vibDepth: 42, vibDelay: 0.32, slideT: 0.16 });
  const S = strokes(art, dur, r, 11, vel); S.forEach(([t, v], i) => { const s = Math.round(t * sr), next = S[i + 1], q = { pos: r.r(0.09, 0.15), hard: mix(2200, 9500, v) * (art === 'lg' ? 0.5 : 1), stiff: 0.2, saw: mu ? 0.2 : clamp(0.58 - (midi - 50) * 0.012, 0.25, 0.6), saRef: 0.09, damp: next ? next[0] - t - 0.004 : mu ? 0 : dur, dampT: next ? 0.03 : mu ? 0.1 : st ? 0.12 : 0.7, moving: art === 'sl' || dur > 0.55 || i === 0 };
    string(m, s, sr, r, { ...q, vel: v, pitch: p, t1: T1, t4: 0.6, gain: 0.7 }); string(m, s, sr, r, { ...q, vel: v, pitch: (x) => p(x) * 1.0011, t1: T1 * 0.4, t4: 0.3, gain: 0.5 });
    if (art === 'ac') string(m, Math.min(n - 200, s + Math.round(0.028 * sr)), sr, r, { ...q, vel: v * 0.9, pitch: (x) => p(x + 0.028) * 1.0025, t1: T1, t4: 0.6, gain: 0.6 }); // double course swept by the big plectrum
    puff(m, s, r, sr, { g: 0.85 * v, f: 1500, q: 0.6, t: 0.022, at: 0.0004 }); puff(m, s, r, sr, { g: 0.9 * v, f: 330, q: 0.9, t: 0.06, at: 0.0012 }); });
  onehp(m, 70, sr); return body(m, B_BODY, sr, 51, 0.32, 0.8, 0.08);
}
