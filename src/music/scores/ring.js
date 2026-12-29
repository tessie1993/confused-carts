// Bumper Ring. C mixolydian with every wrong neighbour, 152 bpm, short and loud: sumo drums, a ring announcer's reed horn, a fairground
// oom-pah. The joke: the referee claps once, everybody freezes, "boing", and the whole ring piles in again.
import { Piece, mel, prog, tr, map, cat, at, slice, voices, hold, figure, bassline, grid, rep, harmony, scaleFrom, louder, cresc, run, hit } from '../theory.js';
import { chops } from './_kit.js';
const P = new Piece({ id: 'ring', bpm: 152, key: 'C mixolydian', tail: 3, loop: [4, 36], form: [['call', 4, 0.6], ['A', 8, 0.8], ['B', 8, 0.75], ['freeze', 4, 0.6], ['push', 4, 0.85], ['A\'', 8, 1]] });
const S = P.start, A = S.A, B = S.B, Z = S.freeze, U = S.push, D = S["A'"];
const mix = scaleFrom('C', 'mixo');
const hi = prog('C5 C5 C5 G7'), ha = prog('C F C G7 C Ab Bb G7'), hb = prog('F F#dim C/G A7 D7 G7 C7 G7'), hz = prog('C C Ab G7'), hu = prog('Eb F Ab Bb');
const v3 = (h, lo = 55, hi_ = 73) => voices(h, { n: 3, lo, hi: hi_ }), v4 = (h, lo = 53, hi_ = 75) => voices(h, { n: 4, lo, hi: hi_ });
const HOOK = mel("G4:.5! G4:.5. C5:1! E5:.5. F5:.5. F#5:.5. G5:.5! | A5:1! F5:.5. C5:.5. A4:1 r:1 | G4:.5! G4:.5. C5:1! E5:.5. D#5:.5. E5:.5. C5:.5! | D5:1.5! B4:.5 G4:1 r:1 | G4:.5! G4:.5. C5:1! E5:.5. F5:.5. F#5:.5. G5:.5! | Ab5:1! Eb5:.5. C5:.5. Ab5:1! G5:1 | F5:1! D5:.5. Bb4:.5. F5:1! D5:1 | G5:.5! F5:.5. D5:.5. B4:.5. G5:1! r:1 |", { v: 0.78 });
const SWAY = mel("A4:1! C5:1 F5:1.5 E5:.5 | Eb5:1.5! C5:.5 A4:2 | G4:1 C5:1 E5:1.5 G5:.5 | A5:1.5! G5:.5 C#5:2 | D5:1 F#5:1 A5:1.5! F#5:.5 | G5:1.5! D5:.5 B4:2 | C5:.5 E5:.5 G5:.5 Bb5:.5 C6:1.5! r:.5 | B5:.5! A5:.5. G5:.5. F5:.5. D5:.5! B4:.5. G4:1! |", { v: 0.72 });

const sp = P.part('strings_spic', 'base', 0.6, 0.25), mar = P.part('marimba', 'base', 0.62, 0.3), sha = P.part('shamisen', 'base', 0.6, -0.3), cel = P.part('strings_lo', 'base', 0.7, 0.05), clap = P.part('hyoshigi', 'base', 0.5, 0.2), kane = P.part('atarigane', 'base', 0.3, -0.45), sh = P.part('shime', 'base', 0.4, -0.2), pad = P.part('strings_hi', 'base', 0.4, 0.1);
for (const [b, h] of [[A, ha], [B, hb], [D, ha]]) { cel(b, bassline(h, ['R . . . 5 . . .', 'R . . . 5 . . a'], { v: 0.6, lo: 40, art: 'st', gate: 0.7, pcs: mix })); sp(b, chops(v3(h), '..x...x...x...x.', { v: 0.55, len: 0.28 })); }
sha(B, figure(v4(hb, 52, 72), ['0 . 2 1 . 2 0 1', '0 1 . 2 1 . 2 3'], { v: 0.46 })); mar(A, figure(v4(ha, 60, 81), ['0 2 . 3 . 2 0 .', '1 2 . 3 . 1 2 .'], { v: 0.46 })); mar(D, figure(v4(ha, 60, 81), ['0 1 2 3 0+ 3 2 1'], { step: 0.25, v: 0.44, gate: 1 }));
cel(0, mel('C3:1! r:3 | C3:1! r:3 | C3:1! r:1 C3:1! r:1 | G2:1! G2:1! G2:1! G2:1! |', { v: 0.7 })); cel(Z, mel('C3:1! r:1 C3:1! r:1 | C3:1! r:3 | Ab2:4~ | G2:2~ r:2 |', { v: 0.66 })); cel(U, bassline(hu, ['R . R . R . R a'], { v: 0.66, lo: 39, art: 'st' })); pad(U, hold(v3(hu, 58, 77), { v: 0.42, art: 'tr', swell: 0.8 }));
// yosedaiko: the clappers come closer and closer together
clap(0, grid('X.......X.......|X.....X.....X...|X...X...X...X...|X.X.X.X.XXXXXXXX', 84, { v: 0.9 })); for (const [b, n] of [[A, 8], [B, 8], [D, 8]]) kane(b, grid(rep('X.,,o.,,X.,,o.,o', n), 81, { v: 0.66, hi: 83 })); clap(Z + 1, grid('............X...', 84, { v: 1 }));
sh(A, grid(rep('..x.x...x.x.x...|..x.x...x.x.xxx.', 4), 68, { v: 0.62 })); sh(B, grid(rep('x.,ox.,ox.,ox.oo', 8), 68, { v: 0.6, hi: 70 })); sh(D, grid(rep('x,oox,oox,oox,oo', 7) + 'XxxxXxxxXXXXXXXX', 68, { v: 0.7, hi: 70 }));

