// Clawd's whole performance as a pure function of film time. No three.js scene here, only numbers, so anybody can ask cheaply:
//   act(t)      -> { root, turn, lean, tilt, squash, feet[4], armL, armR, face, cheeks, belly, board, orange }   (wall space, timeline.js)
//   orangeAt(t) -> { x, y, z, r, rx, ry, rz, scale, bite, visible, inPile, held }
//   boardAt(t)  -> { x, y, z, angle, bank }  the driftwood plank he surfs on (always in the wave, also when he is away)
//   FOOTPRINTS  -> wet paint events: { t, kind: 'foot' | 'hand' | 'drip', foot, x, y, z, rot, r, on }
import { Vector3, Matrix4, Euler, Matrix3 } from 'three';
import { DURATION, EYE, FLOOR_Y, CLAWD_SCALE, PAINTINGS as P, clamp, lerp, smooth, loopT, hash } from '../timeline.js';

const D2R = Math.PI / 180, S = CLAWD_SCALE;
export const ORANGE_R = 0.36, ORANGE_HOME = { x: 12.55, y: -0.75, z: -2.05 };
export const ORANGE_PICK = 8.1;                                                  // from here on the picked orange belongs to Clawd
export const CONTACTS = {  // where his feet really rest: ground height and depth of every place
  home: { x: P.home.x, y: -1.75, z: -1.2, walkX: [-13.2, -12.62], walkZ: [-1.2, -0.95] }, homeSill: { x: -12.4, y: -2.4, z: 0.14 },
  waveSill: { x: -8.3, y: -2.5, z: 0.14 }, mosaic: { y: -1.9, z: -1.28, x0: 1.6, x1: 6.25 }, still: { y: -1.9, z: -1.5, x0: 10.25, x1: 11.05 } };

