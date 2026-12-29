// A small painter in plain node for looking at models without a browser: z-buffer, two materials per corner, painted eyes, swimming and skinned meshes.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib';
import { build } from 'esbuild';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Bundle some source modules for node: names -> file. */
export async function load(src) { const f = path.join(os.tmpdir(), 'soft-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.mjs'); await build({ stdin: { contents: `export * as THREE from 'three';\n` + src, resolveDir: process.cwd() }, bundle: true, format: 'esm', platform: 'node', outfile: f, logLevel: 'error', loader: { '.css': 'text' }, define: { __MUSIC_CODE__: '""' } }); const m = await import('file://' + f); fs.unlinkSync(f); return m; }
export const painter = (THREE) => {
  const v = new THREE.Vector3(), n = new THREE.Vector3(), a4 = new THREE.Vector3(), m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), L = new THREE.Vector3(), E = new THREE.Vector3();
  // the painted eye of the face shader, in short
  function eye(e0, e1, s, u, c1, c2, out) {
    const F0 = u.uF0.value, F1 = u.uF1.value, F2 = u.uF2.value, lk = u.uLook.value, lid = s < 0 ? F0.x : F0.y, bw = s < 0 ? F0.z : F0.w, R = Math.hypot(e0, e1), wide = Math.max(0, bw), an = Math.max(0, -bw), none = F2.w * s > 0.5, lx = e0 * s - lk.x * 0.3 + s * 0.05 + (none ? 9 : 0), ly = e1 - lk.y * 0.24 + 0.02, r = Math.hypot(lx, ly * 0.94), ri = (0.66 - 0.09 * wide) * F2.x;
    let g = [0.97, 0.955, 0.92], hi = 0; if (r < ri) { const t = step(-0.6, 0.42, ly); g = [c1.x, c1.y, c1.z].map((c) => (r > ri - 0.08 ? c * 0.12 : c * 2.2 + (c * 0.42 - c * 2.2) * t)); if (Math.hypot(lx * 1.06, ly * 0.92) < ri * 0.62) g = [0.006, 0.005, 0.012]; } if (Math.hypot(lx - 0.22, ly - 0.3) < 0.19 || Math.hypot(lx + 0.24, ly + 0.26) < 0.085) hi = 1;
    if (F1.z > 0.4 && !none) { const q = Math.atan2(ly, lx) / 6.2832; g = Math.abs((((r * 2.3 - q * s) % 1) + 1) % 1 - 0.5) > 0.27 ? [0.97, 0.95, 0.92] : [0.05, 0.03, 0.05]; hi = 0; }
    let up = 1.04 - lid * (1.72 + (lid > 0.9 ? 0.3 : 0)) + (1 - e0 * e0) * (-0.1 + 0.12 * lid) * (lid > 0.01 ? 1 : 0) + e0 * (an * 0.42 - wide * 0.05) - an * 0.34; const sm = Math.max(0, F1.y), lo = -1.06 + sm * 0.34 * (1 - 0.6 * wide) + sm * (1 - e0 * e0) * 0.2; up = Math.max(up, lo - 0.02);
    if (R + Math.max(0, e1) * 0.07 > 0.9) g = [0.015, 0.009, 0.014]; const on = e1 > up || e1 < lo; if (on) { g = [c2.x, c2.y, c2.z]; hi = 0; } if (R < 0.99 && Math.abs(e1 - up - 0.05) < 0.13 && (lid > 0.02 || an > 0.1)) g = [0.02, 0.012, 0.016]; if (lid > 0.9) { hi = 0; const j = Math.max(0, F1.y), t = step(0.15, 0.5, j), y = (-0.3 + 0.3 * e0 * e0) * (1 - t) + (0.22 - 0.62 * e0 * e0) * t; g = Math.abs(e1 - y) < 0.1 && Math.abs(e0) < 0.9 ? [0.02, 0.012, 0.016] : [c2.x, c2.y, c2.z]; }
    out[0] = g[0]; out[1] = g[1]; out[2] = g[2]; return hi;
  }
  return class Sheet {
    constructor(w, h, bg = [118, 128, 138]) { this.w = w; this.h = h; this.c = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h * 3; i++) this.c[i] = bg[i % 3]; this.z = new Float32Array(w * h).fill(1e9); }
    /** Draw everything seen under root into a square at x0, y0. */
    draw(root, cam, x0, y0, W, light = [-0.4, 0.7, -0.6]) { root.updateMatrixWorld(true); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); L.set(...light).normalize(); E.setFromMatrixPosition(cam.matrixWorld); const late = [], go = (o) => { if (!o.visible) return; if (o.isMesh) (o.material.transparent ? late : [0]).push(o) && !o.material.transparent && this.mesh(o, cam, x0, y0, W); o.children.forEach(go); }; go(root); for (const o of late) this.mesh(o, cam, x0, y0, W); }
    mesh(o, cam, x0, y0, W) {
      const g = o.geometry, A = g.attributes, N = A.position.count, u = o.material.uniforms, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), X = new Float32Array(N * 3), basic = !u?.uPA, bc = basic && [o.material.color.r, o.material.color.g, o.material.color.b], op = o.material.transparent ? o.material.opacity : 1, inst = o.isInstancedMesh ? o.count : 1, D = o.material.defines || {}, swim = D.SWIM !== undefined && u.uSwim.value, bend = swim && u.uBend.value, face = D.FACE !== undefined, fill = u?.uFill?.value > 1.5 ? u.uFill.value : 0;
      for (let k = 0; k < inst; k++) {
        const M = o.matrixWorld.clone(); if (o.isInstancedMesh) { o.getMatrixAt(k, m4); M.multiply(m4); } n3.getNormalMatrix(M); m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const e = m4.elements.slice(); if (o.isSkinnedMesh) o.skeleton.update();
        for (let i = 0; i < N; i++) {
          v.fromBufferAttribute(A.position, i); n.fromBufferAttribute(A.normal, i);
          if (swim) { const q = Math.max(0, v.z - bend.w), a = swim.x - v.z * swim.w; v.x += Math.sin(a) * swim.y * q + bend.x * q * q * 0.5; v.y += Math.cos(a * 0.8 + 0.6) * swim.z * q + bend.y * q * q * 0.5; }
          if (face && u.uPB.value[A.aM.getX(i)].z === 12) { const s = v.x < 0 ? -1 : 1, b = s < 0 ? u.uF0.value.z : u.uF0.value.w, p = u.uBrowP.value, an = s * (b < 0 ? -b * 0.5 : -b * 0.12), dx = v.x - p.x * s, dy = v.y - p.y; v.x = p.x * s + dx * Math.cos(an) - dy * Math.sin(an); v.y = p.y + dx * Math.sin(an) + dy * Math.cos(an) + p.w * (b < 0 ? b * 0.45 : b); }
          if (o.isSkinnedMesh) { a4.copy(v).add(n); o.applyBoneTransform(i, v); o.applyBoneTransform(i, a4); n.copy(a4).sub(v); }
          v.applyMatrix4(M); n.applyMatrix3(n3).normalize(); P.set([v.x, v.y, v.z], i * 3); Q.set([n.x, n.y, n.z], i * 3); const iw = 1 / (e[3] * v.x + e[7] * v.y + e[11] * v.z + e[15]); X[i * 3] = ((e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12]) * iw * 0.5 + 0.5) * W; X[i * 3 + 1] = (0.5 - (e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13]) * iw * 0.5) * W; X[i * 3 + 2] = (e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14]) * iw;
        }
        const I = g.index ? g.index.array : Array.from({ length: N }, (_, i) => i), from = g.drawRange.start, to = Math.min(I.length, from + g.drawRange.count), gc = [0, 0, 0], tint = o.instanceColor ? [0, 1, 2].map((j) => o.instanceColor.array[k * 3 + j]) : null;
        for (let t = from; t < to; t += 3) {
          const a = I[t], b = I[t + 1], c = I[t + 2], ax = X[a * 3], ay = X[a * 3 + 1], bx = X[b * 3], by = X[b * 3 + 1], cx = X[c * 3], cy = X[c * 3 + 1], d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!(o.material.side === 2 ? d !== 0 : d < 0)) continue;
          const x1 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x2 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx))), y1 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), y2 = Math.min(W - 1, Math.floor(Math.max(ay, by, cy)));
          for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) {
            const p = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / d, q = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / d, r = 1 - p - q; if (p < 0 || q < 0 || r < 0) continue; const z = p * X[a * 3 + 2] + q * X[b * 3 + 2] + r * X[c * 3 + 2], w = (y0 + y) * this.w + x0 + x; if (z >= this.z[w]) continue; const mix = (T, j, s = 3) => p * T[a * s + j] + q * T[b * s + j] + r * T[c * s + j];
            let nx = mix(Q, 0), ny = mix(Q, 1), nz = mix(Q, 2); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; let R = 0.6, ao = 1, hi = 0, K = 0, m = 0;
            if (basic) { const cA = A.color; for (let j = 0; j < 3; j++) gc[j] = bc[j] * (cA ? p * cA.getComponent(a, j) + q * cA.getComponent(b, j) + r * cA.getComponent(c, j) : 1); R = o.material.roughness ?? 1; }
            else { const T = A.aM, s1 = T.getX(a), s2 = T.getY(a), dd = p * T.getZ(a) + q * T.getZ(b) + r * T.getZ(c) - 127.5, s = dd > 0 ? s2 : s1, C = u.uPA.value[s], B = u.uPB.value[s]; ao = (p * T.getW(a) + q * T.getW(b) + r * T.getW(c)) / 255; gc[0] = C.x; gc[1] = C.y; gc[2] = C.z; R = C.w; K = B.y; m = B.x; if (B.z === 5 && face) { hi = eye(p * A.uv.getX(a) + q * A.uv.getX(b) + r * A.uv.getX(c), p * A.uv.getY(a) + q * A.uv.getY(b) + r * A.uv.getY(c), A.position.getX(a) < 0 ? -1 : 1, u, u.uPA.value[s1], u.uPA.value[s2], gc); K = 1; } }
            if (tint) for (let j = 0; j < 3; j++) gc[j] *= tint[j];
            const vx = E.x - mix(P, 0), vy = E.y - mix(P, 1), vz = E.z - mix(P, 2), vl = Math.hypot(vx, vy, vz), hx = L.x + vx / vl, hy = L.y + vy / vl, hz = L.z + vz / vl, hl = Math.hypot(hx, hy, hz), nh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), nv = Math.max(0, (nx * vx + ny * vy + nz * vz) / vl), df = (0.75 * Math.max(0, nx * L.x + ny * L.y + nz * L.z) * (0.45 + 0.55 * ao) + (0.26 + 0.16 * ny) * ao), sp = (K * 0.55 * nh ** 260 + (1 - R) * 0.25 * nh ** 24) * ao + K * 0.09 * ao * (1 - nv) ** 3 * (1 + ny) + K * 0.05 * ao * step(0.1, 0.5, 2 * ny * nv - 0.3), up = m ? 0.35 + 0.9 * step(-0.2, 0.9, ny + nz * 0.2) : 1;
            this.z[w] = op < 1 ? this.z[w] : z; for (let j = 0; j < 3; j++) { const o1 = fill ? gc[j] * fill * nv : gc[j] * df * up + sp * (m ? gc[j] * 3 : 1) + hi * 0.9, i = w * 3 + j, q2 = 255 * Math.min(1, Math.pow(o1, 0.4545)); this.c[i] = op < 1 ? this.c[i] * (1 - op) + q2 * op : q2; }
          }
        }
      }
    }
    half() { const o = new this.constructor(this.w >> 1, this.h >> 1); for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) for (let j = 0; j < 3; j++) { const k = (y * 2 * this.w + x * 2) * 3 + j; o.c[(y * o.w + x) * 3 + j] = (this.c[k] + this.c[k + 3] + this.c[k + this.w * 3] + this.c[k + this.w * 3 + 3]) >> 2; } return o; }
    save(f) { const raw = Buffer.alloc(this.h * (this.w * 3 + 1)); for (let y = 0; y < this.h; y++) this.c.copy(raw, y * (this.w * 3 + 1) + 1, y * this.w * 3, (y + 1) * this.w * 3); const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(zlib.crc32(b) >>> 0, 4 + b.length); return o; }, H = Buffer.alloc(13); H.writeUInt32BE(this.w, 0); H.writeUInt32BE(this.h, 4); H[8] = 8; H[9] = 2; fs.writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', H), part('IDAT', zlib.deflateSync(raw)), part('IEND', Buffer.alloc(0))])); }
  };
};
/** Triangles and draw calls of what is visible under root. */
export function count(root) { let tris = 0, calls = 0, shadow = 0; const go = (o) => { if (!o.visible) return; if (o.isMesh) { const g = o.geometry, n = Math.min(g.drawRange.count, g.index ? g.index.count : g.attributes.position.count) / 3; tris += n * (o.isInstancedMesh ? o.count : 1); calls++; if (o.castShadow) shadow++; } o.children.forEach(go); }; go(root); return { tris: Math.round(tris), calls, shadow }; }
