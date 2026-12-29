// Where things grow: groves and bushes along every road, tea and rice fields, reeds at the shore, and the wild land behind.
// The view of the next bend and the mouths of the side roads stay open.
import { TAU, rng } from '../core.js';
import { LANE } from '../track.js';

// trees: [grove A, grove B, lone]; low: bushes near the road; line: how full the first row beside the road is
const PLAN = {
  eight: { a: ['cherry', 'cherry', 'cherry', 'pine'], b: ['pine', 'pine', 'cherry'], low: ['azalea', 'camellia', 'azalea', 'fern'], line: 0.95, wild: 220 },
  river: { a: ['maple', 'maple_orange', 'maple'], b: ['bamboo', 'maple_orange', 'pine'], low: ['tea', 'azalea', 'fern', 'camellia'], line: 0.85, wild: 240, tea: 9 },
  spine: { a: ['cedar', 'cedar', 'cedar', 'pine'], b: ['cedar', 'maple_orange', 'cedar'], low: ['fern', 'moss', 'azalea', 'fern'], line: 0.9, wild: 320 },
};
// How far a plant must keep from the edge of a road, and from its neighbours, at scale 1.
const ROOM = { cherry: [4.4, 4.6], pine: [5, 5], maple: [4.2, 4.4], maple_orange: [4.2, 4.4], cedar: [4.2, 3.7], bamboo: [2.6, 3.4], camellia: [1.3, 1.2], azalea: [1.5, 1.5], tea: [1.2, 1.3], fern: [0.9, 1.1], moss: [1, 1.2], reeds: [0.9, 0.7], rice: [1.2, 1.3] };

