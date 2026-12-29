// Everything a race can show is compiled behind the loading screen, so nothing has to be compiled in the middle of a race.
import { syncFade } from './print.js';

/** `frame`: waits for the next picture. `bare`: only what the world needs to be drawn at all (tests). `draw`: one real picture. */
export async function warmUp({ renderer, printer, camera, game, stage = game.stage, frame, draw, bare }) {
  const sc = game.scene; if (!sc) return;
  try {
    if (game.w.bake) for (const _ of game.w.bake(renderer)) await frame(); // the sky paints itself, a few clouds per frame
    printer.age = 0; printer.scan(sc); if (bare) return; if (game.sim) game.cam.warm(sc); renderer.setRenderTarget(printer.rt); const jobs = [renderer.compileAsync(sc, camera)];
    // carts close to the camera melt away, some of them while they are cut open as well
    for (const { m } of stage?.racers || []) {
      const f = m.fade.value; m.fade.value = 0.5; syncFade(m); jobs.push(renderer.compileAsync(m.root, camera, sc));
      if (game.sim) { const cut = game.cam.cut(m.root); jobs.push(renderer.compileAsync(cut, camera, sc)); game.cam.cut(null); }
      m.fade.value = f; syncFade(m);
    }
    renderer.setRenderTarget(null); await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 6000))]);
    // once for real: glow and grade compile here too, and one of every kind of shadow, wherever it stands
    if (game.sim) { const a = game.acc; game.frame(1e-3); game.acc = a; game.w.lod?.(camera.position, camera); }
    const kinds = new Set(), out = []; sc.traverseVisible((o) => { if (!o.castShadow || !o.isMesh || !o.frustumCulled) return; const d = o.customDepthMaterial, k = [d ? d.uuid : 'plain', o.isSkinnedMesh, o.isInstancedMesh, !!o.instanceColor, o.material.side, Object.keys(o.geometry.attributes).length].join(); if (!kinds.has(k)) { kinds.add(k); o.frustumCulled = false; out.push(o); } });
    try { draw(); draw(); /* the shadows are drawn every other picture */ } finally { for (const o of out) o.frustumCulled = true; }
  } catch (e) { console.warn('warm up', e); }
}
