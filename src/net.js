// Online play. With url null every call is a quiet no-op, so single player never depends on this file.
import { NET_V } from '../server/logic.js';
const RETRY_MS = 10000;
const rid = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return [...a].map((b) => b.toString(16).padStart(2, '0')).join(''); };
const mono = () => performance.now();

export class Net {
  constructor(url) {
    this.base = url ? String(url).replace(/^ws/, 'http').replace(/\/+$/, '') : null;
    this.available = !!this.base && typeof WebSocket !== 'undefined';
    this.status = this.available ? 'idle' : 'off'; // off, idle, connecting, online, reconnecting, closed
    this.L = {}; this.name = ''; this.ws = null; this.code = null; this.me = -1; this.players = []; this.host = -1;
    this.off = 0; this.rtt = 0; this.pings = []; this.race = null; this.q = []; this.sent = []; this.seen = 0; this.want = false;
  }
  on(type, fn) { (this.L[type] ||= []).push(fn); return () => { this.L[type] = this.L[type].filter((f) => f !== fn); }; }
  emit(type, d) { for (const f of this.L[type] || []) try { f(d); } catch (e) { console.error(e); } }
  now() { return mono() + this.off; } // server clock, ms
  get isHost() { return this.me >= 0 && this.host === this.me; }

  /* ---- lobby ---- */
  async connect(name) {
    if (name) this.name = name;
    if (!this.available) return false;
    if (this.up()) this.send(['name', this.name]);
    return !!(await this.http('/hello'))?.ok;
  }
  async quick({ char } = {}) {
    if (!this.available) return false;
    this.why = null; for (let k = 0; k < 2; k++) { const r = await this.http('/quick', {}); if (!r?.code) break; if (await this.open(r.code, char, 'q', k === 0)) return r.code; }
    return this.fail(this.why || 'Could not find a race. Try again.');
  }
  async create(o = {}) {
    if (!this.available) return false;
    const r = await this.http('/new', {}); if (!r?.code || !(await this.open(r.code, o.char, 'c'))) return this.fail(this.why || 'Could not make a room. Try again.');
    this.settings(o); return r.code;
  }
  async join(code, { char } = {}) {
    if (!this.available) return false;
    code = String(code || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length !== 4 || /[AEIOUL]/.test(code)) return this.fail('No room with that code');
    return (await this.open(code, char, '')) ? code : false;
  }
  leave() {
    if (!this.available) return;
    const had = this.want; this.want = false; clearTimeout(this.tRe); clearInterval(this.tick);
    if (this.up()) this.send(['bye']);
    const ws = this.ws; this.ws = null; try { ws?.close(1000); } catch {}
    this.reset(); this.status = 'idle'; if (had) this.emit('left', {});
  }
  setChar(id) { this.send(['char', id]); }
  setReady(b) { this.send(['ready', b ? 1 : 0]); }
  settings(o) { const { track, print, mirror, mode, laps, level, fill } = o || {}; this.send(['set', { track, print, mirror, mode, laps, level, fill }]); }
  start() { this.send(['start']); }

  /* ---- leaderboard ---- */
  async board({ mode, track, mirror } = {}) {
    if (!this.available) return [];
    const r = await this.http(`/board?mode=${encodeURIComponent(mode)}&track=${encodeURIComponent(track)}&mirror=${mirror ? 1 : 0}`);
    return Array.isArray(r) ? r : [];
  }
  // Resolves to { ok, best, rank } or { ok:false, error }. Knockout needs place too, only wins count.
  async submitScore({ mode, track, mirror, name, char, time, coins, place, laps } = {}) {
    if (!this.available) return { ok: false, error: 'offline' };
    return (await this.http('/score', { mode, track, mirror: !!mirror, name: name || this.name, char, time, coins, place, laps, dev: this.device() })) || { ok: false, error: 'offline' };
  }
  device() { // random, says nothing about the person; only keeps one best score per name and device
    if (!this.dev) try { this.dev = localStorage.getItem('confused-carts-device'); if (!this.dev) localStorage.setItem('confused-carts-device', this.dev = rid()); } catch { this.dev = this.dev || rid(); }
    return this.dev;
  }

