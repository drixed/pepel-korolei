// Пати: связь между игроками, чужие герои и сообщения. Врагов считает хозяин, каждый игрок считает своего героя и свою добычу
import { G, R, TAU, clamp, angDiff, dist2 } from './util.js';
import { E } from './engine.js';
import { fx, COL } from './fx.js';
import { sound } from './audio.js';
import { Rig } from './anim.js';
import { heroProto } from './chars.js';
import { BASE } from './items.js';
import { SK } from './skills.js';
import * as C from './combat.js';
import { evBegin, evOpen, evEnd, strike, storm } from './events.js';
import { REC } from './records.js';
import { HUNT } from './hunt.js';

const VER = 3, MAXP = 4, CLS = { warrior: 1, mage: 1, rogue: 1, hunter: 1, necro: 1 };
export const NET = { on: false, host: false, id: 0, hostId: 0, code: '', name: '', wc: 0, tr: null, all: new Map(), kind: '' };
G.net = NET; G.peers = [];
const inbox = [], f2 = (v) => Math.round(v * 100) / 100, num = (v, a, b) => { v = +v; return Number.isFinite(v) ? clamp(v, a, b) : a; };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').slice(0, 18) || 'Изгнанник';

// новые враги копятся и уходят пачками, но всегда раньше остальных сообщений
const spQ = [], raw = (t, d, to) => NET.tr.emit([t, d, to || 0]), flushSp = () => { while (spQ.length) raw('sp', spQ.splice(0, 18)); };
NET.send = (t, d, to) => { if (!NET.on) return; if (t === 'sp' && !to) { spQ.push(...d); return; } flushSp(); raw(t, d, to); };

/* ── чужой герой ── */
class Peer {
  constructor(id) { Object.assign(this, { id, name: '…', kind: 'warrior', lvl: 1, x: 0, z: 0, r: 0.38, ry: 0, dead: 0, iv: 0, hp: 1, es: 0, wc: -9, buffs: {}, eq: {}, orbsOn: [], orbN: 0, S: {}, slow: 0, sp: 0, fwd: 1, jump: 0, rv: 0, seen: performance.now() }); }
  look(L) {
    if (!L || typeof L !== 'object') return; const s = (v) => (typeof v === 'string' && v.length < 24 ? v : null), q = { kind: CLS[L.kind] ? L.kind : 'warrior', weapon: BASE[L.weapon]?.s === 'weapon' ? L.weapon : undefined, weaponT: num(L.weaponT, 0, 3) | 0, off: BASE[L.off]?.s === 'off' ? L.off : undefined, offT: num(L.offT, 0, 3) | 0, helm: s(L.helm), body: s(L.body), bodyT: num(L.bodyT, 0, 3) | 0, gloves: s(L.gloves), boots: s(L.boots) };
    this.kind = q.kind; this.eq = { weapon: q.weapon ? { b: q.weapon } : null }; this.drop();
    try { this.rig = new Rig(heroProto(q), { rim: 0x1c4a38 }); } catch { this.rig = new Rig(heroProto({ kind: 'warrior', body: 'leather', bodyT: 0 }), { rim: 0x1c4a38 }); }
    this.rig.hero = 1; this.rig.style = q.weapon === 'staff' || q.weapon === 'bow' ? q.weapon : ['gsword', 'gaxe'].includes(q.weapon) ? 'two' : 'melee'; this.rig.root.visible = false; E.scene.add(this.rig.root);
  }
  drop() { if (!this.rig) return; E.scene.remove(this.rig.root); this.rig.mesh?.geometry.dispose(); this.rig.mesh?.skeleton?.dispose(); this.rig = null; }
  state(a) {
    this.seen = performance.now(); this.wc = a[0]; const x = num(a[1], 0, 400), z = num(a[2], 0, 400), o = this.n, act = C.ANN[a[6]] || '';
    if (!o || Math.hypot(x - this.x, z - this.z) > 7) { this.x = x; this.z = z; }
    this.n = { x, z, ry: num(a[3], -50, 50), act, at: num(a[7], 0, 1), dur: num(a[8], 0.05, 5) }; if (o && act && o.act === act && this.n.at < o.at && this.n.at > o.at - 0.2) this.n.at = o.at;
    this.sp = num(a[4], 0, 2); this.fwd = num(a[5], -1, 1); this.jump = num(a[9], 0, 4); this.hp = num(a[10], 0, 1); const f = a[11] | 0; this.iv = f & 1 ? 0.2 : 0;
    if (f & 2 && !this.dead) { this.dead = 0.001; this.rv = 0; sound('dead'); G.ui.toast(esc(this.name) + ' падает', 'Встаньте рядом, чтобы поднять', 'red'); } else if (!(f & 2) && this.dead) { this.dead = 0; if (this.rig) this.rig.fall = 0; }
    this.tuck = f & 4; this.spin = f & 8; this.cry = f & 16; this.lvl = num(a[12], 1, 999) | 0; this.es = num(a[13], 0, 1); this.orbN = num(a[14], 0, 9) | 0;
  }
  update(dt) {
    const g = this.rig, n = this.n; this.iv -= dt; if (!g || !n) return; const k = 1 - Math.exp(-15 * dt); this.x += (n.x - this.x) * k; this.z += (n.z - this.z) * k; this.ry += angDiff(this.ry, n.ry) * k; g.root.visible = true; g.root.position.set(this.x, this.jump, this.z);
    const st = { sp: this.sp, fwd: this.fwd, time: G.time }; g.roll = 0;
    if (this.dead) { this.dead += dt; st.dead = this.dead; st.sp = 0; } else {
      if (n.act) { n.at = Math.min(1, n.at + dt / n.dur); st.act = n.act; st.at = n.at; }
      if (this.spin) { this.sa = (this.sa || 0) + dt * 17; st.act = 'spin'; if ((this.sl = (this.sl || 0) - dt) <= 0) { this.sl = 0.3; fx.slash(this.x, this.z, this.sa, 2.6, [1.4, 1.4, 1.5], -1, 1.05, 3.1, 0.24); } }
      if (this.tuck) { this.rt = Math.min(1, (this.rt || 0) + dt / 0.28); st.tuck = 1; g.roll = this.rt * TAU; } else this.rt = 0;
    }
    g.root.rotation.y = this.spin && !this.dead ? this.sa : this.ry; g.update(dt, st);
    if (this.cry && R() < dt * 18) fx.A.add({ x: this.x + R() - 0.5, y: R() * 1.4, z: this.z + R() - 0.5, vy: 1.4, c: [3, 0.7, 0.2], s0: 0.12, s1: 0.02, life: 0.6, tile: 3 });
    for (let i = 0; i < this.orbN; i++) { const a = G.time * 3 + (i / this.orbN) * TAU; fx.A.add({ x: this.x + Math.cos(a) * 1.7, y: 1.3 + Math.sin(a * 2) * 0.2, z: this.z + Math.sin(a) * 1.7, c: COL.light, s0: 0.42, s1: 0.05, life: 0.16 }); }
    // поднять павшего: постоять рядом две секунды
    const p = G.player; if (this.dead && !p.dead && dist2(p, this) < 2.2) { this.rv += dt; if (R() < dt * 30) fx.A.add({ x: this.x + R() - 0.5, y: 0.2, z: this.z + R() - 0.5, vy: 1.6, c: COL.holy, s0: 0.14, s1: 0.02, life: 0.8 }); if (this.rv >= 2) { this.rv = 0; NET.send('rv', 1, this.id); } } else this.rv = Math.max(0, this.rv - dt);
  }
}
const need = (id) => { let p = NET.all.get(id); if (!p) { p = new Peer(id); NET.all.set(id, p); } return p; };
const live = () => { G.peers = [...NET.all.values()].filter((p) => p.wc === NET.wc && p.rig && p.n); for (const p of NET.all.values()) if (p.rig && !G.peers.includes(p)) p.rig.root.visible = false; };
const me = () => ({ v: VER, n: NET.name, l: G.player.lvl, L: C.lookOf(G.player) });
function meet(p, d) { const r = REC.share(); if (r) NET.send('rc', r, p.id); p.name = clean(d.n); p.lvl = num(d.l, 1, 999) | 0; p.look(d.L); G.ui.party(); }

