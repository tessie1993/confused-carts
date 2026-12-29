// Numbers for things ears would notice, taken from a rendered stereo piece: clicks at the loop join, holes of silence,
// true peak, what a phone speaker keeps, and how much sits in the band of the carts' own sounds.
import { SR, Eq, loudness } from '../src/music/mix.js';

const dB = (p) => 10 * Math.log10(p + 1e-12);
const mono = (L, R) => { const m = new Float32Array(L.length); for (let i = 0; i < m.length; i++) m[i] = (L[i] + R[i]) / 2; return m; };
const power = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return s / Math.max(1, b - a); };
const filtered = (x, bands) => { const a = Float32Array.from(x), b = Float32Array.from(x); new Eq(bands).run(a, b, a.length); return a; };

/** Peak between the samples (4x, windowed sinc), dBFS. */
export function truePeak(...channels) {
  const K = [1, 2, 3].map((p) => Array.from({ length: 12 }, (_, i) => { const x = i - 5 - p / 4; return Math.sin(Math.PI * x) / (Math.PI * x) * Math.cos(Math.PI * x / 13) ** 2; }));
  let pk = 0;
  for (const c of channels) for (let i = 6; i < c.length - 7; i++) {
    const a = Math.abs(c[i]); if (a > pk) pk = a; if (a < pk * 0.6) continue;
    for (const k of K) { let s = 0; for (let j = 0; j < 12; j++) s += c[i - 5 + j] * k[j]; if (Math.abs(s) > pk) pk = Math.abs(s); }
  }
  return 20 * Math.log10(pk + 1e-12);
}
/** The join of the loop as it is played (the sample before seam[0] is followed by the one at seam[1]): the sharpest
    corner at the join against the sharpest ones the music has in the second around it. Above 1.5 it would tick. */
export function seamClick(L, R, seam) {
  if (!seam) return null; const [a, b] = seam, n = SR / 2; let worst = 0;
  for (const x of [L, R]) {
    const j = new Float32Array(2 * n); j.set(x.subarray(a - n, a)); j.set(x.subarray(b, b + n), n);
    if (x.length >= a + 64) for (let i = 0; i < 64; i++) { const k = (i + 0.5) / 64; j[n + i] = x[a + i] * (1 - k) + x[b + i] * k; } // the player crosses over in 64 samples
    const d = []; for (let i = 1; i < j.length - 1; i++) d.push(Math.abs(j[i + 1] - 2 * j[i] + j[i - 1]));
    const at = Math.max(d[n - 2], d[n - 1], d[n]), sorted = Float32Array.from(d).sort(), ref = sorted[Math.floor(sorted.length * 0.999)];
    // a drum that starts on the very bar line is a corner too: the music played straight on has the same one
    let own = 0; if (x.length >= a + 2) for (let i = a - 1; i <= a; i++) own = Math.max(own, Math.abs(x[i + 1] - 2 * x[i] + x[i - 1]));
    worst = Math.max(worst, at / (Math.max(ref, own) + 1e-9));
  }
  return worst;
}
/** Longest stretch quieter than `floor` dBFS, seconds, between 0 and `end`. */
export function silence(L, R, end = L.length, floor = -50) {
  const m = mono(L, R), w = SR / 20; let run = 0, best = 0;
  for (let i = 0; i + w <= Math.min(end, m.length); i += w) { if (dB(power(m, i, i + w)) < floor) run += w; else run = 0; if (run > best) best = run; }
  return best / SR;
}
/** A phone speaker: next to nothing under 300 Hz. */
const PHONE = [['hp', 300, 0, 0.54], ['hp', 300, 0, 1.31]];
export function metrics(L, R, meta) {
  const n = Math.min(L.length, meta.end), over = [L, R]; L = L.subarray(0, n); R = R.subarray(0, n); // the last samples are only for the loop join
  const m = mono(L, R), end = meta.seam ? meta.seam[0] : Math.round(meta.bars * meta.bar);
  const low = filtered(m, [['hp', 40], ['lp', 160], ['lp', 160]]), hint = filtered(m, [['hp', 180], ['hp', 180], ['lp', 700], ['lp', 700]]);
  // does the bass line show in the overtones a phone can play? Correlation of the two level curves, eighth by eighth.
  const env = (x) => { const w = SR / 8, o = []; for (let i = 0; i + w <= end; i += w) o.push(Math.sqrt(power(x, i, i + w))); return o; };
  const A = env(low), B = env(hint), avg = (q) => q.reduce((s, v) => s + v, 0) / q.length, ma = avg(A), mb = avg(B);
  let ab = 0, aa = 0, bb = 0; A.forEach((v, i) => { ab += (v - ma) * (B[i] - mb); aa += (v - ma) ** 2; bb += (B[i] - mb) ** 2; });
  const full = power(m, 0, end);
  return {
    lufs: loudness(L, R).lufs, peak: truePeak(L, R), click: seamClick(...over, meta.seam), silent: silence(L, R, end),
    phone: dB(power(filtered(m, PHONE), 0, end)) - dB(full), // what is left of the level on a phone, dB
    overtones: dB(power(hint, 0, end)) - dB(power(low, 0, end)), follow: ab / Math.sqrt(aa * bb + 1e-30), // bass in 180..700 Hz against 40..160 Hz
    cart: dB(power(filtered(m, [['hp', 160], ['hp', 160], ['lp', 900], ['lp', 900]]), 0, end)) - dB(full), // share in the carts' own band
    harsh: dB(power(filtered(m, [['hp', 3500], ['hp', 3500], ['lp', 8000], ['lp', 8000]]), 0, end)) - dB(full),
  };
}
export const show = (id, r) => `${id.padEnd(9)} LUFS ${r.lufs.toFixed(1)}  true peak ${r.peak.toFixed(1)}  click ${r.click === null ? '  -' : r.click.toFixed(2)}  silence ${r.silent.toFixed(2)} s  phone ${r.phone.toFixed(1)}  overtones ${r.overtones.toFixed(1)} follow ${r.follow.toFixed(2)}  cart band ${r.cart.toFixed(1)}  3.5-8k ${r.harsh.toFixed(1)}`;
