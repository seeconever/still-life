// Small DSP kit: plain JavaScript on Float32Array, no Web Audio, so Node and the browser render bit-identical sound.
// Everything lives on a circle of DURATION seconds: a voice, a filter or a reverb tail that passes the end re-enters at the start.
import { rng } from '../timeline.js';
export const TAU = Math.PI * 2;
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const db = (x) => Math.pow(10, x / 20);
export const buf = (sr, dur) => new Float32Array(Math.max(1, Math.round(sr * dur)));
export const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Piecewise-linear curve through [[t, v], ...] */
export function curve(pts) { return (t) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return pts[pts.length - 1][1]; }; }
export function noise(n, seed) { const r = rng(seed), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r() * 2 - 1; return o; }

/** Topology-preserving state-variable filter, safe to sweep every sample. */
export class SVF {
  constructor(sr, f = 1000, q = 0.707) { this.sr = sr; this.a = 0; this.b = 0; this.set(f, q); }
  set(f, q = this.q) { this.q = q; const g = Math.tan(Math.PI * Math.min(f, this.sr * 0.45) / this.sr), k = 1 / q; this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2; return this; }
  run(x) { const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.lp = v2; this.bp = v1 * this.k; this.hp = x - this.k * v1 - v2; return v2; }
}
export function filter(x, sr, type, f, q = 0.707) { const s = new SVF(sr, f, q); for (let i = 0; i < x.length; i++) { s.run(x[i]); x[i] = s[type]; } return x; }
/** The same on a loop: one lap to warm up, one lap to write. */
export function filterLoop(x, sr, type, f, q = 0.707) { const s = new SVF(sr, f, q); for (let i = 0; i < x.length; i++) s.run(x[i]); for (let i = 0; i < x.length; i++) { s.run(x[i]); x[i] = s[type]; } return x; }
/** Body: the dry signal plus a few parallel resonances [[f, q, gain], ...] */
export function body(x, sr, res, dry = 0.5) { const fs = res.map(([f, q, g]) => [new SVF(sr, f, q), g]); for (let i = 0; i < x.length; i++) { const v = x[i]; let o = v * dry; for (const [s, g] of fs) { s.run(v); o += s.bp * g; } x[i] = o; } return x; }
export function fades(x, sr, a = 0.0005, r = 0.01) { const na = Math.min(x.length, Math.round(a * sr)), nr = Math.min(x.length, Math.round(r * sr)); for (let i = 0; i < na; i++) x[i] *= i / na; for (let i = 0; i < nr; i++) x[x.length - 1 - i] *= i / nr; return x; }
export function norm(x, peak = 1) { let m = 1e-9; for (const v of x) { const a = Math.abs(v); if (a > m) m = a; } const g = peak / m; for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
export function mixInto(d, s, at, g = 1) { for (let i = 0; i < s.length; i++) { const k = at + i; if (k >= 0 && k < d.length) d[k] += s[i] * g; } return d; }
/** Sum of decaying sines [[freq, amp, t60], ...]: anything struck. */
export function modal(sr, dur, modes, seed = 1) {
  const o = buf(sr, dur), r = rng(seed);
  for (const [f, a, t60] of modes) { if (f > sr * 0.45) continue; const w = TAU * f / sr, d = Math.pow(10, -3 / (t60 * sr)), c = 2 * d * Math.cos(w), d2 = d * d, ph = r() * TAU; let y1 = a * Math.sin(ph - w) / d, y2 = a * Math.sin(ph - 2 * w) / d2; for (let i = 0; i < o.length; i++) { const y = c * y1 - d2 * y2; o[i] += y; y2 = y1; y1 = y; } }
  return o;
}

/** In-place radix-2 complex FFT. */
export function fft(re, im, inv = false) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  const tab = twiddle(n);
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, st = n / len;
    for (let i = 0; i < n; i += len) for (let k = 0, t = 0; k < h; k++, t += st) { const wr = tab.c[t], wi = inv ? tab.s[t] : -tab.s[t], a = i + k, b = a + h, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
const TW = new Map();
function twiddle(n) { let t = TW.get(n); if (!t) { t = { c: new Float64Array(n / 2), s: new Float64Array(n / 2) }; for (let i = 0; i < n / 2; i++) { t.c[i] = Math.cos(TAU * i / n); t.s[i] = Math.sin(TAU * i / n); } TW.set(n, t); } return t; }

/** Stereo impulse response of a room: early taps, then noise whose bands die at their own speed. */
export function makeRoom(sr, { rt, tilt = [1.15, 1, 0.7, 0.35], colour = [1, 1, 0.8, 0.4], pre = 0.005, early = 8, spread = 0.03, earlyGain = 0.6, seed }) {
  const len = Math.min(3.7, rt * 1.25 + pre), out = [];
  for (let ch = 0; ch < 2; ch++) {
    const o = buf(sr, len), n0 = Math.round(pre * sr);
    [[0, 250], [250, 1200], [1200, 4500], [4500, 0]].forEach(([lo, hi], b) => {
      const x = noise(o.length - n0, seed + ch * 101 + b * 7); if (lo) filter(x, sr, 'hp', lo); if (hi) filter(x, sr, 'lp', hi);
      let e = 0; for (const v of x) e += v * v; const g = colour[b] / Math.sqrt(e / x.length), k = -6.9078 / (rt * tilt[b] * sr);
      for (let i = 0; i < x.length; i++) o[n0 + i] += x[i] * g * Math.exp(k * i) * (1 - Math.exp(-i / (0.004 * sr + 0.05 * spread * sr)));
    });
    let e = 0; for (const v of o) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < o.length; i++) o[i] *= g;
    const r = rng(seed + 900 + ch); for (let i = 0; i < early; i++) { const t = pre * 0.5 + spread * (i + r()) / early, a = earlyGain * Math.pow(0.8, i) * (r() < 0.5 ? -1 : 1) / Math.sqrt(early); o[Math.min(o.length - 1, Math.round(t * sr))] += a; }
    fades(o, sr, 0, len * 0.15); out.push(o);
  }
  return out;
}
/** Mono loop through a stereo room; the tail wraps around the loop. */
export function convolveLoop(x, [hl, hr], N) {
  let n = 1; while (n < N + hl.length) n <<= 1;
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n); ar.set(x); br.set(hl); bi.set(hr); fft(ar, ai); fft(br, bi);
  for (let i = 0; i < n; i++) { const r = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = r; }
  fft(ar, ai, true); const L = new Float32Array(N), R = new Float32Array(N); for (let i = 0; i < N + hl.length; i++) { L[i % N] += ar[i]; R[i % N] += ai[i]; } return [L, R];
}

