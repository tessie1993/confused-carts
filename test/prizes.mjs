// Prizes: the save, migration, counting and the pace of winning. node test/prizes.mjs [-v]
import assert from 'node:assert';
import { Store, KEY, VERSION } from '../src/store.js';
import { PRIZES, SECRETS, Tally, STAT_KEYS, byKey, exists, progress } from '../src/prizes.js';
import { rng } from '../src/core.js';
const verbose = process.argv.includes('-v');
const mem = (init) => { const m = new Map(init ? [[KEY, init]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
const raw = (ls) => JSON.parse(ls.getItem(KEY));

// the list
assert.equal(new Set(PRIZES.map((p) => p.key)).size, PRIZES.length, 'keys unique');
const by = (k) => PRIZES.filter((p) => p.kind === k).length;
assert.deepEqual([by('bumper'), by('paint'), by('horn'), by('driver')], [6, 7, 5, 6]); assert(by('title') >= 14); assert(PRIZES.length >= 44); assert.equal(new Store(mem()).prizes.length, PRIZES.filter(exists).length);
for (const p of PRIZES) { assert(p.how.length <= 36, 'short goal: ' + p.how); assert(!/—|–/.test(p.how + p.name)); assert(!p.test({}), p.key + ' is not free'); const full = Object.fromEntries(STAT_KEYS.map((k) => [k, 1e6])); assert(!exists(p) || p.test(full), p.key + ' can be won'); }

// a new save
{ const ls = mem(), s = new Store(ls); assert.deepEqual(s.kit, { bumper: 'rubber', paint: 'own', horn: 'bell' }); assert.equal(s.won, 0); assert.deepEqual(s.fresh, []); assert(s.next(), 'a next prize');
  const t = new Tally(), me = { i: 0 }; const won = s.addRace(t.end({ place: 6, total: 6, mode: 'race', char: 'crane', hits: 9 }, { r: [] }, { track: 'eight' }));
  assert(won.some((p) => p.key === 'paint:sakura'), 'a prize after the very first race, even last'); assert(!won.some((p) => p.kind !== 'paint'), 'the first one is a paint');
  assert.equal(s.fresh.length, won.length); assert(!s.setKit('paint', 'gold'), 'locked'); assert(s.setKit('paint', 'sakura')); assert(!s.fresh.includes('paint:sakura')); assert(!s.setKit('nope', 'x')); assert(!s.setKit('paint', 'nope'));
  const again = new Store(ls); assert.equal(again.kit.paint, 'sakura'); assert.equal(again.stats.races, 1); assert.equal(again.won, s.won); assert.equal(raw(ls).v, VERSION);
  again.reset(); assert.equal(again.won, 0); assert.equal(again.kit.paint, 'own'); assert.deepEqual(again.stats, {}); }

// an old save: keeps what it has, earned prizes are given quietly
{ const old = JSON.stringify({ v: 1, options: { name: 'Old Hand' }, races: 40, stars: { w1: 2 }, boards2: { 'race|eight|0': [{ name: 'a', char: 'crane', time: 100, place: 1 }, { name: 'a', char: 'fox', time: 101, place: 1 }], 'race|river|0': [{ name: 'a', char: 'koi', time: 100, place: 1 }] } });
  const s = new Store(mem(old)); assert.equal(s.options.name, 'Old Hand'); assert.equal(s.board('race', 'eight').length, 2); assert.equal(s.campaign.stars.w1, 2); assert.equal(s.stats.races, 40); assert.equal(s.stats.wins, 3);
  for (const k of ['paint:sakura', 'paint:indigo', 'paint:wave']) assert(s.prize(k).done, k); assert.deepEqual(s.fresh, []); }

// junk in the save
{ const s = new Store(mem(JSON.stringify({ v: 2, races: 3, stats: { races: -4, wins: 'x', bumps: 1e99, golds: 2.7, evil: 5, __proto__: { nears: 9 } }, got: ['bumper:spring', 'bumper:spring', 'junk', 7], fresh: ['paint:gold', 'bumper:spring', null], kit: { bumper: 'spring', paint: 'gold', horn: 42 } })));
  assert.equal(s.stats.wins, undefined); assert.equal(s.stats.golds, 2); assert.equal(s.stats.evil, undefined); assert.equal(s.stats.bumps, 1e7); assert(s.prize('bumper:spring').done); assert.deepEqual(s.fresh, ['bumper:spring']); assert.deepEqual(s.kit, { bumper: 'spring', paint: 'own', horn: 'bell' }); }
{ const s = new Store(mem('{"v":2,"stats":[],"got":{},"kit":null}')); assert.equal(s.won, 0); }

// counting
{ const t = new Tally(), me = { i: 2 }, o = { i: 0 }, sim = { parcel: { t: 0.6 }, r: [] };
  for (const e of [{ type: 'bumped', r: o, by: 2, n: 1 }, { type: 'bumped', r: o, by: 2, n: 3 }, { type: 'bumped', r: me, by: 0, n: 1 }, { type: 'pinball', r: o, by: 2 }, { type: 'ringout', r: o, by: 2 }, { type: 'ringout', r: o, by: 1 }, { type: 'parcel', from: 2, to: 0 }, { type: 'conquered', r: o, by: 2 }, { type: 'driftgold', r: me }, { type: 'driftgold', r: me }, { type: 'driftpink', r: me }, { type: 'driftgold', r: me }, { type: 'driftgold', r: o }, { type: 'near', r: me }, { type: 'hit', r: o, by: 2 }]) t.see(e, sim, me);
  for (let i = 0; i < 90; i++) t.see({ type: 'honk', r: me }, sim, me);
  const R = t.end({ place: 1, total: 6, mode: 'race', char: 'koi', hits: 0, falls: 0, margin: 0.1 }, sim, { track: 'spine', mirror: true });
  for (const [k, v] of Object.entries({ bumps: 2, chains: 1, bestBumpChain: 3, bumpsIn: 1, pinballs: 1, ringouts: 1, parcels: 1, lastSecond: 1, conquers: 1, golds: 3, bestGolds: 2, nears: 1, hits: 1, honks: 25, races: 1, wins: 1, win_koi: 1, won_race: 1, road_spine: 1, mirrored: 1, clean: 1, photo: 1, podiums: 1 })) assert.equal(R[k], v, k);
  const s = new Store(mem()); for (let i = 0; i < 3; i++) s.addRace(R); assert.equal(s.stats.bestWinRow, 3); assert.equal(s.stats.bestBumpChain, 3); s.addRace({ races: 1, ran_race: 1 }); assert.equal(s.stats.winRow, undefined); assert.equal(s.stats.bestWinRow, 3);
  const trial = new Tally().end({ place: 1, total: 1, mode: 'trial', char: 'koi' }, sim, { track: 'eight' }); assert(!trial.wins && !trial.clean && !trial.lasts); }

// secret drivers: nothing until they are in the roster
for (const id of SECRETS) { const p = byKey('driver:' + id); if (!exists(p)) { const s = new Store(mem()); s.addRace({ races: 1, ['beat_' + id]: 1 }); assert(!s.has('driver', id)); assert(!s.unlocked('driver', id)); } }
assert(new Store(mem()).unlocked('driver', 'crane'));
// a cleared story stage hands its prize over, also to an old save
{ const s = new Store(mem()); s.finishStage('daruma', 1); const won = s.addRace({ races: 1 }); assert.equal(s.has('horn', 'taiko'), false); if (exists(byKey('driver:daruma'))) assert(s.has('driver', 'daruma'));
  const old = new Store(mem(JSON.stringify({ v: 2, stars: { e5: 1 } }))); assert(old.has('horn', 'taiko')); assert.deepEqual(old.fresh, []); }
// two ways in: either one wins, and the bar shows the nearer
{ const p = byKey('driver:tengu'); assert(p.test({ beat_tengu: 1 }) && p.test({ wins: 15 }) && !p.test({ wins: 14 })); assert.deepEqual(progress(p, { wins: 9 }), { have: 9, need: 15 }); assert.deepEqual(progress(p, {}), { have: 0, need: 1 });
  assert(byKey('driver:cat').test({ coins: 500 }) && byKey('driver:kasa').test({ won_storm: 1 }) && byKey('driver:rabbit').test({ races: 25 }));
  const R = new Tally().end({ place: 1, total: 6, mode: 'race', char: 'crane', coins: 40 }, { r: [] }, { track: 'eight', print: 'storm' }); assert.equal(R.coins, 40); assert.equal(R.won_storm, 1); }

/* ---------- the pace ---------- */
// A casual player: rates per race, a different mode, driver and road now and then, gold drifts and wins get better with practice.
function play(seed, races) {
  const R = rng(seed), s = new Store(mem()), pace = [], first = [];
  const some = (mean) => { let k = 0, p = Math.exp(-mean), c = p; const u = R(); while (u > c && k < 60) { k++; p *= mean / k; c += p; } return k; };
  const pick = (w) => { let u = R() * w.reduce((a, b) => a + b[1], 0); for (const [v, k] of w) if ((u -= k) <= 0) return v; return w[0][0]; };
  let char = 'crane';
  for (let g = 0; g < races; g++) {
    const skill = Math.min(1, 0.4 + g / 60), mode = g < 2 ? 'race' : pick([['race', 10], ['ring', 2], ['conquer', 2], ['knockout', 1.5], ['confusion', 1.5], ['coins', 1], ['trial', 0.7]]), track = mode === 'ring' ? 'ring' : pick([['eight', 5], ['river', 3], ['spine', 2]]);
    if (R() < 0.3) char = pick(['crane', 'fox', 'koi', 'dragon', 'beetle', 'tanuki'].map((c) => [c, 1]));
    const t = new Tally(), me = { i: 0 }, o = { i: 1 }, sim = { parcel: { t: 9 }, r: [] }, see = (type, k, e = {}) => { for (let i = 0; i < k; i++) t.see({ type, r: me, ...e }, sim, me); };
    const solo = mode === 'trial', arena = mode === 'ring';
    if (!solo) {
      for (let i = some(arena ? 7 : 4.5); i > 0; i--) { const n = R() < 0.09 ? (R() < 0.15 ? 3 : 2) : 1; see('bumped', 1, { r: o, by: 0, n }); if (R() < (arena ? 0 : 0.13)) see('pinball', 1, { r: o, by: 0 }); if (R() < (arena ? 0.2 : 0.03)) see('ringout', 1, { r: o, by: 0 }); }
      see('bumped', some(3), { r: me, by: 1, n: 1 }); see('use', some(3)); see('hit', some(2.2), { r: me, by: 1 });
      if (mode === 'race' && g > 0) { const k = some(0.7); see('parcel', k, { r: o, from: 0, to: 1 }); if (R() < 0.05) { sim.parcel.t = 0.5; see('parcel', 1, { r: o, from: 0 }); } if (R() < 0.3) see('fatepick', 1, { by: 0 }); }
      if (mode === 'conquer' || mode === 'race') { see('conquered', some(mode === 'conquer' ? 2.5 : 0.25), { r: o, by: 0 }); if (mode === 'conquer' && R() < 0.04) see('grandmuddle', 1); }
    }
    if (!arena) { see('driftgold', some(1 + 4 * skill)); see('driftpink', some(1)); see('driftgold', some(1.5 * skill)); see('near', some(3)); see('ability', some(1.5)); see('trick', some(1)); see('sling', some(0.6)); if (R() < 0.3) see('rocketstart', 1); if (R() < 0.15) see('tube', 1); see('fall', some(0.4)); }
    see('honk', g < 3 ? some(2) : some(1.2));
    const total = solo ? 1 : 6, place = solo ? 1 : R() < 0.2 + 0.25 * skill ? 1 : pick([[2, 3], [3, 3], [4, 2], [5, 1.5], [6, 0.7]]);
    const won = s.addRace(t.end({ place, total, mode, char, hits: t.n.hitsIn || 0, falls: t.n.falls || 0, margin: R() < 0.1 ? 0.2 : null }, sim, { track, mirror: R() < 0.08 }));
    for (const p of won) first.push([g + 1, p.key]); pace.push(s.won);
  }
  return { pace, first };
}
const runs = Array.from({ length: 200 }, (_, i) => play(100 + i, 60)), mean = (g) => runs.reduce((a, r) => a + r.pace[g - 1], 0) / runs.length;
assert(runs.every((r) => r.pace[0] >= 1), 'a prize after the first race');
assert(runs.every((r) => r.pace[2] >= 2), 'a second within three races');
console.log('mean prizes after race ' + [1, 2, 3, 5, 10, 15, 20, 25, 30, 45, 60].map((g) => g + ':' + mean(g).toFixed(1)).join('  '));
console.log('one player, prizes won in each of 30 races: ' + play(7, 30).pace.map((v, i, a) => v - (a[i - 1] || 0)).join(''));
const gap = runs.map((r) => { let g = 0, m = 0; for (let i = 1; i < 25; i++) { g = r.pace[i] > r.pace[i - 1] ? 0 : g + 1; m = Math.max(m, g); } return m; }).sort((a, b) => a - b);
console.log('longest dry spell in the first 25 races: typical ' + gap[100] + ', 9 in 10 under ' + (gap[180] + 1));
if (verbose) for (const p of PRIZES) { const at = runs.map((r) => r.first.find((f) => f[1] === p.key)?.[0] ?? 999).sort((a, b) => a - b); console.log(p.key.padEnd(18), 'median race', at[100] > 60 ? '>60' : at[100]); }
assert(mean(25) >= 25 / 2 && mean(25) <= 30, 'one per one to two races early: ' + mean(25));
assert(mean(60) - mean(30) < mean(30) - 0, 'rarer later');
console.log('prizes ok, ' + PRIZES.length + ' in the list');
