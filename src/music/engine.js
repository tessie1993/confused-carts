// The player: asks the renderer for pieces, keeps their stems packed, and plays them in step. Layers follow the race;
// changes of piece fall on the bar line. Main thread work is cut into jobs of about a millisecond.
import { SR, unpack } from './mix.js';
const CODE = typeof __MUSIC_CODE__ === 'undefined' ? '' : __MUSIC_CODE__; // the renderer as text, from build.mjs
let VER = 7; for (let i = 0; i < CODE.length; i++) VER = Math.imul(VER ^ CODE.charCodeAt(i), 16777619); // names this build for the renderer's shelf of finished pieces
const BUDGET = 50e6, LOOK = 2.6, FADE = 64;
const clamp = (x, a = 0, b = 1) => (x > a ? (x < b ? x : b) : a), ramp = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const FLAT = { base: 1, drums: 1, drive: 1, lead: 1, choir: 1 };

/* ---------- one piece being played ---------- */
class Deck {
  constructor(m, piece, o = {}) {
    const c = m.ctx; this.m = m; this.p = piece; this.once = piece.meta.from === null; this.pos = 0; this.t = null; this.jobs = []; this.src = new Set(); this.log = []; this.jump = null; this.dead = false; this.flat = o.flat; this.hold = o.hold;
    this.g = c.createGain(); this.g.gain.value = o.gain ?? 1; this.g.connect(m.lp); this.pos = Math.round((o.from || 0) * SR); this.lg = {}; this.lv = {};
    for (const l of piece.meta.layers) { const g = c.createGain(); g.gain.value = this.lv[l] = o.flat ? 1 : m.want[l]; g.connect(this.g); this.lg[l] = g; }
    this.arm();
  }
  // Decode the first stretch ahead of time, so a start can follow the starting signal at once.
  arm() { const { chunk, end } = this.p.meta; this.first = this.cut(this.pos, Math.min((Math.floor(this.pos / chunk) + 1) * chunk, end), !this.pos, 0); }
  avail() { return this.p.done ? this.p.meta.end : Math.max(0, this.p.n) * this.p.meta.chunk; }
  start(t) {
    this.go(this.first, t); this.log.push({ t, a: this.pos, b: this.first.b }); this.t = t + (this.first.b - this.pos) / SR; this.pos = this.first.b; this.first = null; this.t0 = t; this.sched();
  }
  // Prepares samples [a, b) of every layer as jobs; the end overlaps the next stretch by FADE samples.
  cut(a, b, head, last) {
    const { chunk, layers } = this.p.meta, i = Math.floor(a / chunk), s = { a, b, bufs: [], left: 0, at: null }, data = this.p.chunks[i]; if (!data) return s;
    layers.forEach((l, k) => {
      const d = data[k]; if (!d || (!d[0] && !d[1])) return; const slot = [l, null]; s.bufs.push(slot);
      for (const ch of [0, 1]) if (d[ch]) { s.left++; this.jobs.push(() => {
        const x = (slot[1] ||= new AudioBuffer({ length: chunk + FADE, sampleRate: SR, numberOfChannels: 2 })).getChannelData(ch); unpack(d[ch], x); const p = a - i * chunk, q = b - i * chunk;
        if (!head) for (let j = 0; j < FADE; j++) x[p + j] *= (j + 0.5) / FADE; const f = last || FADE; for (let j = 0; j < f && q + j < x.length; j++) x[q + j] *= last ? 0.6 * (1 - j / f) ** 2 : 1 - (j + 0.5) / FADE;
        if (!--s.left && s.at !== null) this.fire(s);
      }); }
    });
    s.off = a - i * chunk; s.len = Math.min(b - a + (last || FADE), chunk + FADE - s.off); return s;
  }
  go(s, t) { s.at = t; if (!s.left) this.fire(s); }
  fire(s) {
    if (this.dead) return; const c = this.m.ctx, late = Math.max(0, c.currentTime - s.at);
    if (late < s.len / SR) for (const [l, buf] of s.bufs) { const n = c.createBufferSource(); n.buffer = buf; n.connect(this.lg[l]); n.start(Math.max(s.at, 0), s.off / SR + late, s.len / SR - late); this.src.add(n); n.onended = () => { n.disconnect(); this.src.delete(n); }; } s.bufs = null;
  }
  // Queue the next stretch while there is less than LOOK seconds of music ahead.
  sched() {
    const M = this.p.meta, c = this.m.ctx, now = c.currentTime; if (this.t === null || this.dead || this.over) return;
    if (this.t < now - 0.05) { // the page was stuck: go on at the same place in the bar
      const miss = Math.ceil((now + 0.06 - this.t) / (M.bar / SR)); this.t += miss * M.bar / SR;
    }
    while (this.t < now + LOOK && this.jobs.length < 24) {
      const av = this.avail(); if (M.seam && this.pos >= M.seam[0]) this.pos += M.seam[1] - M.seam[0];
      if (this.once && this.pos >= M.end) { this.over = true; this.t0end = this.t; return; }
      if (this.jump && this.pos >= this.jump[0]) { const [at, to] = this.jump; this.jump = null; this.m.stats.folds++; if (at + FADE < av) { const b = Math.min(av, at + Math.round(0.45 * SR), (Math.floor(at / M.chunk) + 1) * M.chunk + FADE), s = this.cut(at, at + 1, false, b - at - 1); this.go(s, this.t); } this.pos = to; }
      let b = (Math.floor(this.pos / M.chunk) + 1) * M.chunk; if (M.seam) b = Math.min(b, M.seam[0]); if (this.once) b = Math.min(b, M.end);
      if (!this.p.done && !this.once && !this.jump && av < b + (Math.ceil(M.bar / M.chunk) + 1) * M.chunk) { // the renderer is behind: wait, then repeat the last bars
        if (this.t > now + 1.1 && av >= b) return;
        const last = Math.floor((av - 0.35 * SR) / M.bar), k = Math.ceil(this.pos / M.bar - 1e-6); if (k <= last && last > 0) { const back = last >= 8 ? 8 : last >= 4 ? 4 : last; this.jump = [Math.round(last * M.bar), Math.round((last - back) * M.bar)]; }
      }
      if (this.jump) b = Math.min(b, this.jump[0]); if (b <= this.pos) continue; if (av < b) { if (this.t > now + 0.3) return; this.m.stats.gaps++; this.t = now + 0.35; return; }
      const s = this.cut(this.pos, b, false, 0); this.go(s, this.t); this.log.push({ t: this.t, a: this.pos, b }); if (this.log.length > 24) this.log.shift(); this.t += (b - this.pos) / SR; this.pos = b;
    }
  }
  // Time of the first bar line at or after t (or a beat, for short waits).
  bar(t, unit = this.p.meta.bar) { for (const s of this.log) { const e = s.t + (s.b - s.a) / SR; if (e <= t) continue; const x = s.a + Math.max(0, t - s.t) * SR, k = Math.ceil(x / unit - 1e-6), at = s.t + (k * unit - s.a) / SR; if (at <= e + 1e-6) return Math.max(at, t); } return null; }
  where(t = this.m.ctx.currentTime) { for (const s of this.log) if (t >= s.t && t < s.t + (s.b - s.a) / SR) return s.a + (t - s.t) * SR; return null; }
  layers(w, tc) { if (this.flat) return; for (const l in this.lg) if (Math.abs(w[l] - this.lv[l]) > 0.012) { this.lv[l] = w[l]; this.lg[l].gain.setTargetAtTime(w[l], this.m.ctx.currentTime, tc); } }
  end(t, fade = 0.12) {
    if (this.endT !== undefined && this.endT <= t) return; const c = this.m.ctx; t = Math.max(t, c.currentTime); this.endT = t; this.over = true; this.g.gain.cancelScheduledValues(t); this.g.gain.setValueAtTime(this.g.gain.value, t); this.g.gain.setTargetAtTime(0, t, fade / 2.5);
    const off = t + fade * 2.2; for (const n of this.src) { try { n.stop(off); } catch { /* ended */ } } this.killT = off + 0.05; if (fade < 0.02) this.kill();
  }
  kill() { this.dead = true; this.jobs.length = 0; for (const n of this.src) { try { n.stop(); } catch { /* ended */ } n.disconnect(); } this.src.clear(); this.g.disconnect(); }
}

