// Confuse and Conquer. A confused driver cannot tell whose side they are on, so they join yours:
// three muddle marks and a cart follows you like a duckling, with your face on a paper flag.
// Deterministic, 120 Hz, no graphics. Authority: the device that drives a cart decides its marks, whom it
// follows and its own rice (message Q in netplay.js); honks are a pure function of race time.
import { clamp, lerp, mod, sign } from './core.js';
import { LANE, laneOf } from './track.js';
import { ACROSS, ALONG, DASH, canShove, fair } from './bump.js';

export const MARKS = 3, FADE = 6; // marks to conquer; seconds until one fades
export const TERM = 10, QUEUE = 3; // races: seconds a follower stays, longest queue
export const TIME = 120, DOUBLE = 25, GRAND = 6, TRIBUTE = 0.2; // the mode: length, double rice at the end, Grand Muddle bonus, share handed over
const SAFE = 4, SAFE_MODE = 5, GAP = 5, HONK = 2.4, DT = 1 / 120;
export const WHY = ['', 'bump', 'time', 'stolen']; // for freed, in this order over the net
const near = (sim, a, b) => mod(b - a + sim.L / 2, sim.L) - sim.L / 2;
export const isMode = (sim) => sim.mode === 'conquer';
export const on = (sim) => isMode(sim) || ((sim.mode === 'race' || sim.mode === 'confusion') && !sim.first);
// What a cart has collected: rice in the mode, gold anywhere else. The online end table carries one number.
export const purse = (sim, r) => (isMode(sim) ? r.rice : r.coins);
export const fill = (sim, r, n) => { if (isMode(sim)) r.rice = n; else r.coins = n; };

export function init(sim, r, def) {
  r.muddle = 0; r.muddleT = 0; r.muddleBy = -1; r.boss = -1; r.bossT = 0; r.rice = 0; r.gang = 0; r.gangNo = 0; r.gangAt = 0;
  r.quiet = 0; r.freedWhy = 0; r.tithe = 0; r.grandOn = false; r.isBoss = !!def.boss; r.guardT = 0; r.duck = 0;
}
const playing = (o) => !(o.out || o.finished);
export const followers = (sim, i) => sim.r.filter((r) => r.boss === i && playing(r)).sort((a, b) => a.gangAt - b.gangAt || a.i - b.i);
// Own queue and own boss are friends: never a target.
export const friend = (r, o) => o.boss === r.i || (r.boss >= 0 && (o.i === r.boss || o.boss === r.boss));

/* ---------- marks ---------- */
// In a race there is one queue at a time: one joke on screen, and it stays readable. A person's queue comes first:
// a computer's queue never keeps a person from starting theirs (it breaks up when theirs begins, see step).
const human = (o) => o.kind !== 'ai';
function taken(sim, o, g) { if (isMode(sim)) return false; for (const r of sim.r) if (r.boss >= 0 && r.boss !== g.i && r.boss !== o.i && playing(r) && (!human(g) || human(sim.r[r.boss]))) return true; return false; }
function mark(sim, o, g) {
  if (!o.local || o === g || o.isBoss || !playing(o) || !playing(g) || o.quiet > 0 || o.boss === g.i || g.boss === o.i || (g.boss >= 0 && g.kind === 'ai')) return;
  o.muddleBy = g.i; o.muddleT = FADE;
  if (o.muddle >= MARKS - 1 && taken(sim, o, g)) { o.muddle = MARKS - 1; return; }
  o.muddle = Math.min(MARKS, o.muddle + 1);
  sim.emit('muddle', o, { by: g.i, n: o.muddle });
  if (o.muddle >= MARKS) conquer(sim, o, g);
}
// Every bump, on every device (from bump.js). a: who bumped, may be null. paid: false when it is farming the same cart.
export function bumped(sim, o, a, paid) {
  if (!a || !on(sim)) return;
  const own = o.boss === a.i;
  // one bump of yours on anybody and you are your own driver again
  if (a.local && a.boss >= 0 && a.kind !== 'ai') free(sim, a, 'bump');
  if (isMode(sim) && a.local && paid && !own && a.boss !== o.i) a.rice += rate(sim);
  mark(sim, o, a);
}
// Every hit by a gift or a skill, on every device (from sim.struck).
export function hit(sim, o, g) { if (on(sim)) mark(sim, o, g); }

