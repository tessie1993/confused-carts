// A person on a phone, for tests: looks ahead, decides 20 times a second, thumbs arrive `lag` late and a bit sloppy.
import { DRIFT } from '../src/sim.js';
import { LANE, laneOf } from '../src/track.js';
import { clamp, rng, sign } from '../src/core.js';

export function human({ lag = 0.18, seed = 1, drift = false, timing = 0.04, noise = 0.08, full = false, clumsy = false } = {}) {
  // clumsy: a first timer. No drift, boost now and then, the skill seldom and late, gifts when they think of it.
  // full: also uses gifts and the skill, with an eye for the moment but not a perfect one
  const R = rng(seed + 11), q = []; let steer = 0, hold = false, boost = false, rel = 0.84, rest = 0, tap = 0, press = 0, save = full;
  return (sim, r) => {
    const tr = sim.track;
    if (sim.tick % 6 === 0) {
      const look = 18 + r.v * 0.55, x = laneOf(r.x) * LANE + clamp(tr.val('k', r.d + 30, r.x) * 250, -0.45, 0.45) * tr.val('w', r.d + look, r.x), want = Math.atan2(x - r.x, look) * 1.2;
      let s = clamp((want - r.psi) * 3 + (tr.val('k', r.d + 4) * r.v * (1 - r.assist) + r.psi * 1.35) / (1.3 * r.kTurn) * 0.8, -1, 1);
      const turn = (tr.val('k', r.d + 30) + tr.val('k', r.d + 8)) * 0.5 * r.v;
      if (drift) {
        if (!hold && !r.drift && sim.t > rest && Math.abs(turn) > 0.26 && !r.air && tr.val('curl', r.d) < 0.01) { hold = true; s = sign(turn) * Math.max(0.5, Math.abs(s)); rel = 0.81 + R.range(-timing, timing); }
        if (hold) {
          if (r.drift) { s = clamp((s * r.drift - DRIFT.yaw) / DRIFT.bite, -1, 1) * r.drift; if (r.charge >= rel - lag / DRIFT.time || (r.x - laneOf(r.x) * LANE) * r.drift > tr.val('w', r.d, r.x) - 2.5) { hold = false; rest = sim.t + 0.5; } }
          else if (Math.abs(turn) < 0.15) hold = false; else s = sign(turn) * Math.max(0.45, Math.abs(s));
        }
      }
      if (r.ki < 0.15) save = !!full && R() < 0.6; // sometimes the next part is for the skill, sometimes for speed
      if (r.ki < 0.05 || Math.abs(turn) > 0.7 || (save && r.act <= 0 && !r.boosting)) boost = false; else if (r.ki > 0.6 && Math.abs(turn) < 0.35) boost = true;
      if (full) {
        r.in.gift = r.in.ability = false; const close = (a, b) => sim.r.some((o) => { const ds = sim.track.delta(r.d, o.d); return o !== r && !o.out && ds > a && ds < b && Math.abs(o.x - r.x) < 7; });
        if (r.act > 0) { if (!tap) tap = r.actT + R.range(0.8, 2.2); if (r.actT > tap && sim.t > press) { r.in.ability = true; press = sim.t + 0.4; } } else { tap = 0; if (r.ki >= 2 && r.skCool <= 0 && sim.t > press && (close(6, 40) || r.ki > 2.8)) { r.in.ability = true; press = sim.t + 0.6; save = false; } }
        if (r.gift && r.giftRoll <= 0 && sim.t > press && R() < 0.04) { r.in.gift = true; press = sim.t + 0.3; }
      }
      if (clumsy) {
        r.in.gift = r.in.ability = false;
        if (sim.t > press) {
          if (r.act > 0 && R() < 0.02) { r.in.ability = true; press = sim.t + 1; }
          else if (r.act <= 0 && r.ki >= 2 && r.skCool <= 0 && R() < 0.012) { r.in.ability = true; press = sim.t + 1; }
          else if (r.gift && r.giftRoll <= 0 && R() < 0.015) { r.in.gift = true; press = sim.t + 0.5; }
        }
        if (boost && R() < 0.05) boost = false; else if (boost && !r.boosting && R() > 0.04) boost = false;
      }
      q.push({ at: sim.t + lag, steer: clamp(s + R.range(-noise, noise), -1, 1), drift: hold, boost });
    }
    while (q.length && q[0].at <= sim.t) { const c = q.shift(); steer = c.steer; r.in.drift = c.drift; r.in.boost = c.boost; }
    r.in.steer += (steer - r.in.steer) * 0.2; r.in.gas = sim.t > -0.25;
  };
}
