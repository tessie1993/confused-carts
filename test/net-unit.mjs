// Fast checks without a network: offline patch safety, names, scores, null Net. node test/net-unit.mjs
import { DatabaseSync } from 'node:sqlite';
import { Net, Sim, SimOrig, Track, ROSTER, ok, fails } from './net-lib.mjs';
import { LENGTHS, Hub, cleanName, newCode, goodCode, cleanSettings } from '../server/logic.js';
import { ROADS, PRINTS } from '../server/roadtable.js';
import { table } from '../server/roadtable.mjs';
import { LAYOUTS } from '../src/track.js';

console.log('offline race is unchanged by the patch');
for (const mode of ['race', 'knockout', 'confusion', 'coins']) {
  const run = (S) => { const s = new S({ track: new Track('eight', false), mode, seed: 11, laps: 2, racers: ROSTER.slice(0, 6).map((c, i) => ({ char: c.id, kind: 'ai', skill: 0.4 + i * 0.1 })) }); let n = 0; while (s.phase !== 'done' && s.t < 200) { s.step(); n += s.events.filter((e) => e.type !== 'ends').length; s.events.length = 0; } return JSON.stringify([n, s.t, s.results().map((r) => [r.i, r.time, r.coins, r.out])]); };
  ok(run(Sim) === run(SimOrig), mode);
}
console.log('the road table matches the roads (if not: node server/roadtable.mjs)');
const built = table();
ok(JSON.stringify(ROADS) === JSON.stringify(built.roads), 'lengths and perfect laps');
ok(JSON.stringify(PRINTS) === JSON.stringify(built.prints), 'skies');
for (const k in LENGTHS) ok(new Track(k, false).length === LENGTHS[k], k);
for (const k in LAYOUTS) if (!LAYOUTS[k].open) ok(k in LENGTHS, `${k} can be raced online`);
for (const [k, [len, lap]] of Object.entries(ROADS)) ok(lap * 3 > 40 && lap > len / 130 && lap <= len / 92 + 0.1, `${k} has a fair limit`);
console.log('names');
for (const n of ['Aiko', 'Zoë 7', '鶴ちゃん', "O'Neil", 'x-ray', 'Scunthorp', 'がんばれ']) ok(cleanName(n) === n.normalize('NFKC'), 'keeps ' + n);
for (const n of ['', '   ', 'a'.repeat(15), '<b>hi</b>', 'fuck', 'F.U.C.K', 'sh1t', 'n1gg3r', '...', 'a\u0000b', 'hi\u202Eok', null, {}]) ok(cleanName(n) === null, 'refuses ' + JSON.stringify(n));
ok(Array.from({ length: 500 }, newCode).every(goodCode), 'room codes'); ok(cleanSettings({ track: '__proto__', mode: 'trial', laps: 99, level: 'x' }).track === 'eight' && cleanSettings({ laps: 99 }).laps === 5, 'settings are checked');

