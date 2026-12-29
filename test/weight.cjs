// How heavy the game is, in numbers that do not depend on this machine. Build first (node build.mjs).
//   node test/weight.cjs [roads|all] [levels]   measure what is not in the file yet, one row per road and level, saved after each
//   node test/weight.cjs table                  print the file, everything next to Rainbow Crossing (more than 20% heavier is marked *)
//   node test/weight.cjs races [n] [level]      n races in a row: what the graphics card and the heap still hold after each
//   node test/weight.cjs meshes road [level] [0.4]   what is drawn at one place, biggest first (main picture and shadow apart)
//   node test/weight.cjs node                   simulation time per simulated second, page size and parse time
// OUT=file.json (dist/weight.json), BUDGET=seconds after which no new row is started (run again to go on), AGAIN=1 measures again,
// PAGE=file.html, WHO=1 names the functions that make the garbage.
// Draw calls reach no graphics here (three still counts them), so a row takes seconds. calls/tris: everything, shadow and post included,
// at the start line and the most of 8 places along the lap with the whole field there. MB: what was handed to the graphics card.
// kB/f: garbage per frame. warm: new programs during the race (a hitch each). steps/long: building steps from tap to race, and the longest.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), root = path.resolve(__dirname, '..');
const OUT = process.env.OUT || root + '/dist/weight.json', PAGE = process.env.PAGE || root + '/dist/confused-carts.html';
const args = process.argv.slice(2), LEVELS = ['low', 'mid', 'high'], PLACES = 8;
const load = () => { try { return JSON.parse(fs.readFileSync(OUT)); } catch { return {}; } }, save = (d) => { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(d, null, 1)); };
const roads = async () => (await import(root + '/src/roads/index.js')).CUPS.flatMap((c) => c.roads).concat('ring');

