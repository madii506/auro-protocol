// AURO · status: every number here is measured by your browser, right now.
import { info, stat, ws, mk, on } from '../hl.js?v=1';
import { W } from '../wallet.js?v=1';
import * as X from '../exchange.js?v=1';
import { h, short } from '../ui.js?v=1';
import { broker } from '../app.js?v=1';

const ELY = 'https://rpc.elysium.kinetiq.xyz';
export function mount(root) {
  const list = h('div', { class: 'checks' });
  root.append(h('section', { class: 'band' }, h('p', { class: 'eyebrow' }, '06 — Status'), h('h1', { class: 'h1' }, 'Measured, not claimed.'),
    h('p', { class: 'lede' }, 'Each line is checked by your browser when you open this page and every ten seconds after. Nothing is cached and nothing is reported by us.'), h('div', { style: 'height:24px' }), list));
  const row = (state, title, sub, val) => h('div', { class: state }, h('i'), h('div', {}, h('b', {}, title), h('small', {}, sub)), h('span', { class: 'num' }, val));
  async function rpc(method) { const t0 = performance.now(); const r = await fetch(ELY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: [] }) }); const d = await r.json(); return { v: d.result, ms: Math.round(performance.now() - t0) }; }
  async function check() {
    const out = [];
    const t0 = performance.now(); let hl = null; try { await info({ type: 'meta' }); hl = Math.round(performance.now() - t0); } catch {}
    out.push(row(hl != null ? 'ok' : 'no', 'Hyperliquid API', 'api.hyperliquid.xyz/info, a fresh request', hl != null ? hl + ' ms' : 'no answer'));
    out.push(row(ws.open ? 'ok' : 'no', 'Live feed', 'wss://api.hyperliquid.xyz/ws' + (ws.open ? ', connected ' + Math.round((Date.now() - ws.since) / 1000) + 's' : ''), ws.open ? ws.msgs.toLocaleString('en-US') + ' messages' : 'reconnecting'));
    out.push(row(mk.list.length ? 'ok' : 'no', 'Markets', mk.dexes.length ? 'main dex and ' + mk.dexes.map(d => d.name).join(', ') : 'main dex', mk.list.length ? mk.list.length + ' listed' : '—'));
    let ely = null; try { const [c, b] = await Promise.all([rpc('eth_chainId'), rpc('eth_blockNumber')]); ely = { chain: parseInt(c.v, 16), block: parseInt(b.v, 16), ms: Math.max(c.ms, b.ms) }; } catch {}
    out.push(row(ely ? 'ok' : 'no', 'Elysium', ely ? `chain ${ely.chain}, block ${ely.block.toLocaleString('en-US')}` : 'rpc.elysium.kinetiq.xyz did not answer this browser', ely ? ely.ms + ' ms' : '—'));
    out.push(row(W.address ? 'ok' : '', 'Wallet', W.address ? W.name + ' · ' + short(W.address) : 'not connected', W.address ? 'connected' : '—'));
    let ag = X.agent(); let valid = null; if (ag && W.address) valid = await X.agentValid().catch(() => null);
    out.push(row(ag ? (valid === false ? 'no' : 'ok') : '', 'Session key', ag ? short(ag.address) + (valid === false ? ', no longer approved' : ', approved') : 'none in this browser', ag ? 'ready' : '—'));
    const b = broker.get();
    out.push(row(b ? 'ok' : '', 'Broker', b ? (b.n || short(b.b)) + ' at ' + X.feeStr(b.f) : 'trading direct', b ? 'set' : '—'));
    out.push(row(stat.fails ? '' : 'ok', 'Requests this session', 'calls from this tab to Hyperliquid', stat.calls + ' sent · ' + stat.fails + ' failed'));
    list.replaceChildren(...out);
  }
  check(); const t = setInterval(check, 10000);
  return () => clearInterval(t);
}
