// What the road screen says about a road, besides what the road says about itself.
import { LAYOUTS } from './track.js';
import { CUPS } from './roads/index.js';

export { CUPS };
export const IN_CUPS = CUPS.flatMap((c) => c.roads);
export const cupOf = (id) => CUPS.find((c) => c.roads.includes(id)) || CUPS[0];
// One word for the trick of a road. A road may bring its own `tag`; one that is not listed is read off its zones.
const TAGS = { eight: 'leap', river: 'floods', spine: 'loops', noodle: 'broth', bath: 'geysers', bamboo: 'forks', kites: 'wind', glass: 'ice', monkey: 'cannon', maple: 'hairpins', petals: 'speed', teahouse: 'jumps', whale: 'tides', drums: 'floaty', greatwave: 'spray', lanterns: 'currents', foxwed: 'doors', castle: 'rooftops', fireworks: 'cannons', volcano: 'lava', moon: 'floaty', ghost: 'trains', palace: 'all of it' };
const ZONE_TAGS = { ice: 'ice', wind: 'wind', current: 'currents', tide: 'tides', cannon: 'cannon', train: 'trains', low: 'floaty', dark: 'dark', flood: 'water' };
export function tagOf(id) {
  const L = LAYOUTS[id] || {}; if (L.tag || TAGS[id]) return L.tag || TAGS[id];
  let z = []; try { z = L.zones?.(new Proxy({}, { get: () => 0 }), L.length) || []; } catch { /* a road that needs real marks */ }
  return ZONE_TAGS[z.find((q) => ZONE_TAGS[q.type])?.type] || 'twisty';
}
// The sky a road was made for. The first three roads were made before they had one.
const HOME = { eight: 'sunset', river: 'sunset', spine: 'winter' };
export const homeSky = (id, prints) => { const p = LAYOUTS[id]?.print || HOME[id]; return prints && !prints[p] ? 'sunset' : p || 'sunset'; };
export const kmOf = (id) => `${((LAYOUTS[id]?.length || 0) / 1000).toFixed(1)} km`;

// The plan of a road as a drawn loop in a 100 by 100 box, from its control points: cheap enough to show while the model is made.
const paths = new Map();
export function outline(id) {
  if (paths.has(id)) return paths.get(id);
  let d = '';
  try {
    const P = LAYOUTS[id].nodes().filter((n) => Number.isFinite(n.x) && Number.isFinite(n.z)).map((n) => [n.x, n.z]);
    const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = 86 / Math.max(x1 - x0, z1 - z0, 1);
    const Q = P.map(([x, z]) => [50 + (x - (x0 + x1) / 2) * k, 50 + (z - (z0 + z1) / 2) * k]), n = Q.length, f = (v) => v.toFixed(1);
    d = `M${f(Q[0][0])} ${f(Q[0][1])}` + Q.map((p, i) => { const a = Q[(i + n - 1) % n], b = Q[(i + 1) % n], c = Q[(i + 2) % n]; return `C${f(p[0] + (b[0] - a[0]) / 6)} ${f(p[1] + (b[1] - a[1]) / 6)} ${f(b[0] - (c[0] - p[0]) / 6)} ${f(b[1] - (c[1] - p[1]) / 6)} ${f(b[0])} ${f(b[1])}`; }).join('') + 'Z';
  } catch (e) { console.warn('outline', id, e); }
  paths.set(id, d); return d;
}
