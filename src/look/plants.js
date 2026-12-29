// Vegetation, all from code: painted leaf and bark atlases, branch tubes and foliage cards,
// three levels of detail (near, mid, baked crossed cards), thick grass and drifting petals.
import * as THREE from 'three';
import { lampsLit } from './prints.js';
import { rng } from '../core.js';
import { wind } from './shared.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- textures
const BLOSSOM = 0, NEEDLE = 1, MAPLE = 2, FROND = 3, BAMBOO = 4, LEAF = 5, CAMELLIA = 6, AZALEA = 7, REED = 8, RICE = 9, FERN = 10, MOSS = 11, FLOWER = 13, PETAL = 14, SOLID = 15;

function leafShape(g, x, y, len, wid, a, fill, rib) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.35, -wid, len, 0); g.quadraticCurveTo(len * 0.35, wid, 0, 0); g.fill();
  if (rib) { g.strokeStyle = rib; g.lineWidth = Math.max(1, wid * 0.1); g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.85, 0); g.stroke(); }
  g.restore();
}
function bloom(g, x, y, r, a, outer, inner, heart) {
  g.save(); g.translate(x, y); g.rotate(a);
  for (let i = 0; i < 5; i++) {
    g.rotate(TAU / 5);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, inner); gr.addColorStop(0.75, outer);
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(r * 0.35, -r * 0.75, r * 1.05, -r * 0.55, r * 0.93, -r * 0.1); g.lineTo(r * 0.8, 0); g.lineTo(r * 0.93, r * 0.1);
    g.bezierCurveTo(r * 1.05, r * 0.55, r * 0.35, r * 0.75, 0, 0); g.fill();
  }
  g.fillStyle = heart; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(Math.cos(i * 1.05) * r * 0.22, Math.sin(i * 1.05) * r * 0.22, r * 0.07, 0, TAU); g.fill(); }
  g.restore();
}
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

// One painter per atlas cell, drawn in a 256 x 256 box. Cards are seen at any turn, so
// round clumps fill a circle; fronds, reeds and ferns grow from the bottom centre.
const PAINT = {
  [BLOSSOM](g, R) {
    const spot = () => { const a = R() * TAU, d = Math.sqrt(R()) * 100; return [128 + Math.cos(a) * d, 128 + Math.sin(a) * d]; };
    for (let i = 0; i < 26; i++) { const [x, y] = spot(); leafShape(g, x, y, R.range(18, 30), 7, R() * TAU, hsl(R.range(345, 358), 45, R.range(55, 68))); }
    for (let i = 0; i < 74; i++) { const [x, y] = spot(); bloom(g, x, y, R.range(13, 22), R() * TAU, hsl(R.range(338, 352), 92, R.range(80, 93)), hsl(342, 80, R.range(68, 78)), hsl(46, 90, 62)); }
  },
  [NEEDLE](g, R) {
    g.lineCap = 'round';
    for (let i = 0; i < 100; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * 88, x = 128 + Math.cos(a) * d * 1.05, y = 140 + Math.sin(a) * d * 0.8, l = R.range(24, 38), col = hsl(R.range(128, 168), R.range(30, 46), R.range(18, 40) - (y - 140) * 0.08);
      g.strokeStyle = col; g.lineWidth = 2.4;
      for (let k = 0; k < 17; k++) { const t = -Math.PI / 2 + (k / 16 - 0.5) * 3.6 + R.range(-0.08, 0.08); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l * 0.85); g.stroke(); }
    }
  },
  [MAPLE](g, R) {
    const one = (x, y, r, a, l) => {
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = hsl(40, 12, l); g.beginPath();
      const tips = [-2.5, -1.45, -0.7, 0, 0.7, 1.45, 2.5], len = [0.42, 0.68, 0.92, 1, 0.92, 0.68, 0.42];
      g.moveTo(0, 0);
      tips.forEach((t, i) => { if (i) { const m = (t + tips[i - 1]) / 2; g.lineTo(Math.cos(m) * r * 0.3, Math.sin(m) * r * 0.3); } g.lineTo(Math.cos(t - 0.17) * r * len[i] * 0.6, Math.sin(t - 0.17) * r * len[i] * 0.6); g.lineTo(Math.cos(t) * r * len[i], Math.sin(t) * r * len[i]); g.lineTo(Math.cos(t + 0.17) * r * len[i] * 0.6, Math.sin(t + 0.17) * r * len[i] * 0.6); });
      g.closePath(); g.fill(); g.strokeStyle = hsl(40, 20, l - 16); g.lineWidth = 1.4;
      for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(tips[i]) * r * len[i] * 0.75, Math.sin(tips[i]) * r * len[i] * 0.75); g.stroke(); }
      g.restore();
    };
    for (let i = 0; i < 52; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 96; one(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, R.range(22, 34), R() * TAU, R.range(62, 94)); }
  },
  [FROND](g, R) {
    // a cedar spray: rope-like twigs of short scales along a drooping stem
    g.lineCap = 'round';
    const twig = (x, y, a, l) => {
      for (let t = 0; t < 1; t += 0.07) {
        const px = x + Math.cos(a) * l * t, py = y + Math.sin(a) * l * t, s = 17 * (1 - t * 0.6);
        for (let k = -1; k <= 1; k += 2) leafShape(g, px, py, s, s * 0.26, a + k * 0.75, hsl(R.range(115, 145), R.range(30, 46), R.range(26, 46)));
      }
    };
    for (let i = 0; i < 9; i++) { const y = 244 - i * 25, l = 108 - i * 9; twig(128, y, -Math.PI / 2 - 1.05 + R.range(-0.15, 0.15), l); twig(128, y - 9, -Math.PI / 2 + 1.05 + R.range(-0.15, 0.15), l); }
    twig(128, 80, -Math.PI / 2, 66); twig(128, 250, -Math.PI / 2, 170);
  },
  [BAMBOO](g, R) {
    for (let i = 0; i < 15; i++) {
      const x = 128 + R.range(-55, 55), y = 118 + R.range(-60, 50);
      g.strokeStyle = hsl(75, 40, 42); g.lineWidth = 2.5; g.beginPath(); g.moveTo(128, 120); g.lineTo(x, y); g.stroke();
      const base = Math.PI / 2 + R.range(-1.1, 1.1);
      for (let k = 0; k < 4; k++) leafShape(g, x, y, R.range(72, 104), R.range(7, 10), base + (k - 1.5) * 0.42 + R.range(-0.2, 0.2), hsl(R.range(82, 118), R.range(44, 60), R.range(28, 50)), hsl(80, 50, 58));
    }
  },
  [LEAF](g, R) {
    for (let i = 0; i < 80; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * 90, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = R.range(30, 46), t = R() * TAU, li = R.range(24, 46);
      leafShape(g, x, y, l, l * 0.42, t, hsl(R.range(108, 140), R.range(38, 54), li), hsl(100, 40, li + 18));
    }
  },
  [CAMELLIA](g, R) {
    for (let i = 0; i < 9; i++) leafShape(g, 128, 128, R.range(92, 120), 34, i * 0.7 + R() * 0.3, hsl(R.range(125, 145), 45, R.range(20, 30)), hsl(110, 30, 45));
    bloom(g, 128, 128, 78, R(), '#d61f33', '#ff5a5c', '#ffd24a'); bloom(g, 128, 128, 44, 0.6, '#e8303f', '#a90f24', '#ffd24a');
    g.fillStyle = '#ffd54f'; for (let i = 0; i < 26; i++) { const a = R() * TAU, d = R() * 17; g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 4, 0, TAU); g.fill(); }
  },
  [AZALEA](g, R) {
    for (let i = 0; i < 34; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 88; leafShape(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, R.range(24, 36), 11, R() * TAU, hsl(120, 40, R.range(26, 40))); }
    for (let i = 0; i < 34; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 90; bloom(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, R.range(20, 30), R() * TAU, hsl(R.range(325, 345), 82, R.range(56, 70)), hsl(330, 80, 44), hsl(320, 60, 30)); }
  },
  [REED](g, R) {
    const blade = (x0, x1, y1, w, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x0 - w, 256); g.quadraticCurveTo(x0 - w * 0.6, 130, x1, y1); g.quadraticCurveTo(x0 + w * 0.8, 140, x0 + w, 256); g.fill(); };
    for (let i = 0; i < 26; i++) blade(128 + R.range(-40, 40), 128 + R.range(-112, 112), R.range(20, 130), R.range(5, 8), hsl(R.range(62, 95), R.range(38, 52), R.range(34, 58)));
    for (let i = 0; i < 5; i++) { const x = 128 + R.range(-60, 60), y = R.range(14, 60); g.strokeStyle = '#a89a5a'; g.lineWidth = 3; g.beginPath(); g.moveTo(128 + (x - 128) * 0.3, 256); g.lineTo(x, y); g.stroke(); leafShape(g, x, y + 22, 44, 9, -Math.PI / 2, '#8a5a34'); }
  },
  [RICE](g, R) {
    g.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const x0 = 128 + R.range(-28, 28), x1 = 128 + R.range(-105, 105), y1 = R.range(30, 150);
      g.strokeStyle = hsl(R.range(58, 92), R.range(50, 66), R.range(40, 62)); g.lineWidth = R.range(3, 5);
      g.beginPath(); g.moveTo(x0, 256); g.quadraticCurveTo((x0 + x1) / 2, y1 - 40, x1, y1 + R.range(0, 30)); g.stroke();
      if (i % 3 === 0) for (let k = 0; k < 8; k++) leafShape(g, x1 + R.range(-6, 6), y1 + k * 5, 11, 4, Math.PI / 2 + R.range(-0.5, 0.5), hsl(46, 78, R.range(55, 68)));
    }
  },
  [FERN](g, R) {
    g.strokeStyle = '#5d7d33'; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 256); g.lineTo(128, 14); g.stroke();
    for (let i = 0; i < 17; i++) {
      const y = 232 - i * 13, l = 96 * Math.sin((i + 3) / 22 * Math.PI), col = hsl(R.range(88, 112), R.range(45, 58), R.range(32, 48));
      leafShape(g, 128, y, l, 11, -0.35, col, '#8fae55'); leafShape(g, 128, y, l, 11, Math.PI + 0.35, col, '#8fae55');
    }
    leafShape(g, 128, 36, 30, 9, -Math.PI / 2, '#6f9a3a');
  },
  [MOSS](g, R) {
    g.fillStyle = '#4d6b2a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { g.fillStyle = hsl(R.range(70, 110), R.range(40, 60), R.range(22, 48)); g.beginPath(); g.arc(R() * 256, R() * 256, R.range(1.5, 5), 0, TAU); g.fill(); }
  },
  [FLOWER](g, R) { bloom(g, 128, 128, 104, R(), '#ffffff', '#f2efe4', '#f6b51e'); g.fillStyle = '#f6b51e'; g.beginPath(); g.arc(128, 128, 24, 0, TAU); g.fill(); },
  [PETAL](g) { const gr = g.createLinearGradient(40, 0, 220, 0); gr.addColorStop(0, '#ff9ab8'); gr.addColorStop(1, '#ffe4ec'); g.fillStyle = gr; g.beginPath(); g.moveTo(30, 128); g.bezierCurveTo(90, 30, 190, 40, 236, 108); g.lineTo(210, 128); g.lineTo(236, 148); g.bezierCurveTo(190, 216, 90, 226, 30, 128); g.fill(); },
  [SOLID](g) { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); },
};

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }

// Mip chain that keeps cut-out coverage: colour is alpha weighted and alpha is boosted per level,
// so distant foliage does not thin out or grow dark fringes.
function cutoutTexture(img, w, h) {
  const d0 = new Uint8Array(img.data.buffer.slice(0));
  const cw = w / 4;
  for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
    let r = 0, g = 0, b = 0, n = 0;
    const each = (f) => { for (let y = cy * cw; y < (cy + 1) * cw; y++) for (let x = cx * cw; x < (cx + 1) * cw; x++) f((y * w + x) * 4); };
    each((i) => { if (d0[i + 3] > 200) { r += d0[i]; g += d0[i + 1]; b += d0[i + 2]; n++; } });
    if (n) each((i) => { if (d0[i + 3] < 8) { d0[i] = r / n; d0[i + 1] = g / n; d0[i + 2] = b / n; } });
  }
  const mips = [{ data: d0, width: w, height: h }];
  let prev = d0, pw = w, ph = h, level = 0, soft = null;
  while (pw > 1 || ph > 1) {
    const nw = Math.max(1, pw >> 1), nh = Math.max(1, ph >> 1), src = soft || prev, raw = new Uint8Array(nw * nh * 4), out = new Uint8Array(nw * nh * 4);
    level++;
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      let r = 0, g = 0, b = 0, a = 0, wt = 0;
      for (let k = 0; k < 4; k++) { const i = (Math.min(ph - 1, y * 2 + (k >> 1)) * pw + Math.min(pw - 1, x * 2 + (k & 1))) * 4, al = src[i + 3] + 1; r += src[i] * al; g += src[i + 1] * al; b += src[i + 2] * al; a += src[i + 3]; wt += al; }
      const o = (y * nw + x) * 4; raw[o] = out[o] = r / wt; raw[o + 1] = out[o + 1] = g / wt; raw[o + 2] = out[o + 2] = b / wt; raw[o + 3] = a / 4; out[o + 3] = Math.min(255, (a / 4) * (1 + Math.min(level, 4) * 0.22));
    }
    mips.push({ data: out, width: nw, height: nh });
    soft = raw; prev = out; pw = nw; ph = nh;
  }
  const t = new THREE.DataTexture(d0, w, h, THREE.RGBAFormat);
  t.mipmaps = mips; t.generateMipmaps = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

function leafAtlas(q) {
  const S = q > 0 ? 256 : 128, [, g] = canvas(S * 4, S * 4), R = rng(91);
  for (let i = 0; i < 16; i++) {
    if (!PAINT[i]) continue;
    g.save(); g.translate((i % 4) * S, Math.floor(i / 4) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); g.scale(S / 256, S / 256); PAINT[i](g, R); g.restore();
  }
  return cutoutTexture(g.getImageData(0, 0, S * 4, S * 4), S * 4, S * 4);
}

// Bark: four columns (cherry, pine, cedar, bamboo), each tiles around and along the branch.
function barkAtlas(q) {
  const W = q > 0 ? 512 : 256, H = W, cw = W / 4, [c, g] = canvas(W, H), R = rng(17), k = W / 512;
  const col = (i, base, f) => { g.save(); g.beginPath(); g.rect(i * cw, 0, cw, H); g.clip(); g.fillStyle = base; g.fillRect(i * cw, 0, cw, H); f((x, y, w, h, fill) => { g.fillStyle = fill; for (const dx of [-cw, 0, cw]) for (const dy of [-H, 0, H]) { g.beginPath(); g.ellipse(i * cw + x + dx, y + dy, w, h, 0, 0, TAU); g.fill(); } }); g.restore(); };
  col(0, '#8a6a64', (e) => { for (let i = 0; i < 260; i++) e(R() * cw, R() * H, R.range(2, 7) * k, R.range(12, 50) * k, hsl(R.range(345, 380), 18, R.range(30, 52))); for (let i = 0; i < 80; i++) e(R() * cw, R() * H, R.range(5, 17) * k, R.range(1.2, 2.4) * k, hsl(20, 26, R.range(54, 66))); });
  col(1, '#46342e', (e) => { for (let i = 0; i < 230; i++) { const x = R() * cw, y = R() * H, w = R.range(8, 17) * k, h = R.range(14, 34) * k; e(x, y, w, h, hsl(R.range(10, 28), R.range(14, 28), R.range(28, 48))); e(x - 2 * k, y - 3 * k, w * 0.6, h * 0.6, hsl(22, 20, R.range(40, 58))); } });
  col(2, '#8e5c44', (e) => { for (let i = 0; i < 420; i++) e(R() * cw, R() * H, R.range(1, 4) * k, R.range(25, 90) * k, hsl(R.range(14, 26), R.range(30, 45), R.range(18, 54))); });
  col(3, '#b9c98a', (e) => {
    for (let i = 0; i < 90; i++) e(R() * cw, R() * H, R.range(1, 2.5) * k, R.range(30, 100) * k, hsl(R.range(65, 90), 36, R.range(52, 76)));
    g.fillStyle = '#6f7a3e'; g.fillRect(3 * cw, 0, cw, 9 * k); g.fillStyle = '#eef0d4'; g.fillRect(3 * cw, 9 * k, cw, 7 * k); g.fillStyle = 'rgba(70,80,35,.35)'; g.fillRect(3 * cw, H - 26 * k, cw, 26 * k);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- geometry
class Build {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.w = []; this.i = []; }
  vert(p, n, u, v, col, shade, sway, flut) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(col.r * shade, col.g * shade, col.b * shade); this.w.push(sway, flut); return this.p.length / 3 - 1; }
  geometry() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.w, 2)); g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
const cellUV = (cell) => [(cell % 4) * 0.25 + 0.002, Math.floor(cell / 4) * 0.25 + 0.002, 0.246];

