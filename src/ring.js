// Bumper Ring, the rules: a floating sumo ring with no rails, three lanterns each, and planks that break away.
// Deterministic at 120 Hz, no graphics. The device that drives a cart decides where it goes over and takes its lantern;
// everybody else hears it as a message. The breaking planks are a pure function of race time. docs/more.md, 3.
import { clamp, mod, sign } from './core.js';
import { ACROSS, ALONG, DASH, canShove, fair } from './bump.js';

export const RING = { time: 110, lives: 3, half: 14, every: 20, warn: 3, cut: 2, cuts: 5, speed: 32, boost: 45, turbo: 50, safe: 2 };
export const RING_GIFTS = ['shield', 'gong', 'temari', 'temari', 'turbo'];
const near = (sim, a, b) => mod(b - a + sim.L / 2, sim.L) - sim.L / 2;
export const cutsAt = (t) => clamp(Math.floor(t / RING.every), 0, RING.cuts);
// Half width on side sd (-1, 1). Only the outer side breaks away.
export const edge = (sim, sd) => (sd === sim.bout.out ? RING.half - sim.bout.cuts * RING.cut : RING.half);
export const room = (sim, r, sd) => edge(sim, sd) - sd * r.x; // metres to the drop on that side
// What rank and the online result table compare.
export const score = (r) => r.lives * 1000 + Math.min(999, r.bumps);
export const compare = (p, q) => q.lives - p.lives || q.bumps - p.bumps || q.score - p.score || (q.outAt ?? 0) - (p.outAt ?? 0) || p.i - q.i;

export function init(sim) {
  sim.bout = null;
  if (sim.mode !== 'ring') return;
  let k = 0; for (let i = 0; i < sim.track.N; i++) k += sim.track.f.k[i];
  sim.bout = { out: -sign(k) || -1, cuts: 0, warned: 0, pack: 0, push: 1 };
  for (const r of sim.r) { r.lives = RING.lives; r.score = 0; r.pace = 0; r.safe = 0; r.outAt = 0; r.mass = 1 + (r.mass - 1) * 0.25; if (r.kind === 'ai' && r.bumper === 'iron') r.bumper = r.kit.bumper = 'rubber'; r.assist = Math.max(r.assist, 0.95); }
}

// Once a step, after everything has moved.
export function step(sim) {
  const b = sim.bout, t = sim.t;
  b.push = 1 + 0.8 * clamp((t - 25) / 60, 0, 1); // the straw gets slippery: bumps carry further as the bout goes on
  const n = cutsAt(t);
  if (n > b.cuts) { b.cuts = n; sim.emit('ringbreak', null, { n, side: b.out }); }
  const next = (b.cuts + 1) * RING.every;
  if (b.cuts < RING.cuts && t >= next - RING.warn && b.warned <= b.cuts) { b.warned = b.cuts + 1; sim.emit('ringwarn', null, { n: b.warned, side: b.out }); }
  for (const g of sim.gifts) if (g.x * b.out > edge(sim, b.out) - 1.5) g.off = 1e9; // gone with the planks
  // the pack: the mean place of everybody still riding, round the ring
  let c = 0, s = 0, alive = 0; const w = (Math.PI * 2) / sim.L;
  for (const r of sim.r) { if (r.safe > 0) r.safe -= 1 / 120; if (r.out) continue; alive++; if (r.fall > 0) continue; c += Math.cos(r.d * w); s += Math.sin(r.d * w); }
  if (c || s) b.pack = mod(Math.atan2(s, c) / w, sim.L);
  if (sim.phase === 'race' && (t >= RING.time || (sim.r.length > 1 && alive <= 1))) {
    for (const r of [...sim.r].sort(compare)) if (!r.out && !r.finished) sim.finish(r);
  }
}

// Speed round the ring: much slower than a race, and everybody is herded into one knot so there is always somebody to hit.
export function speed(sim, r, vt) {
  if (r.stall > 0) return vt;
  const inp = r.in, fast = r.turbo > 0 || r.soar > 0 || r.ghost > 0 || r.horn > 0 || r.surf > 0 || (r.act > 0 && r.char.id !== 'tanuki');
  const ds = near(sim, sim.bout.pack, r.d), pull = Math.abs(ds) > 6 ? clamp(-(ds - 6 * sign(ds)) * 0.55, -11, 15) : 0;
  let v = fast ? RING.turbo : r.boosting ? RING.boost : inp.brake ? 24 : !inp.gas && !r.autoGas ? 24 : RING.speed + (r.kind === 'ai' || r.bot ? r.pace : 0);
  v *= 1 + (r.kSpeed - 1) * 0.5;
  return v + (fast || r.boosting ? Math.min(0, ds > 14 ? pull : 0) : pull);
}

