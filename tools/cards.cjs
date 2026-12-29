// Pictures for the road cards, taken in the game itself. node tools/cards.cjs <out folder> <road:place[,place...]>...
// place: metres along the road, or a share of the lap below 1. PX=480 (square). Each road shows another driver. Writes <road>-<place>.png.
// The chosen ones are in src/look/cards/*.webp (see src/look/cards.js); take one again when its road changes.
const path = require('path'), fs = require('fs'); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
(async () => {
  const out = path.resolve(process.argv[2]), px = +process.env.PX || 480, t0 = Date.now(); fs.mkdirSync(out, { recursive: true });
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: px, height: px } }); p.setDefaultTimeout(180000); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('file://' + path.resolve(__dirname, '../dist/confused-carts.html') + '?test&nointro&bare'); await p.waitForFunction('window.CC && window.CC.ready');
  for (const a of process.argv.slice(3)) {
    const [road, places] = a.split(':');
    await p.evaluate((track) => { const ids = ['crane', 'fox', 'koi', 'dragon', 'beetle', 'tanuki', 'daruma', 'kappa', 'cat', 'rabbit', 'kasa', 'tengu'], all = Object.keys(CC.roads); CC.hold = true; CC.launch({ track, mode: 'race', laps: 2, char: ids[all.indexOf(track) % 12], print: CC.roads[track].print || 'sunset' }); }, road); await p.waitForFunction('window.CC.state==="race"');
    for (const w of places.split(',')) {
      await p.evaluate((w) => { const g = CC.game, S = g.sim, m = g.me, K = g.track, step = (n) => { while (n--) { g.acc = 0; g.frame(1 / 60); } }; m.bot = true; m.skill = 0.9; while (S.t < 1) step(1); g.ui.hud(false); document.querySelector('.cct')?.remove();
        const s = +w < 1 ? +w * K.length : +w, at = m.d; for (const r of S.r) { r.d = r === m ? s : s + 9 + (r.d - at) * 0.6 + r.i * 5; r.pd = r.d; r.x = r === m ? 0 : ((r.i % 3) - 1) * 4.5; r.fall = 0; r.air = false; r.vh = 0; r.h = r.g = K.val('ramp', r.d, r.x); r.v = 45; r.spin = r.psi = r.turbo = 0; }
        g.cam.init = false; step(20); g.ui.hud(false); CC.step(1 / 60); CC.step(1 / 60); }, w).catch((e) => console.log(road, w, e.message.slice(0, 160)));
      await p.screenshot({ path: path.join(out, `${road}-${w}.png`) });
    }
    console.log(((Date.now() - t0) / 1000).toFixed(0), road);
  }
  await b.close(); })();
