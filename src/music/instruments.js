// All instruments of the soundtrack, computed. See contract.md. renderNote returns shared, cached arrays: mix them, never write into them.
// Render a piece part by part, not in time order: the cache then hits far more often.
import { Rng, clamp, db } from './dsp/core.js';
import { loud, peak, scale, trim, double } from './dsp/voices.js';
import * as D from './dsp/drums.js';
import * as K from './dsp/plucks.js';
import * as W from './dsp/winds.js';
import * as S from './dsp/sections.js';
import * as Y from './dsp/synths.js';
import * as F from './dsp/physical.js'; // waveguide and formant models compiled from tools/faust

const HIT = ['n', 'st', 'ac', 'tr', 'mu'], TONE = ['n', 'st', 'lg', 'ac', 'tr', 'sl', 'mu'];
// fn, lo, hi, arts, section = players (0 = solo), lv = level in dB at vel 1 (peak for hits 'p', loudest 0.3 s for tones 'r'), dyn = dB between vel 0.2 and 1
const def = (fn, lo, hi, arts, poly, section, mode, lv, dyn, x = {}) => ({ fn, lo, hi, arts, poly, section, mode, lv, dyn, ...x });
const HALF = { half: 1 }; // nothing worth hearing above 10 kHz
// Seconds to start early so that the note is felt on the beat (slow attacks).
export const LEAD = { strings_hi: 0.05, strings_lo: 0.065, choir: 0.075, horns: 0.03, brass_lo: 0.03, shakuhachi: 0.035, shinobue: 0.02, erhu: 0.03, reed: 0.018, voice: 0.045, pad: 0.1, strings_spic: 0.008, taiko_ens: 0.008, choir_shout: 0.03 };
export const INSTRUMENTS = {
  odaiko: def(D.odaiko, 26, 40, HIT, 4, 0, 'p', -2, 21, HALF), nagado: def(D.nagado, 36, 55, HIT, 4, 0, 'p', -3, 21), shime: def(D.shime, 60, 76, HIT, 4, 0, 'p', -6, 20), taiko_ens: def(D.taikoEns, 33, 50, HIT, 4, 11, 'p', -2, 20, HALF),
  erhu: def(F.orElse(F.erhu, W.shakuhachi), 55, 86, TONE, 1, 0, 'r', -16, 17), reed: def(F.orElse(F.reed, W.shakuhachi), 55, 84, TONE, 1, 0, 'r', -17, 16),
  marimba: def(F.orElse(F.marimba, K.koto), 48, 91, TONE, 8, 0, 'p', -6, 20), voice: def(F.orElse(F.voice, S.choir), 48, 79, TONE, 1, 0, 'r', -17, 16),
  atarigane: def(D.atarigane, 79, 96, [...HIT, 'lg'], 4, 0, 'p', -10, 18), hyoshigi: def(D.hyoshigi, 79, 96, HIT, 2, 0, 'p', -6, 18), cymbal: def(D.cymbal, 52, 72, [...HIT, 'lg'], 3, 0, 'p', -6, 22, { roll: 1, hold: 1 }), gong: def(D.gong, 31, 50, [...HIT, 'lg'], 2, 0, 'p', -5, 20, HALF),
  kick: def(D.kick, 26, 40, [...HIT, 'lg'], 2, 0, 'p', -2, 16), snare: def(D.snare, 48, 62, HIT, 3, 0, 'p', -4, 19), hats: def(D.hats, 48, 76, [...HIT, 'lg'], 3, 0, 'p', -12, 18, { hold: 1 }), tom: def(D.tom, 34, 58, HIT, 4, 0, 'p', -4, 19), impact: def(D.impact, 24, 40, HIT, 2, 0, 'p', -1, 18, HALF), riser: def(D.riser, 36, 72, ['n', 'sl'], 2, 0, 'r', -15, 18, { roll: 1, hold: 1 }),
  sub: def(Y.sub, 24, 45, TONE, 1, 0, 'r', -13, 14, HALF), bass: def(Y.bass, 26, 55, TONE, 1, 0, 'r', -15, 15),
  koto: def(K.koto, 45, 91, TONE, 8, 0, 'p', -5, 20), shamisen: def(K.shamisen, 48, 84, TONE, 4, 0, 'p', -5, 19), biwa: def(K.biwa, 40, 74, TONE, 4, 0, 'p', -5, 19),
  shakuhachi: def(W.shakuhachi, 55, 88, TONE, 1, 0, 'r', -16, 17), shinobue: def(W.shinobue, 69, 100, TONE, 1, 0, 'r', -18, 14),
  strings_lo: def(S.stringsLo, 28, 67, TONE, 4, 12, 'r', -16, 20, HALF), strings_hi: def(S.stringsHi, 55, 100, TONE, 6, 16, 'r', -17, 20), strings_spic: def(S.stringsSpic, 31, 96, ['n', 'st', 'lg', 'ac', 'tr', 'mu'], 6, 14, 's', -15, 20),
  horns: def(S.horns, 38, 77, TONE, 4, 6, 'r', -15, 20, HALF), brass_lo: def(S.brassLo, 26, 62, TONE, 4, 5, 'r', -14, 21, HALF), choir: def(S.choir, 40, 84, TONE, 6, 16, 'r', -16, 18, HALF), choir_shout: def(S.shout, 45, 64, ['ei', 'ho', 'ha', 'yo'], 1, 9, 's', -12, 14, HALF),
  bells: def(D.bells, 60, 96, [...HIT, 'lg'], 8, 0, 'p', -8, 19), pad: def(Y.pad, 40, 88, TONE, 6, 9, 'r', -20, 14, HALF), synth_arp: def(Y.arp, 45, 96, TONE, 6, 6, 's', -16, 16),
};
const ART = { ac: 2, mu: -5, lg: -1, st: -1 };
/* ---------- cache ---------- */
const CACHE = new Map(); let bytes = 0;
export const stats = { hits: 0, made: 0, ms: 0, max: 128e6 }; // max = bytes of kept notes, oldest use goes first
export function clearCache() { CACHE.clear(); bytes = 0; stats.hits = stats.made = stats.ms = 0; }
const now = () => (globalThis.performance ? performance.now() : 0);
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; }
// Hits do not depend on dur; tones snap to steps of 7 percent, always up, so that nothing ends early. v = tone colour in 5 steps, w = level in 12.
export function noteKey(name, { midi, dur = 0.5, vel = 0.8, art = 'n', sr = 44100, seed = 0, to }) {
  const I = INSTRUMENTS[name], a = I.arts.includes(art) ? art : 'n', tone = I.mode === 'r' || I.hold || a === 'tr' || (I.mode === 'p' && I.arts === TONE) || name === 'choir_shout', free = I.roll || a === 'tr', vars = I.mode === 'p' && I.arts !== TONE ? 3 : 2;
  return { a, v: clamp(Math.round(vel * 5), 1, 5) / 5, w: clamp(Math.round(vel * 12), 1, 12) / 12, d: !tone ? 0.4 : free ? Math.round(clamp(dur, 0.03, 20) * 1000) / 1000 : Math.exp(Math.ceil(Math.log(clamp(dur, 0.05, 20)) / 0.068) * 0.068), m: clamp(midi, I.lo - 5, I.hi + 5), t: a === 'sl' ? to ?? midi + 2 : null, k: ((seed % vars) + vars) % vars | 0, sr };
}
function keep(id, o) { bytes += o.L.length * (o.L === o.R ? 4 : 8); CACHE.set(id, o); if (bytes > stats.max) for (const [k, x] of CACHE) { if (bytes <= stats.max || k === id) break; CACHE.delete(k); bytes -= x.L.length * (x.L === x.R ? 4 : 8); } return o; }
function kept(id) { const o = CACHE.get(id); if (o) { CACHE.delete(id); CACHE.set(id, o); } return o; }
export function renderNote(name, q) {
  const I = INSTRUMENTS[name]; if (!I) throw new Error('no instrument ' + name); const p = noteKey(name, q), raw = `${name}|${p.m}|${p.d.toFixed(4)}|${p.v}|${p.a}|${p.t}|${p.k}|${p.sr}`, id = raw + '|' + p.w; let o = kept(id); if (o) { stats.hits++; return o; }
  const t0 = now(); for (let i = 1; i <= 12 && !o; i++) { const x = CACHE.get(raw + '|' + i / 12); if (x) o = { L: x.L, R: x.R, w: i / 12 }; } // same colour at another level: only scale it
  if (o) { const g = Math.min(db(I.dyn * (p.w - o.w) / 0.8), 0.95 / peak(o.L, o.R)), L = o.L.map((x) => x * g); o = { L, R: o.R === o.L ? L : o.R.map((x) => x * g) }; stats.hits++; } else { o = renderRaw(name, p); stats.made++; } stats.ms += now() - t0; return keep(id, o);
}
export function renderRaw(name, p) {
  const I = INSTRUMENTS[name], r = new Rng(hash(name + p.m + p.a) + p.k * 7919), half = I.half && p.sr > 40000, sr = half ? p.sr / 2 : p.sr;
  let o = trim(I.fn({ midi: p.m, dur: p.d, vel: p.v, art: p.a, to: p.t ?? undefined, sr, r }), sr); if (half) o = double(o);
  const lv = I.lv + (ART[p.a] || 0) * (I.mode === 'p' ? 0.7 : 1) + I.dyn * ((p.w ?? p.v) - 1) / 0.8, now = I.mode === 'p' ? peak(o.L, o.R) : loud(o.L, o.R, p.sr, I.mode === 's' ? 0.08 : Math.min(0.3, Math.max(0.1, p.d)));
  let g = db(lv) / (now + 1e-9); { const k = (I.mode === 'p' ? now : peak(o.L, o.R)) * g; if (k > 0.95) g *= 0.95 / k; } scale(o.L, o.R, g); return o;
}
