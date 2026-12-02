// AURO · the desk. Crypto and stock perps on Hyperliquid, signed in your browser, routed through your broker's code.
import { mk, mids, on, ws, candles, fees as userFees, EXPLORER } from '../hl.js?v=1';
import { W } from '../wallet.js?v=1';
import * as X from '../exchange.js?v=1';
import { Chart } from '../chart.js?v=1';
import { $, $$, h, px, usd, pct, num, short, toast, stockClock, hm, clockTime } from '../ui.js?v=1';
import { broker, A, refresh, positions, connectFlow, coinBadge, label } from '../app.js?v=1';

const IV = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 };
const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

export function mount(root, { args }) {
  const offs = [], subs = [];
  let m = null, iv = store.get('auro:iv', '1h'), side = 'B', type = 'market', unit = 'usd', lev = 5, reduce = false, withTp = false, approved = null, fee = null, busy = false, bookTab = 'book', acctTab = 'pos';
  const want = args[0] || store.get('auro:coin', 'BTC');

  // ---------------------------------------------------------------- layout
  const head = h('div', { class: 't-head' });
  const ohlc = h('span', { class: 'ohlc' });
  const cbar = h('div', { class: 'cbar' }, ...Object.keys(IV).map(k => h('button', { 'data-iv': k, onclick: () => setIv(k) }, k === '1d' ? '1D' : k)), ohlc);
  const cv = h('canvas', { 'aria-label': 'Price chart' });
  const chartEl = h('section', { class: 't-chart' }, cbar, h('div', { class: 'cwrap' }, cv));
  const chart = new Chart(cv, { onHover: k => { ohlc.textContent = k ? `O ${px(k.o)}  H ${px(k.h)}  L ${px(k.l)}  C ${px(k.c)}` : ''; } });
  const asks = h('div', { class: 'side asks' }), bids = h('div', { class: 'side bids' }), midRow = h('div', { class: 'mid' });
  const bookEl = h('div', { class: 'book' }, h('div', { class: 'hd' }, h('span', {}, 'Price'), h('span', {}, 'Size'), h('span', {}, 'Total')), asks, midRow, bids);
  const tradesEl = h('div', { class: 'trades', hidden: true });
  const bookTabs = h('div', { class: 'ptabs' }, h('button', { class: 'on', 'data-t': 'book', onclick: () => setBookTab('book') }, 'Book'), h('button', { 'data-t': 'trades', onclick: () => setBookTab('trades') }, 'Trades'));
  const bookPanel = h('section', { class: 't-book' }, bookTabs, bookEl, tradesEl);
  const ticket = h('section', { class: 't-ticket', 'aria-label': 'Order ticket' });
  const acctTabs = h('div', { class: 'ptabs' }), acctBody = h('div', { class: 'scroll' });
  const acct = h('section', { class: 't-acct' }, acctTabs, acctBody);
  root.append(h('div', { class: 'trade' }, head, chartEl, bookPanel, ticket, acct));

  // ---------------------------------------------------------------- header
  function paintHead() {
    if (!m) { head.replaceChildren(h('span', { class: 'muted' }, mk.error ? 'Hyperliquid is not answering right now.' : 'Loading markets from Hyperliquid…')); return; }
    const mid = mids[m.name] || m.mark, nextF = 3600000 - Date.now() % 3600000;
    const parts = [
      h('button', { class: 'mbtn', onclick: openPicker, 'aria-label': 'Change market' }, coinBadge(m), label(m), m.dex ? h('span', { class: 'pill' }, m.dex) : null, h('span', { class: 'car' }, '▾')),
      h('div', { class: 'hs' }, h('span', { class: 'k' }, 'Mark'), h('span', { class: 'big num', id: 'hmid' }, px(mid))),
      h('div', { class: 'hs' }, h('span', { class: 'k' }, '24h'), h('span', { class: 'v num ' + (m.chg >= 0 ? 'up' : 'dn') }, pct(m.chg))),
      h('div', { class: 'hs' }, h('span', { class: 'k' }, '24h volume'), h('span', { class: 'v num' }, usd(m.vol))),
      h('div', { class: 'hs' }, h('span', { class: 'k' }, 'Open interest'), h('span', { class: 'v num' }, usd(m.oi))),
      h('div', { class: 'hs' }, h('span', { class: 'k' }, 'Funding / next'), h('span', { class: 'v num ' + (m.fund >= 0 ? '' : 'dn') }, (m.fund * 100).toFixed(4) + '%', h('span', { class: 'muted' }, ' · ' + hm(nextF)))),
      h('div', { class: 'hs' }, h('span', { class: 'k' }, 'Max leverage'), h('span', { class: 'v num' }, m.maxLev + '×')),
    ];
    if (m.kind === 'stock') { const c = stockClock(); parts.push(h('span', { class: 'sclock' + (c.open ? ' open' : '') }, h('i'), `${c.label}${c.ms != null ? ' · ' + c.next + ' ' + hm(c.ms) : ''} · this perp trades 24/7`)); }
    head.replaceChildren(...parts);
  }

  // ---------------------------------------------------------------- chart
  async function loadChart() {
    if (!m) return; const name = m.name, step = IV[iv];
    $$('.cbar [data-iv]', root).forEach(b => b.classList.toggle('on', b.dataset.iv === iv));
    chart.empty = 'Loading candles…'; chart.set([], step);
    try { const c = await candles(name, iv, Date.now() - step * 300); if (m && m.name === name) { chart.empty = c.length ? '' : 'No candles for this market yet.'; chart.set(c, step); paintMarks(); } }
    catch { chart.empty = 'Hyperliquid did not answer. Retrying…'; chart.draw(); setTimeout(() => { if (m && m.name === name) loadChart(); }, 6000); }
  }
  function setIv(k) { iv = k; store.set('auro:iv', k); resub(); loadChart(); }
  const paintMarks = () => chart.setMarks((A.fills || []).filter(f => m && f.coin === m.name).map(f => ({ time: f.time, px: +f.px, side: f.side })));

  // ---------------------------------------------------------------- book and tape
  let lastBook = null;
  function paintBook(d) {
    lastBook = d; if (!d || !d.levels) return;
    const n = innerWidth < 860 ? 9 : 13, [b, a] = d.levels, bs = b.slice(0, n), as = a.slice(0, n);
    let cb = 0, ca = 0; const tb = bs.map(l => (cb += +l.sz)), ta = as.map(l => (ca += +l.sz)), max = Math.max(cb, ca) || 1;
    const row = (l, tot) => h('div', { class: 'lv', onclick: () => { setType('limit'); $('#t-price', ticket).value = l.px; summary(); } }, h('i', { style: `width:${(tot / max * 100).toFixed(1)}%` }), h('span', { class: 'num' }, px(+l.px)), h('span', { class: 'num' }, num(+l.sz, 4)), h('span', { class: 'num' }, num(tot, 3)));
    asks.replaceChildren(...as.map((l, i) => row(l, ta[i])).reverse());
    bids.replaceChildren(...bs.map((l, i) => row(l, tb[i])));
    if (bs[0] && as[0]) { const bb = +bs[0].px, aa = +as[0].px, sp = aa - bb; midRow.replaceChildren(h('span', { class: 'num' }, px((aa + bb) / 2)), h('small', { class: 'num' }, 'spread ' + px(sp) + ' · ' + (sp / aa * 1e4).toFixed(1) + ' bps')); }
  }
  function onTrades(list) {
    for (const t of list.slice(0, 6)) tradesEl.prepend(h('div', { class: 'tr' }, h('span', { class: 'num ' + (t.side === 'B' ? 'up' : 'dn') }, px(+t.px)), h('span', { class: 'num' }, num(+t.sz, 4)), h('span', { class: 'num' }, clockTime(t.time))));
    while (tradesEl.children.length > 40) tradesEl.lastChild.remove();
  }
  function setBookTab(t) { bookTab = t; $$('[data-t]', bookTabs).forEach(b => b.classList.toggle('on', b.dataset.t === t)); bookEl.hidden = t !== 'book'; tradesEl.hidden = t !== 'trades'; }
  function resub() {
    subs.splice(0).forEach(f => f());
    if (!m) return;
    subs.push(ws.sub({ type: 'l2Book', coin: m.name }, paintBook));
    subs.push(ws.sub({ type: 'trades', coin: m.name }, onTrades));
    subs.push(ws.sub({ type: 'candle', coin: m.name, interval: iv }, k => chart.update({ t: k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v })));
  }

  // ---------------------------------------------------------------- ticket
  function avail() { const s = m && m.dex ? A.dexes[m.dex] : A.main; return s ? +s.withdrawable : null; }
  function paintTicket() {
    if (!m) { ticket.replaceChildren(); return; }
    const b = broker.get(), nm = label(m);
    ticket.replaceChildren(...[
      h('div', { class: 'seg' }, h('button', { class: 'buy' + (side === 'B' ? ' on' : ''), onclick: () => { side = 'B'; paintTicket(); } }, 'Buy · Long'), h('button', { class: 'sell' + (side === 'A' ? ' on' : ''), onclick: () => { side = 'A'; paintTicket(); } }, 'Sell · Short')),
      h('div', { class: 'seg small' }, h('button', { class: type === 'market' ? 'on' : '', onclick: () => setType('market') }, 'Market'), h('button', { class: type === 'limit' ? 'on' : '', onclick: () => setType('limit') }, 'Limit')),
      h('div', { class: 'fld' }, h('label', {}, 'Size', h('b', { class: 'num', id: 't-avail' }, '')),
        h('div', { class: 'inwrap' }, h('input', { class: 'input', id: 't-size', inputmode: 'decimal', placeholder: '0.00', autocomplete: 'off', oninput: summary }), h('button', { class: 'unit', id: 't-unit', onclick: () => { unit = unit === 'usd' ? 'coin' : 'usd'; $('#t-size', ticket).value = ''; paintTicket(); } }, unit === 'usd' ? 'USD' : nm))),
      h('div', { class: 'pcts' }, ...[10, 25, 50, 100].map(p => h('button', { onclick: () => fillPct(p) }, p + '%'))),
      type === 'limit' ? h('div', { class: 'fld' }, h('label', {}, 'Limit price', h('b', {}, h('button', { class: 'copy', onclick: () => { $('#t-price', ticket).value = String(mids[m.name] || m.mid); summary(); } }, 'use mid'))), h('input', { class: 'input num', id: 't-price', inputmode: 'decimal', placeholder: px(mids[m.name] || m.mid), oninput: summary })) : null,
      h('div', { class: 'fld' }, h('label', {}, 'Leverage', h('b', {}, m.onlyIso ? 'isolated' : 'cross')), h('div', { class: 'lev' }, h('input', { type: 'range', min: 1, max: m.maxLev, value: Math.min(lev, m.maxLev), id: 't-lev', 'aria-label': 'Leverage', oninput: e => { lev = +e.target.value; $('#t-levo', ticket).textContent = lev + '×'; summary(); } }), h('output', { id: 't-levo' }, Math.min(lev, m.maxLev) + '×'))),
      h('div', { class: 'row', style: 'gap:18px' }, h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: reduce, onchange: e => { reduce = e.target.checked; } }), 'Reduce only'), type === 'market' ? h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: withTp, onchange: e => { withTp = e.target.checked; $('.tpsl', ticket).classList.toggle('on', withTp); } }), 'Take profit / stop loss') : null),
      h('div', { class: 'tpsl' + (withTp && type === 'market' ? ' on' : '') }, h('input', { class: 'input num', id: 't-tp', inputmode: 'decimal', placeholder: 'TP price' }), h('input', { class: 'input num', id: 't-sl', inputmode: 'decimal', placeholder: 'SL price' })),
      h('div', { class: 'sum', id: 't-sum' }),
      h('button', { class: 'go-btn', id: 't-go', onclick: go }, '…'),
      b ? h('div', { class: 'broker-row' }, h('span', { class: 'av' }), h('div', {}, h('b', {}, 'Broker · ' + (b.n || short(b.b))), h('small', {}, short(b.b) + ' · fee ' + X.feeStr(b.f))), h('a', { href: '#/b/' + b.b }, 'details'))
        : h('div', { class: 'broker-row' }, h('span', { class: 'av', style: 'background:var(--paper-lo)' }), h('div', {}, h('b', {}, 'No broker'), h('small', {}, 'Trading direct: no broker fee')), h('a', { href: '#/brokers' }, 'run one')),
      h('p', { class: 'fine' }, 'Orders are signed in this browser by a session key your wallet approved, and sent straight to Hyperliquid. Auro never holds funds and never sees your wallet key.'),
    ].filter(Boolean));
    summary();
  }
  function setType(t) { if (type === t) return; type = t; paintTicket(); }
  function sizeCoin() {
    const v = parseFloat(($('#t-size', ticket) || {}).value); if (!(v > 0)) return 0;
    const p = type === 'limit' ? parseFloat(($('#t-price', ticket) || {}).value) || (mids[m.name] || m.mid) : (mids[m.name] || m.mid);
    return unit === 'usd' ? v / p : v;
  }
  function fillPct(p) {
    const av = avail(); if (!(av > 0)) { toast('Nothing to size from yet', W.address ? 'This account has no free margin on this market.' : 'Connect a wallet to size from your balance.'); return; }
    const usdMax = av * Math.min(lev, m.maxLev) * p / 100 * .985, mid = mids[m.name] || m.mid;
    $('#t-size', ticket).value = unit === 'usd' ? usdMax.toFixed(2) : X.round.sz(usdMax / mid, m.szDec); summary();
  }
  function summary() {
    const s = $('#t-sum', ticket); if (!s || !m) return;
    const sz = sizeCoin(), mid = mids[m.name] || m.mid, price = type === 'limit' ? parseFloat(($('#t-price', ticket) || {}).value) || null : mid;
    const ntl = sz && price ? sz * price : null, b = broker.get(), L = Math.min(lev, m.maxLev);
    const taker = fee ? +fee.userCrossRate : null, maker = fee ? +fee.userAddRate : null;
    const av = avail(); $('#t-avail', ticket).textContent = av != null ? 'free ' + usd(av) : '';
    s.replaceChildren(
      h('div', {}, h('span', {}, type === 'market' ? 'Est. price' : 'Limit'), h('b', {}, price ? px(price) : '—')),
      h('div', {}, h('span', {}, 'Size'), h('b', {}, sz ? num(X.round.sz(sz, m.szDec), m.szDec) + ' ' + label(m) : '—')),
      h('div', {}, h('span', {}, 'Notional · margin'), h('b', {}, ntl ? usd(ntl) + ' · ' + usd(ntl / L) : '—')),
      h('div', {}, h('span', {}, 'Hyperliquid fee'), h('b', {}, taker != null && ntl ? usd(ntl * (type === 'market' ? taker : maker), 3) + ' (' + ((type === 'market' ? taker : maker) * 100).toFixed(3) + '%)' : taker != null ? ((type === 'market' ? taker : maker) * 100).toFixed(3) + '%' : '—')),
      h('div', {}, h('span', {}, 'Broker fee'), h('b', {}, b ? (ntl ? usd(ntl * b.f / 1e5, 3) + ' ' : '') + '(' + X.feeStr(b.f) + ')' : 'none')),
    );
    paintGo();
  }
  function paintGo() {
    const g = $('#t-go', ticket); if (!g || !m) return;
    const b = broker.get(); g.className = 'go-btn'; g.disabled = busy;
    if (!W.address) g.textContent = 'Connect wallet';
    else if (!X.agent()) g.textContent = 'Enable trading · one signature';
    else if (b && approved != null && approved < b.f) g.textContent = 'Approve broker fee · ' + X.feeStr(b.f);
    else { g.classList.add(side === 'B' ? 'buy' : 'sell'); g.textContent = (type === 'market' ? (side === 'B' ? 'Buy ' : 'Sell ') : side === 'B' ? 'Place buy limit · ' : 'Place sell limit · ') + label(m); }
  }
  async function checkBroker() {
    const b = broker.get(); approved = null;
    if (b && W.address) approved = await X.brokerApproved(W.address, b.b);
    paintGo();
  }
  async function go() {
    const g = $('#t-go', ticket), b = broker.get();
    if (!W.address) return connectFlow();
    busy = true; g.classList.add('busy');
    try {
      if (!X.agent()) { await X.approveAgent(); toast('Trading enabled', 'A session key for this browser is approved. Orders no longer need a wallet pop-up.'); return; }
      if (b && approved != null && approved < b.f) { await X.approveBroker(b.b, b.f); approved = b.f; toast('Broker approved', `${b.n || short(b.b)} may charge up to ${X.feeStr(b.f)} on orders you send through it.`); return; }
      const sz = sizeCoin(); if (!(sz > 0)) throw new Error('Enter a size first.');
      const L = Math.min(lev, m.maxLev), lk = 'auro:lev:' + W.address + ':' + m.asset;
      if (store.get(lk, null) !== L) { await X.setLeverage(m, L); store.set(lk, L); }
      const isBuy = side === 'B', opt = { reduceOnly: reduce, broker: b };
      let st;
      if (type === 'market') st = await X.market(m, isBuy, sz, opt);
      else { const p = parseFloat($('#t-price', ticket).value); if (!(p > 0)) throw new Error('Enter a limit price.'); st = await X.limit(m, isBuy, sz, p, opt); }
      if (st && st.filled) {
        toast('Filled', `${num(+st.filled.totalSz, 6)} ${label(m)} at ${px(+st.filled.avgPx)}. <a href="#/r/${W.address}/o${st.filled.oid}">Receipt →</a>`);
        if (withTp && type === 'market') { const tp = parseFloat($('#t-tp', ticket).value), sl = parseFloat($('#t-sl', ticket).value); if (tp > 0 || sl > 0) { const done = await X.tpsl(m, (isBuy ? 1 : -1) * +st.filled.totalSz, tp, sl, b); if (done.length) toast('Protection set', done.map(d => d.toUpperCase()).join(' and ') + ' placed as reduce-only triggers.'); } }
      } else if (st && st.resting) toast('Order resting', `Order ${st.resting.oid} is on the book.`);
      else toast('Sent', 'Hyperliquid accepted the order.');
      $('#t-size', ticket).value = ''; summary(); refresh(true);
    } catch (e) {
      const msg = /reject|denied|4001/i.test(e.message || '') ? 'You declined the request in your wallet.' : e.message;
      toast('Not sent', msg, { err: true });
    } finally { busy = false; g.classList.remove('busy'); paintGo(); }
  }

  // ---------------------------------------------------------------- your account
  function paintAcct() {
    const P = positions(), O = A.orders || [], F = (A.fills || []).slice(0, 60);
    acctTabs.replaceChildren(...[['pos', 'Positions', P.length], ['ord', 'Open orders', O.length], ['fills', 'Fills', null]].map(([k, l, n]) => h('button', { class: acctTab === k ? 'on' : '', onclick: () => { acctTab = k; paintAcct(); } }, l + (n ? ' · ' + n : ''))));
    if (!W.address) { acctBody.replaceChildren(h('div', { class: 'empty' }, h('b', {}, 'Connect a wallet'), ' to see your positions, orders and fills. Hyperliquid reads them by your address.')); return; }
    if (!A.main) { acctBody.replaceChildren(h('div', { class: 'empty' }, 'Reading your account from Hyperliquid…')); return; }
    const M = n => mk.by[n] || { name: n, base: n.includes(':') ? n.split(':')[1] : n };
    if (acctTab === 'pos') {
      if (!P.length) return acctBody.replaceChildren(h('div', { class: 'empty' }, 'No open positions.'));
      acctBody.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...['Market', 'Size', 'Entry', 'Mark', 'PnL', 'Liq.', 'Margin', ''].map(t => h('th', {}, t)))),
        h('tbody', {}, ...P.map(p => { const mm = M(p.coin), mark = mids[p.coin] || mm.mark; return h('tr', {},
          h('td', {}, h('a', { class: 'mk', href: '#/trade/' + encodeURIComponent(p.coin), style: 'text-decoration:none' }, coinBadge(mm), h('b', {}, label(mm)), h('span', { class: 'tag' }, (p.lev || '') + '×'))),
          h('td', { class: p.szi > 0 ? 'up' : 'dn' }, num(p.szi, 6)), h('td', {}, px(p.entry)), h('td', {}, px(mark)),
          h('td', { class: p.upnl >= 0 ? 'up' : 'dn' }, usd(p.upnl), ' ', h('span', { class: 'muted' }, pct(p.roe * 100, 1))), h('td', {}, px(p.liq)), h('td', {}, usd(p.margin)),
          h('td', {}, h('button', { class: 'btn xs ghost', onclick: async e => { e.target.disabled = true; try { await X.close(mm, p.szi, broker.get()); toast('Closing', label(mm) + ' position closed at market.'); refresh(true); } catch (err) { toast('Not closed', err.message, { err: true }); } finally { e.target.disabled = false; } } }, 'Close'))); }))));
    } else if (acctTab === 'ord') {
      if (!O.length) return acctBody.replaceChildren(h('div', { class: 'empty' }, 'No open orders.'));
      acctBody.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...['Market', 'Side', 'Type', 'Price', 'Size', 'Placed', ''].map(t => h('th', {}, t)))),
        h('tbody', {}, ...O.map(o => { const mm = M(o.coin); return h('tr', {}, h('td', {}, h('span', { class: 'mk' }, coinBadge(mm), h('b', {}, label(mm)))), h('td', { class: o.side === 'B' ? 'up' : 'dn' }, o.side === 'B' ? 'Buy' : 'Sell'), h('td', {}, o.orderType || 'Limit', o.reduceOnly ? ' · RO' : ''), h('td', {}, px(+(o.isTrigger ? o.triggerPx : o.limitPx))), h('td', {}, num(+o.sz, 6)), h('td', {}, clockTime(o.timestamp)),
          h('td', {}, h('button', { class: 'btn xs ghost', onclick: async e => { e.target.disabled = true; try { await X.cancel(mm, o.oid); toast('Cancelled', 'Order ' + o.oid + ' is off the book.'); refresh(true); } catch (err) { toast('Not cancelled', err.message, { err: true }); e.target.disabled = false; } } }, 'Cancel'))); }))));
    } else {
      if (!F.length) return acctBody.replaceChildren(h('div', { class: 'empty' }, A.fills ? 'No fills yet.' : 'Reading your fills…'));
      acctBody.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...['Time', 'Market', 'Direction', 'Price', 'Size', 'Fee', 'Broker fee', ''].map(t => h('th', {}, t)))),
        h('tbody', {}, ...F.map(f => { const mm = M(f.coin); return h('tr', { class: 'go', onclick: () => { location.hash = `#/r/${W.address}/${f.tid}`; } }, h('td', {}, new Date(f.time).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })), h('td', {}, h('span', { class: 'mk' }, coinBadge(mm), h('b', {}, label(mm)))), h('td', { class: f.side === 'B' ? 'up' : 'dn' }, f.dir || (f.side === 'B' ? 'Buy' : 'Sell')), h('td', {}, px(+f.px)), h('td', {}, num(+f.sz, 6)), h('td', {}, num(+f.fee, 4) + ' ' + (f.feeToken || '')), h('td', {}, f.builderFee ? num(+f.builderFee, 4) : '—'), h('td', {}, h('span', { class: 'muted' }, 'receipt →'))); }))));
    }
  }

  // ---------------------------------------------------------------- market picker
  function openPicker() {
    let tab = 'all', q = '';
    const bg = h('div', { class: 'pick-bg' }), list = h('div', { class: 'list' });
    const input = h('input', { class: 'input', placeholder: 'Search BTC, NVDA, gold…', 'aria-label': 'Search markets', oninput: e => { q = e.target.value.trim().toUpperCase(); draw(); }, onkeydown: e => { if (e.key === 'Enter') { const r = list.querySelector('tr.go'); r && r.click(); } if (e.key === 'Escape') close(); } });
    const tabs = h('div', { class: 'tabs' }, ...[['all', 'All'], ['crypto', 'Crypto'], ['stock', 'Stocks'], ['other', 'Commodities & more']].map(([k, l]) => h('button', { class: k === tab ? 'on' : '', 'data-k': k, onclick: () => { tab = k; $$('[data-k]', tabs).forEach(b => b.classList.toggle('on', b.dataset.k === k)); draw(); } }, l)));
    const box = h('div', { class: 'pick', role: 'dialog', 'aria-label': 'Choose a market' }, h('div', { class: 'top' }, input, tabs), list);
    const close = () => { bg.classList.remove('on'); box.classList.remove('on'); setTimeout(() => { bg.remove(); box.remove(); }, 250); };
    bg.addEventListener('click', close);
    function draw() {
      const rows = mk.list.filter(x => (tab === 'all' || (tab === 'other' ? !['crypto', 'stock'].includes(x.kind) : x.kind === tab)) && (!q || x.name.toUpperCase().includes(q))).sort((a, b) => b.vol - a.vol).slice(0, 80);
      list.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, 'Market'), h('th', {}, 'Price'), h('th', {}, '24h'), h('th', { class: 'hide-m' }, 'Volume'))),
        h('tbody', {}, ...rows.map(x => h('tr', { class: 'go', onclick: () => { close(); location.hash = '#/trade/' + encodeURIComponent(x.name); } }, h('td', {}, h('span', { class: 'mk' }, coinBadge(x), h('b', {}, label(x)), x.dex ? h('span', { class: 'tag' }, x.dex) : null)), h('td', {}, px(mids[x.name] || x.mark)), h('td', { class: x.chg >= 0 ? 'up' : 'dn' }, pct(x.chg)), h('td', { class: 'hide-m' }, usd(x.vol)))))));
    }
    draw(); document.body.append(bg, box); requestAnimationFrame(() => { bg.classList.add('on'); box.classList.add('on'); input.focus(); });
  }

  // ---------------------------------------------------------------- wiring
  function pick() {
    const name = decodeURIComponent(want); m = mk.by[name] || mk.by[name.toUpperCase()] || mk.by['BTC'] || mk.list[0] || null;
    if (!m) return paintHead();
    store.set('auro:coin', m.name); lev = Math.min(store.get('auro:levpref:' + m.name, Math.min(5, m.maxLev)), m.maxLev);
    paintHead(); paintTicket(); resub(); loadChart(); paintAcct(); checkBroker();
  }
  if (mk.list.length) pick(); else { paintHead(); offs.push(on('markets', () => { if (!m) pick(); })); }
  offs.push(on('mids', () => { if (!m) return; const el = $('#hmid', head), p = mids[m.name]; if (el && p) { el.textContent = px(p); } chart.tickLast(p); }));
  offs.push(on('account', () => { paintAcct(); paintMarks(); summary(); }));
  offs.push(on('agent', paintGo));
  offs.push(on('broker', () => { paintTicket(); checkBroker(); }));
  const wOff = (() => { let last = W.address; const f = () => { if (W.address !== last) { last = W.address; fee = null; checkBroker(); loadFees(); paintTicket(); } }; const t = setInterval(f, 800); return () => clearInterval(t); })();
  async function loadFees() { fee = null; if (W.address) { try { fee = await userFees(W.address); } catch { fee = null; } summary(); } }
  loadFees();
  const clock = setInterval(paintHead, 30000);
  const levSave = () => { if (m) store.set('auro:levpref:' + m.name, lev); };
  return () => { offs.forEach(f => f()); subs.forEach(f => f()); chart.destroy(); clearInterval(clock); wOff(); levSave(); $$('.pick,.pick-bg').forEach(e => e.remove()); };
}
