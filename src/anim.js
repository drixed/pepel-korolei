// Процедурная анимация: ходьба, удары, касты, смерть, физика плаща
import { instantiate } from './builder.js';
import { clamp, lerp, TAU, noiseP, R } from './util.js';

// Ключевые позы: [время 0..1, {кость:[x,y,z]}]. Удар приходится на hit
const A = {
  slashR: { hit: 0.42, k: [[0, {}], [0.27, { chest: [0.05, -0.85, 0], spine: [0, -0.35, 0], armR: [-1.0, 0, -1.0], foreR: [-0.9, 0, 0], handR: [0.5, 0, 0], armL: [-0.5, 0, 0.3], foreL: [-1.1, 0, 0] }], [0.5, { chest: [0.22, 0.85, 0], spine: [0.1, 0.35, 0], armR: [-1.35, 0, 0.35], foreR: [-0.1, 0, 0], handR: [1.25, 0, 0], armL: [0.35, 0, 0.5], foreL: [-0.8, 0, 0] }], [0.7, { chest: [0.2, 1.05, 0], spine: [0.1, 0.4, 0], armR: [-0.9, 0, 0.6], foreR: [-0.4, 0, 0], handR: [1.1, 0, 0], armL: [0.35, 0, 0.5], foreL: [-0.8, 0, 0] }], [1, {}]] },
  slashL: { hit: 0.42, k: [[0, {}], [0.27, { chest: [0.05, 0.95, 0], spine: [0, 0.35, 0], armR: [-1.45, 0, 0.95], foreR: [-1.1, 0, 0], handR: [0.6, 0, 0], armL: [-0.2, 0, 0.5], foreL: [-1.0, 0, 0] }], [0.5, { chest: [0.18, -0.75, 0], spine: [0.1, -0.3, 0], armR: [-1.35, 0, -0.65], foreR: [-0.05, 0, 0], handR: [1.25, 0, 0], armL: [-0.7, 0, 0.3], foreL: [-1.1, 0, 0] }], [0.7, { chest: [0.18, -0.95, 0], spine: [0.1, -0.35, 0], armR: [-0.9, 0, -0.9], foreR: [-0.3, 0, 0], handR: [1.1, 0, 0], armL: [-0.6, 0, 0.3], foreL: [-1.1, 0, 0] }], [1, {}]] },
  overhead: { hit: 0.5, k: [[0, {}], [0.34, { spine: [-0.2, 0, 0], chest: [-0.3, -0.25, 0], armR: [-2.75, 0, 0.1], foreR: [-0.9, 0, 0], handR: [-0.2, 0, 0], armL: [-2.6, 0, -0.2], foreL: [-1.0, 0, 0], head: [-0.1, 0, 0] }], [0.54, { spine: [0.45, 0, 0], chest: [0.5, 0.12, 0], armR: [-0.75, 0, 0.25], foreR: [-0.15, 0, 0], handR: [1.15, 0, 0], armL: [-0.75, 0, -0.35], foreL: [-0.3, 0, 0], head: [-0.4, 0, 0] }], [0.76, { spine: [0.4, 0, 0], chest: [0.5, 0.12, 0], armR: [-0.65, 0, 0.25], foreR: [-0.15, 0, 0], handR: [1.1, 0, 0], armL: [-0.65, 0, -0.35], foreL: [-0.3, 0, 0] }], [1, {}]] },
  cast: { hit: 0.45, k: [[0, {}], [0.3, { spine: [-0.08, 0.3, 0], chest: [-0.1, 0.55, 0], armL: [-0.7, 0, 0.5], foreL: [-1.9, 0, 0], handL: [-0.4, 0, 0], armR: [-0.3, 0, -0.35], foreR: [-0.9, 0, 0] }], [0.48, { spine: [0.15, -0.3, 0], chest: [0.15, -0.5, 0], armL: [-1.6, 0, -0.15], foreL: [-0.1, 0, 0], handL: [-0.9, 0, 0], armR: [0.4, 0, -0.4], foreR: [-0.8, 0, 0] }], [0.72, { spine: [0.12, -0.25, 0], chest: [0.12, -0.45, 0], armL: [-1.5, 0, -0.1], foreL: [-0.2, 0, 0], handL: [-0.8, 0, 0], armR: [0.3, 0, -0.4], foreR: [-0.8, 0, 0] }], [1, {}]] },
  castUp: { hit: 0.5, k: [[0, {}], [0.35, { spine: [0.2, 0, 0], chest: [0.25, 0, 0], armL: [-0.5, 0, 0.2], foreL: [-1.6, 0, 0], armR: [-0.5, 0, -0.2], foreR: [-1.6, 0, 0], head: [0.2, 0, 0] }], [0.55, { spine: [-0.18, 0, 0], chest: [-0.25, 0, 0], armL: [-2.5, 0, 0.5], foreL: [-0.3, 0, 0], armR: [-2.5, 0, -0.5], foreR: [-0.3, 0, 0], head: [-0.35, 0, 0] }], [0.8, { spine: [-0.12, 0, 0], chest: [-0.2, 0, 0], armL: [-2.3, 0, 0.6], foreL: [-0.4, 0, 0], armR: [-2.3, 0, -0.6], foreR: [-0.4, 0, 0], head: [-0.3, 0, 0] }], [1, {}]] },
  bow: { hit: 0.62, k: [[0, {}], [0.3, { chest: [0, -0.7, 0], spine: [0, -0.4, 0], armL: [-1.5, 0.9, 0.2], foreL: [0, 0, 0], armR: [-1.45, 0, 0.3], foreR: [-0.5, 0, 0], head: [0, 0.9, 0] }], [0.58, { chest: [0, -0.7, 0], spine: [0, -0.4, 0], armL: [-1.5, 0.9, 0.2], armR: [-1.5, 0, -0.7], foreR: [-2.0, 0, 0], head: [0, 0.9, 0] }], [0.68, { chest: [0, -0.75, 0], spine: [0, -0.4, 0], armL: [-1.45, 0.9, 0.2], armR: [-1.2, 0, -1.1], foreR: [-1.0, 0, 0], head: [0, 0.9, 0] }], [1, {}]] },
  claw: { hit: 0.42, k: [[0, {}], [0.28, { spine: [-0.1, -0.3, 0], chest: [-0.2, -0.5, 0], armR: [-2.3, 0, -0.5], foreR: [-0.8, 0, 0], armL: [-0.7, 0, 0.4], foreL: [-1.0, 0, 0] }], [0.46, { spine: [0.35, 0.3, 0], chest: [0.35, 0.5, 0], armR: [-0.8, 0, 0.4], foreR: [-0.2, 0, 0], armL: [-1.6, 0, 0.3], foreL: [-1.0, 0, 0], head: [-0.4, 0, 0] }], [0.66, { spine: [0.35, -0.2, 0], chest: [0.35, -0.4, 0], armR: [-0.3, 0, 0.2], foreR: [-0.5, 0, 0], armL: [-0.7, 0, -0.4], foreL: [-0.2, 0, 0], head: [-0.4, 0, 0] }], [1, {}]] },
  roar: { hit: 0.4, k: [[0, {}], [0.3, { spine: [-0.25, 0, 0], chest: [-0.4, 0, 0], armR: [-0.4, 0, -1.2], armL: [-0.4, 0, 1.2], foreR: [-0.9, 0, 0], foreL: [-0.9, 0, 0], head: [-0.5, 0, 0] }], [0.8, { spine: [-0.2, 0, 0], chest: [-0.35, 0, 0], armR: [-0.4, 0, -1.3], armL: [-0.4, 0, 1.3], foreR: [-0.9, 0, 0], foreL: [-0.9, 0, 0], head: [-0.55, 0, 0] }], [1, {}]] },
  spin: { hit: 0.5, hold: { chest: [0.12, 0, 0], armR: [-1.45, 0, -0.7], foreR: [-0.05, 0, 0], handR: [1.35, 0, 0], armL: [-1.3, 0, 0.8], foreL: [-0.4, 0, 0] } },
  leap: { hit: 0.7, k: [[0, {}], [0.2, { spine: [-0.1, 0, 0], chest: [-0.3, 0, 0], armR: [-2.8, 0, 0], foreR: [-0.8, 0, 0], armL: [-2.6, 0, 0], foreL: [-0.8, 0, 0], legL: [-1.1, 0, 0], shinL: [1.5, 0, 0], legR: [-0.2, 0, 0], shinR: [1.3, 0, 0] }], [0.62, { spine: [-0.1, 0, 0], chest: [-0.35, 0, 0], armR: [-2.9, 0, 0], foreR: [-0.8, 0, 0], armL: [-2.7, 0, 0], foreL: [-0.8, 0, 0], legL: [-1.0, 0, 0], shinL: [1.4, 0, 0], legR: [-0.3, 0, 0], shinR: [1.3, 0, 0] }], [0.74, { spine: [0.5, 0, 0], chest: [0.55, 0, 0], armR: [-0.7, 0, 0.2], handR: [1.1, 0, 0], armL: [-0.7, 0, -0.2], legL: [-0.9, 0, 0], shinL: [1.2, 0, 0], legR: [0.3, 0, 0], shinR: [0.9, 0, 0] }], [1, {}]] },
};
export const hitAt = (n) => A[n]?.hit ?? 0.45;
const ez = (t) => t * t * (3 - 2 * t);

