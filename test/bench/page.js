import * as THREE from 'three';
import { demo } from 'MODULE';
import { LIGHT, wind } from '../../src/look/shared.js';
THREE.ColorManagement.enabled = true;
window.run = async (print, q, w, h) => {
  const L = LIGHT[print], r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h); document.body.appendChild(r.domElement);
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.2; r.shadowMap.enabled = q > 0; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, w / h, 0.1, 5000), dir = new THREE.Vector3(...L.dir).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(L.top) }, b: { value: new THREE.Color(L.mid) }, c: { value: new THREE.Color(L.low) }, g: { value: new THREE.Color(L.ground) }, s: { value: dir }, k: { value: new THREE.Color(L.sun) } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b,c,g,s,k; varying vec3 d; void main(){ vec3 n=normalize(d); float y=n.y; vec3 v=y>0.?mix(c,mix(b,a,smoothstep(.12,.7,y)),smoothstep(0.,.2,y)):mix(c,g,smoothstep(0.,-.12,y)); float m=max(dot(n,s),0.); v+=k*(pow(m,8.)*.35+pow(m,600.)*12.); gl_FragColor=vec4(v,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  const env = new THREE.Scene(); env.add(sky); scene.environment = new THREE.PMREMGenerator(r).fromScene(env, 0.02, 1, 5000).texture; scene.environmentIntensity = L.envK; scene.add(sky); scene.fog = new THREE.FogExp2(L.fog, L.fogK);
  const sun = new THREE.DirectionalLight(L.sun, L.sunK); sun.position.copy(dir).multiplyScalar(120); sun.castShadow = q > 0; Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 320 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.05; scene.add(sun);
  const ctx = { THREE, renderer: r, scene, camera: cam, sun, sky, print, q, updates: [] }, views = await demo(ctx); window.views = views;
  window.shot = (i, t = 2) => { const v = views[i]; cam.fov = v.fov || 50; cam.position.set(...v.pos); cam.up.set(0, 1, 0); cam.lookAt(...v.at); cam.updateProjectionMatrix(); wind.time.value = t; for (const u of ctx.updates) u(1 / 60, t, cam); r.info.reset(); r.render(scene, cam); return { view: v.name, calls: r.info.render.calls, tris: r.info.render.triangles, textures: r.info.memory.textures, programs: r.info.programs.length }; };
  return views.map((v) => v.name);
};