/* ---------- the edge instead of rails ---------- */
export function rim(sim, r) {
  if (r.air || r.h - r.g > 1.5 || r.soar > 0 || r.surf > 0 || r.ghost > 0 || r.held || r.flung > 0) return; // in the air nothing holds you, and nothing drops you
  const sd = sign(r.x) || 1, lim = edge(sim, sd) - 0.6, over = Math.abs(r.x) - lim;
  if (over <= 0) return;
  const out = r.vx * sd;
  // The straw rope holds a cart that only drives into it. Thrown, spinning fast or without planks under it: over you go.
  const thrown = r.safe <= 0 && (over > 1.2 || out > 12 || (r.bumpFor > 0.55 && out > 3.5) || (r.spin > 0 && out > 4));
  if (thrown) { if (over > 0.5) sim.drop(r); return; }
  r.x = sd * lim; if (out > 3 && r.wallT <= 0) { sim.emit('wall', r, { f: out }); r.wallT = 0.25; }
  if (out > 0) r.vx = -sd * out * 0.35;
  if (r.psi * sd > 0) r.psi *= 0.5;
}
// Called by drop: the lantern goes the moment you do.
export function fell(sim, r) {
  if (r.lives <= 0) return;
  r.lives--; sim.emit('lantern', r, { n: r.lives, by: r.bumpFor > 0 ? r.bumpBy : -1 });
}
export function eliminate(sim, r) {
  r.out = true; r.outAt = sim.t; r.time = sim.t; r.fall = 0; r.saved = false; r.outPlace = sim.r.filter((q) => !q.out).length + 1;
  sim.emit('out', r, { place: r.outPlace });
}
export function falling(sim, r, dt) {
  r.fall -= dt;
  if (r.fall > 0.9) { r.vh -= 28 * dt; r.h += r.vh * dt; r.d += r.v * 0.7 * dt; r.x += r.vx * 0.5 * dt; return; }
  if (!r.saved) {
    if (r.lives <= 0) return eliminate(sim, r);
    r.saved = true; const mid = ((edge(sim, 1) - edge(sim, -1)) / 2);
    r.d += near(sim, r.d, sim.bout.pack - 11); r.x = mid; r.h = 9; r.vh = 0; r.v = 0; r.psi = 0; r.vx = 0; sim.emit('rescue', r, {});
  }
  r.h += (1.5 - r.h) * (1 - Math.exp(-4 * dt)); r.v = RING.speed; r.d += r.v * dt;
  if (r.fall <= 0) { r.fall = 0; r.saved = false; r.air = true; r.vh = 0; r.g = 0; r.invuln = r.safe = r.mercy = r.bumpSafe = RING.safe; r.bumpFor = 0; r.bumpBy = -1; }
}

