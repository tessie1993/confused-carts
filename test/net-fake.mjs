// A clock that runs as fast as the machine can, and a network inside the process, so that whole online races can be
// run through server/worker.js (with a stand-in for Cloudflare's runtime), server/dev.mjs, or the page's own room.
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

/* ---------- time ---------- */
const later = globalThis.setImmediate, base = Date.now();
let now = 0, ids = 1; const queue = [], live = new Map();
const push = (t) => { let i = queue.length; queue.push(t); while (i) { const p = (i - 1) >> 1; if (queue[p].at < t.at || (queue[p].at === t.at && queue[p].id < t.id)) break; queue[i] = queue[p]; i = p; } queue[i] = t; };
const pop = () => { const top = queue[0], t = queue.pop(); if (queue.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= queue.length) break; const d = queue[c + 1]; if (d && (d.at < queue[c].at || (d.at === queue[c].at && d.id < queue[c].id))) c++; if (t.at < queue[c].at || (t.at === queue[c].at && t.id < queue[c].id)) break; queue[i] = queue[c]; i = c; } queue[i] = t; } return top; };
const timer = (fn, ms, args, every) => { const t = { id: ids++, at: now + Math.max(every ? 1 : 0, +ms || 0), fn, args, every: every ? Math.max(1, ms) : 0 }; live.set(t.id, t); push(t); return t.id; };
globalThis.setTimeout = (fn, ms, ...a) => timer(fn, ms, a, false);
globalThis.setInterval = (fn, ms, ...a) => timer(fn, ms, a, true);
globalThis.clearTimeout = globalThis.clearInterval = (id) => live.delete(id);
performance.now = () => now;
Date.now = () => base + Math.floor(now);
export const time = () => now;
/** Run until `done()` is true. Throws after `limit` ms of pretended time. */
export async function run(done, limit, what) {
  const end = now + limit;
  while (!done()) {
    const t = queue.length && pop(); if (!t || t.at > end) throw new Error('timeout: ' + what);
    if (live.get(t.id) !== t) continue;
    now = Math.max(now, t.at); if (t.every) { t.at = now + t.every; push(t); } else live.delete(t.id);
    t.fn(...t.args); await new Promise((ok) => later(ok));
  }
}
export const pass = (ms) => { let over = false; setTimeout(() => { over = true; }, ms); return run(() => over, ms + 1, 'pass'); };

/* ---------- the wire ---------- */
export const wire = { lag: 120, jitter: 40, sent: 0, bytesUp: 0, down: 0, bytesDown: 0, sockets: new Set(), lose: 0 };
// in order, like TCP
const line = () => { let last = 0; return (fn) => { last = Math.max(last + 0.01, now + wire.lag / 2 + Math.random() * wire.jitter); setTimeout(fn, last - now); }; };

class Client { // what the page sees
  constructor(url) {
    this.readyState = 0; this.bufferedAmount = 0; this.url = new URL(url.replace(/^ws/, 'http')); this.up = line(); this.downward = line(); this.cut = false; this.x = 0;
    this.server = null; wire.sockets.add(this);
    this.up(() => wire.connect(this));
  }
  send(s) {
    if (this.readyState !== 1 || this.cut) return;
    wire.sent++; wire.bytesUp += s.length;
    // two in a row lost: what TCP cannot lose (events) stays, the positions go, as with dev.mjs --drop
    if (wire.lose && s.startsWith('["x"') && this.x++ % wire.lose < 2) { const m = JSON.parse(s); m[2] = []; s = JSON.stringify(m); }
    this.up(() => this.server?.receive(s));
  }
  // from the server side
  deliver(s) { wire.down++; wire.bytesDown += s.length; this.downward(() => { if (this.readyState === 1 && !this.cut) this.onmessage?.({ data: s }); }); }
  open() { this.downward(() => { if (this.readyState === 0) { this.readyState = 1; this.onopen?.(); } }); }
  closed(code = 1006) { this.downward(() => { if (this.readyState === 3) return; this.readyState = 3; wire.sockets.delete(this); this.onclose?.({ code }); }); }
  close(code = 1000) { if (this.readyState >= 2) return; this.readyState = 2; this.up(() => this.server?.gone(code)); this.closed(code); }
}
globalThis.WebSocket = Client;
globalThis.fetch = async (url, o = {}) => { await new Promise((ok) => setTimeout(ok, wire.lag / 2)); const r = await wire.http(new URL(url), o.method || 'GET', o.body || ''); return { json: async () => r }; };
/** The line of one phone goes dead for `ms`: nothing passes, nobody is told at once. */
export async function cutLine(net, ms) { const dial = net.dial; net.ws.cut = true; net.dial = () => { net.tRe = setTimeout(() => net.down(null), 700); }; const ws = net.ws; ws.close(); ws.server?.gone(1006); await pass(ms); net.dial = dial; }

