// Keyboard, gamepad and touch, blended into one set of controls for the race.
import { clamp, lerp, sat } from './core.js';
import { DRIFT } from './sim.js';

const ACTIONS = ['gas', 'brake', 'drift', 'boost', 'gift', 'ability'];
const KEYS = {
  KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'drift', ShiftLeft: 'boost', ShiftRight: 'boost', KeyE: 'gift', KeyX: 'gift', KeyQ: 'ability', KeyC: 'ability', Escape: 'pause', KeyP: 'pause',
};
const NAV = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back',
};
const PAD = { gas: [0, 7], brake: [6], drift: [1, 5], boost: [2], gift: [3], ability: [4] };
const TAP = 34; // ms: a quick tap is held at least this long, so no simulation step can miss it
const REPEAT0 = 380, REPEAT = 125;
const FULL_TILT = 24, CHARGE_MAX = 1.12;
const BTNS = ['gas', 'drift', 'boost', 'brake', 'gift', 'ability'], SLIDE = ['gas', 'drift', 'boost', 'brake']; // one thumb may slide between the last four
const AIMED = ['temari', 'rocket', 'mochi', 'kite']; // fired on release, so the thumb can slide to aim; the rest fire on touch down
const TAP_HELD = 230, TAP_GAP = 380; // ms: how short a horn tap is and how soon the second one comes
const AIM_PX = 24, SEAM_SLIDE = 14, NAME_MS = 2000;

/* ---------- pure helpers, also used by the tests ---------- */
// Finger or stick travel (-1..1) to steering: calm near the centre, full lock at the end.
export function curve(v, dead = 0.05, pow = 1.45) {
  const a = Math.abs(v); if (a <= dead) return 0;
  return Math.sign(v) * Math.pow(sat((a - dead) / (1 - dead)), pow);
}
// Keys ramp towards full lock; crossing the centre and letting go are quicker.
export function ramp(cur, target, dt, sens = 1) {
  const rate = target === 0 ? 9 : cur * target < 0 ? 14 : 5.6 * sens, step = rate * dt;
  return Math.abs(target - cur) <= step ? target : cur + Math.sign(target - cur) * step;
}
// Roll of the phone like a steering wheel, in degrees. Right is positive in any screen orientation.
export function tiltAngle(beta, gamma, angle) {
  const R = Math.PI / 180, b = beta * R, g = gamma * R, a = angle * R;
  const ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b);
  return Math.asin(clamp(-(ux * Math.cos(a) - uy * Math.sin(a)), -1, 1)) / R;
}

