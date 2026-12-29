// Big cup. D flat major, 124 bpm: you are very small. The brass plays the tune four times slower than the koto does, both at once
// (the little one is the big one's shadow). The joke: the whole orchestra lands, then one tiny "plink"; then the giant's cat says something.
import { Piece, mel, prog, tr, map, cat, at, slice, stretch, voices, hold, figure, bassline, grid, rep, harmony, scaleFrom, louder, cresc, run, hit } from '../theory.js';
import { chops } from './_kit.js';
const P = new Piece({ id: 'big', bpm: 124, key: 'D flat major', tail: 4, loop: [4, 52], form: [['tiny', 4, 0.3, 2], ['A', 8, 0.7], ["A'", 8, 0.78], ['B', 8, 0.6], ['cat', 4, 0.35, 1], ['build', 4, 0.75], ['giant', 8, 1], ['pour', 8, 0.75]] });
const S = P.start, A = S.A, A2 = S["A'"], B = S.B, C = S.cat, U = S.build, D = S.giant, R = S.pour;
const maj = scaleFrom('Db', 'major'), pen = scaleFrom('Db', 'penta');
const hi = prog('Db Db Gb/Db Ab/Db'), ha = prog('Db Bbm7 Db/F Bbm7 Gb Ebm7 Gb Ab'), ha2 = prog('Bbm Fm/Ab Gb Db/F Ebm7 Bbm7 Gb Ab7sus4,Ab'), hb = prog('Gb Ab Fm7 Bbm7 Ebm7 Ab Db Db7'), hc = prog('Gb Gbm6 Db/F E'), hu = prog('Ebm7 Fm7 Gb Ab7sus4,Ab'), hr = prog('Gb Ab Fm Bbm Gb Ab Db Ab7sus4,Ab');
const v3 = (h, lo = 56, hi_ = 74) => voices(h, { n: 3, lo, hi: hi_ }), v4 = (h, lo = 53, hi_ = 75) => voices(h, { n: 4, lo, hi: hi_ });
// The tune in small: one bar of koto = four bars of brass.
const TINY = mel("Ab4:.5! Db5:.5 Eb5:.5 F5:.5 Ab5:1! F5:.5 Eb5:.5 | Gb5:1! Eb5:.5 Db5:.5 Bb4:1 Ab4:1 |", { v: 0.66 });
const HUGE = map(stretch(TINY, 4), (e) => ({ v: e.v + 0.04, a: e.len >= 2 ? 'n' : e.a })); // eight bars
const SECOND = mel("Bb3:6! Db4:2 | F4:6 Eb4:2 | Gb4:4! F4:2 Db4:2 | Eb4:6 r:2 |", { v: 0.7 });
const TRIO = mel("Bb5:1.5 Ab5:.5 F5:2 | Ab5:1.5 Eb5:.5 C5:2 | Ab5:1 F5:1 Eb5:1 C5:1 | Db5:3 r:1 | Gb5:1.5 F5:.5 Eb5:1 Bb5:1 | Ab5:1.5 Gb5:.5 Eb5:2 | F5:1 Ab5:1 Db6:2! | B5:2 Ab5:1 F5:1 |", { v: 0.6 });

