// The twists: a hot parcel once a race, a fork of fate on the last lap, and the two rules Magnets and Hiccups.
// Deterministic at 120 Hz, no graphics. docs/more.md, 2.
// Who decides online: the host drops the parcel and runs the fork; the device that drives the holder passes the parcel on
// and lets it go off; magnets and hiccups move only the carts a device drives itself. Times travel as race time.
import { clamp, mod, sign, hash } from './core.js';
import { LANE, laneOf } from './track.js';
import * as BP from './bump.js';

export const PARCEL = { fuse: 14, drop: 1.2, back: 1, hold: 0.8, fast: 1.07, alone: 0.82, ki: 0.08, tick: 5, blast: 9, ds: 5.5, dx: 4.2, sorry: 0.8 };
export const FATE = { ahead: 170, last: 18 };
export const HOP = { every: 1.6, up: 6.5 };
// Never two of the same kind on the two gates. 'swap' and 'mirror' are too cruel to choose for somebody else.
export const KINDS = [['moon', 'hop'], ['giant', 'tiny'], ['ice'], ['gifts', 'cool'], ['pinball', 'magnet']];
export const FATES = KINDS.flat();
const PULL = { reach: 30, x: 11, v: 2.5 };
const near = (sim, a, b) => mod(b - a + sim.L / 2, sim.L) - sim.L / 2;
const riding = (r) => !r.out && !r.finished;

export function init(sim, { racers, twists = true, twist } = {}) {
  sim.parcel = null; sim.fate = null; sim.tw = null;
  const race = twists !== false && sim.mode === 'race' && !sim.track.def.open && !racers.some((d) => d.boss), is = (k) => !twist || twist === 'both' || twist === k;
  sim.tw = {
    parcel: race && is('parcel') && sim.r.length >= 4 && !sim.first,
    fate: race && is('fate') && sim.laps >= 2,
    at: (0.34 + 0.2 * hash(sim.seed, 5, 31)) * sim.laps * sim.L, // the leader's distance when the crow comes
    hop: 0, ticked: 99,
  };
}

/* ---------- once a step, after everything has moved ---------- */
export function step(sim) {
  const tw = sim.tw, dt = 1 / 120;
  if (sim.phase !== 'race') return;
  if (tw.parcel && sim.host) drop(sim);
  if (sim.parcel) parcel(sim, dt);
  if (tw.fate && sim.host) gates(sim);
  if (sim.fate) fate(sim);
  if (sim.rule === 'magnet') magnet(sim, dt);
  else if (sim.rule === 'hop') hop(sim);
}

/* ---------- the hot parcel ---------- */
function drop(sim) {
  const a = sim.r.filter(riding).sort((p, q) => q.d - p.d);
  if (a.length < 2 || a[0].d < sim.tw.at) return;
  // the leader, or second place if the leader has nobody near to hand it to
  const gap = (r) => a.reduce((n, o) => (o === r ? n : Math.min(n, Math.abs(o.d - r.d))), 1e9), [p, q] = a, to = gap(q) < gap(p) || (gap(q) < 25 && hash(sim.seed, 6, 31) < 0.4) ? q : p; // whoever of the two has company
  give(sim, to.i, sim.t + PARCEL.drop + PARCEL.fuse);
  sim.emit('parcel', to, { to: to.i, from: -1, end: sim.parcel.end });
}
// The parcel starts. Also called when the host's message arrives.
export function give(sim, to, end) {
  sim.tw.parcel = false; sim.tw.ticked = 99;
  sim.parcel = { i: to, t: PARCEL.fuse, end, no: -1, noT: 0, holdT: 0, st: 'fall' };
}
// It changes hands. Also called when the old holder's message arrives.
// `at` is when it happened: news of an older change of hands is dropped, and a newer one counts even if the one before never arrived.
export function pass(sim, from, to, at = sim.t) {
  const p = sim.parcel; if (!p || !sim.r[from] || !sim.r[to] || from === to || !(at > (p.passT ?? -1e9))) return false;
  p.passT = at; p.no = from; p.noT = sim.t + PARCEL.back; p.holdT = sim.t + PARCEL.hold; p.i = to;
  sim.emit('parcel', sim.r[to], { to, from });
  return true;
}
function parcel(sim, dt) {
  const p = sim.parcel, r = sim.r[p.i];
  p.t = clamp(p.end - sim.t, 0, PARCEL.fuse); p.st = p.end - sim.t > PARCEL.fuse ? 'fall' : 'on';
  if (p.noT && sim.t >= p.noT) { p.no = -1; p.noT = 0; }
  if (!riding(r)) { sim.parcel = null; return; }
  if (p.st === 'fall') return;
  const left = Math.ceil(p.t);
  if (left <= PARCEL.tick && left > 0 && left < sim.tw.ticked) { sim.tw.ticked = left; sim.emit('parceltick', r, { left }); }
  if (!r.local) { if (sim.t > p.end + 3) sim.parcel = null; return; } // waiting to hear the bang
  r.ki = Math.min(3, r.ki + PARCEL.ki * dt);
  if (p.t <= 0) { if (r.fall <= 0 && !r.held) bang(sim, r); return; }
  if (sim.t < p.holdT) return; // a moment to read who has it now
  for (const o of sim.r) {
    if (o === r || o.i === p.no || !riding(o) || o.fall > 0 || o.held || o.ghost > 0 || o.soar > 0 || r.ghost > 0 || r.soar > 0) continue;
    const sc = (r.scale + o.scale) / 2;
    if (Math.abs(near(sim, r.d, o.d)) > PARCEL.ds * sc || Math.abs(o.x - r.x) > PARCEL.dx * sc || Math.abs(o.h - r.h) > 2.4 * sc) continue;
    pass(sim, r.i, o.i); return;
  }
}
function bang(sim, r) {
  sim.emit('parcelbang', r, {});
  sim.hit(r, 'parcel', -1, { sure: true });
  r.ki = Math.min(3, r.ki + PARCEL.sorry); // something back
  boom(sim, r);
}
// The blast: every device bumps away the carts it drives. Also called when the bang is heard from another device.
export function boom(sim, r) {
  sim.parcel = null;
  for (const o of sim.r) {
    if (o === r || !o.local || !riding(o) || o.fall > 0) continue;
    const ds = near(sim, r.d, o.d), dx = o.x - r.x; if (Math.hypot(ds, dx) > PARCEL.blast) continue;
    BP.bumped(sim, o, -1, sign(dx) || (o.i % 2 ? 1 : -1), 1.1, 1);
  }
}

