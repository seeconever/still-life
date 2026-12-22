// A mosaic workshop. Shapes are laid from front to back; inside each one the tesserae follow the outline in rows (andamento):
// distance field -> isolines -> stones set along them -> small cut stones in the leftover gaps. Every stone is a real polygon with its own
// chips, tilt, colour and roughness, and becomes a bevelled piece of geometry that can move.
import * as THREE from 'three';
import { rng } from '../timeline.js';

/** sRGB hex -> linear rgb */
export const lin = (h) => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
export const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const GLASS = 0, WATER = 1, GOLD = 2, STONE = 3, STAR = 4;

function edt(inside, w, h) { // distance (px) from every inside pixel to the nearest outside one
  const INF = 1e9, f = new Float32Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float32Array(n + 1), g = new Float32Array(n), o = new Float32Array(n);
  const run = (m) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; o[q] = (q - v[k]) ** 2 + g[v[k]]; } };
  for (let i = 0; i < f.length; i++) f[i] = inside[i] ? 1e7 : 0;
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) g[y] = f[y * w + x]; run(h); for (let y = 0; y < h; y++) f[y * w + x] = o[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) g[x] = f[y * w + x]; run(w); for (let x = 0; x < w; x++) f[y * w + x] = Math.sqrt(o[x]); }
  return f;
}
function isolines(d, w, h, L) { // marching squares, joined to polylines (px)
  const next = new Map(), pt = new Map(), add = (a, b) => { (next.get(a) || next.set(a, []).get(a)).push(b); (next.get(b) || next.set(b, []).get(b)).push(a); };
  const H = (x, y) => { const k = y * w + x; if (!pt.has(k)) { const a = d[k], b = d[k + 1]; pt.set(k, [x + (L - a) / (b - a), y]); } return k; }, V = (x, y) => { const k = w * h + y * w + x; if (!pt.has(k)) { const a = d[y * w + x], b = d[(y + 1) * w + x]; pt.set(k, [x, y + (L - a) / (b - a)]); } return k; };
  for (let y = 0; y < h - 1; y++) for (let x = 0, i = y * w; x < w - 1; x++, i++) {
    const c = (d[i] > L ? 1 : 0) | (d[i + 1] > L ? 2 : 0) | (d[i + w + 1] > L ? 4 : 0) | (d[i + w] > L ? 8 : 0); if (c === 0 || c === 15) continue;
    const T = () => H(x, y), B = () => H(x, y + 1), l = () => V(x, y), r = () => V(x + 1, y);
    if (c === 1 || c === 14) add(l(), T()); else if (c === 2 || c === 13) add(T(), r()); else if (c === 3 || c === 12) add(l(), r()); else if (c === 4 || c === 11) add(r(), B()); else if (c === 6 || c === 9) add(T(), B()); else if (c === 7 || c === 8) add(l(), B()); else if (c === 5) { add(l(), T()); add(r(), B()); } else { add(T(), r()); add(l(), B()); }
  }
  const out = [], seen = new Set(), walk = (s) => { const c = [s]; seen.add(s); for (let k = s; ;) { const n = next.get(k).find(q => !seen.has(q)); if (n === undefined) break; seen.add(n); c.push(n); k = n; } return c; };
  const go = (k) => { const c = walk(k), closed = c.length > 3 && next.get(c[c.length - 1]).includes(k), P = c.map(q => pt.get(q)); if (closed) P.push(P[0]); out.push({ P, closed }); };
  for (const [k, n] of next) if (n.length === 1 && !seen.has(k)) go(k); for (const k of next.keys()) if (!seen.has(k)) go(k);
  return out;
}
const corners = (t, hx = t.hx, hy = t.hy) => { const c = Math.cos(t.a), s = Math.sin(t.a); return [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([x, y]) => [t.x + x * c - y * s, t.y + x * s + y * c]); };
function clipHalf(P, nx, ny, d) { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = a[0] * nx + a[1] * ny - d, db = b[0] * nx + b[1] * ny - d; if (da <= 0) out.push(a); if (da * db < 0) { const k = da / (da - db); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } } return out; }

