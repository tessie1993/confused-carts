// Composer's helpers: note names, melody strings, chords, voice leading, ostinati, bass lines, taiko grids. No DOM, no audio.
// Everything ends up as plain score data (see contract.md). Time inside the helpers is in beats from the start of a phrase.
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const note = (s) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// Japanese scales next to the modes used for the harmony (semitones above the tonic).
export const SCALES = {
  yo: [0, 2, 5, 7, 9], minyo: [0, 3, 5, 7, 10], in: [0, 1, 5, 7, 8], miyako: [0, 1, 5, 7, 10], hira: [0, 2, 3, 7, 8], iwato: [0, 1, 5, 6, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10], penta: [0, 2, 4, 7, 9],
};
export const scaleFrom = (tonic, name) => { const t = mod(typeof tonic === 'string' ? note(tonic + '0') : tonic, 12); return SCALES[name].map((x) => (x + t) % 12); };
// Nearest scale step up or down from m, n steps away.
export const walk = (m, n, pcs) => { const d = n < 0 ? -1 : 1; let k = Math.abs(n); while (k > 0) { m += d; if (pcs.includes(mod(m, 12))) k--; } return m; };

// Playing range used by the scores for each instrument (midi) and how it is played. mono = one note at a time.
export const RANGE = {
  odaiko: [28, 45], nagado: [38, 57], shime: [58, 76], taiko_ens: [31, 52], atarigane: [72, 90], hyoshigi: [72, 92], cymbal: [48, 72], gong: [30, 50], kick: [30, 45], snare: [48, 62], hats: [60, 84], tom: [36, 57], impact: [24, 48], riser: [36, 72], sub: [24, 45],
  bass: [28, 52], koto: [43, 91], shamisen: [48, 84], biwa: [40, 76], shakuhachi: [60, 89], shinobue: [72, 98], erhu: [55, 86], reed: [55, 84], marimba: [48, 91], voice: [48, 79], strings_lo: [36, 67], strings_hi: [55, 93], strings_spic: [36, 88],
  horns: [41, 77], brass_lo: [28, 62], choir: [43, 81], choir_shout: [45, 72], bells: [60, 100], pad: [36, 88], synth_arp: [40, 90],
};
export const DRUMS = new Set(['odaiko', 'nagado', 'shime', 'taiko_ens', 'atarigane', 'hyoshigi', 'cymbal', 'gong', 'kick', 'snare', 'hats', 'tom', 'impact', 'riser', 'choir_shout']);
export const MONO = new Set(['shakuhachi', 'shinobue', 'erhu', 'reed', 'voice', 'bass', 'sub']);

