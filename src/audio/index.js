// STILL LIFE soundtrack: 18 s, stereo, no samples, no randomness, no Web Audio. render() returns the same samples everywhere.
import { DURATION, BEATS as B } from '../timeline.js';
import { CUES as C } from './cues.js';
import { Stem, curve, db, filterLoop, makeRoom } from './dsp.js';
import { placeScore } from './score.js';
import { placeSfx } from './sfx.js';
import { loudness, master, truePeaks } from './master.js';

export const roomsOf = (sr) => ({
  museum: makeRoom(sr, { rt: 2.9, pre: 0.026, early: 10, spread: 0.075, earlyGain: 0.5, seed: 7001 }),                                                  // stone, height, night
  home: makeRoom(sr, { rt: 0.42, tilt: [1.1, 1, 0.6, 0.3], colour: [1, 1, 0.6, 0.25], pre: 0.004, early: 9, spread: 0.018, earlyGain: 1, seed: 7002 }), // panelled study
  wave: makeRoom(sr, { rt: 0.85, tilt: [0.6, 0.8, 1, 0.9], colour: [0.4, 0.8, 1, 0.8], pre: 0.03, early: 5, spread: 0.06, earlyGain: 0.5, seed: 7003 }), // open air, paper-thin
  mosaic: makeRoom(sr, { rt: 1.25, tilt: [0.7, 1, 1.1, 0.8], colour: [0.5, 0.9, 1, 0.9], pre: 0.009, early: 12, spread: 0.03, earlyGain: 1, seed: 7004 }), // small tiled chapel
  still: makeRoom(sr, { rt: 0.26, tilt: [1.2, 1, 0.7, 0.4], colour: [1, 0.9, 0.5, 0.2], pre: 0.002, early: 8, spread: 0.011, earlyGain: 1.2, seed: 7005 }), // pantry, cloth and wood
});
export const MIX = { music: db(-4), sfx: 1, target: -14, ceiling: -2.5 };
// music ducks under the lines of the hero: [start, end, dB]
const DUCK = [[B.growl - 0.02, B.growl + 0.62, -9], [B.nubOut - 0.02, 2.14, -4], [B.leaveHome - 0.1, 2.85, -4], [C.spill[0], C.spill[1], -5], [C.tiles[0][0], C.tiles[0][1], -4], [C.tiles[0][2], C.tiles[0][3], -4], [B.gobletLeavesCanvas, B.clang, -3], [B.run, B.backHome, -2], [C.burst, B.turnsOil + 0.05, -4], [B.grabOrange - 0.02, B.grabOrange + 0.3, -6], [B.bite - 0.04, B.bite + 0.26, -10], [B.growl2 - 0.02, B.growl2 + 0.42, -6]];

export function render({ sr = 48000, log = () => {} } = {}) {
  const N = Math.round(sr * DURATION), rooms = roomsOf(sr), before = new Stem(sr, N, rooms), after = new Stem(sr, N, rooms), relief = new Stem(sr, N, rooms), sfx = new Stem(sr, N, rooms);
  sfx.log = [];
  // three music stems, one per dead stop, so that no old reverb comes back when the next one starts
  placeScore({ sr, add: (x, t, ...a) => (t < B.clang - 0.01 || t > C.gulp ? before : t < B.exhale ? after : relief).add(x, t, ...a) }); log('score'); placeSfx(sfx); log('effects'); const [mL, mR] = before.render(rooms), [nL, nR] = after.render(rooms), [rL, rR] = relief.render(rooms), [fL, fR] = sfx.render(rooms); log('rooms');
  // the score stops dead at the clang and again when the whole wall stares at him, and holds its breath while the guard makes up his mind
  const gate = curve([[0, 1], [B.clang - 0.004, 1], [B.clang + 0.016, 0], [C.gulp, 0], [C.gulp + 0.05, 1]]), gate3 = curve([[B.beamGone, 0], [B.exhale, 1], [C.stare - 0.004, 1], [C.stare + 0.014, 0]]), gate2 = curve([[B.clang, 0], [B.torchOn, 1], [B.snapBack + 0.95, 1], [B.snapBack + 1.25, 0]]);
  const duck = (t) => { let d = 0; for (const [a0, b0, g] of DUCK) for (const w of [0, DURATION]) { const a = a0 - w, b = b0 - w, k = Math.min(1, Math.max(0, (t - a + 0.03) / 0.03)) * Math.min(1, Math.max(0, (b + 0.12 - t) / 0.12)); d = Math.min(d, g * k); } return db(d); };
  const L = new Float32Array(N), R = new Float32Array(N); for (let i = 0; i < N; i++) { const t = i / sr, g = MIX.music * duck(t), a = g * gate(t), b = g * gate2(t), c = g * gate3(t); mL[i] = mL[i] * a + nL[i] * b + rL[i] * c; mR[i] = mR[i] * a + nR[i] * b + rR[i] * c; L[i] = mL[i] + fL[i] * MIX.sfx; R[i] = mR[i] + fR[i] * MIX.sfx; }
  for (const x of [L, R]) { filterLoop(x, sr, 'hp', 38); const low = filterLoop(x.slice(), sr, 'lp', 170, 0.6); for (let i = 0; i < N; i++) x[i] -= 0.3 * low[i]; } const m = master(L, R, sr, MIX); log('master');
  return { sr, L: m.L, R: m.R, music: [mL, mR], sfx: [fL, fR], events: sfx.log, info: { rawLufs: m.raw, gainDb: m.gain, limiterDb: m.maxGR } };
}
export { loudness, truePeaks };
