# Confused Carts: fun plan
Units: metres, seconds, m/s. "seg" = one third of the ki bar. `r` = Racer, `me` = the player's cart. New names are in `code`.
Numbers marked (m) were measured today with the computer drivers; all other numbers are first values, to be tuned with section 7.

## 1. Findings
**Other games** (S = from a search summary, the page itself was not read in full)
- One bar filled by style: Split/Second fills a 3-part bar with drifting, drafting, jumps; one part buys a small event, all three a big one. [wiki](https://en.wikipedia.org/wiki/Split/Second:_Velocity) Bar and place hung behind the car, because players look at a small area around it. Big set pieces suffered from "seen it once". [Time Extension](https://www.timeextension.com/features/the-making-of-splitsecond-the-game-that-tried-to-better-burnout)
- Danger should pay: Burnout fills boost with near misses, drifts and driving on the wrong side. (S) [wiki](https://en.wikipedia.org/wiki/Burnout_(video_game))
- One pool, two uses: F-Zero 99 pays boost from the same energy that keeps you alive; reviewers name the constant risk choice as its strength. (S) [wiki](https://en.wikipedia.org/wiki/F-Zero_99)
- Drift: CTR gives up to three timed boosts per slide, later = stronger, plus a reserve the game never shows. [PowerPyx](https://www.powerpyx.com/crash-team-racing-nitro-fueled-boost-mechanics-explained/) So: keep the chain, SHOW the reserve. KartRider lets you fire a small boost about 0.5 s after a drift. [guide](https://gamingonphone.com/guides/kartrider-drift-the-complete-drift-guide-and-tips) Mario Kart dropped realistic counter-steer because "most players couldn't perform this technique". [Game Developer](https://gamedeveloper.com/design/the-design-origins-of-drifting-in-i-mario-kart-i-)
- Hits must land: CrossWorlds items "don't really give a satisfying impact when you hit opponents", while drifting is "an absolute dream". [VGC](https://www.videogameschronicle.com/review/sonic-racingcrossworlds/)
- Being hit again and again is the top complaint: Mario Kart World "item spam" has "stopped being fun". [OpenCritic](https://opencritic.com/news/17831/-so-unfun-online-mario-kart-world-fans-are-already-getting-sick-of-item-spam-in-races) Mario Kart keeps strong catch-up items so all are "in it until the end", and added a horn as an answer. (S) [Kotaku](https://kotaku.com/the-maker-of-mario-kart-justifies-the-blue-shell-5780082), [wiki](https://en.wikipedia.org/wiki/Blue_shell)
- Personal skills: Speedstorm's are "genuinely quite diverse" and make racers feel different; its rails are disliked because a failed one is slower than not trying. [VGC](https://www.videogameschronicle.com/review/disney-speedstorm/) Double Dash's are physical objects: a chomp that drags you, a shell that rams, a banana you cannot miss. [Mario Wiki](https://www.mariowiki.com/Special_Item_(Mario_Kart:_Double_Dash!!))
- Aim: Blur's mine can be dropped behind or bowled forward; its makers said no power should win a race alone. (S, from 2009-10 previews; I could not open the exact page, so treat it as an idea, not proof) [Blur](https://en.wikipedia.org/wiki/Blur_(video_game))

**This game, from the code and measurements**
- Skills are timers. You press once, then drive as before. Leaf Swap has no wind-up. No skill has a second decision.
- `useGift` and `useAbility` drop the press silently while the gift is rolling (0.9 s), while spinning, falling or not full. This alone explains many "ignored" presses; a real phone test is still needed.
- One thumb on the seam between DRIFT and BOOST holds both (input.js `_pick`). That can explain "DRIFT stayed on".
- The slingshot, the system Kenji liked best, can fire only once every 40 s (`slingT = t + 40`), yet "Swerve out" shows 10 to 24 times a race (m).
- The driver is stunned, stuck or confused 11 to 13 s of a 110 s race, 10 hits (m).
- Boost is free: held 43 s of 110 s by every kind of driver (m). No reason to choose, nothing to earn.
- Tests failing before any change (m): tanuki wins 4% (want 8+), a hit every 13.8 s (want 14+), rival near a good drifter 60% (want 65%), rivals by skill (few seeds).

## 2. Race loop
**The one sentence:** drive with style to fill the KI bar, then spend it: 1 part = a boost, 2 parts = your skill.
The player decides, every 3 to 6 s: this bend, drift for pink or wait for gold? That hazard, wide and safe or close and paid? Behind a rival, stay in the wind or swing out? Bar at 2: skill now, or boost and lose it?

### Ki bar (`r.ki`, 0 to 3, start 1.0; replaces `heat`, `over` and `ability`)
| Source | Ki | Rule |
|---|---|---|
| Time | 0.03 per s | not while boosting or in a skill |
| Pink drift | 0.12 | plus turbo 0.5 s |
| Gold drift | 0.25 | plus turbo 0.9 s |
| Chain | x1.5, then x2 | the next pink or gold within 2.5 s of the last release; a red or early release resets it |
| Trick (DRIFT in the air) | 0.20 | on landing, plus turbo 0.5 s |
| Slipstream | 0.08 per s | while `draft` > 0.3 |
| Slingshot | 0.30 | plus turbo 1.0 s; again after 8 s, not 40 |
| Near miss | 0.15 | rule below; at most one per 1.5 s |
| Pass | 0.20 | same rival at most once per 10 s |
| Coin | 0.02 | rows of 4, about 90 m apart |
| Gift hits a rival | 0.20 | |
Last lap: every source x1.25. Hit taken: lose 0.15. Helper: `gain(r, n, why)` emits `ki {n, why}`; `spend(r, n)` returns true or false.
- **Boost** (hold): costs 0.5 seg per s, so 1 seg = 2.0 s. Lowest charge 0.2 seg per press. Target speed 78 -> 84, `SPEED.cruise` 61 -> 64. Empty bar: boost stops with a puff, no penalty.
- **Skill**: costs 2.0, and `r.skCool` 8 s must be over.
- Expected income, from measured drift, draft and pass counts: good drifter about 18 seg a race = 4 skills + 20 s boost; non-drifter about 12 seg = 3 skills + 12 s boost.
- Rejected: a separate skill timer (nothing to do but wait), and heat plus ki (two bars, two rules). The risk of heat moves to the red end of the drift.

### Drift, the main verb
- Keep hold, pink, gold, red. In the last 0.12 s before gold: rising tick and a 10 ms buzz.
- After pink or gold with the stick still over: press DRIFT again within 0.6 s and the slide goes on without a new hop. Three golds in one long bend are possible.
- On release, words beside the cart (not in the middle): PINK, GOLD, GOLD x2, GOLD x3. Flames: pink, gold, white-blue. Sound a third higher per chain step.
- Red: "Overcooked", grey smoke, chain lost, v x 0.93. Early: "Too soon", no penalty. `driftfail` keeps `{over}`; `driftpink` and `driftgold` get `{chain}`.

### Near miss (`near`)
For each deadly hazard and live projectile: when its along-road distance changes sign, side gap is between hit radius and hit radius + 1.6, r.v > 50, not ghost or soar. Wait 0.4 s; if no `hit` came, `gain(0.15, 'near')`, whoosh, words "Close!". For rival carts: side gap edge to edge under 1.0 and speed difference over 8. Local cart only, never sent.

### Buttons for touch
- Four: **DRIFT, BOOST, GIFT, SKILL**. The brake button goes (keys and pads keep brake). Its place makes GIFT r 35 -> 42 and SKILL 37 -> 44.
- Seam rule: both DRIFT and BOOST only if the thumb slid there from one of them; a fresh press picks the nearer one.
- **No press is lost:** `r.bufGift` and `r.bufSk` hold a press 0.5 s and fire as soon as allowed. Refused: `deny {why: 'empty'|'low'|'cool'|'stun'}`, button shakes, short dull buzz. Accepted: white ring, 25 ms buzz.
- Colours: grey = empty, colour = usable, gold pulse = skill ready. Red is never used for a usable button.
- Ki bar: three parts, bottom centre under the cart, 150 x 12 px, plus the same three parts on the BOOST ring. SKILL ring fills to 2 seg and stays grey until full.

### Remove or merge
Heat and overheat -> ki. Skill charge -> ki. Wave gift -> Koi's skill. Brake button -> gone. The 0.9 s gift roll -> 0.5 s. Rule card "Cold iron" -> "Endless ki" (key `cool` stays). Goal "Never overheat" -> "Never overcook a drift".

## 3. Six skills
**Shared.** Tap 1 starts, tap 2 finishes. Not tapping is safe but weaker. Fields: `r.act` (seconds left, 0 = none), `r.actT` (seconds since start), `r.actN` (count), `r.actTgt` (cart index or -1), `r.skCool`.
`useAbility(r)`: if `act > 0` and `actT > 0.25` -> `skill2(r)`; else if ki >= 2 and skCool = 0 -> spend and `runAbility`. Events: `ability {tgt,d,x,td,tx}` (exists), new `skill2 {tgt,d,x,n,m}`, `skillend {n}`.
**Fair play.** Every skill shows its danger area on the road at least 0.6 s before it can hurt. Each victim's own device decides the hit through `hit()`. After any hit: 3.0 s safe from other players' attacks (`r.mercy`), except falls. No skill may cost a victim more than 1.6 s. Shield stops all six; GONG stops those marked G.
**Online.** Tap 1 = existing `['a', i, tgt, d, x, td, tx]`. Tap 2 = new `['A', i, tgt, d, x, n, m]`, shape `nnnnnn`; n = power or count, m = second number, 0 if unused. Only the owner sends them; every device replays them at the sent d and x. The server passes them on unchanged, because e[1] is the sender's cart. A victim's `h` tells all others. If a tap 2 is lost, `act` runs out by itself on every device.
**Look.** All: 0.25 s ink flash behind the beast, name card at the side (not the centre), field of view +8. Slow motion only offline. For others on screen: coloured road mark and the attacker's portrait.

### 3.1 Aiko, crane: SKY DIVE (fly, then slam). G
- **See:** wings 7 m wide open, she climbs to 7 m, her round shadow and a red ring on the road ahead of it.
- **Do:** steer freely over everything; tap to drop on the ring.
- **Numbers:** `act` 3.2; r.v target 84; h 7, or 3.6 where `track.lid[i]` = 1 (tunnel, loop, road above; 11 to 18% of a lap (m)). Ring at d + 0.35 v. Drop 0.35 s. Within 4.5 m: `stomp`, flat for 0.8 s, v x 0.55. Within 10 m: pushed aside vx 16, no spin. Landing turbo 0.6 + 0.35 per cart caught (max 2 count). No tap: soft landing, turbo 0.4, no slam.
- **Bonus:** each hazard or cart flown over +0.08 ki, "Over Daruma!", max 5.
- **Counter:** leave the ring, be in the air, shield.
- **Computer:** flies if a hazard is within 60 m or a cart 10 to 45 m ahead; drops when a rival is within 4 m of the ring with chance 0.4 + 0.5 skill.
- **Sim:** reuse `soar`; `r.dive` 0.35; events `dive`, `slam {n}`; hit kind `stomp`.
- **Camera, sound:** back 11, up 7.5, tilted 14 degrees down so the ring is in the upper half; on slam a drop of 0.6 and shake 0.7. Wing beat, wind, falling whistle, taiko.

### 3.2 Ren, fox: SPIRIT THIEF (drive through people)
- **See:** the cart turns to blue flame with a long tail; rivals ahead get blue eyes when you are in line with them.
- **Do:** aim straight at rivals and hazards. Tap while inside a rival to steal the gift.
- **Numbers:** `ghost` = `act` = 3.0; v 86. Each cart passed through (3.2 along, 2.4 across): `haunt`, steering reversed 1.2 s, +0.25 ki, `actN`+1, once per victim. Tap 2 with a cart within 5 along and 3.5 across: take its gift with all charges (yours is replaced), "Stole Turbo!". Any tap 2: burst out with turbo 0.5 + 0.35 x actN (max 3). No tap: turbo 0.4.
- **Counter:** move sideways, shield, use your gift before he arrives.
- **Computer:** when a cart is 8 to 40 m ahead; steers at it; steals with chance skill x 0.7 if it holds a gift.
- **Sim:** victim's device sees the overlap: `hit(o,'haunt',fox.i)`, `confuse` 1.2, no speed loss. On `A` with tgt >= 0 the victim's device clears its gift and emits `stolen {by}`; the fox takes the gift it sees in the snapshot. Shield up = no theft.
- **Camera, sound:** back 6.5, field of view +12, colours cooler. Whisper loop, bell per haunted cart, pop on return.

### 3.3 Namiko, koi: TIDAL RIDE (surf your own wave). G
- **See:** a wave with a white crest lifts her 3 m; she surfs, fish jump, foam over the whole road behind.
- **Do:** steering carves twice as fast and drags the wave; sweep it into rivals. Tap to leap off the crest.
- **Numbers:** `act` 4.0; v 84, h 3; side speed x 1.6. Front 5 to 9 m ahead of her, half width 4.5, foam edge visible 12 m before it. Rival touched: `sweep`, vx 22 away from the centre, v x 0.75, no spin, `actN`+1. Clears mochi, fire, cones and jars. Tap 2: leap vh 10 + 1.5 x actT; it counts as a trick; landing turbo 0.4 + 0.25 x actT (max 1.4), splash as today but 9 m. No tap: the wave sinks, turbo 0.4. Water never slows her (kept).
- **Counter:** jump, road edge, shield, gong splits the wave.
- **Computer:** when 1 or more carts are within 35 m ahead; steers at the nearest; leaps at 3 s or when nobody is ahead.
- **Sim:** `r.surf` = act; `waves` list goes, the wave is a function of the cart. Event `wavehit {by}`.
- **Camera, sound:** up 6, looks over the crest, roll 6 degrees with steering. Roar that rises with actT, shamisen run, splash.

### 3.4 Ryo, dragon: FIRE ROAD (aim, breathe, drive on your fire). G
- **See:** the neck lifts, a red glowing lane 70 m long lies on the road; then a roaring beam and burning ground.
- **Do:** while the lane glows, steering bends it; tap to fire. Then drive on the flames: they push you and burn others.
- **Numbers:** aim up to 1.3 s (`act`), fires by itself at the end. Lane x(q) = x + steer x 0.11 x q, q 3 to 70. Half width 1.8 -> 3.4 over 1.0 s of aiming. v stays 80 while aiming. Beam 0.7 s: `breath`, spin 0.7, v x 0.6. Then 7 patches, one per 10 m, 3.5 s: own cart +0.35 s turbo each; others `toast` v x 0.75 for 0.5 s, no spin, once per road.
- **Counter:** the glowing lane shows 0.6 s or more: leave it, jump, shield; gong puts the flames out.
- **Computer:** when a cart is 10 to 55 m ahead on a stretch with |k v| < 0.5; aims for 0.6 + 0.6 x (1 - skill) s.
- **Sim:** use `fires` with `kind:'road'`; in `A`: tgt = -1, x = start x, n = half width, m = slope (steer x 0.11). Tap 2 is ignored before 0.6 s.
- **Camera, sound:** low and close (back 6.2, up 3.4), slow push in while aiming, kick back 0.8 on fire. Rising growl = width, roar, crackle.

### 3.5 Goro, beetle: SCOOP AND TOSS (ram, carry, throw)
- **See:** he grows to 1.9 times the size; a rival sits kicking on his horn, then flies.
- **Do:** steer a heavy truck into someone, then steer to aim and tap to throw them at the next one.
- **Numbers:** `horn` = `act` 3.0; v 86, kTurn x 0.65. Smashes every road object and hazard: +0.25 s each (max +1.0), +0.08 ki. First cart touched: `grab`, `r.load` = its index, carried at d + 5, h + 2 for at most 0.9 s. Tap 2 (or the end): `toss`, victim flies about 25 m AHEAD, vx = 12 x steer, vh 10, lands with spin 0.7, then turbo 0.4 so it is not left standing. While flying (`r.flung` > 0) it knocks other carts: `ram`, spin 0.5. Other carts he touches: pushed vx 18. Goro gets turbo 0.8 after the toss.
- **Counter:** he turns badly, swerve late; a shield bounces both apart and ends the skill.
- **Computer:** when a cart is 6 to 35 m ahead or beside; throws after 0.3 to 0.8 s when another cart is within 40 m.
- **Sim, online:** the victim's device sees the touch: `hit(o,'grab',goro.i)`, `r.held = {by, t: 0.9}`; while held it copies Goro's d, x, h. Its `h` message sets `load` on all devices. `A` = toss with tgt = victim, n = steer x 100. Not received in 0.9 s: the victim lets itself go with vx 0.
- **Camera, sound:** back 9.5; on the throw it looks along the flight for 0.4 s. Stomping steps, boing, falling yell, bowling crash.

### 3.6 Ponta, tanuki: LEAF TRICK (mark, wait, swap)
- **See:** a big leaf flies to a rival and spins over its head; a dotted line joins you. Then smoke on both, the two portraits cross.
- **Do:** point the nose at the rival you want (up to 100 m ahead). Tap when it hurts most.
- **Numbers:** target = lowest |dx| + 0.08 ds among carts ahead. Leaf arrives in 0.4 s, then `act` 2.6. Tap 2: swap d and x. Rockets and temari chasing Ponta now chase the victim, and so do `sticky` and `slick`. Ponta: turbo 1.1, invuln 1.0. Victim: keeps its speed, turbo 0.5, mercy 3.0. At the end of `act` the swap happens by itself. Victim finished, falling or over 160 m away: no swap, 1 ki back.
- **Nobody ahead:** he turns into a stone kettle: 2.2 s safe from everything, v 86, carts that hit him bounce.
- **Counter:** 0.6 s or more of leaf over your head: shield or gong removes it; or let a trap hit YOU just before the swap.
- **Computer:** when a cart is 20 to 90 m ahead; swaps at once if a rocket is close, else after 0.7 to 2 s.
- **Sim, online:** `a` with tgt = mark (victim gets `leaf {by}`, `r.leafBy`), `A` = swap with Ponta's d and x, n = 0. Victim's device refuses if it has already sent `['e', i, 'leafoff', 0, by]`; that message clears `actTgt`. In the rare crossing of both, only Ponta moves, which harms nobody. All devices show it: `swapped {o}`.
- **Camera, sound:** 0.3 s hold on the smoke, then the camera flies forward to the new place in 0.35 s (no cut). "You swapped with Namiko! 6th to 3rd". Flute trill, double drum, poof.

**Value rule for all six:** used well +1.6 to 2.2 s, used badly (no tap, nobody near) +0.7 to 1.0 s.

## 4. Gifts
| Gift (`key`) | Role | Tap = | Numbers | Defence |
|---|---|---|---|---|
| Turbo `turbo` | speed | me | 1.8 s; x2 over 250 m behind, x3 over 450 m | - |
| Temari `temari` x3 | aim | forward | bouncing ball, speed v + 45, line follows the nose, 3 bounces, 3.5 s; `ball` spin 0.55, v x 0.65. Back: 25 slower than you | dodge, jump, shield, gong |
| Rocket `rocket` | sure hit | forward | homes on the next cart ahead, side speed 11 (was 17); `blast` spin 0.8, v x 0.5. Back: dropped, straight | mochi behind you, hard swerve in the last 0.5 s, shield, gong |
| Mochi `mochi` | trap | back | 45 s; stuck 1.2 s (was 1.7). Forward: lobbed 45 m, shadow for 0.8 s | see it, jump, turbo tears free after 0.4 s |
| Shield `shield` | safety | me | 8 s, one hit. Hit in the first 0.5 s = **Return!**: rocket or ball goes back, +0.3 ki | wait it out |
| Gong `gong` | answer | round | ring 16 m in 0.25 s: others pushed vx 18, v x 0.85, no spin; wipes rockets, balls, leaves, kites, fire within 22 m | distance |
| Kite hook `kite` | catch up | forward | rope to the next cart ahead within 200 m; v 100 for up to 2.2 s, pulls sideways too; at 6 m you sling past with turbo 0.8. Target loses 4% speed, no stun | shield or gong cuts it |
Dropped: `triple` (three sure hits at once), `wave` (now Koi). Later, only if races still feel decided early: thunder cloud on the leader that is passed on by bumping.
- **Odds:** p as today (0.4 place + 0.6 gap / 350). Weight = a + b p; sums are 10 at both ends, so read them as x 10%.
  mochi 2.8 - 2.5p; shield 2.2 - 1.4p; gong 2.0 - 1.6p; temari 2.0 - 0.5p; turbo 1.0 + 1.4p; rocket 0.0 + 2.3p; kite 0.0 + 2.3p.
  First place never gets rocket or kite. Never the same gift twice in a row. No cart ahead in range: kite becomes turbo.
- **Aim on touch:** press GIFT, slide the thumb up = forward, down = back (24 px), let go = fire. A plain tap fires the default of the table. While pressed, an arrow shows on the button and a dotted line on the road. Turbo, shield and gong fire on touch down. Input gives `gift` for one sample plus `aim` 1, 0 or -1. Keys: E plus Up or Down. Pad: Y plus stick.
- **Name and count:** under the button "Temari x3" for 2 s after pickup, then only "x3".
- **Warning, one system:** `danger {r, by, kind, eta}` for rocket, ball in your line, dragon lane, crane ring, leaf, koi, Goro. HUD: attacker's portrait and arrow at the bottom edge (from behind) or top edge (from ahead) on the right side, beeps faster as eta falls 2.0 -> 0. At most 2 shown, nearest first.
- **Result, one system:** when `hit` has `by === me.i`: portrait plus "Hit Ryo!", koto chord, +0.2 ki. When I am hit: "Ryo: Kaboom". Shield: "Blocked Ryo". Every `hit` kind needs a line in HITS, also haunt, stomp, sweep, toast, grab, ball.
- **Less pain:** all spins x 0.8; `mercy` 3 s; never two attack gifts on the same cart within 3 s; targets skip carts with mercy > 1.
- **Shield look:** rim only, 25% opacity, front half open.

## 5. Hazards and road objects
Rule: red rim or red ring = hurts, gold rim = helps, on every object. Every hurtful thing shows at least 0.8 s before you reach it at speed 84 (67 m). Things that hurt also pay for near misses.
- **Keep:** drum, umbrella, koi streamer, whale, kettle, pins, frog, kappa, daruma, lantern, sliding doors, arrow pads.
- **Change:** bell: "Gong" -> "Rung like a bell", only pushes, no spin. Sumo: breaking through with boost or turbo gives 0.4 ki; shown with a gold rim while you are fast enough. Whirl: named "Dizzy whirl", confuse 1.7 -> 1.0. Cat's rice: throws at one marked spot with a shadow, not 4 random ones. Radish: slide 1.15 -> 0.8 s, and holding DRIFT into it saves you ("Nice catch", 0.15 ki).
- **Drop:** fan (invisible sideways push), jar (looks like nothing, reverses steering).
- **Spacing:** `ROOM` 90 -> 120; nothing hurtful in the first 250 m of lap 1 or within 80 m after a fork.
- **Coins:** in all race modes, rows of 4 on the good line through each bend and over ramps. In race and knockout each device keeps its own coins (no `coin` message).
- **Forks:** 90 m before `b.s0` a wooden gate over the slip road, painted arrow on the road at 70, 50, 30 m, text "Left: mud, needs turbo". Gate gold if you can use it now (turbo gift, ki >= 1 or koi in water), else cream. Boost at ki >= 1 also counts as speed through mud (`deep` x 0.3, was 0.6).

## 6. Rivals and drama
- **Pass:** `pass {r, o}` when two carts change order, are within 15 m, and it holds 0.6 s (not after swap, grab or fall). Me passing: "Passed Ryo!" + 0.2 ki. Passed: "Ryo got you". One shown per 2 s.
- **First race** (`sim.first`): the two weakest rivals get place target lerp(15, -12, (t - 8) / 18) m from the player. So there are two passes by about 26 s. No attack at the player before 20 s.
- **Rubber band:** Fair K 1 -> 0.7, limits -0.07/+0.05 -> -0.05/+0.035. Slots 45,25,10,-12,-30 -> 40,18,6,-10,-28. Last 600 m rule stays.
- **More driving:** auto-steer (`assist`) on touch 0.75 for the first 2 races, then default 0.6. A changed setting is never touched.
- **Grudge:** `r.grudge[i]`: hit by i +2, passed by i +1, I hit i +1. From lap 2 the highest (3 or more) is the nemesis: a small red mark over the cart, slot +-8 m, prefers you as target but at most once per 12 s. Only offline.
- **Voices:** portrait and at most 4 words, one per 8 s: on pass, hit, blocked, swap, last lap. Six lines per character, in roster.js.
- **Last lap:** bell, music up, ki x 1.25, rivals spend ki without saving (they start skills at once if useful).
- **Finish:** another cart within 0.4 s at the line: offline 0.8 s of slow motion x 0.35 from the side, "By 0.08 s!".
- **Results:** three facts: best chain, nemesis with count ("Goro got you 3 times"), closest call. Button "Rematch with Goro". "New race" goes to cart choice.
- **Camera (both testers' second worst fault):** clamp yaw to 20 degrees from the road direction; camera x inside road half width - 1.0; look point 70% road, 30% nose; world pieces nearer to the camera than the cart fade to 20% (dither), never the road. Water curtains and banners are not drawn within 9 m of the camera.
- **Tips:** one line, at most 40 letters, top left under the place, 3 s or until done; hidden while a hit message shows.

## 7. Order of work and measures
Commit after each step. Before step 1 save `node test/sim.mjs balance 20`, `pack 4`, `human`.
1. **input.js, sim.js, ui.js:** press buffer, `deny`, seam rule, brake off touch. Check: `node test/input-node.mjs`, `test/input-overlay.cjs`; new: press at any moment of the roll, fires within 0.55 s, 100%.
2. **stage.js, world.js:** camera limits, fading, shield look. Check pictures at the waterfall, tube, loops with `test/spots.cjs`.
3. **sim.js, ai.js:** ki in, heat and ability out; drift chain; slingshot 8 s; near miss; pass; coins. Computer: boosts if ki > 0.6, saves above 1.4 when its skill would be useful within 6 s, keeps `mist.early`, drops `mist.hot`. Trial mode: ki and skill allowed.
   New `node test/sim.mjs ki`: ki by source and spending per race. Want: drifter 15 to 21 seg, non-drifter 9 to 14, no source over 40%, bar full less than 15% of the time, boost 10 to 25 s.
4. **ui.js, input.js, audio.js, fx.js, game.js:** ki bar, drift words, flames, chain sounds. `campaign.js`: goals for turbos, golds, hits, overheats and times checked again.
5. **sim.js, ai.js, track.js (`lid`), netplay.js:** skills one at a time: Ponta, Goro, Aiko, Ren, Namiko, Ryo; for each also stage.js, beasts.js, audio.js, text in roster.js.
   New `node test/sim.mjs skills [seeds]`: same seed with and without the skill, both carts 12 s later. Want: user +1.0 to 2.2 s, victim -0.5 to -1.6 s, tap 2 at least 0.4 s better than no tap, every cart's warning 0.6 s or more. Then `balance 40`: each cart wins 8 to 28%.
6. **sim.js, ai.js, roster.js, netplay.js:** gifts, aim, warnings, results of hits, mercy.
   New `node test/sim.mjs gifts`: odds at p = 0, 0.5, 1 within 3% of the table; hit rate forward: rocket 60 to 80%, temari 20 to 40% each. `balance`: a hit per cart every 20 s or more, first to last 5 to 9 s. Add stun per race: under 7 s.
7. **track.js, sim.js, world.js:** hazards, coins, forks. `routes`: each side road still 15 to 45% of traffic; `human`: no falls, walls under 3.
8. **ai.js, game.js, ui.js:** passes, first race, grudges, finish, tips.
   New `node test/sim.mjs drama`: passes by the player 6 to 14 a race (start excluded), first pass before 30 s in 95% of first races, lead changes in the last lap 1 or more in 60%, winner to second under 1.5 s in 50%. `pack`: rival within 40 m over 65%; drifter average place 1 to 3, non-drifter 3 to 5.
- **`human` bounds to change on purpose:** drifting now also earns ki, so want 7 to 13% (today 9.2% (m), limit 5 to 10). Race times within 3% of today; if slower, raise cruise first.
- **netplay.js in detail:** GIFT list = null, turbo, temari, rocket, mochi, shield, gong, kite. `u` gets aim as last number (`nannn`). `A: 'nnnnnn'`. Snapshot field 11 = ki x 100. Flag bits 0 to 18 are used: add 19 act, 20 held, 21 surf, 22 hook; bit 17 (over) is free. Add all new hit kinds to KIND, and `slam, toss, stolen, leafoff` to SAY. `deny, ki, near, pass, danger` stay on the own device. Page and room must have the same version: put `v` in the room settings and refuse others with "Reload the page".
  Check: `node test/net-unit.mjs`, `net-room.mjs`, `net-race.mjs` with 80 to 150 ms delay; new case `skills`: each skill used by a remote cart, no cart jumps over 6 m except swap, `held` always ends within 1.2 s.
- **By people, on a real phone:** second finger on GIFT and SKILL 50 times, 50 fired; a newcomer can say after one race what the bar is for; both testers can say after each skill what they did and to whom.
