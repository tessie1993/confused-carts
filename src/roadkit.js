// What a stretch of road can do to a cart, next to ramps, gaps, water and mud. Everything here is a pure function of the
// race time and the track, so every device in an online race sees the same gust, tide and train.
import { clamp, hash, mod, sat, sign, smooth } from './core.js';

// Zone types that live in `track.feats`: {type, lane, s0, s1, ...}. On the main road they are listed in zones(), on a side road in b.zones with f0, f1 (0..1).
export const FEATS = new Set(['ice', 'low', 'wind', 'current', 'tide', 'cannon', 'train', 'dark']);
export const CANNON = { v: 104, h: 26 };
const ramp = (s, a, b, e = 12) => sat(Math.min(s - a, b - s) / e);

/** Reads the feature zones of a track and fills the per metre arrays. mx = -1 on a mirrored road. */
export function lay(track, mx) {
  const out = [], N = track.N;
  for (const z of track.zones) if (FEATS.has(z.type)) out.push({ ...z, lane: 0 });
  for (const b of track.branches) for (const z of b.zones || []) out.push({ ...z, lane: b.n, s0: b.s0 + z.f0 * (b.s1 - b.s0), s1: b.s0 + z.f1 * (b.s1 - b.s0) });
  out.forEach((z, id) => {
    z.id = id; if (z.side) z.side *= mx; if (z.x) z.x *= mx; if (z.type === 'current') [z.x0, z.x1] = mx < 0 ? [-(z.x1 ?? 1), -(z.x0 ?? -1)] : [z.x0 ?? -1, z.x1 ?? 1];
    const f = track.fs[z.lane], arr = z.type === 'ice' ? f.ice : z.type === 'low' ? f.low : null;
    if (arr) for (let i = Math.floor(z.s0); i < z.s1; i++) arr[mod(i, N)] = (z.k ?? 1) * ramp(i, z.s0, z.s1);
    if (z.type === 'cannon') for (let i = Math.ceil(z.s0) + 2; i < z.s1 - 4; i++) f.floor[mod(i, N)] = 0;
  });
  return out;
}
const inside = (z, s, L) => { const a = mod(s - z.s0, L); return a < z.s1 - z.s0 ? a : -1; };

/** Wind: 0..1, in slow gusts with a calm between them. Two seconds of warning: `soon` is 1 while the flags already stir. */
export function gust(z, t) { const P = z.period || 5, u = mod(t + 100 + (z.ph || 0), P) / P; return { k: smooth(0.4, 0.5, u) * (1 - smooth(0.86, 1, u)), soon: u > 0.12 && u < 0.4 ? 1 : 0 }; }
/** Tide: 0 dry .. 1 high water. */
export function tide(z, t) { const P = z.period || 14, u = mod(t + 100 + (z.ph || 0), P) / P; return smooth(0.3, 0.42, u) * (1 - smooth(0.84, 0.98, u)); }
/** Train: head at s, running on lane offset x (metres), `len` long. dir 1 with the race, -1 against it. on: 0 when it is not there; warn: the bells ring. */
export function train(z, t, L) {
  const P = z.period || 13, q = (t + 100 + (z.ph || 0)) / P, n = Math.floor(q), u = (q - n) * P, v = z.v || 48, len = z.len || 46, run = (z.s1 - z.s0 + len) / v, dir = z.dir || -1, k = u * v;
  const head = dir > 0 ? z.s0 + k : z.s1 - k; return { n, u, dir, len, on: u < run, warn: P - u < 2.2 || u < run, s: head, x: z.x || 0, from: dir > 0 ? z.s0 : z.s1 };
}
/** Is side road b open for a cart that is on lap `lap` (0 is the first)? b.laps lists the laps, counted from 1; the pattern repeats. */
export const isOpen = (b, lap) => !b.laps || b.laps.includes((Math.max(0, lap) % (b.lapsOf || 3)) + 1);

