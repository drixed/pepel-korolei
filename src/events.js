// События карт, ловушки, погода, бродячие боссы и испытание дня
import * as THREE from 'three';
import { G, R, TAU, clamp, dist2, angDiff } from './util.js';
import { E, shake, flashLight } from './engine.js';
import { fx, COL } from './fx.js';
import { sound } from './audio.js';
import { NET } from './net.js';
import { C } from './world.js';
import { spawn, party, hurt, mlvl, later, fallStar, dropItem, dropRune, dropGold, dropOrb, blastRaw, pickMob, swarmMob } from './combat.js';
import { makeItem, rollRune } from './items.js';

const host = () => !NET.on || NET.host, ui = () => G.ui;
export const EVN = { breach: ['Разлом', 'Убийства держат его открытым'], hold: ['Капище Павших', 'Стойте в круге, пока он не наполнится'], curse: ['Проклятый сундук', 'Перебейте стражу, пока не вышло время'] };
const TIME = { breach: 16, hold: 90, curse: 32 }, HUE = { breach: [2.4, 0.7, 4], hold: [4, 2.6, 0.8], curse: [4, 0.4, 0.2] };

let ring; const ringOf = (k, x, z) => { if (!ring) { ring = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ring.renderOrder = 3; } ring.material.color.setRGB(...HUE[k]); ring.position.set(x, 0.09, z); E.scene.add(ring); };
export function evClear() { G.evt = null; G.wx = null; G.slowK = 1; if (ring) E.scene.remove(ring); }

