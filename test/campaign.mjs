// How hard is each story stage? Two made-up players drive every stage many times. node test/campaign.mjs [seeds] [ids]
// clumsy: the thumbs are 0.3 s late and shaky, half the chances to shoot and bump are missed. good: the best computer driver.
// Prints how often each gets the star that opens the next stage (pass), the second and third goal, and what was measured.
import { Track, LAYOUTS } from '../src/track.js';
import { Sim, DT } from '../src/sim.js';
import { aiThink } from '../src/ai.js';
import { STAGES, judge, stageRacers } from '../src/campaign.js';
import { tally, COUNTS } from '../src/story/cues.js';
import { rng, clamp } from '../src/core.js';

export const BOTS = {
  clumsy: { skill: 0.22, lag: 0.16, noise: 0.14, miss: 0.45, boost: 0.5, assist: 0.6 },
  good: { skill: 0.92, lag: 0, noise: 0, miss: 0, boost: 1, assist: 0.6 },
};
const tracks = {};
export function play(st, botName, seed, char = 'crane') {
  const B = BOTS[botName], tr = (tracks[st.track + st.mirror] ||= new Track(st.track, !!st.mirror)), R = rng(seed * 977 + 5);
  const defs = stageRacers(st, char, { assist: B.assist, autoGas: true });
  const density = st.id === 'w1' || (st.level <= 0.25 && !['w2', 'w3'].includes(st.id)) ? 0 : ['w2', 'w3'].includes(st.id) ? 1 : 2;
  const sim = new Sim({ track: tr, racers: defs, mode: st.mode, laps: st.laps, level: st.level, twist: st.twist, seed, density, first: !!st.first, slack: st.slack });
  const me = sim.r[sim.r.length - 1]; me.bot = true; me.skill = B.skill;
  // the driver decides as usual, the thumbs are late and sloppy: applied just before the cart moves
  const move = sim.move, q = []; let had = { ...me.in }, keep = { boost: true, shove: true, gift: true, ability: true }, was = {};
  sim.move = function (r, dt) {
    if (r !== me || r.finished) return move.call(this, r, dt);
    const real = { ...r.in };
    for (const k of ['shove', 'gift', 'ability', 'boost']) { if (real[k] && !was[k]) keep[k] = R() >= (k === 'boost' ? 1 - B.boost : B.miss); was[k] = !!real[k]; }
    q.push({ at: sim.t + B.lag, in: real, n: (R() * 2 - 1) * B.noise });
    let late = null; while (q.length && q[0].at <= sim.t) late = q.shift(); if (late) this.late = late;
    const L = this.late?.in || real, thumbs = { ...L, gas: real.gas, steer: clamp(L.steer + (this.late?.n || 0), -1, 1), boost: L.boost && keep.boost, shove: keep.shove ? L.shove : 0, gift: L.gift && keep.gift, ability: L.ability && keep.ability };
    Object.assign(r.in, thumbs); Object.assign(r.prev, had); move.call(this, r, dt); had = thumbs; Object.assign(r.in, real);
  };
  const S = { golds: 0, turbos: 0, gifts: 0, overcooked: 0, falls: 0, hits: 0, ...COUNTS }, cart = (i) => sim.r[i];
  let n = 0;
  while (sim.phase !== 'done' && !me.finished && !me.out && n++ < 120 * 420) {
    sim.step();
    for (const e of sim.events) {
      tally(S, e, { me, cart }); const mine = e.r === me; if (!mine) continue;
      if (e.type === 'driftgold') S.golds++; else if (e.type === 'turbo') S.turbos++; else if (e.type === 'fall') S.falls++; else if (e.type === 'hit') S.hits++; else if (e.type === 'use') S.gifts++; else if (e.type === 'driftfail' && e.over) S.overcooked++;
    }
    sim.events.length = 0;
  }
  const bosses = sim.r.filter((r, i) => defs[i]?.boss), duel = bosses.length ? { beat: !me.out && bosses.every((b) => b.place > me.place), masks: Math.max(...bosses.map((b) => 5 - b.masks)) } : {};
  const res = { place: me.place, total: sim.r.length, time: me.finished ? me.time : sim.t, best: me.best, coins: me.coins, rice: me.rice, ...S, ...duel, char, mode: st.mode, out: me.out };
  return { res, ...judge(st, res) };
}

if (process.argv[1]?.endsWith('campaign.mjs')) {
  const N = +process.argv[2] || 12, only = process.argv.slice(3);
  const med = (a) => { const s = a.filter((v) => v != null).sort((p, q) => p - q); return s.length ? +s[s.length >> 1].toFixed(1) : '-'; };
  for (const st of STAGES) {
    if (only.length && !only.includes(st.id)) continue;
    const out = [`${String(STAGES.indexOf(st) + 1).padStart(2)} ${st.id.padEnd(7)} ${st.track.padEnd(9)} ${st.mode.padEnd(9)}`];
    for (const bot of Object.keys(BOTS)) {
      const runs = Array.from({ length: N }, (_, i) => play(st, bot, 101 + i * 37)), rate = (f) => Math.round((100 * runs.filter(f).length) / N);
      const m = (k) => med(runs.map((r) => r.res[k]));
      out.push(`${bot}: pass ${rate((r) => r.passed)} g2 ${rate((r) => r.goals[1])} g3 ${rate((r) => r.goals[2])} 3star ${rate((r) => r.stars === 3)} | place ${m('place')} time ${m('time')} lap ${m('best')} golds ${m('golds')}` + (st.mode === 'coins' ? ` coins ${m('coins')}` : '') + (st.mode === 'conquer' ? ` rice ${m('rice')}` : '') + ` turbos ${m('turbos')} gifts ${m('gifts')} hits ${m('hits')} falls ${m('falls')} bumps ${m('bumps')} out ${m('ringouts')} conq ${m('conquered')}` + (st.boss ? ` masks ${m('masks')}` : ''));
    }
    console.log(out.join('\n     '));
  }
}
