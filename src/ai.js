// Rivals use the same controls as the player: they steer, drift for turbos and ki, save or spend it, shoot and get it wrong.
import { clamp, lerp, mod, rng, sign } from './core.js';
import { DRIFT } from './sim.js';
import { LANE, laneOf } from './track.js';
import { leafTarget } from './skills.js';
import * as CQ from './conquer.js';
import * as S2 from './skills2.js';
import { train as trainAt } from './roadkit.js';
import { ACROSS, ALONG, DASH, SHOVE, canShove, fair } from './bump.js';
import { think as ringThink } from './ring.js';

const SLOTS = [40, 18, 6, -10, -28]; // metres from the best human
const MOOD = [1.5, 4]; // seconds a driver leaves it after a shove
// What the difficulty does to the pack, by level: metres every place moves against the person, pace, and how far it still holds back at the finish.
export const EASE = [[0.25, -50, -0.045, 1], [0.55, -44, -0.044, 0.8], [0.75, -4, -0.004, 0.3], [0.95, 6, 0.004, 0.2]];
function ease(lv) {
  let i = 1; while (i < EASE.length - 1 && lv > EASE[i][0]) i++;
  const a = EASE[i - 1], b = EASE[i], q = clamp((lv - a[0]) / (b[0] - a[0]), 0, 1); return a.map((v, k) => lerp(v, b[k], q));
}
const STYLE = {
  crane: { drift: 0.7, shoot: 0.5, boost: 0.6 }, fox: { drift: 1, shoot: 0.6, boost: 0.5 }, koi: { drift: 0.6, shoot: 0.5, boost: 0.7 },
  dragon: { drift: 0.4, shoot: 0.9, boost: 0.9 }, beetle: { drift: 0.3, shoot: 0.7, boost: 0.8 }, tanuki: { drift: 0.8, shoot: 0.8, boost: 0.5 },
};
export function aiInit(sim, r) {
  const R = rng(sim.seed * 131 + r.i * 977 + 3);
  r.ai = { R, st: STYLE[r.char.id] || S2.STYLE[r.char.id], lane: R.range(-0.6, 0.6), laneT: 0, slip: 0, slipT: R.range(6, 14), slipDir: 1, rel: 0.5, giftT: 0, abT: 0, tapT: 0, chance: 0, act: false, save: false, retort: 0, nemT: 0, start: R() < 0.25 + r.skill * 0.55 ? R.range(0.06, 0.38) : R.range(-0.2, 0.9), avoid: 0, wide: 0, wideX: 0, bend: false, eye: 0, nerve: R.range(0.1, 0.3), mood: R.range(1, 6), saw: -1, mist: { wide: 0, early: 0, waste: 0 } }; // mist counts the visible blunders
}
export function aiThink(sim, r, dt) {
  think(sim, r, dt); CQ.drive(sim, r, r.in);
}
function think(sim, r, dt) {
  const a = r.ai, R = a.R, tr = sim.track, F = tr.F(r.x), lane = laneOf(r.x), off = lane * LANE, inp = r.in, sk = r.skill, L = sim.L, t = sim.t;
  inp.brake = false; inp.gift = false; inp.ability = false; inp.aim = 0; inp.shove = 0;
  if (sim.phase === 'countdown') { inp.gas = t > -a.start; inp.steer = 0; return; }
  inp.gas = true;
  if (sim.bout) return ringThink(sim, r, dt);
  if (r.out) return;
  if (r.finished) { inp.boost = false; inp.drift = false; }
  const look = 14 + r.v * 0.5, si = tr.idx(r.d + look), w = F.w[tr.idx(r.d + look * 0.6)], rx = r.x - off;
  const kA = tr.val('k', r.d + 25, r.x), kB = tr.val('k', r.d + 70, r.x), curl = F.curl[tr.idx(r.d)];
  a.laneT -= dt; if (a.laneT <= 0) { a.laneT = R.range(1.6, 4); a.lane = clamp(a.lane + R.range(-0.5, 0.5), -0.75, 0.75); }
  let x = a.lane * w * 0.55 + clamp((kA + kB) * 330, -0.55, 0.55) * w;
  if (curl > 0.03) x = a.lane * w * 0.75;
  else if (Math.abs(kB * r.v) > 1.1 && Math.abs(F.k[tr.idx(r.d + 6)] * r.v) < 0.6) x = -sign(kB) * w * (0.25 + 0.35 * sk); // go in wide
  x += off;
  // Aim for gifts and arrow pads, steer around trouble.
  const near = (s) => mod(s - r.d + L / 2, L) - L / 2;
  let bestP = 1e9;
  if (!r.finished) {
    for (const p of sim.pads) { const ds = near(p.s), c = Math.abs(p.x - r.x); if (ds > 8 && ds < 85 && c < ds * 0.1 && ds < bestP && sk > a.lane * 0.3) { bestP = ds; x = p.x; } }
    if (!r.gift) for (const p of sim.gifts) { const ds = near(p.s), c = Math.abs(p.x - r.x); if (p.off < t && ds > 6 && ds < 80 && c < 3 + ds * 0.1 && ds < bestP) { bestP = ds; x = p.x; } }
    const rs = mod(r.d, L); for (const c of sim.coins) { let ds = c.s - rs; if (ds < -90) ds += L; if (ds > 60 || ds < 5) continue; if ((c.taken ? c.taken[r.i] : c.off) < t && ds > 5 && ds < 60 && Math.abs(c.x - r.x) < 2 + ds * 0.2 && (ds < bestP || (sim.mode === 'coins' && ds < bestP + 30))) { bestP = ds; x = c.x; } }
  }
  const hunt = !r.finished && r.boss < 0 && shover(sim, r, a, inp, near, dt);
  if (hunt !== false) x = hunt;
  const dodge = (s, ox, rad, range) => {
    const ds = near(s); if (ds < 1 || ds > range) return;
    const e = x - ox, reach = Math.abs(e) < rad || Math.abs(r.x - ox) < rad * 0.8;
    if (reach) { const side = Math.abs(r.x - ox) > 0.4 ? sign(r.x - ox) : ox > off ? -1 : 1; let nx = ox + side * (rad + 0.6); if (Math.abs(nx - off) > w - 1.6) nx = ox - side * (rad + 0.6); x = nx; }
  };
  const care = 22 + sk * 45;
  for (const h of sim.hazards) {
    if (h.type === 'cat') { for (const q of h.rice) dodge(q.s, q.x, 2.8, care * 0.7); continue; }
    if ((h.type === 'lantern' || h.type === 'daruma') && !h.on) continue;
    dodge(h.cs ?? h.s, h.x, 3.8, h.type === 'daruma' ? care * 1.7 : care * 1.2);
  }
  for (const o of sim.objects) if (o.off < t) {
    if (o.type === 'daikon') dodge(o.s, o.x, 2.8, care);
    else if (o.type === 'sumo') { if (!sim.sumoOk(r)) dodge(o.s, sim.sumoX(o), 3.6, care); }
    else if (o.type === 'koinobori' || o.type === 'umbrella') { const ds = near(o.s); if (ds > 6 && ds < 70 && Math.abs(o.x - r.x) < 3.5) x = o.x; }
  }
  for (const z of tr.feats) if (z.type === 'train' && z.lane === lane) { const p = trainAt(z, t, L), ds = near(p.dir > 0 ? z.s1 : z.s0); if (p.warn && ds > -(z.s1 - z.s0) - 40 && ds < z.s1 - z.s0 + 90) dodge(r.d + 20, off + p.x, 3.8, 40); }
  if (r.horn > 0 || r.soar > 0 || r.surf > 0) a.slip = a.wide = 0;
  for (const m of sim.mochis) if (r.surf <= 0 && r.soar <= 0) dodge(m.d, m.x, 2.7, care * 0.8);
  for (const m of sim.fires) { if (m.owner !== r.i) dodge(m.d, m.x, 3, care * 0.8); }
  // Tuck in behind the cart ahead, then swing out.
  let ahead = null, ad = 42;
  for (const o of sim.r) if (o !== r && !o.out) { const ds = near(o.d); if (ds > 5 && ds < ad) { ad = ds; ahead = o; } }
  if (ahead && !r.finished && bestP > 40 && hunt === false) { if (r.draftFull) x = ahead.x + (ahead.x > off ? -5 : 5); else if (a.lane > -0.2 && Math.abs(ahead.x - r.x) < 5) x = ahead.x; }
  x = clamp(x, off - (w - 2), off + w - 2);

  // Mistakes: a wobble now and then, more often for weaker drivers.
  a.slipT -= dt;
  if (a.slipT <= 0) { a.slipT = R.range(8, 20) * (0.6 + sk); if (!r.finished && R() > sk * 0.65) { a.slip = R.range(0.35, 0.8); a.slipDir = R() < 0.5 ? -1 : 1; } }
  if (a.slip > 0) { a.slip -= dt; x += a.slipDir * 7; }
  // Running wide: now and then a corner is met too late and the cart sails to the outside.
  const bend = Math.abs(kB * r.v) > 0.3;
  if (bend && !a.bend && !r.finished && R() < (1 - sk) * 0.36) { a.wide = R.range(0.9, 1.5); a.wideX = -sign(kB); a.mist.wide++; }
  a.bend = bend;
  if (a.wide > 0) { a.wide -= dt; x = off + a.wideX * (w - 2); }
  // Side roads: decide well before the split, then commit.
  if (!lane && !r.finished && !r.giant) for (const b of tr.branches) {
    if (!tr.open(b, r.lap)) continue;
    const ds = near(b.s0); if (ds < -4 || ds > 150) { if (a.fork === b.n) a.fork = 0; continue; }
    if (a.fork !== b.n) { a.fork = b.n; const fast = r.turbo > 0.6 || r.gift === 'turbo' || (b.kind === 'mud' && r.ki > 1.3); a.take = R() < (b.take ?? (b.kind === 'mud' ? (fast ? 0.6 : 0.08 + (1 - sk) * 0.1) : b.kind === 'leap' ? 0.12 + sk * 0.3 : 0.4)); if (sim.mode === 'coins') a.take = R() < 0.5; }
    if (a.take && ds < 140) { const to = b.side * Math.min(Math.abs(b.x0), tr.edge(ds > 4 ? r.d + 3 : b.s0 - 2, b.side) - 2); x = r.x + (to - r.x) * (Math.abs(to - r.x) > 3 ? 2.2 : 1); a.wide = 0; // into the slip road as it opens
      if (b.kind === 'mud' && r.gift === 'turbo' && r.giftRoll <= 0 && ds < 14) inp.gift = true; }
  }
  const mud = lane > 0 && F.mud[tr.idx(r.d)] > 0.5 && r.turbo <= 0;
  if (mud && r.gift === 'turbo' && r.giftRoll <= 0) inp.gift = true;
  // What the skill wants: a cart in line, or a clear lane. And stepping out of what is coming.
  if (!r.finished && !(a.fork && a.take)) { const nx = skillSteer(sim, r, a, x, off, near); if (nx !== x) x = clamp(nx, off - (w - 2), off + w - 2); }

  const want = Math.atan2(x - r.x, look) * 1.25, k = F.k[tr.idx(r.d + 4)];
  const carry = (k * r.v * (1 - r.assist) + r.psi * 1.35) / (1.3 * r.kTurn);
  let steer = clamp((want - r.psi) * 5 + carry * 0.85, -1, 1);
  if (r.confuse > 0 && R() < 0.4 + sk * 0.4) steer = -steer;
  if (r.soar > 0 && r.act > 0) steer = clamp((x - r.x) * 0.45 - r.psi * 3, -1, 1);
  inp.steer = lerp(inp.steer, steer, 0.35);

  // Drift through real corners; good drivers let go on gold.
  const turn = (kA + F.k[tr.idx(r.d)]) * 0.5 * r.v, leap = lane && tr.branches[lane - 1]?.gap && !r.air;
  if (!r.finished) {
    if (!r.drift) {
      if (Math.abs(turn) > 0.3 && !r.air && curl < 0.01 && sign(turn) === sign(inp.steer) && Math.abs(inp.steer) > 0.24 && !(a.noDrift > t)) {
        if (R() < (Math.abs(turn) > 1.15 ? 1.3 : 1) * (0.6 + a.st.drift * 0.4) * (0.3 + sk * 0.7)) {
          inp.drift = true; const gold = R() < sk * 0.85; const mid = gold ? 0.84 : 0.5, err = (1 - sk) * 0.11 + 0.025; a.rel = mid + R.range(-err, err);
          if (R() < (1 - sk) * 0.3) { a.rel = R.range(0.2, 0.37); a.mist.early++; } // let go too soon
        }
        a.noDrift = t + R.range(2, 4.5);
      } else inp.drift = false;
      if (r.air && r.airT > 0.25 && !r.trickOk && R() < sk * 0.003) inp.drift = true;
    } else {
      if (r.charge >= a.rel || Math.abs(rx) > w - 2.2) inp.drift = false;
      // the stick position that makes a drift turn as much as the plain steering would
      inp.steer = clamp((steer * r.drift * clamp(1.25 - r.v / 220, 0.75, 1.15) - DRIFT.yaw) / DRIFT.bite, -1, 1) * r.drift;
    }
    // Boost on straights. With the skill coming up and somebody to use it on, the ki is saved.
    // Each time the ki is spent they pick what the next part is for.
    if (r.ki < 0.15 || a.goal === undefined) { if (!a.picked) { a.picked = true; a.goal = R() < 0.62; } } else if (r.ki > 0.5) a.picked = false;
    a.save = r.skCool < 5 && (a.goal ? r.ki > 0.12 : r.ki > 1.4 && !sim.lastLap(r) && useful(sim, r, a, near, 1.6));
    if (leap || mud) inp.boost = r.ki > 0.2 || r.boosting; // a leap needs speed, mud too
    else if (r.boosting) { if (Math.abs(turn) > 0.8 || (a.save && !a.goal && r.ki < 2.2) || r.ki < 0.1) inp.boost = false; }
    else { inp.boost = false; if (r.ki > (a.floor ??= 0.6) && !a.save && r.turbo <= 0.15 && r.act <= 0 && Math.abs(turn) < 0.4 && r.spin <= 0 && R() < 0.02 * a.st.boost) { inp.boost = true; a.floor = R.range(0.5, 1.1); } }
    // Running out of road in a bend: lift off. Better drivers notice sooner.
    if (r.wide > 0.15 && -rx * sign(F.k[tr.idx(r.d)]) > w - 2.5 - sk * 2.5) { inp.gas = false; inp.boost = false; }
    if (r.kind === 'ai' && Math.abs(turn) > 1.2) inp.boost = false;
    gifts(sim, r, a, inp, near, turn, dt);
    skills(sim, r, a, inp, near, turn, dt);
  }
  // Gentle rubber band around the best human.
  let hd = -1e9; for (const o of sim.r) if (o.kind === 'human' || o.kind === 'remote') hd = Math.max(hd, o.d);
  const lv = sim.level ?? 0.55, [, shift, pace, hold] = ease(lv), base = 0.945 + sk * 0.055 + (hd > -1e8 ? pace : 0);
  if (r.kind !== 'ai' && !r.finished) { r.band = 1; return; } // a test driver in the player's seat
  if (r.finished || hd < -1e8) { r.band = r.finished ? 0.9 : base; return; }
  // The pack: each rival has a place to be around the best human, the strongest in front.
  if (a.slot === undefined) { let rank = 0, n = 0; for (const o of sim.r) if (o !== r && o.kind === 'ai') { n++; if (o.skill > r.skill || (o.skill === r.skill && o.i < r.i)) rank++; } a.slot = SLOTS[n ? Math.round((rank / n) * (SLOTS.length - 1)) : 2]; }
  let slot = a.slot;
  // The very first race: the two weakest let the player come from behind, so there are two early passes.
  if (sim.first && a.weak === undefined) { let n = 0; for (const o of sim.r) if (o !== r && o.kind === 'ai' && (o.skill < r.skill || (o.skill === r.skill && o.i > r.i))) n++; a.weak = n < 2; }
  if (a.weak && t < 60) slot = lerp(15, -12 - 6 * (r.i % 2), clamp((t - 8) / 18, 0, 1));
  if (sim.human()?.nemesis === r.i) slot = clamp(slot, -8, 8);
  const err = hd + slot + shift - r.d, last = sim.laps * L - hd;
  let K = lv < 0.4 ? 1 : lv < 0.65 ? 0.7 : lv < 0.85 ? 0.5 : 0.3;
  if (sim.mode !== 'knockout' && sim.mode !== 'coins') K = lerp(hold, K, clamp(last / 600, 0, 1)); // the finish is earned, more so the harder it is
  r.band = base + (a.weak && t < 60 ? clamp(err / 400, -0.12, 0.05) : clamp(err / 1600, -0.05, 0) * K / 0.7 + clamp(err / 1000, 0, 0.075) * K / 0.7);
  // story stages can ask rivals who are ahead of their place to ease off more, so a slow driver is not left alone
  if (sim.slack && err < 0) r.band -= sim.slack * clamp(-err / 50, 0, 1);
  if (err < -60 && inp.boost && !r.boosting && R() < 0.7) inp.boost = false;
}

