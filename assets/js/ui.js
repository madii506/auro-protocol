// AURO · small shared helpers: elements, toasts, numbers, the stock clock
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, a = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let box;
export function toast(title, body = '', o = {}) {
  if (!box) { box = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div', { class: 'toast' + (o.err ? ' err' : '') }, h('b', {}, title));
  if (body) t.append(h('span', { html: body }));
  box.append(t); setTimeout(() => { t.style.transition = 'opacity .4s, transform .4s'; t.style.opacity = 0; t.style.transform = 'translateY(8px)'; setTimeout(() => t.remove(), 450); }, o.ms || (o.err ? 7000 : 4200));
  return t;
}
// ------------------------------------------------------------------ numbers (a dash means there is no number, never zero)
const D = '—';
export function px(v) {
  if (v == null || !isFinite(v)) return D; const a = Math.abs(v);
  const d = a >= 10000 ? 1 : a >= 1000 ? 2 : a >= 100 ? 3 : a >= 1 ? 4 : a >= .01 ? 5 : 7;
  return (+v).toLocaleString('en-US', { minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d });
}
export function usd(v, dec = 2) {
  if (v == null || !isFinite(v)) return D; const a = Math.abs(v), s = v < 0 ? '-' : '';
  if (a >= 1e9) return s + '$' + (a / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(2) + 'M'; if (a >= 1e4) return s + '$' + (a / 1e3).toFixed(1) + 'K';
  return s + '$' + a.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
export const usdFull = v => v == null || !isFinite(v) ? D : (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pct = (v, d = 2) => v == null || !isFinite(v) ? D : (v > 0 ? '+' : '') + v.toFixed(d) + '%';
export const num = (v, d = 4) => v == null || !isFinite(v) ? D : (+v).toLocaleString('en-US', { maximumFractionDigits: d });
export const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
export const isAddr = a => /^0x[0-9a-fA-F]{40}$/.test(String(a || '').trim());
export function ago(t) { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? Math.floor(s) + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; }
export const hm = ms => { const m = Math.max(0, Math.round(ms / 60000)), d = Math.floor(m / 1440), hh = Math.floor(m % 1440 / 60), mm = m % 60; return d ? `${d}d ${hh}h` : hh ? `${hh}h ${String(mm).padStart(2, '0')}m` : `${mm}m`; };
export const clockTime = t => new Date(t).toLocaleTimeString('en-GB', { hour12: false });
export const stamp = t => new Date(t).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

// ------------------------------------------------------------------ the stock clock: when New York's regular session runs
const HOLI = new Set(['2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24']);
const EARLY = new Set(['2026-11-27', '2026-12-24', '2027-11-26']);
function ny(t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' }).formatToParts(t).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, wd: p.weekday, min: +p.hour * 60 + +p.minute + +p.second / 60 };
}
export function stockClock(now = Date.now()) {
  const sess = t => { const n = ny(t); const trading = !['Sat', 'Sun'].includes(n.wd) && !HOLI.has(n.day); return { ...n, trading, close: EARLY.has(n.day) ? 780 : 960 }; };
  const s = sess(now);
  if (s.trading && s.min >= 570 && s.min < s.close) return { open: true, ms: (s.close - s.min) * 60000, label: 'NYSE open', next: 'closes in' };
  for (let k = 0; k < 10; k++) {                                   // find the next 9:30 in New York
    const probe = now + k * 86400000, p = sess(probe);
    if (!p.trading) continue;
    if (k === 0 && p.min >= 570) continue;
    const ms = (k === 0 ? (570 - p.min) * 60000 : (1440 - s.min + 570) * 60000 + (k - 1) * 86400000);
    return { open: false, ms, label: 'NYSE closed', next: 'opens in' };
  }
  return { open: false, ms: null, label: 'NYSE closed', next: '' };
}
