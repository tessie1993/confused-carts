// Confused Carts: boot, render loop, quality control, menus' live backdrop, and the glue between modules.
import * as THREE from 'three';
import { Printer, U, syncFade } from './print.js';
import { warmUp } from './warm.js';
import { Game } from './game.js';
import { Stage, ChaseCam } from './stage.js';
import { Sim, DT } from './sim.js';
import { RacerModel } from './beasts.js';
import { ROSTER, GIFTS, byId } from './roster.js';
import { DETAIL } from './geo.js';
import { shapesReady } from './look/shape.js';
import { LAYOUTS } from './track.js';
import { clamp, damp, lerp, mod, TAU } from './core.js';
import { UI } from './ui.js';
import { Studio } from './look/still.js';
import { Gallery } from './look/gallery.js';
import { shootLogo, shootParts, shootEmblem } from './look/logo3d.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';
import { Store } from './store.js';
import { CHAPTERS, judge } from './campaign.js';
import { Net } from './net.js';
import { RoomNet } from './net-room.js';
import { NetRace } from './netplay.js';
import { LostRoad } from './lostroad.js';

const qs = new URLSearchParams(location.search), coarse = matchMedia('(pointer: coarse)').matches;
const app = document.getElementById('app'), store = new Store(), audio = new GameAudio();
const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block'; app.appendChild(canvas);
const touchRoot = document.createElement('div'), uiRoot = document.createElement('div'), splatRoot = document.createElement('div'); splatRoot.id = 'splats'; splatRoot.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none'; touchRoot.style.cssText = uiRoot.style.cssText = 'position:fixed;inset:0'; touchRoot.id = 'touch'; uiRoot.id = 'ui'; app.append(splatRoot, touchRoot, uiRoot); // splats lie under the buttons and the HUD

let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: qs.has('test') }); } catch (e) { app.innerHTML = '<p style="color:#fff1c9;font:18px sans-serif;padding:15vh 10vw">This phone or browser has 3D graphics (WebGL 2) switched off, so the game cannot start. Try the latest Chrome.</p>'; throw e; }
renderer.info.autoReset = false; renderer.setPixelRatio(1);
const printer = new Printer(renderer), camera = new THREE.PerspectiveCamera(64, 1, 0.3, 5000), input = new Input(touchRoot);

/* ---------- the scene behind the loading screen ---------- */
const lost3 = new LostRoad(globalThis.CC_CODE, { box: document.createElement('div'), main: () => renderer, dpr: coarse ? 1.75 : 2, small: coarse && (navigator.deviceMemory || 4) <= 4 }); lost3.box.className = 'ld3box'; app.insertBefore(lost3.box, uiRoot);
addEventListener('resize', () => lost3.size());

