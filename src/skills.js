// The six skills. Tap 1 starts, tap 2 finishes; without a second tap it ends by itself, safe but weaker.
// Every device runs this code for every cart. Only the device that drives a cart decides what happens to it: sim.hit() and `local` see to that.
import { clamp, damp, lerp, mod, sign } from './core.js';
import { LANE, laneOf } from './track.js';
import * as S2 from './skills2.js';

export const SKILL_COST = 2, SKILL_REST = 8, DIVE = 0.35, FIRE_LEN = 70, MARK = 0.6, HOLD = 0.4, TOSS = 3; // held, thrown and dazed add up to under a second
const LAST = { crane: 2.7, fox: 3, koi: 3.6, dragon: 1.3, beetle: 3, tanuki: 3 }, lasts = (id) => LAST[id] ?? S2.LAST[id];
const near = (sim, a, b) => mod(b - a + sim.L / 2, sim.L) - sim.L / 2;
const side = (r) => r.x - laneOf(r.x) * LANE;
const floorAt = (sim, d, x) => sim.track.F(x).floor[sim.track.idx(d)] > 0;

// The cart a leaf would fly to: in line with the nose, and of those rather the far one.
export function leafTarget(sim, r) {
  let best = -1, low = 1e9; const nose = Math.tan(r.psi);
  for (const o of sim.r) { if (o === r || o.out || o.finished || o.fall > 0 || o.held || laneOf(o.x) !== laneOf(r.x)) continue; const ds = o.d - r.d; if (ds < 3 || ds > 100) continue; const c = Math.abs(o.x - r.x - nose * Math.min(ds, 25)) - 0.04 * ds; if (c < low) { low = c; best = o.i; } }
  return best;
}
const PACK = 65; // the ring runs along with the traffic: a cart inside it at the tap is still inside it at the slam
// Where the crane would come down now.
export function ring(sim, r, out) {
  if (r.char.id !== 'crane' || r.act <= 0) return null;
  if (r.dive > 0) { out.d = r.slamD - r.dive * PACK; out.x = r.slamX; } else { out.d = r.d + DIVE * Math.max(0, r.v - PACK); out.x = r.x + Math.sin(r.psi) * r.v * DIVE; }
  return out;
}
// The dragon's lane: glowing while aiming, fixed once it burns.
export function fireLane(sim, r, out) {
  if (r.char.id !== 'dragon') return null;
  if (r.breath > 0) { out.d = r.fireD; out.x = r.fireX; out.m = r.fireM; out.w = r.fireW; }
  else if (r.act > 0) { out.d = r.d; out.x = r.x; out.m = r.steer * 0.11; out.w = lerp(1.8, 3.4, Math.min(1, r.actT)); } else return null;
  out.len = FIRE_LEN; return out;
}

/* ---------- tap 1 ---------- */
export function start(sim, r, tgt, td, tx) {
  sim.emit('ability', r, { tgt, d: r.d, x: r.x, td, tx });
  const id = r.char.id;
  if (r.ai) r.ai.goal = undefined;
  r.act = lasts(id); r.actT = 0; r.actN = 0; r.actTgt = -1; r.actHit = 0; r.actPay = 0; r.skCool = SKILL_REST;
  if (r.drift) { r.drift = 0; r.charge = 0; }
  if (S2.IDS.has(id)) S2.start(sim, r, tgt, td, tx);
  else if (id === 'crane') { r.soar = r.act; r.dive = 0; }
  else if (id === 'fox') r.ghost = r.act;
  else if (id === 'koi') r.surf = r.act;
  else if (id === 'beetle') { r.horn = r.act; r.load = -1; }
  else if (id === 'tanuki') {
    const o = sim.r[tgt];
    if (o) { r.actTgt = tgt; o.leafBy = r.i; sim.emit('leaf', o, { by: r.i }); } else { r.act = r.stone = 2.2; sim.emit('stone', r, {}); }
  }
}
/* ---------- tap 2: what the driver's device sends to all ---------- */
export function second(sim, r, auto = false) {
  const id = r.char.id; let tgt = -1, n = 0, m = 0;
  if (S2.IDS.has(id)) { const q = S2.second(sim, r, auto); if (q === true) return true; if (!q) return false; [tgt, n, m] = q; }
  else if (id === 'crane') {
    const d = DIVE * r.v; if (r.dive > 0 || !floorAt(sim, r.d + d, r.x) || !floorAt(sim, r.d + d + 8, r.x)) return false; // never into a hole: the press waits
    n = d; m = side(r) + Math.sin(r.psi) * r.v * DIVE; m = sim.inRoad(r.d + d, r.x, m);
  } else if (id === 'fox') {
    let best = 9; n = r.actN;
    for (const o of sim.r) { const ds = Math.abs(near(sim, r.d, o.d)), dx = Math.abs(o.x - r.x); if (o !== r && !o.out && o.gift && o.shield <= 0 && ds < 5 && dx < 3.5 && ds + dx < best) { best = ds + dx; tgt = o.i; } }
  } else if (id === 'koi') n = r.actT;
  else if (id === 'dragon') { if (r.actT < MARK) return false; n = lerp(1.8, 3.4, Math.min(1, r.actT)); m = r.steer * 0.11; }
  else if (id === 'beetle') { tgt = r.load; n = r.steer; m = auto ? 1 : 0; }
  else if (id === 'tanuki' && r.stone <= 0) {
    if (r.actT < MARK) return false;
    const o = sim.r[r.actTgt]; if (!swappable(sim, r, o)) return fizzle(sim, r);
    tgt = o.i; n = o.d; m = o.x;
  }
  sim.emit('skill2', r, { tgt, d: r.d, x: r.x, n, m }); finish(sim, r, tgt, n, m); return true;
}
const swappable = (sim, r, o) => o && o.leafBy === r.i && !o.finished && !o.out && o.fall <= 0 && Math.abs(o.d - r.d) < 160;
function fizzle(sim, r) { if (r.local) r.ki = Math.min(3, r.ki + 1); end(sim, r, -1); return true; }

