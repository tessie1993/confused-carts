// Bumper cars. A quick tap on DRIFT shoves the cart sideways; what it touches goes flying, and that pays.
// Deterministic, 120 Hz, nothing made per step. The device that drives a cart decides what happens to it.
import { clamp, mod, sign } from './core.js';
import { BUMPERS } from './roster.js';
import { guard, guarding } from './skills2.js';
import { LANE, laneOf } from './track.js';
import * as CQ from './conquer.js';

export const SHOVE = 0.28, TAP = 0.2; // seconds: length of the dash, longest press that is still a tap
export const DASH = 5, ALONG = 4.8, ACROSS = 3.4; // metres
const LAG = 2.5; // a dasher from another phone is drawn late, so its dash reaches a little further
const FOR = 1.5, CHAIN_WINDOW = 0.8, SAFE = 1.2, PUSH = 30, REAR_PUSH = 14, MAX_VX = 75, MAX_N = 5;
// What the computer drivers carry.
export const FIT = { crane: 'spring', fox: 'cat', koi: 'rubber', dragon: 'cracker', beetle: 'iron', tanuki: 'mochi', daruma: 'rubber', kappa: 'mochi', cat: 'cat', rabbit: 'spring', kasa: 'cracker', tengu: 'rubber' };
const kit = (r) => BUMPERS[r.bumper] || BUMPERS.rubber;
const near = (sim, a, b) => mod(b - a + sim.L / 2, sim.L) - sim.L / 2;

export function init(sim, r, def) {
  r.bumper = BUMPERS[def.bumper] ? def.bumper : r.kind === 'ai' ? FIT[r.char.id] || 'rubber' : 'rubber';
  r.kit = { bumper: r.bumper, paint: def.paint || 'own', horn: def.horn || 'bell' };
  r.shove = 0; r.shoveDir = 0; r.shoveCool = 0; r.wob = 0; r.bumpBy = -1; r.bumpFor = 0; r.bumpSafe = 0; r.bumps = 0; r.bumpsIn = 0;
  r.tapAt = -1; r.lastSide = 0; r.dashed = 0; r.bumpN = 0; r.bumpP = 0; r.bumpDir = 0; r.payK = 1; r.railPaid = false; r.aiBumpT = -99;
  r.bumpPaid = new Float32Array(sim.nR).fill(-99); // when each cart last paid in full for bumping this one
}

/* ---------- the tap ---------- */
export const canShove = (r) => r.shoveCool <= 0 && !r.air && r.v > 20 && !r.out && r.spin <= 0 && r.fall <= 0 && !r.held && r.flung <= 0 && r.flat <= 0 && r.tube <= 0 && r.hook <= 0 && r.horn <= 0 && r.ghost <= 0 && r.soar <= 0 && r.stone <= 0 && r.surf <= 0;

// Called once a step for every cart this device drives. Computer drivers ask with in.shove, people tap DRIFT.
export function press(sim, r) {
  if (Math.abs(r.steer) > 0.22) r.lastSide = sign(r.steer);
  const inp = r.in;
  if (inp.shove) { shove(sim, r, sign(inp.shove)); return; }
  if (r.kind === 'ai' || r.bot || r.finished) return;
  if (sim.bout) { if (inp.drift && !r.prev.drift) shove(sim, r, 0); return; } // no drifting in the ring: the press is the shove
  if (inp.drift && !r.prev.drift) r.tapAt = r.air ? -1 : sim.t; // in the air a press is a trick
  else if (!inp.drift && r.prev.drift) { if (r.tapAt >= 0 && sim.t - r.tapAt < TAP) shove(sim, r, 0); r.tapAt = -1; }
}
// Which way a plain tap goes: where you steer, else to the nearest cart, else the last side steered.
function aim(sim, r) {
  if (Math.abs(r.steer) > 0.22) return sign(r.steer);
  let best = 0, low = 1e9;
  for (const o of sim.r) { if (o === r || o.out) continue; const ds = Math.abs(near(sim, r.d, o.d)), dx = o.x - r.x; if (ds < 9 && Math.abs(dx) < 9 && ds + Math.abs(dx) < low) { low = ds + Math.abs(dx); best = sign(dx); } }
  return best || r.lastSide || (r.x - laneOf(r.x) * LANE > 0 ? -1 : 1);
}
export function shove(sim, r, dir) {
  if (!canShove(r)) return false;
  r.shoveDir = dir || aim(sim, r); r.shove = SHOVE; r.shoveCool = kit(r).rest; r.dashed = 0;
  sim.emit('shove', r, { dir: r.shoveDir });
  return true;
}
// Sideways speed of the dash in this step, m/s. It adds up to DASH metres.
export const dash = (r) => (r.shove > 0 ? r.shoveDir * (DASH / SHOVE) * (Math.PI / 2) * Math.sin(Math.PI * (1 - r.shove / SHOVE)) : 0);