/* ---------- picture quality ---------- */
const LEVELS = { low: { dpr: 1, samples: 0, shadow: 0, ao: 0, scale: 0.85 }, mid: { dpr: 1.35, samples: 4, shadow: 1, ao: 0.85, scale: 1 }, high: { dpr: 2, samples: 4, shadow: 1, ao: 1, scale: 1 } };
// Where 'auto' starts: a phone with little memory or few cores begins low, other phones mid, desktops high.
const startLevel = (touch, mem, cores) => (!touch ? 'high' : (mem || 4) <= 2 || (cores || 8) <= 4 ? 'low' : 'mid');
const autoLevel = () => startLevel(coarse, navigator.deviceMemory, navigator.hardwareConcurrency);
// What the governor gives up, in order: sharpness goes first, then ambient shading, then shadows. None of these recompile a shader.
const STEPS = [(q) => { q.ao = 0; }, (q) => { q.dyn = 0.88; }, (q) => { q.half = 1; }, (q) => { q.dyn = 0.76; }, (q) => { q.samples = 0; }, (q) => { q.shadow = 0; }, (q) => { q.dyn = 0.64; }];
// Holds the frame rate. Down after 1.2 s slow (0.6 s during the warm-up), up after 10 s fast. A step up that has to be taken
// back is locked out for one minute, then three, then nine, so it cannot swing but still recovers once a phone cools. If three steps buy nothing, the phone is capped (battery saver) and gets them back.
function makeGovernor(apply) {
  const G = { step: 0, floor: 0, avg: 1 / 60, slow: 0, fast: 0, wait: 45, t: 0, up: -99, until: 0, lock: 60, from: 0, tries: 0, capped: false };
  G.reset = () => { G.step = G.floor = G.tries = 0; G.slow = G.fast = 0; G.wait = 45; G.t = 0; G.up = -99; G.until = 0; G.lock = 60; G.capped = false; G.avg = 1 / 60; };
  G.rest = () => { G.slow = G.fast = 0; G.wait = Math.max(G.wait, 20); };
  G.tick = (dt) => {
    if (dt > 0.25 || dt <= 0) return; G.t += dt; G.avg = lerp(G.avg, dt, G.t < 4 ? 0.12 : 0.05); if (G.wait > 0) { G.wait--; return; }
    const a = G.avg; if (a > 1 / 50) { G.slow += dt; G.fast = 0; } else if (a < 1 / 57) { G.fast += dt; G.slow = 0; } else { G.slow = Math.max(0, G.slow - dt); G.fast = 0; }
    if (G.slow > (G.t < 6 ? 0.6 : 1.2) && G.step < STEPS.length && !G.capped) {
      if (G.t - G.up < 12) { G.floor = G.step + 1; G.until = G.t + G.lock; G.lock *= 3; } // the last step up was one too many
      if (!G.tries) G.from = a;
      if (G.tries >= 3 && a > G.from * 0.96 && a < 1 / 28) { G.step -= G.tries; G.capped = true; } else { G.step++; G.tries++; }
      G.slow = 0; G.wait = 45; apply(G.step);
    } else if (G.fast > 10 && G.step > (G.t < G.until ? G.floor : 0)) { G.step--; G.tries = 0; G.up = G.t; G.fast = 0; G.wait = 45; apply(G.step); }
    if (a < 1 / 55) G.tries = 0;
  };
  return G;
}
let Q = { ...LEVELS.mid, dyn: 1, half: 0 }, level = 'mid';
function setSteps(n) { Q = { ...LEVELS[level], dyn: 1, half: 0 }; for (let i = 0; i < n; i++) STEPS[i](Q); printer.samples = Q.samples; printer.half = !!Q.half; printer.age = 0; printer.u.uAO.value = Q.ao; resize(); }
const gov = makeGovernor(setSteps);
function quality(lost) {
  const want = store.options.quality; level = want === 'auto' || !LEVELS[want] ? autoLevel() : want;
  const tier = { low: 0, mid: 1, high: 2 }[level]; printer.level = level; printer.bloom = level === 'low' ? 0 : 1; DETAIL.k = [0.5, 0.7, 1][tier]; printer.setLevel(tier, 1, lost); gov.reset(); setSteps(0);
}
function resize() {
  const w = innerWidth || 1, h = innerHeight || 1, dpr = Math.min(devicePixelRatio, Q.dpr), W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false); printer.scale = Q.scale * Q.dyn; printer.size(w, h, dpr); camera.aspect = w / h; camera.updateProjectionMatrix();
}
// A phone turning or its address bar sliding fires many of these: rebuild the targets once, on the next frame.
let dirty = false; const later2 = () => { dirty = true; };
addEventListener('resize', later2); addEventListener('orientationchange', () => setTimeout(later2, 250));
// Android drops the context when it needs the memory: three restores its own state, the targets are ours.
let lost = false;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; pause(); });
canvas.addEventListener('webglcontextrestored', () => { lost = false; quality(true); warm(); last = performance.now(); });
function govern(dt) { if (document.hidden || state === 'loading' || store.options.quality !== 'auto' || qs.has('test')) return; gov.tick(dt); }