/* ---------- tap 2 on every device ---------- */
export function finish(sim, r, tgt, n, m) {
  switch (r.char.id) {
    case 'crane': r.actPay = 0.6 * Math.max(0, r.act); r.act = r.soar = 1; r.dive = DIVE; r.diveH = r.h - r.g; r.slamD = r.d + n; r.slamX = laneOf(r.x) * LANE + m; sim.emit('dive', r, { d: r.slamD, x: r.slamX }); return;
    case 'fox': {
      const o = sim.r[tgt]; r.ghost = 0; if (r.local) { sim.turbo(r, 0.8 + 0.35 * Math.min(3, n) + 0.5 * r.act, 'fox', true); r.invuln = Math.max(r.invuln, 0.4); }
      if (o && o.gift && o.shield <= 0) { const g = o.gift; if (r.local) { r.gift = g; r.giftN = o.giftN; r.giftRoll = 0; } o.gift = null; o.giftN = 0; o.giftRoll = 0; o.bufGift = 0; sim.emit('stolen', o, { by: r.i, gift: g }); }
      break; }
    case 'koi': r.surf = 0; if (r.local) { r.vh = 10 + 1.5 * n; r.air = true; r.airT = 0; r.h += 0.15; r.leaps = 1; r.leapT = n; r.trickOk = true; r.trick = 0.6; sim.emit('leap', r, {}); } break;
    default: if (S2.IDS.has(r.char.id) && S2.finish(sim, r, tgt, n, m) === 'keep') return; break;
    case 'dragon': breathe(sim, r, n, m, tgt === -2 ? 0.12 : 0.6); break; // -2: nobody tapped, a thin fire
    case 'beetle': toss(sim, r, tgt, n, m === 1); break;
    case 'tanuki': if (r.stone > 0) { r.stone = 0; if (r.local) sim.turbo(r, 1.1, 'stone', true); for (const o of sim.r) if (o !== r && Math.abs(near(sim, r.d, o.d)) < 8) sim.push(o, (sign(o.x - r.x)) * 14, r.i); } else swap(sim, r, tgt, n, m); break;
  }
  end(sim, r, r.actN);
}
// The skill is over. n = -1: something stopped it.
export function end(sim, r, n) {
  S2.stop(sim, r);
  r.act = 0; r.soar = r.ghost = r.surf = r.horn = r.stone = r.dive = 0; r.load = -1; const o = sim.r[r.actTgt]; if (o && o.leafBy === r.i) o.leafBy = -1; r.actTgt = -1;
  sim.emit('skillend', r, { n });
}
export function stop(sim, r) { if (r.act <= 0) return; if (r.load >= 0) toss(sim, r, r.load, 0); if (r.char.id === 'tanuki' && r.actTgt >= 0) return; end(sim, r, -1); }

