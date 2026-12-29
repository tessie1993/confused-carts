// Local server with the same rules as the Worker: node server/dev.mjs [--port 8788] [--lag 100] [--jitter 30] [--drop 0.02] [--db scores.sqlite]
// --lag is the round trip per player in ms, --drop the share of position snapshots thrown away.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { WebSocketServer } from 'ws';
import { Room, Hub, CORS, goodCode } from './logic.js';

export function startServer({ port = 0, lag = 0, jitter = 0, drop = 0, db = ':memory:' } = {}) {
  const sqlite = new DatabaseSync(db), hub = new Hub((q, ...a) => sqlite.prepare(q).all(...a)), rooms = new Map();
  const stats = { in: 0, out: 0, bytesIn: 0, bytesOut: 0, dropped: 0, saves: 0, wakes: 0, hub: 0, http: 0, sockets: 0 };
  const lagOf = () => (Array.isArray(lag) ? lag[0] + Math.random() * (lag[1] - lag[0]) : lag);
  // In-order late delivery, like TCP on a phone. Position data can be lost, events cannot.
  const wire = (ms, fn) => { let last = 0; return (s) => {
    if (drop && s.startsWith('["x"') && Math.random() < drop) { const m = JSON.parse(s), k = m.length === 5 ? 2 : 3; if (m[k].length) { m[k] = []; stats.dropped++; s = JSON.stringify(m); } }
    if (!ms && !jitter) return fn(s);
    last = Math.max(last, performance.now() + ms + Math.random() * jitter); setTimeout(fn, last - performance.now(), s); }; };
  const roomOf = (code) => {
    let o = rooms.get(code); if (o) return o;
    o = { socks: new Map(), timer: null }; rooms.set(code, o);
    o.room = new Room({
      now: Date.now, send: (slot, s) => o.socks.get(slot)?.tx(s), close: (slot, c) => { o.socks.get(slot)?.close(c); o.socks.delete(slot); },
      save: (S) => { stats.saves++; if (!S && !o.socks.size) { clearTimeout(o.timer); rooms.delete(code); } },
      wake: (t) => { if (t === o.at) return; o.at = t; stats.wakes++; clearTimeout(o.timer); if (t) o.timer = setTimeout(() => { o.at = 0; o.room.tick(); o.room.plan(); }, Math.max(0, t - Date.now()) + 1); },
      hub: (i) => { stats.hub++; hub.room(i); },
    });
    return o;
  };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); let b = ''; stats.http++;
    req.on('data', (d) => { if (b.length < 3000) b += d; });
    req.on('end', async () => {
      if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
      const r = await hub.http(req.method, u.pathname, Object.fromEntries(u.searchParams), b, req.socket.remoteAddress);
      res.writeHead(r.status, CORS); res.end(JSON.stringify(r.body));
    });
  });
  const wss = new WebSocketServer({ noServer: true });
  srv.on('upgrade', (req, sock, head) => {
    const u = new URL(req.url, 'http://x'), code = u.pathname.slice(3); if (!u.pathname.startsWith('/r/') || !goodCode(code)) return sock.destroy();
    wss.handleUpgrade(req, sock, head, (ws) => {
      stats.sockets++;
      const q = Object.fromEntries(u.searchParams), o = roomOf(code), ms = lagOf() / 2;
      const r = o.room.join({ code, tok: q.k, name: q.n, char: q.c, make: q.m, v: q.v || 0 });
      if (r.err) { ws.send(JSON.stringify(['err', r.err])); ws.close(4001, 'refused'); if (!o.room.S) rooms.delete(code); return; }
      const slot = r.slot; ws.tx = wire(ms, (s) => { stats.out++; stats.bytesOut += s.length; if (ws.readyState === 1) ws.send(s); });
      const rx = wire(ms, (s) => { if (o.socks.get(slot) === ws) o.room.message(slot, s); });
      const old = o.socks.get(slot); o.socks.set(slot, ws); old?.close(4000);
      ws.on('message', (d) => { const s = d.toString(); stats.in++; stats.bytesIn += s.length; if (s === 'ping') return ws.tx('pong'); rx(s); });
      ws.on('close', () => { if (o.socks.get(slot) === ws) { o.socks.delete(slot); o.room.drop(slot); } });
      ws.on('error', () => {});
      o.room.joined(slot, q.r, q.i);
    });
  });
  return new Promise((ok) => srv.listen(port, () => ok({ port: srv.address().port, url: 'http://localhost:' + srv.address().port, rooms, hub, stats, close: () => { for (const c of wss.clients) c.terminate(); for (const o of rooms.values()) clearTimeout(o.timer); srv.close(); } })));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const s = await startServer({ port: +arg('port', 8788), lag: +arg('lag', 0), jitter: +arg('jitter', 0), drop: +arg('drop', 0), db: arg('db', ':memory:') });
  console.log('Confused Carts server on ' + s.url);
}
