// Живой человек: голова по анатомическим размерам, глаза с радужкой и веками, кисти, волосы тонкими прядями.
// Внутри модуля все размеры в миллиметрах, начало координат в центре головы, +Z вперёд
import * as THREE from 'three';
import { det, ds } from './builder.js';
import { rng, lerp, TAU, sstep, noise3 } from './util.js';

const { sin, cos, abs, max, min, exp, PI, hypot, sqrt } = Math, sg = Math.sign, C3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const g1 = (v, r) => exp(-(v * v) / (r * r)), g2 = (x, rx, y, ry) => exp(-(x * x) / (rx * rx) - (y * y) / (ry * ry));
const nz = (x, y, z, f, s = 0) => noise3(x * f + 70 + s, y * f + 70, z * f + 70) - 0.5, mix3 = (a, b, t) => { for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * t; };
const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
const curve = (T) => (y) => { let i = 0; while (i < T.length - 2 && y < T[i + 1][0]) i++; const A = T[max(0, i - 1)], B = T[i], C = T[i + 1], D = T[min(T.length - 1, i + 2)], h = C[0] - B[0], t = max(0, min(1, (y - B[0]) / h)), t2 = t * t, t3 = t2 * t; return B.slice(1).map((b, k) => { k++; const m0 = D === B || A === B ? (C[k] - b) / h : (C[k] - A[k]) / (C[0] - A[0]), m1 = D === C ? (C[k] - b) / h : (D[k] - b) / (D[0] - B[0]); return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * C[k] + (t3 - t2) * h * m1; }); };
const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return hypot(x - ax - dx * t, y - ay - dy * t); };

// сечения головы: высота, полуширина, вперёд, назад
const SEC = curve([[122, 2, 2, 2], [120, 24, 26, 34], [114, 41, 44, 56], [102, 55, 60, 75], [84, 67, 75, 89], [62, 74, 86, 98], [38, 76, 91, 101], [12, 74, 87, 99], [-12, 71, 86, 93], [-36, 66, 86, 80], [-58, 61, 84, 64], [-78, 54, 80, 44], [-94, 43, 76, 22], [-104, 30, 70, 2], [-111, 15, 58, -18], [-113, 1, 44, -36]]);
const NOSE = curve([[26, 0, 6], [14, 3.2, 6.2], [5, 7, 7], [-5, 12, 8.2], [-14, 17.2, 9.6], [-21, 20.4, 11], [-26, 19.5, 11.6], [-30, 13, 11], [-33.5, 4.5, 11], [-37, 0, 11]]);
const EY = { x: 31.5, y: 9.5, z: 63.5, r: 12 };
const lidU = (t) => 4.1 * (1 - Math.pow(abs(t + 0.12 * (1 - t * t)), 2.3)) + t * 0.9, lidD = (t) => -4.7 * (1 - Math.pow(abs(t - 0.1 * (1 - t * t)), 2.2)) + t * 0.9, LW = 14.8;
const mouthY = (x) => -49.6 + 0.0016 * x * x - 0.9 * g1(x, 5) + 0.7 * g1(abs(x) - 8, 6);

function warp(n, w) { const N = 800, c = [0]; for (let i = 0; i < N; i++) c.push(c[i] + w((i + 0.5) / N)); const o = []; for (let i = 0, j = 0; i <= n; i++) { const t = (c[N] * i) / n; while (j < N - 1 && c[j + 1] < t) j++; o.push((j + (t - c[j]) / (c[j + 1] - c[j])) / N); } return o; }

