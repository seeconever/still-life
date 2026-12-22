// Geometry made from code: thick oil strokes laid along a form, drips, and mosaic tesserae laid in rows.
import * as THREE from 'three';
import { rng } from '../timeline.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, k) => a + (b - a) * k;

// ---------- forms as distance fields (body widths) ----------
const boxD = (h, r) => (p) => { const q = [Math.abs(p.x) - h[0] + r, Math.abs(p.y) - h[1] + r, Math.abs(p.z) - h[2] + r]; return Math.hypot(...q.map(x => Math.max(x, 0))) + Math.min(Math.max(...q), 0) - r; };
const cylD = (ax, R, L, r) => (p) => { const a = p.getComponent(ax), o = Math.hypot(p.x, p.y, p.z), rr = Math.sqrt(Math.max(o * o - a * a, 0)), q = [rr - R + r, Math.abs(a) - L + r]; return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(...q), 0) - r; };
export const FORMS = {
  body: { d: boxD([0.5, 0.37, 0.28], 0.175), size: [0.5, 0.37, 0.28] }, nub: { d: cylD(0, 0.1, 0.1, 0.05), size: [0.1, 0.1, 0.1] },
  leg: { d: cylD(1, 0.08, 0.12, 0.022), size: [0.08, 0.12, 0.08] }, ball: { d: (p) => p.length() - 1, size: [1, 1, 1] },
};
const normalAt = (F, p) => { const e = 1e-3, d = F.d, g = V(d(V(p.x + e, p.y, p.z)) - d(V(p.x - e, p.y, p.z)), d(V(p.x, p.y + e, p.z)) - d(V(p.x, p.y - e, p.z)), d(V(p.x, p.y, p.z + e)) - d(V(p.x, p.y, p.z - e))); return g.normalize(); };
const project = (F, p) => { for (let i = 0; i < 3; i++) p.addScaledVector(normalAt(F, p), -F.d(p)); return p; };

// evenly spread points on a form: many candidates, keep the ones far enough from the others
function scatter(F, dist, R, tries = 24000) {
  const cell = new Map(), key = (x, y, z) => `${x},${y},${z}`, out = [], [a, b, c] = F.size;
  for (let i = 0; i < tries; i++) {
    const s = Math.floor(R() * 6), u = R() * 2 - 1, v = R() * 2 - 1, w = [a * b, a * b, a * c, a * c, b * c, b * c][s] / (a * b); if (R() > w * 1.05) continue;
    const p = project(F, s < 2 ? V(u * a, v * b, s ? c : -c) : s < 4 ? V(u * a, s === 2 ? b : -b, v * c) : V(s === 4 ? a : -a, u * b, v * c)), k = [p.x, p.y, p.z].map(q => Math.floor(q / dist));
    let ok = true; for (let x = -1; x < 2 && ok; x++) for (let y = -1; y < 2 && ok; y++) for (let z = -1; z < 2 && ok; z++) for (const q of cell.get(key(k[0] + x, k[1] + y, k[2] + z)) || []) if (q.distanceTo(p) < dist) { ok = false; break; }
    if (!ok) continue; const kk = key(...k); if (!cell.has(kk)) cell.set(kk, []); cell.get(kk).push(p); out.push(p);
  }
  return out;
}

