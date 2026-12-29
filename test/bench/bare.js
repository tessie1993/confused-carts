// The skeleton alone, for tests without a screen. Joints as in driver.js.
import * as THREE from 'three';
const UP = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', crestL: 'head', crestR: 'head', hat: 'head', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR', tail1: 'hips', tail2: 'tail1', tail3: 'tail2' };
export function bareRig() {
  const wheel = { p: [0, 0.86, -0.86], tilt: -0.62, r: 0.4, hold: 0.95 }, rest = { hips: [0, 0.22, 0.12], spine: [0, 0.48, 0.13], chest: [0, 0.8, 0.12], neck: [0, 1.16, 0.08], head: [0, 1.4, 0.06], jaw: [0, 1.5, -0.12], hat: [0, 2.05, 0], tail1: [0, 0.25, 0.4], tail2: [0.3, 0.6, 0.68], tail3: [0.5, 1.05, 0.75] }, pair = { crest: [0.4, 1.95, 0.05], arm: [0.36, 1.02, 0.08], fore: [0.68, 0.78, -0.3], hand: [0.4, 1.12, -0.86], leg: [0.2, 0.2, -0.04], shin: [0.42, 0.58, -0.52], foot: [0.37, 0.36, -0.94] };
  for (const k in pair) for (const s of [-1, 1]) rest[k + (s < 0 ? 'L' : 'R')] = [s * pair[k][0], pair[k][1], pair[k][2]]; const bones = {}, root = new THREE.Group(); for (const b in rest) { bones[b] = new THREE.Bone(); bones[b].position.set(...rest[b]); } for (const b in rest) { const u = UP[b]; if (u) { bones[b].position.sub(new THREE.Vector3(...rest[u])); bones[u].add(bones[b]); } else root.add(bones[b]); }
  return { root, bones, rest, wheel, turn: 0, face: { lidL: 0, lidR: 0, browL: 0, browR: 0, mouth: 0, smile: 0, lookX: 0, lookY: 0, dizzy: 0 } };
}
