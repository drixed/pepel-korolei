// Игра и браузер: полный экран с захватом клавиатуры, запрет горячих клавиш, защита от случайного закрытия
import { G } from './util.js';

const typing = (e) => /^(INPUT|TEXTAREA)$/.test(e.target?.tagName);
export const FS = {
  get on() { return !!document.fullscreenElement; },
  // Chrome, Edge и Opera отдают игре Ctrl+W, Ctrl+T и Ctrl+N только в полном экране
  get lock() { return !!navigator.keyboard?.lock; },
  async enter() { const r = document.documentElement; if (!FS.on) await r.requestFullscreen({ navigationUI: 'hide', keyboardLock: 'browser' }); },
  async exit() { navigator.keyboard?.unlock?.(); if (FS.on) await document.exitFullscreen(); },
  toggle() { return FS.on ? FS.exit() : FS.enter(); },
  // браузер иногда отказывает сразу после загрузки: тогда ещё одна попытка по следующему клику
  auto() { if (G.ui.opt.fs) FS.enter().catch(() => addEventListener('mousedown', () => { if (G.state === 'play' && G.ui.opt.fs && !FS.on) FS.enter().catch(() => {}); }, { once: true })); },
};
// что оставить браузеру: инструменты разработчика, копирование и правку текста
function keep(e) { const c = e.code, m = e.ctrlKey || e.metaKey; if (c === 'F12' || (m && e.shiftKey && /^Key[IJ]$/.test(c)) || (m && c === 'KeyC')) return true; if (typing(e)) return !m && !e.altKey ? !/^F\d+$/.test(c) : /^(Key[AVXZY]|Arrow\w+|Backspace|Delete|Home|End|Insert)$/.test(c) || (e.ctrlKey && e.altKey); return false; }
export function initShell() {
  // в рамке чужой страницы захват запрещён, тогда остаётся просто полный экран
  document.addEventListener('fullscreenchange', () => { if (FS.on) navigator.keyboard?.lock?.().catch(() => {}); else navigator.keyboard?.unlock?.(); if (G.ui.open.menu) G.ui.dirty(); });
  addEventListener('keydown', (e) => {
    if (G.state !== 'play' && !FS.on) return; if (e.code === 'F11') { e.preventDefault(); if (!e.repeat) FS.toggle().catch(() => {}); return; }
    if (!keep(e) && (e.ctrlKey || e.metaKey || e.altKey || /^(F\d+|Alt\w+|Tab|Escape|Slash|Quote|Backspace|ContextMenu|Browser\w+)$/.test(e.code))) e.preventDefault();
  }, true);
  addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false, capture: true });
  for (const n of ['dragstart', 'dragover', 'drop']) addEventListener(n, (e) => e.preventDefault()); addEventListener('auxclick', (e) => e.preventDefault());
  addEventListener('beforeunload', (e) => { if (G.state !== 'play') return; G.save(); e.preventDefault(); e.returnValue = 'play'; });
}
