// Quick pictures of roads in a race, as the player sees them, from this checkout's build.
//   node build.mjs && node tools/look.cjs <out folder> ghost/L/20,300,640 ghost/P/20,platform:0.4 [road/L or P/places ...]
// place: metres along the road, or side road id:fraction (below 0 = just before the split). Q=low|mid|high, PRINT=night (else the road's own), MIRROR=1, MODE=race.
// Prints triangles and draw calls per picture and writes sheet.png (all pictures small, in the order asked).
const path = require('path'), fs = require('fs'); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
(async () => {
  const out = path.resolve(process.argv[2]), want = process.argv.slice(3).map((a) => a.split('/')), shots = [], t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0) + 's'; fs.mkdirSync(out, { recursive: true });
  const b = await pw.chromium.launch(), p = await b.newPage(); p.setDefaultTimeout(180000); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.setViewportSize({ width: 850, height: 425 });
  await p.goto('file://' + (process.env.PAGE || path.resolve(__dirname, '../dist/confused-carts.html')) + '?test&nointro&bare'); await p.waitForFunction('window.CC && window.CC.ready');
  if (process.env.Q) await p.evaluate((q) => { const o = window.CC.store?.options; if (o) o.quality = q; }, process.env.Q);
  for (const [road, dir, places] of want) {
    const L = dir !== 'P'; await p.setViewportSize(L ? { width: 850, height: 425 } : { width: 390, height: 780 });
    await p.evaluate((o) => { window.CC.hold = true; o.print ||= CC.roads?.[o.track]?.print || 'sunset'; window.CC.launch(o); }, { track: road, mode: process.env.MODE || 'race', laps: 2, char: 'crane', print: process.env.PRINT, mirror: !!process.env.MIRROR }); await p.waitForFunction('window.CC.state==="race"'); console.log(T(), road, 'stands');
    for (const w of (places || '20').split(',')) {
      const r = await p.evaluate((w) => { const g = CC.game, S = g.sim, m = g.me, K = g.track, step = (n) => { while (n--) { g.acc = 0; g.frame(1 / 60); } }; m.bot = true; m.skill = 0.9; while (S.t < 1) step(1);
        const [id, f] = w.split(':'), br = K.branches.find((q) => q.id === id); let s = +id, X = 0; if (br) { s = br.s0 + +f * (br.s1 - br.s0); X = +f < 0 ? br.x0 * 0.75 : br.n * 1000; } if (!(s >= 0)) return w + ' not here: ' + K.branches.map((q) => q.id);
        m.d = s; m.pd = m.d; m.x = X; m.fall = 0; m.out = false; m.turbo = 0; m.h = K.val('ramp', s, X); m.g = m.h; m.air = false; m.vh = 0; if (m.ai) { m.ai.take = !!br; m.ai.fork = br?.n || 0; } m.v = 60; m.spin = 0; m.psi = 0; g.cam.init = false; step(br ? 6 : 24); CC.step(1 / 60); CC.step(1 / 60); /* the first one tells the world where the camera is */ const i = CC.renderer.info.render; return `${w} at ${m.d.toFixed(0)}  ${(i.triangles / 1000).toFixed(0)}k triangles ${i.calls} calls`; }, w);
      const file = path.join(out, `${road}-${dir}-${w.replace(':', '_')}.png`); await p.screenshot({ path: file }); shots.push(file); console.log(T(), r);
    }
  }
  if (shots.length) { const c = Math.ceil(Math.sqrt(shots.length)), s = await b.newPage({ viewport: { width: c * 480, height: 100 } }); await s.setContent(`<body style="margin:0;background:#111;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(${c},480px)">` + shots.map((f) => `<div><img style="width:480px;height:480px;object-fit:contain" src="data:image/png;base64,${fs.readFileSync(f, 'base64')}"><br>${path.basename(f, '.png')}</div>`).join('')); await s.screenshot({ path: path.join(out, 'sheet.png'), fullPage: true }); }
  await b.close(); })();
