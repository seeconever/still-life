// "Portrait of a Hungry Gentleman". The set is baked (tools/build_still.py home); alive are the sitter, his ruff and his chain of office.
// The ruff and the chain belong to the painting: when he climbs out they hang in the air for a moment, think about it, and slump on the cushion.
import { PAINTINGS, BEATS, clamp, lerp, smooth, loopT, hash } from '../timeline.js';
import { createOil, loadPlate, plateEnv } from '../paint/oil.js';
import { createOrange, orangeAt } from '../orange.js';

const V = PAINTINGS.home, SEAT = -1.75, OFF = 2.34, DROP = 2.62, BACK = 11.93, ON = 12.14;       // when the ruff lets go, falls, jumps up, is worn again
export const SIZE = [2208, 2304];

export async function create({ THREE, renderer, mascot, scale = 1 }) {
  const size = SIZE.map(v => Math.round(v * scale / 4) * 4), plate = await loadPlate({ THREE, name: 'home' }), scene = new THREE.Scene();
  scene.environment = plateEnv({ THREE, renderer, plate });
  const key = new THREE.SpotLight(0xffecd8, 1050 / Math.PI * 0.66, 0, 0.42, 0.9, 2); key.position.set(V.x - 4.6, V.y + 4.6, 4.2); key.target.position.set(V.x, V.y - 0.9, -1.3); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 3; key.shadow.camera.far = 16; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; scene.add(key, key.target);
  // a warm lamp from the front right that only the actors feel (the set is baked): his face stays readable whichever way he turns
  const face = new THREE.DirectionalLight(0xffcf9c, 0.55); face.position.set(V.x + 5, V.y + 2.2, 7.5); face.target.position.set(V.x, V.y - 1, -1.2); const front = new THREE.DirectionalLight(0xffdcb4, 0.42); front.position.set(V.x - 0.5, V.y + 0.6, 9); front.target.position.copy(face.target.position); scene.add(face, face.target, front, front.target);
  const oil = createOil({ THREE, renderer, size, view: V, plate, style: { impasto: 1.35, weave: 0.6, crack: 0.75, jitter: 1.1, exposure: 1.32, lift: 0.45, brush: 1, detail: 0.78, fine: 1.7, seed: 3, saturation: 1.32, warm: [1.02, 1, 0.95] } });
  const sitter = mascot.create('oil', { orange: false }), prize = createOrange('oil'), tiled = mascot.create('mosaic'); scene.add(sitter.root, prize.root, tiled.root);
  // wet black eyes with one clean light each: the ink gives up its own reflections, the painted highlight does the work
  sitter.root.traverse(o => { const m = o.material; if (!m?.polygonOffset || !m.isMeshPhysicalMaterial) return; if (m.color.getHex() === 0x160E0B) { m.color.set(0x080403); m.clearcoat = 0; m.roughness = 0.42; m.specularIntensity = 0.35; m.envMapIntensity = 0.3; } if (m.emissiveIntensity > 0.5 && m.color.getHex() === 0xffffff) m.emissiveIntensity = 1.6; });
  let leaf = null; sitter.root.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && o.material.color?.getHex() === 0x4E8A34) { o.userData.fine = true; leaf = o; } });      // the leaf in his mouth stays green
  const ruff = makeRuff(THREE), chain = makeChain(THREE); scene.add(ruff.mesh, chain.group);

  // the cat on the footstool is painted asleep; one eye is alive: it opens when the gentleman leaves, and again when he comes back in the wrong style
  const eye = new THREE.Group(), iris = new THREE.Mesh(new THREE.SphereGeometry(0.030, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xd9a41c, roughness: 0.12, clearcoat: 1, emissive: 0x7a5206 })), slit = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0x050403, roughness: 0.1, clearcoat: 1 })), glint = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  iris.scale.set(1.15, 0.95, 0.5); slit.scale.set(0.62, 1.5, 0.6); slit.position.z = 0.0125; glint.position.set(-0.009, 0.010, 0.022); eye.add(iris, slit, glint); eye.position.set(V.x + 1.937, V.y - 1.316, -0.560); eye.rotation.y = -0.12; scene.add(eye);
  const eyeOpen = (t) => { const k = Math.max(smooth(2.42, 2.62, t) * (1 - smooth(4.6, 5.0, t)), smooth(11.75, 11.9, t) * (1 - smooth(14.2, 14.7, t))); return k * (1 - Math.exp(-(((t - 3.35) / 0.05) ** 2)) - Math.exp(-(((t - 12.62) / 0.05) ** 2))); };

  const M = new THREE.Matrix4(), Mw = new THREE.Matrix4(), Ml = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), s0 = new THREE.Vector3(), s1 = new THREE.Vector3(), e = new THREE.Euler();
  const worn = (t, m) => { sitter.update(t); sitter.root.updateMatrixWorld(true); const n = sitter.clawd.nodes.squash; return m.copy(n.matrixWorld); };
  // where the empty ruff lies: sunk into the cushion, leaning a little, breathing out once
  const lying = (t, m) => { const k = Math.max(0, t - DROP - 0.2), b = Math.exp(-5 * k) * Math.cos(k * 15); e.set(0.20 + 0.10 * b, 0.22, -0.12 - 0.07 * b); return m.compose(p1.set(V.x + 0.34, SEAT - 0.25 + 0.05 * Math.abs(b), -1.46), q1.setFromEuler(e), s1.set(2, 1.75, 2)); };
  // worn it is a narrow collar tight under the mouth, so the belly stays free; when the belly growls collar and medal jump
  const growl = (t) => smooth(0.33, 0.42, t) * (1 - smooth(0.74, 0.9, t)) + smooth(17.53, 17.61, t) * (1 - smooth(17.82, 17.94, t));
  function props(t) {
    let slump = 0; const g = growl(t);
    if (t < OFF || t >= ON) worn(t, M);
    else if (t < BACK) {
      worn(OFF, Mw); lying(t, Ml); const hang = clamp((t - OFF) / (DROP - OFF)), f = clamp((t - DROP) / 0.24); Mw.decompose(p0, q0, s0); Ml.decompose(p1, q1, s1);
      p0.y += 0.05 * Math.sin(hang * Math.PI) + 0.02 * Math.sin(t * 22) * hang * (1 - f); p0.lerp(p1, f * f); q0.slerp(q1, f * f); s0.lerp(s1, f); M.compose(p0, q0, s0); slump = clamp(0.35 * hang + 0.65 * smooth(0.5, 1, f) + 0.12 * Math.exp(-6 * Math.max(0, t - DROP - 0.24)) * Math.sin((t - DROP) * 20) * (f >= 1 ? 1 : 0), 0, 1.15);
    } else { const f = smooth(BACK, ON, t); lying(t, Ml).decompose(p0, q0, s0); worn(t, Mw).decompose(p1, q1, s1); p0.lerp(p1, f); p0.y += 0.5 * Math.sin(f * Math.PI) * (1 - f); q0.slerp(q1, f); s0.lerp(s1, f); M.compose(p0, q0, s0); slump = 1 - f; }
    ruff.mesh.matrix.copy(M); ruff.mesh.matrixWorldNeedsUpdate = true; ruff.shape(slump, g, t);
    chain.group.matrix.copy(M); chain.group.matrixWorldNeedsUpdate = true; const sw = t > DROP && t < BACK ? 0.5 * Math.exp(-1.1 * (t - DROP)) * Math.sin((t - DROP) * 8.5) : 0.05 * Math.sin(t * Math.PI * 2 * 9 / 18); chain.shape(slump, sw + g * 0.16 * Math.sin(t * 41), g * (0.5 + 0.5 * Math.sin(t * 52)));
    p1.set(0, lerp(0.34, 0.26, clamp(slump)), 0).applyMatrix4(M); return slump;
  }
  const at = new THREE.Vector3(), oa = new THREE.Vector3(), ra = new THREE.Vector3(), fa = new THREE.Vector3();
  return { size, oil, render(t, target) {
    t = loopT(t); const w = mascot.where(t), here = mascot.near(t, 'home'), mosaic = t > 6 && t < BEATS.turnsOil;
    props(t); ra.copy(p1); sitter.update(t); tiled.update(t); sitter.root.visible = here && !mosaic; tiled.root.visible = here && mosaic;
    const o = orangeAt(t), peek = smooth(13.3, 13.5, t) * (1 - smooth(15.0, 15.45, t)); prize.update(t); if (leaf?.visible) leaf.position.z += 0.035;
    o.x += 0.50 * peek; o.y += (0.40 + 0.02 * Math.sin(t * 9)) * peek; prize.root.position.set(o.x, o.y, o.z);      // caught: the orange behind his back gives him away over the shoulder
    prize.root.visible = here && !mosaic && !!o.visible && !o.inPile; oa.set(o.x, o.y, o.z);
    const c = here ? sitter.clawd.nodes.squash : null; at.set(w.x, w.y + 1.05, w.z); let roll = 0;
    if (c) { sitter.root.updateMatrixWorld(true); at.set(0, 0.54, 0).applyMatrix4(c.matrixWorld); fa.set(1, 0, 0).transformDirection(c.matrixWorld); roll = Math.atan2(fa.y, Math.hypot(fa.x, fa.z)); }
    const eo = eyeOpen(t); eye.visible = eo > 0.04; eye.scale.set(1.35, 1.35 * Math.max(0.05, eo), 1.2); slit.position.x = t < 6 ? 0.006 : -0.009;
    const wn = mascot.where(t + 0.03), wp = mascot.where(t - 0.03), sp = Math.hypot(wn.x - wp.x, wn.y - wp.y, wn.z - wp.z) / 0.06, wet = hash(Math.floor(t * 12)) * clamp(sp / 3);
    const occ = [at.x, at.y - 0.15, at.z, 0.82], tint = [0.42, 0.13, 0.05];
    const turning = t >= BEATS.turnsOil && t < BEATS.turnsOil + 0.22, reveal = turning ? smooth(BEATS.turnsOil, BEATS.turnsOil + 0.2, t) + 0.001 : 2;
    oil.paint({ scene, target, key, softness: 7, actors: [
      { object: prize.root, id: 206, at: oa, roll, ex: 200, ey: 220, seed: 5, wet, raw: turning, reveal, occ: [oa.x, oa.y, oa.z, 0.36], tint: [0.4, 0.16, 0.02] },
      { object: sitter.root, id: 200, fine: 205, terra: 0.72, at, roll, ex: 640, ey: 500, seed: 1, wet, occ, tint, raw: turning, reveal },
      { object: tiled.root, id: 201, at, roll, ex: 640, ey: 500, seed: 1, raw: true, occ, tint },
      { object: ruff.mesh, id: 202, at: ra, roll, ex: 560, ey: 260, seed: 2, occ: [ra.x, ra.y - 0.05, ra.z, here && (t < OFF || t > BACK) ? 0 : 0.55], tint: [0.1, 0.09, 0.07] },
      { object: chain.group, id: 203, at: ra, roll, ex: 520, ey: 320, seed: 3 },
      { object: eye, id: 204, at: eye.position, ex: 34, ey: 34, seed: 4, raw: true } ] });
  } };
}