/* ---------- drawing ---------- */
const INK = '#2a1230', RED = '#df3022', GOLD = '#ffba32', CREAM = '#fff1c9', PINK = '#ff95ae', WATER = '#429bbc';
const GLYPH = {
  drift: `<path d="M-21 13C-17-7-2-17 19-15" class="i"/><path d="M-9 15C-6 2 4-5 19-4" class="i t"/><path d="M11-23 21-15 12-6" class="i"/>`,
  boost: `<path d="M1-25C4-14 16-9 16 5 16 15 9 21 0 21S-16 15-16 5C-16-3-10-6-8-13-4-10-3-7-3-4 1-9 3-16 1-25Z" class="s"/><path d="M0 16C-5 16-8 12-7 7-6 3-2 2-1-3 4 1 8 5 7 10 6 14 3 16 0 16Z" fill="${INK}" opacity=".55"/>`,
  ability: `<path d="M0 17-25-6A34 34 0 0 1 25-6Z" class="s"/><path d="M0 17-15-14M0 17-5-17M0 17 5-17M0 17 15-14" stroke="${INK}" stroke-width="2" opacity=".6"/><circle cy="17" r="3.4" class="s"/>`,
  gas: `<path d="M-15-26H15Q21-26 20-19L15 21Q14 27 8 27H-8Q-14 27-15 21L-20-19Q-21-26-15-26Z" class="s"/><path d="M-12-16H12M-11-6H11M-10 4H10M-9 14H9" stroke="#1c6a49" stroke-width="4.6" stroke-linecap="round"/>`,
  brake: `<path d="M-22-15H22Q28-15 27-8L25 9Q24 15 18 15H-18Q-24 15-25 9L-27-8Q-28-15-22-15Z" class="s"/><path d="M-15-7V7M-5-7V7M5-7V7M15-7V7" stroke="#6b2430" stroke-width="4.6" stroke-linecap="round"/>`,
  pause: `<path d="M-6-9V9M6-9V9" class="i" style="stroke-width:5"/>`,
  left: `<path d="M9-19-11 0 9 19" class="i" style="stroke-width:7"/>`, right: `<path d="M-9-19 11 0-9 19" class="i" style="stroke-width:7"/>`,
};
const GIFT = {
  none: `<path d="M-15-5H15V16H-15ZM-18-13H18V-5H-18ZM0-13V16M0-13C-12-26-17-14 0-13 17-14 12-26 0-13" class="i" style="stroke-width:2.6;opacity:.5"/>`,
  triple: `<g class="s"><path d="M0-24 6-13V8H-6V-13Z"/><path d="M-16-14-11-5V12H-21V-5Z"/><path d="M16-14 21-5V12H11V-5Z"/></g><path d="M0 12V23M-16 16V23M16 16V23" class="i" style="stroke:${RED}"/>`,
  turbo: `<path d="M-22-10H6C16-10 16-24 6-23M-24 0H16C27 0 26 15 15 13M-18 10H2C10 10 10 22 2 21" class="i"/>`,
  shield: `<path d="M15-16A22 22 0 1 0 22-2" class="i" style="stroke-width:6"/><circle r="6" fill="${WATER}"/>`,
  mochi: `<path d="M-21 13C-23 1-12-3 0-3S23 1 21 13C20 20-20 20-21 13Z" class="s"/><path d="M-13-3C-14-13-7-16 0-16S14-13 13-3Z" class="s"/><circle cy="-20" r="5.5" fill="${GOLD}"/><path d="M-12-1C-5-4 5-4 12-1" stroke="${INK}" stroke-width="2" fill="none" opacity=".5"/>`,
  temari: `<circle r="20" class="s"/><path d="M-20 0C-8-9 8-9 20 0M-20 0C-8 9 8 9 20 0M0-20C-9-8-9 8 0 20M0-20C9-8 9 8 0 20" stroke="${RED}" stroke-width="2.4" fill="none"/>`,
  rocket: `<path d="M0-26 10-10V10H-10V-10Z" class="s"/><path d="M-10 2-19 17H-10M10 2 19 17H10" class="s"/><path d="M0 13V26" class="i" style="stroke:${GOLD}"/>`,
  gong: `<circle r="17" class="s"/><circle r="7" fill="${GOLD}"/><path d="M-25-24H25M-19-24-12-13M19-24 12-13" class="i" style="stroke-width:3.4"/>`,
  kite: `<path d="M4-26 22-8 4 8-13-8Z" class="s"/><path d="M4 8C2 18-8 14-12 24M4-26V8M-13-8H22" class="i" style="stroke-width:2.4"/>`,
  wave: `<path d="M-24 19C-22-6-8-22 10-19 20-17 24-8 20-2 19-9 12-12 6-9-2-5 0 8 24 19Z" class="s"/><path d="M-14 15C-13 2-6-6 2-8M-5 15C-6 8-4 2-1-1" stroke="${WATER}" stroke-width="3" fill="none"/>`,
};
const ring = (r, w, cls, col, len = 1000, extra = '') => `<circle r="${r}" class="${cls}" fill="none" stroke="${col}" stroke-width="${w}" pathLength="${len}" transform="rotate(-90)" ${extra}/>`;
const arcMark = ([a, b], col, w, cls) => { const L = CHARGE_MAX * 1000; return ring(52, w, cls, col, L, `stroke-dasharray="0 ${a * 1000} ${(b - a) * 1000} ${L}"`); };
const CSS = `
.cct{position:absolute;inset:0;z-index:20;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .2s,visibility 0s .2s}
.cct.on{opacity:var(--a,1);visibility:visible;pointer-events:auto;transition:opacity .2s}
.cct>*{position:absolute;left:0;top:0;pointer-events:none}
.cct svg{display:block;overflow:visible;width:100%;height:100%}
.cct .i{fill:none;stroke:${CREAM};stroke-width:4.6;stroke-linecap:round;stroke-linejoin:round}.cct .t{opacity:.5;stroke-width:3.4}.cct .s{fill:${CREAM}}
.cct text{font-family:Dela,var(--touch-font,inherit);font-size:12px;font-weight:400;letter-spacing:.2px;paint-order:stroke;stroke:#2a1230;stroke-width:3px;stroke-linejoin:round;text-anchor:middle;fill:${CREAM}}
.cct .b{opacity:.88;transition:opacity .12s}.cct .b .in{transition:transform .09s}
.cct .b.dn{opacity:1}.cct .b.dn .in{transform:scale(.93)}.cct .b .wash{opacity:0;transition:opacity .09s}.cct .b.dn .wash{opacity:.34}
.cct .b.off{filter:grayscale(1) brightness(.82)}.cct .b .okr{opacity:0}.cct .b .wt{opacity:0;transform-origin:0 0}.cct .b.wait .wt{opacity:1;animation:cct-r .9s linear infinite}
.cct .aim{opacity:0}.cct .b.aim0 .aim,.cct .b.aim1 .aim,.cct .b.aimm .aim{opacity:1}.cct .b .aim path{fill:${CREAM};stroke:${INK};stroke-width:2.4;opacity:.35}.cct .b.aim1 .aim .up,.cct .b.aimm .aim .dnw{opacity:1;fill:${GOLD}}
.cct .b.aim0 .nm,.cct .b.aim1 .nm,.cct .b.aimm .nm{opacity:0}.cct .gn{font-size:14px;stroke:${INK};stroke-width:3.4;paint-order:stroke;letter-spacing:.3px}
@keyframes cct-r{to{transform:rotate(360deg)}}
.cct .mk{opacity:.5}.cct .live .mk{opacity:1}.cct .drift .val{opacity:0}.cct .drift.live .val{opacity:1}
.cct .glow{opacity:0}.cct .drift.pink .glow{opacity:.9;stroke:${PINK}}.cct .drift.gold .glow{opacity:1;stroke:${GOLD}}
.cct .boost .val{stroke:${GOLD}}.cct .boost .sep{stroke:${INK};stroke-width:3.6}
.cct .ability .val{stroke:${CREAM}}.cct .ability.ready .val{stroke:${GOLD}}.cct .ability.ready .glow{opacity:1;animation:cct-p .7s ease-in-out infinite alternate}
.cct .gift .g{display:none}.cct .gift .g.show{display:block}.cct .gift .nm{opacity:.75}.cct .gift.full .nm{opacity:1}.cct .gift.full .glow{opacity:.75}.cct .gift.roll .glow{opacity:.25}
.cct .steer{opacity:.6;transition:opacity .15s}.cct .steer.dn{opacity:1}.cct .mid{opacity:0}.cct .steer.dn .mid{opacity:.6}.cct .hint{opacity:.85;transition:opacity .25s}.cct .steer.dn .hint,.cct.knows .hint{opacity:0}
.cct.confuse .steer .rail,.cct.confuse .arrow .rim{stroke:${PINK}}
.cct .hide{display:none}.cct .pics .g{display:none!important}.cct .gp{display:none}.cct .pics .gp{display:block}.cct .gift.pics:not(.full):not(.roll) .gp{opacity:.55}
.cct .b.pulse{opacity:1}.cct .b.pulse .glow{opacity:1;stroke:${CREAM};animation:cct-p .45s ease-in-out infinite alternate}.cct .b.pulse .in{animation:cct-s .45s ease-in-out infinite alternate}
@keyframes cct-s{to{transform:scale(1.1)}}
@keyframes cct-p{from{opacity:.3}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.cct .ability.ready .glow{animation:none}}`;
const DEFS = `<svg style="width:0;height:0" aria-hidden="true"><defs>
<radialGradient id="cctL" cx=".5" cy=".3" r=".78"><stop offset="0" stop-color="#6f80d8"/><stop offset=".5" stop-color="#3b4a9c"/><stop offset=".86" stop-color="#232c68"/><stop offset="1" stop-color="#3f4d9a"/></radialGradient>
<radialGradient id="cctR" cx=".5" cy=".3" r=".78"><stop offset="0" stop-color="#ff7a58"/><stop offset=".5" stop-color="#dc3320"/><stop offset=".86" stop-color="#97140d"/><stop offset="1" stop-color="#d2402a"/></radialGradient>
<radialGradient id="cctB" cx=".5" cy=".3" r=".78"><stop offset="0" stop-color="#ffd878"/><stop offset=".5" stop-color="#f0a01e"/><stop offset=".86" stop-color="#a85c08"/><stop offset="1" stop-color="#e09a2a"/></radialGradient>
<radialGradient id="cctV" cx=".5" cy=".3" r=".78"><stop offset="0" stop-color="#b48af0"/><stop offset=".5" stop-color="#7a48c0"/><stop offset=".86" stop-color="#45237c"/><stop offset="1" stop-color="#7d50be"/></radialGradient>
<radialGradient id="cctP" cx=".5" cy=".3" r=".78"><stop offset="0" stop-color="#7be0a4"/><stop offset=".5" stop-color="#2f9d68"/><stop offset=".86" stop-color="#125a3c"/><stop offset="1" stop-color="#3aa974"/></radialGradient>
<radialGradient id="cctK" cx=".5" cy=".3" r=".78"><stop offset="0" stop-color="#d0798a"/><stop offset=".5" stop-color="#93394c"/><stop offset=".86" stop-color="#531a2a"/><stop offset="1" stop-color="#9a4457"/></radialGradient>
<linearGradient id="cctG" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset=".35" stop-color="#ffcf57"/><stop offset=".62" stop-color="#b06a12"/><stop offset="1" stop-color="#ffe39a"/></linearGradient>
<linearGradient id="cctS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".04"/></linearGradient></defs></svg>`;