const od = P.part('odaiko', 'drums', 1, 0), nag = P.part('nagado', 'drums', 0.8, -0.2), ens = P.part('taiko_ens', 'drums', 0.9, 0.1), kick = P.part('kick', 'drums', 0.6, 0), sn = P.part('snare', 'drums', 0.34, 0.1), cym = P.part('cymbal', 'drums', 0.45, -0.15), tom = P.part('tom', 'drums', 0.6, 0.3), imp = P.part('impact', 'drums', 0.7, 0);
od(0, grid('X...............|X...............|X.......X.......|X...X...X.X.X...', 34)); for (const b of [A, D]) od(b, grid(rep('X.......X.....x.|X.....X.X.......', 3) + 'X.......X.....x.|X..X..X.X.X.....', 34)); od(B, grid(rep('X...............|X.......x.......', 4), 34, { v: 0.9 })); od(Z, grid('X.......X.......|X...............|................|................', 33)); od(U, grid('X.......X.......|X.......X.......|X...X...X...X...|X.X.X.X.X.......', 34));
nag(0, grid('................|x...x...x...x...|x.x.x.x.x.x.x.x.|xxxxxxxxXXXXXXXX', 48, { v: 0.6 })); nag(A, grid(rep('X.o.x.oxX.o.x.oo', 7) + 'X.o.x.oxXxXxXXXX', 48, { v: 0.8, hi: 50 })); nag(B, grid(rep('X..xo.x.X..xo.xo', 7) + 'X..X..X.xxxxXXXX', 46, { v: 0.72, hi: 48 })); nag(U, cresc(grid('x...x...x...x...|x.o.x.o.x.o.x.o.|xoxoxoxoxoxoxoxo|XxxxXxxxXXXXX...', 48, { v: 0.85 }), 0.7, 1.15)); nag(D, grid(rep('X.xxX.oxX.xxX.ox|X.o.x.oxX.o.x.oo', 4), 48, { v: 0.9, hi: 50 }));
ens(A, grid(rep('....X.......X...', 8), 40, { v: 0.8 })); ens(D, grid(rep('X...X...X..X..X.|....X.......X.X.', 4), 40, { v: 0.9 })); kick(A, grid(rep('X...X...X...X...', 8), 36, { v: 0.8 })); kick(D, grid(rep('X...X...X...X...', 7) + 'X...X...XXXX....', 36, { v: 0.95 })); sn(B, grid(rep('....X.......X..o', 8), 54, { v: 0.6 })); sn(D, grid(rep('....X.......X...', 8), 54, { v: 0.7 }));
for (const [b, v] of [[A, 0.8], [B, 0.65], [D, 1], [D + 4, 0.75]]) cym(b, hit(60, 4, v)); cym(U + 2, hit(60, 8, 0.7, 'tr')); tom(Z + 2, grid('................|........XxXxXXXX', 45, { v: 0.9 })); tom(A + 7, grid('............XxXx', 43, { v: 0.8 })); imp(A, hit(36, 4, 0.9)); imp(D, hit(36, 4, 1)); imp(Z + 2, hit(36, 3, 0.7));

