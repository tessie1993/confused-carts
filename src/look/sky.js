// Sky for one print: graded dome, sun or moon, wisps, ray marched cumulus and far mountains.
// Clouds and mountains are rendered once into two panoramas (azimuth x elevation), then the dome
// only samples them, so the cost in a race is a single full-screen shader.
import * as THREE from 'three';
import { rng } from '../core.js';
import { LIGHT } from './shared.js';
import { lampsLit } from './prints.js';
import { AIR, MOOD } from './materials.js';

const TAU = Math.PI * 2;
const lin = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);

/* ---------- tiling 3D noise: r = billows (cloud shape), g = fine cells ---------- */
let noiseTex = null;
function noise3() {
  if (noiseTex) return noiseTex;
  const N = 64, R = rng(1907), data = new Uint8Array(N * N * N * 2);
  const value = (cells) => { const v = new Float32Array(cells ** 3); for (let i = 0; i < v.length; i++) v[i] = R(); return (x, y, z) => { const fx = x * cells / N, fy = y * cells / N, fz = z * cells / N, ix = fx | 0, iy = fy | 0, iz = fz | 0; let tx = fx - ix, ty = fy - iy, tz = fz - iz; tx *= tx * (3 - 2 * tx); ty *= ty * (3 - 2 * ty); tz *= tz * (3 - 2 * tz); const at = (a, b, c) => v[((a % cells) + cells * ((b % cells) + cells * (c % cells)))]; const l = (a, b, t) => a + (b - a) * t; return l(l(l(at(ix, iy, iz), at(ix + 1, iy, iz), tx), l(at(ix, iy + 1, iz), at(ix + 1, iy + 1, iz), tx), ty), l(l(at(ix, iy, iz + 1), at(ix + 1, iy, iz + 1), tx), l(at(ix, iy + 1, iz + 1), at(ix + 1, iy + 1, iz + 1), tx), ty), tz); }; };
  const worley = (cells) => { const p = new Float32Array(cells ** 3 * 3); for (let i = 0; i < p.length; i++) p[i] = R(); const s = cells / N; return (x, y, z) => { const fx = x * s, fy = y * s, fz = z * s, ix = fx | 0, iy = fy | 0, iz = fz | 0; let best = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const cx = ix + a, cy = iy + b, cz = iz + c, k = (((cx + cells) % cells) + cells * (((cy + cells) % cells) + cells * ((cz + cells) % cells))) * 3; const dx = cx + p[k] - fx, dy = cy + p[k + 1] - fy, dz = cz + p[k + 2] - fz, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; } return Math.max(0, 1 - Math.sqrt(best)); }; };
  const w1 = worley(5), w2 = worley(10), w3 = worley(19), v1 = value(8), v2 = value(16), v3 = value(32);
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i += 2) {
    const fine = w3(x, y, z), billow = w1(x, y, z) * 0.6 + w2(x, y, z) * 0.28 + fine * 0.12, soft = v1(x, y, z) * 0.55 + v2(x, y, z) * 0.3 + v3(x, y, z) * 0.15;
    data[i] = Math.min(255, (billow * 0.72 + soft * 0.42) * 255); data[i + 1] = Math.min(255, (soft * 0.6 + fine * 0.4) * 255);
  }
  const t = new THREE.Data3DTexture(data, N, N, N); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return (noiseTex = t);
}

/* ---------- colours per print (dome gradient from the horizon up) ---------- */
const STYLE = {
  sunset: { g: [0xfbb690, 0xffbd7c, 0xec8f98, 0x7d80cc, 0x2a55a8], warm: 0xffe09a, disc: 0xfff2c8, rim: 0xff9a3c, discK: 1, halo: 0xffa85a, haloK: 1, el: 0.135, r: 0.062,
    lit: [0xfff2dc, 1.05], top: [0x9d94d4, 0.78], under: [0xb0709c, 0.72], haze: 0xf9b89c, wisp: [0xffd9c4, 0.48], cover: 1,
    mt: { rock: 0x4c5a98, snow: 0xfff0ea, snowShade: 0xa9a6da, far: 0x8a82bc, near: 0x34487e, lit: 0xd98488, haze: 0xf4b09e } },
  night: { g: [0x3a4274, 0x34407a, 0x24336c, 0x152456, 0x0a1232], warm: 0x6f66a8, disc: 0xf4f6ff, rim: 0xc8d4ff, discK: 0.9, halo: 0x8aa0e8, haloK: 0.45, el: 0.3, r: 0.048, moon: true,
    lit: [0x9fb2e8, 0.62], top: [0x3a4884, 0.8], under: [0x2c2c5c, 0.8], haze: 0x323e70, wisp: [0x7486c8, 0.28], cover: 0.7,
    mt: { rock: 0x18234c, snow: 0xb8c6f0, snowShade: 0x55639e, far: 0x2c3769, near: 0x121a38, lit: 0x45518a, haze: 0x353f72 } },
  winter: { g: [0xd2d8e8, 0xf6d4bc, 0xbcc4e2, 0x739ed6, 0x3466ac], warm: 0xfff0d8, disc: 0xfffaee, rim: 0xffe6c8, discK: 0.75, halo: 0xfff0dc, haloK: 0.8, el: 0.17, r: 0.036, ring: true,
    lit: [0xfffaf2, 1.0], top: [0xb9c4e0, 0.92], under: [0xb3a6c0, 0.85], haze: 0xd8dbe8, wisp: [0xffffff, 0.45], cover: 0.8,
    mt: { rock: 0x7187b0, snow: 0xf8f8ff, snowShade: 0xaebbdc, far: 0x97a8cc, near: 0x6a7fae, lit: 0xdcc8cc, haze: 0xd8dbe8 } },
  storm: { g: [0x67748a, 0xc7a184, 0x6c7288, 0x3c4a66, 0x222d46], warm: 0xffcf8c, disc: 0xffedc4, rim: 0xffb060, discK: 0.75, halo: 0xffbe78, haloK: 0.9, el: 0.115, r: 0.048,
    lit: [0xc9c2c4, 0.62], top: [0x57627e, 0.72], under: [0x2b3148, 0.75], haze: 0x727b90, wisp: [0xb0a8b0, 0.35], cover: 1.6, deck: true,
    mt: { rock: 0x333e58, snow: 0xc3c8d6, snowShade: 0x69738e, far: 0x586276, near: 0x2b354a, lit: 0x8a706c, haze: 0x6d778c } },
  dawn: { g: [0xf4d8d2, 0xf6bcc8, 0xbfe4d4, 0x82c2c2, 0x44789e], warm: 0xffd8cc, disc: 0xfff0e4, rim: 0xff9aa0, discK: 0.85, halo: 0xffb0b4, haloK: 1, el: 0.1, r: 0.055,
    lit: [0xfff0ea, 0.98], top: [0xb8d8d4, 0.85], under: [0xd8a0b8, 0.8], haze: 0xe8d4d4, wisp: [0xffd0d8, 0.55], cover: 0.9,
    mt: { rock: 0x4a7488, snow: 0xfff0f0, snowShade: 0xb8c8d8, far: 0x8ab4b4, near: 0x3c6870, lit: 0xe0a4ac, haze: 0xe4d8d4 } },
  noon: { g: [0xd4ecf8, 0x96d0f6, 0x56aaf0, 0x2c80e0, 0x1450b4], warm: 0xfff8e0, disc: 0xfffdf0, rim: 0xffe69a, discK: 1, halo: 0xfff0c0, haloK: 0.6, el: 0.42, r: 0.04,
    lit: [0xffffff, 1.18], top: [0xd4e4fa, 1.0], under: [0x88a4d4, 0.9], haze: 0xc8e2f6, wisp: [0xffffff, 0.3], cover: 1.6,
    mt: { rock: 0x3a5c94, snow: 0xffffff, snowShade: 0xaac4ea, far: 0x6a98cc, near: 0x2a5a78, lit: 0xa8c8d8, haze: 0xbcdaf0 } },
  ember: { g: [0xff8a40, 0xcc4028, 0x862226, 0x4a1628, 0x1e0c1a], warm: 0xffb040, disc: 0xffe0a0, rim: 0xff5a14, discK: 0.9, halo: 0xff6a20, haloK: 1.1, el: 0.13, r: 0.06,
    lit: [0xe8805a, 0.6], top: [0x3c2028, 0.85], under: [0x8c2a18, 0.85], haze: 0x943a30, wisp: [0x2a1218, 0.7], cover: 1.3, deck: true,
    mt: { rock: 0x10080c, snow: 0x4a3234, snowShade: 0x221418, far: 0x2c1218, near: 0x080406, lit: 0x70200e, haze: 0x7a2c24 } },
  aurora: { g: [0x2c6668, 0x1c4a62, 0x102c56, 0x08183e, 0x040a22], warm: 0x4aa890, disc: 0xf0fff8, rim: 0xb0ffe0, discK: 0.9, halo: 0x60d8b8, haloK: 0.4, el: 0.34, r: 0.032, moon: true,
    lit: [0x8ad0c8, 0.55], top: [0x24586c, 0.8], under: [0x2a2458, 0.8], haze: 0x1e4456, wisp: [0x4a9aa0, 0.2], cover: 0.4,
    mt: { rock: 0x0c1c34, snow: 0xb8ecdc, snowShade: 0x3c6878, far: 0x1a3a50, near: 0x08121e, lit: 0x2c6c6a, haze: 0x1e4456 } },
};

