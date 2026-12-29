// Struck instruments: taiko family, wood and metal of the festival, cymbals and gong, modern kit, impacts.
import { TAU, NM, NZ, Rng, hz, clamp, mix, bq, filt, sweep, onep, onehp, bank, skew, contact, strike, besselJ, MEMBRANE, puff, room, drive2 } from './core.js';
import { bus, hiss, eq } from './voices.js';

/* ---------- heads ---------- */
// One stroke on a drum with two heads over a wooden body.
// f0 lowest mode, pos strike radius 0..1, tc stick contact time, T ring of the lowest mode, slap leather noise, wood body ring.
function head(out, st, r, sr, { f0, pos, tc, T, glide, tau, gain, slap = 0.2, wood = 0.1, woodF = 1, nm = 34, damp = 0, slapF = 1500, twin = 1.21, hi = 0.55 }) {
  const m = [], a0 = r.r(0, TAU);
  for (let i = 0; i < nm; i++) {
    const [o, , z] = MEMBRANE[i], q = z / 2.4048, fr = f0 * q ** 0.94 * (1 + 0.012 * r.n()); // air load draws the modes together a little
    const J = Math.abs(besselJ(o, z * pos)) * 1.6, rad = o === 0 ? 1 : 0.72 / (1 + 0.1 * o); // even heads radiate best
    const t = T * (o === 0 && i === 0 ? 1 : 0.95) / (1 + hi * (fr / f0 - 1) ** 1.15) / (1 + damp * 6), a = J * rad * contact(fr, tc);
    m.push([fr, a * (o ? 0.8 : 1), t * r.r(0.85, 1.15), r.n() * 0.3]);
    if (o && i < 16) m.push([fr * (1 + 0.006 + 0.008 * r.u()), a * 0.55 * Math.abs(Math.cos(o * a0)), t * r.r(0.8, 1.1), r.n() * 0.4]); // split pair, slow beating
  }
  m.push([f0 * twin, 0.42 * contact(f0 * twin, tc), T * 0.45, 0.2]); // second head moving against the first
  strike(out, st, m, sr, gain, glide, tau);
  if (slap) { // stick on hide: a wide click and a short leather slap
    puff(out, st, r, sr, { g: gain * slap * 5, f: slapF, q: 0.6, t: 0.022 + tc * 3, at: 0.0004 });
    puff(out, st, r, sr, { g: gain * slap * 3.6, f: slapF * 0.36, q: 0.8, t: 0.075 + tc * 6, at: 0.0012 });
    puff(out, st, r, sr, { g: gain * slap * 1.6, f: slapF * 3.1, q: 0.6, t: 0.009, at: 0.0002 });
  }
  if (wood) strike(out, st, [173, 268, 402, 561, 742, 1010, 1370, 1890, 2560].map((f, i) => [f * woodF * (1 + 0.02 * r.n()), wood * [1, 0.9, 0.8, 0.7, 0.6, 0.45, 0.3, 0.2, 0.12][i] * r.r(0.6, 1.2), 0.2 / (1 + i * 0.35), r.n()]), sr, gain);
}
// Stick on the wooden rim or the body: the dry "ka".
function rim(out, st, r, sr, { f = 1, gain, ring = 1 }) {
  strike(out, st, [[412, 0.35, 0.09], [655, 0.5, 0.08], [905, 0.7, 0.07], [1240, 0.9, 0.055], [1710, 1, 0.045], [2230, 0.8, 0.038], [2980, 0.55, 0.03], [3890, 0.4, 0.022], [5200, 0.25, 0.016], [6900, 0.14, 0.012]].map(([a, b, c]) => [a * f * (1 + 0.025 * r.n()), b * r.r(0.7, 1.2), c * ring, r.n()]), sr, gain * 0.55);
  puff(out, st, r, sr, { g: gain * 1.1, f: 3100 * f, q: 0.7, t: 0.009, at: 0.0002 });
}
// Hit times for a roll of length dur: rate strokes per second, uneven hands, crescendo.
function rolls(r, dur, rate, vel, hits = 0) {
  const l = []; for (let t = 0, i = 0; t < Math.max(dur - 0.03, 0.05); i++) { const u = t / dur; l.push([Math.max(0, t + 0.006 * r.n()), vel * (0.55 + 0.45 * u) * (i & 1 ? 0.86 : 1) * r.r(0.9, 1.05)]); t += (1 / rate) * r.r(0.94, 1.06); } return hits ? l.slice(0, hits) : l;
}
const add = (o, a, st, g) => { const n = Math.min(a.length, o.length - st); for (let i = 0; i < n; i++) o[st + i] += a[i] * g; };
// A roll from three rendered strokes per strength, so long rolls stay cheap.
function rollOf(r, sr, dur, rate, vel, tail, one) {
  const T = [0.55, 0.85].flatMap((v) => [0, 1].map(() => { const a = new Float32Array(Math.ceil(tail * sr)); one(a, v * vel); return a; })), out = new Float32Array(Math.ceil((dur + tail) * sr));
  for (const [t, v] of rolls(r, dur, rate, 1)) add(out, T[(v > 0.72 ? 2 : 0) + (r.u() < 0.5 ? 0 : 1)], Math.round(t * sr), v / (v > 0.72 ? 0.85 : 0.6)); return out;
}

