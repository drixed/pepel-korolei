// Текстуры материалов персонажей, частиц и пятен (поверхности мира считаются в surf.js)
import * as THREE from 'three';
import { fbm, hash2, sstep, clamp, lerp, rng, TAU } from './util.js';

// Мелкий рельеф материалов персонажей и предметов: слой = вид материала.
// RG уклон, B яркость, A шероховатость (128 = без изменений)
export const KIND = { none: 0, metal: 1, leather: 2, cloth: 3, bone: 4, skin: 5, wood: 6, stone: 7, fur: 8, chitin: 9, mail: 10, woodx: 11, human: 12, hair: 13, eye: 14 };
export const TEX = {};
const P = 512;
function cell(u, v, f, seed) { // расстояние до ближайшей точки, до второй и номер ячейки
  const x = u * f, y = v * f, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = (((xi + i) % f) + f) % f, cy = (((yi + j) % f) + f) % f, h = hash2(cx + seed, cy), dx = xi + i + h - x, dy = yi + j + hash2(cx, cy + seed) - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d; }
  cell.a = Math.sqrt(a); cell.b = Math.sqrt(b); cell.id = id; return cell;
}
const nz = (u, v, fx, fy, s) => { // вытянутый бесшовный шум
  const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y); let a = x - xi, b = y - yi; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (i, j) => hash2((((xi + i) % fx) + fx) % fx + s, (((yi + j) % fy) + fy) % fy); return lerp(lerp(q(0, 0), q(1, 0), a), lerp(q(0, 1), q(1, 1), a), b); };
