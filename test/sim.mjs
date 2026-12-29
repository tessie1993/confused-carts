// Race checks in numbers, no graphics.
//   node test/sim.mjs [layouts] [modes]   one computer race per course, with event counts
//   node test/sim.mjs human               a person-like driver with slow thumbs: falls, walls, what drifting is worth
//   node test/sim.mjs rivals [seeds]      finishing times and blunders by skill
//   node test/sim.mjs routes              side roads against the main road, and who takes them
//   node test/sim.mjs pack                rivals around a person-like driver
//   node test/sim.mjs balance [seeds] [skill]   wins per cart at equal skill, hits and gifts by place, stun
//   node test/sim.mjs ki [seeds]          where a player's ki comes from and where it goes
//   node test/sim.mjs skills [seeds]      what each skill is worth to its user and costs its victims
//   node test/sim.mjs gifts               odds, hit rates, and that no button press is lost
//   node test/sim.mjs story [seeds]       which goals of the story a newcomer and a good drifter reach
//   node test/sim.mjs drama [seeds]       passes, first race, last lap, finish
import { Track } from '../src/track.js';
import { Sim, DT, DRIFT, GIFT_KEYS } from '../src/sim.js';
import { ROSTER } from '../src/roster.js';
import { fmtTime, rng } from '../src/core.js';
import { human } from './person.mjs';
const args = process.argv.slice(2), LAYS = ['eight', 'river', 'spine'], mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const tracks = {}, trk = (l, m = false) => tracks[l + m] ||= new Track(l, m);
let failed = 0; const check = (ok, text) => { console.log((ok ? 'ok   ' : 'FAIL ') + text); if (!ok) failed++; };
function run(sim, driver, onEv) {
  while (sim.phase !== 'done' && sim.t < 400) { if (driver && !sim.r[0].finished) driver(sim, sim.r[0]); sim.step(); if (onEv) for (const e of sim.events) onEv(e); sim.events.length = 0; }
}
function solo(lay, mirror, seed, opt, { hazards = false, assist = 0.6, char = 'crane' } = {}) {
  const sim = new Sim({ track: trk(lay, mirror), seed, racers: [{ char, kind: 'human', assist, autoGas: true }], hazards, objects: hazards, items: hazards }); if (char === 'crane') sim.r[0].skCool = 1e9;
  const ev = {}; run(sim, human({ seed, ...opt }), (e) => { if (e.type === 'fall') console.log('fall at', lay, mirror, seed, JSON.stringify(opt), 't', sim.t.toFixed(1), 's', (sim.r[0].d % sim.L).toFixed(0), 'x', sim.r[0].x.toFixed(1), 'v', sim.r[0].v.toFixed(0)); ev[e.type] = (ev[e.type] || 0) + 1; });
  return { time: sim.r[0].finished ? sim.r[0].time : 999, ev };
}
// Computer field on a shuffled grid; skills follow the carts, not the grid slots.
function field(lay, mirror, seed, skill, look) {
  const R = rng(seed * 31 + 5), order = ROSTER.map((c) => [R(), c.id]).sort((a, b) => a[0] - b[0]).slice(0, 6).map(([k, id], i) => [k, id, i]); // six of the twelve, by seed
  const sim = new Sim({ track: trk(lay, mirror), seed, racers: order.map(([, char, i]) => ({ char, kind: 'ai', skill: typeof skill === 'number' ? skill : skill[i] })) });
  const ev = []; if (look) { const step = sim.step; sim.step = function () { step.call(this); look(this); }; } run(sim, null, (e) => ev.push(e)); return { sim, ev };
}

// One person among five rivals on Fair, the player at the back of the grid.
const party = (lay, s, { char = 'crane', level = 0.55, first = false } = {}) => new Sim({ track: trk(lay), seed: s * 19 + 2, level, first, racers: [...SIX.filter((c) => c.id !== char).slice(0, 5).map((c, i) => ({ char: c.id, kind: 'ai', skill: level - 0.2 + i * 0.05 })), { char, kind: 'human', assist: 0.6, autoGas: true }] });
const SIX = ROSTER.slice(0, 6);
const STUN = (r) => r.spin > 0 || r.sticky > 0 || r.confuse > 0 || r.flat > 0 || r.held || r.flung > 0 || r.fall > 0 || r.slick > 0;

