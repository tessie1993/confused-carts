// How heavy a race is, without a browser: the real game code draws into a fake graphics card, three.js still counts.
// About 10 s a row. Same counts as test/weight.cjs (which needs the one-browser queue and also measures memory in MB).
//   node test/weight-node.mjs all [low,mid,high] [rows]   rows: roads, ring, stage:daruma ... (default all); JOBS=2 at once; saved in OUT (dist/weight-node.json)
//   node test/weight-node.mjs table [file]                print a saved file
//   node test/weight-node.mjs meshes row [level] [frac]   what is drawn at one place, biggest first
//   node test/weight-node.mjs races [n] [level]           n races in a row: what is still held on the graphics card after each
//   node test/weight-node.mjs garbage row [level]         garbage per frame and who makes it
//   node test/weight-node.mjs late row [level]            shader programs compiled after loading, when everything that can happen does
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..'), self = fileURLToPath(import.meta.url);
const LEVELS = ['high', 'mid', 'low'], PLACES = [0, 0.0625, 0.1875, 0.3125, 0.4375, 0.5625, 0.6875, 0.8125, 0.9375];
const BOSS_ROWS = ['stage:daruma', 'stage:namazu', 'stage:tengu', 'stage:last'];
const args = process.argv.slice(2), OUT = process.env.OUT || root + '/dist/weight-node.json';
const allRows = async () => (await import(root + '/src/roads/index.js')).CUPS.flatMap((c) => c.roads).concat('ring', ...BOSS_ROWS);

async function bundle(out) {
  const { build } = await import('esbuild'), { inkPlugin } = await import(root + '/build.mjs');
  const ex = [['* as THREE', 'three'], ['{ Printer }', 'print.js'], ['{ Game }', 'game.js'], ['{ Store }', 'store.js'], ['{ DETAIL }', 'geo.js'], ['{ homeSky }', 'roadinfo.js'], ['{ shapesReady }', 'look/shape.js'], ['{ stageById }', 'campaign.js'], ['{ warmUp }', 'warm.js']];
  const contents = ex.filter(([, f]) => f === 'three' || fs.existsSync(root + '/src/' + f)).map(([n, f]) => `export ${n.startsWith('*') ? n : n} from '${f === 'three' ? f : './' + f}';`).join('\n');
  await build({ stdin: { contents, resolveDir: root + '/src' }, bundle: true, format: 'esm', outfile: out, loader: { '.css': 'text' }, define: { __MUSIC_CODE__: '""' }, plugins: [inkPlugin], logLevel: 'error' });
}

