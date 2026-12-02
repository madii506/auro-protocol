// AURO · the protocol, written down: what is live, what is next, what Auro never does, and the contracts in full.
import { h, $, $$ } from '../ui.js?v=1';
import { reveal } from '../app.js?v=1';

const S = (id, title, ...body) => h('section', { id, class: 'rv' }, h('h3', {}, title), ...body);
const P = t => h('p', { html: t });
const L = items => h('ul', {}, ...items.map(t => h('li', { html: t })));
const ROWS = rows => h('table', { class: 'cmp' }, h('tbody', {}, ...rows.map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', { html: b })))));
const Q = (q, a) => h('details', {}, h('summary', {}, q), h('p', { html: a }));

export function mount(root) {
  const code1 = h('pre', {}, 'loading…'), code2 = h('pre', {}, 'loading…');
  fetch('/contracts/AuroBrokerRegistry.sol').then(r => r.ok ? r.text() : Promise.reject()).then(t => { code1.textContent = t; }).catch(() => { code1.textContent = 'Could not load the source.'; });
  fetch('/contracts/AuroFeeRouter.sol').then(r => r.ok ? r.text() : Promise.reject()).then(t => { code2.textContent = t; }).catch(() => { code2.textContent = 'Could not load the source.'; });
  const toc = [['what', 'What Auro is'], ['flow', 'How an order flows'], ['brokers', 'Brokers'], ['receipts', 'Receipts'], ['stocks', 'Stocks, 24/7'], ['elysium', 'Elysium contracts'], ['token', '$AURO'], ['never', 'What Auro never does'], ['limits', 'Honest limits'], ['faq', 'FAQ']];
  root.append(
    h('section', { class: 'band plate-hero' }, h('div', { class: 'ph-text' }, h('p', { class: 'eyebrow' }, '05 — Protocol'), h('h1', { class: 'h1' }, 'The open broker protocol.'),
      h('p', { class: 'lede' }, 'Auro lets anyone run a broker for Hyperliquid\'s stock and crypto perps. Traders keep their keys, brokers keep their fees, and every fill is public. Here is exactly how it works, and exactly what is not built yet.')),
      h('img', { class: 'ph-art', src: '/assets/img/hermes.webp', alt: 'Hermes, painted in lime, teal and blue', loading: 'lazy' })),
    h('section', { class: 'band' }, h('div', { class: 'docgrid' },
      h('nav', { class: 'toc', 'aria-label': 'On this page' }, ...toc.map(([id, t]) => h('a', { href: '#/protocol', 'data-to': id, onclick: e => { e.preventDefault(); document.getElementById(id).scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, t))),
      h('article', { class: 'doc' },
        S('what', 'What Auro is',
          P('A broker sits between a trader and a market and charges for it. On most venues that means an account, a signup, KYC and a desk that can trade against you. On Hyperliquid it can be much less: a <b>builder code</b> lets any address route orders and earn a fee on them, while the trader signs every order with their own wallet and the exchange matches it on its public book.'),
          P('Auro is that idea made into a protocol and a front end. <b>Live today:</b> broker links, a reference broker app (this one) for Hyperliquid\'s crypto and stock perps, and receipts for every fill. <b>Next, on Elysium:</b> an on-chain broker registry and a fee router whose protocol share buys back and burns $AURO.')),
        S('flow', 'How an order flows',
          h('ol', {}, ...['Your wallet approves a <b>session key</b> for this browser, once. It can place and cancel orders. It cannot withdraw or transfer.', 'If you came through a broker\'s link, your wallet approves <b>that broker\'s maximum fee</b>, once. Hyperliquid will never let it charge more.', 'You place an order. The session key signs it in your browser and it goes straight to <code>api.hyperliquid.xyz</code>, carrying the broker\'s builder code.', 'Hyperliquid matches it on its own order book, charges its own fee and the broker\'s fee, and credits the broker.', 'The fill is public. Auro reads it back and prints a receipt you can check against Hyperliquid\'s explorer.'].map(t => h('li', { html: t }))),
          P('There is no Auro server in that path. The site is static files; the market data, your account and your orders all go between your browser and Hyperliquid.')),
        S('brokers', 'Brokers',
          ROWS([['Who can be one', 'Any Hyperliquid account with at least 100 USDC of perps account value. That floor is Hyperliquid\'s rule for receiving builder fees.'], ['Fee', 'Up to 0.1% of notional on perps, set by the broker, on top of Hyperliquid\'s own fee. Expressed in tenths of a basis point, so 50 means 0.05%.'], ['Approval', 'A trader approves a broker\'s maximum fee once, in their wallet. Orders above it are rejected by Hyperliquid, not by Auro.'], ['Payout', 'Hyperliquid credits the fee to the broker\'s address. Auro never touches it.'], ['The link', '<code>/app#/trade?b=&lt;address&gt;&amp;f=&lt;fee&gt;&amp;n=&lt;name&gt;</code>. It is the whole integration.']]),
          P('Open yours on the <a href="#/brokers">Brokers</a> page. It checks your account against the 100 USDC floor and gives you the link and a QR code.')),
        S('receipts', 'Receipts',
          P('With no dealing desk, nobody fills against you. Receipts make that visible: each fill is laid out with its size, price, Hyperliquid fee, broker fee, order and trade ids, and the transaction hash, next to the <b>one-minute candle</b> it happened in. The receipt marks where in that minute\'s range the fill landed and how it compares with the minute\'s open.'),
          P('A receipt is a link. Anyone who opens it reads the same fill from Hyperliquid, and can check it on Hyperliquid\'s own explorer.')),
        S('stocks', 'Stocks, 24/7',
          P('Hyperliquid\'s <b>HIP-3</b> lets builders deploy their own perp markets. Several track real stocks, indices and commodities, and they trade around the clock: nights, weekends and holidays included, priced by their deployer\'s oracle while the stock exchange is closed.'),
          P('Each HIP-3 market lives on its own dex with its own margin, so you move USDC to that dex before trading it. The <a href="#/portfolio">Portfolio</a> page does that in one signed step. These perps are not shares: no ownership, no dividends, no votes.')),
        S('elysium', 'Elysium contracts',
          P('Two contracts take the protocol on-chain on Elysium, Kinetiq\'s Hyperliquid L2. They are <b>written and compile with solc 0.8.26. They are not audited and not deployed.</b> This section will say so until they are.'),
          ROWS([['AuroBrokerRegistry', 'A permissionless list. Each broker registers a unique name, a payout address, a fee (max 0.1%) and a split: a share for the trader\'s referrer and a share for the protocol (at least 10%). Only the broker can change its entry; nobody can remove it.'], ['AuroFeeRouter', 'Splits a registered broker\'s fees in one call, by the broker\'s own entry: broker payout, referrer, and the protocol share to a buyback that buys $AURO and burns it. Every split is an event.'], ['What it waits on', 'Builder fees are paid on HyperCore. Routing them through Elysium automatically needs Elysium\'s HyperCore hooks (EL1Read / EL1Write), which are not live yet.']]),
          h('details', {}, h('summary', {}, 'AuroBrokerRegistry.sol'), code1), h('details', {}, h('summary', {}, 'AuroFeeRouter.sol'), code2)),
        S('token', '$AURO',
          P('$AURO launches on <b>Montra</b>, on Elysium. Its job in the protocol is simple: once the fee router is live, the protocol\'s share of every registered broker\'s fees buys $AURO and burns it.'),
          P('Until then nothing buys or burns anything, and no figure on this site pretends otherwise. <b>The contract address will appear here and on our X at the same moment. Anyone posting one before that is scamming you.</b>')),
        S('never', 'What Auro never does',
          L(['Holds your funds. Your USDC stays in your Hyperliquid account.', 'Sees your wallet\'s key. Your wallet signs; the session key it approves lives only in your browser.', 'Takes the other side of your trade. Orders go to Hyperliquid\'s public book.', 'Charges a hidden fee. The broker fee is on the ticket before you trade, and capped by your own approval.', 'Collects your identity. No accounts, no KYC, no analytics, no cookies.'])),
        S('limits', 'Honest limits',
          L(['Perps are leveraged and can be liquidated. Stock perps follow an oracle while markets are closed and can gap when they reopen.', 'Hyperliquid is the venue. If it pauses, delists or changes its rules, so does trading here.', 'The session key sits in your browser\'s storage. Anyone with access to this browser profile could place orders with it. Forget it on the Portfolio page when you are done on a shared machine.', 'The registry and fee router are not deployed or audited.', 'Auro is not affiliated with Hyperliquid, Kinetiq or Montra.'])),
        S('faq', 'FAQ',
          Q('Do I need an account?', 'No. Connect any EVM wallet. Hyperliquid knows your account by its address.'),
          Q('How do I fund it?', 'Deposit USDC to Hyperliquid the usual way, then trade here. Auro does not bridge or hold anything.'),
          Q('What does a broker cost me?', 'Exactly the fee on its link, on top of Hyperliquid\'s fee, and never more than you approved. You can always trade with no broker.'),
          Q('Can a broker touch my money?', 'No. A builder code only adds a fee to orders you choose to send. It cannot place, cancel or move anything.'),
          Q('Why Elysium?', 'Elysium is a Hyperliquid L2 built to read and write HyperCore state. That is what lets a router split builder fees on-chain instead of by hand.'),
          Q('Is this financial advice?', 'No. Auro is software. Trading perps is risky; only use money you can afford to lose.'))))),
  );
  reveal();
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $$('.toc a', root).forEach(a => a.style.color = a.dataset.to === e.target.id ? 'var(--ink)' : ''); }), { rootMargin: '-30% 0px -60% 0px' });
  $$('article section', root).forEach(s => io.observe(s));
  return () => io.disconnect();
}
