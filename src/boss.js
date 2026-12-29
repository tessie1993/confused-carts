// The three boss races of the story: Dai the giant wish doll, Namazu the giant catfish, Kuro the tengu.
// Deterministic, 120 Hz, no graphics (that is look/bosses.js). A boss is a computer cart with `r.giant` set.
// Authority: the device that drives the boss (offline: this one, online: the host) decides where it goes, when it
// attacks and how many masks it has left. Each device decides for its own carts whether an attack hit them.
// A paper copy is popped by the device of the cart that dashes into it.
import { clamp, damp, mod, rng, sign } from './core.js';
import { BUMPERS } from './roster.js';
import { LANE, laneOf } from './track.js';

export const MASKS = 5, SIZE = 1.7, MASS = 3, KNOCK_GAP = 1.5, SLOW = 0.012; // share of speed lost per mask
// warn: seconds from the first sign to the strike. strike: how long it hurts. every: rest between attacks.
// pace: its own speed (share of a cart's), before the catching up. lead: how far in front it likes to be, per lap.
export const BOSSES = {
  daruma: { name: 'Dai', col: 0xd8301f, warn: 1.05, strike: 0.32, every: [6.5, 9], first: 9, pace: 1.132, lead: [24, 16, 2], wait: 3, shout: 'Dai leans', win: 'Still standing. Again?', lose: 'He lay down. Very fast.' },
  namazu: { name: 'Namazu', col: 0x4d7896, warn: 0.85, strike: 0, every: [6, 8.5], first: 10, pace: 1.147, lead: [30, 20, 4], wait: 3.2, shout: 'Wave! Tap DRIFT', win: 'He slept. You lost.', lose: 'The fish wants breakfast now.' },
  tengu: { name: 'Kuro', col: 0x2c7a6c, warn: 0.95, strike: 0.45, every: [5.5, 8], first: 8, pace: 1.165, lead: [34, 24, 6], wait: 2.8, shout: 'Big wind', win: 'Kuro asks for flowers.', lose: 'He bows. Somebody claps once.' },
};
// The leash: how hard it catches up and how far it eases off. Tuned by test/boss.mjs.
export const LEASH = { up: 0.09, down: 0.17, k: 500, fade: 0.3 };
const WAVE = 32, WAVE_FROM = 28, WAVE_LIFE = 3.2; // closing speed, shortest run-up, seconds
export const COPY_AT = 7.5, COPY_LIFE = 9;
const near = (sim, a, b) => mod(b - a + sim.L / 2, sim.L) - sim.L / 2;
const human = (r) => r.kind === 'human' || r.kind === 'remote';
/** A dash just now counts: the wave and the swing forgive a tap that was a touch early. */
export const dashed = (c) => c.shove > 0 || c.shoveCool > (BUMPERS[c.bumper] || BUMPERS.rubber).rest - 0.55;

export function init(sim, r, def) {
  r.giant = BOSSES[def.boss] ? def.boss : null; r.big = 1; r.masks = 0; r.dodge = null;
  if (!r.giant) return;
  const list = (sim.bosses ||= []), k = list.push(r) - 1, B = BOSSES[r.giant];
  r.big = SIZE; r.scale = SIZE; r.mass = MASS; r.kSpeed = r.kAcc = r.kTurn = r.kDrift = 1; r.assist = 1; r.masks = MASKS;
  r.d = 3 + k * 11; r.x = list.length > 1 ? (k % 2 ? 4 : -4) : 0; // on pole, so the race starts with a chase
  r.bs = { R: rng(sim.seed * 53 + r.i * 911 + 7), act: null, next: B.first + k * 2.5, seen: 0, knockT: -99, copies: null, out: false, beaten: false };
}

/* ---------- masks ---------- */
// by: the cart whose bump it was. Only people knock pieces off, one in 1.5 s.
export function knock(sim, b, by) {
  const a = sim.r[by], st = b.bs;
  if (!a || !human(a) || b.masks <= 0 || sim.t - st.knockT < KNOCK_GAP) return false;
  st.knockT = sim.t; setMasks(sim, b, b.masks - 1, by);
  return true;
}
export function setMasks(sim, b, n, by) {
  if (!b?.giant || n >= b.masks) return;
  b.masks = Math.max(0, n); sim.emit('mask', b, { by, n: b.masks });
  if (b.masks === 1) sim.emit('bossangry', b, {});
}
export const angry = (b) => b.masks <= 1;

