// The light of the game: one sun, the sky as environment, air perspective, and the patches every lit material shares.
// Any MeshStandardMaterial in the scene is adopted before its first compile, so art modules need nothing from here.
import * as THREE from 'three';
import { LIGHT, wind } from './shared.js';

const V3 = THREE.Vector3, C = (h) => new THREE.Color(h);
// What LIGHT does not say: exposure, env (times LIGHT envK), white (paler sun), fill (soft light on the carts from the camera), air (times LIGHT fogK), sun glow in the air, bloom and the grade of the finished picture.
export const MOOD = {
  sunset: { exp: 1.18, env: 1.15, white: 0.35, fill: 0.16, air: 0.6, glow: 0xffb060, glowK: 0.55, low: 0.30, bloom: 0.30, lamp: 1.5, sat: 1.10, con: 1.05, shade: [0.99, 1.0, 1.02], lite: [1.0, 1.0, 1.0] },
  night: { exp: 1.75, env: 1.35, white: 0.1, fill: 0.34, air: 0.7, glow: 0xa8b4ff, glowK: 0.22, low: 0.22, bloom: 0.55, lamp: 1.9, sat: 1.12, con: 1.05, shade: [0.96, 0.97, 1.06], lite: [1.02, 1.0, 0.98] },
  winter: { exp: 1.0, env: 1, white: 0, fill: 0.08, air: 0.8, glow: 0xffd8b0, glowK: 0.35, low: 0.34, bloom: 0.26, lamp: 1.7, sat: 1.12, con: 1.06, shade: [0.97, 0.985, 1.04], lite: [1.02, 1.0, 0.97] },
  storm: { exp: 1.65, env: 1.3, white: 0.15, fill: 0.2, air: 0.8, glow: 0xffb074, glowK: 0.30, low: 0.34, bloom: 0.34, lamp: 1.5, sat: 1.14, con: 1.07, shade: [0.96, 0.99, 1.03], lite: [1.03, 1.0, 0.96] },
  dawn: { exp: 1.12, env: 1.1, white: 0.2, fill: 0.14, air: 0.75, glow: 0xffb4bc, glowK: 0.40, low: 0.40, bloom: 0.34, lamp: 1.5, sat: 1.10, con: 1.03, shade: [0.98, 1.01, 1.02], lite: [1.02, 1.0, 0.99] },
  noon: { exp: 1.0, env: 1.1, white: 0.15, fill: 0.1, air: 0.5, glow: 0xfff0c8, glowK: 0.25, low: 0.20, bloom: 0.24, lamp: 1.3, sat: 1.14, con: 1.06, shade: [0.98, 0.99, 1.03], lite: [1.02, 1.0, 0.98] },
  ember: { exp: 1.6, env: 1.35, white: 0.35, fill: 0.3, air: 0.6, glow: 0xff7030, glowK: 0.28, low: 0.22, bloom: 0.40, lamp: 1.7, sat: 1.06, con: 1.04, shade: [0.97, 0.98, 1.03], lite: [1.02, 1.0, 0.97] },
  aurora: { exp: 1.75, env: 1.4, white: 0.1, fill: 0.34, air: 0.65, glow: 0x80ffd0, glowK: 0.20, low: 0.22, bloom: 0.55, lamp: 1.9, sat: 1.14, con: 1.05, shade: [0.95, 1.0, 1.06], lite: [1.0, 1.01, 0.99] },
};
// Shared uniforms. uAmb0..3: the light of the sky as a soft ball (mean, then x, y, z), good for everything but reflections.
export const AIR = {
  uAirA: { value: C(0xf3b79a) }, uAirB: { value: C(0xffd7a0) }, uAirG: { value: C(0xffb060) }, uAirK: { value: new THREE.Vector4(0.0013, 0.3, 0.96, 0) }, uAirSun: { value: new V3(0, 0.4, -1).normalize() },
  uAmb0: { value: new V3(1, 1, 1) }, uAmb1: { value: new V3() }, uAmb2: { value: new V3() }, uAmb3: { value: new V3() }, uLamp: { value: 1.5 }, uFill: { value: 0.15 }, uSunL: { value: C(0xffd4a0) },
  uSee: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, // clear view: cart, road ahead, further ahead (clearview.js)
};
// envScene: the painted sky, set by the world; the environment map is taken from it.
export const LOOK = { print: '', version: 0, envScene: null, L: LIGHT.sunset, M: MOOD.sunset, dir: new V3(0, 1, 0) };

