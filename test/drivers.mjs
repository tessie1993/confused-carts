// The twelve drivers in numbers, no graphics.
//   node test/drivers.mjs [racesPerCourse] [processes] [skill]   balance: six random drivers a race, three roads, both ways round
//   node test/drivers.mjs skills [seeds] [id]                    one use from last place: places gained, warning, stun
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Track } from '../src/track.js';
import { Sim, DT } from '../src/sim.js';
import { ROSTER } from '../src/roster.js';
import { rng } from '../src/core.js';

const LAYS = ['eight', 'river', 'spine'], tracks = {}, trk = (l, m = false) => (tracks[l + m] ||= new Track(l, m)), IDS = ROSTER.map((c) => c.id), mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
let failed = 0; const check = (ok, text) => { console.log((ok ? 'ok   ' : 'FAIL ') + text); if (!ok) failed++; };
const STUN = (r) => r.spin > 0 || r.sticky > 0 || r.confuse > 0 || r.flat > 0 || r.held || r.flung > 0 || r.fall > 0 || r.slick > 0;

// Race k of the list: the road, the way round, six of the twelve and their grid order all come from k.
function race(k, skill) {
  const R = rng(k * 7919 + 13), lay = LAYS[k % 3], mirror = (k / 3) & 1, ids = IDS.map((id) => [R(), id]).sort((a, b) => a[0] - b[0]).slice(0, 6).map((q) => q[1]);
  const sim = new Sim({ track: trk(lay, !!mirror), seed: k * 101 + 7, racers: ids.map((char) => ({ char, kind: 'ai', skill })) });
  while (sim.phase !== 'done' && sim.t < 400 && !sim.r.every((r) => r.finished)) { sim.step(); sim.events.length = 0; }
  const res = sim.results(); return { ids, order: res.map((r) => r.char) };
}

async function balance(per, procs, skill) {
  const N = per * 6, here = fileURLToPath(import.meta.url), out = [], t0 = Date.now();
  await Promise.all(Array.from({ length: procs }, (_, p) => new Promise((done, fail) => { const c = fork(here, ['worker', String(p), String(procs), String(N), String(skill)]); c.on('message', (m) => out.push(...m)); c.on('exit', (code) => (code ? fail(new Error('worker ' + code)) : done())); })));
  const win = {}, seen = {}, place = {}; for (const id of IDS) win[id] = seen[id] = place[id] = 0;
  for (const { ids, order } of out) { win[order[0]]++; order.forEach((id, i) => (place[id] += i + 1)); for (const id of ids) seen[id]++; }
  console.log(out.length, 'races,', ((Date.now() - t0) / 1000).toFixed(0), 's');
  console.log('driver   share of wins  wins when racing  average place  races');
  for (const id of IDS) console.log(id.padEnd(8), ((win[id] / out.length) * 100).toFixed(1).padStart(8) + '%', ((win[id] / seen[id]) * 100).toFixed(1).padStart(15) + '%', (place[id] / seen[id]).toFixed(2).padStart(13), String(seen[id]).padStart(8));
  const share = IDS.map((id) => win[id] / out.length);
  check(share.every((s) => s >= 0.05 && s <= 0.12), `every driver wins 5 to 12% of races (${(Math.min(...share) * 100).toFixed(1)} to ${(Math.max(...share) * 100).toFixed(1)})`);
}

