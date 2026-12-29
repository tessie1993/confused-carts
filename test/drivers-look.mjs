// Contact sheets of the drivers. node test/drivers-look.mjs out.png '{"ids":["crane"],"views":["front","side"],"cell":[300,360],"q":2,"far":false,"face":{},"bend":{"armL":[1,0,0]},"cart":false,"print":"sunset"}' [out2.png '{...}' ...]
import { build } from 'esbuild';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright'), jobs = []; for (let i = 2; i < process.argv.length; i += 2) jobs.push([process.argv[i], JSON.parse(process.argv[i + 1] || '{}')]);
const r = await build({ entryPoints: [new URL('./bench/drivers.js', import.meta.url).pathname], bundle: true, format: 'iife', write: false, loader: { '.css': 'text' }, define: { __MUSIC_CODE__: '""' } }), b = await chromium.launch();
for (const [out, o] of jobs) {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'log' || m.type() === 'error' || (m.type() === 'warning' && !m.text().includes('ReadPixels'))) console.log(m.text().slice(0, 1800)); });
  await p.setContent('<body style="margin:0;overflow:hidden">'); await p.addScriptTag({ content: r.outputFiles[0].text }); const [w, h, info] = await p.evaluate((o) => window.run(o), o); await p.setViewportSize({ width: w, height: h }); await p.screenshot({ path: out }); console.log(out, JSON.stringify(info)); await p.close();
}
await b.close();