const o = { h: 0, c: 0.5, ro: 0.5 };
const LAYER = [
  () => { o.h = 0; o.c = o.ro = 0.5; },
  (u, v, S) => { const n = fbm(u, v, 6, 4, 3), q = cell(u, v, 9, 5), d = q.a * q.a, sc = S.a, p = sstep(0.62, 0.8, fbm(u, v, 22, 3, 8)); o.h = n * 0.5 + d * 0.34 - p * 0.16 - sc * 0.1; o.c = 0.5 + (n - 0.5) * 0.3 - p * 0.2 + sc * 0.2; o.ro = 0.5 + (n - 0.5) * 0.5 + p * 0.35 - sc * 0.12; },
  (u, v) => { const q = cell(u + fbm(u, v, 8, 2, 4) * 0.03, v, 62, 7), e = sstep(0, 0.3, q.b - q.a), n = fbm(u, v, 5, 4, 9), w = 1 - sstep(0, 0.045, Math.abs(fbm(u, v, 5, 4, 19) - 0.5)); o.h = e * 0.055 + n * 0.6 - w * 0.12; o.c = 0.42 + n * 0.22 + e * 0.05 - w * 0.12; o.ro = 0.62 - e * 0.16 + (0.5 - n) * 0.3; },
  (u, v) => { const a = Math.sin(u * TAU * 34), b = Math.sin(v * TAU * 34), k = (Math.floor(u * 34) + Math.floor(v * 34)) & 1, n = fbm(u, v, 4, 5, 9), t = nz(u, v, 60, 4, 6) * 0.5 + nz(u, v, 4, 60, 16) * 0.5; o.h = (k ? Math.abs(a) : Math.abs(b)) * 0.11 + n * 0.55 + t * 0.12; o.c = 0.34 + n * 0.22 + t * 0.14; o.ro = 0.55; },
  (u, v) => { const n = fbm(u, v, 6, 5, 9), g = nz(u, v, 44, 5, 3), cr = 1 - sstep(0, 0.018, Math.abs(fbm(u, v * 0.5 + 0.001, 6, 4, 29) - 0.5)), q = cell(u, v, 40, 6), p = q.id > 0.88 ? 1 - sstep(0.04, 0.24, q.a) : 0; o.h = n * 0.55 + g * 0.18 - cr * 0.3 - p * 0.1; o.c = 0.52 + (n - 0.5) * 0.4 + (g - 0.5) * 0.14 - cr * 0.26 - p * 0.18; o.ro = 0.5 + (n - 0.5) * 0.3; },
  (u, v) => { const n = fbm(u, v, 5, 5, 9), q = cell(u, v, 44, 5), e = sstep(0, 0.35, q.b - q.a), w = 1 - sstep(0, 0.06, Math.abs(fbm(u, v, 7, 3, 39) - 0.5)), ve = 1 - sstep(0, 0.02, Math.abs(fbm(u, v, 3, 4, 49) - 0.5)); o.h = n * 0.6 + e * 0.07 - w * 0.13 + ve * 0.13; o.c = 0.46 + (n - 0.5) * 0.3 - w * 0.07 - ve * 0.07 + e * 0.02; o.ro = 0.5 + (n - 0.5) * 0.5; },
  (u, v) => { const wv = fbm(u, v, 3, 3, 5), x = u + (wv - 0.5) * 0.09, g = nz(x, v, 30, 3, 3), f = nz(x, v, 120, 6, 13), r = Math.abs(((x * 9 + wv * 2) % 1) - 0.5) * 2, k = cell(u, v, 3, 9), kn = Math.exp(-k.a * k.a * 70) * (k.id > 0.55 ? 1 : 0), cr = sstep(0.72, 0.8, nz(x, v, 22, 2, 33)); o.h = g * 0.36 + f * 0.16 + r * 0.12 - cr * 0.4 + kn * 0.2; o.c = 0.38 + g * 0.18 + f * 0.1 + r * 0.08 - cr * 0.24 - kn * 0.18; o.ro = 0.55 - g * 0.1; },
  (u, v) => { const n = fbm(u, v, 5, 6, 9), q = cell(u + (fbm(u, v, 20, 2, 8) - 0.5) * 0.05, v + (fbm(u, v, 20, 2, 18) - 0.5) * 0.05, 26, 5), p = q.id > 0.86 ? (1 - sstep(0.05, 0.3 + (q.id - 0.86) * 1.5, q.a)) * 0.8 : 0, c = cell(u + (fbm(u, v, 9, 3, 6) - 0.5) * 0.09, v + (fbm(u, v, 9, 3, 7) - 0.5) * 0.09, 4, 15), cr = (1 - sstep(0, 0.035, c.b - c.a)) * sstep(0.45, 0.6, fbm(u, v, 3, 2, 66)), fc = cell(u, v, 9, 25).id; o.h = n * 0.85 + fc * 0.12 - p * 0.2 - cr * 0.4; o.c = 0.5 + (n - 0.5) * 0.55 - p * 0.1 - cr * 0.24 + (nz(u, v, 200, 200, 4) - 0.5) * 0.16; o.ro = 0.55 + (n - 0.5) * 0.2; },
  (u, v) => { const wv = fbm(u, v, 4, 3, 5), x = u + (wv - 0.5) * 0.12, a = nz(x, v, 70, 4, 3), b = nz(x, v, 26, 3, 13); o.h = a * 0.4 + b * 0.5; o.c = 0.26 + a * 0.26 + b * 0.24; o.ro = 0.62 - a * 0.16; },
  (u, v) => { const n = fbm(u, v, 6, 5, 9), q = cell(u, v, 15, 5), e = sstep(0, 0.22, q.b - q.a), r = Math.abs(fbm(u, v, 5, 3, 21) * 10 % 1 - 0.5) * 2, p = 1 - sstep(0.1, 0.3, q.a); o.h = e * 0.24 + p * 0.26 + n * 0.3 + r * 0.05; o.c = 0.34 + e * 0.12 + p * 0.1 + (n - 0.5) * 0.3; o.ro = 0.62 - e * 0.1 + (0.5 - n) * 0.2; },
  (u, v) => { const k = 14, y = v * k, r = Math.floor(y), x = u * k + (r & 1) * 0.5; let h = 0; for (let j = -1; j <= 1; j++) { const R = r + j, X = u * k + (R & 1) * 0.5, fx = X - Math.floor(X) - 0.5, fy = y - R - 0.5, d = Math.hypot(fx, fy * 0.8), t = 1 - sstep(0.06, 0.17, Math.abs(d - 0.46)); h = Math.max(h, t * (0.75 + (fy > 0 ? 0.25 : 0) * (j & 1 ? 1 : 0.6))); } o.h = h * 0.9; o.c = 0.12 + h * 0.5; o.ro = 0.62 - h * 0.2; },
  // живая кожа: поры, тонкая сетка линий
  (u, v) => { const q = cell(u, v, 38, 5), p = 1 - sstep(0.05, 0.3, q.a), n = fbm(u, v, 9, 4, 9), l = sstep(0, 0.2, q.b - q.a); o.h = n * 0.3 - p * 0.16 * (0.4 + q.id) + l * 0.045; o.c = 0.5 + (n - 0.5) * 0.16 - p * 0.07 * q.id; o.ro = 0.5 + p * 0.14 + (n - 0.5) * 0.35; },
];
// царапины рисуются на холсте, остальное считается формулами
function scratches() { const c = document.createElement('canvas'); c.width = c.height = P; const g = c.getContext('2d', { willReadFrequently: true }), r = rng(77); g.fillRect(0, 0, P, P); for (let i = 0; i < 150; i++) { const a = r() < 0.7 ? -0.6 + (r() - 0.5) * 0.7 : r() * TAU, L = 20 + r() * r() * 260, x = r() * P, y = r() * P; g.strokeStyle = `rgba(255,255,255,${0.15 + r() * 0.75})`; g.lineWidth = 0.6 + r() * r() * 2.4; for (const ox of [-P, 0, P]) for (const oy of [-P, 0, P]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * L * 0.5 + 5, y + oy + Math.sin(a) * L * 0.5, x + ox + Math.cos(a) * L, y + oy + Math.sin(a) * L); g.stroke(); } } return g.getImageData(0, 0, P, P).data; }
function detailArray(from, to) {
  const n = LAYER.length, t = TEX.det || (TEX.det = Object.assign(new THREE.DataArrayTexture(new Uint8Array(P * P * 4 * n), P, P, n), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8 })), D = t.image.data, H = new Float32Array(P * P), m = P - 1, sc = from <= 1 ? scratches() : null, S = { a: 0 };
  for (let l = from; l < to; l++) {
    const b = l * P * P * 4; for (let y = 0, i = 0; y < P; y++) for (let x = 0; x < P; x++, i++) { if (sc) S.a = sc[i * 4] / 255; LAYER[l](x / P, y / P, S); H[i] = o.h; D[b + i * 4 + 2] = clamp(o.c, 0, 1) * 255; D[b + i * 4 + 3] = clamp(o.ro, 0, 1) * 255; }
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const k = b + (y * P + x) * 4, dx = (H[y * P + ((x + 1) & m)] - H[y * P + ((x - 1) & m)]) * P * 0.5, dy = (H[((y + 1) & m) * P + x] - H[((y - 1) & m) * P + x]) * P * 0.5; D[k] = clamp(0.5 + dx / 60, 0, 1) * 255; D[k + 1] = clamp(0.5 + dy / 60, 0, 1) * 255; }
  }
  t.needsUpdate = true;
}

