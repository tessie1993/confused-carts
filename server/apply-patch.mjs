// node server/apply-patch.mjs <path to sim.js>: applies the diff in sim-patch.md, does nothing if it is already in.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const file = process.argv[2] || 'src/sim.js';
if (/n\.xv/.test(fs.readFileSync(file, 'utf8'))) console.log('sim.js already has the online patch');
else { const d = fs.readFileSync(new URL('./sim-patch.md', import.meta.url), 'utf8').split('```diff\n')[1].split('```')[0]; process.stdout.write(execFileSync('patch', [file], { input: d })); }
