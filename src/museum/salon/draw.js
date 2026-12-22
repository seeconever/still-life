// Small drawing kit for the sitters. Units: 1/100 of a wall unit, y down.
import { rng } from '../../timeline.js';
export const TAU = Math.PI * 2;
export const P = (f) => { const p = new Path2D(); f(p); return p; };
export const line = (...a) => P(p => { for (let i = 0; i < a.length; i += 2) i ? p.lineTo(a[i], a[i + 1]) : p.moveTo(a[0], a[1]); });
export const shape = (...a) => { const p = line(...a); p.closePath(); return p; };
export const svg = (s) => new Path2D(s);
export const ell = (x, y, rx, ry = rx, r = 0, a = 0, b = TAU) => P(p => p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), r, a, b));
export const rr = (x, y, w, h, r) => P(p => p.roundRect(x, y, w, h, r));
export const lg = (c, x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((k, i) => g.addColorStop(i / (s.length - 1), k)); return g; };
export const rg = (c, x, y, r, ...s) => { const g = c.createRadialGradient(x, y, 0, x, y, r); s.forEach((k, i) => g.addColorStop(i / (s.length - 1), k)); return g; };
export const F = (c, p, s, a = 1) => { c.globalAlpha = a; c.fillStyle = s; c.fill(p); c.globalAlpha = 1; };
export const S = (c, p, s, w = 1, a = 1) => { c.globalAlpha = a; c.strokeStyle = s; c.lineWidth = w; c.stroke(p); c.globalAlpha = 1; };
export const at = (c, x, y, r, k, f) => { c.save(); c.translate(x, y); if (r) c.rotate(r); if (Array.isArray(k)) c.scale(k[0], k[1]); else if (k !== 1) c.scale(k, k); f(); c.restore(); };
export const clip = (c, p, f) => { c.save(); c.clip(p); f(); c.restore(); };
/** data plate: r relief, g metal leaf, b fine detail; channels only ever rise */
export const mk = (d, p, r, g = 0, b = 0) => { d.globalCompositeOperation = 'lighten'; d.fillStyle = `rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0})`; d.fill(p); d.globalCompositeOperation = 'source-over'; };
export const mkS = (d, p, w, r, g = 0, b = 0) => { d.globalCompositeOperation = 'lighten'; d.strokeStyle = `rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0})`; d.lineWidth = w; d.stroke(p); d.globalCompositeOperation = 'source-over'; };
export const soft = (d, x, y, rx, ry, b) => { d.save(); d.globalCompositeOperation = 'lighten'; d.translate(x, y); d.scale(1, ry / rx); const v = b * 255 | 0; d.fillStyle = rg(d, 0, 0, rx * 1.25, `rgb(0,0,${v})`, `rgb(0,0,${v})`, `rgb(0,0,${v})`, `rgb(0,0,${v})`, 'rgb(0,0,0)'); d.fill(ell(0, 0, rx * 1.25)); d.restore(); };
/** loose touches of colour inside a box: skies, grounds, foliage masses */
export function touches(c, x, y, w, h, cols, n, seed, rx = 8, ry = 3, a = 0.5, ang = 0, wob = 0.6) { const R = rng(seed); for (let i = 0; i < n; i++) { const s = 0.5 + R(); F(c, ell(x + R() * w, y + R() * h, rx * s, ry * s, ang + (R() - 0.5) * wob), cols[Math.floor(R() * cols.length)], a * (0.5 + 0.5 * R())); } }
export function leaf(c, x, y, l, a, w = 0.34, col = '#4f7a35', dk = '#23401f', vein = 0) { at(c, x, y, a, 1, () => { const p = P(q => { q.moveTo(0, 0); q.bezierCurveTo(l * 0.25, -l * w, l * 0.7, -l * w, l, 0); q.bezierCurveTo(l * 0.7, l * w * 0.8, l * 0.25, l * w * 0.8, 0, 0); }); F(c, p, lg(c, 0, -l * w, 0, l * w, col, col, dk)); if (vein) { S(c, line(0, 0, l * 0.95, 0), dk, vein); for (let i = 1; i < 5; i++) { S(c, line(l * i / 6, 0, l * (i / 6 + 0.12), -l * w * 0.55), dk, vein * 0.6, 0.7); S(c, line(l * i / 6, 0, l * (i / 6 + 0.12), l * w * 0.45), dk, vein * 0.6, 0.7); } } }); }
export function orange(c, x, y, r, lf = 1) { F(c, ell(x, y, r), rg(c, x - r * 0.3, y - r * 0.35, r * 1.45, '#ffd07a', '#fb9a2c', '#ea6f12', '#a23c08')); F(c, ell(x - r * 0.35, y - r * 0.42, r * 0.22, r * 0.14, -0.6), '#fff3d0', 0.85); if (lf) { leaf(c, x, y - r * 0.9, r * 1.1, -0.5, 0.34); leaf(c, x, y - r * 0.9, r * 0.8, -2.5, 0.34, '#6b9440'); } }
export function flower(c, x, y, r, n, col, mid, a = 0) { for (let i = 0; i < n; i++) { const b = a + i / n * TAU; F(c, ell(x + Math.cos(b) * r * 0.6, y + Math.sin(b) * r * 0.6, r * 0.5, r * 0.32, b), col); } F(c, ell(x, y, r * 0.3), mid); }
/** a hanging cloth: vertical folds, lit from the left */
export function folds(c, p, x0, x1, y0, y1, dark, mid, light, n, seed, lean = 0) { clip(c, p, () => { F(c, rr(Math.min(x0, x1) - 60, y0 - 9, Math.abs(x1 - x0) + 120, y1 - y0 + 18, 0), mid); const R = rng(seed), w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const x = x0 + i * w + (R() - 0.5) * w * 0.5, k = 0.6 + R() * 0.8, b = lean * (0.6 + R() * 0.8); const s = (dx, ww, col, a) => F(c, P(q => { q.moveTo(x + dx, y0 - 5); q.quadraticCurveTo(x + dx + b * 0.3, (y0 + y1) / 2, x + dx + b, y1 + 5); q.lineTo(x + dx + b + ww * 1.3, y1 + 5); q.quadraticCurveTo(x + dx + b * 0.3 + ww, (y0 + y1) / 2, x + dx + ww * 0.8, y0 - 5); }), col, a); s(w * 0.45, w * 0.5 * k, dark, 0.8); s(w * 0.56, w * 0.18 * k, dark, 0.8); s(w * 0.08, w * 0.28 * k, light, 0.75); s(w * 0.14, w * 0.09, '#fff', 0.14); } }); }