/* ---------- the shove: pick a rival alongside, line up, tap ---------- */
// Returns where to drive to line one up, or false. Weak drivers tap late and from too far, and so miss.
function shover(sim, r, a, inp, near, dt) {
  const R = a.R, sk = r.skill, t = sim.t;
  if ((sim.first && t < 20) || t < 4 || r.v < 25 || r.drift || !canShove(r)) { a.eye = 0; return false; }
  const reach = DASH + ACROSS - 1;
  let best = null, top = -1e9;
  for (const o of sim.r) {
    if (o === r || o.out || o.finished || o.fall > 0 || CQ.friend(r, o) || o.ghost > 0 || o.soar > 0 || o.tube > 0 || o.held || Math.abs(o.h - r.h) > 2.4 || laneOf(o.x) !== laneOf(r.x)) continue;
    const ds = near(o.d), dx = o.x - r.x; if (Math.abs(ds) > 12 || Math.abs(dx) > 12) continue;
    // somebody dashing at you: a sharp driver dashes back
    if (o.shove > 0 && o.shove < SHOVE - 0.06 && Math.abs(ds) < ALONG && Math.abs(dx) < reach && dx * o.shoveDir < 0 && a.saw !== o.i) { a.saw = o.i; if (R() < sk * 0.55) { inp.shove = sign(dx) || 1; return false; } }
    else if (a.saw === o.i && o.shove <= 0) a.saw = -1;
    if (o.bumpSafe > 0.2 || o.mercy > 0 || o.spin > 0 || !fair(sim, r, o) || (sk > 0.45 && (o.shield > 0 || o.stone > 0 || o.horn > 0))) continue;
    // best: close, with a rail, an edge or another cart behind it
    const side = sign(dx) || 1, lx = o.x - laneOf(o.x) * LANE, room = sim.track.edge(o.d, side) - side * lx;
    let v = -Math.abs(ds) - Math.abs(dx) * 0.5 + (room < 5 ? 5 * sk : 0) + (o.i === sim.human()?.i ? 1 : 0) + CQ.want(sim, r, o);
    for (const q of sim.r) if (q !== o && q !== r && !q.out && (q.x - o.x) * side > 0 && Math.abs(q.x - o.x) < 7 && Math.abs(q.d - o.d) < 4) { v += 3 * sk; break; }
    if (v > top) { top = v; best = o; }
  }
  if (!best || t < a.mood) { a.eye = 0; return false; }
  const ds = near(best.d), dx = best.x - r.x, slop = 1 - sk;
  if (Math.abs(ds) < ALONG - 0.6 + slop * 4 && Math.abs(dx) < reach + slop * 5 && Math.abs(dx) > 0.8) {
    if ((a.eye += dt) > a.nerve * (0.5 + slop)) { inp.shove = sign(dx); a.eye = 0; a.nerve = R.range(0.08, 0.3); a.mood = t + R.range(MOOD[0], MOOD[1]) * (1.5 - sk * 0.7) * (CQ.isMode(sim) ? 0.5 : 1); }
  } else a.eye = 0;
  if (Math.abs(ds) > 9 || sk < 0.3) return false;
  return best.x - (sign(dx) || 1) * 4.5;
}

