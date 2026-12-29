// Seasons cup. E lydian over ice, C sharp minor by the stove, 138 bpm: sleigh bells and taiko hurry, a shamisen that has had a warm bath does not.
// The joke: it falls asleep on a long note, slides off the stool, snores, is woken by the clappers and catches up at double speed.
import { Piece, mel, prog, tr, map, cat, at, slice, voices, hold, figure, bassline, grid, rep, harmony, scaleFrom, louder, cresc, run, hit } from '../theory.js';
import { chops } from './_kit.js';
const P = new Piece({ id: 'seasons', bpm: 138, key: 'E lydian / C sharp minor', tail: 4, loop: [4, 56], form: [['intro', 4, 0.45], ['A', 8, 0.65], ["A'", 8, 0.72], ['ice', 8, 0.6], ['nap', 4, 0.35, 1], ['build', 4, 0.75], ['drop', 8, 1], ['thaw', 8, 0.8], ['turn', 4, 0.55]] });
const S = P.start, A = S.A, A2 = S["A'"], I = S.ice, N = S.nap, U = S.build, D = S.drop, W = S.thaw, T = S.turn;
const lyd = [4, 6, 8, 10, 11, 1, 3], min = scaleFrom('C#', 'aeolian');
const hi = prog('Eadd9 F#/E Eadd9 F#/E'), ha = prog('Eadd9 F#/E C#m7 Bsus4,B Eadd9 F#/E G#m7 B7sus4,B'), ha2 = prog('C#m7 A Eadd9 B C#m7 A F#7 B7sus4,B'), hc = prog('C#m G#m/B A E/G# F#m7 C#m/E D#dim G#7'), hn_ = prog('Amaj7 Amaj7 G#m7 G#m7'), hu = prog('F#m7 G#m7 A B7sus4,B'), hw = prog('A B/A G#m7 C#m7 F#m7 B Eadd9 B7sus4,B'), ht = prog('Eadd9 F#/E Amaj7 B');
const v3 = (h, lo = 55, hi_ = 73) => voices(h, { n: 3, lo, hi: hi_ }), v4 = (h, lo = 54, hi_ = 76) => voices(h, { n: 4, lo, hi: hi_ });
// The hook: long, late and downhill, with one step up that nobody asked for (the A sharp).
const HOOK = mel("B4:2.5>C#5 G#4:1.5 | A#4:1.5! G#4:.5 E4:2 | E4:1 G#4:.5 B4:.5 C#5:2>B4 | F#4:3 r:1 |", { v: 0.68 });
const HOOK2 = mel("E5:2.5>D#5 B4:1.5 | C#5:1.5! B4:.5 A#4:1 F#4:1 | G#4:1 B4:.5 D#5:.5 F#5:2>E5 | E5:2! D#5:1 r:1 |", { v: 0.7 });
const COLD = mel("G#5:1 E5:1 C#5:1.5 D#5:.5 | D#5:2 F#5:2 | C#5:1 E5:1 A5:1.5 G#5:.5 | G#5:3 r:1 | A5:1 F#5:1 C#5:1.5 E5:.5 | E5:2 C#5:2 | F#5:1 A5:1 D#6:1.5 C#6:.5 | C6:2! D#5:1 G#5:1 |", { v: 0.64 });
const WARM = mel("E4:1.5! F#4:.5 A4:2 | F#4:1.5 A4:.5 B4:2 | B4:1.5! A4:.5 F#4:1 D#4:1 | E4:2 G#4:2 | A4:1.5! B4:.5 C#5:2 | D#5:1.5 C#5:.5 B4:2 | G#4:1 B4:1 E5:2! | F#5:2 D#5:2 |", { v: 0.66 });