export function odaiko({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), len = art === 'mu' ? 0.9 : 3.2, hit = (o, v, st = 0) => head(o, st, r, sr, { f0, pos: r.r(0.18, 0.34), tc: mix(0.0066, 0.0019, v), T: 1.7, glide: 0.02 + 0.07 * v * v, tau: 0.055, gain: v, slap: 0.1 + 0.26 * v, wood: 0.05 + 0.1 * v, woodF: 0.62, slapF: 1050, damp: art === 'mu' ? 1 : 0, hi: 0.24 });
  let m; if (art === 'tr') m = rollOf(r, sr, dur, 7.5, vel, 2.2, hit); else { m = new Float32Array(Math.ceil(len * sr)); if (art === 'st') rim(m, 0, r, sr, { f: 0.62, gain: vel, ring: 1.5 }); else hit(m, vel); if (art === 'ac') { strike(m, 0, [[f0 * 0.5, 0.5, 1.1]], sr, vel, 0.5, 0.05); rim(m, 60, r, sr, { f: 0.7, gain: 0.1 * vel }); } }
  drive2(m, 1 + 1.3 * vel, 0.16); return room(m, sr, { g: 0.26, size: 1.9, lp: 1500, seed: 11 });
}
export function nagado({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), hit = (o, v, st = 0) => head(o, st, r, sr, { f0, pos: r.r(0.2, 0.42), tc: mix(0.0042, 0.00105, v), T: 0.95, glide: 0.02 + 0.065 * v * v, tau: 0.035, gain: v, slap: 0.14 + 0.3 * v, wood: 0.07 + 0.12 * v, slapF: 1700, damp: art === 'mu' ? 1 : 0, hi: 0.32 });
  let m; if (art === 'tr') m = rollOf(r, sr, dur, 11, vel, 1.3, hit); else { m = new Float32Array(Math.ceil((art === 'mu' || art === 'st' ? 0.7 : 1.9) * sr)); if (art === 'st') rim(m, 0, r, sr, { gain: vel }); else hit(m, vel); if (art === 'ac') rim(m, 30, r, sr, { f: 1.1, gain: 0.22 * vel }); }
  drive2(m, 1 + 1.2 * vel, 0.14); return room(m, sr, { g: 0.22, size: 1.1, lp: 2600, seed: 12 });
}
export function shime({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), hit = (o, v, st = 0) => { head(o, st, r, sr, { f0, pos: r.r(0.1, 0.3), tc: mix(0.001, 0.00025, v), T: art === 'mu' ? 0.1 : 0.3, glide: 0.012 + 0.03 * v * v, tau: 0.012, gain: v, slap: 0.2 + 0.25 * v, wood: 0.1, woodF: 2.2, slapF: 3600, hi: 0.32, twin: 1.33, nm: 40 });
    strike(o, st, [[f0 * 3.92, 0.3, 0.16], [f0 * 5.4, 0.26, 0.11], [f0 * 7.3, 0.22, 0.08], [f0 * 9.7, 0.15, 0.05]], sr, v); }; // taut ropes and iron ring
  let m; if (art === 'tr') m = rollOf(r, sr, dur, 15, vel, 0.4, hit); else { m = new Float32Array(Math.ceil(0.6 * sr)); if (art === 'st') rim(m, 0, r, sr, { f: 1.5, gain: vel, ring: 0.8 }); else hit(m, vel); if (art === 'ac') { const k = Math.round(0.019 * sr); hit(m, vel * 0.8, k); } }
  drive2(m, 0.9, 0.04); return room(m, sr, { g: 0.16, size: 0.8, lp: 4200, seed: 13 });
}
// A line of drummers: every player has an own drum, place, strength and moment.
export function taikoEns({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), P = 11, roll = art === 'tr', len = (roll ? dur : 0) + (art === 'mu' || art === 'st' ? 0.8 : 2.4), n = Math.ceil(len * sr), G = [0, 1, 2, 3].map(() => new Float32Array(n)), out = bus(n);
  for (let p = 0; p < P; p++) { const g = G[p & 3], big = p < 3, f = f0 * (big ? 0.72 : 1) * (1 + 0.05 * r.n()), late = roll ? r.u() * 0.03 : Math.abs(r.g()) * mix(0.012, 0.007, vel), v0 = clamp(vel * r.r(0.78, 1.08), 0.05, 1);
    const hit = (o, v, st = 0) => art === 'st' ? rim(o, st, r, sr, { f: r.r(0.75, 1.3), gain: v }) : head(o, st, r, sr, { f0: f, pos: r.r(0.15, 0.5), tc: mix(0.005, 0.0013, v), T: big ? 1.35 : 0.9, glide: 0.02 + 0.065 * v * v, tau: 0.04, gain: v * (big ? 1.25 : 0.8), slap: 0.12 + 0.24 * v, wood: 0.1, woodF: big ? 0.75 : r.r(0.9, 1.2), slapF: r.r(1300, 2100), nm: 22, damp: art === 'mu' ? 1 : 0, hi: 0.3 });
    if (roll) add(g, rollOf(r, sr, dur, 9.5 + r.n(), v0, 1.0, hit), Math.round(late * sr), 0.8); else hit(g, v0, Math.round(late * sr)); }
  const pan = [-0.75, 0.75, -0.25, 0.3]; if (art === 'ac') strike(G[2], 0, [[f0 * 0.5, 0.9, 0.9]], sr, vel, 0.5, 0.05);
  G.forEach((g, i) => { drive2(g, 0.7 + 0.7 * vel, 0.12); const q = room(g, sr, { g: 0.24, size: 1.6, lp: 2100, seed: 20 + i }), a = Math.SQRT2 * Math.cos((pan[i] * 0.7 + 1) * Math.PI / 4), b = Math.SQRT2 * Math.sin((pan[i] * 0.7 + 1) * Math.PI / 4); for (let j = 0; j < n; j++) { out.L[j] += q.L[j] * a; out.R[j] += q.R[j] * b; } });
  return out;
}