// Melody string: "D5:1.5 A4:.5 r:1 'C5 D5:1! | ..." Length stays until changed. Marks after the length:
// ! accent, . short, _ slurred, ~ tremolo or roll, x muted, >F5 slide to F5. ' before a note = grace note just ahead of the next one.
// "|" must fall on a bar line, so a wrong count is an error and not a wrong rhythm.
export function mel(str, { v = 0.7, bar = 4, art = 'n' } = {}) {
  const out = []; let t = 0, len = 1, grace = [];
  for (const tok of str.trim().split(/\s+/)) {
    if (tok === '|') { if (Math.abs(t / bar - Math.round(t / bar)) > 1e-6) throw new Error('bar line at beat ' + t + ' in ' + str.slice(0, 60)); continue; }
    const m = /^(')?([A-G][#b]?\d|r)(?::(\d*\.?\d+))?([!._~x]*)(?:>([A-G][#b]?\d))?$/.exec(tok); if (!m) throw new Error('bad token ' + tok);
    if (m[1]) { grace.push(note(m[2])); continue; }
    if (m[3]) len = +m[3];
    if (m[2] !== 'r') {
      const beat = mod(t, bar), k = m[4], acc = beat === 0 ? 0.06 : beat === 2 ? 0.03 : beat % 1 === 0 ? 0 : -0.04;
      grace.forEach((g, i) => { const d = 0.125 * (grace.length - i); out.push({ t: t - d, len: 0.13, m: g, v: v * 0.72, a: 'lg' }); });
      out.push({ t, len, m: note(m[2]), v: v + acc + (k.includes('!') ? 0.13 : 0), a: m[5] ? 'sl' : k.includes('!') ? 'ac' : k.includes('.') ? 'st' : k.includes('_') ? 'lg' : k.includes('~') ? 'tr' : k.includes('x') ? 'mu' : art, to: m[5] ? note(m[5]) : undefined });
    }
    grace = []; t += len;
  }
  out.span = t; return out;
}
// Shape helpers on event lists.
const keep = (src, evs) => { evs.span = src.span; return evs; };
export const map = (evs, f) => keep(evs, evs.map((e, i) => ({ ...e, ...f(e, i) })));
export const tr = (evs, n) => map(evs, (e) => ({ m: e.m + n, to: e.to === undefined ? undefined : e.to + n }));
// Plectrum hands: a long note is struck, rings half a beat, then goes on in 16ths that push towards the next note, on the grid instead of a free tremolo.
export const picked = (evs, from = 1.5) => { const o = []; for (const e of evs) { if (e.len < from - 1e-6) { o.push({ ...e }); continue; } o.push({ ...e, len: 0.5, a: 'ac' }); const n = Math.round((e.len - 0.5) * 4); for (let i = 0; i < n; i++) o.push({ ...e, t: e.t + 0.5 + i / 4, len: 0.25, a: 'n', to: undefined, v: e.v * ([0.62, 0.5, 0.72, 0.54][i & 3] + 0.22 * i / Math.max(1, n - 1)) }); } o.span = evs.span; return o; };
export const louder = (evs, k) => map(evs, (e) => ({ v: e.v * k }));
export const cresc = (evs, a, b) => { const s = evs.span || 1; return map(evs, (e) => ({ v: e.v * (a + (b - a) * clamp(e.t / s, 0, 1)) })); };
export const short = (evs, k = 0.5) => map(evs, (e) => ({ len: e.len * k, a: e.a === 'n' ? 'st' : e.a }));
export const stretch = (evs, k) => { const o = map(evs, (e) => ({ t: e.t * k, len: e.len * k })); o.span = evs.span * k; return o; };
export const slice = (evs, a, b) => { const o = evs.filter((e) => e.t >= a - 0.4 && e.t < b - 1e-6 && (e.t >= a || e.len < 0.2)).map((e) => ({ ...e, t: e.t - a, len: Math.min(e.len, b - e.t) })); o.span = b - a; return o; };
export const cat = (...parts) => { const o = []; let t = 0; for (const p of parts) { for (const e of p) o.push({ ...e, t: e.t + t }); t += p.span; } o.span = t; return o; };
export const rest = (beats) => { const o = []; o.span = beats; return o; };
export const at = (beat, evs) => cat(rest(beat), evs);
// Second voice n scale steps away (thirds, sixths), snapped to the scale; a fixed chord list keeps it consonant.
export const harmony = (evs, prog, steps, pcs) => map(evs, (e) => {
  let m = walk(e.m, steps, pcs); const c = chordAt(prog, e.t);
  if ((e.len >= 0.75 || e.t % 1 === 0) && c && !c.pcs.includes(mod(m, 12))) { const d = steps < 0 ? -1 : 1; for (const k of [d, -d, 2 * d, -2 * d, 3 * d]) if (c.pcs.includes(mod(m + k, 12)) && Math.abs(m + k - e.m) > 2) { m += k; break; } }
  return { m, to: undefined, a: e.a === 'sl' ? 'n' : e.a };
});

// Chords: "Dm Bb/D Csus4,C5 Ebmaj7" one entry per bar, comma splits the bar evenly.
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7], '7sus4': [0, 5, 7, 10], add9: [0, 4, 7, 2], madd9: [0, 3, 7, 2], m9: [0, 3, 10, 2], dim: [0, 3, 6], aug: [0, 4, 8], b2: [0, 1, 7], lyd: [0, 4, 7, 6] };
export const chord = (s) => { const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s); if (!m || !QUAL[m[2]]) throw new Error('bad chord ' + s); const r = mod(note(m[1] + '1'), 12); return { name: s, root: r, bass: m[3] ? mod(note(m[3] + '1'), 12) : r, pcs: QUAL[m[2]].map((x) => (x + r) % 12) }; };
export function prog(str, bar = 4) {
  const o = []; let t = 0;
  for (const b of str.trim().split(/\s+/)) { if (b === '|') continue; const cs = b.split(','); for (const c of cs) { o.push({ t, len: bar / cs.length, ...chord(c) }); t += bar / cs.length; } }
  o.span = t; return o;
}
export const trProg = (p, n) => { const o = p.map((c) => ({ ...c, root: mod(c.root + n, 12), bass: mod(c.bass + n, 12), pcs: c.pcs.map((x) => mod(x + n, 12)) })); o.span = p.span; return o; };
export const stProg = (p, k) => { const o = p.map((c) => ({ ...c, t: c.t * k, len: c.len * k })); o.span = p.span * k; return o; };
export const part = (p, a, b) => { const o = p.filter((c) => c.t >= a && c.t < b).map((c) => ({ ...c, t: c.t - a })); o.span = b - a; return o; }; // chords from beat a to beat b
export const chordAt = (p, t) => { for (let i = p.length - 1; i >= 0; i--) if (t >= p[i].t - 1e-6) return p[i]; return p[0]; };

