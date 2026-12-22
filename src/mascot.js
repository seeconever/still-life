// Clawd, the hungry sitter: one rig, five looks, one performance.
//   const m = await createMascot(); const c = m.create('oil'); scene.add(c.root); c.update(t);
//   create(look, { orange = true, clip = true }): look = 'oil' | 'print' | 'mosaic' | 'master' (painted worlds) or 'paint' (real wet paint, in the hall).
//     root is a group in wall space (timeline.js); update(t) poses everything from the film time (pure, any order).
//     It carries what he carries: the picked orange (from ORANGE_PICK on, see orange.js) and, in 'print', his plank (it stays in the wave when he is away).
//     clip: painted looks draw only z < 0 and 'paint' only z > 0, so both halves meet on the canvas. c.setClip(0) shows him whole.
//   m.where(t) -> { x, y, z, place, look, crossing }: his ground point. crossing = he is (partly) on both sides of a canvas now:
//     draw 'paint' in the hall whenever where(t).z > -1.35, and the painting he belongs to whenever z < 1.35 (m.near(t, 'wave') tells which).
//   For things that fly around him: createBodySampler(), createTileSampler(), TILE_WINDOWS (see src/mascot/sampler.js). c.setTiled(1 | 0 | -1).
//   FOOTPRINTS, act, CONTACTS, orangeAt, boardAt are re-exported from src/mascot/acting.js.
import * as THREE from 'three';
import { loadClawd } from '../assets/clawd/clawd.js';
import { PAINTINGS, CLAWD_SCALE, placeAt, loopT, smooth, clamp } from './timeline.js';
import { act, rootAt, rigMatrix, boardAt, orangeAt, FOOTPRINTS, CONTACTS, FEET, ORANGE_PICK, legMatrix, tileWindow, TILE_WINDOWS } from './mascot/acting.js';
import { createBodySampler, createTileSampler } from './mascot/sampler.js';
import { dress } from './mascot/looks.js';
import { patch } from './mascot/glsl.js';
import { createPlank } from './mascot/plank.js';
import { createOrange } from './orange.js';
export { act, boardAt, orangeAt, FOOTPRINTS, CONTACTS, ORANGE_PICK, TILE_WINDOWS, createBodySampler, createTileSampler };

const S = CLAWD_SCALE, lift52 = new THREE.Matrix4().makeTranslation(0, 0.52, 0);
export function where(t) { const [x, y, z] = rootAt(t); return { x, y, z, ...placeAt(t), crossing: Math.abs(z) < 1.35 }; }
export function near(t, place) { const [x, , z] = rootAt(t), p = PAINTINGS[place]; return Math.abs(x - p.x) < p.w / 2 + 1.4 && z < 1.35; }

