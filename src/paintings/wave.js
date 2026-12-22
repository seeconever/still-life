// Painting 2: a woodblock print. A great curling sea at dusk; Clawd rides down its face and out along the swell.
// Drawn on twos (12 drawings a second) as ink coverage, then printed by src/paint/print.js.
import * as THREE from 'three';
import { PAINTINGS, EYE, BEATS, rng, hash, clamp, lerp, smooth, DURATION } from '../timeline.js';
import { boardAt } from '../mascot/acting.js';
import { Press, Pen, Loft, ink, over, PAPER, KEY, crv, sample, poly, ribbon, puff, claw, eyeCamera, cutAtCanvas } from '../paint/print.js';

const P = PAINTINGS.wave, W = 2640, H = 1650, TAU = Math.PI * 2;
const cyc = (t, n, ph = 0) => { const x = t * n / DURATION + ph; return x - Math.floor(x); };   // n whole cycles per loop
const wob = (t, n, ph = 0) => Math.sin(TAU * (t * n / DURATION + ph));

// ---- the parts that never move: sky, sun, mountains, pine shore -----------------------------------------------------------------------
function paintStill(pen) {
  const R = rng(4);
  pen.fill(poly([[-4, 2.5], [4, 2.5], [4, -2.5], [-4, -2.5]]), pen.grad(0, 2.5, 0, -0.5, [[0, ink({ d: 1, k: 0.35 })], [0.10, ink({ d: 0.95, k: 0.04 })], [0.24, ink({ d: 0.42, l: 0.40 })], [0.38, ink({ l: 0.26, v: 0.05 })], [0.50, ink({ v: 0.24, o: 0.12 })], [0.68, ink({ v: 0.36, o: 0.55 })], [0.86, ink({ v: 0.62, o: 0.62 })], [1, ink({ v: 0.74, o: 0.45 })]]));
  // haze glow, then the sun disc, wiped soft at the foot
  const sx = 1.92, sy = 0.86;
  const sun = new Path2D(); sun.arc(sx, sy, 0.66, 0, TAU);
  pen.fill(sun, pen.grad(0, sy + 0.66, 0, sy - 0.66, [[0, ink({ v: 1, k: 0.05 })], [0.55, ink({ v: 0.98, o: 0.1 })], [0.85, ink({ v: 0.72, o: 0.5 })], [1, ink({ v: 0.55, o: 0.5 })]]));
  // drifting bands of mist with round ends (each with its own rubbed gradient and a carved lower line)
  const band = (x0, x1, y, h, a, b) => { const r = h / 2, p = new Path2D(); p.moveTo(x0, y - r); p.lineTo(x1, y - r); p.arc(x1, y, r, -Math.PI / 2, Math.PI / 2); p.lineTo(x0, y + r); p.arc(x0, y, r, Math.PI / 2, Math.PI * 1.5); p.closePath(); pen.fill(p, pen.grad(0, y + r, 0, y - r, [[0, a], [1, b]])); };
  const mist = ink({ o: 0.10, v: 0.03 }), mist2 = ink({ o: 0.34, v: 0.24 });
  for (const [x0, x1, y, h] of [[1.05, 2.45, 0.47, 0.115], [1.75, 3.5, 0.36, 0.13], [2.15, 2.95, 0.60, 0.07], [0.7, 1.6, 0.25, 0.09], [2.9, 4.2, 1.42, 0.11], [3.25, 4.2, 1.30, 0.09], [2.5, 3.5, 1.53, 0.06], [0.95, 1.7, 1.98, 0.08], [1.4, 2.6, 2.07, 0.10], [3.0, 4.2, 0.72, 0.08]]) band(x0, x1, y, h, mist, mist2);
  // three ranges of mountains
  const range = (y, amp, seed, fill, lineK, snow) => {
    const pts = []; for (let i = 0; i <= 190; i++) { const x = -3.1 + i * 7.3 / 190; let h = 0, a = 1, f = 1.05; for (let o = 0; o < 5; o++) { const q = x * f + seed * 3.7 + o * 9; const i0 = Math.floor(q), k = q - i0; h += a * lerp(hash(i0 + seed * 31 + o * 57), hash(i0 + 1 + seed * 31 + o * 57), k); a *= 0.46; f *= 2.15; } pts.push([x, y + amp * (h - 0.75)]); }
    pen.fill(poly([...pts, [4.3, -0.8], [-3.2, -0.8]]), fill);
    if (snow) for (let i = 3; i < 188; i++) if (pts[i][1] > y + amp * 0.12 && R() < 0.8) { const [x, yy] = pts[i], L = (yy - y - amp * 0.05) * (0.35 + 0.4 * R()); pen.fill(ribbon([[x, yy - 0.004], [x + 0.02 * (R() - 0.5), yy - L * 0.5], [x + 0.05 * (R() - 0.35), yy - L]], k => 0.034 * (1 - k)), PAPER, 0.92); }
    for (let i = 4; i < 186; i++) if (R() < 0.62) { const [x, yy] = pts[i], L = 0.05 + (yy - y + amp * 0.4) * 0.55 * R(), s = pts[i + 2][1] < yy ? 1 : -1; pen.fill(ribbon([[x, yy], [x + s * L * 0.22, yy - L * 0.5], [x + s * L * 0.3, yy - L]], k => 0.0085 * (1 - k * 0.9)), KEY, lineK); }
    pen.fill(ribbon(pts, k => 0.011 + 0.005 * Math.sin(k * 60)), KEY, lineK + 0.15);
  };
  range(0.20, 0.62, 2, pen.grad(0, 0.75, 0, -0.35, [[0, ink({ d: 0.42, l: 0.4 })], [0.7, ink({ d: 0.1, l: 0.2, v: 0.2, o: 0.2 })], [1, ink({ v: 0.42, o: 0.4 })]]), 0.35, true);
  band(0.2, 1.9, 0.02, 0.10, mist, mist2); band(2.2, 3.2, 0.10, 0.08, mist, mist2);
  range(-0.10, 0.48, 7, pen.grad(0, 0.3, 0, -0.45, [[0, ink({ d: 0.62, g: 0.55, l: 0.3 })], [0.75, ink({ d: 0.2, g: 0.3, o: 0.2 })], [1, ink({ v: 0.25, o: 0.3 })]]), 0.6, false);
  band(0.9, 2.5, -0.23, 0.085, mist, mist2); band(-0.4, 0.7, -0.17, 0.07, mist, mist2);
  // open water up to the horizon
  pen.fill(poly([[-4, -0.34], [4, -0.34], [4, -2.5], [-4, -2.5]]), pen.grad(0, -0.34, 0, -1.3, [[0, ink({ l: 0.35, v: 0.32, o: 0.22 })], [0.28, ink({ l: 0.85, d: 0.12 })], [1, ink({ l: 1, d: 0.75 })]]));
  for (let i = 0; i < 210; i++) { const k = R(), y = -0.35 - 0.75 * k * k, x = -2 + 6 * R(), l = (0.05 + 0.32 * R()) * (0.5 + k); pen.fill(ribbon([[x, y], [x + l / 2, y + 0.006], [x + l, y]], q => (0.006 + 0.012 * k) * Math.sin(Math.PI * q)), R() < 0.22 ? PAPER : ink({ d: 0.9, l: 1, k: 0.15 })); }
  for (let i = 0; i < 26; i++) { const y = -0.36 - 0.022 * i, l = 0.52 * (1 - i / 34) * (0.6 + 0.5 * R()); pen.fill(ribbon([[sx - l + 0.1 * R(), y], [sx, y + 0.004], [sx + l, y]], q => 0.013 * Math.sin(Math.PI * q)), ink({ v: 0.9, o: 0.25 })); }
  paintShore(pen, rng(88));
}
function paintShore(pen, R) {
  // a headland of split rock on the right
  const top = [[2.28, -0.72], [2.42, -0.50], [2.60, -0.42], [2.70, -0.20], [2.92, -0.12], [3.02, 0.10], [3.22, 0.16], [3.38, 0.36], [3.62, 0.40], [3.78, 0.56], [4.1, 0.62]];
  pen.fill(poly([...top, [4.1, -1.6], [2.2, -1.6]]), pen.grad(2.3, 0, 4, 0.2, [[0, ink({ d: 0.35, g: 0.7, o: 0.35 })], [1, ink({ d: 0.55, g: 0.95, k: 0.12 })]]));
  const shards = Array.from({ length: 260 }, () => { const x = 2.24 + 1.86 * R(), tp = crv(top, clamp((x - 2.28) / 1.82))[1]; return [x, lerp(tp - 0.01, -1.1, Math.pow(R(), 0.9))]; }).sort((a, b) => b[1] - a[1]);
  for (const [x, y] of shards) { // axe-cut strata leaning with the headland
    const h = 0.12 + 0.30 * R(), sw = 0.035 + 0.085 * R(), le = -0.10 - 0.12 * R(), lit = R(), f = poly([[x - sw * 0.5, y - 0.02], [x, y + 0.02], [x + sw * 0.6, y - 0.015], [x + sw * 0.5 + le * 0.5, y - h * 0.6], [x + sw * 0.15 + le, y - h], [x - sw * 0.6 + le * 0.6, y - h * 0.7]]);
    pen.fill(f, lit < 0.30 ? ink({ o: 0.55, g: 0.15, v: 0.08 }) : lit < 0.62 ? ink({ g: 0.7, l: 0.35 }) : ink({ d: 0.85, g: 0.85, k: 0.28 }));
    pen.fill(ribbon([[x - sw * 0.5, y - 0.02], [x, y + 0.02], [x + sw * 0.6, y - 0.015], [x + sw * 0.5 + le * 0.5, y - h * 0.6], [x + sw * 0.15 + le, y - h]], k => 0.013 * (1 - k * 0.75)), KEY);
    for (let j = 0; j < 3; j++) pen.fill(ribbon([[x - sw * 0.2 + j * sw * 0.28, y - 0.02 - 0.02 * j], [x - sw * 0.3 + j * sw * 0.28 + le * 0.45, y - h * (0.4 + 0.25 * R())]], k => 0.0065 * (1 - k)), KEY, 0.85);
  }
  pen.fill(ribbon(sample(top, 60), k => 0.022 + 0.008 * Math.sin(k * 40)), KEY);
  for (let i = 0; i < 60; i++) { const p = crv(top, R()); pen.fill(claw(p[0], p[1] - 0.01, 1.57 + (R() - 0.5), 0.05 + 0.05 * R(), 0.4, 0.012, i, new Path2D(), 0), ink({ g: 1, d: 0.5, k: 0.3 })); }
  // bent pines
  const pine = (x, y, pts, w, pads) => {
    const tr = pts.map(p => [x + p[0], y + p[1]]), S = sample(tr, 40), wid = k => w * (1 - 0.7 * k) * (1 + 0.12 * Math.sin(k * 34));
    pen.fill(ribbon(S, k => wid(k) + 0.022), KEY); pen.fill(ribbon(S, wid), ink({ o: 0.75, v: 0.35, g: 0.3 }));
    for (let i = 2; i < 38; i++) { const a = S[i], w2 = wid(i / 40); pen.fill(ribbon([[a[0] - w2 * 0.4, a[1]], [a[0], a[1] - 0.012], [a[0] + w2 * 0.42, a[1] + 0.006]], k => 0.007 * Math.sin(Math.PI * k)), KEY, 0.85); }
    for (const [u, dx, dy, r] of pads) {
      const b = crv(tr, u), c = [x + dx, y + dy]; const br = sample([b, [lerp(b[0], c[0], 0.5), lerp(b[1], c[1], 0.35)], c], 14); pen.fill(ribbon(br, k => 0.036 * (1 - 0.6 * k)), KEY); pen.fill(ribbon(br, k => 0.018 * (1 - 0.6 * k)), ink({ o: 0.7, v: 0.3 }));
      const blob = new Path2D(); for (let j = 0; j < 7; j++) { const a = (j - 3) / 3; blob.moveTo(c[0] + a * r + r * 0.3, c[1]); blob.ellipse(c[0] + a * r, c[1] + 0.05 * r * (1 - a * a) * 3, r * 0.34, r * (0.30 - 0.12 * a * a), 0, 0, TAU); }
      pen.stroke(blob, KEY, 0.018); pen.fill(blob, pen.grad(0, c[1] + r * 0.4, 0, c[1] - r * 0.3, [[0, ink({ g: 1, o: 0.35 })], [1, ink({ g: 1, d: 0.85, k: 0.2 })]]));
      const nd = new Path2D(); for (let j = 0; j < 58; j++) { const a = R() * 2 - 1, q = [c[0] + a * r * 1.15, c[1] + (R() - 0.3) * r * 0.42 * (1.1 - a * a)]; for (let m = 0; m < 5; m++) { const an = 1.57 + (m - 2) * 0.42 + a * -0.5, l = 0.034 + 0.02 * R(); ribbon([q, [q[0] + Math.cos(an) * l, q[1] + Math.sin(an) * l]], k => 0.0062 * (1 - k * 0.7), nd); } } pen.fill(nd, ink({ k: 0.95, g: 1 }));
    }
  };
  pine(3.42, 0.28, [[0, 0], [-0.10, 0.22], [0.06, 0.45], [-0.12, 0.70], [-0.34, 0.86]], 0.105, [[0.42, 0.34, 0.50, 0.25], [0.55, -0.42, 0.50, 0.23], [0.75, 0.22, 0.86, 0.26], [0.88, -0.62, 0.78, 0.20], [1, -0.34, 1.02, 0.29]]);
  pine(2.84, -0.16, [[0, 0], [-0.10, 0.12], [-0.26, 0.20], [-0.30, 0.36]], 0.062, [[0.5, -0.44, 0.16, 0.16], [0.7, -0.04, 0.36, 0.17], [1, -0.32, 0.45, 0.19]]);
  pine(3.86, 0.52, [[0, 0], [0.08, 0.25], [-0.03, 0.5], [0.08, 0.8]], 0.08, [[0.5, -0.22, 0.42, 0.18], [0.7, 0.16, 0.62, 0.22], [1, 0.02, 0.92, 0.25]]);
  // the small tea hut under the pines
  const hx = 3.18, hy = 0.20; pen.fill(poly([[hx - 0.10, hy], [hx + 0.12, hy], [hx + 0.12, hy + 0.11], [hx - 0.10, hy + 0.11]]), ink({ o: 0.9, v: 0.25 })); pen.fill(poly([[hx - 0.17, hy + 0.10], [hx + 0.19, hy + 0.10], [hx + 0.06, hy + 0.23], [hx - 0.05, hy + 0.23]]), ink({ k: 0.85, d: 0.5 }));
  for (let i = 0; i < 7; i++) pen.fill(ribbon([[hx - 0.14 + i * 0.05, hy + 0.105], [hx - 0.045 + i * 0.017, hy + 0.225]], () => 0.005), PAPER, 0.7); for (let i = 0; i < 4; i++) pen.fill(ribbon([[hx - 0.09 + i * 0.065, hy], [hx - 0.09 + i * 0.065, hy + 0.1]], () => 0.009), KEY);
}