// A foliage card: centre o, half axes a (right) and b (up), bent in the middle when bend != 0.
function card(B, cell, o, a, b, normal, col, shade0, shade1, sway, flut, bend) {
  const [u0, v0, s] = cellUV(cell), rows = bend ? 3 : 2, face = V().crossVectors(a, b).normalize(), first = B.p.length / 3;
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1), y = t * 2 - 1, sh = shade0 + (shade1 - shade0) * t;
    for (let i = 0; i < 2; i++) {
      const p = V().copy(o).addScaledVector(a, i * 2 - 1).addScaledVector(b, y);
      if (bend) p.addScaledVector(face, bend * (j === 1 ? 1 : 0));
      // row 0 is the foot of the painted cell (large v in canvas space)
      B.vert(p, normal, u0 + i * s, v0 + (1 - t) * s, col, sh, sway, flut);
    }
  }
  for (let j = 0; j < rows - 1; j++) { const k = first + j * 2; B.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
}

// Tapering tube through control points; column is the bark strip.
function tube(B, pts, r0, r1, sides, segs, column, col, sway0, sway1) {
  const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts) : new THREE.LineCurve3(pts[0], pts[1]);
  const fr = curve.computeFrenetFrames(segs, false), len = curve.getLength(), first = B.p.length / 3, p = V(), n = V();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; curve.getPointAt(t, p);
    let r = r0 + (r1 - r0) * t; if (pts[0].y < 0.05) r *= 1 + 0.3 * Math.pow(Math.max(0, 1 - (t * len) / 1.3), 2); // root flare
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU; n.set(0, 0, 0).addScaledVector(fr.normals[i], Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      B.vert(V().copy(p).addScaledVector(n, r), n, column * 0.25 + 0.004 + (j / sides) * 0.242, (t * len) / (column === 3 ? 1.1 : 2.2), col, i === 0 && pts[0].y < 0.05 ? 0.74 : 0.85 + 0.25 * Math.max(0, n.y), sway0 + (sway1 - sway0) * t, 0);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) { const a = first + i * (sides + 1) + j, b = a + sides + 1; B.i.push(a, a + 1, b + 1, a, b + 1, b); }
}

// A plant under construction. lod 0 near, 1 mid. Shapes use one seed for both levels.
class Plant {
  constructor(lod, q, seed) { this.lod = lod; this.q = q; this.bark = new Build(); this.leaf = new Build(); this.R = rng(seed); this.S = rng(seed + 977); this.center = V(0, 5, 0); }
  branch(pts, r0, r1, column, col, major = true, sway0 = 0, sway1 = 0.25) {
    if (this.lod && !major) return;
    const q2 = this.q > 1, sides = this.lod ? 4 : r0 > 0.2 ? (q2 ? 9 : 7) : r0 > 0.09 ? 6 : q2 ? 5 : 4;
    const segs = pts.length > 2 ? (this.lod ? pts.length - 1 : (pts.length - 1) * (q2 ? 3 : 2)) : 1;
    tube(this.bark, pts, r0, r1, sides, segs, column, col, sway0, sway1);
  }
  // A cloud of foliage cards inside an ellipsoid.
  clump(c, rx, ry, rz, o) {
    const R = this.S, { cell, n, size, cols, sway = 0.6, flut = 1, flat = 0, under = 0.55, keepMid = 0.24, tall = 1 } = o;
    const count = Math.max(2, Math.round(n * (this.lod ? keepMid : this.q > 1 ? 1 : this.q > 0 ? 0.6 : 0.45)));
    const grow = Math.min(2.4, Math.sqrt(n / count) * (this.lod ? 0.95 : 0.9));
    const out = V().subVectors(c, this.center).normalize();
    for (let i = 0; i < count; i++) {
      const d = V(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); while (d.lengthSq() > 1) d.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1);
      const rad = Math.pow(d.length(), 0.45); d.normalize();
      const p = V(c.x + d.x * rx * rad, c.y + d.y * ry * rad, c.z + d.z * rz * rad);
      // normal bent outward from clump and crown so the mass is lit like a soft volume
      const nor = V(d.x, d.y * 0.8 + 0.35, d.z).addScaledVector(out, 0.8).normalize();
      const face = flat ? V(d.x * 0.5 + R.range(-0.4, 0.4), 1.2 - flat * 0.2 + R.range(-0.3, 0.3), d.z * 0.5 + R.range(-0.4, 0.4)) : V().copy(d).add(V(R.range(-0.7, 0.7), R.range(-0.7, 0.7), R.range(-0.7, 0.7)));
      face.normalize();
      const a = V().crossVectors(Math.abs(face.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0), face).normalize(), b = V().crossVectors(face, a);
      const spin = R.range(-0.6, 0.6) + (flat ? R() * TAU : 0), s = size * grow * R.range(0.8, 1.2) * 0.5;
      const ax = V().copy(a).multiplyScalar(Math.cos(spin)).addScaledVector(b, Math.sin(spin)), bx = V().copy(b).multiplyScalar(Math.cos(spin)).addScaledVector(a, -Math.sin(spin));
      const h = THREE.MathUtils.clamp((d.y * rad + 1) / 2, 0, 1), shade = (under + (1.12 - under) * h) * (0.78 + 0.26 * rad) * R.range(0.92, 1.08);
      card(this.leaf, cell, p, ax.multiplyScalar(s), bx.multiplyScalar(s * tall), nor, R.pick(cols), shade * 0.96, shade * 1.04, sway, flut, 0);
    }
  }
  // One geometry, so one draw call: bark keeps its own texture by carrying u + 2, which every sampler clamps to the solid cell.
  result() {
    const A = this.leaf, B = this.bark, first = A.p.length / 3;
    for (let i = 0; i < B.u.length; i += 2) A.u.push(B.u[i] + 2, B.u[i + 1]);
    for (const k of ['p', 'n', 'c', 'w']) for (const v of B[k]) A[k].push(v);
    for (const v of B.i) A.i.push(v + first);
    return A.geometry();
  }
}

const WHITE = C(0xffffff);
const tints = (...h) => h.map(C);

