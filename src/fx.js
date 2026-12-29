// Particles, brush trails and shadows.
import * as THREE from 'three';
import { customMat, col, SOFT } from './print.js';
import { PAL, TAU, clamp, damp, lerp, mod } from './core.js';
import { Geo } from './geo.js';
import { U } from './print.js';

import * as skillFx from './look/skillfx.js';
export const PT = { petal: 0, dot: 1, spark: 2, puff: 3, ring: 4, streak: 5, paper: 6, swirl: 7, drop: 8, glint: 9 };
const MAX = 1100;
export class Particles {
  constructor(scene) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    for (const [k, n] of [['a', 'aA'], ['b', 'aB'], ['c', 'aC']]) { this[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, this[k]); }
    this.m = new THREE.Mesh(g, customMat(/* glsl */`attribute vec4 aA,aB,aC; varying vec2 vT; varying vec3 vC,vW; varying float vK,vL,vI; uniform vec3 uEye;
      void main(){ vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vT=position.xy*2.; vC=aB.xyz; vK=aC.x; vL=aC.y; vI=aC.w; vec2 p=position.xy; if(vK==5.) p*=vec2(.07,1.6); float c=cos(aB.w),s=sin(aB.w); p=mat2(c,s,-s,c)*p;
      if(vK==0.||vK==6.) p.y*=.35+.65*abs(sin(aB.w*1.7)); vec3 w=aA.xyz+(r*p.x+u*p.y)*aA.w; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, /* glsl */`
      #COMMON
      varying vec2 vT; varying vec3 vC,vW; varying float vK,vL,vI; void main(){ vec2 p=vT; float r=length(p), a=atan(p.y,p.x); vec3 c=vC; bool in_=false; float id=vI;
      if(vK<.5){ vec2 q=p; q.x*=1.45; in_=length(q)<.92-.45*max(0.,q.y)*.5 && !(abs(p.x)<.12&&p.y>.62); }
      else if(vK<1.5) in_=r<.9; 
      else if(vK<2.5){ in_=r<(.38+.55*pow(abs(cos(a*2.)),7.)); }
      else if(vK<3.5){ float R=.84+.12*sin(a*5.+vI*20.); in_=r<R*min(1.,vL*2.2+.2); float sp=abs(fract(r*2.1-a/6.2832+vI*3.)-.5); if(uReal>.5){} else if(sp>.455&&r>.12&&r<.74){ c=vec3(.08,.082,.157);} else if(p.y<-.25) c*=vec3(.86,.80,.88); }
      else if(vK<4.5) in_=r<.95&&r>.95-.32*vL;
      else if(vK<5.5) in_=true;
      else if(vK<6.5) in_=abs(p.x)<.7&&abs(p.y)<.8;
      else if(vK<7.5){ float sp=abs(fract(r*1.5-a/6.2832+uTime*1.5)-.5); in_=r<.95&&sp<.21; }
      else if(vK>8.5) in_=abs(p.x)*abs(p.y)<.045&&r<1.;
      else { vec2 q=p; q.y+=.2; in_=length(vec2(q.x,q.y*(q.y>0.?.55:1.)))<.62*(1.-.35*max(0.,q.y)); }
      vec3 h=haze(c,vW); if(uReal<.5){ if(!in_) discard; if(vL<.35&&dots(vL*2.2+.25)<.5) discard; gl_FragColor=vec4(h,1.); return; }
      float al=0., gw=0.; vec3 L=uAmbT*.9+uSunC*.75;
      if(vK<.5){ al=in_?1.:0.; h*=L*(.86+.3*p.y); }
      else if(vK<1.5){ al=exp(-r*r*5.); gw=.85; h=mix(h,vec3(1.,.97,.86),exp(-r*r*16.)); al*=1.25; }
      else if(vK<2.5){ float st=pow(max(0.,1.-r),2.2)*(.35+1.1*pow(abs(cos(a*2.)),18.))+exp(-r*r*26.); al=st; gw=1.; h=mix(h,vec3(1.,.95,.78),clamp(exp(-r*r*20.)*1.4,0.,1.)); }
      else if(vK<3.5){ float n=vnoise(p*2.1+vI*31.)*.6+vnoise(p*4.7-vI*17.)*.4; al=smoothstep(1.,.15,r+n*.55)*.62; h*=mix(vec3(.72,.66,.74),vec3(1.12,1.06,.98),smoothstep(-.7,.8,p.y+n-.4)); }
      else if(vK<4.5){ al=smoothstep(1.,.92,r)*smoothstep(.62,.95,r)*.8; gw=.6; }
      else if(vK<5.5){ al=smoothstep(1.,.2,abs(p.y))*smoothstep(1.,.3,abs(p.x))*.55; gw=.4; }
      else if(vK<6.5){ al=in_?1.:0.; h*=L*(.8+.35*abs(sin(vI*40.+uTime*9.))); }
      else if(vK<7.5){ al=in_?1.:0.; gw=.3; }
      else if(vK>8.5){ al=clamp(smoothstep(.09,.012,abs(p.x*p.y))*smoothstep(1.,.35,r)+smoothstep(.45,.2,r),0.,1.); gw=.3; h=mix(h*1.08,vec3(1.,.97,.9),smoothstep(.22,.04,r)*.8); }
      else { vec2 q=vec2(p.x,p.y+.15); float d=length(vec2(q.x*1.25,q.y*(q.y>0.?.6:1.))); al=smoothstep(.62,.45,d)*.88; h=mix(h*.86,vec3(1.),smoothstep(.34,.0,length(p-vec2(-.18,.12)))*.9); }
      al=clamp(al,0.,1.)*smoothstep(0.,.35,vL); if(al<.004) discard; gl_FragColor=vec4(h*al,al*(1.-gw)); }`, {}, SOFT));
    this.m.frustumCulled = false; scene.add(this.m); this.p = []; this.spare = []; this.q = {};
  }
  // Dead particles are reused, so a busy race makes no garbage.
  add(type, x, y, z, o = {}) {
    if (this.p.length >= MAX) return; const c = o.c ?? PAL.cream, p = this.spare.pop() || {};
    p.t = type; p.x = x; p.y = y; p.z = z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.g = o.g ?? 0; p.d = o.drag ?? 1; p.s = o.s ?? 1; p.gs = o.grow || 0; p.life = p.L = o.life ?? 1; p.r = o.r ?? Math.random() * TAU; p.w = o.w ?? 0; p.cr = ((c >> 16) & 255) / 255; p.cg = ((c >> 8) & 255) / 255; p.cb = (c & 255) / 255; p.id = Math.random() * 0.9 + 0.05;
    this.p.push(p);
  }
  burst(type, x, y, z, n, sp, o = {}) { const q = this.q; q.g = o.g; q.drag = o.drag; q.grow = o.grow; q.w = o.w; q.r = o.r; for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * TAU, k = Math.sqrt(1 - u * u), v = sp * (0.55 + Math.random() * 0.6); q.s = (o.s ?? 1) * (0.6 + Math.random() * 0.8); q.life = (o.life ?? 1) * (0.7 + Math.random() * 0.6); q.vx = Math.cos(a) * k * v + (o.vx || 0); q.vy = u * v * (o.up ? 0.6 : 1) + (o.vy || 0); q.vz = Math.sin(a) * k * v + (o.vz || 0); q.c = Array.isArray(o.c) ? o.c[i % o.c.length] : o.c; this.add(type, x, y, z, q); } }
  // Chrysanthemum firework: even shell of streaks.
  kiku(x, y, z, R, cols) { const n = 46; for (let i = 0; i < n; i++) { const u = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, q = Math.sqrt(1 - u * u), v = R * 1.5; this.add(PT.dot, x, y, z, { vx: Math.cos(a) * q * v, vy: u * v, vz: Math.sin(a) * q * v, drag: 2.1, g: 3, s: R * 0.055, life: 1.5, c: cols[i % cols.length], w: 0 }); if (i % 2) this.add(PT.spark, x, y, z, { vx: Math.cos(a) * q * v * 0.55, vy: u * v * 0.55, vz: Math.sin(a) * q * v * 0.55, drag: 2.1, g: 3, s: R * 0.1, life: 1.2, c: PAL.cream }); } this.add(PT.ring, x, y, z, { s: R * 0.5, grow: R * 2.4, life: 0.5, c: cols[0] }); }
  update(dt) {
    const A = this.a.array, B = this.b.array, C = this.c.array; let n = 0; const P = this.p;
    for (let i = 0; i < P.length; i++) { const p = P[i]; p.life -= dt; if (p.life <= 0) { this.spare.push(p); continue; } const k = Math.exp(-p.d * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; p.s += p.gs * dt; P[n] = p; const j = n * 4; A[j] = p.x; A[j + 1] = p.y; A[j + 2] = p.z; A[j + 3] = p.s * (p.t === 2 ? 0.35 + 0.65 * p.life / p.L : p.t === 8 ? 0.5 : 1); B[j] = p.cr; B[j + 1] = p.cg; B[j + 2] = p.cb; B[j + 3] = p.r; C[j] = p.t; C[j + 1] = p.life / p.L; C[j + 3] = p.id; n++; }
    P.length = n; this.g.instanceCount = n; for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.m.visible = n > 0;
  }
}
// Shield bubble: a thin soap film, bright at the rim.
const VN = 'varying vec3 vN, vW; varying float vT; void main(){ vT=position.z; vN=mat3(modelMatrix)*normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
export const bubbleMat = () => customMat(VN, '#COMMON\nvarying vec3 vN, vW; void main(){ vec3 V=normalize(uEye-vW), n=normalize(vN); if(dot(n,V)<0.) n=-n; float f=1.-clamp(dot(n,V),0.,1.); vec3 c=mix(vec3(.26,.74,.95),vec3(1.,.95,.8),.5+.5*sin(n.y*5.+uTime*3.)); vec3 h=haze(c,vW); if(uReal<.5){ if(f<.55||(f<.8&&dots(.45)<.5)) discard; gl_FragColor=vec4(h,1.); return; } float al=pow(f,2.)*.8+.07, sp=pow(max(dot(n,normalize(uLit+V)),0.),40.); gl_FragColor=vec4(h*al+sp*.8,al*.65); }', {}, { ...SOFT, side: THREE.FrontSide });
// Turbo flame licking back from a wheel.
export const flameGeo = () => new THREE.ConeGeometry(0.42, 2.6, 9, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.3);
export const flameMat = () => customMat(VN, '#COMMON\nvarying vec3 vN, vW; varying float vT; uniform vec3 uC; void main(){ float t=clamp(vT/2.6,0.,1.), core=abs(dot(normalize(vN),normalize(uEye-vW))); float lick=vnoise(vec2(vT*3.-uTime*16.,vW.y*4.)); if(uReal<.5){ if(t>.45+lick*.5) discard; gl_FragColor=vec4(haze(t<.22?vec3(1.,.95,.79):uC,vW),1.); return; } float al=clamp((1.-t)*(.45+.75*lick)*(.35+.65*core)*1.3,0.,1.); vec3 c=mix(uC,vec3(1.,.95,.75),core*core*(1.-t)*(1.-t)); gl_FragColor=vec4(haze(c,vW)*al,al*.45); }', { uC: { value: col(PAL.gold) } }, SOFT);
// A brush stroke that follows a moving point.
export class Ribbon {
  constructor(scene, w = 0.5, N = 26) {
    this.N = N; this.w = w; const g = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 6); this.k = new Float32Array(N * 4); this.pts = [];
    for (let i = 0; i < N; i++) { this.k[i * 4] = i / (N - 1); this.k[i * 4 + 1] = 0; this.k[i * 4 + 2] = i / (N - 1); this.k[i * 4 + 3] = 1; }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aK', new THREE.BufferAttribute(this.k, 2)); const ix = []; for (let i = 0; i < N - 1; i++) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } g.setIndex(ix);
    this.u = { uC: { value: col(PAL.ink) }, uA: { value: 0 }, uSeed: { value: Math.random() * 50 } };
    this.m = new THREE.Mesh(g, customMat('attribute vec2 aK; varying vec2 vK; varying vec3 vW; void main(){ vK=aK; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', '#COMMON\nvarying vec2 vK; varying vec3 vW; uniform vec3 uC; uniform float uA,uSeed; void main(){ float dry=vnoise(vec2(vK.x*5.+uSeed-uTime*3.,vK.y*9.+uSeed)); if(dry<vK.x*1.05-.12*uA+(1.-uA)&&uReal<.5) discard; if(abs(vK.y-.5)>.5*(1.-vK.x*.6)) discard; float e=1.-abs(vK.y-.5)*2., bv=vnoise(vec2(vK.y*22.+uSeed,vK.x*3.)); float al=mix(1.,smoothstep(0.,.5,e)*(1.-vK.x)*(.45+.55*bv)*.8,uReal)*uA; vec3 h=haze(uC,vW); gl_FragColor=vec4(h*al,al*mix(1.,.75,step(.5,uC.r)*uReal)); }', this.u, SOFT));
    this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); this.acc = 0; this.a = 0;
  }
  // side: unit vector across the stroke
  push(p, sx, sy, sz, dt, on, color) {
    this.a += (on - this.a) * Math.min(1, dt * 9); if (color != null) this.u.uC.value.setHex(color, THREE.LinearSRGBColorSpace);
    this.acc += dt; const w = this.w * 0.5; const e = [p.x - sx * w, p.y - sy * w, p.z - sz * w, p.x + sx * w, p.y + sy * w, p.z + sz * w];
    if (this.pts.length && Math.hypot(this.pts[0][0] - e[0], this.pts[0][2] - e[2]) > 25) this.pts.length = 0;
    if (!this.pts.length || this.acc > 1 / 50) { this.pts.unshift(e); this.acc = 0; if (this.pts.length > this.N) this.pts.pop(); } else this.pts[0] = e;
    this.m.visible = this.a > 0.04; if (!this.m.visible) return; this.u.uA.value = this.a;
    for (let i = 0; i < this.N; i++) { const q = this.pts[Math.min(i, this.pts.length - 1)]; for (let j = 0; j < 6; j++) this.pos[i * 6 + j] = q[j]; } this.m.geometry.attributes.position.needsUpdate = true;
  }
}
// Shadow printed on the road as dots; it hugs the surface, walls and loops included.
export class Shadow {
  constructor(scene, track, rx = 2.1, ry = 2.6) {
    this.t = track; this.rx = rx; this.ry = ry; const g = new THREE.PlaneGeometry(2, 2, 6, 6), n = g.attributes.position.count; this.uv = Array.from({ length: n }, (_, i) => [g.attributes.position.getX(i), g.attributes.position.getY(i)]); g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(this.uv.flat()), 2)); this.u = { uA: { value: 1 } };
    this.m = new THREE.Mesh(g, customMat('attribute vec2 aP; varying vec2 vP; varying vec3 vW; void main(){ vP=aP; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_Position.z-=.0006*gl_Position.w; }', '#COMMON\nvarying vec2 vP; varying vec3 vW; uniform float uA; void main(){ float r=length(vP); float a=uReal>.5?smoothstep(1.,.25,r)*uA*.62:(dots(clamp((1.-r)*2.6,0.,1.)*uA)<.5||r>1.?0.:1.); if(a<.01) discard; gl_FragColor=vec4(haze(vec3(.10,.09,.17),vW)*a,a); }', this.u, { ...SOFT, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); this.m.frustumCulled = false; scene.add(this.m); this.o = {};
  }
  set(s, x, h, sc = 1) { const t = this.t; this.m.visible = !!t.F(x).floor[t.idx(s)] && h < 16; if (!this.m.visible) return; const k = 1 - clamp(h / 18, 0, 0.6), P = this.m.geometry.attributes.position; this.uv.forEach(([a, b], i) => { const w = t.at(s + b * this.ry * sc * k, x + a * this.rx * sc * k, 0, this.o), r = t.val('ramp', s + b * this.ry * sc * k, x); P.setXYZ(i, w.x + w.ux * (0.05 + r), w.y + w.uy * (0.05 + r), w.z + w.uz * (0.05 + r)); }); P.needsUpdate = true; this.u.uA.value = 0.8 * k; }
}
// ---- Skill and gift spectacle: everything is built once, then only moved. ----
// Unlit effect material, premultiplied so it never touches the ink id in the alpha channel.
export const glowMat = (color = 0xffffff, opacity = 1, add = false, extra = {}) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, ...extra });

const dynamic = (g, verts, idx) => { const a = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', a); g.setIndex(idx); return a; };
const grid = (rows, cols) => { const ix = []; for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j; ix.push(a, a + 1, a + cols, a + cols, a + 1, a + cols + 1); } return ix; };

// A strip that lies on the road: rows along the way (us), columns across (ks, -1..1), optional height per row and column.
export class RoadStrip {
  constructor(parent, track, us, ks, mat, paint, hs, ws) {
    this.t = track; this.us = us; this.ks = ks; this.hs = hs; this.ws = ws; this.o = {};
    const g = new THREE.BufferGeometry(), n = us.length * ks.length; this.p = dynamic(g, n, grid(us.length, ks.length));
    const c = new Float32Array(n * 4); for (let i = 0; i < us.length; i++) for (let j = 0; j < ks.length; j++) c.set(paint(i, j), (i * ks.length + j) * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    mat.vertexColors = true; this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false; this.m.visible = false; this.m.userData.noCast = true; parent.add(this.m);
  }
  // row u sits at s + u*ku, x + slope*q + curve*q*q; half width goes from w0 to w1.
  lay(s, x, slope, curve, w0, w1, lift, kh = 1, ku = 1) {
    const { us, ks, hs, ws, t, o } = this, A = this.p.array, n = us.length; let v = 0;
    for (let i = 0; i < n; i++) {
      const q = us[i] * ku, hw = w0 + (w1 - w0) * (i / (n - 1)), cx = x + slope * q + curve * q * Math.abs(q);
      for (let j = 0; j < ks.length; j++) { const lx = cx + ks[j] * hw, p = t.at(s + q, lx, 0, o), h = lift + t.val('ramp', s + q, lx) + (hs ? hs[i] * ws[j] * kh : 0); A[v++] = p.x + p.ux * h; A[v++] = p.y + p.uy * h; A[v++] = p.z + p.uz * h; }
    }
    this.p.needsUpdate = true; this.m.visible = true;
  }
}
// A ring or disc draped over the road.
export class RoadRing {
  constructor(parent, track, seg = 36) {
    this.t = track; this.seg = seg; this.o = {}; const g = new THREE.BufferGeometry(); this.p = dynamic(g, (seg + 1) * 2, grid(seg + 1, 2));
    this.mat = glowMat(); this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; this.m.visible = false; parent.add(this.m);
  }
  set(s, x, r0, r1, color, alpha, lift = 0.3, top = false) {
    this.mat.depthTest = !top; this.m.renderOrder = top ? 3 : 0;
    const { t, o, seg } = this, A = this.p.array; let v = 0;
    for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, c = Math.cos(a), q = Math.sin(a); for (let k = 0; k < 2; k++) { const r = k ? r1 : r0, p = t.at(s + q * r, x + c * r, 0, o), h = lift + t.val('ramp', s + q * r, x + c * r); A[v++] = p.x + p.ux * h; A[v++] = p.y + p.uy * h; A[v++] = p.z + p.uz * h; } }
    this.p.needsUpdate = true; this.mat.color.setHex(color); this.mat.opacity = alpha; this.m.visible = true;
  }
}
// Instances refilled every frame: clear(), put(...), done().
export class Pool {
  constructor(parent, geo, mat, max, tinted) {
    this.m = new THREE.InstancedMesh(geo, mat, max); this.m.frustumCulled = false; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.max = max; this.n = 0;
    if (tinted) { this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); this.m.instanceColor.setUsage(THREE.DynamicDrawUsage); this.c = new THREE.Color(); }
    this.m.count = 0; this.m.visible = false; parent.add(this.m);
  }
  clear() { this.n = 0; }
  put(o, color) { if (this.n >= this.max) return; o.updateMatrix(); this.m.setMatrixAt(this.n, o.matrix); if (this.c) this.m.setColorAt(this.n, this.c.setHex(color ?? 0xffffff)); this.n++; }
  done() { const m = this.m; m.count = this.n; m.visible = this.n > 0; if (!this.n) return; m.instanceMatrix.needsUpdate = true; if (this.c) m.instanceColor.needsUpdate = true; }
}

const RED = PAL.vermilion, GOLD = PAL.gold, INK = PAL.ink, BLUE = 0x4fb4ff, FIRE = 0xff6a1c, FOAM = 0xfffaf0;
const rgba = (h, a) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255, a];
const ball = () => { const g = new Geo(); g.ball(0.85, { c: RED, paint: (x, y) => (Math.abs(y) < 0.16 ? { c: GOLD } : Math.abs(x) < 0.16 || Math.abs(Math.abs(y) - 0.55) < 0.1 ? { c: FOAM, id: 0.7 } : null) }, 20, 14); return g.build(); };
const fish = () => { const g = new Geo(); g.ball(0.45, { s: [0.55, 0.8, 1.8], c: 0xf08a24 }, 10, 8).cut([[0, 0], [0.5, 0.55], [0, 0.3], [-0.5, 0.55]], { r: [Math.PI / 2, 0, 0], p: [0, 0, 0.65], depth: 0.08, c: FOAM }).cut([[0, 0], [0.35, 0.35], [0.55, 0]], { r: [0, -Math.PI / 2, 0], p: [0, 0.3, 0], depth: 0.06, c: RED }); for (const s of [-1, 1]) g.ball(0.08, { p: [s * 0.22, 0.12, -0.55], c: INK }, 5, 4); return g.build(); };
const feather = () => { const g = new Geo(); g.cut([[0, -0.6], [0.2, -0.2], [0.24, 0.35], [0.06, 0.7], [-0.14, 0.6], [-0.22, 0.2], [-0.12, -0.3]], { depth: 0.04, c: FOAM }).cyl(0.025, 0.025, 1.2, { p: [0, -0.1, 0.03], c: 0xc99a55 }, 4); return g.build(); };
const leaf = () => { const g = new Geo(), pts = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = 1.5 + 0.28 * Math.abs(Math.sin(a * 4)); pts.push([Math.sin(a) * r * 0.8, Math.cos(a) * r]); } g.cut(pts, { depth: 0.14, p: [0, 0, -0.07], c: 0x5fa446 }); for (const z of [-0.1, 0.1]) { g.cut([[-0.07, -2.1], [0.07, -2.1], [0.03, 1.4], [-0.03, 1.4]], { p: [0, 0, z], c: 0xf6e7b0 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.cut([[0, -0.9 + i * 0.6], [s * 0.85, -0.3 + i * 0.6], [s * 0.82, -0.2 + i * 0.6], [0, -0.72 + i * 0.6]], { p: [0, 0, z], c: 0xf6e7b0 }); } return g.build(); };
// A white tongue, hot at the root and gone at the tip; instance colour tints it.
const tongue = () => { const g = new THREE.ConeGeometry(0.6, 2.6, 8, 3, true).translate(0, 1.3, 0), p = g.attributes.position, c = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const k = p.getY(i) / 2.6; c.set([1, 1 - k * 0.45, 1 - k * 0.7, 0.85 * (1 - k * 0.85)], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; };
const HALVES = [-1, 1], EYES = [-0.5, 0.5], SHOULDERS = [-4.3, 4.3];
const rel = (a, b, L) => mod(b - a + L / 2, L) - L / 2;
const range = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
// The wave seen from the side: distance from the cart, height, colour.
const WAVE = [[-7, 0, 0x1763b0, 0.3], [-4, 0.9, 0x1763b0, 0.9], [-1.5, 2.3, 0x0d3f86, 1], [0.5, 2.9, 0x1763b0, 1], [2.6, 3.4, 0x1f8fd0, 1], [4.2, 4.1, 0x6fd0e8, 1], [5.6, 4.4, FOAM, 1], [7, 3.9, FOAM, 1], [6.4, 3, FOAM, 1], [5.8, 2.5, 0x0d3f86, 0.9], [6.8, 1.2, 0x1763b0, 0.9], [8.2, 0.3, FOAM, 1], [9, 0, FOAM, 0.9]];
const WK = [-1, -0.82, -0.55, -0.27, 0, 0.27, 0.55, 0.82, 1], WW = [0.05, 0.6, 0.95, 0.86, 1, 0.9, 1, 0.62, 0.05];

export class Show {
  constructor(stage, boxGeo, boxMat) {
    Object.assign(this, { stage, sim: stage.sim, track: stage.track, fx: stage.fx }); const root = stage.root, base = stage.base, T = this.track;
    this.tmp = new THREE.Object3D(); this.aim = {}; this.o = {}; this.o2 = {}; this.v = new THREE.Vector3(); this.po = {}; this.pz = {};
    const flat = (add) => glowMat(0xffffff, 1, add);
    this.flame = new Pool(root, tongue(), Object.assign(flat(true), { vertexColors: true }), 90, true);
    this.dot = new Pool(root, new THREE.OctahedronGeometry(0.36, 1), flat(false), 220, true);
    this.eye = new Pool(root, new THREE.SphereGeometry(0.34, 10, 7).scale(1.25, 0.75, 0.6), flat(true), 24, true);
    this.rim = new Pool(root, new THREE.RingGeometry(0.8, 1, 28).rotateX(-Math.PI / 2), flat(false), 90, true);
    this.disc = new Pool(root, new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), flat(true), 20, true);
    const star = new THREE.CircleGeometry(1, 32), sp = star.attributes.position; for (let i = 1; i < sp.count; i++) if (i % 2) { sp.setXY(i, sp.getX(i) * 0.55, sp.getY(i) * 0.55); }
    this.ink = new Pool(root, star, glowMat(INK, 0.6), 6);
    this.balls = new Pool(root, ball(), base, 24); this.fish = new Pool(root, fish(), base, 16); this.plume = new Pool(root, feather(), base, 48); this.leaves = new Pool(root, leaf(), base, 8); this.boxes = new Pool(root, boxGeo, boxMat, 4);
    const kg = new Geo(); kg.cut([[0, 1.6], [1.1, 0.2], [0, -1.4], [-1.1, 0.2]], { depth: 0.1, c: RED }).cut([[0, 1.0], [0.5, 0.2], [0, -0.7], [-0.5, 0.2]], { p: [0, 0, 0.11], c: FOAM }); this.kites = new Pool(root, kg.build(), base, 8);
    this.pools = [this.flame, this.dot, this.eye, this.rim, this.disc, this.ink, this.balls, this.fish, this.plume, this.leaves, this.boxes, this.kites];
    this.rings = []; this.rn = 0;
    const two = (f) => [f(), f()];
    const paint = (fn) => (i, j) => fn(i, j);
    this.wave = two(() => new RoadStrip(root, T, WAVE.map((q) => q[0]), WK, glowMat(), paint((i, j) => { const edge = j === 0 || j === 8, rail = j === 1 || j === 7; return rgba(rail && i > 1 ? FOAM : edge ? 0x17406a : j % 2 && i < 6 ? 0x58a8c4 : j === 4 && i < 6 ? 0x23507f : WAVE[i][2], Math.min(1, WAVE[i][3] + (edge || rail ? 0.15 : 0))); }), WAVE.map((q) => q[1]), WW));
    this.wake = two(() => new RoadStrip(root, T, range(-30, -6, 13), [-1, -0.7, -0.3, 0.3, 0.7, 1], glowMat(), (i, j) => rgba((i + j) % 2 ? FOAM : 0x9fd0d8, (i / 12) * (j === 0 || j === 5 ? 0.25 : 0.7))));
    this.lip = two(() => new RoadStrip(root, T, [9, 10, 11, 12, 13], range(-1, 1, 9), glowMat(), (i, j) => rgba(FOAM, (j + i) % 2 ? 0.25 : 0.95 - i * 0.12)));
    this.lane = two(() => new RoadStrip(root, T, range(3, 70, 34), [-1.12, -1, -0.82, 0, 0.82, 1, 1.12], glowMat(), (i, j) => { const e = Math.abs(j - 3); return rgba(e === 3 ? INK : RED, e === 3 ? 0.55 : e === 2 ? 0.95 : e === 1 ? 0.55 : i % 4 < 2 ? 0.55 : 0.18); }));
    this.beam = [0, 1, 2, 3].map((n) => new RoadStrip(root, T, range(2, 72, 30), [-1, -0.45, 0, 0.45, 1], glowMat(0xffffff, 0.75), (i, j) => rgba(j === 2 ? 0xffd23a : i % 3 ? FIRE : RED, j === 0 || j === 4 ? 0 : 0.95)));
    this.tail = [0, 1, 2, 3].map(() => new RoadStrip(root, T, range(1, -26, 20), [-1, -0.4, 0, 0.4, 1], glowMat(0xffffff, 1, true), (i, j) => rgba(j === 2 ? 0x9fe4ff : 0x2f7dff, (1 - i / 19) * (j === 0 || j === 4 ? 0 : j === 2 ? 0.85 : 0.6))));
    this.st = this.sim.r.map((r) => ({ i: r.i, amp: 0, d: 0, x: 0, bend: 0, flash: 0, shock: 9, sd: 0, sx: 0, gong: 9, gd: 0, gx: 0, beam: 0, bd: 0, bx: 0, bm: 0, bw: 3, steal: 9, from: 0 }));
    this.feathers = Array.from({ length: 48 }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0 })); this.fn = 0;
  }
  ring(s, x, r0, r1, color, alpha, lift, top) { const L = this.rings; if (this.rn >= 14) return; const q = L[this.rn] || (L[this.rn] = new RoadRing(this.stage.root, this.track)); this.rn++; q.set(s, x, r0, r1, color, alpha, lift, top); }
  // Place the scratch object in road space (x right, h up, nose forward).
  at(s, x, h, sc = 1, yaw = 0, pitch = 0, roll = 0) { this.stage.put(this.tmp, s, x, h, yaw, sc, pitch, roll); return this.tmp; }
  arrow(s, x, h) { const q = this.at(s, x, h); q.scale.set(2.2, 4.5, 2.2); this.dot.put(q, RED); }
  mark(s, x, r, color, lift = 0.3) { this.rim.put(this.at(s, x, lift + this.track.val('ramp', s, x), r), color); }
  burstFeathers(s, x, h, n, sp) { const p = this.track.at(s, x, h, this.o2); for (let i = 0; i < n; i++) { const f = this.feathers[this.fn++ % 48], a = Math.random() * TAU, v = sp * (0.4 + Math.random()); f.x = p.x; f.y = p.y + 1; f.z = p.z; f.vx = Math.cos(a) * v + p.tx * 25; f.vz = Math.sin(a) * v + p.tz * 25; f.vy = 4 + Math.random() * 8; f.a = a; f.life = 0.9 + Math.random() * 0.6; } }
  smoke(x, y, z, n, c, s) { for (let i = 0; i < n; i++) this.fx.add(3, x + (Math.random() - 0.5) * 2.5, y + Math.random() * 2, z + (Math.random() - 0.5) * 2.5, { vx: (Math.random() - 0.5) * 14, vy: 2 + Math.random() * 6, vz: (Math.random() - 0.5) * 14, drag: 2, c, s, grow: 3.5, life: 0.5 + Math.random() * 0.4 }); }
  event(e) {
    const R = e.r ? this.stage.racers[e.r.i] : null, S = e.r ? this.st[e.r.i] : null, p = R?.pos;
    skillFx.event(this, e);
    switch (e.type) {
      case 'ability': if (S) { S.flash = 0.3; S.beam = 0; } break;
      case 'dive': if (R) this.burstFeathers(R.rd, R.rx, R.rh, 10, 8); break;
      case 'slam': if (S) { S.shock = 0; S.sd = R.rd; S.sx = R.rx; this.burstFeathers(R.rd, R.rx, 0.5, 34, 18); if (p) this.stage.dust([p.x, p.y + 0.4, p.z], 22, 26, this.po); } break;
      case 'skill2': if (S && e.r.char.id === 'dragon') { S.beam = 0.7; S.bd = e.d; S.bx = e.x; S.bm = e.m || 0; S.bw = e.n || 3.4; } break;
      case 'stolen': if (S && e.by >= 0) { const F = this.st[e.by]; if (F) { F.steal = 0; F.from = e.r.i; } } break;
      case 'use': if (S && e.gift === 'gong') { S.gong = 0; S.gd = e.d ?? R.rd; S.gx = e.x ?? R.rx; } break;
      case 'wavehit': if (p) this.stage.crown([p.x, p.y + 0.5, p.z], 22, 15, 16, this.po); break;
      case 'swapped': for (const c of [e.r, e.o]) { const q = c && this.stage.racers[c.i ?? c]?.pos; if (q) this.smoke(q.x, q.y, q.z, 18, 0xe9dcf0, 2.4); } break;
      case 'leaf': if (p) this.fx.burst(9, p.x, p.y + 4, p.z, 10, 9, { c: [0x9fe06a, FOAM], s: 1, life: 0.4 }); break;
      case 'hit': if (p && (e.kind === 'ram' || e.kind === 'stomp' || e.kind === 'toast')) { if (e.kind === 'toast') this.smoke(p.x, p.y, p.z, 8, 0x5b4b5c, 1.6); else { this.fx.kiku(p.x, p.y + 2, p.z, 4, [FOAM, GOLD, RED]); this.fx.add(4, p.x, p.y + 1, p.z, { c: FOAM, s: 3, grow: 30, life: 0.3 }); } } break;
      case 'driftfail': if (p && e.over) this.smoke(p.x, p.y + 0.5, p.z, 14, 0x8a8c9c, 1.5); break;
    }
  }
  update(dt, t) {
    for (const q of this.pools) q.clear(); this.rn = 0;
    let wn = 0, ln = 0, bn = 0, tn = 0;
    const { sim, track, stage } = this, racers = stage.racers, L = sim.L, pulse = 0.5 + 0.5 * Math.sin(t * 12), cam = U.uEye.value;
    for (const R of racers) {
      const r = R.r, S = this.st[r.i], id = r.char.id, seen = R.m.root.visible, on = (r.act || 0) > 0 && seen; if (!seen || !R.pos) { S.amp = 0; continue; }
      const d = R.rd, x = R.rx, h = R.rh, sc = r.scale || 1;
      if (S.flash > 0) { S.flash -= dt; const p = R.pos, v = this.v.set(p.x - cam.x, 0, p.z - cam.z).normalize(), m = this.tmp; m.position.set(p.x + v.x * 3, p.y + 2, p.z + v.z * 3); m.lookAt(cam); m.scale.setScalar(9 * Math.sin(Math.PI * clamp(1 - S.flash / 0.3, 0.12, 0.9))); this.ink.put(m); }
      // crane: shadow under her and the landing ring ahead
      if (id === 'crane' && (on || r.dive > 0)) {
        const q = sim.ring?.(r, this.aim), s = q ? q.d : d + 0.35 * r.v, rx = q ? q.x : x;
        this.ring(d, x, 0, 3, INK, 0.45, 0.25); this.ring(s, rx, 0, 4.5, RED, 0.2 + 0.12 * pulse); this.ring(s, rx, 3.4, 4.5, RED, 0.95, 0.34); this.ring(s, rx, 3.8, 4.5, RED, 0.8, 0.4, true); this.arrow(s, rx, 5.5 - pulse * 1.5); this.ring(s, rx, 9.5, 10, RED, 0.45);
        for (const k of HALVES) if (Math.random() < dt * 40) { const p = track.at(d - 1, x + k * 4.6, h + 2, this.o); this.fx.add(5, p.x, p.y, p.z, { c: FOAM, s: 2.4, life: 0.25, r: 1.57 }); }
      }
      if (S.shock < 0.55) { S.shock += dt; const k = Math.min(1, S.shock / 0.3), a = clamp((0.55 - S.shock) * 4, 0, 1); S.sd += r.v * dt * 0.85; this.ring(S.sd, S.sx, 10 * k * 0.72, 10 * k, FOAM, a); this.ring(S.sd, S.sx, 0, 4.5 * k, GOLD, a * 0.45); }
      // fox: blue flames, long tail, eyes on whoever is in line
      if (id === 'fox' && on) {
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, f = 0.7 + 0.4 * Math.sin(t * 17 + i * 2.1); this.flame.put(this.at(d - Math.sin(a) * 1.9, x + Math.cos(a) * 1.7, h + 0.3, f * sc, 0, 0.5), BLUE); }
        if (tn < 3) { this.tail[tn++].lay(d, x, 0, -r.steer * 0.006, 1.8, 0.2, h + 1.1); this.tail[tn++].lay(d, x, 0, -r.steer * 0.006, 0.9, 0.1, h + 2.3, 1, 0.75); }
        if (Math.random() < dt * 30) { const p = track.at(d - 2, x + (Math.random() - 0.5) * 3, h + 1 + Math.random() * 2, this.o); this.fx.add(9, p.x, p.y, p.z, { c: 0x9fe4ff, s: 1.1, vy: 3, life: 0.5 }); }
        for (const O of racers) { const ds = rel(d, O.r.d, L); if (O === R || !O.pos || ds < 1 || ds > 45 || Math.abs(O.r.x - x) > 2.6) continue; for (const k of EYES) this.eye.put(this.at(O.rd - 1.2, O.rx + k * 1.3, O.rh + 3.4, 1 + 0.2 * pulse), 0x66d8ff); this.mark(O.rd, O.rx, 2.4, BLUE); }
      }
      if (S.steal < 0.7) { S.steal += dt; const F = racers[S.from], k = Math.min(1, S.steal / 0.7); if (F?.pos) this.boxes.put(this.at(F.rd + rel(F.rd, d, L) * k, lerp(F.rx, x, k), 3 + Math.sin(k * Math.PI) * 5, 1.2, t * 9, t * 7)); }
      // koi: the wave she rides
      if (id === 'koi') {
        const surf = seen && (r.surf > 0 || on); S.amp = damp(S.amp, surf ? 1 : 0, surf ? 9 : 5, dt);
        if (surf) { S.d = d; S.x = x; S.bend = damp(S.bend, r.steer * 0.035, 6, dt); } else S.d += r.v * 0.8 * dt;
        if (S.amp > 0.04 && wn < 2) {
          const a = S.amp, w = this.wave[wn], k = S.bend;
          w.lay(S.d, S.x, 0, k, 4.5 * (0.5 + a * 0.5), 4.5 * (0.5 + a * 0.5), 0.1, a * (1 + Math.sin(t * 8) * 0.04)); this.wake[wn].lay(S.d, S.x, 0, -k * 0.2, 7, 4.5, 0.14);
          if (surf) this.lip[wn].lay(S.d, S.x, 0, k, 4.5, 4.5, 0.2); wn++;
          // broken white water along the crest and down both shoulders
          for (let j = -5; j <= 5; j++) { const lx = S.x + j * 0.92 + k * 36, b = 0.3 * Math.sin(t * 13 + j * 1.9); this.dot.put(this.at(S.d + 6 + b, lx, a * (4.1 + b) * (Math.abs(j) === 5 ? 0.35 : 1), a * (2 + b * 2)), FOAM); }
          for (const side of SHOULDERS) for (let i = 0; i < 6; i++) { const u = -4 + i * 2; this.dot.put(this.at(S.d + u, S.x + side + k * u * Math.abs(u), a * (0.5 + (u + 4) * 0.36), a * (1.1 + 0.3 * Math.sin(t * 11 + i))), FOAM); }
          for (let i = 0; i < 26; i++) { if (Math.random() > dt * 14 * a) continue; const u = Math.random() * 2 - 1, p = track.at(S.d + 6.5 + k, S.x + u * 4.3 + k * 42, 4 * a, this.o); this.fx.add(i % 3 ? 8 : 3, p.x, p.y, p.z, { c: FOAM, s: i % 3 ? 0.8 : 1.1, grow: i % 3 ? 0 : 2, vx: p.tx * r.v * 0.8 + u * 6, vz: p.tz * r.v * 0.8, vy: 3 + Math.random() * 5, g: 18, life: 0.45, r: 0 }); }
          if (surf) for (let i = 0; i < 6; i++) { const u = mod(t * 1.1 + i * 0.37, 1), k2 = i % 2 ? 1 : -1; this.fish.put(this.at(S.d - 4 + (i % 3) * 4 + u * 4, S.x + k2 * (5.2 + (i % 3) * 0.6 - u), Math.sin(u * Math.PI) * 4.5 * a - 0.3, 1.2, 0, Math.cos(u * Math.PI) * 1.1)); }
        }
      }
      // dragon: the lane to aim, then the breath
      if (id === 'dragon') {
        if (r.breath > 0 && S.beam <= 0 && !S.fired) { S.beam = 0.7; S.bd = d; S.bx = x; S.bm = 0; S.bw = 3.4; }
        S.fired = r.breath > 0;
        let aiming = on && !(r.breath > 0) && S.beam <= 0 && ln < 2, q = null; if (aiming && sim.fireLane) { q = sim.fireLane(r, this.aim); aiming = !!q; } else if (aiming) for (const f of sim.fires) if (f.owner === r.i && f.kind === 'road') aiming = false;
        if (aiming) { const w = q ? q.w : 1.8 + 1.6 * Math.min(1, r.actT || 0), m = q ? q.m : r.steer * 0.11, ls = q ? q.d : d, lx = q ? q.x : x; this.lane[ln++].lay(ls, lx, m, 0, w, w, 0.2); this.ring(ls + 70, lx + m * 70, w * 0.7, w * 1.2, RED, 0.6 + 0.4 * pulse, 0.25); }
        if (S.beam > 0 && bn < 4) { S.beam -= dt; const w = S.bw * (0.8 + 0.2 * Math.sin(t * 40)) * Math.min(1, S.beam * 5); this.beam[bn++].lay(S.bd, S.bx, S.bm, 0, w * 0.5, w, 1.7); this.beam[bn++].lay(S.bd, S.bx, S.bm, 0, w * 0.3, w * 0.6, 3); for (let q = 6; q < 70; q += 7) { const k = mod(q + t * 90, 68) + 3; this.flame.put(this.at(S.bd + k, S.bx + S.bm * k, 0.2, 1.3 + Math.sin(t * 30 + q) * 0.3, 0, -0.9), FIRE); } }
      }
      // beetle: what is in front of the horn, and where the rider will fly
      if (id === 'beetle' && (on || r.horn > 0)) {
        this.ring(d + 4 * sc, x, 2.6, 3.4, RED, 0.45 + 0.35 * pulse);
        if (r.load >= 0) { const tx = x + r.steer * 12; for (let i = 1; i <= 14; i++) { const u = mod(i / 14 + t * 0.5, 1); this.dot.put(this.at(d + 5 + u * 25, lerp(x, tx, u), (h + 7.5) * (1 - u) + Math.sin(u * Math.PI) * 6 + 0.5, 1.3), i % 2 ? GOLD : FOAM); } this.ring(d + 30, tx, 2, 3, RED, 0.8); }
        if (Math.random() < dt * 25) { const p = track.at(d - 2, x + (Math.random() - 0.5) * 4, 0.4, this.o); this.fx.add(3, p.x, p.y, p.z, { c: 0xdcb58e, s: 1.6, grow: 3, vy: 2, life: 0.5 }); }
      }
      // tanuki: the leaf over the marked head and the dotted link
      if (id === 'tanuki' && on && r.actTgt >= 0 && !(r.stone > 0)) {
        const O = racers[r.actTgt]; if (O?.pos) {
          const k = clamp((r.actT ?? 1) / 0.4, 0, 1), gap = rel(d, O.rd, L), ls = d + gap * k, lx = lerp(x, O.rx, k), lh = lerp(h + 4, O.rh + 7, k) + Math.sin(k * Math.PI) * 4;
          this.leaves.put(this.at(ls, lx, lh, 1.5 + 0.15 * pulse, t * 11, -0.6));
          const n = clamp(Math.floor(Math.abs(gap) / 3), 4, 34); for (let i = 1; i < n; i++) { const u = mod((i + t * 3) / n, 1); if (u > k) continue; this.dot.put(this.at(d + gap * u, lerp(x, O.rx, u), 3.6 + Math.sin(u * Math.PI) * 2.5, 1), i % 2 ? 0x9fe06a : FOAM); }
          if (k >= 1) this.ring(O.rd, O.rx, 2.3, 3, RED, 0.5 + 0.4 * pulse);
        }
      }
      // kite hook: the rope to the cart ahead
      const kt = r.hook > 0 ? r.hookTo : -1;
      if (kt >= 0 && racers[kt]?.pos) { const O = racers[kt], gap = rel(d, O.rd, L), n = clamp(Math.floor(Math.abs(gap) / 1.4), 3, 50); for (let i = 1; i <= n; i++) { const u = i / n; this.dot.put(this.at(d + gap * u, lerp(x, O.rx, u), lerp(h + 4.5, O.rh + 7, u) + Math.sin(u * Math.PI) * 1.5, 0.7), i % 4 < 2 ? RED : FOAM); } this.kites.put(this.at(O.rd, O.rx, O.rh + 8, 2.2, Math.sin(t * 5) * 0.4, 0, Math.sin(t * 7) * 0.25)); }
      // gong: a ring that reaches 16 m in a quarter second
      if (S.gong < 0.7) { S.gong += dt; S.gd += r.v * dt * 0.9; const k = Math.min(1, S.gong / 0.25), a = clamp((0.7 - S.gong) * 2.5, 0, 1); this.ring(S.gd, S.gx, 16 * k * 0.82, 16 * k, GOLD, a); this.ring(S.gd, S.gx, 22 * k - 0.5, 22 * k, FOAM, a * 0.5); this.ring(S.gd, S.gx, 8 * k - 1, 8 * k, FOAM, a * 0.8); }
    }
    this.gifts(t, pulse);
    for (let i = wn; i < 2; i++) this.wave[i].m.visible = this.wake[i].m.visible = this.lip[i].m.visible = false;
    for (let i = ln; i < 2; i++) this.lane[i].m.visible = false;
    for (let i = bn; i < 4; i++) this.beam[i].m.visible = false;
    for (let i = tn; i < 4; i++) this.tail[i].m.visible = false;
    for (let i = this.rn; i < this.rings.length; i++) this.rings[i].m.visible = false;
    for (const f of this.feathers) { if (f.life <= 0) continue; f.life -= dt; const k = Math.exp(-2.2 * dt); f.vx *= k; f.vz *= k; f.vy = f.vy * k - 7 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += dt * 5; const m = this.tmp; m.position.set(f.x, f.y, f.z); m.rotation.set(Math.sin(f.a) * 1.4, f.a, Math.cos(f.a * 0.7)); m.scale.setScalar(Math.min(1.3, f.life * 3)); this.plume.put(m); }
    skillFx.update(this, dt, t);
    for (const q of this.pools) q.done();
  }
  // Balls, rocket target marks, lobbed traps, road fire, and the red or gold rim of everything on the road.
  near(s) { const d = rel(this.stage.focus.d, s, this.sim.L); return d > -10 && d < 150; }
  gifts(t, pulse) {
    const { sim, track, stage } = this, me = stage.focus, balls = sim.balls;
    if (balls) for (const q of balls) { if (!this.near(q.d)) continue; this.balls.put(this.at(q.d, q.x, q.h > 1.1 ? q.h : 1.1, 1.3, 0, -mod(q.d / 0.85, TAU))); this.mark(q.d, q.x, 1.5, RED); }
    for (const q of sim.rockets) { const O = stage.racers[q.target]; if (!O?.pos || q.wait > 0) continue; const k = 3 + pulse; this.arrow(O.rd, O.rx, O.rh + 7 - pulse); this.mark(O.rd, O.rx, k, RED, 0.2); this.mark(O.rd, O.rx, k * 0.55, RED, 0.22); for (let i = 0; i < 3; i++) { const a = t * 4 + i * TAU / 3; this.dot.put(this.at(O.rd + Math.sin(a) * k, O.rx + Math.cos(a) * k, O.rh + 1, 1.3), RED); } }
    for (const q of sim.mochis) { if (!this.near(q.d)) continue; if (q.fly > 0) this.ring(q.d, q.x, 0, 2, INK, 0.45); this.mark(q.d, q.x, q.fly > 0 ? 2.6 : 2, RED); }
    for (const q of sim.fires) {
      if (!this.near(q.d)) continue; const life = q.kind === 'road' ? clamp(((q.life ?? 3.5) - q.t) * 2, 0.2, 1) : 1;
      this.disc.put(this.at(q.d, q.x, 0.14, 3 * life), 0x7a2a08); this.mark(q.d, q.x, 2.5, RED, 0.18);
      for (let i = 0; i < 5; i++) { const f = (0.8 + 0.45 * Math.sin(t * 14 + i * 2.4 + q.id)) * life; this.flame.put(this.at(q.d + Math.sin(i * 2.5) * 1.3, q.x + Math.cos(i * 2.5) * 1.5, 0, f * (i ? 1 : 1.5)), i % 2 ? 0xffb020 : FIRE); }
    }
    for (const g of sim.gifts) if (g.off < sim.t && this.near(g.s)) this.mark(g.s, g.x, 1.7, GOLD);
    const strong = sim.sumoOk ? sim.sumoOk(me) : me.v > 82 || me.horn > 0;
    for (const h of sim.hazards) {
      const s = h.cs ?? h.s; if (s === undefined || !this.near(s)) continue;
      switch (h.type) { case 'bell': this.mark(s, h.x, 2.8, RED); break; case 'whirl': this.mark(s, h.x, 3.6, RED); break; case 'daruma': if (h.on) this.mark(s, h.x, 3, RED); break; case 'lantern': if (h.on) this.mark(s, h.x, 2.6, RED); break; }
    }
    for (const o of sim.objects) {
      if (o.off > sim.t || !this.near(o.s)) continue;
      const x = o.type === 'sumo' ? sim.sumoX(o) : o.type === 'frog' || o.type === 'kettle' || o.type === 'whale' || o.type === 'kappa' ? sim.pose(o, sim.t, this.pz).x : o.x;
      switch (o.type) {
        case 'drum': case 'umbrella': this.mark(o.s, x, 3.2, GOLD); break;
        case 'koinobori': case 'kappa': this.mark(o.s, x, 3.2, GOLD); break;
        case 'frog': this.mark(o.s, x, 4, GOLD); break;
        case 'whale': this.mark(o.s, x, 5, GOLD); break;
        case 'kettle': this.mark(o.s, x, 3, this.pz.hot ? GOLD : RED); break;
        case 'sumo': this.mark(o.s, x, 3.2, strong ? GOLD : RED); break;
        case 'pins': this.mark(o.s, x, 1.1, GOLD); break;
        case 'jar': case 'daikon': this.mark(o.s, x, 2.2, RED); break;
      }
    }
  }
}