// base: the little world: koto, marimba, ticking, soft strings
const koto = P.part('koto', 'base', 0.95, -0.25), k2 = P.part('koto', 'base', 0.6, 0.35), mar = P.part('marimba', 'base', 0.62, 0.2), cel = P.part('strings_lo', 'base', 0.7, 0.05), pad = P.part('strings_hi', 'base', 0.44, 0.1), bell = P.part('bells', 'base', 0.32, -0.35), tick = P.part('hyoshigi', 'base', 0.26, 0.45), kane = P.part('atarigane', 'base', 0.2, -0.45), sp = P.part('strings_spic', 'base', 0.52, -0.1);
koto(0, TINY); koto(2, map(tr(TINY, 0), (e) => ({ v: e.v * 0.9 })));
mar(0, figure(v4(hi, 56, 80), ['. . 2 . . . 3 .', '. . 1 . . 2 . .'], { v: 0.4, art: 'n' }));
const ONE = slice(TINY, 0, 4); // only its first bar fits where the big one holds an F
for (const b of [A, A + 2, A + 4, A + 6]) koto(b, map(b < A + 4 ? ONE : TINY, (e) => ({ v: e.v * (b === A ? 0.85 : 0.72) })));
koto(A2 + 1, tr(TINY, 0)); koto(A2 + 5, TINY); k2(A2, figure(v4(ha2, 56, 77), ['0 . 2 3 . 2 0 .', '1 . 2 . 3 . 2 1'], { v: 0.42, gate: 1.2 }));
mar(A, figure(v4(ha), ['0 . 2 . 1 . 3 .', '0 . 2 . 1 . 2 3'], { v: 0.46, art: 'n' })); mar(B, figure(v4(hb), ['0 1 2 3 2 1 0 1', '0 2 1 3 2 1 0 2'], { v: 0.46, art: 'n' })); mar(R, figure(v4(hr), ['0 . 3 2 . 3 1 .', '0 . 3 2 . 1 2 3'], { v: 0.5, art: 'n' }));
k2(D, figure(v4(ha, 60, 82), ['0 1 2 3 0+ 3 2 1'], { step: 0.25, v: 0.44, gate: 1 }));
sp(A, chops(v3(ha), '..x...x...x...x.', { v: 0.4, len: 0.3 })); sp(D, chops(v3(ha, 58, 77), 'x.x...x.x.x...x.', { v: 0.5, len: 0.25 })); sp(U, cresc(chops(v3(hu), 'x.x.x.x.x.x.x.x.', { v: 0.48, len: 0.25 }), 0.6, 1.4));
cel(0, mel('Db3:4~ | Db3:4~ | Db3:4~ | Db3:2~ Ab2:2~ |', { v: 0.3 })); for (const [b, h] of [[A, ha], [A2, ha2]]) cel(b, bassline(h, ['R _ _ _ 5 _ _ _', 'R _ _ _ 5 _ 3 a'], { v: 0.54, lo: 37, pcs: maj })); cel(B, bassline(hb, ['R . . . 5 . . .', 'R . . 5 . . a .'], { v: 0.5, lo: 39, art: 'st', pcs: maj })); cel(C, hold(voices(hc, { n: 2, lo: 39, hi: 56 }), { v: 0.34 })); cel(U, bassline(hu, ['R . R . R . R a'], { v: 0.6, lo: 37, art: 'st', pcs: maj })); cel(D, bassline(ha, ['R _ _ 5 _ _ R _', 'R _ _ O _ 5 _ a'], { v: 0.6, lo: 37, pcs: maj })); cel(R, bassline(hr, ['R _ _ 5 _ _ O _', 'R _ _ 5 _ 3 _ a'], { v: 0.52, lo: 37, pcs: maj }));
pad(A2, hold(v3(ha2), { v: 0.34 })); pad(B, hold(v3(hb, 58, 77), { v: 0.36 })); pad(C, hold(v3(hc), { v: 0.24 })); pad(U, hold(v3(hu), { v: 0.4, art: 'tr', swell: 0.8 })); pad(D, hold(v3(ha, 60, 79), { v: 0.46 })); pad(R, hold(v3(hr), { v: 0.36 }));
for (const [b, n] of [[0, 4], [A, 8], [A2, 8], [B, 8], [R, 8]]) tick(b, grid(rep('....x.......x...', n - 1) + '....x.......x.x.', 90, { v: b ? 0.55 : 0.4 }));
kane(B, grid(rep('..x...x...x...x.', 8), 84, { v: 0.5 })); bell(0, mel('r:4 | r:3 Ab6:1 | r:4 | r:3 Db6:1 |', { v: 0.4 })); bell(B, mel('F6:2 r:2 | r:4 | Eb6:2 r:2 | r:4 | Gb6:2 r:2 | r:4 | Ab6:2 r:2 | r:4 |', { v: 0.4 }));
tick(C, grid('X...............|................|X...............|................', 88, { v: 0.35 }));

