// Prizes: what a race can win you, and the counting behind it. The first six drivers, all roads, skies and modes stay open;
// six more drivers are earned here, each by either of two ways.
// Nothing is random or for sale. A prize is a goal; the goal reads counters that the race fills in (see Tally).
import { ROSTER, BUMPERS, PAINTS, HORNS, MODES } from './roster.js';
import { LAYOUTS } from './track.js';
import { CUPS } from './roads/index.js';

export const ROADS = Object.keys(LAYOUTS).filter((t) => t !== 'ring');
const OPEN_MODES = Object.keys(MODES).filter((m) => !MODES[m].soon);
/** The drivers that have to be earned. One is in the game once the roster has it. */
export const SECRETS = ['daruma', 'kappa', 'cat', 'rabbit', 'kasa', 'tengu'];
export const FREE = { bumper: 'rubber', paint: 'own', horn: 'bell' };
const DRIVERS = ['crane', 'fox', 'koi', 'dragon', 'beetle', 'tanuki', ...SECRETS];

/* ---------- counters ---------- */
// Added up over all races.
const SUM = ['races', 'wins', 'podiums', 'lasts', 'clean', 'photo', 'mirrored', 'bumps', 'bumpsIn', 'chains', 'pinballs', 'ringouts', 'clashes', 'parries', 'hits', 'hitsIn', 'golds', 'tricks', 'slings', 'rockets', 'nears', 'honks', 'gifts', 'skills', 'falls', 'swallowed', 'parcels', 'lastSecond', 'bangs', 'forks', 'conquers', 'grand', 'frees', 'coins', 'won_storm',
  ...Object.keys(MODES).flatMap((m) => ['ran_' + m, 'won_' + m]), ...ROADS.map((t) => 'road_' + t), ...DRIVERS.map((c) => 'win_' + c), ...SECRETS.map((c) => 'beat_' + c)];
// Only the best one is kept.
const TOP = ['bestBumpChain', 'bestGolds', 'bestWinRow'];
export const STAT_KEYS = [...SUM, ...TOP, 'winRow'];
const MAX = 1e7;
const int = (v) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(MAX, Math.floor(v)) : 0);
/** Only known counters with sane values survive. */
export function cleanStats(v) { const out = {}; if (v && typeof v === 'object') for (const k of STAT_KEYS) { const n = Object.hasOwn(v, k) ? int(v[k]) : 0; if (n) out[k] = n; } return out; }
/** Adds one race to the counters, in place. */
export function addStats(S, rec = {}) {
  for (const k of SUM) if (int(rec[k])) S[k] = Math.min(MAX, (S[k] || 0) + int(rec[k]));
  for (const k of TOP) if (int(rec[k]) > (S[k] || 0)) S[k] = int(rec[k]);
  if (rec.races && !rec.ran_trial) { if (rec.wins) { S.winRow = (S.winRow || 0) + 1; if (S.winRow > (S.bestWinRow || 0)) S.bestWinRow = S.winRow; } else delete S.winRow; }
  return S;
}
// An older save only remembers how many races were run and its best results: enough to hand over what was plainly earned.
export function statsFromSave(d) {
  const S = {}, races = int(d?.races); if (races) S.races = races;
  for (const [key, list] of Object.entries(d?.boards2 || {})) {
    const [mode, road, mirror] = key.split('|'); if (!Array.isArray(list) || !list.length || !Object.hasOwn(MODES, mode)) continue; S['ran_' + mode] = 1; if (ROADS.includes(road)) S['road_' + road] = 1; if (mirror === '1') S.mirrored = 1;
    if (mode !== 'trial') for (const e of list) if (e?.place === 1) { S.wins = (S.wins || 0) + 1; S.podiums = S.wins; S['won_' + mode] = (S['won_' + mode] || 0) + 1; if (DRIVERS.includes(e.char)) S['win_' + e.char] = (S['win_' + e.char] || 0) + 1; }
  }
  return S;
}

/* ---------- the prizes ---------- */
const n = (k) => (s) => s[k] || 0;
const count = (keys) => (s) => keys.reduce((a, k) => a + (s[k] ? 1 : 0), 0);
const P = (kind, id, name, how, stat, need = 1, extra = {}) => ({ kind, id, key: kind + ':' + id, name, how, stat, need, test: (s) => stat(s || {}) >= need, ...extra });
// A driver has two ways in; either wins. way = [counter, steps].
const D = (id, name, how, ...ways) => P('driver', id, name, how, ways[0][0], ways[0][1], { ways, test: (s) => ways.some(([stat, need]) => stat(s || {}) >= need) });
const roads = count(ROADS.map((t) => 'road_' + t));
const cupsDone = (s) => CUPS.filter((c) => c.roads.every((t) => s['road_' + t])).length;
const B = (id, how, stat, need) => P('bumper', id, BUMPERS[id].name, how, stat, need);
const C = (id, how, stat, need) => P('paint', id, PAINTS[id].name, how, stat, need);
const H = (id, how, stat, need) => P('horn', id, HORNS[id].name, how, stat, need);
const T = (id, name, how, stat, need, extra) => P('title', 'p_' + id, name, how, stat, need, extra);
const M = (id, jp, name, how, stat, need, extra) => P('stamp', id, name, how, stat, need, { jp, ...extra });