/* ── сообщения. Всё, что пришло по сети, проверяется и ограничивается ── */
const FXN = new Set(['tele', 'wave', 'explode', 'slash', 'bolt', 'flat']), byId = (id) => G.enemies.find((e) => e.id === id);
const okFx = (a, d = 0) => (typeof a === 'number' ? Number.isFinite(a) && Math.abs(a) < 1000 : typeof a === 'string' ? a.length < 12 : a === null || typeof a === 'boolean' ? true : d < 3 && typeof a === 'object' && Object.values(a).length < 10 && Object.values(a).every((x) => okFx(x, d + 1)));
const boss = (p) => p.id === NET.hostId;
const H = {
  hi(p, d) {
    if (d.v !== VER) { if (NET.host) NET.send('no', 'У друга другая версия игры. Обновите страницу у обоих', p.id); return; }
    if (NET.host && NET.all.size > MAXP - 1) { NET.send('no', 'В отряде уже четыре героя', p.id); NET.all.delete(p.id); return; }
    meet(p, d); NET.send('me', me(), p.id); if (NET.host) { NET.sendWorld(p.id); G.ui.toast(esc(p.name) + ' в отряде', 'Врагов труднее убить, опыт получают все', 'gold'); sound('level'); }
  },
  me(p, d) { meet(p, d); },
  no(p, d) { if (!NET.host && !NET.joined) { NET.leave(1); G.ui.toast('Не удалось войти', esc(String(d).slice(0, 90)), 'red'); } },
  w(p, d) { if (NET.host || (NET.hostId && !boss(p))) return; NET.hostId = p.id; NET.joined = 1; NET.wc = d.c | 0; NET.go(num(d.f, 0, 9999) | 0, { net: { s: num(d.s, 0, 2 ** 32), cor: num(d.cor, 0, 10) | 0, tp: num(d.tp, 0, 9999) | 0, from: num(d.from, 0, 2) | 0, rift: d.rift ? { k: num(d.rift.k, 1, 999) | 0, p: num(d.rift.p, 0, 1), t: num(d.rift.t, -9999, 9999) } : 0, br: Array.isArray(d.br) ? d.br.slice(0, 900) : [], off: d.off, ex: d.ex, hunt: d.h && Object.hasOwn(HUNT, d.h.t) ? { t: d.h.t, k: num(d.h.k, 1, 99) | 0, lv: num(d.h.lv, 1, 999) | 0, done: d.h.done ? 1 : 0 } : 0, land: d.ld ? 1 : 0, eo: Array.isArray(d.eo) ? d.eo.slice(0, 9) : [] } }); },
  ask(p, d) { if (NET.host) NET.travel(num(d.f, 0, 9999) | 0, { from: num(d.from, 0, 2) | 0, cor: num(d.cor, 0, 10) | 0, rift: d.rift ? num(d.rift, 1, 999) | 0 : 0, land: d.land ? 1 : 0, tp: num(d.tp, 0, 9999) | 0 }); },
  sp(p, d) { if (!boss(p) || !Array.isArray(d)) return; for (const a of d.slice(0, 60)) if (Array.isArray(a) && G.enemies.length < 700) C.fromDesc(a); },
  k(p, id) { if (!boss(p)) return; const e = byId(id); if (e && !e.dead) { e.hp = 0; C.kill(e); } },
  ht(p, d) { if (!NET.host || !Array.isArray(d)) return; const e = byId(d[0]); if (!e || e.dead || e.inv > 0) return; const h = {}; for (const k of ['v', 'ig', 'ch', 'fr', 'sh', 'bl', 'st', 'sg', 'kx', 'kz']) if (d[1]?.[k] !== undefined) h[k] = num(d[1][k], k === 'kx' || k === 'kz' ? -30 : 0, 1e9); h.v ||= 0; if (d[2] && e.rar < 3) h.v = e.hp + 1; C.affect(e, h); },
  h(p, d) { if (boss(p) && C.hurt(num(d[0], 0, 1e7), COL[d[1]] ? d[1] : 'phys', byId(d[2]), { area: d[3] }) && d[4]) G.player.slow = 2; },
  pj(p, d) { if (boss(p) && ['fire', 'dark', 'poison', 'ice', 'arrow'].includes(d.k)) C.proj({ x: num(d.x, 0, 400), z: num(d.z, 0, 400), ry: num(d.ry, -99, 99), sp: num(d.sp, 1, 40), r: num(d.r, 0.05, 2), life: num(d.life, 0.1, 6), k: d.k, el: COL[d.el] ? d.el : 'phys', foe: 1, dmg: num(d.dmg, 0, 1e7), src: byId(d.src), pool: d.pool ? 1 : 0, home: num(d.home || 0, 0, 5), tg: d.tg }); },
  zn(p, d) { if (boss(p)) C.addZone({ x: num(d.x, 0, 400), z: num(d.z, 0, 400), r: num(d.r, 0.1, 12), t: 0, dur: num(d.dur, 0.1, 9), dmg: num(d.dmg, 0, 1e7), tick: 0.3, el: COL[d.el] ? d.el : 'fire', ...(d.ring ? { ring: 1, sp: num(d.sp, 1, 20) } : { foe: 1 }) }); },
  st(p, d) { if (boss(p)) C.fallStar(num(d[0], 0, 400), num(d[1], 0, 400), num(d[2], 0.1, 4), () => {}, num(d[3], 0.1, 3)); },
  fx(p, d) { if (!boss(p) || !FXN.has(d[0]) || !Array.isArray(d[1]) || !okFx(d[1])) return; if (d[0] === 'flat' && !['rune', 'glow', 'wave'].includes(d[1][0])) return; fx[d[0]](...d[1].map((x) => x ?? undefined)); },
  sn(p, d) { if (boss(p)) sound(String(d[0]), 0, 0, num(d[1], 0.2, 3)); },
  b(p, i) { if (p.wc === NET.wc) C.breakAt(i | 0, 0); },
  c(p, d) {
    const [id, x, z, ry, ax, az, k, s] = d; if (!Object.hasOwn(SK, id) || !p.rig || p.wc !== NET.wc || !s) return; p.ry = num(ry, -99, 99); p.x = num(x, 0, 400); p.z = num(z, 0, 400);
    const S = { ghost: 1, id, d: SK[id], dmg: {}, area: num(s.area, 0.2, 5), proj: num(s.proj, 0, 9) | 0, chain: num(s.chain, -4, 20) | 0, xF: +s.xF || 0, xC: +s.xC || 0, xL: +s.xL || 0, burn: s.burn ? 1 : 0, target: s.target ? 1 : 0, dur: num(s.dur || 1, 1, 3), leech: 0, speed: 1 };
    C.castHit(p, { id, s: S, aim: { x: num(ax, 0, 400), z: num(az, 0, 400) }, k: num(k, 0, 3) | 0 }); p.orbsOn = [];
    if (id === 'cry' && dist2(p, G.player) < 12 && !G.player.dead) { G.player.buffs.cry = 8 * S.dur; G.player.cache = {}; }
  },
  l(p, d) { if (p.rig && p.wc === NET.wc) C.landLeap({ x: num(d[0], 0, 400), z: num(d[1], 0, 400), buffs: {}, S: {} }, { s: { ghost: 1, dmg: {}, area: num(d[2]?.area, 0.2, 5), burn: d[2]?.burn } }); },
  lk(p, d) { p.look(d); },
  rv(p) { const q = G.player; if (!q.dead) return; q.dead = 0; q.rig.fall = 0; q.hp = q.S.maxLife * 0.5; q.mp = Math.max(q.mp, q.S.maxMana * 0.5); q.iv = 2; G.ui.revived(); G.ui.toast('Вас поднимает ' + esc(p.name), 'Две секунды вы неуязвимы', 'gold'); sound('level'); fx.wave(q.x, q.z, 5, COL.holy, 0.8); },
  bw(p, id) { const e = byId(id); if (boss(p) && e && !e.boss) C.bossWake(e); }, bl(p, id) { const e = byId(id); if (boss(p) && e && !e.dead) C.bossRest(e); }, bp(p, d) { const e = byId(d[0]); if (boss(p) && e) C.phaseUp(e, num(d[1], 1, 3) | 0); }, bs(p, id) { const e = byId(id); if (boss(p) && e) { e.stunT = 3.6; C.stunned(e); } },
  al(p, n) { if (boss(p)) C.altarWave(num(n, 1, 9) | 0); }, ala() { if (NET.host) NET.altar(); }, alo(p) { if (boss(p)) NET.altarOff(); }, am(p) { if (boss(p)) C.ambushFx(); },
  eva(p, i) { if (NET.host && p.wc === NET.wc) evBegin(i | 0); },
  ev(p, d) { if (!boss(p) || !Array.isArray(d)) return; const i = d[0] | 0; if (d[1] === 1 || d[1] === 2) { if (G.evt?.i === i) evEnd(d[1] === 1, num(d[2], 0, 200) | 0); } else { const v = G.world.events[i]; if (d[1] === 3 && v) v.off = 0; evOpen(i, num(d[2], 0, 1), num(d[3], 0, 120)); } },
  ep(p, d) { if (boss(p) && G.evt) { G.evt.p = num(d[0], 0, 1); G.evt.t = num(d[1], 0, 120); } },
  wx(p, d) { if (!boss(p) || !G.world.land) return; if (d[0] === 2) storm(num(d[1], 0, 20)); else strike(num(d[1], 0, 400), num(d[2], 0, 400), d[0] === 1); },
  rm(p, i) { if (boss(p)) C.raidMsg(i | 0); },
  rc(p, d) { REC.merge(d); },
  esc(p, id) { const e = byId(id); if (boss(p) && e) C.escape(e); },
  ri(p, d) { if (boss(p) && G.rift) { G.rift.p = num(d[0], 0, 1); G.rift.t = num(d[1], -9999, 9999); } },
  bye(p, id) { if (boss(p)) gone(String(id)); },
  ch(p, t) { G.ui.chat(p.name, String(t).slice(0, 140)); sound('ui'); },
  pg(p, d) { if (p.wc === NET.wc) ping(num(d[0], 0, 400), num(d[1], 0, 400), p.name); },
};
export function ping(x, z, who) { fx.flat('rune', x, z, 1.8, 1.8, 0, [0.4, 2, 1.2], 3); fx.wave(x, z, 3, [0.5, 2.4, 1.4], 0.7); G.pings = (G.pings || []).filter((q) => q.who !== who); G.pings.push({ x, z, who, t: G.time + 5 }); sound('rare'); }

