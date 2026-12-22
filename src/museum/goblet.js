// The silver goblet. It belongs to two worlds: the still life paints the part behind the canvas (z < 0),
// the hall renders the part in front of it (z > 0) as real silver. Both sides ask gobletAt(t), so the crossing has no jump.
//   const geo = gobletGeometry(THREE);            // wall units, origin = centre of the foot, +y = up through the cup
//   const p = gobletAt(t);                        // valid for every t: { x, y, z, q: [x, y, z, w], low, out }, position of that origin
//   mesh.position.set(p.x, p.y, p.z); mesh.quaternion.fromArray(p.q);
// It stands on the still life's table (top GOBLET.table.y, front edge GOBLET.table.edgeZ) until BEATS.gobletTip, tips over that edge
// until BEATS.gobletLeavesCanvas, then falls in the hall. Clip the painted one at z = 0 (keep z < 0); hide it once p.out is true.
import { BEATS, FLOOR_Y, PAINTINGS, clamp, smooth, loopT } from '../timeline.js';

export const GOBLET = {
  height: 2.3, rimR: 0.65, footR: 0.54, comY: 1.24,
  table: { x: PAINTINGS.still.x + 2.55, y: -1.9, z: -0.9, edgeZ: -0.15 },
  bounces: [BEATS.clang, 10.03, 10.19, 10.28], settled: 11.8,
};

// Silhouette for height 1.15, foot to rim outside, then back down inside the bowl: [radius, height]
export const GOBLET_PROFILE = [[0, 0.012], [0.2, 0.0], [0.285, 0.0], [0.3, 0.012], [0.3, 0.03], [0.288, 0.042], [0.268, 0.046], [0.262, 0.058], [0.225, 0.075], [0.16, 0.1],
  [0.1, 0.135], [0.066, 0.175], [0.054, 0.21], [0.062, 0.222], [0.078, 0.23], [0.078, 0.242], [0.06, 0.25], [0.056, 0.262], [0.086, 0.285], [0.108, 0.315], [0.112, 0.34], [0.104, 0.368],
  [0.074, 0.395], [0.052, 0.41], [0.048, 0.43], [0.066, 0.44], [0.07, 0.452], [0.056, 0.464], [0.05, 0.49], [0.062, 0.515], [0.11, 0.54], [0.185, 0.572], [0.25, 0.62], [0.292, 0.68], [0.312, 0.74],
  [0.318, 0.775], [0.33, 0.782], [0.334, 0.792], [0.328, 0.802], [0.32, 0.81], [0.32, 0.95], [0.326, 1.04], [0.334, 1.05], [0.337, 1.06], [0.332, 1.07], [0.344, 1.115], [0.356, 1.14], [0.36, 1.15],
  [0.353, 1.153], [0.342, 1.143], [0.325, 1.09], [0.305, 1.0], [0.302, 0.82], [0.29, 0.7], [0.235, 0.63], [0.15, 0.58], [0, 0.565]];
const INNER = 47, SR = 1.8, SY = 2;                     // profile index where the inside begins; radius and height scale to wall units

// Chased work: gadroon lobes under the bowl, a ring of beads, petals on the foot and knop, an engraved wave band. vertex colour = (cavity, wear, 0).
export function gobletGeometry(THREE, { radial = 160, rows = 3 } = {}) {
  const P = [];
  for (let i = 0; i < GOBLET_PROFILE.length - 1; i++) for (let k = 0; k < rows; k++) {
    const a = GOBLET_PROFILE[i], b = GOBLET_PROFILE[i + 1], s = k / rows; P.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, i + s]);
  }
  P.push([...GOBLET_PROFILE[GOBLET_PROFILE.length - 1], GOBLET_PROFILE.length - 1]);
  const pos = [], col = [], uv = [], idx = [], bump = (x) => Math.max(0, 1 - x * x);
  for (const [r0, y0, i] of P) for (let j = 0; j <= radial; j++) {
    const th = j / radial * Math.PI * 2, outer = i < INNER; let r = r0, y = y0, cav = 0, wear = 0.25;
    if (outer && y0 > 0.52 && y0 < 0.775) { const k = bump((y0 - 0.65) / 0.125), l = Math.abs(Math.sin(th * 9)); r += 0.030 * k * (Math.pow(l, 0.6) - 0.45); cav = k * Math.pow(1 - l, 2.2); wear = k * l; }
    if (outer && y0 > 0.046 && y0 < 0.16) { const k = bump((y0 - 0.095) / 0.055), l = Math.abs(Math.sin(th * 6)); r += 0.016 * k * (Math.pow(l, 0.6) - 0.4); y += 0.012 * k * l; cav = k * Math.pow(1 - l, 2); wear = k * l; }
    if (outer && y0 > 0.27 && y0 < 0.4) { const k = bump((y0 - 0.335) / 0.06), l = Math.abs(Math.cos(th * 5)); r += 0.012 * k * (l - 0.5); cav = k * Math.pow(1 - l, 2) * 0.8; }
    if (outer && y0 > 0.83 && y0 < 0.99) { const v = (y0 - 0.91) / 0.07, w = Math.sin(th * 14 + Math.sin(v * 3) * 0.9) * Math.sin(v * 3.1 + 1.57), e = Math.pow(1 - Math.abs(w), 6) * bump(v); r -= 0.0045 * e; cav = e * 0.9; }
    if (outer && y0 > 1.045 && y0 < 1.072) { const b = Math.abs(Math.sin(th * 40)); r += 0.007 * (b - 0.4); cav = (1 - b) * 0.8; }
    if (!outer) { cav = 0.35 * clamp((1.05 - y0) / 0.4); wear = 0; }
    pos.push(r * SR * Math.sin(th), y * SY, r * SR * Math.cos(th)); col.push(cav, wear, 0); uv.push(j / radial, y0 / 1.15);
  }
  const n = radial + 1;
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < radial; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal;                        // weld the seam
  for (let i = 0; i < P.length; i++) { const a = i * n, b = a + radial, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return g;
}

