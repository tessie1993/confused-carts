// Sections of real sized groups: bowed strings, horns and low brass, choir, shouting crew. Every player has own timing, pitch, vibrato, seat.
import { TAU, NM, NZ, Rng, hz, mix, cents, clamp, smooth, Wob, bq, filt, bank, skew, puff, onep, onehp, sweep, drive2 } from './core.js';
import { table, player, hiss, formants, bus, eq, VB } from './voices.js';

/* ---------- bowed strings ---------- */
// Bow force on the bridge: Helmholtz saw, missing partials near 1/beta, corner rounded by a soft bow.
const bowTab = (f0, sr, beta, round) => table('bow' + beta + round, f0, sr, (h, f) => (0.25 + 0.75 * Math.abs(Math.sin(Math.PI * h * beta))) / h / (1 + (f / round) ** 2) ** 0.75 * (1 + 0.25 * Math.sin(h * 2.4 + beta * 40)));
// Bodies: measured main modes (air mode, two corpus modes), then a dense field that peaks at the bridge hill.
function corpus(low, hill, hillW, seed, k = 15, top = 7200) { const r = new Rng(seed), l = low.slice(), a = low[low.length - 1][0] * 1.35; for (let i = 0; i < k; i++) { const f = a * (top / a) ** ((i + 0.6 * r.u()) / k); l.push([f, 7 + 5 * r.u(), (0.35 + 0.95 * Math.exp(-((Math.log2(f / hill) / hillW) ** 2))) * r.r(0.65, 1.3)]); } return l; }
const VIOLIN = corpus([[278, 13, 0.9], [441, 18, 1.1], [546, 20, 1.2], [700, 12, 0.6]], 2500, 0.85, 5), CELLO = corpus([[62, 7, 0.7], [101, 11, 1], [176, 14, 1.2], [203, 16, 1], [298, 12, 0.7]], 1300, 1.0, 6, 14, 5200);
const NBODY = { hi: VIOLIN, lo: CELLO };
function strings(o, kind) {
  const { midi, dur, vel, art, to, sr, r } = o, f0 = hz(midi), P = kind === 'lo' ? 12 : 15, st = art === 'st', lg = art === 'lg', ac = art === 'ac', mu = art === 'mu', tr = art === 'tr', sl = art === 'sl', at = (lg ? 0.17 : ac ? 0.028 : st ? 0.04 : tr ? 0.05 : mix(0.13, 0.06, vel)) * (kind === 'lo' ? 1.25 : 1), rel = st ? 0.1 : lg ? 0.28 : mu ? 0.24 : 0.2, d = st ? Math.min(dur, 0.24) : dur, n = Math.ceil(sr * (d + rel * 1.6 + 0.16)), { L, R } = bus(n), cr = sr / VB, B = kind === 'lo' ? [0.11, 0.137] : [0.093, 0.119, 0.146];
  const T = B.map((b) => [900, 2400, 6500].map((c) => bowTab(f0, sr, b, c * (kind === 'lo' ? 0.75 : 1)))), semi = to != null ? to - midi : 2;
  for (let p = 0; p < P; p++) {
    const seat = P === 1 ? 0 : (p / (P - 1) * 2 - 1) * 0.8, late = Math.round(sr * Math.min(0.06, Math.abs(r.g()) * (ac || st ? 0.007 : 0.018))), det = 5.5 * r.g(), vr = r.r(5, 6.6) * (kind === 'lo' ? 0.9 : 1), vd = (mu ? 9 : r.r(11, 24)) * (kind === 'lo' ? 0.75 : 1) * (st || tr ? 0.3 : 1), v0 = r.r(0.08, 0.45), dr = new Wob(r, 0.9, cr), ji = new Wob(r, 26, cr), pr = new Wob(r, 5, cr), a0 = at * r.r(0.75, 1.35), r0 = rel * r.r(0.7, 1.25), g = r.r(0.8, 1.15) / Math.sqrt(P), trr = r.r(9.5, 12.5), tph = r.u(), e = d + 0.02 * r.n(), bri = (mu ? 0.12 : 0.18 + 0.72 * vel) + 0.1 * r.n(), sT = r.r(0.09, 0.2), sA = Math.min(0.5, d * 0.35) + 0.03 * r.n(), bow = r.r(1.6, 3.2), bo = r.u() * bow; let prs = 0, u = r.u() * TAU;
    const amp = (t) => { prs = pr.next(); let a = t < a0 ? smooth(t / a0) : 1; if (ac) a *= 1 + 0.75 * Math.exp(-t / 0.085); if (st) a *= 0.35 + 0.65 * Math.exp(-t / 0.13); if (!st && !ac && d > 0.8) a *= 0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, t / d)); if (t > e) a *= Math.exp(-(t - e) * 4.6 / r0) * Math.max(0, 1 - (t - e) / (r0 * 1.6)); a *= 1 + 0.13 * prs;
      if (tr) { const x = (t * trr + tph) % 1; a *= 0.3 + 0.7 * Math.sin(Math.PI * x) ** 0.7; } else if (d > 1.8) { const x = ((t + bo) % bow) / bow; a *= 1 - 0.32 * Math.exp(-(((x < 0.5 ? x : 1 - x) * bow / 0.035) ** 2)); } return a * g; }; // bow changes at different moments
    player(L, R, sr, { st: late, ph: r.u(), tabs: T[p % B.length], amp, gl: Math.cos((seat + 1) * Math.PI / 4), gr: Math.sin((seat + 1) * Math.PI / 4), bri: (t) => bri + 0.16 * prs + (ac ? 0.35 * Math.exp(-t / 0.07) : 0) - (t < a0 ? 0.25 * (1 - t / a0) : 0),
      f: (t) => { u += TAU * vr * (1 + 0.12 * prs) / cr; let c = det + 5 * dr.next() + 2.6 * ji.next() + vd * smooth((t - v0) / 0.3) * Math.sin(u) + (lg ? -16 : -9) * Math.exp(-t / 0.035); if (sl) c += 100 * semi * smooth((t - sA) / sT); return f0 * cents(c); } });
  }
  // rosin: hair noise that rides on the bow speed, with a scratch when the string is caught
  hiss(L, R, sr, r, (t) => (t < at ? 0.4 + 0.6 * t / at : t > d ? Math.max(0, 1 - (t - d) / rel) ** 2 : 1) * (0.035 + 0.03 * vel) * (mu ? 0.6 : 1) * (1 + (ac ? 5 : st ? 3 : 1.2) * Math.exp(-t / 0.03)), { w: 0.75 });
  return wood({ L, R }, NBODY[kind], sr, mu, vel, kind);
}
function wood(o, B, sr, mu, vel, kind) {
  const S = 71; let L = bank(o.L, skew(B, 0.5, S), sr, 0.42), R = bank(o.R, skew(B, 0.5, S + 1), sr, 0.42); const q = { L, R };
  eq(q, bq('hp', kind === 'lo' ? 42 : 150, 0.7, sr), bq('hs', 5200, 0.7, sr, mu ? -14 : -5 + 3 * vel)); if (mu) eq(q, bq('pk', 1100, 0.8, sr, 3), bq('lp', 3300, 0.6, sr)); return q;
}
export const stringsLo = (o) => strings(o, 'lo'), stringsHi = (o) => strings(o, 'hi');
// Spiccato: the bow drops, bites for a few periods, leaves; string and body ring on.
export function stringsSpic(o) {
  const { midi, dur, vel, art, sr, r } = o, f0 = hz(midi), lo = midi < 58, P = lo ? 10 : 14, ac = art === 'ac', mu = art === 'mu', ring = mu ? 0.05 : clamp(0.17 * (220 / f0) ** 0.3, 0.08, 0.26) * (art === 'lg' ? 1.8 : ac ? 1.25 : 1), S = []; const { L, R } = bus(Math.ceil(sr * ((art === 'tr' ? dur : 0) + ring * 4.2 + 0.12)));
  if (art === 'tr') for (let t = 0, i = 0; t < dur - 0.03; t += 0.082, i++) S.push([t, vel * mix(0.6, 1, t / dur) * (i & 1 ? 0.85 : 1)]); else S.push([0, vel]);
  const T = [0.1, 0.13, 0.16].map((b) => [500, 1500, 3800, 9000].map((c) => bowTab(f0, sr, b, c * (lo ? 0.8 : 1)))), cr = sr / VB;
  for (const [t0, v] of S) for (let p = 0; p < P; p++) { const seat = (p / (P - 1) * 2 - 1) * 0.8, late = Math.round(sr * (t0 + Math.min(0.03, Math.abs(r.g()) * 0.0075))), det = 6 * r.g(), ji = new Wob(r, 40, cr), a0 = mix(0.016, 0.007, v) * r.r(0.8, 1.3) * (lo ? 1.3 : 1), bow = r.r(0.03, 0.05) * (lo ? 1.3 : 1), g = v * r.r(0.75, 1.15) / Math.sqrt(P), rg = ring * r.r(0.8, 1.2);
    player(L, R, sr, { st: late, n: Math.ceil(sr * (rg * 4 + 0.05)), ph: r.u(), tabs: T[p % 3], gl: Math.cos((seat + 1) * Math.PI / 4), gr: Math.sin((seat + 1) * Math.PI / 4), amp: (t) => (t < a0 ? smooth(t / a0) : t < bow ? 1 : Math.exp(-(t - bow) / rg * 1.4)) * g, bri: (t) => (0.4 + 0.55 * v) * (t < bow ? 1 : 0.25 + 0.75 * Math.exp(-(t - bow) / (rg * 0.35))), f: (t) => f0 * cents(det + 4 * ji.next() + 14 * v * Math.exp(-t / 0.02)) }); }
  for (const [t0, v] of S) { hiss(L, R, sr, r, (t) => v * 0.34 * Math.exp(-t / 0.011) * Math.min(1, t / 0.002 + 0.1) + v * 0.05 * Math.exp(-t / 0.05), { st: Math.round(t0 * sr), n: Math.round(0.25 * sr), w: 0.8 }); for (const c of [L, R]) puff(c, Math.round(t0 * sr), r, sr, { g: 0.35 * v, f: lo ? 260 : 620, q: 0.8, t: 0.045, at: 0.002 }); }
  return wood({ L, R }, NBODY[lo ? 'lo' : 'hi'], sr, mu, vel, lo ? 'lo' : 'hi');
}

