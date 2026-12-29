// The skills of the six drivers who have to be earned. Same rules as skills.js: tap 1 starts, tap 2 finishes, and without
// a second tap it ends by itself, safe but weaker. Every device runs this for every cart; only the device that drives a cart
// decides what happens to it (sim.hit() and `local` see to that). Nothing here takes anybody's controls away.
//   daruma  Get Back Up   hits bounce back at whoever sent them; tap PAY for a burst
//   kappa   Fair Deal     gifts and ki change hands with the cart in front of his nose
//   cat     Come Here     coins and boxes fly to her; tap HERE to pull the cart ahead back
//   rabbit  Moon Hop      three hops; tap HOP just before she lands to go higher
//   kasa    Own Weather   a rain cloud over the pack; tap ZAP for one flash
//   tengu   Big Fan       a cone you aim; tap FAN to blow it clear and keep what flies
import { clamp, lerp, mod, sign } from './core.js';
import { LANE, laneOf } from './track.js';
import { end } from './skills.js';

export const IDS = new Set(['daruma', 'kappa', 'cat', 'rabbit', 'kasa', 'tengu']);
export const MARK = 0.6;
/** Longest the skill runs, seconds. */
export const LAST = { daruma: 3, kappa: 3, cat: 3.5, rabbit: 6, kasa: 4.2, tengu: 3 };
/** Speed while it runs; 0 adds none. */
export const VT = { daruma: 90, kappa: 89, cat: 89, rabbit: 89, kasa: 89, tengu: 89 };
// tuning, in one place
export const K = {
  daruma: { base: 1.6, per: 0.6, auto: 0.9, roll: 3.2 },
  kappa: { range: 60, own: 2.15, auto: 1.0 },
  cat: { reach: 40, pull: 12, range: 70, turbo: 1.5, auto: 0.5, wait: 0.65, drag: 0.4 },
  rabbit: { vh: [12.5, 14.5, 16, 17], perfect: 0.8, done: 1.1, under: 5.5, window: 0.22 },
  kasa: { cloud: 62, len: 16, wide: 9, slow: 0.84, zap: 0.65, turbo: 2.0, auto: 1.1 },
  tengu: { range: 55, push: 26, turbo: 2.1, per: 0.35, auto: 1.0 },
};
const GRAV = 28, HOPS = 3;
/** Words for the hit toasts of game.js. */
export const HITS = { roll: 'Bowled over', rebound: 'Your own fault', gust: 'Blown away', zap: 'Zapped' };
export const KINDS = Object.keys(HITS);
export const THREATS = ['roll', 'deal', 'yank', 'hop', 'rain', 'zap', 'gust', 'rebound'];

export function init(r) {
  r.doom = 0; r.doomBy = -1; r.guardT = 0; r.dealBy = -1; r.yankT = 0; r.yankBy = -1; r.reelT = 0; r.zapT = 0; r.zapBy = -1; r.wet = 0;
  r.cloudD = 0; r.cloudX = 0; r.cloudV = 0; r.hopN = 0; r.hopUp = 0; r.hopAt = -1; r.hopEnd = 0; r.hopLand = 0; r.hopOn = false; r.flew = 0; r.aimM = 0;
}
const near = (sim, a, b) => mod(b - a + sim.L / 2, sim.L) - sim.L / 2;
const floorAt = (sim, d, x) => sim.track.F(x).floor[sim.track.idx(d)] > 0;
const there = (o) => !(o.out || o.finished || o.fall > 0 || o.held);

