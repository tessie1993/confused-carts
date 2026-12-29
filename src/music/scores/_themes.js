// The three ideas that run through the whole soundtrack, written in D. Pieces transpose, stretch, reharmonise and cut them.
import { mel, prog, cat, slice, map, tr } from '../theory.js';
const M = (s) => mel(s, { v: 0.74 });

// 1. THE ROAD HOME (hero). A drum call as a tune: strong D, dip to A, spring back. The second time it springs a fifth. In-scale fall (Bb A G Eb) home.
export const HERO = M(`D5:1.5! A4:.5 C5:.5_ D5:1.5 | F5:1 G5:.5_ F5:.5_ D5:2 | D5:1.5! A4:.5 C5:.5_ G5:1.5! | F5:.5 D5:.5_ C5:.5_ D5:.5_ E5:2 |
  A5:1.5! G5:.5 F5:.5_ G5:1.5 | A5:.5 C6:1! A5:.5_ G5:2 | Bb5:1! A5:.5_ G5:.5_ Eb5:1 C5:.5_ Eb5:.5_ | D5:3 r:1 |`);
export const HERO_H = 'Dm Bb Gm Dm,A F,F/A Dm7,C/E Eb Dsus4,D';
// Second harmonisation: the bass climbs D E F A under the same tune.
export const HERO_H2 = 'Dm Bb/D C/E Dm/F,A F/A,F/C Dm7,C/E Eb/G Dm';
// Ornamented like a flute or shamisen player would do the repeat.
export const HERO_ORN = M(`'C5 D5:1.5! A4:.5 C5:.5_ D5:1.25 C5:.25_ | 'E5 F5:1 G5:.5_ F5:.5_ D5:1.5 C5:.25_ D5:.25_ | 'C5 D5:1.5! A4:.5 C5:.5_ G5:1.5!>A5 | F5:.5 D5:.5_ C5:.5_ D5:.5_ 'F5 E5:2 |
  'G5 A5:1.5! G5:.5 F5:.5_ G5:1 A5:.25_ G5:.25_ | A5:.5 'Bb5 C6:1! A5:.5_ G5:1.5 F5:.25_ G5:.25_ | 'C6 Bb5:1! A5:.5_ G5:.5_ Eb5:1 C5:.5_ Eb5:.5_ | 'Eb5 D5:3~ r:1 |`);
// Bridge: long breath, climbs to an open A.
export const ROAD = M(`F5:3 G5:.5_ F5:.5_ | E5:2 C5:2 | E5:3 F5:.5_ E5:.5_ | D5:2 A4:2 | Bb4:1 D5:1 G5:2! | F5:1 D5:1 Bb5:2! | Bb5:1.5! A5:.5_ G5:2 | A5:4 |`);
export const ROAD_H = 'Bbadd9 C Am7 Dm Gm Bb Eb Asus4,A';
// 2. CONFUSED CARTS (play). F major pentatonic hopping on the off beats; bar 4 steps on the wrong note and pretends nothing happened.
export const PLAY = M(`F5:.5! r:.5 F5:.5. D5:.5. C5:.5! r:.5 A4:.5. C5:.5. | D5:.5! r:.5 D5:.5. C5:.5. A4:1 r:1 | G4:.5. A4:.5. r:.5 C5:.5! r:.5 D5:.5! r:.5 F5:.5! | F#5:.5!x r:.5 'F#5 G5:1.5! r:1.5 |
  A5:.5! r:.5 A5:.5. G5:.5. F5:.5! r:.5 D5:.5. F5:.5. | G5:.5! r:.5 G5:.5. F5:.5. D5:1 r:1 | C5:.5! D5:.5. F5:.5. C5:.5! D5:.5. F5:.5. G5:.5! A5:.5. | F5:1! r:.5 C6:.5! r:.5 F5:.5. r:1 |`);
export const PLAY_H = 'F Dm7 Gm7 C F/A Gm7 Bb,C7sus4 F';
// Repeat: runs and a cheeky trill where the first time had rests.
export const PLAY2 = M(`F5:.5! r:.25 E5:.25_ F5:.5. D5:.5. C5:.5! r:.25 B4:.25_ A4:.5. C5:.5. | D5:.5! r:.25 C#5:.25_ D5:.5. C5:.5. A4:.5 C5:.25_ A4:.25_ G4:.5. r:.5 | G4:.5. A4:.5. r:.5 C5:.5! r:.5 D5:.5! F5:.25_ G5:.25_ F5:.5! | F#5:.25x F#5:.25x r:.5 G5:.25_ A5:.25_ G5:.25_ A5:.25_ G5:.5! r:1.5 |
  A5:.5! r:.25 G#5:.25_ A5:.5. G5:.5. F5:.5! r:.5 D5:.5. F5:.5. | G5:.5! r:.25 F#5:.25_ G5:.5. F5:.5. D5:.5 F5:.25_ D5:.25_ C5:.5. r:.5 | C5:.5! D5:.5. F5:.5. C5:.5! D5:.5. F5:.5. G5:.5! A5:.5. | C6:.5! A5:.25_ G5:.25_ F5:.5. C6:.5! r:.5 F5:.5. r:1 |`);
// The cart trips in the gap of bars 2 and 4: a low chromatic tumble.
export const TRIP = M(`r:2.5 E3:.5. Eb3:.5. D3:.5. |`), TRIP2 = M(`r:2.5 C3:.25. E3:.25. G3:.25. F#3:.25. C3:.5! |`);
// 3. HORNS LOCKED (battle). 3+3+2 on the floor note with the half step above.
export const BATTLE = M(`D3:.75! D3:.75! Eb3:.5! D3:.5. C3:.5. D3:1! | D3:.75! D3:.75! G3:.5! Eb3:.5. D3:.5. C3:1 |`);
export const BATTLE2 = M(`D3:.75! D3:.75! Eb3:.5! D3:.5. C3:.5. D3:1! | F3:.75! Eb3:.75! D3:.5! C3:.5. Bb2:.5. D3:1! |`);
export const themeP = { hero: prog(HERO_H), hero2: prog(HERO_H2), road: prog(ROAD_H), play: prog(PLAY_H) };
export const HOOK = slice(HERO, 0, 4);