const cache = {};
// F: { age 0..1, gaunt, tone, stubble 0..1, hair цвет, jaw }
export function headGeo(F) {
  const key = JSON.stringify(F) + det(); if (cache[key]) return cache[key];
  const nu = ds(230, 60), nv = ds(210, 56), U = warp(nu, (t) => { const a = abs(t - 0.5) * TAU; return 0.35 + 1.5 * exp(-Math.pow(a / 0.85, 4)) + 1.1 * g1(a - 0.42, 0.26); }), Vy = warp(nv, (t) => { const y = 122 - t * 235; return 0.55 + 1.5 * g1(y - 9, 13) + 0.9 * g1(y + 28, 12) + 1.0 * g1(y + 50, 12) + (y > 105 ? 1.4 : 0) + (y < -98 ? 0.8 : 0); });
  const P = new Float32Array((nu + 1) * (nv + 1) * 3), Cc = new Float32Array(P.length), I = [], age = F.age ?? 0.4, ga = F.gaunt ?? 0.35, jw = F.jaw ?? 1, fe = F.fem ? 1 : 0;
  const T = C3(F.tone ?? 0xc08c6e), RED = C3(0xb0563f), LIP = C3(fe ? 0xa03c40 : 0x99524a), DK = C3(0x5e3226), YEL = C3(0xc79a72), BLU = C3(0x7f6260), ST = C3(F.hair ?? 0x2c1d14), c = [0, 0, 0];
  const mask = new Float32Array((nu + 1) * (nv + 1) * 3); // брови, борода, волосы
  for (let j = 0, i = 0; j <= nv; j++) {
    const y0 = 122 - Vy[j] * 235, [W, f, bk] = SEC(y0);
    for (let k = 0; k <= nu; k++, i++) {
      const a = (U[k] - 0.5) * TAU, S = sin(a), K = cos(a), e = K > 0 ? 0.88 : 0.95; let x = W * sg(S) * Math.pow(abs(S), e), y = y0, z = K > 0 ? f * Math.pow(K, e) : -bk * Math.pow(-K, e); if (abs(K) < 1e-6) z = 0;
      const as = x * (1 + 0.012 * sg(x) * 0), ax = abs(as), fr = sstep(0.05, 0.45, K); let dz = 0, rd = 0;
      // крупные формы: скулы, впадины щёк, виски, угол челюсти
      rd += 4.4 * g2(ax - 53, 16, y + 5, 10) - (3 + 6.5 * ga) * g2(ax - 53, 15, y + 37, 17) * sstep(-0.3, 0.2, K) - 3.2 * g2(ax - 70, 14, y - 36, 17) * sstep(-0.35, 0.1, K) + 3.4 * jw * g2(ax - 57, 11, y + 66, 13) * sstep(-0.5, 0.0, K) + 1.6 * jw * g1(y + 88, 9) * sstep(20, 34, ax) * fr;
      rd += (1.4 - fe) * nz(x, y, z, 0.021, 9) + 0.5 * nz(x, y, z, 0.06, 3); rd -= 15 * sstep(0.2, -0.2, K) * sstep(-42, -66, y); x += S * rd; z += K * rd;
      // лоб, брови, глазницы
      dz += 2.2 * g2(ax - 27, 17, y - 66, 15) + (4.6 + age) * (1 - 0.65 * fe) * g2(ax - 25, 17, y - 28 - 0.05 * ax, 6.5) + 2.2 * g2(as, 9, y - 25, 9) - 9.4 * g2(ax - 29.5, 15.5, y - 10, 11) - 2.6 * g2(ax - 17, 6, y - 12, 9);
      // нос: спинка, кончик, крылья, ноздри
      const [nh, nw] = NOSE(y), nb = nh * exp(-Math.pow(ax / nw, 2.6)), al = g2(ax - 13.2, 4.6, y + 25.5, 6), nos = g2(ax - 6.6, 3.4, y + 31, 2.3);
      dz += nb * (1 - 0.14 * fe) + 1.3 * g2(as, 7, y + 21, 6) + 1.1 * g2(as - 0.4, 7, y + 2, 8) + (7.2 - 2.4 * fe) * al - 1.5 * g1(hypot(ax - 13, y + 24) - 8.6, 1.5) * sstep(12, 17, ax + (y + 24) * 0.25) * sstep(-37, -30, y) * sstep(-10, -17, y) - 7 * nos;
      // губы и подбородок
      const my = mouthY(as), mw = exp(-Math.pow(ax / 25.5, 5)), bow = 1.2 * g1(ax - 5, 3.2) - 0.9 * g1(as, 2.4), up = g2(as, 19, 0, 1) * exp(-Math.pow((y - my - 3.4) / (3.3 + bow * 0.5), 2)), lo = g2(as, 16.5, 0, 1) * g1(y - my + 5, 4), ln = mw * g1(y - my, 1.05);
      dz += 4.2 * g2(as, 27, y + 48, 19) * fr + (2.6 + 1.1 * fe) * up + (4.1 + 1.0 * fe) * lo - 5.4 * ln - 1.8 * g2(ax - 27, 4, y + 50, 4.5) - 1.0 * g2(as, 2.6, y + 40, 6) + 0.8 * g2(ax - 4.6, 1.9, y + 40, 6) - 3.6 * g2(as, 17, y + 64, 4.6) + 6.6 * jw * g2(as, 18, y + 84, 11.5) - 0.7 * g2(as, 2.2, y + 86, 6);
      // складки: носогубная, под глазом, лоб, гусиные лапки
      const nl = seg(ax, y, 17.5, -24, 31, -53), tr = seg(ax, y, 17, 2, 33, -8), fo = (0.2 + 0.8 * age) * sstep(46, 20, ax) * (g1(y - 52 - 2.5 * cos(as * 0.09), 1.1) + 0.8 * g1(y - 63 - 2 * cos(as * 0.07 + 1), 1.1) + 0.6 * g1(y - 43 - 3 * cos(as * 0.1), 1)), gl = g2(ax - 5.5 - (y - 28) * 0.06, 0.9, y - 28, 7) * age, cf = age * sstep(47, 50, ax) * sstep(62, 54, ax) * (g1(y - 12 - (ax - 48) * 0.35, 0.8) + g1(y - 7, 0.8) + g1(y - 2 + (ax - 48) * 0.4, 0.8));
      dz += (1 - 0.65 * fe) * (-(0.7 + 1.1 * age) * g1(nl, 2.0)) + (1 - 0.5 * fe) * (0.9 + age) * g1(seg(ax, y, 24, -22, 37, -48), 6) - (0.6 + 0.7 * age) * g1(tr, 2.4) - 0.55 * fo - 0.6 * gl - 0.5 * cf; z += dz * fr;
      // шрам через левую бровь и щёку
      const sc = F.scar ? g1(seg(x, y, 38, 42, 44, -16) + 0.7 * nz(x, y, 0, 0.2), 0.9) * (abs(y - 9.5) > 8 ? 1 : 0) : 0; z -= 0.6 * sc * fr;
      // веки ложатся на глазное яблоко, внутри разреза поверхность уходит за глаз
      const dx = (ax - EY.x), dy = y - EY.y, r2 = dx * dx + dy * dy, t = dx / LW; let lid = 0, op = -9;
      if (r2 < 380 && K > 0) { const R = 13.3, zl = r2 < R * R - 4 ? EY.z + sqrt(R * R - r2) : EY.z + 2 - (sqrt(r2) - sqrt(R * R - 4)) * 6.5; const z1 = smax(z, zl, 2.6); lid = sstep(-1, 2.5, zl - z); z = z1; z -= 1.5 * g1(dy - lidU(t * 0.86) - 3.6, 1.15) * sstep(1.15, 0.75, abs(t)) + 0.8 * g1(dy - lidD(t * 0.9) + 4.6, 1.2) * sstep(1.1, 0.7, abs(t)); if (abs(t) < 1) { op = min(lidU(t) - dy, dy - lidD(t)); if (op > 0) z = lerp(z, min(z, EY.z + 4), sstep(0, 0.7, op)); } }
      P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
      // цвет кожи по зонам
      const n1 = nz(x, y, z, 0.05, 20), n2 = nz(x, y, z, 0.16, 40), n3 = nz(x, y, z, 0.5, 60); c[0] = T[0]; c[1] = T[1]; c[2] = T[2];
      mix3(c, YEL, 0.22 * sstep(30, 60, y) * fr); mix3(c, RED, min(0.6, fr * (0.42 * g2(as, 13, y + 21, 10) + 0.3 * g2(ax - 40, 19, y + 14, 15) + 0.16 * g2(as, 20, y + 84, 12) + 0.2 * al + 0.05) * (0.7 + n1 * 1.4) + 0.14 * max(0, n2 + 0.1)));
      mix3(c, BLU, 0.42 * fr * g2(ax - 29, 13, y + 1, 6) + 0.22 * lid * fr); mix3(c, RED, 0.25 * lid * fr);
      const bd = beardMask(as, y, z, K), bw = browMask(ax, y), hr = hairMask(x, y, z); mix3(c, ST, (F.stubble ?? 0.5) * 0.72 * bd * (0.8 + n3 * 0.9)); mix3(c, ST, (0.36 - 0.2 * fe) * bw * fr); mix3(c, ST, (F.bald ? 0.3 : 0.9) * hr);
      const lp = fr * mw * sstep(0.25, 0.75, max(up * 1.15, lo * 1.1)) * sstep(my + 8.5 + bow, my + 5.6 + bow, y); mix3(c, LIP, 0.72 * lp); const crease = min(0.85, 0.85 * ln + 0.9 * nos * fr + (0.24 - 0.17 * fe) * g1(nl, 1.5) * fr + 0.28 * fo + 0.3 * gl + 0.22 * cf + 0.35 * fr * g1(dy - lidU(t * 0.86) - 3.6, 0.9) * sstep(1.1, 0.7, abs(t)) + 0.2 * fr * g1(hypot(ax - 13, y + 24) - 8.6, 1.6) * sstep(13, 17, ax) * sstep(-35, -30, y) * sstep(-10, -17, y)); mix3(c, DK, crease); if (nos * fr > 0.5) mix3(c, [0.02, 0.008, 0.006], sstep(0.5, 0.85, nos)); if (sc) mix3(c, C3(0xd0a088), sc * 0.6);
      const sp = sstep(0.27, 0.36, nz(x, y, z, 0.33, 80)); mix3(c, DK, 0.22 * sp * fr); const m = 1 + n1 * 0.16 + n3 * 0.1; for (let q = 0; q < 3; q++) Cc[i * 3 + q] = c[q] * m * (op > -0.2 ? 0.55 : 1);
      mask[i * 3] = op > -1.5 ? 0 : (fe ? sstep(0.45, 1, bw) : bw) * fr; mask[i * 3 + 1] = bd * (1 - lp); mask[i * 3 + 2] = hr;
    }
  }
  for (let j = 0; j < nv; j++) for (let k = 0; k < nu; k++) { const A = j * (nu + 1) + k, B = A + 1, C = A + nu + 1, D = C + 1; I.push(A, C, B, B, C, D); }
  const g = mk(P, I, Cc); const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const A = j * (nu + 1), B = A + nu, n = [0, 1, 2].map((q) => N.array[A * 3 + q] + N.array[B * 3 + q]), l = hypot(...n) || 1; for (let q = 0; q < 3; q++) N.array[A * 3 + q] = N.array[B * 3 + q] = n[q] / l; }
  // выборка точек кожи под волосы: вероятность пропорциональна площади
  const area = new Float32Array(mask.length / 3); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map((q) => P[b + q] - P[a + q]), v = [0, 1, 2].map((q) => P[c + q] - P[a + q]), s = hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 6; for (const q of [a, b, c]) area[q / 3] += s; }
  const pick = (m) => { const cum = new Float32Array(area.length); let s = 0; for (let i = 0; i < area.length; i++) cum[i] = s += area[i] * mask[i * 3 + m]; return (r) => { const t = r() * s; let lo = 0, hi = cum.length - 1; while (lo < hi) { const q = (lo + hi) >> 1; if (cum[q] < t) lo = q + 1; else hi = q; } const R1 = nu + 1, a = min(lo, area.length - R1 - 2), u = r(), v = r(), at = (q) => lerp(lerp(P[a * 3 + q], P[a * 3 + 3 + q], u), lerp(P[(a + R1) * 3 + q], P[(a + R1) * 3 + 3 + q], u), v), z = [0, 1, 2].map(at); if (abs(z[0] - P[lo * 3]) > 8) { z[0] = P[lo * 3]; z[1] = P[lo * 3 + 1]; z[2] = P[lo * 3 + 2]; } return { p: z, n: [N.array[lo * 3], N.array[lo * 3 + 1], N.array[lo * 3 + 2]], w: mask[lo * 3 + m] }; }; };
  return (cache[key] = { g, pick });
}
function mk(P, I, C, N) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else g.computeVertexNormals(); g.rgb = C; return g; }
const dup = (g) => { const o = g.clone(); o.rgb = g.rgb; return o; };

