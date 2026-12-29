// Renders the soundtrack in node with the code that ships. node test/music.mjs [ids|all] [--print=night] [--out=dir] [--lite]
// [--bars=n] [--stems] [--calibrate] [--json]. Prints loudness, true peak, six bands, width, mono loss, loop seam, memory, time.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { pathToFileURL } from 'url';
import { spawnSync } from 'child_process';
import { musicCode } from '../build.mjs';
import { SR, Eq, loudness, pack, unpack, LAYERS } from '../src/music/mix.js';
import { INST as INST0, TRIM as TRIM0 } from '../src/music/levels.js';
import { metrics, show } from './soundmetrics.mjs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k)); return a ? (a.includes('=') ? a.split('=')[1] : true) : d; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-music-')), f = path.join(tmp, 'w.mjs'); fs.writeFileSync(f, await musicCode({ format: 'esm', minify: false })); const M = await import(pathToFileURL(f).href);
const ALL = ['title', 'menu', 'count', 'eight', 'river', 'spine', 'final', 'lift', 'victory', 'defeat', 'soup', 'boss', 'seasons', 'big', 'dark', 'nowhere', 'ring', 'story', 'garage'], TARGET = { title: -17.4, menu: -17.6, count: -17.4, lift: -17.1, defeat: -17.7, story: -17.5, garage: -17.8 }; // every piece within 1.5 dB of every other; -16.8 for the rest
export const HEAVY = -16.8;
let ids = process.argv.slice(2).filter((a) => !a.startsWith('--')); if (!ids.length || ids[0] === 'all') ids = ALL;
const print = arg('print', 'sunset'), dir = arg('out', ''), lite = !!arg('lite'), f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
export function wav(file, L, R) { const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767))), 44 + i * 4); b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(R[i] * 32767))), 46 + i * 4); } fs.writeFileSync(file, b); }
// Renders a piece through the codec, as the page hears it.
export function piece(id, o = {}) {
  const st = {}, name = id === 'lift' ? 'lift@eight' : id, { meta } = M.plan(M.scoreOf(name), o), n = meta.end, stems = meta.layers.map(() => [new Float32Array(n + 64), new Float32Array(n + 64)]); let bytes = 0, first = 0, emitMs = 0; const t0 = performance.now(), buf = new Float32Array(meta.chunk + meta.lap);
  for (const _ of M.render(name, o, (i, acc) => { const t = performance.now(); if (!first && i === 5) first = t - t0; acc.forEach((p, l) => p.forEach((x, s) => { const u = pack(x); if (!u) return; bytes += u.length; unpack(u, buf); const at = i * meta.chunk; stems[l][s].set(buf.subarray(0, Math.min(meta.chunk, n + 64 - at)), at); })); emitMs += performance.now() - t; }, st)) if (o.stop && performance.now() - t0 > o.stop) break;
  const L = new Float32Array(n), R = new Float32Array(n); for (const [a, b] of stems) for (let i = 0; i < n; i++) { L[i] += a[i]; R[i] += b[i]; }
  const over = [new Float32Array(n + 64), new Float32Array(n + 64)]; for (const [a, b] of stems) for (let i = 0; i < n + 64; i++) { over[0][i] += a[i]; over[1][i] += b[i]; } // with the overlap the player fades across at the loop
  return { id, meta, st, stems, over, L, R, bytes, first, ms: performance.now() - t0 - emitMs, emitMs };
}
const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return 10 * Math.log10(s / (b - a) + 1e-12); };
export function report(p) {
  const { L, R, meta } = p, l = loudness(L, R), bands = [[20, 80], [80, 250], [250, 800], [800, 2500], [2500, 7000], [7000, 15000]].map(([a, b]) => { const x = Float32Array.from(L), y = Float32Array.from(R); new Eq([['hp', a, 0, 0.54], ['hp', a, 0, 1.31], ['lp', b, 0, 0.54], ['lp', b, 0, 1.31]]).run(x, y, x.length); return (10 * Math.log10((10 ** (rms(x) / 10) + 10 ** (rms(y) / 10)) / 2)); });
  const mid = L.map((x, i) => (x + R[i]) / 2), side = L.map((x, i) => (x - R[i]) / 2); let seam = null;
  if (meta.seam) { const [a, b] = meta.seam, w = 1600, d = (o) => { const e = new Float32Array(w); for (let i = 0; i < w; i++) e[i] = L[a - w - o + i] - L[b - w - o + i]; return rms(e) - rms(L, a - w - o, a - o); }; seam = [d(0), d(SR * 2)]; }
  let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const s = p.st; console.log(`${p.id.padEnd(8)}${(meta.end / SR).toFixed(0).padStart(4)} s  LUFS ${f1(l.lufs)} (max ${f1(l.max)})  peak ${f1(20 * Math.log10(peak))}  bands ${bands.map((b) => f1(b)).join(' ')}  side ${f1(rms(side) - rms(mid))}  mono ${f1(10 * Math.log10(10 ** (rms(mid) / 10) / ((10 ** (rms(L) / 10) + 10 ** (rms(R) / 10)) / 2)))}  ${seam ? 'seam ' + seam.map(f1).join('/') + '  ' : ''}limit ${f1(s.gr)} glue ${f1(s.glue)}`);
  console.log(`         ${(p.ms / 1000).toFixed(1)} s to render (${(meta.end / SR / p.ms * 1000).toFixed(1)}x), 6 s ready after ${(p.first / 1000).toFixed(1)} s, notes ${s.notes} (${s.unique} kinds, ${s.rendered} made, ${(s.noteMs / 1000).toFixed(1)} s), packed ${(p.bytes / 1e6).toFixed(1)} MB, note cache ${(s.peakMem / 1e6).toFixed(0)} MB; layers ${meta.layers.map((k, i) => k + ' ' + f1(loudness(...p.stems[i]).lufs)).join(', ')}`);
  const m = metrics(...p.over, meta); console.log('         ' + show(p.id, m));
  if (s.error) { console.log('         NOTE FAILED', s.error); process.exitCode = 1; }
  return { ...l, peak, bands, ...m };
}
export const truePeak = (file) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }).stderr || '';
if (arg('calibrate')) { // with ids: only those pieces and instruments that have no level yet, the rest stays as it is
  const only = process.argv.slice(2).some((x) => !x.startsWith('--')), inst = { ...(only ? INST0 : {}) }, trim = { ...(only ? TRIM0 : {}) }; for (const k of M.instruments) inst[k] ??= +M.refLevel(k).toFixed(1); Object.assign(M.INST, inst);
  for (const id of only ? ids : ALL) { let t = 0; for (let k = 0; k < 2; k++) { const p = piece(id, { trim: t, raw: k === 0 }); t += (TARGET[id] ?? HEAVY) - loudness(p.L, p.R).lufs; } trim[id] = +t.toFixed(1); console.log(id, trim[id]); }
  const j = (o) => '{ ' + Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ') + ' }', q = new URL('../src/music/levels.js', import.meta.url), head = fs.readFileSync(q, 'utf8').split('\n').slice(0, 2).join('\n'); fs.writeFileSync(q, `${head}\nexport const INST = ${j(inst)};\nexport const TRIM = ${j(trim)};\n`);
} else for (const id of ids) {
  const p = piece(id, { print, lite, cap: +arg("cap", 28) * 1e6 }), r = report(p); if (arg('by')) console.log('        ', Object.entries(p.st.by).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / 1000).toFixed(1)).join(', '), JSON.stringify(p.st.comps), 'bass gives way', f1(p.st.yield || 0));
  if (dir) { fs.mkdirSync(dir, { recursive: true }); const w = path.join(dir, `${id}${print === 'sunset' ? '' : '-' + print}.wav`); wav(w, p.L, p.R); if (arg('stems')) p.meta.layers.forEach((k, i) => wav(path.join(dir, `${id}-${k}.wav`), ...p.stems[i])); const o = truePeak(w); console.log('         ffmpeg:', [...o.matchAll(/^\s+(I|LRA|Peak):\s+(\S+ \S+)/gm)].slice(-3).map((m) => m[1] + ' ' + m[2]).join(', ')); }
}
fs.rmSync(tmp, { recursive: true, force: true });
