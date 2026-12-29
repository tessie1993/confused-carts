// The race itself: physics, gifts, hazards, objects, rules. Runs at a fixed 120 Hz, knows nothing about graphics.
// Every device is the authority over the racers it drives (`local`); others are fed by snapshots.
import { clamp, damp, hash, lerp, mod, rng, sat, sign, smooth } from './core.js';
import { byId, RULES } from './roster.js';
import { aiThink, aiInit } from './ai.js';
import * as SK from './skills.js';
import * as RK from './roadkit.js';
import * as BP from './bump.js';
import * as TW from './twists.js';
import * as RG from './ring.js';
import * as CQ from './conquer.js';
import * as BS from './boss.js';
import * as S2 from './skills2.js';
import { LANE, laneOf } from './track.js';

export const DT = 1 / 120;
export const SPEED = { cruise: 66, boost: 84, turbo: 86, peak: 92, skill: 89, strong: 98 };
export const DRIFT = { pink: [0.42, 1.12], gold: [0.76, 0.92], time: 1.75, yaw: 0.24, bite: 0.36 };
export const ROCKET_WINDOW = 0.4, COUNTDOWN = 4, KI = { max: 3, start: 1, boost: 0.5, tap: 0.2 }, GIFT_KEYS = ['turbo', 'temari', 'rocket', 'mochi', 'shield', 'gong', 'kite'];
const LISTS = ['rockets', 'balls', 'mochis', 'fires'], CLOCKS = ['turbo', 'sticky', 'spin', 'slick', 'confuse', 'invuln', 'ghost', 'soar', 'horn', 'breath', 'shield', 'stall', 'glide', 'wallT', 'tube', 'surf', 'stone', 'skCool', 'mercy', 'flat', 'toast', 'flung', 'strong', 'chainT', 'hook', 'dragT', 'shove', 'shoveCool', 'wob', 'bumpFor', 'bumpSafe'], CHAIN = 2.5;
const GRAV = 28, HALF = 1.5, BUF = 0.55, AIM = { temari: 1, rocket: 1, mochi: -1, kite: 1 };
const STOPS = new Set(['blast', 'ball', 'stomp', 'sweep', 'breath', 'grab', 'ram', 'daruma', 'whirl', 'frog', 'sumo', 'gust', 'squall']), PAID = { blast: 0.2, ball: 0.2, mochi: 0.2, gong: 0.1 }, THREATS = ['rocket', 'ball', 'fire', 'ring', 'leaf', 'wave', 'horn', 'ghost', 'kite', ...S2.THREATS];
export const GRIP = 1.15; // rad/s a cart can turn through before it runs wide
// What each density keeps (2 keeps everything), and what counts as harm when spacing things out.
const EASY = ['bell', 'cat', 'pins', 'drum', 'umbrella', 'koinobori'], SOME = [...EASY, 'daikon', 'sumo', 'lantern'];
const HARM = ['lantern', 'bell', 'cat', 'whirl', 'daruma', 'daikon', 'sumo', 'frog'], ROOM = 120, CALM = 250, AFTER_FORK = 80;
const RULE_KEYS = Object.keys(RULES);
export const RULE_EVERY = 13, KNOCK_EVERY = 20, COIN_TIME = 120, COIN_BACK = 1.5; // a taken coin is back in 1.5 s, so the pack behind still finds gold

const blankInput = () => ({ steer: 0, gas: false, brake: false, drift: false, boost: false, gift: false, ability: false, aim: 0, shove: 0 });

// Timed road objects: cycle length in seconds, and where they sit on each layout (next to the ones listed in track.js).
export const CYCLE = { frog: 4.6, kettle: 3.8, whale: 8, kappa: 4.4 };
const MORE = {
  eight: (m) => [{ type: 'frog', s: m.cross + 154 }, { type: 'kettle', s: m.flood - 141, x: -3.5 }, { type: 'kappa', s: m.flood + 69, x: -3 }, { type: 'whale', s: m.loopEnd + 65, x: 2 }],
  river: (m) => [{ type: 'whale', s: 340, x: -2 }, { type: 'kappa', s: m.floodA + 80, x: 3.5 }, { type: 'frog', s: m.bend - 81, side: -1 }, { type: 'kettle', s: m.tunnel0 + 217, x: 3.5 }, { type: 'kappa', s: m.floodB + 2, x: -4 }],
  spine: (m) => [{ type: 'frog', s: 470 }, { type: 'kettle', s: m.ridge - 130, x: 3 }, { type: 'kappa', s: m.postJump + 76, x: -3.5 }, { type: 'whale', s: m.loop2End + 58, x: -2 }],
};

export class Racer {
  constructor(i, def) {
    this.i = i; this.char = byId(def.char); this.name = def.name || this.char.name;
    this.kind = def.kind || 'ai'; this.local = this.kind !== 'remote'; this.netId = def.netId;
    this.skill = def.skill ?? 0.6; this.assist = def.assist ?? 0.6; this.autoGas = !!def.autoGas;
    const st = this.char.stats;
    this.kSpeed = (1 + (st.speed - 3) * 0.012) * (this.char.trim ?? 1); this.kAcc = 1 + (st.accel - 3) * 0.16; this.kTurn = 1 + (st.handling - 3) * 0.09;
    this.kDrift = 1 + (st.drift - 3) * 0.07; this.mass = 1 + (st.weight - 3) * 0.22;
    this.in = blankInput(); this.prev = blankInput();
    Object.assign(this, {
      d: 0, x: 0, h: 0, v: 0, psi: 0, vh: 0, vx: 0, steer: 0, slipA: 0, g: 0, air: false, airT: 0, glide: 0,
      ki: KI.start, kiBy: {}, kiDraft: 0, boostPaid: 0, boostDry: false, chain: 0, chainT: 0, lastDrift: 0, tickN: false, bufGift: 0, bufSk: 0, aim: 0, lastGift: null,
      act: 0, actT: 0, actN: 0, actTgt: -1, actHit: 0, actPay: 0, skCool: 0, dive: 0, diveH: 0, slamD: 0, slamX: 0, surf: 0, stone: 0, load: -1, loadT: 0, held: null, flung: 0, flungV: 0, fly: null, tubeX: 0, strong: 0, flungBy: -1, freeT: 0, swapT: 0, swapGap: 0, leafBy: -1,
      fireD: 0, fireX: 0, fireM: 0, fireW: 0, roadHit: 0, mercy: 0, flat: 0, toast: 0, pay: 0, stickT: 0, hook: 0, hookTo: -1, dragT: 0, nearAt: 0, nearWhat: '', nearT: 0, noPass: 0,
      threatN: 0, threats: [0, 1].map(() => ({ by: -1, kind: '', eta: 0, ahead: false })), nemesis: -1, bestChain: 0,
      heat: 0, over: 0, boosting: false, turbo: 0, turboMax: 1, turboKind: '', drift: 0, charge: 0, trick: 0, trickOk: false,
      draft: 0, draftOf: -1, wide: 0, gift: null, giftN: 0, giftRoll: 0, shield: 0, sticky: 0, spin: 0, spinDir: 1, slick: 0, confuse: 0, invuln: 0,
      ghost: 0, soar: 0, horn: 0, breath: 0, leaps: 0, leapT: 0, ability: 0.5, fall: 0, tube: 0, scale: 1, stall: 0,
      finished: false, time: 0, lap: 0, lapStart: 0, laps: [], best: null, place: i + 1, coins: 0, out: false, wrongT: 0, gasAt: null, hits: 0, wallT: 0,
    });
    S2.init(this);
  }
  get s() { return this.d; }
}

export class Sim {
  constructor({ track, racers, mode = 'race', laps = 3, seed = 1, level = 0.6, items = true, hazards = true, objects = true, density = 2, first = false, twists = true, twist, slack = 0 }) {
    Object.assign(this, { track, mode, laps, seed, level, density, first, slack });
    this.L = track.length; this.rand = rng(seed * 7919 + 17);
    this.t = -COUNTDOWN; this.phase = 'countdown'; this.events = []; this.tick = 0; this.winnerT = null;
    this.online = false; this.host = true; // online: only one device picks who is knocked out or swapped
    this.rockets = []; this.balls = []; this.mochis = []; this.waves = []; this.fires = []; this.nextId = 1;
    this.rule = null; this.ruleN = -1; this.knockN = 0; this.goldDone = false;
    this.r = racers.map((d, i) => new Racer(i, d));
    const n = this.r.length; this.nR = n;
    this.ord = new Int8Array(n * n); this.ordT = new Float32Array(n * n); this.passed = new Float32Array(n * n).fill(-99); this.seen = new Float32Array(n * n * THREATS.length).fill(-99); this.tmp = {}; // passes and warnings
    this.r.forEach((r, i) => { r.grudge = new Array(n).fill(0); r.hitBy = new Array(n).fill(0); BP.init(this, r, racers[i]);
      r.d = -9 - Math.floor(i / 2) * 9 - (i % 2) * 4; r.x = n === 1 ? 0 : (i % 2 ? 4.2 : -4.2); aiInit(this, r); BS.init(this, r, racers[i]); CQ.init(this, r, racers[i]);
    });
    if (mode === 'trial') this.r.forEach((r) => { r.gift = 'turbo'; r.giftN = 3; });
    RG.init(this); TW.init(this, { racers, twists, twist });
    const p = track.place, trial = mode === 'trial', mx = track.mirror ? -1 : 1;
    this.pads = p.pads.map(([s, x], id) => ({ id, s: mod(s, this.L), x: x * mx }));
    this.gifts = [];
    if (items && !trial) p.gifts.forEach(([s, spread], row) => {
      const five = [-1, -0.5, 0, 0.5, 1];
      five.forEach((k, j) => this.gifts.push({ id: row * 5 + j, s: mod(s + (j % 2) * 1.5, this.L), x: k * spread * 0.86, off: -99 }));
    });
    // side roads carry their own pads, gifts, objects and gold
    for (const b of track.branches) {
      const at = (q) => mod(b.s0 + q * (b.s1 - b.s0), this.L), c = b.n * LANE;
      for (const [q, x] of b.pads || []) this.pads.push({ id: this.pads.length, s: at(q), x: c + x * mx });
      if (items && !trial) for (const [q, spread] of b.gifts || []) for (const k of [-1, 0, 1]) this.gifts.push({ id: this.gifts.length, s: at(q), x: c + k * spread, off: -99 });
    }
    this.hazards = []; this.objects = []; this.coins = [];
    // The road list depends only on the track and the density, so every device builds the same one.
    const keep = density >= 2 ? null : density >= 1 ? SOME : EASY;
    const listed = [...p.hazards, ...p.objects, ...((MORE[track.id] || track.def.more)?.(track.marks, this.L) || [])].filter((o) => !keep || keep.includes(o.type));
    const span = (o) => { const a = mod(o.s ?? o.s1, this.L); return [a, a + (o.s === undefined ? o.s0 - o.s1 : ((o.n || 1) - 1) * (o.gap || 0))]; };
    const bad = listed.filter((o) => HARM.includes(o.type)).sort((a, b) => span(a)[0] - span(b)[0]), dropped = new Set();
    for (const o of bad) { const [a, b] = span(o), at = (q) => mod(q, this.L); if (at(a) < CALM || at(b) < CALM || track.branches.some((q) => at(a - q.s0) < AFTER_FORK || at(b - q.s0) < AFTER_FORK)) dropped.add(o); } // a calm start, and time to breathe after a fork
    let last = null;
    for (const o of bad) if (!dropped.has(o)) { const [a, b] = span(o); if (last && a - last[1] < ROOM && a - last[0] > 1) dropped.add(o); else last = [a, b]; }
    const kept = bad.filter((o) => !dropped.has(o)); if (kept.length > 1 && span(kept[0])[0] + this.L - last[1] < ROOM) dropped.add(kept.at(-1));
    const live = listed.filter((o) => !dropped.has(o)), isHazard = (o) => p.hazards.includes(o);
    if (hazards && !trial) for (const h of live.filter(isHazard)) {
      const n = h.n || 1;
      for (let i = 0; i < n; i++) this.hazards.push({ ...h, id: this.hazards.length, i, side: (h.side || 1) * mx, s: mod((h.s ?? h.s0) + i * (h.gap || 0), this.L), ph: hash(seed, this.hazards.length) * 6, dead: -1, x: 0, h: 0, on: 0, st: 0 });
      if (h.type === 'daruma') { const b = this.hazards[this.hazards.length - 1]; this.hazards.push({ ...b, id: this.hazards.length, i: 1 }); }
    }
    if (objects && !trial) for (const o of live.filter((q) => !isHazard(q))) {
      const base = { ...o, x: (o.x || 0) * mx, s: mod(o.s, this.L), off: -99 };
      if (o.type === 'frog') base.side = (o.side || 1) * mx;
      if (o.type === 'shoji') [-1, 0, 1].forEach((k) => this.objects.push({ ...base, id: this.objects.length, x: k * track.val('w', o.s) * 0.62, door: k + 1 }));
      else if (o.type === 'pins') [[0, 0], [2.2, -1.1], [2.2, 1.1], [4.4, -2.2], [4.4, 0], [4.4, 2.2]].forEach(([a, b], j) => this.objects.push({ ...base, id: this.objects.length, s: mod(o.s + a, this.L), x: base.x + b, j, group: o.s }));
      else this.objects.push({ ...base, id: this.objects.length });
    }
    if (objects && !trial) for (const b of track.branches) for (const o of b.objects || []) if (!keep || keep.includes(o.type)) this.objects.push({ type: o.type, s: mod(b.s0 + o.f * (b.s1 - b.s0), this.L), x: b.n * LANE + (o.x || 0) * mx, off: -99, id: this.objects.length });
    if (mode === 'coins') {
      const R = rng(seed + 5);
      for (const b of track.branches) for (let s = b.s0 + 40; s < b.s1 - 40; s += 12) if (b.f.floor[track.idx(s)]) this.coins.push({ id: this.coins.length, s, x: b.n * LANE + Math.sin(s * 0.07) * b.w * 0.5, off: -99 });
      for (let s = 60; s < this.L - 30; s += 34) {
        if (!track.f.floor[track.idx(s)] || !track.f.floor[track.idx(s + 14)]) continue;
        const w = track.val('w', s) * 0.7, x = R.range(-w, w), dx = R.range(-1.4, 1.4);
        for (let k = 0; k < 4; k++) this.coins.push({ id: this.coins.length, s: s + k * 4.2, x: clamp(x + dx * k, -w, w), off: -99 });
      }
    } else if (!track.def.open) this.goodLine(track);
    this.drops = [];
  }
  // A bump, from a shove or anything else that knocks carts about. See bump.js.
  bumped(o, by, dir, power = 1, n = 1) { return BP.bumped(this, o, by, dir, power, n); }
  emit(type, r, data) { this.events.push({ type, r, t: this.t, ...data }); }
  human() { return this.r.find((r) => r.kind === 'human'); }

