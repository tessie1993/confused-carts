// Three earned drivers: Tama the lucky cat, Mimi the moon rabbit, Kasa the paper umbrella. How a sheet works: see WHO in driver.js.
import { PAT, curve, outline, place } from './shape.js';

const PI = Math.PI, { sin, cos, abs, max, min, hypot, atan2 } = Math, step = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export default (K) => {
  const { GOLD, LAC, LAC2, ROBE, ROBE2, SASH, CORD, FUR, FUR2, FUR3, GLOVE, BOOT, EYE, LID, BROW, MOUTH, TONGUE, TOOTH, NOSE, HORN, HAIR, BAG, BAG2, MARK, lac, fur, cloth, skin, BOTH, Flesh, along, belt, bow, brows, collar, cuffs, eyes, foot, lay, limbs, plume, seam, side, sode, stick, strap, v3 } = K;
  // a ring of cord or metal lying round a neck
  const loop = (S, m, p, rx, rz, r, tilt = 0, n = 26) => S.lathe(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * PI * 2; return [1 + (cos(a) * r) / rx, sin(a) * r, cos(a), sin(a)]; }), m, { p, s: [rx, 1, rz], r: [tilt, 0, 0] }, n);
  // a bare forearm starts inside the sleeve
  const sleeves = (F, P) => { for (const X of F.apart) { const [x, y, z] = side(P, 'fore', X.L[0].tag[0][0] === 10 ? -1 : 1); X.paint(ROBE, (a, b, c) => hypot(a - x, b - y, c - z) - 0.19); } };
  // a round bell with a rolled seam and a slot
  const bell = (S, p, r, z = 1) => { const M = place({ p, s: r }), on = (o) => ({ M: M.clone().multiply(place(o)) }); S.ball(1, GOLD, { M }, 16, 11).lathe(outline([[0.95, -0.09], [1.1, -0.09], [1.1, 0.09], [0.95, 0.09]], 0.05, 1), GOLD, { M }, 18); if (z) S.ball([0.13, 0.42, 0.1], NOSE, on({ p: [0, -0.52, -0.84], r: [-0.55, 0, 0] }), 8, 6).ball([0.2, 0.18, 0.12], NOSE, on({ p: [0, -0.2, -0.97] }), 8, 6); };

  return {
    // Tama: round, white and very pleased. The bell rings before she arrives.
    cat: {
      J: { hips: [0, 0.22, 0.12], spine: [0, 0.44, 0.13], chest: [0, 0.68, 0.12], neck: [0, 0.94, 0.08], head: [0, 1.06, 0.06], jaw: [0, 1.32, -0.26], crest: [0.33, 1.84, 0.03], hat: [0, 1.95, 0], arm: [0.29, 0.86, 0.08], fore: [0.68, 0.78, -0.26], leg: [0.19, 0.19, -0.04], shin: [0.43, 0.52, -0.5], tail1: [0, 0.24, 0.38], tail2: [-0.36, 0.42, 0.6], tail3: [-0.5, 1.05, 0.64] },
      size: 1.08, head: [0, 1.5, 0], mouth: { y: -0.225, tz: 0.28, z: -0.54, zc: -0.36, hx: 0.165, bowl: [0.11, 0.07], drop: 0.04, x: 0.17, w: 0.01, half: 0.2, end: 0.03, soft: 0.15 }, jaw: 0.46, brow: [0.25, 0.26, -0.38, 0.08], back: [0, 0.7, 0.5], calm: { browL: 0.45, browR: 0.45, smile: 0.8, blush: 0.5 },
      look: { [ROBE]: cloth(0xf6b21c), [ROBE2]: cloth(0xfff6e4), [LAC]: lac(0xdc2a1e), [SASH]: cloth(0xdc2a1e), [CORD]: { c: 0xdc2a1e, r: 0.45, pat: PAT.cloth, f: 14, sheen: 0.6 }, [FUR]: fur(0xfffaf0, { sheen: 0.5 }), [FUR2]: fur(0xfffaf0, { sheen: 0.5 }), [FUR3]: fur(0x3b2a30), [GLOVE]: fur(0xfffaf0, { sheen: 0.5 }), [BOOT]: fur(0xfffaf0, { sheen: 0.5 }), [LID]: fur(0xf6e6d2), [BROW]: { c: 0x3b2a30, r: 0.8, pat: PAT.brow, sheen: 0.6 }, [EYE]: { c: 0x3f8f2c }, [NOSE]: { c: 0x2a1620, r: 0.4, k: 0.6 }, [HORN]: { c: 0xff9aa8, r: 0.6, sheen: 0.6 }, [MARK]: fur(0xf08a24), [BAG]: { c: 0xf27a8c, r: 0.35, k: 0.8 }, [BAG2]: { c: 0x9c8078, r: 0.5 } },
      trunk(F, P) {
        F.on('hips').ell(ROBE, [0, 0.25, 0.1], [0.33, 0.25, 0.3]).on('spine').ell(ROBE, [0, 0.47, 0.12], [0.27, 0.24, 0.23], { k: 0.1 }).on('chest').ell(ROBE, [0, 0.73, 0.12], [0.29, 0.22, 0.22], { k: 0.1 }).on([['chest', 0.5], ['neck', 0.5]]).cone(FUR, [0, 0.8, 0.1], [0, 1.02, 0.07], 0.17, 0.16, { k: 0.05 });
        limbs(F, P, { arm: [0.135, 0.14, 0.125], leg: [0.18, 0.13, 0.115], fore: FUR, shin: FUR }); sleeves(F, P); for (const s of BOTH) foot(F, BOOT, P, s, 1.06);
      },
      skull(F) {
        F.on('head').ell(FUR, [0, 0, 0.02], [0.57, 0.46, 0.48]).ell(FUR, [0, -0.13, -0.16], [0.52, 0.32, 0.36], { k: 0.12 });
        F.on('head').ell(FUR2, [0, -0.19, -0.39], [0.2, 0.135, 0.17], { k: 0.09 }); F.ell(FUR2, [0, -0.2, -0.47], [0.1, 0.1, 0.085], { k: 0.06 }); F.both((s) => { F.on('head').ell(FUR2, [s * 0.085, -0.155, -0.48], [0.115, 0.085, 0.095], { k: 0.05 }).on('crest', s).cone(FUR, [s * 0.31, 0.27, 0.04], [s * 0.45, 0.68, 0.07], 0.215, 0.045, { k: 0.08, flat: 0.55 }); });
        F.paint(MARK, (x, y, z) => hypot(x - 0.36, y - 0.42, z + 0.06) - 0.36).paint(FUR3, (x, y, z) => hypot(x + 0.42, y - 0.5, z - 0.16) - 0.36).paint(MARK, (x, y, z) => hypot(x + 0.05, y - 0.1, z - 0.52) - 0.24)
          .paint(HORN, (x, y, z, n) => max(hypot((abs(x) - 0.4 - (y - 0.46) * 0.33) * 2.1, (y - 0.46) * 0.95) - 0.145, n[2] + 0.4));
      },
      more(S, F, P, B) {
        const H = this.head; eyes(S.on('head', 0, H), F, 0.25, 0.045, 0.165, { tall: 1.14, in: -0.08, roll: 0.1, dome: 0.52 }); brows(S, F, [[0.15, 0.285], [0.2, 0.305], [0.25, 0.292]], (t) => 0.028 + 0.012 * sin(t * PI)); S.on('jaw', 0, H).ball([0.085, 0.022, 0.12], TONGUE, { p: [0, -0.225, -0.46], r: [-0.27, 0, 0] });
        S.on('head', 0, H).ball([0.05, 0.034, 0.035], BAG, { p: [0, -0.09, -0.575] }, 12, 8);
        for (const s of BOTH) for (let i = 0; i < 3; i++) S.on('head', 0, H).tube([[s * 0.16, -0.14 - i * 0.04, -0.54], [s * 0.4, -0.1 - i * 0.07, -0.58], [s * 0.66, -0.11 - i * 0.11, -0.46]], (t) => 0.0095 * (1.3 - t), BAG2, {}, 5, 6);
        // collar with bell and a gold coin on it
        loop(S.on([['chest', 0.5], ['neck', 0.5]]), CORD, [0, 0.915, 0.07], 0.235, 0.225, 0.048, 0.2); bell(S.on('chest'), [0, 0.835, -0.215], 0.098);
        collar(S, B, 0.89, 0.19, 0.11, -0.1, ROBE2, { r: 0.06 }); belt(S, B, 0.46, 0.285, 0.245, 0.12, 0.095); bow(S, 'spine', [0, 0.53, 0.39], 1.6); cuffs(S, P, 0.185, 0.2, [ROBE, LAC, (x, y) => 0.055 - y], 0.02, 0.44);
      },
      tail(F, P) { F.rope(FUR, [[0, 0.24, 0.32], [-0.34, 0.34, 0.58], [-0.6, 0.72, 0.64], [-0.44, 1.12, 0.66], [-0.62, 1.5, 0.62]], (t) => 0.105 + 0.03 * sin(t * PI) + 0.02 * t, 12, along(['tail1', 'tail2', 'tail3']), { kk: 0.05 }); F.paint(MARK, (x, y) => abs(y - 1.02) - 0.09).paint(FUR3, (x, y) => 1.3 - y); },
    },
    // Mimi: two ears that never agree, cheeks full of rice, a mallet for making more.
    rabbit: {
      J: { hips: [0, 0.2, 0.12], spine: [0, 0.42, 0.13], chest: [0, 0.64, 0.12], neck: [0, 0.9, 0.08], head: [0, 1.0, 0.06], jaw: [0, 1.2, -0.24], crest: [0.16, 1.76, 0.02], hat: [0, 1.82, -0.1], arm: [0.27, 0.82, 0.08], fore: [0.65, 0.76, -0.27], leg: [0.18, 0.18, -0.04], shin: [0.42, 0.5, -0.5], foot: [0.36, 0.34, -0.95], tail1: [0, 0.3, 0.36], tail2: [0, 0.34, 0.42], tail3: [0, 0.36, 0.46] },
      size: 1.08, head: [0, 1.42, 0], mouth: { y: -0.23, tz: 0.28, z: -0.48, zc: -0.32, hx: 0.15, bowl: [0.1, 0.07], drop: 0.04, x: 0.15, w: 0.01, half: 0.185, end: 0.02, soft: 0.13 }, jaw: 0.5, brow: [0.2, 0.25, -0.36, 0.09], back: [0, 0.7, 0.5], calm: { lidL: 0.06, lidR: 0.06, browL: 0.5, browR: 0.5, smile: 0.75, blush: 0.55 },
      look: { [ROBE]: cloth(0x8794ec), [ROBE2]: cloth(0xffb3c4), [LAC]: lac(0x2b2d63), [LAC2]: lac(0x2b2d63), [SASH]: cloth(0xff7f9f), [CORD]: { c: 0xffb3c4, r: 0.5, sheen: 0.5 }, [FUR]: fur(0xf7f4ff, { sheen: 0.6 }), [FUR2]: fur(0xffffff, { sheen: 0.5 }), [FUR3]: fur(0xb9b2e6), [GLOVE]: fur(0xf7f4ff), [BOOT]: fur(0xf7f4ff), [LID]: fur(0xe4dcf6), [BROW]: { c: 0x6a5f9a, r: 0.8, pat: PAT.brow, sheen: 0.6 }, [EYE]: { c: 0xa81f4e }, [NOSE]: { c: 0xff7f9f, r: 0.35, k: 0.9 }, [HORN]: { c: 0xffa3b8, r: 0.6, sheen: 0.7 }, [BAG]: { c: 0xc98a4c, r: 0.5, k: 0.35, pat: PAT.brushed, f: 1.4 }, [BAG2]: { c: 0xe9bd84, r: 0.55, k: 0.25 }, [MARK]: { c: 0x8a5a30, r: 0.6 } },
      trunk(F, P) {
        F.on('hips').ell(ROBE, [0, 0.23, 0.1], [0.31, 0.24, 0.28]).on('spine').ell(ROBE, [0, 0.45, 0.13], [0.24, 0.22, 0.21], { k: 0.1 }).on('chest').ell(ROBE, [0, 0.69, 0.12], [0.27, 0.21, 0.21], { k: 0.1 }).on([['chest', 0.5], ['neck', 0.5]]).cone(FUR, [0, 0.76, 0.1], [0, 0.98, 0.07], 0.15, 0.14, { k: 0.05 });
        limbs(F, P, { arm: [0.13, 0.13, 0.115], leg: [0.18, 0.13, 0.11], fore: FUR, shin: FUR }); sleeves(F, P); for (const s of BOTH) foot(F, BOOT, P, s, 1.18, { up: 0.75 });
      },
      skull(F) {
        F.on('head').ell(FUR, [0, 0.02, 0.02], [0.46, 0.44, 0.43]); F.both((s) => F.ell(FUR, [s * 0.23, -0.17, -0.15], [0.27, 0.23, 0.25], { k: 0.1 }).ell(FUR2, [s * 0.07, -0.17, -0.42], [0.1, 0.08, 0.09], { k: 0.04 })); F.ell(FUR2, [0, -0.2, -0.32], [0.175, 0.14, 0.17], { k: 0.08 });
        // left ear folds over half way, the right one stands
        const ear = (s, pts, rad) => { const c = curve(pts); for (let i = 0; i < 7; i++) F.on('crest', s).cone(FUR, c(i / 7).toArray(), c((i + 1) / 7).toArray(), rad(i / 7), rad((i + 1) / 7), { k: i ? 0.05 : 0.07, flat: 0.5 }); }, R = (t) => 0.105 + 0.07 * sin(min(1, t * 1.08) ** 1.25 * PI) - 0.03 * t;
        F.sym = false; ear(1, [[0.15, 0.36, 0.03], [0.21, 0.72, 0.07], [0.28, 1.08, 0.08], [0.33, 1.4, 0.04]], R); ear(-1, [[-0.15, 0.36, 0.03], [-0.25, 0.74, 0.06], [-0.42, 1.0, 0.03], [-0.68, 0.98, -0.04], [-0.82, 0.72, -0.08]], R);
        const mid = [curve([[0.15, 0.36, 0], [0.21, 0.72, 0], [0.28, 1.08, 0], [0.33, 1.4, 0]]), curve([[-0.15, 0.36, 0], [-0.25, 0.74, 0], [-0.42, 1.0, 0], [-0.68, 0.98, 0], [-0.82, 0.72, 0]])], L = mid.map((c) => Array.from({ length: 13 }, (_, i) => c(0.2 + (i / 12) * 0.68)));
        F.paint(HORN, (x, y, z, n) => { if (y < 0.4 && x > -0.5) return 1; let d = 9; for (const q of L[x > 0 ? 0 : 1]) d = min(d, hypot(x - q.x, y - q.y)); return max(d - 0.078, n[2] + 0.3); });
      },
      more(S, F, P, B) {
        const H = this.head; eyes(S.on('head', 0, H), F, 0.215, 0.05, 0.145, { tall: 1.28, in: 0.02, dome: 0.55 }); brows(S, F, [[0.13, 0.285], [0.2, 0.315], [0.27, 0.29]], (t) => 0.024 + 0.01 * sin(t * PI)); S.on('jaw', 0, H).ball([0.07, 0.02, 0.09], TONGUE, { p: [0, -0.23, -0.4], r: [-0.27, 0, 0] });
        S.on('head', 0, H).ball([0.05, 0.036, 0.034], NOSE, { p: [0, -0.1, -0.505] }, 12, 8); for (const s of BOTH) S.plate([[-0.035, -0.055], [0.035, -0.055], [0.035, 0.04], [-0.035, 0.04]], 0.026, TOOTH, { p: [s * 0.036, seam(this.mouth, -0.47) - 0.02, -0.475], bevel: 0.011 }); S.ball([0.034, 0.02, 0.016], TOOTH, { M: stick(F, [-0.27, -0.2, -4], [0, 0, 1], -0.004, 0.6) }, 8, 6); // a grain of rice she has not noticed
        // the crescent on her brow
        const M = place({ p: [0, 0.4, -0.33], r: [0.3, 0, 0], s: 0.92 }), moon = []; for (let i = 0; i <= 12; i++) { const a = -PI * 0.78 + (i / 12) * PI * 1.56; moon.push([sin(a) * 0.27, 0.16 - cos(a) * 0.27]); } for (let i = 12; i >= 0; i--) { const a = -PI * 0.7 + (i / 12) * PI * 1.4; moon.push([sin(a) * 0.205, 0.215 - cos(a) * 0.205]); }
        S.on('hat', 0, H).plate(moon, 0.05, GOLD, { M, bevel: 0.018, crease: 1 }).ball([0.075, 0.06, 0.05], LAC, { M: M.clone().multiply(place({ p: [0, -0.1, 0] })) }, 12, 8);
        collar(S, B, 0.86, 0.18, 0.1, -0.1, ROBE2, { r: 0.058 }); belt(S, B, 0.46, 0.255, 0.225, 0.13, 0.11); for (const s of BOTH) strap(S, B, [[s * 0.24, 0.62, 0.0], [s * 0.26, 0.86, 0.05], [s * 0.12, 0.84, 0.3], [-s * 0.14, 0.62, 0.38]], 0.035, SASH, 0.016, 12); sode(S, P, { w: 0.15, h: 0.1, n: 2, out: 0.14, up: 0.1, cord: CORD }); cuffs(S, P, 0.15, 0.165, [ROBE, ROBE2, (x, y) => 0.05 - y], 0.04, 0.42);
        // the mallet: a beech head at the hip, its handle over the other shoulder
        const A = v3([-0.36, 0.42, 0.5]), Z = v3([0.42, 1.02, 0.4]), d = Z.clone().sub(A); S.on([['chest', 0.6], ['spine', 0.4]]).tube([A.clone().addScaledVector(d, -0.16).toArray(), Z.toArray()], 0.042, BAG2, {}, 8, 3); const W = place({ p: A.toArray(), r: [0, 0.12, atan2(d.y, d.x)] });
        S.lathe(outline([[0.001, -0.33], [0.13, -0.33, 0.03], [0.155, -0.24, 0.05], [0.12, 0, 0.12], [0.155, 0.24, 0.05], [0.13, 0.33, 0.03], [0.001, 0.33]], 0.03, 2, false), [BAG, MARK, (x, y) => abs(y) - 0.315], { M: W }, 20); for (const y of BOTH) S.lathe(outline([[0.13, -0.03], [0.168, -0.03], [0.168, 0.03], [0.13, 0.03]], 0.012, 1), LAC, { M: W.clone().multiply(place({ p: [0, y * 0.215, 0] })) }, 20);
      },
      tail(F) { F.on('tail1').ell(FUR2, [0, 0.31, 0.42], [0.16, 0.155, 0.15]).on('tail2').ell(FUR2, [0.03, 0.38, 0.48], [0.11, 0.11, 0.1], { k: 0.05 }); },
    },
    // Kasa: his head is the umbrella. When something happens to him, it opens.
    kasa: {
      J: { hips: [0, 0.2, 0.12], spine: [0, 0.4, 0.12], chest: [0, 0.62, 0.1], neck: [0, 0.94, 0.06], head: [0, 1.12, 0.04], jaw: [0, 1.76, -0.42], crestL: [0, 1.5, 0], crestR: [0, 1.5, 0], crest: [0, 1.5, 0], hat: [0, 2.5, 0], arm: [0.27, 0.8, 0.06], fore: [0.68, 0.7, -0.26], legL: [0.1, 0.17, -0.06], legR: [0.1, 0.17, -0.06], shinL: [0.17, 0.26, -0.55], shinR: [0.17, 0.26, -0.55], footL: [0.2, 0.3, -0.98], footR: [0.2, 0.3, -0.98], tail1: [0, 0.3, 0.3], tail2: [0, 0.3, 0.4], tail3: [0, 0.3, 0.5] },
      size: 1.08, one: 1, head: [0, 1.7, 0], mouth: { flat: 1, y: -0.14, tz: 0, z: -0.44, zc: -0.4, drop: 0.17, x: 0.23, w: 0, half: 0, soft: 0.16 }, jaw: -0.3, brow: [0, 0.4, -0.36, 0.09], back: [0, 0.62, 0.42], calm: { lidL: 0.15, lidR: 0.15, browL: 0.2, browR: 0.2, smile: 0.7, mouth: 0.2 },
      look: { [ROBE]: cloth(0xffc832), [ROBE2]: cloth(0x4a3aa0), [LAC]: lac(0x231d4a), [SASH]: cloth(0xe8472c), [FUR]: skin(0xf3b98c, { r: 0.55, k: 0.3 }), [GLOVE]: skin(0xf3b98c, { r: 0.55, k: 0.3 }), [LID]: { c: 0x6250c4, r: 0.55, k: 0.3 }, [BROW]: { c: 0x231d4a, r: 0.7, pat: PAT.brow, sheen: 0.4 }, [EYE]: { c: 0xc05a08 }, [HAIR]: { c: 0x6250c4, r: 0.5, k: 0.45, sheen: 0.5 }, [HORN]: { c: 0xffeebc, r: 0.6, k: 0.3, sheen: 0.4 }, [FUR3]: { c: 0x382c80, r: 0.8 }, [BAG]: { c: 0xe0a850, r: 0.45, k: 0.4 }, [BAG2]: { c: 0x2f8f8a, r: 0.5, k: 0.4 }, [MARK]: { c: 0xffc832, r: 0.45, k: 0.5 } },
      // The paper: radius at a height of head space; it sags between the ribs and lies flat, a little inside, behind the face.
      R: (y) => 0.055 + 0.6 * max(0, min(1.2, (1.02 - y) / 1.66)) ** 0.86, N: 14, rim: -0.64,
      face0: (a, y) => step(0.95, 0.72, abs(a)) * step(-0.36, -0.24, y) * step(0.62, 0.5, y),
      sag(a) { const e = (a / PI / 2) * this.N - 0.5; return sin(abs(e - Math.round(e)) * PI); }, // 0 on a rib, 1 between two
      trunk(F, P) {
        F.on('hips').ell(ROBE, [0, 0.23, 0.1], [0.26, 0.2, 0.24]).on('spine').ell(ROBE, [0, 0.42, 0.11], [0.21, 0.2, 0.19], { k: 0.1 }).on('chest').ell(ROBE, [0, 0.66, 0.09], [0.26, 0.2, 0.2], { k: 0.1 }).on([['chest', 0.5], ['neck', 0.5]]).cone(FUR, [0, 0.76, 0.08], [0, 1.2, 0.04], 0.13, 0.12, { k: 0.05 });
        for (const s of BOTH) { const A = side(P, 'arm', s), E = side(P, 'fore', s), W = side(P, 'hand', s), X = new Flesh(false); F.on('arm', s).cone(ROBE, A, E, 0.125, 0.12, { k: 0.1 }); X.on('fore', s).cone(FUR, E, W, 0.105, 0.09); (F.apart ||= []).push(X); } sleeves(F, P);
        const both = (n) => [[n + 'L', 0.5], [n + 'R', 0.5]], T = P.footR; F.on(both('leg')).cone(ROBE, P.legR, P.shinR, 0.16, 0.115, { k: 0.08 }).on(both('shin')).cone(FUR, P.shinR, T, 0.108, 0.085, { k: 0.03 }).ell(ROBE, P.shinR, 0.13, { k: 0.03 }).on(both('foot')).ell(FUR, [T[0], T[1] + 0.06, T[2] - 0.05], [0.115, 0.22, 0.09], { k: 0.05, r: [-0.12, 0, 0] });
      },
      skull(F) {
        const { R, face0 } = this, at = (x, y, z) => { const a = atan2(x, -z); return max((hypot(x, z) - R(y) * 0.95 - 0.045 * face0(a, y)) * 0.93, y - 0.8, -0.44 - y); };
        F.on('head').ell(HORN, [0, 0.18, 0], [0.8, 0.9, 0.8]); F.eval = (x, y, z, L = F.L) => { let d = at(x, y, z); for (const q of L) if (q.op === 1) { const e = -q.away(x, y, z), h = max(q.k - abs(d - e), 0); d = max(d, e) + (q.k > 0 ? (h * h) / (4 * q.k) : 0); } return d; };
        F.paint(HAIR, (x, y) => 0.46 - y).paint(FUR3, (x, y) => y + 0.34);
      },
      canopy(S, H) {
        const { R, rim, N } = this, Skin = new Flesh(), n = N * 4, low = (a) => rim + 0.085 * this.sag(a), pt = (a, y, d = 0) => { const e = this.sag(a), f = this.face0(a, y), r = R(y) * (1 - 0.085 * step(0.98, 0.2, y) * e * (1 - f)) + d - f * 0.05; return [sin(a) * r, y, -cos(a) * r]; };
        // the skirt hangs on two bones of its own, left and right
        Skin.shares = (x, y, z, W) => { W.fill(0); const f = step(1.1, 0.7, abs(atan2(x, -z))), o = step(-0.2 - 0.12 * f, rim, y), open = o * (1 - f * 0.6 * (1 - o)), l = step(0.3, -0.3, x), t = step(0.8, 0.95, y); W[4] = (1 - open) * (1 - t); W[8] = t; W[6] = open * l; W[7] = open * (1 - l); return W; }; S.on(Skin, 0, H);
        const band = (rows, y0, y1, m, o = {}) => S.surf(n / S.k + 0.01, rows / S.k, (u, v) => { const a = u * PI * 2, b = y1 === rim ? low(a) : y1, y = y0 + (b - y0) * v; return [...pt(a, y, o.d), u * 3, y, o.line ? o.line((y - b) * 1.06) : undefined]; }, m, { flip: o.flip });
        band(3, 0.96, 0.46, HAIR); band(3, 0.46, -0.14, HORN); band(3, -0.14, -0.32, HORN); band(4, -0.32, rim, [HAIR, MARK], { line: (d) => 0.075 - d }); band(3, -0.3, rim, FUR3, { d: -0.022, flip: 1 });
        for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * PI * 2, front = min(a, PI * 2 - a) < 0.9, rib = (y0, y1, k) => S.tube(Array.from({ length: 5 }, (_, j) => pt(a, y0 + ((y1 - y0) * j) / 4, 0.007)), (t) => (y1 < rim ? 0.0135 - 0.004 * t : 0.0135), BAG, {}, 5, k); if (front) { rib(0.9, 0.5, 2); rib(-0.36, rim - 0.01, 6); } else { rib(0.9, -0.14, 3); rib(-0.14, rim - 0.01, 8); } S.ball(0.034, MARK, { p: pt(a, rim - 0.015) }, 6, 4); }
      },
      more(S, F, P, B, J) {
        const H = this.head, both = (n) => [[n + 'L', 0.5], [n + 'R', 0.5]]; this.canopy(S, H); S.on('head', 0, H).eye(0.215, 0.245, 0.12, [EYE, LID, () => -1], stick(F, [0, 0.17, -4], [0, 0, 1], 0.045), 22, 5);
        S.tube([[-0.23, 0.0], [-0.13, 0.055], [0, 0.075], [0.13, 0.055], [0.23, 0.0]].map(([x, y]) => { const e = stick(F, [x, y * 1.3 + 0.445, -4], [0, 0, 1], -0.035).elements; return [e[12], e[13], e[14]]; }), (t) => 0.026 + 0.026 * sin(t * PI), BROW, { flat: 0.6, up: [0, 0, 1] }, 8, 12);
        // the mouth lies on the paper: its lower edge hangs on the jaw; tooth and tongue are always out
        const on3 = (x, y, d) => { const r = this.R(y) * 0.95 + 0.045 * this.face0(atan2(x, 0.4), y) + d; return [x, y, -Math.sqrt(max(0.01, r * r - x * x))]; }, lip = (u, v) => { const x = (u - 0.5) * 2, q = 1 - x * x; return [x * 0.25, -0.2 + 0.085 * x * x - v * (0.02 + 0.075 * q ** 0.6)]; }, Mo = new Flesh(); let row = 0;
        Mo.shares = (x, y, z, W) => { W.fill(0); W[5] = row; W[4] = 1 - row; return W; }; S.on(Mo, 0, H); const rows = 5, put = S.push; S.push = function (...a) { row = min(1, max(0, a[7])); put.apply(this, a); }; S.surf(16 / S.k, rows / S.k, (u, v) => { const [x, y] = lip(u, v); return [...on3(x, y, 0.012), u, v, v - 0.62 + abs(u - 0.5) * 1.1]; }, [MOUTH, TONGUE], { wrap: false }); delete S.push; S.on('head', 0, H).tube(Array.from({ length: 13 }, (_, i) => on3(...lip(i / 12, 0), 0.012)), (t) => 0.016 + 0.008 * sin(t * PI), LAC, {}, 6, 14);
        S.on('head', 0, H).plate([[-0.034, -0.07], [0.034, -0.07], [0.036, 0.03], [-0.036, 0.03]], 0.03, TOOTH, { p: [0.1, -0.215, -0.478], r: [0.33, -0.2, 0], bevel: 0.012 });
        const Li = new Flesh(); Li.shares = (x, y, z, W) => { W.fill(0); const t = step(-0.3, -0.65, y) * 0.3; W[4] = 1 - t; W[6] = W[7] = t * 0.5; return W; };
        S.on(Li, 0, H).tube([[-0.06, -0.225, -0.4], [-0.06, -0.24, -0.53], [-0.055, -0.31, -0.62], [-0.04, -0.41, -0.68], [-0.03, -0.5, -0.69]], (t) => 0.078 + 0.018 * sin(t * PI) - 0.02 * t, [TONGUE, BAG, () => -1], { flat: 0.34, up: [1, 0, 0] }, 10, 14);
        // the tip: a lacquer cap, an oiled paper hood, a knob
        S.on('hat', 0, H).lathe(outline([[0.13, 0.84], [0.165, 0.8, 0.02], [0.1, 1.02, 0.04], [0.07, 1.06], [0.075, 1.16, 0.02], [0.05, 1.22, 0.03], [0.001, 1.24]], 0.02, 2, false), [LAC, GOLD, (x, y) => 0.016 - abs(y - 1.06)], {}, 18);
        collar(S, B, 0.82, 0.17, 0.09, -0.1, ROBE2, { r: 0.05 }); belt(S, B, 0.4, 0.225, 0.2, 0.11, 0.075); bow(S, 'spine', [0, 0.44, 0.33], 0.85); cuffs(S, P, 0.155, 0.17, [ROBE, ROBE2, (x, y) => 0.05 - y], 0.02, 0.4);
        // one clog: board, two teeth, red strap
        const T = P.footR, M = place({ p: [T[0], T[1] + 0.05, T[2] - 0.16], r: [-0.12, 0, 0] }), on = (o) => ({ M: M.clone().multiply(place(o)) }), q = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]]; S.on(both('foot')).plate(q(0.15, 0.27).map(([x, y]) => [x * 1.04, y]), 0.06, [BAG, LAC, () => -1], { ...on({}), bevel: 0.02 }); for (const y of [-0.13, 0.11]) S.plate(q(0.15, 0.032), 0.15, LAC, { ...on({ p: [0, y, -0.09] }), bevel: 0.012 }); for (const s of BOTH) S.tube([[0, 0.17, 0.02], [s * 0.05, 0.12, 0.13], [s * 0.115, 0, 0.12], [s * 0.13, -0.09, 0.02]], 0.026, SASH, on({}), 7, 8);
      },
      // Opening: the skirt of the paper widens and rises on its own two bones; a raised arm lifts its side.
      after(m, dt) {
        const f = this.face, b = this.bones, S = m.S, up = (i) => { const h = m.H[i]; return h.w * max(0, h.y + 0.15); }; f.lidL = f.lidR = max(min(f.lidL, f.lidR), (f.lidL + f.lidR) * 0.5 - 0.1); f.mouth = max(f.mouth, 0.16);
        const want = min(1.15, m.wing + min(0.5, m.fast * 0.35 + max(0, S[14]) * 0.5)); this.ov = (this.ov || 0) + ((want - (this.op || 0)) * 300 - (this.ov || 0) * 17) * dt; this.op = max(-0.12, (this.op || 0) + this.ov * dt);
        for (const [n, i, s] of [['crestL', 0, -1], ['crestR', 1, 1]]) { const o = min(1.3, this.op + min(0.6, up(i) * 0.5)); b[n].scale.set(1 + o * 0.95, 1 - min(0.45, o * 0.42), 1 + o * 0.95); }
      },
    },
  };
};
