// Cost per frame for the three quality levels. node test/perf.cjs ['<cfg json>'] ["3,9,tunnel,flood"]  (numbers are race seconds, names are places)
// calls/tris: everything, shadow and post included. cpu: JS only, GL draws switched off. alloc: bytes of garbage per frame.
// soft: whole frame on the software rasterizer; only for comparing shader cost between runs, never a frame rate.
const { chromium } = require('playwright');
(async () => { const cfg = { track: 'eight', print: 'sunset', char: 'crane', mode: 'race', seed: 7, ...JSON.parse(process.argv[2] || '{}') }, places = (process.argv[3] || '3,9,tunnel,flood').split(','); const [vw, vh] = (process.env.VP || '850x390').split('x').map(Number);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); });
  await p.addInitScript(() => { let a = 1; Math.random = () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; });
  await p.goto('file://' + require('path').resolve(__dirname, '../dist/confused-carts.html') + '?test&nointro'); await p.waitForFunction('window.CC && window.CC.ready', null, { timeout: 90000 }); const cdp = await p.context().newCDPSession(p); await cdp.send('HeapProfiler.enable');
  console.log('level  place    calls    tris(k)  cpu(ms)  alloc(B)  soft(ms)');
  for (const lv of (process.env.LV || 'low,mid,high').split(',')) {
    await p.evaluate(([lv, c]) => { const C = window.CC; C.hold = true; C.home('main'); C.api.option('quality', lv); C.launch(c); }, [lv, cfg]); await p.waitForFunction('window.CC.state==="race"', null, { timeout: 90000 });
    for (const w of places) {
      const r = await p.evaluate((w) => { const C = window.CC, g = C.game, S = g.sim, m = g.me, T = g.track; m.kind = 'ai'; m.skill = 0.9; g.ui.hud(true); const sim = (n) => { while (n--) { g.acc = 0; g.frame(1 / 60); } };
        if (+w) { let n = 0; while (S.t < +w && n++ < 9000) sim(1); } else { while (S.t < 1) sim(1); const z = T.zone(w)[0]; if (!z) return null; m.d = Math.floor(m.d / S.L) * S.L + (z.s0 ?? z.s) + 10; m.pd = m.d; m.x = 0; m.v = 60; g.cam.init = false; sim(24); }
        const gl = C.renderer.getContext(); C.step(1 / 60); C.step(1 / 60); let calls = 0, tris = 0; for (let i = 0; i < 2; i++) { C.step(1 / 60); calls += C.renderer.info.render.calls; tris += C.renderer.info.render.triangles; }
        const px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); sync(); const t0 = performance.now(); for (let i = 0; i < 4; i++) C.step(1 / 60); sync(); const soft = (performance.now() - t0) / 4; return { calls: calls / 2, tris: tris / 2, soft }; }, w);
      if (!r) continue;
      await p.evaluate(() => { const P = WebGL2RenderingContext.prototype, gl = window.CC.renderer.getContext(); for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'clear']) { gl[k] = () => {}; } for (let i = 0; i < 20; i++) window.CC.step(1 / 60); });
      const cpu = await p.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 90; i++) window.CC.step(1 / 60); return (performance.now() - t0) / 90; });
      await cdp.send('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); await p.evaluate(() => { for (let i = 0; i < 90; i++) window.CC.step(1 / 60); });
      const { profile } = await cdp.send('HeapProfiler.stopSampling'); const by = {}; let bytes = 0; const walk = (n) => { bytes += n.selfSize; const k = n.callFrame.functionName + ':' + n.callFrame.lineNumber; by[k] = (by[k] || 0) + n.selfSize; n.children.forEach(walk); }; walk(profile.head);
      await p.evaluate(() => { const gl = window.CC.renderer.getContext(); for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'clear']) delete gl[k]; });
      console.log(lv.padEnd(6), String(w).padEnd(8), String(Math.round(r.calls)).padEnd(8), (r.tris / 1000).toFixed(0).padEnd(8), cpu.toFixed(2).padEnd(8), String(Math.round(bytes / 90)).padEnd(9), r.soft.toFixed(0));
      if (process.env.WHO) console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => '    ' + k + ' ' + Math.round(v / 90)).join('\n'));
    }
  }
  await b.close(); })();