export async function createMascot({ instances = 8 } = {}) {
  const pool = await Promise.all(Array.from({ length: instances }, () => loadClawd()));
  return { where, near, create(look, { orange = true, clip = true } = {}) {
    const c = pool.pop(); if (!c) throw new Error('mascot: raise createMascot({ instances })');
    const d = dress(c, look), root = new THREE.Group(), N = c.nodes, rig = N.squash; root.name = 'Clawd_' + look; root.add(c.root); c.root.scale.setScalar(S);
    const side = look === 'paint' ? 1 : -1, setClip = (k) => { d.U.uClip.value = k; }; setClip(clip ? side : 0);
    const fruit = orange ? createOrange(look, { U: { ...d.U, uBlush: { value: 0 } } }) : null; if (fruit) root.add(fruit.root);
    const plank = look === 'print' ? createPlank(d.U) : null; if (plank) root.add(plank.root);
    const depth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), d.U, { key: 'depth' }); const armDepth = [1, 2].map(arm => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), d.U, { arm, key: 'depth' + arm })); root.traverse(o => { if (o.isInstancedMesh) o.castShadow = false; else if (o.isMesh) o.customDepthMaterial = o.userData.arm ? armDepth[o.userData.arm - 1] : depth; });
    const legs = FEET.map(f => N['leg_' + f]), arms = [N.arm_L, N.arm_R]; legs.forEach(l => { l.matrixAutoUpdate = false; });
    const W = new THREE.Matrix4(), inv = new THREE.Matrix4(); N.nub_L.position.set(0, 0, 0); N.nub_R.position.set(0, 0, 0);
    const setTiled = (k) => { d.U.uCover.value = k; };   // 1 = all tiles on, 0 = none, -1 = by the film time (TILE_WINDOWS)
    return { root, look, clawd: c, setClip, setTiled, update(t) {
      t = loopT(t); const a = act(t), f = a.face, U = d.U;
      c.root.position.set(...a.root); c.setEmotion(f.emotion); c.pose({ squash: a.squash, lean: a.lean, turn: a.turn, tilt: a.tilt, blink: f.blink, lookX: f.lookX, lookY: f.lookY });
      inv.copy(a.M).invert();
      // legs: hip fixed in the body, sole flat on the ground it stands on
      legs.forEach((l, i) => { l.matrix.multiplyMatrices(inv, legMatrix(a, i, W)); l.matrixWorldNeedsUpdate = true; });
      // arms: the shader bends the tube shoulder -> elbow -> hand
      [a.armL, a.armR].forEach((q, i) => { const o = arms[i].position; d.U.uElbow.value[i].copy(q.elbow).applyMatrix4(inv).sub(o); d.U.uHand.value[i].copy(q.tip).applyMatrix4(inv).sub(o); });
      // face extras: cheeks push the mouth, white eyes look with their dots, no sticker blush (it is painted into the skin)
      U.uTime.value = t; U.uCheek.value.set(a.cheeks[0], a.cheeks[1]); U.uBelly.value = a.belly;
      const bl = N.blush_L.visible ? 1 : 0; for (const b of d.hideBlush) b.visible = false; U.uBlush.value = Math.max(bl, 0.9 * clamp(Math.max(...a.cheeks)));
      const far = f.emotion === 'caught' ? 0.8 : 1; for (const s of ['L', 'R']) { const o = N['eyeWhite_' + s + '_dot']; o.position.x = clamp(f.lookX, -1.6, 1.6) * 0.022 * far; o.position.y = clamp(f.lookY, -1.6, 1.6) * 0.026 * far; o.scale.setScalar(far < 1 ? 1.55 : 1); }
      U.uBody.value.copy(a.M).multiply(lift52); U.uBodyInv.value.copy(U.uBody.value).invert(); U.uPuff.value = clamp(Math.max(...a.cheeks));
      if (a.chew) { for (const n of ['mouth_line', 'mouth_fill']) { N[n].position.x += a.chew * 0.013; N[n].scale.y *= 1 - 0.25 * Math.abs(a.chew); } }
      d.leaf.visible = a.leaf > 0.02; if (d.leaf.visible) { const m = N.mouth_line.position; d.leaf.position.set(m.x + 0.045 - 0.075 * (1 - a.leaf), m.y - 0.002, 0.012); d.leaf.rotation.set(0.45, 0.1, -1.25 + 0.12 * Math.sin(t * 30) * (a.leaf < 0.99 ? 1 : 0)); d.leaf.scale.setScalar(0.16 * (0.25 + 0.75 * a.leaf)); }
      // tiles: they shiver as he moves; the dog-shake throws them off and the oil is underneath
      const w = d.W, sp = Math.hypot(...rootAt(t + 0.02).map((q, i) => q - rootAt(t - 0.02)[i])) / 0.04, fly = t - 13.06;
      w.uRipple.value = 0.10 + 0.55 * clamp(sp / 5) + 0.9 * a.shake + (t > 12.1 && t < 13 ? -0.07 + 0.25 * smooth(12.84, 12.98, t) : 0); w.uFly.value = Math.max(0, fly); w.uFlyOn.value = t > 13.06 && t < 13.9 ? 1 : 0; w.uBare.value = smooth(13.1, 13.24, t);
      const win = tileWindow(t); if (win) d.U.uWin.value.set(...win); else d.U.uWin.value.set(90, 90.1, 99, 99.1);
      for (const m of d.fly) m.visible = t > 13.2 && t < 13.8; for (const m of d.shell) m.visible = !!win && t < 13;
      if (fruit) { const o = a.orange; fruit.U.uTime.value = t; fruit.set({ ...o, visible: o.visible && !o.inPile }); }
      plank?.update(t);
    } };
  } };
}
