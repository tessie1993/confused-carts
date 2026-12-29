// Three earned carts: Tama's gold coin, Mimi's rice mortar, Kasa's umbrella boat. What an entry holds: see KIT in beasts.js.
import { Field, PAT, Shape, curve, outline, place } from './shape.js';

const PI = Math.PI, TAU = PI * 2, { sin, cos, abs, max, min, hypot, atan2, sign } = Math;

export default (K) => {
  const { TRIM, MAIN, SEC, DARK, SEAT, FUR, FUR2, FUR3, EYE, PIPE, LACE, NOSE, SILK, SILK2, HORN, HORN2, ROBE, MARK, HELM, PLUME, LID, HUB, BOTH, EXH, FRONT, REAR, SEATP, lac, fur, arch, hull, kit, uvBody } = K;
  const on = (M, o) => ({ M: M.clone().multiply(place(o)) }), box = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]];
  // a coin of radius 1, axis z, facing +z: raised rim, square hole with a frame, four strokes
  const coin = (S, M, m = MAIN, back = 1) => {
    const L = on(M, { r: [PI / 2, 0, 0] }); S.lathe(outline([[0.001, -0.1], [0.8, -0.1], [0.84, -0.15, 0.03], [1.0, -0.15, 0.06], [1.0, 0.15, 0.06], [0.84, 0.15, 0.03], [0.8, 0.1], [0.001, 0.1]], 0.03, 2, false), [m, TRIM, (x, y, z) => hypot(x, z) - 0.83], L, 40);
    for (const s of back ? BOTH : [1]) { S.plate(box(0.3, 0.3), 0.08, TRIM, { ...on(M, { p: [0, 0, s * 0.11] }), bevel: 0.025 }).plate(box(0.2, 0.2), 0.03, DARK, { ...on(M, { p: [0, 0, s * 0.145] }), bevel: 0.01 }); for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, q = on(M, { p: [0, 0, s * 0.115], r: [0, 0, a] }).M; S.tube([[-0.15, 0.58, 0], [0.15, 0.58, 0]], 0.035, MARK, { M: q }, 6, 2).tube([[0, 0.7, 0], [0, 0.44, 0]], 0.032, MARK, { M: q }, 6, 2); } }
  };
  // a coil spring from y 0 to y h
  const spring = (S, M, r, h, turns, d, m) => S.tube(Array.from({ length: turns * 8 + 1 }, (_, i) => { const t = i / (turns * 8), a = t * turns * TAU; return [cos(a) * r, t * h, sin(a) * r]; }), d, m, { M, ends: false }, 6, turns * 10);

  return {
    /* ---------- a gold coin that has rolled a long way ---------- */
    cat: {
      paint: [[FUR], [SEC, HUB]],
      look: { [MAIN]: { c: 0xffbf34, r: 0.3, m: 0.75, k: 0.6 }, [TRIM]: { c: 0xffc94a, r: 0.22, m: 1, k: 0.4 }, [SEC]: lac(0xdc2a1e), [FUR]: { c: 0xffc02e, r: 0.34, m: 0.35, k: 0.9 }, [FUR2]: fur(0xfffaf0, { sheen: 0.5 }), [FUR3]: fur(0xf08a24), [HUB]: lac(0xdc2a1e), [HELM]: lac(0xdc2a1e), [SILK]: { c: 0xff3a24 }, [SILK2]: { c: 0xc81f16 }, [HORN]: { c: 0xff8f9e, r: 0.4, k: 0.7 }, [LID]: fur(0xfffaf0), [EYE]: { c: 0x3f8f2c }, [MARK]: lac(0xb0201a), [PLUME]: { c: 0xdc2a1e, r: 0.8, pat: PAT.cloth, f: 9, sheen: 0.8 } },
      crest: (S, f) => { for (const [x, y, r] of [[0, -0.22, 0.36], [-0.42, 0.18, 0.17], [-0.15, 0.42, 0.17], [0.15, 0.42, 0.17], [0.42, 0.18, 0.17]]) S.ball([r, r * 0.9, 0.1], MARK, f({ p: [x, y, 0.07] }), 10, 6); },
      cart(F, S, X, k) {
        hull(F, FUR, { low: SEC, w: 1.0 }); F.ell(FUR, [0, 1.12, 1.35], [0.98, 0.62, 1.4], { k: 0.2 }).ell(FUR, [0, 1.0, -2.1], [0.72, 0.5, 0.95], { k: 0.25 }); S.field(F, 0.075, 6400, uvBody);
        // the big coin on the nose, leaning back, and the collar with the bell under it
        coin(S, place({ p: [0, 1.42, -2.84], r: [-0.58, PI, 0], s: [0.92, 0.92, 0.75] }), MAIN, 0);
        const Bl = new Shape(k), B = place({ p: [0, -0.23, 0], s: 0.23 }); X.left = { s: Bl, p: [0, 0.85, -3.42] }; Bl.ball(1, TRIM, { M: B }, 18, 12).lathe(outline([[0.94, -0.1], [1.12, -0.1], [1.12, 0.1], [0.94, 0.1]], 0.05, 1), TRIM, { M: B }, 20).ball([0.16, 0.2, 0.12], NOSE, on(B, { p: [0, -0.15, -0.95] }), 8, 6).ball([0.08, 0.4, 0.1], NOSE, on(B, { p: [0, -0.5, -0.83], r: [-0.5, 0, 0] }), 8, 6);
        S.tube([[-0.82, 0.78, -2.3], [-0.62, 0.7, -2.98], [0, 0.66, -3.28], [0.62, 0.7, -2.98], [0.82, 0.78, -2.3]], 0.09, SEC, { flat: 0.75 }, 9, 18);
        arch(S, [SEC, TRIM], FRONT, -1.05, 1.35, 0.74, { ridge: 0.02 }); arch(S, [SEC, TRIM], REAR, -1.3, 1.35, 0.95, { ridge: 0.02 }); kit(S, 'cat', F);
        coin(S, place({ p: [0, 1.36, 2.62], r: [-0.28, 0, 0], s: [0.55, 0.55, 0.6] }), MAIN, 0); // the spare
        // tassels of the cushion she is sure she deserves
        for (const s of BOTH) { S.tube([[s * 0.62, 1.7, 1.5], [s * 0.98, 1.45, 1.75], [s * 0.9, 1.2, 2.2]], 0.05, SEC, {}, 7, 8); const M = place({ p: [s * 0.9, 1.16, 2.24], r: [0.3, 0, 0] }); S.ball(0.085, TRIM, { M }, 9, 7).lathe(outline([[0.02, 0], [0.075, -0.03], [0.12, -0.36], [0.02, -0.38]], 0.02, 1, false).reverse().map(([x, y, a, b]) => [x, y, -a, -b]), PLUME, { M }, 12); }
        // the paw that waves: arm, red cuff with a small bell, four beans
        const W = new Shape(k), G = new Field(true); G.chain(FUR2, [[0, 0, 0], [0, 0.55, 0.06], [0, 1.0, 0.0], [0, 1.3, -0.14]], (t) => 0.2 + 0.05 * t, 6, { k: 0.05 }).ell(FUR2, [0, 1.42, -0.2], [0.32, 0.29, 0.27], { k: 0.12 }); G.both((s) => G.ell(FUR2, [s * 0.1, 1.58, -0.38], [0.11, 0.13, 0.11], { k: 0.05 }).ell(FUR2, [s * 0.26, 1.48, -0.35], [0.1, 0.13, 0.11], { k: 0.05 })); G.paint(FUR3, (x, y, z) => hypot(x - 0.2, y - 0.62, z - 0.14) - 0.2);
        W.field(G, 0.07, 1100, (x, y, z) => [atan2(x, z) * 0.3, y]).ball([0.13, 0.1, 0.05], HORN, { p: [0, 1.36, -0.455], r: [0.1, 0, 0] }, 10, 7); for (const x of [-0.24, -0.09, 0.09, 0.24]) W.ball([0.05, 0.06, 0.04], HORN, { p: [x, 1.55 - abs(x) * 0.35, -0.475 + abs(x) * 0.12] }, 7, 5);
        W.lathe(outline([[0.2, 0.72], [0.29, 0.72, 0.03], [0.29, 0.92, 0.03], [0.2, 0.92]], 0.03, 2, false), SEC, { p: [0, 0, 0.02] }, 20).ball(0.085, TRIM, { p: [0, 0.8, -0.28] }, 10, 8).ball(0.26, TRIM, {}, 14, 10); X.right = { s: W, p: [0.96, 1.72, 1.85] };
      },
      // Come Here: a fishing rod with her bell on the line whips forward over the side; HERE: she hauls it in hard
      want: (r, m) => (r.act || 0) > 0 || m.paid < 0.8,
      skill: () => {
        const R = new Shape(1), L = new Shape(1), P = [[0, 0, 0], [0, 1.7, 0.06], [0, 3.1, -0.3], [0, 4, -1.2]]; R.tube(P, (t) => 0.11 - 0.07 * t, HORN, {}, 8, 18); for (const t of [0.2, 0.45, 0.68]) { const q = curve(P)(t).toArray(); R.ball([0.13 - t * 0.07, 0.05, 0.13 - t * 0.07], SEC, { p: q }, 10, 6); } R.ball(0.17, TRIM, {}, 12, 8);
        L.tube([[0, 0, 0], [0, -1.5, 0]], 0.022, FUR2, {}, 5, 2).ball(0.34, TRIM, { p: [0, -1.82, 0] }, 16, 12).lathe(outline([[0.3, -0.035], [0.37, -0.035], [0.37, 0.035], [0.3, 0.035]], 0.015, 1), SEC, { p: [0, -1.82, 0] }, 20).ball([0.05, 0.11, 0.04], DARK, { p: [0, -2.08, 0.25] }, 8, 6).ball([0.05, 0.11, 0.04], DARK, { p: [0, -2.08, -0.25] }, 8, 6);
        return [{ g: R.build(), p: [-1.0, 1.55, 1.55], s: -1 }, { g: L.build(), p: [-1.6, 5, 0.3], s: 0 }];
      },
      flow(m, t, o, r, dt) {
        const [bell, f] = m.flaps, on = (r.act || 0) > 0, haul = m.paid < 0.8 ? max(0, 1 - m.paid / 0.8) : 0; m.luck = (m.luck || 0) + ((on ? 1 : 0) - (m.luck || 0)) * 0.12;
        m.paw = (m.paw || 0) + dt * (2.6 + min(1, (r.v || 0) / 60) * 2.4 + o * 5 + m.luck * 6); f.rotation.set(-0.12 - (0.42 + m.luck * 0.45) * (0.5 + 0.5 * sin(m.paw)) ** 1.5, -m.steer * 0.3, -0.16); f.scale.setScalar(1 + o * 0.15 + m.luck * 0.22 + haul * 0.2);
        bell.rotation.set(sin(t * 7.3) * (0.08 + m.luck * 0.5), 0, m.side * 0.3 + sin(t * 11) * (m.luck + haul) * 0.55); bell.scale.setScalar(1 + (m.luck + haul) * 0.35);
        const [rod, line] = m.shapes || []; if (!rod?.visible) return; const c = min(1, m.cast / 0.45), cast = 1.3 - 1.75 * c * c * (3 - 2 * c) + (c === 1 ? sin(t * 3.2) * 0.06 : 0);
        rod.rotation.set(haul ? cast + min(1, m.paid / 0.12) * (1.25 * haul + 0.2) : cast, 0.25, 0.34); line.position.set(0, 4, -1.2).applyEuler(rod.rotation).multiplyScalar(rod.scale.x).add(rod.position); line.rotation.set(sin(t * 4.2) * 0.12 - haul * 0.7, 0, m.side * 0.45 + sin(t * 5.1) * 0.1);
      },
    },
    /* ---------- a mortar on springs ---------- */
    rabbit: {
      paint: [[MAIN, FUR3], [SEC, HUB]],
      look: { [MAIN]: lac(0x8c98ee), [SEC]: lac(0xff8fab), [DARK]: { c: 0x2b2d63, r: 0.42, k: 0.55 }, [FUR]: { c: 0xc98a4c, r: 0.55, k: 0.3, pat: PAT.brushed, f: 0.8 }, [FUR2]: { c: 0xfffdf8, r: 0.6, k: 0.15, sheen: 0.6 }, [FUR3]: lac(0x6a76d8), [HUB]: lac(0xff8fab), [HELM]: lac(0x2b2d63), [SILK]: { c: 0xff8fab }, [SILK2]: { c: 0xe8627f }, [HORN]: { c: 0xff9ab0, r: 0.6, sheen: 0.5 }, [LID]: { c: 0xfffdf8, r: 0.6 }, [EYE]: { c: 0x2a1626 }, [MARK]: { c: 0x8a5a30, r: 0.6 }, [PLUME]: { c: 0xf0d49a, r: 0.8, pat: PAT.straw, f: 7, sheen: 0.3 }, [HORN2]: { c: 0xe8ecf6, r: 0.22, m: 1, k: 0.4 }, [ROBE]: { c: 0xe9bd84, r: 0.55, k: 0.25 } },
      crest: (S, f) => { S.ball([0.3, 0.26, 0.1], SEC, f({ p: [0, -0.28, 0.07] }), 12, 7); for (const s of BOTH) S.petal(0.8, 0.26, 0.12, SEC, { ...f({ p: [s * 0.12, -0.12, 0.07], r: [0, 0, -s * 0.24] }), root: 0.6 }, 8, 6); },
      cart(F, S, X, k) {
        // chassis
        F.sym = true; F.box(MAIN, [0, 0.6, 0], [0.66, 0.17, 2.35], 0.15).ell(MAIN, [0, 0.72, -2.2], [0.72, 0.36, 0.95], { k: 0.2 }).ell(MAIN, [0, 0.72, 1.7], [0.82, 0.34, 1.05], { k: 0.2 }); F.both((s) => { F.cone(DARK, [s * 0.5, 0.64, FRONT.z], [s * 1.12, 0.64, FRONT.z], 0.13, 0.1, { k: 0.08 }).cone(DARK, [s * 0.5, 0.8, REAR.z], [s * 1.12, 0.88, REAR.z], 0.2, 0.15, { k: 0.08 }); }); F.paint(SEC, (x, y) => y - 0.56); S.field(F, 0.08, 2600, uvBody);
        // the mortar: thick rim, narrow waist, hollow for the seat
        const at = { p: [0, 0, 0.42], s: [1, 1, 1.22] }, first = S.p.length; S.lathe(outline([[0.001, 1.12], [0.88, 1.12, 0.06], [0.83, 1.32, 0.18], [1.0, 1.72, 0.25], [1.13, 2.02, 0.09], [0.93, 2.04, 0.09], [0.78, 1.5, 0.3], [0.62, 1.24, 0.15], [0.001, 1.22]], 0.05, 4, false), [FUR, ROBE, (x, y, z) => (y > 1.25 ? 0.985 - hypot(x, z) : -1)], at, 44);
        const band = (y, r, d, m) => S.lathe(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * TAU; return [r + cos(a) * d, y + sin(a) * d * 1.1, cos(a), sin(a)]; }), m, { ...at, ua: 9 }, 40); band(1.72, 0.995, 0.075, PLUME); band(1.6, 0.955, 0.06, PLUME); band(1.16, 0.885, 0.06, SEC);
        for (let i = first; i < S.p.length; i += 3) if (S.p[i + 2] < 0.42) { const h = max(0, min(1, (S.p[i + 1] - 1.26) / 0.7)), w = max(0, 1 - (S.p[i] / 0.86) ** 2); S.p[i + 1] -= 0.44 * h * w * w * min(1, (0.42 - S.p[i + 2]) / 0.5); } // lower in front, for the legs
        // springs under it, front and back
        for (const [x, z] of [[-0.6, -0.28], [0.6, -0.28], [-0.6, 1.12], [0.6, 1.12]]) spring(S, place({ p: [x, 0.74, z] }), 0.21, 0.4, 3, 0.055, HORN2);
        // a rice cake rabbit asleep on the nose, tied down with a straw rope
        const N = new Field(true); N.ell(FUR2, [0, 1.14, -2.35], [0.68, 0.5, 0.74]).ell(FUR2, [0, 0.92, -2.3], [0.76, 0.24, 0.82], { k: 0.2 }); N.both((s) => N.cone(FUR2, [s * 0.24, 1.5, -2.3], [s * 0.36, 1.84, -1.72], 0.15, 0.1, { k: 0.08, flat: 0.55, roll: 0.4 })); N.ell(HORN, [0, 1.17, -3.1], [0.055, 0.04, 0.08], { paint: 1 }); S.field(N, 0.07, 2300, uvBody);
        const skin = (x, y, d) => { let z = -3.4; while (N.eval(x, y, z) > d && z < -2) z += 0.01; return [x, y, z]; };
        for (const s of BOTH) S.tube([[s * 0.16, 1.22], [s * 0.24, 1.27], [s * 0.32, 1.22]].map(([x, y]) => skin(x, y, -0.004)), 0.022, NOSE, {}, 6, 6).ball([0.1, 0.065, 0.035], HORN, { p: skin(s * 0.42, 1.09, 0), r: [0.1, s * -0.75, 0] }, 12, 7);
        arch(S, [MAIN, SEC], FRONT, -1.05, 1.35, 0.74, { crown: 0.14, ridge: 0 }); arch(S, [MAIN, SEC], REAR, -1.3, 1.35, 0.95, { crown: 0.16, ridge: 0 });
        const seat = new Field(); seat.ell(0, [0, 1.75, 0.42], [1.02, 1.2, 1.34]); kit(S, 'rabbit', seat);
        // dough on the back deck, and the mallet that never stops
        const D = new Field(); D.ell(FUR2, [0, 1.0, 2.28], [0.56, 0.3, 0.42]).ell(FUR2, [0, 1.16, 2.3], [0.34, 0.2, 0.28], { k: 0.12 }); S.field(D, 0.08, 500, uvBody); S.lathe(outline([[0.001, 0.8], [0.66, 0.8, 0.04], [0.7, 0.98, 0.04], [0.6, 0.98, 0.03], [0.55, 0.88], [0.001, 0.88]], 0.03, 2, false), FUR, { p: [0, 0, 2.28], s: [1, 1, 0.78] }, 28);
        const W = new Shape(k), M = place({ p: [0.95, 0.12, 0] }); W.tube([[0, 0, 0], [0.5, 0.03, 0], [1.08, 0.12, 0]], 0.055, ROBE, {}, 8, 5).ball(0.12, TRIM, {}, 10, 7).lathe(outline([[0.001, -0.36], [0.17, -0.36, 0.04], [0.2, -0.24, 0.05], [0.15, 0, 0.12], [0.2, 0.24, 0.05], [0.17, 0.36, 0.04], [0.001, 0.36]], 0.03, 2, false), [FUR, MARK, (x, y) => abs(y) - 0.34], { M }, 20); for (const y of BOTH) W.lathe(outline([[0.17, -0.035], [0.215, -0.035], [0.215, 0.035], [0.17, 0.035]], 0.012, 1), SEC, on(M, { p: [0, y * 0.24, 0] }), 18); X.left = { s: W, p: [-0.95, 1.36, 2.3] };
        S.tube([[-0.7, 0.8, 2.25], [-0.95, 1.05, 2.3], [-0.95, 1.36, 2.3]], 0.075, DARK, {}, 8, 6);
      },
      // Moon Hop: the mallet is held high in the air and slams at each landing, the whole mortar stretches going up and squashes coming down
      flow(m, t, o, r, dt) {
        const v = min(1, (r.v || 0) / 60), hopping = (r.act || 0) > 0; m.beat = ((m.beat || 0.3) + dt * (0.8 + v * 0.7 + o)) % 1;
        if (hopping && r.air) m.beat = min(0.6, m.beat + dt); if (m.pound) { m.beat = 0.74; m.vhop = (m.vhop || 0) - 1.4 * m.pound; m.pound = 0; }
        const b = m.beat, a = b < 0.62 ? sin((b / 0.62) * PI * 0.5) : max(0, 1 - ((b - 0.62) / 0.12) ** 2); m.flaps[0].rotation.set(0, 0, 0.16 + a * (hopping ? 1.25 : 0.85)); m.flaps[0].scale.setScalar(hopping ? 1.3 : 1);
        const B = m.beast, h = m.vhop || 0, u = m.hop || 0; m.vhop = h + (-u * 190 - h * 5) * dt; m.hop = u + m.vhop * dt; if (b >= 0.74 && m.beat0 < 0.74) m.vhop -= 0.5; if (r.air !== m.wasAir2 && !r.air) m.vhop -= 2; if (r.air && !m.wasAir2 && hopping) m.vhop += 3; m.wasAir2 = r.air; m.beat0 = b;
        const y = max(-0.11, min(0.2, m.hop + (hopping && r.air ? max(0, min(0.14, (r.vh || 0) * 0.014)) : 0))); B.position.y += y; B.scale.set(1 - y * 0.45, 1 + y * 0.9, 1 - y * 0.45);
      },
    },
    /* ---------- an umbrella that has decided to be a boat ---------- */
    kasa: {
      paint: [[MAIN, HUB], [SEC, MARK]],
      look: { [MAIN]: { c: 0x6250c4, r: 0.45, k: 0.6, sheen: 0.4 }, [SEC]: { c: 0xffeebc, r: 0.55, k: 0.4, sheen: 0.3 }, [MARK]: { c: 0xffc832, r: 0.4, k: 0.6 }, [DARK]: { c: 0x231d4a, r: 0.42, k: 0.55 }, [FUR]: { c: 0xe0a850, r: 0.45, k: 0.5 }, [FUR2]: { c: 0xfffaf0, r: 0.85, pat: PAT.cloth, f: 9, sheen: 0.6 }, [FUR3]: { c: 0x382c80, r: 0.7 }, [HUB]: lac(0x6250c4), [HELM]: lac(0x6250c4), [SILK]: { c: 0xffc832 }, [SILK2]: { c: 0xe0a01c }, [HORN]: lac(0xe8472c), [LID]: { c: 0x6250c4 }, [EYE]: { c: 0xc05a08 }, [ROBE]: { c: 0xffd9a0 } },
      crest: (S, f) => { S.lathe(outline([[0.001, 0.62], [0.72, -0.05, 0.05], [0.6, -0.02], [0.001, 0.42]], 0.03, 1, false).reverse().map(([x, y, a, b]) => [x, y, -a, -b]), MARK, f({ s: [1, 1, 0.3], p: [0, 0, 0.05] }), 14); S.tube([[0, 0.5, 0.08], [0, -0.55, 0.08], [0.16, -0.7, 0.08], [0.3, -0.55, 0.08]], 0.055, MARK, f({}), 6, 10); },
      cart(F, S, X, k) {
        const N = 16, Z0 = 0.1, n = N * 4, near = (a) => { const e = (a / TAU) * N - 0.5; return abs(e - Math.round(e)) * 2; };
        // the upturned umbrella: t 0 at the tip below, 1 at the rim; long like a hull, pointed at the bow
        const pt = (a, t, d = 0) => { const s = sin(a), c = -cos(a), e = sin(near(a) * PI * 0.5), q = sin(min(1, t) * PI * 0.5) ** 0.85, k0 = (1 - 0.07 * e * t) * q, bow = max(0, -c), w = 1.2 * (1 - 0.32 * bow ** 4), l = c < 0 ? 3.0 : 2.75, y = 0.5 + 1.12 * t ** 1.7 + (0.42 * bow ** 3 + 0.22 * max(0, c) ** 3) * t * t - 0.09 * e * t ** 3; return [s * w * k0 * (1 + d), y - d * 0.4, Z0 + c * l * k0 * (1 + d)]; };
        const sheet = (t0, t1, rows, m, o = {}) => S.surf(n / S.k + 0.01, rows / S.k, (u, v) => { const a = u * TAU, t = t0 + (t1 - t0) * v; return [...pt(a, t, o.d), u * 7, t * 2, o.line?.(t)]; }, m, { flip: !o.in });
        sheet(0.02, 0.52, 4, MAIN); sheet(0.52, 0.8, 3, SEC); sheet(0.8, 1, 3, [MAIN, MARK], { line: (t) => (t - 0.935) * 1.4 }); sheet(0.3, 1, 5, FUR3, { d: -0.02, in: 1 });
        for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * TAU; S.tube(Array.from({ length: 6 }, (_, j) => pt(a, 0.2 + (0.81 * j) / 5, 0.012)), 0.034, FUR, {}, 6, 7).ball(0.075, MARK, { p: pt(a, 1.015) }, 8, 6).tube([pt(a, 0.55, -0.035), pt(a, 0.8, -0.035), pt(a, 0.98, -0.035)], 0.022, FUR, {}, 5, 3); }
        // keel, axle, deck and seat
        F.sym = true; F.box(DARK, [0, 0.58, 0.3], [0.4, 0.15, 2.0], 0.14).cone(DARK, [0, 0.8, REAR.z], [1.12, 0.88, REAR.z], 0.19, 0.14, { k: 0.08 }).cone(DARK, [0, 0.8, REAR.z], [-1.12, 0.88, REAR.z], 0.19, 0.14, { k: 0.08 }).ell(MAIN, [0, 1.12, 1.3], [0.74, 0.42, 0.85], { k: 0.1 }).box(MAIN, [0, 1.62, 1.18], [0.5, 0.48, 0.13], 0.13, { r: [-0.2, 0, 0], k: 0.2 }).ell(SEAT, [0, 1.95, 0.05], [0.62, 1.0, 1.02], { k: 0.1, cut: 1 }); F.box(FUR, [0, 1.0, -0.5], [0.5, 0.05, 0.8], 0.05, { k: 0.03 }); F.paint(SEAT, (x, y, z) => hypot(x / 0.66, (y - 1.95) / 1.05, (z - 0.05) / 1.07) * 0.66 - 0.66).paint(SEC, (x, y) => abs(y - 1.98) - 0.05); S.field(F, 0.08, 2400, uvBody);
        // the one front wheel stands under the bow in a fork
        const w = FRONT, c = [0, w.r, w.z - 0.62]; for (const s of BOTH) S.tube([[s * 0.44, c[1], c[2]], [s * 0.42, 1.2, c[2] + 0.12], [s * 0.2, 1.42, c[2] + 0.3]], 0.075, FUR, {}, 8, 7).ball(0.12, TRIM, { p: [s * 0.46, c[1], c[2]] }, 10, 7);
        arch(S, [MAIN, MARK], REAR, -1.3, 1.35, 0.95, { ridge: 0.03, crown: 0.12 }); kit(S, 'kasa', F);
        // the handle is the stern post, crook and all; a fair weather doll hangs from it
        const post = [[-0.24, 0.75, 2.2], [-0.4, 1.6, 2.8], [-0.56, 2.7, 3.05], [-0.62, 3.26, 2.88], [-0.64, 3.36, 2.48], [-0.64, 3.12, 2.24]], q = curve(post); S.tube(post, (t) => 0.105 - 0.015 * t, FUR, {}, 10, 22).ball(0.13, TRIM, { p: [-0.64, 3.09, 2.23] }, 10, 8); for (const t of [0.5, 0.54]) { const p = q(t).toArray(); S.lathe(outline([[0.09, -0.04], [0.135, -0.04], [0.135, 0.04], [0.09, 0.04]], 0.015, 1), HORN, { p, r: [0.16, 0, 0.18] }, 14); }
        const W = new Shape(k), G = new Field(true); W.tube([[0, 0, 0], [0, -0.3, 0]], 0.014, HORN, {}, 5, 2); G.ell(FUR2, [0, -0.46, 0], [0.2, 0.19, 0.19]).cone(FUR2, [0, -0.62, 0], [0, -0.98, 0], 0.1, 0.24, { k: 0.05 }).box(FUR2, [0, -1.36, 0], [0.5, 0.3, 0.5], 0.02, { cut: 1, k: 0.02 }); W.field(G, 0.05, 420, (x, y, z) => [atan2(x, z) * 0.3, y]).lathe(outline([[0.09, -0.655], [0.135, -0.655], [0.135, -0.61], [0.09, -0.61]], 0.015, 1), HORN, {}, 14); for (const s of BOTH) for (const z of BOTH) W.ball([0.024, 0.034, 0.014], NOSE, { p: [s * 0.07, -0.44, z * 0.182] }, 6, 4); for (const z of BOTH) W.tube([[-0.05, -0.51, z * 0.183], [0, -0.535, z * 0.186], [0.05, -0.51, z * 0.183]], 0.011, NOSE, {}, 5, 4); X.right = { s: W, p: [-0.64, 3.07, 2.23] };
      },
      // Own Weather: the hull spreads its ribs like an opening umbrella and rides the rain; the fair weather doll is hung upside down
      // (that asks for rain) and whirls on ZAP
      flow(m, t, o, r, dt) {
        const [a, b] = m.front; a.g.position.set(-0.05, FRONT.r, FRONT.z - 0.62); b.g.position.set(0.05, FRONT.r, FRONT.z - 0.62); const f = m.flaps[1], v = min(1, (r.v || 0) / 60), on = (r.act || 0) > 0, zap = m.paid < 0.7 ? sin((m.paid / 0.7) * PI) : 0;
        m.ov = (m.ov || 0) + (((on ? 1 : 0) - (m.open2 || 0)) * 160 - (m.ov || 0) * 11) * dt; m.open2 = (m.open2 || 0) + m.ov * dt; const k = m.open2 + zap * 0.8;
        for (const q of m.parts) if (q.userData.k === 'body') q.scale.set(1 + k * 0.2, 1 - k * 0.04, 1 + k * 0.04); m.tilt.rotation.z += sin(t * 5.2) * 0.075 * m.open2; m.tilt.position.y += (0.12 + sin(t * 7) * 0.12) * max(0, m.open2) + zap * 0.6; m.tilt.rotation.x += zap * 0.12;
        m.flip = (m.flip || 0) + ((on ? PI * 0.92 : 0) - (m.flip || 0)) * min(1, dt * 9); f.rotation.set(-v * 0.35 + sin(t * 3.1) * 0.08 - o * 0.3, sin(t * 1.3) * 0.5 + zap * PI * 4, m.side * 0.35 + sin(t * 2.3) * 0.12 + m.flip); f.scale.setScalar(1 + m.open2 * 0.45 + zap * 0.3);
      },
    },
  };
};
