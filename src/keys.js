// Назначение клавиш: у каждого действия один код клавиатуры или кнопка мыши (Mouse0…Mouse4)
export const ACTS = [
  ['Движение', [['up', 'Вверх', 'KeyW'], ['left', 'Влево', 'KeyA'], ['down', 'Вниз', 'KeyS'], ['right', 'Вправо', 'KeyD'], ['roll', 'Рывок', 'Space'], ['run', 'Спринт. Удар, стоя на месте', 'ShiftLeft']]],
  ['Умения', [['s0', 'Умение 1', 'Mouse0'], ['s1', 'Умение 2', 'Mouse2'], ['s2', 'Умение 3', 'KeyQ'], ['s3', 'Умение 4', 'KeyE'], ['s4', 'Умение 5', 'KeyR'], ['s5', 'Умение 6', 'KeyT']]],
  ['Действия', [['f1', 'Флакон здоровья', 'Digit1'], ['f2', 'Флакон маны', 'Digit2'], ['use', 'Взять или открыть', 'KeyF'], ['port', 'Портал в лагерь', 'KeyB'], ['labels', 'Показать все подписи', 'AltLeft'], ['map', 'Карта поверх игры', 'Tab'], ['ping', 'Метка для отряда', 'KeyG']]],
  ['Окна', [['hero', 'Герой и сумка', 'KeyI'], ['sk', 'Умения', 'KeyK'], ['tree', 'Созвездие', 'KeyP'], ['forge', 'Кузня', 'KeyU'], ['hunt', 'Охота', 'KeyH'], ['party', 'Отряд', 'KeyO'], ['day', 'Испытание дня', 'KeyY']]],
];
const ALL = ACTS.flatMap((g) => g[1]), DEF = Object.fromEntries(ALL.map(([id, , c]) => [id, c]));
const NAMES = { Mouse0: 'ЛКМ', Mouse1: 'СКМ', Mouse2: 'ПКМ', Mouse3: 'Мышь 4', Mouse4: 'Мышь 5', Space: 'Пробел', ShiftLeft: 'Shift', ShiftRight: 'Shift пр.', AltLeft: 'Alt', AltRight: 'Alt пр.', Tab: 'Tab', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', IntlBackslash: '\\', Backspace: '⌫', Delete: 'Del', Insert: 'Ins', PageUp: 'PgUp', PageDown: 'PgDn' };
export const keyName = (c) => NAMES[c] || String(c).replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
export const KB = {
  m: { ...DEF }, inv: {},
  // почему клавишу нельзя назначить, или пустая строка
  bad: (c) => (/^(Control|Meta|OS)/.test(c) ? 'Ctrl и Win заняты браузером: вместе с W они закрывают вкладку' : /^(Escape|Enter|NumpadEnter|Arrow\w+|F5|F11|F12|ContextMenu)$/.test(c) || !c ? 'Эта клавиша занята игрой или браузером' : ''),
  load(o) { KB.m = { ...DEF }; for (const k in o || {}) if (DEF[k] && typeof o[k] === 'string' && !KB.bad(o[k])) KB.m[k] = o[k]; if (new Set(Object.values(KB.m)).size !== ALL.length) KB.m = { ...DEF }; KB.index(); },
  index() { KB.inv = {}; for (const k in KB.m) KB.inv[KB.m[k]] = k; },
  diff: () => Object.fromEntries(Object.entries(KB.m).filter(([k, c]) => DEF[k] !== c)),
  // занятая клавиша меняется местами с прежней, поэтому ни одно действие не остаётся без кнопки
  set(id, c) { const o = KB.inv[c]; if (o === id) return ''; if (o) KB.m[o] = KB.m[id]; KB.m[id] = c; KB.index(); return o || ''; },
  n: (id) => keyName(KB.m[id]), title: (id) => ALL.find((a) => a[0] === id)?.[1] || '',
};
KB.index();
