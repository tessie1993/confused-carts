// The three giants of the story and everything you see of them: models, masks, warnings on the road,
// the small mask row on the race display and the camera moment before the start.
// The models themselves are in giants.js, in cart units (the group is scaled by r.scale, 1.7 for a boss). Forward is -z.
import * as THREE from 'three';
import { DETAIL } from '../geo.js';
import { PT } from '../fx.js';
import { TAU, clamp, damp, mod } from '../core.js';
import { LANE, laneOf } from '../track.js';
import { coat } from './shape.js';
import { makeGiant, maskLook, maskShapes } from './giants.js';
import { adopt } from './materials.js';
import { BOSSES, MASKS, waveAt, warning } from '../boss.js';

const { sin, cos, abs, min, max, PI } = Math, V3 = THREE.Vector3;
const quality = () => (DETAIL.k >= 1 ? 2 : DETAIL.k >= 0.7 ? 1 : 0);

/* ---------- the five little masks ---------- */
const MOODS = [[0xfffaf0, 'smile'], [0xe0301c, 'cross'], [0x54a860, 'oh'], [0xffc23a, 'wink'], [0x2a2840, 'sad']];
const maskCoat = () => { const m = coat(maskLook(), { q: quality() }); adopt(m); return m; };
// where the five hang, round the back of the giant, facing whoever chases it
const HANG = { daruma: (k) => [(k - 2) * 1.2, 6.75 - abs(k - 2) * 0.45, 0.6], namazu: (k) => [(k - 2) * 1.2, 4.75 - abs(k - 2) * 0.36, 0.6], tengu: (k) => [(k - 2) * 1.25, 6.95 - abs(k - 2) * 0.5, 1.1] };

/* ---------- one giant ---------- */
class Giant {
  constructor(R, masksMat) {
    const r = R.r, id = r.giant, q = quality(); this.id = id; this.r = r; this.R = R; const G = (this.G = makeGiant(id, q)); this.root = G.root; this.yaw = 0; this.hurt = 0; this.s = {};
    // masks ride the cart, not the body, so they face the chaser even when the giant turns round to jeer
    this.masks = maskShapes(q).map((g, k) => { const o = new THREE.Mesh(g, masksMat); o.castShadow = true; o.position.set(...HANG[id](k)); o.userData.home = o.position.clone(); this.root.add(o); return o; });
    // the stand-in's cart is not seen; the giant takes its place
    R.m.tilt.visible = false; R.m.root.add(this.root); if (id === 'tengu') this.copies = G.copies(2).map((t) => t.w);
  }
  knocked(k) { const o = this.masks[k]; if (!o) return; const s = o.userData.home.x >= 0 ? 1 : -1; o.userData.fly = { t: 0, v: new V3(s * (3 + Math.random() * 4), 7 + Math.random() * 3, 5 + Math.random() * 4), w: [6 + Math.random() * 6, s * 9] }; this.hurt = 0.7; }
  update(dt, sim, me, T) {
    const r = this.r, b = r.bs, G = this.G, B = BOSSES[this.id], a = b.act, u = a ? sim.t - a.t0 : 0, warn = a ? clamp(u / B.warn, 0, 1) : 0, hot = a && u >= B.warn;
    const gap = mod(r.d - me.d + sim.L / 2, sim.L) - sim.L / 2, beaten = b.beaten;
    this.hurt = max(0, this.hurt - dt); this.root.scale.setScalar(r.scale);
    // turn round to the chaser when close in front of them and feeling sure of itself
    const show = this.intro || (!beaten && me.d > 0 && gap > 7 && gap < 34 && (a ? true : mod(sim.t + r.i * 3, 11) > 11 - B.wait - 1));
    this.yaw = damp(this.yaw, this.intro ? -0.15 : show && this.id !== 'namazu' ? PI * 0.86 : -r.psi * 0.9, 5, dt); // in the intro the camera is ahead of them
    const s = this.s; s.v = r.v; s.steer = r.steer; s.lost = MASKS - r.masks; s.hurt = min(1, this.hurt / 0.7); s.awake = !beaten && (r.masks <= 1 || !!a); s.beaten = beaten; s.warn = warn; s.hot = !!hot; s.dir = a ? a.dir : 0; s.t = max(0, u - B.warn); s.u = clamp(s.t / B.strike, 0, 1); s.yaw = this.yaw; s.shake = this.hurt > 0 ? sin(T * 38) * 0.16 * this.hurt : 0;
    G.pose(dt, T, s); G.look(dt, T, s);
    // masks bob where they hang, or fly off
    for (let k = 0; k < MASKS; k++) {
      const o = this.masks[k], f = o.userData.fly, h = o.userData.home;
      if (f) { f.t += dt; o.position.addScaledVector(f.v, dt); f.v.y -= 19 * dt; o.rotation.x += f.w[0] * dt; o.rotation.z += f.w[1] * dt; const s = max(0, 1 - max(0, f.t - 0.6) * 2.5); o.scale.setScalar(s); if (s <= 0) { o.visible = false; o.userData.fly = null; } continue; }
      o.visible = k < r.masks && !beaten; if (!o.visible) continue;
      o.position.set(h.x, h.y + sin(T * 3 + k * 1.3) * 0.14, h.z); o.rotation.set(0, this.intro ? PI : 0, sin(T * 2 + k) * 0.12 - h.x * 0.09); o.scale.setScalar(1);
    }
  }
  dispose() { this.G.dispose(); }
}