// ---- moving water ------------------------------------------------------------------------------------------------------------------
const FOAM_L = ink({ l: 0.72, d: 0.04 }), FOAM_LINE = ink({ k: 0.9, d: 0.5 });
/** Foam = white shapes in one key outline, shaded inside with pale blue and short carved strokes. */
function foam(pen, path, shade, lines, lw = 0.017) { pen.stroke(path, KEY, lw * 2); pen.fill(path, PAPER); if (shade) pen.fill(shade, FOAM_L); if (lines) pen.fill(lines, FOAM_LINE); }

/** Bands of water along a loft: broad dark ribs, pale ribs, thin carved lines, all sliding along u with time. */
function ribs(pen, L, t, { n, u0 = 0, u1 = 1, seed, flow = 6, dark, pale, white, w = 0.09, seg = 46, line = 0.011 }) {
  for (let i = 0; i < n; i++) {
    const v = (i + 0.5) / n, h = hash(i + seed), ph = h * 7, vv = u => v + 0.010 * Math.sin(u * 9 + ph + TAU * cyc(t, flow, h)), pts = L.line(vv, u0, u1, seg);
    const move = k => 0.5 + 0.5 * Math.sin(TAU * (k * (1.6 + h) - cyc(t, flow, 0) + h * 5)), tap = k => Math.min(1, k * 7) * Math.min(1, (1 - k) * 7), kind = i % 3;
    if (kind === 0) pen.fill(ribbon(pts, k => w * (0.55 + 0.6 * move(k)) * tap(k)), dark);
    else if (kind === 1) { pen.fill(ribbon(pts, k => w * (0.30 + 0.55 * move(k)) * tap(k)), pale); pen.fill(ribbon(pts.map((p, j) => [p[0] + w * 0.16, p[1] - w * 0.10]), k => w * 0.18 * Math.max(0, move(k) - 0.35) * tap(k) * 1.6), white); }
    else pen.fill(ribbon(pts, k => w * (0.25 + 0.35 * move(k)) * tap(k)), dark);
  }
  const all = new Path2D(); for (let i = 0; i <= n * 2; i++) { const v = i / (n * 2), h = hash(i * 3 + seed + 90), a = u0 + (u1 - u0) * h * 0.15, b = u1 - (u1 - u0) * hash(i + seed + 40) * 0.12; ribbon(L.line(u => v + 0.006 * Math.sin(u * 9 + h * 7 + TAU * cyc(t, flow, h)), a, b, seg), k => line * (0.45 + 0.75 * Math.abs(Math.sin(TAU * (k * 1.3 + h - cyc(t, flow, 0) * 0.5 * 2)))) * Math.min(1, k * 6) * Math.min(1, (1 - k) * 6), all); }
  pen.fill(all, KEY);
}
/** One head of foam: a wide root and a fan of hooked fingers that all curl the same way. Adds to the three shared paths. */
function foamHead(m, x, y, an, l, curl, seed, fingers = 4) {
  const h = (j) => hash(seed * 1.7 + j * 9.1), s = Math.sign(curl); m.next(); puff(x, y, l * 0.35, 7, seed, m.main);
  for (let j = 0; j < fingers; j++) {
    const f = j - (fingers - 1) / 2, a = an + f * 0.46 + (h(j) - 0.5) * 0.35, L = l * (1.45 - 0.22 * Math.abs(f - 0.4)) * (0.75 + 0.5 * h(j + 5)), bx = x + Math.cos(an + 1.57) * f * l * 0.24, by = y + Math.sin(an + 1.57) * f * l * 0.24;
    claw(bx, by, a, L, curl * (0.8 + 0.5 * h(j + 9)), l * (0.25 + 0.08 * h(j + 3)), seed + j * 3, m.main, 3);
    ribbon([0, 1, 2, 3, 4].map(q => { const b = a + curl * 0.10 * q, rr = L * (0.10 + 0.13 * q); return [bx + Math.cos(b) * rr + Math.cos(b + 1.57 * s) * l * 0.035, by + Math.sin(b) * rr + Math.sin(b + 1.57 * s) * l * 0.035]; }), k => Math.min(0.011, l * 0.045) * (1 - k * 0.85), m.lines);
    ribbon([0, 1, 2, 3, 4].map(q => { const b = a + curl * 0.10 * q, rr = L * (0.02 + 0.15 * q); return [bx + Math.cos(b) * rr - Math.cos(b + 1.57 * s) * l * 0.05, by + Math.sin(b) * rr - Math.sin(b + 1.57 * s) * l * 0.05]; }), k => l * 0.10 * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.12)), m.shade);
  }
  const cx = x - Math.cos(an) * l * 0.12, cy = y - Math.sin(an) * l * 0.12; ribbon(Array.from({ length: 23 }, (_, q) => { const b = an + 2.2 * s + q * 0.25 * s, rr = l * (0.27 - 0.0095 * q); return [cx + Math.cos(b) * rr, cy + Math.sin(b) * rr]; }), k => Math.min(0.011, l * 0.04) * Math.sin(Math.PI * Math.min(1, k + 0.12)), m.lines);
}
const heads = () => ({ M: [], S: [], L: [], next() { this.M.push(this.main = new Path2D()); this.S.push(this.shade = new Path2D()); this.L.push(this.lines = new Path2D()); return this; } });
/** A torn crest rolling along edge(k) (k 0..1): heads of every size, born small, hooking over, melting away. flow = heads per loop. */
function crestFoam(pen, edge, t, { n, len, curl, seed, flow = 40, side = 1, lean = 0.7, vary = 0.75, env = k => Math.min(1, k * 7) * Math.min(1, (1 - k) * 7), fingers = 4, lw = 0.015 }) {
  const m = heads(), lap = Math.floor(t * flow / DURATION + 1e-6), adv = cyc(t, flow);
  for (let i = 0; i < n; i++) {
    const k = (i + adv) / n, e = env(k); if (e < 0.05) continue; const id = (((i - lap) % flow) + flow) % flow, s = hash(id * 3.3 + seed), s2 = hash(id * 7.9 + seed);
    const p = edge(k), q = edge(Math.min(1, k + 0.012)), a = Math.atan2(q[1] - p[1], q[0] - p[0]), l = len * e * (1 - vary + 2 * vary * s * s + 0.12 * wob(t, 24, s2));
    puff(p[0], p[1], len * e * 0.24, 6, id + seed, m.next().main); foamHead(m, p[0], p[1], a - side * (lean + 0.5 * (s2 - 0.5)), l, -side * curl * (0.9 + 0.2 * wob(t, 18, s2)), id + seed, fingers);
  }
  foam(pen, m.M, m.S, m.L, lw);
}
/** Drops thrown off an edge on ballistic arcs, looping. */
function drops(t, { n, from, vel, g = 2.2, life = 0.9, r = 0.022, seed }) {
  const out = []; const cycles = Math.round(DURATION / life);
  for (let i = 0; i < n; i++) { const a = cyc(t, cycles, hash(i + seed)), lap = Math.floor(t * cycles / DURATION + hash(i + seed)) % cycles, h = (j) => hash(i * 7.3 + lap * 3.1 + j * 11 + seed); const p = from(h(1)), tt = a * life, v = vel(h(1), h(2), h(3)); out.push([p[0] + v[0] * tt, p[1] + v[1] * tt - g * tt * tt / 2, r * (0.35 + h(4) * h(4) * 1.5) * Math.min(1, a * 6) * Math.sqrt(1 - a)]); }
  return out;
}
const dots = (ds, path = new Path2D()) => { for (const [x, y, r] of ds) if (r > 0.002) { path.moveTo(x + r, y); path.arc(x, y, r, 0, TAU); } return path; };