// The ruff and the chain can not leave the painting: whatever would come through the canvas is squashed flat against it from behind.
function pressed(m) { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ float d = mvPosition.z + 9.03; if (d > -.08) mvPosition.z = -9.03 - .08*exp(-(d + .08)/.08); gl_Position = projectionMatrix * mvPosition; }'); }; m.customProgramCacheKey = () => 'pressed'; return m; }

// ---------- the ruff: two layers of figure-of-eight pleats of starched linen and a flat one behind their eyelets, on a rounded square. Body units (Clawd's width = 1). ----------
function makeRuff(THREE) {
  const N = 46, A = N * 16, B = 9, LAYERS = 3, n = (A + 1) * (B + 1), pos = new Float32Array(n * LAYERS * 3), uv = new Float32Array(n * LAYERS * 2), idx = [];
  const ring = (s) => { const a = s * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), p = 3.6, k = Math.pow(Math.pow(Math.abs(c), p) + Math.pow(Math.abs(q), p), -1 / p); return [c * k, q * k]; };
  const shape = (sl, g = 0, t = 0) => {
    const key = g > 0 ? sl + 10 * t : sl; if (shape.last === key) return; shape.last = key; const lie = clamp(sl), wide = lerp(0.088 - 0.022 * g, 0.185, lie), high = lerp(0.376, 0.300, lie) + g * (0.012 + 0.012 * Math.sin(t * 52));
    for (let l = 0; l < LAYERS; l++) for (let i = 0; i <= A; i++) { const s = i / A, [cx, cz] = ring(s), a = s * Math.PI * 2, ph = s * N * Math.PI * 2 + l * Math.PI, len = Math.hypot(cx, cz), nx = Math.cos(a), nz = Math.sin(a), wob = Math.sin(a * 3 + 1) * 0.6 + Math.sin(a * 5 + 2.2) * 0.4;
      for (let j = 0; j <= B; j++) { const v = j / B, r = 0.015 + v * wide * (l === 2 ? 0.86 : 1), o = (l * n + i * (B + 1) + j), amp = (0.018 + 0.050 * Math.sqrt(v)) * (1 - 0.35 * sl) * lerp(0.50 - 0.24 * g, 1, lie) * (l === 2 ? 0.12 : 1), y = Math.sin(ph) * amp, side = -Math.sin(ph * 2) * 0.011 * v;       // the figure of eight
        const sag = -lerp(0.030, 0.10, lie) * (1 - 1.5 * g) * v * v * (0.35 + 0.65 * Math.max(0, nz)) * (1 - 0.75 * sl) - sl * (0.03 * v * v + 0.030 * wob * (0.4 + v)) + g * v * 0.024 * Math.sin(a * 6 - t * 44) - 0.024 * (1 - lie) * nx * nx, shrink = 1 - sl * (0.20 + 0.04 * wob);
        pos[o * 3] = (cx * 0.50 + nx * r - nz * side) * shrink; pos[o * 3 + 1] = high + y + sag + (l === 2 ? 0 : l - 0.5) * lerp(0.022 - 0.010 * g, 0.045, lie) * (1 - 0.6 * sl); pos[o * 3 + 2] = (cz * lerp(0.372, 0.335, lie) + nz * r + nx * side) * (1 - sl * 0.10 + sl * 0.05 * wob); uv[o * 2] = s * N * 2; uv[o * 2 + 1] = v; } }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  for (let l = 0; l < LAYERS; l++) for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = l * n + i * (B + 1) + j, b = a + B + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  // lace: drawn threads, eyelets and scallops at the edge
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#efe8d8'; g.fillRect(0, 0, 128, 256); g.globalAlpha = 0.25; for (let i = 0; i < 128; i += 3) { g.fillStyle = i % 2 ? '#fffdf6' : '#cfc5b0'; g.fillRect(i, 0, 1.4, 256); } for (let i = 0; i < 256; i += 3) { g.fillStyle = '#d8cfba'; g.fillRect(0, i, 128, 1); } g.globalAlpha = 1;
  const hole = (x, y, r) => { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#fffaf0'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 1, 0, 7); g.stroke(); };
  for (let i = 0; i < 4; i++) { hole(16 + i * 32, 62, 5); hole(i * 32, 42, 7); hole(16 + i * 32, 24, 8); } hole(128, 42, 7); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32 - 9, 0); g.lineTo(i * 32, 16); g.lineTo(i * 32 + 9, 0); g.fill(); } g.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, sheen: 0.3, sheenColor: new THREE.Color(0xfff2dc) })); pressed(mesh.material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; shape(0); return { mesh, shape };
}

