// Ties a running Sim to the Net: my carts out, everybody else's in. Each device decides everything about the carts it drives.
import { clamp, mod } from './core.js';
import { NET_V } from '../server/logic.js';
import { DT, COUNTDOWN } from './sim.js';
import { dropLeaf } from './skills.js';
import * as BP from './bump.js';
import * as TW from './twists.js';
import * as RG from './ring.js';
import * as CQ from './conquer.js';
import * as BS from './boss.js';
import * as S2 from './skills2.js';
import { BUMPERS, PAINTS, HORNS } from './roster.js';

const TIMED = ['spin', 'sticky', 'slick', 'confuse', 'invuln', 'ghost', 'soar', 'horn', 'breath', 'shield', 'turbo', 'glide', 'stall', 'tube']; // flag bits 0..13
// 14 boosting, 15 and 16 drift, 17 mercy, 18 falling, 19 act, 20 held, 21 surf, 22 hook, 23 stone, 24 flat, 25 shove, 26 wobble
export { NET_V };
const GIFT = [null, 'turbo', 'temari', 'rocket', 'mochi', 'shield', 'gong', 'kite'];
const SAY = new Set(['shieldpop', 'shrug', 'driftgold', 'fall', 'rescue', 'trick', 'strike', 'gong', 'spill', 'rocketstart', 'sling', 'leafoff', 'flungland', 'hookoff', 'catch', 'shove', 'pinball', 'ringout', 'lantern', 'parcelbang', 'bounceback']); // shown and heard on the other devices
const THING = new Set(['smash', 'drum', 'umbrella', 'tube', 'sumo']);
const KITS = [BUMPERS, PAINTS, HORNS].map((o) => Object.keys(o)), KIT = ['bumper', 'paint', 'horn']; // message P carries indexes into these
const I = Math.round, SEND_MS = 100, SOON_MS = 50, WAIT_LAST = 60;

export class NetRace {
  constructor(net, start) { this.net = net; this.info = start || net?.race; this.me = this.info.me; this.final = null; this.own = this.info.grid.map((g) => (g.id < 0 ? -1 : g.id)); this.out = []; this.tSend = 0; this.clk = null; this.alpha = 0; }
  // Racer definitions in grid order. `mine` is merged into my own cart: { assist, autoGas }.
  racers(mine = {}) { return this.info.grid.map((g) => ({ char: g.char, name: g.name || undefined, boss: g.boss, kind: g.kind, skill: g.skill, netId: g.id, ...(g.kind === 'human' ? mine : {}) })); }
  attach(sim) {
    this.sim = sim; sim.host = false; sim.online = true; this.n0 = 0; this.dead = sim.hazards.map((z) => z.dead);
    for (const r of sim.r) if (r.kind === 'ai') r.local = false;
    this.said = sim.r.map(() => '0,-1,-1,0,0'); this.rate = sim.r.map((r) => ({ d: r.d, x: r.x, dv: 0, xv: 0 })); // true speed along and across the road
    this.net.send(['loaded']);
    const mine = sim.r.find((r) => r.kind === 'human'); if (mine) this.say(['P', mine.i, ...KIT.map((k, n) => Math.max(0, KITS[n].indexOf(mine.kit[k])))]); // goes out with the first step
    return this;
  }
  detach() { this.sim = null; }
  get waiting() { return !this.info.at; } // still loading somewhere
  time() { return (this.net.now() - this.info.at) / 1000 - COUNTDOWN; }
  // How many 120 Hz steps this frame needs so that the race clock matches everybody else's. Also sets `alpha` for smooth drawing.
  steps(max = 90) {
    if (!this.sim || !this.info.at) return 0;
    const w = performance.now() / 1000, goal = this.time(), dt = this.clk == null ? 0 : w - this.wall; this.wall = w;
    if (this.clk == null || Math.abs(goal - this.clk - dt) > 0.4) this.clk = goal; else this.clk += dt + clamp(goal - this.clk - dt, -dt * 0.05, dt * 0.05);
    const n = (this.clk - this.sim.t) / DT; this.alpha = n - Math.floor(n);
    return clamp(Math.floor(n), 0, max);
  }
  beforeStep() {
    const sim = this.sim; if (!sim) return;
    if (this.info.lost && !this.alone) { this.alone = true; this.setOwn(sim.r.map(() => this.me), this.me); }
    if (this.net.race === this.info && this.net.q.length) { const q = this.net.q; this.net.q = []; for (const m of q) this.take(m); }
    this.n0 = sim.events.length;
  }
  afterStep() {
    const sim = this.sim; if (!sim) return;
    for (let k = Math.min(this.n0, sim.events.length); k < sim.events.length; k++) this.tell(sim.events[k]);
    sim.hazards.forEach((z, k) => { if (z.dead !== this.dead[k]) { this.dead[k] = z.dead; this.say(['z', this.info.grid.findIndex((g) => g.id === this.me), k, z.dead]); } });
    sim.r.forEach((r, i) => { const q = this.rate[i], a = (r.d - q.d) / DT, b = (r.x - q.x) / DT; q.d = r.d; q.x = r.x; if (Math.abs(a) < 120) q.dv += (a - q.dv) * 0.2; if (Math.abs(b) < 60) q.xv += (b - q.xv) * 0.2; });
    sim.r.forEach((r, i) => { if (!r.local) return; const q = CQ.state(r), k = q.join(); if (k !== this.said[i]) { this.said[i] = k; this.say(['q', i, ...q]); } }); // whom my carts follow, and their rice
    this.finish();
    if (this.alone || this.info.over) { this.out.length = 0; return; }
    const now = performance.now(), gap = now - this.tSend, busy = this.net.players.some((p) => !p.me && p.racing && !p.away), mine = this.own.includes(this.me);
    if (gap >= (this.out.length ? SOON_MS : !busy || !mine || sim.phase === 'countdown' ? 1000 : (this.net.rateMs || SEND_MS) - 4)) this.flush(now);
  }
  flush(now) {
    const net = this.net; if (!net.live) { this.tSend = now; return; } // events wait, see Net 'resume'
    const slow = net.ws?.bufferedAmount > 6000, carts = slow ? [] : this.sim.r.filter((r) => r.local && !r.out && this.sim.phase !== 'countdown').map((r) => pack(r, this.rate[r.i])), n = net.sent.length;
    for (const e of this.out) net.sent.push(e);
    net.send(['x', I(this.sim.t * 1000), carts, this.out, n]); this.out = []; this.tSend = now;
  }
  say(e) { this.out.push(e); }