/* ---------- game and menu glue ---------- */
let gallery = null, state = 'title', cfg = null, stage = null, demo = null, show = null, net = null;
const urlNet = qs.get('server') || window.CC_SERVER || null; // A game server when one is given; otherwise the live room of the page the game is hosted on, if it has one. Alone and offline, neither is there.
try { net = urlNet ? new Net(urlNet) : new RoomNet({ onReady: () => { api.net = net; ui.bindNet(); } }); } catch { net = null; }
let aside = false; // the story and the garage have their own music
const api = {
  // the loading screen is up (with what it waits for), or gone
  wait(d) { lost3.box.classList.toggle('wait', !!d); app.classList.toggle('waits', !!d); if (!d) return lost3.hide(); if (qs.has('bare')) return; lost3.q = { low: 0, mid: 1, high: 2 }[LEVELS[store.options.quality] ? store.options.quality : autoLevel()]; lost3.show({ char: d.char || store.setup?.char || 'crane', print: d.print || 'sunset' }); },
  screen(n) { if (n === 'story' || n === 'garage') { aside = true; audio.music(n); } else if (aside) { aside = false; if (n !== 'loading' && n !== 'results') audio.music('title'); }
    // the race that is about to be chosen or told about: have its music ready before it is asked for
    if (n === 'story' || n === 'cart') { const next = n === 'story' ? ui.data?.st : ui.cfg; if (next) audio.ahead(next); } },
  site: window.CC_SITE ? location.origin : '',
  store, chapters: CHAPTERS, judge, net: net && net.available ? net : null, sound: (n) => audio.ui(n),
  snap, want(n) { try { return gallery?.want(n); } catch (e) { console.warn('picture', n, e); } }, arrange(on, saved) { input.arrange(on, saved); }, resetTips() { store.resetTips(); },
  start(c) { launch(c); }, resume() { if (game.sim) { game.paused = false; ui.hide(); ui.hud(true); input.setMode('race'); } }, restart() { launch(cfg); }, next() { api.nextStage ? launch(api.nextStage) : home('campaign'); }, quit() { home(cfg?.kind === 'campaign' ? 'campaign' : 'main'); },
  option(k, v) { store.set(k, v); applyOption(k); }, horn(id) { audio.horn(id); }, spinPrize(canvas, char, kit) { gallery?.turn(canvas, char, kit); }, preview(id, rect) { show = id ? showroom(id) : null; if (show) show.rect = rect; },
};
const ui = new UI(uiRoot, api, splatRoot), game = new Game({ printer, camera, ui, audio, input, store });
// On touch the player holds the gas pedal, unless automatic gas is on.
function selfDrive() { const m = game.me; if (m && m.kind === 'human' && !m.finished) m.autoGas = input.device === 'touch' && store.options.autoGas; }
function applyOption(k) { const o = store.options; if (!k || ['master', 'music', 'sfx'].includes(k)) audio.volumes({ master: o.master, music: o.music, sfx: o.sfx }); if (!k || k === 'quality') quality(); if (k === 'textSize') ui.textSize(o.textSize); if (!k || /touch|lefty|sens|vibration|autoGas/.test(k)) { input.configure({ touchLayout: o.touchLayout, touchScale: o.touchScale, lefty: o.lefty, pedals: !o.autoGas, sens: o.sens, touchAlpha: o.touchAlpha, touchPos: o.touchPos }); input.vibration = o.vibration; selfDrive(); ui._console(); } if (game.cam) game.cam.shake = o.shake; }
applyOption(); ui.textSize(store.options.textSize);
input.onArrange = (pos) => api.option('touchPos', pos);