const SPECIES = {
  cherry(P, print) {
    const R = P.R, winter = print === 'winter', wood = C(0xd9c4c0);
    P.center.set(0, 4.6, 0);
    const fork = V(0.25, 2.4, -0.1);
    P.branch([V(0, 0, 0), V(-0.22, 0.9, 0.12), V(0.12, 1.7, 0.1), fork], 0.46, 0.3, 0, wood, true, 0, 0.03);
    const cols = winter ? tints(0xffffff, 0xf2f4ff) : tints(0xffffff, 0xffe2ec, 0xffc0d6, 0xfff4f4, 0xffd4e4);
    const puff = (p, r) => P.clump(p, r, r * 0.68, r, { cell: BLOSSOM, n: winter ? 14 : Math.round(31 * r * r), size: winter ? 0.6 : 0.92, cols, under: 0.5, sway: 0.5, flut: 0.6 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + R.range(-0.3, 0.3), reach = i % 2 ? R.range(2.2, 2.9) : R.range(3, 3.9), top = i % 2 ? R.range(5.6, 6.5) : R.range(4.1, 5);
      const mid = V(Math.cos(a) * reach * 0.45, 2.6 + (top - 2.6) * R.range(0.55, 0.8), Math.sin(a) * reach * 0.45);
      const end = V(Math.cos(a) * reach, top, Math.sin(a) * reach);
      P.branch([V(fork.x * 0.8, fork.y - 0.3 + i * 0.07, fork.z), mid, end], 0.23, 0.05, 0, wood, true, 0.03, 0.3);
      const a2 = a + R.range(0.5, 0.9) * (R() < 0.5 ? -1 : 1), tip = V(mid.x + Math.cos(a2) * 1.5, mid.y + R.range(0.4, 1.3), mid.z + Math.sin(a2) * 1.5);
      P.branch([mid, V().addVectors(mid, tip).multiplyScalar(0.5).add(V(0, 0.3, 0)), tip], 0.08, 0.025, 0, wood, false, 0.1, 0.35);
      puff(end, R.range(1.2, 1.55)); puff(tip, R.range(0.95, 1.25));
      puff(V((mid.x + end.x) / 2, (mid.y + end.y) / 2 + 0.55, (mid.z + end.z) / 2), R.range(0.9, 1.15));
    }
    puff(V(0.2, 6.6, 0), 1.5); puff(V(-0.8, 5.4, 0.6), 1.3);
  },
  pine(P) {
    const R = P.R, wood = C(0xdcb8a8);
    P.center.set(0.3, 5.5, 0);
    const trunk = [V(0, 0, 0), V(0.75, 2.4, 0.1), V(0.15, 4.8, -0.2), V(0.7, 7.1, 0.15), V(0.35, 9.3, 0)];
    P.branch(trunk, 0.42, 0.1, 1, wood, true, 0, 0.12);
    const curve = new THREE.CatmullRomCurve3(trunk);
    const cols = tints(0xd8ecdc, 0xb8d4c8, 0xe4f0c8);
    const pad = (p, r) => {
      P.clump(p, r, r * 0.26, r * 0.82, { cell: NEEDLE, n: Math.round(21 * r * r) + 6, size: 0.95, cols, flat: 1, under: 0.42, sway: 0.25, flut: 0.3, keepMid: 0.3 });
      P.clump(V(p.x, p.y + 0.12, p.z), r * 0.85, r * 0.24, r * 0.72, { cell: NEEDLE, n: Math.round(9 * r * r) + 4, size: 0.72, cols, under: 0.75, sway: 0.25, flut: 0.3, keepMid: 0.2 });
    };
    const tiers = [[0.34, 3.4, 2.1, 0.3], [0.46, 3.0, 1.85, 3.5], [0.57, 2.7, 1.75, 1.7], [0.67, 2.5, 1.55, 4.9], [0.77, 1.9, 1.4, 0.2], [0.85, 1.6, 1.25, 2.8]];
    for (const [t, reach, r, a] of tiers) {
      const s = curve.getPoint(t), end = V(s.x + Math.cos(a) * reach, s.y + R.range(0.1, 0.55), s.z + Math.sin(a) * reach);
      P.branch([s, V((s.x + end.x) / 2, s.y - 0.15, (s.z + end.z) / 2), end], 0.14, 0.04, 1, wood, true, 0.06, 0.2);
      pad(V(end.x, end.y + 0.22, end.z), r);
      const a2 = a + 0.95, side = V(s.x + Math.cos(a2) * reach * 0.62, end.y + 0.1, s.z + Math.sin(a2) * reach * 0.62);
      P.branch([s, side], 0.08, 0.03, 1, wood, false, 0.06, 0.2);
      pad(V(side.x, side.y + 0.2, side.z), r * 0.66);
    }
    pad(V(0.35, 9.55, 0), 1.45); pad(V(-0.4, 8.9, 0.5), 1.0);
  },
  maple(P, print, orange) {
    const R = P.R, wood = C(0xdccabc), winter = print === 'winter';
    P.center.set(0, 4, 0);
    const cols = winter ? tints(0xffffff, 0xeef0fa) : orange ? tints(0xff8a1c, 0xffb02a, 0xf25a14, 0xffc93a) : tints(0xd8221a, 0xf0381c, 0xb51423, 0xff5a1e);
    const fork = V(0, 1.3, 0);
    P.branch([V(0, 0, 0), V(0.1, 0.7, 0), fork], 0.33, 0.25, 0, wood, true, 0, 0.02);
    P.branch([fork, V(-0.12, 3, 0.08), V(0.05, 4.9, 0)], 0.25, 0.04, 0, wood, true, 0.02, 0.25);
    const puff = (p, r) => P.clump(p, r, r * 0.46, r, { cell: MAPLE, n: winter ? 14 : Math.round(40 * r * r), size: 0.96, cols, flat: 0.6, under: 0.55, sway: 0.55, flut: 0.9 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + R.range(-0.3, 0.3), reach = R.range(2.2, 3.2), top = i % 2 ? R.range(4.8, 5.6) : R.range(3.6, 4.4);
      const mid = V(Math.cos(a) * reach * 0.35, top * 0.68, Math.sin(a) * reach * 0.35), end = V(Math.cos(a) * reach, top, Math.sin(a) * reach);
      P.branch([V(0, 1.05 + i * 0.09, 0), mid, end], 0.19, 0.035, 0, wood, true, 0.02, 0.3);
      const a2 = a + R.range(0.6, 1), tip = V(mid.x + Math.cos(a2) * 1.6, mid.y + 0.4, mid.z + Math.sin(a2) * 1.6);
      P.branch([mid, tip], 0.07, 0.025, 0, wood, false, 0.1, 0.3);
      puff(end, R.range(1.25, 1.6)); puff(tip, R.range(1, 1.3)); puff(V(mid.x * 1.3, mid.y + 1.1, mid.z * 1.3), R.range(1, 1.3));
    }
    puff(V(0, 5.9, 0), 1.55);
  },
  cedar(P) {
    const R = P.S, wood = C(0xd0a590);
    P.center.set(0, 9, 0);
    P.branch([V(0, 0, 0), V(0.08, 6, 0), V(-0.05, 12, 0.05), V(0, 17, 0)], 0.55, 0.06, 2, wood, true, 0, 0.08);
    const cols = tints(0xa8c8b0, 0xc4d8a8, 0x8cb4a8);
    const tiers = P.lod ? 9 : P.q > 1 ? 28 : 19, per = P.lod ? 5 : P.q > 1 ? 11 : 8;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), y = 3.4 + t * 13, reach = Math.pow(1 - t, 0.8) * 3.6 + 0.8 + R.range(-0.25, 0.25);
      for (let k = 0; k < per; k++) {
        const a = (k / per) * TAU + i * 2.4 + R.range(-0.25, 0.25), dir = V(Math.cos(a), R.range(-0.5, -0.22), Math.sin(a)).normalize(), side = V(-Math.sin(a), 0, Math.cos(a));
        const len = reach * R.range(0.8, 1.15), o = V(0, y + R.range(-0.3, 0.3), 0).addScaledVector(dir, len * 0.55), wid = Math.min(1.65, 0.55 + len * 0.34) * (P.lod ? 1.5 : 1);
        const nor = V(Math.cos(a), 0.75, Math.sin(a)).normalize(), sh = 0.6 + 0.45 * t + R.range(-0.08, 0.08), col = R.pick(cols);
        card(P.leaf, FROND, o, side.clone().multiplyScalar(wid), dir.clone().multiplyScalar(len * 0.6), nor, col, sh * 0.62, sh * 1.15, 0.15 + t * 0.25, 0.4, P.lod ? 0 : len * 0.12);
        if (!P.lod && (k + i) % 2 === 0) card(P.leaf, FROND, V(o.x * 0.7, o.y + 0.25, o.z * 0.7), side.clone().multiplyScalar(wid * 0.25).add(V(0, wid * 0.55, 0)), dir.clone().multiplyScalar(len * 0.45), nor, col, sh * 0.55, sh, 0.15, 0.4, 0);
      }
    }
    for (let k = 0; k < 3; k++) { const a = k * 1.047; card(P.leaf, FROND, V(0, 10, 0), V(Math.cos(a) * 3, 0, Math.sin(a) * 3), V(0, 7.6, 0), V(-Math.sin(a), 0.5, Math.cos(a)).normalize(), cols[2], 0.35, 0.8, 0.12, 0.2, 0); }
    for (let k = 0; k < 4; k++) card(P.leaf, FROND, V(0, 17, 0), V(Math.cos(k * 0.8) * 0.55, 0, Math.sin(k * 0.8) * 0.55), V(0, 1.1, 0), V(Math.sin(k * 0.8), 0.6, -Math.cos(k * 0.8)).normalize(), cols[1], 0.8, 1.15, 0.45, 0.4, 0);
  },
  bamboo(P, print) {
    const R = P.R, S = P.S, winter = print === 'winter';
    P.center.set(0, 8, 0);
    const stems = P.lod ? 9 : P.q > 1 ? 13 : 11, cols = tints(0xf0f4e0, 0xd4ecac, 0xb0d4b4);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, d = 0.25 + Math.sqrt(i / 13) * 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d, h = R.range(8.6, 13), lean = R.range(0.5, 1.5), col = R.pick([C(0xc4e08a), C(0xa8d476), C(0xe0e890)]);
      const at = (t) => V(x + Math.cos(a) * lean * t * t * 1.4, h * t - t * t * t * 0.5, z + Math.sin(a) * lean * t * t * 1.4);
      const leaves = [];
      for (let k = 0; k < 7; k++) { const t = 0.46 + k * 0.088 + R.range(-0.03, 0.03), c = at(Math.min(t, 1)), a2 = R() * TAU, off = k === 6 ? 0 : R.range(0.35, 0.8); leaves.push([V(c.x + Math.cos(a2) * off, c.y + R.range(-0.2, 0.2), c.z + Math.sin(a2) * off), k]); }
      if (i >= stems) continue;
      P.branch([at(0), at(0.33), at(0.66), at(1)], R.range(0.15, 0.2), 0.035, 3, col, true, 0, 0.8);
      for (const [p, k] of leaves) P.clump(p, 0.7, 0.5, 0.7, { cell: BAMBOO, n: winter ? 4 : 9, size: 1.18 - k * 0.05, cols, sway: 0.45 + k * 0.07, flut: 1.2, under: 0.45, keepMid: 0.24 });
    }
  },
  camellia(P, print) {
    const R = P.R, winter = print === 'winter';
    P.center.set(0, 0.5, 0);
    const parts = [[0, 0.95, 0, 0.8], [0.55, 0.68, 0.2, 0.6], [-0.5, 0.65, -0.15, 0.62], [0.05, 0.6, -0.55, 0.55], [-0.1, 0.62, 0.55, 0.55]];
    for (const [x, y, z, r] of parts) {
      P.clump(V(x, y, z), r, r * 0.95, r, { cell: LEAF, n: Math.round(95 * r * r), size: 0.44, cols: tints(0xc4dcc0, 0xffffff, 0xa0c4a8), under: 0.38, sway: 0.1, flut: 0.3, keepMid: 0.22 });
      if (!winter || r > 0.6) P.clump(V(x, y + 0.04, z), r * 1.08, r * 1.02, r * 1.08, { cell: CAMELLIA, n: Math.round(12 * r * r), size: 0.42 + R() * 0.02, cols: [WHITE], under: 0.85, sway: 0.1, flut: 0.3, keepMid: 0.4 });
    }
  },
  azalea(P, print) {
    P.center.set(0, 0.1, 0);
    const cell = print === 'winter' ? LEAF : AZALEA;
    for (const [x, y, z, r, c] of [[0, 0.52, 0, 0.92, 0xffffff], [0.85, 0.36, 0.25, 0.6, 0xffc8f0], [-0.8, 0.38, -0.15, 0.66, 0xffffff], [0.15, 0.3, -0.7, 0.52, 0xffe0e0]]) {
      P.clump(V(x, y, z), r, r * 0.66, r, { cell, n: Math.round(95 * r * r), size: 0.45, cols: [C(c)], under: 0.55, sway: 0.08, flut: 0.3 });
    }
  },
  tea(P) {
    // a clipped hedge 2.4 m long, lengthwise along x; chain them for rows
    const R = P.S, cols = tints(0xd8ff98, 0xf0ffb0, 0xb8ec90);
    for (let x = -0.8; x <= 0.81; x += 0.8) {
      P.center.set(x, 0, 0);
      const n = P.lod ? 16 : P.q > 1 ? 85 : 55, s = P.lod ? 0.8 : 0.4;
      for (let i = 0; i < n; i++) {
        const a = R() * Math.PI, u = R.range(-0.5, 0.5), nor = V(u * 0.35, Math.sin(a) * 0.9 + 0.3, Math.cos(a)).normalize();
        const p = V(x + u * 0.95, 0.12 + Math.pow(Math.sin(a), 0.6) * 0.92, Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.6) * 0.66);
        const t = V().crossVectors(Math.abs(nor.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), nor).normalize(), b = V().crossVectors(nor, t), sp = R() * TAU;
        const ax = t.clone().multiplyScalar(Math.cos(sp)).addScaledVector(b, Math.sin(sp)).multiplyScalar(s / 2), bx = b.clone().multiplyScalar(Math.cos(sp)).addScaledVector(t, -Math.sin(sp)).addScaledVector(nor, 0.25).multiplyScalar(s / 2);
        const sh = (0.45 + 0.65 * (p.y / 1.05)) * R.range(0.9, 1.1);
        card(P.leaf, LEAF, p, ax, bx, nor, R.pick(cols), sh, sh, 0.04, 0.2, 0);
      }
    }
  },
  reeds(P) {
    const R = P.S, n = P.lod ? 4 : 13;
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * 0.75, y = R() * TAU, h = R.range(1.4, 2.4), w = P.lod ? 0.85 : 0.55, x = Math.cos(a) * d, z = Math.sin(a) * d;
      card(P.leaf, REED, V(x, h / 2 - 0.05, z), V(Math.cos(y) * w, 0, Math.sin(y) * w), V(Math.cos(a) * 0.12, h / 2, Math.sin(a) * 0.12), V(Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4).normalize(), C(R.pick([0xffffff, 0xffe8b0, 0xe0f4c0])), 0.5, 1.15, 0, 0, 0);
    }
    swayUp(P.leaf, 0.35);
  },
  rice(P) {
    // a 3 x 3 m planting of tufts in rows
    const R = P.S, step = P.lod ? 1.2 : 0.6;
    for (let x = -1.2; x <= 1.21; x += step) for (let z = -1.2; z <= 1.21; z += step) {
      const h = R.range(0.6, 0.82), y = R() * Math.PI, w = P.lod ? 0.55 : 0.32, p = V(x + R.range(-0.08, 0.08), h / 2 - 0.02, z + R.range(-0.08, 0.08));
      for (let k = 0; k < (P.lod ? 1 : 2); k++) card(P.leaf, RICE, p, V(Math.cos(y + k * 1.57) * w, 0, Math.sin(y + k * 1.57) * w), V(0, h / 2, 0), V(0, 1, 0), C(R.pick([0xffffff, 0xfff0b8])), 0.55, 1.15, 0, 0, 0);
    }
    swayUp(P.leaf, 0.2);
  },
  fern(P) {
    const R = P.S, n = P.lod ? 5 : 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R.range(-0.2, 0.2), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x), len = R.range(1, 1.5), w = (P.lod ? 0.45 : 0.32) * len, rise = R.range(0.55, 0.85);
      const [u0, v0, s] = cellUV(FERN), first = P.leaf.p.length / 3, col = C(R.pick([0xf4ffe0, 0xc8ec9c, 0xa8d8a0])), segs = P.lod ? 2 : 4;
      for (let j = 0; j <= segs; j++) {
        const t = j / segs, c = dir.clone().multiplyScalar(t * len).add(V(0, Math.sin(t * 2.4) * rise * len * 0.8 + 0.03, 0)), nor = V(dir.x * t * 0.6, 1, dir.z * t * 0.6).normalize();
        for (let k = 0; k < 2; k++) P.leaf.vert(c.clone().addScaledVector(side, (k * 2 - 1) * w).add(V(0, -0.05, 0)), nor, u0 + k * s, v0 + (1 - t) * s, col, 0.55 + 0.6 * t, t * 0.12, t * 0.3);
      }
      for (let j = 0; j < segs; j++) { const k = first + j * 2; P.leaf.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    }
  },
  moss(P) {
    const R = P.S, [u0, v0, s] = cellUV(MOSS);
    for (const [cx, cz, r, h] of [[0, 0, 0.9, 0.42], [0.8, 0.35, 0.55, 0.26], [-0.65, -0.4, 0.6, 0.3]]) {
      const seg = P.lod ? 7 : 14, rings = P.lod ? 3 : 5, first = P.leaf.p.length / 3;
      for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
        const t = j / rings, a = (i / seg) * TAU, rr = r * Math.sin((t * Math.PI) / 2) * (1 + 0.14 * Math.sin(a * 3 + cx * 5) * t), y = h * Math.cos((t * Math.PI) / 2) - 0.02;
        const p = V(cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr);
        P.leaf.vert(p, V(Math.cos(a) * t, 1.1 - t, Math.sin(a) * t).normalize(), u0 + (0.5 + (Math.cos(a) * t) / 2) * s, v0 + (0.5 + (Math.sin(a) * t) / 2) * s, WHITE, 1.15 - t * 0.5 + R.range(-0.05, 0.05), 0, 0);
      }
      for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = first + j * (seg + 1) + i, b = a + seg + 1; P.leaf.i.push(a, b + 1, b, a, a + 1, b + 1); }
    }
  },
};
// wind weight grows with height for ground plants
function swayUp(B, k) { for (let i = 0; i < B.w.length / 2; i++) { const y = Math.max(0, B.p[i * 3 + 1]); B.w[i * 2] = y * y * k * 0.25; B.w[i * 2 + 1] = y * 0.35; } }