// base: icy koto ostinato, bells, warm cellos, sleigh bells on the eighths
const koto = P.part('koto', 'base', 0.72, -0.3), mar = P.part('marimba', 'base', 0.55, 0.3), bell = P.part('bells', 'base', 0.36, 0.4), cel = P.part('strings_lo', 'base', 0.68, 0.1), pad = P.part('strings_hi', 'base', 0.46, 0.05), sleigh = P.part('atarigane', 'base', 0.24, -0.45), sp = P.part('strings_spic', 'base', 0.5, 0.25), sticks = P.part('hyoshigi', 'base', 0.36, 0.35), stove = P.part('shime', 'base', 0.34, -0.15);
koto(0, figure(v4(hi, 59, 80), ['0 2 3 . 2 3 . 2', '1 3 2 . 3 1 . 3', '0 2 . 3 . 2 3 .', '. 3 2 1 0 1 2 3'], { v: 0.5, art: 'n', gate: 1.8 }));
koto(A, figure(v4(ha, 59, 80), ['0 . . 2 . . 3 .', '1 . . 3 . . 2 .'], { v: 0.46, art: 'n', gate: 2 })); koto(I, figure(v4(hc, 61, 82), ['3 2 1 0 3 2 1 0', '3 1 2 0 3 1 2 0', '0 1 2 3 2 1 0 1', '3 . 2 . 1 . 2 3'], { v: 0.44, gate: 1 })); koto(D, figure(v4(ha, 59, 80), ['0 2 . 3 . 2 0 .', '1 2 . 3 . 1 2 .'], { v: 0.44, gate: 1.2 })); koto(T, figure(v4(ht, 59, 80), ['0 2 3 . 2 3 . 2', '1 3 2 . 3 1 . 3'], { v: 0.46, art: 'n', gate: 1.8 }));
mar(A2, figure(v4(ha2, 56, 78), ['. . 0 . . . 2 .', '. . 1 . . 3 . 2'], { v: 0.5, art: 'n' })); mar(W, figure(v4(hw, 56, 78), ['0 . 2 3 . 2 0 .', '1 . 2 3 . 1 2 .'], { v: 0.52, art: 'n' }));
sp(A2, chops(v3(ha2), '..x...x...x...x.', { v: 0.42, len: 0.3 })); sp(D, chops(v3(ha), '..x.x.x...x.x.x.', { v: 0.48, len: 0.25 })); sp(U, cresc(chops(v3(hu), 'x.x.x.x.x.x.x.x.', { v: 0.48, len: 0.25 }), 0.6, 1.4));
cel(0, mel('E3:4~ | E3:4~ | E3:4~ | E3:2~ B2:2~ |', { v: 0.42 })); cel(A, bassline(ha, ['R _ _ _ _ 5 _ _'], { v: 0.5, lo: 38, art: 'lg' })); cel(A2, bassline(ha2, ['R _ _ 5 _ _ O _', 'R _ _ 5 _ 3 _ a'], { v: 0.52, lo: 38, pcs: lyd })); cel(I, mel('C#3:2 G#3:2 | B2:2 D#3:2 | A2:2 E3:2 | G#2:2 B2:2 | F#2:2 C#3:2 | E3:2 C#3:2 | D#3:2 A3:2 | G#2:2 C3:2 |', { v: 0.5, art: 'lg' })); cel(N, mel('A2:4~ | A2:4~ | G#2:4~ | G#2:4~ |', { v: 0.3 })); cel(U, bassline(hu, ['R . R . R . R a'], { v: 0.56, lo: 38, art: 'st', pcs: lyd })); cel(D, bassline(ha, ['R . . 5 . . O .', 'R . . 5 . 3 . a'], { v: 0.56, lo: 38, art: 'st', gate: 0.7, pcs: lyd })); cel(W, bassline(hw, ['R _ _ 5 _ _ R _', 'R _ _ 5 _ 3 _ a'], { v: 0.54, lo: 38, pcs: lyd })); cel(T, bassline(ht, ['R _ _ _ 5 _ _ _'], { v: 0.46, lo: 38 }));
pad(A2, hold(v3(ha2), { v: 0.34 })); pad(I, hold(v3(hc, 60, 79), { v: 0.4, art: 'tr' })); pad(N, hold(v3(hn_), { v: 0.22 })); pad(D, hold(v3(ha, 57, 76), { v: 0.36 })); pad(W, hold(v3(hw), { v: 0.38 })); pad(U, hold(v3(hu), { v: 0.4, swell: 0.8, art: 'tr' }));
// sleigh bells: two hands of eighths, a shake before each new section
const jing = 'X.o.x.o.X.o.x.o.', shake = 'X.o.x.o.xxxxXXXX';
for (const [b, n, v] of [[0, 4, 0.5], [A, 8, 0.62], [A2, 8, 0.66], [I, 8, 0.6], [D, 8, 0.78], [W, 8, 0.66], [T, 4, 0.55]]) sleigh(b, grid(rep(jing, n - 1) + shake, 86, { v }));
sleigh(N, grid(rep('X...............', 4), 86, { v: 0.3 }));
bell(0, mel('r:2 G#6:2 | r:4 | r:2 F#6:2 | r:4 |', { v: 0.4 })); bell(I, mel('C#6:2 r:2 | r:4 | A5:2 r:2 | r:4 | F#6:2 r:2 | r:4 | D#6:2 r:2 | r:2 G#6:2 |', { v: 0.46 })); bell(W + 7, mel('r:2 B5:.5 D#6:.5 F#6:1 |', { v: 0.44 }));
for (const b of [A + 3, A + 7, A2 + 3, I + 7, D + 3, W + 3]) sticks(b, grid('............X.X.', 84, { v: 0.6 }));
stove(N, grid('x...............|x...............|x...............|................', 60, { v: 0.4 })); sticks(N + 3, grid('........X...X.X.', 80, { v: 0.95 })); // wake up