/* ── состояние мира и пересылка ── */
NET.sendWorld = (to, from = 0) => { const w = G.world; if (!to) spQ.length = 0; NET.send('w', { c: NET.wc, f: G.floor, s: w.seed, from, cor: G.cor || 0, tp: G.tp || 0, rift: G.rift ? { k: G.rift.k, p: G.rift.p, t: G.rift.t } : 0, br: w.breaks.map((b, i) => (b.dead ? i : -1)).filter((i) => i >= 0).slice(0, 300), off: w.inter.some((i) => i.type === 'shrine' && i.off) ? 1 : 0, ex: G.exitOpen ? 1 : 0, ld: G.land ? 1 : 0, h: G.hunt || 0, eo: w.events.filter((v) => v.off).map((v) => v.i) }, to); if (G.evt) raw('ev', [G.evt.i, 3, G.evt.p, G.evt.t], to); spQ.length = 0; const o = to && NET.all.get(to)?.n ? NET.all.get(to) : w.start, L = G.enemies.filter((e) => !e.dead).sort((a, b) => (b.rar === 3) - (a.rar === 3) || dist2(a, o) - dist2(b, o)).map((e) => C.desc(e)); for (let i = 0; i < L.length; i += 18) raw('sp', L.slice(i, i + 18), to); };
const b36 = (v) => Math.round(v).toString(36);
function packE() {
  const all = C.party(), L = []; for (const e of G.enemies) if (!e.dead && (e.awake || e.roam)) { let d = 1e9; for (const p of all) d = Math.min(d, dist2(e, p)); if (d < 34 || e.rar === 3) L.push([e.rar === 3 ? -1 : d, e]); } L.sort((a, b) => a[0] - b[0]); let s = '';
  for (const [, e] of L.slice(0, 110)) {
    const A = e.act, f = (e.frz > 0 ? 1 : 0) | (e.chill > 0 ? 2 : 0) | (e.ignT > 0 ? 4 : 0) | (e.shock > 0 ? 8 : 0) | (e.stunT > 0 ? 16 : 0) | (e.stag > 0 ? 32 : 0) | (A?.br ? 64 : 0) | (e.inv > 0 ? 128 : 0), q = [b36(e.id), b36(e.x * 20), b36(e.z * 20), b36((((e.ry % TAU) + TAU) % TAU) * 20), b36(Math.max(1, (e.hp / e.max) * 1000)), b36(f)];
    if (A || e.jump > 0.05 || e.rar === 3) q.push(b36(A ? Math.max(0, C.ANN.indexOf(A.an)) : 0), b36(A ? clamp(A.t, 0, 1) * 40 : 0), b36(A ? A.dur * 20 : 20), b36(Math.max(0, e.jump || 0) * 10), b36(e.stun || 0)); s += (s ? '|' : '') + q.join(' '); if (s.length > (NET.tr.lim || 1500)) break;
  } return s;
}
function readE(s) {
  if (typeof s !== 'string' || !s || s.length > 9000) return; const M = new Map(G.enemies.map((e) => [e.id, e]));
  for (const q of s.split('|')) {
    const a = q.split(' ').map((v) => parseInt(v, 36)); if (a.length < 6 || a.some((v) => !Number.isFinite(v))) continue; const e = M.get(a[0]); if (!e || e.dead) continue; const f = a[5], act = C.ANN[a[6]] || '', o = e.nt; let at = (a[7] || 0) / 40; if (o && act && o.act === act && at < o.at && at > o.at - 0.25) at = o.at; e.awake = true;
    e.nt = { x: a[1] / 20, z: a[2] / 20, ry: a[3] / 20, act, at, dur: Math.max(0.05, (a[8] || 20) / 20), jump: (a[9] || 0) / 10, stun: f & 16, stag: f & 32, br: f & 64 }; const hp = Math.max(0.001, a[4] / 1000) * e.max; e.hp = e.seen && G.time - e.seen < 0.35 ? Math.min(e.hp, hp) : hp;
    if (e.rar === 3) e.stun = a[10] || 0; if (f & 1) e.frz = Math.max(e.frz, 0.3); else if (e.frz > 0.3) e.frz = 0; if (f & 2) e.chill = Math.max(e.chill, 0.3); if (f & 4) e.ignT = Math.max(e.ignT, 0.3); if (f & 8) e.shock = Math.max(e.shock, 0.3); if (f & 128) e.inv = 0.2;
  }
}
let stT = 0, rfT = 0;
NET.tick = (dt) => {
  if (!NET.on) return; NET.pump(); if (!NET.on) return; live(); for (const p of G.peers) p.update(dt); if ((stT -= dt) > 0 || G.busy || !G.world) return; stT = 1 / 18; flushSp(); const p = G.player, a = p.act, s = p.anim || {}, sw = a && a.an !== 'spin', now = performance.now();
  NET.tr.state({ p: [NET.wc, f2(p.x), f2(p.z), f2(p.ry), f2(s.sp || 0), f2(s.fwd ?? 1), sw ? Math.max(0, C.ANN.indexOf(a.an)) : 0, sw ? f2(clamp(a.t / a.dur, 0, 1)) : 0, sw ? f2(Math.min(a.dur, 5)) : 1, f2(Math.max(0, p.jump || 0)), f2(p.hp / p.S.maxLife), (p.iv > 0 ? 1 : 0) | (p.dead ? 2 : 0) | (p.roll ? 4 : 0) | (a?.an === 'spin' ? 8 : 0) | (p.buffs.cry > 0 ? 16 : 0), p.lvl, p.S.maxES ? f2(clamp(p.es / p.S.maxES, 0, 1)) : 0, p.buffs.orbs > 0 ? p.orbsOn.length : 0], e: NET.host ? packE() : undefined, w: NET.wc });
  for (const q of [...NET.all.values()]) if (now - q.seen > 25000) gone(q.id); if (NET.host && G.rift && (rfT -= 1 / 18) <= 0) { rfT = 1; NET.send('ri', [f2(G.rift.p), f2(G.rift.t)]); }
};
NET.pump = () => { while (NET.on && inbox.length && !G.busy) { const [from, m] = inbox.shift(); if (!Object.hasOwn(H, m[0])) continue; if (!NET.all.has(from) && !['hi', 'me', 'w', 'no'].includes(m[0])) continue; try { H[m[0]](need(from), m[1]); } catch (e) { console.warn('пати', m[0], e); } } };
const cb = {
  msg(from, m) { if (Array.isArray(m) && (!m[2] || m[2] === NET.id) && inbox.length < 6000) inbox.push([from, m]); },
  state(from, s) { const p = NET.all.get(from); if (!p || !s) return; if (Array.isArray(s.p)) p.state(s.p); if (from === NET.hostId && s.w === NET.wc && !NET.host && !G.busy) readE(s.e); },
  gone(id) { gone(id); }, open() { NET.send('hi', me()); G.ui.party(); }, fail(t) { if (NET.on) { NET.leave(1); G.ui.toast('Связь потеряна', t || 'Дальше вы играете один', 'red'); } },
};
const takeOver = () => { NET.host = true; for (const e of G.enemies) { e.act = null; e.jump = 0; e.cd = 0.5; e.nt = null; } };
function gone(id) {
  const p = NET.all.get(id); if (!p) return; p.drop(); NET.all.delete(id); live(); G.ui.toast(esc(p.name) + ' вне отряда', 'Связь закрыта'); G.ui.party(); if (id !== NET.hostId || NET.host) return;
  if (NET.kind === 'rtc') return cb.fail('Лидер вышел. Дальше вы играете один'); NET.hostId = [NET.id, ...NET.all.keys()].sort()[0]; if (NET.hostId === NET.id) { takeOver(); G.ui.toast('Теперь отряд ведёте вы', '', 'gold'); }
}
NET.leave = (quiet) => { if (!NET.on) return; if (!NET.host) takeOver(); NET.on = NET.host = false; NET.joined = 0; try { NET.tr.close(); } catch { /* уже закрыто */ } NET.tr = null; for (const p of NET.all.values()) p.drop(); NET.all.clear(); G.peers = []; inbox.length = spQ.length = 0; NET.code = ''; NET.hash(1); if (!quiet) G.ui.toast('Вы вышли из отряда', 'Дальше вы идёте один'); G.ui.party(); };
const begin = (tr, id, host, kind) => { Object.assign(NET, { tr, id, host, hostId: host ? id : 0, on: true, kind, joined: host ? 1 : 0 }); NET.wc = host ? NET.wc + 1 : -1; inbox.length = spQ.length = 0; G.ui.party(); };

