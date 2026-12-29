// Online play without a server, for the page on claude.ai: same interface as Net, built on the page's own room and db.
// Everything travels as presence (absolute state), so lost messages do no harm and nobody needs the right to send events.
//   p  me: { n name, c char, r ready, j joined }      k  clock question [n, my ms]
//   s  my carts: [seed, race ms, carts]               e  my last events: [seed, [[number, event], ...]]     l  seed I have loaded
//   h  only from the host: { t term, set, seats, pub, auto, race, K clock answers }
import { MAX, CHARS, LOAD_MS, SILENT, cleanName, cleanSettings, newCode, goodCode, newSeed, makeGrid, finalRows, checkScore, boardKey, may } from '../server/logic.js';
import { NET_V } from './netplay.js';

const GONE_LOBBY = 3000, GONE_RACE = 10000, EVENT_BYTES = 1700, SHOW = 20, WAIT = 65000;
const ROOM = 'v' + NET_V + '-'; // pages of another version never share a room
const mono = () => performance.now(), int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, arr = Array.isArray;
const later = (ms) => new Promise((ok) => setTimeout(ok, ms));
const label = (v) => typeof v === 'string' && v.length > 0 && v.length < 80;

export class RoomNet {
  constructor({ onReady, use } = {}) {
    this.available = false; this.status = 'off'; this.L = {}; this.name = ''; this.rateMs = 50; this.db = null; this.lobby = null; this.clear();
    const ask = use || (typeof window !== 'undefined' && window.claude?.use?.bind(window.claude)); if (!ask) return;
    const get = async (n) => { try { return (await ask(n)) || null; } catch { return null; } };
    this.dbWait = get('db').then((d) => (this.db = d));
    get('room').then((r) => { if (!r) return; this.lobby = r; this.available = true; this.status = 'idle'; try { onReady?.(this); } catch (e) { console.error(e); } });
  }
  on(type, fn) { (this.L[type] ||= []).push(fn); return () => { this.L[type] = this.L[type].filter((f) => f !== fn); }; }
  emit(type, d) { for (const f of this.L[type] || []) try { f(d); } catch (e) { console.error(e); } }
  now() { return mono(); } // race.at is kept in this device's own clock
  get isHost() { return !!this.h && this.host === this.peer; }
  get live() { return !!this.room && this.linked; }
  up() { return this.live; }
  clear() {
    clearInterval(this.tick); for (const f of this.offs || []) try { f(); } catch {}
    this.offs = []; this.all = {}; this.room = null; this.linked = false; this.code = null; this.peer = null; this.me = -1; this.players = []; this.h = null; this.host = null; this.want = false;
    this.off = {}; this.pings = {}; this.asked = null; this.rtt = 0; this.seenAt = {}; this.leftAt = {}; this.got = {}; this.last = {}; this.resetRace(); this.lobbyKey = '';
  }
  resetRace() { this.race = null; this.q = []; this.sent = []; this.ring = []; this.fin = {}; this.outs = {}; this.est = null; this.finAt = 0; this.ownKey = ''; }

