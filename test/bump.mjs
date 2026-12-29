// The shove and the bump: rules checked one by one, then measured over computer races.
// node test/bump.mjs [rules] ; node test/bump.mjs races [seeds] [road]
import { Sim, DT } from '../src/sim.js';
import { Track } from '../src/track.js';
import { ROSTER, BUMPERS } from '../src/roster.js';
import { rng } from '../src/core.js';
import * as BP from '../src/bump.js';

const track = new Track('eight', false);
let fails = 0; const ok = (c, what) => { console.log((c ? '  ok   ' : '  FAIL ') + what); if (!c) fails++; };

// Carts alone on a straight piece of road, running side by side. spec: [char, x, extra racer def, d]
const STRAIGHT = (() => { for (let s = 100; s < track.length; s += 5) { let calm = true; for (let q = s; q < s + 140; q += 4) { const i = track.idx(q); if (Math.abs(track.f.k[i]) > 0.002 || !track.f.floor[i] || track.f.curl[i] > 0 || track.f.ramp[i] > 0.05 || track.branches.some((b) => q > b.s0 - 40 && q < b.s1 + 10)) { calm = false; break; } } if (calm) return s; } return 200; })();
const W = track.val('w', STRAIGHT + 40);
function road(spec, { rule = null, seed = 1, level = 0.6, first = false } = {}) {
  const sim = new Sim({ track, seed, level, first, items: false, hazards: false, objects: false, racers: spec.map(([char = 'crane', , def = {}]) => ({ char, kind: 'human', assist: 1, autoGas: true, ...def })) });
  while (sim.t < 1) sim.step(); sim.events.length = 0; sim.rule = rule;
  spec.forEach(([, x = 0, , d = 0], i) => Object.assign(sim.r[i], { d: STRAIGHT + d, x, h: 0, g: 0, v: 66, psi: 0, vx: 0, steer: 0, air: false, vh: 0, turbo: 0 }));
  sim.ev = []; return sim;
}
function go(sim, seconds, each) { for (let n = Math.round(seconds / DT); n > 0; n--) { each?.(sim); sim.step(); for (const e of sim.events) sim.ev.push(e); sim.events.length = 0; } return sim; }
const of = (sim, type) => sim.ev.filter((e) => e.type === type);
const tap = (sim, i, hold = 0.08, steer = 0) => { const r = sim.r[i]; go(sim, hold, () => { r.in.drift = true; r.in.steer = steer; }); r.in.drift = false; go(sim, DT * 2); r.in.steer = 0; };
const push = (sim, i, dir) => { sim.r[i].in.shove = dir; go(sim, DT); sim.r[i].in.shove = 0; };
const ki = (r) => r.kiBy.bump || 0;

