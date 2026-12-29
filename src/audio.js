// All sound for Confused Carts. Effects: every sample is synthesised here into small buffers, then played with cheap
// source + gain voices, so the running cost on a phone is close to playing back files. Music: src/music/engine.js.
import { DRIFT } from './sim.js';
import { Music } from './music/engine.js';
import { LAYOUTS } from './track.js';

const SR = 32000, TAU = Math.PI * 2;
const sat = (x) => (x > 0 ? (x < 1 ? x : 1) : 0), num = (x, d = 0) => (Number.isFinite(x) ? x : d);
const mix = (a, b, k) => a + (b - a) * k, ramp = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 20261;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; }, nz = () => rnd() * 2 - 1;

// Three boost tiers: 1 small (pad, trick, frog and the rest), 2 medium, 3 big.
export const boostTier = (kind) => (kind === 'gold' || kind === 'sling' || kind === 'rocket' || kind === 'gift' ? 3 : kind === 'pink' || kind === 'kettle' || kind === 'whale' ? 2 : 1);
const TIER_GAIN = [0.35, 0.5, 0.7];

/* ---------- synthesis toolkit ---------- */
const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
// Envelopes over u = 0..1: d decay, s swell, r rise, f flat with soft ends.
const ENV = { d: (u) => Math.exp(-6 * u) * (1 - u), s: (u) => Math.sin(Math.PI * u) ** 1.4, r: (u) => u * u * (u > 0.94 ? (1 - u) / 0.06 : 1), f: (u) => Math.min(1, u * 14, (1 - u) * 6) };
// State-variable filter with an exponential cutoff sweep, in place.
function svf(a, type, f0, f1 = f0, q = 0.8) {
  let s1 = 0, s2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0; const k = 1 / q, n = a.length, lr = Math.log(f1 / f0);
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) { g = Math.tan(Math.PI * Math.min(0.46, f0 * Math.exp(lr * i / n) / SR)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
    const v3 = a[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
    a[i] = type === 'l' ? v2 : type === 'b' ? v1 * k : a[i] - k * v1 - v2;
  }
  return a;
}
function add(out, a, t0 = 0, g = 1) { const o = Math.round(t0 * SR), n = Math.min(a.length, out.length - o); for (let i = 0; i < n; i++) out[o + i] += a[i] * g; return out; }
// Filtered noise burst.
function hiss(out, t0, dur, g, type, f0, f1, q = 0.8, env = 'd', at = 0.002) {
  const a = buf(dur), n = a.length, e = ENV[env];
  for (let i = 0; i < n; i++) a[i] = nz();
  svf(a, type, f0, f1, q);
  for (let i = 0; i < n; i++) a[i] *= e(i / n) * Math.min(1, i / (at * SR));
  return add(out, a, t0, g);
}
// Gliding tone. h = harmonic levels.
function tone(out, t0, dur, g, f0, f1 = f0, env = 'd', h = [1], o = {}) {
  const st = Math.round(t0 * SR), n = Math.min(Math.round(dur * SR), out.length - st), e = ENV[env], lr = Math.log(f1 / f0), c = o.curve || 1, at = (o.at || 0.003) * SR; let p = o.ph || 0;
  for (let i = 0; i < n; i++) {
    const u = i / n; let f = f0 * Math.exp(lr * (c === 1 ? u : u ** c)); if (o.vib) f *= 1 + o.vib * Math.sin(TAU * (o.rate || 6) * i / SR);
    p += TAU * f / SR; let v = 0; for (let k = 0; k < h.length; k++) if (h[k]) v += h[k] * Math.sin(p * (k + 1));
    out[st + i] += v * g * e(u) * Math.min(1, i / at);
  }
  return out;
}
// Struck object: a sum of decaying partials [freq, level, t60].
function modal(out, t0, parts, g = 1) {
  const st = Math.round(t0 * SR);
  for (const [f, a, t60] of parts) {
    if (f > SR * 0.45) continue;
    const r = Math.exp(-6.91 / (t60 * SR)), w = TAU * f / SR, c = 2 * r * Math.cos(w), r2 = r * r, n = Math.min(out.length - st, Math.ceil(t60 * SR * 1.1));
    let y1 = 0, y2 = -a * g * Math.sin(w) / r2 * r;
    for (let i = 0; i < n; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; out[st + i] += y; }
  }
  return out;
}
const drive = (a, k) => { const m = 1 / Math.tanh(k); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * k) * m; return a; };
// Tuned Karplus-Strong string.
function pluck(f, dur, { t60 = 1.6, damp = 0.35, soft = 5000, pick = 0.13 } = {}) {
  const P = SR / f, N = Math.floor(P - damp - 0.1), fr = P - damp - N, C = (1 - fr) / (1 + fr), rho = Math.exp(-6.91 / (f * t60)), out = buf(dur), line = new Float32Array(N + 1);
  const ex = new Float32Array(N); for (let i = 0; i < N; i++) ex[i] = nz(); svf(ex, 'l', soft, soft, 0.7);
  let mean = 0; for (let i = 0; i < N; i++) mean += ex[i] / N;
  const pk = Math.max(1, Math.round(N * pick)); let idx = 0, last = 0, ap = 0, apx = 0;
  for (let i = 0; i < out.length; i++) {
    const x = i < N + pk ? (i < N ? ex[i] - mean : 0) - (i >= pk ? ex[i - pk] - mean : 0) : 0, d = line[idx];
    const lp = (1 - damp) * d + damp * last; last = d;
    const y = C * (lp - ap) + apx; apx = lp; ap = y;
    const v = x + y * rho; line[idx] = v; idx = idx + 1 >= N ? 0 : idx + 1; out[i] = v;
  }
  return out;
}
const fadeEnd = (a, sec) => { const n = Math.min(a.length, Math.round(sec * SR)); for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; };
// Turn a slightly long render into a seamless loop.
function seam(a, sec) { const x = Math.round(sec * SR), n = a.length - x, o = a.slice(0, n); for (let i = 0; i < x; i++) { const k = i / x; o[i] = a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k); } return o; }
// Even out loudness: loudest 50 ms (bass discounted) goes to a fixed level, peaks stay under 1.
function level(a, target = 0.22) {
  const w = Math.round(0.05 * SR), k = 1 - Math.exp(-TAU * 140 / SR); let lp = 0, e = 0, best = 1e-9, pk = 1e-6;
  for (let i = 0; i < a.length; i++) { lp += (a[i] - lp) * k; const v = a[i] - lp * 0.8; e += v * v; const p = Math.abs(a[i]); if (p > pk) pk = p; if ((i + 1) % w === 0 || i === a.length - 1) { if (e / w > best) best = e / w; e = 0; } }
  const g = Math.min(target / Math.sqrt(best), 0.98 / pk); for (let i = 0; i < a.length; i++) a[i] *= g; return a;
}
// Vocal-ish source: rough saw through three formants.
function voice(out, t0, dur, g, f0, f1, fm0, fm1, { breath = 0.15, jit = 0.01, rate = 6, vib = 0.01, env = 's', curve = 1 } = {}) {
  const a = buf(dur), n = a.length; let p = 0, j = 0;
  for (let i = 0; i < n; i++) { const u = i / n; j += (nz() * jit - j) * 0.01; p += f0 * (f1 / f0) ** (u ** curve) * (1 + j * 8 + vib * Math.sin(TAU * rate * i / SR)) / SR; p -= Math.floor(p); a[i] = (p * 2 - 1) * (1 - breath) + nz() * breath; }
  const s = buf(dur), e = ENV[env]; [1, 0.6, 0.28].forEach((lv, k) => add(s, svf(a.slice(), 'b', fm0[k], fm1[k], 5 + k), 0, lv));
  for (let i = 0; i < n; i++) s[i] *= e(i / n) * Math.min(1, i / 300); return add(out, s, t0, g);
}

