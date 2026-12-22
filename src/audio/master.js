// Mastering on the loop: BS.1770 loudness, a 4x-oversampled true-peak limiter whose look-ahead and release also wrap around.
const biq = (x, [b0, b1, b2, a1, a2]) => { const o = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let lap = 0; lap < 2; lap++) for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; o[i] = y; } return o; };
function kCoef(sr) { // ITU-R BS.1770 K-weighting for any sample rate
  let K = Math.tan(Math.PI * 1681.974450955533 / sr); const Q = 0.7071752369554196, Vh = Math.pow(10, 3.999843853973347 / 20), Vb = Math.pow(Vh, 0.4996667741545416), a0 = 1 + K / Q + K * K;
  const s = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  K = Math.tan(Math.PI * 38.13547087602444 / sr); const q = 0.5003270373238773, d = 1 + K / q + K * K; return [s, [1, -2, 1, 2 * (K * K - 1) / d, (1 - K / q + K * K) / d]];
}
/** Momentary loudness (400 ms, 100 ms hop) and gated integrated loudness. */
export function loudness(L, R, sr) {
  const [s, h] = kCoef(sr), l = biq(biq(L, s), h), r = biq(biq(R, s), h), w = Math.round(0.4 * sr), hop = Math.round(0.1 * sr), e = [];
  for (let i = 0; i + w <= l.length; i += hop) { let q = 0; for (let k = i; k < i + w; k++) q += l[k] * l[k] + r[k] * r[k]; e.push(q / w); }
  const lu = (x) => -0.691 + 10 * Math.log10(x + 1e-12), mean = (a) => a.reduce((p, c) => p + c, 0) / Math.max(1, a.length), a = e.filter(x => lu(x) > -70), g = lu(mean(a)) - 10; return { I: lu(mean(a.filter(x => lu(x) > g))), M: e.map(lu) };
}
const TAPS = 12, FIR = [1, 2, 3].map(p => { const c = []; for (let i = -TAPS + 1; i <= TAPS; i++) { const x = i - p / 4, w = 0.5 + 0.5 * Math.cos(Math.PI * x / (TAPS + 0.5)); c.push(Math.sin(Math.PI * x) / (Math.PI * x) * w); } return c; });
/** Per-sample inter-sample peak of a loop. */
export function truePeaks(x) { const n = x.length, o = new Float32Array(n); for (let i = 0; i < n; i++) { let m = Math.max(Math.abs(x[i]), Math.abs(x[(i + 1) % n])); for (const c of FIR) { let v = 0; for (let k = 0; k < c.length; k++) v += c[k] * x[(i - TAPS + 1 + k + n) % n]; m = Math.max(m, Math.abs(v)); } o[i] = m; } return o; }
export function limit(L, R, sr, ceil, release = 0.09) {
  const n = L.length, a = truePeaks(L), b = truePeaks(R), W = Math.round(0.002 * sr), g = new Float32Array(n), t = new Float32Array(n), q = new Int32Array(n * 2 + W * 4); for (let i = 0; i < n; i++) t[i] = Math.min(1, ceil / Math.max(a[i], b[i], 1e-9));
  let h = 0, e = 0; for (let j = 0; j < n + 2 * W; j++) { while (e > h && t[q[e - 1] % n] >= t[j % n]) e--; q[e++] = j; while (q[h] < j - 2 * W) h++; if (j >= 2 * W) g[(j - W) % n] = t[q[h] % n]; }      // minimum over +-W
  const rel = 1 - Math.exp(-1 / (release * sr)); let y = 1; for (let lap = 0; lap < 2; lap++) for (let i = 0; i < n; i++) { y = Math.min(g[i], y + (1 - y) * rel); t[i] = y; }
  const oL = new Float32Array(n), oR = new Float32Array(n); let s = 0, low = 1; for (let k = -W; k < W; k++) s += t[(k + n) % n]; for (let i = 0; i < n; i++) { s += t[(i + W) % n]; const k = Math.min(1, s / (2 * W + 1)); oL[i] = L[i] * k; oR[i] = R[i] * k; if (k < low) low = k; s -= t[(i - W + n) % n]; } return { L: oL, R: oR, maxGR: 20 * Math.log10(low) };
}
export function master(L, R, sr, { target = -14, ceiling = -2.5 } = {}) {
  const raw = loudness(L, R, sr).I; let g = target - raw, o; for (let i = 0; i < 6; i++) { const k = Math.pow(10, g / 20); o = limit(L.map(v => v * k), R.map(v => v * k), sr, Math.pow(10, ceiling / 20)); const I = loudness(o.L, o.R, sr).I; if (Math.abs(I - target) < 0.02) break; g += target - I; }
  return { ...o, raw, gain: g };
}
