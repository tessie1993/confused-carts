// The story, checked: every scene on every path, every clue with its payoff, every shout and sign. node test/story.mjs [read]
// `read` prints the whole story in order, the way a first-time player meets it.
import assert from 'assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL, fileURLToPath } from 'url'; import { gzipSync } from 'zlib';
import { build } from 'esbuild'; import { inkPlugin } from '../build.mjs';
import { CHAPTERS, STAGES, TITLES, TEACH, judge, stageRacers } from '../src/campaign.js';
import { ROSTER, BUMPERS, PAINTS, HORNS, MODES } from '../src/roster.js'; import { Store, KEY } from '../src/store.js';
import { SIGNS, PROVERBS, MAPNOTES, NARRATOR, GRAMMAR } from '../src/story/signs.js'; import { SHOUTS } from '../src/story/shouts.js'; import { ROADSAID, MODESAID, WHOSAID } from '../src/story/places.js'; import { LAYOUTS } from '../src/track.js'; import { CUPS } from '../src/roads/index.js'; import { CAST } from '../src/story/cast.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'story-'));
const pack = async (entry) => (await build({ absWorkingDir: root, stdin: { contents: `export * from './src/story/${entry}.js'`, resolveDir: root }, bundle: true, minify: true, format: 'esm', write: false, plugins: [inkPlugin] })).outputFiles[0].text;
const code = await pack('index'); fs.writeFileSync(path.join(tmp, 's.mjs'), code); const S = await import(pathToFileURL(path.join(tmp, 's.mjs'))); fs.rmSync(tmp, { recursive: true });
const { situations } = await (async () => { const t = await pack('words'), f = path.join(os.tmpdir(), `words-${process.pid}.mjs`); fs.writeFileSync(f, t); try { return await import(pathToFileURL(f)); } finally { fs.unlinkSync(f); } })();
const ok = (name, fn) => { const r = fn(); console.log('ok  ', name, r ?? ''); }, bad = /[—–]/, people = new Set([...ROSTER.map((r) => r.id), ...Object.keys(CAST)]);

// Every path through a scene: answers are tried one after another, each time from the start.
function paths(id, when, memory = {}) {
  const out = [], walk = (picks) => {
    const m = { ...memory }, s = S.scene(id, when, m); if (!s) return; const lines = []; let l, k = 0, pick, open = null;
    while ((l = s.next(pick))) { lines.push(l); pick = undefined; assert.ok(lines.length < 20, id + ' never ends'); if (l.choices) { if (k < picks.length) pick = picks[k++]; else { open = l.choices.length; break; } } }
    if (open) for (let i = 0; i < open; i++) walk([...picks, i]); else out.push({ picks, lines, m, length: s.length });
  }; walk([]); return out;
}
const WHEN = [['before', 6], ['after', 5]], every = STAGES.flatMap((st) => WHEN.map(([w, n]) => [st.id, w, n])); every.push(['last', 'end', 6]);
const MEMORIES = [{}, { cry: 'Achoo!', scarf: 'a hat', title: 'Captain Goose', shake: 'shake' }, { cry: 'Sorry!', scarf: 'a scarf', title: 'Mum', shake: 'listen' }, { cry: 7, scarf: null, title: 'x'.repeat(400) }];

if (process.argv[2] === 'read') {
  const memory = {}; let c = null;
  for (const st of STAGES) {
    if (st.chapter !== c) { c = st.chapter; const ch = CHAPTERS.find((q) => q.id === c); console.log(`\n######## [${ch.no}] ${ch.name}\n   ${ch.intro}`); }
    console.log(`\n== ${STAGES.indexOf(st) + 1}. ${st.name} (${st.mode}, ${st.road})  GOAL: ${st.goals.map((g) => g.text).join(' / ')}`);
    for (const w of ['before', 'after', 'end']) { const s = S.scene(st.id, w, memory); if (!s) continue; console.log(w === 'before' ? '' : `   -- ${w} --`); let l, p; while ((l = s.next(p))) { p = undefined; console.log(`   ${(CAST[l.who]?.name || ROSTER.find((r) => r.id === l.who).name).padEnd(13)} ${l.text}   (${l.mood})`); if (l.choices) { p = STAGES.indexOf(st) % l.choices.length; console.log(`                 > ${l.choices.map((t, i) => (i === p ? `[${t}]` : t)).join('  ')}`); } } }
  }
  process.exit(0);
}

