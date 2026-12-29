// Helpers for drawing a road by hand.
import { lerp } from '../core.js';
const D = Math.PI / 180;
// Arc of nodes in the ground plane. a0→a1 in degrees, x = cx + r cos a, z = cz - r sin a.
export const arc = (cx, cz, r, a0, a1, n, y0, y1, w) => {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = lerp(a0, a1, t) * D;
    out.push({ x: cx + r * Math.cos(a), z: cz - r * Math.sin(a), y: lerp(y0, y1, t), w });
  }
  return out;
};
