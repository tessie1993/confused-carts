// The screens of the prizes: the garage, the wall of goals, a won prize as a moment, and the nearest next one.
// Mixed into UI (ui.js), in the same way as its own screens: a string template each, data-a for what a tap does.
import { ROSTER, BUMPERS, PAINTS, HORNS } from './roster.js';
import { PRIZES } from './prizes.js';
import { icon } from './logo.js';

const pic = (n, cls = '') => `<i class="p3 ${cls}" style="background-image:var(--p-${n.replace(':', '-')})"></i>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const SLOTS = [['bumper', 'Bumper', '当', BUMPERS], ['paint', 'Paint', '塗', PAINTS], ['horn', 'Horn', '笛', HORNS]];
const WHAT = { bumper: 'New bumper', paint: 'New paint', horn: 'New horn', title: 'New title', stamp: 'New stamp', driver: 'A new driver' };
const face = (id) => `<span class="crest fc">${pic('face:' + id)}</span>`;
const bar = (p) => `<span class="pbar"><i><b style="width:${Math.round((100 * p.have) / p.need)}%"></b></i><em>${p.have} / ${p.need}</em></span>`;
// What a prize looks like, small: the ring itself, a dab of its lacquer, the horn's letter, a seal.
function thumb(p, own = '#df3022') {
  if (p.kind === 'bumper') return `<span class="thumb">${pic('bump:' + p.id)}</span>`;
  if (p.kind === 'paint') { const c = PAINTS[p.id]; return `<span class="thumb"><span class="dab" style="--a:${c.col === undefined ? own : hex(c.col)};--b:${c.col === undefined ? '#fff1c9' : hex(c.col2)}"></span></span>`; }
  if (p.kind === 'driver') return `<span class="thumb">${p.done ? face(p.id) : `<span class="fig">${pic('face:' + p.id)}<b>?</b></span>`}</span>`;
  const jp = p.kind === 'horn' ? HORNS[p.id].jp : p.kind === 'title' ? '名' : p.jp;
  return `<span class="thumb"><span class="med m-${p.kind}"><span class="K">${jp}</span></span></span>`;
}

export const PrizeScreens = {
  /* ---------- drivers: all in the roster stand on the screen, the unearned ones dark ---------- */
  _drivers() { return ROSTER.filter((r) => this.api.store?.unlocked?.('driver', r.id) ?? true); },
  _locked(id) { return !this._drivers().some((r) => r.id === id); },
  // The dark figure on show, or null. Looking at one never changes who you drive.
  _peeked() { const r = ROSTER.find((q) => q.id === this.peek); return r && this._locked(r.id) ? r : null; },
  _lockedCard(r) { const p = this.api.store.prize?.('driver:' + r.id); return p ? `<div class="slip hid"><span class="fig">${pic('cart:' + r.id)}<b>?</b></span><span class="tx"><p>${esc(p.how)}</p>${bar(p)}</span></div>` : ''; },
  _sixes() { const on = this.peek && this._locked(this.peek) ? this.peek : this.cfg.char; return ROSTER.map((r) => { const no = this._locked(r.id); return `<button class="${r.id === on ? 'sel' : ''} ${no ? 'no' : ''}" data-f data-a="cart:${r.id}" aria-label="${no ? 'Locked driver' : r.name}"><span class="crest fc">${pic('face:' + r.id)}</span>${no ? '<b>?</b>' : ''}</button>`; }).join(''); },
  _ownTone() { return { crane: '#df3022', fox: '#e07a1c', koi: '#2f7f9f', dragon: '#24806d', beetle: '#5d45a3', tanuki: '#c05f78', daruma: '#c22c20', kappa: '#3f8a3a', cat: '#b87f18', rabbit: '#5f6abc', kasa: '#5f4ca8', tengu: '#3a3d66' }[this.cfg.char]; },
  _hornHint() { return this.el.classList.contains('touch') ? 'In a race, tap twice on the steering side to honk.' : 'In a race, press H or the left stick to honk.'; },
  /* ---------- garage ---------- */
  s_garage() {
    const S = this.api.store, kit = S.kit, c = ROSTER.find((r) => r.id === this.cfg.char), fresh = S.fresh, sel = this.gpick && S.prize(this.gpick), key = this.gpick || 'bumper:' + kit.bumper, [slot, id] = key.split(':'), T = SLOTS.find((q) => q[0] === slot), got = S.has(slot, id);
    const tile = (s, i, v) => { const on = kit[s] === i, has = S.has(s, i), k = s + ':' + i; return `<button class="gt ${on ? 'on' : ''} ${has ? '' : 'lock'} ${k === key ? 'sel' : ''}" data-f data-a="gear:${s}:${i}" aria-label="${v.name}${has ? '' : ', locked'}"${k === 'bumper:' + kit.bumper ? ' data-first' : ''}>${thumb({ kind: s, id: i }, this._ownTone())}${has ? '' : icon('lock', 'lk')}${fresh.includes(k) ? '<b class="new"></b>' : ''}</button>`; };
    const note = got ? `<p>${slot === 'bumper' ? esc(BUMPERS[id].text) : slot === 'horn' ? this._hornHint() : id === 'own' ? 'The colours the driver came with.' : 'Lacquer for the whole cart.'}</p>` : `<p>${esc(sel?.how || '')}</p>${sel ? bar(sel) : ''}`;
    return `<div class="scr garage">${this._hd('Garage', '車庫')}<div class="side"><i></i><div class="in">
      ${SLOTS.map(([s, name, jp, list]) => `<div class="gr"><div class="lb"><span class="D">${name}</span><span class="K">${jp}</span></div><div class="gl g_${s}">${Object.entries(list).map(([i, v]) => tile(s, i, v)).join('')}</div></div>`).join('')}
      <div class="slip ginfo">${thumb({ kind: slot, id }, this._ownTone())}<span><span class="D">${T[3][id].name}</span><span class="K">${got ? (kit[slot] === id ? 'on your ' + c.name : '') : 'locked'}</span>${note}</span></div>
      <button class="btn nt pri" data-f data-a="back">${icon('check')}<span>Done</span></button></div></div></div>`;
  },
  _gear(slot, id) {
    const S = this.api.store, k = slot + ':' + id; this.gpick = k;
    if (!S.has(slot, id)) { this.api.sound('error'); return this.render(); }
    const same = S.kit[slot] === id; S.setKit(slot, id); this.api.sound('ok'); if (slot === 'horn') this.api.horn?.(id); else if (!same) this.api.preview?.(this.cfg.char, this._clear()); this.render();
  },
  /* ---------- the wall of goals ---------- */
  _wall() {
    const all = this.api.store.prizes, frac = (p) => p.have / p.need, open = all.filter((p) => !p.done && !p.hide).sort((a, b) => frac(b) - frac(a)), hid = all.filter((p) => !p.done && p.hide), done = all.filter((p) => p.done);
    return [...open, ...hid, ...done];
  },
  s_goals() {
    const list = this._wall(), per = this.por ? 12 : 12, pages = Math.ceil(list.length / per), at = (this.gpage = Math.max(0, Math.min(pages - 1, this.gpage || 0))), S = this.api.store, kit = S.kit, title = this.opt.title;
    const plaque = (p) => {
      const worn = p.done && (p.kind === 'title' ? title === p.id : kit[p.kind] === p.id || (p.kind === 'driver' && this.cfg.char === p.id)), secret = p.hide && !p.done, unknown = secret || (p.kind === 'driver' && !p.done), use = p.done && (p.kind === 'title' || p.kind === 'driver' || SLOTS.some((s) => s[0] === p.kind));
      return `<button class="pq ${p.done ? 'done' : ''} ${secret ? 'secret' : ''}" data-f data-a="goal:${p.key}">${thumb(p, this._ownTone())}<span class="tx"><span class="D">${unknown ? '???' : esc(p.name)}</span><p>${secret ? 'A surprise' : esc(p.how)}</p>${secret ? '' : p.done ? `<span class="ok">${icon('check')}${worn ? 'In use' : use ? 'Tap to use' : 'Done'}</span>` : bar(p)}</span>${p.fresh ? '<b class="new"></b>' : ''}</button>`;
    };
    const pager = `<button class="pg nt" data-f data-a="gpage:-1" aria-label="Previous page"${at ? '' : ' disabled'}>${icon('tri')}</button><span class="D pn">${at + 1} / ${pages}</span><button class="pg nt next" data-f data-a="gpage:1" aria-label="Next page"${at < pages - 1 ? '' : ' disabled'}>${icon('tri')}</button>`;
    return `<div class="scr goalsw">${this._bg()}${this._hd('Goals', '目標', `<span class="D gcount">${S.won} of ${list.length}</span>${pager}`)}<div class="bd"><div class="wall">${list.slice(at * per, at * per + per).map(plaque).join('')}</div></div></div>`;
  },
  _goalTap(key) {
    const S = this.api.store, p = S.prize(key); if (!p) return; if (p.fresh) S.seen(key);
    if (p.done && p.kind === 'driver') { this.cfg.char = p.id; this.api.sound('ok'); }
    else if (p.done && p.kind === 'title') { this.api.option('title', this.opt.title === p.id ? '' : p.id); this.api.sound('ok'); }
    else if (p.done && SLOTS.some((s) => s[0] === p.kind)) { S.setKit(p.kind, p.id); this.api.sound('ok'); if (p.kind === 'horn') this.api.horn?.(p.id); }
    else this.api.sound('move');
    this.render();
  },
  /* ---------- a prize, won ---------- */
  _moment() { const d = this.data; return !!(d.won?.length && !d.shown); },
  s_prize() {
    const d = this.data, i = d.wi || 0, p = d.won[i], wear = SLOTS.some((s) => s[0] === p.kind), more = d.won.length - i - 1, drv = p.kind === 'driver', use = wear || p.kind === 'title';
    const big = p.kind === 'bumper' || p.kind === 'paint' || drv ? `<canvas data-spin class="${drv ? 'reveal' : ''}" width="520" height="390"></canvas>` : `<div class="coinspin">${thumb(p, this._ownTone())}</div>`;
    queueMicrotask(() => { const cv = this.scr.querySelector('canvas[data-spin]'); if (cv) this.api.spinPrize?.(cv, drv ? p.id : this.cfg.char, drv ? this.api.store.kit : { ...this.api.store.kit, [p.kind]: p.id }); });
    return `<div class="scr prize">${this._bg()}<div class="pz"><div class="show"><i class="rays"></i>${big}</div><div class="say"><div class="K">${WHAT[p.kind]}</div><div class="D ol name">${esc(p.name)}</div><p class="slip">${icon('check')}${esc(p.how)}</p>${p.kind === 'horn' ? `<p class="hint">${this._hornHint()}</p>` : ''}${d.also?.length ? `<p class="hint">Also won: ${d.also.map((q) => esc(q.name)).join(', ')}</p>` : ''}
      <div class="bt">${drv ? `<button class="btn nt pri" data-f data-first data-a="prize:drive">${icon('next')}<span>${d.online ? 'Drive next' : 'Drive now'}</span></button>` : ''}${use ? `<button class="btn nt pri" data-f data-first data-a="prize:use">${icon('check')}<span>Use it</span></button>` : ''}<button class="btn nt ${use || drv ? '' : 'pri'}" data-f ${use || drv ? '' : 'data-first'} data-a="prize:next"><span>${more ? `Next prize (${more})` : use || drv ? 'Later' : 'Nice'}</span></button></div></div></div></div>`;
  },
  _prizeTap(v) {
    const d = this.data, p = d.won?.[d.wi || 0]; if (!p) return; const S = this.api.store;
    if (v === 'drive') {
      S.seen(p.key); this.cfg.char = p.id; if (!d.online) { const c = d.config || this.cfg; this.api.sound('start'); return this.api.start({ ...c, kind: c.mode === 'trial' ? 'trial' : 'quick', stage: undefined, rival: undefined, seed: undefined, char: p.id }); }
    }
    if (v === 'use') { if (p.kind === 'title') this.api.option('title', p.id); else S.setKit(p.kind, p.id); if (p.kind === 'horn') this.api.horn?.(p.id); }
    S.seen(p.key); this.api.sound('ok'); d.wi = (d.wi || 0) + 1; if (d.wi >= d.won.length) { d.shown = true; this._result(d); } this.render(true); if (d.wi < (d.won?.length || 0) && d.won[d.wi].kind === 'horn') this.api.horn?.(d.won[d.wi].id);
  },
  // The closest thing still to win, for the results.
  _nextCard() { const p = this.api.store?.next?.(); return p ? `<div class="next slip">${thumb(p, this._ownTone())}<span class="tx"><small>Next prize</small><span class="D">${esc(p.name)}</span><p>${esc(p.how)}</p>${bar(p)}</span></div>` : ''; },
  _prizeTitles() { return PRIZES.filter((p) => p.kind === 'title' && this.api.store?.has?.('title', p.id)).map((p) => ({ id: p.id, name: p.name })); },
};