const TYPES = {
  cherry: { seed: 11, far: true }, pine: { seed: 23 }, maple: { seed: 31 }, maple_orange: { seed: 37, fn: 'maple', arg: true }, cedar: { seed: 41 }, bamboo: { seed: 53 },
  camellia: { seed: 61, low: true }, azalea: { seed: 67, low: true }, tea: { seed: 71, low: true }, reeds: { seed: 73, low: true }, rice: { seed: 79, low: true }, fern: { seed: 83, low: true }, moss: { seed: 89, low: true },
};

function plantGeometry(type, lod = 0, q = 2, print = 'sunset') {
  const T = TYPES[type]; if (!T) throw new Error('unknown plant ' + type);
  const P = new Plant(lod, q, T.seed);
  SPECIES[T.fn || type](P, print, T.arg);
  return P.result();
}

// ---------------------------------------------------------------- materials
const SNOW = { winter: 1 };
const WIND_PARS = `
attribute vec2 aWind; uniform float wTime, wStrength; uniform vec2 wDir;
varying float vSnowUp;`;
const WIND_VERT = `
{
  #ifdef USE_INSTANCING
    mat3 im = mat3(instanceMatrix); vec3 ip = instanceMatrix[3].xyz;
  #else
    mat3 im = mat3(1.0); vec3 ip = modelMatrix[3].xyz;
  #endif
  float ph = ip.x * 0.37 + ip.z * 0.23;
  float gust = sin(wTime * 1.1 + ph) * 0.6 + sin(wTime * 2.3 + ph * 1.7) * 0.25 + 0.35;
  vec3 push = vec3(wDir.x, 0.0, wDir.y) * gust * wStrength * aWind.x * 0.28;
  push += vec3(sin(wTime * 5.1 + position.x * 3.1 + position.y * 2.0), sin(wTime * 4.3 + position.z * 2.7) * 0.6, cos(wTime * 4.7 + position.y * 3.3)) * 0.035 * aWind.y * wStrength;
  transformed += (push * im) / max(0.001, dot(im[0], im[0]));
}`;
const windUniforms = (s) => { s.uniforms.wTime = wind.time; s.uniforms.wStrength = wind.strength; s.uniforms.wDir = wind.dir; };

