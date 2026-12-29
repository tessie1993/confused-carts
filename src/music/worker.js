// The renderer: turns score data into mixed stereo stems, bar after bar. Runs in a Worker; if a page may not start
// one, the same code runs on the main thread in small slices. No DOM.
import { SR, BLK, LAYERS, LATE, Desk, db, loudness, pack } from './mix.js';
import * as BAND from './instruments.js';
import { SCORES } from './scores.js';
import { INST, TRIM } from './levels.js';

export const CHUNK = 32768, LAP = 64; // samples per stem chunk, and the overlap that joins chunks
const { INSTRUMENTS, renderNote, noteKey } = BAND, LEAD = BAND.LEAD || {}; if (BAND.stats) BAND.stats.max = 0; // notes are kept here, by when they are needed next
const SECTION = { odaiko: 'drums', nagado: 'drums', shime: 'drums', taiko_ens: 'drums', atarigane: 'drums', hyoshigi: 'drums', cymbal: 'drums', gong: 'drums', kick: 'drums', snare: 'drums', hats: 'drums', tom: 'drums', impact: 'drums', riser: 'synth', sub: 'low', bass: 'low', koto: 'plucked', shamisen: 'plucked', biwa: 'plucked', bells: 'plucked', shakuhachi: 'winds', shinobue: 'winds', erhu: 'winds', reed: 'winds', voice: 'choir', marimba: 'plucked', strings_lo: 'strings', strings_hi: 'strings', strings_spic: 'strings', horns: 'brass', brass_lo: 'brass', choir: 'choir', choir_shout: 'choir', pad: 'synth', synth_arp: 'synth' };
// Place of each instrument in the mix, dB against the common reference loudness.
export const BAL = { odaiko: -2, nagado: -2, shime: -4, taiko_ens: -1, atarigane: -7, hyoshigi: -5, cymbal: -1, gong: -4, kick: -2, snare: -2, hats: 1, tom: -2, impact: 0, riser: -2, sub: -4, bass: -2, koto: -1, shamisen: -3, biwa: -2, shakuhachi: 0, shinobue: -2, erhu: -0.5, reed: -2, voice: -1, marimba: -1, strings_lo: -2, strings_hi: -1, strings_spic: -1, horns: 0, brass_lo: -2, choir: -1, choir_shout: 0, bells: -4, pad: -5, synth_arp: -1 };
export const WEIGHT = { base: 2, drums: -0.5, drive: 3, lead: -0.5, choir: 2 }; // dB per layer, so that every layer is heard when it joins
// How people play: sigma of the timing in ms, velocity spread, takes (slow starters come in early: LEAD).
const HAND = { drums: [3.5, 0.05, 3], low: [4, 0.04, 2], plucked: [6, 0.07, 3], winds: [9, 0.05, 2], strings: [9, 0.05, 2], brass: [8, 0.05, 2], choir: [12, 0.05, 2], synth: [0.5, 0.02, 1] };
// Slurs: a slurred note leaves from the pitch before it and arrives in this many seconds, while the old note is still ringing.
const SLUR = { strings_hi: 0.105, strings_lo: 0.13, horns: 0.075, brass_lo: 0.07, shakuhachi: 0.085, shinobue: 0.05, erhu: 0.11, reed: 0.06, voice: 0.12, choir: 0.13 };
// Breath and bow: a long note is never level. It grows and gives way, or after an accent falls back and comes again towards the next
// note, and it opens and closes in colour with that. dB at x = 0..1 of the note, D = depth.
const LIVE = new Set(['strings', 'winds', 'brass', 'choir']);
const breath = (x, D, ac) => (x >= 1 ? (ac ? 0 : -0.8 * D) : ac ? -D * Math.sin(Math.PI * Math.min(1, x) ** 0.65) : x < 0.55 ? -0.7 * D * (1 - x / 0.55) ** 2 : -0.8 * D * ((x - 0.55) / 0.45) ** 2);
const SHARE = new Set(['choir', 'strings_lo', 'strings_hi', 'strings_spic', 'horns', 'brass_lo', 'pad']);
const hash = (a, b) => { let h = Math.imul(a + 0x9e37, 0x45d9f3b) ^ Math.imul(b + 0x79b9, 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13; h = Math.imul(h, 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const gauss = (a, b) => hash(a, b) + hash(a + 911, b) + hash(a, b + 677) - 1.5; // about -1.5..1.5, sigma 0.5
const secOf = (n) => { const s = INSTRUMENTS[n]?.section; return HAND[s] ? s : SECTION[n] || 'synth'; };

const levels = {};
export function refLevel(name) { // dB from a reference note to -23 LUFS in its loudest 0.4 s
  const I = INSTRUMENTS[name], m = Math.round((I.lo + I.hi) / 2), sec = secOf(name); const r = renderNote(name, { midi: m, dur: sec === 'drums' || sec === 'plucked' ? 0.5 : 1.2, vel: 0.8, art: 'n', sr: SR, seed: 5 });
  return Math.max(-40, Math.min(40, -23 - loudness(r.L, r.R, false).max));
}
export const levelOf = (name) => (levels[name] ??= db((INST[name] ?? refLevel(name)) + (BAL[name] ?? -4)));

// A one bar build into the next piece: riser, a taiko roll that thickens, and the hit on the bar line.
function lift(bpm) {
  const roll = [], b = 4; for (let i = 0; i < 16; i++) roll.push([0, i / 4, 0.25, 38 + (i % 4 ? 0 : -2), 0.3 + 0.6 * (i / 15) ** 1.5, i % 4 ? 'n' : 'ac']);
  return { id: 'lift', bpm, form: [{ name: 'L', bars: 1, energy: 1 }], loop: null, tail: 3.5, parts: [{ inst: 'riser', layer: 'base', gain: 0.8, pan: 0, notes: [[0, 0, b, 60, 0.9, 'n']] }, { inst: 'nagado', layer: 'base', gain: 0.8, pan: -0.15, notes: roll }, { inst: 'impact', layer: 'base', gain: 0.9, pan: 0, notes: [[1, 0, 2, 36, 1, 'ac']] }] };
}
export { INST }; export { renderNote } from './instruments.js';
export const instruments = Object.keys(INSTRUMENTS);
export const scoreOf = (id) => (id.startsWith('lift') ? lift(SCORES[id.slice(5)].bpm) : SCORES[id]);
const ONCE = new Set(['lift', 'count', 'victory', 'defeat']);

export function plan(score, { lite = false } = {}) {
  const spb = 60 / score.bpm * SR, meter = score.meter || 4, bar = spb * meter, bars = score.form.reduce((s, f) => s + f.bars, 0), loop = score.loop && !ONCE.has(score.id) ? score.loop : null;
  const to = loop ? Math.min(bars, loop[1]) : bars, from = loop ? loop[0] : 0, extra = loop ? Math.max(1, Math.min(to - from, Math.ceil(4.5 * SR / bar))) : 0, tail = Math.max(1.5, score.tail ?? 3) * SR; // the loop is played on for a few bars, so its start carries the ring of its end
  const end = Math.round(loop ? (to + extra) * bar : bars * bar + tail), ev = [], fold = lite ? { choir: 'lead', drive: 'base' } : {}, seen = {};
  const layers = LAYERS.filter((l) => score.parts.some((p) => (fold[p.layer] || p.layer) === l));
  score.parts.forEach((p, pi) => {
    const sec = secOf(p.inst), [sg, vs, takes] = HAND[sec], early = LEAD[p.inst] || 0, layer = fold[p.layer] || p.layer, lag = gauss(pi, 5) * 0.004 * SR * (sec === 'synth' ? 0 : 1), I = INSTRUMENTS[p.inst]; if (!I || !layers.includes(layer)) return;
    const slur = SLUR[p.inst], ends = slur ? new Map() : null; if (slur) for (const n of p.notes) { const k = Math.round((n[0] * meter + n[1] + n[2]) * 8); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(n[6] ?? n[3]); }
    // Singing lines: high notes lean forward, the last note before a rest gives way.
    const sing = p.layer === 'lead' && LIVE.has(sec), line = sing ? [...p.notes].sort((a, b) => a[0] - b[0] || a[1] - b[1]) : null, form = sing ? new Map(line.map((n, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - 6); k <= Math.min(line.length - 1, i + 6); k++) { s += line[k][3]; c++; } const nx = line[i + 1], gap = nx ? (nx[0] - n[0]) * meter + nx[1] - n[1] - n[2] : 4; return [n, (1 + Math.max(-0.12, Math.min(0.12, 0.016 * (n[3] - s / c)))) * (gap > 0.9 && n[5] !== 'ac' ? 0.93 : 1)]; })) : null;
    p.notes.forEach((n, i) => {
      const [b, beat, len, midi, vel = 0.7, art = 'n', dest] = n; let q = beat; const f8 = (beat * 2) % 1; if (score.swing) { if (score.swingUnit === 8) { if (Math.abs(beat % 1 - 0.5) < 0.01) q += score.swing / 6; } else if (Math.abs(f8 - 0.5) < 0.01) q += score.swing / 12; }
      const soft = beat === 0 && sec === 'drums' ? 0.4 : 1, w = Math.min(1, 0.5 * SR / spb), t = b * bar + q * spb + lag + gauss(pi * 31 + 7, i) * 2 * sg * 0.001 * SR * soft * w - early * SR * (art === 'st' ? 0.5 : 1);
      const v = Math.max(0.05, Math.min(1, vel * (form?.get(n) ?? 1) * (1 + gauss(pi * 17 + 3, i) * 2 * vs))), steps = lite ? 5 : 8, vq = Math.max(1, Math.round(v * steps)) / steps, dur = Math.max(0.03, Math.round(len * spb / SR * 50) / 50), rr = `${pi}/${midi}`, take = SHARE.has(p.inst) && dur > 0.35 ? 0 : (seen[rr] = (seen[rr] ?? -1) + 1) % (lite ? Math.min(2, takes) : takes);
      const e = { t: Math.max(0, Math.round(t)), inst: p.inst, midi: Math.round(Math.max(I.lo ?? 0, Math.min(I.hi ?? 127, midi))), dur, vel: vq, art: I.arts && !I.arts.includes(art) ? 'n' : art, to: dest, take, g: p.gain * (v / vq) ** 1.3, pan: Math.max(-1, Math.min(1, (p.pan || 0) + gauss(pi, i + 99) * 0.05)), layer, sec, bar: b };
      // Groups are made every third semitone and played up to a semitone up or down: a third of the work, and more change from note to note.
      const by = SHARE.has(e.inst) || (lite && sec !== 'drums' && sec !== 'low') ? e.midi - Math.max(I.lo ?? 0, Math.min(I.hi ?? 127, Math.round(e.midi / 3) * 3)) : 0; e.r = 2 ** (by / 12); if (by) { e.midi -= by; if (dest !== undefined) e.to = dest - by; }
      const k = noteKey?.(e.inst, { midi: e.midi, dur: dur * Math.max(1, e.r), vel: vq, art: e.art, to: e.to, sr: SR, seed: take }); // notes that sound alike are made once and set to level by gain
      if (k) { const w = Math.max(1, Math.min(12, Math.round(k.v * 12))) / 12; e.vel = k.v; e.g = p.gain * db(I.dyn * (v - w) / 0.8); e.key = `${e.inst}|${k.m}|${k.d.toFixed(3)}|${k.v}|${k.a}|${k.t ?? ''}|${k.k}`; } else e.key = `${e.inst}|${e.midi}|${dur}|${vq}|${e.art}|${e.to ?? ''}|${take}`; e.dur = dur * Math.max(1, e.r);
      if (LIVE.has(sec) && len * spb > 0.9 * SR && ['n', 'ac', 'lg', 'sl', 'mu'].includes(e.art) && p.inst !== 'choir_shout') { e.ex = len * spb; e.D = Math.min(7.5, 3 + 1.7 * len * spb / SR) * (art === 'ac' ? 0.8 : 1); }
      if (slur && art === 'lg') { let from = null; for (const m of ends.get(Math.round((b * meter + beat) * 8)) || []) if (from === null || Math.abs(m - midi) < Math.abs(from - midi)) from = m; if (from !== null && from !== midi) { e.sl = Math.max(-5, Math.min(5, from - midi)); e.st = Math.min(slur * SR, dur * SR * 0.4); } }
      ev.push(e);
    });
  });
  const F0 = Math.round(from * bar), T0 = Math.round(to * bar); let all = ev; // notes before the seam, then the start of the loop again
  if (loop) { all = ev.filter((e) => e.bar < to); for (const e of ev) if (e.bar >= from && e.bar <= from + extra) all.push({ ...e, t: Math.max(0, e.t - F0 + T0) }); all = all.filter((e) => e.t < end + LAP); }
  all.sort((a, b) => a.t - b.t);
  return { ev: all, layers, meta: { id: score.id, sr: SR, bpm: score.bpm, bar, bars, from: loop ? from : null, to, end, seam: loop ? [Math.round((to + extra) * bar), Math.round((to + extra) * bar) - T0 + F0] : null, form: score.form.map((f) => ({ ...f })), layers, chunk: CHUNK, lap: LAP, chunks: Math.ceil(end / CHUNK) } };
}

// Adds x read at rate r, cubic interpolation.
function bend(x, out, p, r, g, i0, i1) { for (let i = i0; i < i1; i++) { const u = (p + i) * r, j = u | 0, f = u - j, a = j ? x[j - 1] : 0, b = x[j], c = x[j + 1], d = x[j + 2]; out[i] += g * (b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))); } }