  /* ---- lobby ---- */
  async connect(name) { if (name) this.name = name; if (this.room) { this.mine.n = this.name; this.put({ p: this.mine }); } return this.available; }
  async quick({ char } = {}) {
    if (!this.available) return false;
    for (let i = 1; i <= 12; i++) { const v = await this.enter(ROOM + 'quick-' + i, char, 'q'); if (v === 'ok') return this.code; if (v === 'dead') break; }
    return this.fail('Could not find a race. Try again.');
  }
  async create(o = {}) {
    if (!this.available) return false;
    for (let i = 0; i < 3; i++) { const c = newCode(); if ((await this.enter(ROOM + 'r-' + c.toLowerCase(), o.char, 'c')) === 'ok') { this.settings(o); return c; } }
    return this.fail('Could not make a room. Try again.');
  }
  async join(code, { char } = {}) {
    if (!this.available) return false;
    code = String(code || '').toUpperCase().replace(/[^A-Z]/g, ''); if (!goodCode(code)) return this.fail('No room with that code');
    const v = await this.enter(ROOM + 'r-' + code.toLowerCase(), char, ''); if (v === 'ok') return code;
    return this.fail(v === 'full' ? 'That room is full' : v === 'dead' ? 'Could not connect' : 'No room with that code');
  }
  leave() { if (!this.want && !this.room) return; const r = this.room; this.clear(); try { r?.leave?.()?.catch?.(() => {}); } catch {} this.status = this.available ? 'idle' : 'off'; this.emit('left', {}); }
  setChar(c) { if (this.room && CHARS.includes(c)) { this.mine.c = c; this.put({ p: this.mine }); this.look(); } }
  setReady(b) { if (this.room) { this.mine.r = b ? 1 : 0; this.put({ p: this.mine }); this.look(); } }
  settings(o) { if (this.isHost && this.idle()) { this.h.set = cleanSettings(o, this.h.set); this.tell(); } }
  start() { if (this.isHost && this.idle()) this.begin(); }
  idle() { const h = this.h, R = h.race; if (R?.fin) { h.last = { seed: R.seed, fin: R.fin }; h.race = null; this.doneAt = 0; } return !h.race; } // the table stays readable in `last`
  fail(message) { this.emit('error', { message }); return false; }

  // Join a named room and wait until its host gives us a seat. -> 'ok' | 'none' | 'full' | 'busy' | 'dead'
  async enter(name, char, make) {
    if (this.want) this.leave(); this.clear(); this.want = true; this.status = 'connecting'; let room;
    const quit = (v) => { const r = this.room; this.clear(); this.status = 'idle'; try { (r || room)?.leave?.()?.catch?.(() => {}); } catch {} return v; };
    try { room = await this.lobby.join(name); } catch { return quit('dead'); }
    if (!this.want) return quit('dead');
    this.room = room; this.linked = true; this.code = name.startsWith('r-') ? name.slice(2).toUpperCase() : 'QUICK' + name.slice(6); this.pub = make === 'q';
    this.mine = { n: this.name, c: CHARS.includes(char) ? char : 'crane', r: 0, j: Date.now() }; this.t0 = mono(); this.mayHost = false;
    this.put({ p: this.mine });
    const err = () => { if (this.room === room) this.lose(name); }, on = (f, ...a) => { try { this.offs.push(room[f](...a, err)); } catch {} };
    on('onPeers', () => this.look());
    if (room.onConnection) on('onConnection', (c) => { this.linked = !!c; if (!c) this.cutAt = this.cutAt || mono(); else this.cutAt = 0; });
    this.tick = setInterval(() => this.look(), 200);
    // The first seconds decide: is there a host already?
    while (this.room === room && mono() - this.t0 < 4500) {
      await later(60); if (this.room !== room) return 'dead'; this.look();
      const t = mono() - this.t0, others = room.peers().some((p) => p.peer !== this.peer);
      if (this.me >= 0) { this.status = 'online'; this.emit('status', this.status); return 'ok'; }
      if (this.host && make === 'c') return quit('busy');
      if (this.host && this.full) return quit('full');
      if (this.host && make === 'q' && this.h.race) return quit('busy');
      if (!this.host && make && t > (others ? 2200 : 1300)) this.mayHost = true; // nobody runs this room, so we do
      if (!this.host && !make && t > 3500) break;
    }
    return quit(this.host ? 'full' : 'none');
  }
  // The platform ended this room for us: try the same name again, then race on alone.
  async lose(name) {
    this.linked = false; this.cutAt = this.cutAt || mono(); this.status = 'reconnecting'; this.emit('status', this.status); const old = this.room;
    while (this.want && this.room === old && mono() - this.cutAt < GONE_RACE) {
      try { const r = await this.lobby.join(name); if (this.room !== old) return; this.offs.forEach((f) => { try { f(); } catch {} }); this.room = r; this.linked = true; this.cutAt = 0; this.status = 'online'; this.offs = [r.onPeers(() => this.look(), () => this.room === r && this.lose(name))]; this.put(this.all); return; } catch { await later(900); }
    }
    this.closed();
  }
  closed() { if (!this.want) return; const race = this.race; if (race) race.lost = true; const r = this.room; this.clear(); this.race = race; this.status = 'closed'; try { r?.leave?.()?.catch?.(() => {}); } catch {} this.emit('closed', { message: 'Connection lost' }); }
  put(patch) { this.all = { ...this.all, ...patch }; if (this.room) try { this.room.presence(patch)?.catch?.(() => {}); } catch {} }

