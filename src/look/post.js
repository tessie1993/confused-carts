// From the linear picture to the screen: contact shade, glow, tone curve, grade, speed blur, smooth edges.
// Everything here is a full-screen triangle; the scene itself is drawn into `rt`, a floating point target.
import * as THREE from 'three';
import { LOOK } from './materials.js';

const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', V2 = THREE.Vector2;
const off = { depthTest: false, depthWrite: false }, T = () => ({ value: null });
const DEPTH = /* glsl */`uniform highp sampler2D tDepth; uniform highp vec2 uNF; float lin(vec2 u){ highp float d=texture2D(tDepth,u).x*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); }`;
// Shade where surfaces meet: how far do the neighbours rise above the plane of this point.
const AO = /* glsl */`precision highp float; varying vec2 vUv; uniform vec2 px; uniform vec4 uP; ${DEPTH}
uniform vec2 uF; vec3 at(vec2 u){ u=(floor(u*uF)+.5)/uF; float z=lin(u); return vec3((u*2.-1.+uP.zw)*uP.xy*z,z); }
void main(){ vec3 p=at(vUv); float keep=1.-smoothstep(45.,110.,p.z); if(keep<=0.){ gl_FragColor=vec4(1.,0.,0.,1.); return; }
  vec3 a=at(vUv+vec2(px.x,0.))-p, b=p-at(vUv-vec2(px.x,0.)), c=at(vUv+vec2(0.,px.y))-p, d=p-at(vUv-vec2(0.,px.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b, dy=abs(c.z)<abs(d.z)?c:d; vec3 n=normalize(cross(dy,dx)); if(n.z>0.) n=-n;
  float R=min(1.5/(uP.y*p.z)*.5,.12), g=fract(52.9829189*fract(dot(mod(gl_FragCoord.xy,4.),vec2(.06711056,.00583715))))*1.5708, o=0.;
  for(int i=0;i<DIRS;i++){ float an=g+float(i)*3.14159/float(DIRS); vec2 dr=vec2(cos(an)*uP.y/uP.x,sin(an))*R;
    for(int j=1;j<=STEPS;j++){ float t=(float(j)-.35)/float(STEPS); t*=t*.6+.4; for(int s=-1;s<2;s+=2){ vec3 v=at(vUv+dr*t*float(s))-p; float l=dot(v,v); o+=max(0.,dot(v,n)/sqrt(l+1e-4)-.12)/(1.+l*.8); } } }
  gl_FragColor=vec4(mix(1.,clamp(1.-o*1.9/float(DIRS*STEPS),0.,1.),keep),1./(1.+p.z*.12),0.,1.); }`;
const AOBLUR = /* glsl */`precision mediump float; varying vec2 vUv; uniform sampler2D t; uniform highp vec2 px; void main(){ vec2 m=texture2D(t,vUv).xy; float a=0., w=0.; for(int i=0;i<4;i++){ vec2 q=texture2D(t,vUv+(vec2(float(i-(i/2)*2),float(i/2))*2.-.5)*px).xy; /* the 4x4 block of the noise */ float k=max(.02,1.-abs(q.y-m.y)*18./max(m.y,.05)); a+=q.x*k; w+=k; } gl_FragColor=vec4(a/w,m.y,0.,1.); }`;
const PRE = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uExp; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec3 c=min(texture2D(t,vUv+(vec2(float(i-(i/2)*2),float(i/2))*2.-1.)*px).rgb*uExp,vec3(12.)); float m=max(c.r,max(c.g,c.b)), k=max(0.,m-1.15); k=k*k/(k+.6); float q=1./(1.+m); s+=c*(k/max(m,1e-4))*q; w+=q; } gl_FragColor=vec4(s/w,1.); }`;
const DOWN = /* glsl */`precision mediump float; varying vec2 vUv; uniform sampler2D t; uniform highp vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*.2; for(int i=0;i<4;i++) c+=texture2D(t,vUv+(vec2(float(i-(i/2)*2),float(i/2))*2.-1.)*px).rgb*.2; gl_FragColor=vec4(c,1.); }`;
const UP = /* glsl */`precision mediump float; varying vec2 vUv; uniform sampler2D t; uniform highp vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*.2; c+=(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb)*.2; gl_FragColor=vec4(c*.8,1.); }`;
// Khronos PBR Neutral keeps hues true; the grade is a small push of colour and warmth per print.
const FINAL = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tCol,tBloom,tAO; uniform vec2 uRes; uniform float uTime,uSpeed,uConf,uHit,uAO,uBloom,uExp,uSat,uCon; uniform vec3 uFlash,uShadeT,uLiteT; uniform vec4 uGradeP;
vec3 neutral(vec3 c){ float x=min(c.r,min(c.g,c.b)), o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<.76) return c; float n=1.-.0576/(p+.24-.76); c*=n/p; return mix(c,vec3(n),1.-1./(.15*(p-n)+1.)); }
void main(){ vec2 uv=vUv; float asp=uRes.x/uRes.y; vec2 c=(uv-.5)*vec2(asp,1.);
  if(uConf>0.){ float r=length(c), a=uConf*sin(uTime*3.+r*7.)*.10*smoothstep(0.,.5,r), s=sin(a), k=cos(a); c=mat2(k,-s,s,k)*c; uv=c/vec2(asp,1.)+.5; }
  vec3 col=texture2D(tCol,uv).rgb;
#if TAPS>0
  { vec2 d=uv-vec2(.5,.46); float k=smoothstep(.22,.75,length(d*vec2(1.25,1.)))*max(0.,uSpeed-.12)*.11; if(k>.0008){ float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), n=1.; for(int i=0;i<TAPS;i++){ col+=min(texture2D(tCol,uv-d*k*((float(i)+j)/float(TAPS))).rgb,vec3(4.)); n+=1.; } col/=n; } }
#endif
#ifdef AO
  { float a=texture2D(tAO,uv).x, l=dot(col,vec3(.3,.59,.11))*uExp; a=mix(1.,a,uAO*(1.-.45*smoothstep(.5,1.8,l))); col*=mix(vec3(a),vec3(1.),vec3(.10,.03,.0)*(1.-a)); }
#endif
  col*=uExp;
#ifdef BLOOM
  col+=texture2D(tBloom,uv).rgb*uBloom;
#endif
  col=neutral(max(col,0.)); float l=dot(col,vec3(.2126,.7152,.0722)); col=max(vec3(0.),mix(vec3(l),col,uSat)); col*=mix(uShadeT,uLiteT,smoothstep(0.,.55,l));
  col=mix(col*12.92,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col));
  col=mix(col,col*col*(3.-2.*col),(uCon-1.)*3.); col=mix(col,uGradeP.rgb,uGradeP.a); col=mix(col,uFlash,uHit);
  vec2 v=vUv-.5; col*=1.-dot(v,v)*.22; col+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(col,1.); }`;
