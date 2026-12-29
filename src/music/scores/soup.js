// Soup cup. B flat major, 112 bpm, a swung street food march: shamisen and flute sell noodles, chopsticks and bowls keep time,
// somebody slurps on the wrong beat. The joke: the whole band stops for one very long slurp, a burp from the tuba, and on it goes.
import { Piece, mel, prog, tr, map, cat, at, slice, voices, hold, figure, bassline, grid, rep, harmony, scaleFrom, louder, cresc, run, hit } from '../theory.js';
import { chops } from './_kit.js';
const P = new Piece({ id: 'soup', bpm: 112, swing: 0.75, swingUnit: 8, key: 'B flat major', tail: 3, loop: [4, 56], form: [['intro', 4, 0.5], ['A', 8, 0.65], ["A'", 8, 0.75], ['B', 8, 0.55], ['slurp', 4, 0.4], ['build', 4, 0.75], ['drop', 8, 1], ['C', 8, 0.8], ['turn', 4, 0.6]] });
const S = P.start, A = S.A, A2 = S["A'"], B = S.B, X = S.slurp, U = S.build, D = S.drop, C = S.C, T = S.turn;
const maj = scaleFrom('Bb', 'major'), yo = scaleFrom('Bb', 'penta');
const hi = prog('Bb6 Gm7 Cm7 F7'), ha = prog('Bb Bb,F7 Cm F7 Bb Gm7 Cm,F7 F7,Bb'), ha2 = prog('Bb Gm7,F7 Eb F7 Bb/D Gm7 Eb,F7 Cm7,Bb'), hb = prog('Eb Bb/D Cm7 Gm Eb Edim Bb/F F7'), hx = prog('Bb6 Bb6 Bb6 F7'), hu = prog('Gm7 C7 Eb F7sus4,F7'), hc = prog('Gm D7 Gm C7 Eb Bb Cm7 F7'), ht = prog('Bb6 G7 Cm7 F7');
const v3 = (h, lo = 53, hi_ = 72) => voices(h, { n: 3, lo, hi: hi_ }), v4 = (h, lo = 53, hi_ = 74) => voices(h, { n: 4, lo, hi: hi_ });

// The hook: two short calls, a little skip, and a slurp up to the note that should have been there. Bar 4 climbs one step too far.
const HOOK = mel("D5:.5! D5:.5. F5:1 D5:.5. Bb4:.5. C5:1 | D5:.5. Eb5:.5. D5:.5. C5:.5. F4:1>Bb4 r:1 | Eb5:.5! Eb5:.5. G5:1 Eb5:.5. C5:.5. D5:1 | C5:.5. D5:.5. Eb5:.5. E5:.5. F5:1.5! r:.5 |", { v: 0.7 });
const HOOK2 = mel("D5:.5! D5:.5. F5:1 G5:.5. F5:.5. Bb5:1! | A5:.5. G5:.5. F5:.5. D5:.5. G5:1.5! r:.5 | Eb5:.5! G5:.5. F5:.5. D5:.5. C5:.5! Eb5:.5. D5:.5. Bb4:.5. | C5:1 F5:.5. A4:.5. Bb4:1! r:1 |", { v: 0.72 });
const ANS = mel("r:4 | r:2.5 F5:.5. G5:.5. A5:.5. | r:4 | r:3 A5:.5. C6:.5. |", { v: 0.6 });
const TRIO = mel("G5:2 Bb5:1 G5:1 | F5:3 D5:1 | Eb5:1.5 F5:.5 G5:1 Bb5:1 | D5:3 r:1 | G5:2 Bb5:1 C6:1 | Db6:2! Bb5:2 | F5:1.5 G5:.5 F5:1 D5:1 | C5:2 E5:1 F5:1 |", { v: 0.56 });
const PROUD = mel("G4:1.5! A4:.5 Bb4:1 D5:1 | C5:1.5! Bb4:.5 A4:2 | Bb4:1.5! C5:.5 D5:1 G5:1 | E5:3! r:1 | G5:1.5! F5:.5 Eb5:1 G5:1 | F5:1.5! Eb5:.5 D5:2 | Eb5:1 D5:1 C5:1 Bb4:1 | A4:1 C5:1 Eb5:1 F5:1! |", { v: 0.72 });