/* ---------- contact ---------- */
// Can a bump move this cart at all?
const loose = (o) => !(o.out || o.fall > 0 || o.held || o.flung > 0 || o.ghost > 0 || o.soar > 0 || o.tube > 0);
const free = (o) => loose(o) && o.bumpSafe <= 0 && o.mercy <= 0 && o.spin <= 0 && o.dive <= 0;
const armoured = (o) => o.shield > 0 || o.stone > 0 || o.horn > 0 || guarding(o);
// Fairness: computer drivers together leave the player a few seconds of peace.
export function fair(sim, by, o) {
  if (by.kind !== 'ai' || o.kind !== 'human') return true;
  if (sim.first && sim.t < 20) return false;
  return sim.t - o.aiBumpT >= (o.nemesis === by.i && sim.level > 0.75 ? 4 : 6);
}

export function step(sim) {
  const R = sim.r, n = R.length;
  for (let i = 0; i < n; i++) {
    const a = R[i];
    if (a.shove > 0 && a.fall <= 0 && !a.out && !a.held) for (let j = 0; j < n; j++) if (j !== i && !(a.dashed & (1 << j))) touch(sim, a, R[j]);
    if (a.bumpFor > FOR - CHAIN_WINDOW && a.bumpBy >= 0 && a.bumpN < MAX_N) for (let j = 0; j < n; j++) if (j !== i && j !== a.bumpBy) passOn(sim, a, R[j]);
  }
}
function touch(sim, a, o) {
  if (!loose(o)) return;
  const sc = (a.scale + o.scale) / 2, ds = near(sim, a.d, o.d), dx = o.x - a.x, round = kit(a).round;
  if (Math.abs(a.h - o.h) > 2.4 * sc) return;
  if (round) { if (ds * ds + dx * dx > round * round * sc * sc) return; }
  else if (Math.abs(ds) > ALONG * sc || Math.abs(dx) > (a.local ? ACROSS : ACROSS + LAG) * sc || dx * a.shoveDir < -1) return;
  const dir = sign(dx) || a.shoveDir || 1;
  a.dashed |= 1 << o.i;
  if (o.shove > 0 && (o.shoveDir === 0 || -dx * o.shoveDir > -1)) return clash(sim, a, o, dir);
  if (armoured(o)) { // the attacker bounces off
    if (a.local) { a.vx -= dir * 18; a.wob = Math.max(a.wob, 0.3); }
    a.shove = 0; sim.emit('parry', o, { by: a.i }); if (o.local) guard(sim, o, 'bump', a.i); return;
  }
  if (o.local && bumped(sim, o, a.i, dir, kit(a).push, 1) && !round) a.shove = Math.min(a.shove, 0.06);
}
function clash(sim, a, o, dir) {
  o.dashed |= 1 << a.i;
  bounce(sim, a, -dir); bounce(sim, o, dir);
  sim.emit('clash', a, { o });
}
function bounce(sim, r, dir) {
  r.shove = 0; if (!r.local) return;
  r.vx += dir * 16; r.wob = Math.max(r.wob, 0.2); r.bumpSafe = Math.max(r.bumpSafe, 0.6); r.drift = 0; r.charge = 0; sim.gain(r, 0.05, 'bump');
}
// A bumped cart that runs into another within 0.8 s bumps that one too.
function passOn(sim, o, p) {
  if (!p.local || !free(p) || armoured(p)) return;
  const sc = (o.scale + p.scale) / 2, dx = p.x - o.x;
  if (Math.abs(dx) > ACROSS * sc || dx * o.bumpDir <= 0 || Math.abs(o.h - p.h) > 2.4 * sc || Math.abs(near(sim, o.d, p.d)) > ALONG * sc) return;
  const by = sim.r[o.bumpBy];
  if (bumped(sim, p, o.bumpBy, sign(dx), o.bumpP * kit(by).chain, o.bumpN + 1) && o.local) o.vx *= 0.5;
}
// Running into the back of a cart with a boost or turbo. The front cart's device asks.
export function rear(sim, back, front) {
  const lx = front.x - laneOf(front.x) * LANE;
  return bumped(sim, front, back.i, lx > 0 ? -1 : 1, kit(back).push, 1, true);
}

