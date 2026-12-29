// Showroom pictures of carts. node test/studio.cjs outprefix "crane,fox" [angles in radians "-0.6,1.57"]
const { chromium } = require('playwright');
(async () => { const pre = process.argv[2], ids = process.argv[3].split(','), an = (process.argv[4] || '-0.6').split(',').map(Number); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 560 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '../dist/confused-carts.html') + '?test&nointro'); await p.waitForFunction('window.CC && window.CC.ready'); await p.evaluate(() => { window.CC.hold = true; });
  for (const id of ids) for (const [i, a] of an.entries()) { await p.evaluate(([id, a]) => { window.CC.api.preview(id); window.CC.spin(a); for (let k = 0; k < 5; k++) window.CC.step(1 / 30); window.CC.spin(a); window.CC.step(1 / 1000); window.CC.ui.hide?.(); document.getElementById('ui').style.display = 'none'; }, [id, a]); await p.screenshot({ path: `${pre}-${id}-${i}.png` }); }
  await b.close(); })();