/* ---------- wood and small metal ---------- */
// Two oak bars: free bar modes (1, 2.76, 5.40, 8.93) of slightly unequal bars, a tiny flam, the clap of air between them.
export function hyoshigi({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), m = new Float32Array(Math.ceil((art === 'tr' ? dur + 0.5 : 0.6) * sr)), ring = art === 'mu' || art === 'st' ? 0.4 : 1;
  const one = (st, v) => { for (const [k, d] of [[1, 0], [1.043, 0.0011]]) strike(m, st + Math.round(d * sr), [[1, 1, 0.13], [1.58, 0.3, 0.09], [2.76, 0.85, 0.075], [3.9, 0.3, 0.05], [5.4, 0.55, 0.042], [8.93, 0.3, 0.02]].map(([q, a, t]) => [f0 * k * q * (1 + 0.006 * r.n()), a * contact(f0 * q, mix(0.00028, 0.0001, v)) * r.r(0.8, 1.2), t * ring, r.n()]), sr, v * 0.6); puff(m, st, r, sr, { g: v * 0.9, f: 4200, q: 0.5, t: 0.006, at: 0.0001 }); puff(m, st, r, sr, { g: v * 0.3, f: 650, q: 0.9, t: 0.03, at: 0.0008 }); };
  if (art === 'tr') for (let t = 0, d = 0.24; t < dur; t += d, d = Math.max(0.062, d * 0.86)) one(Math.round(t * sr), vel * (0.55 + 0.45 * Math.min(1, t / dur + 0.2))); else one(0, vel);
  return room(m, sr, { g: 0.2, size: 1.3, lp: 5200, seed: 14 });
}
// Small brass hand gong struck inside with deer horn.
const ATARI = [[1, 1, 1], [1.007, 0.6, 0.9], [1.52, 0.35, 0.7], [2.09, 0.75, 0.75], [2.103, 0.4, 0.6], [2.71, 0.45, 0.55], [3.36, 0.6, 0.5], [3.383, 0.3, 0.45], [4.05, 0.3, 0.38], [4.83, 0.42, 0.33], [5.61, 0.24, 0.27], [6.42, 0.26, 0.22], [7.5, 0.16, 0.17], [8.7, 0.12, 0.13]];
export function atarigane({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), long = art === 'lg' || art === 'ac' ? 1.5 : art === 'mu' ? 0.07 : art === 'st' ? 0.16 : 0.75, m = new Float32Array(Math.ceil((long * 1.25 + (art === 'tr' ? dur : 0) + 0.05) * sr));
  const one = (st, v, L = long) => { strike(m, st, ATARI.map(([q, a, t]) => [f0 * q * (1 + 0.002 * r.n()), a * contact(f0 * q, mix(0.00025, 0.00006, v)) * r.r(0.7, 1.25) * q ** 0.55, t * L, r.n()]), sr, v * 0.5, 0.004 * v, 0.02); puff(m, st, r, sr, { g: v * 0.55, f: 6200, q: 0.6, t: 0.01, at: 0.0001 }); };
  if (art === 'tr') for (const [t, v] of rolls(r, dur, 13, vel)) one(Math.round(t * sr), v, 0.22); else one(0, vel);
  drive2(m, 0.8); return room(m, sr, { g: 0.1, size: 0.6, lp: 6500, seed: 15 });
}

