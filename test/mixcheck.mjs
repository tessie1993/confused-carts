// Who is heard in the mix? node test/mixcheck.mjs piece [...]: loudness of every instrument per section of the form, dry,
// in full and as a phone speaker plays it (little under 500 Hz), and how often the tune stands clear of the rest.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { pathToFileURL } from 'url';
import { musicCode } from '../build.mjs';
import { SR, Eq, LAYERS, db, kweigh } from '../src/music/mix.js';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-mix-')), f = path.join(tmp, 'w.mjs'); fs.writeFileSync(f, await musicCode({ format: 'esm', minify: false })); const M = await import(pathToFileURL(f).href);
const PHONE = [['hp', 500, 0, 0.6], ['pk', 3000, 3, 0.8], ['lp', 13000]], pad = (s, n) => String(s).padStart(n), lu = (x) => (x > 1e-9 ? 10 * Math.log10(x) - 0.7 : -99), show = (x) => (x < -60 ? '   .' : pad(x.toFixed(0), 4));
for (const id of process.argv.slice(2)) {
  const score = M.scoreOf(id), { ev, meta } = M.plan(score), n = Math.round(meta.bars * meta.bar), T = {}, one = {};
  for (const e of [...ev].sort((a, b) => (a.key < b.key ? -1 : 1))) {
    if (e.t >= n) continue; const k = e.layer + ' ' + e.inst, b = (T[k] ||= [new Float32Array(n), new Float32Array(n)]); if (one.k !== e.key) { one.k = e.key; one.r = M.renderNote(e.inst, { midi: e.midi, dur: e.dur, vel: e.vel, art: e.art, to: e.to, sr: SR, seed: e.take }); }
    const { L, R } = one.r, g = e.g * M.levelOf(e.inst) * (meta.layers.length > 1 ? db(M.WEIGHT[e.layer]) : 1), a = (e.pan + 1) * Math.PI / 4, m = Math.min(Math.floor((L.length - 2) / e.r), n - e.t), gl = g * Math.cos(a) * 1.414, gr = g * Math.sin(a) * 1.414;
    for (let i = 0; i < m; i++) { const u = i * e.r, j = u | 0, q = u - j; b[0][e.t + i] += (L[j] + (L[j + 1] - L[j]) * q) * gl; b[1][e.t + i] += (R[j] + (R[j + 1] - R[j]) * q) * gr; }
  }
  let bar = 0; const sec = score.form.map((s) => { const a = Math.round(bar * meta.bar); bar += s.bars; return [s.name, a, Math.round(bar * meta.bar)]; }), ks = Object.keys(T).sort((a, b) => LAYERS.indexOf(a.split(' ')[0]) - LAYERS.indexOf(b.split(' ')[0])), sum = { f: sec.map(() => 0), p: sec.map(() => 0) }, H = SR / 20 | 0;
  console.log(`\n${id}: LUFS per section, dry; right half: on a phone speaker\n${''.padEnd(22)}${sec.map((s) => pad(s[0].slice(0, 4), 5)).join('')}   |${sec.map((s) => pad(s[0].slice(0, 4), 5)).join('')}`);
  const P = {}; for (const k of ks) { const [L, R] = T[k], pow = (x, y, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i] + y[i] * y[i]; return s / (b - a); }, [a, b] = kweigh(L, R), f1 = sec.map((s) => pow(a, b, s[1], s[2])); new Eq(PHONE).run(L, R, n); const p1 = sec.map((s) => pow(L, R, s[1], s[2])); P[k] = [L, R]; f1.forEach((v, i) => { sum.f[i] += v; sum.p[i] += p1[i]; }); console.log(k.padEnd(22) + f1.map((v) => ' ' + show(lu(v))).join('') + '   |' + p1.map((v) => ' ' + show(lu(v))).join('')); }
  console.log('sum'.padEnd(22) + sum.f.map((v) => ' ' + show(lu(v))).join('') + '   |' + sum.p.map((v) => ' ' + show(lu(v))).join(''));
  // the tune against the rest in 14 bands above 400 Hz: share of time in which its best band wins
  const lead = ks.filter((k) => k.startsWith('lead')), B = Array.from({ length: 14 }, (_, i) => 400 * 2 ** (i / 3)), en = (list, fc) => { const o = new Float64Array(n / H | 0); const L = new Float32Array(n), R = new Float32Array(n); for (const k of list) for (let i = 0; i < n; i++) { L[i] += P[k][0][i]; R[i] += P[k][1][i]; } new Eq([['hp', fc / 1.12], ['hp', fc / 1.12], ['lp', fc * 1.12], ['lp', fc * 1.12]]).run(L, R, n); for (let w = 0; w < o.length; w++) { let s = 0; for (let i = w * H; i < (w + 1) * H; i++) s += L[i] ** 2 + R[i] ** 2; o[w] = s / H; } return o; };
  if (lead.length) { const best = new Float64Array(n / H | 0).fill(-99), on = new Float64Array(n / H | 0); for (const fc of B) { const a = en(lead, fc), b = en(ks.filter((k) => !k.startsWith('lead')), fc); for (let w = 0; w < best.length; w++) { on[w] += a[w]; best[w] = Math.max(best[w], a[w] > 1e-7 ? 10 * Math.log10(a[w] / (b[w] + 1e-9)) : -99); } }
    console.log('tune clear by dB (median, worst tenth)'.padEnd(40) + sec.map((s) => { const q = []; for (let w = Math.ceil(s[1] / H); w < Math.floor(s[2] / H); w++) if (on[w] > 1e-6) q.push(best[w]); q.sort((x, y) => x - y); return q.length ? `${s[0]} ${q[q.length >> 1].toFixed(0)}/${q[q.length / 10 | 0].toFixed(0)}` : s[0] + ' -'; }).join('  ')); }
}
fs.rmSync(tmp, { recursive: true, force: true });
