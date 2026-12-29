// The paper flag of a follower in Confuse and Conquer: a stick, a sheet, and a boss drawn by somebody who is not sure what the boss looks like.
// It hangs on no bone: it follows the right fist and stays upright, so it can be read from behind whatever the arm does.
import * as THREE from 'three';
import { damp } from '../core.js';
import { Shape } from './shape.js';

let sheet = null; const P = new THREE.Vector3();
// Colours are palette numbers every cart has: cream lace, red plume, black nose, gold trim.
function paper() {
  if (sheet) return sheet; const S = new Shape(0.8), LACE = 13, RED = 22, INK = 14, GOLD = 0, wave = (x) => Math.sin(x * 4.6) * 0.05 * Math.min(1, x * 3), bend = (v) => { v.z += wave(v.x); v.y += v.x * 0.05 - v.x * v.x * 0.07; };
  const disc = (x, y, r, m, z, n = 14, sy = 1) => { for (const s of [1, -1]) S.plate(Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.2832) * r, y + Math.sin((i / n) * 6.2832) * r * sy]), 0.012, m, { bend: (v) => { v.z += z * s; bend(v); }, bevel: 0.004 }); };
  S.tube([[0, -0.2, 0], [0.012, 0.5, 0], [0, 1.24, 0]], 0.026, GOLD, {}, 7, 5); S.ball(0.055, RED, { p: [0, 1.27, 0] }, 9, 7);
  const top = [], low = []; for (let i = 0; i <= 8; i++) { const x = (i / 8) * 0.86; top.push([x, 1.2]); low.push([x, 0.62 + (i % 2) * 0.012]); } S.plate([...low, ...top.reverse()], 0.022, LACE, { bend, bevel: 0.008 });
  disc(0.45, 0.91, 0.215, RED, 0.016, 20); disc(0.375, 0.95, 0.034, INK, 0.026, 9, 1.5); disc(0.535, 0.96, 0.05, INK, 0.026, 10, 1.2); // one eye came out bigger
  for (const s of [1, -1]) S.tube([[0.35, 0.86, 0], [0.43, 0.815, 0], [0.53, 0.83, 0], [0.575, 0.88, 0]].map(([x, y]) => [x, y + x * 0.05 - x * x * 0.07, wave(x) + s * 0.03]), 0.015, INK, {}, 5, 8);
  return (sheet = S.build());
}
// Once a frame from RacerModel. Made the first time it is needed.
export function waveFlag(m, dt) {
  const on = m.moves.flag; let f = m.flagMesh; if (!f) { if (!on) return; f = m.flagMesh = new THREE.Mesh(paper(), m.rigid); f.castShadow = true; f.scale.setScalar(0); m.rider.add(f); m.flagX = 0; m.flagA = 0; m.flagS = 0; }
  const k = (m.flagS = damp(m.flagS, on ? 1 : 0, on ? 12 : 16, dt)); f.visible = k > 0.03; if (!f.visible) return;
  P.setFromMatrixPosition(m.rig.sock.handR.matrixWorld); m.rider.worldToLocal(P); const v = dt > 0 ? (P.x - m.flagX) / dt : 0; m.flagX = P.x; m.flagA = damp(m.flagA, Math.max(-0.5, Math.min(0.5, v * 0.16)), 9, dt);
  f.position.copy(P); f.scale.setScalar(k * 1.15 / (m.rig.size || 1)); f.rotation.set(0.1, -0.12, m.flagA - 0.12);
}
