// Night lighting: four picture lamps, a moon that comes through the skylight and a tree, the guard's torch, and a dim image-based fill.
import * as THREE from 'three';
import { PAINTINGS, torchAt, lerp, smooth, loopT } from '../timeline.js';
import { bakeTexture, bakeMaterial } from './textures.js';

export const MOON_DIR = new THREE.Vector3(-0.50, 0.78, 0.92).normalize();                  // towards the moon
const COOKIE = {
  // window bars and leaves seen along the moonlight; uv covers uR units around uC, so the pattern is fixed in the room
  moon: /* glsl */`uniform vec2 uC; uniform float uR, uT;
    float leaf(vec2 p, float a, float s) { float c = cos(a), n = sin(a); p = mat2(c, -n, n, c) * p / s; float w = .30 * (1. - p.x * p.x) * (1. + .35 * p.x); return smoothstep(.05, -.05, abs(p.y) - w) * step(abs(p.x), 1.); }
    void main() { vec2 q = uC + (vUv - .5) * 2. * uR; vec2 pane = vec2(2.3, 3.1), f = abs(fract(q / pane) - .5) * pane; float bar = smoothstep(.07, .16, min(pane.x * .5 - f.x, pane.y * .5 - f.y)); vec2 big = abs(fract(q / (pane * vec2(3., 2.)) + .08) - .5) * pane * vec2(3., 2.); bar *= smoothstep(.40, .56, min(pane.x * 1.5 - big.x, pane.y - big.y)); float L = 0.;
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = floor(q / .82) + vec2(x, y); vec2 h = h2(g + 200.), k = h2(g + 371.); float dens = vn(g * .23 + 50., vec2(400.)); if (h.x > smoothstep(.38, .72, dens) * 1.25) continue; float ph = 6.2832 * (uT * (2. + floor(k.x * 3.)) / 18. + k.y); vec2 o = (g + .5 + (h - .5) * .9) * .82 + vec2(sin(ph), cos(ph * 1.)) * .075 + vec2(sin(6.2832 * uT * 2. / 18. + g.x * .4) * .10, 0.); for (int j = 0; j < 3; j++) { float a = k.x * 6.28 + float(j) * 2.2 + .28 * sin(ph + float(j)); L = max(L, leaf(q - o - .24 * vec2(cos(a), -sin(a)), a, .30 + .12 * h.y)); } }
      float br = 0.; for (int i = 0; i < 3; i++) { float fi = float(i); float yy = q.y - (fi * 7.3 - 6.) - .45 * q.x * (fi - 1.) - .5 * sin(q.x * .5 + fi) - .05 * sin(6.2832 * uT * 2. / 18. + fi); br = max(br, smoothstep(.14, .06, abs(yy))); }
      float glass = .80 + .35 * vn(q * 1.3 + 30., vec2(500.)); float l = bar * (1. - .90 * L) * (1. - .85 * br) * glass; gl_FragColor = vec4(vec3(l), 1.); }`,
  // reflector rings, a hard rim, a soft halo outside
  torch: /* glsl */`void main() { vec2 p = (vUv - .5) * 2. / .62; float r = length(p), a = atan(p.y, p.x); float disc = 1. - smoothstep(.945, 1., r); float hot = .62 + .75 * exp(-r * r * 6.) + .10 * sin(r * 34.) * smoothstep(.2, .9, r) + .14 * smoothstep(.72, .92, r); hot *= .93 + .10 * vn(vec2(a * 2.5 + 9., r * 5.), vec2(400.)); float halo = .085 * exp(-max(r - 1., 0.) * 3.2) * (1. - smoothstep(1.3, 1.6, r)); vec3 c = mix(vec3(1.), vec3(1., .74, .48), smoothstep(.80, 1., r)); gl_FragColor = vec4(c * disc * hot + vec3(1., .82, .62) * halo, 1.); }`,
};