/* ---------- conquering and freeing ---------- */
export function conquer(sim, o, g) {
  if (o.boss >= 0) free(sim, o, 'stolen');
  if (g.boss >= 0 && g.local) free(sim, g, 'bump'); // nobody works for two
  o.muddle = 0; o.boss = g.i; o.bossT = isMode(sim) ? 999 : TERM; o.gangAt = sim.t; o.quiet = 0;
  sim.gain(o, 0.3, 'sorry'); // a conquered cart always gets something back
  joined(sim, o, g);
}
// What a new follower means for everybody. Runs on every device (netplay calls it for a remote cart).
export function joined(sim, o, g, chain = false) {
  // in the mode a new follower hands a fifth of their rice to the new boss: here, take it, boss
  const rice = isMode(sim) && !chain ? Math.floor(o.rice * TRIBUTE) : 0;
  if (rice) { if (o.local) o.rice -= rice; if (g.local) g.rice += rice; }
  sim.emit('conquered', o, { by: g.i, chain, rice });
  sim.gain(g, chain ? 0.25 : 0.5, 'conquer');
  // conquer somebody who has followers and the whole queue changes sides
  for (const f of sim.r) if (f.local && f.boss === o.i && f !== g) { f.boss = g.i; f.bossT = isMode(sim) ? 999 : TERM; f.gangAt = sim.t + 0.001 * (f.i + 1); joined(sim, f, g, true); }
}
export function free(sim, f, why) {
  const by = f.boss; if (by < 0) return;
  f.boss = -1; f.bossT = 0; f.muddle = 0; f.quiet = isMode(sim) ? SAFE_MODE : SAFE; f.freedWhy = WHY.indexOf(why);
  if (why !== 'stolen' && f.local && playing(f) && f.spin <= 0 && f.fall <= 0 && !f.held) sim.turbo(f, 0.8, 'pay');
  sim.emit('freed', f, { by, why });
}

/* ---------- every step ---------- */
const rate = (sim) => (sim.t >= TIME - DOUBLE ? 2 : 1);
export function step(sim) {
  if (!on(sim)) return;
  const R = sim.r, mode = isMode(sim), t = sim.t;
  for (const r of R) r.gang = 0;
  for (const r of R) {
    if (r.quiet > 0) r.quiet -= DT;
    if (r.muddle > 0 && (r.muddleT -= DT) <= 0) { r.muddle--; r.muddleT = FADE; }
    if (r.boss < 0) continue;
    const b = R[r.boss];
    if (!mode && r.bossT > 0) r.bossT -= DT;
    if (r.local) {
      if (!playing(r) || !b || !playing(b)) free(sim, r, 'time');
      else if (!mode && r.bossT <= 0) free(sim, r, 'time');
      else if (mode && r.kind === 'ai' && t - r.gangAt > LOYAL_FOR) free(sim, r, 'time'); // computers forget whom they work for; people have to bump
    }
    if (r.boss >= 0) R[r.boss].gang++;
  }
  if (!mode && R.some((b) => b.gang && human(b))) for (const f of R) if (f.local && f.boss >= 0 && !human(R[f.boss])) { R[f.boss].gang--; free(sim, f, 'time'); }
  for (const b of R) {
    if (!b.gang) { b.grandOn = false; continue; }
    const q = followers(sim, b.i);
    q.forEach((f, k) => { f.gangNo = k; });
    if (!mode) for (let k = 0; k < q.length - QUEUE; k++) if (q[k].local) free(sim, q[k], 'time');
    // a queue honks, one after the other (a person who follows keeps their own horn)
    for (const f of q) if (f.kind === 'ai' && mod(sim.tick - 40 * f.gangNo, Math.round(HONK / DT)) === 0 && t - f.gangAt > 0.5) sim.emit('honk', f, { horn: f.kit.horn });
    // Grand Muddle: everybody else works for you
    let others = 0; for (const o of R) if (o !== b && playing(o) && !o.isBoss) others++;
    const all = others >= 3 && q.length >= others;
    if (all && !b.grandOn) {
      sim.emit('grandmuddle', b, { n: q.length });
      sim.gain(b, 2, 'conquer'); if (b.local && mode) b.rice += GRAND * rate(sim);
      for (const f of q) sim.emit('honk', f, { horn: f.kit.horn });
    }
    b.grandOn = all;
  }
  if (!mode || sim.phase !== 'race') return;
  if (t >= TIME - DOUBLE && !sim.doubled) { sim.doubled = true; sim.emit('ricedouble', null, {}); }
  if (sim.tick % 120 === 0 && t > 0) for (const r of R) if (r.local && r.gang) r.rice += r.gang * rate(sim);
  if (t >= TIME) for (const r of R) sim.finish(r);
}
const LOYAL_FOR = 12; // seconds a computer follower stays in the mode
// A human follower keeps the wheel; their boss gets a third of the ki they earn on top.
export function tithe(sim, r, n) {
  r.tithe += n / 3; if (r.tithe < 0.1) return;
  const b = sim.r[r.boss]; n = r.tithe; r.tithe = 0;
  if (b.local) sim.gain(b, n, 'gang'); else sim.emit('tithe', r, { to: b.i, n });
}