const FXAA = /* glsl */`precision mediump float; varying vec2 vUv; uniform sampler2D t; uniform highp vec2 px; float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){ vec3 m=texture2D(t,vUv).rgb; float M=lu(m), a=lu(texture2D(t,vUv+vec2(-.5,-.5)*px).rgb), b=lu(texture2D(t,vUv+vec2(.5,-.5)*px).rgb), c=lu(texture2D(t,vUv+vec2(-.5,.5)*px).rgb), d=lu(texture2D(t,vUv+vec2(.5,.5)*px).rgb);
  float lo=min(M,min(min(a,b),min(c,d))), hi=max(M,max(max(a,b),max(c,d))); if(hi-lo<max(.04,hi*.125)){ gl_FragColor=vec4(m,1.); return; }
  vec2 dir=vec2((c+d)-(a+b),(a+c)-(b+d)); float k=1./(min(abs(dir.x),abs(dir.y))+max((a+b+c+d)*.03,.008)); dir=clamp(dir*k,-6.,6.)*px;
  vec3 A=.5*(texture2D(t,vUv-dir/6.).rgb+texture2D(t,vUv+dir/6.).rgb), B=A*.5+.25*(texture2D(t,vUv-dir*.5).rgb+texture2D(t,vUv+dir*.5).rgb); float L=lu(B); gl_FragColor=vec4(L<lo||L>hi?A:B,1.); }`;

