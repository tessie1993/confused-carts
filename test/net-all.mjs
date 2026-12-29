// Every mode and every road raced in a room, faster than life: node test/net-all.mjs <cf|dev|page> <mode> [case,case]
//                                                              node test/net-all.mjs <cf|dev|page> roads [road,road]
// cf is server/worker.js on a stand-in for Cloudflare, dev is server/dev.mjs, page is the room on claude.ai.
// Run one mode at a time on a shared machine. Cases: plain leave hostleave sleep sleephost frozen late loss drop, and
// full (six people), replace (someone joins onto a leaver's seat), alone (all racers go, the one who waited starts) and,
// for cf only, restart (a new version is put up mid race: every socket dies, one player never comes back).
import { startFake, wire, run, pass, time, cutLine, cf } from './net-fake.mjs';
import { Bot, ok, fails, tmp } from './net-lib.mjs';
import { FakeClaude } from './net-claude.mjs';
const { RoomNet } = await import(`${tmp}/src/net-room.js`), { LAYOUTS } = await import(`${tmp}/src/track.js`), { ROOM_MODES } = await import('../server/logic.js');
const [kind = 'cf', what = 'race', which] = process.argv.slice(2), page = kind === 'page';
const CASES = ['plain', 'leave', 'hostleave', 'sleep', 'sleephost', 'frozen', 'late', 'loss', 'drop', 'full', 'replace', 'alone', ...(kind === 'cf' ? ['restart'] : [])], ROADS = Object.keys(LAYOUTS).filter((k) => !LAYOUTS[k].open);
const srv = page ? null : await startFake(kind);
if (page) wire.lag = 0;

