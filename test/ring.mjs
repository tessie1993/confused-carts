// Bumper Ring, measured. node test/ring.mjs [rounds] [only: easy,middle,hard,weak,mid,good]
import { Track } from '../src/track.js'; import { Sim } from '../src/sim.js'; import { ROSTER } from '../src/roster.js'; import { edge } from '../src/ring.js';
const N = +process.argv[2] || 12, only = process.argv[3]?.split(',');
let fails = 0; const ok = (v, what) => { if (!v) fails++; console.log((v ? '  ok   ' : '  FAIL ') + what); };
const med = (a) => { a.sort((x, y) => x - y); return a[Math.floor(a.length / 2)] ?? 0; }, avg = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const track = [new Track('ring'), new Track('ring', true)];

export function round(seed, { level = 0.55, me = null, mirror = 0 } = {}) {
  const racers = ROSTER.slice(0, 6).map((c, i) => ({ char: c.id, kind: 'ai', skill: Math.min(1, Math.max(0.08, level + (((i + seed) % 6) - 2.5) * 0.06)) }));
  const k = seed % racers.length; if (me != null) racers[k] = { ...racers[k], kind: 'human', skill: me, assist: 0.6, autoGas: true };
  const sim = new Sim({ track: track[mirror], racers, mode: 'ring', seed, level }); const mine = me != null ? sim.r[k] : null; if (mine) mine.bot = true;
  const S = { falls: 0, self: 0, byMe: 0, meOff: 0, danger: sim.r.map(() => 0), spread: [], first: null }; const hot = sim.r.map(() => false);
  while (sim.phase !== 'done' && sim.t < 130) {
    sim.step();
    for (const e of sim.events) {
      if (e.type === 'lantern') { S.falls++; if (!(e.by >= 0)) S.self++; S.first ??= sim.t; }
      else if (e.type === 'bumped') { if (mine && e.by === mine.i) S.byMe++; }
      else if (e.type === 'ringout') { if (mine && e.by === mine.i) S.meOff++; }
    }
    sim.events.length = 0;
    // in danger: knocked about with the drop close by, or going over
    for (const r of sim.r) { const close = Math.min(edge(sim, 1) - r.x, edge(sim, -1) + r.x), h = !r.out && (r.fall > 0 || (r.bumpFor > 0.6 && close < 8) || close < 2); if (h && !hot[r.i]) S.danger[r.i]++; hot[r.i] = h; if (!isFinite(r.d + r.x + r.h + r.v)) throw new Error('NaN ' + seed); }
    if (sim.tick % 120 === 0 && sim.t > 0) { const a = sim.r.filter((r) => !r.out && r.fall <= 0); for (const r of a) { let n = 1e9; for (const o of a) if (o !== r) n = Math.min(n, Math.hypot(sim.track.delta(r.d, o.d), o.x - r.x)); if (n < 1e9) S.spread.push(n); } }
  }
  S.t = sim.t; S.win = sim.order[0]; S.mine = mine; S.sim = sim; return S;
}

const table = (label, o) => {
  const L = [], F = [], self = [], D = [], twice = [], sp = [], first = [], places = [], survive = [], lives = [], meOff = [], byMe = [], wins = {};
  for (let n = 0; n < N; n++) {
    const S = round(100 + n * 7, { ...o, mirror: n % 2 }); L.push(S.t); F.push(S.falls); self.push(S.falls ? S.self / S.falls : 0); D.push(...S.danger); twice.push(S.danger.filter((v) => v >= 2).length / 6); sp.push(med(S.spread)); first.push(S.first ?? 130); wins[S.win.char.id] = (wins[S.win.char.id] || 0) + 1;
    if (S.mine) { places.push(S.mine.place); survive.push(S.mine.outAt || S.t); lives.push(S.mine.lives); meOff.push(S.meOff); byMe.push(S.byMe); }
  }
  console.log(`${label.padEnd(18)} time ${med([...L]).toFixed(0)}s (${Math.min(...L).toFixed(0)}-${Math.max(...L).toFixed(0)}, <60: ${L.filter((v) => v < 60).length}, full: ${L.filter((v) => v >= 109.9).length})  falls ${avg(F).toFixed(1)}  own ${(avg(self) * 100).toFixed(0)}%  danger/cart ${avg(D).toFixed(1)}  2+ ${(avg(twice) * 100).toFixed(0)}%  nearest ${med(sp).toFixed(1)}m  first fall ${avg(first).toFixed(0)}s  wins ${Object.entries(wins).map(([k, v]) => k + ' ' + v).join(' ')}`);
  if (places.length) console.log(`${' '.repeat(19)}player: place ${avg(places).toFixed(1)}  rides ${avg(survive).toFixed(0)}s  lanterns ${avg(lives).toFixed(1)}  bumps ${avg(byMe).toFixed(1)}  sent over ${avg(meOff).toFixed(1)}  rounds with one over ${(meOff.filter((v) => v > 0).length / meOff.length * 100).toFixed(0)}%`);
  return { t: med(L), twice: avg(twice), self: avg(self), survive: avg(survive), place: avg(places), meOff: avg(meOff), byMe: avg(byMe) };
};
const RUNS = { easy: ['computers, easy', { level: 0.2 }], middle: ['computers, middle', { level: 0.55 }], hard: ['computers, hard', { level: 0.9 }], weak: ['weak player', { level: 0.35, me: 0.1 }], mid: ['middle player', { level: 0.55, me: 0.55 }], good: ['good player', { level: 0.55, me: 0.95 }] };
const R = {}; for (const [k, [label, o]] of Object.entries(RUNS)) if (!only || only.includes(k)) R[k] = table(label, o);
if (!only) {
  for (const k of ['easy', 'middle', 'hard']) { const q = R[k]; ok(q.t >= 60 && q.t <= 110.5, `${k}: a round lasts 60 to 110 s (${q.t.toFixed(0)})`); ok(q.twice > 0.85, `${k}: nearly every cart is in danger twice (${(q.twice * 100).toFixed(0)}%)`); ok(q.self < 0.15, `${k}: bumps decide it (own fault ${(q.self * 100).toFixed(0)}%)`); }
  ok(R.weak.survive > 45, `a weak player rides ${R.weak.survive.toFixed(0)} s`); ok(R.weak.byMe >= 3, `and lands ${R.weak.byMe.toFixed(1)} bumps`); ok(R.good.place < R.weak.place - 0.6, `skill counts: place ${R.good.place.toFixed(1)} against ${R.weak.place.toFixed(1)}`); ok(R.good.meOff > R.weak.meOff, 'a good player sends more over');
  const a = round(5), b = round(5); ok(a.sim.r.every((r, i) => r.d === b.sim.r[i].d && r.x === b.sim.r[i].x && r.lives === b.sim.r[i].lives), 'deterministic');
  console.log(fails ? fails + ' FAILED' : 'all good'); process.exitCode = fails ? 1 : 0;
}
