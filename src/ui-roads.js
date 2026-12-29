// The road screen: the cups along the top, the roads of one cup as models on trays, the sky and the rest beside them.
// The same screen picks the road of an online room and of the records (data.for is 'lobby' or 'rec'), and then the
// side column is not there: one tap on a road is the answer. Mixed into the UI, like the prize screens.
import { LAYOUTS } from './track.js';
import { PRINTS } from './world.js';
import { MODES } from './roster.js';
import { icon } from './logo.js';
import { CUPS, IN_CUPS, cupOf, tagOf, homeSky, kmOf, outline } from './roadinfo.js';

const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const clock = (t) => { const n = Math.floor(t * 100 + 1e-6); return `${Math.floor(n / 6000)}:${String(Math.floor(n / 100) % 60).padStart(2, '0')}.${String(n % 100).padStart(2, '0')}`; };
const PI = (n) => `<i class="p3 dio${n.mir ? ' mir' : ''}" style="background-image:var(--p-road-${n.id})"></i>`;

export const RoadScreens = {
  _picked() { const f = this.data?.for; return f === 'lobby' ? this.room?.settings?.track : f === 'rec' ? this.rec.track : this.cfg.track; },
  /** The player's own quickest three laps on a road, or 0. */
  _best(id, mirror) { const s = this.api.store, t = ['race', 'trial'].map((m) => s?.board?.(m, id, mirror)?.[0]?.time).filter(Boolean); return t.length ? Math.min(...t) : 0; },
  _card(id, sel, mirror) {
    const L = LAYOUTS[id], p = PRINTS[homeSky(id, PRINTS)], best = this._best(id, mirror), drawn = this.have?.has('road:' + id);
    return `<button class="po ${id === sel ? 'sel' : ''}" data-f data-a="track:${id}"><span class="art">${drawn ? '' : `<svg class="plan${mirror ? ' mir' : ''}" data-plan="${id}" viewBox="0 0 100 100" aria-hidden="true"><path d="${outline(id)}"/><path d="${outline(id)}"/></svg>`}${PI({ id, mir: mirror })}${this._seals(id, this.levelIndex(this.cfg.level))}</span>
      <span class="cap"><span class="D">${L.name}</span><span class="l1"><span class="K">${L.jp}</span><b class="tag">${tagOf(id)}</b></span><span class="l2"><i style="background:${hex(p.sky[1])}"></i>${p.name}</span><span class="l3"><span>${kmOf(id)}</span><span class="best">${best ? 'Best ' + clock(best) : 'No time'}</span></span></span><span class="seal hanko">${icon('check')}</span></button>`;
  },
  _cups(shown) {
    return `<div class="cups">${CUPS.map((c) => `<button class="cup ${c.id === shown.id ? 'sel' : ''}" data-f data-a="cup:${c.id}" aria-label="${c.name}"><span class="K">${c.jp}</span><span class="K sh">${c.jp.slice(0, 2)}</span><span class="D">${c.name}</span></button>`).join('')}</div>`;
  },
  /** `set` is the side column of the race setup; without it this is a plain picker. */
  _roadScreen(set, head) {
    const sel = this._picked(), pick = !!this.data.for, mirror = pick ? (this.data.for === 'rec' ? this.rec.mirror : !!this.room?.settings?.mirror) : this.cfg.mirror;
    if (this.cupFor !== this.data) { this.cupFor = this.data; this.cup = cupOf(sel).id; this.undrawn = new Set(); }
    const cup = CUPS.find((c) => c.id === this.cup) || CUPS[0], L = LAYOUTS[sel];
    return `<div class="scr road${pick ? ' picker' : ''}">${this._bg()}${head}<div class="bd"><div class="rmain">${this._cups(cup)}
      <div class="posters">${cup.roads.map((id) => this._card(id, sel, mirror)).join('')}</div>
      <div class="rfoot"><p>${L ? `<b>${L.name}.</b> ${L.blurb}` : ''}</p>${pick ? '<button class="btn nt dice" data-f data-a="surprise"><span>Surprise me</span></button>' : ''}</div></div>${set}</div></div>`;
  },
  _skies() {
    const c = this.cfg;
    return `<div class="skies"><p>Sky: <b>${PRINTS[c.print]?.name || ''}</b></p><div class="sky">${Object.entries(PRINTS).map(([id, p]) => `<button class="${id === c.print ? 'sel' : ''}" data-f data-a="print:${id}" aria-label="${p.name}">${`<i class="p3" style="background-image:var(--p-sky-${id},none),linear-gradient(${hex(p.sky[3])},${hex(p.sky[0])})"></i>`}</button>`).join('')}</div></div>`;
  },
  /** A road was chosen: it brings its own sky (which the player may then change). */
  _takeRoad(id) {
    const f = this.data?.for;
    if (f === 'lobby') { const s = { ...this.room.settings, track: id, print: homeSky(id, PRINTS) }; this.room.settings = s; this.net?.settings(s); return this.back(); }
    if (f === 'rec') { this.rec.track = id; return this.back(); }
    if (id !== this.cfg.track) this.cfg.print = homeSky(id, PRINTS);
    this.cfg.track = id; this.cup = this.cup && CUPS.find((c) => c.id === this.cup)?.roads.includes(id) ? this.cup : cupOf(id).id; this.render();
  },
  _surprise() { const at = this._picked(), rest = IN_CUPS.filter((r) => r !== at), id = rest[Math.floor(Math.random() * rest.length)] || at; this.cup = cupOf(id).id; this._takeRoad(id); },
  /** The models of the cup on screen are made one at a time, with a breath between so the screen stays awake. */
  _drawRoads() {
    if (this.drawing) return;
    const next = () => {
      const want = this.screen === 'road' ? [...(CUPS.find((c) => c.id === this.cup)?.roads || []).map((r) => 'road:' + r), ...(this.data.for ? [] : Object.keys(PRINTS).map((k) => 'sky:' + k))] : [], name = want.find((n) => !this.have?.has(n) && !this.undrawn?.has(n));
      this.drawing = !!name; if (!name) return;
      setTimeout(async () => { if (this.screen !== 'road') return next(); try { await this.api.want?.(name); } catch (e) { console.warn('picture', name, e); } if (!this.have?.has(name)) this.undrawn?.add(name); next(); }, 90);
    };
    next();
  },
  _gotPicture(name) { (this.have ||= new Set()).add(name); if (name.startsWith('road:')) this.scr?.querySelector(`[data-plan="${name.slice(5)}"]`)?.remove(); },
  _modeHead() { const m = MODES[this.cfg.mode]; return this._hd('Choose a road', '道', `<span class="D mn">${m.name}</span><span class="K">${m.jp}</span>`); },
};
