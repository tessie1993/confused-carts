// Confuse and Conquer in numbers. node test/conquer.mjs [rules] [races] [mode] ; SEEDS=8
import { Sim, DT } from '../src/sim.js';
import { Track } from '../src/track.js';
import { ROSTER } from '../src/roster.js';
import * as CQ from '../src/conquer.js';

const args = process.argv.slice(2), want = (k) => !args.length || args.includes(k), N = +process.env.SEEDS || 6;
let fails = 0; const ok = (c, what) => { console.log((c ? '  ok   ' : '  FAIL ') + what); if (!c) fails++; };
const tracks = {}, trk = (l, m) => tracks[l + m] ||= new Track(l, m);
const mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length), pct = (v) => (v * 100).toFixed(0) + '%';
const ROADS = ['eight', 'river', 'spine'];

// six drivers; the player sits in one seat and is driven by the computer's eyes (`you` = their skill), or nobody is
function field(track, mode, seed, { you = 0.6, char, level = 0.55, mirror = false } = {}) {
  const me = char ?? ROSTER[seed % 6].id;
  const racers = ROSTER.slice(0, 6).filter((c) => c.id !== me).map((c, i) => ({ char: c.id, kind: 'ai', skill: level - 0.1 + i * 0.05 }));
  racers.push(you == null ? { char: me, kind: 'ai', skill: level } : { char: me, kind: 'human', skill: you, autoGas: true });
  const sim = new Sim({ track: trk(track, mirror), mode, seed, level, racers, laps: 3 });
  if (you != null) sim.r[5].bot = true;
  return sim;
}
function run(sim, each) {
  while (sim.phase !== 'done' && sim.t < 300) { sim.step(); each?.(sim); sim.events.length = 0; if (sim.r.every((r) => r.finished || r.out)) break; }
  return sim;
}

// a straight piece of road with carts side by side
function road(n, mode = 'conquer', opt = {}) {
  const sim = new Sim({ track: trk('eight', false), mode, seed: 3, items: false, hazards: false, objects: false, ...opt, racers: ROSTER.slice(0, n).map((c) => ({ char: c.id, kind: 'human', assist: 1, autoGas: true })) });
  while (sim.t < 1) sim.step(); sim.events.length = 0;
  sim.r.forEach((r, i) => Object.assign(r, { d: 200 + i * 8, x: 0, v: 66, ki: 0 }));
  sim.ev = []; return sim;
}
const tick = (sim, s) => { for (let n = Math.round(s / DT); n > 0; n--) { sim.step(); sim.ev.push(...sim.events); sim.events.length = 0; } };
const bump = (sim, a, o) => { sim.r[o].bumpSafe = 0; sim.r[o].mercy = 0; sim.r[o].spin = 0; sim.bumped(sim.r[o], a, 1); tick(sim, DT); };
const of = (sim, t) => sim.ev.filter((e) => e.type === t);
const make = (sim, a, o) => { for (let k = 0; k < 3; k++) bump(sim, a, o); };

function rules() {
  console.log('rules');
  let s = road(6); bump(s, 0, 1); ok(s.r[1].muddle === 1 && of(s, 'muddle')[0].by === 0, 'a bump muddles');
  tick(s, 6.1); ok(s.r[1].muddle === 0, 'one mark fades after 6 s');
  s = road(6); s.hit(s.r[1], 'blast', 0); tick(s, DT); ok(s.r[1].muddle === 1, 'a hit muddles');
  s = road(6); make(s, 0, 1); ok(s.r[1].boss === 0 && of(s, 'conquered')[0].by === 0 && s.r[0].gang === 1, 'the third mark conquers'); ok(s.r[1].ki > 0, 'the conquered gets something back');
  const rice = s.r[0].rice; tick(s, 3); ok(s.r[0].rice - rice >= 2, `a follower brings rice every second (${s.r[0].rice - rice} in 3 s)`);
  bump(s, 1, 2); ok(s.r[1].boss < 0 && of(s, 'freed')[0].why === 'bump', 'one bump of yours on anybody sets you free'); ok(s.r[2].muddle === 1, 'and it counts');
  s = road(6); make(s, 0, 1); make(s, 2, 0); ok(s.r[0].boss === 2 && s.r[1].boss === 2 && s.r[2].gang === 2, 'conquer a boss and the whole queue changes sides');
  s = road(6); make(s, 0, 1); make(s, 2, 1); ok(s.r[1].boss === 2 && of(s, 'freed').some((e) => e.why === 'stolen'), 'a follower can be stolen');
  s = road(6); for (const o of [1, 2, 3, 4, 5]) make(s, 0, o); tick(s, DT); ok(of(s, 'grandmuddle').length === 1 && of(s, 'grandmuddle')[0].r === s.r[0], 'all five: Grand Muddle, once');
  s = road(6, 'race'); make(s, 0, 1); ok(s.r[1].boss === 0, 'it works in a race'); tick(s, CQ.TERM + 0.2); ok(s.r[1].boss < 0 && of(s, 'freed')[0].why === 'time', 'and ends after 10 s');
  ok(s.r[1].turbo >= 0, 'freed by time');
  s = road(6, 'race'); for (const o of [1, 2, 3, 4]) { make(s, 0, o); tick(s, 0.1); } ok(CQ.followers(s, 0).length === CQ.QUEUE, `a queue of at most 3 in a race (${CQ.followers(s, 0).length})`);
  s = road(6, 'race'); make(s, 0, 1); make(s, 2, 3); ok(s.r[3].boss < 0 && s.r[3].muddle === 2, 'one queue at a time in a race');
  s = road(6, 'race', { first: true }); make(s, 0, 1); ok(s.r[1].boss < 0 && s.r[1].muddle === 0, 'not in the first race');
  s = road(6, 'coins'); make(s, 0, 1); ok(s.r[1].boss < 0, 'not in Coin Rush');
  s = road(6); make(s, 0, 1); s.r[1].kind = 'human'; const k0 = s.r[0].ki; s.gain(s.r[1], 0.6, 'gold'); ok(Math.abs(s.r[0].ki - k0 - 0.2) < 0.01, 'the boss gets a third of what a person earns');
  s = road(6); s.r[1].kind = 'ai'; make(s, 0, 1); tick(s, 16); ok(s.r[1].boss < 0, 'a computer follower wanders off in the end');
}