export const PRIZES = [
  C('sakura', 'Finish your first race', n('races'), 1),
  C('indigo', 'Run 3 races', n('races'), 3),
  C('pine', 'Race on 3 different roads', roads, 3),
  C('snow', 'Finish in the top 3, 15 times', n('podiums'), 15),
  C('ink', 'Finish a race without a scratch', n('clean'), 1),
  C('wave', 'Run 35 races', n('races'), 35),
  C('gold', 'Win 20 races', n('wins'), 20),
  B('spring', 'Bump 10 rivals', n('bumps'), 10),
  B('iron', 'Get bumped 30 times', n('bumpsIn'), 30),
  B('mochi', 'Land 90 gold drifts', n('golds'), 90),
  B('drum', 'Make 9 double bumps', n('chains'), 9),
  B('cat', 'Have 90 close calls', n('nears'), 90),
  B('cracker', 'Bump 140 rivals', n('bumps'), 140),
  H('duck', 'Honk 10 times. Somebody must', n('honks'), 10),
  H('frog', 'Come last twice. On purpose is fine', n('lasts'), 2),
  H('taiko', 'Send 4 carts over the edge', n('ringouts'), 4),
  H('shell', 'Win with 4 different drivers', count(DRIVERS.map((c) => 'win_' + c)), 4),
  H('flute', 'Honk 150 times. Why though', n('honks'), 150),
  T('neighbour', 'Rude Neighbour', 'Bump 30 rivals', n('bumps'), 30),
  T('dodger', 'Parcel Dodger', 'Pass the hot parcel 14 times', n('parcels'), 14),
  T('late', 'Last Second Larry', 'Pass the parcel in its last second', n('lastSecond'), 1, { hide: true }),
  T('pinball', 'Human Pinball', 'Bump 15 carts into the rail', n('pinballs'), 15),
  T('tide', 'Tide Feeder', 'Send 20 carts over the edge', n('ringouts'), 20),
  T('duckling', 'Duckling Parent', 'Conquer 10 rivals', n('conquers'), 10),
  T('everyone', 'Boss of Everyone', 'Have all five following you', n('grand'), 1, { hide: true }),
  T('fingers', 'Gold Fingers', '6 gold drifts in a row', n('bestGolds'), 6),
  T('shave', 'Close Shave', 'Have 200 close calls', n('nears'), 200),
  T('triple', 'Triple Trouble', 'Make a triple bump', n('bestBumpChain'), 3),
  T('unbearable', 'Unbearable', 'Win 3 races in a row', n('bestWinRow'), 3),
  T('six', 'Champion of Six', 'Win with each of the six drivers', count(DRIVERS.slice(0, 6).map((c) => 'win_' + c)), 6),
  T('tourist', 'Lost Tourist', 'Play every mode once', count(OPEN_MODES.map((m) => 'ran_' + m)), OPEN_MODES.length),
  T('gate', 'Gatekeeper', 'Pick the fork of fate 6 times', n('forks'), 6),
  T('sumo', 'Little Mountain', 'Win in Bumper Ring', n('won_ring'), 1),
  T('untouched', 'Never Touched', 'Finish 10 races without a scratch', n('clean'), 10),
  M('start', '発', 'Hot Start', 'Make 10 rocket starts', n('rockets'), 10),
  M('sling', '抜', 'Elbows Out', 'Slingshot past 15 times', n('slings'), 15),
  M('whale', '鯨', 'Whale Snack', 'Ride inside the whale 5 times', n('swallowed'), 5),
  M('gravity', '落', 'Gravity Fan', 'Fall off 15 times. We saw', n('falls'), 15),
  M('photo', '写', 'By a Whisker', 'Win by less than 0.4 s', n('photo'), 1),
  M('mirror', '鏡', 'Wrong Way Round', 'Finish on a mirrored road', n('mirrored'), 1),
  M('generous', '贈', 'So Generous', 'Use 120 gifts', n('gifts'), 120),
  M('rice', '米', 'Rice Baron', 'Win in Confuse and Conquer', n('won_conquer'), 1),
  M('cloud', '雲', 'Cloud Dodger', 'Win a Knockout', n('won_knockout'), 1),
  M('oldhand', '古', 'Old Hand', 'Run 60 races', n('races'), 60),
  M('atlas', '図', 'Map Reader', 'Race on 12 different roads', roads, 12, { open: () => ROADS.length >= 12 }),
  M('cups', '巡', 'Grand Tour', 'Race every road of 2 cups', cupsDone, 2, { open: () => CUPS.length >= 2 }),
  D('daruma', 'Dai', 'Beat him in the story, or 12 races', [n('beat_daruma'), 1], [n('races'), 12]),
  D('kappa', 'Kyu', 'See 8 roads, or run 20 races', [roads, 8], [n('races'), 20]),
  D('cat', 'Tama', 'Get 500 coins, or run 25 races', [n('coins'), 500], [n('races'), 25]),
  D('rabbit', 'Mimi', 'Do 35 tricks, or run 25 races', [n('tricks'), 35], [n('races'), 25]),
  D('kasa', 'Kasa', 'Come last 3 times, or win a storm', [n('lasts'), 3], [n('won_storm'), 1]),
  D('tengu', 'Kuro', 'Beat him in the story, or win 15', [n('beat_tengu'), 1], [n('wins'), 15]),
];
export const byKey = (key) => PRIZES.find((p) => p.key === key) || null;
/** A driver can only be won once the roster has it, a road goal once there are roads enough. Until then it is shown nowhere. */
export const exists = (p) => (p.kind === 'driver' ? ROSTER.some((c) => c.id === p.id) : !p.open || p.open());
/** The bar of a prize; with two ways, the nearer one. */
export function progress(p, stats) {
  let best = null;
  for (const [stat, need] of p.ways || [[p.stat, p.need]]) { const have = Math.min(need, stat(stats || {})); if (!best || have / need > best.have / best.need) best = { have, need }; }
  return best;
}
/** The nearest prize still to win: the fullest bar, then the fewest steps left. Surprises are never shown. */
export function nextPrize(got, stats) {
  let best = null, score = -1;
  for (const p of PRIZES) { if (p.hide || got.includes(p.key) || !exists(p)) continue; const { have, need } = progress(p, stats), q = have / need + 0.001 / (1 + need - have); if (q > score) { score = q; best = p; } }
  return best;
}

