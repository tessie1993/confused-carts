// The stages of the story, their goals and who drives. What is said before and after them: src/story/*.ink, by stage id.
// Every cart believes it knows the way. In the end every cart was right.
import { MODES, ROSTER, CORE } from './roster.js';
import { LAYOUTS } from './track.js';
import { PRINTS } from './world.js';

// Goal helpers. They only read fields of `result`. The first goal of a stage is the one that opens the next stage.
const clock = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const top = (n) => ({ text: n === 1 ? 'Win' : `Finish in the top ${n}`, test: (r) => r.place <= n });
const under = (t) => ({ text: `Finish in under ${clock(t)}`, test: (r) => r.time > 0 && r.time < t });
const lap = (t) => ({ text: `Drive a lap in under ${t} seconds`, test: (r) => r.best > 0 && r.best < t });
const gold = (n) => ({ text: n === 1 ? 'Let go of a drift on the gold mark' : `Land ${n} gold drifts`, test: (r) => r.golds >= n });
const coins = (n) => ({ text: `Collect ${n} gold coins`, test: (r) => r.coins >= n });
const turbos = (n, away) => ({ text: `Fire ${n} turbos`, test: (r) => r.turbos >= n, away: away && turbos(away) }); // away: on the road that stands in
const gifts = (n) => ({ text: `Use ${n} gifts`, test: (r) => r.gifts >= n });
const hits = (n) => ({ text: `Take ${n} hits or fewer`, test: (r) => r.hits <= n });
const survive = (t) => ({ text: `Stay in for ${t} seconds`, test: (r) => r.place === 1 || r.time >= t });
const both = (a, b, text) => ({ text, test: (r) => a.test(r) && b.test(r) });
const finish = { text: 'Finish the race', test: (r) => r.place <= r.total };
const rice = (n) => ({ text: `Collect ${n} rice`, test: (r) => r.rice >= n });
const dry = { text: 'Never fall off the road', test: (r) => r.falls === 0 };
const cool = { text: 'Never overcook a drift', test: (r) => !r.overcooked };
// Goals of the bumping modes and the bosses. Result fields: beat (ahead of every boss), masks, bumps, ringouts, parcels (passed on), bangs, fates, conquered.
const orTop = (g, n) => ({ text: `${g.text}, or finish in the top ${n}`, test: (r) => g.test(r) || r.place <= n });
const beat = (text) => ({ text, test: (r) => r.beat });
const pieces = (n, who) => ({ text: `Bump ${n} pieces off ${who}`, test: (r) => r.masks >= n });
const bumps = (n) => ({ text: n === 1 ? 'Bump a rival' : `Bump ${n} rivals`, test: (r) => r.bumps >= n });
const ringouts = (n) => ({ text: `Bump ${n} rivals off the ring`, test: (r) => r.ringouts >= n });
const pass = { text: 'Pass the hot parcel to a rival', test: (r) => r.parcels >= 1 };
const noBang = { text: 'Never hold the parcel when it bangs', test: (r) => r.bangs === 0 };
const gate = { text: 'Be the first through the two gates', test: (r) => r.fates >= 1 };
const helpers = (n) => ({ text: n === 1 ? 'Muddle a rival until they join you' : `Muddle ${n} rivals until they join you`, test: (r) => r.conquered >= n });

