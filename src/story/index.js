// The story, for the rest of the game: scenes with choices (ink) and the endless small text (a grammar).
//   scene(stageId, 'before' | 'after' | 'end', memory) -> { length, next(choice) } or null
//   next() -> { who, mood, text, sfx?, choices? } or null at the end. When a line has choices, call next(index).
//   memory is a plain object. Choices write into it, later scenes read it. Any missing key is fine.
import { Story } from 'inkjs';
import code from './story.ink';
export { sign, shout, forget, resultLine, roadSign } from './words.js';
export { CAST, emblem, tone } from './cast.js';
export const MOODS = ['plain', 'proud', 'shocked', 'sly', 'sad', 'angry', 'dizzy', 'laughing'];
let ink = null, turn = 0;
export const VARS = ['cry', 'scarf', 'title', 'shake']; // everything a choice can change, as in story.ink
const has = (name) => !!ink.KnotContainerWithName(name);
function open(knot, memory) {
  ink.ResetState(); for (const k of VARS) if (typeof memory?.[k] === 'string' && memory[k].length < 24) ink.variablesState.$(k, memory[k]);
  ink.ChoosePathString(knot);
}
function line() {
  while (ink.canContinue) {
    const m = /^(\w+): (.+)$/.exec(ink.Continue().trim()); if (!m) continue;
    const l = { who: m[1], mood: 'plain', text: m[2] }; for (const t of ink.currentTags || []) if (t.startsWith('sfx:')) l.sfx = t.slice(4); else if (MOODS.includes(t)) l.mood = t;
    if (!ink.canContinue && ink.currentChoices.length) l.choices = ink.currentChoices.map((c) => c.text); return l;
  }
  return null;
}
export function scene(stageId, when, memory = {}) {
  ink ||= new Story(code); const knot = `${stageId}_${when}`; if (!has(knot)) return null;
  let length = 0, l; open(knot, memory); while ((l = line())) { length++; if (l.choices) ink.ChooseChoiceIndex(0); }
  open(knot, memory); const was = Object.fromEntries(VARS.map((k) => [k, ink.variablesState.$(k)])), me = ++turn; let wait = 0;
  return {
    length,
    next(choice) {
      if (me !== turn) return null; // another scene has started
      if (wait) { ink.ChooseChoiceIndex(Math.min(wait - 1, Math.max(0, Math.floor(choice) || 0))); wait = 0; }
      const l = line(); for (const k of VARS) { const v = ink.variablesState.$(k); if (v !== was[k]) memory[k] = was[k] = v; } wait = l?.choices?.length || 0; return l;
    },
  };
}