const browMask = (ax, y) => { const t = (ax - 12) / 38; if (t < 0 || t > 1) return 0; const yc = 25.5 + 6.5 * sin(min(1, t * 1.25) * PI * 0.5) - 6.5 * max(0, t - 0.62) * 2.2, w = 5.2 * (1 - 0.6 * t); return sstep(w, w * 0.15, abs(y - yc)) * sstep(0, 0.12, t) * sstep(1, 0.85, t); };
function beardMask(x, y, z, K) {
  const ax = abs(x); if (K < -0.25 || y > 16) return 0; const line = -34 - 14 * sstep(58, 30, ax) + 40 * sstep(58, 68, ax), jaw = sstep(line + 5, line - 5, y) * sstep(12, 30, ax + max(0, -y - 62) * 1.5), mou = g2(ax - 11, 15, y + 40.5, 5.2) * 2.4 * sstep(0.3, 2.5, ax) * (y > mouthY(x) + 3 ? 1 : 0), gob = sstep(-61, -67, y), sid = sstep(23, 27, ax) * sstep(-42, -50, y); return min(1, max(jaw, min(1, mou), gob, sid)) * sstep(-0.25, 0.0, K) * sstep(14, -16, y);
}
function hairMask(x, y, z) { const a = Math.atan2(abs(x), z), l = a < 0.62 ? 80 - 5 * g1(a - 0.5, 0.16) + 2 * g1(a, 0.18) : a < 1.05 ? lerp(80, 40, sstep(0.62, 1.0, a)) : a < 1.5 ? lerp(40, 14, sstep(1.05, 1.42, a)) : a < 1.95 ? lerp(14, 22, sstep(1.5, 1.7, a)) : lerp(22, -62, sstep(1.9, 2.4, a)); return sstep(l - 2.5, l + 2.5, y + 2.4 * nz(x, y, z, 0.12, 5)); }