const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// Radiance of the procedural sky in one direction (linear). The sun's own disc is left out: the lamp does that.
function skyAt(K, x, y, z, o) {
  const a = ss(0.12, 0.7, y), b = ss(0, 0.2, y), g = ss(0, -0.12, y), m = Math.max(0, x * LOOK.dir.x + y * LOOK.dir.y + z * LOOK.dir.z), s = Math.pow(m, 8) * 0.45 + Math.pow(m, 90) * 3;
  for (const k of ['r', 'g', 'b']) { let v = y > 0 ? K.low[k] + (K.mid[k] + (K.top[k] - K.mid[k]) * a - K.low[k]) * b : K.low[k] + (K.ground[k] - K.low[k]) * g; o[k] = v + K.sun[k] * s; }
  return o;
}
// Called by the world for its weather and time of day.
export function setPrint(id, mirror) {
  const key = id + (mirror ? 'm' : ''); if (LOOK.print === key) return; const L = LIGHT[id] || LIGHT.sunset, M = MOOD[id] || MOOD.sunset; Object.assign(LOOK, { print: key, L, M }); LOOK.version++;
  LOOK.dir.set(L.dir[0] * (mirror ? -1 : 1), L.dir[1], L.dir[2]).normalize(); AIR.uAirSun.value.copy(LOOK.dir);
  AIR.uAirA.value.set(L.fog); AIR.uAirB.value.set(L.low).lerp(C(L.fog), 0.35); AIR.uAirG.value.set(M.glow).multiplyScalar(M.glowK); AIR.uAirK.value.set(L.fogK * M.air, M.low, 0.94, 0); AIR.uLamp.value = M.lamp; AIR.uFill.value = M.fill; AIR.uSunL.value.set(L.sun).multiplyScalar(L.sunK / 4);
  const K = { top: C(L.top), mid: C(L.mid), low: C(L.low), ground: C(L.ground), sun: C(L.sun) }; LOOK.K = K;
  const o = {}, n = 900, A = [AIR.uAmb0.value, AIR.uAmb1.value, AIR.uAmb2.value, AIR.uAmb3.value]; for (const v of A) v.set(0, 0, 0);
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), p = i * 2.399963, x = Math.cos(p) * r, z = Math.sin(p) * r; skyAt(K, x, y, z, o); [1, x, y, z].forEach((w, j) => { A[j].x += o.r * w; A[j].y += o.g * w; A[j].z += o.b * w; }); }
  A[0].multiplyScalar(Math.PI / n); for (let j = 1; j < 4; j++) A[j].multiplyScalar(((2 * Math.PI) / 3) * (3 / n));
}
function envTexture(renderer) {
  const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(LOOK.envScene, 0, 1, 100, { size: 128 }); g.dispose(); return rt;
}