/** A stem: stereo dry signal + one mono send per room. */
export class Stem {
  constructor(sr, N, rooms) { this.sr = sr; this.N = N; this.L = new Float32Array(N); this.R = new Float32Array(N); this.send = Object.fromEntries(Object.keys(rooms).map(k => [k, new Float32Array(N)])); }
  /** add(sound, t, gain, pan -1..1, { room: amount }, dry); pan may be [from, to] for a moving sound. */
  add(x, t, gain = 1, pan = 0, send = {}, dry = 1) {
    this.log?.push({ x, t, gain }); const { N, L, R } = this, at = Math.round(t * this.sr), n = x.length, p0 = Array.isArray(pan) ? pan[0] : pan, p1 = Array.isArray(pan) ? pan[1] : pan, ss = Object.entries(send).map(([k, g]) => [this.send[k], g * gain]);
    for (let i = 0; i < n; i++) { const k = (((at + i) % N) + N) % N, v = x[i], a = (p0 + (p1 - p0) * i / n + 1) * Math.PI / 4; L[k] += v * gain * dry * Math.cos(a) * 1.2; R[k] += v * gain * dry * Math.sin(a) * 1.2; for (const [s, g] of ss) s[k] += v * g; }
  }
  render(rooms) { const L = this.L.slice(), R = this.R.slice(); for (const k in rooms) { if (!this.send[k].some(v => v !== 0)) continue; const [l, r] = convolveLoop(this.send[k], rooms[k], this.N); for (let i = 0; i < this.N; i++) { L[i] += l[i]; R[i] += r[i]; } } return [L, R]; }
}
