// Умения, камни поддержки и расчёт характеристик
import { STAT, BASE, upK, modV, runeStat, SETS } from './items.js';
export const SK = {
  strike: { n: 'Рассечение', d: 'Серия из трёх широких ударов. Третий наносит на 60% больше урона.', atk: 1, mult: 1, cost: 0, el: 'phys', c: '#d8c8a8', tags: 'Атака, Область' },
  quake: { n: 'Раскол Земли', d: 'Обрушивает оружие на землю, и разлом бьёт всех перед вами.', atk: 1, mult: 2.1, cost: 9, el: 'phys', c: '#e0a050', tags: 'Атака, Область', stun: 2.2 },
  whirl: { n: 'Вихрь Клинков', d: 'Удерживайте, чтобы вращаться и двигаться, кромсая всех вокруг.', atk: 1, mult: 0.62, cost: 3, el: 'phys', c: '#e8e8f0', tags: 'Атака, Поддерживаемое', ch: 1 },
  leap: { n: 'Прыжок Титана', d: 'Прыжок к цели с ударом о землю при приземлении.', atk: 1, mult: 2.4, cost: 12, cd: 2.6, el: 'phys', c: '#d08a4a', tags: 'Атака, Перемещение', stun: 2 },
  cry: { n: 'Боевой Клич', d: 'На 8 секунд: +35% урона, +15% скорости. Лечит 12% здоровья и пугает врагов.', cost: 10, cd: 13, el: 'phys', c: '#ff7a5a', tags: 'Усиление', base: 0 },
  fireball: { n: 'Огненный Шар', d: 'Взрывается при попадании и поджигает врагов.', base: 11, cost: 7, el: 'fire', c: '#ff8a30', tags: 'Чары, Снаряд, Огонь', proj: 1 },
  nova: { n: 'Кольцо Льда', d: 'Волна холода вокруг вас. Замораживает врагов.', base: 12, cost: 13, cd: 1.8, el: 'cold', c: '#7ad0ff', tags: 'Чары, Область, Холод' },
  chain: { n: 'Цепная Молния', d: 'Разряд перескакивает между врагами и вызывает шок.', base: 9, cost: 9, el: 'light', c: '#b0c8ff', tags: 'Чары, Молния, Цепь' },
  spear: { n: 'Костяное Копьё', d: 'Копьё пронзает всех на своём пути.', base: 14, cost: 8, el: 'phys', c: '#e0d2a8', tags: 'Чары, Снаряд', proj: 1 },
  blink: { n: 'Шаг Тени', d: 'Мгновенно переносит к курсору. Холод сковывает врагов в точке ухода.', base: 8, cost: 10, cd: 3, el: 'cold', c: '#9a7aff', tags: 'Чары, Перемещение, Холод' },
  orbs: { n: 'Сферы Грозы', d: 'Три сферы 12 секунд кружат рядом и бьют врагов молнией.', base: 5.5, cost: 18, cd: 6, el: 'light', c: '#7ab4ff', tags: 'Чары, Молния' },
  meteor: { n: 'Падающая Звезда', d: 'Метеорит обрушивается на цель и оставляет горящую землю.', base: 46, cost: 28, cd: 5.5, el: 'fire', c: '#ff5a20', tags: 'Чары, Область, Огонь', stun: 3 },
  shot: { n: 'Меткий Выстрел', d: 'Стрела пробивает двух врагов насквозь. Нужен лук.', atk: 1, mult: 1.45, cost: 0, el: 'phys', c: '#b8d890', tags: 'Атака, Снаряд, Лук', bow: 1 },
  volley: { n: 'Веер Стрел', d: 'Пять стрел веером. Вплотную бьёт сильнее всего. Нужен лук.', atk: 1, mult: 0.95, cost: 7, el: 'phys', c: '#90d870', tags: 'Атака, Снаряд, Лук', bow: 1 },
  rain: { n: 'Дождь Стрел', d: 'Полторы секунды стрелы сыплются на область у курсора. Нужен лук.', atk: 1, mult: 0.85, cost: 14, cd: 3.5, el: 'phys', c: '#70c890', tags: 'Атака, Область, Лук', bow: 1 },
  raise: { n: 'Поднять Мёртвых', d: 'Три скелета 25 секунд сражаются за вас. Враги не могут их убить.', base: 8, cost: 16, cd: 9, el: 'phys', c: '#80e0c0', tags: 'Чары, Призыв', stun: 1.4 },
  burst: { n: 'Взрыв Трупа', d: 'Подрывает до трёх трупов у курсора. Без трупов бьёт вполсилы.', base: 21, cost: 9, cd: 0.5, el: 'phys', c: '#d86a5a', tags: 'Чары, Область', stun: 1.6 },
  hex: { n: 'Печать Тлена', d: 'Проклинает область на 6 секунд: враги медленнее и получают на 25% больше урона.', base: 5, cost: 12, cd: 3, el: 'cold', c: '#b070ff', tags: 'Чары, Область, Проклятие' },
};
export const REQ = { strike: 1, fireball: 1, quake: 2, nova: 3, spear: 4, leap: 5, chain: 6, whirl: 7, blink: 8, cry: 9, orbs: 11, meteor: 13, shot: 1, volley: 2, rain: 7, raise: 1, burst: 3, hex: 6 };
export const SUP = {
  brutal: { n: 'Жестокость', d: '+30% урона, стоимость +40%', f: (s) => { s.more *= 1.3; s.cost *= 1.4; } }, swift: { n: 'Спешка', d: '+25% скорости применения', f: (s) => { s.speed *= 1.25; s.cost *= 1.15; } }, multi: { n: 'Залп', d: '+2 снаряда или цепи, −25% урона', f: (s) => { s.proj += 2; s.chain += 2; s.more *= 0.75; s.cost *= 1.4; } }, area: { n: 'Размах', d: '+35% области действия', f: (s) => { s.area *= 1.35; s.cost *= 1.2; } }, fire: { n: 'Пылающее ядро', d: '30% урона добавляется как огонь', f: (s) => { s.xF += 0.3; s.cost *= 1.2; } }, cold: { n: 'Ледяное ядро', d: '25% урона добавляется как холод', f: (s) => { s.xC += 0.25; s.cost *= 1.2; } }, shock: { n: 'Грозовое ядро', d: '28% урона добавляется как молния', f: (s) => { s.xL += 0.28; s.cost *= 1.2; } }, leech: { n: 'Кровопийство', d: '4% урона возвращается здоровьем', f: (s) => { s.leech += 4; s.cost *= 1.2; } }, crit: { n: 'Меткость', d: '+80% к шансу крит. удара', f: (s) => { s.crit += 80; s.cost *= 1.2; } }, thrift: { n: 'Бережливость', d: 'Стоимость −45%, перезарядка −15%', f: (s) => { s.cost *= 0.55; s.cdm *= 0.85; } },
};
/* ── преображения: на 3 уровне умения выбирается одно своё, на 8 одно общее ── */
export const MUT = {
  strike: [['Коса', 'Удары шире на 35%', (s) => { s.area *= 1.35; }], ['Кровавая жатва', '+3% урона возвращается здоровьем', (s) => { s.leech += 3; }], ['Град ударов', 'На 35% быстрее, урон меньше на 12%', (s) => { s.speed *= 1.35; s.more *= 0.88; }]],
  quake: [['Расплавленный разлом', 'Земля горит 3,5 секунды', (s) => { s.burn = 1; }], ['Повторный толчок', 'Второй удар с 55% урона', (s) => { s.echo = 0.55; }], ['Дробитель', '+20% урона, оглушает вдвое быстрее', (s) => { s.more *= 1.2; s.stunM = 2; }]],
  whirl: [['Око бури', 'Радиус больше на 35%', (s) => { s.area *= 1.35; }], ['Воронка', 'Затягивает врагов к вам', (s) => { s.pull = 1; s.more *= 1.08; }], ['Кровавый вихрь', '+2,5% похищения здоровья, +10% урона', (s) => { s.leech += 2.5; s.more *= 1.1; }]],
  leap: [['Кратер', '+35% урона, +20% области', (s) => { s.more *= 1.35; s.area *= 1.2; }], ['Неутомимый', 'Перезарядка вдвое короче', (s) => { s.cdm *= 0.5; }], ['Огненный след', 'Место удара горит', (s) => { s.burn = 1; }]],
  cry: [['Клич Крови', 'Лечит ещё 25% здоровья', (s) => { s.heal = 0.25; }], ['Долгое эхо', 'Действует на 60% дольше', (s) => { s.dur = 1.6; }], ['Клич Ужаса', 'Враги застывают на месте', (s) => { s.frz = 1; }]],
  fireball: [['Тройное пламя', '+2 шара, урон меньше на 35%', (s) => { s.proj += 2; s.more *= 0.65; }], ['Инферно', 'Взрыв шире на 25% и оставляет огонь', (s) => { s.burn = 1; s.area *= 1.25; }], ['Комета', '+55% урона, на 15% медленнее', (s) => { s.more *= 1.55; s.speed *= 0.85; }]],
  nova: [['Двойная волна', 'Вторая волна с 60% урона', (s) => { s.echo = 0.6; }], ['Абсолютный холод', 'Заморозка дольше на 70%', (s) => { s.frz = 1.7; }], ['Далёкая стужа', 'Волна рождается у курсора', (s) => { s.target = 1; }]],
  chain: [['Паутина молний', '+4 цели', (s) => { s.chain += 4; }], ['Перегрузка', '+50% урона, на 2 цели меньше', (s) => { s.more *= 1.5; s.chain -= 2; }], ['Статика', 'Всегда вызывает шок, +10% урона', (s) => { s.shk = 1; s.more *= 1.1; }]],
  spear: [['Веер костей', '+2 копья, урон меньше на 30%', (s) => { s.proj += 2; s.more *= 0.7; }], ['Могильный холод', '+30% урона холодом', (s) => { s.xC += 0.3; }], ['Второй бросок', 'Ещё одно копьё с 60% урона', (s) => { s.echo = 0.6; }]],
  blink: [['Проворство', 'Перезарядка вдвое короче', (s) => { s.cdm *= 0.5; }], ['Ледяной взрыв', '+70% урона, +40% области', (s) => { s.more *= 1.7; s.area *= 1.4; }], ['Покров', 'Даёт щит в 12% здоровья', (s) => { s.shield = 0.12; }]],
  orbs: [['Созвездие', '+2 сферы, урон меньше на 20%', (s) => { s.proj += 2; s.more *= 0.8; }], ['Вечная гроза', 'Действует на 70% дольше', (s) => { s.dur = 1.7; }], ['Высокое напряжение', '+40% урона', (s) => { s.more *= 1.4; }]],
  shot: [['Двойная тетива', '+1 стрела, урон меньше на 15%', (s) => { s.proj += 1; s.more *= 0.85; }], ['Скорострел', 'На 30% быстрее, урон меньше на 8%', (s) => { s.speed *= 1.3; s.more *= 0.92; }], ['Горящие стрелы', '+35% урона огнём', (s) => { s.xF += 0.35; }]],
  volley: [['Шквал', '+4 стрелы, урон меньше на 20%', (s) => { s.proj += 4; s.more *= 0.8; }], ['Второй залп', 'Ещё один веер с 55% урона', (s) => { s.echo = 0.55; }], ['Ледяные наконечники', '+30% урона холодом', (s) => { s.xC += 0.3; }]],
  rain: [['Ливень', 'Область шире на 40%', (s) => { s.area *= 1.4; }], ['Огненный дождь', 'Земля горит, +20% урона огнём', (s) => { s.burn = 1; s.xF += 0.2; }], ['Без передышки', 'Перезарядка короче на 45%', (s) => { s.cdm *= 0.55; }]],
  raise: [['Легион', '+2 скелета, урон меньше на 15%', (s) => { s.proj += 2; s.more *= 0.85; }], ['Нетленные', 'Служат на 80% дольше', (s) => { s.dur = 1.8; }], ['Ярость мёртвых', '+45% урона', (s) => { s.more *= 1.45; }]],
  burst: [['Цепь смертей', '+2 трупа за раз', (s) => { s.proj += 2; }], ['Гнилостный жар', 'Взрывы поджигают землю', (s) => { s.burn = 1; s.xF += 0.2; }], ['Кровавая дань', '+3% урона возвращается здоровьем', (s) => { s.leech += 3; }]],
  hex: [['Широкая печать', '+45% области', (s) => { s.area *= 1.45; }], ['Стылая могила', 'Враги застывают на месте', (s) => { s.frz = 1; }], ['Иссушение', 'Втрое больше урона', (s) => { s.more *= 3; }]],
  meteor: [['Звездопад', 'Ещё 2 звезды рядом с 45% урона', (s) => { s.echo = 0.45; s.echoN = 2; }], ['Гибель', '+35% области, +15% урона', (s) => { s.area *= 1.35; s.more *= 1.15; }], ['Зов неба', 'Перезарядка короче на 40%', (s) => { s.cdm *= 0.6; }]],
};
export const MUT2 = [['Лёгкая рука', 'Стоимость меньше вдвое', (s) => { s.cost *= 0.5; }], ['Мощь', '+22% урона', (s) => { s.more *= 1.22; }], ['Защитный узор', 'Каждое применение даёт щит в 4% здоровья', (s) => { s.shield = (s.shield || 0) + 0.04; }]];
export const MUTL = [3, 8];
/* ── второе дыхание: одна специализация из двух, с 15 уровня, а на 30 она усиливается ── */
export const SPECL = [15, 30];
export const SPEC = {
  warrior: [{ n: 'Берсерк', k: 'sp_zerk', st: [['atkP', 18], ['aspd', 8]], a: 'Чем меньше здоровья, тем сильнее удар: до +50% урона', b: 'До +90% урона, и каждое убийство лечит 2% здоровья' }, { n: 'Страж Очага', k: 'sp_wall', st: [['block', 14], ['armP', 30]], a: 'Блок отвечает волной: бьёт и отбрасывает всех вокруг', b: 'Волна почти вдвое сильнее, и каждый такой блок даёт щит' }],
  mage: [{ n: 'Пепельный маг', k: 'sp_pyro', st: [['fireP', 28], ['aoe', 10]], a: 'Горящие враги взрываются при смерти на 25% своего здоровья', b: 'Взрыв наносит 45% здоровья убитого' }, { n: 'Буревестник', k: 'sp_volt', st: [['lightP', 25], ['crit', 80]], a: 'Крит бьёт молнией ещё двух врагов рядом', b: 'Молния бьёт четырёх врагов и наносит больше урона' }],
  rogue: [{ n: 'Палач', k: 'sp_sin', st: [['critM', 30], ['ms', 5]], a: 'После рывка 1,7 секунды каждый удар критический', b: '2,6 секунды критов и +30% урона в это время' }, { n: 'Отравитель', k: 'sp_venom', st: [['dot', 35], ['aspd', 6]], a: 'Каждый удар оставляет кровоточащий яд: 22% урона в секунду', b: 'Яд вдвое сильнее, а отравленные лопаются и заражают соседей' }],
  hunter: [{ n: 'Соколиный глаз', k: 'sp_far', st: [['atkP', 18], ['crit', 25]], a: 'Чем дальше цель, тем сильнее выстрел: до +60%', b: 'До +100% урона издалека' }, { n: 'Ловчий', k: 'sp_trap', st: [['ms', 6], ['cdr', 12]], a: 'Рывок оставляет капкан: взрыв и заморозка вокруг', b: 'Капканов два за рывок' }],
  necro: [{ n: 'Повелитель костей', k: 'sp_lord', st: [['cdr', 15], ['life', 40]], a: 'Ещё 2 скелета, и все бьют на 30% сильнее', b: 'Ещё 3 скелета, и все бьют на 70% сильнее' }, { n: 'Лич', k: 'sp_lich', st: [['es', 40], ['esP', 40]], a: 'Пока щит цел, урон больше на 25%. Убийства восстанавливают 3% щита', b: 'Урон больше на 45%, убийства восстанавливают 6% щита' }],
};
export const specOf = (p) => (p.lvl >= SPECL[0] && p.spec >= 0 ? SPEC[p.kind]?.[p.spec] : null);
export const supSlots = (l) => (l >= 10 ? 3 : l >= 5 ? 2 : 1);
export const skillLvl = (p, id) => (p.sk[id] || 0) + (p.sk[id] ? p.S?.sk || 0 : 0);

