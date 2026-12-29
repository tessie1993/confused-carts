// Nowhere cup. 144 bpm. Four keys, none of them home (C sharp minor, G, B flat minor, E), and drums that count seven, seven, two across
// two bars of four. It still drives. The joke: a huge confident final cadence lands in the wrong key, and one bass note asks "?".
import { Piece, mel, prog, tr, map, cat, at, slice, voices, hold, figure, bassline, grid, rep, harmony, scaleFrom, louder, cresc, run, hit } from '../theory.js';
import { chops } from './_kit.js';
const P = new Piece({ id: 'nowhere', bpm: 144, key: 'C sharp minor / G / B flat minor / E', tail: 3, loop: [4, 60], form: [['intro', 4, 0.5], ['left', 8, 0.65], ['right', 8, 0.72], ['back', 8, 0.65], ['lost', 4, 0.4, 1], ['build', 4, 0.75], ['sure', 8, 1], ['round', 8, 0.88], ['well', 4, 0.6], ['again', 4, 0.7]] });
const S = P.start, L = S.left, R = S.right, K = S.back, X = S.lost, U = S.build, D = S.sure, O = S.round, W = S.well, G = S.again;
const cs = scaleFrom('C#', 'aeolian'), gm = scaleFrom('G', 'major'), bb = scaleFrom('Bb', 'aeolian'), em = scaleFrom('E', 'major');
const hi = prog('C#m C#m C#m G#7'), hl = prog('C#m A F#m G#7 C#m B A G#7'), hr = prog('G D/F# Em C G Bm C D7'), hk = prog('Bbm Gb Ebm F7 Bbm Ab Gb F7'), hx = prog('C5 F#5 D5 Ab5'), hu = prog('A B C D'), hd = prog('E B/D# C#m A E G#7 A B7'), ho = prog('C#m A F#m G#7 Bbm Gb Ebm F7'), hw = prog('Am7 D7 G C'), hg = prog('F#m B7 G#sus4 G#7');
const v3 = (h, lo = 55, hi_ = 73) => voices(h, { n: 3, lo, hi: hi_ }), v4 = (h, lo = 53, hi_ = 75) => voices(h, { n: 4, lo, hi: hi_ });
// The hook: a confident start (3+2+2), a wrong turn on the seventh eighth, a correction, and two beats of "where was I".
const C1 = mel("C#5:1.5! E5:1 G#5:1! A5:1.5! G#5:1 E5:1 r:1 | C#5:1.5! E5:1 F#5:1! A5:1.5! G5:.5 G#5:1.5! r:1 |", { v: 0.7 });
const HL = cat(C1, mel("C#5:1.5! E5:1 G#5:1! B5:1.5! F#5:1 D#5:1 r:1 | E5:1.5! C#5:1 A4:1! D5:1.5! C5:.5 B#4:1.5! r:1 |", { v: 0.7 }));
const HR = mel("B4:1.5! D5:1 G5:1! F#5:1.5! D5:1 A4:1 r:1 | B4:1.5! E5:1 G5:1! E5:1.5! C5:1 G4:1 r:1 | D5:1.5! G5:1 B5:1! D6:1.5! B5:1 F#5:1 r:1 | E5:1.5! G5:1 C6:1! A5:1.5! F#5:1 D5:1 r:1 |", { v: 0.7 });
const HK = mel("F5:1.5! Bb5:1 F5:1! Gb5:1.5! Db5:1 Bb4:1 r:1 | Gb5:1.5! Bb5:1 Gb5:1! A5:1.5! C6:1 F5:1 r:1 | F5:1.5! Bb5:1 Db6:1! C6:1.5! Ab5:1 Eb5:1 r:1 | Db5:1.5! Gb5:1 Bb5:1! A5:1.5! Gb5:.5 F5:1.5! r:1 |", { v: 0.72 });
const HD = mel("E5:1.5! G#5:1 B5:1! D#5:1.5! F#5:1 B5:1 r:1 | C#5:1.5! E5:1 G#5:1! A5:1.5! E5:1 C#5:1 r:1 | E5:1.5! G#5:1 B5:1! C6:1.5! G#5:1 D#5:1 r:1 | C#5:1.5! E5:1 A5:1! F#5:1.5! A5:1 D#6:1.5! r:.5 |", { v: 0.74 });