export class Music {
  // ctx may come later (attach): rendering starts before the first touch.
  constructor(ctx, out, o = {}) {
    this.ctx = null; this.pieces = new Map(); this.decks = []; this.wish = []; this.want = { ...FLAT }; this.st = { speed: 0, boost: false, place: 1, air: false, final: false, cut: 0 }; this.next = null; this.lift = null; this.lite = !!o.lite; this.calm = false; this.big = 0; this.err = null; this.use = 0;
    this.stats = { folds: 0, gaps: 0, tick: 0, late: 0, done: {} }; const nav = typeof navigator === 'undefined' ? {} : navigator; this.cores = o.cores ?? (nav.hardwareConcurrency || 4); if (this.cores <= 2 || nav.deviceMemory <= 2) this.lite = true;
    if (ctx) this.attach(ctx, out);
  }
  attach(ctx, out) { this.ctx = ctx; const c = ctx; this.duckG = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 15500; this.lp.Q.value = 0.55; this.lp.connect(this.duckG); this.duckG.connect(out); this.timer = setInterval(() => this.tick(), 25); }

  /* ---------- renderer ---------- */
  boot() {
    if (this.port || this.dead) return !!this.port; if (!CODE) { this.err = 'no renderer in this build'; return false; }
    const got = (m) => this.got(m);
    try {
      const url = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' })), W = () => new Worker(url), w = W(); this.workers = [w]; w.onmessage = (e) => { this.alive = true; got(e.data); }; w.onerror = (e) => { e.preventDefault?.(); if (!this.alive) this.slow(); };
      this.port = (m, move) => w.postMessage(m, move || []); const n = this.lite || this.cores < 4 ? 0 : this.cores < 7 ? 1 : 2, ports = []; for (let i = 0; i < n; i++) { const h = W(), ch = new MessageChannel(); h.onerror = (e) => e.preventDefault?.(); h.postMessage({ cmd: 'help', port: ch.port1 }, [ch.port1]); ports.push(ch.port2); this.workers.push(h); }
      if (n) this.port({ cmd: 'pool', ports }, ports);
    } catch { this.slow(); }
    return true;
  }
  // No Worker allowed on this page: the same code in small slices here, with fewer layers.
  slow() {
    this.workers?.forEach((w) => w.terminate()); this.workers = []; this.lite = true; let hand = null; this.port = (m) => hand?.(m);
    try { globalThis.__ccMusicPort = (serve) => { hand = serve({ postMessage: (m) => this.got(m) }, { slice: 3, yieldTo: (f) => setTimeout(f, 12) }); }; const s = document.createElement('script'); s.textContent = CODE; document.head.appendChild(s); s.remove(); } catch (e) { this.err = String(e); } delete globalThis.__ccMusicPort; this.sent = ''; this.ask();
  }
  got(m) {
    const p = this.pieces.get(m.key); if (!p) return;
    if (m.t === 'head') { p.meta = m.meta; p.chunks = []; p.n = 0; p.bytes = 0; p.done = false; }
    else if (!p.meta) return; else if (m.t === 'chunk') { p.chunks[m.i] = m.data; p.n = m.i + 1; p.rate = m.rate; for (const l of m.data) for (const u of l) if (u) p.bytes += u.length; if (m.i === 11 && m.rate < 0.9 && !this.lite && !this.calm) { this.lite = true; this.sent = ''; this.ask(); } } // a slow phone: the next pieces get fewer layers
    else if (m.t === 'done') { p.done = true; this.sent = ''; this.stats.done[m.key] = { speed: +m.speed.toFixed(2), ms: Math.round(m.ms), mb: +(p.bytes / 1e6).toFixed(1), layers: p.meta.layers.length }; this.wish = this.wish.filter((k) => k !== m.key); this.ask(); this.room(); }
    else if (m.t === 'fail') { p.failed = true; this.err = m.msg; this.wish = this.wish.filter((k) => k !== m.key); }
  }
  key(id, print) { return id + (print && print !== 'sunset' && !/^(title|menu|count|lift|victory|defeat|story|garage)/.test(id) ? ':' + print : ''); }
  // Wanted pieces, most urgent first. Replaces the earlier wish list; finished pieces stay while there is room.
  prepare(ids, { print } = {}) { this.wish = []; for (const id of [].concat(ids)) { const k = this.key(id, print), p = this.pieces.get(k); if (!p) this.pieces.set(k, { key: k, id, print, meta: null, n: 0, bytes: 0, done: false, used: 0 }); if (!p || (!p.done && !p.failed)) this.wish.push(k); } this.keep = [].concat(ids).map((id) => this.key(id, print)); this.ask(); this.room(); }
  ask() {
    if (!this.boot()) return; const need = [this.next?.p, ...this.decks.filter((d) => !d.bye).map((d) => d.p)].filter((p) => p && !p.done && !p.failed).map((p) => p.key), list = [...new Set([...need, ...this.wish])].filter((k) => { const p = this.pieces.get(k); return p && !p.done && !p.failed; }).map((k) => { const p = this.pieces.get(k); return { key: k, id: p.id, print: p.print }; }), calm = this.calm && !need.length, s = JSON.stringify([list, this.lite, calm]); if (s === this.sent) return; this.sent = s;
    for (const [k, p] of this.pieces) if (!p.done && !p.failed && !list.some((q) => q.key === k)) this.pieces.delete(k); this.port({ cmd: 'queue', list, lite: this.lite, calm, ver: `v${(VER >>> 0).toString(36)} ` });
  }
  room() { let sum = 0; for (const p of this.pieces.values()) sum += p.bytes; while (sum > BUDGET) { let old = null; for (const p of this.pieces.values()) if (p.bytes && !this.decks.some((d) => d.p === p) && !this.wish.includes(p.key) && p !== this.next?.p && (!old || this.rank(p) < this.rank(old))) old = p; if (!old) break; sum -= old.bytes; this.pieces.delete(old.key); } this.bytes = sum; }
  rank(p) { return p.used + (this.keep?.includes(p.key) ? 1e6 : 0); }
  // Enough to start? The rest must arrive in time, or be worth repeating a few bars for.
  ready(p, urgent) { if (!p?.meta || !p.n) return false; if (p.done) return true; const s = p.n * p.meta.chunk / SR, all = p.meta.end / SR, r = p.rate || 0; if (p.meta.from === null) return s >= 4 && r > 1.4; return s >= Math.max(6.2, 3 * p.meta.bar / SR + 2) && (urgent || s + r * s >= Math.min(all, 24)); }

