// Painting 3: a gold-ground mosaic. A walled garden: two peacocks at a fountain, lemon trees, vines, a lapis canopy of stars.
// Every stone is geometry (src/paint/tiles.js). Clawd's steps send rings through them, light walks over the gold, the water runs by colour.
import * as THREE from 'three';
import { PAINTINGS, EYE, DURATION, rng, hash, clamp, lerp, smooth } from '../timeline.js';
import { act } from '../mascot/acting.js';
import { Mosaic, lin, mixc, GLASS, WATER, GOLD, STONE, STAR, TILE_VS, TILE_FS } from '../paint/tiles.js';
import { crv, sample, quad, CAM, NOISE, eyeCamera, cutAtCanvas } from '../paint/print.js';

const P = PAINTINGS.mosaic, W = 2304, H = 1650, TAU = Math.PI * 2;
const C = Object.fromEntries(Object.entries({ lapis: 0x1f3f9c, lapisD: 0x101f5e, lapisL: 0x4a78cf, night: 0x0b1238, gold: 0xd99a26, goldL: 0xf2c65a, goldD: 0xa86a14, bole: 0x8a3a16, verm: 0xc8321c, vermD: 0x7c1712, coral: 0xe5714a, white: 0xeee3c8, bone: 0xcdbb95, black: 0x15120f,
  green: 0x2f7a3c, greenD: 0x123f26, greenL: 0x7fb03a, leafL: 0xb9cf4e, lime: 0xd6dc72, olive: 0x5f6e22, turq: 0x17939a, turqL: 0x62cfc4, teal: 0x0c4f63, lemon: 0xf4cf22, lemonL: 0xffec7a, lemonD: 0xc98a0c, brown: 0x6b3d1c, brownD: 0x35190c, ochre: 0xc88a3a, plum: 0x5b1f4e, violet: 0x8a4a94, stone: 0x9c8d76, stoneL: 0xd8cdb4, stoneD: 0x5d5143, rose: 0xd98a86 }).map(([k, v]) => [k, lin(v)]));
const pick = (r, ...c) => c[Math.min(c.length - 1, Math.floor(r * c.length))];
const ring = (pts, n = 90) => { const q = [...pts, pts[0], pts[1], pts[2]], N = q.length - 1, out = []; for (let i = 0; i < n; i++) out.push(crv(q, (1 + (pts.length) * i / n) / N)); return out; };
const ell = (x, y, a, b = a, rot = 0, n = 40) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, u = Math.cos(t) * a, v = Math.sin(t) * b; return [x + u * Math.cos(rot) - v * Math.sin(rot), y + u * Math.sin(rot) + v * Math.cos(rot)]; });
const band = (pts, w) => { const L = [], R = [], n = pts.length - 1; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, h = (typeof w === 'function' ? w(i / n) : w) / 2; L.push([p[0] - dy / l * h, p[1] + dx / l * h]); R.push([p[0] + dy / l * h, p[1] - dx / l * h]); }); return L.concat(R.reverse()); };
const flip = (s) => (pts) => s > 0 ? pts : pts.map(p => [-p[0], p[1]]);
const leafShape = (x, y, a, l, w) => { const o = []; for (let i = 0; i <= 12; i++) { const k = i / 12; o.push([k * l, w * Math.sin(Math.PI * Math.pow(k, 0.8)) * 0.5]); } for (let i = 11; i > 0; i--) { const k = i / 12; o.push([k * l, -w * Math.sin(Math.PI * Math.pow(k, 0.8)) * 0.5]); } return o.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]); };
const along = (pts) => (x, y) => { let b = 1e9, k = 0; pts.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < b) { b = d; k = i; } }); return k / (pts.length - 1); };

