// One race on screen: fixed 120 Hz simulation, interpolated picture, camera, HUD feed, statistics, ghost.
import { RoadCues } from './roadcues.js';
import * as THREE from 'three';
import { Track } from './track.js';
import { Sim, DT, DRIFT, SPEED, KNOCK_EVERY, RULE_EVERY, COIN_TIME, ROCKET_WINDOW } from './sim.js';
import { ROSTER, RULES, GIFTS, byId, fieldFor } from './roster.js';
import { buildWorld } from './world.js';
import { Stage, ChaseCam } from './stage.js';
import { ArenaCam, ringSay, ringHud } from './ring-view.js';
import { TwistView, twistSay } from './look/twists-view.js';
import { RacerModel } from './beasts.js';
import { Tally } from './prizes.js';
import { U, syncFade } from './print.js';
import { stageRacers } from './campaign.js';
import * as S2 from './skills2.js';
import { shout } from './story/index.js';
import { cue, tally, COUNTS } from './story/cues.js';
import { ConquerHud } from './conquer-hud.js';
import { BOSSES, verdict } from './boss.js';
import { bossShow, INTRO as BOSS_INTRO } from './look/bosses.js';
import { clamp, damp, lerp, mod, TAU } from './core.js';

const LINES = { sling: ['Slingshot', 'gold'], rocketstart: ['Rocket start', 'gold'], stall: ['Too early', 'bad'], strike: ['Strike', 'gold'], ready: null, rescue: ['Cloud taxi', 'info'], drum: ['Boing', 'pink'], umbrella: ['Up and away', 'pink'], tube: ['Swallowed', 'gold'] };
const NONE = [], BEEP = { type: 'beep' };
// Which prompt wins when two are due at once, and the touch button each one points at.
const TIPS = ['rocket', 'steer', 'drift', 'shove', 'gift', 'skill', 'swerve', 'boost'], PULSE = { gas: 'gas', rocket: 'gas', drift: 'drift', shove: 'drift', boost: 'boost', gift: 'gift', skill: 'ability' };
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const FORKS = { mud: 'mud, hold BOOST', leap: 'big jump', market: 'fish market', high: 'rooftops', water: 'water cave' };
const BY = { blast: 'Lantern', bell: 'Bell', daruma: 'Daruma', frog: 'Frog', rice: 'Lucky cat', whirl: 'Whirlpool', slick: 'Radish', sumo: 'Sumo', toast: 'Fire', parcel: 'Parcel' };
const HITS = { haunt: 'Haunted', stomp: 'Stomped', sweep: 'Swept away', toast: 'Toasted', grab: 'Caught', ball: 'Bonk', frog: 'Squashed', blast: 'Kaboom', wave: 'Washed out', bell: 'Rung like a bell', gong: 'Gonged', daruma: 'Flattened', breath: 'Toasted', ram: 'Horned', mochi: 'Stuck in mochi', rice: 'Rice to the face', whirl: 'Dizzy whirl', confuse: 'Confused', slick: 'Slipped', sumo: 'Belly bump', parcel: 'Special delivery' };

Object.assign(HITS, S2.HITS);

