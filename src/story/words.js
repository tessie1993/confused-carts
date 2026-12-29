// The endless small text: signs, proverbs, excuses, apologies and shouts. Seeded, and never the same twice in a while.
import tracery from 'tracery-grammar';
import { rng } from '../core.js';
import { SHOUTS, LOYAL, BOSS } from './shouts.js';
import { MORE, LISTS } from './loyal.js';
import { ROADSAID, MODESAID, WHOSAID } from './places.js';
import { SIGNS, PROVERBS, MAPNOTES, NARRATOR, GRAMMAR } from './signs.js';

const low = (s) => (/^(The|My|A|Somewhere|Somebody|Yesterday|Lunch)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const book = new Map(); // grammars, made when first needed
function grammar(key, rules) { let g = book.get(key); if (!g) { g = tracery.createGrammar(rules); g.addModifiers({ low }); book.set(key, g); } return g; }
function fill(key, rules, text, seed) {
  if (!text.includes('#')) return text; const g = grammar(key, rules);
  tracery.setRng(rng(seed)); try { return g.flatten(text); } finally { tracery.setRng(Math.random); g.clearState(); }
}
// What was said lately, per list or racer. A line comes back only when the rest has been used, or 60 others later.
const said = new Map(); const KEEP = 60;
export const forget = () => said.clear();
function pick(key, list, rules, seed, who = key) {
  const last = said.get(who) || []; said.set(who, last); const r = rng((Math.floor(seed) || 1) * 7919 + key.length * 131); let text = '', best = null, age = Infinity;
  for (let i = 0; i < 48; i++) {
    text = fill(key, rules, r.pick(list), 1 + r.int(1e9)); const at = last.lastIndexOf(text); if (at < 0) { best = text; break; } if (at < age) { age = at; best = text; }
  }
  const was = last.indexOf(best); if (was >= 0) last.splice(was, 1); last.push(best); if (last.length > KEEP) last.shift(); return best;
}
const KINDS = {
  sign: [...SIGNS, '#sign#', '#sign#', '#sign#', '#sign#', '#sign#', '#sign#', '#sign#', '#sign#'], proverb: PROVERBS, map: MAPNOTES, narrator: NARRATOR, endless: ['#sign#'], excuse: ['#excuse#'], apology: ['#apology#'],
};
/** kind: sign, proverb, map, narrator, endless, excuse, apology. */
export const sign = (kind, seed) => pick(kind, KINDS[kind] || KINDS.sign, GRAMMAR, seed);
const cell = new Map();
/** char: a driver, a boss or 'narrator'. situation: see shouts.js. '' when there is nothing to say. */
export function shout(char, situation, seed) {
  const who = SHOUTS[char] || (situation === 'joined' && MORE[char] ? {} : null), raw = who?.[situation] || (situation === 'joined' && MORE[char]); if (!raw) return ''; const key = char + ':' + situation;
  let c = cell.get(char); if (!c) { c = { chief: BOSS, ...LISTS }; for (const k in who) c[k] = who[k].split('|'); c.joined = [...(c.joined || []), ...(MORE[char]?.split('|') || [])]; cell.set(char, c); }
  return pick(key, situation === 'joined' ? [...c.joined, ...LOYAL] : c[situation], c, seed, char);
}
export const situations = (char) => Object.keys(SHOUTS[char] || {}).filter((k) => /^(start|pass|hit|hurt|blocked|swap|last|bump|bumped|off|fall|parcel|give|bang|fate|conquer|joined|free|win|lose|boss|attack|mirror|moon|ice|giant|tiny|gifts|cool|pinball|magnet|hop)$/.test(k));
/** A line under a finished race: a brag after a win, an excuse after anything else. The driver's own, the road's and the mode's, in turn. */
export function resultLine({ char, road, mode, won, seed = 1 }) {
  const k = won ? 'brags' : 'excuses', list = [...(WHOSAID[char]?.[k] || []), ...(MODESAID[mode]?.[k] || []), ...(!won && ROADSAID[road]?.excuses || [])];
  return list.length ? pick('after:' + k, list, GRAMMAR, seed, 'after:' + char) : '';
}
/** A sign that stands on this road or belongs to this mode, else any sign. */
export function roadSign(road, mode, seed = 1) {
  const list = [...(ROADSAID[road]?.signs || []), ...(MODESAID[mode]?.signs || [])];
  return list.length ? pick('road', list, GRAMMAR, seed, 'road:' + road) : sign('sign', seed);
}