function breathe(sim, r, w, m, push) {
  r.breath = 0.7; r.fireD = r.d; r.fireX = r.x; r.fireM = m; r.fireW = w; r.actHit = 0; r.roadHit = 0;
  const c = laneOf(r.x) * LANE;
  for (let k = 1; k <= 7; k++) { const d = r.d + k * 10, x = c + sim.inRoad(d, r.x, r.x - c + m * k * 10); if (floorAt(sim, d, x)) sim.fires.push({ id: sim.nextId++, d, x, owner: r.i, t: 0, kind: 'road', life: 3.5, push, used: false }); }
}
function toss(sim, r, tgt, steer, auto = false) {
  const o = sim.r[tgt], pay = Math.min(1, r.actPay); if (r.local) { if (o && !auto) sim.turbo(r, 1.7 + 0.5 * Math.max(0, r.act) + pay, 'horn', true); else sim.turbo(r, (auto ? 0.4 : 0.8 + 0.4 * Math.max(0, r.act)) + pay, 'horn', !auto); }
  r.load = -1; if (!o || !o.held || o.held.by !== r.i) return;
  o.held = null; o.flung = 0.56; o.flungBy = r.i; o.freeT = sim.t + 3; o.mercy = Math.max(o.mercy, 3);
  if (o.local) { o.flungV = r.v + 5; o.v = o.flungV; o.vx = 12 * steer; o.vh = TOSS; o.air = true; o.airT = 0; }
  sim.emit('toss', o, { o, by: r.i });
}
function swap(sim, r, tgt, td, tx) {
  const o = sim.r[tgt], d = r.d, x = r.x; if (!o) return;
  const free = !o.local || swappable(sim, r, o); o.leafBy = -1;
  let chased = false;
  if (free) { for (const l of [sim.rockets, sim.balls]) for (const q of l) if (l === sim.rockets ? q.target === r.i : !q.back && q.owner !== r.i && Math.abs(near(sim, q.d, r.d)) < 60) { if (l === sim.rockets) q.target = o.i; q.sure = true; chased = true; } }
  if (o.local && free) { o.d = d; o.x = x; if (r.sticky > 0) o.sticky = Math.max(o.sticky, r.sticky); if (r.slick > 0) o.slick = Math.max(o.slick, r.slick); o.mercy = chased ? 0 : 3; sim.turbo(o, 0.5, 'swap'); }
  if (r.local) { r.d = td; r.x = tx; r.sticky = r.slick = 0; if (r.act > 0) sim.turbo(r, 1.25, 'swap', true); r.invuln = Math.max(r.invuln, 1); }
  r.noPass = o.noPass = sim.t + 1;
  for (const [q, qd, qx] of [[r, td, tx], [o, d, x]]) if (!q.local && q.net) { q.d = qd; q.x = qx; q.net.d = qd - q.net.dv * Math.min(q.net.age, 0.35); q.net.x = qx; if (q === o) { q.swapT = sim.t + 0.9; q.swapGap = Math.abs(td - d); } }
  sim.emit('swapped', r, { o, lead: true }); if (free) sim.emit('swapped', o, { o: r });
}
// The marked cart got rid of the leaf (shield or gong).
export function dropLeaf(sim, o) { if (o.leafBy < 0) return false; const by = o.leafBy, r = sim.r[by]; o.leafBy = -1; sim.emit('leafoff', o, { by }); if (r && r.actTgt === o.i) { if (r.local) r.ki = Math.min(3, r.ki + 1); end(sim, r, -1); } return true; }

