// A whole computer race told to the drivers: how often they act, what they play, and that nothing breaks. node test/moves-race.mjs [seeds]
import { build } from 'esbuild';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const P = (f) => JSON.stringify(path.resolve(f)), f = path.join(os.tmpdir(), 'race-' + process.pid + '.mjs'), src = `export { Moves } from ${P('src/look/moves.js')}; export { ROSTER } from ${P('src/roster.js')}; export { bareRig } from ${P('test/bench/bare.js')}; export { Track } from ${P('src/track.js')}; export { Sim } from ${P('src/sim.js')};`;
await build({ stdin: { contents: src, resolveDir: process.cwd() }, bundle: true, format: 'esm', platform: 'node', outfile: f, loader: { '.css': 'text' }, define: { __MUSIC_CODE__: '""' } }); const { Moves, ROSTER, bareRig, Track, Sim } = await import('file://' + f); fs.unlinkSync(f);
const seeds = +(process.argv[2] || 3), count = {}; let gags = 0, time = 0, near = 0, bad = 0, busy = 0, n = 0;
for (let seed = 1; seed <= seeds; seed++) {
  const track = new Track(['eight', 'river', 'spine'][seed % 3]), sim = new Sim({ track, racers: ROSTER.map((c, i) => ({ char: c.id, kind: 'ai', skill: 0.5 + i * 0.05 })), mode: 'race', laps: 2, seed }), ms = sim.r.map((r) => new Moves(bareRig(), r.char)), last = ms.map(() => -99);
  ms.forEach((m, i) => { m.others = sim.r.filter((q) => q.i !== i); const go = m.go; m.go = (C, ...a) => { const k = Object.keys(m.book).find((e) => m.book[e] === C) || '?'; count[k] = (count[k] || 0) + 1; if (C.gag) { gags++; if (C.gag < 2 && m.T - last[i] < 3.99) { near++; console.log(sim.r[i].char.id, k, (m.T - last[i]).toFixed(2)); } last[i] = m.T; } return go.call(m, C, ...a); }; });
  let t = 0, tail = 0; while (sim.t < 400 && tail < 300) { sim.step(); sim.step(); t += 1 / 60; for (const e of sim.events) ms.forEach((m, i) => m.event(e, sim.r[i])); sim.events.length = 0; if (sim.phase === 'done') tail++; ms.forEach((m, i) => { m.update(t, 1 / 60, sim.r[i]); n++; if (m.slot[0].c) busy++; for (const b in m.rig.bones) if (!isFinite(m.rig.bones[b].quaternion.x + m.rig.bones[b].position.y)) bad++; }); }
  time += t * 6;
}
console.log(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${((v / time) * 60).toFixed(2)}`).join('  '), '(per driver and minute)');
console.log(`an act runs ${((busy / n) * 100).toFixed(0)}% of the time, ${((gags / time) * 60).toFixed(1)} gags a minute, ${near} closer than 4 s, ${bad} broken poses`); process.exit(bad || near ? 1 : 0);