function rules() {
  console.log('tap or drift');
  let s = road([['crane', 0]]); tap(s, 0, 0.1, 0.6); ok(of(s, 'shove').length === 1 && of(s, 'shove')[0].dir === 1 && !of(s, 'driftfail').length, 'a short press shoves where you steer, with no "too soon"');
  s = road([['crane', 0]]); tap(s, 0, 0.45, 0.6); ok(!of(s, 'shove').length && of(s, 'drift').length === 1, 'a held press is a drift');
  s = road([['crane', 0]]); Object.assign(s.r[0], { air: true, h: 3, vh: 2 }); tap(s, 0, 0.1); ok(!of(s, 'shove').length && of(s, 'trick').length === 1, 'in the air a press is a trick');
  s = road([['crane', 0]]); s.r[0].v = 10; tap(s, 0, 0.1); ok(!of(s, 'shove').length, 'no shove when slow');
  s = road([['crane', 0]]); tap(s, 0, 0.1, 0.6); tap(s, 0, 0.1, -0.6); ok(of(s, 'shove').length === 1, 'a tap during the rest does nothing');
  go(s, 1.2); tap(s, 0, 0.1, -0.6); ok(of(s, 'shove').length === 2, 'and works again after it');
  s = road([['crane', 0]]); const x0 = s.r[0].x; push(s, 0, 1); go(s, BP.SHOVE); ok(Math.abs(s.r[0].x - x0 - BP.DASH) < 1.2, `the dash is about ${BP.DASH} m (${(s.r[0].x - x0).toFixed(1)})`);
  s = road([['crane', 0], ['fox', -6]]); tap(s, 0, 0.08); ok(of(s, 'shove')[0]?.dir === -1, 'with no steering it goes to the nearest cart');
  s = road([['crane', W - 2.2]]); push(s, 0, 1); const v0 = s.r[0].v; go(s, 0.5); ok(s.r[0].v > v0 - 0.5 && !of(s, 'wall').length, 'shoving into a rail costs nothing');

  console.log('contact');
  for (const side of [-1, 1]) { s = road([['crane', 0], ['crane', side * 5]]); push(s, 0, side); go(s, 0.3); const e = of(s, 'bumped')[0]; ok(e && e.r === s.r[1] && e.by === 0 && e.dir === side && e.n === 1 && s.r[1].bumpsIn === 1 && s.r[0].bumps === 1, `bumps to the ${side < 0 ? 'left' : 'right'}`); }
  s = road([['crane', -4], ['crane', 1]]); push(s, 0, 1); go(s, 0.3); ok(Math.abs(ki(s.r[0]) - 0.15) < 0.01 && s.r[1].hits === 0 && s.r[1].mercy === 0 && s.r[1].spin === 0 && s.r[1].wob > 0, 'pays ki, the other wobbles, no hit and no spin');
  const thrown = (a, b, o) => { const q = road([[a, 0, o?.a], [b, 4.5, o?.b]], o); push(q, 0, 1); go(q, 0.1); return q.r[1].vx; };
  ok(thrown('beetle', 'crane') > thrown('crane', 'crane') && thrown('crane', 'crane') > thrown('crane', 'beetle'), 'weight counts');
  ok(thrown('crane', 'crane', { rule: 'pinball' }) > thrown('crane', 'crane') * 2.3, 'pinball rule: three times as strong');
  ok(thrown('beetle', 'crane', { rule: 'pinball' }) <= 75, 'and never absurd');
  s = road([['crane', 0], ['crane', 5]]); Object.assign(s.r[1], { h: 6, air: true, vh: 9 }); push(s, 0, 1); go(s, 0.2); ok(!of(s, 'bumped').length, 'not a cart far overhead');
  s = road([['crane', 0], ['crane', 5]]); s.r[1].x += 1000; push(s, 0, 1); go(s, 0.3); ok(!of(s, 'bumped').length, 'not a cart on a side road');

  console.log('bumpers');
  const two = (bumper, x = 4.5, setup) => { const q = road([['crane', 0, { bumper }], ['crane', x]]); setup?.(q); push(q, 0, 1); return go(q, 0.1); };
  ok(two('spring').r[1].vx > two('rubber').r[1].vx && -two('spring').r[0].vx > -two('rubber').r[0].vx, 'springs: harder, and more bounce back');
  ok((() => { const q = road([['crane', 0], ['crane', 4.5, { bumper: 'iron' }]]); push(q, 0, 1); go(q, 0.1); return q.r[1].vx < two('rubber').r[1].vx * 0.7; })(), 'iron is hard to move');
  ok(two('iron').r[0].shoveCool > two('rubber').r[0].shoveCool, 'iron rests longer');
  ok(two('mochi').r[1].wob > two('rubber').r[1].wob * 1.6 && two('mochi').r[1].vx < two('rubber').r[1].vx, 'mochi: weak push, long wobble');
  s = road([['crane', 0, { bumper: 'drum' }], ['crane', -5.5], ['crane', 5.5], ['crane', 0, {}, 6]]); push(s, 0, 1); go(s, 0.2); ok(of(s, 'bumped').length === 3, `drum skins bump all round (${of(s, 'bumped').length} of 3)`);
  s = two('cat', 4.5, (q) => { q.r[0].ki = 0.5; q.r[1].ki = 1.5; }); ok(s.r[1].ki < 1.35 && s.r[0].ki > 0.75, 'lucky paws steal ki');
  for (const k in BUMPERS) ok(two(k).r[0].bumps === 1, k + ' bumps');

  console.log('answers');
  s = road([['crane', 0], ['crane', 6]]); s.r[0].in.shove = 1; s.r[1].in.shove = -1; go(s, DT); s.r[0].in.shove = s.r[1].in.shove = 0; go(s, 0.3);
  ok(of(s, 'clash').length === 1 && !of(s, 'bumped').length && s.r[0].vx < 0 && s.r[1].vx > 0 && ki(s.r[0]) > 0 && ki(s.r[1]) > 0, 'two dashes: clash, both bounce and are paid');
  for (const [k, what] of [['shield', 'shield'], ['stone', 'stone kettle'], ['horn', 'horn']]) { s = road([['crane', 0], ['crane', 4.5]]); s.r[1][k] = 5; push(s, 0, 1); go(s, 0.1); ok(of(s, 'parry').length === 1 && s.r[0].vx < -10 && !of(s, 'bumped').length, what + ': the attacker bounces off'); }
  s = road([['crane', 0], ['crane', 0.5, {}, 12]]); s.r[0].turbo = 2; s.r[0].v = 86; go(s, 0.8, () => { s.r[0].x = s.r[1].x - 0.5; }); ok(of(s, 'bumped')[0]?.rear && s.r[0].v > 80 && s.r[1].bumpsIn === 1, 'turbo into the back: a rear bump, the attacker keeps speed');
  s = road([['crane', 0], ['crane', 4.5]]); s.r[0].in.shove = 1; go(s, DT); ok(s.r[0].shove > 0 && s.hit(s.r[0], 'gong', 1) === false, 'a dash dodges a gong');

  console.log('chain, rail and fall');
  s = road([['crane', -6], ['crane', -1.8], ['crane', 2.4]]); push(s, 0, 1); go(s, 0.8); const ns = of(s, 'bumped').map((e) => e.r.i + ':' + e.n); ok(ns.join() === '1:1,2:2', `a bumped cart passes it on (${ns})`);
  ok(Math.abs(ki(s.r[0]) - 0.25) < 0.14, `the chain pays the one who started it (${ki(s.r[0]).toFixed(2)})`);
  s = road([['crane', W - 9], ['crane', W - 4]]); push(s, 0, 1); go(s, 1); ok(of(s, 'pinball')[0]?.by === 0 && of(s, 'pinball').length === 1 && ki(s.r[0]) > 0.24, 'into the rail: Pinball, paid once');
  ok(s.r[1].v > 56, `and the victim keeps most of its speed (${s.r[1].v.toFixed(0)})`);
  s = road([['crane', 0], ['crane', 4.5]]); push(s, 0, 1); go(s, 0.3); s.drop(s.r[1]); go(s, DT); ok(of(s, 'ringout')[0]?.by === 0 && ki(s.r[0]) > 0.6, 'off the edge: paid 0.5 more');

  console.log('no double bump, no farming, fairness');
  s = road([['crane', 0], ['crane', 4.5], ['crane', 9]]); push(s, 0, 1); go(s, 0.3); s.r[2].x = s.r[1].x + 4.5; s.r[2].d = s.r[1].d; push(s, 2, -1); go(s, 0.3); ok(of(s, 'bumped').filter((e) => e.r.i === 1).length === 1, 'nobody is bumped twice in 1.2 s');
  s = road([['crane', 0], ['crane', 4.5]]); const pays = [];
  for (let k = 0; k < 3; k++) { const a = s.r[0], b = s.r[1]; Object.assign(a, { x: -2, vx: 0, shoveCool: 0, d: b.d, v: 66 }); Object.assign(b, { x: 2.5, vx: 0, bumpSafe: 0, wob: 0, v: 66 }); const was = ki(a); a.ki = 0.5; push(s, 0, 1); go(s, 0.3); pays.push(ki(a) - was); go(s, k ? 3 : 1); }
  ok(pays[1] < pays[0] * 0.4 && pays[2] > pays[0] * 0.9, `the same victim pays a third within 3 s (${pays.map((v) => v.toFixed(2))})`);
  const ai = (level, first, gaps) => { const q = road([['crane', 4.5], ['fox', 0, { kind: 'ai' }]], { level, first }); const me = q.r[0], o = q.r[1]; let n = 0; for (const g of gaps) { go(q, g, () => { o.shoveCool = 9; }); me.bumpSafe = 0; if (q.bumped(me, 1, -1, 1, 1)) n++; } return n; };
  ok(ai(0.6, false, [0.1, 2, 2, 2.5]) === 2, 'computer drivers bump the player at most once in 6 s');
  ok(ai(0.6, true, [0.1, 7, 7]) === 0, 'and never in the first 20 s of the first race');
  console.log('computer drivers');
  // a dash lands when it bumps somebody or meets another dash
  const landed = (skill) => { let tries = 0, hits = 0; for (let k = 1; k <= 4; k++) { const q = new Sim({ track, seed: k, hazards: false, items: false, racers: ROSTER.slice(0, 6).map((c) => ({ char: c.id, kind: 'ai', skill })) }), open = []; while (q.t < 60) { q.step(); for (const e of q.events) { if (e.type === 'shove') { tries++; open.push({ r: e.r, t: q.t, n: e.r.bumps, x: false }); } if (e.type === 'clash') for (const s of open) if (s.r === e.r || s.r === e.o) s.x = true; } q.events.length = 0; for (let i = open.length - 1; i >= 0; i--) if (q.t - open[i].t > 0.4) { if (open[i].x || open[i].r.bumps > open[i].n) hits++; open.splice(i, 1); } } } return hits / tries; };
  const weak = landed(0.2), strong = landed(0.95);
  ok(strong > weak + 0.15, `weak drivers miss more (land ${(weak * 100).toFixed(0)}%, strong ${(strong * 100).toFixed(0)}%)`);
  const run = () => { const q = new Sim({ track, seed: 5, racers: ROSTER.slice(0, 6).map((c) => ({ char: c.id, kind: 'ai' })) }); let n = ''; for (let i = 0; i < 120 * 40; i++) { q.step(); for (const e of q.events) if (e.type === 'bumped') n += e.r.i + ':' + e.by + ' '; q.events.length = 0; } return n + q.r.map((r) => r.d + ' ' + r.x); };
  ok(run() === run(), 'the same race twice gives the same bumps');
}