  /* ---- sim events that others need to know ---- */
  tell(e) {
    const r = e.r, i = r ? r.i : -1, sim = this.sim;
    if (sim.bout && e.type === 'out') { if (r.local) this.say(['e', i, 'lantern', 0, -1]); return; }
    if (sim.host) { // only the host calls these, for any cart
      if (e.type === 'out') return this.say(['O', i, e.place, I(e.t * 1000)]);
      if (e.type === 'ends') this.tEnds = e.t;
      if (e.type === 'ends') return this.say(['W', e.a[0].i, e.a]);
      if (e.type === 'finish' && sim.mode === 'knockout') return this.say(['F', i, I(e.time * 1000), CQ.purse(sim, r), []]);
    }
    // the twists: the host drops the parcel and runs the fork, the holder's device passes it on
    if (e.type === 'parcel') { if (e.from < 0) { if (sim.host) this.say(['D', e.to, I(e.end * 1000)]); } else if (sim.r[e.from].local) this.say(['Q', e.from, e.to, I(e.t * 1000)]); return; }
    if (e.type === 'fate' || e.type === 'fatepick') { if (sim.host) { const f = sim.fate; this.say(['T', i < 0 ? 0 : i, I(f.d * 100), TW.FATES.indexOf(f.a), TW.FATES.indexOf(f.b), f.pick ? TW.FATES.indexOf(f.pick) : -1, I(f.end * 1000)]); } return; }
    if (e.type === 'bosspop' && sim.r[e.by]?.local) return this.say(['p', e.by, i, e.k]); // said by the popper: the giant is the host's
    if (!r || !r.local) return;
    switch (e.type) {
      case 'use': return this.say(['u', i, GIFT.indexOf(e.gift), e.tg, I(e.d * 100) / 100, I(e.x * 100) / 100, e.aim || 0]);
      case 'skill2': return this.say(['A', i, e.tgt, ...[e.d, e.x, e.n].map((v) => I(v * 100) / 100), I(e.m * 1000) / 1000]);
      case 'ability': return this.say(['a', i, e.tgt, ...[e.d, e.x, e.td, e.tx].map((v) => I(v * 100) / 100)]);
      case 'finish': return this.say(['F', i, I(e.time * 1000), sim.bout ? RG.score(r) : CQ.purse(sim, r), r.laps.map((v) => I(v * 1000))]);
      case 'lap': return this.say(['l', i, e.lap, I(e.time * 1000), I(e.t * 1000)]);
      case 'box': return this.say(['b', i, e.id, I(e.t * 1000)]);
      case 'coin': if (sim.mode !== 'coins') return; return this.say( // in a race everybody finds their own
        ['c', i, e.id, I(e.t * 1000)]);
      case 'splat': return this.say(['m', i, I(e.s * 10) / 10, I(e.x * 10) / 10]);
      case 'hit': return this.say(['h', i, e.kind, e.by]);
      case 'splash': return this.say(['s', i]);
      case 'tithe': return this.say(['t', i, e.to, I(e.n * 100)]);
      case 'bumped': return this.say(['B', i, e.by, e.dir, I(e.power * 100), e.n, e.rear ? 1 : 0]);
      case 'mask': return this.say(['K', i, 0, e.n, e.by, 0, 0, 0, 0, 0]);
      case 'bossattack': { const a = r.bs.act; return this.say(['K', i, 1, I(a.t0 * 1000), I(a.d * 100), I(a.x * 100), a.dir, I(a.vw * 100), a.slot, 0]); }
    }
    if (THING.has(e.type)) { const o = sim.objects[e.id]; if (o) this.say(['o', i, e.id, I(o.off * 1000), e.type, e.kind || 0, e.prize || 0, e.n || 0]); }
    else if (SAY.has(e.type)) this.say(['e', i, e.type, typeof e.kind === 'string' ? e.kind : 0, (e.type === 'shieldpop' || e.type === 'leafoff' || e.type === 'pinball' || e.type === 'ringout' || e.type === 'bounceback' ? e.by : e.type === 'shove' ? e.dir : e.chain ?? e.n) || 0]);
  }