/* ---------- sound recipes ---------- */
const turboR = (k) => { const a = buf(0.9); hiss(a, 0, 0.9, 1, 'b', 500 * k, 3200 * k, 1, 's', 0.01); hiss(a, 0, 0.35, 0.9, 'l', 1400 * k, 200); tone(a, 0, 0.5, 0.45, 110 * k, 420 * k, 'd', [1, 0.5, 0.3]); return a; };
const KOTO = [63, 68, 73]; // plucks used by small signals
const drum = (f, dur, { bend = 0.55, slap = 0.5, sf = 900, t = 0.02, dr = 1.6, ov = 0.35 } = {}) => {
  const a = buf(dur); let p = 0;
  for (let i = 0; i < a.length; i++) { const s = i / SR; p += TAU * f * (1 + bend * Math.exp(-s / t)) / SR; a[i] = Math.sin(p) * Math.exp(-5.2 * s / dur) * Math.min(1, i / 24); }
  modal(a, 0, [[f * 1.59, ov, dur * 0.45], [f * 2.14, ov * 0.8, dur * 0.35], [f * 2.65, ov * 0.6, dur * 0.28], [f * 3.5, ov * 0.35, dur * 0.2]]);
  hiss(a, 0, 0.07, slap, 'b', sf * 1.6, sf * 0.7, 0.7); return fadeEnd(drive(a, dr), 0.05);
};
const clack = (a, t, g = 1, f = 1) => { modal(a, t, [[1480 * f, 1, 0.09], [2310 * f, 0.7, 0.06], [3720 * f, 0.45, 0.035], [890 * f, 0.4, 0.05]], g); return hiss(a, t, 0.012, g * 0.8, 'h', 2500, 2500); };
const landR = (k) => { const a = buf(0.45); add(a, drum(95 * k, 0.4, { slap: 0.5, sf: 600 * k })); modal(a, 0.02, [[410 * k, 0.4, 0.09], [655 * k, 0.3, 0.07]]); return hiss(a, 0.03, 0.25, 0.3, 'b', 900 * k, 400); };
const bumpR = (k) => { const a = buf(0.2); modal(a, 0, [[300 * k, 1, 0.12], [472 * k, 0.9, 0.1], [835 * k, 0.5, 0.07]]); return hiss(a, 0, 0.05, 0.5, 'b', 1200 * k, 700); };
const boingR = (k) => { const a = buf(0.45); tone(a, 0, 0.42, 0.9, 330 * k, 165 * k, 'd', [1, 0.45, 0.2], { vib: 0.16, rate: 19 }); return modal(a, 0, [[140 * k, 0.8, 0.09], [480 * k, 0.35, 0.05]]); };
const bellParts = (f, d) => [[f, 0.8, d], [f * 2.02, 1, d * 0.7], [f * 2.41, 0.6, d * 0.5], [f * 3.01, 0.5, d * 0.4], [f * 4.12, 0.35, d * 0.25], [f * 5.43, 0.2, d * 0.18]];
const ping = (a, t, m, g = 1, d = 0.5) => modal(a, t, [[hz(m), 1, d], [hz(m) * 2.756, 0.35, d * 0.45], [hz(m) * 5.4, 0.15, d * 0.2]], g);
const string = (a, t, m, g = 1, d = 0.8) => add(a, fadeEnd(pluck(hz(m), d, { t60: d * 1.1, damp: 0.25 }), 0.1), t, g);
const boom = (a, t, g, f = 90, d = 0.7) => { tone(a, t, d, g, f * 1.8, f * 0.55, 'd', [1, 0.3]); hiss(a, t, d, g * 0.9, 'l', 2600, 140); return hiss(a, t, 0.05, g * 0.7, 'h', 1500, 1500); };
const poof = (a, t, g = 1) => { hiss(a, t, 0.32, g, 'b', 1500, 280, 0.7, 'd', 0.012); return tone(a, t, 0.16, g * 0.7, 330, 110); };
const drip = (a, t, g, f) => tone(a, t, 0.07, g, f, f * 2.1, 'd', [1]);
const splashy = (a, t, d, g) => { hiss(a, t, d, g, 'b', 2600, 600, 0.6, 'd', 0.015); hiss(a, t, d * 0.6, g * 0.6, 'l', 700, 200); for (let i = 0; i < 9; i++) drip(a, t + 0.06 + rnd() * d * 0.7, g * 0.22, 500 + rnd() * 900); return a; };
const zap = (a, t, d, g, f0, f1) => { hiss(a, t, d, g, 'b', f0, f1, 1.6, 's', 0.01); return a; };
const LIB = {
  // drums and metal
  odaiko: () => drum(66, 1.3, { dr: 2.4, slap: 0.45, sf: 500, ov: 0.45 }), chu: () => drum(118, 0.6, { dr: 2, slap: 0.6, sf: 900 }),
  ka: () => { const a = buf(0.1); modal(a, 0, [[760, 1, 0.05], [1180, 0.8, 0.04], [2050, 0.4, 0.03]]); return hiss(a, 0, 0.01, 0.6, 'h', 2500, 2500); },
  kane: () => { const a = modal(buf(0.5), 0, [[1890, 1, 0.45], [2960, 0.8, 0.3], [4410, 0.6, 0.22], [6120, 0.4, 0.15]]); return hiss(a, 0, 0.01, 0.4, 'h', 4000, 4000); },
  clap: () => clack(buf(0.14), 0),
  sho: () => { const a = buf(2); [69, 74, 76, 81].forEach((m, k) => [1, 0.5, 0.42, 0.2, 0.16].forEach((g, h) => { const f = Math.round(hz(m) * (h + 1) * 2) / 2, w = TAU * f / SR, c = 2 * Math.cos(w), v = g * (k ? 0.7 : 1); let y1 = v * Math.sin(k - w), y2 = v * Math.sin(k - 2 * w); for (let i = 0; i < a.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; a[i] += y; } })); return a; },
  yo: () => voice(buf(0.42), 0, 0.42, 1, 250, 330, [330, 1900, 2700], [500, 880, 2500], { breath: 0.12, env: 'f', curve: 0.5 }),
  // race signals
  count: () => { const a = buf(0.5); clack(a, 0, 1); clack(a, 0.11, 0.55, 1.03); return add(a, drum(150, 0.4, { slap: 0.3 }), 0, 0.5); },
  gong: function* () { const a = buf(3); for (let i = 0; i < 18; i++) modal(a, 0, [[88 * 1.21 ** i * (1 + nz() * 0.03), i < 2 ? 0.9 : 0.55 / (1 + i * 0.12), 3 - i * 0.12]]); yield; hiss(a, 0.02, 1.8, 0.9, 'b', 700, 2600, 0.7, 's', 0.05); return fadeEnd(add(a, drum(70, 0.9), 0, 1), 0.4); },
  cheer: function* () {
    const ex = buf(2.4), a = buf(2.4);
    for (let v = 0; v < 13; v++) { const st = Math.floor(rnd() * 0.5 * SR), n = Math.floor((0.7 + rnd() * 1.1) * SR), f0 = 190 + rnd() * 260, up = 1 + rnd() * 0.5; let p = rnd(); for (let i = 0; i < n && st + i < ex.length; i++) { const u = i / n; p += f0 * (1 + (up - 1) * Math.sin(u * 2.6)) / SR; p -= Math.floor(p); ex[st + i] += (p * 2 - 1) * Math.sin(Math.PI * u); } if (v % 3 === 2) yield; }
    for (let i = 0; i < ex.length; i++) ex[i] = ex[i] * 0.3 + nz() * 0.5; add(a, svf(ex.slice(), 'b', 780, 900, 2.5)); yield; add(a, svf(ex, 'b', 1250, 1500, 3), 0, 0.8);
    for (let i = 0; i < a.length; i++) a[i] *= ENV.s(i / a.length); yield; for (let k = 0; k < 40; k++) hiss(a, 0.3 + rnd() * 1.7, 0.02, 0.35 * rnd(), 'b', 1300, 1700, 1.2); return a;
  },
  lap: () => { const a = buf(1.5); modal(a, 0, bellParts(587, 1.3), 0.5); [74, 79, 81, 86].forEach((m, i) => string(a, 0.05 + i * 0.075, m, 0.9, 0.9)); return fadeEnd(a, 0.2); },
  fanfare: function* () { const a = buf(2.2); [62, 67, 69, 74, 79, 81, 86].forEach((m, i) => { const t = [0, 0.12, 0.24, 0.36, 0.6, 0.72, 0.84][i]; string(a, t, m, 1, 1.2); string(a, t + 0.012, m + 12, 0.35, 0.8); }); yield; [0, 0.36, 0.84].forEach((t) => add(a, drum(120, 0.6), t, 0.7)); return fadeEnd(a, 0.3); },
  // driving
  turbo: () => turboR(1), turbo2: () => turboR(0.86), turbo3: () => turboR(1.15),
  boost: () => { const a = buf(0.4); hiss(a, 0, 0.4, 1, 'b', 350, 1900, 0.9, 'd', 0.02); return tone(a, 0, 0.25, 0.5, 90, 210, 'd', [1, 0.6, 0.4]); },
  overheat: () => { const a = buf(1.1); hiss(a, 0, 1.1, 1, 'h', 2600, 1700, 0.8, 'd', 0.01); tone(a, 0, 0.6, 0.5, 520, 90, 'd', [1, 0.5, 0.35]); return modal(a, 0, [[310, 0.6, 0.2], [505, 0.5, 0.15]]); },
  cooled: () => ping(ping(buf(0.6), 0, 79, 0.7, 0.4), 0.08, 86, 0.8, 0.5),
  tick: () => modal(buf(0.06), 0, [[2100, 1, 0.045], [3300, 0.4, 0.03]]),
  drift: () => { const a = buf(0.3); hiss(a, 0, 0.3, 1, 'b', 1900, 900, 2.2, 'd', 0.01); return tone(a, 0, 0.16, 0.25, 640, 420, 'd', [1, 0, 0.5]); },
  pinkmark: () => ping(buf(0.35), 0, 81, 1, 0.3), goldmark: () => ping(ping(buf(0.5), 0, 86, 1, 0.4), 0.03, 93, 0.6, 0.35),
  driftpink: () => { const a = buf(0.8); [74, 79, 81].forEach((m, i) => string(a, i * 0.045, m, 1, 0.7)); return ping(a, 0.1, 93, 0.25, 0.5); },
  driftgold: () => { const a = buf(1.3); [74, 79, 81, 86, 91].forEach((m, i) => { string(a, i * 0.042, m, 1, 0.9); ping(a, i * 0.042, m + 12, 0.22, 0.6); }); return fadeEnd(modal(a, 0.17, bellParts(1175, 1), 0.35), 0.2); },
  driftfail: () => { const a = buf(0.45); hiss(a, 0, 0.4, 0.8, 'b', 1300, 260, 1.4); return tone(a, 0, 0.4, 0.6, 260, 105, 'd', [1, 0.6, 0.4], { vib: 0.08, rate: 24 }); },
  warn: () => { const a = buf(0.42); for (const t of [0, 0.14, 0.28]) tone(a, t, 0.12, 0.8, 1180, 1390, 'f', [1, 0.25, 0.3], { at: 0.004 }); return a; },
  sling: () => { const a = buf(0.6); hiss(a, 0, 0.45, 1, 'b', 700, 4800, 1.8, 'r', 0.02); hiss(a, 0.4, 0.14, 1.1, 'b', 3800, 900, 1); return a; },
  draft: () => { const a = buf(0.55); hiss(a, 0, 0.5, 0.6, 'b', 700, 2600, 3, 's'); return ping(a, 0.3, 88, 0.5, 0.25); },
  pad: () => { const a = buf(0.45); [0, 0.05, 0.1].forEach((t, i) => tone(a, t, 0.16, 0.6, 440 * 1.5 ** i, 700 * 1.5 ** i, 'd', [1, 0.4, 0.2])); return hiss(a, 0, 0.4, 0.5, 'b', 1200, 4200, 1.2, 's'); },
  jump: () => { const a = buf(0.5); hiss(a, 0, 0.5, 1, 'b', 420, 1500, 1.1, 's'); return tone(a, 0, 0.22, 0.35, 170, 360); },
  land: () => landR(1), land2: () => landR(0.88), land3: () => landR(1.13),
  trick: () => { const a = buf(0.6); for (let i = 0; i < 4; i++) hiss(a, i * 0.07, 0.11, 0.8, 'b', 800 + i * 300, 1500 + i * 350, 1.4, 's'); string(a, 0.04, 81, 0.7, 0.4); return string(a, 0.12, 86, 0.8, 0.45); },
  wall: () => { const a = buf(0.3); modal(a, 0, [[235, 1, 0.16], [388, 0.8, 0.12], [610, 0.5, 0.08]]); return hiss(a, 0, 0.22, 0.6, 'b', 1700, 700, 1); },
  // a rubber ring: a fat falling note that wobbles, and a knock under it
  boing: () => boingR(1), boing2: () => boingR(0.93), boing3: () => boingR(1.07),
  lunge: () => { const a = buf(0.3); hiss(a, 0, 0.28, 1, 'b', 500, 2100, 1.1, 's', 0.01); return tone(a, 0, 0.14, 0.35, 150, 260); },
  bump: () => bumpR(1), bump2: () => bumpR(0.87), bump3: () => bumpR(1.14),
  // road objects and side roads
  croak: () => voice(buf(0.35), 0, 0.35, 1, 90, 60, [420, 900, 2200], [300, 700, 1800], { breath: 0.2, vib: 0.2, rate: 30, env: 'f' }),
  whistle: () => { const a = buf(0.7); tone(a, 0, 0.7, 0.8, 900, 2100, 'f', [1, 0.2, 0.1], { vib: 0.02, rate: 18, at: 0.02 }); return hiss(a, 0, 0.7, 0.25, 'b', 1800, 4000, 2, 'r'); },
  snore: () => voice(buf(0.8), 0, 0.8, 1, 70, 62, [300, 650, 1500], [240, 500, 1300], { breath: 0.35, jit: 0.04, env: 's' }),
  flute: () => { const a = buf(0.75); [[0, 79, 0.16], [0.13, 81, 0.16], [0.26, 86, 0.45]].forEach(([t, m, d]) => { tone(a, t, d, 0.6, hz(m), hz(m), 'f', [1, 0.25, 0.08], { vib: 0.012, rate: 6, at: 0.02 }); hiss(a, t, d, 0.12, 'b', hz(m) * 2, hz(m) * 2, 6, 's'); }); return a; },
  dull: () => modal(buf(0.09), 0, [[520, 1, 0.06], [830, 0.35, 0.04]]),
  stall: () => { const a = buf(0.8); [0, 0.13, 0.24, 0.4, 0.52].forEach((t, i) => { hiss(a, t, 0.1, 1 - i * 0.12, 'l', 900, 180); tone(a, t, 0.09, 0.6, 120 - i * 10, 70, 'd', [1, 0.6, 0.4]); }); return a; },
  fall: () => tone(hiss(buf(1.1), 0, 1, 0.25, 'b', 1700, 400, 1, 's'), 0, 1.05, 0.7, 1150, 190, 'f', [1, 0.12, 0.05], { vib: 0.02, rate: 7, curve: 1.4 }),
  rescue: () => { const a = buf(1.3); [62, 67, 69, 74, 79, 81, 86].forEach((m, i) => string(a, i * 0.05, m, 0.8, 0.8)); return hiss(a, 0, 0.8, 0.3, 'b', 500, 1400, 1, 's'); },
  // gifts, hits, objects
  explode: function* () { const a = buf(1.2); boom(a, 0, 1, 85, 0.9); yield; for (let i = 0; i < 26; i++) hiss(a, 0.12 + rnd() * 0.85, 0.025, 0.4 * rnd(), 'h', 2600, 2600); return drive(a, 1.4); },
  lantern: () => { const a = buf(0.9); hiss(a, 0, 0.12, 0.8, 'b', 2600, 1400, 1); boom(a, 0.02, 0.9, 110, 0.6); return drive(a, 1.3); },
  spin: () => { const a = buf(0.8); return tone(a, 0, 0.8, 0.6, 700, 240, 'd', [1, 0.3], { vib: 0.22, rate: 7.5 }); },
  whirl: function* () { const a = buf(0.9); hiss(a, 0, 0.9, 1, 'b', 500, 2400, 2.4, 's'); yield; return tone(a, 0, 0.9, 0.35, 300, 900, 's', [1, 0.3], { vib: 0.12, rate: 9 }); },
  confuse: () => { const a = buf(1); [81, 75, 80, 74, 79, 73].forEach((m, i) => tone(a, i * 0.12, 0.22, 0.7, hz(m), hz(m - 1.4), 'd', [1, 0.3, 0.2], { vib: 0.03, rate: 13 })); return a; },
  slick: () => tone(hiss(buf(0.5), 0, 0.4, 0.4, 'b', 2600, 1400, 3, 's'), 0, 0.45, 0.6, 420, 1500, 's', [1, 0.2], { vib: 0.03, rate: 20 }),
  mochi: () => { const a = buf(0.6); hiss(a, 0, 0.12, 0.9, 'l', 900, 250); [0, 0.09, 0.2].forEach((t, i) => tone(a, t, 0.17, 0.8 - i * 0.2, 260 - i * 35, 95, 'd', [1, 0.5, 0.2])); return svf(a, 'l', 2200, 900, 2); },
  rice: () => { const a = buf(0.5); for (let i = 0; i < 34; i++) hiss(a, rnd() ** 1.6 * 0.4, 0.014, 0.4 + rnd() * 0.6, 'b', 3200 + rnd() * 2500, 3000, 2); return a; },
  sumo: () => { const a = buf(0.7); add(a, drum(78, 0.6, { slap: 0.9, sf: 700 })); return voice(a, 0.02, 0.4, 0.9, 135, 85, [560, 950, 2300], [380, 780, 2200], { breath: 0.25, env: 'd' }); },
  breath: () => { const a = buf(0.8); hiss(a, 0, 0.8, 1, 'l', 2600, 300, 1, 'd', 0.02); for (let i = 0; i < 16; i++) hiss(a, rnd() * 0.6, 0.03, 0.5 * rnd(), 'b', 1800, 1200, 1); return a; },
  clank: () => { const a = modal(buf(0.5), 0, [[520, 1, 0.3], [1130, 0.8, 0.22], [1790, 0.6, 0.18], [2870, 0.4, 0.1]]); return hiss(a, 0, 0.03, 0.6, 'h', 2000, 2000); },
  shieldpop: () => { const a = buf(0.7); tone(a, 0, 0.1, 0.8, 380, 1500); modal(a, 0.03, bellParts(784, 0.6), 0.5); return hiss(a, 0.03, 0.25, 0.4, 'h', 3000, 3000); },
  bell: () => { const a = modal(buf(2.6), 0, [[131, 0.7, 2.5], [264, 1, 2.2], [317, 0.6, 1.7], [398, 0.55, 1.4], [532, 0.5, 1.1], [797, 0.3, 0.7], [1190, 0.2, 0.4]]); hiss(a, 0, 0.05, 0.5, 'b', 500, 300); return fadeEnd(a, 0.3); },
  coin: () => modal(buf(0.45), 0, [[2350, 0.8, 0.25], [3520, 1, 0.4], [5260, 0.4, 0.2]]),
  spill: () => { const a = buf(0.8); for (let i = 0; i < 9; i++) modal(a, rnd() ** 1.3 * 0.55, [[2100 + rnd() * 900, 0.8, 0.2], [3500 + rnd() * 1400, 0.7, 0.16]]); return a; },
  box: () => { const a = buf(0.45); hiss(a, 0, 0.12, 0.8, 'b', 2400, 4200, 0.9); [79, 86].forEach((m, i) => string(a, 0.03 + i * 0.05, m, 0.8, 0.35)); return a; },
  roll: () => { const a = buf(0.92); let t = 0; for (let i = 0; t < 0.86; i++) { clack(a, t, 0.5 + (i % 2) * 0.12, 0.62 + (i % 5) * 0.07); t += 0.05 + t * 0.045; } return a; },
  giftready: () => { const a = buf(0.6); string(a, 0, 81, 1, 0.5); string(a, 0.07, 86, 1, 0.5); return ping(a, 0.07, 98, 0.2, 0.3); },
  ready: () => { const a = buf(1.2); [69, 74, 75, 79, 81, 86, 87, 91].forEach((m, i) => string(a, i * 0.032, m, 0.8, 0.8)); return fadeEnd(modal(a, 0.25, bellParts(1568, 0.8), 0.25), 0.2); },
  rocket: () => { const a = buf(1); tone(a, 0.03, 0.85, 0.5, 700, 2600, 's', [1, 0.15], { vib: 0.015, rate: 30 }); hiss(a, 0, 0.9, 0.9, 'b', 900, 2600, 0.9, 'd', 0.01); return tone(a, 0, 0.12, 0.6, 180, 80); },
  shield: () => { const a = buf(1); modal(a, 0, bellParts(523, 0.9), 0.5); hiss(a, 0, 0.7, 0.4, 'b', 900, 2400, 2, 's'); return string(a, 0.05, 79, 0.7, 0.7); },
  wave: function* () { const a = buf(1.8); hiss(a, 0, 1.8, 1.1, 'l', 260, 1900, 0.8, 's', 0.05); yield; hiss(a, 0.5, 1.2, 0.5, 'h', 2600, 2200, 0.8, 's', 0.05); return tone(a, 0, 0.9, 0.5, 60, 130, 's', [1, 0.6, 0.3]); },
  splash: () => splashy(buf(0.8), 0, 0.75, 1), drop: () => { const a = buf(0.4); drip(a, 0, 1, 320); drip(a, 0.08, 0.8, 460); return hiss(a, 0, 0.25, 0.4, 'b', 1500, 800, 1); },
  poof: () => poof(buf(0.4), 0), pon: () => add(drum(230, 0.35, { bend: 0.8, slap: 0.3, sf: 900, t: 0.035 }), drum(310, 0.2, { bend: 0.6, slap: 0.2 }), 0.13, 0.8),
  jar: () => { const a = buf(0.7); hiss(a, 0, 0.06, 1, 'h', 1800, 1800); for (let i = 0; i < 14; i++) modal(a, rnd() ** 2 * 0.35, [[1300 + rnd() * 3200, 0.6, 0.1 + rnd() * 0.1], [2300 + rnd() * 3000, 0.3, 0.06]]); return drip(a, 0.1, 0.5, 300); },
  daikon: () => { const a = buf(0.35); for (let i = 0; i < 6; i++) hiss(a, i * 0.018 + rnd() * 0.01, 0.035, 1 - i * 0.1, 'b', 1900 - i * 180, 900, 1.6); return tone(a, 0, 0.12, 0.6, 240, 120); },
  shoji: () => { const a = buf(0.6); hiss(a, 0, 0.35, 1, 'b', 3400, 1100, 0.8); for (let i = 0; i < 7; i++) clack(a, 0.01 + rnd() * 0.24, 0.35 + rnd() * 0.3, 0.45 + rnd() * 0.3); return a; },
  pin: () => { const a = buf(0.3); modal(a, 0, [[640, 1, 0.16], [1010, 0.8, 0.12], [1720, 0.5, 0.07]]); return modal(a, 0.05, [[720, 0.4, 0.12], [1190, 0.3, 0.09]]); },
  daruma: () => { const a = buf(0.6); add(a, drum(130, 0.4, { slap: 0.9 })); for (let i = 0; i < 8; i++) hiss(a, rnd() * 0.25, 0.05, 0.6, 'b', 900 + rnd() * 1200, 700, 1.5); return a; },
  bigdrum: () => { const a = buf(1.2); add(a, drum(82, 1.1, { bend: 0.9, dr: 2.6, slap: 0.8 })); return tone(a, 0.03, 0.4, 0.4, 150, 520); },
  umbrella: () => { const a = buf(0.8); hiss(a, 0, 0.05, 1, 'l', 1600, 500); tone(a, 0, 0.08, 0.7, 300, 620); return hiss(a, 0.05, 0.7, 0.6, 'b', 900, 1900, 1.3, 's'); },
  tube: () => { const a = buf(0.7); hiss(a, 0, 0.7, 1, 'b', 260, 780, 5, 's'); hiss(a, 0, 0.7, 0.6, 'b', 780, 2300, 5, 's'); return a; },
  strike: () => { const a = buf(1.3); [0, 0.05, 0.09].forEach((t) => modal(a, t, [[640 + t * 900, 0.7, 0.14], [1010, 0.5, 0.1]])); [74, 79, 81, 86].forEach((m, i) => string(a, 0.18 + i * 0.07, m, 1, 0.8)); return add(a, drum(120, 0.6), 0.39, 0.8); },
  rule: () => { const a = buf(1.2);[[0, 1], [0.13, 0.75], [0.26, 1.12], [0.39, 0.66]].forEach(([t, f]) => clack(a, t, 0.8, f * 0.7)); tone(a, 0.52, 0.5, 0.6, 480, 700, 'd', [1, 0.4, 0.2], { vib: 0.09, rate: 9 }); return modal(a, 0.52, bellParts(440, 0.6), 0.4); },
  out: () => { const a = buf(1.6); add(a, drum(80, 0.9)); add(a, drum(66, 1), 0.26, 0.9); [74, 70, 69, 63, 62].forEach((m, i) => string(a, 0.1 + i * 0.14, m, 0.8, 0.7)); return hiss(a, 0.2, 1.2, 0.3, 'b', 700, 300, 1, 's'); },
  // abilities
  crane: function* () { const a = buf(1.5); voice(a, 0, 0.42, 1, 760, 880, [1250, 2500, 3900], [1500, 2800, 4100], { breath: 0.08, vib: 0.07, rate: 26, env: 'f' }); yield; voice(a, 0.36, 0.55, 0.9, 900, 700, [1500, 2700, 4000], [1200, 2300, 3800], { breath: 0.1, vib: 0.07, rate: 24 }); for (let i = 0; i < 4; i++) hiss(a, 0.2 + i * 0.27, 0.24, 0.8, 'b', 400, 1000, 1, 's'); return a; },
  fox: function* () { const a = buf(1.3); hiss(a, 0, 1.2, 0.8, 'b', 500, 1700, 1.1, 's'); yield; for (const t of [0, 0.17]) { voice(a, t, 0.13, 0.9, 620, 980, [900, 1900, 3000], [1300, 2400, 3300], { breath: 0.2, env: 'f' }); yield; } return tone(a, 0.2, 1, 0.3, 520, 1040, 's', [1, 0, 0.3], { vib: 0.04, rate: 11 }); },
  koi: () => { const a = buf(1.2); splashy(a, 0, 0.8, 0.9); [74, 79, 81, 86, 91].forEach((m, i) => string(a, 0.08 + i * 0.06, m, 0.7, 0.6)); return a; },
  dragon: function* () { const a = buf(1.9); voice(a, 0, 1.8, 1.2, 62, 48, [420, 900, 1900], [700, 1300, 2300], { breath: 0.45, jit: 0.08, vib: 0.12, rate: 31, env: 's', curve: 0.6 }); yield; hiss(a, 0.15, 1.7, 0.7, 'b', 500, 1900, 0.8, 's'); return drive(a, 2); },
  beetle: function* () { const a = buf(1.4); tone(a, 0, 1.3, 0.8, 142, 196, 'f', [1, 0.8, 0.6, 0.45, 0.3, 0.2, 0.12], { curve: 0.15, vib: 0.008, at: 0.05 }); yield; hiss(a, 0, 1.2, 0.12, 'b', 700, 900, 1, 's'); return add(a, drum(80, 0.7), 0, 0.8); },
  tanuki: () => { const a = buf(0.9); add(a, LIB.pon(), 0, 1); poof(a, 0.3, 0.9); return tone(a, 0.32, 0.35, 0.4, 500, 1100, 'd', [1, 0.3], { vib: 0.05, rate: 15 }); },
  // ---- one sound for each new thing, shaped so that what is coming is heard before it lands ----
  // the six earned drivers: the skill starting
  sk_daruma: () => { const a = buf(0.9); [0, 0.14].forEach((t, i) => modal(a, t, [[196 * (1 + i * 0.12), 1, 0.3], [391, 0.6, 0.18], [1240, 0.5, 0.06]])); tone(a, 0.28, 0.6, 0.7, 110, 220, 's', [1, 0.6, 0.35, 0.2], { vib: 0.1, rate: 7 }); return a; },
  sk_kappa: () => { const a = buf(0.9); for (let i = 0; i < 6; i++) drip(a, i * 0.055, 0.8, 320 + i * 90 + (i % 2) * 140); [[0.38, 79], [0.56, 74]].forEach(([t, m]) => tone(a, t, 0.22, 0.6, hz(m), hz(m - 0.4), 'f', [1, 0.3, 0.1], { at: 0.015 })); return a; },
  sk_cat: () => { const a = modal(buf(1.1), 0, bellParts(1319, 0.9), 0.6); for (let i = 0; i < 8; i++) modal(a, 0.12 + i * 0.075, [[2350 + i * 190, 0.5, 0.12], [3520 + i * 210, 0.3, 0.1]]); voice(a, 0.02, 0.22, 0.5, 520, 760, [900, 2100, 3100], [1300, 2500, 3300], { breath: 0.1, env: 'f' }); return a; },
  sk_rabbit: () => { const a = buf(0.6); tone(a, 0, 0.55, 0.9, 180, 720, 'd', [1, 0.4, 0.2], { vib: 0.18, rate: 22 }); return modal(a, 0, [[150, 0.8, 0.1], [520, 0.4, 0.06]]); },
  sk_kasa: () => { const a = buf(1.4); hiss(a, 0, 0.09, 1, 'l', 1800, 500); tone(a, 0.01, 0.1, 0.6, 260, 640); hiss(a, 0.15, 1.2, 0.9, 'l', 130, 420, 1.2, 's', 0.05); for (let i = 0; i < 30; i++) hiss(a, 0.4 + rnd() * 0.9, 0.012, 0.2 + rnd() * 0.3, 'b', 2600 + rnd() * 2600, 3200, 3); return a; },
  sk_tengu: () => { const a = buf(1.0); hiss(a, 0, 0.85, 1, 'b', 300, 2200, 2.2, 'r', 0.05); tone(a, 0, 0.8, 0.35, 220, 660, 'r', [1, 0.4, 0.2], { vib: 0.05, rate: 13 }); [0.0, 0.11].forEach((t) => clack(a, t, 0.7, 0.55)); return a; },
  // ... and what reaches somebody else
  offer: () => { const a = buf(0.8); [[0, 81], [0.2, 76]].forEach(([t, m]) => tone(a, t, 0.2, 0.8, hz(m), hz(m - 0.3), 'f', [1, 0.25, 0.1], { at: 0.012, vib: 0.02, rate: 9 })); drip(a, 0.46, 1, 420); drip(a, 0.55, 0.7, 610); return a; },
  dealt: () => { const a = buf(0.6); tone(a, 0, 0.22, 0.6, 500, 1100, 'f', [1, 0.3]); tone(a, 0.02, 0.22, 0.6, 1100, 500, 'f', [1, 0.3]); clack(a, 0.25, 0.8, 0.8); return drip(a, 0.33, 0.8, 380); },
  // 0.65 s: the rope whizzes round, faster and higher, and snaps taut
  rope: () => { const a = buf(0.75); const n = Math.round(0.65 * SR); let p = 0; for (let i = 0; i < n; i++) { const u = i / n; p += TAU * (7 + 16 * u) / SR; a[i] = nz() * (0.35 + 0.65 * Math.max(0, Math.sin(p)) ** 3) * (0.25 + 0.75 * u); } svf(a, 'b', 600, 2600, 3); tone(a, 0, 0.64, 0.25, 420, 1250, 'r'); return modal(a, 0.65, [[1319, 0.9, 0.08], [2637, 0.5, 0.05]]); },
  yank: () => { const a = buf(0.5); tone(a, 0, 0.45, 0.9, 900, 160, 'd', [1, 0.6, 0.4, 0.25], { vib: 0.09, rate: 31, curve: 0.5 }); return hiss(a, 0, 0.05, 0.8, 'h', 1800, 1800); },
  // 0.65 s of crackle that thickens, then the flash
  charge: () => { const a = buf(0.66); tone(a, 0, 0.64, 0.35, 300, 1900, 'r', [1, 0.5, 0.35, 0.2], { vib: 0.04, rate: 55 }); for (let i = 0; i < 34; i++) { const t = 0.63 * rnd() ** 0.55; hiss(a, t, 0.008, 0.25 + t, 'h', 2400 + rnd() * 2400, 2600); } return a; },
  zapped: () => { const a = buf(0.7); hiss(a, 0, 0.05, 1.2, 'h', 1500, 1500); for (let i = 0; i < 14; i++) hiss(a, rnd() * 0.3, 0.012, 0.7 * rnd(), 'h', 2500, 2500); tone(a, 0, 0.3, 0.5, 1900, 90, 'd', [1, 0.6, 0.4], { vib: 0.3, rate: 70 }); hiss(a, 0.03, 0.6, 0.8, 'l', 900, 90); return a; },
  raincloud: () => { const a = buf(1.7); hiss(a, 0, 1.6, 1, 'l', 190, 90, 1.4, 'd', 0.02); hiss(a, 0.18, 1.2, 0.5, 'l', 300, 120, 1.2, 's'); hiss(a, 0.3, 1.4, 0.3, 'h', 3400, 3000, 0.7, 's', 0.2); for (let i = 0; i < 26; i++) drip(a, 0.3 + rnd() * 1.3, 0.14, 900 + rnd() * 1200); return fadeEnd(a, 0.2); },
  // the rabbit: up on a spring, then a whistle that falls until she lands (airtime 0.9 s at the first height; played slower for higher hops)
  moonhop: () => { const a = buf(0.9); tone(a, 0, 0.2, 0.7, 170, 520, 'd', [1, 0.4, 0.2], { vib: 0.14, rate: 24 }); tone(a, 0.28, 0.6, 0.55, 1900, 620, 'r', [1, 0.18, 0.06], { at: 0.05 }); return a; },
  pound: () => { const a = buf(0.6); add(a, drum(104, 0.5, { slap: 1, sf: 500, bend: 0.8 })); hiss(a, 0.02, 0.2, 0.8, 'l', 800, 200); return clack(a, 0.01, 0.5, 0.5); },
  getup: () => { const a = buf(0.9); add(a, drum(98, 0.7, { dr: 2.4 })); tone(a, 0.05, 0.7, 0.6, 140, 560, 's', [1, 0.7, 0.5, 0.3]); hiss(a, 0.05, 0.8, 0.7, 'b', 500, 2800, 1, 's'); return a; },
  rebound: () => { const a = buf(0.45); modal(a, 0, [[392, 1, 0.16], [784, 0.7, 0.1], [1630, 0.5, 0.06]]); tone(a, 0.04, 0.3, 0.6, 500, 1700, 'd', [1, 0.3], { vib: 0.06, rate: 40 }); return a; },
  // 0.7 s: it was yours a moment ago and it is on its way back, louder and higher
  flyback: () => { const a = buf(0.75); tone(a, 0, 0.7, 0.8, 420, 1500, 'r', [1, 0.45, 0.25], { vib: 0.07, rate: 17 }); hiss(a, 0, 0.7, 0.6, 'b', 500, 2400, 2, 'r'); return a; },
  bigfan: () => { const a = buf(1.1); hiss(a, 0, 1.05, 1.2, 'l', 3200, 300, 0.9, 'd', 0.03); hiss(a, 0, 0.7, 0.6, 'b', 1100, 420, 3, 's'); [0, 0.05, 0.1].forEach((t) => clack(a, t, 0.5, 0.7)); return a; },
  // what the new skills and the bosses do to you
  hit_roll: () => { const a = buf(0.7); modal(a, 0, [[210, 1, 0.14], [335, 0.8, 0.1]]); for (let i = 0; i < 9; i++) modal(a, 0.04 + rnd() * 0.3, [[600 + rnd() * 700, 0.5, 0.09], [1500 + rnd() * 900, 0.3, 0.06]]); return add(a, drum(90, 0.45), 0, 0.7); },
  hit_gust: () => { const a = buf(0.8); hiss(a, 0, 0.75, 1.1, 'b', 2400, 350, 1.3, 'd', 0.02); tone(a, 0.05, 0.6, 0.4, 780, 1500, 's', [1, 0.2], { vib: 0.09, rate: 11 }); return add(a, drum(120, 0.3), 0, 0.5); },
  hit_swing: () => { const a = buf(0.8); add(a, drum(72, 0.7, { dr: 2.6, slap: 1 })); modal(a, 0, [[196, 0.8, 0.25], [391, 0.5, 0.15]]); return hiss(a, 0, 0.12, 0.8, 'b', 1500, 500, 1); },
  // the three bosses winding up: as long as their warning, and the blow falls where the sound does
  boss_daruma: () => { const a = buf(1.35), w = 1.05; tone(a, 0, w, 0.55, 74, 132, 'r', [1, 0.8, 0.6, 0.45, 0.3], { vib: 0.05, rate: 6 }); for (let t = 0, d = 0.2; t < w - 0.05; t += d, d *= 0.82) add(a, drum(150, 0.14, { slap: 0.5 }), t, 0.3 + 0.6 * t / w); hiss(a, w - 0.1, 0.35, 1, 'b', 400, 1800, 1.2, 's'); return add(a, drum(70, 0.3), w, 0.9); },
  boss_namazu: () => { const a = buf(1.3), w = 0.85; [0, 0.3].forEach((t) => add(a, drum(52, 0.5, { bend: 1, dr: 3 }), t, 1)); hiss(a, 0.35, 0.9, 0.9, 'l', 180, 2200, 1, 'r', 0.05); for (let i = 0; i < 14; i++) drip(a, w - 0.3 + rnd() * 0.45, 0.3, 200 + rnd() * 500); return fadeEnd(a, 0.15); },
  boss_tengu: () => { const a = buf(1.35), w = 0.95; hiss(a, 0, w, 0.8, 'b', 260, 1500, 4, 'r', 0.05); tone(a, 0.05, 0.3, 0.6, hz(93), hz(91), 'f', [1, 0.2], { vib: 0.04, rate: 14 }); tone(a, 0.42, 0.4, 0.7, hz(98), hz(95), 'f', [1, 0.2], { vib: 0.05, rate: 16 }); hiss(a, w, 0.4, 1.2, 'l', 2800, 400, 1, 'd', 0.02); return a; },
  // 3 s: the edge of the ring creaks, faster and faster, before it breaks off
  ringcrack: () => { const a = buf(3); for (let t = 0, d = 0.46; t < 2.9; t += d, d = Math.max(0.07, d * 0.84)) { const f = 0.8 + rnd() * 0.5, g = 0.45 + 0.55 * t / 3; modal(a, t, [[310 * f, g, 0.07], [705 * f, g * 0.7, 0.05], [1520 * f, g * 0.45, 0.03]]); hiss(a, t, 0.03, g * 0.7, 'b', 1400 * f, 900, 2); } [0, 1, 2].forEach((t) => add(a, drum(64, 0.45), t, 0.7)); return a; },
  muddle: () => { const a = buf(0.5); [[0, 76, 79], [0.12, 74, 81]].forEach(([t, m, n]) => tone(a, t, 0.2, 0.8, hz(m), hz(n), 'f', [1, 0.2, 0.15], { curve: 2.2, vib: 0.02, rate: 11 })); return a; },
  hiccup: () => { const a = voice(buf(0.25), 0, 0.09, 1, 210, 300, [500, 1100, 2400], [800, 1500, 2700], { env: 'f', breath: 0.1 }); return voice(a, 0.11, 0.1, 0.9, 340, 520, [900, 1800, 2800], [1100, 2300, 3100], { env: 'd', breath: 0.05 }); },
  // the road's own tricks
  cue_ice: () => { const a = buf(0.9); [98, 95, 93, 90].forEach((m, i) => ping(a, i * 0.09, m, 0.8 - i * 0.1, 0.4)); return hiss(a, 0, 0.8, 0.35, 'h', 5200, 3800, 0.8, 's'); },
  // the flags stir before the gust: a howl that swells for 1.4 s and is loudest when the push begins
  cue_wind: () => { const a = buf(1.9); hiss(a, 0, 1.9, 1, 'b', 360, 950, 6, 's', 0.1); hiss(a, 0.2, 1.7, 0.6, 'b', 700, 1700, 8, 's', 0.1); for (let i = 0; i < 9; i++) hiss(a, 0.1 + i * 0.11, 0.05, 0.35 + i * 0.05, 'b', 1200, 900, 1.4); return a; },
  cue_train: () => { const a = buf(1.9); for (let i = 0; i < 7; i++) { const t = i * 0.25; modal(a, t, [[i % 2 ? 932 : 1047, 1, 0.22], [i % 2 ? 2350 : 2640, 0.5, 0.12], [3900, 0.2, 0.06]]); } return a; },
  cue_horn: () => { const a = buf(1.2), h = [1, 0.8, 0.7, 0.5, 0.35, 0.25, 0.15]; tone(a, 0, 1.15, 0.7, 311, 305, 'f', h, { at: 0.04 }); tone(a, 0, 1.15, 0.6, 370, 362, 'f', h, { at: 0.05 }); tone(a, 0.02, 1.13, 0.4, 466, 455, 'f', [1, 0.5, 0.3], { at: 0.06 }); return a; },
  cue_cannon: () => { const a = buf(1.25); hiss(a, 0, 1.2, 0.45, 'h', 3200, 5200, 0.8, 'r', 0.02); for (let t = 0, d = 0.24; t < 1.15; t += d, d *= 0.84) add(a, drum(92 + t * 40, 0.18, { slap: 0.5 }), t, 0.35 + t * 0.5); return a; },
  cannonfire: () => { const a = buf(1.4); boom(a, 0, 1.2, 70, 0.9); tone(a, 0.08, 1.1, 0.5, 520, 1900, 's', [1, 0.15], { curve: 0.6 }); hiss(a, 0.05, 1.1, 0.6, 'b', 700, 3200, 1, 's'); return drive(a, 1.4); },
  trainhit: () => { const a = buf(1); boom(a, 0, 1, 90, 0.5); modal(a, 0, [[523, 0.8, 0.5], [1130, 0.6, 0.4], [1790, 0.5, 0.3], [2870, 0.35, 0.2]]); for (let i = 0; i < 10; i++) modal(a, 0.1 + rnd() * 0.5, [[900 + rnd() * 2000, 0.3, 0.1]]); return drive(a, 1.5); },
  cue_low: () => { const a = buf(1.5); [69, 74, 81, 86].forEach((m, i) => tone(a, i * 0.14, 0.9, 0.45, hz(m), hz(m + 2), 's', [1, 0, 0.12], { vib: 0.012, rate: 5, at: 0.1 })); return hiss(a, 0, 1.3, 0.2, 'b', 500, 2600, 2, 's', 0.2); },
  cue_heavy: () => { const a = buf(0.8); [86, 81, 74].forEach((m, i) => tone(a, i * 0.09, 0.4, 0.5, hz(m), hz(m - 3), 'd', [1, 0, 0.12])); return add(a, drum(90, 0.35), 0.3, 0.6); },
  cue_tide: () => { const a = buf(2.2); hiss(a, 0, 2.1, 1, 'l', 250, 1400, 0.9, 's', 0.15); hiss(a, 0.7, 1.4, 0.4, 'h', 2400, 2000, 0.8, 's', 0.2); for (let i = 0; i < 20; i++) drip(a, 0.4 + rnd() * 1.5, 0.18, 250 + rnd() * 700); return a; },
  cue_current: () => { const a = buf(0.9); hiss(a, 0, 0.85, 0.8, 'b', 700, 1500, 1.5, 's', 0.08); for (let i = 0; i < 10; i++) drip(a, 0.05 + i * 0.065, 0.45, 380 + i * 55); return a; },
  cue_dark: () => { const a = buf(1.4); tone(a, 0, 1.35, 0.7, 196, 98, 's', [1, 0.5, 0.35, 0.2], { curve: 0.6, vib: 0.03, rate: 4 }); hiss(a, 0, 1.3, 0.3, 'b', 1400, 300, 3, 's', 0.2); return a; },
  // the six horns
  horn_bell: () => { const a = buf(0.8); for (let i = 0; i < 7; i++) modal(a, i * 0.045, [[2150, 1, 0.12], [2890, 0.7, 0.1], [4900, 0.3, 0.06]], 0.6); return fadeEnd(modal(a, 0.3, bellParts(1070, 0.45), 0.5), 0.1); },
  horn_duck: () => { const a = buf(0.55); tone(a, 0, 0.16, 1, 620, 940, 'f', [1, 0.8, 0.6, 0.4, 0.3]); tone(a, 0.17, 0.3, 1, 900, 430, 'f', [1, 0.8, 0.6, 0.4, 0.3], { vib: 0.04, rate: 28 }); return hiss(a, 0, 0.45, 0.12, 'b', 2600, 1500, 1.5, 's'); },
  horn_shell: () => { const a = buf(1.3); tone(a, 0, 1.2, 1, 185, 222, 'f', [1, 0.7, 0.45, 0.3, 0.18], { curve: 0.25, vib: 0.012, rate: 5, at: 0.08 }); tone(a, 0.02, 1.18, 0.4, 279, 333, 'f', [1, 0.4, 0.2], { curve: 0.25, at: 0.12 }); hiss(a, 0, 1.2, 0.16, 'b', 700, 900, 1.4, 's'); return fadeEnd(a, 0.12); },
  horn_taiko: () => { const a = buf(0.8); add(a, drum(230, 0.22, { slap: 0.7, sf: 1400 }), 0, 0.8); add(a, drum(230, 0.22, { slap: 0.7, sf: 1400 }), 0.13, 0.6); add(a, drum(150, 0.45, { slap: 0.6, sf: 1000 }), 0.3, 1); return a; },
  horn_flute: () => { const a = buf(0.95), h = [1, 0.25, 0.12]; tone(a, 0, 0.17, 0.9, 784, 784, 'f', h); tone(a, 0.18, 0.17, 0.9, 988, 988, 'f', h); tone(a, 0.36, 0.55, 1, 1175, 1046, 'f', h, { curve: 2.5, vib: 0.035, rate: 8 }); return hiss(a, 0, 0.9, 0.12, 'b', 2400, 2000, 2, 's'); },
  horn_frog: () => { const a = buf(0.75); voice(a, 0, 0.26, 1, 105, 150, [500, 1200, 2300], [750, 1600, 2600], { env: 'f', rate: 32, vib: 0.14, breath: 0.08 }); voice(a, 0.33, 0.36, 1, 130, 92, [800, 1700, 2700], [420, 1000, 2200], { env: 'f', rate: 30, vib: 0.14, breath: 0.08 }); return a; },
  // menus
  move: () => ping(modal(buf(0.12), 0, [[980, 0.6, 0.05]]), 0, 86, 0.3, 0.08), ok: () => string(string(buf(0.5), 0, 74, 0.9, 0.35), 0.05, 81, 1, 0.45), back: () => string(string(buf(0.45), 0, 74, 0.9, 0.3), 0.05, 67, 0.9, 0.4),
  error: () => { const a = buf(0.3); [0, 0.11].forEach((t) => modal(a, t, [[210, 1, 0.1], [333, 0.7, 0.07], [226, 0.8, 0.1]])); return a; },
  start: () => { const a = buf(1.6); clack(a, 0, 0.7); clack(a, 0.12, 0.8); add(a, drum(85, 1), 0.26, 1); [74, 79, 81, 86].forEach((m, i) => string(a, 0.26 + i * 0.05, m, 0.8, 1)); return fadeEnd(a, 0.2); },
  star: () => { const a = buf(0.9); ping(a, 0, 86, 0.9, 0.7); ping(a, 0.06, 93, 0.6, 0.7); return string(a, 0, 74, 0.7, 0.6); },
  unlock: () => { const a = buf(1.8); [69, 74, 76, 81, 86, 88, 93].forEach((m, i) => { string(a, i * 0.07, m, 0.8, 1); ping(a, i * 0.07, m + 12, 0.15, 0.6); }); return fadeEnd(modal(a, 0.45, bellParts(880, 1.2), 0.4), 0.3); },
  // loops
  L_rattle: () => { const a = buf(1.3); for (let i = 0; i < 17; i++) modal(a, i * 0.064 + rnd() * 0.02, [[540 + rnd() * 260, 0.6, 0.05], [1250 + rnd() * 500, 0.35, 0.03]]); return seam(a, 0.15); },
  L_squeal: () => { const a = buf(1.4); for (let i = 0; i < a.length; i++) a[i] = nz(); const b = svf(a.slice(), 'b', 1500, 1500, 14); add(b, svf(a, 'b', 2250, 2250, 18), 0, 0.6); for (let i = 0; i < b.length; i++) b[i] *= 0.8 + 0.2 * Math.sin(TAU * 31 * i / SR); return seam(b, 0.2); },
  L_noise: () => { const a = buf(2.6); for (let i = 0; i < a.length; i++) a[i] = nz(); return seam(a, 0.2); },
  L_wheel: () => { const a = buf(1.6); let b = 0; for (let i = 0; i < a.length; i++) { b += (nz() - b) * 0.05; a[i] = b * 1.6; } for (let i = 0; i < 16; i++) modal(a, i * 0.0875 + (i % 2) * 0.012, [[170 + (i % 3) * 22, 0.5, 0.07], [395 + (i % 4) * 30, 0.35, 0.05], [820, 0.14, 0.03]]); return seam(a, 0.2); },
  L_scrape: () => { const a = buf(1.7), b = buf(1.7); for (let i = 0; i < a.length; i++) a[i] = nz(); add(b, svf(a.slice(), 'b', 1150, 1150, 5)); add(b, svf(a.slice(), 'b', 1730, 1730, 7), 0, 0.7); add(b, svf(a, 'b', 3100, 3100, 3), 0, 0.35); for (let i = 0; i < b.length; i++) b[i] *= 0.75 + 0.25 * Math.sin(TAU * 40 * i / SR); return seam(b, 0.2); },
  L_water: function* () { const a = buf(2.3); for (let i = 0; i < a.length; i++) a[i] = nz() * 0.6; svf(a, 'b', 1250, 1250, 0.6); yield; for (let i = 0; i < 60; i++) drip(a, rnd() * 2.2, 0.12 + rnd() * 0.16, 300 + rnd() * 900); return seam(a, 0.3); },
  L_roar: () => { const a = buf(1.75); let p = 0, b = 0; for (let i = 0; i < a.length; i++) { p += 80 / SR; p -= Math.floor(p); b += (nz() - b) * 0.25; a[i] = (p * 2 - 1) * 0.35 + b * (1 + 0.4 * Math.sin(TAU * 20 * i / SR)); } svf(a, 'l', 1500, 1500, 0.8); return seam(a, 0.25); },
  C_crane: () => { const a = buf(1.2); [0, 0.4, 0.8].forEach((t) => { hiss(a, t, 0.28, 1, 'b', 380, 950, 1, 's'); hiss(a, t + 0.24, 0.12, 0.45, 'b', 1400, 700, 1, 's'); }); return a; },
  C_fox: () => { const a = buf(0.96); [0, 0.32, 0.64].forEach((t) => [0, 0.07, 0.15].forEach((q, i) => { tone(a, t + q, 0.06, 0.9 - i * 0.15, 210 + i * 40, 110); hiss(a, t + q, 0.03, 0.4, 'b', 1300, 800); })); return a; },
  C_koi: () => { const a = buf(1.4); [0, 0.7].forEach((t, k) => { hiss(a, t, 0.6, 0.9, 'b', 500 + k * 90, 1100, 1.6, 's'); for (let i = 0; i < 5; i++) drip(a, t + 0.05 + rnd() * 0.5, 0.25, 350 + rnd() * 500); }); return a; },
  C_dragon: function* () { const a = buf(2.2), b = buf(2.2); let p = 0; for (let i = 0; i < a.length; i++) { p += 55 * (1 + 0.06 * Math.sin(TAU * i / SR)) / SR; p -= Math.floor(p); a[i] = (p * 2 - 1) * (0.6 + 0.4 * Math.sin(TAU * 25 * i / SR)) + nz() * 0.4; } yield; add(b, svf(a.slice(), 'b', 330, 330, 2)); yield; add(b, svf(a, 'b', 760, 760, 3), 0, 0.5); for (let i = 0; i < b.length; i++) b[i] *= 0.65 + 0.35 * Math.sin(TAU * i / SR); return seam(b, 0.2); },
  C_beetle: () => { const a = buf(2); for (let i = 0; i < a.length; i++) { const t = i / SR, p = 118 * t + 0.056 * Math.sin(TAU * 7 * t); a[i] = ((p % 1) * 2 - 1) * (0.75 + 0.25 * Math.sin(TAU * 14 * t)); } return svf(a, 'b', 620, 620, 0.7).slice(SR); },
  C_tanuki: () => { const a = buf(1.2); [0, 0.3, 0.45, 0.6, 0.9].forEach((t, i) => tone(a, t, 0.14, i === 0 || i === 3 ? 1 : 0.6, i % 2 ? 250 : 200, 115, 'd', [1, 0.4])); return a; },
};
for (const m of KOTO) LIB['koto' + m] = () => { const f = hz(m), a = pluck(f, 1.7, { t60: mix(2.6, 1.3, (m - 48) / 35), damp: 0.22, soft: 6500, pick: 0.09 }); hiss(a, 0, 0.012, 0.35, 'h', 2600, 2600); add(a, svf(a.slice(), 'b', 420, 420, 2), 0, 0.5); return fadeEnd(a, 0.25); };
// Build order: menus first, then the race.
const ORDER = ['L_noise', 'move', 'ok', 'back', 'start', 'error', ...KOTO.map((m) => 'koto' + m), 'odaiko', 'chu', 'kane', 'ka', 'clap', 'count', 'gong', 'cheer', 'L_wheel', 'L_scrape', 'L_roar', 'L_water', 'L_squeal', 'L_rattle'];
for (const k in LIB) if (!ORDER.includes(k)) ORDER.push(k);