// base: stride koto on the off beats, plucked cello march, chopsticks and bowls
const mar = P.part('marimba', 'base', 0.7, 0.15), koto = P.part('koto', 'base', 0.8, -0.3), sp = P.part('strings_spic', 'base', 0.62, 0.25), cel = P.part('strings_lo', 'base', 0.66, 0.1), sticks = P.part('hyoshigi', 'base', 0.3, 0.4), bowl = P.part('atarigane', 'base', 0.26, -0.45), bell = P.part('bells', 'base', 0.34, 0.35), pad = P.part('strings_hi', 'base', 0.4, 0.05), slur = P.part('riser', 'base', 0.5, -0.2);
const off = '..x...x...x...x.';
koto(0, figure(v4(hi), ['0 . 2 . 3 . 2 .', '1 . 2 . 3 . 2 3', '0 . 2 . 3 . 4 .', '0 1 2 3 4 3 2 1'], { v: 0.55, gate: 1.2 }));
for (const [b, h] of [[A, ha], [A2, ha2], [D, ha], [T, ht]]) sp(b, chops(v3(h), off, { v: 0.52, len: 0.35 }));
sp(C, chops(v3(hc, 55, 74), '..x...x...x.x.x.', { v: 0.5, len: 0.3 })); sp(U, cresc(chops(v3(hu), 'x.x.x.x.x.x.x.x.', { v: 0.5, len: 0.3 }), 0.7, 1.4));
koto(A2, figure(v4(ha2, 58, 79), ['. . . . . . 2 3', '. . . . 3 2 1 0'], { v: 0.46, gate: 1 })); koto(B, figure(v4(hb), ['0 1 2 3 4 3 2 1', '0 2 1 3 2 4 3 5'], { v: 0.46, art: 'n', gate: 2.4 })); koto(C, figure(v4(hc, 55, 77), ['0 . 3 2 . 3 0 .', '1 . 3 2 . 3 4 .'], { v: 0.5, gate: 1.2 }));
koto(D, figure(v4(ha, 58, 79), ['0 . 3 . 2 . 3 .', '1 . 3 . 2 3 . 1'], { v: 0.45, gate: 1 }));
mar(T, figure(v4(ht, 60, 81), ['0 1 2 3 . 2 . .', '3 2 1 0 . 1 . .'], { v: 0.55, art: 'n' })); mar(X, mel('r:2 F5:.5 D5:.5 Bb4:1 | r:4 | r:4 | r:2 F4:.25 G4:.25 A4:.25 Bb4:.25 C5:.25 D5:.25 Eb5:.25 E5:.25 |', { v: 0.6 })); mar(A, mel('r:4 | r:4 | r:4 | r:2 F5:.25 A5:.25 C6:.25 A5:.25 F5:1 | r:4 | r:4 | r:4 | r:2 Bb5:.5 F5:.5 D5:1 |', { v: 0.55 }));
cel(0, bassline(hi, ['R . . . 5 . . .'], { v: 0.6, lo: 38, art: 'st', gate: 0.7 })); for (const [b, h] of [[A, ha], [A2, ha2], [T, ht]]) cel(b, bassline(h, ['R . . . 5 . . .', 'R . . . 5 . . a'], { v: 0.6, lo: 38, art: 'st', gate: 0.7, pcs: maj }));
cel(B, bassline(hb, ['R _ _ _ _ _ 5 _', 'R _ _ _ 3 _ _ a'], { v: 0.48, lo: 38, pcs: maj })); cel(X, mel('Bb2:1! r:3 | F2:4~ | F2:4~ | F2:.5! r:1.5 F2:.5! A2:.5! C3:.5! Eb3:.5! |', { v: 0.66 })); cel(U, bassline(hu, ['R . R . 5 . R a'], { v: 0.6, lo: 38, art: 'st', pcs: maj })); cel(D, bassline(ha, ['R . . . 5 . . .', 'R . 3 . 5 . . a'], { v: 0.62, lo: 38, art: 'st', gate: 0.75, pcs: maj })); cel(C, bassline(hc, ['R . . R 5 . . .', 'R . . R 5 . 3 a'], { v: 0.62, lo: 38, art: 'st', gate: 0.7 }));
pad(B, hold(v3(hb, 55, 74), { v: 0.34 })); pad(U, hold(v3(hu, 55, 74), { v: 0.4, art: 'tr', swell: 0.7 })); pad(D, hold(v3(ha, 55, 74), { v: 0.3 }));
// chopsticks click, bowls ting
const tick = 'x.....o.x.......', tock = 'x.....o.x...x.x.';
for (const b of [0, A, A2, T]) sticks(b, grid(rep(tick, b === 0 || b === T ? 3 : 7) + tock, 86, { v: 0.7 })); sticks(D, grid(rep('x.o...o.x.o...o.', 7) + 'x.o.x.o.xxxxX...', 86, { v: 0.75 })); sticks(C, grid(rep('....x.......x.o.', 8), 84, { v: 0.7 })); sticks(U, grid('x...x...x...x...|x.x.x.x.x.x.x.x.|xxxxxxxxxxxxxxxx|X.x.X.x.XxXxXXXX', 86, { v: 0.6 }));
for (const [b, n] of [[0, 4], [A, 8], [A2, 8], [D, 8], [C, 8]]) bowl(b, grid(rep('........X.......|........X.....o.', n / 2), 81, { v: 0.65 }));
bell(0, mel('r:2 F6:2 | r:4 | r:2 D6:2 | r:4 |', { v: 0.45 })); bell(B, mel('r:3 Bb5:1 | r:4 | r:3 G5:1 | r:4 | r:3 D6:1 | r:4 | r:3 F6:1 | r:2 A5:1 C6:1 |', { v: 0.44 }));
// slurps: on beat 4 and a half, where no cook expects one
const slurp = (b, beat, v = 0.6, l = 0.45) => slur(b, at(beat, hit(62, l, v, 'sl', 74)));
for (const b of [A + 3, A2 + 1, A2 + 5, D + 3, C + 7]) slurp(b, 3.5); slurp(A + 7, 3); slurp(D + 7, 3.5, 0.7);

