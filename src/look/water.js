// Water: sea and river, the shallow flood over the road, falls and their mist. All are standard lit materials, so the
// sky reflects in them with fresnel and the sun lays its own path; the waves come from one small tiling texture.
// Time is the shared wind clock, so nothing here needs an update call.
import * as THREE from 'three';
import { lampsLit } from './prints.js';
import { rng } from '../core.js';
import { LIGHT, wind } from './shared.js';
import { buildSky } from './sky.js';

const C = (h) => new THREE.Color(h);
// deep and shallow water, foam, and the light that comes back out of it
const TINT = {
  sunset: { deep: 0x125272, shallow: 0x35b9ac, foam: 0xfff3e4, glint: 0xffd39a, glow: 0.10 },
  night: { deep: 0x0b2150, shallow: 0x1d6488, foam: 0xaebfee, glint: 0xc4d2ff, glow: 0.10 },
  winter: { deep: 0x285a7e, shallow: 0x7fc2cc, foam: 0xf6f9ff, glint: 0xffe8cc, glow: 0.08 },
  storm: { deep: 0x143846, shallow: 0x3c7c72, foam: 0xd6dee0, glint: 0xffc488, glow: 0.10 },
  dawn: { deep: 0x1c5a68, shallow: 0x6cc4b4, foam: 0xfff2ee, glint: 0xffc4c0, glow: 0.10 },
  noon: { deep: 0x0c5a96, shallow: 0x2cc4d0, foam: 0xffffff, glint: 0xfff4d8, glow: 0.08 },
  ember: { deep: 0x1e0e1a, shallow: 0x6a2c30, foam: 0xf0b49a, glint: 0xff7a30, glow: 0.12 },
  aurora: { deep: 0x081c38, shallow: 0x1a6a72, foam: 0xaef0e0, glint: 0x9affd8, glow: 0.12 },
};

/* ---------- one tiling texture: rg = wave slope, b = foam lace, a = soft noise ---------- */
let tex = null;
function waves() {
  if (tex) return tex;
  const N = 256, R = rng(929), data = new Uint8Array(N * N * 4), h = new Float32Array(N * N), TAU = Math.PI * 2;
  // whole numbers of waves across the tile, so it repeats without a seam
  const w = [];
  for (let i = 0; i < 46; i++) { const a = R() * TAU, f = 2 + Math.pow(R(), 1.4) * 17, kx = Math.round(Math.cos(a) * f), ky = Math.round(Math.sin(a) * f); if (kx || ky) w.push([kx, ky, R() * TAU, 1 / Math.pow(Math.hypot(kx, ky), 1.35)]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const [kx, ky, p, a] of w) { const s = 0.5 + 0.5 * Math.sin((kx * x + ky * y) / N * TAU + p); v += a * (s * s * 2 - 0.75); } h[y * N + x] = v; }
  const cells = (n) => { const p = new Float32Array(n * n * 2); for (let i = 0; i < p.length; i++) p[i] = R(); return (x, y) => { const fx = x * n / N, fy = y * n / N, ix = fx | 0, iy = fy | 0; let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (((iy + j + n) % n) * n + ((ix + i + n) % n)) * 2, d = Math.hypot(ix + i + p[k] - fx, iy + j + p[k + 1] - fy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }; };
  const value = (n) => { const v = new Float32Array(n * n); for (let i = 0; i < v.length; i++) v[i] = R(); return (x, y) => { const fx = x * n / N, fy = y * n / N, ix = fx | 0, iy = fy | 0; let tx = fx - ix, ty = fy - iy; tx *= tx * (3 - 2 * tx); ty *= ty * (3 - 2 * ty); const at = (a, b) => v[(b % n) * n + (a % n)], l = (a, b, t) => a + (b - a) * t; return l(l(at(ix, iy), at(ix + 1, iy), tx), l(at(ix, iy + 1), at(ix + 1, iy + 1), tx), ty); }; };
  const c1 = cells(12), c2 = cells(27), v1 = value(6), v2 = value(14), v3 = value(33);
  let top = 1e-6;
  const g = new Float32Array(N * N * 2);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 2) { g[i] = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]; g[i + 1] = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]; top = Math.max(top, Math.abs(g[i]), Math.abs(g[i + 1])); }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const wx = x + (v2(x, y) - 0.5) * 16, wy = y + (v2((x + 91) % N, y) - 0.5) * 16, X = (wx + N) % N, Y = (wy + N) % N;
    const lace = Math.max(0, 1 - c1(X, Y) * 3.2) * 0.65 + Math.max(0, 1 - c2(X, Y) * 3) * 0.5;
    data[i * 4] = 128 + g[i * 2] / top * 127; data[i * 4 + 1] = 128 + g[i * 2 + 1] / top * 127;
    data[i * 4 + 2] = Math.min(255, lace * 255); data[i * 4 + 3] = (v1(x, y) * 0.55 + v2(x, y) * 0.3 + v3(x, y) * 0.15) * 255;
  }
  tex = new THREE.DataTexture(data, N, N); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