// удары врагов хозяин показывает остальным
export function hookFx() { let deep = 0; for (const n of FXN) { const o = fx[n]; fx[n] = function (...a) { if (!deep && NET.host && C.inFoe()) NET.send('fx', [n, JSON.parse(JSON.stringify(a, (k, v) => (typeof v === 'number' ? f2(v) : v)))]); deep++; try { return o.apply(fx, a); } finally { deep--; } }; } }

/* ── связь 1: комната страницы Claude. Всё идёт через присутствие: писать туда может каждый, кого впустили ── */
const enc = new TextEncoder(), len = (o) => enc.encode(JSON.stringify(o)).length, wait = (ms) => new Promise((r) => setTimeout(r, ms));
let lobby; NET.lobby = async () => { if (lobby !== undefined) return lobby; let l = null; try { const c = window.claude; if (c?.use) l = await Promise.race([c.use('room'), wait(9000)]); } catch { l = null; } return (lobby = l || null); };
NET.roomOk = async () => { const l = await NET.lobby(); if (!l) return false; for (let i = 0; i < 40; i++) { if (l.peers().some((p) => p.sameTab)) return true; await wait(100); } return false; };
async function roomTr(code) {
  const l = await NET.lobby(); if (!l) throw Error('Комнаты здесь недоступны'); const room = await l.join('pepel-' + code.toLowerCase()); let seq = 0, out = [], st = null, dirty = 0, dead = 0, id; const last = {}, ack = {}, seen = {}, known = new Set();
  for (let i = 0; i < 60 && !(id = room.peers().find((p) => p.sameTab)?.peer); i++) await wait(100); if (!id) { room.leave().catch(() => {}); throw Error('Сервер не отвечает, попробуйте ещё раз'); }
  const read = (p) => { const s = p.presence; if (p.sameTab || !s || s.g !== 'pepel') return; known.add(p.peer); if (Array.isArray(s.q)) for (const q of s.q) if (Array.isArray(q) && (last[p.peer] === undefined || q[0] > last[p.peer])) { last[p.peer] = ack[p.peer] = q[0]; dirty = 1; cb.msg(p.peer, q[1]); } if (s.s && s.n !== seen[p.peer]) { seen[p.peer] = s.n; cb.state(p.peer, s.s); } };
  let n = 0; const push = () => {
    if (dead) return; const L = room.peers().filter((p) => !p.sameTab && p.presence?.g === 'pepel'); if (L.length) { const m = Math.min(...L.map((p) => p.presence.ak?.[id] ?? -1)); while (out.length && out[0][0] <= m) out.shift(); } else if (out.length > 4) out.splice(0, out.length - 4);
    if (out.length > 900) out.splice(0, out.length - 900); const q = []; let size = 0; for (const o of out) { const k = len(o); if (q.length && size + k > 1600) break; q.push(o); size += k; } dirty = 0; room.presence({ g: 'pepel', q, ak: { ...ack }, s: st, n: ++n }).catch(() => {});
  };
  room.onPeers((c) => { for (const p of [...c.joined, ...c.updated]) read(p); for (const p of c.left) { known.delete(p.peer); delete last[p.peer]; delete ack[p.peer]; cb.gone(p.peer); } }, () => cb.fail()); for (const p of room.peers()) read(p); push(); const iv = setInterval(() => dirty && push(), 50);
  return { id, lim: 1200, others: () => known.size, emit(m) { out.push([++seq, m]); dirty = 1; }, state(s) { st = s; dirty = 1; }, close() { dead = 1; clearInterval(iv); room.leave().catch(() => {}); lobby?.presence({ pt: null }).catch(() => {}); } };
}
const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[(Math.random() * 31) | 0]).join('');
const noDay = () => { if (G.daily) throw Error('Сначала закончите испытание дня: оно рассчитано на одного'); };
NET.createRoom = async () => { noDay(); const c = newCode(), tr = await roomTr(c); begin(tr, tr.id, true, 'room'); NET.code = c; G.ui.party(); };
NET.joinCode = async (s) => { noDay(); const c = String(s).trim().toUpperCase().match(/([A-Z0-9]+)\/?$/)?.[1] || ''; if (c.length === 6) return joinLink(c); if (c.length !== 5) throw Error('Вставьте ссылку друга или его код целиком'); if (!(await NET.lobby())) throw Error('Это код со страницы Claude. Откройте игру там же, где друг'); const tr = await roomTr(c); for (let i = 0; i < 50 && !tr.others(); i++) await wait(100); if (!tr.others()) { tr.close(); throw Error('Отряд с таким кодом не найден'); } begin(tr, tr.id, false, 'room'); NET.code = c; cb.open(); };