// drums: the giant's footsteps
const od = P.part('odaiko', 'drums', 1, 0), ens = P.part('taiko_ens', 'drums', 0.85, 0.1), nag = P.part('nagado', 'drums', 0.65, -0.2), sh = P.part('shime', 'drums', 0.36, 0.25), kick = P.part('kick', 'drums', 0.55, 0), sn = P.part('snare', 'drums', 0.28, 0.1), cym = P.part('cymbal', 'drums', 0.45, -0.15), imp = P.part('impact', 'drums', 0.7, 0), gong = P.part('gong', 'drums', 0.5, 0);
const step1 = 'X...............|........x.......';
od(A, grid(rep(step1, 4), 31, { v: 0.95 })); od(A2, grid(rep('X...............|X.......X.......', 3) + 'X...............|X...X...X...X...', 31)); od(B, grid(rep('X...............', 7) + 'X.......X...X...', 33, { v: 0.75 })); od(U, grid('X.......X.......|X.......X.......|X...X...X...X...|X.X.X.X.X.......', 31)); od(D, grid(rep('X.......x.X.....|X.......X...x...', 3) + 'X.......x.X.....|X...X...X.......', 31)); od(R, grid(rep('X...............|X.......x.......', 4), 33, { v: 0.85 }));
nag(A, grid(rep('....x..o....x..o', 7) + '....x..oxxxxXXXX', 46, { v: 0.6, hi: 48 })); nag(A2, grid(rep('x.o.x..ox.o.x..o', 7) + 'x.o.x.o.XxxxXXXX', 46, { v: 0.68, hi: 48 })); nag(B, grid(rep('x...o...x...o.o.', 8), 48, { v: 0.55 })); nag(D, grid(rep('X..ox..oX..ox.oo', 7) + 'X..X..X.XxXxXXXX', 47, { v: 0.85, hi: 49 })); nag(R, grid(rep('x..ox...x..ox.o.', 7) + 'x..ox...xoxoXxXx', 47, { v: 0.66, hi: 49 })); nag(U, cresc(grid('x...x...x...x...|x.x.x.x.x.x.x.x.|xoxoxoxoxoxoxoxo|XxxxXxxxXXXXX...', 47, { v: 0.8 }), 0.7, 1.15));
for (const [b, n] of [[A, 8], [A2, 8], [D, 8], [R, 8]]) sh(b, grid(rep('..o...o...o.o.o.', n), 70, { v: 0.6, hi: 72 }));
ens(A2, grid(rep('................|............X.X.', 4), 40, { v: 0.85 })); ens(D, grid(rep('X...............|........X..X..X.', 3) + 'X...............|X.X.X.X.XXX.....', 40)); for (const [b, v] of [[D, 0.9]]) kick(b, grid(rep('X...X...X...X...', 7) + 'X...X...XXXX....', 36, { v }));
sn(D, grid(rep('....X.......X...', 7) + '....X...........', 54, { v: 0.7 })); for (const [b, v] of [[A, 0.7], [A2, 0.7], [D, 1], [D + 4, 0.8], [R, 0.6]]) cym(b, hit(58, 4, v)); cym(U + 2, hit(58, 8, 0.75, 'tr')); imp(A, hit(33, 5, 0.75)); imp(D, hit(33, 5, 1)); imp(D + 4, hit(33, 4, 0.7)); gong(A, hit(37, 8, 0.6)); gong(D, hit(37, 8, 0.85));

// drive: the enormous brass floor
const bass = P.part('bass', 'drive', 0.85, 0), lb = P.part('brass_lo', 'drive', 0.8, 0.15), sub = P.part('sub', 'drive', 0.55, 0), arp = P.part('synth_arp', 'drive', 0.28, -0.35), ris = P.part('riser', 'drive', 0.4, 0);
const low = (h) => voices(h, { n: 2, lo: 39, hi: 56 });
for (const [b, h] of [[A, ha], [A2, ha2]]) bass(b, bassline(h, ['R! . . R . . 5 .', 'R! . . R . 5 . a'], { v: 0.66, pcs: maj })); bass(B, bassline(hb, ['R . . . 5 . . .'], { v: 0.55, art: 'st', pcs: maj })); bass(U, cresc(bassline(hu, ['R R R R R R R a'], { v: 0.66, pcs: maj }), 0.8, 1.2)); bass(D, bassline(ha, ['R! R . R R! . 5 R', 'R! R . R O . 5 a'], { v: 0.8, pcs: maj })); bass(R, bassline(hr, ['R . R . 5 . R .', 'R . R . 5 . 3 a'], { v: 0.68, pcs: maj }));
lb(A, hold(low(ha), { v: 0.44 })); lb(A2, chops(low(ha2), 'x.......x...x...', { v: 0.56, len: 0.6 })); lb(U, hold(low(hu), { v: 0.62, art: 'n', swell: 0.7 })); lb(D, hold(low(ha), { v: 0.68, art: 'n' })); lb(R, hold(low(hr), { v: 0.44 })); sub(A, bassline(ha, ['R _ _ _ _ _ _ _'], { v: 0.5, lo: 28 })); sub(D, bassline(ha, ['R _ _ _ _ _ _ _'], { v: 0.7, lo: 28 }));
arp(D, figure(v4(ha, 60, 81), ['0+ 2 3 2 1+ 2 3 2'], { step: 0.25, v: 0.34 })); ris(U + 2, hit(48, 8, 0.65)); ris(2, hit(48, 8, 0.4));

