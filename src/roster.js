// Twelve carts, six to a race. Stats run 1–5 and feed straight into the physics.
// trim: a hair of top speed either way, set by test/balance.mjs so that everybody wins about as often. Not shown.
import { rng } from './core.js';
export const ROSTER = [
  { id: 'crane', beast: 'Crane', name: 'Aiko', jp: '鶴', kanji: '鶴', col: 0xdf3022, col2: 0xfff1c9, trim: 0.998,
    stats: { speed: 3, accel: 4, handling: 4, drift: 3, weight: 2 },
    ability: { name: 'Sky Dive', jp: '千羽', text: 'Fly over everything. Tap again to slam down on the ring.', tap: 'SLAM' } },
  { id: 'fox', beast: 'Fox', name: 'Ren', jp: '狐', kanji: '狐', col: 0xf08a24, col2: 0xfff1c9,
    stats: { speed: 3, accel: 3, handling: 4, drift: 4, weight: 2 },
    ability: { name: 'Spirit Thief', jp: '狐火', text: 'Drive through rivals and muddle them. Tap again inside one to steal the gift.', tap: 'STEAL' } },
  { id: 'koi', beast: 'Koi', name: 'Namiko', jp: '鯉', kanji: '鯉', col: 0x429bbc, col2: 0xfff1c9, trim: 1.001,
    stats: { speed: 4, accel: 3, handling: 3, drift: 3, weight: 3 },
    ability: { name: 'Tidal Ride', jp: '登龍', text: 'Surf your own wave and sweep rivals aside. Tap again to leap off the crest.', tap: 'LEAP' } },
  { id: 'dragon', beast: 'Dragon', name: 'Ryo', jp: '龍', kanji: '龍', col: 0x2f8f7a, col2: 0xffba32, trim: 1.003,
    stats: { speed: 5, accel: 2, handling: 2, drift: 3, weight: 4 },
    ability: { name: 'Fire Road', jp: '嵐', text: 'Aim the glowing lane, tap again to breathe fire, then drive on the flames.', tap: 'FIRE' } },
  { id: 'beetle', beast: 'Beetle', name: 'Goro', jp: '兜', kanji: '兜', col: 0x5a3f8f, col2: 0xffba32, trim: 1.005,
    stats: { speed: 4, accel: 2, handling: 2, drift: 3, weight: 5 },
    ability: { name: 'Scoop and Toss', jp: '突撃', text: 'Grow big and scoop up a rival. Steer to aim, tap again to throw.', tap: 'THROW' } },
  { id: 'tanuki', beast: 'Tanuki', name: 'Ponta', jp: '狸', kanji: '狸', col: 0x9a6236, col2: 0xff95ae, trim: 0.993,
    stats: { speed: 2, accel: 5, handling: 3, drift: 3, weight: 3 },
    ability: { name: 'Leaf Trick', jp: '化け', text: 'Point at a rival ahead to mark it. Tap again to trade places.', tap: 'SWAP' } },
  // Six to earn, see prizes.js. They never open by themselves, and their skills live in skills2.js.
  { id: 'daruma', beast: 'Daruma', name: 'Dai', jp: '達磨', kanji: '達', col: 0xd8241a, col2: 0xffe9c4, trim: 1.004, extra: true,
    stats: { speed: 3, accel: 3, handling: 3, drift: 3, weight: 5 },
    ability: { name: 'Get Back Up', jp: '起上', text: 'Hits bounce back at whoever sent them. Tap again for a burst, longer for each one.', tap: 'PAY' } },
  { id: 'kappa', beast: 'Kappa', name: 'Kyu', jp: '河童', kanji: '河', col: 0x4f9a45, col2: 0xd9f0a0, extra: true,
    stats: { speed: 3, accel: 4, handling: 4, drift: 2, weight: 3 },
    ability: { name: 'Fair Deal', jp: '交換', text: 'Offer a cucumber to the cart ahead. Tap again to swap gifts and ki, his way.', tap: 'DEAL' } },
  { id: 'cat', beast: 'Lucky Cat', name: 'Tama', jp: '招猫', kanji: '猫', col: 0xf2c14a, col2: 0xfff6e4, trim: 1.003, extra: true,
    stats: { speed: 3, accel: 3, handling: 5, drift: 3, weight: 2 },
    ability: { name: 'Come Here', jp: '招福', text: 'Coins and gifts fly to you. Tap again to pull the cart ahead back past you.', tap: 'HERE' } },
  { id: 'rabbit', beast: 'Rabbit', name: 'Mimi', jp: '月兎', kanji: '兎', col: 0xbfc8f4, col2: 0xff95ae, extra: true,
    stats: { speed: 2, accel: 5, handling: 4, drift: 4, weight: 1 },
    ability: { name: 'Moon Hop', jp: '月跳', text: 'Three big hops onto their heads. Tap just before landing to hop higher.', tap: 'HOP' } },
  { id: 'kasa', beast: 'Umbrella', name: 'Kasa', jp: '傘化', kanji: '傘', col: 0x6a58b8, col2: 0xffd23a, extra: true,
    stats: { speed: 4, accel: 3, handling: 3, drift: 4, weight: 1 },
    ability: { name: 'Own Weather', jp: '雨男', text: 'A rain cloud wets the road ahead. Tap again to zap one boost under it.', tap: 'ZAP' } },
  { id: 'tengu', beast: 'Tengu', name: 'Kuro', jp: '天狗', kanji: '天', col: 0x2a2c48, col2: 0xdf3022, trim: 1.002, extra: true,
    stats: { speed: 5, accel: 3, handling: 2, drift: 4, weight: 3 },
    ability: { name: 'Big Fan', jp: '団扇', text: 'Steer to aim the fan. Tap again to blow carts aside and keep what flies.', tap: 'FAN' } },
];
export const byId = (id) => ROSTER.find((r) => r.id === id) || ROSTER[0];
export const CORE = ROSTER.filter((r) => !r.extra).map((r) => r.id); // open for everybody
export const MEET = 3; // races before a locked driver turns up as a rival
// The five (n) who race against `char`: chosen by seed, the first six a little more often, the asked-for rival always (and last).
// races: how many the player has run. open: ids of the earned drivers they own.
export function fieldFor({ char, rival, seed = 1, races = 1e9, open = [], n = 5 }) {
  const R = rng(seed * 2654435761 + 11), pool = ROSTER.filter((c) => c.id !== char && c.id !== rival && (!c.extra || races >= MEET || open.includes(c.id)));
  const out = [], want = rival && rival !== char && ROSTER.some((c) => c.id === rival) ? n - 1 : n;
  while (out.length < want && pool.length) {
    let q = R() * pool.reduce((s, c) => s + (c.extra ? 1 : 1.5), 0), i = 0;
    while (i < pool.length - 1 && (q -= pool[i].extra ? 1 : 1.5) > 0) i++;
    out.push(pool.splice(i, 1)[0].id);
  }
  if (want < n) out.push(rival);
  return out;
}
// aim: where a plain tap sends it (1 forward, -1 back, 0 no direction).
export const GIFTS = {
  turbo: { name: 'Turbo', jp: '疾風', aim: 0, text: 'A strong burst of speed' }, temari: { name: 'Temari', jp: '手毬', aim: 1, text: 'Three bouncing balls. They fly where your nose points' },
  rocket: { name: 'Rocket', jp: '花火', aim: 1, text: 'Chases the next cart ahead' }, mochi: { name: 'Sticky mochi', jp: '餅', aim: -1, text: 'A sticky trap behind you' },
  shield: { name: 'Shield', jp: '円相', aim: 0, text: 'Blocks one hit. Just in time, it sends it back' }, gong: { name: 'Gong', jp: '銅鑼', aim: 0, text: 'Pushes everyone away and clears the air' },
  kite: { name: 'Kite hook', jp: '凧', aim: 1, text: 'Pulls you to the cart ahead, then past it' },
};
export const RULES = {
  mirror: { name: 'Backwards reins', text: 'Left is right' },
  moon: { name: 'Moon gravity', text: 'Everything floats' },
  ice: { name: 'Greased road', text: 'No grip at all' },
  giant: { name: 'Giants', text: 'Everyone is huge' },
  tiny: { name: 'Tiny', text: 'Everyone is tiny' },
  swap: { name: 'All change', text: 'First and last trade places' },
  gifts: { name: 'Gift rain', text: 'Free gift for everybody' },
  cool: { name: 'Endless ki', text: 'Boost and skill are free' },
  pinball: { name: 'Pinball', text: 'Every bump is three times as strong' },
  magnet: { name: 'Magnets', text: 'Carts pull at each other' },
  hop: { name: 'Hiccups', text: 'Every cart hops on the beat' },
};
// What sits round the cart. Different, never simply better. See docs/more.md.
export const BUMPERS = {
  rubber: { name: 'Rubber ring', jp: '輪', text: 'Good at everything', push: 1, recoil: 1, guard: 1, wob: 1, rest: 1.1, chain: 0.8, steal: 0, round: 0 },
  spring: { name: 'Springs', jp: '弾', text: 'Bumps harder, bounces you back too', push: 1.35, recoil: 2.2, guard: 1.1, wob: 1, rest: 1.1, chain: 0.8, steal: 0, round: 0 },
  iron: { name: 'Iron kettle', jp: '鉄', text: 'Hard to move, slow to bump again', push: 0.95, recoil: 0.4, guard: 0.6, wob: 1, rest: 1.6, chain: 0.8, steal: 0, round: 0 },
  mochi: { name: 'Soft mochi', jp: '餅', text: 'A weak push, but they wobble for longer', push: 0.75, recoil: 0.7, guard: 0.9, wob: 1.9, rest: 1.1, chain: 0.7, steal: 0, round: 0 },
  drum: { name: 'Drum skins', jp: '鼓', text: 'Bumps everyone around you, a bit softer', push: 0.65, recoil: 0.8, guard: 1, wob: 0.8, rest: 1.6, chain: 0.7, steal: 0, round: 7 },
  cat: { name: 'Lucky paws', jp: '猫', text: 'A light bump that steals some ki', push: 0.8, recoil: 1, guard: 1, wob: 0.8, rest: 1.2, chain: 0.8, steal: 0.2, round: 0 },
  cracker: { name: 'Firecrackers', jp: '竹', text: 'Bumped carts pass it on at full force', push: 0.9, recoil: 1.2, guard: 1.1, wob: 1, rest: 1.2, chain: 1.1, steal: 0, round: 0 },
};
// Lacquer colours: body and trim. `own` keeps the driver's colours.
export const PAINTS = {
  own: { name: 'Own colours', jp: '素' }, indigo: { name: 'Deep indigo', jp: '藍', col: 0x253050, col2: 0xffba32 }, sakura: { name: 'Cherry blossom', jp: '桜', col: 0xff95ae, col2: 0xfff1c9 },
  pine: { name: 'Old pine', jp: '松', col: 0x2f6b4a, col2: 0xffba32 }, snow: { name: 'First snow', jp: '雪', col: 0xf4efe2, col2: 0x429bbc }, ink: { name: 'Black ink', jp: '墨', col: 0x141528, col2: 0xdf3022 },
  wave: { name: 'Great wave', jp: '波', col: 0x2f6f9f, col2: 0xfff1c9 }, gold: { name: 'Gold leaf', jp: '金', col: 0xffba32, col2: 0xdf3022 },
};
export const HORNS = {
  bell: { name: 'Bicycle bell', jp: '鈴' }, duck: { name: 'Rubber duck', jp: '鴨' }, shell: { name: 'Conch shell', jp: '貝' }, taiko: { name: 'Pocket drum', jp: '太' }, flute: { name: 'Wrong flute', jp: '笛' }, frog: { name: 'Frog', jp: '蛙' },
};
export const MODES = {
  race: { name: 'Grand Race', jp: '競走', text: 'Three laps, six carts, no manners.', board: 'time' },
  trial: { name: 'Time Trial', jp: '独走', text: 'You, three turbos and your own ghost.', board: 'time' },
  knockout: { name: 'Knockout', jp: '脱落', text: 'Every 20 seconds, last place is carried off by a cloud.', board: 'place' },
  confusion: { name: 'Total Confusion', jp: '迷走', text: 'The rules change every 13 seconds.', board: 'time' },
  coins: { name: 'Coin Rush', jp: '小判', text: 'Two minutes. Most gold wins. Hits make you spill it.', board: 'coins' },
  ring: { name: 'Bumper Ring', jp: '土俵', text: 'No rails, three lanterns. Bump the others off the edge.', board: 'place' },
  conquer: { name: 'Confuse and Conquer', jp: '迷征', text: 'Muddle a rival and they work for you. Most rice in two minutes wins.', board: 'rice' },
};
// What they shout. At most four words, one per 8 seconds.
export const VOICES = {
  crane: { pass: 'Excuse my wings!', hit: 'Sorry, special delivery!', hurt: 'My poor parcel!', blocked: 'Return to sender!', swap: 'I was winning!', last: 'Nearly there, cart!' },
  fox: { pass: 'Now you see me!', hit: 'Boo!', hurt: 'Not the tail!', blocked: 'Too slow!', swap: 'Good trick, that!', last: 'Catch a ghost!' },
  koi: { pass: 'Go with the flow!', hit: 'Splash!', hurt: 'Rude!', blocked: 'Like water!', swap: 'Wrong stream!', last: 'Smell the sea!' },
  dragon: { pass: 'Bow to me!', hit: 'Well done, literally!', hurt: 'You dare!', blocked: 'Scales of steel!', swap: 'This is beneath me!', last: 'To my palace!' },
  beetle: { pass: 'Mind the horn!', hit: 'Strike!', hurt: 'Tickles.', blocked: 'Hard shell!', swap: 'Where am I?', last: 'Dumplings ahead!' },
  tanuki: { pass: 'Special offer!', hit: 'No refunds!', hurt: 'I want refunds!', blocked: 'Fully insured!', swap: 'Fair trade!', last: 'Closing time sale!' },
  daruma: { pass: 'Never once fallen!', hit: 'Right back up!', hurt: 'Merely leaning!', blocked: 'Still standing!', swap: 'I meant that!', last: 'Upright to victory!' },
  kappa: { pass: 'After you. No, me!', hit: 'So sorry, truly!', hurt: 'My water! Spilled!', blocked: 'Thank you anyway!', swap: 'How very kind!', last: 'I bow, going fast!' },
  cat: { pass: 'Lucky me!', hit: 'Bad luck, you!', hurt: 'Not my paw!', blocked: 'Nine lives left!', swap: 'My lucky seat!', last: 'Luck, come here!' },
  rabbit: { pass: 'Snack break later!', hit: 'Rice for you!', hurt: 'My whole lunch!', blocked: 'Crunchy!', swap: 'Is that food?', last: 'Dinner lap!' },
  kasa: { pass: 'Bring an umbrella!', hit: 'Forecast: you, wet!', hurt: 'My ribs! Spokes!', blocked: 'Waterproof!', swap: 'Wind did it!', last: 'Storm coming through!' },
  tengu: { pass: 'I taught you that!', hit: 'Lesson one!', hurt: 'Impudent student!', blocked: 'Too basic!', swap: 'A teaching moment!', last: 'Watch the master!' },
};
