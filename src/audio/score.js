// The score: one sneaky theme in D minor, 40 beats of 0.45 s, re-orchestrated for every painting.
//   home harpsichord + strings | hall pizzicato, bassoon, celesta | wave koto, shakuhachi, taiko | mosaic glass bells
//   still life lute, then a rising tremolo whose last chord never comes: the goblet lands instead | torch low tremolo | chase | sting | cadence | warm turn home
import { mtof } from './dsp.js';
import { BEATS as B } from '../timeline.js';
import { BEAT } from './cues.js';
import * as I from './instruments.js';

export function placeScore(s) {
  const { sr } = s, at = (beat) => beat * BEAT; let id = 500; const sd = () => ++id;
  const HOME = { home: 0.32, museum: 0.04 }, HALL = { museum: 0.28 }, WAVE = { wave: 0.32 }, TILE = { mosaic: 0.4 }, STILL = { still: 0.3, museum: 0.03 };
  const pz = (t, m, g, pan = 0, r = HALL, d = 0.3) => s.add(I.pizz(sr, mtof(m), d, sd()), t, g, pan, r), hc = (t, m, d, g, pan = -0.1, r = HOME) => s.add(I.harpsichord(sr, mtof(m), d, sd()), t, g, pan, r);
  const bs = (t, m, d, g, o = {}, r = HALL, pan = -0.2) => s.add(I.bassoon(sr, mtof(m), d, { seed: sd(), ...o }), t, g, pan, r), ce = (t, m, g, pan = 0.35, r = HALL) => s.add(I.celesta(sr, mtof(m), sd()), t, g, pan, r);
  const bw = (t, m, d, g, o = {}, r = HALL, pan = 0) => s.add(I.bowed(sr, mtof(m), d, { seed: sd(), ...o }), t, g, pan, r), sp = (t, m, g, pan = 0, r = HALL) => s.add(I.spicc(sr, mtof(m), sd()), t, g, pan, r), br = (t, k, g, r = HALL) => s.add(I.brush(sr, k, sd()), t, g, 0.25, r);

  // beats 0-4, home: theme A on the harpsichord, tiptoe bass
  hc(at(0), 50, 0.5, 0.2); hc(at(0) + 0.012, 57, 0.5, 0.14); [[0, 62, 0.4], [1, 65, 0.4], [2, 69, 0.2], [2.5, 68, 0.2], [3, 69, 0.4]].forEach(([b, m, d]) => hc(at(b), m, d, 0.34));
  [38, 45, 38, 44].forEach((m, b) => pz(at(b), m, 0.42, -0.15, HOME)); [1, 3].forEach(b => { pz(at(b), 53, 0.16, 0.3, HOME); pz(at(b), 57, 0.16, 0.4, HOME); }); [0.5, 1.5, 2.5, 3.5].forEach(b => br(at(b), 'tap', 0.07, HOME));
  // beats 4-8, hall: theme B climbs out with him: pizzicato + bassoon, celesta for the moon
  [[4, 70], [4.5, 69], [5, 67], [5.5, 64], [6, 61], [7, 62]].forEach(([b, m]) => { pz(at(b), m, 0.42, 0.12); pz(at(b), m - 12, 0.24, -0.2); }); hc(at(4), 58, 0.4, 0.16);
  [[4, 46, 0.16], [4.5, 45, 0.16], [5, 43, 0.3], [6, 45, 0.16], [6.5, 49, 0.16], [7, 50, 0.22]].forEach(([b, m, d]) => bs(at(b), m, d, 0.34)); [43, 45, 45, 38].forEach((m, i) => pz(at(4 + i), m - (i === 0 ? 0 : 0), 0.4, -0.15));
  [[5.5, 81], [5.75, 84], [6, 88], [6.5, 85], [7, 86], [7.25, 81], [7.5, 77]].forEach(([b, m], i) => ce(at(b), m, 0.17 + 0.02 * (i % 2), 0.45 - 0.1 * (i % 3))); [4.5, 5.5, 6.5, 7.5].forEach(b => br(at(b), 'tap', 0.1)); [5, 7].forEach(b => br(at(b) - 0.06, 'swish', 0.1));
  // beats 8-12, wave: the theme bends into D-Eb-G-A-Bb
  [[8, 62, 0], [9, 63, 0], [10, 69, 0], [10.5, 67, 0], [11, 69, 1]].forEach(([b, m, p]) => { s.add(I.koto(sr, mtof(m), 0.8, sd(), p), at(b), 0.5, -0.25, WAVE); s.add(I.koto(sr, mtof(m + 12), 0.7, sd(), p), at(b) + 0.014, 0.24, -0.1, WAVE); });
  [70, 69, 67, 63, 62].forEach((m, i) => s.add(I.koto(sr, mtof(m), 0.5, sd()), at(11.5) + i * 0.034, 0.3, -0.3 + 0.12 * i, WAVE)); s.add(I.shaku(sr, mtof(81), 0.98, { seed: sd() }), at(8.5), 0.24, 0.3, WAVE); s.add(I.shaku(sr, mtof(79), 0.5, { seed: sd(), fall: 4 }), at(10.75), 0.22, 0.3, WAVE);
  [[8, 1.15, 0.8], [9, 0.8, 0.36], [9.5, 0.8, 0.42], [10, 1.15, 0.7], [10.75, 0.65, 0.3], [11, 0.8, 0.5], [11.25, 0.65, 0.36], [11.5, 1.15, 0.62]].forEach(([b, z, g]) => s.add(I.taiko(sr, z, sd()), at(b), g, 0.1, WAVE));
  // beats 12-15.3, mosaic: the same notes in glass
  [[12, 74], [13, 77], [14, 81], [14.5, 80], [15, 81]].forEach(([b, m]) => { s.add(I.glass(sr, mtof(m), sd(), 1.3), at(b), 0.32, 0.15, TILE); ce(at(b), m + 12, 0.1, -0.3, TILE); });
  [[12, 50], [12, 57], [13.5, 53], [13.5, 60]].forEach(([b, m]) => s.add(I.glass(sr, mtof(m + 12), sd(), 2.2), at(b), 0.15, -0.35, TILE)); [[12, 38], [13, 45], [14, 38], [15, 44]].forEach(([b, m]) => pz(at(b), m, 0.4, -0.1, TILE)); [12.5, 13.5, 14.5].forEach(b => br(at(b), 'tap', 0.07, TILE));
  // beats 15.5-21, still life: a lute, one careful note at a time
  [[15.5, 57], [16, 62], [16.5, 64], [17, 65], [18, 69]].forEach(([b, m]) => s.add(I.lute(sr, mtof(m), 0.42, sd()), at(b), 0.42, -0.15, STILL)); [[16, 50], [16, 57], [17, 45], [17, 53], [18, 41], [18, 60]].forEach(([b, m], i) => s.add(I.lute(sr, mtof(m), 0.6, sd()), at(b) + (i % 2) * 0.018, 0.19, 0.1, STILL));
  bs(at(16.5), 38, 0.14, 0.28, {}, STILL); bs(at(17.5), 41, 0.14, 0.28, {}, STILL);
  // the pile trembles: chromatic climb over the dominant, faster and faster, resolution refused
  const rise = B.clang - B.pullOut; [[57, 0.3], [61, 0.24], [64, 0.2]].forEach(([m, g], i) => s.add(I.bowed(sr, mtof(m), rise, { seed: sd(), att: 0.25, trem: 13 + i, cut: 3400, rel: 0.02, swell: (t) => 0.25 + 0.75 * Math.pow(t / rise, 1.6) }), B.pullOut, g, -0.4 + 0.4 * i, { still: 0.2, museum: 0.1 }));
  let t = B.pullOut + 0.05, m = 69, d = 0.2; while (t < B.clang - 0.05) { pz(t, m, 0.22 + 0.016 * (m - 69), 0.2, STILL, 0.12); m++; t += d; d = Math.max(0.06, d * 0.86); }
  // 9.75 clang: the music stem is cut here (see index.js)
  // torch: something low is awake
  bw(B.torchOn + 0.08, 38, B.beamHits - B.torchOn - 0.12, 0.2, { trem: 11, cut: 900, att: 0.3 }); bw(B.torchOn + 0.08, 44, B.run - B.torchOn, 0.12, { trem: 12, cut: 1100, att: 0.3 });
  // chase, 16ths from the first step: strings, then glass, koto + taiko, and into the harpsichord, following the frames he runs through
  const S16 = BEAT / 4; [74, 74, 77, 74, 81, 80, 81, 86, 82, 81, 79, 76].forEach((n, i) => { const x = B.run + i * S16, g = i % 2 ? 0.26 : 0.36; sp(x, n - 12, g, 0.4 - 0.07 * i);
    if (i >= 4 && i < 7) s.add(I.glass(sr, mtof(n + 12), sd(), 0.5), x, 0.3, 0.1, TILE); if (i >= 8 && i < 11) { s.add(I.koto(sr, mtof(n), 0.3, sd()), x, 0.42, -0.2, WAVE); s.add(I.taiko(sr, 0.7, sd()), x, 0.4, -0.1, WAVE); } if (i % 2 === 0) { pz(x, [38, 45, 38, 44, 43, 45][i / 2], 0.46, -0.1); bs(x, [50, 57, 50, 56, 55, 57][i / 2], 0.07, 0.24, { att: 0.012 }); } br(x, 'tap', i % 2 ? 0.08 : 0.13); });
  [81, 77, 74, 69].forEach((n, i) => hc(B.backHome - 0.09 + i * 0.03, n, 0.12, 0.26));
  // caught as a mosaic: a stab, a shiver of glass, and the bassoon says uh-oh
  [[38, 0.5], [50, 0.34], [56, 0.34], [59, 0.32], [65, 0.32], [74, 0.26]].forEach(([n, g], i) => { bw(B.beamHits, n, 0.13, g, { att: 0.005, rel: 0.12, cut: 4600 }, HALL, -0.5 + 0.2 * i); pz(B.beamHits, n, g * 0.8, 0.4 - 0.15 * i); }); [80, 83, 86].forEach((n, i) => s.add(I.glass(sr, mtof(n), sd(), 1), B.beamHits + i * 0.02, 0.24, 0.3 - 0.3 * i, TILE)); s.add(I.taiko(sr, 1.1, sd()), B.beamHits, 0.5, 0, HALL);
  const uh = (x, n, d, drop) => bs(x, n, d, 0.44, { glide: (u) => -drop * Math.pow(u / d, 2), wah: (u) => 0.65 + 0.7 * Math.sin(Math.PI * Math.min(1, u / d)), vib: 0.05 }, HALL, 0); uh(B.beamHits + 0.32, 51, 0.15, 0.5); uh(B.beamHits + 0.53, 50, 0.3, 1.6);
  bw(B.beamHits + 0.2, 80, B.turnsOil - B.beamHits - 0.25, 0.1, { trem: 14, cut: 3800, att: 0.3 }, HALL, 0.4);
  for (let i = 0; i < 8; i++) ce(B.turnsOil + i * 0.024, [74, 76, 77, 79, 81, 83, 85, 86][i], 0.12 + 0.01 * i, -0.4 + 0.1 * i, HOME);
  // the noble pose: IV - V - I, very small, very proper, with the trill of a gentleman
  [[0, [43, 58, 62, 67], 0.17], [0.225, [45, 57, 61, 67], 0.2], [0.45, [38, 57, 62, 66, 69], 0.62]].forEach(([x, ch, d], j) => ch.forEach((n, i) => { hc(B.snapBack + x + i * (j === 2 ? 0.022 : 0.006), n, d, i ? 0.24 : 0.3, -0.25 + 0.12 * i); if (i) bw(B.snapBack + x, n, d * 0.75, 0.15, { att: 0.02, rel: 0.1 }, HOME, 0.4 - 0.2 * i); })); [76, 74, 76, 74, 73].forEach((n, i) => hc(B.snapBack + 0.225 + i * 0.043, n, 0.05, 0.22)); hc(B.snapBack + 0.45, 74, 0.6, 0.34);
  // warm: F - Bb, the theme in the major, cut in mid-phrase when the wall stares at him; the dominant after the gulp falls back into bar one
  const W = { home: 0.3, museum: 0.12 };
  [[35, 2, [41, 53, 57, 60, 65]], [37, 1, [46, 53, 58, 62]], [39, 1, [45, 55, 57, 61, 64]]].forEach(([b, n, ch]) => { ch.forEach((x, i) => bw(at(b), x, n * BEAT - 0.03, i ? 0.17 : 0.22, { att: 0.07, rel: 0.2, cut: 2000 }, W, -0.5 + 0.25 * i)); pz(at(b), ch[0], 0.42, -0.1, W); });
  [[35, 57, 0.18], [35.5, 60, 0.18], [36, 65, 0.36], [37, 65, 0.18], [39, 61, 0.36]].forEach(([b, n, d]) => bs(at(b), n - 0, d, 0.28, {}, W)); [[35.25, 77], [35.5, 81], [35.75, 84], [37, 82], [37.25, 86], [39, 73], [39.5, 76]].forEach(([b, n], i) => ce(at(b), n, 0.17, i % 2 ? 0.45 : 0.15, W));
  pz(at(39.5), 49, 0.36, -0.1, W); hc(at(39), 57, 0.35, 0.16); hc(at(39.5), 61, 0.2, 0.24); hc(at(39.75), 64, 0.1, 0.2); [35.5, 39.5].forEach(b => br(at(b), 'tap', 0.08, W)); br(at(37) - 0.06, 'swish', 0.09, W);
}
