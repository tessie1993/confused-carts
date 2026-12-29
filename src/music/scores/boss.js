// The boss. B minor with the flat second, 100 bpm and heavy: three notes, B up to C and down hard to F sharp, carried by everything that is big.
// The joke: in the middle the same three notes come from a tiny music box, very sweetly, until somebody sits on it.
import { Piece, mel, prog, tr, map, cat, at, slice, voices, hold, figure, bassline, grid, rep, harmony, scaleFrom, louder, cresc, run, hit } from '../theory.js';
import { chops } from './_kit.js';
const P = new Piece({ id: 'boss', bpm: 100, key: 'B minor, flat second', tail: 4, loop: [4, 44], form: [['intro', 4, 0.6], ['A', 8, 0.8], ["A'", 8, 0.9], ['march', 8, 0.7], ['box', 4, 0.3, 3], ['build', 4, 0.85], ['C', 8, 1]] });
const S = P.start, A = S.A, A2 = S["A'"], M = S.march, X = S.box, U = S.build, C = S.C;
const min = scaleFrom('B', 'aeolian'), phr = scaleFrom('B', 'phrygian'), inn = scaleFrom('B', 'in');
const hi = prog('B5 B5 B5 B5'), ha = prog('Bm C Bm F#7 G C Em F#'), ha2 = prog('Bm C Bm/D F#7 G C/E Em7 F#'), hm = prog('D A/C# Bm F#m G D/F# Em7 A7'), hx = prog('Bm C Bm F#'), hu = prog('Em Fdim F# F#7'), hc = prog('Bm C Bm F# G C Em F#7');
const v3 = (h, lo = 55, hi_ = 72) => voices(h, { n: 3, lo, hi: hi_ }), v4 = (h, lo = 52, hi_ = 74) => voices(h, { n: 4, lo, hi: hi_ });
// The three notes. Everything else in the piece is what happens around them.
const THREE = mel('B2:1! C3:1! F#2:2! |', { v: 0.86 }), three = (n = 0) => tr(THREE, n);
const answer = mel('r:2 D3:.75! D3:.75! C#3:.5! |', { v: 0.7 });
const BOSS = mel("F#4:1.5! F#4:.5 B4:2! | C5:1.5! B4:.5 G4:2 | F#4:1 G4:.5 F#4:.5 D4:1 B3:1 | C#4:2.5! r:.5 F#4:1 | D5:1.5! C5:.5 B4:2 | E5:1.5! D5:.5 C5:2 | B4:1 A4:.5 G4:.5 E4:1 G4:1 | A#4:2! F#4:2 |", { v: 0.76 });
const BOSS2 = mel("F#5:1.5! F#5:.5 B5:2! | C6:1.5! B5:.5 G5:2 | B5:1 A5:.5 G5:.5 F#5:1 D5:1 | A5:2.5! r:.5 F#5:1 | G5:1.5! F#5:.5 E5:2 | F#5:1.5! E5:.5 D5:2 | E5:1 G5:1 C6:1 E6:1 | C#6:2! A#5:1 F#5:1 |", { v: 0.78 });
const PROUD = mel("A4:1! D5:1 F#5:1.5 E5:.5 | E5:2 C#5:1 A4:1 | B4:1! D5:1 F#5:1.5 G5:.5 | A5:3! F#5:1 | G5:1.5 F#5:.5 E5:1 D5:1 | F#5:1.5 E5:.5 D5:1 A4:1 | G4:1 B4:1 D5:1 G5:1! | E5:1.5! C#5:.5 A4:1 C#5:1 |", { v: 0.68 });