const frame = () => new Promise((r) => requestAnimationFrame(r));
const breathe = async (k) => { ui.loaded(k); lost3.pulse(); await frame(); }; // one step further on the loading screen
const later = (fn) => requestAnimationFrame(() => setTimeout(fn, 30));
function launch(c, netRace) {
  if (!c) return; cfg = { laps: 3, mode: 'race', track: 'eight', print: 'sunset', char: 'crane', level: 0.55, ...c }; if (c.stage) { const s = c.stage; Object.assign(cfg, { track: s.track, print: s.print, mirror: s.mirror, mode: s.mode, laps: s.laps, level: s.level, rival: s.rival, duel: s.duel, boss: s.boss }); }
  if (cfg.kind === 'quick' || cfg.kind === 'trial') store.saveSetup(cfg); input.rider(cfg.char);
  if (cfg.mode === 'ring') Object.assign(cfg, { track: 'ring', mirror: false }); else if (cfg.track === 'ring') cfg.track = 'eight'; // the ring is its own place, not a road
  state = 'loading'; input.setMode('off'); ui.show('loading', { track: cfg.track, print: cfg.print, mode: cfg.mode, stage: cfg.stage, char: cfg.char }); audio.music('load', { track: cfg.track, print: cfg.print, mode: cfg.mode, boss: cfg.boss }); show = null;
  later(async () => { await shapesReady; /* meshes made before the simplifier is up stay full size, and are kept */ endDemo(); game.stop(); await breathe(0.15); await breathe(0.2); game.start({ ...cfg, skipIntro: qs.has('nointro') }, netRace); await breathe(0.6); await warm(); if (!qs.has('bare')) { await breathe(0.88); await kitPhotos(cfg.char); } ui.loaded(1); ui.hide(); state = 'race'; last = performance.now(); gov.rest(); });
}
function home(screen = 'main', data) { net?.leave?.(); game.stop(); state = 'menu'; input.setMode('menu'); audio.music('title'); startDemo(); ui.hud(false); ui.show(screen, data); }
function pause() { if (state !== 'race' || !game.sim || game.over || game.intro > 0) return; if (!game.net) game.paused = true; input.setMode('menu'); ui.show('pause', { config: cfg, online: !!game.net }); audio.ui('back'); }
// The phone's own back button goes one screen back, or pauses the race. Only from the title does it leave the game.
let kept = !!history.state?.cc; const keep = () => { if (!kept) try { history.pushState({ cc: 1 }, ''); kept = true; } catch { kept = true; } };
addEventListener('pointerup', keep, true); addEventListener('popstate', () => { kept = false; if (ui.screen === 'title') return; if (ui.screen) ui.back(); else pause(); if (ui.screen !== 'title') keep(); });
input.onTilt((st) => {
  if (st !== 'unavailable') return ui.say('No tilt signal from this device yet. Steering stays on Slide until there is one.');
  api.option('touchLayout', 'slider'); if (ui.screen === 'options') ui.render(); ui.say('The Claude app does not pass on phone movement. Open this page in your phone browser to steer by tilting.');
});
input.onHonk(() => game.honk()); input.onPause(pause); input.onDevice(selfDrive); input.onNav((d) => ui.nav(d));
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.suspend(); } else { audio.resume(); last = performance.now(); gov.rest(); dirty = true; } });
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => { audio.unlock(); if (state === 'race' && game.intro > 0 && game.intro < 2.7) game.skip = true; }, { passive: true });
// A fresh tap or key, one second after an offline finish, goes to the results. It counts on release, so the same tap cannot press a button there; a thumb or key still held from the race does nothing.
let endTap = false; const canSkip = () => state === 'race' && game.over && !game.net && game.endT > 1;
addEventListener('pointerdown', () => { endTap = canSkip(); }, { passive: true }); addEventListener('pointerup', () => { if (endTap && canSkip()) game.skipEnd = true; endTap = false; }, { passive: true });
addEventListener('keydown', (e) => { if (!e.repeat && canSkip()) game.skipEnd = true; });
game.onDone = (res, table) => {
  const s = store, stg = cfg.stage; let goals = null, unlocked = null, rank = null, seals = 0; api.nextStage = null;
  if (cfg.kind !== 'online') s.countRace();
  if (cfg.kind === 'quick' && cfg.mode === 'race' && !res.out) seals = s.addSeals(cfg.track, ui.levelIndex(cfg.level), (res.place <= 3 ? 1 : 0) | (res.golds >= 3 ? 2 : 0) | (res.hits <= 5 ? 4 : 0));
  if (cfg.mode === 'trial' && res.time && !res.out) { const g = s.ghost(cfg.track, !!cfg.mirror); if (!g || res.time < g.time) s.saveGhost(cfg.track, !!cfg.mirror, { time: res.time, char: res.char, data: res.rec }); }
  if (cfg.kind !== 'campaign' && !res.out) rank = s.submit({ mode: cfg.mode, track: cfg.track, mirror: !!cfg.mirror, name: s.options.name || 'You', char: res.char, time: res.time, coins: res.coins, rice: res.rice, place: res.place, laps: cfg.laps });
  if (net?.available && cfg.kind !== 'campaign' && !res.out) net.submitScore({ mode: cfg.mode, track: cfg.track, mirror: !!cfg.mirror, name: s.options.name || 'Racer', char: res.char, time: res.time, coins: res.coins, place: res.place, laps: cfg.laps });
  if (stg) { goals = judge(stg, res); unlocked = s.finishStage(stg.id, goals.stars); { const all = CHAPTERS.flatMap((c) => c.stages), n = all[all.findIndex((q) => q.id === stg.id) + 1]; if (n && s.unlocked('stage', n.id)) api.nextStage = { ...cfg, kind: 'campaign', stage: n }; } }
  const won = game.tally ? s.addRace(game.tally.end(res, game.sim, cfg)) : [];
  state = 'results'; input.setMode('menu'); ui.hud(false); ui.show('results', { config: cfg, result: res, table, goals, unlocked, rank, stage: stg, hasNext: !!api.nextStage, online: !!game.net, seals, won });
};
net?.on?.('start', (info) => { const s = info.settings; launch({ kind: 'online', track: s.track, print: s.print, mirror: s.mirror, mode: s.mode, laps: s.laps, seed: info.seed, char: info.grid.find((g) => g.kind === 'human')?.char }, new NetRace(net, info)); });