// The same with a pitch that slides in: d semitones away at the start, home after T samples. Returns how far the reading point has moved off its line.
function slide(x, y, a, b, v, i0, i1) { const { r, sl, st } = v; let o = v.off; for (let i = i0; i < i1; i++) { const p = v.p + i, k = p < st ? 1 - p / st : 0, u = p * r + o, j = u | 0, f = u - j; if (k > 0) o += r * (2 ** (sl * k * k * (3 - 2 * k) / 12) - 1); if (j + 2 >= x.length) break; const q = j < 1 ? 1 : j, h = 0.5 * f; const A = x[q - 1], B = x[q], C = x[q + 1], D = x[q + 2]; a[i] += v.gl * (B + h * (C - A + f * (2 * A - 5 * B + 4 * C - D + f * (3 * (B - C) + D - A)))); const E = y[q - 1], F = y[q], G = y[q + 1], H = y[q + 2]; b[i] += v.gr * (F + h * (G - E + f * (2 * E - 5 * F + 4 * G - H + f * (3 * (F - G) + H - E)))); } v.off = o; }

// The hand on the main fader: form[i].db lifts or lowers a section; it moves over the half second before the section begins.
function fader({ form, bar, from, to }) {
  if (!form.some((f) => f.db)) return null; const S = []; let b = 0; for (const f of form) { S.push([b * bar, f.db || 0]); b += f.bars; }
  const d = (p) => { if (from !== null && p >= to * bar) p -= (to - from) * bar; let i = S.length - 1; while (i && p < S[i][0]) i--; return S[i][1]; };
  return (p) => { let s = 0; for (let k = 0; k < 8; k++) s += d(p + k * SR / 16); return s / 8; };
}