export function skillStats(p, id) {
  const d = SK[id], S = p.S, lv = Math.max(1, skillLvl(p, id)), s = { id, d, lv, more: 1, cost: d.cost * (1 + 0.045 * (lv - 1)) * (1 + (S.costR || 0) / 100), speed: 1, proj: S.proj || 0, chain: 0, area: 1 + (S.aoe || 0) / 100, xF: 0, xC: 0, xL: 0, leech: S.leech || 0, crit: S.crit || 0, cdm: 1 / (1 + (S.cdr || 0) / 100) };
  for (const g of p.sup[id] || []) if (g && SUP[g]) SUP[g].f(s); const mu = p.mut?.[id]; if (mu && (p.sk[id] || 0) >= MUTL[0]) MUT[id][mu[0]]?.[2](s); if (mu && (p.sk[id] || 0) >= MUTL[1]) MUT2[mu[1]]?.[2](s); if (id === 'raise' && S.sp_lord) { s.proj += S.sp_lord + 1; s.more *= S.sp_lord > 1 ? 1.7 : 1.3; } if (S.s_ash4 && id === 'fireball') s.proj += 2; if (S.s_chase4 && (id === 'shot' || id === 'volley')) s.proj += 2; if (S.s_shade4 && id === 'chain') { s.chain += 3; s.echo = Math.max(s.echo || 0, 0.5); } if (S.s_choir4 && id === 'raise') { s.proj += 3; s.more *= 1.4; } s.cost = Math.round(s.cost); s.cd = (d.cd || 0) * s.cdm; s.speed *= d.atk ? S.aps * 1.22 : 1.6 * (1 + (S.cspd || 0) / 100);
  if (p.buffs?.cry > 0) { s.more *= 1.35; s.speed *= 1.15; } if (S.ks_berserk) s.more *= 1.4;
  const inc = (el, k) => 1 + ((S.dmgP || 0) + (S[k] || 0) + (el === 'phys' ? S.physPg : (S.elemP || 0) + (S[el + 'P'] || 0))) / 100, k = d.atk ? 'atkP' : 'spellP'; const o = { phys: [0, 0], fire: [0, 0], cold: [0, 0], light: [0, 0] };
  if (d.atk) { const m = d.mult * (1 + 0.09 * (lv - 1)); o.phys = [S.wmin * m, S.wmax * m]; for (const [a, e, r] of [['addF', 'fire', 0.3], ['addC', 'cold', 0.3], ['addL', 'light', 0.8]]) if (S[a]) o[e] = [S[a] * (1 - r) * m, S[a] * (1 + r) * m]; }
  else if (d.base) { const b = d.base * (1 + 0.19 * (p.lvl - 1)) * (1 + 0.13 * (lv - 1)); o[d.el] = [b * 0.8, b * 1.2]; for (const [a, e] of [['addF', 'fire'], ['addC', 'cold'], ['addL', 'light']]) if (S[a]) { o[e][0] += S[a] * 0.5; o[e][1] += S[a] * 0.9; } }
  const t0 = o.phys[0] + o.fire[0] + o.cold[0] + o.light[0], t1 = o.phys[1] + o.fire[1] + o.cold[1] + o.light[1]; for (const [x, e] of [['xF', 'fire'], ['xC', 'cold'], ['xL', 'light']]) { o[e][0] += t0 * s[x]; o[e][1] += t1 * s[x]; }
  for (const e in o) { const q = inc(e, k) * s.more; o[e][0] *= q; o[e][1] *= q; }
  s.dmg = o; s.critC = Math.min(95, (d.atk ? S.wcr : 7) * (1 + s.crit / 100) * (!d.atk && S.ks_glass ? 2 : 1)); s.critM = 1.5 + (S.critM || 0) / 100; s.avg = (o.phys[0] + o.phys[1] + o.fire[0] + o.fire[1] + o.cold[0] + o.cold[1] + o.light[0] + o.light[1]) / 2 * (1 + (s.critC / 100) * (s.critM - 1)); return s;
}
export const EQ = ['weapon', 'off', 'helm', 'body', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'ring2'];
export function computeStats(p, nodes) {
  const S = {}; for (const k in STAT) S[k] = 0; const add = (k, v) => { S[k] = (S[k] || 0) + v; }; let arm = 0, eva = 0, es = 0;
  for (const s of EQ) { const it = p.eq[s]; if (!it) continue; const uk = upK(it); arm += (it.arm || 0) * uk; eva += (it.eva || 0) * uk; es += (it.es || 0) * uk; for (const r of it.ru || []) if (r) add(...runeStat(r, BASE[it.b].s)); for (const [k, v] of it.imp) add(k, v); for (const m of it.mods) if (!(s === 'weapon' && (m.k === 'physP' || m.k === 'aspd' || m.k === 'crit'))) add(m.k, modV(it, m)); }
  S.sets = {}; for (const s of EQ) { const id = p.eq[s]?.set; if (SETS[id]) S.sets[id] = (S.sets[id] || 0) + 1; } for (const id in S.sets) for (const [n, st] of SETS[id].b) if (S.sets[id] >= n) for (const [k, v] of st) add(k, v);
  const sp = specOf(p); if (sp) { for (const [k, v] of sp.st) add(k, v); S[sp.k] = p.lvl >= SPECL[1] ? 2 : 1; } for (const id of p.passives) { const n = nodes[id]; if (n) for (const [k, v] of n.st) add(k, v); }
  S.str += 15 + S.all + p.lvl; S.dex += 15 + S.all + p.lvl; S.int += 15 + S.all + p.lvl;
  const w = p.eq.weapon, lm = (k) => w?.mods.filter((m) => m.k === k).reduce((a, m) => a + modV(w, m), 0) || 0, uw = w ? upK(w) : 1, wp = 1 + lm('physP') / 100; S.wmin = (w ? w.dmg[0] * uw : 2) * wp + S.addP * 0.7; S.wmax = (w ? w.dmg[1] * uw : 5) * wp + S.addP * 1.3; S.aps = (w ? w.aps : 1.2) * (1 + lm('aspd') / 100) * (1 + S.aspd / 100); S.wcr = (w ? w.cr : 5) * (1 + lm('crit') / 100);
  S.physPg = S.physP; S.atkP += S.str * 0.35; S.spellP += S.int * 0.35; S.crit += S.dex * 0.35; S.aspd += 0;
  S.maxLife = Math.round((58 + p.lvl * 13 + S.str * 0.6 + S.life) * (1 + S.lifeP / 100) * (S.ks_glass ? 0.75 : 1)); S.maxMana = Math.round((42 + p.lvl * 5 + S.int * 0.6 + S.mana) * (1 + S.manaP / 100)); S.maxES = Math.round((es + S.es) * (1 + (S.esP + S.int * 0.2) / 100)); S.armour = Math.round((arm + S.arm) * (1 + (S.armP + S.str * 0.2) / 100) * (S.ks_acro ? 0.5 : 1)); S.evasion = Math.round((eva + S.eva + 10) * (1 + (S.evaP + S.dex * 0.3) / 100));
  for (const r of ['rF', 'rC', 'rL']) S[r] = Math.min(75, S[r] + S.rAll); S.life5 = S.maxLife * 0.006 + S.lreg; S.mana5 = (2.2 + S.maxMana * 0.035) * (1 + S.mreg / 100); S.move = 7.1 * (1 + S.ms / 100); S.block = Math.min(60, S.block); return S;
}

