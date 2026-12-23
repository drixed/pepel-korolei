// Сборщик моделей: детали сливаются в одну геометрию со скелетом (1 draw call на персонажа)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { noise3 } from './util.js';
import { TEX, KIND } from './textures.js';
import { fadeable, E } from './engine.js';

const V = THREE.Vector3, tmp = new V(), col = new THREE.Color();
// детализация растёт с размером детали и зависит от настройки графики
export const det = () => ({ low: 0.5, med: 0.7, high: 0.88 }[E.quality] || 1);
export const ds = (n, lo = 3) => Math.max(Math.min(n, lo), Math.round(n * det()));
const q = (s) => (s >= 7 ? ds(s * 1.4, 6) : s), rs = (r) => (r < 0.02 ? ds(7, 5) : r < 0.045 ? ds(10, 6) : r < 0.09 ? ds(16, 7) : ds(24, 9));
export const geo = {
  sph: (rx, ry = rx, rz = rx, s) => { const n = s ? q(s) : rs(Math.max(rx, ry, rz)); return new THREE.SphereGeometry(1, n, Math.max(5, (n * 0.7) | 0)).scale(rx, ry, rz); },
  dome: (rx, ry, rz, th = Math.PI / 2, s = 24) => new THREE.SphereGeometry(1, s, 10, 0, Math.PI * 2, 0, th).scale(rx, ry, rz),
  box: (w, h, d, b = 0.012) => new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) > 0.025 ? 2 : 1, Math.min(b, w / 2.1, h / 2.1, d / 2.1)),
  // тёсаный камень или доска: сетка с фаской, сколами по рёбрам и неровными гранями
  stn: (w, h, d, b = 0.03, o = {}) => {
    const S = [w, h, d], r = Math.min(b, w / 3, h / 3, d / 3), step = (1 / det()) * (o.step || Math.max(0.09, Math.max(w, h, d) / 16)), P = [], I = [], ax = S.map((L) => { const n = Math.max(1, Math.min(24, Math.round((L - 2 * r) / step))), a = [-L / 2, -L / 2 + r * 0.45]; for (let i = 0; i <= n; i++) a.push(-L / 2 + r + ((L - 2 * r) * i) / n); a.push(L / 2 - r * 0.45, L / 2); return a; });
    const key = new Map(), sd = o.seed ?? w * 13 + h * 7 + d * 3, ch = o.chip ?? 1, id = (x, y, z) => {
      const k = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`; if (key.has(k)) return key.get(k); const p = [x, y, z], c = p.map((v, i) => Math.max(-S[i] / 2 + r, Math.min(S[i] / 2 - r, v))), e = p.map((v, i) => v - c[i]), l = Math.hypot(...e) || 1, m = p.map((v, i) => 1 - Math.min(1, (S[i] / 2 - Math.abs(v)) / (r * 3.2))).sort((a, b) => b - a)[1];
      const n = noise3(x * 5 + sd + 60, y * 5 + 60, z * 5 + 60), n2 = noise3(x * 14 + sd + 60, y * 14 + 60, z * 14 + 60), cut = ch * (Math.max(0, n - 0.52) * 3.2 * r * m + (n2 - 0.5) * r * 0.55 + Math.max(0, n2 - 0.7) * r * 2 * m), R = r - cut;
      key.set(k, P.length / 3); P.push(...c.map((v, i) => v + (e[i] / l) * R)); return P.length / 3 - 1; };
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const s of [-1, 1]) for (let i = 0; i < ax[u].length - 1; i++) for (let j = 0; j < ax[v].length - 1; j++) { const f = (i, j) => { const p = []; p[a] = (s * S[a]) / 2; p[u] = ax[u][i]; p[v] = ax[v][j]; return id(...p); }, A = f(i, j), B = f(i + 1, j), C = f(i, j + 1), D = f(i + 1, j + 1); s > 0 ? I.push(A, B, C, B, D, C) : I.push(A, C, B, B, C, D); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  },
  cyl: (a, b, h, s, open = false) => new THREE.CylinderGeometry(a, b, h, s ? q(s) : rs(Math.max(a, b)), h > 1 ? 6 : 1, open),
  cone: (r, h, s = 7) => new THREE.ConeGeometry(r, h, s < 5 ? s : r > 0.03 ? q(s) : s, r > 0.025 ? 3 : 1),
  tor: (r, t, arc = Math.PI * 2, s = 18, k = 6) => new THREE.TorusGeometry(r, t, t > 0.015 ? 10 : k, r > 0.05 ? q(s) : s, arc),
  lathe: (pts, s = 16) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), q(s)),
  // гранёный клинок вдоль +Z: станции [z, полуширина(y), полутолщина(x)]
  blade: (st) => {
    const p = [], q = (a, b, c) => p.push(...a, ...b, ...c), ring = (s) => [[0, s[1], s[0]], [s[2], 0, s[0]], [0, -(s[3] ?? s[1]), s[0]], [-s[2], 0, s[0]]];
    for (let i = 0; i < st.length - 1; i++) { const a = ring(st[i]), b = ring(st[i + 1]); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; q(a[k], a[n], b[k]); q(a[n], b[n], b[k]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    const pos = g.attributes.position, nor = g.attributes.normal; // нормали наружу
    for (let i = 0; i < pos.count; i += 3) { let s = 0; for (let k = 0; k < 3; k++) s += pos.getX(i + k) * nor.getX(i) + pos.getY(i + k) * nor.getY(i); if (s < 0) for (let k = 0; k < 3; k++) nor.setXYZ(i + k, -nor.getX(i + k), -nor.getY(i + k), -nor.getZ(i + k)); }
    return g;
  },
  // клинок с долом: станции [z, полуширина, полутолщина, глубина дола (1 = ровно)]
  blade8: (st) => {
    const p = [], ring = (s) => [[0, s[1]], [s[2] * 0.8, s[1] * 0.62], [s[2], s[1] * 0.3], [s[2] * s[3], 0], [s[2], -s[1] * 0.3], [s[2] * 0.8, -s[1] * 0.62], [0, -s[1]], [-s[2] * 0.8, -s[1] * 0.62], [-s[2], -s[1] * 0.3], [-s[2] * s[3], 0], [-s[2], s[1] * 0.3], [-s[2] * 0.8, s[1] * 0.62]].map((q) => [q[0], q[1], s[0]]);
    for (let i = 0; i < st.length - 1; i++) { const a = ring(st[i]), b = ring(st[i + 1]); for (let k = 0; k < 12; k++) { const n = (k + 1) % 12; p.push(...a[k], ...a[n], ...b[k], ...a[n], ...b[n], ...b[k]); } }
    for (const [s, f] of [[st[0], 1], [st[st.length - 1], 0]]) { const r = ring(s); for (let k = 0; k < 12; k++) { const n = (k + 1) % 12, c = [0, 0, s[0]]; f ? p.push(...c, ...r[n], ...r[k]) : p.push(...c, ...r[k], ...r[n]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); const N = g.attributes.normal, P = g.attributes.position;
    for (let i = 0; i < P.count; i += 3) { let s = 0; for (let k = 0; k < 3; k++) s += P.getX(i + k) * N.getX(i); if (s < 0) for (let k = 0; k < 3; k++) N.setXYZ(i + k, -N.getX(i + k), -N.getY(i + k), -N.getZ(i + k)); } return g;
  },
  // лезвие топора: полукруг по -Y с заточенной кромкой, выемками у обуха и зазубринами
  axe: (fancy) => {
    const P = [], I = [], nu = 26, nv = 9, at = (u, v, s) => { const a = u * 2 - 1, half = 0.045 + 0.135 * Math.pow(v, 1.5), y = -(0.012 + v * (0.215 - 0.05 * a * a * (fancy ? -0.6 : 1))) + (v > 0.9 ? 0.012 * Math.max(0, noise3(u * 17 + 50, 3, 50) - 0.6) * 2 : 0), th = v > 0.8 ? 0.0095 * (1 - (v - 0.8) / 0.2) : 0.0095 + 0.013 * (1 - v / 0.8); return [s * Math.max(0.0004, th * (1 - 0.25 * a * a)), y, a * half * (1 + (fancy ? 0.12 * Math.max(0, v - 0.7) * 3 * Math.abs(a) : 0))]; };
    for (const s of [1, -1]) { const o = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...at(i / nu, j < 7 ? (j / 7) * 0.8 : 0.8 + (j - 7) * 0.1, s)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = o + j * (nu + 1) + i, B = A + 1, C = A + nu + 1, D = C + 1; s > 0 ? I.push(A, B, C, B, D, C) : I.push(A, C, B, B, C, D); } }
    for (const i of [0, nu]) for (let j = 0; j < nv; j++) { const A = j * (nu + 1) + i, B = A + nu + 1, q = (nv + 1) * (nu + 1); I.push(A, B, A + q, B, B + q, A + q); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals(); const N = f.attributes.normal, X = f.attributes.position; for (let i = 0; i < X.count; i += 3) { const sx = X.getX(i) + X.getX(i + 1) + X.getX(i + 2); if (Math.abs(N.getX(i)) > 0.2 && sx * N.getX(i) < 0) for (let k = 0; k < 3; k++) N.setXYZ(i + k, -N.getX(i + k), -N.getY(i + k), -N.getZ(i + k)); } return f;
  },
  sheet: (w, h, nx, ny, f) => { const g = new THREE.PlaneGeometry(w, h, nx, ny); if (f) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = f(p.getX(i), p.getY(i)); p.setXYZ(i, r[0], r[1], r[2]); } g.computeVertexNormals(); } return g; },
};

// Затенение стыков: модель раскладывается по кубикам, из каждой вершины проверяется, сколько неба закрыто
const DIRS = Array.from({ length: 18 }, (_, i) => { const y = 1 - ((i + 0.5) / 18) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
function occlude(P, N, I, M, ground) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const a = i % 3; if (P[i] < lo[a]) lo[a] = P[i]; if (P[i] > hi[a]) hi[a] = P[i]; }
  const D = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, c = D / 64, n = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / c) + 3), G = new Uint8Array(n[0] * n[1] * n[2]), ix = (v, a) => ((v - lo[a]) / c + 1) | 0, put = (x, y, z) => { G[(ix(z, 2) * n[1] + ix(y, 1)) * n[0] + ix(x, 0)] = 1; };
  for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, d = I[t + 2] * 3, L = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[d], P[a + 1] - P[d + 1], P[a + 2] - P[d + 2]), Math.hypot(P[b] - P[d], P[b + 1] - P[d + 1], P[b + 2] - P[d + 2])), k = Math.min(40, Math.max(1, Math.ceil(L / c / 0.9))); for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const u = i / k, v = j / k, w = 1 - u - v; put(P[a] * w + P[b] * u + P[d] * v, P[a + 1] * w + P[b + 1] * u + P[d + 1] * v, P[a + 2] * w + P[b + 2] * u + P[d + 2] * v); } }
  const st = [2.1, 3.2, 4.8, 7]; for (let i = 0; i < P.length / 3; i++) {
    if ((M[i * 4 + 3] | 0) === 13) { M[i * 4 + 3] += 0.84; continue; } const k = i * 3, nx = N[k], ny = N[k + 1], nz = N[k + 2]; let oc = 0, wt = 0;
    for (const d of DIRS) { const f = d[0] * nx + d[1] * ny + d[2] * nz; if (f < 0.25) continue; wt += f; for (let j = 0; j < 4; j++) { const s = st[j] * c, x = ((P[k] + d[0] * s - lo[0]) / c + 1) | 0, y = P[k + 1] + d[1] * s, Y = ((y - lo[1]) / c + 1) | 0, z = ((P[k + 2] + d[2] * s - lo[2]) / c + 1) | 0; if (ground && y < 0.01) { oc += f * (1 - j * 0.2); break; } if (x < 0 || Y < 0 || z < 0 || x >= n[0] || Y >= n[1] || z >= n[2]) break; if (G[(z * n[1] + Y) * n[0] + x]) { oc += f * (1 - j * 0.2); break; } } }
    M[i * 4 + 3] += 0.02 + 0.93 * Math.max(0, 1 - (wt ? oc / wt : 0) * 1.15);
  }
}

export class Builder {
  constructor() { this.bones = []; this.bi = {}; this.parts = []; this.off = new THREE.Matrix4(); this.stack = []; }
  bone(name, parent, x, y, z) { this.bi[name] = this.bones.length; this.bones.push({ name, parent, x, y, z }); return this; }
  push(p = [0, 0, 0], r = [0, 0, 0], s = 1) { this.stack.push(this.off.clone()); const m = new THREE.Matrix4().compose(new V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V(s, s, s)); this.off.multiply(m); return this; }
  pop() { this.off = this.stack.pop(); return this; }
  // c цвет, m металл, ro шероховатость, e свечение, n смещение шумом, b кость, wf функция весов
  add(g, o) {
    const m = new THREE.Matrix4(); if (o.p || o.r || o.s) m.compose(new V(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), Array.isArray(o.s) ? new V(...o.s) : new V(o.s || 1, o.s || 1, o.s || 1));
    if (o.n) {
      const p = g.attributes.position, nn = g.attributes.normal, f = o.nf || 9;
      for (let i = 0; i < p.count; i++) { tmp.fromBufferAttribute(p, i); const k = (noise3(tmp.x * f + 50, tmp.y * f + 50, tmp.z * f + 50) - 0.5) * 2 * o.n; p.setXYZ(i, tmp.x + nn.getX(i) * k, tmp.y + nn.getY(i) * k, tmp.z + nn.getZ(i) * k); }
      g.computeVertexNormals();
    }
    if (o.d) { const p = g.attributes.position, nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = o.d(x, y, z, nn.getX(i), nn.getY(i), nn.getZ(i)); p.setXYZ(i, x + nn.getX(i) * k, y + nn.getY(i) * k, z + nn.getZ(i) * k); } g.computeVertexNormals(); }
    m.premultiply(this.off); g.applyMatrix4(m); this.parts.push({ g, o }); return this;
  }
  // гладкая трубка по точкам [x,y,z,rx,rz,кость]
  tube(pts, o) {
    const sub = ds(o.sub ?? 4, 2), seg = o.seg ? q(o.seg) : ds(14, 8), R = [];
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[Math.max(0, i - 1)], B = pts[i], C = pts[i + 1], D = pts[Math.min(pts.length - 1, i + 2)];
      for (let s = 0; s < sub || (i === pts.length - 2 && s === sub); s++) { const t = s / sub, q = [0, 1, 2, 3, 4].map((k) => cr(A[k], B[k], C[k], D[k], t)); q[3] = Math.max(0.001, q[3]); q[4] = Math.max(0.001, q[4]); q.b = [B[5] || o.b, C[5] || o.b, t]; R.push(q); }
    }
    const P = [], I = [], W = [], T0 = new V(R[1][0] - R[0][0], R[1][1] - R[0][1], R[1][2] - R[0][2]).normalize(), ref = o.ref ? new V(...o.ref) : Math.abs(T0.z) > 0.8 ? new V(0, 1, 0) : new V(0, 0, 1);
    const t = new V(), u = new V(), v = new V();
    R.forEach((q, i) => {
      const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); u.crossVectors(t, ref).normalize(); v.crossVectors(t, u);
      for (let k = 0; k < seg; k++) { const an = (k / seg) * Math.PI * 2, c = Math.cos(an) * q[3], s = Math.sin(an) * q[4]; P.push(q[0] + u.x * c + v.x * s, q[1] + u.y * c + v.y * s, q[2] + u.z * c + v.z * s); W.push(q.b); }
      if (i) for (let k = 0; k < seg; k++) { const n = (k + 1) % seg, A = (i - 1) * seg + k, B = (i - 1) * seg + n, C = i * seg + k, D = i * seg + n; I.push(A, B, C, B, D, C); }
    });
    const cap = (i, f) => { const q = R[i], c = P.length / 3; P.push(q[0], q[1], q[2]); W.push(q.b); for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; f ? I.push(c, i * seg + n, i * seg + k) : I.push(c, i * seg + k, i * seg + n); } };
    if (!o.open) { cap(0, true); cap(R.length - 1, false); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    return this.add(g, { ...o, W: o.wf || !this.bones.length ? null : W });
  }
  // шнур по точкам [x,y,z,(r)]: каркас переносится параллельно, поэтому годится для колец и петель
  cord(pts, r, o) {
    const n = pts.length, cl = !!o.closed, seg = ds(o.seg || (r < 0.008 ? 5 : 7), 4), P = [], I = [], t = new V(), u = new V(), w = new V(), at = (i) => pts[cl ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]; let U = null;
    for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i + 1), c = pts[i], R = r * (c[3] ?? 1); t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); if (!U) U = Math.abs(t.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0); u.copy(U).addScaledVector(t, -U.dot(t)).normalize(); U.copy(u); w.crossVectors(t, u); for (let k = 0; k < seg; k++) { const f = (k / seg) * Math.PI * 2, C = Math.cos(f) * R * (o.fl || 1), S = Math.sin(f) * R; P.push(c[0] + u.x * C + w.x * S, c[1] + u.y * C + w.y * S, c[2] + u.z * C + w.z * S); } }
    for (let i = 0; i < (cl ? n : n - 1); i++) for (let k = 0; k < seg; k++) { const j = ((i + 1) % n) * seg, m = (k + 1) % seg, A = i * seg + k, B = i * seg + m; I.push(A, j + k, B, B, j + k, j + m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, o);
  }
  // гнутый лист брони вокруг вертикальной оси: точки [x,y,z,rx,rz], углы от a0 до a1 (0 = вперёд, π/2 = +X)
  shell(pts, a0, a1, o) {
    const full = a1 - a0 > 6.28, nu = ds(o.nu || Math.max(6, Math.round((a1 - a0) * 5)), 6), sub = ds(o.sub ?? 4, 2), R = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < sub || (i === pts.length - 2 && s === sub); s++) { const A = pts[Math.max(0, i - 1)], B = pts[i], C = pts[i + 1], D = pts[Math.min(pts.length - 1, i + 2)]; R.push([0, 1, 2, 3, 4].map((k) => cr(A[k], B[k], C[k], D[k], s / sub))); }
    const P = [], I = [], nv = R.length, at = (j, i) => { const u = i / nu, t = j / (nv - 1), a = a0 + (a1 - a0) * u, w = R[j], k = o.pf ? o.pf(t, a, u) : 0, e = o.edge ? o.edge(u) : 0; return [w[0] + Math.sin(a) * (w[3] + k), w[1] + e * (o.ew ? o.ew(t) : t), w[2] + Math.cos(a) * (w[4] + k)]; };
    for (let j = 0; j < nv; j++) for (let i = 0; i <= nu; i++) P.push(...at(j, i)); for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu; i++) { const A = j * (nu + 1) + i, B = A + 1, C = A + nu + 1, D = C + 1; I.push(A, B, C, B, D, C); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    if (full) { const N = g.attributes.normal; for (let j = 0; j < nv; j++) { const A = j * (nu + 1), B = A + nu; tmp.set(N.getX(A) + N.getX(B), N.getY(A) + N.getY(B), N.getZ(A) + N.getZ(B)).normalize(); N.setXYZ(A, tmp.x, tmp.y, tmp.z); N.setXYZ(B, tmp.x, tmp.y, tmp.z); } }
    this.add(g, o); const rim = o.rim, rr = o.rr || 0.006; if (rim) { const E = { b: o.b, wf: o.wf, ...rim }, S = o.sides || (full ? 'tb' : 'tblr'), row = (j) => Array.from({ length: full ? nu : nu + 1 }, (_, i) => at(j, i)), cl = (i) => Array.from({ length: nv }, (_, j) => at(j, i)); if (S === 'tblr') this.cord([...row(0), ...cl(nu).slice(1), ...row(nv - 1).reverse().slice(1), ...cl(0).reverse().slice(1, -1)], rr, { ...E, closed: true }); else { if (S.includes('t')) this.cord(row(0), rr, { ...E, closed: full }); if (S.includes('b')) this.cord(row(nv - 1), rr, { ...E, closed: full }); } }
    if (o.riv) for (const [t, u] of o.riv) { const p = at(Math.round(t * (nv - 1)), Math.round(u * nu)); this.add(geo.sph(0.0075, 0.0075, 0.0075, 5), { ...(o.rm || rim || o), b: o.b, wf: o.wf, d: null, p, c2: undefined }); } return this;
  }
  build() {
    let nv = 0, ni = 0; for (const { g } of this.parts) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), M = new Float32Array(nv * 4), I = new Uint32Array(ni);
    const sk = this.bones.length > 0, SI = sk && new Uint16Array(nv * 4), SW = sk && new Float32Array(nv * 4); let vo = 0, io = 0;
    for (const { g, o } of this.parts) {
      const p = g.attributes.position, n = g.attributes.normal, c = p.count; P.set(p.array.subarray(0, c * 3), vo * 3); N.set(n.array.subarray(0, c * 3), vo * 3);
      if (g.index) for (let i = 0; i < g.index.count; i++) I[io++] = g.index.getX(i) + vo; else for (let i = 0; i < c; i++) I[io++] = i + vo;
      const c2 = o.c2 !== undefined ? new THREE.Color(o.c2) : null, base = new THREE.Color(o.c ?? 0x888888), gr = (o.g ?? 0.45) * 0.7, kind = o.k !== undefined ? KIND[o.k] : o.e ? 0 : (o.m ?? 0) > 0.3 ? 1 : (o.ro ?? 0.8) >= 0.8 ? 3 : 5;
      for (let i = 0; i < c; i++) {
        const k = vo + i, x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2];
        const nz = noise3(x * 11 + 40, y * 11 + 40, z * 11 + 40), nz2 = noise3(x * 34 + 40, y * 34 + 40, z * 34 + 40); col.copy(base); if (c2) col.lerp(c2, g.cv ? g.cv[i] : o.cf ? o.cf(x, y, z) : nz);
        if (g.rgb) { col.setRGB(g.rgb[i * 3], g.rgb[i * 3 + 1], g.rgb[i * 3 + 2]); }
        const d = o.e ? 1 : 1 - gr * (0.6 * nz + 0.4 * nz2); C[k * 3] = col.r * d; C[k * 3 + 1] = col.g * d; C[k * 3 + 2] = col.b * d;
        M[k * 4] = o.m ?? 0; M[k * 4 + 1] = Math.min(1, (o.ro ?? 0.8) + (o.m ? nz * 0.18 : 0)); M[k * 4 + 2] = o.e ?? 0; M[k * 4 + 3] = kind;
        if (sk) {
          let w; if (o.wf) w = o.wf(x, y, z); else if (o.W) { const q = o.W[i]; w = [[q[0], 1 - q[2]], [q[1], q[2]]]; } else w = [[o.b, 1]];
          for (let j = 0; j < w.length && j < 4; j++) { const b = this.bi[w[j][0]]; if (b === undefined) throw new Error('нет кости ' + w[j][0]); SI[k * 4 + j] = b; SW[k * 4 + j] = w[j][1]; }
        }
      }
      vo += c;
    }
    occlude(P, N, I, M, this.ground);
    const G = new THREE.BufferGeometry(), at = (n, a, s) => G.setAttribute(n, new THREE.BufferAttribute(a, s));
    at('position', P, 3); at('normal', N, 3); at('color', C, 3); at('aMat', M, 4); if (sk) { at('skinIndex', SI, 4); at('skinWeight', SW, 4); }
    G.setIndex(new THREE.BufferAttribute(I, 1)); G.computeBoundingSphere(); this.parts = [];
    return sk ? { geo: G, bones: this.bones } : G;
  }
}

// Материал персонажей и предметов: металл/шероховатость/свечение/вид материала берутся из вершин,
// мелкий рельеф накладывается с трёх сторон по положению точки в модели
export function charMat({ fade = false, rim = 0x000000 } = {}) {
  const u = { uFlash: { value: 0 }, uTintC: { value: new THREE.Vector4(1, 1, 1, 0) }, uDis: { value: 0 }, uRim: { value: new THREE.Color(rim) }, uDet: { value: TEX.det }, uFill: { value: fade ? 0.05 : 0.2 } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1 });
  const patch = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec4 vMat; varying vec3 vOP,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=aMat; vOP=position; vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vMat; varying vec3 vOP,vON; uniform float uFlash,uDis,uFill; uniform vec4 uTintC; uniform vec3 uRim; uniform mediump sampler2DArray uDet;
      const float DS[15]=float[15](1.,1.7,4.2,9.,2.6,4.6,1.5,.85,5.,3.4,5.2,1.5,22.,9.,1.); const float DB[15]=float[15](0.,.026,.011,.0055,.017,.0085,.028,.070,.013,.015,.012,.028,.0012,.0,.0);
      float gSkin=0.;
      vec4 dT; vec3 dG; float dK,dAO,dEd,dN;
      float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void readD(){ dK=floor(vMat.w+.004); dAO=clamp(fract(vMat.w+.004)/.95,0.,1.); int k=int(dK); float sc=DS[k],L=dK>12.5?8.:dK>11.5?11.:dK>10.5?6.:dK; bool wx=dK>10.5&&dK<11.5; vec3 w=pow(abs(normalize(vON)),vec3(5.)); w/=w.x+w.y+w.z; vec3 p=vOP*sc;
        vec4 a,b,c; if(wx){ a=texture(uDet,vec3(p.zy,L)); b=texture(uDet,vec3(p.zx,L)); c=texture(uDet,vec3(p.yx,L)); } else { a=texture(uDet,vec3(p.zy,L)); b=texture(uDet,vec3(p.xz,L)); c=texture(uDet,vec3(p.xy,L)); }
        dT=a*w.x+b*w.y+c*w.z; vec2 A=(a.xy*2.-1.)*w.x,B=(b.xy*2.-1.)*w.y,C=(c.xy*2.-1.)*w.z; if(wx){ dG=vec3(B.y+C.y,A.y+C.x,A.x+B.x); } else dG=vec3(B.x+C.x,A.y+C.y,A.x+B.y); dG*=60.*sc*DB[k]*.5;
        vec3 fn=fwidth(normalize(vON)),fp=fwidth(vOP); dEd=smoothstep(12.,46.,length(fn)/max(length(fp),1e-5)); dN=nn(vOP*7.); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      readD(); float dn=0.; if(uDis>0.){ dn=nn(vOP*14.)*.7+nn(vOP*40.)*.3; if(dn<uDis) discard; }
      float mR=vMat.y,mM=vMat.x; { float lit=step(vMat.z,.3); vec3 c=diffuseColor.rgb*mix(1.,dT.b*2.,lit*step(.5,dK)); float n2=nn(vOP*19.+7.); mR+=(dT.a-.5)*.9*step(.5,dK)*step(dK,13.5); gSkin=step(11.5,dK)*step(dK,12.5); if(dK>12.5) c=diffuseColor.rgb;
        if(dK>.5&&dK<1.5){ float ru=smoothstep(.36,.80,vMat.y)*smoothstep(.44,.80,dN*.55+n2*.25+(1.-dAO)*.35+(.5-dT.b)*.8); c=mix(c,vec3(.17,.075,.032)*(.45+1.1*n2)*(dT.b+.4),ru*.8); mM*=1.-ru*.72; mR=mix(mR,.88,ru); float wr=dEd*smoothstep(.25,.6,n2+dAO*.3); c=mix(c,c*1.9+.05,wr*.6); mR-=wr*.12; }
        else if(dK>1.5&&dK<2.5){ c*=.72+.6*dN; float wr=dEd*smoothstep(.3,.7,n2); c=mix(c,c*1.8+vec3(.03,.018,.008),wr*.6); }
        else if(dK>2.5&&dK<3.5){ c*=.70+.62*dN; c=mix(c,c*vec3(.55,.48,.40),smoothstep(.55,.8,n2*.5+dN*.5)*.6); }
        else if(dK>3.5&&dK<4.5){ c=mix(c,c*vec3(.52,.40,.25),clamp((1.-dAO)*1.1+smoothstep(.5,.85,dN)*.45,0.,1.)); c*=1.+dEd*.18; }
        else if(dK>4.5&&dK<5.5){ c=mix(c,c*vec3(1.18,.78,.70),smoothstep(.45,.8,dN)*.5); c*=.82+.36*n2; }
        else if((dK>5.5&&dK<6.5)||(dK>10.5&&dK<11.5)){ c*=.70+.6*dN; float wr=dEd*smoothstep(.35,.7,n2); c=mix(c,c*1.7+.03,wr*.55); }
        else if(dK>6.5&&dK<7.5){ c*=.72+.56*dN; c=mix(c,c*vec3(.45,.40,.35),clamp((1.-dAO)*.9,0.,1.)*.7); c*=1.+dEd*smoothstep(.3,.7,n2)*.7; }
        diffuseColor.rgb=mix(diffuseColor.rgb,c*mix(.36,1.,dAO)*1.12,lit); }
      diffuseColor.rgb=mix(diffuseColor.rgb,uTintC.rgb*(.35+dot(diffuseColor.rgb,vec3(.6))),uTintC.a);`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(/(void RE_Direct_Physical[\s\S]*?vec3 irradiance = dotNL \* directLight\.color;)([\s\S]*?)(reflectedLight\.directDiffuse \+= )irradiance/, (_, a, m, d) => `${a}\n vec3 irrD=irradiance; if(gSkin>.5){ float sd=dot(geometryNormal,directLight.direction); vec3 wr=vec3(.34,.17,.12); irrD=pow(saturate((sd+wr)/(1.+wr)),vec3(1.25,1.12,1.06))*directLight.color; }${m}${d}irrD`))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(mR,.08,1.),.12,uTintC.a*.6);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(mM,0.,1.);')
      .replace('#include <normal_fragment_maps>', `{ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec2 dh=vec2(dot(dG,dFdx(vOP)),dot(dG,dFdy(vOP))); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); vec3 nw=abs(dt)*normal-gr; if(dot(nw,nw)>1e-20) normal=normalize(nw); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=dAO; reflectedLight.indirectSpecular*=mix(.15,1.,dAO)*(1.+vMat.x*1.6);')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=vColor.rgb*vMat.z;
      { float nv=saturate(dot(normalize(vViewPosition),normal)),fr=pow(1.-nv,3.); totalEmissiveRadiance+=diffuseColor.rgb*step(vMat.z,.3)*uFill*(.35+.65*nv)*dAO*vec3(1.,.93,.86); totalEmissiveRadiance+=uRim*fr*(.3+.7*dAO)*step(dK,12.5)+vec3(1.,.75,.6)*uFlash*(.12+fr*.7); if(uDis>0.) totalEmissiveRadiance+=vec3(3.,.8,.15)*smoothstep(uDis+.09,uDis,dn); }`);
  };
  patch.key = 'char'; m.u = u;
  if (fade) fadeable(m, patch); else { m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'char'; }
  return m;
}

export function instantiate(proto, opt) {
  const list = [], by = {};
  for (const b of proto.bones) { const B = new THREE.Bone(); B.name = b.name; const p = b.parent && proto.bones.find((q) => q.name === b.parent); B.position.set(b.x - (p ? p.x : 0), b.y - (p ? p.y : 0), b.z - (p ? p.z : 0)); B.rest = B.position.clone(); if (p) by[p.name].add(B); list.push(B); by[b.name] = B; }
  const mat = charMat(opt), mesh = new THREE.SkinnedMesh(proto.geo, mat), roots = list.filter((b) => !b.parent); roots.forEach((b) => mesh.add(b)); mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const root = new THREE.Group(); root.add(mesh); return { root, mesh, bones: by, mat, u: mat.u };
}