ok('24 stages in five chapters, all ids known', () => {
  assert.equal(STAGES.length, 24); assert.equal(CHAPTERS.length, 5); assert.equal(new Set(STAGES.map((s) => s.id)).size, 24);
  for (const id of ['w1', 'w2', 'w3', 'w4', 'w5', 'm1', 'm2', 'm3', 'm4', 'm5', 'e1', 'e2', 'e3', 'e4', 'e5']) assert.ok(STAGES.some((s) => s.id === id), 'saved stars for ' + id);
  assert.equal(CHAPTERS.filter((c) => c.no === '一').length, 2, 'one chapter comes twice');
  const taught = STAGES.map((s) => s.teaches).filter(Boolean); assert.equal(new Set(taught).size, taught.length); for (const t of ['bump', 'parcel', 'fate', 'ring', 'conquer', 'boss']) assert.ok(taught.includes(t), t);
  const kinds = { bumper: BUMPERS, paint: PAINTS, horn: HORNS, driver: { daruma: 1, tengu: 1 } }, gives = STAGES.map((s) => s.gives).filter(Boolean); assert.equal(new Set(gives).size, gives.length);
  for (const g of gives) { const [k, id] = g.split(':'); assert.ok(kinds[k]?.[id], g); }
  for (const s of STAGES) { assert.ok(MODES[s.mode]); assert.ok(!s.teaches || TEACH[s.teaches]); assert.ok(!s.twist || ['none', 'parcel', 'fate', 'both'].includes(s.twist)); for (const g of s.goals) assert.ok(g.text.length <= 60 && !bad.test(g.text), g.text); }
  assert.equal(STAGES.filter((s) => s.boss).length, 4);
});
ok('every stage can be reached, by winning or by trying', () => {
  for (const win of [true, false]) { const s = new Store({ getItem: () => null, setItem() {}, removeItem() {} }); for (const st of STAGES) { if (st.soon) { assert.ok(!s.unlocked("stage", st.id)); break; } assert.ok(s.unlocked('stage', st.id), st.id); for (let i = 0; i < (win ? 1 : 3); i++) s.finishStage(st.id, win ? 1 : 0); } }
  const old = new Store({ getItem: (k) => (k === KEY ? '{"v":1,"stars":{"w1":3,"w2":2,"w3":1,"w4":1,"w5":1,"m1":2}}' : null), setItem() {}, removeItem() {} }); assert.equal(old.campaign.total, 10); assert.ok(old.unlocked('title', 'loop') && old.unlocked('stage', 'm1') && old.unlocked('stage', 'bump'));
});
ok('first goals can be met, and never by doing nothing', () => { const best = { place: 1, time: 60, best: 20, golds: 9, coins: 999, rice: 99, turbos: 99, gifts: 9, bumps: 9, ringouts: 9, parcels: 2, fates: 1, conquered: 9, masks: 5 }; for (const s of STAGES) { assert.equal(judge(s, best).stars, 3, s.id); assert.equal(judge(s, {}).stars, 0, s.id); assert.ok(stageRacers(s, 'dragon').length === (s.mode === 'trial' ? 1 : s.duel ? 2 : s.boss ? s.field.filter((f) => f !== 'dragon').length + [s.boss].flat().length + 1 : 6), s.id); } });

let lines = 0, forks = 0; const texts = new Map();
ok('every scene ends on every path, lines are short', () => {
  for (const [id, w, max] of every) for (const m of MEMORIES) { const all = paths(id, w, m); assert.ok(all.length, `${id} ${w} is missing`); if (m === MEMORIES[0]) { forks += all.length > 1; texts.set(id + '_' + w, all.flatMap((p) => p.lines.map((l) => `${l.who}: ${l.text}`))); }
    for (const p of all) { lines = Math.max(lines, p.lines.length); assert.ok(p.lines.length >= 2 && p.lines.length <= max, `${id} ${w}: ${p.lines.length} lines`); assert.equal(p.length, p.lines.length);
      for (const l of p.lines) { assert.ok(l.text.length <= 90, `${l.text.length}: ${l.text}`); assert.ok(!bad.test(l.text) && !/[{}|~]|undefined/.test(l.text), l.text); assert.ok(people.has(l.who), l.who); assert.ok(S.MOODS.includes(l.mood)); for (const c of l.choices || []) assert.ok(c.length <= 26, c); } } }
  return `${texts.size} scenes, ${forks} with choices, ${new Set([...texts.values()].flat()).size} lines`;
});
ok('ink and the player agree on what is remembered; answers change later lines', () => {
  const src = fs.readFileSync(path.join(root, 'src/story/story.ink'), 'utf8'); assert.deepEqual([...src.matchAll(/^VAR (\w+)/gm)].map((m) => m[1]).sort(), [...S.VARS].sort());
  const m = {}, s = S.scene('conquer', 'before', m); let l; while ((l = s.next(l?.choices ? 2 : undefined)));  assert.deepEqual(m, { title: 'Mum' });
  const say = (id, w, mem) => paths(id, w, mem)[0].lines.map((q) => q.text).join(' '); assert.match(say('conquer', 'after', m), /Yes, Mum!/); assert.notEqual(say('bump', 'after', {}), say('bump', 'after', { cry: 'Achoo!' })); assert.notEqual(say('e1', 'after', {}), say('e1', 'after', { scarf: 'a hat' })); assert.notEqual(say('e2', 'after', {}), say('e2', 'after', { shake: 'shake' }));
  assert.equal(S.scene('nowhere', 'before', {}), null);
});

