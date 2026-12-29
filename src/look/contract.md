# The new look: rules for every art module
- Plain three.js, linear light. `THREE.ColorManagement.enabled = true`; give colours as sRGB hex (`new THREE.Color(0xdf3022)`), vertex colours in linear.
- Materials are MeshStandardMaterial or MeshPhysicalMaterial (or patched with onBeforeCompile). No ink lines, no flat shading, no self-made lighting. Light comes from one DirectionalLight with shadows, `scene.environment` and fog; never add lights in a module.
- Units are metres, y is up, base of an object at y = 0. A driver's helmet is 4.3 m high, a person is 1.7 x 1.6 m, the road is 16 to 20 m wide.
- Everything is code. No images, no models, no files from outside. Seeded randomness only (`rng` from ../core.js).
- Every module takes quality `q`: 2 high, 1 mid, 0 low. Phones run 1 or 0: few materials, instancing or merging, alpha test instead of blending, short shaders, no per-frame allocation.
- Wind: share `wind` from ../look/shared.js: `{ time: {value}, dir, strength }` as uniforms. Only the core updates it.
- Prints (weather and time): 'sunset', 'night', 'winter', 'storm'. Modules take the print id and adapt colours, snow, lamps lit.
- Tone mapping is Khronos Neutral; exposure, sky light, lamp strength, bloom and grade per print are in `MOOD` (materials.js), sun, sky and fog colours in `LIGHT` (shared.js). The bench has no ambient shade, bloom or grade: judge form and colour there, brightness in the game (`test/spots.cjs`).
- Exports are pure builders: they return geometry, materials or groups, plus `update(dt, t, camera)` where needed and `dispose()`.
- Each module also exports `demo(ctx)`: puts a good sample in ctx.scene and returns a list of views `[{ name, pos:[x,y,z], at:[x,y,z], fov }]`. It is only used by test/bench.mjs and must be tree-shaken from the game.
- Bench: `NODE_PATH=/opt/node22/lib/node_modules node test/bench.mjs src/look/plants.js /tmp/out- [print] [q]` writes one picture per view and prints draw calls, triangles, textures, programs. Pictures come from a software renderer: be patient, one browser at a time (`flock /tmp/browser.lock node ...`).

# How the core draws it
- Any MeshStandardMaterial or MeshPhysicalMaterial put into the game's scene is adopted by `Printer.scan` before its first compile (own `onBeforeCompile` keeps working if it is set before that). It gets: `Q` (`#if Q>1` high, `Q>0` mid, else low), the shared air, soft shadow filter and cheap sky light. In its fragment shader `vAir` is the vector from the eye to the point in world space. Two patched materials must differ in the text of `onBeforeCompile` or have their own `customProgramCacheKey`.
- Set `castShadow` and `receiveShadow` yourself on such meshes; `userData.noCast` also works. Vertex movement needs a `customDepthMaterial`, or the shadow stands still.
- `litMat({ params, defines, uniforms, depth, vPars, vNormal, vMove, vWorld, vColor, fPars, fStart, fColor, fRough, fNormal, fGlow, fOut })` in print.js is the short way to a patched standard material: noise (`vnoise`, `h21`), `toLin(screenColour)`, `toView`, `toWorld`, `worldPos()` and `dith()` are there. The road, the flood and the falls in world.js are examples.
- `printMat({ swim, cloth, bob, sway, earth, gloss })` is for `Geo` models: vertex colours, lamps by `glow: 1` (vertex alpha 0), pure cyan (`INST`) takes the instance colour, yellow gold becomes metal from gloss 0.45 up. Uniforms on `m.uniforms`: uTint, uFade, uRim, uGloss, uSwim, uWind.
- `Geo` takes sRGB hex and `build()` turns it into linear light once: do not convert again. `col(hex)` is a screen colour for customMat uniforms only; for lit materials write `new THREE.Color(hex)`.
- `customMat` is for flat effects and backdrops. Its shader works in screen colours and is turned into light at the end, so what you write is what you see. With `SOFT` the output is premultiplied, and alpha below the brightest channel glows. `{ linear: 1 }` in the last argument: the shader writes linear light itself.
- `nearOf(mat)` gives the see-through copy used for world pieces between the camera and the cart (`NEAR.value` metres). world.js swaps it per batch, so only those batches lose the early depth test.
- `setPrint(id, mirror)` (materials.js) is called by the world; `LOOK.dir` is the way to the sun, already mirrored. A new sky should show its sun there and meet the fog colour (`AIR.uAirA`, toward the sun `uAirB`) at the horizon.
- Lamps go above 1.15 after exposure to glow. Keep big glowing faces below 1.
- Everything must be in the scene (hidden is fine) when `warm()` in main.js runs, or it compiles during the race.
- Levels: low has no shadow, no depth texture, no bloom, no ambient shade; mid has a 1024 map with two taps, half size ambient shade, bloom, an 11-11-10 bit target; high 2048 with five taps and a half float target. All: tone curve, grade, FXAA.