// drums: the sleigh: a galloping taiko that never notices the shamisen's mood
const od = P.part('odaiko', 'drums', 0.9, 0), nag = P.part('nagado', 'drums', 0.72, -0.2), sh = P.part('shime', 'drums', 0.42, 0.2), sn = P.part('snare', 'drums', 0.28, 0.1), kick = P.part('kick', 'drums', 0.55, 0), cym = P.part('cymbal', 'drums', 0.4, -0.1), tom = P.part('tom', 'drums', 0.55, 0.25), ens = P.part('taiko_ens', 'drums', 0.75, 0.1);
const g1 = 'X..ox...X..ox.o.', g2 = 'X..ox.o.X..oxoxo';
od(0, grid('X...............|X...............|X.......X.......|X.......X...X.X.', 36, { v: 0.8 })); for (const b of [A, A2]) od(b, grid(rep('X.......X.......', 7) + 'X.......X...X.X.', 36, { v: 0.85 })); od(I, grid(rep('X...........x...', 7) + 'X...X...X.X.X...', 34, { v: 0.85 })); od(D, grid(rep('X.....x.X.......|X.....x.X...x...', 3) + 'X.....x.X.......|X..X..X.X.......', 36)); od(W, grid(rep('X.........x.....|X.......X...x...', 4), 36, { v: 0.9 })); od(T, grid('X.......x.......|X.......x.......|X.......x.......|X...X...X.X.XXXX', 36, { v: 0.8 })); od(U, grid('X.......X.......|X.......X.......|X...X...X...X...|X.X.X.X.X.......', 36, { v: 0.9 }));
nag(0, grid('................|................|' + g1 + '|' + g2, 48, { v: 0.55, hi: 50 })); nag(A, grid(rep(g1, 7) + g2, 48, { v: 0.66, hi: 50 })); nag(A2, grid(rep(g1 + g2, 3) + g1 + 'X..ox.o.XxxxXXXX', 48, { v: 0.72, hi: 50 })); nag(I, grid(rep('x..,x...x..,x...', 7) + 'x..,x...xoxoxXxX', 46, { v: 0.62, hi: 48 })); nag(U, cresc(grid('x...x...x...x...|x.o.x.o.x.o.x.o.|xoxoxoxoxoxoxoxo|XxxxXxxxXXXXX...', 48, { v: 0.8 }), 0.7, 1.15)); nag(D, grid(rep(g2 + 'X.xox.oxX.xox.ox', 3) + g2 + 'X..X..X.XxXxXXXX', 48, { v: 0.85, hi: 50 })); nag(W, grid(rep(g1 + g2, 4), 48, { v: 0.72, hi: 50 }));
for (const [b, n] of [[A, 8], [A2, 8], [I, 8], [D, 8], [W, 8]]) sh(b, grid(rep('..o...o...o...o.|..o...o...o.o.o.', n / 2), 69, { v: 0.6, hi: 71 }));
sn(D, grid(rep('....X.......X...', 7) + '....X...xxxxXXXX', 55, { v: 0.65 })); sn(W, grid(rep('....x.......x.o.', 8), 55, { v: 0.55 })); for (const [b, v] of [[A2, 0.6], [D, 0.82], [W, 0.65]]) kick(b, grid(rep('X.......X.......', 8), 36, { v }));
for (const [b, v] of [[A, 0.55], [I, 0.5], [D, 0.9], [D + 4, 0.6], [W, 0.6]]) cym(b, hit(62, 4, v)); cym(U + 2, hit(62, 8, 0.65, 'tr'));
tom(A2 + 7, grid('........x.xxX.xx', 45, { v: 0.75 })); tom(N + 1, grid('............x.o.', 40, { v: 0.5 })); ens(D, grid(rep('X...............|............X.X.', 4), 40, { v: 0.85 }));