/* ---------- plates: cymbal and gong ---------- */
// Hundreds of inharmonic modes. Energy wanders up from the low modes first, so the shimmer blooms after the hit.
function plate(n, sr, r, { N, lo, hi, T, bloom, tilt, vel, curve = 1.25 }) {
  const o = bus(n), F = []; for (let i = 0; i < N; i++) { const u = (i + r.u()) / N; F.push(lo * (hi / lo) ** (u ** (1 / curve))); }
  for (let i = 0; i < N; i++) {
    const f = F[i]; if (f > sr * 0.44) continue;
    const u = Math.log(f / lo) / Math.log(hi / lo), a = (0.35 + 0.65 * r.u()) * tilt(f, u) / Math.sqrt(N), t60 = T(f) * r.r(0.6, 1.35), up = bloom(f) * r.r(0.6, 1.5), ph = r.u() * TAU, w = TAU * f / sr, pan = r.u() * 1.5, gl = Math.cos(pan), gr = Math.sin(pan);
    // e^-t/a - e^-t/b as two recurrences that share the rotation
    const ra = Math.exp(-6.908 / (t60 * sr)), rb = Math.exp(-1 / (up * sr)) * ra, k = 2 * Math.cos(w); let y1 = Math.sin(ph) * a, y2 = Math.sin(ph - w) * a, ea = 1, eb = up > 0.0005 ? 1 : 0; const m = Math.min(n, Math.ceil(t60 * sr * Math.max(0.1, Math.log10(a / 6e-6) / 3))), L = o.L, R = o.R;
    let j = 0; for (; j < m && eb > 1e-5; j++) { const y = y1 * (ea - eb); L[j] += y * gl; R[j] += y * gr; const z = k * y1 - y2; y2 = y1; y1 = z; ea *= ra; eb *= rb; }
    y2 *= ea / ra; y1 *= ea; const kr = k * ra, r2 = ra * ra; for (; j < m; j++) { L[j] += y1 * gl; R[j] += y1 * gr; const z = kr * y1 - r2 * y2; y2 = y1; y1 = z; }
  }
  return o;
}
export function cymbal({ midi, dur, vel, art, sr, r }) {
  const p = 2 ** ((midi - 60) / 12), swell = art === 'tr', choke = art === 'st' || art === 'mu', T = art === 'lg' ? 5 : 3.4, len = swell ? dur + 2.6 : choke ? Math.min(0.9, Math.max(0.12, dur) + 0.25) : 3.8, n = Math.ceil(len * sr), v = vel, S = swell ? dur : 0;
  const o = plate(n, sr, r, { N: choke ? 130 : 160, lo: 240 * p, hi: 15500, vel, T: (f) => (T / (1 + (f / 5200) ** 1.1) + 0.25) * (swell ? 9 : 1), bloom: (f) => swell ? dur * 0.6 : 0.001 + 0.03 * Math.min(1, f / 9000), tilt: (f, u) => (0.35 + 0.9 * u) * (f < 900 ? 0.55 : 1) * mix(1 / (1 + (f / 4500) ** 2), 1, v) });
  // the thousands of modes above 3 kHz that no list can hold
  const h = bus(n), e = swell ? (t) => t < S ? 0.5 * (t / S) ** 2.4 : 0.5 * Math.exp(-(t - S) * 2.4) : (t) => (0.55 * Math.exp(-t * 11) + 0.32 * Math.exp(-t * 2.1)) * Math.min(1, t / 0.0008 + 0.2);
  hiss(h.L, h.R, sr, r, e, { w: 0.9 }); eq(h, bq('hp', 3300 * p, 0.6, sr), bq('pk', 7200 * p, 0.8, sr, 5), bq('lp', mix(7500, 14500, v), 0.6, sr));
  const env = swell ? (t) => t < S ? (t / S) ** 2 : Math.exp(-(t - S) * 1.7) : choke ? (t) => { const d = Math.max(0.05, Math.min(dur, 0.6)); return t < d ? 1 : Math.exp(-(t - d) * 38); } : null;
  for (let i = 0; i < n; i++) { const g = env ? (i % 32 ? env.g : (env.g = env(i / sr))) : 1; o.L[i] = (o.L[i] * 1.5 + h.L[i] * 0.5) * g; o.R[i] = (o.R[i] * 1.5 + h.R[i] * 0.5) * g; }
  if (!swell) for (const c of [o.L, o.R]) puff(c, 0, r, sr, { g: 0.35 * v, f: 3800, q: 0.5, t: 0.012, at: 0.0002 });
  return eq(o, bq('hp', 210 * p, 0.7, sr));
}
export function gong({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), v = vel, choke = art === 'mu' || art === 'st', len = choke ? 1.4 : art === 'lg' ? 7 : 5.5, n = Math.ceil(len * sr);
  const o = plate(n, sr, r, { N: 170, lo: f0 * 1.9, hi: 11000, vel, curve: 1.05, T: (f) => (choke ? 1 : 5.2) / (1 + (f / 1500) ** 0.9) + 0.2, bloom: (f) => 0.004 + 0.42 * Math.min(1, (f / 3600)) * mix(0.7, 1.1, v), tilt: (f) => f < 500 ? 0.9 : 1.5 * mix(1 / (1 + (f / 900) ** 1.6), 1 / (1 + (f / 3400) ** 2), v) });
  const low = [[1, 1, 5.5], [1.004, 0.5, 4.8], [1.51, 0.45, 4], [2.02, 0.6, 3.6], [2.035, 0.35, 3.3], [2.67, 0.35, 2.6], [3.2, 0.3, 2.2]], a = new Float32Array(n), b = new Float32Array(n);
  for (const [c, s] of [[a, 1], [b, 2]]) { const q = new Rng(s + 5); strike(c, 0, low.map(([k, g, t]) => [f0 * k, g * 0.45 * (1 + 0.3 * q.n()), t * (choke ? 0.25 : 1), 0.2 * q.n()]), sr, 1, 0.012 * v, 0.25); puff(c, 0, r, sr, { g: 0.6 * v, f: 380, q: 0.6, t: 0.07, at: 0.003 }); }
  for (let i = 0; i < n; i++) { o.L[i] = o.L[i] * 2.6 + a[i]; o.R[i] = o.R[i] * 2.6 + b[i]; } return o;
}