// The game multiplies everything by the exposure of the print; the painted sky is divided by most of it.
const gainOf = (print) => 1 / Math.pow((MOOD[print] || MOOD.sunset).exp, 0.9);

/* ---------- cloud bake: one quad per cloud over its own patch of the panorama ---------- */
const EL0 = -0.02, ELC = 1.22, ELM = 0.36; // elevation ranges of the two panoramas
const CLOUD_VERT = /* glsl */`
uniform vec4 rect; uniform float shift; varying vec2 vP;
void main(){ vec2 p = mix(rect.xy, rect.zw, position.xy); vP = p; gl_Position = vec4((p.x + shift) * 2. - 1., p.y * 2. - 1., 0., 1.); }`;
const DIR = /* glsl */`
vec3 dirOf(vec2 p, float range){ float az = p.x * 6.2831853, el = p.y * p.y * range + (${EL0}); return vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az)); }`;
const CLOUD_FRAG = /* glsl */`
precision highp sampler3D;
uniform sampler3D noise; uniform vec4 puff[20]; uniform int count; uniform vec3 centre, sunDir, litC, topC, underC, hazeC, sunC, ax, az;
uniform float bound, baseY, height, seed, hazeK, dense, steps; varying vec2 vP;
${DIR}
float density(vec3 p){
  vec3 q = vec3(dot(p, ax), p.y, dot(p, az)); // cloud local frame
  float d = -1.;
  for (int i = 0; i < 20; i++) { if (i >= count) break; vec4 s = puff[i]; float v = 1. - length((q - s.xyz) / vec3(1., .92, 1.)) / s.w; d = max(d, v) + .18 * max(0., 1. - abs(d - v) * 4.) * step(0., min(d, v)); }
  if (d < -.55) return 0.;
  float n = texture(noise, q / (height * 1.55) + seed).r, m = texture(noise, q / (height * .52) - seed).r, f = texture(noise, q / (height * .2) + seed * 2.).g;
  d += (n - .56) * 1.15 + (m - .56) * .5 + (f - .5) * .16;
  float base = smoothstep(-height * .02, height * .17, p.y + (m - .5) * height * .1);
  return clamp(d * 4.5 - .35, 0., 1.) * base;
}
void main(){
  vec3 rd = dirOf(vP, ${ELC});
  float b = dot(rd, centre), c = dot(centre, centre) - bound * bound, h = b * b - c;
  if (h <= 0.) discard;
  h = sqrt(h);
  float t0 = b - h, t1 = b + h, dt = (t1 - t0) / steps;
  float jit = fract(sin(dot(vP, vec2(12.9898, 78.233))) * 43758.5453);
  float t = t0 + dt * jit, T = 1.; vec3 acc = vec3(0.);
  float mu = dot(rd, sunDir), phase = .72 + .5 * pow(max(mu, 0.), 5.) + .9 * pow(max(mu, 0.), 40.);
  float ext = dense / height;
  for (int i = 0; i < 80; i++) {
    if (float(i) >= steps || T < .015) break;
    vec3 p = rd * t; vec3 lp = p - centre; lp.y = p.y - baseY; // measured from the foot of the cloud
    float d = density(lp);
    if (d > .003) {
      float od = 0., ls = height * .07; vec3 q = lp;
      for (int k = 0; k < 5; k++) { q += sunDir * ls; od += density(q) * ls; ls *= 1.55; }
      od *= ext * .8;
      float direct = exp(-od) * .8 + exp(-od * .22) * .34;
      float hh = clamp(lp.y / height, 0., 1.);
      vec3 amb = mix(underC, topC, smoothstep(.05, .75, hh));
      float powder = 1. - .45 * exp(-d * 3. - od * 2.) * (1. - max(mu, 0.));
      vec3 col = amb * (1. - .35 * direct) + litC * direct * phase * powder;
      col += sunC * pow(max(mu, 0.), 14.) * exp(-od * 1.3) * 1.1;
      float a = 1. - exp(-d * ext * dt);
      acc += T * a * col; T *= 1. - a;
    }
    t += dt;
  }
  float a = 1. - T;
  if (a < .004) discard;
  // air: low clouds sink into the horizon colour and thin out
  float el = asin(clamp(rd.y, -1., 1.));
  float fog = clamp(hazeK + (1. - smoothstep(0., .2, el)) * .5, 0., .92);
  float fade = smoothstep(-.012, .022, el);
  vec3 col = mix(acc / a, hazeC * (1. + .5 * pow(max(mu, 0.), 8.)), fog);
  gl_FragColor = vec4(col * a * fade, a * fade);
}`;
// Storm deck: a broken overcast with one bright gap round the sun.
const DECK_FRAG = /* glsl */`
precision highp sampler3D;
uniform sampler3D noise; uniform vec3 sunDir, litC, topC, underC, hazeC, sunC; varying vec2 vP;
${DIR}
float fbm(vec2 p){ return texture(noise, vec3(p, .31)).r * .62 + texture(noise, vec3(p * 2.7, .77)).r * .26 + texture(noise, vec3(p * 7.3, .13)).g * .12; }
void main(){
  vec3 rd = dirOf(vP, ${ELC}); float el = asin(clamp(rd.y, -1., 1.));
  vec2 p = rd.xz / (max(rd.y, 0.) + .16);
  vec2 w = vec2(fbm(p * .11 + .2), fbm(p * .11 + .6)) - .55;
  float n = fbm(p * .19 + w * .45), n2 = fbm(p * .19 + w * .45 - sunDir.xz * .045);
  float mu = dot(rd, sunDir);
  vec2 sd = normalize(sunDir.xz); float saz = atan(rd.x * sd.y - rd.z * sd.x, dot(rd.xz, sd));
  float gap = exp(-saz * saz * 3.2 - pow((el - .12) / .085, 2.)) * (.6 + .8 * n);
  float a = smoothstep(.34, .76, n + .09) * (1. - smoothstep(.12, .62, gap));
  float lit = clamp((n - n2) * 2.8 + .34, 0., 1.);
  vec3 col = mix(underC * .85, topC * 1.05, lit) * (.82 + .36 * smoothstep(.35, .75, n));
  col = mix(col, litC, smoothstep(.55, .95, lit) * .25);
  col += sunC * smoothstep(.03, .4, gap) * (1. - smoothstep(.4, .9, a)) * 1.5 + sunC * pow(max(mu, 0.), 24.) * (1. - a * .6) * .7;
  col = mix(col, hazeC, 1. - smoothstep(0., .2, el));
  a = max(a, .35 * (1. - smoothstep(.12, .45, gap))) * smoothstep(-.012, .03, el) * .97;
  gl_FragColor = vec4(col * a, a);
}`;