  step() {
    const dt = DT, tr = this.track;
    this.t += dt; this.tick++;
    const t = this.t;
    if (this.phase === 'countdown') {
      const b = Math.ceil(-t);
      if (b !== this._beat && b <= 3 && b >= 1) { this._beat = b; this.emit('count', null, { n: b }); }
      if (t >= 0) { this.phase = 'race'; this.emit('go', null, {}); for (const r of this.r) this.launch(r); }
    }
    this.moveHazards(t);
    for (const r of this.r) if (r.kind === 'ai' || r.bot || r.finished) { aiThink(this, r, dt); if (this.parcel || this.fate) TW.think(this, r); }
    if (this.bosses) { BS.think(this, dt); if (this.slack) this.easeBosses(); }
    for (const r of this.r) { this.move(r, dt); if (this.phase !== 'countdown') SK.tick(this, r, dt); r.ability = Math.min(1, r.ki / SK.SKILL_COST); }
    if (this.phase !== 'countdown') {
      BP.step(this); if (this.bosses) BS.step(this, dt); CQ.step(this); this.bump(dt); this.draft(dt); this.contacts(dt); this.projectiles(dt); this.passes(dt); this.nearMiss(dt); if (this.tick % 6 === 0) for (const r of this.r) if (r.local) this.watch(r); this.modeStep(t);
    }
    this.rank();
    for (const r of this.r) { const a = r.prev, b = r.in; a.steer = b.steer; a.gas = b.gas; a.brake = b.brake; a.drift = b.drift; a.boost = b.boost; a.gift = b.gift; a.ability = b.ability; a.aim = b.aim; a.shove = b.shove; }
  }

  // A story stage with `slack`: a boss that is ahead of the slowest hope eases off a little more. boss.js knows nothing of it.
  easeBosses() {
    let hd = -1e9; for (const r of this.r) if (r.kind !== 'ai') hd = Math.max(hd, r.d);
    for (const b of this.bosses) b.band -= this.slack * (0.5 + 0.7 * clamp((b.d - hd) / 30, 0, 1));
  }

  // Gas in the last moment before GO gives a rocket start, a little too early a stall. Held from well before it is a plain start.
  launch(r) {
    if (r.kind === 'remote') return;
    if (r.gasAt != null && r.in.gas) {
      const early = -r.gasAt;
      if (early <= ROCKET_WINDOW) { this.turbo(r, 1.5, 'rocket'); r.v = 40; this.emit('rocketstart', r, {}); }
      else if (early < 1.2) { r.stall = 0.75; this.emit('stall', r, {}); }
    }
  }
  // strong: the pay of a skill, faster than any other turbo
  turbo(r, time, kind, strong = false) {
    if (strong) r.strong = Math.max(r.strong, time);
    if (r.turbo < time) { r.turbo = time; r.turboMax = time; } else r.turbo += time * 0.25;
    r.turboKind = kind; if (r.sticky > 0) r.sticky = Math.min(r.sticky, Math.max(0, 0.4 - r.stickT)); // a turbo tears you out of the mochi
    if (r.v < 70) r.v = Math.min(70, r.v + 16);
    this.emit('turbo', r, { kind, time });
  }
  lastLap(r) { return r.lap >= this.laps - 1 && this.mode !== 'coins' && this.mode !== 'knockout' && this.mode !== 'conquer'; }
  // Ki: style fills it, boost and skill spend it.
  gain(r, n, why) {
    if (!r.local || r.finished || r.out) return;
    if (this.lastLap(r)) n *= 1.25;
    const was = r.ki; r.ki = Math.min(KI.max, was + n); r.kiBy[why] = (r.kiBy[why] || 0) + r.ki - was;
    if (was < SK.SKILL_COST && r.ki >= SK.SKILL_COST) this.emit('ready', r, {});
    if (why === 'time') return;
    if (r.boss >= 0 && r.kind !== 'ai' && why !== 'sorry') CQ.tithe(this, r, n);
    if (why === 'draft') { r.kiDraft += n; if (r.kiDraft < 0.08) return; n = r.kiDraft; r.kiDraft = 0; }
    this.emit('ki', r, { n, why });
  }
  spend(r, n) { if (this.rule === 'cool') return true; if (r.ki < n) return false; r.ki -= n; return true; }
  ring(r, out) { return SK.ring(this, r, out); }
  fireLane(r, out) { return SK.fireLane(this, r, out); }
  aimDefault(g) { return AIM[g] || 0; }
  sumoOk(r) { return r.v > 81 || r.boosting || r.turbo > 0 || r.horn > 0 || r.surf > 0; }
  // May r use side road b at full speed right now? (gold or cream gate)
  canCut(r, b) { return b.kind === 'mud' ? r.turbo > 0.6 || r.ki >= 1 || (r.gift === 'turbo' && r.giftRoll <= 0) : b.kind === 'water' ? r.char.id === 'koi' || r.ki >= 1 : b.gap ? r.v > 50 : true; }
  // Side offset m, kept on the road of x's lane at distance d.
  inRoad(d, x, m) { const F = this.track.F(x), i = this.track.idx(d); return clamp(m, 1.7 - F.wl[i], F.wr[i] - 1.7); }

  // Would an attack by another cart reach r? (a shield still answers)
  canHit(r) { return !(r.out || r.fall > 0 || r.held || r.flung > 0 || r.fly || r.ghost > 0 || r.soar > 0 || r.invuln > 0 || r.tube > 0 || r.stone > 0 || r.horn > 0 || r.mercy > 0); }
  // A shove without a hit.
  push(r, vx, by = -1) { if (!r.local || r.out || r.fall > 0 || r.held || r.flung > 0 || r.ghost > 0 || r.soar > 0 || r.horn > 0 || r.stone > 0 || r.shield > 0) return; r.vx += vx; this.emit('shoved', r, { by }); }
  // Something hurts r. Only the device that drives r may decide that.
  hit(r, kind, by = -1, o = {}) {
    if (!r.local || r.out || r.fall > 0 || r.held || r.flung > 0) return false;
    if (r.ghost > 0 || r.soar > 0 || r.tube > 0 || r.stone > 0 || ((r.invuln > 0 || (by >= 0 && r.mercy > 0)) && !o.sure)) return false;
    if ((kind === 'gong' || kind === 'gust' || kind === 'squall') && r.shove > 0) return false; // a shove gets out of the way
    if (S2.guard(this, r, kind, by)) return false;
    if (r.horn > 0) { this.emit('shrug', r, { kind }); return false; }
    if (r.giant && by < 0) return false; // too big for the road's little traps
    if (r.shield > 0) {
      const ret = r.shield > 7.5 && by >= 0 && (kind === 'blast' || kind === 'ball'); r.shield = 0; r.invuln = 0.8; this.emit('shieldpop', r, { kind, by, ret });
      if (kind === 'grab') { r.vx += sign(r.x - this.r[by].x) * 14; if (this.r[by].local) this.bounce(this.r[by], r); }
      if (ret) { // straight back to the sender
        const g = this.r[by], ds = this.track.delta(r.d, g.d), dir = sign(ds); this.gain(r, 0.3, 'return');
        if (kind === 'blast') this.spawnGift(r, 'rocket', [by], dir); else { const v = dir > 0 ? r.v + 45 : Math.max(8, g.v - 45), T = Math.max(0.2, Math.abs(ds / (v - g.v || 1))); this.spawnGift(r, 'temari', [Math.round((g.x - r.x) / T / v * 1000), Math.round(v * 10)], dir); }
      }
      return false;
    }
    r.hits++; r.shove = 0; r.boosting = false; r.nearAt = 0; r.chain = 0; r.chainT = 0; r.ki = Math.max(0, r.ki - 0.15);
    if (r.drift) { r.drift = 0; r.charge = 0; } if (r.hook > 0) this.unhook(r, 'cut');
    const spin = (s, k, hop = 0) => { r.spin = s; r.spinDir = this.rand() < 0.5 ? -1 : 1; r.v *= k; if (hop && !r.air) { r.vh = hop; r.air = true; } r.invuln = s + 2.6; r.turbo = r.strong = 0; };
    switch (kind) {
      case 'blast': spin(0.8, 0.5, 9); break;
      case 'ball': spin(0.55, 0.65, 5); break;
      case 'stomp': r.flat = 0.8; r.v *= 0.55; r.turbo = 0; r.invuln = 2; break;
      case 'haunt': r.confuse = Math.max(r.confuse, 1); r.v *= 0.88; r.invuln = 1; break;
      case 'sweep': r.vx += (o.dir || 1) * 22; r.v *= 0.8; r.turbo = 0; r.invuln = 1.4; break;
      case 'breath': spin(0.7, 0.6); break;
      case 'toast': r.toast = 0.5; r.v *= 0.75; r.turbo = 0; r.invuln = 1; break;
      case 'gong': r.vx += (o.dir || 1) * 18; r.v *= 0.85; r.invuln = 1; break;
      case 'grab': r.held = { by, t: this.online ? 0.75 : SK.HOLD + 0.05 }; r.turbo = 0; r.invuln = 0; break;
      case 'ram': spin(0.5, 0.65, 6); r.vx += (o.dir || 1) * 14; break;
      case 'bell': r.vx += (o.dir || 1) * 26; r.invuln = 1.5; break;
      case 'daruma': spin(0.72, 0.4, 8); r.vx += (o.dir || 1) * 10; break;
      case 'mochi': r.sticky = 1; r.stickT = 0; r.turbo = 0; r.invuln = 2.4; break;
      case 'rice': r.sticky = Math.max(r.sticky, 0.8); r.stickT = 0; r.turbo = 0; r.invuln = 2; break;
      case 'whirl': spin(0.72, 0.8, 6); r.confuse = Math.max(r.confuse, 1); break;
      case 'confuse': r.confuse = 1; r.invuln = 1.8; break;
      case 'slick': r.slick = 0.8; r.invuln = 1; r.spinDir = this.rand() < 0.5 ? -1 : 1; r.vx += r.spinDir * 9; break;
      case 'frog': spin(0.64, 0.45, 9); r.vx += (o.dir || 1) * 14; break;
      case 'parcel': spin(0.9, 0.5, 8); break;
      case 'swing': spin(0.6, 0.55, 6); r.vx += (o.dir || 1) * 18; break;
      case 'flatten': spin(0.55, 0.55, 9); break;
      case 'squall': r.vx += (o.dir || 1) * 30; r.v *= 0.72; r.turbo = 0; r.invuln = 1.4; break;
      case 'sumo': r.v *= 0.45; r.vx += (o.dir || 1) * 24; r.vh = 7; r.air = true; r.invuln = 1.2; r.turbo = 0; break;
      default: S2.hurt(this, r, kind, o);
    }
    r.mercy = 3;
    if (r.act > 0 && STOPS.has(kind)) SK.stop(this, r);
    if (this.mode === 'coins' && r.coins > 0 && kind !== 'slick' && kind !== 'confuse') { const n = Math.min(r.coins, Math.max(5, Math.round(r.coins * 0.2))); r.coins -= n; this.emit('spill', r, { n }); } // the rich spill more
    r.invuln += 0.2 + 0.4 * sat((r.place - 1) / Math.max(1, this.r.length - 1)); // longer mercy further back
    this.struck(r, kind, by); this.emit('hit', r, { kind, by });
    return true;
  }
  bounce(g, r) { g.vx -= sign(r.x - g.x) * 14; SK.stop(this, g); } // the beetle ran into a shield
  // What a hit means for the cart that did it. Runs on every device.
  struck(r, kind, by) {
    const g = this.r[by]; if (!g || g === r) return;
    r.hitBy[by]++; if (PAID[kind]) this.gain(g, PAID[kind], 'hit');
    if (this.bout) { r.bumpBy = by; r.bumpFor = 1.5; } // in the ring a hit that sends you over counts
    if (kind === 'grab' && g.horn > 0) { g.load = r.i; g.loadT = 0; g.actN++; g.actHit |= 1; if (!r.held) r.held = { by, t: 0.75 }; }
    this.grudge(r, g, 2); this.grudge(g, r, 1); CQ.hit(this, r, g);
  }
  // Points against each rival. From lap 2 the worst one is the nemesis. Offline only.
  grudge(r, o, n) {
    if (this.online || r.kind !== 'human') return; r.grudge[o.i] += n; if (r.lap < 1) return;
    let k = -1, m = 2; for (let i = 0; i < r.grudge.length; i++) if (r.grudge[i] > m) { m = r.grudge[i]; k = i; }
    if (k >= 0 && k !== r.nemesis && (r.nemesis < 0 || m > r.grudge[r.nemesis] + 1)) { r.nemesis = k; this.emit('grudge', r, { o: this.r[k] }); }
  }