/* ---------- the fork of fate ---------- */
const plain = (sim, s) => {
  const t = sim.track, i = t.idx(s);
  if (!t.f.floor[i] || t.f.curl[i] > 0.001) return false;
  if (t.loops.some((l) => mod(s, sim.L) > l.s0 - 40 && mod(s, sim.L) < l.s1 + 40)) return false;
  if (t.zones.some((z) => (z.type === 'gap' || z.type === 'ramp') && Math.abs(t.delta(s, z.s0 ?? z.s)) < 45)) return false;
  return !t.branches.some((b) => Math.abs(t.delta(s, b.s0)) < 40 || Math.abs(t.delta(s, b.s1)) < 40);
};
export function rules(seed) {
  const a = Math.floor(hash(seed, 8, 31) * KINDS.length), b = (a + 1 + Math.floor(hash(seed, 9, 31) * (KINDS.length - 1))) % KINDS.length;
  const of = (k, n) => KINDS[k][Math.floor(hash(seed, n, 31) * KINDS[k].length)];
  return [of(a, 10), of(b, 11)];
}
function gates(sim) {
  let lead = null; for (const r of sim.r) if (riding(r) && (!lead || r.d > lead.d)) lead = r;
  if (!lead || lead.d < (sim.laps - 1) * sim.L) return;
  let d = lead.d + FATE.ahead; for (let k = 0; k < 60 && !plain(sim, d); k++) d += 5;
  const [a, b] = rules(sim.seed);
  offer(sim, d, a, b);
  sim.emit('fate', lead, { s: sim.fate.s, a, b, d });
}
// The gates stand. Also called when the host's message arrives.
export function offer(sim, d, a, b) {
  sim.tw.fate = false;
  sim.fate = { d, s: mod(d, sim.L), a, b, pick: null, by: -1, t: 0, end: 0 };
}
// Somebody has chosen for everybody. Also called when the host's message arrives.
export function choose(sim, rule, by, end) {
  const f = sim.fate; if (!f || f.pick) return;
  f.pick = rule; f.by = by; f.end = end; f.t = end - sim.t;
  sim.rule = rule; sim.emit('fatepick', sim.r[by] || null, { by, rule, end });
  if (rule === 'gifts') for (const r of sim.r) if (r.local && !r.finished && !r.out) sim.giveGift(r);
}
function fate(sim) {
  const f = sim.fate;
  if (!f.pick) {
    if (!sim.host) return;
    let first = null; for (const r of sim.r) if (riding(r) && r.fall <= 0 && !laneOf(r.x) && r.d >= f.d && r.d < f.d + 80 && (!first || r.d > first.d)) first = r;
    if (first) choose(sim, first.x < 0 ? f.a : f.b, first.i, sim.t + FATE.last);
    return;
  }
  if (!f.end) return;
  f.t = Math.max(0, f.end - sim.t);
  if (sim.t >= f.end) { f.end = 0; if (sim.rule === f.pick) sim.rule = null; }
}

