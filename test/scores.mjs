// Checks every score: format, ranges, lengths, density, clashes on strong beats, repeats, voice leading, sense of each layer.
// node test/scores.mjs [id ...] [--sketch] : --sketch also writes /tmp/w2/music/sketch/<id>.wav (plain tones) and <id>.png (piano roll).
import fs from 'node:fs'; import zlib from 'node:zlib';
import { RANGE, DRUMS, MONO, VL, voices } from '../src/music/theory.js';
import { themeP } from '../src/music/scores/_themes.js';
const args = process.argv.slice(2), sketch = args.includes('--sketch'), full = args.includes('-v'), ids = args.filter((a) => a[0] !== '-');
const ALL = ['title', 'menu', 'eight', 'river', 'spine', 'final', 'count', 'victory', 'defeat', 'soup', 'boss', 'seasons', 'big', 'dark', 'nowhere', 'ring', 'story', 'garage'], RACE = ['eight', 'river', 'spine', 'soup', 'boss', 'seasons', 'big', 'dark', 'nowhere'];
const WANT = { title: [60, 200], menu: [45, 120], eight: [95, 160], river: [95, 160], spine: [95, 160], final: [45, 90], count: [3, 9], victory: [9, 14], defeat: [8, 12], soup: [95, 160], boss: [95, 160], seasons: [95, 160], big: [95, 160], dark: [95, 160], nowhere: [95, 160], ring: [45, 90], story: [45, 90], garage: [45, 90] };
const ARTS = ['n', 'st', 'lg', 'ac', 'tr', 'sl', 'mu', 'ei', 'ho', 'ha', 'yo'], LAYERS = ['base', 'drums', 'drive', 'lead', 'choir'];
let INST = null; try { INST = (await import('../src/music/instruments.js')).INSTRUMENTS; } catch { /* not joined yet */ }
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], nm = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
let bad = 0; const fail = (id, s) => { bad++; console.log('  FAIL ' + id + ': ' + s); };

