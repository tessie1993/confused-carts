// One art module under standard light. node test/bench.mjs src/look/plants.js /tmp/out- [print] [q] [1280x720]
import { build } from 'esbuild';
import { createRequire } from 'module';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright'), [, , mod, pre, print = 'sunset', q = '2', size = '1280x720'] = process.argv, [w, h] = size.split('x').map(Number), f = path.resolve(mod);
const r = await build({ entryPoints: [new URL('./bench/page.js', import.meta.url).pathname], bundle: true, format: 'iife', write: false, loader: { '.css': 'text' }, plugins: [{ name: 'm', setup(b) { b.onResolve({ filter: /^MODULE$/ }, () => ({ path: f })); } }] });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !m.text().includes('ReadPixels'))) console.log(m.text().slice(0, 1500)); });
await p.setContent('<body style="margin:0;overflow:hidden">'); await p.addScriptTag({ content: r.outputFiles[0].text });
const names = await p.evaluate(([a, b, c, d]) => window.run(a, b, c, d), [print, +q, w, h]);
for (let i = 0; i < names.length; i++) { console.log(JSON.stringify(await p.evaluate((i) => window.shot(i), i))); await p.screenshot({ path: `${pre}${names[i]}.png` }); }
await b.close();
