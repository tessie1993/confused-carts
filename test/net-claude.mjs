// A stand-in for the page's own room and db on claude.ai: presence only, late, coalesced and sometimes lost.
import { sleep } from './net-lib.mjs';

export class FakeClaude { // one artifact page; every use() is another viewer
  constructor() { this.rooms = new Map(); this.docs = new Map(); this.n = 0; this.max = 0; this.sends = 0; }
  viewer({ lag = 40, jitter = 30, loss = 0.02, noRoom = false, noDb = false } = {}) {
    const W = this, peer = 'peer' + (++this.n) + Math.random().toString(36).slice(2, 8), v = { peer, cut: false, rooms: [] };
    const freeze = (o) => { if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
    const open = (name) => {
      if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name)) return Promise.reject({ code: 'invalid_argument' });
      let R = W.rooms.get(name); if (!R) W.rooms.set(name, (R = new Map())); const me = { v, name, count: 0, mine: {}, seen: new Map(), subs: [], dead: false, last: [] };
      const snap = () => (me.last = Object.freeze([...me.seen].map(([p, presence]) => Object.freeze({ peer: p, by: null, isMe: p === peer, sameTab: p === peer, kind: 'viewer', guest: false, presence, updatedAt: Date.now() }))));
      const change = () => { if (me.wait) return; me.wait = setTimeout(() => { me.wait = 0; const peers = snap(); for (const f of me.subs) f({ peers, joined: [], left: [], updated: [] }); }, 16); };
      me.take = (p, pr) => { if (me.dead) return; if (pr) me.seen.set(p, pr); else me.seen.delete(p); snap(); change(); };
      const flush = () => { me.timer = 0; if (me.dead || v.cut) return; if (v.lose && me.count++ % v.lose[1] < v.lose[0]) return; W.sends++; const s = JSON.stringify(me.mine); W.max = Math.max(W.max, s.length); for (const o of R.values()) if (o !== me && !o.v.cut && Math.random() >= loss) setTimeout(() => R.get(peer) === me && !v.cut && o.take(peer, freeze(JSON.parse(s))), lag + Math.random() * jitter); };
      me.flush = flush; me.R = R; R.set(peer, me); me.seen.set(peer, {}); for (const o of R.values()) if (o !== me) me.seen.set(o.v.peer, freeze(structuredClone(o.mine))); v.rooms.push(me);
      const again = setInterval(flush, 700); // the platform re-asserts now and then
      me.off = () => { if (me.dead) return; me.dead = true; clearInterval(again); R.delete(peer); for (const o of R.values()) setTimeout(() => o.take(peer, null), lag); };
      return new Promise((ok) => setTimeout(() => { change(); ok({ name, peers: () => me.last, connected: () => !v.cut, emit: () => Promise.reject({ code: 'not_permitted' }), on: () => () => {},
        presence(patch) { const m = { ...me.mine, ...structuredClone(patch) }; for (const k in m) if (m[k] === null) delete m[k]; if (Buffer.byteLength(JSON.stringify(m)) > 4096) { W.over = JSON.stringify(m); return Promise.reject({ code: 'invalid_argument' }); } me.mine = m; me.seen.set(peer, freeze(structuredClone(m))); snap(); if (!me.timer) me.timer = setTimeout(flush, 33); return Promise.resolve(); },
        onPeers(f) { me.subs.push(f); change(); return () => { me.subs = me.subs.filter((q) => q !== f); }; }, onConnection(f) { me.conn = f; f(true); return () => {}; }, leave() { me.off(); return Promise.resolve(); } }); }, lag));
    };
    v.offline = (b) => { v.cut = b; for (const m of v.rooms) if (!m.dead) { m.conn?.(!b); if (b) { for (const o of m.R.values()) if (o !== m) setTimeout(() => o.take(peer, null), 600); } else { for (const o of m.R.values()) if (o !== m) m.take(o.v.peer, structuredClone(o.mine)); m.flush(); } } };
    v.lossy = (n, of) => { v.lose = [n, of]; }; // of every `of` updates, `n` in a row reach nobody
    v.gone = () => v.rooms.forEach((m) => m.off());
    const doc = (id, d) => ({ id, exists: !!d, data: () => d }), query = (fs = [], by, n = 1e3) => ({ where: (f, o, x) => query([...fs, [f, x]], by, n), orderBy: (f, d) => query(fs, [f, d], n), limit: (m) => query(fs, by, m), get: async () => { let a = [...W.docs].filter(([, d]) => fs.every(([f, x]) => d[f] === x)); if (by) a.sort((p, q) => (by[1] === 'desc' ? -1 : 1) * (p[1][by[0]] - q[1][by[0]])); return { docs: a.slice(0, n).map(([i, d]) => doc(i, d)) }; } });
    const db = { collection: () => query(), doc: (p) => { const id = p.split('/')[1]; if (!/^scores\/[\w.~:@+-]+$/.test(p)) throw new TypeError(p); return { id, get: async () => doc(id, W.docs.get(id)), set: async (d) => { W.docs.set(id, structuredClone(d)); } }; } };
    v.use = async (n) => { await sleep(20); return n === 'room' ? (noRoom ? null : { join: open }) : n === 'db' ? (noDb ? null : db) : null; };
    return v;
  }
}