/* ---------- one-shot mapping ---------- */
// type -> list of [sound, gain, rate, delay]; functions may look at the event.
const HITS = {
  frog: [['mochi', 1.15], ['odaiko', 0.8]], blast: [['spin', 0.5], ['odaiko', 0.8]], wave: [['splash', 0.9], ['spin', 0.35]], bell: [['clank', 0.4, 0.6]], daruma: [['daruma', 0.9], ['spin', 0.4]], breath: [['breath', 1.1], ['spin', 0.35]],
  ram: [['clank', 0.6], ['odaiko', 0.6]], haunt: [['confuse', 0.6, 1.3], ['bell', 0.3, 1.6]], stomp: [['bigdrum', 0.8], ['daruma', 0.5]], sweep: [['splash', 0.9], ['wave', 0.4]], toast: [['breath', 0.6, 1.2]], grab: [['clank', 0.6, 0.7], ['mochi', 0.5]], ball: [['drop', 0.6], ['bump', 0.8, 1.3]], mochi: [['mochi', 1.15]], rice: [['rice', 0.8]], whirl: [['whirl', 0.65]], confuse: [['confuse', 0.8]], slick: [['slick', 0.7]], sumo: [['bump', 0.6, 0.8]],
  roll: [['hit_roll', 0.8]], gust: [['hit_gust', 0.8]], squall: [['hit_gust', 0.8, 0.85]], swing: [['hit_swing', 0.85]], flatten: [['splash', 0.9, 0.75], ['hit_swing', 0.6, 0.8]], zap: [['zapped', 0.8]], rebound: [['rebound', 0.8, 0.8], ['hit_roll', 0.6]], parcel: [['explode', 0.6]],
};
const USES = { temari: [['drop', 0.6, 1.3], ['jump', 0.4, 1.2, 0.08]], rocket: [['rocket', 0.6]], gong: [['bell', 0.9], ['gong', 0.4, 1.4]], kite: [['whistle', 0.4, 1.3], ['sling', 0.6, 0.9, 0.1]], triple: [['rocket', 0.5], ['rocket', 0.38, 1.1, 0.2], ['rocket', 0.32, 1.22, 0.4]], turbo: [['fox', 0.35, 1.3]], shield: [['shield', 0.7]], mochi: [['mochi', 0.75, 1.3]], wave: [['wave', 0.75]] };
const SMASH = { daruma: [['daruma', 0.8]], jar: [['jar', 0.8]], daikon: [['daikon', 1.2]], sumo: [['bigdrum', 0.6], ['poof', 0.5]], shoji: [['shoji', 0.9]], pin: [['pin', 1.2]] };
export const EV = {
  honk: (e) => [['horn_' + (e.horn || 'bell'), 0.75]],
  // The press was refused: two dull low knocks.
  deny: [['dull', 0.6, 0.7], ['dull', 0.45, 0.55, 0.09]], ki: (e) => (num(e.n) >= 0.1 && !KI_QUIET.has(e.why) ? [['tick', 0.35, 1.3], ['tick', 0.3, 1.7, 0.05]] : []), near: [['sling', 0.5, 1.5], ['tick', 0.3, 2, 0.06]],
  beep: [['tick', 0.7, 1.5]], landed: [['koto63', 0.7], ['koto68', 0.6, 1, 0.02], ['koto73', 0.6, 1, 0.04]], pass: [['koto68', 0.4, 1.2], ['koto73', 0.4, 1.2, 0.07]], passed: [['koto68', 0.35, 0.9], ['koto63', 0.35, 0.9, 0.08]],
  skill2: [['poof', 0.5, 1.3], ['bigdrum', 0.5]], skillend: [['cooled', 0.4, 1.2]], dive: [['whistle', 0.55, 1.4], ['drop', 0.4]], slam: [['bigdrum', 0.9], ['explode', 0.45, 0.8]], stolen: [['confuse', 0.6, 1.4], ['giftready', 0.5, 0.7, 0.1]],
  wavehit: [['splash', 0.9, 0.85]], breath: [['breath', 1.1], ['explode', 0.3, 0.7]], leaf: [['flute', 0.55, 1.2]], catch: [['driftpink', 0.6, 1.2]], drifttick: [['tick', 0.45, 0.9], ['tick', 0.5, 1.15, 0.045], ['tick', 0.55, 1.45, 0.09]], kiout: [['cooled', 0.5, 1.5]], over: [['driftpink', 0.4, 1.4]],
  toss: [['jump', 0.7, 0.8]], flungland: [['land', 0.6], ['pin', 0.5]], stone: [['clank', 0.7, 0.6]], hook: [['sling', 0.6, 0.8]], hookoff: (e) => (e.why === 'cut' ? [['clank', 0.6, 1.4]] : [['sling', 0.4, 1.3]]),
  count: (e) => [['count', 1.4, 1 + (3 - num(e.n, 3)) * 0.06]], go: [['gong', 1.25], ['clap', 0.8, 1.1], ['yo', 0.35, 1, 0.05], ['cheer', 0.55, 1, 0.1]],
  rocketstart: [['turbo', 0.6, 1.15], ['driftgold', 0.45]], stall: [['stall', 1.1]], turbo: (e, me) => { const t = boostTier(e.kind), g = TIER_GAIN[t - 1]; return [['turbo', me ? g : g * 0.6, 1.14 - t * 0.07], ...(t === 3 && me ? [['odaiko', 0.4]] : []), ...(e.kind === 'door' ? [['driftpink', 0.5]] : [])]; },
  frogcroak: [['croak', 0.7]], frogslam: [['bigdrum', 0.55], ['land', 0.25]], froghop: [['jump', 0.6]], frogride: [['jump', 0.6], ['mochi', 0.6, 1.2]],
  kettlewhistle: [['whistle', 0.5]], kettlepop: [['lantern', 0.6], ['turbo', 0.25]], kettleclunk: [['clank', 0.9, 0.8]], whale: [['splash', 0.5], ['wave', 0.4]], whalesnore: [['snore', 0.35]],
  kappa: [['splash', 0.5]], kappaswap: [['giftready', 0.8], ['splash', 0.6]], route: [['flute', 0.45]], rejoin: [['clap', 0.3, 0.8]],
  ready: [['ready', 0.6]], shrug: [['clank', 0.95]], shieldpop: [['shieldpop', 1.05]], spill: [['spill', 0.6]], hit: (e) => HITS[e.kind] || [['bump', 0.8]], gift: [['roll', 0.4]], giftready: [['giftready', 0.95]],
  trick: [['trick', 0.6]], drift: [['drift', 0.6]], driftfail: (e) => [['driftfail', e.over ? 1.1 : 0.85]], driftpink: [['driftpink', 0.75]], driftgold: [['driftgold', 0.85]],
  cooled: [['cooled', 0.65]], boost: [['boost', 0.8]], overheat: [['overheat', 1.1]], wall: (e) => [['wall', mix(0.5, 1.2, sat(num(e.f, 8) / 20))]], jump: [['jump', 0.5]],
  land: (e) => [['land', mix(0.25, 0.6, sat(num(e.v, 8) / 24))], ...(e.flood ? [['splash', 0.55]] : [])], fall: [['fall', 0.45]], rescue: [['rescue', 0.55]], lap: [['lap', 0.8], ['cheer', 0.3, 1.05, 0.15]],
  finish: (e, me) => (me ? [['gong', 0.7], ['fanfare', 0.9, 1, 0.12], ['cheer', num(e.place, 1) <= 3 ? 0.8 : 0.4, 1, 0.2]] : [['clap', 0.4]]), bump: (e) => [['bump', mix(0.5, 1.2, sat(num(e.f, 6) / 16))]],
  bossattack: (e) => [[e.kind === 'namazu' ? 'boss_namazu' : e.kind === 'tengu' ? 'boss_tengu' : 'boss_daruma', 0.8]], mask: [['clank', 0.6, 1.4], ['driftpink', 0.55, 1.2, 0.08]], bossangry: [['gong', 0.7, 1.3]], bossbeat: [['fanfare', 0.5], ['boing', 0.6, 0.5, 0.2]], bosspop: [['box', 0.7, 1.4]],
  shove: [['lunge', 0.55]], // the boing is higher the softer the bump, and climbs a third with every link of a chain
  bumped: (e) => [['boing', mix(0.55, 0.8, sat(num(e.power, 1) - 0.4)), (1.3 - 0.25 * Math.min(2, num(e.power, 1))) * 2 ** ((Math.min(5, num(e.n, 1)) - 1) / 3)], ['bump', 0.4]],
  clash: [['boing', 0.7, 0.8], ['boing', 0.6, 1.2, 0.05], ['clank', 0.6, 1.3]], parry: [['clank', 0.8, 1.2], ['boing', 0.4, 1.5]],
  // Confuse and Conquer: a wobble that climbs with each mark, a little march for a new follower
  muddle: (e) => [['muddle', 0.7, 2 ** ((Math.min(3, num(e.n, 1)) - 1) / 4)]], conquered: (e) => (e.chain ? [['koto73', 0.4, 1.1]] : [['flute', 0.6, 0.85], ['koto63', 0.6, 1, 0.05], ['koto68', 0.6, 1, 0.16], ['koto73', 0.7, 1, 0.27], ['pon', 0.6, 1, 0.38]]),
  freed: [['poof', 0.45, 1.3], ['ready', 0.4, 1.4, 0.06]], grandmuddle: [['gong', 1], ['fanfare', 0.9, 0.9, 0.15], ['cheer', 0.8, 1.1, 0.3], ['horn_duck', 0.6, 1, 0.5], ['horn_frog', 0.6, 1, 0.65]], ricedouble: [['gong', 0.9, 1.3], ['odaiko', 0.6]],
  pinball: [['kane', 0.45, 1.3], ['wall', 0.6, 1.2]], ringout: [['whistle', 0.5, 0.8], ['boing', 0.6, 0.6], ['driftpink', 0.45, 1.3, 0.1]],
  draftfull: [['draft', 0.7]], sling: [['sling', 0.85]], explode: (e) => [[e.kind === 'lantern' ? 'lantern' : 'explode', 1.5]], pad: [['pad', 0.6]], box: [['box', 0.8]], gong: [['bell', 0.85]],
  smash: (e) => SMASH[e.kind] || [['pin', 1]], drum: [['bigdrum', 0.85]], umbrella: [['umbrella', 0.6]], sumo: [['sumo', 0.95]], tube: [['tube', 0.8]], strike: [['strike', 0.9]],
  use: (e) => USES[e.gift] || [['jump', 0.5]], ability: (e) => (ABILITY[e.r?.char?.id] ? [ABILITY[e.r.char.id]] : [[EVCHAR.has(e.r?.char?.id) ? e.r.char.id : 'ready', e.r?.char?.id === 'tanuki' ? 1 : 0.66]]), swapped: [['poof', 0.7], ['confuse', 0.4, 1.2, 0.05]], leap: [['drop', 0.9]], splash: [['splash', 0.75]], shoved: [['splash', 0.45, 1.3]],
  ringwarn: [['ringcrack', 0.8], ['warn', 0.5]], ringbreak: [['explode', 0.35, 0.75], ['pin', 0.9, 0.7], ['splash', 0.6, 0.7, 0.25]], lantern: [['splash', 0.9, 0.9], ['bigdrum', 0.45, 1, 0.1]],
  parcel: (e) => (e.from < 0 ? [['whistle', 0.6, 0.7], ['flute', 0.4, 0.8, 0.2]] : [['boing', 0.5, 1.5], ['tick', 0.5, 1.2, 0.06]]), parceltick: (e) => [['tick', 0.9, 1 + (5 - num(e.left, 5)) * 0.12], ['clank', 0.25, 1.6]], parcelbang: [['explode', 1, 0.9], ['bigdrum', 0.7]],
  fate: [['gong', 0.6, 1.2], ['flute', 0.5, 1, 0.15]], fatepick: [['strike', 0.6], ['driftpink', 0.5, 1.1, 0.1]], hiccup: [['hiccup', 0.5]],
  warn: [['warn', 0.6]], splat: [['mochi', 0.5, 0.8]], wavebreak: [['splash', 0.7, 0.75]], rule: [['rule', 1.2]], out: [['out', 0.7]], up: [['koto68', 0.3], ['koto73', 0.3, 1, 0.07]], down: [['koto68', 0.3], ['koto63', 0.3, 1, 0.08]], skyboom: [['explode', 0.3, 0.8], ['spill', 0.06, 1.3, 0.15]], done: [['cheer', 0.35, 0.95]],
};
// the six earned drivers
const HOP_AIR = [12.5, 14.5, 16, 17].map((vh) => 2 * vh / 28); // seconds in the air at each height (skills2.js, gravity 28)
Object.assign(EV, {
  offer: [['offer', 0.75]], dealt: [['dealt', 0.75]], cloud: [['raincloud', 0.75]], charge: [['charge', 0.8]],
  rope: [['rope', 0.8]], yanked: [['yank', 0.75]], getup: [['getup', 0.75]], bounceback: [['rebound', 0.8]], flyback: [['flyback', 0.8]],
  hop: (e) => [['moonhop', 0.7, 0.9 / HOP_AIR[Math.min(3, num(e.n))]]], pound: (e) => [['pound', 0.8, 1 + 0.07 * num(e.n)], ...(e.perfect ? [['driftpink', 0.5, 1.3, 0.05]] : [])], fan: [['bigfan', 0.8]],
  // the road's tricks (src/roadcues.js tells the driver ahead of time) and the two things that happen on them
  cue_ice: [['cue_ice', 0.65]], cue_wind: [['cue_wind', 0.8]], cue_train: [['cue_train', 0.75]], cue_horn: [['cue_horn', 0.8]], cue_cannon: [['cue_cannon', 0.75]], cue_low: [['cue_low', 0.65]], cue_heavy: [['cue_heavy', 0.55]], cue_tide: [['cue_tide', 0.7]], cue_current: (e) => [['cue_current', 0.65, e.v < 0 ? 0.62 : 1.15]], cue_dark: [['cue_dark', 0.6]],
  cannon: [['cannonfire', 0.8]], trainhit: [['trainhit', 0.8]],
});
const ABILITY = { daruma: ['sk_daruma', 0.8], kappa: ['sk_kappa', 0.75], cat: ['sk_cat', 0.7], rabbit: ['sk_rabbit', 0.8], kasa: ['sk_kasa', 0.8], tengu: ['sk_tengu', 0.8] };
const KI_QUIET = new Set(['pink', 'gold', 'sling', 'near', 'trick', 'hit', 'pass', 'coin', 'draft', 'over', 'haunt', 'smash', 'sumo', 'catch', 'bump', 'steal', 'conquer', 'gang', 'sorry']); // these have a sound of their own
const EVCHAR = new Set(['crane', 'fox', 'koi', 'dragon', 'beetle', 'tanuki']);
const GLOBAL = new Set(['count', 'go', 'rule', 'done', 'out', 'skyboom', 'ringwarn', 'ringbreak', 'parcel', 'parcelbang', 'fate', 'fatepick', 'hiccup', 'ricedouble', 'grandmuddle']); // heard everywhere
const MINE = new Set(['ready', 'gift', 'giftready', 'cooled', 'coin', 'up', 'down', 'lap', 'warn', 'draftfull', 'rescue', 'strike', 'stall', 'driftfail', 'drift', 'jump', 'wall', 'boost', 'route', 'rejoin', 'deny', 'ki', 'near', 'pass', 'passed', 'beep', 'landed', 'stolen', 'catch', 'drifttick', 'kiout', 'over']); // private to the driver
const BIG = { explode: 0.6, go: 0.55, finish: 0.35, gong: 0.6, drum: 0.7, rule: 0.6, ability: 0.6, driftgold: 0.75, hit: 0.65, out: 0.6, overheat: 0.7, warn: 0.7, bossattack: 0.6, flyback: 0.65, charge: 0.65, rope: 0.65, cue_train: 0.65, cue_horn: 0.6, cue_wind: 0.7, ringwarn: 0.65 }; // music ducks to this
export const SILENT = new Set(['ends', 'danger', 'grudge', 'leafoff', 'gifthit', 'bosshit', 'bossdodge', 'tithe']); // nothing to hear: 'coin' is played by event() itself
const LOUD = new Set(['hit', 'explode', 'go', 'gong', 'finish']); // only hits and the gong may be louder than the gold ping
const PING = 0.8, VARIANTS = new Set(['land', 'bump', 'turbo', 'boing']), RIVER = 3, SPINE = 5; // where each road's playlist starts (C and K)
const UIMAP = { move: 0.6, ok: 0.65, back: 0.6, error: 0.9, start: 0.8, unlock: 0.7, star: 0.75 };
const MAXV = 20;