/* ---------- magnets and hiccups ---------- */
function magnet(sim, dt) {
  for (const r of sim.r) {
    if (!r.local || !riding(r) || r.fall > 0 || r.held || r.ghost > 0 || r.soar > 0 || r.tube > 0 || r.horn > 0) continue;
    let ax = 0, av = 0;
    for (const o of sim.r) {
      if (o === r || o.out || o.fall > 0 || laneOf(o.x) !== laneOf(r.x)) continue;
      const ds = near(sim, r.d, o.d), dx = o.x - r.x, k = 1 - Math.hypot(ds, dx) / PULL.reach; if (k <= 0) continue;
      ax += sign(dx) * Math.min(1, Math.abs(dx) / 4) * k; if (Math.abs(ds) > 4) av += sign(ds) * k;
    }
    r.x += clamp(ax, -1, 1) * PULL.x * dt * 0.35; r.vx += clamp(ax, -1, 1) * PULL.x * dt; r.v += clamp(av, -1.5, 1.5) * PULL.v * dt;
  }
}
function hop(sim) {
  const n = Math.floor(sim.t / HOP.every); if (n === sim.tw.hop) return;
  const first = !sim.tw.hop; sim.tw.hop = n; if (first) return; // a beat of warning before the first one
  for (const r of sim.r) if (r.local && riding(r) && !r.air && r.fall <= 0 && !r.held && r.flung <= 0 && r.tube <= 0 && !sim.track.loops.some((l) => mod(r.d, sim.L) > l.s0 - 10 && mod(r.d, sim.L) < l.s1 + 10)) { r.vh = HOP.up; r.air = true; }
  sim.emit('hiccup', null, {});
}

/* ---------- speed, and what computer drivers think of it ---------- */
export function speed(sim, r, vt) {
  const p = sim.parcel; if (p.i !== r.i || p.st !== 'on' || vt <= 0) return vt;
  // a little faster while there is somebody ahead to catch; all alone in front the parcel drags, so the others arrive
  return vt * (sim.r.some((o) => o !== r && o.i !== p.no && riding(o) && o.d > r.d + 3 && o.d - r.d < 90) ? PARCEL.fast : PARCEL.alone);
}
export function think(sim, r) {
  const p = sim.parcel, inp = r.in;
  if (p && p.st === 'on') {
    if (p.i === r.i) { // find somebody
      let best = null, low = 1e9;
      for (const o of sim.r) { if (o === r || o.i === p.no || !riding(o) || o.fall > 0 || o.ghost > 0 || o.soar > 0) continue; const ds = near(sim, r.d, o.d), c = Math.abs(ds) * (ds < 0 ? 1.3 : 1) + Math.abs(o.x - r.x); if (c < low) { low = c; best = o; } }
      if (!best) return;
      const ds = near(sim, r.d, best.d);
      if (Math.abs(ds) < 60) steerTo(r, best.x, 0.55 + 0.4 * r.skill);
      if (ds < -7 && ds > -70) { inp.brake = (p.i + Math.floor(sim.t * 4)) % 4 > 0; inp.boost = false; } // let them arrive
      else if (ds > 6 && r.ki > 0.3) inp.boost = true;
    } else if (p.t < 4) { // keep away, the sharper the sooner
      const h = sim.r[p.i], ds = near(sim, h.d, r.d), dx = r.x - h.x;
      if (Math.abs(ds) < 8 + 8 * r.skill && Math.abs(dx) < 7) { steerTo(r, h.x + (sign(dx) || 1) * 9, 0.4 + 0.5 * r.skill); if (ds > 0 && r.skill > 0.5 && r.ki > 1) inp.boost = true; }
    }
  }
  const f = sim.fate; // some gate over the other
  if (f && !f.pick) { const to = f.d - r.d; if (to > 0 && to < 70 && !laneOf(r.x)) steerTo(r, (hash(sim.seed, r.i, 41) < 0.5 ? -1 : 1) * sim.track.val('w', f.s) * 0.45, 0.6); }
}
function steerTo(r, x, k) {
  const want = clamp(Math.atan2(x - r.x, 12), -0.4, 0.4);
  r.in.steer = r.in.steer * (1 - k) + clamp((want - r.psi) * 4, -1, 1) * k * (r.confuse > 0 ? -0.5 : 1);
}