/* ── запуск. Хозяин решает, остальные повторяют ── */
export function evUse(i) { if (NET.on && !NET.host) return NET.send('eva', i, NET.hostId); evBegin(i); }
export function evBegin(i) { if (!host()) return; const v = G.world.events[i]; if (!v || v.off) return; if (G.evt || G.altar) return ui().err('Сначала закончите начатое'); if (NET.host) NET.send('ev', [i, 0, 0, TIME[v.k]]); evOpen(i, 0, TIME[v.k]); }
export function evOpen(i, p, t) {
  const v = G.world.events[i]; if (!v || v.off || G.evt) return; v.off = 1; for (const q of G.world.inter) if (q.ev === i) q.off = 1; G.evt = { k: v.k, i, x: v.x, z: v.z, p, t, T: TIME[v.k], r: v.k === 'hold' ? 5 : v.k === 'curse' ? 9 : 2.5, n: 0, w: 0, L: [] }; ringOf(v.k, v.x, v.z);
  ui().toast(EVN[v.k][0], EVN[v.k][1], 'red'); sound('roar'); shake(0.6); fx.wave(v.x, v.z, 9, HUE[v.k], 0.9); flashLight(v.x, 2, v.z, v.k === 'hold' ? 0xffc060 : v.k === 'curse' ? 0xff3020 : 0xa050ff, 240, 1, 18);
}
export function evEnd(win, n) {
  const f = G.evt; if (!f) return; G.evt = null; E.scene.remove(ring); if (n !== undefined) f.n = n; if (NET.host) NET.send('ev', [f.i, win ? 1 : 2, f.n, 0]);
  fx.wave(f.x, f.z, 9, win ? COL.holy : HUE[f.k], 1); sound(win ? 'level' : 'bell'); if (G.daily && !G.daily.done && win) G.daily.s += 40; const w = G.world, ml = mlvl() + 1, p = G.player, at = () => w.findFree(f.x, f.z, 0.3, 3);
  let items = 0, runes = 1; if (f.k === 'breach') { items = Math.min(9, 2 + Math.floor(f.n / 7)); runes = 1 + Math.floor(f.n / 20); ui().toast('Разлом закрылся', `Убито внутри: ${f.n}`, 'gold'); }
  else if (f.k === 'hold') { items = 3; p.buffs.cry = Math.max(p.buffs.cry || 0, 30); p.buffs.haste = Math.max(p.buffs.haste || 0, 30); p.cache = {}; ui().toast('Капище ваше', 'Полминуты вы бьёте сильнее и бегаете быстрее', 'gold'); }
  else { const c = w.events[f.i].chest; if (c) G.openChest(c); items = win ? 4 : 0; runes = win ? 3 : 0; ui().toast(win ? 'Проклятие снято' : 'Стража устояла', win ? 'Сундук отдаёт всё' : 'В сундуке осталась только обычная добыча', win ? 'gold' : 'red'); }
  for (let i = 0; i < items; i++) { const q = at(); dropItem(makeItem(ml, { rar: i === 0 && R() < (f.k === 'curse' ? 0.35 : 0.2) ? 'unique' : R() < 0.45 ? 'rare' : 'magic' }), q.x, q.z, i * 0.08); } for (let i = 0; i < runes; i++) { const q = at(); dropRune(q.x, q.z, rollRune(ml + 4)); } if (items) for (let i = 0; i < 3; i++) { const q = at(); dropGold(q.x, q.z, R.int(8, 18) * (1 + ml * 0.4)); }
}
const near = (x, z, r) => party().some((p) => !p.dead && Math.hypot(p.x - x, p.z - z) < r);
function wave(f, n, r, sum = 1) { const s = swarmMob(); for (let i = 0; i < n; i++) { const a = R() * TAU, d = r * (0.75 + R() * 0.3); let x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (!G.world.walk(x, z)) { x = f.x + Math.cos(a) * 2.5; z = f.z + Math.sin(a) * 2.5; } f.L.push(spawn(R() < 0.7 ? s : pickMob(), x, z, R() < 0.03 ? 2 : R() < 0.14 ? 1 : 0, { awake: 1, rise: 1, sum })); } }
export function evKill(e) {
  const f = G.evt; if (f) { f.n++; if (f.k === 'breach' && host()) f.t = Math.min(f.T, f.t + 0.16); }
  const D = G.daily; if (D && !D.done) { D.s += [1, 3, 12, 100][e.rar]; if (e.rar === 3 && !e.sumd) { D.s += Math.ceil(D.t); G.dailyDone(1); } }
}
let sendT = 0;
function evTick(dt) {
  const w = G.world; for (const v of w.events) if (!v.off) { if (v.k === 'breach') { if (R() < dt * 45) { const h = R() * 2.4; fx.A.add({ x: v.x + Math.sin(h * 5) * 0.16, y: 0.3 + h, z: v.z + Math.cos(h * 4) * 0.16, vx: (R() - 0.5) * 0.4, vy: 0.4, vz: (R() - 0.5) * 0.4, c: HUE.breach, a: 0.7, s0: 0.45, s1: 0.05, life: 0.6 }); } if (host() && !G.evt && !G.altar && near(v.x, v.z, 1.8)) evBegin(v.i); } else if (R() < dt * 9) fx.A.add({ x: v.x + (R() - 0.5), y: 0.4 + R(), z: v.z + (R() - 0.5), vy: 1.1, c: HUE[v.k], a: 0.6, s0: 0.12, s1: 0.02, life: 1 }); }
  const f = G.evt; if (!f) return; f.t -= dt; if (f.k === 'breach') f.r = Math.min(13, f.r + dt * 2.2); ring.scale.setScalar(f.r); ring.material.opacity = 0.65 + Math.sin(G.time * 6) * 0.2;
  if (R() < dt * 40) { const a = R() * TAU; fx.A.add({ x: f.x + Math.cos(a) * f.r, y: 0.1, z: f.z + Math.sin(a) * f.r, vy: 1.5 + R(), c: HUE[f.k], a: 0.7, s0: 0.3, s1: 0.04, life: 0.7 }); }
  if (f.k === 'hold') { const n = party().filter((p) => !p.dead && Math.hypot(p.x - f.x, p.z - f.z) < f.r).length; f.p = clamp(f.p + dt * (n ? (1 + 0.25 * (n - 1)) / 15 : -1 / 40), 0, 1); } else if (f.k === 'breach') f.p = clamp(f.t / f.T, 0, 1);
  if (!host()) return; const k = party().length, live = f.L.reduce((a, e) => a + (e.dead ? 0 : 1), 0); f.w -= dt;
  if (f.k === 'breach') { if (f.w <= 0 && live < 34) { f.w = 1.1; wave(f, 4 + k, Math.max(4, f.r)); } if (f.t <= 0 || f.n >= 90) evEnd(1); }
  else if (f.k === 'hold') { if (f.w <= 0 && live < 22) { f.w = 3.4; wave(f, 5 + k * 2, 8); } if (f.p >= 1) evEnd(1); else if (f.t <= 0) evEnd(0); }
  else { if (!f.sp) { f.sp = 1; wave(f, 13 + k * 3, 6); const b = spawn(pickMob(), f.x + 2, f.z + 2, 2, { awake: 1, rise: 1, sum: 1 }); f.L.push(b); f.m = f.L.length; return; } f.p = clamp(1 - live / f.m, 0, 1); if (!live) evEnd(1); else if (f.t <= 0) evEnd(0); }
  if (NET.host && G.evt && (sendT -= dt) <= 0) { sendT = 0.5; NET.send('ep', [+f.p.toFixed(3), +f.t.toFixed(1)]); }
}