/* ---------- who is in reach ---------- */
// The nearest cart ahead on this lane between lo and hi metres that `ok` accepts.
function ahead(sim, r, lo, hi, ok) {
  let best = -1, bd = hi;
  for (const o of sim.r) { if (o === r || !there(o) || laneOf(o.x) !== laneOf(r.x)) continue; const ds = o.d - r.d; if (ds >= lo && ds < bd && (!ok || ok(o, ds))) { bd = ds; best = o.i; } }
  return best;
}
export function kappaTarget(sim, r) { const nose = Math.tan(r.psi); return ahead(sim, r, 1, K.kappa.range, (o, ds) => Math.abs(o.x - r.x - nose * Math.min(ds, 25)) < 4.5 + ds * 0.04); }
/** Where kasa's cloud is now, into out: {d, x}. Null without one. */
export function cloud(r, out) { if (r.char.id !== 'kasa' || r.act <= 0) return null; out.d = r.cloudD + r.cloudV * r.actT; out.x = r.cloudX; return out; }
const under = (sim, c, o) => Math.abs(near(sim, c.d, o.d)) < K.kasa.len && Math.abs(o.x - c.x) < K.kasa.wide && o.h - o.g < 6;
// The front cart under the cloud.
export function zapTarget(sim, r) {
  const c = cloud(r, {}); if (!c) return -1; let best = -1, top = -1e9;
  for (const o of sim.r) if (o !== r && there(o) && under(sim, c, o) && near(sim, c.d, o.d) > top) { top = near(sim, c.d, o.d); best = o.i; }
  return best;
}
/** Is (d, x) inside the fan of r, aimed with slope m? */
export function inCone(sim, r, d, x, m) { const ds = near(sim, r.d, d); return ds > -1 && ds < K.tengu.range && Math.abs(x - (r.x + m * ds)) < 3.2 + ds * 0.17; }
export const fanAim = (r) => clamp(r.steer, -1, 1) * 0.22;
/** Where the rabbit comes down, into out: {d, x, t: seconds to go}. */
export function hopSpot(sim, r, out) { if (r.char.id !== 'rabbit' || r.act <= 0 || !r.hopOn) return null; const t = Math.max(0, r.hopEnd - sim.t); out.d = r.d + r.v * t; out.x = r.x; out.t = t; return out; }
export const airSteer = (r) => (r.hopOn && r.act > 0 ? 15 : 7);

/* ---------- tap 1 ---------- */
// What the start needs from the driver's device: target, and two numbers that travel with it.
export function aim(sim, r) {
  switch (r.char.id) {
    case 'kappa': { const t = kappaTarget(sim, r); return [t, 0, 0]; }
    case 'kasa': { const t = ahead(sim, r, 4, 100), o = sim.r[t]; return [t, (o ? o.d : r.d + 35) + 6, K.kasa.cloud]; }
    default: return [-1, 0, 0];
  }
}
export function start(sim, r, tgt, td, tx) {
  const id = r.char.id;
  if (id === 'kappa') { const o = sim.r[tgt]; if (o) { r.actTgt = tgt; o.dealBy = r.i; sim.emit('offer', o, { by: r.i }); } }
  else if (id === 'kasa') { r.cloudD = td; r.cloudV = tx; r.cloudX = laneOf(r.x) * LANE + clamp(r.x - laneOf(r.x) * LANE, -3, 3); sim.emit('cloud', r, {}); }
  else if (id === 'rabbit') {
    r.hopN = 0; r.hopUp = 0; r.hopAt = -1; r.hopLand = 0; r.hopOn = true; r.hopEnd = sim.t + 2 * K.rabbit.vh[0] / GRAV;
    if (r.local) leap(sim, r);
  }
}
function leap(sim, r) { r.air = true; r.airT = 0; r.vh = K.rabbit.vh[Math.min(3, r.hopUp)]; r.h = Math.max(r.h, r.g) + 0.2; r.hopAt = -1; r.hopLand = 0; r.hopEnd = sim.t + 2 * r.vh / GRAV; sim.emit('hop', r, { n: r.hopUp }); }

