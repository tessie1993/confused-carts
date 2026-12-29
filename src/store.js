// Everything the game remembers: options, best times, ghosts and campaign stars.
import { ROSTER, MODES } from './roster.js';
import { LAYOUTS } from './track.js';
import { CHAPTERS, STAGES, TITLES } from './campaign.js';
import { VIEW } from './clearview.js';
import { BUMPERS, PAINTS, HORNS } from './roster.js';
import { PRIZES, FREE, SECRETS, byKey, exists, progress, nextPrize, cleanStats, addStats, statsFromSave } from './prizes.js';

export const KEY = 'confused-carts', VERSION = 2, TOP = 10;
const KIT = { bumper: BUMPERS, paint: PAINTS, horn: HORNS };
export const NAMES = ['Wobbly Sensei', 'Left Is Right', 'Lady Detour', 'Lost Monk', 'Mochi Baron', 'Sir U Turn', 'Rice Rocket', 'Captain Oops', 'Map Eater', 'Two Wheels'];
// Boards and ghosts carry a number: times from older roads and rules are not comparable.
const BOARDS = 'boards2', GHOST = KEY + ':ghost2:', NAME_MAX = 14, MERCY = 3;
const isTouch = () => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } };

const num = (lo, hi) => (v) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);
const flag = (v) => (typeof v === 'boolean' ? v : undefined);
const one = (...a) => (v) => (a.includes(v) ? v : undefined);
const cleanName = (v) => (typeof v === 'string' ? [...v.replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('') : undefined);
// Each option: its default and a check that repairs or rejects a value.
const OPTIONS = {
  master: [0.8, num(0, 1)], music: [0.7, num(0, 1)], sfx: [0.9, num(0, 1)],
  quality: ['auto', one('auto', 'low', 'mid', 'high')],
  touchLayout: ['slider', one('slider', 'buttons', 'tilt')], touchScale: [1, num(0.75, 1.35)], lefty: [false, flag], autoGas: [false, flag], sens: [1, num(0.5, 1.6)],
  assist: [() => (isTouch() ? 0.75 : 0.6), num(0, 1)], camDist: ['normal', one('near', 'normal', 'far')], shake: [0.8, num(0, 1)], vibration: [true, flag], name: [() => NAMES[Math.floor(Math.random() * NAMES.length)], (v) => cleanName(v) || undefined],
  textSize: [1, one(1, 1.15)], touchAlpha: [1, num(0.4, 1)], touchPos: [() => ({}), (v) => cleanPos(v)],
  title: ['', (v) => (v === '' || TITLES.some((t) => t.id === v) || PRIZES.some((p) => p.kind === 'title' && p.id === v) ? v : undefined)],
};
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Moved touch buttons, per orientation: {land|port: {button: [across from the action side, down]}} as screen fractions.
function cleanPos(v) {
  if (!v || typeof v !== 'object') return undefined; const out = {};
  for (const o of ['land', 'port', 'pland', 'pport']) for (const id of ['gas', 'brake', 'drift', 'boost', 'gift', 'ability']) { const p = v[o]?.[id]; if (Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= 0 && n <= 1)) (out[o] ||= {})[id] = [p[0], p[1]]; }
  return out;
}
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const boardKey = (mode, track, mirror) => (has(MODES, mode) && has(LAYOUTS, track) ? `${mode}|${track}|${mirror ? 1 : 0}` : null);
const ORDER = {
  time: (a, b) => a.time - b.time || a.date - b.date,
  coins: (a, b) => b.coins - a.coins || a.place - b.place || a.date - b.date,
  rice: (a, b) => (b.rice || 0) - (a.rice || 0) || a.place - b.place || a.date - b.date,
  place: (a, b) => a.place - b.place || b.time - a.time || b.coins - a.coins || a.date - b.date,
};
const byMode = (mode) => ORDER[MODES[mode].board] || ORDER.time;