  /* ---- incoming ---- */
  take(m) {
    if (m[0] === 'own') return this.setOwn(m[1], m[2]);
    if (m[0] === 'final') return this.setFinal(m[1]);
    for (const e of m[4]) if (sane(e)) this.apply(e);
    for (const c of m[3]) this.snap(c, m[2] / 1000);
  }
  setOwn(own, host) {
    const sim = this.sim, me = this.me; this.own = own;
    if (sim.host !== (host === me)) { sim.host = host === me; this.told = false; }
    sim.r.forEach((r, i) => {
      const id = this.info.grid[i].id, mine = own[i] === me;
      r.kind = id >= 0 && own[i] === id ? (mine ? 'human' : 'remote') : 'ai';
      if (r.local === mine) return;
      r.local = mine; r.net = null;
      if (mine) { r.vh = r.vx = r.fall = r.stall = r.wallT = 0; r.held = null; r.bufGift = r.bufSk = 0; r.saved = r.draftFull = r.trickOk = false; r.drift = 0; r.lastRise = r.rise2 = 0; r.tubeX = r.x; r.flungV = r.v; r.prev.gift = r.prev.ability = true; } // carry on from where it was last seen
    });
  }
  snap(c, t) {
    const sim = this.sim, r = sim.r[c[0]]; if (!r || r.local || r.out || (r.net && t <= r.net.t) || c.length < 15 || !c.every(Number.isFinite)) return;
    const f = c[8], n = { d: c[1] / 100, x: c[2] / 100, h: c[3] / 100, v: c[4] / 10, psi: c[5] / 1000, slipA: c[6] / 1000, steer: c[7] / 100, dv: c[13] / 10, xv: c[14] / 10, age: clamp(sim.t - t, 0, 0.5), t };
    if (sim.t < r.swapT) { if (Math.abs(n.d - r.d) > r.swapGap * 0.6) return; r.swapT = 0; } // its own device has not heard of the swap yet
    if (!r.net || Math.abs(n.d + n.dv * n.age - r.d) > 40) { r.d = n.d + n.dv * n.age; r.x = n.x; r.h = n.h; r.v = n.v; r.psi = n.psi; }
    r.net = n;
    TIMED.forEach((k, b) => { if (f & (1 << b)) r[k] = Math.max(r[k], 0.4); else r[k] = 0; });
    r.boosting = !!(f & 16384); r.drift = f & 32768 ? 1 : f & 65536 ? -1 : 0; r.mercy = f & 131072 ? Math.max(r.mercy, 0.3) : 0; r.fall = f & 262144 ? 0.5 : 0;
    r.charge = c[9] / 100; r.gift = GIFT[Math.floor(c[10] / 10)] || null; r.giftN = c[10] % 10; r.ki = c[11] / 100;
    if (f & 524288) r.act = Math.max(r.act, 0.4); else if (r.act > 0) { r.act = 0; r.load = -1; r.actTgt = -1; }
    if (!(f & 1048576)) r.held = null; r.surf = f & 2097152 ? Math.max(r.surf, 0.4) : 0; if (!(f & 4194304)) r.hook = 0; else if (r.hookTo >= 0) r.hook = Math.max(r.hook, 0.4);
    r.stone = f & 8388608 ? Math.max(r.stone, 0.4) : 0; r.flat = f & 16777216 ? Math.max(r.flat, 0.3) : 0;
    r.shove = f & 33554432 ? Math.max(r.shove, 0.1) : 0; r.wob = f & 67108864 ? Math.max(r.wob, 0.2) : 0; if (!r.finished) r.coins = c[12];
  }
  apply(e) {
    const sim = this.sim, r = sim.r[e[1]], L = sim.L, near = (a, b) => Math.abs(mod(b - a + L / 2, L) - L / 2); if (!r) return;
    const at = (d, x, fn) => { const a = r.d, b = r.x; r.d = d; r.x = x; fn(); r.d = a; r.x = b; }; // run it where the owner says it happened
    const closest = (list, d, max, ok) => { let b = null; for (const q of list) { const g = near(q.d, d); if (g < max && ok(q)) { max = g; b = q; } } return b; };
    switch (e[0]) {
      case 'F': return this.finished(r, e);
      case 'O': if (!r.out) { r.out = true; r.outPlace = e[2]; r.time = e[3] / 1000; sim.emit('out', r, { place: e[2] }); } return;
      case 'W': sim.emit('ends', null, { a: e[2] }); for (const q of e[2]) { const o = sim.r[q.i]; if (!o) continue; if (o.local) { o.d = q.d; o.x = q.x; } sim.emit('swapped', o, {}); } return;
      case 'z': { const z = sim.hazards[e[2]]; if (!z) return; const live = z.on && z.dead !== e[3]; z.dead = this.dead[e[2]] = e[3]; if (live) sim.emit(z.type === 'lantern' ? 'explode' : 'smash', z.type === 'lantern' ? null : r, { s: z.cs ?? z.s, x: z.x, h: 1, kind: z.type }); return; }
      case 'b': case 'c': { const g = (e[0] === 'b' ? sim.gifts : sim.coins)[e[2]]; if (!g) return; g.off = Math.max(g.off, e[3] / 1000 + (e[0] === 'b' ? 3.5 : 12)); if (!r.local) sim.emit(e[0] === 'b' ? 'box' : 'coin', r, { id: g.id, s: g.s, x: g.x }); return; }
      case 'o': { const o = sim.objects[e[2]]; if (!o) return; o.off = Math.max(o.off, e[3] / 1000); if (!r.local) sim.emit(e[4], r, { id: o.id, s: o.s, x: o.type === 'sumo' ? sim.sumoX(o) : o.x, kind: e[5] || undefined, prize: e[6] || undefined, n: e[7] }); return; }
      case 'D': if (!sim.host && !sim.parcel && sim.tw.parcel) { TW.give(sim, e[1], e[2] / 1000); sim.emit('parcel', r, { to: e[1], from: -1, end: e[2] / 1000 }); } return;
      case 'T': { if (sim.host) return; const [a, b, pick] = [e[3], e[4], e[5]].map((k) => TW.FATES[k]); if (!a || !b) return; if (!sim.fate) { TW.offer(sim, e[2] / 100, a, b); if (!pick) sim.emit('fate', r, { s: sim.fate.s, a, b, d: e[2] / 100 }); } if (pick) TW.choose(sim, pick, e[1], e[6] / 1000); return; }
      case 'Q': if (!r.local) TW.pass(sim, e[1], e[2], Math.min(e[3] / 1000, sim.t + 2)); return;
      case 'p': if (!r.local) BS.pop(sim, sim.r[e[2]], e[3], e[1]); return;
      case 'm': { const q = closest(sim.mochis, e[2], 1.5, (a) => Math.abs(a.x - e[3]) < 0.5); if (q) q.dead = true; sim.emit('splat', r, { s: e[2], x: e[3] }); return; }
    }
    if (r.local) return; // the rest is about someone else's cart
    switch (e[0]) {
      case 'u': at(e[4], e[5], () => sim.spawnGift(r, GIFT[e[2]] || 'turbo', e[3], Math.sign(e[6]))); break;
      case 'A': { const a = r.d, b = r.x; r.d = e[3]; r.x = e[4]; sim.runSkill2(r, sim.r[e[2]] ? e[2] : Math.min(-1, e[2]), e[5], e[6]); if (r.d === e[3] && r.x === e[4]) { r.d = a; r.x = b; } break; } // a swap moves it for good
      case 'a': at(e[3], e[4], () => sim.runAbility(r, sim.r[e[2]] ? e[2] : -1, e[5], e[6])); break;
      case 'l': r.lap = e[2]; r.laps.push(e[3] / 1000); r.best = Math.min(...r.laps); r.lapStart = e[4] / 1000; sim.emit('lap', r, { lap: e[2], time: e[3] / 1000 }); break;
      case 's': sim.splash(r); break;
      case 'q': CQ.told(sim, r, e.slice(2)); break;
      case 't': CQ.paid(sim, e[2], e[3] / 100); break;
      case 'P': KIT.forEach((k, n) => { r.kit[k] = KITS[n][e[2 + n]] ?? r.kit[k]; }); r.bumper = r.kit.bumper; break;
      case 'K': if (e[2] === 0) BS.setMasks(sim, r, e[3], e[4]); else if (e[2] === 1 && !r.local) BS.begin(sim, r, { t0: e[3] / 1000, d: e[4] / 100, x: e[5] / 100, dir: Math.sign(e[6]) || 1, vw: e[7] / 100, slot: clamp(e[8], -1, 1) }); break;
      case 'B': { const by = sim.r[e[2]] && sim.r[e[2]] !== r ? e[2] : -1; BP.landed(sim, r, by, Math.sign(e[3]) || 1, clamp(e[4] / 100, 0, 3), clamp(e[5], 1, 5), !!e[6]); break; }
      case 'h': r.hits++; this.spent(closest, r, e[2], e[3]); sim.struck(r, e[2], e[3]); if (e[2] === 'grab' && !r.held && sim.r[e[3]]) r.held = { by: e[3], t: 1.2 }; sim.emit('hit', r, { kind: e[2], by: e[3] }); break;
      case 'e': if (e[2] === 'lantern') { RG.told(sim, r, e[4]); break; }
        if (e[2] === 'parcelbang') { sim.emit('parcelbang', r, {}); TW.boom(sim, r); break; }
        if (e[2] === 'shieldpop') { r.shield = 0; const g = sim.r[e[4]]; if (g && e[3] === 'grab' && g.local && g.act > 0) sim.bounce(g, r); this.spent(closest, r, e[3], e[4]); }
        if (e[2] === 'leafoff') { if (r.leafBy < 0) r.leafBy = e[4]; dropLeaf(sim, r); break; } if (e[2] === 'trick') r.trick = 0.6;
        if (e[2] === 'shove') { r.shoveDir = Math.sign(e[4]) || 1; r.shove = BP.SHOVE; r.dashed = 0; sim.emit('shove', r, { dir: r.shoveDir }); break; }
        if (e[2] === 'bounceback') { S2.doom(sim, r, e[4]); this.spent(closest, r, e[3], e[4]); sim.emit('bounceback', r, { by: e[4], kind: e[3] || undefined }); break; }
        if (e[2] === 'pinball' || e[2] === 'ringout') { r.bumpFor = 0; BP.reward(sim, r, e[4], e[2]); break; } sim.emit(e[2], r, { kind: e[3] || undefined, n: e[4], by: e[2] === 'shieldpop' ? e[4] : undefined, chain: e[4] }); break;
    }
  }
  // The rocket or flame that hit someone on their own screen disappears here too.
  spent(closest, r, kind, by) {
    if (by < 0) return; const sim = this.sim;
    if (kind === 'blast') { const q = closest(sim.rockets, r.d, 40, (a) => a.owner === by && (a.back || a.target === r.i || a.target < 0)); if (q) q.dead = true; }
    if (kind === 'ball') { const q = closest(sim.balls, r.d, 30, (a) => a.owner === by && Math.abs(a.x - r.x) < 8); if (q) q.dead = true; }
  }
  finished(r, e) {
    const sim = this.sim, t = e[2] / 1000; if (!sim.bout) CQ.fill(sim, r, e[3]); r.time = t;
    if (e[4].length) { r.laps = e[4].map((v) => v / 1000); r.best = Math.min(...r.laps); r.lap = r.laps.length; }
    if (r.finished) return;
    r.finished = true; r.assist = 1; r.autoGas = true; if (sim.winnerT == null || t < sim.winnerT) sim.winnerT = t;
    sim.rank(); sim.emit('finish', r, { place: r.place, time: t });
  }