/* ---------- gifts ---------- */
const HURTS = { temari: 1, rocket: 1, mochi: 1, gong: 1, kite: 0 };
function gifts(sim, r, a, inp, near, turn, dt) {
  const R = a.R, sk = r.skill, t = sim.t;
  // Something is about to hurt: shield or gong, better drivers in time.
  const th = r.threatN > 0 ? r.threats[0] : null;
  if (!th) a.retort = 0; else if (!a.retort) a.retort = R() < 0.15 + sk * 0.6 ? 1 : 2;
  if (!r.gift || r.giftRoll > 0) { a.fresh = null; return; }
  if (th && a.retort === 1 && th.eta < 0.6 && (r.gift === 'shield' || (r.gift === 'gong' && th.kind !== 'horn'))) { inp.gift = true; return; }
  a.giftT += dt;
  if (a.fresh !== r.gift) { a.fresh = r.gift; a.giftT = 0; a.blurt = R() < (1 - sk) * 0.45; } // weaker drivers fire at nothing
  if (a.blurt && a.giftT > 0.6) { a.blurt = false; a.mist.waste++; inp.gift = calm(sim, r, null, t); return; }
  if (a.giftT < 2 + (1 - a.st.shoot) * 4) return;
  let aim = 0, ok = a.giftT > 13, foe = null;
  if (r.gift === 'turbo') ok = ok || (Math.abs(turn) < 0.35 && r.turbo <= 0);
  else if (r.gift === 'shield') ok = ok || a.giftT > 9;
  else for (const o of sim.r) {
    if (o === r || o.out || o.finished || CQ.friend(r, o) || laneOf(o.x) !== laneOf(r.x) || (o.mercy > 1 && r.gift !== 'kite')) continue; const ds = near(o.d), dx = Math.abs(o.x - r.x);
    if (r.gift === 'gong' ? Math.abs(ds) < 12 : r.gift === 'mochi' ? ds < -5 && ds > -40 && dx < 4 : r.gift === 'temari' ? (ds > 6 && ds < 45 && Math.abs(o.x - r.x - Math.tan(r.psi) * ds * 0.9) < 1.6) || (ds < -4 && ds > -18 && dx < 1.5) : r.gift === 'rocket' ? ds > 12 && ds < 130 : ds > 25 && ds < 190) { foe = o; if (r.gift === 'temari' && ds < 0) aim = -1; ok = true; if (o.kind !== 'ai' && sim.r[o.i].nemesis === r.i) break; }
  }
  if (r.gift === 'kite' && Math.abs(turn) > 0.8) return;
  if (ok && R() < 0.03 && calm(sim, r, foe, t)) { inp.gift = true; inp.aim = aim; a.giftT = r.giftN > 1 ? 0.8 : 0; }
}
// The first race leaves a newcomer in peace for 20 s; a nemesis attacks at most every 12 s.
function calm(sim, r, o, t) {
  if (sim.first && t < 20 && HURTS[r.gift]) { if (!o) return false; if (o.kind !== 'ai') return false; }
  if (o && o.kind === 'human' && o.nemesis === r.i && HURTS[r.gift]) { if (r.ai.nemT > t) return false; r.ai.nemT = t + 12; }
  return true;
}