function buttonSVG(id) {
  const big = id === 'drift' || id === 'boost', R = 44, ringed = big || id === 'ability', quiet = id === 'pause';
  let o = `<circle r="${ringed ? 57 : 49}" fill="${INK}" opacity=".34"/>`;
  if (ringed) o += ring(52, 8, '', INK, 1000, 'opacity=".62"');
  if (id === 'drift') o += arcMark(DRIFT.pink, PINK, 8, 'mk') + arcMark(DRIFT.gold, GOLD, 8, 'mk') + arcMark([Math.min(CHARGE_MAX - 0.06, Math.max(1, DRIFT.gold[1] + 0.06)), CHARGE_MAX], RED, 2.5, 'mk') + ring(52, 3.4, 'val', CREAM, CHARGE_MAX * 1000, 'stroke-dasharray="0 9999" stroke-linecap="round"') + `<path class="val nd" d="M0-59V-44" stroke="${CREAM}" stroke-width="4" stroke-linecap="round"/>`;
  if (id === 'boost') o += ring(52, 6, 'val', GOLD, 1000, 'stroke-dasharray="0 9999"');
  if (id === 'ability') o += ring(52, 6, 'val', CREAM, 1000, 'stroke-dasharray="0 9999"');
  if (id === 'boost') o += [0, 120, 240].map((a) => `<path class="sep" d="M0-56V-48" transform="rotate(${a})"/>`).join('');
  o += `<g class="in"><circle r="${R}" fill="url(#${{ boost: 'cctB', ability: 'cctR', gift: 'cctV', gas: 'cctP', brake: 'cctK' }[id] || 'cctL'})" fill-opacity="${quiet ? 0.7 : 0.9}"/><circle class="wash" r="${R}" fill="${CREAM}"/>`;
  o += `<path d="M-32-22A39 39 0 0 1 32-22 46 30 0 0 0-32-22Z" fill="url(#cctS)"/><circle class="rim" r="${R}" fill="none" stroke="url(#cctG)" stroke-width="${quiet ? 2.4 : 3.6}"/>`;
  if (id === 'gift') o += `<g class="ic" transform="translate(0 -4) scale(.92)">${Object.entries(GIFT).map(([k, s]) => `<g class="g${k === 'none' ? ' show' : ''}" data-g="${k}">${s}</g>`).join('')}<image class="gp" x="-34" y="-35" width="68" height="68"/></g>`;
  else o += `<g class="ic" transform="translate(0 ${big ? -7 : id === 'ability' ? -5 : id === 'gas' ? -9 : id === 'brake' ? -6 : 0}) scale(${big ? 0.95 : id === 'ability' ? 0.88 : id === 'gas' ? 0.86 : id === 'brake' ? 0.9 : 1.05})">${id === 'ability' ? `<g class="g show">${GLYPH[id]}</g><image class="gp" x="-36" y="-38" width="72" height="72"/>` : GLYPH[id]}</g>`;
  const nm = { gas: 'GAS', brake: 'BRAKE', drift: 'DRIFT', boost: 'BOOST', gift: 'GIFT', ability: 'SKILL' }[id];
  if (nm) o += `<text class="nm" y="${big ? 31 : 32}" style="font-size:${big ? 14.5 : id === 'ability' ? 14.5 : 15}px">${nm}</text>`;
  o += '</g>';
  if (ringed || BTNS.includes(id)) o += `<circle class="glow" r="${ringed ? 58 : 48}" fill="none" stroke="${GOLD}" stroke-width="3.2"/>`;
  if (BTNS.includes(id)) o += `<circle class="wt" r="${ringed ? 49 : 50}" fill="none" stroke="${CREAM}" stroke-width="3" stroke-dasharray="14 12"/><circle class="okr" r="${ringed ? 60 : 50}" fill="none" stroke="#fff" stroke-width="6"/>`;
  if (id === 'gift') o += `<g class="aim"><path class="up" d="M0-60 13-44H-13Z"/><path class="dnw" d="M0 52 13 36H-13Z"/></g><text class="gn" y="-61"></text>`;
  return `<svg viewBox="-60 -60 120 120">${o}</svg>`;
}
const STEER_SVG = `<svg viewBox="-120 -44 240 88"><path d="M-100 8Q0 -18 100 8" fill="none" stroke="${INK}" stroke-width="27" stroke-linecap="round" opacity=".5"/><path class="rail" d="M-100 8Q0 -18 100 8" fill="none" stroke="${GOLD}" stroke-width="1.6" opacity=".75"/><path class="mid" d="M0-12V2" stroke="${CREAM}" stroke-width="2"/>
<path d="M-92-3-103 7-92 16M92-3 103 7 92 16" class="i" style="stroke-width:3.4;opacity:.85"/><path d="M-76-6-84 3-76 11M76-6 84 3 76 11" class="i" style="stroke-width:2.4;opacity:.45"/><text class="hint" y="42" style="font-size:11px">SLIDE TO STEER</text></svg>`;
const KNOB_SVG = `<svg viewBox="-34 -34 68 68"><circle r="31" fill="${INK}" opacity=".4"/><circle r="27" fill="url(#cctR)" fill-opacity=".92"/><path d="M-20-14A25 25 0 0 1 20-14 28 18 0 0 0-20-14Z" fill="url(#cctS)"/><circle r="27" fill="none" stroke="url(#cctG)" stroke-width="2.4"/><path d="M-7-7-14 0-7 7M7-7 14 0 7 7" class="i" style="stroke-width:3.2"/></svg>`;

// Offsets of each button from the bottom corner on the action side: [across, up, radius]. Drawn size is the radius.
// With pedals, GAS sits in the corner and the thumb rolls off it: up to BOOST, up and in to DRIFT, flat to BRAKE.
const PLACE = {
  auto: { size: [296, 240], drift: [72, 74, 53], boost: [185, 66, 46], gift: [154, 166, 42], ability: [54, 190, 44] },
  port: { size: [296, 312], gas: [64, 66, 55], brake: [162, 46, 36], drift: [160, 142, 47], boost: [56, 178, 44], gift: [130, 236, 39], ability: [46, 270, 40] },
  land: { size: [296, 278], gas: [66, 66, 56], brake: [168, 46, 37], drift: [160, 142, 48], boost: [58, 180, 44], gift: [250, 156, 40], ability: [142, 238, 40] },
};
export const placeFor = (pedals, land) => PLACE[!pedals ? 'auto' : land ? 'land' : 'port'];
const HOP = 600, LINGER = 160; // ms: a thumb that hops from GAS to GIFT or SKILL keeps the cart going