/* ---------- tap 2 ---------- */
// True: taken, nothing to send. False: not yet. Else [tgt, n, m] for everybody.
export function second(sim, r, auto) {
  const id = r.char.id;
  if (id === 'rabbit') { if (r.hopOn && r.hopAt < 0) r.hopAt = sim.t; return true; } // only the first press of a hop counts
  if (r.actT < MARK && id !== 'daruma') return false;
  if (id === 'daruma') return [-1, r.actN, auto ? 1 : 0];
  if (id === 'kappa') return deal(sim, r);
  if (id === 'cat') { const t = ahead(sim, r, 4, K.cat.range); return [t, 0, auto ? 1 : 0]; }
  if (id === 'kasa') { const t = zapTarget(sim, r); return t < 0 ? false : [t, 0, 0]; }
  if (id === 'tengu') return [-1, fanAim(r), auto ? 1 : 0];
  return [-1, 0, 0];
}
// What each gift is worth to a kappa.
const WORTH = { rocket: 6, kite: 5, turbo: 4, temari: 3, shield: 2.5, gong: 2, mochi: 1 };
const CODE = [null, 'turbo', 'temari', 'rocket', 'mochi', 'shield', 'gong', 'kite'];
const worth = (g, n) => (g ? WORTH[g] + 0.3 * n : 0);
// The kappa's device decides the whole deal. n: what the other one is left with (gift and count), m: the ki it is left with.
function deal(sim, r) {
  const o = sim.r[r.actTgt]; if (!o || !there(o) || Math.abs(near(sim, r.d, o.d)) > 110) return [-1, 0, 0];
  const mine = [r.gift, r.giftN], theirs = [o.gift, o.giftN], swap = worth(...theirs) > worth(...mine), keep = swap ? theirs : mine, give = swap ? mine : theirs;
  const pool = r.ki + o.ki, ki = Math.min(3, Math.max(r.ki, pool * 0.6 + 0.3)), rest = clamp(pool - ki, 0, o.ki);
  if (r.local) { r.gift = keep[0]; r.giftN = keep[0] ? keep[1] : 0; r.giftRoll = 0; r.ki = ki; }
  return [o.i, CODE.indexOf(give[0]) * 10 + (give[0] ? Math.min(9, give[1]) : 0), rest];
}

/* ---------- tap 2 on every device. Returns 'keep' when the skill goes on. ---------- */
export function finish(sim, r, tgt, n, m) {
  const id = r.char.id;
  if (id === 'daruma') { const k = clamp(Math.round(n), 0, 3); if (r.local) sim.turbo(r, m ? K.daruma.auto + K.daruma.per * 0.5 * k : K.daruma.base + K.daruma.per * k, 'getup', true); sim.emit('getup', r, { n: k }); r.actN = k; }
  else if (id === 'kappa') {
    const o = sim.r[tgt]; if (!o) { if (r.local) sim.turbo(r, K.kappa.auto, 'deal'); return; }
    if (o.shield > 0) { if (o.local) { o.shield = 0; o.invuln = 0.8; sim.emit('shieldpop', o, { kind: 'deal', by: r.i }); } return; }
    if (r.local) { sim.turbo(r, K.kappa.own, 'deal', true); r.actN++; }
    if (o.local && there(o) && o.ghost <= 0 && o.soar <= 0) { const g = CODE[Math.floor(n / 10)] || null; o.gift = g; o.giftN = g ? n % 10 : 0; o.giftRoll = 0; o.ki = Math.min(o.ki, clamp(m, 0, 3)) + 0.2; o.v *= 0.84; o.turbo = o.strong = 0; o.wob = Math.max(o.wob, 0.35); }
    sim.emit('dealt', o, { by: r.i });
  } else if (id === 'cat') {
    const o = sim.r[tgt]; if (!o) { if (r.local) sim.turbo(r, K.cat.auto, 'come'); return; }
    o.yankT = K.cat.wait + K.cat.drag; o.yankBy = r.i; r.reelT = K.cat.wait + K.cat.drag; r.actN++; sim.emit('rope', o, { by: r.i });
  } else if (id === 'rabbit') {
    if (tgt !== -3) return 'keep';
    for (const o of sim.r) if (o !== r && !o.out && Math.hypot(near(sim, r.d, o.d) * 0.8, o.x - r.x) < K.rabbit.under && o.h - o.g < 2.5) sim.hit(o, 'rice', r.i);
    r.hopN = n + 1; if (m) r.hopUp = Math.min(3, r.hopUp + 1); r.hopAt = -1; r.hopEnd = sim.t + 2 * K.rabbit.vh[Math.min(3, r.hopUp)] / GRAV; sim.emit('pound', r, { n: m ? r.hopUp : 0, perfect: !!m });
    if (r.hopN >= HOPS) r.hopOn = false;
    return 'keep';
  } else if (id === 'kasa') {
    const o = sim.r[tgt]; if (!o) return; o.zapT = K.kasa.zap; o.zapBy = r.i; r.actN++; if (r.local) sim.turbo(r, K.kasa.turbo, 'weather', true); sim.emit('charge', o, { by: r.i });
  } else if (id === 'tengu') fan(sim, r, n, m > 0);
}
function fan(sim, r, m, auto) {
  r.aimM = m; let n = 0;
  for (const o of sim.r) {
    if (o === r || o.out || o.h - o.g > 3 || !inCone(sim, r, o.d, o.x, m)) continue; if (auto && near(sim, r.d, o.d) > 30) continue;
    if (sim.canHit(o) && o.shield <= 0) n++;
    sim.hit(o, 'gust', r.i, { dir: sign(o.x - (r.x + m * near(sim, r.d, o.d))) || (m > 0 ? -1 : 1) });
  }
  // what flies changes sides
  if (!auto) {
    for (const q of sim.rockets) if (q.owner !== r.i && inCone(sim, r, q.d, q.x, m)) { q.target = q.owner; q.owner = r.i; q.sure = true; q.back = near(sim, q.d, sim.r[q.target].d) < 0; q.t = 0; n++; }
    for (const q of sim.balls) if (q.owner !== r.i && inCone(sim, r, q.d, q.x, m)) { q.owner = r.i; q.back = false; q.v = Math.max(Math.abs(q.v), r.v + 40); q.vx = m * q.v; q.t = 0; n++; }
    for (const q of sim.mochis) if (q.fly <= 0 && q.owner !== r.i && inCone(sim, r, q.d, q.x, m)) { const s = sign(q.x - (r.x + m * near(sim, r.d, q.d))) || 1, to = q.d + 26, x = laneOf(q.x) * LANE + sim.inRoad(to, q.x, q.x - laneOf(q.x) * LANE + s * 3); q.sd = q.d; q.sx = q.x; q.d = to; q.x = x; q.fly = 0.8; q.owner = r.i; q.t = 0; n++; }
    for (const q of sim.fires) if (q.owner !== r.i && inCone(sim, r, q.d, q.x, m)) q.dead = true;
  }
  if (r.local) { sim.turbo(r, auto ? K.tengu.auto : K.tengu.turbo + K.tengu.per * Math.min(3, n), 'fan', !auto); r.actN = n; }
  sim.emit('fan', r, { n, m, auto });
}