// Fair play. Each clue: where it is planted (scene, words), and where it pays off, always later.
const CLUES = [
  ['the label names what is inside', [['w1_before', 'The End of the Road'], ['e1_before', 'Inside']], ['e5_after', 'not an address']],
  ['the pieces say START, MIDDLE, MIDDLE', [['daruma_after', 'START'], ['namazu_after', 'MIDDLE'], ['tengu_after', 'PART TWO']], ['e5_after', 'The End of the...']],
  ['every piece points at Aiko', [['daruma_after', 'points at me'], ['m1_before', 'It pointed at Aiko'], ['namazu_after', 'points at me again']], ['e5_after', 'always points at you']],
  ['the carts want the parcel', [['w4_before', 'rolled backwards'], ['parcel_before', 'leaning closer'], ['ring_after', 'jumped in after it'], ['conquer_after', 'luggage']], ['last_after', 'The carts follow the needle']],
  ['the road is round', [['w1_after', 'my hat on it'], ['w3_after', 'teacup'], ['m5_after', 'loop']], ['last_after', 'A round one']],
  ['the narrator was there', [['m1_before', 'I was there'], ['w4_after', 'Not important'], ['e3_before', 'It has an end']], ['last_before', 'That is your voice']],
  ['the thief talks like a book', [['m2_after', 'said the masked stranger'], ['m4_after', 'he said," he said'], ['namazu_after', 'Good voice']], ['last_before', 'cried the masked thief']],
  ['one hand wrote all the signs', [['m4_before', 'Beautiful handwriting'], ['tengu_before', 'Beautiful handwriting']], ['last_before', 'your handwriting']],
  ['somebody cannot count', [['m4_before', 'Three.'], ['fork_after', 'Sign four of three']], ['e3_before', 'That is correct']],
  ['wrong bird', [['w1_before', 'the stork'], ['e1_before', 'the heron']], ['last_after', 'Stork Post']],
  ['the white bird waves', [['w4_after', 'white bird'], ['e2_after', 'PARCEL?']], ['last_after', 'I waved at you']],
  ['they hear the narrator', [['w4_after', 'Drive on'], ['last_before', 'Aiko the goose']], ['last_before', 'The whole time']],
  ["Goro's old lady", [['bump_after', 'dumpling at me'], ['parcel_after', 'an arm like that']], ['e4_before', 'Oh.']],
  ["Ren's noodle shop", [['w1_before', 'noodle shop'], ['parcel_before', 'onions'], ['w5_after', 'Never open']], ['e3_after', 'I only went out for onions']],
  ["Ryo's key, and the ugly roof", [['m3_before', 'I have the key'], ['namazu_after', 'How ugly']], ['last_end', 'take back "ugly"']],
  ['Ryo was a fish once', [['m3_before', 'never a fish']], ['e5_before', 'Little brother']],
  ['dinner is at the sea', [['w3_before', 'Dinner is there']], ['e5_before', 'Dinner is ready']],
  ["Ponta's first map was right", [['w2_after', 'your face'], ['w2_after', 'looks a lot like me'], ['m5_after', 'two ears']], ['last_end', 'The road IS my face']],
  ['the tea', [['w1_before', 'before the tea is cold']], ['last_end', 'Your tea is cold']],
  ['the shortcut', [['w1_before', 'Mine says it is left']], ['last_end', 'knows a shortcut']],
];
ok('every clue is planted before it pays off', () => {
  const order = every.map(([id, w]) => `${id}_${w}`), find = ([k, t]) => { assert.ok(texts.get(k)?.some((l) => l.includes(t)), `${k}: "${t}"`); return order.indexOf(k); };
  for (const [name, plants, pay] of CLUES) { const p = find(pay); for (const q of plants) assert.ok(find(q) <= p, name); assert.ok(find(plants[0]) < p || plants.length > 1, name); } return CLUES.length + ' clues';
});