export class Input {
  constructor(root = document.body) {
    this.mode = 'off'; this.vibration = true; this.cfg = { touchLayout: 'slider', touchScale: 1, lefty: false, sens: 1, pedals: true };
    this.device = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
    this._nav = []; this._pause = []; this._dev = []; this._off = [];
    this.keys = new Map(); this.ptr = new Map(); this.held = {}; this.tapped = {}; this.block = new Set();
    this.keySteer = 0; this.touchSteer = 0; this.last = 0; this.pad = null; this.padBtn = {}; this.padDir = null; this.padT = 0; this.padAt = 0; this.padSteer = 0; this.padDpad = 0;
    this.tilt = { fn: null, ask: false, seen: 0, angle: 0, zero: null, state: 'idle' };
    this.out = { steer: 0, gas: false, brake: false, drift: false, boost: false, gift: false, ability: false, aim: 0 };
    this.gasT = -1e9; this.aimDir = null; this.tapAim = 0; this.giftKind = null; this.padAim = 0; this.lastPress = null; this.nameT = 0;
    this.shown = {}; this.arranging = false; this.drag = null; this.buzzEnd = 0; this.buzzPri = 0;
    this._build(root); this._listen(); this._layout(); this._show();
  }
  onNav(fn) { this._nav.push(fn); } onPause(fn) { this._pause.push(fn); } onDevice(fn) { this._dev.push(fn); }
  // The horn: H, the left stick pressed in, or two quick taps on the steering side.
  onHonk(fn) { this._honk = fn; }
  _tap(p) {
    const now = performance.now(), q = this.lastTap; if (now - p.t0 > TAP_HELD || p.far > 16) return;
    if (q && now - q.t < TAP_GAP && Math.hypot(p.x - q.x, p.y - q.y) < 90) { this.lastTap = null; this._honk?.(); } else this.lastTap = { t: now, x: p.x, y: p.y };
  }

  setMode(m) {
    if (m === this.mode) return;
    this.mode = m; this._releaseTouch(); this.tapped = {}; this.keySteer = this.touchSteer = 0; this.last = 0; this.padDir = null;
    // Whatever is still held from the menu must be let go before it counts as a trick or a gift.
    this.block.clear();
    if (m === 'race') { this._poll(true); for (const a of ['drift', 'boost', 'gift', 'ability']) if (this._down(a)) this.block.add(a); this.tilt.zero = null; }
    else if (this.pad) for (const k of ['ok', 'back']) this.padBtn[k] = true;
    this._show();
  }
  configure(o = {}) {
    const c = this.cfg, was = c.touchLayout;
    if (['slider', 'buttons', 'tilt'].includes(o.touchLayout)) c.touchLayout = o.touchLayout;
    if (isFinite(o.touchScale)) c.touchScale = clamp(+o.touchScale, 0.75, 1.35);
    if (o.lefty != null) c.lefty = !!o.lefty;
    if (o.pedals != null) c.pedals = !!o.pedals;
    if (isFinite(o.sens)) c.sens = clamp(+o.sens, 0.5, 1.6);
    if (o.vibration != null) this.vibration = !!o.vibration;
    if (isFinite(o.touchAlpha)) this.el.style.setProperty('--a', clamp(+o.touchAlpha, 0.4, 1));
    if (o.touchPos) c.touchPos = o.touchPos;
    if (c.touchLayout === 'tilt' && !this.tilt.fn) this.requestTilt(); else if (c.touchLayout !== 'tilt' && was === 'tilt') this._tiltOff();
    this._releaseTouch(); this._layout(); this._show();
  }
  // Resolves to 'granted', 'denied' or 'unsupported'. Some browsers only answer inside a tap, so a silent refusal is asked again on the next one.
  async requestTilt() {
    const T = this.tilt, D = globalThis.DeviceOrientationEvent;
    if (!D) return (T.state = 'unsupported');
    if (!T.fn) {
      T.fn = (e) => {
        if (e.beta == null || e.gamma == null) return;
        const first = !this._tiltLive(); T.seen = performance.now(); T.state = 'granted';
        T.angle = tiltAngle(e.beta, e.gamma, screen.orientation?.angle ?? globalThis.orientation ?? 0);
        if (first) this._show();
      };
      addEventListener('deviceorientation', T.fn);
    }
    if (T.state === 'granted') return T.state;
    if (!T.shell) T.shell = this._shellTilt(); // on claude.ai the page itself has to be allowed first
    if ((await T.shell) === 'unavailable') return this._tiltSays('unavailable');
    clearTimeout(T.quiet); T.quiet = setTimeout(() => { if (this.cfg.touchLayout === 'tilt' && !T.seen && !T.ask) this._tiltSays('silent'); }, 2500);
    if (typeof D.requestPermission !== 'function') return T.state;
    const tapped = navigator.userActivation ? navigator.userActivation.isActive : true;
    let a = 'denied'; try { a = await D.requestPermission(); } catch { /* not inside a tap */ }
    if (T.state !== 'granted') T.state = a === 'granted' ? a : 'denied';
    T.ask = T.state === 'denied' && !tapped;
    return T.state;
  }
  async _shellTilt() {
    try {
      const use = globalThis.claude?.use; if (!use) return 'free';
      const P = await Promise.race([use.call(globalThis.claude, 'permissions'), new Promise((r) => setTimeout(r, 4000))]); if (!P) return 'free';
      const word = (v) => (typeof v === 'string' ? v : v?.motion ?? v?.state ?? ''), st = word(await P.state('motion'));
      if (st === 'unavailable' || st === 'granted') return st;
      return word(await P.request(['motion'])) || 'asked';
    } catch { return 'free'; }
  }
  onTilt(fn) { this.tiltFn = fn; }
  _tiltSays(s) { this.tilt.state = s; this.tiltFn?.(s); return s; }
  _tiltOff() { if (this.tilt.fn) removeEventListener('deviceorientation', this.tilt.fn); Object.assign(this.tilt, { seen: 0, fn: null, state: 'idle', ask: false }); }
  _tiltLive() { return this.cfg.touchLayout === 'tilt' && this.tilt.seen > 0 && performance.now() - this.tilt.seen < 1500; }

