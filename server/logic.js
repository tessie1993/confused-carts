// Confused Carts online rules. Shared by the Cloudflare Worker (worker.js) and the local Node server (dev.mjs).
// No platform calls in here: the adapters hand in small callbacks.
import { ROADS, PRINTS } from './roadtable.js';

export const LENGTHS = Object.fromEntries(Object.entries(ROADS).map(([id, r]) => [id, r[0]])); // metres
export const CHARS = ['crane', 'fox', 'koi', 'dragon', 'beetle', 'tanuki', 'daruma', 'kappa', 'cat', 'rabbit', 'kasa', 'tengu']; // the last six are earned
export { PRINTS };
export const ROOM_MODES = ['race', 'knockout', 'confusion', 'coins', 'ring', 'conquer'];
export const BOARD_MODES = ['race', 'trial', 'knockout', 'confusion', 'coins'];
export const MAX = 6, GRACE = 10000, SILENT = 3000, LOAD_MS = 12000, TOP = 50, PEAK = 92, BOARD_LAPS = 3;
const COUNTDOWN = 4000, RACE_CAP = 10 * 60000;
export const NET_V = 5; // page and server must speak the same version; goes up when messages change
export const OLD_PAGE = 'A newer version of the game is out. Reload the page to play online.';
// Who is believed about a race event: the driver of the cart it names; the host also finishes, knocks out, swaps, drops the parcel and runs the fork.
export const may = (letter, mine, host) => typeof letter === 'string' && letter.length === 1 && ((host && 'FOWDT'.includes(letter)) || (mine && !'OWDT'.includes(letter)));