/* ---------- a page that only counts ---------- */
const held = { Buffer: new Set(), Texture: new Set(), Renderbuffer: new Set(), Framebuffer: new Set(), VertexArray: new Set(), Program: new Set() };
function fakePage() {
  const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k in t && k !== 'name' && k !== 'length' ? t[k] : (t[k] = any())), apply: () => any(), construct: () => any(), set: (t, k, v) => ((t[k] = v), true) });
  const names = [], ids = {}, num = (k) => (ids[k] ??= (names.push(k), names.length));
  const gl = new Proxy({ drawingBufferWidth: 850, drawingBufferHeight: 390 }, { get(t, k) {
    if (k in t) return t[k]; if (typeof k !== 'string') return undefined; if (/^[A-Z0-9_]+$/.test(k)) return num(k);
    const made = /^(create|delete)(\w+)$/.exec(k), set = made && held[made[2]];
    const f = set ? (made[1] === 'create' ? () => { const o = {}; set.add(o); return o; } : (o) => set.delete(o)) : { getParameter: (p) => { const n = names[p - 1] || ''; return n === 'VERSION' ? 'WebGL 2.0' : n === 'SHADING_LANGUAGE_VERSION' ? 'WebGL GLSL ES 3.00' : /VIEWPORT|SCISSOR/.test(n) ? new Int32Array([0, 0, 850, 390]) : /MAX|BITS|SIZE|UNITS|SAMPLES/.test(n) ? (n === 'MAX_SAMPLES' ? 4 : 4096) : 0; },
      getExtension: (n) => (/color_buffer|float_linear/.test(n) ? {} : null), getSupportedExtensions: () => [], getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }), getContextAttributes: () => ({}), getProgramInfoLog: () => '', getShaderInfoLog: () => '', getShaderParameter: () => true,
      getProgramParameter: (p, n) => (/ACTIVE/.test(names[n - 1]) ? 0 : true), checkFramebufferStatus: () => num('FRAMEBUFFER_COMPLETE'), getError: () => 0, isContextLost: () => false }[k] || (k.startsWith('create') ? () => ({}) : () => null);
    return (t[k] = f);
  } });
  const c2d = () => new Proxy({ measureText: () => ({ width: 10 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const canvas = () => ({ width: 300, height: 150, style: {}, addEventListener() {}, removeEventListener() {}, getContext: (k) => (k === '2d' ? c2d() : gl), toDataURL: () => '' });
  const mem = {}; const put = { window: globalThis, self: globalThis, innerWidth: 850, innerHeight: 390, devicePixelRatio: 2, addEventListener() {}, removeEventListener() {}, requestAnimationFrame: (f) => setTimeout(() => f(performance.now()), 0), localStorage: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] }, matchMedia: () => ({ matches: false, addEventListener() {} }), location: { search: '', hash: '' }, WebGL2RenderingContext: function () {}, document: { getElementById: () => any(), querySelector: () => any(), createElement: (n) => (n === 'canvas' ? canvas() : any()), createElementNS: () => canvas(), addEventListener() {}, documentElement: any(), body: any(), head: any(), fonts: any() } };
  for (const k in put) Object.defineProperty(globalThis, k, { value: put[k], configurable: true, writable: true });
  let seed = 1; Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  return { any, gl, canvas };
}

/* ---------- the game as main.js sets it up ---------- */
async function setup(level) {
  const tmp = process.env.BUNDLE || path.join(os.tmpdir(), 'cc-weight-' + process.pid + '.mjs'); if (!process.env.BUNDLE) await bundle(tmp);
  const page = fakePage(), G = await import(pathToFileURL(tmp).href), { THREE, Printer, Game, Store, DETAIL } = G; if (!process.env.BUNDLE) fs.unlinkSync(tmp);
  const LV = { low: { dpr: 1, samples: 0, shadow: 0, ao: 0, scale: 0.85 }, mid: { dpr: 1.35, samples: 4, shadow: 1, ao: 0.85, scale: 1 }, high: { dpr: 2, samples: 4, shadow: 1, ao: 1, scale: 1 } }, Q = LV[level], tier = { low: 0, mid: 1, high: 2 }[level];
  const renderer = new THREE.WebGLRenderer({ canvas: page.canvas(), context: page.gl }); renderer.info.autoReset = false;
  const printer = new Printer(renderer), camera = new THREE.PerspectiveCamera(64, 850 / 390, 0.3, 5000);
  printer.level = level; printer.bloom = level === 'low' ? 0 : 1; DETAIL.k = [0.5, 0.7, 1][tier]; printer.setLevel(tier, 1); printer.samples = Q.samples; printer.u.uAO.value = Q.ao; renderer.setSize(850 * Q.dpr, 390 * Q.dpr, false); printer.scale = Q.scale; printer.size(850, 390, Q.dpr);
  const store = new Store(), game = new Game({ printer, camera, ui: page.any(), audio: new Proxy({}, { get: () => () => undefined }), input: new Proxy({ sample: () => ({ steer: 0 }), device: 'keys' }, { get: (t, k) => (k in t ? t[k] : () => undefined) }), store });
  const sv = new THREE.Vector3(), draw = () => { if (!game.scene) return; if (game.sim) game.shadowAt(sv); game.w.lod(camera.position, camera); renderer.info.reset(); printer.shadows(game.scene, sv, Q.shadow); printer.render(game.scene, camera); };
  const step = (n) => { while (n--) { game.acc = 0; game.frame(1 / 60); draw(); } };
  await G.shapesReady;
  const A = { G, THREE, renderer, printer, camera, game, store, Q, draw, step };
  A.start = async (row) => {
    let cfg = { laps: 3, mode: 'race', track: row, char: 'crane', level: 0.55, seed: 7 };
    if (row.startsWith('stage:')) { const s = G.stageById(row.slice(6)); Object.assign(cfg, { stage: s, kind: 'campaign', track: s.track, print: s.print, mirror: s.mirror, mode: s.mode, laps: s.laps, level: s.level, rival: s.rival, duel: s.duel, boss: s.boss }); }
    else { if (row === 'ring') Object.assign(cfg, { track: 'ring', mode: 'ring' }); cfg.print = row === 'ring' ? 'sunset' : G.homeSky(row); }
    game.stop(); game.start({ ...cfg, skipIntro: true });
    // what main.js does behind the loading screen
    if (G.warmUp) await G.warmUp({ renderer, printer, camera, game, frame: () => 0, draw });
    else { for (const _ of game.w.bake(renderer)) await 0; printer.age = 0; printer.scan(game.scene); game.cam.warm(game.scene); renderer.setRenderTarget(printer.rt); renderer.compile(game.scene, camera); renderer.setRenderTarget(null); draw(); }
    game.me.kind = 'ai'; game.me.skill = 0.9; game.intro = 0;
  };
  // the whole field to one place along the lap, a few frames to settle, then the most of three frames
  A.at = (f) => {
    const S = game.sim, T = game.track, m = game.me;
    if (!f) step(20); else { if (!S.bout) { S.t = Math.max(S.t, 5); S.phase = 'race'; S.r.forEach((r, i) => { r.d = r.pd = S.L * f + ((i * 7) % 29) - (r === m ? 14 : 0); r.x = r.px = ((i % 3) - 1) * 3; r.fall = 0; r.out = false; r.air = false; r.vh = 0; r.v = 40; r.spin = 0; r.h = r.g = T.val('ramp', r.d, r.x); }); game.cam.init = false; } step(16); }
    let calls = 0, tris = 0; for (let i = 0; i < 3; i++) { step(1); calls = Math.max(calls, renderer.info.render.calls); tris = Math.max(tris, renderer.info.render.triangles); } return { calls, tris };
  };
  return A;
}

async function one(row, level) {
  const A = await setup(level); await A.start(row); const p0 = A.renderer.info.programs.length;
  let tris = 0, calls = 0, sum = 0, worstAt = 0;
  for (const f of PLACES) { const r = A.at(f); sum += r.tris; if (r.tris > tris) { tris = r.tris; worstAt = f; } calls = Math.max(calls, r.calls); }
  return { tris, calls, avg: Math.round(sum / PLACES.length), at: worstAt, prog: A.renderer.info.programs.length, late: A.renderer.info.programs.length - p0, geo: A.renderer.info.memory.geometries, tex: A.renderer.info.memory.textures };
}

async function meshes(row, level, frac) {
  const A = await setup(level), { renderer, game } = A; await A.start(row); A.at(frac);
  const orig = renderer.renderBufferDirect, log = {};
  renderer.renderBufferDirect = function (...a) { const t = renderer.info.render.triangles; orig.apply(this, a); const [, scene, geo, mat, o] = a; if (!geo.boundingSphere) geo.computeBoundingSphere();
    let n = o, name = '', racer = false; while (n) { name ||= n.name; racer ||= n.userData.racer === true; n = n.parent; } const k = [scene === null ? 'shadow' : 'main', racer ? 'racer' : name || '-', o.isInstancedMesh ? 'inst' : o.type, mat.type.replace('Mesh', '').replace('Material', ''), 'v' + geo.attributes.position.count, 'r' + Math.round(geo.boundingSphere.radius), Object.keys(geo.attributes).length + 'a'].join(' ');
    const e = (log[k] ||= { draws: 0, tris: 0, inst: 0 }); e.draws++; e.tris += renderer.info.render.triangles - t; e.inst += o.isInstancedMesh ? o.count : 1; };
  A.step(1); renderer.renderBufferDirect = orig; const sum = {}, by = {};
  for (const [k, v] of Object.entries(log)) { const [w, n] = k.split(' '); for (const [m, key] of [[sum, w], [by, w + ' ' + n]]) { const s = (m[key] ||= [0, 0]); s[0] += v.draws; s[1] += v.tris; } }
  console.log(row, level, 'at', frac, Object.entries(sum).map(([k, v]) => `${k}: ${v[0]} draws ${Math.round(v[1] / 1000)}k`).join(', '));
  console.log('  by name (draws/k):', Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).slice(0, +process.env.NAMES || 30).map(([k, v]) => `${k} ${v[0]}/${(v[1] / 1000).toFixed(1)}`).join(', '));
  for (const [k, v] of Object.entries(log).sort((a, b) => b[1].tris - a[1].tris).slice(0, +process.env.TOP || 30)) console.log(String(v.tris).padStart(7), String(v.draws).padStart(3), 'x' + String(v.inst).padEnd(5), k);
}