export const CHAPTERS = [
  {
    // road: where it is meant to be, fallback: where it is driven until that road is built. guests: who else turns up.
    // `no` is what the narrator claims. He is not good with numbers. Stage numbers are always right.
    id: 'wrong', no: '一', name: 'Wrong Turns', jp: '迷い道',
    intro: 'Deliver one parcel. Win the first piece of the stolen needle from Dai.',
    stages: [
      { id: 'w1', name: 'It Knows the Way', jp: '自信満々', road: 'river', fallback: 'river', print: 'sunset', mode: 'race', mirror: false, laps: 2, level: 0.05, slack: .14, first: true, rival: 'fox', twist: 'none', teaches: 'steer', gives: 'horn:duck',
        goals: [finish, top(3), gold(1)] },
      { id: 'bump', name: 'Say Sorry First', jp: '御免', road: 'bath', fallback: 'river', print: 'dawn', mode: 'race', mirror: false, laps: 3, level: 0.08, slack: .14, first: true, rival: 'beetle', twist: 'none', teaches: 'bump', gives: 'bumper:spring',
        goals: [orTop(bumps(1), 4), bumps(5), top(2)] },
      { id: 'w2', name: 'Soup Money', jp: '落とし物', road: 'noodle', fallback: 'eight', print: 'noon', mode: 'coins', mirror: false, laps: 3, level: 0.18, slack: .1, rival: 'tanuki', teaches: 'coins',
        goals: [coins(30), coins(150), top(1)] },
      { id: 'w3', name: 'Shortcut Through a Rainbow', jp: '虹の近道', road: 'eight', fallback: 'eight', print: 'sunset', mode: 'race', mirror: false, laps: 3, level: 0.25, slack: .14, rival: 'koi', twist: 'none', teaches: 'boost', gives: 'paint:wave',
        goals: [top(5), dry, top(2)] },
      { id: 'w4', name: 'A Quiet Drive', jp: '独り言', road: 'fireworks', fallback: 'river', print: 'night', mode: 'trial', mirror: false, laps: 3, level: 0.3, rival: 'koi', teaches: 'trial',
        goals: [under(135), under(100), lap(29)] },
      { id: 'daruma', name: 'Dai Never Falls', jp: '七転九起', road: 'bamboo', fallback: 'eight', print: 'noon', mode: 'race', mirror: false, laps: 3, level: 0.3, slack: .1, rival: 'fox', field: ['fox', 'beetle', 'koi'], boss: 'daruma', twist: 'none', teaches: 'boss', gives: 'driver:daruma', guess: true,
        goals: [beat('Finish ahead of Dai'), pieces(4, 'Dai'), both(top(1), hits(6), 'Win with 6 hits or fewer')] },
    ],
  },
  {
    id: 'maps', no: '二', name: 'Worse Maps', jp: '逆さ地図',
    intro: 'Follow the first piece. The next one is under a very big fish.',
    stages: [
      { id: 'm1', name: 'Back to Front', jp: 'あべこべ', road: 'maple', fallback: 'eight', print: 'ember', mode: 'race', mirror: true, laps: 3, level: 0.36, slack: .12, rival: 'tanuki', guests: ['kappa'], twist: 'none', teaches: 'mirror', gives: 'horn:flute',
        goals: [top(5), top(3), gold(2)] },
      { id: 'parcel', name: 'Not My Parcel', jp: '熱い小包', road: 'kites', fallback: 'river', print: 'dawn', mode: 'race', mirror: false, laps: 3, level: 0.4, slack: .12, rival: 'fox', guests: ['kasa'], twist: 'parcel', teaches: 'parcel', gives: 'bumper:cracker',
        goals: [orTop(pass, 5), noBang, top(2)] },
      { id: 'w5', name: 'Taxi for the Last One', jp: '雲のお迎え', road: 'monkey', fallback: 'eight', print: 'winter', mode: 'knockout', mirror: false, laps: 3, level: 0.36, slack: .14, rival: 'beetle', guests: ['rabbit'], teaches: 'knockout',
        goals: [survive(45), top(3), top(1)] },
      { id: 'm2', name: 'Festival of the Lost', jp: '迷子祭り', road: 'petals', fallback: 'river', print: 'night', mode: 'confusion', mirror: false, laps: 5, level: 0.42, slack: .12, rival: 'fox', guests: ['cat'], twist: 'none', teaches: 'confusion', gives: 'paint:ink',
        goals: [top(5), top(2), turbos(32, 15)] },
      { id: 'm3', name: 'The High Road', jp: '背骨街道', road: 'whale', fallback: 'spine', print: 'night', mode: 'race', mirror: false, laps: 3, level: 0.47, slack: .12, rival: 'dragon', guests: ['koi', 'kappa'], twist: 'parcel', teaches: 'tide',
        goals: [top(5), top(3), both(top(2), hits(9), 'Top 2 with 9 hits or fewer')] },
      { id: 'namazu', name: 'Five More Minutes', jp: '大鯰', road: 'glass', fallback: 'river', print: 'winter', mode: 'race', mirror: false, laps: 3, level: 0.48, slack: .14, rival: 'koi', field: ['koi', 'dragon', 'beetle'], boss: 'namazu', twist: 'none', teaches: 'dodge', gives: 'bumper:mochi', guess: true,
        goals: [beat('Finish ahead of the big fish'), pieces(3, 'the big fish'), both(top(1), dry, 'Win and never fall off')] },
    ],
  },
  {
    id: 'signs', no: '七', name: 'Helpful Signs', jp: '親切な看板',
    intro: 'Somebody puts up signs. Follow them, and find out where this road ends.',
    stages: [
      { id: 'm4', name: 'Toll Road', jp: '通行料', road: 'teahouse', fallback: 'spine', print: 'sunset', mode: 'coins', mirror: true, laps: 3, level: 0.52, slack: .08, rival: 'beetle', guests: ['cat'], teaches: 'toll',
        goals: [coins(60), coins(170), top(1)] },
      { id: 'fork', name: 'Both Are Wrong', jp: '運命の門', road: 'foxwed', fallback: 'spine', print: 'night', mode: 'race', mirror: false, laps: 3, level: 0.53, slack: .1, rival: 'dragon', guests: ['kasa'], twist: 'fate', teaches: 'fate', gives: 'paint:snow',
        goals: [top(5), gate, top(1)] },
      { id: 'ring', name: 'The Sea Says Hello', jp: '土俵際', road: 'ring', fallback: 'eight', print: 'sunset', mode: 'ring', mirror: false, laps: 3, level: 0.34, slack: .08, rival: 'koi', guests: ['rabbit'], twist: 'none', teaches: 'ring', gives: 'bumper:iron',
        goals: [survive(45), ringouts(2), top(1)] },
      { id: 'm5', name: 'Two Clouds', jp: '嵐の前', road: 'drums', fallback: 'river', print: 'storm', mode: 'knockout', mirror: true, laps: 3, level: 0.57, slack: .12, rival: 'kasa', guests: ['koi'], teaches: 'float', gives: 'horn:shell',
        goals: [survive(45), top(3), top(1)] },
    ],
  },
  {
    id: 'again', no: '一', name: 'Wrong Turns, Again', jp: '迷い道再び',
    intro: 'The same road again. The man in the mask must have the rest of the needle.',
    stages: [
      { id: 'e1', name: 'The Sea Comes to You', jp: '大波小波', road: 'greatwave', fallback: 'river', print: 'storm', mode: 'race', mirror: false, laps: 3, level: 0.6, slack: .1, rival: 'koi', guests: ['kappa'], twist: 'both', teaches: 'both',
        goals: [top(5), both(top(3), gifts(5), 'Top 3 and use 5 gifts'), top(1)] },
      { id: 'conquer', name: 'Follow Me, I Am Lost', jp: '迷征', road: 'lanterns', fallback: 'eight', print: 'night', mode: 'conquer', mirror: false, laps: 3, level: 0.6, slack: .08, rival: 'dragon', guests: ['cat'], twist: 'none', teaches: 'conquer', gives: 'bumper:cat',
        goals: [orTop(rice(5), 4), top(3), helpers(1)] },
      { id: 'e2', name: 'A Word With Yourself', jp: '影法師', road: 'ghost', fallback: 'spine', print: 'storm', mode: 'trial', mirror: false, laps: 3, level: 0.68, rival: 'dragon', teaches: 'trains',
        goals: [under(150), under(125), both(under(117), cool, 'Under 1:57, no drift overcooked')] },
      { id: 'tengu', name: 'The Man in the Mask', jp: '天狗登場', road: 'castle', fallback: 'spine', print: 'night', mode: 'race', mirror: true, laps: 3, level: 0.7, slack: .14, rival: 'dragon', field: ['dragon', 'fox', 'beetle'], boss: 'tengu', twist: 'none', teaches: 'fan', gives: 'driver:tengu', guess: true,
        goals: [beat('Finish ahead of Kuro'), pieces(5, 'Kuro'), both(top(1), gold(2), 'Win with 2 gold drifts')] },
    ],
  },
  {
    id: 'end', no: '五', name: 'The End of the Road', jp: '道の果て',
    intro: 'One piece of the needle is missing. Whoever wins decides where the road ends.',
    stages: [
      { id: 'e3', name: 'Everyone Is Right', jp: '大迷走', road: 'moon', fallback: 'eight', print: 'night', mode: 'confusion', mirror: true, laps: 3, level: 0.7, slack: .1, rival: 'rabbit', guests: ['fox'], twist: 'none', teaches: 'moon',
        goals: [top(5), gold(3), top(1)] },
      { id: 'e4', name: 'The Grand Muddle', jp: '総混乱', road: 'volcano', fallback: 'spine', print: 'sunset', mode: 'race', mirror: true, laps: 3, level: 0.75, slack: .1, rival: 'beetle', guests: ['daruma', 'cat'], twist: 'both', teaches: 'all', gives: 'paint:sakura',
        goals: [top(5), both(top(3), gold(3), 'Top 3 with 3 gold drifts'), top(1)] },
      { id: 'e5', name: 'Where the Road Ends', jp: '決着', road: 'spine', fallback: 'spine', print: 'sunset', mode: 'race', mirror: false, laps: 3, level: 0.64, slack: .17, rival: 'dragon', field: ['dragon'], duel: true, twist: 'none', teaches: 'duel', gives: 'horn:taiko',
        goals: [top(1), lap(39), both(top(1), gold(4), 'Win with 4 gold drifts')] },
      // Against all three bosses, while the narrator changes the rules.
      { id: 'last', name: 'The End', jp: '終', road: 'palace', fallback: 'spine', print: 'aurora', mode: 'confusion', mirror: false, laps: 3, level: 0.75, slack: .18, rival: 'dragon', field: ['dragon', 'fox'], boss: ['daruma', 'namazu', 'tengu'], twist: 'none', teaches: 'three', gives: 'paint:gold', guess: true,
        goals: [beat('Beat all three bosses and win back The End'), top(1), both(top(1), gold(3), 'Win with 3 gold drifts')] },
    ],
  },
];
// `guess: true` marks goal numbers and levels that nobody has measured yet: they belong to the balance work.
// One plain sentence per stage, shown while it loads: the one new thing, or the one twist.
export const TEACH = {
  steer: 'Follow the road. Hold DRIFT in a bend and let go on the gold mark.', bump: 'Tap DRIFT quickly to bump the cart beside you.',
  coins: 'Coins, not places. Drive through the gold. Being hit makes you spill it.', boost: 'Hold BOOST on straight road. Drifting fills the bar again.',
  trial: 'No rivals. Just the clock, your own ghost and three turbos.', boss: 'Bump the boss to knock pieces off. Every piece makes it slower.',
  mirror: 'This road is a mirror image. Trust your eyes, not your memory.', parcel: 'The ticking parcel makes you faster. Touch a rival to pass it on before it bangs.',
  knockout: 'Every 20 seconds the last cart is out. Just do not be last.', confusion: 'The rules change every 13 seconds. The goal never does.',
  tide: 'The road is alive. Water comes and goes, and the parcel is back.', dodge: 'When the big wave comes, tap DRIFT to dash or jump over it.',
  toll: 'Coins again, on a mirrored road. Hits still make you spill.', fate: 'On the last lap, drive through one of two gates. The first cart picks the rule for all.',
  ring: 'Three lanterns each. Bump the others off the edge and stay on.', float: 'Drum skins make you float. Steer before you land, and do not be last.',
  both: 'A parcel and two gates in one race. Deal with the one that is ticking.', conquer: 'Bump a rival three times and they work for you. Most rice wins.',
  trains: 'Trains use this road. When you hear the whistle, change sides.', fan: 'Kuro blows you sideways. Tap DRIFT to dash out of the wind.',
  moon: 'You weigh almost nothing here. Bends still count.', all: 'Parcel, gates, ash and lava. Drive first, read later.',
  duel: 'Only you and Ryo. First to the line decides where the road ends.', three: 'Three giants and changing rules. Beat all three to the line.',
};
// Roads and skies that are not built yet are driven on an older one. Worked out once, here: `track` and `print` always exist.
// What the story may use already. A stage that needs more is a building site, and the story waits in front of it.
export const BUILT = { boss: true, parcel: true, fate: true, both: true };
const site = (s) => (s.boss && !BUILT.boss) || (s.twist && s.twist !== 'none' && !BUILT[s.twist]) || !!MODES[s.mode].soon;
const SKY = { dawn: 'winter', noon: 'sunset', ember: 'sunset', aurora: 'night' };
export const STAGES = CHAPTERS.flatMap((c) => c.stages.map((s) => {
  const here = !!LAYOUTS[s.road], away = here && s.road !== s.fallback;
  if (!here && s.laps > 3) s.laps = 3; // the short road gets more laps, its stand-in does not
  if (away) { s.guess = true; s.goals = s.goals.map((g) => g.away || g); }
  return Object.assign(s, { chapter: c.id, soon: site(s), track: here ? s.road : s.fallback, print: PRINTS[s.print] ? s.print : SKY[s.print] || 'sunset' });
}));
export const stageById = (id) => STAGES.find((s) => s.id === id) || null;
export const nextStage = (id) => STAGES[STAGES.findIndex((s) => s.id === id) + 1] || null;