// voice leading of the shared progressions: no parallel fifths or octaves, mean step small
for (const [k, p] of Object.entries(themeP)) {
  const vc = voices(p, { n: 4, lo: 50, hi: 74 }); let par = 0, mv = 0, big = 0;
  for (let i = 1; i < vc.length; i++) for (let a = 0; a < 4; a++) { const d = Math.abs(vc[i].v[a] - vc[i - 1].v[a]); mv += d; if (d > 7) big++; for (let b = a + 1; b < 4; b++) { const x = vc[i - 1].v[b] - vc[i - 1].v[a], y = vc[i].v[b] - vc[i].v[a]; if (vc[i].v[a] !== vc[i - 1].v[a] && ((x % 12 === 7 && y % 12 === 7) || (x % 12 === 0 && y % 12 === 0))) par++; } }
  const mean = mv / (vc.length - 1) / 4; console.log(`voices ${k}: ${par} parallels, mean step ${mean.toFixed(2)}, leaps over a fifth ${big}`); if (par > 0 || mean > 3.2 || big) fail(k, 'voice leading');
}
for (const id of ids.length ? ids : ALL) {
  let s; Object.assign(VL, { par: 0, steps: 0, sum: 0, where: [] }); try { s = (await import(`../src/music/scores/${id}.js`)).default; } catch (e) { fail(id, e.message); continue; }
  const bars = s.form.reduce((a, f) => a + f.bars, 0), spb = 60 / s.bpm, secs = bars * 4 * spb, loopS = (s.loop[1] - s.loop[0]) * 4 * spb, beats = bars * 4;
  if (s.id !== id || !s.key || !(s.tail >= 0) || !s.parts.length) fail(id, 'header'); if (JSON.stringify(s).includes('null')) fail(id, 'null in data');
  if (secs < WANT[id][0] || secs + s.tail > WANT[id][1] + 8) fail(id, 'length ' + secs.toFixed(1)); if (RACE.includes(id) && loopS < 90) fail(id, 'loop only ' + loopS.toFixed(1)); if (s.loop[0] < 0 || s.loop[1] > bars) fail(id, 'loop');
  let N = 0; const ev = [];
  s.parts.forEach((p, pi) => {
    if (!RANGE[p.inst] || !LAYERS.includes(p.layer)) fail(id, 'part ' + p.inst + '/' + p.layer); let end = -1, prev = -1; const R = INST?.[p.inst] || {}; const lo = R.lo ?? RANGE[p.inst][0], hi = R.hi ?? RANGE[p.inst][1]; let out = 0;
    for (const n of p.notes) {
      const [b, bt, len, m, v, a, to] = n, t = b * 4 + bt; N++;
      if (![b, bt, len, m, v].every(Number.isFinite) || !ARTS.includes(a) || len <= 0 || v <= 0 || v > 1 || b >= bars || bt < 0 || bt >= 4.001 || t < prev - 1e-6 || (a === 'sl') !== (to !== undefined)) { fail(id, `${p.inst} note ${JSON.stringify(n)}`); break; }
      if (m < lo || m > hi || (R.arts && !R.arts.includes(a))) out++; if (MONO.has(p.inst) && t < end - 1e-3) { fail(id, p.inst + ' overlaps at bar ' + b); break; }
      prev = t; end = t + len; ev.push({ t, len, m, v, a, to, p, pi, d: DRUMS.has(p.inst) });
    }
    if (out) fail(id, `${p.inst}/${p.layer}: ${out} notes outside ${nm(lo)}-${nm(hi)} or with an unknown articulation`);
  });
  // clashes: sustained notes a semitone (or a minor ninth) apart on beats 1 and 3
  let clash = 0; const where = [];
  for (let t = 0; t < beats; t += 2) { const on = ev.filter((e) => !e.d && e.len >= 0.4 && e.t <= t + 0.02 && e.t + e.len > t + 0.2 && e.v > 0.25); let c = null; for (const x of on) for (const y of on) if (y.m - x.m === 1 || y.m - x.m === 13) c = c || `bar ${t / 4} ${x.p.inst}/${x.p.layer} ${nm(x.m)} - ${y.p.inst}/${y.p.layer} ${nm(y.m)}`; if (c) { clash++; where.push(c); } }
  const cl = clash / (beats / 2); if (cl > 0.06) fail(id, `clashes on ${(cl * 100).toFixed(1)}% of strong beats`);
  // repeats: identical bars (pitched material and everything) and identical 4-bar blocks
  const sig = (b, f) => ev.filter((e) => e.t >= b * 4 - 1e-6 && e.t < b * 4 + 4 - 1e-6 && f(e)).map((e) => `${e.pi},${(e.t - b * 4).toFixed(2)},${e.m},${e.len.toFixed(2)}`).join(';');
  const seen = new Map(); let same = 0, blocks = 0; const sigs = []; for (let b = 0; b < bars; b++) { const x = sig(b, () => true); sigs.push(x); if (x && seen.has(x)) same++; seen.set(x, b); }
  for (let b = 0; b + 4 <= bars; b += 4) for (let q = 0; q < b; q += 4) if (sigs.slice(b, b + 4).join() === sigs.slice(q, q + 4).join()) blocks++;
  if (same / bars > 0.12 || blocks) fail(id, `${same} repeated bars, ${blocks} repeated 4-bar blocks`);
  // room for engines: share of beats with a held fundamental between 1 and 3 kHz; density
  let high = 0, poly = 0; for (let t = 0; t < beats; t++) { if (ev.some((e) => !e.d && e.m >= 84 && e.m <= 102 && e.t < t + 1 && e.t + e.len > t)) high++; poly = Math.max(poly, ev.filter((e) => e.t <= t + 0.01 && e.t + e.len > t + 0.02).length); }
  const per = LAYERS.map((l) => ev.filter((e) => e.p.layer === l).length / bars), dens = []; for (let b = 0; b < bars; b++) dens.push(ev.filter((e) => e.t >= b * 4 && e.t < b * 4 + 4).length);
  if (high / beats > 0.6) fail(id, `1-3 kHz busy ${(100 * high / beats).toFixed(0)}% of beats`); if (Math.max(...dens) > 190) fail(id, 'bar with ' + Math.max(...dens) + ' notes');
  // the base alone must carry pulse, harmony and a low end; an empty bar is only right as a planned silence
  if (id !== 'count') { const base = ev.filter((e) => e.p.layer === 'base'); let empty = 0, noLow = 0; for (let b = 0; b < bars; b++) { const x = base.filter((e) => e.t < b * 4 + 4 && e.t + e.len > b * 4); if (!x.length) empty++; if (!x.some((e) => !e.d && e.m <= 57)) noLow++; } if (empty > 1) fail(id, empty + ' bars of base are empty'); if (noLow / bars > 0.3) fail(id, `no low end in the base for ${noLow} of ${bars} bars`); }
  console.log(`${id}: ${secs.toFixed(1)} s, loop ${loopS.toFixed(1)} s, ${N} notes, max ${poly} voices, per bar ${LAYERS.map((l, i) => l + ' ' + per[i].toFixed(0)).join(', ')}, clash ${(cl * 100).toFixed(1)}%, same bars ${same}, 1-3 kHz ${(100 * high / beats).toFixed(0)}%, voice leading ${VL.par} parallels in ${VL.steps} steps, mean ${(VL.sum / (VL.steps || 1)).toFixed(1)}, different notes ${new Set(ev.map((e) => [e.p.inst, e.m, e.len.toFixed(2), e.v, e.a, e.to].join())).size}`);
  if (VL.par / (VL.steps || 1) > 0.03) fail(id, 'parallel fifths or octaves: ' + [...new Set(VL.where)].slice(0, 8).join(' '));
  if (full) { if (VL.par) console.log('  parallels ' + [...new Set(VL.where)].join(' ')); console.log('  sections ' + s.form.reduce((a, f) => { a.o.push(f.name + ' ' + (dens.slice(a.b, a.b + f.bars).reduce((x, y) => x + y, 0) / f.bars).toFixed(0)); a.b += f.bars; return a; }, { b: 0, o: [] }).o.join(', ')); where.slice(0, 24).forEach((w) => console.log('  ' + w)); }
  if (sketch) { fs.mkdirSync('/tmp/w2/music/sketch', { recursive: true }); wav(s, ev, `/tmp/w2/music/sketch/${id}.wav`); roll(s, ev, bars, `/tmp/w2/music/sketch/${id}.png`); }
}
console.log(bad ? bad + ' problems' : 'all scores fine'); process.exitCode = bad ? 1 : 0;