/* ---------- warnings on the road ---------- */
class Marks {
  constructor(root) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1.2, 0, 0.6, 0, 0, -0.7, 0, 0, 0.1, 1.2, 0, 0.6, 0, 0, 0.1, 0, 0, -0.7], 3)); // a chevron pointing to -z
    this.mat = new THREE.MeshBasicMaterial({ color: 0xff3a1c, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, fog: false });
    this.m = new THREE.InstancedMesh(g, this.mat, 96); this.m.frustumCulled = false; this.m.count = 0; root.add(this.m); this.M = new THREE.Matrix4(); this.o = {}; this.y = new V3(); this.x = new V3(); this.z = new V3();
  }
  // arrows across the threatened part of the road, pointing the way the blow goes (dir 1 right, -1 left)
  put(track, s, x, dir, size) {
    if (this.m.count >= 96 || !track.f.floor[track.idx(s)]) return; const o = track.at(s, x, 0.22 + track.val('ramp', s, x), this.o);
    this.x.set(o.tx, o.ty, o.tz).multiplyScalar(dir * size); this.y.set(o.ux, o.uy, o.uz).multiplyScalar(size); this.z.set(o.rx, o.ry, o.rz).multiplyScalar(-dir * size);
    this.M.makeBasis(this.x, this.y, this.z).setPosition(o.x, o.y, o.z); this.m.setMatrixAt(this.m.count++, this.M);
  }
  done() { this.m.instanceMatrix.needsUpdate = true; this.m.updateMatrixWorld(true); }
}

/* ---------- the rolling wave ---------- */
const PROFILE = [[2.6, 0.02, 0], [1.5, 0.35, 0], [0.5, 1.15, 0], [-0.25, 1.75, 0.2], [-1.0, 1.72, 1], [-1.35, 1.15, 1], [-0.75, 0.95, 0.6], [-0.35, 0.45, 0], [-0.55, 0.02, 0]];
class Wave {
  constructor(root) {
    const NX = 28, NP = PROFILE.length, pos = new Float32Array((NX + 1) * NP * 3), col = new Float32Array((NX + 1) * NP * 3), I = [], c = new THREE.Color(), deep = new THREE.Color(0x1d6f9c), light = new THREE.Color(0x52b4cc), foam = new THREE.Color(0xfffaee);
    for (let i = 0; i <= NX; i++) PROFILE.forEach(([, h, f], j) => { c.copy(deep).lerp(light, clamp(h / 1.7, 0, 1)); if (f) c.lerp(foam, f * (i % 3 === 0 ? 0.75 : 1)); col.set([c.r, c.g, c.b], (i * NP + j) * 3); });
    for (let i = 0; i < NX; i++) for (let j = 0; j < NP - 1; j++) { const a = i * NP + j, b = a + NP; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(I);
    this.m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, side: THREE.DoubleSide, emissive: 0x0e3a52, emissiveIntensity: 0.5 })); this.m.frustumCulled = false; this.m.visible = false; root.add(this.m); this.NX = NX; this.o = {};
  }
  // d: where it is, way: 1 rolling forward, -1 back, k: how tall
  set(track, d, lane, way, k, T) {
    this.m.visible = k > 0.01; if (!this.m.visible) return;
    const P = this.g.attributes.position.array, NP = PROFILE.length, w = track.val('w', d) - 0.3;
    for (let i = 0; i <= this.NX; i++) { const x = lane - w + (2 * w * i) / this.NX, end = min(1, min(i, this.NX - i) / 2.5), tall = k * (0.35 + 0.65 * end) * (1 + 0.16 * sin(i * 0.9 + T * 9));
      for (let j = 0; j < NP; j++) { const [z, h] = PROFILE[j], s = d - z * way, o = track.at(s, x, h * tall + 0.05 + track.val('ramp', s, x), this.o); P.set([o.x, o.y, o.z], (i * NP + j) * 3); } }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
  dispose() { this.g.dispose(); this.m.material.dispose(); }
}

