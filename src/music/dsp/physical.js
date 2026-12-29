// Instruments played by the compiled physical models: the player's hands (breath, bow, vibrato, slides), the bodies and
// the room are here, the vibrating part is the model. If a page may not run WebAssembly, the nearest older instrument plays.
import { hz, mix, cents, clamp, smooth, bq, filt, onehp, soft, puff, room, NZ, NM } from './core.js';
import { model } from './runner.js';
import { erhu as ERHU, reed as REED, marimba as MARIMBA, voice as VOICE } from './models.js';

const M = { erhu: model(ERHU), reed: model(REED), marimba: model(MARIMBA), voice: model(VOICE) };
export let broken = false;
export const orElse = (fn, other) => (o) => { if (!broken) try { return fn(o); } catch { broken = true; } return other(o); };

// The line of a held note: scoop into the pitch, vibrato that waits and then grows, slide to the target. Returns Hz at t.
function line({ midi, to, art, dur, r }, { rate = 5.4, depth = 28, delay = 0.18, scoop = -70, slide = 0.42 }) {
  const f0 = hz(midi) * cents(3 * r.n()), vr = rate * r.r(0.93, 1.07), semi = to != null ? to - midi : 2, short = art === 'st' || art === 'mu';
  return (t) => {
    const u = short ? 0 : smooth((t - delay) / 0.35); let c = scoop * Math.exp(-t / 0.035) + depth * u * Math.sin(6.2831853 * vr * (t - delay));
    if (art === 'sl') c += 100 * semi * smooth((t - dur * 0.25) / Math.max(0.06, dur * slide));
    if (art === 'tr') c += 200 * (Math.sin(6.2831853 * 7.5 * t) > 0 ? 1 : 0);
    return f0 * cents(c);
  };
}
// Loudness of a blown or bowed note over time: attack, a small lean on accents, release after dur.
const shape = (t, dur, at, rel, ac) => (t < at ? smooth(t / at) : 1) * (1 + (ac ? 0.35 : 0.08) * Math.exp(-t / 0.1)) * (dur > 0.8 ? 0.88 + 0.12 * smooth(t / dur) : 1) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) : 1);
const fade = (x, sr, s = 0.012) => { const n = Math.min(x.length, Math.round(s * sr)); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };
// Harder playing is brighter: a high shelf that follows the velocity, in place.
const tone = (x, sr, vel, lo, hi, f = 2200) => filt(x, bq('hs', f, 0.7, sr, mix(lo, hi, clamp((vel - 0.2) / 0.8, 0, 1))));
const mixInto = (y, x, sr, bands, dry) => { const out = Float32Array.from(x, (v) => v * dry); for (const [f, q, g] of bands) { const b = filt(Float32Array.from(x), bq('bp', f, q, sr)); for (let i = 0; i < out.length; i++) out[i] += b[i] * g; } return out; };

export function erhu(o) {
  const { dur, vel, art, sr, r } = o, st = art === 'st', ac = art === 'ac', at = st ? 0.018 : ac ? 0.025 : art === 'lg' ? 0.09 : 0.06, rel = st ? 0.04 : 0.09, d = st ? Math.min(dur, 0.14) : dur, n = Math.ceil(sr * (d + rel + 0.22));
  const f = line(o, { depth: 34, rate: 5.8, scoop: art === 'lg' ? -40 : -110 });
  const y = M.erhu(n, sr, (t, set) => { const e = shape(t, d, at, rel, ac); set('freq', f(t)); set('bow', e * mix(0.14, 0.42, vel) * (1 + 0.07 * Math.sin(37 * t))); set('press', mix(0.32, 0.72, vel) + (ac ? 0.15 * Math.exp(-t / 0.06) : 0)); set('place', 0.82); });
  // the snakeskin drum of the fiddle: one strong nasal resonance and a second one above it, and a little rosin on the bow
  let q = (r.u() * NM) | 0; const hair = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / sr; hair[i] = NZ[(q + i) & NM] * shape(t, d, at, rel, ac) * (0.012 + 0.05 * Math.exp(-t / 0.05)) * vel; }
  filt(hair, bq('bp', 3200, 0.8, sr)); for (let i = 0; i < n; i++) y[i] += hair[i];
  const b = mixInto(null, y, sr, [[520, 4, 1.6], [1150, 3.2, 1.9], [2300, 3, 1.1], [3800, 2.5, 0.5]], 0.22); tone(b, sr, vel, -10, 5, 1600); onehp(b, 180, sr); fade(b, sr);
  return room(b, sr, { g: 0.08, size: 0.8, lp: 4000, seed: 71, wide: 0.5 });
}