// cross-section of a loaded brush mark: paint is pushed to both edges, the middle keeps the bristle floor
const ACROSS = [[-1, -0.35], [-0.86, 0.72], [-0.5, 0.78], [0, 0.72], [0.5, 0.80], [0.84, 0.98], [1, -0.35]], NA = ACROSS.length, NU = 11;
class Mesh3 {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.c2 = []; this.s = []; this.x = []; this.i = []; }
  get count() { return this.p.length / 3; }
  add(p, n, u, v, c, c2, s, x) { this.x.push(x ? x.x : 0, x ? x.y : 0, x ? x.z : 0); this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.c.push(c.r, c.g, c.b); this.c2.push(c2.r, c2.g, c2.b); this.s.push(s); }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aCol2', f(this.c2, 3)); g.setAttribute('aSeed', f(this.s, 1)); g.setAttribute('aS', f(this.x, 3)); g.setIndex(this.i); return g;
  }
}
/** Lay strokes over a form. o: { seed, layers: [{ dist, len, wid, h }], dir(p, n, R) -> tangent, tint(p, n, R) -> [color, color2], thin(p) -> 0..1 height factor, skip(p) } */
export function strokes(F, o) {
  const R = rng(o.seed), M = new Mesh3();
  for (const L of o.layers) for (const c of scatter(F, L.dist, R)) {
    if (o.skip?.(c)) continue;
    const len = L.len * mix(0.65, 1.35, R()), wid = L.wid * mix(0.75, 1.25, R()), H = L.h * mix(0.6, 1.35, R()), seed = R() * 90, curve = (R() - 0.5) * 2.2, [c1, c2] = o.tint(c, normalAt(F, c), R, L);
    const st = len / (NU - 1), p = c.clone(), n0 = normalAt(F, p), d = o.dir(p, n0, R).clone(); p.addScaledVector(d, -len / 2); project(F, p);
    const base = M.count, ang = R() * 0.5 - 0.25; d.applyAxisAngle(n0, ang); const row = [];
    for (let i = 0; i < NU; i++) {
      const u = i / (NU - 1), n = normalAt(F, p); d.addScaledVector(n, -d.dot(n)).normalize().applyAxisAngle(n, curve * st); const s = n.clone().cross(d);
      const w = wid * Math.min(1, 0.62 + 2.6 * u) * (1 - 0.18 * u * u), thin = o.thin ? o.thin(p) : 1, h = H * (1.12 - 0.62 * u + 0.35 * Math.exp(-((u - 0.94) ** 2) / 0.004)) * thin * (i === 0 ? 0.2 : i === NU - 1 ? 0.05 : 1);
      row.push({ p: p.clone(), n, s, d: d.clone(), w, h, u }); p.addScaledVector(d, st); project(F, p);
    }
    for (const q of row) for (const [v, k] of ACROSS) { const x = project(F, q.p.clone().addScaledVector(q.s, v * q.w)), n = normalAt(F, x), y = q.h * k + (L.lift || 0); x.addScaledVector(n, y);
      const slope = v < -0.9 ? -0.9 : v < -0.6 ? -0.28 : v < 0.7 ? 0 : v < 0.9 ? 0.2 : 0.9; M.add(x, n.clone().addScaledVector(q.s, slope * Math.min(1, q.h / 0.012)).normalize(), q.u, v, c1, c2, seed, q.s.clone().divideScalar(q.w)); }
    for (let i = 0; i < NU - 1; i++) for (let k = 0; k < NA - 1; k++) { const a = base + i * NA + k, b = a + NA; M.i.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  o.after?.(M, R); return M.geometry();
}
/** A smooth blob or hanging drop added to a stroke mesh (uv.v = 0 and aSeed < 0 mean: smooth wet paint, no bristles). */
export function blob(M, at, r, stretch, c, c2, seg = 14, flat = 1) {
  const base = M.count; for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
    const a = i / seg * 2 * Math.PI, b = j / seg * Math.PI, y = Math.cos(b), rr = Math.sin(b), neck = y > 0 ? 1 - 0.55 * y * Math.min(1, stretch - 1) : 1, n = V(Math.cos(a) * rr, y * flat, Math.sin(a) * rr).normalize();
    M.add(V(at.x + Math.cos(a) * rr * r * neck, at.y + (y > 0 ? y * r * stretch : y * r) * flat, at.z + Math.sin(a) * rr * r * neck), n, 0.5, 0, c, c2, -1 - (at.x * 7 + at.z * 13) % 5);
  }
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i, b = a + seg + 1; M.i.push(a, a + 1, b, b, a + 1, b + 1); }
}
export const V3 = V;

