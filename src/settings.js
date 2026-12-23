// Окно настроек: открывается из меню паузы и с заставки
import { G, clamp } from './util.js';
import { E, QUALITY, setQuality } from './engine.js';
import { ACTS, KB, keyName } from './keys.js';
import { vol, setVol, sound } from './audio.js';
import { FS } from './shell.js';

const el = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; };
const opt = () => G.ui.opt, save = () => G.saveOpt();
export const SET = { on: false, tab: 'keys', cap: null };
let box, msgT;
const TABS = [['keys', 'Управление'], ['gfx', 'Графика'], ['snd', 'Звук'], ['ui', 'Интерфейс'], ['loot', 'Добыча']];

/* ── применение ── */
export function applyOpt() {
  const o = opt(), s = document.documentElement.style; E.renderer && (E.renderer.toneMappingExposure = 1.15 * o.bri); s.setProperty('--hud', o.hud); document.querySelector('#fps').style.display = o.showFps ? 'block' : 'none'; setVol();
}
function gfx(k) { const o = opt(); o.auto = false; if (k) o.g = { ...o.g, ...k }; E.over = o.g; setQuality(o.q); save(); draw(); }

/* ── строки ── */
const row = (n, d, x) => { const r = el(`<div class="srow"><div><b>${n}</b>${d ? `<small>${d}</small>` : ''}</div></div>`); r.append(x); return r; };
const seg = (L, cur, f) => { const s = el('<div class="seg"></div>'); for (const [v, n] of L) { const b = el(`<button class="${v === cur ? 'on' : ''}">${n}</button>`); b.onclick = () => { sound('ui'); f(v); draw(); }; s.append(b); } return s; };
const tog = (v, f) => { const b = el(`<button class="tog ${v ? 'on' : ''}" role="switch" aria-checked="${!!v}"><i></i></button>`); b.onclick = () => { sound('ui'); f(!v); draw(); }; return b; };
const rng = (v, a, b, st, f, late) => { const w = el(`<div class="rng"><input type="range" min="${a}" max="${b}" step="${st}" value="${v}"><span></span></div>`), i = w.firstElementChild, t = w.lastElementChild, show = () => (t.textContent = Math.round(i.value * 100) + '%'); show(); i.oninput = () => { show(); if (!late) f(+i.value); }; i.onchange = () => { f(+i.value); }; return w; };
const O = (k, after) => (v) => { opt()[k] = v; save(); (after || applyOpt)(); };
const head = (t) => el(`<h3>${t}</h3>`), note = (t) => el(`<p class="note">${t}</p>`), btn = (n, f, c = '') => { const b = el(`<button class="b ${c}">${n}</button>`); b.onclick = () => { sound('ui'); f(); }; return b; };
function say(t, bad) { const m = box?.querySelector('.smsg'); if (!m) return; m.textContent = t; m.classList.toggle('dn', !!bad); clearTimeout(msgT); msgT = setTimeout(() => (m.textContent = ''), 5000); }