/* ── ленты волос: список путей → одна геометрия ── */
function ribbons(L) {
  const P = [], N = [], C = [], I = [];
  for (const { q, w, c, n, tip = 0.15, root = 0.6 } of L) { const o = P.length / 3, m = q.length; for (let i = 0; i < m; i++) { const a = q[max(0, i - 1)], b = q[min(m - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = n[i] || n[0]; let s = [t[1] * v[2] - t[2] * v[1], t[2] * v[0] - t[0] * v[2], t[0] * v[1] - t[1] * v[0]]; const l = hypot(...s) || 1, u = i / (m - 1), k = (w * 0.5 * (u < 0.7 ? 1 : lerp(1, tip, (u - 0.7) / 0.3))) / l, sh = root + (1 - root) * sstep(0, 0.45, u); for (const d of [-1, 1]) { P.push(q[i][0] + s[0] * k * d, q[i][1] + s[1] * k * d, q[i][2] + s[2] * k * d); const e = [v[0] + (s[0] / l) * d * 0.55, v[1] + (s[1] / l) * d * 0.55, v[2] + (s[2] / l) * d * 0.55], el = hypot(...e) || 1; N.push(e[0] / el, e[1] / el, e[2] / el); C.push(c[0] * sh, c[1] * sh, c[2] * sh); } if (i) I.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2, o + i * 2 - 1, o + i * 2 + 1); } }
  return mk(P, I, C, N);
}
const tintOf = (r, base, spread = 0.35) => { const k = 1 - spread / 2 + r() * spread, w = r() < 0.12 ? 1.35 : 1; return base.map((v, i) => v * k * w * (1 + (i === 0 ? 0.1 : 0) * r())); };
// вытолкнуть точку наружу из головы и шеи; pull 1 = ещё и прижать к голове
const domeQ = (p, o) => Math.pow(Math.pow(abs(p[0]) / (76.5 + o), 2.3) + Math.pow(abs(p[1] - 38) / (84.5 + o), 2.3) + Math.pow(abs(p[2] + 4) / ((p[2] > -4 ? 95.5 : 97.5) + o), 2.3), 1 / 2.3);
function outside(p, off, pull) {
  off += 1.2; if (p[1] > 38) { const q = domeQ(p, off), s = q < 1 ? 1 / max(q, 0.05) : pull && q > 1.03 ? 1.03 / q : 1; if (s !== 1) { p[0] *= s; p[1] = 38 + (p[1] - 38) * s; p[2] = -4 + (p[2] + 4) * s; } return; }
  if (p[1] > -112) { const [W, f, b] = SEC(p[1]), w = W + off, d = (p[2] > 0 ? f : max(b, 52)) + off, q = hypot(p[0] / w, p[2] / d), k = sstep(-60, -20, p[1]); let s = 1; if (q < 1 && q > 0.001) s = 1 / q; else if (pull && q > 1.03) s = lerp(1, 1.03 / q, k); p[0] *= s; p[2] *= s; } else { const w = 58 + off, q = hypot(p[0] / w, (p[2] + 6) / w); if (q < 1 && q > 0.001) { p[0] /= q; p[2] = (p[2] + 6) / q - 6; } }
}
const norm = (p) => { const l = hypot(p[0], p[1] * 0.35, p[2]) || 1; return [p[0] / l, (p[1] * 0.35) / l, p[2] / l]; };

function longHair(H, F, r) {
  const L = [], pk = H.pick(2), base = C3(F.hair), D = det(), ng = Math.round(300 * (0.6 + 0.4 * D)), kids = Math.round(22 * D * D), len = F.len || 250;
  for (let g = 0; g < ng; g++) {
    const h = pk(r), p = [...h.p], side = sg(p[0]) || 1, front = sstep(0, 70, p[2]), lay = 2 + r() * 11, v = [h.n[0] * 0.25 + side * front * (0.12 + 0.3 * r()), 0.12 + 0.55 * front, -0.35 - front * 0.75], Q = [], steps = 13, ln = (len * (0.72 + 0.38 * r()) * (1 - 0.18 * front)) / steps, wv = r() * TAU, wa = 0.1 + 0.18 * r();
    for (let i = 0; i <= steps; i++) { Q.push([...p]); const u = i / steps; v[1] -= 0.24 + 0.3 * u; v[2] -= 0.16 * (1 - u) * sstep(-40, 50, p[2]); v[0] += wa * 0.5 * cos(wv + i * 1.1); v[2] += wa * 0.4 * sin(wv * 2 + i * 0.9); const l = hypot(...v), o = [...p]; for (let q = 0; q < 3; q++) p[q] += (v[q] / l) * ln; outside(p, lay * sstep(0, 0.25, u + 0.08), 1); const m = hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) || 1; for (let q = 0; q < 3; q++) { v[q] = (p[q] - o[q]) / m; p[q] = o[q] + v[q] * ln; } outside(p, lay * sstep(0, 0.25, u + 0.08)); }
    const cg = tintOf(r, base, 0.4), sp = 10;
    for (let k = 0; k < kids; k++) { const o = [(r() - 0.5) * sp * 2, (r() - 0.5) * sp, (r() - 0.5) * sp * 2], cut = 0.8 + 0.2 * r(), fz = r() * TAU, fa = r() < 0.12 ? 5 : 1.4, M = 9, q = [], n = []; for (let i = 0; i < M; i++) { const u = (i / (M - 1)) * cut * steps, a = min(steps - 1, u | 0), f = u - a, t = i / (M - 1), kk = 1 - 0.72 * t, w = fa * t; const x = [0, 1, 2].map((d) => lerp(Q[a][d], Q[a + 1][d], f) + o[d] * kk + w * sin(fz + i * 0.8 + d * 2)); if (i) outside(x, 1 + lay * 0.5 * t); q.push(x); const m = norm(x), jt = (r() - 0.5) * 0.25; n.push([m[0] + jt, m[1] + jt, m[2]]); } if (hairMask(q[0][0], q[0][1], q[0][2]) < 0.25) continue; L.push({ q, n, w: 0.85 + r() * 0.8, c: tintOf(r, cg, 0.3) }); }
  }
  for (let i = 0, n = Math.round(4600 * D * D); i < n; i++) { const h = pk(r), p = [...h.p], front = sstep(0, 70, p[2]), side = sg(p[0]), v = [h.n[0] * 0.3 + side * front * (0.1 + 0.3 * r()) + (r() - 0.5) * 0.2, 0.1 + 0.5 * front, -0.4 - front * 0.7], q = [[...p]], M = 7, ln = (55 + 60 * r()) / M, lay = 1 + r() * 5; for (let k = 1; k <= M; k++) { const l = hypot(...v), o = [...p]; v[1] -= 0.16; for (let a = 0; a < 3; a++) p[a] += (v[a] / l) * ln; outside(p, lay * min(1, k / 2.5), 1); const m = hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) || 1; for (let a = 0; a < 3; a++) { v[a] = (p[a] - o[a]) / m; p[a] = o[a] + v[a] * ln; } outside(p, lay * min(1, k / 2.5)); q.push([...p]); } L.push({ q, n: q.map((s) => { const m = norm(s), j = (r() - 0.5) * 0.2; return [m[0] + j, m[1] + j + (s[1] > 60 ? 0.5 : 0), m[2]]; }), w: 0.7 + r() * 0.6, c: tintOf(r, base, 0.5) }); }
  return L;
}
function shortHair(H, F, r) { // стрижка: сверху зачёсана вперёд и вбок, по бокам короче
  const L = [], pk = H.pick(2), base = C3(F.hair), D = det(), n = Math.round(12000 * D * D), M = 5;
  for (let i = 0; i < n; i++) { const h = pk(r), p = [...h.p], top = sstep(15, 80, p[1]), ln = (F.len * (0.4 + 0.75 * top) * (0.7 + 0.5 * r())) / M, w = nz(...p, 0.028, 11) * 3.2, lay = (1.5 + r() * 10) * (0.35 + 0.65 * top), v = [h.n[0] * 0.35 + 0.42 * top + w * 0.5, 0.35 * top - 0.6 * (1 - top), h.n[2] * 0.25 + 0.65 * top - 0.55 * (1 - top) + w * 0.4], q = [[...p]]; for (let k = 1; k <= M; k++) { const l = hypot(...v), o = [...p]; for (let a = 0; a < 3; a++) p[a] += (v[a] / l) * ln; v[1] -= 0.1; outside(p, lay * min(1, k / 2), 1); const m = hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) || 1; for (let a = 0; a < 3; a++) v[a] = (p[a] - o[a]) / m + (a === 0 ? w * 0.08 : 0); q.push([...p]); } L.push({ q, n: q.map((s) => { const m = norm(s), j = (r() - 0.5) * 0.25; return [m[0] + j, m[1] + j + 0.5 * top, m[2]]; }), w: 0.75 + r() * 0.65, c: tintOf(r, base, 0.5) }); }
  return L;
}
function faceHair(H, F, r) {
  const L = [], base = C3(F.hair), D = det();
  if (F.beard) { const pk = H.pick(1), n = Math.round(11000 * D * D), b2 = F.beardC ? C3(F.beardC) : base.map((v, i) => v * [2.3, 1.9, 1.7][i]); for (let i = 0; i < n; i++) { const h = pk(r); if (r() > h.w) continue; const p = h.p, ch = g2(p[0], 26, p[1] + 90, 26), mo = p[1] > -46 && abs(p[0]) < 26 ? 1 : 0, l = F.beard * (mo ? 0.62 : 0.27 + 0.95 * ch) * (0.7 + 0.6 * r()), d = [h.n[0] * 0.5 + (mo ? sg(p[0]) * 0.9 : 0) + (r() - 0.5) * 0.35, h.n[1] * 0.4 - (mo ? 0.75 : 0.9) + (r() - 0.5) * 0.25, h.n[2] * (mo ? 0.42 : 0.55) + (r() - 0.5) * 0.25], q = [[p[0], p[1], p[2]]], y = [...p]; for (let k = 1; k <= 3; k++) { const s = hypot(...d); for (let a = 0; a < 3; a++) y[a] += (d[a] / s) * (l / 3); d[1] -= 0.18; d[0] *= 0.85; d[2] *= 0.8; q.push([...y]); } L.push({ q, n: q.map(() => [h.n[0] + (r() - 0.5) * 0.3, h.n[1], h.n[2] + 0.2]), w: 0.42 + r() * 0.3, root: 0.9, c: tintOf(r, b2, 0.8) }); } }
  const bp = H.pick(0), nb = Math.round(560 * D); for (let i = 0; i < nb; i++) { const h = bp(r), p = h.p, s = sg(p[0]), t = (abs(p[0]) - 12) / 38, l = 6 + 3.5 * r(), up = lerp(1.1, -0.35, sstep(0, 0.55, t)) + (r() - 0.5) * 0.4, q = [0, 0.5, 1].map((u) => [p[0] + s * l * u * lerp(0.45, 1, min(1, t * 3)), p[1] + l * u * up * 0.55 - u * u * 1.2, p[2] + 0.5 + u * 0.7 - u * max(0, abs(p[0]) - 20) * 0.09]); L.push({ q, n: q.map(() => h.n), w: 0.32 + r() * 0.14, root: 1, c: tintOf(r, base.map((v) => v * 1.25), 0.6) }); }
  return L;
}

