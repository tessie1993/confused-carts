// Shakuhachi and shinobue: every partial moves on its own, breath noise is coloured by the bore and pulsed by the reed-less jet.
import { TAU, NM, NZ, hz, mix, cents, clamp, smooth, Wob, puff, room, bq, filt, onehp, db } from './core.js';
import { partials, formants, VB } from './voices.js';
// level in dB of each partial, soft and loud playing
const SHAKU = { p: [0, -17, -24, -36, -42, -52, -58, -66, -72, -78, -84, -90], f: [-2, 0, -5, -11, -13, -20, -23, -29, -33, -38, -42, -47] };
const FUE = { p: [0, -14, -26, -33, -44, -50, -58, -66, -74, -80], f: [0, -5, -9, -17, -20, -27, -31, -38, -44, -50] };
function flute(o, P) {
  const { midi, dur, vel, art, to, sr, r } = o, T = P.tab, H = T.p.length, n = Math.ceil(sr * (dur + P.rel + 0.12)), m = new Float32Array(n), ph = new Float32Array(n), cr = sr / VB, f0 = hz(midi) * cents(4 * r.n());
  const ac = art === 'ac', st = art === 'st', lg = art === 'lg', tr = art === 'tr', at = lg ? 0.07 : ac ? 0.022 : st ? 0.028 : P.at, rel = st ? 0.07 : P.rel, d = Math.max(dur - (st ? 0.02 : 0), 0.07);
  const drift = new Wob(r, 1.3, cr), wind = new Wob(r, 7, cr), flick = new Wob(r, 22, cr), W = Array.from({ length: H }, () => new Wob(r, 3.5, cr)), rate = P.vr * r.r(0.93, 1.07), vd = P.vd * r.r(0.25, 0.4), semi = to != null ? to - midi : 2, sT = Math.min(0.16, d * 0.35), sAt = d * 0.35;
  const scoop = lg ? -35 : ac ? P.scoop * 0.6 : st ? P.scoop * 0.4 : P.scoop * r.r(0.7, 1.2), vibAt = (t) => { const u = smooth((t - vd) / P.vg) * (st || tr ? 0 : 1); return u * Math.sin(TAU * rate * (t - vd) * (1 + 0.05 * u)); };
  let dr = 0, wi = 0, fl = 0; const lev = (t) => { let e = t < at ? smooth(t / at) ** 0.8 : 1; e *= 1 + (ac ? 0.35 : 0.12) * Math.exp(-t / 0.09); if (dur > 0.7) e *= 0.86 + 0.14 * smooth(t / (dur * 0.6)); if (t > d) e *= Math.max(0, 1 - (t - d) / rel) ** 1.7; return e; };
  const pitch = (t) => { dr = drift.next(); let c = scoop * Math.exp(-t / (at * 1.1 + 0.02)) + 6 * dr + 1.5 * fl + P.vc * vibAt(t); if (ac && P.grace && t < 0.036) c += 200; if (art === 'sl') c += 100 * semi * smooth((t - sAt) / sT); if (tr && !P.flut) c += 200 * (Math.sin(TAU * 7.5 * t) > 0 ? 1 : 0); if (t > d) c -= P.fall * smooth((t - d) / rel); return f0 * cents(c); };
  const tv = (t) => { const v = vibAt(t); let k = 1 + P.va * v + 0.05 * wi; if (tr && P.flut) k *= 1 - 0.55 * (0.5 + 0.5 * Math.sin(TAU * 23 * t + dr)); return k; };
  const reg = clamp((midi - P.mid) / 24, -0.6, 1); // the high register is purer
  partials(m, sr, H, pitch, (t, a) => { wi = wind.next(); fl = flick.next(); const e = lev(t), k = tv(t), b = clamp((vel * 0.95 + (ac ? 0.12 : 0) - 0.05) * (0.35 + 0.65 * e) * k * (lg ? 0.85 : 1), 0, 1.1), early = Math.exp(-t / 0.035) * (ac ? 1 : 0.4);
    for (let h = 1; h <= H; h++) { const x = mix(T.p[h - 1], T.f[h - 1], b) - Math.max(0, reg) * 5 * (h - 1) + W[h - 1].next() * (h === 1 ? 0.5 : 1.8) + (h === 2 || h === 3 ? 7 * early : h === 1 ? -6 * early : 0); const lag = h > 1 && t < 0.1 ? smooth((t + 0.01) / (0.02 + 0.006 * h)) : 1; a[h] = db(x) * e * k * lag * 0.5; } }, ph);
  // breath: air at the edge (wide) and the bore ringing with noise near its resonances
  const N = new Float32Array(n), B = new Float32Array(n); let q = (r.u() * NM) | 0, e0 = 0; const nl = P.air * mix(0.55, 1.25, vel) * (ac ? 1.7 : 1) * (lg ? 0.7 : 1);
  for (let i = 0; i < n; i += VB) { const t = (i + VB) / sr, on = t < at ? (t / at) ** 0.4 : 1, off = t > d ? Math.max(0, 1 - (t - d) / (rel + 0.08)) : 1, e1 = nl * on * off * (1 + (ac ? 3.2 : 1.3) * Math.exp(-t / 0.045)) * tv(t), de = (e1 - e0) / VB, z = Math.min(n, i + VB); for (let j = i; j < z; j++) { const x = NZ[(q + j) & NM] * e0; N[j] = x * (0.62 + 0.38 * Math.cos(TAU * ph[j])); B[j] = NZ[(q + 40000 + j) & NM] * e0; e0 += de; } }
  const A = Float32Array.from(N); filt(A, bq('bp', P.airF, 0.45, sr)); filt(N, bq('hp', 5200, 0.7, sr)); const V = [1, 2, 3, 4, 5, 6].map((h) => ({ f: (t) => f0 * h * (art === 'sl' ? cents(100 * semi * smooth((t - sAt) / sT)) : 1) * (1 - 0.004 * h), bw: 28 + f0 * h * 0.035, g: [1.5, 1.7, 1.4, 1, 0.8, 0.6][h - 1] })), C = formants(B, V, sr);
  for (let i = 0; i < n; i++) m[i] += A[i] * 0.8 + N[i] * 0.16 + C[i] * P.bore;
  puff(m, 0, r, sr, { g: (ac ? 0.5 : st ? 0.22 : 0.1) * vel * P.chiff, f: P.airF * 0.8, q: 0.5, t: 0.045, at: 0.006 }); onehp(m, f0 * 0.45, sr);
  return room(m, sr, { g: 0.09, size: 0.9, lp: 4200, seed: P.seed, wide: 0.5 });
}
export const shakuhachi = (o) => flute(o, { tab: SHAKU, at: 0.075, rel: 0.2, scoop: -130, vr: 5, vd: 0.9, vg: 0.7, vc: 22, va: 0.26, air: 0.2, airF: 2400, bore: 0.85, fall: 60, chiff: 1, mid: 62, flut: true, seed: 61 });
export const shinobue = (o) => flute(o, { tab: FUE, at: 0.04, rel: 0.11, scoop: -60, vr: 5.8, vd: 0.7, vg: 0.5, vc: 16, va: 0.17, air: 0.1, airF: 4300, bore: 0.55, fall: 25, chiff: 0.7, mid: 79, grace: true, seed: 62 });