  /* ---- plumbing ---- */
  async http(path, body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
    try { const r = await fetch(this.base + path, body ? { method: 'POST', body: JSON.stringify(body), signal: c.signal } : { signal: c.signal }); return await r.json(); } catch { return null; } finally { clearTimeout(t); }
  }
  fail(message) { this.emit('error', { message }); return false; }
  get live() { return this.up() && this.synced; } // false while a reconnect is still being sorted out
  up() { return !!this.ws && this.ws.readyState === 1; }
  send(m) { if (!this.up()) return false; try { this.ws.send(JSON.stringify(m)); return true; } catch { return false; } }
  reset() { this.code = null; this.me = this.host = -1; this.players = []; this.race = null; this.q = []; this.sent = []; this.seen = 0; }
  open(code, char, make, quiet) {
    if (this.want) this.leave();
    this.reset(); this.why = null; this.code = code; this.tok = rid(); this.want = true; this.status = 'connecting'; this.pings = [];
    return new Promise((ok) => {
      this.opened = (v, msg) => { this.opened = null; if (!v) { this.want = false; this.status = 'idle'; this.ws = null; if (!quiet && !make) this.fail(msg || 'Could not connect'); } ok(v); };
      this.dial(`&n=${encodeURIComponent(this.name)}&c=${encodeURIComponent(char || 'crane')}&m=${make}`);
    });
  }
  dial(extra = '') {
    let ws; const r = this.race; this.synced = !r || !!r.over;
    try { ws = new WebSocket(`${this.base.replace(/^http/, 'ws')}/r/${this.code}?k=${this.tok}&v=${NET_V}${extra}${r ? `&r=${r.seed}&i=${this.seen}` : ''}`); } catch { return this.down(ws); }
    this.ws = ws; this.heard = mono(); clearInterval(this.tick); this.tick = setInterval(() => this.beat(ws), 500);
    ws.onmessage = (e) => { if (ws !== this.ws) return; this.heard = mono(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m[0] === 'hi') ws.hi = true; try { this.take(m); } catch (x) { console.error(x); } };
    ws.onclose = (e) => { if (ws === this.ws) this.down(ws, e.code); };
    ws.onerror = () => {};
  }
  // Keep-alive, clock pings and noticing a dead line.
  beat(ws) {
    if (ws !== this.ws) return clearInterval(this.tick);
    const t = mono(), quiet = t - this.heard, racing = !!this.race && !this.race.over;
    if (ws.readyState === 0 ? quiet > 6000 : quiet > (racing ? 5000 : 40000)) { try { ws.close(); } catch {} return this.down(ws); }
    if (ws.readyState > 1) return this.down(ws); // closing, and the other side does not answer
    if (ws.readyState !== 1) return;
    if (racing || this.burst > 0) { if (this.burst > 0 || t - (this.tPing || 0) > 3000) { this.tPing = t; this.burst--; this.send(['ping', t]); } }
    else if (t - (this.tPing || 0) > 20000) { this.tPing = t; ws.send('ping'); }
  }
  down(ws, code) {
    if (ws && ws !== this.ws) return;
    this.ws = null; clearInterval(this.tick);
    if (this.opened) return this.opened(false, this.why);
    if (!this.want) return;
    if (ws?.hi || !this.tDown) this.tDown = mono();
    // Same seat for ten seconds; after that the race goes on without us.
    if (code === 4001 || code === 4000 || mono() - this.tDown > RETRY_MS) { this.want = false; this.status = 'closed'; this.race && (this.race.lost = true); this.players = []; this.tDown = 0; return this.emit('closed', { message: 'Connection lost' }); }
    this.status = 'reconnecting'; this.emit('status', this.status);
    this.tRe = setTimeout(() => { if (this.want && !this.ws) this.dial(); }, 700);
  }
  take(m) {
    switch (m[0]) {
      case 'hi': this.me = m[1]; if (!this.pings.length) this.off = m[2] - mono(); this.status = 'online'; this.tDown = 0; this.burst = 6; this.opened?.(true); this.emit('status', this.status); break;
      case 'err': this.why = m[1]; if (!this.opened) this.emit('error', { message: m[1] }); break;
      case 'pong': {
        const t = mono(), rtt = t - m[1]; this.pings.push([rtt, m[2] - (t + m[1]) / 2]); if (this.pings.length > 10) this.pings.shift();
        const b = this.pings.reduce((a, c) => (c[0] < a[0] ? c : a)); this.off = b[1]; this.rtt = b[0]; break; }
      case 'room': {
        const r = m[1]; this.host = r.host; this.players = r.p.map(([id, name, char, ready, on, racing]) => ({ id, name, char, ready: !!ready, away: !on, racing: !!racing, host: id === r.host, me: id === this.me }));
        this.emit('room', { code: r.code, public: r.pub, racing: r.phase !== 'lobby', autoStart: r.auto, players: this.players, settings: r.set }); break; }
      case 'start': {
        const s = m[1]; this.synced = true; this.q = []; this.sent = []; this.seen = 0; this.burst = 6;
        this.race = { seed: s.seed, startIn: s.wait, settings: s.set, me: this.me, at: 0, grid: s.grid.map((g) => ({ id: g.id, name: g.name, char: g.char, skill: g.skill, kind: g.id < 0 ? 'ai' : g.id === this.me ? 'human' : 'remote' })) };
        this.emit('start', this.race); break; }
      case 'resume': if (m[1] >= 0 && m[1] < this.sent.length) this.send(['x', 0, [], this.sent.slice(m[1]), m[1]]); this.synced = true; break;
      case 'go': if (this.race) { this.race.at = m[1]; this.emit('go', { startIn: m[1] - this.now() }); } break;
      case 'own': this.host = m[2]; this.q.push(m); break;
      case 'x': if (m[5] > this.seen) this.seen = m[5]; this.push(m); break;
      case 'log': this.seen = m[2]; for (const [slot, e] of m[1]) if (slot !== this.me) this.push(['x', slot, 0, [], [e], 0]); break;
      case 'final': if (this.race) this.race.over = true; this.q.push(m); this.emit('final', { rows: m[1] }); break;
    }
  }
  // While the tab sleeps, old positions are thrown away and only events pile up.
  push(m) { if (this.q.length > 400) this.q = this.q.filter((a) => a[0] !== 'x' || a[4].length); this.q.push(m); }
}