const canv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
// атлас частиц 2x2: свечение, дым, искра, язык пламени
function atlas() {
  const S = 256, c = canv(S * 2, S * 2, (g) => {
    const id = g.createImageData(S * 2, S * 2), d = id.data;
    for (let y = 0; y < S * 2; y++) for (let x = 0; x < S * 2; x++) {
      const tx = x >= S, ty = y >= S, u = (x % S) / S, v = (y % S) / S, px = u * 2 - 1, py = v * 2 - 1, r = Math.hypot(px, py); let a;
      if (!tx && !ty) a = Math.pow(clamp(1 - r, 0, 1), 2.2);
      else if (tx && !ty) { const n = fbm(u, v, 5, 5, 3); a = sstep(1, 0.1, r + (n - 0.5) * 0.9) * (0.35 + n * 0.8); }
      else if (!tx) a = Math.pow(clamp(1 - Math.abs(px), 0, 1), 6) * Math.pow(clamp(1 - Math.abs(py), 0, 1), 0.8);
      else { const n = fbm(u, v * 0.7, 5, 4, 8), w = 0.75 * (0.35 + v * 0.65); a = sstep(1, 0.15, Math.hypot(px / w, py * 0.95) + (n - 0.5) * 1.1); }
      const k = (y * S * 2 + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = clamp(a, 0, 1) * 255 * sstep(1, 0.93, Math.max(Math.abs(px), Math.abs(py)));
    }
    g.putImageData(id, 0, 0);
  });
  const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
}
function splat(seed, soft) {
  const S = 256, r = rng(seed), blobs = [[0.5, 0.5, 0.2]];
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.pow(r(), 0.7) * 0.4; blobs.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, (0.02 + r() * 0.09) * (1 - d * 1.4)]); }
  const c = canv(S, S, (g) => {
    const id = g.createImageData(S, S), D = id.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S; let f = 0; const n = fbm(u, v, 9, 4, seed);
      if (soft) f = sstep(0.5, 0.1, Math.hypot(u - 0.5, v - 0.5) + (n - 0.5) * 0.3) * 0.9;
      else { for (const b of blobs) { const dx = u - b[0], dy = v - b[1]; f += (b[2] * b[2]) / (dx * dx + dy * dy + 1e-4); } f = sstep(0.75, 1.05, f + (n - 0.5) * 0.7) * (0.75 + n * 0.3); }
      const k = (y * S + x) * 4; D[k] = D[k + 1] = D[k + 2] = 200 + n * 55; D[k + 3] = f * 255 * sstep(0.5, 0.45, Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)));
    }
    g.putImageData(id, 0, 0);
  });
  return new THREE.CanvasTexture(c);
}

export function textureJobs() {
  return [
    ['Куём сталь', () => detailArray(0, 2)], ['Дубим кожу и ткём сукно', () => detailArray(2, 4)], ['Белим кости', () => detailArray(4, 6)], ['Рубим дерево и камень', () => detailArray(6, 8)], ['Плетём кольчуги', () => detailArray(8, 12)],
    ['Кровь и дым', () => { TEX.atlas = atlas(); TEX.blood = splat(5); TEX.blood2 = splat(8); TEX.scorch = splat(3, true); }],
  ];
}
