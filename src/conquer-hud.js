// The race display of Confuse and Conquer: your queue, the banner when you work for somebody,
// in the mode the rice of everybody and the time, and the few words that go with each event.
import { isMode, followers, MARKS, TERM, TIME, DOUBLE } from './conquer.js';

const CSS = `
.cq{position:absolute;inset:0;pointer-events:none;font-size:13px;font-size:calc(13*var(--u))}
.cq .crest{display:block;width:100%;height:100%}
.cq-top{position:absolute;left:50%;top:calc(var(--st, 0px) + 4px);translate:-50% 0;display:flex;flex-direction:column;align-items:center;gap:.35em}
.cq-rice{display:none;align-items:flex-start;gap:.3em}
.cq-rice.on{display:flex}
.cq-chip{position:relative;width:2.2em;text-align:center;transition:translate .25s}
.cq-chip i.f{display:block;width:2.2em;height:2.2em;border-radius:50%}
.cq-chip b{display:block;font-size:1.05em;line-height:1.1;color:#fffaf0;text-shadow:0 0 3px #1d1430,0 2px 0 #1d1430,1px 0 0 #1d1430,-1px 0 0 #1d1430}
.cq-chip.me i.f{outline:.2em solid #ffc21f}
.cq-chip.me b{color:#ffc94f;font-size:1.35em}
.cq-chip.lead::before{content:'米';position:absolute;left:-.35em;top:-.25em;z-index:1;background:#e23a26;color:#fff;border:2px solid #1d1430;border-radius:50%;width:1.3em;height:1.3em;line-height:1.3em;font-size:.8em}
.cq-chip s{position:absolute;right:-.3em;top:1.25em;width:1.15em;height:1.15em;text-decoration:none;border:2px solid #e23a26;border-radius:50%;background:#fff3cf;overflow:hidden}
.cq-time{min-width:2.4em;font-size:1.7em;line-height:1.3;color:#fffaf0;text-align:center;background:#1d1430;border:2px solid #fffaf0;border-radius:.5em;margin-left:.3em}
.cq-time.hot{background:#e23a26;animation:cq-beat .5s infinite alternate}
.cq-queue{display:none;align-items:flex-end}
.cq-queue.on{display:flex}
.cq-duck{position:relative;width:2.1em;height:2.1em;margin-left:.15em;animation:cq-waddle .45s infinite alternate}
.cq-duck:first-child{width:2.8em;height:2.8em;margin-right:.3em;animation:none}
.cq-duck:nth-child(odd){animation-delay:.22s}
.cq-duck u{position:absolute;left:0;bottom:-.3em;height:.22em;background:#ffc21f;border:1px solid #1d1430;text-decoration:none}
.cq-duck em{position:absolute;right:-.35em;top:-.5em;width:1.15em;height:1.15em;border:2px solid #e23a26;border-radius:2px;background:#fff3cf;overflow:hidden;rotate:8deg}
.cq-work{position:absolute;left:50%;bottom:23%;translate:-50% 0;display:none;align-items:center;gap:.6em;white-space:nowrap;background:#fff3cf;color:#1d1430;border:3px solid #e23a26;border-radius:.6em;padding:.35em .8em;font-size:1.15em;line-height:1.15;box-shadow:0 3px 0 #1d1430}
.cq-work.on{display:flex;animation:cq-in .35s}
.cq-work .p{width:2.2em;height:2.2em;flex:none}
.cq-work small{display:block;font-size:.9em;opacity:.8}
.hud:has(.h-card.on) .cq-top{top:calc(var(--st, 0px) + 62 * var(--u))}
.por .hud .cq-work{bottom:calc(var(--py, 370px) + 58 * var(--u))}
.por .hud .cq .cq-top{top:calc(var(--st, 0px) + 96 * var(--u))}
.hud.cq-mode .h-or,.hud.cq-mode .h-map{display:none}
.por .hud.cq-mode .h-gap,.por .hud.cq-mode:has(.h-card.on) .h-gap{top:calc(var(--st, 0px) + 188 * var(--u))}
.por .hud.cq-mode .h-coach{top:calc(var(--st, 0px) + 236 * var(--u))}
.por .hud.cq-mode .h-voice{top:calc(var(--st, 0px) + 260 * var(--u))}
.hud.cq-mode .h-route{top:calc(var(--st, 0px) + 100 * var(--u))}
.por .hud.cq-mode .h-route{top:calc(var(--st, 0px) + 300 * var(--u))}
.hud.cq-mode .toasts,.hud.cq-mode ~ .toasts{margin-top:2em}
.por .hud.cq-mode ~ .toasts{margin-top:6em}
@keyframes cq-waddle{from{rotate:-9deg;translate:0 0}to{rotate:9deg;translate:0 -.2em}}
@keyframes cq-beat{to{scale:1.14}}
@keyframes cq-in{from{scale:1.6;opacity:0}}
@media (prefers-reduced-motion:reduce){.cq *{animation:none!important}}
`;
const el = (cls, parent) => { const e = document.createElement('div'); e.className = cls; parent?.appendChild(e); return e; };