/* ---------- on the race display ---------- */
const CSS = `@media (orientation:landscape){.hud:has(.boss-hud) ~ .toasts{top:40px}}
.boss-hud{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);translate:-50% 0;display:flex;gap:6px;white-space:nowrap;pointer-events:none;font:700 11px/1 Kaisei,serif;color:#fff1c9}
.boss-hud div{display:flex;align-items:center;gap:1px;background:linear-gradient(180deg,rgba(255,255,255,.2),transparent 42%),rgba(38,28,82,.92);box-shadow:0 0 0 1.5px #f0bb55,0 0 0 2.5px #7d3a0c,0 3px 7px rgba(18,8,34,.45);border-radius:9px;padding:2px 6px}.boss-hud b{margin-right:3px;text-shadow:0 1px 1px #141528}.boss-hud svg{width:12px;height:15px;transition:transform .35s cubic-bezier(.3,1.8,.5,1),opacity .35s}.boss-hud svg.gone{transform:translateY(4px) rotate(55deg) scale(.7);opacity:.18}
.hud:has(.h-card.on) .boss-hud{top:calc(env(safe-area-inset-top,0px) + 62 * var(--u))}
.por .hud:has(.boss-hud) .boss-hud{left:auto;right:10px;translate:none;flex-direction:column;align-items:flex-end;top:calc(env(safe-area-inset-top,0px) + 248 * var(--u))}
.por .hud:has(.boss-hud) .h-warns .wn.front{top:calc(env(safe-area-inset-top,0px) + 330 * var(--u))}
.boss-card{position:absolute;left:0;right:0;bottom:12%;text-align:center;pointer-events:none;font:800 34px/1.15 Kaisei,serif;color:#fff1c9;text-shadow:0 3px 0 #141528,2px 2px 0 #141528,-2px 2px 0 #141528,2px -2px 0 #141528,-2px -2px 0 #141528}.boss-card small{display:block;font-size:17px;color:#ffba32}`;
const face = (i) => { const [c, mood] = MOODS[i], ink = i === 4 || i === 1 ? '#fff' : '#141528', m = mood === 'oh' ? '<circle cx="10" cy="17" r="2.4" fill="none"/>' : `<path fill="none" d="M6 ${mood === 'sad' || mood === 'cross' ? 18 : 16}q4 ${mood === 'sad' || mood === 'cross' ? -4 : 4} 8 0"/>`;
  return `<svg viewBox="0 0 20 24"><ellipse cx="10" cy="12" rx="9" ry="11" fill="#${c.toString(16).padStart(6, '0')}" stroke="#ffba32" stroke-width="1.600"/><g stroke="${ink}" stroke-width="1.700" stroke-linecap="round"><path d="M6 ${mood === 'cross' ? 8 : 10}l3 ${mood === 'cross' ? 2 : 0}M14 ${mood === 'cross' ? 8 : 10}l-3 ${mood === 'cross' ? 2 : 0}"/>${m}</g></svg>`; };
const TITLE = { daruma: ['Dai 達磨', 'Has never fallen. Says Dai.'], namazu: ['Namazu 大鯰', 'Five more minutes.'], tengu: ['Kuro 天狗', 'Taught everybody to drive. Says Kuro.'] };

