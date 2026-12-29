// Headless online players for the net tests. Uses a temp copy of src/ with server/sim-patch.md applied.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '..');
export const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carts-net-'));
fs.mkdirSync(`${tmp}/src`); fs.mkdirSync(`${tmp}/server`); for (const f of ['logic', 'roadtable']) fs.copyFileSync(`${root}/server/${f}.js`, `${tmp}/server/${f}.js`);
for (const f of ['core', 'roster', 'ai', 'bump', 'boss', 'ring', 'twists', 'conquer', 'sim', 'skills', 'skills2', 'track', 'roadkit', 'net', 'net-room', 'netplay']) if (fs.existsSync(`${root}/src/${f}.js`)) fs.copyFileSync(`${root}/src/${f}.js`, `${tmp}/src/${f}.js`);
fs.cpSync(`${root}/src/roads`, `${tmp}/src/roads`, { recursive: true });
fs.copyFileSync(`${tmp}/src/sim.js`, `${tmp}/src/sim-orig.js`); fs.writeFileSync(`${tmp}/package.json`, '{"type":"module"}');
execFileSync('node', [`${root}/server/apply-patch.mjs`, `${tmp}/src/sim.js`]);
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
export const { Net } = await import(`${tmp}/src/net.js`), { NetRace } = await import(`${tmp}/src/netplay.js`), { Sim, DT } = await import(`${tmp}/src/sim.js`), { Sim: SimOrig } = await import(`${tmp}/src/sim-orig.js`);
export const CQ = await import(`${tmp}/src/conquer.js`);
export const { Track } = await import(`${tmp}/src/track.js`), { aiThink } = await import(`${tmp}/src/ai.js`), { ROSTER } = await import(`${tmp}/src/roster.js`);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(fn, ms, what) { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timeout: ' + what); await sleep(20); } }

export class Bot { // a person at 60 fps whose thumbs are the AI
  constructor(url, name, { fps = 60, load = 100, net, mine } = {}) {
    this.mine = mine;
    this.net = net || new Net(url); this.net.name = name; this.name = name; this.ev = {}; this.err = []; this.fps = fps;
    this.net.on('error', (e) => this.err.push(e.message)); this.net.on('closed', () => { this.closed = true; });
    this.net.on('start', (s) => setTimeout(() => this.begin(s), load));
  }
  begin(s) {
    const c = s.settings, sim = new Sim({ track: new Track(c.track, c.mirror), mode: c.mode, laps: c.laps, seed: s.seed, level: c.level, racers: (this.race = new NetRace(this.net, s)).racers({ assist: 0.6, ...this.mine }) });
    this.sim = sim; this.race.attach(sim); this.res = null; this.me = sim.r.find((r) => r.kind === 'human'); clearInterval(this.loop);
    this.loop = setInterval(() => this.frame(), 1000 / this.fps);
  }
  frame() {
    if (this.asleep) return; const sim = this.sim;
    for (let n = this.race.steps(); n > 0; n--) {
      this.race.beforeStep(); if (this.me.kind === 'human' && !this.me.finished) aiThink(sim, this.me, DT);
      sim.step(); this.race.afterStep(); this.after?.(sim);
      for (const e of sim.events) { const k = e.type; (this.log ||= []).push(sim.t.toFixed(2) + k + (e.r?.i ?? '')); if (this.log.length > 14) this.log.shift(); this.ev[k] = (this.ev[k] || 0) + 1; } sim.events.length = 0; if (sim.r.every((r) => isFinite(r.d + r.x + r.h + r.v))) this.good = sim.r.map((r) => { const o = {}; for (const k in r) if (typeof r[k] === 'number' && r[k]) o[k] = +r[k].toFixed(2); return o; });
      for (const r of sim.r) if (!isFinite(r.d + r.x + r.h + r.v)) throw new Error(`NaN cart ${r.i} ${r.char.id} at ${this.name} t ${sim.t.toFixed(2)} local ${r.local}: ${Object.keys(r).filter((k) => typeof r[k] === 'number' && !isFinite(r[k]))} | ${JSON.stringify(this.good?.[r.i])} | ${this.log.join(' ')}`);
    }
    if (this.race.final && !this.res) this.res = this.race.results();
  }
  stop() { clearInterval(this.loop); this.net.leave(); }
}
// Compares where viewers see a cart with where its driver has it, at the same race time.
export class Watch {
  constructor(bots) { this.b = bots; this.long = []; this.lat = []; this.thrown = []; /* thrown: across, for a cart being knocked about, which is drawn late */ this.skew = []; this.t = setInterval(() => this.look(), 50); }
  look() {
    const live = this.b.filter((b) => b.sim && !b.asleep && !b.closed && !b.gone && b.sim.phase === 'race' && b.sim.t > 1); if (live.length < 2) return;
    for (const o of live) for (const v of live) if (o !== v) {
      this.skew.push(Math.abs(o.sim.t - v.sim.t) * 1000);
      for (const a of o.sim.r) { const z = v.sim.r[a.i]; if (!a.local || z.local || a.out || a.fall > 0 || !z.net) continue;
        this.long.push(Math.abs(z.d - a.d - a.v * (v.sim.t - o.sim.t))); (a.wob > 0 || a.shove > 0 || z.wob > 0 ? this.thrown : this.lat).push(Math.abs(z.x - a.x)); }
    }
  }
  stop() { clearInterval(this.t); const q = (a) => { a.sort((x, y) => x - y); const g = (p) => +(a[Math.floor((a.length - 1) * p)] || 0).toFixed(2); return { p50: g(0.5), p95: g(0.95), p99: g(0.99), max: g(1) }; }; return { n: this.long.length, along: q(this.long), across: q(this.lat), thrown: q(this.thrown), clockMs: q(this.skew) }; }
}
export const table = (res) => res.map((r) => `${r.place}.${r.char}${r.kind === 'ai' ? '*' : ''} ${r.time.toFixed(3)}${r.est ? '~' : ''}${r.coins ? ' c' + r.coins : ''}${r.out ? ' out' : ''}`).join('  ');
export const key = (res) => res.map((r) => [r.i, r.place, Math.round(r.time * 1000), r.coins, r.est].join()).join('|');
export let fails = 0;
export function ok(v, what) { if (!v) fails++; console.log((v ? '  ok   ' : '  FAIL ') + what); return v; }
