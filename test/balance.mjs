// Balance over every road, saved race by race so a run can stop and go on.
//   node test/balance.mjs <what> <file.jsonl> [per] [only]      runs the missing races with two workers, then prints the table
//   what: cars    equal computer drivers, `per` races on each road (each pair of races deals all twelve)
//         clumsy  a first timer (late thumbs, no drift, seldom a skill) on Gentle and Fair, per road and level
//         strong  a good bot on Sharp and Fierce, and the same bot put last at 40% of the race
//         modes   length and winners of every mode
//         table   print only
import { fork } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setPriority } from 'node:os';
import { Track, LANE, laneOf } from '../src/track.js';
import { Sim, DT } from '../src/sim.js';
import { ROSTER } from '../src/roster.js';
import { ROADS as MORE } from '../src/roads/index.js';
import { clamp, rng, sign } from '../src/core.js';
import { human } from './person.mjs';
import { EASE } from '../src/ai.js';
// for trying numbers without editing: EASE='[[...]]' LEVELS=0.55 node test/balance.mjs clumsy ...
if (process.env.EASE) EASE.splice(0, EASE.length, ...JSON.parse(process.env.EASE));

export const ROADS = ['eight', 'river', 'spine', ...Object.keys(MORE)];
const IDS = ROSTER.map((c) => c.id), mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0), pct = (v) => (v * 100).toFixed(1) + '%';
const tracks = {}, trk = (l, m = false) => (tracks[l + m] ||= new Track(l, m));
const STUN = (r) => r.spin > 0 || r.sticky > 0 || r.confuse > 0 || r.flat > 0 || r.held || r.flung > 0 || r.fall > 0 || r.slick > 0;
const deal = (k) => { const R = rng(k * 7919 + 13); return IDS.map((id) => [R(), id]).sort((a, b) => a[0] - b[0]).map((q) => q[1]); };