  move(r, dt) {
    const tr = this.track, inp = r.in, prev = r.prev;
    if (r.out) { r.outT = (r.outT || 0) + dt; r.h += dt * 9; r.v = damp(r.v, 20, 2, dt); r.d += r.v * dt; return; }
    for (let q = 0; q < CLOCKS.length; q++) { const k = CLOCKS[q]; if (r[k] > 0) r[k] = Math.max(0, r[k] - dt); }
    if (r.sticky > 0) r.stickT += dt;
    if (r.giftRoll > 0) { r.giftRoll -= dt; if (r.giftRoll <= 0) this.emit('giftready', r, {}); }
    if (r.hook > 0) this.hooked(r, dt);
    if (!r.local) { this.moveRemote(r, dt); return; }

    const racing = this.phase !== 'countdown';
    if (!racing) {
      if (inp.gas && !prev.gas) r.gasAt = this.t;
      if (!inp.gas) r.gasAt = null;
      r.rev = damp(r.rev || 0, inp.gas ? 1 : 0, 8, dt); r.v = 0; r.steer = damp(r.steer, inp.steer, 9, dt);
      return;
    }
    this.presses(r, dt);
    BP.press(this, r);
    if (r.held) { this.carried(r, dt); return; }
    if (r.fall > 0) { if (this.bout) RG.falling(this, r, dt); else this.fallStep(r, dt); return; }
    if (r.fly) { RK.flying(this, r, dt); this.lapCheck(r); return; }
    if (r.pay > 0 && r.spin <= 0 && !r.air) { this.turbo(r, r.pay, 'pay'); r.pay = 0; }
    const i = tr.idx(r.d), F = tr.F(r.x), off = laneOf(r.x) * LANE, curl = F.curl[i], k = F.k[i], flood = RK.floodAt(this, F, i, r.x), mud = r.air ? 0 : F.mud[i], feel = RK.feel(this, r, i, F, r.x - off, dt, this._feel ||= {});
    if (feel.fly) return RK.fire(this, r, feel.fly);
    const spinning = r.spin > 0, gas = inp.gas || r.autoGas, rule = this.rule;

    // --- steering
    let st = clamp(inp.steer, -1, 1);
    if (rule === 'mirror' && r.kind === 'human' && !r.bot) st = -st;
    if (r.confuse > 0) st = -st * 0.8 + Math.sin(this.t * 7 + r.i) * 0.35;
    if (spinning) st *= 0.15;
    if (r.wob > 0) st *= 0.45;
    if (r.flat > 0 || r.flung > 0) st = 0;
    const slippery = r.slick > 0 || rule === 'ice' || feel.ice > 0.5;
    r.steer = damp(r.steer, st, slippery ? 2.6 : 10, dt);
    const speedK = clamp(1.25 - r.v / 220, 0.75, 1.15);
    let yaw = r.steer * 1.3 * r.kTurn * (r.horn > 0 ? 0.8 : 1) * speedK, slide = 0;

    // --- drift: hold, watch the needle, let go on the pink or gold mark
    if (inp.drift && !prev.drift && r.air && r.h - r.g > 0.6 && !r.trickOk && !spinning) { r.trickOk = true; r.trick = 0.6; this.emit('trick', r, {}); }
    if (!this.bout && !r.drift && inp.drift && !r.air && !spinning && r.v > 34 && r.sticky <= 0 && r.flat <= 0 && r.surf <= 0) {
      const again = !prev.drift && r.chainT > CHAIN - 0.6 && r.steer * r.lastDrift > 0.08; // right after a pink or gold the slide simply goes on
      if (again || Math.abs(r.steer) > 0.22) { r.drift = again ? r.lastDrift : sign(r.steer); r.charge = 0; r.tickN = false; this.emit('drift', r, { cont: again }); }
    }
    if (r.drift) {
      const into = r.steer * r.drift;
      if (!r.air) {
        yaw = r.drift * (DRIFT.yaw + DRIFT.bite * into) * 1.32 * r.kTurn; // neutral stick holds a bend, pull back to widen
        slide = -r.drift * 2.5;
        r.charge += (dt / DRIFT.time) * r.kDrift * (0.82 + 0.3 * Math.max(0, into));
      }
      if (!r.tickN && r.charge >= DRIFT.gold[0] - 0.12 / DRIFT.time) { r.tickN = true; this.emit('drifttick', r, {}); }
      if (r.charge > 1.12) { r.drift = 0; r.charge = 0; r.v *= 0.93; r.chain = r.chainT = 0; this.emit('driftfail', r, { over: true }); }
      else if (!inp.drift || r.v < 28) {
        const c = r.charge, gold = c >= DRIFT.gold[0] && c <= DRIFT.gold[1]; r.lastDrift = r.drift; r.drift = 0; r.charge = 0;
        if (gold || (c >= DRIFT.pink[0] && c <= DRIFT.pink[1])) {
          r.chain = r.chainT > 0 ? r.chain + 1 : 1; r.chainT = CHAIN; r.bestChain = Math.max(r.bestChain, r.chain); const k = r.chain > 2 ? 2 : r.chain > 1 ? 1.5 : 1;
          this.turbo(r, gold ? 0.9 : 0.5, gold ? 'gold' : 'pink'); this.gain(r, (gold ? 0.25 : 0.12) * k * (feel.ice > 0.5 ? 1.5 : 1), gold ? 'gold' : 'pink'); this.emit(gold ? 'driftgold' : 'driftpink', r, { chain: r.chain });
        } else if (c > 0.2) { r.chain = r.chainT = 0; this.emit('driftfail', r, { over: false }); }
      }
    }
    r.slipA = damp(r.slipA, r.drift * (0.42 + 0.16 * r.steer * r.drift), r.drift ? 7 : 6, dt);
    if (r.trick > 0) r.trick -= dt;

    // --- boost: paid with ki, at least 0.2 for each press
    const can = inp.boost && !spinning && r.sticky <= 0 && r.v > 20 && r.stall <= 0 && r.flat <= 0 && r.hook <= 0 && r.flung <= 0;
    if (!inp.boost) r.boostDry = false;
    if (can && !r.boosting && !r.boostDry) {
      if (this.spend(r, KI.tap)) { r.boosting = true; r.boostPaid = KI.tap; this.emit('boost', r, {}); }
      else { r.boostDry = true; this.emit('deny', r, { what: 'boost', why: 'low' }); }
    } else if (!can) r.boosting = false;
    if (r.boosting) {
      const c = KI.boost * dt; if (r.boostPaid > 0) r.boostPaid -= c; else if (!this.spend(r, c)) { r.boosting = false; r.boostDry = true; this.emit('kiout', r, {}); }
    } else if (r.act <= 0) this.gain(r, 0.03 * dt, 'time');

    // --- speed
    let vt = 0, rate = 0.55;
    if (gas && r.stall <= 0) {
      vt = SPEED.cruise * r.kSpeed; rate = 1.25 * r.kAcc;
      if (r.drift) vt -= 2.5;
      if (r.draft > 0.05) vt += 5 * r.draft;
      const on = r.turbo > 0 || r.soar > 0 || r.ghost > 0 || r.horn > 0 || r.leaps > 0 || r.surf > 0 || r.stone > 0;
      if (r.boosting) { vt = SPEED.boost * r.kSpeed + 4 * r.draft; rate = 2.6 * r.kAcc; }
      if (on) { vt = SPEED.turbo; rate = 4.2; }
      if (r.act > 0 && r.char.id !== 'tanuki') { vt = Math.max(vt, r.char.id === 'dragon' ? 88 : r.char.id === 'beetle' ? 93 : S2.VT[r.char.id] ?? SPEED.skill); rate = 4.2; }
      if (r.strong > 0 && r.turbo > 0) vt = SPEED.strong; else if (on && r.boosting) { vt = Math.max(vt, SPEED.peak); rate = 4.2; }
      if (r.tube > 0) { vt = SPEED.peak; rate = 9; }
      if (r.hook > 0) { vt = 100; rate = 5; } if (r.dragT > 0) vt *= 0.96;
    } else if (r.stall > 0) vt = 9;
    if (inp.brake) { vt = gas ? 30 : -8; rate = 1.9; }
    if (this.bout && r.stall <= 0) { vt = RG.speed(this, r, vt); rate = 3; }
    if (this.parcel) vt = TW.speed(this, r, vt);
    if (r.sticky > 0) { vt = Math.min(vt, 27); rate = 5; }
    if (spinning) { vt = Math.min(vt, 20); rate = 1.4; }
    if (r.flat > 0) vt = Math.min(vt, 34);
    if (flood > 0 && !r.air && r.char.id !== 'koi') { vt -= 3 * flood * (tr.branches[laneOf(r.x) - 1]?.drag ?? 1); }
    if (feel.vt && vt > 0) vt += feel.vt;
    if (r.wet > 0 && !r.air && vt > 0) vt *= S2.K.kasa.slow;
    if (mud > 0 && r.turbo <= 0 && r.soar <= 0 && r.ghost <= 0 && r.horn <= 0 && r.surf <= 0 && r.stone <= 0 && vt > 0) { const b = tr.branches[laneOf(r.x) - 1], deep = b?.soft ?? 0.34; vt *= 1 - deep * (r.boosting ? 0.3 : 1) * mud; } // soft ground: a turbo carries you over it, a boost nearly
    const side = laneOf(r.x); const pace = side ? tr.branches[side - 1]?.pace ?? 1 : 1; if (vt > 0) vt *= pace; // some side roads are slower or quicker going
    if (r.kind === 'ai' || r.finished) vt *= r.band || 1;
    // Corner grip: faster through a bend than the tyres hold and the cart slides to the outside.
    const wide = this.wideness(r, k, curl, flood, feel.ice); r.wide = Math.min(1, wide);
    if (wide > 0) { r.vx -= sign(k) * wide * r.v * 0.35 * (1 - 0.35 * clamp(r.assist, 0, 1)) * dt; vt -= 8 * wide; }
    if (vt < r.v) rate = r.sticky > 0 ? 5 : inp.brake ? 1.9 : mud > 0.5 && r.turbo <= 0 ? 3 : 0.95;
    if (r.air) rate *= 0.35;
    r.v += (vt - r.v) * (1 - Math.exp(-rate * dt));
    r.v = clamp(r.v, -8, r.hook > 0 ? 100 : SPEED.strong * Math.max(1, pace));
    if (r.flung > 0) r.v = r.flungV;

    // --- heading. Part of every bend is steered for you (assist).
    const cp = Math.cos(r.psi), sp = Math.sin(r.psi);
    const ds = (r.v * cp) / Math.max(0.35, 1 - k * clamp(r.x - off, -14, 14) * (curl > 0.02 ? 0 : 1)) * dt; // metres along this lane
    if (r.air) yaw *= 0.3;
    const grip = slippery ? 0.35 : r.wet > 0 ? 0.7 : flood > 0.4 && r.char.id !== 'koi' ? 0.72 : 1;
    r.psi += yaw * grip * dt - k * ds * (1 - (r.air || r.finished ? 1 : r.drift ? Math.max(0.9, r.assist) : r.assist)); // a drift follows the road
    r.psi -= r.psi * (Math.abs(st) < 0.08 ? 4.5 : 1.35) * grip * dt;
    r.psi = clamp(r.psi, -0.46, 0.46);
    // Half-pipe walls pull you back down to the floor.
    if (curl > 0.005 && !r.air) { const a = curl * (r.x - off); r.vx -= Math.sin(a) * 15 * dt; if (Math.abs(a) > 1.5) r.vx -= sign(a) * 9 * dt; }
    r.vx = damp(r.vx, 0, curl > 0.005 ? 2.2 : slippery ? 1.2 : 2.7, dt);
    let dx = (r.v * sp * (r.surf > 0 ? 1.6 : 1) + r.vx + slide) * dt;
    if (r.air) dx += r.steer * (r.soar > 0 && r.act > 0 ? 16 : S2.airSteer(r)) * dt;
    if (r.hook > 0) dx += this.pull(r, dt);
    if (r.tube > 0) { r.psi = damp(r.psi, 0, 10, dt); dx = (r.tubeX - r.x) * (1 - Math.exp(-9 * dt)); }
    const dashV = r.tube > 0 ? 0 : BP.dash(r); dx += dashV * dt;
    r.d += ds * F.rate[i]; r.x += dx;
    if (tr.branches.length) this.fork(r);

    // --- rails
    const G = tr.F(r.x), c = laneOf(r.x) * LANE, e = tr.idx(r.d), lx = r.x - c, sd = sign(lx), lim = (sd > 0 ? G.wr[e] : G.wl[e]) - HALF - 0.2, over = Math.abs(lx) - lim;
    if (this.bout) RG.rim(this, r); // no rails: the drop
    else if (over > 0) {
      const into = Math.max(0, (dx / dt - dashV) * sd); // a shove against the rail costs nothing
      if (r.vx * sd > 4) BP.rail(this, r);
      r.x = c + sd * (over > 0.6 ? lim + Math.max(0.5, over - 16 * dt) : lim); // a narrowing road leans on you, it never snaps
      const funnel = curl > 0.002;
      if (into > 3 && !funnel) {
        r.psi = -sd * Math.min(0.12, Math.abs(r.psi) * 0.4); r.vx = -sd * Math.min(10, into * 0.35);
        r.v *= 1 - clamp((into - 5) / 90, 0, r.bumpFor > 0 ? 0.06 : 0.18); // a scrape, not a stop; thrown there, hardly that
        if (r.wallT <= 0) { this.emit('wall', r, { f: into }); r.wallT = 0.25; }
      } else { r.psi = damp(r.psi, 0, 6, dt); if (r.vx * sd > 0) r.vx = 0; }
    }

    // --- height
    const floor = G.floor[e] > 0, gNew = floor ? tr.val('ramp', r.d, r.x) : 0;
    const rise = (gNew - r.g) / dt; r.g = gNew;
    if (r.dive > 0) { r.h = gNew + r.diveH * Math.sqrt(sat(r.dive / SK.DIVE)); r.vh = 0; r.air = true; }
    else if (r.soar > 0) { r.h = damp(r.h, gNew + (r.act > 0 && !G.lid[e] ? 7 : 3.6), 5, dt); r.vh = 0; r.air = true; r.airT += dt; }
    else if (r.surf > 0) { r.h = damp(r.h, gNew + 3, 6, dt); r.vh = 0; r.air = false; r.lastRise = 0; }
    else if (!r.air) {
      if (!floor || rise < -6) { // the lip of a ramp: -6, or a step that barely crosses it eats the jump
        r.air = true; r.airT = 0; r.vh = clamp(Math.max(r.lastRise || 0, r.rise2 || 0), 0, 17); r.h += r.vh * dt; if (r.vh > 6) this.emit('jump', r, {}); }
      else { r.h = gNew; r.rise2 = r.lastRise; r.lastRise = rise; } // two steps back: the last one may already touch the edge
    }
    if (r.air && r.soar <= 0 && r.surf <= 0) {
      let grav = GRAV * (rule === 'moon' ? 0.42 : 1 - 0.55 * feel.low);
      if (r.glide > 0) { grav = r.vh > 0 ? 16 : 2.2; r.vh = Math.max(r.vh, -2.4); }
      r.vh -= grav * dt; if (r.flung > 0 && !floor) r.vh = Math.max(r.vh, 0); r.h += r.vh * dt; r.airT += dt;
      if (floor && r.h <= gNew) {
        if (r.h < gNew - 2.6) this.drop(r);
        else {
          r.h = gNew; r.air = false; r.glide = 0; const hard = -r.vh; r.vh = 0; r.lastRise = r.rise2 = 0;
          this.emit('land', r, { v: hard, flood });
          if (r.trickOk) { r.trickOk = false; this.turbo(r, 0.5, 'trick'); this.gain(r, 0.2, 'trick'); }
          if (r.leaps > 0) { r.leaps = 0; this.splash(r); this.turbo(r, Math.min(1.4, 0.4 + 0.3 * r.leapT), 'leap', true); r.leapT = 0; }
          if (r.flung > 0) { r.flung = 0; r.spin = 0.08; r.spinDir = this.rand() < 0.5 ? -1 : 1; r.v = 25; r.turbo = r.strong = 0; r.pay = 0.25; r.invuln = 2.2; this.emit('flungland', r, {}); }
          if (rule === 'moon' && hard > 6) { r.vh = hard * 0.55; r.air = true; }
        }
      } else if (r.h < gNew - 7) this.drop(r);
    }

    r.scale = damp(r.scale, (r.horn > 0 ? 1.9 : 1) * (rule === 'giant' ? 1.55 : rule === 'tiny' ? 0.55 : 1) * r.big, 6, dt);
    this.lapCheck(r);
  }
  wideness(r, k, curl, flood, ice = 0) {
    if (r.air || r.finished || curl >= 0.01) return 0;
    const hold = GRIP * (1 + 0.06 * (r.char.stats.handling - 3)) * (r.drift ? 1.7 : r.act > 0 || r.strong > 0 ? 1.6 : 1) * ((flood > 0.4 && r.char.id !== 'koi') || this.rule === 'ice' ? 0.6 : 1 - 0.32 * ice);
    return Math.min(1.2, Math.max(0, Math.abs(k) * r.v - hold)) * (laneOf(r.x) ? 0.4 : 1); // side roads have low banks that hold you
  }
  // Where the road splits you go where you steered; where it joins again you are back on the main road.
  fork(r) {
    const n = laneOf(r.x), s = mod(r.d, this.L);
    if (!n) { for (const b of this.track.branches) if (s >= b.s0 && s < b.s0 + 6 && RK.isOpen(b, r.lap) && (r.x - b.x0) * b.side > -(b.w + 0.7)) { r.x += b.n * LANE - b.x0; r.slamX += b.n * LANE - b.x0; if (r.px !== undefined) r.px += b.n * LANE - b.x0; r.route = b.n; this.emit('route', r, { n: b.n, name: b.name, jp: b.jp, kind: b.kind }); return; } return; }
    const b = this.track.branches[n - 1]; if (!b) { r.x = 0; return; }
    const x = s >= b.s1 ? b.x1 : s < b.s0 - 1 ? b.x0 : null; if (x === null) return;
    r.x += x - n * LANE; r.slamX += x - n * LANE; if (r.px !== undefined) r.px += x - n * LANE; if (x === b.x1) this.emit('rejoin', r, { n });
  }
  // A press is never lost: it waits up to half a second and fires as soon as it may. If it cannot, `deny` says why.
  presses(r, dt) {
    const inp = r.in, prev = r.prev;
    if (inp.gift && !prev.gift) { r.bufGift = BUF; r.aim = inp.aim || 0; if (!r.gift) { r.bufGift = 0; this.emit('deny', r, { what: 'gift', why: 'empty' }); } }
    if (inp.ability && !prev.ability) r.bufSk = BUF;
    if (r.bufGift > 0) {
      const why = !r.gift ? 'empty' : r.giftRoll > 0 ? 'wait' : r.spin > 0 || r.fall > 0 || r.held || r.flung > 0 || r.flat > 0 ? 'stun' : null;
      if (!why) { r.bufGift = 0; this.useGift(r, r.aim); } else if ((r.bufGift -= dt) <= 0) this.emit('deny', r, { what: 'gift', why });
    }
    if (r.bufSk > 0) {
      const why = this.useAbility(r);
      if (!why) r.bufSk = 0; else if (why === 'low' || (why === 'cool' && r.skCool > r.bufSk)) { r.bufSk = 0; this.emit('deny', r, { what: 'skill', why }); } else if ((r.bufSk -= dt) <= 0) this.emit('deny', r, { what: 'skill', why });
    }
  }
  // On the beetle's horn: go where he goes.
  carried(r, dt) {
    const q = r.held, g = this.r[q.by]; q.t -= dt;
    if (!g || g.out || g.fall > 0 || q.t <= 0 || g.horn <= 0) { r.held = null; if (g && g.load === r.i) g.load = -1; if (!r.local) return; r.air = true; r.vh = 2; r.v = (g?.v || 60) * 0.6; r.vx = 0; r.mercy = 3; r.pay = 0.4; return; }
    if (laneOf(g.x) !== laneOf(r.x)) r.x = g.x;
    r.d += g.v * dt; r.d = damp(r.d, r.d + mod(g.d + 5 - r.d + this.L / 2, this.L) - this.L / 2, 14, dt); r.x = damp(r.x, g.x, 16, dt); r.h = damp(r.h, g.h + 2, 16, dt); r.v = g.v; r.psi = damp(r.psi, g.psi, 10, dt); r.vx = 0; r.air = true; r.g = this.track.val('ramp', r.d, r.x);
    this.lapCheck(r);
  }
  // The kite rope: pulls to the cart ahead, then slings past it.
  hooked(r, dt) {
    const o = this.r[r.hookTo]; if (!o || o.out || o.fall > 0 || o.finished) return this.unhook(r, 'cut');
    o.dragT = 0.1; if (!r.local) return;
    const ds = mod(o.d - r.d + this.L / 2, this.L) - this.L / 2;
    if (o.shield > 0) this.unhook(r, 'cut'); else if (ds < 6) { this.unhook(r, 'past'); this.turbo(r, 0.8, 'kite'); this.emit('sling', r, { kite: true }); } else if (ds > 260 || r.hook <= dt) this.unhook(r, 'end');
  }
  unhook(r, why) { r.hook = 0; this.emit('hookoff', r, { why, o: this.r[r.hookTo] }); r.hookTo = -1; }
  pull(r, dt) { const o = this.r[r.hookTo]; if (!o || laneOf(o.x) !== laneOf(r.x)) return 0; const ds = o.d - r.d, sd = r.x - o.x >= 0 ? 1 : -1, x = ds < 22 ? this.inRoad(r.d, r.x, o.x + sd * 3.8 - laneOf(o.x) * LANE) + laneOf(o.x) * LANE : o.x; return clamp((x - r.x) * 2.5, -9, 9) * dt; }
  moveRemote(r, dt) {
    const n = r.net; if (!n) return;
    n.age += dt; if (r.held && this.r[r.held.by]) return this.carried(r, dt);
    const ahead = Math.min(n.age, 0.35), go = n.age < 0.35 ? n.dv : n.dv * 0.5, td = n.d + n.dv * ahead;
    if (laneOf(n.x) !== laneOf(r.x)) { r.x = n.x; if (r.px !== undefined) r.px = n.x; }
    const c = laneOf(r.x) * LANE, e = this.track.idx(r.d), G = this.track.F(r.x), hi = c + G.wr[e] - HALF - 0.2 + (this.bout ? 9 : 0), lo = c - G.wl[e] + HALF + 0.2 - (this.bout ? 9 : 0);
    const err = td - r.d;
    if (Math.abs(err) > 60) r.d = td; else r.d += go * dt + (td - r.d) * (1 - Math.exp(-7 * dt));
    r.x = clamp(damp(r.x + (n.age < 0.2 ? n.xv * dt : 0), n.x + n.xv * Math.min(ahead, 0.2), 9, dt), lo, hi); r.h = damp(r.h, n.h, 14, dt);
    r.v = damp(r.v, n.v, 8, dt); r.psi = damp(r.psi, n.psi, 9, dt); r.slipA = damp(r.slipA, n.slipA, 9, dt); r.steer = damp(r.steer, n.steer, 9, dt);
    r.g = this.track.val('ramp', r.d, r.x); r.air = r.h - r.g > 0.3;
    r.wide = Math.min(1, this.wideness(r, G.k[e], G.curl[e], RK.floodAt(this, G, e, r.x), G.ice[e]));
    r.scale = damp(r.scale, (r.horn > 0 ? 1.9 : 1) * (this.rule === 'giant' ? 1.55 : this.rule === 'tiny' ? 0.55 : 1) * r.big, 6, dt);
    if (r.trick > 0) r.trick -= dt;
  }
  drop(r) { if (r.fall > 0) return; if (this.bout && r.local) RG.fell(this, r); BP.fell(this, r); r.shove = 0; SK.stop(this, r); if (r.hook > 0) this.unhook(r, 'end'); r.boosting = false; r.noPass = this.t + 3; r.flung = 0; r.fall = 1.7; r.vh = Math.min(r.vh, -8); r.drift = 0; r.trickOk = false; r.leaps = 0; r.turbo = 0; this.emit('fall', r, {}); }
  fallStep(r, dt) {
    r.fall -= dt;
    if (r.fall > 0.9) { r.vh -= GRAV * dt; r.h += r.vh * dt; r.d += r.v * 0.5 * dt; }
    else {
      if (!r.saved) {
        r.saved = true; let g = r.d; const F = this.track.F(r.x).floor;
        while (!F[this.track.idx(g)]) g += 1;
        r.d = g + 8; r.x = laneOf(r.x) * LANE; this.fork(r); r.h = 9; r.vh = 0; r.v = 0; r.psi = 0; r.vx = 0; this.emit('rescue', r, {});
      }
      r.h = damp(r.h, 1.5, 4, dt); r.v = 26;
      r.d += r.v * dt * 0.6;
    }
    if (r.fall <= 0) { r.fall = 0; r.saved = false; r.air = true; r.vh = 0; r.v = 42; r.invuln = 1.6; r.g = 0; }
  }
  lapCheck(r) {
    const lap = Math.floor(r.d / this.L);
    if (lap > r.lap && !r.finished) {
      if (this.bout) { r.lap = lap; return; }
      const lt = this.t - r.lapStart; r.laps.push(lt); r.best = r.best == null ? lt : Math.min(r.best, lt); r.lapStart = this.t; r.lap = lap;
      if (this.mode !== 'coins' && this.mode !== 'knockout' && this.mode !== 'conquer' && lap >= this.laps) this.finish(r);
      else this.emit('lap', r, { lap, time: lt });
    }
  }
  finish(r) {
    if (r.finished) return;
    r.finished = true; r.time = this.t; r.assist = 1; r.autoGas = true;
    if (this.winnerT == null) this.winnerT = this.t;
    this.rank(); this.emit('finish', r, { place: r.place, time: r.time });
  }