  /* ---- reading the room: one pass over everybody's presence ---- */
  look() {
    const room = this.room; if (!room) return; const now = mono();
    if (this.cutAt && now - this.cutAt > GONE_RACE) return this.closed();
    const list = {}; for (const p of room.peers()) { if (!label(p.peer)) continue; if (p.sameTab) this.peer = p.peer; if (p.kind !== 'agent' && p.presence?.p && typeof p.presence.p === 'object') list[p.peer] = p.presence; }
    if (!this.peer) return; list[this.peer] = this.all; this.list = list;
    for (const k in list) { const s = list[k].s, a = arr(s) ? s[1] : 0; delete this.leftAt[k]; if (!this.seenAt[k] || this.last[k] !== a) { this.last[k] = a; this.seenAt[k] = now; } }
    this.choose(list, now); if (!this.h) return;
    this.clock(list, now);
    if (this.isHost) this.lead(list, now);
    this.follow(list, now); this.hear(list); // follow reads once more itself before it ends a race: the last events and the table can arrive together
  }
  racing() { const R = this.race; return !!R && !R.over && R.at > 0 && mono() > R.at + 5000; }
  awake(k, now) { return !!this.list[k] && (!this.racing() || now - (this.seenAt[k] || 0) < SILENT); }
  // Highest term wins, then whoever came first. A host that left or fell asleep is replaced by the earliest player.
  choose(list, now) {
    const first = (a, b) => (num(list[a].p.j) - num(list[b].p.j)) || (a < b ? -1 : 1), can = Object.keys(list).filter((k) => this.awake(k, now));
    const h = can.filter((k) => k === this.peer ? this.h && this.host === k : okHost(list[k].h)).sort((a, b) => (b === this.peer ? this.h.t : list[b].h.t) - (a === this.peer ? this.h.t : list[a].h.t) || first(a, b))[0];
    if (h) {
      if (h !== this.peer) { if (this.all.h) this.put({ h: null }); const v = list[h].h; if (this.raw !== v || this.host !== h) { this.raw = v; this.h = readHost(v); } }
      this.host = h; this.noHost = 0; return;
    }
    this.noHost = this.noHost || now; if (now - this.noHost < 150 && this.h) return; // presence of the next host may be a moment away
    const racer = (k) => (this.h?.race && !this.h.race.fin && this.h.race.who.includes(k) ? 1 : 0); // a newcomer has no race to run
    const seated = can.filter((k) => this.h ? this.h.seats.includes(k) : k === this.peer && this.mayHost).sort((a, b) => racer(b) - racer(a) || first(a, b));
    if (seated[0] !== this.peer) return;
    const was = this.h; this.host = this.peer;
    this.h = was ? { ...was, t: was.t + 1, seats: [...was.seats], K: [], race: was.race && { ...was.race, at: this.race?.at || 0 } } : { t: 1, set: cleanSettings({}), seats: [this.peer, 0, 0, 0, 0, 0], pub: this.pub, auto: 0, race: null, K: [] };
    if (this.h.auto) this.h.auto = now + 5000; if (this.h.race && !this.h.race.at) this.loadBy = now + 4000; this.tell();
  }
  tell() { const h = this.h; h.race && (h.race.own = this.owners()); this.put({ h: JSON.parse(JSON.stringify(h)) }); this.look(); }

