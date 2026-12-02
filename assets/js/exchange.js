// AURO · orders to Hyperliquid, signed in your browser. Your wallet approves a session key once (and a broker's fee once);
// after that every order is signed here by that key and sent straight to api.hyperliquid.xyz. Auro has no server in the path.
import * as H from './vendor-hl.js?v=1';
import { HL, info, mids, emit, account, maxBuilderFee } from './hl.js?v=1';
import { W, signTyped, chainId } from './wallet.js?v=1';

const st = { get: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };
const AK = () => 'auro:agent:' + W.address;
export const agent = () => (W.address ? st.get(AK()) : null);
export function forgetAgent() { if (W.address) st.del(AK()); emit('agent'); }
let last = 0;
const nonce = () => { const n = Math.max(Date.now(), last + 1); last = n; return n; };
const ZERO = '0x0000000000000000000000000000000000000000';
const DOMAIN = [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }];
const typedOf = (kind, fields, message, cid) => ({ domain: { name: 'HyperliquidSignTransaction', version: '1', chainId: parseInt(cid, 16), verifyingContract: ZERO }, types: { EIP712Domain: DOMAIN, ['HyperliquidTransaction:' + kind]: fields }, primaryType: 'HyperliquidTransaction:' + kind, message });

async function post(action, signature, n) {
  const r = await fetch(HL + '/exchange', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, nonce: n, signature, vaultAddress: null }) });
  const d = await r.json().catch(() => ({ status: 'err', response: 'HTTP ' + r.status }));
  if (d.status !== 'ok') throw new Error(typeof d.response === 'string' ? d.response : JSON.stringify(d.response));
  return d.response;
}
const need = () => { if (!W.address) throw new Error('Connect a wallet first.'); };
const cidNow = async () => (await chainId()) || '0xa4b1';

// ------------------------------------------------------------------ one signature in your wallet: a session key for this browser
export async function approveAgent() {
  need(); const cid = await cidNow(), k = H.newKey(), n = nonce();
  const { action, typed } = H.approveAgent(k.address, 'auro', n, cid);
  const sig = await signTyped(typed);
  await post(action, H.splitSig(sig), n);
  st.set(AK(), { priv: k.priv, address: k.address, at: Date.now() });
  emit('agent'); return k.address;
}
export async function agentValid() {
  const a = agent(); if (!a) return false;
  const list = await info({ type: 'extraAgents', user: W.address }).catch(() => null);
  if (!Array.isArray(list)) return true;
  return list.some(x => String(x.address).toLowerCase() === a.address.toLowerCase() && (!x.validUntil || x.validUntil > Date.now()));
}
async function l1(action) {
  need(); const a = agent(); if (!a) throw new Error('Enable trading first: one signature approves a session key for this browser.');
  const n = nonce();
  try { return await post(action, H.signL1(a.priv, action, n), n); }
  catch (e) { if (/does not exist|not authorized|User or API Wallet/i.test(e.message)) { forgetAgent(); throw new Error('The session key is no longer approved. Enable trading again.'); } throw e; }
}
const first = res => { const s = res && res.data && res.data.statuses && res.data.statuses[0]; if (s && s.error) throw new Error(s.error); return s; };

// ------------------------------------------------------------------ brokers: a broker is a Hyperliquid builder address with a fee
export const feePct = f => +(f / 1000).toFixed(4);                                  // f is in tenths of a basis point
export const feeStr = f => feePct(f) + '%';
export async function approveBroker(builder, f) {
  need(); const cid = await cidNow(), n = nonce(), b = builder.toLowerCase(), rate = feeStr(f);
  const message = { hyperliquidChain: 'Mainnet', maxFeeRate: rate, builder: b, nonce: n };
  const typed = typedOf('ApproveBuilderFee', [{ name: 'hyperliquidChain', type: 'string' }, { name: 'maxFeeRate', type: 'string' }, { name: 'builder', type: 'address' }, { name: 'nonce', type: 'uint64' }], message, cid);
  const sig = await signTyped(typed);
  return post({ type: 'approveBuilderFee', signatureChainId: cid, ...message }, H.splitSig(sig), n);
}
export async function brokerApproved(user, builder) { try { return +(await maxBuilderFee(user, builder.toLowerCase())) || 0; } catch { return null; } }
export async function brokerEligible(builder) { try { const s = await account(builder.toLowerCase()); return +s.marginSummary.accountValue; } catch { return null; } }