/* ── глаз: цвета радужки посчитаны по кольцам ── */
function eyeGeo(col, k) {
  const nr = 44, na = 56, P = [], C = [], I = [], IR = C3(col), W = C3(0xbcaea2), PK = C3(0xb06a5c), r0 = rng(5), fib = Array.from({ length: na }, () => 0.65 + r0() * 0.7);
  for (let i = 0; i <= nr; i++) { const th = (i / nr) ** 1.25 * 1.75, rr = EY.r * sin(th), bul = 0.55 * g1(rr, 6) * (th < 1 ? 1 : 0); for (let j = 0; j <= na; j++) { const a = (j / na) * TAU; P.push(rr * cos(a), rr * sin(a), EY.r * cos(th) + bul); let c; if (rr < 2.0) c = [0.004, 0.004, 0.005]; else if (rr < 5.6) { const t = (rr - 2.15) / 3.45, f = fib[j % na] * (0.8 + 0.4 * fib[(j * 7 + i) % na]); c = IR.map((v, q) => v * f * lerp(1.35, 0.75, t) + [0.05, 0.025, 0.0][q] * g1(t - 0.12, 0.2)); mix3(c, [0.008, 0.007, 0.008], sstep(0.78, 1, t) * 0.85 + sstep(0.08, 0, t) * 0.6); } else { c = [...W]; mix3(c, [0.02, 0.018, 0.02], sstep(6.3, 5.6, rr) * 0.75); mix3(c, PK, 0.5 * sstep(8, 12, rr) + 0.35 * sstep(0.62, 0.8, noise3(P.at(-3) * 0.9 + 50, P.at(-2) * 2.6 + 50, 9)) * sstep(7, 11, rr)); } const y = rr * sin(a), sh = 1 - 0.72 * sstep(-0.4, 4.6, y) - 0.2 * sstep(-2.5, -5, y); C.push(...c.map((v) => v * sh)); } }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const A = i * (na + 1) + j, B = A + 1, D = A + na + 1, E = D + 1; I.push(A, D, B, B, D, E); } return mk(P, I, C);
}
/* ── ухо: завиток, противозавиток, раковина, козелок, мочка ── */
function earGeo(k, tone) {
  const nr = ds(26, 10), na = ds(52, 20), P = [], C = [], I = [], T = C3(tone), RED = C3(0xb0563f), DK = C3(0x4a2018);
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const u = i / nr, a = (j / na) * TAU, up = sin(a), fw = cos(a), R = (31 - 4 * max(0, -up) + 1.5 * up) * u, w = (0.56 + 0.06 * up - 0.12 * max(0, -up) * (fw > 0 ? 1.4 : 0.5)), z = fw * R * w - 2 * up * u, y = up * R; const back = sstep(0.75, 0.2, fw), helix = 4.2 * g1(u - 0.9, 0.09) * sstep(-0.55, -0.1, up + (fw < 0 ? 0.25 : -0.2)), anti = 3.0 * g1(hypot((z + 1) / 0.62, y - 1) - 15.5, 3.2) * back, con = -6.5 * g2(z - 3, 7.5, y + 3, 10.5), tra = 4.4 * g2(z - 9, 3, y + 3, 4), lobe = 2.2 * g2(z - 3, 7, y + 23, 7), h = 2 + helix + anti + con + tra + lobe - 2.2 * u * u; const out = h + back * 7.5 * u + 0.0; P.push(k * out, y, z); const c = [...T]; mix3(c, RED, 0.32 + 0.2 * u); mix3(c, DK, min(0.8, 0.75 * sstep(-1, -4.5, con + tra) + 0.4 * g1(u - 0.74, 0.07) * back)); C.push(...c); }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const A = i * (na + 1) + j, B = A + 1, D = A + na + 1, E = D + 1; k > 0 ? I.push(A, B, D, B, E, D) : I.push(A, D, B, B, D, E); }
  // тыльная сторона
  const o = P.length / 3; for (let i = 0; i <= nr; i += nr) for (let j = 0; j <= na; j++) { const s = i ? nr * (na + 1) + j : 0; P.push(i ? P[s * 3] - k * 0.6 : -k * 6, i ? P[s * 3 + 1] : 0, i ? P[s * 3 + 2] : 6); C.push(...T); } for (let j = 0; j < na; j++) { const A = o + j, B = A + 1, D = A + na + 1, E = D + 1; k > 0 ? I.push(A, D, B, B, D, E) : I.push(A, B, D, B, E, D); } return mk(P, I, C);
}