// Runs in the page before the game: counts what goes to the graphics card and lets draws be switched off.
function probe() {
  let a = 1; Math.random = () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
  const P = WebGL2RenderingContext.prototype, W = (window.__w = { nodraw: true, links: 0, buf: 0, tex: 0, rb: 0, frames: [] });
  const wrap = (k, f) => { const o = P[k]; P[k] = function (...x) { return f.call(this, o, x); }; };
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements', 'blitFramebuffer', 'clear']) wrap(k, function (o, x) { if (!W.nodraw) return o.apply(this, x); });
  wrap('linkProgram', function (o, x) { W.links++; return o.apply(this, x); });
  const bound = new Map(), size = new Map(), unit = { v: 0 };
  const put = (kind, obj, key, n) => { if (!obj) return; let e = size.get(obj); if (!e) size.set(obj, (e = { kind, parts: {} })); W[kind] += n - (e.parts[key] || 0); e.parts[key] = n; };
  const drop = (obj) => { const e = size.get(obj); if (e) { for (const k in e.parts) W[e.kind] -= e.parts[k]; size.delete(obj); } };
  wrap('activeTexture', function (o, x) { unit.v = x[0]; return o.apply(this, x); });
  wrap('bindTexture', function (o, x) { bound.set(unit.v + ':' + (x[0] === 0x8513 ? 'c' : x[0]), x[1]); return o.apply(this, x); });
  wrap('bindBuffer', function (o, x) { bound.set('b' + x[0], x[1]); return o.apply(this, x); });
  wrap('bindRenderbuffer', function (o, x) { bound.set('r', x[1]); return o.apply(this, x); });
  for (const k of ['deleteBuffer', 'deleteTexture', 'deleteRenderbuffer']) wrap(k, function (o, x) { drop(x[0]); return o.apply(this, x); });
  wrap('bufferData', function (o, x) { put('buf', bound.get('b' + x[0]), 0, typeof x[1] === 'number' ? x[1] : x[1]?.byteLength || 0); return o.apply(this, x); });
  // bytes per texel by internal format; anything not listed counts as 4
  const BPP = { 0x8229: 1, 0x8d48: 1, 0x822b: 2, 0x822d: 2, 0x81a5: 2, 0x8d62: 2, 0x881a: 8, 0x822f: 4, 0x8230: 8, 0x8814: 16, 0x8cac: 4, 0x8cad: 8 }, bpp = (f) => BPP[f] || 4;
  const tex = (t) => bound.get(unit.v + ':' + (t >= 0x8515 && t <= 0x851a ? 'c' : t));
  wrap('texStorage2D', function (o, x) { const [t, levels, f, w, h] = x; let n = 0; for (let i = 0; i < levels; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i); put('tex', tex(t), 's', n * bpp(f) * (t === 0x8513 ? 6 : 1)); return o.apply(this, x); });
  wrap('texStorage3D', function (o, x) { const [t, levels, f, w, h, d] = x; let n = 0; for (let i = 0; i < levels; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i) * d; put('tex', tex(t), 's', n * bpp(f)); return o.apply(this, x); });
  wrap('texImage2D', function (o, x) { const t = x[0], src = x[5], w = x.length > 6 ? x[3] : src.width, h = x.length > 6 ? x[4] : src.height; put('tex', tex(t), t + ':' + x[1], w * h * bpp(x[2])); return o.apply(this, x); });
  wrap('texImage3D', function (o, x) { put('tex', tex(x[0]), 'd' + x[1], x[3] * x[4] * x[5] * bpp(x[2])); return o.apply(this, x); });
  wrap('generateMipmap', function (o, x) { const obj = tex(x[0]), e = size.get(obj); if (e && !e.parts.s) { let n = 0; for (const k in e.parts) if (k !== 'm') n += e.parts[k]; put('tex', obj, 'm', Math.round(n / 3)); } return o.apply(this, x); });
  wrap('renderbufferStorage', function (o, x) { put('rb', bound.get('r'), 0, x[2] * x[3] * bpp(x[1])); return o.apply(this, x); });
  wrap('renderbufferStorageMultisample', function (o, x) { put('rb', bound.get('r'), 0, Math.max(1, x[1]) * x[3] * x[4] * bpp(x[2])); return o.apply(this, x); });
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) W.frames.push(e.duration); }).observe({ entryTypes: ['longtask'] }); } catch {}
}