export class Post {
  constructor(renderer, time) {
    this.r = renderer; this.q = 2; this.bloom = 1; const mat = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, ...off, ...extra }), P = () => ({ value: new V2() });
    this.u = {
      tCol: T(), tBloom: T(), tAO: T(), uRes: { value: new V2(1, 1) }, uTime: time, uSpeed: { value: 0 }, uConf: { value: 0 }, uHit: { value: 0 }, uAO: { value: 1 }, uBloom: { value: 0 }, uExp: { value: 1.2 }, uSat: { value: 1.1 }, uCon: { value: 1.05 },
      uFlash: { value: new THREE.Vector3(1, 0.945, 0.79) }, uShadeT: { value: new THREE.Vector3(1, 1, 1) }, uLiteT: { value: new THREE.Vector3(1, 1, 1) }, uGradeP: { value: new THREE.Vector4(1, 1, 1, 0) },
    };
    this.nf = { value: new V2(0.3, 5000) }; this.depth = T(); this.proj = { value: new THREE.Vector4() };
    this.final = mat(FINAL, this.u, { defines: { TAPS: 6, AO: 1, BLOOM: 1 } }); this.ao = mat(AO, { tDepth: this.depth, uNF: this.nf, uP: this.proj, uF: this.u.uRes, px: P() }, { defines: { DIRS: 3, STEPS: 3 } }); this.aoBlur = mat(AOBLUR, { t: T(), px: P() });
    this.pre = mat(PRE, { t: T(), px: P(), uExp: this.u.uExp }); this.down = mat(DOWN, { t: T(), px: P() }); this.up = mat(UP, { t: T(), px: P() }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }); this.fxaa = mat(FXAA, { t: T(), px: P() });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quad = new THREE.Mesh(g, this.final); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera(); this.mips = [];
  }
  // 0 low: tone, grade and FXAA (all levels). 1 mid: plus half size shade, glow and four blur taps. 2 high: more taps.
  level(q) { this.q = q; const f = this.final, d = f.defines; d.TAPS = [0, 4, 6][q]; if (q) d.AO = d.BLOOM = 1; else { delete d.AO; delete d.BLOOM; } f.needsUpdate = true; Object.assign(this.ao.defines, q > 1 ? { DIRS: 3, STEPS: 3 } : { DIRS: 2, STEPS: 2 }); this.ao.needsUpdate = true; }
  float() { const e = this.r.extensions; return e.has('EXT_color_buffer_float') ? (this.q > 1 ? 2 : 1) : e.has('EXT_color_buffer_half_float') ? 2 : 0; }
  dispose() { for (const k of ['rt', 'ldr', 'aoA', 'aoB']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } for (const m of this.mips) m.dispose(); this.mips.length = 0; }
  size(W, H, samples) {
    const deep = this.q > 0, kind = this.float() * 10 + this.q; if (this.rt && this.rt.width === W && this.rt.height === H && this.rt.samples === samples && this.kind === kind) return; this.kind = kind; this.dispose();
    // Phones: 11-11-10 bits, half the memory traffic of a half float target. Low keeps no depth texture, so depth never leaves the tile.
    const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, f = this.float(), fmt = f === 1 ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: f ? THREE.HalfFloatType : THREE.UnsignedByteType }, flat = { depthBuffer: false, ...lin };
    this.rt = new THREE.WebGLRenderTarget(W, H, { samples, ...lin, ...fmt, depthTexture: deep ? new THREE.DepthTexture(W, H, THREE.UnsignedIntType) : null, resolveDepthBuffer: deep });
    this.u.tCol.value = this.rt.texture; this.u.uRes.value.set(W, H); this.depth.value = this.rt.depthTexture; this.fxaa.uniforms.px.value.set(1 / W, 1 / H); this.ldr = new THREE.WebGLRenderTarget(W, H, flat);
    if (deep) {
      const w = W >> 1, h = H >> 1; this.aoA = new THREE.WebGLRenderTarget(w, h, flat); this.aoB = new THREE.WebGLRenderTarget(w, h, flat); this.u.tAO.value = this.aoB.texture; this.ao.uniforms.px.value.set(1 / w, 1 / h); this.aoBlur.uniforms.px.value.set(1 / w, 1 / h);
      for (let i = 0, a = W >> 2, b = H >> 2; i < 5 && a > 5 && b > 5; i++, a >>= 1, b >>= 1) this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...flat, ...fmt })); this.u.tBloom.value = this.mips[0]?.texture || null;
    }
  }
  pass(m, t, to) { if (t) m.uniforms.t.value = t.texture; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  mood() { const { M } = LOOK, u = this.u; u.uExp.value = M.exp; u.uSat.value = M.sat; u.uCon.value = M.con; u.uShadeT.value.fromArray(M.shade); u.uLiteT.value.fromArray(M.lite); this.bloomK = M.bloom; }
  render(camera) {
    const r = this.r, auto = r.autoClear, P = camera.projectionMatrix.elements; r.autoClear = false; this.nf.value.set(camera.near, camera.far); this.proj.value.set(1 / P[0], 1 / P[5], P[8], P[9]);
    if (this.q > 0) {
      if (this.u.uAO.value > 0) { this.pass(this.ao, null, this.aoA); this.pass(this.aoBlur, this.aoA, this.aoB); }
      const M = this.mips, on = this.bloom && M.length; this.u.uBloom.value = on ? this.bloomK : 0;
      if (on) {
        this.pre.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); this.pass(this.pre, this.rt, M[0]);
        for (let i = 1; i < M.length; i++) { this.down.uniforms.px.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); this.pass(this.down, M[i - 1], M[i]); }
        for (let i = M.length - 1; i > 0; i--) { this.up.uniforms.px.value.set(1 / M[i].width, 1 / M[i].height); this.pass(this.up, M[i], M[i - 1]); }
      }
    }
    this.pass(this.final, null, this.ldr); this.pass(this.fxaa, this.ldr, null); // bright skies resolve hard edges in linear light, so the finished picture is smoothed once more
    this.quad.material = this.final; r.autoClear = auto;
  }
}
