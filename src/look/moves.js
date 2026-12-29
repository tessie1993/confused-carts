// Moves the drivers: sitting and driving with the whole body, eyes and head, hands on the wheel, short acts, face, and loose parts.
// Every layer adds small turns to one list of numbers (C); the bones are written once at the end. Nothing is made while driving.
// Axes as in driver.js: x + leans back or looks up, y + turns left, z + tips left, forward -z.
import * as THREE from 'three';
import { clamp, damp, sat } from '../core.js';
import { SHARED } from './clips.js';
import { actsOf, news, whoOf } from './moves2.js';

const { sin, cos, abs, min, max, sqrt, exp, PI, acos, atan2, sign } = Math, RAD = PI / 180, Q = THREE.Quaternion, V = THREE.Vector3;
/* ---------- the list of channels, three numbers each ---------- */
const NAME = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'hat', 'crestL', 'crestR', 'armL', 'armR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR', 'tail', 'pos', 'handL', 'handR', 'lid', 'brow', 'mouth', 'eye', 'misc'], CH = Object.fromEntries(NAME.map((n, i) => [n, i])), N = NAME.length;
const PAIR = new Uint8Array(N); NAME.forEach((n, i) => { PAIR[i] = n.endsWith('L') ? CH[n.slice(0, -1) + 'R'] : n.endsWith('R') ? CH[n.slice(0, -1) + 'L'] : i; });
// kind of a channel: 0 a turn, 1 a place (right, up, back), 2 left and right numbers, 3 plain numbers, 4 the eyes, 5 a turn of one limb (written for the right one)
const KIND = NAME.map((n) => (n === 'pos' ? 1 : n === 'lid' || n === 'brow' ? 2 : n === 'mouth' || n === 'misc' ? 3 : n === 'eye' ? 4 : /[a-z][LR]$/.test(n) ? 5 : 0));
const LEFT = NAME.map((n) => (/[a-z]L$/.test(n) ? 1 : 0));
// how much later each part comes (seconds, times the driver's lag): hips lead, the head and the hands follow
const LAG = { hips: 0, spine: 0.012, chest: 0.026, head: 0.034, hat: 0.02, hand: 0.018 };

/* ---------- reading the clips ---------- */
const EASE = { '': 0, '!': 1, '~': 2, '<': 3, '-': 4, '=': 5 };
const ease = (e, u) => { switch (e) { case 1: u = 1 - u; return 1 - u * u * u; case 2: u -= 1; return 1 + u * u * (2.9 * u + 1.9); case 3: return u * u; case 4: return u; case 5: return u < 1 ? 0 : 1; default: return u * u * (3 - 2 * u); } };
function keys(txt, k) { const n = [], v = [], e = []; for (const w of txt.trim().split(/\s+/)) { const m = /^([\d.]+)([!~<=-]?):(.+)$/.exec(w); if (!m) throw Error('clip key ' + w); const p = m[3].split(',').map(Number); if (k === 2 && p.length === 1) p.push(p[0]); n.push(+m[1]); e.push(EASE[m[2]]); v.push(p[0] || 0, p[1] || 0, p[2] || 0); } return { t: new Float32Array(n), v: new Float32Array(v), e: new Uint8Array(e), n: n.length }; }
// name in clips.js -> [channel, share, part of the list, number inside]
const ALIAS = {
  body: [['hips', 0.24, 'hips'], ['spine', 0.34, 'spine'], ['chest', 0.42, 'chest']], legs: [['legL', 1], ['legR', 1]], shins: [['shinL', 1], ['shinR', 1]], feet: [['footL', 1], ['footR', 1]], crest: [['crestL', 1], ['crestR', 1]], Rr: [['handR', 1, 'hand']], Lr: [['handL', 1, 'hand']], Br: [['handL', 1, 'hand'], ['handR', 1, 'hand']],
  head: [['head', 1, 'head']], hat: [['hat', 1, 'hat']],
}, ONE = { squash: 0, wing: 1, hatY: 2, mouth: 0, smile: 1, dizzy: 2, spin: 1, hatSpin: 2 };
const HAND = { R: [1, 0], L: [0, 0], Rh: [1, 1], Lh: [0, 1] };
function compile(name, c) {
  const o = { name, d: c.d, pr: c.pr ?? 1, look: c.look ?? 0.5, loop: c.loop || null, again: c.again || 0, gag: c.gag || 0, soft: !!c.soft, fade: c.fade || 0.16, reach: c.reach || 0, tr: [], osc: [], hand: [[], []], elbow: [null, null], hosc: [], head: !!c.head, face: 0 };
  const add = (key, txt) => {
    if (HAND[key]) { const [s, h] = HAND[key], k = keys(txt, 1); o.hand[s].push({ ...k, h }); return; } if (key === 'B' || key === 'Bh') { add(key.replace('B', 'R'), txt); add(key.replace('B', 'L'), txt); return; }
    if (key === 'Re') { o.elbow[1] = keys(txt, 1); return; } if (key === 'Le') { o.elbow[0] = keys(txt, 1); return; } if (key === 'Be') { o.elbow[0] = o.elbow[1] = keys(txt, 1); return; }
    if (key in ONE) { const full = key === 'spin' || key === 'hatSpin', ch = full ? CH.jaw : key === 'mouth' || key === 'smile' || key === 'dizzy' ? CH.mouth : CH.misc, k = keys(txt, 3), j = ONE[key]; if (full) for (let i = 0; i < k.n; i++) k.v[i * 3] *= RAD; if (j) for (let i = 0; i < k.n; i++) { k.v[i * 3 + j] = k.v[i * 3]; k.v[i * 3] = 0; } o.tr.push({ ...k, ch, w: 1, lag: 0 }); return; }
    const to = ALIAS[key] || [[key, 1]]; for (const [n, w, lag] of to) { const ch = CH[n]; if (ch === undefined) throw Error(name + ': no track ' + key); const kind = KIND[ch], k = keys(txt, kind); if (kind === 0 || kind === 5) for (let i = 0; i < k.v.length; i++) k.v[i] *= RAD; o.tr.push({ ...k, ch, w, lag: LAG[lag] || 0 }); }
  };
  for (const key in c) if (typeof c[key] === 'string') add(key, c[key]);
  for (const [key, x, y, z, hz, a, b, py = 0, pz = 0] of c.osc || []) {
    const q = { x, y, z, w: hz * 2 * PI, a, b, py: py * 2 * PI, pz: pz * 2 * PI }, hs = key === 'B' ? [0, 1] : key === 'Bh' ? [0, 1] : HAND[key] ? [HAND[key][0]] : null; if (hs) { for (const s of hs) o.hosc.push({ ...q, s }); continue; }
    for (const [n, w] of ALIAS[key] || [[key, 1]]) { const r = KIND[CH[n]] === 1 ? 1 : RAD; o.osc.push({ ...q, x: x * r * w, y: y * r * w, z: z * r * w, ch: CH[n] }); }
  }
  for (const s of [0, 1]) o.hand[s].sort((a, b) => a.t[0] - b.t[0]);
  return o;
}
const DONE = {}; // compiled once for each driver
function book(id) { if (DONE[id] && !news(id)) return DONE[id]; const b = {}; for (const n in SHARED) b[n] = compile(n, SHARED[n]); const own = actsOf(id); for (const n in own) b[n] = compile(n, own[n]); return (DONE[id] = b); }