const bass = P.part('bass', 'drive', 0.86, 0), lb = P.part('brass_lo', 'drive', 0.75, 0.15), arp = P.part('synth_arp', 'drive', 0.28, -0.35), ris = P.part('riser', 'drive', 0.35, 0);
const low = (h) => voices(h, { n: 2, lo: 40, hi: 57 });
for (const [b, h] of [[A, ha], [B, hb], [D, ha]]) bass(b, bassline(h, ['R! . . . 5 . . .', 'R! . . . 5 . 3 a'], { v: 0.76, art: 'st', gate: 0.7, pcs: mix })); bass(U, cresc(bassline(hu, ['R R R R R R R a'], { v: 0.68 }), 0.8, 1.2));
lb(A, chops(low(ha), '....x.......x...', { v: 0.62, len: 0.45 })); lb(B, chops(low(hb), '....x.......x.x.', { v: 0.58, len: 0.45 })); lb(U, hold(low(hu), { v: 0.66, art: 'n', swell: 0.7 })); lb(D, chops(low(ha), 'x...x...x...x...', { v: 0.66, len: 0.45 })); lb(Z, mel('r:4 | r:4 | Ab1:4! | G1:2! r:2 |', { v: 0.85 })); arp(D, figure(v4(ha, 60, 81), ['0+ 2 3 2 1+ 2 3 2'], { step: 0.25, v: 0.34 })); ris(U + 2, hit(48, 8, 0.65)); ris(2, hit(48, 8, 0.5));

const rd = P.part('reed', 'lead', 0.95, -0.05), fue = P.part('shinobue', 'lead', 0.6, 0.2), hn = P.part('horns', 'lead', 0.85, -0.15), vio = P.part('strings_hi', 'lead', 0.7, 0.2), boing = P.part('shamisen', 'lead', 0.95, 0);
rd(0, mel("r:2 G4:.5! G4:.5 C5:1! | r:2 G4:.5! G4:.5 D5:1! | r:4 | B4:.5! C5:.5 C#5:.5 D5:.5 F5:2! |", { v: 0.8 }));
rd(A, HOOK); fue(A + 4, tr(slice(HOOK, 16, 32), 12)); hn(A + 1, mel('r:2.5 C4:.5! F4:1! | r:4 | r:2.5 D4:.5! G4:1! |', { v: 0.66 }));
hn(B, louder(tr(SWAY, -12), 1.05)); vio(B, SWAY); rd(B + 1, mel('r:3 C5:.25 D5:.25 Eb5:.5 | r:4 | r:3 E5:.25 G5:.25 A5:.5 | r:4 | r:3 G5:.25 F5:.25 D5:.5 |', { v: 0.62 })); fue(B + 4, map(slice(SWAY, 16, 24), (e) => ({ m: e.m + 12, v: e.v * 0.7 })));
// the referee
rd(Z, mel('G4:.5! G4:.5 C5:1! r:2 | G4:.5! G4:.5 C5:1! E5:.5 F5:.5 F#5:1! | r:4 | r:4 |', { v: 0.84 })); boing(Z + 2, mel('r:1.5 E3:2.5>E4 |', { v: 0.95 })); P.part('voice', 'lead', 0.7, 0.1)(Z + 3, mel('r:1 E4:1.5>C4 r:1.5 |', { v: 0.7 }));
vio(U, cresc(mel('Bb4:2 Eb5:2 | C5:2 F5:2 | Eb5:2 Ab5:2 | F5:2~ Bb5:2~ |', { v: 0.66, art: 'lg' }), 0.8, 1.2)); hn(U, mel('Eb4:1.5! Eb4:.5 G4:2! | F4:1.5! F4:.5 A4:2! | Ab4:1.5! Ab4:.5 C5:2! | D5:3! r:1 |', { v: 0.76 }));
rd(D, HOOK); fue(D, tr(HOOK, 12)); vio(D, HOOK); hn(D, louder(tr(HOOK, -12), 1.1));

const yell = P.part('choir_shout', 'choir', 0.75, 0.05), ch = P.part('choir', 'choir', 0.55, 0);
const call = (b, beat, s, v = 0.85, l = 0.5) => yell(b, at(beat, hit(52, l, v, s)));
call(1, 1, 'yo', 0.9, 1); call(3, 3, 'ha', 1, 1); for (const b of [1, 3, 5]) { call(A + b, 3, 'ha'); call(D + b, 3, 'ha', 0.9); } call(A + 7, 3, 'ho'); call(B + 3, 3, 'yo'); call(B + 7, 2, 'ei'); call(B + 7, 3, 'ei', 0.95); call(Z + 1, 3.5, 'ho', 1); call(U + 3, 2.5, 'yo', 1, 1.2); call(D + 7, 2, 'yo', 1, 1.5);
ch(U, hold(v4(hu, 55, 77), { v: 0.55, swell: 0.7, art: 'n' })); ch(D, hold(v4(ha, 55, 77), { v: 0.6, art: 'n' }));
P.cut(Z + 1.875, Z + 2.25, ['hyoshigi', 'choir_shout']);
export default P.done();
