// AURO · every market Hyperliquid lists: a heatmap of where the money moved, the 24/7 stock board, and the full table.
import { mk, mids, on, spotMarkets } from '../hl.js?v=1';
import { $, $$, h, px, usd, pct, hm, stockClock } from '../ui.js?v=1';
import { coinBadge, label, coinColor, reveal } from '../app.js?v=1';

// a squarified treemap: rectangles whose area is the 24h volume
function squarify(items, x, y, w, hh) {
  const out = [], total = items.reduce((s, i) => s + i.v, 0) || 1; let rest = items.map(i => ({ ...i, a: i.v / total * w * hh }));
  const worst = (row, side) => { const s = row.reduce((t, r) => t + r.a, 0), mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a)); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); };
  while (rest.length) {
    const side = Math.min(w, hh); let row = [rest[0]], i = 1;
    while (i < rest.length && worst([...row, rest[i]], side) <= worst(row, side)) { row.push(rest[i]); i++; }
    const s = row.reduce((t, r) => t + r.a, 0);
    if (w >= hh) { const cw = s / hh; let cy = y; for (const r of row) { const ch = r.a / cw; out.push({ ...r, x, y: cy, w: cw, h: ch }); cy += ch; } x += cw; w -= cw; }
    else { const ch = s / w; let cx = x; for (const r of row) { const cw = r.a / ch; out.push({ ...r, x: cx, y, w: cw, h: ch }); cx += cw; } y += ch; hh -= ch; }
    rest = rest.slice(i);
  }
  return out;
}
const heat = c => { if (c == null) return '#e7e0d0'; const t = Math.max(-1, Math.min(1, c / 6)); return t >= 0 ? `color-mix(in oklab, #0b9a70 ${Math.round(18 + t * 70)}%, #efe9dc)` : `color-mix(in oklab, #d24f2c ${Math.round(18 - t * 70)}%, #efe9dc)`; };