async function open() {
  const { chromium } = require('playwright'), [vw, vh] = (process.env.VP || '850x390').split('x').map(Number);
  const b = await chromium.launch({ args: ['--js-flags=--expose-gc'] }), p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); });
  await p.addInitScript(probe); await p.goto('file://' + path.resolve(PAGE) + '?test&nointro&bare'); await p.waitForFunction('window.CC && window.CC.ready', null, { timeout: 90000 });
  const cdp = await p.context().newCDPSession(p); await cdp.send('HeapProfiler.enable'); return { b, p, cdp };
}
async function race(p, road, level) {
  await p.evaluate(([road, level]) => { const C = window.CC; C.hold = true; C.api.option('quality', level); window.__w.frames.length = 0; window.__w.t0 = performance.now();
    C.launch({ track: road === 'ring' ? 'eight' : road, mode: road === 'ring' ? 'ring' : 'race', char: 'crane', seed: 7, print: window.__print }); }, [road, level]);
  await p.waitForFunction('window.CC.state==="race"', null, { timeout: 120000, polling: 100 });
}
const heap = async (cdp) => { await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'); return { heap: h.usedSize, arrays: h.backingStorageSize || 0 }; };
const held = (p) => p.evaluate(() => { const i = window.CC.renderer.info, W = window.__w; return { geo: i.memory.geometries, textures: i.memory.textures, prog: i.programs.length, buf: W.buf, tex: W.tex, rb: W.rb }; });

async function measure({ p, cdp }, road, level) {
  const t0 = Date.now(), sky = (await import(root + '/src/roadinfo.js').then((m) => m.homeSky(road)).catch(() => 'sunset')); await p.evaluate((s) => { window.__print = s; }, road === 'ring' ? 'sunset' : sky);
  await race(p, road, level);
  const load = await p.evaluate(() => ({ steps: window.__w.frames.length, long: Math.max(0, ...window.__w.frames), busy: window.__w.frames.reduce((a, v) => a + v, 0), ms: performance.now() - window.__w.t0 }));
  // the whole field to one place, a few frames to settle, then count two frames
  const at = (frac) => p.evaluate((frac) => { const C = window.CC, g = C.game, S = g.sim, T = g.track, m = g.me; const step = (n) => { while (n--) { g.acc = 0; C.step(1 / 60); } };
    if (frac === null) { g.intro = 0; step(20); } else if (S.bout) step(90); else { S.t = Math.max(S.t, 5); S.phase = 'race'; S.r.forEach((r, i) => { r.d = r.pd = S.L * frac + ((i * 7) % 29) - (r === m ? 14 : 0); r.x = r.px = ((i % 3) - 1) * 3; r.fall = 0; r.out = false; r.air = false; r.vh = 0; r.v = 40; r.spin = 0; r.h = r.g = T.val('ramp', r.d, r.x); }); g.cam.init = false; step(16); }
    let calls = 0, tris = 0; for (let i = 0; i < 3; i++) { step(1); calls = Math.max(calls, C.renderer.info.render.calls); tris = Math.max(tris, C.renderer.info.render.triangles); } return { calls, tris }; }, frac);
  const links0 = await p.evaluate(() => window.__w.links), start = await at(null); let worst = { calls: start.calls, tris: start.tris, at: 0 };
  for (let i = 0; i < PLACES; i++) { const r = await at((i + 0.5) / PLACES); if (r.tris > worst.tris) worst = { calls: Math.max(worst.calls, r.calls), tris: r.tris, at: (i + 0.5) / PLACES }; else worst.calls = Math.max(worst.calls, r.calls); }
  const warm = (await p.evaluate(() => window.__w.links)) - links0;
  await at(0.4); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 512, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await p.evaluate(() => { for (let i = 0; i < 90; i++) window.CC.step(1 / 60); });
  const { profile } = await cdp.send('HeapProfiler.stopSampling'), by = {}; let bytes = 0;
  const walk = (n) => { bytes += n.selfSize; const c = n.callFrame, k = c.functionName + ':' + c.lineNumber + ':' + c.columnNumber; by[k] = (by[k] || 0) + n.selfSize; n.children.forEach(walk); }; walk(profile.head);
  if (process.env.WHO) console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, v]) => '    ' + k + ' ' + Math.round(v / 90)).join('\n'));
  const row = { start, worst, warm, garbage: Math.round(bytes / 90), ...(await held(p)), ...(await heap(cdp)), steps: load.steps, long: Math.round(load.long), busy: Math.round(load.busy), took: Math.round((Date.now() - t0) / 100) / 10 };
  await p.evaluate(() => window.CC.home('main'));
  return row;
}

const MB = (v) => (v / 1048576).toFixed(1);
// column, value, and whether it is held against Rainbow Crossing
const COLS = [['calls0', (r) => r.start.calls, 1], ['tris0k', (r) => Math.round(r.start.tris / 1000), 1], ['calls', (r) => r.worst.calls, 1], ['trisk', (r) => Math.round(r.worst.tris / 1000), 1], ['prog', (r) => r.prog, 1], ['geo', (r) => r.geo], ['bufMB', (r) => MB(r.buf), 1], ['texMB', (r) => MB(r.tex + r.rb), 1], ['arrMB', (r) => MB(r.arrays), 1], ['heapMB', (r) => MB(r.heap), 1], ['kB/f', (r) => (r.garbage / 1024).toFixed(1), 1], ['warm', (r) => r.warm], ['steps', (r) => r.steps], ['long', (r) => r.long]];
async function table() {
  const d = load(), list = await roads();
  for (const lv of LEVELS) {
    const ref = d['eight ' + lv]; if (!list.some((r) => d[r + ' ' + lv])) continue;
    console.log('\n' + lv.padEnd(11) + COLS.map(([n]) => n.padStart(8)).join(''));
    for (const road of list) { const r = d[road + ' ' + lv]; if (!r) continue; console.log(road.padEnd(11) + COLS.map(([, f, cmp]) => { const v = f(r); return (v + (cmp && ref && +v > +f(ref) * 1.2 ? '*' : ' ')).padStart(8); }).join('')); }
  }
}