// ------------------------------------------------------------------ orders (every one carries the broker's code when you trade through one)
const withBroker = (a, broker) => { if (broker && broker.b && broker.f > 0) a.builder = { b: broker.b.toLowerCase(), f: Math.round(broker.f) }; return a; };
export const settings = () => ({ slip: .02, ...(st.get('auro:set') || {}) });
export async function setLeverage(m, lev) { return l1(H.leverageAction(m.asset, Math.max(1, Math.min(Math.round(lev), m.maxLev)), !m.onlyIso)); }
export async function market(m, isBuy, size, { reduceOnly = false, broker = null, slip = settings().slip } = {}) {
  const mid = mids[m.name] || m.mid || m.mark;
  const price = H.pxRound(mid * (isBuy ? 1 + slip : 1 - slip), m.szDec), sz = H.szRound(size, m.szDec);
  if (!(sz > 0)) throw new Error('That size rounds to zero on this market.');
  return first(await l1(withBroker(H.orderAction(m.asset, isBuy, price, sz, reduceOnly, 'Ioc'), broker)));
}
export async function limit(m, isBuy, size, price, { reduceOnly = false, broker = null, tif = 'Gtc' } = {}) {
  const sz = H.szRound(size, m.szDec); if (!(sz > 0)) throw new Error('That size rounds to zero on this market.');
  return first(await l1(withBroker(H.orderAction(m.asset, isBuy, H.pxRound(price, m.szDec), sz, reduceOnly, tif), broker)));
}
export async function tpsl(m, szi, tp, sl, broker = null) {
  const closeBuy = szi < 0, sz = H.szRound(Math.abs(szi), m.szDec), done = [];
  for (const [p, kind] of [[tp, 'tp'], [sl, 'sl']]) {
    if (!(p > 0)) continue;
    const lim = H.pxRound(p * (closeBuy ? 1.1 : .9), m.szDec);
    first(await l1(withBroker(H.triggerAction(m.asset, closeBuy, lim, sz, H.pxRound(p, m.szDec), kind), broker)));
    done.push(kind);
  }
  return done;
}
export async function cancel(m, oid) { return first(await l1({ type: 'cancel', cancels: [{ a: m.asset, o: oid }] })); }
export async function close(m, szi, broker = null) { return market(m, szi < 0, Math.abs(szi), { reduceOnly: true, broker }); }

// ------------------------------------------------------------------ moving your own USDC between your own accounts (your wallet signs)
export async function spotPerp(amount, toPerp) {
  need(); const cid = await cidNow(), n = nonce();
  const { action, typed } = H.usdClassTransfer(String(amount), toPerp, n, cid);
  return post(action, H.splitSig(await signTyped(typed)), n);
}
export const USDC = 'USDC:0x6d1e7cde53ba9467b783cb7c530ce054';
export async function sendAsset(sourceDex, destinationDex, amount) {
  need(); const cid = await cidNow(), n = nonce();
  const message = { hyperliquidChain: 'Mainnet', destination: W.address, sourceDex, destinationDex, token: USDC, amount: String(amount), fromSubAccount: '', nonce: n };
  const S = t => ({ name: t, type: 'string' });
  const typed = typedOf('SendAsset', [S('hyperliquidChain'), S('destination'), S('sourceDex'), S('destinationDex'), S('token'), S('amount'), S('fromSubAccount'), { name: 'nonce', type: 'uint64' }], message, cid);
  return post({ type: 'sendAsset', signatureChainId: cid, ...message }, H.splitSig(await signTyped(typed)), n);
}
export const round = { px: H.pxRound, sz: H.szRound };
