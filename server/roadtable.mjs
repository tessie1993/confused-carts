// Writes server/roadtable.js: what the server needs to know about the roads, without building them.
// Run it after a road or a sky changes: node server/roadtable.mjs      (test/net-unit.mjs tells you when.)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Track, LAYOUTS } from '../src/track.js';
import { CANNON } from '../src/roadkit.js';

export const PEAK = 92; // the fastest a cart goes on plain road, m/s
/** Seconds for one perfect lap: flat out all the way, the cannon or the current wherever there is one, every side road that is shorter. */
export function perfectLap(id) {
  const t = new Track(id), L = t.length, fast = new Uint8Array(L);
  for (const z of t.zones) if (z.type === 'cannon' || z.type === 'current') for (let s = Math.floor(z.s0); s < z.s1; s++) fast[((s % L) + L) % L] = 1;
  let s = 0; for (let i = 0; i < L; i++) s += 1 / (fast[i] ? CANNON.v : PEAK);
  for (const b of t.branches) s -= Math.max(0, b.s1 - b.s0 - b.len) / PEAK;
  return Math.floor(s * 10) / 10;
}
export function table() {
  const roads = {}; for (const id in LAYOUTS) if (!LAYOUTS[id].open) roads[id] = [new Track(id).length, perfectLap(id)];
  const src = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8'), block = src.slice(src.indexOf('export const PRINTS'), src.indexOf('\n};', src.indexOf('export const PRINTS')));
  return { roads, prints: [...block.matchAll(/^ {2}(\w+): \{/gm)].map((m) => m[1]) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { roads, prints } = table();
  writeFileSync(new URL('./roadtable.js', import.meta.url), `// Made by server/roadtable.mjs. Do not edit.\n// road: [lap length in metres, seconds for a perfect lap]\nexport const ROADS = {\n${Object.entries(roads).map(([k, v]) => `  ${k}: [${v.join(', ')}],`).join('\n')}\n};\nexport const PRINTS = [${prints.map((p) => `'${p}'`).join(', ')}];\n`);
  console.log(`${Object.keys(roads).length} roads, ${prints.length} skies`);
}