// drive
const bass = P.part('bass', 'drive', 0.82, 0), lb = P.part('brass_lo', 'drive', 0.55, 0.15), arp = P.part('synth_arp', 'drive', 0.3, -0.35), sub = P.part('sub', 'drive', 0.45, 0), ris = P.part('riser', 'drive', 0.35, 0), imp = P.part('impact', 'drive', 0.55, 0);
bass(A, bassline(ha, ['R . . R . . 5 .', 'R . . R . 5 . a'], { v: 0.66, pcs: lyd })); bass(A2, bassline(ha2, ['R . R . 5 . R .', 'R . R . 5 . 3 a'], { v: 0.7, pcs: lyd })); bass(I, bassline(hc, ['R _ _ _ 5 _ _ a'], { v: 0.6, pcs: min })); bass(U, cresc(bassline(hu, ['R R R R R R R a'], { v: 0.62, pcs: lyd }), 0.8, 1.2)); bass(D, bassline(ha, ['R! . R O . R 5 .', 'R! . R O . 5 3 a'], { v: 0.76, pcs: lyd })); bass(W, bassline(hw, ['R . . R 5 . R .', 'R . . R 5 . 3 a'], { v: 0.72, pcs: lyd })); bass(T, bassline(ht, ['R _ _ _ 5 _ _ _'], { v: 0.55 }));
const low = (h) => voices(h, { n: 2, lo: 40, hi: 57 });
lb(A2, hold(low(ha2), { v: 0.36 })); lb(U, hold(low(hu), { v: 0.56, art: 'n', swell: 0.7 })); lb(D, chops(low(ha), 'x.....x.........', { v: 0.6, len: 0.6 })); lb(W, hold(low(hw), { v: 0.44 }));
arp(I, figure(v4(hc), ['0 1 2 3 2 1 2 3'], { step: 0.25, v: 0.34 })); arp(D, figure(v4(ha, 60, 82), ['0+ 3 2 3 1+ 3 2 3'], { step: 0.25, v: 0.36 })); sub(D, bassline(ha, ['R _ _ _ _ _ _ _'], { v: 0.55, lo: 28 })); ris(U + 2, hit(48, 8, 0.6)); imp(D, hit(36, 4, 0.8));