// ---------- chain of office: gold links over the ruff, and a medal with a fork and a spoon on it ----------
function makeChain(THREE) {
  const group = new THREE.Group(), N = 58, gold = new THREE.MeshPhysicalMaterial({ color: 0xe0a53a, metalness: 1, roughness: 0.24, envMapIntensity: 2.2 }), ruby = new THREE.MeshPhysicalMaterial({ color: 0xa00c16, roughness: 0.08, clearcoat: 1, emissive: 0x300004 }); group.matrixAutoUpdate = false; pressed(gold); pressed(ruby);
  const links = new THREE.InstancedMesh(new THREE.TorusGeometry(0.0165, 0.0056, 8, 16).scale(1.35, 1, 1), gold, N); links.castShadow = true; links.frustumCulled = false; group.add(links);
  const medal = new THREE.Group(); group.add(medal); const add = (geo, m, f) => { const o = new THREE.Mesh(geo, m); f?.(o); o.castShadow = true; o.frustumCulled = false; medal.add(o); return o; };
  add(new THREE.CylinderGeometry(0.086, 0.086, 0.018, 40), gold, o => { o.rotation.x = Math.PI / 2; }); add(new THREE.TorusGeometry(0.086, 0.012, 10, 44), gold); for (let i = 0; i < 16; i++) add(new THREE.SphereGeometry(0.0085, 10, 8), gold, o => o.position.set(Math.cos(i * Math.PI / 8) * 0.07, Math.sin(i * Math.PI / 8) * 0.07, 0.011));
  for (const s of [-1, 1]) { const h = new THREE.Group(); h.rotation.z = s * 0.62; h.position.z = 0.014; medal.add(h); const a = (geo, x, y) => { const o = new THREE.Mesh(geo, gold); o.position.set(x, y, 0); o.castShadow = true; o.frustumCulled = false; h.add(o); }; a(new THREE.CapsuleGeometry(0.0055, 0.062, 4, 8), 0, -0.014); if (s > 0) a(new THREE.SphereGeometry(0.0155, 14, 10).scale(1, 1.35, 0.5), 0, 0.036); else for (const x of [-0.009, 0, 0.009]) a(new THREE.CapsuleGeometry(0.0032, 0.03, 4, 6), x, 0.037); if (s < 0) a(new THREE.CapsuleGeometry(0.0045, 0.018, 4, 6).rotateZ(Math.PI / 2), 0, 0.02); }
  add(new THREE.SphereGeometry(0.017, 16, 12).scale(1, 1.2, 0.8), ruby, o => o.position.set(0, -0.112, 0.004)); add(new THREE.TorusGeometry(0.014, 0.005, 8, 16), gold, o => o.position.set(0, 0.104, 0));
  const P = (x, y, z) => new THREE.Vector3(x, y, z), on = [P(-0.56, 0.390, -0.12), P(-0.60, 0.356, 0.08), P(-0.55, 0.346, 0.34), P(-0.38, 0.334, 0.500), P(-0.15, 0.276, 0.500), P(0, 0.250, 0.480), P(0.15, 0.276, 0.500), P(0.38, 0.334, 0.500), P(0.55, 0.346, 0.34), P(0.60, 0.356, 0.08), P(0.56, 0.390, -0.12)];
  const lay = [P(-0.44, 0.37, -0.12), P(-0.52, 0.355, 0.08), P(-0.46, 0.345, 0.28), P(-0.28, 0.325, 0.40), P(-0.09, 0.295, 0.475), P(0.05, 0.250, 0.535), P(0.17, 0.295, 0.475), P(0.31, 0.335, 0.39), P(0.45, 0.355, 0.25), P(0.49, 0.365, 0.05), P(0.41, 0.37, -0.12)];
  const curve = new THREE.CatmullRomCurve3(on.map(p => p.clone())), m = new THREE.Matrix4(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), X = P(1, 0, 0), one = P(1, 1, 1);
  const shape = (sl, sw, hop = 0) => { const k = clamp(sl); curve.points.forEach((p, i) => p.lerpVectors(on[i], lay[i], k)); curve.updateArcLengths(); for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; q.setFromUnitVectors(X, curve.getTangentAt(u)); r.setFromAxisAngle(X, i % 2 ? 0.35 : 1.75); links.setMatrixAt(i, m.compose(curve.getPointAt(u), q.multiply(r), one)); } links.instanceMatrix.needsUpdate = true;
    const b = curve.getPointAt(0.5); medal.position.set(b.x + Math.sin(sw) * 0.11, b.y - lerp(0.094, 0.012, k) * Math.cos(sw) + 0.030 * hop, b.z + 0.03 * hop + lerp(0.012, 0.105, k)); medal.scale.setScalar(lerp(0.80, 1, k)); medal.rotation.set(-0.16 - 0.5 * hop - 1.0 * k, 0.12 * k, sw); };
  shape(0, 0); return { group, shape };
}
