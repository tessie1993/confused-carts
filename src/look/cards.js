// The picture of every road, taken in the game on that road (node tools/cards.cjs, then 384 by 384 webp) and packed into the page,
// so a road card is never empty. Take one again when its road changes.
import bamboo from './cards/bamboo.webp';
import bath from './cards/bath.webp';
import castle from './cards/castle.webp';
import drums from './cards/drums.webp';
import eight from './cards/eight.webp';
import fireworks from './cards/fireworks.webp';
import foxwed from './cards/foxwed.webp';
import ghost from './cards/ghost.webp';
import glass from './cards/glass.webp';
import greatwave from './cards/greatwave.webp';
import kites from './cards/kites.webp';
import lanterns from './cards/lanterns.webp';
import maple from './cards/maple.webp';
import monkey from './cards/monkey.webp';
import moon from './cards/moon.webp';
import noodle from './cards/noodle.webp';
import palace from './cards/palace.webp';
import petals from './cards/petals.webp';
import river from './cards/river.webp';
import spine from './cards/spine.webp';
import teahouse from './cards/teahouse.webp';
import volcano from './cards/volcano.webp';
import whale from './cards/whale.webp';

export const CARDS = { bamboo, bath, castle, drums, eight, fireworks, foxwed, ghost, glass, greatwave, kites, lanterns, maple, monkey, moon, noodle, palace, petals, river, spine, teahouse, volcano, whale };
export const cardCSS = Object.entries(CARDS).map(([id, u]) => `.rp-${id}{background-image:url(${u})}`).join('');
