// What the skills of the six earned drivers look like on the road. Show (fx.js) calls update and event; the rules are in skills2.js.
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { PT, Pool, RoadStrip, glowMat } from '../fx.js';
import { PAL, TAU, clamp, mod } from '../core.js';
import { K, MARK, cloud, fanAim, hopSpot } from '../skills2.js';

const RED = PAL.vermilion, GOLD = PAL.gold, INK = PAL.ink, FOAM = 0xfffaf0, CUKE = 0x5cbf4a, RAIN = 0x6fc4ff, STORM = 0x5a5488, BOLT = 0xffe23a, WIND = 0x9fe8d8;
const range = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)), rgba = (h, a) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255, a];
const rel = (a, b, L) => mod(b - a + L / 2, L) - L / 2;

const cucumber = () => { const g = new Geo(); g.ball(0.55, { s: [2.4, 0.85, 0.85], c: CUKE, paint: (x, y, z) => (Math.abs(Math.sin(Math.atan2(y, z) * 4)) < 0.3 ? { c: 0x2f7a34 } : null) }, 18, 12).ball(0.2, { p: [1.36, 0, 0], c: 0xffd23a }, 8, 6); return g.build(); };
const doll = () => { const g = new Geo(); g.ball(1, { s: [1, 1.08, 0.95], c: RED }, 18, 14).ball(0.62, { p: [0, 0.22, 0.52], s: [1, 0.82, 0.7], c: FOAM }, 14, 10); for (const s of [-1, 1]) g.ball(0.15, { p: [s * 0.24, 0.32, 0.93], c: s < 0 ? INK : 0xe8e4da }, 8, 6); g.cyl(1.02, 1.02, 0.18, { p: [0, -0.5, 0], c: GOLD }, 18); return g.build(); };
const coin = () => { const g = new Geo(); g.cyl(0.75, 0.75, 0.18, { r: [Math.PI / 2, 0, 0], c: GOLD }, 18).cyl(0.28, 0.28, 0.22, { r: [Math.PI / 2, 0, 0], c: INK }, 4); return g.build(); };
const bolt = () => { const g = new Geo(); g.cut([[0.5, 3], [-0.9, 0.9], [-0.15, 0.9], [-0.7, -1.2], [1, 1.5], [0.2, 1.5]], { depth: 0.18, c: BOLT }); return g.build(); };

function make(show) {
  const root = show.stage.root, T = show.track, flat = () => glowMat(0xffffff, 1);
  const F = {
    cuke: new Pool(root, cucumber(), show.stage.base, 4), doll: new Pool(root, doll(), show.stage.base, 8), coin: new Pool(root, coin(), show.stage.base, 24), bolt: new Pool(root, bolt(), show.stage.base, 6),
    puff: new Pool(root, new THREE.IcosahedronGeometry(1, 2), flat(), 48, true), pool: new Pool(root, new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), glowMat(RAIN, 0.34), 6),
    fans: [0, 1].map(() => new RoadStrip(root, T, range(3, K.tengu.range, 24), [-1.08, -1, -0.86, -0.4, 0, 0.4, 0.86, 1, 1.08], glowMat(), (i, j) => { const e = Math.abs(j - 4); return rgba(e === 4 ? INK : e === 3 ? RED : i % 5 < 2 ? FOAM : WIND, e === 4 ? 0.55 : e === 3 ? 0.9 : i % 5 < 2 ? 0.5 : 0.2); })),
    fly: [], gust: [], zap: [],
  };
  show.pools.push(F.cuke, F.doll, F.coin, F.bolt, F.puff, F.pool);
  return F;
}