export const VL = { par: 0, steps: 0, sum: 0, where: [] }; // tally over every progression that was voiced, read by the test
// Voice leading by shortest path over all voicings: small steps, no parallel fifths or octaves, no crossing, open low end.
export function voices(p, { n = 4, lo = 48, hi = 72, center } = {}) {
  const mid = center ?? (lo + hi) / 2;
  const sets = p.map((c) => {
    const pool = []; for (let m = lo; m <= hi; m++) if (c.pcs.includes(mod(m, 12))) pool.push(m);
    const res = [], need = c.pcs.slice(1, 2).concat(c.pcs.length > 3 && n > 3 ? c.pcs[3] : []);
    const go = (i, cur) => {
      if (cur.length === n) { const s = new Set(cur.map((m) => mod(m, 12))); if (need.every((x) => s.has(x)) || n < 3) res.push(cur); return; }
      for (let j = i; j < pool.length; j++) {
        const m = pool[j], q = cur[cur.length - 1];
        if (q !== undefined) { const d = m - q; if (d > 12 || (q < 48 && d < 7) || (q < 55 && d < 3) || d < 2) continue; }
        go(j + 1, [...cur, m]);
      }
    };
    go(0, []); if (!res.length) throw new Error('no voicing for ' + c.name + ' in ' + lo + '-' + hi); return res;
  });
  const own = (v) => { const avg = v.reduce((a, b) => a + b, 0) / n; let c = Math.abs(avg - mid) * 0.5; const pcs = new Set(v.map((m) => mod(m, 12))); c += (n - pcs.size) * 1.2; return c; };
  const move = (a, b) => {
    let c = 0; for (let i = 0; i < n; i++) { const d = Math.abs(a[i] - b[i]); c += d <= 2 ? d * 0.6 : d <= 4 ? d : d * 2; }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const x = a[j] - a[i], y = b[j] - b[i]; if ((x % 12 === 7 && y % 12 === 7) || (x % 12 === 0 && y % 12 === 0)) if (a[i] !== b[i]) c += 14; }
    return c;
  };
  let cost = sets[0].map(own), back = [];
  for (let k = 1; k < sets.length; k++) {
    const nc = [], bk = [];
    for (const v of sets[k]) { let best = 1e9, bi = 0; for (let i = 0; i < sets[k - 1].length; i++) { const c = cost[i] + move(sets[k - 1][i], v); if (c < best) { best = c; bi = i; } } nc.push(best + own(v)); bk.push(bi); }
    cost = nc; back.push(bk);
  }
  let i = cost.indexOf(Math.min(...cost)); const out = [sets[sets.length - 1][i]];
  for (let k = back.length - 1; k >= 0; k--) { i = back[k][i]; out.unshift(sets[k][i]); }
  for (let k = 1; k < out.length; k++) for (let i = 0; i < n; i++) { VL.steps++; VL.sum += Math.abs(out[k][i] - out[k - 1][i]); for (let j = i + 1; j < n; j++) { const x = out[k - 1][j] - out[k - 1][i], y = out[k][j] - out[k][i]; if (out[k][i] !== out[k - 1][i] && x % 12 === y % 12 && (y % 12 === 7 || y % 12 === 0)) { VL.par++; VL.where.push(p[k - 1].name + '-' + p[k].name); } } }
  return p.map((c, k) => ({ t: c.t, len: c.len, name: c.name, pcs: c.pcs, v: out[k] }));
}
// Held chords. Equal notes in neighbouring chords are tied, up to max beats. pick = which voices.
export function hold(vc, { v = 0.5, art = 'lg', max = 8, pick, swell = 0 } = {}) {
  const o = [], open = {}; const span = vc.length ? vc[vc.length - 1].t + vc[vc.length - 1].len : 0;
  for (const c of vc) for (const i of pick || c.v.keys()) {
    const m = c.v[i], p = open[m]; if (m === undefined) continue;
    if (p && Math.abs(p.t + p.len - c.t) < 1e-6 && p.len + c.len <= max) { p.len += c.len; continue; }
    const e = { t: c.t, len: c.len, m, v: v * (1 - swell / 2 + swell * (c.t / span)) + (i === c.v.length - 1 ? 0.04 : 0), a: art }; o.push(e); open[m] = e;
  }
  o.span = span; return o;
}
// Moving figure over voiced chords. pats: one string per bar, used in turn: digits = voice (0 low), + octave up, - octave down, '.' rest,
// '_' longer, ! accent. "n" / "p" = scale neighbour above / below the voice before it.
export function figure(vc, pats, { step = 0.5, v = 0.5, art = 'st', gate = 0.9, pcs, bar = 4 } = {}) {
  const span = vc[vc.length - 1].t + vc[vc.length - 1].len, o = []; pats = [].concat(pats).map((p) => p.trim().split(/\s+/));
  let idx = '0', was = null;
  for (let b = 0, last = 60; b * bar < span - 1e-6; b++) {
    const p = pats[b % pats.length];
    for (let s = 0; s * step < bar - 1e-6; s++) {
      const t = b * bar + s * step; if (t >= span) break; const c = chordAt(vc, t); let k = p[s % p.length]; if (k === '.') continue;
      if (k[0] === '_') { if (o.length && c === was) { o[o.length - 1].len += step; continue; } k = idx; } // held into a new chord: move with it
      was = c; if (/^\d/.test(k)) idx = k[0];
      let m; if (k[0] === 'n' || k[0] === 'p') m = walk(last, k[0] === 'n' ? 1 : -1, pcs || c.pcs); else { const i = +k[0]; m = c.v[i % c.v.length] + 12 * Math.floor(i / c.v.length) + (k.includes('+') ? 12 : 0) - (k.includes('-') ? 12 : 0); last = m; }
      const beat = s * step; o.push({ t, len: Math.max(step * 0.5, Math.min(step * gate, c.t + c.len - t)), m, v: v + (k.includes('!') ? 0.16 : beat === 0 ? 0.08 : beat % 1 === 0 ? 0.03 : -0.04), a: k.includes('!') ? 'ac' : art });
    }
  }
  o.span = span; return o;
}
// Bass line. Tokens per step: R root, 5 fifth, O octave, 3 third, a = step into the next chord's bass, '.' rest, '_' hold.
export function bassline(p, pats, { step = 0.5, v = 0.7, lo = 31, art = 'n', gate = 0.92, pcs, bar = 4 } = {}) {
  const o = []; pats = [].concat(pats).map((x) => x.trim().split(/\s+/)); const low = (pc) => { let m = lo; while (mod(m, 12) !== pc) m++; return m; }; let was = null;
  for (let b = 0; b * bar < p.span - 1e-6; b++) {
    const q = pats[b % pats.length];
    for (let s = 0; s * step < bar - 1e-6; s++) {
      const t = b * bar + s * step, c = chordAt(p, t), r = low(c.bass); let k = q[s % q.length]; if (k === '.') continue;
      if (k[0] === '_') { if (o.length && c === was) { o[o.length - 1].len += step; continue; } k = 'R'; }
      was = c;
      let m = r; if (k[0] === '5') m = low((c.root + 7) % 12) > r ? low((c.root + 7) % 12) : low((c.root + 7) % 12) + 12; else if (k[0] === 'O') m = r + 12; else if (k[0] === '3') m = low(c.pcs[1]) + (low(c.pcs[1]) < r ? 12 : 0);
      else if (k[0] === 'a') { const nx = chordAt(p, (t + bar - mod(t, bar)) % p.span), to = low(nx.bass); m = to > r ? walk(to, -1, pcs || c.pcs) : to < r ? walk(to, 1, pcs || c.pcs) : (pcs ? walk(to, -1, pcs) : r + 7); if (m < lo) m += 12; } if (m > lo + 20) m -= 12;
      o.push({ t, len: step * gate, m, v: v + (k.includes('!') ? 0.14 : s === 0 ? 0.08 : (s * step) % 1 ? -0.05 : 0), a: k.includes('!') ? 'ac' : art });
    }
  }
  o.span = p.span; return o;
}
// Drum grid: 16 characters a bar ("|" between bars is only for the eye). X strong, x normal, o soft, , ghost, . rest, = roll that lasts over the following "-".
const HIT = { X: 0.95, x: 0.75, o: 0.55, ',': 0.32 };
export function grid(str, midi, { step = 0.25, v = 1, len = 0.45, hi } = {}) {
  const s = str.replace(/[|\s]/g, ''), o = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i]; if (c === '.' || c === '-') continue; if (c === '=') { let n = 1; while (s[i + n] === '-') n++; o.push({ t: i * step, len: n * step, m: midi, v: 0.6 * v, a: 'tr' }); continue; }
    if (!HIT[c]) throw new Error('bad drum char ' + c);
    const ghost = HIT[c] < 0.6, w = 1 + 0.05 * Math.sin(i * 12.9898 + midi); // players are never even
    o.push({ t: i * step, len, m: hi && ghost ? hi : midi, v: HIT[c] * v * w, a: c === 'X' ? 'ac' : c === ',' ? 'mu' : 'n' });
  }
  o.span = s.length * step; return o;
}
export const rep = (s, n) => Array(n).fill(s).join('');
export const run = (from, n, step, pcs, { v = 0.6, a = 'lg', up = 0.02 } = {}) => { const o = []; let m = note(from); for (let i = 0; i < Math.abs(n); i++) { o.push({ t: i * step, len: step, m, v: v + i * up, a }); m = walk(m, n > 0 ? 1 : -1, pcs); } o.span = Math.abs(n) * step; return o; };
export const hit = (m, len, v, a = 'n', to) => { const e = [{ t: 0, len, m: typeof m === 'string' ? note(m) : m, v, a, to: to === undefined ? undefined : typeof to === 'string' ? note(to) : to }]; e.span = len; return e; };