/* ---------- live backdrop: a real race runs behind the menus ---------- */
function startDemo() {
  if (demo) return; if (!game.w) game.world('eight', false, 'sunset');
  const sim = new Sim({ track: game.track, seed: 9 + Math.floor(Math.random() * 99), laps: 99, racers: ROSTER.slice(0, 6).map((c, i) => ({ char: c.id, kind: 'ai', skill: 0.55 + i * 0.06 })) }); sim.t = -0.05; for (const r of sim.r) r.d += 20;
  demo = { sim, stage: new Stage(sim, game.scene, game.w), acc: 0, cut: 0, shot: -1, t: 0, chase: new ChaseCam(camera), f: 0 }; game.markCarts(demo.stage);
}
function endDemo() { demo?.stage.dispose(); demo = null; if (show) { game.scene.remove(show.g); show = null; } showG && game.scene?.remove(showG); showG = null; camera.clearViewOffset(); }
let showG = null; const models = {};
// A lacquer turntable on the road, so the camera can stay between the stands while the cart turns.
let table = null; function turntable() {
  if (table) return table; table = new THREE.Group(); const P = (pts) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 72), M = (c, o) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12, ...o });
  const red = new THREE.Mesh(P([[5.05, 0], [5.3, 0.1], [5.3, 0.42], [5.16, 0.55]]), M(0xc92418)), top = new THREE.Mesh(P([[0, 0.5], [4.72, 0.5]].reverse()), M(0x241a4a)), gold = M(0xffc860, { metalness: 0.75, roughness: 0.24, clearcoat: 0.4 }), rim = new THREE.Mesh(P([[5.17, 0.54], [5.05, 0.64], [4.82, 0.64], [4.7, 0.5]]), gold), foot = new THREE.Mesh(P([[5.5, 0], [5.46, 0.13], [5.28, 0.16]]), gold);
  for (const m of [red, top, rim, foot]) { m.castShadow = m === red; m.receiveShadow = true; table.add(m); } table.scale.set(0.93, 1, 0.93); return table;
}
function showroom(id) {
  if (!game.scene) return null; if (showG) game.scene.remove(showG); const g = new THREE.Group(), m = (models[id] ||= new RacerModel(byId(id))); m.wear(store.kit); syncFade(m); m.root.position.set(0, 0.52, 0); g.add(m.root, turntable()); const o = game.track.at(24, 0, 0, {}); g.position.set(o.x, o.y, o.z); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(o.rx, o.ry, o.rz), new THREE.Vector3(o.ux, o.uy, o.uz), new THREE.Vector3(-o.tx, -o.ty, -o.tz))); game.scene.add(g); showG = g; return { g, m, t: 0, spin: show?.spin ?? -0.75, o, q: g.quaternion.clone(), y: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0) };
}
const poseIdle = { v: 34, steer: 0, slipA: 0, psi: 0, scale: 1, spin: 0, confuse: 0, turbo: 0, trick: 0, vh: 0, air: false, drift: 0 };
function backdrop(dt) {
  if (!demo) return; const D = demo; D.t += dt;
  if (show) {
    show.t += dt; show.spin += dt * 0.4; const { m, o } = show; m.root.matrixAutoUpdate = true; m.update(D.t, dt, { ...poseIdle, steer: Math.sin(D.t * 0.8) * 0.5 }); D.stage.root.visible = false; const W = innerWidth, H = innerHeight, rc = show.rect || { x: 0, y: 0, w: W * 0.55, h: H }; camera.setViewOffset(W, H, W / 2 - rc.x - rc.w / 2, H / 2 - rc.y - rc.h / 2, W, H);
    show.g.quaternion.copy(show.q).multiply(show.y.setFromAxisAngle(show.up, show.spin)); const R = clamp((8.4 * H) / (0.768 * rc.w), 11.4, 25), e = game.track.at(24 + R, Math.sin(D.t * 0.13) * 3, 0, show.e ||= {}); camera.position.set(e.x, o.y + 4 + R * 0.05, e.z); camera.up.set(0, 1, 0); camera.lookAt(o.x, o.y + 2.2, o.z); if (camera.fov !== 42) { camera.fov = 42; camera.updateProjectionMatrix(); } U.uTime.value += 0; return;
  }
  // The title holds a chase shot and drops it below the logo, so one whole cart shows.
  const title = state === 'title' && (ui.screen?.name || ui.screen || 'title') === 'title'; if (title) { D.shot = 2; D.cut = 6.5; D.side ||= 1; D.f = D.sim.order?.[0]?.i ?? D.f; const W = innerWidth, H = innerHeight; camera.setViewOffset(W, H, 0, -H * 0.17, W, H); } else if (camera.aspect < 0.85) { const W = innerWidth, H = innerHeight; D.shot = 2; camera.setViewOffset(W, H, 0, H * 0.13, W, H); } else if (camera.view?.enabled) camera.clearViewOffset(); if (showG) { game.scene.remove(showG); showG = null; } D.stage.root.visible = true;
  D.acc += Math.min(dt, 0.05); const evs = D.evs ||= []; evs.length = 0; while (D.acc >= DT) { for (const r of D.sim.r) { r.pd = r.d; r.px = r.x; r.ph = r.h; } D.sim.step(); D.acc -= DT; for (let i = 0; i < D.sim.events.length; i++) evs.push(D.sim.events[i]); D.sim.events.length = 0; }
  D.cut -= dt; if (D.cut <= 0) { D.shot = (D.shot + 1) % 5; D.cut = 6.5; D.f = D.sim.order?.[Math.floor(Math.random() * 3)]?.i || 0; D.chase.init = false; D.a = Math.random() * TAU; const r = D.sim.r[D.f]; D.ps = r.d + r.v * 2.6; D.side = Math.random() < 0.5 ? -1 : 1; }
  const F = D.stage.racers[D.f]; const own = D.sim.events; D.sim.events = evs; D.stage.update(dt, D.acc / DT, F.r); D.sim.events = own; own.length = 0; game.fades(D.stage); const p = F.pos; if (!p) return; const T = game.track;
  if (D.shot % 5 === 0 || D.shot % 5 === 3) D.chase.update(T, F, dt, D.t, camera.aspect < 0.9);
  else { let fov = 46; if (D.shot % 5 === 1) { const o = T.at(D.ps, D.side * (T.val('w', D.ps) + 1.6), 1.6, {}); camera.position.set(o.x, o.y, o.z); fov = 40; } else if (D.shot % 5 === 2) { const o = T.at(F.rd + (title ? 13 : 9), F.rx + D.side * (title ? 6.5 : 5), F.rh + (title ? 2.4 : 1.7), {}); camera.position.set(o.x, o.y, o.z); fov = 55; } else { D.a += dt * 0.22; camera.position.set(p.x + Math.cos(D.a) * 21, p.y + 11, p.z + Math.sin(D.a) * 21); } camera.up.set(0, 1, 0); if (D.shot % 5 === 2) { const u = T.at(F.rd, 0, 0, {}); camera.up.set(u.ux, u.uy, u.uz); } camera.lookAt(p.x, p.y + 1.6, p.z); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } }
}

