// Full online races against server/dev.mjs with a bad phone connection. node test/net-race.mjs [case,case] ; NET_URL=http://localhost:8787 uses a running Worker (no simulated lag).
import { CQ, Bot, Watch, sleep, until, ok, table, key, fails } from './net-lib.mjs';
const ext = process.env.NET_URL, BAD = { lag: (process.env.NET_LAG || '80,150').split(',').map(Number), jitter: 40, drop: 0.02 };
const { startServer } = ext ? {} : await import('../server/dev.mjs');
const only = process.argv[2]?.split(',');
const server = async () => (ext ? { url: ext, stats: null, close() {} } : startServer(BAD));

async function lobby(srv, n, set, load) {
  const b = Array.from({ length: n }, (_, i) => new Bot(srv.url, 'P' + (i + 1), { load: load?.[i] ?? 100 + i * 150, fps: [60, 60, 30, 45, 60, 60][i] }));
  const code = await b[0].net.create({ char: 'crane', ...set }); if (!code) throw new Error('no room ' + b[0].err);
  for (let i = 1; i < n; i++) if (!(await b[i].net.join(code.toLowerCase(), { char: ['', 'fox', 'koi', 'dragon', 'beetle', 'tanuki'][i] }))) throw new Error('join ' + b[i].err);
  await until(() => b.every((x) => x.net.players.length === n), 4000, 'everyone in the lobby'); return { b, code };
}
const go = async (b, host = b[0]) => { host.net.start(); await until(() => b.every((x) => x.sim && x.sim.t > 0), 25000, 'race starts'); };
const agree = (b) => { const k = b.map((x) => key(x.res)); return k.every((a) => a === k[0]); };
const ends = (b, s) => until(() => b.every((x) => x.res), s * 1000, 'final table everywhere');

