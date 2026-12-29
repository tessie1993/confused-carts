// The words of the loading screen: tip cards, jokes and how far it is. The 3D scene behind it: lostroad.js, look/planet.js.
// Cards move by CSS alone, so they keep moving while the game is busy building a world.
import { ROSTER, GIFTS, MODES, BUMPERS } from './roster.js';
import { sign, roadSign } from './story/index.js';

/* ---------- tips ---------- */
// [picture, stamp shown until the picture exists, title, text on a touch screen, text with keys, text for automatic gas]. The first ones matter most.
const TIPS = [
  ['menu:options', '足', 'Roll your thumb', 'Hold GAS to drive. Roll the same thumb to DRIFT or BOOST and the cart keeps going.', 'Hold Up to drive and Down to brake. Space drifts, Shift boosts.', 'The cart drives itself, so your thumb is free for DRIFT and BOOST.'],
  ['menu:quick', '走', 'Drift for gold', 'Hold DRIFT through a bend. Let go when the mark is gold and the cart jumps forward.'],
  ['bump:rubber', '押', 'Shove', 'Tap DRIFT quickly when a rival is beside you. That is not rude, that is bumping.'],
  ['gift:turbo', '始', 'Rocket start', 'Press GAS just before GO. Too early and the cart sneezes.', 'Press Up just before GO. Too early and the cart sneezes.', 'Press BOOST just before GO. Too early and the cart sneezes.'],
  ['skill:crane', '技', 'Skills have two halves', 'Tap SKILL to start it. Tap it again at the right moment for the good part.'],
  ['face:fox', '風', 'Hide in the wind', 'Sit right behind a rival until the bar is full, then swerve out for a slingshot.'],
  ['star:on', '気', 'Fill the KI bar', 'Drifts, close calls and coins fill it. One part is a boost, two parts are your skill.'],
  ['gift:shield', '盾', 'Shield, but late', 'Use it just before a hit lands and it flies back to whoever sent it.'],
  ['gift:gong', '銅', 'Rocket behind you?', 'Hit the gong. It clears the air and pushes everybody away.'],
  ['gift:mochi', '餅', 'Sticky business', 'Mochi drops behind you. A narrow bend is the best place for a snack.'],
  ['gift:temari', '鞠', 'Follow your nose', 'Temari balls fly where the cart points. Turn first, then throw.'],
  ['gift:kite', '凧', 'A lift from a rival', 'The kite hook pulls you to the cart ahead, and then past it.'],
  ['gift:rocket', '火', 'Rockets like the next cart', 'Being second is the safest place to fire one. Being first is the worst.'],
  ['wheel', '空', 'Turn in the air', 'Start a drift while you fly. You land with a trick turbo.'],
  ['road:eight', '鳥', 'Drive on the walls', 'The walls of the torii tunnel are road too. So is the ceiling, if you ask nicely.'],
  ['road:river', '泥', 'Shortcuts want a boost', 'Mud slows you down, but not while you hold BOOST. Then it is a shortcut.'],
  ['coin', '金', 'Pick up coins', 'Every coin adds a little KI. It also makes a nice sound.'],
  ['bump:spring', '飾', 'Bumpers are not hats', `Each one drives differently. ${BUMPERS.spring ? 'Springs shove harder, but bounce you back too.' : ''}`],
  ['menu:options', '調', 'Small thumbs, big thumbs', 'Options lets you move and resize every button.', 'Every key can be changed under Options.'],
  ['menu:campaign', '話', 'Stuck in the story?', 'Try a stage three times and the next one opens anyway. Nobody will know.'],
  ['face:tanuki', '勝', 'Look behind you', 'A rival who honks is about to do something. Usually something silly.'],
];
const TIPMODE = {
  trial: ['mode:trial', '独', 'Race yourself', 'Your best run drives with you as a ghost. Try not to argue with it.'], knockout: ['mode:knockout', '落', 'Never be last', 'Every 20 seconds the last cart is carried off by a cloud. Save a boost for second 18.'],
  confusion: ['mode:confusion', '迷', 'New rules coming', 'The rules change every 13 seconds. If left is right, breathe, then steer left. Right?'], coins: ['mode:coins', '判', 'Gold falls out', 'A hit makes you drop gold. Everybody can pick it up, even you.'],
};
const tidy = (n) => n.replace(':', '-');
const from = ([p, k, t, touch, keys, auto], tap, self) => ({ p, k, t, x: (!tap && keys) || (self && auto) || touch });
/** Three cards for the next wait: two that help and one that does not. `n` counts the waits. */
export function tips({ n = 0, races = 9, mode, road, stage, teach, char, tap = true, self = false }) {
  const N = TIPS.length, first = races < 4, at = (i) => TIPS[first ? i % 7 : (i * 7) % N], L = [];
  if (teach) L.push({ p: 'menu:campaign', k: '習', t: 'New today', x: teach });
  if (!first && TIPMODE[mode] && n % 2 === 0) L.push(from(TIPMODE[mode], tap, self));
  const own = ROSTER.find((r) => r.id === char); if (own && L.length < 2 && !first && n % 3 === 1) L.push({ p: 'skill:' + own.id, k: own.kanji, t: own.ability.name, x: own.ability.text });
  for (let i = 0; L.length < 2; i++) L.push(from(at(n * 2 + i), tap, self));
  const odd = road && n % 2 ? ['A sign on this road', roadSign(road, mode, n * 5 + 3)] : [['Tip that does not help', 'Old wisdom, very old', 'Read this backwards'][n % 3], sign('proverb', n * 5 + 3)];
  L.splice(1, 0, { p: 'menu:board', k: '嘘', t: odd[0], x: odd[1], odd: true });
  return L;
}

const DOING = ['Turning the map the right way up', 'Asking a fish for directions', 'Hiding the finish line', 'Counting to three, starting at two', 'Putting the clouds back', 'Teaching a rock to stay', 'Polishing the wrong wheel', 'Painting both arrows'];
export const doing = (i) => DOING[Math.abs(Math.floor(i)) % DOING.length];

/** The whole screen as a string. The scene behind it is drawn by look/planet.js. `has(name)` tells if a picture exists already. */
export function html({ title, jp, sub, n = 0, cards, has, esc }) {
  return `<div class="ld-top"><div class="K">${jp}</div><div class="D ol">${title}</div>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
    <div class="ld-bot"><div class="ld-tips" data-a="tip">${cards.map((c, i) => `<div class="ld-tip t${i}${c.odd ? ' odd' : ''}"><span class="im">${has(c.p) ? `<i style="background-image:var(--p-${tidy(c.p)})${c.p.startsWith('mode') ? ';background-size:150%;background-position:50% 12%' : ''}"></i>` : `<em class="K">${c.k}</em>`}</span><span class="tx"><b class="D">${esc(c.t)}</b><span>${esc(c.x)}</span></span></div>`).join('')}</div>
    <div class="ld-bar"><i><b></b></i><u style="background-image:var(--p-wheel)"></u></div><p class="ld-do">${esc(doing(n))}</p></div>`;
}
