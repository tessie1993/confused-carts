// RoomNet races through a fake claude.ai room: presence only, late, coalesced and sometimes lost. node test/net-room.mjs [case,case]
import { Bot, Watch, sleep, until, ok, table, key, fails, tmp } from './net-lib.mjs';
import { FakeClaude } from './net-claude.mjs';
const { RoomNet } = await import(`${tmp}/src/net-room.js`); const only = process.argv[2]?.split(',');

const W = () => new FakeClaude();
async function bot(w, name, o) { const v = w.viewer(o), net = new RoomNet({ use: v.use, onReady: () => { b.readyCalled = true; } }), b = new Bot(null, name, { net }); b.v = v; if (net.available) throw new Error('available too early'); await until(() => net.available, 1000, 'ready'); return b; }
async function lobby(w, n, set, o) {
  const b = []; for (let i = 0; i < n; i++) b.push(await bot(w, 'P' + (i + 1), o)); const code = await b[0].net.create({ char: 'crane', ...set }); if (!code) throw new Error('no room');
  for (let i = 1; i < n; i++) if (!(await b[i].net.join(code, { char: ['', 'fox', 'koi'][i] }))) throw new Error('join ' + b[i].err); await until(() => b.every((x) => x.net.players.length === n && x.net.players.some((p) => p.me)), 4000, 'lobby full'); return { b, code };
}
const go = async (b) => { b.find((x) => x.net.isHost).net.start(); await until(() => b.every((x) => x.sim && x.sim.t > 0), 25000, 'race starts'); };
const agree = (b) => b.every((x) => key(x.res) === key(b[0].res)), ends = (b, s) => until(() => b.every((x) => x.res), s * 1000, 'final table everywhere');