// ---- cartoon -----------------------------------------------------------------------------------------------------------------------
const HX = 3.5, HY = 2.5, BW = 0.40, IX = HX - BW, IY = HY - BW;
function layBorder(M) {
  const frame = (a, b) => { const r = (d) => [[-HX + d, -HY + d], [HX - d, -HY + d], [HX - d, HY - d], [-HX + d, HY - d]]; return [r(a), r(b).reverse()]; };
  // corner roundels
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const x = sx * (HX - 0.205), y = sy * (HY - 0.205);
    M.add([ell(x, y, 0.045)], { s: 0.036, color: () => C.goldL, kind: GOLD }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.39; M.add([leafShape(x + Math.cos(a) * 0.04, y + Math.sin(a) * 0.04, a, 0.105, 0.075)], { s: 0.036, color: (px, py, k, r) => i % 2 ? pick(r[0], C.coral, C.verm) : pick(r[0], C.white, C.bone) }); }
    M.add([ell(x, y, 0.168)], { s: 0.036, color: (a, b, k, r) => k === 0 ? pick(r[0], C.gold, C.goldL) : pick(r[0], C.lapisD, C.lapis), kind: GLASS }); }
  // two-strand guilloche with a pearl in every eye
  const side = (len, n, map) => {
    const L = len - 0.42 * 2 + 0.10, st = L / n, am = 0.082, S = (sg, i0, i1) => { const o = []; const N = Math.ceil((i1 - i0) * 14); for (let i = 0; i <= N; i++) { const q = i0 + (i1 - i0) * i / N; o.push(map(-L / 2 + q * st, sg * am * Math.sin(Math.PI * q))); } return o; };
    for (let i = 0; i < n; i++) { const c = map(-L / 2 + (i + 0.5) * st, 0); M.add([ell(c[0], c[1], 0.026)], { s: 0.042, color: () => C.white, kind: STONE, rough: 0.3 }); }
    for (let i = 0; i <= n; i++) { const sg = i % 2 ? 1 : -1; M.add([band(S(sg, Math.max(0, i - 0.36), Math.min(n, i + 0.36)), 0.060)], { s: 0.031, color: (x, y, k, r) => sg > 0 ? pick(r[0], C.verm, C.coral, C.verm) : pick(r[0], C.gold, C.goldL), kind: sg > 0 ? GLASS : GOLD, stretch: 1.15 }); }
    for (const sg of [1, -1]) M.add([band(S(sg, 0, n), 0.060)], { s: 0.031, color: (x, y, k, r) => sg > 0 ? pick(r[0], C.verm, C.coral, C.vermD) : pick(r[0], C.gold, C.goldL), kind: sg > 0 ? GLASS : GOLD, stretch: 1.15 });
  };
  const m = 0.205; side(2 * HX, 22, (u, v) => [u, HY - m + v]); side(2 * HX, 22, (u, v) => [u, -HY + m + v]); side(2 * HY, 15, (u, v) => [-HX + m + v, u]); side(2 * HY, 15, (u, v) => [HX - m + v, u]);
  M.add(frame(0, 0.048), { s: 0.048, color: (x, y, k, r) => pick(r[0], C.vermD, C.vermD, C.verm, C.bole), kind: STONE, rough: 0.45, rule: 'evenodd' });
  M.add(frame(0.352, BW), { s: 0.048, color: (x, y, k, r) => (Math.floor((Math.abs(x) > IX - 0.0 ? y : x) / 0.14 + 100) % 2) ? C.white : pick(r[0], C.vermD, C.verm), kind: STONE, rough: 0.45, rule: 'evenodd' });
  M.add(frame(0.048, 0.352), { s: 0.038, color: (x, y, k, r) => pick(r[0], C.lapisD, C.lapis, C.lapisD, C.lapisL, C.night), rule: 'evenodd' });
}
const canopyY = (x) => 1.50 + 0.17 * Math.pow(Math.abs(Math.cos(Math.PI * x / (IX * 2 / 5))), 0.75);
function layCanopy(M) {
  const R = rng(61), stars = []; for (let i = 0; i < 400 && stars.length < 44; i++) { const x = -IX + 0.12 + R() * (2 * IX - 0.24), r = stars.length < 15 ? 0.095 + 0.03 * R() : 0.024, y = lerp(canopyY(x) + r + 0.10, IY - r * 0.8 - 0.03, R()); if (stars.every(s => Math.hypot(s[0] - x, s[1] - y) > s[2] + r + 0.045)) stars.push([x, y, r]); }
  stars.forEach(([x, y, r], i) => { if (r < 0.05) { M.add([ell(x, y, r)], { s: 0.04, color: () => i % 3 ? C.goldL : C.white, kind: STAR, rough: 0.2, param: () => hash(i) }); return; }
    M.add([ell(x, y, r * 0.24)], { s: 0.035, color: () => i % 2 ? C.white : C.coral, kind: STAR, param: () => hash(i) }); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU + hash(i) * 0.5; M.add([leafShape(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2, a, r * (j % 2 ? 0.72 : 1), 0.040)], { s: 0.032, color: (px, py, k, q) => j % 2 ? C.white : pick(q[0], C.goldL, C.gold), kind: j % 2 ? STAR : GOLD, param: () => hash(i) }); } });
  const edge = []; for (let i = 0; i <= 260; i++) { const x = -IX + 2 * IX * i / 260; edge.push([x, canopyY(x)]); } const up = (d) => edge.map(p => [p[0], p[1] + d]);
  M.add([[...up(0), ...up(0.042).reverse()]], { s: 0.042, color: (x, y, k, r) => pick(r[0], C.verm, C.vermD, C.coral) }); M.add([[...up(0.042), ...up(0.088).reverse()]], { s: 0.044, color: (x, y, k, r) => pick(r[0], C.gold, C.goldL), kind: GOLD });
  M.add([[...up(0.088), [IX, IY], [-IX, IY]]], { s: 0.047, color: (x, y, k, r) => { const v = clamp((y - 1.5) / 0.6) + (r[0] - 0.5) * 0.55; return v < 0.25 ? pick(r[1], C.lapisL, C.lapis) : v < 0.7 ? pick(r[1], C.lapis, C.lapis, C.lapisD) : pick(r[1], C.lapisD, C.lapisD, C.night); }, rough: 0.27 });
}
const PIV = { x: -1.185, y0: 0.02, y1: 0.36 };
function layHead(M, s) { // its own layer: this part turns
  const f = flip(s), g = s > 0 ? 1 : 2, o = (e) => ({ group: g, ...e });
  for (let i = 0; i < 5; i++) { const a = 1.62 + (i - 2) * 0.27 + 0.18, x0 = PIV.x - 0.02, y0 = 0.60, x1 = x0 + Math.cos(a) * 0.30, y1 = y0 + Math.sin(a) * 0.30; M.add([f(ell(x1, y1, 0.034, 0.042, a - 1.57, 20))], o({ s: 0.036, color: (x, y, k, r) => i % 2 ? C.turqL : C.goldL, kind: i % 2 ? GLASS : GOLD })); M.add([f(band([[x0, y0], [x1, y1]], 0.024))], o({ s: 0.026, color: () => C.lapisD, stretch: 1.3 })); }
  M.add([f(ell(-1.145, 0.565, 0.021, 0.021, 0, 16))], o({ s: 0.040, color: () => C.black, rough: 0.12 }));
  M.add([f(ell(-1.150, 0.565, 0.058, 0.044, 0, 30))], o({ s: 0.024, color: () => C.white, kind: STONE, rough: 0.3 }));
  M.add([f([[-1.07, 0.605], [-0.97, 0.580], [-0.865, 0.490], [-0.960, 0.515], [-1.08, 0.505]])], o({ s: 0.032, color: (x, y, k, r) => pick(r[0], C.verm, C.coral, C.vermD) }));
  M.add([f(ring([[-1.05, 0.56], [-1.09, 0.65], [-1.18, 0.69], [-1.28, 0.64], [-1.31, 0.54], [-1.30, 0.40], [-1.31, 0.24], [-1.335, 0.04], [-1.02, 0.04], [-1.075, 0.22], [-1.095, 0.40], [-1.06, 0.49]]))], o({ s: 0.030, color: (x, y, k, r) => k === 0 && y > 0.085 ? pick(r[0], C.lapisD, C.night) : k === 1 || y < 0.2 ? pick(r[0], C.lapis, C.lapisL, C.turq) : pick(r[0], C.lapisL, C.turqL, C.turq) }));
}
function layPeacock(M, s) {
  const f = flip(s), R = rng(s > 0 ? 5 : 6), px = (x) => s > 0 ? x : -x;
  for (const [x, dx] of [[-1.27, 0.02], [-1.46, -0.05]]) { M.add([f(band([[x, -0.90], [x + dx, -1.18], [x + dx - 0.01, -1.50]], 0.036))], { s: 0.036, color: (a, b, k, r) => pick(r[0], C.brownD, C.brown) }); for (const d of [-0.09, 0.0, 0.10]) M.add([f(band([[x + dx - 0.01, -1.48], [x + dx + d, -1.545]], 0.026))], { s: 0.03, color: () => C.brownD }); }
  // wing: barred coverts over long flight feathers
  const wing = ring([[-1.18, -0.42], [-1.30, -0.30], [-1.55, -0.33], [-1.85, -0.55], [-2.10, -0.86], [-1.80, -0.80], [-1.45, -0.74], [-1.24, -0.62]]);
  M.add([f(wing)], { s: 0.035, color: (x, y, k, r) => { const u = (-px(x) - 1.18) / 0.92, b = Math.floor((u + (y + 0.5) * 0.35) * 9); if (k === 0) return pick(r[0], C.brownD, C.black); return u < 0.42 ? (b % 2 ? pick(r[0], C.white, C.bone) : pick(r[0], C.verm, C.coral)) : (b % 2 ? pick(r[0], C.ochre, C.goldL) : pick(r[0], C.lapisD, C.teal)); } });
  // breast and body in overlapping scale colours
  const bodyP = ring([[-1.03, 0.10], [-0.965, -0.14], [-0.925, -0.42], [-1.02, -0.74], [-1.30, -0.93], [-1.66, -0.90], [-1.93, -0.72], [-1.80, -0.48], [-1.50, -0.32], [-1.36, -0.12], [-1.33, 0.10]]);
  M.add([f(bodyP)], { s: 0.036, color: (x, y, k, r) => { const X = -px(x), sc = Math.sin(X * 34 + y * 16) * Math.sin(X * 16 - y * 34), lit = clamp(0.55 + (X < 1.2 ? 0.25 : -0.1) + (y + 0.4) * 0.35 + (r[0] - 0.5) * 0.4); if (k === 0 && !(y > 0.02 && X > 1.06 && X < 1.30)) return pick(r[0], C.night, C.lapisD); if (k === 1) return pick(r[0], C.lapisD, C.lapis); return sc > 0.35 ? pick(r[1], C.turqL, C.turq) : lit > 0.75 ? pick(r[1], C.lapisL, C.turq) : lit > 0.4 ? pick(r[1], C.lapis, C.lapisL, C.lapis) : pick(r[1], C.lapisD, C.lapis); } });
  // the train: rows of eyes, big ones at the hem
  const ax = [-1.62, -0.62], T = (u, v) => { const a = lerp(3.52, 4.42, v), l = lerp(0.28, 1.46 - 0.30 * v, u); return [ax[0] + Math.cos(a) * l, ax[1] + Math.sin(a) * l * 0.92]; }, inside = (p) => p[0] > -IX + 0.05 && p[1] > -IY + 0.05;
  for (let row = 3; row >= 0; row--) { const u = [0.30, 0.52, 0.75, 0.97][row], n = [3, 4, 4, 5][row]; for (let i = 0; i < n; i++) { const v = (i + (row % 2 ? 0.5 : 0.12)) / (n - 0.1), p = T(u, clamp(v, 0.02, 0.98)); if (!inside(p)) continue; const a = lerp(3.52, 4.42, v), k = 0.80 + 0.16 * row, e = (r, w) => f(ell(p[0], p[1], r * k, w * k, a, 26));
    M.add([e(0.026, 0.030)], { s: 0.038, color: () => C.lapis, rough: 0.14 }); M.add([e(0.062, 0.056)], { s: 0.030, color: (x, y, q, r) => pick(r[0], C.turqL, C.turq) }); M.add([e(0.096, 0.086)], { s: 0.033, color: (x, y, q, r) => pick(r[0], C.gold, C.goldL, C.lemonD), kind: GOLD }); M.add([e(0.134, 0.112)], { s: 0.034, color: (x, y, q, r) => pick(r[0], C.leafL, C.greenL) }); } }
  const hem = []; for (let i = 0; i <= 40; i++) hem.push(T(1.03 + 0.03 * Math.sin(i * 1.9), i / 40)); const trainP = [[-1.55, -0.50], ...hem, [-1.50, -0.86]];
  M.add([f(trainP)], { s: 0.036, stretch: 1.35, field: (x, y) => { const X = px(x), a = Math.atan2((y - ax[1]) / 0.92, X - ax[0]); return ((a < 0 ? a + TAU : a) - 3.3) * 0.86 * lerp(0.5, 1, clamp(Math.hypot(X - ax[0], y - ax[1]) / 1.2)); }, color: (x, y, k, r) => { const X = px(x), l = Math.hypot(X - ax[0], y - ax[1]); return k % 3 === 0 ? pick(r[0], C.teal, C.lapisD) : k % 3 === 1 ? pick(r[0], C.green, C.turq, C.greenD) : (l * 14 % 2 < 1 ? pick(r[0], C.greenL, C.ochre) : pick(r[0], C.greenD, C.green)); } });
}
function layFountain(M) {
  const st = (x, y, k, r) => { const l = clamp(0.5 - x * 1.0 + (r[0] - 0.5) * 0.35); return l > 0.66 ? pick(r[1], C.white, C.stoneL) : l > 0.42 ? pick(r[1], C.stoneL, C.bone, C.rose) : pick(r[1], C.stone, C.rose, C.stoneD); }, S = { s: 0.040, kind: STONE, rough: 0.42 };
  // jets and falling water run by colour; param = length along the stream
  const jets = []; for (const s of [-1, 1]) for (const [h, w, y1] of [[0.52, 0.16, 0.02], [0.40, 0.34, 0.03]]) jets.push(Array.from({ length: 50 }, (_, i) => { const k = i / 49; return [s * w * k * 1.05, 0.40 + 4 * h * (k * (1 - k)) * 0.9 + (y1 - 0.40) * k * k]; }));
  jets.push(Array.from({ length: 30 }, (_, i) => [0, 0.38 + 0.52 * i / 29])); for (const j of jets) { const a = along(j); M.add([band(j, k => 0.050 - 0.012 * k)], { s: 0.034, kind: WATER, rough: 0.13, color: () => C.turqL, param: (x, y) => a(x, y) * 0.8, stretch: 1.1 }); }
  for (const s of [-1, 1]) for (const [x0, x1] of [[0.47, 0.63], [0.37, 0.44], [0.25, 0.27]]) { const j = Array.from({ length: 40 }, (_, i) => { const k = i / 39; return [s * lerp(x0, x1, Math.sqrt(k)), lerp(-0.035, -0.90, k)]; }), a = along(j); M.add([band(j, 0.066)], { s: 0.034, kind: WATER, rough: 0.13, color: () => C.turqL, param: (x, y) => a(x, y) * 1.1 + x0 * 2, stretch: 1.15 }); }
  M.add([ring([[0, 0.42], [0.07, 0.33], [0.095, 0.20], [0.05, 0.08], [-0.05, 0.08], [-0.095, 0.20], [-0.07, 0.33]])], { s: 0.034, kind: GOLD, color: (x, y, k, r) => (Math.sin(x * 60 + y * 60) * Math.sin(x * 60 - y * 60) > 0 ? C.goldL : C.goldD) });
  M.add([ell(0, 0.035, 0.44, 0.034)], { s: 0.034, kind: WATER, rough: 0.12, color: () => C.turq, param: (x) => Math.abs(x) * 1.3 });
  M.add([[[-0.53, 0.05], [0.53, 0.05], [0.52, -0.02], [-0.52, -0.02]]], { ...S, s: 0.036, color: (x, y, k, r) => Math.floor((x + 5) / 0.075) % 2 ? C.goldL : pick(r[0], C.verm, C.coral), kind: GOLD, rough: 0.24 });
  M.add([[...sample([[-0.51, -0.02], [-0.42, -0.15], [-0.22, -0.23], [-0.09, -0.27]], 16), ...sample([[0.09, -0.27], [0.22, -0.23], [0.42, -0.15], [0.51, -0.02]], 16)]], { ...S, color: st });
  M.add([ell(0, -0.52, 0.12, 0.062)], { ...S, s: 0.036, kind: GOLD, rough: 0.2, color: (x, y, k, r) => pick(r[0], C.gold, C.goldL) }); M.add([[[-0.085, -0.25], [0.085, -0.25], [0.062, -0.55], [0.10, -0.88], [-0.10, -0.88], [-0.062, -0.55]]], { ...S, s: 0.036, color: (x, y, k, r) => Math.sin(y * 26 + x * 20) > 0 ? st(x * 4, y, k, r) : pick(r[0], C.turq, C.teal) });
  M.add([ell(0, -0.885, 0.75, 0.052, 0, 60)], { s: 0.036, kind: WATER, rough: 0.12, color: () => C.turq, param: (x, y) => Math.abs(Math.abs(x) - 0.62) * 1.6 + y });
  M.add([[[-0.86, -0.86], [0.86, -0.86], [0.85, -0.97], [-0.85, -0.97]]], { ...S, s: 0.038, color: (x, y, k, r) => { const c = Math.floor((x + 5) / 0.115); return c % 3 === 0 ? pick(r[0], C.lapis, C.lapisL) : c % 3 === 1 ? C.white : pick(r[0], C.verm, C.coral); } });
  M.add([[...sample([[-0.84, -0.97], [-0.74, -1.14], [-0.45, -1.27], [-0.20, -1.31]], 18), ...sample([[0.20, -1.31], [0.45, -1.27], [0.74, -1.14], [0.84, -0.97]], 18)]], { ...S, s: 0.042, color: (x, y, k, r) => Math.abs(Math.sin(x * 11)) > 0.93 ? pick(r[0], C.stoneD, C.stone) : st(x, y, k, r) });
  M.add([[[-0.17, -1.31], [0.17, -1.31], [0.24, -1.47], [-0.24, -1.47]]], { ...S, color: st }); M.add([[[-0.42, -1.47], [0.42, -1.47], [0.46, -1.57], [-0.46, -1.57]]], { ...S, color: st });
}
function layTree(M, s) {
  const f = flip(s), R = rng(s > 0 ? 77 : 78), cx = -2.34, cy = 0.66, rx = 0.76, ry = 0.72, lem = [];
  for (let i = 0; i < 300 && lem.length < 13; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.86, x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r; if (lem.every(l => Math.hypot(l[0] - x, l[1] - y) > 0.31)) lem.push([x, y, R()]); }
  for (const [x, y, h] of lem) { const a = -1.57 + (h - 0.5) * 0.9, c = Math.cos(a), q = Math.sin(a), pt = (u, v) => [x + 1.18 * (u * c - v * q), y + 1.18 * (u * q + v * c)]; const sh = ring([[0.135, 0], [0.095, 0.045], [0.02, 0.082], [-0.07, 0.066], [-0.105, 0.022], [-0.105, -0.022], [-0.07, -0.066], [0.02, -0.082], [0.095, -0.045]].map(p => pt(...p)), 50); M.add([f(sh)], { s: 0.030, color: (X, Y, k, r) => { const l = (-(X * s - x) + (Y - y)) * 7 + (r[0] - 0.5) * 0.5; return k === 0 ? pick(r[1], C.lemonD, C.ochre) : l > 0.18 ? pick(r[1], C.lemonL, C.lemonL, C.white) : pick(r[1], C.lemon, C.lemon, C.goldL); }, rough: 0.2 }); for (const d of [-0.7, 0.8]) M.add([f(leafShape(...pt(-0.10, 0), a + Math.PI + d, 0.17, 0.075))], { s: 0.030, color: (X, Y, k, r) => k === 0 ? pick(r[0], C.green, C.greenD) : C.greenL }); }
  for (let i = 0; i < 92; i++) { const g = i * 2.399963, r = Math.sqrt((i + 0.5) / 92), x = cx + Math.cos(g) * rx * r * 0.93, y = cy + Math.sin(g) * ry * r * 0.93, a = Math.atan2(y - cy + 0.2, x - cx) + (R() - 0.5) * 1.5, l = 0.25 + 0.07 * R(), tone = R() + (y - cy) * 0.5 - (x - cx) * 0.2; M.add([f(leafShape(x - Math.cos(a) * l * 0.4, y - Math.sin(a) * l * 0.4, a, l, 0.118))], { s: 0.033, color: (X, Y, k, q) => { const side = -(X * s - x) * Math.sin(a) + (Y - y) * Math.cos(a) > 0; return tone > 0.62 ? (side ? pick(q[0], C.leafL, C.lime) : pick(q[0], C.greenL, C.green)) : tone > 0.25 ? (side ? pick(q[0], C.greenL, C.green) : C.green) : (side ? pick(q[0], C.green, C.turq) : pick(q[0], C.green, C.teal)); } }); }
  for (const B of [[[-2.50, -0.12], [-2.62, 0.30], [-2.80, 0.62]], [[-2.47, -0.12], [-2.38, 0.35], [-2.42, 0.85]], [[-2.42, -0.12], [-2.12, 0.28], [-1.92, 0.70]]]) M.add([f(band(sample(B, 20), k => 0.075 - 0.04 * k))], { s: 0.034, color: (x, y, k, r) => pick(r[0], C.brownD, C.brown) });
  M.add([f(ell(cx, cy, rx * 0.94, ry * 0.94, 0, 60))], { s: 0.042, color: (x, y, k, r) => pick(r[0], C.greenD, C.greenD, C.teal, C.night) });
  const tr = sample([[-2.44, 0.05], [-2.52, -0.35], [-2.42, -0.80], [-2.50, -1.30], [-2.46, -1.62]], 40); M.add([f(band(tr, k => 0.15 + 0.10 * k * k))], { s: 0.037, stretch: 1.3, color: (x, y, k, r) => { const X = x * s, l = (X + 2.47) * 7 + (r[0] - 0.5) * 0.5; return l < -0.35 ? pick(r[1], C.ochre, C.bone) : l < 0.25 ? pick(r[1], C.brown, C.ochre) : pick(r[1], C.brownD, C.brown); } });
}
function layVines(M, s) {
  const f = flip(s), stem = (b) => M.add([f(band(b, k => 0.058 - 0.018 * k))], { s: 0.032, stretch: 1.25, color: (x, y, k, r) => pick(r[0], C.greenD, C.green, C.greenD) });
  const spiral = (x, y, r0, a0, dir, n = 1.45) => Array.from({ length: 70 }, (_, i) => { const k = i / 69, a = a0 + dir * k * n * TAU, r = r0 * (1 - 0.80 * k); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  const A = spiral(-0.98, 1.13, 0.27, -1.9, 1), B = spiral(-1.45, 1.30, 0.13, -0.4, -1, 1.1), Cc = spiral(-0.60, 0.95, 0.11, 2.6, -1, 1.1);
  const grapes = (x, y, n, col) => { for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n - j; k++, i++) { const gx = x + (k - (n - j - 1) / 2) * 0.056, gy = y - j * 0.050; M.add([f(ell(gx, gy, 0.029, 0.029, 0, 14))], { s: 0.027, color: (X, Y, q, r) => { const l = -(X * s - gx) + (Y - gy) + (r[0] - 0.5) * 0.02; return l > 0.010 ? col[2] : l > -0.008 ? col[1] : col[0]; }, rough: 0.16 }); } };
  grapes(-1.00, 1.17, 4, [C.plum, C.violet, C.rose]); grapes(-1.45, 1.32, 2, [C.vermD, C.verm, C.coral]); grapes(-0.60, 0.97, 2, [C.plum, C.violet, C.rose]);
  const lf = (x, y, a, l) => { for (const [d, k] of [[0, 1], [0.85, 0.75], [-0.85, 0.75]]) M.add([f(leafShape(x, y, a + d, l * k, l * 0.60))], { s: 0.032, color: (X, Y, q, r) => d ? pick(r[0], C.green, C.greenD, C.green) : pick(r[0], C.greenL, C.green) }); };
  for (const [i, d, l] of [[4, -1, 0.21], [17, -1, 0.22], [31, -1, 0.19]]) { const p = A[i], q = A[i + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]); lf(p[0], p[1], a + d * 1.2, l); } lf(-1.36, 1.20, -2.2, 0.13); lf(-0.52, 0.84, -0.9, 0.12); lf(-0.70, 1.06, 1.9, 0.12);
  for (const b of [A, B, Cc]) stem(b); stem(sample([A[0], [-1.20, 0.98], [-1.33, 1.10], B[0]], 20)); stem(sample([A[4], [-0.85, 0.80], [-0.72, 0.90], Cc[0]], 20));
}
function layGround(M) {
  const R = rng(19); // flowers and tufts
  const fl = []; for (let i = 0; i < 500 && fl.length < 21; i++) { const x = -IX + 0.12 + R() * (2 * IX - 0.24), y = lerp(-2.02, -1.60, R()); if (fl.every(p => Math.hypot(p[0] - x, (p[1] - y) * 1.3) > 0.34)) fl.push([x, y]); }
  fl.forEach(([x, y], i) => { const c = [[C.verm, C.coral], [C.white, C.bone], [C.lemon, C.lemonL], [C.lapisL, C.turqL], [C.rose, C.white]][i % 5], r = 0.056 + 0.018 * hash(i); M.add([ell(x, y, 0.026)], { s: 0.034, color: () => i % 5 === 2 ? C.verm : C.lemon }); const n = 5 + i % 2; for (let j = 0; j < n; j++) { const a = j / n * TAU + hash(i + 9); M.add([ell(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.62, r * 0.42, a, 16)], { s: 0.034, color: (p, q, k, h) => pick(h[0], ...c) }); } M.add([band(sample([[x, y - 0.03], [x + 0.012, y - 0.08], [x, y - 0.13]], 6), 0.026)], { s: 0.028, color: () => C.greenL }); for (const d of [-1, 1]) M.add([leafShape(x, y - 0.12, 1.57 + d * 0.95, 0.10, 0.042)], { s: 0.028, color: (p, q, k, h) => pick(h[0], C.greenL, C.green) }); });
  const top = Array.from({ length: 121 }, (_, i) => { const x = -IX + 2 * IX * i / 120; return [x, -1.50 + 0.035 * Math.sin(x * 2.3 + 1) + 0.02 * Math.sin(x * 6.1)]; });
  for (let i = 0; i < 74; i++) { const x = -IX + 0.05 + (2 * IX - 0.1) * (i + 0.5 * R()) / 74, y = -1.515 + 0.035 * Math.sin(x * 2.3 + 1); M.add([leafShape(x, y, 1.57 + (R() - 0.5) * 0.9, 0.10 + 0.09 * R(), 0.040)], { s: 0.029, color: (a, b, k, r) => pick(r[0], C.green, C.greenL, C.greenD) }); }
  M.add([[...top, [IX, -IY], [-IX, -IY]]], { s: 0.044, stretch: 1.12, field: (x, y) => -1.44 + 0.035 * Math.sin(x * 2.3 + 1) - y + 0.0, color: (x, y, k, r) => { const v = (-1.5 - y) / 0.6 + (r[0] - 0.5) * 0.4 + 0.12 * Math.sin(x * 5 + k); return k <= 1 ? pick(r[1], C.greenL, C.lemonD, C.greenL) : v < 0.35 ? pick(r[1], C.green, C.greenL, C.green) : v < 0.75 ? pick(r[1], C.green, C.greenD, C.turq) : pick(r[1], C.greenD, C.teal, C.greenD); }, rough: 0.4 });
}
function cartoon() {
  const M = new Mosaic(P.w, P.h, 190, 7);
  M.layer('head'); layHead(M, 1); layHead(M, -1);
  M.layer('base'); layBorder(M); layCanopy(M); layFountain(M); for (const s of [1, -1]) layPeacock(M, s); layGround(M); for (const s of [1, -1]) { layTree(M, s); layVines(M, s); }
  // the gold ground runs in rows round every figure
  M.add([[[-IX - 0.02, -IY], [IX + 0.02, -IY], [IX + 0.02, IY], [-IX - 0.02, IY]]], { s: 0.053, stretch: 1.06, kind: GOLD, tilt: 0.17, missing: 0.006, color: (x, y, k, r) => k === 0 ? pick(r[0], C.goldL, C.goldL, C.gold) : r[0] < 0.012 ? C.bole : r[0] < 0.09 ? C.goldD : r[0] < 0.36 ? C.goldL : r[0] < 0.42 ? C.lemonD : C.gold });
  return M;
}