export class ConquerHud {
  constructor(game) {
    this.game = game; const ui = game.ui, hud = ui.hudEl; if (!hud) return;
    if (!document.getElementById('cq-css')) { const s = document.createElement('style'); s.id = 'cq-css'; s.textContent = CSS; document.head.appendChild(s); }
    this.hud = hud; this.root = el('cq', hud); const top = el('cq-top', this.root);
    this.rice = el('cq-rice', top); this.queue = el('cq-queue', top); this.work = el('cq-work', this.root);
    this.face = (r) => ui.face?.(r.char.id) || ''; this.last = {};
    if (isMode(game.sim)) {
      hud.classList.add('cq-mode'); this.rice.classList.add('on');
      this.chips = game.sim.r.map((r) => { const c = el('cq-chip', this.rice); c.innerHTML = `<i class="f">${this.face(r)}</i><b>0</b><s hidden></s>`; c.r = r; return c; });
      this.clock = el('cq-time', this.rice);
    }
  }
  set(key, v, fn) { if (this.last[key] !== v) { this.last[key] = v; fn(v); } }
  frame() {
    if (!this.root) return; const { sim, me } = this.game, mode = isMode(sim);
    if (mode) {
      const order = [...sim.r].sort((a, b) => b.rice - a.rice || a.i - b.i);
      for (const c of this.chips) {
        const r = c.r, k = order.indexOf(r), boss = r.boss >= 0 ? sim.r[r.boss] : null;
        this.set('c' + r.i, `${k}|${r.rice}|${r.boss}|${r.rice > 0 && k === 0}`, () => {
          c.style.order = k; c.className = 'cq-chip' + (r === me ? ' me' : '') + (k === 0 && r.rice > 0 ? ' lead' : ''); c.children[1].textContent = r.rice;
          const s = c.children[2]; s.hidden = !boss; if (boss) s.innerHTML = this.face(boss);
        });
      }
      const left = Math.max(0, Math.ceil(TIME - Math.max(0, sim.t)));
      this.set('left', left, () => { this.clock.textContent = left; this.clock.className = 'cq-time' + (left <= DOUBLE ? ' hot' : ''); this.clock.style.order = 9; });
    }
    const q = me.gang ? followers(sim, me.i) : [];
    this.set('q', q.map((r) => r.i).join(), () => {
      this.queue.classList.toggle('on', q.length > 0);
      this.queue.innerHTML = q.length ? [me, ...q].map((r, i) => `<div class="cq-duck">${this.face(r)}${i ? `<em>${this.face(me)}</em>${mode ? '' : '<u></u>'}` : ''}</div>`).join('') : '';
    });
    if (!mode && q.length) q.forEach((r, i) => { const u = this.queue.children[i + 1]?.querySelector('u'); if (u) u.style.width = `${Math.round((Math.max(0, r.bossT) / TERM) * 20) * 5}%`; });
    // I work for somebody
    const boss = me.boss >= 0 && !me.finished ? sim.r[me.boss] : null;
    this.set('boss', boss ? boss.i : -1, () => {
      this.work.classList.toggle('on', !!boss); if (!boss) return;
      this.work.innerHTML = `<span class="p">${this.face(boss)}</span><span><span class="D">You work for ${boss.name.replace(/[<>&]/g, '')} now</span><small>Bump anyone to quit</small></span>`;
    });
  }
  event(e, mine) {
    if (!this.root) return; const g = this.game, { sim, me } = g, ui = g.ui, by = typeof e.by === 'number' ? sim.r[e.by] : e.by, gave = by === me;
    switch (e.type) {
      case 'muddle':
        if (gave && !mine) g.word(e.n >= MARKS ? 'Conquered!' : e.n > 1 ? 'Very muddled!' : 'Muddled!', e.n > 1 ? 'gold' : 'pink');
        else if (mine) g.word(e.n > 1 ? 'Which way?!' : 'Huh?', 'bad');
        break;
      case 'conquered':
        if (mine) { ui.toast('Conquered!', { kind: 'bad', pri: 2, who: by?.char.id }); g.buzz(0.6, 200, 2); }
        else if (gave) { ui.toast(e.r.name + ' joins you!', { kind: 'gold', pri: 2, who: e.r.char.id }); g.kick(0.3); g.buzz(0.5, 90, 2); if (e.rice) g.word('+' + e.rice + ' rice', 'gold'); }
        break;
      case 'freed':
        if (mine) ui.toast('Yourself again!', { kind: 'gold', pri: 2, who: me.char.id });
        else if (gave && e.why !== 'stolen') g.word(e.r.name + ' woke up', '');
        break;
      case 'grandmuddle': ui.toast('GRAND MUDDLE!', { kind: 'big', who: e.r.char.id }); g.kick(0.6); break;
      case 'ricedouble': ui.toast('Double rice!', { kind: 'big' }); g.stage.finalLap = true; g.music('final'); break;
    }
  }
  dispose() { this.root?.remove(); this.hud?.classList.remove('cq-mode'); this.root = null; }
}