/* ---------- every step, on every device ---------- */
export function tick(sim, r, dt) {
  S2.status(sim, r, dt);
  if (r.breath > 0) { const q = r.fireD; for (const o of sim.r) if (o !== r && !o.out && !(r.actHit & (1 << o.i))) { const ds = near(sim, q, o.d); if (ds > 3 && ds < FIRE_LEN && o.h - o.g < 3 && Math.abs(o.x - (r.fireX + r.fireM * ds)) < r.fireW + 0.6) { r.actHit |= 1 << o.i; if (sim.canHit(o) && r.local) r.actN++; sim.hit(o, 'breath', r.i); } } }
  if (r.act <= 0) return;
  r.act -= dt; r.actT += dt; const id = r.char.id, over = r.act <= 0;
  if (S2.IDS.has(id)) S2.tick(sim, r, dt);
  else if (id === 'crane') {
    if (r.dive > 0) { r.dive -= dt; r.x = damp(r.x, laneOf(r.x) === laneOf(r.slamX) ? r.slamX : r.x, 14, dt); if (r.dive <= 0) slam(sim, r); return; }
    r.soar = Math.max(r.act, 0.05);
    if (over) { if (!floorAt(sim, r.d + 40, r.x) || !floorAt(sim, r.d, r.x) || !floorAt(sim, r.d + 20, r.x)) { r.act = 0.05; return; } if (r.local) sim.turbo(r, 0.4, 'crane'); end(sim, r, r.actN); } // no slam, and never down into a hole
  } else if (id === 'fox') {
    r.ghost = Math.max(r.act, 0.02);
    for (const o of sim.r) if (o !== r && !o.out && !(r.actHit & (1 << o.i)) && Math.abs(near(sim, r.d, o.d)) < 3.2 && Math.abs(o.x - r.x) < 2.4) { r.actHit |= 1 << o.i; if (sim.canHit(o) && o.shield <= 0) { r.actN++; sim.gain(r, 0.25, 'haunt'); } sim.hit(o, 'haunt', r.i); }
    if (over) { if (r.local) sim.turbo(r, 0.4, 'fox'); end(sim, r, r.actN); }
  } else if (id === 'koi') {
    r.surf = Math.max(r.act, 0.02);
    for (const o of sim.r) if (o !== r && !o.out && !(r.actHit & (1 << o.i))) { const ds = near(sim, r.d, o.d); if (ds > 1 && ds < 9 && Math.abs(o.x - r.x) < 5 && o.h - o.g < 2.5) { r.actHit |= 1 << o.i; if (sim.canHit(o) && o.shield <= 0) r.actN++; if (sim.hit(o, 'sweep', r.i, { dir: sign(o.x - r.x) })) sim.emit('wavehit', o, { by: r.i }); } }
    for (const l of [sim.mochis, sim.fires]) for (const q of l) if (q.owner !== r.i || l === sim.mochis) { const ds = near(sim, r.d, q.d); if (ds > 0 && ds < 9 && Math.abs(q.x - r.x) < 5) q.dead = true; }
    if (over) { if (!floorAt(sim, r.d + 25, r.x) || !floorAt(sim, r.d, r.x)) { r.act = 0.05; return; } if (r.local) { sim.turbo(r, 0.4, 'koi'); r.air = true; r.vh = 0; } end(sim, r, r.actN); }
  } else if (id === 'dragon') { if (over) { if (r.local) { sim.emit('skill2', r, { tgt: -2, d: r.d, x: r.x, n: 1.8, m: 0 }); finish(sim, r, -2, 1.8, 0); } else end(sim, r, 0); } }
  else if (id === 'beetle') {
    r.horn = Math.max(r.act, 0.02);
    if (r.load >= 0) { r.loadT += dt; if (r.local && r.loadT > (sim.online ? 0.45 : HOLD)) { second(sim, r, true); return; } }
    if (over) { if (r.local) { if (r.load >= 0) second(sim, r, true); else { toss(sim, r, -1, 0, true); end(sim, r, r.actN); } } else end(sim, r, 0); }
  } else if (id === 'tanuki') {
    if (over) { if (r.stone > 0 || r.actTgt < 0) { if (r.local) sim.turbo(r, 0.4, 'stone'); end(sim, r, 0); } else if (!r.local || !second(sim, r)) end(sim, r, 0); }
    else if (r.actTgt >= 0 && r.local && !swappable(sim, r, sim.r[r.actTgt])) fizzle(sim, r);
  }
}
function slam(sim, r) {
  let n = 0; const d = r.slamD, x = r.slamX; r.dive = 0; r.h = r.g; r.vh = 0; r.air = false; r.lastRise = 0;
  end(sim, r, r.actN); r.invuln = Math.max(r.invuln, 0.3); sim.emit('slam', r, { n: 0, d, x }); const ev = sim.events[sim.events.length - 1];
  for (const o of sim.r) {
    if (o === r || o.out || o.h - o.g > 2) continue; const q = Math.hypot(near(sim, d, o.d) * 0.8, o.x - x); if (q > 10) continue;
    if (q < 5) { if (sim.canHit(o) && o.shield <= 0) n++; sim.hit(o, 'stomp', r.i); } else sim.push(o, sign(o.x - x) * 16, r.i);
  }
  ev.n = n; if (r.local) sim.turbo(r, 1.8 + 0.35 * Math.min(2, n) + r.actPay, 'slam', true);
}