function play(sim) {
  const n = { conquer: 0, mine: 0, onMe: 0, muddle: 0, grand: 0, lead: 0, freed: {}, longest: 0 }; let lead = -1, at100 = -1; const me = sim.r[5];
  run(sim, () => {
    for (const e of sim.events) {
      if (e.type === 'conquered' && !e.chain) { n.conquer++; if (e.by === 5) n.mine++; if (e.r === me) n.onMe++; }
      else if (e.type === 'muddle') n.muddle++; else if (e.type === 'grandmuddle') n.grand++; else if (e.type === 'freed') n.freed[e.why] = (n.freed[e.why] || 0) + 1;
    }
    for (const r of sim.r) n.longest = Math.max(n.longest, r.gang);
    if (sim.mode === 'conquer' && sim.tick % 60 === 0 && sim.t > 8) { // a sole new leader
      const a = [...sim.r].sort((p, q) => q.rice - p.rice); if (a[0].rice > a[1].rice && a[0].i !== lead) { if (lead >= 0) n.lead++; lead = a[0].i; }
      if (at100 < 0 && sim.t >= CQ.TIME - 20) at100 = a[0].i;
    }
  });
  n.time = sim.t;
  if (sim.mode === 'conquer') { const a = [...sim.r].sort((p, q) => q.rice - p.rice), all = a.reduce((s, r) => s + r.rice, 0); n.share = a[0].rice / Math.max(1, all); n.rice = all; n.came = a[0].i !== at100; n.win = a[0].i; n.myRice = me.rice; n.myPlace = me.place; }
  else { n.place = me.place; }
  return n;
}
function table(mode, opt) {
  const all = [];
  for (const road of ROADS) for (const mirror of [false, true]) {
    const l = []; for (let s = 1; s <= N; s++) l.push(play(field(road, mode, s * 13 + road.length + (mirror ? 5 : 0), { ...opt, mirror })));
    all.push(...l);
    const row = (k) => mean(l.map((q) => q[k])).toFixed(1);
    console.log(`  ${road.padEnd(6)}${mirror ? 'back ' : 'ahead'} muddles ${row('muddle')}  conquers ${row('conquer')}  yours ${row('mine')} (${pct(mean(l.map((q) => q.mine > 0)))} of races)  on you ${row('onMe')}  longest ${row('longest')}` +
      (mode === 'conquer' ? `  leads ${row('lead')}  winner ${pct(mean(l.map((q) => q.share)))}  rice ${row('rice')}` : `  time ${row('time')}`));
  }
  const freed = {}; for (const q of all) for (const k in q.freed) freed[k] = (freed[k] || 0) + q.freed[k] / all.length;
  console.log('  freed per game', JSON.stringify(freed, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v)), 'grand', mean(all.map((q) => q.grand)).toFixed(2));
  return all;
}

if (want('rules')) rules();
if (want('races')) {
  console.log('races, a player of skill 0.6 (' + N * 6 + ' races)');
  const a = table('race', { you: 0.6 }), got = mean(a.map((q) => q.mine > 0));
  ok(got >= 0.55 && got <= 0.9, `the player conquers somebody in most races, not all: ${pct(got)}`);
  console.log('  a weak player');
  const b = table('race', { you: 0.3 }); console.log('  weak: conquers in', pct(mean(b.map((q) => q.mine > 0))), 'of races, is conquered', mean(b.map((q) => q.onMe)).toFixed(1), 'times');
  ok(mean(a.map((q) => q.onMe)) < 2.5, `being conquered stays rare: ${mean(a.map((q) => q.onMe)).toFixed(1)} a race`);
}
if (want('mode')) {
  console.log('mode, player 0.6 among five');
  const a = table('conquer', { you: 0.6 });
  console.log('mode, six computer drivers');
  const b = table('conquer', { you: null }), c = [...a, ...b];
  const leads = mean(c.map((q) => q.lead)), three = mean(c.map((q) => q.lead >= 3)), share = mean(c.map((q) => q.share)), inside = mean(c.map((q) => q.share >= 0.25 && q.share <= 0.45)), came = mean(c.map((q) => q.came));
  console.log(`  leader changes ${leads.toFixed(1)} (3 or more in ${pct(three)}), winner's share ${pct(share)} (25 to 45% in ${pct(inside)}), winner not leading with 20 s left ${pct(came)}`);
  console.log('  wins by seat', JSON.stringify(c.reduce((o, q) => ((o[q.win] = (o[q.win] || 0) + 1), o), {})), ' player place', mean(a.map((q) => q.myPlace)).toFixed(1));
  ok(three >= 0.8 && leads >= 3, 'at least 3 changes of leader');
  ok(share >= 0.25 && share <= 0.45, `the winner has 25 to 45% of the rice: ${pct(share)}`);
  ok(came >= 0.15, `a comeback in the last 20 s happens: ${pct(came)}`);
}
console.log(fails ? fails + ' FAILED' : 'all ok'); process.exit(fails ? 1 : 0);
