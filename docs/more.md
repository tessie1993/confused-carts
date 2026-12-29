# Bumping, twists, Bumper Ring, bosses, prizes: the shared contract
Read docs/sim-api.md first (fields and events that exist). Units: metres, seconds, m/s. Player text: short, plain, no em dashes. Everything in code, no assets, no new libraries.
Why (research): a bump must pay (Burnout takedowns fill boost), bumped carts become the weapon (Burnout Revenge), bumping also defends (F-Zero 99), one big surprise per race (Sonic CrossWorlds rings), a prize after nearly every race (Kirby Air Riders checklist), nothing random or for sale, being hit again and again is what players hate most.

## 1 Shove (src/bump.js, owner: BUMP)
**Verb:** a quick tap on DRIFT (released within 0.2 s, on the ground, v > 20). No new button. Dir = sign(steer) if |steer| > 0.22, else towards the nearest cart within 9 along and 9 across, else the last steered side. Free, rest 1.1 s. Held DRIFT is a drift as before. A tap during a rest does nothing.
**Fields:** r.shove > 0 (0.28 -> 0) dashing, r.shoveDir -1|1, r.shoveCool s, r.wob > 0 wobbling after a bump (steering x0.45, no spin, still driving), r.bumpBy index or -1 and r.bumpFor > 0 (1.5 -> 0) who is to be paid for what happens next, r.bumpSafe > 0 (1.2 -> 0) no second bump, r.bumps count given, r.bumpsIn count taken, r.bumper key.
**Dash:** about 5 m sideways, small roll. While r.shove > 0 you are safe from boss waves and kettle or gong pushes (dodge).
**Contact:** in a dash, other cart within 4.8 along and 3.4 across -> `sim.bumped(o, by, dir, power, n)`. Only the device that drives o decides (`o.local`). Effect: vx += dir x 30 x power x mass ratio (clamped 0.6..1.5), v x 0.94, r.wob 0.45, drift ends without penalty words. No `hits++`, no mercy 3 s, no ki loss.
**Pay (attacker, through gain):** bump 0.15 'bump'; a bumped cart that runs into another within 0.8 s bumps that one too (power x0.8, n+1): +0.10 and "Double bump", "Triple bump"...; it hits the rail: +0.10 "Pinball"; it falls off: +0.50 "Off you go!". Per victim at most once per 3 s full pay, after that a third (no farming).
**Answers:** both dash at each other: clash, both bounce, +0.05 each. Shield, stone kettle, horn: the attacker bounces off (vx -18, wob 0.3). From behind with a boost or turbo and dv > 14: a rear bump (victim wob 0.3, vx 14 to the open side; attacker keeps speed, +0.08).
**Fair:** nobody is bumped twice in 1.2 s; computer drivers together bump the human at most once per 6 s (nemesis and level > 0.75: 4 s), never in the first 20 s of the first race.
**Events:** shove {dir}, bumped {by, dir, n, power} (r = victim), clash {o}, pinball {by}, ringout {by}, parry {by} (bounced off a shield).
**Online:** flag bit 25 = dashing, 26 = wobbling; message `B` for bumped (victim's device sends it); `P` once at the start = [bumper, paint, horn] indexes of my cart. NET_V 3.
**Bumpers** (roster.js BUMPERS): sidegrades, never plain better. push, recoil (own bounce), guard (bumps on me x), wob, rest, chain, steal, round (radius: hits all round).

## 2 Twists (src/twists.js, owner: TWISTS)
**Hot parcel** (race, 4+ carts, not in the first race ever, once a race in the middle of the race): a crow drops a ticking parcel on the leader or second. `sim.parcel = null | {i holder, t left (14 -> 0), no: index it cannot go back to, noT, st 'fall'|'on'}`. Holding it: +4% top speed and +0.08 ki per s (that is the temptation). Any touch or bump passes it on (1.0 s no return). At 0: bang: holder `hit(r,'parcel',-1)` spin 0.9, carts within 9 m are bumped away. Events: parcel {to, from} , parceltick {left} each second under 5, parcelbang.
**Fork of fate** (race, laps >= 2, once): when the leader starts the last lap two gates stand 170 m on, left and right. `sim.fate = null | {s, a: rule, b: rule, pick: null|rule, by, t left}`. The first cart through chooses for everybody: 18 s of that rule. Host decides online (message `T`). Events: fate {s,a,b}, fatepick {by, rule}. Rules are drawn from a good list, never two of the same kind.
**New rules** (roster.js RULES): pinball "Pinball" every bump three times as strong; magnet "Magnets" carts pull at each other; hop "Hiccups" every cart hops on the beat every 1.6 s. Also in Total Confusion.
Both can be switched off (cfg.twists false: trial, coins, knockout, ring, boss races).

## 3 Bumper Ring (src/ring.js + layout 'ring' in track.js + look, owner: RING)
Mode `ring`, own arena only: a closed oval, length 430 to 520, half width 14, a floating sumo ring above the sea, no rails: `track.open = true`, past the edge you fall. Three lanterns each (`r.lives`), a fall costs one and puts you back in the middle, safe for 2 s. The outer edge breaks away 2 m every 20 s, with 3 s of warning (pure function of race time). At 0 lanterns out. Ends with one left or at 110 s: most lanterns, then most bumps. Who bumped you off gets +1 `r.score`. Gifts: only shield, gong, temari, turbo. No hazards. Computer drivers keep off the edge and hunt. HUD: lanterns and bumps instead of laps.

## 4 Bosses and new drivers (owner: ART models, then STORY)
Racers with `def.boss`: 'daruma' | 'namazu' | 'tengu'. Scale 1.7, mass 3, `r.masks` 5 -> 0: each bump of yours knocks one piece off (at most one per 1.5 s) and slows it by 1.2% for the rest of the race. Beat it by finishing first. One attack each, always announced 0.8 s ahead.
Daruma: leans, then swings across the road. Namazu, the giant catfish: thumps, a wave rolls along the road, dash or jump through it. Tengu: fan gusts from one side, and two paper copies of himself.
As playable drivers: see part 10.

## 5 Prizes (src/prizes.js, store.js, garage screen, owner: PRIZES)
The first six drivers, all roads, skies and modes stay open. Earned: bumpers, paints, horns, titles, six more drivers (part 10). No luck, no shop, no currency to grind.
`PRIZES = [{kind, id, name, how: 'Bump 10 rivals', test(stats) }]`, one shown as "next prize" with a progress bar after each race. `store.stats` counts bumps, chains, pinballs, ringouts, golds, wins, races, parcels passed, places, per mode and driver. `store.kit = {bumper, paint, horn}` and `store.fresh` (won, not yet looked at).

## 6 Confuse and Conquer (src/conquer.js, owner: CONQUER)
The joke: a confused driver can no longer tell whose side they are on, so they join yours.
**Muddle:** every cart has `r.muddle` 0..3, question marks circling the helmet. A bump of yours +1, a hit of yours (gift or skill) +1. One mark fades after 6 s without a new one.
**Conquer:** the third mark, and the cart is yours: `r.boss = i` (whose follower, -1 none), `r.bossT` 10 s in races, no limit in the mode. A paper flag with your face pops up on their cart, they shout something loyal and wrong ("Yes, boss! Who are you?").
**What followers do:** computer drivers line up behind you like ducklings, honk, soak up rockets aimed at you and bump whoever comes near you. A human follower keeps full control of their own cart (never take the controls away): they wear the flag, a banner says "You work for Ponta now. Bump anyone to quit", and Ponta gets a third of the ki they earn. One bump of yours on anybody sets you free.
**Chain:** conquer somebody who has followers and the whole queue changes sides. All five yours: "Grand Muddle", everybody honks, big ki.
**In races:** at most one queue of 3, 10 s each, not in the first race. **Mode conquer:** 120 s on a normal road, each follower brings `r.rice` +1 per s, own bump +1; most rice wins.
Fields: muddle, muddleT, boss, bossT, rice, gang (count). Events: muddle {by, n}, conquered {by, n}, freed {by, why: 'bump'|'time'|'stolen'}, grandmuddle. Online: victim's device decides, message `Q`.

## 7 Drivers: rig and moves (owners: RIG src/look/driver.js, MOVES src/look/moves.js)
Every driver becomes one smooth skinned mesh (THREE.SkinnedMesh, 4 weights, made in code, near and far detail) on the same skeleton. Seat origin = SEATP in beasts.js, forward -z, metres.
**Bones** (names are the contract): hips > spine > chest > neck > head > (jaw, crestL, crestR, hat); chest > armL > foreL > handL and armR > foreR > handR; hips > legL > shinL > footL and the same with R; hips > tail1 > tail2 > tail3 (may be tiny). Rest pose = seated, hands on the wheel at ten to two. Bone local axes: x right, y up, z back in rest pose for every bone (no per-bone rest rotation), so a rotation means the same on every driver.
**Face:** uniforms, not bones: `face = {lidL, lidR 0 open..1 shut, browL, browR -1 angry..1 surprised, mouth 0 shut..1 wide, smile -1..1, lookX, lookY -1..1, dizzy 0..1}` drawn on or moved in the mesh. The eyes and the mouth must read from 8 m behind and from the front in menus.
**driver.js exports** `buildDriver(charId, q) -> {mesh(near), far, bones: {name: Bone}, height, reach, sock: {hatTop, back, handL, handR}}` and `class DriverRig {constructor(charId, q); root; bones; face; setLod(far); dispose}`.
**moves.js exports** `class Moves {constructor(rig, char); play(name, {side, power}); update(t, dt, r); mood}`: layers = base (seated driving, breathing, road rumble) + steering and drifting body work + look (at rivals, back over the shoulder) + one-shot clip + face + springs (crest, tail, hat, scarf, jaw). Hands stay on the wheel rim by two-bone IK unless a clip takes one off. The wheel turns with the hands.
**Clips** (each driver has their own version where marked *): start_rev, nervous (countdown)*, throw, throw_back, land, hop, trick*(3 each), gold, turbo, bump (side), bumped (side), clash, hit, dizzy, sticky, stolen, laugh_at*, honk, look_back, wave_by, lose_place, take_place, cheer*, second, sulk*, idle_menu*, pick_me* (cart choice), salute (conquered), quit, skill_start*, skill_end*.
Examples to learn timing and poses from (CC0, reference only, do not ship files): /home/user/refs (KayKit: Cheer, Hit_A, Throw, Dodge_Left, Sit_Chair_Idle, Use_Item, Jump_Land...; rally drivers: sentar, comemorar, torcer, apontar). Read the curves out of the GLB files, note the anticipation, hit and settle times, then write our own keys for our own proportions.

## 8 Story tone (owner: STORY)
"Hilarious but confusing." The player must laugh and be pleasantly lost, but never lost about what to do next. Libraries: tracery-grammar for endless signs, excuses and shouts; ink (inkjs) for scenes with silly choices.

## 9 Twenty more roads (owners: one CUP agent per cup, SYSTEM for shared looks and skies, PICKER for menus, server, music)
Asked by the player: "Make 20 more tracks." Every road has ONE big idea you can say in five words, its own silhouette, its own trick of the road and at least two real choices. A road that only looks different is not done.

**Files.** Geometry: `src/roads/<cup>.js`, `export default { id: layout, ... }`, joined in `src/roads/index.js` (ROADS, CUPS `[{id, name, jp, roads: [ids]}]`). Stage set: `src/look/sets/<cup>.js`, `export default { id: { build*(ctx), dress(I, place, R, q) } }`, joined in `src/look/sets/index.js` (SETS). Touch nothing else unless your brief says so.

**Layout** = the format of track.js (nodes, branches, zones, place) plus
`print` home sky, `music` 'eight' | 'river' | 'spine' (bright, flowing, fierce) or the id of the cup (part 11), `more(m, L)` timed objects (frog, kettle, whale, kappa: use them where they fit the idea), and
`theme: { set: id, land: 0 harbour | 1 hills and piers of red wood | 2 mountain in cloud | 3 nothing automatic, ground: {sea, reach, hill, steep}, hr: free radius for the hero, seed, crowd: [5 colours], plants: {a, b, low, line, wild, tea?} (see look/planting.js), deck: road surface or (s) => surface, surfaces: [extra surface textures to prepare], hero: 'eight' | 'river' | 'spine' to borrow an old landmark, skip: ['hero','sea','lamps','marks' (torii and pagodas),'kites','gate','torii' (tunnel gates),'piers','strings','petals','dress'] }`.

**Road tricks** (src/roadkit.js; zone on the main road in `zones()` with s0, s1; on a side road in `b.zones` with f0, f1):
- `ice` slippery, drifts pay 1.5x ki. `low` low gravity (jumps twice as long: make gaps for it). `dark` lights out, look only.
- `wind {side, force 15, period 5, ph}` gusts with a warning. `current {x0, x1 in -1..1 of the half width, v +12 or -10}` a strip that carries or holds you: lay a fast and a slow strip side by side and swap them.
- `tide {period 14, ph}` water that comes and goes. `cannon {h 26}` shoots everybody from s0 to s1 (150 to 400 m, floor in between is removed; steer and trick in the air). `train {x, dir -1 against you, period 13, v 48, len 46}` on a stretch of 150 m or more, 8 m or less from the middle.
- Side road `laps: [1, 3]` (of `lapsOf` 3): open on those laps only, else the gate is shut. Two side roads from the same s0 with different laps = the door that is never the same.
- Objects on the road as before; many drums, frogs or umbrellas in a row are a fine idea by themselves.

**Shape rules** (test/roads.mjs checks them; `node test/roads.mjs id --plan /tmp/x.json` and `python3 test/roadplan.py /tmp/x.json /tmp/x.png` draw the plan: LOOK at it): lap 1500 to 3500 m, 25 to 70 s; main road 7.5 to 13 m half width; bend radius 25 m or more, average road 10 to 25% hard bends; roads that cross 9 m apart in height or more; 2 or 3 side roads with a real price (mud, a jump, less room, water) and real gain; a ramp of 40 to 48 m, h 3.6, before a gap of about 48 m; first 250 m calm; hazards 120 m apart. Gifts every 350 to 600 m, one row before every fork. A first timer must see where the road goes: no blind drop into a hairpin.
Rhythm: straight, corner, wow, breath, corner, choice, wow, home straight. Something new at least every 8 seconds.

**Stage set.** `ctx` = { THREE, track, root, print, P, NIGHT, q, R, T, SEA, land, props, put(kind, x, y, z, ry, s, colour), kit(name) (a Kit of props.js, joined into one mesh: use it for single pieces), basis(s, x, h) matrix on the road, clear(x, y, z, r, up) nothing of the road there, seat(kind, x, top, z, ry, s), addIsle, taken, foot, falls, sheet, hero: [x, z, r] the free spot, hook({update(t, dt, lap, eye), dispose}) for moving things, ... }. t is the race time: a train or a tide must use it. After building, meshes have matrixAutoUpdate = false: the world matrices are frozen too, updateMatrixWorld does nothing: a moving thing sets its place, then `m.updateMatrix(); m.matrixWorld.copy(m.matrix)`. Pieces that work out many points per frame rest when far from `eye` (roadCarp in sets/seasons.js).
Everything is made in code, instanced or joined: at most about 12 extra draw calls and 60k triangles near the road at q 2, half at q 0. The hero must be seen from the start line and from two other places, the road must pass under, through or around it at least once. No copy of a known game's course or figure.
**Judge it with your eyes:** build with `node build.mjs --dev --out=/tmp/<cup>/page.html`, then `PAGE=/tmp/<cup>/page.html flock /tmp/browser.lock node test/spots.cjs '{"track":"id","print":"sunset"}' /tmp/<cup>/shot "s:20,s:400,..."` (NODE_PATH=/opt/node22/lib/node_modules) and look at every picture. Fix what you see, look again.

**The twenty** (ids are fixed; names may be improved):
| Cup (file) | id | Name | The one idea | Road trick |
|---|---|---|---|---|
| soup | noodle | Noodle Canal 饂飩運河 | race along giant ramen bowls and noodle bridges | broth currents: a fast and a slow strip that swap sides |
| soup | bath | Steam and Slippers 湯けむり横丁 | a hot spring town, through the bath house itself | kettles, geysers, steam; warm floods you jump over |
| soup | bamboo | Bamboo Maze 竹の迷い道 | a dense green forest that keeps splitting | three forks; `laps` gates, never the same way twice |
| soup | kites | Kite Cliffs 凧の崖 | cliffs under a sky full of huge kites | wind gusts, umbrellas, long glides |
| seasons | glass | Glass Lake 硝子湖 | a frozen lake, a red bridge and fish under the ice | ice almost everywhere, wide road, big slides |
| seasons | monkey | Snow Monkey Pass 雪猿峠 | rolling downhill past monkeys in hot pools | long descent, snowball darumas, one long climb by cannon or lift |
| seasons | maple | Maple Switchbacks 紅葉坂 | stacked hairpins up and down a red mountain | drift after drift; steep mud cuts between the hairpins |
| seasons | petals | Petal Speedway 花の速道 | a short, wide, banked bowl under cherry trees | pure speed and slipstream, lap about 25 s |
| big | teahouse | The Giant's Tea 巨人の茶会 | you are tiny: tatami, tea cups, chopsticks, a sleeping cat | table edges as jumps, teapot tunnel |
| big | whale | Whale's Back 鯨の背 | the road runs over a living whale | tides; the tail throws you (cannon) |
| big | drums | Thunder Drums 雷太鼓 | drum skins between storm clouds | low gravity plus rows of drums |
| big | greatwave | Under the Great Wave 大波の下 | you drive inside the curl of one enormous wave | long bore tunnel, spray, tide on the exit |
| dark | lanterns | Lantern River 灯籠流し | a night river carrying a thousand lights | currents with and against you, dark stretches |
| dark | foxwed | The Fox Wedding 狐の嫁入り | a procession of foxes and gates that lie | `laps` doors on two forks, shoji |
| dark | castle | Castle Roofs 天守走り | over the roofs of a castle and once around its keep | roof jumps, a coil up the keep |
| dark | fireworks | Firework Factory 花火工場 | you are the firework | two cannons, rockets and lanterns |
| nowhere | volcano | Grumpy Volcano 怒り山 | down the crater of a mountain in a bad mood | a coil, ash wind, lava that rises like a tide |
| nowhere | moon | Rabbit Moon 月の兎 | rabbits pound rice cake on the moon | low gravity nearly everywhere, huge gaps |
| nowhere | ghost | Ghost Train Line 幽霊列車 | the road is also a railway | trains against you and with you, dark tunnels |
| nowhere | palace | Palace of Wrong Turns 迷宮御殿 | the finale: every trick once, in a palace that makes no sense | everything, 3400 m |

## 10 Six more drivers to unlock (owners: RIG models and carts, SKILLS src/skills.js, PRIZES unlocks)
Asked by the player: "Make unlockable characters", "better quality", "use the libraries". The first six stay open for everybody. These six are earned, one at a time, and stand on the driver screen from the start as a dark figure with "?", the way to earn them and a progress bar. Online everyone sees them; only their owner can pick them.
| id | Name | Who | Cart | Stats sp ac ha dr we | Skill (tap 1, then tap 2) | Earned by (either one) |
|---|---|---|---|---|---|---|
| daruma | Dai 達磨 | a round wish doll with one painted eye, sure he has never fallen over | a rolling red lacquer ball with wheels | 3 2 3 3 5 | **Get Back Up** 起上: for 3 s every hit is thrown back at its sender and stored. Tap PAY: a burst forward, longer for each stored hit | beat him in the story, or 12 races |
| kappa | Kyu 河童 | a very polite river imp, bows and spills his water | a turtle shell boat with a cucumber for a spoiler | 3 4 4 2 3 | **Fair Deal** 交換: offers a cucumber to the cart in front of his nose. Tap DEAL: gifts and ki change hands, and he gets the better half | race on 8 different roads, or 20 races |
| cat | Tama 招猫 | a lucky cat who has never been lucky for others | a gold coin on wheels with a waving paw | 3 3 5 3 2 | **Come Here** 招福: for 3.5 s coins and gift boxes within 40 m fly to her. Tap HERE: the cart ahead is pulled back 12 m and she is pulled forward | 500 coins, or 25 races |
| rabbit | Mimi 月兎 | a moon rabbit, always hungry, never serious | a rice mortar with springs | 2 5 4 4 1 | **Moon Hop** 月跳: three big hops. Tap HOP exactly on landing: higher and faster each time, and whoever is under her gets rice cake on the visor | 35 tricks, or 25 races |
| kasa | Kasa 傘化 | an umbrella with one eye, one leg and strong opinions on weather | a paper umbrella boat on three wheels | 4 3 3 4 1 | **Own Weather** 雨男: a small rain cloud over the pack ahead makes their road wet for 3.5 s. Tap ZAP: a harmless flash on the first cart under it, it loses its boost | come last 3 times, or win in a storm |
| tengu | Kuro 天狗 | a proud mountain spirit who taught everybody to drive, according to himself | a black winged sandal with a fan tail | 5 3 2 4 3 | **Big Fan** 団扇: opens a cone, steer to aim. Tap FAN: everyone in 55 m is blown aside, and balls, rockets and mochi in it change sides | beat him in the story, or win 15 races |
Every skill must be a sidegrade (same ki price and rest as the others), readable by the victims 0.6 s ahead, and must never take the controls away. AI rivals use them too.
**Quality bar for all twelve:** a figure you would buy as a toy: clean smooth forms from subdivision, no holes or crossing parts, layered costume with its own materials (lacquer, cord, cloth, fur, scales, paper), a face that acts, a silhouette you can name in black. Compare with the best of today's kart games side by side before calling it done.
**Libraries:** `rvlib-characters` and `rvlib-characters-three` 0.4.0 (MIT, animal people with 28 moods, 37 costumes, poses as functions of time) are simpler than our drivers, so they play everybody else: spectators close to the road, shopkeepers, the band, the people in story scenes. Study its `moods` for our own faces. `manifold-3d` (Apache-2.0) may be used at build time for clean cuts.

## 11 More music (owner: MUSIC)
Asked by the player: "Make more music". New pieces next to the nine: one race theme for each new cup, `soup` (cheerful street food march with slurping percussion), `seasons` (cold and warm at once, sleigh taiko against a lazy shamisen), `big` (tiny koto under enormous brass), `dark` (night procession, fox flutes, slow burn), `nowhere` (cannot decide on its key or its metre, still drives), plus `boss` (heavy, three notes everybody remembers), `ring` (sumo and bumper cars, short and loud), `story` (soft, slightly wrong, loops under talk) and `garage` (tinkering, tools as percussion).
Which piece plays where is one table in `src/audio.js` (`ROAD_MUSIC`, `MODE_MUSIC`, `BOSS_MUSIC`, `SCREEN_MUSIC`); a road's `music: id` only counts for a road that is not in it. **Libraries:** Faust (`@grame/faustwasm`, a tool here, not shipped) turns its physical models of bowed strings, flute, brass, reeds, plucked strings, wooden bars and voices into about 10 KB of WebAssembly each: use them for better instruments. `tonal` (MIT) for harmony checks. Still no recordings.