export class Mosaic {
  constructor(w, h, ppu = 190, seed = 7) {
    Object.assign(this, { w, h, ppu, W: Math.round(w * ppu), H: Math.round(h * ppu), R: rng(seed), layers: {} });
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; this.x = c.getContext('2d', { willReadFrequently: true }); this.layer('base');
  }
  layer(name) { this.L = this.layers[name] ||= { occ: new Uint8Array(this.W * this.H), tiles: [], grid: new Map() }; return this; }
  /** polys: list of closed polygons (wall units). o: { s size, color(x, y, row, r) -> linear rgb, kind, rough, param(x, y), group, grout, stretch, field(x, y) } */
  add(polys, o) {
    const { W, H, ppu, x: X, R, L } = this, s = o.s * ppu, all = polys.flat(); let x0 = W, y0 = H, x1 = 0, y1 = 0; const px = (p) => [(p[0] + this.w / 2) * ppu, (this.h / 2 - p[1]) * ppu];
    for (const p of all) { const [a, b] = px(p); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2); x1 = Math.min(W, Math.ceil(x1) + 3); y1 = Math.min(H, Math.ceil(y1) + 3); const w = x1 - x0, h = y1 - y0; if (w < 3 || h < 3) return this;
    X.clearRect(x0, y0, w, h); X.beginPath(); for (const P of polys) { P.forEach((p, i) => { const q = px(p); i ? X.lineTo(q[0], q[1]) : X.moveTo(q[0], q[1]); }); X.closePath(); } X.fill(o.rule || 'nonzero');
    const im = X.getImageData(x0, y0, w, h).data, m = new Uint8Array(w * h); let any = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = (y + y0) * W + x + x0; if (im[(y * w + x) * 4 + 3] > 127 && !L.occ[g]) { m[y * w + x] = 1; any++; } }
    if (any < s * s * 0.12) return this;
    // pad by one pixel so the outer wall of the canvas counts as an edge
    const pw = w + 2, ph = h + 2, pm = new Uint8Array(pw * ph); for (let y = 0; y < h; y++) pm.set(m.subarray(y * w, y * w + w), (y + 1) * pw + 1);
    let d = edt(pm, pw, ph), top = 0; for (const v of d) if (v > top) top = v; let f = d;
    if (o.field) { f = new Float32Array(pw * ph); for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) f[y * pw + x] = o.field((x - 1 + x0) / ppu - this.w / 2, this.h / 2 - (y - 1 + y0) / ppu) * ppu; top = 0; for (let i = 0; i < f.length; i++) if (pm[i] && f[i] > top) top = f[i]; }
    // squeeze the rows so that a whole number fits thin shapes
    const rows = Math.max(1, Math.round(top * (o.field ? 1 : 2) / s) / (o.field ? 1 : 2)), rs = top / rows > s * 0.7 && top / rows < s * 1.35 ? top / rows : s, inP = (x, y) => { const a = Math.round(x), b = Math.round(y); return a >= 0 && b >= 0 && a < pw && b < ph && pm[b * pw + a]; };
    const own = [], cell = s, key = (x, y) => Math.floor(x / cell) + Math.floor(y / cell) * 4096, G = new Map(), near = (x, y, r) => { let b = 1e9; const q = Math.ceil(r / cell); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) for (const t of G.get(Math.floor(x / cell) + i + (Math.floor(y / cell) + j) * 4096) || []) { const e = Math.hypot(t.px - x, t.py - y) - (t.small ? s * 0.18 : 0); if (e < b) b = e; } return b; };
    const put = (x, y, a, len, wid, row, small) => { const t = { px: x, py: y, small, x: (x - 1 + x0) / ppu - this.w / 2, y: this.h / 2 - (y - 1 + y0) / ppu, a: -a, hx: len / ppu / 2, hy: wid / ppu / 2, row }; own.push(t); const k = key(x, y); (G.get(k) || G.set(k, []).get(k)).push(t); };
    for (let k = 0; (k + 0.5) * rs < top + rs * 0.25; k++) {
      const lv = Math.min((k + 0.5) * rs, top - 0.6); if (lv <= 0) break;
      for (const { P, closed } of isolines(f, pw, ph, lv)) {
        const acc = [0]; for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = acc[acc.length - 1]; if (T < s * 0.35) continue;
        const st = s * (o.stretch || 1), n = Math.max(1, Math.round(T / st)), step = T / n, ph0 = closed ? R() : 0.5, cuts = Array.from({ length: n }, (_, i) => (i + ph0 + (n > 2 ? (R() - 0.5) * 0.26 : 0)) * step);
        let j = 0; const at = (q) => { q = Math.min(T, Math.max(0, q)); while (j < acc.length - 2 && acc[j + 1] < q) j++; while (j > 0 && acc[j] > q) j--; const e = (q - acc[j]) / ((acc[j + 1] - acc[j]) || 1); return [P[j][0] + (P[j + 1][0] - P[j][0]) * e, P[j][1] + (P[j + 1][1] - P[j][1]) * e]; };
        cuts.forEach((q, i) => { const c = at(q), a = at(q - s * 0.55), b = at(q + s * 0.55); if (!inP(c[0], c[1]) || near(c[0], c[1], s) < s * 0.70) return; const pv = i ? cuts[i - 1] : q - step, nx = i < n - 1 ? cuts[i + 1] : q + step; put(c[0], c[1], Math.atan2(b[1] - a[1], b[0] - a[0]), Math.min(st * 1.35, (nx - pv) / 2), rs, k); });
      }
    }
    // cut stones for the leftover gaps
    const q = Math.max(1, Math.round(s * 0.22)); for (let y = q; y < ph; y += q) for (let x = q; x < pw; x += q) if (pm[y * pw + x] && d[y * pw + x] > s * 0.18) { const e = near(x, y, s); if (e > s * 0.74) { const g = Math.atan2(d[Math.min(ph - 1, y + 1) * pw + x] - d[(y - 1) * pw + x], d[y * pw + x + 1] - d[y * pw + x - 1]) + Math.PI / 2; put(x, y, g + (R() - 0.5) * 0.3, s * 0.72, s * 0.72, Math.round(d[y * pw + x] / rs - 0.5), true); } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) L.occ[(y + y0) * W + x + x0] = 1;
    for (const t of own) {
      const r = [R(), R(), R(), R()]; if (R() < (o.missing ?? 0.0025)) continue; const wear = 0.90 + 0.2 * r[0], c = o.color(t.x, t.y, t.row, r); t.color = c.map(v => v * wear); t.kind = o.kind ?? GLASS; t.rough = (o.rough ?? (t.kind === GOLD ? 0.20 : t.kind === STONE ? 0.62 : 0.34)) * (0.85 + 0.4 * r[1]); t.param = o.param ? o.param(t.x, t.y, t.row) : 0; t.group = o.group || 0; t.s = o.s;
      const ti = o.tilt ?? 0.11, g = 6.283 * r[2], am = ti * Math.sqrt(-2 * Math.log(1 - 0.93 * r[3])) * 0.75; t.tx = Math.cos(g) * am; t.ty = Math.sin(g) * am; t.h = R(); L.tiles.push(t); const k = Math.floor((t.x + 9) * 8) + Math.floor((t.y + 9) * 8) * 256; (L.grid.get(k) || L.grid.set(k, []).get(k)).push(t);
    }
    return this;
  }
  /** cut the polygons and build one geometry + per-tile data textures. grout = joint width in units */
  build(name, grout = 0.0085) {
    const { tiles, grid } = this.layers[name], R = this.R;
    for (const t of tiles) { const j = () => (R() - 0.5) * t.s * 0.09; t.P = corners(t, t.hx, t.hy).map(p => [p[0] + j(), p[1] + j()]); }
    for (const t of tiles) {
      const gx = Math.floor((t.x + 9) * 8), gy = Math.floor((t.y + 9) * 8); let P = t.P;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const u of grid.get(gx + i + (gy + j) * 256) || []) {
        if (u === t || Math.hypot(u.x - t.x, u.y - t.y) > t.hx + t.hy + u.hx + u.hy) continue;
        let best = null; for (const a of [t.a, t.a + Math.PI / 2, u.a, u.a + Math.PI / 2]) { let nx = Math.cos(a), ny = Math.sin(a), dc = (u.x - t.x) * nx + (u.y - t.y) * ny; if (dc < 0) { nx = -nx; ny = -ny; dc = -dc; } const e = (q) => Math.abs(Math.cos(q.a) * nx + Math.sin(q.a) * ny) * q.hx + Math.abs(-Math.sin(q.a) * nx + Math.cos(q.a) * ny) * q.hy, et = e(t), eu = e(u), pen = et + eu - dc; if (!best || pen < best.pen) best = { pen, nx, ny, d: t.x * nx + t.y * ny + et - pen * et / (et + eu) }; }
        if (best.pen > 0) P = clipHalf(P, best.nx, best.ny, best.d);
      }
      if (P.length >= 3 && R() < 0.17) { const i = Math.floor(R() * P.length), a = P[i], b = P[(i + 1) % P.length], c = P[(i + P.length - 1) % P.length], k = 0.12 + 0.3 * R(), l = 0.12 + 0.3 * R(); P = [...P.slice(0, i), [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k], [a[0] + (b[0] - a[0]) * l, a[1] + (b[1] - a[1]) * l], ...P.slice(i + 1)]; }
      t.Q = P;
    }
    const inset = (P, k) => { let Q = P; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-5) continue; const nx = dy / l, ny = -dx / l; Q = clipHalf(Q, nx, ny, a[0] * nx + a[1] * ny - k); if (Q.length < 3) return null; } return Q; };
    const pos = [], nrm = [], ed = [], id = [], idx = []; let n = 0; const keep = [];
    for (const t of tiles) {
      const g = grout * (0.75 + 0.5 * R()) / 2; let P = t.Q && t.Q.length >= 3 ? inset(t.Q, g) : null; if (!P) continue; let ar = 0, cx = 0, cy = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length], c = a[0] * b[1] - a[1] * b[0]; ar += c; cx += (a[0] + b[0]) * c; cy += (a[1] + b[1]) * c; }); if (ar < t.s * t.s * 0.09) continue; cx /= 3 * ar; cy /= 3 * ar;
      const aa = 0.0028, bev = Math.min(0.0070, t.s * 0.13), I = keep.length; keep.push(t); t.cx = cx; t.cy = cy;
      P.forEach((a, i) => {
        const b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-5) return; const nx = dy / l, ny = -dx / l, D = Math.max(1e-4, (a[0] - cx) * nx + (a[1] - cy) * ny), k1 = Math.max(0, 1 - bev / D), k0 = 1 + aa / D;
        for (const [p, k, e] of [[a, k0, -aa], [b, k0, -aa], [a, k1, bev], [b, k1, bev], [[cx, cy], 1, D]]) { pos.push((p[0] - cx) * k, (p[1] - cy) * k, 0); nrm.push(nx, ny, e < bev * 0.99 ? 1 : 0); ed.push(e); id.push(I); }
        idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4); n += 5;
      });
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aN', new THREE.Float32BufferAttribute(nrm, 3)); geo.setAttribute('aE', new THREE.Float32BufferAttribute(ed, 1)); geo.setAttribute('aI', new THREE.Float32BufferAttribute(id, 1)); geo.setIndex(idx);
    const TW = 256, TH = Math.ceil(keep.length / TW), tex = (fn) => { const a = new Float32Array(TW * TH * 4); keep.forEach((t, i) => a.set(fn(t), i * 4)); const q = new THREE.DataTexture(a, TW, TH, THREE.RGBAFormat, THREE.FloatType); q.needsUpdate = true; return q; };
    const data = { t0: tex(t => [t.cx, t.cy, t.tx, t.ty]), t1: tex(t => [...t.color, t.rough]), t2: tex(t => [t.kind, t.param, t.h, t.group]) }; tiles.length = 0; grid.clear();
    return { geo, data, count: keep.length };
  }
}