// ---- motion: a pure function of t. 1 wall unit is about 20 cm, so 49 units / s^2 is real gravity.
const G = 49, DEG = Math.PI / 180, { height: H, rimR: RR, footR: RF, comY: HC, table: T } = GOBLET;
const qAxis = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const up = (q) => [2 * (q[0] * q[1] - q[3] * q[2]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]), 2 * (q[1] * q[2] + q[3] * q[0])];   // the cup axis
const slerp = (a, b, k) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d));
  const w = Math.acos(d); if (w < 1e-4) return a.slice(); const p = Math.sin((1 - k) * w) / Math.sin(w), q = s * Math.sin(k * w) / Math.sin(w); return a.map((v, i) => v * p + b[i] * q);
};
// height of the centre of mass above the lowest point of the goblet, for a given attitude
const reach = (q) => { const u = up(q)[1], s = Math.sqrt(Math.max(0, 1 - u * u)); return Math.max(HC * u + RF * s, -(H - HC) * u + RR * s); };

const T0 = BEATS.gobletTip, OFF = BEATS.gobletLeavesCanvas, CL = BEATS.clang, B = GOBLET.bounces, SPIN = 104, TIP = 2.3;
const lean = Math.asin((RR - RF) / H), cone = H * RF / (RR - RF) + H;
// degrees about +x: the cup swings out into the hall
const spinAt = (t) => t < OFF ? SPIN * Math.pow(clamp((t - T0) / (OFF - T0)), TIP) : SPIN + SPIN * TIP / (OFF - T0) * 0.6 * (t - OFF);
const airQ = (t) => qMul(qAxis(0, 0, 1, -0.16 * smooth(OFF, CL + 0.2, t)), qAxis(1, 0, 0, spinAt(t) * DEG));
const rollS = (t) => { const k = Math.max(0, t - B[1]); return 1.7 * (1 - Math.exp(-2.7 * k) * Math.cos(3.3 * k)) * smooth(0, 0.15, k); };   // rolls out, rocks back, dies
function lieQ(t) { const s = rollS(t); return qMul(qMul(qAxis(0, 1, 0, -0.62 + s / cone), qAxis(0, 0, 1, -Math.PI / 2 + lean)), qAxis(0, 1, 0, 2.2 - s / RR)); }
function tipCom(t) {                                    // tipping over the front of the foot, which skates to the table edge
  const a = spinAt(t) * DEG, k = clamp((t - T0) / (OFF - T0)), pz = T.z + RF + (T.edgeZ - T.z - RF) * k * k, c = Math.cos(a), s = Math.sin(a);
  return [T.x, T.y + HC * c + RF * s, pz + HC * s - RF * c];
}
function fallCom(t) {
  const a = tipCom(OFF), d = CL - OFF, k = t - OFF, v = (FLOOR_Y + reach(airQ(CL)) - a[1] + 0.5 * G * d * d) / d;
  return [a[0] + 0.5 * k, a[1] + v * k - 0.5 * G * k * k, a[2] + 1.7 * k];
}
function floorCom(t, q) {                               // bouncing, then rolling: the lowest point always meets the parquet
  const a = fallCom(CL), s = rollS(t), fly = clamp((t - CL) / (B[3] - CL)); let h = 0;
  for (let i = 0; i < B.length - 1; i++) if (t < B[i + 1]) { const d = B[i + 1] - B[i], k = (t - B[i]) / d; h = Math.max(0, 0.5 * G * d * d * k * (1 - k)); break; }
  return [a[0] - 0.55 * fly - 0.55 * s, FLOOR_Y + h + reach(q), a[2] + 0.5 * fly + 0.75 * s];
}
export function gobletAt(t) {
  t = loopT(t); let q, c;
  if (t < T0) {                                         // standing; it starts to chatter when the pile trembles
    const w = 0.02 * smooth(BEATS.grabOrange, T0 - 0.1, t) * (1 - smooth(T0 - 0.08, T0, t)), a = (t - BEATS.grabOrange) * 34, th = Math.abs(Math.sin(a)) * w;
    return { x: T.x, y: T.y + RF * Math.sin(th), z: T.z, q: qAxis(Math.cos(a * 0.31), 0, Math.sin(a * 0.31), th), low: T.y, out: false };
  }
  if (t < OFF) { q = airQ(t); c = tipCom(t); }
  else if (t < CL) { q = airQ(t); c = fallCom(t); }
  else { q = slerp(airQ(CL + 0.3 * (1 - Math.exp(-(t - CL) * 4))), lieQ(t), smooth(CL, B[2], t)); c = floorCom(t, q); }
  const u = up(q); return { x: c[0] - u[0] * HC, y: c[1] - u[1] * HC, z: c[2] - u[2] * HC, q, low: c[1] - reach(q), out: t >= OFF };
}