// base: marimba and koto in 7+7+2, spiccato, cellos
const mar = P.part('marimba', 'base', 0.66, 0.25), koto = P.part('koto', 'base', 0.66, -0.3), sp = P.part('strings_spic', 'base', 0.56, 0.2), cel = P.part('strings_lo', 'base', 0.66, 0.05), pad = P.part('strings_hi', 'base', 0.4, 0.1), wood = P.part('hyoshigi', 'base', 0.28, 0.4), kane = P.part('atarigane', 'base', 0.24, -0.45), bell = P.part('bells', 'base', 0.34, 0.35);
const SEV = ['0! . . 1 . 2 . 0! . . 1 . 2 . 0! 1']; // one pattern over two bars: 3+2+2, 3+2+2, 2
const sev = (h, lo, hi_, v, pick = 0) => { const vc = v3(h, lo, hi_), o = []; const acc = [0, 3, 5, 7, 10, 12, 14]; for (let t = 0; t < h.span - 1e-6; t += 8) acc.forEach((e, i) => { const c = [...vc].reverse().find((q) => t + e / 2 >= q.t - 1e-6); o.push({ t: t + e / 2, len: 0.45, m: c.v[(i + pick) % 3], v: v + (e === 0 || e === 7 ? 0.14 : 0), a: 'st' }); }); o.span = h.span; return o; };
mar(0, sev(hi, 56, 74, 0.55)); for (const [b, h] of [[L, hl], [R, hr], [K, hk], [D, hd], [O, ho]]) mar(b, sev(h, 56, 74, 0.5)); mar(W, sev(hw, 56, 74, 0.45, 1)); mar(G, sev(hg, 56, 74, 0.55, 2));
koto(0, mel('r:4 | r:4 | C#5:1.5 E5:1 G#5:1 r:.5 | r:4 |', { v: 0.55 })); koto(L, figure(v4(hl, 57, 79), ['. 2 . 3 . . 2 .', '. . 3 . 2 . . 1'], { v: 0.46 })); koto(R, figure(v4(hr, 55, 79), ['0 2 4 . 5 4 2 .', '0 . 3 4 . 5 4 3'], { v: 0.46, art: 'n', gate: 1.5 })); koto(D, figure(v4(hd, 59, 81), ['0 1 2 3 0+ 3 2 1'], { step: 0.25, v: 0.4, gate: 1 })); koto(W, figure(v4(hw), ['0 . 2 3 . 2 0 .'], { v: 0.46, gate: 1.4 }));
sp(L, chops(v3(hl), '..x...x...x...x.', { v: 0.42, len: 0.3 })); sp(K, chops(v3(hk, 57, 75), 'x..x..x.x..x..x.', { v: 0.44, len: 0.25 })); sp(U, cresc(chops(v3(hu), 'x.x.x.x.x.x.x.x.', { v: 0.5, len: 0.25 }), 0.6, 1.4)); sp(D, chops(v3(hd, 57, 76), '..x.x.x...x.x.x.', { v: 0.5, len: 0.25 })); sp(O, chops(v3(ho), 'x...x..x..x...x.', { v: 0.44, len: 0.25 }));
cel(0, mel('C#3:4~ | C#3:4~ | C#3:4~ | G#2:4~ |', { v: 0.4 })); for (const [b, h, pcs] of [[L, hl, cs], [R, hr, gm], [K, hk, bb]]) cel(b, bassline(h, ['R _ _ 5 _ _ R _', 'R _ _ 5 _ 3 _ a'], { v: 0.52, lo: 39, pcs })); cel(X, mel('C3:2~ r:2 | F#3:2~ r:2 | D3:2~ r:2 | G#2:2~ r:2 |', { v: 0.5 })); cel(U, bassline(hu, ['R . R . R . R a'], { v: 0.58, lo: 39, art: 'st' })); cel(D, bassline(hd, ['R . . 5 . . O .', 'R . . 5 . 3 . a'], { v: 0.6, lo: 39, art: 'st', gate: 0.7, pcs: em })); cel(O, bassline(ho, ['R _ _ 5 _ _ O _'], { v: 0.54, lo: 39 })); cel(W, bassline(hw, ['R . . . 5 . . a'], { v: 0.5, lo: 39, art: 'st', pcs: gm })); cel(G, bassline(hg, ['R _ _ _ 5 _ _ _'], { v: 0.5, lo: 39 }));
pad(R, hold(v3(hr), { v: 0.32 })); pad(K, hold(v3(hk, 58, 77), { v: 0.36 })); pad(U, hold(v3(hu), { v: 0.4, art: 'tr', swell: 0.8 })); pad(D, hold(v3(hd, 59, 78), { v: 0.4 })); pad(O, hold(v3(ho), { v: 0.36 })); pad(G, hold(v3(hg), { v: 0.36, art: 'tr' }));
const sevens = 'X.....x...x...X.|....x...x...X.x.'; // the same count on wood
for (const [b, n, v] of [[0, 2, 0.45], [L, 4, 0.55], [R, 4, 0.55], [K, 4, 0.6], [D, 4, 0.7], [O, 4, 0.6]]) wood(b, grid(rep(sevens, n), 86, { v }));
kane(R, grid(rep('..x...x...x...x.', 8), 84, { v: 0.5 })); kane(W, grid(rep('X.,,o.,,X.,,o.,o', 4), 81, { v: 0.6, hi: 83 })); bell(0, mel('G#5:2 r:2 | r:4 | D#6:2 r:2 | r:4 |', { v: 0.4 })); bell(X, mel('C6:4 | F#6:4 | D6:4 | Ab5:4 |', { v: 0.45 }));