// base: cellos and biwa hammer the floor, spiccato in 16ths behind the tune, gong
const cel = P.part('strings_lo', 'base', 0.8, -0.1), sp = P.part('strings_spic', 'base', 0.66, 0.2), biwa = P.part('biwa', 'base', 0.72, -0.3), pad = P.part('strings_hi', 'base', 0.56, 0.1), sh = P.part('shime', 'base', 0.4, 0.25), gong = P.part('gong', 'base', 0.66, 0), air = P.part('pad', 'base', 0.34, 0), box = P.part('bells', 'base', 0.6, 0.25), clap = P.part('hyoshigi', 'base', 0.32, -0.4), koto = P.part('koto', 'base', 0.55, 0.35);
for (let b = 0; b < 4; b++) cel(b, b < 3 ? three() : mel('B2:1! C3:1! F#2:1! C2:1! |', { v: 0.86 }));
biwa(0, cat(answer, mel('r:4 |'), answer, mel('r:1 F#3:.25! G3:.25 F#3:.25 D3:.25 C3:.5! B2:1.5! |', { v: 0.72 })));
for (const [b, h] of [[A, ha], [A2, ha2]]) cel(b, bassline(h, ['R! _ R! _ 5! _ _ _', 'R! _ R! _ 5! _ O a'], { v: 0.66, lo: 36, pcs: min }));
const st1 = '0! 0 1 0 2! 0 1 0 0! 0 1 0 2! 1 n 1', st2 = '0! 1 0 2! 0 1 0! 2 0 1 0! 2 1 0 1! p';
sp(A, figure(v3(ha), [st1, st2], { step: 0.25, v: 0.3, pcs: min })); sp(A2, figure(v3(ha2), [st2, st1], { step: 0.25, v: 0.45, pcs: min })); sp(U, cresc(figure(v3(hu), [st1], { step: 0.25, v: 0.45, pcs: min }), 0.6, 1.4)); sp(C, figure(v3(hc), [st1, st1, st2, st1], { step: 0.25, v: 0.5, pcs: phr }));
sp(M, chops(v3(hm, 55, 74), 'x...x...x...x.x.', { v: 0.45, len: 0.35 })); cel(M, bassline(hm, ['R _ _ _ 5 _ _ _', 'R _ _ _ 5 _ 3 a'], { v: 0.56, lo: 38, pcs: scaleFrom('D', 'major') }));
cel(X, mel('B2:4~ | C3:4~ | B2:4~ | F#2:4~ |', { v: 0.3, art: 'lg' })); cel(U, mel('E2:1! E2:1! E2:1! E2:1! | F2:1! F2:1! F2:1! F2:1! | F#2:.5! F#2:.5 F#2:.5! F#2:.5 F#2:.5! F#2:.5 F#2:.5! F#2:.5 | F#2:.5! F#2:.5 F#2:.5! F#2:.5 F#2:2~! |', { v: 0.75 }));
cel(C, bassline(hc, ['R! R R! R 5! R R! R', 'R! R R! R 5! R O! a'], { v: 0.66, lo: 36, pcs: phr, art: 'st' }));
pad(A, hold(v3(ha), { v: 0.3 })); pad(A2, hold(v3(ha2), { v: 0.42 })); pad(M, hold(v3(hm, 57, 76), { v: 0.34 })); pad(U, hold(v3(hu, 58, 77), { v: 0.4, art: 'tr', swell: 0.8 })); pad(C, hold(v3(hc, 60, 77), { v: 0.44, art: 'tr' }));
air(0, hold(v3(hi, 47, 64), { v: 0.45 })); air(X, hold(v3(hx, 50, 67), { v: 0.22 }));
koto(A2, figure(v4(ha2, 62, 81), ['. . . . 3 . 2 .', '. . 3 2 . . 1 .'], { v: 0.44, gate: 1.4 })); koto(A - 1, at(2, run('B4', 8, 0.25, inn, { v: 0.5, a: 'n' }))); koto(C - 1, at(2, run('F#4', 8, 0.25, inn, { v: 0.6, a: 'n' })));
for (const [b, v] of [[0, 0.85], [A, 0.7], [M, 0.6], [C, 0.9]]) gong(b, hit(35, 8, v));
sh(2, grid('x...x...x...x...|x.x.x.x.xxxxXXXX', 64, { v: 0.75 })); sh(A, grid(rep('x,,,x,,,x,,,x,,,', 7) + 'x,,,x,,,x.x.xxxx', 62, { v: 0.66, hi: 64 })); sh(A2, grid(rep('x,ox,x,ox,ox,ox,', 7) + 'x,ox,x,oxxxxXXXX', 62, { v: 0.68, hi: 64 })); sh(C, grid(rep('xooxxooxxooxxooX', 7) + 'XxxxXxxxXXXXXXXX', 64, { v: 0.66, hi: 66 }));
clap(M, grid(rep('....x.......x...', 7) + '....x.....x.x.x.', 80, { v: 0.6 }));
// the music box: the three notes, sweet and tiny, an octave band nobody else uses
box(X, mel('B5:1 C6:1 F#5:2 | r:1 D6:.5 E6:.5 C6:1 G5:1 | B5:1 C6:1 F#5:1 D6:1 | C#6:1.5 E6:.5 F#6:1! r:1 |', { v: 0.62 }));

