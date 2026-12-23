// Генерация локаций, геометрия, столкновения, поиск пути, туман войны
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, rng, clamp, TAU, dist2, hash2 } from './util.js';
import { surface, useSurface, POM } from './surf.js';
import { E, fadeable, uTime } from './engine.js';
import { charMat } from './builder.js';
import { propGeo } from './models.js';

export const C = 2, H = 4.2;
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const BIOME = [
  { id: 'crypt', name: 'Склеп Забытых Королей', fog: 0x05070c, fogD: 0.03, moon: 0x7f9ee0, mi: 0.75, hemi: [0x51628c, 0x1b1612], hi: 0.48, floor: 0, tint: [1, 1, 1], torch: 0xff8a3c, grade: [0.98, 1, 1.05], mobs: ['skeleton', 'skeleton', 'ghoul', 'archer', 'cultist0'], props: ['tomb', 'column', 'broken', 'statue', 'shelf'] },
  { id: 'cata', name: 'Гниющие Катакомбы', fog: 0x060a06, fogD: 0.036, moon: 0x86b08a, mi: 0.6, hemi: [0x4a6650, 0x1a1a10], hi: 0.5, floor: 1, tint: [1, 1, 1], torch: 0xffa040, grade: [0.98, 1.06, 0.95], mobs: ['spider', 'spider', 'ghoul', 'brute0', 'cultist1', 'archer'], props: ['eggs', 'cage', 'broken', 'column', 'bones'] },
  { id: 'inferno', name: 'Пепельные Недра', fog: 0x0e0403, fogD: 0.03, moon: 0xd07858, mi: 0.6, hemi: [0x7a4434, 0x2a0e06], hi: 0.5, floor: 2, tint: [1, 1, 1], torch: 0xff5a20, grade: [1.08, 0.97, 0.92], mobs: ['fiend', 'fiend', 'knight', 'cultist2', 'brute1', 'archer'], props: ['crystal', 'column', 'cage', 'broken', 'altar'] },
];
// открытые земли: свой свет, погода и цвет земли
export const LAND = [
  { id: 'moor', name: 'Плачущие Топи', wx: 'rain', fog: 0x0b1413, fogD: 0.021, moon: 0x9cc0cc, mi: 1.35, hemi: [0x58747a, 0x1c2016], hi: 0.62, gr: 'g', gc: [0.72, 0.86, 0.62], torch: 0xff8a3c, grade: [0.95, 1.03, 1], mobs: ['ghoul', 'ghoul', 'spider', 'cultist1', 'brute0', 'archer'] },
  { id: 'snow', name: 'Белая Пустошь', wx: 'snow', fog: 0x18202c, fogD: 0.02, moon: 0xb8ccff, mi: 1.5, hemi: [0x7f97c4, 0x2a3140], hi: 0.62, gr: 'gs', gc: [1, 1, 1], torch: 0xff9a4c, grade: [0.96, 1, 1.07], mobs: ['skeleton', 'skeleton', 'ghoul', 'knight', 'archer', 'cultist0'] },
  { id: 'ash', name: 'Выжженные Поля', wx: 'ash', fog: 0x170c09, fogD: 0.022, moon: 0xffb088, mi: 1.25, hemi: [0x8a5a48, 0x2a120a], hi: 0.55, gr: 'gd', gc: [0.52, 0.47, 0.46], torch: 0xff5a20, grade: [1.08, 0.98, 0.92], mobs: ['fiend', 'fiend', 'knight', 'cultist2', 'brute1', 'archer'] },
];
const TOWN = { id: 'town', name: 'Последний Очаг', fog: 0x070a11, fogD: 0.02, moon: 0x9db8f2, mi: 1.5, hemi: [0x5a6f9c, 0x1c1814], hi: 0.62, torch: 0xff8a3c, grade: [0.97, 1, 1.06] };