// Foliage and bark under the standard light model, plus: soft normals on both card faces,
// sun through the leaves when back lit, and snow lying on whatever faces up.
const BARK = `#include <map_fragment>
  float bark = step(1.5, vMapUv.x);
  { vec4 b = texture2D(uBark, vMapUv - vec2(2.0, 0.0)); if (bark > 0.5) diffuseColor = vec4(diffuse * b.rgb, 1.0); }`;
function plantMaterial(tex, print, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex.leaf, vertexColors: true, roughness: 0.75, metalness: 0, alphaTest: 0.5, side: THREE.DoubleSide, ...extra });
  const snow = SNOW[print] || 0, night = lampsLit(print);
  m.onBeforeCompile = (s) => {
    windUniforms(s); s.uniforms.uBark = { value: tex.bark };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + WIND_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + WIND_VERT)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      #ifdef USE_INSTANCING
        vSnowUp = normalize(mat3(instanceMatrix) * objectNormal).y;
      #else
        vSnowUp = objectNormal.y;
      #endif`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSnowUp; uniform sampler2D uBark;').replace('#include <map_fragment>', BARK);
    if (snow) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { float cover = smoothstep(0.25, 0.75, vSnowUp + (diffuseColor.g - 0.2) * 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.75, vec3(0.82, 0.86, 0.95), cover * 0.92); }`);
    {
      // cards keep their bent normal whichever side is seen
      f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);\nnonPerturbedNormal = normal;');
      f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float through = pow(saturate(dot(normalize(-vViewPosition), directionalLights[0].direction)), 3.0);
        float wrap = saturate(0.5 - dot(normal, directionalLights[0].direction) * 0.5);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * (through * 0.34 + wrap * 0.05) * (1.0 - bark) * vec3(1.0, 0.92, 0.7); }
      #endif
      reflectedLight.indirectDiffuse += diffuseColor.rgb * ${night ? '0.07' : '0.05'};`);
    }
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `plant-${snow}-${night ? 1 : 0}`;
  return m;
}
function depthMaterial(map) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { windUniforms(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + WIND_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>' + WIND_VERT); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.x > 1.5) diffuseColor.a = 1.0;'); };
  m.customProgramCacheKey = () => 'plant-depth';
  return m;
}