const STATES = new Set(['title', 'load', 'race', 'final', 'results', 'story', 'garage']), MUSIC_GAIN = 1.52;

/* ---------- which piece plays where (the one place this is chosen; test/audio-events.mjs checks it) ---------- */
// Race pieces: eight (festival), river (flowing), spine (fierce) and one theme for each new cup: soup, seasons, big,
// dark, nowhere. Every cup plays its own theme on at least two of its roads; neighbours in a cup never share a piece.
export const ROAD_MUSIC = {
  // Where We Started
  eight: 'eight', river: 'river', spine: 'spine',
  // Soup to Start
  noodle: 'soup', bath: 'eight', bamboo: 'soup', kites: 'river',
  // Wrong Season
  glass: 'seasons', monkey: 'river', maple: 'seasons', petals: 'eight',
  // Things Too Big
  teahouse: 'big', whale: 'river', drums: 'spine', greatwave: 'big',
  // After Dark
  lanterns: 'dark', foxwed: 'river', castle: 'dark', fireworks: 'eight',
  // Nowhere in Particular
  volcano: 'spine', moon: 'nowhere', ghost: 'dark', palace: 'nowhere',
};
// A mode that is a different game brings its own piece on every road. Race, Time Trial, Coin Rush and Knockout are the
// road's own. Total Confusion cannot decide on its key either; Confuse and Conquer is a march of new followers.
export const MODE_MUSIC = { ring: 'ring', confusion: 'nowhere', conquer: 'soup' };
export const BOSS_MUSIC = 'boss'; // all three bosses, and the last race with all of them
// Everything that is not a race. Loading keeps what already plays and falls back to the menu piece.
export const SCREEN_MUSIC = { first: 'title', menu: 'menu', load: 'menu', story: 'story', garage: 'garage', countdown: 'count', lastLap: 'final', won: 'victory', lost: 'defeat' };
/** The piece a race plays: boss first, then the mode, then the road. A road not in the table uses what its layout asks for. */
export function raceMusic({ track, mode, boss } = {}) {
  return boss ? BOSS_MUSIC : MODE_MUSIC[mode] || ROAD_MUSIC[track] || LAYOUTS[track]?.music || 'eight';
}