// Generator: yields often; emit(i, [[L, R] per layer]) for every finished chunk (CHUNK + LAP samples, floats).
export function* render(id, { print = 'sunset', lite = false, raw = false, trim, cap = 32e6, pool = null } = {}, emit, stats = {}) {
  const { ev, layers, meta } = plan(scoreOf(id), { lite }), base = id.split('@')[0], desk = new Desk({ layers, id: base, print, lite, raw, trim: trim ?? TRIM[base] ?? 0, period: meta.seam ? meta.seam[0] - meta.seam[1] : undefined });
  const use = new Map(); ev.forEach((e, i) => { const u = use.get(e.key); if (u) u.push(i); else use.set(e.key, [i]); }); const cache = new Map(); let mem = 0; Object.assign(stats, { notes: ev.length, unique: use.size, rendered: 0, noteMs: 0, peakMem: 0 });
  const spec = (e) => [e.inst, { midi: e.midi, dur: e.dur, vel: e.vel, art: e.art, to: e.to, sr: SR, seed: e.take }];
  const make = (e) => { const t = performance.now(); let r; try { r = renderNote(...spec(e)); } catch (x) { stats.error = e.key + ': ' + x; r = { L: new Float32Array(64), R: new Float32Array(64) }; } const d = performance.now() - t; stats.rendered++; stats.noteMs += d; stats.by = stats.by || {}; stats.by[e.inst] = (stats.by[e.inst] || 0) + d; return r; };
  const has = (k) => cache.has(k) || pool?.ready.has(k) || pool?.sent.has(k); let ahead = 0;
  const next = (i) => { ahead = Math.max(ahead, i); while (ahead < ev.length && has(ev[ahead].key)) ahead++; return pool.bytes < 12e6 && ev[ahead]; }; // the first note ahead that nobody works on
  const share = (i) => { let e; while (pool.free() && (e = next(i))) pool.send(e.key, spec(e)); };
  const fetch = (e, i, r) => {
    const u = use.get(e.key); while (u.length && u[0] <= i) u.shift();
    if (!u.length) { if (cache.delete(e.key)) mem -= r.L.length * 8; } else if (!cache.has(e.key)) {
      cache.set(e.key, r); mem += r.L.length * 8; while (mem > cap) { let k = null, far = -1; for (const c of cache.keys()) { const nx = use.get(c)[0] ?? 1e9; if (nx > far) { far = nx; k = c; } } mem -= cache.get(k).L.length * 8; cache.delete(k); ahead = i; }
    }
    if (mem > stats.peakMem) stats.peakMem = mem; return r;
  };
  const N = CHUNK + LAP, acc = layers.map(() => [new Float32Array(N), new Float32Array(N)]), live = [], soft = [new Float32Array(BLK), new Float32Array(BLK)]; let at = 0, chunk = 0; const total = meta.end + LAP + LATE, trim0 = desk.trim, ride = fader(meta);
  for (let pos = 0; pos < total; pos += BLK) { // pos counts desk time; what comes out is LATE samples older
    while (at < ev.length && ev[at].t < pos + BLK) {
      const e = ev[at]; let r = cache.get(e.key);
      if (!r) {
        if (pool) { share(at); while (!(r = pool.take(e.key)) && pool.sent.has(e.key)) { const q = next(at + 1); if (q) pool.put(q.key, make(q)); if (!q) stats.waits = (stats.waits || 0) + 1; yield q ? 0 : 'wait'; } if (r) { stats.rendered++; stats.pooled = (stats.pooled || 0) + 1; } }
        if (!r) { r = make(e); yield; }
      }
      fetch(e, at, r); at++; const a = (e.pan + 1) * Math.PI / 4, g = e.g * levelOf(e.inst) * (layers.length > 1 ? db(WEIGHT[e.layer]) : 1), s = desk.strip(e.layer, e.sec); live.push({ L: r.L, R: r.R, r: e.r, p: pos - e.t, sl: e.sl, st: e.st, off: 0, ex: e.ex, D: e.D, ac: e.art === 'ac', z: [0, 0], gl: g * Math.cos(a) * 1.414, gr: g * Math.sin(a) * 1.414, s });
    }
    for (const s of desk.strips) { s.x[0].fill(0); s.x[1].fill(0); }
    for (let k = live.length - 1; k >= 0; k--) {
      const v = live[k], to = v.s.x, [a, b] = v.ex ? soft : to, n = v.r === 1 ? v.L.length : Math.floor((v.L.length - 4) / v.r), i0 = v.p < 0 ? -v.p : 0, i1 = Math.min(BLK, n - v.p); v.s.on = true; if (v.sl) slide(v.L, v.R, a, b, v, i0, i1); else if (v.r !== 1) { bend(v.L, a, v.p, v.r, v.gl, i0, i1); bend(v.R, b, v.p, v.r, v.gr, i0, i1); } else for (let i = i0; i < i1; i++) { a[i] += v.L[v.p + i] * v.gl; b[i] += v.R[v.p + i] * v.gr; }
      if (v.ex) { // the breath of the note: level and colour
        const e0 = breath(Math.max(0, v.p) / v.ex, v.D, v.ac), e1 = breath(Math.max(0, v.p + BLK) / v.ex, v.D, v.ac), g0 = db(e0), dg = (db(e1) - g0) / BLK, al = 1 - Math.exp(-6.2832 * 11000 * 2 ** (e0 / 2.6) / SR);
        for (let q = 0; q < 2; q++) { const x = soft[q], y = to[q]; let z = v.z[q], g = g0; for (let i = 0; i < BLK; i++) { z += al * (x[i] - z); y[i] += z * g; g += dg; x[i] = 0; } v.z[q] = z; }
      }
      v.p += BLK; if (v.p >= n) { live[k] = live[live.length - 1]; live.pop(); }
    }
    if (ride) desk.trim = trim0 * db(ride(pos));
    desk.run(BLK);
    for (let done = 0; done < BLK;) { // the overlap belongs to this chunk and to the next one
      const o = pos + done - LATE; if (o < 0) { done = Math.min(BLK, LATE - pos); continue; }
      const c = o - chunk * CHUNK, n = Math.min(BLK - done, N - c); for (let l = 0; l < layers.length; l++) for (let s = 0; s < 2; s++) acc[l][s].set(desk.out[l][s].subarray(done, done + n), c);
      done += n; if (c + n === N) { emit(chunk, acc); chunk++; for (const p of acc) for (const x of p) { x.copyWithin(0, CHUNK); x.fill(0, LAP); } }
    }
    if ((pos / BLK) % 8 === 7) { if (pool) share(at); yield; }
  }
  if (chunk < meta.chunks) { emit(chunk, acc); chunk++; }
  Object.assign(stats, { yield: desk.yield?.max, gr: -20 * Math.log10(desk.lim.min), glue: desk.glue.max, comps: Object.fromEntries(Object.entries(desk.comps).map(([k, c]) => [k, +c.a.max.toFixed(1)])) }); return meta;
}

