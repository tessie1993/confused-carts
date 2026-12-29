// Store, campaign and steering maths. Run: node test/input-node.mjs
import assert from 'assert/strict';
import { Store, KEY } from '../src/store.js';
import { CHAPTERS, STAGES, TITLES, judge, stageById, stageRacers } from '../src/campaign.js';
import { ROSTER, MODES } from '../src/roster.js';
import { LAYOUTS, Track } from '../src/track.js';
import { PRINTS } from '../src/world.js';
import { Sim } from '../src/sim.js';
import { curve, ramp, tiltAngle } from '../src/input.js';
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok  ', name); };
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);

/* store */
test('defaults and options survive a reload', () => {
  const ls = mem(), s = new Store(ls); assert.equal(s.options.assist, 0.6); assert.equal(s.options.touchLayout, 'slider');
  s.set('assist', 7); s.set('name', '  Mochi <b>\u0000 King of Everything '); assert.equal(s.set('quality', 'x'), false); assert.equal(s.set('__proto__', 1), false);
  const t = new Store(ls); assert.equal(t.options.assist, 1); assert.ok(t.options.name.length <= 14 && !/[<>]/.test(t.options.name)); t.set('name', ''); assert.ok(t.options.name.length > 0);
});
test('touch devices start with more steering help', () => { globalThis.matchMedia = () => ({ matches: true }); assert.equal(new Store(mem()).options.assist, 0.75); delete globalThis.matchMedia; });
test('broken, hostile and future saves', () => {
  for (const bad of ['{', 'null', '[]', '7', '"x"', '{"options":3,"boards":[],"stars":"a"}', '{"v":1,"boards2":{"race|eight|0":[null,{"time":"3"},{"time":-4},{"time":1e99},{"time":100,"char":"dog","name":5}]},"stars":{"w1":9,"zz":3,"w2":null}}']) {
    const ls = mem({ [KEY]: bad }), s = new Store(ls); assert.equal(s.options.music, 0.7); s.set('music', 0.2); assert.equal(new Store(ls).options.music, 0.2);
  }
  const s = new Store(mem({ [KEY]: '{"v":1,"boards2":{"race|eight|0":[{"time":100,"char":"dog","name":5},{"time":90}]},"stars":{"w1":9,"zz":3}}' }));
  assert.deepEqual(s.board('race', 'eight', false).map((e) => [e.time, e.char, e.name]), [[90, 'crane', 'Nobody'], [100, 'crane', 'Nobody']]); assert.deepEqual(s.campaign.stars, { w1: 3 });
  const ls = mem({ [KEY]: '{"v":9,"options":{"sfx":0.1}}' }); assert.equal(new Store(ls).options.sfx, 0.1); assert.ok(ls.m.get(KEY + ':v9'));
  const ls2 = mem({ [KEY]: '{nope' }); new Store(ls2); assert.equal(ls2.m.get(KEY + ':broken'), '{nope');
  assert.equal(new Store(mem({ [KEY]: '{"opts":{"sfx":0.3}}' })).options.sfx, 0.3); // version 0
});
test('blocked and full storage', () => {
  const no = () => { throw new Error('denied'); }, s = new Store({ getItem: no, setItem: no, removeItem: no });
  s.set('sfx', 0.4); assert.equal(s.options.sfx, 0.4); assert.equal(s.submit({ mode: 'race', track: 'eight', char: 'fox', time: 111 }).rank, 1); assert.equal(s.board('race', 'eight').length, 1);
  assert.ok(s.saveGhost('eight', false, { time: 9, char: 'fox', data: [1, 2] })); assert.equal(s.ghost('eight', false).data[1], 2); assert.equal(s.persistent, false); s.reset();
});
test('a full disk gives up ghosts before progress', () => {
  const m = new Map(), size = () => [...m.values()].reduce((n, v) => n + v.length, 0);
  const ls = { getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k), setItem: (k, v) => { if (size() - (m.get(k)?.length || 0) + v.length > 9000) throw new Error('quota'); m.set(k, v); } };
  const s = new Store(ls); for (const t of ['eight', 'river']) s.saveGhost(t, false, { time: 90, char: 'fox', data: new Array(700).fill(1) });
  s.saveTale({ a: 'x' }); for (let i = 0; i < 40; i++) s.submit({ mode: 'race', track: 'eight', name: 'P' + i, char: 'koi', time: 100 - i });
  for (let i = 0; i < 40; i++) s.submit({ mode: 'race', track: 'river', name: 'Q' + i, char: 'koi', time: 100 - i });
  assert.equal(s.persistent, true); assert.equal(new Store(ls).board('race', 'river').length, 10);
});
test('boards sort by mode and keep ten', () => {
  const s = new Store(mem());
  for (let i = 0; i < 14; i++) s.submit({ mode: 'race', track: 'river', mirror: false, name: 'P' + i, char: 'koi', time: 100 + ((i * 5) % 14), coins: 0, place: 1 });
  const b = s.board('race', 'river', false); assert.equal(b.length, 10); assert.deepEqual(b.map((e) => e.time), [100, 101, 102, 103, 104, 105, 106, 107, 108, 109]);
  assert.deepEqual(s.submit({ mode: 'race', track: 'river', time: 200 }), { rank: null, best: false }); assert.deepEqual(s.submit({ mode: 'race', track: 'river', time: 50 }), { rank: 1, best: true, first: false });
  assert.equal(s.submit({ mode: 'race', track: 'river', time: 40, laps: 2 }).rank, null); assert.equal(s.submit({ mode: 'race', track: 'river', time: NaN }).rank, null); assert.equal(s.submit({ mode: 'x', track: 'river', time: 50 }).rank, null);
  assert.equal(s.board('race', 'river', true).length, 0);
  s.submit({ mode: 'coins', track: 'eight', time: 120, coins: 30 }); assert.equal(s.submit({ mode: 'coins', track: 'eight', time: 120, coins: 70 }).rank, 1);
  s.submit({ mode: 'knockout', track: 'eight', time: 50, place: 5 }); assert.equal(s.submit({ mode: 'knockout', track: 'eight', time: 110, place: 1 }).rank, 1);
});
test('ghosts round trip, slower ones are refused', () => {
  const ls = mem(), s = new Store(ls), data = Float32Array.from({ length: 15000 }, (_, i) => Math.sin(i) * 900);
  assert.ok(s.saveGhost('spine', true, { time: 118.2, char: 'fox', data })); assert.equal(s.saveGhost('spine', true, { time: 119, char: 'koi', data }), false);
  const g = new Store(ls).ghost('spine', true); assert.equal(g.char, 'fox'); assert.deepEqual(g.data, data); assert.equal(s.ghost('spine', false), null);
  ls.setItem(KEY + ':ghost2:spine:1', '{"time":3,"data":"@@"}'); assert.equal(s.ghost('spine', true), null);
});
test('stages open one by one, or after three failed tries', () => {
  const ls = mem(), s = new Store(ls); assert.ok(s.unlocked('stage', 'w1') && !s.unlocked('stage', 'w2')); assert.ok(s.unlocked('track', 'spine') && s.unlocked('cart', 'dragon'));
  assert.deepEqual(s.finishStage('w1', 2).map((u) => u.id), ['bump', 'lost']); assert.deepEqual(s.finishStage('w1', 1), []); assert.equal(s.campaign.stars.w1, 2);
  assert.deepEqual([s.finishStage('bump', 0).length, s.finishStage('bump', 0).length, s.finishStage('bump', 0).map((u) => u.id)], [0, 0, ['w2']]); assert.ok(new Store(ls).unlocked('stage', 'w2'));
  for (const st of STAGES) s.finishStage(st.id, 3); assert.equal(s.campaign.total, STAGES.length * 3); assert.ok(TITLES.every((t) => s.unlocked('title', t.id))); assert.ok(s.set('title', 'master'));
  s.reset(); assert.deepEqual(s.campaign.stars, {}); assert.ok(!s.unlocked('stage', 'w2'));
});