/* ---------- daruma's guard ---------- */
export const guarding = (r) => r.char.id === 'daruma' && r.act > 0;
// Called where a hit would land. True: it bounced.
export function guard(sim, r, kind, by) {
  if (!guarding(r)) return false;
  if (sim.t < r.guardT) return true; // the same thing still touching him
  r.guardT = sim.t + 0.45; r.actN = Math.min(3, r.actN + 1); sim.emit('bounceback', r, { by, kind });
  if (by >= 0 && kind !== 'bump' && kind !== 'rebound' && kind !== 'grab') doom(sim, r, by); // a second ago it was theirs
  return true;
}
/** Runs on every device: a red doll is on its way back to `by`. */
export function doom(sim, r, by) { const g = sim.r[by]; if (!g || g === r || g.doom > 0) return; g.doom = 0.7; g.doomBy = r.i; sim.emit('flyback', g, { by: r.i }); }

/* ---------- every step, on every device ---------- */
export function status(sim, r, dt) {
  if (r.doom > 0 && (r.doom -= dt) <= 0) { r.doom = 0; sim.hit(r, 'rebound', r.doomBy); }
  if (r.guardT > 0 && sim.t > r.guardT) r.guardT = 0;
  if (r.wet > 0) r.wet -= dt;
  if (r.zapT > 0 && (r.zapT -= dt) <= 0) { r.zapT = 0; sim.hit(r, 'zap', r.zapBy); }
  if (r.yankT > 0) {
    r.yankT -= dt;
    if (r.yankT > 0 && r.yankT < K.cat.drag && r.local && there(r)) {
      if (r.shield > 0) { r.shield = 0; r.invuln = 0.8; r.yankT = 0; sim.emit('shieldpop', r, { kind: 'yank', by: r.yankBy }); }
      else if (r.ghost > 0 || r.soar > 0 || r.tube > 0 || r.stone > 0 || guarding(r)) r.yankT = 0;
      else { if (!r.air && floorAt(sim, r.d - 6, r.x)) r.d -= (K.cat.pull / K.cat.drag) * dt; if (!r.yanked) { r.yanked = true; r.ki = Math.min(3, r.ki + 0.25); sim.emit('yanked', r, { by: r.yankBy }); } }
    }
    if (r.yankT <= 0) r.yanked = false;
  }
  if (r.reelT > 0) { r.reelT -= dt; if (r.reelT < K.cat.drag && r.local && there(r)) { if (floorAt(sim, r.d + 14, r.x)) r.d += (K.cat.pull / K.cat.drag) * dt; if (r.reelT <= 0) sim.turbo(r, K.cat.turbo, 'come', true); } }
  // under somebody's cloud
  for (const g of sim.r) {
    if (g === r || g.act <= 0 || g.actT < MARK + 0.1 || g.char.id !== 'kasa') continue;
    const c = cloud(g, CL); if (under(sim, c, r) && r.ghost <= 0 && r.soar <= 0 && !guarding(r)) r.wet = 0.25;
  }
}
const CL = {};
export function tick(sim, r, dt) {
  const id = r.char.id, over = r.act <= 0;
  if (id === 'daruma') {
    for (const o of sim.r) if (r.actT >= MARK) if (o !== r && !o.out && !(r.actHit & (1 << o.i)) && Math.abs(near(sim, r.d, o.d)) < K.daruma.roll + 0.6 && Math.abs(o.x - r.x) < K.daruma.roll && Math.abs(o.h - r.h) < 2.4) { r.actHit |= 1 << o.i; sim.hit(o, 'roll', r.i, { dir: sign(o.x - r.x) || 1 }); }
    if (over) { if (r.local) sim.turbo(r, K.daruma.auto + K.daruma.per * 0.5 * r.actN, 'getup'); end(sim, r, r.actN); }
  } else if (id === 'kappa') {
    const o = sim.r[r.actTgt];
    if (o && r.local && (!there(o) || Math.abs(near(sim, r.d, o.d)) > 110)) { r.ki = Math.min(3, r.ki + 1); end(sim, r, -1); }
    else if (over) { if (r.local) sim.turbo(r, K.kappa.auto, 'deal'); end(sim, r, 0); }
  } else if (id === 'cat') {
    if (r.local) gather(sim, r, dt);
    if (over) { if (r.local) sim.turbo(r, K.cat.auto, 'come'); end(sim, r, r.actN); }
  } else if (id === 'rabbit') {
    if (r.local && r.hopOn) hopping(sim, r);
    if (over || !r.hopOn) { if (r.local) sim.turbo(r, K.rabbit.done, 'hop', true); end(sim, r, r.hopN); }
  } else if (id === 'kasa' || id === 'tengu') {
    if (over) { if (r.local) { if (id === 'tengu') { sim.emit('skill2', r, { tgt: -1, d: r.d, x: r.x, n: fanAim(r), m: 1 }); fan(sim, r, fanAim(r), true); } else sim.turbo(r, K.kasa.auto, 'weather'); } end(sim, r, r.actN); }
  }
}
function hopping(sim, r) {
  if (r.fall > 0 || r.held || r.flung > 0) { r.hopOn = false; return; }
  if (r.air) return;
  if (!r.hopLand) r.hopLand = sim.t;
  const pressed = r.hopAt >= 0 && r.hopAt > r.hopLand - K.rabbit.window;
  if (!pressed && sim.t - r.hopLand < 0.1) return; // a press a hair late still counts
  const perfect = pressed ? 1 : 0, n = r.hopN;
  sim.emit('skill2', r, { tgt: -3, d: r.d, x: r.x, n, m: perfect }); finish(sim, r, -3, n, perfect);
  if (perfect) sim.turbo(r, K.rabbit.perfect + 0.15 * r.hopUp, 'hop', true);
  if (r.hopOn) leap(sim, r);
}
// Coins and gift boxes within reach come to her. A box she cannot hold is a little ki.
function gather(sim, r, dt) {
  const T = sim.t, rs = mod(r.d, sim.L), reach = (s) => Math.abs(near(sim, rs, s)) < K.cat.reach;
  r.flew -= dt;
  if (r.flew <= 0) for (const g of sim.gifts) if (g.off < T && reach(g.s) && Math.abs(g.x - r.x) < 16) {
    r.flew = 0.4; g.off = T + 3.5; sim.emit('box', r, { id: g.id, s: g.s, x: g.x, flew: true }); if (!r.gift && !r.finished) sim.giveGift(r); else sim.gain(r, 0.12, 'lucky'); break;
  }
  const own = sim.mode !== 'coins', hide = !own || r.kind === 'human';
  for (const c of sim.coins) if ((hide ? c.off : c.taken[r.i]) < T && Math.abs(c.x - r.x) < 16 && reach(c.s)) { if (hide) c.off = T + (own ? 12 : 1.5); else c.taken[r.i] = T + 12; r.coins++; sim.gain(r, 0.02, 'coin'); sim.emit('coin', r, { id: c.id, s: c.s, x: c.x, flew: true }); }
}
// The skill is over, however it ended.
export function stop(sim, r) {
  r.hopOn = false;
  if (r.char.id === 'kappa') { const o = sim.r[r.actTgt]; if (o && o.dealBy === r.i) o.dealBy = -1; }
}