// lead
const hn = P.part('horns', 'lead', 0.95, -0.15), vio = P.part('strings_hi', 'lead', 0.82, 0.2), fue = P.part('shinobue', 'lead', 0.52, 0.15), shk = P.part('shakuhachi', 'lead', 0.82, 0), er = P.part('erhu', 'lead', 0.72, -0.2), mr = P.part('marimba', 'lead', 0.72, 0.3);
hn(A, tr(HUGE, -12)); er(A + 4, mel("r:4 | r:2 Db5:1 Eb5:1 | F5:3 Ab5:1 | Ab5:2 C5:2 |", { v: 0.55 }));
hn(A2, SECOND); vio(A2, tr(SECOND, 12)); fue(A2 + 1, mel('r:2 F6:.25 Ab6:.25 F6:.25 Db6:.25 r:1 | r:4 | r:2 Ab5:.25 Db6:.25 F6:.25 Ab6:.25 r:1 | r:4 | r:2 Gb6:.5. Eb6:.5. Db6:1 | r:4 | r:2 Eb6:.25 F6:.25 Gb6:.25 Ab6:.25 r:1 |', { v: 0.5 }));
shk(B, TRIO); er(B + 4, map(tr(slice(TRIO, 16, 32), -12), (e) => ({ v: e.v * 0.9 }))); vio(B + 4, louder(harmony(slice(TRIO, 16, 32), hb.slice(4).map((c) => ({ ...c, t: c.t - 16 })), -2, maj), 0.7)); mr(B + 3, mel('r:2 Db5:.25 F5:.25 Ab5:.25 Db6:.25 r:1 |', { v: 0.6 }));
vio(U, cresc(mel('Gb4:2 Bb4:2 | Ab4:2 C5:2 | Bb4:2 Db5:2 | Eb5:2~ Ab5:2~ |', { v: 0.62, art: 'lg' }), 0.8, 1.2)); hn(U, mel('Eb4:3 Gb4:1 | F4:3 Ab4:1 | Gb4:3 Bb4:1 | Ab4:4! |', { v: 0.68 }));
hn(D, louder(tr(HUGE, -12), 1.15)); vio(D, HUGE); vio(D, louder(harmony(HUGE, ha, -2, maj), 0.7)); P.part('brass_lo', 'lead', 0.7, -0.05)(D, louder(tr(HUGE, -24), 0.95));
for (const b of [D, D + 2, D + 4, D + 6]) mr(b, map(b < D + 4 ? ONE : TINY, (e) => ({ v: e.v * 0.85 }))); // the shadow again, on wood
er(R, mel('Db5:3 Bb4:1 | C5:3 Eb5:1 | Ab4:2 C5:2 | Db5:3 r:1 | Bb4:2 Db5:2 | Eb5:2 C5:2 | F5:2 Ab5:2 | Gb5:2 C5:2 |', { v: 0.64 })); hn(R, mel('Bb3:4 | C4:4 | Ab3:4 | Bb3:4 | Db4:4 | C4:2 Eb4:2 | F4:4 | Eb4:4 |', { v: 0.5, art: 'lg' })); fue(R + 4, mel('r:2 Bb5:.5. Db6:.5. F6:1 | r:2 C6:.5. Eb6:.5. Ab6:1 | r:4 | r:1 Ab5:.25 C6:.25 Eb6:.25 Gb6:.25 Ab6:1! r:1 |', { v: 0.55 }));
// the cat: one plink, then "mi-aaau", twice, the second time offended
koto(C, mel('r:1.5 Db6:.5! r:2 | r:4 | r:4 | r:2.5 Ab5:.25 Db6:.25 r:1 |', { v: 0.7 }));
const meow = P.part('voice', 'lead', 0.95, 0.15); meow(C + 1, mel('r:.5 E5:2.5>B4 r:1 |', { v: 0.7 })); meow(C + 2, mel('r:2 B4:.5>E5 E5:1.5>Ab4 |', { v: 0.85 }));

// choir
const ch = P.part('choir', 'choir', 0.72, 0), yell = P.part('choir_shout', 'choir', 0.55, 0.05);
ch(A2, hold(v4(ha2), { v: 0.42 })); ch(B, hold(v4(hb, 55, 76), { v: 0.36 })); ch(U, hold(v4(hu, 56, 77), { v: 0.55, swell: 0.7, art: 'n' })); ch(D, hold(v4(ha, 56, 79), { v: 0.68, art: 'n' })); ch(R, hold(v4(hr), { v: 0.46 }));
const call = (b, beat, s, v = 0.75, l = 0.5) => yell(b, at(beat, hit(53, l, v, s)));
call(A + 3, 3, 'ho'); call(A + 7, 3, 'ho', 0.85, 1); call(A2 + 7, 3, 'yo'); call(U + 3, 2.5, 'yo', 1, 1.2); for (const b of [0, 2, 4, 6]) call(D + b, 2, 'ho', 0.85, 1);
P.cut(U + 3.625, D, ['riser', 'choir_shout']); P.cut(C, C + 4, ['koto', 'voice', 'hyoshigi', 'strings_lo', 'strings_hi']);
export default P.done();
