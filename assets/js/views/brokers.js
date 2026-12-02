// AURO · brokers. On Hyperliquid a broker is a builder code: any account with 100 USDC in perps can charge up to 0.1%
// on the orders it routes, and Hyperliquid itself pays the fee to that address. Auro turns that into a link anyone can share.
import { on } from '../hl.js?v=1';
import { W } from '../wallet.js?v=1';
import * as X from '../exchange.js?v=1';
import { $, h, short, usd, isAddr, toast } from '../ui.js?v=1';
import { broker, connectFlow, reveal } from '../app.js?v=1';

const MIN = 100;                                   // Hyperliquid's floor for a builder: 100 USDC of perps account value
function qrInto(cv, text) {
  const g = cv.getContext('2d'); if (!window.qrcode) return;
  const q = window.qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); cv.width = n + 2; cv.height = n + 2;
  g.fillStyle = '#fff'; g.fillRect(0, 0, n + 2, n + 2); g.fillStyle = '#17150f';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(c + 1, r + 1, 1, 1);
}
export const linkFor = (b, f, n) => `${location.origin}/app#/trade?b=${b}&f=${f}${n ? '&n=' + encodeURIComponent(n) : ''}`;

export function mount(root, { name, args }) {
  if (name === 'b' && isAddr(args[0])) return profile(root, args[0].toLowerCase());
  const offs = [];
  let f = 50, nm = '';
  const card = h('div', { class: 'bcard rv' });
  const look = h('input', { class: 'input mono', placeholder: '0x… any Hyperliquid address', 'aria-label': 'Broker address', onkeydown: e => { if (e.key === 'Enter') go(); } });
  const go = () => { const a = look.value.trim(); if (isAddr(a)) location.hash = '#/b/' + a.toLowerCase(); else toast('That is not an address', 'A broker is a 0x… Hyperliquid account address.', { err: true }); };
  const arrow = () => h('span', { html: '<svg viewBox="0 0 64 20"><path d="M2 10 H58 M50 3 L58 10 L50 17"/></svg>' });
  root.append(
    h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, '02 — Brokers'), h('h1', { class: 'h1' }, 'A broker is a link.'),
      h('p', { class: 'lede' }, 'Any Hyperliquid account holding 100 USDC in perps can be a broker. Set a fee up to 0.1%, share your link, and Hyperliquid pays that fee to your address on every order sent through it. No signup, no custody, nobody to ask.'),
      h('div', { class: 'flow rv' },
        h('div', { class: 'node' }, h('b', {}, 'Trader'), h('span', {}, 'Opens your link and signs orders with their own wallet. Approves your fee once.')), arrow(),
        h('div', { class: 'node' }, h('b', {}, 'Your link'), h('span', {}, 'Carries your address and fee. Every order through it includes your builder code.')), arrow(),
        h('div', { class: 'node' }, h('b', {}, 'Hyperliquid'), h('span', {}, 'Fills the order on its own book and credits your fee to your address. Auro never touches it.')))),
    h('section', { class: 'band dim' }, h('div', { class: 'split' },
      h('div', {}, h('p', { class: 'eyebrow' }, 'Open your broker'), h('h2', { class: 'h2' }, 'Three checks, one link.'),
        h('div', { class: 'grid3 col' },
          h('div', {}, h('span', { class: 'step-n' }, '1'), h('b', {}, 'Hold 100 USDC in perps'), h('p', { class: 'muted', style: 'margin:4px 0 0' }, 'Hyperliquid only pays builder fees to accounts with at least 100 USDC of perps account value.')),
          h('div', {}, h('span', { class: 'step-n' }, '2'), h('b', {}, 'Pick your fee'), h('p', { class: 'muted', style: 'margin:4px 0 0' }, 'From 0 to 0.1% of each order\'s notional, on top of Hyperliquid\'s own fee. Traders approve it once in their wallet.')),
          h('div', {}, h('span', { class: 'step-n' }, '3'), h('b', {}, 'Share the link'), h('p', { class: 'muted', style: 'margin:4px 0 0' }, 'Post it, put it in your bio, print the QR. Whoever trades through it routes through you.')))),
      card)),
    h('section', { class: 'band' }, h('div', { class: 'split' },
      h('div', {}, h('p', { class: 'eyebrow' }, 'Look up a broker'), h('h2', { class: 'h2' }, 'Check any broker before you trade.'), h('p', { class: 'lede' }, 'See whether an address can receive builder fees, and what you have approved it to charge you. Everything is read from Hyperliquid.')),
      h('div', { style: 'display:grid;gap:10px;align-content:end' }, look, h('button', { class: 'btn solid', onclick: go }, 'Look up ', h('span', { class: 'arr' }, '→'))))),
    h('section', { class: 'band dim' }, h('p', { class: 'eyebrow' }, 'Next on Elysium'), h('h2', { class: 'h2' }, 'The registry and the fee router.'),
      h('p', { class: 'lede' }, 'A broker registry on Elysium gives every broker a name, a fee and a payout split that anyone can read, and a fee router splits each broker\'s take between the broker, whoever referred the trader, and the protocol, whose share buys back and burns $AURO. Both contracts are written and public. Neither is deployed or audited yet, and this page will say so until they are.'),
      h('div', { class: 'row', style: 'margin-top:20px' }, h('a', { class: 'btn ghost', href: '#/protocol' }, 'Read the contracts ', h('span', { class: 'arr' }, '→')))),
  );

  function paintCard() {
    if (!W.address) { card.replaceChildren(h('h3', { class: 'h2', style: 'font-size:32px' }, 'Your broker'), h('p', { class: 'muted' }, 'Connect the wallet whose Hyperliquid account will receive the fees.'), h('button', { class: 'btn solid', onclick: connectFlow }, 'Connect')); return; }
    const box = h('div', {}), eligible = h('li', {}, h('i', {}, '…'), 'Reading your perps account value…');
    const fv = h('b', { class: 'num' }, X.feeStr(f));
    const link = h('div', { class: 'linkbox' }), qr = h('canvas', { class: 'qrc', width: 33, height: 33 });
    const update = () => { const l = linkFor(W.address, f, nm); link.textContent = l; fv.textContent = X.feeStr(f); qrInto(qr, l); };
    card.replaceChildren(h('h3', { class: 'h2', style: 'font-size:32px' }, 'Your broker'), h('p', { class: 'muted mono', style: 'margin:0' }, W.address),
      h('ul', { class: 'chk-list' }, eligible),
      h('div', { class: 'fld', style: 'margin-top:8px' }, h('label', {}, 'Your fee', fv), h('div', { class: 'lev' }, h('input', { type: 'range', min: 0, max: 100, step: 1, value: f, 'aria-label': 'Broker fee', oninput: e => { f = +e.target.value; update(); } }))),
      h('div', { class: 'fld', style: 'margin-top:12px' }, h('label', {}, 'Name on your link (optional)'), h('input', { class: 'input', maxlength: 24, placeholder: 'e.g. Delphi Desk', value: nm, oninput: e => { nm = e.target.value.replace(/[^\w .\-]/g, '').slice(0, 24); update(); } })),
      h('div', { class: 'fld', style: 'margin-top:14px' }, h('label', {}, 'Your link'), link),
      h('div', { class: 'row', style: 'margin-top:14px;align-items:flex-end' }, h('div', { class: 'qr' }, qr), h('div', { style: 'display:grid;gap:8px' },
        h('button', { class: 'btn solid sm', onclick: () => navigator.clipboard.writeText(linkFor(W.address, f, nm)).then(() => toast('Copied', 'Your broker link is on the clipboard.'), () => toast('Copy failed', 'Select the link and copy it by hand.', { err: true })) }, 'Copy link'),
        h('a', { class: 'btn ghost sm', href: '#/b/' + W.address }, 'Your broker page'))));
    update();
    X.brokerEligible(W.address).then(v => {
      const ok = v != null && v >= MIN;
      eligible.className = v == null ? '' : ok ? 'ok' : 'no';
      eligible.replaceChildren(h('i', {}, v == null ? '?' : ok ? '✓' : '×'), v == null ? 'Could not read your account from Hyperliquid.' : ok ? `Eligible: ${usd(v)} of perps account value.` : `Not yet: ${usd(v)} of perps account value, Hyperliquid needs ${MIN} USDC.`);
    });
    void box;
  }
  paintCard(); reveal();
  const wt = setInterval(() => { if (card.dataset.a !== String(W.address)) { card.dataset.a = String(W.address); paintCard(); } }, 700);
  return () => { offs.forEach(f => f()); clearInterval(wt); };
}

