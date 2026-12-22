// Clawd's surface as numbers, for whatever flies around him. Deterministic, wall space, valid for every t, no scene needed.
//   const s = createBodySampler({ count: 2000, seed: 1 });
//     s.color (linear rgb of the paint), s.order (0 feet .. 1 top, the order tiles land in), s.part (index into PARTS)
//     s.at(t) -> { position, normal }  Float32Array(3 * count), reused: copy it if you keep it
//   const k = createTileSampler();   // the very tiles of the 'mosaic' look
//     k.count, k.color, k.gold (0 | 1), k.order, k.at(t) -> matrices Float32Array(16 * count): unit tile (tileGeometry() in build.js) -> wall space
//     k.on(i, w), k.off(i, w): seconds when tile i clicks on / lets go in window w of TILE_WINDOWS. He shows tile i only between them,
//     so a flying tile should reach k.at(on)[i] at k.on(i, w), and a falling one should start from k.at(off)[i] at k.off(i, w).
//   posePoint(st, part, p, n) moves any resting point (part space) onto the body posed by st = act(t).
import { Vector3, Matrix4, Matrix3 } from 'three';
import { act, legMatrix, tileOn, tileOff, tileOrder, TILE_WINDOWS } from './acting.js';
import { FORMS, normalAt, project } from './build.js';
import { PARTS, tilesOf, tileOrders, tintPaint } from './looks.js';
import { rng, clamp } from '../timeline.js';
export { PARTS, TILE_WINDOWS };

const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
// the same skin as DEFORM in glsl.js
function deform(p, st) {
  const f = ss(0.12, 0.24, p.z), w = (s) => { const x = (p.x - s * 0.222) / 0.142, y = (p.y + 0.12) / 0.122, r = x * x + y * y; return r < 1 ? (1 - r) ** 0.74 * (1 - ss(0.5, 1, r)) : 0; }, c = (w(-1) * st.cheeks[0] + w(1) * st.cheeks[1]) * f;
  p.z += c * 0.088; p.y -= c * 0.006; const e = (p.y + 0.215) / 0.085, b = Math.exp(-e * e) * (1 - ss(0.24, 0.37, Math.abs(p.x))) * f * st.belly, q = p.x * 21 - st.t * 25; p.z += b * (0.020 + 0.046 * Math.sin(q)); p.y += b * 0.012 * Math.cos(q); return p;
}
const lift = new Matrix4().makeTranslation(0, 0.52, 0);
/** One pose, ready to move points: everything the seven parts need. */
export function poseOf(t) {
  const st = act(t), inv = st.M.clone().invert(), body = st.M.clone().multiply(lift), mats = [body, null, null], arms = [null];
  [st.armL, st.armR].forEach((q, i) => { const s = i ? 1 : -1, o = V(s * 0.46, 0.5, 0); mats[i + 1] = st.M.clone().multiply(new Matrix4().makeTranslation(o.x, o.y, o.z)); arms[i + 1] = { s, B: q.elbow.clone().applyMatrix4(inv).sub(o), C: q.tip.clone().applyMatrix4(inv).sub(o) }; });
  for (let i = 0; i < 4; i++) mats.push(legMatrix(st, i)); return { t, st, mats, arms, nm: mats.map(m => new Matrix3().getNormalMatrix(m)) };
}
const X = V(), Y = V(), Z = V(), C0 = V(), T = V(); let aR = 1, aSt = 1;
function armFrame(A, px) {
  const L = Math.max(0.5 * (A.B.length() + T.subVectors(A.C, A.B).length() + A.C.length()), 0.08), x = A.s * px + 0.1, s = x < 0.13 ? x / 0.13 * (L - 0.07) : L - (0.2 - x), u = s / L, q = Math.min(u, 1); aSt = x < 0.13 ? (L - 0.07) / 0.13 : 1;
  C0.copy(A.B).multiplyScalar(2 * q * (1 - q)).addScaledVector(A.C, q * q); T.copy(A.B).multiplyScalar(2 * (1 - q) - 2 * q).addScaledVector(A.C, 2 * q).normalize(); C0.addScaledVector(T, (u - q) * L);
  X.copy(T).multiplyScalar(A.s); Y.set(0, 1, 0).addScaledVector(T, -T.y).normalize(); Z.crossVectors(X, Y); aR = 1 + (clamp(L / 0.2, 0.6, 2.6) ** -0.24 - 1) * ss(0, 0.35, u);
}
const bendDir = (d) => { const { x, y, z } = d; return d.set(0, 0, 0).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z); };
/** p (and n) in part space are changed in place to wall space */
export function posePoint(P, part, p, n) {
  const A = P.arms[part]; if (part === 0) deform(p, P.st);
  else if (A) { armFrame(A, p.x); const y = p.y * aR, z = p.z * aR; p.copy(C0).addScaledVector(Y, y).addScaledVector(Z, z); if (n) bendDir(n); }
  p.applyMatrix4(P.mats[part]); if (n) n.applyMatrix3(P.nm[part]).normalize(); return p;
}

