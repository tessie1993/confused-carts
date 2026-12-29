// Clear view: whatever stands between the camera and the player's cart is cut away in print dots, so nothing blinds the player.
// The cut is only compiled into a second copy of a material, and only things close to the camera wear that copy.
import * as THREE from 'three';
import { AIR, adopt, register } from './look/materials.js';

export const VIEW = { dist: 'normal' }; // the player's camera distance, kept up to date by the store
const uSee = AIR.uSee, COPIES = new WeakMap(), OF = new WeakMap(); // kept outside userData: three copies that as text
const HEAD = `uniform vec4 uSee[3];
float seen(vec3 w){ vec3 p=w-uEye; float k=smoothstep(3.,7.5,length(p));
  for(int i=0;i<SEE;i++){ vec3 a=uSee[i].xyz-uEye; float L=length(a); a/=L; float t=dot(p,a), R=mix(1.4,uSee[i].w,t/L); if(t>0.&&t<L-(i==0?1.6:7.)) k=min(k,smoothstep(R*.85,R*1.3,length(p-a*t))); }
#if SEE==1
  k=max(k,.16);
#endif
#ifdef FALLS
  k=min(k,smoothstep(13.,34.,length(p)));
#endif
  return k; }
void main(){ { float k=seen(vW); if(k<.02||(k<.98&&dots(sqrt(k))<.5)) discard; }`;
const ok = (m) => m && m.isShaderMaterial && !m.uniforms.cRoad && !m.uniforms.uSee && /varying vec3 (\w+, ?)*vW/.test(m.fragmentShader) && /void main\(\)\s*\{/.test(m.fragmentShader);

// see: 3 opens the way to the cart and to the road ahead, 1 only to the cart (rivals and hazards ahead must stay visible)
function variant(m, see) {
  if (OF.has(m)) return m; const u = m.userData; let l = COPIES.get(m); if (!l) COPIES.set(m, (l = [])); if (l[see] !== undefined) return l[see]; if (m.isMeshStandardMaterial) { adopt(m); return (l[see] = lit(m, see)); }
  if (!ok(m)) return (l[see] = null);
  const c = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader.replace(/void main\(\)\s*\{/, () => (m.uniforms.H ? '\n#define FALLS\n' : '\n') + HEAD.replace(/SEE/g, see)), side: m.side });
  c.uniforms = { ...m.uniforms, uSee }; c.defines = m.defines;
  for (const k of ['transparent', 'depthWrite', 'depthTest', 'blending', 'blendEquation', 'blendSrc', 'blendDst', 'blendSrcAlpha', 'blendDstAlpha', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits']) c[k] = m[k];
  c.userData.depth = u.depth; c.userData.kind = u.kind; OF.set(c, m); c.userData.key = key(m.defines); m.addEventListener('dispose', () => c.dispose()); return (l[see] = c);
}
// The same for lit materials: a copy that shares colours and uniforms, the cut itself is in look/materials.js.
function lit(m, see) {
  const c = m.clone(); c.color = m.color; c.emissive = m.emissive; c.uniforms = m.uniforms; c.onBeforeCompile = m.onBeforeCompile; if (Object.hasOwn(m, 'customProgramCacheKey')) c.customProgramCacheKey = m.customProgramCacheKey;
  c.defines = { ...m.defines, CLEAR: see }; if (m.uniforms?.H) c.defines.FALLS = 1; c.userData = { kind: m.userData.kind, key: key(m.defines) }; OF.set(c, m); register(c); m.addEventListener('dispose', () => c.dispose()); return c;
}
const same = (c, m) => { const k = key(m.defines); if (c.userData.key === k) return; c.userData.key = k; if (c.defines !== m.defines) { for (const n of ['Q', 'FADE']) if (m.defines[n] === undefined) delete c.defines[n]; else c.defines[n] = m.defines[n]; } c.needsUpdate = true; };
const key = (d) => (d.Q | 0) + (d.REAL ? 10 : 0) + (d.FADE ? 100 : 0);
function wear(o, on, see) {
  const u = o.userData; if (u.clearOn && !OF.has(o.material)) u.clearOn = false; // someone gave it a new material
  if (on) {
    if (!u.clearOn) { const v = variant(o.material, see); if (!v) return; u.clearOf = o.material; o.material = v; u.clearOn = true; }
    same(o.material, u.clearOf); // shader tier or ghost look changed
  } else if (u.clearOn) { o.material = u.clearOf; u.clearOn = false; }
}
const M = new THREE.Matrix4(), S = new THREE.Sphere();
export class ClearView {
  constructor() { this.scene = this.stage = this.own = null; this.fixed = []; this.rivals = []; this.n = 0; }
  // Lists the course once per race: single meshes by their sphere, repeated ones by every place they stand on.
  list(stage, own) {
    this.done(); this.stage = stage; this.own = own; this.scene = stage.parent; this.rivals.length = 0; const st = stage; if (!this.scene) return;
    const walk = (o) => { if (o === st) return; if (o.isMesh && variant(o.material, 3)) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); // moves: instances that are placed anew while driving, always near
      const r = o.geometry.boundingSphere.radius; let p; o.updateWorldMatrix(true, false);
      if (o.isInstancedMesh && !o.userData.moves) { p = new Float32Array(o.count * 4); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); S.copy(o.geometry.boundingSphere).applyMatrix4(M); p.set([S.center.x, S.center.y, S.center.z, S.radius], i * 4); } }
      else { S.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); p = new Float32Array([S.center.x, S.center.y, S.center.z, r === Infinity || o.userData.moves ? 1e5 : S.radius]); }
      this.fixed.push({ o, p }); } for (const c of o.children) walk(c); };
    walk(this.scene); for (const c of stage.children) if (c.userData.racer && c !== own) this.rivals.push(c);
  }
  // Hangs one hidden mesh per cut copy into the scene, so the compiler finds them before the race; the first frame removes them.
  warm(scene) {
    const g = (this.hidden = new THREE.Group()), had = new Set(); g.visible = false;
    const walk = (o, see) => { if (o.isMesh && (see === 3 || !o.material.transparent)) { const v = variant(o.material, see), k = v && v.uuid + (o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0); if (v && !had.has(k)) { had.add(k); const c = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, v, 1) : o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, v) : new THREE.Mesh(o.geometry, v); if (o.isSkinnedMesh) c.bind(o.skeleton, o.bindMatrix); if (o.instanceColor) c.instanceColor = o.instanceColor; c.userData.noCast = true; g.add(c); } } for (const c of o.children) walk(c, c.children.some((q) => q.userData.racer) ? 1 : see); };
    walk(scene, 3); scene.add(g);
  }
  /** The cut copies of one cart as it looks now, to compile them ahead. Null puts them back to how they were. */
  cut(root) {
    if (!root) { for (const [c, m] of this.cuts || []) same(c, m); this.cuts = null; return null; }
    const g = new THREE.Group(); this.cuts = [];
    root.traverse((o) => { if (!o.isMesh || o.material.transparent) return; const m = OF.get(o.material) || o.material, v = variant(m, 1); if (!v) return; same(v, m); this.cuts.push([v, m]);
      const c = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, v) : o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, v, 1) : new THREE.Mesh(o.geometry, v); if (o.isSkinnedMesh) c.bind(o.skeleton, o.bindMatrix); if (o.instanceColor) c.instanceColor = o.instanceColor; g.add(c); });
    return g;
  }
  done() { for (const f of this.fixed) wear(f.o, false); this.fixed.length = 0; }
  moving(o, on, e) {
    if (o === this.own) return;
    if (o.userData.duck) return this.strip(o); // my own followers stay whole
    if (e && o.parent === this.stage) { on = o.isInstancedMesh || this.close(o, e); if (o.userData.racer) o.userData.close = on; }
    if (o.isMesh && !o.material.transparent) wear(o, on, 1); const c = o.children; for (let i = 0; i < c.length; i++) this.moving(c[i], on, e);
  }
  close(o, e) { const m = o.matrix.elements, p = o.position, a = o.matrixAutoUpdate; return Math.hypot((a ? p.x : m[12]) - e.x, (a ? p.y : m[13]) - e.y, (a ? p.z : m[14]) - e.z) < (o.userData.racer ? 40 : 90); }
  strip(o) { if (o.isMesh) wear(o, false); for (let i = 0; i < o.children.length; i++) this.strip(o.children[i]); }
  update(root, eye) {
    const st = root.parent; if (!st || !st.parent) return; if (this.hidden) { this.hidden.removeFromParent(); this.hidden = null; } const all = st !== this.stage || root !== this.own; if (all) this.list(st, root), this.strip(root); const n = this.n++;
    if (all || n % 20 === 0) this.moving(st, false, eye);
    // rivals come close fast: look at them every frame, touch their parts only on a change
    else for (let i = 0; i < this.rivals.length; i++) { const o = this.rivals[i], on = !o.userData.duck && this.close(o, eye); if (on !== o.userData.close) { o.userData.close = on; for (let j = 0; j < o.children.length; j++) this.moving(o.children[j], on, null); } }
    for (let i = all ? 0 : n % 8, k = all ? 1 : 8; i < this.fixed.length; i += k) { const f = this.fixed[i], p = f.p; let on = false; for (let j = 0; j < p.length && !on; j += 4) { const x = p[j] - eye.x, y = p[j + 1] - eye.y, z = p[j + 2] - eye.z, r = p[j + 3] + 66; on = x * x + y * y + z * z < r * r; } wear(f.o, on, 3); }
  }
  // shader copies in use, for tests
  worn() { let n = 0; this.scene?.traverse((o) => { if (o.userData.clearOn) n++; }); return n; }
  see(i, x, y, z, r) { uSee.value[i].set(x, y, z, r); }
}

// Free height over the main road, one value for every 4 m: another road that crosses above is a roof.
const roofs = new WeakMap();
export function ceiling(T) {
  let c = roofs.get(T); if (c) return c; const n = Math.ceil(T.N / 4), f = T.f; c = new Float32Array(n).fill(99); roofs.set(T, c);
  T.fs.forEach((g, l) => { const b = l && T.branches[l - 1], a = b ? b.s0 : 0, e = b ? b.s1 : T.N; for (let j = a; j < e; j += 4) { const k = (j % T.N + T.N) % T.N; if (!g.floor[k]) continue; const X = g.px[k], Y = g.py[k], Z = g.pz[k], W = g.w[k] + 5; for (let i = 0; i < n; i++) { const q = i * 4, x = f.px[q] - X, z = f.pz[q] - Z; if (x > W || x < -W || z > W || z < -W || x * x + z * z > W * W) continue; const h = (Y - f.py[q]) * f.uy[q]; if (h > 5 && h < c[i]) c[i] = h; } } });
  return c;
}