// Older saves are lifted one version at a time. 0 is a save from before versions existed.
// 1 had no counters for prizes: they start from what the save still remembers.
const MIGRATE = { 0: (d) => ({ ...d, options: d.options || d.opts, v: 1 }), 1: (d) => ({ ...d, stats: d.stats || statsFromSave(d), v: 2 }) };

function cleanEntry(e, mode) {
  e = obj(e);
  const time = num(0, 3600)(e.time), kind = MODES[mode].board;
  if (time === undefined || (kind === 'time' && time < 5)) return null;
  const int = (v, lo, hi, d) => { const q = num(lo, hi)(v); return q === undefined ? d : Math.round(q); };
  return { name: cleanName(e.name) || 'Nobody', char: ROSTER.some((c) => c.id === e.char) ? e.char : ROSTER[0].id, time: Math.round(time * 1000) / 1000, coins: int(e.coins, 0, 9999, 0), place: int(e.place, 1, 99, 1), date: int(e.date, 0, 8.64e15, 0), ...(kind === 'rice' ? { rice: int(e.rice, 0, 9999, 0) } : {}) };
}
const keys = (v) => (Array.isArray(v) ? [...new Set(v.filter((k) => typeof k === 'string' && byKey(k)))] : []);
function cleanKit(v) { const out = {}; for (const slot in KIT) { const id = obj(v)[slot]; out[slot] = typeof id === 'string' && has(KIT[slot], id) ? id : FREE[slot]; } return out; }
function clean(raw) {
  const out = { v: VERSION, options: {}, boards2: {}, stars: {}, tries: {}, learned: {}, shown: {}, seals: {}, races: num(0, 1e6)(raw.races) ?? 0, setup: cleanSetup(raw.setup), stats: cleanStats(raw.stats), got: keys(raw.got), fresh: keys(raw.fresh), kit: cleanKit(raw.kit), tale: cleanTale(raw.tale) }, o = obj(raw.options), b = obj(raw[BOARDS]), s = obj(raw.stars), tr = obj(raw.tries);
  for (const k in OPTIONS) if (has(o, k)) { const v = OPTIONS[k][1](o[k]); if (v !== undefined) out.options[k] = v; }
  for (const mode in MODES) for (const track in LAYOUTS) for (const m of [0, 1]) {
    const k = boardKey(mode, track, m), l = has(b, k) && Array.isArray(b[k]) ? b[k].map((e) => cleanEntry(e, mode)).filter(Boolean).sort(byMode(mode)).slice(0, TOP) : [];
    if (l.length) out[BOARDS][k] = l;
  }
  for (const st of STAGES) {
    const v = has(s, st.id) ? num(0, 3)(s[st.id]) : undefined, t = has(tr, st.id) ? num(0, 999)(tr[st.id]) : undefined;
    if (v !== undefined) out.stars[st.id] = Math.floor(v); if (t) out.tries[st.id] = Math.floor(t);
  }
  for (const k of TIP_IDS) { if (raw.learned?.[k] === true) out.learned[k] = true; const n = num(0, 99)(obj(raw.shown)[k]); if (n) out.shown[k] = Math.floor(n); }
  for (const track in LAYOUTS) for (let l = 0; l < 4; l++) { const k = `${track}|${l}`, n = num(0, 7)(obj(raw.seals)[k]); if (n) out.seals[k] = Math.floor(n); }
  out.fresh = out.fresh.filter((k) => out.got.includes(k));
  return out;
}
export const TIP_IDS = ['rocket', 'steer', 'drift', 'shove', 'boost', 'gift', 'skill', 'swerve', 'side'];
function cleanSetup(v) {
  if (!v || typeof v !== 'object' || !has(MODES, v.mode) || !has(LAYOUTS, v.track) || !ROSTER.some((c) => c.id === v.char)) return null;
  return { mode: v.mode, char: v.char, track: v.track, print: typeof v.print === 'string' && /^[a-z]{1,12}$/.test(v.print) ? v.print : 'sunset', mirror: v.mirror === true, laps: Math.round(num(1, 5)(v.laps) ?? 3), level: num(0, 1)(v.level) ?? 0.55 };
}

