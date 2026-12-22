// The little orchestra. Every function returns one mono note, peak 1. f = Hz, dur = seconds until the note is damped.
import { TAU, SVF, body, buf, fades, filter, mixInto, modal, noise, norm, sstep } from './dsp.js';
import { rng } from '../timeline.js';

/** Plucked string (Karplus-Strong, cubic interpolation). bend(t) returns a pitch factor. */
export function pluck(sr, f, dur, { t60 = 1, bright = 0.5, damp = 0.3, pick = 0.2, tail = 0.06, seed = 1, bend = null } = {}) {
  const n = Math.round((dur + tail) * sr), o = new Float32Array(n), per = sr / f, M = Math.ceil(per * 1.3) + 8, d = new Float32Array(M);
  const ex = noise(Math.round(per), seed), P = ex.length; for (let i = 0; i < P; i++) { const u = i / P; ex[i] = ex[i] * 0.5 + (u < pick ? u / pick : (1 - u) / (1 - pick)) * 2 - 1; }
  filter(ex, sr, 'lp', 400 + 11000 * bright * bright); let mean = 0; for (const v of ex) mean += v / P;
  const pk = Math.max(1, Math.round(P * pick)); let w = 0, lp = 0; const rho = Math.pow(10, -3 / (f * t60)), rel = Math.pow(10, -3 / (f * 0.05));
  for (let i = 0; i < n; i++) {
    const p = (bend ? per / bend(i / sr) : per) - damp, rd = w - p + M * 2, k = Math.floor(rd), u = rd - k, a = d[(k - 1) % M], b = d[k % M], c = d[(k + 1) % M], e = d[(k + 2) % M];
    const s = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a)));
    const y = ((1 - damp) * s + damp * lp) * (i < dur * sr ? rho : rel); lp = s;
    const x = y + (i < P ? ex[i] - mean : 0) - (i >= pk && i < P + pk ? 0.7 * ((ex[i - pk] ?? mean) - mean) : 0);
    d[w % M] = x; w = (w + 1) % M; o[i] = x;
  }
  filter(o, sr, 'hp', Math.min(60, f * 0.6)); return norm(fades(o, sr, 0.0008, 0.02));
}
const CELLO = [[115, 3, 0.7], [230, 4, 0.7], [470, 3, 0.45], [1100, 2, 0.3]], VIOLIN = [[285, 5, 0.6], [460, 5, 0.7], [780, 3, 0.4], [2300, 1.5, 0.35]], LUTE = [[130, 4, 0.6], [260, 4, 0.5], [620, 3, 0.4], [1500, 2, 0.35]];
export const pizz = (sr, f, dur, seed = 1) => { const low = f < 150, x = pluck(sr, f, dur, { t60: low ? 0.9 : 0.42, bright: low ? 0.5 : 0.55, damp: low ? 0.42 : 0.48, pick: 0.22, seed }); body(x, sr, low ? CELLO : VIOLIN, 0.6); mixInto(x, norm(modal(sr, 0.05, [[190, 1, 0.05], [410, 0.6, 0.03]], seed)), 0, 0.12); return norm(fades(x, sr, 0.001, 0.02)); };
export const harpsichord = (sr, f, dur, seed = 1) => { const o = dict => pluck(sr, dict.f, dur, { t60: 1.6, bright: 0.92, damp: 0.16, pick: 0.11, seed: dict.s }), a = o({ f, s: seed }), b = o({ f: f * 2.0015, s: seed + 5 }), c = o({ f: f * 1.0012, s: seed + 9 }); mixInto(a, b, 0, 0.45); mixInto(a, c, 0, 0.6); mixInto(a, norm(modal(sr, 0.03, [[2100, 1, 0.02], [3700, 0.7, 0.012]], seed)), 0, 0.15); return norm(body(a, sr, [[330, 3, 0.4], [900, 2, 0.3]], 0.8)); };
export const lute = (sr, f, dur, seed = 1) => { const a = pluck(sr, f, dur, { t60: 1.3, bright: 0.62, damp: 0.3, pick: 0.3, seed }); mixInto(a, pluck(sr, f * 1.0014, dur, { t60: 1.1, bright: 0.6, damp: 0.32, pick: 0.24, seed: seed + 3 }), Math.round(sr * 0.004), 0.7); return norm(fades(body(a, sr, LUTE, 0.6), sr, 0.001, 0.02)); };
/** Koto: hard ivory pick, the pitch settles after the attack; press > 0 pushes the string up by that many semitones later in the note. */
export const koto = (sr, f, dur, seed = 1, press = 0) => norm(body(pluck(sr, f, dur, { t60: 1.8, bright: 0.85, damp: 0.24, pick: 0.13, seed, bend: (t) => 1 + 0.012 * Math.exp(-t / 0.03) + (press ? (Math.pow(2, press / 12) - 1) * sstep(0.12, 0.22, t) : 0) }), sr, [[210, 4, 0.5], [540, 4, 0.5], [1300, 2, 0.4]], 0.7));
export const celesta = (sr, f, seed = 1) => { const x = modal(sr, 1.5, [[f, 1, 1.4], [f * 1.002, 0.35, 1.2], [f * 2.0, 0.1, 0.7], [f * 4.02, 0.22, 0.45], [f * 6.3, 0.07, 0.12]], seed); mixInto(x, filter(noise(Math.round(sr * 0.012), seed), sr, 'bp', 2500, 1), 0, 0.12); return norm(fades(x, sr, 0.0015, 0.2)); };
/** Glass bell: wine-glass mode ratios in beating pairs. */
export const glass = (sr, f, seed = 1, t60 = 1.6) => { const m = []; [[1, 1, 1], [2.32, 0.42, 0.7], [4.25, 0.2, 0.45], [6.63, 0.08, 0.25]].forEach(([r, a, d]) => { m.push([f * r, a, t60 * d], [f * r * 1.0035, a * 0.6, t60 * d * 0.9]); }); return norm(fades(modal(sr, t60 * 0.95, m, seed), sr, 0.001, 0.2)); };