// Puts our text into a standard material. Each kind has its own cache key.
function patch(m, key, U, S) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + S.vPars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + S.vMove);
    let f = (key.startsWith('falls') ? '' : '#undef CLEAR\n') + s.fragmentShader.replace('#include <common>', '#include <common>\n' + S.fPars);
    f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + S.fColor);
    f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + S.fRough);
    f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + S.fNormal);
    if (S.fFog) f = f.replace('#include <fog_fragment>', S.fFog);
    f = f.replace('#include <opaque_fragment>', (S.fOut || '') + '\n#include <opaque_fragment>');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => key;
  m.userData.uniforms = U;
  return m;
}
const common = (print) => { const T = TINT[print] || TINT.sunset; return { tWave: { value: waves() }, uTime: wind.time, uDeep: { value: C(T.deep) }, uShal: { value: C(T.shallow) }, uFoam: { value: C(T.foam) }, uGlint: { value: C(T.glint) }, uGlow: { value: T.glow } }; };

const VPARS = 'attribute float aShore; varying vec3 vW; varying float vShore;';
const VMOVE = 'vW=(modelMatrix*vec4(transformed,1.)).xyz; vShore=aShore;';
const FPARS = /* glsl */`
uniform sampler2D tWave; uniform float uTime, uGlow; uniform vec3 uDeep, uShal, uFoam, uGlint; varying vec3 vW; varying float vShore;
vec4 wv(vec2 p){ return texture2D(tWave, p); }
// the old wave pattern: fans of arcs, each row lapping over the one behind
float seigaiha(vec2 p){
  float row = floor(p.y * 2.);
  for (int k = -1; k < 3; k++) {
    float j = row + float(k), off = mod(j, 2.), i = floor((p.x - off) * .5 + .5) * 2. + off;
    float d = length(p - vec2(i, j * .5));
    if (d < 1.12) return smoothstep(.35, .95, abs(fract(d * 2.7) * 2. - 1.)) * step(.2, d);
  }
  return 0.;
}`;
const GLITTER = /* glsl */`
#if NUM_DIR_LIGHTS > 0
{ vec3 rv = reflect(-normalize(vViewPosition), wFine); float s = max(dot(rv, directionalLights[0].direction), 0.);
  float tw = smoothstep(.58, .86, wv(vW.xz * .11 + uTime * .021).a) * smoothstep(.56, .84, wv(vW.xz * .173 - uTime * .027).a);
  outgoingLight += uGlint * (pow(s, 260.) * tw * 34. + pow(s, 28.) * .16) * min(1., directionalLights[0].color.g * .4); }
#endif`;

