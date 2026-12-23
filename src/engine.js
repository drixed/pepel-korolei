// Рендер, камера, свет, постобработка
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { G, damp, clamp, R, noiseP } from './util.js';

export const E = { shake: 0, zoom: 1, look: new THREE.Vector3(), lights: [], sources: [] };
export const uHero = { value: new THREE.Vector3() }, uCam = { value: new THREE.Vector3() }, uTime = { value: 0 }, uFade = { value: 1 };
const CAM = new THREE.Vector3(1, 1.75, 1).normalize();
export const camDir = CAM;

export const QUALITY = {
  low: { tex: 1024, pom: 0, px: 0.75, sh: 1024, torches: 4, point: false, aa: 0, bloom: true, parts: 0.5, name: 'Низкое' },
  med: { tex: 1024, pom: 8, px: 1, sh: 1536, torches: 6, point: false, aa: 2, bloom: true, parts: 0.8, name: 'Среднее' },
  high: { tex: 2048, pom: 10, px: 1.25, sh: 2048, torches: 8, point: true, aa: 4, bloom: true, parts: 1, name: 'Высокое' },
  ultra: { tex: 2048, pom: 16, px: 2, sh: 4096, torches: 10, point: true, aa: 4, bloom: true, parts: 1.3, name: 'Ультра' },
};