const cases = {
  async three() {
    const w = W(), { b } = await lobby(w, 3, { track: 'eight', mode: 'race', laps: +process.env.LAPS || 3 }); ok(b[1].net.players[0].host && b[0].readyCalled, 'lobby'); await go(b); const q = new Watch(b), s0 = w.sends, t0 = Date.now(); await ends(b, 200); const r = q.stop();
    console.log('    ' + table(b[0].res)); console.log('    positions', JSON.stringify(r)); console.log(`    ${((w.sends - s0) / ((Date.now() - t0) / 1000) / 3).toFixed(1)} presence sends/s each, biggest ${w.max} bytes, ping ${b.map((x) => Math.round(x.net.rtt))}`);
    ok(b.every((x) => x.me.finished) && agree(b), 'everyone finished, same table'); ok(b.every((x) => x.res.filter((c) => c.kind !== 'ai').every((c) => Math.abs(c.time - b.find((y) => y.me.i === c.i).me.time) < 0.002)), 'times are the drivers\' own'); ok(r.along.p95 < 6 && r.across.p95 < 2.6 && r.clockMs.p95 < 60, 'positions and clocks close'); ok(w.max < 4096 && !w.over, 'presence below 4 KiB');
    await until(() => b.every((x) => !x.net.players.some((p) => p.racing)), 5000, 'lobby again'); b.forEach((x) => { clearInterval(x.loop); x.sim = null; }); await go(b); ok(b.every((x) => x.sim.r.length === 6), 'rematch'); b.forEach((x) => x.stop());
  },
  async leave() { // the host closes the page
    const w = W(), { b } = await lobby(w, 3, { track: 'river', mode: 'race', laps: 2 }); await go(b); await until(() => b[1].sim.t > 15, 30000, 't15'); b[0].gone = true; clearInterval(b[0].loop); clearInterval(b[0].net.tick); b[0].v.gone(); await sleep(1500);
    ok(b[1].sim.host && !b[2].sim.host && b[1].sim.r.filter((r) => r.local).length === 5, 'next player drives the AI carts and the leaver\'s'); const t = b[1].sim.t - b[2].sim.t; ok(Math.abs(t) < 0.1, 'clock kept'); await ends(b.slice(1), 120); console.log('    ' + table(b[1].res)); ok(agree(b.slice(1)), 'same table'); b.forEach((x) => x.stop());
  },
  async drop() { // 4 s without a connection, then another player for good
    const w = W(), { b } = await lobby(w, 3, { track: 'river', mode: 'confusion', laps: 2 }); await go(b); await until(() => b[1].sim.t > 10, 30000, 't10'); b[1].v.offline(true); await sleep(4000); ok(b[0].sim.r[b[1].me.i].kind === 'ai', 'host drives the cart meanwhile'); b[1].v.offline(false); await sleep(2000);
    const z = b[0].sim.r[b[1].me.i]; ok(z.kind === 'remote' && b[1].me.kind === 'human' && b[1].me.local && Math.abs(z.d - b[1].me.d) < 25, `back in the seat (${(z.d - b[1].me.d).toFixed(1)} m off)`);
    b[2].v.offline(true); await until(() => b[2].closed, 14000, 'closed after 10 s'); await sleep(200); ok(b[2].sim.r.every((r) => r.local), 'races on alone'); await ends(b.slice(0, 2), 120); console.log('    ' + table(b[0].res)); ok(agree(b.slice(0, 2)), 'same table'); b.forEach((x) => x.stop());
  },
  async sleepy() { // host tab in the background
    const w = W(), { b } = await lobby(w, 2, { track: 'river', mode: 'coins' }); await go(b); await until(() => b[1].sim.t > 8, 30000, 't8'); b[0].asleep = true; await sleep(5000); ok(b[1].sim.host, 'silent host replaced'); b[0].asleep = false; await sleep(2500); ok(!b[0].sim.host && b[0].me.local && b[0].me.kind === 'human' && b[1].sim.r[b[0].me.i].kind === 'remote', 'cart back, host stays'); await ends(b, 140); console.log('    ' + table(b[0].res)); ok(agree(b), 'same table'); b.forEach((x) => x.stop());
  },
  async knockout() { const w = W(), { b } = await lobby(w, 2, { track: 'river', mode: 'knockout' }); await go(b); await ends(b, 170); console.log('    ' + table(b[0].res)); ok(agree(b), 'same table'); b.forEach((x) => x.stop()); },
  async misc() {
    const none = new RoomNet(); ok(!none.available && (await none.quick({})) === false && (await none.board({})).length === 0 && !(await none.submitScore({})).ok, 'outside claude.ai: quiet no-op'); none.start(); none.leave(); none.setChar('fox'); none.settings({});
    const w = W(), v0 = w.viewer({ noRoom: true, noDb: true }), n0 = new RoomNet({ use: v0.use }); await sleep(60); ok(!n0.available && !(await n0.submitScore({ mode: 'race', track: 'eight', name: 'a', char: 'fox', time: 110 })).ok, 'room and db missing');
    const b = []; for (let i = 0; i < 3; i++) b.push(await bot(w, i === 1 ? 'fuck' : 'Q' + i)); const c = await Promise.all(b.map((x) => x.net.quick({ char: 'koi' }))); await until(() => b.every((x) => x.net.players.length === 3), 5000, 'all in one quick room'); ok(c.every((q) => q === c[0]), 'three at the same moment share one room'); ok(b[0].net.players.some((p) => /^Racer/.test(p.name)), 'rude name replaced');
    b.forEach((x) => x.net.setReady(true)); await until(() => b.every((x) => x.sim), 8000, 'auto start'); const late = await bot(w, 'late'); const lc = await late.net.quick({}); ok(lc && lc !== c[0], 'a late player gets another room, not the running race');
    const x = await bot(w, 'x'); ok(!(await x.net.join('ZZZZ')) && x.err[0] === 'No room with that code', 'unknown code');
    const S = (o) => ({ mode: 'race', track: 'eight', mirror: false, name: 'Aiko', char: 'crane', time: 112, coins: 0, ...o }), [p, q] = [b[0].net, b[1].net]; ok((await p.submitScore(S())).rank === 1 && (await q.submitScore(S({ time: 105, name: 'Ren' }))).rank === 1 && !(await p.submitScore(S({ time: 113 }))).best && (await p.submitScore(S({ time: 100 }))).best, 'scores: better only'); ok((await p.submitScore(S({ time: 60 }))).error === 'implausible', 'impossible time refused');
    w.docs.set('evil', { mode: 'race', track: 'eight', mirror: false, name: '<img onerror=1>', char: 'crane', time: 95, coins: 0 }); w.docs.set('evil2', { mode: 'race', track: 'eight', mirror: false, name: 'Fast', char: 'crane', time: 1, coins: 0 }); w.docs.set('evil3', { mode: 'race', track: 'eight', mirror: false, name: { a: 1 }, char: 7, time: 'x' });
    const t = await q.board(S()); ok(t.length === 2 && t[0].time === 100 && t[1].name === 'Ren', 'bad documents are ignored');
    const e = await bot(w, 'evil'), code = await b[2].net.create({}); await e.net.join(code); e.net.put({ h: { t: 5, seats: 'x' }, s: { a: 1 }, e: [1, 'x'], p: { n: 5, c: {}, j: 'x' } }); await sleep(500); ok(b[2].net.isHost && b[2].net.players.length === 2, 'garbage presence does no harm'); [...b, late, x, e].forEach((y) => y.stop());
  },
};
const run = Object.keys(cases).filter((k) => !only || only.includes(k));
await Promise.all(run.map(async (k) => { try { await cases[k](); } catch (e) { ok(false, k + ': ' + e.message); console.log(e.stack.split('\n').slice(1, 5).join('\n')); } console.log('-- ' + k); }));
console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