const PAGE = {
  keys(d) {
    const o = opt(); d.append(row('Движение', o.mode === 'click' ? 'Левая кнопка ведёт героя к точке. Клавиши движения тоже работают' : 'Клавиши двигают героя, мышь целится', seg([['wasd', 'Клавиши'], ['click', 'Мышь']], o.mode, O('mode'))));
    d.append(note('Нажмите на кнопку справа, затем на новую клавишу или кнопку мыши. Если она занята, действия поменяются местами.'));
    const g = el('<div class="kcols"></div>'); for (const [h, L] of ACTS) { const c = el('<section></section>'); c.append(head(h)); for (const [id, n] of L) { const k = el(`<button class="kb ${SET.cap === id ? 'cap' : ''} ${KB.diff()[id] ? 'ch' : ''}" data-id="${id}">${SET.cap === id ? 'Нажмите…' : KB.n(id)}</button>`); k.onclick = () => { if (SET.skip) return; SET.cap = id; draw(); }; const r = el(`<div class="krow"><span>${n}</span></div>`); r.append(k); c.append(r); } g.append(c); } d.append(g);
    d.append(note('Не меняются: стрелки (движение), Esc (пауза и закрыть окно), Enter (чат отряда), колесо мыши (камера).'));
    const a = el('<div class="acts"></div>'); a.append(btn('Вернуть клавиши по умолчанию', () => { KB.load({}); keysDone(); say('Клавиши сброшены'); draw(); })); d.append(a);
  },
  gfx(d) {
    const o = opt(), q = E.q, own = Object.keys(o.g || {}).length; d.append(row('Качество', own ? 'Настроено вручную. Нажмите на набор, чтобы сбросить' : 'Готовый набор. Ниже можно изменить отдельные части', seg(Object.keys(QUALITY).map((k) => [k, QUALITY[k].name]), own ? '' : o.q, (k) => { o.q = k; o.g = {}; gfx(); })));
    d.append(row('Снижать качество самому', 'Если долго меньше 32 кадров в секунду', tog(o.auto, O('auto'))), row('Предел кадров', 'Меньше кадров, тише вентилятор', seg([[0, 'Нет'], [30, '30'], [60, '60'], [120, '120']], o.cap, O('cap'))), row('Показывать кадры в секунду', '', tog(o.showFps, O('showFps'))), row('Яркость', '', rng(o.bri, 0.6, 1.8, 0.05, O('bri'))));
    d.append(row('Во весь экран', FS.lock ? 'Ctrl+W, Ctrl+T, Ctrl+N и другие сочетания браузера перестают работать. Выход: F11 или долгое нажатие Esc' : 'Этот браузер может оставить себе Ctrl+W и Ctrl+T. Полностью их отключают Chrome, Edge и Opera', tog(FS.on, () => FS.toggle().then(() => setTimeout(draw, 60), () => say('Браузер не разрешает полный экран на этой странице', 1)))), row('Начинать во весь экран', 'Каждый раз при входе в игру', tog(o.fs, O('fs'))));
    d.append(head('Отдельные части'), row('Чёткость картинки', 'Сильнее всего влияет на скорость', rng(q.px, 0.5, 2, 0.05, (v) => gfx({ px: v }), 1)), row('Тени', '', seg([[0, 'Нет'], [1024, 'Мягкие'], [2048, 'Чёткие'], [4096, 'Ультра']], q.sh === 1536 ? 1024 : q.sh, (v) => gfx({ sh: v }))), row('Тени от огня героя', '', tog(q.point, (v) => gfx({ point: v }))), row('Живые факелы рядом', '', seg([[2, '2'], [4, '4'], [6, '6'], [8, '8'], [10, '10']], q.torches, (v) => gfx({ torches: v }))));
    d.append(row('Сглаживание', '', seg([[0, 'Нет'], [2, '×2'], [4, '×4']], q.aa, (v) => gfx({ aa: v }))), row('Свечение', 'Ореол вокруг огня и магии', tog(q.bloom, (v) => gfx({ bloom: v }))), row('Частицы', 'Искры, дым, кровь', rng(q.parts, 0.2, 1.5, 0.1, (v) => gfx({ parts: v }), 1)));
    d.append(row('Рельеф камня', 'Применится при переходе в другое место', seg([['0', 'Нет'], ['8', 'Средний'], ['10', 'Высокий'], ['16', 'Ультра']], String(q.pom), (v) => gfx({ pom: +v, tex: +v > 8 ? 2048 : 1024 }))));
  },
  snd(d) {
    const V = (k) => (v) => { vol[k] = v; setVol(); save(); }; d.append(row('Общая громкость', '', rng(vol.all, 0, 1, 0.05, V('all'))), row('Звуки боя и окон', '', rng(vol.sfx, 0, 1, 0.05, V('sfx'))), row('Музыка', '', rng(vol.mus, 0, 1, 0.05, V('mus'))), row('Без звука в фоне', 'Когда открыта другая вкладка', tog(opt().mute, O('mute')))); const a = el('<div class="acts"></div>'); a.append(btn('Проверить звук', () => sound('level'))); d.append(a);
  },
  ui(d) {
    const o = opt(); d.append(row('Размер панелей', 'Нижняя панель, карта и серия', rng(o.hud, 0.7, 1.3, 0.05, O('hud'))), row('Тряска камеры', '', rng(o.shake, 0, 1.5, 0.1, O('shake'))), row('Числа урона', '', seg([['all', 'Все'], ['crit', 'Криты'], ['off', 'Нет']], o.num, O('num'))), row('Здоровье над врагами', '', tog(o.bars, O('bars'))), row('Яркость большой карты', `Карта поверх игры, клавиша ${KB.n('map')}`, rng(o.mapA, 0.2, 1, 0.05, O('mapA'))), row('Уведомления', 'Карточки слева: уровни, события, находки', seg([[1, 'Обычные'], [0.6, 'Короткие'], [0, 'Нет']], o.toast, O('toast'))));
    const a = el('<div class="acts"></div>'); a.append(btn('Сбросить все настройки, кроме клавиш', () => { const k = { nick: o.nick, keys: o.keys, pet: o.pet }; Object.assign(o, G.ui.optDef(), k); Object.assign(vol, { all: 1, sfx: 0.7, mus: 0.45 }); E.over = {}; setQuality(o.q); applyOpt(); save(); say('Настройки сброшены'); draw(); })); d.append(a);
  },
  loot(d) { G.ui.lootPage(d, { row, seg, tog, rng, head, note, O, draw }); },
};
function keysDone() { opt().keys = KB.diff(); save(); G.ui.keys(); }
function bind(c) { const id = SET.cap, bad = KB.bad(c); if (bad) return say(bad, 1); SET.cap = null; const o = KB.set(id, c); keysDone(); sound('craft'); draw(); say(o ? `«${KB.title(id)}»: ${keyName(c)}. «${KB.title(o)}» переехало на ${KB.n(o)}` : `«${KB.title(id)}»: ${keyName(c)}`); }