/* ---------- loop ---------- */
let last = performance.now(); const sv = new THREE.Vector3(); let shTick = 0;
function draw() { if (!game.scene) return; if (game.sim) game.shadowAt(sv); else if (demo) { const p = show ? show.o : demo.stage.racers[demo.f].pos; if (p) sv.set(p.x, p.y, p.z); } game.w?.lod(camera.position, camera); renderer.info.reset(); printer.shadows(game.scene, sv, Q.shadow); printer.render(game.scene, camera); }
// A soft still of what the camera sees, for behind the menus: shrunk to a few dozen pixels, then drawn up again in steps.
function snap() {
  if (!game.scene || lost) return null; draw(); const pot = (w, h, src) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); return c; };
  const k = canvas.height / canvas.width, at = (w) => [w, Math.max(2, Math.round(w * k))]; let c = canvas; for (const w of [480, 160, 54, 108, 240]) c = pot(...at(w), c); return c.toDataURL('image/jpeg', 0.85);
}
// Compiles every shader in the scene, hidden ones and the see-through cart included, without blocking where the browser can.
const warm = () => warmUp({ renderer, printer, camera, game, stage: game.stage || demo?.stage, frame, draw, bare: qs.has('bare') });
function tick(now) { requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, 0.1); if (lost) return; if (dirty) { dirty = false; resize(); } govern(raw); photo(now); U.uTime.value += game.paused ? 0 : dt; if (window.CC?.hold) return; step(dt); }
function step(dt) { if (state === 'loading') return; if (game.sim) game.frame(dt); else { if (!ui.opaque) backdrop(dt); audio.update(dt, { speed: 0, char: 'crane' }); if (ui.opaque) return; } draw(); }
// Pictures for the menus: the real models, photographed one by one while a menu is open. The race never waits for them, and they wait for the race.
let photos = null;
async function openStudio() {
  try {
    gallery = new Gallery(renderer, level === 'low' ? 0 : 1); gallery.onpic = (n, u) => { ui.picture(n, u); input.picture(n, u); }; gallery.st = new Studio(renderer);
    await breathe(0.08); await gallery.want('wheel'); await breathe(0.2); const st = gallery.st, por = innerWidth < innerHeight, dpr = Math.min(devicePixelRatio, 2), ten = (v) => Math.round(v / 20) * 20;
    ui.picture('logo', await st.url(shootLogo(st, { w: ten(clamp((por ? 0.7 : 0.26) * innerWidth * dpr, 380, 760)) }))); await frame();
    const L = shootParts(st, { w: ten(clamp((por ? 0.86 : 0.42) * innerWidth * dpr, 440, 1000)) }); ui.logo = await Promise.all(L.parts.map(async (q) => ({ ...q, pic: 0, url: await st.url(q.pic) })));
    { const l = document.createElement('link'); l.rel = 'icon'; l.href = await st.url(shootEmblem(st, { w: 64 })); document.head.append(l); }
    photos = gallery.work(); for (let i = 0; i < 6; i++) { photos.next(); await frame(); }
  } catch (e) { console.warn('pictures', e); photos = null; }
}
// What the race display shows is made behind the loading screen when somebody starts before the menus got to it.
async function kitPhotos(char) { for (const n of ['skill:' + char, ...ROSTER.map((r) => 'face:' + r.id), ...['none', ...Object.keys(GIFTS)].map((g) => 'gift:' + g)]) if (gallery && !gallery.get(n)) { await api.want(n); await frame(); } }
function photo(now) { if (!photos || state === 'race' || state === 'loading' || lost || now - (photo.t || 0) < 110) return; photo.t = now; try { if (photos.next().done) { photos = null; gallery.done = true; } } catch (e) { console.warn('pictures', e); photos = null; } }
ui.show('loading', { boot: true });
// one job per frame, so the loading screen stays alive
if (qs.has('bare')) later(async () => { await shapesReady; quality(); state = 'title'; requestAnimationFrame((n) => { last = n; tick(n); }); window.CC.ready = true; }); // for tests: no pictures and no title world, straight to a race
else later(async () => { await shapesReady; quality(); await openStudio(); await breathe(0.55); later(async () => { game.world('eight', false, 'sunset'); await breathe(0.72); later(async () => { startDemo(); await breathe(0.82); await warm(); ui.loaded(1); state = 'title'; input.setMode('menu'); audio.music('title'); ui.show('title'); requestAnimationFrame((n) => { last = n; tick(n); }); window.CC.ready = true; { const c = (qs.get('room') || '').toUpperCase(); if (api.site && api.net && /^[A-Z]{4}$/.test(c)) { history.replaceState(null, '', location.pathname); ui.knock(c); } } }); }); });
window.CC = { roads: LAYOUTS, get gallery() { return gallery; }, spin(a) { if (show) show.spin = a; }, game, store, ui, input, audio, renderer, printer, camera, api, launch, home, step, draw, get state() { return state; }, get fps() { return 1 / gov.avg; }, get demo() { return demo; }, get q() { return { ...Q, level, step: gov.step }; }, gov, makeGovernor, startLevel };