/* ---------- Cloudflare, as far as worker.js uses it ---------- */
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'cloudflare:workers') return { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true };
    if (ctx.parentURL?.endsWith('/server/dev.mjs') && (spec === 'ws' || spec === 'node:http')) return { url: 'data:text/javascript,' + encodeURIComponent(spec === 'ws' ? 'export const WebSocketServer = globalThis.__WSS;' : 'export default globalThis.__http;'), shortCircuit: true };
    return next(spec, ctx);
  },
});
export const cf = { requests: 0, wsIn: 0, alarms: 0, rows: 0, errors: [] };
async function cloudflare() {
  const RealResponse = globalThis.Response;
  globalThis.Response = class { constructor(body, o = {}) { this.body = body; this.status = o.status || 200; this.webSocket = o.webSocket; } static json(v, o) { return new this(JSON.stringify(v), o); } };
  globalThis.WebSocketRequestResponsePair = class { constructor(q, a) { this.q = q; this.a = a; } };
  // one socket of a pair on each side
  globalThis.WebSocketPair = class {
    constructor() {
      const server = { readyState: 1, client: null, attachment: null, owner: null, accepted: false, early: [],
        send(s) { if (this.readyState !== 1) throw new Error('closed'); if (this.client) this.client.deliver(s); else this.early.push(s); },
        close(code) { if (this.readyState !== 1) return; this.readyState = 3; this.closeCode = code; this.client?.closed(code); this.owner?.later(this); },
        accept() {}, serializeAttachment(a) { this.attachment = structuredClone(a); }, deserializeAttachment() { return this.attachment; },
        receive(s) { if (this.readyState === 1) this.owner?.message(this, s); },
        gone() { if (this.readyState !== 1) return; this.readyState = 3; this.owner?.later(this); } };
      this[0] = { server }; this[1] = server;
    }
  };
  const mod = await import('../server/worker.js'), rooms = new Map(); let hub;
  const stub = (name) => {
    let r = rooms.get(name); if (r) return r;
    const store = new Map(), socks = []; let alarm = 0, alarmId = 0, object = null, auto = null, starting = null;
    r = {
      evict() { object = null; starting = null; }, // hibernation, or a new version: memory goes, storage and sockets stay
      get object() { return object; }, store,
      ctx: {
        storage: { get: async (k) => structuredClone(store.get(k)), put: async (k, v) => { cf.rows++; store.set(k, structuredClone(v)); }, delete: async (k) => { cf.rows++; store.delete(k); }, getAlarm: async () => alarm || null,
          setAlarm(t) { cf.rows++; alarm = t; clearTimeout(alarmId); alarmId = setTimeout(async () => { alarm = 0; cf.requests++; const o = await r.wake(); o.alarm(); }, Math.max(0, t - Date.now())); }, deleteAlarm() { alarm = 0; clearTimeout(alarmId); } },
        setWebSocketAutoResponse(p) { auto = p; }, blockConcurrencyWhile(f) { starting = f(); return starting; }, waitUntil(p) { p.catch?.((e) => cf.errors.push(e)); },
        acceptWebSocket(ws) { ws.accepted = true; ws.owner = r; socks.push(ws); }, getWebSockets: () => socks.filter((w) => w.readyState === 1),
      },
      async wake() { if (!object) { object = new mod.RoomDO(r.ctx, env); } await starting; return object; },
      async fetch(req) { const o = await r.wake(); return o.fetch(req); },
      async message(ws, s) { if (auto && s === auto.q) return ws.send(auto.a); cf.wsIn++; const o = await r.wake(); try { o.webSocketMessage(ws, s); } catch (e) { cf.errors.push(e); } },
      later(ws) { setTimeout(async () => { const i = socks.indexOf(ws); if (i >= 0) socks.splice(i, 1); const o = await r.wake(); o.webSocketClose(ws); }, 1); },
    };
    rooms.set(name, r); return r;
  };
  const env = {
    ROOM: { getByName: stub },
    HUB: { getByName: () => { if (!hub) { const db = new DatabaseSync(':memory:'); const o = new mod.HubDO({ storage: { sql: { exec: (q, ...a) => { const rows = db.prepare(q).all(...a); if (!/^\s*SELECT/i.test(q)) cf.rows++; return { toArray: () => rows }; } } } }, env); hub = { http: async (...a) => { cf.requests++; return o.http(...a); }, room: async (i) => { cf.requests++; o.room(i); } }; } return hub; } },
  };
  const worker = mod.default;
  const headers = (h) => ({ get: (k) => h[k.toLowerCase()] ?? null });
  wire.connect = async (c) => {
    cf.requests++;
    const res = await worker.fetch({ url: c.url.href, method: 'GET', headers: headers({ upgrade: 'websocket' }) }, env), ws = res.webSocket?.server;
    if (!ws) return c.closed(1006);
    c.server = ws; ws.client = c; c.open(); for (const s of ws.early) c.deliver(s); if (ws.readyState !== 1) c.closed(ws.closeCode);
  };
  wire.http = async (u, method, body) => { const res = await worker.fetch({ url: u.href, method, headers: headers({ 'content-length': String(body.length), 'cf-connecting-ip': '10.0.0.' + (cf.requests % 250) }), text: async () => body }, env); return JSON.parse(res.body); };
  return { url: 'http://cf.test', evict: (code) => rooms.get(code)?.evict(), room: (code) => rooms.get(code)?.object?.room, rooms, restore: () => { globalThis.Response = RealResponse; } };
}