// Sea and river. depth: { map, box: [x, z, size] }, a height map whose red channel is 1 at the water's edge and falls to 0 in open water (tint and foam).
// Without it the geometry may carry the same number per vertex as aShore.
export function waterMat({ q = 2, print = 'sunset', flow = [0, 0], depth = null } = {}) {
  const U = { ...common(print), tLand: { value: depth?.map ?? null }, uLand: { value: new THREE.Vector3(...(depth?.box ?? [0, 0, 1])) }, uFlow: { value: new THREE.Vector2(...flow) }, uSwirl: { value: q > 0 ? 1 : 0 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0 });
  m.defines = { STANDARD: '', WQ: q }; if (depth) m.defines.LANDMAP = 1;
  return patch(m, 'water' + q + (depth ? 'd' : ''), U, {
    vPars: VPARS, vMove: VMOVE, fPars: FPARS + ' uniform vec2 uFlow; uniform float uSwirl; uniform sampler2D tLand; uniform vec3 uLand;',
    fColor: /* glsl */`
vec2 wp = vW.xz - uFlow * uTime; float wDist = length(vW - cameraPosition), near = 1. - smoothstep(40., 420., wDist);
vec4 s1 = wv(wp * .031 + vec2(uTime * .013, uTime * .007)), s2 = wv(wp.yx * .083 - vec2(uTime * .021, -uTime * .016));
vec2 wg = (s1.rg - .5) * 1.25 + (s2.rg - .5) * .85;
#if WQ > 0
vec4 s3 = wv(wp * .0057 + vec2(-uTime * .0023, uTime * .0031)); wg += (s3.rg - .5) * 1.1;
#else
vec4 s3 = s1;
#endif
#ifdef LANDMAP
float shore = texture2D(tLand, (vW.xz - uLand.xy) / uLand.z).r;
#else
float shore = clamp(vShore, 0., 1.);
#endif
vec3 wc = mix(uDeep, uShal, smoothstep(.05, .95, shore + (s3.a - .5) * .25 * step(.02, shore)));
wc *= .86 + .3 * s3.a;
wc = mix(wc, uShal, clamp(.5 - s1.g - s2.g * .5, 0., .5) * .35);
#if WQ > 0
{ float zone = smoothstep(.47, .66, wv(wp * .0021 + .37).a) * (1. - smoothstep(60., 300., wDist)) * uSwirl;
  if (zone > 0.) wc = mix(wc, mix(uShal, uFoam, .35), seigaiha((wp + (s3.rg - .5) * 5. + wg * .12 + vec2(uTime * .25, 0.)) * .15) * zone * .13); }
#endif
// foam: a lace at the edge and two lines that run in toward it
float lace = wv(wp * .09 + wg * .03 + uTime * .006).b;
float line = smoothstep(.72, .96, sin(shore * 17. - uTime * 1.7 + s1.a * 5.) * .5 + .5) * smoothstep(.45, .75, shore);
float foam = clamp(smoothstep(.8, 1., shore + (lace - .4) * .3) + line * smoothstep(.15, .55, lace) + smoothstep(.55, 1., shore) * lace * .5, 0., 1.) * step(.001, shore);
diffuseColor.rgb = mix(wc, uFoam, foam);`,
    fRough: 'roughnessFactor=mix(mix(.34,.13,near),.75,foam);',
    fNormal: /* glsl */`
vec3 wFine = normalize(normal + mat3(viewMatrix) * vec3(wg.x, 0., wg.y) * .3);
normal = normalize(normal + mat3(viewMatrix) * vec3(wg.x, 0., wg.y) * .15 * (.25 + .75 * near) * (1. - foam));`,
    fOut: 'outgoingLight += diffuseColor.rgb * uGlow * (1. - foam * .5);\n' + GLITTER,
    // the open sea keeps its own colour much longer than the land does, then melts into the horizon
    fFog: `#ifdef AIR
{ vec4 aq = air(vAir, vAir.y + cameraPosition.y); gl_FragColor.rgb = mix(gl_FragColor.rgb, aq.rgb, aq.a * mix(.3, 1.02, smoothstep(300., 3400., wDist))); }
#else
#include <fog_fragment>
#endif`,
  });
}