/* ── шипы: у каждого игрока свой ход, врагам урон считает хозяин ── */
function traps(dt) {
  const p = G.player, w = G.world; for (const t of w.traps) {
    if (Math.abs(t.x - p.x) > 26 || Math.abs(t.z - p.z) > 26) continue; const c = (G.time + t.o) % 3.4, up = c > 2.75 ? 1 : c > 2.1 ? 0.13 : 0, y = -0.9 + up * 0.92; t.s.position.y += (y - t.s.position.y) * (1 - Math.exp(-dt * (up === 1 ? 34 : 9)));
    if (up === 1 && !t.hit) { t.hit = 1; if (dist2(t, p) < 9) sound('metal', 0, 0, 0.7); if (Math.abs(p.x - t.x) < 1.05 && Math.abs(p.z - t.z) < 1.05 && !p.jump) hurt(11 * (1 + 0.17 * (mlvl() - 1)), 'phys', null, { area: 1 }); if (host()) for (const e of [...G.enemies]) if (!e.dead && e.awake && Math.abs(e.x - t.x) < 1.15 && Math.abs(e.z - t.z) < 1.15) blastRaw(e, e.max * [0.45, 0.3, 0.1, 0.012][e.rar], 'phys'); } else if (up !== 1) t.hit = 0;
  }
}

/* ── погода ── */
export function strike(x, z, ash) {
  x = clamp(x, 0, 400); z = clamp(z, 0, 400); const r = ash ? 2.3 : 2, boom = () => { const el = ash ? 'fire' : 'light'; if (!ash) { for (let i = 0; i < 3; i++) fx.bolt(x + (R() - 0.5) * 3, 15, z + (R() - 0.5) * 3, x, 0.1, z, [3, 3.4, 5], 0.16, 0.25); fx.wave(x, z, r * 1.3, COL.light, 0.35); fx.sparks(x, 0.3, z, 0, 0, 24, [2, 2.4, 5]); fx.decal('scorch', x, z, r * 0.8); } else fx.explode(x, 0.3, z, r, 'fire'); flashLight(x, 3, z, ash ? 0xff6020 : 0xb0c8ff, ash ? 170 : 420, 0.4, 26); sound(ash ? 'boom' : 'zap', 0, 0, 0.6); sound('boom', 0, 0, 0.6); shake(0.3); if (dist2(G.player, { x, z }) < r) hurt(12 * (1 + 0.17 * (mlvl() - 1)), el, null, { area: 1 }); if (host()) for (const e of [...G.enemies]) if (!e.dead && dist2(e, { x, z }) < r + e.r) blastRaw(e, e.max * [0.7, 0.45, 0.16, 0.02][e.rar], el); };
  fx.tele('circle', x, z, { r, c: ash ? [2.2, 0.6, 0.1] : [0.7, 1, 2.6] }, 1.05); ash ? fallStar(x, z, 1.05, boom, 0.6) : later(1.05, boom);
}
export function storm(d) { const o = G.wx?.on; G.wx = { on: clamp(+d || 0, 0, 20) }; if (!o) { ui().toast('Буран', 'Снег валит с ног. У костра тепло', 'red'); sound('growl', 0, 0, 0.4); } }
let wxT = 6;
function weather(dt) {
  const w = G.world, k = w.b.wx || (G.daily?.m.includes('storm') ? 'rain' : 0), p = G.player; G.slowK = 1; if (!k) return;
  if (k === 'snow') { const s = G.wx; if (s?.on) s.on = Math.max(0, s.on - dt); const on = s?.on > 0; E.scene.fog.density += (w.b.fogD * (on ? 2.3 : 1) - E.scene.fog.density) * Math.min(1, dt * 1.5); if (on && !w.warm.some((c) => dist2(c, p) < 7)) G.slowK = 0.82; if (host() && !on && (wxT -= dt) <= 0) { wxT = 22 + R() * 10; storm(9); if (NET.host) NET.send('wx', [2, 9, 0]); } }
  else if (host() && (wxT -= dt) <= 0) { wxT = 2.4 + R() * 2.6; const a = party().filter((q) => !q.dead), q = a.length ? R.pick(a) : p, L = G.enemies.filter((e) => !e.dead && e.awake && dist2(e, q) < 11), t = L.length && R() < 0.6 ? R.pick(L) : { x: q.x + (R() - 0.5) * 13, z: q.z + (R() - 0.5) * 13 }; if (w.walk(t.x, t.z)) { const x = +t.x.toFixed(1), z = +t.z.toFixed(1), ash = k === 'ash'; strike(x, z, ash); if (NET.host) NET.send('wx', [ash ? 1 : 0, x, z]); } }
}
function hearth(dt) { const p = G.player; if (p.dead) return; for (const c of G.world.warm) if (dist2(c, p) < 4.5) { p.hp = Math.min(p.S.maxLife, p.hp + p.S.maxLife * 0.04 * dt); if (R() < dt * 8) fx.A.add({ x: p.x + (R() - 0.5) * 0.8, y: R(), z: p.z + (R() - 0.5) * 0.8, vy: 1, c: [3, 1.4, 0.4], s0: 0.08, s1: 0.02, life: 0.8 }); } }