const Grade = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uHurt: { value: 0 }, uLow: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uFadeK: { value: 0 } },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float uT,uHurt,uLow,uFadeK;uniform vec3 uTint;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 c=v-.5;float r=dot(c,c);vec2 ab=c*r*(.006+uHurt*.03);
    vec3 col=vec3(texture2D(tDiffuse,v+ab).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-ab).b);
    float l=dot(col,vec3(.299,.587,.114));
    col=mix(vec3(l),col,.92);
    col*=mix(vec3(.90,.98,1.10)*uTint,vec3(1.06,1.0,.93),smoothstep(.05,.6,l));
    col=pow(col,vec3(1.04));
    col*=1.-smoothstep(.12,.62,r)*.72;
    float pulse=.65+.35*sin(uT*5.);
    col=mix(col,vec3(.45,.01,.0)*(l+.15),smoothstep(.08,.5,r)*clamp(uHurt+uLow*pulse*.75,0.,.9));
    col+=(h(v*917.+fract(uT))-.5)*.022;
    gl_FragColor=vec4(col*(1.-uFadeK),1.);}`,
};

export function initEngine(canvas) {
  const r = (E.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const s = (E.scene = G.scene = new THREE.Scene());
  s.background = new THREE.Color(0x010102);
  s.fog = new THREE.FogExp2(0x05060a, 0.028);
  E.camera = new THREE.PerspectiveCamera(32, 1, 0.5, 120);
  E.env = makeEnv(r); s.environment = E.env; s.environmentIntensity = 0.4;

  E.hemi = new THREE.HemisphereLight(0x5a6a90, 0x1a1410, 0.5); s.add(E.hemi);
  const m = (E.moon = new THREE.DirectionalLight(0x8fa8e0, 0.9));
  m.castShadow = true; m.shadow.bias = -0.0006; m.shadow.normalBias = 0.03; m.shadow.radius = 3;
  Object.assign(m.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 60 }); s.add(m, m.target);
  const h = (E.heroLight = new THREE.PointLight(0xffb26b, 42, 17, 1.7)); h.shadow.bias = -0.004; h.shadow.normalBias = 0.05; h.shadow.radius = 3; h.shadow.mapSize.set(512, 512); h.shadow.camera.near = 0.3; s.add(h);
  E.fxLights = [];
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffffff, 0, 14, 1.8); l.life = 0; s.add(l); E.fxLights.push(l); }
  E.grade = new ShaderPass(Grade);
  setQuality(E.quality || 'high');
  addEventListener('resize', resize);
}

export function makeEnv(r) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16);
  s.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float u=p.y*.5+.5;gl_FragColor=vec4(mix(vec3(.06,.045,.035),vec3(.22,.28,.42),u*u)*.8,1.);}' })));
  const q = (c, i, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  q(0xffa050, 9, 6, 1.5, -3, 1.6, 3); q(0xff8030, 7, -5, 1, 5, 1.4, 2.4); q(0xa8c4ff, 7, -3, 7, -4, 4, 2); q(0xffd0a0, 4, 2, 6, 6, 3, 1.2);
  const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(s, 0.03).texture; pm.dispose(); return t;
}

export function setQuality(name) {
  const q = (E.q = { ...QUALITY[name], ...E.over }); E.quality = name; const r = E.renderer, s = E.scene;
  E.moon.castShadow = q.sh > 0; E.moon.shadow.mapSize.set(q.sh || 512, q.sh || 512); E.moon.shadow.map?.dispose(); E.moon.shadow.map = null;
  E.heroLight.castShadow = q.point;
  for (const l of E.lights) s.remove(l); E.lights = [];
  for (let i = 0; i < q.torches; i++) { const l = new THREE.PointLight(0xff8a3c, 0, 13, 1.7); l.src = null; l.k = 0; s.add(l); E.lights.push(l); }
  E.composer?.dispose(); E.bloom?.dispose();
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.aa });
  const c = (E.composer = new EffectComposer(r, rt));
  c.addPass(new RenderPass(s, E.camera));
  if (!q.bloom) E.bloom = null; else c.addPass((E.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.65, 0.95)));
  c.addPass(new OutputPass()); c.addPass(E.grade);
  s.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
  resize();
}
export function resize() {
  const w = innerWidth || 1280, h = innerHeight || 720, px = Math.min(E.q.px, Math.max(1, devicePixelRatio) * (E.q.px < 1 ? E.q.px : 1));
  E.renderer.setPixelRatio(px); E.renderer.setSize(w, h, false); E.composer.setPixelRatio(px); E.composer.setSize(w, h);
  E.camera.aspect = w / h; E.camera.fov = w / h < 1 ? 48 : 32; E.camera.updateProjectionMatrix();
}

export function shake(a) { a *= G.ui?.opt.shake ?? 1; E.shake = Math.min(1.2, Math.max(E.shake, a)); }
export function flashLight(x, y, z, color, int, dur = 0.35, dist = 14) {
  let l = E.fxLights[0]; for (const k of E.fxLights) if (k.life < l.life) l = k;
  l.position.set(x, y, z); l.color.set(color); l.i0 = int; l.life = l.dur = dur; l.distance = dist;
}

let srcT = 0; const vz = new THREE.Vector3();
export function updateEngine(dt, focus, snap) {
  const t = G.time; uTime.value = t;
  const k = snap ? 1 : 1 - Math.exp(-9 * dt);
  E.look.lerp(focus, k); uHero.value.set(focus.x, 1, focus.z);
  const near = clamp((0.8 - E.zoom) / 0.55, 0, 1) * (G.state === 'play' ? 1 : 0), d = 21 * E.zoom; vz.set(1, 1.75 - 1.05 * near, 1).normalize(); E.camera.position.copy(E.look).addScaledVector(vz, d);
  if (E.shake > 0) { const a = E.shake * E.shake * 0.45; E.camera.position.x += (noiseP(t * 28, 1, 999) - 0.5) * a * 2; E.camera.position.y += (noiseP(t * 28, 9, 999) - 0.5) * a * 2; E.camera.position.z += (noiseP(t * 28, 17, 999) - 0.5) * a * 2; E.shake = Math.max(0, E.shake - dt * 2.4); }
  E.camera.position.y += 0.35 * near; E.camera.lookAt(E.look.x, E.look.y + 0.9 + 0.35 * near, E.look.z); uCam.value.copy(E.camera.position);
  const g = 0.75; // шаг привязки теней, чтобы края не дрожали
  const mx = Math.round(focus.x / g) * g, mz = Math.round(focus.z / g) * g;
  E.moon.target.position.set(mx, 0, mz); E.moon.position.set(mx - 13, 27, mz + 5);
  E.heroLight.position.set(focus.x + 0.5 + 0.35 * near, 3.1 - 0.55 * near, focus.z + 0.9 + 1.5 * near); if (E.bloom) E.bloom.strength = 0.42 - 0.24 * near;
  E.heroLight.intensity = (E.heroI ?? 42) * (1 + (G.floor ? -0.35 : 0.9) * near) * (0.95 + noiseP(t * 5, 3, 999) * 0.1);
  for (const l of E.fxLights) { if (l.life > 0) { l.life -= dt; l.intensity = l.i0 * Math.pow(clamp(l.life / l.dur, 0, 1), 1.6); } else l.intensity = 0; }
  // Ближайшие факелы получают настоящие источники света
  if ((srcT -= dt) <= 0 || snap) {
    srcT = 0.25;
    for (const s of E.sources) s.d = (s.x - focus.x) ** 2 + (s.z - focus.z) ** 2;
    const near = E.sources.filter((s) => s.d < 520).sort((a, b) => a.d - b.d).slice(0, E.lights.length), set = new Set(near);
    for (const l of E.lights) if (l.src && !set.has(l.src)) { l.src.on = false; l.src = null; l.k = 0; }
    for (const s of near) if (!s.on) { const l = E.lights.find((l) => !l.src); if (l) { l.src = s; s.on = true; l.k = snap ? 1 : 0; l.position.set(s.x, s.y, s.z); l.color.set(s.c); l.distance = s.dist || 13; } }
  }
  E.lights.forEach((l, i) => { if (!l.src) { l.intensity = 0; return; } l.k = Math.min(1, l.k + dt * 2.5); l.intensity = l.src.i * l.k * (0.72 + 0.4 * noiseP(t * 7 + i * 37, i, 999) + 0.12 * noiseP(t * 21, i * 3, 999)); });
  const u = E.grade.uniforms; u.uT.value = t % 100; u.uHurt.value = damp(u.uHurt.value, 0, 4, dt);
}
export function render() { E.composer.render(); }

// Точка на плоскости пола под курсором
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v2 = new THREE.Vector2();
export function groundAt(mx, my, out, y = 0) { v2.set((mx / innerWidth) * 2 - 1, 1 - (my / innerHeight) * 2); ray.setFromCamera(v2, E.camera); plane.constant = -y; return ray.ray.intersectPlane(plane, out); }
const pv = new THREE.Vector3();
export function toScreen(x, y, z, o) { pv.set(x, y, z).project(E.camera); o.x = (pv.x * 0.5 + 0.5) * innerWidth; o.y = (0.5 - pv.y * 0.5) * innerHeight; return pv.z < 1; }

// Растворение геометрии, заслоняющей героя
export function fadeable(mat, extra) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uHero = uHero; s.uniforms.uCam = uCam; s.uniforms.uTime = uTime; s.uniforms.uFade = uFade;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp4=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wp4=instanceMatrix*wp4;
      #endif
      vWP=(modelMatrix*wp4).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform vec3 uHero,uCam; uniform float uTime,uFade;
      float dith(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if(uFade>.5 && vWP.y>.25){ vec3 ax=uCam-uHero; float L=length(ax); ax/=L; float tt=dot(vWP-uHero,ax);
        if(tt>.6){ float dd=length(vWP-uHero-ax*tt); float k=smoothstep(3.1,1.7,dd)*smoothstep(.6,1.6,tt)*smoothstep(.25,.7,vWP.y); if(k*.86>dith(gl_FragCoord.xy)) discard; } }`);
    extra?.(s);
  };
  mat.customProgramCacheKey = () => 'fade' + (extra ? extra.key || extra.toString().length : '');
  return mat;
}