/* ───────── дерево пассивных умений ───────── */
export const TREE = { nodes: {}, edges: [] };
{
  const N = TREE.nodes, E = TREE.edges; let c = 0; const nd = (x, y, t, n, st, sec) => { const id = 'n' + c++; N[id] = { id, x, y, t, n, st, sec, l: [] }; return id; }, ln = (a, b) => { E.push([a, b]); N[a].l.push(b); N[b].l.push(a); };
  const root = nd(0, 0, 'root', 'Начало пути', [], -1); TREE.root = root; const D = Math.PI / 180;
  const SEC = [
    { a: 150, at: 'str', nm: 'Сила', cl: [['Кровь Титана', [['lifeP', 12], ['lreg', 3]], ['lifeP', 4]], ['Сокрушение', [['physP', 28], ['stunP', 30]], ['physP', 9]], ['Стальная Кожа', [['armP', 40], ['dr', 4]], ['armP', 13]], ['Кровожадность', [['leech', 1.5], ['atkP', 20]], ['atkP', 8]], ['Горнило', [['fireP', 30], ['rF', 15]], ['fireP', 9]], ['Бастион', [['block', 10], ['life', 40]], ['life', 14]]], ks: [['Кровавая Магия', [['ks_blood', 1], ['lifeP', 15]]], ['Несокрушимость', [['ks_iron', 1], ['armP', 20]]], ['Ярость Берсерка', [['ks_berserk', 1]]]] },
    { a: 30, at: 'dex', nm: 'Ловкость', cl: [['Танец Клинков', [['aspd', 12], ['ms', 4]], ['aspd', 4]], ['Глаз Ястреба', [['crit', 45], ['critM', 15]], ['crit', 15]], ['Призрак', [['evaP', 45], ['dodge', 15]], ['evaP', 14]], ['Смертельный Удар', [['critM', 35]], ['critM', 9]], ['Гроза', [['lightP', 30], ['rL', 15]], ['lightP', 9]], ['Мародёр', [['mf', 25], ['ms', 5]], ['mf', 6]]], ks: [['Акробатика', [['ks_acro', 1]]], ['Вечный Бег', [['ms', 12], ['cdr', 15]]], ['Рой Стрел', [['proj', 1], ['dmgP', -10]]]] },
    { a: 270, at: 'int', nm: 'Интеллект', cl: [['Тайное Знание', [['spellP', 30], ['mana', 25]], ['spellP', 9]], ['Быстрая Мысль', [['cspd', 12], ['mreg', 15]], ['cspd', 4]], ['Щит Разума', [['esP', 40], ['es', 20]], ['esP', 13]], ['Вечная Мерзлота', [['coldP', 30], ['chillE', 25]], ['coldP', 9]], ['Источник', [['manaP', 20], ['mreg', 30]], ['mreg', 12]], ['Резонанс', [['aoe', 16], ['dmgP', 10]], ['aoe', 5]]], ks: [['Разум превыше Плоти', [['ks_mind', 1], ['manaP', 15]]], ['Хрупкое Величие', [['ks_glass', 1], ['spellP', 25]]], ['Мастер Чар', [['sk', 1], ['costR', 15]]]] },
  ]; const spokes = [];
  SEC.forEach((s, si) => {
    [-38, 0, 38].forEach((da, k) => {
      const a = (s.a + da) * D, at = (r, o = 0) => [Math.cos(a) * r + Math.cos(a + Math.PI / 2) * o, Math.sin(a) * r + Math.sin(a + Math.PI / 2) * o]; let prev = root; const sp = []; for (let i = 0; i < 6; i++) { const n = nd(...at(95 + i * 88, (i % 2 ? 9 : -9)), 'small', s.nm, [[s.at, 8]], si); ln(prev, n); prev = n; sp.push(n); } spokes.push({ sp, a: (s.a + da + 360) % 360 });
      for (const [q, r, side, from] of [[k, 268, 1, 2], [k + 3, 548, 1, 4]]) { const [nm, big, sm] = s.cl[q], [cx, cy] = at(r, side * 84), ring = []; for (let i = 0; i < 5; i++) { const b = a + Math.PI / 2 * -side + (i / 5) * Math.PI * 2; ring.push(nd(cx + Math.cos(b) * 38, cy + Math.sin(b) * 38, 'small', nm, [sm], si)); } ring.forEach((n, i) => ln(n, ring[(i + 1) % 5])); const c0 = nd(cx, cy, 'notable', nm, big, si); ln(ring[2], c0); ln(ring[3], c0); ln(sp[from], ring[0]); }
      const K = nd(...at(640), 'key', s.ks[k][0], s.ks[k][1], si); ln(prev, K);
    });
  });
  spokes.sort((a, b) => a.a - b.a); spokes.forEach((s, i) => { const n = spokes[(i + 1) % spokes.length]; for (const r of [1, 4]) { const A = N[s.sp[r]], B = N[n.sp[r]], ra = Math.hypot(A.x, A.y), aa = Math.atan2(A.y, A.x); let d = Math.atan2(B.y, B.x) - aa; while (d < 0) d += Math.PI * 2; const st = [[['life', 8]], [['dmgP', 5]], [['mana', 8], ['mreg', 5]]][(i + r) % 3], m = nd(Math.cos(aa + d / 2) * ra, Math.sin(aa + d / 2) * ra, 'small', 'Перекрёсток', st, 3); ln(s.sp[r], m); ln(m, n.sp[r]); } });
}