// The user starts last, 225 m (three and a half seconds) behind the leader, and uses the skill once. The same race without it is the yardstick.
function skills(N, only) {
  console.log('driver   places gained (with / without)  last to first  victims  least warning  longest stun');
  for (const c of ROSTER) {
    if (only && c.id !== only) continue; const gain = [], base = [], warns = [], stuns = []; let first = 0, firstOff = 0, victims = 0, used = 0;
    for (const lay of LAYS) for (let s = 1; s <= N; s++) {
      const R = rng(s * 31 + c.id.length), others = IDS.filter((q) => q !== c.id).map((id) => [R(), id]).sort((a, b) => a[0] - b[0]).slice(0, 5).map((q) => q[1]);
      const go = (use) => {
        const sim = new Sim({ track: trk(lay, s % 2 === 0), seed: s * 57, hazards: false, objects: false, items: false, racers: [c.id, ...others].map((char) => ({ char, kind: 'ai', skill: 0.7 })) }), me = sim.r[0];
        for (const r of sim.r) r.skCool = 1e9; sim.pads.length = sim.coins.length = 0; while (sim.t < 3) sim.step();
        const at = 260 + (s * 97) % 700; sim.r.forEach((r, i) => { r.d = at + (i ? i * 45 : 0); r.x = (i % 2 ? 1 : -1) * 2.5; r.v = 66; r.h = r.g = r.turbo = r.boosting = r.air = r.vh = r.psi = r.vx = r.mercy = r.drift = r.lap = 0; r.ki = 0.4; });
        if (use) { me.skCool = 0; me.ki = 3; }
        const t0 = sim.t, told = {}, stunAt = {}; let started = false, best = 6; sim.events.length = 0;
        while (sim.t < t0 + 14) {
          sim.step();
          if (me.act > 0) started = true; else if (started) { me.skCool = 1e9; me.ki = Math.min(me.ki, 1); }
          for (const e of sim.events) {
            if (e.type === 'ability' && e.r === me) told.all ??= sim.t;
            if (e.type === 'danger' && e.by === 0) told[e.r.i] ??= sim.t;
            if (e.r !== me && e.by === 0 && ['hit', 'swapped', 'yanked', 'dealt'].includes(e.type)) { victims++; warns.push(sim.t - Math.min(told[e.r.i] ?? sim.t, told.all ?? sim.t)); if (e.type === 'hit') stunAt[e.r.i] ??= { t: 0, on: true }; }
          }
          sim.events.length = 0;
          for (const i in stunAt) { const q = stunAt[i]; if (q.on) { if (STUN(sim.r[i])) q.t += DT; else if (q.t > 0.05) q.on = false; } }
          const ahead = sim.r.filter((r) => r !== me && r.d > me.d).length; if (sim.t < t0 + 10) best = Math.min(best, ahead + 1);
        }
        if (use) for (const i in stunAt) stuns.push(stunAt[i].t);
        return { place: sim.r.filter((r) => r !== me && r.d > me.d).length + 1, best, started };
      };
      const off = go(false), on = go(true); if (!on.started) continue; used++; gain.push(6 - on.place); base.push(6 - off.place); if (on.best === 1) first++; if (off.best === 1) firstOff++;
    }
    const least = warns.length ? Math.min(...warns) : null, long = stuns.length ? Math.max(...stuns) : 0;
    console.log(c.id.padEnd(8), `${mean(gain).toFixed(2)} / ${mean(base).toFixed(2)}`.padStart(20), `${((first / used) * 100).toFixed(0)}% / ${((firstOff / used) * 100).toFixed(0)}%`.padStart(20), (victims / used).toFixed(2).padStart(8), (least == null ? '-' : least.toFixed(2) + ' s').padStart(12), (long.toFixed(2) + ' s').padStart(13));
    check((first - firstOff) / used <= 0.1, `${c.id}: the skill alone takes last to first in ${(((first - firstOff) / used) * 100).toFixed(0)}% of uses (10% at most)`);
    if (c.extra) { check(least == null || least >= 0.6, `${c.id}: every victim is told 0.6 s ahead`); check(long <= 1.05, `${c.id}: nobody is out of control longer than 1 s`); }
  }
}

if (process.argv[2] === 'worker') {
  const [p, procs, N, skill] = process.argv.slice(3).map(Number), out = []; for (let k = p; k < N; k += procs) out.push(race(k, skill));
  process.send(out, () => process.exit(0));
} else {
  if (process.argv[2] === 'skills') skills(+process.argv[3] || 4, process.argv[4]); else await balance(+process.argv[2] || 60, +process.argv[3] || Math.max(1, Math.min(3, availableParallelism() - 1)), +process.argv[4] || 0.65);
  process.exitCode = failed ? 1 : 0;
}
