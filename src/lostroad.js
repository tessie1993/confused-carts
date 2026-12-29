// The page's side of the loading scene (loader3d.js draws it, look/planet.js is the scene).
// Where workers or their canvases are not allowed, the game's own renderer draws it between two building jobs.
import { LostPlanet } from './look/planet.js';

export class LostRoad {
  /** `code`: the text of this very script. `main()`: the game's renderer, for the way without a worker. */
  constructor(code, { box, main, q = 1, dpr = 1.5, small = false }) { Object.assign(this, { code, box, main, q, dpr, small, w: null, el: null, here: null, on: false, t: 0 }); }
  get able() { return !this.sad && !!this.code && typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && !!HTMLCanvasElement.prototype.transferControlToOffscreen; }
  _px() { const k = Math.min(devicePixelRatio || 1, this.dpr); return { w: Math.max(2, Math.round(innerWidth * k)), h: Math.max(2, Math.round(innerHeight * k)), por: innerWidth < innerHeight * 0.85 }; }
  show({ char = 'crane', print = 'sunset' } = {}) {
    clearTimeout(this.bye); this.on = true; const o = { char, print, q: this.q, ...this._px() };
    if (!this.able) return this._plain(o);
    try {
      if (this.w) { this.w.postMessage({ cmd: 'size', ...this._px() }); this.w.postMessage({ cmd: 'go', char, print }); this.el.classList.toggle('on', this.first); return; }
      const el = (this.el = document.createElement('canvas')); el.className = 'ld3'; this.box.append(el); const c = el.transferControlToOffscreen(); this.first = false;
      this.url ||= URL.createObjectURL(new Blob([this.code], { type: 'text/javascript' })); const w = (this.w = new Worker(this.url));
      w.onmessage = ({ data }) => { if (data.first) { this.first = true; el.classList.toggle('on', this.on); } else if (data.sad) this._fail(data.sad, o); }; w.onerror = (e) => { e.preventDefault?.(); this._fail(e.message || 'worker', o); };
      w.postMessage({ cmd: 'open', canvas: c, ...o }, [c]);
    } catch (e) { this._fail(e, o); }
  }
  _fail(e, o) { if (this.sad) return; console.warn('loading scene', e); this.sad = true; this.drop(); if (this.on) this._plain(o); }
  _plain(o) { const r = this.main?.(); if (!r) return; try { this.here ||= new LostPlanet(r, o); this.job = this.here.build(); this.job.next(); this.plain = true; this.box.classList.add('plain'); this.pulse(); } catch (e) { console.warn('loading scene', e); this.here = null; this.plain = false; } }
  /** Without a worker: one more job and one more picture. The game calls this between its own jobs. */
  pulse() { if (!this.plain || !this.on || !this.here) return; try { this.job?.next(); const c = this.main().domElement; this.here.resize(c.width, c.height); this.here.frame((this.t += 0.033), 0.033); } catch (e) { console.warn('loading scene', e); this.plain = false; } }
  hide() {
    if (!this.on) return; this.on = false; this.el?.classList.remove('on'); if (this.here) { this.here.dispose(); this.here = null; this.plain = false; this.box.classList.remove('plain'); }
    // Asleep it costs memory only. A small phone gives that back to the race.
    clearTimeout(this.bye); this.bye = setTimeout(() => { if (this.small) this.drop(); else this.w?.postMessage({ cmd: 'rest' }); }, 500);
  }
  size() { if (this.w && this.on) this.w.postMessage({ cmd: 'size', ...this._px() }); }
  drop() { this.w?.terminate(); this.w = null; this.el?.remove(); this.el = null; this.first = false; }
}