// ------------------------------------------------------------------ one broker's page
function profile(root, addr) {
  const cur = broker.get(), mine = cur && cur.b === addr ? cur : null;
  let f = mine ? mine.f : 50;
  const checks = h('ul', { class: 'chk-list' }), useBox = h('div', {});
  root.append(
    h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, 'Broker'), h('h1', { class: 'h1' }, (mine && mine.n) || short(addr)), h('p', { class: 'lede mono', style: 'font-size:14px;word-break:break-all' }, addr),
      h('div', { class: 'split', style: 'margin-top:28px' }, h('div', {}, h('h2', { class: 'h2' }, 'What Hyperliquid says'), checks), h('div', { class: 'bcard' }, useBox))),
    h('section', { class: 'band dim tight' }, h('p', { class: 'fine' }, 'A broker\'s fee is charged on top of Hyperliquid\'s own fee, only on orders you send through that broker, and never above what you approved in your wallet. You can trade with no broker at any time.')),
  );
  const li = (state, text) => h('li', { class: state }, h('i', {}, state === 'ok' ? '✓' : state === 'no' ? '×' : '·'), text);
  async function paintChecks() {
    checks.replaceChildren(li('', 'Reading…'));
    const [v, appr] = await Promise.all([X.brokerEligible(addr), W.address ? X.brokerApproved(W.address, addr) : Promise.resolve(null)]);
    checks.replaceChildren(
      v == null ? li('', 'Could not read this account.') : v >= MIN ? li('ok', `Can receive builder fees: ${usd(v)} of perps account value.`) : li('no', `Cannot receive builder fees yet: ${usd(v)} of perps account value, under ${MIN} USDC. Orders through it would be rejected.`),
      W.address ? (appr == null ? li('', 'Could not read your approval.') : appr > 0 ? li('ok', `You approved up to ${X.feeStr(appr)} for this broker.`) : li('', 'You have not approved this broker\'s fee.')) : li('', 'Connect to see what you have approved for this broker.'),
      mine ? li('ok', `This is your current broker, at ${X.feeStr(mine.f)}.`) : li('', 'Not your current broker.'));
  }
  function paintUse() {
    const fv = h('b', { class: 'num' }, X.feeStr(f));
    useBox.replaceChildren(h('h3', { class: 'h2', style: 'font-size:30px' }, mine ? 'Trading through this broker' : 'Trade through this broker'),
      h('div', { class: 'fld' }, h('label', {}, 'Fee', fv), h('div', { class: 'lev' }, h('input', { type: 'range', min: 0, max: 100, value: f, 'aria-label': 'Fee', oninput: e => { f = +e.target.value; fv.textContent = X.feeStr(f); } }))),
      h('div', { class: 'row', style: 'margin-top:14px' },
        h('button', { class: 'btn solid', onclick: () => { broker.set({ b: addr, f, n: (mine && mine.n) || '', at: Date.now() }); toast('Broker set', `Orders now route through ${short(addr)} at ${X.feeStr(f)}. Your wallet approves the fee once.`); location.hash = '#/trade'; } }, mine ? 'Update' : 'Use this broker'),
        mine ? h('button', { class: 'btn ghost', onclick: () => { broker.clear(); toast('Broker removed', 'You now trade direct, with no broker fee.'); location.hash = '#/brokers'; } }, 'Trade direct instead') : null));
  }
  paintChecks(); paintUse();
  return () => {};
}
