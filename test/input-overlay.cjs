// Real touches, keys and a mocked gamepad in Chromium. Run: node test/input-overlay.cjs [screenshot folder]
const { chromium } = require('playwright'), { buildSync } = require('esbuild'), assert = require('assert/strict'), fs = require('fs'), path = require('path');
const OUT = process.argv[2] || '/tmp/input'; fs.mkdirSync(OUT, { recursive: true });
const js = buildSync({ stdin: { contents: `import {Input} from './src/input.js'; import {Sim,DT} from './src/sim.js'; import {Track} from './src/track.js'; Object.assign(window,{Input,Sim,DT,Track});`, resolveDir: path.join(__dirname, '..') }, bundle: true, write: false, format: 'iife' }).outputFiles[0].text;
const shot = process.env.SHOT || '', bg = fs.existsSync(shot) ? `url(data:image/png;base64,${fs.readFileSync(shot).toString('base64')}) center/cover` : '#5d6f9a';
const page0 = `<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>html,body{margin:0;height:100%;overflow:hidden;font-family:'DejaVu Serif',serif}#app{position:fixed;inset:0;background:${bg}}</style><div id="app"></div><script>${js}</script><script>
window.log=[]; window.vib=[]; navigator.vibrate=(v)=>{vib.push(v);return true};
window.pads=[]; navigator.getGamepads=()=>pads; window.pad=(o={})=>{ const b=Array.from({length:17},(_,i)=>({pressed:(o.b||[]).includes(i),value:(o.b||[]).includes(i)?1:0})); pads=[{index:0,connected:true,mapping:'standard',id:'mock',axes:o.a||[0,0,0,0],buttons:b,vibrationActuator:{playEffect:(...a)=>{log.push('rumble');return Promise.resolve()}}}]; };
window.input=new Input(document.getElementById('app')); input.configure({pedals:false}); input.onNav(d=>log.push(d)); input.onPause(()=>log.push('pause')); input.onDevice(d=>log.push('dev:'+d));
window.st={ki:1,skCool:0,act:0,gift:null,giftRolling:false,drift:false,charge:0,confuse:0};
(function f(){ window.s={...input.sample()}; input.touchState(st); requestAnimationFrame(f); })();</script>`;
fs.writeFileSync(OUT + '/page.html', page0); const URL0 = 'file://' + path.resolve(OUT, 'page.html');
let n = 0; const ok = (name) => { n++; console.log('ok  ', name); };
(async () => {
  const b = await chromium.launch();
  const phone = async (w = 850, h = 390) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.errs = errs;
    await p.goto(URL0); const c = await ctx.newCDPSession(p);
    p.t = (type, ...pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
    p.at = (id) => p.evaluate((k) => ({ ...input.at[k] }), id); p.s = async (ms = 70) => { await p.waitForTimeout(ms); return p.evaluate('s'); };
    await p.evaluate(`input.setMode('race')`); return p;
  };
  const no = (s, ...k) => k.forEach((q) => assert.equal(s[q], false, q));

  let p = await phone(), D = await p.at('drift'), B = await p.at('boost'), G = await p.at('gift'), A = await p.at('ability'), P = await p.at('pause');
  assert.equal(await p.evaluate('input.device'), 'touch');
  // sizes, spacing, all on screen
  const all = { D, B, G, A, P };
  assert.ok(G.r >= 42 && A.r >= 44, 'bigger gift and skill'); assert.equal(await p.evaluate('input.at.brake'), undefined); for (const [k, q] of Object.entries(all)) { assert.ok(q.r * 2 >= 56, k + ' target ' + q.r * 2); assert.ok(q.x - q.r >= 0 && q.x + q.r <= 850 && q.y - q.r >= 0 && q.y + q.r <= 390, k + ' on screen ' + JSON.stringify(q)); for (const [l, z] of Object.entries(all)) if (k < l) assert.ok(Math.hypot(q.x - z.x, q.y - z.y) >= q.r + z.r, k + l + ' overlap'); } ok('targets are at least 56 px and do not overlap');
  // steering starts where the thumb lands
  await p.t('touchStart', [1, 130, 200]); assert.equal((await p.s()).steer, 0);
  await p.t('touchMove', [1, 165, 210]); const half = (await p.s(200)).steer; assert.ok(half > 0.2 && half < 0.6, 'half ' + half);
  await p.t('touchMove', [1, 260, 210]); assert.ok((await p.s(200)).steer > 0.99);
  await p.t('touchMove', [1, 185, 210]); assert.ok((await p.s(200)).steer < 0.05, 'reversing answers at once');
  await p.t('touchMove', [1, 90, 200]); assert.ok((await p.s(200)).steer < -0.99);
  // second finger: drift, slide to boost, seam, off
  await p.t('touchStart', [1, 90, 200], [2, D.x, D.y]); let s = await p.s(); assert.ok(s.drift && s.steer < -0.99 && !s.boost && !s.gas);
  await p.t('touchMove', [1, 90, 200], [2, B.x, B.y]); s = await p.s(); assert.ok(s.boost && s.gas && !s.drift);
  const f = D.r / (D.r + B.r); await p.t('touchMove', [1, 90, 200], [2, D.x + (B.x - D.x) * f, D.y + (B.y - D.y) * f]); s = await p.s(); assert.ok(s.boost && s.drift, 'seam holds both');
  await p.t('touchMove', [1, 90, 200], [2, 600, 120]); s = await p.s(); no(s, 'boost', 'drift', 'gas'); assert.ok(s.steer < -0.99);
  await p.t('touchMove', [1, 90, 200], [2, G.x, G.y]); s = await p.s(); no(s, 'gift', 'ability'); // a slid thumb never fires a gift or a skill
  await p.t('touchEnd'); s = await p.s(250); no(s, 'gift', 'drift', 'boost'); assert.equal(s.steer, 0); ok('multi-touch steering, sliding between drift and boost, back to centre');
  // a fresh press on the seam takes the nearer button only
  const mid = (t) => [D.x + (B.x - D.x) * t, D.y + (B.y - D.y) * t]; await p.t('touchStart', [2, ...mid(f)]); s = await p.s(); assert.ok(s.boost !== s.drift, 'fresh press is one button'); await p.t('touchMove', [2, mid(f)[0] + 2, mid(f)[1]]); s = await p.s(); assert.ok(s.boost !== s.drift, 'jitter does not add the second'); await p.t('touchEnd'); ok('seam rule');
  // second finger, fifty times on GIFT and on SKILL, while the first steers
  await p.evaluate(`window.n={gift:0,ability:0};window.was={};(function g(){for(const k in n){if(s[k]&&!was[k])n[k]++;was[k]=s[k]}requestAnimationFrame(g)})();st.gift='turbo'`); await p.waitForTimeout(60);
  await p.t('touchStart', [1, 130, 200]); await p.t('touchMove', [1, 200, 200]);
  for (let i = 0; i < 50; i++) for (const q of [G, A]) { await p.t('touchStart', [1, 200, 200], [2, q.x, q.y]); await p.waitForTimeout(50); await p.t('touchEnd', [2, q.x, q.y]); await p.waitForTimeout(50); }
  s = await p.s(150); assert.deepEqual(await p.evaluate('[n.gift,n.ability,input.ptr.size]'), [50, 50, 1]); no(s, 'gift', 'ability'); assert.ok(s.steer > 0.5); await p.t('touchEnd'); ok('second finger: 50 of 50 on GIFT and SKILL, always lets go');
  // aim by sliding on GIFT: fires on release, with the direction
  await p.evaluate(`st.gift='temari';n.gift=0;window.aims=[];(function g(){if(s.gift&&aims.at(-1)!==s.aim)aims.push(s.aim);if(!s.gift&&aims.length&&aims.at(-1)!==null)aims.push(null);requestAnimationFrame(g)})()`); await p.waitForTimeout(80);
  for (const [dy, want] of [[-40, 1], [40, -1], [0, 0]]) {
    await p.evaluate('aims.length=0'); await p.t('touchStart', [2, G.x, G.y]); await p.t('touchMove', [2, G.x, G.y + dy]); s = await p.s(); no(s, 'gift'); assert.equal(await p.evaluate('input.aimDir'), want);
    if (want === 1) await p.screenshot({ path: OUT + '/overlay-aim.png' });
    await p.t('touchEnd'); await p.waitForTimeout(100); assert.equal(await p.evaluate('aims[0]'), want, 'aim ' + want); assert.equal(await p.evaluate('input.aimDir'), null);
  }
  await p.evaluate('n.gift=0'); await p.t('touchStart', [2, G.x, G.y]); await p.t('touchCancel'); await p.waitForTimeout(120); assert.equal(await p.evaluate('n.gift'), 0, 'cancel fires nothing'); assert.equal(await p.evaluate('input.ptr.size'), 0);
  await p.t('touchStart', [2, G.x, G.y]); await p.t('touchMove', [2, G.x + 30, G.y]); await p.waitForTimeout(40); await p.evaluate(`input.el.releasePointerCapture([...input.ptr.keys()][0])`); await p.t('touchMove', [2, G.x - 30, G.y]); await p.waitForTimeout(80); assert.equal(await p.evaluate('input.ptr.size'), 0, 'lost capture lets go'); await p.t('touchEnd'); await p.evaluate('st.gift=null'); ok('gift aim up, down, tap; cancel and lost capture');
  await p.evaluate(`input.accept('gift');input.deny('ability');vib.length=0;input.deny('boost')`); ok('accept and deny feedback');
  // cancel, blur, hidden, mode change
  for (const how of ['cancel', 'blur', 'hidden', 'mode']) {
    await p.t('touchStart', [1, 130, 200], [2, B.x, B.y]); await p.t('touchMove', [1, 200, 200], [2, B.x, B.y]); s = await p.s(); assert.ok(s.boost && s.steer > 0.5);
    if (how === 'cancel') await p.t('touchCancel'); if (how === 'blur') await p.evaluate(`dispatchEvent(new Event('blur'))`);
    if (how === 'hidden') await p.evaluate(`Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden`);
    if (how === 'mode') await p.evaluate(`input.setMode('menu');input.setMode('race')`);
    s = await p.s(300); no(s, 'boost', 'gas'); assert.equal(s.steer, 0, how); assert.equal(await p.evaluate('input.ptr.size'), 0); if (how !== 'cancel') await p.t('touchEnd');
  } ok('nothing sticks after cancel, blur, hidden page or a mode change');
  // a tap between two samples is not lost
  await p.evaluate(`window.seen=0;(function g(){if(s.ability)seen++;requestAnimationFrame(g)})()`); await p.t('touchStart', [5, A.x, A.y]); await p.t('touchEnd'); await p.waitForTimeout(120); assert.ok(await p.evaluate('seen>=1&&seen<8')); ok('quick taps register');
  await p.evaluate('log.length=0'); await p.t('touchStart', [5, P.x, P.y]); await p.t('touchEnd'); await p.waitForTimeout(40); assert.deepEqual(await p.evaluate('log'), ['pause']); ok('pause button');
  assert.ok(await p.evaluate('vib.length>0')); await p.evaluate(`vib.length=0;input.vibration=false;input.rumble(1,50)`); assert.equal(await p.evaluate('vib.length'), 0); await p.evaluate(`input.vibration=true;input.rumble(1,50)`); assert.deepEqual(await p.evaluate('vib'), [50]); ok('vibration respects the option');
  // keys hide the overlay, a finger brings it back
  await p.evaluate('log.length=0'); await p.keyboard.down('KeyD'); await p.waitForTimeout(260); assert.equal(await p.evaluate(`getComputedStyle(input.el).visibility`), 'hidden'); await p.keyboard.up('KeyD');
  await p.t('touchStart', [7, 150, 220]); await p.t('touchMove', [7, 230, 220]); assert.ok((await p.s(200)).steer > 0.9, 'first touch already steers'); await p.t('touchEnd'); assert.deepEqual(await p.evaluate('log'), ['dev:keys', 'dev:touch']); assert.equal(await p.evaluate(`getComputedStyle(input.el).visibility`), 'visible'); ok('switches device on last use');

  // arranging: a drag moves a button, it is saved per orientation, and stays put
  await p.evaluate(`input.setMode('menu'); input.onArrange=(v)=>{window.saved=v}; input.arrange(true)`); const g0 = await p.at('gift'); await p.t('touchStart', [9, g0.x, g0.y]); await p.t('touchMove', [9, g0.x - 120, g0.y - 40]); await p.t('touchEnd'); await p.waitForTimeout(40);
  const g1 = await p.at('gift'); assert.ok(Math.abs(g1.x - (g0.x - 120)) < 2 && Math.abs(g1.y - (g0.y - 40)) < 2, 'moved'); assert.ok(await p.evaluate('!!saved.land.gift')); await p.evaluate('input.arrange(false); input.configure({touchPos:saved})'); assert.ok(Math.abs((await p.at('gift')).x - g1.x) < 2); await p.evaluate(`input.configure({touchPos:{}}); input.setMode('race')`); ok('buttons can be dragged and stay put');

  // looks
  await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/overlay-idle.png' });
  const look = async (name, st, touches = []) => { await p.evaluate((o) => Object.assign(st, { ki: 1, skCool: 0, act: 0, bufGift: 0, bufSk: 0, giftName: '', gift: null, giftRolling: false, drift: false, charge: 0, confuse: 0, giftN: 0 }, o), st); if (touches.length) { await p.t('touchStart', ...touches.map(([i, x, y, x0]) => [i, x0 ?? x, y])); await p.t('touchMove', ...touches.map(([i, x, y]) => [i, x, y])); } await p.waitForTimeout(260); await p.screenshot({ path: `${OUT}/overlay-${name}.png` }); if (touches.length) await p.t('touchEnd'); };
  await look('drift', { drift: true, charge: 0.5, ki: 1.4, gift: 'temari', giftN: 3, giftName: 'Temari' }, [[1, 215, 250, 160], [2, D.x, D.y]]);
  await look('gold', { drift: true, charge: 0.84, ki: 2.4, gift: 'rocket', giftName: 'Rocket' }, [[1, 95, 250, 160], [2, D.x, D.y]]);
  await look('empty', { ki: 0 }); await look('full', { ki: 3, gift: 'turbo', giftN: 3, confuse: 1, bufSk: 0.3 }); await look('mochi', { gift: 'mochi', ki: 0.5, bufGift: 0.3 }); await look('shield', { gift: 'gong' });
  assert.equal(await p.evaluate(`document.querySelectorAll('.gift .g.show').length`), 1);
  const writes = await p.evaluate(async () => { let k = 0; const m = new MutationObserver((l) => (k += l.length)); m.observe(input.el, { subtree: true, attributes: true }); await new Promise((r) => setTimeout(r, 300)); m.disconnect(); return k; }); assert.equal(writes, 0); ok('a steady state writes nothing to the page');
  await p.evaluate(`input.configure({touchLayout:'buttons'})`); const L = await p.at('left'), R = await p.at('right'); assert.ok(L.r >= 28 && L.x < R.x);
  await p.t('touchStart', [1, R.x, R.y]); assert.ok((await p.s(260)).steer > 0.99); await p.t('touchMove', [1, L.x, L.y]); assert.ok((await p.s(320)).steer < -0.99); await look('buttons', { ki: 1 }); await p.t('touchEnd'); assert.equal((await p.s(250)).steer, 0); ok('arrow layout');
  await p.evaluate(`input.configure({touchLayout:'slider',lefty:true,touchScale:1.2,sens:1.3})`); D = await p.at('drift'); assert.ok(D.x < 200); await p.t('touchStart', [1, 700, 250], [2, D.x, D.y]); await p.t('touchMove', [1, 760, 250], [2, D.x, D.y]); s = await p.s(200); assert.ok(s.steer > 0.9 && s.drift); await look('lefty', {}); await p.t('touchEnd'); ok('lefty, scale and sensitivity');
  for (const sc of [0.75, 1.35]) { await p.evaluate(`input.configure({lefty:false,touchScale:${sc},sens:1})`); const bad = await p.evaluate(`Object.entries(input.at).filter(([k,q])=>q.r<28||q.x-q.r<0||q.x+q.r>850||q.y-q.r<0||q.y+q.r>390).map(e=>e[0])`); assert.deepEqual(bad, [], 'scale ' + sc); await look('scale' + sc, {}); } ok('smallest and largest scale stay on screen');
  // tilt: slider until the sensor speaks, then the phone is the wheel
  await p.evaluate(`input.configure({touchLayout:'tilt',touchScale:1});window.tilt=(b,g)=>dispatchEvent(Object.assign(new Event('deviceorientation'),{beta:b,gamma:g,alpha:0}));Object.defineProperty(screen.orientation,'angle',{value:90,configurable:true})`);
  await p.t('touchStart', [1, 150, 250]); await p.t('touchMove', [1, 230, 250]); assert.ok((await p.s(200)).steer > 0.9, 'slider still works without a sensor'); await p.t('touchEnd'); await p.waitForTimeout(200);
  await p.evaluate(`window.tv=[2,-50];setInterval(()=>tilt(...tv),30)`); assert.ok(Math.abs((await p.s(300)).steer) < 0.02, 'neutral is where you hold it'); await p.evaluate('tv=[28,-50]'); assert.ok((await p.s(400)).steer > 0.95); await p.evaluate('tv=[-20,-50]'); assert.ok((await p.s(400)).steer < -0.6); await look('tilt', {}); ok('tilt steering with slider fallback');
  assert.deepEqual(p.errs, []);

  // the real race logic, driven by thumbs
  p = await phone(); D = await p.at('drift'); B = await p.at('boost');
  await p.evaluate(`window.ev=[];window.sim=new Sim({track:new Track('eight',false),mode:'trial',racers:[{char:'crane',kind:'human',assist:.75,autoGas:true}]});sim.t=-1;let last=performance.now(),acc=0;(function f(now){acc+=Math.min(.1,(performance.now()-last)/1000);last=performance.now();const i=input.sample(),h=sim.human();while(acc>DT){acc-=DT;Object.assign(h.in,i);sim.step();for(const e of sim.events)ev.push(e.type);sim.events.length=0}input.touchState({drift:!!h.drift,charge:h.charge,ki:h.ki??1,skCool:h.skCool,act:h.act,gift:h.gift,giftN:h.giftN});requestAnimationFrame(f)})()`);
  await p.waitForFunction('sim.t>-0.28', null, { polling: 5 }); await p.t('touchStart', [2, B.x, B.y]); await p.waitForFunction('sim.t>1'); assert.ok(await p.evaluate(`ev.includes('rocketstart')`), 'rocket start'); await p.t('touchEnd');
  await p.waitForFunction('sim.human().v>50'); await p.t('touchStart', [1, 150, 250]); await p.t('touchMove', [1, 185, 250]); await p.waitForTimeout(150); await p.t('touchStart', [1, 185, 250], [2, D.x, D.y]); await p.waitForFunction('sim.human().charge>0.79', null, { polling: 5, timeout: 5000 }); await p.t('touchEnd', [2, D.x, D.y]); assert.ok(!(await p.s(150)).drift && await p.evaluate(`input.ptr.size===1`), 'one finger lifts, the other stays'); const evs = await p.evaluate('ev'); assert.ok(evs.includes('driftgold'), evs.join()); await p.t('touchEnd'); ok('rocket start and a gold drift by thumb in the real simulation');

  p = await phone(390, 844); const cl = await p.evaluate('Object.entries(input.at)'); for (const [k, q] of cl) assert.ok(q.r >= 28 && q.x - q.r >= 0 && q.x + q.r <= 390 && q.y + q.r <= 844, 'portrait ' + k); await p.t('touchStart', [1, 100, 500]); await p.t('touchMove', [1, 180, 500]); assert.ok((await p.s(200)).steer > 0.9); await p.t('touchEnd'); await p.screenshot({ path: OUT + '/overlay-portrait.png' }); ok('portrait works');
  p = await phone(667, 375); assert.ok(await p.evaluate(`Object.values(input.at).every(q=>q.r>=28&&q.x-q.r>=0&&q.y-q.r>=0)`)); await p.screenshot({ path: OUT + '/overlay-small.png' }); ok('small phone');

  // pedals: GAS is held, one thumb rolls from it to its neighbours and hops to GIFT and SKILL
  for (const [w, h, name] of [[850, 390, 'land'], [390, 844, 'port'], [667, 375, 'small'], [360, 640, 'smallport']]) for (const lefty of [false, true]) for (const touchLayout of ['slider', 'buttons']) {
    p = await phone(w, h); await p.evaluate((o) => input.configure(o), { pedals: true, lefty, touchLayout });
    const bad = await p.evaluate(`(()=>{const A=Object.entries(input.at),{w,h}=input.box,o=[];if(!input.at.gas||!input.at.brake)o.push('no pedals');A.forEach(([k,a],i)=>{if(a.r<28||a.x-a.r<0||a.x+a.r>w||a.y-a.r<0||a.y+a.r>h)o.push(k+' off');for(const [j,b] of A.slice(0,i))if(Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r)o.push(k+' on '+j)});return o})()`); assert.deepEqual(bad, [], [name, lefty, touchLayout].join(' '));
    await p.screenshot({ path: `${OUT}/pedals-${name}${lefty ? '-lefty' : ''}${touchLayout === 'buttons' ? '-arrows' : ''}.png` }); await p.context().close();
  } ok('pedal layouts fit every screen, right and left handed');
  p = await phone(); await p.evaluate('input.configure({pedals:true})'); const Q = {}; for (const id of ['gas', 'brake', 'drift', 'boost', 'gift', 'ability']) Q[id] = await p.at(id); const to = (id) => p.t('touchMove', [2, Q[id].x, Q[id].y]);
  no(await p.s(250), 'gas', 'brake'); await p.t('touchStart', [2, Q.gas.x, Q.gas.y]); s = await p.s(); assert.ok(s.gas); no(s, 'brake', 'drift', 'boost'); await to('drift'); s = await p.s(); assert.ok(s.gas && s.drift); await to('boost'); s = await p.s(); assert.ok(s.gas && s.boost && !s.drift);
  await to('gas'); await to('brake'); s = await p.s(); assert.ok(s.brake && !s.gas); await to('gas'); s = await p.s(); assert.ok(s.gas && !s.brake); await p.t('touchMove', [2, Q.gas.x - 60, 20]); assert.ok((await p.s()).gas, 'a thumb that rolls off keeps the pedal'); await p.t('touchEnd'); no(await p.s(260), 'gas'); ok('a thumb rolls between the pedals');
  await p.t('touchStart', [2, 846, 386]); assert.ok((await p.s()).gas, 'the very corner is GAS'); await p.t('touchEnd'); await p.t('touchStart', [2, Q.ability.x, Q.ability.y]); s = await p.s(400); assert.ok(s.ability && s.gas, 'a hop to SKILL keeps the gas'); await p.t('touchEnd'); await p.waitForTimeout(700);
  await p.t('touchStart', [2, Q.ability.x, Q.ability.y]); s = await p.s(); assert.ok(s.ability); no(s, 'gas'); await p.t('touchEnd'); ok('hops keep the gas, a press from rest does not'); assert.deepEqual(p.errs, []);

  /* desktop */
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(URL0); p.s = async (ms = 60) => { await p.waitForTimeout(ms); return p.evaluate('s'); };
  assert.equal(await p.evaluate('input.device'), 'keys'); await p.evaluate(`input.setMode('race')`); assert.equal(await p.evaluate(`getComputedStyle(input.el).pointerEvents`), 'none');
  await p.evaluate(`window.tr=[];(function g(){tr.push(s.steer);requestAnimationFrame(g)})()`); await p.keyboard.down('KeyD'); await p.waitForTimeout(400); const tr = await p.evaluate('tr'); assert.ok(tr.some((v) => v > 0.1 && v < 0.5) && tr.some((v) => v > 0.5 && v < 0.95) && tr.at(-1) === 1, 'ramps');
  await p.keyboard.down('KeyA'); assert.equal((await p.s(250)).steer, 0); await p.keyboard.up('KeyD'); assert.equal((await p.s(300)).steer, -1); await p.keyboard.up('KeyA'); assert.equal((await p.s(200)).steer, 0); ok('keys ramp, opposite keys cancel');
  for (const [k, a] of [['KeyW', 'gas'], ['ArrowUp', 'gas'], ['KeyS', 'brake'], ['Space', 'drift'], ['ShiftLeft', 'boost'], ['ShiftRight', 'boost'], ['KeyE', 'gift'], ['KeyX', 'gift'], ['KeyQ', 'ability'], ['KeyC', 'ability']]) { await p.keyboard.down(k); s = await p.s(); assert.ok(s[a], k); await p.keyboard.up(k); s = await p.s(80); no(s, a); } ok('every key does its job');
  await p.evaluate('log.length=0'); await p.keyboard.press('Escape'); await p.keyboard.press('KeyP'); assert.deepEqual(await p.evaluate('log'), ['pause', 'pause']); await p.keyboard.down('ShiftLeft'); await p.evaluate(`dispatchEvent(new Event('blur'))`); no(await p.s(), 'boost'); await p.keyboard.up('ShiftLeft'); ok('pause keys, blur lets go');
  await p.evaluate(`log.length=0;input.setMode('menu')`); for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'KeyD', 'Enter', 'Escape']) await p.keyboard.press(k); assert.deepEqual(await p.evaluate('log'), ['up', 'down', 'left', 'right', 'ok', 'back']);
  await p.evaluate(`log.length=0;document.body.insertAdjacentHTML('beforeend','<input id=q style="position:fixed;z-index:99">');q.focus()`); await p.keyboard.type('was d'); assert.equal(await p.evaluate('q.value'), 'was d'); assert.deepEqual(await p.evaluate('log'), []); await p.evaluate('q.remove()');
  await p.evaluate(`window.onceRace=()=>input.setMode('race');input._nav.push(d=>{if(d==='ok')onceRace()})`); await p.keyboard.down('Space'); no(await p.s(), 'drift'); await p.keyboard.up('Space'); await p.waitForTimeout(40); await p.keyboard.down('Space'); assert.ok((await p.s()).drift); await p.keyboard.up('Space'); ok('menu keys, typing is left alone, the OK press does not leak into the race');
  // gamepad
  await p.evaluate(`log.length=0;pad();dispatchEvent(new Event('gamepadconnected'))`); await p.waitForTimeout(60); await p.evaluate(`pad({a:[.1,0]})`); assert.equal((await p.s()).steer, 0); assert.equal(await p.evaluate('input.device'), 'keys');
  await p.evaluate(`pad({a:[1,0]})`); assert.equal((await p.s()).steer, 1); assert.equal(await p.evaluate('input.device'), 'pad'); await p.evaluate(`pad({a:[-.6,0]})`); s = await p.s(); assert.ok(s.steer < -0.2 && s.steer > -0.6);
  for (const [i, a] of [[0, 'gas'], [7, 'gas'], [6, 'brake'], [1, 'drift'], [5, 'drift'], [2, 'boost'], [3, 'gift'], [4, 'ability']]) { await p.evaluate(`pad({b:[${i}]})`); s = await p.s(); assert.ok(s[a], a); await p.evaluate('pad()'); no(await p.s(80), a); }
  await p.evaluate(`pad({b:[15]})`); assert.equal((await p.s(300)).steer, 1); await p.evaluate(`pad();log.length=0`); await p.waitForTimeout(40); await p.evaluate(`pad({b:[9]})`); await p.waitForTimeout(60); assert.deepEqual(await p.evaluate('log'), ['pause']); await p.evaluate(`input.rumble(.5,50)`); assert.equal(await p.evaluate('log.pop()'), 'rumble');
  await p.evaluate(`input._nav.length=1;log.length=0;input.setMode('menu')`); await p.waitForTimeout(60); assert.deepEqual(await p.evaluate('log'), [], 'held Start does not press OK'); await p.evaluate(`pad({b:[13]})`); await p.waitForTimeout(200); assert.deepEqual(await p.evaluate('log'), ['down']); await p.waitForTimeout(600); const reps = await p.evaluate('log.length'); assert.ok(reps >= 3 && reps <= 6, 'repeats ' + reps);
  await p.evaluate(`pad();log.length=0`); await p.waitForTimeout(40); await p.evaluate(`pad({b:[0]})`); await p.waitForTimeout(300); await p.evaluate(`pad({b:[1]})`); await p.waitForTimeout(60); assert.deepEqual(await p.evaluate('log'), ['ok', 'back']); await p.evaluate(`pad();input.setMode('race');log.length=0`); await p.waitForTimeout(50); await p.evaluate(`pads=[];dispatchEvent(new Event('gamepaddisconnected'))`); await p.waitForTimeout(50); assert.deepEqual(await p.evaluate('log'), ['pause']); ok('gamepad: deadzone, buttons, edges, repeat, unplugging pauses');
  assert.deepEqual(errs, []); await b.close(); console.log(n, 'groups passed, screenshots in', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
