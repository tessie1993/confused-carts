// Fails when a message letter or an event kind is used twice, is said and not handled, or gets past the check as nonsense.
// node test/net-letters.mjs
import fs from 'node:fs';
import { NetRace, Sim, Track, ROSTER, aiThink, CQ, DT, ok, fails, tmp } from './net-lib.mjs';
const { sane } = await import(`${tmp}/src/netplay.js`), { may } = await import(`${tmp}/server/logic.js`);
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const NP = read('src/netplay.js'), between = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i + a.length, j); };
const all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);
const twice = (a) => [...new Set(a.filter((v, i) => a.indexOf(v) !== i))];
const same = (a, b) => [...a].filter((v) => !b.includes(v)).concat(b.filter((v) => !a.includes(v)).map((v) => 'not ' + v));
const none = (list, what) => ok(!list.length, what + (list.length ? ': ' + list.join(' ') : ''));

console.log('letters');
// read from the text: a key written twice in an object is silently one key (that is how Q and T were once both taken)
const shape = all(between(NP, 'const SHAPE = {', '};'), /(\w+):/g), handled = all(between(NP, '  apply(e) {', '  // The rocket or flame'), /case '(\w+)':/g);
const said = [...new Set(all(NP, /say\((?:[^[\n]*\/\/[^\n]*\n)?[^['\n]*\['(\w+)'/g))];
none(twice(shape), 'no letter has two shapes'); none(twice(handled), 'no letter is handled twice'); none(same(shape, handled), 'every letter with a shape is handled, and no other'); none(same(shape, said), 'every letter with a shape is said, and no other');
ok(shape.every((c) => c.length === 1), 'letters are letters');

console.log('event kinds');
const list = (name) => all(between(NP, `const ${name} = new Set([`, '])'), /'(\w+)'/g);
const SAY = list('SAY'), THING = list('THING'), KIND = between(NP, "const KIND = new Set('", "'").split(' '), TOLD = all(between(NP, '  tell(e) {', '  /* ---- incoming'), /case '(\w+)':/g), GIFT = all(between(NP, 'const GIFT = [', ']'), /'(\w+)'/g), TIMED = all(between(NP, 'const TIMED = [', ']'), /'(\w+)'/g);
for (const [n, l] of Object.entries({ SAY, THING, KIND, GIFT, TIMED, TOLD })) none(twice(l), n + ' holds nothing twice');
none(SAY.filter((t) => THING.includes(t) || TOLD.includes(t)).concat(THING.filter((t) => TOLD.includes(t))), 'no event goes out two ways');
const RULES = ['sim', 'skills', 'skills2', 'bump', 'boss', 'ring', 'twists', 'conquer', 'roadkit'].map((f) => read(`src/${f}.js`)).join('\n');
const emitted = (t) => new RegExp(`(emit|reward)\\([^\\n]*'${t}'`).test(RULES);
none(SAY.concat(THING, TOLD).filter((t) => !emitted(t)), 'everything that is passed on is something the rules emit');
const hits = [...new Set(all(RULES, /(?:\.hit\(\w+, |strike\(sim, c, )'(\w+)'/g))];
ok(hits.length > 15, hits.length + ' kinds of blow found'); none(hits.filter((k) => !KIND.includes(k)), 'every kind of blow gets through the check');
ok(GIFT.length === 7, 'seven gifts have a number');

console.log('who is believed');
const HOSTS = ['D', 'T', 'W', 'O'];
ok(shape.every((c) => may(c, true, true)) && shape.every((c) => may(c, true, false) === !HOSTS.includes(c)), 'a driver speaks for its own cart, only the host drops the parcel, runs the fork, swaps and knocks out');
ok(shape.every((c) => may(c, false, true) === 'FOWDT'.includes(c) && !may(c, false, false)), 'nobody else speaks for another cart');
ok(!may('', true, true) && !may('FO', false, true) && !may(['F'], false, true) && !may(undefined, true, true), 'only single letters');
ok(/may\(e\[0\]/.test(read('server/logic.js')) && /may\(v\[0\]/.test(read('src/net-room.js')), 'both servers ask the same rule');

console.log('the server and the client agree on message names');
const LOGIC = read('server/logic.js'), NET = read('src/net.js'), up = [...new Set(all(NP + NET, /\bsend\(\['(\w+)'/g))], cases = all(between(LOGIC, '  message(slot, text) {', '  // [\'x\', raceMs'), /case '(\w+)':/g);
none(twice(cases), 'the server handles each once'); none(same(up, cases), 'what the client sends is what the server handles (ping as text apart)');
const down = [...new Set(all(LOGIC, /(?:tell|racers|all|send)\(\['(\w+)'/g).concat(all(LOGIC, /JSON\.stringify\(\['(\w+)'/g), ['err']))], takes = all(between(NET, '  take(m) {', '  // While the tab sleeps'), /case '(\w+)':/g);
none(twice(takes), 'the client handles each once'); none(same(down, takes), 'what the server sends is what the client handles');

/* ---------- real races: everything said passes the check and can be applied on another device ---------- */
const make = (mode, road, mine, boss) => {
  const chars = ROSTER.map((c) => c.id), from = (make.n = (make.n || 0) + 3), grid = Array.from({ length: 6 }, (_, i) => ({ id: i, char: chars[(from + i) % chars.length], kind: mine ? 'human' : 'remote', name: 'P' + i, ...(boss && i === 5 ? { boss } : {}) }));
  const race = new NetRace({ send() {}, players: [], q: [], sent: [], live: false }, { me: mine ? 0 : 7, grid, at: 1 }), sim = new Sim({ track: new Track(road), mode, laps: 2, seed: 4 + from, racers: race.racers({ assist: 0.8 }) });
  race.attach(sim); for (const r of sim.r) r.local = mine; sim.host = mine; return { race, sim };
};
const finite = (sim) => sim.r.every((r) => Number.isFinite(r.d + r.x + r.h + r.v));
console.log('what real races say');
const heard = new Map(), bad = [];
for (const [mode, road, boss] of [['race', 'eight'], ['race', 'river', 'tengu'], ['confusion', 'spine'], ['conquer', 'bath'], ['ring', 'ring'], ['coins', 'whale'], ['knockout', 'palace']]) {
  const a = make(mode, road, true, boss), b = make(mode, road, false, boss), out = [];
  a.race.say = (e) => out.push(e);
  let n = 0;
  while (a.sim.phase !== 'done' && a.sim.t < 180) {
    a.race.beforeStep(); if (a.sim.tick % 1 === 0) for (const r of a.sim.r) if (!r.finished && !r.out && r.kind === 'human') { aiThink(a.sim, r, DT); if (a.sim.tick % 300 === r.i * 40) r.ki = 3; }
    a.sim.step(); a.race.afterStep(); a.sim.events.length = 0;
    b.sim.step(); for (const e of out.splice(0)) { n++; heard.set(e[0], (heard.get(e[0]) || 0) + 1); const w = JSON.parse(JSON.stringify(e)); if (!sane(w)) bad.push(JSON.stringify(w)); else b.race.apply(w); }
    b.sim.events.length = 0;
  }
  ok(finite(b.sim), `${mode} on ${road}: ${n} messages`);
}
none([...new Set(bad)].slice(0, 6), 'nothing a real race says is refused');
console.log('   ', JSON.stringify(Object.fromEntries([...heard].sort())));

console.log('nonsense from a stranger');
const junk = [null, 0, 1, 'x', 'F', {}, [], ['constructor', 0], ['__proto__', 0], ['toString', 0], ['FO', 0, 0], ['F'], ['F', 0], ['s', 'length'], ['s', NaN], ['s', 0, 0], ['u', 0, 0, 'x', 0, 0, 0], ['h', 0, 'constructor', 0], ['h', 0, ['ball'], 0], ['e', 0, 'done', 0, 0], ['o', 0, 0, 0, 'go', 0, 0, 0], ['W', 0, [null]], ['b', 0, 1e9, 0], ['b', 0, Infinity, 0]];
ok(junk.every((e) => !sane(e)), 'wrong shapes, unknown words and endless numbers are refused');
let seed = 1; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, pick = (l) => l[rnd(l.length)];
const NUM = [0, 1, 2, 3, 5, 6, 7, -1, -2, -3, 1.5, -0.5, 12, 99, 1000, -1000, 123456, 9e7, -9e7];
const value = (c) => c === 'n' ? pick(NUM) : c === 'k' ? pick([0, ...KIND]) : c === 't' ? pick(THING) : c === 'y' ? pick(SAY) : c === 'a' ? Array.from({ length: rnd(10) }, () => pick(NUM)) : Array.from({ length: 2 }, () => ({ i: pick(NUM), d: pick(NUM), x: pick(NUM) }));
const SHAPE = Object.fromEntries(all(between(NP, 'const SHAPE = {', '};'), /(\w+: '\w*')/g).map((s) => [s.split(':')[0], s.split("'")[1]]));
for (const [mode, road, boss] of [['race', 'eight', 'tengu'], ['conquer', 'river'], ['ring', 'ring'], ['coins', 'spine']]) {
  let { race, sim } = make(mode, road, false, boss), done = 0, err = '';
  for (let i = 0; i < 500; i++) sim.step();
  try {
    for (let k = 0; k < 6000; k++) {
      const c = pick(shape), e = [c, rnd(3) ? rnd(6) : pick(NUM), ...[...SHAPE[c]].map(value)]; if (!sane(e)) throw new Error('not sane ' + JSON.stringify(e));
      try { race.apply(e); sim.step(); } catch (x) { throw new Error(x.message + ' after ' + JSON.stringify(e) + ' ' + x.stack.split('\n')[1]); }
      sim.events.length = 0; done++; if (!finite(sim)) throw new Error('not a number after ' + JSON.stringify(e));
      if (k % 500 === 499) { ({ race, sim } = make(mode, road, false, boss)); for (let i = 0; i < 500; i++) sim.step(); } // fresh carts, or the first word on everything ends it
    }
  } catch (x) { err = x.message; }
  ok(!err, `${mode}: ${done} strange messages do no harm` + (err ? ' — ' + err : ''));
}
console.log('the server with a stranger in the room');
{ const { Room, finalRows } = await import(`${tmp}/server/logic.js`); let now = 1000; const got = [[], [], []];
  const room = new Room({ now: () => now, send: (s, t) => got[s].push(JSON.parse(t)), close() {}, save() {}, wake() {}, hub() {} });
  for (let i = 0; i < 2; i++) { room.join({ code: 'BCDF', tok: 'token-number-' + i, name: 'n' + i, char: 'fox', make: i ? '' : 'c' }); room.joined(i); }
  const msg = (who, m) => { now += 100; room.message(who, typeof m === 'string' ? m : JSON.stringify(m)); };
  let err = ''; try {
    for (const m of ['', '{', 'null', '{}', '[]', '["x"]', ['x', 1, 2, 3, 4], ['x', 1, [null, 'a', {}], [null, 1, {}, ['F'], ['F', '__proto__'], ['F', 'length', 1], ['F', 9, 1]], 0], ['char', '__proto__'], ['name', {}], ['set', 'x'], ['fin', 5], ['constructor'], ['loaded']]) msg(1, m);
    msg(0, ['start']); msg(0, ['loaded']); msg(1, ['loaded']); now += 1000; // racing, and nobody silent long enough to lose the host's place
    const R = room.S.race, me = R.grid.findIndex((g) => g.id === 1), ai = R.grid.findIndex((g) => g.id < 0); got[0].length = 0;
    msg(1, ['x', 0, [[ai, ...Array(14).fill(0)]], [['W', me, []], ['D', me, 9], ['T', me, 0, 0, 0, 0, 0], ['O', me, 1, 1], ['F', ai, 1, 1, []], ['F', '__proto__', 1, 1, []], ['F', 1.5, 1, 1, []]], 0]);
    ok(!got[0].some((m) => m[0] === 'x' && (m[3].length || m[4].length)) && !Object.keys(R.fin).length && !Object.keys(R.out).length, 'a guest cannot swap, drop, choose, knock out, finish or drive another cart');
    msg(0, ['x', 0, [], [['D', me, 9]], 0]); ok(got[1].some((m) => m[0] === 'x' && m[4].some((e) => e[0] === 'D')), 'the host drops the parcel on a guest');
    msg(0, ['bye']); msg(1, ['bye']); ok(room.S === null, 'an empty room is gone');
  } catch (x) { err = x.message; }
  ok(!err, 'nothing thrown' + (err ? ': ' + err : ''));
  // ring: lanterns and bumps decide, whether a cart finished or was sent over; of two that are out, the later is ahead
  const rows = finalRows(4, 'ring', { 0: [110000, 1002], 1: [110000, 3000] }, {}, { 2: [2, 40000, 4], 3: [3, 90000, 4] });
  ok(rows.map((r) => r[0]).join('') === '1032', 'the ring table goes by lanterns, then bumps, then who lasted: ' + rows.map((r) => r[0]).join(''));
}
console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
