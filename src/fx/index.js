// Physical matter that crosses the canvas in every transition. A pure function of t.
//   const fx = await create({ THREE, renderer, mascot }); scene.add(fx.group); fx.update(t);
//   fx.shake(t) -> { x, y, rot } for the camera; fx.bulge(t) -> { painting, x, y, amount } | null; applyBulge(hall.canvases, fx.bulge(t)) does the bending
import * as T3 from 'three';
import { createSpill } from './spill.js';
import { createTiles } from './tiles.js';
import { createStrokes, bulgeAt } from './strokes.js';
import { createSkin, SKIN_U } from './skin.js';
import { createShock, shakeAt } from './shock.js';
export async function create({ THREE = T3, mascot } = {}) {
  const group = new THREE.Group(); group.name = 'fx'; const parts = [createSkin(), createSpill(), createTiles({ mascot }), createStrokes(), createShock()]; for (const p of parts) group.add(p.group);
  return { group, update(t) { for (const p of parts) p.update(t); }, shake: shakeAt, bulge: bulgeAt };
}
/** Bends the canvas of one painting. canvases = hall.canvases: meshes by painting name. Call it after fx.update with fx.bulge(t). */
export function applyBulge(canvases, b) {
  const mesh = canvases.home; if (!mesh) return; const CU = mesh.material.userData.U; if (CU) { SKIN_U.tCol.value = CU.tCol.value; SKIN_U.tRel.value = CU.tRel.value; } if (!mesh.userData.bulge) {
    if (!b) return; const P = T3.PlaneGeometry, p = mesh.geometry.parameters, g = new P(p.width, p.height, 120, 125), m = mesh.material, f = m.onBeforeCompile, k = m.customProgramCacheKey(), U = mesh.userData.bulge = { uBg: { value: new T3.Vector4(0, 0, 0, 1) } }; mesh.geometry.computeBoundingBox(); const c = mesh.geometry.boundingBox.getCenter(new T3.Vector3()); g.translate(c.x, c.y, 0); for (const n in mesh.geometry.attributes) if (!g.attributes[n]) console.log('[fx] canvas attribute ' + n + ' is lost'); mesh.geometry = g;
    m.onBeforeCompile = (s, r) => { f.call(m, s, r); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uBg;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec2 q = (transformed.xy - uBg.xy) / uBg.w; transformed.z += uBg.z * exp(-dot(q, q)); }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uBg;').replace('N = normalize(vec3(slope, 1.));', '{ vec2 q = (vWP.xy - uBg.xy) / uBg.w; float e = uBg.z * exp(-dot(q, q)); slope += 2. * q / uBg.w * e; float st = e * dot(q, q) / uBg.w; slope += normalize(q + 1e-4).yx * vec2(-1., 1.) * sin(atan(q.y, q.x) * 11. + dot(q, q) * 1.2) * st * 1.05; } N = normalize(vec3(slope, 1.));'); };
    m.customProgramCacheKey = () => k + ':bulge'; m.needsUpdate = true; }
  const v = mesh.userData.bulge.uBg.value; if (b && b.painting === 'home') v.set(b.x, b.y, b.amount, b.sigma); else v.z = 0;
}
