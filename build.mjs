import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const here = path.dirname(fileURLToPath(import.meta.url));
const dev = process.argv.includes('--dev'), out = process.argv.find((a) => a.startsWith('--out='))?.slice(6) || 'dist/confused-carts.html';
// Until every module is written, missing ones become inert stand-ins.
const inert = `const P=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='then'?undefined:k in t&&k!=='name'?t[k]:P(), apply:()=>undefined, construct:()=>({})});`;
const stubs = {
  'ui.js': 'export class UI{constructor(r,a){} show(){} hide(){} nav(){} hud(){} hudUpdate(){} setTrack(){} count(){} toast(){} splat(){}}',
  'input.js': 'export class Input{constructor(){this.k={};this.device="keys";addEventListener("keydown",e=>this.k[e.code]=1);addEventListener("keyup",e=>this.k[e.code]=0)} sample(){const k=this.k;return{steer:(k.KeyD?1:0)-(k.KeyA?1:0),gas:!!k.KeyW,brake:!!k.KeyS,drift:!!k.Space,boost:!!k.ShiftLeft,gift:!!k.KeyE,ability:!!k.KeyQ}} setMode(){} onNav(){} onPause(){} onDevice(){} configure(){} touchState(){} rumble(){}}',
  'audio.js': 'export class GameAudio{unlock(){} volumes(){} music(){} update(){} event(){} ui(){} suspend(){} resume(){}}',
  'store.js': 'export class Store{constructor(){this.options={quality:"high",look:"real",assist:.6,shake:1,name:""}} set(k,v){this.options[k]=v} ghost(){return null} saveGhost(){} submit(){return{}} finishStage(){} }',
  'campaign.js': 'export const CHAPTERS=[];export const judge=()=>null;', 'net.js': 'export class Net{constructor(){this.available=false}}', 'netplay.js': 'export class NetRace{}',
};
const plug = { name: 'stub', setup(b) { b.onResolve({ filter: /^\.\/[\w]+\.js$/ }, (a) => { const f = path.join(a.resolveDir, a.path), n = path.basename(f); if (!fs.existsSync(f) && stubs[n]) { console.log('stand-in for', n); return { path: n, namespace: 'stub' }; } }); b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: stubs[a.path], loader: 'js' })); } };
// Story scenes are written in ink and go into the page compiled, so only the small player is shipped. Includes are pasted in first.
export const inkPlugin = { name: 'ink', setup(b) { b.onLoad({ filter: /\.ink$/ }, (a) => {
  const { Compiler } = createRequire(import.meta.url)('inkjs/full'), dir = path.dirname(a.path), errors = [], files = [a.path];
  const src = fs.readFileSync(a.path, 'utf8').replace(/^INCLUDE (.+)$/gm, (_, f) => { const p = path.join(dir, f.trim()); files.push(p); return fs.readFileSync(p, 'utf8'); });
  let json; try { json = new Compiler(src, { errorHandler: (text) => errors.push({ text }) }).Compile().ToJson(); } catch (e) { errors.push({ text: String(e.message || e) }); }
  return { contents: JSON.stringify(json || ''), loader: 'json', errors, watchFiles: files };
}); } };
// The music renderer goes into the page as text and is started from a blob: one file, no requests.
export async function musicCode({ format = 'iife', minify = !dev } = {}) { const r = await build({ absWorkingDir: here, entryPoints: ['src/music/worker.js'], bundle: true, minify, format, target: 'es2021', write: false, legalComments: 'none' }); return r.outputFiles[0].text; }
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const music = await musicCode();
  const r = await build({ entryPoints: ['src/entry.js'], bundle: true, minify: !dev, format: 'iife', target: 'es2021', write: false, legalComments: 'none', loader: { '.css': 'text', '.webp': 'dataurl' }, define: { __MUSIC_CODE__: JSON.stringify(music) }, plugins: [plug, inkPlugin] });
  let html = fs.readFileSync('src/index.html', 'utf8'); const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'); html = html.replace('/*JS*/', () => js);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html); console.log('built', out, (html.length / 1024).toFixed(0) + ' KB, music renderer', (music.length / 1024).toFixed(0) + ' KB');
}