export const FACES = {
  warrior: { age: 0.55, gaunt: 0.4, tone: 0xb58a70, stubble: 0.75, hair: 0x2b1b12, beard: 10, eye: 0x46545c, style: 'long', len: 245, scar: 1, jaw: 1.1 },
  mage: { age: 0.75, gaunt: 0.75, tone: 0xc2957c, stubble: 0.5, hair: 0x6e6a66, beard: 15, eye: 0x3c4a34, style: 'long', len: 215, jaw: 0.85 },
  rogue: { age: 0.2, gaunt: 0.5, tone: 0xc49273, stubble: 0.55, hair: 0x2a1d15, beard: 3.5, eye: 0x432c18, style: 'short', len: 46, jaw: 0.95 },
  hunter: { age: 0.4, gaunt: 0.6, tone: 0xa87a58, stubble: 0.7, hair: 0x4a2c18, beard: 6, eye: 0x4a5a34, style: 'long', len: 190, scar: 1, jaw: 1 },
  necro: { age: 0.85, gaunt: 1, tone: 0xb8a898, stubble: 0.2, hair: 0xc8c4bc, beard: 0, eye: 0x6a8a80, style: 'long', len: 250, jaw: 0.75 },
  trader: { fem: 1, age: 0.12, gaunt: 0.3, tone: 0xc79a80, stubble: 0, hair: 0x3a2214, beard: 0, eye: 0x3f4a3c, style: 'long', len: 230, jaw: 0.45 },
  smith: { age: 0.7, gaunt: 0.15, tone: 0xb07a5c, stubble: 0.8, hair: 0x3a2519, beard: 22, eye: 0x35241a, style: 'short', len: 16, jaw: 1.2 },
  elder: { age: 1, gaunt: 0.85, tone: 0xbd937c, stubble: 0.4, hair: 0xa8a29a, beard: 30, eye: 0x4c5860, style: 'long', len: 235, jaw: 0.8 },
};
const S = 0.001;
// kind: чьё лицо; hair: рисовать ли волосы, beard: рисовать ли бороду
export function humanHead(b, bone, { kind = 'warrior', p = [0, 1.69, 0.004], hair = true, beard = true, ears = true } = {}) {
  const F = FACES[kind] || FACES.warrior, H = headGeo(F), B = { b: bone, g: 0, k: 'human', ro: 0.47 }, r = rng(41), hm = { b: bone, g: 0, k: 'hair', ro: 0.46 };
  b.push(p, [0, 0, 0], S); b.add(dup(H.g), B);
  for (const k of [1, -1]) {
    b.add(eyeGeo(F.eye, k), { b: bone, g: 0, k: 'eye', ro: 0.05, p: [EY.x * k, EY.y, EY.z], r: [0.03, 0.045 * k, 0] });
    // влажный край век, слёзный уголок, ресницы
    const rim = (f, R, d = 0) => Array.from({ length: 19 }, (_, i) => { const t = -1 + (i / 18) * 2, x = t * LW, y = f(t) + d, z = sqrt(max(0, R * R - x * x - y * y)); return [(EY.x + x) * k, EY.y + y, max(EY.z + z, EY.z + 1)]; }).map((q, i) => (abs(-1 + (i / 18) * 2) > 0.92 ? [q[0], q[1], q[2] - 0.2] : q));
    const wet = { b: bone, g: 0.1, k: 'none', c: 0xa2604e, ro: 0.25 }; b.cord(rim(lidU, 12.9), 0.62, { ...wet, c: 0x4a2a22 }); b.cord(rim(lidD, 12.8), 0.6, wet);
    const L = [], bc = C3(0x120c09); for (let i = 0; i < 64; i++) { const t = -0.86 + (i / 63) * 1.8, up = i % 3 !== 0, f = up ? lidU : lidD, x = min(0.97, t) * LW, y = f(min(0.97, t)), z = sqrt(max(0, 13.2 * 13.2 - x * x - y * y)), l = up ? 6.5 + 2 * t : 3.4, q = [0, 0.5, 1].map((u) => [(EY.x + x + u * l * (0.2 + 0.4 * t)) * k, EY.y + y + (up ? -0.8 * sin(u * PI * 0.5) * (1 - u) + 2.2 * u * u : -1.2 * u), EY.z + z + u * l * 0.72]); L.push({ q, n: q.map(() => [0, 0.3, 1]), w: 0.38, c: bc, tip: 0.1 }); } b.add(ribbons(L), { ...hm, ro: 0.6 });
    const ca = new THREE.SphereGeometry(1.5, 8, 6); b.add(ca, { ...wet, c: 0xb0685a, p: [(EY.x - LW + 1.3) * k, EY.y - 1.1, EY.z + 5.2] });
    if (ears) b.add(earGeo(k, F.tone), { ...B, p: [70 * k, 0, -8], r: [0, k * -0.12, 0] });
  }
  const fk = kind + det() + (beard ? 1 : 0); const fh = cache['f' + fk] || (cache['f' + fk] = ribbons(faceHair(H, beard ? F : { ...F, beard: 0 }, r))); b.add(dup(fh), { ...hm, ro: 0.5 });
  if (hair) { const hk = 'h' + kind + det(), hg = cache[hk] || (cache[hk] = ribbons((F.style === 'long' ? longHair : shortHair)(H, F, rng(17)))); b.add(dup(hg), hm); }
  b.pop();
}
export function humanNeck(b, kind) {
  const F = FACES[kind] || FACES.warrior, na = ds(48, 20), nv = ds(26, 10), P = [], C = [], I = [], T = C3(F.tone), RED = C3(0xb0563f), DK = C3(0x6a3a2a), Nn = curve([[1.66, 0.05, 0.05, 0.006], [1.62, 0.053, 0.056, 0.002], [1.57, 0.054, 0.056, -0.006], [1.53, 0.06, 0.058, -0.01], [1.49, 0.085, 0.068, -0.01], [1.45, 0.12, 0.08, -0.008]]);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= na; i++) { const y = 1.66 - (j / nv) * 0.21, a = (i / na) * TAU - PI, [rx, rz, zc] = Nn(y), Sx = sin(a), K = cos(a), x0 = Sx * rx, u = (1.62 - y) / 0.13, scm = 0.0075 * g1(abs(a) - lerp(1.5, 0.28, min(1, max(0, u))), 0.2), ad = 0.006 * g2(a, 0.17, y - 1.572, 0.011), wi = -0.0012 * (g1(y - 1.59 + 0.004 * cos(a * 2), 0.002) + g1(y - 1.555 + 0.005 * cos(a * 2), 0.002)), pit = -0.007 * g2(a, 0.2, y - 1.497, 0.014), R = scm + (K > 0 ? ad + pit : 0) + wi; P.push(x0 + Sx * R, y, zc + K * (rz + R)); const c = [...T], n = nz(P.at(-3), y, P.at(-1), 40); mix3(c, RED, 0.16 + n * 0.2); mix3(c, DK, 0.2 * sstep(0.5, 1, -wi / 0.0012) + 0.12 * sstep(1.6, 1.64, y)); mix3(c, C3(F.hair), 0.3 * F.stubble * sstep(1.565, 1.6, y) * sstep(-0.1, 0.4, K)); C.push(...c); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < na; i++) { const A = j * (na + 1) + i, B = A + 1, D = A + na + 1, E = D + 1; I.push(A, D, B, B, D, E); }
  b.add(mk(P, I, C), { g: 0, k: 'human', ro: 0.5, wf: (x, y) => { const h = sstep(1.57, 1.65, y), c = sstep(1.54, 1.48, y); return [['head', h], ['neck', max(0, 1 - h - c)], ['chest', c]]; } });
}