// ---- the big wave ---------------------------------------------------------------------------------------------------------------------
const OUTER = [[-0.4, -3.6], [-3.0, -3.3], [-5.0, -2.4], [-5.9, -0.6], [-5.2, 1.0], [-3.75, 1.92], [-2.25, 2.24], [-0.85, 2.30], [0.38, 1.94], [0.84, 1.10]];
const MIDDLE = [[2.6, -2.9], [0.0, -2.7], [-2.2, -2.1], [-3.55, -0.9], [-3.62, 0.38], [-2.80, 1.32], [-1.65, 1.86], [-0.52, 1.98], [0.36, 1.68], [0.79, 1.07]];
const INNER = [[4.8, -1.75], [2.4, -1.95], [0.25, -1.82], [-1.35, -1.25], [-2.12, -0.35], [-2.0, 0.52], [-1.32, 1.15], [-0.45, 1.42], [0.30, 1.36], [0.74, 1.04]];
const bigWave = (t) => new Loft([OUTER, MIDDLE.map((p, i) => [lerp(OUTER[i][0], p[0], 0.55), lerp(OUTER[i][1], p[1], 0.55)]), MIDDLE, MIDDLE.map((p, i) => [lerp(INNER[i][0], p[0], 0.45), lerp(INNER[i][1], p[1], 0.45)]), INNER],
  (p, u, v) => { const k = smooth(0.35, 1, u); return [p[0] + 0.05 * k * wob(t, 6, u * 0.7), p[1] + (0.02 + 0.05 * k) * wob(t, 6, u * 0.9 + 0.2) + 0.012 * wob(t, 14, u * 3 + v)]; });

