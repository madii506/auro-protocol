// AURO · wallets through EIP-6963 (MetaMask, Rabby, Phantom, Coinbase, OKX…). Your wallet signs; nothing here ever holds your key.
import { h, short } from './ui.js?v=1';

export const W = { list: [], p: null, name: null, icon: null, rdns: null, address: null, chainId: null };
const fns = new Set();
const fire = () => fns.forEach(f => { try { f(W); } catch (e) { console.warn(e); } });
export const onWallet = f => { fns.add(f); return () => fns.delete(f); };
const KEY = 'auro:wallet';
const st = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };

try {
  addEventListener('eip6963:announceProvider', e => {
    const d = e.detail; if (!d || !d.provider || !d.info) return;
    if (!W.list.find(x => x.info.uuid === d.info.uuid)) { W.list.push(d); fire(); }
  });
  dispatchEvent(new Event('eip6963:requestProvider'));
} catch {}

let bound = null;
function bind(d, p, addr) {
  W.p = p; W.name = d ? d.info.name : 'Browser wallet'; W.icon = d ? d.info.icon : null; W.rdns = d ? d.info.rdns : 'legacy';
  W.address = addr.toLowerCase();
  if (bound !== p && p.on) {
    bound = p;
    try {
      p.on('accountsChanged', a => { if (W.p !== p) return; W.address = a && a[0] ? a[0].toLowerCase() : null; if (!W.address) st.del(KEY); fire(); });
      p.on('chainChanged', c => { if (W.p === p) W.chainId = c; });
    } catch {}
  }
  st.set(KEY, W.rdns); fire();
}
export async function connect(d) {
  const p = d ? d.provider : window.ethereum;
  if (!p) throw new Error('No wallet found in this browser.');
  const accs = await p.request({ method: 'eth_requestAccounts' });
  if (!accs || !accs[0]) throw new Error('The wallet returned no account.');
  W.chainId = await p.request({ method: 'eth_chainId' }).catch(() => null);
  bind(d, p, accs[0]);
  return W.address;
}
// come back connected without a prompt, if this browser connected before and the wallet still allows it
export async function silent() {
  const rdns = st.get(KEY); if (!rdns) return null;
  for (let i = 0; i < 8 && !W.list.find(x => x.info.rdns === rdns) && rdns !== 'legacy'; i++) await new Promise(r => setTimeout(r, 120));
  const d = W.list.find(x => x.info.rdns === rdns), p = d ? d.provider : rdns === 'legacy' ? window.ethereum : null;
  if (!p) return null;
  try {
    const accs = await p.request({ method: 'eth_accounts' });
    if (!accs || !accs[0]) return null;
    W.chainId = await p.request({ method: 'eth_chainId' }).catch(() => null);
    bind(d, p, accs[0]); return W.address;
  } catch { return null; }
}
export function disconnect() {
  try { W.p && W.p.request && W.p.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }).catch(() => {}); } catch {}
  W.p = W.address = W.name = W.icon = null; st.del(KEY); fire();
}
export async function chainId() { if (!W.p) return null; W.chainId = await W.p.request({ method: 'eth_chainId' }).catch(() => W.chainId); return W.chainId; }
export const signTyped = typed => W.p.request({ method: 'eth_signTypedData_v4', params: [W.address, JSON.stringify(typed)] });
export const signText = text => W.p.request({ method: 'personal_sign', params: ['0x' + [...new TextEncoder().encode(text)].map(b => b.toString(16).padStart(2, '0')).join(''), W.address] });

// ------------------------------------------------------------------ the sheet: every wallet this browser announces, with its own icon
const phone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
export function picker() {
  return new Promise((resolve, reject) => {
    const bg = h('div', { class: 'sheet-bg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Connect a wallet' });
    const list = h('div', { class: 'wl' });
    const close = (err) => { bg.classList.remove('on'); setTimeout(() => bg.remove(), 260); removeEventListener('keydown', key); if (err) reject(err); };
    const key = e => { if (e.key === 'Escape') close(new Error('closed')); };
    const go = async d => {
      list.querySelectorAll('button').forEach(b => b.disabled = true);
      try { const a = await connect(d); close(); resolve(a); }
      catch (e) { list.querySelectorAll('button').forEach(b => b.disabled = false); foot.textContent = /reject|denied|4001/i.test(e.message || '') ? 'The request was declined in your wallet.' : (e.message || 'That did not work.'); foot.style.color = 'var(--sell)'; }
    };
    const draw = () => {
      list.replaceChildren();
      const ws = W.list.slice().sort((a, b) => a.info.name.localeCompare(b.info.name));
      for (const d of ws) list.append(h('button', { onclick: () => go(d) }, h('img', { src: d.info.icon, alt: '' }), d.info.name, h('small', {}, 'detected')));
      if (!ws.length && window.ethereum) list.append(h('button', { onclick: () => go(null) }, h('span', { class: 'lt' }, 'W'), 'Browser wallet', h('small', {}, 'detected')));
      if (!ws.length && !window.ethereum) {
        const u = location.host + location.pathname + location.hash;
        if (phone()) {
          list.append(h('a', { class: 'btn ghost', href: 'https://metamask.app.link/dapp/' + u }, 'Open in MetaMask'));
          list.append(h('a', { class: 'btn ghost', href: 'https://go.cb-w.com/dapp?cb_url=' + encodeURIComponent(location.href) }, 'Open in Coinbase Wallet'));
          list.append(h('a', { class: 'btn ghost', href: 'https://phantom.app/ul/browse/' + encodeURIComponent(location.href) + '?ref=' + encodeURIComponent(location.origin) }, 'Open in Phantom'));
        } else list.append(h('div', { class: 'empty', html: 'No wallet in this browser yet. <a href="https://rabby.io" target="_blank" rel="noopener">Rabby</a>, <a href="https://metamask.io" target="_blank" rel="noopener">MetaMask</a> and <a href="https://phantom.com" target="_blank" rel="noopener">Phantom</a> all work.' }));
      }
    };
    const foot = h('div', { class: 'foot' }, 'Your wallet signs. Auro never sees a key and never holds funds.');
    const sheet = h('div', { class: 'sheet', style: 'position:relative' },
      h('button', { class: 'x', 'aria-label': 'Close', onclick: () => close(new Error('closed')) }, '×'),
      h('h3', {}, W.address ? 'Wallet' : 'Connect'), h('p', {}, W.address ? 'Connected as ' + short(W.address) : 'Any EVM wallet works. Hyperliquid reads your account by its address.'),
      list, foot);
    if (W.address) list.append(h('button', { onclick: () => { disconnect(); close(); resolve(null); } }, h('span', { class: 'lt' }, '×'), 'Disconnect', h('small', {}, W.name || '')));
    else draw();
    const off = onWallet(() => { if (!W.address && bg.isConnected) draw(); });
    bg.addEventListener('click', e => { if (e.target === bg) close(new Error('closed')); });
    bg.append(sheet); document.body.append(bg); addEventListener('keydown', key);
    requestAnimationFrame(() => bg.classList.add('on'));
    const mo = new MutationObserver(() => { if (!bg.isConnected) { off(); mo.disconnect(); } }); mo.observe(document.body, { childList: true });
  });
}