console.log('leaderboard');
const db = new DatabaseSync(':memory:'); let now = 1e12; const hub = new Hub((q, ...a) => db.prepare(q).all(...a), () => now), D = 'device-000000001';
const S = (o) => ({ mode: 'race', track: 'eight', mirror: false, name: 'Aiko', char: 'crane', time: 112.345, coins: 0, dev: D, ...o }), put = (o) => { now += 20000; return hub.score(S(o), 'ip'); };
let r = await put(); ok(r.ok && r.best && r.rank === 1, 'takes a normal race time');
r = await put({ time: 120 }); ok(r.ok && !r.best && r.rank === 1, 'a slower time does not replace the best');
r = await put({ time: 105 }); ok(r.best && hub.board(S()).length === 1 && hub.board(S())[0].time === 105, 'a faster time does, one row per name and device');
r = await put({ dev: 'device-000000002', time: 108 }); ok(r.rank === 2, 'same name on another device is its own row');
for (const [o, e, w] of [[{ time: ROADS.eight[1] * 3 - 0.5 }, 'implausible', 'faster than a perfect run'], [{ time: 85, track: 'river' }, '', 'fine on the short track'], [{ time: ROADS.spine[1] * 3 - 0.5, track: 'spine' }, 'implausible', 'too fast on the long track'], [{ time: NaN }, 'numbers', 'NaN'], [{ time: '100' }, 'numbers', 'text as time'], [{ time: 1e9 }, 'implausible', 'huge time'], [{ mode: 'fly' }, 'board', 'unknown mode'], [{ track: 'nowhereville' }, 'board', 'unknown track'], [{ track: 'constructor' }, 'board', 'odd track key'], [{ char: 'cow' }, 'char', 'unknown cart'], [{ name: 'fuck' }, 'name', 'rude name'], [{ name: 'x'.repeat(30) }, 'name', 'long name'], [{ dev: 'x' }, 'device', 'bad device'], [{ laps: 1 }, 'laps', 'one lap race'], [{ mode: 'coins', time: 120.01, coins: 90 }, '', 'coin rush'], [{ mode: 'coins', time: 120.01, coins: 9000 }, 'implausible', 'too many coins'], [{ mode: 'coins', time: 60, coins: 90 }, 'implausible', 'short coin rush'], [{ mode: 'knockout', time: 110, place: 2 }, 'place', 'knockout lost'], [{ mode: 'knockout', time: 110, place: 1 }, '', 'knockout won']]) { const q = await put(o); ok(e ? q.error === e : q.ok, `${e ? 'refuses' : 'takes'}: ${w}`); }
now += 70000; await put({ mode: 'knockout', time: 110, place: 1 }); ok(hub.board({ mode: 'knockout', track: 'eight' })[0].wins === 2, 'knockout wins add up');
ok(hub.board({ mode: 'coins', track: 'eight' })[0].coins === 90 && hub.board({ mode: 'race', track: 'eight', mirror: 1 }).length === 0, 'boards are separate');
now += 70000; let slow = 0; for (let i = 0; i < 12; i++) { const q = await hub.score(S({ time: 100 - i * 0.1 }), 'ip2'); slow += q.error === 'slow down'; } ok(slow === 4, 'more than 8 a minute are refused');
for (let i = 0; i < 70; i++) await put({ track: 'spine', dev: 'device-many-' + (100 + i), time: 200 - i }); const b = hub.board({ mode: 'race', track: 'spine' }); ok(b.length === 50 && b[0].time === 131 && b[49].time === 180, 'keeps the best 50');
ok(!JSON.stringify(db.prepare('SELECT * FROM scores').all()).match(/device-|ip/), 'no address and no raw device id stored');

console.log('Taking over a cart in any state');
{ const { Sim } = await import('../src/sim.js'), { Track } = await import('../src/track.js'), { NetRace } = await import('../src/netplay.js'), track = new Track('eight'), bad = [];
  for (const k of ['tube', 'flung', 'spin', 'surf', 'stone', 'horn', 'breath', 'soar', 'ghost', 'hook', 'flat', 'fall', 'glide', 'shield', 'act']) for (const char of ['crane', 'koi', 'beetle', 'tanuki', 'dragon', 'fox']) {
    const grid = [{ id: 0, char, kind: 'remote' }, { id: 1, char: 'fox', kind: 'human' }], race = new NetRace({ send() {}, players: [], q: [], sent: [] }, { me: 1, grid, at: 1 }), sim = new Sim({ track, mode: 'race', laps: 3, seed: 5, level: 0.6, racers: race.racers() });
    race.attach(sim); const r = sim.r[0]; r.local = false; sim.r[1].local = true; sim.t = 5; sim.phase = 'race'; Object.assign(r, { d: 300, x: 2, v: 70 }); r[k] = 0.4;
    race.setOwn([1, 1], 1); for (let i = 0; i < 300; i++) sim.step(); if (![r.d, r.x, r.h, r.v].every(Number.isFinite)) bad.push(char + ' ' + k);
  }
  ok(!bad.length, 'the cart stays on the road' + (bad.length ? ': ' + bad.join(', ') : '')); }

console.log('Net without a server');
const n = new Net(null); let threw = false;
try { n.on('room', () => {}); await n.connect('a'); await n.quick({}); await n.create({}); await n.join('BCDF'); n.setChar('fox'); n.setReady(true); n.settings({}); n.start(); n.leave(); threw = (await n.board({})).length !== 0 || (await n.submitScore({})).ok; } catch (e) { threw = e; }
ok(!threw && !n.available && n.status === 'off', 'every call is a quiet no-op');
const w = new Net('http://localhost:9'); ok(await w.connect('a') === false && await w.quick({}) === false && (await w.board({ mode: 'race' })).length === 0, 'server down: no throw');
console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