/* ── бродячий босс переходит с поляны на поляну, пока не заметит героя ── */
export function roam(e, dt) {
  const w = G.world, o = e.roam; if (!o.f || (o.wait -= dt) > 0) { e.rsp = 0; if (o.f) return; }
  if (!o.f || dist2(e, o.to) < 3) { const L = w.rooms.filter((q) => q.role !== 'start' && q.c && dist2(q.c, e) > 8), q = L.length ? R.pick(L) : w.rooms[0]; const c = w.ctr(q); o.wait = o.f ? 3 + R() * 4 : 0; o.to = c; o.f = w.bfs(q.cx, q.cy); return; }
  const v = {}; if (!w.steer(e.x, e.z, v, o.f)) { o.f = null; return; } w.avoid(e.x, e.z, e.r, v); const s = 2.1; e.x += v.x * s * dt; e.z += v.z * s * dt; w.collide(e); e.ry += angDiff(e.ry, Math.atan2(v.x, v.z)) * (1 - Math.exp(-4 * dt)); e.rsp = 0.5; e.arena = { x: e.x, z: e.z }; e.rig.root.rotation.y = e.ry;
}

/* ── испытание дня ── */
export const DAY = 864e5, dayNow = () => Math.floor(Date.now() / DAY);
export const DMOD = { swift: ['Гончая кровь', 'Враги быстрее на 20%'], elite: ['Пир вожаков', 'Вожаков вдвое больше'], frail: ['Стеклянный бой', 'Враги слабее на треть, но бьют больнее на треть'], storm: ['Гроза в камне', 'Молнии бьют и вас, и врагов'], powder: ['Пороховой погреб', 'Пороховые бочки повсюду'], wind: ['Лёгкие ноги', 'Рывок восстанавливается вдвое быстрее'] };
export function dayPlan(d) { const s = (Math.imul(d, 2654435761) ^ 0x5bd1e995) >>> 0, K = Object.keys(DMOD), a = s % K.length, b = (a + 1 + ((s >>> 8) % (K.length - 1))) % K.length; return { d, seed: s, floor: [1, 2, 4, 5, 7, 8][(s >>> 16) % 6], m: [K[a], K[b]] }; }

export function tickWorld(dt) { const w = G.world; if (w.town || G.state !== 'play') return; traps(dt); weather(dt); hearth(dt); evTick(dt); const D = G.daily; if (D && !D.done) { D.t -= dt; if (G.player.dead) G.dailyDone(0); else if (D.t <= 0) { D.t = 0; G.dailyDone(0); } } }