// drums in 7+7+2
const od = P.part('odaiko', 'drums', 0.95, 0), nag = P.part('nagado', 'drums', 0.72, -0.2), sh = P.part('shime', 'drums', 0.42, 0.2), sn = P.part('snare', 'drums', 0.3, 0.1), kick = P.part('kick', 'drums', 0.58, 0), cym = P.part('cymbal', 'drums', 0.4, -0.1), tom = P.part('tom', 'drums', 0.55, 0.25), ens = P.part('taiko_ens', 'drums', 0.75, 0.1), hat = P.part('hats', 'drums', 0.22, 0.3), imp = P.part('impact', 'drums', 0.6, 0);
const big = 'X.....x...x...X.|....x...x...X...', mid = 'X.o.o.x.o.x.o.X.|o.o.x.o.x.o.X.x.', fil = 'X.o.o.x.o.x.o.X.|o.o.x.o.XxXxXXXX';
od(0, grid(rep(big, 2), 34, { v: 0.8 })); for (const [b, v] of [[L, 0.85], [R, 0.88], [K, 0.9], [D, 1], [O, 0.95]]) od(b, grid(rep(big, 4), 34, { v })); od(U, grid('X.......X.......|X.......X.......|X...X...X...X...|X.X.X.X.X.......', 34, { v: 0.9 })); od(W, grid(rep('X...............|........x.......', 2), 36, { v: 0.75 })); od(G, grid(big + '|X...X...X...X...|X.X.X.X.XXXX....', 34, { v: 0.85 }));
nag(L, grid(rep(mid, 3) + fil, 47, { v: 0.64, hi: 49 })); nag(R, grid(rep(mid, 3) + fil, 47, { v: 0.68, hi: 49 })); nag(K, grid(rep(mid, 3) + fil, 47, { v: 0.72, hi: 49 })); nag(U, cresc(grid('x...x...x...x...|x.o.x.o.x.o.x.o.|xoxoxoxoxoxoxoxo|XxxxXxxxXXXXX...', 48, { v: 0.8 }), 0.7, 1.15)); nag(D, grid(rep(mid, 3) + fil, 47, { v: 0.86, hi: 49 })); nag(O, grid(rep(mid, 3) + fil, 47, { v: 0.78, hi: 49 })); nag(G, grid('x.....x...x...x.|....x...x...x...|x.x.x.x.x.x.x.x.|XxXxXxXxXXXXXXXX', 47, { v: 0.7 }));
for (const [b, n] of [[L, 8], [R, 8], [D, 8], [O, 8], [W, 4]]) sh(b, grid(rep('..o.o...o.o...o.|o...o.o...o.o.o.', n / 2), 69, { v: 0.6, hi: 71 }));
sn(R, grid(rep('......x.......x.|..x.......x.....', 4), 55, { v: 0.5 })); sn(D, grid(rep('......X.......X.|..X.......X...xx', 4), 55, { v: 0.66 })); for (const [b, v] of [[K, 0.65], [D, 0.85], [O, 0.7]]) kick(b, grid(rep('X.....X...X...X.|....X...X...X...', 4), 36, { v }));
hat(D, grid(rep('x.o.x.o.x.o.x.oo', 8), 72, { v: 0.55 })); hat(O, grid(rep('..x...x...x...x.', 8), 72, { v: 0.55 }));
for (const [b, v] of [[L, 0.6], [R, 0.65], [K, 0.65], [D, 0.95], [D + 4, 0.65], [O, 0.7]]) cym(b, hit(60, 4, v)); cym(U + 2, hit(60, 8, 0.65, 'tr')); tom(X + 3, grid('........XxXxxXxx', 45, { v: 0.8 })); tom(L + 7, grid('............x.xx', 45, { v: 0.6 })); ens(D, grid(rep(big, 4), 40, { v: 0.85 })); ens(X, grid('X...............|..........X.....|......X.........|................', 40, { v: 0.8 })); imp(D, hit(36, 4, 0.8));