let room;
async function bot(name) {
  const load = 80 + Math.random() * 200;
  if (!page) return new Bot(srv.url, name, { load, fps: 30 });
  const v = room.viewer(), net = new RoomNet({ use: v.use }), b = new Bot(null, name, { net, load, fps: 30 }); b.v = v; await run(() => net.available, 2000, 'room ready'); return b;
}
// promises that wait on the pretended clock
async function settle(p, limit, what) { let v, over = false, err; p.then((x) => { v = x; over = true; }, (e) => { err = e; over = true; }); await run(() => over, limit, what); if (err) throw err; return v; }
async function race(mode, road, mirror, cas, laps) {
  room = new FakeClaude(); wire.lose = 0;
  const b = [await bot('Aiko'), await bot('Ben'), await bot('Cleo')], [h, g, i] = b, all = [...b];
  const code = await settle(h.net.create({ char: 'crane' }), 9000, 'create'); if (!code) throw new Error('no room ' + h.err);
  for (const [k, x] of [[1, g], [2, i]]) if (!(await settle(x.net.join(code, { char: ['', 'fox', 'koi'][k] }), 9000, 'join'))) throw new Error('join ' + x.err);
  if (cas === 'full') for (const [k, c] of [[3, 'dragon'], [4, 'beetle'], [5, 'tanuki']]) { const x = await bot('P' + k); b.push(x); all.push(x); if (!(await settle(x.net.join(code, { char: c }), 9000, 'join'))) throw new Error('join ' + x.err); }
  await run(() => b.every((x) => x.net.players.length === b.length), 9000, 'lobby');
  // the host picks in the lobby, as the road screen does; a guest's choice is ignored
  const got = {}; for (const x of b) x.net.on('room', (r) => { got[x.name] = r.settings; });
  g.net.settings({ track: 'moon', mode: 'coins' }); h.net.settings({ track: road, mirror, mode, laps, fill: true });
  const want = mode === 'ring' ? 'ring' : road;
  await run(() => b.every((x) => got[x.name]?.track === want && got[x.name].mode === mode && got[x.name].mirror === mirror && got[x.name].laps === laps), 6000, 'settings reach everybody: ' + JSON.stringify(got));
  if (!page) { await pass(12000); srv.evict(code); } // Cloudflare puts a quiet lobby to sleep
  h.net.start();
  await run(() => b.every((x) => x.sim && x.sim.t > 0), 30000, 'race starts');
  const w0 = { ...wire }, t0 = time(), sends0 = room.sends, in0 = cf.wsIn, rows0 = cf.rows, req0 = cf.requests;
  const bad = [];
  if (!b.every((x) => x.sim.track.id === want && !!x.sim.track.mirror === mirror && x.sim.mode === mode && x.sim.r.length === 6)) bad.push('road or field differs: ' + b.map((x) => x.sim.track.id + '/' + x.sim.track.mirror + '/' + x.sim.r.length));
  const banged = new Map(), gates = new Map();
  for (const x of b) x.after = (sim) => { for (const e of sim.events) { if (e.type === 'parcelbang') banged.set(x, (banged.get(x) || '') + e.r.i); if (e.type === 'fatepick') gates.set(x, (gates.get(x) || '') + e.rule); } };
  const seen = { n: 0, boss: 0, lives: 0, parcel: 0, fate: 0, worst: '' }; let back = 0;
  const there = () => b.filter((x) => !x.gone && !x.asleep && x.sim?.phase === 'race' && !x.net.race?.lost);
  const look = setInterval(() => {
    const v = there(); if (v.length < 2 || time() < back || v.some((x) => Math.abs(x.sim.t - v[0].sim.t) > 0.15)) return;
    seen.n++; const eq = (f) => v.every((x) => f(x.sim) === f(v[0].sim));
    for (const [k, f] of [['boss', (s) => s.r.map((r) => r.boss).join()], ['lives', (s) => s.r.map((r) => r.lives).join()], ['parcel', (s) => String(s.parcel?.i)], ['fate', (s) => String(s.fate && [Math.round(s.fate.d), s.fate.pick])]]) if (eq(f)) seen[k]++;
  }, 500);

  const at = (t) => run(() => h.sim.t >= t || g.sim.t >= t || b.some((x) => x.res), 90000, 't ' + t);
  let late = null;
  await at(10);
  if (cas === 'leave') { i.gone = true; i.stop(); }
  if (cas === 'hostleave') { h.gone = true; if (page) { clearInterval(h.loop); clearInterval(h.net.tick); h.v.gone(); } else h.stop(); }
  if (cas === 'sleep' || cas === 'sleephost') { const x = cas === 'sleep' ? g : h; x.asleep = true; await pass(20000); x.asleep = false; back = time() + 4000; }
  if (cas === 'frozen') { // nothing runs at all, then everything at once
    g.asleep = true; const look0 = g.net.look, ws = g.net.ws; let held = [];
    if (page) g.net.look = () => {}; else { clearInterval(g.net.tick); ws.onmessage0 = ws.onmessage; ws.onmessage = (e) => held.push(e); }
    await pass(20000); g.asleep = false; back = time() + 4000;
    if (page) g.net.look = look0; else { ws.onmessage = ws.onmessage0; for (const e of held) ws.onmessage(e); g.net.tick = setInterval(() => g.net.beat(ws), 500); }
  }
  if (cas === 'late') { late = await bot('late'); all.push(late); if (!(await settle(late.net.join(code, { char: 'dragon' }), 9000, 'late join'))) bad.push('the late player was refused: ' + late.err); await pass(3000); if (late.sim) bad.push('the late player got a cart in the running race'); }
  if (cas === 'loss') { if (page) for (const x of b) x.v.lossy(2, 15); else wire.lose = 12; }
  if (cas === 'drop') { if (page) { g.v.offline(true); await pass(4000); g.v.offline(false); } else await cutLine(g.net, 4000); back = time() + 3000; }
  if (cas === 'replace') { i.gone = true; i.stop(); await pass(page ? 13000 : 2000); late = await bot('new'); all.push(late); if (!(await settle(late.net.join(code, { char: 'dragon' }), 9000, 'join'))) bad.push('nobody can take the free seat: ' + late.err); await pass(3000); if (late.sim) bad.push('the newcomer took over the leaver\'s cart'); }
  if (cas === 'alone') {
    late = await bot('late'); all.push(late); await settle(late.net.join(code, { char: 'dragon' }), 9000, 'late join'); await pass(1000);
    for (const x of b) { x.gone = true; x.stop(); await pass(500); } clearInterval(look);
    await run(() => late.net.isHost && !late.net.players.some((p) => p.racing), 30000, 'the one who waited gets the lobby'); late.net.start(); await run(() => late.sim && late.sim.t > 0, 30000, 'and can start');
    late.stop(); await pass(15000); return { bad, seen, cost: {}, extra: '' };
  }
  if (cas === 'restart') { // the socket dies under everybody and the room's memory with it; Cleo's page is gone for good
    i.gone = true; clearInterval(i.loop); clearInterval(i.net.tick); i.net.want = false; i.net.ws.onclose = null; i.net.ws.cut = true;
    const socks = [...wire.sockets]; srv.evict(code); for (const w of socks) { const server = w.server; if (server) { server.readyState = 3; server.client = null; } if (w !== i.net.ws) w.closed(1006); } back = time() + 5000;
    await pass(14000); if (srv.room(code).S.p.length !== 2) bad.push('the player who never came back still holds a seat: ' + srv.room(code).S.p.map((p) => p.name + (p.on ? '' : ' off')));
  }
  const present = b.filter((x) => !x.gone);
  await run(() => present.every((x) => x.res), 420000, 'final table everywhere: ' + present.map((x) => `${x.name} t ${x.sim.t.toFixed(0)} ${x.sim.phase} host ${x.sim.host} told ${!!x.race.told} ${x.net.status}`));
  clearInterval(look);
  const tableOf = (x) => x.res.map((r) => [r.i, r.char, r.place, Math.round(r.time * 1000), r.coins, r.rice, r.lives, r.bumps, +r.out, +r.est].join()).join('|');
  if (!present.every((x) => tableOf(x) === tableOf(present[0]))) bad.push('tables differ: ' + present.map(tableOf).join('  //  '));
  const res = present[0].res;
  if (res.length !== 6 || res.map((r) => r.place).join('') !== '123456') bad.push('table is not six places');
  if (mode === 'ring' && res.some((r, k) => k && (r.lives > res[k - 1].lives || (r.lives === res[k - 1].lives && r.bumps > res[k - 1].bumps)))) bad.push('ring order: ' + res.map((r) => r.lives + '/' + r.bumps));
  if ((mode === 'coins' || mode === 'conquer') && res.some((r, k) => k && (mode === 'coins' ? r.coins > res[k - 1].coins : r.coins > res[k - 1].coins))) bad.push('not ordered by what was collected');
  if (mode === 'knockout' && present.some((x) => x.sim.r.filter((r) => r.out).length < 4)) bad.push('knockouts missing: ' + present.map((x) => x.sim.r.map((r) => r.outPlace || 0).join('')));
  if (mode === 'ring' && !present.every((x) => x.sim.r.map((r) => r.lives).join() === present[0].sim.r.map((r) => r.lives).join())) bad.push('lanterns differ: ' + present.map((x) => x.sim.r.map((r) => r.lives).join('')));
  if (mode === 'conquer' && !present.every((x) => x.sim.r.map((r) => r.rice).join() === present[0].sim.r.map((r) => r.rice).join())) bad.push('rice differs: ' + present.map((x) => x.sim.r.map((r) => r.rice)));
  for (const k of ['boss', 'lives', 'parcel', 'fate']) if (seen.n > 10 && seen[k] / seen.n < 0.85) bad.push(`${k} agreed only ${seen[k]}/${seen.n}`);
  // a phone that was away may miss the bang itself
  const steady = present.filter((x) => !(cas === 'drop' && x === g));
  if (new Set(steady.map((x) => banged.get(x) || '')).size > 1) bad.push('parcel went off differently: ' + steady.map((x) => banged.get(x)));
  if (new Set(steady.map((x) => gates.get(x) || '')).size > 1) bad.push('gates chosen differently: ' + steady.map((x) => gates.get(x)));
  if (!srv) { const size = room.max; if (room.over) bad.push('presence over 4 KiB: ' + room.over.length); seen.size = size; }
  // what it costs: the server's bucket refills 40 messages a second, a race may send 20 (NetRace SOON_MS), a page room's presence holds 4 KiB
  const sec = (time() - t0) / 1000, per = (v) => v / sec / b.length, up = per(page ? room.sends - sends0 : wire.sent - w0.sent), cost = { s: Math.round(sec), 'msg/s': +up.toFixed(1) };
  if (!page) Object.assign(cost, { 'up B/s': Math.round(per(wire.bytesUp - w0.bytesUp)), 'down B/s': Math.round(per(wire.bytesDown - w0.bytesDown)) });
  if (kind === 'cf') Object.assign(cost, { billed: Math.round((cf.wsIn - in0) / 20 + cf.requests - req0), rows: cf.rows - rows0 });
  if (up > 22) bad.push(`each phone sends ${up.toFixed(1)} messages a second`);
  if (!page && per(wire.bytesDown - w0.bytesDown) > 20000) bad.push('more than 20 KB/s down per phone');
  // everybody still there goes back to the lobby and can race again
  await run(() => present.every((x) => !x.net.players.some((p) => p.racing)), 20000, 'back to the lobby').catch((e) => bad.push(e.message));
  if (late && !bad.length) { for (const x of [...present, late]) { clearInterval(x.loop); x.sim = null; x.res = null; x.after = null; } [...present, late].find((x) => x.net.isHost).net.start(); await run(() => late.sim && late.sim.t > 0, 30000, 'the late player races next').catch((e) => bad.push(e.message)); }
  all.forEach((x) => x.stop()); await pass(15000);
  return { bad, seen, cost, extra: `${banged.get(present[0]) ? 'parcel ' : ''}${gates.get(present[0]) ? 'gates ' : ''}` };
}