/* ---------- what a hit of these does ---------- */
export function hurt(sim, r, kind, o) {
  switch (kind) {
    case 'roll': r.vx += (o.dir || 1) * 18; r.v *= 0.82; r.turbo = r.strong = 0; r.invuln = 1.2; break;
    case 'rebound': r.spin = 0.4; r.spinDir = sim.rand() < 0.5 ? -1 : 1; r.v *= 0.78; r.turbo = r.strong = 0; r.invuln = 2; break;
    case 'gust': r.vx += (o.dir || 1) * K.tengu.push; r.v *= 0.8; r.turbo = r.strong = 0; r.wob = Math.max(r.wob, 0.5); r.invuln = 1; r.drift = 0; r.charge = 0; break;
    case 'zap': r.v *= 0.82; r.turbo = r.strong = 0; r.boosting = false; r.boostDry = true; r.wob = Math.max(r.wob, 0.3); r.invuln = 1; break;
  }
}
// Warnings for r about o's skill. add(by, kind, eta, ahead)
export function watch(sim, r, o, add) {
  const ds = near(sim, o.d, r.d), dx = r.x - o.x, id = o.char.id;
  if (id === 'daruma') { if (o.act > 0 && Math.abs(ds) < 26 && Math.abs(dx) < 5) { const close = (o.v - r.v) * sign(ds); if (close > 1) add(o.i, 'roll', Math.max(0.05, (Math.abs(ds) - 3.6) / close), ds < 0); } }
  else if (id === 'kappa') { if (o.act > 0 && r.dealBy === o.i) add(o.i, 'deal', Math.max(0, MARK - o.actT), ds < 0); }
  else if (id === 'rabbit') { const S = hopSpot(sim, o, HS); if (S && Math.hypot(near(sim, r.d + r.v * S.t, S.d) * 0.8, r.x - S.x) < 8) add(o.i, 'hop', S.t, ds < 0); }
  else if (id === 'kasa') { const c = cloud(o, CL); if (c && o.actT < MARK + 0.1 && under(sim, c, r)) add(o.i, 'rain', MARK + 0.1 - o.actT, ds < 0); }
  else if (id === 'tengu') { if (o.act > 0 && inCone(sim, o, r.d, r.x, fanAim(o))) add(o.i, 'gust', Math.max(0, MARK - o.actT), ds < 0); }
}
const HS = {};
export function watchSelf(sim, r, add) {
  if (r.doom > 0) add(r.doomBy, 'rebound', r.doom, false);
  if (r.yankT > K.cat.drag) add(r.yankBy, 'yank', r.yankT - K.cat.drag, true);
  if (r.zapT > 0) add(r.zapBy, 'zap', r.zapT, true);
}