/** Bassoon: harmonics shaped by its two formants, with breath, vibrato and lip slides (glide(t) in semitones). */
export function bassoon(sr, f, dur, { seed = 1, att = 0.03, rel = 0.05, vib = 0.12, glide = null, wah = null } = {}) {
  const o = buf(sr, dur + rel), H = Math.min(40, Math.floor(6000 / f)), r = rng(seed), ph = new Float64Array(H).map(() => r() * TAU), am = new Float64Array(H), br = noise(o.length, seed + 3), bf = new SVF(sr, 900, 0.8); let p = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr, semi = (glide ? glide(t) : 0) + vib * sstep(0.1, 0.35, t) * Math.sin(TAU * 5.4 * t) - 0.35 * Math.exp(-t / 0.018), ff = f * Math.pow(2, semi / 12); p += TAU * ff / sr;
    const env = Math.min(1, t / att) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) : 1);
    if (i % 64 === 0) { const w = wah ? wah(t) : 1; for (let h = 0; h < H; h++) { const F = ff * (h + 1), g = Math.exp(-Math.pow((F - 470 * w) / 210, 2)) + 0.4 * Math.exp(-Math.pow((F - 1180 * w) / 320, 2)) + 0.14 * Math.exp(-Math.pow((F - 2700 * w) / 700, 2)); am[h] = (0.16 + g) / Math.pow(h + 1, 0.35) * (h > 12 ? 0.6 : 1) * Math.min(1, 0.4 + env); } }
    let v = 0; for (let h = 0; h < H; h++) v += am[h] * Math.sin(p * (h + 1) + ph[h] * 0.25); bf.run(br[i]); o[i] = (v + bf.bp * 0.12) * env * env;
  }
  return norm(o);
}
/** Bowed section: detuned saws, bow noise. trem = strokes per second (0 = sustained), cut = brightness in Hz. */
export function bowed(sr, f, dur, { seed = 1, att = 0.12, rel = 0.15, cut = 2600, trem = 0, voices = 4, swell = null } = {}) {
  const o = buf(sr, dur + rel), r = rng(seed), vs = Array.from({ length: voices }, (_, i) => ({ d: Math.pow(2, ((i - (voices - 1) / 2) * 7 + r() * 4 - 2) / 1200), p: r(), v: 4.6 + r() * 1.5, o: r() * TAU })), nz = noise(o.length, seed + 1), nf = new SVF(sr, 2600, 0.7), lp = new SVF(sr, cut, 0.6);
  for (let i = 0; i < o.length; i++) {
    const t = i / sr; let v = 0;
    for (const s of vs) { const dt = f * s.d * (1 + 0.0028 * Math.sin(TAU * s.v * t + s.o)) / sr; s.p += dt; if (s.p >= 1) s.p -= 1; let y = 2 * s.p - 1; if (s.p < dt) { const q = s.p / dt; y -= q + q - q * q - 1; } else if (s.p > 1 - dt) { const q = (s.p - 1) / dt; y -= q * q + q + q + 1; } v += y; }
    nf.run(nz[i]); const tr = trem ? 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(Math.PI * trem * t)), 0.7) : 1, env = Math.min(1, t / att) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) : 1);
    lp.run(v / voices + nf.bp * (trem ? 0.16 : 0.05)); o[i] = lp.lp * env * tr * (swell ? swell(t) : 1);
  }
  body(o, sr, f < 170 ? CELLO : VIOLIN, 0.7); return norm(filter(o, sr, 'hp', Math.min(90, f * 0.7)));
}
export const spicc = (sr, f, seed = 1) => bowed(sr, f, 0.045, { seed, att: 0.006, rel: 0.06, cut: 4200, voices: 3 });
/** Shakuhachi-like bamboo flute: breathy attack that scoops up from below, vibrato that grows late in the note. */
export function shaku(sr, f, dur, { seed = 1, scoop = 1.6, fall = 0 } = {}) {
  const o = buf(sr, dur + 0.12), nz = noise(o.length, seed), b1 = new SVF(sr, f, 9), b2 = new SVF(sr, f * 2.2, 1.2); let p = 0;
  for (let i = 0; i < o.length; i++) { const t = i / sr, vb = sstep(0.2, 0.6, t), semi = -scoop * Math.exp(-t / 0.05) + 0.35 * vb * Math.sin(TAU * 5.1 * t) - fall * sstep(dur - 0.18, dur + 0.1, t), ff = f * Math.pow(2, semi / 12); p += TAU * ff / sr;
    if (i % 32 === 0) b1.set(ff, 9); b1.run(nz[i]); b2.run(nz[i]); const env = Math.min(1, t / 0.045) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.12) : 1) * (1 + 0.18 * vb * Math.sin(TAU * 5.1 * t + 1)), chiff = Math.exp(-t / 0.03) * Math.min(1, t / 0.004);
    o[i] = (Math.sin(p) + 0.32 * Math.sin(2 * p + 0.4) + 0.14 * Math.sin(3 * p) + b1.bp * 0.8 + b2.bp * 0.16) * env + b2.bp * chiff * 0.9; }
  return norm(o);
}
export function taiko(sr, size = 1, seed = 1) {
  const o = buf(sr, 0.9), nz = noise(o.length, seed), bp = new SVF(sr, 1400, 0.8), f0 = 68 / size; let p = 0;
  for (let i = 0; i < o.length; i++) { const t = i / sr, f = f0 * (1 + 0.7 * Math.exp(-t / 0.028)); p += TAU * f / sr; bp.run(nz[i]); o[i] = Math.sin(p) * Math.exp(-t / (0.2 * size)) + 0.45 * Math.sin(p * 1.59 + 1) * Math.exp(-t / 0.1) + 0.3 * Math.sin(p * 2.9) * Math.exp(-t / 0.06) + 0.22 * Math.sin(p * 4.7) * Math.exp(-t / 0.035) + bp.bp * 0.6 * Math.exp(-t / 0.014); }
  return norm(fades(o, sr, 0.001, 0.1));
}
/** Brushed snare: 'tap' or a round 'swish'. */
export function brush(sr, kind = 'tap', seed = 1) { const d = kind === 'tap' ? 0.12 : 0.24, x = filter(filter(noise(Math.round(sr * d), seed), sr, 'hp', 1800), sr, 'lp', 7500); for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] *= kind === 'tap' ? Math.min(1, t / 0.002) * Math.exp(-t / 0.026) : Math.pow(Math.sin(Math.PI * t / d), 1.5); } return norm(x); }