/* ---------- attacks ---------- */
// An attack is plain numbers, so it can be sent to the other devices as it is.
export function begin(sim, b, act) {
  if (!b?.giant) return;
  b.bs.act = { ...act, hit: 0, seen: 0, kind: b.giant };
  if (b.giant === 'tengu') { // two paper copies; the real one takes one of three places
    b.bs.copies = [-1, 0, 1].filter((k) => k !== act.slot).map((k) => ({ dx: (k - act.slot) * COPY_AT, on: true, until: act.t0 + COPY_LIFE }));
    if (b.local) b.x += act.slot * COPY_AT;
  }
  sim.emit('bossattack', b, { kind: b.giant, dir: act.dir, warn: BOSSES[b.giant].warn, slot: act.slot });
}
export function pop(sim, b, k, by) {
  const c = b?.bs?.copies?.[k]; if (!c?.on) return;
  c.on = false; sim.emit('bosspop', b, { k, by });
}
// Who is it after? The person nearest along the road who is still racing.
function target(sim, b) {
  let best = null, gap = 1e9;
  for (const o of sim.r) if (human(o) && !o.finished && !o.out) { const g = Math.abs(near(sim, b.d, o.d)); if (g < gap) { gap = g; best = o; } }
  return best;
}
function tryAttack(sim, b) {
  const st = b.bs, B = BOSSES[b.giant];
  if (st.act || sim.t < st.next || sim.t < (sim.bossQuiet || 0) || b.spin > 0 || b.fall > 0 || b.air || b.finished) return;
  const o = target(sim, b); if (!o || o.fall > 0) return;
  const gap = o.d < b.d ? b.d - o.d : -(o.d - b.d);
  if (b.giant === 'daruma' ? gap < -14 || gap > 55 : b.giant === 'namazu' ? Math.abs(gap) > 90 : gap < -16 || gap > 60) { st.next = sim.t + 0.5; return; }
  const R = st.R, lane = laneOf(b.x) * LANE, lx = b.x - lane, ox = o.x - laneOf(o.x) * LANE;
  const a = { t0: sim.t, d: b.d, x: lx, dir: 1, vw: 0, slot: 0 };
  if (b.giant === 'daruma') a.dir = sign(ox - lx) || (R() < 0.5 ? -1 : 1);
  else if (b.giant === 'tengu') {
    a.dir = sign(ox) || (R() < 0.5 ? -1 : 1); // the wind comes from the side you are on
    const w = sim.track.val('w', b.d) - 2.5, fits = [-1, 0, 1].filter((k) => Math.abs(lx + k * COPY_AT) < w + 1.5);
    a.slot = fits.length ? fits[R.int(0, fits.length - 1)] : 0;
  } else { // where the wave starts and how fast it rolls: fixed now, for everybody
    const side = gap >= 0 ? 1 : -1, at = o.d + o.v * B.warn;
    a.d = at + side * Math.max(WAVE_FROM, Math.min(60, Math.abs(gap))); a.vw = Math.max(20, o.v) - side * WAVE; a.dir = side;
  }
  begin(sim, b, a);
  const [lo, hi] = B.every; st.next = sim.t + B.warn + R.range(lo, hi) * (angry(b) ? 0.65 : 1);
  sim.bossQuiet = sim.t + B.warn + 1.6; // never two bosses at once
}
/** Where the wave is now, or null. */
export function waveAt(sim, b) {
  const a = b.bs.act; if (!a || a.kind !== 'namazu') return null;
  const u = sim.t - a.t0 - BOSSES.namazu.warn;
  return u < 0 || u > WAVE_LIFE ? null : a.d + a.vw * u;
}
// May an attack reach this cart at all?
const open = (c) => c.local && !c.giant && !c.out && !c.finished && c.fall <= 0 && !c.held;
function strike(sim, c, kind, b, dir) {
  if (sim.hit(c, kind, b.i, { dir })) { sim.gain(c, 0.3, 'hit'); sim.emit('bosshit', c, { by: b.i, kind }); return true; }
  return false;
}
function run(sim, b) {
  const a = b.bs.act, B = BOSSES[a.kind], u = sim.t - a.t0;
  if (a.kind === 'namazu') {
    const w = waveAt(sim, b);
    if (w == null) { if (u > B.warn) b.bs.act = null; return; }
    for (const c of sim.r) {
      const bit = 1 << c.i; if (!open(c) || (a.hit | a.seen) & bit) continue;
      const ds = near(sim, w, c.d); // the wave reaches the cart when the sign of the gap flips
      if (Math.abs(ds) > 2.2) continue;
      a.seen |= bit;
      const safe = dashed(c) || c.h - c.g > 1.2 || c.ghost > 0 || c.soar > 0;
      if (safe || !strike(sim, c, 'flatten', b, sign(c.x - b.x) || 1)) sim.emit('bossdodge', c, { by: b.i, kind: a.kind });
      else a.hit |= bit;
    }
    return;
  }
  if (u < B.warn) return;
  if (u > B.warn + B.strike) { // it is over: everybody it was meant for and did not reach, dodged
    for (const c of sim.r) if (a.seen & ~a.hit & (1 << c.i)) sim.emit('bossdodge', c, { by: b.i, kind: a.kind });
    b.bs.act = null; return;
  }
  for (const c of sim.r) {
    const bit = 1 << c.i; if (!open(c) || a.hit & bit) continue;
    const ds = near(sim, b.d, c.d), lx = c.x - laneOf(c.x) * LANE;
    if (laneOf(c.x) !== laneOf(b.x)) continue;
    const along = a.kind === 'daruma' ? Math.abs(ds) < 8 : ds > -32 && ds < 12;
    if (!along) continue;
    a.seen |= bit;
    const inside = a.kind === 'daruma' ? (lx - a.x) * a.dir > -1.6 && (lx - a.x) * a.dir < 12 : lx * a.dir > -0.8;
    if (inside && !dashed(c) && c.h - c.g < 2 && strike(sim, c, a.kind === 'daruma' ? 'swing' : 'squall', b, a.kind === 'daruma' ? a.dir : -a.dir)) a.hit |= bit;
  }
}