/* ---------- modern kit ---------- */
export function kick({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), v = vel, len = art === 'lg' ? 1.3 : art === 'mu' || art === 'st' ? 0.3 : 0.65, n = Math.ceil(len * sr), m = new Float32Array(n), D = len * 0.17; let p = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, f = f0 * (1 + 2.6 * Math.exp(-t / 0.018) + 9 * v * Math.exp(-t / 0.0035)); p += f / sr; m[i] = Math.sin(TAU * p) * Math.exp(-t / D) * Math.min(1, t / 0.0012) * 1.1; }
  strike(m, 0, [[f0 * 1.72, 0.4, 0.17], [f0 * 2.5, 0.34, 0.12], [f0 * 3.9, 0.3, 0.09], [f0 * 6.1, 0.22, 0.06]], sr, v, 0.12, 0.012); // the head of a real drum
  puff(m, 0, r, sr, { g: 2.6 * v, f: 3400, q: 0.7, t: 0.011, at: 0.0002 }); puff(m, 0, r, sr, { g: 2.4 * v, f: 760, q: 0.8, t: 0.045, at: 0.0006 });
  drive2(m, 1.6 + 2.4 * v, 0.25); onehp(m, 24, sr); filt(m, bq('pk', 300, 0.9, sr, -5)); return room(m, sr, { g: 0.06, size: 0.35, lp: 3000, seed: 16, wide: 0.3 });
}
export function snare({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), v = vel, rimshot = art === 'ac', one = (o, x, st = 0) => {
    const h = new Float32Array(o.length - st), w = new Float32Array(h.length); head(h, 0, r, sr, { f0, pos: 0.25, tc: mix(0.0018, 0.0007, x), T: art === 'mu' ? 0.09 : 0.2, glide: 0.09 * x, tau: 0.014, gain: x * 0.8, slap: 0.22, wood: rimshot ? 0.35 : 0.1, woodF: 2.4, slapF: 2600, twin: 1.63, nm: 26, hi: 0.4 });
    if (art !== 'mu') { // wires rattle against the lower head: noise gated by its movement, then a loose tail
      let e = 0, g = NM * r.u() | 0, q = Math.exp(-1 / (0.0018 * sr)); const T = 0.052 + 0.05 * x; for (let i = 0; i < w.length; i++) { const t = i / sr; e = Math.max(Math.abs(h[i]), e * q); w[i] = NZ[(g + i) & NM] * (0.35 * e + 0.62 * x * Math.exp(-t / T) * Math.min(1, t / 0.0015)); }
      const y = bank(w, [[1850, 1.6, 0.6], [3300, 1.8, 0.9], [5200, 1.8, 0.9], [7900, 1.6, 0.3 + 0.35 * x], [11000, 1.5, 0.1 + 0.3 * x]], sr, 0.02 + 0.07 * x); for (let i = 0; i < y.length; i++) h[i] = h[i] * 1.1 + y[i] * 0.75; }
    add(o, h, st, 1); };
  let m; if (art === 'tr') m = rollOf(r, sr, dur, 24, vel, 0.3, one); else { m = new Float32Array(Math.ceil(0.55 * sr)); one(m, v); } if (rimshot) strike(m, 0, [[f0 * 2.7, 0.4, 0.09], [f0 * 4.6, 0.25, 0.05]], sr, v);
  drive2(m, 1.1 + 0.9 * v, 0.05); return room(m, sr, { g: 0.2, size: 0.75, lp: 5200, seed: 17 });
}
export function tom({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), hit = (o, v) => { head(o, 0, r, sr, { f0, pos: r.r(0.12, 0.3), tc: mix(0.0042, 0.0014, v), T: art === 'mu' ? 0.25 : 0.95, glide: 0.05 + 0.16 * v, tau: 0.045, gain: v, slap: 0.3, wood: 0.06, slapF: 2300, twin: 1.4 }); };
  let m; if (art === 'tr') m = rollOf(r, sr, dur, 13, vel, 1, hit); else { m = new Float32Array(Math.ceil((art === 'mu' ? 0.5 : 1.5) * sr)); hit(m, vel); } drive2(m, 1 + vel, 0.08); return room(m, sr, { g: 0.2, size: 0.9, lp: 2800, seed: 18 });
}
export function hats({ midi, dur, vel, art, sr, r }) {
  const p = 2 ** ((midi - 60) / 24), T = art === 'lg' ? Math.max(0.35, Math.min(0.9, dur)) : art === 'ac' ? 0.2 : art === 'st' || art === 'mu' ? 0.035 : 0.075, n = Math.ceil((T * 1.3 + 0.03 + (art === 'tr' ? dur : 0)) * sr), o = bus(n);
  const one = (st, v, t60) => { for (const c of [o.L, o.R]) { strike(c, st, Array.from({ length: 34 }, () => { const f = p * (2900 * (4.6 ** r.u())); return [f, 0.11 * r.r(0.4, 1) * mix(1 / (1 + (f / 5200) ** 2), 1, v), t60 * r.r(0.6, 1.3) * (6500 / f) ** 0.3, r.n() * 3]; }), sr, v); puff(c, st, r, sr, { type: 'hp', g: v * 0.3, f: mix(8200, 6200, v) * p, q: 0.7, t: t60, at: 0.0004 }); puff(c, st, r, sr, { g: v * 0.45, f: 4300 * p, q: 0.7, t: 0.008, at: 0.0002 }); } };
  if (art === 'tr') for (const [t, v] of rolls(r, dur, 16, vel)) one(Math.round(t * sr), v, 0.05); else { one(0, vel, T); if (art === 'lg') { const k = Math.min(n - 400, Math.round(T * 1.05 * sr)); puff(o.L, k, r, sr, { g: 0.12 * vel, f: 5000, t: 0.02 }); puff(o.R, k, r, sr, { g: 0.12 * vel, f: 5000, t: 0.02 }); } }
  return eq(o, bq('hp', 2400, 0.7, sr), bq('lp', 15000, 0.6, sr));
}