function sizes() {
  const html = fs.readFileSync(PAGE), js = /<script[^>]*>([\s\S]*)<\/script>/.exec(html)[1], vm = require('vm'); let t = process.hrtime.bigint();
  new vm.Script(js, { filename: 'page.js', produceCachedData: false }); const ms = Number(process.hrtime.bigint() - t) / 1e6;
  console.log(`page ${(html.length / 1024).toFixed(0)} KB, gzip ${(zlib.gzipSync(html).length / 1024).toFixed(0)} KB, script ${(js.length / 1024).toFixed(0)} KB, parse here ${ms.toFixed(0)} ms`);
}
async function simTime() {
  const { Track } = await import(root + '/src/track.js'), { Sim, DT } = await import(root + '/src/sim.js'), { ROSTER } = await import(root + '/src/roster.js');
  { const w = new Sim({ track: new Track('eight', false), seed: 1, laps: 3, racers: ROSTER.slice(0, 8).map((c) => ({ char: c.id, kind: 'ai', skill: 0.6 })) }); for (let n = Math.round(60 / DT); n--;) { w.step(); w.events.length = 0; } } // warm the compiler first
  console.log('road        sim ms per second (8 computer drivers, 40 s of race; * over 1.2 x Rainbow Crossing)'); let ref = 0;
  for (const road of await roads()) {
    const ring = road === 'ring', sim = new Sim({ track: new Track(ring ? 'ring' : road, false), mode: ring ? 'ring' : 'race', seed: 7, laps: 3, racers: ROSTER.slice(0, 8).map((c, i) => ({ char: c.id, kind: 'ai', skill: 0.5 + i * 0.05 })) });
    const run = (s) => { for (let n = Math.round(s / DT); n--;) { sim.step(); sim.events.length = 0; } }; run(5); const t = process.hrtime.bigint(); run(40); const ms = Number(process.hrtime.bigint() - t) / 1e6 / 40; ref ||= ms; console.log(road.padEnd(11), ms.toFixed(2) + (ms > ref * 1.2 ? '*' : ''));
  }
}

