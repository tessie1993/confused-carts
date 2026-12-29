// Menus, HUD, toasts. Every screen is a string template; clicks and focus are handled in one place.
// Screens: title, main, mode, cart, road, campaign, story, options, board, online, join, lobby, pause, results, loading.
// The garage, the goals and a won prize are in ui-prizes.js.
import { PORTRAITS } from './look/portraits.js';
import css from './ui.css';
import skin from './skin.css';
import prizeCss from './prizes.css';
import loadCss from './loading.css';
import * as LOAD from './loading.js';
import { PrizeScreens } from './ui-prizes.js';
import { fontCSS, fontsReady } from './fonts.js';
import { placeFor } from './input.js';
import { cardCSS } from './look/cards.js';
import { C, icon, woodTexture, spiral } from './logo.js';
import { ROSTER, GIFTS, MODES } from './roster.js';
import { LAYOUTS } from './track.js';
import { RoadScreens } from './ui-roads.js';
import { IN_CUPS, homeSky } from './roadinfo.js';
import roadCss from './roads.css';
import { PRINTS } from './world.js';
import * as CAMPAIGN from './campaign.js';
import { NAMES } from './store.js';
import { PRIZES } from './prizes.js';
import { clamp, mod, ordinal } from './core.js';
import { scene, resultLine, sign, CAST, emblem, tone } from './story/index.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NUM = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
// Pictures of the real models, made by look/gallery.js. Each one lands in a CSS property, so whatever shows it fills in by itself.
const pic = (n, cls = '') => `<i class="p3 ${cls}" style="background-image:var(--p-${n.replace(':', '-')})"></i>`;
const TONE = { crane: '#e8402c', fox: '#f08a24', koi: '#3f9cc4', dragon: '#2f9a80', beetle: '#7350b8', tanuki: '#e07f98', daruma: '#d8382a', kappa: '#5aa84e', cat: '#d89c2a', rabbit: '#7f8ad8', kasa: '#7a66c8', tengu: '#5a5e8c' };
const drawn = (id) => (ROSTER.some((r) => r.id === id) ? '' : emblem(id)); // people without a cart are drawn, see story/cast.js
const face = (id) => `<span class="crest fc${drawn(id) ? ' em' : ''}" style="--c:${drawn(id) ? tone(id) : TONE[id] || TONE.crane}">${drawn(id) || pic('face:' + id)}</span>`;
const logo = () => `<div class="logo" style="background-image:var(--p-logo)" role="img" aria-label="Confused Carts"></div>`;
// The title in layers, so the letters can tumble in one by one and the wheel can roll.
const layers = (L) => (L ? `<div class="logo live" role="img" aria-label="Confused Carts">${L.map((p, i) => `<img alt="" class="${p.name.replace(/\d+/, '')}" src="${p.url}" style="left:${p.x * 100}%;top:${p.y * 100}%;width:${p.w * 100}%;height:${p.h * 100}%;--i:${i};transform-origin:${((p.cx - p.x) / p.w) * 100}% ${((p.cy - p.y) / p.h) * 100}%">`).join('')}</div>` : logo());
const cartOf = (id) => ROSTER.find((r) => r.id === id);
const roadOf = (id) => LAYOUTS[id] || { name: MODES[id]?.name || 'A road', jp: '道', blurb: '' };
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const time = (t, d = 2) => { if (t == null || !isFinite(t) || t <= 0) return '–:––'; const n = Math.floor(t * 10 ** d + 1e-6), s = Math.floor(n / 10 ** d); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${String(n % 10 ** d).padStart(d, '0')}`; };
const btn = (a, label, { k = '', cls = '', ico = '', dis = false } = {}) => `<button class="btn nt ${cls}" data-f data-a="${a}"${dis ? ' disabled' : ''}>${ico ? icon(ico) : ''}<span>${label}</span>${k ? `<span class="K">${k}</span>` : ''}</button>`;
const step = (id, val) => `<div class="step"><button tabindex="-1" aria-label="Less" data-a="adj:${id}:-1">${icon('tri')}</button><div class="v" data-v="${id}">${val}</div><button tabindex="-1" aria-label="More" data-a="adj:${id}:1">${icon('tri')}</button></div>`;
const row = (id, label, val) => `<div class="row adj" data-f data-adj="${id}"><div class="lb">${label}</div>${step(id, val)}</div>`;
const star = (on) => `<i class="star${on ? '' : ' off'}"></i>`;
const stars = (n, tot = 3) => `<div class="ss">${Array.from({ length: tot }, (_, i) => star(i < n)).join('')}</div>`;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const wrap = (v, list, d) => list[mod(list.indexOf(v) + d, list.length)];

const giftIcon = (g) => pic('gift:' + g, 'gp g_' + g);
const LEVELS = [[0.25, 'Gentle'], [0.55, 'Fair'], [0.75, 'Sharp'], [0.95, 'Fierce']];
const PANEL = { race: '#e23a26', trial: '#4a5fc0', knockout: '#2f93b8', confusion: '#8a4fc4', coins: '#e69a1c', ring: '#2f9a6a', conquer: '#c2417a' };
const CART_TONE = { crane: '#df3022', fox: '#e07a1c', koi: '#2f7f9f', dragon: '#24806d', beetle: '#5d45a3', tanuki: '#c05f78', daruma: '#c22c20', kappa: '#3f8a3a', cat: '#b87f18', rabbit: '#5f6abc', kasa: '#5f4ca8', tengu: '#3a3d66' };
const KEYS19 = [...'BCDFGHJKMNPQRSTVWXZ'];
const MENU = [
  ['quick', 'Quick Race', '競走', 'race', 'Pick a mode, a cart and a road. Up to speed in ten seconds.'],
  ['campaign', 'Story', '絵巻', 'scroll', 'One parcel, six stubborn carts, and a road with no end.'],
  ['online', 'Online', '対戦', 'net', 'Race friends in a private room, or whoever turns up.'],
  ['board', 'Records', '番付', 'fan', 'Best times and biggest hauls, ranked like sumo.'],
  ['options', 'Options', '調整', 'drum', 'Sound, picture, controls and your name.'],
];
const TABS = [['sound', 'Sound', 'sound'], ['picture', 'Picture', 'picture'], ['controls', 'Controls', 'hand'], ['rider', 'Rider', 'rider']];
const pct = (v) => Math.round(v * 100);
const OPTS = {
  sound: [['master', 'Everything', 'sl', 0, 1, 0.05], ['music', 'Music', 'sl', 0, 1, 0.05], ['sfx', 'Effects', 'sl', 0, 1, 0.05]],
  picture: [['quality', 'Quality', 'seg', [['auto', 'Auto'], ['low', 'Low'], ['mid', 'Mid'], ['high', 'High']]], ['camDist', 'Camera distance', 'seg', [['near', 'Near'], ['normal', 'Normal'], ['far', 'Far']]], ['shake', 'Camera shake', 'sl', 0, 1, 0.1], ['textSize', 'Text size', 'seg', [[1, 'Normal'], [1.15, 'Large']]]],
  controls: [['touchLayout', 'Touch steering', 'seg', [['slider', 'Slide'], ['buttons', 'Buttons'], ['tilt', 'Tilt']]], ['autoGas', 'Automatic gas', 'tog'], ['touchScale', 'Button size', 'sl', 0.75, 1.35, 0.05], ['arrange', 'Arrange buttons', 'act', 'Open'], ['tips', 'Show tips again', 'act', 'Reset'], ['sens', 'Steering speed', 'sl', 0.5, 1.6, 0.05], ['assist', 'Steering help', 'sl', 0, 1, 0.05], ['lefty', 'Left handed', 'tog'], ['vibration', 'Vibration', 'tog']],
};

let once = false; // styles go in one time
function setup() {
  if (once) return; once = true;
  const unit = (s) => s.replace(/font(-size)?:([^;{}]*?)(?<![\w.])(\d*\.?\d+)u\b/g, (m, a, b, n) => (+n <= 14 ? `font${a || ''}:${b}max(11px, calc(${n} * var(--u) * var(--ts, 1)))` : m)).replace(/(^|[^\w#.-])(-?\d*\.?\d+)u\b/g, '$1calc($2 * var(--u))');
  const s = document.createElement('style'); s.id = 'cc-css';
  s.textContent = fontCSS + `.cc{--tx-wood:${woodTexture()}}` + unit(css + skin + prizeCss + roadCss + loadCss) + cardCSS; document.head.appendChild(s);
}

export class UI {
  constructor(root, api, splatRoot) {
    setup(); this.api = api; this.root = root; fontsReady();
    const el = (this.el = document.createElement('div')); el.className = 'cc';
    el.innerHTML = `<div class="hud" data-hud></div><div class="toasts" role="status"></div><div data-count></div><div data-scr></div>`;
    root.appendChild(el); this.scr = el.querySelector('[data-scr]'); this.toasts = el.querySelector('.toasts'); this.countEl = el.querySelector('[data-count]'); this.splats = splatRoot || el.insertBefore(document.createElement('div'), el.firstChild); this.to = null; this.queue = null; this.hudEl = el.querySelector('[data-hud]');
    if (matchMedia('(pointer: coarse)').matches) el.classList.add('touch');
    this.screen = null; this.data = {}; this.stack = []; this.foc = null; this.mem = {}; this.held = {};
    this.cfg = { kind: 'quick', mode: 'race', char: 'crane', track: 'eight', print: 'sunset', mirror: false, laps: 3, level: 0.55, ...(api.store?.setup || {}) }; if (!PRINTS[this.cfg.print]) this.cfg.print = 'sunset';
    this.rec = { tab: 'local', mode: 'race', track: 'eight', mirror: false }; this.optTab = 'sound'; this.chap = 0; this.code = ''; this.err = ''; this.room = null;
    if (this._locked(this.cfg.char)) this.cfg.char = 'crane';
    this._hud(); this._bind(); this._size();
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this._size()).observe(root);
    this.bindNet();
  }
  /** A finished picture: every place that shows it fills in. */
  picture(name, url) { this.el.style.setProperty('--p-' + name.replace(':', '-'), `url(${url})`); this._gotPicture(name); for (const e of this.el.querySelectorAll(`[data-pic="${name}"]`)) e.classList.remove('wait'); }
  // What the open screen shows is photographed first; until then a wheel turns in its place.
  // One that never comes does not hold up the rest.
  _need() {
    const list = [];
    for (const e of this.scr.querySelectorAll('[style*="var(--p-"]')) { const m = /var\(--p-(face|menu|gift|skill|mode|bump|cup|cart|bust|star|sky)-([\w-]+)[),]/.exec(e.getAttribute('style')), n = m && m[1] + ':' + m[2]; if (!n || this.have?.has(n)) continue; e.dataset.pic = n; e.classList.add('wait'); list.push(n); }
    // Stars are drawn by the style sheet, so no element names them: ask for them, and for the sky behind a path, before the rest.
    if (this.scr.querySelector('.star')) for (const n of ['star:off', 'star:on']) if (!this.have?.has(n)) list.unshift(n);
    list.sort((a, b) => /^(star|sky)/.test(b) - /^(star|sky)/.test(a));
    this.wanted = list; if (this.pumping) return;
    const next = () => { let n; while ((n = this.wanted.shift()) && this.have?.has(n)); this.pumping = !!n; if (n) setTimeout(async () => { try { await Promise.race([this.api.want?.(n), new Promise((r) => setTimeout(r, 4000))]); } catch (e) { console.warn('picture', n, e); } next(); }, 30); };
    next();
  }
  // Again when a connection turns up later.
  bindNet() {
    const n = this.net; if (n && n.on && this.bound !== n) { this.bound = n;
      n.on('room', (r) => { const was = this.room; this.room = r; this.err = ''; if (['online', 'join'].includes(this.screen)) this.go('lobby', null, true); else if (this.screen === 'lobby') { this.render(); if (was && r.players.length > was.players.length) this.api.sound('ok'); } });
      n.on('error', (e) => { this.err = e?.message || 'Something went wrong'; this.busy = false; if (['online', 'join', 'lobby'].includes(this.screen)) { this.api.sound('error'); this.render(); } });
      n.on('closed', () => { this.room = null; this.err = this.net.why || 'The room closed'; if (this.screen === 'lobby' || this.data?.for === 'lobby') this.go('online', null, true); });
      if (this.screen === 'online' || this.screen === 'board') this.render();
    }
  }
  // On its own web address a room has a link that opens the game right in the lobby.
  link() { const c = this.room?.code, b = this.api.site; return b && c ? b + '/?room=' + c : ''; }
  knock(code) { this.code = code; this.stack = ['main', 'online']; this._to('join'); this.net.connect?.(this.opt.name)?.catch?.(() => {}); this.net.join(code, { char: this.cfg.char }); }
  get net() { const n = this.api.net; return n && n.available !== false ? n : null; }
  get opt() { return this.api.store?.options || {}; }
  /** True while a menu covers the whole screen, so the 3D behind it need not be drawn. */
  get opaque() { return ['mode', 'road', 'campaign', 'story', 'options', 'board', 'online', 'join', 'lobby', 'results', 'loading', 'goals'].includes(this.screen); }
  textSize(v) { this.el.style.setProperty('--ts', v || 1); }
  levelIndex(v) { const i = LEVELS.findIndex((l) => l[0] === v); return i < 0 ? 1 : i; }

  _size() {
    const w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight, por = w / h < 0.85; if (w === this.W && h === this.H) return; const flip = this.por !== por; this.W = w; this.H = h; this.por = por;
    this.u = clamp(por ? Math.min(w / 390, h / 850) : Math.min(w / 850, h / 390), 0.6, 4); this.el.style.setProperty('--u', this.u.toFixed(4) + 'px'); this.el.classList.toggle('por', por);
    this._mapDraw(); this._console(); this._fit(); if (flip && this.screen && this.screen !== 'story') this.render();
  }

  /* ================= showing screens ================= */
  show(name, data) {
    name = { menu: 'main', track: 'road', leaderboard: 'board', records: 'board' }[name] || name;
    if (name !== 'pause') this.api.arrange?.(false); this.stack = name === 'title' || name === 'main' || name === 'pause' || name === 'results' || name === 'loading' ? [] : ['main']; this._to(name, data);
  }
  go(name, data, replace) { if (this.screen && !replace) this.stack.push(this.screen); this._to(name, data); }
  _to(name, data) {
    if (name === 'cart') this.peek = null; clearInterval(this.typer); this.top = this.por && name === 'main'; this._preview(name === 'cart' || name === 'garage' || this.top, name); if (this.screen) this.held[this.screen] = this.data; const open = !this.opaque; this.screen = name; this.api.wait?.(name === 'loading' ? data || {} : null); if (open && this.opaque) this._shot(); this.data = data || (data === undefined && ['results', 'pause'].includes(name) && this.held[name]) || {}; this.sure = null; this.api.screen?.(name);
    if (name === 'campaign') this._campaignStart(); if (name === 'results') this._result(this.data); if (name === 'online') { this.busy = false; this.net?.connect?.(this.opt.name)?.catch?.(() => {}); }
    this.render(true); if (name === 'story') this._line();
  }
  _shot() { const u = this.api.snap?.(); if (u) this.el.style.setProperty('--shot', `url(${u})`); }
  hide() { this.api.wait?.(null); clearInterval(this.typer); this._preview(false); this.screen = null; this.stack = []; this.foc = null; this.scr.innerHTML = ''; this.el.classList.remove('menu'); }
  _preview(on, name) { if (on || this.shown) this.api.preview?.(on ? this.cfg.char : null, on ? this._clear(name) : undefined); this.shown = on; }
  _clear(name = this.screen) { if (name === 'garage') return this.por ? { x: 0, y: this.H * 0.04, w: this.W, h: this.H * 0.32 } : { x: 0, y: 0, w: this.W - 420 * this.u, h: this.H }; return this.top ? { x: this.W * 0.06, y: this.H * 0.24, w: this.W * 0.88, h: this.H * 0.22 } : this.por ? { x: 0, y: 0, w: this.W, h: this.H * 0.47 } : { x: 0, y: 0, w: this.W - 386 * this.u, h: this.H }; }
  render(fresh) {
    if (!this.screen) return; const key = fresh ? this.mem[this.screen] : this.foc && this._key(this.foc); this.el.classList.add('menu'); this.scr.innerHTML = this['s_' + this.screen](); this.foc = null;
    const all = this._all(), pick = (key && all.find((e) => this._key(e) === key)) || this.scr.querySelector('[data-first]') || this.scr.querySelector('.bd [data-f]') || all[0]; if (pick) this._focus(pick, true); if (fresh) this._enter(); if (this.screen === 'board') this._online(); this._need(); this._fit();
  }
  _enter() {
    if (calm() || !this.scr.firstElementChild?.animate) return; const q = (s) => [...this.scr.querySelectorAll(s)], A = (els, from, ms, gap = 0, ease = 'cubic-bezier(.2,1,.3,1)', d = 0) => els.forEach((e, i) => e.animate([from, {}], { duration: ms, delay: d + i * gap, easing: ease, fill: 'backwards' }));
    const s = this.screen; if (s !== 'title' && s !== 'loading') A(q('.hd'), { transform: 'translateY(-60px)', opacity: 0 }, 260);
    if (s === 'title') { const soft = 'cubic-bezier(.2,1.45,.4,1)'; if (!this.logo) A(q('.logo'), { transform: 'scale(.55) rotate(-9deg)', opacity: 0 }, 620, 0, soft); A(q('.live .back'), { transform: 'scale(.6)', opacity: 0 }, 420, 0, soft);
      A(q('.live .letter'), { transform: 'translateY(-90%) rotate(-28deg) scale(1.25)', opacity: 0 }, 420, 42, soft, 180); A(q('.live .wheel'), { transform: 'translateX(-420%) rotate(-540deg)', opacity: 0 }, 900, 0, 'cubic-bezier(.2,.8,.3,1)', 260); A(q('.live .tag,.live .sweet,.live .blossom'), { transform: 'scale(0) rotate(120deg)', opacity: 0 }, 380, 70, soft, 760); A(q('.tap'), { opacity: 0 }, 500, 0, 'ease', 500); }
    if (s === 'main') { A(q('.slab'), { transform: this.por ? 'translateY(100%)' : 'translateX(-100%)' }, 360); A(q('.mi,.lead .logo'), { transform: 'translateX(-50px)', opacity: 0 }, 300, 45, undefined, 120); A(q('.note,.who'), { opacity: 0 }, 260, 60, 'ease', 300); }
    if (s === 'mode') A(q('.tz'), { transform: 'translateY(-110%)' }, 420, 55, 'cubic-bezier(.2,1.25,.4,1)');
    if (s === 'cart') { A(q('.side'), { transform: this.por ? 'translateY(100%)' : 'translateX(100%)' }, 340); A(q('.in>*'), { opacity: 0, transform: 'translateX(26px)' }, 260, 45, undefined, 140); }
    if (s === 'road') { A(q('.po'), { transform: 'translateY(60px) rotate(3deg)', opacity: 0 }, 320, 65); A(q('.set'), { opacity: 0, transform: 'translateX(40px)' }, 300, 0, undefined, 160); }
    if (s === 'campaign') { A(q('.emaki'), { clipPath: 'inset(-20px 100% -20px -20px)' }, 520); A(q('.info'), { opacity: 0 }, 300, 0, 'ease', 260); }
    if (s === 'pause') { A(q('.rail'), { transform: 'translateY(-60px)' }, 200); A(q('.nr'), { height: '0px' }, 360, 45, 'cubic-bezier(.2,1.3,.4,1)', 60); A(q('.cap'), { opacity: 0 }, 260, 0, 'ease', 300); }
    if (s === 'garage') A(q('.side'), { transform: this.por ? 'translateY(100%)' : 'translateX(100%)' }, 340);
    if (s === 'goals') A(q('.pq'), { transform: 'translateY(-30px) rotate(-4deg)', opacity: 0 }, 280, 28, 'cubic-bezier(.2,1.4,.4,1)');
    if (['online', 'lobby', 'join', 'options', 'board'].includes(s)) A(q('.bd>*'), { opacity: 0, transform: 'translateY(26px)' }, 300, 60);
    if (s === 'results' && this._moment()) A(q('.show,.say>*'), { transform: 'scale(.4)', opacity: 0 }, 420, 70, 'cubic-bezier(.2,1.5,.4,1)');
    if (s === 'results') { A(q('.disc'), { transform: 'scale(2.300) rotate(-20deg)', opacity: 0 }, 380, 0, 'cubic-bezier(.3,1.35,.5,1)', 60); A(q('.stamp,.rec'), { transform: 'scale(3)', opacity: 0 }, 240, 160, 'cubic-bezier(.5,0,.6,1)', 480); A(q('.ln'), { transform: 'translateX(70px)', opacity: 0 }, 280, 55, undefined, 220); A(q('.sd>*,.ft'), { opacity: 0, transform: 'translateY(18px)' }, 260, 80, undefined, 480); A(q('.sd .ss .star:not(.off)'), { transform: 'scale(0) rotate(-120deg)' }, 340, 190, 'cubic-bezier(.3,1.7,.5,1)', 700); }
  }

  /* ================= input ================= */
  _bind() {
    const el = this.el, act = (e) => { const t = e.target.closest?.('[data-a]'); if (!t || t.disabled || !this.scr.contains(t)) return; const f = t.closest('[data-f]'); if (f) this._focus(f, true); this._act(t.dataset.a, t); };
    el.addEventListener('click', act);
    el.addEventListener('pointerdown', (e) => {
      el.classList.toggle('touch', e.pointerType === 'touch'); const s = e.target.closest?.('.sl'); if (!s) return; e.preventDefault(); this._focus(s.closest('[data-f]'), true); s.setPointerCapture?.(e.pointerId);
      const set = (ev) => { const r = s.getBoundingClientRect(), o = this._def(s.dataset.sl), w = r.width - 56 * this.u; this._slide(o, o[3] + clamp((ev.clientX - r.left) / w, 0, 1) * (o[4] - o[3])); }; set(e);
      const end = () => { s.removeEventListener('pointermove', set); this.api.sound('move'); }; s.addEventListener('pointermove', set); s.addEventListener('pointerup', end, { once: true }); s.addEventListener('pointercancel', end, { once: true });
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY)) return; el.classList.remove('touch'); const f = e.target.closest?.('[data-f]'); if (f && f !== this.foc && this.scr.contains(f)) this._focus(f); });
    // Typing in a field must not steer the menus.
    for (const k of ['keydown', 'keyup']) el.addEventListener(k, (e) => { if (e.target.tagName === 'INPUT') { e.stopPropagation(); if (k === 'keydown' && (e.key === 'Enter' || e.key === 'Escape')) e.target.blur(); } });
    el.addEventListener('change', (e) => { if (e.target.dataset.name != null) { this._set('name', e.target.value.trim().slice(0, 14)); e.target.value = this.opt.name || ''; this.net?.connect?.(this.opt.name)?.catch?.(() => {}); } });
  }
  _all() { return [...this.scr.querySelectorAll('[data-f]')].filter((e) => !e.disabled && e.offsetParent !== null); }
  _key(e) { return e.dataset.k || e.dataset.adj || e.dataset.a || ''; }
  _focus(e, quiet) {
    if (this.foc === e) return; this.foc?.classList.remove('foc'); this.foc = e; e.classList.add('foc'); this.mem[this.screen] = this._key(e); if (!quiet) this.api.sound('move'); if (this.screen === 'main') this._note();
  }
  nav(dir) {
    if (!this.screen) return; const a = document.activeElement; if (a && a.tagName === 'INPUT') { if (dir === 'back' || dir === 'ok') a.blur(); return; }
    this.el.classList.remove('touch'); if (dir === 'back') return this.back(); if (this.screen === 'title') return dir === 'ok' ? this._act('start') : undefined; if (this.screen === 'story' && !this.data.ask) return dir === 'ok' ? this._act('line') : undefined;
    const f = this.foc; if (!f || !this.scr.contains(f)) { const n = this._all()[0]; if (n) this._focus(n); return; }
    if (dir === 'ok') { if (f.tagName === 'INPUT') { f.focus(); f.select(); return; } if (f.dataset.a) return this._act(f.dataset.a, f); if (f.dataset.adj) return this._adj(f.dataset.adj, 1, true); return; }
    const x = dir === 'left' ? -1 : dir === 'right' ? 1 : 0, y = dir === 'up' ? -1 : dir === 'down' ? 1 : 0; if (x && f.dataset.adj) return this._adj(f.dataset.adj, x);
    // Nearest neighbour in that direction, sideways distance costs more.
    const r = f.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, score = 1e9;
    for (const e of this._all()) {
      if (e === f) continue; const q = e.getBoundingClientRect(), gap = x ? (x > 0 ? q.left - r.right : r.left - q.right) : y > 0 ? q.top - r.bottom : r.top - q.bottom; if (gap < -Math.min(x ? r.width : r.height, x ? q.width : q.height) * 0.45) continue;
      if (x ? (q.left + q.width / 2 - cx) * x <= 2 : (q.top + q.height / 2 - cy) * y <= 2) continue;
      const off = x ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right), mid = x ? Math.abs(q.top + q.height / 2 - cy) : Math.abs(q.left + q.width / 2 - cx), s = Math.max(0, gap) + off * 3 + mid * 0.35; if (s < score) { score = s; best = e; }
    }
    if (best) this._focus(best); else if (y && this.screen === 'main') { const all = this._all().filter((e) => e.classList.contains('mi')); this._focus(all[y > 0 ? 0 : all.length - 1]); }
  }
  back() {
    const s = this.screen; if (s === 'title' || s === 'loading') return; if (s === 'arrange') { this.api.arrange?.(false); this.api.sound('back'); return this._to(this.stack.pop() || 'options'); } if (s === 'pause') return this._act('resume'); if (s === 'results') return this._moment() ? this._prizeTap('next') : this._act('quit'); if (s === 'story') return this._act('skip'); if (s === 'main') { this.api.sound('back'); return this._to('title'); }
    this.api.sound('back'); if (s === 'lobby') { this.net?.leave?.(); this.room = null; } this.err = ''; const to = this.stack.pop() || 'main', keep = to === 'pause' ? undefined : s === 'garage' ? this.held[to] || null : null; this._to(to, keep);
  }
  _act(a, el) {
    const [k, v, w] = a.split(':'), S = this.api.sound, c = this.cfg; let snd = 'ok';
    switch (k) {
      case 'back': return this.back();
      case 'start': S('ok'); this._full(); return this._to('main');
      case 'racenow': S('start'); return this.api.start({ ...c, kind: c.mode === 'trial' ? 'trial' : 'quick' });
      case 'newrace': this.api.quit(); this.stack = ['main', 'mode']; c.kind = 'quick'; S('ok'); return this._to('cart', { then: 'road' });
      case 'rematch': S('start'); return this.api.start({ ...(this.data.config || c), rival: v, seed: undefined });
      case 'arrange': S('ok'); this.go('arrange'); return void this.api.arrange?.(true, false);
      case 'arrreset': S('ok'); return void this.api.option('touchPos', {});
      case 'tips': S('ok'); this.api.resetTips?.(); this.tipsReset = true; this.render(); this.tipsReset = false; return;
      case 'quick': this.cfg.kind = 'quick'; S('ok'); return this.go('mode');
      case 'garage': S('ok'); this.gpick = null; return this.go(k);
      case 'goals': this.gpage = 0; S('ok'); return this.go(k);
      case 'gear': return this._gear(v, w);
      case 'goal': return this._goalTap(v + ':' + w);
      case 'gpage': S('move'); this.gpage += +v; return this.render();
      case 'prize': return this._prizeTap(v);
      case 'campaign': case 'online': case 'board': case 'options': S('ok'); return this.go(k);
      case 'who': S('ok'); this.optTab = 'rider'; return this.go('options');
      case 'mode': c.mode = v; S('ok'); return this.go('cart', { then: 'road' });
      case 'cart': S(this._locked(v) ? 'error' : 'move'); this._cart(v); return;
      case 'turn': S('move'); this._cart(wrap(this.peek || c.char, ROSTER.map((r) => r.id), +v)); return;
      case 'ride': S('ok'); return this.go('cart', { then: 'back' });
      case 'cartok': if (this.data.then === 'back') { if (this.stack.at(-1) === 'lobby') this.net?.setChar?.(c.char); S('ok'); const to = this.stack.pop(); return this._to(to); } S('ok'); if (c.mode === 'ring') return this.api.start({ ...c, kind: 'quick' }); return this.go('road');
      case 'track': S('move'); return this._takeRoad(v);
      case 'cup': S('move'); this.cup = v; return this.render();
      case 'surprise': S('ok'); return this._surprise();
      case 'roads': S('ok'); return this.go('road', { for: v });
      case 'print': S('move'); c.print = v; return this.render();
      case 'go': S('start'); return this.api.start({ ...c, kind: c.mode === 'trial' ? 'trial' : 'quick' });
      case 'adj': return this._adj(v, +w);
      case 'chap': S('move'); this.chap = +v; this.stage = this._open(this.api.chapters[this.chap].stages); return this.render();
      case 'stage': { const st = this._stage(v), was = this.stage === st; if (!this._can(st)) S('error'); else S(was ? 'ok' : 'move'); this.stage = st; if (was && this._can(st)) return this._play(st); return this.render(); }
      case 'play': S('start'); return this._play(this.stage);
      case 'line': return this._next();
      case 'tip': { this.data.more = (this.data.more || 0) + 1; const b = this.scr.querySelector('.ld-tips'), t = document.createElement('div'); S('move'); t.innerHTML = this.s_loading(); return void b?.replaceWith(t.querySelector('.ld-tips')); }
      case 'say': return this._next(+v);
      case 'skip': S('ok'); return this._storyEnd();
      case 'tab': S('move'); this.optTab = v; this.sure = null; return this.render();
      case 'set': S('ok'); this._set(v, v === 'textSize' ? +w : w); return this.render();
      case 'tog': S('ok'); this._set(v, !this.opt[v]); return this.render();
      case 'dice': S('ok'); this._set('name', wrap(this.opt.name, NAMES, 1 + Math.floor(Math.random() * 8))); this.net?.connect?.(this.opt.name)?.catch?.(() => {}); return this.render();
      case 'wipe': if (!this.sure) { S('error'); this.sure = true; return this.render(); } S('ok'); this.sure = null; this.api.store.reset(); for (const q in this.api.store.options) this.api.option(q, this.api.store.options[q]); this.wiped = true; this.render(); this.wiped = false; return;
      case 'rtab': S('move'); this.rec.tab = v; return this.render();
      case 'nquick': if (this.busy) return; S('ok'); this.busy = 'Looking for a race'; this.err = ''; this.render(); return void this.net.quick({ char: c.char });
      case 'ncreate': if (this.busy) return; S('ok'); this.busy = 'Opening a room'; this.err = ''; this.render(); return void this.net.create({ track: c.track, print: c.print, mirror: c.mirror, mode: c.mode === 'trial' ? 'race' : c.mode, laps: c.laps, char: c.char });
      case 'njoin': S('ok'); this.code = ''; this.err = ''; return this.go('join');
      case 'key': if (v === 'del') this.code = this.code.slice(0, -1); else if (this.code.length < 4) this.code += v; this.err = ''; S('move'); this.render(); if (this.code.length === 4 && v !== 'del') this.net.join(this.code, { char: c.char }); return;
      case 'ready': { S('ok'); const me = this.room.players.find((p) => p.me); return void this.net.setReady(!me?.ready); }
      case 'nstart': S('start'); return void this.net.start();
      case 'copy': { S('ok'); const url = this.link(), said = () => this.toast(url ? 'Link copied' : 'Code copied', { kind: 'info' }); if (url && navigator.share && this.el.classList.contains('touch')) return void navigator.share({ title: 'Confused Carts', text: 'Race me in Confused Carts', url }).catch(() => {}); try { navigator.clipboard?.writeText(url || this.room.code).then(said, () => {}); } catch { /* not allowed */ } return; }
      case 'resume': S('ok'); return this.api.resume();
      case 'restart': S('start'); return this.api.restart();
      case 'quit': S('back'); if (this.room) { this.room = null; } return this.api.quit();
      case 'next': return this._after();
      default: S(snd);
    }
  }
  _set(k, v) { this.api.option(k, v); if (k === 'sfx' || k === 'master') this.api.sound('ok'); this._console(); }
  _cart(id) { if (this._locked(id)) { this.peek = id; return this.render(); } this.peek = null; this.cfg.char = id; this.api.preview?.(id, this._clear()); this.render(); const n = this.scr.querySelector('.nm'); if (!calm()) n?.animate?.([{ transform: 'translateX(24px)', opacity: 0 }, {}], { duration: 200, easing: 'ease-out' }); }
  _def(k) { for (const t in OPTS) { const o = OPTS[t].find((q) => q[0] === k); if (o) return o; } return k === 'touchAlpha' ? ['touchAlpha', 'Opacity', 'sl', 0.4, 1, 0.05] : undefined; }
  _slide(o, v) { v = clamp(Math.round(v / o[5]) * o[5], o[3], o[4]); if (Math.abs(v - this.opt[o[0]]) < 1e-6) return; this.api.option(o[0], v); const s = this.scr.querySelector(`[data-sl=${o[0]}]`), w = `calc((100% - 56 * var(--u)) * ${(v - o[3]) / (o[4] - o[3])})`; s.querySelector('.f').style.width = w; s.querySelector('.k').style.left = w; s.querySelector('.n').textContent = pct(v); if (o[0] === 'touchScale') this._console(); }
  _adj(id, d, ok) {
    const c = this.cfg, R = this.rec, tr = IN_CUPS, pr = Object.keys(PRINTS), md = Object.keys(MODES).filter((m) => !MODES[m].soon); this.api.sound('move');
    if (id.startsWith('o_')) { const o = this._def(id.slice(2)); if (o[2] === 'sl') { if (!ok) this._slide(o, this.opt[o[0]] + d * o[5]); return; } if (o[2] === 'tog') this._set(o[0], !this.opt[o[0]]); else this._set(o[0], wrap(this.opt[o[0]], o[3].map((q) => q[0]), d)); return this.render(); }
    if (id.startsWith('n_')) { const s = { ...this.room.settings }, k = id.slice(2); if (k === 'track') { s.track = wrap(s.track, tr, d); s.print = homeSky(s.track, PRINTS); } if (k === 'print') s.print = wrap(s.print, pr, d); if (k === 'mode') s.mode = wrap(s.mode, md.filter((m) => m !== 'trial'), d); if (k === 'laps') s.laps = mod(s.laps - 1 + d, 5) + 1; this.room.settings = s; this.net.settings(s); return this.render(); }
    switch (id) {
      case 'laps': c.laps = mod(c.laps - 1 + d, 5) + 1; break; case 'level': c.level = wrap(LEVELS.find((l) => l[0] === c.level) || LEVELS[1], LEVELS, d)[0]; break; case 'mirror': c.mirror = !c.mirror; break;
      case 'rmode': R.mode = wrap(R.mode, md, d); break; case 'rtrack': R.track = wrap(R.track, tr, d); break; case 'rmirror': R.mirror = !R.mirror; break;
      case 'title': { const T = this._titles(); this._set('title', wrap(this.opt.title || '', ['', ...T.map((t) => t.id)], d)); }
    }
    this.render();
  }
  _titles() { return [...(CAMPAIGN.TITLES || []).filter((t) => this.api.store.unlocked?.('title', t.id)), ...this._prizeTitles()]; }

  /* ================= pieces ================= */
  // The festival behind the menu, out of focus: a still of the last thing the camera saw.
  _bg() { return '<div class="bg"></div>'; }
  _hd(title, k, right = '') { return `<header class="hd"><button class="back nt" data-f data-a="back" aria-label="Back">${icon('back')}</button><h1 class="D">${title}</h1><span class="K">${k}</span><span class="sp"></span>${right}</header>`; }
  _ride() { const c = cartOf(this.cfg.char); return `<button class="ride nt" data-f data-a="ride">${face(c.id)}<span><small>Your cart</small><span class="D">${c.name}</span></span></button>`; }
  _camp() { const s = this.api.store?.campaign?.stars || {}, all = (this.api.chapters || []).flatMap((c) => c.stages); return { stars: s, all, got: all.reduce((n, q) => n + (s[q.id] || 0), 0), max: all.length * 3 }; }

  /* ================= screens ================= */
  s_title() { return `<div class="scr title" data-a="start">${layers(this.logo)}<div class="tap D" data-f>${this.el.classList.contains('touch') ? 'Tap to start' : 'Press Enter'}</div></div>`; }
  s_main() {
    const c = this._camp(), T = this._titles().find((t) => t.id === this.opt.title);
    return `<div class="scr main"><div class="slab"></div>
      <nav class="lead">${logo()}${MENU.map((m, i) => `<button class="mi" data-f data-a="${m[0]}"${i ? '' : ' data-first'}><span class="em">${pic('menu:' + m[0])}</span><span class="D">${m[1]}</span><span class="K">${m[2]}</span></button>`).join('')}</nav>
      <button class="who nt" data-f data-a="who">${face(this.cfg.char)}<span><span class="D">${esc(this.opt.name || 'Rider')}</span><span class="stars">${icon('star')}${c.got} of ${c.max}${T ? ` <span style="color:var(--cream)">${esc(T.name)}</span>` : ''}</span></span></button>
      <button class="gbtn nt" data-f data-a="goals"><span class="K">目標</span><span class="D">Goals</span><small>${this.api.store?.won || 0} of ${PRIZES.length}</small>${this.api.store?.fresh?.length ? '<b class="new"></b>' : ''}</button>
      <div class="note"><div class="slip tx"><div class="D"></div><p></p></div></div><button class="now nt" data-f data-a="racenow">${face(this.cfg.char)}<span><span class="D">Race now</span><small>${MODES[this.cfg.mode].name}, ${LAYOUTS[this.cfg.mode === 'ring' ? 'ring' : this.cfg.track].name}, ${cartOf(this.cfg.char).name}</small></span></button>${this._forgets()}</div>`;
  }
  // The browser would not keep the save: say so, once and quietly.
  _forgets() { return this.api.store?.persistent === false ? '<p class="nosave">This browser forgets. Progress is lost when you close the game.</p>' : ''; }
  _note() { const m = MENU.find((q) => q[0] === this.foc?.dataset.a) || ['', 'Your name', '', 'rider', 'Change your name and rider title.'], n = this.scr.querySelector('.note'); if (!n) return; n.querySelector('.D').textContent = m[1]; n.querySelector('p').textContent = m[4]; }
  s_mode() {
    return `<div class="scr mode ${Object.values(MODES).filter((m) => !m.soon).length > 5 ? 'many' : ''}">${this._bg()}${this._hd('Choose a mode', '種目')}<div class="bd">${Object.entries(MODES).filter(([, m]) => !m.soon).map(([id, m]) => `<button class="tz" data-f data-a="mode:${id}"${id === this.cfg.mode ? ' data-first' : ''} style="--pc:${PANEL[id]}"><span class="pic">${pic('mode:' + id)}</span><span class="big K V">${m.jp}</span><span class="tx"><span class="D">${m.name}</span><p>${m.text}</p></span></button>`).join('')}</div></div>`;
  }
  s_cart() {
    const c = cartOf(this.cfg.char), st = [['speed', 'Speed'], ['accel', 'Launch'], ['handling', 'Grip'], ['drift', 'Drift'], ['weight', 'Weight']], back = this.data.then === 'back', hid = this._peeked();
    return `<div class="scr cart ${ROSTER.length > 6 ? 'many' : ''}" style="--cc:${CART_TONE[c.id] || '#5d45a3'}">${this._hd('Choose a cart', '車')}
      <button class="turn t1" data-f data-a="turn:-1" aria-label="Previous cart">${icon('tri')}</button><button class="turn t2" data-f data-a="turn:1" aria-label="Next cart">${icon('tri')}</button>
      <div class="side"><i></i><i></i><div class="wm K">${hid ? '？' : c.kanji}</div><div class="in">
        <div class="nm"><div class="D">${hid ? '???' : c.name}</div><p>${hid ? 'Not yours yet' : `The ${c.beast} cart`}</p></div>
        ${hid ? this._lockedCard(hid) : `<div class="st">${st.map(([k, n]) => `<span>${n}</span><span class="pips">${[1, 2, 3, 4, 5].map((i) => `<b class="${i <= c.stats[k] ? 'on' : ''}"></b>`).join('')}</span>`).join('')}</div>
        <div class="ab slip"><span class="pic">${pic('skill:' + c.id)}</span><span><span class="D">${c.ability.name}</span><span class="K">${c.ability.jp}</span><p>${c.ability.text}</p></span></div>`}
        <div class="six">${this._sixes()}</div>
        <div class="two">${btn('garage', 'Dress up', { k: '飾' })}${btn('cartok', back ? 'Ride this one' : this.cfg.mode === 'ring' ? 'Into the ring' : 'Pick a road', { cls: 'pri', ico: 'next', dis: !!hid }).replace('data-f', 'data-f data-first')}</div>
      </div></div></div>`;
  }
  s_road() {
    if (this.data.for) return this._roadScreen('', this._hd('Choose a road', '道'));
    const c = this.cfg, trial = c.mode === 'trial', timed = c.mode === 'coins' || c.mode === 'knockout', lv = LEVELS.find((l) => l[0] === c.level) || LEVELS[1];
    return this._roadScreen(`<div class="set">${this._skies()}
        <div class="rows">${timed ? '' : row('laps', 'Laps', c.laps)}${trial ? '' : row('level', 'Rivals', lv[1])}${row('mirror', 'Mirror road', c.mirror ? 'On' : 'Off')}</div>
        <div class="go">${btn('surprise', 'Surprise me', { cls: 'dice' })}${btn('go', 'Start race', { cls: 'pri', k: '出走' }).replace('data-f', 'data-f data-first')}</div></div>`, this._modeHead());
  }

  // The three goals of a road, in words, with a tick for each one this race met.
  _goals(c, r) {
    const won = this.api.store?.seals?.(c.track, this.levelIndex(c.level)) || 0, G = [['Finish in the top 3', r.place <= 3], ['Land 3 gold drifts', r.golds >= 3], ['Take 5 hits or fewer', r.hits <= 5]];
    return `<ul class="rgoals slip"><li class="h">Road goals</li>${G.map(([t, ok], i) => `<li class="${ok || won & (1 << i) ? 'on' : ''}"><b>${ok || won & (1 << i) ? icon('check') : ''}</b>${t}${!ok && won & (1 << i) ? ' (done before)' : ''}</li>`).join('')}</ul>`;
  }
  _seals(track, lv) { const n = this.api.store?.seals?.(track, lv) || 0; return `<span class="seals">${['Top 3', '3 gold drifts', '5 hits or fewer'].map((t, i) => `<b class="${n & (1 << i) ? 'on' : ''}" title="${t}">${t}</b>`).join('')}</span>`; }

  /* ---- campaign ---- */
  _stage(id) { return this._camp().all.find((s) => s.id === id); }
  _can(st) { return this.api.store?.unlocked?.('stage', st.id) ?? true; }
  _open(list) { const s = this._camp().stars, ok = list.filter((q) => this._can(q)); return ok.find((q) => !s[q.id]) || ok[ok.length - 1] || list[0]; }
  _campaignStart() { const { all } = this._camp(); this.cfg.kind = 'campaign'; const want = this.data?.stage?.id && this._stage(this.data.stage.id); if (want) this.stage = want; if (!this.stage || this.fromResult) this.stage = this._open(all); this.fromResult = false; this.chap = Math.max(0, this.api.chapters.findIndex((c) => c.stages.includes(this.stage))); }
  s_campaign() {
    const ch = this.api.chapters, c = ch[this.chap], S = this._camp(), st = c.stages.includes(this.stage) ? this.stage : (this.stage = this._open(c.stages)), n = c.stages.length, can = this._can(st), L = roadOf(st.track), por = this.por, num = S.all.indexOf(st) + 1;
    const pos = c.stages.map((_, i) => (por ? [i < 3 ? 15 + 35 * i : 50 + 17.5 * (n - 4 - 2 * (i - 3)), i < 3 ? 34 : 74] : [9 + (82 * i) / Math.max(1, n - 1), i % 2 ? 60 : 38])), px = pos.map((p) => [p[0] * 8, p[1] * 2]);
    let d = `M${px[0]}`; for (let i = 1; i < n; i++) { const a = px[i - 1], b = px[i], m = (a[0] + b[0]) / 2; d += `C${m} ${a[1]} ${m} ${b[1]} ${b[0]} ${b[1]}`; }
    return `<div class="scr camp">${this._bg()}${this._hd('Story', '絵巻', `<div class="tabs">${ch.map((q, i) => `<button class="tab D ${i === this.chap ? 'sel' : ''}" data-f data-a="chap:${i}"><span class="K">${q.no || NUM[i + 1]}</span><span class="n">${q.name}</span></button>`).join('')}</div>`)}<div class="bd"><p class="aim">${esc(c.intro)}</p>
      <div class="emaki" style="background-image:var(--p-sky-${st.print})"><svg class="path" viewBox="0 0 800 200" preserveAspectRatio="none"><g fill="none" stroke-linecap="round"><path d="${d}" stroke="#5a1f12" stroke-width="14" vector-effect="non-scaling-stroke"/><path d="${d}" stroke="#ffce5c" stroke-width="10" vector-effect="non-scaling-stroke"/><path d="${d}" stroke="#fff6d6" stroke-width="3" stroke-dasharray="1 11" vector-effect="non-scaling-stroke"/></g></svg>
      ${c.stages.map((q, i) => { const ok = this._can(q), s = S.stars[q.id] || 0; return `<button class="node ${ok ? '' : 'lock'} ${q === st ? 'sel' : ''}" data-f data-a="stage:${q.id}" style="left:${pos[i][0]}%;top:${pos[i][1]}%" aria-label="${esc(q.name)}">${face(q.id === 'last' ? 'thief' : q.boss || q.rival)}<span class="no D">${ok ? S.all.indexOf(q) + 1 : icon('lock')}</span>${ok ? stars(s) : ''}</button>`; }).join('')}</div>
      <div class="info"><div class="l"><div class="K">${st.jp}</div><div class="D">${num}. ${esc(st.name)}</div><div class="chips"><span>${MODES[st.mode].name}</span><span>${L.name}${st.mirror ? ', mirrored' : ''}</span><span>${PRINTS[st.print].name}</span></div></div>
      <ol class="goals slip">${can ? st.goals.map((g, i) => `<li>${star(i < (S.stars[st.id] || 0))}<span>${esc(g.text)}</span></li>`).join('') : `<li>${st.soon ? 'Under construction. The builders followed the map and are now in another country.' : 'Win a star in the stage before, or try it three times.'}</li>`}</ol>
      <div class="r">${this._ride()}${btn('play', can ? 'Race' : 'Locked', { cls: 'pri', k: can ? '出走' : '', dis: !can, ico: can ? '' : 'lock' }).replace('data-f', 'data-f data-first')}</div></div></div></div>`;
  }
  _play(st) {
    this._story(st, 'before', () => this.api.start({ kind: 'campaign', stage: st, track: st.track, print: st.print, mirror: !!st.mirror, mode: st.mode, laps: st.laps, level: st.level, char: this.cfg.char }));
  }
  /* A scene: lines from the story, one at a time. A line with choices waits for one of its buttons. */
  _story(st, when, done) {
    const tale = this.api.store?.tale || {}, S = scene(st.id, when, tale); if (!S?.length) return done();
    this.go('story', { st, when, tale, S, done, i: 0, on: {} });
  }
  s_story() {
    const { st, when } = this.data;
    return `<div class="scr story" data-a="line"><div class="land t-${st.print}"></div><div class="dusk"></div>
      <div class="top"><span class="hanko D" style="width:calc(38*var(--u));height:calc(38*var(--u))">${this._camp().all.indexOf(st) + 1}</span><span class="tt"><span class="D ol">${esc(st.name)}</span><span class="K au">${st.jp}</span>${when === 'before' ? `<span class="aim2"><b>Goal</b> ${esc(st.goals[0].text)}</span>` : ''}</span></div>
      <div class="who wl"></div><div class="who wr"></div><div class="ask"></div><div class="say slip"><div class="tag D"></div><p></p><span class="dots D"></span><span class="more">${icon('tri')}</span></div>${btn('skip', 'Skip', { cls: 'sm skip' })}</div>`;
  }
  _line(pick) {
    const D = this.data, l = (D.line = D.S.next(pick)); if (!l) return this._storyEnd();
    const who = l.who, c = cartOf(who) || CAST[who], q = (s) => this.scr.querySelector(s); D.i++; D.ask = false;
    // Aiko stands on the left, everybody else on the right. The narrator takes the left when she is not there.
    const side = who === 'crane' || (who === 'narrator' && D.on.l !== 'crane') ? 'l' : 'r', e = q('.w' + side);
    if (D.on[side] !== who) {
      D.on[side] = who; const own = PORTRAITS.includes(who) ? '' : drawn(who); e.classList.toggle('em', !!own); e.innerHTML = own ? face(who) : pic('bust:' + who); if (!own) this.api.want?.('bust:' + who);
      if (!calm()) e.animate([{ transform: `translateX(${side === 'l' ? -120 : 120}px)`, opacity: 0 }, {}], { duration: 260, easing: 'cubic-bezier(.2,1.2,.4,1)' });
    }
    for (const s of ['l', 'r']) q('.w' + s).classList.toggle('dim', !!D.on[s] && s !== side); e.dataset.mood = l.mood;
    if (l.sfx) this.api.sound(l.sfx);
    this._need();
    q('.say').classList.toggle('right', side === 'r'); q('.tag').innerHTML = `<span class="K">${c?.kanji || ''}</span>${esc(c?.name || who)}`; q('.dots').textContent = `${D.i} / ${D.S.length}`; q('.ask').innerHTML = ''; q('.story').classList.remove('asks');
    const p = q('.say p'), show = () => { this.typer = null; if (l.choices) this._ask(l.choices); }; clearInterval(this.typer); if (calm()) { p.textContent = l.text; return show(); }
    p.innerHTML = `<span></span><span style="opacity:0"></span>`; const [a, b] = p.children; let n = 0; const put = () => { a.textContent = l.text.slice(0, n); b.textContent = l.text.slice(n); }; put();
    this.full = () => { clearInterval(this.typer); n = l.text.length; put(); show(); }; this.typer = setInterval(() => { n = Math.min(l.text.length, n + 2); put(); if (n >= l.text.length) this.full(); }, 28);
  }
  _ask(list) {
    const e = this.scr.querySelector('.ask'); this.data.ask = true; e.innerHTML = list.map((t, i) => btn('say:' + i, esc(t), { cls: 'sm' })).join(''); this.scr.querySelector('.story').classList.add('asks'); this.scr.querySelector('.story').style.setProperty('--n', list.length); this.foc = null; this._focus(e.firstChild, true);
    if (!calm()) [...e.children].forEach((b, i) => b.animate?.([{ transform: 'translateY(16px)', opacity: 0 }, {}], { duration: 220, delay: i * 60, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' }));
  }
  _next(pick) { if (this.typer) return this.full(); if (this.data.ask && !(pick >= 0)) return; this.api.sound(this.data.ask ? 'ok' : 'move'); this._line(pick); }
  _storyEnd() { clearInterval(this.typer); this.typer = null; const D = this.data; this.api.store?.saveTale?.(D.tale); if (this.stack.at(-1) !== undefined) this.stack.pop(); D.done(); }

  /* ---- options ---- */
  s_options() {
    const o = this.opt, tab = this.optTab, ctl = (q) => {
      const [k, lb, t] = q; if (t === 'sl') { const w = `calc((100% - 56 * var(--u)) * ${clamp((o[k] - q[3]) / (q[4] - q[3]), 0, 1)})`; return `<div class="row adj" data-f data-adj="o_${k}"><div class="lb">${lb}</div><div class="sl" data-sl="${k}"><i class="f" style="width:${w}"></i><i class="k" style="left:${w}"></i><span class="n">${pct(o[k])}</span></div></div>`; }
      if (t === 'act') return `<div class="row"><div class="lb">${lb}</div>${btn(k, k === 'tips' && this.tipsReset ? 'Done' : q[3], { cls: 'sm' })}</div>`;
      if (t === 'tog') return `<div class="row adj" data-f data-adj="o_${k}" data-a="tog:${k}"><div class="lb">${lb}</div><div class="tog ${o[k] ? 'on' : ''}"></div></div>`;
      return `<div class="row adj ${q[3].length > 2 ? 'tall' : ''}" data-f data-adj="o_${k}"><div class="lb">${lb}</div><div class="seg">${q[3].map(([v, n]) => `<button tabindex="-1" class="${String(o[k]) === String(v) ? 'sel' : ''}" data-a="set:${k}:${v}">${n}</button>`).join('')}</div></div>`;
    };
    const T = this._titles(), body = tab !== 'rider' ? OPTS[tab].map(ctl).join('') : `<div class="row"><div class="lb">Name</div><input class="inp" data-f data-k="name" data-name maxlength="14" value="${esc(o.name)}" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="Your name"></div>
      <div class="row"><div class="lb">Name me</div>${btn('dice', 'Surprise', { cls: 'sm', ico: 'dice' })}</div>
      ${T.length ? row('title', 'Title', esc(T.find((t) => t.id === o.title)?.name || 'None')) : '<div class="row"><div class="lb">Title</div><span class="note2">Win stages in Story to earn one</span></div>'}
      <div class="row"><div class="lb">Start over<br><span class="note2">${this.wiped ? 'Everything is cleared.' : 'Clears stars, records and options.'}</span></div>${btn('wipe', this.sure ? 'Yes, clear it all' : 'Clear', { cls: 'sm' + (this.sure ? ' pri' : '') })}</div>`;
    return `<div class="scr opt">${this._bg()}${this._hd('Options', '調整')}<div class="bd"><div class="nav">${TABS.map(([k, n, i]) => `<button class="ot ${k === tab ? 'sel' : ''}" data-f data-a="tab:${k}"${k === tab ? ' data-first' : ''}>${icon(i)}<span>${n}</span></button>`).join('')}</div><div class="tray nt" style="--n:9u"><div class="${tab === 'sound' || tab === 'picture' ? 'airy' : ''}">${body}</div>${this._forgets()}</div></div></div>`.replace('--n:9u', '--n:calc(9 * var(--u))');
  }

  s_arrange() {
    const o = this.opt, w = `calc((100% - 56 * var(--u)) * ${clamp((o.touchAlpha - 0.4) / 0.6, 0, 1)})`;
    return `<div class="scr arr"><div class="bar nt" data-ui><p class="D">Drag a button to move it</p><div class="row adj" data-f data-adj="o_touchAlpha"><div class="lb">Opacity</div><div class="sl" data-sl="touchAlpha"><i class="f" style="width:${w}"></i><i class="k" style="left:${w}"></i><span class="n">${pct(o.touchAlpha)}</span></div></div><div class="bt">${btn('arrreset', 'Reset', { cls: 'sm' })}${btn('back', 'Done', { cls: 'sm pri' }).replace('data-f', 'data-f data-first')}</div></div></div>`;
  }
  // Full screen, and landscape held if the phone already is. Refusals are ignored.
  _full() {
    if (!this.el.classList.contains('touch')) return; const d = document.documentElement, lock = () => { if (innerWidth > innerHeight) screen.orientation?.lock?.('landscape')?.catch?.(() => {}); };
    try { const p = document.fullscreenElement ? null : d.requestFullscreen?.({ navigationUI: 'hide' }); if (p?.then) p.then(lock, () => {}); } catch { /* not allowed */ }
  }

  /* ---- records ---- */
  s_board() {
    const R = this.rec, on = R.tab === 'online', kind = MODES[R.mode].board, rows = on ? this.netRows || [] : this.api.store?.board?.(R.mode, R.mode === 'ring' ? 'ring' : R.track, R.mode !== 'ring' && R.mirror) || [];
    const val = (e) => (kind === 'coins' ? `${e.coins} gold` : kind === 'rice' ? `${e.rice || 0} rice` : kind === 'place' ? ordinal(e.place || 1) + ` <span style="opacity:.7">${time(e.time, 0).replace('.0', '')}</span>` : time(e.time)), pick = (id, v, k) => `<div class="pick adj nt" data-f data-adj="${id}">${step(id, `${v}${k ? `<small>${k}</small>` : ''}`)}</div>`;
    const msg = on && !this.net ? ['Online records are off', 'This copy is not connected to a game server. Your own records are on the other tab.'] : on && this.netWait ? ['Fetching', 'Asking the server for the best of the best.'] : !rows.length ? ['A clean sheet', 'Nobody has set a record here yet. It could be you.'] : null;
    return `<div class="scr recs">${this._bg()}${this._hd('Records', '番付', `<button class="tab D ${on ? '' : 'sel'}" data-f data-a="rtab:local">This device</button><button class="tab D ${on ? 'sel' : ''}" data-f data-a="rtab:online">Online</button><button class="tab D" data-f data-a="goals">Goals</button>`)}<div class="bd">
      <div class="flt">${pick('rmode', MODES[R.mode].name, MODES[R.mode].jp)}${pick('rtrack', `<span>${R.mode === 'ring' ? '' : icon('map')}${LAYOUTS[R.mode === 'ring' ? 'ring' : R.track].name}</span>`, LAYOUTS[R.mode === 'ring' ? 'ring' : R.track].jp).replace('data-f', 'data-f data-a="roads:rec"')}${pick('rmirror', R.mirror ? 'Mirrored' : 'Normal way', R.mirror ? '逆' : '正')}</div>
      <ol class="sheet slip">${Array.from({ length: 10 }, (_, i) => { const e = rows[i]; return `<li class="rk n${i + 1} ${e ? '' : 'emp'}"><span class="K">${NUM[i + 1]}</span>${e ? face(e.char) : '<span class="crest"></span>'}<span class="nm">${e ? esc(e.name) : ''}</span><span class="t">${e ? val(e) : ''}</span></li>`; }).join('')}${msg ? `<li class="empty"><div><p class="D">${msg[0]}</p>${msg[1]}</div></li>` : ''}</ol></div></div>`;
  }
  _online() {
    const R = this.rec, road = R.mode === 'ring' ? 'ring' : R.track, k = [R.mode, road, R.mirror].join(); if (R.tab !== 'online' || !this.net || this.netKey === k) return; this.netKey = k; this.netRows = []; this.netWait = true; const done = (r) => { if (this.netKey !== k) return; this.netRows = r || []; this.netWait = false; if (this.screen === 'board') this.render(); setTimeout(() => { if (this.netKey === k) this.netKey = null; }, 15000); };
    this.render(); Promise.resolve(this.net.board({ mode: R.mode, track: road, mirror: R.mode !== 'ring' && R.mirror })).then(done, () => done([]));
  }

  /* ---- online ---- */
  s_online() {
    const door = (a, name, k, ic, text, tone) => `<button class="door" style="--dc:${tone}" data-f data-a="${a}"><span class="pane"><span class="kk K V">${k}</span><span class="pic">${pic(ic)}</span></span><span class="cap"><span class="D">${name}</span><p>${text}</p></span></button>`;
    if (!this.net) return `<div class="scr net">${this._bg()}${this._hd('Online', '対戦')}<div class="bd c"><div class="closed"><div class="shut">${pic('menu:online')}</div><div class="msg"><div class="D">Not connected yet</div><p>Racing friends needs a game server, and this copy of the game is not linked to one yet. Everything else works without the internet.</p><div class="bt">${btn('quick', 'Race the carts here', { cls: 'pri' }).replace('data-f', 'data-f data-first')}</div></div></div></div></div>`;
    return `<div class="scr net">${this._bg()}${this._hd('Online', '対戦', `<span class="err">${esc(this.err || (this.busy ? this.busy + '...' : ''))}</span>${this._ride()}`)}<div class="bd">${door('nquick', 'Quick match', '即戦', 'menu:quick', 'Jump into the next open race.', '#e23a26')}${door('ncreate', 'Open a room', '開門', 'menu:online', 'Get a code and invite up to five friends.', '#2f93b8')}${door('njoin', 'Join a room', '入門', 'menu:campaign', 'Type the four letter code a friend gave you.', '#8a4fc4')}</div></div>`;
  }
  s_join() {
    return `<div class="scr net">${this._bg()}${this._hd('Join a room', '入門')}<div class="bd c"><div class="join"><div><div class="D" style="font-size:calc(19*var(--u))">Room code</div><div class="code">${[0, 1, 2, 3].map((i) => `<span class="tile ${this.code[i] ? '' : 'no'}">${this.code[i] || ''}</span>`).join('')}</div><p class="err">${esc(this.err || (this.code.length === 4 ? 'Knocking...' : ''))}</p></div>
      <div class="pad">${KEYS19.map((k) => `<button class="key" data-f data-a="key:${k}">${k}</button>`).join('')}<button class="key" data-f data-a="key:del" aria-label="Delete">${icon('del')}</button></div></div></div></div>`;
  }
  s_lobby() {
    const r = this.room || { code: '----', players: [], settings: {} }, me = r.players.find((p) => p.me), host = !!me?.host, s = r.settings || {}, all = r.players.length > 1 && r.players.every((p) => p.ready || p.host), pub = r.public ?? r.pub;
    const set = (id, lb, v, open) => (host ? row('n_' + id, lb, v).replace('data-f', open ? `data-f data-a="${open}"` : 'data-f') : `<div class="row"><div class="lb">${lb}</div><span class="D" style="font-size:calc(12*var(--u))">${v}</span></div>`);
    return `<div class="scr lobby">${this._bg()}${this._hd(pub ? 'Open race' : 'Your room', '控え所', `<span class="err">${esc(this.err)}</span>`)}<div class="bd"><div class="lf"><div>${pub ? '<p>The race starts with whoever is here. House drivers fill the empty carts.</p>' : `<p style="margin-bottom:calc(7*var(--u))">${this.link() ? 'Tap to send friends the link, or tell them this code' : 'Friends join with this code'}</p><button class="plq" style="display:flex;width:100%" data-f data-a="copy" aria-label="Copy the room code">${[...(r.code || '----')].map((c) => `<span class="tile">${esc(c)}</span>`).join('')}</button>`}</div>
      <div class="set nt"><div>${set('track', 'Road', LAYOUTS[s.track]?.name || '', 'roads:lobby')}${set('mode', 'Mode', MODES[s.mode]?.name || '')}${set('print', 'Sky', PRINTS[s.print]?.name || '')}${set('laps', 'Laps', s.laps || 3)}</div></div></div>
      <div class="rt"><div class="seats">${Array.from({ length: 6 }, (_, i) => { const p = r.players[i]; return p ? `<div class="seat">${face(p.char)}<span class="x"><span class="nm" style="display:block">${esc(p.name)}</span><small>${p.host ? 'Host' : p.me ? 'You' : cartOf(p.char)?.name || ''}${p.host && p.me ? ', you' : ''}</small></span>${p.ready || p.host ? `<span class="hanko K">${p.host ? '主' : '可'}</span>` : ''}</div>` : `<div class="seat free">${s.fill === false ? 'Empty seat' : 'House driver'}</div>`; }).join('')}</div>
      <div class="ft">${this._ride()}${host ? btn('nstart', all || r.players.length > 1 ? 'Start race' : 'Start with house drivers', { cls: 'pri', k: '出走' }) : btn('ready', me?.ready ? 'Not ready' : 'Ready', { cls: me?.ready ? '' : 'pri', k: me?.ready ? '' : '可' })}</div></div></div></div>`.replace('class="btn nt pri"', 'class="btn nt pri" data-first');
  }

  /* ---- pause, results, loading ---- */
  s_pause() {
    const c = this.data.config || this.cfg, on = this.data.online, n = (a, k, l, cls = '') => `<button class="nr ${cls}" data-f data-a="${a}"><span class="K V">${k}</span><span class="D">${l}</span></button>`;
    return `<div class="scr halt"><div class="rail"></div><div class="noren">${n('resume', '再開', 'Resume', 'pri')}${on ? '' : n('restart', '再走', 'Restart')}${n('options', '調整', 'Options')}${n('quit', '退出', 'Leave')}</div><div class="cap"><span class="K">${LAYOUTS[c.track]?.jp || ''}</span><span class="D ol">${on ? 'The race goes on without you' : 'Paused'}</span><span>${LAYOUTS[c.track]?.name || ''}, ${MODES[c.mode]?.name || ''}</span></div></div>`;
  }
  _result(d) {
    const st = d.stage || d.config?.stage; this.fromResult = !!st; if (st && !d.goals && d.result) d.goals = this.api.judge(st, d.result); if (d.goals?.judged) d.goals = d.goals.judged;
    const s = d.goals?.stars; if (s && !(d.won?.length && !d.shown)) [...Array(s)].forEach((_, i) => setTimeout(() => { if (this.screen === 'results') this.api.sound('star'); }, 760 + i * 190));
  }
  s_results() {
    if (this._moment()) { if (!this.data.sorted) { this.data.sorted = true; const all = this.data.won, d = all.filter((p) => p.kind === 'driver'); this.data.won = d.length ? d : all.slice(0, 1); this.data.also = all.filter((p) => !this.data.won.includes(p)); } return this.s_prize(); }
    const d = this.data, r = d.result || {}, st = d.stage, g = d.goals, mode = r.mode || d.config?.mode || 'race', kind = MODES[mode].board, rows = (d.table || d.rows || []).slice().sort((a, b) => a.place - b.place), trial = mode === 'trial', pass = st ? g?.passed : true;
    const rec = d.rank?.best, first = d.rank?.first, head = st ? (pass ? 'Stage cleared' : 'Not this time') : trial ? 'Your time' : r.place === 1 ? 'You won' : r.out ? (mode === 'ring' ? 'Into the sea' : 'Carried off') : mode === 'ring' ? 'Bout over' : 'Race over', num = trial ? `<div class="num t D ol">${time(r.time)}</div>` : `<div class="num D ol">${r.place}<sup>${ordinal(r.place || 1).replace(/\d+/, '')}</sup></div>`;
    const mine = rows.find((q) => q.me ?? q.kind === 'human'), bout = mode === 'ring';
    const big = bout ? `${mine?.bumps || 0} bumps` : kind === 'rice' ? `${r.rice || 0} rice` : kind === 'coins' ? `${r.coins} gold` : trial ? `Best lap ${time(r.best)}` : time(r.time), sub = bout ? `Lanterns left: ${mine?.lives || 0}` : trial ? (r.coins ? `${r.coins} gold on the way` : '') : r.best && kind !== 'coins' && kind !== 'rice' ? `Best lap ${time(r.best)}` : '';
    // Three facts about this race: best chain, who kept getting you, the closest moment.
    const nem = r.nemesis, facts = [
      r.chain > 1 ? `Best chain: ${r.chain} turbos` : r.golds ? `Gold drifts: ${r.golds}` : 'No gold drift this time',
      nem ? `${nem.name} got you ${nem.n} ${nem.n === 1 ? 'time' : 'times'}` : r.hits ? `Hits taken: ${r.hits}` : 'Nobody got you',
      r.margin != null ? `Won or lost by ${r.margin.toFixed(2)} s` : r.near ? `Close calls: ${r.near}` : 'No close calls',
    ];
    const rematch = nem && !st && !d.online && !trial;
    const fast = Math.min(...(r.laps || [])), table = trial ? (r.laps || []).slice(0, 6).map((l, i) => ({ name: `Lap ${i + 1}`, char: r.char, place: i + 1, time: l, me: l === fast })) : rows;
    const cup = !trial && !r.out && r.place <= 3, un = (d.unlocked || []).filter((u) => u.kind !== 'stage')[0];
    return `<div class="scr res">${this._bg()}<header class="hd"><h1 class="D">${head}</h1><span class="K">${pass && (r.place <= 3 || st || trial) ? '勝負あり' : '無念'}</span><span style="padding-top:.3em">${st ? esc(st.name) : `${LAYOUTS[d.config?.track]?.name || ''}, ${MODES[mode].name}`}</span><span class="sp"></span></header><div class="bd">
      <div class="pl"><div class="disc ${cup ? 'cup' : trial || r.place <= 3 ? '' : 'lo'}">${cup ? pic('cup:' + r.place) : ''}${num}<span class="stamp hanko K V">${trial ? '独走' : r.out ? '脱落' : (NUM[r.place] || '') + '着'}</span></div><div class="big D ol">${big}</div><p style="text-align:center">${sub}</p>${st || !LAYOUTS[d.config?.track] ? '' : `<p class="rb">${LAYOUTS[d.config.track].blurb}</p>`}</div>
      <div class="tb">${table.slice(0, 6).map((q) => { const me = q.me ?? q.kind === 'human'; return `<div class="ln ${me ? 'me' : ''} ${q.out ? 'out' : ''}"><span class="K">${NUM[q.place] || q.place}</span>${face(q.char)}<span class="nm">${esc(q.name)}</span><span class="t">${bout ? (q.out || !q.lives ? 'Out' : `${q.lives} left`) : kind === 'rice' ? `${q.rice || 0} rice` : kind === 'coins' ? `${q.coins} gold` : q.out ? 'Out' : (q.est ? '~' : '') + time(q.time)}</span></div>`; }).join('')}</div>
      <div class="sd">${st ? `${stars(g?.stars || 0)}${r.bossLine ? `<p class="bline" style="text-align:center;margin:0 0 4px">${esc(r.bossLine)}</p>` : ''}<ol class="goals slip">${st.goals.map((q, i) => `<li class="${g?.goals?.[i] ? '' : 'bad'}">${star(g?.goals?.[i])}<span>${esc(q.text)}</span></li>`).join('')}</ol>${this._nextCard()}` : `${rec ? '<div class="rec hanko D">New record</div>' : first ? '<div class="banner D">First time set</div>' : d.rank?.rank ? `<div class="banner D">Number ${d.rank.rank} on the board</div>` : ''}<ul class="facts slip">${facts.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${d.config?.kind === 'quick' && mode === 'race' ? this._goals(d.config, r) : ''}${this._nextCard() || `<p class="tip">${esc(this._tip(r, rows, kind, trial))}</p>`}`}${st && (!pass || !(d.unlocked || []).length) || (!st && r.place === 1) ? `<p class="tip quip">${esc(cartOf(r.char || this.cfg.char).name)}: "${esc(d.excuse ||= resultLine({ char: r.char || this.cfg.char, road: st?.track || d.config?.track, mode, won: st ? pass : r.place === 1, seed: Date.now() % 1e6 }))}"</p>` : ''}${un ? `<div class="banner D">${icon('scroll')}${un.kind === 'title' ? 'New title: ' : 'Open now: '}${esc(un.name)}</div>`.replace('class="ico', 'style="width:calc(22*var(--u));height:calc(22*var(--u))" class="ico') : ''}</div></div>
      <div class="ft">${btn('quit', st ? 'Map' : 'Menu')}${d.online ? '' : rematch ? btn('rematch:' + nem.char, 'Rematch with ' + esc(nem.name), { cls: r.place !== 1 ? 'pri' : '' }) : btn('restart', 'Again', { k: '再走', cls: (st ? !pass : r.place !== 1) ? 'pri' : '' })}${st ? (d.hasNext || pass ? btn('next', d.hasNext ? 'Next stage' : 'The end', { k: '先へ', cls: pass ? 'pri' : '' }) : '') : btn(d.online ? 'quit' : 'newrace', d.online ? 'Back to rooms' : 'New race', { k: '先へ', cls: d.online || r.place === 1 ? 'pri' : '' })}</div></div>`.replace(/class="btn nt pri"/, 'class="btn nt pri" data-first');
  }
  // A tall narrow screen: rows close up, then the least important lines go, until the results fit above the buttons.
  _fit() {
    const scr = this.scr?.querySelector('.res'), bd = scr?.querySelector('.bd'); if (!bd) return; const gone = scr.querySelectorAll('[data-gone]'), over = () => bd.scrollHeight > bd.clientHeight + 1;
    scr.classList.remove('tight', 'tighter'); for (const e of gone) { e.style.display = ''; delete e.dataset.gone; } if (!this.por) return;
    const drop = (s) => { for (const e of bd.querySelectorAll(s)) if (over()) { e.style.display = 'none'; e.dataset.gone = 1; } }, shut = (c) => { if (over()) scr.classList.add(c); };
    drop('.rb'); shut('tight'); drop('.quip'); drop('.facts'); shut('tighter'); drop('.tip'); drop('.bline'); drop('.rgoals'); drop('.banner, .rec'); drop('.pl > p');
  }
  // How far off the win was, and one thing to try, taken from the weakest number.
  _tip(r, rows, kind, trial) {
    if (r.mode === 'ring' || this.data.config?.mode === 'ring') return r.out ? 'Stay off the rope when it shakes.' : 'Shove them while they ride the edge.';
    const me = rows.find((q) => q.me ?? q.kind === 'human'), win = rows.find((q) => q.place === 1), ahead = !trial && me && me !== win && kind !== 'coins' && kind !== 'rice' && me.time > 0 && win?.time > 0 && !me.out ? `${Math.max(0.1, me.time - win.time).toFixed(1)} s behind ${win.name}. ` : '';
    const tip = r.falls > 1 ? 'Ease off the boost before the edges.' : r.hits > 5 ? 'Watch the road ahead and swerve early.' : !r.golds ? 'Let go on gold.' : r.golds < 3 ? 'Try a gold drift in every bend.' : !r.gifts ? 'Use your gifts.' : trial ? 'Brake late and drift early.' : 'Sit behind a rival, then swerve out.';
    return ahead + tip;
  }
  // After a stage: closing words, then straight into the next one with its own opening words.
  _after() {
    const d = this.data, st = d.stage; this.api.sound('ok'); if (!st) return this._act('newrace');
    const all = this._camp().all, nx = d.hasNext ? all[all.indexOf(this._stage(st.id)) + 1] : null, on = () => { this.stack = ['main', 'campaign']; this.screen = null; if (nx) { this.stage = nx; this._play(nx); } else this.api.next(); };
    if (d.goals?.passed) this._story(st, 'after', () => this._story(st, 'end', on)); else on();
  }
  // The carts look for the road while the game is built. See loading.js.
  s_loading() {
    const d = this.data || {}, L = d.track && roadOf(d.track), st = d.stage, S = this.api.store; if (d.n == null) { d.n = this.loads = (this.loads ?? Math.floor(Math.random() * 1e4)) + 1; d.k ??= 0.04; }
    const races = S?.races ?? 9, n = races < 4 ? races + (d.boot ? 0 : 1) + (d.more || 0) : d.n + (d.more || 0), cards = LOAD.tips({ n, races, mode: d.mode, road: d.track, teach: st && !d.more && CAMPAIGN.TEACH[st.teaches], char: d.char, tap: this.el.classList.contains('touch'), self: !!this.opt.autoGas });
    const sub = st && d.char !== 'crane' && d.n % 3 === 0 ? `Today the part of Aiko is driven by ${cartOf(d.char).name}. Nobody will mention it.` : L?.blurb && d.n % 4 ? L.blurb : ['', 'A sign: ', 'The map: '][d.n % 3] + sign(['narrator', 'sign', 'map'][d.n % 3], d.n);
    return `<div class="scr load" style="--k:${d.k}">${LOAD.html({ title: L ? L.name : 'Getting the carts lost', jp: L ? L.jp : '支度中', sub, n: d.n, char: d.char, print: d.print, cards, has: (p) => !!this.el.style.getPropertyValue('--p-' + p.replace(':', '-')), esc })}</div>`;
  }
  /** How far the building is, 0 to 1. */
  loaded(k) {
    if (this.screen !== 'loading') return; const e = this.scr.firstElementChild, p = this.scr.querySelector('.ld-do'); this.data.k = k; e?.style.setProperty('--k', k.toFixed(3)); if (p) p.textContent = LOAD.doing((this.data.n || 0) + Math.round(k * 7));
  }

  /* ================= HUD ================= */
  _hud() {
    const gift = [...new Set([...Object.keys(GIFTS), 'temari', 'rocket', 'gong', 'kite'])], H = this.hudEl; H.innerHTML = `<div class="h-glow"></div>
      <div class="h-tl"><div class="h-pl"><i class="disc"></i><span class="num D ol" data-h="place"></span><span class="ord D ol" data-h="ord"></span><span class="of D ol" data-h="of"></span></div>
        <div class="h-gap" data-h="gapw"><span class="c" data-h="gapc"></span><span data-h="gap"></span></div>
        <div class="h-lap"><div class="a D" data-h="lapw"><small>Lap</small><span data-h="lap"></span><small data-h="laps"></small></div><div class="h-tm D">${['', 'p', '', '', 'p', '', ''].map((c) => `<b class="${c}" data-t>${c ? '' : '0'}</b>`).join('')}</div><div class="h-sb"><div class="h-bt" data-h="best"></div><div class="h-coin D" data-h="coinw">${icon('coins')}<span data-h="coin"></span></div></div></div></div>
      <div class="h-or"></div>
      <div class="h-route D ol"></div><div class="h-coach D"></div>
      <div class="h-map"><canvas></canvas><canvas></canvas></div>
      <div class="h-mid"><div class="h-card nt" data-h="card" style="--fill:var(--tx-washi);color:var(--ink)"><span class="pic" data-h="cpic"></span><span><span class="D" data-h="cname" style="display:block"></span><p data-h="ctext"></p></span><span class="sec D" data-h="csec"></span></div></div>
      <div class="h-cf"><svg viewBox="0 0 64 64"><path d="${spiral(32, 32, 26, 2.6)}" fill="none" stroke="${C.ink}" stroke-width="12" stroke-linecap="round"/><path d="${spiral(32, 32, 26, 2.6)}" fill="none" stroke="${C.sak}" stroke-width="6" stroke-linecap="round"/></svg></div>
      <div class="h-warns">${[0, 1].map(() => '<div class="wn"><span class="ar"></span><span class="pt"></span></div>').join('')}</div>
      <div class="h-word D ol"></div><div class="h-voice"><span class="pt"></span><span class="tx D"></span></div><div class="h-swap"><span class="a"></span><span class="b"></span><p class="D ol"></p></div>
      <div class="h-dt D ol"><span data-h="dtx">Slipstream</span><div class="b"><i></i></div></div>
      <div class="h-dr"><div class="go D ol" data-h="drx"></div><div class="tk"><i class="z zp"></i><i class="z zg"></i><i class="z zx"></i><i class="fl"></i><i class="nd"></i></div></div>
      <div class="h-bl"><div class="h-gw"><div class="h-gf nt">${gift.map(giftIcon).join('')}<span class="none K">贈</span></div><span class="cnt D ol" data-h="gn"></span><span class="gname D ol" data-h="gname"></span><span class="cap2">E</span></div><div class="h-ab"><svg class="ring" viewBox="0 0 68 68"><circle cx="34" cy="34" r="31.500" fill="${C.ink}"/><circle cx="34" cy="34" r="24" fill="#b3281b"/><circle cx="34" cy="34" r="27" fill="none" stroke="#3a4470" stroke-width="7"/><circle class="v" cx="34" cy="34" r="27" fill="none" stroke="${C.gold}" stroke-width="7" pathLength="100" stroke-dasharray="0 200"/></svg><span data-h="abi"></span><span class="cap2">Q</span></div><div class="h-abn ol"><div class="D" data-h="abn"></div><span data-h="abt"></span></div></div>
      <div class="h-sp"><div class="n D ol"><span data-h="spd">0</span><small>km/h</small></div><em class="kk D ol">KI</em><div class="h-ki"><i><b></b></i><i><b></b></i><i><b></b></i></div></div>`;
    const q = (s) => H.querySelector(s); this.h = Object.fromEntries([...H.querySelectorAll('[data-h]')].map((e) => [e.dataset.h, e])); this.tm = [...H.querySelectorAll('[data-t]')]; this.tm[1].textContent = ':'; this.tm[4].textContent = '.';
    Object.assign(this.h, { ki: q('.h-ki'), kib: [...H.querySelectorAll('.h-ki b')], sp: q('.h-sp'), tl: q('.h-tl'), word: q('.h-word'), voiceEl: q('.h-voice'), swapEl: q('.h-swap'), wn: [...H.querySelectorAll('.wn')], dr: q('.h-dr'), nd: q('.h-dr .nd'), fl: q('.h-dr .fl'), zp: q('.zp'), zg: q('.zg'), zx: q('.zx'), dt: q('.h-dt'), dtb: q('.h-dt .b i'), glow: q('.h-glow'), pl: q('.h-pl'), ab: q('.h-ab'), abv: q('.ring .v'), gf: q('.h-gf'), none: q('.h-gf .none'), cf: q('.h-cf'), or: q('.h-or'), map: q('.h-map'), route: q('.h-route'), coach: q('.h-coach') }); this.gi = Object.fromEntries(gift.map((g) => [g, q('.g_' + g)])); this.cv = [...H.querySelectorAll('canvas')]; this.last = {};
  }
  hud(on) { on = !!on; if (on && !this.hudOn) { this.last = {}; this._mapDraw(); this._console(); } if (!on) { this._clearToasts(); this.coach(null); this.h.route.classList.remove('on'); this.splats.innerHTML = ''; this.countEl.innerHTML = ''; } this.hudOn = on; if (!on) this.hudEl.classList.remove('on'); } // shown with its first numbers, by hudUpdate
  setTrack({ points, lanes = [], start = 0, name, jp }) { this.pts = points; this.lanes = lanes; this.trk = { start, name, jp }; this._mapDraw(); }
  // Keeps the bottom gauges clear of the touch buttons, which can be resized and swapped.
  _console() {
    if (!this.H) return; const o = this.opt, W = this.W, H = this.H, sc = o.touchScale || 1; let s = clamp(Math.min(Math.max(W, H) / 850, Math.min(W, H) / 390), 0.82, 1.45) * sc; const [pw, ph] = placeFor(!o.autoGas, W > H).size, top = ph - 14; s = Math.min(s, ((W > H ? 0.56 : 0.74) * W) / pw, (H - 64) / top);
    const clear = W / 2 - (290 * s + 10), need = 122 * this.u, sh = this.por ? 0 : Math.min(0, clear - need) * (o.lefty ? -1 : 1); this.el.classList.toggle('lefty', !!o.lefty); this.el.style.setProperty('--cx', (this.touchHud ? sh : 0).toFixed(1) + 'px'); this.el.style.setProperty('--py', (top * s + 130).toFixed(0) + 'px');
  }
  _mapDraw() {
    if (!this.pts || !this.H) return; const u = this.u, w = 122 * u, h = 92 * u, dpr = Math.min(2, devicePixelRatio || 1), P = this.pts, xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min((w - 20 * u) / (x1 - x0 || 1), (h - 20 * u) / (z1 - z0 || 1));
    const mapP = (p) => [w / 2 + (p[0] - (x0 + x1) / 2) * k, h / 2 + (p[1] - (z0 + z1) / 2) * k]; this.mp = P.map(mapP); this.ml = (this.lanes || []).map((l) => ({ a: l.a, b: l.b, p: l.pts.map(mapP) })); for (const c of this.cv) { c.width = w * dpr; c.height = h * dpr; } this.mdpr = dpr; this.last.map = null;
    const g = this.cv[0].getContext('2d'); g.scale(dpr, dpr); g.lineJoin = g.lineCap = 'round'; const line = (lw, col) => { g.lineWidth = lw * u; g.strokeStyle = col; g.beginPath(); this.mp.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.stroke(); };
    const side = (lw, col) => { g.lineWidth = lw * u; g.strokeStyle = col; for (const l of this.ml) { g.beginPath(); l.p.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } };
    side(7, C.ink); line(10.500, C.ink); side(3, C.gold); line(5.600, C.cream); const a = this.mp[0], b = this.mp[1], t = Math.atan2(b[1] - a[1], b[0] - a[0]); g.save(); g.translate(a[0], a[1]); g.rotate(t); g.fillStyle = C.ink; g.fillRect(-3 * u, -8 * u, 6 * u, 16 * u); g.fillStyle = C.ver; g.fillRect(-1.500 * u, -6.500 * u, 3 * u, 13 * u); g.restore();
  }
  _pop(e, k = 1.5) { if (!calm()) e.animate?.([{ transform: `scale(${k})` }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.2,1.5,.4,1)' }); }
  /** Every frame. Each value is compared with the last one written, so a quiet frame touches nothing. */
  hudUpdate(h) {
    const L = this.last, E = this.h, w = (k, v) => (L[k] === v ? false : ((L[k] = v), true)), tx = (k, v) => { if (w(k, v)) E[k].textContent = v; }, on = (k, e, cls, v) => { v = !!v; if (w(k, v)) e.classList.toggle(cls, v); };
    if (this.hudOn && w('on', true)) this.hudEl.classList.add('on');
    if (w('touch', !!h.touch)) { this.touchHud = !!h.touch; this.hudEl.classList.toggle('touch-hud', !!h.touch); this._console(); }
    if (w('place', h.place)) { E.place.textContent = h.place; E.ord.textContent = ordinal(h.place).replace(/\d+/, ''); if (L.seen) this._pop(E.pl); L.seen = 1; }
    const g0 = h.gapText || ''; if (w('gapv', g0)) { E.gap.textContent = g0; E.gapw.style.display = g0 ? '' : 'none'; } if (g0 && w('gapch', h.gapChar)) { E.gapc.innerHTML = face(h.gapChar); this._fresh(E.gapw); }
    const solo = h.mode === 'trial', lapless = h.mode === 'coins' || h.mode === 'knockout' || h.mode === 'conquer', ring = h.mode === 'ring'; tx('of', solo ? '' : '/' + h.total); on('solo', E.tl, 'solo', solo);
    if (ring) { if (w('lapv', 'r' + h.lives)) { E.lapw.style.display = ''; E.lapw.firstElementChild.textContent = 'Lanterns'; E.lap.textContent = h.lives; E.laps.textContent = ''; if (L.seen2) this._pop(E.lapw, 1.25); L.seen2 = 1; } } else if (w('lapv', lapless ? 0 : h.lap * 100 + h.laps)) { E.lapw.firstElementChild.textContent = 'Lap'; E.lapw.style.display = lapless ? 'none' : ''; E.lap.textContent = h.lap; E.laps.textContent = 'of ' + h.laps; if (L.seen2 && !lapless) this._pop(E.lapw, 1.25); L.seen2 = 1; }
    const cs = Math.floor(Math.max(0, h.time) * 100), sec = Math.floor(cs / 100), D = [Math.floor(sec / 60), 0, Math.floor((sec % 60) / 10), sec % 10, 0, Math.floor((cs % 100) / 10), cs % 10]; for (const i of [0, 2, 3, 5, 6]) if (w('t' + i, D[i])) this.tm[i].textContent = D[i];
    if (w('bestv', h.best || 0)) E.best.textContent = h.best ? 'Best ' + time(h.best) : ''; if (w('coinv', h.mode === 'coins' ? -1 : h.coins || 0)) { E.coinw.style.display = h.mode === 'coins' || !h.coins ? 'none' : ''; E.coin.textContent = h.coins; }
    tx('spd', Math.round(h.speed * 3.6)); const ki = Math.round(clamp(h.ki || 0, 0, 3) * 50) / 50; if (w('kiv', ki)) for (let i = 0; i < 3; i++) { E.kib[i].style.transform = `scaleX(${clamp(ki - i, 0, 1)})`; E.kib[i].parentNode.classList.toggle('full', ki - i >= 1); }
    on('kiskill', E.ki, 'skill', ki >= 2 && !(h.skCool > 0)); on('turbo', E.sp, 'turbo', h.turbo > 0);
    // drift gauge
    const M = 1.12, mk = h.marks; if (mk && w('marks', mk.pink[0] + mk.gold[1])) { const z = (e, a, b) => { e.style.left = (a / M) * 100 + '%'; e.style.width = ((b - a) / M) * 100 + '%'; }; z(E.zp, ...mk.pink); z(E.zg, ...mk.gold); z(E.zx, mk.gold[1] + 0.06, M); }
    on('dron', E.dr, 'on', h.drift); if (h.drift) {
      const c = Math.round((clamp(h.charge, 0, M) / M) * 500) / 5; if (w('chg', c)) { E.nd.style.transform = `translateX(${c}%)`; E.fl.style.transform = `scaleX(${c / 100})`; }
      const z = h.charge >= mk.gold[0] && h.charge <= mk.gold[1] ? 'gold' : h.charge >= mk.pink[0] && h.charge <= mk.pink[1] ? 'pink' : ''; if (w('zone', z)) { E.dr.classList.toggle('gold', z === 'gold'); E.dr.classList.toggle('pink', z === 'pink'); E.zg.classList.toggle('hot', z === 'gold'); E.zp.classList.toggle('hot', z === 'pink'); if (z) E.drx.textContent = z === 'gold' ? 'Let go now' : 'Turbo ready'; }
    }
    const dr = h.drift ? 0 : clamp(h.draft || 0, 0, 1), full = dr >= 1; on('dton', E.dt, 'on', dr > 0.12); on('dtf', E.dt, 'full', full); if (dr > 0.12) { const v = Math.round(dr * 50) / 50; if (w('dtv', v)) E.dtb.style.transform = `scaleX(${v})`; tx('dtx', full ? 'Swerve out' : 'Slipstream'); }
    this._warns(h.warns); on('glow', E.glow, 'on', h.warns?.length > 0); on('cfon', E.cf, 'on', h.confuse);
    // centre card: coins, cloud or rule
    let c = null; if (ring) c = ['ring', h.bumps + (h.bumps === 1 ? ' bump' : ' bumps'), h.breaking ? 'Planks breaking' : 'Seconds left', Math.ceil(h.timeLeft), !!h.breaking]; else if (h.mode === 'coins' && h.timeLeft != null) c = ['coins', h.coins + ' gold', 'Seconds left', Math.ceil(h.timeLeft), h.timeLeft < 11]; else if (h.knock != null) c = ['knockout', 'Cloud coming', 'Takes last place', Math.ceil(h.knock), h.place === (h.racers ? h.racers.reduce((n, r) => n + (r.out ? 0 : 1), 0) : 0)]; else if (h.rule) c = ['confusion', h.rule.name, h.rule.text, Math.ceil(h.rule.left), false];
    on('card', E.card, 'on', c); if (c) { if (w('cpic', c[0])) this._cardPic(c[0]); if (w('cname', c[1])) { E.cname.textContent = c[1]; if (c[0] === 'confusion') this._pop(E.card, 1.15); } tx('ctext', c[2]); tx('csec', c[3]); if (w('hotc', c[4])) E.card.style.setProperty('--fill', c[4] ? 'linear-gradient(#ffd3c4,#ffb09a)' : 'var(--tx-washi)'); }
    if (!h.touch) {
      let g = h.gift; if (h.giftRolling) g = Object.keys(this.gi)[Math.floor(performance.now() / 90) % Object.keys(GIFTS).length]; if (w('gname', g && !h.giftRolling ? GIFTS[g]?.name || '' : '')) E.gname.textContent = L.gname; if (w('gift', g || '')) { for (const k in this.gi) this.gi[k].classList.toggle('on', k === g); E.none.classList.toggle('off', !!g); if (g && !h.giftRolling) this._pop(E.gf, 1.2); } tx('gn', h.gift && h.giftN > 1 && !h.giftRolling ? '×' + h.giftN : '');
      const act = h.act > 0, ab = Math.round(clamp((h.ki || 0) / 2, 0, 1) * 100), rdy = act || (ab >= 100 && !(h.skCool > 0)), me = h.racers?.find((r) => r.me), id = ROSTER.find((r) => r.col === me?.col)?.id || 'crane'; if (w('abv', ab)) E.abv.setAttribute('stroke-dasharray', ab + ' 200'); on('rdy', E.ab, 'rdy', rdy); if (w('abi', id)) E.abi.innerHTML = pic('skill:' + id); tx('abn', h.abilityName || ''); tx('abt', act ? 'Press again' : rdy ? 'Ready' : ab >= 100 ? 'Wait' : 'Needs ki');
      if (h.racers) { const key = h.racers.map((r) => r.i + '.' + r.place + (r.out ? 'x' : '')).join(); if (w('order', key)) this._order(h.racers); }
    }
    if (h.racers && this.mp && (L.fr = (L.fr || 0) + 1) % 2) this._dots(h.racers);
  }
  // The picture on the rule card: asked for when the card first shows; without one the card closes up.
  _cardPic(id) {
    const e = this.h.cpic, n = 'mode:' + id; e.innerHTML = pic(n); e.style.display = ''; if (this.have?.has(n)) return;
    const i = e.firstChild; i.dataset.pic = n; i.classList.add('wait'); const none = () => { if (i.isConnected && !this.have?.has(n)) e.style.display = 'none'; };
    Promise.resolve(this.api.want?.(n)).then(none, none);
  }
  // A new name comes in from nothing, so the old one and the new one are never read together.
  _fresh(e) { if (!calm()) e.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-in' }); }
  // At most two attackers, nearest first: portrait and arrow, bottom edge from behind, top edge from ahead.
  _warns(list) {
    for (let i = 0; i < 2; i++) {
      const v = list?.[i], e = this.h.wn[i], key = v ? v.char + (v.behind ? 1 : 0) : ''; if (this.last['wn' + i] === key) continue; this.last['wn' + i] = key;
      e.className = 'wn' + (v ? ' on ' + (v.behind ? 'back' : 'front') : ''); if (v) e.lastChild.innerHTML = v.char ? face(v.char) : '';
    }
  }
  _order(rs) {
    const O = this.h.or; if (rs.length < 2) { O.innerHTML = ''; return; } if (O.children.length !== rs.length || O.dataset.k !== rs.map((r) => r.name).join()) { O.dataset.k = rs.map((r) => r.name).join(); O.innerHTML = rs.map((r) => `<div>${face(ROSTER.find((c) => c.col === r.col)?.id, r.col)}<span></span></div>`).join(''); rs.forEach((r, i) => { O.children[i].lastChild.textContent = r.name; }); }
    rs.forEach((r, i) => { const e = O.children[i], y = `translateY(${(r.place - 1) * 100}%)`; if (e.style.transform !== y) { e.style.transform = y; this._fresh(e); } e.className = (r.me ? 'me' : '') + (r.out ? ' out' : ''); });
  }
  _dots(rs) {
    const P = this.mp, n = P.length, u = this.u, at = (f) => { const k = mod(f, 1) * n, i = Math.floor(k) % n, a = P[i], b = P[(i + 1) % n], t = k - Math.floor(k); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    const D = rs.filter((r) => !r.out).map((r) => { const l = r.lane && this.ml[r.lane - 1]; if (l) { const q = Math.min(l.p.length - 1, Math.max(0, Math.round((r.f - l.a) / (l.b - l.a) * (l.p.length - 1)))); return [...l.p[q], r]; } return [...at(r.f + (this.trk?.start || 0)), r]; }), key = D.map((d) => ((d[0] * 2) | 0) + ',' + ((d[1] * 2) | 0)).join(); if (key === this.last.map) return; this.last.map = key;
    const g = this.cv[1].getContext('2d'); g.setTransform(this.mdpr, 0, 0, this.mdpr, 0, 0); g.clearRect(0, 0, 1e4, 1e4); D.sort((a, b) => (a[2].me ? 1 : 0) - (b[2].me ? 1 : 0));
    for (const [x, y, r] of D) { const k = (r.me ? 6.2 : 4.2) * u, dot = (q, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }; dot(k + 1.8 * u, C.ink); if (r.me) dot(k + 0.1 * u, '#fff'); dot(r.me ? k - 1.8 * u : k, '#' + (r.col >>> 0).toString(16).padStart(6, '0')); }
  }

  /* ================= one-off effects ================= */
  // A plain sentence over any screen, for things the player has to know.
  say(text) { this.saying?.remove(); const e = this.saying = document.createElement('div'); e.className = 'cc-say'; e.setAttribute('role', 'status'); e.textContent = text; this.root.appendChild(e); setTimeout(() => e.remove(), 7000); }
  // One message at a time. Priority: finish and final lap, hit, turbo, then news. At most one waits, for 0.8 s.
  toast(text, { sub, kind = 'info', pri, who } = {}) {
    pri ??= kind === 'big' ? 3 : kind === 'bad' ? 2 : kind === 'gold' || kind === 'pink' ? 1 : 0; const m = { text, sub, kind, pri, who, at: performance.now() };
    if (!this.to || pri > this.to.pri) return this._toast(m);
    if (!this.queue || pri >= this.queue.pri || m.at - this.queue.at > 800) this.queue = m;
  }
  _toast(m) {
    clearTimeout(this.toTimer); const e = document.createElement('div'), big = m.kind === 'big'; e.className = 'to ' + m.kind + (big ? '' : ' ol'); e.textContent = m.text; if (m.who) e.insertAdjacentHTML('afterbegin', face(m.who)); if (m.sub) { const s = document.createElement('small'); s.textContent = m.sub; e.appendChild(s); }
    this.toasts.replaceChildren(e); this.to = m; const a = e.getBoundingClientRect(), b = this.h.word.getBoundingClientRect(); if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) this.wordAnim?.cancel(); this.hudEl.classList.toggle('msg', m.kind === 'bad' || !!m.who); const life = big ? 1200 : 900;
    if (!calm() && e.animate) { e.animate([{ transform: big ? 'scaleX(.2)' : 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'cubic-bezier(.2,1.4,.4,1)' }); e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: life - 160, fill: 'forwards' }); }
    this.toTimer = setTimeout(() => { e.remove(); this.to = null; this.hudEl.classList.remove('msg'); const q = this.queue; this.queue = null; if (q && performance.now() - q.at <= 800 + 50) this._toast(q); }, life);
  }
  _clearToasts() { clearTimeout(this.toTimer); clearTimeout(this.routeTimer); this.to = this.queue = null; this.toasts.innerHTML = ''; this.hudEl.classList.remove('msg'); this.wordAnim?.cancel(); this.voiceAnim?.cancel(); }
  /** The side road just taken: its name, small, at the top, for a second. */
  route(name, ms = 1000, ok = true) { const e = this.h.route; e.textContent = name; e.classList.toggle('no', !ok); e.classList.add('on'); clearTimeout(this.routeTimer); this.routeTimer = setTimeout(() => e.classList.remove('on'), ms); }
  /** The first race coach: one prompt, or null to take it away. */
  coach(text) { const e = this.h.coach; if (e.textContent !== (text || '')) e.textContent = text || ''; e.classList.toggle('on', !!text); if (text) this._pop(e, 1.15); }
  count(n) {
    const go = n === 'GO' || n === 0; this.countEl.innerHTML = `<div class="count ${go ? 'go' : ''}"><div class="dk"></div><div class="D">${go ? 'GO!' : n}</div></div>`; const e = this.countEl.firstChild;
    if (!calm() && e.animate) e.animate([{ transform: go ? 'scaleX(.1)' : 'scale(2.100)', opacity: 0, easing: 'cubic-bezier(.2,1.4,.4,1)' }, { transform: 'scale(1)', opacity: 1, offset: 0.22 }, { transform: 'scale(1)', opacity: 1, offset: 0.7, easing: 'ease-in' }, { transform: go ? 'scale(1.500)' : 'scale(.7)', opacity: 0 }], { duration: go ? 600 : 950, fill: 'forwards' });
    setTimeout(() => e.remove(), go ? 600 : 970);
  }
  // A short word beside the cart. x and y are fractions of the screen; cart is its box, in the same fractions.
  word(text, kind = '', x = 0.62, y = 0.6, cart) {
    const e = this.h.word; e.textContent = text; e.className = 'h-word D ol ' + kind;
    const B = this.hudEl.getBoundingClientRect(), W = B.width, H = B.height, w = e.offsetWidth, h = e.offsetHeight, edge = this.touchHud && !this.por ? W * 0.74 : W - 8;
    const k = cart || { l: x - 0.14, r: x - 0.06, t: y - 0.05, b: y + 0.05 }, keep = [{ left: k.l * W, right: k.r * W, top: k.t * H, bottom: k.b * H }];
    for (const q of this.el.ownerDocument.querySelectorAll('.h-dt,.h-dr,.h-coach.on,.h-sp,.h-gap,.h-voice .tx,.h-card.on,.to,.cq-work.on,.boss-hud div,.cct.on .b:not(.hide) .in,.cct.on .gn')) { const r = q.getBoundingClientRect(); if (r.width) keep.push({ left: r.left - B.left, right: r.right - B.left, top: r.top - B.top - (q === this.h.dt ? 24 * this.u : 0), bottom: r.bottom - B.top }); } // prompts, plates, buttons
    const free = (l, t) => l >= 6 && l + w <= edge && keep.every((r) => l + w + 4 < r.left || l > r.right + 4 || t + h + 4 < r.top || t > r.bottom + 4);
    const mid = clamp(y * H - h / 2, H * 0.3, H * 0.68), cx = clamp((k.l + k.r) * 0.5 * W - w / 2, 8, edge - w), right = k.r * W + 8, left = k.l * W - w - 8, over = Math.min(k.t * H, keep[0].top, this.h.dt.getBoundingClientRect().top - B.top - 24 * this.u) - h - 8;
    const [l, t] = [[right, mid], [left, mid], [cx, k.t * H - h - 8], [cx, over], [cx, H * 0.36], [right, H * 0.42], [8, H * 0.42], [cx, H * 0.46], [8, H * 0.54], [cx, H * 0.29]].find((p) => free(...p)) || [cx, H * 0.4];
    e.style.left = l.toFixed(0) + 'px'; e.style.top = t.toFixed(0) + 'px';
    this.wordAnim?.cancel(); this.wordAnim = e.animate?.([{ opacity: 0, transform: calm() ? 'none' : 'scale(1.3)' }, { opacity: 1, transform: 'none', offset: 0.12 }, { opacity: 1, offset: 0.75 }, { opacity: 0, transform: calm() ? 'none' : 'translateY(-14px)' }], { duration: 900, fill: 'forwards' });
  }
  // A rider says a few words, or the card with a skill's name at the side.
  voice(char, text) {
    const e = this.h.voiceEl; e.firstChild.innerHTML = char ? face(char) : ''; e.lastChild.textContent = text;
    this.voiceAnim?.cancel(); this.voiceAnim = e.animate?.([{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 2000, fill: 'forwards' });
  }
  // Two portraits cross over: the leaf swap.
  swap(a, b, text) {
    const e = this.h.swapEl, [A, B, p] = e.children; A.innerHTML = face(a); B.innerHTML = face(b); p.textContent = text;
    e.animate?.([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 1800, fill: 'forwards' });
    if (!calm()) { A.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(130%)' }], { duration: 500, fill: 'forwards', easing: 'ease-in-out' }); B.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-130%)' }], { duration: 500, fill: 'forwards', easing: 'ease-in-out' }); }
  }
  kiPop() { this._pop(this.h.ki, 1.12); }
  splat(kind = 'ink') {
    const S = this.splats; while (S.children.length > 1) S.firstChild.remove(); const e = document.createElement('div'), r = Math.random; e.className = 'splat'; let b = '';
    const side = () => { const l = r() < 0.5; return [l ? r() * 260 : 590 + r() * 260, r() * 330]; }; // the road in the middle stays readable
    if (kind === 'rice') for (let i = 0; i < 70; i++) { const [x, y] = i % 6 ? side() : [r() * 850, r() * 150]; b += `<g transform="translate(${x | 0} ${y | 0}) rotate(${(r() * 180) | 0})"><ellipse rx="${10 + r() * 5}" ry="${5 + r() * 1.500}" fill="#fffaf0" stroke="#141528" stroke-width="2.500"/><path d="M-5 -2Q0 -4 5 -2" stroke="#e9d9b0" stroke-width="1.500" fill="none"/></g>`; }
    else for (let i = 0; i < (kind === 'ink' ? 7 : 22); i++) {
      const [x, y] = side(), R = kind === 'ink' ? 26 + r() * 46 : 8 + r() * 20, n = kind === 'ink' ? 26 : 14, p = Array.from({ length: n }, (_, j) => { const a = (j / n) * 6.283, q = R * (kind === 'ink' ? (j % 2 ? 0.6 + r() * 0.12 : 0.8 + r() * r() * 1.1) : 0.92 + r() * 0.12); return [x + Math.cos(a) * q, y + Math.sin(a) * q * (kind === 'ink' ? 1 : 1.15)]; });
      const d = 'M' + p.map((q, j) => { const m = p[(j + 1) % n]; return `${j ? '' : `${((p[n - 1][0] + q[0]) / 2).toFixed(1)} ${((p[n - 1][1] + q[1]) / 2).toFixed(1)}`}Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${((q[0] + m[0]) / 2).toFixed(1)} ${((q[1] + m[1]) / 2).toFixed(1)}`; }).join('') + 'Z';
      b += kind === 'ink' ? `<path d="${d}" fill="#1c1436"/><ellipse cx="${x - R * 0.26}" cy="${y - R * 0.34}" rx="${R * 0.3}" ry="${R * 0.13}" fill="#b9b2f2" opacity=".5" transform="rotate(-24 ${x} ${y})"/><path d="M${x} ${y}v${R * 1.8}" stroke="#141528" stroke-width="${3 + r() * 5}" stroke-linecap="round"/>${range(5, () => { const a = r() * 6.3, q = R * (1.2 + r() * 0.8); return `<circle cx="${x + Math.cos(a) * q}" cy="${y + Math.sin(a) * q}" r="${1.5 + r() * 6}" fill="#141528"/>`; })}` : `<path d="${d}" fill="#9fd6e8" fill-opacity=".5" stroke="#fff6dc" stroke-width="2.500"/><path d="M${x - R * 0.4} ${y - R * 0.2}q2 ${-R * 0.4} ${R * 0.45} ${-R * 0.45}" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    }
    e.innerHTML = `<svg viewBox="0 0 850 390" preserveAspectRatio="xMidYMid slice">${b}</svg>`; S.appendChild(e); const life = kind === 'ink' ? 1900 : 1400;
    if (!calm()) e.animate?.([{ transform: 'scale(1.350)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.08 }, { transform: 'translateY(6px)', opacity: 1, offset: 0.55 }, { transform: 'translateY(60px)', opacity: 0 }], { duration: life, fill: 'forwards' }); setTimeout(() => e.remove(), life);
  }
}
Object.assign(UI.prototype, RoadScreens);
Object.assign(UI.prototype, PrizeScreens, { face });
