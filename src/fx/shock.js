// The clang. The goblet hits the parquet: a low ring of dust rolls away from it, crumbs jump as the wave passes under them, and the old frames
// let go of a century of dust and gilt. Also the shake signal of the whole film.
import * as THREE from 'three';
import { BEATS, FLOOR_Y, PAINTINGS } from '../timeline.js';
import { gobletAt } from '../museum/goblet.js';
import { H, TAU, clamp, lerp, smooth, back, lin, spin, dress, Pool, chipPool } from './kit.js';

const g0 = gobletAt(BEATS.clang), HIT = [g0.x + 0.05, g0.z + 0.15], T0 = BEATS.clang, FL = FLOOR_Y;
const HITS = [[T0, 1], [10.03, 0.42], [10.19, 0.26], [10.28, 0.15]];
/** a rattle on top of the operator's own springs: x, y in wall units at the look point, rot in radians */
export function shakeAt(t) {
  let x = 0, y = 0, rot = 0; const add = (t0, k, f = 13, d = 9) => { const a = t - t0; if (a < 0 || a > 0.9) return; const e = k * Math.exp(-a * d), on = Math.min(1, a * 60); y -= e * on * Math.cos(a * f * TAU) * 0.085; x += e * on * Math.sin(a * f * 0.77 * TAU + 1) * 0.055; rot += e * on * Math.sin(a * f * 0.61 * TAU + 0.6) * 0.010; };
  for (const [t0, k] of HITS) add(t0, k); add(3.60, 0.42, 9, 8); add(2.52, 0.16, 10, 11); add(5.55, 0.30, 12, 11); add(7.0, 0.18, 10, 11); for (const q of [10.80, 11.31, 11.89]) add(q, 0.22, 12, 12); add(13.06, 0.16, 15, 9);
  return { x, y, rot };
}
// ---- soft dust, lit by the lamps and the torch
function puffPool(max) {
  const quad = new THREE.PlaneGeometry(2, 2), m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false });
  return new Pool(quad, ['aA', 'aB'], max, dress(m, { key: 'puff', decl: 'attribute vec4 aA, aB; varying vec2 vQ; varying vec3 vW; varying vec4 vB;', // aA pos + radius, aB stretch y, alpha, seed, age
    nrm: 'vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), b = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); objectNormal = normalize(b*.55 + u*.5 + vec3(0., .5, .3));',
    pos: 'vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = aB.x > 1.5 ? vec3(0., 1., 0.) : vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vQ = position.xy; vB = aB; vW = transformed = aA.xyz + (r*position.x + u*position.y*aB.x)*aA.w;',
    fdecl: 'varying vec2 vQ; varying vec3 vW; varying vec4 vB;',
    color: `{ float r2 = dot(vQ, vQ); vec3 q = vec3(vQ*vec2(1.5, 1.5*mix(1., .45, step(1.5, vB.x))) + vB.z*7., vB.w*1.3 + vB.z); if (vB.x > 1.5) q = vec3(vQ.x*3.2 + vB.z*9., vQ.y*.55 + vB.w*2.2, vB.z*5.); float n = vn(q*1.3)*.5 + vn(q*2.9 + 3.)*.3 + vn(q*6.5)*.2; float a = smoothstep(1., .05, r2 + (n-.5)*1.1) * smoothstep(1., .75, r2); a *= smoothstep(.22, .75, n + .28*(1.-r2)); a *= smoothstep(${(FL).toFixed(2)}, ${(FL + 0.16).toFixed(2)}, vW.y) * smoothstep(.0, .2, vW.z); diffuseColor = vec4(mix(vec3(.20,.145,.095), vec3(.46,.36,.25), n), clamp(a*vB.y, 0., .8)); }` }), { cast: false, receive: true });
}
export function createShock() {
  const P = { puff: puffPool(300), chip: chipPool(420) }, group = new THREE.Group(); P.puff.mesh.renderOrder = 5; for (const k in P) group.add(P[k].mesh);
  const GILT = [0xF2C45A, 0xD9A038, 0xFFE09A].map(lin), DUST = [0xB79A72, 0x8A6A48, 0xD8C6A4, 0x5A3D26].map(lin);
  const EDGE = [[PAINTINGS.still, 0.7], [PAINTINGS.mosaic, 0.6]], ledge = (i) => { const top = H(i, 90) < 0.45, [p, f] = EDGE[H(i, 91) < 0.72 ? 0 : 1], x = p.x + (H(i, 92) - 0.5) * (p.w + 2 * f), y = top ? p.h / 2 + f * 0.6 : -p.h / 2 - f * 0.75; return [x, y, 0.38 + 0.25 * H(i, 93)]; };
  const wave = (x, z) => T0 + Math.hypot(x - HIT[0], z - HIT[1]) / 17;                                    // the blow travels through the building
  return { group, update(t) {
    group.visible = t > T0 && t < 12.4; if (!group.visible) return; for (const k in P) P[k].begin();
    HITS.forEach(([t0, k], h) => { const a = t - t0; if (a <= 0 || a > 1.9) return; const g = gobletAt(t0), cx = h ? g.x : HIT[0], cz = h ? g.z : HIT[1], n = Math.round(lerp(24, 110, k));
      for (let i = 0; i < n; i++) { const id = i + h * 100, an = (i + 0.7 * H(id)) / n * TAU, layer = i % 3, v = (layer === 0 ? 1.0 : layer === 1 ? 0.90 : 0.78) * (0.85 + 0.3 * H(id, 1)) * (0.45 + 0.55 * k), R = 0.45 + 3.6 * v * (1 - Math.exp(-3.6 * a)), sz = (0.13 + 0.20 * (1 - Math.exp(-3 * a)) * (0.8 + 0.7 * H(id, 2))) * (0.5 + 0.5 * k), al = 0.26 * smooth(0, 0.03, a) * (1 - smooth(0.30 + 0.3 * H(id, 3), 1.2 + 0.6 * H(id, 3), a)) * (0.5 + 0.5 * k);
        if (al > 0.01) P.puff.put([cx + Math.cos(an) * R, FL + sz * 0.45 + (layer === 2 ? 0.16 : 0.06) * (1 - Math.exp(-3 * a)) * (0.4 + H(id, 4)), cz + Math.sin(an) * R * 0.92, sz], [0.8, al, H(id, 5), a]); }
      // splinters and crumbs thrown up by the blow
      for (let i = 0; i < 90 * k; i++) { const id = 400 + i + h * 97, an = H(id) * TAU, v = (0.8 + 3.4 * H(id, 1) ** 1.6), vy = (1.6 + 4.6 * H(id, 2) ** 1.5) * (0.4 + 0.6 * k), G = 18, fly = 2 * vy / G, b = Math.min(a, fly), hop = a > fly ? Math.max(0, vy * 0.3 * (a - fly) - G / 2 * (a - fly) ** 2) : 0, s = (0.018 + 0.040 * H(id, 3) ** 2) * (1 - smooth(1.2, 1.8, a)); if (s > 0.002) P.chip.put([cx + Math.cos(an) * (0.2 + v * b), FL + 0.02 + vy * b - G / 2 * b * b + hop, cz + Math.sin(an) * (0.2 + v * b), s], spin(id, b * (10 + 20 * H(id, 4))), [...(i % 6 === 0 ? GILT[i % 3] : DUST[i % 4]), 0], [0.4 + H(id, 5), 0.35, 0, H(id, 6)]); } });
    for (let i = 0; i < 70; i++) { // crumbs already on the floor jump as the wave passes
      const x = HIT[0] + (H(i, 80) - 0.62) * 9, z = 0.5 + 5.2 * H(i, 81), a = t - wave(x, z), vy = 2.6 * Math.exp(-Math.hypot(x - HIT[0], z - HIT[1]) * 0.22) * (0.6 + 0.7 * H(i, 82)), G = 18; if (a <= 0 || a > 2 * vy / G) continue; P.chip.put([x + 0.2 * a, FL + 0.012 + vy * a - G / 2 * a * a, z, 0.016 + 0.024 * H(i, 83)], spin(i, a * 14), [...DUST[i % 4], 0], [0.8, 0.4, 0, H(i, 84)]); }
    for (let i = 0; i < 84; i++) { // veils of dust under the frames
      const [x, y, z] = ledge(i + 500), a = t - wave(x, z) - 0.02 - 0.35 * H(i, 85) ** 2; if (a <= 0 || a > 1.7) continue; const fall = 1.9 * a + 0.9 * a * a, st = lerp(1.6, 2.6, clamp(a / 0.5)), sz = 0.16 + 0.30 * H(i, 86) + 0.16 * a, al = 0.20 * smooth(0, 0.06, a) * (1 - smooth(0.35, 1.5, a)); P.puff.put([x + 0.12 * a, Math.max(y - fall * 0.55, FL + 0.2), z + 0.05 + 0.25 * a, sz], [st, al, H(i, 87), a]); }
    for (let i = 0; i < 120; i++) { // flakes of gilt, turning, slow
      const [x, y, z] = ledge(i), a = t - wave(x, z) - 0.03 - 0.5 * H(i, 94) ** 2; if (a <= 0) continue; const vt = 1.5 + 1.6 * H(i, 95), d = vt * (a - (1 - Math.exp(-5 * a)) / 5) + 0.02, py = y - d, land = Math.max(0, (d - (y - FL)) / vt), sw = a * (6 + 5 * H(i, 96)) + i, s = (0.030 + 0.055 * H(i, 97) ** 2) * back(a / 0.06) * (1 - smooth(0.2, 0.6, land)) * (1 - smooth(12.0, 12.3, t)); if (s < 0.002) continue;
      const q = Math.min(a, a - land); P.chip.put([x + 0.12 * Math.sin(sw) * smooth(0, 0.3, q), Math.max(py, FL + 0.012), z + 0.1 + 0.35 * q + 0.08 * Math.cos(sw * 0.8), s], land > 0 ? [0, 0, 0, 1] : spin(i, q * (7 + 9 * H(i, 98))), [...GILT[i % 3], 1], [0.55 + 0.8 * H(i, 99), 0.10, 0, H(i, 89)]); }
    for (const k in P) P[k].done();
  } };
}
