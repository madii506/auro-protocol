// AURO · receipts. Every fill on Hyperliquid is public; a receipt lays one out with the minute it happened in,
// so anyone can see where inside that minute's range it filled, and check the transaction themselves.
import { fills, candles, EXPLORER } from '../hl.js?v=1';
import { W } from '../wallet.js?v=1';
import { $, h, px, num, usd, short, isAddr, toast, stamp } from '../ui.js?v=1';
import { coinBadge, label, reveal } from '../app.js?v=1';
import { mk } from '../hl.js?v=1';

export function mount(root, { name, args }) {
  if (name === 'r' && isAddr(args[0]) && args[1]) return one(root, args[0].toLowerCase(), args[1]);
  const who = isAddr(args[0]) ? args[0].toLowerCase() : W.address;
  const input = h('input', { class: 'input mono', value: who || '', placeholder: '0x… any Hyperliquid address', 'aria-label': 'Address', onkeydown: e => { if (e.key === 'Enter') go(); } });
  const go = () => { const a = input.value.trim(); if (isAddr(a)) location.hash = '#/receipts/' + a.toLowerCase(); else toast('That is not an address', 'Paste a 0x… address.', { err: true }); };
  const list = h('div', {});
  root.append(
    h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, '03 — Receipts'), h('h1', { class: 'h1' }, 'Every fill gets a receipt.'),
      h('p', { class: 'lede' }, 'No dealing desk means nobody fills against you. A receipt shows each fill next to the minute it happened in, with the transaction hash, so you can check it on Hyperliquid yourself.'),
      h('div', { class: 'row', style: 'margin-top:24px;max-width:640px;flex-wrap:nowrap' }, input, h('button', { class: 'btn solid', onclick: go }, 'Show'))),
    h('section', { class: 'band dim' }, list));
  if (!who) { list.replaceChildren(h('div', { class: 'empty' }, h('b', {}, 'Connect a wallet'), ' or paste any address to see its fills.')); return; }
  list.replaceChildren(h('div', { class: 'empty' }, 'Reading fills from Hyperliquid…'));
  fills(who).then(F => {
    if (!Array.isArray(F) || !F.length) { list.replaceChildren(h('div', { class: 'empty' }, 'No fills for ' + short(who) + ' yet.')); return; }
    list.replaceChildren(h('h2', { class: 'h2' }, F.length + ' recent fills for ' + short(who)), h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...['Time', 'Market', 'Direction', 'Price', 'Size', 'Notional', 'Fee', 'Broker fee', ''].map((t, i) => h('th', { class: i > 5 && i < 8 ? 'hide-m' : '' }, t)))),
      h('tbody', {}, ...F.slice(0, 200).map(f => { const m = mk.by[f.coin] || { name: f.coin, base: f.coin.split(':').pop() }; return h('tr', { class: 'go', onclick: () => { location.hash = `#/r/${who}/${f.tid}`; } },
        h('td', {}, new Date(f.time).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })), h('td', {}, h('span', { class: 'mk' }, coinBadge(m), h('b', {}, label(m)))),
        h('td', { class: f.side === 'B' ? 'up' : 'dn' }, f.dir || (f.side === 'B' ? 'Buy' : 'Sell')), h('td', {}, px(+f.px)), h('td', {}, num(+f.sz, 6)), h('td', {}, usd(+f.px * +f.sz)), h('td', { class: 'hide-m' }, num(+f.fee, 4)), h('td', { class: 'hide-m' }, f.builderFee ? num(+f.builderFee, 4) : '—'), h('td', {}, h('span', { class: 'muted' }, 'receipt →'))); }))));
    reveal();
  }).catch(() => list.replaceChildren(h('div', { class: 'empty' }, 'Hyperliquid did not answer. Try again in a moment.')));
  return () => {};
}