/* ---------- skills: when to start, how to steer, when to tap again ---------- */
function useful(sim, r, a, near, k) {
  if (S2.IDS.has(r.char.id)) return S2.useful(sim, r, k);
  const id = r.char.id; if (id === 'tanuki') { const o = sim.r[leafTarget(sim, r)]; return !!o && o.d - r.d > 20; }
  const lo = id === 'dragon' ? 10 : id === 'fox' ? 8 : 5, hi = (id === 'crane' ? 26 : id === 'dragon' ? 55 : id === 'fox' ? 40 : 35) * k;
  for (const o of sim.r) { if (o === r || o.out || o.finished || laneOf(o.x) !== laneOf(r.x) || (o.mercy > 1.5 && k <= 1)) continue; const ds = near(o.d); if (ds > lo && ds < hi) return true; }
  if (id === 'crane' && r.ai.abT > 3) for (const h of sim.hazards) { const ds = near(h.s); if (ds > 15 && ds < 60) return true; }
  return false;
}
function skills(sim, r, a, inp, near, turn, dt) {
  const R = a.R, sk = r.skill, id = r.char.id;
  if (r.act <= 0) {
    a.act = false; if (r.ki < 2 && sim.rule !== 'cool') { a.abT = 0; return; } if (r.skCool > 0) return;
    if (sim.first && sim.t < 20) return; a.abT += dt;
    const bend = Math.abs(turn), ok = useful(sim, r, a, near, 1) && (id !== 'dragon' || bend < 0.5) && (id !== 'beetle' || bend < 0.7);
    if ((ok && R() < (sim.lastLap(r) ? 0.05 : 0.02)) || (a.abT > 14 && bend < 0.4) || (r.ki > 2.9 && a.abT > 7 && bend < 0.4 && R() < 0.01)) { inp.ability = true; a.abT = 0; }
    return;
  }
  if (!a.act) { a.act = true; a.chance = R(); a.tapT = id === 'dragon' ? 0.65 + 0.6 * (1 - sk) * R() : id === 'beetle' ? R.range(0.1, 0.35) : id === 'tanuki' ? R.range(0.7, 2) : id === 'koi' ? 2.8 : 0; }
  const T = r.actT; if (T < 0.3 || r.in.ability) return; let go = false;
  if (id === 'crane') { const S = sim.ring(r, a.S ||= {}); if (S && r.dive <= 0) { for (const o of sim.r) if (o !== r && !o.out && Math.abs(o.x - S.x) < 4.2 && Math.abs(near(o.d) - (S.d - r.d) + (o.v - 65) * 0.35) < 4 && o.mercy <= 0) go = a.chance < 0.4 + 0.5 * sk; if (T > 2.4 && R() < 0.05 * sk) go = true; } }
  else if (S2.IDS.has(id)) go = S2.ai(sim, r, a, R);
  else if (id === 'fox') { for (const o of sim.r) if (o !== r && !o.out && o.gift && o.shield <= 0 && Math.abs(near(o.d)) < 4 && Math.abs(o.x - r.x) < 3 && a.chance < sk * 0.7) go = true; if (T > 2.7 && R() < 0.05) go = true; }
  else if (id === 'koi') { let ahead = false; for (const o of sim.r) if (o !== r && !o.out && !(r.actHit & (1 << o.i))) { const ds = near(o.d); if (ds > 0 && ds < 50) ahead = true; } go = T > a.tapT || (!ahead && T > 1.2 && R() < 0.03); if (go && a.chance > 0.55 + sk * 0.45) go = false; }
  else if (id === 'dragon') go = T > a.tapT && a.chance < 0.65 + sk * 0.5;
  else if (id === 'beetle') { if (r.load >= 0 ? r.loadT > a.tapT : T > 2.5 && R() < 0.05 * sk) go = true; }
  else if (id === 'tanuki') { let near1 = false; for (const q of sim.rockets) if (q.target === r.i) near1 = true; go = T > (near1 ? 0.6 : a.tapT); if (r.stone > 0) go = T > 1.4; }
  if (go) inp.ability = true;
}
function skillSteer(sim, r, a, x, off, near) {
  const id = r.char.id;
  if (S2.IDS.has(id)) x = S2.steer(sim, r, x);
  else
  if (r.act > 0 && (id !== 'tanuki') && !(id === 'beetle' && r.load >= 0)) {
    const ahead = id === 'crane' ? 0.35 * Math.max(0, r.v - 65) : 0; let b = null, bd = 60;
    for (const o of sim.r) { if (o === r || o.out || o.finished || laneOf(o.x) !== laneOf(r.x) || (id !== 'crane' && r.actHit & (1 << o.i)) || o.mercy > 1) continue; const ds = near(o.d) - ahead; if (ds > (id === 'dragon' ? 8 : 0) && ds < bd && Math.abs(o.x - r.x) < 4 + ds * 0.35) { bd = ds; b = o; } }
    if (b) return b.x + b.vx * 0.1;
  } else if (id === 'beetle' && r.load >= 0) { let b = null, bd = 45; for (const o of sim.r) { const ds = near(o.d); if (o !== r && o.i !== r.load && !o.out && ds > 8 && ds < bd) { bd = ds; b = o; } } if (b) return b.x; }
  if (id === 'dragon' && r.act <= 0) for (const m of sim.fires) if (m.owner === r.i && !m.used) { const ds = near(m.d); if (ds > 2 && ds < 40) return m.x; }
  // step aside: better drivers see it in time
  const th = r.threatN > 0 ? r.threats[0] : null;
  if (th && a.retort === 1 && th.eta < 1.1) { const to = S2.dodge(sim, r, th); if (to !== undefined && to !== null) return to; }
  if (th && r.shield <= 0 && a.retort === 1 && th.eta < 1.1 && (th.kind !== 'rocket' || th.eta < 0.5) && th.kind !== 'leaf' && th.kind !== 'kite') { const o = sim.r[th.by]; let c = o.x; if (th.kind === 'fire') { const S = sim.fireLane(o, a.S ||= {}); if (S) c = S.x + S.m * (r.d - S.d); } else if (th.kind === 'ring') { const S = sim.ring(o, a.S ||= {}); if (S) c = S.x; } else if (th.kind === 'rocket') c = r.x - (r.x > off ? -1 : 1); return c + (r.x >= c ? 1 : -1) * 8; }
  return x;
}
