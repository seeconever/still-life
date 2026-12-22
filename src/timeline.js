// STILL LIFE: the shared clock. Pure functions of t (seconds). Every module reads time, places and light from here.
export const FPS = 24, DURATION = 18, FRAMES = 432;

// Space: the gallery wall is the plane z = 0, the hall is z > 0, painted worlds live at z < 0. +x right, +y up. Floor y = -5.5.
// Clawd is 2 units wide everywhere (root scale 2). w, h = the visible canvas, centred on (x, y); the frame moulding is outside it.
export const FLOOR_Y = -5.5, CLAWD_SCALE = 2;
export const PAINTINGS = {
  home:   { x: -13.2, y: 0, w: 4.6, h: 4.8, frame: 0.65, medium: 'oil portrait, thick impasto' },
  wave:   { x: -5.4,  y: 0, w: 8.0, h: 5.0, frame: 0.50, medium: 'woodblock print' },
  mosaic: { x: 4.0,   y: 0, w: 7.0, h: 5.0, frame: 0.60, medium: 'gold-ground mosaic' },
  still:  { x: 12.6,  y: 0, w: 7.0, h: 5.0, frame: 0.70, medium: 'old-master still life' },
};
// Every painting is painted from one fixed eye, EYE units in front of its centre, with the frustum fitted to the canvas edge.
// So a point on z = 0 sits at the same place in the painted world and in the hall, and Clawd can cross the canvas without a jump.
export const EYE = 9;

// [t0, t1)
export const SHOTS = [
  { id: 's01_hungry',   t0: 0.0,  t1: 2.2 },   // home: belly growl, eyes slide right, a nub comes OUT of the canvas
  { id: 's02_out',      t0: 2.2,  t1: 3.8 },   // hall: climbs over the gilt frame, wide moonlit gallery, hops into the wave
  { id: 's03_wave',     t0: 3.8,  t1: 5.4 },   // surfs the wave as a woodblock print
  { id: 's04_mosaic',   t0: 5.4,  t1: 6.9 },   // tiptoes across as a gold mosaic, tiles rippling
  { id: 's05_still',    t0: 6.9,  t1: 9.4 },   // picks THE orange out of the pile, the pile trembles, the silver goblet tips
  { id: 's06_clang',    t0: 9.4,  t1: 10.4 },  // the goblet falls OUT of the painting onto the museum floor; torch beam swings in
  { id: 's07_race',     t0: 10.4, t1: 12.0 },  // fast track left along the wall, he flips style in every frame
  { id: 's08_caught',   t0: 12.0, t1: 13.4 },  // the beam lands on home: he stands frozen, but he is still MOSAIC. Beam drifts off.
  { id: 's09_double',   t0: 13.4, t1: 15.2 },  // the beam snaps back: oil again, noble pose, cheeks stuffed, orange behind his back
  { id: 's10_bite',     t0: 15.2, t1: 18.0 },  // dark, relief, one happy bite, belly growls, eyes slide right = frame 0
];
export const shotAt = (t) => SHOTS.find(s => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];

export const BEATS = {
  growl: 0.35, eyesRight: 0.8, nubOut: 1.35, leaveHome: 2.5, enterWave: 3.6, leaveWave: 5.25, enterMosaic: 5.45, leaveMosaic: 6.75,
  enterStill: 6.95, grabOrange: 8.1, pullOut: 8.5, gobletTip: 8.85, gobletLeavesCanvas: 9.4, clang: 9.75, torchOn: 10.0, freeze: 10.2, run: 10.45,
  backMosaic: 10.9, backWave: 11.35, backHome: 11.85, beamHits: 12.15, beamLeaves: 12.95, turnsOil: 13.25, snapBack: 13.45, beamGone: 14.95,
  exhale: 15.4, showOrange: 15.9, bite: 16.35, growl2: 17.55,
};

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const loopT = (t) => ((t % DURATION) + DURATION) % DURATION;

// Which look Clawd wears and where he is. look: 'oil' | 'print' | 'mosaic' | 'master' (painted) or 'paint' (real wet paint, in the hall)
const PLACES = [[0, 'home', 'oil'], [BEATS.leaveHome, 'hall', 'paint'], [BEATS.enterWave, 'wave', 'print'], [BEATS.leaveWave, 'hall', 'paint'],
  [BEATS.enterMosaic, 'mosaic', 'mosaic'], [BEATS.leaveMosaic, 'hall', 'paint'], [BEATS.enterStill, 'still', 'master'], [10.6, 'hall', 'paint'],
  [10.8, 'mosaic', 'mosaic'], [11.2, 'hall', 'paint'], [11.3, 'wave', 'print'], [11.7, 'hall', 'paint'], [11.85, 'home', 'mosaic'], [BEATS.turnsOil, 'home', 'oil']];
export function placeAt(t) { t = loopT(t); let r = PLACES[0]; for (const p of PLACES) if (t >= p[0]) r = p; return { since: r[0], place: r[1], look: r[2] }; }

// The guard's torch: aim point on the wall / floor, radius and strength 0..1. The guard is never seen.
const TORCH = [[9.95, 24, -5, 3.0, 0], [10.05, 22, -5, 3.0, 1], [10.4, 13, -4.6, 2.6, 1], [11.0, 9, -1, 2.6, 1], [11.6, -2, 0.2, 2.6, 1], [12.15, -13.0, 0, 2.7, 1],
  [12.9, -13.2, 0, 2.6, 1], [13.2, -8.6, -0.4, 2.7, 1], [13.38, -8.4, -0.4, 2.7, 1], [13.5, -13.2, 0.1, 2.5, 1], [14.85, -13.2, 0, 2.6, 1], [15.2, -7, -3, 3.2, 0.6], [15.45, -2, -5, 3.6, 0]];
export function torchAt(t) {
  t = loopT(t); if (t <= TORCH[0][0] || t >= TORCH[TORCH.length - 1][0]) return { x: 24, y: -5, r: 3, k: 0 };
  let i = 0; while (t >= TORCH[i + 1][0]) i++;
  const a = TORCH[i], b = TORCH[i + 1], k = smooth(a[0], b[0], t);
  return { x: lerp(a[1], b[1], k), y: lerp(a[2], b[2], k), r: lerp(a[3], b[3], k), k: lerp(a[4], b[4], k) };
}
// deterministic noise helpers (never Math.random / Date)
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