/* ---------- shader text ---------- */
// air(): v is the way from the eye to the point, wy its height. rgb is the colour of the air, a how much of it is in between.
export const AIR_GLSL = /* glsl */`
uniform vec3 uAirA, uAirB, uAirG, uAirSun; uniform vec4 uAirK;
vec4 air(vec3 v, float wy){ float l=length(v); float t=max(0.,dot(v/max(l,1e-3),uAirSun)), h=t*.5+.5; float f=1.-exp(-pow(l*uAirK.x,1.35)); f+=clamp((18.-wy)*.006,0.,uAirK.y)*clamp(l*.0035-.1,0.,1.);
  float t2=t*t; t2*=t2; return vec4(mix(uAirA,uAirB,h*h*h)+uAirG*t2*t2*t2, clamp(f,0.,uAirK.z)); }
`;
const CH = THREE.ShaderChunk, FOG = { pv: CH.fog_pars_vertex, v: CH.fog_vertex, pf: CH.fog_pars_fragment, f: CH.fog_fragment };
let done = false;
// Clear view (clearview.js): CLEAR 3 opens the way to the cart and the road ahead, CLEAR 1 only to the cart. p: from the eye to the point.
export const CLEAR_GLSL = /* glsl */`
#ifdef CLEAR
uniform vec4 uSee[3];
float clearD(){ vec2 a=floor(gl_FragCoord.xy), b=floor(a*.5); return fract(b.x*.5+b.y*b.y*.75)*.25+fract(a.x*.5+a.y*a.y*.75)+.03; }
float clearK(vec3 p){ float k=smoothstep(3.,7.5,length(p));
  for(int i=0;i<CLEAR;i++){ vec3 a=uSee[i].xyz-cameraPosition; float L=length(a); a/=L; float t=dot(p,a), R=mix(1.4,uSee[i].w,t/L); if(t>0.&&t<L-(i==0?1.6:7.)) k=min(k,smoothstep(R*.85,R*1.3,length(p-a*t))); }
#if CLEAR==1
  k=max(k,.05);
#endif
#ifdef FALLS
  k=min(k,smoothstep(13.,34.,length(p)));
#endif
  return k; }
#endif`;
export function installLook() {
  if (done) return; done = true;
  CH.clipping_planes_fragment += '\n#if defined(CLEAR) && defined(AIR)\n float clearA=1.; { float k=clearK(vAir); clearA=sqrt(k);\n #ifdef SMOOTH\n if(clearA<.03) discard; clearA=clamp(clearA+(clearD()-.5)*.24,0.,1.);\n #else\n if(k<.98&&clearA<clearD()) discard;\n #endif\n }\n#endif\n';
  CH.fog_pars_vertex = `#ifdef AIR\n varying vec3 vAir;\n#else\n${FOG.pv}\n#endif`;
  CH.fog_vertex = `#ifdef AIR\n vAir=mvPosition.xyz*mat3(viewMatrix);\n#else\n${FOG.v}\n#endif`;
  CH.fog_pars_fragment = `#ifdef AIR\n varying vec3 vAir;\n${AIR_GLSL}\n${CLEAR_GLSL}\n#else\n${FOG.pf}\n#endif`;
  CH.fog_fragment = `#if defined(CLEAR) && defined(SMOOTH) && defined(AIR)\n gl_FragColor.a=clearA;\n#endif\n#ifdef AIR\n { vec4 aq=air(vAir,vAir.y+cameraPosition.y); gl_FragColor.rgb=mix(gl_FragColor.rgb,aq.rgb,aq.a); }\n#else\n${FOG.f}\n#endif`;
  // Fixed soft pattern instead of a rotating one: no crawling grain. High takes five taps, below that two; each is a free 2x2 filter.
  const a = CH.shadowmap_pars_fragment.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), b = CH.shadowmap_pars_fragment.indexOf('}', CH.shadowmap_pars_fragment.indexOf(') * 0.2;', a));
  if (a > 0) CH.shadowmap_pars_fragment = CH.shadowmap_pars_fragment.slice(0, a) + /* glsl */`
    if(shadowIntensity<=0.) return 1.; vec2 k=shadowRadius/shadowMapSize; float z=shadowCoord.z; vec2 q=shadowCoord.xy;
    #if defined(Q) && Q<2
      shadow=.5*(texture(shadowMap,vec3(q+k*vec2(.45,.3),z))+texture(shadowMap,vec3(q-k*vec2(.45,.3),z)));
    #else
      shadow=.2*(texture(shadowMap,vec3(q,z))+texture(shadowMap,vec3(q+k*vec2(1.3,.5),z))+texture(shadowMap,vec3(q+k*vec2(-1.3,-.5),z))+texture(shadowMap,vec3(q+k*vec2(-.5,1.3),z))+texture(shadowMap,vec3(q+k*vec2(.5,-1.3),z)));
    #endif
    vec2 eg=abs(q-.5)*2.; shadow=mix(shadow,1.,smoothstep(.84,1.,max(eg.x,eg.y)));
  ` + CH.shadowmap_pars_fragment.slice(b); else console.warn('shadow chunk changed: stock filter in use');
  // Diffuse sky light comes from four colours instead of a map lookup; low takes its reflections from them too.
  const E = CH.envmap_physical_pars_fragment;
  CH.envmap_physical_pars_fragment = '#ifdef AIR\n uniform vec3 uAmb0,uAmb1,uAmb2,uAmb3;\n#endif\n' + E
    .replace('vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );', '#ifdef AIR\n return max(vec3(0.),uAmb0+uAmb1*worldNormal.x+uAmb2*worldNormal.y+uAmb3*worldNormal.z)*envMapIntensity;\n#endif\n vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );')
    .replace('vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );', '#if defined(AIR) && Q<1\n return max(vec3(0.),uAmb0+(uAmb1*reflectVec.x+uAmb2*reflectVec.y+uAmb3*reflectVec.z)*1.5)*.3183*envMapIntensity;\n#endif\n vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );');
}