// lanes: [[lane, from, to]]; clear(x, y, z, r, up, side): nothing on a road there. keep: [[x, z, r]] places already taken.
export function planting({ track, lanes, land, clear, q, keep = [], bare = () => false }) {
  const P = track.def.theme?.plants || PLAN[track.id] || PLAN.eight, R = rng(1907), o = {}, list = [], patches = [], much = [0.55, 0.85, 1][q], grid = new Map(), G = 12;
  const cell = (x, z) => Math.floor(x / G) * 4096 + Math.floor(z / G), mark = (x, z, r) => { for (let a = Math.floor((x - r) / G); a <= Math.floor((x + r) / G); a++) for (let b = Math.floor((z - r) / G); b <= Math.floor((z + r) / G); b++) { const k = a * 4096 + b; let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(x, z, r); } };
  for (const [x, z, r] of keep) mark(x, z, r);
  const room = (x, z, r) => { for (let a = Math.floor((x - r) / G); a <= Math.floor((x + r) / G); a++) for (let b = Math.floor((z - r) / G); b <= Math.floor((z + r) / G); b++) { const l = grid.get(a * 4096 + b); if (l) for (let i = 0; i < l.length; i += 3) if (Math.hypot(l[i] - x, l[i + 1] - z) < (l[i + 2] + r)) return false; } return true; };
  const put = (type, x, z, s, steep = 0.7, r = R() * TAU) => {
    const [a, b] = ROOM[type], y = land.ground(x, z); if (y == null || land.slope(x, z) > steep || !room(x, z, b * s * 0.9) || !clear(x, y, z, a * s, 26, 1.5)) return false;
    mark(x, z, b * s * 0.9); list.push({ type, x, y: y - (b > 3 ? 0.25 : 0.06), z, s, r }); return true;
  };
  const noise = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.021 + Math.sin(z * 0.017) * 1.8) * Math.cos(z * 0.023 + Math.sin(x * 0.013) * 1.6), size = (t) => (t === 'cedar' ? R.range(0.75, 1.15) : t === 'bamboo' ? R.range(0.85, 1.15) : R.range(0.95, 1.35));

  // tea in rows on the gentle hills
  if (P.tea) for (let n = 0, k = 0; n < P.tea * much && k < 260; k++) {
    const s = R.int(track.N), sd = R() < 0.5 ? -1 : 1; track.at(s, sd * R.range(28, 62), 0, o); const X = o.x, Z = o.z, a = R() * TAU, c = Math.cos(a), e = Math.sin(a); let ok = true;
    for (let u = -14; u <= 14 && ok; u += 7) for (let v = -10; v <= 10 && ok; v += 5) { const x = X + c * u - e * v, z = Z + e * u + c * v; ok = land.ground(x, z) != null && land.slope(x, z) < 0.42 && room(x, z, 1); } if (!ok) continue; n++;
    for (let v = -10; v <= 10; v += 3.6) for (let u = -15; u <= 15; u += 2.3) put('tea', X + c * u - e * v + R.range(-0.2, 0.2), Z + e * u + c * v, R.range(1.0, 1.15), 0.6, Math.PI / 2 - a);
  }
  for (const [lane, from, to] of lanes) {
    const f = track.fs[lane], X = lane * LANE; let n = 0;
    for (let s = from + (lane ? 24 : 0); s < to - (lane ? 20 : 0); s += 6) {
      n++; const i = track.idx(s); if (!f.floor[i] || f.curl[i] > 0.02 || bare(lane, s)) continue;
      const mouth = (sd) => !lane && track.branches.some((b) => sd === b.side && ((s > b.s0 - 60 && s < b.s0 + 90) || (s > b.s1 - 70 && s < b.s1 + 40)));
      for (const sd of [-1, 1]) {
        const w = sd > 0 ? f.wr[i] : f.wl[i], inner = f.k[i] * sd > 0.004, open = mouth(sd), first = open ? 26 : inner ? 15 : 5.4;
        track.at(s, X + sd * (w + 8), 0, o); const g = noise(o.x, o.z), kinds = noise(o.x * 0.6 + 300, o.z * 0.6) > 0.45 ? P.a : P.b;
        if (R() < P.line * much * (0.35 + g * 1.2)) { const t = R.pick(kinds), k = size(t); track.at(s + R.range(-2, 2), X + sd * (w + first + R.range(0, 5)), 0, o); put(t, o.x, o.z, k); }
        if (g > 0.42) for (let k = 0; k < 2; k++) if (R() < much * g) { const t = R.pick(kinds); track.at(s + R.range(-3, 3), X + sd * (w + first + R.range(8, 46)), 0, o); put(t, o.x, o.z, size(t)); }
        // bushes in little drifts of one kind
        if (Math.sin(s * 0.13 + sd * 2 + lane) > -0.1) { const t = P.low[Math.floor(Math.abs(Math.sin((Math.floor(s / 30) + sd) * 12.9)) * 97) % P.low.length]; for (let k = 0; k < 2; k++) if (R() < 0.8 * much) { track.at(s + R.range(-3, 3), X + sd * (w + R.range(2.2, 6.5)), 0, o); put(t, o.x, o.z, R.range(0.9, t === 'fern' || t === 'moss' ? 1.7 : 1.3)); } }
        // grass: dense by the kerb, looser behind it
        if (land.ground) for (const [d, r] of q > 0 ? [[2.4, 2.4], [6.2, 2.6], [11, 3]] : [[2.4, 2.2], [6, 2.2]]) { track.at(s + (d > 9 ? 2 : 0), X + sd * (w + d), 0, o); const y = land.ground(o.x, o.z); if (y != null && o.y - y < 7) patches.push({ x: o.x, z: o.z, r }); }
      }
    }
  }
  // the wild land behind, and the little islands: seen from afar, so mostly flat pictures
  const [bx, bz, S] = land.box; for (let k = 0, n = 0; k < 2600 && n < P.wild * much; k++) { const x = bx + R() * S, z = bz + R() * S, g = noise(x, z); if (R() > g + 0.15) continue; const t = R.pick(noise(x * 0.6 + 300, z * 0.6) > 0.45 ? P.a : P.b); if (put(t, x, z, size(t))) { n++; for (let j = 0; j < 3; j++) { const u = R.pick([t, t, P.b[0]]); if (put(u, x + R.range(-11, 11), z + R.range(-11, 11), size(u))) n++; } } }
  // reeds and rice where the land meets the water
  for (let k = 0, n = 0; k < 2200 && n < 150 * much; k++) { const s = R.int(track.N), sd = R() < 0.5 ? -1 : 1; track.at(s, sd * R.range(12, 90), 0, o); const y = land.height(o.x, o.z) - land.sea; if (y < 1.4 || y > 3.2) continue; for (let j = 0; j < 4; j++) if (put('reeds', o.x + R.range(-3, 3), o.z + R.range(-3, 3), R.range(1.1, 1.7), 1)) n++; }
  return { list, patches };
}