// Crossed cards for the far level. The atlas holds unlit colour; light comes from a dome
// shaped normal so a distant crown still turns toward the sun.
function impostorMaterial(map, print) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.85, alphaTest: 0.42, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell; varying vec2 vCard; varying float vFacing;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvCard = uv; vMapUv = (uv + vec2(mod(aCell, 4.0), floor(aCell / 4.0))) * 0.25;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 wn = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec3 to = cameraPosition - (modelMatrix * instanceMatrix[3]).xyz; to.y = 0.0;
        vFacing = abs(dot(wn, normalize(to))); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCard; varying float vFacing;')
      .replace('#include <alphatest_fragment>', 'if (vFacing < 0.5) discard;\n#include <alphatest_fragment>')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      { vec2 d = (vCard - vec2(0.5, 0.45)) * vec2(1.8, 1.5);
        normal = normalize(vec3(d.x, d.y + 0.25, 0.8)); nonPerturbedNormal = normal; }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float through = pow(saturate(dot(normalize(-vViewPosition), directionalLights[0].direction)), 3.0);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * through * 0.25; }
      #endif
      reflectedLight.indirectDiffuse += diffuseColor.rgb * 0.08;`);
  };
  m.customProgramCacheKey = () => 'plant-far';
  return m;
}

let shared = null;
function textures(q) {
  const key = q > 0 ? 1 : 0;
  if (!shared || shared.key !== key) shared = { key, users: 0, leaf: leafAtlas(q), bark: barkAtlas(q) };
  shared.users++;
  return shared;
}
function release(t) { if (--t.users <= 0) { t.leaf.dispose(); t.bark.dispose(); if (shared === t) shared = null; } }

// Renders each type once, unlit, into one atlas of 4 x 4 cells.
function bakeAtlas(renderer, kinds, tex, print, q, old) {
  const S = q > 1 ? 256 : q > 0 ? 192 : 128;
  const rt = old || new THREE.WebGLRenderTarget(S * 4, S * 4, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const snow = SNOW[print] ? 1 : 0;
  const lm = new THREE.MeshBasicMaterial({ map: tex.leaf, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5, toneMapped: false, fog: false });
  lm.onBeforeCompile = (s) => {
    s.uniforms.uBark = { value: tex.bark };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; uniform sampler2D uBark;').replace('#include <map_fragment>', BARK);
    if (snow) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb * 0.8, vec3(0.82, 0.86, 0.95), smoothstep(0.3, 0.8, vUp) * 0.9);');
  };
  lm.customProgramCacheKey = () => 'plant-bake-' + snow;
  const prevT = renderer.getRenderTarget(), prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha(), auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
  renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rt); renderer.setClearColor(0x50604a, 0); renderer.clear();
  kinds.forEach((k, i) => {
    const bb = k.near.boundingBox;
    const half = Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z) * 1.02, h = bb.max.y * 1.03;
    k.farW = half * 2; k.farH = h;
    cam.left = -half; cam.right = half; cam.top = h; cam.bottom = 0; cam.position.set(0, 0, 60); cam.updateProjectionMatrix();
    scene.clear();
    scene.add(new THREE.Mesh(k.near, lm));
    rt.viewport.set((i % 4) * S, Math.floor(i / 4) * S, S, S); rt.scissor.copy(rt.viewport); rt.scissorTest = true;
    renderer.setRenderTarget(rt); renderer.render(scene, cam);
  });
  renderer.setRenderTarget(prevT); renderer.setClearColor(prevC, prevA); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows;
  lm.dispose();
  return rt;
}

// Sends only the part of a buffer that is in use; the range object is kept, so nothing is thrown away per frame.
export function upload(a, count) { const r = (a.range ||= { start: 0, count: 0 }); r.count = count * a.itemSize; a.updateRanges.length = 0; a.updateRanges.push(r); a.needsUpdate = true; }

function crossedCards() {
  const p = [], n = [], u = [], idx = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI, c = Math.cos(a), s = Math.sin(a), f = k * 4;
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { p.push(x * c, y, -x * s); n.push(s, 0, c); u.push(x + 0.5, y); }
    idx.push(f, f + 1, f + 2, f, f + 2, f + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- forest
// Level distances per quality: near/mid limits for trees and for low plants, and the near budget.
const LOD = [
  { near: 20, mid: 48, lnear: 14, lmid: 30, end: 420, budget: 6000, midBudget: 16000 },
  { near: 36, mid: 80, lnear: 24, lmid: 50, end: 650, budget: 30000, midBudget: 30000 },
  { near: 48, mid: 120, lnear: 30, lmid: 70, end: 1100, budget: 140000, midBudget: 120000 },
];

const NOCAST = new Set(['rice', 'moss', 'reeds', 'tea', 'fern']);
export function forest(list, { q = 2, print = 'sunset', renderer = null } = {}) {
  const group = new THREE.Group(); group.name = 'forest';
  const tex = textures(q), L = LOD[q];
  const leafMat = plantMaterial(tex, print), depth = depthMaterial(tex.leaf);
  const names = [...new Set(list.map((t) => t.type))];
  const R = rng(5), m = new THREE.Matrix4(), quat = new THREE.Quaternion(), up = V(0, 1, 0), col = new THREE.Color();
  const geos = [];
  const mesh = (geo, max, shadow, name) => {
    const im = new THREE.InstancedMesh(geo, leafMat, max); im.userData.moves = true; im.name = name;
    im.frustumCulled = false; im.count = 0; im.visible = false; im.receiveShadow = q > 0; im.castShadow = shadow && q > 0;
    if (shadow) im.customDepthMaterial = depth;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    group.add(im); geos.push(geo); return im;
  };
  const kinds = names.map((name, ki) => {
    const near = plantGeometry(name, 0, q, print), mid = plantGeometry(name, 1, q, print), items = list.filter((t) => t.type === name), n = items.length;
    const k = { name, ki, low: !!TYPES[name].low, near, mid, n, farW: 0, farH: 0 };
    k.mat = new Float32Array(n * 16); k.tint = new Float32Array(n * 3); k.pos = new Float32Array(n * 4); k.lvl = new Int8Array(n).fill(-2);
    let top = 0, wide = 0;
    { const b = near.boundingBox; top = b.max.y; wide = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z); }
    k.triNear = near.index.count / 3;
    k.triMid = mid.index.count / 3;
    items.forEach((t, i) => {
      const s = t.s || 1;
      m.compose(V(t.x, t.y, t.z), quat.setFromAxisAngle(up, t.r || 0), V(s, s, s)).toArray(k.mat, i * 16);
      const v = R.range(0.86, 1.1); col.setRGB(v * R.range(0.95, 1.05), v, v * R.range(0.92, 1.06)).toArray(k.tint, i * 3);
      k.pos.set([t.x, t.y + (top * s) / 2, t.z, Math.max(wide, top / 2) * 1.25 * s], i * 4);
    });
    k.meshes = [mesh(near, q ? n : 1, !NOCAST.has(name), name), mesh(mid, n, false, name + '1')]; // the low level knows no close shape
    return k;
  });

  let far = null, farCell = null, farMat = null, rt = null;
  const cards = crossedCards();
  const farMesh = () => {
    farCell = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1); cards.setAttribute('aCell', farCell);
    far = new THREE.InstancedMesh(cards, farMat, list.length);
    far.userData.moves = true; far.name = 'afar'; far.userData.noCast = true; far.frustumCulled = false; far.count = 0; far.receiveShadow = false;
    far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3).fill(1), 3);
    group.add(far);
  };
  group.bake = (r) => {
    if (rt) { bakeAtlas(r, kinds, tex, print, q, rt); return; } // painted again after a lost picture context
    rt = bakeAtlas(r, kinds, tex, print, q); farMat = impostorMaterial(rt.texture, print); farMesh();
    for (const k of kinds) k.lvl.fill(-2);
    scale = 1; dirty = true;
  };

  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sph = new THREE.Sphere(), eye = V();
  let scale = 1, midScale = 1, dirty = true;
  // Adds one instance to an instanced mesh without allocating.
  const push = (im, src, si, tint, ti) => {
    const d = im.instanceMatrix.array, j = im.count * 16, c = im.instanceColor.array, cj = im.count * 3;
    for (let e = 0; e < 16; e++) d[j + e] = src[si + e];
    c[cj] = tint[ti]; c[cj + 1] = tint[ti + 1]; c[cj + 2] = tint[ti + 2];
    im.count++;
  };
  const farM = new Float32Array(16);
  const flush = (im) => { im.visible = im.count > 0; if (im.count) { upload(im.instanceMatrix, im.count); upload(im.instanceColor, im.count); } };

  group.update = (dt, t, camera) => {
    camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    eye.setFromMatrixPosition(camera.matrixWorld);
    // a narrow lens sees things larger, so it earns longer level distances
    const zoom = Math.min(1.6, Math.max(0.8, 0.52 / Math.tan((camera.fov * Math.PI) / 360)));
    let nearTris = 0, midTris = 0;
    for (const k of kinds) {
      const near = (k.low ? L.lnear : L.near) * scale * zoom, mid = (k.low ? L.lmid : L.mid) * midScale * zoom;
      for (let i = 0; i < k.n; i++) {
        const o = i * 4; sph.center.set(k.pos[o], k.pos[o + 1], k.pos[o + 2]); sph.radius = k.pos[o + 3];
        const d = Math.hypot(sph.center.x - eye.x, sph.center.z - eye.z) - sph.radius * 0.4;
        sph.radius += 4;
        // near plants behind the camera are kept so their shadows stay
        let lv = d < L.end && (frustum.intersectsSphere(sph) || d < 6) ? (d < near && q > 0 ? 0 : d < mid || !far ? 1 : 2) : -1;
        if (k.lvl[i] !== lv) { k.lvl[i] = lv; dirty = true; }
        if (lv === 0) nearTris += k.triNear; else if (lv === 1) midTris += k.triMid;
      }
    }
    // keep within the triangle budget by drawing the levels closer in
    scale = nearTris > L.budget ? Math.max(0.3, scale * 0.9) : nearTris < L.budget * 0.6 ? Math.min(1, scale * 1.04) : scale;
    midScale = midTris > L.midBudget && far ? Math.max(0.35, midScale * 0.9) : midTris < L.midBudget * 0.6 ? Math.min(1, midScale * 1.04) : midScale;
    if (!dirty) return;
    dirty = false;
    for (const k of kinds) k.meshes[0].count = k.meshes[1].count = 0;
    if (far) far.count = 0;
    for (const k of kinds) for (let i = 0; i < k.n; i++) {
      const lv = k.lvl[i]; if (lv < 0) continue;
      if (lv < 2) { push(k.meshes[lv], k.mat, i * 16, k.tint, i * 3); continue; }
      const a = k.mat, j = i * 16;
      for (let e = 0; e < 4; e++) { farM[e] = a[j + e] * k.farW; farM[4 + e] = a[j + 4 + e] * k.farH; farM[8 + e] = a[j + 8 + e] * k.farW; farM[12 + e] = a[j + 12 + e]; }
      farM[3] = farM[7] = farM[11] = 0; farM[15] = 1;
      farCell.array[far.count] = k.ki; push(far, farM, 0, k.tint, i * 3);
    }
    for (const k of kinds) { flush(k.meshes[0]); flush(k.meshes[1]); }
    if (far) { flush(far); if (far.count) upload(farCell, far.count); }
  };
  // settle the budgets at once (used for stills and after a camera cut)
  group.settle = (camera) => { for (let i = 0; i < 24; i++) group.update(0, 0, camera); };
  group.dispose = () => {
    for (const g of geos) g.dispose(); cards.dispose(); leafMat.dispose(); depth.dispose(); farMat?.dispose(); rt?.dispose(); release(tex);
    for (const c of [...group.children]) { c.dispose?.(); group.remove(c); }
  };
  if (renderer) group.bake(renderer);
  return group;
}

// ---------------------------------------------------------------- grass
function tuftGeometry(blades, segs, width, R) {
  const B = new Build(), lo = C(0x3a6524), hi = C(0x9fc64a), col = new THREE.Color();
  for (let k = 0; k < blades; k++) {
    const a = k * 2.4 + R(), d = Math.sqrt((k + 0.5) / blades) * 0.34, x = Math.cos(a) * d, z = Math.sin(a) * d, h = R.range(0.17, 0.4), lean = R.range(0.06, 0.22), turn = R() * TAU;
    const sx = Math.cos(turn), sz = Math.sin(turn), first = B.p.length / 3, shade = R.range(0.85, 1.15);
    for (let j = 0; j <= segs; j++) {
      const t = j / segs, w = width * (1 - t * t * 0.9) * 0.5, cx = x + Math.cos(a) * lean * t * t, cz = z + Math.sin(a) * lean * t * t, y = h * (t - t * t * 0.12);
      col.copy(lo).lerp(hi, Math.pow(t, 0.8));
      const n = V(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(), [u0, v0, s] = cellUV(SOLID);
      for (let i = 0; i < 2; i++) B.vert(V(cx + sx * w * (i * 2 - 1), y, cz + sz * w * (i * 2 - 1)), n, u0 + s / 2, v0 + s / 2, col, shade, t * t * 0.3, t * t * 0.6);
    }
    for (let j = 0; j < segs; j++) { const f = first + j * 2; B.i.push(f, f + 1, f + 3, f, f + 3, f + 2); }
  }
  return B.geometry();
}
function flowerGeometry() {
  const B = new Build(), R = rng(8);
  for (let k = 0; k < 4; k++) {
    const x = R.range(-0.3, 0.3), z = R.range(-0.3, 0.3), y = R.range(0.2, 0.33), s = R.range(0.07, 0.1), tilt = R.range(-0.35, 0.35);
    card(B, FLOWER, V(x, y, z), V(s, 0, 0), V(0, s * tilt, -s), V(0, 1, 0), WHITE, 1.05, 1.05, 0.12, 0.4, 0);
  }
  return B.geometry();
}

// patches: [{ x, z, r }]; ground(x, z) gives the height or null; clear(x, y, z) is false where nothing may grow.
// The tufts are sown by work(), a generator that yields often, while the loading screen is up.
export function grassField(patches, { q = 2, print = 'sunset', ground, clear = null, size = 2 } = {}) {
  const group = new THREE.Group(); group.name = 'grass';
  const tex = textures(q), R = rng(29), winter = print === 'winter';
  const CFG = [{ per: 0.7, far: 34, near: 13, max: 700 }, { per: 1.1, far: 62, near: 22, max: 2000 }, { per: 1.7, far: 95, near: 32, max: 5000 }][q];
  const mat = plantMaterial(tex, winter ? 'sunset' : print, { roughness: 0.8 });
  const nearGeo = tuftGeometry(q > 1 ? 13 : 9, q > 1 ? 3 : 2, 0.075, rng(3)), farGeo = tuftGeometry(5, 1, 0.15, rng(4)), flowerGeo = flowerGeometry();
  const CELL = 10, cells = new Map(), col = new THREE.Color(), all = [];
  const sow = function* () {
    let n = 0;
    for (const p of patches) {
      const exact = Math.PI * p.r * p.r * CFG.per * (winter ? 0.3 : 1), count = Math.floor(exact) + (R() < exact % 1 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const a = R() * TAU, d = Math.sqrt(R()) * p.r, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = ground(x, z);
        if (y == null || (clear && !clear(x, y, z))) continue;
        // broad soft variation in height and colour so the verge is not a carpet of one value
        const wave = Math.sin(x * 0.23 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.19), s = size * R.range(0.75, 1.2) * (1 + wave * 0.25) * (winter ? 0.7 : 1), t = R() * TAU, c = Math.cos(t) * s, e = Math.sin(t) * s;
        const key = Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
        let k = cells.get(key); if (!k) { cells.set(key, (k = { x: (Math.floor(x / CELL) + 0.5) * CELL, y, z: (Math.floor(z / CELL) + 0.5) * CELL, m: [], c: [], f: [], fc: [] })); all.push(k); }
        k.m.push(c, 0, -e, 0, 0, s, 0, 0, e, 0, c, 0, x, y - 0.04, z, 1);
        if (winter) k.c.push(2.6, 0.95, 1.3); else k.c.push(1 + wave * 0.2 + R.range(-0.08, 0.08), 1 + R.range(-0.06, 0.06), 1 - wave * 0.15);
        // flowers in drifts
        if (!winter && R() < 0.06 + Math.max(0, Math.sin(x * 0.3) * Math.sin(z * 0.27)) * 0.4) {
          const hue = Math.sin(x * 0.11) + Math.sin(z * 0.14); col.set(hue > 0.5 ? 0xffd23a : hue < -0.5 ? 0xff86a8 : 0xfff6ee);
          k.f.push(c, 0, -e, 0, 0, s, 0, 0, e, 0, c, 0, x, y - 0.04, z, 1); k.fc.push(col.r, col.g, col.b);
        }
      }
      if (++n % 90 === 0) yield;
    }
    for (const c of all) { c.m = new Float32Array(c.m); c.c = new Float32Array(c.c); c.f = new Float32Array(c.f); c.fc = new Float32Array(c.fc); c.n = c.m.length / 16; c.nf = c.f.length / 16; }
    state = new Uint8Array(all.length); last = -1;
  };
  const max = CFG.max;
  const mesh = (geo, name) => {
    const im = new THREE.InstancedMesh(geo, mat, max); im.name = name;
    im.userData.moves = true; im.frustumCulled = false; im.count = 0; im.visible = false; im.receiveShadow = q > 0; im.castShadow = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    group.add(im); return im;
  };
  const near = mesh(nearGeo, 'grass'), farm = mesh(farGeo, 'grass1'), flow = mesh(flowerGeo, 'flowers');
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sph = new THREE.Sphere();
  let last = -1, state = null;
  const copy = (im, src, sc, count) => {
    const k = Math.min(count, max - im.count), d = im.instanceMatrix.array, c = im.instanceColor.array, j = im.count * 16, cj = im.count * 3;
    for (let e = 0; e < k * 16; e++) d[j + e] = src[e];
    for (let e = 0; e < k * 3; e++) c[cj + e] = sc[e];
    im.count += k;
  };
  const show = (im) => { im.visible = im.count > 0; if (im.count) { upload(im.instanceMatrix, im.count); upload(im.instanceColor, im.count); } };
  const STEPS = [100, 70, 40, 18];
  group.work = sow;
  group.update = (dt, t, camera) => {
    if (!state) return;
    camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const E = camera.matrixWorld.elements; let sig = 7;
    for (let i = 0; i < all.length; i++) {
      const c = all[i], d = Math.hypot(c.x - E[12], c.y - E[13], c.z - E[14]);
      // thinning steps with distance: the tufts in a cell are in random order
      let v = 0;
      if (d < CFG.far) { sph.center.set(c.x, c.y, c.z); sph.radius = CELL; if (frustum.intersectsSphere(sph)) v = d < CFG.near ? 100 : d < CFG.near * 1.5 ? 70 : d < CFG.far * 0.7 ? 40 : 18; }
      state[i] = v; if (v) sig = (Math.imul(sig, 31) + v + i) | 0;
    }
    if (sig === last) return;
    last = sig; near.count = farm.count = flow.count = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < all.length; i++) {
      if (state[i] !== STEPS[j]) continue; const v = STEPS[j], c = all[i];
      copy(v >= 70 ? near : farm, c.m, c.c, Math.ceil((c.n * v) / 100)); if (v >= 40) copy(flow, c.f, c.fc, Math.ceil((c.nf * v) / 100));
    }
    show(near); show(farm); show(flow);
  };
  group.dispose = () => { nearGeo.dispose(); farGeo.dispose(); flowerGeo.dispose(); mat.dispose(); for (const im of [near, farm, flow]) im.dispose(); release(tex); };
  return group;
}

// ---------------------------------------------------------------- petals
// n petals in a box that travels with the camera; all motion is in the vertex shader.
export function petals(n = 300, { q = 2, print = 'sunset' } = {}) {
  const group = new THREE.Group(); group.name = 'petals';
  const tex = textures(q), R = rng(13), winter = print === 'winter';
  const count = Math.round(n * [0.4, 0.7, 1][q]), base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = base.index; for (const a of ['position', 'normal']) g.setAttribute(a, base.attributes[a]);
  const [u0, v0, s] = cellUV(PETAL), uv = base.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * s, v0 + uv.getY(i) * s);
  g.setAttribute('uv', uv);
  const seed = new Float32Array(count * 4); for (let i = 0; i < seed.length; i++) seed[i] = R();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = count;
  const mat = new THREE.MeshStandardMaterial({ map: tex.leaf, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, color: winter ? 0xffffff : 0xffeef2, emissive: winter ? 0x55606e : lampsLit(print) ? 0x301820 : 0x6a2c38 });
  mat.onBeforeCompile = (sh) => {
    windUniforms(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSeed; uniform float wTime, wStrength; uniform vec2 wDir;')
      .replace('#include <begin_vertex>', `
      float a = wTime * (1.2 + aSeed.w * 2.0) + aSeed.x * 40.0, b = wTime * (0.9 + aSeed.y) + aSeed.z * 40.0;
      mat3 spin = mat3(cos(a), sin(a), 0.0, -sin(a), cos(a), 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cos(b), sin(b), 0.0, -sin(b), cos(b));
      vec3 box = vec3(44.0, 14.0, 44.0);
      vec3 p = aSeed.xyz * box + vec3(wDir.x, 0.0, wDir.y) * wTime * (1.2 + aSeed.w) * wStrength;
      p.y -= wTime * (0.55 + aSeed.w * 0.5);
      p.x += sin(wTime * 0.9 + aSeed.z * 20.0) * 0.8;
      vec3 org = cameraPosition - box * vec3(0.5, 0.55, 0.5);
      p = org + mod(p - org, box);
      vec3 transformed = p + spin * position * ${winter ? '0.07' : '0.14'} * (0.7 + aSeed.y * 0.6);`);
  };
  mat.customProgramCacheKey = () => 'plant-petals-' + (winter ? 1 : 0);
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; group.add(mesh);
  group.update = () => {};
  group.dispose = () => { g.dispose(); base.dispose(); mat.dispose(); release(tex); };
  return group;
}