/* ---------- computer drivers: hunt somebody toward the drop, and stay away from it yourself ---------- */
export function think(sim, r, dt) {
  const a = r.ai, R = a.R, sk = r.skill, inp = r.in, t = sim.t, b = sim.bout;
  inp.gas = true; inp.brake = inp.boost = inp.drift = inp.gift = inp.ability = false; inp.aim = 0; inp.shove = 0;
  if (r.out) return;
  const slop = 1 - sk, soon = b.warned > b.cuts ? RING.cut : 0; // planks about to go
  const lim = (sd) => edge(sim, sd) - (sd === b.out ? soon : 0);
  const free = (sd) => lim(sd) - sd * r.x;
  // Whom to hunt: close by, and close to a drop. Chosen again every second or so.
  if (!(a.huntT > t) || a.prey?.out || a.prey?.fall > 0) {
    a.huntT = t + R.range(0.9, 2.2); let top = -1e9; a.prey = null;
    for (const o of sim.r) {
      if (o === r || o.out || o.fall > 0 || o.safe > 0.3) continue;
      const ds = Math.abs(near(sim, r.d, o.d)); if (ds > 45) continue;
      const tight = Math.min(edge(sim, 1) - o.x, edge(sim, -1) + o.x);
      const v = -ds * 0.35 - Math.abs(o.x - r.x) * 0.2 + (14 - tight) * (0.25 + 0.6 * sk) + R.range(0, 6) + (o.kind === 'human' ? 1 : 0) + (a.prey === o ? 2 : 0);
      if (v > top) { top = v; a.prey = o; }
    }
  }
  a.laneT -= dt; if (a.laneT <= 0) { a.laneT = R.range(1.4, 3.5); a.lane = R.range(-0.7, 0.7); }
  let x = a.lane * 8, pace = 0; const o = a.prey;
  if (o) {
    const ds = near(sim, r.d, o.d), side = (edge(sim, 1) - o.x < edge(sim, -1) + o.x ? 1 : -1); // its nearer drop
    x = o.x - side * 4.2; pace = clamp(ds * 0.9, -8, 10);
    if (ds > 14 && r.ki > 0.4 && R() < 0.5 + sk * 0.5) inp.boost = true;
  }
  // Somebody lining up on the side away from my drop: get off the line. Better drivers see it sooner.
  for (const q of sim.r) {
    if (q === r || q.out || q.fall > 0) continue;
    const ds = near(sim, r.d, q.d), dx = q.x - r.x; if (Math.abs(ds) > ALONG + 3 * sk || Math.abs(dx) > 9 || Math.abs(dx) < 1) continue;
    const drop = -sign(dx);
    if (free(drop) < 4 + 8 * sk) { x = r.x - drop * 6; if (ds > 0) pace = -7; else pace = 7; }
    // a sharp driver dashes back at a dash
    if (q.shove > 0 && q.shove < 0.2 && dx * q.shoveDir < 0 && Math.abs(ds) < ALONG && a.saw !== q.i) { a.saw = q.i; if (R() < sk * 0.55) inp.shove = sign(dx); }
    else if (a.saw === q.i && q.shove <= 0) a.saw = -1;
  }
  r.pace = pace;
  const margin = 2.2 + 3.5 * sk;
  x = clamp(x, -(lim(-1) - margin), lim(1) - margin);
  a.slipT -= dt; if (a.slipT <= 0) { a.slipT = R.range(6, 16) * (0.6 + sk); if (R() > sk * 0.7) { a.slip = R.range(0.3, 0.7); a.slipDir = R() < 0.5 ? -1 : 1; } }
  if (a.slip > 0) { a.slip -= dt; x += a.slipDir * 6; }
  const want = clamp(Math.atan2(x - r.x, 13), -0.42, 0.42);
  let steer = clamp((want - r.psi) * 5, -1, 1);
  if (r.confuse > 0 && R() < 0.4 + sk * 0.4) steer = -steer;
  inp.steer += (steer - inp.steer) * 0.35;
  // The shove: alongside and in reach. Weak drivers tap late and from too far, and so miss.
  const reach = DASH + ACROSS - 1;
  if (canShove(r) && t > 2.5 && !inp.shove && t > a.mood) {
    let hit = 0;
    for (const q of sim.r) {
      if (q === r || q.out || q.fall > 0 || q.bumpSafe > 0.15 || q.safe > 0 || q.spin > 0 || !fair(sim, r, q) || (sk > 0.5 && (q.shield > 0 || q.stone > 0))) continue;
      const ds = near(sim, r.d, q.d), dx = q.x - r.x; if (Math.abs(ds) > ALONG - 0.8 + slop * 3 || Math.abs(dx) > reach + slop * 4 || Math.abs(dx) < 0.8) continue;
      const sd = sign(dx), tight = edge(sim, sd) - sd * q.x;
      if (tight < 13 || R() < 0.004 + 0.004 * slop) { hit = sd; if (tight < 13) break; } // worth it when it can send them over
    }
    if (hit && (a.eye += dt) > a.nerve * (0.4 + slop)) { inp.shove = hit; a.eye = 0; a.nerve = R.range(0.06, 0.26); a.mood = t + R.range(0.5, 2) * (1.7 - sk); }
    else if (!hit) a.eye = 0;
  }
  if (r.gift && r.giftRoll <= 0) {
    a.giftT += dt;
    let use = a.giftT > 9 || (r.gift === 'shield' && (r.threatN > 0 || free(1) < 5 || free(-1) < 5)), aim = 0;
    if (r.gift === 'turbo') use = use || a.giftT > 3;
    else for (const q of sim.r) { if (q === r || q.out || q.fall > 0) continue; const ds = near(sim, r.d, q.d), dx = Math.abs(q.x - r.x); if (r.gift === 'gong' && Math.abs(ds) < 11 && dx < 12) use = true; if (r.gift === 'temari' && Math.abs(ds) < 30 && Math.abs(ds) > 5 && dx < 2.2) { use = true; aim = sign(ds); } }
    if (use && R() < 0.01 + 0.03 * sk) { inp.gift = true; inp.aim = aim; a.giftT = 0; }
  } else a.giftT = 0;
  if (r.act <= 0 && r.ki >= 2 && r.skCool <= 0 && t > 8 && o && Math.abs(near(sim, r.d, o.d)) < 20) { if (R() < 0.006) inp.ability = true; }
  else if (r.act > 0 && r.actT > 0.8 && R() < 0.012) inp.ability = true;
}

// Online: another device says how many lanterns its cart has left, -1 = it is out.
export function told(sim, r, n) {
  if (!sim.bout) return;
  if (n < 0) { r.lives = 0; if (!r.out) eliminate(sim, r); } else if (n < r.lives) { r.lives = n; sim.emit('lantern', r, { n, by: r.bumpBy }); }
}