function one(root, who, id) {
  const paper = h('div', { class: 'receipt' }, h('h3', {}, 'Auro'), h('p', { class: 'c' }, 'reading the fill from Hyperliquid…'));
  const side = h('div', {});
  root.append(h('section', { class: 'band dim' }, h('div', { class: 'split' }, h('div', {}, paper), side)));
  fills(who).then(async F => {
    const list = Array.isArray(F) ? F : [];
    const isOid = id.startsWith('o'), match = isOid ? list.filter(f => String(f.oid) === id.slice(1)) : list.filter(f => String(f.tid) === id);
    if (!match.length) { paper.replaceChildren(h('h3', {}, 'Auro'), h('p', { class: 'c' }, 'No fill ' + id + ' among the recent fills of ' + short(who) + '.')); return; }
    const f = match[0], sz = match.reduce((s, x) => s + +x.sz, 0), ntl = match.reduce((s, x) => s + +x.px * +x.sz, 0), avg = ntl / sz;
    const fee = match.reduce((s, x) => s + +x.fee, 0), bfee = match.reduce((s, x) => s + (+x.builderFee || 0), 0), m = mk.by[f.coin] || { name: f.coin, base: f.coin.split(':').pop() };
    const min0 = Math.floor(f.time / 60000) * 60000;
    let k = null; try { const c = await candles(f.coin, '1m', min0 - 60000, min0 + 120000); k = c.find(x => x.t === min0) || null; } catch {}
    const ln = (a, b) => h('div', { class: 'ln' }, h('span', {}, a), h('b', {}, b));
    const buy = f.side === 'B';
    let range = null, verdict = 'The candle for this minute was not available, so only the fill itself is shown.';
    if (k && k.h > k.l) {
      const pos = Math.max(0, Math.min(1, (avg - k.l) / (k.h - k.l))), inside = avg >= k.l * .9999 && avg <= k.h * 1.0001;
      const bps = (buy ? (avg - k.l) / k.l : (k.h - avg) / k.h) * 1e4, vsOpen = (buy ? avg - k.o : k.o - avg) / k.o * 1e4;
      range = h('div', { class: 'range' }, h('div', { class: 'track' }), h('div', { class: 'm', style: `left:${(pos * 100).toFixed(1)}%`, 'data-l': px(avg) }), h('span', { class: 'e', style: 'left:0' }, 'low ' + px(k.l)), h('span', { class: 'e', style: 'right:0' }, 'high ' + px(k.h)));
      const where = buy ? (bps >= 0 ? 'above the low' : 'below the low') : (bps >= 0 ? 'below the high' : 'above the high');
      verdict = `${inside ? 'Inside' : 'Outside'} the minute's traded range. ${buy ? 'Paid' : 'Received'} ${Math.abs(bps).toFixed(1)} bps ${where}, ${Math.abs(vsOpen).toFixed(1)} bps ${vsOpen >= 0 ? 'worse' : 'better'} than the minute's open.`;
    }
    paper.replaceChildren(h('span', { class: 'stampx' }, 'FILLED'), h('h3', {}, 'Auro'), h('p', { class: 'c' }, 'receipt · ' + stamp(f.time)),
      ln('Account', short(who)), ln('Market', label(m) + (m.dex ? ' · ' + m.dex : '')), ln('Direction', f.dir || (buy ? 'Buy' : 'Sell')), ln('Size', num(sz, 6)), ln('Average price', px(avg)), ln('Notional', usd(ntl)),
      h('hr'), ln('Hyperliquid fee', num(fee, 6) + ' ' + (f.feeToken || 'USDC')), ln('Broker fee', bfee ? num(bfee, 6) + ' USDC' : 'none'), ln('Liquidity', f.crossed ? 'taker' : 'maker'), ln('Order id', String(f.oid)), ln('Trade id' + (match.length > 1 ? 's' : ''), match.map(x => x.tid).join(', ')),
      h('hr'), ln('1-min candle', k ? `O ${px(k.o)} · H ${px(k.h)} · L ${px(k.l)} · C ${px(k.c)}` : '—'), range || '', h('div', { class: 'verdict' }, verdict),
      h('hr'), ln('Transaction', h('a', { href: `${EXPLORER}/tx/${f.hash}`, target: '_blank', rel: 'noopener' }, short(f.hash))));
    side.replaceChildren(h('p', { class: 'eyebrow' }, 'Check it yourself'), h('h2', { class: 'h2' }, 'Three steps, no trust.'),
      h('div', { class: 'grid3 col' },
        h('div', {}, h('span', { class: 'step-n' }, '1'), h('b', {}, 'Open the transaction'), h('p', { class: 'muted', style: 'margin:4px 0 0' }, 'The hash links to Hyperliquid\'s own explorer, not to us.')),
        h('div', {}, h('span', { class: 'step-n' }, '2'), h('b', {}, 'Match the time and price'), h('p', { class: 'muted', style: 'margin:4px 0 0' }, 'The explorer shows the same fill, size and price, from the exchange itself.')),
        h('div', {}, h('span', { class: 'step-n' }, '3'), h('b', {}, 'Compare with the minute'), h('p', { class: 'muted', style: 'margin:4px 0 0' }, 'Any chart\'s 1-minute candle at that time has the same high and low. The fill sits inside it.'))),
      h('div', { class: 'row', style: 'margin-top:18px' }, h('button', { class: 'btn solid sm', onclick: () => navigator.clipboard.writeText(location.href).then(() => toast('Copied', 'Anyone with this link sees the same receipt.'), () => {}) }, 'Copy receipt link'), h('a', { class: 'btn ghost sm', href: '#/receipts/' + who }, 'All fills')));
  }).catch(() => paper.replaceChildren(h('h3', {}, 'Auro'), h('p', { class: 'c' }, 'Hyperliquid did not answer. Try again in a moment.')));
  return () => {};
}