function paintWave(pen, t) {
  const L = bigWave(t), N = 70, body = poly([...L.line(0, 0, 1, N), ...L.line(1, 0, 1, N).reverse()]);
  pen.stroke(body, KEY, 0.045); pen.fill(body, pen.grad(0, 2.2, 0, -2.4, [[0, ink({ l: 0.8, d: 0.30 })], [0.35, ink({ l: 0.95, d: 0.42 })], [0.75, ink({ l: 1, d: 0.72 })], [1, ink({ l: 1, d: 1, k: 0.15 })]]));
  pen.clip(body, () => {
    // the hollow under the lip is the darkest water
    pen.fill(ribbon(L.line(0.97, 0.3, 1, 50), k => 0.42 * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.02))), ink({ l: 1, d: 1, k: 0.30 }));
    ribs(pen, L, t, { n: 24, u0: 0.02, u1: 0.99, seed: 11, flow: 9, dark: ink({ d: 1, l: 0.75, k: 0.04 }), pale: ink({ l: 0.55 }), white: PAPER, w: 0.165, seg: 60, line: 0.0095 });
    // torn lace sliding up the face
    const lace = new Path2D(), holes = new Path2D();
    const oval = (path, x, y, rx, ry, a) => { path.moveTo(x + Math.cos(a) * rx, y + Math.sin(a) * rx); path.ellipse(x, y, rx, ry, a, 0, TAU); };
    for (let i = 0; i < 84; i++) { const h = hash(i * 3 + 5), u = 0.10 + 0.62 * ((h + cyc(t, 3, 0)) % 1), v = 0.26 + 0.70 * hash(i * 5 + 2), e = Math.sin(Math.PI * (u - 0.10) / 0.62), p = L.at(u, v), a = L.dir(u, v), s = (0.03 + 0.12 * hash(i + 77) ** 2) * e; if (s < 0.010) continue;
      for (let j = 0; j < 7; j++) { const g = (n) => hash(i * 9 + j * 2.3 + n), q = (g(1) - 0.5) * s * 6, o = (g(2) - 0.5) * s * 1.5 * (1 - Math.abs(q) / (s * 4)), x = p[0] + Math.cos(a) * q - Math.sin(a) * o, y = p[1] + Math.sin(a) * q + Math.cos(a) * o, r = s * (0.16 + 0.5 * g(3) ** 2) * (1 - Math.abs(q) / (s * 4.5)); oval(lace, x, y, r * 2.1, r * 0.8, a); if (r > 0.018) oval(holes, x, y, r * 1.2, r * 0.36, a); } }
    pen.stroke(lace, KEY, 0.02); pen.fill(lace, PAPER); pen.fill(holes, ink({ l: 0.9, d: 0.5 }));
  });
  pen.fill(ribbon(L.line(1, 0.02, 0.98, 90), k => 0.026 + 0.012 * Math.sin(k * 23)), KEY);
  // back row of foam: cloud heads standing on the ridge, then the mantle whose claws hang over the face
  const mist = dots(drops(t, { n: 150, seed: 3, life: 1.5, r: 0.020, g: 1.1, from: h => L.at(0.46 + 0.52 * h, 0.02), vel: (h, a, b) => [0.15 + 0.7 * a, 0.35 + 0.85 * b] })); pen.stroke(mist, KEY, 0.012); pen.fill(mist, PAPER);
  crestFoam(pen, k => L.at(0.42 + 0.58 * k, 0.015), t, { n: 44, len: 0.21, curl: 1.9, seed: 21, flow: 60, side: -1, lean: 0.55 });
  const mantle = poly([...L.line(-0.01, 0.40, 0.965, 60), ...L.line(u => 0.20 + 0.10 * Math.sin(u * 17 + TAU * cyc(t, 6)) + 0.42 * smooth(0.72, 1, u) * (1 - smooth(0.93, 0.97, u) * 0.6), 0.40, 0.965, 60).reverse()]); pen.stroke(mantle, KEY, 0.03); pen.fill(mantle, PAPER);
  pen.clip(mantle, () => { const sh = new Path2D(); for (let i = 0; i < 70; i++) { const v = 0.02 + 0.3 * hash(i + 60), h = hash(i * 7), u = 0.42 + 0.5 * ((h + cyc(t, 4)) % 1); ribbon(L.line(v, u, Math.min(1, u + 0.10 + 0.08 * h), 12), k => 0.05 * Math.sin(Math.PI * k), sh); } pen.fill(sh, FOAM_L); const ln = new Path2D(); for (let i = 0; i < 130; i++) { const v = 0.02 + 0.4 * hash(i + 160), h = hash(i * 3.3), u = 0.42 + 0.5 * ((h + cyc(t, 4)) % 1); ribbon(L.line(v, u, Math.min(1, u + 0.05 + 0.08 * h), 10), k => 0.011 * Math.sin(Math.PI * k), ln); } pen.fill(ln, FOAM_LINE); });
  crestFoam(pen, k => L.at(0.40 + 0.59 * k, 0.24 + 0.05 * Math.sin(k * 11) + 0.42 * smooth(0.55, 1, k)), t, { n: 34, len: 0.40, curl: 2.1, seed: 51, flow: 45, side: 1, lean: 0.85, vary: 0.6, fingers: 4, lw: 0.012 });
  crestFoam(pen, k => L.at(0.82 + 0.18 * k, 0.15 + 0.83 * k), t, { n: 15, len: 0.42, curl: 2.0, seed: 71, flow: 30, side: 1, lean: 0.35, vary: 0.5, fingers: 4, lw: 0.012, env: k => 0.5 + 0.5 * Math.min(1, k * 4) * Math.min(1, (1 - k) * 4) });
  // the lip throws drops into the hollow
  const dr = dots(drops(t, { n: 80, seed: 9, life: 1.0, r: 0.032, g: 2.6, from: h => L.at(0.72 + 0.28 * h, 0.75), vel: (h, a, b) => [0.25 + 0.9 * a * h, 0.25 - 0.4 * b] })); pen.stroke(dr, KEY, 0.017); pen.fill(dr, PAPER);
}
/** A rolling swell: crest line (points), depth of the drawn water, foam row on top. */
function swell(pen, t, { crest, deep, seed, tone, n = 12, flow, foamLen, foamN, side = 1, w = 0.05, seg = 50, lift = 0.03 }) {
  const top = crest.map(p => p), low = crest.map(p => [p[0] - 0.25, p[1] - deep]), L = new Loft([top, crest.map(p => [p[0] - 0.05, p[1] - deep * 0.3]), crest.map(p => [p[0] - 0.13, p[1] - deep * 0.62]), low], (p, u, v) => [p[0] + 0.03 * wob(t, flow, u * 2), p[1] + lift * (1 - v * 0.6) * wob(t, flow, u * 1.6 + seed * 0.1)]);
  const body = poly([...L.line(0, 0, 1, 70), ...L.line(1, 0, 1, 30).reverse()]); pen.stroke(body, KEY, 0.028); pen.fill(body, tone);
  pen.clip(body, () => ribs(pen, L, t, { n, seed, flow, dark: ink({ d: 1, l: 0.8, k: 0.04 }), pale: ink({ l: 0.45 }), white: PAPER, w: w * 1.4, seg, line: 0.0075 }));
  crestFoam(pen, k => L.at(0.01 + 0.98 * k, 0.03), t, { n: foamN, len: foamLen, curl: 2.0, seed: seed + 5, flow: Math.round(foamN * 0.9), side, lean: 0.45, lw: Math.min(0.015, foamLen * 0.09) });
  const d = dots(drops(t, { n: 34, seed, life: 1.1, r: 0.015, g: 1.8, from: h => L.at(h, 0), vel: (h, a, b) => [side * 0.3 * a, 0.3 + 0.5 * b] })); pen.stroke(d, KEY, 0.012); pen.fill(d, PAPER);
  return L;
}
function boat(pen, x, y, a, s, t) {
  const c = Math.cos(a) * s, d = Math.sin(a) * s, T = (p) => [x + p[0] * c - p[1] * d, y + p[0] * d + p[1] * c], pl = (pts) => poly(pts.map(T)), rb = (pts, w, col, al) => pen.fill(ribbon(pts.map(T), typeof w === 'function' ? w : () => w), col, al);
  rb([[0.10, 0.10], [0.12, 0.55], [0.13, 0.86]], 0.022, KEY); // mast with a half-furled sail
  const sail = pl([[0.15, 0.82], [0.44, 0.74], [0.50, 0.50], [0.42, 0.26], [0.13, 0.24], [0.19, 0.5]]); pen.stroke(sail, KEY, 0.022); pen.fill(sail, ink({ o: 0.35 }));
  for (let i = 1; i < 6; i++) rb([[0.15, 0.24 + i * 0.1], [0.30, 0.22 + i * 0.1], [0.47 - Math.abs(i - 3) * 0.012, 0.25 + i * 0.09]], 0.008, KEY); for (let i = 0; i < 2; i++) { const st = pl([[0.17, 0.42 + i * 0.2], [0.49, 0.40 + i * 0.18], [0.48, 0.48 + i * 0.18], [0.18, 0.50 + i * 0.2]]); pen.fill(st, ink({ v: 0.95 }), 0.9); }
  const hull = pl([[-0.62, 0.22], [-0.42, 0.06], [-0.1, 0.0], [0.28, 0.02], [0.58, 0.14], [0.80, 0.34], [0.55, 0.0], [0.30, -0.12], [-0.12, -0.14], [-0.42, -0.08]]); pen.stroke(hull, KEY, 0.028); pen.fill(hull, ink({ o: 0.9, v: 0.28 }));
  for (let i = 0; i < 3; i++) rb([[-0.5 + i * 0.04, 0.09 - i * 0.045], [-0.1, -0.03 - i * 0.035], [0.3, -0.015 - i * 0.035], [0.62 - i * 0.05, 0.12 - i * 0.05]], 0.009, KEY);
  for (const [px, lean, col] of [[-0.30, 0.28, ink({ d: 0.95, l: 0.6 })], [-0.06, 0.38, ink({ g: 0.95 })], [0.60, -0.2, ink({ v: 0.95 })]]) { const b = 0.05 * wob(t, 18, px), y0 = px > 0.4 ? 0.12 : 0.02, man = pl([[px - 0.07, y0], [px + 0.07, y0], [px + 0.06 + lean * 0.2, y0 + 0.17 + b], [px - 0.02 + lean * 0.2, y0 + 0.19 + b]]); pen.stroke(man, KEY, 0.02); pen.fill(man, col); const h = new Path2D(), hp = T([px + 0.02 + lean * 0.25, y0 + 0.23 + b]); h.arc(hp[0], hp[1], 0.042 * s, 0, TAU); pen.stroke(h, KEY, 0.016); pen.fill(h, ink({ o: 0.4 })); const hat = pl([[px - 0.07 + lean * 0.25, y0 + 0.245 + b], [px + 0.02 + lean * 0.25, y0 + 0.31 + b], [px + 0.11 + lean * 0.25, y0 + 0.245 + b]]); pen.stroke(hat, KEY, 0.014); pen.fill(hat, ink({ o: 0.95 })); if (px < 0.4) rb([[px + 0.04, y0 + 0.14 + b], [px - 0.2, -0.02], [px - 0.36, -0.22 - b]], 0.014, KEY); }
  const lamp = new Path2D(), lp = T([0.72, 0.42]); lamp.ellipse(lp[0], lp[1], 0.03 * s, 0.042 * s, 0, 0, TAU); pen.stroke(lamp, KEY, 0.014); pen.fill(lamp, ink({ v: 0.7, o: 0.9 }));
}
function gulls(pen, t) {
  for (let i = 0; i < 9; i++) {
    const h = hash(i + 3), k = cyc(t, 1 + i % 2, h), x = -0.2 + 4.2 * hash(i * 5 + 1) + 0.35 * Math.sin(TAU * k), y = 0.95 + 1.05 * hash(i * 9 + 4) + 0.10 * Math.sin(TAU * k * 2), s = 0.10 + 0.10 * h, f = wob(t, 27 + i * 3, h) * 0.7 + 0.2, a = 0.25 * Math.cos(TAU * k);
    const T = (p) => [x + s * (p[0] * Math.cos(a) - p[1] * Math.sin(a)), y + s * (p[0] * Math.sin(a) + p[1] * Math.cos(a))], pts = (l) => l.map(T);
    const wing = (d) => poly(pts([[0.08 * d, 0.06], [0.5 * d, 0.22 + 0.5 * f], [1.15 * d, 0.10 + 0.75 * f], [1.65 * d, -0.12 + 0.7 * f], [1.0 * d, -0.02 + 0.45 * f], [0.45 * d, -0.06 + 0.2 * f], [0.05 * d, -0.12]]));
    const b = new Path2D(); const c = T([0, -0.02]); b.ellipse(c[0], c[1], s * 0.42, s * 0.15, a, 0, TAU); for (const q of [wing(-1), wing(1), b]) { pen.stroke(q, KEY, 0.013); pen.fill(q, PAPER); }
    for (const d of [-1, 1]) pen.fill(ribbon(pts([[1.05 * d, 0.06 + 0.7 * f], [1.35 * d, -0.02 + 0.72 * f], [1.65 * d, -0.12 + 0.7 * f]]), kk => s * 0.16 * Math.sin(Math.PI * Math.min(1, kk * 0.8 + 0.15))), KEY); pen.fill(poly(pts([[0.38, 0.02], [0.60, -0.03], [0.38, -0.07]])), ink({ v: 0.9, o: 0.5 }));
  }
}