/* ---------- the computer drivers ---------- */
export const STYLE = { daruma: { drift: 0.4, shoot: 0.7, boost: 0.8 }, kappa: { drift: 0.9, shoot: 0.6, boost: 0.5 }, cat: { drift: 0.6, shoot: 0.7, boost: 0.6 }, rabbit: { drift: 0.9, shoot: 0.5, boost: 0.6 }, kasa: { drift: 0.6, shoot: 0.9, boost: 0.6 }, tengu: { drift: 0.4, shoot: 0.7, boost: 0.9 } };
export function useful(sim, r, k) {
  const id = r.char.id; if (id === 'kappa') { const o = sim.r[kappaTarget(sim, r)]; return !!o && o.d - r.d > 8 && (o.ki > 0.8 || !!o.gift); }
  const [lo, hi] = { daruma: [-22, 14], cat: [12, 60], rabbit: [4, 45], kasa: [10, 90], tengu: [5, 48] }[id];
  if (id === 'daruma' && r.threatN > 0) return true;
  if (id === 'tengu' && (sim.rockets.some((q) => q.owner !== r.i && inCone(sim, r, q.d, q.x, 0)) || sim.mochis.some((q) => q.owner !== r.i && inCone(sim, r, q.d, q.x, 0)))) return true;
  for (const o of sim.r) { if (o === r || !there(o) || laneOf(o.x) !== laneOf(r.x) || (o.mercy > 1.5 && k <= 1)) continue; const ds = near(sim, r.d, o.d); if (ds > lo && ds < hi * k) return true; }
  return false;
}
// Tap now? a: the driver's memory of this use.
export function ai(sim, r, a, R) {
  const id = r.char.id, sk = r.skill, T = r.actT;
  switch (id) {
    case 'daruma': return (r.actN >= 2 && R() < 0.02) || (T > 1.9 + 0.9 * a.chance && a.chance < 0.35 + sk * 0.6);
    case 'kappa': return T > 0.65 + (1 - sk) * a.chance * 1.5 && a.chance < 0.5 + sk * 0.5;
    case 'cat': return T > 0.8 + 1.8 * a.chance && a.chance < 0.45 + sk * 0.55 && ahead(sim, r, 8, K.cat.range, (o) => o.mercy <= 0) >= 0;
    case 'rabbit': { // press shortly before landing, if this hop's aim is good
      if (!r.hopOn || !r.air) return false; const g = Math.max(0, r.h - r.g), t = (r.vh + Math.sqrt(Math.max(0, r.vh * r.vh + 2 * GRAV * g))) / GRAV;
      if (a.hop !== r.hopEnd) { a.hop = r.hopEnd; a.good = R() < 0.2 + sk * 0.65; a.at = a.good ? 0.04 + 0.1 * R() : 0.3 + 0.15 * R(); }
      return r.vh < 0 && r.hopAt < 0 && t < a.at;
    }
    case 'kasa': { if (T < 0.8 + a.chance) return false; const t = zapTarget(sim, r), o = sim.r[t]; return !!o && o.mercy <= 0 && (o.turbo > 0 || o.boosting || T > 2.2 + a.chance); }
    case 'tengu': { if (T < 0.7) return false; let n = 0; for (const o of sim.r) if (o !== r && there(o) && o.mercy <= 0 && inCone(sim, r, o.d, o.x, fanAim(r))) n++; return (n > 0 && R() < 0.02 + sk * 0.1) || (T > 2.6 && a.chance < 0.3 + sk * 0.6); }
  }
  return false;
}
// Where the skill wants the cart.
export function steer(sim, r, x) {
  if (r.act <= 0) return x; const id = r.char.id;
  if (id === 'tengu') { let b = null, bd = K.tengu.range - 8; for (const o of sim.r) { const ds = near(sim, r.d, o.d); if (o !== r && there(o) && o.mercy <= 1 && ds > 4 && ds < bd) { bd = ds; b = o; } } return b ? lerp(x, b.x, 0.7) : x; }
  if (id === 'daruma' || id === 'rabbit') { let b = null, bd = 24; for (const o of sim.r) { const ds = near(sim, r.d, o.d); if (o !== r && there(o) && o.mercy <= 1 && ds > -3 && ds < bd && Math.abs(o.x - r.x) < 6 + ds * 0.3) { bd = ds; b = o; } } return b ? b.x : x; }
  return x;
}
// The computer steps out of these.
export function dodge(sim, r, th) {
  const o = sim.r[th.by]; if (!o) return null;
  if (th.kind === 'hop') { const S = hopSpot(sim, o, HS); return S ? S.x + (r.x >= S.x ? 8 : -8) : null; }
  if (th.kind === 'gust') { const c = o.x + fanAim(o) * near(sim, o.d, r.d); return c + (r.x >= c ? 9 : -9); }
  if (th.kind === 'rain') return o.cloudX + (r.x >= o.cloudX ? 10 : -10);
  return undefined;
}
