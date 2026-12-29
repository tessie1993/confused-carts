# Physical models for the soundtrack

`node tools/faust/build.mjs` compiles the `.dsp` files here into `src/music/dsp/models.js` (WebAssembly as base64).
It needs `@grame/faustwasm` 0.25.2 (`FAUSTWASM=/path/to/node_modules/@grame/faustwasm`). Only the generated file is
used by the game: `src/music/dsp/runner.js` runs a model without the Faust runtime, `physical.js` plays it.

| Model | What it is | Library functions | Plays when WebAssembly is refused |
|---|---|---|---|
| erhu | solo two string fiddle | `pm.violinNuts`, `pm.violinBowedString`, `pm.violinBridge`, `pm.out`, `pm.chain`, `pm.endChain`, `pm.f2l`, `si.smooth` | shakuhachi |
| reed | street vendor's reed horn | `pm.clarinetModel`, `pm.f2l`, `no.noise`, `fi.lowpass`, `si.smooth` | shakuhachi |
| voice | one singer | `pm.SFFormantModelBP` (with `os.sawtooth`, `no.noise`, `fi.resonbp` inside), `si.smooth` | choir |
| marimba | tuned bar | none: four resonators written here (`ma.PI`, `ma.SR` only) | koto |

## Licences of what is compiled in
Read from the headers of the `.lib` files of this compiler release.
- `physmodels.lib` (R. Michon, P.-A. Grumiaux, Y. Orlarey; the source/filter voice by M. Olsen): GRAME's LGPL 2.1+
  **with the exception** that compiled code may be distributed under any licence.
- `filters.lib` (J. O. Smith): STK-4.3, MIT style. `oscillators.lib` sawtooth (J. O. Smith): STK-4.3.
- `noises.lib`, `signals.lib`, `basics.lib`, `delays.lib`, `maths.lib`: GRAME sections with the same exception
  (delay interpolators by J. O. Smith: STK-4.3).

## Tried and not used
Each was rendered next to the instrument we already had and measured (spectrum at 0, 0.15 and 0.6 s, attack to 70 %,
share of energy off the partials, vibrato).
- `pm.brassModel` against `brass_lo` and `horns`: -9 dB off the partials (noisy), the sections are at -45 dB. Not used.
- `pm.fluteModel` with a membrane buzz against `shinobue`: attack 60 ms against 35 ms, -22 dB against -27 dB off the
  partials. No better, so the old flute stays.
