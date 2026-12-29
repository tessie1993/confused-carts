// Cloudflare Worker: one Durable Object per room, one ("hub") for the open-room list and the leaderboards.
import { DurableObject } from 'cloudflare:workers';
import { Room, Hub, CORS, goodCode } from './logic.js';

export default {
  async fetch(req, env) {
    const u = new URL(req.url), room = u.pathname.match(/^\/r\/([A-Z]{4})$/);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (room) {
      if (req.headers.get('Upgrade') !== 'websocket' || !goodCode(room[1])) return new Response('{}', { status: 426, headers: CORS });
      return env.ROOM.getByName(room[1]).fetch(req);
    }
    if (u.pathname === '/hello') return Response.json({ ok: true, game: 'confused-carts', v: 1 }, { headers: CORS });
    if (!['/new', '/quick', '/board', '/score'].includes(u.pathname)) return new Response('{}', { status: 404, headers: CORS });
    if (+req.headers.get('Content-Length') > 2000) return new Response('{}', { status: 413, headers: CORS });
    const r = await env.HUB.getByName('hub').http(req.method, u.pathname, Object.fromEntries(u.searchParams), req.method === 'POST' ? (await req.text()).slice(0, 2000) : '', req.headers.get('CF-Connecting-IP') || '');
    return new Response(JSON.stringify(r.body), { status: r.status, headers: CORS });
  },
};

export class HubDO extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.hub = new Hub((q, ...a) => ctx.storage.sql.exec(q, ...a).toArray()); }
  http(...a) { return this.hub.http(...a); }
  room(i) { this.hub.room(i); }
}

export class RoomDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.socks = new Map(); this.alarmAt = 0;
    // The keep-alive in the lobby is answered without waking this object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get('room');
      this.alarmAt = (await ctx.storage.getAlarm()) || 0;
      this.room = new Room({
        now: () => Date.now(),
        send: (slot, s) => { try { this.socks.get(slot)?.send(s); } catch {} },
        close: (slot, code) => { try { this.socks.get(slot)?.close(code); } catch {} this.socks.delete(slot); },
        save: (S) => { if (S) ctx.storage.put('room', S); else ctx.storage.delete('room'); },
        wake: (t) => { if (t === this.alarmAt) return; this.alarmAt = t; if (t) ctx.storage.setAlarm(t); else ctx.storage.deleteAlarm(); },
        hub: (i) => ctx.waitUntil(env.HUB.getByName('hub').room(i).catch(() => {})),
      }, saved);
      for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a && ws.readyState === 1) this.socks.set(a.slot, ws); }
      // A restart (new version) takes the sockets with it: whoever has none gets the usual grace time to come back.
      for (const p of this.room.S?.p || []) if (p.on && !this.socks.has(p.slot)) this.room.drop(p.slot);
    });
  }
  fetch(req) {
    const u = new URL(req.url), q = Object.fromEntries(u.searchParams), [client, ws] = Object.values(new WebSocketPair());
    const r = this.room.join({ code: u.pathname.slice(3), tok: q.k, name: q.n, char: q.c, make: q.m, v: q.v || 0 });
    if (r.err) { ws.accept(); ws.send(JSON.stringify(['err', r.err])); ws.close(4001, 'refused'); return new Response(null, { status: 101, webSocket: client }); }
    this.ctx.acceptWebSocket(ws); const id = crypto.randomUUID(); ws.serializeAttachment({ slot: r.slot, id });
    const old = this.socks.get(r.slot); this.socks.set(r.slot, ws); if (old) try { old.close(4000, 'replaced'); } catch {}
    this.room.joined(r.slot, q.r, q.i);
    return new Response(null, { status: 101, webSocket: client });
  }
  mine(ws) { const a = ws.deserializeAttachment(), b = a && this.socks.get(a.slot); return b && b.deserializeAttachment()?.id === a.id ? a.slot : -1; }
  webSocketMessage(ws, m) { const s = this.mine(ws); if (s >= 0) this.room.message(s, m); }
  webSocketClose(ws) { const s = this.mine(ws); try { ws.close(1000); } catch {} if (s >= 0) { this.socks.delete(s); this.room.drop(s); } }
  webSocketError(ws) { this.webSocketClose(ws); }
  alarm() { this.alarmAt = 0; this.room.tick(); this.room.plan(); }
}