function wav(s, ev, file) {
  const sr = 22050, k = 60 / s.bpm, T = Math.ceil((s.form.reduce((a, f) => a + f.bars, 0) * 4 * k + s.tail) * sr), L = new Float32Array(T), Rr = new Float32Array(T);
  let seed = 1; const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) / 2147483648);
  for (const e of ev) {
    const pluck = /koto|shami|biwa|bells|spic|arp/.test(e.p.inst), noise = /hats|cymbal|snare|shime|kane|hyoshi|riser|shout/.test(e.p.inst), i0 = Math.round(e.t * k * sr), d = e.d ? 0.35 : e.len * k + 0.08, n = Math.min(T - i0, Math.ceil(d * sr)), f = 440 * 2 ** ((e.m - 69) / 12) / sr * 2 * Math.PI, g = 0.09 * e.v * e.v * e.p.gain, gl = g * (1 - e.p.pan) , gr = g * (1 + e.p.pan); let ph = 0, z = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, env = Math.min(1, t / (pluck || e.d ? 0.003 : 0.03)) * Math.min(1, (d - t) / 0.06) * (e.d ? Math.exp(-t * 11) : pluck ? Math.exp(-t * 4) : 1); const r = e.to ? 2 ** ((e.to - e.m) / 12 * Math.min(1, i / n * 1.6)) : 1; ph += f * r * (e.d ? 1 + 0.8 * Math.exp(-t * 40) : 1); z = z * 0.5 + rnd() * 0.5; const x = (noise ? z : e.d ? 2 * Math.sin(ph) : Math.sin(ph) + 0.45 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph)) * env; L[i0 + i] += x * gl; Rr[i0 + i] += x * gr; }
  }
  let pk = 0; for (let i = 0; i < T; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(Rr[i])); const b = Buffer.alloc(44 + T * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + T * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(T * 4, 40);
  for (let i = 0; i < T; i++) { b.writeInt16LE(Math.round(L[i] / pk * 29000), 44 + i * 4); b.writeInt16LE(Math.round(Rr[i] / pk * 29000), 46 + i * 4); } fs.writeFileSync(file, b);
}
function roll(s, ev, bars, file) {
  const PER = 18, px = 18, W = PER * 4 * px, lanes = [...DRUMS], H1 = 72 * 3 + lanes.length * 5 + 14, rows = Math.ceil(bars / PER), H = rows * H1, im = Buffer.alloc(W * H * 3, 18);
  const box = (x0, y0, w, h, c, a = 1) => { for (let y = Math.max(0, y0 | 0); y < Math.min(H, y0 + h); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(W, x0 + w); x++) for (let i = 0; i < 3; i++) { const o = (y * W + x) * 3 + i; im[o] = im[o] * (1 - a) + c[i] * a; } };
  for (let b = 0; b < bars; b++) for (let q = 0; q < 4; q++) box((b % PER) * 4 * px + q * px, ((b / PER) | 0) * H1, 1, H1 - 4, q ? [36, 36, 44] : [90, 90, 100]);
  let b0 = 0; s.form.forEach((f, i) => { for (let b = b0; b < b0 + f.bars; b++) box((b % PER) * 4 * px + 1, ((b / PER) | 0) * H1, 4 * px - 1, 7, [60 + 190 * f.energy, 90, 200 - 150 * f.energy].map((x) => x * (i % 2 ? 1 : 0.7))); b0 += f.bars; });
  const C = { base: [90, 170, 230], drums: [220, 200, 120], drive: [230, 90, 80], lead: [255, 230, 60], choir: [190, 120, 240] };
  for (const e of [...ev].sort((a, b) => (a.p.layer === 'lead') - (b.p.layer === 'lead'))) { let t = e.t, left = e.len; while (left > 1e-6) { const row = Math.floor(t / 4 / PER), end = (row + 1) * PER * 4, l = Math.min(left, end - t), x = (t - row * PER * 4) * px, y = row * H1 + 8; if (row >= rows) break; if (e.d) box(x, y + 72 * 3 + 2 + lanes.indexOf(e.p.inst) * 5, e.a === 'tr' ? l * px : 3, 4, C[e.p.layer], 0.25 + 0.75 * e.v); else box(x, y + (100 - e.m) * 3, Math.max(2, l * px - 1), 3, C[e.p.layer], 0.35 + 0.65 * e.v); t += l; left -= l; } }
  const raw = Buffer.alloc(H * (W * 3 + 1)); for (let y = 0; y < H; y++) im.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  const ch = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4); d.copy(o, 8); o.writeUInt32BE(zlib.crc32(o.subarray(4, 8 + d.length)), 8 + d.length); return o; }, hd = Buffer.alloc(13); hd.writeUInt32BE(W, 0); hd.writeUInt32BE(H, 4); hd[8] = 8; hd[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]));
}
