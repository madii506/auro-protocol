// AURO · the app shell: routes, your wallet, your broker, the live ticker and your account, kept fresh while you look.
import { mk, loadMarkets, liveMids, mids, on, emit, account, spot, openOrders, fills } from './hl.js?v=1';
import { W, picker, silent, onWallet } from './wallet.js?v=1';
import { $, $$, h, short, px, pct, toast, isAddr } from './ui.js?v=1';

// ------------------------------------------------------------------ your broker: whoever's link brought you here, until you change it
const BK = 'auro:broker';
export const broker = {
  get() { try { const b = JSON.parse(localStorage.getItem(BK) || 'null'); return b && isAddr(b.b) ? b : null; } catch { return null; } },
  set(b) { try { localStorage.setItem(BK, JSON.stringify(b)); } catch {} emit('broker', b); paintBroker(); },
  clear() { try { localStorage.removeItem(BK); } catch {} emit('broker', null); paintBroker(); },
};
function brokerFromUrl() {
  const q = new URLSearchParams(location.search + '&' + (location.hash.split('?')[1] || ''));
  const b = q.get('b') || q.get('broker'), f = +(q.get('f') || q.get('fee') || 0), n = (q.get('n') || '').slice(0, 32);
  if (isAddr(b) && f >= 0 && f <= 100) { broker.set({ b: b.toLowerCase(), f: Math.round(f), n, at: Date.now() }); return true; }
  return false;
}
export const coinColor = name => { let x = 0; for (const c of name) x = (x * 31 + c.charCodeAt(0)) >>> 0; const P = ['#22bca2', '#1f8fe0', '#5fd36e', '#173f9e', '#1c6fd0', '#2fc6a8', '#7cc43c', '#0e8a7a', '#3a63c9']; return P[x % P.length]; };
// real logos: Hyperliquid's own coin and stock icons, with the ticker's letters as the fallback
export const logoUrl = name => 'https://app.hyperliquid.xyz/coins/' + encodeURIComponent(name).replace(/%3A/gi, ':') + '.svg';
const logoMiss = new Set();
export const coinBadge = (m, cls = 'coin') => {
  const n = typeof m === 'string' ? m : m.name, b = typeof m === 'string' ? m.split(':').pop() : (m.base || m.name);
  const el = h('span', { class: cls, style: `background:${coinColor(b)}` }, String(b).replace(/^k(?=[A-Z])/, '').slice(0, 3));
  const tries = [n, n.replace(/^k(?=[A-Z])/, ''), b].filter((x, i, a) => x && a.indexOf(x) === i && !logoMiss.has(x));
  const next = () => { const t = tries.shift(); if (!t) return; const img = new Image(); img.alt = ''; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
    img.onload = () => { el.textContent = ''; el.classList.add('has-logo'); el.style.background = '#fff'; el.append(img); }; img.onerror = () => { logoMiss.add(t); next(); }; img.src = logoUrl(t); };
  next(); return el;
};
export const label = m => m.dex ? m.base : m.name;

// ------------------------------------------------------------------ your account, refreshed while the tab is visible
export const A = { addr: null, main: null, dexes: {}, spot: null, orders: [], fills: null, at: 0, loading: false };
let tick = 0;
export async function refresh(force = false) {
  if (!W.address || document.hidden || (A.loading && !force)) return;
  A.loading = true; const u = W.address;
  try {
    const dexes = mk.dexes.map(d => d.name);
    const wantDex = force || tick % 3 === 0;
    const [main, sp, ord, ...dx] = await Promise.all([account(u), spot(u).catch(() => null), openOrders(u).catch(() => []), ...(wantDex ? dexes.map(d => account(u, d).catch(() => null)) : [])]);
    if (W.address !== u) return;
    A.addr = u; A.main = main; A.spot = sp; A.orders = Array.isArray(ord) ? ord : [];
    if (wantDex) { dexes.forEach((d, i) => { A.dexes[d] = dx[i]; }); const dOrd = await Promise.all(dexes.filter(d => dx[dexes.indexOf(d)] && (dx[dexes.indexOf(d)].assetPositions || []).length).map(d => openOrders(u, d).catch(() => []))); A.dexOrders = dOrd.flat(); }
    A.orders = A.orders.concat(A.dexOrders || []);
    if (force || tick % 2 === 0) A.fills = await fills(u).catch(() => A.fills);
    A.at = Date.now(); tick++; emit('account', A);
  } catch (e) { emit('account', A); } finally { A.loading = false; }
}
export const positions = () => {
  const out = []; const add = (s, dex) => { for (const p of (s && s.assetPositions) || []) { const q = p.position; if (+q.szi) out.push({ ...q, dex, szi: +q.szi, entry: +q.entryPx, upnl: +q.unrealizedPnl, roe: +q.returnOnEquity, liq: q.liquidationPx ? +q.liquidationPx : null, margin: +q.marginUsed, value: +q.positionValue, lev: q.leverage && q.leverage.value }); } };
  add(A.main, ''); for (const d in A.dexes) add(A.dexes[d], d); return out;
};
setInterval(() => refresh(), 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(true); });