// drums: the boss walks. Big skins on 1 and 3, ensemble stamps the motif
const od = P.part('odaiko', 'drums', 1, 0), ens = P.part('taiko_ens', 'drums', 0.95, 0.1), nag = P.part('nagado', 'drums', 0.7, -0.25), tom = P.part('tom', 'drums', 0.55, 0.3), sn = P.part('snare', 'drums', 0.34, 0.1), kick = P.part('kick', 'drums', 0.55, 0), cym = P.part('cymbal', 'drums', 0.45, -0.15), imp = P.part('impact', 'drums', 0.75, 0), hat = P.part('hats', 'drums', 0.2, 0.3);
const stomp = 'X...X...X.......';
od(0, grid(rep(stomp, 3) + 'X...X...X...X...', 33)); ens(0, grid(rep(stomp, 3) + 'X...X...X..XX.X.', 40));
od(A, grid(rep('X.......X.....x.|X...X...X.......', 4), 33)); od(A2, grid(rep('X.....x.X.....x.|X...X...X..x..x.', 3) + 'X.....x.X.......|X...X...X.X.X.X.', 33)); od(M, grid(rep('X.......X.......', 7) + 'X...X...X.X.X...', 35, { v: 0.8 })); od(U, grid('X...X...X...X...|X...X...X...X...|X.X.X.X.X.X.X.X.|X.X.X.X.X.......', 33)); od(C, grid(rep('X.....X.X.X.....|X...X...X.....X.', 3) + 'X.....X.X.X.....|X...X...X..XX...', 33));
ens(A, grid(rep('................|............X.X.', 4), 40, { v: 0.85 })); ens(A2, grid(rep('....X.......X...|....X.......X.X.', 3) + '....X.......X...|X..X..X.X.X.X...', 40, { v: 0.85 })); ens(C, grid(rep(stomp + 'X...X...X..X..X.', 3) + stomp + 'X.X.X.X.XXX.....', 40));
nag(A, grid(rep('x..ox..ox..ox.o.', 7) + 'x..ox..oxxxxXXXX', 47, { v: 0.7, hi: 49 })); nag(A2, grid(rep('X.ooX.ooX.ooX.oo|X..oo.X.X..oXoXo', 3) + 'X.ooX.ooX.ooX.oo|XxxxXxxxXXXXXXXX', 47, { v: 0.74, hi: 49 })); nag(M, grid(rep('x...o.o.x...o...|x...o.o.x.o.o.o.', 4), 48, { v: 0.6 })); nag(U, cresc(grid('x...x...x...x...|x.x.x.x.x.x.x.x.|xoxoxoxoxoxoxoxo|XxxxXxxxXXXXX...', 47, { v: 0.8 }), 0.7, 1.2)); nag(C, grid(rep('XooXooXoXooXooXo', 7) + 'XxxXxxXxXXXXXXXX', 47, { v: 0.78, hi: 49 }));
tom(X + 3, grid('............XXXX', 41, { v: 0.95 })); tom(A + 7, grid('........XxXx....', 43, { v: 0.8 })); tom(M + 7, grid('........x.xxX.xx', 45, { v: 0.8 }));
sn(M, grid(rep('..o.x.o...o.x.oo', 7) + '..o.x.o.xxxxxxxx', 55, { v: 0.55 })); sn(C, grid(rep('....X.......X...', 7) + '....X...xxxxXXXX', 52, { v: 0.75 })); kick(A2, grid(rep('X.......X.......', 8), 36, { v: 0.8 })); kick(C, grid(rep('X...X...X...X...', 7) + 'X...X...XXXX....', 36, { v: 0.95 })); hat(C, grid(rep('x.o.x.o.x.o.x.oo', 8), 72, { v: 0.55 }));
for (const [b, v] of [[A, 0.7], [A2, 0.8], [A2 + 4, 0.6], [M, 0.6], [C, 1], [C + 4, 0.8]]) cym(b, hit(58, 4, v)); cym(3, hit(58, 4, 0.6, 'tr')); cym(U + 2, hit(58, 8, 0.8, 'tr'));
for (const [b, v] of [[0, 0.9], [A, 0.75], [C, 1], [U, 0.7]]) imp(b, hit(33, 5, v));