// drums: a march that leans: nagado on the beats, shime on the swung off beats
const od = P.part('odaiko', 'drums', 0.85, 0), nag = P.part('nagado', 'drums', 0.7, -0.2), sh = P.part('shime', 'drums', 0.46, 0.2), sn = P.part('snare', 'drums', 0.32, 0.1), kick = P.part('kick', 'drums', 0.55, 0), cym = P.part('cymbal', 'drums', 0.4, -0.1), tom = P.part('tom', 'drums', 0.55, 0.25), ens = P.part('taiko_ens', 'drums', 0.7, 0.1);
const mA = 'X...o...X...o.o.', mF = 'X...o...X.x.X.xx';
od(0, grid('X...............|X...............|X.......X.......|X.......X..X..X.', 36, { v: 0.85 })); for (const b of [A, A2, D]) od(b, grid(rep('X.......x.......', 7) + 'X.......X..X....', 36, { v: 0.9 })); od(C, grid(rep('X.....x.X.......', 7) + 'X..X..X.X.......', 36, { v: 0.95 })); od(T, grid('X.......x.......|X.......x.......|X.......x.......|X...X...X.X.X...', 36, { v: 0.85 })); od(U, grid('X.......X.......|X.......X.......|X...X...X...X...|X.X.X.X.X.......', 36, { v: 0.9 }));
nag(A, grid(rep(mA, 3) + mF + rep(mA, 3) + mF, 48, { v: 0.66, hi: 50 })); nag(A2, grid(rep(mA + 'X..o..o.X...o.o.', 3) + mA + mF, 48, { v: 0.72, hi: 50 })); nag(B, grid(rep('x.......o.......|x.......o.....o.', 3) + 'x.......o.......|x...o...x.o.xoxx', 46, { v: 0.6 })); nag(D, grid(rep(mA + 'X.o.o...X.o.x.oo', 3) + mA + 'X..X..X.XxXxXXXX', 48, { v: 0.85, hi: 50 })); nag(C, grid(rep('X..x..x.X...x.x.', 7) + 'X..x..x.XxxxXXXX', 46, { v: 0.8, hi: 48 })); nag(T, grid('X.......x.......|X.......x.......|X...o...X...o...|X...X...x.x.XxXx', 48, { v: 0.6 })); nag(U, cresc(grid('x...x...x...x...|x.o.x.o.x.o.x.o.|xoxoxoxoxoxoxoxo|XxxxXxxxXXXXX...', 48, { v: 0.8 }), 0.7, 1.15));
for (const [b, n] of [[A, 8], [A2, 8], [D, 8]]) sh(b, grid(rep('..x...x...x...x.|..x...x...x.o.x.', n / 2), 69, { v: 0.62, hi: 71 })); sh(C, grid(rep('..x.o.x...x.o.xo', 8), 69, { v: 0.62, hi: 71 })); sh(X, grid('................|................|................|........x.x.xxxx', 67, { v: 0.8 }));
sn(D, grid(rep('....X.......X.o.', 7) + '....X...xoxoX...', 55, { v: 0.7 })); sn(C, grid(rep('....X..o....X...', 8), 55, { v: 0.6 })); sn(U + 2, cresc(grid('x.x.x.x.x.x.x.x.|xxxxxxxxX.......', 55, { v: 0.7 }), 0.6, 1.2));
for (const [b, v] of [[A2, 0.7], [D, 0.8], [C, 0.75]]) kick(b, grid(rep('X.......X.......', 8), 36, { v }));
for (const [b, v] of [[A, 0.55], [B, 0.4], [D, 0.9], [D + 4, 0.6], [C, 0.7]]) cym(b, hit(60, 4, v)); cym(U + 2, hit(60, 8, 0.65, 'tr'));
tom(A2 + 7, grid('........x.x.x.x.', 45, { v: 0.8 })); tom(T + 3, grid('........XxXxXXXX', 45, { v: 0.75 })); ens(D, grid(rep('X...............|............X.X.', 3) + 'X...............|X..X..X.........', 40, { v: 0.85 }));

