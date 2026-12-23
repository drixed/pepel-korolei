// Охота на боссов: у каждого своя добыча, уровень угрозы и логово
import { G, R } from './util.js';
import { UNIQ, SETS, makeItem, setPiece } from './items.js';

export const RAID = 'malgor', RAIDL = 15, RAIDC = 3;
// босс: [этаж сюжета, логово, комплект, именные вещи]
export const HUNT = {
  howl: [1, 3, 'shade', ['Кровавая Клятва', 'Шёпот']], butcher: [2, 3, 'oath', ['Жатва Пустоши', 'Петля Висельника']], king: [3, 3, 'choir', ['Последний Рассвет', 'Венец Мертвеца']],
  sibyl: [4, 6, 'choir', ['Третий Глаз', 'Голос Могилы']], karn: [5, 3, 'oath', ['Приговор', 'Стена Плача', 'Саркофаг']], broodmother: [6, 6, 'shade', ['Саван Матриарха', 'Кожа Лжеца']],
  ignis: [7, 9, 'ash', ['Кольцо Погребального Костра', 'Слеза Очага']], hunter: [8, 6, 'chase', ['Последний Вздох', 'Шаг Бури']], overlord: [9, 9, 'ash', ['Уголёк Азарота', 'Сердце Зимы', 'Жадность']],
  malgor: [0, 9, '', UNIQ.filter((u) => u.raid).map((u) => u.n)],
};
export const rec = (p, t) => p.hunt[t] || { n: 0, t: 1 };
export const known = (p, t) => (t === RAID ? p.lvl >= RAIDL : rec(p, t).n > 0 || p.bosses.includes(HUNT[t][0]) || p.maxFloor > HUNT[t][0]);
export const huntLvl = (p, t, k) => (t === RAID ? Math.max(RAIDL, p.lvl) + 1 : p.lvl) + (k - 1) * 2;
export const cost = (t) => (t === RAID ? RAIDC : 1);
// главная вещь хозяина всегда из его списка
export function trophy(t, ml) { const h = HUNT[t]; if (!h) return makeItem(ml, { rar: 'unique' }); if (h[2] && R() < 0.35) return setPiece(ml, h[2]); return makeItem(ml, { rar: 'unique', name: R.pick(h[3]) }); }
export function trophies(ml) { const h = G.hunt; if (!h) return []; const raid = h.t === RAID, L = [], own = Object.keys(SETS).find((k) => SETS[k].kind === G.player.kind); for (let i = 0; i < (raid ? 2 : 0) + (R() < 0.25 + h.k * 0.1 ? 1 : 0); i++) L.push(setPiece(ml, raid ? own : HUNT[h.t][2])); return L; }