// Mountains: a snow peak and three ranges, drawn as height profiles with shaded spurs.
const LAND_FRAG = /* glsl */`
uniform vec3 sunDir, rockC, snowC, snowS, farC, nearC, litC, hazeC, warmC; uniform float peakAz, winter, px; varying vec2 vP;
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 11.7; a *= .5; } return s / .97; }
float wrap(float a){ return mod(a + 3.14159265, 6.2831853) - 3.14159265; }
float ring(float az, float f, float seed){ vec2 c = vec2(cos(az), sin(az)) * f + seed; return fbm(c); }
void over(inout vec4 o, vec3 c, float a){ o = vec4(c * a, a) + o * (1. - a); }
void main(){
  float az = vP.x * 6.2831853, el = vP.y * vP.y * ${ELM} + (${EL0});
  float sunAz = atan(sunDir.z, sunDir.x), sunSide = wrap(sunAz - az);
  float warm = pow(max(0., cos(sunSide)), 6.);
  vec3 haze = mix(hazeC, warmC, warm * .45);
  vec4 o = vec4(0.);
  // the great peak
  float x = wrap(az - peakAz), W = .6, H = .235;
  if (abs(x) < W * 1.5) {
    float r = abs(x) / W;
    float prof = H * (exp(-r * 2.35) * 1.12 - .09) * (1. + (ring(az, 26., 3.) - .5) * .09 * min(1., r * 3.));
    float crater = H * .83 + (vn(vec2(x * 80., 2.)) - .5) * .009 + (vn(vec2(x * 230., 7.)) - .5) * .004;
    prof = min(prof, crater);
    float a = smoothstep(-px, px, prof - el);
    if (a > 0.) {
      float top = H * 1.14 - el, u = x / max(top, .03); // spurs run down from the summit
      float w = fbm(vec2(x * 22., el * 30.)) - .5;
      float s = fbm(vec2(u * 3.4 + w * 1.6, el * 9.)), s2 = fbm(vec2(u * 3.4 + w * 1.6 + .16, el * 9.));
      float fine = fbm(vec2(u * 11. + w * 3., el * 55.));
      float face = smoothstep(-.11, .11, x * sign(sin(wrap(peakAz - sunAz))) + (s - .5) * .13 + w * .06); // 1 = side in shade
      float spur = clamp((s - s2) * 5. * (face > .5 ? -1. : 1.) + .5, 0., 1.);
      vec3 rock = mix(rockC * .92, rockC * 1.3, spur);
      rock = mix(rock, litC, (1. - face) * (.45 + .4 * spur));
      rock *= .9 + .2 * fine;
      float line = H * .55 + (s - .5) * .11 + (fine - .5) * .05 - winter * .06;
      float snow = smoothstep(-.002, .002, el - line);
      snow = max(snow, step(.66, fbm(vec2(u * 9. + w * 2., el * 12.))) * smoothstep(line - .045, line, el) * .85);
      vec3 sn = mix(snowC * (.88 + .12 * spur), mix(snowS, snowS * 1.18, spur), face * .9);
      vec3 c = mix(rock, sn, snow);
      float air = .08 + .7 * (1. - smoothstep(-.005, .15, el));
      over(o, mix(c, haze, air), a);
    }
  }
  // ranges, far to near
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float base = i == 0 ? .016 : i == 1 ? .006 : -.002;
    float amp = i == 0 ? .075 : i == 1 ? .052 : .03;
    float n = ring(az, 3.1 + f * 2.2, 7.3 + f * 13.), rg = 1. - abs(2. * ring(az, 8. + f * 5., 21. + f * 9.) - 1.);
    float h = base + amp * smoothstep(.3, .78, n) * (.75 + .45 * rg) + (ring(az, 46. + f * 25., 5.) - .5) * .008;
    h *= 1. - .55 * exp(-pow(wrap(az - peakAz) / .34, 2.)) * (f < 1.5 ? 1. : 0.);
    if (i == 2) h += (ring(az, 190., 9.) - .5) * .006 + abs(fract(az * 95. + vn(vec2(az * 60., 1.)) * 2.) - .5) * .0045; // tree line
    float a = smoothstep(-px, px, h - el);
    if (a <= 0.) continue;
    float w = fbm(vec2(az * 17., el * 40. + f)) - .5;
    float slope = (ring(az + .012 + w * .02 + (h - el) * .5, 8. + f * 5., 21. + f * 9.) - ring(az - .012 + w * .02 + (h - el) * .5, 8. + f * 5., 21. + f * 9.));
    float light = clamp(slope * sign(sin(sunSide) + .0001) * 5. + .45 + (fbm(vec2(az * 55. - el * 90., el * 120.)) - .5) * .7, 0., 1.);
    vec3 c = mix(farC, nearC, f * .5);
    c = mix(c * .86, mix(c * 1.12, litC, .42 - f * .12), light);
    float rim = smoothstep(.006, 0., h - el);
    c = mix(c, litC * 1.15, rim * (.2 + .5 * warm));
    float air = clamp(.46 - f * .2 + (1. - smoothstep(-.012, h * .85, el)) * .55, 0., 1.);
    over(o, mix(c, haze, air), a);
  }
  if (o.a < .002) discard;
  gl_FragColor = o;
}`;