// drive: low brass carries the three notes under everything, tuba bass, a grinding pulse
const lb = P.part('brass_lo', 'drive', 0.88, 0.1), bass = P.part('bass', 'drive', 0.8, 0), sub = P.part('sub', 'drive', 0.55, 0), arp = P.part('synth_arp', 'drive', 0.32, -0.3), ris = P.part('riser', 'drive', 0.4, 0);
for (let b = 0; b < 4; b++) lb(b, louder(three(), 0.9 + b * 0.03));
for (const b of [A, A + 4]) { lb(b, three()); lb(b + 2, louder(three(), 0.9)); } lb(A + 6, three(-7)); lb(A2, three()); lb(A2 + 2, three(-4)); lb(A2 + 4, three(5)); lb(A2 + 6, mel('C3:1! D3:1! G2:2! |', { v: 0.86 }));
lb(M, hold(voices(hm, { n: 2, lo: 42, hi: 58 }), { v: 0.44 })); lb(U, cat(three(5), three(6), mel('F#2:1! G2:1! C#3:2! | F#2:.5! G2:.5! C#3:.5! G3:.5! F#3:2~! |', { v: 0.85 }))); lb(C, three()); lb(C + 1, mel('C3:4! |', { v: 0.82 })); lb(C + 2, three()); lb(C + 3, three(-5)); lb(C + 4, mel('G2:1! A2:1! D2:2! |', { v: 0.86 }).map((e) => ({ ...e, m: e.m + 12 }))); lb(C + 5, mel('C3:1! D3:1! G2:2! |', { v: 0.86 })); lb(C + 6, three(5)); lb(C + 7, mel('F#2:1! G2:1! C#3:1! F#3:1! |', { v: 0.9 }));
for (const [b, h] of [[A, ha], [A2, ha2]]) bass(b, bassline(h, ['R! . R! . R . . .', 'R! . R! . R . 5 a'], { v: 0.72, pcs: min })); bass(M, bassline(hm, ['R . . . 5 . . .'], { v: 0.6, art: 'st', gate: 0.7 })); bass(U, cresc(bassline(hu, ['R! R R R R! R R R'], { v: 0.68 }), 0.8, 1.2)); bass(C, bassline(hc, ['R! R R R! R R R! R', 'R! R R R! R R 5! a'], { v: 0.8, pcs: phr }));
sub(0, hit('B1', 8, 0.6)); sub(A, bassline(ha, ['R _ _ _ _ _ _ _'], { v: 0.55, lo: 28 })); sub(C, bassline(hc, ['R _ _ _ _ _ _ _'], { v: 0.65, lo: 28 }));
arp(A2, figure(v4(ha2), ['0! 1 2 0 1 2 0! 1 3! 1 2 0 1 2 1 2'], { step: 0.25, v: 0.34 })); arp(U, cresc(figure(v4(hu), ['0 1 2 3 0+ 3 2 1'], { step: 0.25, v: 0.4 }), 0.8, 1.4)); arp(C, figure(v4(hc), ['0+! 3 2 1+! 3 2 0+! 3 1+! 3 2 0+! 3 2 3! 1'], { step: 0.25, v: 0.42 })); ris(U + 2, hit(48, 8, 0.75)); ris(2, hit(48, 8, 0.5));

