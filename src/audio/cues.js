// When things sound. The film's beats come from timeline.js; the contacts between them (feet, plank, goblet, chewing) are the
// times at which src/mascot/acting.js (PATH, STEPS, TILE_WINDOWS), src/museum/goblet.js (bounces), src/museum/salon/living.js (sitters) and src/fx/*
// (strands, spill, ring, burst) do something. Retime both together; tools/render-audio.mjs warns when the tile windows or bounces differ.
import { BEATS as B, DURATION } from '../timeline.js';
export const BEAT = DURATION / 40;          // 0.45 s = 133.3 BPM, 40 beats per loop. Nearly every BEAT of the film sits on this grid.
const walk = (t0, t1, n) => Array.from({ length: n }, (_, i) => +(t0 + (i + 1) * (t1 - t0) / n).toFixed(4));   // landings of n half-steps
export const CUES = {
  growl: [B.growl, 0.62], growl2: [B.growl2, 0.42],
  homeSteps: walk(1.0, 1.36, 3), hand: 2.4, sillSteps: [2.37, 2.42, 2.54, 2.58], hops: [3.02, 3.58, 5.19, 6.7, 10.57, 11.17, 11.67],
  waveSill: 3.5, plank: 3.82, mosaicLand: 5.52, mosaicSteps: walk(5.62, 6.6, 8), stillLand: 6.99, stillSteps: [...walk(7.42, 7.82, 3), ...walk(8.5, 8.86, 3)],
  bounces: [[10.03, 0.5], [10.19, 0.32], [10.28, 0.18]], roll: [10.28, 11.8],                                       // goblet: [time, strength]
  raceSteps: [...walk(10.42, 10.54, 2), 10.83, ...walk(10.86, 11.1, 4), 11.32, 11.89, 12.01, 12.1],
  patter: Array.from({ length: Math.floor((B.backHome - B.run) / (BEAT / 8)) }, (_, i) => B.run + i * BEAT / 8),    // the cartoon scurry under the real steps
  strands: [1.52, 1.62, 1.74, 1.88, 2.02, 2.1], tearFree: Array.from({ length: 10 }, (_, i) => +(2.54 + 0.03 * i).toFixed(2)),   // a rope of paint snaps
  spill: [3.475, 3.92], tiles: [[5.2, 5.56, 6.70, 6.96], [10.72, 10.83, 11.16, 11.25], [11.80, 11.90, 99, 99.1]],            // [first on, last on, first off, last off]
  rings: [[5.485, 0.8], [10.8, 0.34]], strokes: [[6.76, 7.01], [13.25, 13.475]], burst: 13.055, tail: { tiles: [10.735, 11.3], spray: [11.2, 11.74], leaves: [10.5, 11.9] },
  sitters: [-17.75, -17.75, 18.35, -15.55, 14.65, 17.9, -11.9, -8.4, 1.5, 4.8, -5.15, 11.4, 8.1, -1.87], chandelier: -4.6,       // where they hang, wall x
  guardIn: [B.freeze + 0.12, B.freeze + 0.62, B.freeze + 1.1, B.freeze + 1.56, B.beamHits - 0.13], guardOut: [B.beamGone, B.beamGone + 0.6, B.beamGone + 1.17],
  door: B.torchOn + 0.06, doorClose: B.showOrange + 0.12,
  chews: [16.58, 16.69, 16.785], stare: 16.84, blink: 17.15, gulp: 17.35, away: [[17.417, -15.55], [17.458, -17.75], [17.458, -11.9], [17.5, -17.75], [17.5, -8.4], [17.542, -5.15]],   // caught in mid-chew
};
