// The road ribbon in every surface it has, its kerbs, and the sides you see from other parts of the course.
import * as THREE from 'three';
import { mod, lerp } from '../core.js';
import { LANE } from '../track.js';
import { roadMat, kerbMat } from './surfaces.js';
import { wind } from './shared.js';

// lamps: [{ s, X, x }] roadside lamps; each throws a warm pool on its own road at night.
export function buildRoad(track, { print, q, lamps, deck = 'asphalt' }) {
  const group = new THREE.Group(), L = track.N, f = track.f, o = {}, mats = {}; group.name = 'road';
  const matOf = (kind) => (mats[kind] ||= roadMat({ q, kind: kind === 'bore' ? 'wood' : kind, print, halfAttr: true, bore: kind === 'bore', length: L })), kerb = kerbMat({ q, print, stripe: 3.5 });
  const decks = { market: 'wood', leap: 'wood', high: 'tile', water: 'rock' };
  const kindAt = (s, X, br) => { const i = mod(Math.round(s), L); if (!X) return f.curl[i] > 0.012 ? 'bore' : typeof deck === 'function' ? deck(s) : deck; if (br.f.mud?.[i] > 0.3) return 'mud'; const d = br.id === 'moon' ? 'rock' : decks[br.kind]; return d && s > br.s0 + 9 && s < br.s1 - 9 ? d : 'asphalt'; };
  const lanes = [[0, L, 0, null], ...track.branches.map((b) => [b.s0, b.s1, b.n * LANE, b])];
  for (const [from, to, X, br] of lanes) {
    const F = track.F(X), rows = []; for (let s = from; ; s = Math.min(to, s + 2.5)) { rows.push(s); if (s >= to) break; }
    const pools = lamps.filter((l) => l.X === X), pool = (s, x) => { let v = 0; for (const l of pools) { const a = s - l.s; if (a > 18 || a < -18) continue; const d = a * a + (x - l.x) * (x - l.x); if (d < 300) v = Math.max(v, Math.exp(-d / 80)); } return v; };
    const floor = (s) => F.floor[mod(Math.round(s), L)];
    // strips: [columns, fn(t, wl, wr, ramp) -> [x, h, nx, nh, u]]
    const ribbon = (a, b, strips, mat, isRoad) => {
      const p = [], n = [], uv = [], hw = [], pl = [], ix = [];
      for (const [m, fn] of strips) {
        let prev = -1;
        for (let r = a; r <= b; r++) {
          const s = rows[r], i = mod(Math.round(s), L), solid = floor(s) || floor(s + 2), w = F.w[i], wl = track.val('wl', s, X), wr = track.val('wr', s, X), rm = F.ramp[Math.min(L - 1, Math.round(s)) % L], base = p.length / 3;
          for (let j = 0; j <= m; j++) { const c = fn(j / m, wl, wr, rm); track.at(s, X + c[0], c[1], o); p.push(o.x, o.y, o.z); n.push(o.ux * c[3] + o.rx * c[2], o.uy * c[3] + o.ry * c[2], o.uz * c[3] + o.rz * c[2]); uv.push(isRoad ? c[0] : c[4], s); if (isRoad) { hw.push(w); pl.push(pool(s, c[0])); } }
          if (prev >= 0 && solid && floor(s - 2)) for (let j = 0; j < m; j++) ix.push(prev + j, prev + j + 1, base + j, base + j, prev + j + 1, base + j + 1);
          prev = base;
        }
      }
      if (!ix.length) return; const g = new THREE.BufferGeometry(), A = (k, v, c) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, c)); A('position', p, 3); A('normal', n, 3); A('uv', uv, 2); if (isRoad) { A('aHalf', hw, 1); A('aPool', pl, 1); } g.setIndex(ix); g.computeBoundingSphere();
      const M = new THREE.Mesh(g, mat); M.receiveShadow = q > 0; M.name = isRoad ? 'road' : 'kerb'; if (!isRoad) M.userData.noCast = true; group.add(M); return M;
    };
    let a = 0; const cut = q > 1 ? 96 : 190, side = q > 1 ? 120 : 200; // rows per piece
    for (let r = 1; r < rows.length; r++) { const k = kindAt(rows[a] + 1, X, br); if (r < rows.length - 1 && r - a < cut && kindAt(rows[r] + 1, X, br) === k) continue; const m = k === 'bore' ? 22 : q ? (X ? 8 : 10) : X ? 4 : 6, M = ribbon(a, r, [[m, (t, wl, wr, rm) => [lerp(-wl, wr, t), rm, 0, 1, 0]]], matOf(k), true); if (M && k === 'asphalt') M.userData.noCast = !track.loops.some((l) => !X && rows[r] > l.s0 && rows[a] < l.s1) && F.py[mod(Math.round(rows[a]), L)] < 24; a = r; }
    for (a = 0; a < rows.length - 1; a += side) {
      let bent = false; for (let r = a; r <= Math.min(rows.length - 1, a + side) && !X; r++) if (f.curl[mod(Math.round(rows[r]), L)] > 0) bent = true;
      const strips = []; for (const sd of [-1, 1]) {
        const w = (wl, wr) => (sd > 0 ? wr : wl), prof = [[0, 0, -sd, 0.3, 0], [0.12, 0.34, -sd * 0.7, 0.8, 0.36], [0.62, 0.42, sd * 0.2, 1, 0.9], [0.8, 0.1, sd, 0.4, 1.3]];
        strips.push([3, (t, wl, wr, rm) => { const c = prof[Math.round(t * 3)]; return [sd * (w(wl, wr) + c[0]), rm + c[1], c[2], c[3], c[4]]; }], [1, (t, wl, wr, rm) => [sd * (w(wl, wr) + 0.8 - t * 0.3), rm + 0.1 - t * 1.9, sd, 0, 11 + t]]);
      }
      strips.push([bent ? 6 : 1, (t, wl, wr, rm) => [lerp(-wl - 0.5, wr + 0.5, t), Math.min(rm, 0) - 1.8, 0, -1, 13]]); ribbon(a, Math.min(rows.length - 1, a + side), strips, kerb, false);
    }
  }
  return group;
}

