// Modern side: sub, analog style bass, wide pad, arpeggio pluck. Band limited waves, drifting oscillators, ladder filter with drive at twice the rate.
import { TAU, hz, mix, cents, clamp, smooth, Wob, puff, onehp, drive2, soft, bq, sweep } from './core.js';
import { table, player, hiss, bus, eq, VB } from './voices.js';
const saw = (f0, sr) => table('saw', f0, sr, (h) => 1 / h), pulse = (f0, sr, w) => table('pw' + w, f0, sr, (h) => Math.sin(Math.PI * h * w) / h + 1e-9);
// Four pole ladder, two steps per sample, tanh at the input: resonance stays warm and never runs away.
export function ladder(x, fc, res, dr, sr) {
  const n = x.length; let a = 0, b = 0, c = 0, d = 0, px = 0; const k = res * 3.9, og = (1 + k * 0.45) / dr;
  for (let i = 0; i < n; i += 32) { const g = 1 - Math.exp(-TAU * Math.min(fc(i / sr), sr * 0.4) / (2 * sr)), e = Math.min(n, i + 32); for (let j = i; j < e; j++) { const v = x[j] * dr, h = (v + px) * 0.5; px = v; let u = soft(h - k * d); a += g * (u - a); b += g * (a - b); c += g * (b - c); d += g * (c - d); u = soft(v - k * d); a += g * (u - a); b += g * (a - b); c += g * (b - c); d += g * (c - d); x[j] = d * og; } } return x;
}
const glide = (o, sT) => { const s = o.to != null ? o.to - o.midi : -12, at = Math.min(0.4, o.dur * 0.4); return o.art === 'sl' ? (t) => 100 * s * smooth((t - at) / sT) : () => 0; };
export function sub(o) {
  const { midi, dur, vel, art, sr } = o, f0 = hz(midi), d = art === 'st' || art === 'mu' ? Math.min(dur, 0.16) : dur, n = Math.ceil(sr * (d + 0.14)), m = new Float32Array(n), g = glide(o, 0.12); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, f = f0 * cents(g(t) + (art === 'ac' ? 1200 : 300) * Math.exp(-t / 0.014)) / sr; p += f; const e = Math.min(1, t / 0.006) * (t > d ? Math.max(0, 1 - (t - d) / 0.12) ** 2 : 1) * (0.8 + 0.2 * Math.exp(-t * 4)); m[i] = Math.sin(TAU * p) * e * (art === 'tr' ? 0.65 + 0.35 * Math.cos(TAU * 8 * t) : 1); }
  drive2(m, 0.7 + 1.5 * vel, 0.22); onehp(m, 18, sr); return { L: m, R: m };
}
export function bass(o) {
  const { midi, dur, vel, art, sr, r } = o, f0 = hz(midi), st = art === 'st', mu = art === 'mu', d = st || mu ? Math.min(dur, 0.14) : dur, n = Math.ceil(sr * (d + 0.16)), a = bus(n), m = new Float32Array(n), cr = sr / VB, g = glide(o, 0.08), S = saw(f0, sr), Q = pulse(f0, sr, 0.42), env = (t) => Math.min(1, t / 0.004) * (t > d ? Math.max(0, 1 - (t - d) / 0.09) ** 2 : 1);
  for (const [T, c, l, k, v] of [[S, -6, 0.9, 0.45, 0.6], [S, 6.5, 0.45, 0.9, 0.6], [Q, 0.8, 0.5, 0.5, 0.55]]) { const w = new Wob(r, 0.8, cr); player(a.L, a.R, sr, { ph: r.u(), tabs: [T], gl: l, gr: k, amp: (t) => env(t) * v, bri: () => 0, f: (t) => f0 * cents(c + 2.5 * w.next() + g(t)) }); }
  const top = mix(500, 3600, vel ** 1.4) * (art === 'ac' ? 1.7 : 1) * (mu ? 0.35 : 1), base = 130 + f0 * 1.1, dc = st ? 0.07 : art === 'lg' ? 0.5 : 0.17, fc = (t) => (base + top * (0.16 + 0.84 * Math.exp(-t / dc))) * (art === 'tr' ? 1 + 0.6 * Math.sin(TAU * 6 * t) : 1);
  for (const c of [a.L, a.R]) { ladder(c, fc, art === 'ac' ? 0.55 : 0.34, 1.7, sr); drive2(c, 1.6, 0.1); }
  let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += f0 * cents(g(t)) / sr; m[i] = Math.sin(TAU * p) * (i % 16 ? env.g : (env.g = env(t))) * 0.62; } puff(m, 0, r, sr, { g: 0.22 * vel, f: 1900, q: 0.7, t: 0.012 }); for (let i = 0; i < n; i++) { a.L[i] += m[i]; a.R[i] += m[i]; } return eq(a, bq('hp', 26, 0.7, sr));
}
export function pad(o) {
  const { midi, dur, vel, art, sr, r } = o, f0 = hz(midi), P = 9, at = art === 'ac' || art === 'st' ? 0.03 : Math.min(0.45, dur * 0.35), rel = art === 'st' ? 0.25 : 0.9, n = Math.ceil(sr * (dur + rel)), a = bus(n), cr = sr / VB, T = [saw(f0, sr), pulse(f0, sr, 0.3), table('glass', f0, sr, (h) => (h & (h - 1) ? 0.08 / h : 0.9 / h ** 0.8))], g = glide(o, 0.3);
  for (let p = 0; p < P; p++) { const w = new Wob(r, 0.55, cr), z = new Wob(r, 0.8, cr), q = r.r(-1, 1) * 0.95, c = (p / (P - 1) * 2 - 1) * 13, up = p === 8 ? 2 : p === 0 ? 0.5 : 1, k = r.r(0.7, 1.1) / 3 * (up === 1 ? 1 : 0.5); player(a.L, a.R, sr, { ph: r.u(), tabs: [up === 2 ? T[2] : T[p % 3]], gl: Math.cos((q + 1) * Math.PI / 4), gr: Math.sin((q + 1) * Math.PI / 4), bri: () => 0, amp: (t) => k * (1 + 0.45 * z.next()) * smooth(t / at) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) ** 2.2 : 1), f: (t) => f0 * (up === 2 ? 1 : up) * cents(c + 5 * w.next() + g(t)) }); }
  hiss(a.L, a.R, sr, r, (t) => 0.035 * smooth(t / at) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) ** 2 : 1), { w: 1 }); const lf = r.u() * TAU, mx = mix(700, 3400, vel) + f0; let i = 0;
  for (const c of [a.L, a.R]) { const s = i++ * 1.1; ladder(c, (t) => mx * (0.45 + 0.55 * smooth(t / (at * 2.2))) * (1 + 0.28 * Math.sin(TAU * 0.23 * t + lf + s)) * (art === 'tr' ? 0.55 + 0.45 * Math.cos(TAU * 4 * t) : 1), 0.22, 0.9, sr); } return eq(a, bq('hp', 110, 0.6, sr), bq('pk', 340, 0.8, sr, -3));
}
export function arp(o) {
  const { midi, dur, vel, art, sr, r } = o, f0 = hz(midi), st = art === 'st' || art === 'mu', T = st ? 0.07 : art === 'lg' ? 0.4 : 0.17, n = Math.ceil(sr * Math.min(3, T * 5 + (art === 'tr' ? dur : 0.05))), a = bus(n), cr = sr / VB, S = [saw(f0, sr), pulse(f0, sr, 0.25), pulse(f0, sr, 0.5)], g = glide(o, 0.07), hit = (t) => art === 'tr' && t < dur ? t % 0.09 : art === 'tr' ? t - Math.floor(dur / 0.09) * 0.09 : t, env = (t) => { t = hit(t); return Math.min(1, t / 0.0025) * Math.exp(-t / T); };
  for (let p = 0; p < 6; p++) { const q = p / 5 * 1.6 - 0.8, w = new Wob(r, 1.5, cr), c = (p - 2.5) * 5.5 + 2 * r.n(); player(a.L, a.R, sr, { ph: r.u(), tabs: [S[p % 3]], gl: Math.cos((q + 1) * Math.PI / 4), gr: Math.sin((q + 1) * Math.PI / 4), bri: () => 0, amp: (t) => env(t) * 0.4, f: (t) => f0 * cents(c + 3 * w.next() + g(t)) }); }
  const top = mix(900, 7000, vel) * (art === 'ac' ? 1.5 : 1) * (art === 'mu' ? 0.35 : 1); for (const c of [a.L, a.R]) { ladder(c, (t) => 180 + f0 + top * Math.exp(-hit(t) / (T * 0.55)), 0.42, 1.3, sr); puff(c, 0, r, sr, { g: 0.12 * vel, f: 5200, t: 0.006 }); } return eq(a, bq('hp', 120, 0.7, sr));
}