export const TILE_VS = /* glsl */`precision highp float; precision highp sampler2D;
in vec3 position, aN; in float aE, aI; uniform sampler2D t0,t1,t2; uniform vec2 size; uniform float time, grow; uniform vec4 rip[16]; uniform vec2 glint; uniform vec4 turn; uniform vec4 pivot[2];
flat out vec3 vC; flat out vec4 vD; flat out vec3 vT; out vec2 vL; out vec3 vN; out float vE;
void main(){ ivec2 q=ivec2(int(aI+.5)&255,int(aI+.5)>>8); vec4 a=texelFetch(t0,q,0),b=texelFetch(t1,q,0),c=texelFetch(t2,q,0); vec2 p=a.xy, l=position.xy; vec2 tilt=a.zw; vec3 en=aN;
  // the peacock's head: every stone travels round the neck's axis, and is cut narrower while it does
  if(c.w>.5){ int g=int(c.w)-1; vec4 pv=pivot[g]; float w=smoothstep(pv.y,pv.z,p.y), cs=cos(turn[g]), sn=sin(turn[g]); float sw=(1.-(1.-abs(cs))*.60*w)*sign(cs+1e-4); p.x=pv.x+(p.x-pv.x)*sw+sn*.05*w; l.x*=sw; en.x*=sign(sw); tilt.x=tilt.x*sign(sw)+.35*sn*w; p.y+=.035*sn*w; }
  float hgt=0.,sw2=0.; vec2 slope=vec2(0.); // rings running outward from every step
  for(int i=0;i<16;i++){ float age=time-rip[i].z; if(age<=0.||age>1.5||rip[i].w<=0.) continue; vec2 d=p-rip[i].xy; float r=length(d)+1e-4; for(int k=0;k<2;k++){ float x=(r-(age*2.5-float(k)*.34))/.13; if(age*2.5<float(k)*.34) continue; float e=exp(-x*x)*rip[i].w*exp(-age*1.7)*(k==0?1.:.55)*smoothstep(0.,.12,r); hgt+=e; sw2+=e*(1.-1.7*x*x); slope+=d/r*(-2.*x)*e; } }
  tilt+=-slope*.55; p+=slope*.006; l*=1.+.11*clamp(hgt,0.,1.);
  float kind=c.x; vec3 col=b.rgb; float fl=0.;
  if(kind==1.){ float ph=fract(c.y*2.2-time*(26./18.)+c.z*.12); float s=floor(ph*6.)/6.; col=mix(vec3(.020,.115,.36),vec3(.055,.42,.60),smoothstep(.1,.5,s)); col=mix(col,vec3(.62,.88,.90),step(.66,s)*.85); col*=.85+.3*c.z; }
  if(kind==4.){ float k=pow(.5+.5*sin(6.2831853*(time*3./18.*(1.+floor(c.y*3.))+c.y)),6.); col=mix(col,vec3(1.,.93,.72),k*.7); }
  if(kind==2.){ // gold was set by hand on uneven plaster: broad swells of tilt, so a moving light wakes one field of stones after another
    vec2 u=vec2(cos(p.x*2.7+1.9*sin(p.y*1.7))+.6*cos(p.x*5.9-p.y*3.1),cos(p.y*3.3+1.6*sin(p.x*2.1+.8))+.6*cos(p.y*6.3+p.x*2.7)); tilt+=u*.21; vec2 o=vec2(fract(c.z*37.7)-.5,fract(c.z*91.3)-.5)*vec2(2.6,2.2); vec2 d=p+o-glint; fl=exp(-dot(d,d)/.030); vec2 d2=p-o*.8-glint*vec2(.7,-1.); fl+=.7*exp(-dot(d2,d2)/.012); }
  fl+=clamp(sw2,0.,1.)*(kind==2.?1.1:.6);
  vC=col; vD=vec4(kind,b.w,c.z,clamp(fl,0.,1.4)); vT=vec3(tilt,sw2); vN=en; vE=aE; vL=position.xy+a.xy*3.; 
  vec2 P=p+l*grow; gl_Position=vec4(P/(size*.5),0.,1.); }`;