export function update(show, dt, t) {
  const F = show.skillFx || (show.skillFx = make(show)), { sim, stage } = show, racers = stage.racers, L = sim.L, pulse = 0.5 + 0.5 * Math.sin(t * 12), o = {};
  for (const s of F.fans) s.m.visible = false;
  let fans = 0;
  // dots along a sagging line between two points of the road
  const line = (a, b, h, sag, size, c1, c2, n = 18, run = 1.6) => { const ds = rel(a.rd, b.rd, L); for (let i = 0; i < n; i++) { const u = mod(i / n + (t * run) / 4, 1); show.dot.put(show.at(a.rd + ds * u, a.rx + (b.rx - a.rx) * u, h + Math.sin(u * Math.PI) * sag, size), i % 2 ? c1 : c2); } };
  for (const R of racers) {
    const r = R.r, id = r.char.id, seen = R.m.root.visible && R.pos; if (!seen) continue;
    const d = R.rd, x = R.rx, h = R.rh, on = (r.act || 0) > 0, A = on ? r.actT || 0 : 0;
    // victims first: they may be anyone
    if (r.doom > 0 && racers[r.doomBy]?.pos) { // the doll comes back
      const S = racers[r.doomBy], u = clamp(1 - r.doom / 0.7, 0, 1), q = show.at(S.rd + rel(S.rd, d, L) * u, S.rx + (x - S.rx) * u, 2.5 + Math.sin(u * Math.PI) * 9 + h * u, 1.25, t * 9, 0, t * 7); F.doll.put(q);
      show.ring(d, x, 2.8 + 4 * (1 - u), 3.6 + 4 * (1 - u), RED, 0.85, 0.3); show.arrow(d, x, h + 8 - 2 * pulse);
    }
    if (r.yankT > 0 && racers[r.yankBy]?.pos) { // the rope of luck
      line(racers[r.yankBy], R, 2.2, r.yankT > K.cat.drag ? 3 : 0.2, 1.25, GOLD, RED, 30, -3); show.ring(d, x, 2.8, 3.6, GOLD, 0.5 + 0.4 * pulse, 0.3); show.arrow(d, x, h + 7.5 - 2 * pulse);
    }
    if (r.zapT > 0) { // the sky takes aim
      const k = clamp(r.zapT / K.kasa.zap, 0, 1); show.ring(d, x, 2 + 6 * k, 2.8 + 6 * k, BOLT, 0.9, 0.35, true); F.bolt.put(show.at(d, x, h + 7 + 5 * k, 1 + 0.25 * pulse, t * 5));
    }
    if (r.wet > 0 && Math.random() < dt * 20) { const p = show.track.at(d - 1, x + (Math.random() - 0.5) * 3, h + 0.3, o); show.fx.add(PT.drop, p.x, p.y, p.z, { vx: (Math.random() - 0.5) * 6, vy: 5 + Math.random() * 4, g: 22, c: RAIN, s: 0.7, life: 0.45 }); }
    if (!on) continue;
    if (id === 'daruma') { // nothing gets through, and he rolls over whoever is close
      show.ring(d, x, K.daruma.roll - 0.5, K.daruma.roll + 0.2, RED, 0.75, 0.25); show.ring(d, x, K.daruma.roll + 0.5 + pulse, K.daruma.roll + 0.8 + pulse, GOLD, 0.5, 0.3);
      for (let i = 0; i < 3 + r.actN; i++) { const a = t * 4 + (i / (3 + r.actN)) * TAU; F.doll.put(show.at(d + Math.sin(a) * 3.4, x + Math.cos(a) * 3.4, h + 2.4 + Math.sin(t * 6 + i) * 0.4, 0.34, -a)); }
    } else if (id === 'kappa') {
      const V = racers[r.actTgt]; if (!V?.pos) continue;
      const q = show.at(V.rd, V.rx, V.rh + 7 + Math.sin(t * 5) * 0.5, 1.5, t * 2.6, 0, 0.25); F.cuke.put(q); line(R, V, 2.6, 2.5, 0.85, CUKE, FOAM, 20, 2.2);
      show.ring(V.rd, V.rx, 3, 3.9, CUKE, 0.6 + 0.35 * pulse, 0.3); if (A < MARK) show.ring(V.rd, V.rx, 3.9 + (MARK - A) * 9, 4.4 + (MARK - A) * 9, INK, 0.6, 0.32);
    } else if (id === 'cat') {
      show.ring(d, x, 3.4 + pulse * 0.6, 4 + pulse * 0.6, GOLD, 0.7, 0.25); const w = mod(t * 1.4, 1); show.ring(d, x, K.cat.reach * (1 - w) * 0.5, K.cat.reach * (1 - w) * 0.5 + 0.7, GOLD, 0.55 * w, 0.28);
      for (let i = 0; i < 4; i++) { const a = t * 3 + (i / 4) * TAU; F.coin.put(show.at(d + Math.sin(a) * 3, x + Math.cos(a) * 3, h + 4.6 + Math.sin(t * 5 + i) * 0.5, 0.6, a * 2)); }
    } else if (id === 'kasa') {
      const C = cloud(r, {}), k = clamp(A * 2.5, 0.1, 1); if (!C) continue;
      const cd = C.d, cx = C.x, q = F.pool; { const m = show.at(cd, cx, 0.22 + show.track.val('ramp', cd, cx)); m.scale.set(K.kasa.wide * k, 1, K.kasa.len * k); q.put(m); }
      show.ring(cd, cx, K.kasa.wide * k, K.kasa.wide * k + 0.6, RAIN, 0.8, 0.3);
      for (const [px, pz, py, s] of [[0, 0, 0, 3.6], [-3.6, 1, -0.6, 2.6], [3.6, -1, -0.5, 2.8], [-1.6, -3.4, -0.3, 2.4], [1.8, 3.2, -0.4, 2.5], [-6, -1, -1.2, 1.7], [6, 1, -1.2, 1.8]]) { const m = show.at(cd + pz, cx + px, 8.6 + py + Math.sin(t * 3 + px) * 0.25, s * k); m.scale.y *= 0.62; F.puff.put(m, py < -1 ? 0x8a84b4 : STORM); }
      for (let i = 0; i < 26; i++) { const u = mod(t * 1.9 + i * 0.381, 1), m = show.at(cd + ((i * 7.3) % (K.kasa.len * 1.6)) - K.kasa.len * 0.8, cx + ((i * 3.7) % (K.kasa.wide * 1.7)) - K.kasa.wide * 0.85, 7.5 * (1 - u), 1); m.scale.set(0.3 * k, 2.2 * k, 0.3 * k); show.dot.put(m, i % 3 ? RAIN : FOAM); }
      if (Math.random() < dt * 1.5) F.bolt.put(show.at(cd, cx + (Math.random() - 0.5) * 8, 8, 0.8));
    } else if (id === 'tengu') {
      const m = fanAim(r); if (fans < F.fans.length) F.fans[fans++].lay(d, x, m, 0, 3.7, 3.2 + K.tengu.range * 0.17, 0.3);
      show.ring(d + K.tengu.range, x + m * K.tengu.range, 2, 3, RED, 0.6 + 0.4 * pulse, 0.3);
    }
  }
  // where the rabbit comes down, and the ring that closes on the moment to press
  for (const R of racers) {
    const r = R.r; if (!R.pos || r.char.id !== 'rabbit') continue; const S = hopSpot(sim, r, o); if (!S) continue;
    const k = clamp(S.t / 0.8, 0, 1); show.ring(S.d, S.x, K.rabbit.under - 0.8, K.rabbit.under, RED, 0.8, 0.3); show.ring(S.d, S.x, K.rabbit.under + 7 * k, K.rabbit.under + 0.7 + 7 * k, k < 0.3 ? GOLD : FOAM, 0.85, 0.33, true); if (S.t < 0.35) show.arrow(S.d, S.x, 6);
  }
  for (let i = F.fly.length - 1; i >= 0; i--) { // luck on its way to the cat
    const q = F.fly[i], R = racers[q.to]; q.t += dt / 0.35; if (q.t >= 1 || !R?.pos) { F.fly.splice(i, 1); continue; }
    const m = show.at(q.s + rel(q.s, R.rd, L) * q.t, q.x + (R.rx - q.x) * q.t, 1.4 + Math.sin(q.t * Math.PI) * 5 + R.rh * q.t, q.box ? 1.4 : 0.9, t * 12);
    if (q.box) show.boxes.put(m); else F.coin.put(m);
  }
  for (let i = F.gust.length - 1; i >= 0; i--) { // the wind of the fan
    const q = F.gust[i]; q.t += dt; if (q.t > 0.45) { F.gust.splice(i, 1); continue; }
    for (let n = 0; n < 34; n++) { const u = clamp(q.t / 0.3 - (n % 5) * 0.09, 0, 1) * ((n * 0.618) % 1), far = u * K.tengu.range, m = show.at(q.d + far, q.x + q.m * far + (((n * 0.37) % 1) - 0.5) * (6 + far * 0.34), 0.8 + (n % 4), 1); m.scale.set(0.7, 0.5, 5 * (1 - q.t)); show.dot.put(m, n % 3 ? FOAM : WIND); }
  }
  for (let i = F.zap.length - 1; i >= 0; i--) { // the strike itself
    const q = F.zap[i]; q.t += dt; const R = racers[q.i]; if (q.t > 0.25 || !R?.pos) { F.zap.splice(i, 1); continue; }
    for (let n = 0; n < 3; n++) F.bolt.put(show.at(R.rd, R.rx + (n - 1) * 0.5, R.rh + 2.5 + n * 4, 1.5, n * 2));
  }
}