async function races(n, level) {
  const A = await setup(level), rows = (process.env.ROADS || 'eight,river,bamboo,stage:last,whale,ring').split(',');
  console.log('race road           | three: geo tex prog | card: buffers textures renderbuf framebuf vao programs');
  const line = (i, row) => console.log(String(i).padEnd(4), row.padEnd(14), '|', String(A.renderer.info.memory.geometries).padStart(6), String(A.renderer.info.memory.textures).padStart(3), String(A.renderer.info.programs.length).padStart(4), '|', Object.values(held).map((s) => String(s.size).padStart(6)).join(' '));
  for (let i = 0; i < n; i++) { const row = process.env.SAME || rows[i % rows.length]; await A.start(row); A.step(60); A.at(0.4); A.game.stop(); line(i + 1, row); }
}

async function garbage(row, level) {
  const inspector = await import('node:inspector'), A = await setup(level); await A.start(row); A.at(0.4); A.step(240);
  const s = new inspector.Session(); s.connect(); const send = (m, p) => new Promise((ok, no) => s.post(m, p, (e, r) => (e ? no(e) : ok(r))));
  const N = +process.env.FRAMES || 600; await send('HeapProfiler.enable'); await send('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  A.step(N); const { profile } = await send('HeapProfiler.stopSampling'); const by = {}; let bytes = 0;
  const walk = (n, from) => { const c = n.callFrame, k = c.functionName || '(anon ' + c.lineNumber + ':' + c.columnNumber + ')'; bytes += n.selfSize; if (n.selfSize) { const key = k + ' <- ' + from; by[key] = (by[key] || 0) + n.selfSize; } n.children.forEach((q) => walk(q, k)); }; walk(profile.head, '');
  console.log(row, level, 'garbage', (bytes / N / 1024).toFixed(1), 'kB a frame (drawing included)');
  for (const [k, v] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, +process.env.TOP || 20)) console.log(String(Math.round(v / N)).padStart(7), k);
}