// Small things the story remembers: what you said, what the hat got.
function cleanTale(v) { const out = {}; for (const [k, t] of Object.entries(obj(v)).slice(0, 24)) if (/^[a-z]{1,12}$/.test(k) && typeof t === 'string' && t.length < 24 && !/[<>]/.test(t)) out[k] = t; return out; }

export class Store {
  // `storage` can be swapped in tests. Blocked or full storage just means nothing outlives this visit.
  constructor(storage) {
    this.mem = new Map();
    try { this.ls = storage || globalThis.localStorage || null; } catch { this.ls = null; }
    this.persistent = !!this.ls;
    let text = this._get(KEY), raw = {};
    if (text) try { raw = JSON.parse(text); if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw 0; } catch { this._put(KEY + ':broken', text); raw = {}; }
    let v = Number.isInteger(raw.v) && raw.v >= 0 ? raw.v : 0;
    if (v > VERSION) this._put(`${KEY}:v${v}`, text); // from a newer game: keep a copy, read what we know
    while (v < VERSION) { raw = MIGRATE[v](raw); v++; }
    this.data = clean(raw); this._options(); if (this.data.races >= 2 && !has(this.data.options, 'assist')) this.options.assist = 0.6; this._name();
    if (this._grant().length) this._save(); // earned before, or newly possible: handed over without a fuss
  }
  _get(k) { try { if (this.ls) return this.ls.getItem(k); } catch { this.persistent = false; } return this.mem.get(k) ?? null; }
  _put(k, v) {
    this.mem.set(k, v); if (!this.ls) return false;
    try { this.ls.setItem(k, v); return true; } catch { /* full or blocked */ }
    // Progress matters more than ghosts: they make way for it, one at a time.
    if (!k.startsWith(GHOST)) for (const t in LAYOUTS) for (const m of [0, 1]) { const g = `${GHOST}${t}:${m}`; try { if (this.ls.getItem(g) == null) continue; this.ls.removeItem(g); this.ls.setItem(k, v); return true; } catch { /* still no room */ } }
    this.persistent = false; return false;
  }
  _del(k) { this.mem.delete(k); try { this.ls?.removeItem(k); } catch { /* blocked */ } }
  _save() { return this._put(KEY, JSON.stringify(this.data)); }
  _options() {
    this.options = {};
    for (const k in OPTIONS) { const d = OPTIONS[k][0]; this.options[k] = has(this.data.options, k) ? this.data.options[k] : typeof d === 'function' ? d() : d; }
    VIEW.dist = this.options.camDist;
  }
  // A new rider gets a name of their own, once.
  _name() { if (!this.data.options.name) { this.data.options.name = this.options.name; this._save(); } }
  /* ---------- remembered setup, first-race tips and seals ---------- */
  get setup() { return this.data.setup ? { ...this.data.setup } : null; }
  saveSetup(c) { const s = cleanSetup(c); if (s) { this.data.setup = s; this._save(); } }
  get races() { return this.data.races; }
  // Extra steering help on touch is for the first two races. A chosen setting is never touched.
  countRace() { this.data.races++; if (!has(this.data.options, 'assist') && this.data.races >= 2) this.options.assist = 0.6; this._save(); }
  tipDue(id) { return !this.data.learned[id] && (this.data.shown[id] || 0) < 3; }
  tipShown(id) { this.data.shown[id] = (this.data.shown[id] || 0) + 1; this._save(); }
  tipDone(id) { if (TIP_IDS.includes(id) && !this.data.learned[id]) { this.data.learned[id] = true; this._save(); } }
  resetTips() { this.data.learned = {}; this.data.shown = {}; this.data.races = 0; this._save(); }
  seals(track, level) { return this.data.seals[`${track}|${level}`] || 0; }
  addSeals(track, level, bits) { const k = `${track}|${level}`, was = this.data.seals[k] || 0; if ((was | bits) !== was) { this.data.seals[k] = was | bits; this._save(); } return bits & ~was; }