// Drive the race to the end, watching hits, control lost and time against the rail.
function watch(sim, { drive, me, atHalf } = {}) {
  const out = { stun: {}, hits: 0, twice: 0, stuck: 0, long: 0, falls: 0 }, last = [], open = []; let stuck = 0, moved = false;
  while (sim.phase !== 'done' && sim.t < 420 && !sim.r.every((r) => r.finished || r.out)) {
    if (drive && !me.finished) drive(sim, me);
    sim.step();
    if (atHalf && !moved && me.d > 0.4 * sim.laps * sim.L) { moved = true; atHalf(sim, me); }
    for (const e of sim.events) {
      if (e.type === 'hit') { out.hits++; if (sim.t - (last[e.r.i] ?? -99) < 3) out.twice++; last[e.r.i] = sim.t; open[e.r.i] ||= { kind: e.kind, t: 0, age: 0 }; }
      if (e.type === 'fall' && e.r === me) out.falls++;
    }
    sim.events.length = 0;
    for (let i = 0; i < sim.r.length; i++) { const q = open[i]; if (!q) continue; q.age += DT; if (STUN(sim.r[i]) && !(sim.r[i].fall > 0)) q.t += DT; else if (q.age > 0.05) { const k = q.kind; if (q.t > (out.stun[k] || 0)) out.stun[k] = +q.t.toFixed(2); if (q.t > 1.02) out.long++; open[i] = null; } }
    if (me && sim.t > 2 && !me.finished && !me.air && me.fall <= 0) { // pressed to the rail and hardly moving along it
      const F = sim.track.F(me.x), i = sim.track.idx(me.d), lx = me.x - laneOf(me.x) * LANE, lim = (lx > 0 ? F.wr[i] : F.wl[i]) - 1.7;
      if (Math.abs(lx) >= lim - 0.3 && me.v < 45) { stuck += DT; out.stuck = Math.max(out.stuck, +stuck.toFixed(2)); } else stuck = 0;
    }
  }
  return out;
}
export const rivals = (level, char, seed) => deal(seed).filter((c) => c !== char).slice(0, 5).map((c, i) => ({ char: c, kind: 'ai', skill: clamp(level + (i - 4) * 0.05, 0.08, 1) }));
function person(j) {
  const R = rng(j.k * 31 + 7), char = j.char || IDS.slice(0, 6)[Math.floor(R() * 6)];
  const sim = new Sim({ track: trk(j.road), seed: j.k * 101 + 7, level: j.level, density: j.level <= 0.25 ? 0 : 2, racers: [...rivals(j.level, char, j.k), { char, kind: 'human', assist: 0.6, autoGas: true }] });
  const me = sim.r[5], drive = human(j.bot === 'clumsy' ? { seed: j.k, lag: 0.3, noise: 0.14, clumsy: true } : { seed: j.k, lag: 0.12, noise: 0.04, timing: 0.03, drift: true, full: true });
  let was = 0;
  const atHalf = j.half ? (s, m) => { // put the person last, a few metres behind the last rival
    const low = Math.min(...s.r.filter((r) => r !== m && !r.finished).map((r) => r.d)); was = m.place; if (m.d > low - 8) m.d = low - 8; m.v = Math.min(m.v, 60);
  } : null;
  const w = watch(sim, { drive, me, atHalf }), res = sim.results();
  return { place: res.find((q) => q.i === 5).place, time: me.finished ? me.time : null, len: sim.t, gap: me.finished ? me.time - res[0].time : null, ...w, was };
}
function cars(j) {
  const d = deal(Math.floor(j.k / 2) * 1009 + ROADS.indexOf(j.road)), ids = j.k % 2 ? d.slice(6) : d.slice(0, 6);
  const R = rng(j.k * 17 + ROADS.indexOf(j.road)), grid = ids.map((c) => [R(), c]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  const sim = new Sim({ track: trk(j.road, !!((j.k >> 1) & 1)), seed: j.k * 101 + 7 + ROADS.indexOf(j.road) * 13, racers: grid.map((char) => ({ char, kind: 'ai', skill: 0.65 })) });
  const w = watch(sim), res = sim.results();
  return { ids: grid, order: res.map((r) => r.char), times: res.map((r) => +r.time.toFixed(1)), ...w };
}
function mode(j) {
  const laps = 3, R = rng(j.k * 5 + 3), skills = [0.45, 0.55, 0.65, 0.75, 0.85, 0.95].map((v) => [R(), v]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  const sim = new Sim({ track: trk(j.mode === 'ring' ? 'ring' : j.road), mode: j.mode === 'conquer' ? 'conquer' : j.mode, laps: j.mode === 'trial' ? 3 : laps, seed: j.k * 101 + 3, racers: deal(j.k).slice(0, j.mode === 'trial' ? 1 : 6).map((char, i) => ({ char, kind: 'ai', skill: skills[i] })) });
  const w = watch(sim), res = sim.results(), q = res;
  const margin = j.mode === 'coins' ? q[0].coins - q[1].coins : j.mode === 'conquer' ? q[0].rice - q[1].rice : j.mode === 'ring' ? (q[0].lives - q[1].lives) || (q[0].bumps - q[1].bumps) : q.length > 1 && q[1].time != null ? +(q[1].time - q[0].time).toFixed(2) : null;
  return { len: +sim.t.toFixed(1), skill: sim.r[res[0].i].skill, margin, hits: w.hits, done: sim.phase === 'done' || sim.r.every((r) => r.finished || r.out) };
}

function jobs(what, per, only) {
  const list = [], roads = only ? only.split(',') : ROADS;
  if (what === 'cars') for (let k = 0; k < per; k++) for (const road of roads) list.push({ key: `${road}:${k}`, road, k });
  if (what === 'clumsy') for (let k = 0; k < per; k++) for (const level of (process.env.LEVELS || '0.25,0.55').split(',').map(Number)) for (const road of roads) list.push({ key: `${level}:${road}:${k}`, road, level, bot: 'clumsy', k: k * 100 + ROADS.indexOf(road) });
  if (what === 'strong') for (let k = 0; k < per; k++) for (const [level, half] of [[0.95, 0], [0.55, 1], [0.75, 0], [0.75, 1]]) for (const road of roads) list.push({ key: `${level}:${half}:${road}:${k}`, road, level, half, bot: 'strong', k: k * 100 + ROADS.indexOf(road) });
  if (what === 'modes') for (let k = 0; k < per; k++) for (const m of ['race', 'knockout', 'confusion', 'coins', 'conquer', 'ring', 'trial']) for (const road of [roads[(k * 5) % roads.length]]) list.push({ key: `${m}:${k}`, mode: m, road, k: k + 1 });
  return list;
}
const RUN = { cars, clumsy: person, strong: person, modes: mode };

export function table(what, rows) {
  if (what === 'cars') {
    const win = {}, seen = {}, place = {}, road = {}; for (const id of IDS) win[id] = seen[id] = place[id] = 0;
    let hits = 0, twice = 0, long = 0; const stun = {};
    for (const r of rows) {
      win[r.order[0]]++; r.order.forEach((id, i) => (place[id] += i + 1)); for (const id of r.ids) seen[id]++;
      const R = (road[r.road] ||= { n: 0, w: {} }); R.n++; R.w[r.order[0]] = (R.w[r.order[0]] || 0) + 1;
      hits += r.hits; twice += r.twice; long += r.long; for (const k in r.stun) stun[k] = Math.max(stun[k] || 0, r.stun[k]);
    }
    console.log(rows.length, 'races');
    console.log('driver   share of wins  wins when racing  average place');
    for (const id of IDS) console.log(id.padEnd(8), pct(win[id] / rows.length).padStart(9), pct(win[id] / seen[id]).padStart(14), (place[id] / seen[id]).toFixed(2).padStart(13));
    console.log('most wins on each road:', Object.entries(road).map(([k, R]) => { const [id, n] = Object.entries(R.w).sort((a, b) => b[1] - a[1])[0]; return `${k} ${id} ${Math.round((n / R.n) * 100)}%`; }).join(', '));
    console.log('winner time by road:', Object.keys(road).map((k) => `${k} ${mean(rows.filter((r) => r.road === k).map((r) => r.times[0])).toFixed(0)}`).join(', '));
    console.log('hits per cart per race', (hits / rows.length / 6).toFixed(1), '| again within 3 s', pct(twice / hits), '| longer than 1 s', pct(long / hits), '| longest by kind', Object.entries(stun).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '));
  } else if (what === 'modes') {
    for (const m of [...new Set(rows.map((r) => r.mode))]) { const a = rows.filter((r) => r.mode === m), l = a.map((r) => r.len); console.log(m.padEnd(9), 'races', a.length, 'length', Math.min(...l).toFixed(0), 'to', Math.max(...l).toFixed(0), 'mean', mean(l).toFixed(0), 's | winner skill', mean(a.map((r) => r.skill)).toFixed(2), '(field 0.70), best two win', pct(mean(a.map((r) => r.skill >= 0.8))), '(luck 33%) | margin median', a.map((r) => r.margin).sort((p, q) => p - q)[a.length >> 1], '| unfinished', a.filter((r) => !r.done).length); }
  } else {
    for (const key of [...new Set(rows.map((r) => r.level + ':' + (r.half || 0)))].sort()) {
      const a = rows.filter((r) => r.level + ':' + (r.half || 0) === key), [level, half] = key.split(':');
      console.log('level', level, half === '1' ? 'from last at 40%' : '', 'races', a.length, '| first', pct(mean(a.map((r) => r.place === 1))), 'top three', pct(mean(a.map((r) => r.place <= 3))), 'average place', mean(a.map((r) => r.place)).toFixed(2), '| behind winner', mean(a.filter((r) => r.gap != null).map((r) => r.gap)).toFixed(1), 's | stuck worst', Math.max(...a.map((r) => r.stuck)).toFixed(1), 's, over 2 s in', a.filter((r) => r.stuck > 2).length, '| falls', mean(a.map((r) => r.falls)).toFixed(1), '| unfinished', a.filter((r) => r.time == null).length);
    }
    const bad = rows.filter((r) => r.stuck > 2); if (bad.length) console.log('stuck on', bad.map((r) => `${r.road} ${r.stuck}`).join(', '));
  }
}

const [what, file, per, only] = process.argv.slice(2);
const load = () => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((q) => JSON.parse(q)) : []);
if (what === 'worker') {
  process.on('message', (j) => { if (!j) process.exit(0); process.send({ ...j, ...RUN[j.what](j) }); });
  process.send('ready');
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (what !== 'table') {
    try { setPriority(10); } catch {}
    const have = new Set(load().map((r) => r.key)), todo = jobs(what, +per || 4, only).filter((j) => !have.has(j.key)), t0 = Date.now();
    let next = 0;
    await Promise.all([0, 1].map(() => new Promise((done) => { const c = fork(fileURLToPath(import.meta.url), ['worker']); c.on('message', (m) => { if (m !== 'ready') appendFileSync(file, JSON.stringify(m) + '\n'); if (next < todo.length) c.send({ ...todo[next++], what }); else c.send(null); }); c.on('exit', done); })));
    console.log(todo.length, 'new races in', ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  const rows = load(), w = rows[0]?.order ? 'cars' : rows[0]?.mode ? 'modes' : 'person';
  table(w, rows);
}
