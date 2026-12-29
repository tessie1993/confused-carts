# Confused Carts: shared contract
A 3D ukiyo-e arcade kart racer shipped as ONE offline HTML file (esbuild bundles `src/main.js` into `dist/confused-carts.html`). ES modules, plain JS, no frameworks, no network assets.
Read first: `src/roster.js` (carts, gifts, modes, rules), `src/sim.js` (race logic, events), `src/track.js` (LAYOUTS), `src/world.js` (PRINTS = time-of-day variations).
Palette: ink #141528, indigo #253050, vermilion #df3022, gold #ffba32, cream #fff1c9, sakura #ff95ae, water #429bbc.
Player is on an ANDROID PHONE (landscape, ~850x390 CSS px, notch, coarse pointer); desktop matters too. Portrait must not break.
Rules: write ONLY the files you own. Do not edit others' files; if you need a change, put it in your final report. Comments short. Build your own throwaway test page/bundle under /tmp/<yourname>/ (esbuild is in node_modules; Playwright is global: `require('playwright')` from a .cjs file, chromium.launch() with no options). Do not touch dist/. Do not publish, deploy or create accounts. Original work only: do not copy another game's text, layout or code.
Tone of in-game text: short, plain, playful English, with small kanji accents. No em dashes in player text.

## audio.js  (owner: AUDIO)
export class GameAudio { constructor(); unlock() /* call in a user gesture, repeatable */; volumes({master,music,sfx}) /*0..1*/;
 music(state, { track, print }) /* 'title'|'load'|'race'|'final'|'results'|'off' */;
 update(dt, {speed /*m/s 0..92*/, boosting, turbo, drift, charge, air, flood, heat, over, confuse, paused, char /*cart id*/});
 event(e, isMe, dist /*metres*/) /* sim events, see emit() calls in sim.js */; ui(name) /* 'move','ok','back','error','start','unlock','star' */; suspend(); resume(); }

## input.js  (owner: INPUT)
export class Input { constructor(root /*element for touch overlay*/); sample() -> {steer:-1..1,gas,brake,drift,boost,gift,ability}; 
 setMode('race'|'menu'|'off'); onNav(fn(dir)) /* 'up','down','left','right','ok','back' from keys+gamepad, menu mode only */; onPause(fn) /* Esc/P, gamepad Start, touch pause button; race mode */; onDevice(fn('touch'|'keys'|'pad'));
 device /*current*/; configure({touchLayout:'slider'|'buttons'|'tilt', touchScale, lefty, sens}); touchState({heat,over,ability,gift,giftRolling,drift,charge,confuse}) /* called every frame, keep it cheap */; rumble(strength 0..1, ms); vibration boolean; }
Keys: W/Up gas, S/Down brake, A D/Left Right steer, Space drift, Shift boost, E or X gift, Q or C ability. Pad: RT/A gas, LT brake, stick/dpad steer, B/RB drift, X boost, Y gift, LB ability.
Touch drives gas automatically (autoGas is set by main), so gas=true on touch only when the BOOST button is pressed (needed for the rocket start).

## store.js + campaign.js  (owner: INPUT)
store.js: export class Store /* localStorage key 'confused-carts', survives missing/blocked storage */ { options {master,music,sfx,quality:'auto'|'low'|'mid'|'high',look:'real'|'print',touchLayout,touchScale,lefty,sens,assist:0..1,shake:0..1,vibration,name}; set(key,val); 
 board(mode,track,mirror) -> sorted top 10 [{name,char,time,coins,place,date}]; submit({mode,track,mirror,name,char,time,coins,place}) -> {rank /*1..10 or null*/, best:boolean};
 ghost(track,mirror) / saveGhost(track,mirror,{time,char,data:Float32Array-able}); campaign {stars:{stageId:0..3}}; finishStage(id,stars)->newly unlocked stuff; unlocked(kind,id); reset(); }
campaign.js: CHAPTERS=[{id,no /*what the narrator claims*/,name,jp,intro,stages:[{id,name,jp,road /*wanted*/,fallback,track /*worked out: road, or fallback while road is not in LAYOUTS*/,print,mode,mirror,laps,level,rival,field?,boss? /*'daruma'|'namazu'|'tengu' or a list*/,twist?,teaches?,gives?,guess? /*numbers not measured yet*/,goals:[3 {text,test(result)}]}]}]; STAGES, stageById, nextStage, TEACH; judge(stage,result)->{stars,passed,goals:[bool]}. 24 stages, 5 chapters.
src/story/: what is said. scene(stageId,'before'|'after'|'end',memory)->{length,next(choice)->{who,mood,text,sfx?,choices?}|null}; sign(kind,seed); shout(char,situation,seed). Text in *.ink, compiled by build.mjs. Checks and the whole story to read: node test/story.mjs [read]
result = {place,total,time,best,laps:[..],coins,hits,falls,golds /*gold drifts*/,turbos,gifts,overheats,char,mode}

## ui.js, ui.css, logo.js, fonts.js  (owner: UI)
export class UI { constructor(root, api); show(screen,data); hide(); nav(dir) /* from Input */; hud(on); hudUpdate(h) /*every frame, minimal DOM writes*/; setTrack({points:[[x,z]..],start:0,name,jp}); count(n|'GO'); toast(text,{sub,kind:'gold'|'pink'|'bad'|'info'|'big'}); splat(kind /*'rice'|'ink'|'water'*/); }
api = { start(config), resume(), restart(), quit(), next(), option(key,val), sound(name), preview(cartId|null, rect?) /* main renders the 3D cart full-screen behind the menu; leave the left ~55% clear on the cart screen */, store, chapters, judge, net /*may be null*/ }
config = {kind:'quick'|'campaign'|'trial'|'online', stage?, track, mirror, print, mode, laps, char, level}
Screens: title (logo, tap to start), main menu, mode select, cart select (stats, ability, 3D behind), track+print select with a drawn mini map, campaign map + story dialogue before/after, options, leaderboard (local tab + online tab), online (quick match, create room, join by code) + lobby, pause, results (podium list, times, star goals, rank stamp, restart/next/quit), loading.
h (HUD) = {place,total,lap,laps,time,best,speed,heat,over,drift,charge,marks:{pink:[a,b],gold:[a,b]},gift,giftN,giftRolling,ability,abilityName,abilityJp,draft,turbo,confuse,rule:{name,text,left}|null,knock:secs|null,coins,mode,timeLeft|null,racers:[{i,place,f /*0..1 lap*/,col /*0xhex*/,me,name,out}],warn /*rocket incoming*/,touch}

## net.js, netplay.js, server/  (owner: NET)
net.js: export class Net { constructor(url|null); available; status; connect(name); quick({char}); create({track,print,mirror,mode,laps,char}) ; join(code,{char}); leave(); setChar(id); setReady(b); settings(obj) /*host*/; start() /*host*/; on(type,fn) ; submitScore({mode,track,mirror,name,char,time,coins}); board({mode,track,mirror})->Promise<[{name,char,time,coins}]> }
 events: 'room' {code,players:[{id,name,char,ready,host,me}],settings}, 'start' {seed,startIn /*ms*/,grid:[{id,name,char,kind:'human'|'remote'|'ai',skill}],settings}, 'left', 'closed', 'error' {message}
netplay.js: export class NetRace { constructor(net,startInfo); racers() -> Sim racer defs; attach(sim); beforeStep(); afterStep(); /* 20 Hz snapshots into r.net={d,x,h,v,psi,slipA,steer,age}, plus gameplay events */ detach(); }