  set(key, val) {
    if (!has(OPTIONS, key)) return false;
    const v = OPTIONS[key][1](val);
    if (key === 'name' && v === undefined) { this.options.name = OPTIONS.name[0](); this.data.options.name = this.options.name; this._save(); return true; } // an emptied name gets a new one
    else if (v === undefined) return false; else this.data.options[key] = v;
    const d = OPTIONS[key][0]; this.options[key] = v !== undefined ? v : typeof d === 'function' ? d() : d; VIEW.dist = this.options.camDist;
    this._save(); return true;
  }

  /* ---------- leaderboard ---------- */
  board(mode, track, mirror = false) { return (this.data[BOARDS][boardKey(mode, track, mirror)] || []).map((e) => ({ ...e })); }
  // `laps` is optional; a shortened race must not sit on a three lap board.
  submit({ mode, track, mirror = false, laps, ...rest } = {}) {
    const none = { rank: null, best: false }, k = boardKey(mode, track, mirror); if (!k) return none;
    if (laps != null && laps !== 3 && MODES[mode].board === 'time') return none;
    const e = cleanEntry({ ...rest, date: Date.now() }, mode); if (!e) return none;
    const l = [...(this.data[BOARDS][k] || []), e].sort(byMode(mode)), i = l.indexOf(e);
    if (i >= TOP) return none;
    this.data[BOARDS][k] = l.slice(0, TOP); this._save(); return { rank: i + 1, best: i === 0 && l.length > 1, first: l.length === 1 };
  }

  /* ---------- ghosts: one per road, kept apart so a full disk cannot hurt the save ---------- */
  ghost(track, mirror = false) {
    if (!has(LAYOUTS, track)) return null;
    try {
      const g = JSON.parse(this._get(`${GHOST}${track}:${mirror ? 1 : 0}`)); if (!g || !(g.time > 0) || typeof g.data !== 'string') return null;
      const s = atob(g.data), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      if (!u.length || u.length % 4) return null;
      const data = new Float32Array(u.buffer); if (!data.every(Number.isFinite)) return null;
      return { time: g.time, char: ROSTER.some((c) => c.id === g.char) ? g.char : ROSTER[0].id, data };
    } catch { return null; }
  }
  // Only a faster ghost replaces the old one.
  saveGhost(track, mirror, { time, char, data } = {}) {
    if (!has(LAYOUTS, track) || !(time > 0) || !data?.length || data.length > 120000) return false;
    const old = this.ghost(track, mirror); if (old && old.time <= time) return false;
    const u = new Uint8Array(Float32Array.from(data).buffer); let s = '';
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    this._put(`${GHOST}${track}:${mirror ? 1 : 0}`, JSON.stringify({ time, char, data: btoa(s) })); return true;
  }