{ // место подписи: перебираем позиции и берём ту, что не задевает узлы и линии
  const L = Object.values(TREE.nodes), segs = [];
  for (const [a, b] of TREE.edges) { const A = TREE.nodes[a], B = TREE.nodes[b], ra = Math.hypot(A.x, A.y), rb = Math.hypot(B.x, B.y), arc = (A.sec === 3 || B.sec === 3) && Math.abs(ra - rb) < 14; for (let i = 0; i <= 12; i++) { const t = i / 12; let x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t; if (arc) { const m = Math.hypot(x, y) || 1; x *= ra / m; y *= ra / m; } segs.push([x, y]); } }
  const done = [];
  for (const n of L) if (n.t === 'notable' || n.t === 'key') {
    const w = n.n.length * 4.6 + 6, d = n.t === 'key' ? 38 : 62; let best = 1e9;
    for (const [ox, oy] of [[0, d], [0, -d], [0, d + 14], [0, -d - 14], [w + d - 6, 0], [-w - d + 6, 0], [w * 0.7, d], [-w * 0.7, d], [w * 0.7, -d], [-w * 0.7, -d]]) {
      const x = n.x + ox, y = n.y + oy; let c = Math.hypot(ox, oy) * 0.01;
      for (const q of L) if (Math.abs(q.x - x) < w + 12 && Math.abs(q.y - y) < 20) c += 10;
      for (const [sx, sy] of segs) if (Math.abs(sx - x) < w && Math.abs(sy - y) < 9) c += 2;
      for (const q of done) if (Math.abs(q[0] - x) < w + q[2] && Math.abs(q[1] - y) < 18) c += 30;
      if (c < best) { best = c; n.lx = x; n.ly = y; }
    }
    n.lc = best; done.push([n.lx, n.ly, w]);
  }
}