// Shallow running water over the road, with rings and wakes round the carts.
// Call mat.setCart(i, x, z, vx, vz) for up to six; mat.setCart(i) takes one away. aShore marks the edges.
export function floodMat({ q = 2, print = 'sunset', flow = [0, 2.5] } = {}) {
  const carts = Array.from({ length: 6 }, () => new THREE.Vector4(1e6, 1e6, 0, 0));
  const U = { ...common(print), uFlow: { value: new THREE.Vector2(...flow) }, uCart: { value: carts } };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0, transparent: q > 0, depthWrite: q === 0 });
  m.defines = { STANDARD: '', WQ: q };
  patch(m, 'flood' + q, U, {
    vPars: VPARS, vMove: VMOVE, fPars: FPARS + ' uniform vec2 uFlow; uniform vec4 uCart[6];',
    fColor: /* glsl */`
vec2 wp = vW.xz - uFlow * uTime; float wDist = length(vW - cameraPosition), near = 1. - smoothstep(20., 160., wDist);
vec4 s1 = wv(wp * .14 + vec2(uTime * .03, 0.)), s2 = wv(wp.yx * .33 - vec2(uTime * .05, uTime * .02));
vec2 wg = (s1.rg - .5) * .75 + (s2.rg - .5) * .55;
float churn = 0.;
for (int i = 0; i < 6; i++) {
  vec2 d = vW.xz - uCart[i].xy; float r = length(d); if (r > 16.) continue;
  float sp = length(uCart[i].zw); vec2 n = d / max(r, .01);
  float ring = sin(r * 4.6 - uTime * 11.) * exp(-r * .5) * smoothstep(.5, 1.6, r);
  wg += n * ring * 2.4;
  churn += exp(-r * r * .2) * .7 + max(0., ring) * .45;
  if (sp > 1.) { vec2 f = uCart[i].zw / sp; float back = -dot(d, f), side = d.x * f.y - d.y * f.x;
    if (back > 0.) { float arm = abs(side) - (.9 + back * .34), fade = exp(-back * .17) * min(1., sp * .08);
      float v = exp(-arm * arm * 2.5) * fade; churn += v * .9 + exp(-side * side * .9) * fade * .7;
      wg += vec2(f.y, -f.x) * sign(side) * sin(arm * 3.5) * exp(-arm * arm * .6) * fade * 2.2; } }
}
float shore = clamp(vShore, 0., 1.), lace = wv(wp * .23 + wg * .04).b;
float foam = clamp(smoothstep(.62, 1., shore + (lace - .4) * .45) + churn * smoothstep(.1, .7, lace + churn * .25), 0., 1.);
vec3 wc = mix(mix(uDeep, uShal, .55), uShal, s1.a);
#if WQ == 0
wc *= .7; // opaque here, so keep it closer to wet road
#endif
diffuseColor.rgb = mix(wc, uFoam, foam);`,
    fRough: 'roughnessFactor=mix(mix(.25,.07,near),.7,foam);',
    fNormal: /* glsl */`
vec3 wFine = normalize(normal + mat3(viewMatrix) * vec3(wg.x, 0., wg.y) * .24);
normal = normalize(normal + mat3(viewMatrix) * vec3(wg.x, 0., wg.y) * .13 * (.3 + .7 * near) * (1. - foam * .6));`,
    // clear where you look down into it, a mirror at a low angle
    fOut: /* glsl */`
outgoingLight += diffuseColor.rgb * uGlow;
{ float fr = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.); diffuseColor.a = clamp(mix(.5, .96, fr) + foam * .6, 0., 1.); }
` + GLITTER,
  });
  m.setCart = (i, x = 1e6, z = 1e6, vx = 0, vz = 0) => carts[i].set(x, z, vx, vz);
  return m;
}