  bump(dt) {
    const R = this.r;
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const a = R[i], b = R[j]; if (a.out || b.out || a.fall > 0 || b.fall > 0 || a.ghost > 0 || b.ghost > 0 || a.held || b.held || (a.flungBy === b.i && a.freeT > this.t) || (b.flungBy === a.i && b.freeT > this.t)) continue;
      const ds = mod(b.d - a.d + this.L / 2, this.L) - this.L / 2, dx = b.x - a.x, sc = (a.scale + b.scale) / 2, ls = 4.8 * sc, ws = 3 * sc;
      if (Math.abs(ds) > ls || Math.abs(dx) > ws || Math.abs(a.h - b.h) > 2.4) continue;
      const dir = dx === 0 ? (i % 2 ? 1 : -1) : sign(dx);
      if (a.horn > 0 && b.horn <= 0) { this.gore(a, b, dir); continue; }
      if (b.horn > 0 && a.horn <= 0) { this.gore(b, a, -dir); continue; }
      if (a.flung > 0 || b.flung > 0) { if (a.flung > 0 && b.flung <= 0 && b.i !== a.flungBy) this.hit(b, 'ram', a.flungBy, { dir }); else if (b.flung > 0 && a.flung <= 0 && a.i !== b.flungBy) this.hit(a, 'ram', b.flungBy, { dir: -dir }); continue; }
      if (a.stone > 0 && b.stone <= 0) { this.push(b, dir * 9, a.i); continue; } if (b.stone > 0 && a.stone <= 0) { this.push(a, -dir * 9, b.i); continue; }
      const tot = a.mass + b.mass, ka = b.mass / tot, kb = a.mass / tot;
      const ox = ws - Math.abs(dx), os = ls - Math.abs(ds);
      if (ox / ws < os / ls) {
        const v = Math.abs(a.v * Math.sin(a.psi) + a.vx - b.v * Math.sin(b.psi) - b.vx);
        if (a.local) { a.x -= dir * ox * ka; a.vx -= dir * 7 * ka; } if (b.local) { b.x += dir * ox * kb; b.vx += dir * 7 * kb; }
        if (!(a.bumpT > this.t)) { a.bumpT = b.bumpT = this.t + 0.35; this.emit('bump', a, { o: b, f: v }); }
      } else {
        const back = ds > 0 ? a : b, front = ds > 0 ? b : a, k = os * 0.5;
        if (back.local) back.d -= k * (front.mass / tot); if (front.local) front.d += k * (back.mass / tot);
        const dv = Math.max(0, back.v - front.v), stun = front.spin > 0 || front.flat > 0 || front.sticky > 0; // nobody gets pushed out of a spin
        // a boost or turbo into the back of a slow cart is a bump of its own, and costs no speed
        const ram = dv > 14 && !stun && (back.boosting || back.turbo > 0) && (front.local ? BP.rear(this, back, front) : front.shield <= 0 && front.bumpSafe <= 0);
        if (!ram) { if (back.local) back.v -= dv * 0.5 * (front.mass / tot) * 0.6; if (front.local && !stun) front.v += dv * 0.5 * (back.mass / tot); }
        if (dv > 4 && !(a.bumpT > this.t)) { a.bumpT = b.bumpT = this.t + 0.35; this.emit('bump', a, { o: b, f: dv }); }
      }
    }
  }
  // The beetle touches somebody: the first one goes on the horn, the rest are shoved aside.
  gore(g, o, dir) {
    if (g.load < 0 && !(g.actHit & 1) && this.canHit(o)) { this.hit(o, 'grab', g.i); return; } // someone else's cart: its own device answers with a hit
    if (g.load === o.i || (g.actHit & (2 << o.i))) return; g.actHit |= 2 << o.i; g.actPay += 0.25; this.push(o, dir * 18, g.i);
  }
  draft(dt) {
    for (const r of this.r) {
      if (!r.local || r.out || r.fall > 0) continue;
      let best = null, bd = 42;
      for (const o of this.r) { if (o === r || o.out) continue; const ds = mod(o.d - r.d + this.L / 2, this.L) - this.L / 2; if (ds > 4.5 && ds < bd && Math.abs(o.x - r.x) < 7) { bd = ds; best = o; } }
      const inside = best && Math.abs(best.x - r.x) < 3 && r.v > 40;
      if (inside) { r.draft = Math.min(1, r.draft + dt / 0.7); r.draftOf = best.i; if (r.draft > 0.3) this.gain(r, 0.08 * dt, 'draft'); if (r.draft >= 1 && !r.draftFull) { r.draftFull = true; this.emit('draftfull', r, {}); } }
      else {
        if (r.draftFull && best && !(r.slingT > this.t)) { r.slingT = this.t + 8; this.turbo(r, 1, 'sling'); this.gain(r, 0.3, 'sling'); this.emit('sling', r, { kite: false }); r.draft = 0; }
        r.draftFull = false; r.draft = Math.max(0, r.draft - dt * 1.6);
      }
    }
  }

  // Hazards are pure functions of race time, so every online player sees the same ones.
  moveHazards(t) {
    const T = t + 100, tr = this.track;
    for (const z of this.hazards) {
      z.px = z.x;
      switch (z.type) {
        case 'lantern': {
          const P = 6.2, q = T + z.ph + z.i * 1.1, n = Math.floor(q / P), u = q - n * P; z.cyc = n;
          z.x = (hash(z.id, n, this.seed) * 2 - 1) * tr.val('w', z.s) * 0.62; z.st = u;
          z.h = u < 3.2 ? 8.5 + Math.sin(u * 2) * 0.5 : u < 4.2 ? lerp(8.6, 1.1, (u - 3.2) ** 2) : 1.1;
          z.on = u < 5 && z.dead !== n ? 1 : 0;
          if (u >= 5 && z.boom !== n) { z.boom = n; if (z.dead !== n && this.phase !== 'countdown') { this.emit('explode', null, { s: z.s, x: z.x, h: 1, kind: 'lantern' }); for (const r of this.r) { const ds = mod(r.d - z.s + this.L / 2, this.L) - this.L / 2; if (Math.hypot(ds, r.x - z.x) < 6.5 && r.h < 6) this.hit(r, 'blast'); } } }
          break; }
        case 'bell': z.ang = Math.sin(T * 1.55 + z.ph) * 0.95; z.x = Math.sin(z.ang) * 8.2; z.h = 10 - Math.cos(z.ang) * 8.2; break;
        case 'cat': {
          const P = 3.2, n = Math.floor(T / P); z.u = T / P - n; z.x = z.side * (tr.val('w', z.s) + 5); z.rice ||= [{ n: null, age: 0, s: 0, x: 0 }];
          const q = z.rice[0]; q.age = T - n * P; if (q.n !== n) { q.n = z.n = n; q.s = z.s + hash(z.id, n, 3) * 60 - 40; q.x = (hash(z.id, n, 9) * 2 - 1) * tr.val('w', z.s) * 0.7; } // one ball at a time, its shadow shows where
          break; }
        case 'whirl': z.x = Math.sin(T * 0.8 + z.ph) * tr.val('w', z.s) * 0.62; z.cs = z.s + Math.sin(T * 0.43 + z.ph) * 26; break;
        case 'daruma': {
          const len = z.s0 - z.s1, P = len / 21, q = T / P + z.i * 0.5, n = Math.floor(q), u = q - n; z.u = u; z.cyc = n;
          z.cs = z.s0 - u * len; z.on = u > 0.02 && u < 0.98 && z.dead !== n ? 1 : 0;
          z.x = Math.sin(u * 7 + hash(z.id, n) * 6) * tr.val('w', z.cs) * 0.6; z.h = 2.1 + Math.abs(Math.sin(u * len * 0.09)) * 1.2; break; }
      }
    }
  }
  // Where a timed object is at race time t. u = seconds into its cycle, n = cycle number.
  pose(o, t, out = {}) {
    const P = CYCLE[o.type], q = (t + 100) / P + hash(this.seed, o.s), n = Math.floor(q), u = (q - n) * P, w = this.track.val('w', o.s);
    out.n = n; out.u = u; out.x = o.x; out.h = 0; out.hot = false; out.air = 0;
    if (o.type === 'frog') { // sits, crouches, then leaps to the other side
      const from = (n & 1 ? -1 : 1) * o.side * w * 0.45; out.from = from; out.x = from; out.hot = u > 2.4 && u < 3.6;
      if (u >= 3.6) { const k = u - 3.6; out.air = k; out.x = lerp(from, -from, k); out.h = Math.sin(k * Math.PI) * 9; }
    } else if (o.type === 'kettle') out.hot = u > 2.1;
    else if (o.type === 'kappa') out.hot = u > 1.3 && u < 3.3; // up out of the water
    else out.x = o.x + Math.sin((t + 100) * 0.45 + o.s) * 2;
    return out;
  }
  // Croaks, whistles and the frog's landing, which bounces everyone nearby.
  timedObjects() {
    const L = this.L, P = this._p ||= {};
    for (const o of this.objects) {
      if (!CYCLE[o.type]) continue;
      this.pose(o, this.t, P);
      const first = o.n === undefined, newN = o.n !== P.n, rose = P.hot && !o.hot;
      o.n = P.n; o.hot = P.hot;
      if (first) continue;
      if (rose) this.emit(o.type === 'frog' ? 'frogcroak' : o.type === 'kettle' ? 'kettlewhistle' : 'kappa', null, { id: o.id, s: o.s, x: P.x });
      if (!newN) continue;
      if (o.type === 'whale') this.emit('whalesnore', null, { id: o.id, s: o.s, x: P.x });
      if (o.type !== 'frog') continue;
      this.emit('frogslam', null, { id: o.id, s: o.s, x: P.x });
      for (const r of this.r) {
        if (!r.local || r.out || r.fall > 0 || r.h - r.g > 2.5) continue;
        const ds = mod(r.d - o.s + L / 2, L) - L / 2, dx = r.x - P.x, q = Math.hypot(ds, dx);
        if (q < 4.6) this.hit(r, 'frog', -1, { dir: sign(dx) });
        else if (q < 13 && !r.air && r.soar <= 0) { r.vh = 9; r.air = true; r.airT = 0; r.h += 0.15; r.trickOk = false; r.drift = 0; this.emit('froghop', r, { id: o.id }); }
      }
    }
  }
  contacts(dt) {
    const T = this.t, L = this.L, near = (a, b) => mod(b - a + L / 2, L) - L / 2;
    this.timedObjects();
    for (const r of this.r) {
      if (r.out || r.fall > 0) continue;
      const loc = r.local, sc = r.scale, low = r.h - r.g < 1.4, rs = mod(r.d, L); // rs: a cheap first look, the lists are long
      if (loc) { this.padTouch(r, low); this.giftTouch(r, rs); this.coinTouch(r, rs); }
      if (loc) for (const z of this.hazards) {
        const ds = near(r.d, z.cs ?? z.s); if (Math.abs(ds) > 60) continue;
        const dx = z.x - r.x, a = Math.abs(ds), b = Math.abs(dx);
        switch (z.type) {
          case 'lantern': if (z.on && z.h < 2.6 && a < 2.6 && b < 2.2 * sc && r.h < 4) { z.dead = z.cyc; this.emit('explode', null, { s: z.s, x: z.x, h: 1, kind: 'lantern' }); if (r.horn > 0) this.smashed(r); this.hit(r, 'blast'); } break;
          case 'bell': if (a < 2.4 && b < 2.7 * sc && r.h < 5 && !(z.hitT > T)) { z.hitT = T + 0.6; if (this.hit(r, 'bell', -1, { dir: sign(z.x - z.px) })) this.emit('gong', r, { s: z.s }); } break;
          case 'cat': for (const q of z.rice) { const e = Math.abs(near(r.d, q.s)), f = Math.abs(q.x - r.x); if (q.age > 1.05 && r.h < 2 && e < 2.4 && f < 2.3) this.hit(r, 'rice'); } break;
          case 'whirl': if (a < 2.8 && b < 2.8 * sc) this.hit(r, 'whirl'); break;
          case 'daruma': if (z.on && a < 2.9 && b < 2.9 * sc && r.h < 4.5) { if (r.horn > 0 || r.shield > 0) { z.dead = z.cyc; this.emit('smash', r, { s: z.cs, x: z.x, kind: 'daruma' }); this.smashed(r); } this.hit(r, 'daruma', -1, { dir: -sign(dx) }); } break;
        }
      }
      if (loc) for (const o of this.objects) {
        if (o.off > T) continue;
        const ds = near(r.d, o.s); if (Math.abs(ds) > 12) continue;
        const ox = o.type === 'sumo' ? this.sumoX(o) : o.x, dx = Math.abs(ox - r.x), a = Math.abs(ds), up = r.h - r.g;
        const touch = (len, wid, hi) => a < len && dx < wid * (0.5 + sc * 0.5) && up < hi;
        switch (o.type) {
          case 'drum': if (touch(2.4, 3.2, 1.6)) { o.off = T + 0.5; r.vh = 16; r.air = true; r.airT = 0; r.h += 0.2; this.turbo(r, 0.5, 'drum'); this.emit('drum', r, { id: o.id }); } break;
          case 'daikon': if (touch(2, 2.2, 1.2)) { o.off = T + 6; this.emit('smash', r, { id: o.id, s: o.s, x: o.x, kind: 'daikon' }); if (this.smashed(r)) break; if (r.in.drift && r.invuln <= 0) { this.gain(r, 0.15, 'catch'); this.emit('catch', r, {}); } else this.hit(r, 'slick'); } break;
          case 'umbrella': if (touch(2.4, 2.5, 3)) { o.off = T + 5; r.vh = 11; r.air = true; r.airT = 0; r.glide = 2.6; this.turbo(r, 0.8, 'umbrella'); this.emit('umbrella', r, { id: o.id }); } break;
          case 'sumo': if (touch(2.6, 2.8, 2.6)) {
            const thru = this.sumoOk(r); o.off = T + (thru ? 6 : 0.8);
            if (thru) { this.emit('smash', r, { id: o.id, s: o.s, x: ox, kind: 'sumo' }); if (!this.smashed(r)) this.gain(r, 0.4, 'sumo'); this.turbo(r, 0.9, 'sumo'); }
            else { this.hit(r, 'sumo', -1, { dir: -sign(ox - r.x) }); this.emit('sumo', r, { id: o.id }); }
          } break;
          case 'shoji': if (touch(1.6, this.track.val('w', o.s) * 0.31, 5)) {
            o.off = T + 5; const c = this.doorPrize(o); this.emit('smash', r, { id: o.id, s: o.s, x: o.x, kind: 'shoji', prize: c }); this.smashed(r);
            if (c === 'turbo') this.turbo(r, 1.4, 'door'); else if (c === 'confuse') this.hit(r, 'confuse'); else if (c === 'gift') { if (!r.gift) this.giveGift(r); } else this.hit(r, 'rice');
          } break;
          case 'koinobori': if (touch(2, 2.6, 3.4)) { o.off = T + 0.2; r.tube = 0.32; r.tubeX = o.x; r.turbo = Math.max(r.turbo, 1.3); r.turboMax = 1.3; this.emit('tube', r, { id: o.id }); } break;
          case 'frog': { const p = this.pose(o, T, this._p); if (!p.air && a < 4.2 && Math.abs(p.x - r.x) < 3 * (0.5 + sc * 0.5) && up < 2.6) { // up its back
            o.off = T + 0.5; r.vh = 16; r.air = true; r.airT = 0; r.h += 1.4; this.turbo(r, 0.7, 'frog'); this.emit('frogride', r, { id: o.id }); } break; }
          case 'kettle': if (touch(2.4, 2.5, 3)) {
            if (this.pose(o, T, this._p).hot) { o.off = T + 0.8; r.vh = 18; r.air = true; r.airT = 0; r.h += 0.3; this.turbo(r, 1.2, 'kettle'); this.emit('kettlepop', r, { id: o.id, s: o.s, x: o.x }); }
            else if (r.ghost <= 0 && r.soar <= 0 && r.horn <= 0 && r.surf <= 0 && r.shove <= 0) { o.off = T + 1.2; r.v *= 0.72; r.vx += (sign(r.x - o.x) || 1) * 16; this.emit('kettleclunk', r, { id: o.id, s: o.s, x: o.x }); }
          } break;
          case 'whale': { const x = this.pose(o, T, this._p).x; if (a < 5.5 && Math.abs(x - r.x) < 3.4 * (0.5 + sc * 0.5) && up < 3.4) { o.off = T + 4; r.soar = Math.max(r.soar, 1.15); r.vh = 0; r.air = true; this.turbo(r, 1.5, 'whale'); this.emit('whale', r, { id: o.id, s: o.s, x }); } break; }
          case 'kappa': if (touch(2.4, 2.4, 3) && this.pose(o, T, this._p).hot && !r.finished) {
            const set = GIFT_KEYS.filter((g) => g !== r.gift && (r.place > 1 || (g !== 'rocket' && g !== 'kite')));
            o.off = T + CYCLE.kappa; this.emit('kappaswap', r, { id: o.id, s: o.s, x: o.x }); this.giveGift(r, set[Math.floor(hash(this.seed, o.s, this._p.n, r.i) * set.length)]);
          } break;
          case 'pins': if (touch(1.6, 1.7, 2)) {
            o.off = T + 7; r.pins = r.pinG === o.group && T - r.pinT < 1.2 ? r.pins + 1 : 1; r.pinG = o.group; r.pinT = T;
            this.emit('smash', r, { id: o.id, s: o.s, x: o.x, kind: 'pin', n: r.pins }); if (o.j === 0) this.smashed(r);
            if (r.pins === 3) { this.turbo(r, 1.2, 'strike'); this.emit('strike', r, {}); }
          } break;
        }
      }
    }
  }
  // Pads, gift boxes and coins have their own small functions: inside the long one above the compiler gave up and made garbage on every step.
  padTouch(r, low) {
    const T = this.t, L = this.L, A = this.pads;
    for (let i = 0; low && i < A.length; i++) { const p = A[i]; if (Math.abs(r.x - p.x) < 2.7 && Math.abs(mod(p.s - r.d + L / 2, L) - L / 2) < 3.4 && !(r.padT > T) && !(r.turbo > 0.3)) { r.padT = T + 0.4; this.turbo(r, 1.0, 'pad'); this.emit('pad', r, {}); } }
  }
  giftTouch(r, rs) {
    const T = this.t, L = this.L, sc = r.scale, A = this.gifts;
    for (let i = 0; i < A.length; i++) { const g = A[i]; if (Math.abs(g.s - rs) < 3 && g.off < T && r.h - r.g < 3.2 && Math.abs(mod(g.s - r.d + L / 2, L) - L / 2) < 2.6 && Math.abs(r.x - g.x) < 1.9 * sc + 0.4) {
      g.off = T + 3.5; this.emit('box', r, { id: g.id, s: g.s, x: g.x });
      if (!r.gift && !r.finished) this.giveGift(r);
    } }
  }
  coinTouch(r, rs) { // in a race everybody finds their own coins; only what the player here takes disappears
    const T = this.t, L = this.L, A = this.coins, own = this.mode !== 'coins', hide = !own || r.kind === 'human';
    for (let i = 0; i < A.length; i++) { const c = A[i]; if (Math.abs(c.s - rs) < 3 && (hide ? c.off : c.taken[r.i]) < T && r.h - r.g < 4 && Math.abs(mod(c.s - r.d + L / 2, L) - L / 2) < 2.4 && Math.abs(r.x - c.x) < 2.1) { if (hide) c.off = T + (own ? 12 : COIN_BACK); else c.taken[r.i] = T + 12; r.coins++; this.gain(r, 0.02, 'coin'); this.emit('coin', r, { id: c.id, s: c.s, x: c.x }); } }
  }
  sumoX(o) { return Math.sin((this.t + 100) * 0.9 + o.id) * this.track.val('w', o.s) * 0.5; }
  doorPrize(o) { const n = Math.floor((this.t + 100) / 15), a = ['turbo', 'gift', hash(n, this.seed) < 0.5 ? 'confuse' : 'rice'], k = Math.floor(hash(n, o.s, this.seed) * 6); const perm = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]][k]; return a[perm[o.door]]; }

  // Beetle and koi go through things and are paid for it.
  smashed(r) { if (r.horn <= 0 && r.surf <= 0) return false; if (r.horn > 0) { r.actN++; r.actPay += 0.25; } this.gain(r, 0.08, 'smash'); return true; }

  // Rows of four coins on the good line: inside of the bends, over the ramps, about 90 m apart.
  goodLine(track) {
    const f = track.f, L = this.L; let id = 0;
    const row = (s, x, c, F) => { for (let k = 0; k < 4; k++) { const i = track.idx(s + k * 4.5); this.coins.push({ id: id++, s: mod(s + k * 4.5, L), x: c + clamp(x, 2 - F.wl[i], F.wr[i] - 2), off: -99, taken: new Float32Array(this.nR).fill(-99) }); } };
    for (let s = 45; s < L - 40; s += 90) {
      let at = s, top = 0; for (let j = -30; j <= 30; j += 6) { const i = track.idx(s + j), q = Math.abs(f.k[i]) + (f.ramp[i] > 0.4 && f.ramp[i] < 2.6 ? 0.02 : 0); if (q > top && f.floor[track.idx(s + j + 14)]) { top = q; at = s + j; } }
      const i = track.idx(at + 7); if (f.floor[track.idx(at)] && f.floor[track.idx(at + 14)]) row(at, f.curl[i] > 0.01 || f.ramp[i] > 0.2 ? 0 : clamp(f.k[i] * 420, -0.6, 0.6) * f.w[i], 0, f);
    }
    for (const b of track.branches) for (let q = 0.25; q < 0.85; q += 90 / (b.s1 - b.s0)) { const s = b.s0 + q * (b.s1 - b.s0); if (b.f.floor[track.idx(s)] && b.f.floor[track.idx(s + 14)]) row(s, 0, b.n * LANE, b.f); }
  }

  // Which gift: p = 0 for the leader, 1 far behind. Weights add up to 10 at both ends, so read them as x 10 %.
  rollGift(p, last, q) {
    const w = this._w ||= new Float32Array(7);
    w[0] = 1 + 1.4 * p; w[1] = 2 - 0.5 * p; w[2] = 2.3 * p; w[3] = 2.8 - 2.5 * p; w[4] = 2.2 - 1.4 * p; w[5] = 2 - 1.6 * p; w[6] = 2.3 * p;
    let sum = 0; for (let i = 0; i < 7; i++) { if (GIFT_KEYS[i] === last) w[i] = 0; sum += w[i]; }
    q *= sum; for (let i = 0; i < 7; i++) { q -= w[i]; if (q <= 0 && w[i] > 0) return GIFT_KEYS[i]; } return 'turbo';
  }
  giveGift(r, force) {
    let n = -1, lead = r.d; for (const q of this.r) if (!q.out) { n++; if (q.d > lead) lead = q.d; }
    const gap = lead - r.d, p = r.place === 1 ? 0 : 0.4 * clamp((r.place - 1) / Math.max(1, n), 0, 1) + 0.6 * clamp(gap / 350, 0, 1);
    let g = force || (this.bout ? RG.RING_GIFTS[Math.floor(this.rand() * RG.RING_GIFTS.length)] : this.rollGift(p, r.lastGift, this.rand())); if (g === 'kite' && this.targets(r, 200)[0] < 0) g = 'turbo';
    r.gift = r.lastGift = g; r.giftN = g === 'temari' ? 3 : g !== 'turbo' || force || this.bout ? 1 : gap > 450 ? 3 : gap > 250 ? 2 : 1; r.giftRoll = 0.5; this.emit('gift', r, { gift: g });
  }
  // aim: 1 forward, -1 back, 0 = what this gift does by itself.
  useGift(r, aim = 0) {
    const g = r.gift, dir = AIM[g] ? aim || AIM[g] : 0; r.giftN--; if (r.giftN <= 0) r.gift = null;
    let tg = [];
    if (g === 'temari') tg = [Math.round((Math.tan(r.psi) * 0.9 + r.steer * 0.05) * 1000), Math.round((r.v + (dir > 0 ? 45 : -25)) * 10)];
    else if (g === 'kite') { if (dir > 0) tg = this.targets(r, 200); }
    else if (g === 'rocket' && dir > 0) tg = this.targets(r, 420);
    this.spawnGift(r, g, tg, dir);
  }
  // The next cart ahead in range that has not just been hit.
  targets(r, range = 420) {
    let b = -1, bd = range; for (const o of this.r) { const ds = o.d - r.d; if (o !== r && !o.out && !o.finished && o.fall <= 0 && !(o.mercy > 1) && ds > 2 && ds < bd) { bd = ds; b = o.i; } }
    return [b];
  }
  spawnGift(r, g, tg, aim = 0) {
    this.emit('use', r, { gift: g, tg, d: r.d, x: r.x, aim });
    switch (g) {
      case 'turbo': if (r.local) this.turbo(r, 1.8, 'gift'); break;
      case 'shield': r.shield = 8; SK.dropLeaf(this, r); break;
      case 'rocket': this.rockets.push({ id: this.nextId++, d: r.d + 3 * (aim < 0 ? -1 : 1), x: r.x, h: 1.6 + r.h, v: aim < 0 ? 0 : Math.max(r.v, 60) + 10, owner: r.i, target: tg[0] ?? -1, t: 0, back: aim < 0, sure: false }); break;
      case 'temari': { const slope = (tg[0] || 0) / 1000, v = (tg[1] ?? 1100) / 10; this.balls.push({ id: this.nextId++, d: r.d + 3 * (aim < 0 ? -1 : 1), x: r.x, h: r.h + 1, v, vx: slope * v, owner: r.i, t: 0, n: 3, back: aim < 0, sure: false }); break; }
      case 'mochi': { const fwd = aim > 0; this.mochis.push({ id: this.nextId++, d: r.d + (fwd ? 45 + r.v * 0.8 * 0.5 : -5), x: fwd ? r.x + this.inRoad(r.d + 45, r.x, r.x - laneOf(r.x) * LANE + r.steer * 4) - (r.x - laneOf(r.x) * LANE) : r.x, sd: r.d, sx: r.x, owner: r.i, t: 0, fly: fwd ? 0.8 : 0 }); break; }
      case 'gong': this.ringGong(r); break;
      case 'kite': if (aim < 0 || !this.r[tg[0]]) { if (r.local) this.turbo(r, 1.2, 'gift'); } else { r.hook = 2.2; r.hookTo = tg[0]; r.boosting = false; this.emit('hook', r, { o: this.r[tg[0]] }); } break;
    }
  }
  ringGong(r) {
    const near = (d) => Math.abs(mod(d - r.d + this.L / 2, this.L) - this.L / 2);
    for (const l of [this.rockets, this.balls, this.fires]) for (const q of l) if (near(q.d) < 22 && Math.abs(q.x - r.x) < 60 && !(l === this.fires && q.owner === r.i)) q.dead = true;
    SK.dropLeaf(this, r);
    for (const o of this.r) {
      if (o === r || o.out) continue; const ds = near(o.d), dx = o.x - r.x; if (ds > 22 || Math.abs(dx) > 60) continue;
      if (o.hook > 0 && o.hookTo === r.i) this.unhook(o, 'cut');
      if (o.act > 0 && o.dive <= 0 && (o.char.id === 'crane' || o.char.id === 'koi' || o.char.id === 'dragon')) SK.stop(this, o);
      if (ds < 16) this.hit(o, 'gong', r.i, { dir: sign(dx) });
    }
  }
  // null when the second or first tap was accepted, else the reason why not (yet).
  useAbility(r) {
    if (r.finished) return 'low';
    if (r.act > 0) {
      if (r.char.id !== 'tanuki' && (r.spin > 0 || r.flat > 0 || r.held)) return 'stun';
      return r.actT <= 0.25 && r.char.id !== 'dragon' && r.char.id !== 'tanuki' ? null : SK.second(this, r) ? null : 'wait';
    }
    if (this.rule !== 'cool' && r.ki < SK.SKILL_COST) return 'low';
    if (r.skCool > 0) return 'cool';
    if (r.spin > 0 || r.fall > 0 || r.flat > 0 || r.held || r.flung > 0 || r.hook > 0) return 'stun';
    this.spend(r, SK.SKILL_COST); const tgt = r.char.id === 'tanuki' ? SK.leafTarget(this, r) : -1, o = this.r[tgt];
    if (S2.IDS.has(r.char.id)) this.runAbility(r, ...S2.aim(this, r)); else this.runAbility(r, tgt, o ? o.d : 0, o ? o.x : 0); return null;
  }
  runAbility(r, tgt, td, tx) { SK.start(this, r, tgt, td, tx); }
  // A second tap that came over the net: replay it here.
  runSkill2(r, tgt, n, m) { this.emit('skill2', r, { tgt, d: r.d, x: r.x, n, m }); SK.finish(this, r, tgt, n, m); }
  splash(r) {
    this.emit('splash', r, {});
    for (const o of this.r) if (o !== r && !o.out && Math.abs(mod(o.d - r.d + this.L / 2, this.L) - this.L / 2) < 9 && Math.abs(o.x - r.x) < 40) { this.push(o, sign(o.x - r.x) * 20, r.i); if (o.local && this.canHit(o) && o.shield <= 0) o.v *= 0.86; }
  }

  projectiles(dt) {
    const L = this.L, near = (a, b) => mod(b - a + L / 2, L) - L / 2; let gone = false;
    const keep = (q) => { const c = laneOf(q.x) * LANE, g = this.track.idx(q.d), F = this.track.F(q.x); return clamp(q.x, c - F.wl[g] + 0.6, c + F.wr[g] - 0.6); };
    const strike = (q, kind) => { for (const r of this.r) if (r.i !== q.owner && !r.out && r.fall <= 0 && Math.abs(near(q.d, r.d)) < 2.6 && Math.abs(q.x - r.x) < (kind === 'ball' ? 1.6 : 1.9) * Math.min(1.4, r.scale) && Math.abs(q.h - r.h) < (kind === 'ball' ? 2.6 : 3.4) && !r.held && r.ghost <= 0) { q.dead = true; if (kind === 'ball' && r.local) q.hit = true; this.hit(r, kind, q.owner, q); return; } };
    for (const q of this.rockets) {
      q.t += dt; q.v = q.back ? damp(q.v, -38, 3, dt) : damp(q.v, 128, 3, dt);
      const tg = this.r[q.target];
      if (tg && !tg.out && tg.fall <= 0) {
        const ds = near(q.d, tg.d);
        if (laneOf(tg.x) !== laneOf(q.x)) { const b = this.track.branches[(laneOf(tg.x) || laneOf(q.x)) - 1], s = mod(q.d, L); if (b && (laneOf(tg.x) ? s >= b.s0 : s >= b.s1)) q.x = laneOf(tg.x) * LANE; } // follow it down the side road
        else q.x += clamp((tg.x - q.x) * 6, -19, 19) * dt * smooth(0, 0.35, q.t); q.h = damp(q.h, tg.h + 1.2 + Math.max(0, ds) * 0.02, 5, dt);
        if (q.back ? ds > 6 : ds < -6) q.target = -1; // missed
      } else q.h = damp(q.h, this.track.val('ramp', q.d, q.x) + 1.4, 3, dt);
      q.d += q.v * dt; strike(q, 'blast');
      for (const m of this.mochis) if (m.fly <= 0 && Math.abs(near(q.d, m.d)) < 2.4 && Math.abs(q.x - m.x) < 1.8) { q.dead = m.dead = gone = true; }
      if (q.t > (q.back ? 3 : 7)) q.dead = true;
      q.x = keep(q);
      if (q.dead) { gone = true; this.emit('explode', null, { s: q.d, x: q.x, h: q.h, kind: 'rocket' }); }
    }
    for (const q of this.balls) {
      q.t += dt; q.d += q.v * dt; q.x += q.vx * dt; q.h = this.track.val('ramp', q.d, q.x) + 1 + Math.abs(Math.sin(q.t * 6.5)) * 1.3; const x = keep(q);
      if (x !== q.x) { q.x = x; if (this.track.val('curl', q.d, q.x) < 0.01) { q.vx = -q.vx; if (--q.n <= 0) q.dead = true; } else q.vx = 0; }
      strike(q, 'ball'); for (const m of this.mochis) if (m.fly <= 0 && Math.abs(near(q.d, m.d)) < 2.4 && Math.abs(q.x - m.x) < 1.8) q.dead = m.dead = gone = true;
      if (q.t > 3.5) q.dead = true; if (q.dead) { gone = true; this.emit('explode', null, { s: q.d, x: q.x, h: q.h, kind: 'ball' }); }
    }
    for (const m of this.mochis) {
      if (m.fly > 0) { m.fly -= dt; continue; }
      m.t += dt; if (m.t > 45) m.dead = true;
      for (const r of this.r) if (!m.dead && r.local && !r.out && !r.held && r.h - r.g < 1.5 && r.flung <= 0 && (r.i !== m.owner || m.t > 1) && Math.abs(near(r.d, m.d)) < 2.3 && Math.abs(r.x - m.x) < 2.2) { if (r.ghost > 0) continue; m.dead = true; this.hit(r, 'mochi', r.i === m.owner ? -1 : m.owner); this.emit('splat', r, { s: m.d, x: m.x }); }
      if (m.dead) gone = true;
    }
    for (const m of this.fires) {
      m.t += dt; if (m.t > m.life) m.dead = true; if (m.dead) { gone = true; continue; }
      for (const r of this.r) if (r.local && !r.out && r.h - r.g < 2 && Math.abs(near(r.d, m.d)) < 3 && Math.abs(r.x - m.x) < 2.6) {
        if (r.i === m.owner) { if (!m.used) { m.used = true; r.turbo = Math.min(2.9, r.turbo + m.push); r.turboMax = Math.max(r.turboMax, r.turbo); r.turboKind = 'fire'; r.strong = Math.max(r.strong, r.turbo); } }
        else { const g = this.r[m.owner]; if (!(g.roadHit & (1 << r.i))) { g.roadHit |= 1 << r.i; this.hit(r, 'toast', m.owner); } }
      }
    }
    if (gone) for (let k = 0; k < 4; k++) { const key = LISTS[k]; this[key] = this[key].filter((q) => !q.dead); }
  }

  // Two carts change order close together and it holds: a pass.
  passes(dt) {
    const n = this.nR, R = this.r, T = this.t; if (this.phase !== 'race') return;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = R[i], b = R[j], k = i * n + j, ds = a.d - b.d, now = ds > 0 ? 1 : -1;
      if (this.ord[k] === now) { this.ordT[k] = 0; continue; }
      if (!this.ord[k] || T < 1 || a.finished || b.finished || a.out || b.out || a.held || b.held || a.fall > 0 || b.fall > 0 || a.flung > 0 || b.flung > 0 || a.noPass > T || b.noPass > T || (this.ordT[k] === 0 && Math.abs(ds) > 15)) { this.ord[k] = now; this.ordT[k] = 0; continue; }
      if ((this.ordT[k] += dt) < 0.6) continue;
      this.ord[k] = now; this.ordT[k] = 0; const r = now > 0 ? a : b, o = now > 0 ? b : a, q = r.i * n + o.i;
      if (T - this.passed[q] > 10) { this.passed[q] = T; this.gain(r, 0.2, 'pass'); }
      this.grudge(o, r, 1); this.emit('pass', r, { o });
    }
  }

  // Something dangerous went by with little room. It counts when no hit follows within 0.4 s. In the air the crane is paid for what lies under her.
  graze(r, what, ds, rel, dx, rad) {
    if (ds > 0 || ds + rel <= 0) return; // it went by in this very step
    const c = Math.abs(dx);
    if (r.soar > 0 && r.act > 0 && r.char.id === 'crane') { if (c < rad + 2.5 && r.actN < 5) { r.actN++; this.gain(r, 0.08, 'over'); this.emit('over', r, { what, n: r.actN }); } return; }
    if (c <= rad || c > rad + 1.6 || r.v < 50 || r.nearAt || r.nearT > this.t || r.ghost > 0 || r.soar > 0 || r.held) return;
    r.nearAt = this.t + 0.4; r.nearWhat = what;
  }
  nearMiss(dt) {
    const T = this.t, L = this.L, near = (a, b) => mod(b - a + L / 2, L) - L / 2;
    for (const r of this.r) {
      if (!r.local || r.out || r.fall > 0 || r.finished) continue;
      if (r.nearAt && T >= r.nearAt) { r.nearAt = 0; r.nearT = T + 1.1; this.gain(r, 0.15, 'near'); this.emit('near', r, { what: r.nearWhat }); }
      const v = r.v * dt * 1.02, sc = r.scale;
      for (const z of this.hazards) {
        const q = z.type === 'cat' ? z.rice[0] : z, ds = near(r.d, z.type === 'cat' ? q.s : z.cs ?? z.s); if (ds > 0 || ds < -4) continue;
        if (z.type === 'cat' ? q.age < 1.05 : z.type === 'lantern' ? !z.on || z.h > 2.6 : z.type === 'daruma' && !z.on) continue;
        this.graze(r, z.type, ds, z.type === 'daruma' ? v + 21 * dt : v, q.x - r.x, (z.type === 'lantern' ? 2.2 : z.type === 'cat' ? 2.3 : 2.8) * sc);
      }
      for (const o of this.objects) if (o.type === 'daikon' || o.type === 'sumo' || o.type === 'frog') { const ds = near(r.d, o.s); if (ds > 0 || ds < -4 || (o.off > T && T - o.off > -5)) continue; this.graze(r, o.type, ds, v, (o.type === 'sumo' ? this.sumoX(o) : o.type === 'frog' ? this.pose(o, T, this.tmp).x : o.x) - r.x, o.type === 'daikon' ? 2.2 : 2.9); }
      for (const m of this.mochis) if (m.fly <= 0) this.graze(r, 'mochi', near(r.d, m.d), v, m.x - r.x, 2.2);
      for (const q of this.rockets) if (q.owner !== r.i) { const ds = near(r.d, q.d), w = v - q.v * dt; if (w > 0) this.graze(r, 'rocket', ds, w, q.x - r.x, 1.9 * sc); else this.graze(r, 'rocket', -ds, -w, q.x - r.x, 1.9 * sc); }
      for (const q of this.balls) if (q.owner !== r.i) { const ds = near(r.d, q.d), w = v - q.v * dt; if (w > 0) this.graze(r, 'ball', ds, w, q.x - r.x, 1.9 * sc); else this.graze(r, 'ball', -ds, -w, q.x - r.x, 1.9 * sc); }
      for (const o of this.r) if (o !== r && !o.out && r.v - o.v > 8) this.graze(r, 'cart', near(r.d, o.d), (r.v - o.v) * dt * 1.02, o.x - r.x, r.soar > 0 ? 2 : 1.5 * (sc + o.scale));
    }
  }

  // Everything that is about to hurt r: at most two, the nearest first. An event when something new starts.
  watch(r) {
    const L = this.L, S = this.tmp; r.threatN = 0; if (r.out || r.finished || r.fall > 0) return;
    const add = (by, kind, eta, ahead) => {
      const k = (r.i * this.nR + by) * THREATS.length + THREATS.indexOf(kind); if (this.t - this.seen[k] > 1) this.emit('danger', r, { by, kind, eta, ahead }); this.seen[k] = this.t;
      const A = r.threats, n = r.threatN; let i = n; while (i > 0 && A[i - 1].eta > eta) i--; if (i > 1) return;
      const q = A[1]; if (i === 0) { A[1] = A[0]; A[0] = q; } q.by = by; q.kind = kind; q.eta = eta; q.ahead = ahead; r.threatN = Math.min(2, n + 1);
    };
    S2.watchSelf(this, r, add);
    for (const q of this.rockets) { const ds = mod(r.d - q.d + L / 2, L) - L / 2; if (q.target === r.i && ds > 0) { const e = ds / Math.max(12, q.v - r.v); if (e < 2.5) add(q.owner, 'rocket', e, false); } else if (q.back && q.owner !== r.i && ds < 0 && ds > -200 && Math.abs(q.x - r.x) < 4) add(q.owner, 'rocket', -ds / (r.v - q.v), true); }
    for (const q of this.balls) if (q.owner !== r.i && laneOf(q.x) === laneOf(r.x)) { const ds = mod(r.d - q.d + L / 2, L) - L / 2, dv = q.v - r.v; if (ds * dv > 0) { const e = ds / dv; if (e < 2 && Math.abs(q.x + q.vx * e - r.x) < 3.6) add(q.owner, 'ball', e, ds < 0); } }
    for (const o of this.r) {
      if (o === r || o.out) continue;
      if (o.hook > 0 && o.hookTo === r.i) add(o.i, 'kite', Math.max(0.1, (r.d - o.d - 6) / 36), false);
      if (S2.IDS.has(o.char.id)) { S2.watch(this, r, o, add); continue; }
      if (o.act <= 0 && o.breath <= 0) continue; const ds = mod(r.d - o.d + L / 2, L) - L / 2, dx = r.x - o.x, dv = Math.max(6, o.v - r.v);
      if (r.leafBy === o.i) add(o.i, 'leaf', Math.max(0, o.act), ds < 0);
      else if (o.surf > 0) { if (ds > -1 && ds < 45 && Math.abs(dx) < 8) add(o.i, 'wave', Math.max(0, (ds - 9) / dv), false); }
      else if (o.horn > 0) { if (ds > -4 && ds < 45 && Math.abs(dx) < 8 && o.load < 0) add(o.i, 'horn', Math.max(0, (ds - 6) / dv), false); }
      else if (o.ghost > 0) { if (ds > -2 && ds < 45 && Math.abs(dx) < 6) add(o.i, 'ghost', Math.max(0, (ds - 3) / dv), false); }
      else { const q = SK.fireLane(this, o, S); if (q) { const a = mod(r.d - q.d + L / 2, L) - L / 2; if (a > 0 && a < q.len + 8 && Math.abs(r.x - q.x - q.m * a) < q.w + 2.5) add(o.i, 'fire', o.breath > 0 ? 0 : Math.max(0.05, o.act), false); } else if (SK.ring(this, o, S)) { const a = mod(r.d - S.d + L / 2, L) - L / 2; if (a > -6 && a < 45 && Math.abs(r.x - S.x) < 9) add(o.i, 'ring', o.dive > 0 ? o.dive : Math.max(0.35, (a - 4.5) / dv), false); } }
    }
  }

  modeStep(t) {
    if (this.mode === 'confusion' && this.phase === 'race') {
      const n = Math.floor((t - 5) / RULE_EVERY);
      if (n >= 0 && n !== this.ruleN) {
        this.ruleN = n; let k = Math.floor(hash(this.seed, n, 77) * RULE_KEYS.length); const p = n > 0 ? Math.floor(hash(this.seed, n - 1, 77) * RULE_KEYS.length) : -1; if (k === p) k = (k + 1) % RULE_KEYS.length;
        this.rule = RULE_KEYS[k]; this.emit('rule', null, { rule: this.rule });
        if (this.rule === 'gifts') for (const r of this.r) if (r.local && !r.finished) this.giveGift(r);
        if (this.rule === 'swap' && this.host) {
          const a = this.r.filter((r) => !r.finished && !r.out && r.fall <= 0).sort((p, q) => q.d - p.d);
          if (a.length > 1) { const p = a[0], q = a[a.length - 1]; if (p.d - q.d < this.L) { const d = p.d, x = p.x; this.emit('ends', null, { a: [{ i: p.i, d: q.d, x: q.x }, { i: q.i, d, x }] }); p.noPass = q.noPass = t + 1; if (p.local) { p.d = q.d; p.x = q.x; } if (q.local) { q.d = d; q.x = x; } this.emit('swapped', p, { o: q }); this.emit('swapped', q, { o: p }); } }
        }
      }
    }
    if (this.mode === 'knockout' && this.phase === 'race') {
      const n = Math.floor((t - 10) / KNOCK_EVERY);
      if (n > this.knockN) { this.knockN = n; const a = this.r.filter((r) => !r.out && this.host).sort((p, q) => p.d - q.d); if (a.length > 1) { const z = a[0]; z.out = true; z.outPlace = a.length; z.time = t; this.emit('out', z, { place: a.length }); if (a.length === 2) this.finish(a[1]); } }
    }
    if (this.mode === 'coins' && this.phase === 'race' && t >= COIN_TIME) { this.r.forEach((r) => this.finish(r)); }
    if (this.bout) RG.step(this); TW.step(this);
    if (this.phase === 'race') {
      const live = this.r.filter((r) => (r.kind === 'human' || r.kind === 'remote') && !r.out);
      const all = live.length ? live.every((r) => r.finished) : this.r.every((r) => r.finished || r.out);
      if (all) { this.phase = 'done'; this.doneT = t; this.emit('done', null, {}); }
    }
  }
  rank() {
    const a = [...this.r];
    a.sort((p, q) => {
      if (this.bout) return RG.compare(p, q);
      if (this.mode === 'coins') return q.coins - p.coins || q.d - p.d;
      if (this.mode === 'conquer') return q.rice - p.rice || q.d - p.d;
      if (p.out !== q.out) return p.out ? 1 : -1;
      if (p.out && q.out) return p.outPlace - q.outPlace;
      if (p.finished && q.finished) return p.time - q.time;
      if (p.finished !== q.finished) return p.finished ? -1 : 1;
      return q.d - p.d;
    });
    a.forEach((r, i) => { if (!r.finished || this.mode === 'coins' || this.mode === 'conquer') { if (r.place !== i + 1 && this.phase === 'race' && this.t > 2) this.emit(i + 1 < r.place ? 'up' : 'down', r, { place: i + 1 }); } r.place = i + 1; });
    this.order = a;
  }
  // Finishing order with estimated times for carts still on the road.
  results() {
    return this.order.map((r) => ({ ...(this.bout && { lives: r.lives, bumps: r.bumps }), i: r.i, name: r.name, char: r.giant || r.char.id, kind: r.kind, place: r.place, coins: r.coins, rice: r.rice, out: r.out, best: r.best, laps: r.laps,
      time: r.finished ? r.time : this.mode === 'coins' || this.mode === 'conquer' || r.out ? r.time : this.t + (this.laps * this.L - r.d) / 64, est: !r.finished }));
  }
}
