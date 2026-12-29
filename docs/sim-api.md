# sim.js: fields and events for screens, stage, sound (r = racer, me = own cart, i = cart index, s = seconds)
Rule for all: everything is safe to read every frame; nothing here allocates. Old names still work until joined: r.heat = 0, r.over = 0, r.ability = min(1, ki / 2), sim.waves = [].

## Fields of a racer
r.ki 0..3 | the bar. r.boosting true while paid boost runs. Boost needs 0.2 to start, uses 0.5 per s. Skill needs 2.
r.skCool s | skill rest left (8 at start of a skill). Skill ready = r.ki >= 2 && r.skCool <= 0 && r.act <= 0
r.act s left of the running skill, 0 = none. r.actT s since start. r.actN count (carts haunted, swept, hazards flown over, smashed). r.actTgt cart index or -1 (leaf target)
r.charge, r.drift as before. r.chain 0..n golds or pinks in a row (2.5 s window). r.chainT s left in that window
r.giftRoll 0.5 -> 0. r.gift null|turbo|temari|rocket|mochi|shield|gong|kite. r.giftN charges
r.soar > 0 flying (crane: h 7, or 3.6 under a lid; whale 3.6). r.dive > 0 (0.35 -> 0) crane dropping. Ring for the crane: sim.ring(r, out) -> out.d, out.x, or null when none
r.ghost > 0 fox flame. r.surf > 0 koi on the wave (h about 3): wave centre x = r.x, front at r.d + 5..9, half width 4.5
r.breath > 0 (0.7 -> 0) dragon beam. While aiming r.act > 0 and char dragon. Lane for both: sim.fireLane(r, out) -> out.d, out.x, out.m (x per metre), out.w (half width), out.len 70, or null
r.horn > 0 beetle charge, r.load = carried cart index or -1. r.held = null | {by, t} on the carried cart. r.flung > 0 while it flies
r.leafBy = tanuki index or -1 on the marked cart. r.stone > 0 tanuki as kettle (nobody was ahead)
r.flat > 0 stomped flat (0.8). r.toast > 0 singed. r.confuse > 0 reversed steering. r.sticky, r.slick, r.spin, r.shield (8 -> 0) as before
r.mercy s | safe from attacks of other carts (3 after a hit). Blink softly while > 0
r.hook > 0 kite rope out, r.hookTo = cart index
r.draft 0..1, r.draftFull -> "Swerve out"
r.threatN 0..2 and r.threats[0..1] = {by, kind, eta, ahead} | live warnings, nearest first, refreshed 20 times a s. kind: rocket ball fire ring leaf wave horn ghost kite. ahead true = comes from the front
r.grudge[i] points, r.nemesis cart index or -1 (offline, from lap 2)
r.in.aim -1|0|1 | read at the moment r.in.gift goes true (0 = default of that gift). r.in.gift and r.in.ability must stay true for at least one sim step

## Lists of the sim
sim.rockets {id, d, x, h, v, owner, target, t, back} | sim.balls {id, d, x, h, v, vx, owner, t, n bounces left} temari
sim.mochis {id, d, x, owner, t, fly} fly > 0 = still in the air: draw a shadow at d, x; it left from sd, sx; fly 0.8 -> 0
sim.fires {id, d, x, owner, t, kind: 'road', life} dragon ground patches, 3.5 s
sim.coins {id, s, x, off} now in every race mode; visible when off < sim.t
sim.hazards / sim.objects as before; types fan and jar are gone. Cat: z.rice has ONE entry {age, s, x}: shadow from age 0, lands at 1.05
sim.first true in the very first race (pass first: true to new Sim). sim.lastLap(r)
sim.sumoOk(r) true -> draw gold rim on the sumo, else red
sim.aimDefault(gift) 1 | -1 | 0 (0 = no direction: turbo, shield, gong)
sim.canCut(r, b) true -> gate of side road b gold, else cream. b.gate = where the gate stands (s), b.hint = text such as "mud, needs turbo", b.side -1 left, 1 right
track.f.lid[i] 1 = something above the road (tunnel, loop, road)

