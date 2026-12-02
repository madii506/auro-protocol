// AURO · Hyperliquid, read straight from the source in your browser. No server of ours sits in between.
export const HL = 'https://api.hyperliquid.xyz';
export const WSS = 'wss://api.hyperliquid.xyz/ws';
export const EXPLORER = 'https://app.hyperliquid.xyz/explorer';
const bus = new EventTarget();
export const on = (t, f) => { const h = e => f(e.detail); bus.addEventListener(t, h); return () => bus.removeEventListener(t, h); };
export const emit = (t, d) => bus.dispatchEvent(new CustomEvent(t, { detail: d }));

export const stat = { calls: 0, fails: 0, lastMs: null };
export async function info(body, ms = 12000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms), t0 = performance.now();
  stat.calls++;
  try {
    const r = await fetch(HL + '/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c.signal });
    const txt = await r.text(); let d; try { d = JSON.parse(txt); } catch { d = txt; }
    if (!r.ok) throw new Error((d && (d.error || d.message)) || 'HTTP ' + r.status);
    stat.lastMs = Math.round(performance.now() - t0);
    return d;
  } catch (e) { stat.fails++; throw e; } finally { clearTimeout(t); }
}

// ------------------------------------------------------------------ what counts as a stock (or an index, or an ETF)
export const STOCKS = new Set(('NVDA TSLA AAPL MSFT GOOGL GOOG AMZN META NFLX COIN HOOD PLTR MSTR AMD INTC ORCL SPY QQQ XYZ100 US500 USTECH IWM DIA BABA CRCL SNDK MU AVGO TSM ' +
  'SMCI ARM UBER DIS JPM GS BAC V MA WMT COST NKE PYPL SHOP SQ RIVN LCID GME AMC BRK LLY UNH CRWV IBIT ETHA IONQ RGTI QBTS OKLO SOFI RDDT ' +
  'NBIS CRM ADBE NOW SNOW PANW ANET DELL HPE IBM QCOM TXN ASML SAP TM SONY NIO XPEV LI BIDU JD PDD SBUX MCD KO PEP XOM CVX BA CAT GE F GM ' +
  'S&P500 SPX NDX DJI RUT KWEB EWJ EWY FXI SMH SOXL TQQQ SQQQ ARKK CIRCLE FIG KLAR BMNR SBET').split(' '));
export const COMMOD = new Set('GOLD SILVER XAU XAG OIL WTI BRENT CL NATGAS NG COPPER HG PLATINUM PALLADIUM URANIUM WHEAT CORN SOY COFFEE SUGAR COCOA'.split(' '));
export const FX = new Set('EUR GBP JPY CHF AUD CAD NZD CNH MXN BRL KRW INR EURUSD USDJPY GBPUSD DXY'.split(' '));
export const kindOf = (base, dex) => STOCKS.has(base) ? 'stock' : COMMOD.has(base) ? 'commodity' : FX.has(base) ? 'fx' : dex ? 'other' : 'crypto';

// ------------------------------------------------------------------ markets: the main perp dex and every HIP-3 dex
export const mk = { list: [], by: {}, dexes: [], at: 0, error: null };
function shape(res, dex, dexIdx, out) {
  const [meta, ctx] = res || [];
  if (!meta || !Array.isArray(meta.universe)) return;
  meta.universe.forEach((u, i) => {
    const c = (ctx || [])[i] || {}, mark = +c.markPx, prev = +c.prevDayPx, f = +c.funding;
    if (u.isDelisted || !(mark > 0)) return;
    const name = dex && !String(u.name).includes(':') ? dex + ':' + u.name : u.name, base = String(name).includes(':') ? name.split(':')[1] : name;
    out.push({
      name, base, dex, dexIdx, asset: dex ? 100000 + dexIdx * 10000 + i : i, szDec: u.szDecimals, maxLev: u.maxLeverage || 1, onlyIso: !!u.onlyIsolated || !!u.marginMode,
      mark, mid: +c.midPx || mark, oracle: +c.oraclePx || null, prev, chg: prev ? (mark / prev - 1) * 100 : null, fund: f, apr: f * 24 * 365 * 100,
      oi: (+c.openInterest || 0) * mark, vol: +c.dayNtlVlm || 0, kind: kindOf(base, dex), coll: meta.collateralToken ?? null,
    });
  });
}
export async function loadMarkets() {
  try {
    const [main, dexes] = await Promise.all([info({ type: 'metaAndAssetCtxs' }), info({ type: 'perpDexs' }).catch(() => [])]);
    const out = []; shape(main, '', 0, out);
    const list = (Array.isArray(dexes) ? dexes : []).map((d, i) => d && d.name ? { name: d.name, full: d.fullName || d.full_name || d.name, idx: i, deployer: d.deployer } : null).filter(Boolean);
    const extra = await Promise.all(list.map(d => info({ type: 'metaAndAssetCtxs', dex: d.name }).then(r => ({ d, r })).catch(() => null)));
    for (const e of extra) if (e) shape(e.r, e.d.name, e.d.idx, out);
    mk.dexes = list.filter(d => out.some(m => m.dex === d.name));
    mk.list = out; mk.by = Object.fromEntries(out.map(m => [m.name, m])); mk.at = Date.now(); mk.error = null;
    emit('markets', mk);
  } catch (e) { mk.error = e.message; emit('markets', mk); throw e; }
  return mk;
}
export const candles = (coin, interval, startTime, endTime = Date.now()) => info({ type: 'candleSnapshot', req: { coin, interval, startTime, endTime } })
  .then(a => (Array.isArray(a) ? a : []).map(c => ({ t: c.t, o: +c.o, h: +c.h, l: +c.l, c: +c.c, v: +c.v })));
