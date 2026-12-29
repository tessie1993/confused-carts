// Dark cup. G phrygian and the in scale, 104 bpm, a night procession that starts with one pair of feet and ends as a crowd. Fox flutes call
// "kon", a lone fiddle walks with them. The joke: one young fox sings the tune a half step too high, is shushed, and slides down into place.
import { Piece, mel, prog, tr, map, cat, at, slice, voices, hold, figure, bassline, grid, rep, harmony, scaleFrom, louder, cresc, run, hit } from '../theory.js';
import { chops } from './_kit.js';
const P = new Piece({ id: 'dark', bpm: 104, key: 'G phrygian', tail: 5, loop: [4, 44], form: [['feet', 4, 0.25, 4], ['A', 8, 0.5, 2], ["A'", 8, 0.65, 1], ['B', 8, 0.7], ['still', 4, 0.3, 2], ['rise', 4, 0.75], ['parade', 8, 1]] });
const S = P.start, A = S.A, A2 = S["A'"], B = S.B, X = S.still, U = S.rise, D = S.parade;
const phr = scaleFrom('G', 'phrygian'), inn = scaleFrom('G', 'in');
const hi = prog('Gm Gm Gm Gm'), ha = prog('Gm Bb Cm Gm Eb Ab Dsus4 Gm'), ha2 = prog('Gm Bb Cm Eb Ab Fm Dsus4 Gm'), hb = prog('Cm Fm Bb7 Eb Ab Fm Dsus4 D'), hx = prog('Gm Gm Ab Ab'), hu = prog('Cm Eb Ab Dsus4,D');
const v3 = (h, lo = 55, hi_ = 72) => voices(h, { n: 3, lo, hi: hi_ }), v4 = (h, lo = 51, hi_ = 74) => voices(h, { n: 4, lo, hi: hi_ });
// The tune: a step up of a half tone, a wide leap, and down the lantern street.
const FOX = mel("G4:1.5 Ab4:.5 D5:2 | C5:1 Ab4:.5 G4:.5 D4:2 | Eb4:1 G4:1 C5:1.5 D5:.5 | D5:3! r:1 | Eb5:1.5 D5:.5 G5:2 | Eb5:1 C5:.5 Ab4:.5 C5:2 | D5:1 Eb5:.5 D5:.5 A4:1 C5:1 | G4:3 r:1 |", { v: 0.66 });
const WALK = mel("C5:2 Eb5:1 G5:1 | F5:3 C5:1 | D5:2 F5:1 Ab5:1 | G5:3 r:1 | Ab5:2 G5:1 Eb5:1 | F5:2 C5:1 Ab4:1 | A4:1.5 D5:.5 G5:2 | F#5:3! r:1 |", { v: 0.68 });
const KON = mel("r:2.5 'Ab5 G5:.25! r:.25 'Ab5 G5:.25! r:.75 |", { v: 0.6 });