/* ---------- brass ---------- */
// Spectra by lip pressure: a steep roll off above a corner that climbs with level; at the top the wave steepens into a shock.
const lipTab = (f0, sr, i, cut, K) => { const u = i / 5, fc = cut * 0.55 * (9.5 ** u), pw = mix(3.6, 1.2, u ** 0.8); return table('lip' + cut + K + i, f0, sr, (h, f) => h ** (-0.25 - 0.35 * u) / (1 + (f / fc) ** pw) * (1 + 0.16 * Math.sin(h * 1.9 + K * 3)) * (f < 90 ? 0.7 : 1), (h) => -Math.PI / 2 + 0.25 * Math.sin(h * 1.3 + K)); };
function brass(o, Q) {
  const { midi, dur, vel, art, to, sr, r } = o, f0 = hz(midi), P = Q.n, st = art === 'st', lg = art === 'lg', ac = art === 'ac', mu = art === 'mu', tr = art === 'tr', sl = art === 'sl', at = (lg ? 0.11 : ac ? 0.024 : st ? 0.026 : mix(0.075, 0.038, vel)) * Q.slow * clamp((160 / f0) ** 0.25, 0.8, 1.5), rel = st ? 0.09 : lg ? 0.2 : 0.14, d = st ? Math.min(dur, 0.22) : dur, n = Math.ceil(sr * (d + rel * 1.7 + 0.1)), { L, R } = bus(n), cr = sr / VB, semi = to != null ? to - midi : 2, T = [0, 1].map((k) => [0, 1, 2, 3, 4, 5].map((i) => lipTab(f0, sr, i, Q.cut * (k ? 1.12 : 1), k)));
  for (let p = 0; p < P; p++) {
    const seat = (p / (P - 1) * 2 - 1) * 0.6, late = Math.round(sr * Math.min(0.04, Math.abs(r.g()) * 0.009)), det = 4.5 * r.g(), dr = new Wob(r, 1.1, cr), ji = new Wob(r, 30, cr), pr = new Wob(r, 6, cr), a0 = at * r.r(0.85, 1.25), r0 = rel * r.r(0.8, 1.2), g = r.r(0.85, 1.12) / Math.sqrt(P), e = d + 0.015 * r.n(), vr = r.r(4.6, 5.4), vd = Q.vib * r.r(0.4, 1.1), blip = r.r(-60, -15) * (ac ? 1.3 : 1), sA = Math.min(0.4, d * 0.35), sT = r.r(0.08, 0.13), flu = r.r(22, 27), fp = r.u() * TAU; let prs = 0;
    const env = (t) => { let a = t < a0 ? smooth(t / a0) : 1; if (ac) a *= 0.68 + 0.5 * Math.exp(-t / 0.12) + (d > 0.7 ? 0.22 * smooth((t - 0.25) / (d - 0.25)) : 0); else if (st) a *= 0.75 + 0.35 * Math.exp(-t / 0.06); else if (!lg) a *= 0.9 + 0.16 * Math.exp(-t / 0.1); if (d > 1 && !ac) a *= 0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, t / d)); if (t > e) a *= Math.max(0, 1 - (t - e) / (r0 * 1.5)) ** 2.2; if (tr) a *= 0.62 + 0.38 * Math.sin(TAU * flu * t + fp); return a; };
    player(L, R, sr, { st: late, ph: r.u(), tabs: T[p & 1], gl: Math.cos((seat + 1) * Math.PI / 4), gr: Math.sin((seat + 1) * Math.PI / 4), amp: (t) => { prs = pr.next(); return env(t) * g * (1 + 0.06 * prs); },
      bri: (t) => { const x = env(t); return clamp((mu ? 0.3 : 0.08 + 0.86 * vel + (ac ? 0.14 : 0) - (lg ? 0.08 : 0)) * x ** 0.85 * smooth((t + 0.012) / (a0 * 1.5 + 0.012)) + 0.05 * prs, 0, 1); }, // partials enter one after the other
      f: (t) => { let c = det + 4 * dr.next() + (2 + 16 * Math.exp(-t / 0.03)) * ji.next() + blip * Math.exp(-t / 0.028) + vd * smooth((t - 0.5) / 0.5) * Math.sin(TAU * vr * t + fp); if (sl) c += 100 * semi * smooth((t - sA) / sT); return f0 * cents(c); } });
  }
  hiss(L, R, sr, r, (t) => (0.012 + 0.012 * vel) * (t < at ? 1 : t > d ? Math.max(0, 1 - (t - d) / rel) : 1) * (1 + 4 * Math.exp(-t / 0.02)), { w: 0.7 });
  const o2 = { L: bank(L, skew(Q.bell, 0.4, 81), sr, 0.75), R: bank(R, skew(Q.bell, 0.4, 82), sr, 0.75) }; eq(o2, bq('hp', Math.max(28, f0 * 0.6), 0.7, sr), bq('hs', 6500, 0.7, sr, -7 + 5 * vel)); if (mu) eq(o2, bq('hp', 420, 0.7, sr), bq('pk', 1700, 1.6, sr, 11));
  if (Q.edge) for (const c of [o2.L, o2.R]) onehp(drive2(c, 0.3 + Q.edge * vel * vel, 0.12), 20, sr); return o2;
}
export const horns = (o) => brass(o, { n: 6, cut: 420, slow: 1.1, vib: 5, edge: 0.35, bell: [[255, 3, 0.25], [430, 3.2, 0.55], [820, 4, 0.2], [1350, 5, 0.12]] });
export const brassLo = (o) => brass(o, { n: 5, cut: 560, slow: 1, vib: 3, edge: 0.9, bell: [[110, 3, 0.25], [310, 3, 0.3], [560, 3, 0.45], [1150, 3, 0.3], [2300, 3, 0.22]] });