// ---------- curves ----------
// Monotone cubic through keys [t, v]: smooth velocity, never overshoots, equal neighbours = a real hold. Flat at both ends (so the loop closes).
const curves = new Map();
function K(t, keys) {
  let c = curves.get(keys);
  if (!c) {
    const n = keys.length, m = new Array(n).fill(0), s = [];
    for (let i = 0; i < n - 1; i++) s[i] = (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
    for (let i = 1; i < n - 1; i++) if (s[i - 1] * s[i] > 0) { const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m[i] = (w1 + w2) / (w1 / s[i - 1] + w2 / s[i]); }
    curves.set(keys, c = m);
  }
  const n = keys.length; if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (t >= keys[i + 1][0]) i++;
  const [a, va] = keys[i], [b, vb] = keys[i + 1], h = b - a, u = (t - a) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * va + (u3 - 2 * u2 + u) * h * c[i] + (-2 * u3 + 3 * u2) * vb + (u3 - u2) * h * c[i + 1];
}
// damped spring kick that starts at t0 with zero value: follow-through after an impact
const kick = (t, t0, amp, freq = 5, damp = 7) => t <= t0 ? 0 : amp * Math.exp(-damp * (t - t0)) * Math.sin(2 * Math.PI * freq * (t - t0));
const bell = (t, a, b) => { const k = clamp((t - a) / (b - a)); return Math.sin(Math.PI * k) ** 2; };
const cyc = (t, n, ph = 0) => Math.sin(2 * Math.PI * (n * t / DURATION + ph));   // whole number of cycles per film

// ---------- the plank and the wave ride ----------
// His line across the print: the same curve the wave is carved along (surfY in src/paintings/wave.js, local units on the canvas plane).
const SURF = [[-5, 0.5], [-4, 0.12], [-3, -0.55], [-2, -1.18], [-1, -1.52], [0, -1.62], [1, -1.52], [2, -1.38], [3, -1.24], [4, -1.12], [5, -1.0]];
const BX = [[0, -2.55], [3.8, -2.55], [4.02, -2.2], [4.3, -1.15], [4.65, 0.45], [4.95, 1.8], [5.19, 2.72], [5.45, 2.95], [10.8, 2.8], [11.33, 2.66], [11.42, 1.5], [11.56, -1.1], [11.67, -2.55], [12.0, -2.75], [13.4, -2.55], [18, -2.55]];
const BANK = [[0, 0], [3.8, 0], [4.1, -10], [4.5, 12], [4.8, 20], [5.0, -10], [5.19, 4], [5.6, 0], [11.3, 0], [11.42, -16], [11.6, 12], [11.9, 0], [18, 0]];
const SURF_Z = -1.12;
export function boardAt(t) {
  t = loopT(t);
  const ride = Math.max(smooth(3.8, 4.1, t) * (1 - smooth(5.2, 5.6, t)), smooth(11.3, 11.4, t) * (1 - smooth(11.7, 12.2, t)));
  const x = K(t, BX), pz = (EYE - SURF_Z) / EYE, sx = x / pz, slope = (K(sx + 0.25, SURF) - K(sx - 0.25, SURF)) / 0.5;
  const y = K(sx, SURF) * pz + 0.04 + 0.035 * (1 - ride) * cyc(t, 14, 0.1) + 0.03 * ride * Math.sin(t * 17) + kick(t, 3.82, -0.17, 3.2, 6) + kick(t, 11.32, -0.14, 3.4, 7);
  return { x: P.wave.x + x, y: P.wave.y + y, z: SURF_Z, angle: Math.atan(slope) * 0.92 + 0.04 * (1 - ride) * cyc(t, 11, 0.3) + kick(t, 3.82, 0.14, 2.6, 6), bank: K(t, BANK), ride };
}
const boardM = (t, m = new Matrix4()) => { const b = boardAt(t); return m.makeRotationFromEuler(new Euler(b.bank * D2R * 0.6, 0, b.angle, 'ZXY')).setPosition(b.x, b.y, b.z); };
const onBoard = (t) => { const b = boardAt(t); return [b.x, b.y, b.z]; };

// ---------- the path: ground pieces and hops. [t0, t1, kind, ...] ----------
const T = (kx, ky, kz) => (t) => [typeof kx === 'number' ? kx : K(t, kx), typeof ky === 'number' ? ky : K(t, ky), typeof kz === 'number' ? kz : K(t, kz)];
const H = CONTACTS.home, HS = CONTACTS.homeSill, WS = CONTACTS.waveSill;
const groundHome = T([[1.0, -13.2], [1.34, -12.62], [2.22, -12.62], [2.52, HS.x], [3.0, HS.x]], [[2.22, H.y], [2.36, H.y + 0.12], [2.56, HS.y], [3.0, HS.y]], [[1.0, -1.2], [1.34, -0.95], [2.24, -0.95], [2.38, -0.45], [2.58, HS.z], [3.0, HS.z]]);
const groundWaveSill = T(WS.x, WS.y, WS.z);
const M0 = CONTACTS.mosaic, L0 = CONTACTS.still;
const groundMosaic = T([[5.52, M0.x0], [5.66, 1.72], [6.56, 6.1], [6.7, M0.x1]], M0.y, [[5.52, -0.85], [5.9, M0.z], [6.4, M0.z], [6.7, -0.85]]);
const groundStill = T([[6.99, L0.x0], [7.42, L0.x0], [7.8, L0.x1], [8.49, L0.x1], [8.86, 10.45], [10.4, 10.45], [10.57, 10.42]], L0.y, [[6.99, -1.3], [7.42, -1.5], [10.4, -1.5], [10.57, -1.25]]);
const groundMosaicBack = T([[10.83, M0.x1], [11.17, 1.85]], M0.y, [[10.83, -0.85], [11.0, M0.z], [11.17, -0.85]]);
const groundHomeBack = T([[11.89, -12.35], [12.1, -13.2], [18, -13.2]], H.y, [[11.89, -0.85], [12.1, -1.2], [18, -1.2]]);
const PATH = [
  { t0: 0, t1: 3.02, at: groundHome },
  { t0: 3.02, t1: 3.5, hop: 1.15, out: 1.5 },          // home sill -> wave sill, over both mouldings
  { t0: 3.5, t1: 3.58, at: groundWaveSill },
  { t0: 3.58, t1: 3.82, hop: 0.75, out: 0 },           // sill -> plank, into the print
  { t0: 3.82, t1: 5.19, at: onBoard, board: true },
  { t0: 5.19, t1: 5.52, hop: 1.05, out: 2.65 },        // thrown off the crest, over two mouldings, into the mosaic
  { t0: 5.52, t1: 6.7, at: groundMosaic },
  { t0: 6.7, t1: 6.99, hop: 1.0, out: 2.85 },
  { t0: 6.99, t1: 10.57, at: groundStill },
  { t0: 10.57, t1: 10.83, hop: 1.25, out: 2.9 },
  { t0: 10.83, t1: 11.17, at: groundMosaicBack },
  { t0: 11.17, t1: 11.32, hop: 0.8, out: 2.75 },
  { t0: 11.32, t1: 11.67, at: onBoard, board: true },
  { t0: 11.67, t1: 11.89, hop: 0.9, out: 2.6 },
  { t0: 11.89, t1: 18.01, at: groundHomeBack },
];
PATH.forEach((p, i) => { if (p.hop) { p.a = PATH[i - 1].at(p.t0); p.b = PATH[i + 1].at(p.t1); } });
const pieceAt = (t) => PATH.find(p => t >= p.t0 && t < p.t1) || PATH[PATH.length - 1];
export function rootAt(t) {
  t = loopT(t); const p = pieceAt(t);
  if (!p.hop) return p.at(t);
  const k = (t - p.t0) / (p.t1 - p.t0), [a, b] = [p.a, p.b];
  // depth first: he clears the mouldings (0.5 deep) before he travels past them, and tucks back in at the end
  const s = Math.sin(Math.PI * k), z = lerp(a[2], b[2], k) + p.out * s ** 0.5, kx = k - 0.135 * Math.sin(2 * Math.PI * k);
  return [lerp(a[0], b[0], kx), lerp(a[1], b[1], k) + p.hop * 4 * k * (1 - k), z];
}

// ---------- body attitude ----------
const TURN = [[0, -7], [0.8, -7], [1.02, 6], [1.3, 42], [2.1, 42], [2.3, 30], [2.52, 4], [2.62, 2], [2.78, 26], [3.02, 30], [3.3, 24], [3.5, 3], [3.58, 4], [3.68, 18], [3.86, 24], [4.6, 18], [5.08, 20], [5.2, 26], [5.35, 24], [5.52, 22], [6.6, 34], [6.85, 24], [7.02, 20], [7.3, 26], [7.8, 21], [8.45, 21], [8.6, 4], [8.9, -4], [9.12, 0], [9.24, 24], [9.7, 24], [9.8, 6], [10.4, 4], [10.5, -40], [10.7, -26], [10.86, -35], [11.12, -35], [11.25, -26], [11.4, -34], [11.6, -34], [11.8, -26], [11.92, -30], [12.08, -7], [12.99, -7], [13.0, -7], [13.27, -7], [13.42, -9], [15.2, -9], [15.55, -6], [15.95, 10], [16.2, 18], [16.36, 24], [16.5, 21], [16.76, 14], [16.86, 8], [16.99, 8], [17.1, -36], [17.16, -36], [17.28, 34], [17.32, 34], [17.42, 0], [17.7, -7], [18, -7]];
const LEAN = [[0, 0], [0.5, 0], [0.62, 7], [0.85, 3], [1.1, 0], [1.4, 7], [1.75, 4], [1.95, 9], [2.15, 6], [2.35, 14], [2.6, -2], [2.8, 6], [3.0, 16], [3.12, -6], [3.35, 4], [3.5, 10], [3.58, 14], [3.68, 2], [3.84, 6], [4.0, 9], [4.4, 2], [4.8, 5], [5.08, 9], [5.22, -6], [5.4, 4], [5.56, 10], [5.7, 4], [6.55, 4], [6.68, 12], [6.8, -4], [7.0, 10], [7.2, 0], [8.0, 4], [8.2, 0], [8.5, 0], [8.62, -9], [8.8, -3], [8.95, -5], [9.2, 0], [9.5, 8], [9.72, 13], [9.8, -10], [9.95, -5], [10.2, -5], [10.4, -5], [10.52, 12], [10.65, -2], [10.85, 12], [11.1, 13], [11.22, 0], [11.36, 10], [11.6, 9], [11.75, -3], [11.9, 8], [12.04, -8], [12.12, -4], [12.99, -4], [13.28, 0], [13.42, -7], [13.55, -5], [15.1, -5], [15.3, -6], [15.5, 9], [15.75, 3], [16.0, 2], [16.25, -7], [16.36, 4], [16.5, 0], [16.84, 1], [16.88, -5], [17.0, -4], [17.1, 1], [17.16, 0], [17.28, -13], [17.32, -13], [17.37, 6], [17.46, 0], [17.55, 2], [17.72, 6], [17.88, 2], [18, 0]];
const TILT = [[0, 0], [0.8, 0], [1.2, -3], [1.5, 4], [1.9, -4], [2.2, 0], [2.4, -7], [2.6, -2], [2.75, -9], [2.95, -4], [3.1, 6], [3.3, -5], [3.5, 0], [3.8, 0], [5.19, 0], [5.3, -10], [5.52, 0], [6.7, 0], [6.84, -9], [7.0, 0], [7.3, 4], [7.7, -4], [8.05, -3], [8.2, 11], [8.28, 6], [8.42, 17], [8.49, 18], [8.62, 6], [8.76, -4], [8.95, 6], [9.1, 3], [9.3, -4], [9.7, -6], [9.8, 0], [10.4, 0], [10.54, 7], [10.7, 11], [10.85, 6], [11.12, 7], [11.25, 11], [11.33, 0], [11.67, 0], [11.78, 11], [11.93, 9], [12.03, -8], [12.13, 1], [12.2, 0], [13.0, 0], [13.3, 0], [13.42, 2], [15.2, 2], [15.5, -3], [15.9, 3], [16.2, 6], [16.36, -9], [16.5, -3], [16.7, 3], [16.85, 0], [17.0, 0], [17.1, -5], [17.16, -4], [17.28, 6], [17.32, 5], [17.38, -4], [17.48, 0], [18, 0]];
const SQ = [[0, 0], [0.36, 0], [0.48, 0.09], [0.6, 0.02], [0.72, 0.06], [0.95, 0], [1.05, 0.06], [1.2, -0.05], [1.4, 0.02], [2.18, 0], [2.26, 0.1], [2.4, -0.07], [2.56, 0.12], [2.7, -0.02], [2.8, -0.05], [2.97, 0.24], [3.01, 0.2], [3.08, -0.17], [3.3, 0.02], [3.45, -0.08], [3.53, 0.22], [3.575, 0.17], [3.65, -0.14], [3.78, -0.03], [3.87, 0.23], [4.0, 0.1], [4.35, 0.02], [4.6, 0.08], [4.95, 0.03], [5.12, 0.22], [5.19, 0.08], [5.25, -0.17], [5.4, 0], [5.5, -0.05], [5.57, 0.2], [5.7, -0.04], [5.9, -0.09], [6.5, -0.09], [6.64, 0.2], [6.7, 0.04], [6.76, -0.15], [6.93, -0.04], [7.04, 0.21], [7.17, -0.05], [7.35, 0.02], [7.62, -0.02], [8.05, 0], [8.17, -0.06], [8.27, 0.05], [8.43, -0.12], [8.49, -0.14], [8.58, 0.12], [8.75, -0.03], [8.92, -0.08], [9.1, -0.02], [9.6, 0.02], [9.74, 0.07], [9.81, -0.2], [9.94, 0.06], [10.05, 0.03], [10.2, 0.05], [10.38, 0.05], [10.47, 0.19], [10.57, 0.02], [10.63, -0.16], [10.78, -0.02], [10.88, 0.16], [11.0, 0], [11.13, 0.15], [11.19, -0.12], [11.3, 0], [11.37, 0.17], [11.5, 0.05], [11.64, 0.14], [11.71, -0.15], [11.85, -0.02], [11.95, 0.18], [12.07, -0.08], [12.15, -0.03], [12.95, -0.03], [13.03, 0.1], [13.12, 0.05], [13.25, 0.02], [13.32, 0.12], [13.42, -0.09], [13.55, -0.05], [15.05, -0.05], [15.3, -0.08], [15.52, 0.17], [15.8, 0.03], [15.98, -0.04], [16.1, 0], [16.27, -0.12], [16.38, 0.15], [16.52, 0.01], [16.82, 0.03], [16.88, -0.13], [16.96, -0.04], [17.28, -0.06], [17.32, -0.08], [17.37, 0.17], [17.44, -0.05], [17.5, 0], [17.56, 0], [17.66, 0.08], [17.78, 0.02], [17.86, 0.05], [18, 0]];
function attitude(t) {
  const run = pieceAt(t), b = run.board ? boardAt(t) : null;
  let turn = K(t, TURN), lean = K(t, LEAN), tilt = K(t, TILT), squash = K(t, SQ);
  const calm = 1 - smooth(9.7, 9.8, t) * (1 - smooth(15.2, 15.6, t));           // he holds his breath from the clang until the guard leaves
  squash += 0.012 * calm * cyc(t, 8, 0.25) - 0.012 * calm;                       // breathing
  if (b) { tilt += b.angle / D2R * 0.72; lean += -b.bank * 0.35; turn += b.bank * 0.15; }
  squash += K(t, BELLY) * 0.022 * Math.sin(t * 2 * Math.PI * 8.3); tilt += K(t, BELLY) * 1.1 * Math.sin(t * 2 * Math.PI * 6.1);
  // walking bounce: one bob per half-step
  for (const s of STEPS) if (t > s.t0 && t < s.t1) { const k = (t - s.t0) / (s.t1 - s.t0) * s.n, e = smooth(0, 0.6, k) * (1 - smooth(s.n - 0.6, s.n, k)); squash += e * s.bob * Math.cos(2 * Math.PI * k); tilt += e * s.sway * Math.sin(Math.PI * k); }
  // shock tremble and the dog-shake out of the mosaic
  const sh = smooth(13.0, 13.07, t) * (1 - smooth(13.22, 13.34, t)); turn += sh * 27 * Math.sin((t - 13.0) * 2 * Math.PI * 9.2); tilt += sh * 5 * Math.sin((t - 13.0) * 2 * Math.PI * 9.2 + 1);
  tilt += bell(t, 8.12, 8.5) * 1.2 * Math.sin(t * 2 * Math.PI * 9) + smooth(9.95, 10.05, t) * (1 - smooth(10.36, 10.45, t)) * 0.5 * Math.sin(t * 2 * Math.PI * 10);
  return { turn, lean, tilt, squash };
}

// ---------- feet: planted in the wall space, solved, never slid ----------
// half-steps: t0..t1 split in n, diagonal pairs swing in turn
const STEPS = [
  { t0: 1.0, t1: 1.36, n: 3, lift: 0.13, bob: 0.015, sway: 1.5 }, { t0: 5.62, t1: 6.6, n: 8, lift: 0.2, bob: 0.035, sway: 3.2 }, { t0: 7.42, t1: 7.82, n: 3, lift: 0.14, bob: 0.02, sway: 2 },
  { t0: 8.5, t1: 8.86, n: 3, lift: 0.2, bob: 0.02, sway: 3 }, { t0: 10.42, t1: 10.54, n: 2, lift: 0.1, bob: 0, sway: 0 }, { t0: 10.86, t1: 11.1, n: 4, lift: 0.28, bob: 0.03, sway: 4 },
  { t0: 11.92, t1: 12.1, n: 2, lift: 0.14, bob: 0, sway: 0 },
];
const REST = [[-0.29, -0.13], [0.29, -0.13], [-0.29, 0.13], [0.29, 0.13]];   // BL BR FL FR, in body widths
export const FEET = ['BL', 'BR', 'FL', 'FR'];
const yawAt = (t) => K(t, TURN) * D2R;
const v3 = (a) => new Vector3(a[0], a[1], a[2]);
function plantAt(f, t) { const r = rootAt(t), y = yawAt(t), [x, z] = [REST[f][0] * S, REST[f][1] * S]; return { p: [r[0] + x * Math.cos(y) + z * Math.sin(y), r[1], r[2] - x * Math.sin(y) + z * Math.cos(y)], yaw: y }; }
const PLANTS = [0, 1, 2, 3].map(f => {
  const out = [], pair = f === 1 || f === 2 ? 0 : 1; let open = null;
  const land = (t, tp, extra = {}) => { open = { t0: t, t1: null, f, ...plantAt(f, tp), ...extra }; out.push(open); };
  const lift = (t, why) => { if (open) { open.t1 = t; open.next = why; open = null; } };
  for (const p of PATH) {
    if (p.hop) { lift(p.t0, 'air'); continue; }
    if (p.board) { const [x, z] = [REST[f][0] * S * 1.12, REST[f][1] * S * 1.0]; const y = p.t0 < 8 ? 0.42 : -0.58; open = { t0: p.t0, t1: null, f, board: [x * Math.cos(y) + z * Math.sin(y), 0, -x * Math.sin(y) + z * Math.cos(y)], yaw: y }; out.push(open); continue; }
    land(p.t0, p.t0 + 0.001);
    if (p.t0 === 0) {                                             // step over the lower moulding: front feet, then back feet
      for (const s of STEPS.filter(s => s.t0 < 2)) walk(s, p.t1);
      const front = f > 1; lift(front ? 2.22 + (f - 2) * 0.05 : 2.4 + f * 0.04, 'step'); land(front ? 2.37 + (f - 2) * 0.05 : 2.54 + f * 0.04, 2.9, { yaw: 0.06 });
      const r = rootAt(2.9), o = REST[f]; open.p = [r[0] + o[0] * S, r[1], r[2] + o[1] * S];
    } else for (const s of STEPS.filter(s => s.t0 > p.t0 && s.t1 < p.t1)) walk(s, p.t1);
    if (p.t0 > 11.8) { open.t1 = 99; }
  }
  function walk(s, end) {
    const d = (s.t1 - s.t0) / s.n;
    for (let i = 0; i < s.n + 1; i++) {
      if (i % 2 !== pair) continue;
      const a = s.t0 + i * d, last = i >= s.n - 1, tl = Math.min(a + d, s.t1 + d * 0.8); if (tl > end - 0.004) continue; lift(a, 'step'); if (out.length) out[out.length - 1].lift = s.lift;
      land(tl, last ? s.t1 + 0.02 : a + d * 1.5);
    }
  }
  return out;
});
// ---------- rig matrix ----------
const E = new Euler(), M1 = new Matrix4(), M2 = new Matrix4();
export function rigMatrix(root, a, out = new Matrix4()) {
  const sz = 1 - a.squash, sx = 1 / Math.sqrt(sz);
  M1.makeRotationFromEuler(E.set(a.lean * D2R, a.turn * D2R, a.tilt * D2R, 'YZX')); M2.makeScale(S * sx, S * sz, S * sx);
  return out.multiplyMatrices(M1, M2).setPosition(root[0], root[1], root[2]);
}
function footAt(f, t, M) {
  const list = PLANTS[f]; let i = list.findIndex(p => t >= p.t0 && t < p.t1);
  if (i >= 0) { const p = list[i]; if (p.board) return { p: v3(p.board).applyMatrix4(boardM(t)), yaw: p.yaw, down: 1, roll: boardAt(t).angle }; return { p: v3(p.p), yaw: p.yaw, down: 1, roll: 0 }; }
  i = list.findIndex(p => t < p.t0); const a = list[i - 1], b = list[i], k = (t - a.t1) / (b.t0 - a.t1);
  const pos = (p, u) => p.board ? v3(p.board).applyMatrix4(boardM(u)) : v3(p.p);
  if (a.next === 'step') { const e = k * k * (3 - 2 * k), p = pos(a, t).lerp(pos(b, t), e); p.y += (a.lift ?? 0.22) * Math.sin(Math.PI * k) ** 0.8; return { p, yaw: lerp(a.yaw, b.yaw, e), down: 0, roll: 0 }; }
  // in the air: feet hang under the body, trail at take-off and reach for the ground before landing
  const T0 = b.t0 - a.t1, q = Math.min(0.06, T0 * 0.25), y = yawAt(t), tuck = Math.sin(Math.PI * k);
  const v = rootAt(Math.min(t + 0.03, b.t0 - 1e-3)), u = rootAt(Math.max(t - 0.03, a.t1 + 1e-3)), sp = clamp((v[0] - u[0]) / 12, -1, 1);
  const fr = f > 1 ? 1 : -1, air = new Vector3(REST[f][0] * (1 - 0.12 * tuck), 0.02 + 0.055 * tuck + 0.02 * fr * tuck, REST[f][1] * (1 + 0.25 * tuck)).applyMatrix4(M);
  air.x -= sp * 0.2 * Math.cos(Math.PI * k);
  const p = pos(a, a.t1).lerp(air, smooth(0, q, t - a.t1)); p.lerp(pos(b, b.t0), smooth(T0 - q * 0.8, T0, t - a.t1));
  return { p, yaw: y, down: 0, roll: 0 };
}

// ---------- arms. up = degrees above horizontal, fwd = degrees swung to the front (negative = behind the back), len = stretch of the paint ----------
const AL = { up: [[0, -24], [0.36, -24], [0.48, -26], [0.62, -24], [0.78, -26], [0.95, -20], [1.2, 0], [1.34, 6], [2.05, 2], [2.3, 34], [2.55, 12], [2.8, -12], [2.98, -40], [3.1, 62], [3.35, 34], [3.52, -14], [3.6, -34], [3.7, 58], [3.86, -4], [4.0, 34], [4.4, 14], [4.7, 46], [4.95, 16], [5.14, -26], [5.26, 66], [5.45, 40], [5.57, -8], [5.75, 38], [6.5, 38], [6.66, -26], [6.78, 62], [6.95, 34], [7.05, -10], [7.2, 34], [7.5, 6], [8.0, 0], [8.2, 26], [8.45, 44], [8.6, 58], [8.95, 40], [9.25, 12], [9.6, 30], [9.74, 34], [9.83, 78], [10.0, 58], [10.38, 54], [10.5, -14], [10.63, 48], [10.85, -12], [10.95, 26], [11.05, -10], [11.13, -20], [11.22, 48], [11.36, 10], [11.6, 28], [11.75, 58], [11.93, 6], [12.06, -34], [12.15, -28], [12.99, -28], [13.05, 10], [13.25, 20], [13.42, -22], [13.6, -18], [15.2, -18], [15.55, -46], [15.9, -10], [16.25, 24], [16.4, 6], [16.6, 22], [16.82, 10], [16.89, 34], [17.3, 26], [17.38, -6], [17.42, -14], [17.62, -26], [17.8, -25], [18, -24]],
  fwd: [[0, 10], [0.36, 10], [0.48, 122], [0.76, 126], [1.0, 24], [1.24, 30], [1.36, 50], [2.05, 46], [2.3, 20], [2.6, 0], [3.5, 0], [4.0, 20], [5.0, 10], [5.7, 24], [6.6, 24], [7.2, 30], [8.0, 20], [8.5, 30], [9.3, 30], [9.8, 10], [10.38, 10], [10.6, 0], [11.9, 0], [12.08, 18], [13.0, 18], [13.42, -4], [15.2, -4], [15.6, 20], [16.3, 40], [17.0, 40], [17.4, 40], [17.62, 124], [17.78, 126], [17.93, 24], [18, 10]],
  len: [[0, 1], [0.36, 1], [0.48, 2.35], [0.76, 2.38], [0.96, 1], [1.27, 0.85], [1.34, 0.95], [1.47, 1.85], [1.56, 1.6], [2.0, 1.65], [2.1, 1.5], [2.35, 1.1], [2.6, 1], [9.7, 1], [9.83, 1.25], [10.0, 1.05], [13.2, 1], [13.42, 1.45], [15.3, 1.45], [15.6, 1], [17.42, 1], [17.62, 2.35], [17.78, 2.36], [17.93, 1.1], [18, 1]] };
const AR = { up: [[0, -20], [0.38, -20], [0.5, -25], [0.78, -25], [0.95, -20], [1.2, -8], [1.36, -14], [1.9, -10], [2.2, 10], [2.35, 20], [2.6, 14], [2.86, 0], [2.98, -40], [3.1, 58], [3.35, 38], [3.52, -10], [3.6, -34], [3.7, 58], [3.86, 0], [4.05, 38], [4.4, 50], [4.7, 12], [4.95, 44], [5.14, -26], [5.26, 66], [5.45, 36], [5.57, -8], [5.75, 40], [6.5, 40], [6.66, -26], [6.78, 62], [6.95, 34], [7.05, -10], [7.2, 40], [7.42, 12], [7.6, 6], [7.78, 32], [7.86, 36], [7.95, -8], [8.02, -4], [8.1, 10], [8.5, 10], [8.62, 40], [8.78, 58], [8.95, 66], [9.12, 60], [9.3, 44], [9.72, 40], [9.84, 60], [10.0, 48], [10.38, 46], [10.5, 26], [10.63, 48], [10.86, 30], [11.1, 36], [11.22, 48], [11.4, 30], [11.6, 36], [11.75, 50], [11.93, 28], [12.05, -4], [12.15, -8], [13.0, -8], [13.1, 6], [13.24, 10], [13.42, -8], [15.2, -8], [15.55, -14], [15.75, 0], [15.98, 28], [16.12, 24], [16.24, 6], [16.36, -5], [16.52, -8], [16.7, -4], [16.84, -14], [17.26, -14], [17.34, -5], [17.44, -14], [17.64, -25], [17.8, -25], [18, -20]],
  fwd: [[0, 14], [0.38, 14], [0.5, 120], [0.77, 124], [1.01, 20], [1.2, 14], [1.4, 0], [2.3, 10], [2.6, 0], [3.5, 0], [4.0, 14], [5.0, 14], [5.7, 24], [6.6, 24], [7.1, 20], [7.5, -6], [7.78, -22], [7.86, -24], [7.95, -8], [8.1, -4], [8.5, 0], [8.8, 24], [9.3, 24], [9.8, 10], [10.38, 8], [10.6, -14], [11.85, -14], [11.94, -40], [12.07, -88], [12.15, -87], [12.98, -87], [13.3, -80], [13.42, -88], [15.3, -87], [15.6, -74], [15.78, -20], [15.95, 26], [16.12, 40], [16.24, 74], [16.34, 107], [16.44, 104], [16.56, 72], [16.72, 76], [16.85, 24], [17.0, 14], [17.1, -34], [17.17, -34], [17.27, 30], [17.35, 107], [17.42, 96], [17.64, 122], [17.79, 124], [17.94, 24], [18, 14]],
  len: [[0, 1], [0.38, 1], [0.5, 2.35], [0.77, 2.38], [0.97, 1], [7.6, 1], [7.8, 1.2], [8.1, 1], [8.5, 1], [8.7, 1], [11.93, 1], [12.07, 2.2], [15.42, 2.2], [15.64, 1.7], [15.82, 1.1], [16.1, 1.05], [16.24, 1.6], [16.34, 2.2], [16.45, 2.1], [16.56, 1.3], [16.72, 1.35], [16.85, 1.1], [17.26, 1.1], [17.35, 2.2], [17.44, 1.6], [17.64, 2.35], [17.79, 2.36], [17.93, 1.1], [18, 1]] };
const HOLD = ORANGE_R * 0.84;                                           // the nub presses a little into the peel
// the picked orange while it is still stuck in the pile: two tugs, then it pops
const TUG = [[8.1, 0], [8.2, 0.07], [8.28, 0.03], [8.43, 0.17], [8.5, 0.34]];
const tugPos = (t) => { const k = K(t, TUG); return new Vector3(ORANGE_HOME.x - k, ORANGE_HOME.y + k * 0.32, ORANGE_HOME.z + k * 0.5); };
const GRIP = new Vector3(P.home.x + P.home.w / 2 - 0.01, -1.22, 0.3);  // right hand flat on the inner face of the gilt moulding
function arm(side, tr, t, M) {
  const up = K(t, tr.up) * D2R, fw = K(t, tr.fwd) * D2R, len = 0.2 * K(t, tr.len);
  const pivot = new Vector3(side * 0.46, 0.5, 0).applyMatrix4(M), tip = new Vector3(side * (0.46 + len * Math.cos(up) * Math.cos(fw)), 0.5 + len * Math.sin(up), len * Math.cos(up) * Math.sin(fw)).applyMatrix4(M);
  let w0 = 0;
  if (side > 0) {
    let w = smooth(7.98, 8.1, t) * (1 - smooth(8.5, 8.66, t)); if (w > 0) { const o = tugPos(clamp(t, 8.1, 8.5)), v = o.clone().sub(pivot), L = v.length(); tip.lerp(pivot.clone().addScaledVector(v, (L - HOLD) / L), w); w0 = w; }
    w = smooth(2.26, 2.4, t) * (1 - smooth(2.86, 2.95, t)); if (w > 0) { tip.lerp(GRIP, w); w0 = Math.max(w0, w); }
  }
  const l = tip.clone().applyMatrix4(M1.copy(M).invert()), bend = smooth(48, 88, Math.abs(fw / D2R)) * (w0 ? 1 - w0 : 1), q = new Vector3(side * 0.655, 0.5 + (l.y - 0.5) * 0.55, 0.27 * Math.sign(l.z || 1)), elbow = pivot.clone().add(tip).multiplyScalar(0.5).lerp(q.applyMatrix4(M), bend);
  return { pivot, tip, elbow, dir: tip.clone().sub(elbow).normalize() };
}

// ---------- face ----------
// [t, emotion, blink?] a switch is hidden under a fast blink unless it is a snap (0)
const FACE = [[0, 'noble', 1], [0.37, 'surprised', 0], [0.60, 'sheepish', 1], [1.0, 'curious', 1], [1.42, 'surprised', 0], [1.72, 'smug', 1], [2.2, 'determined', 1], [2.62, 'curious', 1], [2.9, 'determined', 1], [3.06, 'yum', 0], [3.84, 'surprised', 0], [4.12, 'cheeky', 1], [5.16, 'yum', 0], [5.58, 'nervous', 1], [6.62, 'determined', 0], [7.05, 'surprised', 0], [7.2, 'starry', 1], [7.62, 'curious', 1], [7.93, 'love', 1], [8.12, 'strain', 0], [8.5, 'surprised', 0], [8.68, 'love', 1], [9.14, 'curious', 1], [9.42, 'nervous', 1], [9.77, 'shocked', 0], [10.44, 'panic', 0], [11.98, 'frozen', 0], [13.0, 'panic', 0], [13.36, 'stuffed', 0], [15.42, 'relief', 1], [15.82, 'love', 1], [16.2, 'yum', 0], [16.4, 'chewing', 0], [16.84, 'caught', 0], [17.31, 'yum', 0], [17.39, 'guilty', 0], [17.56, 'surprised', 0], [17.70, 'sheepish', 1], [17.9, 'noble', 1], [18.01, 'noble', 1]];
const BLINKS = [1.22, 2.02, 6.1, 7.4, 9.0, 12.62, 14.05, 14.72, 16.12];
const LX = [[0, 0.25], [0.3, 0.1], [0.45, 0], [0.78, 0], [1.0, 1.9], [1.28, 1.9], [1.4, -0.7], [1.7, -0.7], [1.84, 1.8], [2.2, 1.6], [2.45, 0.6], [2.6, 0.2], [2.7, 1.8], [3.4, 1.7], [3.9, 1.2], [4.6, 1.6], [5.2, 1.8], [5.6, 1.2], [5.9, -0.6], [6.2, -0.4], [6.35, 1.6], [7.0, 1.5], [7.42, 1.6], [7.56, 1.9], [7.7, 1.4], [7.84, 1.9], [8.1, 1.7], [8.5, 1.4], [8.66, 1.5], [9.06, 1.4], [9.16, 2], [9.5, 2], [9.72, 1.8], [9.8, 0], [10.0, 0], [10.1, 1.8], [10.38, 1.6], [10.5, -1.6], [11.9, -1.4], [12.03, 0], [12.38, 0], [12.46, 1.0], [12.66, 1.0], [12.74, -1.0], [12.88, -1.0], [12.98, 0.9], [13.05, 0], [13.42, 0.3], [14.22, 0.3], [14.3, 1.7], [14.56, 1.7], [14.66, 0.3], [15.1, 0.3], [15.24, 1.6], [15.42, 1.4], [15.7, 1.2], [16.2, 1.6], [16.4, 0.6], [16.84, 0], [16.94, 0], [17.0, -1.6], [17.16, -1.6], [17.24, 1.6], [17.31, 1.6], [17.4, 0.3], [17.5, 0], [17.9, 0.25], [18, 0.25]];
const LY = [[0, 0.1], [0.34, 0.1], [0.44, -1.6], [0.74, -1.5], [0.94, 0], [1.3, 0], [1.42, -0.9], [1.7, -0.9], [1.85, 0.1], [2.2, -0.4], [2.4, -1.4], [2.55, -1.2], [2.7, 0.3], [3.4, -0.4], [3.6, -1], [3.9, -0.6], [4.3, 0.6], [5.0, 0], [5.55, -1.2], [6.2, -1.2], [6.4, 0.2], [7.0, 0], [7.2, 1.0], [7.42, 1.2], [7.56, 0.2], [7.7, 1.2], [7.84, 0.2], [8.1, 0], [8.6, 0.6], [9.05, 0.8], [9.16, 0.1], [9.45, 0], [9.72, -1.8], [9.8, 0], [10.05, 0.3], [10.4, 0], [12.0, 0], [12.7, 0], [12.76, -1.3], [12.9, -1.3], [12.98, 0], [15.2, 0], [15.75, 0.1], [16.0, 0.8], [16.2, 0], [17.16, 0], [17.24, 1.4], [17.31, 1.4], [17.4, 0], [17.56, 0], [17.64, -1.6], [17.8, -1.4], [17.92, 0.1], [18, 0.1]];
export function faceAt(t) {
  let i = 0; while (i < FACE.length - 1 && t >= FACE[i + 1][0]) i++;
  let blink = 0; for (const [tt, , b] of FACE) if (b && tt > 0.01 && tt < 17.99) blink = Math.max(blink, 1 - Math.abs(t - tt) / 0.085); for (const b of BLINKS) blink = Math.max(blink, 1 - Math.abs(t - b) / 0.085);
  return { emotion: FACE[i][1], blink: clamp(blink * 1.35), lookX: K(t, LX), lookY: K(t, LY) };
}
const CHEEK = [[0, 0], [13.3, 0], [13.42, 1.12], [13.5, 1], [15.3, 1], [15.44, 1.1], [15.62, 0], [16.38, 0], [16.44, 0.95], [16.8, 0.9], [16.87, 1.05], [17.28, 1], [17.35, 1.15], [17.43, 0], [18, 0]];
const chew = (t) => smooth(16.44, 16.5, t) * (1 - smooth(16.81, 16.85, t));
const oneCheek = (t) => smooth(16.8, 16.87, t) * (1 - smooth(17.29, 17.34, t));   // caught in mid-chew: everything sits in one cheek
const BELLY = [[0, 0], [0.33, 0], [0.42, 1], [0.74, 1], [0.9, 0], [17.53, 0], [17.61, 1], [17.82, 0.9], [17.94, 0], [18, 0]];

// ---------- all together (cached: many modules ask for the same frame) ----------
let cacheT = NaN, cache = null;
export function act(t) {
  t = loopT(t); if (t === cacheT) return cache;
  const root = rootAt(t), a = attitude(t);
  if (t > 9.75 && t < 9.92) root[1] += 0.34 * Math.sin(Math.PI * (t - 9.75) / 0.17);          // the clang makes him jump
  const M = rigMatrix(root, a), feet = [0, 1, 2, 3].map(f => footAt(f, t, M));
  if (t > 9.75 && t < 9.92) { const h = 0.3 * Math.sin(Math.PI * (t - 9.75) / 0.17); for (const f of feet) f.p.y += h; }
  feet.forEach((f, i) => { const hip = new Vector3(REST[i][0], 0.22, REST[i][1]).applyMatrix4(M), v = f.p.clone().sub(hip), L = v.length(); if (L > 0.78) f.p.copy(hip).addScaledVector(v, 0.78 / L); });   // legs stretch, but only so far
  const hold = 0.13 * smooth(13.5, 13.7, t) * (1 - smooth(15.1, 15.3, t)) * Math.sin(2 * Math.PI * 0.95 * (t - 13.5));   // the food shifts from cheek to cheek
  const armL = arm(-1, AL, t, M), armR = arm(1, AR, t, M), c = K(t, CHEEK), w = chew(t), s = Math.sin((t - 16.4) * 2 * Math.PI * 4.2);
  const st = { t, root, ...a, M, feet, armL, armR, face: faceAt(t), cheeks: [c * (1 + hold + 0.12 * oneCheek(t)) * (1 - 0.42 * w * (0.5 + 0.5 * s)), c * (1 - hold - 0.72 * oneCheek(t)) * (1 - 0.42 * w * (0.5 - 0.5 * s))], chew: w * s, belly: K(t, BELLY), board: boardAt(t),
    leaf: t > 13.36 && t < 15.0 ? 1 - smooth(14.5, 14.95, t) : 0, shake: smooth(13.0, 13.07, t) * (1 - smooth(13.25, 13.4, t)) };
  st.orange = orangeFrom(t, st); cacheT = t; cache = st; return st;
}
function orangeFrom(t, st) {
  const o = { ...ORANGE_HOME, r: ORANGE_R, rx: 0.12, ry: 0.5, rz: 0.35, scale: 1, bite: 0, visible: true, inPile: t < ORANGE_PICK, held: false };
  if (t < ORANGE_PICK) return o;
  if (t >= 17.4) { o.visible = false; o.scale = 0; return o; }
  const d = st.armR.dir, c = st.armR.tip.clone().addScaledVector(d, HOLD); o.held = true;
  const k = smooth(8.5, 8.9, t), up = smooth(15.6, 16.0, t);
  o.x = c.x; o.y = c.y; o.z = c.z; o.ry = 0.5 + (st.turn * D2R) * k - up * 1.15; o.rz = lerp(0.35, st.tilt * D2R - 0.15, k); o.rx = 0.12;
  o.bite = t < 16.37 ? 0 : 1;
  if (t > 17.31) { const e = smooth(17.31, 17.39, t), m = new Vector3(0.03, 0.43, 0.3).applyMatrix4(st.M); o.x = lerp(o.x, m.x, e); o.y = lerp(o.y, m.y, e); o.z = lerp(o.z, m.z, e); o.scale = 1 - 0.8 * e; o.bite = 2; }
  return o;
}
export const orangeAt = (t) => act(t).orange;

// ---------- tesserae: when each tile sits on him ----------
// [first lands, last lands, first drops, last drops]. order g = 0 (feet) .. 1 (top): they land from the feet up and drop from the top down.
export const TILE_WINDOWS = [[5.2, 5.56, 6.70, 6.96], [10.72, 10.83, 11.16, 11.25], [11.80, 11.90, 99, 99.1]];
export const tileWindow = (t) => { t = loopT(t); let w = null; for (const q of TILE_WINDOWS) if (t >= q[0] - 0.05 && t < q[3] + 0.3 && t < 14) w = q; return w; };
/** order of a point of the resting figure (body space, body centre = 0) with a random number r 0..1 */
export const tileOrder = (x, y, z, r) => clamp(0.74 * (y + 0.52) / 0.89 + 0.08 * (x + 0.66) / 1.32 + 0.18 * r);
export const tileOn = (g, w) => w[0] + (w[1] - w[0]) * g, tileOff = (g, w) => w[2] + (w[3] - w[2]) * (1 - g);

// ---------- legs: hip fixed in the body, sole flat on the ground it stands on. World matrix of the leg mesh (its own space: y -0.12 sole .. 0.12) ----------
const lx = new Vector3(), ly = new Vector3(), lz = new Vector3(), hip = new Vector3(), LR = new Matrix4();
export function legMatrix(a, i, out = new Matrix4()) {
  const q = a.feet[i], e = REST[i]; hip.set(e[0], 0.235, e[1]).applyMatrix4(a.M); ly.subVectors(hip, q.p); if (ly.length() < 0.27) { ly.setLength(0.27); hip.addVectors(q.p, ly); }
  const w = clamp((0.47 / ly.length()) ** 0.4, 0.82, 1.2) * S; ly.multiplyScalar(1 / 0.24); LR.makeRotationFromEuler(E.set(0, q.yaw, q.roll || 0, 'ZYX'));
  lx.set(1, 0, 0).applyMatrix4(LR).multiplyScalar(w); lz.set(0, 0, 1).applyMatrix4(LR).multiplyScalar(w); return out.makeBasis(lx, ly, lz).setPosition(hip.add(q.p).multiplyScalar(0.5));
}

// ---------- wet paint left in the museum ----------
export const FOOTPRINTS = (() => {
  const ev = [];
  PLANTS.forEach((l, f) => l.forEach(p => { if (!p.board && p.p[2] > -0.12) ev.push({ t: p.t0, kind: 'foot', foot: FEET[f], x: p.p[0], y: p.p[1], z: p.p[2], rot: p.yaw, r: 0.17, on: p.p[0] < -10 ? 'home sill' : 'wave sill' }); }));
  ev.push({ t: 2.4, kind: 'hand', foot: 'R', x: GRIP.x, y: GRIP.y, z: GRIP.z, rot: 0, r: 0.2, on: 'home moulding, inner right face' });
  // drops that fall off him while he crosses the hall; t = the moment they hit the floor
  [[2.7, 0], [2.93, 1], [3.1, 2], [3.2, 3], [3.31, 4], [3.42, 5], [5.27, 6], [5.33, 7], [5.41, 8], [6.8, 9], [6.86, 10], [10.66, 11], [10.71, 12], [10.76, 13], [11.23, 14], [11.27, 15], [11.75, 16], [11.8, 17], [11.84, 18]].forEach(([t, i]) => {
    const r = rootAt(t), h = r[1] - FLOOR_Y, x = r[0] + (hash(i) - 0.5) * 1.2, z = Math.max(0.35, r[2] + (hash(i + 40) - 0.4) * 0.7);
    ev.push({ t: t + Math.sqrt(2 * h / 34), kind: 'drip', foot: null, x, y: FLOOR_Y, z, rot: hash(i + 80) * 6.28, r: 0.05 + 0.08 * hash(i + 9), on: 'floor' });
  });
  return ev.sort((a, b) => a.t - b.t);
})();

