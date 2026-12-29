// Two small helpers of the road pieces: chords struck on a drum grid, and the layer a part belongs to.
import { grid } from '../theory.js';
// Every voice of the chord at each mark of a 16 step grid: off beat stabs, stomps, ticking harmony.
export function chops(vc, pattern, { v = 0.6, len = 0.4, pick, art = 'st' } = {}) {
  const span = vc[vc.length - 1].t + vc[vc.length - 1].len, one = pattern.replace(/[|\s]/g, ''), o = [];
  const hits = grid(one.repeat(Math.ceil(span * 4 / one.length)), 60, { v: v / 0.75 });
  for (const h of hits) { if (h.t >= span - 1e-6) break; const c = [...vc].reverse().find((q) => h.t >= q.t - 1e-6); for (const i of pick || c.v.keys()) if (c.v[i] !== undefined) o.push({ t: h.t, len, m: c.v[i], v: h.v, a: art }); }
  o.span = span; return o;
}