export class GameAudio {
  constructor(opts = {}) {
    this.ctx = null; this.lib = Object.create(null); this.state = 'off'; this.vol = { master: 0.8, music: 0.7, sfx: 0.9 }; this.voices = []; this.last = Object.create(null);
    this.streak = 0; this.streakT = -9; this.place = 1; this.offline = !!opts.offline; this.todo = [...ORDER]; this.alt = {}; this.mo = {}; this.mu = null; this.going = false; this.raced = false; this.rank = 3; this.airT = 0; this.rivalT = 0;
    const w = typeof window === 'undefined' ? globalThis : window; this.AC = w.AudioContext || w.webkitAudioContext || null;
    if (opts.ctx) { this.ctx = opts.ctx; this.setup(); } else if (this.AC) { this.pump(); this.mu = new Music(null); this.mu.prepare(['title', 'count']); } // both work while the player looks at the title
  }
  /* buffers: a few milliseconds of work at a time */
  make(name, sliced = false) {
    if (this.lib[name] || !LIB[name]) return this.lib[name];
    let a = this.part?.name === name ? this.part.g : LIB[name](); this.part = null; // long recipes are generators, sliced when built in the background
    if (a.next) { let q = a.next(); while (!q.done) { if (sliced) { this.part = { name, g: a }; return null; } q = a.next(); } a = q.value; }
    const t = name[1] === '_' ? 0.2 : name === 'sho' ? 0.16 : 0.22; if (!name.startsWith('L_noise')) level(a, t);
    const b = new AudioBuffer({ length: a.length, sampleRate: SR, numberOfChannels: 1 }); b.copyToChannel(a, 0); return (this.lib[name] = b);
  }
  pump() {
    if (this.offline) { while (this.todo.length) this.make(this.todo.shift()); return; }
    setTimeout(() => { const t = performance.now(); while (this.todo.length && performance.now() - t < 8) { try { this.make(this.todo[0], true); } catch { this.part = null; } if (!this.part) this.todo.shift(); } if (this.todo.length) this.pump(); }, 6);
  }
  get ready() { return !this.todo.length; }
  live() { return !!this.ctx && !!this.bus && (this.offline || this.ctx.state === 'running'); }