// base: the walking bell, plucked strings, low drone, the biwa that tells the story
const koto = P.part('koto', 'base', 0.66, -0.3), biwa = P.part('biwa', 'base', 0.66, -0.15), cel = P.part('strings_lo', 'base', 0.72, 0.1), pad = P.part('strings_hi', 'base', 0.44, 0.05), air = P.part('pad', 'base', 0.34, 0), bell = P.part('bells', 'base', 0.34, 0.4), step = P.part('atarigane', 'base', 0.24, -0.4), wood = P.part('hyoshigi', 'base', 0.34, 0.4), gong = P.part('gong', 'base', 0.55, 0), mar = P.part('marimba', 'base', 0.5, 0.25);
koto(0, mel('r:4 | r:2 D5:1 Ab4:1 | r:4 | r:1 G4:.5 Ab4:.5 D5:2 |', { v: 0.5 }));
koto(A, figure(v4(ha, 55, 76), ['0 . . 2 . . 3 .', '. . 1 . . 2 . .'], { v: 0.42, art: 'n', gate: 2.5 })); koto(A2, figure(v4(ha2, 55, 76), ['0 . 2 . 3 . 2 .', '1 . 2 . 3 . 1 .'], { v: 0.46, art: 'n', gate: 2 })); koto(B, figure(v4(hb), ['0 1 2 . 3 2 1 .', '0 2 3 . 2 1 0 .'], { v: 0.46, art: 'n', gate: 1.8 })); koto(D, figure(v4(ha, 57, 79), ['0 . 3 2 . 3 0 2', '1 . 3 2 . 3 1 2'], { v: 0.48, gate: 1.2 }));
mar(A2, figure(v3(ha2, 55, 74), ['. . . . . . 0 1', '. . . . 2 1 . .'], { v: 0.4, art: 'n' })); mar(U, cresc(figure(v3(hu), ['0 1 2 1 0 1 2 1'], { v: 0.5, art: 'n' }), 0.6, 1.3)); mar(D, figure(v3(ha, 55, 74), ['0 . 1 2 . 1 2 .', '0 . 2 1 . 2 1 0'], { v: 0.48, art: 'n' }));
biwa(0, mel("G3:1! r:3 | r:4 | G3:.5! r:1.5 'Ab3 G3:2 | r:4 |", { v: 0.7 })); biwa(A, mel("r:4 | r:2 Ab3:.25 G3:.25 D3:.5 G3:1 | r:4 | r:2.5 'Ab3 G3:.5! D3:1 | r:4 | r:2 C4:.25 Bb3:.25 Ab3:.5 Eb3:1! | r:4 | r:2 D3:.25 Eb3:.25 G3:.25 Ab3:.25 G3:1! |", { v: 0.6 })); biwa(X, mel("G3:.5! r:3.5 | r:4 | r:2 Ab3:.5! r:1.5 | r:1 G3:.25 Ab3:.25 C4:.25 D4:.25 Eb4:1! r:1 |", { v: 0.72 }));
cel(0, mel('G2:4~ | G2:4~ | G2:4~ | G2:4~ |', { v: 0.36 })); cel(A, bassline(ha, ['R _ _ _ _ _ 5 _'], { v: 0.44, lo: 39, art: 'lg' })); cel(A2, bassline(ha2, ['R _ _ 5 _ _ O _', 'R _ _ 5 _ _ R a'], { v: 0.5, lo: 39, pcs: phr })); cel(B, bassline(hb, ['R _ _ _ 5 _ _ _', 'R _ _ _ 5 _ 3 a'], { v: 0.52, lo: 39, pcs: phr })); cel(X, hold(voices(hx, { n: 2, lo: 43, hi: 58 }), { v: 0.3 })); cel(U, bassline(hu, ['R . R . R . R a'], { v: 0.56, lo: 39, art: 'st', pcs: phr })); cel(D, bassline(ha, ['R . . 5 R . O .', 'R . . 5 R . 5 a'], { v: 0.58, lo: 39, art: 'st', gate: 0.75, pcs: phr }));
pad(A2, hold(v3(ha2), { v: 0.3 })); pad(B, hold(v3(hb, 58, 77), { v: 0.4 })); pad(X, hold(v3(hx, 60, 77), { v: 0.22, art: 'tr' })); pad(U, hold(v3(hu), { v: 0.4, art: 'tr', swell: 0.8 })); pad(D, hold(v3(ha, 58, 77), { v: 0.42 }));
air(0, hold(v3(hi, 48, 64), { v: 0.36 })); air(A, hold(v3(ha, 48, 65), { v: 0.34 })); air(X, hold(v3(hx, 50, 67), { v: 0.24 }));
// the procession's little bell keeps everyone's step
for (const [b, n, v] of [[0, 4, 0.55], [A, 8, 0.55], [A2, 8, 0.62], [B, 8, 0.66], [D, 8, 0.75]]) step(b, grid(rep('X.......o.......|X.......o.....o.', n / 2), 84, { v })); step(X, grid(rep('X...............', 4), 84, { v: 0.35 }));
bell(0, mel('D6:4 | r:4 | Ab5:4 | r:4 |', { v: 0.36 })); bell(A, mel('r:4 | r:4 | r:4 | r:2 D6:2 | r:4 | r:4 | r:4 | r:2 G5:2 |', { v: 0.4 })); bell(B, mel('G5:2 r:2 | Ab5:2 r:2 | Bb5:2 r:2 | G5:2 r:2 | C6:2 r:2 | Ab5:2 r:2 | D6:2 r:2 | A5:2 r:2 |', { v: 0.4 }));
for (const [b, v] of [[0, 0.5], [A, 0.45], [B, 0.55], [D, 0.8]]) gong(b, hit(38, 8, v));
for (const b of [A + 7, A2 + 3, B + 3, D + 3]) wood(b, grid('............X...', 80, { v: 0.6 }));