// ------------------------------------------------------------------ the bar
const cbtn = $('#connect'), bchip = $('#bchip');
function paintConnect() {
  cbtn.classList.toggle('solid', !W.address); cbtn.classList.toggle('ghost', !!W.address);
  cbtn.replaceChildren(...(W.address ? [W.icon ? h('img', { class: 'wi', src: W.icon, alt: '' }) : h('span', { class: 'dot' }), short(W.address)] : ['Connect']));
}
export async function connectFlow() { try { return await picker(); } catch { return null; } }
cbtn.addEventListener('click', connectFlow);
onWallet(() => { paintConnect(); A.main = null; A.dexes = {}; A.fills = null; A.orders = []; emit('account', A); refresh(true); });
function paintBroker() {
  const b = broker.get(); bchip.hidden = !b;
  if (b) bchip.replaceChildren(h('span', { class: 'av' }, (b.n || 'B').slice(0, 1).toUpperCase()), b.n || short(b.b), h('small', {}, (b.f / 1000).toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + '%'));
}
bchip.addEventListener('click', () => { const b = broker.get(); if (b) location.hash = '#/b/' + b.b; });

// the ticker: the busiest markets, live
const tk = $('#tk');
function paintTicker() {
  const top = [...mk.list.filter(m => !m.dex).sort((a, b) => b.vol - a.vol).slice(0, 12), ...mk.list.filter(m => m.kind === 'stock').sort((a, b) => b.vol - a.vol).slice(0, 8)];
  if (!top.length) return;
  const item = m => h('a', { href: '#/trade/' + encodeURIComponent(m.name), 'data-c': m.name }, h('b', {}, label(m)), h('span', { class: 'num', 'data-p': 1 }, px(mids[m.name] || m.mark)), h('span', { class: m.chg >= 0 ? 'up' : 'dn' }, pct(m.chg)));
  tk.replaceChildren(...top.map(item), ...top.map(item));
}
let tkT = 0;
on('mids', () => { const now = Date.now(); if (now - tkT < 1000) return; tkT = now; for (const a of tk.children) { const p = mids[a.dataset.c]; if (p) a.querySelector('[data-p]').textContent = px(p); } });

// ------------------------------------------------------------------ routes
const VIEWS = { overview: 'overview', trade: 'trade', markets: 'markets', funding: 'funding', traders: 'traders', brokers: 'brokers', b: 'brokers', receipts: 'receipts', r: 'receipts', portfolio: 'portfolio', protocol: 'protocol', status: 'status' };
let cleanup = null, current = '';
async function route() {
  if (/[?&]b=0x/i.test(location.hash) || /[?&]b=0x/i.test(location.search)) brokerFromUrl();
  const raw = (location.hash.replace(/^#\/?/, '') || 'overview').split('?')[0];
  const parts = raw.split('/').map(decodeURIComponent), name = VIEWS[parts[0]] ? parts[0] : (parts[0] === '' ? 'overview' : 'trade');
  const key = name + '/' + parts.slice(1).join('/'); if (key === current) return; current = key;
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === VIEWS[name] || (VIEWS[name] === 'brokers' && a.dataset.r === 'brokers') || (VIEWS[name] === 'receipts' && a.dataset.r === 'receipts')));
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  const view = $('#view'); view.replaceChildren(); view.style.animation = 'none'; void view.offsetWidth; view.style.animation = '';
  const mod = await import(`./views/${VIEWS[name]}.js?v=1`);
  if (current !== key) return;
  cleanup = mod.mount(view, { name, args: parts.slice(1) }) || null;
  if (name !== 'trade') scrollTo(0, 0);
  reveal();
}
export function reveal() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' });
  $$('.rv:not(.vis)').forEach(el => io.observe(el));
}
addEventListener('hashchange', route);

// ------------------------------------------------------------------ start
brokerFromUrl(); paintBroker(); paintConnect();
silent();
route();
loadMarkets().then(() => { paintTicker(); liveMids(mk.dexes.map(d => d.name)); refresh(true); }).catch(() => { toast('Hyperliquid is not answering', 'Prices will appear as soon as it does. Nothing here is cached or invented.', { err: true }); setTimeout(() => loadMarkets().then(paintTicker).catch(() => {}), 8000); });
