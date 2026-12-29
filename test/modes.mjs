// Every mode on every layout, all carts driven by the computer. node test/modes.mjs [layout]
import { Track } from '../src/track.js'; import { Sim } from '../src/sim.js'; import { ROSTER, MODES } from '../src/roster.js';
const only = process.argv[2];
// How close it ended: coins lead, metres between the last two, or seconds between first and second.
const margin = (s, mode) => { const q = s.results(); if (mode === 'coins') return `lead ${q[0].coins - q[1].coins}, last has ${q.at(-1).coins}`; if (mode === 'knockout') return `final duel ${Math.abs(s.r[q[0].i].d - s.r[q[1].i].d).toFixed(0)} m`; return mode === 'confusion' ? `second +${(q[1].time - q[0].time).toFixed(1)}s` : ''; };
for (const l of ['eight', 'river', 'spine']) { if (only && only !== l) continue; const tr = new Track(l, false);
  for (const mode of ['trial', 'knockout', 'confusion', 'coins']) {
    const s = new Sim({ track: tr, mode, laps: mode === 'trial' ? 2 : 3, seed: 5, racers: ROSTER.slice(0, mode === 'trial' ? 1 : 6).map((c, i) => ({ char: c.id, kind: 'ai', skill: 0.4 + i * 0.1 })) }); const ev = {}; let n = 0, bad = false;
    while (s.phase !== 'done' && n++ < 120 * 400) { s.step(); for (const e of s.events) ev[e.type] = (ev[e.type] || 0) + 1; s.events.length = 0; if (s.r.some((r) => !Number.isFinite(r.d + r.x + r.h + r.v))) { bad = true; break; } }
    console.log(l, mode, 'phase', s.phase, 't', s.t.toFixed(0), bad ? 'NaN!' : '', 'order', s.results().map((q) => `${q.char?.id || q.char}:${q.time ? q.time.toFixed(0) : '-'}${q.out ? 'x' : ''}/${q.coins ?? ''}`).join(' '), 'falls', ev.fall || 0, 'hits', ev.hit || 0, 'rules', ev.rule || 0, margin(s, mode));
  } }