/* steering */
test('steering curve, key ramp and tilt', () => {
  assert.equal(curve(0.03), 0); assert.equal(curve(1), 1); assert.equal(curve(-1), -1); assert.ok(curve(0.5) > 0.2 && curve(0.5) < 0.5); near(curve(0.4), -curve(-0.4));
  let v = 0, f = 0; while (v < 1) { v = ramp(v, 1, 1 / 60); f++; } assert.ok(f >= 8 && f <= 14, 'full lock in ' + f + ' frames'); f = 0; while (v > 0) { v = ramp(v, -1, 1 / 60); f++; } assert.ok(f <= 6);
  // Held in landscape and leaning back 45 degrees, then turned clockwise: right, in both landscape directions.
  near(tiltAngle(0, -45, 90), 0); near(tiltAngle(20, -60, 90), 20); near(tiltAngle(-20, 60, 270), 20); assert.ok(tiltAngle(30, 20, 0) > 10);
});

/* campaign */
test('campaign covers everything and ramps up', () => {
  const set = (k) => new Set(STAGES.map((s) => s[k])); assert.equal(CHAPTERS.length, 5); assert.equal(STAGES.length, 24); assert.equal(set('id').size, STAGES.length); assert.deepEqual([...set('mode')].sort(), Object.keys(MODES).sort());
  const last = STAGES[STAGES.length - 1]; assert.equal(last.id, 'last'); assert.deepEqual(last.boss, ['daruma', 'namazu', 'tengu']); assert.ok(last.level > STAGES[0].level + 0.5);
  const avg = CHAPTERS.map((c) => c.stages.reduce((a, s) => a + s.level, 0) / c.stages.length); avg.forEach((v, i) => assert.ok(!i || v > avg[i - 1], 'chapter ' + (i + 1)));
  for (const c of CHAPTERS) for (const t of [c.name, c.intro, ...c.stages.flatMap((s) => [s.name, ...s.goals.map((g) => g.text)])]) assert.ok(t && !/[—–]/.test(t), t);
  for (const s of STAGES) assert.equal(s.goals.length, 3); // what is said: test/story.mjs
});
test("every stage's road and sky exists after the fallback, and at least 15 different road ids are named", () => {
  for (const s of STAGES) { assert.ok(LAYOUTS[s.track], s.id + ' road ' + s.track); assert.ok(LAYOUTS[s.fallback], s.id + ' fallback ' + s.fallback); assert.ok(PRINTS[s.print], s.id + ' sky ' + s.print); assert.ok(s.road && (s.track === s.road || !LAYOUTS[s.road]), s.id); }
  assert.ok(new Set(STAGES.map((s) => s.road)).size >= 15);
});
test('goals read only result fields; judge holds back stars on a miss', () => {
  const ok = new Set(['place', 'total', 'time', 'best', 'laps', 'coins', 'hits', 'falls', 'golds', 'turbos', 'gifts', 'overcooked', 'char', 'mode', 'rice', 'beat', 'masks', 'bumps', 'ringouts', 'parcels', 'bangs', 'fates', 'conquered']);
  const spy = new Proxy({}, { get: (_, k) => { assert.ok(ok.has(k), String(k)); return 1; } }); for (const s of STAGES) for (const g of s.goals) g.test(spy);
  const s = STAGES[0]; assert.deepEqual(judge(s, { place: 1, golds: 2 }), { stars: 3, passed: true, goals: [true, true, true] });
  assert.deepEqual(judge(stageById('e5'), { place: 2, golds: 9, best: 30 }), { stars: 0, passed: false, goals: [false, true, false] }); assert.equal(judge(s, {}).stars, 0);
});
test('every stage is a valid race that finishes', () => {
  for (const s of STAGES) {
    const defs = stageRacers(s, 'crane', { kind: 'ai', skill: 0.6 }); assert.equal(defs.length, s.mode === 'trial' ? 1 : s.field ? s.field.length + [s.boss || []].flat().length + 1 : 6, s.id); assert.equal(new Set(defs.map((d) => d.char)).size, defs.length);
    const sim = new Sim({ track: new Track(s.track, s.mirror), mode: s.mode, laps: s.laps, seed: 11, level: s.level, racers: defs });
    while (sim.phase !== 'done' && sim.t < 300) { sim.step(); sim.events.length = 0; } assert.equal(sim.phase, 'done', s.id);
    const me = sim.results().find((r) => r.char === 'crane'), j = judge(s, { ...me, total: defs.length, hits: 0, falls: 0, golds: 4, turbos: 30, gifts: 6, overcooked: 0 }); assert.ok(j.stars >= 0 && j.stars <= 3);
    assert.ok(stageRacers(s, s.rival).every((d) => ROSTER.some((r) => r.id === d.char)));
  }
});
console.log(n, 'tests passed');

