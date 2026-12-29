// The twists, measured. node test/twists.mjs [races per road]
import { Track, LAYOUTS, laneOf } from '../src/track.js'; import { Sim } from '../src/sim.js'; import { ROSTER } from '../src/roster.js'; import { FATES, KINDS, rules, PARCEL } from '../src/twists.js';
const N = +process.argv[2] || 6; // with 3 the share per cart is too much luck
let fails = 0; const ok = (v, what) => { if (!v) fails++; console.log((v ? '  ok   ' : '  FAIL ') + what); };
const avg = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1), med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)] ?? 0; };
const roads = ['eight', 'river', 'spine', ...Object.keys(LAYOUTS).filter((k) => !LAYOUTS[k].open && !['eight', 'river', 'spine'].includes(k)).slice(0, 3)];

function race(road, mirror, seed, extra = {}) {
  const track = new Track(road, mirror), racers = ROSTER.slice(0, 6).map((c, i) => ({ char: c.id, kind: 'ai', skill: 0.45 + ((i + seed) % 6) * 0.07 }));
  const sim = new Sim({ track, racers, seed, laps: 3, ...extra });
  const S = { passes: 0, drop: null, bang: null, hit: false, fate: null, pick: null, held: sim.r.map(() => 0), places: null, near: 0 };
  while (sim.phase !== 'done' && sim.t < 400) {
    sim.step();
    for (const e of sim.events) {
      if (e.type === 'parcel') { if (e.from < 0) S.drop = { t: sim.t, place: sim.r[e.to].place }; else S.passes++; }
      else if (e.type === 'parcelbang') S.bang = { i: e.r.i, place: e.r.place, t: sim.t };
      else if (e.type === 'hit' && e.kind === 'parcel') S.hit = true;
      else if (e.type === 'fate') S.fate = { a: e.a, b: e.b, t: sim.t };
      else if (e.type === 'fatepick') S.pick = { rule: e.rule, by: e.by, place: sim.r[e.by].place, t: sim.t };
    }
    sim.events.length = 0;
    if (sim.parcel) S.held[sim.parcel.i] += 1 / 120;
    for (const r of sim.r) if (!isFinite(r.d + r.x + r.h + r.v + r.vx)) throw new Error(`NaN ${road} ${seed}`);
  }
  S.sim = sim; return S;
}

const P = [], bangPlace = new Array(7).fill(0), bangChar = {}, pickChar = {}, pickPlace = new Array(7).fill(0), pickRule = {}; let drops = 0, fates = 0, picks = 0, n = 0, hitn = 0;
for (const road of roads) {
  const q = [];
  for (let k = 0; k < N * 2; k++) {
    const S = race(road, k % 2 === 1, 11 + k * 13 + road.length); n++;
    if (S.drop) drops++; if (S.fate) fates++;
    if (S.bang) { q.push(S.passes); P.push(S.passes); bangPlace[S.bang.place]++; const c = S.sim.r[S.bang.i].char.id; bangChar[c] = (bangChar[c] || 0) + 1; if (S.hit) hitn++; }
    if (S.pick) { picks++; const c = S.sim.r[S.pick.by].char.id; pickChar[c] = (pickChar[c] || 0) + 1; pickPlace[S.pick.place]++; pickRule[S.pick.rule] = (pickRule[S.pick.rule] || 0) + 1; }
  }
  console.log(`${road.padEnd(10)} passes ${q.join(' ')}`);
}
console.log(`races ${n}  dropped ${drops}  banged ${P.length}  passes median ${med(P)} mean ${avg(P).toFixed(1)}  in 6..14: ${(P.filter((v) => v >= 6 && v <= 14).length / P.length * 100).toFixed(0)}%`);
console.log('bang on place 1..6:', bangPlace.slice(1).join(' '), ' by cart:', JSON.stringify(bangChar), ' landed', hitn);
console.log(`gates ${fates}  chosen ${picks}  by cart ${JSON.stringify(pickChar)}  by place ${pickPlace.slice(1).join(' ')}  rules ${JSON.stringify(pickRule)}`);
ok(drops === n && P.length === n, 'the parcel comes once in every race and goes off');
ok(med(P) >= 6 && med(P) <= 14, `it changes hands 6 to 14 times (median ${med(P)})`);
ok(Math.max(...Object.values(bangChar)) / P.length < 0.34 && bangPlace.slice(1).filter((v) => v > 0).length >= 4, 'it goes off on all sorts of carts and places');
ok(fates === n && picks > n * 0.95, 'the gates stand and somebody drives through');
ok(Object.keys(pickChar).length >= 5 && Math.max(...Object.values(pickChar)) / picks < 0.4, 'different carts choose in different races');
{ let same = 0; for (let s = 0; s < 500; s++) { const [a, b] = rules(s), k = (x) => KINDS.findIndex((g) => g.includes(x)); if (k(a) === k(b)) same++; } ok(!same, 'the two gates never offer the same kind'); }
{ // switched off, and never where it should not be
  const has = (o) => { const sim = new Sim({ track: new Track('eight'), racers: ROSTER.slice(0, 6).map((c) => ({ char: c.id, kind: 'ai' })), ...o }); return [sim.tw.parcel, sim.tw.fate].map(Number).join(''); };
  ok(has({}) === '11' && has({ twists: false }) === '00' && has({ twist: 'none' }) === '00' && has({ twist: 'parcel' }) === '10' && has({ twist: 'fate' }) === '01' && has({ twist: 'both' }) === '11', 'the switches work');
  ok(has({ mode: 'trial' }) === '00' && has({ mode: 'coins' }) === '00' && has({ mode: 'knockout' }) === '00' && has({ first: true }) === '01' && has({ laps: 1 }) === '10', 'off in other modes, the first race and one lap races');
}
{ // magnets draw carts together, hiccups lift them. Only carts on the same lane count: a side road is its own lane, far off in x
  const rule = (id) => { const sim = new Sim({ track: new Track('eight'), racers: ROSTER.slice(0, 6).map((c) => ({ char: c.id, kind: 'ai', skill: 0.5 })), mode: 'race', seed: 3, twists: false, hazards: false, objects: false }); let spread = 0, air = 0, m = 0; while (sim.t < 40) { sim.rule = sim.t > 8 ? id : null; sim.step(); sim.events.length = 0; if (sim.t > 10 && sim.tick % 30 === 0) { for (const r of sim.r) { let low = 1e9; for (const o of sim.r) if (o !== r && laneOf(o.x) === laneOf(r.x)) low = Math.min(low, Math.hypot(sim.track.delta(r.d, o.d), o.x - r.x)); spread += Math.min(low, 60); if (r.air) air++; m++; } } } return { spread: spread / m, air: air / m }; };
  const a = rule(null), b = rule('magnet'), c = rule('hop');
  console.log(`nearest cart ${a.spread.toFixed(1)} m, with magnets ${b.spread.toFixed(1)} m; in the air ${(a.air * 100).toFixed(0)}%, with hiccups ${(c.air * 100).toFixed(0)}%`);
  ok(b.spread < a.spread * 0.85, 'magnets draw them together'); ok(c.air > a.air + 0.15, 'hiccups lift them');
}
{ const a = race('eight', false, 5), b = race('eight', false, 5); ok(a.sim.r.every((r, i) => r.d === b.sim.r[i].d && r.x === b.sim.r[i].x) && a.passes === b.passes && a.bang?.i === b.bang?.i, 'deterministic'); }
console.log(fails ? fails + ' FAILED' : 'all good'); process.exitCode = fails ? 1 : 0;