/* ---------- film sounds ---------- */
export function impact({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), v = vel, short = art === 'st' || art === 'mu', len = short ? 1.6 : 4.2, n = Math.ceil(len * sr), m = new Float32Array(n), o = bus(n);
  for (const [k, t, g] of [[1, 0, 1], [1.31, 0.011, 0.6], [0.83, 0.023, 0.5]]) head(m, Math.round(t * sr), r, sr, { f0: f0 * k, pos: r.r(0.15, 0.4), tc: mix(0.008, 0.003, v), T: short ? 0.7 : 1.7, glide: 0.35, tau: 0.09, gain: g * v, slap: 0.55, wood: 0.2, woodF: 0.5, slapF: 1100, nm: 24, hi: 0.4 });
  let p = 0; const D = short ? 0.26 : 0.75; for (let i = 0; i < n; i++) { const t = i / sr; p += f0 * 0.62 * (1 + 1.6 * Math.exp(-t / 0.06)) / sr; m[i] += Math.sin(TAU * p) * Math.exp(-t / D) * 0.55 * Math.min(1, t / 0.004); }
  drive2(m, 2 + 2.2 * v, 0.22); onehp(m, 20, sr); const q = room(m, sr, { g: 0.3, size: 2.6, lp: 1400, seed: 19 });
  hiss(o.L, o.R, sr, r, (t) => 1.1 * v * (Math.exp(-t * 13) + 0.16 * Math.exp(-t * (short ? 5 : 1.5))) * Math.min(1, t / 0.002), { w: 0.9 }); for (const c of [o.L, o.R]) { sweep(c, 'lp', (t) => 180 + 5200 * v * Math.exp(-t * 4.5), 0.7, sr); if (!short) strike(c, 0, Array.from({ length: 26 }, () => [r.r(180, 2600), 0.035 * r.u(), r.r(0.7, 2.6), r.n() * 3]), sr, v); }
  for (let i = 0; i < n; i++) { o.L[i] = q.L[i] + o.L[i]; o.R[i] = q.R[i] + o.R[i]; } return o;
}
// Grows for dur and cuts on the beat: opening noise, a rising cluster, a pulse that speeds up.
export function riser({ midi, dur, vel, art, sr, r }) {
  const D = Math.max(0.3, dur), n = Math.ceil((D + 0.12) * sr), o = bus(n), h = bus(n), f0 = hz(midi), down = art === 'sl';
  hiss(h.L, h.R, sr, r, (t) => t > D ? Math.max(0, 1 - (t - D) / 0.05) : (t / D) ** 2, { w: 0.9 });
  for (const c of [h.L, h.R]) { const x = Float32Array.from(c); sweep(c, 'bp', (t) => 300 * 24 ** Math.min(1, t / D), 1.6, sr); sweep(x, 'hp', (t) => mix(9000, 3500, Math.min(1, t / D)), 0.7, sr); for (let i = 0; i < n; i++) c[i] = c[i] * 1.2 + x[i] * 0.22; }
  const V = 9; for (let k = 0; k < V; k++) { let p = r.u(), pan = r.u() * 1.57; const det = 2 ** (((k % 3) * 7 + (k / 3 | 0) * 12 + 0.25 * r.n()) / 12), a = Math.cos(pan), b = Math.sin(pan);
    for (let i = 0; i < n; i++) { const u = Math.min(1, i / sr / D), f = f0 * det * 2 ** (down ? 1 - u : u) / sr; p += f; if (p > 1) p--; let s = 2 * p - 1; if (p < f) { const x = p / f; s -= x + x - x * x - 1; } else if (p > 1 - f) { const x = (p - 1) / f; s -= x * x + x + x + 1; } const g = u * u * (i / sr > D ? Math.max(0, 1 - (i / sr - D) / 0.05) : 1) * 0.16; o.L[i] += s * g * a; o.R[i] += s * g * b; } }
  for (const c of [o.L, o.R]) sweep(c, 'lp', (t) => 200 * 30 ** Math.min(1, t / D), 1.1, sr);
  let ph = 0; for (let i = 0; i < n; i++) { const u = Math.min(1, i / sr / D); ph += (3 + 13 * u * u) / sr; const g = 1 - 0.45 * u * (0.5 + 0.5 * Math.cos(TAU * ph)); o.L[i] = (o.L[i] + h.L[i] * 0.8) * g; o.R[i] = (o.R[i] + h.R[i] * 0.8) * g; } return o;
}
/* ---------- bells ---------- */
// Cast bell with hum, prime, tierce, quint, nominal and split pairs that beat; 'lg' is a softer singing bowl.
export function bells({ midi, dur, vel, art, sr, r }) {
  const f0 = hz(midi), v = vel, bowl = art === 'lg', T = (art === 'st' || art === 'mu' ? 0.5 : bowl ? 6 : 4.2) * (72 / Math.max(48, midi)) ** 1.3;
  const M = bowl ? [[1, 1, 1], [2.71, 0.6, 0.62], [5.03, 0.4, 0.4], [7.9, 0.2, 0.22], [11.1, 0.08, 0.13]] : [[0.5, 0.5, 1.25], [1, 1, 0.8], [1.19, 0.55, 0.62], [1.5, 0.32, 0.5], [2, 0.95, 0.5], [2.52, 0.28, 0.36], [2.67, 0.24, 0.33], [3.01, 0.5, 0.3], [4.17, 0.4, 0.22], [5.44, 0.28, 0.16], [6.8, 0.2, 0.12], [8.2, 0.14, 0.09]];
  const n = Math.ceil(Math.min(6, T * 1.25) * sr), o = bus(n), one = (st, x) => [o.L, o.R].forEach((c, s) => { const q = new Rng(midi * 7 + s); strike(c, st, M.flatMap(([k, a, t]) => { const g = a * contact(f0 * k, mix(0.0011, 0.00025, x)); return [[f0 * k * (1 + 0.0006 * q.n()), g * q.r(0.75, 1.1), t * T, 0], [f0 * k * 1.0022, g * q.r(0.2, 0.55), t * T * 0.9, 1]]; }), sr, x * 0.4); puff(c, st, r, sr, { g: 0.22 * x, f: 5200, q: 0.6, t: 0.006, at: 0.0002 }); });
  if (art === 'tr') for (const [t, x] of rolls(r, dur, 12, vel)) one(Math.min(n - 10, Math.round(t * sr)), x * 0.6); else one(0, v); return o;
}