/* ---------- computer drivers ---------- */
// How much a driver wants to bump this one: finish off a muddled cart, or take a whole queue.
export function want(sim, r, o) {
  if (!on(sim) || o.isBoss || o.quiet > 0) return 0;
  const k = isMode(sim) ? 2 : 1;
  return k * (o.muddle * (o.muddleBy === r.i ? 5 : 2) + o.gang * 4 + (o.boss >= 0 ? 1 : 0) + (isMode(sim) && o.place === 1 ? 4 : 0));
}
// Called at the end of aiThink. Followers drive in line and guard the boss; in the mode the others hunt.
export function drive(sim, r, inp) {
  if (!on(sim) || r.finished || r.out || sim.phase === 'countdown') return;
  if (r.boss >= 0) { if (r.kind === 'ai') follow(sim, r, inp); }
  else if (isMode(sim)) pace(sim, r, inp);
}
function follow(sim, r, inp) {
  const b = sim.r[r.boss], tr = sim.track, lane = laneOf(r.x), off = lane * LANE, k = r.gangNo;
  let lead = b; if (k > 0) for (const o of sim.r) if (o.boss === r.boss && o.gangNo === k - 1) lead = o;
  const err = near(sim, r.d, b.d - GAP * (k + 1));
  const look = 12 + r.v * 0.35, w = tr.F(r.x).w[tr.idx(r.d + look * 0.6)];
  let x = laneOf(lead.x) === lane ? lead.x + (k & 1 ? -1.1 : 1.1) : r.x;
  if (!lane && laneOf(lead.x)) { const q = tr.branches[laneOf(lead.x) - 1], ds = near(sim, r.d, q.s0); if (ds > -4 && ds < 130) x = r.x + (q.side * Math.min(Math.abs(q.x0), tr.edge(r.d + 3, q.side) - 2) - r.x) * 2; }
  // soak up what was meant for the boss
  for (const q of sim.rockets) if (q.target === b.i && laneOf(q.x) === lane) { const ds = near(sim, q.d, r.d); if (ds > 0 && ds < 70) x = q.x; }
  x = clamp(x, off - (w - 2), off + w - 2);
  const want = Math.atan2(x - r.x, look) * 1.25, carry = (tr.val('k', r.d + 4, r.x) * r.v * (1 - r.assist) + r.psi * 1.35) / (1.3 * r.kTurn);
  const s = clamp((want - r.psi) * 5 + carry * 0.85, -1, 1);
  inp.steer = lerp(inp.steer, r.confuse > 0 ? -s : s, 0.35); inp.drift = false; inp.gas = true; inp.brake = false;
  r.band = clamp((Math.max(30, b.v) + clamp(err * 1.6, -26, 26)) / (66 * r.kSpeed), 0.45, 1.45);
  inp.boost = err > 30 && r.ki > 0.3;
  // the duckling tow: loyalty pulls a follower into its place in the line, so the queue stays in the picture
  if (sim.phase === 'race' && !r.air && !r.fall && !(r.spin > 0) && laneOf(b.x) === lane) {
    r.v = Math.max(0, r.v + clamp(b.v + clamp(err * 2, -30, 30) - r.v, -40, 40) * 2.5 * DT);
    if (Math.abs(err) > 0.5) r.d += clamp(err * 2.5, -36, 36) * DT;
  }
  inp.ability = false; inp.aim = 0;
  inp.gift = !!r.gift && r.giftRoll <= 0 && (r.gift === 'shield' || (r.gift === 'turbo' && err > 25));
  // bump whoever comes near the boss, never the boss or a colleague
  inp.shove = 0;
  if (!canShove(r) || r.drift || sim.t < r.guardT) return;
  const reach = DASH + ACROSS - 1;
  for (const o of sim.r) {
    if (o === r || o.out || o.finished || friend(r, o) || o.bumpSafe > 0 || o.mercy > 0 || laneOf(o.x) !== lane || !fair(sim, r, o)) continue;
    const ds = near(sim, r.d, o.d), dx = o.x - r.x, side = sign(dx) || 1;
    if (Math.abs(ds) > ALONG || Math.abs(dx) > reach || Math.abs(near(sim, o.d, b.d)) > 16 + GAP * k) continue;
    const bx = b.x - r.x; if (Math.abs(near(sim, r.d, b.d)) < ALONG + 1 && bx * side > 0 && Math.abs(bx) < reach) continue; // the boss is in the way
    inp.shove = side; r.guardT = sim.t + 3; return;
  }
}
// In the mode the pack has to stay together, and a driver with nobody to lead goes looking for somebody.
function pace(sim, r, inp) {
  if (r.kind !== 'ai') return;
  let sum = 0, n = 0, human = null, prey = null, top = -1e9;
  for (const o of sim.r) {
    if (o.out) continue; sum += o.d; n++; if (o.kind !== 'ai') human = o;
    if (o === r || friend(r, o)) continue;
    const ds = near(sim, r.d, o.d); if (ds < -90 || ds > 110) continue;
    const v = want(sim, r, o) * 12 - Math.abs(ds); if (v > top) { top = v; prey = o; }
  }
  const centre = human ? human.d : sum / n;
  let band = 0.945 + r.skill * 0.055 + clamp((centre - r.d) / 500, -0.1, 0.1);
  if (prey) band += clamp((near(sim, r.d, prey.d)) / 220, -0.09, 0.09);
  r.band = clamp(band, 0.82, 1.14);
}

