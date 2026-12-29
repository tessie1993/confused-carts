// The photo studio: renders small 3D sets with the game's own materials into transparent pictures for the menus and the race display.
//   const st = new Studio(renderer); const pic = st.shoot(group, { w: 256, h: 256, pos: [x,y,z], at: [x,y,z], fov: 30 }); pic.canvas / await st.url(pic)
// One picture costs one draw of the set at `ss` times the size. The game's renderer state is put back afterwards.
import * as THREE from 'three';
import { AIR, LOOK, adopt } from './materials.js';
import { LIGHT } from './shared.js';
import { propLight } from './props.js';

const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
// The tone curve and grade of a sunset race (post.js FINAL), with the alpha of the set kept.
const FS = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uExp, uSat;
vec3 neutral(vec3 c){ float x=min(c.r,min(c.g,c.b)), o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<.76) return c; float n=1.-.0576/(p+.24-.76); c*=n/p; return mix(c,vec3(n),1.-1./(.15*(p-n)+1.)); }
vec3 look(vec4 s){ vec3 c=neutral(max(s.rgb/max(s.a,1e-3)*uExp,0.)); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,uSat)); c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); return mix(c,c*c*(3.-2.*c),.12); }
void main(){ vec3 c=vec3(0.); float a=0.; for(int i=0;i<4;i++){ vec4 s=texture2D(t,vUv+(vec2(float(i-(i/2)*2),float(i/2))-.5)*px*1.0); float k=clamp(s.a,0.,1.); c+=look(vec4(s.rgb,k))*k; a+=k; } gl_FragColor=vec4(a>0.?c/a:c,a*.25); }`;

// Warm window left, cool sky right and above, pink floor glow: big soft boxes that show as clean streaks on lacquer and gold.
function boxes(front) {
  const s = new THREE.Scene(), box = (c, k, p, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x5b5680).multiplyScalar(0.55); box(0xffd9a8, 9, [-7, 4, 5], 5, 7); box(0x9fc4ff, 4.5, [8, 3, 1], 4, 8); box(0xfff0dc, 6, [0, 9, 1], 9, 4); box(0xff9a86, 1.6, [0, -7, 3], 14, 10); box(0xffb070, 3, [5, 2, -8], 5, 6); if (front) { box(0xffe6c4, front, [-1.5, 2.5, 9], 9, 6); box(0xffc9a0, front * 0.45, [2, -4, 8], 12, 5); } return s;
}

// The air and sky light of the studio, whatever weather the running world has: they are swapped in for one picture and put back.
const V = (...v) => new THREE.Vector3(...v), STILL = { uAirK: new THREE.Vector4(0, 0, 0, 0), uAmb0: V(1.185, 0.774, 0.783), uAmb1: V(-0.134, -0.088, -0.047), uAmb2: V(0.151, 0.142, 0.47), uAmb3: V(-0.176, -0.116, -0.062), uLamp: 1.5, uFill: 0.16, uSunL: new THREE.Color(1.15, 0.757, 0.404) };
export class Studio {
  // front: strength of a wide soft box behind the camera, for gold that shows its face
  constructor(renderer, { front = 0 } = {}) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    const sun = (this.sun = new THREE.DirectionalLight(0xffdcb0, 3.4)); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    const rim = (this.rim = new THREE.DirectionalLight(0x9fb8ff, 1.5)); this.scene.add(sun, sun.target, rim, rim.target);
    const pm = new THREE.PMREMGenerator(renderer), b = boxes(front); this.env = pm.fromScene(b, 0.03); pm.dispose(); b.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.85;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, uExp: { value: 1.15 }, uSat: { value: 1.12 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quad = new THREE.Mesh(g, this.mat); this.quad.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.quad); this.eye = new THREE.Camera(); this.rts = new Map();
  }
  // size: radius around `at` that casts and catches shadow. key: way to the main light. ss: supersampling 1 to 3. light: colour of the main light.
  // crop: [x, y, w, h] in parts of the view, from the top left; w and h of the picture are then those of the crop, `aspect` that of the view. keep: false frees the big buffers at once (for sizes used only one time).
  // sunC, rimC, rim, sat: colours of the lamps and the picture. amb: { uAmb0 ... } other sky light. glow: how bright lit paper is, as in that print.
  shoot(set, { w, h, pos = [4, 3, 8], at = [0, 1, 0], up = [0, 1, 0], fov = 28, size = 6, key = [-0.62, 0.72, 0.62], back = [0.7, 0.5, -0.8], sun = 3.4, exposure = 1.15, env = 0.85, ss = 2, sunC = 0xffdcb0, rimC = 0x9fb8ff, rim = 1.5, sat = 1.12, amb, glow = 'sunset', light = sunC, crop = null, aspect = w / h, keep = true } = {}) {
    const air = {}; for (const k in STILL) { air[k] = AIR[k].value; AIR[k].value = (amb && amb[k]) || STILL[k]; } propLight(glow); this.sun.color.set(light); this.rim.color.set(rimC); this.rim.intensity = rim; this.mat.uniforms.uSat.value = sat;
    const r = this.r, c = this.cam, W = Math.round(w * ss), H = Math.round(h * ss), A = new THREE.Vector3(...at), was = { rt: r.getRenderTarget(), col: r.getClearColor(new THREE.Color()), a: r.getClearAlpha(), auto: r.autoClear, sh: r.shadowMap.enabled, su: r.shadowMap.autoUpdate, tm: r.toneMapping, parent: set.parent };
    c.fov = fov; c.aspect = aspect; if (crop) c.setViewOffset(aspect, 1, crop[0] * aspect, crop[1], crop[2] * aspect, crop[3]); else c.clearViewOffset(); c.up.set(...up); c.position.set(...pos); c.lookAt(A); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const s = this.sun, q = s.shadow.camera; s.intensity = sun; s.color.set(light); s.position.set(...key).normalize().multiplyScalar(size * 4).add(A); s.target.position.copy(A); q.left = q.bottom = -size * 1.2; q.right = q.top = size * 1.2; q.near = size; q.far = size * 8; q.updateProjectionMatrix(); this.rim.position.set(...back).add(A); this.rim.target.position.copy(A); this.scene.environmentIntensity = env;
    set.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial) adopt(m); }); this.scene.add(set); this.scene.updateMatrixWorld(true);
    const big = this.rt(W, H, true), out = this.rt(w, h, false); this.mat.uniforms.t.value = big.texture; this.mat.uniforms.px.value.set(1 / W, 1 / H); this.mat.uniforms.uExp.value = exposure;
    try {
      r.toneMapping = THREE.NoToneMapping; r.autoClear = true; r.shadowMap.enabled = true; r.shadowMap.autoUpdate = true; r.shadowMap.needsUpdate = true; r.setClearColor(0x000000, 0); r.setRenderTarget(big); r.clear(); r.render(this.scene, c); r.setRenderTarget(out); r.render(this.flat, this.eye);
      const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(out, 0, 0, w, h, px); const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const im = new ImageData(w, h); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); canvas.getContext('2d').putImageData(im, 0, 0); return { canvas, w, h };
    } finally { for (const k in air) AIR[k].value = air[k]; propLight(Object.keys(LIGHT).find((k) => LIGHT[k] === LOOK.L) || 'sunset'); this.scene.remove(set); was.parent?.add(set); r.setRenderTarget(was.rt); r.setClearColor(was.col, was.a); r.autoClear = was.auto; r.shadowMap.enabled = was.sh; r.shadowMap.autoUpdate = was.su; r.toneMapping = was.tm; if (!keep) this.free(w, h, ss); }
  }
  rt(w, h, deep) { const k = w + 'x' + h + deep; let t = this.rts.get(k); if (!t) { t = new THREE.WebGLRenderTarget(w, h, deep ? { type: THREE.HalfFloatType, samples: 4 } : { depthBuffer: false }); this.rts.set(k, t); } return t; }
  free(w, h, ss) { for (const k of [Math.round(w * ss) + 'x' + Math.round(h * ss) + true, w + 'x' + h + false]) { this.rts.get(k)?.dispose(); this.rts.delete(k); } }
  // A blob address for CSS and <img>. Small PNGs, kept for the life of the page.
  url(pic) { return new Promise((ok) => pic.canvas.toBlob((b) => ok(URL.createObjectURL(b)), 'image/png')); }
  dispose() { for (const t of this.rts.values()) t.dispose(); this.rts.clear(); this.env.dispose(); this.sun.shadow.map?.dispose(); this.mat.dispose(); }
}