  // Clock: ask the host, take the answer with the shortest round trip.
  clock(list, now) {
    if (this.isHost) { const K = []; for (const k in list) { const q = list[k].k; if (k !== this.peer && arr(q) && Number.isFinite(q[0])) { const o = this.h.K.find((a) => a[0] === k && a[1] === q[0]); K.push(o || [k, q[0], Math.round(now * 10) / 10]); } } if (K.length !== this.h.K.length || K.some((a, i) => a !== this.h.K[i])) { this.h.K = K; this.put({ h: { ...this.all.h, K } }); } return; }
    const a = this.asked, P = (this.pings[this.host] ||= []);
    if (a && a.to === this.host) { const r = this.h.K.find((v) => v[0] === this.peer && v[1] === a.n); if (r) { const rtt = now - a.t; P.push([rtt, r[2] - (a.t + now) / 2]); if (P.length > 12) P.shift(); const b = P.reduce((x, y) => (y[0] < x[0] ? y : x)); this.off[this.host] = b[1]; this.rtt = b[0]; this.asked = null; this.askAt = now + (P.length < 8 ? 120 : 1500); } }
    if ((!this.asked && now > (this.askAt || 0)) || (this.asked && (now - this.asked.t > 2500 || this.asked.to !== this.host))) { this.asked = { n: (this.nPing = (this.nPing || 0) + 1), t: mono(), to: this.host }; this.put({ k: [this.asked.n, Math.round(now)] }); }
  }
  owners() { const h = this.h, R = h.race, now = mono(), hs = h.seats.indexOf(this.host); return R.grid.map((g, i) => (g.id >= 0 && sits(h, i) && this.awake(R.who[i], now) ? g.id : hs)); }

  /* ---- host duties ---- */
  lead(list, now) {
    const h = this.h, R = h.race; let dirty = false;
    h.seats.forEach((k, i) => { if (!k || list[k]) return; this.leftAt[k] ||= now; if (now - this.leftAt[k] > (R ? GONE_RACE : GONE_LOBBY)) { h.seats[i] = 0; delete this.leftAt[k]; dirty = true; } });
    for (const k of Object.keys(list).filter((k) => !h.seats.includes(k)).sort((a, b) => num(list[a].p.j) - num(list[b].p.j))) { const i = h.seats.indexOf(0); if (i < 0) break; h.seats[i] = k; dirty = true; }
    if (R) {
      const own = this.owners(); if (own.join() !== R.own.join()) dirty = true;
      if (!R.fin && !R.grid.some((g, i) => g.id >= 0 && sits(h, i))) { h.race = null; this.loadBy = 0; dirty = true; } // every racer has gone: whoever waited may start
      else if (!R.at) { this.loadBy ||= now + LOAD_MS; if (now > this.loadBy || R.grid.every((g, i) => g.id < 0 || !list[R.who[i]] || list[R.who[i]].l === R.seed)) { R.at = now + 1200; this.loadBy = 0; dirty = true; } }
      if (this.est && !R.fin && h.race) { const miss = R.grid.some((g, i) => g.id >= 0 && own[i] === g.id && !this.fin[i] && !this.outs[i]); this.finAt ||= now + 1500; if (!miss || now > this.finAt) { R.fin = finalRows(R.grid.length, h.set.mode, this.fin, this.outs, this.est); this.doneAt = now; dirty = true; } }
      if (R.fin && now - (this.doneAt ||= now) > 2500) { this.idle(); dirty = true; } // everyone has the table, back to the lobby
    } else if (h.pub) {
      const on = h.seats.filter((k) => k && list[k]), all = on.length > 1 && on.every((k) => list[k].p.r); let a = on.length < 2 ? 0 : h.auto || now + 15000; if (all) a = Math.min(a, now + 2500);
      if (a !== h.auto) { h.auto = a; dirty = true; } if (a && now > a) return this.begin();
    }
    if (dirty) this.tell();
  }
  begin() {
    const h = this.h, on = h.seats.map((k, id) => ({ k, id })).filter((s) => s.k && this.list[s.k]).map((s) => ({ id: s.id, ...who(this.list[s.k], s.id) }));
    this.resetRace(); // or the last race's finishes would end this one before it starts
    const grid = makeGrid(on, h.set); h.auto = 0; h.race = { seed: newSeed(), grid, who: grid.map((g) => (g.id < 0 ? '' : h.seats[g.id])), at: 0, own: [], fin: null }; this.loadBy = mono() + LOAD_MS; this.doneAt = 0; this.tell();
  }