  /* ---- the end: the host sends guesses for carts still driving, the server answers with one table for all ---- */
  finish() {
    const sim = this.sim; if (!sim.host || this.told || this.final || this.alone) return;
    if (sim.phase !== 'done' && !(sim.winnerT != null && sim.t > sim.winnerT + WAIT_LAST)) return;
    this.told = this.net.live; if (!this.told) return;
    this.flush(performance.now());
    this.net.send(['fin', sim.results().map((r) => [r.i, I(r.time * 1000), sim.bout ? RG.score(sim.r[r.i]) : CQ.purse(sim, sim.r[r.i])])]);
  }
  setFinal(rows) {
    const sim = this.sim; this.final = rows; this.info.over = true;
    for (const [i, ms, coins, , place] of rows) { const r = sim.r[i]; r.time = ms / 1000; if (!sim.bout) CQ.fill(sim, r, coins); else { r.lives = Math.floor(coins / 1000); r.bumps = coins % 1000; } r.place = place; if (!r.out) r.finished = true; }
    if (sim.phase !== 'done') { sim.phase = 'done'; sim.doneT = sim.t; sim.emit('done', null, {}); }
  }
  // Same shape as sim.results(), identical on every device once `final` is set.
  results() {
    const sim = this.sim; if (!this.final) return sim.results();
    return this.final.map(([i, ms, coins, est, place]) => { const r = sim.r[i]; return { ...(sim.bout && { lives: r.lives, bumps: r.bumps }), i, name: r.name, char: r.char.id, kind: r.kind, place, coins: sim.bout ? r.coins : coins, rice: r.rice, out: r.out, best: r.best, laps: r.laps, time: ms / 1000, est: !!est }; });
  }
}
function pack(r, q) {
  let f = 0; TIMED.forEach((k, b) => { if (r[k] > 0) f |= 1 << b; });
  if (r.boosting) f |= 16384; if (r.drift) f |= r.drift > 0 ? 32768 : 65536; if (r.mercy > 0) f |= 131072; if (r.fall > 0) f |= 262144;
  if (r.act > 0) f |= 524288; if (r.held) f |= 1048576; if (r.surf > 0) f |= 2097152; if (r.hook > 0) f |= 4194304; if (r.stone > 0) f |= 8388608; if (r.flat > 0) f |= 16777216;
  if (r.shove > 0) f |= 33554432; if (r.wob > 0) f |= 67108864;
  return [r.i, I(r.d * 100), I(r.x * 100), I(r.h * 100), I(r.v * 10), I(r.psi * 1000), I(r.slipA * 1000), I(r.steer * 100), f, I(r.charge * 100), GIFT.indexOf(r.gift) * 10 + r.giftN, Math.floor(r.ki * 100), r.coins, I(q.dv * 10), I(q.xv * 10)];
}
// Everything here was sent by someone else's device: check the shape before it touches the race.
const KIND = new Set('blast ball stomp haunt sweep toast gong grab bell daruma breath ram mochi rice whirl confuse slick frog sumo fall daikon shoji pin turbo gift lantern rocket roll rebound gust zap deal yank bump swing flatten squall parcel'.split(' '));
const num = (v) => Number.isFinite(v) && Math.abs(v) < 1e8, kind = (v) => v === 0 || KIND.has(v), nums = (v) => Array.isArray(v) && v.length <= 9 && v.every(num);
const IS = { n: num, k: kind, a: nums, t: (v) => THING.has(v), y: (v) => SAY.has(v), w: (v) => Array.isArray(v) && v.length === 2 && v.every((q) => q && num(q.i) && num(q.d) && num(q.x)) };
const SHAPE = { F: 'nna', O: 'nn', W: 'w', z: 'nn', b: 'nn', c: 'nn', o: 'nntkkn', m: 'nn', u: 'nannn', a: 'nnnnn', A: 'nnnnn', l: 'nnn', s: '', B: 'nnnnn', K: 'nnnnnnnn', P: 'nnn', q: 'nnnnn', t: 'nn', h: 'kn', e: 'ykn', D: 'n', Q: 'nn', T: 'nnnnn', p: 'nn' };
export function sane(e) { const f = Array.isArray(e) && typeof e[0] === 'string' && Object.hasOwn(SHAPE, e[0]) ? SHAPE[e[0]] : null; return f != null && num(e[1]) && e.length === f.length + 2 && [...f].every((c, i) => IS[c](e[i + 2])); }