/* ---------- the whole show ---------- */
class Show {
  constructor(game) {
    const { sim, stage } = game; this.game = game; this.sim = sim; this.stage = stage; this.T = 0;
    this.masks = maskCoat(); this.giants = sim.bosses.map((r) => new Giant(stage.racers[r.i], this.masks));
    this.root = new THREE.Group(); stage.root.add(this.root); this.marks = new Marks(this.root); this.wave = new Wave(this.root);
    for (const g of this.giants) for (const c of g.copies || []) this.root.add(c);
    this.o = {}; this.m4 = new THREE.Matrix4(); this.v = [new V3(), new V3(), new V3()]; this.cursor = 0;
    this.hud = this.card = null;
    const host = typeof document !== 'undefined' && game.ui.hudEl;
    if (host) {
      if (!document.getElementById('boss-css')) { const s = document.createElement('style'); s.id = 'boss-css'; s.textContent = CSS; document.head.append(s); }
      this.hud = document.createElement('div'); this.hud.className = 'boss-hud'; this.hud.innerHTML = sim.bosses.map((b) => `<div><b>${BOSSES[b.giant].name}</b>${[0, 1, 2, 3, 4].map(face).join('')}</div>`).join(''); host.append(this.hud); this.shown = sim.bosses.map(() => -1);
      this.card = document.createElement('div'); this.card.className = 'boss-card'; host.parentNode.append(this.card);
    }
  }
  // the camera moment: down on the grid, looking up at them
  intro(dt) {
    const g = this.game, tr = g.track, cam = g.camera, left = g.intro - 3.2, k = clamp(1 - left / INTRO, 0, 1), list = this.sim.bosses, n = list.length;
    const i = min(n - 1, Math.floor(k * n)), f = n > 1 ? (k * n) % 1 : k, b = list[i], lane = b.x, e = f * f * (3 - 2 * f);
    const a = tr.at(b.d + 19 - e * 4, lane + 6.5 - e * 8, 3.2 + e * 1.4, this.o); cam.position.set(a.x, a.y, a.z); const t = tr.at(b.d, lane, 4.6 + e * 0.6, this.o); cam.up.set(0, 1, 0); cam.lookAt(t.x, t.y, t.z); if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
    if (this.card && this.named !== i) { this.named = i; const [name, line] = TITLE[b.giant]; this.card.innerHTML = `${name}<small>${line}</small>`; this.card.style.display = ''; g.audio.event({ type: 'bossattack' }, true); }
    for (const q of this.giants) q.intro = true;
    this.update(dt, this.game.me);
  }
  events(evs, me) {
    for (const e of evs) {
      const g = e.r && this.giants.find((q) => q.r === e.r);
      if (e.type === 'mask' && g) { g.knocked(e.n); this.puff(g.R, 14); }
      else if (e.type === 'bossbeat' && g) this.puff(g.R, 24);
      else if (e.type === 'bosspop' && g) { const c = g.copies?.[e.k]; if (c) { const p = c.userData.at; if (p) this.stage.fx.burst(PT.paper, p.x, p.y + 3, p.z, 26, 12, { c: [0xfff6dc, 0xffc9a0, 0xbfd0ff], s: 0.8, life: 0.9, g: 14, w: 9 }); } }
      else if (e.type === 'bossattack' && g) { this.puff(g.R, 8); if (e.kind === 'tengu') for (const c of g.copies) c.userData.fresh = true; }
    }
  }
  puff(R, n) { const p = R.pos; if (!p) return; for (let i = 0; i < n; i++) this.stage.fx.add(PT.puff, p.x + (Math.random() - 0.5) * 6, p.y + 1 + Math.random() * 5, p.z + (Math.random() - 0.5) * 6, { vy: 3 + Math.random() * 4, c: 0xfff1c9, s: 1.6, grow: 3, life: 0.6 }); }
  update(dt, me) {
    const sim = this.sim, stage = this.stage, track = stage.track; this.T += dt; const T = this.T;
    if (this.card && this.game.intro <= 3.2 && this.card.style.display !== 'none') { this.card.style.display = 'none'; for (const q of this.giants) q.intro = false; }
    this.marks.m.count = 0; let wave = null;
    this.giants.forEach((g, n) => {
      const r = g.r, R = g.R, a = r.bs.act, B = BOSSES[g.id], u = a ? sim.t - a.t0 : 0, lane = laneOf(r.x) * LANE;
      g.update(dt, sim, me, T);
      if (this.hud && this.shown[n] !== r.masks) { this.shown[n] = r.masks; [...this.hud.children[n].querySelectorAll('svg')].forEach((s, k) => s.classList.toggle('gone', k >= r.masks)); }
      if (!R.m.root.visible) { for (const c of g.copies || []) c.visible = false; return; }
      const blink = 0.55 + 0.45 * sin(T * 16);
      if (a && g.id === 'daruma' && u < B.warn + B.strike) { this.marks.mat.opacity = u < B.warn ? blink : 1; for (let ds = -6; ds <= 6; ds += 4) for (let q = 0; q < 4; q++) { const x = a.x + a.dir * (0.5 + q * 3.1 + ((T * 5) % 1.5)); if (abs(x) < track.val('w', r.d) - 0.8) this.marks.put(track, r.d + ds, lane + x, a.dir, 1.15); } }
      if (a && g.id === 'tengu' && u < B.warn + B.strike) { const w = track.val('w', r.d) - 1.4; this.marks.mat.opacity = u < B.warn ? blink : 1; for (let ds = -30; ds <= 8; ds += 6.5) for (let q = 0; q < 3; q++) { const x = a.dir * (0.5 + q * 3.6) + a.dir * (2.2 - ((T * 7 + q) % 2.2)); if (abs(x) < w) this.marks.put(track, r.d + ds, lane + x, -a.dir, 1.2); } // streaks of wind, over the road
        if (u > B.warn * 0.5) for (let i = 0; i < 3; i++) if (Math.random() < dt * 40) { const o = track.at(r.d - 30 + Math.random() * 36, lane + a.dir * (w - Math.random() * 2), 0.6 + Math.random() * 3, this.o), v = (u < B.warn ? 12 : 42) * -a.dir; stage.fx.add(Math.random() < 0.5 ? PT.streak : PT.petal, o.x, o.y, o.z, { vx: o.rx * v, vy: o.ry * v, vz: o.rz * v, c: 0xfff6dc, s: 1.1, life: 0.45, drag: 0.3 }); } }
      if (g.id === 'namazu') {
        const w = waveAt(sim, r); if (w != null) wave = { d: w, lane, way: a.vw >= 0 ? -a.dir || 1 : -1, k: clamp((u - B.warn) * 5, 0, 1) };
        if (a && u < B.warn) { for (let q = 0; q < 2; q++) if (Math.random() < dt * 30 && R.pos) stage.fx.add(PT.ring, R.pos.x, R.pos.y + 0.3, R.pos.z, { c: 0xbfe4ff, s: 3, grow: 26, life: 0.4 }); }
        // he swims: a little water wherever he goes
        if (R.pos && !r.bs.beaten && Math.random() < dt * 26) stage.fx.add(PT.drop, R.pos.x + R.rt[0] * (Math.random() - 0.5) * 6, R.pos.y + 0.4, R.pos.z + R.rt[2] * (Math.random() - 0.5) * 6, { vy: 3 + Math.random() * 4, g: 16, c: 0x9fd8ee, s: 0.9, life: 0.5, vx: R.fw[0] * r.v * 0.7, vz: R.fw[2] * r.v * 0.7 });
        if (r.bs.beaten && R.pos && Math.random() < dt * 3) stage.fx.add(PT.puff, R.pos.x, R.pos.y + 6, R.pos.z, { vy: 2.5, c: 0xfff6dc, s: 1.2, grow: 1.5, life: 1.2 });
      }
      if (g.copies?.some((c) => c.visible)) g.G.mirrorTwins();
      if (g.copies) g.copies.forEach((c, k) => {
        const q = r.bs.copies?.[k], beaten = r.bs.beaten; c.visible = (!!q?.on || beaten);
        if (!c.visible) return;
        const x = beaten ? r.x + (k ? 6 : -6) : r.x + q.dx, d = R.rd - (beaten ? -1 : 0), o = track.at(d, x, track.val('ramp', d, x), this.o);
        this.m4.makeBasis(this.v[0].set(o.rx, o.ry, o.rz), this.v[1].set(o.ux, o.uy, o.uz), this.v[2].set(-o.tx, -o.ty, -o.tz)).setPosition(o.x, o.y, o.z); this.m4.decompose(c.position, c.quaternion, c.scale); c.scale.setScalar(r.scale);
        const body = c.children[0]; body.scale.z = 0.07; body.rotation.y = g.yaw > 1.5 ? g.yaw + sin(T * 3 + k * 2) * 0.3 : sin(T * 3 + k * 2) * 0.5; body.rotation.z = sin(T * 5 + k) * 0.09 + (beaten ? (k ? -0.6 : 0.6) : 0); body.position.y = g.G.body.position.y + sin(T * 3.4 + k * 3) * 0.2;
        (c.userData.at ||= new V3()).set(o.x, o.y, o.z); c.updateMatrixWorld(true);
      });
    });
    this.marks.done(); if (wave) this.wave.set(track, wave.d, wave.lane, wave.way, wave.k, T); else this.wave.m.visible = false;
    if (wave && Math.random() < dt * 30) { const w = track.val('w', wave.d), o = track.at(wave.d, wave.lane + (Math.random() * 2 - 1) * w, 1.9, this.o); stage.fx.add(PT.drop, o.x, o.y, o.z, { vy: 4 + Math.random() * 4, g: 18, c: 0xfffaee, s: 1, life: 0.5 }); }
    this.wave.m.updateMatrixWorld(true);
  }
  /** Words for the race display, or null. */
  text(e) { return e.type === 'bossattack' ? warning(e, this.sim.track.mirror) : null; }
  dispose() { for (const g of this.giants) g.dispose(); this.wave.dispose(); this.marks.mat.dispose(); this.marks.m.geometry.dispose(); this.masks.dispose(); this.root.parent?.remove(this.root); this.hud?.remove(); this.card?.remove(); }
}
export const INTRO = 2.2;
export const bossShow = (game) => (game.sim.bosses ? new Show(game) : null);
