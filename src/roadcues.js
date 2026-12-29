// What the road is about to do to the person, told to the ears early enough to act: ice ahead, the flags stirring
// before a gust, crossing bells before a train, the fuse before a cannon, the pull of low gravity, rising water.
// Reads the same pure functions of time and road that the race uses; says each thing once. No sound in here.
import { train, gust, tide } from './roadkit.js';
import { mod } from './core.js';
import { LANE } from './track.js';

const LEAD = 0.9, NEAR = 25; // seconds of road looked ahead, and at least this many metres
export class RoadCues {
  constructor() { this.said = new Map(); this.out = []; }
  // True the first time, and again only after `again` seconds without being asked.
  once(key, t, again = 1.5) { const was = this.said.get(key); this.said.set(key, t); return was === undefined || t - was > again || t < was; }
  push(type, data) { this.out.push({ type, ...data }); }
  tick(sim, r) {
    const out = this.out; out.length = 0; const tr = sim.track, t = sim.t, L = sim.L;
    if (!tr.feats?.length || sim.phase !== 'race' || r.finished || r.out || r.fall > 0) return out;
    const lane = tr.laneOf(r.x), reach = Math.max(NEAR, r.v * LEAD);
    for (const z of tr.feats) {
      if (z.lane !== lane) continue;
      const len = z.s1 - z.s0, a = mod(r.d - z.s0, L), inside = a < len, to = inside ? 0 : L - a, soon = inside || to < reach;
      switch (z.type) {
        case 'ice': case 'dark': if (soon && this.once(z.type + z.id, t)) this.push('cue_' + z.type); break;
        case 'low': if (soon && this.once('low' + z.id, t)) this.push('cue_low'); if (inside && len - a < reach * 0.6 && this.once('heavy' + z.id, t)) this.push('cue_heavy'); break;
        case 'current': if (soon && this.once('current' + z.id, t)) this.push('cue_current', { v: z.v, pan: (z.x0 + z.x1) * 0.35 }); break;
        case 'cannon': if (!inside && to < Math.max(NEAR, r.v * 1.25) && this.once('cannon' + z.id, t, 4)) this.push('cue_cannon'); break;
        case 'wind': {
          if (!(inside || to < 60)) break;
          const g = gust(z, t), P = z.period || 5; if (g.soon && this.once('wind' + z.id + ':' + Math.floor((t + 100 + (z.ph || 0)) / P), t, P)) this.push('cue_wind', { pan: -(z.side || 1) * 0.7 }); // it comes from the side it pushes away from
          break;
        }
        case 'tide': {
          if (!(inside || to < Math.max(60, reach))) break;
          if (tide(z, t + 1.4) > 0.5 && tide(z, t) < 0.5 && this.once('tide' + z.id, t, 3)) this.push('cue_tide');
          break;
        }
        case 'train': {
          if (!(inside || to < 120)) break;
          const p = train(z, t, L), P = z.period || 13, v = z.v || 48, pan = Math.max(-0.8, Math.min(0.8, (p.x - (r.x - lane * LANE)) / 8));
          if (p.warn && this.once('train' + z.id + ':' + Math.floor((t + 100 + (z.ph || 0) + 2.2) / P), t, 6)) this.push('cue_train', { pan }); // the bells: 2.2 s before it is there
          const gap = -(mod((r.d - p.s) * -p.dir + L / 2, L) - L / 2), closing = v - r.v * p.dir; // metres until its nose reaches you, and how fast they shrink
          if (p.on && gap > 0 && closing > 8 && gap / closing < 1.5 && this.once('horn' + z.id + ':' + p.n, t, 6)) this.push('cue_horn', { pan });
          break;
        }
      }
    }
    return out;
  }
}