/* ---------- server/dev.mjs with a pretended http and ws ---------- */
async function dev() {
  let handler, upgrade;
  globalThis.__http = { createServer: (h) => { handler = h; return { on: (e, f) => { if (e === 'upgrade') upgrade = f; }, listen: (p, ok) => later(ok), address: () => ({ port: 8788 }), close() {} }; } };
  globalThis.__WSS = class {
    constructor() { this.clients = new Set(); }
    handleUpgrade(req, sock, head, ok) {
      const on = {}, ws = { readyState: 1, on: (e, f) => { on[e] = f; }, send: (s) => sock.client.deliver(s), close: (code) => { if (ws.readyState !== 1) return; ws.readyState = 3; sock.client.closed(code); setTimeout(() => on.close?.(), 1); }, terminate() { ws.close(1006); } };
      sock.client.server = { receive: (s) => { if (ws.readyState === 1) on.message?.(Buffer.from(s)); }, gone: () => { if (ws.readyState !== 1) return; ws.readyState = 3; on.close?.(); } };
      sock.client.open(); this.clients.add(ws); ok(ws);
    }
  };
  const { startServer } = await import('../server/dev.mjs'), s = await startServer();
  wire.connect = (c) => upgrade({ url: c.url.pathname + c.url.search }, { client: c, destroy: () => c.closed(1006) }, null);
  wire.http = (u, method, body) => new Promise((ok) => {
    const on = {}; handler({ url: u.pathname + u.search, method, socket: { remoteAddress: '10.0.0.' + ((wire.sent + Math.floor(Math.random() * 200)) % 250) }, on: (e, f) => { on[e] = f; if (e === 'end') later(() => { if (body) on.data?.(body); on.end(); }); } }, { writeHead() {}, end: (t) => ok(t ? JSON.parse(t) : null) });
  });
  return { url: 'http://dev.test', evict() {}, room: (code) => s.rooms.get(code)?.room, rooms: s.rooms, restore() {} };
}
export const startFake = (kind) => (kind === 'dev' ? dev() : cloudflare());