export function createLights(renderer, scene) {
  const lamps = {}, order = [];
  for (const [k, P] of Object.entries(PAINTINGS)) {
    const top = P.y + P.h / 2 + P.frame, l = new THREE.SpotLight(0xffd9b4, 1, 0, 1.12, 0.95, 1.25); l.position.set(P.x, top + 1.55, 4.5); l.target.position.set(P.x, P.y - 0.75, 0); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 0.8; l.shadow.camera.far = 14; l.shadow.bias = -0.0012; l.shadow.normalBias = 0.012; l.shadow.radius = 2; l.shadow.autoUpdate = false; scene.add(l, l.target); lamps[k] = { light: l, base: l.position.clone(), I: { home: 112, wave: 125, mosaic: 125, still: 118 }[k] }; order.push(l);
  }
  const moonU = { uC: { value: new THREE.Vector2() }, uR: { value: 10 }, uT: { value: 0 } };
  const moon = new THREE.SpotLight(0x9dbcff, 0, 0, 0.2, 0, 0); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.camera.near = 36; moon.shadow.camera.far = 86; moon.shadow.bias = -0.0009; moon.shadow.normalBias = 0.02; moon.shadow.autoUpdate = false; scene.add(moon, moon.target);
  const torch = new THREE.SpotLight(0xffe2b4, 0, 0, 0.3, 0, 0); torch.castShadow = true; torch.shadow.mapSize.set(2048, 2048); torch.shadow.camera.near = 0.6; torch.shadow.camera.far = 42; torch.shadow.bias = -0.0007; torch.shadow.normalBias = 0.012; torch.shadow.autoUpdate = false; torch.map = bakeTexture(renderer, COOKIE.torch, 1024, { type: THREE.HalfFloatType }); scene.add(torch, torch.target);
  // the moon cookie is redrawn whenever t or the region changes
  const mrt = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, type: THREE.HalfFloatType, generateMipmaps: false }); let mq = null; moon.map = mrt.texture;
  const drawCookie = () => { if (!mq) { const m = bakeMaterial(COOKIE.moon, moonU); mq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mq.frustumCulled = false; } const o = renderer.getRenderTarget(); renderer.setRenderTarget(mrt); renderer.render(mq, dummy); renderer.setRenderTarget(o); };
  // light that comes back from the parquet and the opposite wall
  const bounce = new THREE.DirectionalLight(0xffc793, 0.62); bounce.position.set(-1.5, -0.9, 6); scene.add(bounce);
  // Clawd's own key and rim. The key dies before it reaches the wall behind him; the blue rim comes from above, grazing the wall.
  const key = new THREE.PointLight(0xffbf80, 0, 4.1, 1.6), rim = new THREE.SpotLight(0x9fc0ff, 0, 6, 0.42, 0.8, 1.2); scene.add(key, rim, rim.target);
  const dummy = new THREE.Camera(), U = new THREE.Vector3(), V = new THREE.Vector3(), D = 60;
  function torchPos(t) { t = loopT(t); const k = smooth(9.95, 12.1, t), a = loopT(t) * 7.1, side = smooth(13.05, 13.4, t); return new THREE.Vector3(lerp(24.0, -5.2, k) + 2.2 * smooth(14.9, 15.5, t) + 0.10 * Math.sin(a), -1.2 + 1.4 * side + 0.12 * Math.abs(Math.sin(a * 0.9)), lerp(4.2, 10.5, Math.min(1, k * 1.6)) - 2.6 * side); }
  return { lamps, moon, torch, torchPos,
    update(t, { hero = null, region, jitter = [0, 0], shadows = true, visible = null }) {
      // when the torch stands on the portrait our eyes adapt to it and the room falls dark; when the goblet falls the moon comes out
      const T = torchAt(t), home = T.k * smooth(4.5, 1.0, Math.abs(T.x + 13.2)), dim = 1 - 0.74 * home, u = loopT(t), noble = smooth(13.3, 13.42, u), clear = smooth(8.8, 9.4, u) * (1 - smooth(10.08, 10.22, u)), close = 1 - 0.65 * smooth(9, 5.6, region.r) * (1 - clear); bounce.intensity = 0.62 * dim;
      for (const [k, L] of Object.entries(lamps)) { L.light.intensity = L.I * dim; L.light.position.copy(L.base); L.light.position.x += jitter[0] * PAINTINGS[k].w * 0.13; L.light.position.z += jitter[1] * 0.08; L.light.shadow.needsUpdate = shadows && (!visible || visible(PAINTINGS[k].x, PAINTINGS[k].w / 2 + 2.5)); }
      // moon: a far spot light framing the region the camera looks at
      const c = V.set(region.x, region.y, region.z ?? 1), R = region.r; moon.position.copy(c).addScaledVector(MOON_DIR, D).add(U.set(jitter[1] * 0.25, jitter[0] * 0.25, 0)); moon.target.position.copy(c); moon.angle = Math.atan(R / D); moon.intensity = 5.2 * dim * close * (1 + 0.6 * clear); moon.shadow.needsUpdate = shadows; moon.updateMatrixWorld(); moon.target.updateMatrixWorld();
      const z = MOON_DIR, xA = U.set(0, 1, 0).cross(z).normalize(), yA = new THREE.Vector3().crossVectors(z, xA); moonU.uC.value.set(c.dot(xA), c.dot(yA)); moonU.uR.value = R; moonU.uT.value = loopT(t); drawCookie();
      if (hero) { const { x, y, z } = hero, k = smooth(-0.7, 0.5, z); key.position.set(x - 0.75, y + 2.0, z + 2.55); key.intensity = 13 * k; rim.position.set(x + 1.5, y + 4.2, z * 0.4 + 0.35); rim.target.position.set(x, y + 1.0, z); rim.intensity = 95 * k * (1 - 0.7 * smooth(10.4, 10.6, u) * (1 - smooth(11.9, 12, u))); rim.target.updateMatrixWorld(); }
      const p = torchPos(t); torch.position.copy(p); torch.position.x += jitter[0] * 0.05; torch.position.y += jitter[1] * 0.05; torch.target.position.set(T.x, T.y - 0.62 * home, T.y < -4.3 ? 2.2 : 0.1); const d = p.distanceTo(torch.target.position); torch.angle = Math.atan(T.r * lerp(1, 0.74, home) * lerp(1, 0.86, noble) / 0.62 / d); torch.intensity = T.k * lerp(19, 15, smooth(11.7, 12.1, loopT(t))) * lerp(1, 0.52, noble); torch.visible = true; torch.shadow.needsUpdate = shadows && T.k > 0; torch.updateMatrixWorld(); torch.target.updateMatrixWorld(); return { T, p, air: T.k * lerp(1, 0.4, smooth(10.2, 10.4, loopT(t))) * lerp(1, 0.4, smooth(11.7, 12.1, loopT(t))) };
    } };
}
// what gold, silver and varnish see: a dark crimson hall, a barred blue skylight, warm lamp strips
export function envMap(renderer) {
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(60, 0.2, 40, 0, -6, 0, [0.030, 0.014, 0.007]); box(60, 26, 0.2, 0, 4, 18, [0.045, 0.007, 0.007]); box(60, 26, 0.2, 0, 4, -8, [0.05, 0.010, 0.008]); box(0.2, 26, 40, -26, 4, 4, [0.028, 0.012, 0.014]); box(0.2, 26, 40, 26, 4, 4, [0.026, 0.012, 0.014]); box(60, 0.2, 40, 0, 14, 4, [0.014, 0.016, 0.026]);
  for (let i = -4; i <= 4; i++) for (let j = 0; j < 3; j++) box(3.6, 0.1, 3.4, i * 4.3, 13.6, 2 + j * 4.2, [0.55, 0.78, 1.35], 1.5); for (let i = -3; i <= 3; i++) { box(3.2, 0.35, 0.2, i * 7, 3.4, -5.5, [6.5, 3.1, 1.0], 1.6); box(3.2, 2.6, 0.1, i * 7, 0.5, 17.6, [0.32, 0.15, 0.05], 1.1); box(3.0, 0.25, 0.2, i * 7, 3.0, 16.5, [5.5, 2.7, 0.9], 1.3); }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.015, 0.1, 100).texture; p.dispose(); return t;
}