// drive: tuba-like oom-pah on bass and low brass
const bass = P.part('bass', 'drive', 0.85, 0), lb = P.part('brass_lo', 'drive', 0.62, 0.15), arp = P.part('synth_arp', 'drive', 0.28, -0.35), imp = P.part('impact', 'drive', 0.55, 0), ris = P.part('riser', 'drive', 0.35, 0);
const oom = ['R! . . . 5 . . .', 'R! . . . 5 . . a'];
for (const [b, h] of [[A, ha], [A2, ha2], [T, ht]]) bass(b, bassline(h, oom, { v: 0.72, pcs: maj, gate: 0.65, art: 'st' })); bass(B, bassline(hb, ['R _ _ _ 5 _ _ _'], { v: 0.55, pcs: maj })); bass(U, cresc(bassline(hu, ['R R R R R R R a'], { v: 0.62, pcs: maj }), 0.8, 1.2)); bass(D, bassline(ha, ['R! . R . 5 . O .', 'R! . 3 . 5 . O a'], { v: 0.78, pcs: maj, gate: 0.7, art: 'st' })); bass(C, bassline(hc, ['R! R . R 5 . R .', 'R! R . R 5 . 3 a'], { v: 0.76 }));
const low = (h) => voices(h, { n: 2, lo: 41, hi: 58 });
lb(A2, chops(low(ha2), '........x.......', { v: 0.55, len: 0.5 })); lb(B, hold(low(hb), { v: 0.36 })); lb(U, hold(low(hu), { v: 0.6, art: 'n', swell: 0.7 })); lb(D, chops(low(ha), 'x.......x.......', { v: 0.66, len: 0.45 })); lb(C, figure(low(hc), ['0! . . 0 1! . . .', '0! . . 0 1! . 0 1'], { v: 0.62, gate: 0.9, art: 'n' })); lb(T, chops(low(ht), '....x.......x...', { v: 0.5, len: 0.45 }));
lb(X + 1, mel('r:2 Bb1:1.5! r:.5 |', { v: 0.95 })); // the burp
arp(C, figure(v4(hc), ['0 . 2 3 . 2 0 .'], { v: 0.38 })); arp(D, figure(v4(ha, 60, 81), ['0+ 2 3 2 1+ 2 3 2'], { step: 0.25, v: 0.36 })); imp(D, hit(36, 4, 0.8)); imp(A, hit(36, 3, 0.45)); ris(U + 2, hit(48, 8, 0.6));

// lead: shamisen barks the tune, the flute answers; then they swap; the trio sings; the proud verse gets horns
const sha = P.part('shamisen', 'lead', 0.95, -0.15), fue = P.part('shinobue', 'lead', 0.6, 0.15), shk = P.part('shakuhachi', 'lead', 0.82, 0.05), vio = P.part('strings_hi', 'lead', 0.72, 0.2), rd = P.part('reed', 'lead', 0.7, -0.05), hn = P.part('horns', 'lead', 0.78, -0.1);
sha(2, mel('r:2 F4:.5! A4:.5. C5:.5. D5:.5. | Eb5:1! D5:.5. C5:.5. F4:1>Bb4 r:1 |', { v: 0.66 }));
sha(A, HOOK); sha(A + 4, HOOK2); fue(A, tr(ANS, 0));
rd(A2, HOOK); rd(A2 + 4, HOOK2); // the vendor's own horn
 sha(A2, louder(tr(harmony(HOOK, ha2, -2, maj), 0), 0.85)); sha(A2 + 4, mel('r:3 F4:.25 G4:.25 A4:.5 | r:2 D5:.25 C5:.25 A4:.25 G4:.25 D4:1 | r:4 | r:2 F4:.5. A4:.5. Bb4:1! |', { v: 0.6 })); fue(A2 + 4, tr(slice(HOOK2, 0, 12), 12));