const NONE = { ice: 0, low: 0, vt: 0 };
/** Forces of the road on cart r this step. i: index of r.d, F: arrays of its lane, x: offset from the lane's middle. */
export function feel(sim, r, i, F, x, dt, o = {}) {
  const tr = sim.track; if (!tr.feats.length) return NONE;
  o.ice = r.air || r.char.id === 'crane' && r.act > 0 ? 0 : F.ice[i]; o.low = F.low[i]; o.vt = 0; o.fly = null;
  const lane = tr.laneOf(r.x), L = sim.L;
  for (const z of tr.feats) {
    if (z.lane !== lane || z.type === 'ice' || z.type === 'low' || z.type === 'tide' || z.type === 'dark') continue; const a = inside(z, r.d, L); if (a < 0) continue;
    if (z.type === 'wind') { const g = gust(z, sim.t).k * ramp(a, 0, z.s1 - z.s0, 20); if (g > 0 && r.stone <= 0 && r.held == null) r.vx += (z.side || 1) * (z.force || 15) * g * (r.air ? 1.5 : 1) / Math.sqrt(r.mass) * dt; }
    else if (z.type === 'current') { const w = F.w[i], q = x / w; if (!r.air && q >= z.x0 && q <= z.x1) o.vt += (z.v || 10) * ramp(a, 0, z.s1 - z.s0); }
    else if (z.type === 'cannon' && a < 6 && r.v > 5) o.fly = z;
    else if (z.type === 'train' && r.local) { const p = train(z, sim.t, L), b = (r.d - p.s) * -p.dir, near = mod(b + L / 2, L) - L / 2; if (p.on && near > -2 && near < p.len && Math.abs(x - p.x) < 3 && r.h - r.g < 4.2 && r.mercy <= 0) { if (sim.hit(r, 'daruma', -1, { dir: sign(x - p.x) || 1 })) sim.emit('trainhit', r, { id: z.id }); r.vx = (sign(x - p.x) || 1) * 12; } }
  }
  return o;
}
/** Water on the road at index i: flooded bridges and the tide. */
export function floodAt(sim, F, i, x) {
  let v = F.flood[i]; const tr = sim.track; if (!tr.tides.length) return v; const lane = tr.laneOf(x);
  for (const z of tr.tides) if (z.lane === lane) { const a = inside(z, i, sim.L); if (a >= 0) v = Math.max(v, tide(z, sim.t) * ramp(a, 0, z.s1 - z.s0, 14)); }
  return v;
}

/** The big gun: whoever drives in is shot along the road in a high arc, may steer a little, and lands with a turbo. */
export function fire(sim, r, z) { r.fly = z; r.boosting = false; r.drift = 0; r.spin = 0; r.trickOk = false; sim.emit('cannon', r, { id: z.id, s: z.s0 }); }
export function flying(sim, r, dt) {
  const z = r.fly, tr = sim.track, i = tr.idx(r.d), F = tr.F(r.x), off = tr.laneOf(r.x) * 1000, D = z.s1 - z.s0;
  r.v += ((z.v || CANNON.v) - r.v) * (1 - Math.exp(-6 * dt)); r.d += r.v * F.rate[i] * dt; const a = mod(r.d - z.s0 + 20, sim.L) - 20, u = clamp(a / D, 0, 1);
  r.steer += (clamp(r.in.steer, -1, 1) - r.steer) * (1 - Math.exp(-8 * dt)); r.psi = r.steer * 0.2; r.vx = 0;
  const w = F.w[i] - 2.5; r.x = off + clamp(r.x - off + r.steer * 11 * dt, -w, w);
  r.h = (z.h || CANNON.h) * 4 * u * (1 - u); r.vh = 0; r.air = true; r.airT += dt; r.g = 0; r.invuln = Math.max(r.invuln, 0.15); r.slipA = 0; r.wide = 0;
  if (r.in.drift && !r.prev.drift && !r.trickOk) { r.trickOk = true; r.trick = 0.6; sim.emit('trick', r, {}); }
  if (u >= 1) { r.fly = null; r.air = false; r.h = 0; r.airT = 0; r.lastRise = r.rise2 = 0; sim.emit('land', r, { v: 14, flood: 0 }); sim.turbo(r, r.trickOk ? 1.1 : 0.7, 'cannon'); if (r.trickOk) sim.gain(r, 0.2, 'trick'); r.trickOk = false; }
}