export function draw() {
  if (!SET.on) return; const old = box.querySelector('.sbody'), sc = old && old.dataset.t === SET.tab ? old.scrollTop : 0, msg = box.querySelector('.smsg')?.textContent || '', bad = box.querySelector('.smsg')?.className || 'smsg'; box.innerHTML = '';
  const p = el('<div class="spn"><nav><h2>Настройки</h2></nav><div class="smain"><button class="x" title="Закрыть (Esc)">×</button><div class="sbody"></div><p></p></div></div>'); const m = p.lastElementChild.lastElementChild; m.className = bad; m.textContent = msg; m.setAttribute('aria-live', 'polite');
  for (const [k, n] of TABS) { const b = el(`<button class="${k === SET.tab ? 'on' : ''}">${n}</button>`); b.onclick = () => { SET.tab = k; SET.cap = null; sound('ui'); draw(); }; p.firstElementChild.append(b); }
  const back = el('<button class="back">Готово</button>'); back.onclick = SET.close; p.firstElementChild.append(back); p.querySelector('.x').onclick = SET.close; const b = p.querySelector('.sbody'); b.dataset.t = SET.tab; box.append(p); PAGE[SET.tab](b); b.scrollTop = sc;
}
SET.open = (t) => { box ||= document.querySelector('#set'); SET.on = true; if (t) SET.tab = t; box.style.display = 'grid'; sound('ui'); draw(); };
SET.close = () => { SET.on = false; SET.cap = null; box.style.display = 'none'; sound('ui'); G.ui.dirty(); };
SET.key = (e) => { if (SET.cap) { e.preventDefault(); if (e.code === 'Escape') { SET.cap = null; return draw(); } if (!e.repeat) bind(e.code); } else if (e.code === 'Escape') { e.preventDefault(); SET.close(); } };
SET.init = () => { box = document.querySelector('#set'); box.addEventListener('mousedown', (e) => { e.stopPropagation(); if (e.button > 2) e.preventDefault(); if (!SET.cap) return; e.preventDefault(); if (e.button === 0 && e.target.closest('.kb')?.dataset.id !== SET.cap && e.target.closest('button')) { SET.cap = null; return; } SET.skip = 1; setTimeout(() => (SET.skip = 0), 250); bind('Mouse' + e.button); }, true); for (const n of ['mouseup', 'contextmenu', 'auxclick']) box.addEventListener(n, (e) => e.button && e.preventDefault()); };