/* ── связь 2: браузеры напрямую (WebRTC). Находят друг друга по короткой ссылке, а запасной путь пересылает коды вручную ── */
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const zip = async (s, un) => new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(un ? new DecompressionStream('deflate-raw') : new CompressionStream('deflate-raw'))).arrayBuffer());
const toCode = async (t, sdp) => { let b = ''; for (const c of await zip(sdp)) b += String.fromCharCode(c); return `PEPEL-${t}-` + btoa(b).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); };
const fromCode = async (t, s) => { const m = String(s).replace(/\s+/g, '').match(/PEPEL-([AB])-([\w-]+)/); if (!m) throw Error('Это не похоже на код игры. Скопируйте его целиком'); if (m[1] !== t) throw Error(t === 'A' ? 'Это ответ, а здесь нужно приглашение лидера' : 'Это приглашение, а здесь нужен ответ друга'); try { const u = Uint8Array.from(atob(m[2].replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)); return new TextDecoder().decode(await zip(u, 1)); } catch { throw Error('Код повреждён. Скопируйте его целиком'); } };
const gather = (pc) => new Promise((r) => { if (pc.iceGatheringState === 'complete') return r(); setTimeout(r, 3500); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()); });
function rtcTr(host) {
  const L = new Map(), self = 'p' + Math.random().toString(36).slice(2, 10), tx = (c, ch, s) => { if (ch.readyState === 'open' && (c !== 's' || ch.bufferedAmount < 60000)) ch.send(s); };
  const tr = { id: self, lim: 6000, pend: null, emit(m) { const s = JSON.stringify([self, m]), q = host && m[2] ? L.get(m[2]) : null; if (q) tx('m', q.m, s); else if (!(host && m[2])) for (const o of L.values()) tx('m', o.m, s); }, state(o) { const s = JSON.stringify([self, o]); for (const q of L.values()) tx('s', q.s, s); }, close() { for (const q of L.values()) { q.end = 1; q.pc.close(); } L.clear(); tr.hang?.(); if (tr.pend) { tr.pend.end = 1; tr.pend.pc.close(); tr.pend = null; } } };
  const wire = (o) => { // у каждого гостя свой канал с лидером, лидер пересылает сообщения остальным
    const got = (k) => (e) => { let d; try { d = JSON.parse(e.data); } catch { return; } if (!Array.isArray(d)) return; if (host) { if (!o.id) { if (k !== 'm' || !/^p\w{4,10}$/.test(d[0]) || L.has(d[0])) return; o.id = d[0]; L.set(o.id, o); if (tr.pend === o) tr.pend = null; G.ui.party(); } if (d[0] !== o.id) return; const to = k === 'm' ? d[1]?.[2] : 0; for (const q of L.values()) if (q !== o && (!to || to === q.id)) tx(k, q[k], e.data); if (to && to !== self) return; } if (k === 'm') cb.msg(d[0], d[1]); else cb.state(d[0], d[1]); };
    o.m.onmessage = got('m'); o.s.onmessage = got('s'); const end = () => { if (o.end) return; o.end = 1; if (o.fail) return o.fail(); if (!host) return cb.fail('Лидер вышел или пропала связь'); if (o.id && L.delete(o.id)) { cb.gone(o.id); tr.emit(['bye', o.id]); } }; o.m.onclose = end; o.pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(o.pc.connectionState)) end(); };
    if (!host) { const up = () => { if (!L.size) { L.set('h', o); if (o.ready) o.ready(); else cb.open(); } }; o.m.onopen = up; if (o.m.readyState === 'open') up(); }
  };
  tr.invite = async () => { if (tr.pend) { tr.pend.end = 1; tr.pend.pc.close(); } const pc = new RTCPeerConnection(ICE), o = { pc, m: pc.createDataChannel('m'), s: pc.createDataChannel('s', { ordered: false, maxRetransmits: 0 }) }; wire(o); await pc.setLocalDescription(await pc.createOffer()); await gather(pc); tr.pend = o; return toCode('A', pc.localDescription.sdp); };
  tr.accept = async (code) => { if (!tr.pend) throw Error('Сначала создайте приглашение'); await tr.pend.pc.setRemoteDescription({ type: 'answer', sdp: await fromCode('B', code) }); };
  tr.answer = async (code) => { const sdp = await fromCode('A', code), pc = new RTCPeerConnection(ICE), o = { pc }; tr.pend = o; pc.ondatachannel = (e) => { o[e.channel.label] = e.channel; if (o.m && o.s) wire(o); }; await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gather(pc); return toCode('B', pc.localDescription.sdp); };
  // лидер ждёт гостей под своим кодом: гость присылает описание связи, лидер отвечает, дальше сервис не нужен
  tr.listen = async (code) => {
    const token = rnd(12), id = PID + code; let ws, stop = 0, wait = 0;
    const offer = async (m) => { const q = m.payload, sdp = q?.sdp?.sdp; if (m.type !== 'OFFER' || typeof sdp !== 'string' || sdp.length > 20000 || wait > 5) return; wait++; const pc = new RTCPeerConnection(ICE), o = { pc }, to = ws; const drop = () => { if (!o.id) { o.end = 1; pc.close(); } }; pc.ondatachannel = (e) => { o[e.channel.label] = e.channel; if (o.m && o.s) wire(o); }; try { await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gather(pc); say(to, 'ANSWER', m.src, pc, q.connectionId); setTimeout(drop, 25000); } catch { drop(); } wait--; };
    const up = async () => { ws = await dial(id, token, offer); if (stop) return ws.close(); ws.addEventListener('close', () => stop || setTimeout(again, 2000)); }, again = () => stop || up().catch(() => setTimeout(again, 8000));
    tr.hang = () => { stop = 1; ws?.close(); }; await up();
  };
  tr.join = async (code) => {
    const pc = new RTCPeerConnection(ICE), o = { pc, m: pc.createDataChannel('m'), s: pc.createDataChannel('s', { ordered: false, maxRetransmits: 0 }) }; let ws, t;
    try {
      const open = new Promise((ok, no) => { o.ready = ok; o.fail = () => no(Error(FAR)); }); open.catch(() => {}); tr.pend = o; wire(o); await pc.setLocalDescription(await pc.createOffer()); const got = Promise.withResolvers ? Promise.withResolvers() : (() => { const d = {}; d.promise = new Promise((a, b) => { d.resolve = a; d.reject = b; }); return d; })(); got.promise.catch(() => {});
      [ws] = await Promise.all([dial('pk' + rnd(14), rnd(12), (m) => { if (m.type === 'ANSWER') got.resolve(m.payload?.sdp?.sdp); else if (m.type === 'EXPIRE') got.reject(Error('Отряд не найден. Друг должен быть в игре, а ссылка свежей')); }), gather(pc)]);
      say(ws, 'OFFER', PID + code, pc, 'dc_' + rnd(10)); const late = (ms, s) => new Promise((_, no) => (t = setTimeout(() => no(Error(s)), ms)));
      const sdp = await Promise.race([got.promise, late(15000, 'Лидер не отвечает. Попросите его открыть вкладку с игрой')]); clearTimeout(t); await pc.setRemoteDescription({ type: 'answer', sdp: String(sdp) }); await Promise.race([open, late(20000, FAR)]); o.ready = o.fail = null; tr.pend = null;
    } catch (e) { o.end = 1; pc.close(); tr.pend = null; throw e; } finally { clearTimeout(t); ws?.close(); }
  };
  return tr;
}
/* сервис знакомства PeerJS: передаёт два коротких сообщения, сама игра через него не идёт */
const PID = 'pepel-korolei-', SITE = 'https://drixed.github.io/pepel-korolei/', FAR = 'Сети не дают браузерам соединиться напрямую. Попробуйте другую сеть, например раздачу с телефона';
const rnd = (n, abc = 'abcdefghijklmnopqrstuvwxyz0123456789') => Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => abc[v % abc.length]).join('');
const say = (ws, type, dst, pc, cid) => { if (ws.readyState === 1) ws.send(JSON.stringify({ type, dst, payload: { sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp }, type: 'data', connectionId: cid, label: cid, reliable: true, serialization: 'binary', browser: 'chrome' } })); };
const dial = (id, token, on) => new Promise((ok, no) => {
  const bad = () => no(Error('Сервис приглашений не отвечает. Попробуйте ещё раз или запасной способ ниже')); let ws, iv; try { ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${id}&token=${token}&version=1.5.5`); } catch { return bad(); }
  const t = setTimeout(() => { bad(); ws.close(); }, 9000); ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { clearTimeout(t); iv = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000); ok(ws); } else if (m.type === 'ID-TAKEN') no(Object.assign(Error('Код занят'), { taken: 1 })); else on(m); }; ws.onclose = () => { clearTimeout(t); clearInterval(iv); bad(); };
});
NET.create = async () => { if (await NET.lobby()) return NET.createRoom(); rtcOk(); noDay(); const tr = NET.on ? NET.tr : rtcTr(true); let c; for (let i = 0; ; i++) { c = rnd(6, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'); try { await tr.listen(c); break; } catch (e) { if (!e.taken || i > 3) { throw e; } } } if (!NET.on) begin(tr, tr.id, true, 'rtc'); NET.code = c; G.ui.party(); };
const joinLink = async (c) => { rtcOk(); const tr = rtcTr(false); await tr.join(c); begin(tr, tr.id, false, 'rtc'); NET.code = c; cb.open(); };
NET.link = () => (/^https?:$/.test(location.protocol) && !window.claude ? location.origin + location.pathname : SITE) + '#' + NET.code;
// код отряда из адреса страницы. Он остаётся там, чтобы после обновления страницы можно было вернуться
NET.hash = (clear) => { const c = location.hash.match(/^#([A-Za-z0-9]{6})$/)?.[1]; if (c && clear) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* не везде можно */ } return c?.toUpperCase() || ''; };
const rtcOk = () => { if (!window.RTCPeerConnection) throw Error('Этот браузер не даёт соединиться напрямую'); };
NET.rtcInvite = async () => { rtcOk(); noDay(); if (NET.on) return NET.tr.invite(); const tr = rtcTr(true), c = await tr.invite(); begin(tr, tr.id, true, 'rtc'); return c; };
NET.rtcAccept = (c) => NET.tr.accept(c);
NET.rtcAnswer = async (c) => { rtcOk(); noDay(); const tr = rtcTr(false), a = await tr.answer(c); begin(tr, tr.id, false, 'rtc'); return a; };
