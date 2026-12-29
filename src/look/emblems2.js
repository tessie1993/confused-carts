// The skill emblems of the six earned drivers, made with the gallery's own tools.
import { outline, place } from './shape.js';

const PI = Math.PI, { sin, cos, abs } = Math, BOTH = [-1, 1];

export function extraEmblems({ M: [GOLD, PALE, RED, CREAM, BLACK, INDIGO, WHITE, WOOD, YELLOW, LEAF, PINK, BLUE, ORANGE, DKGOLD, FOAM, PURPLE], band, fan, flame, starPts, spiral, on }) {
  const disc = (r, h, b = 0.06) => outline([[0.001, -h], [r, -h], [r, h], [0.001, h]], b, 2, false), lie = { r: [PI / 2, 0, 0] };
  return {
    // Get Back Up: a round red doll, leaning, with an arrow that goes back up
    daruma(G) {
      G.lac((S) => { const M = place({ p: [0, -0.12, 0], r: [0, 0, 0.26] }); S.ball([0.98, 1.04, 0.78], RED, { M }, 36, 24).ball([0.66, 0.54, 0.3], CREAM, on(M, { p: [0, 0.24, 0.58] }), 24, 16);
        for (const s of BOTH) { S.ball(0.17, WHITE, on(M, { p: [s * 0.27, 0.28, 0.82] }), 14, 10); S.tube([[s * 0.08, 0.5, 0.9], [s * 0.34, 0.66, 0.86], [s * 0.56, 0.5, 0.76]], 0.07, BLACK, { M }, 8, 10); }
        S.ball(0.1, BLACK, on(M, { p: [-0.27, 0.28, 0.98] }), 10, 8); S.tube([[-0.45, 0.02, 0.86], [0, 0.12, 0.92], [0.45, 0.02, 0.86]], 0.07, BLACK, { M }, 8, 12); for (const y of [-0.42, -0.68]) S.tube([[-0.5, y, 0.68], [0, y - 0.1, 0.82], [0.5, y, 0.68]], 0.055, GOLD, { M }, 8, 12);
        const c = (a) => [cos(a) * 1.42, sin(a) * 1.42 - 0.12, 0.1]; S.tube([-2.5, -2.9, -3.3, -3.7, -4.05].map(c), 0.11, GOLD, {}, 10, 24); S.plate([[0, 0.44], [0.4, -0.16], [-0.4, -0.16]], 0.24, GOLD, { p: c(-4.2), r: [0, 0, -1.1], bevel: 0.06 }); });
      return { az: -8, el: 4 };
    },
    // Fair Deal: a cucumber and two arrows going round it
    kappa(G) {
      G.lac((S) => { const P = [[-0.72, -0.56, 0.2], [-0.2, -0.24, 0.34], [0.26, 0.18, 0.34], [0.7, 0.66, 0.2]]; S.tube(P, (t) => 0.3 * sin(PI * (0.14 + t * 0.72)) + 0.04, LEAF, {}, 18, 30); for (let i = 0; i < 9; i++) { const t = 0.1 + i * 0.1; S.ball(0.055, PALE, { p: [-0.72 + t * 1.42 + (i % 2) * 0.14 - 0.07, -0.56 + t * 1.22 - (i % 2) * 0.14 + 0.07, 0.56] }, 8, 6); }
        S.ball(0.14, YELLOW, { p: [0.76, 0.74, 0.2] }, 12, 8);
        for (const s of [0, 1]) { const M = place({ r: [0, 0, s * PI] }), c = (a) => [cos(a) * 1.36, sin(a) * 1.36, 0]; S.tube([2.75, 2.35, 1.95, 1.55, 1.15].map(c), 0.12, s ? BLUE : GOLD, { M }, 10, 24); S.plate([[0, 0.46], [0.42, -0.18], [-0.42, -0.18]], 0.24, s ? BLUE : GOLD, { ...on(M, { p: c(0.95), r: [0, 0, PI + 0.95] }), bevel: 0.06 }); } });
      return { az: 0, el: 0 };
    },
    // Come Here: the waving paw over coins
    cat(G) {
      G.lac((S) => { S.ball([0.72, 0.68, 0.46], CREAM, { p: [0, 0.18, 0] }, 30, 20).ball([0.4, 0.34, 0.2], PINK, { p: [0, 0.02, 0.4] }, 18, 12); for (const [x, y] of [[-0.52, 0.66], [-0.18, 0.9], [0.2, 0.9], [0.54, 0.66]]) S.ball(0.26, CREAM, { p: [x, y, 0.1] }, 16, 10).ball(0.13, PINK, { p: [x, y + 0.02, 0.33] }, 10, 8);
        S.tube([[0.14, -0.3, -0.05], [0.3, -0.8, -0.1], [0.42, -1.3, -0.1]], (t) => 0.42 + t * 0.06, CREAM, {}, 18, 10); band(S, place({ p: [0.32, -0.9, -0.1], r: [0, 0, 0.24] }), 0.45, 0, 0.1, 0.09, RED, 32);
        for (const [x, y, z, a] of [[-0.98, -0.5, 0.2, 0.4], [-0.6, -1.08, 0.3, -0.3], [1.14, 0.0, 0, -0.4]]) { const M = place({ p: [x, y, z], r: [PI / 2 - 0.2, 0, a] }); S.lathe(disc(0.4, 0.09), GOLD, { M }, 28); S.lathe(disc(0.15, 0.12, 0.02), DKGOLD, { M }, 4); } });
      return { az: -10, el: 4 };
    },
    // Moon Hop: a rabbit over the moon
    rabbit(G) {
      G.lac((S) => { S.lathe(disc(1.28, 0.14, 0.12), YELLOW, { p: [0, 0, -0.45], ...lie }, 48); for (const [x, y, r] of [[-0.72, 0.5, 0.2], [0.78, -0.42, 0.26], [0.66, 0.68, 0.12]]) S.ball([r, r, 0.08], GOLD, { p: [x, y, -0.3] }, 14, 10);
        S.ball([0.62, 0.56, 0.46], WHITE, { p: [0, -0.34, 0.1] }, 28, 18); for (const s of BOTH) { const E = place({ p: [s * 0.28, 0.1, 0.05], r: [0, 0, -s * 0.24] }); S.ball([0.21, 0.66, 0.17], WHITE, on(E, { p: [0, 0.52, 0] }), 18, 16).ball([0.1, 0.46, 0.06], PINK, on(E, { p: [0, 0.54, 0.15] }), 12, 12); S.ball(0.095, BLACK, { p: [s * 0.25, -0.26, 0.55] }, 10, 8).ball(0.12, PINK, { p: [s * 0.42, -0.48, 0.45] }, 10, 8); }
        S.ball(0.07, RED, { p: [0, -0.42, 0.59] }, 8, 6); for (const [w, y] of [[0.78, -1.1], [0.52, -1.38]]) S.tube([[-w, y + 0.14, 0.2], [0, y - 0.04, 0.3], [w, y + 0.14, 0.2]], (t) => 0.04 + 0.07 * sin(PI * t), FOAM, {}, 8, 16); });
      return { az: 0, el: 0 };
    },
    // Own Weather: a dark little cloud, three drops and a bolt
    kasa(G) {
      G.lac((S) => { for (const [x, y, r] of [[-0.78, 0.42, 0.48], [-0.2, 0.68, 0.66], [0.52, 0.58, 0.58], [0.98, 0.3, 0.38], [0.06, 0.34, 0.6]]) S.ball([r, r, r * 0.72], PURPLE, { p: [x, y, 0] }, 24, 16);
        S.plate([[0.22, 0.2], [-0.42, -0.58], [-0.05, -0.56], [-0.34, -1.38], [0.52, -0.36], [0.12, -0.38], [0.52, 0.2]], 0.3, YELLOW, { p: [0, 0, 0.5], bevel: 0.07 });
        for (const [x, y] of [[-0.86, -0.5], [-0.56, -1.14], [0.86, -0.62]]) { S.ball(0.17, BLUE, { p: [x, y, 0.15] }, 14, 10); S.tube([[x, y + 0.04, 0.15], [x + 0.04, y + 0.2, 0.15], [x + 0.11, y + 0.42, 0.15]], (t) => 0.15 * (1 - t) + 0.01, BLUE, {}, 12, 8); }
        for (const s of BOTH) S.ball(0.1, WHITE, { p: [s * 0.3 - 0.05, 0.66, 0.52] }, 10, 8).ball(0.05, BLACK, { p: [s * 0.3 - 0.05, 0.64, 0.6] }, 8, 6); });
      return { az: -6, el: 2 };
    },
    // Big Fan: a feather fan and the wind off it
    tengu(G) {
      G.lac((S) => { const M = place({ p: [-0.42, -0.5, 0.1], r: [0, 0, -0.7] }); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.25; S.petal(1.55 - abs(i - 4) * 0.07, 0.4, 0.09, i % 2 ? LEAF : DKGOLD, { ...on(M, { p: [0, 0, i * 0.012], r: [0, 0, -a] }), root: 0.5, tip: 0.4, curl: 0.05 }, 10, 12); }
        S.tube([[0, -0.75, 0], [0, -0.35, 0.05], [0, 0.18, 0.12]], 0.13, RED, { M }, 10, 8).ball(0.2, GOLD, on(M, { p: [0, 0.12, 0.14] }), 14, 10);
        for (const [r, a, w] of [[1.42, 0.5, 0.1], [1.72, 0.7, 0.085], [1.12, 0.25, 0.075]]) S.tube(Array.from({ length: 8 }, (_, i) => { const q = a - 0.5 + (i / 7) * 0.95; return [-0.42 + cos(q) * r, -0.5 + sin(q) * r, 0.2]; }), (t) => w * sin(PI * (0.08 + t * 0.84)), FOAM, {}, 8, 18); });
      return { az: 0, el: 0 };
    },
  };
}