const S3 = new Float32Array(3), JAW = CH.jaw;
function sample(k, t, out) { // before the first key it comes from zero
  const T = k.t, W = k.v, n = k.n; let i = 0; while (i < n && T[i] < t) i++; if (i >= n) { i = (n - 1) * 3; out[0] = W[i]; out[1] = W[i + 1]; out[2] = W[i + 2]; return; }
  const a = i ? T[i - 1] : 0, u = T[i] > a ? ease(k.e[i], sat((t - a) / (T[i] - a))) : 1, b = i * 3, c = b - 3; if (i) for (let j = 0; j < 3; j++) out[j] = W[c + j] + (W[b + j] - W[c + j]) * u; else for (let j = 0; j < 3; j++) out[j] = W[b + j] * u;
}

/* ---------- small vector helpers without garbage ---------- */
const q1 = new Q(), q2 = new Q(), q3 = new Q(), qh = new Q(), qhi = new Q(), qsc = new Q(), qsci = new Q(), qnk = new Q(), qw = new Q(), qu = new Q(), qf = new Q(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), m4 = new THREE.Matrix4(), X = new V(), Y = new V(), Z = new V(), d = new V(), dir = new V(), pole = new V(), nrm = new V(), el = new V(), hc = new V(), oc = new V(), tgt = new V(), tmp = new V(), cw = new V();
const turn = (q, x, y, z) => q.setFromEuler(eul.set(x, y, z, 'YXZ'));
const basis = (q, u, n) => q.setFromRotationMatrix(m4.makeBasis(u, n, Z.crossVectors(u, n)));
const v3 = (a) => new V(a[0], a[1], a[2]);

/* ---------- springs: place and speed side by side ---------- */
const SP = Object.fromEntries(['tuck', 'pitch', 'roll', 'yaw', 'high', 'side', 'sq', 'float', 'lookY', 'lookX', 'lookZ', 'crX', 'crZ', 'crY', 'hatX', 'hatZ', 'jaw', 't1x', 't1y', 't2x', 't2y', 't3x', 't3y', 'elL', 'elR'].map((n, i) => [n, i * 2])), SPN = 50;
// a driver's own size of the head: middle above the head bone, how far forward, half width, half height
const SKULL = { def: { y: 0.32, z: 0, r: 0.52, h: 0.48 }, crane: { y: 0.15, z: -0.05, r: 0.29, h: 0.3 }, fox: { y: 0.36, z: 0, r: 0.54, h: 0.5 }, koi: { y: 0.5, z: -0.06, r: 0.56, h: 0.54 }, dragon: { y: 0.18, z: -0.08, r: 0.34, h: 0.34 }, beetle: { y: 0.2, z: -0.1, r: 0.3, h: 0.32 }, tanuki: { y: 0.34, z: 0, r: 0.56, h: 0.5 } }, PAD = 0.1; // PAD: half a hand
const REACH = 0.88; // arm lengths in clips.js are a little short of the real arm, so elbows stay soft
const ANG = 1.0, GRIP = 1.15; // how far a hand goes round before it takes a new hold, and how far back it reaches