export function createBodySampler({ count = 2000, seed = 1 } = {}) {
  const R = rng(seed), part = new Uint8Array(count), rest = [], order = new Float32Array(count), color = new Float32Array(count * 3), position = new Float32Array(count * 3), normal = new Float32Array(count * 3), share = [3.0, 0.14, 0.14, 0.13, 0.13, 0.13, 0.13], sum = share.reduce((a, b) => a + b);
  const tint = tintPaint(0);
  for (let i = 0; i < count; i++) {
    let q = R() * sum, k = 0; while (k < 6 && q > share[k]) q -= share[k++]; const F = FORMS[PARTS[k][1]], [a, b, c] = F.size, u = R() * 2 - 1, v = R() * 2 - 1, f = R() * (a * b + a * c + b * c), s = R() < 0.5 ? -1 : 1;
    const p = project(F, f < a * b ? V(u * a, v * b, s * c) : f < a * b + a * c ? V(u * a, s * b, v * c) : V(s * a, u * b, v * c)), n = normalAt(F, p), at = PARTS[k][2], g = tint(p, n, R, { h: 0 })[0];
    part[i] = k; rest.push([p, n]); order[i] = tileOrder(p.x + at[0], p.y + at[1], p.z + at[2], R()); color.set([g.r, g.g, g.b], i * 3);
  }
  const p = V(), n = V(), out = { position, normal };
  return { count, part, order, color, at(t) { const P = poseOf(t); for (let i = 0; i < count; i++) { posePoint(P, part[i], p.copy(rest[i][0]), n.copy(rest[i][1])); p.toArray(position, i * 3); n.toArray(normal, i * 3); } return out; } };
}

export function createTileSampler() {
  const sets = PARTS.map(p => tilesOf(p[1])), count = sets.reduce((a, s) => a + s.n, 0), color = new Float32Array(count * 3), gold = new Uint8Array(count), order = new Float32Array(count), part = new Uint8Array(count), out = new Float32Array(count * 16), starts = []; let o = 0;
  sets.forEach((s, k) => { starts.push(o); color.set(s.c.array, o * 3); order.set(tileOrders(PARTS[k]), o); for (let i = 0; i < s.n; i++) { gold[o + i] = s.g.attributes.aRnd.getW(i); part[o + i] = k; } o += s.n; });
  const m = new Matrix4(), c = V(), a = [V(), V(), V()];
  return { count, color, gold, order, part, on: (i, w = 0) => tileOn(order[i], TILE_WINDOWS[w]), off: (i, w = 0) => tileOff(order[i], TILE_WINDOWS[w]),
    at(t) {
      const P = poseOf(t); sets.forEach((s, k) => { const A = P.arms[k]; for (let i = 0; i < s.n; i++) {
        m.fromArray(s.m.array, i * 16); m.extractBasis(...a); c.setFromMatrixPosition(m); if (k === 0) deform(c, P.st); else if (A) { armFrame(A, c.x); const y = c.y * aR, z = c.z * aR; a.forEach(bendDir); a[2].multiplyScalar(Math.max(aSt / 3, 1) * (s.g.attributes.aEx.getX(i) ? clamp((aSt - 1) * 0.6, 1e-4, 1) : 1)); c.copy(C0).addScaledVector(Y, y).addScaledVector(Z, z); }
        m.makeBasis(...a).setPosition(c).premultiply(P.mats[k]).toArray(out, (starts[k] + i) * 16); } }); return out;
    } };
}