  /* ---------- once per frame ---------- */
  sample() {
    const now = performance.now(), dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60; this.last = now;
    this._poll();
    const o = this.out;
    if (this.mode !== 'race') { o.steer = 0; o.aim = 0; for (const a of ACTIONS) o[a] = false; return o; }
    const s = this.cfg.sens, dir = (this._key('right') ? 1 : 0) - (this._key('left') ? 1 : 0);
    let steer = 0;
    if (this.device === 'touch') steer = this._touchSteer(dt, now);
    else {
      this.keySteer = ramp(this.keySteer, dir || this.padDpad, dt, s);
      steer = this.device === 'pad' && Math.abs(this.padSteer) > Math.abs(this.keySteer) ? this.padSteer : this.keySteer;
    }
    o.steer = clamp(steer, -1, 1);
    for (const a of ACTIONS) {
      const d = this._down(a); if (!d) this.block.delete(a);
      o[a] = (d && !this.block.has(a)) || now - (this.tapped[a] ?? -1e9) < TAP;
    }
    // Aim goes with the gift press: the thumb slide on touch, Up or Down held on keys, the stick on a pad.
    o.aim = !o.gift ? 0 : this.device === 'touch' ? this.tapAim : this.device === 'pad' && this.padAim ? this.padAim : (this._key('gas') ? 1 : 0) - (this._key('brake') ? 1 : 0);
    if (this.device === 'touch') {
      // With automatic gas BOOST doubles as the throttle for a rocket start.
      if (!this.cfg.pedals) { o.gas = o.boost; o.brake = false; }
      else {
        let on = o.gas || o.drift || o.boost; if (on) this.gasT = now; else for (const p of this.ptr.values()) if (p.gas) on = true;
        o.gas = !o.brake && (on || now - this.gasT < LINGER);
      }
    }
    return o;
  }
  _touchSteer(dt, now) {
    const c = this.cfg; let t = 0, hold = false;
    if (this._tiltLive()) {
      const T = this.tilt; if (T.zero == null) T.zero = Math.abs(T.angle) < 14 ? T.angle : 0;
      t = curve(clamp(((T.angle - T.zero) / FULL_TILT) * c.sens, -1, 1), 0.08, 1.25);
      return (this.touchSteer = lerp(this.touchSteer, t, 1 - Math.exp(-16 * dt)));
    }
    if (c.touchLayout === 'buttons') {
      const d = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
      return (this.touchSteer = ramp(this.touchSteer, d, dt, c.sens));
    }
    for (const p of this.ptr.values()) if (p.kind === 'steer') { hold = true; t = curve(clamp((p.x - p.x0) / this.travel, -1, 1)); }
    // A light filter takes the jitter out of the glass; letting go glides back to the centre.
    this.touchSteer = hold ? lerp(this.touchSteer, t, 1 - Math.exp(-34 * dt)) : ramp(this.touchSteer, 0, dt);
    return this.touchSteer;
  }
  _key(a) { for (const v of this.keys.values()) if (v === a) return true; return false; }
  _down(a) { return this._key(a) || !!this.held[a] || !!this.padBtn[a]; }
  _device(d) {
    if (d === this.device) return;
    this.device = d; if (d !== 'touch') this._releaseTouch(); this.keySteer = 0; this._show(); for (const f of this._dev) f(d);
  }
  _foreign(e) { return e.target !== this.el && !!e.target.closest?.('button,a,input,select,[data-ui]'); }
  _press(a) { this.tapped[a] = performance.now(); }
  _firePause() { this._releaseTouch(); for (const f of this._pause) f(); }
  _fireNav(d) { for (const f of this._nav) f(d); }