// Missing the first goal means no stars; the other goals still show what was managed.
export function judge(stage, result) {
  const r = { place: 99, total: 6, time: 0, best: null, laps: [], coins: 0, rice: 0, hits: 0, falls: 0, golds: 0, turbos: 0, gifts: 0, overcooked: 0, masks: 0, bumps: 0, ringouts: 0, parcels: 0, bangs: 0, fates: 0, conquered: 0, ...result };
  r.beat ??= r.place === 1;
  const goals = stage.goals.map((g) => !!g.test(r)), passed = goals[0];
  return { stars: passed ? goals.filter(Boolean).length : 0, passed, goals };
}

const BOSS_NAME = { daruma: 'Dai', namazu: 'The big fish', tengu: 'Kuro' };
// Racer definitions for a stage: rivals first, then the bosses, the player at the back of the grid.
export function stageRacers(stage, char, player = {}) {
  const me = { char, kind: 'human', ...player };
  if (stage.mode === 'trial') return [me];
  const ids = stage.field ? stage.field.filter((id) => id !== char || stage.duel) : [...new Set([stage.rival, ...(stage.guests || []), ...CORE])].filter((id) => id !== char).slice(0, 5);
  if (stage.duel && ids[0] === char) ids[0] = 'crane'; // Ryo against Ryo: somebody else has to stand in
  const n = ids.length, bosses = [stage.boss || []].flat(), free = CORE.filter((id) => id !== char && !ids.includes(id));
  return [...ids.map((id, i) => ({ char: id, kind: 'ai', skill: Math.min(1, Math.max(0.05, stage.level + (n < 2 ? 0 : id === stage.rival ? 0.07 : (0.5 - i / (n - 1)) * 0.16))) })),
    // Until a boss has a cart of its own in the roster, somebody drives in its place.
    ...bosses.map((b, i) => ({ char: b !== char && ROSTER.some((c) => c.id === b) ? b : free[i], boss: b, name: BOSS_NAME[b], kind: 'ai', skill: Math.min(1, stage.level + 0.1) })), me];
}

