// STILL LIFE: puts the hall, the four paintings, Clawd, the lamps and the lens together. film.frame(t) is a pure function of t.
import * as THREE from 'three';
import { PAINTINGS, DURATION, FPS, FLOOR_Y, BEATS, loopT, SHOTS, smooth } from './timeline.js';
import { createMascot } from './mascot.js';
import * as MASCOT from './mascot.js';
import { makeTextures } from './museum/textures.js';
import { shared } from './museum/surfaces.js';
import { createHall } from './museum/hall.js';
import { placeholder } from './museum/canvas.js';
import { createLights, envMap } from './museum/lights.js';
import { createDust } from './museum/dust.js';
import { cameraAt, trackedCamera } from './camera.js';
import { createPost } from './post.js';

const LOAD = { home: () => import('./paintings/home.js'), wave: () => import('./paintings/wave.js'), mosaic: () => import('./paintings/mosaic.js'), still: () => import('./paintings/still.js') };
const LOOKS = { home: { medium: 0, gain: 1.0, relief: 1.0 }, wave: { medium: 1, gain: 0.80, relief: 0.8 }, mosaic: { medium: 2, gain: 1.0, relief: 1.0, env: 1.8 }, still: { medium: 0, gain: 1.0, relief: 1.0 } };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export async function createFilm({ canvas, only = null, stub = false, log = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true; renderer.setPixelRatio(1); renderer.localClippingEnabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const FP = MASCOT.FOOTPRINTS || []; shared.uFP.value = FP.map(f => new THREE.Vector4(f.x, f.y, f.z, f.r)); shared.uFQ.value = FP.map((f, i) => new THREE.Vector4(f.t, f.kind === 'foot' ? 0 : f.kind === 'hand' ? 1 : 2, f.rot || 0, i * 1.37)); if (!FP.length) { shared.uFP.value = [new THREE.Vector4(0, -99, 0, 1)]; shared.uFQ.value = [new THREE.Vector4()]; }
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020203); scene.environment = envMap(renderer); const tex = makeTextures(renderer); log('textures');
  const hall = await createHall({ tex }); scene.add(hall.group); log('hall'); const lights = createLights(renderer, scene), dust = createDust(); scene.add(dust.object);
  const mascot = await createMascot({ THREE, renderer }), hero = mascot.create('paint'); scene.add(hero.root); const where = mascot.where; log('mascot');
  let salon = null; if (!stub) try { const S = await import('./museum/salon.js'); if (S.createSalon) { salon = await S.createSalon({ THREE, renderer, mascot }); hall.hangSalon(salon); log('salon'); } } catch (e) { console.log('[film] still salon: ' + e.message); }
  const art = {}; for (const k of Object.keys(PAINTINGS)) { let m = null; const ctx = { THREE, renderer, mascot }; if (!stub && (!only || only.includes(k))) { try { m = await (await LOAD[k]()).create(ctx); log(k + ' painting'); } catch (e) { console.log('[film] ' + k + ': placeholder, ' + e.message); } } const real = !!m; if (!m) m = await placeholder(k, PAINTINGS[k], ctx);
    const rt = new THREE.WebGLMultipleRenderTargets(m.size[0], m.size[1], 2, { type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }); rt.texture[1].type = THREE.UnsignedByteType; hall.setCanvas(k, rt, { ...LOOKS[k], metalInB: !!m.metalInB }); art[k] = { m, rt, t: null, real }; }
  // the falling goblet mirrors the real gallery: six views from its centre, drawn once per frame while it is on stage
  const cubeRT = new THREE.WebGLCubeRenderTarget(384, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cube = new THREE.CubeCamera(0.45, 80, cubeRT); scene.add(cube);
  function mirrorGoblet(t, region) { const g = hall.goblet, on = t > BEATS.gobletTip && t < BEATS.run + 0.3; g.material.envMap = on ? cubeRT.texture : null; g.material.envMapIntensity = on ? 1.2 : 1.1; if (!on) return; hall.update(t); hero.update(t); lights.update(t, { hero: where(t), region }); g.updateMatrixWorld(); cube.position.set(0, 1.24, 0).applyMatrix4(g.matrixWorld); const v = g.visible; g.visible = false; cube.update(renderer, scene); g.visible = v; cubeRT.texture.needsPMREMUpdate = true; }
  // effects that spill out of the canvases (src/fx): the film runs without them too
  let fx = null, bend = null; if (!stub) try { const F = await import('./fx/index.js'); fx = await F.create({ THREE, renderer, mascot, where, scene }); bend = F.applyBulge || null; scene.add(fx.group); log('fx'); } catch (e) { console.log('[film] no fx yet: ' + e.message); }
  const post = createPost(renderer), cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.2, 90), mirror = new THREE.PerspectiveCamera(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), L = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
  let refl = null, RW = 0; const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function aim(c, lens = [0, 0], px = [0, 0], w = 1, h = 1, sh = null) {
    if (sh) c = { ...c, look: [c.look[0] + sh.x, c.look[1] + sh.y, c.look[2]], roll: (c.roll || 0) + sh.rot };
    cam.fov = c.fov; cam.aspect = w / h; cam.position.set(...c.pos); L.set(...c.look); UPV.set(Math.sin(c.roll || 0), Math.cos(c.roll || 0), 0); cam.up.copy(UPV); cam.lookAt(L); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); cam.matrixWorld.extractBasis(X, Y, Z); L.set(...c.focus).sub(cam.position); const F = Math.max(0.5, -L.dot(Z)), P = cam.projectionMatrix.elements;
    cam.position.addScaledVector(X, lens[0] * c.ap).addScaledVector(Y, lens[1] * c.ap); cam.updateMatrixWorld(); P[8] += -P[0] * lens[0] * c.ap / F + px[0] * 2 / w; P[9] += -P[5] * lens[1] * c.ap / F + px[1] * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return F;
  }
  const sees = (x, r, y = 0) => fr.intersectsSphere(sph.set(L.set(x, y, 0), r));
  function mirrorPass(w) {
    if (w !== RW) { RW = w; refl?.dispose(); refl = new THREE.WebGLRenderTarget(w >> 1, Math.round(w * 9 / 32), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); }
    mirror.projectionMatrix.copy(cam.projectionMatrix); mirror.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mirror.matrixAutoUpdate = false; mirror.position.copy(cam.position); mirror.position.y = 2 * FLOOR_Y - cam.position.y; cam.matrixWorld.extractBasis(X, Y, Z); X.y *= -1; Y.y *= -1; Z.y *= -1; Y.negate(); mirror.matrix.makeBasis(X, Y, Z).setPosition(mirror.position); mirror.matrixWorld.copy(mirror.matrix); mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert(); mirror.matrixWorldAutoUpdate = false;
    const e = mirror.projectionMatrix.elements; e[9] *= -1; mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert(); shared.uReflM.value.copy(BIAS).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse); hall.floor.visible = false; dust.object.visible = false; shared.tRefl.value = null; renderer.setRenderTarget(refl); renderer.render(scene, mirror); hall.floor.visible = true; dust.object.visible = true; shared.tRefl.value = refl.texture;
  }
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; shared.tRefl.value = black;
  // the two brightest pictures are printed a little darker, and the race with them
  const grade = (t) => { const w = (a, b, k) => 1 - k * smooth(a - 0.2, a + 0.2, t) * (1 - smooth(b - 0.2, b + 0.2, t)); return w(3.9, 5.3, 0.17) * w(5.55, 6.8, 0.15) * w(10.75, 11.8, 0.13); };
  let salonT = null;
  function paint(t) { for (const k in art) { const P = PAINTINGS[k], a = art[k]; if (a.t === t || !sees(P.x, Math.hypot(P.w, P.h) / 2, P.y)) continue; a.m.render(t, a.rt, renderer); a.t = t; } if (salon && salonT !== t) { salon.render(t); salonT = t; } renderer.setRenderTarget(null); }
  function frame(t, w = 1920, h = 1080, { n = null, samples = 0 } = {}) {
    t = loopT(t); const f = Math.round(t * FPS), c0 = film.view(t); n = n ?? (c0.fast ? 28 : 18); if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false); post.resize(w, h, samples); aim(c0, [0, 0], [0, 0], w, h); paint(t); mirrorGoblet(t, c0.region); post.begin(); let T;
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : ((i + 0.5) / n - 0.5) * (c0.fast ? 0.30 : 0.40) / FPS, tt = loopT(t + u), c = n === 1 ? c0 : film.track(t, u), a = 2.39996 * i + (f % 7), r = n === 1 ? 0 : Math.sqrt((i + 0.5) / n), F = aim(c, [Math.cos(a) * r, Math.sin(a) * r], n === 1 ? [0, 0] : [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5], w, h, fx?.shake(tt));
      const sh = fx?.shake(tt); hall.update(tt, sh); fx?.update(tt, cam); bend?.(hall.canvases, fx.bulge(tt)); hero.root.visible = where(tt).z > -1.35; hero.update(tt); hero.root.updateMatrixWorld(); T = lights.update(tt, { hero: where(tt), region: c.region, jitter: n === 1 ? [0, 0] : [halton(i + 1, 5) * 2 - 1, halton(i + 1, 7) * 2 - 1], visible: sees });
      const D = dust.U; D.uT.value = tt; D.uH.value = h; D.uTk.value = T.T.k; D.uMM.value.copy(lights.moon.shadow.matrix); D.uTM.value.copy(lights.torch.shadow.matrix); D.tMC.value = lights.moon.map; D.tTC.value = lights.torch.map; D.tMS.value = lights.moon.shadow.map?.texture || black; D.tTS.value = lights.torch.shadow.map?.texture || black;
      const floorSeen = c.look[1] - Math.tan(c.fov * Math.PI / 360) * c.pos[2] * 1.05 < FLOOR_Y + 0.6 || c.pos[1] < -2.5; if (floorSeen && (i % 2 === 0 || n < 3)) mirrorPass(w); renderer.setRenderTarget(post.hdr); renderer.render(scene, cam); post.expose({ camera: cam, i, n, focus: F, ap: c.ap, lights, torchK: T.air, dust: tex.detail, t: tt });
    }
    L.copy(T.p).project(cam); const vis = T.T.k > 0 && L.z < 1 && Math.abs(L.x) < 1.2 && Math.abs(L.y) < 1.2 ? T.T.k : 0; post.finish({ frame: f, exposure: 1.22 * grade(t), flare: [L.x * 0.5 + 0.5, L.y * 0.5 + 0.5, 0, vis] }); return renderer.domElement;
  }
  const film = { renderer, scene, frame, view: (t) => cameraAt(t), track: (t, u) => trackedCamera(t, u, where), art, hall, lights, where, cameraAt, duration: DURATION, shots: SHOTS }; return film;
}