const mats = {}, uHole = { value: new THREE.Vector3(0, 0, 0) };
const pomN = () => ({ POMN: E.q.pom ?? 10 });
function floorMat(i) {
  const gnd = String(i)[0] === 'g', name = gnd ? 'ground' : 'floor' + i, key = name + i + E.quality; if (mats[key]) return mats[key]; const S = surface(name);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0 }); m.defines = { ...m.defines, ...pomN() };
  // рельеф камня, а поверх него лужи: вода сначала заливает швы
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime; s.uniforms.uHole = uHole; useSurface(s, name);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz; vWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; uniform float uTime; uniform vec3 uHole; float puddle=0.; ${S.E ? 'uniform sampler2D tE;' : ''}
      ${POM}
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
      
      .replace('#include <map_fragment>', `
      if(uHole.z>.5){ vec2 q=vWP.xz-uHole.xy; q=vec2(-q.x+q.y,-q.x-q.y)*.70711; if(abs(q.x)<1.12&&q.y>-1.22&&q.y<1.45) discard; }
      { vec3 V=normalize(cameraPosition-vWP); pU=pom(vWP.xz/${S.m.toFixed(1)},vec3(V.x,V.z,V.y),${(S.D / S.m).toFixed(5)}); readS(); diffuseColor.rgb*=sA.rgb*mix(.45,1.,sN.a);
        float q=n2(vWP.xz*.23)*.6+n2(vWP.xz*.71+9.)*.28+n2(vWP.xz*2.3)*.12; float lv=smoothstep(${i === 'g' ? '.64,.76' : gnd ? '.93,.99' : i === 2 ? '.88,.98' : '.56,.72'},q); puddle=smoothstep(sN.b-.05,sN.b+.07,lv*.95)*step(.001,lv); float damp=smoothstep(.0,.7,lv);
        float big=n2(vWP.xz*.11+40.)*.6+n2(vWP.xz*.37+11.)*.4; diffuseColor.rgb*=.62+.72*big; diffuseColor.rgb*=1.-damp*.32-puddle*.34; sA.a=mix(sA.a,sA.a*.62,damp); ${i === 'gs' ? 'float sn=smoothstep(.22,.5,n2(vWP.xz*.42)*.5+n2(vWP.xz*1.7+5.)*.22+.2-sN.b*.18); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.56,.66)*(.82+.3*n2(vWP.xz*.9)),sn); sA.a=mix(sA.a,.72,sn); puddle*=1.-sn;' : ''} }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(sA.a,.10,puddle);')
      .replace('#include <normal_fragment_maps>', `{ vec2 w=vWP.xz; vec3 G=normalize(vWN),rp=vec3(sin(w.x*7.+uTime*1.3)+sin(w.y*9.-uTime*1.1),0.,cos(w.y*8.+uTime)+sin(w.x*6.-uTime*1.4))*.012; vec3 wn=nrmS(vec3(1,0,0),vec3(0,0,1),G,1.3); normal=normalize((viewMatrix*vec4(mix(wn,G+rp,puddle*.94),0.)).xyz); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=sN.a; reflectedLight.indirectSpecular*=mix(sN.a*sN.a,1.,puddle);')
      .replace('#include <emissivemap_fragment>', '//EMI\n');
    if (S.E) s.fragmentShader = s.fragmentShader.replace('//EMI', `{ float e=textureGrad(tE,pU,pX,pY).r*(.75+.35*n2(vWP.xz*1.3+uTime*.35)); totalEmissiveRadiance+=vec3(5.2,1.15*e+.12,.22*e*e)*e*e*1.6+vec3(.6,.07,.01)*e; }`);
  };
  m.customProgramCacheKey = () => key; return (mats[key] = m);
}
function wallMat(i) {
  const name = 'wall' + i, key = name + E.quality; if (mats[key]) return mats[key]; const S = surface(name), m = new THREE.MeshStandardMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide }); m.defines = { ...m.defines, ...pomN() };
  const patch = (s) => {
    useSurface(s, name);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vWP;', `varying vec3 vWP; varying vec3 vWN; vec3 wT,wB; ${POM}`)
      .replace('#include <map_fragment>', `{ vec3 V=normalize(cameraPosition-vWP),N=vWN; bool up=N.y>.5; wT=up?vec3(1,0,0):vec3(N.z,0.,-N.x); wB=up?vec3(0,0,1):vec3(0,1,0); pU=pom(vec2(dot(vWP,wT),dot(vWP,wB))/${S.m.toFixed(1)},vec3(dot(V,wT),dot(V,wB),dot(V,N)),${(S.D / S.m).toFixed(5)}); readS(); diffuseColor.rgb*=sA.rgb*mix(.4,1.,sN.a); diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,.9,vWP.y+sN.b*.4)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sA.a;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(nrmS(wT,wB,vWN,1.35),0.)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=sN.a; reflectedLight.indirectSpecular*=sN.a*sN.a;');
  };
  patch.key = key; return (mats[key] = fadeable(m, patch));
}
const POW = { g: new THREE.TorusGeometry(0.35, 0.035, 6, 20).rotateX(Math.PI / 2), m: new THREE.MeshStandardMaterial({ color: 0x3a0804, emissive: 0xff2a08, emissiveIntensity: 2.6, roughness: 0.5 }) };
function spkTex() {
  const c = document.createElement('canvas'), N = c.width = c.height = 512, g = c.getContext('2d'), q = rng(77), U = N / 1.8; g.fillStyle = '#8a7a6a'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 1500; i++) { g.fillStyle = q() < 0.5 ? `rgba(130,62,26,${q() * 0.22})` : q() < 0.5 ? `rgba(30,24,20,${q() * 0.25})` : `rgba(205,195,180,${q() * 0.14})`; g.beginPath(); g.arc(q() * N, q() * N, 2 + q() * 13, 0, 7); g.fill(); }
  g.lineWidth = 34; g.strokeStyle = '#5b4c40'; g.strokeRect(17, 17, N - 34, N - 34); g.lineWidth = 4; g.strokeStyle = '#1b1512'; g.strokeRect(2, 2, N - 4, N - 4); g.strokeRect(36, 36, N - 72, N - 72); g.strokeStyle = 'rgba(225,205,175,.45)'; g.lineWidth = 2; g.strokeRect(7, 7, N - 14, N - 14);
  for (let i = 0; i < 16; i++) { const x = N / 2 + ((i % 4) - 1.5) * 0.42 * U, y = N / 2 + (Math.floor(i / 4) - 1.5) * 0.42 * U; g.fillStyle = 'rgba(120,34,18,.5)'; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.fillStyle = '#080605'; g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); g.strokeStyle = '#c0ab90'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 26, 0.6, 3); g.stroke(); }
  for (const [x, y] of [[18, 18], [N - 18, 18], [18, N - 18], [N - 18, N - 18]]) { g.fillStyle = '#d0bfa6'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const SPK = { p: new THREE.BoxGeometry(1.8, 0.05, 1.8), pm: new THREE.MeshStandardMaterial({ map: spkTex(), roughness: 0.62, metalness: 0.25 }), gm: new THREE.MeshStandardMaterial({ color: 0x9a948c, roughness: 0.32, metalness: 0.85, emissive: 0x401008, emissiveIntensity: 0.5 }), g: (() => { const L = []; for (let i = 0; i < 16; i++) L.push(new THREE.ConeGeometry(0.07, 0.85, 6).translate(((i % 4) - 1.5) * 0.42, 0.42, (Math.floor(i / 4) - 1.5) * 0.42)); return mergeGeometries(L); })() };
let propM; const propMat = () => propM || (propM = charMat({ fade: true }));

export class World {
  constructor(floor, seed, mode = {}) {
    this.seed = seed; this.floor = floor; this.town = floor === 0; this.land = !!mode.land; this.mode = mode; this.boss = floor > 0 && floor % 3 === 0 && !this.land; this.events = []; this.traps = []; this.warm = []; this.b = this.town ? TOWN : this.land ? LAND[(seed >>> 5) % 3] : BIOME[Math.floor((floor - 1) / 3) % 3]; this.r = rng(seed); this.group = new THREE.Group(); this.inst = {}; this.colliders = new Map(); this.inter = []; this.breaks = []; this.flames = []; this.sources = []; this.packs = []; this.rooms = [];
    this.town ? this.genTown() : this.land ? this.genLand() : this.boss ? this.genBoss() : this.genDungeon();
    this.seen = new Uint8Array(this.N * this.N); this.flow = new Int16Array(this.N * this.N).fill(-1);
    this.town ? this.meshTown() : this.land ? this.meshLand() : this.meshDungeon(); this.decorate(); this.flush();
    E.scene.add(this.group); E.sources = this.sources; const b = this.b; E.scene.fog.color.set(b.fog); E.scene.background.set(b.fog).multiplyScalar(0.5); E.scene.fog.density = b.fogD; E.moon.color.set(b.moon); E.moon.intensity = b.mi; E.hemi.color.set(b.hemi[0]); E.hemi.groundColor.set(b.hemi[1]); E.hemi.intensity = b.hi; E.grade.uniforms.uTint.value.set(...b.grade); E.heroI = this.town ? 14 : this.land ? 22 : 40;
  }
  dispose() { E.scene.remove(this.group); this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && o.userData.own) o.geometry.dispose(); }); }
  at(i, j) { return i < 0 || j < 0 || i >= this.N || j >= this.N ? 0 : this.g[j * this.N + i]; }
  cell(x) { return Math.floor(x / C); }
  walk(x, z) { return this.at(this.cell(x), this.cell(z)) === 1; }
  alloc(n) { this.N = n; this.g = new Uint8Array(n * n); }
  carve(x, y, w, h, shape) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (shape === 'round' && Math.hypot((i + 0.5) / w - 0.5, (j + 0.5) / h - 0.5) > 0.52) continue; if (shape === 'cross' && (i < w * 0.28 || i >= w * 0.72) && (j < h * 0.28 || j >= h * 0.72)) continue; this.g[(y + j) * this.N + x + i] = 1; } }
  corridor(a, b) { let [x, y] = [a.cx, a.cy]; const hf = this.r() < 0.5, W = 2, put = () => { for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (x + i > 0 && y + j > 0 && x + i < this.N - 1 && y + j < this.N - 1) this.g[(y + j) * this.N + x + i] = 1; }; const mx = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); put(); } }, my = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); put(); } }; put(); hf ? (mx(), my()) : (my(), mx()); }
  genDungeon() {
    const r = this.r; this.alloc(60); const rooms = this.rooms, want = Math.min(15, 10 + Math.floor(this.floor / 2));
    for (let t = 0; t < 900 && rooms.length < want; t++) { const w = r.int(5, 10), h = r.int(5, 10), x = r.int(2, this.N - w - 3), y = r.int(2, this.N - h - 3); if (rooms.some((q) => x < q.x + q.w + 3 && x + w + 3 > q.x && y < q.y + q.h + 3 && y + h + 3 > q.y)) continue; rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1), shape: w > 6 && h > 6 ? r.pick(['rect', 'round', 'cross', 'rect']) : 'rect', links: 0 }); }
    for (const q of rooms) this.carve(q.x, q.y, q.w, q.h, q.shape);
    const inn = [rooms[0]], out = rooms.slice(1); while (out.length) { let best = [1e9]; for (const a of inn) for (const b of out) { const d = Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy); if (d < best[0]) best = [d, a, b]; } this.corridor(best[1], best[2]); best[1].links++; best[2].links++; inn.push(best[2]); out.splice(out.indexOf(best[2]), 1); }
    for (let i = 0; i < 3; i++) { const a = r.pick(rooms), b = r.pick(rooms); if (a !== b && Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy) < 34) this.corridor(a, b); }
    const S = rooms[0], d = this.bfs(S.cx, S.cy); let far = S; for (const q of rooms) { q.d = d[q.cy * this.N + q.cx]; if (q.d > far.d) far = q; } S.role = 'start'; far.role = 'exit'; this.start = this.ctr(S); this.exit = this.ctr(far);
    const mid = rooms.filter((q) => !q.role); if (mid.length) { r.pick(mid).role = 'shrine'; for (const q of mid.filter((q) => !q.role).sort((a, b) => a.links - b.links).slice(0, 3)) q.role = 'treasure'; const m2 = mid.filter((q) => !q.role); if (m2.length) r.pick(m2).role = 'altar'; }
  }
  genBoss() { this.alloc(40); const a = { x: 6, y: 27, w: 6, h: 6, cx: 9, cy: 30, role: 'start' }, b = { x: 15, y: 6, w: 19, h: 19, cx: 24, cy: 15, role: 'boss', shape: 'round' }; this.rooms.push(a, b); this.carve(a.x, a.y, a.w, a.h); this.carve(b.x, b.y, b.w, b.h, 'round'); this.corridor(a, b); this.start = this.ctr(a); this.exit = this.ctr(b); this.arena = b; }
  genTown() { this.alloc(30); for (let j = 3; j < 27; j++) for (let i = 3; i < 27; i++) if (Math.hypot(i - 14.5, j - 14.5) < 9.6 + hash2(i, j) * 1.3) this.g[j * this.N + i] = 1; this.start = { x: 31, z: 34 }; this.exit = { x: 20, z: 20 }; this.rooms.push({ x: 6, y: 6, w: 18, h: 18, cx: 14, cy: 14, role: 'town' }); }
  genLand() {
    const r = this.r, N = 72, rooms = this.rooms; this.alloc(N); const set = (i, j) => { if (i > 2 && j > 2 && i < N - 3 && j < N - 3) this.g[j * N + i] = 1; }, disk = (cx, cy, R, k) => { const m = Math.ceil(R + 2); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) if (Math.hypot(i, j) <= R + (hash2(Math.round(cx) + i + (this.seed & 255), Math.round(cy) + j) - 0.5) * k) set(Math.round(cx) + i, Math.round(cy) + j); };
    for (let t = 0; t < 2500 && rooms.length < 12; t++) { const R = r.int(5, 7), cx = r.int(R + 4, N - R - 5), cy = r.int(R + 4, N - R - 5); if (rooms.some((q) => Math.hypot(q.cx - cx, q.cy - cy) < q.R + R + 3)) continue; rooms.push({ R, cx, cy, x: cx - R, y: cy - R, w: R * 2 + 1, h: R * 2 + 1, shape: 'round', links: 0 }); }
    for (const q of rooms) disk(q.cx, q.cy, q.R, 2.4);
    const trail = (a, b) => { const dx = b.cx - a.cx, dy = b.cy - a.cy, d = Math.hypot(dx, dy), k = (r() - 0.5) * Math.min(12, d * 0.5); for (let i = 0; i <= d; i++) { const u = i / d, o = Math.sin(u * Math.PI) * k; disk(a.cx + dx * u - (dy / d) * o, a.cy + dy * u + (dx / d) * o, 1.9, 1.2); } a.links++; b.links++; };
    const inn = [rooms[0]], out = rooms.slice(1); while (out.length) { let best = [1e9]; for (const a of inn) for (const b of out) { const d = Math.hypot(a.cx - b.cx, a.cy - b.cy); if (d < best[0]) best = [d, a, b]; } trail(best[1], best[2]); inn.push(best[2]); out.splice(out.indexOf(best[2]), 1); }
    for (let i = 0; i < 4; i++) { const a = r.pick(rooms), b = r.pick(rooms); if (a !== b && Math.hypot(a.cx - b.cx, a.cy - b.cy) < 36) trail(a, b); }
    const S = rooms[0], d = this.bfs(S.cx, S.cy); for (let i = 0; i < N * N; i++) if (d[i] < 0) this.g[i] = 0; let far = S; for (const q of rooms) { q.d = d[q.cy * N + q.cx]; if (q.d > far.d) far = q; } S.role = 'start'; far.role = 'exit'; this.start = this.ctr(S); this.exit = this.ctr(far);
    const mid = rooms.filter((q) => !q.role); for (let i = mid.length - 1; i > 0; i--) { const j = r.int(0, i); [mid[i], mid[j]] = [mid[j], mid[i]]; } ['camp', 'camp', 'camp', 'breach', 'hold', 'shrine', 'curse'].forEach((k, i) => mid[i] && (mid[i].role = k));
  }
  ctr(q) { return { x: (q.cx + 0.5) * C, z: (q.cy + 0.5) * C }; }
  bfs(cx, cy, max = 1e9, out) { const N = this.N, d = out || new Int16Array(N * N); d.fill(-1); const q = [cy * N + cx]; d[q[0]] = 0; for (let h = 0; h < q.length; h++) { const k = q[h], x = k % N, y = (k / N) | 0; if (d[k] >= max) continue; for (const [i, j] of D4) { const n = (y + j) * N + x + i; if (this.at(x + i, y + j) === 1 && d[n] < 0) { d[n] = d[k] + 1; q.push(n); } } } return d; }
  // поле пути к герою, общее для всех врагов
  updateFlow(x, z) { const cx = this.cell(x), cz = this.cell(z); if (this.at(cx, cz) === 1) this.bfs(cx, cz, 30, this.flow); }
  steer(x, z, out, field = this.flow) {
    const cx = this.cell(x), cz = this.cell(z), N = this.N; let best = field[cz * N + cx], bx = 0, bz = 0; if (best < 0) best = 9999;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; if (this.at(cx + i, cz + j) !== 1 || (i && j && (this.at(cx + i, cz) !== 1 || this.at(cx, cz + j) !== 1))) continue; const v = field[(cz + j) * N + cx + i] - (i && j ? 0.3 : 0); if (v >= -0.5 && v < best) { best = v; bx = i; bz = j; } }
    if (!bx && !bz) return false; const tx = (cx + bx + 0.5) * C - x, tz = (cz + bz + 0.5) * C - z, l = Math.hypot(tx, tz) || 1; out.x = tx / l; out.z = tz / l; return true;
  }
  los(x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.5); for (let i = 1; i < n; i++) if (!this.walk(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false; return true; }
  // обход колонн, статуй и бочек: направление отклоняется по касательной
  avoid(x, z, r, out, side = 0) {
    const cx = this.cell(x), cz = this.cell(z); let B = null, bg = 0.8;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const c of this.colliders.get((cz + j) * this.N + cx + i) || []) { const dx = c.x - x, dz = c.z - z, m = c.r + r, g = Math.hypot(dx, dz) - m; if (g < bg && dx * out.x + dz * out.z > 0 && Math.abs(dx * out.z - dz * out.x) < m + 0.05) { bg = g; B = c; } }
    if (!B) return; const dx = B.x - x, dz = B.z - z, d = Math.hypot(dx, dz) || 1, s = side || (dx * out.z - dz * out.x >= 0 ? 1 : -1), k = bg < 0.12 ? 0 : 0.35, tx = (-dz / d) * s + out.x * k, tz = (dx / d) * s + out.z * k, l = Math.hypot(tx, tz) || 1; out.x = tx / l; out.z = tz / l;
  }
  // видимость с учётом ширины тела
  wide(x0, z0, x1, z1, r = 0.38) { const d = Math.hypot(x1 - x0, z1 - z0) || 1, a = (-(z1 - z0) / d) * r, b = ((x1 - x0) / d) * r; return this.los(x0, z0, x1, z1) && (d < 1.5 || (this.los(x0 + a, z0 + b, x1 + a, z1 + b) && this.los(x0 - a, z0 - b, x1 - a, z1 - b))); }
  addCol(x, z, r, ref) { const c = { x, z, r, ref }, k = this.cell(z) * this.N + this.cell(x); if (!this.colliders.has(k)) this.colliders.set(k, []); this.colliders.get(k).push(c); return c; }
  delCol(c) { const l = this.colliders.get(this.cell(c.z) * this.N + this.cell(c.x)); if (l) l.splice(l.indexOf(c), 1); }
  collide(e, r = e.r) {
    if (!(Number.isFinite(e.x) && Number.isFinite(e.z))) { const o = Number.isFinite(e.px) && Number.isFinite(e.pz); e.x = o ? e.px : this.start.x; e.z = o ? e.pz : this.start.z; }
    const cx = this.cell(e.x), cz = this.cell(e.z);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = cx + i, b = cz + j; const L = this.colliders.get(b * this.N + a); if (L) for (const c of L) { const dx = e.x - c.x, dz = e.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m) { const q = d || 0.01; e.x = c.x + (dx / q) * m; e.z = c.z + (dz / q) * m; } }
      if (this.at(a, b) === 1) continue; const nx = clamp(e.x, a * C, a * C + C), nz = clamp(e.z, b * C, b * C + C), dx = e.x - nx, dz = e.z - nz, d = Math.hypot(dx, dz);
      if (d < r && d > 1e-5) { e.x = nx + (dx / d) * r; e.z = nz + (dz / d) * r; } else if (d <= 1e-5 && !i && !j && e.px !== undefined) { e.x = e.px; e.z = e.pz; }
    }
    if (this.walk(e.x, e.z)) { e.px = e.x; e.pz = e.z; }
    else if (e.px !== undefined && this.walk(e.px, e.pz)) { e.x = e.px; e.z = e.pz; }
    else { // оказались в стене: ближайшая свободная клетка
      let b = 1e9, X = e.x, Z = e.z; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (this.at(cx + i, cz + j) === 1) { const x = (cx + i + 0.5) * C, z = (cz + j + 0.5) * C, d = Math.hypot(x - e.x, z - e.z); if (d < b) { b = d; X = x; Z = z; } } e.x = e.px = X; e.z = e.pz = Z;
    }
  }
  free(x, z, rad = 0.6) { if (!this.walk(x, z) || !this.walk(x + rad, z) || !this.walk(x - rad, z) || !this.walk(x, z + rad) || !this.walk(x, z - rad)) return false; const cx = this.cell(x), cz = this.cell(z); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const c of this.colliders.get((cz + j) * this.N + cx + i) || []) if (Math.hypot(c.x - x, c.z - z) < c.r + rad) return false; return true; }
  findFree(x, z, rad = 0.5, spread = 3) { for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, d = Math.random() * spread * (0.3 + i / 25), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (this.free(X, Z, rad)) return { x: X, z: Z }; } return { x, z }; }
  explore(x, z) { const cx = this.cell(x), cz = this.cell(z), R = this.town ? 20 : this.land ? 13 : 8; let ch = false; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = cx + i, b = cz + j; if (i * i + j * j > R * R || !this.at(a, b) || this.seen[b * this.N + a]) continue; if (this.town || this.los(x, z, (a + 0.5) * C, (b + 0.5) * C)) { this.seen[b * this.N + a] = 1; ch = true; } } return ch; }

  put(type, x, y, z, ry = 0, s = 1, col) { (this.inst[type] || (this.inst[type] = [])).push({ x, y, z, ry, s, col }); return this.inst[type].length - 1; }
  flush() {
    const o = new THREE.Object3D(), c = new THREE.Color();
    // реквизит нарезан на куски 14×14 м, невидимые куски не рисуются
    for (const t in this.inst) {
      const L = this.inst[t], by = new Map(); L.forEach((q) => { const k = Math.floor(q.x / 14) * 100 + Math.floor(q.z / 14); if (!by.has(k)) by.set(k, []); by.get(k).push(q); });
      for (const Q of by.values()) { const m = new THREE.InstancedMesh(propGeo(t), propMat(), Q.length); Q.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.ry, 0); o.scale.setScalar(q.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const k = 0.82 + this.r() * 0.3; m.setColorAt(i, c.setRGB(k, k, k)); q.m = m; q.i = i; }); m.castShadow = !['torch', 'candles', 'chain', 'bones', 'coping', 'roots'].includes(t); m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); }
    }
  }
  hide(type, i) { const q = this.inst[type]?.[i]; if (!q?.m) return; q.m.setMatrixAt(q.i, new THREE.Matrix4().makeScale(0, 0, 0)); q.m.instanceMatrix.needsUpdate = true; }
  light(x, y, z, i = 46, c = this.b.torch, dist = 13) { const s = { x, y, z, i, c, dist }; this.sources.push(s); return s; }
  fire(x, y, z, s = 1) { this.flames.push({ x, y, z, s, t: Math.random() }); }

  meshDungeon() {
    const N = this.N, bi = this.b.floor, P = [], NN = [], U = [], CC = [], I = [], wP = [], wN = [], wU = [], wC = [], wI = [], tP = [], tI = []; this.faces = []; const sol = (i, j) => this.at(i, j) !== 1, HL = 1.05;
    // ближние к камере стены низкие, чтобы не закрывать пол
    const low = (i, j) => !sol(i - 1, j) || !sol(i, j - 1) || !sol(i - 1, j - 1), near = (i, j) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!sol(i + a, j + b)) return true; return false; };
    const panel = (cx, cz, n, rows) => { const tx = n[1], tz = -n[0], v = wP.length / 3; for (const [y, k, o] of rows) for (let a = 0; a <= 1; a++) { const s = (a - 0.5) * C, x = cx + tx * s + n[0] * o, z = cz + tz * s + n[1] * o; wP.push(x, y, z); wN.push(n[0], 0, n[1]); wU.push((Math.abs(tx) > 0.5 ? x * tx : z * tz) / 4, (y + o) / 4); wC.push(k, k, k); } for (let r = 0; r < rows.length - 1; r++) { const q = v + r * 2; wI.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (this.at(i, j) === 1) {
        const v0 = P.length / 3; for (let b = 0; b <= 2; b++) for (let a = 0; a <= 2; a++) { P.push((i + a / 2) * C, 0, (j + b / 2) * C); NN.push(0, 1, 0); U.push(((i + a / 2) * C) / 5, ((j + b / 2) * C) / 5); const sx = a === 0 ? -1 : a === 2 ? 1 : 0, sz = b === 0 ? -1 : b === 2 ? 1 : 0; const k = (sx && sol(i + sx, j)) || (sz && sol(i, j + sz)) || (sx && sz && sol(i + sx, j + sz)) ? 0.34 : 1; CC.push(k, k, k); }
        for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const q = v0 + b * 3 + a; I.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
        for (const [dx, dz] of D4) if (sol(i + dx, j + dz)) {
          const n = [-dx, -dz], cx = (i + 0.5 + dx * 0.5) * C, cz = (j + 0.5 + dz * 0.5) * C, L = low(i + dx, j + dz); this.faces.push({ x: cx, z: cz, nx: n[0], nz: n[1], i, j, low: L });
          panel(cx, cz, n, L ? [[0, 0.3, 0.13], [0.3, 0.7, 0.13], [0.36, 0.8, 0], [0.86, 0.95, 0], [0.9, 0.95, 0.1], [HL, 0.9, 0.1]] : [[0, 0.3, 0.13], [0.45, 0.75, 0.13], [0.52, 0.8, 0], [2.6, 1, 0], [3.7, 0.5, 0], [3.75, 0.5, 0.12], [H, 0.12, 0.12]]);
        }
      } else if (near(i, j)) {
        if (low(i, j)) { const v = wP.length / 3, e = 0.1, x0 = i * C - (sol(i - 1, j) ? 0 : e), x1 = (i + 1) * C + (sol(i + 1, j) ? 0 : e), z0 = j * C - (sol(i, j - 1) ? 0 : e), z1 = (j + 1) * C + (sol(i, j + 1) ? 0 : e); for (const [x, z, a, b] of [[x0, z0, -1, -1], [x1, z0, 1, -1], [x0, z1, -1, 1], [x1, z1, 1, 1]]) { wP.push(x, HL, z); wN.push(0, 1, 0); wU.push(x / 4, z / 4); const k = !sol(i + a, j) || !sol(i, j + b) || !sol(i + a, j + b) ? 0.8 : 0.03; wC.push(k, k, k); } wI.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
        else { for (const [dx, dz] of [[1, 0], [0, 1]]) if (sol(i + dx, j + dz) && (low(i + dx, j + dz) || !near(i + dx, j + dz))) panel((i + 0.5 + dx * 0.5) * C, (j + 0.5 + dz * 0.5) * C, [dx, dz], [[near(i + dx, j + dz) ? HL : 0, 0.6, 0], [2.6, 0.75, 0], [3.75, 0.4, 0], [H, 0.1, 0]]); const v = tP.length / 3; tP.push(i * C - 0.13, H, j * C - 0.13, (i + 1) * C + 0.13, H, j * C - 0.13, i * C - 0.13, H, (j + 1) * C + 0.13, (i + 1) * C + 0.13, H, (j + 1) * C + 0.13); tI.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
      }
    }
    const mk = (p, n, u, c, i, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); if (!n) g.computeVertexNormals(); const q = new THREE.Mesh(g, m); q.userData.own = true; q.receiveShadow = true; this.group.add(q); return q; };
    mk(P, NN, U, CC, I, floorMat(bi)); mk(wP, wN, wU, wC, wI, wallMat(bi)).castShadow = true; mk(tP, null, null, null, tI, mats.top || (mats.top = fadeable(new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 1 })))).castShadow = true;
  }
  meshTown() {
    const N = this.N, S = N * C + 60, g = new THREE.PlaneGeometry(S, S, 100, 100).rotateX(-Math.PI / 2).translate(N, 0, N), p = g.attributes.position, c = [], u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x - 30, z - 30); p.setY(i, d > 22 ? (d - 22) * 0.1 * (0.6 + hash2(i, 3)) : 0); u.setXY(i, x / 6, z / 6); const k = d > 20 ? 0.75 : 1; c.push(k, k, k); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, floorMat('g')); m.receiveShadow = true; m.userData.own = true; this.group.add(m);
  }
  // земля с пологими холмами за краем троп
  meshLand() {
    const N = this.N, D = (this.edge = new Uint8Array(N * N).fill(99)); let q = []; for (let i = 0; i < N * N; i++) if (this.g[i]) { D[i] = 0; q.push(i); }
    while (q.length) { const n = []; for (const k of q) { const x = k % N, y = (k / N) | 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= N || Y >= N || D[Y * N + X] !== 99) continue; D[Y * N + X] = D[k] + 1; n.push(Y * N + X); } } q = n; }
    const B = 8, M = N + B * 2, P = [], K = [], I = [], gc = this.b.gc, dv = (i, j) => { let m = 99; for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const x = clamp(i + a, 0, N - 1), y = clamp(j + b, 0, N - 1); m = Math.min(m, D[y * N + x] + Math.max(0, -(i + a), i + a - N + 1, -(j + b), j + b - N + 1)); } return m; };
    this.hv = (i, j) => { const m = dv(i, j); return m ? Math.min(3.4, 0.34 * m ** 1.25) * (0.7 + hash2(i + 9, j + 4) * 0.6) : 0; };
    for (let j = -B; j <= N + B; j++) for (let i = -B; i <= N + B; i++) { const m = dv(i, j), k = (m === 0 ? 1 : m < 3 ? 0.78 : 0.6) * (0.9 + hash2(i, j) * 0.2); P.push(i * C, this.hv(i, j), j * C); K.push(gc[0] * k, gc[1] * k, gc[2] * k); }
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const v = j * (M + 1) + i; I.push(v, v + M + 1, v + 1, v + 1, v + M + 1, v + M + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((v, i) => (i % 3 === 1 ? [] : [v / 6])), 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, floorMat(this.b.gr)); m.receiveShadow = true; m.userData.own = true; this.group.add(m); this.faces = [];
  }
  decorLand() {
    const r = this.r, N = this.N, b = this.b, keep = [this.start, this.exit], ok = (x, z, q) => this.free(x, z, q) && keep.every((k) => Math.hypot(k.x - x, k.z - z) > 2.8 + q), solid = (t, x, z, q, ry = 0, s = 1) => { if (!ok(x, z, q + 0.55)) return false; this.put(t, x, 0, z, ry, s); this.addCol(x, z, q * s); return true; };
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const d = this.edge[j * N + i]; if (!d || d > 5) continue; const x = (i + 0.2 + r() * 0.6) * C, z = (j + 0.2 + r() * 0.6) * C, y = Math.min(this.hv(i, j), this.hv(i + 1, j + 1), this.hv(i + 1, j), this.hv(i, j + 1)), g = hash2((i >> 2) + (this.seed & 127), j >> 2); if (d === 1 ? r() < 0.3 : r() < 0.12) this.put('rock', x, y - 0.25, z, r() * 6, 0.6 + r() * (d === 1 ? 0.6 : 1.3)); else if (r() < (d === 1 ? 0.12 : 0.1 + g * 0.24)) this.put(b.id === 'ash' && r() < 0.25 ? 'crystal' : 'tree', x, y - 0.12, z, r() * 6, 0.75 + r() * 0.7); }
    for (const q of this.rooms) {
      const c = (q.c = this.ctr(q)), R = q.R * C, at = (a, d) => [c.x + Math.cos(a) * d, c.z + Math.sin(a) * d];
      if (q.role === 'shrine') { this.shrine = { x: c.x, z: c.z }; this.put('shrine', c.x, 0, c.z); this.addCol(c.x, c.z, 0.6); keep.push(c); this.light(c.x, 1.8, c.z, 40, 0x6ab0ff, 12); }
      if (['breach', 'hold', 'curse'].includes(q.role)) { this.event(q.role, c.x, c.z); keep.push(c); }
      if (q.role === 'camp') { const a = r() * TAU; this.put('campfire', c.x, 0, c.z); this.addCol(c.x, c.z, 0.85); this.fire(c.x, 0.3, c.z, 2); this.light(c.x, 1.7, c.z, 55, 0xff8436, 17); this.warm.push(c); keep.push(c); for (const k of [0, 2.1]) { const [x, z] = at(a + k, 5.4); if (this.free(x, z, 1)) { this.put('tent', x, 0, z, -(a + k) + Math.PI / 2); this.addCol(x, z, 1.5); } } const [x, z] = at(a + 4.2, 5); this.chest(x, z, r() * 6, true); const L = this.inter[this.inter.length - 1]; L.camp = c; L.label = 'Сундук лагеря'; keep.push({ x, z }); const [u, v] = at(a + 3.4, 6); solid('cart', u, v, 1.2, r() * 6); }
      if (q.role === 'start') { const [x, z] = at(2.4, 4.6); this.put('campfire', x, 0, z); this.addCol(x, z, 0.85); this.fire(x, 0.3, z, 2); this.light(x, 1.7, z, 80, 0xff8436, 16); this.warm.push({ x, z }); }
      for (let i = 0; i < 5; i++) { const [x, z] = at(r() * TAU, 3 + r() * (R - 4)); solid(r.pick(b.id === 'moor' ? ['grave', 'grave', 'broken', 'statue', 'rock'] : b.id === 'snow' ? ['rock', 'rock', 'broken', 'grave'] : ['broken', 'crystal', 'rock', 'cage']), x, z, 0.5, r() * 6, 0.8 + r() * 0.4); }
      for (let i = 0; i < 9; i++) { const [x, z] = at(r() * TAU, r() * R); if (this.walk(x, z) && Math.hypot(x - this.exit.x, z - this.exit.z) > 2.9) this.put(r() < 0.7 ? 'rubble' : 'bones', x, -0.02, z, r() * 6, 0.3 + r() * 0.5); }
      this.powder(q, r() < 0.5 ? 2 : 1, ok); if (q.role !== 'start') { const n = q.role === 'camp' ? 3 : q.role ? 1 : 2; for (let i = 0; i < n; i++) { const [x, z] = at(r() * TAU, q.role === 'camp' ? 3 + r() * 2 : r() * (R - 3)); this.packs.push({ x, z, room: q, camp: q.role === 'camp' && !i }); } }
    }
    this.ends();
  }
  // события карты: разлом, капище, проклятый сундук
  event(k, x, z) {
    const e = { k, x, z, i: this.events.length }; if (k === 'curse') { this.chest(x, z, this.r() * 6, true); const L = this.inter[this.inter.length - 1]; L.ev = e.i; L.label = 'Проклятый сундук'; e.chest = L; this.light(x, 1.5, z, 40, 0xff2418, 11); }
    else if (k === 'hold') { this.put('statue', x, 0, z, 0.78, 1.15); this.addCol(x, z, 0.7); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; this.put('candles', x + Math.cos(a) * 1.6, 0, z + Math.sin(a) * 1.6); } this.light(x, 2.2, z, 45, 0xffc860, 12); this.inter.push({ type: 'event', ev: e.i, x, z, y: 3, r: 2.4, label: 'Капище Павших' }); }
    else this.light(x, 1.6, z, 50, 0xa040ff, 12); this.events.push(e);
  }
  // пороховые бочки
  powder(q, n, ok) { const r = this.r, c = this.ctr(q); for (let t = 0; t < n * 5 && n > 0; t++) { const x = c.x + (r() - 0.5) * (q.w - 1.5) * C, z = c.z + (r() - 0.5) * (q.h - 1.5) * C; if (!ok(x, z, 0.45)) continue; n--; const idx = this.put('barrel', x, 0, z, r() * 6, 1.12), b = { type: 'barrel', pow: 1, idx, x, z, r: 0.4 }; b.col = this.addCol(x, z, 0.36, b); b.mark = new THREE.Mesh(POW.g, POW.m); b.mark.position.set(x, 0.48, z); this.group.add(b.mark); this.breaks.push(b); } }
  spikes(x, z) { const m = new THREE.Mesh(SPK.p, SPK.pm), s = new THREE.Mesh(SPK.g, SPK.gm); m.position.set(x, 0.015, z); s.position.set(x, -0.9, z); s.castShadow = true; m.receiveShadow = true; this.group.add(m, s); this.traps.push({ x, z, s, o: this.r() * 3.4 }); }
  extras(ok) {
    const r = this.r, free = this.rooms.filter((q) => !q.role && q.w >= 6 && q.h >= 6), K = ['breach', 'hold', 'curse']; for (let i = K.length - 1; i > 0; i--) { const j = r.int(0, i); [K[i], K[j]] = [K[j], K[i]]; }
    for (const k of K.slice(0, 2)) for (let t = 0; t < 30; t++) { const q = free.length ? r.pick(free) : null; if (!q) break; const c = this.ctr(q), x = c.x + (r() - 0.5) * 3, z = c.z + (r() - 0.5) * 3; if (!ok(x, z, 1.1)) continue; this.event(k, x, z); free.splice(free.indexOf(q), 1); break; }
    for (const q of this.rooms) if (q.role !== 'start') this.powder(q, (r() < 0.55 ? r.int(1, 2) : 0) * (this.mode.powder ? 3 : 1) + (this.mode.powder ? 1 : 0), ok);
    const cells = []; for (let j = 2; j < this.N - 2; j++) for (let i = 2; i < this.N - 2; i++) if (this.at(i, j) === 1 && Math.hypot((i + 0.5) * C - this.start.x, (j + 0.5) * C - this.start.z) > 9) cells.push([i, j]);
    for (let n = 0, t = 0; n < 9 && t < 160 && cells.length; t++) { const [i, j] = r.pick(cells), x = (i + 0.5) * C, z = (j + 0.5) * C; if (this.free(x, z, 0.95) && ok(x, z, 0.6) && this.events.every((e) => Math.hypot(e.x - x, e.z - z) > 4) && this.traps.every((e) => Math.hypot(e.x - x, e.z - z) > 1.9)) { this.spikes(x, z); n++; } }
  }
  decorate() {
    const r = this.r; if (this.town) return this.decorTown(); if (this.land) return this.decorLand();
    // факелы на стенах, повёрнутых к камере
    const used = [], cam = this.faces.filter((f) => f.nx + f.nz > 0 && !f.low); for (let i = cam.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cam[i], cam[j]] = [cam[j], cam[i]]; }
    for (const f of cam) { const d = used.reduce((m, q) => Math.min(m, Math.hypot(q.x - f.x, q.z - f.z)), 99), ry = Math.atan2(f.nx, f.nz); if (d > 7.5) { used.push(f); this.put('torch', f.x, 0.1, f.z, ry); this.light(f.x + f.nx * 0.75, 2.75, f.z + f.nz * 0.75); this.fire(f.x + f.nx * 0.36, 2.55, f.z + f.nz * 0.36, 0.8); } else if (d > 2.5 && r() < 0.17) this.put(r() < 0.45 && this.b.id !== 'cata' ? 'banner' : 'chain', f.x, 0, f.z, ry); }
    for (const f of this.faces) if ((f.i + f.j) % 3 === 0 && !f.low && !used.includes(f)) { const side = 0.96, tx = f.nz, tz = -f.nx; this.put('pillar', f.x + tx * side, 0, f.z + tz * side, Math.atan2(f.nx, f.nz)); }
    for (const f of this.faces) if (f.low && r() < 0.82) this.put('coping', f.x - f.nx * 0.06, 1.04, f.z - f.nz * 0.06, Math.abs(f.nx) > 0.5 ? (r() < 0.5 ? 0 : Math.PI) : Math.PI / 2 * (r() < 0.5 ? 1 : -1)); else if (!f.low && this.b.id === 'cata' && r() < 0.16 && !used.includes(f)) this.put('roots', f.x, 0, f.z, Math.atan2(f.nx, f.nz));
    const keep = [this.start, this.exit], ok = (x, z, q) => this.free(x, z, q) && keep.every((k) => Math.hypot(k.x - x, k.z - z) > 2.8 + q), solid = (t, x, z, q, ry, s = 1) => { if (!ok(x, z, q + 0.55)) return false; this.put(t, x, 0, z, ry, s); this.addCol(x, z, q * s); return true; };
    for (const q of this.rooms) {
      const x0 = q.x * C, z0 = q.y * C, w = q.w * C, h = q.h * C, c = this.ctr(q); q.c = c;
      if (q.role === 'boss') { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, x = c.x + Math.cos(a) * 14.6, z = c.z + Math.sin(a) * 14.6; if (this.free(x, z, 0.7)) { this.put('column', x, 0, z); this.addCol(x, z, 0.6); } } for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3, x = c.x + Math.cos(a) * 11.5, z = c.z + Math.sin(a) * 11.5; this.put('brazier', x, 0, z); this.addCol(x, z, 0.35); this.fire(x, 1.05, z, 1.3); this.light(x, 1.9, z, 60, this.b.torch, 16); } for (let i = 0; i < 14; i++) { const a = r() * TAU, d = 9 + r() * 7; solid(r.pick(['bones', 'rubble', 'broken']), c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, 0.5, r() * 6); } continue; }
      if (q.role === 'shrine') { this.shrine = { x: c.x, z: c.z }; this.put('shrine', c.x, 0, c.z); this.addCol(c.x, c.z, 0.6); keep.push(c); this.light(c.x, 1.8, c.z, 40, 0x6ab0ff, 12); }
      if (q.role === 'treasure') { this.chest(c.x, c.z, r() * 6, true); keep.push(c); }
      if (q.role === 'altar') { solid('altar', c.x, c.z, 1.15, Math.PI / 4); this.light(c.x + 0.5, 2, c.z + 0.5, 30, 0xff5030, 10); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; solid('brazier', c.x + Math.cos(a) * 3, c.z + Math.sin(a) * 3, 0.35, 0) && this.fire(c.x + Math.cos(a) * 3, 1.05, c.z + Math.sin(a) * 3, 1.1); } }
      if (q.w >= 8 && q.h >= 8 && q.shape !== 'round' && q.role !== 'altar') for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) solid(r() < 0.75 ? 'column' : 'broken', x0 + w * a, z0 + h * b, 0.6, 0);
      const area = q.w * q.h, th = r.pick(this.b.props); for (let i = 0; i < area / 9; i++) { const t = r() < 0.55 ? th : r.pick(this.b.props), x = x0 + 1 + r() * (w - 2), z = z0 + 1 + r() * (h - 2); if (t === 'altar') continue; const big = { tomb: 1.0, column: 0.6, broken: 0.55, statue: 0.65, shelf: 0.95, eggs: 0.6, cage: 0.55, bones: 0.1, crystal: 0.5 }[t]; if (t === 'shelf') continue; if (t === 'crystal' && solid(t, x, z, big, r() * 6)) this.light(x, 1.2, z, 16, 0xff4010, 8); else if (t !== 'crystal') solid(t, x, z, big, t === 'tomb' ? r.int(0, 1) * 1.57 : t === 'statue' ? 0.78 : r() * 6); }
      if (this.b.id === 'crypt' && r() < 0.5) for (const f of cam) if (f.i >= q.x && f.i < q.x + q.w && f.j >= q.y && f.j < q.y + q.h && r() < 0.3 && !used.some((u) => Math.hypot(u.x - f.x, u.z - f.z) < 1.5)) { const x = f.x + f.nx * 0.4, z = f.z + f.nz * 0.4; if (this.free(x + f.nx * 0.5, z + f.nz * 0.5, 0.45)) { this.put('shelf', x, 0, z, Math.atan2(f.nx, f.nz)); this.addCol(x + f.nz * 0.45, z - f.nx * 0.45, 0.42); this.addCol(x - f.nz * 0.45, z + f.nx * 0.45, 0.42); } }
      for (let i = 0; i < 3 + area / 14; i++) { const x = x0 + r() * w, z = z0 + r() * h; if (this.walk(x, z) && Math.hypot(x - this.exit.x, z - this.exit.z) > 2.9) this.put(r() < 0.55 ? 'rubble' : 'bones', x, -0.02, z, r() * 6, 0.35 + r() * 0.5); }
      for (let i = 0; i < 1 + area / 28; i++) { const x = x0 + 1 + r() * (w - 2), z = z0 + 1 + r() * (h - 2); if (ok(x, z, 0.4)) { this.put('candles', x, 0, z, r() * 6); if (r() < 0.5) this.light(x, 0.8, z, 9, 0xffa050, 7); } }
      for (let i = 0; i < 2 + area / 16; i++) { const x = x0 + 0.7 + r() * (w - 1.4), z = z0 + 0.7 + r() * (h - 1.4), n = r.int(1, 3); for (let k = 0; k < n; k++) { const X = x + (r() - 0.5) * 1.7, Z = z + (r() - 0.5) * 1.7; if (ok(X, Z, 0.36)) { const t = r() < 0.5 ? 'barrel' : 'urn', s = 0.9 + r() * 0.25, idx = this.put(t, X, 0, Z, r() * 6, s), b = { type: t, idx, x: X, z: Z, r: 0.36 }; b.col = this.addCol(X, Z, 0.33, b); this.breaks.push(b); } } }
      if (!q.role && r() < 0.28) { const p = { x: x0 + 1.5 + r() * (w - 3), z: z0 + 1.5 + r() * (h - 3) }; if (ok(p.x, p.z, 0.8)) this.chest(p.x, p.z, r() * 6, false); }
      if (q.role !== 'start') { const n = clamp(Math.round(area / 27 + r()), 1, 3); for (let i = 0; i < n; i++) this.packs.push({ x: x0 + 1.5 + r() * (w - 3), z: z0 + 1.5 + r() * (h - 3), room: q }); }
    }
    if (!this.boss) this.extras(ok); this.ends();
  }
  ends() {
    uHole.value.set(0, 0, 0); if (!this.boss) { uHole.value.set(this.exit.x, this.exit.z, 1); for (const k of [-0.35, 0.35]) this.addCol(this.exit.x + k * 0.7, this.exit.z + k * 0.7, 1.3); this.put('stairs', this.exit.x, 0, this.exit.z, Math.PI / 4 + Math.PI); this.stairs = { ...this.exit }; for (const k of [-1, 1]) { const x = this.exit.x + k * 1.6, z = this.exit.z - k * 1.6; this.put('brazier', x, 0, z); this.fire(x, 1.05, z, 1); this.addCol(x, z, 0.3); } this.light(this.exit.x + 0.8, 2.2, this.exit.z + 0.8, 60); }
    this.put('portal', this.start.x - 1.6, 0, this.start.z - 1.6, Math.PI / 4); this.portal = { x: this.start.x - 1.6, z: this.start.z - 1.6 }; this.light(this.portal.x + 0.4, 1.8, this.portal.z + 0.4, 34, 0x4a90ff, 11);
  }
  chest(x, z, ry, big) { const idx = this.put('chest', x, 0, z, Math.PI / 4 + (ry % 1) - 0.5, big ? 1.25 : 1), s = big ? 1.25 : 1, a = Math.PI / 4 + (ry % 1) - 0.5; const lid = new THREE.Mesh(propGeo('lid'), propMat()); lid.scale.setScalar(s); lid.position.set(x - Math.sin(a) * 0.3 * s, 0.45 * s, z - Math.cos(a) * 0.3 * s); lid.rotation.order = 'YXZ'; lid.rotation.y = a; lid.castShadow = true; this.group.add(lid); this.addCol(x, z, 0.5); this.inter.push({ type: 'chest', x, z, lid, big, label: big ? 'Окованный сундук' : 'Сундук', r: 1.9, idx, y: 1.1 }); }
  decorTown() {
    const r = this.r, N = this.N, sol = (t, x, z, q, ry = 0, s = 1) => { this.put(t, x, 0, z, ry, s); if (q) this.addCol(x, z, q); };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!this.at(i, j)) { const x = (i + 0.2 + r() * 0.6) * C, z = (j + 0.2 + r() * 0.6) * C, d = Math.hypot(x - 30, z - 30), nearCam = x + z > 72; if (d < 25 && !nearCam && r() < 0.42) this.put('rock', x, -0.2, z, r() * 6, 0.7 + r() * 1.1); if (r() < (nearCam ? 0.1 : 0.2)) this.put('tree', x, d > 22 ? (d - 22) * 0.06 : 0, z, r() * 6, 0.8 + r() * 0.6); if (r() < 0.12) this.put('broken', x, 0, z, 0); }
    sol('campfire', 30, 30, 0.85); this.fire(30, 0.3, 30, 2.4); this.light(30, 1.7, 30, 110, 0xff8436, 20); sol('tent', 23.5, 32, 0, 0.9); for (const k of [-1, 0, 1]) this.addCol(23.5 + k * 0.7, 32 - k * 0.9, 0.9); sol('tent', 35.5, 22.5, 0, -0.2); for (const k of [-1, 0, 1]) this.addCol(35.5 + k, 22.5 + k * 0.2, 0.95);
    sol('anvil', 37.8, 30, 0.45, 0.5); sol('cart', 25, 24.5, 1.2, 0.8); sol('brazier', 38.6, 27.6, 0.35); this.fire(38.6, 1.05, 27.6, 1); this.light(38.6, 1.9, 27.6, 55); sol('brazier', 22.8, 27.5, 0.35); this.fire(22.8, 1.05, 27.5, 1); this.light(22.8, 1.9, 27.5, 50);
    sol('portal', 20.5, 20.5, 0, Math.PI / 4); this.portal = { x: 20.5, z: 20.5 }; this.light(21.2, 1.9, 21.2, 55, 0x4a90ff, 13); for (let i = 0; i < 9; i++) { const x = 36 + (i % 3) * 1.9 + r() * 0.5, z = 38 + Math.floor(i / 3) * 2.3 + r() * 0.5; if (this.free(x, z, 0.4)) sol('grave', x, z, 0.35, 0.6 + r() * 0.3); } sol('statue', 30, 21, 0.65, 0.78); for (const [x, z] of [[30.9, 21.9], [29.2, 22]]) this.put('candles', x, 0, z);
    for (const [t, x, z] of [['barrel', 39, 31.5], ['barrel', 39.5, 30.7], ['barrel', 24.5, 22.5], ['urn', 22, 29.6], ['urn', 21.6, 30.1]]) sol(t, x, z, 0.35); sol('chest', 33.5, 26.6, 0.5, 0.2); const lid = new THREE.Mesh(propGeo('lid'), propMat()); lid.position.set(33.5 - Math.sin(0.2) * 0.3, 0.45, 26.6 - Math.cos(0.2) * 0.3); lid.rotation.y = 0.2; this.group.add(lid); this.stash = { x: 33.5, z: 26.6 };
    for (let i = 0; i < 40; i++) { const a = r() * TAU, d = 4 + r() * 14; this.put('rubble', 30 + Math.cos(a) * d, -0.03, 30 + Math.sin(a) * d, r() * 6, 0.2 + r() * 0.3); }
  }
}
