// AURO · a portfolio: any Hyperliquid account, read live. Yours gets the controls: move USDC, manage the session key.
import { mk, mids, account, spot, portfolio as hist, on } from '../hl.js?v=1';
import { W } from '../wallet.js?v=1';
import * as X from '../exchange.js?v=1';
import { $, $$, h, px, usd, pct, num, short, isAddr, toast, ago } from '../ui.js?v=1';
import { connectFlow, coinBadge, label, refresh, broker, reveal } from '../app.js?v=1';

export function mount(root, { args }) {
  const who = isAddr(args[0]) ? args[0].toLowerCase() : W.address;
  if (!who) {
    const input = h('input', { class: 'input mono', placeholder: '0x… any Hyperliquid address', 'aria-label': 'Address', onkeydown: e => { if (e.key === 'Enter' && isAddr(e.target.value.trim())) location.hash = '#/portfolio/' + e.target.value.trim().toLowerCase(); } });
    root.append(h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, '04 — Portfolio'), h('h1', { class: 'h1' }, 'Your account, as Hyperliquid sees it.'),
      h('p', { class: 'lede' }, 'Positions on every dex, balances, the value of the account over time, and the controls that stay with you.'),
      h('div', { class: 'row', style: 'margin-top:24px' }, h('button', { class: 'btn solid', onclick: async () => { const a = await connectFlow(); if (a) location.hash = '#/portfolio/' + a; } }, 'Connect'), h('span', { class: 'muted' }, 'or look up any address')),
      h('div', { style: 'max-width:520px;margin-top:12px' }, input)));
    return () => {};
  }
  const own = () => W.address === who;
  let period = 'month', S = { main: null, dex: {}, spot: null, hist: null };
  const statsEl = h('div', { class: 'stats' }), chartEl = h('div', { class: 'pchart' }), posEl = h('div', {}), balEl = h('div', {}), ctlEl = h('div', {});
  const ptabs = h('div', { class: 'tabs' }, ...[['day', '24h'], ['week', '7d'], ['month', '30d'], ['allTime', 'All']].map(([k, l]) => h('button', { class: k === period ? 'on' : '', 'data-p': k, onclick: () => { period = k; $$('[data-p]', ptabs).forEach(b => b.classList.toggle('on', b.dataset.p === k)); paintChart(); } }, l)));
  root.append(
    h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, '04 — Portfolio'), h('h1', { class: 'h1', style: 'font-size:clamp(40px,5vw,64px)' }, own() ? 'Your account' : short(who)), h('p', { class: 'lede mono', style: 'font-size:13.5px;word-break:break-all' }, who), h('div', { style: 'height:22px' }), statsEl),
    h('section', { class: 'band dim' }, h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:14px' }, h('h2', { class: 'h2', style: 'margin:0' }, 'Account value'), ptabs), chartEl),
    h('section', { class: 'band' }, h('h2', { class: 'h2' }, 'Positions'), posEl),
    h('section', { class: 'band dim' }, h('div', { class: 'split' }, h('div', {}, h('h2', { class: 'h2' }, 'Balances'), balEl), ctlEl)));

  async function load() {
    try {
      const dexes = mk.dexes.map(d => d.name);
      const [main, sp, hs, ...dx] = await Promise.all([account(who), spot(who).catch(() => null), hist(who).catch(() => null), ...dexes.map(d => account(who, d).catch(() => null))]);
      S = { main, spot: sp, hist: hs, dex: Object.fromEntries(dexes.map((d, i) => [d, dx[i]])) }; paint();
    } catch { statsEl.replaceChildren(h('div', {}, h('div', { class: 'k' }, 'Account'), h('div', { class: 'v' }, 'Hyperliquid did not answer'))); }
  }
  function positions() { const out = []; const add = (s, dex) => { for (const p of (s && s.assetPositions) || []) { const q = p.position; if (+q.szi) out.push({ ...q, dex }); } }; add(S.main, ''); for (const d in S.dex) add(S.dex[d], d); return out; }
  function paint() {
    const P = positions(), mainV = S.main ? +S.main.marginSummary.accountValue : null, dexV = Object.values(S.dex).reduce((s, x) => s + (x ? +x.marginSummary.accountValue : 0), 0);
    const usdc = S.spot && (S.spot.balances || []).find(b => b.coin === 'USDC'), spotV = usdc ? +usdc.total : 0, upnl = P.reduce((s, p) => s + +p.unrealizedPnl, 0);
    statsEl.replaceChildren(...[['Account value', mainV == null ? null : usd(mainV + dexV + spotV)], ['Free to trade', S.main ? usd(+S.main.withdrawable) : null], ['Margin in use', S.main ? usd(+S.main.marginSummary.totalMarginUsed + Object.values(S.dex).reduce((s, x) => s + (x ? +x.marginSummary.totalMarginUsed : 0), 0)) : null], ['Unrealized PnL', S.main ? usd(upnl) : null]].map(([k, v], i) => h('div', {}, h('div', { class: 'k' }, k), h('div', { class: 'v num ' + (i === 3 && S.main ? (upnl >= 0 ? 'up' : 'dn') : '') }, v ?? '—'))));
    paintChart();
    posEl.replaceChildren(P.length ? h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...['Market', 'Size', 'Entry', 'Mark', 'Value', 'PnL', 'Liq.'].map((t, i) => h('th', { class: i === 4 || i === 6 ? 'hide-m' : '' }, t)))),
      h('tbody', {}, ...P.map(p => { const m = mk.by[p.coin] || { name: p.coin, base: p.coin.split(':').pop() }, mark = mids[p.coin] || m.mark; return h('tr', { class: 'go', onclick: () => { location.hash = '#/trade/' + encodeURIComponent(p.coin); } }, h('td', {}, h('span', { class: 'mk' }, coinBadge(m), h('b', {}, label(m)), p.dex ? h('span', { class: 'tag' }, p.dex) : null)), h('td', { class: +p.szi > 0 ? 'up' : 'dn' }, num(+p.szi, 6)), h('td', {}, px(+p.entryPx)), h('td', {}, px(mark)), h('td', { class: 'hide-m' }, usd(+p.positionValue)), h('td', { class: +p.unrealizedPnl >= 0 ? 'up' : 'dn' }, usd(+p.unrealizedPnl), ' ', h('span', { class: 'muted' }, pct(+p.returnOnEquity * 100, 1))), h('td', { class: 'hide-m' }, p.liquidationPx ? px(+p.liquidationPx) : '—')); })))
      : h('div', { class: 'empty' }, 'No open positions.'));
    const bals = ((S.spot && S.spot.balances) || []).filter(b => +b.total);
    balEl.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, 'Where'), h('th', {}, 'Asset'), h('th', {}, 'Amount'))),
      h('tbody', {}, h('tr', {}, h('td', {}, 'Perps'), h('td', {}, 'USDC'), h('td', {}, S.main ? num(+S.main.marginSummary.accountValue, 2) : '—')),
        ...Object.entries(S.dex).filter(([, x]) => x && +x.marginSummary.accountValue).map(([d, x]) => h('tr', {}, h('td', {}, 'Perps · ' + d), h('td', {}, 'USDC'), h('td', {}, num(+x.marginSummary.accountValue, 2)))),
        ...bals.map(b => h('tr', {}, h('td', {}, 'Spot'), h('td', {}, b.coin), h('td', {}, num(+b.total, 6)))))));
    paintCtl();
  }
  function paintChart() {
    const row = Array.isArray(S.hist) ? S.hist.find(x => x[0] === period) : null, pts = row && row[1] && row[1].accountValueHistory ? row[1].accountValueHistory.map(([t, v]) => [t, +v]) : [];
    if (pts.length < 2) { chartEl.replaceChildren(h('div', { class: 'empty' }, S.hist ? 'No history for this period yet.' : 'Reading history…')); return; }
    const W2 = 1000, H2 = 260, t0 = pts[0][0], t1 = pts[pts.length - 1][0], vs = pts.map(p => p[1]), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * .1 || 1;
    const X2 = t => (t - t0) / (t1 - t0 || 1) * W2, Y2 = v => H2 - (v - lo + pad) / (hi - lo + pad * 2) * H2;
    const d = pts.map((p, i) => (i ? 'L' : 'M') + X2(p[0]).toFixed(1) + ' ' + Y2(p[1]).toFixed(1)).join(' ');
    const up = vs[vs.length - 1] >= vs[0];
    chartEl.replaceChildren(h('div', { class: 'row', style: 'gap:18px;margin-bottom:8px' }, h('span', { class: 'num', style: 'font:600 26px var(--sans)' }, usd(vs[vs.length - 1])), h('span', { class: 'num ' + (up ? 'up' : 'dn') }, (up ? '+' : '') + usd(vs[vs.length - 1] - vs[0]))),
      h('div', { html: `<svg viewBox="0 0 ${W2} ${H2}" preserveAspectRatio="none" style="width:100%;height:260px;display:block"><defs><linearGradient id="pf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${up ? '#26bf8c' : '#d24f2c'}" stop-opacity=".22"/><stop offset="1" stop-color="${up ? '#26bf8c' : '#d24f2c'}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${W2} ${H2} L0 ${H2} Z" fill="url(#pf)"/><path d="${d}" fill="none" stroke="${up ? '#0b9a70' : '#d24f2c'}" stroke-width="2.2" vector-effect="non-scaling-stroke" class="drawline"/></svg>` }));
  }
  function paintCtl() {
    if (!own()) { ctlEl.replaceChildren(h('h2', { class: 'h2' }, 'Controls'), h('p', { class: 'muted' }, W.address ? 'This is not your connected account, so there is nothing to control here.' : 'Connect this account\'s wallet to move funds and manage its session key.')); return; }
    const a = X.agent(), b = broker.get();
    const amt = h('input', { class: 'input num', inputmode: 'decimal', placeholder: 'USDC amount' });
    const dexSel = h('select', { class: 'input' }, h('option', { value: '' }, 'Main perps'), ...mk.dexes.map(d => h('option', { value: d.name }, 'Perps · ' + d.name + ' (stocks)')));
    const dexTo = h('select', { class: 'input' }, ...mk.dexes.map(d => h('option', { value: d.name }, 'Perps · ' + d.name)), h('option', { value: '' }, 'Main perps'));
    const run = async (btn, fn, ok) => { const v = parseFloat(amt.value); if (!(v > 0)) return toast('Enter an amount', 'How much USDC to move.', { err: true }); btn.disabled = true; try { await fn(v); toast('Moved', ok(v)); amt.value = ''; setTimeout(() => { load(); refresh(true); }, 900); } catch (e) { toast('Not moved', /reject|denied|4001/i.test(e.message) ? 'You declined it in your wallet.' : e.message, { err: true }); } finally { btn.disabled = false; } };
    ctlEl.replaceChildren(h('h2', { class: 'h2' }, 'Controls'),
      h('div', { class: 'fld' }, h('label', {}, 'Move your USDC'), amt),
      h('div', { class: 'row', style: 'margin-top:10px' },
        h('button', { class: 'btn ghost sm', onclick: e => run(e.currentTarget, v => X.spotPerp(v, true), v => `${v} USDC moved from spot to perps.`) }, 'Spot → Perps'),
        h('button', { class: 'btn ghost sm', onclick: e => run(e.currentTarget, v => X.spotPerp(v, false), v => `${v} USDC moved from perps to spot.`) }, 'Perps → Spot')),
      mk.dexes.length ? h('div', { class: 'row move', style: 'margin-top:10px;flex-wrap:nowrap' }, dexSel, h('span', {}, '→'), dexTo, h('button', { class: 'btn ghost sm', onclick: e => { if (dexSel.value === dexTo.value) return toast('Same place', 'Pick two different accounts.', { err: true }); run(e.currentTarget, v => X.sendAsset(dexSel.value, dexTo.value, v), v => `${v} USDC moved to ${dexTo.value || 'main perps'}.`); } }, 'Move')) : '',
      h('p', { class: 'fine', style: 'margin-top:8px' }, 'Each move is between your own accounts on Hyperliquid and is signed by your wallet. Stock perps settle on their own dex, so move USDC there before trading them.'),
      h('div', { style: 'height:18px' }),
      h('div', { class: 'fld' }, h('label', {}, 'Session key'),
        a ? h('div', { class: 'broker-row' }, h('span', { class: 'av' }), h('div', {}, h('b', {}, 'Approved ' + ago(a.at) + ' ago'), h('small', {}, a.address)), h('button', { onclick: () => { X.forgetAgent(); toast('Forgotten', 'This browser no longer holds the session key. Enable trading again to trade here.'); paintCtl(); } }, 'forget'))
          : h('div', { class: 'broker-row' }, h('span', { class: 'av', style: 'background:var(--paper-lo)' }), h('div', {}, h('b', {}, 'None in this browser'), h('small', {}, 'Enable trading on the desk to create one')), h('a', { href: '#/trade' }, 'desk'))),
      h('p', { class: 'fine', style: 'margin-top:8px' }, 'The session key lives only in this browser and can place and cancel orders. It cannot withdraw or transfer. Approving a new one replaces it.'),
      h('div', { style: 'height:10px' }),
      h('div', { class: 'fld' }, h('label', {}, 'Broker'), b ? h('div', { class: 'broker-row' }, h('span', { class: 'av' }), h('div', {}, h('b', {}, b.n || short(b.b)), h('small', {}, b.b + ' · ' + X.feeStr(b.f))), h('a', { href: '#/b/' + b.b }, 'manage')) : h('div', { class: 'broker-row' }, h('span', { class: 'av', style: 'background:var(--paper-lo)' }), h('div', {}, h('b', {}, 'Trading direct'), h('small', {}, 'no broker fee')), h('a', { href: '#/brokers' }, 'brokers'))));
  }
  const ready = () => { if (mk.list.length) load(); };
  ready(); const off = on('markets', ready); const t = setInterval(() => { if (!document.hidden) load(); }, 15000);
  reveal();
  return () => { off(); clearInterval(t); };
}