// which shader programs are first needed during the race, and by what
async function late(row, level) {
  const A = await setup(level); await A.start(row); const P = A.renderer.info.programs, orig = A.renderer.renderBufferDirect; let seen = P.length;
  A.renderer.renderBufferDirect = function (...a) { orig.apply(this, a); if (P.length === seen) return; const [, , geo, mat, o] = a; let n = o, name = ''; while (n && !name) { name = n.name; n = n.parent; }
    while (seen < P.length) { const p = P[seen++]; console.log('t ' + (A.game.sim?.t || 0).toFixed(1), name || '-', o.type + (o.isInstancedMesh ? (o.instanceColor ? '+colour' : '') : ''), mat.type, mat.name || '', 'def ' + Object.keys(mat.defines || {}).join('/'), Object.keys(geo.attributes).join(','), '#' + p.id, (mat.customProgramCacheKey?.() || '').slice(0, 60)); } };
  for (const f of PLACES) A.at(f); console.log(row, level, 'programs', P.length);
}

const show = (file) => {
  const d = JSON.parse(fs.readFileSync(file)), rows = [...new Set(Object.keys(d).map((k) => k.split(' ')[0]))];
  console.log('row'.padEnd(13) + LEVELS.map((l) => (l + ': ktris calls prog late').padStart(28)).join(''));
  for (const r of rows) console.log(r.padEnd(13) + LEVELS.map((l) => { const v = d[r + ' ' + l]; return v ? [Math.round(v.tris / 1000), v.calls, v.prog, v.late].map((x) => String(x).padStart(7)).join('') : ' '.repeat(28); }).join(''));
};

async function all(levels, rows) {
  const tmp = path.join(os.tmpdir(), 'cc-weight-all-' + process.pid + '.mjs'); await bundle(tmp);
  const load = () => { try { return JSON.parse(fs.readFileSync(OUT)); } catch { return {}; } }; fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const todo = levels.flatMap((l) => rows.map((r) => [r, l])).filter(([r, l]) => process.env.AGAIN || !load()[r + ' ' + l]);
  const worker = async () => { for (let t; (t = todo.shift());) { const [r, l] = t; const out = await new Promise((ok) => { let s = ''; const c = spawn(process.execPath, [self, 'one', r, l], { env: { ...process.env, BUNDLE: tmp } }); c.stdout.on('data', (d) => (s += d)); c.stderr.on('data', (d) => (s += d)); c.on('close', () => ok(s)); }); const m = /^ROW (.*)$/m.exec(out); if (!m) { console.log(r, l, 'FAILED', out.slice(-1500)); continue; } const d = load(); d[r + ' ' + l] = JSON.parse(m[1]); fs.writeFileSync(OUT, JSON.stringify(d, null, 1)); console.log(r, l, m[1]); } };
  await Promise.all(Array.from({ length: +process.env.JOBS || 2 }, worker)); fs.unlinkSync(tmp); show(OUT);
}

const [cmd, a, b, c] = args;
if (cmd === 'table') show(a || OUT);
else if (cmd === 'all') await all(a ? a.split(',') : LEVELS, b ? b.split(',') : await allRows());
else {
  if (cmd === 'one') console.log('ROW ' + JSON.stringify(await one(a, b || 'high')));
  else if (cmd === 'meshes') await meshes(a, b || 'high', +(c ?? 0.4));
  else if (cmd === 'late') await late(a || 'eight', b || 'high');
  else if (cmd === 'races') await races(+a || 10, b || 'high');
  else if (cmd === 'garbage') await garbage(a || 'eight', b || 'high');
  else console.log('see the top of this file');
  process.exit(0);
}