// drive
const bass = P.part('bass', 'drive', 0.84, 0), lb = P.part('brass_lo', 'drive', 0.62, 0.15), arp = P.part('synth_arp', 'drive', 0.3, -0.35), sub = P.part('sub', 'drive', 0.45, 0), ris = P.part('riser', 'drive', 0.35, 0);
const seven = ['R! . . R . 5 . R!', '. . R . 5 . O a'];
for (const [b, h, pcs] of [[L, hl, cs], [R, hr, gm], [K, hk, bb], [D, hd, em], [O, ho, cs]]) bass(b, bassline(h, seven, { v: 0.72, pcs })); bass(U, cresc(bassline(hu, ['R R R R R R R a'], { v: 0.66 }), 0.8, 1.2)); bass(W, bassline(hw, ['R . R . 5 . R .'], { v: 0.62, art: 'st' })); bass(G, bassline(hg, ['R . . . 5 . . .', 'R R R R R R R R'], { v: 0.64 }));
const low = (h) => voices(h, { n: 2, lo: 39, hi: 56 });
lb(R, chops(low(hr), 'x.....x.........', { v: 0.55, len: 0.6 })); lb(K, hold(low(hk), { v: 0.46 })); lb(U, hold(low(hu), { v: 0.6, art: 'n', swell: 0.7 })); lb(D, chops(low(hd), 'X.....X.......X.', { v: 0.66, len: 0.6 })); lb(O, hold(low(ho), { v: 0.46 }));
arp(K, figure(v4(hk, 60, 80), ['0 1 2 3 2 1 2 3'], { step: 0.25, v: 0.34 })); arp(D, figure(v4(hd, 60, 82), ['0+ 3 2 3 1+ 3 2 3'], { step: 0.25, v: 0.36 })); sub(D, bassline(hd, ['R _ _ _ _ _ _ _'], { v: 0.55, lo: 28 })); ris(U + 2, hit(48, 8, 0.6)); ris(2, hit(48, 8, 0.45));