/* ---------- names ---------- */
const BAD = /f+u+c+k|s+h+i+t+|(?<!s)c+u+n+t|n+i+g+(e+r|a)|f+a+g+(o+t|$)|b+i+t+c+h|w+h+o+r+e|r+a+p+(e|i+s)|n+a+z+i|h+i+t+l+e+r|p+e+n+i+s|v+a+g+i+n+a|r+e+t+a+r+d|p+o+r+n|a+s+s+h+o+l+e|k+i+k+e(?!r)|t+r+a+n+n+y/;
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
// Returns a tidy name, or null when it cannot be shown to others.
export function cleanName(s) {
  if (typeof s !== 'string') return null;
  s = s.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (![...s].length || [...s].length > 14 || !/^[\p{L}\p{N}\p{M} ._'!-]+$/u.test(s) || !/[\p{L}\p{N}]/u.test(s) || /\p{M}{3}/u.test(s)) return null;
  const flat = s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[0134578@$!]/g, (c) => LEET[c] ?? '').replace(/[ ._'-]/g, '');
  return BAD.test(flat) ? null : s;
}
const pick = (v, list, d) => (list.includes(v) ? v : d);
const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : d);
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0];
export const newCode = () => { const A = 'BCDFGHJKMNPQRSTVWXZ'; let s = ''; for (let i = 0; i < 4; i++) s += A[rnd() % A.length]; return s; }; // no vowels, so no words; no I L O
export const goodCode = (c) => /^[BCDFGHJKMNPQRSTVWXZ]{4}$/.test(c || '');
export function cleanSettings(o, was = {}) {
  o = o && typeof o === 'object' ? o : {};
  const mode = pick(o.mode, ROOM_MODES, was.mode || 'race'), roads = Object.keys(LENGTHS).filter((t) => t !== 'ring');
  return {
    track: mode === 'ring' ? 'ring' : pick(o.track, roads, pick(was.track, roads, 'eight')), print: pick(o.print, PRINTS, was.print || 'sunset'), mode,
    mirror: o.mirror == null ? !!was.mirror : !!o.mirror, laps: Math.round(num(o.laps, 1, 5, was.laps || 3)), level: num(o.level, 0, 1, was.level ?? 0.6), fill: o.fill == null ? was.fill !== false : !!o.fill,
  };
}

// fin[i] = [ms, coins], out[i] = [place, ms], est[i] = [i, ms, coins] -> rows [cart, ms, coins, estimated, place]
export function finalRows(n, mode, fin, out, est) {
  const rows = Array.from({ length: n }, (_, i) => out[i] && !fin[i] ? [i, out[i][1], num(est[i]?.[2], 0, 9999, 0), 0, 0, out[i][0]] : fin[i] ? [i, ...fin[i], 0, 0, 0] : [i, num(est[i]?.[1], 0, 1e7, 9e6), num(est[i]?.[2], 0, 9999, 0), 1, 0, 0]);
  rows.sort((a, b) => (mode === 'coins' || mode === 'ring' || mode === 'conquer' ? b[2] - a[2] : 0) || (mode === 'ring' ? b[1] - a[1] : 0) || a[5] - b[5] || a[3] - b[3] || a[1] - b[1] || a[0] - b[0]);
  return rows.map((r, i) => [r[0], r[1], r[2], r[3], i + 1]);
}
// Shuffled grid: people = [{ id, name, char }], then AI carts nobody picked.
export function makeGrid(people, set) {
  const g = people.map((p) => ({ id: p.id, name: p.name, char: p.char, skill: 0.6 }));
  if (set.fill) { const free = CHARS.filter((c) => !g.some((q) => q.char === c)).flatMap((c) => Array(CHARS.indexOf(c) < MAX ? 3 : 2).fill(c)), take = (c) => { for (let k = free.length - 1; k >= 0; k--) if (free[k] === c) free.splice(k, 1); return c; }; for (let j = 0; g.length < MAX; j++) g.push({ id: -1, name: '', char: free.length ? take(free[rnd() % free.length]) : CHARS[j % MAX], skill: Math.round(num(set.level + (j - 2) * 0.07, 0.1, 1, 0.6) * 100) / 100 }); }
  for (let i = g.length - 1; i > 0; i--) { const j = rnd() % (i + 1); [g[i], g[j]] = [g[j], g[i]]; }
  return g;
}
export const newSeed = () => 1 + (rnd() % 999999);

/* ---------- one room ----------
 env = { now(), send(slot, text), close(slot, code), save(state|null), wake(ms|0), hub(info) }            */
export class Room {
  constructor(env, saved) {
    this.env = env; this.bucket = {}; this.info = '';
    this.S = saved || null;
    if (this.S?.race) { this.S.race.log = []; this.S.race.lost = true; for (const p of this.S.p) p.seen = env.now(); }
  }
  save() { const S = this.S; this.env.save(S && { ...S, race: S.race && { ...S.race, log: [] } }); }
  all(m, not = -1) { const s = JSON.stringify(m); for (const p of this.S.p) if (p.on && p.slot !== not) this.env.send(p.slot, s); }
  racers(m, not = -1) { const s = typeof m === 'string' ? m : JSON.stringify(m); for (const p of this.S.p) if (p.on && p.race && p.slot !== not) this.env.send(p.slot, s); }
  get(slot) { return this.S && this.S.p.find((p) => p.slot === slot); }

  // q = { code, tok, name, char, make: ''|'c'|'q', v: the page's NET_V, 0 from a page that sends none }. Gives { slot } or { err }.
  join(q) {
    const now = this.env.now(); this.tick();
    if (!/^[\w-]{12,40}$/.test(q.tok || '')) return { err: 'Bad request' };
    if (q.v !== undefined && !(+q.v >= NET_V)) return { err: OLD_PAGE };
    let p = this.S?.p.find((a) => a.tok === q.tok);
    if (!p) {
      if (!this.S) {
        if (!q.make) return { err: 'No room with that code' };
        this.S = { code: q.code, pub: q.make === 'q', phase: 'lobby', host: 0, set: cleanSettings({}), p: [], auto: 0, race: null, last: null };
      } else if (q.make === 'c') return { err: 'Try again' };
      if (this.S.p.length >= MAX) { this.info = ''; this.tell(); return { err: 'That room is full' }; }
      let slot = 0; while (this.get(slot)) slot++;
      p = { slot, tok: q.tok, name: cleanName(q.name) || 'Racer ' + (slot + 1), char: pick(q.char, CHARS, 'crane'), ready: false, race: false, q: 0 };
      this.S.p.push(p); this.S.p.sort((a, b) => a.slot - b.slot);
    }
    p.on = true; p.off = 0; p.seen = now;
    if (!this.get(this.S.host)?.on) this.S.host = p.slot;
    return { slot: p.slot };
  }
  // Called once the socket can be written to. rid/idx: the race the client still has running and how much of it it has seen.
  joined(slot, rid, idx) {
    const p = this.get(slot), S = this.S, R = S.race, tell = (m) => this.env.send(slot, JSON.stringify(m)), now = this.env.now();
    tell(['hi', slot, now]);
    if (p.race && R) {
      const same = +rid === R.seed;
      if (same) tell(['resume', R.lost ? -1 : p.q]); else { p.q = 0; tell(['start', this.startMsg()]); }
      if (R.at) tell(['go', R.at]);
      this.own(true);
      const from = same ? Math.max(0, +idx || 0) : 0;
      if (R.log.length > from) tell(['log', R.log.slice(from), R.log.length]);
    } else if (p.race === false && S.last && +rid === S.last.seed) tell(['final', S.last.rows]);
    this.changed();
  }
  drop(slot) {
    const p = this.get(slot); if (!p || !p.on) return;
    p.on = false; p.off = this.env.now(); p.ready = false;
    this.own(); this.changed();
  }
  leave(slot) {
    const S = this.S; if (!S) return;
    S.p = S.p.filter((p) => p.slot !== slot); delete this.bucket[slot];
    this.own(); this.changed();
  }
  // The lobby or the set of players changed.
  changed() {
    const S = this.S, now = this.env.now(); if (!S) return;
    if (S.race && !S.p.some((p) => p.race)) { S.race = null; S.phase = 'lobby'; } // every racer has gone: whoever waited may start
    if (!S.p.length) { S.gone = true; this.tell(); this.S = null; this.info = ''; this.env.save(null); this.env.wake(0); return; }
    if (S.phase !== 'race' && !this.get(S.host)?.on) S.host = (S.p.find((p) => p.on) || S.p[0]).slot;
    if (S.pub && S.phase === 'lobby') {
      const on = S.p.filter((p) => p.on);
      if (on.length < 2) S.auto = 0;
      else { if (!S.auto) S.auto = now + 15000; if (on.every((p) => p.ready)) S.auto = Math.min(S.auto, now + 2500); }
    } else S.auto = 0;
    this.all(['room', { code: S.code, pub: S.pub, host: S.host, phase: S.phase, auto: S.auto ? S.auto - now : 0, set: S.set, p: S.p.map((p) => [p.slot, p.name, p.char, p.ready ? 1 : 0, p.on ? 1 : 0, p.race ? 1 : 0]) }]);
    this.tell(); this.save(); this.plan();
  }
  tell() {
    const S = this.S, i = { code: S.code, pub: S.pub ? 1 : 0, n: S.gone ? 0 : S.p.length, open: !S.gone && S.phase === 'lobby' && S.p.length < MAX ? 1 : 0 }, k = JSON.stringify(i);
    if (k !== this.info) { this.info = k; this.env.hub(i); }
  }
  // Ask to be woken for the next deadline.
  plan() {
    const S = this.S, R = S?.race; if (!S) return;
    const a = S.p.filter((p) => !p.on).map((p) => p.off + GRACE);
    if (S.auto) a.push(S.auto);
    if (R) a.push(R.finAt || (R.at ? R.at + RACE_CAP : R.t0 + LOAD_MS));
    this.env.wake(a.length ? Math.min(...a) : 0);
  }
  tick() {
    const S = this.S, now = this.env.now(); if (!S) return;
    const gone = S.p.filter((p) => !p.on && now - p.off >= GRACE);
    if (gone.length) { S.p = S.p.filter((p) => !gone.includes(p)); this.own(); this.changed(); if (!this.S) return; }
    if (S.auto && now >= S.auto) this.start();
    const R = S.race; if (!R) return;
    if (!R.at && now - R.t0 >= LOAD_MS) this.go();
    if (R.finAt && now >= R.finAt) this.final();
    else if (R.at && now > R.at + RACE_CAP) this.final();
  }

  start() {
    const S = this.S, now = this.env.now(), on = S.p.filter((p) => p.on);
    S.auto = 0; if (S.phase !== 'lobby' || !on.length) return;
    const g = makeGrid(on.map((p) => ({ id: p.slot, name: p.name, char: p.char })), S.set);
    for (const p of S.p) { p.race = p.on; p.ready = false; p.loaded = false; p.q = 0; p.seen = now; }
    S.race = { seed: newSeed(), t0: now, at: 0, grid: g, own: [], fin: {}, out: {}, log: [], est: null, finAt: 0, chk: 0 };
    S.last = null; S.phase = 'race';
    this.racers(['start', this.startMsg()]); this.own(true); this.changed();
  }
  startMsg() { const S = this.S; return { seed: S.race.seed, grid: S.race.grid, set: S.set, wait: LOAD_MS }; }
  go() { const R = this.S.race; R.at = this.env.now() + 600; this.racers(['go', R.at]); this.save(); this.plan(); }

  // Who simulates which cart: every person their own, the host all the others.
  fresh(p) { const R = this.S.race, now = this.env.now(); return !!p && p.on && p.race && (!R.at || now < R.at + COUNTDOWN || now - p.seen < SILENT); }
  own(force) {
    const S = this.S, R = S?.race; if (!R) return;
    if (!this.fresh(this.get(S.host))) { const h = S.p.find((p) => this.fresh(p)); if (h) S.host = h.slot; else if (!this.get(S.host)?.race) { const q = S.p.find((p) => p.race); if (q) S.host = q.slot; } }
    const o = R.grid.map((g) => (g.id >= 0 && this.fresh(this.get(g.id)) ? g.id : S.host)), k = o.join() + '/' + S.host;
    if (force || k !== R.k) { const moved = R.k && k !== R.k; R.own = o; R.k = k; this.racers(['own', o, S.host]); if (moved) this.save(); }
  }

  message(slot, text) {
    const now = this.env.now(), p = this.get(slot);
    if (!p || typeof text !== 'string' || text.length > 16000) return;
    const b = this.bucket[slot] || (this.bucket[slot] = { n: 90, t: now }); b.n = Math.min(90, b.n + (now - b.t) * 0.04); b.t = now;
    if (b.n < 1) return; b.n--;
    let m; try { m = JSON.parse(text); } catch { return; }
    if (!Array.isArray(m)) return;
    const S = this.S, R = S.race, host = slot === S.host, was = now - p.seen; if (m[0] === 'x') p.seen = now; // pings do not count: a sleeping tab still sends those
    switch (m[0]) {
      case 'x': this.relay(p, m, was); break;
      case 'ping': this.env.send(slot, JSON.stringify(['pong', m[1], now])); break;
      case 'char': if (CHARS.includes(m[1]) && S.phase === 'lobby') { p.char = m[1]; this.changed(); } break;
      case 'name': { const n = cleanName(m[1]); if (n) { p.name = n; this.changed(); } break; }
      case 'ready': p.ready = !!m[1]; this.changed(); break;
      case 'set': if (host && S.phase === 'lobby') { S.set = cleanSettings(m[1], S.set); this.changed(); } break;
      case 'start': if (host) this.start(); break;
      case 'loaded': if (R && !R.at && p.race) { p.loaded = true; if (S.p.every((q) => !q.on || !q.race || q.loaded)) this.go(); } break;
      case 'fin': if (host && R && !R.est && Array.isArray(m[1])) { R.est = m[1].slice(0, MAX); const miss = R.grid.some((g, i) => g.id >= 0 && R.own[i] === g.id && !R.fin[i] && !R.out[i]); if (miss) { R.finAt = now + 1500; this.plan(); this.save(); } else this.final(); } break;
      case 'bye': this.leave(slot); this.env.close(slot, 1000); break;
    }
    if (this.S) this.tick();
  }
  // ['x', raceMs, carts, events, eventsSentBefore] -> ['x', slot, raceMs, carts, events, logLength]
  relay(p, m, was) {
    const S = this.S, R = S.race, now = this.env.now(); if (!R || !p.race || !R.at) return;
    if (was > SILENT || now - R.chk > 500) { R.chk = now; this.own(); }
    const carts = (Array.isArray(m[2]) ? m[2] : []).filter((c) => Array.isArray(c) && R.own[c[0]] === p.slot && c.every(Number.isFinite)), evs = [];
    let n = +m[4] || 0;
    for (const e of (Array.isArray(m[3]) ? m[3] : []).slice(0, 400)) {
      if (n++ < p.q) continue; // sent twice after a reconnect
      if (!Array.isArray(e) || !Number.isInteger(e[1]) || e[1] < -1 || e[1] >= R.grid.length) continue;
      const i = e[1];
      if (!may(e[0], R.own[i] === p.slot, p.slot === S.host)) continue;
      if (e[0] === 'F') { if (R.fin[i] || R.out[i]) continue; R.fin[i] = [num(e[2], 0, 1e7, 0), num(e[3], 0, 9999, 0)]; this.save(); }
      if (e[0] === 'O') { if (R.out[i]) continue; R.out[i] = [num(e[2], 1, 6, 6), num(e[3], 0, 1e7, 0)]; this.save(); }
      evs.push(e); if (R.log.length < 4000) R.log.push([p.slot, e]);
    }
    p.q = Math.max(p.q, n);
    if (carts.length || evs.length) this.racers(['x', p.slot, +m[1] || 0, carts, evs, R.log.length], p.slot);
    if (R.est && !R.grid.some((g, i) => g.id >= 0 && R.own[i] === g.id && !R.fin[i] && !R.out[i])) this.final();
  }
  // One finishing table for everybody: [cart, ms, coins, estimated, place].
  final() {
    const S = this.S, R = S.race, est = {}; if (!R) return;
    for (const e of R.est || []) if (Array.isArray(e)) est[e[0]] = e;
    const out = finalRows(R.grid.length, S.set.mode, R.fin, R.out, est);
    this.racers(['final', out]); S.last = { seed: R.seed, rows: out }; S.race = null; S.phase = 'lobby';
    for (const p of S.p) p.race = false;
    this.changed();
  }
}

export function boardKey(q) {
  if (!BOARD_MODES.includes(q.mode) || !Object.hasOwn(LENGTHS, q.track)) return null;
  return `${q.mode}/${q.track}/${q.mirror === true || q.mirror === 1 || q.mirror === '1' || q.mirror === 'true' ? 1 : 0}`;
}
// Knockout counts wins, coin rush counts coins, the others the fastest three laps.
export function checkScore(s) {
  if (!s || typeof s !== 'object' || !boardKey(s)) return 'board';
  if (!CHARS.includes(s.char)) return 'char';
  if (!/^[\w-]{12,40}$/.test(s.dev || '')) return 'device';
  if (!cleanName(s.name)) return 'name';
  if (s.laps != null && +s.laps !== BOARD_LAPS) return 'laps';
  const t = typeof s.time === 'number' ? s.time : NaN, c = s.coins ?? 0;
  if (!Number.isFinite(t) || !Number.isInteger(c) || c < 0) return 'numbers';
  if (s.mode === 'coins') return t < 119 || t > 122 || c < 1 || c > Math.floor((PEAK * 121 * 4) / 34) ? 'implausible' : '';
  if (s.mode === 'knockout') return s.place !== 1 ? 'place' : t < 100 || t > 400 ? 'implausible' : '';
  // Total Confusion can swap first and last, which gives distance away for free.
  const min = ROADS[s.track][1] * BOARD_LAPS * (s.mode === 'confusion' ? 0.6 : 1); // a perfect run
  return t < min || t > 1800 ? 'implausible' : '';
}

/* ---------- lobby list + leaderboards. sql(query, ...args) -> rows; same SQLite dialect on both servers ---------- */
export class Hub {
  constructor(sql, now = Date.now) {
    this.sql = sql; this.now = now; this.ips = new Map();
    sql('CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, pub INT, n INT, open INT, ts INT) WITHOUT ROWID');
    sql('CREATE TABLE IF NOT EXISTS scores (board TEXT, dev TEXT, name TEXT, char TEXT, v INT, time INT, coins INT, ts INT, PRIMARY KEY (board, dev, name)) WITHOUT ROWID');
    sql('CREATE INDEX IF NOT EXISTS top ON scores (board, v, ts)');
  }
  // Rate limit. The address stays in memory only and is never stored.
  calm(ip, kind, n) {
    const now = this.now(), k = kind + ip; if (this.ips.size > 5000) this.ips.clear();
    const a = (this.ips.get(k) || []).filter((t) => now - t < 60000); if (a.length >= n) return false;
    a.push(now); this.ips.set(k, a); return true;
  }
  room(i) {
    if (!i.n) this.sql('DELETE FROM rooms WHERE code=?', i.code);
    else this.sql('INSERT INTO rooms VALUES (?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET pub=excluded.pub,n=excluded.n,open=excluded.open,ts=excluded.ts', i.code, i.pub, i.n, i.open, this.now());
  }
  fresh(pub) {
    const now = this.now(); this.sql('DELETE FROM rooms WHERE ts<?', now - 3 * 3600e3);
    let c; do c = newCode(); while (this.sql('SELECT 1 AS a FROM rooms WHERE code=?', c).length);
    this.sql('INSERT INTO rooms VALUES (?,?,?,?,?)', c, pub, 1, pub, now); return c;
  }
  quick() {
    const r = this.sql('SELECT code FROM rooms WHERE pub=1 AND open=1 AND n<? AND ts>? ORDER BY n DESC, ts DESC LIMIT 1', MAX, this.now() - 1800e3)[0];
    return r ? r.code : this.fresh(1);
  }
  async score(s, ip) {
    const bad = checkScore(s); if (bad) return { ok: false, error: bad };
    if (!this.calm(ip, 's', 8)) return { ok: false, error: 'slow down' };
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('carts:' + s.dev)), dev = [...new Uint8Array(h).slice(0, 9)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const board = boardKey(s), name = cleanName(s.name), time = Math.round(s.time * 1000), coins = s.coins ?? 0, now = this.now();
    const old = this.sql('SELECT v, ts FROM scores WHERE board=? AND dev=? AND name=?', board, dev, name)[0];
    if (s.mode === 'knockout' && old && now - old.ts < 60000) return { ok: false, error: 'slow down' };
    const v = s.mode === 'knockout' ? (old ? old.v : 0) - 1 : s.mode === 'coins' ? -coins : time, best = !old || v < old.v; // lower is better
    if (best) {
      this.sql('INSERT INTO scores VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(board,dev,name) DO UPDATE SET char=excluded.char,v=excluded.v,time=excluded.time,coins=excluded.coins,ts=excluded.ts', board, dev, name, s.char, v, time, coins, now);
      // Keep the table small: whatever falls out of the top 50 goes. Knockout wins need longer to grow.
      this.sql('DELETE FROM scores WHERE board=?1 AND (dev,name) IN (SELECT dev,name FROM scores WHERE board=?1 ORDER BY v, ts LIMIT -1 OFFSET ?2)', board, s.mode === 'knockout' ? TOP * 10 : TOP);
    }
    const mine = Math.min(v, old ? old.v : v), rank = this.sql('SELECT COUNT(*) AS n FROM (SELECT 1 FROM scores WHERE board=? AND v<? LIMIT 51)', board, mine)[0].n + 1;
    return { ok: true, best, rank: rank > TOP ? null : rank };
  }
  board(q) {
    const k = boardKey(q); if (!k) return [];
    return this.sql('SELECT name, char, time, coins, v FROM scores WHERE board=? ORDER BY v, ts LIMIT ?', k, TOP).map((r) => ({ name: r.name, char: r.char, time: r.time / 1000, coins: r.coins, ...(q.mode === 'knockout' ? { wins: -r.v } : {}) }));
  }
  // Every HTTP call lands here: { status, body }.
  async http(method, path, q, body, ip) {
    if (path === '/hello') return { status: 200, body: { ok: true, game: 'confused-carts', v: 1 } };
    if (method === 'GET' && path === '/board') return { status: 200, body: this.board(q) };
    if (method === 'POST' && path === '/score') { let s; try { s = JSON.parse(body); } catch { s = null; } const r = await this.score(s, ip); return { status: r.ok ? 200 : r.error === 'slow down' ? 429 : 400, body: r }; }
    if (method === 'POST' && (path === '/new' || path === '/quick')) return this.calm(ip, 'r', 20) ? { status: 200, body: { code: path === '/new' ? this.fresh(0) : this.quick() } } : { status: 429, body: { error: 'slow down' } };
    return { status: 404, body: { error: 'not found' } };
  }
}
export const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
