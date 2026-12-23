// Знакомство двух браузеров. Сервисов несколько и пробуем их сразу все: в некоторых странах и сетях часть закрыта.
// Каждый путь после открытия даёт { send(type, dst, payload), close(), shut }. Сама игра через эти сервисы не идёт.
const PID = 'pepel-korolei-', enc = new TextEncoder(), dec = new TextDecoder();
export const rnd = (n, abc = 'abcdefghijklmnopqrstuvwxyz0123456789') => Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => abc[v % abc.length]).join('');
// ожидание в тиках: если страница замерла на загрузке графики, это время не засчитывается
export const patient = (ms, f) => { let n = Math.ceil(ms / 250); const t = setInterval(() => { if (--n <= 0) { clearInterval(t); f(); } }, 250); return () => clearInterval(t); };

/* PeerJS: свой адрес у каждого, сервер сам говорит, что лидера нет */
const peer = () => (me, host, on) => new Promise((ok, no) => {
  const id = host ? PID + me.code : me.id, ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${id}&token=${me.token}&version=1.5.5`); let iv; const L = { shut: null, close() { ws.close(); }, send(type, dst, p) { if (ws.readyState === 1) ws.send(JSON.stringify({ type, dst: dst || PID + me.code, payload: { ...p, type: 'data', label: p.connectionId, reliable: true, serialization: 'binary', browser: 'chrome' } })); } };
  const stop = patient(12000, () => { no(Error('нет ответа')); ws.close(); });
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { stop(); iv = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000); ok(L); } else if (m.type === 'EXPIRE') on({ type: 'NONE' }, L); else on(m, L); };
  ws.onclose = () => { stop(); clearInterval(iv); no(Error('закрыто')); L.shut?.(); };
});

/* Открытые серверы MQTT. Их может слушать кто угодно, поэтому адрес и содержимое зашифрованы ключом из кода отряда */
const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const pack = (h, body) => { const o = [h]; let n = body.length; do { o.push((n % 128) + (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); const u = new Uint8Array(o.length + body.length); u.set(o); u.set(body, o.length); return u; };
const keys = {}; const secret = (code) => (keys[code] ||= (async () => { const k = await crypto.subtle.importKey('raw', enc.encode(PID + code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('pepel-korolei'), iterations: 300000 }, k, 384)); return { key: await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), topic: 'pk/' + [...b.slice(32)].map((v) => v.toString(16).padStart(2, '0')).join('') + '/' }; })());
const mqtt = (url) => async (me, host, on) => {
  const { key, topic } = await secret(me.code), self = host ? 'host' : me.id;
  return new Promise((ok, no) => {
    const ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer'; let iv, buf = new Uint8Array(0); const put = (u) => ws.readyState === 1 && ws.send(u), stop = patient(12000, () => { no(Error('нет ответа')); ws.close(); });
    const L = { shut: null, close() { put(pack(0xe0, [])); ws.close(); }, async send(type, dst, p) { const n = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: n }, key, enc.encode(JSON.stringify({ type, src: me.id, payload: p })))), h = str(topic + (dst || 'host')), b = new Uint8Array(h.length + 12 + c.length); b.set(h); b.set(n, h.length); b.set(c, h.length + 12); put(pack(0x30, b)); } };
    const read = async (b) => { try { const t = (b[0] << 8) + b[1] + 2, m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(t, t + 12) }, key, b.slice(t + 12)))); if (/^pk[a-z0-9]{14}$/.test(m.src)) on(m, L); } catch { /* чужое или испорченное сообщение */ } };
    ws.onopen = () => put(pack(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('pk' + rnd(16))]));
    ws.onmessage = (e) => {
      const a = new Uint8Array(e.data), j = new Uint8Array(buf.length + a.length); j.set(buf); j.set(a, buf.length); buf = j; if (buf.length > 65536) return ws.close();
      for (;;) { let n = 0, i = 1, q = 1, b; do { if (i >= buf.length || i > 4) return; b = buf[i++]; n += (b & 127) * q; q *= 128; } while (b & 128); if (buf.length < i + n) return; const h = buf[0] >> 4, d = buf.slice(i, i + n); buf = buf.slice(i + n); if (h === 2) { if (d[1]) return ws.close(); put(pack(0x82, [0, 1, ...str(topic + self), 0])); } else if (h === 9) { stop(); iv = setInterval(() => put(pack(0xc0, [])), 25000); ok(L); } else if (h === 3) read(d); }
    };
    ws.onclose = () => { stop(); clearInterval(iv); no(Error('закрыто')); L.shut?.(); };
  });
};
export const WAYS = { peerjs: peer(), hivemq: mqtt('wss://broker.hivemq.com:8884/mqtt'), emqx: mqtt('wss://broker.emqx.io:8084/mqtt') };
export const identity = (code) => ({ code, id: 'pk' + rnd(14), token: rnd(12) });
const OFF = 'Не получается связаться ни с одним сервисом приглашений. Обновите страницу, отключите блокировщик рекламы или смените сеть';

// лидер: держит открытыми все пути, какие удалось, и сам переподключается
export async function hostWays(me, on) {
  let stop = 0; const live = new Set(), up = async (w) => { const L = await w(me, true, on); if (stop) return L.close(); live.add(L); L.shut = () => { live.delete(L); if (!stop) setTimeout(() => again(w), 2000); }; }, again = (w) => stop || up(w).catch(() => setTimeout(() => again(w), 15000));
  const all = Object.values(WAYS).map((w) => { const p = up(w); p.catch(() => setTimeout(() => again(w), 15000)); return p; }), close = () => { stop = 1; for (const L of live) L.close(); };
  try { await Promise.any(all); } catch { close(); throw Error(OFF); } return close;
}
// гость: шлёт приглашение по каждому открывшемуся пути, первый ответ выигрывает
export function guestWays(me, payload) {
  const L = new Set(); let end = 0; const close = () => { end = 1; for (const l of L) l.close(); };
  const got = new Promise((ok, no) => {
    let left = Object.keys(WAYS).length, none = 0, stop = () => {}; const lost = () => no(Error(none ? 'Отряд не найден. Друг должен быть в игре, а ссылка свежей' : 'Лидер не отвечает. Проверьте, что он в игре, а ссылка свежая')); const on = (m) => { if (m.type === 'ANSWER' && typeof m.payload?.sdp?.sdp === 'string') { stop(); ok(m.payload.sdp.sdp); } else if (m.type === 'NONE' && !none) { none = 1; stop(); stop = patient(6000, lost); } };
    for (const w of Object.values(WAYS)) w(me, false, on).then((l) => { if (end) return l.close(); if (!L.size && !none) stop = patient(15000, lost); L.add(l); l.send('OFFER', '', payload); }, () => 0).finally(() => { if (!--left && !L.size) no(Error(OFF)); });
  });
  return { got, close };
}