export const account = (user, dex = '') => info(dex ? { type: 'clearinghouseState', user, dex } : { type: 'clearinghouseState', user });
export const spot = user => info({ type: 'spotClearinghouseState', user });
export const openOrders = (user, dex = '') => info(dex ? { type: 'frontendOpenOrders', user, dex } : { type: 'frontendOpenOrders', user });
export const fills = user => info({ type: 'userFills', user, aggregateByTime: false });
export const fees = user => info({ type: 'userFees', user });
export const agents = user => info({ type: 'extraAgents', user }).catch(() => null);
export const maxBuilderFee = (user, builder) => info({ type: 'maxBuilderFee', user, builder });
export const referral = user => info({ type: 'referral', user });
export const portfolio = user => info({ type: 'portfolio', user });

// ------------------------------------------------------------------ one websocket, many subscriptions, quiet reconnects
class Socket {
  constructor() { this.subs = new Map(); this.ws = null; this.open = false; this.tries = 0; this.msgs = 0; this.since = 0; this.started = false; }
  start() {
    if (this.started) return; this.started = true; this.connect();
    setInterval(() => { if (this.open) this.send({ method: 'ping' }); }, 45000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !this.open && this.ws && this.ws.readyState > 1) this.connect(); });
  }
  connect() {
    try { this.ws = new WebSocket(WSS); } catch { return this.retry(); }
    this.ws.onopen = () => { this.open = true; this.tries = 0; this.since = Date.now(); for (const s of this.subs.values()) this.send({ method: 'subscribe', subscription: s.sub }); emit('ws', true); };
    this.ws.onmessage = e => {
      this.msgs++; let m; try { m = JSON.parse(e.data); } catch { return; }
      const ch = m.channel; if (!ch || ch === 'subscriptionResponse' || ch === 'pong') return;
      for (const s of this.subs.values()) if (s.sub.type === ch && s.match(m.data)) for (const f of s.fns) { try { f(m.data); } catch (err) { console.warn(err); } }
    };
    this.ws.onclose = () => { const was = this.open; this.open = false; if (was) emit('ws', false); this.retry(); };
    this.ws.onerror = () => {};
  }
  retry() { if (this.tries++ < 40) setTimeout(() => this.connect(), Math.min(30000, 1200 * this.tries)); }
  send(o) { try { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); } catch {} }
  sub(sub, fn) {
    const key = JSON.stringify(sub); let s = this.subs.get(key);
    if (!s) {
      const coin = sub.coin, iv = sub.interval;
      const match = sub.type === 'trades' ? d => Array.isArray(d) && d[0] && d[0].coin === coin
        : sub.type === 'l2Book' ? d => d && d.coin === coin
        : sub.type === 'candle' ? d => d && d.s === coin && d.i === iv
        : sub.type === 'allMids' ? d => !sub.dex || !d.dex || d.dex === sub.dex
        : () => true;
      s = { sub, fns: new Set(), match }; this.subs.set(key, s);
      if (this.open) this.send({ method: 'subscribe', subscription: sub });
    }
    s.fns.add(fn); this.start();
    return () => { s.fns.delete(fn); if (!s.fns.size) { this.subs.delete(key); if (this.open) this.send({ method: 'unsubscribe', subscription: sub }); } };
  }
}
export const ws = new Socket();

// live mids for every market we know
export const mids = {};
export function liveMids(dexes = []) {
  const set = d => { if (!d || !d.mids) return; for (const k in d.mids) mids[k] = +d.mids[k]; emit('mids', mids); };
  ws.sub({ type: 'allMids' }, set);
  for (const d of dexes) ws.sub({ type: 'allMids', dex: d }, set);
}

// ------------------------------------------------------------------ funding across venues, and the spot book
export const predicted = () => info({ type: 'predictedFundings' });
export async function spotMarkets() {
  const [meta, ctx] = await info({ type: 'spotMetaAndAssetCtxs' });
  const tok = meta.tokens || [];
  return (meta.universe || []).map((u, i) => {
    const c = (ctx || [])[i] || {}, base = tok[u.tokens[0]] || {}, quote = tok[u.tokens[1]] || {}, mark = +c.markPx, prev = +c.prevDayPx;
    return { name: u.name, base: base.name || u.name, quote: quote.name || 'USDC', mark, chg: prev ? (mark / prev - 1) * 100 : null, vol: +c.dayNtlVlm || 0, mcap: (+c.circulatingSupply || 0) * mark, canonical: !!u.isCanonical };
  }).filter(m => m.mark > 0);
}
