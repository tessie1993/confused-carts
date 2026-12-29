// Every event the race can raise must have a sound, or be on the silent list. node test/audio-events.mjs
import fs from 'fs';
import { EV, SILENT, ROAD_MUSIC, MODE_MUSIC, BOSS_MUSIC, SCREEN_MUSIC, raceMusic } from '../src/audio.js';
import { CUPS } from '../src/roads/index.js';
import { SCORES } from '../src/music/scores.js';
import { MODES } from '../src/roster.js';

const found = new Set();
for (const f of fs.readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.js') && f !== 'net.js' && f !== 'net-room.js' && f !== 'audio.js' && f !== 'roadcues.js')) { // net.js sends messages of its own, not race events
  const src = fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  for (let i = src.indexOf('emit('); i >= 0; i = src.indexOf('emit(', i + 5)) {
    // the first argument only: it may be a chain of conditions, so skip the strings being compared against
    let j = i + 5, depth = 0;
    for (; j < src.length; j++) { const c = src[j]; if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') { if (!depth) break; depth--; } else if (c === ',' && !depth) break; }
    for (const m of src.slice(i + 5, j).matchAll(/(===\s*)?'(\w+)'/g)) if (!m[1]) found.add(m[2]);
  }
}
const missing = [...found].filter((n) => !EV[n] && !SILENT.has(n) && n !== 'coin').sort();
if (found.size < 40) { console.log('FAIL: only found', found.size, 'events; the scan is broken'); process.exit(1); }
if (missing.length) { console.log('FAIL: no sound for', missing.join(', ')); process.exit(1); }
console.log('ok', found.size, 'events,', Object.keys(EV).length, 'mapped');

// Music: every road of every cup has its own entry, neighbours differ, and every name is a piece that exists.
const bad = [], cups = CUPS.map((c) => c.roads);
const planned = { seasons: ['glass', 'monkey', 'maple', 'petals'] }; // joined later than the table
for (const [id, roads] of Object.entries(planned)) if (!CUPS.some((c) => c.id === id)) cups.push(roads);
for (const roads of cups) roads.forEach((r, i) => { if (!ROAD_MUSIC[r]) bad.push('no music for ' + r); else if (i && ROAD_MUSIC[r] === ROAD_MUSIC[roads[i - 1]]) bad.push(r + ' repeats its neighbour'); });
if (Object.keys(ROAD_MUSIC).length !== 23) bad.push('the table has ' + Object.keys(ROAD_MUSIC).length + ' roads, not 23');
for (const id of [...Object.values(ROAD_MUSIC), ...Object.values(MODE_MUSIC), BOSS_MUSIC, ...Object.values(SCREEN_MUSIC)]) if (!SCORES[id]) bad.push('no piece called ' + id);
for (const mode of Object.keys(MODES)) for (const track of Object.keys(ROAD_MUSIC)) if (!SCORES[raceMusic({ track, mode })]) bad.push(mode + ' on ' + track + ' has no piece');
if (bad.length) { console.log('FAIL:', bad.join('; ')); process.exit(1); }
console.log('ok music table:', Object.keys(ROAD_MUSIC).length, 'roads,', Object.keys(MODES).length, 'modes');

// Every sound an event asks for can be built: finite, audible, and the warnings last as long as what they warn of.
import { GameAudio } from '../src/audio.js';
import { BOSSES } from '../src/boss.js';
import { RING } from '../src/ring.js';
import { RoadCues } from '../src/roadcues.js';
import { gust, tide, train } from '../src/roadkit.js';
import { Track } from '../src/track.js';
import { readFileSync } from 'node:fs';
globalThis.AudioBuffer ||= class { constructor(o) { this.length = o.length; this.sampleRate = o.sampleRate; this.duration = o.length / o.sampleRate; this.d = new Float32Array(o.length); } copyToChannel(a) { this.d.set(a); } };
const names = new Set(), want = (list) => { for (const [n] of list || []) names.add(n); };
const probes = [{ n: 1, kind: 'x', e: 0 }, { kind: 'namazu', chain: 0, horn: 'bell', gift: 'gong', e: 1 }, { kind: 'tengu', from: -1, why: 'cut', n: 3, perfect: true, v: -10 }, { kind: 'daruma', from: 1, flood: 1, over: true, r: { char: { id: 'cat' } } }];
for (const k in EV) { if (typeof EV[k] !== 'function') { want(EV[k]); continue; } for (const e of probes) for (const me of [true, false]) want(EV[k]({ r: { char: { id: 'crane' } }, ...e }, me)); }
for (const id of ['crane', 'fox', 'koi', 'dragon', 'beetle', 'tanuki', 'daruma', 'kappa', 'cat', 'rabbit', 'kasa', 'tengu']) want(EV.ability({ r: { char: { id } } }));
for (const kind of ['roll', 'gust', 'squall', 'swing', 'flatten', 'zap', 'rebound', 'parcel']) want(EV.hit({ kind }));
const ga = new GameAudio({ offline: true }), broken = []; let bytes = 0;
for (const n of names) { const b = ga.make(n.replace(/^(land|bump|turbo|boing)$/, '$1')); if (!b) { broken.push(n + ' missing'); continue; } let pk = 0; for (const x of b.d) pk = Math.max(pk, Math.abs(x)); if (!(pk > 0.02 && pk <= 1)) broken.push(n + ' peak ' + pk); bytes += b.length * 4; }
const dur = (n) => ga.make(n)?.duration || 0;
for (const [n, warn] of [['boss_daruma', BOSSES.daruma.warn], ['boss_namazu', BOSSES.namazu.warn], ['boss_tengu', BOSSES.tengu.warn], ['rope', 0.65], ['charge', 0.65], ['flyback', 0.7], ['ringcrack', RING.warn - 0.05]]) if (dur(n) < warn) broken.push(n + ' is shorter than its warning');
const own = ['ability', 'offer', 'cloud', 'charge', 'rope', 'pound', 'fan', 'getup', 'bounceback', 'flyback'];
if (broken.length) { console.log('FAIL:', broken.join('; ')); process.exit(1); }
console.log('ok', names.size, 'sounds build,', (bytes / 1e6).toFixed(1), 'MB');

// Road tricks: on every road that has one, a cart driving at it hears it coming, at least 0.6 s ahead.
import { ROADS } from '../src/roads/index.js';
const lead = {}, fail = [];
for (const id of Object.keys(ROADS)) {
  const track = new Track(id); if (!track.feats?.length) continue;
  for (const z of track.feats) {
    if (z.lane) continue;
    const v = 70, sim = { track, t: 0, L: track.length, phase: 'race' }, r = { d: z.s0 - 150, v, x: 0 }, cues = new RoadCues(), type = z.type;
    let heard = null; const P = z.period || 13;
    for (let i = 0; i < 2400 && heard === null; i++) { // until it speaks of this kind
      sim.t = i / 120; r.d = z.s0 - 150 + v * sim.t; if (r.d > z.s1) break;
      for (const e of cues.tick(sim, r)) if (e.type === 'cue_' + type) heard = (z.s0 - r.d) / v;
    }
    if (['ice', 'dark', 'low', 'current', 'cannon'].includes(type)) { if (heard === null || heard < 0.6) fail.push(id + ' ' + type + ' ' + heard); else lead[type] = Math.min(lead[type] ?? 9, heard); }
  }
  // gusts, tides and trains come by the clock: listen for a while standing in them
  for (const z of track.feats) {
    if (z.lane || !['wind', 'tide', 'train'].includes(z.type)) continue;
    const sim = { track, t: 0, L: track.length, phase: 'race' }, r = { d: z.s0 + 20, v: 0, x: z.x || 0 }, cues = new RoadCues(), said = [], starts = []; let was = 0;
    for (let i = 0; i < 120 * 40; i++) {
      sim.t = i / 120; for (const e of cues.tick(sim, r)) if (e.type === 'cue_' + z.type) said.push(sim.t);
      const on = z.type === 'wind' ? (gust(z, sim.t).k > 0.5 ? 1 : 0) : z.type === 'tide' ? (tide(z, sim.t) > 0.5 ? 1 : 0) : train(z, sim.t, track.length).on ? 1 : 0;
      if (on && !was && i) starts.push(sim.t); was = on;
    }
    for (const at of starts.filter((s) => s > 3)) { const c = said.filter((s) => s <= at).pop(), d = c === undefined ? -1 : at - c; if (d < 0.6 || d > 5) fail.push(id + ' ' + z.type + ' warned ' + d.toFixed(2) + ' s ahead'); else lead[z.type] = Math.min(lead[z.type] ?? 9, d); }
  }
}
if (fail.length) { console.log('FAIL:', [...new Set(fail)].slice(0, 12).join('; ')); process.exit(1); }
console.log('ok road warnings, shortest lead in s:', Object.entries(lead).map(([k, v]) => k + ' ' + v.toFixed(2)).join(', '));