/* ── кисть: ось рукояти вдоль Z, ладонь смотрит к телу. grip 1 = держит рукоять, 0 = расслаблена ── */
export function humanHand(b, bone, x, y, z, k, { grip = 1, tone = 0xba8566, glove = null } = {}) {
  const base = glove || { k: 'human', c: tone, c2: 0xa5614a, ro: 0.5, g: 0.12 }, B = { ...base, b: bone }, fat = glove ? 1.5 : 0; b.push([x, y, z], [0, 0, 0], S);
  const FL = [[33, 43, 26, 22, 8.6], [12, 47, 30, 23, 8.9], [-9, 43, 28, 22, 8.4], [-29, 34, 21, 20, 7.4]], n = ds(26, 12), rot = (p, a) => [p[0] * cos(a) + p[1] * sin(a), -p[0] * sin(a) + p[1] * cos(a)];
  // пясть
  const g = new THREE.SphereGeometry(1, n * 2, n * 2), q = g.attributes.position, my = grip ? 24 : -2, hh = 50; for (let i = 0; i < q.count; i++) { let X = q.getX(i), Y = q.getY(i), Z = q.getZ(i); const t = (1 - Y) / 2, w = lerp(27, 43, sstep(0, 0.8, t)) * (1 - 0.1 * sstep(0.85, 1, t)), th = lerp(17, 13.5, t), pz = sg(Z) * Math.pow(abs(Z), 0.72), px = sg(X) * Math.pow(abs(X), 0.8), Zz = pz * w; let xx = px * th * k * -1; const out = X * -1 > 0; let e = 0; for (const f of FL) e += out ? 1.8 * g1(Zz - f[0], 3.6) * sstep(0.1, 0.7, t) + 3.2 * g2(Zz - f[0], 7, t - 0.93, 0.07) - 1.0 * g2(Zz - f[0] - 10, 4, t - 0.95, 0.12) : 0; if (!out) e += 6 * g2(Zz - 20, 13, t - 0.4, 0.28) + 4 * g2(Zz + 24, 12, t - 0.4, 0.3); xx += k * (out ? e : -e); q.setXYZ(i, xx + k * (grip ? 21 : 6), my + hh * Math.sign(Y) * Math.pow(abs(Y), 0.85), Zz + 2); } if (k > 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } g.computeVertexNormals(); b.add(g, B);
  const fing = (O, dir, L, R, curl, axis, nail) => { // O начало, curl углы трёх суставов
    let p = [...O], a = dir; const d0 = axis(a + curl[0] * 0.4), pt = [[p[0] - d0[0] * 22, p[1] - d0[1] * 22, p[2] - d0[2] * 22, R * 0.5, R * 0.6], [p[0] - d0[0] * 8, p[1] - d0[1] * 8, p[2] - d0[2] * 8, R * 0.92 + fat, R * 0.95 + fat], [...p, R * 1.04 + fat, R * 1.04 + fat]]; for (let s = 0; s < 3; s++) { a += curl[s]; const d = axis(a), l = L[s], r0 = R * [1, 0.93, 0.86][s] + fat, r1 = R * [0.95, 0.88, 0.62][s] + fat; pt.push([p[0] + d[0] * l * 0.45, p[1] + d[1] * l * 0.45, p[2] + d[2] * l * 0.45, r0 * 0.94, r0 * 0.94]); p = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l]; pt.push(s < 2 ? [...p, r1 * 1.05, r1 * 1.05] : [...p, r1 * 0.75, r1 * 0.75]); if (s === 2) { pt.push([p[0] + d[0] * r1 * 0.62, p[1] + d[1] * r1 * 0.62, p[2] + d[2] * r1 * 0.62, 0.8, 0.8]); if (nail && !glove) nail(p, a, d, R); } } b.tube(pt, { ...B, seg: 12, sub: 4 }); };
  FL.forEach(([fz, a, m, d, R], i) => { const O = [k * (grip ? 24 : 8), my - hh + 5 + abs(i - 1) * 2.5, fz], cu = grip ? [0.62, 1.55, 0.95] : [0.22 + i * 0.05, 0.38 + i * 0.05, 0.24], sp = grip ? 0 : (1.2 - i) * 0.05, ax = (t) => [-k * sin(t), -cos(t) * cos(sp), sin(sp)]; fing(O, 0, grip ? [a * 0.86, m, d * 0.85] : [a, m, d], R, cu, ax, (p, t, dv, r) => { const ng = new THREE.SphereGeometry(1, 12, 8).scale(1.6, 7, 5.2); const o = [k * cos(t), -sin(t)]; b.add(ng, { b: bone, k: 'none', c: 0xc99a86, ro: 0.28, g: 0.1, p: [p[0] - dv[0] * 5 + o[0] * r * 0.62, p[1] - dv[1] * 5 + o[1] * r * 0.62, p[2]], r: [0, 0, k > 0 ? -t : t] }); }); });
  // большой палец
  if (grip) b.tube([[k * 19, 58, 6, 5, 6], [k * 17, 40, 24, 13 + fat, 14 + fat], [k * 6, 26, 38, 12 + fat, 12.5 + fat], [-k * 8, 10, 41, 10 + fat, 10 + fat], [-k * 19, -5, 36, 10.4 + fat, 10 + fat], [-k * 24, -20, 28, 8.4 + fat, 8.6 + fat], [-k * 25, -29, 23, 5 + fat, 5 + fat], [-k * 25, -32, 21, 0.8, 0.8]], { ...B, seg: 12, sub: 4 });
  else b.tube([[k * 7, 42, 2, 5, 6], [k * 6, 26, 20, 13 + fat, 14 + fat], [k * 1, 6, 37, 12 + fat, 12.5 + fat], [-k * 6, -16, 47, 9.8 + fat, 10 + fat], [-k * 10, -34, 51, 10 + fat, 10 + fat], [-k * 14, -52, 50, 8 + fat, 8.6 + fat], [-k * 16, -61, 48, 4.6 + fat, 5 + fat], [-k * 16.5, -64, 47.5, 0.8, 0.8]], { ...B, seg: 12, sub: 4 });
  // запястье
  b.tube([[k * (grip ? 9 : 2), my + 88, -9, 25 + fat, 29 + fat], [k * (grip ? 12 : 3), my + 62, -6, 22 + fat, 28 + fat], [k * (grip ? 15 : 4), my + 44, -3, 20 + fat, 27 + fat], [k * (grip ? 18 : 5), my + 28, 0, 15 + fat, 27 + fat], [k * (grip ? 19 : 5), my + 12, 0, 6, 12]], { ...B, seg: 18, sub: 4 }); b.pop();
}
// мех воротника тонкими прядями (размеры в метрах)
export function softFur(b, bone, c, y, rx, rz, n = 2600) {
  const r = rng(3), L = [], b0 = C3(c), D = det(); n = Math.round(n * D * D); for (let i = 0; i < n; i++) { const a = r() * TAU, ca = cos(a), sa = sin(a), k = 0.78 + r() * 0.34, x = ca * rx * k * 1000, z = sa * rz * k * 1000 - 10, Y = y * 1000 + (r() - 0.5) * 46 + (1 - k) * 90 - (sa > 0.3 ? 26 : 0), l = 34 + r() * 34, cl = nz(ca * 9, sa * 9, Y * 0.02, 1.6) * 1.4, d = [ca * 0.75 - sa * cl, 0.55 - 0.5 * k, sa * 0.75 + ca * cl], q = [[x, Y, z]], p = [x, Y, z]; for (let s = 1; s <= 4; s++) { d[1] -= 0.38; const m = hypot(...d); for (let t = 0; t < 3; t++) p[t] += (d[t] / m) * (l / 4); q.push([...p]); } const e = [ca, 0.55, sa]; L.push({ q, n: q.map(() => [e[0] + (r() - 0.5) * 0.5, e[1], e[2] + (r() - 0.5) * 0.5]), w: 2.2 + r() * 1.8, c: tintOf(r, b0, 0.8) }); }
  b.push([0, 0, 0], [0, 0, 0], S); b.add(ribbons(L), { b: bone, g: 0, k: 'hair', ro: 0.7 }); b.pop();
}