export function reed(o) {
  const { dur, vel, art, sr } = o, st = art === 'st', ac = art === 'ac', mu = art === 'mu', at = st ? 0.015 : ac ? 0.02 : art === 'lg' ? 0.06 : 0.035, rel = st ? 0.035 : 0.06, d = st ? Math.min(dur, 0.15) : dur, n = Math.ceil(sr * (d + rel + 0.1));
  const f = line(o, { depth: 30, rate: 5.2, scoop: -90 });
  const y = M.reed(n, sr, (t, set) => { set('freq', f(t)); set('blow', shape(t, d, at, rel, ac) * mix(0.66, 0.95, vel)); set('breath', 0.015); set('stiff', mix(0.35, 0.75, vel)); set('bell', mu ? 0.2 : 0.55); });
  // a double reed in a short wooden pipe with a tin bell: even partials from the lopsided mouth, two nasal formants
  for (let i = 0; i < n; i++) y[i] = soft(y[i] * 2.2 + 0.7 * y[i] * y[i]) * 0.6;
  const b = mixInto(null, y, sr, [[1250, 2.2, 1.7], [2900, 2.5, mu ? 0.3 : 1.2]], mu ? 0.3 : 0.45); tone(b, sr, vel, -8, 4, 1700); onehp(b, hz(o.midi) * 0.7, sr); fade(b, sr);
  return room(b, sr, { g: 0.09, size: 0.8, lp: 3800, seed: 73, wide: 0.45 });
}

export function marimba(o) {
  const { midi, dur, vel, art, sr, r } = o, f0 = hz(midi), mu = art === 'mu', T = clamp(1.5 * (262 / f0) ** 0.55, 0.3, 2.6) * (mu ? 0.18 : art === 'st' ? 0.6 : 1), n = Math.ceil(sr * Math.min(3, T * 1.05 + 0.05));
  const len = Math.max(8, Math.round(sr * mix(0.0013, 0.0003, vel) * clamp((262 / f0) ** 0.3, 0.6, 1.5))), hits = art === 'tr' ? Math.max(1, Math.floor(dur * 12)) : 1, x = new Float32Array(n);
  for (let h = 0; h < hits; h++) { const s = Math.round(h * sr / 12), a = (hits > 1 ? mix(0.55, 0.8, h / hits) : 1) / len * 6; for (let i = 0; i < len && s + i < n; i++) x[s + i] += Math.sin(Math.PI * i / len) * a; }
  const y = M.marimba(n, sr, (t, set) => { set('freq', f0); set('t60', T); set('hard', vel); }, x);
  // the model's peak does not depend on the note: level the dry bar first, then the knock of the mallet on top
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(y[i])); for (let i = 0; i < n; i++) y[i] /= pk;
  // a tuned bar rings at four and about nine times its note too, briefly: without them the upper register is a plain whistle
  for (const [k, g, q] of [[3.93, 0.5, 0.3], [9.2, 0.22, 0.12]]) { const f = f0 * k; if (f > sr * 0.42) continue; const w = 6.2831853 * f / sr, d = Math.exp(-6.91 / (T * q * sr)); for (let h = 0; h < hits; h++) { let e = g * (0.45 + 0.55 * vel) * (hits > 1 ? mix(0.55, 0.8, h / hits) : 1); for (let i = 0, j = Math.round(h * sr / 12); j < n && e > 1e-4; i++, j++) { y[j] += e * Math.sin(w * i) * Math.min(1, i / 16); e *= d; } } }
  puff(y, 0, r, sr, { g: 1.1 * vel * vel, f: clamp(f0 * 6, 1500, 7000), q: 0.8, t: 0.012, at: 0.0003 }); tone(y, sr, vel, -6, 4, 1500); fade(y, sr, 0.03);
  return room(y, sr, { g: 0.07, size: 0.7, lp: 3500, seed: 74, wide: 0.5 });
}

// One singer. 'n' sings "a" opening from "o", 'mu' hums, 'st' barks, 'sl' slides.
export function voice(o) {
  const { midi, dur, vel, art, sr, r } = o, st = art === 'st', ac = art === 'ac', mu = art === 'mu', at = st ? 0.02 : ac ? 0.03 : 0.08, rel = st ? 0.06 : 0.14, d = st ? Math.min(dur, 0.18) : dur, n = Math.ceil(sr * (d + rel + 0.08));
  const f = line(o, { depth: 45, rate: 5.3, delay: 0.22, scoop: -140 }), type = midi >= 72 ? 4 : midi >= 62 ? 0 : 1;
  const y = M.voice(n, sr, (t, set) => { set('freq', f(t)); set('gain', shape(t, d, at, rel, ac) * mix(0.35, 0.8, vel)); set('vowel', mu ? 4 : 3 * Math.exp(-t / (st ? 0.03 : 0.09))); set('type', type); set('air', 0.015); });
  tone(y, sr, vel, -9, 6, 1200); onehp(y, 120, sr); puff(y, 0, r, sr, { g: 0.03, f: 1800, q: 0.6, t: 0.05, at: 0.015 }); fade(y, sr);
  return room(y, sr, { g: 0.12, size: 1.2, lp: 4200, seed: 75, wide: 0.6 });
}