/* ---------- being bumped ---------- */
// by: the cart that gets the pay, -1 none. power: 1 is a plain shove. n: place in a chain.
export function bumped(sim, o, by, dir, power = 1, n = 1, rear = false) {
  if (!o.local || !free(o) || armoured(o)) return false;
  const a = by >= 0 && by !== o.i ? sim.r[by] : null;
  if (a) { if (!fair(sim, a, o)) return false; if (a.kind === 'ai' && o.kind === 'human') o.aiBumpT = sim.t; }
  const hard = sim.rule === 'pinball' ? 3 : sim.bout ? sim.bout.push : 1, guard = sim.bout ? (1 + kit(o).guard) / 2 : kit(o).guard; // in the ring a heavy bumper helps only half
  if (rear) o.vx += dir * REAR_PUSH * hard * guard;
  else { o.vx += dir * PUSH * power * hard * guard * (a ? clamp(a.mass / o.mass, 0.6, 1.5) : 1); o.v *= 0.94; }
  o.vx = clamp(o.vx, -MAX_VX, MAX_VX);
  o.wob = Math.max(o.wob, rear || !a ? 0.3 : 0.45 * kit(a).wob);
  o.drift = 0; o.charge = 0; o.shove = 0; o.tapAt = -1;
  landed(sim, o, a ? by : -1, dir, power, n, rear);
  return true;
}
// What a bump means for both. Runs on every device.
export function landed(sim, o, by, dir, power, n, rear) {
  const a = by >= 0 ? sim.r[by] : null;
  o.bumpsIn++; o.bumpSafe = SAFE; o.bumpBy = by; o.bumpFor = FOR; o.bumpN = n; o.bumpP = power; o.bumpDir = dir; o.railPaid = false;
  if (a) {
    a.bumps++; const fresh = sim.t - o.bumpPaid[by] >= 3; if (fresh) o.bumpPaid[by] = sim.t; o.payK = fresh ? 1 : 1 / 3;
    sim.gain(a, (rear ? 0.08 : n > 1 ? 0.1 : 0.15) * o.payK, 'bump');
    const B = kit(a);
    if (a.local && !rear && n === 1) { a.vx -= dir * 6 * B.recoil; if (!B.round) a.shove = Math.min(a.shove, 0.06); }
    if (B.steal && n === 1) { const k = Math.min(B.steal * o.payK, o.ki); if (o.local) o.ki -= k; sim.gain(a, k, 'steal'); }
    sim.grudge(o, a, 1);
  }
  sim.emit('bumped', o, { by, dir, n, power, rear });
  CQ.bumped(sim, o, a, o.payK === 1);
}
// What happens to a bumped cart next: a rail (pinball) or a drop (ringout). Runs on every device.
export function reward(sim, r, by, type) {
  const a = sim.r[by]; if (!a || a === r) return;
  sim.gain(a, (type === 'ringout' ? 0.5 : 0.1) * r.payK, 'bump');
  if (sim.bout && type === 'ringout') a.score++; // +1 for who sent you over
  sim.emit(type, r, { by });
}
export function rail(sim, r) { if (r.bumpFor > 0 && r.bumpBy >= 0 && !r.railPaid) { r.railPaid = true; reward(sim, r, r.bumpBy, 'pinball'); } }
export function fell(sim, r) { if (r.bumpFor > 0 && r.bumpBy >= 0) { r.bumpFor = 0; reward(sim, r, r.bumpBy, 'ringout'); } }