  /* ---- everyone: turn the host's word into Net events ---- */
  follow(list, now) {
    const h = this.h, R = h.race; this.me = h.seats.indexOf(this.peer); this.full = this.me < 0 && !h.seats.includes(0);
    this.players = h.seats.map((k, id) => ({ k, id })).filter((s) => s.k).map((s) => ({ id: s.id, ...who(list[s.k], s.id), ready: !R && !!list[s.k]?.p.r, away: !this.awake(s.k, now), racing: !!R && !R.fin && R.who.includes(s.k), host: s.k === this.host, me: s.k === this.peer }));
    if (this.me < 0) return;
    const off = this.isHost ? 0 : this.off[this.host], left = h.auto && off != null ? Math.max(0, h.auto - off - now) : 0, key = JSON.stringify([this.players, h.set, !!R && !R.fin, !!left]);
    if (key !== this.lobbyKey) { this.lobbyKey = key; this.emit('room', { code: this.code, public: h.pub, racing: !!R && !R.fin, autoStart: Math.round(left), players: this.players, settings: h.set }); }
    let r = this.race; const fin = !r || r.over ? null : R?.seed === r.seed ? R.fin : h.last?.seed === r.seed ? h.last.fin : null;
    if (fin) { this.hear(list); r.over = true; this.q.push(['final', fin]); this.emit('final', { rows: fin }); }
    if (R && R.seed !== this.race?.seed && !R.fin && R.grid.some((g, i) => g.id === this.me && R.who[i] === this.peer)) { // a newcomer on a leaver's seat waits
      this.resetRace(); this.got = {}; this.mine.r = 0; this.put({ p: this.mine, s: null, e: null, l: null });
      this.race = { seed: R.seed, startIn: LOAD_MS, settings: h.set, me: this.me, at: 0, who: R.who, grid: R.grid.map((g) => ({ ...g, kind: g.id < 0 ? 'ai' : g.id === this.me ? 'human' : 'remote' })) };
      this.emit('start', this.race);
    }
    r = this.race; if (!r || r.over) return;
    if (R?.seed === r.seed) {
      if (R.at && off != null) { const at = R.at - off, was = r.at; r.at = at; if (!was) this.emit('go', { startIn: at - now }); }
      const k = R.own.join() + '/' + this.host; if (R.own.length === r.grid.length && k !== this.ownKey) { this.ownKey = k; this.own = R.own; this.q.push(['own', R.own, h.seats.indexOf(this.host)]); }
    }
  }
  // Carts and events of the others. Only the driver of a cart is believed.
  hear(list) {
    const r = this.race; if (!r || r.over || !this.own) return; const hostSeat = this.h.seats.indexOf(this.host);
    for (const k in list) {
      const id = this.h.seats.indexOf(k); if (k === this.peer || id < 0) continue; const { s, e } = list[k], g = (this.got[k] ||= { t: -1e9, n: 0 }), evs = [], mine = (i) => this.own[i] === id || (r.grid[i]?.id === id && r.who[i] === k);
      if (arr(e) && e[0] === r.seed && arr(e[1])) for (const a of e[1].slice(-200)) if (arr(a) && Number.isInteger(a[0]) && a[0] > g.n && a[0] < g.n + 1e5) { g.n = a[0]; const v = a[1]; if (arr(v) && may(v[0], mine(v[1]), id === hostSeat) && this.note(v)) evs.push(v); }
      const fresh = arr(s) && s[0] === r.seed && Number.isFinite(s[1]) && s[1] !== g.t && arr(s[2]), t = fresh ? s[1] : g.t; if (!fresh && !evs.length) continue; g.t = t;
      this.q.push(['x', id, t, fresh ? s[2].slice(0, MAX).filter((c) => arr(c) && this.own[c[0]] === id) : [], evs, 0]); if (this.q.length > 400) this.q = this.q.filter((m) => m[0] !== 'x' || m[4].length);
    }
  }
  note(v) { // the first word on a finish or a knockout counts
    const i = v[1], n = (x, hi) => Math.min(hi, Math.max(0, Number.isFinite(x) ? x : 0)); if (v[0] !== 'F' && v[0] !== 'O') return true;
    if (this.fin[i] || (this.outs[i] && v[0] === 'O')) return false; if (v[0] === 'F') this.fin[i] = [n(v[2], 1e7), n(v[3], 9999)]; else this.outs[i] = [n(v[2], 6), n(v[3], 1e7)]; return true;
  }
  // What NetRace sends to a server goes into presence here.
  send(m) {
    if (!this.room || !this.race) return false;
    if (m[0] === 'loaded') this.put({ l: this.race.seed });
    else if (m[0] === 'fin') { this.est = {}; for (const e of m[1]) this.est[e[0]] = e; }
    else if (m[0] === 'x') {
      m[3].forEach((e, i) => { if (this.note(e)) this.ring.push([m[4] + i + 1, e]); });
      const held = new Set(), stays = new Set(); // results, parcel drop and gates; and the last word on whom a cart follows, the parcel, lanterns and masks
      for (let i = this.ring.length - 1; i >= 0; i--) { const v = this.ring[i][1], key = 'FOWDT'.includes(v[0]) ? i : v[0] === 'q' ? 'q' + v[1] : v[0] === 'Q' ? 'Q' : (v[0] === 'e' && v[2] === 'lantern') || (v[0] === 'K' && v[2] === 0) ? v[0] + v[1] : null; if (key !== null && !held.has(key)) { held.add(key); stays.add(this.ring[i]); } }
      let size = this.ring.reduce((a, e) => a + (e.z ||= JSON.stringify(e).length + 1), 0); // drop the oldest, but never those
      for (let i = 0; size > EVENT_BYTES && i < this.ring.length;) if (stays.has(this.ring[i])) i++; else size -= this.ring.splice(i, 1)[0].z;
      this.put({ s: [this.race.seed, m[1], m[2]], ...(m[3].length ? { e: [this.race.seed, this.ring.map((e) => [e[0], e[1]])] } : {}) });
    }
    return true;
  }