/* ---------- online ---------- */
// What the driving device says about its cart, whenever one of these changes: [muddle, muddled by, boss, why freed, rice].
export const state = (r) => [r.muddle, r.muddleBy, r.boss, r.boss < 0 ? r.freedWhy : 0, r.rice];
// The same news on another device, with the events that make it seen and heard.
export function told(sim, r, [muddle, by, boss, why, rice]) {
  const R = sim.r, was = r.boss;
  muddle = clamp(Math.round(muddle), 0, MARKS);
  if (muddle > r.muddle && R[by]) sim.emit('muddle', r, { by, n: muddle });
  r.muddle = clamp(muddle, 0, MARKS - 1); r.muddleBy = R[by] ? by : -1; r.muddleT = FADE;
  if (boss !== was) {
    const g = R[boss];
    if (g && g !== r) { if (was >= 0) sim.emit('freed', r, { by: was, why: 'stolen' }); r.boss = boss; r.bossT = isMode(sim) ? 999 : TERM; r.gangAt = sim.t; joined(sim, r, g); }
    else { r.boss = -1; r.bossT = 0; sim.emit('freed', r, { by: was, why: WHY[why] || 'time' }); }
  }
  r.rice = rice;
}
export function paid(sim, i, n) { const b = sim.r[i]; if (b && b.local) sim.gain(b, clamp(n, 0, 1), 'gang'); }