// Falling water. Geometry needs aS (vec2 or more): x = metres across, y = metres below the lip (0 down to -H), z = H, the whole height.
const falls = new Map();
export function fallsMat({ q = 2, print = 'sunset' } = {}) {
  const key = print + q; if (falls.has(key)) return falls.get(key);
  const U = common(print);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0, side: THREE.DoubleSide });
  m.defines = { STANDARD: '', WQ: q };
  patch(m, 'falls' + q, U, {
    vPars: 'attribute vec4 aS; varying vec3 vW; varying float vShore; varying vec3 vF;', vMove: 'vW=(modelMatrix*vec4(transformed,1.)).xyz; vF=aS.xyz; vShore=0.;', fPars: FPARS + ' varying vec3 vF;',
    fColor: /* glsl */`
float x = vF.x, d = -vF.y, y = d / vF.z;
// the water gathers speed: the pattern stretches as it falls
float fall = sqrt(d + 3.) * 2.6 - uTime * 2.1;
float warp = wv(vec2(x * .045, fall * .05)).a - .5;
float a = wv(vec2(x * .13 + warp * .2, fall * .055)).a, b = wv(vec2(x * .37 + warp * .4, fall * .11 - uTime * .13)).a, f = wv(vec2(x * .9, fall * .21 - uTime * .31)).a;
float lace = wv(vec2(x * .11 + warp * .3, fall * .12)).b;
float body = a * .5 + b * .32 + f * .18;
if (y > .7 && body * .8 + f * .25 < smoothstep(.7, 1.08, y) * .72) discard;
float wd = length(vW - cameraPosition);
if (wd < 14. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .0058)))) > smoothstep(8., 14., wd)) discard; // never a curtain in front of the eye
float white = smoothstep(.36, .74, b * .45 + f * .25 + a * .3 + y * .16);
white = max(white, 1. - smoothstep(.0, .035, y + (a - .5) * .05)); // the broken lip
white = clamp(max(max(white, lace * smoothstep(.2, .8, y)), smoothstep(.55, .97, y + (a - .5) * .3)), 0., 1.); // foam gathers toward the foot
vec3 wc = mix(uDeep, uShal, smoothstep(.15, .6, a * .7 + f * .3)) * (.9 + .2 * b); wc = mix(wc, uFoam, .16);
white *= .82 + .18 * f;
diffuseColor.rgb = mix(wc, uFoam, white);`,
    fRough: 'roughnessFactor=mix(.16,.8,white);',
    fNormal: 'normal = normalize(normal + mat3(viewMatrix) * vec3(a - .5 + (b - .5) * 1.2, 0., f - .5) * 1.1);',
    fOut: 'outgoingLight += diffuseColor.rgb * (uGlow * 1.4 + white * .08); // light comes through the water',
  });
  falls.set(key, m); return m;
}

// Spray at the foot of falls. list: [x, y, z, size]. One draw; the puffs rise, swell and thin out on the shared clock.
export function mist(list, { q = 2, print = 'sunset' } = {}) {
  const T = TINT[print] || TINT.sunset, P = LIGHT[print] || LIGHT.sunset, R = rng(611), per = q > 1 ? 9 : q > 0 ? 6 : 3, n = list.length * per;
  const A = new Float32Array(n * 4), B = new Float32Array(n * 2);
  list.forEach((c, i) => { for (let j = 0; j < per; j++) { const k = i * per + j; A.set([c[0] + R.range(-0.45, 0.45) * c[3], c[1] + R.range(-0.08, 0.06) * c[3], c[2] + R.range(-0.25, 0.25) * c[3], c[3] * R.range(0.55, 1)], k * 4); B.set([(j + R()) / per, R.range(0.12, 0.22)], k * 2); } });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tWave: { value: waves() }, uTime: wind.time, col: { value: C(T.foam).lerp(C(P.fog), 0.25).multiplyScalar(lampsLit(print) || print === 'ember' ? 0.5 : 0.9) } },
    vertexShader: /* glsl */`attribute vec4 aA; attribute vec2 aB; uniform float uTime; varying vec2 vU; varying float vA, vS;
      void main(){ float k = fract(uTime * aB.y + aB.x); vec3 c = aA.xyz + vec3(0., k * aA.w * .6, 0.); vec4 mv = viewMatrix * vec4(c, 1.);
        float s = aA.w * (.25 + .45 * k); mv.xy += position.xy * s; vU = position.xy; vS = aB.x; vA = smoothstep(0., .2, k) * (1. - k) * smoothstep(6., 30., -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`uniform sampler2D tWave; uniform vec3 col; varying vec2 vU; varying float vA, vS;
      void main(){ float n = texture2D(tWave, vU * .28 + vS * 7.).a; float a = clamp(1. - length(vU) - (n - .5) * .9, 0., 1.) * vA * .9; if (a < .01) discard;
        gl_FragColor = vec4(col * (.85 + .3 * n + .12 * vU.y), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2;
  return { mesh, dispose() { g.dispose(); m.dispose(); mesh.removeFromParent(); } };
}