export const TILE_FS = /* glsl */`precision highp float; flat in vec3 vC; flat in vec4 vD; flat in vec3 vT; in vec2 vL; in vec3 vN; in float vE; uniform float back; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
void main(){ float a=smoothstep(-.0022,.0006,vE); if(back>.5){ o0=vec4(vec3(.060,.046,.036)*a,a); o1=vec4(.5,.5,.47,1.)*a; return; }
  vec2 q=vL*vec2(1.,1.)+vD.z*50.; float an=vD.z*6.28; vec2 r=vec2(cos(an)*q.x+sin(an)*q.y,-sin(an)*q.x+cos(an)*q.y); vec3 c=vC; float ro=vD.y; float k=vD.x; float n1=vn(q*70.),n2=vn(r*vec2(40.,260.)),pit=smoothstep(.80,.93,vn(q*210.)); vec2 bump;
  vec2 e=vec2(.0035,0.);
  if(k==2.){ float cr=vn(r*vec2(120.,60.)); float lost=smoothstep(.80,.88,vn(q*46.+vD.z*9.)*.6+vD.z*.32); c*=.80+.42*n1; c=mix(c,vec3(.30,.085,.03),lost*.8); ro=mix(ro+.10*cr,.55,lost); bump=vec2(vn((r+e.xy)*90.)-vn((r-e.xy)*90.),vn((r+e.yx)*90.)-vn((r-e.yx)*90.))*.42; }
  else if(k==3.){ c*=.76+.42*n1; c*=1.-.35*pit; ro+=.12*n2; bump=vec2(vn((q+e.xy)*130.)-vn((q-e.xy)*130.),vn((q+e.yx)*130.)-vn((q-e.yx)*130.))*.6; }
  else { c*=.80+.36*n2; c=mix(c,c*1.7+.012,smoothstep(.72,.95,vn(r*vec2(24.,150.)+7.))*.35); c*=1.-.45*pit; ro+=.22*pit+.08*n1; bump=vec2(vn((r+e.xy)*vec2(50.,170.))-vn((r-e.xy)*vec2(50.,170.)),vn((r+e.yx)*vec2(50.,170.))-vn((r-e.yx)*vec2(50.,170.)))*.36; }
  float bev=vN.z; // chipped bright arris, dirt in the joint
  float ch=vn(vL*160.+vD.z*20.); vec2 n=vT.xy+bump+normalize(vN.xy+1e-5)*bev*(.34+.30*ch); c*=mix(1.,.80+.42*ch,bev); c*=.72+.28*smoothstep(-.001,.0045,vE);
  float f=vD.w; c=mix(c,k==2.?vec3(1.,.80,.40):c*1.8+.05,clamp(f,0.,1.)*.72*(1.-.4*bev)); ro=mix(ro,ro*.75,clamp(f,0.,1.)); ro=mix(ro,.6,bev*.45);
  c*=clamp(1.+.60*min(vT.z,0.)*1.6,.45,1.); vec3 N=normalize(vec3(n,1.)); o0=vec4(max(c,vec3(0.))*a,a); float mt=k==2.?1.:0.; o1=vec4(N.xy*.5+.5,clamp(ro,.08,1.)*.498+.502*mt,1.)*a; }`   // blue = roughness in the lower half, metal in the upper;
