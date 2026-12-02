// AURO · funding, compared: the rate Hyperliquid, Binance and Bybit each charge on the same perp, annualised, live.
import { predicted, mk, on } from '../hl.js?v=1';
import { $$, h, pct, hm } from '../ui.js?v=1';
import { coinBadge, reveal } from '../app.js?v=1';

const V = [['HlPerp', 'Hyperliquid'], ['BinPerp', 'Binance'], ['BybitPerp', 'Bybit']];
const apr = (r, hrs) => r * (24 / hrs) * 365 * 100;
export function mount(root) {
  let rows = [], q = '', sortK = 'spread', dir = -1, onlyHl = true, at = 0;
  const statsEl = h('div', { class: 'stats' }), tableEl = h('div', {}), when = h('span', { class: 'muted num' });
  root.append(
    h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, 'Funding'), h('h1', { class: 'h1' }, 'Three venues, one board.'),
      h('p', { class: 'lede' }, 'Perps pay funding between longs and shorts. Hyperliquid, Binance and Bybit each set their own rate on the same coin, and the gaps are where hedgers and arbitrageurs live. Annualised from each venue\'s own interval, refreshed every minute.'),
      h('div', { style: 'height:24px' }), statsEl),
    h('section', { class: 'band dim' },
      h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:14px' },
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: true, onchange: e => { onlyHl = e.target.checked; paint(); } }), 'Only coins listed on Hyperliquid'),
        h('div', { class: 'row' }, when, h('input', { class: 'input', style: 'max-width:240px;height:38px', placeholder: 'Search', 'aria-label': 'Search', oninput: e => { q = e.target.value.trim().toUpperCase(); paint(); } }))),
      tableEl));
  async function load() {
    try {
      const raw = await predicted();
      rows = (raw || []).map(([coin, venues]) => {
        const v = {}, next = {}; for (const x of venues || []) { if (!x || !x[1]) continue; v[x[0]] = apr(+x[1].fundingRate, +x[1].fundingIntervalHours || 8); next[x[0]] = +x[1].nextFundingTime || null; }
        const vals = Object.entries(v); const mx = vals.length ? vals.reduce((a, b) => (b[1] > a[1] ? b : a)) : null, mn = vals.length ? vals.reduce((a, b) => (b[1] < a[1] ? b : a)) : null;
        return { coin, v, next, spread: vals.length > 1 ? mx[1] - mn[1] : null, hi: mx && mx[0], lo: mn && mn[0], hl: v.HlPerp ?? null };
      });
      at = Date.now(); paint();
    } catch { tableEl.replaceChildren(h('div', { class: 'empty' }, 'Hyperliquid did not answer. Retrying in a minute.')); }
  }
  function paint() {
    const list = rows.filter(r => (!onlyHl || r.hl != null) && (!q || r.coin.toUpperCase().includes(q)));
    const both = rows.filter(r => r.spread != null);
    const avgHl = rows.filter(r => r.hl != null), mean = avgHl.length ? avgHl.reduce((s, r) => s + r.hl, 0) / avgHl.length : null;
    const top = both.slice().sort((a, b) => b.spread - a.spread)[0];
    statsEl.replaceChildren(...[['Coins compared', rows.length ? String(rows.length) : '—'], ['On two venues or more', String(both.length)], ['Average Hyperliquid APR', mean == null ? '—' : pct(mean, 1)], ['Widest gap', top ? top.coin + ' · ' + pct(top.spread, 0).replace('+', '') : '—']].map(([k, v]) => h('div', {}, h('div', { class: 'k' }, k), h('div', { class: 'v num' }, v))));
    const key = r => sortK === 'coin' ? r.coin : sortK === 'spread' ? (r.spread ?? -1e9) : (r.v[sortK] ?? -1e9);
    list.sort((a, b) => { const x = key(a), y = key(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir; });
    const COLS = [['coin', 'Market'], ['HlPerp', 'Hyperliquid'], ['BinPerp', 'Binance'], ['BybitPerp', 'Bybit'], ['spread', 'Gap'], ['', 'Long here, short there']];
    tableEl.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...COLS.map(([k, l], i) => h('th', { class: (k ? 'sort' : '') + (i === 5 ? ' hide-m' : ''), onclick: () => { if (!k) return; if (sortK === k) dir = -dir; else { sortK = k; dir = k === 'coin' ? 1 : -1; } paint(); } }, l + (sortK === k ? (dir > 0 ? ' ↑' : ' ↓') : ''))))),
      h('tbody', {}, ...list.slice(0, 250).map(r => h('tr', { class: mk.by[r.coin] ? 'go' : '', onclick: () => { if (mk.by[r.coin]) location.hash = '#/trade/' + encodeURIComponent(r.coin); } },
        h('td', {}, h('span', { class: 'mk' }, coinBadge(r.coin), h('b', {}, r.coin))),
        ...V.map(([k]) => h('td', { class: r.v[k] == null ? 'muted' : r.v[k] < 0 ? 'dn' : '' }, r.v[k] == null ? '—' : pct(r.v[k], 1))),
        h('td', {}, r.spread == null ? '—' : h('b', { class: 'num' }, pct(r.spread, 1).replace('+', ''))),
        h('td', { class: 'hide-m muted' }, r.spread == null ? '—' : 'long ' + V.find(x => x[0] === r.lo)[1] + ', short ' + V.find(x => x[0] === r.hi)[1]))))));
    if (!list.length) tableEl.append(h('div', { class: 'empty' }, rows.length ? 'Nothing matches.' : 'Loading the board from Hyperliquid…'));
    when.textContent = at ? 'updated ' + new Date(at).toLocaleTimeString('en-GB', { hour12: false }) + ' · next Hyperliquid funding in ' + hm(3600000 - Date.now() % 3600000) : '';
    reveal();
  }
  paint(); load(); const t = setInterval(load, 60000); const off = on('markets', paint);
  return () => { clearInterval(t); off(); };
}