/* ---------- voices ---------- */
// Formants (Hz), bandwidths and levels of vowels, men; women about 17 percent higher.
const VOW = { a: [[700, 1130, 2520, 3250, 3900], [0, -3, -11, -15, -21]], o: [[430, 780, 2480, 3150, 3800], [0, -5, -20, -21, -27]], u: [[320, 700, 2350, 3050, 3700], [0, -11, -26, -29, -34]], e: [[430, 1860, 2520, 3300, 3900], [0, -8, -11, -15, -21]], i: [[290, 2180, 2850, 3420, 3950], [0, -13, -13, -16, -23]], m: [[240, 1150, 2250, 3000, 3600], [0, -27, -31, -36, -42]] };
const glott = (f0, sr, i, s) => table('gl' + i + s, f0, sr, (h, f) => h ** -[1.75, 1.2, 0.72][i] / (1 + (f / [2600, 4200, 6800][i]) ** 2) * (i === 0 && h === 1 ? 1.5 : 1), (h) => -Math.PI / 2 + 0.5 * Math.sin(h * 1.7 + s * 2));
function tract(seq, k, r, hi = 1.9) { // seq = [[time, vowel], ...] -> five moving formants for one group of singers
  const j = [0, 1, 2, 3, 4].map(() => 1 + 0.03 * r.n()), BW = [75, 95, 130, 190, 260], at = (t, w, m) => { let i = 0; while (i < seq.length - 1 && t >= seq[i + 1][0]) i++; const a = VOW[seq[i][1]][w][m]; if (i === seq.length - 1) return a; const x = smooth((t - seq[i][0]) / (seq[i + 1][0] - seq[i][0])), b = VOW[seq[i + 1][1]][w][m]; return a + (b - a) * x; };
  return [0, 1, 2, 3, 4].map((m) => ({ f: (t) => at(t, 0, m) * k * j[m], bw: BW[m] * k, g: (t) => 10 ** (at(t, 1, m) / 20) * (m ? (m > 1 ? hi : hi ** 0.5) : 1) }));
}
export function choir(o) {
  const { midi, dur, vel, art, to, sr, r } = o, f0 = hz(midi), men = midi < 57, st = art === 'st', ac = art === 'ac', lg = art === 'lg', mu = art === 'mu', tr = art === 'tr', sl = art === 'sl', at = lg ? 0.2 : ac ? 0.045 : st ? 0.045 : mix(0.16, 0.085, vel), rel = st ? 0.12 : 0.28, d = st ? Math.min(dur, 0.3) : dur, n = Math.ceil(sr * (d + rel * 1.6 + 0.12)), cr = sr / VB, out = bus(n), T = [0, 1].map((s) => [0, 1, 2].map((i) => glott(f0, sr, i, s))), semi = to != null ? to - midi : 2;
  for (let gp = 0; gp < 4; gp++) {
    const x = new Float32Array(n), br = new Float32Array(n), k = (men ? 1 : 1.17) * [0.965, 1.01, 0.99, 1.045][gp];
    for (let p = 0; p < 4; p++) { const late = Math.round(sr * Math.min(0.08, Math.abs(r.g()) * (ac || st ? 0.011 : 0.024))), det = 8 * r.g(), vr = r.r(4.9, 6.3), vd = (men ? 26 : 32) * r.r(0.35, 1.15) * (st || mu ? 0.4 : 1), v0 = r.r(0.1, 0.5), fp = r.u() * TAU, dr = new Wob(r, 1.1, cr), ji = new Wob(r, 34, cr), sh = new Wob(r, 9, cr), a0 = at * r.r(0.8, 1.35), r0 = rel * r.r(0.75, 1.25), e = d + 0.03 * r.n(), g = r.r(0.75, 1.15), sA = Math.min(0.5, d * 0.35), sT = r.r(0.1, 0.2), sc = r.r(-70, 5); let s = 0;
      player(x, x, sr, { st: late, ph: r.u(), tabs: T[p & 1], gl: g, amp: (t) => { s = sh.next(); let a = t < a0 ? smooth(t / a0) : 1; if (ac) a *= 1 + 0.5 * Math.exp(-t / 0.1); else if (d > 0.9) a *= 0.8 + 0.2 * Math.sin(Math.PI * Math.min(1, t / d)); if (t > e) a *= Math.max(0, 1 - (t - e) / (r0 * 1.5)) ** 2; return a * (1 + 0.1 * s + 0.07 * Math.sin(TAU * vr * t + fp + 0.8)); }, bri: (t) => (mu ? 0.1 : 0.12 + 0.75 * vel) + 0.08 * s + (ac ? 0.25 * Math.exp(-t / 0.12) : 0) - (t < a0 ? 0.15 : 0),
        f: (t) => { let c = det + 7 * dr.next() + 5 * ji.next() + sc * Math.exp(-t / 0.05) + vd * smooth((t - v0) / 0.45) * Math.sin(TAU * vr * t + fp); if (sl) c += 100 * semi * smooth((t - sA) / sT); return f0 * cents(c); } }); }
    hiss(br, br, sr, r, (t) => (0.05 + 0.03 * vel) * (t < at ? 1.5 : t > d ? Math.max(0, 1 - (t - d) / rel) : 1) + (ac || st ? 0.35 * Math.exp(-t / 0.03) : 0), { w: 0 }); for (let i = 0; i < n; i++) x[i] += br[i] * 0.5;
    const D = Math.max(0.5, d), seq = mu ? [[0, 'm']] : lg ? [[0, 'u'], [D * 0.75, 'o']] : tr ? [[0, 'a'], [D * 0.3, 'o'], [D * 0.6, 'a'], [D, 'e']] : st ? [[0, 'a']] : ac ? [[0, 'e'], [0.11, 'a'], [D, 'a']] : [[0, 'o'], [Math.min(0.35, D * 0.4), 'a'], [D, 'o']];
    const y = formants(x, tract(seq, k, r, mix(0.8, 3.2, vel)), sr, 0.02), q = [-0.75, 0.7, -0.25, 0.3][gp], dl = Math.round(Math.abs(q) * 0.0006 * sr), a = Math.cos((q + 1) * Math.PI / 4), b = Math.sin((q + 1) * Math.PI / 4);
    for (let i = dl; i < n; i++) { out.L[i] += y[q > 0 ? i - dl : i] * a; out.R[i] += y[q < 0 ? i - dl : i] * b; }
  }
  return eq(out, bq('hp', men ? 75 : 150, 0.7, sr), bq('hs', 5500, 0.7, sr, -4));
}
// Kakegoe: ten people shouting one syllable. The voice jumps up and falls, throat noise and cracks included.
const SHOUT = { ei: { len: 0.34, h: 0.1, seq: [[0, 'e'], [0.1, 'e'], [0.27, 'i']], bend: [[0, 1], [0.07, 5], [0.34, -4]] }, ho: { len: 0.36, h: 0.75, seq: [[0, 'o']], bend: [[0, -1], [0.1, 3], [0.36, -5]] }, ha: { len: 0.27, h: 0.95, seq: [[0, 'a']], bend: [[0, 1], [0.06, 4], [0.27, -7]] }, yo: { len: 0.46, h: 0.05, seq: [[0, 'i'], [0.045, 'i'], [0.15, 'o']], bend: [[0, -4], [0.16, 4], [0.32, 3], [0.46, -4]] } };
export function shout(o) {
  const { midi, dur, vel, art, sr, r } = o, S = SHOUT[art] || SHOUT[art === 'st' ? 'ha' : art === 'lg' ? 'yo' : art === 'ac' ? 'ei' : 'ho'], K = clamp(dur / S.len, 0.8, 1.7), len = S.len * K, n = Math.ceil(sr * (len + 0.35)), out = bus(n), cr = sr / VB, P = 9;
  for (let p = 0; p < P; p++) {
    const x = new Float32Array(n), f0 = hz(midi + 2.6 * r.g()), late = Math.round(sr * Math.min(0.055, Math.abs(r.g()) * 0.014)), T = [glott(f0, sr, 1, p & 1), glott(f0, sr, 2, p & 1)], ji = new Wob(r, 70, cr), sh = new Wob(r, 45, cr), L1 = len * r.r(0.85, 1.12), k = r.r(0.93, 1.1), w = r.r(0.8, 1.25), hN = S.h ? 0.035 + 0.03 * S.h : 0; let s = 0;
    const bend = (t) => { t /= K; const b = S.bend; let i = 0; while (i < b.length - 2 && t > b[i + 1][0]) i++; return mix(b[i][1], b[i + 1][1], smooth((t - b[i][0]) / (b[i + 1][0] - b[i][0]))) * w; }, env = (t) => { t -= hN * 0.7; return t < 0 ? 0 : smooth(t / 0.022) * (t < L1 * 0.55 ? 1 : Math.max(0, 1 - (t - L1 * 0.55) / (L1 * 0.6)) ** 1.4) * (1 + 0.35 * Math.exp(-t / 0.05)); };
    player(x, x, sr, { st: late, ph: r.u(), tabs: T, amp: (t) => { s = sh.next(); return env(t) * (1 + 0.34 * s); }, bri: (t) => 0.35 + 0.65 * vel + 0.2 * s, f: (t) => f0 * cents(100 * bend(t) + (28 + 40 * vel) * ji.next()) });
    const q = (r.u() * NM) | 0, h = Math.round(hN * sr); for (let i = 0; i < n - late; i++) { const t = i / sr, e = (S.h * 0.55 * (i < h ? Math.min(1, i / (0.012 * sr)) : Math.exp(-(i - h) / (0.03 * sr))) + 0.13 * (i % 16 ? env.g : (env.g = env(t)))); x[late + i] += NZ[(q + i) & NM] * e; }
    const y = formants(x, tract(S.seq.map(([t, v]) => [t * K + (t ? late / sr : 0), v]), k, r), sr, 0.05); drive2(y, 1.1 + 1.4 * vel, 0.15); const c = p / (P - 1) * 1.5 - 0.75, a = Math.cos((c + 1) * Math.PI / 4), b = Math.sin((c + 1) * Math.PI / 4), dl = Math.round(r.r(0.006, 0.02) * sr), dg = 0.22;
    for (let i = 0; i < n; i++) { const e = i >= dl ? y[i - dl] * dg : 0; out.L[i] += y[i] * a + e * b; out.R[i] += y[i] * b - e * a; }
  }
  return eq(out, bq('hp', 130, 0.7, sr), bq('pk', 2700, 0.9, sr, 4), bq('hs', 7000, 0.7, sr, -4));
}