// Clawd's line across the picture, local units: down the face of the big wave, through the trough, out along the last swell.
export const surfY = (x) => crv([[-5, 0.5], [-4, 0.12], [-3, -0.55], [-2, -1.18], [-1, -1.52], [0, -1.62], [1, -1.52], [2, -1.38], [3, -1.24], [4, -1.12], [5, -1.0]], (x + 5) / 10)[1];
const LAST = [[-4.4, -2.62], [-3.3, -2.46], [-2.2, -2.18], [-1.1, -1.92], [0, -1.80], [1.1, -1.70], [2.2, -1.52], [3.3, -1.28], [4.4, -1.08]];
/** On the left the plank runs on the big wave itself; further on the last swell heaves up and carries it: a hill that travels with it. */
const lastCrest = (x, bd) => { const y = (q) => crv(LAST, (q + 4.4) / 8.8)[1]; if (!bd) return y(x); const d = x - bd.x, w = d * bd.dir > 0 ? 1.05 : 1.55, g = Math.exp(-d * d / (w * w)); return y(x) + (bd.y - 0.06 + clamp(bd.slope, -0.8, 0.8) * d * Math.exp(-d * d) - y(clamp(bd.x, -4.3, 4.3))) * g * smooth(-3.0, -1.0, bd.x); };
function paintWater(pen, still, t, bd) {
  pen.reset(); pen.copy(still); gulls(pen, t);
  swell(pen, t, { crest: [[-1.8, -0.78], [-0.6, -0.62], [0.5, -0.74], [1.4, -0.50], [2.3, -0.78], [3.3, -0.92], [4.4, -0.86]], deep: 0.7, seed: 1, flow: 7, foamLen: 0.09, foamN: 56, n: 7, w: 0.036, tone: pen.grad(0, -0.5, 0, -1.3, [[0, ink({ l: 0.7, d: 0.18, v: 0.08 })], [1, ink({ l: 1, d: 0.6 })]]) });
  const bk = 0.05 * wob(t, 8, 0.1); boat(pen, 1.28, -0.66 + bk, 0.16 + 0.10 * wob(t, 8, 0.32), 0.62, t);
  swell(pen, t, { crest: [[-2.2, -1.2], [-1.0, -1.02], [0.2, -0.86], [1.2, -0.98], [2.2, -1.22], [3.2, -1.14], [4.5, -0.92]], deep: 0.9, seed: 2, flow: 8, foamLen: 0.17, foamN: 42, n: 9, w: 0.055, tone: pen.grad(0, -0.8, 0, -1.8, [[0, ink({ l: 0.85, d: 0.3 })], [1, ink({ l: 1, d: 0.8 })]]) });
  paintWave(pen, t);
  // the last swell, the one he rides out on
  swell(pen, t, { crest: Array.from({ length: 25 }, (_, i) => [-4.3 + i * 8.8 / 24, lastCrest(-4.3 + i * 8.8 / 24, bd)]), deep: 1.9, seed: 6, flow: 9, foamLen: 0.23, foamN: 40, n: 12, w: 0.11, lift: 0.035, tone: pen.grad(0, -1.2, 0, -2.5, [[0, ink({ l: 0.95, d: 0.4 })], [1, ink({ l: 1, d: 1, k: 0.25 })]]) });
}