  /* ---- leaderboard: one document per browser and board in `scores` ---- */
  device() { if (!this.dev) { const make = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20); try { this.dev = localStorage.getItem('confused-carts-device'); if (!/^[\w-]{12,40}$/.test(this.dev || '')) localStorage.setItem('confused-carts-device', (this.dev = make())); } catch { this.dev = make(); } } return this.dev; }
  async store() { return this.db || (this.dbWait ? Promise.race([this.dbWait, later(WAIT)]) : null) || null; }
  async rows(o, n = 60) {
    const db = await this.store(), key = boardKey(o); if (!db || !key) return []; const [mode, track, m] = key.split('/'), by = mode === 'coins' ? ['coins', 'desc'] : mode === 'knockout' ? ['wins', 'desc'] : ['time', 'asc'];
    const snap = await db.collection('scores').where('mode', '==', mode).where('track', '==', track).where('mirror', '==', m === '1').orderBy(...by).limit(n).get(), out = [];
    for (const d of snap.docs) { const v = d.data() || {}; if (checkScore({ mode, track, name: v.name, char: v.char, time: v.time, coins: v.coins, dev: 'x'.repeat(12), place: 1 })) continue; out.push({ id: d.id, name: cleanName(v.name), char: v.char, time: v.time, coins: v.coins, ...(mode === 'knockout' ? { wins: int(v.wins, 1, 9999) ? v.wins : 1 } : {}) }); }
    return out.sort((a, b) => (mode === 'coins' ? b.coins - a.coins : mode === 'knockout' ? b.wins - a.wins : a.time - b.time));
  }
  async board(o = {}) { try { return (await this.rows(o)).slice(0, SHOW).map(({ id, ...r }) => r); } catch { return []; } }
  async submitScore({ mode, track, mirror, name, char, time, coins, place, laps } = {}) {
    try {
      const o = { mode, track, mirror: !!mirror, name: cleanName(name || this.name), char, time, coins: coins || 0 }, bad = checkScore({ ...o, place, laps, dev: this.device() }); if (bad) return { ok: false, error: bad };
      const db = await this.store(); if (!db) return { ok: false, error: 'offline' };
      const ref = db.doc(`scores/${this.device()}-${boardKey(o).replaceAll('/', '-')}`), old = (await ref.get()).data(), wins = (int(old?.wins, 1, 9998) ? old.wins : 0) + 1;
      const best = !old || (mode === 'knockout' ? true : mode === 'coins' ? o.coins > num(old.coins) : !(old.time <= time));
      if (best) await ref.set({ ...o, ...(mode === 'knockout' ? { wins } : {}), at: Date.now() });
      const rank = (await this.rows(o)).slice(0, SHOW).findIndex((r) => r.id === ref.id) + 1; return { ok: true, best, rank: rank || null };
    } catch (e) { return { ok: false, error: e?.code || 'offline' }; }
  }
}
const num = (v) => (Number.isFinite(v) ? v : 9e15);
const sits = (h, i) => h.seats[h.race.grid[i].id] === h.race.who[i]; // is cart i's own driver still on that seat
const who = (pr, id) => ({ name: cleanName(pr?.p?.n) || 'Racer ' + (id + 1), char: CHARS.includes(pr?.p?.c) ? pr.p.c : 'crane' });
const okHost = (h) => !!h && typeof h === 'object' && int(h.t, 1, 1e6) && arr(h.seats) && h.seats.length === MAX && h.seats.every((s) => s === 0 || label(s));
const okRows = (f) => arr(f) && f.length <= MAX && f.every((r) => arr(r) && r.length === 5 && r.every(Number.isFinite) && int(r[0], 0, MAX - 1));
// The host's presence, checked and copied. Anyone in the room could claim to be host, so nothing is taken as it comes.
function readHost(h) {
  const R = h.race, grid = R && typeof R === 'object' && int(R.seed, 1, 1e6) && arr(R.grid) && R.grid.length > 0 && R.grid.length <= MAX && R.grid.every((g) => g && int(g.id, -1, MAX - 1) && CHARS.includes(g.char)) ? R.grid.map((g) => ({ id: g.id, char: g.char, name: g.id < 0 ? '' : cleanName(g.name) || 'Racer ' + (g.id + 1), skill: Number.isFinite(g.skill) ? Math.min(1, Math.max(0, g.skill)) : 0.6 })) : null;
  const drivers = grid && grid.map((g, i) => (arr(R.who) && label(R.who[i]) ? R.who[i] : ''));
  return { t: h.t, seats: [...h.seats], set: cleanSettings(h.set), pub: !!h.pub, auto: Number.isFinite(h.auto) ? h.auto : 0, K: arr(h.K) ? h.K.filter((a) => arr(a) && label(a[0]) && Number.isFinite(a[1]) && Number.isFinite(a[2])) : [],
    last: h.last && okRows(h.last.fin) ? { seed: h.last.seed, fin: h.last.fin } : null,
    race: grid && { seed: R.seed, grid, who: drivers, at: Number.isFinite(R.at) ? R.at : 0, own: arr(R.own) && R.own.every((v) => int(v, -1, MAX - 1)) ? [...R.own] : [], fin: okRows(R.fin) && R.fin.every((r) => r[0] < grid.length) ? R.fin : null } };
}