const todo = what === 'roads'
  ? (which?.split(',') || ROADS).flatMap((road) => [false, true].map((mirror) => ({ mode: 'race', road, mirror, cas: 'plain', laps: 2, name: road + (mirror ? ' mirrored' : '') })))
  : (what === 'all' ? ROOM_MODES : [what]).flatMap((mode) => (which?.split(',') || CASES).map((cas) => ({ mode, road: 'river', mirror: false, cas, laps: 2, name: mode + ' ' + cas })));
for (const c of todo) {
  const t0 = process.hrtime.bigint();
  try {
    const r = await race(c.mode, c.road, c.mirror, c.cas, c.laps);
    ok(!r.bad.length, `${kind} ${c.name} (${(Number(process.hrtime.bigint() - t0) / 1e9).toFixed(0)} s, ${r.extra}looks ${r.seen.n}${r.seen.size ? ', presence ' + r.seen.size + ' B' : ''}) ${JSON.stringify(r.cost)}${r.bad.length ? ': ' + r.bad.join(' ; ') : ''}`);
  } catch (e) { ok(false, `${kind} ${c.name}: ${e.message}`); console.log(e.stack.split('\n').slice(1, 4).join('\n')); process.exit(1); }
  if (cf.errors.length) { ok(false, 'server threw: ' + cf.errors[0].stack); cf.errors.length = 0; }
}
console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
