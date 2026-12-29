// Are the effects heard over the music? node test/music-sfx.cjs [dist/file.html]. In the page, at full race intensity: the loudest
// 40 ms of every effect against the music in the band where it stands out most (400 Hz to 9 kHz, what a phone speaker plays).
const { chromium } = require('playwright'), path = require('path'), file = path.resolve(process.argv[2] || path.join(__dirname, '../dist/confused-carts.html'));
const LIST = [['coin'], ['gift'], ['giftready'], ['boost'], ['turbo'], ['drift'], ['driftpink'], ['driftgold'], ['hit'], ['wall'], ['bump'], ['explode'], ['jump'], ['land'], ['warn'], ['up'], ['down'], ['near'], ['ability'], ['use'], ['lap'], ['overheat'], ['finish'], ['bossattack'], ['charge'], ['rope'], ['flyback'], ['offer'], ['cue_train'], ['cue_horn'], ['cue_wind'], ['cue_cannon'], ['cue_ice'], ['cue_low'], ['cue_tide'], ['cue_current'], ['cue_dark'], ['honk'], ['ringwarn'], ['muddle']];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 480, height: 270 } }); await p.goto('file://' + file + '?test&nointro'); await p.waitForFunction('window.CC && window.CC.ready', null, { timeout: 120000 }); await p.mouse.click(5, 5);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; const a = CC.audio, c = a.ctx, M = window.M = a.mu; window.tap = (n) => { const q = c.createAnalyser(); q.fftSize = 2048; q.smoothingTimeConstant = 0; n.connect(q); return q; }; window.QM = tap(a.bus.music); window.QS = tap(a.bus.sfx); const x = new Float32Array(1024); window.EDGE = [400, 700, 1200, 2000, 3400, 5600, 9000];
    window.bands = (q) => { q.getFloatFrequencyData(x); return EDGE.slice(1).map((hi, i) => { let s = 0; const w = c.sampleRate / 2048; for (let k = Math.ceil(EDGE[i] / w); k < hi / w; k++) s += 10 ** (x[k] / 10); return 10 * Math.log10(s + 1e-14); }); }; });
  for (const id of ['eight', 'spine']) {
    await p.evaluate((t) => { CC.audio.music('off'); CC.audio.music('race', { track: t, print: 'sunset' }); }, id); await p.waitForFunction(`M.pieces.get('${id}')?.done`, null, { timeout: 90000 });
    await p.evaluate((k) => { CC.audio.event({ type: 'go' }); setTimeout(() => { M.stop(0); M.play(k, { from: 58, urgent: true }); M.set({ speed: 80, boost: false, place: 1 }); }, 300); }, id); await p.waitForTimeout(2500);
    const mus = await p.evaluate(async () => { const o = EDGE.slice(1).map(() => []); for (let i = 0; i < 120; i++) { bands(QM).forEach((v, k) => o[k].push(v)); await new Promise((r) => setTimeout(r, 25)); } return o.map((l) => l.sort((a, b) => a - b)[Math.floor(l.length * 0.7)]); }); console.log(id, 'music, 70th percentile per band', mus.map((v) => v.toFixed(0)).join(' '));
    if (id === 'spine') break;
    const out = []; for (const [type] of LIST) { const pk = await p.evaluate(async (t) => { const o = EDGE.slice(1).map(() => -140); CC.audio.event({ type: t, i: 0, place: 2, chain: 1, kind: 'bump', v: 1, power: 1, force: 1 }, true); for (let i = 0; i < 40; i++) { bands(QS).forEach((v, k) => { if (v > o[k]) o[k] = v; }); await new Promise((r) => setTimeout(r, 12)); } return o; }, type); await p.waitForTimeout(700); const d = pk.map((v, k) => v - mus[k]), m = Math.max(...d); out.push(`${type} ${m < -60 ? '-' : (m > 0 ? '+' : '') + m.toFixed(0)}`); } console.log('effect over music, dB in its best band:', out.join(', '));
  }
  await b.close();
})();