const cases = {
  async four() { // 4 people + 2 AI, full 3 laps, billing numbers
    const srv = await server(), { b } = await lobby(srv, 4, { track: 'eight', mode: 'race', laps: 3 }), before = srv.stats && { ...srv.stats };
    await go(b); const w = new Watch(b), t0 = Date.now(); await ends(b, 200); const q = w.stop(), sec = (Date.now() - t0) / 1000;
    console.log('    ' + table(b[0].res)); console.log('    positions', JSON.stringify(q)); console.log('    rtt ms', b.map((x) => Math.round(x.net.rtt)).join(' '));
    if (before) { const d = srv.stats.in - before.in; console.log(`    ${sec.toFixed(0)} s, ${d} messages in = ${(d / sec / 4).toFixed(1)}/s per player, ${((srv.stats.bytesIn - before.bytesIn) / d).toFixed(0)} bytes each, down ${((srv.stats.bytesOut - before.bytesOut) / sec / 4 / 1024).toFixed(1)} KB/s per player, ${srv.stats.saves - before.saves} saves, ${srv.stats.wakes - before.wakes} alarms, ${srv.stats.hub} hub calls, ${srv.stats.dropped} snapshots dropped`); }
    ok(b.every((x) => x.me.finished), 'everyone finished'); ok(agree(b), 'same order and times on every device');
    ok(b.every((x) => x.res.filter((r) => r.kind !== 'ai').every((r) => !r.est && Math.abs(r.time - b.find((y) => y.me.i === r.i).me.time) < 0.002)), 'each time is the one its own driver saw');
    ok(q.along.p95 < 6 && q.across.p95 < 2.6, 'remote carts stay close'); ok(q.thrown.p95 < 9, 'and bumped ones not far off'); ok(q.clockMs.p95 < 60, 'race clocks agree');
    await until(() => b.every((x) => !x.net.players.some((p) => p.racing)), 3000, 'back to the lobby'); ok(b[0].net.players.length === 4, 'back in the lobby for a rematch');
    b.forEach((x) => { clearInterval(x.loop); x.sim = null; }); await go(b, b.find((x) => x.net.isHost)); ok(true, 'rematch starts'); b.forEach((x) => x.stop()); srv.close();
  },
  async hostleaves() {
    const srv = await server(), { b } = await lobby(srv, 3, { track: 'river', mode: 'race', laps: 2 }); await go(b); const w = new Watch(b.slice(1));
    await until(() => b[1].sim.t > 20, 30000, 't 20'); const at = b[1].sim.r.map((r) => r.d); b[0].gone = true; b[0].stop(); await sleep(1500);
    ok(b[1].net.isHost && b[1].sim.host && !b[2].sim.host, 'next player is host');
    ok(b[1].sim.r.filter((r) => r.kind === 'ai').length === 4 && b[1].sim.r.filter((r) => r.kind === 'ai').every((r) => r.local && r.v > 5 && r.d > at[r.i]), 'AI carts and the leaver\'s cart keep driving there');
    await ends(b.slice(1), 120); const q = w.stop(); console.log('    ' + table(b[1].res)); console.log('    positions', JSON.stringify(q)); ok(agree(b.slice(1)), 'same table'); ok(q.along.p95 < 8, 'positions close'); b.forEach((x) => x.stop()); srv.close();
  },
  async drop() { // line cut for 4 s: same seat; then another player gone for good
    const srv = await server(), { b } = await lobby(srv, 3, { track: 'river', mode: 'confusion', laps: 2 }); await go(b);
    await until(() => b[1].sim.t > 12, 30000, 't 12'); const cut = (x, on) => { const n = x.net; if (on) { n._dial = n.dial; n.dial = () => { n.tRe = setTimeout(() => n.down(null), 700); }; n.ws.close(); } else n.dial = n._dial; };
    const sent0 = b[1].net.sent.length; cut(b[1], true); await sleep(4000); ok(b[1].net.status === 'reconnecting' && b[0].sim.r[b[1].me.i].kind === 'ai', 'cut off: the host drives the cart meanwhile');
    const d0 = b[1].me.d; cut(b[1], false); await until(() => b[1].net.live, 4000, 'back'); await sleep(900);
    const see = b[0].sim.r[b[1].me.i]; ok(see.kind === 'remote' && b[1].me.kind === 'human' && b[1].me.local && b[1].me.d > d0, 'back in the same seat'); ok(Math.abs(see.d - b[1].me.d) < 25, `host sees it where it really is (${(see.d - b[1].me.d).toFixed(1)} m)`); ok(b[1].net.sent.length > sent0, 'events kept');
    cut(b[2], true); await until(() => b[2].closed, 14000, 'closed after 10 s'); await sleep(300); ok(b[0].net.players.length === 2, 'seat given up after 10 s'); ok(b[2].sim.r.every((r) => r.local), 'the lost player races on offline');
    await ends(b.slice(0, 2), 120); await until(() => b[2].sim.phase === 'done', 90000, 'offline finish'); console.log('    ' + table(b[0].res)); ok(agree(b.slice(0, 2)), 'same table'); ok(b[0].res.find((r) => r.i === b[2].me.i).kind === 'ai', 'dropped cart was finished by AI'); b.forEach((x) => x.stop()); srv.close();
  },
  async sleepy() { // the host's phone goes to another app: socket open, nothing sent
    const srv = await server(), { b } = await lobby(srv, 2, { track: 'river', mode: 'race', laps: 2 }); await go(b);
    await until(() => b[1].sim.t > 10, 30000, 't 10'); b[0].asleep = true; await sleep(4500); ok(b[1].sim.host && b[1].sim.r.every((r) => r.local), 'silent host replaced after 3 s');
    b[0].asleep = false; await sleep(2500); ok(b[0].me.kind === 'human' && b[0].me.local && b[1].sim.r[b[0].me.i].kind === 'remote', 'gets its cart back on return'); ok(Math.abs(b[0].sim.t - b[1].sim.t) < 0.1, 'race clock caught up');
    ok(!b[0].sim.host && b[0].sim.r.filter((r) => r.local).length === 1, 'only its own cart'); await ends(b, 120); console.log('    ' + table(b[0].res)); ok(agree(b), 'same table'); b.forEach((x) => x.stop()); srv.close();
  },
  async bumps() { // one player keeps pulling up beside the other and shoving: both phones count the same bumps
    const srv = await server(), b = [new Bot(srv.url, 'B1', { mine: { bumper: 'spring', horn: 'duck' } }), new Bot(srv.url, 'B2', { load: 250, mine: { bumper: 'iron', paint: 'pine' } })];
    const code = await b[0].net.create({ char: 'crane', track: 'river', mode: 'race', laps: 2 }); await b[1].net.join(code, { char: 'fox' }); await until(() => b.every((x) => x.net.players.length === 2), 4000, 'lobby');
    const got = b.map(() => ({ bumped: 0, mine: 0, shove: 0, pinball: 0, clash: 0, flag: 0 })); let next = 8;
    b.forEach((x, k) => { x.after = (sim) => {
      const me = x.me, o = sim.r.find((r) => r.kind === 'remote'); if (!o) return;
      for (const e of sim.events) { if (e.type === 'bumped' && e.r.i === b[1].me.i && e.by === b[0].me.i) got[k].bumped++; if (e.type === 'shove' && e.r.i === b[0].me.i) got[k].shove++; if (e.type === 'pinball' && e.by === b[0].me.i) got[k].pinball++; }
      if (o.shove > 0) got[k].flag++;
      if (k === 0 && sim.t > next && !me.finished && !o.finished && o.fall <= 0) { // ride alongside for a moment, as a player would, then tap
        if (sim.t < next + 0.8) { me.d = o.d; me.x = o.x + (o.x > 0 ? -4.5 : 4.5); me.h = o.h; me.v = o.v; me.vx = me.psi = 0; me.air = false; me.shoveCool = 0; me.in.shove = 0; } else { me.in.shove = o.x > me.x ? 1 : -1; next = sim.t + 4; } }
    }; });
    await go(b); await ends(b, 120); console.log('    ' + table(b[0].res)); console.log('    ' + JSON.stringify(got), 'bumps', b.map((x) => x.sim.r[b[0].me.i].bumps), 'ki from bumps', (b[0].me.kiBy.bump || 0).toFixed(2));
    ok(b[0].sim.r[b[1].me.i].bumper === 'iron' && b[1].sim.r[b[0].me.i].bumper === 'spring' && b[1].sim.r[b[0].me.i].kit.horn === 'duck' && b[0].sim.r[b[1].me.i].kit.paint === 'pine', 'each phone knows the other\'s bumper, paint and horn');
    ok(got[1].bumped >= 3 && got[0].bumped >= got[1].bumped - 1 && got[0].bumped <= got[1].bumped, `bumps decided by the victim reach the other phone (${got[1].bumped} and ${got[0].bumped})`);
    ok(got[1].shove >= 3 && got[1].flag > 0, 'the dash is seen on the other phone'); ok((b[0].me.kiBy.bump || 0) >= 0.3, 'the attacker is paid'); ok(agree(b), 'same table'); b.forEach((x) => x.stop()); srv.close();
  },
  async boss() { // a giant driven by the host: the guest bumps masks off it, each phone judges its own blows
    const srv = await server(), b = [new Bot(srv.url, 'G1'), new Bot(srv.url, 'G2', { load: 250 })]; let giant = -1;
    b.forEach((x) => x.net.on('start', (s) => { const g = s.grid.find((q) => q.kind === 'ai'); g.boss = 'tengu'; giant = s.grid.indexOf(g); }));
    const code = await b[0].net.create({ char: 'crane', track: 'river', mode: 'race', laps: 2 }); await b[1].net.join(code, { char: 'fox' }); await until(() => b.every((x) => x.net.players.length === 2), 4000, 'lobby');
    const got = b.map(() => ({ attack: 0, mask: 0, hit: [0, 0], pop: 0 })); let next = 6;
    b.forEach((x, k) => { x.after = (sim) => {
      const me = x.me, o = sim.r[giant];
      for (const e of sim.events) { if (e.type === 'bossattack') got[k].attack++; if (e.type === 'mask') got[k].mask++; if (e.type === 'bosshit') got[k].hit[b.findIndex((y) => y.me.i === e.r.i)]++; }
      if (k === 1 && sim.t > next && !me.finished && !o.finished && o.fall <= 0) { // ride beside the giant, then tap
        if (sim.t < next + 0.7) { me.d = o.d; me.x = o.x + (o.x > 0 ? -5.5 : 5.5); me.h = o.h; me.v = o.v; me.vx = me.psi = 0; me.air = false; me.shoveCool = 0; me.in.shove = 0; } else { me.in.shove = o.x > me.x ? 1 : -1; next = sim.t + 3; } }
    }; });
    await go(b); await ends(b, 150); console.log('    ' + table(b[0].res)); console.log('    ' + JSON.stringify(got), 'masks', b.map((x) => x.sim.r[giant].masks));
    ok(b[0].sim.host && b[0].sim.r[giant].local && !b[1].sim.r[giant].local, 'the host drives the giant');
    ok(got[1].attack >= 3 && Math.abs(got[0].attack - got[1].attack) <= 1, 'both see its attacks');
    ok(b[0].sim.r[giant].masks < 5 && b[0].sim.r[giant].masks === b[1].sim.r[giant].masks, 'the guest knocks masks off and both count the same');
    ok(got[0].hit[1] === 0 && got[1].hit[0] === 0, 'each phone only judges its own cart'); ok(agree(b), 'same table'); b.forEach((x) => x.stop()); srv.close();
  },
  async knockout() {
    const srv = await server(), { b } = await lobby(srv, 3, { track: 'river', mode: 'knockout' }); await go(b); await ends(b, 170); console.log('    ' + table(b[0].res));
    ok(agree(b), 'same table'); ok(b.every((x) => JSON.stringify(x.sim.r.map((r) => r.outPlace || 0)) === JSON.stringify(b[0].sim.r.map((r) => r.outPlace || 0))), 'same carts knocked out'); b.forEach((x) => x.stop()); srv.close();
  },
  async ring() { // Bumper Ring: the driver's phone takes the lantern, the others hear of it
    const srv = await server(), { b } = await lobby(srv, 3, { track: 'ring', mode: 'ring' }); await go(b); await ends(b, 170); console.log('    ' + table(b[0].res)); console.log('    lanterns', b.map((x) => x.sim.r.map((r) => r.lives).join('')).join(' '), 'falls seen', b.map((x) => x.ev.lantern || 0).join(' '));
    ok(agree(b), 'same table'); ok(b.every((x) => x.sim.r.every((r, i) => r.lives === b[0].sim.r[i].lives)), 'same lanterns on every phone'); ok(b[0].ev.lantern >= 3 && b.every((x) => x.ev.lantern === b[0].ev.lantern), 'same falls on every phone'); ok(b[0].res.every((r) => r.lives != null && r.bumps != null), 'the table has lanterns and bumps'); b.forEach((x) => x.stop()); srv.close();
  },
  async twists() { // the hot parcel and the fork of fate end the same way on every phone
    const srv = await server(), { b } = await lobby(srv, 3, { track: 'eight', mode: 'race', laps: 2 }); const log = b.map(() => ({ pass: 0, last: -1, bang: null, fate: null, pick: null }));
    b.forEach((x, k) => { x.after = (sim) => { const L = log[k]; for (const e of sim.events) { if (e.type === 'parcel') { L.pass++; L.last = e.to; } else if (e.type === 'parcelbang') L.bang = e.r.i; else if (e.type === 'fate') L.fate = e.a + '/' + e.b; else if (e.type === 'fatepick') L.pick = e.rule + ' by ' + e.by; } }; });
    await go(b); await ends(b, 170); console.log('    ' + JSON.stringify(log));
    ok(log[0].pass >= 1 && log.every((l) => l.bang != null && l.bang === log[0].bang), 'the parcel goes off on the same cart everywhere'); ok(log.every((l) => Math.abs(l.pass - log[0].pass) <= 1), 'every phone sees it change hands');
    ok(log[0].fate && log.every((l) => l.fate === log[0].fate), 'same two gates'); ok(log[0].pick && log.every((l) => l.pick === log[0].pick), 'same choice'); ok(agree(b), 'same table'); b.forEach((x) => x.stop()); srv.close();
  },
  async coins() {
    const srv = await server(), { b } = await lobby(srv, 2, { track: 'spine', mode: 'coins' }); await go(b); await ends(b, 140); console.log('    ' + table(b[0].res)); ok(agree(b), 'same table'); ok(b.every((x) => b[0].res.find((r) => r.i === x.me.i).coins > 0), 'coins counted'); b.forEach((x) => x.stop()); srv.close();
  },
  async conquer() { // followers across phones: everybody sees the same queues and the same rice
    const srv = await server(), { b } = await lobby(srv, 2, { track: 'river', mode: 'conquer' }); await go(b);
    const got = b.map(() => ({ conquered: 0, freed: 0, grand: 0 })), bad = []; let tithe = 0, made = 0, same = 0, looks = 0;
    b.forEach((x, k) => { x.after = (sim) => { for (const e of sim.events) { if (e.type === 'conquered') got[k].conquered++; else if (e.type === 'freed') got[k].freed++; else if (e.type === 'ki' && e.why === 'gang' && e.r === x.me) tithe += e.n; } }; });
    const boss = () => b[0].me.i;
    await until(() => b[1].sim.t > 8, 30000, 't 8');
    CQ.conquer(b[1].sim, b[1].me, b[1].sim.r[boss()]); // the guest goes to work for the host (decided on the guest's phone)
    await sleep(900); ok(b[0].sim.r[b[1].me.i].boss === boss(), 'the host sees its new follower'); ok(b[0].me.gang >= 1, 'and counts it');
    let due = 0; const before = b[1].race.beforeStep.bind(b[1].race); // earnings happen inside a step, as in the game
    b[1].race.beforeStep = () => { before(); if (due > 0) { due--; b[1].sim.gain(b[1].me, 0.2, 'gold'); } };
    for (let n = 0; n < 12; n++) { due++; await sleep(150); }
    await sleep(600); ok(tithe > 0.1, `the boss gets its third over the line, as long as the follower does not bump itself free (${tithe.toFixed(2)} ki)`);
    const poll = setInterval(() => { if (b.some((x) => x.sim.phase !== 'race') || Math.abs(b[0].sim.t - b[1].sim.t) > 0.1) return; looks++; if (b[0].sim.r.every((r, i) => r.boss === b[1].sim.r[i].boss)) same++; }, 250);
    await ends(b, 150).catch((e) => { console.log(b.map((x) => `t ${x.sim.t.toFixed(1)} ${x.sim.phase} host ${x.sim.host} told ${x.race.told} done ${x.sim.r.map((r) => +r.finished)} err ${x.err}`).join('\n')); throw e; }); clearInterval(poll); console.log('    ' + table(b[0].res)); console.log('    ' + b[0].res.map((r) => r.i + ':' + r.coins).join(' '), JSON.stringify(got), `same queues ${same}/${looks}`);
    ok(agree(b), 'same table'); ok(b[0].res.some((r) => r.coins > 10), 'rice counted'); ok(same / looks > 0.85, 'both phones see the same queues nearly always');
    ok(b.every((x) => x.sim.r[b[0].res[0].i].rice === b[0].res[0].coins), 'the winner\'s rice is the same on both'); b.forEach((x) => x.stop()); srv.close();
  },
  skills() { return used([['tanuki', 'beetle'], ['crane', 'fox'], ['koi', 'dragon']]); },
  drivers() { return used([['daruma', 'kappa'], ['cat', 'rabbit'], ['kasa', 'tengu']]); }, // the six earned ones
  async quick() {
    const srv = await server(), b = Array.from({ length: 3 }, (_, i) => new Bot(srv.url, i === 1 ? 'fuck' : 'Q' + i)), c = []; for (const x of b) c.push(await x.net.quick({ char: 'koi' }));
    ok(c[0] && c.every((v) => v === c[0]), 'quick match puts everyone in one room'); await sleep(400); ok(b[0].net.players[1].name === 'Racer 2', 'rude name replaced'); b.forEach((x) => x.net.setReady(true));
    await until(() => b.every((x) => x.sim), 6000, 'auto start'); ok(true, 'starts by itself when all are ready'); const late = new Bot(srv.url, 'late'); ok(await late.net.join(c[0], {}) === c[0] && !late.sim, 'late friend waits in the lobby');
    const x = new Bot(srv.url, 'x'); ok(!(await x.net.join('ZZZZ', {})) && x.err[0] === 'No room with that code', 'unknown code'); ok(!(await x.net.join('hello', {})), 'bad code');
    const six = await lobby(srv, 6, {}); ok(!(await x.net.join(six.code, {})) && x.err.at(-1) === 'That room is full', 'seventh player refused');
    ok((await x.net.submitScore({ mode: 'race', track: 'eight', name: 'Net', char: 'fox', time: 111.5, coins: 0 })).ok && (await x.net.board({ mode: 'race', track: 'eight' })).some((r) => r.name === 'Net'), 'score posted and read back');
    [...b, late, ...six.b].forEach((y) => y.stop()); srv.close();
  },
};
// every skill used again and again by carts on other phones: nothing jumps, nobody stays on the horn
async function used(pairs) {
    await Promise.all(pairs.map(async (chars, k) => {
      const srv = await server(), b = [0, 1].map((i) => new Bot(srv.url, 'S' + k + i, { load: 100 + i * 100 })), code = await b[0].net.create({ char: chars[0], track: ['eight', 'river', 'spine'][k], mode: 'race', laps: 2 });
      await b[1].net.join(code, { char: chars[1] }); await until(() => b.every((x) => x.net.players.length === 2), 4000, 'lobby');
      const seen = {}, bad = []; let held = 0;
      b.forEach((x) => { const was = [], free = []; x.after = (sim) => {
        if (sim.t < 1) return; if (!x.me.finished && x.me.act <= 0 && x.me.skCool > 2) { x.me.skCool = 2; } if (x.me.ki < 2) x.me.ki = 2.2;
        for (const e of sim.events) { if (['swapped', 'fall', 'rescue', 'rejoin', 'ends', 'rope', 'yanked'].includes(e.type) && e.r) free[e.r.i] = sim.t + 1.2; if (e.r && !e.r.local) { const n = ['ability', 'skill2', 'stolen', 'toss', 'slam', 'swapped', 'leaf', 'splash', 'dive'].includes(e.type) ? e.type + (e.type === 'ability' || e.type === 'skill2' ? ' ' + e.r.char.id : '') : e.type === 'hit' && e.by >= 0 ? 'hit ' + e.kind : null; if (n) seen[n] = (seen[n] || 0) + 1; } }
        for (const r of sim.r) { const d = was[r.i]; if (d != null && !r.fall && !(free[r.i] > sim.t) && Math.abs(r.d - d) > 6) bad.push(`${r.char.id} ${(r.d - d).toFixed(1)} m at ${sim.t.toFixed(1)}${r.local ? ' own' : ''}`); was[r.i] = r.d; r.heldFor = r.held ? (r.heldFor || 0) + 1 / 120 : 0; held = Math.max(held, r.heldFor); }
      }; });
      await go(b); const w = new Watch(b); await ends(b, 140); const q = w.stop(); console.log('    ' + chars, table(b[0].res)); console.log('    ' + JSON.stringify(seen), 'along', q.along.p95);
      ok(chars.every((c) => seen['ability ' + c] >= 3 && seen['skill2 ' + c] >= 2), `${chars}: both seen from the other phone`); ok(bad.length <= 2, `${chars}: no cart jumps (${bad.length}) ${bad.slice(0, 4).join(', ')}`); ok(held <= 1.25, `${chars}: longest ride on the horn ${held.toFixed(2)} s`); ok(agree(b), `${chars}: same table`);
      b.forEach((x) => x.stop()); srv.close();
    }));
}
const run = Object.keys(cases).filter((k) => !only || only.includes(k));
await Promise.all(run.map(async (k) => { const t = Date.now(); try { await cases[k](); } catch (e) { ok(false, k + ': ' + e.message); console.log(e.stack.split('\n').slice(1, 4).join('\n')); } console.log(`-- ${k} (${((Date.now() - t) / 1000).toFixed(0)} s)`); }));
console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
