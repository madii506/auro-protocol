// AURO · traders: the most profitable accounts on Hyperliquid, from its public leaderboard. Every row is an account
// anyone can open: its positions, its fills, its receipts.
import { h, usd, pct, short } from '../ui.js?v=1';
import { reveal } from '../app.js?v=1';

export function mount(root) {
  let data = null, win = 'month', q = '';
  const statsEl = h('div', { class: 'stats' }), tableEl = h('div', {});
  const tabs = h('div', { class: 'tabs' }, ...[['day', '24h'], ['week', '7d'], ['month', '30d'], ['allTime', 'All time']].map(([k, l]) => h('button', { class: k === win ? 'on' : '', 'data-k': k, onclick: () => { win = k; [...tabs.children].forEach(b => b.classList.toggle('on', b.dataset.k === k)); paint(); } }, l)));
  root.append(
    h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, 'Traders'), h('h1', { class: 'h1' }, 'The best, in public.'),
      h('p', { class: 'lede' }, 'The most profitable accounts on Hyperliquid, from its own public leaderboard. Nobody here signed up for anything: on a public exchange every account is readable. Open one to see its positions and fills.'),
      h('div', { style: 'height:24px' }), statsEl),
    h('section', { class: 'band dim' }, h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:14px' }, tabs, h('input', { class: 'input mono', style: 'max-width:280px;height:38px', placeholder: 'Find an address', 'aria-label': 'Find an address', oninput: e => { q = e.target.value.trim().toLowerCase(); paint(); } })), tableEl));
  function paint() {
    if (!data) { tableEl.replaceChildren(h('div', { class: 'empty' }, 'Reading Hyperliquid\'s leaderboard…')); return; }
    const rows = (data[win] || []).filter(r => !q || r.a.toLowerCase().includes(q) || (r.n || '').toLowerCase().includes(q));
    const tot = (data[win] || []).reduce((s, r) => s + r.pnl, 0), vol = (data[win] || []).reduce((s, r) => s + r.vlm, 0);
    statsEl.replaceChildren(...[['Accounts ranked', data.total ? data.total.toLocaleString('en-US') : '—'], ['Top 100 profit', usd(tot)], ['Top 100 volume', usd(vol)], ['Board as of', new Date(data.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })]].map(([k, v]) => h('div', {}, h('div', { class: 'k' }, k), h('div', { class: 'v num' }, v))));
    tableEl.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...['#', 'Trader', 'Profit', 'Return', 'Volume', 'Account value', ''].map((t, i) => h('th', { class: (i === 4 || i === 5 ? 'hide-m' : '') + (i === 1 ? ' l' : '') }, t)))),
      h('tbody', {}, ...rows.map((r, i) => h('tr', { class: 'go', onclick: () => { location.hash = '#/portfolio/' + r.a; } },
        h('td', { class: 'muted' }, String((data[win] || []).indexOf(r) + 1)),
        h('td', { class: 'l' }, h('span', { class: 'mk' }, h('span', { class: 'coin', style: `background:hsl(${parseInt(r.a.slice(2, 8), 16) % 360} 45% 45%)` }, r.a.slice(2, 4).toUpperCase()), h('b', { class: 'mono' }, r.n || short(r.a)))),
        h('td', { class: r.pnl >= 0 ? 'up' : 'dn' }, usd(r.pnl)), h('td', { class: r.roi >= 0 ? 'up' : 'dn' }, pct(r.roi * 100, 1)), h('td', { class: 'hide-m' }, usd(r.vlm)), h('td', { class: 'hide-m' }, usd(r.av)),
        h('td', {}, h('a', { class: 'muted', href: '#/receipts/' + r.a, onclick: e => e.stopPropagation() }, 'receipts →')))))));
    if (!rows.length) tableEl.append(h('div', { class: 'empty' }, 'Nothing matches.'));
    reveal();
  }
  paint();
  fetch('/api/leaders').then(r => r.ok ? r.json() : Promise.reject(r.status)).then(d => { data = d; paint(); }).catch(() => tableEl.replaceChildren(h('div', { class: 'empty' }, 'The leaderboard did not load. Hyperliquid publishes it every few minutes; try again shortly.')));
  return () => {};
}
