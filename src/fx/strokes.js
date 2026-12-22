// Wet paint in the air: the strands and torn petals of the first nub, the strokes that wrap him, the comet tail of the race.
import * as THREE from 'three';
import { BEATS, EYE, PAINTINGS } from '../timeline.js';
import { act, rootAt } from '../mascot/acting.js';
import { H, TAU, clamp, lerp, smooth, mix3, add3, norm3, twos, back, snap, lin, spin, oilPool, inkPool, foamPool, chipPool, leafPool, tileTint, LEAVES } from './kit.js';

const C = { terra: 0xD97757, body: 0xD8683F, verm: 0xE0502E, ochre: 0xE8A24A, rose: 0xE58A7E, umber: 0x8A3E28, deep: 0x6E2A20, cream: 0xF7C89A, madder: 0xB23A34, green: 0x35503A, dark: 0x4A2A1C, gold: 0xD9A038 }; for (const k in C) C[k] = lin(C[k]);
const SKIN = [[C.body, C.verm], [C.terra, C.cream], [C.verm, C.ochre], [C.rose, C.body], [C.umber, C.verm], [C.ochre, C.cream], [C.body, C.umber]], MASTER = [...SKIN, [C.madder, C.umber], [C.ochre, C.umber], [C.gold, C.cream]], CLOTH = [[C.green, C.ochre], [C.dark, C.umber], [C.madder, C.verm], [C.umber, C.ochre]];
const RACE = [[C.body, C.verm], [C.terra, C.rose], [C.verm, C.madder], [C.rose, C.body], [C.umber, C.verm]];
const spring = (t, t0, f, d) => t < t0 ? 0 : Math.exp(-(t - t0) * d) * Math.cos((t - t0) * f * TAU);
/** a stroke along any path f(u) -> [x, y, z], between ua and ub */
function along(pool, f, ua, ub, w, h, n, tw, c, c2, seed, kind = 0) {
  const e = 0.004, a = f(ua), b = f(ub), k = (ub - ua) / 3 / (2 * e), ta = add3(f(ua + e), f(ua - e), -1), tb = add3(f(ub + e), f(ub - e), -1); pool.put([...a, w], [...add3(a, ta, k), h], [...add3(b, tb, -k), 0], [...b, 1], [...n, tw], [...c, seed], [...c2, kind]);
}
// ---- 1.33 - 2.8: he comes out. The skin of the canvas swells, splits into petals, ropes of paint hold him and let go one by one
export const NUB = { t0: 1.335, tip: (t) => { const p = act(t).armL.tip; return [p.x, p.y, p.z]; }, c: [-13.235, -0.80] };
export function bulgeAt(t) {
  if (t < 1.18 || t > 3.0) return null; const T = NUB.tip(t), on = smooth(1.18, 1.36, t);
  if (t < 2.24) { const push = 0.055 * on ** 2 + 0.012 * spring(t, 1.44, 5, 7) * smooth(1.44, 1.46, t); return { painting: 'home', x: lerp(NUB.c[0], T[0], 0.7), y: lerp(NUB.c[1], T[1], 0.7), amount: push * (1 - 0.6 * smooth(2.1, 2.24, t)), sigma: 0.80 }; } // the skin in skin.js does the rest
  const r = rootAt(t), k = smooth(2.2, 2.34, t) * (1 - smooth(2.42, 2.58, t)); return { painting: 'home', x: r[0] - 0.1, y: r[1] + 0.85, amount: 0.022 * (1 - smooth(2.24, 2.3, t)) + 0.20 * k + 0.07 * spring(t, 2.55, 4.5, 6) * smooth(2.5, 2.56, t), sigma: 0.75 };
}
const skinZ = (x, y, t) => { const b = bulgeAt(t); if (!b) return 0; const d = ((x - b.x) ** 2 + (y - b.y) ** 2) / (b.sigma * b.sigma); return b.amount * Math.exp(-d); };
const GUM = [[C.body, C.verm], [C.terra, C.body], [C.body, C.rose], [C.terra, C.verm]];
function rope(oil, A, B, t, tb, w, i, rise = 0.20) { // A on the canvas, B inside him, torn at tb: a cone pulled straight out of the canvas, a hair in the middle. A torn half springs back into its root with a bead on it.
  const c = GUM[i % 4], sd = i * 1.7, L = Math.hypot(...add3(B, A, -1)), up = [0, 1, 0.3]; A = [A[0], A[1], A[2] - 0.10]; w *= 1.35;
  if (t < tb) { const near = smooth(tb - 0.16, tb, t), sag = 0.16 * L + 0.02 * Math.sin(t * 31 + i * 2) * near, m1 = mix3(A, B, 0.33), m2 = mix3(A, B, 0.70); m1[2] = A[2] + 0.10 + 0.12 * rise; m1[1] -= sag * 0.8; m2[1] -= sag; const g = w * clamp(0.55 / Math.max(L, 0.05), 0.7, 1.2); oil.put([...A, g], [...m1, g], [...m2, 0], [...B, 1], [...up, 0], [...c[0], sd], [...c[1], clamp(0.93 + 0.055 * near - 0.25 * (L < 0.3 ? 1 : 0), 0, 0.985)]); return; }
  const a = t - tb, life = 0.30; if (a > life) return; for (const [root, far, s] of [[A, B, 0.45], [B, A, 0.45]]) { const k = Math.exp(-a * 15) * (1 + 0.2 * Math.sin(a * 60)), l = 0.10 * (1 - smooth(0.12, life, a)) + L * s * k, away = norm3(add3(far, root, -1)), d = root === A ? norm3([away[0] * k, away[1] * k, Math.max(away[2], 0.2) * k + 1 - Math.min(k, 1)]) : away, end = add3(root, d, l); end[1] -= 0.12 * smooth(0.03, 0.2, a) * (1 - smooth(0.2, life, a)); const wig = 0.04 * Math.exp(-a * 9) * Math.sin(a * 75 + i), q = w * 0.42 * (1 - smooth(0.12, life, a)); if (q < 0.002) continue;
    oil.put([...root, q], [...add3(mix3(root, end, 0.35), [wig, 0.01, 0]), q], [...add3(mix3(root, end, 0.7), [-wig, 0, wig]), 0], [...end, 1], [...up, 0], [...c[0], sd], [...c[1], 2]); }
}
function comesOut(oil, t) {
  if (t > 2.26 && t < 3.15) { const M = act(t).M, v = new THREE.Vector3(); // the whole of him pulls free
    [-0.42, 0.02, 0.45, 3.55, 3.12, 2.72, -1.15, -1.95, 0.95, 2.25].forEach((a, i) => { const ex = 0.45 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.5, ey = 0.52 + 0.31 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.5, born = 2.40 + 0.04 * H(i, 21), tb = 2.54 + 0.30 * ((i * 7) % 10) / 10; if (t < born) return; v.set(ex, ey, 0.02).applyMatrix4(M); const B = v.toArray(), A = [-12.46 + ex * (2.75 + 0.7 * H(i, 23)), -1.75 + (ey - 0.52) * (2.8 + 0.8 * H(i, 24)) + 0.62, 0.0]; if (B[2] < 0.03) B[2] = 0.03; rope(oil, A, B, t, tb, 0.085 + 0.04 * H(i, 22), i + 30, 0.14); }); }
}
// ---- strokes that spiral onto him: a wreath of loaded brush marks, seen face on, that tightens until every mark lies on his outline. The face stays open.
const V3 = new THREE.Vector3();
function wreath(oil, t, o) {
  if (t < o.t0 || t > o.t1 + 0.10) return; const M = o.at ? null : act(t).M;
  for (let i = 0; i < o.n; i++) {
    const id = i + o.seed, st = lerp(o.t0, o.t1 - o.dur, ((i * 7 % o.n) + H(id)) / o.n), k = (t - st) / o.dur; if (k <= 0 || k >= 1.3) continue;
    const arm = i % o.arms, th0 = arm / o.arms * TAU + (H(id, 1) - 0.5) * 0.9 + (st - o.t0) * o.dir * 9, turn = o.dir * (2.1 + 0.8 * H(id, 2)), r0 = o.r0 * (0.75 + 0.5 * H(id, 5)), lay = H(id, 3), r1 = 0.80 + 0.26 * H(id, 4);
    const f = (u) => { const a = th0 + turn * u, e = u * u * (3 - 2 * u) * 0.35 + 0.65 * (1 - (1 - u) ** 2.2), q = Math.max(Math.abs(Math.cos(a)) / 0.56, Math.abs(Math.sin(a)) / 0.43), rim = Math.min(1.25 / Math.max(Math.abs(Math.cos(a)) / 0.56 + Math.abs(Math.sin(a)) / 0.43, 1e-3), 1 / q) * r1, R = lerp(r0, rim, e), x = Math.cos(a) * R, y = Math.sin(a) * R * lerp(0.9, 1, e); if (M) { V3.set(x, 0.52 + y, lerp(0.42 * (lay - 0.3), 0.16 + 0.1 * lay, e)).applyMatrix4(M); return [V3.x, V3.y, V3.z]; } return [o.at[0] + x * o.s, o.at[1] + y * o.s, lerp(0.75 + 0.5 * lay, -0.03, e ** 1.5)]; };
    const kk = 1 - (1 - clamp(k)) ** 1.6, ub = clamp(0.30 + 0.74 * kk), len = (0.26 + 0.12 * H(id, 9)) * smooth(0, 0.22, k), ua = Math.max(0, ub - len) + 0.8 * len * smooth(1.02, 1.3, k), big = H(id, 6) ** 1.6, w = (0.050 + 0.085 * big) * smooth(0, 0.2, k) * (1 - 0.6 * smooth(1.02, 1.3, k)); if (ub - ua < 0.02) continue;
    const c = o.pal[id % o.pal.length]; along(oil, f, ua, ub, w, 0.016 + 0.018 * big, norm3([0.5 * (H(id, 7) - 0.5), 0.35, 1]), 0.7 * (H(id, 8) - 0.5), c[0], c[1], id * 2.3);
  }
}
// ---- 10.45 - 11.95: the comet tail. Every piece is born somewhere on his way (tau) and drifts off in a slow corkscrew behind him
const wayCache = new Map(); function way(tau) { let w = wayCache.get(tau); if (w) return w; const at = (q) => { const r = rootAt(q), z = r[2]; let p = [r[0], r[1] + 0.95, z]; const P = Object.values(PAINTINGS).find(q => Math.abs(q.x - r[0]) < q.w / 2 + 0.4); if (z < 0.25 && P) { const e = EYE / (EYE - Math.min(z, 0)); p = [P.x + (p[0] - P.x) * e, p[1] * e, 0.25]; } return p; }; const p = at(tau), a = at(tau - 0.02), b = at(tau + 0.02); w = { p, v: [(b[0] - a[0]) / 0.04, (b[1] - a[1]) / 0.04, clamp((b[2] - a[2]) / 0.04, -6, 6)] }; wayCache.set(tau, w); return w; }
const MED = (tau) => tau < 10.76 ? 'oil' : tau < 11.22 ? 'tile' : tau < 11.69 ? 'ink' : 'oil';
function place(tau, age, ph, R, o = {}) { const w = way(tau), g = o.g ?? 7, dr = (1 - Math.exp(-4.5 * age)) / 4.5, a = ph + age * (o.swirl ?? 5), r = R * (0.55 + 0.9 * (1 - Math.exp(-5 * age))); return [w.p[0] + w.v[0] * (o.follow ?? 0.32) * dr, Math.max(w.p[1] + w.v[1] * 0.2 * dr + r * Math.sin(a) - g * age * age / 2, -5.45), Math.max(0.10, w.p[2] + 0.1 + w.v[2] * 0.15 * dr + r * 0.75 * Math.cos(a) - 0.1)]; }
function tail(P, t) {
  if (t < 10.46 || t > 13.0) return; const hx = rootAt(t)[0] + 1.12, gone = 1 - smooth(11.98, 12.12, t), clear = (x) => smooth(hx - 0.15, hx + 0.25, x) * gone, cut = (f, hd) => { for (let j = 0; j < 8 && hd > 0; j++) { if (f(hd)[0] > hx + 0.05) return hd; hd -= 0.13; } return 0; };
  const T0 = 10.49, T1 = 11.90, d = Math.round(twos(t) * 12);
  for (let i = 0; i < 210; i++) { // long dabs and printed ribbons
    const tau = lerp(T0, T1, (i + H(i, 30)) / 210), age = t - tau, life = 0.30 + 0.20 * H(i, 31); if (age <= 0 || age > life) continue; const med = MED(tau); if (med === 'tile' && i % 4) continue; const big = H(i, 32) ** 2, sp = Math.hypot(...way(tau).v), span = clamp(0.9 + 1.4 * big, 0, 3) / Math.max(sp, 9), ph = (i % 3) / 3 * TAU + tau * 14 + (H(i, 33) - 0.5) * 0.9, R = 0.45 + 0.5 * H(i, 34);
    const f = (u) => { const q = tau - span * (1 - u) * 1.0; return place(Math.round(q * 2000) / 2000, Math.max(0, t - q) , ph + (q - tau) * 14, R); }, grow = smooth(0, 0.05, age), die = smooth(life * 0.55, life, age), w = (0.05 + 0.10 * big + 0.04 * H(i, 35)) * grow * (1 - 0.75 * die) * gone; if (w < 0.003) continue; const n = norm3([0, Math.sin(ph + age * 5) * 0.6, 1]);
    if (med === 'ink') { const HD = cut(f, clamp((t - 0.055 - tau + span) / span)); if (HD > 0.12 + 0.6 * die) along(P.ink, f, 0.05 + 0.55 * die, HD, w * 2.0, 0.014, n, 1.2 * (H(i, 36) - 0.5), [0, 0, 0], [0, 0, 0], i * 1.3); } else { const HD = cut(f, clamp((t - 0.050 - tau + span) / span)); if (HD < 0.12 + 0.6 * die) continue; const c = tau <= 11.6 && i % 5 === 0 ? CLOTH[i % 4] : RACE[i % 5]; along(P.oil, f, 0.05 + 0.6 * die, HD, w, 0.020 + 0.02 * big, n, 1.6 * (H(i, 36) - 0.5), c[0], c[1], i * 1.3); } }
  for (let i = 0; i < 330; i++) { // stones: three beaded rows that come apart
    const tau = lerp(10.735, 11.30, (i + 0.5 * H(i, 40)) / 330), age = t - tau, life = 0.34 + 0.34 * H(i, 41); if (age <= 0 || age > life) continue; const row = i % 3, loose = i % 5 === 0, ph = row / 3 * TAU + tau * 14 + (loose ? H(i, 42) * 6 : 0), p = place(tau, age, ph, loose ? 0.3 + 0.8 * H(i, 43) : 0.62, { g: 9 }), c = tileTint(i, 0.34, 0.10), s = (0.085 + 0.045 * H(i, 44)) * back(age / 0.05) * (1 - smooth(life - 0.10, life, age)) * clear(p[0]); if (s < 0.002) continue; P.chip.put([...p, s], spin(i, 2 + age * (loose ? 22 : 9)), c, [1, 0.42, 0.4 * Math.exp(-age * 14), H(i, 45)]); }
  for (let i = 0; i < 330; i++) { // spray
    const tau = lerp(11.20, 11.74, (i + H(i, 50)) / 330), age = t - tau, life = 0.32 + 0.30 * H(i, 51); if (age <= 0 || age > life) continue; const head = i % 3 === 0, ph = H(i, 52) * TAU, p = place(tau, age, ph, 0.35 + 0.8 * H(i, 53), { g: 14, follow: 0.4 }), k = back(age / 0.06) * (1 - smooth(life - 0.12, life, age)) * clear(p[0]), v = way(tau).v; P.foam.put([...p, (head ? 0.60 + 0.65 * H(i, 54) : 0.06 + 0.16 * H(i, 54) ** 3) * k], [head ? Math.atan2(v[1] * 0.4, -v[0]) - Math.PI / 2 + (H(i, 55) - 0.5) * 1.4 + 0.1 * Math.sin(d * 2 + i) : H(i, 55) * 6, (H(i, 56) - 0.5) * 0.7, (H(i, 57) - 0.5) * 0.7, head ? i % 14 : i % 3 === 0 ? 21 : 18 + i % 3], [head ? 1.1 : 1, 0.3, i % 6 === 1 ? 0.6 : 0, 0]); }
  for (let i = 0; i < 60; i++) { // orange leaves, torn off the fruit he holds: they brake at once and rock down slowly
    const tau = i < 10 ? 10.50 + 0.022 * i : lerp(10.7, 11.9, (i - 10 + H(i, 70)) / 50), age = t - tau; if (age <= 0 || age > 2.0) continue; const w = way(tau), dr = (1 - Math.exp(-4 * age)) / 4, sw = age * 5 + i, y = w.p[1] + 0.55 + w.v[1] * 0.1 * dr + 1.0 * dr - 1.55 * Math.max(0, age - 0.12) ** 1.15, out = smooth(-5.1, -5.45, y); if (out >= 1) continue; const q = [w.p[0] + 0.7 + w.v[0] * 0.38 * dr + 0.28 * Math.sin(sw) * smooth(0.1, 0.5, age), y + 0.10 * Math.cos(sw * 2), Math.max(0.5, w.p[2] + 0.5 + 1.2 * (H(i, 71) - 0.2) * dr * 3 + 0.15 * Math.cos(sw))], c = LEAVES[i % 4]; P.leaf.put([...q, (0.34 + 0.26 * H(i, 72)) * back(age / 0.08) * (1 - out) * smooth(hx - 0.1, hx + 0.3, q[0])], spin(i, age * (7 * Math.exp(-age * 2) + 2.2)), [...c, H(i, 73)], [1, 0.3, 0, 0]); }
}
export function createStrokes() {
  const P = { oil: oilPool(260), ink: inkPool(80), foam: foamPool(340), chip: chipPool(340), leaf: leafPool(64) }, group = new THREE.Group(); for (const k in P) group.add(P[k].mesh);
  const HANG = BEATS.turnsOil + 0.05;
  return { group, update(t) {
    group.visible = (t > 1.3 && t < 3.2) || (t > 6.7 && t < 7.2) || (t > 10.4 && t < 13.7); if (!group.visible) return; for (const k in P) P[k].begin();
    if (t < 3.2) comesOut(P.oil, t);
    wreath(P.oil, t, { t0: 6.76, t1: 7.01, dur: 0.17, n: 78, arms: 5, seed: 300, r0: 1.05, pal: MASTER, dir: -1 });
    wreath(P.oil, t, { t0: HANG - 0.05, t1: 13.475, dur: 0.17, n: 96, arms: 5, seed: 500, r0: 1.45, pal: SKIN, dir: 1, at: [-13.2, -0.66], s: 1.78 });
    tail(P, t); for (const k in P) P[k].done();
  } };
}
