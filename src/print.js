// Materials and picture of the whole game. Solid things are physically lit standard materials with small patches;
// effects drawn as flat colour go through customMat. Light: look/materials.js, picture: look/post.js.
import * as THREE from 'three';
import { AIR, AIR_GLSL, LOOK, Rig, TIER, adopt, installLook, register, setTier, wind } from './look/materials.js';
import { Post } from './look/post.js';

THREE.ColorManagement.enabled = true; installLook();
const V3 = THREE.Vector3;
// A colour as written, for customMat shaders, which think in screen colours. For lit materials use new THREE.Color(hex).
export const col = (h) => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace);
const C = col;

// uAmbT to uSkyR, uLit and uSun are screen colours and directions for customMat shaders. uReal stays 1: there is one look.
export const U = {
  uTime: wind.time, uSun: { value: new V3(0, 0.35, -1).normalize() }, uLit: { value: new V3(-0.42, 0.8, 0.42).normalize() }, uEye: { value: new V3() },
  uShade: { value: C(0x3a3f78) }, uGrade: { value: new V3(1, 1, 1) }, uHaze: { value: C(0xffc79a) }, uHaze2: { value: C(0xffe2b0) }, uFog: { value: 0.0013 },
  uReal: { value: 1 }, uNight: { value: 0 }, uWet: { value: 0 }, uAmbT: { value: C(0x707ca8) }, uAmbB: { value: C(0xa8807a) }, uSunC: { value: C(0xffd9a0) }, uSkyR: { value: C(0xffb98c) }, uExpo: { value: 1.2 }, tNoise: { value: null }, ...AIR,
};
// Value noise baked once: one filtered fetch instead of four hashes per layer.
function noiseTexture() {
  const S = 512, d = new Uint8Array(S * S), F = Math.fround, fr = (v) => F(v - Math.floor(v));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let a = fr(F(x * 0.12334)), b = fr(F(y * 0.45621)); const k = F(a * F(a + 45.32) + b * F(b + 45.32)); a = F(a + k); b = F(b + k); d[y * S + x] = fr(F(a * b)) * 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
U.tNoise.value = noiseTexture();

// Shader tiers. Q: 2 high, 1 mid, 0 low (no shadow, no detail noise, reflections from four colours). Usable as `#if Q>1` in any patched material.
export function setShader(q) { setTier(q); }
// The see-through dither is only compiled into a cart while it is actually fading, so everything else keeps early depth test.
export function syncFade(model) {
  const on = model.fade.value < 0.995, m = model.rigid; if (!m?.defines || !!m.defines.FADE === on) return;
  for (const q of [model.rigid, model.swim, model.cloth, model.fur, ...(model.mats || [])]) { if (!q || !!q.defines.FADE === on) continue; if (on) q.defines.FADE = 1; else delete q.defines.FADE; q.needsUpdate = true; }
}

const NOISE = 'uniform sampler2D tNoise; float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture2D(tNoise,(i+f+.5)/512.).x; }\n float h21(vec2 p){ p=mod(p,512.); p=fract(p*vec2(.12334,.45621)); p+=dot(p,p+45.32); return fract(p.x*p.y); }\n';
const LIN = 'vec3 toLin(vec3 c){ return mix(c/12.92,pow((max(c,0.)+.055)/1.055,vec3(2.4)),step(.04045,c)); }\n';
const DITHER = 'float bay2(vec2 a){ a=floor(a); return fract(a.x*.5+a.y*a.y*.75); }\nfloat dith(){ return bay2(gl_FragCoord.xy*.5)*.25+bay2(gl_FragCoord.xy)+.03; }\n';

/* ---------- lit materials ---------- */
const META = new WeakMap(); // material -> { make, kind, v }
// One material used by both plain and instanced meshes makes three re-check its program on every switch: split them once.
function split(o) {
  const m = o.material, M = META.get(m); if (!M) return; const kind = o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0; if (M.kind === undefined) M.kind = kind;
  if (M.kind !== kind) { const v = (M.root || M).v ||= []; if (!v[kind]) { const c = M.make(); Object.assign(META.get(c), { kind, root: M.root || M }); v[kind] = c; } o.material = v[kind]; }
}
const put = (src, at, add, before) => src.replace(`#include <${at}>`, before ? `${add}\n#include <${at}>` : `#include <${at}>\n${add}`);
// A standard material with patches. vPars, vColor;
// fPars, fStart, fColor (diffuseColor), fRough (roughnessFactor, metalnessFactor), fNormal (normal, view space; toView(world) helps), fGlow (totalEmissiveRadiance), fOut (outgoingLight).
// In the fragment shader vAir is the way from the eye to the point, worldPos() the point itself.
function litMat({ params = {}, defines = {}, uniforms = {}, ...S }) {
  const make = () => {
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...params }), vert = (v) => { v = put(v, 'common', S.vPars || ''); if (S.vColor) v = v.replace('#include <color_vertex>', S.vColor); return v; };
    m.defines = { STANDARD: '', ...defines }; m.uniforms = uniforms; const key = Object.values(S).join('|');
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, m.uniforms); s.vertexShader = vert(s.vertexShader); let f = s.fragmentShader;
      f = put(f, 'fog_pars_fragment', NOISE + LIN + DITHER + 'vec3 worldPos(){ return vAir+cameraPosition; }\nvec3 toView(vec3 n){ return mat3(viewMatrix)*n; }\nvec3 toWorld(vec3 n){ return n*mat3(viewMatrix); }\n' + (S.fPars || ''));
      if (S.fStart) f = put(f, 'clipping_planes_fragment', S.fStart); if (S.fColor) f = put(f, 'color_fragment', S.fColor); if (S.fRough) f = put(f, 'metalnessmap_fragment', S.fRough); if (S.fNormal) f = put(f, 'normal_fragment_maps', S.fNormal); if (S.fGlow) f = put(f, 'emissivemap_fragment', S.fGlow); if (S.fOut) f = put(f, 'opaque_fragment', S.fOut, true);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => key; adopt(m); META.set(m, { make });
    return m;
  };
  return make();
}