/** The blocks printed over him: wake, the wash at his feet, spray, and foam in the very front. */
function paintOver(pen, t, pos) {
  pen.reset(); const WH = over(), K = over({ k: 1 }), LT = over({ l: 0.75 });
  const lay = (p, sh, ln, lw = 0.034) => { pen.stroke(p, K, lw); pen.fill(p, WH); if (sh) pen.fill(sh, LT); if (ln) pen.fill(ln, K); };
  if (pos) {
    const { x, y, dir, sp, slope } = pos, s = dir, m = heads(), k = clamp(sp / 5);
    // a long ragged wake behind, a bow wave in front, both hiding his soles
    const jit = k > 0.05 ? Math.floor(t * 12 + 0.01) : 0;   // the wash boils only while he rides
    for (let i = 0; i < 34; i++) { const h = hash(i + 2), q = i / 33, bx = x - s * (-1.02 + 3.6 * q * (0.35 + 0.65 * k)) + 0.05 * (hash(i + jit * 7) - 0.5), by = y - 0.15 + slope * (bx - x) * 0.92 + 0.09 * (hash(i + 50) - 0.5) - 0.05 * q, l = (0.08 + 0.30 * h * h) * (1 - 0.35 * q) * (0.85 + 0.3 * hash(i + jit * 3)) * (1 + 0.7 * k * Math.exp(-(((q - 0.12) / 0.12) ** 2))); if (q < 0.75) puff(bx, by - 0.03, 0.10 * (1 - q), 6, i % 6 + 40, m.next().main); foamHead(m, bx, by, 1.57 + s * (0.25 + 0.95 * hash(i + 8)), l, s * (1.5 + hash(i + 31)), i % 11 + 3 + jit % 3 * 11, 3 + (i % 3)); }
    if (k > 0.05) lay(dots(drops(t, { n: 90, seed: 33, life: 0.6, r: 0.034, g: 3.4, from: h => { const q = h < 0.42 ? 0.95 + 0.3 * h : -1.0 - 1.1 * (h - 0.42) * k, bx = x + s * q; return [bx, y - 0.02 + slope * (bx - x)]; }, vel: (h, a, b) => [h < 0.42 ? s * (0.2 + 0.9 * a) * k : -s * (0.3 + 1.6 * a) * k, 0.6 + 1.7 * b] })), null, null, 0.018); lay(m.M, m.S, m.L);
  }
  // foam lace right at the lower edge
  const f = heads(), fl = 36, lap = Math.floor(t * fl / DURATION + 1e-6), adv = cyc(t, fl);
  for (let i = 0; i < 38; i++) { const kx = (i + adv) / 37, id = (((i - lap) % fl) + fl) % fl, e = Math.min(1, kx * 8) * Math.min(1, (1.05 - kx) * 8), xx = -4.3 + 8.6 * kx, yy = -2.50 + 0.10 * Math.sin(xx * 1.7 + TAU * cyc(t, 6)) + 0.12 * smooth(0, 4, xx); if (e < 0.05) continue; puff(xx, yy, 0.12 * e, 6, id + 3, f.next().main); foamHead(f, xx, yy, 1.15 + 0.5 * hash(id + 5), e * (0.13 + 0.22 * hash(id + 60) ** 1.5), -2.0, id + 2, 4); }
  lay(f.M, f.S, f.L);
}