{ // first-race tips, seals and the remembered setup survive a reload
  const m = new Map(), ls = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }, a = new Store(ls), name = a.options.name;
  assert.equal(a.submit({ mode: 'race', track: 'eight', char: 'fox', time: 111 }).first, true);
  for (let i = 0; i < 3; i++) { assert.ok(a.tipDue('drift')); a.tipShown('drift'); } assert.ok(!a.tipDue('drift')); a.tipDone('steer');
  assert.equal(a.addSeals('eight', 1, 5), 5); a.saveSetup({ mode: 'race', track: 'river', char: 'koi', print: 'winter', laps: 2, level: 0.75 }); a.countRace();
  const b = new Store(ls); assert.equal(b.options.name, name); assert.ok(!b.tipDue('steer') && !b.tipDue('drift')); assert.equal(b.seals('eight', 1), 5); assert.equal(b.setup.track, 'river'); assert.equal(b.races, 1);
  b.resetTips(); assert.ok(b.tipDue('drift')); b.set('touchPos', { land: { gift: [0.3, 0.5], junk: [9, 9] } }); assert.deepEqual(new Store(ls).options.touchPos, { land: { gift: [0.3, 0.5] } }); assert.equal(b.options.autoGas, false); b.set('touchPos', { pport: { gas: [0.1, 0.9] } }); assert.deepEqual(new Store(ls).options.touchPos, { pport: { gas: [0.1, 0.9] } });
  console.log('ok   tips, seals, setup and button places are remembered');
}