export class Game {
  constructor({ printer, camera, ui, audio, input, store }) { Object.assign(this, { printer, camera, ui, audio, input, store }); this.cam = new ChaseCam(camera); this.scene = null; this.acc = 0; this.cache = {}; this.t = 0; this.evs = [];
    this.v = new THREE.Vector3(); this.gm = new THREE.Matrix4(); this.gv = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; this.o = {}; this.a1 = {}; this.a2 = {};
    this.h = { marks: DRIFT, racers: [] }; this.near = { char: '', gap: 0, pan: 0 }; this.seen = new Set(); this.rule = {}; this.touch = {}; this.au = {}; this.gp = { steer: 0, psi: 0, scale: 1, spin: 0, confuse: 0, turbo: 0, trick: 0, vh: 0, air: false }; }
  // Worlds are reused between races on the same course.
  world(track, mirror, print) {
    const q = this.printer.level, key = track + mirror + print + q; if (this.wKey === key) return; this.stage?.dispose(); this.stage = null; if (this.w) { this.scene.remove(this.w.root); this.w.dispose(); }
    this.track = new Track(track, mirror); this.track._t = {}; /* scratch frame, so at() makes no garbage */ this.w = buildWorld(this.track, print, q === 'low' ? 0.45 : q === 'mid' ? 0.7 : 1); this.scene = new THREE.Scene(); this.scene.add(this.w.root); this.wKey = key;
    // the course never moves: work its matrices out once
    this.scene.matrixAutoUpdate = false; this.scene.matrixWorldAutoUpdate = false; this.w.root.updateMatrixWorld(true); this.w.root.traverse((m) => { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; });
    const f = this.track.f, pts = []; for (let i = 0; i < this.track.N; i += 14) pts.push([f.px[i], f.pz[i]]); const lanes = this.track.branches.map((b) => { const q = []; for (let i = b.s0; i <= b.s1; i += 8) q.push([b.f.px[i], b.f.pz[i]]); return { a: b.s0 / this.track.N, b: b.s1 / this.track.N, pts: q }; }); this.ui.setTrack({ points: pts, lanes, start: 0, name: this.track.name, jp: this.track.def.jp });
  }
  start(cfg, net) {
    this.honkT = 0;
    this.cfg = cfg; this.net = net || null; this.world(cfg.track, !!cfg.mirror, cfg.print); this.stage?.dispose(); const touch = this.input.device === 'touch', o = this.store.options, mode = cfg.mode;
    let defs; if (net) defs = net.racers(); else {
      const seed = (this.fieldSeed = cfg.seed ?? Math.floor(Math.random() * 1e6) + 1), others = fieldFor({ char: cfg.char, rival: cfg.rival, seed, races: this.store.races || 0, open: ROSTER.filter((c) => c.extra && this.store.unlocked?.('driver', c.id)).map((c) => c.id) }).map(byId), lv = cfg.level ?? 0.55;
      defs = mode === 'trial' ? [] : (cfg.duel ? others.slice(-1) : others).map((c, i, a) => ({ char: c.id, kind: 'ai', skill: clamp(lv + (i - (a.length - 1)) * 0.05 + (c.id === cfg.rival && !cfg.duel ? 0.08 : 0), 0.08, 1) }));
      defs.push({ char: cfg.char, kind: 'human', name: o.name || undefined }); if (cfg.stage) defs = stageRacers(cfg.stage, cfg.char, { name: o.name || undefined });
    }
    for (const d of defs) if (d.kind === 'human') { d.autoGas = touch && o.autoGas; d.assist = o.assist; const k = this.store.kit; d.bumper ??= k?.bumper; d.paint ??= k?.paint; d.horn ??= k?.horn; }
    this.sim = new Sim({ track: this.track, racers: defs, mode, first: !!cfg.stage?.first || (!net && cfg.kind !== 'campaign' && !this.store.races), laps: cfg.laps || 3, seed: cfg.seed ?? (net ? undefined : this.fieldSeed) ?? Math.floor(Math.random() * 1e6) + 1, level: cfg.level, slack: cfg.stage?.slack, twists: cfg.twists, twist: cfg.stage?.twist, density: net || cfg.kind === 'quick' || cfg.kind === 'trial' ? ((cfg.level ?? 1) <= 0.25 && !net ? 0 : 2) : cfg.stage?.id === 'w1' || (cfg.level ?? 1) <= 0.25 && !['w2', 'w3'].includes(cfg.stage?.id) ? 0 : ['w2', 'w3'].includes(cfg.stage?.id) ? 1 : 2 });
    if (net) net.attach(this.sim); this.defs = defs; this.bosses = this.sim.r.filter((r, i) => defs[i]?.boss);
    this.me = this.sim.human() || this.sim.r[this.sim.r.length - 1]; this.stage = new Stage(this.sim, this.scene, this.w); this.markCarts(this.stage); this.stage.onBoom = () => this.audio.event({ type: 'skyboom' }, false, 60); this.me2 = this.stage.racers[this.me.i]; this.me2.m.wear?.(this.store.kit); this.tally = new Tally(); this.honking = false; this.boss = bossShow(this); this.tv = this.sim.tw?.parcel || this.sim.tw?.fate || net ? new TwistView(this.stage, this.track, this.camera) : null;
    this.cam = this.sim.bout ? new ArenaCam(this.camera, this.sim, this.stage) : new ChaseCam(this.camera); this.cam.shake = o.shake; if (touch && !o.autoGas) this.cam.low = 0.3; /* upright, the cart stays above the pedals */ this.acc = 0; this.paused = false; this.over = false; this.endT = 0; this.stats = { golds: 0, turbos: 0, gifts: 0, overcooked: 0, falls: 0, hits: 0, chain: 0, chains: 0, pinballs: 0, near: 0, gotBy: {}, ...COUNTS }; this.hitF = 0; this.confF = 0; this.rec = []; this.intro = cfg.skipIntro || net ? 0 : 3.2 + (this.boss ? BOSS_INTRO : 0); this.ruleT = 0; this.finalSaid = false; this.input.setMode('race'); this.skipEnd = false; this.tip = null; this.tipT = 0; this.seen.clear(); this.held = 0; this.gapT = 0; this.h.gapText = ''; this.easy = !net && (this.store.races ?? 9) < 2;
    const L = this.sim.L; this.split = this.track.branches.reduce((b, q) => (!b || mod(q.s0, L) < mod(b.s0, L) ? q : b), null);
    this.ghost = null; if (mode === 'trial') { const g = this.store.ghost?.(cfg.track, !!cfg.mirror); if (g?.data) { const m = new RacerModel(ROSTER.find((c) => c.id === g.char) || ROSTER[0]); m.root.matrixAutoUpdate = false; m.root.userData.racer = true; m.moves.quiet = true; this.scene.add(m.root); this.ghost = { m, d: g.data, time: g.time }; } }
    this.road = new RoadCues(); this.warns = []; this.warnPool = []; this.beepT = 0; this.sayT = 0; this.passT = 0; this.forkKey = ''; this.margin = null;
    this.cq?.dispose(); this.cq = new ConquerHud(this);
    this.music('race'); this.ui.hud(!!net || !this.intro); this.waitT = 0;
  }
  music(name) { this.audio.music(name, { track: this.cfg.track, print: this.cfg.print, mode: this.cfg.mode, boss: this.cfg.boss }); }
  markCarts(stage) { for (const R of stage.racers) R.m.root.userData.racer = true; }
  fades(stage) { for (const R of stage.racers) syncFade(R.m); }
  stop() { this.setTip(null); this.net?.detach(); this.net = null; if (this.me) this.stage?.aimLine?.(this.me, null); if (this.ghost) { this.scene.remove(this.ghost.m.root); this.ghost = null; } this.cq?.dispose(); this.cq = null; this.boss?.dispose(); this.boss = null; this.stage?.dispose(); this.stage = null; this.sim = null; this.honkT = 0; this.ui.hud(false); this.printer.u.uSpeed.value = this.printer.u.uConf.value = this.printer.u.uHit.value = 0; }
  frame(dt) {
    const { sim } = this; if (!sim) return; this.t += dt;
    if (this.intro > 0) { const h = this.takeHonk(); if (h) { this.audio.event(h, true, 0, 0); this.tally.see(h, sim, this.me); } this.introCam(dt); return; }
    if (!this.paused) {
      const I = this.input.sample(); if (!this.me.finished && !this.me.bot) { const N = this.me.in, H = this.latch ||= { gift: false, ability: false, aim: 0 }; Object.assign(N, I); /* a press waits until a step of the race has seen it */ if (I.gift && !H.gift) { H.gift = true; H.aim = I.aim; } if (I.ability) H.ability = true; if (I.drift) H.drift = true; if (H.drift) N.drift = true; /* a quick tap too */ if (H.gift) { N.gift = true; N.aim = H.aim; } if (H.ability) N.ability = true; } const t0 = sim.t; this.acc += Math.min(dt, 0.1) * (this.net ? 1 : this.stage.timeScale?.() ?? 1); const evs = this.evs; evs.length = 0; let n = 0; const net = this.net, due = net ? net.steps() : 0;
      if (net) { this.acc = 1; if (net.waiting && (this.waitT -= dt) <= 0) { this.waitT = 2.4; this.ui.toast('Waiting for the others', { kind: 'info' }); } }
      while (net ? n++ < due : this.acc >= DT && n++ < 14) { for (const r of sim.r) { r.pd = r.d; r.px = r.x; r.ph = r.h; } this.net?.beforeStep(); if (this.easy && sim.phase === 'countdown' && -this.me.gasAt > ROCKET_WINDOW) this.me.gasAt = null; /* no stall in the first two races */ sim.step(); this.net?.afterStep(); this.acc -= DT; for (let i = 0; i < sim.events.length; i++) evs.push(sim.events[i]); sim.events.length = 0; if (this.cfg.mode === 'trial' && sim.tick % 12 === 0 && sim.t > 0 && !this.me.finished) this.rec.push(this.me.d, this.me.x, this.me.h, this.me.psi + this.me.slipA); }
      if (sim.t !== t0 && this.latch) this.latch.gift = this.latch.ability = this.latch.drift = false;
      if (net) this.acc = net.alpha * DT; else if (n > 14) this.acc = 0; const hk = this.takeHonk(); if (hk) evs.push(hk); this.handle(evs); this.coach(dt); this.cues(dt); for (const e of this.road.tick(sim, this.me)) this.audio.event(e, true, 0);
    }
    const a = clamp(this.acc / DT, 0, 1), d = this.paused ? 0 : dt, own = sim.events; sim.events = this.paused ? NONE : this.evs; this.stage.update(d, a, this.me); this.boss?.update(d, this.me); sim.events = own; own.length = 0; this.evs.length = 0; this.tv?.update(sim, this.t); this.fades(this.stage);
    this.ghostStep(d); const asp = this.camera.aspect; const F = this.me2; if (this.over && this.endT > 1.5) this.orbit(d); else this.cam.update(this.track, F, d, this.t, asp < 0.9);
    this.post(d); this.hud(d); this.audio.update(d, this.audioState());
    if (sim.phase === 'done' || this.me.finished || this.me.out) { this.endT += d; if (!this.over) { this.over = true; this.input.setMode('off'); this.audio.music('results'); } if ((this.endT > 4.2 || this.skipEnd) && !this.reported && (!this.net || this.net.final || this.endT > 75)) { this.reported = true; this.onDone?.(this.result(), this.net ? this.net.results() : sim.results()); } else if (this.net && !this.net.final && !this.reported && this.endT > 4.2 && (this.waitT -= dt) <= 0) { this.waitT = 4; this.ui.toast('Waiting for the last carts', { kind: 'info' }); } } else this.reported = false;
  }
  // The horn: asked for by a key, a button or two taps, sounded on the next frame.
  honk() { if (!this.sim || this.paused || this.over || this.t < this.honkT) return; this.honkT = this.t + 0.45; this.honking = true; }
  takeHonk() { if (!this.honking) return null; this.honking = false; return { type: 'honk', r: this.me, horn: this.store.kit.horn, t: this.sim.t }; }
  introCam(dt) {
    this.intro -= dt; if (this.boss && this.intro > 3.2 && !this.skip) { this.boss.intro(dt); for (const r of this.sim.r) { r.pd = r.d; r.px = r.x; r.ph = r.h; } this.stage.update(dt, 1, this.me); this.boss.update(dt, this.me); this.fades(this.stage); this.audio.update(dt, this.audioState()); return; } const k = 1 - this.intro / 3.2, tr = this.track, a = this.a1; const s = lerp(150, -4, k * k * (3 - 2 * k)); tr.at(s, 7 * Math.cos(k * 3), 13 - k * 7, a); const b = tr.at(s - 30 + k * 28, 0, 2, this.a2); this.camera.position.set(a.x, a.y, a.z); this.camera.up.set(0, 1, 0); this.camera.lookAt(b.x, b.y, b.z); if (this.camera.fov !== 62) { this.camera.fov = 62; this.camera.updateProjectionMatrix(); }
    this.sim.moveHazards(this.sim.t); for (const r of this.sim.r) { r.pd = r.d; r.px = r.x; r.ph = r.h; } this.stage.update(dt, 1, this.me); this.boss?.update(dt, this.me); this.fades(this.stage); this.audio.update(dt, this.audioState()); if (this.intro <= 0 || this.skip) { this.intro = 0; this.skip = false; this.ui.hud(true); }
  }
  // The first race coach: one prompt at a time, until it is done or six seconds pass.
  setTip(id, text) { if (!id && !this.tip) return; this.tip = id; this.tipT = 0; this.ui.coach?.(id ? text : null); this.input.pulse?.(!id ? null : id === 'rocket' && this.me.autoGas ? 'boost' : PULSE[id] || null); }
  learn(id) { this.store.tipDone?.(id); if (this.tip === id) this.setTip(null); }
  coach(dt) {
    const { sim, me: r } = this, t = sim.t; this.idle = this.input.device === 'touch' && !r.autoGas && t > 0 && !r.in.gas && !r.in.brake && r.v < 14 && !r.finished && !r.out ? (this.idle || 0) + dt : 0;
    if (this.idle > 1.2 && this.tip !== 'gas') this.setTip('gas', 'Hold GAS to drive'); else if (this.tip === 'gas') { if (!this.idle) this.setTip(null); return; }
    if (!this.store.tipDue || r.finished || r.out) return this.setTip(null);
    this.held = t > 0 && Math.abs(r.in.steer) > 0.5 ? this.held + dt : 0; if (this.held > 0.5) this.learn('steer');
    this.boosted = r.boosting ? (this.boosted || 0) + dt : 0; if (this.boosted > 0.6) this.learn('boost');
    if (this.tip) { this.tipT += dt; const gone = this.tipT > 5 || (this.tip === 'rocket' && t >= 0) || (this.tip === 'gift' && !r.gift) || (this.tip === 'swerve' && r.draft < 0.3); if (gone) this.setTip(null); else return; }
    for (const id of TIPS) {
      if (this.seen.has(id) || !this.store.tipDue(id)) continue; const text = this.tipText(id); if (!text) continue;
      this.seen.add(id); this.store.tipShown(id); this.setTip(id, text); return;
    }
  }
  tipText(id) {
    const { sim, me: r, track: T } = this, t = sim.t, touch = this.input.device === 'touch';
    if (id === 'rocket') return t > -3 && t < -0.2 && (touch ? (r.autoGas ? 'Press BOOST just before GO' : 'Press GAS just before GO') : 'Press Up just before GO');
    if (t < 0.6) return null;
    switch (id) {
      case 'steer': return touch ? (r.autoGas ? 'Slide to steer. The cart drives itself' : 'Hold GAS to drive and slide to steer') : 'Steer with Left and Right';
      case 'drift': return Math.abs(T.val('k', r.d + 40, r.x) || 0) * 61 > 1.2 && (touch ? 'Hold DRIFT in bends. Let go on pink or gold' : 'Hold Drift in bends. Let go on pink or gold');
      case 'shove': return t > 6 && r.v > 25 && !r.air && !r.drift && r.shoveCool <= 0 && sim.r.some((o) => o !== r && !o.out && Math.abs(o.d - r.d) < 7 && Math.abs(o.x - r.x) < 8) && (touch ? 'Tap DRIFT to shove' : 'Tap Drift to shove');
      case 'gift': { const g = !(r.giftRoll > 0) && GIFTS[r.gift]; return g && (touch ? 'Slide up or down on GIFT to aim' : 'Hold Up or Down with E to aim'); }
      case 'skill': return r.ki >= 2 && (touch ? 'SKILL is ready' : 'Your skill is ready');
      case 'swerve': return r.draft >= 1 && 'Swerve out';
      case 'boost': return t > 4 && r.ki >= 1 && Math.abs(T.val('k', r.d + 20, r.x) || 0) * 61 < 0.3 && Math.abs(T.val('k', r.d + 90, r.x) || 0) * 61 < 0.3 && (touch ? 'Hold BOOST to burn KI. Drifts and coins refill it' : 'Hold Boost to burn KI. Drifts and coins refill it');
    }
    return null;
  }
  orbit(dt) { this.orb = (this.orb || 0) + dt * 0.35; const p = this.me2.pos, R = 10; if (!p) return; const u = this.me2.up; this.camera.position.lerp(this.v.set(p.x + Math.cos(this.orb + 1) * R, p.y + 4, p.z + Math.sin(this.orb + 1) * R), 1 - Math.exp(-3 * dt)); this.camera.up.set(0, 1, 0); this.camera.lookAt(p.x, p.y + 1.8, p.z); }
  ghostStep(dt) { const g = this.ghost; if (!g) return; const i = Math.max(0, this.sim.t) * 10, n = g.d.length / 4 - 2, k = Math.min(Math.floor(i), n); g.m.root.visible = this.sim.t > 0 && k < n; if (!g.m.root.visible) return; const f = Math.min(1, i - k), d = g.d, j = k * 4, o = this.track.at(lerp(d[j], d[j + 4], f), Math.abs(d[j + 5] - d[j + 1]) > 500 ? d[j + 5] : lerp(d[j + 1], d[j + 5], f), lerp(d[j + 2], d[j + 6], f), this.o), [x, y, z] = this.gv, M = this.gm.makeBasis(x.set(o.rx, o.ry, o.rz), y.set(o.ux, o.uy, o.uz), z.set(-o.tx, -o.ty, -o.tz)); M.setPosition(o.x, o.y, o.z); g.m.root.matrix.copy(M); g.m.root.matrixWorldNeedsUpdate = true; const P = this.gp; P.v = 60; P.slipA = lerp(d[j + 3], d[j + 7], f); g.m.update(this.t, dt, P); g.m.fade.value = 0.38; g.m.tint.set(1, 0.95, 0.8, 0.55); syncFade(g.m); }
  post(dt) {
    const r = this.me, u = this.printer.u; if (this.stage.impactFrame) return this.stage.impactFrame(dt, this);
    this.sp = damp(this.sp || 0, this.paused ? 0 : r.turbo > 0 ? 1 : r.boosting ? 0.55 : 0, 6, dt); u.uSpeed.value = this.sp; this.hitF = Math.max(0, this.hitF - dt * 3.4); u.uHit.value = this.hitF * 0.6; this.confF = damp(this.confF, r.confuse > 0 ? 1 : 0, 5, dt); u.uConf.value = this.confF * this.store.options.shake;
  }
  audioState() { const r = this.me, a = this.au; a.speed = this.sim.phase === 'countdown' ? (r.rev || 0) * 20 : r.v; a.boosting = r.boosting; a.turbo = r.turbo > 0; a.drift = !!r.drift; a.charge = r.charge; a.air = r.air; a.flood = this.track.val('flood', r.d, r.x) > 0.3 && !r.air; a.ki = r.ki || 0; a.confuse = r.confuse > 0; a.paused = this.paused; a.char = r.char.id;
    let best = null, gap = 14; for (const q of this.sim.r) { const d = q.d - r.d; if (q !== r && !q.out && Math.abs(d) < Math.abs(gap) && Math.round(q.x / 1000) === Math.round(r.x / 1000)) { best = q; gap = d; } }
    if (best) { const n = this.near; n.char = best.char.id; n.gap = gap; n.pan = this.pan(best); a.rival = n; } else a.rival = null; return a; }
  pan(q) { const me = this.me; return q && Math.round(q.x / 1000) === Math.round(me.x / 1000) ? clamp((q.x - me.x) / 10, -0.7, 0.7) : 0; }
  // Own shakes and buzzes, only while the stage has none of its own.
  kick(k) { if (!this.stage.impact) this.cam.kick(k); }
  buzz(s, ms, pri) { if (!this.stage.impact) this.input.rumble(s, ms, pri); }
  handle(evs) {
    const me = this.me, S = this.stats, ui = this.ui, L = this.sim.L; this.boss?.events(evs, me);
    for (const e of evs) {
      this.tally?.see(e, this.sim, me); const mine = e.r === me, s = e.type === 'cloud' ? e.r.cloudD : e.r ? e.r.d : e.s; /* a cloud is heard where it rains */ const dist = mine ? 0 : s == null ? 0 : Math.abs(mod(s - me.d + L / 2, L) - L / 2); this.audio.event(e, mine, dist, this.pan(e.r)); this.stage.impact?.(e, mine, dist, this);
      if (e.type === 'count') ui.count(e.n); if (e.type === 'go') ui.count('GO');
      if (e.type === 'rule') { this.kick(0.4); if (this.cfg.stage?.id === 'last') { const line = shout('narrator', e.rule, this.sayN = (this.sayN || 1) + 1); if (line) { this.sayT = this.t + 4; ui.voice?.('narrator', line); } } } // the centre card says which rule; in the last race the narrator tells it
      if (e.type === 'out' && !mine) ui.toast(e.r.name + ' is out', { kind: 'info' });
      if (e.type === 'explode' && dist < 26) this.kick(0.65 * (1 - dist / 26));
      if (this.boss) { const t = this.boss.text(e); if (t) ui.toast(t, { kind: 'bad', pri: 4, who: e.r.giant }); if (e.type === 'bossangry') ui.toast(BOSSES[e.r.giant].name + ' is cross now', { kind: 'bad', pri: 3, who: e.r.giant }); if (e.type === 'mask' && e.by === me.i) this.word(e.n ? 'Mask off!' : 'Bare faced!', 'gold'); }
      this.drama(e, mine); this.bumps(e, mine); this.cq?.event(e, mine); const G = this.G ||= { cart: (q) => this.cart(q) }; G.me = me; G.stage = this.cfg.stage; G.boss = this.sim.bosses?.[0] || null; tally(S, e, G); G.n = S.bumps; const said = cue(e, G); if (said) this.say(...said);
      if (this.sim.bout) ringSay(this, e, me); else if (this.sim.tw) twistSay(this, e, me);
      if (!mine) continue; const T = LINES[e.type]; if (T) ui.toast(T[0], { kind: T[1] });
      switch (e.type) {
        case 'turbo': S.turbos++; this.kick(0.16); this.buzz(0.35, 120, 1); break; case 'driftgold': case 'driftpink': { const gold = e.type === 'driftgold', n = e.chain || 1; if (gold) S.golds++; S.chain = Math.max(S.chain, n); this.learn('drift'); this.word((gold ? 'GOLD' : 'PINK') + (n > 1 ? ' x' + Math.min(3, n) : ''), gold ? 'gold' : 'pink'); this.input.accept?.('drift'); break; }
        case 'driftfail': if (e.over) S.overcooked++; this.word(e.over ? 'Overcooked' : 'Too soon', e.over ? 'bad' : ''); break; case 'near': S.near++; this.word('Close!', 'gold'); break; case 'catch': this.word('Nice catch', 'gold'); break; case 'over': this.word('Over ' + (e.what ? e.what[0].toUpperCase() + e.what.slice(1) : 'it') + '!', 'gold'); break; case 'drifttick': this.buzz(1, 10, 1); break;
        case 'deny': this.input.deny?.(e.what === 'skill' ? 'ability' : e.what || this.input.lastPress || 'gift'); break; case 'boost': this.input.accept?.('boost'); break;
        case 'ki': if (e.n >= 0.1) ui.kiPop?.(); break; case 'sling': this.learn('swerve'); break; case 'rocketstart': this.learn('rocket'); break; case 'route': this.learn('side'); ui.route?.(e.name); break; case 'use': S.gifts++; this.learn('gift'); this.input.accept?.('gift'); break; case 'skill2': this.input.accept?.('ability'); break; case 'fall': S.falls++; break;
        case 'hit': { S.hits++; const by = this.cart(e.by); if (by && by !== me) { S.gotBy[by.char.id] = (S.gotBy[by.char.id] || 0) + 1; ui.toast(by.name + ': ' + (HITS[e.kind] || 'Ouch'), { kind: 'bad', who: by.giant || by.char.id }); } else ui.toast((BY[e.kind] ? BY[e.kind] + ': ' : '') + (HITS[e.kind] || 'Ouch'), { kind: 'bad' }); } this.kick(0.85); this.hitF = 1; this.buzz(0.9, 260, 3); if (e.kind === 'rice' || e.kind === 'mochi') ui.splat('rice'); if (e.kind === 'wave') ui.splat('water'); if (e.kind === 'blast') ui.splat('ink'); this.say(me, 'hurt'); break;
        case 'land': if (e.v > 8) { this.kick(clamp(e.v / 50, 0, 0.5)); this.buzz(0.4, 80, 1); } if (e.flood > 0.2 && e.v > 5) ui.splat('water'); break; case 'wall': this.kick(0.3); this.buzz(0.4, 90, 1); break; case 'bump': this.kick(0.22); break;
        case 'smash': if (e.kind === 'shoji') this.kick(0.4); break; case 'shieldpop': { const by = this.cart(e.by); ui.toast(by && by !== me ? 'Blocked ' + by.name : 'Blocked', { kind: 'info', pri: 2, who: by && by !== me ? by.char.id : undefined }); this.say(me, 'blocked'); if (e.ret) this.word('Return!', 'gold'); break; }
        case 'ability': this.learn('skill'); this.input.accept?.('ability'); ui.voice?.(me.char.id, me.char.ability.name); break;
        case 'stolen': { const by = this.cart(e.by); if (by) ui.toast(by.name + ': Took your gift', { kind: 'bad', who: by.char.id }); break; }
        case 'lap': if (this.sim.mode !== 'coins' && this.sim.mode !== 'knockout' && this.sim.mode !== 'conquer') { if (e.lap === this.sim.laps - 1) { this.say(me, 'last'); ui.toast('Final lap', { kind: 'big' }); this.stage.finalLap = true; this.music('final'); } else ui.toast('Lap ' + (e.lap + 1), { sub: undefined, kind: 'info' }); } break;
        case 'finish': ui.toast(this.sim.mode === 'coins' || this.sim.mode === 'conquer' ? 'Time' : this.sim.bout ? (me.place === 1 ? 'Last one on' : 'Bout over') : 'Finish', { kind: 'big' }); this.stage.finalLap = true; break; case 'out': ui.toast(this.sim.bout ? 'No lanterns left' : 'Carried off', { kind: 'bad' }); break;
      }
    }
    if (this.sim.mode === 'coins' && !this.finalSaid && this.sim.t > COIN_TIME - 20) { this.finalSaid = true; ui.toast('20 seconds', { kind: 'big' }); this.stage.finalLap = true; this.music('final'); }
  }
  // The word beside the cart for a shove that landed, on either side of it.
  bumps(e, mine) {
    const me = this.me, S = this.stats, gave = e.by === me.i;
    switch (e.type) {
      case 'shove': if (mine) { this.learn('shove'); this.input.accept?.('drift'); } break;
      case 'bumped': if (gave) { if (e.n > 1) S.chains++; this.word(e.n > 3 ? 'Bump x' + e.n + '!' : ['Bump!', 'Double bump!', 'Triple bump!'][e.n - 1], e.n > 1 ? 'gold' : 'pink'); }
        else if (mine) { const by = this.cart(e.by); if (by) this.ui.toast(by.name + ' bumped you', { kind: 'info', who: by.giant || by.char.id }); this.word('Bumped!', 'bad'); } break;
      case 'clash': if (mine || e.o === me) this.word('Clash!', 'gold'); break;
      case 'parry': if (gave) this.word('Blocked!', 'bad'); else if (mine) this.word('Bounced off!', 'gold'); break;
      case 'pinball': if (gave) { S.pinballs++; this.word('Pinball!', 'pink'); } break;
      case 'ringout': if (gave) { this.word('Off you go!', 'gold'); } break;
    }
  }
  cart(q) { return typeof q === 'number' ? this.sim.r[q] || null : q || null; }
  // Things between me and another rider: hits I landed, passes, swaps, close finishes.
  drama(e, mine) {
    const me = this.me, ui = this.ui;
    if (e.type === 'hit' && !mine && this.cart(e.by) === me && e.r) { ui.toast('Hit ' + e.r.name + '!', { kind: 'gold', pri: 2, who: e.r.giant || e.r.char.id }); this.audio.event({ type: 'landed' }, true); this.say(e.r, 'hurt'); }
    else if (e.type === 'pass') { const o = this.cart(e.o), other = mine ? o : o === me ? e.r : null; if (other && this.t > this.passT) { this.passT = this.t + 2; ui.toast(mine ? 'Passed ' + other.name + '!' : other.name + ' got you', { kind: mine ? 'gold' : 'info', who: other.giant || other.char.id }); if (!mine) { this.audio.event({ type: 'passed' }, true); this.say(other, 'pass'); } } }
    else if (e.type === 'swapped' && e.o != null) { const other = mine ? this.cart(e.o) : null; if (other) { ui.swap?.(me.char.id, other.char.id, (() => { const a = this.h.place, b = me.place !== a ? me.place : other.place; return 'Swapped with ' + other.name + (b < a ? ': ' + ORD[a] + ' to ' + ORD[b] : '!'); })()); this.say(other, 'swap'); } }
    else if (e.type === 'swapped' && mine) ui.toast('Swapped', { kind: 'info' });
    else if (e.type === 'finish' && this.margin == null) { // a photo finish, either way round
      for (const q of this.sim.r) if (q !== e.r && q.finished && (mine || e.r && q === me)) { const d = Math.abs(q.time - e.r.time); if (d < 0.4) { this.margin = d; this.word('By ' + d.toFixed(2) + ' s!', 'gold'); break; } }
    }
  }
  // A portrait and at most four words, one in eight seconds.
  say(q, k) { if (!q || this.t < this.sayT) return; const id = this.defs?.[q.i]?.boss || q.char.id, line = (k === 'bump' && q === this.me && id === 'crane' && this.S1 !== this.sim && this.store.tale?.cry) || shout(id, k, this.sayN = (this.sayN || this.sim.seed) + 1); if (!line) return; if (k === 'bump') this.S1 = this.sim; /* the first bump of a race: what you told Goro you would say */ this.sayT = this.t + 8; this.ui.voice?.(id, line); }
  word(text, kind) {
    const p = this.me2?.pos; let x = 0.62, y = 0.6, cart; if (p) { const v = this.v.set(p.x, p.y + 1.6, p.z).project(this.camera); if (v.z < 1) { x = v.x * 0.5 + 0.5 + 0.09; y = 0.5 - v.y * 0.5;
      const q = this.camera.quaternion, at = (side, up) => { const o = this.v.set(side, up, 0).applyQuaternion(q); o.x += p.x; o.y += p.y; o.z += p.z; return o.project(this.camera); }, l = at(-2.2, 1).x, r = at(2.2, 1).x, t = at(0, 3.4).y, b = at(0, -0.3).y; cart = { l: l * 0.5 + 0.5, r: r * 0.5 + 0.5, t: 0.5 - t * 0.5, b: 0.5 - b * 0.5 }; } } this.ui.word?.(text, kind, x, y, cart);
  }
  // Every frame: the live warnings of the sim (nearest first, two at most) and their beeps, the aim line, the gate of a fork.
  cues(dt) {
    const { sim, me: r, warns: W, warnPool: P } = this, L = sim.L, n = r.finished ? 0 : Math.min(2, r.threatN || 0);
    while (W.length > n) P.push(W.pop()); while (W.length < n) W.push(P.pop() || {});
    for (let i = 0; i < n; i++) { const t = r.threats[i], w = W[i], by = this.cart(t.by); w.eta = t.eta; w.char = by?.char.id || ''; w.behind = !t.ahead; }
    if (!n) this.beepT = 0; else if ((this.beepT -= dt) <= 0) { this.beepT = 0.09 + 0.2 * clamp(W[0].eta, 0, 2); this.audio.event(BEEP, true); }
    this.stage.aimLine?.(r, this.input.aimDir ?? null);
    if (sim.t > 0 && !r.finished) for (const b of this.track.branches) { const to = mod(b.s0 - r.d, L); if (to < 90 && to > 30 && !(r.x > 500 || r.x < -500)) { const key = b.id + Math.floor((r.d + to) / L); if (key !== this.forkKey) { this.forkKey = key; this.ui.route?.((b.side > 0 ? 'Right: ' : 'Left: ') + (b.hint || FORKS[b.kind] || b.name), 2500, sim.canCut(r, b)); this.learn('side'); } } }
  }
  hud(dt) {
    const { sim, me: r } = this, L = sim.L;
    // the same objects every frame: the HUD reads them, it never keeps them
    const h = this.h; h.place = r.place; h.total = sim.r.length; h.lap = clamp(Math.floor(r.d / L) + 1, 1, sim.laps); h.laps = sim.laps; h.time = Math.max(0, r.finished ? r.time : sim.t); h.best = r.best; h.speed = Math.max(0, r.v); h.ki = r.ki || 0; h.skCool = r.skCool || 0; h.act = r.act || 0; h.drift = r.drift; h.charge = r.charge; h.gift = r.gift; h.giftN = r.giftN; h.giftRolling = r.giftRoll > 0; h.abilityName = r.char.ability.name; h.abilityJp = r.char.ability.jp; h.draft = r.draft; h.turbo = r.turbo > 0 ? r.turbo / r.turboMax : 0; h.confuse = r.confuse > 0; h.coins = r.coins; h.mode = sim.mode; h.touch = this.input.device === 'touch'; h.warns = this.warns;
    h.rule = null; if (sim.rule) { const q = RULES[sim.rule], o = this.rule; o.name = q.name; o.text = q.text; o.left = RULE_EVERY - mod(sim.t - 5, RULE_EVERY); if (sim.fate?.pick) o.left = sim.fate.t; h.rule = o; }
    h.knock = sim.mode === 'knockout' && sim.t > 0 ? KNOCK_EVERY - mod(sim.t - 10, KNOCK_EVERY) : null; h.timeLeft = sim.mode === 'coins' ? Math.max(0, COIN_TIME - Math.max(0, sim.t)) : null;
    // gap to the cart ahead, or to the one behind when first; four times a second
    if (sim.mode === 'trial' || r.finished || r.out || sim.t < 2) h.gapText = ''; else if ((this.gapT -= dt) <= 0) { this.gapT = 0.25; const want = r.place === 1 ? 2 : r.place - 1; let q = null; for (const c of sim.r) if (c !== r && c.place === want && !c.out) q = c; h.gapText = q ? q.name + (r.place === 1 ? ' -' : ' +') + (Math.abs(q.d - r.d) / Math.max(12, r.v)).toFixed(1) : ''; h.gapChar = q?.char.id; }
    const list = h.racers; list.length = sim.r.length; for (let i = 0; i < sim.r.length; i++) { const q = sim.r[i], e = (list[i] ||= {}); e.i = q.i; e.place = q.place; e.f = mod(q.d, L) / L; e.lane = Math.round(q.x / 1000); e.col = q.giant ? BOSSES[q.giant].col : q.char.col; e.me = q === r; e.name = q.name; e.out = q.out; } if (sim.bout) ringHud(h, sim, r); this.ui.hudUpdate(h); this.cq?.frame();
    if (h.touch) { const t = this.touch; t.ki = r.ki || 0; t.boosting = r.boosting; t.skCool = r.skCool; t.act = r.act; t.bufGift = r.bufGift; t.bufSk = r.bufSk; t.giftName = GIFTS[r.gift]?.name; t.gift = r.gift; t.giftN = r.giftN; t.giftRolling = h.giftRolling; t.drift = r.drift; t.charge = r.charge; t.confuse = h.confuse; this.input.touchState(t); }
  }
  // Bosses: did I beat them all, and how many pieces did the first one lose?
  duel(r) { const B = this.bosses; return B.length ? { beat: !r.out && B.every((b) => b.place > r.place), masks: Math.max(...B.map((b) => 5 - b.masks)), bossLine: verdict(this.sim, r) } : {}; }
  result() { const r = this.me, S = this.stats; let nemesis = null; for (const q of this.sim.r) { const n = S.gotBy[q.char.id]; if (n && (!nemesis || n > nemesis.n)) nemesis = { char: q.char.id, name: q.name, n }; } return { nemesis, margin: this.margin, place: r.place, total: this.sim.r.length, time: r.finished ? r.time : this.sim.t, best: r.best, laps: r.laps.slice(), coins: r.coins, rice: r.rice, ...S, ...this.duel(r), char: r.char.id, mode: this.sim.mode, out: r.out, rec: this.rec }; }
  // Follow the player with the sun's shadow box.
  shadowAt(v) { const p = this.me2?.pos, f = this.me2?.fw; if (!p || this.intro > 0) return v.copy(this.camera.position).addScaledVector(this.camera.getWorldDirection(this.v), 30); return v.set(p.x + f[0] * 34, p.y + f[1] * 34, p.z + f[2] * 34); }
}