// lead
const sha = P.part('shamisen', 'lead', 0.95, -0.15), rd = P.part('reed', 'lead', 0.78, 0.1), er = P.part('erhu', 'lead', 0.74, 0.2), fue = P.part('shinobue', 'lead', 0.55, 0.15), vio = P.part('strings_hi', 'lead', 0.72, 0.2), hn = P.part('horns', 'lead', 0.76, -0.1), shk = P.part('shakuhachi', 'lead', 0.8, 0);
sha(2, mel('r:4 | r:2 G#3:.5 B#3:.5 D#4:.5 F#4:.5 |', { v: 0.66 }));
rd(L, HL); sha(L, tr(C1, -12)); fue(L + 4, mel('r:4 | r:4 | r:4 | r:2 G#5:.25 A5:.25 G#5:.25 F#5:.25 D#5:.5 r:.5 |', { v: 0.5 }));
shk(R, HR); er(R + 4, map(slice(HR, 16, 32), (e) => ({ v: e.v * 0.8, m: e.m - 12 }))); sha(R, mel('r:3 D4:.5 F#4:.5 | r:4 | r:3 B3:.5 E4:.5 | r:4 | r:3 G4:.5 B4:.5 | r:4 | r:3 C4:.5 E4:.5 | r:2 D4:.25 F#4:.25 A4:.25 C5:.25 D5:1! |', { v: 0.62 }));
er(K, map(HK, (e) => ({ m: e.m - 12 }))); rd(K + 4, map(slice(HK, 16, 32), (e) => ({ m: e.m - 12 }))); fue(K, map(slice(HK, 0, 16), (e) => ({ m: e.m + 12, v: e.v * 0.8 })));
// lost: each instrument tries a key, none agrees
sha(X, mel('C4:.5! E4:.5 G4:1 r:2 | r:4 | r:4 | r:4 |', { v: 0.7 })); fue(X + 1, mel('A#5:.5! C#6:.5 F#6:1 r:2 |', { v: 0.55 })); shk(X + 2, mel('D5:.5! F5:.5 A5:1 r:2 |', { v: 0.6 })); rd(X + 3, mel('r:1 Ab4:.5 C5:.5 Eb5:2? |'.replace('?', ''), { v: 0.6 }));
vio(U, cresc(mel('C#5:2 E5:2 | D#5:2 F#5:2 | E5:2 G5:2 | F#5:2~ A5:2~ |', { v: 0.62, art: 'lg' }), 0.8, 1.2)); hn(U, mel('A3:1.5! A3:1 C#4:1.5! | B3:1.5! B3:1 D#4:1.5! | C4:1.5! C4:1 E4:1.5! | D4:4! |', { v: 0.68 }));
rd(D, map(HD, (e) => ({ m: e.m - 12 }))); vio(D, HD); sha(D, map(HD, (e) => ({ m: e.m - 12, v: e.v * 0.9 }))); fue(D + 4, slice(HD, 16, 32)); hn(D, mel('E4:4 | D#4:4 | C#4:4 | E4:4 | G#4:4 | B#3:4 | C#4:2 E4:2 | D#4:2 F#4:2 |', { v: 0.6, art: 'lg' }));
er(O, map(slice(HL, 0, 16), (e) => ({ m: e.m - 12 }))); shk(O, slice(HL, 0, 16)); rd(O + 4, map(slice(HK, 0, 16), (e) => ({ m: e.m - 12 }))); fue(O + 4, tr(slice(HK, 0, 16), 12));
sha(W, mel('A4:.5! C5:.5 E5:1 r:2 | F#4:.5! A4:.5 D5:1 r:2 | G4:.5! B4:.5 D5:.5 G5:.5 B4:.5 D5:.5 G5:1! | C5:.5! E5:.5 G5:1! r:2 |', { v: 0.72 })); hn(W + 2, mel('D4:1! B3:1 D4:2 | E4:1! G4:1! C5:2! |', { v: 0.8 })); vio(W + 2, mel('B4:1 D5:1 G5:2 | C5:1 E5:1 C6:2! |', { v: 0.66 })); // very sure of itself, in C
P.part('bass', 'lead', 0.6, 0)(W + 3, mel('r:2.5 C#2:1.5>D2 |', { v: 0.75 })); // "?"
shk(G, mel('F#5:2 C#5:2 | D#5:2 B4:2 | C#5:4_ | B#4:2 r:2 |', { v: 0.58 })); sha(G + 3, mel('r:2 G#4:.25 A4:.25 B#4:.25 D#5:.25 F#5:1! |', { v: 0.68 }));

// choir
const ch = P.part('choir', 'choir', 0.62, 0), yell = P.part('choir_shout', 'choir', 0.55, 0.1), so = P.part('voice', 'choir', 0.6, -0.1);
ch(K, hold(v4(hk), { v: 0.4 })); ch(U, hold(v4(hu, 55, 77), { v: 0.52, swell: 0.6, art: 'n' })); ch(D, hold(v4(hd, 55, 78), { v: 0.62, art: 'n' })); ch(O, hold(v4(ho), { v: 0.5 })); so(X + 1, mel('r:2 E4:1>G4 r:1 |', { v: 0.6 })); so(W + 3, mel('r:2.5 D4:1>G4 r:.5 |', { v: 0.55 }));
const call = (b, beat, s, v = 0.72, l = 0.5) => yell(b, at(beat, hit(57, l, v, s)));
for (const b of [L + 3, L + 7, R + 7]) call(b, 1.5, 'ha'); call(K + 7, 3, 'ei'); call(U + 3, 2.5, 'yo', 1, 1); for (const b of [1, 3, 5, 7]) call(D + b, 3, 'ei', 0.8); call(W + 3, 0, 'ha', 0.9, 0.8); call(G + 3, 3, 'ho');
export default P.done();