// A piece under construction: name sections, add phrases by bar, get plain data out.
export class Piece {
  constructor({ id, bpm, key, form, loop, tail = 3, swing = 0, swingUnit }) {
    Object.assign(this, { id, bpm, key, tail, swing, swingUnit }); this.form = form.map(([name, bars, energy, db]) => ({ name, bars, energy, ...(db && { db }) })); this.bars = form.reduce((a, f) => a + f[1], 0); this.loop = loop || [0, this.bars]; this.p = []; this.start = {};
    let b = 0; for (const f of this.form) { if (this.start[f.name] === undefined) this.start[f.name] = b; b += f.bars; }
  }
  part(inst, layer, gain = 1, pan = 0) { const p = { inst, layer, gain, pan, ev: [] }; this.p.push(p); const add = (bar, ...evs) => { for (const l of evs) for (const e of l) p.ev.push({ ...e, t: e.t + bar * 4 }); return add; }; return add; }
  // Silence: everything stops at `from` and nothing starts before `to` (in bars, fractions allowed), except the instruments in `but`.
  cut(from, to, but = []) { for (const p of this.p) if (!but.includes(p.inst)) { p.ev = p.ev.filter((e) => e.t < from * 4 - 1e-6 || e.t >= to * 4 - 0.4); for (const e of p.ev) if (e.t < from * 4) e.len = Math.min(e.len, from * 4 - e.t); } }
  done() {
    const r3 = (x) => Math.round(x * 1000) / 1000;
    const parts = this.p.filter((p) => p.ev.length).map((p) => {
      const mono = MONO.has(p.inst), R = RANGE[p.inst]; p.ev.sort((a, b) => a.t - b.t || a.m - b.m);
      const seen = new Map(), ev = [];
      for (const e of p.ev) { if (e.t < 0) { e.len += e.t; e.t = 0; if (e.len < 0.05) continue; } const k = r3(e.t) + ':' + (mono ? '' : e.m), old = seen.get(k); if (old) { if (e.v > old.v) Object.assign(old, e); continue; } seen.set(k, e); ev.push(e); }
      if (mono) for (let i = 0; i < ev.length - 1; i++) ev[i].len = Math.min(ev[i].len, ev[i + 1].t - ev[i].t);
      else { const last = new Map(); for (const e of ev) { const q = last.get(e.m); if (q && q.t + q.len > e.t) q.len = e.t - q.t; last.set(e.m, e); } }
      return { inst: p.inst, layer: p.layer, gain: p.gain, pan: p.pan, notes: ev.filter((e) => e.len > 0.02).map((e) => {
        if (e.m < R[0] || e.m > R[1]) throw new Error(this.id + ' ' + p.inst + ' out of range: ' + e.m + ' in bar ' + (e.t / 4).toFixed(2));
        const bar = Math.floor(e.t / 4 + 1e-6), n = [bar, r3(e.t - bar * 4), r3(e.len), e.m, clamp(Math.round(e.v * 25) / 25, 0.08, 1), e.a]; if (e.to !== undefined && e.a === 'sl') n.push(e.to); return n;
      }) };
    });
    return { id: this.id, bpm: this.bpm, swing: this.swing, ...(this.swingUnit && { swingUnit: this.swingUnit }), key: this.key, form: this.form, loop: this.loop, tail: this.tail, parts };
  }
}