/* ---------- each step ---------- */
export function step(sim, dt) {
  const list = sim.bosses; if (!list || sim.phase === 'countdown') return;
  for (const b of list) {
    const st = b.bs;
    if (b.bumpsIn > st.seen) { st.seen = b.bumpsIn; if (b.local && b.bumpBy >= 0) knock(sim, b, b.bumpBy); }
    b.gift = null; b.giftN = 0; b.skCool = 9; // one trick each, and it is not a gift
    if (b.local) tryAttack(sim, b);
    if (st.act) run(sim, b);
    if (st.copies) copies(sim, b);
    if (!st.beaten && !b.finished) for (const o of sim.r) if (human(o) && o.finished) { st.beaten = true; st.act = null; st.copies = null; st.next = 1e9; sim.emit('bossbeat', b, { by: o.i }); break; }
  }
}
function copies(sim, b) {
  const list = b.bs.copies;
  for (let k = 0; k < list.length; k++) {
    const q = list[k]; if (!q.on) continue;
    if (sim.t > q.until) { q.on = false; continue; }
    for (const c of sim.r) {
      if (!c.local || c.giant || !(c.shove > 0) || Math.abs(near(sim, b.d, c.d)) > 6 || Math.abs(c.x - (b.x + q.dx)) > 4.6) continue;
      sim.gain(c, 0.05, 'bump'); pop(sim, b, k, c.i); break;
    }
  }
}