export async function create({ renderer, mascot }) {
  const press = new Press(renderer, { w: P.w, h: P.h, W, H });
  // the parts that never move are cut once
  const still = new Pen(P.w, P.h, W, H, 2, PAPER); paintStill(still);
  const cam = eyeCamera(P, EYE), scene = new THREE.Scene(), clawd = mascot?.create('print'); if (clawd) { scene.add(clawd.root); cutAtCanvas(clawd); }
  scene.add(new THREE.HemisphereLight(0xffe8cc, 0x5a6f94, 1.7)); const sun = new THREE.DirectionalLight(0xffc89a, 2.6); sun.position.set(P.x + 5, 4, 5); sun.target.position.set(P.x, -1, 0); scene.add(sun, sun.target);
  const board = mascot?.boardAt || boardAt; let last = null;
  const api = {
    size: [W, H],
    render(t, target) {
      t = ((t % DURATION) + DURATION) % DURATION; const td = Math.floor(t * 12 + 1e-4) / 12;
      const show = mascot && (mascot.near ? true : Math.abs(mascot.where(t).x - P.x) < 5.2);
      const b0 = board(t), b1 = board(t + 0.04), bd = { x: b0.x - P.x, y: b0.y - P.y, dir: b1.x < b0.x ? -1 : 1, slope: Math.abs(b1.x - b0.x) > 0.02 ? (b1.y - b0.y) / (b1.x - b0.x) : 0 }, ride = b0.ride ?? 0, pos = { x: bd.x, y: bd.y, dir: ride > 0.05 ? bd.dir : 1, sp: ride * Math.abs(b1.x - b0.x) / 0.04, slope: clamp(Math.tan(b0.angle || 0), -0.8, 0.8) };
      const key = ride > 0.02 ? t : td;   // drawn on twos; while he rides, the hill and the wake follow the plank on ones
      if (key !== last) { last = key; const p0 = performance.now(); paintWater(press.pen, still, td, bd); const p1 = performance.now(); paintOver(press.top, td, pos); press.charge(); api.prof = { water: Math.round(p1 - p0), over: Math.round(performance.now() - p1) }; }
      if (show) clawd.update(t); press.print(target, show ? scene : null, cam);   // his plank floats here even when he is away
    },
  };
  return api;
}
