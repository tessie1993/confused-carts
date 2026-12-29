// The three boss races: the rules one by one, then many races with drivers who play like people.
// One part per run, each about a minute: node test/boss.mjs [rules] ; node test/boss.mjs daruma|namazu|tengu|last
// (can this stage be won and lost fairly) ; node test/boss.mjs races [seeds] [boss] (the big table, for tuning)
import { Sim, DT } from '../src/sim.js';
import { Track } from '../src/track.js';
import { STAGES, stageRacers, judge } from '../src/campaign.js';
import * as BS from '../src/boss.js';

for (const kv of (process.env.TUNE || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='), [a, b] = k.split('.'); (a === 'LEASH' ? BS.LEASH : BS.BOSSES[a])[b] = +v; }
const what = process.argv[2] || 'rules', SEEDS = +(process.argv[3] || 8), only = process.argv[4];
let fails = 0; const ok = (c, t) => { console.log((c ? '  ok   ' : '  FAIL ') + t); if (!c) fails++; };
const tracks = new Map(), trackOf = (id, mirror) => { const k = id + mirror; if (!tracks.has(k)) tracks.set(k, new Track(id, mirror)); return tracks.get(k); };

export function race(stage, { skill = 0.55, seed = 1, road = stage.track, mirror = stage.mirror, char = 'crane', each } = {}) {
  const defs = stageRacers(stage, char, { assist: 0.6, autoGas: true, skill });
  const sim = new Sim({ track: trackOf(road, mirror), racers: defs, mode: stage.mode, laps: stage.laps, seed, level: stage.level, density: 2 });
  const me = sim.human(); me.bot = true; me.skill = skill;
  const n = { attacks: {}, hit: {}, dodge: {}, masks: 0, pops: 0, stuck: 0, maxSpin: 0, lead: null, lastGap: null, changedLast: false, hitsOther: 0 };
  let sign0 = null;
  while (sim.t < 420 && !me.finished) {
    sim.step(); each?.(sim);
    for (const e of sim.events) {
      if (e.type === 'bossattack') n.attacks[e.kind] = (n.attacks[e.kind] || 0) + 1;
      if ((e.type === 'bosshit' || e.type === 'bossdodge') && e.r === me) { const t = e.type === 'bosshit' ? n.hit : n.dodge; t[e.kind] = (t[e.kind] || 0) + 1; }
      if (e.type === 'mask') n.masks++;
      if (e.type === 'bosspop') n.pops++;
    }
    sim.events.length = 0;
    if (me.d > (sim.laps - 1) * sim.L) {
      const best = Math.max(...sim.bosses.map((b) => b.d)), ahead = me.d > best;
      if (sign0 === null) { sign0 = ahead; n.lastGap = me.d - best; } else if (ahead !== sign0) n.changedLast = true;
    }
  }
  const beat = sim.bosses.every((b) => b.place > me.place);
  return { sim, me, beat, ...n, place: me.place, finished: me.finished, time: sim.t, margin: Math.min(...sim.bosses.map((b) => (b.finished ? b.time : sim.t + (sim.laps * sim.L - b.d) / 62) - me.time)) };
}

const boss = (id) => STAGES.find((s) => s.id === id);
function rules() {
  console.log('masks');
  const s = boss('daruma'), sim = new Sim({ track: trackOf(s.track, false), racers: stageRacers(s, 'crane', { bot: true }), mode: 'race', laps: 3, seed: 3, level: s.level });
  while (sim.t < 1) sim.step(); sim.events.length = 0;
  const b = sim.bosses[0], me = sim.human(), ai = sim.r.find((r) => r.kind === 'ai' && !r.giant);
  ok(b.masks === 5 && b.mass === 3 && b.big === 1.7 && b.giant === 'daruma' && me.masks === 0 && !me.giant, 'the boss is big, heavy and wears five masks');
  ok(BS.knock(sim, b, me.i) && b.masks === 4, 'a person knocks one off');
  ok(!BS.knock(sim, b, me.i) && b.masks === 4, 'not two within 1.5 s');
  ok(!BS.knock(sim, b, ai.i) && b.masks === 4, 'computer drivers knock none off');
  for (let k = 0; k < 8; k++) { b.bs.knockT = -99; BS.knock(sim, b, me.i); }
  ok(b.masks === 0 && sim.events.filter((e) => e.type === 'bossangry').length === 1, 'never fewer than none, cross once');
  ok(!sim.hit(b, 'ball', -1) && !b.gift, 'road traps do nothing to a giant, and it carries no gift');
  console.log('attacks');
  for (const id of ['daruma', 'namazu', 'tengu']) {
    const st = boss(id); let warnMin = 9, t0 = -1, dur = 0, spun = 0, worst = 0, hits = 0;
    for (let seed = 1; seed <= 3; seed++) race(st, { skill: 0.5, seed, each: (q) => {
      for (const e of q.events) { if (e.type === 'bossattack') t0 = e.t; if (e.type === 'bosshit') { hits++; warnMin = Math.min(warnMin, e.t - t0); } }
      const m = q.human(); if (m.spin > 0 && m.hits) spun += DT; else { worst = Math.max(worst, spun); spun = 0; }
    } });
    ok(hits === 0 || warnMin >= 0.6, `${id}: no blow without ${warnMin.toFixed(2)} s of warning (${hits} hits seen)`);
    ok(worst <= 1.0, `${id}: nobody spins longer than 1 s (${worst.toFixed(2)})`);
  }
  // the same race twice is the same race
  const a = race(boss('tengu'), { seed: 9 }), c = race(boss('tengu'), { seed: 9 });
  ok(a.time === c.time && a.masks === c.masks && a.sim.bosses[0].d === c.sim.bosses[0].d, 'deterministic from the seed');
}
// Fair: people win it sometimes and lose it sometimes, mostly dodge, and it is still open in the last lap.
function fair(id) {
  const st = boss(id), R = races(id, 5).flatMap((q) => q[1]), n = R.length;
  const won = R.filter((q) => q.beat).length, hit = R.reduce((a, q) => a + sum(q.hit), 0), dodged = R.reduce((a, q) => a + sum(q.dodge), 0);
  const open = R.filter((q) => q.changedLast || Math.abs(q.lastGap) < 35).length;
  ok(won >= n * 0.2 && won <= n * 0.9, `${id}: won ${won} of ${n}, lost ${n - won}`);
  ok(dodged >= (dodged + hit) * 0.65, `${id}: ${pct(dodged, dodged + hit)} of attacks dodged`);
  ok(open >= n * 0.6, `${id}: still open in the last lap in ${pct(open, n)}`);
  ok(R.every((q) => q.finished), `${id}: every race ends`);
  ok(judge(st, { beat: true, place: 1 }).passed && !judge(st, { beat: false, place: 2 }).passed, `${id}: the stage passes with a win and not without`);
}
function races(one = only, seeds = SEEDS) {
  const SK = [0.4, 0.5, 0.6, 0.7], rows = [];
  console.log('boss   | skill | beat | win | masks | attacks | dodged | decided last lap (open/changed) | margin s | time s');
  for (const id of ['daruma', 'namazu', 'tengu', 'last']) {
    if (one && one !== id) continue;
    const st = boss(id); const all = [];
    for (const skill of SK) {
      const R = [];
      for (let k = 0; k < seeds; k++) R.push(race(st, { skill, seed: 11 + k * 7 + Math.round(skill * 100), mirror: k % 4 === 3 ? !st.mirror : st.mirror, road: k % 2 ? 'spine' : st.track, char: ['crane', 'fox', 'koi', 'tanuki', 'dragon', 'beetle'][k % 6] }));
      all.push(...R); row(id, skill.toFixed(1), R);
    }
    row(id, 'all', all); rows.push([id, all]);
  }
  return rows;
}
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '-');
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
function row(id, skill, R) {
  const h = R.reduce((a, q) => a + sum(q.hit), 0), d = R.reduce((a, q) => a + sum(q.dodge), 0), open = R.filter((q) => q.changedLast || Math.abs(q.lastGap) < 35).length;
  console.log([id.padEnd(6), skill.padStart(5), pct(R.filter((q) => q.beat).length, R.length).padStart(4), pct(R.filter((q) => q.place === 1).length, R.length).padStart(4), (R.reduce((a, q) => a + q.masks, 0) / R.length).toFixed(1).padStart(5), (R.reduce((a, q) => a + sum(q.attacks), 0) / R.length).toFixed(1).padStart(7), pct(d, d + h).padStart(6), `${pct(open, R.length)} (${R.filter((q) => Math.abs(q.lastGap) < 35).length}/${R.filter((q) => q.changedLast).length}) gap ${(R.reduce((a, q) => a + q.lastGap, 0) / R.length).toFixed(0)}`.padStart(30), (R.reduce((a, q) => a + q.margin, 0) / R.length).toFixed(1).padStart(8), (R.reduce((a, q) => a + q.time, 0) / R.length).toFixed(0).padStart(6)].join(' | '));
}
const main = process.argv[1].endsWith('boss.mjs');
if (main && what === 'rules') rules();
if (main && what === 'races') races();
if (main && ['daruma', 'namazu', 'tengu', 'last'].includes(what)) fair(what);
if (fails) { console.log(fails + ' failed'); process.exit(1); }