// Vertex colours are linear, their alpha is 1 for surfaces and 0 for lamps. Yellow gold turns to metal on glossy things.
const VCOLOR = /* glsl */`
vColor=vec4(1.);
#ifdef USE_COLOR_ALPHA
 vColor=color;
#elif defined(USE_COLOR)
 vColor.rgb=color;
#endif
{ vec3 q=sqrt(vColor.rgb); vMe=smoothstep(.45,.75,q.r-q.b)*smoothstep(.55,.7,q.g)*step(.5,vColor.a); }`;
const FPARS = 'uniform vec4 uTint; uniform float uFade, uGloss, uRim, uLamp, uFill; uniform vec3 uSunL; varying float vMe;';
const FSTART = /* glsl */`
#ifdef FADE
 if(dith()>uFade) discard;
#endif`;
const FCOLOR = /* glsl */`
#if Q>0
 vec3 wp=worldPos(); if(uGloss<.3) diffuseColor.rgb*=.92+vnoise(wp.xz*5.+wp.y*7.)*.16;
#endif`;
const FROUGH = 'metalnessFactor=vMe*smoothstep(.3,.6,uGloss)*.9; roughnessFactor=mix(roughnessFactor,.3,metalnessFactor);';
const FGLOW = /* glsl */`
{ float g=1.-vColor.a; vec3 V=normalize(vViewPosition); float f=1.-abs(dot(normal,V)); totalEmissiveRadiance+=vColor.rgb*g*uLamp*(1.1-f*.45); diffuseColor.rgb*=1.-g*.75;
  if(uRim>0.) totalEmissiveRadiance+=uSunL*f*f*f*uRim*.55*smoothstep(-.2,.6,toWorld(normal).y)+diffuseColor.rgb*uFill*(1.-f);
}`;
const FOUT = 'outgoingLight=mix(outgoingLight,uTint.rgb*uTint.rgb*.9,uTint.a);';
export function printMat({ gloss = 0.12 } = {}) {
  return litMat({
    params: { vertexColors: true, roughness: Math.max(0.3, 0.95 - gloss * 0.85), metalness: 0 },
    uniforms: { tNoise: U.tNoise, uLamp: U.uLamp, uFill: U.uFill, uSunL: U.uSunL, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uFade: { value: 1 }, uGloss: { value: gloss }, uRim: { value: 0 } },
    vPars: 'varying float vMe;', vColor: VCOLOR, fPars: FPARS, fStart: FSTART, fColor: FCOLOR, fRough: FROUGH, fGlow: FGLOW, fOut: FOUT,
  });
}
/* ---------- flat effects ---------- */
// Soft effects: premultiplied colour. An alpha below the brightest channel makes them glow.
export const SOFT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const COMMON = /* glsl */`
uniform float uTime, uReal, uNight_; uniform vec3 uAmbT, uAmbB, uSunC, uSkyR, uSun, uLit, uEye, uShade, uGrade;
${NOISE}${AIR_GLSL}
float dots(float d){ return 1.-clamp(d,0.,1.); }
vec3 haze(vec3 c, vec3 w){ vec4 a=air(w-uEye,w.y); return mix(c,pow(min(a.rgb*uExpo,1.),vec3(.4545)),a.a); }
`.replace(', uNight_', '');
// The shader writes screen colours; this turns them into light so that the tone curve gives the same colour back. Glow is lifted above white.
const OUT = /* glsl */`
void main(){ art(); vec4 g=gl_FragColor;
#ifdef SOFTY
 float m=max(max(g.r,max(g.g,g.b)),max(g.a,1e-4)); vec3 c=toLin(min(g.rgb/m,1.)); gl_FragColor=vec4(c*m*(1.+max(0.,m-g.a)*1.6)/uExpo,min(g.a,1.));
#else
 vec3 c=toLin(max(g.rgb,0.)); float p=max(c.r,max(c.g,c.b)); if(p>.76){ float q=min(p,.89); c*=(.0576/(1.-q)+.52)*max(1.,p)/p; } float n=min(c.r,min(c.g,c.b)); c+=n<.04?sqrt(n*.16)-n:.04; gl_FragColor=vec4(c/uExpo,1.);
#endif
}`;
// For effects and backdrops with their own flat colour. Fragment shaders use #COMMON and write gl_FragColor in screen colours; { linear: 1 } in extra: linear light instead.
export function customMat(vertexShader, fragmentShader, uniforms = {}, extra = {}) {
  const { cast, linear, ...rest } = extra, soft = rest.blending !== undefined, has = fragmentShader.includes('#COMMON'), head = (has ? '' : '') + 'uniform float uExpo;\n' + LIN;
  let f = has ? head + fragmentShader.replace('#COMMON', COMMON) : head + fragmentShader; if (!linear) f = f.replace('void main()', 'void art()') + OUT;
  return register(new THREE.ShaderMaterial({ defines: soft ? { SOFTY: 1 } : {}, vertexShader, fragmentShader: f, uniforms: { ...U, ...uniforms }, side: THREE.DoubleSide, ...rest }));
}