// Every draw of one frame, grouped by what it looks like.
async function meshes(road, level, frac) {
  const B = await open(), { p } = B; const sky = road === 'ring' ? 'sunset' : (await import(root + '/src/roadinfo.js')).homeSky(road); await p.evaluate((s) => { window.__print = s; }, sky); await race(p, road, level);
  const out = await p.evaluate((frac) => {
    const C = window.CC, g = C.game, S = g.sim, T = g.track, m = g.me, step = (n) => { while (n--) { g.acc = 0; C.step(1 / 60); } };
    g.intro = 0; S.t = 5; S.phase = 'race'; S.r.forEach((r, i) => { r.d = r.pd = S.L * frac + ((i * 7) % 29) - (r === m ? 14 : 0); r.x = r.px = ((i % 3) - 1) * 3; r.v = 40; r.h = r.g = T.val('ramp', r.d, r.x); }); g.cam.init = false; step(16);
    const R = C.renderer, orig = R.renderBufferDirect, log = {};
    R.renderBufferDirect = function (...a) { const t = R.info.render.triangles; orig.apply(this, a); const [, scene, geo, mat, o] = a; if (!geo.boundingSphere) geo.computeBoundingSphere();
      let n = o, name = ''; while (n && !name) { name = n.name; n = n.parent; } const k = [scene === null ? 'shadow' : 'main', name || '-', o.isInstancedMesh ? 'inst' : o.type, mat.type.replace('Mesh', '').replace('Material', ''), 'v' + geo.attributes.position.count, 'r' + Math.round(geo.boundingSphere.radius), Object.keys(geo.attributes).length + 'a'].join(' ');
      const e = (log[k] ||= { draws: 0, tris: 0, inst: 0 }); e.draws++; e.tris += R.info.render.triangles - t; e.inst += o.isInstancedMesh ? o.count : 1; };
    step(1); R.renderBufferDirect = orig; return Object.entries(log);
  }, frac);
  const sum = {}; for (const [k, v] of out) { const s = (sum[k.split(' ')[0]] ||= [0, 0]); s[0] += v.draws; s[1] += v.tris; }
  console.log(road, level, 'at', frac, Object.entries(sum).map(([k, v]) => `${k}: ${v[0]} draws ${Math.round(v[1] / 1000)}k`).join(', '));
  for (const [k, v] of out.sort((a, b) => b[1].tris - a[1].tris).slice(0, +process.env.TOP || 30)) console.log(String(v.tris).padStart(7), String(v.draws).padStart(3), 'x' + String(v.inst).padEnd(5), k);
  await B.b.close();
}

(async () => {
  if (args[0] === 'meshes') return meshes(args[1], args[2] || 'high', +(args[3] || 0.4));
  if (args[0] === 'table') return table();
  if (args[0] === 'node') { sizes(); return simTime(); }
  if (args[0] === 'races') {
    const n = +args[1] || 10, lv = args[2] || 'mid', list = await roads(), B = await open(); console.log('race road        geo textures prog  bufMB  texMB  arrMB heapMB');
    for (let i = 0; i < n; i++) { const road = process.env.SAME ? 'eight' : ['eight', 'river'][i % 2]; await race(B.p, road, lv); await B.p.evaluate(() => { const C = window.CC; C.game.intro = 0; for (let k = 0; k < 120; k++) C.step(1 / 60); }); await B.p.evaluate(() => window.CC.home('main')); await B.p.evaluate(() => { for (let k = 0; k < 30; k++) window.CC.step(1 / 60); });
      const h = { ...(await held(B.p)), ...(await heap(B.cdp)) }; console.log(String(i + 1).padEnd(4), road.padEnd(11), String(h.geo).padStart(4), String(h.textures).padStart(8), String(h.prog).padStart(4), MB(h.buf).padStart(6), MB(h.tex + h.rb).padStart(6), MB(h.arrays).padStart(6), MB(h.heap).padStart(6)); }
    return B.b.close();
  }
  const want = !args[0] || args[0] === 'all' ? await roads() : args[0].split(','), levels = args[1] ? args[1].split(',') : LEVELS, budget = (+process.env.BUDGET || 100) * 1000, t0 = Date.now(), data = load();
  const todo = want.flatMap((r) => levels.map((l) => [r, l])).filter(([r, l]) => process.env.AGAIN || !data[r + ' ' + l]); if (!todo.length) return table();
  const B = await open(); let done = 0, slowest = 0;
  for (const [road, level] of todo) { if (done && Date.now() - t0 + slowest > budget) break; const s = Date.now(); const row = await measure(B, road, level); slowest = Math.max(slowest, Date.now() - s); const now = load(); now[road + ' ' + level] = row; save(now); done++; console.log(road, level, `calls ${row.worst.calls} tris ${Math.round(row.worst.tris / 1000)}k prog ${row.prog} warm ${row.warm} ${row.took}s`); }
  console.log(done === todo.length ? 'all done' : `${todo.length - done} rows left, run again`); await B.b.close();
})();