/* ---------- how a boss races ---------- */
// Called after aiThink, for the boss carts this device drives: they lead, tease, wait, and get cross at the last mask.
export function think(sim, dt) {
  const list = sim.bosses; if (!list) return;
  for (const b of list) if (b.local) drive(sim, b, dt);
  for (const r of sim.r) if (!r.giant && r.local && (r.kind === 'ai' || r.bot) && !r.finished) react(sim, r, dt);
}
function drive(sim, b, dt) {
  const B = BOSSES[b.giant], inp = b.in, st = b.bs, t = sim.t;
  inp.boost = false; inp.gift = false; inp.ability = false; inp.drift = false; inp.gas = true; b.ai.wide = 0;
  if (sim.phase === 'countdown') return;
  let hum = null; for (const o of sim.r) if (human(o) && (!hum || o.d > hum.d)) hum = o;
  if (!hum) { b.band = B.pace; return; }
  const gap = b.d - hum.d, total = sim.laps * sim.L, left = Math.max(0, total - hum.d), lap = clamp(Math.floor(hum.d / sim.L), 0, 2);
  const last = sim.laps - 1 - clamp(Math.floor(hum.d / sim.L), 0, sim.laps - 1) === 0;
  // every so often it drops back beside you and waits there to be bumped
  const tease = mod(t + b.i * 3, 11) > 11 - B.wait - 1 && !(last && left < 350);
  const slot = tease ? 1 : B.lead[last ? 2 : Math.min(lap, 1)];
  const err = slot - gap; // + : it wants to be further on
  // near the line the leash lets go: who is ahead there has earned it
  const hold = last ? clamp((left - 150) / 700, LEASH.fade, 1) : 1;
  let v = err > 0 ? clamp(err / LEASH.k, 0, LEASH.up) : clamp(err / (tease ? 300 : LEASH.k), -LEASH.down, 0);
  v *= hold;
  b.band = B.pace * (1 - SLOW * (MASKS - b.masks)) * (angry(b) ? 1.018 : 1) + v;
  if (hum.finished) b.band = 0.82;
  // line up beside the person while teasing, so there is something to bump
  if (tease && !hum.finished && Math.abs(gap) < 30 && laneOf(hum.x) === laneOf(b.x) && !st.act) {
    const w = sim.track.val('w', b.d) - 3.2, lane = laneOf(b.x) * LANE, hx = hum.x - lane;
    const want = clamp(hx + (b.x - hum.x >= 0 ? 6 : -6), -w, w) + lane;
    inp.steer = clamp((want - b.x) * 0.16 - b.psi * 3, -0.8, 0.8);
  }
  // winding up: come alongside whoever it is aimed at, so the blow can be seen and answered
  const a = st.act;
  if (a && a.kind !== 'namazu') {
    const o = target(sim, b); if (!o) return;
    const u = t - a.t0, ds = near(sim, o.d, b.d), aim = a.kind === 'daruma' ? 3 : 11;
    if (u < B.warn) b.v = damp(b.v, clamp(o.v - (ds - aim) * 2, 30, 96), 7, dt);
    if (a.kind === 'daruma') {
      const lane = laneOf(b.x) * LANE, w = sim.track.val('w', b.d) - 3, p = clamp((u - B.warn) / B.strike, 0, 1);
      inp.steer = 0; b.psi = damp(b.psi, 0, 10, dt); b.vx = 0;
      b.x = u < B.warn ? lane + a.x : lane + clamp(a.x + a.dir * 10 * Math.sin((p * Math.PI) / 2), -w, w);
    }
  }
}