## Events ({type, r, t, ...}); filter with e.r === me
ki {n, why} | why: pink gold trick draft sling near pass coin hit over haunt smash sumo catch return
kiout | bar empty while boosting (puff)
ready | ki just reached 2 (skill can be used)
deny {what: 'gift'|'skill'|'boost', why: 'empty'|'low'|'cool'|'stun'|'wait'}
drift {cont} | cont true = slide goes on after a gold or pink, no hop. drifttick | 0.12 s before gold
driftpink {chain}, driftgold {chain} | driftfail {over} over = "Overcooked", else "Too soon"
trick, sling {kite}, boost, turbo {kind, time} as before
near {what} | "Close!" what = hazard type, rocket, ball, mochi, fire, cart
over {what, n} | crane flew over something "Over Daruma!"
pass {o} | e.r passed cart e.o (racer object); shown text rule: one per 2 s
danger {by, kind, eta, ahead} | once when a threat starts; for the live value read r.threats
hit {kind, by} | kinds: blast ball mochi gong stomp haunt sweep breath toast grab ram bell daruma rice whirl confuse slick frog sumo ; by = cart index or -1. e.by === me.i -> "Hit Ryo!"
shieldpop {kind, by, ret} | "Blocked Ryo"; ret true = "Return!"
shrug {kind}, shoved {by} pushed without a hit, catch | "Nice catch" (DRIFT held into a radish)
gift {gift}, giftready, use {gift, aim, tg, d, x}, gifthit is not used
ability {tgt, d, x, td, tx} skill start | skill2 {tgt, d, x, n, m} second tap | skillend {n} skill over (n = count; -1 = stopped by a gong, a hit or a shield)
dive | slam {n, d, x} | haunt comes as hit | stolen {by, gift} r = victim | wavehit {by} r = victim | leap, splash as before
toss {o, by} r = the thrown cart | flungland | leaf {by} r = marked cart | leafoff {by} | swapped {o, lead} twice, once for each cart; lead true = the tanuki
stone | hook {o}, hookoff {why: 'past'|'cut'|'end'}
grudge {o} | cart e.o just became the nemesis of e.r
wavebreak, overheat, cooled, warn no longer come (danger replaces warn)

## Added or changed since the first version of this file
r.bestChain best row of golds and pinks in the race, r.hitBy[i] how often cart i hit r ("Goro got you 3 times"), r.strong > 0 the extra fast turbo after a skill (use the white-blue flame), r.kiBy {why: ki earned}
r.actPay, r.actHit, r.goal etc. are internal
swapped with rule "All change" has {o} but no lead. skill2 of the dragon has tgt -2 when nobody tapped (thin fire); the beetle has m = 1 when it threw by itself
hookoff has {why, o}; hook has {o}. frog, kettle, kappa, whale, pads: events as before
Coins: in races `coin` comes for every cart on this device: filter with e.r === me. Only coins the own player takes are hidden
Fast boost numbers: cruise 66, boost 84, turbo 86, skill 88 to 93, strong 98 m/s; field of view may scale to 98
roster.js: ability.tap = word for the button during a skill (SLAM STEAL LEAP FIRE THROW SWAP), GIFTS[k].aim default direction, VOICES[char] = {pass, hit, hurt, blocked, swap, last}
campaign.js goals read: golds, turbos, gifts, hits, falls, overcooked (count driftfail with over true; it replaces overheats)
netplay.js exports NET_V: put it in the room settings and refuse other versions with "Reload the page"
Fixed step input: r.in.gift / r.in.ability must be true for at least one sim step. If a frame runs 0 steps keep the press for the next frame, or it is lost before the buffer sees it. r.in.aim must be set in the same step in which gift goes true