  /* ---------- playing ---------- */
  get cur() { return this.decks.find((d) => !d.side && d.endT === undefined && !d.over) || null; }
  // at: 'now', 'cue' (wait for fire), 'bar' (on the next bar line, with a build when there is one), or seconds from now. from = seconds into the
  // piece; side = on top of the others. flat = all layers full.
  play(id, { print, at = 'now', flat = false, fade = 0.25, gain = 1, urgent = false, from = 0, side = false, bye = false } = {}) {
    const k = this.key(id, print); if (this.cur?.p.key === k && !this.next) return; let p = this.pieces.get(k);
    if (!p || (!p.done && !this.wish.includes(k))) { if (!p || p.failed) { p = { key: k, id, print, meta: null, n: 0, bytes: 0, done: false, used: 0 }; this.pieces.set(k, p); } this.wish = [k, ...this.wish.filter((q) => q !== k)]; }
    this.forget(); p.used = ++this.use; this.next = { p, at, flat, fade, gain, urgent, from, side, bye, t: this.ctx ? this.ctx.currentTime : 0 }; this.ask(); this.tick();
  }
  // Starts a piece that was cued with at: 'cue'. need = drop it when it is not ready this instant.
  fire(need) { const n = this.next; if (!n || n.at !== 'cue') return false; if (need && !(n.deck && !n.deck.jobs.length)) { n.deck?.kill(); this.next = null; return false; } n.at = 'now'; n.t = this.ctx ? this.ctx.currentTime : 0; this.tick(); return true; }
  // Starts the waiting piece when it is ready.
  change(now) {
    const n = this.next; if (!n) return; if (n.at === 'now' && this.cur && now - n.t > 0.4) { n.at = 'bar'; n.lift = false; } // too late for the signal: keep the beat
    if (n.p.failed) { this.next = null; return; } if (!this.ready(n.p, n.urgent)) return;
    if (!n.deck) { n.deck = new Deck(this, n.p, { flat: n.flat, gain: n.gain, from: n.from }); n.deck.side = n.side; n.deck.bye = n.bye; return; } // bye: it only fills a wait, the lights end it
    if (n.at === 'cue' || (n.deck.jobs.length && now - n.t < 1)) return;
    const c = this.cur; let T; if (n.set !== undefined) T = n.set; else if (typeof n.at === 'number') T = Math.max(now + 0.06, n.t + n.at); else if (n.at === 'now' || !c) T = now + 0.03; else {
      if (n.lift === undefined) { const q = this.pieces.get('lift@' + c.p.id); n.lift = q?.done ? new Deck(this, q, { flat: true, gain: 0.9 }) : false; if (n.lift) { n.lift.side = true; this.decks.unshift(n.lift); return; } }
      if (n.lift && n.lift.jobs.length) return; const up = n.lift, bar = c.p.meta.bar / SR; T = null;
      if (up && !up.dead) { T = c.bar(now + bar * 0.98); if (T === null || T - bar < now + 0.04) { if (now - n.t < 4) return; T = null; up.kill(); this.decks.splice(this.decks.indexOf(up), 1); } else up.start(T - bar); }
      T ??= c.bar(now + 0.2) ?? now + 0.2; n.set = T; // from here on the join is fixed
    }
    if (typeof n.at === 'number' && T > now + 0.4) { n.set = undefined; return; }
    if (n.at === 'bar' && T > now + 0.25) return;
    if (c && !n.side) for (const d of this.decks) if (!d.side) d.end(T - 0.012, n.fade); while (n.deck.jobs.length) n.deck.jobs.shift()(); this.stats.join = { id: n.p.id, T, bar: c ? c.where(T) / c.p.meta.bar : 0 }; n.deck.start(T); this.decks.push(n.deck); this.next = null; this.ask();
  }
  set(o) {
    const s = Object.assign(this.st, o), f = !!s.final, v = clamp((s.speed || 0) / 85), b = s.boost ? 1 : 0; this.big = f ? 1 : b ? 0.55 : s.place === 1 && v > 0.75 ? 0.3 : 0;
    this.want = { base: 1, drums: f ? 0.8 + 0.2 * v : 0.35 + 0.65 * ramp(0.05, 0.7, v), drive: b ? 1 : (f ? 0.8 : 0.3) + (f ? 0.15 : 0.5) * ramp(0.25, 0.95, v), lead: s.place <= 3 ? 1 : 0.65, choir: this.big };
    if (!this.ctx) return; const now = this.ctx.currentTime; for (const d of this.decks) d.layers(this.want, b ? 0.12 : 0.5);
    const hz = s.cut || (s.air ? 900 : 15500); if (hz !== this.hz) { this.lp.frequency.setTargetAtTime(hz, now, hz > (this.hz || 15500) ? 0.04 : 0.11); this.hz = hz; }
  }
  // k = level to dip to, s = seconds to stay there.
  duck(k, s = 0.18) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.duckG.gain; if (t < (this.duckT ?? 0) && k >= this.duckV) return; this.duckT = t + s + 0.2; this.duckV = k; g.cancelScheduledValues(t); g.setTargetAtTime(k, t, 0.02); g.setTargetAtTime(1, t + s, 0.22); }
  // The piece that plays goes on, but nothing waits for it any more: the renderer is free for the next one. k = its new level.
  linger(k = 0.7) { const t = this.ctx?.currentTime; for (const d of this.decks) if (!d.side && d.endT === undefined) { d.bye = true; d.g.gain.setTargetAtTime(k, t, 0.4); } }
  leave(fade = 0.4) { if (this.ctx) for (const d of this.decks) if (d.bye) d.end(this.ctx.currentTime, fade); }
  forget() { const n = this.next; this.next = null; n?.deck?.kill(); if (n?.lift && n.lift.t === null) n.lift.kill(); } // drop the waiting piece
  stop(fade = 0.3) { this.forget(); if (this.ctx) for (const d of this.decks) { d.side = false; d.end(this.ctx.currentTime, fade); } }
  tick() {
    if (!this.ctx || this.dead) return; const t0 = performance.now(), now = this.ctx.currentTime; let over = 0;
    if (this.ctx.state === 'running' || this.ctx.state === undefined) {
      this.change(now); for (const d of this.decks) d.sched();
      for (let k = this.decks.length - 1; k >= 0; k--) { const d = this.decks[k]; if (d.dead || (d.killT && now > d.killT) || (d.t0end && now > d.t0end + 0.3)) { d.kill(); this.decks.splice(k, 1); this.room(); } }
    }
    // Decoding: about a millisecond at a time, more only when a stretch is due soon.
    for (const d of [...this.decks, ...(this.next?.deck ? [this.next.deck] : [])]) while (d.jobs.length && (performance.now() - t0 < 1.5 || (d.t !== null && d.t0 !== undefined && this.due(d) < 0.35))) { d.jobs.shift()(); over++; }
    const ms = performance.now() - t0; if (ms > this.stats.tick) this.stats.tick = ms; if (ms > 5) this.stats.late++;
  }
  due(d) { const s = d.log[d.log.length - 1]; return s ? s.t - this.ctx.currentTime : 1; }
  get sounding() { return this.decks.reduce((s, d) => s + d.src.size, 0); }
  get playing() { return this.cur ? this.cur.p.key : null; }
  dispose() { this.dead = true; clearInterval(this.timer); this.forget(); for (const d of this.decks) d.kill(); this.decks = []; this.workers?.forEach((w) => w.terminate()); this.pieces.clear(); try { this.lp?.disconnect(); this.duckG?.disconnect(); } catch { /* never attached */ } }
}