const OUT = /* glsl */`precision highp float; in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D A,B,cl,cn; uniform vec2 size,px; uniform float has; ${NOISE}
void main(){ vec2 p=vUv*size; vec4 a=texture(A,vUv), b=texture(B,vUv);
  // lime mortar: sandy, cracked, dirty in the joints
  float s1=vn(p*150.),s2=vn(p*52.),s3=fbm(p*3.); float cr=smoothstep(.035,.0,abs(fbm(p*2.3+11.)-.5))*smoothstep(.45,.65,s3); vec3 m=mix(vec3(.115,.090,.068),vec3(.27,.22,.165),s2*.55+s1*.45)*(.7+.6*s3)*(1.-.6*cr);
  float occ=0.; for(int i=0;i<8;i++){ float an=float(i)*.7854; occ+=texture(A,vUv+vec2(cos(an),sin(an))*px*5.).a; } m*=1.-.055*occ; m*=1.-.35*texture(A,vUv+vec2(-3.,4.)*px).a;
  vec2 mn=vec2(vn((p+vec2(.004,0.))*150.)-vn((p-vec2(.004,0.))*150.),vn((p+vec2(0.,.004))*150.)-vn((p-vec2(0.,.004))*150.))*.55;
  vec3 c=a.rgb+m*(1.-a.a); vec2 n=(b.rg-.5*b.a)*2.+mn*(1.-b.a); float rb=b.b/max(b.a,.02), mt=step(.501,rb)*b.a, ro=(rb-.502*step(.501,rb))/.498*b.a+.95*(1.-b.a);
  // three centuries of candle smoke and dusting: the hollows stay dull
  float gr=fbm(p*1.3+4.); c*=.86+.22*gr; ro+=.10*smoothstep(.45,.75,gr);
  vec4 k=texture(cl,vUv); float sh=0.,ed=0.,cut=max(-k.b,0.); for(int i=0;i<10;i++){ float an=float(i)*.6283; vec2 d=vec2(cos(an),sin(an)); sh+=texture(cl,vUv+(d*16.+vec2(-13.,17.))*px).a; vec4 e=texture(cl,vUv+d*3.2*px); ed=max(ed,e.a); cut=max(cut,-e.b); } cut=smoothstep(.001,.006,cut); sh*=.1*has*(1.-.8*cut); ed*=has*(1.-cut); 
  c*=1.-.62*sh; c=mix(c,vec3(.045,.034,.027),clamp(ed-k.a,0.,1.)); float ka=k.a*has; if(ka>.003){ vec4 kn=texture(cn,vUv); vec3 kc=max(k.rgb,0.)/max(k.a,.02); c=mix(c,kc,ka); vec3 q=kn.a>.5?kn.rgb/kn.a*2.-1.:vec3(0.,0.,1.); n=mix(n,q.xy/max(q.z,.35)*.85,ka); ro=mix(ro,.32,ka); mt*=1.-ka; }
  o0=vec4(c,1.); o1=vec4(normalize(vec3(n,1.)).xy*.5+.5,mt,clamp(ro,.06,1.)); }`;   // normal x, y; blue = METAL (gold 1, all else 0); alpha = roughness