/* ---------- the picture ---------- */
export class Printer {
  constructor(renderer) {
    this.r = renderer; this.samples = 4; this.scale = 1; this.q = 2; this.half = false; this.tick = 0; this.age = 0; this.post = new Post(renderer, U.uTime); this.rig = new Rig(renderer); this.u = this.post.u; this.mood = -1;
    // Near things first so hidden pixels are never shaded; the sky (renderOrder -10) goes last of all.
    const late = (o) => (o.renderOrder === -10 ? 1e6 : o.renderOrder); renderer.setOpaqueSort?.((a, b) => a.groupOrder - b.groupOrder || late(a) - late(b) || Math.floor(a.z / 60) - Math.floor(b.z / 60) || a.material.id - b.material.id || a.z - b.z);
  }
  get rt() { return this.post.rt; }
  get bloom() { return this.post.bloom; } set bloom(v) { this.post.bloom = v; }
  // level: 0 low, 1 mid, 2 high. Shaders, post and shadow map follow; `force` rebuilds targets after a lost context.
  setLevel(q, real, force) { setShader(q); this.q = q; this.post.level(q); this.rig.level(q, force); if (force) this.post.dispose(); this.age = 0; this.tick = 0; }
  size(w, h, dpr) { this.post.size(Math.max(4, Math.round(w * dpr * this.scale)), Math.max(4, Math.round(h * dpr * this.scale)), this.samples); }
  // Cached walk, refreshed a few times a second: adopts new materials, splits shared ones, decides who casts a shadow.
  scan(scene) {
    this.rig.attach(scene); if (this.mood !== LOOK.version) { this.mood = LOOK.version; this.post.mood(); U.uExpo.value = LOOK.M.exp; }
    const kids = scene.children, last = kids[kids.length - 1]; if (this.scene0 === scene && this.last === last && this.age-- > 0) return; this.scene0 = scene; this.last = last; this.age = 20;
    const walk = (o, moving) => { // moving: the cart this mesh belongs to
      if (o.userData.racer === true) moving = o;
      if (o.isMesh) {
        const own = META.has(o.material); if (own) split(o); else if (o.material.isMeshStandardMaterial) adopt(o.material); const m = o.material;
        if (own) { o.receiveShadow = true; o.castShadow = !o.userData.noCast; }
        else if (o.userData.noCast) o.castShadow = false;
        else if (moving) { const u = o.userData; u.casts ??= o.castShadow; o.castShadow = u.casts && !moving.userData.dim && (this.q > 1 || (!this.half && (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)).radius > 0.45)); } // rivals further off keep only the soft patch under them
      }
      const c = o.children; for (let i = 0; i < c.length; i++) walk(c[i], moving);
    };
    walk(scene, null);
  }
  // Sun shadows: one map that follows the action. `half` (set by the frame-rate governor) redraws it every other frame.
  shadows(scene, at, on) { scene.updateMatrixWorld(); this.scan(scene); this.rig.aim(at, !!on, !(this.half && this.tick++ & 1)); }
  render(scene, camera) {
    U.uEye.value.copy(camera.position); const r = this.r; r.setRenderTarget(this.post.rt); r.setClearColor(0x000000, 1); r.render(scene, camera); this.post.render(camera);
  }
}
