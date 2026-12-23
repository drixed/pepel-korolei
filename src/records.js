// Таблица рекордов испытания дня. Общего сервера нет: у каждого своя копия, при встрече игроки обмениваются строками
import { G, clamp } from './util.js';
import { dayNow } from './events.js';
import { NET } from './net.js';

const KEY = 'pepel-korolei-rec', KINDS = ['warrior', 'mage', 'rogue', 'hunter', 'necro'], KEEP = 7, MAX = 3000;
let T = null; const load = () => { if (T) return T; try { T = JSON.parse(localStorage.getItem(KEY)); } catch { /* пусто */ } if (!T || typeof T !== 'object' || !T.id) T = { id: Math.random().toString(36).slice(2, 10).padEnd(8, '0'), d: {} }; return T; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch { /* хранилище закрыто */ } };
const n = (v, a, b) => { v = Math.round(+v); return Number.isFinite(v) ? clamp(v, a, b) : null; };
// строка: [день, id, имя, класс, уровень, счёт, победа]
function put(r, mine) {
  if (!Array.isArray(r)) return 0; const t = load(), day = n(r[0], 0, 1e6), now = dayNow(), id = String(r[1]); if (day === null || day > now || day <= now - KEEP || !/^[a-z0-9]{8}$/.test(id) || (!mine && id === t.id)) return 0;
  const q = { id, n: String(r[2] ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').slice(0, 18) || 'Изгнанник', k: n(r[3], 0, 4), l: n(r[4], 1, 999), s: +r[5] > MAX ? null : n(r[5], 0, MAX), w: r[6] ? 1 : 0 }; if (q.k === null || q.l === null || q.s === null) return 0;
  const L = Array.isArray(t.d[day]) ? t.d[day] : (t.d[day] = []), o = L.find((x) => x.id === id); if (o && o.s >= q.s) return 0; if (o) Object.assign(o, q); else L.push(q); L.sort((a, b) => b.s - a.s); if (L.length > 50) L.length = 50; for (const k in t.d) if (+k <= now - KEEP) delete t.d[k]; return 1;
}
const wire = (d, r) => [d, r.id, r.n, r.k, r.l, r.s, r.w];
export const REC = {
  get id() { return load().id; }, kinds: KINDS, rows: (d) => load().d[d] || [], mine: (d) => REC.rows(d).find((r) => r.id === load().id),
  add(s, win) { const d = G.daily.d, p = G.player, up = put([d, load().id, NET.name || p.name, KINDS.indexOf(p.kind), p.lvl, Math.min(s, MAX), win], 1); if (up) { save(); REC.tell(); } return { up, at: REC.rows(d).findIndex((r) => r.id === load().id) + 1 }; },
  merge(L) { if (!Array.isArray(L)) return 0; let c = 0; for (const r of L.slice(0, 20)) c += put(r); if (c) { save(); G.ui?.dirty(); REC.tell(); } return c; },
  share() { const d = dayNow(), L = REC.rows(d).slice(0, 10), m = REC.mine(d); if (m && !L.includes(m)) L.push(m); return L.length ? L.map((r) => wire(d, r)) : null; },
  code() { const m = REC.mine(dayNow()); if (!m) return ''; return 'PEPEL-R-' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(wire(dayNow(), m))))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); },
  read(s) { const m = String(s).replace(/\s+/g, '').match(/PEPEL-R-([\w-]+)/); if (!m) throw Error('Это не код рекорда'); let r; try { r = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)))); } catch { throw Error('Код повреждён. Скопируйте его целиком'); } if (r?.[1] === load().id) throw Error('Это ваш собственный рекорд'); if (!REC.merge([r])) throw Error('Рекорд уже в таблице или старше недели'); },
  // страница Claude: все, кто её сейчас открыл, видят строки друг друга
  live: 0, async open() { if (REC.live) return; REC.live = 1; const l = await NET.lobby(); if (!l) return; try { l.onPeers(({ peers }) => { for (const p of peers || []) if (!p.isMe && p.presence?.r) REC.merge(p.presence.r); }); REC.live = 2; REC.room = l; REC.tell(1); G.ui?.dirty(); } catch { REC.live = 1; } },
  tell(force) { if (!REC.room) return; const s = JSON.stringify(REC.share()); if (!force && s === REC.last) return; REC.last = s; clearTimeout(REC.t); REC.t = setTimeout(() => Promise.resolve(REC.room.presence({ r: JSON.parse(s) })).catch(() => {}), 400); },
};