if (args[0] === 'ki') {
  const N = +args[1] || 3, L = {};
  for (const [name, opt, lo, hi] of [['drifter', { drift: true, full: true }, 15, 21], ['non-drifter', { full: true }, 9, 14]]) {
    const by = {}; let full = 0, n = 0, boost = 0, races = 0, skills = 0, stun = 0, time = 0;
    for (const lay of LAYS) for (let s = 1; s <= N; s++) for (const char of ['crane', 'fox', 'beetle']) {
      const sim = party(lay, s, { char }), me = sim.r[5], drive = human({ seed: s, ...opt }); races++;
      while (sim.phase !== 'done' && sim.t < 400 && !me.finished) { drive(sim, me); sim.step(); for (const e of sim.events) if (e.type === 'ability' && e.r === me) skills++; sim.events.length = 0; if (sim.t > 0) { n++; if (me.ki >= 2.99) full++; if (me.boosting) boost += DT; if (STUN(me)) stun += DT; } }
      time += sim.t; for (const k in me.kiBy) by[k] = (by[k] || 0) + me.kiBy[k];
    }
    const sum = Object.values(by).reduce((a, b) => a + b, 0) / races, top = Object.entries(by).sort((a, b) => b[1] - a[1]);
    console.log(name, 'ki per race', sum.toFixed(1), '|', top.map(([k, v]) => `${k} ${(v / races).toFixed(1)}`).join(', '), '| skills', (skills / races).toFixed(1), 'boost', (boost / races).toFixed(0), 's, stunned', (stun / races).toFixed(1), 's of', (time / races).toFixed(0));
    check(sum >= lo && sum <= hi, `${name} earns ${sum.toFixed(1)} (want ${lo} to ${hi})`); check(top[0][1] / races / sum < 0.4, `biggest source ${top[0][0]} ${(top[0][1] / races / sum * 100).toFixed(0)}% (want under 40)`);
    check(full / n < 0.15, `bar full ${(full / n * 100).toFixed(0)}% of the time (want under 15)`); check(boost / races >= 10 && boost / races <= 25, `boost ${(boost / races).toFixed(0)} s (want 10 to 25)`); check(stun / races < 7, `stunned ${(stun / races).toFixed(1)} s a race (want under 7)`);
  }
} else if (args[0] === 'skills') {
  // Two copies of the same race; in one of them the cart uses its skill at a good moment. No slipstream for it in either, or being in front would count against the skill. Both carts are compared 12 s later.
  const N = +args[1] || 8, only = args[2];
  for (const c of ROSTER) {
    if (only && only !== c.id) continue; const got = { tap: [], none: [] }, lost = [], kinds = [], warn = {}; let used = 0;
    for (const lay of LAYS) for (let s = 1; s <= N; s++) {
      const make = () => { const sim = new Sim({ track: trk(lay), seed: s * 57, hazards: false, objects: false, items: false, racers: [c.id, ...SIX.filter((q) => q.id !== c.id).slice(0, 5).map((q) => q.id)].map((char) => ({ char, kind: 'ai', skill: 0.7 })) }); const me = sim.r[0]; for (const r of sim.r) { r.skCool = 1e9; } sim.pads.length = sim.coins.length = 0; while (sim.t < 3) sim.step(); // the user starts behind four of them
        const at = 260 + s * 97 % 700; sim.r.forEach((r, i) => { r.d = at + (i ? (i - 1) * 13 + 14 : 0); r.x = (i % 2 ? 1 : -1) * 2.5; r.v = 66; r.h = r.g = r.turbo = r.boosting = r.air = r.vh = r.psi = r.vx = r.mercy = r.drift = r.lap = 0; r.ki = 0.4; }); me.skCool = 0; return sim; };
      const go = (mode) => {
        const sim = make(), me = sim.r[0]; if (mode !== 'off') me.ki = 3; const t0 = sim.t; let started = null, danger = {}, hits = []; me.ki = mode === 'off' ? 1 : 3; const d0 = {};
        while (sim.t < t0 + 14) { const tapped = me.act > 0 && mode === 'none'; if (mode === 'off') me.skCool = 1e9; for (const r of sim.r) for (const b of sim.track.branches) if (sim.track.delta(r.d, b.s0) > 0 && sim.track.delta(r.d, b.s0) < 152) { r.ai.fork = b.n; r.ai.take = false; } me.draft = 0; me.slingT = 1e9; sim.step(); if (me.act <= 0 && started != null) { me.skCool = 1e9; me.ki = Math.min(me.ki, 1); }
          if (tapped) { me.in.ability = false; me.prev.ability = true; me.bufSk = 0; }
          for (const e of sim.events) { if (e.type === 'ability' && e.r === me) started = sim.t; if (e.type === 'danger' && e.by === 0) danger[e.r.i] = Math.min(danger[e.r.i] ?? 1e9, sim.t); if (e.type === 'hit' && e.by === 0 && e.r !== me) hits.push([e.r.i, e.kind, sim.t - (danger[e.r.i] ?? sim.t)]); if (e.type === 'swapped' && e.r !== me) hits.push([e.r.i, 'swap', sim.t - (danger[e.r.i] ?? sim.t)]); }
          sim.events.length = 0; }
        return { d: sim.r.map((r) => r.d), hits, started };
      };
      const off = go('off'), tap = go('tap'), none = go('none'); if (tap.started == null) continue; used++;
      got.tap.push((tap.d[0] - off.d[0]) / 66); got.none.push((none.d[0] - off.d[0]) / 66);
      for (const [i, kind, w] of tap.hits) { lost.push((tap.d[i] - off.d[i]) / 66); kinds.push(kind); (warn[kind] ||= []).push(w); }
    }
    const u = mean(got.tap), z = mean(got.none), v = lost.length ? mean(lost) : 0;
    const per = {}; lost.forEach((q, i) => { (per[kinds[i]] ||= []).push(q); });
    console.log(c.id.padEnd(7), 'user', u.toFixed(2), 's, no tap', z.toFixed(2), 's, victims per use', (lost.length / used).toFixed(2), 'each', v.toFixed(2), 's, warning', Object.entries(warn).map(([k, a]) => `${k} ${mean(a).toFixed(2)} (least ${Math.min(...a).toFixed(2)}, costs ${mean(per[k]).toFixed(2)})`).join(', '));
    check(u >= 1 && u <= 2.2, `${c.id}: worth ${u.toFixed(2)} s (want 1.0 to 2.2)`); check(v <= -0.3 && v >= -1.6, `${c.id}: costs a victim  ${(-v).toFixed(2)} s (want 0.3 to 1.6)`); check(u - z >= 0.3, `${c.id}: the second tap adds ${(u - z).toFixed(2)} s (want 0.3 or more)`);
  }
} else if (args[0] === 'gifts') {
  const sim = party('eight', 1); let bad = 0;
  for (const [p, want] of [[0, [1, 2, 0, 2.8, 2.2, 2, 0]], [0.5, [1.7, 1.75, 1.15, 1.55, 1.5, 1.2, 1.15]], [1, [2.4, 1.5, 2.3, 0.3, 0.8, 0.4, 2.3]]]) { const R = rng(9), n = {}; for (let i = 0; i < 20000; i++) { const g = sim.rollGift(p, null, R()); n[g] = (n[g] || 0) + 1; } console.log('p', p, JSON.stringify(n)); GIFT_KEYS.forEach((g, i) => { if (Math.abs((n[g] || 0) / 200 - want[i] * 10) > 3) bad++; }); }
  check(!bad, 'odds within 3% of the table');
  let twice = 0, R = rng(4); for (let i = 0; i < 3000; i++) if (sim.rollGift(R(), 'mochi', R()) === 'mochi') twice++; check(!twice, 'never the same gift twice in a row');
  // press at any moment of the roll
  let miss = 0, slow = 0; for (let k = 0; k < 60; k++) { const s = party('eight', 2), r = s.r[5]; while (s.t < 1) s.step(); s.giveGift(r, 'turbo'); for (let i = 0; i < k; i++) s.step(); s.events.length = 0; r.in.gift = true; s.step(); const t0 = s.t; r.in.gift = false; let at = s.events.some((e) => e.type === 'use' && e.r === r) ? 0 : null; s.events.length = 0; while (s.t < t0 + 1 && at == null) { s.step(); if (s.events.some((e) => e.type === 'use' && e.r === r)) at = s.t - t0; s.events.length = 0; } if (at == null) miss++; else slow = Math.max(slow, at); }
  check(!miss && slow < 0.55, `a press during the roll always fires (${miss} lost, slowest ${slow.toFixed(2)} s)`);
  // hit rates in normal races
  const use = {}, hit = {}, kinds = { rocket: 'blast', temari: 'ball', mochi: 'mochi' }; for (const lay of LAYS) for (let s = 1; s <= 8; s++) { const { ev } = field(lay, s % 2 === 0, s * 17, 0.65); for (const e of ev) { if (e.type === 'use') { const k = e.gift + (e.aim < 0 ? ' back' : ''); use[k] = (use[k] || 0) + 1; } if (e.type === 'hit' && e.by >= 0) hit[e.kind] = (hit[e.kind] || 0) + 1; } }
  for (const k of Object.keys(use).sort()) console.log(k.padEnd(12), 'used', use[k], kinds[k.split(' ')[0]] && !k.includes('back') ? 'hits ' + (hit[kinds[k.split(' ')[0]]] || 0) : '');
  const rate = (g, k) => (hit[k] || 0) / ((use[g] || 0) + (use[g + ' back'] || 0)) * 100; const a = rate('rocket', 'blast'), b = rate('temari', 'ball');
  check(a >= 60 && a <= 80, `rocket hits ${a.toFixed(0)}% (want 60 to 80)`); check(b >= 20 && b <= 40, `temari hits ${b.toFixed(0)}% (want 20 to 40)`);
} else if (args[0] === 'drama') {
  const N = +args[1] || 6; let early = 0, firsts = 0, lead = 0, tight = 0, n = 0; const pass = [], lost = [], second = [];
  for (const lay of LAYS) for (let s = 1; s <= N; s++) for (const first of [false, true]) {
    const sim = party(lay, s + (first ? 50 : 0), { first, level: first ? 0.3 : 0.55, char: ROSTER[s % 6].id }), me = sim.r[5], drive = human({ seed: s, drift: s % 2 === 0, full: true, noise: first ? 0.14 : 0.08 }); let mine = 0, theirs = 0, t1 = null, chg = 0, top = -1;
    while (sim.phase !== 'done' && sim.t < 400 && !sim.r.every((r) => r.finished)) { if (!me.finished) drive(sim, me); sim.step(); for (const e of sim.events) if (e.type === 'pass' && sim.t > 6) { if (e.r === me) { mine++; t1 ??= sim.t; } if (e.o === me) theirs++; } sim.events.length = 0; const l = sim.order[0]; if (sim.winnerT == null && l.lap >= 2 && l.i !== top) { if (top >= 0) chg++; top = l.i; } if (me.finished) { sim.phase = 'race'; } }
    if (first) { firsts++; if (t1 != null && t1 < 30) early++; } else { n++; pass.push(mine); lost.push(theirs); if (chg) lead++; const q = sim.results(), gap = q[1].time - q[0].time; second.push(gap); if (gap < 1.5) tight++; }
  }
  console.log('passes by the player', pass.join(' '), '| passed', lost.join(' '), '| winner ahead by', second.map((v) => v.toFixed(1)).join(' '));
  check(mean(pass) >= 6 && mean(pass) <= 14, `passes per race ${mean(pass).toFixed(1)} (want 6 to 14)`); check(early / firsts >= 0.9, `first race: a pass before 30 s in ${(early / firsts * 100).toFixed(0)}% (want 95)`);
  check(lead / n >= 0.6, `lead changes in the last lap in ${(lead / n * 100).toFixed(0)}% (want 60)`); check(tight / n >= 0.5, `second within 1.5 s in ${(tight / n * 100).toFixed(0)}% (want 50)`);
} else if (args[0] === 'story') {
  // Each stage of the story with two person-like drivers: which goals do they reach?
  const { STAGES, stageRacers, judge } = await import('../src/campaign.js');
  for (const st of STAGES) for (const [name, opt] of [['newcomer', { noise: 0.14, full: true }], ['drifter', { drift: true, full: true }]]) {
    const out = [], N = +args[1] || 4; for (let s = 1; s <= N; s++) {
      const sim = new Sim({ track: trk(st.track, st.mirror), mode: st.mode, laps: st.laps, seed: s * 23, level: st.level, racers: stageRacers(st, 'crane', { assist: 0.6, autoGas: true }) }), me = sim.r.find((r) => r.kind === 'human'), drive = human({ seed: s, ...opt }), S = { golds: 0, turbos: 0, gifts: 0, hits: 0, falls: 0, overcooked: 0 };
      while (sim.phase !== 'done' && sim.t < 400) { if (!me.finished) drive(sim, me); sim.step(); for (const e of sim.events) if (e.r === me) { if (e.type === 'driftgold') S.golds++; if (e.type === 'turbo') S.turbos++; if (e.type === 'use') S.gifts++; if (e.type === 'hit') S.hits++; if (e.type === 'fall') S.falls++; if (e.type === 'driftfail' && e.over) S.overcooked++; } sim.events.length = 0; }
      const j = judge(st, { place: me.place, total: sim.r.length, time: me.time || sim.t, best: me.best, laps: me.laps, coins: me.coins, ...S }); out.push({ g: j.goals.map((v) => (v ? 'o' : '.')).join(''), t: me.time, b: me.best, c: me.coins, p: me.place, ...S });
    }
    console.log(st.id, st.mode.padEnd(9), name.padEnd(9), out.map((o) => o.g).join(' '), '| time', out.map((o) => o.t.toFixed(0)).join(' '), '| lap', out.map((o) => (o.b || 0).toFixed(1)).join(' '), '| place', out.map((o) => o.p).join(' '), '| coins', out.map((o) => o.c).join(' '), '| hits', out.map((o) => o.hits).join(' '), '| turbos', out.map((o) => o.turbos).join(' '), '|', st.goals.map((g) => g.text).join('; '));
  }
} else if (args[0] === 'human') {
  const gain = [], sloppy = [], cleanWalls = []; let falls = 0;
  for (const lay of LAYS) {
    const t = {};
    for (const [name, opt] of [['clean', {}], ['drifter', { drift: true }], ['sloppy', { drift: true, timing: 0.2 }]]) {
      const all = []; for (let s = 1; s <= 4; s++) for (const m of [false, true]) { const o = solo(lay, m, s, opt); all.push(o); falls += o.ev.fall || 0; }
      t[name] = mean(all.map((o) => o.time)); if (name === 'clean') cleanWalls.push(mean(all.map((o) => o.ev.wall || 0))); console.log(lay, name.padEnd(8), t[name].toFixed(1), 's, walls', mean(all.map((o) => o.ev.wall || 0)).toFixed(1), 'gold', mean(all.map((o) => o.ev.driftgold || 0)).toFixed(1), 'pink', mean(all.map((o) => o.ev.driftpink || 0)).toFixed(1));
    }
    gain.push((1 - t.drifter / t.clean) * 100); sloppy.push((1 - t.sloppy / t.clean) * 100); console.log(lay, 'good drifting saves', gain.at(-1).toFixed(1) + '%, sloppy', ((1 - t.sloppy / t.clean) * 100).toFixed(1) + '%');
  }
  check(falls === 0, `no falls without hazards (${falls})`);
  check(mean(gain) >= 7 && mean(gain) <= 13, `drifting is worth ${mean(gain).toFixed(1)}% on average (want 7 to 13)`);
  check(mean(sloppy) >= 2, `sloppy drifting still saves ${mean(sloppy).toFixed(1)}% (want 2 or more)`);
  check(mean(cleanWalls) < 3, `clean driver walls per race ${mean(cleanWalls).toFixed(1)} (want under 3)`);
  for (const lag of [0.12, 0.25]) { let w = 0; for (const lay of LAYS) for (let s = 1; s <= 3; s++) w += solo(lay, false, s, { lag }).ev.wall || 0; check(w / 9 < 6, `walls per race with ${lag}s lag: ${(w / 9).toFixed(1)}`); }
  for (const char of ['crane', 'beetle']) { // full stick from straight
    const sim = new Sim({ track: trk('river'), seed: 1, racers: [{ char, kind: 'human', assist: 1, autoGas: true }], hazards: false, objects: false, items: false }), r = sim.r[0];
    while (sim.t < 2) sim.step(); r.x = r.psi = r.vx = 0; const t0 = sim.t; r.in.steer = 1; let a = null, b = null;
    while (sim.t < t0 + 1.5 && b == null) { sim.step(); if (a == null && r.x > 0.5) a = sim.t - t0; if (r.x > 3) b = sim.t - t0; }
    check(a < 0.25 && b > 0.25, `${char} steering: 0.5 m in ${a.toFixed(2)}s, 3 m in ${b?.toFixed(2)}s`);
  }
  const sim = new Sim({ track: trk('eight'), seed: 1, racers: [{ char: 'crane', kind: 'human', autoGas: true }], hazards: false }), r = sim.r[0]; while (sim.t < 3) sim.step(); sim.drop(r); const t0 = sim.t;
  while (sim.t < t0 + 8 && (r.fall > 0 || r.air)) sim.step(); check(sim.t - t0 < 2.5, `fall to back on the road: ${(sim.t - t0).toFixed(2)}s`);
} else if (args[0] === 'rivals') {
  const N = +args[1] || 8, SK = [0.2, 0.36, 0.52, 0.68, 0.84, 1], A = SK.map(() => ({})), add = (a, k, v) => { a[k] = (a[k] || 0) + v; }, len = { eight: 1, river: 0.82, spine: 1.09 };
  for (const lay of LAYS) for (let s = 1; s <= N; s++) {
    const { sim, ev } = field(lay, s % 2 === 0, s * 13, SIX.map((c, i) => SK[(i + s) % 6])), res = sim.results(), of = (r) => A[SK.indexOf(r.skill)];
    for (const r of sim.r) { add(of(r), 'time', res.find((q) => q.i === r.i).time / len[lay]); add(of(r), 'place', r.place); for (const [k, v] of Object.entries(r.ai.mist)) add(of(r), k, v); }
    for (const e of ev) if (e.r && ['ability', 'skill2', 'driftgold', 'driftpink', 'hit', 'fall', 'wall'].includes(e.type)) add(of(e.r), e.type, 1);
  }
  A.forEach((a, i) => console.log('skill', SK[i].toFixed(2), Object.entries(a).map(([k, v]) => k + ' ' + (v / (N * 3)).toFixed(k === 'time' ? 1 : 2)).join(' ')));
  check(A.every((a, i) => !i || a.time < A[i - 1].time), 'every step of skill is faster');
} else if (args[0] === 'routes') {
  // Seconds from the split to the merge, main road against side road, no hazards. Mud is tried with and without a turbo gift.
  const N = +args[1] || 8;
  for (const lay of LAYS) for (const b of trk(lay).branches) {
    const cases = b.kind === 'mud' ? [['plain', false, 'crane'], ['turbo', true, 'crane']] : b.kind === 'water' ? [['koi', false, 'koi'], ['others', false, 'crane']] : b.gap ? [['', false, 'crane'], ['slow', false, 'crane']] : [['', false, 'crane']];
    for (const [name, gift, char] of cases) {
      const res = [[], []]; let misses = 0; const miss = [];
      for (const side of [0, 1]) for (let s = 1; s <= N; s++) {
        const sim = new Sim({ track: trk(lay), seed: s * 7, racers: [{ char, kind: 'ai', skill: 0.75 }], hazards: false, items: false }), r = sim.r[0];
        while (sim.t < 0.1) sim.step(); r.d = b.s0 - 170; r.x = 0; r.v = 61;
        let t0 = null, fell = false, used = false; r.route = 0;
        while (sim.t < 30 && r.d < b.s1 + 60) {
          r.skCool = 9; const ds = b.s0 - r.d; if (ds < 150 && ds > -4) { r.ai.fork = b.n; r.ai.take = !!side; }
          if (!r.ai.take && ds > -4 && ds < 90) r.ai.wide = 0;
          if (name === 'slow' && r.ai.take && !fell && ds < -10 && r.d < b.s0 + b.gap[0] * (b.s1 - b.s0) && !r.air) { r.v = Math.min(r.v, 30); r.turbo = 0; r.in.boost = false; }
          if (gift && !used && r.d > b.s0 + 4) { used = true; sim.turbo(r, 2, 'gift'); }
          sim.step(); for (const e of sim.events) if (e.type === 'fall') fell = true; sim.events.length = 0;
          if (t0 == null && r.d >= b.s0 - 6) t0 = sim.t;
        }
        if (side && r.route !== b.n) continue;
        if (fell && side) { misses++; miss.push(sim.t - t0); } else res[side].push(sim.t - t0);
      }
      const m = mean(res[0]), sd = mean(res[1]);
      if (!res[1].length) { console.log(lay, b.id, 'a slow cart misses', misses, 'of', N, 'and takes', mean(miss).toFixed(2), 's'); continue; }
      console.log(lay.padEnd(6), b.id.padEnd(7), name.padEnd(6), 'main', m.toFixed(2), 'side', sd.toFixed(2), 'side saves', (m - sd).toFixed(2), misses ? `falls ${misses}, a fall costs ${(mean(miss) - sd).toFixed(1)}` : '');
    }
  }
  const use = {}, total = {};
  for (const lay of LAYS) for (let s = 1; s <= 6; s++) { const { ev } = field(lay, s % 2 === 0, s * 41 + 3, 0.65); total[lay] = (total[lay] || 0) + 18; for (const e of ev) if (e.type === 'route') { const k = lay + ' ' + trk(lay).branches[e.n - 1].id; use[k] = (use[k] || 0) + 1; } }
  for (const [k, v] of Object.entries(use).sort()) { const p = v / total[k.split(' ')[0]] * 100; console.log('traffic', k.padEnd(13), p.toFixed(0) + '%'); check(p >= 15 && p <= 45, `${k} gets 15 to 45% of traffic`); }
} else if (args[0] === 'pack') {
  // A person-like driver on Fair against five rivals: how often is someone close, and where do they finish.
  const N = +args[1] || 4;
  for (const [name, opt, lo, hi] of [['drifter', { drift: true }, 1, 3], ['non-drifter', {}, 3, 5]]) {
    const places = [], close = [];
    for (const lay of LAYS) for (let s = 1; s <= N; s++) {
      const sim = party(lay, s), me = sim.r[5], drive = human({ seed: s, full: true, ...opt });
      let near = 0, n = 0;
      while (sim.phase !== 'done' && sim.t < 400 && !me.finished) { drive(sim, me); sim.step(); sim.events.length = 0; if (sim.t > 5 && sim.tick % 30 === 0) { n++; if (sim.r.some((o) => o !== me && Math.abs(o.d - me.d) < 40)) near++; } }
      places.push(me.place); close.push(near / n);
    }
    console.log(name.padEnd(12), 'places', places.join(''), 'average', mean(places).toFixed(2), 'rival within 40 m', (mean(close) * 100).toFixed(0) + '%');
    check(mean(close) > 0.65, `${name}: a rival within 40 m over 65% of the race`);
    check(mean(places) >= lo && mean(places) <= hi, `${name} averages ${mean(places).toFixed(1)} (want ${lo} to ${hi})`);
  }
} else if (args[0] === 'balance') {
  const N = +args[1] || 20, skill = +args[2] || 0.65, win = {}, place = {}; let n = 0, hits = 0, time = 0, gap = 0, turbos = 0, stun = 0; const hk = {}, sk = {}, hp = Array(6).fill(0), gp = Array.from({ length: 6 }, () => ({}));
  for (const c of ROSTER) win[c.id] = place[c.id] = 0;
  for (const lay of LAYS) for (let s = 1; s <= N; s++) {
    const { sim, ev } = field(lay, s % 2 === 0, s * 101 + 7, skill, (q) => { if (q.t > 0) for (const r of q.r) if (!r.finished && STUN(r)) stun += DT; }), res = sim.results(); n++; win[res[0].char]++; time += res[0].time; gap += res[5].time - res[0].time; for (const r of res) place[r.char] += r.place;
    for (const e of ev) { if (e.type === 'turbo') turbos++; if (e.type === 'ability') sk[e.r.char.id] = (sk[e.r.char.id] || 0) + 1; if (e.type === 'hit') { hk[e.kind] = (hk[e.kind] || 0) + 1; hits++; hp[e.r.place - 1]++; } if (e.type === 'gift') gp[e.r.place - 1][e.gift] = (gp[e.r.place - 1][e.gift] || 0) + 1; }
  }
  for (const c of ROSTER) console.log(c.id.padEnd(7), 'wins', (win[c.id] / n * 100).toFixed(0) + '%, average place', (place[c.id] / n).toFixed(2));
  console.log('hits per race', Object.entries(hk).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / n).toFixed(1)).join(', '), '| skills per race', Object.entries(sk).map(([k, v]) => k + ' ' + (v / n).toFixed(1)).join(', '));
  console.log('turbos per cart per race', (turbos / n / 6).toFixed(1));
  console.log('first to last', (gap / n).toFixed(1), 's; hits by place', hp.map((v) => (v / n).toFixed(1)).join(' '));
  console.log('gifts by place', gp.map((g) => Object.entries(g).sort().map(([k, v]) => k + ' ' + (v / n).toFixed(1)).join(', ')).join(' | '));
  check(Object.values(win).every((w) => w / n <= 0.125 && w / n >= 0.045), 'every cart wins 5 to 12%');
  check(time / hits * 6 >= 14, `one hit per cart every ${(time / hits * 6).toFixed(1)}s (want 14, better 20)`);
  check(gap / n >= 4.5 && gap / n <= 9.5, `first to last ${(gap / n).toFixed(1)} s (want 5 to 9)`); check(stun / n / 6 < 7, `stunned ${(stun / n / 6).toFixed(1)} s per cart and race (want under 7), race ${(time / n).toFixed(1)} s`);
} else {
  for (const lay of (args[0] || LAYS.join()).split(',')) for (const mode of (args[1] || 'race').split(',')) for (const mirror of [false, true]) {
    const track = trk(lay, mirror), cnt = {}, falls = {}, t0 = performance.now();
    const sim = new Sim({ track, mode, seed: 5, racers: SIX.map((c, i) => ({ char: c.id, kind: 'ai', skill: 0.35 + i * 0.12 })) });
    let vmax = 0, vsum = 0, n = 0;
    while (sim.phase !== 'done' && sim.t < 400) {
      sim.step(); for (const e of sim.events) { const k = e.type + (e.kind ? ':' + e.kind : e.gift ? ':' + e.gift : ''); cnt[k] = (cnt[k] || 0) + 1; if (e.type === 'fall') { const at = Math.round(e.r.d % track.length / 20) * 20; falls[at] = (falls[at] || 0) + 1; } } sim.events.length = 0;
      for (const r of sim.r) { vmax = Math.max(vmax, r.v); if (sim.t > 5 && !r.finished) { vsum += r.v; n++; } if (!isFinite(r.d + r.x + r.h + r.v)) throw new Error('NaN ' + r.char.id); }
    }
    console.log(`\n${lay}${mirror ? ' mirror' : ''} ${mode}: t=${sim.t.toFixed(1)} vmax ${vmax.toFixed(1)} avg ${(vsum / n).toFixed(1)} cpu ${(performance.now() - t0).toFixed(0)}ms falls@`, falls);
    console.log(sim.results().map((r) => `${r.place} ${r.char} ${fmtTime(r.time)} best ${fmtTime(r.best)} c${r.coins}`).join(' | '));
    console.log(Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '));
  }
}
process.exitCode = failed ? 1 : 0;