// lead: the warm one (shamisen, erhu, voice) against the cold one (flute, koto, bells)
const sha = P.part('shamisen', 'lead', 0.95, -0.15), er = P.part('erhu', 'lead', 0.8, 0.15), fue = P.part('shinobue', 'lead', 0.56, 0.1), vio = P.part('strings_hi', 'lead', 0.7, 0.25), hn = P.part('horns', 'lead', 0.72, -0.1), shk = P.part('shakuhachi', 'lead', 0.8, 0);
sha(A, HOOK); sha(A + 4, HOOK2); er(A + 2, mel("r:4 | r:2 G#4:1 B4:1 | r:4 | r:4 | r:4 | r:4 |", { v: 0.5 })); fue(A, mel('r:4 | r:4 | r:4 | r:2 B5:.25 C#6:.25 D#6:.25 F#6:.25 B5:1 | r:4 | r:4 | r:4 | r:2.5 F#6:.5. D#6:.5. B5:.5. |', { v: 0.5 }));
er(A2, HOOK); er(A2 + 4, HOOK2); sha(A2, mel('r:3 E4:.25 F#4:.25 G#4:.5 | r:4 | r:2.5 B4:.5. G#4:.5. E4:.5. | r:2 D#4:.5 F#4:.5 B4:1 | r:3 C#4:.5 E4:.5 | r:4 | r:2.5 F#4:.25 G#4:.25 A#4:.25 C#5:.25 E5:.5! | r:4 |', { v: 0.6 }));
fue(I, COLD); vio(I + 4, louder(slice(COLD, 16, 32), 0.7)); shk(I, mel('r:4 | r:2 F#4:2 | r:4 | r:1 B4:1 G#4:2 | r:4 | r:2 G#4:2 | r:4 | r:4 |', { v: 0.55 }));
// the nap
sha(N, mel('B4:2.5>C#5 G#4:1.5 | A#4:5>E4 r:3 | r:4 | r:3 E4:.25 G#4:.25 B4:.25 C#5:.25 |', { v: 0.62 })); P.part('brass_lo', 'lead', 0.5, 0.3)(N + 2, mel('r:1 G#1:2>A#1 r:1 |', { v: 0.6 }));
sha(U, mel('C#5:.25 B4:.25 A4:.25 B4:.25 C#5:.5. E5:.5. C#5:.25 B4:.25 A4:.25 B4:.25 C#5:1 | D#5:.25 C#5:.25 B4:.25 C#5:.25 D#5:.5. F#5:.5. D#5:.25 C#5:.25 B4:.25 C#5:.25 D#5:1 |', { v: 0.7 })); vio(U, cresc(mel('A4:4 | B4:4 | C#5:2 E5:2 | F#5:2~ B5:2~ |', { v: 0.6, art: 'lg' }), 0.8, 1.2)); hn(U, mel('C#4:2 F#4:2 | D#4:2 G#4:2 | E4:2 A4:2 | F#4:3! r:1 |', { v: 0.62 }));
sha(D, HOOK); sha(D + 4, HOOK2); vio(D, tr(HOOK, 12)); vio(D + 4, HOOK2); hn(D, louder(tr(HOOK, -12), 0.95)); hn(D + 4, louder(tr(HOOK2, -12), 0.95)); fue(D, map(tr(HOOK, 12), (e) => ({ v: e.v * 0.85, a: e.a === 'sl' ? 'n' : e.a, to: undefined })));
er(W, WARM); hn(W, louder(tr(WARM, -12), 0.8)); fue(W + 4, map(slice(COLD, 0, 16), (e) => ({ v: e.v * 0.7 }))); sha(W, mel('r:3 A4:.5 E4:.5 | r:4 | r:3 D#4:.5 F#4:.5 | r:2 G#4:.25 B4:.25 C#5:.25 E5:.25 G#5:1! | r:4 | r:3 B4:.5 F#4:.5 | r:4 | r:2 B4:.5 A4:.5 F#4:.5 D#4:.5 |', { v: 0.6 }));
shk(T, mel('B4:2 G#4:2 | A#4:2 F#4:2 | G#4:1 A4:1 C#5:2 | D#5:2 B4:1 r:1 |', { v: 0.58 })); sha(T + 3, mel('r:2 F#4:.5. B4:.5. D#5:.5. F#5:.5. |', { v: 0.62 }));

// choir
const ch = P.part('choir', 'choir', 0.62, 0), yell = P.part('choir_shout', 'choir', 0.55, 0.1), so = P.part('voice', 'choir', 0.6, -0.1);
ch(A2, hold(v4(ha2), { v: 0.38 })); ch(U, hold(v4(hu, 56, 78), { v: 0.5, swell: 0.6, art: 'n' })); ch(D, hold(v4(ha, 56, 78), { v: 0.6, art: 'n' })); ch(W, hold(v4(hw), { v: 0.48 }));
so(I, mel('C#5:4_ | B4:4_ | C#5:4_ | B4:3_ r:1 | C#5:4_ | E5:4_ | F#5:4_ | D#5:4 |', { v: 0.45 })); so(D + 3, mel('r:2 B4:2>F#4 |', { v: 0.6 }));
const call = (b, beat, s, v = 0.72, l = 0.5) => yell(b, at(beat, hit(57, l, v, s)));
call(3, 3, 'yo', 0.7, 1); call(A + 7, 3, 'ho'); call(A2 + 7, 3, 'ei'); call(N + 3, 3.25, 'ha', 0.7); call(U + 3, 2.5, 'yo', 1, 1); for (const b of [1, 3, 5]) call(D + b, 3, 'ho'); call(D + 7, 2, 'ha', 0.9); call(W + 7, 3, 'ho');
P.cut(N + 1.5, N + 3, ['shamisen', 'brass_lo', 'shime', 'strings_lo', 'strings_hi', 'atarigane', 'tom']);
export default P.done();