# Drivers (driver.js)
- `new DriverRig(id, q, share)`: put `rig.root` at the seat. `rig.bones.<name>`, `rig.face.<value>`, `rig.rest.<name>` (joint in seat space), `rig.arm` [upper, fore] lengths, `rig.sock.handL/handR` (the point of the rim inside the fist, child of the hand bone), `sock.back`, `sock.hatTop`, `rig.setLod(far)`, `rig.reset()`.
- Turns: x below 0 leans forward, nods down and opens the jaw; y above 0 turns to the driver's left (-x); z above 0 tips to the left.
- `face.mouth` opens the jaw by itself in the shader (up to the driver's widest angle); a turn of the `jaw` bone comes on top.
- More of the face: `lidL/lidR` (1 shut), `browL/browR`, `smile`, `dizzy`, `iris` (size, 1 at rest), `star`, `blush`, `lookX/lookY`. `rig.calm` is the face at rest.
- `rig.size` scales the driver in its seat; `rig.vertices(names)` and `rig.part(names)` give the vertices or a mesh of some bones (busts and faces of the gallery).
- `RacerModel.event(e, r)`: every event of the race, for every racer; `poke` is only a fallback while nobody calls it.
- A new driver: see the comment above `WHO` in driver.js.
- `WHEEL` (middle, tilt, radius, `hold` angle of the hands from the top) and `rim(angle, out)` give the way of the hands on the rim. Write the angle of the wheel to `rig.turn` (right is above 0); the cart turns its wheel by it, and the hands belong at `rim(±WHEEL.hold + rig.turn)`.
- Look at them with `node test/drivers-look.mjs out.png '{"ids":["fox"],"views":["front","side","back"],"face":{"mouth":1},"bend":{"armL":[1,0,0]}}'`.

# What drivers do (moves.js, clips.js, moves2.js)
- `clips.js`: the language of the acts (top of the file), acts everybody shares, own acts and numbers of the first six. `moves2.js`: the same for the six who are earned. A driver without own acts borrows from `like`; an unknown id drives like the crane. Nothing else has to be registered.
- A model file adds acts with `import { learn } from './moves2.js'; learn('cat', { cheer: {...}, sulk: {...}, idle_menu: {...}, laugh_at: {...} }, { tics: 8, skull: { y, z, r, h } })`. `skull` is needed: middle of the head above the head bone, forward (-z), half width, half height, without ears and horns.
- `Moves.event(e, r)` takes every event of the race for every driver; unknown ones do nothing. Read there: count, go, hit, bumped, shove, clash, parry {by}, pinball {by}, ringout {by}, fall, conquered {by}, freed {by, why}, muddle {by, n}, grandmuddle, honk, parcel {to, from}, parceltick {left}, parcelbang, bossattack, bossdodge, bossbeat {by}, and the usual ones.
- Two habits go on while their reason lasts, under everything else: `hot` (holds the parcel) and `march` (`r.boss >= 0`; `moves.flag` is then true and flag.js puts the paper flag into the right fist).
- After `ringout` or `fall` the driver stays in the air for 0.6 s while `r.h` drops, up to 6.5 m above the seat.
- Checks: `node test/moves.mjs` (all acts, all events, cost), `node test/moves-clip.mjs cat` (hands in heads; `cat:fox` plays the cat's acts on the fox), `node test/moves-soft.mjs out.png '{"ids":["cat"],"clips":["cheer"],"cart":true,"views":["race","front"]}'` (pictures without a browser), `node test/moves-race.mjs` (a whole race).
