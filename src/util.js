// Общие помощники и глобальное состояние игры
export const G = { time: 0, dt: 0, enemies: [], paused: false };

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}
const fresh = () => rng((Date.now() ^ (Math.random() * 1e9)) >>> 0); let src = fresh();
export const R = () => src(); R.range = (a, b) => src.range(a, b); R.int = (a, b) => src.int(a, b); R.pick = (a) => src.pick(a);
// на время f случайность идёт от зерна: так испытание дня одинаково у всех
export const seeded = (seed, f) => { const o = src; src = rng(seed); try { return f(); } finally { src = o; } };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function weighted(list, w = (x) => x.w, r = R) {
  let s = 0; for (const l of list) s += w(l);
  let v = r() * s;
  for (const l of list) { v -= w(l); if (v <= 0) return l; }
  return list[list.length - 1];
}

const T = new Float32Array(65536);
{ const r = rng(1337); for (let i = 0; i < 65536; i++) T[i] = r(); }
export const hash2 = (x, y) => T[((x * 73856093) ^ (y * 19349663)) & 65535];
export const hash3 = (x, y, z) => T[((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 65535];
const md = (a, n) => ((a % n) + n) % n;
// бесшовный шум с периодом per
export function noiseP(x, y, per, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const x0 = md(xi, per) + seed, x1 = md(xi + 1, per) + seed, y0 = md(yi, per), y1 = md(yi + 1, per);
  const a = hash2(x0, y0), b = hash2(x1, y0), c = hash2(x0, y1), d = hash2(x1, y1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(u, v, f, oct, seed = 0) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noiseP(u * f, v * f, f, seed + i * 101); n += a; f *= 2; a *= 0.5; }
  return s / n;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const l = (k) => lerp(lerp(hash3(xi, yi, zi + k), hash3(xi + 1, yi, zi + k), fx), lerp(hash3(xi, yi + 1, zi + k), hash3(xi + 1, yi + 1, zi + k), fx), fy);
  return lerp(l(0), l(1), fz);
}