/* ---------- dome ---------- */
const DOME_VERT = /* glsl */`
varying vec3 vD;
void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`;
const DOME_FRAG = /* glsl */`
precision highp sampler3D;
uniform sampler2D clouds, land; uniform sampler3D noise;
uniform vec3 g0, g1, g2, g3, g4, warmC, discC, rimC, haloC, wispC, fogC, groundC, sunV;
uniform float discK, haloK, sunR, moon, ringK, wispK, night, aur, storm, flash, flashAz, time, envK, gain; uniform vec3 uAirA, uAirB, uAirG, uAirSun;
varying vec3 vD;
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec3 d = normalize(vD);
  float el = asin(clamp(d.y, -1., 1.)), up = max(el, 0.);
  float mu = dot(d, sunV), sr = acos(clamp(mu, -1., 1.));
  vec3 c = mix(g0, g1, smoothstep(.0, .075, up));
  c = mix(c, g2, smoothstep(.06, .24, up));
  c = mix(c, g3, smoothstep(.2, .52, up));
  c = mix(c, g4, smoothstep(.45, 1.25, up));
  vec2 sn = normalize(sunV.xz); float az = atan(d.x * sn.y - d.z * sn.x, dot(d.xz, sn));
  float toSun = .5 + .5 * cos(az);
  // warm light pooled along the horizon under the sun
  c = mix(c, warmC, pow(toSun, 5.) * exp(-up * 6.) * .8 * (1. - night * .5));
  float u = atan(d.z, d.x) / 6.2831853;
  float cloudU = u + time * .00012;
  vec4 cl = texture2D(clouds, vec2(cloudU, sqrt(clamp((el - (${EL0})) / ${ELC}, 0., 1.))));
  float open = 1. - cl.a;
  if (night > .5) {
    vec2 sg = vec2(u * 620., el * 100.); vec2 ig = floor(sg); float r = h2(ig);
    vec2 o = vec2(h2(ig + 3.), h2(ig + 7.)) * .6 + .2;
    float star = step(.9, r) * smoothstep(.2, .02, length((fract(sg) - o) * vec2(cos(el), 1.))) * (.35 + 2.2 * pow(h2(ig + 11.), 6.));
    star *= .8 + .2 * sin(time * (1. + 3. * h2(ig + 5.)) + r * 80.);
    // the milky way
    float band = exp(-pow((dot(d, normalize(vec3(.55, .42, .72)))) * 3.4, 2.));
    float dust = texture(noise, d * 1.7).r * .6 + texture(noise, d * 6.).g * .4;
    c += vec3(.20, .22, .38) * band * smoothstep(.38, .8, dust) * smoothstep(.04, .3, el) * .55;
    c += vec3(.82, .88, 1.) * star * smoothstep(.01, .14, el) * (1. + band);
    // aurora: a thin curtain, bright lower hem, fading upward
    float a1 = texture(noise, vec3(u * 3., .2, time * .004)).r;
    float a2 = texture(noise, vec3(u * 11. + a1, .6, time * .007)).r;
    for (int i = 0; i < 2; i++) { if (aur > .5) break;
      float fi = float(i);
      float hem = .17 + fi * .11 + (texture(noise, vec3(u * 2. + fi * .37, .4 + fi * .3, time * .003)).r - .55) * .34;
      float x = el - hem + (a2 - .5) * .035;
      float cur = smoothstep(-.012, .012, x) * exp(-max(x, 0.) / (.07 + a2 * .08));
      float rays = .35 + 1.3 * pow(texture(noise, vec3(u * 38. + a1 * 3., time * .012, .1 + fi * .5)).g, 3.);
      c += mix(vec3(.08, .85, .55), vec3(.42, .22, .9), smoothstep(0., .14, x)) * cur * rays * smoothstep(.42, .72, a1 + fi * .06) * (.34 - fi * .14);
    }
  }
  // the northern curtains: green hems, violet above, hanging in long folds
  if (aur > .5) {
    for (int i = 0; i < 3; i++) {
      float fi = float(i), t = time * .004;
      float fold = texture(noise, vec3(u * 4. + fi * .41, .3 + fi * .23, t)).r, ripple = texture(noise, vec3(u * 13. + fold * 2., .7, t * 2.)).r;
      float hem = .075 + fi * .085 + (fold - .5) * .34 + (ripple - .5) * .07;
      float x = el - hem;
      float cur = smoothstep(-.01, .012, x) * exp(-max(x, 0.) / (.07 + ripple * .12));
      float rays = .45 + 1.6 * pow(texture(noise, vec3(u * 46. + fold * 4., time * .014, .2 + fi * .37)).g, 2.5);
      float on = smoothstep(.3, .62, texture(noise, vec3(u * 2. + fi * .63 + t, .9, .1)).r);
      c += mix(vec3(.10, 1., .55), vec3(.55, .22, .95), smoothstep(.02, .15, x)) * cur * rays * on * (.8 - fi * .16);
    }
  }
  // sun or moon, with its glow
  float glow = exp(-sr * 17.) * .75 + exp(-sr * 4.8) * .34 + exp(-sr * 1.9) * .13;
  c += haloC * glow * haloK;
  float disc = smoothstep(sunR * 1.07, sunR * .93, sr);
  if (moon > .5) {
    vec3 X = normalize(cross(sunV, vec3(0, 1, 0))), Y = cross(X, sunV);
    vec2 q = vec2(dot(d, X), dot(d, Y)) / sunR;
    float rr = dot(q, q);
    if (rr < 1.2) {
      vec3 n = vec3(q, sqrt(max(0., 1. - rr)));
      float sea = texture(noise, n * .55 + .2).r, pits = texture(noise, n * 1.7).r, fine = texture(noise, n * 4.).g;
      float tone = .96 - smoothstep(.5, .72, sea) * .3 - smoothstep(.62, .85, pits) * .16 + (fine - .5) * .2;
      float lam = smoothstep(-.12, .55, dot(n, normalize(vec3(-.62, .38, .68))));
      c = mix(c, discC * tone * (.12 + 1.05 * lam), disc);
    }
  } else {
    // a luminous ball: white hot heart, gold body, soft orange skin
    float k = clamp(sr / sunR, 0., 1.);
    vec3 sc = mix(discC * 2.4, rimC * 1.45, smoothstep(.35, 1., k));
    c = mix(c, sc * discK, smoothstep(sunR * 1.22, sunR * .8, sr));
    c += rimC * discK * exp(-max(sr - sunR, 0.) * 55.) * .55;
  }
  if (ringK > 0.) { c += vec3(1., .86, .72) * exp(-pow((sr - .3) * 42., 2.)) * ringK * .12; c += vec3(1., .9, .8) * exp(-pow((sr - .3) * 16., 2.) - pow((el - asin(sunV.y)) * 18., 2.)) * ringK * .45; }
  // high wisps
  if (wispK > 0. && el > .02) {
    vec2 p = d.xz / (d.y + .12);
    p = mat2(.83, -.56, .56, .83) * p;
    float w = texture(noise, vec3(p * .09, .5)).r;
    float s = texture(noise, vec3(p.x * .11 + w * .5 + time * .0005, p.y * .62 + w * .35, .15)).r;
    float f = texture(noise, vec3(p.x * .5 + w, p.y * 2.6, .85)).g;
    float wisp = smoothstep(.5, .86, s * .78 + f * .34) * smoothstep(.35, .75, w) * smoothstep(.03, .2, el);
    c = mix(c, wispC + haloC * exp(-sr * 2.5) * .5, clamp(wisp * wispK, 0., 1.));
  }
  // clouds, with a bright fringe where they thin out in front of the sun
  vec3 cc = cl.rgb + haloC * cl.a * (1. - cl.a) * exp(-sr * 6.) * 2.2 * haloK;
  if (flash > 0.) {
    float dx = atan(sin(atan(d.z, d.x) - flashAz), cos(atan(d.z, d.x) - flashAz));
    float near = exp(-dx * dx * 2.6);
    cc += vec3(.55, .65, 1.) * flash * near * cl.a * (.2 + 1.6 * pow(texture(noise, d * 2.2).r, 3.));
    c += vec3(.35, .42, .7) * flash * near * .35;
    float z = (texture(noise, vec3(el * 4., flashAz, .2)).g - .5) * .13 + (texture(noise, vec3(el * 17., flashAz, .6)).g - .5) * .035;
    float bolt = exp(-abs(dx - z) * 520.) + .5 * exp(-abs(dx - z - (.2 - el) * .55) * 800.) * step(el, .2);
    cc += vec3(1.6, 1.8, 2.6) * bolt * flash * step(el, .36);
  }
  c = c * open + cc;
  vec4 m = texture2D(land, vec2(u, sqrt(clamp((el - (${EL0})) / ${ELM}, 0., 1.))));
  if (el < ${ELM} + (${EL0}) - .01) c = c * (1. - m.a) + m.rgb;
  // horizon and below melt into the fog colour that the sea uses
  { float t = max(0., dot(d, uAirSun)), hh = t * .5 + .5, t2 = t * t; t2 *= t2; vec3 fog = (mix(uAirA, uAirB, hh * hh * hh) + uAirG * t2 * t2 * t2) / gain;
  c = mix(c, fog, smoothstep(.012, -.004, el)); }
  c = mix(c, groundC, smoothstep(-.03, -.35, el) * envK);
  c += (h2(gl_FragCoord.xy) - .5) / 320.;
  gl_FragColor = vec4(c * gain, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/* ---------- where the clouds sit ---------- */
function layout(look, sunAz, seed) {
  const R = rng(seed), list = [];
  // [azimuth, base elevation, angular half width, tallness]
  const add = (az, el, w, tall) => {
    const D = 1000 / Math.cos(el), y = Math.tan(el) * 1000, W = Math.tan(w) * D, H = W * tall;
    const puffs = [], n = 5 + R.int(3);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1, r = W * R.range(0.2, 0.3) * (1.15 - Math.abs(t) * 0.55); puffs.push([t * W * 0.78, r * 0.35, R.range(-0.18, 0.18) * W, r]); }
    const tops = 4 + R.int(4), lean = R.range(-0.35, 0.35);
    for (let i = 0; i < tops; i++) { const h = (i + 1) / tops, r = H * R.range(0.26, 0.4) * (1.1 - h * 0.35); puffs.push([(R.range(-0.55, 0.55) * (1 - h * 0.6) + lean * h) * W, Math.max(r * 0.5, H * h * 0.85 - r * 0.5), R.range(-0.15, 0.15) * W, r]); }
    for (let i = 0; i < 3; i++) puffs.push([R.range(-0.9, 0.9) * W, H * R.range(0.1, 0.3), R.range(-0.25, 0.25) * W, H * R.range(0.12, 0.2)]);
    let bound = 0; for (const p of puffs) bound = Math.max(bound, Math.hypot(p[0], p[1] - H * 0.4, p[2]) + p[3] * 1.35);
    list.push({ az, el, y, puffs, H: Math.max(H, W * 0.3), dist: 1000, centre: new THREE.Vector3(Math.cos(az) * 1000, y, Math.sin(az) * 1000), bound, mid: H * 0.4, seed: R() });
  };
  // a far bank all round, low on the horizon
  for (let i = 0; i < 15; i++) { const az = i / 15 * TAU + R.range(-0.14, 0.14); const near = Math.abs(Math.atan2(Math.sin(az - sunAz), Math.cos(az - sunAz))) < 0.3; add(az, R.range(0.005, 0.045), R.range(0.09, 0.19), near ? 0.2 : R.range(0.3, 0.55)); list[list.length - 1].far = 0.28; }
  // the big cumulus towers
  const big = Math.round(7 * Math.min(1.3, look.cover));
  for (let i = 0; i < big; i++) { let az = sunAz + 1.05 + i / big * (TAU - 1.5) + R.range(-0.12, 0.12); add(az, R.range(0.05, 0.12), R.range(0.26, 0.42) * (look.deck ? 1.15 : 1) * (i % 3 === 2 ? 0.65 : 1), R.range(0.6, 0.95)); list[list.length - 1].far = 0.04; }
  // small ones higher up
  const small = Math.round(7 * look.cover);
  for (let i = 0; i < small; i++) { const az = R() * TAU, el = R.range(0.24, 0.62); if (Math.abs(Math.atan2(Math.sin(az - sunAz), Math.cos(az - sunAz))) < 0.35 && el < 0.3) continue; add(az, el + 0.04, R.range(0.08, 0.18), R.range(0.22, 0.36)); list[list.length - 1].far = 0.06; list[list.length - 1].thin = 0.45; }
  // one bar of cloud crossing the foot of the sun
  add(sunAz + 0.13, look.el - 0.075, 0.2, 0.17); list[list.length - 1].far = 0.1;
  return list.sort((a, b) => (b.far - a.far) || (a.el - b.el) * -1);
}

// mirror: for mirrored tracks, the sun moves to the other side.
export function buildSky(print = 'sunset', q = 2, mirror = false) {
  const P = LIGHT[print] || LIGHT.sunset, K = STYLE[print] || STYLE.sunset;
  const sunDir = new THREE.Vector3(...P.dir).normalize();
  if (mirror) sunDir.x = -sunDir.x;
  const sunAz = Math.atan2(sunDir.z, sunDir.x);
  // the disc you see sits lower than the light that casts the shadows
  const sunVis = new THREE.Vector3(Math.cos(sunAz) * Math.cos(K.el), Math.sin(K.el), Math.sin(sunAz) * Math.cos(K.el));
  const [cw, ch, lw, lh, steps] = q > 1 ? [2048, 640, 4096, 384, 56] : q > 0 ? [1536, 448, 3072, 256, 36] : [1024, 320, 2048, 192, 24];
  const rtOpt = { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  const cloudRT = new THREE.WebGLRenderTarget(cw, ch, rtOpt), landRT = new THREE.WebGLRenderTarget(lw, lh, rtOpt);
  const noise = noise3();
  const V = (v) => ({ value: v });
  const uniforms = {
    clouds: V(cloudRT.texture), land: V(landRT.texture), noise: V(noise),
    g0: V(lin(K.g[0])), g1: V(lin(K.g[1])), g2: V(lin(K.g[2])), g3: V(lin(K.g[3])), g4: V(lin(K.g[4])),
    warmC: V(lin(K.warm)), discC: V(lin(K.disc)), rimC: V(lin(K.rim)), haloC: V(lin(K.halo)), wispC: V(lin(K.wisp[0])), fogC: V(lin(P.fog)), groundC: V(lin(P.ground, 0.8)), sunV: V(sunVis),
    discK: V(K.discK), haloK: V(K.haloK), sunR: V(K.r), moon: V(K.moon ? 1 : 0), ringK: V(K.ring ? 1 : 0), wispK: V(q > 0 ? K.wisp[1] : 0), night: V(lampsLit(print) ? 1 : 0), aur: V(print === 'aurora' ? 1 : 0), storm: V(print === 'storm' ? 1 : 0), flash: V(0), flashAz: V(0), time: V(0), gain: V(gainOf(print)), uAirA: AIR.uAirA, uAirB: AIR.uAirB, uAirG: AIR.uAirG, uAirSun: AIR.uAirSun,
  };
  const domeMat = (envK) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, envK: V(envK), ...(envK ? { gain: V(1) } : {}) }, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false });

  // bake, on the first frame that needs it (or when the core calls bake(renderer) while loading)
  let baked = false, canvas = null;
  const lost = () => { baked = false; };
  // work(renderer) is a generator that rests between groups of clouds, so a loading screen can keep moving; bake does it all at once.
  function bake(renderer) { if (!baked) for (const _ of work(renderer)); }
  function* work(renderer) {
    if (baked) return;
    baked = true;
    if (!canvas) { canvas = renderer.domElement; canvas.addEventListener('webglcontextrestored', lost); }
    const keep = { rt: renderer.getRenderTarget(), face: renderer.getActiveCubeFace(), mip: renderer.getActiveMipmapLevel(), auto: renderer.autoClear, color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    const cam = new THREE.Camera(), scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0)); quad.frustumCulled = false; scene.add(quad);
    const prem = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const colours = { noise: V(noise), sunDir: V(sunVis.clone().setY(Math.sin(Math.max(K.el, 0.3))).normalize()), litC: V(lin(...K.lit)), topC: V(lin(...K.top)), underC: V(lin(...K.under)), hazeC: V(lin(K.haze)), sunC: V(lin(K.halo, K.haloK * 0.8)) };
    const full = { rect: V(new THREE.Vector4(0, 0, 1, 1)), shift: V(0) };
    const mat = new THREE.ShaderMaterial({ ...prem, vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG, uniforms: { ...colours, rect: V(new THREE.Vector4()), shift: V(0), puff: V(Array.from({ length: 20 }, () => new THREE.Vector4())), count: V(0), centre: V(new THREE.Vector3()), ax: V(new THREE.Vector3()), az: V(new THREE.Vector3()), bound: V(1), baseY: V(0), height: V(1), seed: V(0), hazeK: V(0), dense: V(K.deck ? 11 : 9), steps: V(steps) } });
    const on = () => { renderer.autoClear = false; renderer.setClearColor(0x000000, 0); }, off = () => { renderer.setRenderTarget(keep.rt, keep.face, keep.mip); renderer.autoClear = keep.auto; renderer.setClearColor(keep.color, keep.alpha); };
    on(); renderer.setRenderTarget(cloudRT); renderer.clear();
    const others = [];
    if (K.deck) { const deck = new THREE.ShaderMaterial({ ...prem, vertexShader: CLOUD_VERT, fragmentShader: DECK_FRAG, uniforms: { ...colours, ...full } }); quad.material = deck; renderer.render(scene, cam); others.push(deck); }
    quad.material = mat;
    const u = mat.uniforms;
    let done = 0;
    for (const c of layout(K, sunAz, 4021)) {
      if (++done % 6 === 0) { off(); yield; on(); renderer.setRenderTarget(cloudRT); }
      u.centre.value.copy(c.centre); u.ax.value.set(-Math.sin(c.az), 0, Math.cos(c.az)); u.az.value.set(Math.cos(c.az), 0, Math.sin(c.az));
      u.count.value = Math.min(20, c.puffs.length); c.puffs.slice(0, 20).forEach((p, i) => u.puff.value[i].set(...p));
      u.baseY.value = c.y; u.height.value = c.H; u.seed.value = c.seed; u.hazeK.value = c.far; u.dense.value = (K.deck ? 11 : 9) * (c.thin || 1); u.bound.value = c.bound;
      // the march runs through a sphere round the middle of the cloud
      u.centre.value.y = c.y + c.mid;
      const dist = u.centre.value.length(), ang = Math.asin(Math.min(0.95, c.bound / dist)), el = Math.asin(u.centre.value.y / dist), wide = ang / Math.cos(Math.min(1.2, Math.abs(el) + ang));
      const v = (e) => Math.sqrt(Math.max(0, Math.min(1, (e - EL0) / ELC)));
      const a0 = ((c.az / TAU) % 1 + 1) % 1;
      u.rect.value.set(a0 - wide / TAU, v(el - ang), a0 + wide / TAU, v(el + ang));
      for (const s of [0, a0 < 0.5 ? 1 : -1]) { u.shift.value = s; mat.uniformsNeedUpdate = true; renderer.render(scene, cam); }
    }
    const M = K.mt;
    const land = new THREE.ShaderMaterial({ ...prem, vertexShader: CLOUD_VERT, fragmentShader: LAND_FRAG, uniforms: { ...full, sunDir: V(sunDir), rockC: V(lin(M.rock)), snowC: V(lin(M.snow)), snowS: V(lin(M.snowShade)), farC: V(lin(M.far)), nearC: V(lin(M.near)), litC: V(lin(M.lit)), hazeC: V(lin(M.haze)), warmC: V(lin(K.warm)), peakAz: V(sunAz + 0.52), winter: V(print === 'winter' ? 1 : 0), px: V(q > 0 ? 0.0012 : 0.002) } });
    quad.material = land; renderer.setRenderTarget(landRT); renderer.clear(); renderer.render(scene, cam);
    off();
    mat.dispose(); land.dispose(); others.forEach((m) => m.dispose()); quad.geometry.dispose();
  }

  const geo = new THREE.SphereGeometry(10, 32, 16);
  const dome = new THREE.Mesh(geo, domeMat(0)); dome.name = 'sky'; dome.frustumCulled = false; dome.renderOrder = 1000; dome.onBeforeRender = bake; // drawn after the solid things
  const group = new THREE.Group(); group.name = 'skyGroup'; group.add(dome);
  const envDome = new THREE.Mesh(geo, domeMat(1)); envDome.frustumCulled = false; envDome.onBeforeRender = bake;
  const envScene = new THREE.Scene(); envScene.add(envDome);

  const R = rng(77);
  let next = 4, start = -10;
  const api = {
    group, envScene, sunDir, sunVis, bake, work, flash: 0, fogColor: lin(P.fog),
    // t in seconds; api.flash (0..1) is this moment's lightning, for the core to brighten the sun with
    update(dt, t) {
      uniforms.time.value = t;
      if (print !== 'storm') return;
      if (t > next) { start = t; next = t + R.range(3.5, 9); uniforms.flashAz.value = sunAz + R.range(-1.6, 1.6); }
      const a = t - start;
      api.flash = a < 0 || a > 0.45 ? 0 : (a < 0.07 ? 1 : a < 0.14 ? 0.15 : a < 0.2 ? 0.8 : Math.max(0, 0.45 - a) * 1.6);
      uniforms.flash.value = api.flash;
    },
    // for tests and pictures
    strike(az) { uniforms.flash.value = api.flash = 1; uniforms.flashAz.value = az ?? sunAz + 0.5; },
    dispose() { cloudRT.dispose(); landRT.dispose(); geo.dispose(); dome.material.dispose(); envDome.material.dispose(); canvas?.removeEventListener('webglcontextrestored', lost); group.removeFromParent(); },
  };
  return api;
}

/* ---------- cloud banks among the islands: lit billboards from one atlas ---------- */
// Four cumulus shapes drawn once on the CPU: rg = surface normal, b = height in the cloud, a = cover.
const atlases = new Map();
function puffAtlas(tw) {
  if (atlases.has(tw)) return atlases.get(tw);
  const th = tw / 2, W = tw * 2, H = th * 2, R = rng(311), data = new Uint8Array(W * H * 4), grid = new Float32Array(64 * 64);
  for (let i = 0; i < grid.length; i++) grid[i] = R();
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); const a = grid[(iy & 63) * 64 + (ix & 63)], b = grid[(iy & 63) * 64 + ((ix + 1) & 63)], c = grid[((iy + 1) & 63) * 64 + (ix & 63)], d = grid[((iy + 1) & 63) * 64 + ((ix + 1) & 63)]; return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy; };
  // billows: folded noise gives round bumps with creases between
  const billow = (x, y) => { let v = 0, a = 0.55; for (let i = 0; i < 4; i++) { v += a * Math.abs(vn(x, y) * 2 - 1); x = x * 2.1 + 17.3; y = y * 2.1 + 9.1; a *= 0.52; } return v; };
  const hf = new Float32Array(tw * th), cov = new Float32Array(tw * th);
  for (let tile = 0; tile < 4; tile++) {
    // tile space: x -1..1, y 0..1, the flat foot at y = .2
    const balls = [];
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * 2 - 1, r = R.range(0.17, 0.25) * (1.15 - Math.abs(t) * 0.45); balls.push([t * 0.68, 0.2 + r * 0.35, r, 0]); }
    const lean = R.range(-0.3, 0.3);
    for (let i = 0; i < 4; i++) { const r = R.range(0.19, 0.28) * (1 - i * 0.1); balls.push([lean * i * 0.3 + R.range(-0.3, 0.3), 0.3 + i * 0.1 + R.range(-0.03, 0.03), r, R.range(0, 0.15)]); }
    for (let i = 0; i < 10; i++) { const b = balls[R.int(10)], a = R.range(0.15, Math.PI - 0.15); balls.push([b[0] + Math.cos(a) * b[2] * 0.85, b[1] + Math.sin(a) * b[2] * 0.8, b[2] * R.range(0.3, 0.55), b[3] + R.range(0, 0.1)]); }
    for (const b of balls) { b[2] = Math.min(b[2], 0.95 - b[1]); b[0] = Math.max(-0.92 + b[2], Math.min(0.92 - b[2], b[0])); }
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      let x = (i + 0.5) / tw * 2 - 1, y = (j + 0.5) / th;
      const wx = vn(x * 6 + tile * 9, y * 6) - 0.5, wy = vn(x * 6 + 31, y * 6 + tile * 5) - 0.5, bl = billow(x * 7 + tile * 13, y * 7);
      x += wx * 0.09 + (vn(x * 17, y * 17) - 0.5) * 0.035; y += wy * 0.07;
      let sum = 0, edge = -1;
      for (const [cx, cy, r, z] of balls) { const dx = x - cx, dy = y - cy, d2 = (dx * dx + dy * dy) / (r * r); edge = Math.max(edge, 1 - Math.sqrt(d2)); if (d2 < 1) { const h = Math.sqrt(1 - d2) * r + z; sum += Math.exp(h * 22); } }
      const k = j * tw + i;
      hf[k] = (sum > 0 ? Math.log(sum) / 22 : 0) + bl * 0.068;
      const foot = Math.min(1, Math.max(0, (y - 0.1 + (bl - 0.4) * 0.22 + (vn(x * 4 + tile, 3) - 0.5) * 0.1) / 0.24));
      cov[k] = Math.min(1, Math.max(0, (edge + (bl - 0.45) * 0.42 - 0.02) * 3.6)) * foot * foot * (3 - 2 * foot);
    }
    // blur once so the creases stay soft, then take normals
    const soft = hf.slice(), step = Math.max(1, tw >> 8);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { let v = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) v += hf[Math.min(th - 1, Math.max(0, j + b * step)) * tw + Math.min(tw - 1, Math.max(0, i + a * step))]; soft[j * tw + i] = v / 9; }
    const ox = (tile & 1) * tw, oy = (tile >> 1) * th;
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const k = j * tw + i, o = ((oy + j) * W + ox + i) * 4;
      const gx = (soft[j * tw + Math.min(tw - 1, i + step)] - soft[j * tw + Math.max(0, i - step)]) * th / (2 * step), gy = (soft[Math.min(th - 1, j + step) * tw + i] - soft[Math.max(0, j - step) * tw + i]) * th / (2 * step);
      const nx = -gx * 0.7, ny = -gy * 0.7, l = Math.hypot(nx, ny, 1);
      data[o] = (nx / l * 0.5 + 0.5) * 255; data[o + 1] = (ny / l * 0.5 + 0.5) * 255; data[o + 2] = Math.min(1, Math.max(0, ((j + 0.5) / th - 0.18) * 1.5 + (soft[k] - 0.25) * 0.5)) * 255; data[o + 3] = cov[k] * 255;
    }
  }
  const t = new THREE.DataTexture(data, W, H); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  atlases.set(tw, t); return t;
}

const BANK_VERT = /* glsl */`
attribute vec4 aA; attribute vec2 aB; uniform float uTime; uniform vec3 sunV; varying vec2 vT; varying vec3 vL, vE; varying float vDist, vY; uniform float seaY;
void main(){
  vec3 c = aA.xyz; c.x += sin(uTime * .05 + aB.y) * 8.;
  vec3 f = normalize(vec3(cameraPosition.x - c.x, 0., cameraPosition.z - c.z) + 1e-4), r = vec3(f.z, 0., -f.x);
  vec3 p = c + r * position.x * aA.w + vec3(0., (position.y - .2) * aA.w, 0.);
  float flip = step(4., aB.x), tile = aB.x - flip * 4.;
  float u = position.x + .5;
  vT = (vec2(mix(u, 1. - u, flip), position.y * 2.) + vec2(mod(tile, 2.), floor(tile * .5))) * .5;
  float side = 1. - 2. * flip;
  vL = vec3(dot(sunV, r) * side, sunV.y, dot(sunV, f));
  vE = p - cameraPosition; vDist = length(vE); vY = (p.y - seaY) / (aA.w * .09);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const BANK_FRAG = /* glsl */`
uniform sampler2D atlas; uniform vec3 sunV, litC, topC, underC, sunC; uniform float fogK, gain; uniform vec3 uAirA, uAirB; varying vec2 vT; varying vec3 vL, vE; varying float vDist, vY;
void main(){
  vec4 t = texture2D(atlas, vT);
  float a = t.a * smoothstep(12., 60., vDist) * smoothstep(0., 1., vY);
  if (a < .012) discard;
  vec3 n = vec3(t.r * 2. - 1., t.g * 2. - 1., 0.); n.z = sqrt(max(0., 1. - dot(n.xy, n.xy)));
  float mu = dot(vE / vDist, sunV);
  // wrapped light: the sun side glows, the belly stays in the sky colour
  float d = max(0., (dot(n, normalize(vL + vec3(0., .35, .25))) + .35) / 1.35);
  vec3 col = mix(underC, topC, smoothstep(.02, .75, t.b));
  col = mix(col, litC, smoothstep(.12, .95, d) * (.35 + .65 * smoothstep(0., .6, t.b)));
  col += sunC * pow(max(mu, 0.), 5.) * ((1. - t.a * .85) * .8 + pow(1. - n.z, 1.5) * .9) + sunC * pow(d, 4.) * .14;
  float fog = (1. - exp(-pow(vDist * fogK, 1.35))) * .9;
  float hh = mu * .5 + .5; col = mix(col * gain, mix(uAirA, uAirB, hh * hh * hh), fog);
  gl_FragColor = vec4(col, a * (1. - fog * .25));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// list: [x, y, z, width] per cloud (y is its foot, height is about .4 width). Pass the mirrored sun for mirrored
// tracks, and seaY (the water level) so that puffs melt into the water instead of being cut by it.
export function cloudBank(list, q = 2, print = 'sunset', sunDir, seaY = -1e4) {
  const P = LIGHT[print] || LIGHT.sunset, K = STYLE[print] || STYLE.sunset, R = rng(517), n = list.length;
  const src = new Float32Array(n * 6), A = new Float32Array(n * 4), B = new Float32Array(n * 2), dist = new Float32Array(n), order = [];
  list.forEach((c, i) => { src.set([c[0], c[1], c[2], c[3], R.int(8), R() * 6.28], i * 6); order.push(i); });
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const aA = new THREE.InstancedBufferAttribute(A, 4), aB = new THREE.InstancedBufferAttribute(B, 2); geo.setAttribute('aA', aA); geo.setAttribute('aB', aB); geo.instanceCount = n;
  const far = (a, b) => dist[b] - dist[a];
  const sort = (p) => {
    for (let i = 0; i < n; i++) dist[i] = (src[i * 6] - p.x) ** 2 + (src[i * 6 + 2] - p.z) ** 2;
    order.sort(far);
    for (let i = 0; i < n; i++) { const k = order[i] * 6; for (let j = 0; j < 4; j++) A[i * 4 + j] = src[k + j]; B[i * 2] = src[k + 4]; B[i * 2 + 1] = src[k + 5]; }
    aA.needsUpdate = aB.needsUpdate = true;
  };
  const sun = sunDir ? sunDir.clone() : new THREE.Vector3(...P.dir).normalize();
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: BANK_VERT, fragmentShader: BANK_FRAG, uniforms: {
    atlas: { value: puffAtlas(q > 1 ? 512 : q > 0 ? 384 : 256) }, uTime: { value: 0 }, sunV: { value: sun }, litC: { value: lin(...K.lit) }, topC: { value: lin(...K.top) }, underC: { value: lin(...K.under) }, sunC: { value: lin(K.halo, K.haloK * 0.8) }, fogK: { value: P.fogK * 0.55 }, seaY: { value: seaY }, gain: { value: gainOf(print) }, uAirA: AIR.uAirA, uAirB: AIR.uAirB } });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'cloudBank'; mesh.frustumCulled = false;
  const group = new THREE.Group(); group.add(mesh);
  const last = new THREE.Vector3(1e9, 0, 0); sort(new THREE.Vector3());
  return {
    group,
    update(dt, t, camera) { mat.uniforms.uTime.value = t; if (camera && camera.position.distanceToSquared(last) > 400) { last.copy(camera.position); sort(last); } },
    dispose() { geo.dispose(); mat.dispose(); group.removeFromParent(); },
  };
}