/* ---------- what computer drivers do about it ---------- */
// An attentive but human driver: sees the sign after a moment, steps aside or taps, and goes for the masks.
function react(sim, r, dt) {
  const list = sim.bosses, inp = r.in, sk = r.skill, t = sim.t;
  const R = (r.dodge ||= { R: rng(sim.seed * 29 + r.i * 613 + 5), t0: -1, at: 0, how: 0, mood: 2, eye: 0 }).R, st = r.dodge;
  if (sim.phase === 'countdown') return;
  for (const b of list) {
    const a = b.bs.act, B = BOSSES[b.giant];
    if (a) {
      if (st.t0 !== a.t0) { // noticed it: how, and how quickly
        st.t0 = a.t0; st.at = a.t0 + R.range(0.3, 0.75) - sk * 0.12;
        st.how = R() < 0.06 + (1 - sk) * 0.22 ? 0 : a.kind === 'namazu' || R() < 0.3 ? 1 : 2; st.late = R.range(-1, 1) * (0.26 - sk * 0.16);
      }
      if (t < st.at || !st.how) continue;
      const lane = laneOf(r.x) * LANE, w = sim.track.val('w', r.d) - 2.4;
      if (a.kind === 'namazu') {
        const wv = waveAt(sim, b), dist = wv == null ? a.d + a.vw * Math.min(0, t - a.t0 - B.warn) : wv;
        const eta = wv == null ? B.warn - (t - a.t0) + Math.abs(near(sim, r.d, dist)) / WAVE : Math.abs(near(sim, r.d, dist)) / WAVE;
        if (eta < 0.19 + st.late && !(a.seen & (1 << r.i)) && r.shoveCool <= 0) inp.shove = r.x - lane > 0 ? -1 : 1;
        inp.drift = false;
      } else {
        const lx = r.x - lane, away = -a.dir, edge = a.kind === 'daruma' ? a.x - a.dir * 4.6 : -a.dir * 4;
        const unsafe = a.kind === 'daruma' ? (lx - a.x) * a.dir > -1.9 && Math.abs(near(sim, b.d, r.d)) < 14 : lx * a.dir > -0.8;
        const room = a.kind === 'daruma' ? Math.abs(a.x - a.dir * 4.6) < w : true;
        if (!unsafe) { if (st.how === 2) inp.steer = clamp((clamp(edge, -w, w) + lane - r.x) * 0.2 - r.psi * 3, -1, 1); continue; }
        if (st.how === 2 && room) { inp.steer = clamp((clamp(edge, -w, w) + lane - r.x) * 0.3 - r.psi * 3, -1, 1); inp.drift = false; }
        const hitIn = B.warn - (t - a.t0);
        if (hitIn < 0.14 + st.late && hitIn > -0.3 && r.shoveCool <= 0) { inp.shove = away; inp.drift = false; }
      }
      return;
    }
  }
  // go for a mask
  if (r.shoveCool > 0 || r.v < 30 || r.drift || t < 5 || (sim.bosses[0] && r.kind === 'ai')) return;
  for (const b of list) {
    const ds = near(sim, r.d, b.d), dx = b.x - r.x;
    if (b.bs.beaten || b.masks <= 0 || laneOf(b.x) !== laneOf(r.x) || Math.abs(ds) > 22 || t < st.mood) continue;
    if (Math.abs(ds) < 5.5 && Math.abs(dx) < 8.5 && Math.abs(dx) > 1) {
      if ((st.eye += dt) > 0.12 + (1 - sk) * 0.25) { inp.shove = sign(dx); st.eye = 0; st.mood = t + R.range(1.5, 3.5) * (1.7 - sk); }
    } else if (R() > 0.2) inp.steer = clamp((dx - sign(dx) * 4.6) * 0.14 - r.psi * 2.5, -1, 1);
    return;
  }
}

/* ---------- words ---------- */
/** The shout when an attack starts, at most four words. */
export function warning(e, mirrored) {
  const side = (e.dir > 0) !== !!mirrored ? 'right' : 'left';
  if (e.kind === 'daruma') return `Dai leans ${side}!`;
  if (e.kind === 'tengu') return `Wind from ${side}!`;
  return BOSSES.namazu.shout;
}
/** Results screen: one kind line about how it went. */
export function verdict(sim, me) {
  if (!sim.bosses) return null;
  const beat = !me.out && sim.bosses.every((b) => b.place > me.place), b = beat ? sim.bosses[0] : sim.bosses.reduce((p, q) => (q.place < p.place ? q : p));
  if (sim.bosses.length > 1) return beat ? 'All three want a rematch.' : 'Three giants. One of you.';
  const left = sim.bosses[0].masks, B = BOSSES[b.giant];
  return (beat ? B.lose : B.win) + (left === 0 ? ' No masks left.' : left === 1 ? ' One mask left.' : '');
}