  unlock() {
    try {
      if (!this.ctx) { if (!this.AC) return; this.ctx = new this.AC({ latencyHint: 'interactive' }); this.setup(); }
      if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume()?.catch?.(() => {});
      if (!this.poked) { this.poked = true; const s = this.ctx.createBufferSource(); s.buffer = this.ctx.createBuffer(1, 64, SR); s.connect(this.ctx.destination); s.start(); }
    } catch { /* stay silent */ }
  }
  suspend() { try { this.ctx?.suspend()?.catch?.(() => {}); } catch { /* fine */ } }
  resume() { try { if (this.poked) this.ctx?.resume()?.catch?.(() => {}); } catch { /* fine */ } }

  setup() {
    const c = this.ctx, G = (v = 1, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const F = (type, f, q, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
    const comp = (th, kn, ra, at, re) => { const d = c.createDynamicsCompressor(); d.threshold.value = th; d.knee.value = kn; d.ratio.value = ra; d.attack.value = at; d.release.value = re; return d; };
    // master: glue compressor -> limiter -> soft ceiling -> volume
    const out = G(1, c.destination), shape = c.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i <= 2048; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.56 ? a : 0.56 + 0.14 * Math.tanh((a - 0.56) / 0.14)); }
    shape.curve = curve; shape.connect(out); const pre = G(0.68, shape), lim = comp(-5, 2, 20, 0.002, 0.09), glue = comp(-16, 10, 3, 0.006, 0.2); lim.connect(G(0.72, pre)); glue.connect(G(0.5, lim)); const sum = G(0.8, glue); // the gains undo the compressors' built-in make-up
    const conv = c.createConvolver(); conv.normalize = true; conv.connect(G(1, sum)); const rev = F('highpass', 260, 0.5, conv);
    const music = G(1, sum), mus = G(MUSIC_GAIN, music), sfx = G(1, sum), ui = G(1, sfx), loops = G(0, sfx), sWet = G(0.14, rev);
    sfx.connect(sWet); this.mu?.attach(c, mus);
    // a short slap-back for the cave, shut unless you are in it; one panner for the rival's voice
    const echo = G(0), dl = c.createDelay(0.5), fb = G(0.36, dl), tone_ = F('lowpass', 2600, 0.5, fb); dl.delayTime.value = 0.135; sfx.connect(echo); echo.connect(dl); dl.connect(tone_); dl.connect(sum);
    const pan = c.createStereoPanner ? c.createStereoPanner() : null; pan?.connect(loops);
    this.bus = { out, sum, music, mus, sfx, ui, loops, echo, pan };
    this.applyVol(0);
    const ir = () => { const n = Math.round(c.sampleRate * 1.5), b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; l += (nz() - l) * mix(0.75, 0.16, sat(t / 1.1)); d[i] = t < 0.012 ? 0 : l * Math.exp(-4.6 * t); } } conv.buffer = b; };
    if (this.offline) { this.pump(); ir(); } else { setTimeout(() => { try { ir(); } catch { /* dry */ } }, 60); this.timer = setInterval(() => this.tick(), 40); }
  }
  volumes({ master, music, sfx } = {}) { const v = this.vol; v.master = sat(num(master, v.master)); v.music = sat(num(music, v.music)); v.sfx = sat(num(sfx, v.sfx)); this.applyVol(0.03); }
  // Sliders follow a loudness-like curve; the mix is balanced at the default options (0.8 / 0.7 / 0.9).
  applyVol(tc) { if (!this.bus) return; const b = this.bus, v = this.vol; for (const [p, x, ref] of [[b.out.gain, v.master, 1], [b.music.gain, v.music, 0.7], [b.sfx.gain, v.sfx, 0.9]]) { const g = (x / ref) ** 1.6; if (tc) this.to(p, g, tc); else p.value = g; } }
  to(p, v, tc) { if (Math.abs((p._v ?? 1e9) - v) < 1e-3 * (Math.abs(v) + 0.01)) return; p._v = v; p.setTargetAtTime(v, this.ctx.currentTime, tc); }

  /* ---------- music ---------- */
  // state: 'title' | 'load' | 'race' | 'final' | 'results' | 'story' | 'garage' | 'off'. road = { track, print, mode, boss }.
  // The pieces themselves live in src/music.
  music(state, road) {
    if (road) this.mo = { track: road.track, print: road.print, mode: road.mode, boss: road.boss };
    if (!STATES.has(state)) state = 'off'; if (state === this.state) return;
    const was = this.state, M = this.mu; this.state = state; this.streak = 0; this.res = 0; if (!M) return;
    const run = state === 'race' || state === 'final', print = this.mo.print; M.calm = state === 'load' || (run && this.going); // the renderer holds back while the road is built and while the race runs, and hurries during the flight and the lights
    const bridge = run && was === 'load' && !!M.cur; this.bridge = bridge || (state === 'load' && !!M.cur); M.set({ final: state === 'final', cut: this.bridge ? 1500 : 0, air: false });
    if (state === 'final' && was === 'race' && this.going) { M.play(this.finale(), { print, at: 'bar', fade: 0.3, urgent: true }); return; } // on the next bar line
    this.going = this.counted = false;
    if (state === 'load') { // what plays goes on behind the loading card and the flight over the road, until the lights
      M.forget(); const on = M.cur && !M.cur.once; if (on) M.linger(0.6); else M.stop(0.4);
      M.prepare([...this.needed(), SCREEN_MUSIC.load], { print });
      if (!on) { this.bridge = true; M.play(SCREEN_MUSIC.load, { flat: true, gain: 0.6, fade: 0.4, bye: true }); } // nothing to carry over (a restart, or the win fanfare has ended): the menu piece fills the wait
      return;
    }
    if (!bridge) M.stop(state === 'results' ? 0.5 : 0.3);
    if (state === 'title') { const id = this.raced ? SCREEN_MUSIC.menu : SCREEN_MUSIC.first; M.prepare([id, SCREEN_MUSIC.countdown, SCREEN_MUSIC.menu]); M.play(id, { at: this.raced ? 0.35 : 'now', flat: true }); }
    else if (run) { this.raced = true; this.rank = 3; const id = this.road(); M.prepare([...this.needed(), SCREEN_MUSIC.won, SCREEN_MUSIC.lost, SCREEN_MUSIC.menu], { print }); if (state === 'final') this.go(); else M.play('count', { at: 'cue', from: 0.96, flat: true, side: true, gain: 0.85 }); }
    else if (state === 'story' || state === 'garage') { M.prepare([state, 'menu']); M.play(state, { flat: true }); }
    else if (state === 'results') { M.prepare(['victory', 'defeat', 'menu']); this.res = this.clock() + 0.5; } // the finish flourish comes first
  }
  clock() { return this.ctx ? this.ctx.currentTime : 0; }
  road() { return raceMusic(this.mo); }
  finale() { return this.mo.boss || this.mo.mode === 'ring' ? this.road() : SCREEN_MUSIC.lastLap; } // boss and ring keep their theme to the end
  // A race is coming (a story scene, the driver screen): render its pieces now, behind what already plays.
  ahead(next) {
    const M = this.mu; if (!M || this.state === 'load' || this.state === 'race' || this.state === 'final' || this.state === 'results') return;
    const now = this.state === 'story' || this.state === 'garage' ? this.state : this.raced ? SCREEN_MUSIC.menu : SCREEN_MUSIC.first, road = raceMusic({ track: next.track ?? next.road, mode: next.mode, boss: next.boss });
    M.prepare([now, SCREEN_MUSIC.countdown, road, 'lift@' + road, SCREEN_MUSIC.menu], { print: next.print });
  }
  // What a race will need, most urgent first.
  needed() { return [SCREEN_MUSIC.countdown, this.road(), 'lift@' + this.road(), this.finale()]; }
  // The countdown piece runs with the starting lights (n = 3, 2, 1); its last hit rings over the first bar of the road.
  count(n) { const M = this.mu; if (!M || this.going || this.counted) return; this.counted = true; this.bridge = false; M.leave(0.35); M.set({ cut: 0 }); if (n === 3) M.fire(true); this.cue('cue'); }
  cue(at) { this.mu.play(this.state === 'final' ? this.finale() : this.road(), { at, print: this.mo.print, fade: 0.06, urgent: true }); }
  go() { if (this.going || !this.mu) return; this.going = true; this.bridge = false; this.mu.calm = true; this.mu.leave(0.2); if (!this.counted || !this.mu.fire()) this.cue('now'); }
  tick() {
    if (!this.live()) return; const now = this.ctx.currentTime, M = this.mu;
    if (this.bus.loops._v > 0 && now - (this.upT ?? 0) > 0.35) this.to(this.bus.loops.gain, (this.bus.loops._v = 0), 0.08);
    if (this.state !== 'results' || !M || !this.res || (this.res !== 1e9 && now < this.res)) return;
    if (this.res !== 1e9) { this.res = 1e9; M.play(this.place > 3 ? 'defeat' : 'victory', { at: 1.3, flat: true, urgent: true }); return; } // the place is known by now
    if (!M.cur && !M.next) { this.res = 0; M.play('menu', { flat: true }); } // after the flourish, an easy tune
  }

  /* ---------- per frame ---------- */
  update(dt, st) {
    if (!st) return; dt = Math.min(0.1, Math.max(0, num(dt, 0.016)));
    const v = Math.max(0, num(st.speed)); if (!st.paused && this.state === 'race' && !this.going && v > 25) this.go(); // joined mid-race
    this.airT = st.air && !st.paused ? this.airT + dt : 0;
    if (!this.live()) return;
    const now = this.ctx.currentTime; this.tick(); if (now - (this.upT ?? -1) < 0.033) return; this.upT = now;
    const b = this.bus, p = !!st.paused; if (!this.L) this.startLoops(); if (!this.L) return;
    const high = this.airT > 0.35, run = this.state === 'race' || this.state === 'final';
    this.mu?.set({ speed: v, boost: !!(st.boosting || st.turbo), place: this.rank, air: run && high, final: this.state === 'final', cut: p ? 520 : this.bridge ? 1500 : st.confuse ? 1100 : st.flood ? 2600 : 0 }); this.to(b.mus.gain, MUSIC_GAIN * (p ? 0.5 : 1), 0.12);
    const on = !p && run; this.to(b.loops.gain, (b.loops._v = on ? 1 : 0), 0.08); if (!on) return;
    const L = this.L, s = sat(v / 92), air = !!st.air, ch = sat(num(st.charge)), dr = !!st.drift, set = (n, g, r, f) => { const l = L[n]; this.to(l.g.gain, g, 0.05); if (r) this.to(l.s.playbackRate, r, 0.06); if (f) this.to(l.f.frequency, f, 0.08); };
    set('wind', 0.015 + 0.3 * s * s * (air ? 1.5 : 1), 0, 260 + 1500 * s + (air ? 300 : 0)); const mud = sat(num(st.mud)), wide = sat((num(st.wide) - 0.15) / 0.85);
    set('wheel', air ? 0 : 0.25 * Math.min(1, s * 3) * (0.55 + 0.45 * s) * (st.flood ? 0.4 : 1), (0.35 + s * 1.35) * (1 - 0.35 * mud), mud > 0.1 ? 650 : 16000);
    set('squeal', num(st.wide) > 0.15 && !air ? 0.03 + 0.1 * wide : 0, 0.85 + 0.45 * wide); set('rattle', st.market && !air ? 0.14 * Math.min(1, s * 3) : 0, 0.6 + s * 0.8); this.to(b.echo.gain, st.cave ? 0.45 : 0, 0.15);
    this.rival(dt, st.rival, s);
    set('scrape', dr && !air ? 0.16 + 0.12 * ch : 0, 0.75 + ch * 0.95); set('tone', dr ? 0.012 + 0.03 * ch : 0, 0, 0); this.to(L.tone.s.frequency, 290 * 2 ** (ch * 1.75), 0.03);
    set('roar', st.boosting ? 0.2 : st.turbo ? 0.16 : 0, 0.85 + 0.15 * sat(num(st.ki) / 3) + (st.turbo ? 0.25 : 0)); set('steam', 0, 0, 5200); set('water', st.flood && !air ? 0.16 + 0.2 * s : 0, 0.8 + 0.5 * s);
    const id = EVCHAR.has(st.char) ? st.char : null; if (id !== this.beast) { this.beast = id; if (L.beast) { try { L.beast.s.stop(); } catch { /* done */ } L.beast.g.disconnect(); L.beast = null; } if (id) { const buf = this.make('C_' + id); if (buf) L.beast = this.loop(buf); } }
    if (L.beast) set('beast', (0.05 + 0.06 * s) * (air && id !== 'crane' && id !== 'beetle' ? 0.4 : 1), id === 'beetle' || id === 'dragon' ? 0.8 + 0.5 * s : 0.6 + 0.75 * s);
    // timing cues: soft pings as the drift passes each mark, ticks as the boost nears its limit
    const z = !dr ? 0 : ch >= DRIFT.gold[0] && ch <= DRIFT.gold[1] ? 2 : ch >= DRIFT.pink[0] && ch <= DRIFT.pink[1] ? 1 : ch > DRIFT.gold[1] ? 3 : 0, was = this.zone || 0;
    if (z !== was) { if (z === 2) { this.shot('goldmark', PING, 1, 0, 2); this.duck(0.7, 0.1); } else if (z === 1 && was === 0) { this.shot('pinkmark', PING, 1, 0, 2); this.duck(0.7, 0.1); } else if (was === 2 && dr) this.shot('dull', 0.6, 1, 0, 2); this.zone = z; }

  }
  loop(buffer, f) { const c = this.ctx, g = c.createGain(), s = c.createBufferSource(); g.gain.value = 0; s.buffer = buffer; s.loop = true; if (f) { s.connect(f); f.connect(g); } else s.connect(g); g.connect(this.bus.loops); s.start(); return { s, g, f }; }
  startLoops() {
    const l = this.lib; if (!l.L_noise || !l.L_wheel || !l.L_scrape || !l.L_roar || !l.L_water || !l.L_squeal || !l.L_rattle) return; const c = this.ctx, f = (type, q) => { const b = c.createBiquadFilter(); b.type = type; b.Q.value = q; return b; };
    const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; og.gain.value = 0; o.connect(og); og.connect(this.bus.loops); o.start();
    this.L = { squeal: this.loop(l.L_squeal), rattle: this.loop(l.L_rattle), wind: this.loop(l.L_noise, f('bandpass', 0.8)), wheel: this.loop(l.L_wheel, f('lowpass', 0.5)), scrape: this.loop(l.L_scrape), roar: this.loop(l.L_roar), steam: this.loop(l.L_noise, f('highpass', 0.7)), water: this.loop(l.L_water), tone: { s: o, g: og } };
  }

  // The nearest cart can be heard and placed: its beast's voice, swapped only once it has been nearest for a moment.
  rival(dt, q, s) {
    const id = q && EVCHAR.has(q.char) && q.gap < 14 ? q.char : null;
    if (id && id !== this.rivalId) { this.rivalT += Math.max(dt, 0.033); if (this.rivalT >= 0.3 || !this.rivalId) { const buf = this.make('C_' + id); if (buf) { if (this.rv) { try { this.rv.s.stop(); } catch { /* done */ } this.rv.g.disconnect(); } this.rv = this.loop(buf); if (this.bus.pan) { this.rv.g.disconnect(); this.rv.g.connect(this.bus.pan); } this.rivalId = id; this.rivalT = 0; } } } else this.rivalT = 0;
    if (!this.rv) return; const on = id && id === this.rivalId;
    this.to(this.rv.g.gain, on ? 0.1 * (1 - Math.max(0, num(q.gap)) / 14) : 0, 0.08); if (on) { this.to(this.rv.s.playbackRate, id === 'beetle' || id === 'dragon' ? 0.8 + 0.5 * s : 0.6 + 0.75 * s, 0.1); if (this.bus.pan) this.to(this.bus.pan.pan, Math.max(-0.8, Math.min(0.8, num(q.pan))), 0.08); }
  }

  /* ---------- one-shots ---------- */
  shot(name, gain, rate = 1, delay = 0, pri = 1, bus = 'sfx', pan = 0) {
    if (VARIANTS.has(name)) { const k = this.alt[name] = ((this.alt[name] || 0) + 1 + (rnd() < 0.5 ? 1 : 0)) % 3; if (k) name += k + 1; }
    if (!this.live() || !(gain > 0.015)) return; const buffer = this.make(name); if (!buffer) return;
    const c = this.ctx, t = c.currentTime + delay, V = this.voices; this.voices = V.filter((v) => v.end > c.currentTime);
    if (this.voices.length >= MAXV) { let w = this.voices[0]; for (const v of this.voices) if (v.pri < w.pri) w = v; if (w.pri > pri) return; w.g.gain.setTargetAtTime(0, c.currentTime, 0.015); w.end = 0; try { w.s.stop(c.currentTime + 0.08); } catch { /* done */ } this.voices.splice(this.voices.indexOf(w), 1); }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); let p = null; if (pan && c.createStereoPanner) { p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.bus[bus]); } else g.connect(this.bus[bus]); s.start(t); s.onended = () => { s.disconnect(); g.disconnect(); p?.disconnect(); };
    this.voices.push({ s, g, pri, end: t + buffer.duration / rate });
  }
  duck(to, hold = 0.18) { this.mu?.duck(to, hold); }
  event(e, isMe = false, dist = 0, pan = 0) {
    try {
      if (!e || !e.type) return; const type = e.type;
      if (type === 'count' && this.going && (this.state === 'race' || this.state === 'final')) { this.state = 'off'; this.music('race'); } // race restarted
      if (type === 'count') this.count(e.n);
      if (type === 'go' && this.state === 'race') this.go();
      if ((type === 'up' || type === 'down') && isMe) this.rank = num(e.place, this.rank);
      if (type === 'finish' && isMe) this.place = num(e.place, 1); if (type === 'out' && isMe) this.place = 6;
      if (!this.live()) return;
      const all = GLOBAL.has(type); if (!isMe && !all && MINE.has(type) && e.r) return;
      let g = 1; if (!isMe && !all) { const d = Math.abs(num(dist)); if (d > 170) return; g = (e.r ? 0.75 : 1) / (1 + (d / 20) ** 1.4); if (g < 0.03) return; }
      const now = this.ctx.currentTime;
      if (type === 'coin') { this.streak = now - this.streakT < 0.7 ? Math.min(9, this.streak + 1) : 0; this.streakT = now; this.shot('coin', 0.52, 2 ** ([0, 2, 5, 7, 9, 12, 14, 17, 19, 21][this.streak] / 12) * 0.8, 0, 1); return; }
      if (type === 'up' || type === 'down') { if (now - (this.placeT ?? -9) < 1.5) return; this.placeT = now; }
      const side = all ? 0 : Math.max(-0.8, Math.min(0.8, num(isMe ? e.pan : pan))); // your own sounds sit in the middle, unless they come from somewhere
      const key = type + (e.kind || e.gift || '') + (isMe ? '!' : ''), gap = isMe ? (type === 'smash' || type === 'warn' ? 0.03 : 0.07) : 0.12; if (now - (this.last[key] ?? -9) < gap) return; this.last[key] = now;
      const m = EV[type], list = typeof m === 'function' ? m(e, isMe) : m; if (!list) return;
      const pri = type === 'skyboom' ? 0 : isMe || all ? 3 : 1; for (const [n, gn, r = 1, dl = 0] of list) this.shot(n, (LOUD.has(type) ? gn : Math.min(PING, gn)) * g, r * (type === 'driftgold' || type === 'driftpink' ? 2 ** (4 * (Math.min(3, num(e.chain, 1)) - 1) / 12) : 1) * (all || type === 'lap' || type === 'driftgold' || type === 'driftpink' || type === 'finish' || type === 'up' || type === 'down' ? 1 : 0.965 + rnd() * 0.07), dl, pri, 'sfx', side);
      if (BIG[type] && g > 0.5) this.duck(mix(1, BIG[type], g), type === 'finish' ? 1.6 : 0.2);
    } catch { /* sound must never break the race */ }
  }
  horn(id) { try { this.shot('horn_' + id, 0.7, 1, 0, 3, 'ui'); } catch { /* fine */ } }
  ui(name) { try { if (UIMAP[name]) this.shot(name, UIMAP[name], name === 'move' ? 0.98 + rnd() * 0.04 : 1, 0, 3, 'ui'); } catch { /* fine */ } }
}
