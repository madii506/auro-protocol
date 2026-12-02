// AURO · a candle chart drawn on canvas: zoom with the wheel, pan by dragging, crosshair with the candle under it.
import { px as fpx } from './ui.js?v=1';
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export class Chart {
  constructor(cv, o = {}) {
    this.cv = cv; this.g = cv.getContext('2d'); this.c = []; this.n = o.n || 96; this.off = 0; this.hover = null; this.marks = []; this.onHover = o.onHover || null; this.iv = 36e5;
    this.col = { up: css('--buy') || '#0b9a70', dn: css('--sell') || '#d24f2c', ink: '#17150f', mute: '#8b8578', line: 'rgba(23,21,15,.07)', bg: '#f5f1e8' };
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(cv.parentElement); this.resize();
    let drag = null;
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, off: this.off }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect(); this.hover = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (drag && e.pointerType === 'mouse') { const cw = (this.W - 64) / this.n; this.off = Math.max(0, Math.min(this.c.length - 10, drag.off + Math.round((e.clientX - drag.x) / cw))); }
      this.draw();
    });
    cv.addEventListener('pointerup', () => { drag = null; });
    cv.addEventListener('pointerleave', () => { this.hover = null; drag = null; this.draw(); this.onHover && this.onHover(null); });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.n = Math.max(20, Math.min(400, Math.round(this.n * (e.deltaY > 0 ? 1.1 : .9)))); this.draw(); }, { passive: false });
    cv.addEventListener('dblclick', () => { this.n = 96; this.off = 0; this.draw(); });
  }
  destroy() { this.ro.disconnect(); }
  resize() { const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.W = r.width; this.H = r.height; this.cv.width = Math.max(1, r.width * d); this.cv.height = Math.max(1, r.height * d); this.d = d; this.draw(); }
  set(c, iv) { this.c = c.slice(); if (iv) this.iv = iv; this.off = 0; this.draw(); }
  update(k) {
    if (!this.c.length) return; const last = this.c[this.c.length - 1];
    if (k.t === last.t) Object.assign(last, k); else if (k.t > last.t) { this.c.push(k); if (this.off) this.off++; }
    this.draw();
  }
  tickLast(p) { const last = this.c[this.c.length - 1]; if (!last || !p) return; last.c = p; last.h = Math.max(last.h, p); last.l = Math.min(last.l, p); this.draw(); }
  setMarks(m) { this.marks = m || []; this.draw(); }
  draw() {
    if (this._raf) return; this._raf = requestAnimationFrame(() => { this._raf = 0; this.paint(); });
  }
  paint() {
    const g = this.g, W = this.W, H = this.H, R = 64, B = 22, cw = (W - R) / this.n, C = this.col;
    g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, W, H);
    if (!this.c.length) { g.fillStyle = C.mute; g.font = '500 12px AuroMono, monospace'; g.textAlign = 'center'; g.fillText(this.empty || 'Waiting for Hyperliquid…', (W - R) / 2, H / 2); return; }
    const end = this.c.length - this.off, start = Math.max(0, end - this.n), vis = this.c.slice(start, end);
    let hi = -Infinity, lo = Infinity, vmax = 0; for (const k of vis) { if (k.h > hi) hi = k.h; if (k.l < lo) lo = k.l; if (k.v > vmax) vmax = k.v; }
    const pad = (hi - lo) * .08 || hi * .01; hi += pad; lo -= pad;
    const ph = H - B - 8, y = p => 8 + (hi - p) / (hi - lo) * (ph * .82), vy = v => H - B - v / (vmax || 1) * ph * .16;
    // grid + price axis
    g.font = '500 11px AuroMono, monospace'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const steps = 6, st = (hi - lo) / steps;
    for (let i = 1; i < steps; i++) { const p = hi - st * i, yy = Math.round(y(p)) + .5; g.strokeStyle = C.line; g.beginPath(); g.moveTo(0, yy); g.lineTo(W - R, yy); g.stroke(); g.fillStyle = C.mute; g.fillText(fpx(p), W - R + 8, yy); }
    // time axis
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const every = Math.max(1, Math.round(110 / cw));
    vis.forEach((k, i) => { if ((start + i) % every) return; const x = (i + .5) * cw; const d = new Date(k.t); const lab = this.iv >= 864e5 ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); g.fillStyle = C.mute; g.fillText(lab, x, H - 6); g.strokeStyle = C.line; g.beginPath(); g.moveTo(Math.round(x) + .5, 8); g.lineTo(Math.round(x) + .5, H - B); g.stroke(); });
    // volume, then candles
    const bw = Math.max(1, cw * .68);
    vis.forEach((k, i) => { const x = i * cw + (cw - bw) / 2, up = k.c >= k.o; g.fillStyle = up ? 'rgba(11,154,112,.16)' : 'rgba(210,79,44,.16)'; const v = vy(k.v); g.fillRect(x, v, bw, H - B - v); });
    vis.forEach((k, i) => {
      const x = i * cw + (cw - bw) / 2, up = k.c >= k.o, c = up ? C.up : C.dn, mx = Math.round(i * cw + cw / 2) + .5;
      g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); g.moveTo(mx, y(k.h)); g.lineTo(mx, y(k.l)); g.stroke();
      const yo = y(k.o), yc = y(k.c), top = Math.min(yo, yc), hgt = Math.max(1, Math.abs(yc - yo));
      g.fillStyle = c; g.fillRect(x, top, bw, hgt);
    });
    // your fills
    for (const f of this.marks) {
      if (f.time < vis[0].t || f.time > vis[vis.length - 1].t + this.iv) continue;
      const i = vis.findIndex(k => f.time >= k.t && f.time < k.t + this.iv); if (i < 0) continue;
      const x = i * cw + cw / 2, yy = y(f.px), b = f.side === 'B';
      g.fillStyle = b ? C.up : C.dn; g.beginPath();
      if (b) { g.moveTo(x, yy + 4); g.lineTo(x - 5, yy + 12); g.lineTo(x + 5, yy + 12); } else { g.moveTo(x, yy - 4); g.lineTo(x - 5, yy - 12); g.lineTo(x + 5, yy - 12); }
      g.closePath(); g.fill();
    }
    // last price
    const last = this.c[this.c.length - 1], ly = Math.round(y(last.c)) + .5, lc = last.c >= last.o ? C.up : C.dn;
    if (ly > 0 && ly < H - B) {
      g.setLineDash([3, 4]); g.strokeStyle = lc; g.beginPath(); g.moveTo(0, ly); g.lineTo(W - R, ly); g.stroke(); g.setLineDash([]);
      g.fillStyle = lc; g.fillRect(W - R, ly - 10, R, 20); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(fpx(last.c), W - R + 6, ly);
    }
    // crosshair
    if (this.hover && this.hover.x < W - R && this.hover.y < H - B) {
      const { x: hx, y: hy } = this.hover, i = Math.min(vis.length - 1, Math.max(0, Math.floor(hx / cw))), k = vis[i];
      g.strokeStyle = 'rgba(23,21,15,.35)'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(Math.round(i * cw + cw / 2) + .5, 8); g.lineTo(Math.round(i * cw + cw / 2) + .5, H - B); g.moveTo(0, Math.round(hy) + .5); g.lineTo(W - R, Math.round(hy) + .5); g.stroke(); g.setLineDash([]);
      const p = hi - (hy - 8) / (ph * .82) * (hi - lo);
      g.fillStyle = C.ink; g.fillRect(W - R, hy - 10, R, 20); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(fpx(p), W - R + 6, hy);
      this.onHover && this.onHover(k);
    }
  }
}