export function mount(root) {
  const offs = []; let tab = 'all', q = '', sortK = 'vol', dir = -1;
  const statsEl = h('div', { class: 'stats rv' }), mapEl = h('div', { class: 'heat', 'data-ovf': 1 }), clockEl = h('div', { class: 'clockband' }), stocksEl = h('div', {}), tableEl = h('div', { class: 'tblwrap' });
  let spot = null;
  const tabs = h('div', { class: 'tabs' }, ...[['all', 'All perps'], ['crypto', 'Crypto'], ['stock', 'Stocks'], ['other', 'Commodities & more'], ['spot', 'Spot']].map(([k, l]) => h('button', { class: k === tab ? 'on' : '', 'data-k': k, onclick: () => { tab = k; $$('[data-k]', tabs).forEach(b => b.classList.toggle('on', b.dataset.k === k)); paintTable(); } }, l)));
  root.append(
    h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, '01 — Markets'), h('h1', { class: 'h1' }, 'Every market on Hyperliquid.'),
      h('p', { class: 'lede' }, 'Crypto perps around the clock, and stock perps that keep trading after Wall Street closes. Read live from Hyperliquid in your browser.'), h('div', { style: 'height:26px' }), statsEl),
    h('section', { class: 'band dim' }, h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:16px' }, h('h2', { class: 'h2', style: 'margin:0' }, 'Where the money moved'), h('span', { class: 'muted', style: 'font-size:13px' }, 'Area is 24h volume. Colour is the 24h change.')), mapEl),
    h('section', { class: 'band' }, h('div', { class: 'split' }, h('div', {}, h('p', { class: 'eyebrow' }, 'Stocks, 24/7'), h('h2', { class: 'h2' }, 'Wall Street sleeps. These don\'t.'), h('p', { class: 'lede' }, 'Builder-deployed (HIP-3) perps track real stocks and keep trading nights, weekends and holidays, priced by their deployer\'s oracle while the exchange is shut.'), clockEl), stocksEl)),
    h('section', { class: 'band' }, h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:14px' }, tabs, h('input', { class: 'input', style: 'max-width:260px;height:38px', placeholder: 'Search', 'aria-label': 'Search markets', oninput: e => { q = e.target.value.trim().toUpperCase(); paintTable(); } })), tableEl),
  );

  function paintStats() {
    if (!mk.list.length) { statsEl.replaceChildren(h('div', {}, h('div', { class: 'k' }, 'Markets'), h('div', { class: 'v' }, mk.error ? 'Hyperliquid is not answering' : 'Loading…'))); return; }
    const vol = mk.list.reduce((s, m) => s + m.vol, 0), oi = mk.list.reduce((s, m) => s + m.oi, 0), st = mk.list.filter(m => m.kind === 'stock').length;
    statsEl.replaceChildren(...[['Markets', mk.list.length + ' across ' + (mk.dexes.length + 1) + ' dexes'], ['24h volume', usd(vol)], ['Open interest', usd(oi)], ['Stock perps', st + ' trading 24/7']].map(([k, v]) => h('div', {}, h('div', { class: 'k' }, k), h('div', { class: 'v num' }, v))));
  }
  function paintMap() {
    const W = mapEl.clientWidth || 1000, H = innerWidth < 860 ? 420 : 460;
    const items = mk.list.filter(m => m.vol > 0).sort((a, b) => b.vol - a.vol).slice(0, innerWidth < 860 ? 22 : 42).map(m => ({ m, v: m.vol }));
    if (!items.length) { mapEl.replaceChildren(h('div', { class: 'empty' }, 'Waiting for Hyperliquid…')); return; }
    const rects = squarify(items, 0, 0, W, H);
    mapEl.style.height = H + 'px';
    mapEl.replaceChildren(...rects.map((r, i) => h('a', { class: 'cell', href: '#/trade/' + encodeURIComponent(r.m.name), style: `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;background:${heat(r.m.chg)};animation-delay:${i * 18}ms` },
      r.w > 54 && r.h > 34 ? h('b', { style: `font-size:${Math.max(11, Math.min(30, Math.sqrt(r.w * r.h) / 7))}px` }, label(r.m)) : null,
      r.w > 70 && r.h > 54 ? h('span', { class: 'num' }, pct(r.m.chg)) : null,
      r.w > 110 && r.h > 80 ? h('small', { class: 'num' }, usd(r.m.vol)) : null)));
  }
  function paintClock() {
    const c = stockClock();
    const nowNy = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })), mins = nowNy.getHours() * 60 + nowNy.getMinutes();
    const arc = (a0, a1, r) => { const p = a => [100 + r * Math.sin(a / 1440 * Math.PI * 2), 100 - r * Math.cos(a / 1440 * Math.PI * 2)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 720 ? 1 : 0} 1 ${x1} ${y1}`; };
    const hand = mins / 1440 * 360;
    clockEl.replaceChildren(h('div', { class: 'dial', html: `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="86" fill="none" stroke="rgba(23,21,15,.1)" stroke-width="14"/><path d="${arc(0, 1439.9, 70)}" fill="none" stroke="url(#gr)" stroke-width="8" stroke-linecap="round"/><path d="${arc(570, 960, 86)}" fill="none" stroke="#17150f" stroke-width="14" stroke-linecap="butt"/><defs><linearGradient id="gr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b6ec3a"/><stop offset=".5" stop-color="#26bf8c"/><stop offset="1" stop-color="#1b8ee0"/></linearGradient></defs><g transform="rotate(${hand} 100 100)"><line x1="100" y1="100" x2="100" y2="22" stroke="#d24f2c" stroke-width="3" stroke-linecap="round"/></g><circle cx="100" cy="100" r="6" fill="#17150f"/></svg>` }),
      h('div', { class: 'dial-k' }, h('div', { class: 'row' }, h('span', { class: 'pill ' + (c.open ? 'ok' : '') }, h('i'), c.label), c.ms != null ? h('span', { class: 'muted num' }, c.next + ' ' + hm(c.ms)) : null),
        h('p', { class: 'fine', style: 'margin-top:10px' }, 'Outer ring: the New York regular session, 9:30 to 16:00 ET. Inner ring: when these perps trade. All 24 hours.')));
  }
  function paintStocks() {
    const s = mk.list.filter(m => m.kind === 'stock').sort((a, b) => b.vol - a.vol).slice(0, 10);
    if (!s.length) { stocksEl.replaceChildren(h('div', { class: 'empty' }, mk.list.length ? 'No stock perps listed right now.' : 'Loading…')); return; }
    stocksEl.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, 'Stock perp'), h('th', {}, 'Price'), h('th', {}, '24h'), h('th', { class: 'hide-m' }, 'Volume'))),
      h('tbody', {}, ...s.map(m => h('tr', { class: 'go', onclick: () => { location.hash = '#/trade/' + encodeURIComponent(m.name); } }, h('td', {}, h('span', { class: 'mk' }, coinBadge(m), h('b', {}, label(m)), h('span', { class: 'tag' }, m.dex))), h('td', { 'data-c': m.name }, px(mids[m.name] || m.mark)), h('td', { class: m.chg >= 0 ? 'up' : 'dn' }, pct(m.chg)), h('td', { class: 'hide-m' }, usd(m.vol)))))));
  }
  function paintSpot() {
    if (!spot) { tableEl.replaceChildren(h('div', { class: 'empty' }, 'Loading Hyperliquid spot…')); spotMarkets().then(l => { spot = l; if (tab === 'spot') paintSpot(); }).catch(() => tableEl.replaceChildren(h('div', { class: 'empty' }, 'Hyperliquid spot did not answer.'))); return; }
    const rows = spot.filter(m => !q || m.base.toUpperCase().includes(q)).sort((a, b) => b.vol - a.vol).slice(0, 200);
    tableEl.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...['Pair', 'Price', '24h', 'Volume', 'Market cap'].map((t, i) => h('th', { class: i > 3 ? 'hide-m' : '' }, t)))),
      h('tbody', {}, ...rows.map(m => h('tr', {}, h('td', {}, h('span', { class: 'mk' }, coinBadge(m.base), h('b', {}, m.base), h('span', { class: 'tag' }, '/' + m.quote))), h('td', {}, px(m.mark)), h('td', { class: m.chg >= 0 ? 'up' : 'dn' }, pct(m.chg)), h('td', {}, usd(m.vol)), h('td', { class: 'hide-m' }, m.mcap ? usd(m.mcap) : '—'))))));
    if (!rows.length) tableEl.append(h('div', { class: 'empty' }, 'Nothing matches.'));
  }
  function paintTable() {
    if (tab === 'spot') return paintSpot();
    const COLS = [['name', 'Market'], ['mark', 'Price'], ['chg', '24h'], ['vol', 'Volume'], ['oi', 'Open interest'], ['fund', 'Funding 1h'], ['apr', 'Funding APR'], ['maxLev', 'Max']];
    let rows = mk.list.filter(m => (tab === 'all' || (tab === 'other' ? !['crypto', 'stock'].includes(m.kind) : m.kind === tab)) && (!q || m.name.toUpperCase().includes(q)));
    rows.sort((a, b) => { const x = a[sortK], y = b[sortK]; return (typeof x === 'string' ? x.localeCompare(y) : (x ?? -1e18) - (y ?? -1e18)) * dir; });
    tableEl.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...COLS.map(([k, l], i) => h('th', { class: 'sort' + (i > 3 ? ' hide-m' : ''), onclick: () => { if (sortK === k) dir = -dir; else { sortK = k; dir = k === 'name' ? 1 : -1; } paintTable(); } }, l + (sortK === k ? (dir > 0 ? ' ↑' : ' ↓') : ''))))),
      h('tbody', {}, ...rows.slice(0, 300).map(m => h('tr', { class: 'go', onclick: () => { location.hash = '#/trade/' + encodeURIComponent(m.name); } },
        h('td', {}, h('span', { class: 'mk' }, coinBadge(m), h('b', {}, label(m)), m.dex ? h('span', { class: 'tag' }, m.dex) : null, m.kind !== 'crypto' && m.kind !== 'other' ? h('span', { class: 'tag' }, m.kind) : null)),
        h('td', { 'data-c': m.name }, px(mids[m.name] || m.mark)), h('td', { class: m.chg >= 0 ? 'up' : 'dn' }, pct(m.chg)), h('td', {}, usd(m.vol)), h('td', { class: 'hide-m' }, usd(m.oi)), h('td', { class: 'hide-m ' + (m.fund < 0 ? 'dn' : '') }, (m.fund * 100).toFixed(4) + '%'), h('td', { class: 'hide-m' }, pct(m.apr, 1)), h('td', { class: 'hide-m' }, m.maxLev + '×'))))));
    if (!rows.length) tableEl.append(h('div', { class: 'empty' }, mk.list.length ? 'Nothing matches.' : 'Loading markets from Hyperliquid…'));
  }
  const all = () => { paintStats(); paintMap(); paintStocks(); paintTable(); reveal(); };
  paintClock(); all();
  offs.push(on('markets', all));
  let t = 0; offs.push(on('mids', () => { const n = Date.now(); if (n - t < 1500) return; t = n; $$('[data-c]', root).forEach(td => { const p = mids[td.dataset.c]; if (p) td.textContent = px(p); }); }));
  const ro = new ResizeObserver(() => paintMap()); ro.observe(mapEl);
  const clk = setInterval(paintClock, 30000);
  return () => { offs.forEach(f => f()); ro.disconnect(); clearInterval(clk); };
}