/* ---------- titles: a line under your name, nothing more ---------- */
const sum = (st, l = STAGES) => l.reduce((n, s) => n + (st[s.id] || 0), 0), won = (st, ids) => ids.every((id) => st[id] > 0);
// Titles won before the story had 24 stages stay won: the older, shorter lists count too.
const chapter = (id, old) => (st) => won(st, CHAPTERS.find((c) => c.id === id).stages.map((s) => s.id)) || won(st, old);
export const TITLES = [
  { id: 'lost', name: 'Officially Lost', jp: '迷子', hint: 'Clear the first stage', test: (st) => st.w1 > 0 },
  { id: 'loop', name: 'Knows It Is Round', jp: '輪', hint: 'Finish chapter one', test: chapter('wrong', ['w1', 'w2', 'w3', 'w4', 'w5']) },
  { id: 'map', name: 'Reads Maps Backwards', jp: '逆', hint: 'Finish chapter two', test: chapter('maps', ['m1', 'm2', 'm3', 'm4', 'm5']) },
  { id: 'end', name: 'End of the Road', jp: '果', hint: 'Win the duel with Ryo', test: (st) => st.e5 > 0 },
  { id: 'queue', name: 'Head of a Round Queue', jp: '列', hint: 'Win back The End', test: (st) => st.last > 0 },
  { id: 'purse', name: 'Heavy Purse', jp: '金', hint: 'Three stars in both Coin Rush stages', test: (st) => st.w2 === 3 && st.m4 === 3 },
  { id: 'cloud', name: 'Not Today, Cloud', jp: '雲', hint: 'Three stars in both Knockout stages', test: (st) => st.w5 === 3 && st.m5 === 3 },
  { id: 'quiet', name: 'Good Company Alone', jp: '独', hint: 'Three stars in both Time Trial stages', test: (st) => st.w4 === 3 && st.e2 === 3 },
  { id: 'calm', name: 'Calmly Confused', jp: '迷', hint: 'Collect 24 stars', test: (st) => sum(st) >= 24 },
  { id: 'master', name: 'Master of No Direction', jp: '極', hint: 'Collect every star', test: (st) => sum(st) === STAGES.length * 3 },
];