shk(B, TRIO); fue(B + 4, map(slice(TRIO, 16, 32), (e) => ({ v: e.v * 0.7 }))); vio(B + 4, louder(harmony(slice(TRIO, 16, 32), hb.slice(4).map((c) => ({ ...c, t: c.t - 16 })), -2, maj), 0.8));
sha(X, mel('D5:.5! D5:.5. F5:1 D5:.5. Bb4:.5. r:1 | r:4 | r:4 | r:2 D4:.5. Eb4:.5. E4:.5. F4:.5. |', { v: 0.72 })); shk(X, mel('r:4 | r:.5 F4:3>Bb5 r:.5 | r:4 | r:4 |', { v: 0.8 })); fue(X + 2, mel("r:1.5 'E6 F6:.5. r:2 | r:4 |", { v: 0.55 })); // one long slurp, one small hiccup
vio(U, cresc(mel('Bb4:2 D5:2 | E5:2 G5:2 | Bb5:2 D6:2 | C6:2.5~ A5:1.5 |', { v: 0.6, art: 'lg' }), 0.8, 1.2)); hn(U, mel('D4:1.5! D4:.5 F4:2 | E4:1.5! E4:.5 G4:2 | G4:1.5! G4:.5 Bb4:2 | C5:3! r:1 |', { v: 0.66 }));
sha(D, HOOK); vio(D, HOOK); sha(D + 4, HOOK2); vio(D + 4, HOOK2); fue(D, map(tr(HOOK, 12), (e) => ({ v: e.v * 0.9 }))); fue(D + 4, tr(HOOK2, 12)); hn(D, louder(tr(harmony(HOOK, ha, -2, maj), -12), 0.9)); hn(D + 4, louder(tr(HOOK2, -12), 0.95));
hn(C, tr(PROUD, -12)); vio(C, PROUD); sha(C, mel('r:3 D4:.5. G4:.5. | r:4 | r:3 G4:.5. Bb4:.5. | r:2 C4:.25 E4:.25 G4:.25 Bb4:.25 C5:1! | r:4 | r:4 | r:4 | r:2 F4:.25 A4:.25 C5:.25 Eb5:.25 F5:1! |', { v: 0.66 })); fue(C, mel('r:4 | r:2 D6:.5. F#6:.5. A6:1 | r:4 | r:2 E6:.5. G6:.5. Bb6:1 | r:4 | r:2 D6:.5. F6:.5. Bb6:1 | r:4 | r:4 |', { v: 0.5 }));
shk(T, mel('D5:.5! D5:.5. F5:1 r:2 | D5:.5! D5:.5. G5:1 r:2 | Eb5:.5! Eb5:.5. G5:1 r:2 | C5:.5. D5:.5. Eb5:.5. E5:.5. F5:2! |', { v: 0.64 })); sha(T, mel('r:2 Bb4:.5. D5:.5. F4:1>Bb4 | r:2 B4:.5. D5:.5. F4:1>B4 | r:2 G4:.5. Bb4:.5. Eb4:1>G4 | r:4 |', { v: 0.6 }));

// choir: the customers
const ch = P.part('choir', 'choir', 0.6, 0), yell = P.part('choir_shout', 'choir', 0.6, 0.1);
ch(B, hold(v4(hb, 53, 74), { v: 0.4, swell: 0.5 })); ch(U, hold(v4(hu, 55, 77), { v: 0.5, swell: 0.6, art: 'n' })); ch(D, hold(v4(ha, 55, 77), { v: 0.6, art: 'n' })); ch(C, hold(v4(hc, 53, 76), { v: 0.56 }));
const call = (b, beat, s, v = 0.75, l = 0.5) => yell(b, at(beat, hit(57, l, v, s)));
call(3, 3, 'yo', 0.8, 1); call(A + 1, 3, 'ha', 0.55); call(A + 7, 3, 'ho'); call(A2 + 3, 3.5, 'ei'); call(A2 + 7, 3, 'ho'); call(X + 1, 3.25, 'ho', 0.6); call(X + 3, 0, 'ei', 0.8); call(U + 3, 2.5, 'yo', 1, 1); for (const b of [1, 3, 5]) call(D + b, 3, 'ei'); call(D + 7, 2, 'ha', 0.9); call(C + 3, 3, 'ho'); call(C + 7, 3, 'ha', 0.9); call(T + 3, 2, 'yo', 0.8);
// the band holds its breath for the slurp and the burp
P.cut(X + 1.25, X + 3.5, ['shakuhachi', 'brass_lo', 'shinobue', 'choir_shout', 'shime', 'strings_lo', 'shamisen']);
export default P.done();
