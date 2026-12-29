// The loading scene in a worker: its own thread, its own canvas, so it never waits for the game that is being built.
// Messages in: open {canvas, w, h, char, print, q, por, seen}, go {char, print}, size {w, h, por}, rest. Out: {first}, {sad: why}.
export async function start(self) {
  let planet = null, r = null, job = null, want = null, on = false, t = 0, last = 0, first = false, slow = 0, size = [1, 1], scale = 1; const canvasOf = () => new OffscreenCanvas(1, 1);
  self.document = { createElement: (n) => (n === 'canvas' ? canvasOf() : {}), createElementNS: (_, n) => (n === 'canvas' ? canvasOf() : {}) };
  const raf = self.requestAnimationFrame ? (f) => self.requestAnimationFrame(f) : (f) => setTimeout(() => f(performance.now()), 16), fit = () => { r.setSize(Math.round(size[0] * scale), Math.round(size[1] * scale), false); planet.resize(Math.round(size[0] * scale), Math.round(size[1] * scale)); };
  const tick = (now) => {
    if (!on) return; raf(tick); const raw = (now - last) / 1000, dt = Math.min(0.05, Math.max(0, raw)); last = now; t += dt;
    try {
      if (job && job.next().done) { job = null; if (want) { const w = want; want = null; planet.set(...w); } } planet.frame(t, dt); if (!first) { first = true; self.postMessage({ first }); }
      if (!job && t > 1.5) { slow = raw > 0.03 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 14 && scale > 0.55) { slow = 0; scale *= 0.82; fit(); } } // a phone that cannot keep up gets fewer pixels
    } catch (e) { on = false; self.postMessage({ sad: String(e?.stack || e) }); }
  };
  const wake = () => { if (on) return; on = true; last = performance.now(); raf(tick); };
  self.onmessage = async ({ data: m }) => {
    try {
      if (m.cmd === 'open') {
        const [THREE, { LostPlanet }] = await Promise.all([import('three'), import('./look/planet.js')]); size = [m.w, m.h];
        r = new THREE.WebGLRenderer({ canvas: m.canvas, antialias: false, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.info.autoReset = false;
        planet = new LostPlanet(r, m); job = planet.build(); fit(); wake();
      } else if (!planet) return; else if (m.cmd === 'go') { if (job) want = [m.char, m.print]; else planet.set(m.char, m.print); wake(); } // a world half built changes when it is done else if (m.cmd === 'size') { size = [m.w, m.h]; planet.por = m.por; fit(); } else if (m.cmd === 'rest') on = false;
    } catch (e) { self.postMessage({ sad: String(e?.stack || e) }); }
  };
}