/* ---------- message side ---------- */
// in:  { cmd: 'queue', list: [{ key, id, print }], lite, calm } most wanted first; pieces that are no longer listed are
//      dropped; calm = a race is on and nothing is urgent: one helper, small pauses. { cmd: 'pool', ports } = helpers that render single notes,
//      { cmd: 'help', port } = be such a helper
// out: { t: 'head', key, meta }, { t: 'chunk', key, i, data, rate }, { t: 'done', key, speed, stats }, { t: 'fail', key, msg }
class Pool {
  constructor(ports) { this.on = true; this.ports = ports.map((p) => { const o = { p, n: 0 }; p.onmessage = (m) => { o.n--; const { key, L, R } = m.data; if (this.sent.delete(key) && L) this.put(key, { L, R }); }; return o; }); this.clear(); }
  clear() { this.ready = new Map(); this.sent = new Set(); this.bytes = 0; }
  list() { return this.on ? this.ports : this.ports.slice(0, 1); }
  free() { return this.list().some((o) => o.n < 8); }
  send(key, spec) { const o = this.list().reduce((a, b) => (b.n < a.n ? b : a)); o.n++; this.sent.add(key); o.p.postMessage({ key, spec }); }
  put(key, r) { if (this.ready.has(key)) return; this.ready.set(key, r); this.bytes += r.L.length * 8; }
  take(key) { const r = this.ready.get(key); if (r) { this.ready.delete(key); this.bytes -= r.L.length * 8; } return r; }
}
const help = (port) => { port.onmessage = (m) => { const { key, spec } = m.data; let r = {}; try { r = renderNote(...spec); BAND.clearCache?.(); } catch { /* the desk makes it and reports */ } port.postMessage({ key, L: r.L, R: r.R }, r.L ? (r.L.buffer === r.R.buffer ? [r.L.buffer] : [r.L.buffer, r.R.buffer]) : []); }; };
// Finished pieces are kept in the browser's own database, so the next start of the game does not compute them again. ver = this build;
// other builds are thrown out, and the pieces not heard for longest go when more than CAP bytes are kept. Any refusal only means no shelf.
const CAP = 115e6;
class Shelf {
  constructor(ver) {
    this.ver = ver; this.db = new Promise((ok, no) => { const r = indexedDB.open('confused-carts-music', 1); r.onupgradeneeded = () => { r.result.createObjectStore('piece'); r.result.createObjectStore('chunk'); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); setTimeout(no, 3000); });
    this.db.then((d) => { this.base = d; return this.tidy(true); }).catch(() => { this.off = true; });
  }
  async tx(mode, f) { const db = this.base || await this.db; return new Promise((ok, no) => { const t = db.transaction(['piece', 'chunk'], mode); let r = f(t.objectStore('piece'), t.objectStore('chunk')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); }
  drop(k) { return this.tx('readwrite', (p, c) => { p.delete(k); c.delete(IDBKeyRange.bound(k + '|', k + '|~')); }); }
  async tidy(first) {
    const all = await this.tx('readonly', (p) => p.getAll()) || []; let sum = 0; all.sort((a, b) => b.used - a.used); 
    for (const q of all) { if (q.id.startsWith(this.ver) && q.done && (sum += q.bytes) < CAP) continue; if (first || q.done) await this.drop(q.id); }
  }
  async find(key) { const id = this.ver + key, q = await this.tx('readonly', (p) => p.get(id)); if (!q?.done) return null; q.used = Date.now(); this.tx('readwrite', (p) => p.put(q, id)).catch(() => {}); return q; }
  read(key, a, b) { const k = (i) => `${this.ver}${key}|${String(i).padStart(4, '0')}`; return this.tx('readonly', (p, c) => c.getAll(IDBKeyRange.bound(k(a), k(b)))); }
  save(key, i, data) { if (this.off) return; if (!this.base) data = data.map((p) => p.map((u) => u && u.slice())); /* the caller gives its bytes away right after this */ const id = this.ver + key; this.tx('readwrite', (p, c) => { if (!i) p.put({ id, used: 0, bytes: 0 }, id); return c.put(data, `${id}|${String(i).padStart(4, '0')}`); }).catch(() => { this.off = true; }); }
  close(key, meta, n, bytes) { if (this.off) return; const id = this.ver + key; this.tx('readwrite', (p) => p.put({ id, meta, n, bytes, done: true, used: Date.now() }, id)).then(() => this.tidy()).catch(() => { this.off = true; }); }
}
export function serve(port, { slice = 12, yieldTo } = {}) {
  const jobs = new Map(); const looked = new Set(); let shelf = null, list = [], lite = false, calm = false, busy = false, pool = null, last = null;
  const moves = (d) => d.flat().filter(Boolean).map((u) => u.buffer);
  const bring = async (w, sk) => { // a piece from the shelf, a few chunks at a time
    const q = await shelf.find(sk); if (!q) return; port.postMessage({ t: 'head', key: w.key, meta: q.meta });
    for (let i = 0; i < q.n; i += 6) { const b = await shelf.read(sk, i, Math.min(q.n, i + 6) - 1); if (!list.some((x) => x.key === w.key)) return; if (b.length !== Math.min(6, q.n - i)) { await shelf.drop(shelf.ver + sk); return; } b.forEach((data, k) => port.postMessage({ t: 'chunk', key: w.key, i: i + k, data, rate: 40 }, moves(data))); }
    list = list.filter((x) => x.key !== w.key); looked.delete(w.key); port.postMessage({ t: 'done', key: w.key, speed: 99, ms: 0, stats: { shelf: true } });
  };
  const step = () => {
    const w = list[0]; if (!w) { busy = false; pool?.clear(); return; } const sk = `${lite ? 'lite ' : ''}${w.key}`;
    if (shelf && !shelf.off && !jobs.has(w.key) && !looked.has(w.key)) { looked.add(w.key); bring(w, sk).catch(() => { shelf.off = true; }).then(again); return; }
    let j = jobs.get(w.key), wait = 0; if (last !== w.key) { pool?.clear(); last = w.key; }
    try {
      if (!j) {
        const meta = plan(scoreOf(w.id), { lite }).meta; j = { ms: 0, sent: 0, bytes: 0, meta, sk, stats: {} }; jobs.set(w.key, j); port.postMessage({ t: 'head', key: w.key, meta });
        j.gen = render(w.id, { print: w.print, lite, cap: lite ? 10e6 : 18e6, pool }, (i, acc) => { const move = [], data = acc.map((p) => p.map((x) => { const u = pack(x); if (u) move.push(u.buffer); return u; })); shelf?.save(j.sk, i, data); for (const b of move) j.bytes += b.byteLength; j.sent++; port.postMessage({ t: 'chunk', key: w.key, i, data, rate: j.sent * CHUNK / SR / Math.max(0.01, (j.ms + performance.now() - j.t) / 1000) }, move); }, j.stats);
      }
      const t = j.t = performance.now(); let r; do { r = j.gen.next(); } while (!r.done && r.value !== 'wait' && performance.now() - t < slice); j.ms += performance.now() - t; wait = r.value === 'wait' ? 2 : 0; if (wait) j.ms += 2;
      if (r.done) { shelf?.close(j.sk, j.meta, j.sent, j.bytes); jobs.delete(w.key); looked.delete(w.key); list.shift(); port.postMessage({ t: 'done', key: w.key, speed: r.value.end / SR / (j.ms / 1000), ms: j.ms, stats: j.stats }); }
    } catch (e) { jobs.delete(w.key); list.shift(); port.postMessage({ t: 'fail', key: w.key, msg: String(e && e.stack || e).slice(0, 300) }); }
    if (calm || wait) setTimeout(step, calm ? 8 : 2); else again();
  };
  const again = yieldTo ? () => yieldTo(step) : (() => { const c = new MessageChannel(); c.port1.onmessage = step; return () => c.port2.postMessage(0); })();
  return (m) => {
    if (m.cmd === 'pool') { pool = new Pool(m.ports); return; } if (m.cmd === 'help') { help(m.port); return; } if (m.cmd !== 'queue') return;
    if (!shelf && m.ver && typeof indexedDB !== 'undefined') try { shelf = new Shelf(m.ver); } catch { /* not allowed here */ }
    list = m.list.slice(); for (const k of looked) if (!list.some((q) => q.key === k)) looked.delete(k); lite = !!m.lite; calm = !!m.calm; if (pool) pool.on = !calm; for (const k of jobs.keys()) if (!list.some((q) => q.key === k)) jobs.delete(k); if (!busy && list.length) { busy = true; again(); }
  };
}
const G = typeof self !== 'undefined' ? self : null;
if (G && typeof WorkerGlobalScope !== 'undefined' && G instanceof WorkerGlobalScope) { const h = serve(G); G.onmessage = (e) => h(e.data); }
else if (G && G.__ccMusicPort) G.__ccMusicPort(serve); // the page asked for the slow road