export function event(show, e) {
  const F = show.skillFx; if (!F || !e.r) return; const R = show.stage.racers[e.r.i]; if (!R?.pos) return;
  const fx = show.fx, p = R.pos, at = [p.x, p.y + 2, p.z];
  switch (e.type) {
    case 'box': case 'coin': if (e.flew && F.fly.length < 20) F.fly.push({ s: e.s, x: e.x, to: e.r.i, t: 0, box: e.type === 'box' }); break;
    case 'bounceback': fx.add(PT.ring, ...at, { c: GOLD, s: 3, grow: 26, life: 0.3 }); fx.burst(PT.spark, ...at, 16, 16, { c: [GOLD, RED, FOAM], s: 1.2, life: 0.45, w: 5 }); R.m.squash = 0.7; break;
    case 'skillend': if (e.r.char.id === 'kappa' && !(e.n < 0)) fx.burst(PT.drop, p.x, p.y + 4.2, p.z, 22, 9, { c: [RAIN, FOAM], s: 0.8, life: 0.55, g: 24 }); break;
    case 'ability': if (e.r.char.id === 'kappa') fx.burst(PT.drop, p.x, p.y + 4.2, p.z, 10, 6, { c: [RAIN, FOAM], s: 0.6, life: 0.45, g: 24 }); break;
    case 'getup': fx.kiku(p.x, p.y + 2.5, p.z, 4 + (e.n || 0) * 1.5, [RED, GOLD, FOAM]); break;
    case 'dealt': { const B = show.stage.racers[e.by]; for (const q of [p, B?.pos]) if (q) { fx.burst(PT.paper, q.x, q.y + 3, q.z, 18, 11, { c: [CUKE, GOLD, FOAM], s: 0.75, life: 0.8, g: 12, w: 9 }); fx.add(PT.ring, q.x, q.y + 2, q.z, { c: CUKE, s: 2, grow: 20, life: 0.35 }); } break; }
    case 'pound': fx.add(PT.ring, p.x, p.y + 0.5, p.z, { c: FOAM, s: 4, grow: 34, life: 0.4 }); fx.burst(PT.puff, p.x, p.y + 0.6, p.z, 14, 14, { c: FOAM, s: 1.6, grow: 3, life: 0.55 }); if (e.perfect) fx.burst(PT.glint, ...at, 12, 14, { c: [GOLD, FOAM], s: 1.2, life: 0.45 }); R.m.squash = 0.55; break;
    case 'fan': F.gust.push({ d: R.rd, x: R.rx, m: e.m || 0, t: 0 }); R.m.squash = 0.8; break;
    case 'hit': if (e.kind === 'zap') { F.zap.push({ i: e.r.i, t: 0 }); fx.add(PT.ring, ...at, { c: BOLT, s: 3, grow: 30, life: 0.3 }); } else if (e.kind === 'rice') fx.burst(PT.puff, ...at, 10, 8, { c: FOAM, s: 1.4, grow: 2, life: 0.6 }); break;
  }
}