/* ---------- speed pads: a lacquer plate let into the road, with glowing arrows that run forward ---------- */
export function padGeo(track, pads) {
  const p = [], nr = [], uv = [], ix = [], o = {}, W = 2.7, L = 4.2; let n = 0;
  for (const q of pads) {
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) {
      const u = j / 2 - 1, v = i / 3 - 1; track.at(q.s + v * L, q.x + u * W, 0.07, o); p.push(o.x, o.y, o.z); nr.push(o.ux, o.uy, o.uz); uv.push(u, v);
      if (i < 6 && j < 4) { const a = n + i * 5 + j; ix.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); }
    } n += 35;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
export function padMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = wind.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPad;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPad=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPad; uniform float uTime; float padRim, padGlow;')
      .replace('#include <color_fragment>', `{ vec2 p=vPad, w=fwidth(p)+1e-4; float ex=(1.-abs(p.x))*2.7, ey=(1.-abs(p.y))*4.2, e=min(ex,ey), aa=max(w.x*2.7,w.y*4.2);
 padRim=smoothstep(-aa,aa,e-.06)*(1.-smoothstep(-aa,aa,e-.3));
 float y=p.y*4.2+abs(p.x)*2.7*.8, k=fract(y/2.8-uTime*1.6), f=clamp(aa/2.8*1.5,.01,.5);
 float on=smoothstep(0.,f,k)*(1.-smoothstep(.5,.5+f,k))*smoothstep(-aa,aa,ex-.52)*smoothstep(-aa,aa,ey-.42);
 padGlow=on; diffuseColor.rgb=mix(vec3(.02,.022,.06),vec3(.95,.58,.12),padRim)*(1.-on*.6); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.42,.28,padRim);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=padRim*.9;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=mix(vec3(1.,.2,.03),vec3(1.,.62,.1),smoothstep(-1.,1.,vPad.y))*padGlow*1.5+vec3(.9,.45,.08)*padRim*.12;');
  };
  m.customProgramCacheKey = () => 'pad'; m.name = 'pad'; return m;
}
