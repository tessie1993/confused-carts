// Carts of the drivers in drivers3.js: a wish doll on wheels, a shell boat with a cucumber, a winged sandal. The hooks are described above KIT in beasts.js.
import * as THREE from 'three';
import { TAU } from '../core.js';
import { Field, PAT, Shape, curve, outline, place } from './shape.js';

const { sin, cos, abs, max, min, hypot, PI } = Math;
export default (K) => {
  const { TRIM, MAIN, SEC, DARK, SEAT, FUR, FUR2, FUR3, EYE, LACE, NOSE, SILK, SILK2, HORN, HUB, ROBE, MARK, HELM, PLUME, LID, BOTH, FRONT, REAR, lac, fur, arch, eyes, hull, kit, stick, uvBody } = K;
  // a line laid on a hull: rough points [x, y, z] sink or rise to its skin along the way they look from the middle
  const line = (S, F, pts, r, m, n = 16, o = {}) => { const c = curve(pts); S.tube(Array.from({ length: n + 1 }, (_, i) => { let p = c(i / n).toArray(); for (let j = 0; j < 7; j++) { const e = 0.02, d = F.eval(...p), g = [0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] += e; b[k] -= e; return F.eval(...a) - F.eval(...b); }), l = hypot(...g) || 1; p = p.map((q, k) => q + (g[k] / l) * (0.006 - d)); } return p; }), r, m, { flat: 0.55, up: [0, 0, 1], ...o }, 8, n); };
  const feather = (S, m, p, a, tilt, l, w, o = {}) => S.petal(l, w, 0.08, m, { M: place({ p, r: [0, a, 0] }).multiply(place({ r: [tilt, 0, 0] })), curl: 0.16, cup: -0.4, ...o }, 7, 7);
  return {
    daruma: {
      look: { [MAIN]: lac(0xdc2218, { r: 0.24 }), [SEC]: lac(0xffe6c8, { r: 0.45, k: 0.6 }), [FUR]: lac(0xdc2218, { r: 0.24, f: 0 }), [FUR2]: { c: 0xffe6c8, r: 0.45, k: 0.6 }, [FUR3]: { c: 0x18141c, r: 0.6, k: 0.3 }, [HUB]: lac(0x25202c), [HELM]: lac(0x1c1a26), [SILK]: { c: 0xfff0d2 }, [SILK2]: { c: 0xd8241a }, [HORN]: { c: 0xffc04a, r: 0.28, m: 0.9, k: 0.6 }, [LID]: { c: 0xf3cfae, r: 0.5, k: 0.4 }, [EYE]: { c: 0x3a2018 }, [NOSE]: { c: 0x18141c, r: 0.4, k: 0.6 }, [MARK]: { c: 0xffb52e, r: 0.7, pat: PAT.cloth, f: 9, sheen: 0.8 }, [PLUME]: { c: 0xffb52e, r: 0.75, pat: PAT.fur, f: 11, sheen: 1 }, [DARK]: { c: 0x2a1a20, r: 0.45, k: 0.5 } },
      paint: [[FUR, MAIN], [HUB]],
      crest(S, f) { S.ball([0.66, 0.6, 0.12], SEC, f({ p: [0, 0, 0.06] }), 18, 9).ball([0.13, 0.15, 0.07], NOSE, f({ p: [0.25, 0.08, 0.16] }), 10, 6).lathe(outline([[0.12, -0.03], [0.17, -0.03], [0.17, 0.05], [0.12, 0.05]], 0.02, 1), NOSE, f({ p: [-0.25, 0.08, 0.15], r: [PI / 2, 0, 0] }), 12); for (const s of BOTH) S.tube([[s * 0.1, 0.28, 0.15], [s * 0.28, 0.38, 0.14], [s * 0.46, 0.28, 0.11]], 0.06, NOSE, f({}), 6, 6); S.tube([[-0.2, -0.24, 0.16], [0, -0.3, 0.17], [0.2, -0.24, 0.16]], 0.04, NOSE, f({}), 6, 5); },
      cart(F, S, X, k) {
        // two balls that roll by themselves in spirit
        hull(F, FUR, { low: DARK }); F.ell(FUR, [0, 1.14, -2.05], [0.98, 0.84, 1.06], { k: 0.14 }).ell(FUR, [0, 1.12, 1.55], [1.06, 0.74, 1.38], { k: 0.16 }).ell(FUR2, [0, 1.16, -3.08], [0.12, 0.1, 0.09], { k: 0.07 }).ell(SEAT, [0, 1.95, 0.05], [0.66, 1.0, 1.05], { k: 0.1, cut: 1 });
        const face = (x, y) => hypot(x / 0.66, (y - 1.16) / 0.52) - 1; F.paint(FUR2, (x, y, z) => max(face(x, y) * 0.5, z + 2.3)); S.field(F, 0.075, 8200, uvBody);
        eyes(S, F, 0.29, 1.3, 0.17, { tall: 1.08 }); S.ball([0.12, 0.13, 0.05], LID, { M: stick(F, [-0.29, 1.3, -5], [0, 0, 1], -0.09) }, 14, 8); // the left eye still waits for its wish
        line(S, F, Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [sin(a) * 0.66, 1.16 + cos(a) * 0.52, -2.85]; }), 0.045, HORN, 44);
        for (const s of BOTH) { line(S, F, [[s * 0.07, 1.5, -2.95], [s * 0.25, 1.64, -2.85], [s * 0.52, 1.56, -2.7]], (t) => 0.05 + 0.035 * sin(t * PI), NOSE, 10); line(S, F, [[s * 0.05, 1.0, -3.05], [s * 0.3, 0.96, -2.95], [s * 0.5, 1.1, -2.75], [s * 0.4, 1.16, -2.85]], (t) => 0.045 * (1.2 - t), NOSE, 12);
          const curl = (y0, z0, r, d) => Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = -0.6 + t * 4.6, q = r * (1 - t * 0.72); return [s * 0.95, y0 + sin(a) * q, z0 + d * cos(a) * q]; }); line(S, F, curl(1.3, -1.95, 0.3, 1), (t) => 0.05 * (1.1 - t * 0.6), HORN, 18); line(S, F, curl(1.35, 1.5, 0.34, -1), (t) => 0.05 * (1.1 - t * 0.6), HORN, 18); }
        line(S, F, [[-0.2, 0.86, -3.0], [0, 0.82, -3.05], [0.2, 0.86, -3.0]], 0.03, NOSE, 8);
        // a wish rope over the nose, tied at the top
        for (const j of [0, 1]) S.tube(Array.from({ length: 41 }, (_, i) => { const a = (i / 40 - 0.5) * 3.5, u = 0.06 * cos(a * 14 + j * PI), v = 0.06 * sin(a * 14 + j * PI); return [sin(a) * (1.02 + u), 1.14 + cos(a) * (0.88 + u), -1.62 + v]; }), 0.07, j ? LACE : MAIN, {}, 7, 40);
        S.ball([0.17, 0.14, 0.14], LACE, { p: [0, 2.06, -1.62] }, 12, 8); for (const s of BOTH) S.petal(0.55, 0.26, 0.1, [LACE, MAIN, (x, y) => y - 0.38], { p: [s * 0.08, 2.08, -1.62], r: [0.1, 0, -s * 0.75], tip: 0.35, curl: 0.2 }, 9, 7);
        arch(S, MAIN, FRONT, -1.0, 1.35, 0.76, { crown: 0.17, ridge: 0 }); arch(S, MAIN, REAR, -1.35, 1.35, 0.96, { crown: 0.2, ridge: 0 }); kit(S, 'daruma', F);
        // tail: two gold tassels on a knot
        const T = new Shape(k); T.tube([[0, 1.5, 2.55], [0, 1.72, 2.95], [0, 1.62, 3.3]], 0.07, MARK, {}, 8, 8).ball([0.19, 0.17, 0.17], MARK, { p: [0, 1.6, 3.34] }, 12, 8); for (const s of BOTH) T.petal(0.42, 0.24, 0.1, MARK, { p: [0, 1.6, 3.34], r: [0.1, 0, -s * 1.2], tip: 0.5, root: 0.6 }, 8, 6).tube([[s * 0.05, 1.55, 3.36], [s * 0.15, 1.4, 3.44], [s * 0.19, 1.28, 3.46]], 0.04, MARK, {}, 6, 5).lathe(outline([[0.04, -0.62], [0.17, -0.6, 0.03], [0.1, -0.08, 0.04], [0.03, 0]], 0.03, 3, false), [PLUME, MAIN, (x, y) => abs(y + 0.1) - 0.045 > 0 ? -0.05 : 0.02], { p: [s * 0.2, 1.3, 3.46], r: [0.12, 0, s * 0.12] }, 12); X.tail = T;
      },
      want: (r) => (r.act || 0) > 0,
      // a gold ring that throws back what hits it
      skill: () => { const S = new Shape(1); for (const j of [0, 1, 2]) S.tube(Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * TAU, u = 0.13 * cos(a * 16 + j * 2.094), v = 0.13 * sin(a * 16 + j * 2.094); return [sin(a) * (2.35 + u), v, cos(a) * (3.55 + u)]; }), 0.13, j === 1 ? MAIN : HORN, {}, 8, 72); return [{ g: S.build(), p: [0, 0.85, 0.1], s: 0 }]; },
      // rolls up: tips right over to one side and gets back up, then rocks; PAY is a whole forward roll. (The tassels bend by themselves.)
      flow(m, t, o, r) {
        const L = m.tilt, on = (r.act || 0) > 0; m.sway = (m.sway || 0) + ((on ? 1 : 0) - (m.sway || 0)) * 0.12;
        const c = m.cast, z = m.sway * (sin(t * 7) * 0.12 + (c < 2 ? sin(c * 8) * 0.62 * Math.exp(-c * 2.2) : 0)); L.rotation.z += z; L.position.y += abs(sin(z)) * 1.4;
        L.position.z = 0;
        if (m.paid < 0.62) { const k = m.paid / 0.62, a = -(k * k * (3 - 2 * k)) * PI * 2, H = 1.8; L.rotation.x += a; L.position.y += H * (1 - cos(a)) + sin(k * PI) * 2.2; L.position.z = -H * sin(a); }
      },
    },
    kappa: {
      look: { [MAIN]: lac(0x4fa436, { r: 0.3 }), [SEC]: { c: 0xf2ecae, r: 0.4, k: 0.7 }, [FUR]: { c: 0x5fae3c, r: 0.34, k: 0.8 }, [FUR2]: { c: 0xf2ecae, r: 0.42, k: 0.6, pat: PAT.bands, f: 3.2 }, [FUR3]: { c: 0x8a5e2c, r: 0.36, k: 0.9 }, [HUB]: lac(0x1f6f96), [HELM]: lac(0x1a4668), [SILK]: { c: 0xf09a2a }, [SILK2]: { c: 0xc87418 }, [HORN]: { c: 0xffb52e, r: 0.34, k: 0.8 }, [LID]: { c: 0x4a9a34, r: 0.4, k: 0.6 }, [EYE]: { c: 0x8a5a10 }, [NOSE]: { c: 0x2f7a34, r: 0.35, k: 0.9 }, [PLUME]: { c: 0x1f4a34, r: 0.55, k: 0.3, pat: PAT.fur, f: 6, sheen: 0.8 }, [MARK]: { c: 0x46b4e8, r: 0.05, k: 1 }, [ROBE]: { c: 0xfffaf0, r: 0.18, k: 1 }, [LACE]: { c: 0xd8f0a0, r: 0.4, k: 0.8 } },
      paint: [[FUR, MAIN], [HUB, FUR3]],
      crest(S, f) { for (let i = 0; i < 5; i++) S.petal(0.62, 0.44, 0.1, SEC, f({ p: [0, 0, 0.07], r: [0, 0, (i / 5) * TAU] }), 7, 5); S.ball(0.2, HORN, f({ p: [0, 0, 0.12], s: [1, 1, 0.6] }), 9, 6); },
      cart(F, S, X, k) {
        hull(F, FUR, { low: FUR2 }); F.ell(FUR, [0, 1.16, -2.2], [0.82, 0.56, 0.86], { k: 0.2 }).ell(HORN, [0, 1.04, -3.0], [0.46, 0.2, 0.52], { k: 0.06 }).ell(HORN, [0, 0.88, -2.94], [0.41, 0.15, 0.46], { k: 0.03 }); F.both((s) => F.ell(FUR, [s * 0.42, 1.55, -2.42], [0.3, 0.28, 0.28], { k: 0.12 }).ell(NOSE, [s * 0.12, 1.2, -3.3], [0.045, 0.05, 0.07], { paint: 1 })); S.field(F, 0.075, 8000, uvBody); eyes(S, F, 0.42, 1.6, 0.21, { tall: 1.1, in: -0.12 });
        // dish of water on the prow, wet hair around it
        const D = place({ p: [0, 1.5, -1.92], r: [-0.04, 0, 0] }); S.lathe(outline([[0.12, 0.1], [0.36, 0.12, 0.03], [0.56, 0.27, 0.04], [0.54, 0.33, 0.03], [0.47, 0.29, 0.02], [0.42, 0.25]], 0.03, 2, false), [ROBE, HUB, (x, y, z) => 0.018 - abs(hypot(x, z) - 0.47)], { M: D }, 30).lathe(outline([[0.475, 0.285], [0.001, 0.29]], 0.01, 1, false), MARK, { M: D }, 26);
        for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU; S.petal(0.5 + (i % 2) * 0.06, 0.27, 0.08, PLUME, { M: D.clone().multiply(place({ r: [0, a, 0] })).multiply(place({ p: [0, 0.16, 0.36], r: [1.9, 0, 0] })), curl: 0.3, tip: 0.8, root: 0.5 }, 7, 6); }
        // the shell: a boat of plates, upside down over the back
        const at = (a, v, o = 0) => { const t = v * 1.62, q = (1 + o) * sin(t); return [cos(a) * q * 1.16, 1.12 + 0.98 * cos(t) * (1 + o), 1.62 + sin(a) * q * 1.5]; }, W0 = 0.42; S.surf(36, 14, (u, v) => { const a = u * TAU, near = (n, off) => { const w = (((u * n + off) % 1) + 1) % 1; return min(w, 1 - w); }, bulge = v < W0 ? 0.03 * (1 - (v / W0) ** 2) : 0.035 * sin(min(1, (v - W0) / (0.94 - W0)) * PI) * min(1, near(8, 0) * 5); return [...at(a, v, bulge), u * 5, v * 2.4]; }, FUR3, {});
        const rib = (f, n, r0) => S.tube(Array.from({ length: n + 1 }, (_, i) => f(i / n)), r0, SEC, { flat: 0.7 }, 6, n); rib((t) => at(t * TAU, W0 + 0.025 * cos(t * TAU * 8), 0.004), 40, 0.04); for (let i = 0; i < 8; i++) rib((t) => at((i / 8) * TAU, W0 + 0.02 + t * (0.97 - W0), 0.0), 7, 0.036);
        S.tube(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [cos(a) * 1.18, 1.1, 1.62 + sin(a) * 1.53]; }), 0.085, SEC, { flat: 0.8 }, 8, 40);
        // a cucumber for a spoiler
        const P = [[-1.32, 2.52, 2.75], [-0.6, 2.66, 2.92], [0.6, 2.66, 2.92], [1.32, 2.52, 2.75]]; S.tube(P, (t) => 0.215 * (1 - abs(t * 2 - 1) ** 7 * 0.5) * (1 + 0.03 * sin(t * 60)), MAIN, { ua: 1 }, 14, 26); const c = curve(P); for (let i = 0; i < 26; i++) { const t = 0.06 + (i / 25) * 0.88, a = i * 2.4, q = c(t); S.ball(0.035, LACE, { p: [q.x, q.y + cos(a) * 0.205, q.z + sin(a) * 0.205] }, 6, 4); }
        for (const s of BOTH) { S.ball([0.05, 0.15, 0.15], LACE, { p: [s * 1.33, 2.515, 2.745] }, 9, 7); S.tube([[s * 0.55, 1.75, 2.45], [s * 0.62, 2.2, 2.66], [s * 0.62, 2.5, 2.86]], 0.07, TRIM, {}, 8, 6).tube([[s * 0.48, 2.5, 2.7], [s * 0.62, 2.46, 2.9], [s * 0.76, 2.5, 3.08]], 0.06, TRIM, {}, 7, 6); }
        S.petal(0.4, 0.2, 0.07, HORN, { p: [-1.36, 2.55, 2.74], r: [0, 0, 1.2], tip: 0.7 }, 7, 5);
        // lily pads over the wheels
        for (const w of [[FRONT, -1.0, 1.35, 0.78], [REAR, -1.35, 1.35, 0.98]]) arch(S, [MAIN, LACE], ...w, { crown: 0.08, ridge: 0.07 }); kit(S, 'kappa', F);
        for (const s of BOTH) { const W = new Shape(k); for (let i = 0; i < 4; i++) W.petal(1.0 - abs(i - 1.5) * 0.1, 0.42, 0.1, [FUR, HORN, (x, y) => y - 0.86], { M: place({ p: [0, 0, 0], r: [0, s * (0.35 + i * 0.3), 0] }).multiply(place({ r: [PI / 2 + 0.2, 0, 0] })), tip: 0.35, curl: 0.1 }, 8, 7); X[s < 0 ? 'left' : 'right'] = { s: W, p: [s * 0.62, 0.95, -0.95] }; } // paddling feet
        const T = new Shape(k), G = new Field(); G.chain(FUR, [[0, 0.95, 2.6], [0, 0.95, 3.1], [0, 1.2, 3.5]], (t) => 0.3 - t * 0.24, 6, { k: 0.05 }); T.field(G, 0.07, 420, uvBody); X.tail = T;
      },
      // a cucumber too good to refuse
      want: (r) => (r.act || 0) > 0,
      skill: () => { const S = new Shape(1), P = [[-1.05, 0.08, 0], [-0.35, -0.1, 0], [0.42, -0.08, 0], [1.12, 0.14, 0]], c = curve(P); S.tube(P, (t) => 0.29 * (1 - abs(t * 2 - 1) ** 6 * 0.55) * (1 + 0.03 * sin(t * 55)), MAIN, {}, 16, 30); for (let i = 0; i < 34; i++) { const t = 0.05 + (i / 33) * 0.9, a = i * 2.4, q = c(t); S.ball(0.045, LACE, { p: [q.x, q.y + cos(a) * 0.28, sin(a) * 0.28] }, 6, 4); } S.petal(0.62, 0.3, 0.1, HORN, { p: [-1.02, 0.1, 0], r: [0, 0, 1.0], tip: 0.7, curl: 0.2 }, 8, 7).tube([[0.03, -0.41, 0], [0.03, -0.09, 0.31], [0.03, 0.22, 0], [0.03, -0.09, -0.31], [0.03, -0.41, 0]], 0.05, SILK, {}, 7, 20); for (const s of BOTH) S.petal(0.36, 0.26, 0.1, SILK, { p: [0.03, 0.22, 0], r: [0, 0, -s * 0.9], tip: 0.6, root: 0.6 }, 8, 6); return [{ g: S.build(), p: [0, 2.35, -3.9], s: 0 }]; },
      // the boat bows with its master (nose down, shell up) while the offer stands, and paddles hard; DEAL: it rears up, pleased
      flow(m, t, o, r) {
        const on = (r.act || 0) > 0, L = m.tilt, up = m.paid < 0.7 ? sin((m.paid / 0.7) * PI) : 0; m.bow = (m.bow || 0) + ((on ? 1 : 0) - (m.bow || 0)) * 0.1;
        const b = m.bow * (m.cast < 1.2 ? min(1, max(0, (m.cast - 0.2) * 4)) : 0.55 + sin(t * 4) * 0.15);
        L.rotation.x += up * 0.2 - b * 0.16; L.position.y += b * 0.45 + up * 0.9;
        const f = m.flaps, a = sin(m.ph * 0.9 + m.bow * m.cast * 9) * (0.1 + o * 0.35 + m.bow * 0.35 + up * 0.3); f[0].rotation.set(0, a - m.steer * 0.2, -0.12 - o * 0.3 - up * 0.8); f[1].rotation.set(0, a - m.steer * 0.2, 0.12 + o * 0.3 + up * 0.8);
        if (m.shapes?.[0].visible) m.shapes[0].rotation.set(0, sin(t * 2.2) * 0.5, sin(t * 3.1) * 0.14);
      },
    },
    tengu: {
      look: { [MAIN]: lac(0x1a1922, { r: 0.22 }), [SEC]: lac(0xd8241a), [FUR]: { c: 0x22212f, r: 0.6, k: 0.35, pat: PAT.feather, f: 3.4, sheen: 1 }, [FUR2]: { c: 0x46508a, r: 0.5, k: 0.4, pat: PAT.feather, f: 3.4, sheen: 1 }, [FUR3]: { c: 0xd92a1c, r: 0.34, k: 0.8 }, [HUB]: lac(0xd8241a), [HELM]: { c: 0xb9824a, r: 0.6, k: 0.25, pat: PAT.brushed, f: 0.5 }, [SILK]: { c: 0xd8241a }, [SILK2]: { c: 0xa81812 }, [HORN]: { c: 0xfff6ea, r: 0.8, pat: PAT.fur, f: 9, sheen: 1 }, [LID]: { c: 0xc4241a, r: 0.4, k: 0.6 }, [EYE]: { c: 0xe0a010 }, [PLUME]: { c: 0xd8241a, r: 0.75, pat: PAT.cloth, f: 6, sheen: 0.8 }, [MARK]: fur(0xff9a1c, { f: 9, sheen: 1 }), [SEAT]: { c: 0x5a1a1c, r: 0.6, k: 0.1, pat: PAT.cloth, f: 5, sheen: 0.5 } },
      paint: [[MAIN], [HUB, SEC]],
      crest(S, f) { S.tube([[0, -0.75, 0.07], [0, -0.1, 0.09]], 0.07, TRIM, f({}), 7, 3); for (let i = 0; i < 7; i++) S.petal(0.78 - abs(i - 3) * 0.05, 0.27, 0.09, SEC, f({ p: [0, -0.18, 0.07 + (i % 2) * 0.03], r: [0, 0, (i - 3) * 0.42] }), 6, 5); },
      cart(F, S, X, k) {
        // a sandal: a thick sole that rises at the toe, two teeth below
        F.sym = true; F.chain(MAIN, [[0, 1.28, -3.35], [0, 1.02, -2.4], [0, 0.98, -0.6], [0, 1.06, 1.2], [0, 1.12, 2.7]], (t) => 0.86 - 0.04 * cos(t * TAU), 12, { M: undefined, k: 0.1, kk: 0.1, flat: 0.34, roll: 0 });
        F.box(MAIN, [0, 0.62, -1.15], [0.5, 0.34, 0.24], 0.1, { k: 0.08 }).box(MAIN, [0, 0.62, 0.95], [0.5, 0.34, 0.24], 0.1, { k: 0.08 }).ell(MAIN, [0, 1.3, 1.15], [0.74, 0.62, 0.9], { k: 0.22 }).box(MAIN, [0, 1.68, 1.12], [0.56, 0.52, 0.16], 0.16, { r: [-0.2, 0, 0], k: 0.25 }).ell(MAIN, [0, 1.2, -1.15], [0.62, 0.34, 0.62], { k: 0.25 }).ell(SEAT, [0, 1.95, 0.05], [0.64, 0.98, 1.0], { k: 0.1, cut: 1 }); F.paint(SEAT, (x, y, z) => hypot(x / 0.68, (y - 1.95) / 1.03, (z - 0.05) / 1.05) * 0.7 - 0.7);
        F.both((s) => F.cone(DARK, [s * 0.4, 0.66, FRONT.z], [s * 1.12, 0.64, FRONT.z], 0.13, 0.1, { k: 0.08 }).cone(DARK, [s * 0.4, 0.88, REAR.z], [s * 1.12, 0.88, REAR.z], 0.2, 0.15, { k: 0.08 })); F.paint(HELM, (x, y, z, n) => max(y - (0.96 + max(0, -z - 2.2) * 0.26 + max(0, z) * 0.03), 0.62 - y, abs(n[1]) - 0.75)); // bare wood along the side
        // the mask at the toe, with the nose of its master
        const Q = new Field(true); Q.ell(FUR3, [0, 1.72, -3.12], [0.5, 0.52, 0.34]).ell(FUR3, [0, 1.42, -3.2], [0.34, 0.24, 0.26], { k: 0.12 }).both((s) => Q.ell(FUR3, [s * 0.24, 1.62, -3.36], [0.19, 0.14, 0.13], { k: 0.08 }).cone(FUR3, [s * 0.42, 1.74, -3.05], [s * 0.78, 1.98, -2.9], 0.14, 0.02, { k: 0.06, flat: 0.5 })); Q.chain(FUR3, [[0, 1.72, -3.42], [0, 1.8, -3.85], [0, 1.98, -4.3]], (t) => 0.16 - t * 0.045, 7, { k: 0.08, kk: 0.05 }); S.field(F, 0.075, 6200, uvBody); S.field(Q, 0.06, 1500, uvBody); eyes(S, Q, 0.22, 1.84, 0.13, { roll: 0.2 });
        for (const s of BOTH) { for (let i = 0; i < 3; i++) S.petal(0.36 - i * 0.03, 0.15, 0.1, HORN, { p: [s * (0.09 + i * 0.1), 2.0 + i * 0.02, -3.42 + i * 0.06], r: [0.1, -s * 0.4, -s * (0.8 + i * 0.16)], tip: 0.9, curl: 0.2 }, 7, 5); S.petal(0.4, 0.13, 0.08, HORN, { p: [s * 0.08, 1.47, -3.46], r: [-0.1, 0, -s * 1.9], tip: 0.9 }, 7, 5);
          // red thongs from the toe over the instep to the sides
          S.tube([[0, 1.3, -2.62], [s * 0.05, 1.72, -2.35], [s * 0.42, 1.72, -1.6], [s * 0.74, 1.2, -0.95]], (t) => 0.13 + 0.05 * sin(t * PI), PLUME, { flat: 0.75 }, 10, 18); S.ball(0.16, MARK, { p: [s * 0.78, 1.36, -1.02] }, 12, 8); }
        S.tube([[0, 1.1, -2.62], [0, 1.6, -2.42]], 0.12, PLUME, {}, 9, 4).lathe(outline([[0.13, 0], [0.18, 0.02, 0.02], [0.18, 0.12, 0.02], [0.13, 0.14]], 0.02, 2, false), TRIM, { p: [0, 1.36, -2.52], r: [0.38, 0, 0] }, 16);
        arch(S, MAIN, FRONT, -1.0, 1.35, 0.72); arch(S, [MAIN, SEC], REAR, -1.3, 1.35, 0.94, { rise: (v) => 0.14 * v * v, line: (x, v) => (v - 0.84) * 1.6 }); kit(S, 'tengu', F);
        // wings: black on indigo, with a red arm
        const wing = (s) => { const W = new Shape(k), G = new Field(); G.chain(FUR, [[0, 0, -0.7], [s * 0.5, 0.26, -0.5], [s * 0.86, 0.26, 0.1]], (t) => 0.24 - t * 0.1, 6, { k: 0.05 }); G.paint(SEC, (x, y, z) => max(z + 0.42 + abs(x) * 0.2, -z - 0.62)); W.field(G, 0.07, 420, (x, y, z) => [x, z]); const row = (n, l, w, y, m, z0) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); feather(W, m(i, l), [s * (0.05 + t * 0.8), y + 0.14 * sin(t * PI) - i * 0.014, z0 + t * 0.5], s * (0.04 + t * 1.3), PI / 2 + 0.1, l * (1.05 - 0.3 * abs(t - 0.6)), w); } };
          row(8, 1.95, 0.42, 0, (i, l) => [FUR, FUR2, (x, y) => y - l * 0.74], -0.45); row(7, 1.15, 0.38, 0.1, () => FUR2, -0.5); row(6, 0.62, 0.34, 0.18, () => FUR, -0.54); return W; };
        X.left = { s: wing(-1), p: [-0.55, 2.14, 1.05] }; X.right = { s: wing(1), p: [0.55, 2.14, 1.05] };
        // tail: the big fan, handle down
        const T = new Shape(k), G0 = [0, 1.5, 3.05]; T.tube([[0, 1.1, 2.55], [0, 1.35, 2.9], G0], 0.08, HELM, {}, 8, 6).ball([0.15, 0.13, 0.1], TRIM, { p: G0 }, 10, 7); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.33; T.petal(1.35 - abs(i - 4) * 0.05, 0.42, 0.09, [FUR, SEC, (x, y) => y - 1.0], { M: place({ p: [0, 1.5, 3.05 + (i % 2) * 0.05] }).multiply(place({ r: [0.08, 0, a] })), tip: 0.45, root: 0.7, curl: 0.12 }, 8, 7).petal(0.62, 0.3, 0.09, HORN, { M: place({ p: [0, 1.5, 3.11 + (i % 2) * 0.05] }).multiply(place({ r: [0.08, 0, a] })), tip: 0.6, root: 0.6, curl: 0.12 }, 6, 5); } X.tail = T;
      },
      want: (r, m) => (r.act || 0) > 0 || m.paid < 0.65,
      // the fan that moves everybody but its owner
      skill: () => { const S = new Shape(1); S.tube([[0, -1.5, 0], [0, 0, 0]], (t) => 0.13 + 0.03 * sin(t * 9), HELM, {}, 9, 8).ball([0.3, 0.26, 0.2], TRIM, { p: [0, 0, 0] }, 14, 9).ball(0.2, MARK, { p: [0, -1.55, 0] }, 12, 8); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; S.petal(2.1 - abs(i - 4) * 0.08, 0.7, 0.12, [FUR, SEC, (x, y) => y - 1.6], { p: [0, 0, (i % 2) * 0.09], r: [0, 0, a], tip: 0.45, root: 0.7, curl: 0.08 }, 9, 8).petal(1.0, 0.47, 0.12, HORN, { p: [0, 0, 0.1 + (i % 2) * 0.08], r: [0, 0, a], tip: 0.6, root: 0.6, curl: 0.08 }, 8, 6); } return [{ g: S.build(), p: [2.05, 2.5, -0.9], s: 1 }]; },
      // Big Fan: wings spread wide and the tail fan bristles; FAN: the great fan sweeps across the road and both wings beat once, hard
      flow(m, t, o, r, dt) {
        const on = (r.act || 0) > 0, sw = m.paid < 0.65 ? m.paid / 0.65 : 1; m.spread = (m.spread || 0) + ((on ? 1 : 0) - (m.spread || 0)) * 0.1;
        const beat = sw < 1 ? sin(min(1, sw * 1.8) * PI) : 0, f = m.flaps, a = 0.1 + o * 0.42 + m.spread * (0.3 + sin(t * 9) * 0.12) + beat * 0.8 + sin(m.ph * (0.7 + o)) * (0.04 + o * 0.16), c = r.steer * 0.1, open = o + m.spread * 0.6;
        f[0].rotation.set(0, open * -0.35, -a + c); f[1].rotation.set(0, open * 0.35, a + c); f[0].scale.setScalar(1 + m.spread * 0.14); f[1].scale.setScalar(1 + m.spread * 0.14);
        if (m.tail) m.tail.scale.set(1 + m.spread * 0.2 + beat * 0.15, 1 + m.spread * 0.06, 1);
        m.tilt.position.y += m.spread * 0.25 + beat * 0.7; m.tilt.rotation.x += beat * 0.12; m.tilt.rotation.y += sw < 1 ? sin(sw * PI * 2) * 0.22 * (1 - sw) : 0;
        const fan = m.shapes?.[0]; if (!fan?.visible) return; if (sw < 1) { const k = min(1, sw / 0.3), e = k * k * (3 - 2 * k); fan.rotation.set(-0.3 - e * 0.5, -e * 0.4, -0.35 - sin(min(1, sw * 5) * PI) * 0.45 + e * 2.3); fan.scale.multiplyScalar(1 + beat * 0.3); } else fan.rotation.set(-0.3 + sin(t * 3) * 0.12, -(r.steer || 0) * 0.6, -0.35 + sin(t * 2.3) * 0.16);
      },
    },
  };
};
