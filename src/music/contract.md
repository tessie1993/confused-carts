# Soundtrack: how the three parts fit
Everything from code: no samples, no soundfonts. Music is rendered ahead (Worker, then AudioBuffers), never synthesised live in a race.

## Instruments: src/music/instruments.js (no DOM, runs in a Worker and in node)
`INSTRUMENTS[name] = { lo, hi, arts: [...], poly, section }` and
`renderNote(name, { midi, dur, vel, art, sr, seed, to }) -> { L: Float32Array, R: Float32Array }`: dry sound with its own body and tail, a little stereo width; `dur` in seconds, `vel` 0..1 changes tone as well as level; `to` = target midi for slides.
Names: odaiko, nagado, shime, taiko_ens, atarigane, hyoshigi, cymbal, gong, kick, snare, hats, tom, impact, riser, sub, bass, koto, shamisen, biwa, shakuhachi, shinobue, strings_lo, strings_hi, strings_spic, horns, brass_lo, choir, choir_shout, bells, pad, synth_arp, and erhu, reed, voice, marimba (physical models
compiled by tools/faust, played by dsp/physical.js).
Common articulations: 'n' normal, 'st' short, 'lg' slurred, 'ac' accent, 'tr' tremolo or roll, 'sl' slide to `to`, 'mu' muted. Shouts: 'ei', 'ho', 'ha', 'yo'.

## Scores: src/music/scores/<id>.js, id = title, eight, river, spine, final, victory, defeat, menu, count,
soup, seasons, big, dark, nowhere (cups), boss, ring, story, garage
`export default { id, bpm, swing, key, parts, form, loop: [fromBar, toBar], tail }`
- `form: [{ name: 'A', bars: 8, energy: 0.6 }, ...]`: `db` (optional) rides the main fader for that section; played in order; the length of a race piece before repeating is at least 90 s.
- `parts: [{ inst, layer, gain, pan, notes: [[bar, beat, len, midi, vel, art, to], ...] }]`: bar counts from 0 over the whole form, beat from 0 (float), len in beats. Built by code helpers, the default export holds plain data.
- `layer`: 'base' (always), 'drums' (grows with speed), 'drive' (bass, brass, synth: boost), 'lead' (melody: first three places), 'choir' (final lap, big moments).
- 4/4 unless `meter` is given. Tempo is constant inside a piece, so layers can join on the beat.

## Engine: src/music/engine.js
`class Music { constructor(ctx, out); prepare(id, { print }); play(id, { print, at }); set({ speed, boost, place, air, final }); duck(k, s); stop(fade); dispose() }`. It renders stems per layer with humanised timing, computed hall, saturation, compression, limiter, and plays them. audio.js calls it from `music(state, { track, print, mode, boss })`. Which piece plays where is one table there
(`ROAD_MUSIC`, `MODE_MUSIC`, `BOSS_MUSIC`, `SCREEN_MUSIC`, checked by test/audio-events.mjs): a boss race plays 'boss',
then the mode's own piece (ring, confusion, conquer), then the road's. Boss and ring keep theirs on the last lap.
Loading keeps what plays, else the menu piece. `ahead(next)` renders the next race's pieces during story and driver screens.

## Checks
`node test/music.mjs all --out=dir` prints per piece loudness (all within 1.5 dB), true peak (under -1 dB), loop click
(under 1.5), longest silence (at most 1 s), what a phone speaker keeps, and the share in the carts' own band
(test/soundmetrics.mjs). After changing instruments or scores, set TRIM in levels.js again (`--calibrate`).