  /* ---------- listeners ---------- */
  _on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); this._off.push(() => t.removeEventListener(ev, fn, opt)); }
  _listen() {
    const typing = (e) => { const t = e.target; return t && t.matches && t.matches('input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select,[contenteditable]'); };
    this._on(window, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (this.mode === 'off') return;
      if (this.mode === 'menu') {
        if (typing(e)) { if (e.code === 'Escape') { e.preventDefault(); this._fireNav('back'); } return; }
        const d = NAV[e.code]; if (!d) return;
        e.preventDefault(); this._device('keys');
        if (e.repeat && (d === 'ok' || d === 'back')) return;
        if (KEYS[e.code]) this.keys.set(e.code, KEYS[e.code]);
        this._fireNav(d); return;
      }
      if (e.code === 'KeyH' && !typing(e)) { e.preventDefault(); if (!e.repeat) { this._device('keys'); this._honk?.(); } return; }
      const a = KEYS[e.code]; if (!a || typing(e)) return;
      e.preventDefault(); if (e.repeat) return;
      this._device('keys');
      if (a === 'pause') { this._firePause(); return; }
      if (!this._down(a)) this._press(a);
      this.block.delete(a); this.keys.set(e.code, a);
    });
    this._on(window, 'keyup', (e) => {
      if (this.mode === 'menu' && e.code === 'Space' && !typing(e)) e.preventDefault();
      this.keys.delete(e.code);
      // Some systems drop the keyup of one Shift while the other is held.
      if (e.code.startsWith('Shift')) { this.keys.delete('ShiftLeft'); this.keys.delete('ShiftRight'); }
    });
    const drop = () => { this.keys.clear(); this._releaseTouch(); this.tapped = {}; };
    this._on(window, 'blur', drop); this._on(window, 'pagehide', drop); this._on(document, 'visibilitychange', () => { if (document.hidden) drop(); });

    const touchy = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';
    this._on(window, 'pointerdown', (e) => {
      if (this.arranging) { if (!this._foreign(e)) this._grab(e); return; }
      if (!touchy(e)) return;
      this._device('touch');
      if (this.mode !== 'race' || this._foreign(e)) return;
      e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* finger already gone */ }
      this._start(e.pointerId, e.clientX - this.box.x, e.clientY - this.box.y);
    }, { capture: true });
    this._on(window, 'pointermove', (e) => { if (this.drag?.pid === e.pointerId) return this._dragTo(e.clientX - this.box.x, e.clientY - this.box.y); const p = this.ptr.get(e.pointerId); if (p) { p.x = e.clientX - this.box.x; p.y = e.clientY - this.box.y; this._move(p); } });
    const end = (e, cancel) => {
      if (this.drag?.pid === e.pointerId) { this.drag = null; this.onArrange?.(this.cfg.touchPos); return; }
      const p = this.ptr.get(e.pointerId); if (!p) return;
      this.ptr.delete(e.pointerId); this._refresh();
      if (!cancel && (p.kind === 'steer' || p.kind === 'turn' && !p.on.length)) this._tap(p);
      // An aimed gift leaves the hand on release. A cancelled or lost finger fires nothing.
      if (p.kind === 'gift') { if (!cancel && !p.on.length) { this.tapAim = p.aim; this._press('gift'); this.lastPress = 'gift'; } this._aimShow(); }
      if (p.kind === 'pause' && !cancel && this._hits('pause', p.x, p.y, 16)) this._firePause();
    };
    this._on(window, 'pointerup', (e) => end(e, false)); this._on(window, 'pointercancel', (e) => end(e, true)); this._on(this.el, 'lostpointercapture', (e) => end(e, true));
    // Last line of defence against a stuck button: no fingers on the glass means nothing is held.
    const none = (e) => { if (!e.touches.length && this.ptr.size) this._releaseTouch(); };
    this._on(window, 'touchend', none); this._on(window, 'touchcancel', none);
    // During a race no finger may scroll or zoom the page, wherever it lands.
    for (const ev of ['touchstart', 'touchmove']) this._on(window, ev, (e) => { if (this.mode === 'race' && e.cancelable && !this._foreign(e)) e.preventDefault(); }, { passive: false });
    this._on(this.el, 'contextmenu', (e) => e.preventDefault());
    this._on(window, 'click', () => { if (this.tilt.ask) { this.tilt.ask = false; this.requestTilt(); } });
    const re = () => { this._releaseTouch(); this._layout(); };
    this._on(window, 'resize', re); this._on(window, 'orientationchange', () => { this.tilt.zero = null; setTimeout(re, 250); });

    this._on(window, 'gamepadconnected', () => this._loop());
    this._on(window, 'gamepaddisconnected', () => { const was = this.device === 'pad'; this._poll(true); if (was && !this.pad && this.mode === 'race') this._firePause(); });
    this._loop();
  }

  /* ---------- gamepad ---------- */
  // Browsers have no gamepad events, so poll while one is plugged in.
  _loop() {
    if (this.raf) return;
    const tick = () => { this.raf = 0; if (this.dead) return; this._poll(); if (this.pad) this.raf = requestAnimationFrame(tick); };
    tick();
  }
  _poll(force) {
    const now = performance.now(); if (!force && now - this.padAt < 4) return; this.padAt = now;
    if (this.noPads) return;
    let list; try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch { this.noPads = true; return; }
    let g = null; for (const q of list) if (q && q.connected && q.buttons.length > 3 && (!g || (this.pad && q.index === this.pad.index))) g = q;
    if (!g) { if (this.pad) { this.pad = null; this.padBtn = {}; this.padSteer = this.padDpad = 0; this.padDir = null; } return; }
    this.pad = g; if (!this.raf && !this.dead) this._loop();
    const dn = (i) => { const b = g.buttons[i]; return !!b && (b.pressed || b.value > 0.3); }, was = this.padBtn, b = {};
    for (const a in PAD) b[a] = PAD[a].some(dn);
    b.start = dn(9); b.ok = dn(0); b.back = dn(1); b.horn = dn(10);
    const ax = g.axes[0] || 0, ay = g.axes[1] || 0, side = (dn(15) ? 1 : 0) - (dn(14) ? 1 : 0);
    this.padAim = ay < -0.55 ? 1 : ay > 0.55 ? -1 : 0; this.padDpad = side; this.padSteer = curve(ax, 0.15, 1.5);
    b.move = Math.abs(ax) > 0.4 || Math.abs(ay) > 0.4 || side !== 0 || dn(12) || dn(13);
    this.padBtn = b;
    const fresh = Object.keys(b).some((k) => b[k] && !was[k]);
    if (fresh && !force) this._device('pad');
    if (this.mode === 'race') {
      for (const a of ACTIONS) if (b[a] && !was[a] && !force) { this._press(a); this.block.delete(a); }
      if (b.start && !was.start && !force) this._firePause();
      if (b.horn && !was.horn && !force) this._honk?.();
    } else if (this.mode === 'menu' && !force) {
      const dir = dn(12) || ay < -0.55 ? 'up' : dn(13) || ay > 0.55 ? 'down' : side < 0 || ax < -0.55 ? 'left' : side > 0 || ax > 0.55 ? 'right' : null;
      if (dir !== this.padDir) { this.padDir = dir; this.padT = now + REPEAT0; if (dir) this._fireNav(dir); }
      else if (dir && now >= this.padT) { this.padT = now + REPEAT; this._fireNav(dir); }
      if ((b.ok && !was.ok) || (b.start && !was.start)) this._fireNav('ok'); else if (b.back && !was.back) this._fireNav('back');
    }
  }
  // A softer kind of buzz never cuts short a more important one.
  rumble(strength = 0.5, ms = 80, pri = 1) {
    if (!this.vibration || strength <= 0) return;
    const now = performance.now(); if (now < this.buzzEnd && pri < this.buzzPri) return; this.buzzEnd = now + ms; this.buzzPri = pri;
    const s = sat(strength);
    try {
      if (this.device === 'pad') this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: Math.min(1, s * 1.2) })?.catch?.(() => {});
      // Phones have one strength, so a softer bump is a shorter one.
      else if (this.device === 'touch' && navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(Math.max(6, Math.round(ms * (0.25 + 0.75 * s))));
    } catch { /* not available */ }
  }

  /* ---------- arranging: the buttons shown live in the menus, to be dragged ---------- */
  arrange(on) { this.arranging = !!on; this.drag = null; this._layout(); this._show(); }
  _grab(e) {
    const x = e.clientX - this.box.x, y = e.clientY - this.box.y, id = BTNS.find((k) => this._hits(k, x, y, 6)); if (!id) return;
    e.preventDefault(); this.drag = { pid: e.pointerId, id, dx: this.at[id].x - x, dy: this.at[id].y - y };
  }
  // Clamped on screen, and never closer than 8 px to a neighbour (or closer than it already was).
  _dragTo(x, y) {
    const { id, dx, dy } = this.drag, b = this.at[id], { w, h } = this.box; x = clamp(x + dx, b.r, w - b.r); y = clamp(y + dy, b.r, h - b.r);
    for (const k of [...BTNS, 'pause']) { const q = this.at[k]; if (k === id || !q) continue; const d = Math.hypot(x - q.x, y - q.y); if (d < q.r + b.r + 8 && d < Math.hypot(b.x - q.x, b.y - q.y)) return; }
    const o = this._own(), pos = { ...this.cfg.touchPos }; pos[o] = { ...pos[o], [id]: [(this.cfg.lefty ? x : w - x) / w, y / h] }; this.cfg.touchPos = pos; this._layout();
  }
  _own() { return (this.cfg.pedals ? 'p' : '') + (this.box.w > this.box.h ? 'land' : 'port'); } // the name an own arrangement is kept under
  pulse(id) { for (const k in this.btn) this.btn[k].classList.toggle('pulse', k === id); }

  /* ---------- fingers ---------- */
  _start(id, x, y) {
    const p = { id, x, y, x0: x, y0: y, kind: 'act', on: [], t0: performance.now(), far: 0 };
    if (this._hits('pause', x, y, 6)) p.kind = 'pause';
    else if (this._steerZone(x, y)) {
      p.kind = this.cfg.touchLayout === 'buttons' ? 'turn' : 'steer';
      if (p.kind === 'steer') for (const q of this.ptr.values()) if (q.kind === 'steer') q.kind = 'idle'; // newest thumb steers
    } else {
      // GIFT and SKILL belong to the finger that lands on them; DRIFT and BOOST can be slid between.
      const b = this._nearest(p);
      if (this.cfg.pedals && (b === 'gift' || b === 'ability')) p.gas = p.t0 - this.gasT < HOP;
      if (b === 'gift') { p.kind = 'gift'; p.aim = 0; if (!AIMED.includes(this.giftKind)) { p.on = ['gift']; this.tapAim = 0; this.lastPress = 'gift'; } }
      else if (b === 'ability') { p.kind = 'skill'; p.on = ['ability']; this.lastPress = 'ability'; }
    }
    this.ptr.set(id, p);
    if (p.kind === 'gift' || p.kind === 'skill') { this._refresh(); this._aimShow(); this.rumble(1, 12, 0); } else this._move(p);
  }
  _steerZone(x, y) {
    for (const id of BTNS) if (this._hits(id, x, y, 14)) return false;
    const { w, h } = this.box, u = this.cfg.lefty ? w - x : x;
    return u < w * (w > h ? 0.5 : 0.4) || (w <= h && y < h - this.clusterH);
  }
  // How far outside a button a thumb is. GAS reaches into its corner of the screen.
  _gap(id, p) { const b = this.at[id]; return Math.hypot(p.x - b.x, p.y - b.y) - b.r - (id === 'gas' && p.y > b.y && (this.cfg.lefty ? p.x < b.x : p.x > b.x) ? 60 : 0); }
  _hits(id, x, y, pad = 0) { const b = this.at[id]; return !!b && Math.hypot(x - b.x, y - b.y) <= b.r + pad; }
  _move(p) {
    p.far = Math.max(p.far, Math.hypot(p.x - p.x0, p.y - p.y0));
    if (p.kind === 'steer') {
      // Past full lock the slider follows the thumb, so turning back answers at once.
      const over = Math.abs(p.x - p.x0) - this.travel * 1.06; if (over > 0) p.x0 += Math.sign(p.x - p.x0) * over;
      if (!this.knows && Math.abs(p.x - p.x0) > this.travel * 0.6) { this.knows = true; this.el.classList.add('knows'); } // the hint has done its job
      this._drawSteer(p); this._refresh();
    } else if (p.kind === 'gift') {
      if (p.on.length) return;
      const a = p.y - p.y0 < -AIM_PX ? 1 : p.y - p.y0 > AIM_PX ? -1 : 0; if (a !== p.aim) { p.aim = a; this._aimShow(); this.rumble(1, 8, 0); }
    } else if (p.kind === 'act' || p.kind === 'turn') {
      const on = this._pick(p);
      if (on.length !== p.on.length || on.some((k, i) => k !== p.on[i])) { const fresh = on.some((k) => !p.on.includes(k)); p.on = on; this._refresh(); if (fresh && this.vibration) this.rumble(1, 12, 0); }
    }
  }
  _pick(p) {
    if (p.kind === 'turn') { const l = this.at.left, r = this.at.right; if (!l || p.y < l.y - l.r * 2.2) return []; return [p.x < (l.x + r.x) / 2 ? 'left' : 'right']; }
    let best = null, bd = 13; // forgive a thumb that lands just outside
    for (const id of SLIDE) {
      const b = this.at[id]; if (!b) continue; const d = this._gap(id, p) - (p.on.length === 1 && p.on[0] === id ? 6 : 0);
      if (d < bd) { bd = d; best = id; }
    }
    if (!best) return this.cfg.pedals && p.on.length ? (p.on.includes('brake') ? ['brake'] : ['gas']) : []; // a thumb that rolls off a button keeps its pedal
    if (best === 'gas' || best === 'brake') return [best];
    // A thumb that slid from one of the two onto the seam holds both. A fresh press takes the nearer one.
    if (p.on.length && Math.hypot(p.x - p.x0, p.y - p.y0) > SEAM_SLIDE) { const o = this.at[best === 'drift' ? 'boost' : 'drift'], b = this.at[best]; if (Math.hypot(p.x - o.x, p.y - o.y) - o.r < 13 && Math.hypot(p.x - b.x, p.y - b.y) > b.r - 5) return ['drift', 'boost']; }
    return [best];
  }
  _nearest(p) {
    let best = null, bd = 13;
    for (const id of BTNS) { if (!this.at[id]) continue; const d = this._gap(id, p); if (d < bd) { bd = d; best = id; } }
    return best;
  }
  // The arrow on GIFT while the thumb is down; game.js reads aimDir to draw the line on the road.
  _aimShow() {
    let d = null; for (const p of this.ptr.values()) if (p.kind === 'gift' && !p.on.length) d = p.aim;
    this.aimDir = d; const c = this.btn.gift.classList; c.toggle('aim0', d === 0); c.toggle('aim1', d === 1); c.toggle('aimm', d === -1); c.toggle('dn', d !== null || !!this.held.gift);
  }
  // Feedback from the race: a white ring when a press is taken, a shake when it is refused.
  accept(id) {
    if (this.device !== 'touch') return; this.btn[id]?.querySelector('.okr')?.animate?.([{ opacity: 1, transform: 'scale(.82)' }, { opacity: 0, transform: 'scale(1.22)' }], { duration: 300, easing: 'ease-out' });
    this.rumble(1, 25, 1);
  }
  deny(id) {
    if (this.device !== 'touch') return; this.btn[id]?.firstElementChild?.animate?.([0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260 });
    this.rumble(0.25, 45, 2);
  }
  _refresh() {
    const was = this.held, h = {}; let steer = false;
    for (const p of this.ptr.values()) { if (p.kind === 'steer') steer = true; if (p.kind === 'pause') h.pause = true; for (const k of p.on) h[k] = true; }
    this.held = h;
    for (const k in this.btn) if (!!h[k] !== !!was[k]) { this.btn[k].classList.toggle('dn', !!h[k]); if (h[k] && ACTIONS.includes(k)) { this._press(k); if (k === 'boost') this.lastPress = k; } }
    if (steer !== this.steering) { this.steering = steer; this.rail.classList.toggle('dn', steer); this.knob.classList.toggle('dn', steer); if (!steer) this._drawSteer(null); }
  }
  _releaseTouch() { if (this.ptr.size) { this.ptr.clear(); this._refresh(); this._aimShow(); } }

  /* ---------- overlay ---------- */
  _build(root) {
    if (!document.getElementById('cct-css')) { const s = document.createElement('style'); s.id = 'cct-css'; s.textContent = CSS; document.head.appendChild(s); }
    const el = (this.el = document.createElement('div')); el.className = 'cct'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = DEFS;
    const add = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; el.appendChild(d); return d; };
    this.probe = add('', ''); this.probe.style.cssText = 'visibility:hidden;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    this.rail = add('steer', STEER_SVG); this.knob = add('steer', KNOB_SVG); this.btn = {};
    for (const id of ['ability', 'gift', 'boost', 'drift', 'brake', 'gas', 'pause', 'left', 'right']) this.btn[id] = add(`b ${id}${id === 'left' || id === 'right' ? ' arrow' : ''}`, buttonSVG(id));
    const q = (id, s) => this.btn[id].querySelector(s);
    this.ui = { drift: q('drift', 'circle.val'), needle: q('drift', '.nd'), boost: q('boost', '.val'), ability: q('ability', '.val'), gift: Object.fromEntries([...this.btn.gift.querySelectorAll('[data-g]')].map((g) => [g.dataset.g, g])), gn: q('gift', '.gn') };
    this.at = {}; this.box = { x: 0, y: 0, w: 1, h: 1 }; root.appendChild(el);
  }
  _layout() {
    const r = this.el.getBoundingClientRect(), w = r.width || innerWidth, h = r.height || innerHeight, c = this.cfg, cs = getComputedStyle(this.probe);
    this.box = { x: r.left, y: r.top, w, h };
    const inset = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
    const long = Math.max(w, h), short = Math.min(w, h);
    let s = clamp(Math.min(long / 850, short / 390), 0.82, 1.45) * c.touchScale;
    const P = placeFor(c.pedals, w > h), [pw, ph] = P.size;
    s = Math.min(s, ((w > h ? 0.56 : 0.74) * w) / pw, (h - inset.t - inset.b - 64) / ph);
    this.scale = s; this.clusterH = ph * s + inset.b; this.travel = (66 * clamp(s, 0.85, 1.3)) / c.sens;
    const edge = (c.lefty ? inset.l : inset.r) + 4, other = (c.lefty ? inset.r : inset.l) + 4, base = Math.max(inset.b, 4);
    const put = (id, x, y, rad, box = 60) => { // box: half the viewBox; 44 units are drawn as the lacquer disc
      const drawn = rad / (id === 'drift' || id === 'boost' || id === 'ability' ? 56 : 44), R = box * drawn, st = this.btn[id].style;
      this.at[id] = { x, y, r: Math.max(28, rad) }; st.width = st.height = 2 * R + 'px'; st.transform = `translate(${(x - R).toFixed(1)}px,${(y - R).toFixed(1)}px)`;
    };
    for (const id of BTNS) {
      this.btn[id].classList.toggle('hide', !P[id]); if (!P[id]) { delete this.at[id]; continue; }
      const [a, up, rad] = P[id], r2 = Math.max(rad * s, 28), own = c.touchPos?.[this._own()]?.[id], a2 = own ? clamp(own[0] * w, r2, w - r2) : a * s + edge;
      put(id, c.lefty ? a2 : w - a2, own ? clamp(own[1] * h, r2, h - r2) : h - up * s - base, r2);
    }
    put('pause', w - inset.r - 36, inset.t + 36, 21);
    delete this.at.left; delete this.at.right;
    const far = (d) => (c.lefty ? w - other - d : other + d);
    if (c.touchLayout === 'buttons') { const R = Math.min(48 * s, (w - other - edge - 204 * s) / 4 - 5), near = far(R + 8), away = far(3 * R + 18); put('left', Math.min(near, away), h - 78 * s - base, R); put('right', Math.max(near, away), h - 78 * s - base, R); }
    const land = w > h; this.rest = { x: far(land ? Math.max(150 * s, w * 0.17) : 0.2 * w), y: land ? h - 92 * s - base : h - 58 * s - base }; // portrait: in the corner beside BOOST, clear of the cart
    this.railW = 240 * (this.travel / 66) * c.sens ** 0.5; // the drawn rail stays readable at any sensitivity
    if (!land) this.railW = Math.min(this.railW, 0.4 * w); this.rail.style.width = this.railW + 'px'; this.rail.style.height = this.railW * 88 / 240 + 'px';
    this.knobR = (land ? 34 : 27) * clamp(s, 0.9, 1.3); this.knob.style.width = this.knob.style.height = this.knobR * 2 + 'px';
    this._drawSteer(null);
  }
  _drawSteer(p) {
    const W = this.railW, x0 = p ? p.x0 : this.rest.x, y0 = p ? p.y0 : this.rest.y;
    // Keep the drawing on the screen; the thumb itself may start anywhere.
    const x = clamp(x0, Math.min(W / 2, this.box.w / 2), Math.max(this.box.w - W / 2, this.box.w / 2)), y = clamp(y0, 50, this.box.h - 34);
    const v = p ? clamp((p.x - p.x0) / this.travel, -1, 1) : 0, reach = W * 0.33, kx = x + v * reach, ky = y - W * 0.02 + v * v * W * 0.035;
    if (!p || p.rx !== x || p.ry !== y) this.rail.style.transform = `translate(${(x - W / 2).toFixed(1)}px,${(y - W * 88 / 480).toFixed(1)}px)`;
    if (p) { p.rx = x; p.ry = y; }
    this.knob.style.transform = `translate(${(kx - this.knobR).toFixed(1)}px,${(ky - this.knobR).toFixed(1)}px) rotate(${(v * 24).toFixed(1)}deg)`;
  }
  _show() {
    const on = this.arranging || (this.mode === 'race' && this.device === 'touch'), b = this.cfg.touchLayout === 'buttons', noRail = b || this._tiltLive();
    this.el.classList.toggle('on', on);
    this.rail.classList.toggle('hide', noRail); this.knob.classList.toggle('hide', noRail);
    this.btn.left.classList.toggle('hide', !b); this.btn.right.classList.toggle('hide', !b);
  }
  // Every frame. Touches the page only when a drawn value really changed.
  touchState(s) {
    if (this.device !== 'touch' || this.mode !== 'race') return;
    const o = this.shown, B = this.btn, U = this.ui, tog = (id, cls, v) => { const k = id + cls; if (o[k] !== v) { o[k] = v; (id ? B[id] : this.el).classList.toggle(cls, v); } };
    const arc = (id, node, v, max, len = max * 1000) => { const q = Math.round(sat(v / max) * 180); if (o[id] !== q) { o[id] = q; const u = (q / 180) * len; node.setAttribute('stroke-dasharray', q ? `${u.toFixed(0)} 9999` : '0 9999'); return true; } };
    const c = s.drift ? s.charge || 0 : 0, ki = s.ki || 0;
    tog('drift', 'live', !!s.drift); tog('drift', 'pink', c >= DRIFT.pink[0] && c <= DRIFT.pink[1]); tog('drift', 'gold', c >= DRIFT.gold[0] && c <= DRIFT.gold[1]);
    if (arc('d', U.drift, c, CHARGE_MAX)) U.needle.setAttribute('transform', `rotate(${(o.d * 2).toFixed(0)})`);
    // KI: three parts on BOOST, two of them fill SKILL. Grey means it cannot be used now.
    arc('h', U.boost, ki, 3, 1000); tog('boost', 'off', ki < 0.2 && !s.boosting);
    const act = (s.act || 0) > 0, ready = act || (ki >= 2 && !(s.skCool > 0));
    arc('a', U.ability, act ? 2 : ki, 2, 1000); tog('ability', 'ready', ready); tog('ability', 'off', !ready);
    tog('gift', 'wait', s.bufGift > 0); tog('ability', 'wait', s.bufSk > 0);
    this.giftKind = s.gift || null;
    const roll = !!s.giftRolling;
    const g = roll ? AIMED[Math.floor(performance.now() / 95) % AIMED.length] : GIFT[s.gift] ? s.gift : 'none';
    if (o.g !== g) { U.gift[o.g || 'none'].classList.remove('show'); U.gift[g].classList.add('show'); o.g = g; this._pic('gift', g); }
    tog('gift', 'full', g !== 'none' && !roll); tog('gift', 'roll', roll); tog('gift', 'off', !s.gift);
    // The name for two seconds after pickup, then only the count.
    const got = roll ? null : s.gift || null; if (o.got !== got) { o.got = got; this.nameT = got ? performance.now() + NAME_MS : 0; }
    const named = !!got && performance.now() < this.nameT, n = got && s.giftN > 1 ? s.giftN : 0, key = got ? got + n + named : '';
    if (o.gn !== key) { o.gn = key; U.gn.textContent = !got ? '' : [named ? s.giftName || '' : '', n ? 'x' + n : ''].filter(Boolean).join(' '); }
    tog('', 'confuse', (s.confuse || 0) > 0);
    // Tilt can fall silent; bring the slider back when it does.
    if (this.cfg.touchLayout === 'tilt') { const live = this._tiltLive(); if (o.live !== live) { o.live = live; this._show(); } }
  }
  /** Rendered pictures of the gifts and of the driver's skill take the place of the drawn signs once they are there. */
  picture(name, url) { (this.pics ||= {})[name] = url; this._pic('gift', this.shown?.g || 'none'); this._pic('skill', this.char || 'crane'); }
  rider(id) { this.char = id; this._pic('skill', id); }
  _pic(kind, id) { const b = this.btn[kind === 'skill' ? 'ability' : 'gift'], u = this.pics?.[kind + ':' + id]; b.classList.toggle('pics', !!u); if (u) b.querySelector('.gp').setAttribute('href', u); }
  destroy() { this.dead = true; for (const f of this._off) f(); this._tiltOff(); this.el.remove(); }
}