// lead: horns are the boss, violins join, then he marches about feeling important
const hn = P.part('horns', 'lead', 0.95, -0.15), vio = P.part('strings_hi', 'lead', 0.85, 0.2), sha = P.part('shamisen', 'lead', 0.85, 0.3), shk = P.part('shakuhachi', 'lead', 0.75, 0.05), fue = P.part('shinobue', 'lead', 0.5, 0.1), horn = P.part('reed', 'lead', 0.8, -0.05);
for (let b = 0; b < 3; b++) hn(b, louder(three(12 + (b === 2 ? 12 : 0)), 0.9)); hn(3, mel('B3:1! C4:1! F#3:1! C4:1! |', { v: 0.85 }));
hn(A, louder(BOSS, 1.1)); horn(A, louder(BOSS, 0.95)); for (let b = 0; b < 3; b++) horn(b, louder(three(24), 0.8));
shk(A, mel("r:4 | r:4 | r:4 | r:1 'F5 G5:.5 F#5:1.5 r:1 | r:4 | r:4 | r:4 | r:2 'C#5 D5:1 C#5:1 |", { v: 0.55 }));
hn(A2, louder(tr(BOSS, 0), 1.05)); vio(A2, BOSS2); sha(A2, mel('r:4 | r:2 G4:.25! B4:.25 C5:.25 B4:.25 G4:1 | r:4 | r:2 A4:.25! D5:.25 E5:.25 D5:.25 A4:1 | r:4 | r:2 F#4:.25! A4:.25 B4:.25 D5:.25 F#5:1 | r:4 | r:1 F#4:.25 F#4:.25 A#4:.25 C#5:.25 E5:.25 F#5:.25 A#5:1! r:.5 |', { v: 0.68 }));
vio(M, PROUD); hn(M, louder(tr(PROUD, -12), 0.8)); fue(M + 4, tr(slice(PROUD, 16, 32), 12)); sha(M + 3, mel('r:2 A4:.25 C#5:.25 E5:.25 F#5:.25 A5:1! |', { v: 0.6 })); sha(M + 7, mel('r:2 A4:.25 B4:.25 C#5:.25 E5:.25 G5:1! |', { v: 0.66 }));
shk(X + 3, mel("r:3 'F5 F#5:1>C5 |", { v: 0.5 })); // the box is sat on
vio(U, cresc(mel('G4:2 B4:2 | G#4:2 B4:1 D5:1 | A#4:2 C#5:2 | E5:2~ F#5:2~ |', { v: 0.65, art: 'lg' }), 0.8, 1.25)); hn(U, mel('E4:1.5! E4:.5 G4:2! | F4:1.5! F4:.5 B4:2! | F#4:1.5! F#4:.5 A#4:2! | E5:3! r:1 |', { v: 0.76 }));
hn(C, louder(BOSS, 1.1)); horn(C, louder(BOSS, 1.05)); vio(C, BOSS2); fue(C, map(slice(BOSS2, 0, 16), (e) => ({ v: e.v * 0.8 }))); vio(C, louder(harmony(BOSS2, hc, -2, phr), 0.68)); sha(C + 3, mel('r:2.5 F#5:.25 G5:.25 F#5:.25 E5:.25 C5:.5! |', { v: 0.66 })); sha(C + 7, mel('r:1 F#3:.25 A#3:.25 C#4:.25 E4:.25 F#4:.25 A#4:.25 C#5:.25 E5:.25 F#5:1! |', { v: 0.7 }));

// choir: his followers, mostly shouting the three notes back
const ch = P.part('choir', 'choir', 0.8, 0), yell = P.part('choir_shout', 'choir', 0.68, 0.05);
ch(0, hold(voices(hi, { n: 3, lo: 47, hi: 66 }), { v: 0.5 })); ch(A2, hold(v4(ha2), { v: 0.52 })); ch(M, hold(v4(hm, 55, 76), { v: 0.44 })); ch(U, hold(v4(hu, 57, 78), { v: 0.6, swell: 0.7, art: 'n' })); ch(C, hold(v4(hc, 55, 78), { v: 0.66, art: 'n' }));
const call = (b, beat, s, v = 0.8, l = 0.5) => yell(b, at(beat, hit(52, l, v, s)));
for (const b of [A + 1, A + 5, A2 + 1, A2 + 5]) { call(b, 2, 'ha'); call(b, 2.75, 'ha', 0.7); } call(3, 3.5, 'yo'); call(A + 7, 3, 'ho', 0.9, 1); call(A2 + 7, 3, 'yo', 0.9, 1); call(M + 3, 3, 'ei', 0.7); call(M + 7, 3, 'ei', 0.8); call(X + 3, 3, 'ho', 0.45); call(U + 3, 2.5, 'yo', 1, 1.2); for (const b of [0, 2, 4, 6]) { call(C + b, 3, 'ha', 0.9); call(C + b + 1, 3, 'ho', 0.9); }
P.cut(X, X + 3.75, ['bells', 'strings_lo', 'pad', 'shakuhachi', 'choir_shout', 'tom']); P.cut(U + 3.75, C, ['choir_shout', 'riser']);
export default P.done();