// Six computer carts, and the same with a computer in the player's seat. Printed, and held to the targets.
function races(N, roads) {
  const trk = {}, wins = {}, all = { bumped: 0, shove: 0, pinball: 0, ringout: 0, clash: 0, rear: 0, chain: 0, parry: 0 }, got = [], gave = []; let n = 0;
  for (const lay of roads) for (const mirror of [false, true]) for (let s = 1; s <= N; s++) for (const seat of [false, true]) {
    const R = rng(s * 31 + 5 + (mirror ? 7 : 0) + (seat ? 1000 : 0)), order = ROSTER.map((c) => [R(), c.id]).sort((a, b) => a[0] - b[0]).slice(0, 6);
    const sim = new Sim({ track: (trk[lay + mirror] ||= new Track(lay, mirror)), seed: s * 17 + (seat ? 99 : 0) + (mirror ? 5 : 0), racers: order.map(([, char], i) => ({ char, kind: seat && i === 5 ? 'human' : 'ai', skill: seat && i === 5 ? 0.7 : 0.45 + ((i + s) % 6) * 0.05 })) });
    const me = seat ? sim.r[5] : null; if (me) { me.bot = true; me.autoGas = true; }
    let won = false;
    while (sim.phase !== 'done' && sim.t < 400 && !sim.r.every((r) => r.finished)) { sim.step(); for (const e of sim.events) { if (e.type in all) all[e.type]++; if (e.type === 'bumped') { if (e.rear) all.rear++; if (e.n > 1) all.chain++; } if (e.type === 'finish' && !won) { won = true; wins[e.r.char.id] = (wins[e.r.char.id] || 0) + 1; } } sim.events.length = 0; }
    n++; if (me) { got.push(me.bumpsIn); gave.push(me.bumps); }
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log('races', n, '| per race', Object.entries(all).map(([k, v]) => k + ' ' + (v / n).toFixed(2)).join(', '));
  console.log('wins %', ROSTER.map((c) => c.id + ' ' + ((wins[c.id] || 0) / n * 100).toFixed(1)).join(', '));
  ok(mean(got) >= 3 && mean(got) <= 7, `the player's seat is bumped ${mean(got).toFixed(1)} times a race (want 3 to 7)`);
  ok(mean(gave) >= 5 && mean(gave) <= 12, `and gives ${mean(gave).toFixed(1)} (want 5 to 12)`);
}

if (process.argv[2] === 'races') races(+process.argv[3] || 4, process.argv[4] ? [process.argv[4]] : ['eight', 'river', 'spine']); else rules();
console.log(fails ? fails + ' FAILED' : 'all ok'); process.exit(fails ? 1 : 0);