/* ---------- counting one race ---------- */
const at = (q) => (q && typeof q === 'object' ? q.i : q);
const HONKS = 25; // per race, so a prize is not one long noise
export class Tally {
  constructor() { this.n = {}; this.row = 0; }
  add(k, v = 1) { this.n[k] = (this.n[k] || 0) + v; }
  top(k, v) { if (v > (this.n[k] || 0)) this.n[k] = v; }
  /** Every event of the race, once. me is the player's cart. */
  see(e, sim, me) {
    const i = me.i, mine = e.r === me, by = at(e.by) === i;
    switch (e.type) {
      case 'bumped': if (by) { this.add('bumps'); if (e.n >= 2) this.add('chains'); this.top('bestBumpChain', e.n || 1); } if (mine) this.add('bumpsIn'); return;
      case 'pinball': if (by) this.add('pinballs'); return;
      case 'ringout': if (by) this.add('ringouts'); return;
      case 'clash': if (mine || at(e.o) === i) this.add('clashes'); return;
      case 'parry': if (by) this.add('parries'); return;
      case 'hit': if (mine) this.add('hitsIn'); else if (by) this.add('hits'); return;
      case 'parcel': if (at(e.from) === i) { this.add('parcels'); if (sim?.parcel && sim.parcel.t <= 1) this.add('lastSecond'); } return;
      case 'fatepick': if (by) this.add('forks'); return;
      case 'conquered': if (by) this.add('conquers'); return;
      case 'grandmuddle': if (mine || by) this.add('grand'); return;
    }
    if (!mine) return;
    switch (e.type) {
      case 'driftgold': this.add('golds'); this.top('bestGolds', ++this.row); return;
      case 'driftpink': case 'driftfail': this.row = 0; return;
      case 'parcelbang': return this.add('bangs');
      case 'freed': return this.add('frees');
      case 'trick': return this.add('tricks');
      case 'sling': return this.add('slings');
      case 'rocketstart': return this.add('rockets');
      case 'near': return this.add('nears');
      case 'use': return this.add('gifts');
      case 'ability': return this.add('skills');
      case 'fall': return this.add('falls');
      case 'tube': return this.add('swallowed');
      case 'honk': if ((this.n.honks || 0) < HONKS) this.add('honks'); return;
    }
  }
  /** The finished race as counters. res is game.result(). */
  end(res, sim, cfg) {
    const R = { ...this.n }, mode = res.mode, total = res.total || sim?.r.length || 1, done = !res.out, won = done && mode !== 'trial' && total > 1 && res.place === 1;
    R.races = 1; R['ran_' + mode] = 1; if (ROADS.includes(cfg?.track)) R['road_' + cfg.track] = 1;
    if (done && cfg?.mirror) R.mirrored = 1;
    if (done && mode !== 'trial') { if (res.place <= 3 && total > 3) R.podiums = 1; if (total >= 4 && res.place === total) R.lasts = 1; if (!R.hitsIn && !R.falls && !res.hits && !res.falls) R.clean = 1; }
    if (res.coins > 0) R.coins = Math.floor(res.coins);
    if (won && cfg?.print === 'storm') R.won_storm = 1;
    if (won) { R.wins = 1; R['won_' + mode] = 1; R['win_' + res.char] = 1; if (res.margin != null && res.margin < 0.4) R.photo = 1; }
    if (res.beat) for (const b of [cfg?.stage?.boss || []].flat()) R['beat_' + b] = 1;
    return R;
  }
}
