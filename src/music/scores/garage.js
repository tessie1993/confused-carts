// The garage. G mixolydian, 96 bpm with a swung sixteenth: tinkering. A hammer, a wrench, sandpaper and a ratchet keep the time, the
// marimba whistles while it works, a fiddle admires the cart. The joke: something heavy falls all the way down the stairs; a long pause; on it goes.
import { Piece, mel, prog, tr, map, cat, at, slice, voices, hold, figure, bassline, grid, rep, scaleFrom, louder, hit } from '../theory.js';
import { chops } from './_kit.js';
const P = new Piece({ id: 'garage', bpm: 96, swing: 0.7, key: 'G mixolydian', tail: 3, loop: [4, 28], form: [['tools', 4, 0.35, 2], ['A', 8, 0.55], ['B', 8, 0.6], ['oops', 2, 0.6], ['A\'', 6, 0.65]] });
const L = 'base', S = P.start, A = S.A, B = S.B, O = S.oops, D = S["A'"];
const mix = scaleFrom('G', 'mixo');
const ha = prog('G7 F G7 C G7 F C/E D7'), hb = prog('Em A7 Dm G7 Cmaj7 Bb Am7 D7'), ho = prog('G7 D7'), hd = prog('G7 F C/E Eb D7sus4 D7');
const v3 = (h, lo = 55, hi_ = 72) => voices(h, { n: 3, lo, hi: hi_ });
const HOOK = mel("G4:.5. B4:.5. D5:.5! r:.5 F5:.75! E5:.25 D5:1 | C5:.5. A4:.5. F4:.5. A4:.5. C5:1 r:1 | G4:.5. B4:.5. D5:.5! r:.5 F5:.75! G5:.25 A5:1 | G5:.5! E5:.5. C5:.5. E5:.5. G5:1 r:1 | B5:.5. G5:.5. F5:.5. D5:.5. F5:.75! E5:.25 D5:1 | A5:.5. F5:.5. C5:.5. F5:.5. A5:1! r:1 | G5:.5. E5:.5. C5:.5. D5:.5. E5:1 G5:1 | F#5:1.5! D5:.5 A4:1 r:1 |", { v: 0.66 });
const ADMIRE = mel("B4:3 G4:1 | C#5:3 E5:1 | D5:2 F5:1 A4:1 | B4:4 | E5:3 G5:1 | F5:2 D5:2 | C5:1.5 D5:.5 E5:1 C5:1 | D5:3 r:1 |", { v: 0.56 });
const mar = P.part('marimba', L, 0.85, -0.15), er = P.part('erhu', L, 0.62, 0.2), koto = P.part('koto', L, 0.55, -0.35), cel = P.part('strings_lo', L, 0.62, 0.05), bass = P.part('bass', L, 0.6, 0), stab = P.part('strings_spic', L, 0.4, 0.3), rd = P.part('reed', L, 0.5, 0.1);
const hammer = P.part('hyoshigi', L, 0.42, 0.35), wrench = P.part('atarigane', L, 0.22, -0.45), sand = P.part('hats', L, 0.22, 0.4), rat = P.part('shamisen', L, 0.55, -0.1), mallet = P.part('tom', L, 0.5, -0.25), thud = P.part('kick', L, 0.55, 0), crash = P.part('cymbal', L, 0.38, 0.15), pot = P.part('shime', L, 0.3, -0.2);
// the tools
const hm = '....x.......x...', hm2 = '....x.......x.xx';
hammer(0, grid('X...x...x.......|X...x...x.......|X...x...x...x.x.|X.x.X.x.XxXxX...', 80, { v: 0.7 })); for (const [b, n] of [[A, 8], [B, 8], [D, 6]]) { hammer(b, grid(rep(hm, n - 1) + hm2, 80, { v: 0.62 })); sand(b, grid(rep('x.ox.ox.ox.ox.ox', n - 1) + 'x.ox.ox.........', 70, { v: 0.5 })); thud(b, grid(rep('X.......x.x.....', n), 36, { v: 0.66 })); }
for (const [b, n] of [[0, 4], [A, 8], [B, 8], [D, 6]]) wrench(b, grid(rep('..........x.....|..o.......x..o..', n / 2), 86, { v: 0.6 }));
sand(2, grid('x.x.x.x.........|x.x.x.x.x.x.x.x.', 66, { v: 0.45 }));
for (const b of [1, A + 3, A + 7, B + 3, D + 3]) rat(b, mel('r:3 D4:.25x E4:.25x F4:.25x G4:.25x |', { v: 0.75 }));
for (const b of [A + 7, B + 7]) pot(b, grid('........x.xxX.x.', 70, { v: 0.6 })); mallet(B + 3, grid('........x.x.....', 50, { v: 0.6 })); mallet(D + 5, grid('........x.x.X...', 48, { v: 0.6 }));
// bass walks, one cello note under each chord
cel(0, mel('G2:4~ | G2:4~ | F2:4~ | D2:2~ D3:2~ |', { v: 0.34 })); for (const [b, h] of [[A, ha], [B, hb], [D, hd]]) { bass(b, bassline(h, ['R . . 3 5 . . .', 'R . . 3 5 . O a'], { v: 0.6, pcs: mix, gate: 0.7, art: 'st' })); cel(b, hold(voices(h, { n: 1, lo: 43, hi: 58 }), { v: 0.36 })); }
stab(A, chops(v3(ha), '..x.......x..x..', { v: 0.45, len: 0.25 })); stab(D, chops(v3(hd), '..x.......x..x..', { v: 0.48, len: 0.25 })); koto(B, figure(voices(hb, { n: 4, lo: 55, hi: 76 }), ['0 . 2 . . 3 . 1', '. 2 . 3 . . 2 .'], { v: 0.42 })); koto(0, mel('r:4 | r:4 | r:2 B4:.5 D5:.5 r:1 | r:4 |', { v: 0.5 }));
mar(A, HOOK); er(B, ADMIRE); mar(B, figure(voices(hb, { n: 3, lo: 60, hi: 79 }), ['. . . . 2 1 0 .', '. 0 1 . . . 2 .'], { v: 0.42 })); rd(B + 4, map(slice(ADMIRE, 16, 32), (e) => ({ v: e.v * 0.7, m: e.m - 12 })));
mar(D, slice(HOOK, 0, 16)); rd(D + 2, tr(slice(HOOK, 16, 24), -12)); mar(D + 4, mel('A5:.5. G5:.5. D5:.5. C5:.5. D5:1 F#5:1 | G5:.5! r:1.5 D5:.5 r:.5 G4:.5! r:.5 |', { v: 0.66 })); er(D + 4, mel('D5:4 | D5:2 r:2 |', { v: 0.5 }));
// the accident: down the stairs, a lid, silence
mallet(O, grid('X..xX..xX.x.....', 52, { v: 0.95 })); mallet(O, at(2.75, grid('X.x.X', 43, { v: 0.9 }))); crash(O + 1, hit(66, 2, 0.75)); thud(O + 1, hit(36, 1, 0.95, 'ac')); rat(O, mel('D5:2.5>D3 r:1.5 | r:4 |', { v: 0.6 }));
cel(O, mel('G2:1! r:3 | r:3 D3:1! |', { v: 0.5 })); rd(O + 1, mel('r:2.5 D4:1>C#4 r:.5 |', { v: 0.6 }));
export default P.done();
