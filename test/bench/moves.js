// Strips of the drivers' acts: 8 moments of a clip from behind (top row) and from the front (row below).
import * as THREE from 'three';
import { DriverRig, WHEEL, wheelShape } from '../../src/look/driver.js';
import { Moves } from '../../src/look/moves.js';
import { SHARED, OWN } from '../../src/look/clips.js';
import { RacerModel } from '../../src/beasts.js';
import { Shape, coat, palette, shapesReady } from '../../src/look/shape.js';
import { adopt, setPrint, setTier } from '../../src/look/materials.js';
import { LIGHT, wind } from '../../src/look/shared.js';
import { DETAIL } from '../../src/geo.js';
import { ROSTER, byId } from '../../src/roster.js';
import { U } from '../../src/print.js';
THREE.ColorManagement.enabled = true;
const VIEW = { back: [0.12, 0.3, 1], front: [-0.25, 0.1, -1], side: [-1, 0.1, 0.05], chase: [0, 0.36, 1] }, RACE = { back: 13.5, up: 7.2, at: 2.4, fov: 40 };
// states of the cart for strips without a clip
const DRIVE = {
  curve: (t) => ({ steer: t < 0.2 ? 0 : t < 1.4 ? 1 : -1, v: 50 }), drift: (t) => ({ steer: t < 0.2 ? 0 : 0.7, drift: t < 0.2 || t > 1.7 ? 0 : 1, v: 55 }), boost: (t) => ({ turbo: t > 0.2 && t < 1.6 ? 1 : 0, boosting: t > 0.2 && t < 1.6, v: t > 0.2 ? 82 : 50 }),
  jump: (t) => ({ air: t > 0.2 && t < 1.2, vh: t > 0.2 && t < 1.2 ? 16 - (t - 0.2) * 32 : 0, v: 60 }), rivals: (t) => ({ v: 50, others: [{ d: t < 1 ? 0.5 : -5, x: 4, i: 1 }, { d: t < 1 ? -40 : -6, x: -3, i: 2 }] }), stand: () => ({ v: 0 }),
};
window.run = async ({ id = 'crane', ids = null, clips = ['throw'], n = 8, cell: [w, h] = [150, 170], views = ['back', 'front'], q = 0, side = 1, state = {}, size = 1.75, mid = 1.3, cart = false, times = null, zoom = 1.6, auto: o_auto = false }) => {
  await shapesReady; setTier(q); setPrint('sunset'); DETAIL.k = [0.5, 0.7, 1][q]; const L = LIGHT.sunset, list = ids || [id], rows = list.length * clips.length * views.length, W = w * n, Hh = h * rows, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, Hh); document.body.appendChild(r.domElement); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.2; r.autoClear = false; r.setScissorTest(true);
  const scene = new THREE.Scene(), env = new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(200, 16, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: 0xb9c4d8 }))); scene.environment = new THREE.PMREMGenerator(r).fromScene(env).texture; scene.environmentIntensity = 0.9; const sun = new THREE.DirectionalLight(0xfff0dd, 2.6); scene.add(sun, sun.target); wind.time.value = 2; U.uTime.value = 2.3; U.uEye.value.set(0, 2, 6);
  const cam = new THREE.PerspectiveCamera(20, w / h, 0.1, 100), wm = coat(palette([{ c: 0x17131c, r: 0.4, k: 0.6 }, { c: 0xffb52e, r: 0.3, m: 1 }]), { q }), wg = wheelShape(new Shape(1), 0, 1).build(); adopt(wm); const back = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 0.18), new THREE.MeshStandardMaterial({ color: 0x4a4560, roughness: 0.8 })); back.position.set(0, 0.5, 0.75);
  let row = 0; const G = {};
  for (const who of list) {
    let g = new THREE.Group(), mv, up, wheel, M = null; if (cart) { M = new RacerModel(byId(who)); g.add(M.root); for (const a of [M.rigid, M.swim, M.cloth, M.fur, M.rig?.mat]) if (a) adopt(a); mv = M.moves; if (!mv) { const R = new DriverRig(who, q); M.rider.visible = false; M.seat.add(R.root); adopt(R.mat); wheel = new THREE.Mesh(wg, wm); wheel.position.set(...WHEEL.p); M.seat.add(wheel); mv = new Moves(R, byId(who)); M.own = mv; } } else { const R = new DriverRig(who, q); g.add(R.root); wheel = new THREE.Mesh(wg, wm); wheel.position.set(...WHEEL.p); wheel.rotation.order = 'XYZ'; g.add(wheel, back); adopt(R.mat); mv = new Moves(R, byId(who)); }
    scene.add(g); const st = { v: 45, steer: 0, slipA: 0, psi: 0, scale: 1, spin: 0, confuse: 0, turbo: 0, trick: 0, vh: 0, air: false, drift: 0, d: 0, x: 0, i: 0, ...state };
    const step = (t) => { if (M) { g.updateMatrixWorld(true); M.update(t, 1 / 60, st); if (M.own) { M.own.update(t, 1 / 60, st); wheel.rotation.set(WHEEL.tilt, 0, 0); wheel.rotateZ(-mv.wheel); } } else { mv.update(t, 1 / 60, st); wheel.rotation.set(WHEEL.tilt, 0, 0); wheel.rotateZ(-mv.wheel); } };
    for (const c of clips) {
      let t = 1; mv.slot[0].c = mv.slot[1].c = null; mv.S.fill(0); mv.gagT = -99; mv.stay = ''; mv.auto = !!o_auto ? undefined : false; mv.ticT = 99; for (let i = 0; i < 60; i++) step((t += 1 / 60)); const C = mv.book[c], DR = DRIVE[c], end = times ? times.at(-1) : C ? (C.loop ? C.loop[1] : C.d) : 2.2; for (const k of ['turbo', 'boosting', 'drift', 'air', 'steer']) st[k] = 0; st.v = 45; mv.others = null; mv.want.until = 0; mv.lookT = 0; if (C) mv.go(C, side, 1); if (C && C.loop) mv.stay = c; const rate = C ? mv.slot[0].rate : 1; let f = 0;
      for (let k = 0; k < n; k++) {
        const at = times ? times[k] : (end * (k + (C?.loop ? 0.6 : 0.45))) / n / rate; while (f / 60 < at) { if (DR) { Object.assign(st, DR(f / 60)); if (st.others) { mv.others = st.others; } } step((t += 1 / 60)); f++; } g.updateMatrixWorld(true);
        views.forEach((v, j) => { const e = VIEW[v] || VIEW.back, dist = size / Math.tan((10 * Math.PI) / 180), y0 = mid + (cart ? 1.12 : 0), D = new THREE.Vector3(...e).normalize(); if (v === 'race') { cam.fov = RACE.fov / zoom; cam.position.set(0, RACE.up, RACE.back); cam.lookAt(0, RACE.at, 0); } else { cam.fov = 20; cam.position.copy(D).multiplyScalar(dist).add(new THREE.Vector3(0, y0, 0)); cam.lookAt(0, y0, 0); } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); sun.position.set(e[2] < 0 ? -6 : 5, 9, e[2] < 0 ? -9 : 8); const y = Hh - (row + j + 1) * h; r.setViewport(k * w, y, w, h); r.setScissor(k * w, y, w, h); r.setClearColor((k + row) & 1 ? 0x8d93a6 : 0x979db0, 1); r.clear(); r.render(scene, cam); });
      }
      const lab = document.createElement('div'); lab.textContent = `${who} ${c}`; lab.style.cssText = `position:absolute;left:3px;top:${row * h + 1}px;font:bold 13px sans-serif;color:#fff;text-shadow:0 0 3px #000`; document.body.appendChild(lab); row += views.length;
    }
    scene.remove(g);
  }
  return [W, Hh];
};
window.names = () => ({ shared: Object.keys(SHARED), own: Object.keys(OWN.crane) });