export class Moves {
  constructor(rig, char) {
    this.rig = rig; this.char = char; const id = char.id || char, w = (this.who = whoOf(id)), R = rig.rest, B = rig.bones; this.id = id; this.book = book(id); this.mood = 0; this.seed = (id.charCodeAt(0) * 7 + id.length * 3) % 11;
    this.C = new Float32Array(N * 3); this.F = new Float32Array(N * 3); this.S = new Float32Array(SPN); this.H = [0, 1].map(() => ({ w: 0, x: 0, y: 0, z: 0, h: 0, e: 0, ex: 0, ey: 0, ez: 0, rx: 0, ry: 0, rz: 0, g: 0, gt: 0, lift: 0, up: 0 }));
    this.slot = [0, 1].map(() => ({ c: null, t: 0, side: 1, w: 0, amp: 1, off: false, look: 1, rate: 1 })); this.gagT = -9; this.last = ''; this.T = 0; this.st = 0; this.st2 = 0; this.vs = 0; this.vl = null; this.spd = 0; this.dr = 0; this.fast = 0; this.air = 0; this.wasAir = false; this.vh = 0; this.wheel = 0; this.wing = 0; this.blinkT = 1 + this.seed * 0.3; this.blink = 0; this.ticT = 4 + this.seed; this.eyeX = 0; this.eyeY = 0; this.want = { y: 0, x: 0, until: 0, kind: '' }; this.lookT = 0; this.wait = []; this.waitN = 0; for (let i = 0; i < 3; i++) this.wait.push({ n: '', t: 0, side: 1, p: 1 }); this.menu = false; this.camera = null; this.others = null; this.pose = { look: 0 }; this.phH = 0; this.phY = 0; this.phR = 0; this.stay = ''; this.greeted = false; this.count = false; this.rest = 0; this.muteT = 0; this.habit = ''; this.habitOn = false; this.flag = false; this.hot = 0; this.hangT = -1; this.hangH = 0; this.skyT = -99;
    // rest geometry of the arms: directions, pole and a basis for each half
    const at = (n) => v3(R[n]); this.o = { hips: at('hips'), spine: at('spine').sub(at('hips')), chest: at('chest').sub(at('spine')), neck: at('neck').sub(at('chest')), head: at('head').sub(at('neck')) }; this.k = { ...SKULL.def, ...(SKULL[id] || w.skull || 0), ...(rig.skull || 0) };
    this.arm = ['L', 'R'].map((s) => { const a = at('arm' + s), e = at('fore' + s), h = at('hand' + s), A = e.clone().sub(a), D = h.clone().sub(e), L1 = A.length(), L2 = D.length(), T = h.clone().sub(a), u = T.clone().normalize(), p = A.clone().addScaledVector(u, -A.dot(u)).normalize(), n = new V().crossVectors(u, p).normalize(); const inv = (v) => { const q = basis(new Q(), v.clone().normalize(), n); return q.invert(); };
      return { s: s === 'L' ? -1 : 1, off: a.clone().sub(at('chest')), A, D, L1, L2, L: L1 + L2, pole: p, iu: inv(A), ifo: inv(D), hand: h.clone().sub(at('chest')), arm: B['arm' + s], fore: B['fore' + s], h: B['hand' + s], ch: CH['hand' + s] }; });
    const G = rig.wheel || { p: [0, 0.86, -0.86], tilt: -0.62, r: 0.4, hold: 0.95 }; this.G = G; this.gx = new V(1, 0, 0); this.gy = new V(0, cos(G.tilt), sin(G.tilt)); this.gn = new V(0, -sin(G.tilt), cos(G.tilt)); this.gp = v3(G.p);
    for (const a of this.arm) { const h = at('hand' + (a.s < 0 ? 'L' : 'R')), r = this.rimAt(a.s * G.hold, tmp); a.wr = h.clone().sub(r); } // from the point on the rim to the wrist
    this.b = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'crestL', 'crestR', 'hat', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'tail1', 'tail2', 'tail3'].reduce((o, n) => ((o[n] = B[n]), o), {}); this.leg = [[B.legL, B.shinL, B.footL], [B.legR, B.shinR, B.footR]]; this.hatY = B.hat ? B.hat.position.y : 0;
  }
  rimAt(a, out) { const r = this.G.r; return out.copy(this.gp).addScaledVector(this.gx, sin(a) * r).addScaledVector(this.gy, cos(a) * r); }

  /* ---------- playing ---------- */
  busy(pr = 1) { const s = this.slot[0]; return !!s.c && s.c.pr >= pr && !(s.t > s.c.d * 0.72 && !s.c.loop); }
  // side: -1 left, 1 right. power: 0.5 small .. 1.5 huge. True when it starts now or soon.
  play(name, o = 0) {
    const c = this.book[name] || (name === 'trick' ? this.book['trick' + (1 + ((this.trickN = (this.trickN || 0) + 1) % 3))] : null); if (!c) return false;
    if (this.busy(c.pr + 1)) return false; const now = this.T; if (c.gag && c.gag < 2 && !o.force) { if (now - this.gagT < 4) return false; }
    const s0 = this.slot[0]; if (s0.c === c && c.loop && !s0.off) return true; if (c.gag || c.pr >= 6) this.gagT = now;
    const late = o.late ?? (c.pr < 7 && c.pr > 1 ? this.who.late : 0); if (late > 0) { const w = this.wait[this.waitN++ % 3]; w.n = c.name; w.t = late; w.side = o.side || 1; w.p = o.power || 1; return true; }
    this.go(c, o.side, o.power, o.rate); return true;
  }
  go(c, side = 1, power = 1, rate = 1) {
    const [a, b] = this.slot; if (a.c) { b.c = a.c; b.t = a.t; b.side = a.side; b.w = a.w; b.amp = a.amp; b.off = true; b.rate = a.rate; } a.c = c; a.t = 0; a.side = side < 0 ? -1 : 1; a.w = 1; a.off = false; a.amp = (c.pr >= 4 && this.who.amp < 0.9 ? 0.86 : this.who.amp) * power; a.rate = (c.pr >= 6 || c.pr === 4 ? 1 : this.who.rate) * rate; this.last = c.name; this.ticT = max(this.ticT, 5);
  }
  stop(name) { const s = this.slot[0]; if (s.c && (!name || s.c.name === name)) s.off = true; this.stay = ''; }
  // A clip that stays until something else is asked for ('' ends it).
  hold(name) { if (this.stay === name) return; const old = this.stay; this.stay = name; if (old && this.last === old) this.slot[0].off = true; if (name) { const c = this.book[name], s = this.slot[0]; if (c && !(s.c && s.c.pr > c.pr && !s.off)) this.go(c, 1, 1); } }
  // One frame of a clip for pictures: no blending, no springs.
  freeze(name, t, side = 1, power = 1) { const c = this.book[name]; this.slot[1].c = null; this.go(c, side, power); this.slot[1].c = null; this.slot[0].t = t; this.slot[0].rate = 0; }
  // a push on the body itself, for things too small for a clip and under a running one
  jolt(x = 0, y = 0, z = 0, sq = 0) { const S = this.S; S[SP.pitch + 1] += x; S[SP.high + 1] += y; S[SP.roll + 1] += z; S[SP.sq + 1] += sq; }

  add(s, dt) {
    const c = s.c, C = this.C; s.t += dt * s.rate; const lag = this.who.lag; if (s.off) { s.w -= dt / c.fade; if (s.w <= 0) { s.c = null; return; } }
    if (c.loop && !s.off && s.t >= c.loop[1]) s.t -= c.loop[1] - c.loop[0]; else if (!c.loop && s.t > c.d + 0.045 * lag) { s.c = null; return; }
    const w = s.w >= 1 ? 1 : s.w * s.w * (3 - 2 * s.w), m = s.side < 0, t = s.t, A = w * s.amp, H = this.H; const rise = this.menu || this.count || c.pr === 7 ? 1 : 1.55; /* behind the tail of a cart only what comes up is seen */ this.ovl = max(this.ovl, w * (1 - c.look)); if (c.head) this.hd = max(this.hd, w); if (c.reach) this.reach = 1 + (c.reach - 1) * w;
    for (const k of c.tr) {
      sample(k, k.lag ? max(0, t - k.lag * lag) : t, S3); const kd = KIND[k.ch], ch = (m ? PAIR[k.ch] : k.ch) * 3; let x = S3[0], y = S3[1], z = S3[2]; const a = (kd === 0 && k.ch !== JAW) || kd === 1 || kd === 5 ? A * k.w : w * k.w;
      if (kd === 0) { if (x < 0 && ch < 9 && this.who.bow) x *= this.who.bow; if (m) { y = -y; z = -z; } } else if (kd === 5) { if (LEFT[ch / 3]) { y = -y; z = -z; } } else if (kd === 1) { if (m) x = -x; if (y > 0) y *= rise; if (z < 0 && this.who.bow) z *= this.who.bow; } else if (kd === 2) { if (m) { const q = x; x = y; y = q; } } else if (kd === 4 && m) x = -x;
      C[ch] += x * a; C[ch + 1] += y * a; C[ch + 2] += z * a;
    }
    for (const k of c.osc) { const q = min(sat((t - k.a) * 8), sat((k.b - t) * 8)) * A; if (q <= 0) continue; const f = (t - k.a) * k.w, ch = (m ? PAIR[k.ch] : k.ch) * 3, sd = m ? -1 : 1, kd = KIND[k.ch], sx = kd === 1 ? sd : 1; C[ch] += k.x * q * sin(f) * sx; C[ch + 1] += k.y * q * sin(f + k.py) * (kd === 1 ? 1 : sd); C[ch + 2] += k.z * q * sin(f + k.pz) * (kd === 1 ? 1 : sd); }
    const th = max(0, t - LAG.hand * lag);
    for (let s0 = 0; s0 < 2; s0++) {
      const src = m ? 1 - s0 : s0, list = c.hand[src]; if (!list.length) continue; const h = H[s0];
      for (const k of list) { // on the way there, held, on the way back
        const a = k.t[0], b = k.t[k.n - 1], out = 0.24 * (0.7 + 0.3 * lag); let u = c.loop && b >= c.loop[1] - 0.01 ? (th < a ? ease(k.e[0], sat(th / a)) : 1) : th < a ? ease(k.e[0], sat(1 - (a - th) / min(a, 0.3))) : th <= b ? 1 : 1 - ease(0, sat((th - b) / out)); if (u <= 0) continue; u *= w;
        sample(k, max(th, a), S3); let x = S3[0], y = S3[1], z = S3[2]; for (const q of c.hosc) if (q.s === src) { const e = min(sat((t - q.a) * 7), sat((q.b - t) * 7)); if (e > 0) { const f = (t - q.a) * q.w; x += q.x * e * sin(f); y += q.y * e * sin(f + q.py); z += q.z * e * sin(f + q.pz); } }
        const g = h.w > 0 ? u : 1; h.x += (x - h.x) * g; h.y += (y - h.y) * g; h.z += (z - h.z) * g; h.h += (k.h - h.h) * g; h.w = h.w + (1 - h.w) * u;
        const e = c.elbow[src]; if (e) { sample(e, max(th, e.t[0]), S3); h.ex += (S3[0] - h.ex) * u; h.ey += (S3[1] - h.ey) * u; h.ez += (S3[2] - h.ez) * u; h.e += (1 - h.e) * u; } else h.e += (0 - h.e) * u;
      }
    }
  }
  spring(i, to, k, c, dt) { const S = this.S; let x = S[i], v = S[i + 1]; const n = dt > 0.02 ? 3 : dt > 0.011 ? 2 : 1, h = dt / n; for (let j = 0; j < n; j++) { v += (k * (to - x) - c * v) * h; x += v * h; } S[i] = x; S[i + 1] = v; return x; }

  /* ---------- what happened ---------- */
  // e: an event of the race. r: the cart of this driver. Call it for every driver with every event.
  event(e, r) {
    const me = !!e.r && e.r.i === r.i, o = e.o, by = e.by !== undefined && e.by >= 0 && e.by === r.i, sideOf = (q) => (q && q.x !== undefined ? sign(q.x - r.x) || 1 : 1);
    if (!e.r) { switch (e.type) { case 'count': this.count = true; if (e.n <= 1) this.hold('start_rev'); else this.hold('nervous'); return; case 'go': this.count = false; this.hold(''); this.jolt(5, 0.6, 0); return; case 'grandmuddle': if ((r.boss ?? -1) >= 0) this.play('salute'); return; case 'parcel': this.parcel(e, r); return; case 'parceltick': this.left = e.left; return; case 'parcelbang': this.hot = 0; return; default: return; } }
    if (e.type === 'parcel') { this.parcel(e, r); return; } if (e.type === 'parceltick') { this.left = e.left; return; } if (e.type === 'parcelbang') { this.hot = 0; return; }
    if (e.type === 'grandmuddle') { if (me) this.play('lead', { force: 1 }); else if ((r.boss ?? -1) >= 0) this.play('salute'); return; }
    if (e.type === 'bossattack' && !me) { if (this.T - this.skyT > 7 && !r.finished) { this.skyT = this.T; this.play('lookup', { late: 0.03 * (this.seed % 5) + this.who.late }); } return; }
    if (me) switch (e.type) {
      case 'hit': this.mood = max(-1, this.mood - 0.3); if (e.kind === 'slick') { this.jolt(0, 0, 4 * (r.spinDir || 1)); return; } if (e.kind === 'mochi') return void this.play('sticky'); if (e.kind === 'confuse' || e.kind === 'haunt') { this.jolt(6, 1, 0, 1); return; } this.play('hit', { side: r.spinDir || 1 }); return;
      case 'bumped': case 'shoved': { const s = e.dir || -sideOf(e.by >= 0 && this.others ? this.find(e.by) : null); this.jolt(0, 0.7, s * 5); this.play('bumped', { side: s, power: clamp(0.75 + (e.power || 1) * 0.25, 0.7, 1.3) }); this.mood = max(-1, this.mood - 0.12); return; }
      case 'shove': this.play('bump', { side: e.dir || 1 }); return;
      case 'clash': this.play('clash'); return;
      case 'parry': this.jolt(-2, 0, 0, -0.8); this.play('parry', { side: by ? 1 : sideOf(e.by >= 0 && this.others ? this.find(e.by) : null) }); return;
      case 'pinball': this.play('pinball', { side: r.spinDir || 1 }); return;
      case 'muddle': if ((e.n || 1) >= 2) this.play('puzzled', { side: this.seed & 1 ? 1 : -1 }); else this.jolt(0, 0.4, 3); return;
      case 'bossdodge': this.cue('phew', 0.5, 1); return;
      case 'bump': this.jolt(0, 0.8, sideOf(o) * 4, -0.6); return;
      case 'wall': this.jolt(1, 0.5, -4 * sign(this.st || 1), -0.4); return;
      case 'shrug': case 'shieldpop': this.jolt(-3, 0.5, 0, -0.6); return;
      case 'use': { const back = e.aim < 0, g = e.gift; if (g === 'turbo' || g === 'shield' || g === 'gong') this.jolt(-3, 0.5, 0); else this.play(back ? 'throw_back' : 'throw', { late: 0, side: this.seed & 1 ? 1 : -1 }); return; }
      case 'gift': if (!this.habit) this.play('got'); return;
      case 'turbo': this.S[SP.tuck + 1] -= 4; if (e.kind === 'gold' || !e.kind) return; this.play('turbo'); return;
      case 'driftgold': if ((e.chain || 1) >= 2 || this.T - (this.goldT || -99) > 14) { if (this.play('gold', { side: r.steer < 0 ? -1 : 1 })) this.goldT = this.T; } return;
      case 'driftfail': this.jolt(2, 0, 3 * sign(this.st || 1)); return;
      case 'jump': this.jolt(3, 1.6, 0, 0.6); return;
      case 'trick': this.play('trick', { late: 0, side: this.T % 2 > 1 ? 1 : -1 }); return;
      case 'land': case 'flungland': { const v = clamp((e.v || 14) / 20, 0.3, 1.4); this.jolt(-5 * v, -2.4 * v, 0, -2.2 * v); if (v > 0.55) this.play('land', { power: v }); return; }
      case 'pass': this.mood = min(1, this.mood + 0.25); this.play('take_place', { side: sideOf(o) }); return;
      case 'stolen': this.play('stolen'); return;
      case 'ability': this.play('skill_start', { late: 0 }); return;
      case 'skillend': if (this.slot[0].c && this.slot[0].c === this.book.skill_start) this.go(this.book.skill_end, 1, 1); else this.play('skill_end'); return; // the second tap often comes while the first act still runs
      case 'pound': this.play('pound'); return;
      case 'slam': case 'skill2': this.jolt(-6, 1, 0, -1); return;
      case 'finish': this.done(e.place || r.place, r); return;
      case 'out': this.hold('sulk'); return;
      case 'conquered': this.play('salute'); return;
      case 'freed': this.play(!e.why || e.why === 'bump' ? 'quit' : 'puzzled'); return;
      case 'grudge': this.play('honk', { side: sideOf(o) }); return;
      case 'near': case 'over': if (e.what !== 'cart') { this.jolt(0, 0.8, 0, 0.5); this.pop(1.6); } return;
      case 'ringout': case 'fall': if (this.hangT >= 0) return; this.hangT = 0; this.hangH = r.h || 0; this.play('ringout', { side: this.seed & 1 ? 1 : -1 }); return;
      case 'rescue': case 'rejoin': this.mood = max(-1, this.mood - 0.2); this.jolt(0, 1.4, 0, 0.6); return;
      case 'horn': case 'honk': if ((r.boss ?? -1) >= 0) this.jolt(2, 0.7, 0, 0.5); else this.play('honk', { force: 1 }); return;
      default: return;
    }
    // somebody else did it, and we are part of it
    if (o && o.i === r.i) { if (e.type === 'pass') { this.mood = max(-1, this.mood - 0.2); this.play('lose_place', { side: sideOf(e.r) }); } else if (e.type === 'clash') this.play('clash'); else if (e.type === 'bump') this.jolt(0, 0.8, sideOf(e.r) * 4, -0.6); return; }
    if (!by) return;
    switch (e.type) {
      case 'hit': if (e.kind !== 'slick') this.cue('laugh_at', 0.45, sideOf(e.r)); this.mood = min(1, this.mood + 0.2); return;
      case 'bumped': if ((e.n || 1) > 1) this.cue('laugh_at', 0.4, sideOf(e.r)); this.mood = min(1, this.mood + 0.1); return;
      case 'parry': this.play('clash'); return;
      case 'bossbeat': this.play('lead', { force: 1 }); return;
      case 'conquered': if (!this.play('lead')) this.jolt(-2, 0.8, 0); this.mood = min(1, this.mood + 0.3); return;
      case 'ringout': case 'pinball': case 'stolen': this.cue('laugh_at', 0.4, sideOf(e.r)); this.mood = min(1, this.mood + 0.3); return;
      default: return;
    }
  }
  // The ticking parcel changes hands: to and from are cart numbers; without `to` it is the cart the event belongs to.
  parcel(e, r) { const to = e.to ?? e.r?.i, had = this.hot > 0 || e.from === r.i; if (to === r.i) { this.hot = 16; this.left = 9; } else if (had) { this.hot = 0; this.mood = min(1, this.mood + 0.3); if (this.play('phew', { force: 1 })) return; } }
  find(i) { if (!this.others) return null; for (const q of this.others) if (q.i === i) return q; return null; }
  cue(n, t, side) { if (this.T - this.gagT < 4) return; this.gagT = this.T; const w = this.wait[this.waitN++ % 3]; w.n = n; w.t = t + this.who.late; w.side = side; w.p = 1; }
  done(place, r) { const n = this.others?.length || 5; this.S[SP.tuck] = 0; this.hold(place === 1 || r.wonAny ? 'cheer' : place <= 3 && place <= n ? 'second' : 'sulk'); }
  pop(v) { this.hv = max(this.hv || 0, v); } // the hat jumps

  /* ---------- where to look ---------- */
  choose(r, T) {
    const w = this.want, st = this.st, calm = !(r.drift || abs(st) > 0.55 || r.spin > 0 || r.air || this.count); if (this.menu) { const c = this.camera; if (!c) { w.y = 0; w.x = 0; return; } const y = atan2(-c.x, -c.z), was = w.y; let g = clamp(y, -2.0, 2.0); if (abs(y) > 2.35 && sign(was || y) !== sign(y)) g = clamp(sign(was) * 2.0, -2, 2); if (abs(y) > 2.9) g = 0; w.y = g; w.x = clamp(atan2(c.y - 1.7, Math.hypot(c.x, c.z)), -0.3, 0.45); return; }
    if (T < w.until && calm) return; if (!calm) { w.y = w.x = 0; w.kind = ''; w.until = 0; return; } if (T < this.lookT) { w.y = w.x = 0; w.kind = ''; return; }
    w.y = w.x = 0; w.kind = ''; let best = 99, ch = 0, bs = 0; if (this.others && r.d !== undefined) for (const q of this.others) { if (q === r || q.d === undefined || q.out) continue; const gap = r.d - q.d, dx = q.x - r.x; if (abs(dx) > 9) continue; if (gap > 2.5 && gap < 13) { if (gap < best) { best = gap; ch = sign(dx) || 1; } } else if (abs(gap) <= 2.5 && abs(dx) < 7) bs = sign(dx) || 1; }
    const slow = 1 / this.who.look; if (bs) { w.y = -bs * 1.15; w.x = -0.04; w.kind = 'beside'; w.until = T + 0.55 * slow; this.lookT = w.until + 1.5 + (this.seed % 3) * 0.4; } else if (ch) { w.y = -ch * 2.05; w.x = 0.03; w.kind = 'chaser'; w.until = T + 0.75 * slow; this.lookT = w.until + 1.9 + (this.seed % 4) * 0.4; } else if (r.gift && T > (this.giftT || 0)) { w.y = -0.35; w.x = -0.62; w.kind = 'gift'; w.until = T + 0.5; this.giftT = T + 6; this.lookT = w.until + 1; } else this.lookT = T + 0.25;
  }

  /* ---------- one frame ---------- */
  update(t, dt, r) {
    dt = min(dt, 0.05); const T = (this.T += dt), { who, C, S, H, F } = this, f = this.rig.face, race = r.d !== undefined; C.fill(0); this.ovl = 0; this.hd = 0; this.reach = 1; for (const h of H) { h.w = 0; h.x = h.y = h.z = h.h = h.e = 0; }
    // state of the cart, softened
    const steer = clamp(r.steer || 0, -1, 1), v = (this.vs = damp(this.vs, clamp((r.v || 0) / 60, 0, 1.4), 6, dt)), acc = dt > 0 ? clamp(((r.v || 0) - (this.vl ?? (r.v || 0))) / dt, -60, 60) : 0; this.vl = r.v || 0; this.spd = damp(this.spd, acc, 7, dt);
    const lag = who.lag, st = (this.st = damp(this.st, steer, 11, dt)), st2 = (this.st2 = damp(this.st2, steer, 9 / (0.6 + lag * 0.5), dt)), dr = (this.dr = damp(this.dr, sign(r.drift || 0), 8, dt)), turbo = r.turbo > 0, boost = turbo || !!r.boosting, muddled = r.confuse > 0 || r.spin > 0, air = !!r.air || r.soar > 0 || r.flung > 0;
    this.fast = damp(this.fast, turbo ? 1 : boost ? 0.6 : 0, 8, dt); if (boost && !this.wasBoost) S[SP.tuck + 1] -= turbo ? 9 : 6; this.wasBoost = boost;
    if (air) this.vh = r.vh || 0; else if (this.wasAir) { const q = clamp(-this.vh / 18, 0.15, 1.3); this.jolt(-3 * q, -1.9 * q, 0, -1.7 * q); this.pop(2.4 * q); } this.wasAir = air;
    // things asked for a moment ago
    for (const w of this.wait) if (w.n && (w.t -= dt) <= 0) { const c = this.book[w.n]; w.n = ''; if (!this.busy(c.pr + 1)) { if (c.gag) this.gagT = T; this.go(c, w.side, w.p); } }
    this.states(r, T, race, muddled); this.flag = this.habit === 'march' || (this.slot[0].c?.name === 'march' && !this.slot[0].off);
    this.choose(r, T);

    // body
    const S0 = who.k, C0 = who.c, tuck = this.spring(SP.tuck, this.fast, 120, 13, dt), sway = who.sway ? sin(T * 1.1 + 1) * 0.045 : 0, breath = sin(T * (1.7 + v * 0.8) + this.seed), loose = who.k < 120 ? 1.25 : who.amp > 1.1 ? 1.15 : who.amp < 0.8 ? 0.7 : 1;
    const pitch = this.spring(SP.pitch, clamp(this.spd * 0.0035, -0.14, 0.16), S0, C0, dt), roll = this.spring(SP.roll, 0, S0, C0, dt), high = this.spring(SP.high, 0, S0 * 1.3, C0 * 1.1, dt), fl = this.spring(SP.float, air ? 1 : 0, 60, 9, dt), sq = this.spring(SP.sq, 0, 420, 24, dt);
    const lean = -(st2 * 0.27 * loose + dr * 0.2), bx = who.sit[0] * RAD + breath * 0.012 * (1 - v * 0.3) - tuck * 0.56 + pitch + fl * 0.05 - (r.sticky > 0 ? 0.12 : 0), by = -(st2 * 0.16 + dr * 0.1) + who.sit[1] * RAD, bz = lean + roll + who.sit[2] * RAD * (1 - min(1, abs(st) * 1.6 + abs(dr))) + sway;
    C[0] += bx * 0.3; C[3] += bx * 0.34; C[6] += bx * 0.36; C[1] += by * 0.2; C[4] += by * 0.35; C[7] += by * 0.45; C[2] += bz * 0.22; C[5] += bz * 0.36; C[8] += bz * 0.42;
    const rum = v * (air ? 0 : 1) * (r.sticky > 0 ? 2 : 1); this.phR += dt * (26 + v * 22); const ru = (sin(this.phR) * 0.6 + sin(this.phR * 1.71 + 2) * 0.4) * rum, P = CH.pos * 3; C[P] += (st2 * 0.07 + dr * 0.075) * loose; C[P + 1] += who.y + ru * 0.007 + clamp(high, -0.2, 0.3) + fl * 0.19 - tuck * 0.13 + (this.menu ? abs(breath) * 0.006 : 0); C[P + 2] += clamp(-tuck * 0.09 + pitch * 0.2, -0.14, 0.16);
    C[CH.misc * 3] += clamp(sq * 0.12, -0.22, 0.16) + breath * 0.006;
    // Over the edge the cart falls and the driver stays where they were, for as long as they do not know it.
    if (this.hangT >= 0) { const h = (this.hangT += dt); if (h > 1.3 || (r.fall !== undefined && r.fall <= 0.88 && h > 0.05)) { this.hangT = -1; this.F[P + 1] = min(this.F[P + 1], 0.3); } else { const k = h < 0.6 ? 1 : max(0, 1 - ((h - 0.6) / 0.2) ** 2); C[P + 1] += clamp(this.hangH - (r.h || 0), 0, 6.5) * k; } }
    // legs: knees swing with the curve, the right foot works, in the air everything floats up
    const L = CH.legL * 3, RL = CH.legR * 3, gas = damp(this.gas || 0, boost ? 1 : v > 0.05 ? 0.5 : 0, 10, dt); this.gas = gas; C[L] += fl * 0.42 + ru * 0.02 + max(0, -high) * -0.4; C[RL] += fl * 0.3 - ru * 0.02 + max(0, -high) * -0.4; C[L + 2] += -st2 * 0.12; C[RL + 2] += -st2 * 0.12; C[CH.shinL * 3] += fl * 0.25; C[CH.shinR * 3] += fl * 0.4 + sin(T * 11) * fl * 0.12; C[CH.footR * 3] -= gas * 0.32; C[CH.footL * 3] += fl * 0.3;

    // acts
    if (this.slot[1].c) this.add(this.slot[1], dt); if (this.slot[0].c) this.add(this.slot[0], dt); const ovl = this.ovl, hd = this.hd, free = 1 - ovl;
    // Clips snap hard; this takes only the last corner off and hides a cut between two of them. Speed is kept at any frame rate.
    const sm = this.cold ? 1 - exp(-62 * dt) : 1; this.cold = true; for (let i = 0; i < C.length; i++) F[i] += (C[i] - F[i]) * sm;

    // head: level, eyes first, then the head, the shoulders last
    const wy = this.want.y * free, wx = this.want.x * free, far = this.want.kind === 'chaser' || abs(wy) > 1.4, LK = who.look, ly = this.spring(SP.lookY, wy, 210 * LK, 21 * sqrt(LK) * (far ? 0.86 : 1), dt), lx = this.spring(SP.lookX, wx, 170 * LK, 22 * sqrt(LK), dt), cor = -(st * 0.62 + dr * 0.22) * (1 - ovl * 0.85) * (1 - min(1, abs(ly) * 0.8));
    const hy = F[13] + ly + cor, hx = F[12] + lx + tuck * 0.12 + (who.chin || 0) * RAD * free + breath * 0.008, hz = F[14] + lean * 0.16 + who.sit[2] * RAD * 0.7 * free - ly * 0.05; F[7] += ly * 0.13; F[4] += ly * 0.08;
    const tx = F[0] + F[3] + F[6], ty = F[1] + F[4] + F[7], tz = F[2] + F[5] + F[8], k = 0.72 + 0.1 * hd, ax = clamp(hx - tx * k, -1.05, 1.0), ay = clamp(hy - ty, -2.15, 2.15), az = clamp(hz - tz * 0.86, -0.95, 0.95);

    // bones of the trunk
    const b = this.b, q = clamp(1 + F[CH.misc * 3], 0.68, 1.3), wide = 1 / sqrt(q); turn(qh, F[0], F[1] + C[JAW * 3 + 1], F[2]); // whole turns are not smoothed, or they would run back
    b.hips.quaternion.copy(qh); b.hips.scale.set(wide, q, wide); b.hips.position.set(this.o.hips.x + F[P], this.o.hips.y + max(-0.42, F[P + 1]), this.o.hips.z + F[P + 2]);
    turn(q1, F[3], F[4], F[5]); b.spine.quaternion.copy(q1); oc.copy(this.o.chest).applyQuaternion(q1).add(this.o.spine); turn(q2, F[6], F[7], F[8]); b.chest.quaternion.copy(q2); qsc.multiplyQuaternions(q1, q2); qsci.copy(qsc).invert(); qhi.copy(qh).invert();
    const nk = -tuck * 0.42 + fl * 0.1; turn(qnk, ax * 0.36 + nk, ay * 0.34, az * 0.36); b.neck.quaternion.copy(qnk); turn(q3, ax * 0.64 - nk, ay * 0.66, az * 0.64); b.head.quaternion.copy(q3); const hs = 1 + F[CH.misc * 3] * 0.45; b.head.scale.set(2 - hs, hs, 2 - hs);
    hc.copy(this.o.head).applyQuaternion(qnk).add(this.o.neck); q3.premultiply(qnk); tmp.set(0, this.k.y, this.k.z).applyQuaternion(q3); hc.add(tmp); this.pose.look = hy; this.headY = hy; // middle of the head, seen from the chest

    // wheel and hands
    const wa = (this.wheel = damp(this.wheel, clamp(steer * 1.7 - (r.drift ? sign(r.drift) * 0.55 : 0), -2, 2), 12, dt)); this.rig.turn = wa; this.hands(dt, wa, wide, q, st, dr);
    this.finish(T, dt, r, hx, hy, hz, ru, v, turbo, muddled, tuck);
  }
  // Things that go on for a while.
  states(r, T, race, muddled) {
    if (this.auto === false) { const s = this.slot[0]; if (this.stay && !s.c) this.go(this.book[this.stay]); return; }
    const s = this.slot[0], name = s.c && !s.off ? s.c.name : ''; this.menu = !race && !this.quiet;
    if (this.menu) { if (!this.greeted) { this.greeted = true; this.stay = 'idle_menu'; this.go(this.book.pick_me); } if (!s.c) this.go(this.book.idle_menu); return; }
    if (r.confuse > 0 || (r.spin > 0.35 && name !== 'hit')) { if (!this.busy(6)) this.go(this.book.dizzy); } else if (name === 'dizzy' && !(r.spin > 0)) s.off = true;
    if (r.sticky > 0.5 && !this.stuck && !this.busy(5)) this.play('sticky'); this.stuck = r.sticky > 0;
    if (r.finished && !this.stay) this.done(r.place, r); if (!r.finished && this.stay && !this.count && !r.out && this.stay !== 'idle_menu' && r.v > 25) this.hold('');
    if (this.stay && !s.c && !muddled) this.go(this.book[this.stay]);
    // a habit lasts as long as its reason, and goes on after whatever cut in
    if (this.hot > 0) this.hot -= 1 / 60; const hb = this.count || r.finished || r.out || this.stay || this.quiet ? '' : this.hot > 0 ? 'hot' : (r.boss ?? -1) >= 0 ? 'march' : ''; if (hb !== this.habit) { if (name && name === this.habit) s.off = true; this.habit = hb; this.habitOn = false; }
    if (hb && !muddled && (!s.c || (s.off && s.c.name !== hb))) { const c = this.book[hb]; this.go(c, 1, 1); if (this.habitOn) s.t = c.again; this.habitOn = true; } if (hb === 'hot' && s.c && s.c.name === 'hot') s.rate = this.left < 5 ? 1.15 + (5 - this.left) * 0.12 : 1;
    if (!s.c && !this.count && abs(this.st) < 0.25 && !r.drift && !r.air && !(r.boosting || r.turbo > 0) && !muddled && (r.v || 0) > 15) { if ((this.ticT -= 1 / 60) < 0) { this.ticT = this.who.tics + ((T * 7) % 5); this.play('tic', { side: this.want.y ? sign(-this.want.y) : sin(T) > 0 ? 1 : -1 }); } }
  }
  hands(dt, wa, wide, q, st, dr) {
    const G = this.G, H = this.H, F = this.F, P = CH.pos * 3;
    for (let i = 0; i < 2; i++) {
      const a = this.arm[i], h = H[i], o = H[1 - i];
      // on the rim: goes with the wheel, and takes a new hold when it would have to cross over
      const at = wa + h.g; if (h.lift <= 0 && abs(at) > ANG && !(o.lift > 0.05)) { h.lift = 1; h.gt = h.g - sign(at) * GRIP; h.g0 = h.g; } else if (h.lift <= 0 && abs(h.g) > 0.3 && abs(wa) < 0.35 && !(o.lift > 0.05)) { h.lift = 1; h.gt = 0; h.g0 = h.g; }
      let up = 0; if (h.lift > 0) { h.lift -= dt / 0.17; const u = 1 - max(0, h.lift), e = u * u * (3 - 2 * u); h.g = h.g0 + (h.gt - h.g0) * e; up = sin(PI * u); }
      const ang = wa + h.g; this.rimAt(a.s * G.hold + ang, tgt); qw.setFromAxisAngle(this.gn, -ang); tmp.copy(a.wr).applyQuaternion(qw); tgt.add(tmp).addScaledVector(this.gn, up * 0.16);
      // seat -> hips -> chest, seen from the shoulder
      tgt.x -= this.o.hips.x + F[P]; tgt.y -= this.b.hips.position.y; tgt.z -= this.o.hips.z + F[P + 2]; tgt.applyQuaternion(qhi); tgt.x /= wide; tgt.y /= q; tgt.z /= wide; d.copy(tgt).sub(oc).applyQuaternion(qsci).sub(a.off);
      const lift = clamp(-st * a.s, -1, 1) * 0.55 + clamp(-dr * a.s, -1, 1) * 0.75; pole.copy(a.pole); pole.y += max(0, lift) * 1.5; pole.x += a.s * max(0, lift) * 0.7; // the outside elbow lifts
      q1.copy(qsci).multiply(qhi).multiply(qw); // turn of a hand that holds the rim, in the chest
      const w = h.w; if (w > 0.001) {
        const x = h.x * a.s, L = a.L * REACH; if (h.h > 0) { const K = this.k; tmp.set(x * (K.r + PAD), h.y * (K.h + PAD), h.z * (K.r + PAD)).applyQuaternion(q3).add(hc).sub(a.off); if (h.h < 1) { X.set(x * L, h.y * L, h.z * L); tmp.lerp(X, 1 - h.h); } } else tmp.set(x * L, h.y * L, h.z * L);
        d.lerp(tmp, w); if (w > 0.02 && w < 0.98) { const c = w * (1 - w); d.x += a.s * c * 0.45; d.z += c * 0.12; } // an arc, not a line through the body
        if (h.h < 0.5) this.clearHead(d, a, 0.13);
        X.set(a.s * 0.75, -0.62, 0.35); if (h.e > 0) { Y.set(h.ex * a.s, h.ey, h.ez); X.lerp(Y, h.e); } pole.lerp(X, w);
      }
      if (this.who.belly) pole.x += a.s * this.who.belly; // elbows go round a big belly
      let D = d.length(); const full = (a.L1 + a.L2) * 0.985, most = (w > 0.3 ? 1.12 : 1.18) * this.reach; let s = 1; if (D > full) { s = min(most, D / full); if (D > full * s) { d.multiplyScalar((full * s) / D); D = full * s; } } // cartoon arms may grow a little
      const L1 = a.L1 * s, L2 = a.L2 * s, low = abs(L1 - L2) + 0.12; if (D < low) { d.multiplyScalar(low / max(D, 1e-4)); D = low; } dir.copy(d).multiplyScalar(1 / D); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-5) pole.set(a.s, 0, 0).addScaledVector(dir, -dir.x * a.s); pole.normalize();
      const ca = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1), sa = sqrt(1 - ca * ca); el.copy(dir).multiplyScalar(L1 * ca).addScaledVector(pole, L1 * sa); nrm.crossVectors(dir, pole).normalize();
      X.copy(el).multiplyScalar(1 / L1); basis(qu, X, nrm).multiply(a.iu); Y.copy(d).sub(el).multiplyScalar(1 / L2); basis(qf, Y, nrm).multiply(a.ifo);
      a.arm.quaternion.copy(qu); q2.copy(qu).invert().multiply(qf); a.fore.quaternion.copy(q2); a.fore.position.copy(a.A).multiplyScalar(s); a.h.position.copy(a.D).multiplyScalar(s);
      const c = a.ch * 3; q2.copy(qf).invert(); q1.premultiply(q2); if (w > 0.001) { turn(q2, F[c], F[c + 1], F[c + 2]); q1.slerp(q2, w); } a.h.quaternion.copy(q1);
    }
  }
  // keeps a hand out of the skull
  clearHead(p, a, r) { const K = this.k, x = p.x + a.off.x - hc.x, y = p.y + a.off.y - hc.y, z = p.z + a.off.z - hc.z, ex = K.r + r, ey = K.h + r, l = sqrt((x * x + z * z) / (ex * ex) + (y * y) / (ey * ey)); if (l >= 1 || l < 1e-3) return; const g = 1 / l; p.x += x * (g - 1); p.y += y * (g - 1); p.z += z * (g - 1); }

  // face and loose parts
  finish(T, dt, r, hx, hy, hz, ru, v, turbo, muddled, tuck) {
    const { C, F, S, who, b } = this, f = this.rig.face, L = CH.lid * 3, B = CH.brow * 3, M = CH.mouth * 3, E = CH.eye * 3, I = CH.misc * 3, md = (this.mood = damp(this.mood, 0, 0.05, dt));
    const wild = min(1, F[M + 2] + (muddled ? 0.8 : 0) + (r.muddle || 0) * 0.12);
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 1; this.blinkT = who.late ? 4.2 + (T % 2) : 1.7 + ((T * 3.7 + this.seed) % 2.8) - (T % 1 < 0.2 ? 1.5 : 0); } this.blink = max(0, this.blink - dt / (who.late ? 0.3 : 0.15)); const bl = this.blink > 0 ? sin(PI * this.blink) : 0, act = this.ovl, lid0 = who.lid * (1 - act * 0.7) + clamp(-md, 0, 1) * 0.14 + (turbo ? 0.12 : 0) + this.fast * 0.08;
    f.lidL = clamp(max(lid0 + F[L], bl * (F[L] > -0.2 ? 1 : 0)), 0, 1); f.lidR = clamp(max(lid0 + F[L + 1], bl), 0, 1); const br = who.brow * (1 - act) + md * 0.25 - this.fast * 0.45 - abs(this.dr) * 0.3 - (r.threatN > 0 ? -0.5 : 0); f.browL = clamp(br + F[B], -1, 1); f.browR = clamp(br + F[B + 1], -1, 1);
    const jaw = this.spring(SP.jaw, 0, 300, 15, dt), mo = sat(F[M] + max(0, jaw) * 0.5 + (r.air ? 0.22 : 0) + (turbo ? 0.12 : 0)); f.mouth = mo; f.smile = clamp(who.smile * (1 - min(1, abs(F[M + 1]))) + F[M + 1] + md * 0.35 * (1 - act), -1, 1); f.dizzy = wild; if (b.jaw) turn(b.jaw.quaternion, -clamp(jaw, -0.1, 0.35) * 0.5 + F[CH.jaw * 3], 0, 0);
    // eyes run ahead of the head and come to rest when it arrives
    const wy = this.want.y * (1 - act), ex = clamp(-(wy - S[SP.lookY]) * 1.5 + this.st * 0.35 * (1 - act), -1, 1), ey = clamp((this.want.x - S[SP.lookX]) * 2, -1, 1), er = 1 - exp(-26 * dt); this.eyeX += (clamp(ex + F[E], -1, 1) - this.eyeX) * er; this.eyeY += (clamp(ey + F[E + 1], -1, 1) - this.eyeY) * er; f.lookX = this.eyeX + (wild > 0.5 ? sin(T * 9) * 0.6 : 0); f.lookY = this.eyeY + (wild > 0.5 ? cos(T * 9) * 0.6 : 0);
    // Loose parts follow the head and the seat late. They feel the turning speed of what carries them.
    const id = 1 / max(dt, 1e-3), py = this.b.hips.position.y, vx = clamp((hx - (this.hx0 ?? hx)) * id, -14, 14), vy = clamp((hy - (this.hy0 ?? hy)) * id, -14, 14), vz = clamp((hz - (this.hz0 ?? hz)) * id, -14, 14), vu = clamp((py - (this.py0 ?? py)) * id, -5, 5), au = clamp(vu - (this.vu0 || 0), -3, 3); this.hx0 = hx; this.hy0 = hy; this.hz0 = hz; this.py0 = py; this.vu0 = vu;
    const wind = v * 0.1 + tuck * 0.12, cl = who.crest, cx = this.spring(SP.crX, clamp(wind - vx * 0.05 - vu * 0.09, -0.6, 0.6) * cl, 190, 11, dt), cz = this.spring(SP.crZ, clamp(-vz * 0.05 + vy * 0.02, -0.5, 0.5) * cl, 190, 11, dt), cy = this.spring(SP.crY, clamp(-vy * 0.035, -0.45, 0.45) * cl, 170, 11, dt), jit = ru * 0.02 * cl, CL = CH.crestL * 3, CR = CH.crestR * 3, dn = clamp(-md, 0, 1) * 0.25;
    turn(b.crestL.quaternion, cx + jit + F[CL] + dn, cy + F[CL + 1], cz + F[CL + 2]); turn(b.crestR.quaternion, cx - jit + F[CR] + dn, cy + F[CR + 1], cz - F[CR + 2] * -1);
    const hl = who.hat, ax = this.spring(SP.hatX, clamp(wind * 0.5 - vx * 0.03, -0.3, 0.3) * hl, 230, 12, dt), az = this.spring(SP.hatZ, clamp(-vz * 0.035, -0.3, 0.3) * hl, 230, 12, dt), hk = CH.hat * 3; turn(b.hat.quaternion, ax + F[hk], F[hk + 1] + C[JAW * 3 + 2] + clamp(-vy * 0.02, -0.3, 0.3) * hl, az + F[hk + 2]);
    if (au < -0.9 * dt * 60) this.pop(min(2.2, -au * 0.9)); let hv = this.hv || 0, hp = this.hp || 0; if (hv || hp > 0) { hv -= 14 * dt; hp += hv * dt * hl; if (hp <= 0) { hp = 0; hv = hv < -1.2 ? -hv * 0.32 : 0; } } this.hv = hv; this.hp = hp; b.hat.position.y = this.hatY + (hp + F[I + 2]) * (hl < 0.7 ? 0.35 : 1);
    this.phY += dt * (3 + v * 5 + max(0, md) * 5); const wag = sin(this.phY), tk = CH.tail * 3, side = clamp(this.st * 0.5 + this.dr * 0.4, -1, 1), soft = 0.1 + max(0, md) * 0.2 + (this.menu ? 0.12 : 0); const ax1 = this.spring(SP.t1x, clamp(-vu * 0.12 + 0.1 * v, -0.5, 0.5), 110, 9, dt), ay1 = this.spring(SP.t1y, side * 0.35 + wag * soft, 90, 8, dt), ax2 = this.spring(SP.t2x, ax1 * 1.1, 90, 7, dt), ay2 = this.spring(SP.t2y, ay1 * 1.2, 80, 6.5, dt), ax3 = this.spring(SP.t3x, ax2 * 1.2, 80, 6, dt), ay3 = this.spring(SP.t3y, ay2 * 1.25, 70, 6, dt);
    turn(b.tail1.quaternion, ax1 + F[tk], ay1 + F[tk + 1], -ay1 * 0.5 + F[tk + 2]); turn(b.tail2.quaternion, ax2 + F[tk], ay2 + F[tk + 1], -ay2 * 0.4); turn(b.tail3.quaternion, ax3 + F[tk], ay3 + F[tk + 1], -ay3 * 0.4);
    for (let i = 0; i < 2; i++) { const g = this.leg[i], l = (CH.legL + i) * 3, n = (CH.shinL + i) * 3, o = (CH.footL + i) * 3; turn(g[0].quaternion, clamp(F[l], -0.35, 1.2), F[l + 1], F[l + 2]); turn(g[1].quaternion, clamp(F[n], -0.9, 1.1), F[n + 1], F[n + 2]); turn(g[2].quaternion, F[o], F[o + 1], F[o + 2]); }
    this.wing = sat(F[I + 1]); this.rig.after?.(this, dt);
  }
}
export const clipNames = (id) => Object.keys(book(id));