ok('shouts: at most four words, nobody is silent', () => {
  let n = 0; const need = ['start', 'pass', 'hit', 'hurt', 'blocked', 'swap', 'last', 'bump', 'bumped', 'off', 'fall', 'parcel', 'give', 'bang', 'fate', 'conquer', 'joined', 'free', 'win', 'lose', 'boss'];
  for (const r of ROSTER) for (const k of need) assert.ok(SHOUTS[r.id]?.[k], `${r.id} ${k}`); for (const b of ['daruma', 'namazu', 'tengu']) for (const k of ['start', 'attack', 'hurt', 'pass', 'win', 'lose']) assert.ok(SHOUTS[b][k], `${b} ${k}`);
  const seen = new Set(); for (const c in SHOUTS) for (const k of situations(c)) for (let i = 0; i < 160; i++) { const t = S.shout(c, k, i * 31 + 7); assert.ok(t && t.split(' ').length <= (k === 'joined' ? 6 : 4) && t.length <= 40 && !/[#—–]|\(\(|undefined/.test(t), `${c} ${k}: ${t}`); seen.add(c + t); n++; }
  assert.equal(S.shout('crane', 'nothing', 1), ''); assert.equal(S.shout('nobody', 'hit', 1), ''); return `${seen.size} different shouts`;
});
ok('no shout comes back within three races', () => {
  // One shout in eight seconds: about 14 a race. What happens how often is counted from races with six carts.
  const mix = [['hurt', 4], ['bump', 3], ['pass', 3], ['bumped', 1], ['last', 1], ['blocked', 1], ['start', 1]];
  for (const r of ROSTER) for (let seed = 1; seed < 30; seed++) { S.forget(); const said = []; for (let race = 0; race < 3; race++) for (const [k, n] of mix) for (let i = 0; i < n; i++) said.push(S.shout(r.id, k, seed * 1000 + said.length)); assert.equal(new Set(said).size, said.length, `${r.id} ${seed}: ${said.filter((t, i) => said.indexOf(t) !== i)}`); }
});
ok('signs: many, short, and new for a long time', () => {
  assert.ok(SIGNS.length >= 60); for (const l of [SIGNS, PROVERBS, MAPNOTES, NARRATOR]) { assert.equal(new Set(l).size, l.length); for (const t of l) assert.ok(t.length <= 90 && !bad.test(t) && !t.includes('#'), t); }
  const out = []; for (const kind of ['sign', 'proverb', 'map', 'narrator', 'endless', 'excuse', 'apology']) { S.forget(); const seen = []; for (let i = 0; i < 200; i++) { const t = S.sign(kind, i + 5); assert.ok(t && t.length <= 90 && !/[#—–]|\(\(/.test(t), t); if (i < 24) assert.ok(!seen.includes(t), `${kind}: ${t}`); seen.push(t); } out.push(`${kind} ${new Set(seen).size}`); }
  for (const k in GRAMMAR) for (const t of GRAMMAR[k]) for (const m of t.matchAll(/#(\w+)(\.\w+)?#/g)) assert.ok(GRAMMAR[m[1]], m[0]); S.forget(); const a = S.sign('sign', 42); S.forget(); assert.equal(S.sign('sign', 42), a); return out.join(', ');
});
ok('every road, mode and driver has its own words', () => {
  const roads = ['ring', 'eight', 'river', 'spine', 'glass', 'monkey', 'maple', 'petals', ...CUPS.flatMap((c) => c.roads)];
  for (const id of roads) assert.ok(ROADSAID[id]?.signs.length >= 2 && ROADSAID[id].excuses.length >= 2, id);
  for (const id in LAYOUTS) assert.ok(ROADSAID[id], id);
  for (const id in MODES) assert.ok(MODESAID[id]?.signs.length && MODESAID[id].excuses.length >= 2 && MODESAID[id].brags.length >= 2, id);
  for (const r of ROSTER) assert.ok(WHOSAID[r.id]?.excuses.length >= 3 && WHOSAID[r.id].brags.length >= 3, r.id);
  let n = 0; for (const set of [ROADSAID, MODESAID, WHOSAID]) for (const v of Object.values(set)) for (const l of Object.values(v).flat()) { assert.ok(l.length <= 90 && !bad.test(l) && !l.includes('#'), `${l.length}: ${l}`); n++; }
  for (const r of ROSTER) for (const won of [true, false]) assert.ok(S.resultLine({ char: r.id, road: 'moon', mode: 'race', won, seed: 3 })); assert.ok(S.roadSign('moon', 'race', 3)); return n + ' lines';
});
ok('size', () => `${(code.length / 1024).toFixed(0)} KB added to the page (${(gzipSync(code).length / 1024).toFixed(0)} KB zipped)`);