export class Rig {
  constructor(proto, opt) {
    Object.assign(this, instantiate(proto, opt)); this.proto = proto; this.names = Object.keys(this.bones); this.c = {}; this.t = {};
    for (const n of this.names) { this.c[n] = [0, 0, 0]; this.t[n] = [0, 0, 0]; }
    this.phase = R() * TAU; this.y = 0; this.cy = 0; this.roll = 0; this.k = 17; this.seed = R() * 99; this.sway = 0; this.lastA = 0; this.capeV = 0; this.capeX = 0.1; this.style = 'melee';
  }
  add(n, x, y = 0, z = 0, w = 1) { const t = this.t[n]; if (!t) return; t[0] += x * w; t[1] += y * w; t[2] += z * w; }
  apply(dt) {
    const a = 1 - Math.exp(-this.k * dt);
    for (const n of this.names) { const t = this.t[n], c = this.c[n], b = this.bones[n]; for (let i = 0; i < 3; i++) { c[i] += (t[i] - c[i]) * a; t[i] = 0; } b.rotation.set(c[0], c[1], c[2]); }
    this.cy += (this.y - this.cy) * a; const h = this.bones.hips; h.position.y = h.rest.y + this.cy; if (this.roll) h.rotation.x += this.roll; this.y = 0;
  }
  // s: {sp доля скорости, fwd вперёд/назад, act, at, time, dead}
  human(dt, s) {
    const P = this, tm = s.time + P.seed, sp = s.sp, f = s.fwd < -0.25 ? -1 : 1; P.phase += dt * (4 + sp * 7.2) * (sp > 0.05 ? 1 : 0) * f * (s.stride || 1);
    if (s.dead !== undefined) {
      P.k = 7; const d = Math.min(1, s.dead * 2.2), dir = P.fall || (P.fall = R() < 0.6 ? -1 : 1); P.y = -0.8 * ez(d); P.add('hips', dir * 1.5 * ez(d), 0, (P.seed % 1) * 0.5); P.add('spine', -dir * 0.12, 0, 0.15); P.add('head', -dir * 0.3, 0.5, 0.2); P.add('armL', -0.3 * dir, 0, 1.1); P.add('armR', -0.6 * dir, 0, -0.9); P.add('foreL', -0.8); P.add('foreR', -0.4); P.add('legL', dir < 0 ? -0.5 : 0.1, 0, 0.3); P.add('shinL', 0.7); P.add('legR', 0.15, 0, -0.2); P.add('shinR', 0.25); P.apply(dt); return;
    }
    const p = P.phase, S = Math.sin(p), C = Math.cos(p), m = sp, hun = P.style === 'ghoul' ? 0.45 : P.style === 'brute' ? 0.15 : 0;
    if (P.style !== 'float') { P.add('legL', -S * 0.78 * m - hun * 0.5 - 0.08); P.add('legR', S * 0.78 * m - hun * 0.5 + 0.06); P.add('shinL', (0.3 + Math.max(0, C) * 1.05) * m + hun + 0.14); P.add('shinR', (0.3 + Math.max(0, -C) * 1.05) * m + hun + 0.12); P.add('footL', S * 0.25 * m - hun * 0.4 - 0.06); P.add('footR', -S * 0.25 * m - hun * 0.4 - 0.08); P.add('legL', 0, 0, 0.07); P.add('legR', 0, 0, -0.07); }
    if (P.hero && P.style !== 'float') { const q = (1 - m) * (s.act ? 0 : 1), br = Math.sin(tm * 0.31) * 0.25 + 1; P.add('hips', 0, 0.1 * q, -0.045 * q * br); P.add('spine', 0, -0.05 * q, 0.035 * q * br); P.add('chest', 0, -0.06 * q, 0.03 * q * br); P.add('head', 0.04 * q, 0.06 * q, -0.03 * q); P.add('legL', -0.13 * q, 0.16 * q, 0.05 * q); P.add('shinL', 0.2 * q); P.add('footL', -0.06 * q, 0.08 * q); P.add('legR', 0.03 * q, -0.1 * q, 0.02 * q); P.add('shinR', -0.09 * q); }
    P.y += -0.02 - hun * 0.16 + (Math.abs(C) * 0.07 - 0.045) * m + Math.sin(tm * 1.7) * 0.006;
    P.add('hips', 0.06 * m, S * 0.12 * m, C * 0.04 * m); P.add('spine', hun * 0.7 + 0.13 * m * f + 0.03 + Math.sin(tm * 1.7) * 0.012, -S * 0.1 * m, 0); P.add('chest', hun * 0.6 + 0.06 * m + Math.sin(tm * 1.7 + 0.5) * 0.02, -S * 0.17 * m, 0); P.add('head', -hun * 1.2 - 0.12 * m + Math.sin(tm * 0.7) * 0.03, Math.sin(tm * 0.43) * 0.14 * (1 - m) + S * 0.1 * m, 0);
    const act = s.act && A[s.act]; let w = 0;
    if (act) {
      if (act.hold) { w = 1; for (const n in act.hold) P.add(n, ...act.hold[n]); }
      else { const K = act.k, t = clamp(s.at, 0, 1); let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const q = ez(clamp((t - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1)), a = K[i][1], b = K[i + 1][1]; w = i === 0 ? q : i === K.length - 2 ? 1 - q : 1; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[n] || [0, 0, 0], y = b[n] || [0, 0, 0]; P.add(n, lerp(x[0], y[0], q), lerp(x[1], y[1], q), lerp(x[2], y[2], q)); } }
    }
    const v = 1 - w, sw = S * 0.42 * m;
    if (P.style === 'melee') { P.add('armR', -0.25 + sw, 0, P.hero ? -0.09 : -0.16, v); P.add('foreR', -0.75 - 0.2 * m, 0, 0, v); P.add('handR', 0.15, 0, 0, v); P.add('armL', -0.22 - sw + (P.hero ? 0.12 : 0), 0, P.hero ? 0.08 : 0.17, v); P.add('foreL', -0.65 - 0.25 * m + (P.hero ? 0.3 * (1 - m) : 0), 0, 0, v); }
    else if (P.style === 'staff') { P.add('armR', -0.55 + sw * 0.3, 0, -0.2, v); P.add('foreR', -1.0, 0, 0, v); P.add('armL', -0.2 - sw, 0, 0.18, v); P.add('foreL', -0.6, 0, 0, v); }
    else if (P.style === 'two') { P.add('armR', -0.45 + sw * 0.4, 0, 0.05, v); P.add('foreR', -0.95, 0, 0, v); P.add('armL', -1.0 + sw * 0.4, 0, -0.2, v); P.add('foreL', -0.6, 0, 0, v); }
    else if (P.style === 'ghoul') { P.add('armR', -0.95 + sw * 0.8 + Math.sin(tm * 2.1) * 0.06, 0, -0.25, v); P.add('foreR', -0.55, 0, 0, v); P.add('armL', -1.0 - sw * 0.8 + Math.cos(tm * 1.9) * 0.06, 0, 0.25, v); P.add('foreL', -0.55, 0, 0, v); }
    else if (P.style === 'brute') { P.add('armR', -0.15 + sw, 0, -0.3, v); P.add('foreR', -0.55, 0, 0, v); P.add('armL', -0.15 - sw, 0, 0.35, v); P.add('foreL', -0.5, 0, 0, v); }
    else if (P.style === 'bow') { P.add('armL', -0.6 - sw * 0.3, 0, 0.1, v); P.add('foreL', -0.6, 0, 0, v); P.add('armR', -0.2 + sw, 0, -0.15, v); P.add('foreR', -0.8, 0, 0, v); }
    else if (P.style === 'demon') { P.add('armR', -0.2 + sw, 0, -0.35, v); P.add('foreR', -0.8, 0, 0, v); P.add('armL', -0.2 - sw, 0, 0.4, v); P.add('foreL', -0.8, 0, 0, v); }
    if (P.bones.wingL) { const fl = Math.sin(tm * (s.fly ? 9 : 1.6)) * (s.fly ? 0.7 : 0.09), op = s.act === 'roar' || s.fly ? 0.5 : -0.15; P.add('wingL', 0, 0.5 - op * 0.8, fl + op * 0.4); P.add('wingR', 0, -0.5 + op * 0.8, -fl - op * 0.4); P.add('wtipL', 0, 0.2 - op * 0.4, fl * 0.7); P.add('wtipR', 0, -0.2 + op * 0.4, -fl * 0.7); }
    if (P.bones.tail0) { P.add('tail0', 0.1, Math.sin(tm * 1.5) * 0.35, 0); P.add('tail1', 0, Math.sin(tm * 1.5 - 1) * 0.5, 0); }
    if (s.flinch > 0) { P.add('chest', -0.45 * s.flinch, 0.35 * s.flinch * (P.seed % 2 > 1 ? 1 : -1), 0); P.add('head', -0.3 * s.flinch, 0, 0); }
    if (s.stun) { P.add('spine', 0.35, 0, Math.sin(tm * 3) * 0.12); P.add('head', 0.5, 0, Math.sin(tm * 3 + 1) * 0.2); }
    if (s.tuck) { P.add('legL', -1.7); P.add('legR', -1.5); P.add('shinL', 2.1); P.add('shinR', 2.0); P.add('spine', 0.7); P.add('chest', 0.6); P.add('head', 0.6); P.y -= 0.42; }
    P.cloth(dt, sp, tm, S); P.apply(dt);
  }
  cloth(dt, sp, tm, S) {
    if (this.bones.tabF) { this.add('tabF', -Math.max(0, Math.abs(S)) * 0.55 * sp - 0.04, 0, Math.sin(tm * 2) * 0.04); this.add('tabB', 0.25 * sp + Math.abs(S) * 0.2 * sp, 0, 0); }
    if (!this.bones.cape0) return;
    const tgt = 0.09 + sp * 0.62, g = (noiseP(tm * 1.8, 3, 999) - 0.5) * (0.12 + sp * 0.3); this.capeV += ((tgt + g - this.capeX) * 60 - this.capeV * 8) * Math.min(dt, 0.033); this.capeX += this.capeV * Math.min(dt, 0.033);
    const da = clamp(this.turn || 0, -6, 6) * 0.05; for (let i = 0; i < 4; i++) this.add('cape' + i, this.capeX * [0.55, 0.42, 0.3, 0.25][i] + Math.sin(tm * 5 - i * 1.1) * 0.035 * (0.3 + sp) * (i + 1) * 0.6, 0, -da * (0.3 + i * 0.15) + Math.sin(tm * 3.1 - i) * 0.02);
  }
  spider(dt, s) {
    const P = this, tm = s.time + P.seed; P.phase += dt * 17 * s.sp * (s.stride || 1); if (s.dead !== undefined) { P.k = 8; const d = Math.min(1, s.dead * 3); P.y = -0.32 * d; for (const k of 'LR') for (let i = 0; i < 4; i++) { const q = k === 'L' ? 1 : -1; P.add('c' + k + i, 0, 0, q * 0.8 * d); P.add('t' + k + i, 0, 0, -q * 1.7 * d); } P.add('hips', 0, 0, 0.35 * d); P.apply(dt); return; }
    P.y = Math.sin(tm * 2.5) * 0.02 + Math.abs(Math.sin(P.phase)) * 0.03 * s.sp;
    for (const k of 'LR') for (let i = 0; i < 4; i++) { const q = k === 'L' ? 1 : -1, ph = P.phase + ((i + (q > 0 ? 0 : 1)) % 2) * Math.PI; P.add('c' + k + i, 0, q * -Math.sin(ph) * 0.42 * s.sp + Math.sin(tm * 1.3 + i) * 0.03, q * Math.max(0, Math.cos(ph)) * 0.4 * s.sp); }
    P.add('abd', Math.sin(tm * 2.2) * 0.06, Math.sin(tm * 1.1) * 0.06, 0); const t = s.at; if (s.act) { const u = t < 0.38 ? ez(t / 0.38) : t < 0.52 ? 1 - ez((t - 0.38) / 0.14) * 1.5 : -0.5 * (1 - ez((t - 0.52) / 0.48)); P.add('hips', -0.55 * u, 0, 0); P.y += 0.16 * Math.max(0, u); for (const [k, q] of [['L', 1], ['R', -1]]) { P.add('c' + k + 0, -0.6 * u, 0, q * 0.9 * Math.max(0, u)); P.add('t' + k + 0, 0, 0, q * 0.5 * u); } P.add('jawL', 0, 0.5 * u, 0); P.add('jawR', 0, -0.5 * u, 0); if (s.act === 'spit') P.add('abd', 0.9 * u); } else { P.add('jawL', 0, Math.sin(tm * 6) * 0.12, 0); P.add('jawR', 0, -Math.sin(tm * 6) * 0.12, 0); }
    if (s.flinch > 0) P.add('hips', -0.3 * s.flinch, 0, 0.2 * s.flinch); P.apply(dt);
  }
  update(dt, s) { this.proto.spider ? this.spider(dt, s) : this.human(dt, s); }
}