// drums: from one foot to the whole street
const od = P.part('odaiko', 'drums', 0.95, 0), nag = P.part('nagado', 'drums', 0.68, -0.2), sh = P.part('shime', 'drums', 0.38, 0.25), ens = P.part('taiko_ens', 'drums', 0.8, 0.1), tom = P.part('tom', 'drums', 0.55, 0.3), kick = P.part('kick', 'drums', 0.55, 0), cym = P.part('cymbal', 'drums', 0.4, -0.15), imp = P.part('impact', 'drums', 0.65, 0), hat = P.part('hats', 'drums', 0.18, 0.3);
od(0, grid('X...............|................|X...............|................', 33, { v: 0.7 })); od(A, grid(rep('X...............|X.........x.....', 4), 33, { v: 0.75 })); od(A2, grid(rep('X.......x.......|X.......x.....x.', 4), 33, { v: 0.82 })); od(B, grid(rep('X.......X.......', 7) + 'X...X...X.X.....', 33, { v: 0.88 })); od(U, grid('X.......X.......|X.......X.......|X...X...X...X...|X.X.X.X.X.......', 33, { v: 0.92 })); od(D, grid(rep('X.....x.X.......|X.....x.X...x.x.', 3) + 'X.....x.X.......|X..X..X.X.......', 33));
nag(A2, grid(rep('x..o..x.....o...|x..o..x...o.o...', 4), 47, { v: 0.55 })); nag(B, grid(rep('x..o..x.o.o.x...|x..o..x.o.o.xoxo', 4), 47, { v: 0.66 })); nag(U, cresc(grid('x...x...x...x...|x.o.x.o.x.o.x.o.|xoxoxoxoxoxoxoxo|XxxxXxxxXXXXX...', 47, { v: 0.8 }), 0.6, 1.15)); nag(D, grid(rep('X..ox.o.X.o.x.oo|X..ox.o.X.oxx.xx', 3) + 'X..ox.o.X.o.x.oo|X..X..X.XxXxXXXX', 47, { v: 0.82, hi: 49 }));
sh(A, grid(rep('........o.......', 8), 66, { v: 0.45 })); sh(A2, grid(rep('....o.......o...|....o.......o.o.', 4), 66, { v: 0.55 })); sh(B, grid(rep('..o.o...o...o.o.', 8), 66, { v: 0.6 })); sh(D, grid(rep('x,ox,,oox,ox,,o,', 8), 66, { v: 0.66, hi: 68 }));
ens(B, grid(rep('................|............X.X.', 4), 40, { v: 0.8 })); ens(D, grid(rep('X...............|X.......X..X..X.', 3) + 'X...............|X..X..X.X.......', 40)); kick(D, grid(rep('X.......X.......|X...X...X...X...', 4), 36, { v: 0.85 })); tom(B + 7, grid('........x.x.XxXx', 43, { v: 0.75 })); tom(A2 + 7, grid('............x.x.', 45, { v: 0.6 })); hat(D, grid(rep('..x...x...x...x.', 8), 72, { v: 0.5 }));
for (const [b, v] of [[B, 0.55], [D, 0.9], [D + 4, 0.65]]) cym(b, hit(56, 4, v)); cym(U + 2, hit(56, 8, 0.7, 'tr')); imp(D, hit(33, 5, 0.85)); imp(B, hit(33, 4, 0.5));

// drive
const bass = P.part('bass', 'drive', 0.82, 0), lb = P.part('brass_lo', 'drive', 0.66, 0.15), sub = P.part('sub', 'drive', 0.55, 0), arp = P.part('synth_arp', 'drive', 0.26, -0.35), ris = P.part('riser', 'drive', 0.35, 0);
bass(A, bassline(ha, ['R . . . . . 5 .'], { v: 0.6, art: 'st' })); bass(A2, bassline(ha2, ['R . . R 5 . . .', 'R . . R 5 . . a'], { v: 0.66, pcs: phr })); bass(B, bassline(hb, ['R . R . 5 . R .', 'R . R . 5 . 3 a'], { v: 0.7, pcs: phr })); bass(U, cresc(bassline(hu, ['R R R R R R R a'], { v: 0.62, pcs: phr }), 0.8, 1.2)); bass(D, bassline(ha, ['R! . R 5 R! . O 5', 'R! . R 5 R! O 5 a'], { v: 0.76, pcs: phr }));
const low = (h) => voices(h, { n: 2, lo: 39, hi: 56 });
lb(B, hold(low(hb), { v: 0.44 })); lb(U, hold(low(hu), { v: 0.6, art: 'n', swell: 0.7 })); lb(D, chops(low(ha), 'x.......x...x...', { v: 0.62, len: 0.7 })); sub(A, bassline(ha, ['R _ _ _ _ _ _ _'], { v: 0.4, lo: 28 })); sub(D, bassline(ha, ['R _ _ _ _ _ _ _'], { v: 0.6, lo: 28 })); arp(B, figure(v4(hb), ['0 . 1 . 2 . 3 .'], { v: 0.3 })); arp(D, figure(v4(ha, 60, 81), ['0 2 3 2 1 2 3 2'], { step: 0.25, v: 0.32 })); ris(U + 2, hit(48, 8, 0.6));

