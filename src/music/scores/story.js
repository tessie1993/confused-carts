// Story scenes. F sharp major, 76 bpm, soft enough to talk over: a music box, a koto, one patient fiddle. It is slightly wrong: each phrase
// has one note a half step off, held a little too long, and nobody mentions it. All layer 'base'.
import { Piece, mel, prog, tr, map, slice, voices, hold, figure, grid, rep, scaleFrom, louder, part } from '../theory.js';
const P = new Piece({ id: 'story', bpm: 76, key: 'F sharp major, slightly wrong', tail: 5, loop: [0, 24], form: [['once', 8, 0.3], ['then', 8, 0.4], ['maybe', 8, 0.25]] });
const L = 'base', { once: A, then: B, maybe: C } = P.start;
const ha = prog('F# D#m7 B C#sus4 F# A#m7 B C#7'), hb = prog('D#m G#m7 C#7 F# B D G#m7 C#sus4'), hc = prog('F# F#aug B Bm F#/A# G#m7 C#7sus4 C#');
const v3 = (h, lo = 54, hi = 70) => voices(h, { n: 3, lo, hi }), v4 = (h, lo = 52, hi = 74) => voices(h, { n: 4, lo, hi });
const koto = P.part('koto', L, 0.62, -0.3), box = P.part('bells', L, 0.3, 0.35), mar = P.part('marimba', L, 0.4, 0.25), air = P.part('pad', L, 0.36, 0), cel = P.part('strings_lo', L, 0.5, 0.1), er = P.part('erhu', L, 0.55, 0.05), shk = P.part('shakuhachi', L, 0.5, -0.1), drip = P.part('hyoshigi', L, 0.12, 0.45), bowl = P.part('atarigane', L, 0.14, -0.4);
koto(A, figure(v4(ha), ['0 . 2 . 3 . . .', '0 . 2 . . 3 . .'], { v: 0.4, art: 'n', gate: 3 })); koto(B, figure(v4(hb), ['0 . . 2 . 3 . .', '1 . 3 . . 2 . .', '0 . 2 3 . . . .', '. . 0 . 2 . 3 .'], { v: 0.38, art: 'n', gate: 3 })); koto(C, figure(v4(hc), ['0 . . . 2 . . .', '3 . . . . . 1 .'], { v: 0.34, art: 'n', gate: 3 }));
mar(B, figure(v3(hb, 57, 76), ['. . . . 0 . 2 .', '. . . . . . 1 .'], { v: 0.34, art: 'n' }));
// the tune, and the note that is not right (G natural, D natural, A natural)
box(A, mel('A#5:1.5 C#6:.5 F#5:2 | r:4 | D#6:1 C#6:1 A#5:1 G#5:1 | G5:3 r:1 | A#5:1.5 C#6:.5 F#6:2 | r:4 | D#6:1 C#6:1 A#5:1 F#5:1 | F5:3 r:1 |', { v: 0.42 }));
er(B, mel('A#4:3 F#4:1 | B4:3 D#5:1 | C#5:2 B4:1 G#4:1 | A#4:4 | D#5:3 F#5:1 | A4:4 | B4:2 A#4:1 G#4:1 | F#4:3 r:1 |', { v: 0.42, art: 'lg' }));
box(B + 1, mel('r:2 F#5:1 D#5:1 | r:4 | r:2 C#6:1 A#5:1 | r:4 | r:2 D6:2 |', { v: 0.3 }));
shk(C, mel("r:1 A#4:1 C#5:2 | D5:4 | r:1 D#5:1 F#5:2 | D5:4 | r:1 C#5:1 A#4:2 | B4:2 D#5:2 | F#5:4 | F5:2 r:2 |", { v: 0.4 }));
box(C + 3, mel('r:2 F#6:2 | r:4 | r:4 | r:4 | r:2 G5:1 G#5:1 |', { v: 0.3 })); // and it corrects itself, once, at the very end
air(A, hold(v3(ha, 48, 64), { v: 0.34 })); air(B, hold(v3(hb, 48, 65), { v: 0.36 })); air(C, hold(v3(hc, 48, 65), { v: 0.3 }));
cel(A, mel('F#3:4 | D#3:4 | B2:4 | C#3:4 | F#3:4 | A#2:4 | B2:4 | C#3:4 |', { v: 0.32, art: 'lg' })); cel(B, mel('D#3:4 | G#2:4 | C#3:4 | F#2:4 | B2:4 | D3:4 | G#2:4 | C#3:4 |', { v: 0.36, art: 'lg' })); cel(C, mel('F#3:4 | F#3:4 | B2:4 | B2:4 | A#2:4 | G#2:4 | C#3:4 | C#3:4 |', { v: 0.3, art: 'lg' }));
drip(A, grid(rep('................|..........x.....', 4), 88, { v: 0.5 })); drip(C, grid(rep('................|..x.............', 4), 90, { v: 0.4 })); bowl(B, grid(rep('x...............|................', 4), 84, { v: 0.4 }));
export default P.done();
