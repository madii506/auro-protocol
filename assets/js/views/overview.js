// AURO · overview: the protocol at a glance. Every number on this page is read live from Hyperliquid in your browser.
import { mk, mids, on, ws, candles, predicted } from '../hl.js?v=1';
import { $, $$, h, px, usd, pct, hm, stockClock, short, clockTime } from '../ui.js?v=1';
import { coinBadge, label, reveal } from '../app.js?v=1';

const WHALE = 25000;
const apr = (rate, hrs) => rate * (24 / hrs) * 365 * 100;
function spark(c, up) {
  if (!c || c.length < 2) return h('div', { class: 'spark' });
  const v = c.map(k => k.c), lo = Math.min(...v), hi = Math.max(...v), W = 160, H = 44;
  const d = v.map((y, i) => (i ? 'L' : 'M') + (i / (v.length - 1) * W).toFixed(1) + ' ' + (H - 3 - (y - lo) / ((hi - lo) || 1) * (H - 6)).toFixed(1)).join(' ');
  return h('div', { class: 'spark', html: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${up ? '#0b9a70' : '#d24f2c'}" stroke-width="1.8" vector-effect="non-scaling-stroke" class="drawline"/></svg>` });
}

export function mount(root) {
  const offs = [], subs = [], timers = [];
  const stats = h('div', { class: 'stats' }), movers = h('div', { class: 'movers' }), whales = h('div', { class: 'whales' }), wstat = h('p', { class: 'wstat num' }, 'Listening to Hyperliquid…');
  const stocksEl = h('div', { class: 'scards' }), clockEl = h('div', { class: 'clockband' }), fundEl = h('div', {});
  const step = (n, t, b) => h('div', {}, h('span', { class: 'step-n' }, n), h('b', {}, t), h('p', { class: 'muted', style: 'margin:6px 0 0' }, b));
  const card = (k, t, b, href, cta) => h('a', { class: 'ocard rv', href }, h('span', { class: 'k' }, k), h('h3', {}, t), h('p', {}, b), h('span', { class: 'go' }, cta, ' →'));
  root.append(
    h('section', { class: 'band ov-hero' },
      h('div', { class: 'ov-copy' },
        h('p', { class: 'eyebrow' }, 'The open broker protocol on Elysium'),
        h('h1', { class: 'ov-h1' }, h('span', {}, 'Every market.'), h('span', {}, 'Your wallet.'), h('span', { class: 'em' }, 'Any broker.')),
        h('p', { class: 'lede' }, 'Trade Hyperliquid\'s crypto perps and its stock perps that never close, from your own wallet. Anyone can run a broker with a link. No KYC, no dealing desk, and a public receipt for every fill.'),
        h('div', { class: 'row', style: 'margin-top:28px' }, h('a', { class: 'btn solid', href: '#/trade' }, 'Open the desk ', h('span', { class: 'arr' }, '→')), h('a', { class: 'btn ghost', href: '#/brokers' }, 'Run a broker'))),
      h('div', { class: 'ov-art' }, h('img', { src: '/assets/img/hermes.webp', alt: 'Hermes, painted in lime, teal and blue' }))),
    h('section', { class: 'band tight' }, stats),
    h('section', { class: 'band dim' }, h('div', { class: 'row between' }, h('div', {}, h('p', { class: 'eyebrow' }, '01 — Live'), h('h2', { class: 'h2' }, 'Biggest moves today')), h('a', { class: 'btn ghost sm', href: '#/markets' }, 'All markets ', h('span', { class: 'arr' }, '→'))), movers),
    h('section', { class: 'band' }, h('div', { class: 'split' },
      h('div', {}, h('p', { class: 'eyebrow' }, '02 — Whales'), h('h2', { class: 'h2' }, 'Big trades, as they print.'), h('p', { class: 'lede' }, 'Every fill of $25,000 or more across the busiest markets, straight from Hyperliquid\'s feed. Tap one to read the taker\'s receipts.'), wstat),
      whales)),
    h('section', { class: 'band dim' }, h('p', { class: 'eyebrow' }, '03 — How it works'), h('h2', { class: 'h2' }, 'Two signatures, then one click per trade.'),
      h('div', { class: 'grid3 rv', style: 'margin-top:18px' },
        step('1', 'Connect any wallet', 'Hyperliquid knows your account by its address. No signup, no KYC, no email.'),
        step('2', 'Approve once', 'Your wallet approves a session key for this browser, and your broker\'s fee if you came through one. That is all it ever signs.'),
        step('3', 'Trade, then verify', 'Orders go straight to Hyperliquid\'s book. Every fill gets a receipt you can check on Hyperliquid\'s own explorer.'))),
    h('section', { class: 'band' }, h('div', { class: 'split' }, h('div', {}, h('p', { class: 'eyebrow' }, '04 — Stocks, 24/7'), h('h2', { class: 'h2' }, 'Wall Street sleeps. These don\'t.'), h('p', { class: 'lede' }, 'Stock perps on Hyperliquid trade nights, weekends and holidays. Here is what they are doing right now.'), clockEl), stocksEl)),
    h('section', { class: 'band dim' }, h('div', { class: 'row between' }, h('div', {}, h('p', { class: 'eyebrow' }, '05 — Funding'), h('h2', { class: 'h2' }, 'The same coin, three funding rates.')), h('a', { class: 'btn ghost sm', href: '#/funding' }, 'Full board ', h('span', { class: 'arr' }, '→'))), h('p', { class: 'lede', style: 'margin-bottom:16px' }, 'Hyperliquid, Binance and Bybit charge different funding on the same perp. The widest gaps right now, annualised:'), fundEl),
    h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, '06 — The protocol'), h('h2', { class: 'h2' }, 'Built in the open.'),
      h('div', { class: 'cards3' },
        card('Brokers', 'A broker is a link', 'Hold 100 USDC on Hyperliquid, set a fee up to 0.1%, share your link. Hyperliquid pays the fee to your address.', '#/brokers', 'Open your broker'),
        card('Receipts', 'Every fill, on paper', 'Each fill next to the minute it happened in, with the transaction on Hyperliquid\'s explorer. Shareable, checkable.', '#/receipts', 'Read receipts'),
        card('Traders', 'The best, in public', 'The top accounts on Hyperliquid by profit. Open any of them and read its positions and fills.', '#/traders', 'See the board'),
        card('Elysium', 'Registry and fee router', 'Two contracts take brokers on-chain on Elysium. Written and compiling, not yet deployed or audited.', '#/protocol', 'Read the contracts'),
        card('Markets', 'Perps, spot, everything', 'Every market Hyperliquid lists, with a heatmap of where the money moved today.', '#/markets', 'Browse markets'),
        card('Status', 'Measured, not claimed', 'Latency to Hyperliquid, the live feed and Elysium\'s chain, checked by your own browser.', '#/status', 'Check status'))),
    h('section', { class: 'band dim token' }, h('p', { class: 'eyebrow' }, '07 — $AURO'), h('h2', { class: 'h2' }, 'One token, one job.'),
      h('p', { class: 'lede' }, '$AURO launches on Montra, on Elysium. Once the fee router is live, the protocol\'s share of every registered broker\'s fees buys $AURO and burns it. Until then nothing buys or burns anything, and this site shows no numbers for it.'),
      h('p', { class: 'warn' }, 'The contract address will appear here and on our X at the same moment. Anyone posting one before that is scamming you.')),
  );

  // ---------------------------------------------------------------- stats and movers
  let moversDone = false;
  function paintStats() {
    if (!mk.list.length) { stats.replaceChildren(h('div', {}, h('div', { class: 'k' }, 'Markets'), h('div', { class: 'v' }, mk.error ? 'Hyperliquid is not answering' : 'Loading…'))); return; }
    const vol = mk.list.reduce((s, m) => s + m.vol, 0), oi = mk.list.reduce((s, m) => s + m.oi, 0), st = mk.list.filter(m => m.kind === 'stock').length;
    stats.replaceChildren(...[['Markets live', mk.list.length + ' on ' + (mk.dexes.length + 1) + ' dexes'], ['24h volume', usd(vol)], ['Open interest', usd(oi)], ['Stock perps', st + ', open 24/7']].map(([k, v]) => h('div', {}, h('div', { class: 'k' }, k), h('div', { class: 'v num' }, v))));
  }
  async function paintMovers() {
    if (!mk.list.length || moversDone) return; moversDone = true;
    const liquid = mk.list.filter(m => m.vol > 2e6 && m.chg != null);
    const pick = [...liquid.sort((a, b) => b.chg - a.chg).slice(0, 4), ...liquid.sort((a, b) => a.chg - b.chg).slice(0, 4)];
    const cards = pick.map(m => { const c = h('a', { class: 'mcard', href: '#/trade/' + encodeURIComponent(m.name) }, h('div', { class: 'mk' }, coinBadge(m), h('b', {}, label(m)), m.dex ? h('span', { class: 'tag' }, m.dex) : null), h('div', { class: 'mp num', 'data-c': m.name }, px(mids[m.name] || m.mark)), h('div', { class: 'num ' + (m.chg >= 0 ? 'up' : 'dn') }, pct(m.chg)), h('div', { class: 'spark' })); return { m, c }; });
    movers.replaceChildren(...cards.map(x => x.c));
    await Promise.all(cards.map(async ({ m, c }) => { try { const k = await candles(m.name, '1h', Date.now() - 864e5); c.querySelector('.spark').replaceWith(spark(k, m.chg >= 0)); } catch {} }));
  }

  // ---------------------------------------------------------------- whales: big fills as they print
  let wcount = 0, wsum = 0; const t0 = Date.now(), agg = new Map();
  function onTrades(list) {
    for (const t of list) { const v = +t.px * +t.sz, k = t.hash || (t.coin + t.time + t.side); const a = agg.get(k) || { coin: t.coin, side: t.side, v: 0, px: +t.px, time: t.time, users: t.users, n: 0 }; a.v += v; a.n++; agg.set(k, a); }
  }
  timers.push(setInterval(() => {
    for (const [k, a] of agg) {
      if (Date.now() - a.time < 600) continue; agg.delete(k);
      if (a.v < WHALE) continue;
      wcount++; wsum += a.v;
      const m = mk.by[a.coin] || { name: a.coin, base: a.coin.split(':').pop() }, taker = a.users && (a.side === 'B' ? a.users[0] : a.users[1]);
      whales.prepend(h('a', { class: 'whale', href: taker ? '#/receipts/' + taker : '#/trade/' + encodeURIComponent(a.coin) }, coinBadge(m), h('b', {}, label(m)), h('span', { class: a.side === 'B' ? 'up' : 'dn' }, a.side === 'B' ? 'bought' : 'sold'), h('span', { class: 'num big' }, usd(a.v, 0)), h('span', { class: 'num muted' }, '@ ' + px(a.px)), h('span', { class: 'num muted t' }, clockTime(a.time))));
      while (whales.children.length > 12) whales.lastChild.remove();
    }
    const mins = Math.max(1, (Date.now() - t0) / 60000);
    if (wcount) wstat.textContent = `${wcount} whale fills since you opened this page · ${usd(wsum)} · ${(wcount / mins).toFixed(1)} a minute`;
  }, 500));
  let wsubbed = false;
  function subWhales() {
    if (wsubbed || !mk.list.length) return; wsubbed = true;
    const top = [...mk.list].sort((a, b) => b.vol - a.vol).slice(0, 14);
    for (const m of top) subs.push(ws.sub({ type: 'trades', coin: m.name }, onTrades));
  }

  // ---------------------------------------------------------------- stocks
  function paintStocks() {
    const c = stockClock();
    clockEl.replaceChildren(h('span', { class: 'pill ' + (c.open ? 'ok' : '') }, h('i'), c.label), c.ms != null ? h('span', { class: 'muted num' }, ' ' + c.next + ' ' + hm(c.ms)) : '');
    const s = mk.list.filter(m => m.kind === 'stock').sort((a, b) => b.vol - a.vol).slice(0, 8);
    if (!s.length) return stocksEl.replaceChildren(h('div', { class: 'empty' }, mk.list.length ? 'No stock perps listed right now.' : 'Loading…'));
    stocksEl.replaceChildren(...s.map(m => h('a', { class: 'scard', href: '#/trade/' + encodeURIComponent(m.name) }, coinBadge(m), h('div', {}, h('b', {}, label(m)), h('span', { class: 'num', 'data-c': m.name }, px(mids[m.name] || m.mark))), h('span', { class: 'num ' + (m.chg >= 0 ? 'up' : 'dn') }, pct(m.chg)))));
  }

  // ---------------------------------------------------------------- funding gaps
  predicted().then(rows => {
    const list = (rows || []).map(([coin, venues]) => { const v = Object.fromEntries((venues || []).filter(x => x && x[1]).map(([k, x]) => [k, apr(+x.fundingRate, +x.fundingIntervalHours || 8)])); const vals = Object.entries(v); if (vals.length < 2) return null; const mx = vals.reduce((a, b) => (b[1] > a[1] ? b : a)), mn = vals.reduce((a, b) => (b[1] < a[1] ? b : a)); return { coin, v, spread: mx[1] - mn[1], hi: mx[0], lo: mn[0] }; }).filter(Boolean).sort((a, b) => b.spread - a.spread).slice(0, 6);
    const V = { HlPerp: 'Hyperliquid', BinPerp: 'Binance', BybitPerp: 'Bybit' };
    fundEl.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...['Market', 'Hyperliquid', 'Binance', 'Bybit', 'Gap'].map(t => h('th', {}, t)))),
      h('tbody', {}, ...list.map(r => h('tr', { class: 'go', onclick: () => { location.hash = '#/trade/' + encodeURIComponent(r.coin); } }, h('td', {}, h('span', { class: 'mk' }, coinBadge(r.coin), h('b', {}, r.coin))),
        ...['HlPerp', 'BinPerp', 'BybitPerp'].map(k => h('td', { class: r.v[k] == null ? 'muted' : r.v[k] < 0 ? 'dn' : '' }, r.v[k] == null ? '—' : pct(r.v[k], 1))), h('td', {}, h('b', {}, pct(r.spread, 1).replace('+', '')), h('span', { class: 'muted' }, ' ' + V[r.lo] + ' → ' + V[r.hi])))))));
  }).catch(() => fundEl.replaceChildren(h('div', { class: 'empty' }, 'Hyperliquid did not answer. The board will fill in on the funding page.')));

  const all = () => { paintStats(); paintMovers(); paintStocks(); subWhales(); reveal(); };
  all(); offs.push(on('markets', all));
  let tt = 0; offs.push(on('mids', () => { const n = Date.now(); if (n - tt < 1500) return; tt = n; $$('[data-c]', root).forEach(e => { const p = mids[e.dataset.c]; if (p) e.textContent = px(p); }); }));
  timers.push(setInterval(paintStocks, 30000));
  return () => { offs.forEach(f => f()); subs.forEach(f => f()); timers.forEach(clearInterval); };
}