/* ---------- quality tier and adoption ---------- */
export const TIER = { q: 2 }; const MATS = new Set(), known = new WeakSet();
const tune = (m) => { const d = (m.defines ||= {}); d.Q = TIER.q; if (d.CLEAR) { m.alphaToCoverage = TIER.q > 0; if (TIER.q > 0) d.SMOOTH = 1; else delete d.SMOOTH; } }; // cut parts melt away by anti-aliasing samples, on low by dots
export const register = (m) => { if (known.has(m)) return m; known.add(m); tune(m); MATS.add(new WeakRef(m)); return m; };
export function setTier(q) { if (TIER.q === q) return; TIER.q = q; for (const w of MATS) { const m = w.deref(); if (!m) { MATS.delete(w); continue; } tune(m); m.needsUpdate = true; } }
// Gives a standard material the shared air, sky light and quality tier. Its own onBeforeCompile keeps working.
export function adopt(m) {
  if (known.has(m) || !m.isMeshStandardMaterial) return m; register(m); m.defines.AIR = 1; const inner = m.onBeforeCompile, own = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null, key = own ? null : inner.toString();
  m.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, AIR); inner.call(m, s, r); }; m.customProgramCacheKey = () => (own ? own.call(m) : key); m.needsUpdate = true; return m;
}

/* ---------- the lamp rig ---------- */
export class Rig {
  constructor(renderer) {
    this.r = renderer; this.sun = new THREE.DirectionalLight(0xffffff, 1); this.version = -1; this.right = new V3(); this.up = new V3(); this.p = new V3(); this.half = 62; this.fog = new THREE.FogExp2(0xffffff, 0.001);
    const s = this.sun.shadow; s.bias = -0.00035; s.normalBias = 0.07; s.radius = 1.5; s.camera.near = 1; s.camera.far = 420;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  }
  level(q, fresh) {
    const s = this.sun.shadow, S = q > 1 ? 2048 : 1024; this.sun.castShadow = q > 0; if (fresh || s.mapSize.x !== S) { s.map?.dispose(); s.map = null; } s.mapSize.set(S, S); const h = (this.half = q > 1 ? 62 : 52); Object.assign(s.camera, { left: -h, right: h, top: h, bottom: -h }); s.camera.updateProjectionMatrix(); s.radius = q > 1 ? 2 : 1.3; s.normalBias = q > 1 ? 0.19 : 0.24;
    if (fresh) { this.env = null; this.version = -1; }
  }
  // Put the lamp, the sky light and the air into a scene; redo them when the print changed.
  attach(scene) {
    if (this.version !== LOOK.version && LOOK.K && LOOK.envScene) {
      this.version = LOOK.version; const { L, dir } = LOOK; this.sun.color.set(L.sun).lerp(C(0xffffff), LOOK.M.white); this.sun.intensity = L.sunK; this.fog.color.set(L.fog); this.fog.density = L.fogK; const old = this.env; this.env = envTexture(this.r); old?.dispose();
      this.right.set(0, 1, 0).cross(dir).normalize(); this.up.copy(dir).cross(this.right).normalize();
    }
    if (this.scene === scene && scene.environment === this.env?.texture) return; this.scene = scene; scene.add(this.sun, this.sun.target); scene.fog = this.fog; if (this.env) scene.environment = this.env.texture; scene.environmentIntensity = LOOK.L.envK * LOOK.M.env; scene.environmentRotation.set(0, 0, 0);
  }
  // The map moves in whole texels, so shadow edges stand still while the cart drives.
  aim(at, on, fresh) {
    const s = this.sun, sh = s.shadow; sh.intensity = on ? 1 : 0; if (!on || !s.castShadow) { if (this.idle !== LOOK.version) { this.idle = LOOK.version; s.target.position.set(0, 0, 0); s.position.copy(LOOK.dir); s.target.updateMatrixWorld(true); s.updateMatrixWorld(true); } return; } this.idle = -1; if (!fresh) return; const k = (this.half * 2) / sh.mapSize.x, { right: R, up: U, p } = this, d = LOOK.dir, a = Math.round(at.dot(R) / k) * k, b = Math.round(at.dot(U) / k) * k, c = Math.round(at.dot(d) / k) * k;
    p.set(R.x * a + U.x * b + d.x * c, R.y * a + U.y * b + d.y * c, R.z * a + U.z * b + d.z * c); s.target.position.copy(p); s.position.copy(d).multiplyScalar(210).add(p); s.target.updateMatrixWorld(true); s.updateMatrixWorld(true); this.r.shadowMap.needsUpdate = true;
  }
}
export { wind };