  /* ---------- campaign ---------- */
  get campaign() { return { stars: { ...this.data.stars }, total: STAGES.reduce((n, s) => n + (this.data.stars[s.id] || 0), 0), max: STAGES.length * 3 }; }
  get tale() { return { ...this.data.tale }; }
  saveTale(t) { this.data.tale = cleanTale(t); this._save(); }
  _open() { const a = []; for (const c of CHAPTERS) if (this.unlocked('chapter', c.id)) a.push(['chapter', c.id, c.name, c.jp]); for (const s of STAGES) if (this.unlocked('stage', s.id)) a.push(['stage', s.id, s.name, s.jp]); for (const t of TITLES) if (this.unlocked('title', t.id)) a.push(['title', t.id, t.name, t.jp]); return a; }
  // Call it after every attempt, also with 0 stars: after three failed tries the next stage opens anyway.
  // Returns what this result opened: [{kind:'chapter'|'stage'|'title', id, name, jp}].
  finishStage(id, stars) {
    if (!STAGES.some((s) => s.id === id)) return [];
    const was = new Set(this._open().map((a) => a[0] + a[1])), n = Math.floor(num(0, 3)(stars) ?? 0);
    if (!n) this.data.tries[id] = (this.data.tries[id] || 0) + 1;
    if (n > (this.data.stars[id] ?? -1)) this.data.stars[id] = n;
    this._save();
    return this._open().filter((a) => !was.has(a[0] + a[1])).map(([kind, i, name, jp]) => ({ kind, id: i, name, jp }));
  }
  // Carts, roads, prints and modes are never locked. Stages, chapters and prizes are earned.
  unlocked(kind, id) {
    const st = this.data.stars;
    if (kind === 'stage') { const i = STAGES.findIndex((s) => s.id === id), site = STAGES.findIndex((s) => s.soon); if (site >= 0 && i >= site && (i === site || STAGES[i]?.soon || !has(st, id))) return false; return i === 0 || (i > 0 && (st[STAGES[i - 1].id] > 0 || this.data.tries[STAGES[i - 1].id] >= MERCY || has(st, id))); }
    if (kind === 'chapter') { const c = CHAPTERS.find((q) => q.id === id); return !!c && this.unlocked('stage', c.stages[0].id); }
    if (kind === 'title') { const t = TITLES.find((q) => q.id === id); return t ? t.test(st) : this.has('title', id); }
    if (kind === 'bumper' || kind === 'paint' || kind === 'horn') return this.has(kind, id);
    if (kind === 'driver') return !SECRETS.includes(id) || this.has(kind, id);
    return true;
  }

  /* ---------- prizes: counters, what is won, what is worn ---------- */
  get stats() { return { ...this.data.stats }; }
  has(kind, id) { return FREE[kind] === id || this.data.got.includes(kind + ':' + id); }
  get won() { return this.data.got.length; }
  get kit() { const k = this.data.kit, out = {}; for (const slot in KIT) out[slot] = this.has(slot, k[slot]) ? k[slot] : FREE[slot]; return out; }
  setKit(slot, id) { if (!has(KIT, slot) || !has(KIT[slot], id) || !this.has(slot, id)) return false; this.data.kit[slot] = id; this.seen(slot + ':' + id); this._save(); return true; }
  /** Won but not yet looked at, as keys such as 'bumper:spring'. */
  get fresh() { return [...this.data.fresh]; }
  seen(key) { const f = this.data.fresh, n = key ? f.filter((k) => k !== key) : []; if (n.length !== f.length) { this.data.fresh = n; this._save(); } }
  // Counted by the goals, or handed over by a story stage you have cleared (`gives` in campaign.js).
  _grant() { const S = this.data.stats, told = STAGES.filter((s) => s.gives && this.data.stars[s.id] > 0).map((s) => s.gives), won = PRIZES.filter((p) => !this.data.got.includes(p.key) && exists(p) && (p.test(S) || told.includes(p.key))); for (const p of won) this.data.got.push(p.key); return won.map((p) => (p.test(S) ? p : { ...p, how: 'Won in the story' })); }
  /** A finished race, as Tally.end() gives it. Returns the prizes it won. */
  addRace(rec) { addStats(this.data.stats, rec); const won = this._grant(); for (const p of won) this.data.fresh.push(p.key); this._save(); return won; }
  /** One prize with its bar: { ...prize, have, need, done, fresh }. */
  prize(key) { const p = byKey(key); return p ? { ...p, ...progress(p, this.data.stats), done: this.data.got.includes(key), fresh: this.data.fresh.includes(key) } : null; }
  get prizes() { return PRIZES.filter(exists).map((p) => this.prize(p.key)); }
  next() { const p = nextPrize(this.data.got, this.data.stats); return p && this.prize(p.key); }
  reset() {
    this._del(KEY); this._del(KEY + ':broken');
    for (const t in LAYOUTS) for (const m of [0, 1]) this._del(`${GHOST}${t}:${m}`);
    this.data = clean({}); this._options(); this._name();
  }
}