// lead: a flute fox, a fiddle, the foxes together
const shk = P.part('shakuhachi', 'lead', 0.9, -0.05), er = P.part('erhu', 'lead', 0.82, 0.15), fue = P.part('shinobue', 'lead', 0.56, 0.2), vio = P.part('strings_hi', 'lead', 0.72, 0.2), hn = P.part('horns', 'lead', 0.78, -0.15), sha = P.part('shamisen', 'lead', 0.82, -0.3);
shk(0, mel("r:4 | r:4 | r:1 'Ab4 G4:2~ r:1 | r:2 'Ab4 G4:1>D4 r:1 |", { v: 0.52 }));
shk(A, FOX); fue(A + 1, KON); fue(A + 3, map(KON, (e) => ({ v: e.v * 0.7 }))); fue(A + 5, KON); sha(A + 3, mel('r:2 D4:.25 Eb4:.25 G4:.25 Ab4:.25 G4:1! |', { v: 0.55 }));
er(A2, FOX); shk(A2 + 2, mel("r:4 | r:2 'Ab5 G5:2 | r:4 | r:2 Eb5:1 C5:1 | r:4 | r:2 'Eb5 D5:2 |", { v: 0.5 })); fue(A2 + 1, KON); fue(A2 + 5, KON);
// the young one, a half step too high; shushed; and down he slides
fue(A2 + 6, mel('Eb5:1 E5:.5 Eb5:.5 C5:1 C#5:1 |', { v: 0.6 })); fue(A2 + 7, mel('C#5:1 r:1 G#5:1.5>G5 r:.5 |', { v: 0.5 }));
shk(B, WALK); er(B, tr(WALK, -12)); vio(B + 4, louder(harmony(slice(WALK, 16, 32), hb.slice(4).map((c) => ({ ...c, t: c.t - 16 })), -2, phr), 0.7)); fue(B + 3, KON); fue(B + 7, KON);
er(X, mel("D4:4 | r:1 'Eb4 D4:3 | r:4 | r:1 Eb4:1 G4:1 Ab4:1 |", { v: 0.6 })); fue(X + 2, KON);
er(U, cresc(mel('C5:2 Eb5:2 | Eb5:2 G5:2 | Ab5:2 C6:2 | G5:2~ F#5:2~ |', { v: 0.68, art: 'lg' }), 0.8, 1.2)); hn(U, mel('C4:2 Eb4:2 | Eb4:2 G4:2 | Ab4:2 C5:2 | A4:3! r:1 |', { v: 0.62 })); sha(U + 3, mel('r:2 A3:.25 C4:.25 D4:.25 Eb4:.25 F#4:1! |', { v: 0.7 }));
shk(D, FOX); er(D, FOX); vio(D, tr(FOX, 12)); hn(D, louder(tr(FOX, -12), 1.1)); sha(D, mel('r:4 | r:2 D4:.25 Eb4:.25 D4:.25 C4:.25 G3:1 | r:4 | r:2 D4:.25 G4:.25 Ab4:.25 D5:.25 G5:1! | r:4 | r:2 C4:.25 Eb4:.25 Ab4:.25 C5:.25 Eb5:1 | r:4 | r:2 G3:.5 Ab3:.5 D4:.5 G4:.5 |', { v: 0.66 })); for (const b of [1, 3, 5, 7]) fue(D + b, tr(KON, 12));

// choir: humming walkers, then the whole street
const ch = P.part('choir', 'choir', 0.7, 0), so = P.part('voice', 'choir', 0.62, 0.1), yell = P.part('choir_shout', 'choir', 0.5, 0.05);
so(A2, mel('G4:4_ | Ab4:4_ | G4:4_ | G4:3_ r:1 | Ab4:4_ | Ab4:4_ | A4:4_ | G4:3 r:1 |', { v: 0.42 })); ch(B, hold(v4(hb, 53, 74), { v: 0.46, swell: 0.5 })); ch(U, hold(v4(hu, 55, 77), { v: 0.55, swell: 0.7, art: 'n' })); ch(D, hold(v4(ha, 55, 77), { v: 0.66, art: 'n' }));
const call = (b, beat, s, v = 0.66, l = 0.5) => yell(b, at(beat, hit(52, l, v, s)));
call(B + 7, 3, 'yo', 0.7, 1); call(U + 3, 2.5, 'yo', 0.95, 1.2); for (const b of [1, 3, 5]) call(D + b, 3, 'ho', 0.75); call(D + 7, 2, 'ha', 0.85);
P.cut(U + 3.625, D, ['riser', 'choir_shout']);
export default P.done();