// ---------- mosaic ----------
/** One tessera: a hand-cut chip with a bevelled top, unit footprint, y = out of the wall. */
export function tileGeometry() {
  const b = 0.10, t = [[-0.5 + b, 1, -0.5 + b], [0.5 - b, 1, -0.5 + b], [0.5 - b, 1, 0.5 - b], [-0.5 + b, 1, 0.5 - b]], m = [[-0.5, 0.74, -0.5], [0.5, 0.74, -0.5], [0.5, 0.74, 0.5], [-0.5, 0.74, 0.5]], g = m.map(p => [p[0] * 0.96, -0.6, p[2] * 0.96]), P = [];
  const q = (a, b2, c, d) => P.push(...a, ...b2, ...c, ...a, ...c, ...d); q(t[0], t[3], t[2], t[1]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(m[i], t[i], t[j], m[j]); q(g[i], m[i], m[j], g[j]); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); G.computeVertexNormals(); return G;
}
const ringPoint = (ex, ez, r, s) => { // point at arc length s on a rounded rectangle, starting at the middle of the back
  const a = ex - r, b = ez - r, q = Math.PI * r / 2, segs = [[a, 0], [q, 1], [2 * b, 2], [q, 3], [2 * a, 4], [q, 5], [2 * b, 6], [q, 7], [a, 8]]; let k = 0; while (k < 8 && s > segs[k][0]) { s -= segs[k][0]; k++; }
  const u = s, th = s / Math.max(r, 1e-6);
  return [[u, -ez], [a + r * Math.sin(th), -b - r * Math.cos(th)], [ex, -b + u], [a + r * Math.cos(th), b + r * Math.sin(th)], [a - u, ez], [-a - r * Math.sin(th), b + r * Math.cos(th)], [-ex, b - u], [-a - r * Math.cos(th), -b - r * Math.sin(th)], [-a + u, -ez]][k];
};
/** Rows of tiles over the body, limbs or a ball. Returns [{ p, n, x (row direction), w, l, row }]. */
export function tileRows(kind, size, seed) {
  const R = rng(seed), F = FORMS[kind], out = [], rings = [];
  if (kind === 'body') {
    const [X, Y, Z] = F.size, r = 0.175, arc = Math.PI * r / 2, na = Math.round(arc / size), nw = Math.round((2 * (Y - r)) / size), nc = Math.floor((Z - r) / size);
    for (const s of [1, -1]) { for (let i = 0; i < nc; i++) { const d = (i + 0.5) * size; rings.push([X - r - d, Z - r - d, 0.03, s * Y]); } for (let i = 0; i < na; i++) { const a = (i + 0.5) / na * Math.PI / 2; rings.push([X - r + r * Math.sin(a), Z - r + r * Math.sin(a), r * Math.sin(a), s * (Y - r + r * Math.cos(a))]); } }
    for (let i = 0; i < nw; i++) rings.push([X, Z, r, -(Y - r) + (i + 0.5) / nw * 2 * (Y - r)]);
  } else if (kind === 'ball') { const n = Math.round(Math.PI / size); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI; rings.push([Math.sin(a), Math.sin(a), Math.sin(a), Math.cos(a)]); } }
  else { const L = F.size[kind === 'nub' ? 0 : 1], Rr = F.size[kind === 'nub' ? 1 : 0], n = Math.round(2 * L / size); for (let i = 0; i < n; i++) rings.push([Rr, Rr, Rr, -L + (i + 0.5) / n * 2 * L]); for (const s of [1, -1]) for (let q = Rr - size * 0.6; q > 0.01; q -= size) rings.push([q, q, q, s * L]); }
  const ax = kind === 'nub';
  rings.forEach(([ex, ez, rc, y], row) => {
    if (ex <= 0.004 || ez <= 0.004) return; rc = Math.min(rc, ex, ez); const per = 4 * (ex - rc) + 4 * (ez - rc) + 2 * Math.PI * rc, n = Math.max(3, Math.round(per / size)), off = R();
    for (let i = 0; i < n; i++) { const at = (k) => { const [x, z] = ringPoint(ex, ez, rc, ((k / n) % 1) * per); return ax ? V(y, x, z) : V(x, y, z); }, a = at(i + off), b = at(i + off + 0.08), p = project(F, a.clone()), nn = normalAt(F, p); if (F.d(a) < -0.4 * size) continue;
      const x = b.sub(a); x.addScaledVector(nn, -x.dot(nn)).normalize(); out.push({ p, n: nn, x, w: per / n, l: size, row, k: R() }); }
  });
  return out;
}
export { normalAt, project };
