// AURO · the gate: a temple above the Aegean at golden hour, the mark, the name and two doors.
import { greece } from './greece.js?v=1';
import { W, picker, silent, onWallet } from './wallet.js?v=1';
import { $, $$, h, short, toast } from './ui.js?v=1';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 760, body = document.body;
let world = null;
try { world = greece($('#scene'), { small, reduce }); } catch (e) { console.warn('3D unavailable', e); }
setTimeout(() => body.classList.remove('intro'), reduce ? 0 : 1500);

// the letters hop when you touch them
$$('.word span').forEach(s => { s.addEventListener('pointerenter', () => { s.classList.remove('hop'); void s.offsetWidth; s.classList.add('hop'); }); s.addEventListener('animationend', () => s.classList.remove('hop')); });

// the two doors
const cbtn = $('#connect');
const paint = () => { cbtn.classList.toggle('on', !!W.address); cbtn.replaceChildren(...(W.address ? [W.icon ? h('img', { class: 'wi', src: W.icon, alt: '' }) : h('span', { class: 'dot' }), short(W.address)] : ['Connect'])); };
onWallet(paint); silent().then(paint);
cbtn.addEventListener('click', async () => { try { const was = W.address, a = await picker(); if (a && a !== was) toast('Connected', short(a) + ' is ready. Enter to trade.'); } catch {} });
const enter = $('#enter');
enter.addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || reduce || !world) return;
  e.preventDefault(); body.classList.add('leaving'); world.enter();
  setTimeout(() => { location.href = enter.href; }, 1150);
});
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
addEventListener('keydown', e => { if (e.key === 'Enter' && document.activeElement === document.body) enter.click(); });