const clear = (c) => c[0] === '#' ? c + '00' : c.replace('rgb(', 'rgba(').replace(')', ',0)');
export const TERRA = { b: '#dc7650', l: '#ffb48a', d: '#8f3a20', k: '#5a1f12', r: '#e8553a' };
/** the family build: a soft block with ear-like nubs. legs = length, 0 for a bust */
export function block(c, x, y, w, h, pal = TERRA, { nubs = 1, legs = 0, r = 0.24, seed = 1, line: ln = 0, blot = 26 } = {}) {
  const L = x - w / 2, T = y - h / 2, R = Math.min(w, h) * r, b = rr(L, T, w, h, R);
  if (legs) for (const [q, bk] of [[-0.30, 1], [0.16, 1], [-0.38, 0], [0.24, 0]]) { const p = rr(x + q * w, T + h * 0.82, w * 0.15, h * 0.18 + legs, w * 0.05); F(c, p, bk ? pal.d : lg(c, x + q * w, 0, x + q * w + w * 0.15, 0, pal.l, pal.b, pal.d)); if (ln) S(c, p, pal.k, ln); }
  if (nubs) for (const s of [-1, 1]) { const p = rr(x + s * w * 0.55 - w * 0.09, y - h * 0.04, w * 0.18, h * 0.30, w * 0.075); F(c, p, lg(c, x + s * w * 0.55 - w * 0.09, 0, x + s * w * 0.55 + w * 0.09, 0, s < 0 ? pal.l : pal.b, pal.b, pal.d)); if (ln) S(c, p, pal.k, ln); }
  F(c, b, lg(c, L, T, L + w, T + h, pal.l, pal.b, pal.b, pal.d));
  clip(c, b, () => { F(c, rr(L, T, w, h, 0), rg(c, L + w * 0.3, T + h * 0.18, w * 0.62, pal.l, clear(pal.l)), 0.85); F(c, rr(L, T, w, h, 0), lg(c, L + w * 0.62, 0, L + w, 0, clear(pal.d), pal.d), 0.75); F(c, rr(L, T, w, h, 0), lg(c, 0, T + h * 0.68, 0, T + h, clear(pal.d), pal.k), 0.45);
    if (blot) touches(c, L, T, w, h, [pal.l, pal.b, pal.r, pal.d], blot, seed * 31 + 7, w * 0.09, w * 0.035, 0.32, -0.6, 1.4); for (const s of [-1, 1]) F(c, rr(L, T, w, h, 0), rg(c, x + s * w * 0.33, y + h * 0.17, w * 0.13, pal.r, clear(pal.r)), 0.6); S(c, line(L + R, T + w * 0.022, L + w - R, T + w * 0.022), '#fff1d6', w * 0.022, 0.45); });
  if (ln) S(c, b, pal.k, ln);
}
/** eyes, brows, mouth. s = state: gx gy lid wide brow mouth */
export function face(c, x, y, k, s, { ink = '#140a0a', white = '#fff4de', gap = 0.215, one = 0, brows = 1, mouth = 1, mc = '#5c1410', rim = 1, iris = null, big = 1, lift = 0.35 } = {}) {
  const wide = s.wide || 0, rx = 0.092 * k * big * (1 + 0.20 * wide), ry = 0.125 * k * big * (1 + 0.24 * wide), open = 1 - (s.lid || 0); c.lineCap = 'round';
  for (const q of one ? [one] : [-1, 1]) { const ex = x + q * gap * k, ey = y - 0.02 * k;
    if (open < 0.2) S(c, P(p => { p.moveTo(ex - rx, ey + ry * 0.1); p.quadraticCurveTo(ex, ey + ry * 0.75, ex + rx, ey + ry * 0.1); }), ink, 0.026 * k);
    else { const e = ell(ex, ey, rx, ry * open); F(c, ell(ex, ey, rx + 0.014 * k * rim, ry * open + 0.014 * k * rim), ink); F(c, e, white); clip(c, e, () => { const pr = 1 - 0.42 * wide, px = ex + (s.gx || 0) * rx * (0.50 + 0.22 * wide), py = ey - (s.gy || 0) * ry * (0.40 + 0.25 * wide); if (iris) F(c, ell(px, py, rx * 0.82 * pr + 0.012 * k, ry * 0.84 * pr + 0.012 * k), iris); F(c, ell(px, py, rx * (iris ? 0.5 : 0.76) * pr, ry * 0.78 * pr), ink); F(c, ell(px - rx * 0.26 * pr, py - ry * 0.30 * pr, rx * 0.25, ry * 0.21), '#fff'); F(c, ell(px + rx * 0.22 * pr, py + ry * 0.32 * pr, rx * 0.12, ry * 0.09), '#fff', 0.8); if (open < 0.9) F(c, rr(ex - rx, ey - ry * open - 1, rx * 2, ry * open * 0.35, 0), ink, 0.5); }); }
    if (brows) { const by = ey - ry * (1.45 + lift * wide) - (s.brow || 0) * 0.045 * k, t = (s.brow || 0) > 0 ? 0.02 : -0.05 * (s.brow || 0); S(c, P(p => { p.moveTo(ex - rx * 1.05, by + (q < 0 ? 0.018 - t : 0.018 + t) * k); p.quadraticCurveTo(ex, by - 0.045 * k, ex + rx * 1.05, by + (q < 0 ? 0.018 + t : 0.018 - t) * k); }), ink, 0.030 * k); } }
  if (!mouth) return; const mx = x + (s.gx || 0) * 0.012 * k, my = y + 0.195 * k, m = s.mouth || 0;
  if (m === 1 || m === 2) { const q = m === 2 ? 1.55 : 0.8; F(c, ell(mx, my + 0.02 * k, 0.036 * k * q, 0.045 * k * q), ink); F(c, ell(mx, my + 0.02 * k + 0.022 * k * q, 0.022 * k * q, 0.016 * k * q), mc); }
  else if (m === 3) S(c, line(mx - 0.05 * k, my, mx + 0.05 * k, my), ink, 0.024 * k); else if (m === 4) { const p = P(p => { p.moveTo(mx - 0.085 * k, my - 0.015 * k); p.quadraticCurveTo(mx, my + 0.02 * k, mx + 0.085 * k, my - 0.015 * k); p.quadraticCurveTo(mx, my + 0.14 * k, mx - 0.085 * k, my - 0.015 * k); }); F(c, p, ink); F(c, ell(mx, my + 0.05 * k, 0.03 * k, 0.018 * k), '#e0604e'); }
  else S(c, P(p => { p.moveTo(mx - 0.06 * k, my - 0.01 * k); p.quadraticCurveTo(mx, my + 0.05 * k, mx + 0.06 * k, my - 0.01 * k); }), ink, 0.024 * k);
}
/** tells the medium where the face is, so that eyes stay readable */
export function faceMark(d, x, y, k, { gap = 0.215, one = 0, mouth = 1, big = 1 } = {}) { for (const q of one ? [one] : [-1, 1]) soft(d, x + q * gap * k, y - 0.02 * k, 0.125 * k * big, 0.175 * k * big, 1); if (mouth) soft(d, x, y + 0.215 * k, 0.09 * k, 0.07 * k, 0.95); d.globalCompositeOperation = 'lighten'; for (const q of one ? [one] : [-1, 1]) { d.strokeStyle = 'rgb(0,0,235)'; d.lineWidth = 0.05 * k; d.lineCap = 'round'; d.beginPath(); d.moveTo(x + q * gap * k - 0.09 * k, y - 0.225 * k); d.lineTo(x + q * gap * k + 0.09 * k, y - 0.225 * k); d.stroke(); } d.globalCompositeOperation = 'source-over'; }