export async function create({ renderer, mascot }) {
  const M = cartoon(), base = M.build('base', 0.0066), head = M.build('head', 0.0055);
  const size = new THREE.Vector2(P.w, P.h), px = new THREE.Vector2(1 / W, 1 / H), rip = Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, -99, 0));
  const uni = { time: { value: 0 }, size: { value: size }, rip: { value: rip }, glint: { value: new THREE.Vector2() }, turn: { value: new THREE.Vector4() }, pivot: { value: [new THREE.Vector4(PIV.x, PIV.y0, PIV.y1, 0), new THREE.Vector4(-PIV.x, PIV.y0, PIV.y1, 0)] } };
  const scene = new THREE.Scene(), mk = (L, back, grow, order) => { const d = L.data, m = new THREE.Mesh(L.geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: TILE_VS, fragmentShader: TILE_FS, uniforms: { ...uni, t0: { value: d.t0 }, t1: { value: d.t1 }, t2: { value: d.t2 }, back: { value: back }, grow: { value: grow } }, side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, blending: THREE.NormalBlending, depthTest: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = order; scene.add(m); };
  mk(base, 0, 1, 0); mk(head, 1, 1.75, 1); mk(head, 0, 1, 2);
  const buf = new THREE.WebGLMultipleRenderTargets(W, H, 2, { depthBuffer: false }); buf.texture.forEach(t => { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; }); buf.texture[0].type = THREE.HalfFloatType;
  const cl = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), cn = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
  const out = quad(OUT, { A: { value: buf.texture[0] }, B: { value: buf.texture[1] }, cl: { value: cl.texture }, cn: { value: cn.texture }, size: { value: size }, px: { value: px }, has: { value: 0 } });
  const cam = eyeCamera(P, EYE), world = new THREE.Scene(), clawd = mascot?.create('mosaic'), nm = new THREE.MeshNormalMaterial(); if (clawd) { world.add(clawd.root); cutAtCanvas(clawd); }
  world.add(new THREE.HemisphereLight(0xffecd0, 0x6b5a48, 2.0)); const key = new THREE.DirectionalLight(0xffd9a0, 2.6); key.position.set(P.x - 4, 5, 6); key.target.position.set(P.x, -1, 0); world.add(key, key.target);
  // where and when he steps (projected from the painted ground onto the wall), and when he passes each peacock
  const at = (t) => { const w = mascot?.where(t); return w && w.place === 'mosaic' ? w : null; }, steps = [];
  for (const [a, b] of [[5.40, 6.95], [10.7, 11.35]]) { // a ring for every sole that touches down
    const was = [1, 1, 1, 1]; let last = -1;
    for (let t = a; t < b; t += 1 / 96) { const w = at(t); if (!w) continue; act(t).feet.forEach((f, i) => { const d = f.down > 0.5 ? 1 : 0; if (d && !was[i] && t - last > 0.11) { const p = f.p, k = EYE / (EYE - p.z); steps.push([(p.x - P.x) * k, p.y * k, t, 1]); last = t; } was[i] = d; }); }
  }
  const passes = (a, b, test) => { for (let t = a; t < b; t += 1 / 48) { const w = at(t); if (w && test(w.x - P.x)) return t; } return b; }, tR = passes(5.4, 6.75, x => x > 1.0), tB = passes(10.7, 11.2, x => x < 1.3), tL = passes(10.7, 11.25, x => x < -1.0), tL2 = passes(5.4, 6.7, x => x > -1.3);
  const two = (t) => Math.floor(t * 12 + 1e-4) / 12;
  return {
    size: [W, H], metalInB: true, count: base.count + head.count, steps,
    render(t, target) {
      t = ((t % DURATION) + DURATION) % DURATION; const td = two(t), r = renderer, old = r.getRenderTarget(), ac = r.autoClear, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha();
      uni.time.value = t; const live = steps.filter(s => t > s[2] && t - s[2] < 1.5).slice(-16); rip.forEach((v, i) => live[i] ? v.set(...live[i]) : v.set(0, 0, -99, 0));
      const w = at(t), ph = t / DURATION * TAU, gx = 2.5 * Math.sin(ph * 3 + 0.6), gy = 0.5 + 0.8 * Math.sin(ph * 4); const e = w ? smooth(5.4, 5.7, t) * (1 - smooth(6.4, 6.75, t)) + smooth(10.75, 10.9, t) * (1 - smooth(11.05, 11.2, t)) : 0; uni.glint.value.set(lerp(gx, w ? w.x - P.x + 0.2 : 0, e), lerp(gy, 0.75, e));
      // the right peacock watches him go; when he races back both turn after him
      const right = smooth(tR, tR + 0.34, td) * (1 - smooth(tB, tB + 0.25, td)), left = (smooth(5.42, 5.60, td) * (1 - smooth(tL2, tL2 + 0.3, td))) + smooth(tL, tL + 0.25, td) * (1 - smooth(12.3, 12.8, td)); uni.turn.value.set(Math.PI * left, Math.PI * right, 0, 0);
      const near = mascot && (mascot.near ? mascot.near(t, 'mosaic') : w); r.autoClear = true; r.setClearColor(0, 0);
      if (near) { clawd.update(t); r.setRenderTarget(cl); r.render(world, cam); world.overrideMaterial = nm; r.setRenderTarget(cn); r.render(world, cam); world.overrideMaterial = null; } out.u.has.value = near ? 1 : 0;
      r.setRenderTarget(buf); r.render(scene, CAM); r.setClearColor(col, al); r.autoClear = false; r.setRenderTarget(target); r.render(out, CAM); r.setRenderTarget(old); r.autoClear = ac;
    },
  };
}
