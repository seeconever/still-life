// The lens and the film stock. One frame = several exposures inside the shutter; every exposure has its own lens point, light point and pixel offset,
// so motion blur, depth of field, soft shadows and antialiasing are one honest average. Then air with light in it, bloom, AgX and grain.
import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const COMMON = /* glsl */`precision highp float; varying vec2 vUv; float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); } float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`;
const DEPTH = /* glsl */`uniform sampler2D tDepth; uniform mat4 uIP; uniform vec2 uRes; vec3 vpos(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 p = uIP * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }`;
// light in dusty air: marches the view ray through the shadow maps of the moon and the torch
const AIR = COMMON + DEPTH + /* glsl */`
uniform mat4 uCW, uMM, uTM; uniform sampler2D tMS, tMC, tTS, tTC, tDust; uniform vec3 uMoon, uTorch, uTP, uCam; uniform float uI, uT;
const vec4 UP = vec4(1. / (256. * 256. * 256.), 1. / (256. * 256.), 1. / 256., 1.) * (255. / 256.); float unp(vec4 v) { return dot(v, UP); }
float lit(sampler2D sm, sampler2D ck, mat4 M, vec3 p) { vec4 q = M * vec4(p, 1.); if (q.w <= 0.) return 0.; q.xyz /= q.w; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 0.; return step(q.z - .002, unp(texture2D(sm, q.xy))) * texture2D(ck, q.xy).r; }
void main() { vec3 v = vpos(vUv), w = (uCW * vec4(v, 1.)).xyz, d = w - uCam; float L = min(length(d), 34.); d = normalize(d); float j = fract(ign(gl_FragCoord.xy) + uI * .61803); vec3 s = vec3(0.); const int N = 22; float st = L / float(N);
  for (int i = 0; i < N; i++) { float r = (float(i) + j) * st; vec3 p = uCam + d * r; float den = .62 + .85 * texture2D(tDust, p.xy * .045 + vec2(uT / 18., 0.) + p.z * .03).r; den *= smoothstep(9., 5., p.y) ; s += uMoon * lit(tMS, tMC, uMM, p) * den * st; float dt = distance(p, uTP); if (uTorch.r > 0.) s += uTorch * lit(tTS, tTC, uTM, p) * den * st * (1. + 5. / (1. + dt * dt * .35)); }
  gl_FragColor = vec4(s, 1.); }`;
const COMBINE = COMMON + DEPTH + /* glsl */`
uniform sampler2D tCol, tAir; uniform float uI, uW, uFocus, uAp, uPx, uFill, uAO; const float GA = 2.39996;
float coc(float z) { return uAp * abs(1. / z - 1. / uFocus) * uPx; }
void main() { vec3 p = vpos(vUv); float rot = 6.2832 * fract(ign(gl_FragCoord.xy) + uI * .754877), z0 = -p.z;
  float ao = 0.; { vec3 n = normalize(cross(dFdx(p), dFdy(p))); if (n.z < 0.) n = -n; const int K = 9; float R = .42, pr = R / z0 * uPx; for (int i = 0; i < K; i++) { float a = rot + float(i) * GA, r = sqrt((float(i) + .5) / float(K)); vec3 q = vpos(vUv + vec2(cos(a), sin(a)) * r * pr / uRes) - p; float l = length(q); ao += max(0., dot(q, n) / (l + 1e-4) - .12) * smoothstep(R * 1.6, R * .3, l); } ao = clamp(1. - ao / float(K) * uAO, 0., 1.); }
  vec3 c = texture2D(tCol, vUv).rgb; float ws = 1.; float r0 = coc(z0) * uFill; float RM = max(r0, 1.2 * uFill);
  #if TAPS > 0
    float maxR = min(max(r0, uAp * uPx * .06 * uFill), 26.); if (maxR > .45) for (int i = 0; i < TAPS; i++) { float a = rot + float(i) * GA, r = sqrt((float(i) + .5) / float(TAPS)) * maxR; vec2 u = vUv + vec2(cos(a), sin(a)) * r / uRes; float z = -vpos(u).z, rc = coc(z) * uFill; if (z > z0) rc = min(rc, r0); float w = smoothstep(r - 1., r + .6, rc); vec3 s = min(texture2D(tCol, u).rgb, vec3(40.)); c += s * w; ws += w; }
  #endif
  c = c / ws * mix(1., ao, 1.) + texture2D(tAir, vUv).rgb; gl_FragColor = vec4(min(c, vec3(60.)) * uW, uW); }`;
const DOWN = COMMON + `uniform sampler2D tCol; uniform vec2 uPxl; uniform float uTh; void main() { vec3 c = vec3(0.); float w = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float k = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); vec3 s = texture2D(tCol, vUv + vec2(x, y) * uPxl).rgb; if (uTh > 0.) { float l = max(s.r, max(s.g, s.b)); s *= max(l - uTh, 0.) / (l + .4); k /= 1. + l * .25; } c += s * k; w += k; } gl_FragColor = vec4(c / w, 1.); }`;
const UP = COMMON + `uniform sampler2D tCol, tAdd; uniform vec2 uPxl; uniform float uK; void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(tCol, vUv + vec2(x, y) * uPxl).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(texture2D(tAdd, vUv).rgb + c / 16. * uK, 1.); }`;
const FINAL = COMMON + /* glsl */`uniform sampler2D tCol, tBloom; uniform float uF, uExp, uAsp, uGrain; uniform vec2 uRes; uniform vec4 uFlare;
vec3 agx(vec3 c) { const mat3 I = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104), O = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116);
  c = I * max(c, 1e-6); c = clamp((log2(c) + 12.47393) / 16.5, 0., 1.); vec3 x2 = c * c, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232;
  c = pow(max(c, 0.), vec3(1.48)); float l = dot(c, vec3(.2126, .7152, .0722)); c = l + (c - l) * vec3(1.30, 1.28, 1.30); return clamp(O * c, 0., 1.); }
void main() { vec2 q = vUv - .5; float r2 = dot(q * vec2(uAsp, 1.), q * vec2(uAsp, 1.)); vec2 ca = q * r2 * .0022; vec3 c = vec3(texture2D(tCol, vUv + ca).r, texture2D(tCol, vUv).g, texture2D(tCol, vUv - ca).b); vec3 b = texture2D(tBloom, vUv).rgb; c += b * .085;
  if (uFlare.w > 0.) { vec2 f = uFlare.xy, d = (vUv - f) * vec2(uAsp, 1.); float l = length(d); c += uFlare.w * vec3(1., .72, .42) * 4.5 * (1.6 * exp(-l * l * 1400.) + .16 * exp(-l * 16.) + .022 * exp(-abs(d.y) * 200.) * exp(-abs(d.x) * 2.6)); vec2 g = (vUv - (1. - f) * .72 - .14) * vec2(uAsp, 1.); c += uFlare.w * vec3(.10, .20, .16) * .035 * smoothstep(.060, .052, length(g)); }
  c *= uExp * vec3(.955, 1., 1.09) * (1. - .66 * smoothstep(.10, .95, r2)); c = mix(c, c * vec3(.90, .97, 1.12), smoothstep(.16, .0, dot(c, vec3(.33)))); c = max(agx(c) - .026, 0.); c = c / (.955 + .045 * smoothstep(.55, 1., c)); c.b = mix(c.b, max(c.b, c.r * .37), .65 * smoothstep(.45, .60, c.r) * smoothstep(.70, .60, c.g / max(c.r, .01)) * smoothstep(.36, .46, c.g / max(c.r, .01))); c = pow(clamp(c, 0., 1.), vec3(1.25)) * 1.27; c = mix(c, .80 + .20 * (1. - exp(-(c - .80) / .20)), step(.80, c));   // richer blacks, brighter lights, soft shoulder
  float l = dot(c, vec3(.3, .6, .1)); vec2 gp = floor(vUv * uRes); float g = h13(vec3(gp, uF)) + h13(vec3(gp + 71., uF + 9.)) - 1.; float g2 = h13(vec3(floor(gp / 2.), uF + 5.)) - .5; c += (g * .6 + g2 * .5) * uGrain * (.35 + 1.1 * sqrt(max(l, 0.)) * (1. - l)); gl_FragColor = vec4(c, 1.); }`;

export function createPost(renderer) {
  const cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const V = (v) => ({ value: v }), S = (fs, u, d = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, defines: d, depthTest: false, depthWrite: false, ...o });
  const go = (m, rt, clear = false) => { quad.material = m; renderer.setRenderTarget(rt); if (clear) renderer.clear(); const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(quad, cam); renderer.autoClear = ac; };   // autoClear would wipe the exposures already added
  const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; let R = null, W = 0, H = 0, SM = -1;
  const uD = { tDepth: V(null), uIP: V(new THREE.Matrix4()), uRes: V(new THREE.Vector2()) }, white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const air = S(AIR, { ...uD, uCW: V(new THREE.Matrix4()), uMM: V(new THREE.Matrix4()), uTM: V(new THREE.Matrix4()), tMS: V(white), tMC: V(white), tTS: V(white), tTC: V(white), tDust: V(null), uMoon: V(new THREE.Vector3()), uTorch: V(new THREE.Vector3()), uTP: V(new THREE.Vector3()), uCam: V(new THREE.Vector3()), uI: V(0), uT: V(0) });
  const uC = { ...uD, tCol: V(null), tAir: V(null), uI: V(0), uW: V(1), uFocus: V(8), uAp: V(0.05), uPx: V(1), uFill: V(1), uAO: V(1.5) }, add = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true };
  const comb = { 14: S(COMBINE, uC, { TAPS: 14 }, add), 40: S(COMBINE, uC, { TAPS: 40 }, add) }, down = S(DOWN, { tCol: V(null), uPxl: V(new THREE.Vector2()), uTh: V(0) }), upm = S(UP, { tCol: V(null), tAdd: V(null), uPxl: V(new THREE.Vector2()), uK: V(1) }), fin = S(FINAL, { tCol: V(null), tBloom: V(null), uF: V(0), uExp: V(1), uAsp: V(1.78), uGrain: V(0.045), uRes: uD.uRes, uFlare: V(new THREE.Vector4()) });
  function resize(w, h, samples) { if (w === W && h === H && samples === SM) return; W = w; H = h; SM = samples; if (R) for (const x of [R.hdr, R.acc, R.air, ...R.d, ...R.u]) x.dispose(); const mk = (k, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)), { ...HF, ...o }); const hdr = mk(1, { depthBuffer: true, samples }); hdr.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); R = { hdr, acc: mk(1), air: mk(2), d: [2, 4, 8, 16, 32, 64].map(k => mk(k)), u: [2, 4, 8, 16, 32].map(k => mk(k)) }; uD.uRes.value.set(w, h); }
  return {
    resize, get hdr() { return R.hdr; },
    begin() { renderer.setRenderTarget(R.acc); renderer.setClearColor(0, 0); renderer.clear(); },
    // one exposure: R.hdr already holds the scene
    expose({ camera, i, n, focus, ap, lights, torchK, dust, t }) {
      uD.tDepth.value = R.hdr.depthTexture; uD.uIP.value.copy(camera.projectionMatrix).invert(); const A = air.uniforms; A.uCW.value.copy(camera.matrixWorld); A.uCam.value.setFromMatrixPosition(camera.matrixWorld); A.uI.value = i; A.uT.value = t; A.tDust.value = dust;
      A.uMM.value.copy(lights.moon.shadow.matrix); A.tMS.value = lights.moon.shadow.map ? lights.moon.shadow.map.texture : white; A.tMC.value = lights.moon.map; A.uMoon.value.set(0.42, 0.60, 1.0).multiplyScalar(0.0068); A.uTM.value.copy(lights.torch.shadow.matrix); A.tTS.value = lights.torch.shadow.map ? lights.torch.shadow.map.texture : white; A.tTC.value = lights.torch.map; A.uTP.value.copy(lights.torch.position); A.uTorch.value.set(1, 0.74, 0.44).multiplyScalar(0.075 * torchK); go(air, R.air);
      uC.tCol.value = R.hdr.texture; uC.tAir.value = R.air.texture; uC.uI.value = i; uC.uW.value = 1 / n; uC.uFocus.value = focus; uC.uAp.value = ap; uC.uPx.value = camera.projectionMatrix.elements[5] * H / 2; uC.uFill.value = n === 1 ? 1 : 1.25 / Math.sqrt(n); go(comb[n > 4 ? 14 : 40], R.acc);
    },
    finish({ frame, exposure = 1, flare = [0, 0, 0, 0] }) {
      let src = R.acc.texture; R.d.forEach((d, i) => { down.uniforms.tCol.value = src; down.uniforms.uPxl.value.set(i ? 1 / R.d[i - 1].width : 1 / W, i ? 1 / R.d[i - 1].height : 1 / H); down.uniforms.uTh.value = i ? 0 : 1.6; go(down, d); src = d.texture; });
      for (let i = R.u.length - 1; i >= 0; i--) { const lo = i === R.u.length - 1 ? R.d[i + 1] : R.u[i + 1]; upm.uniforms.tCol.value = lo.texture; upm.uniforms.tAdd.value = R.d[i].texture; upm.uniforms.uPxl.value.set(1 / lo.width, 1 / lo.height); upm.uniforms.uK.value = 0.95; go(upm, R.u[i]); }
      const F = fin.uniforms; F.tCol.value = R.acc.texture; F.tBloom.value = R.u[0].texture; F.uF.value = frame % 432; F.uExp.value = exposure; F.uAsp.value = W / H; F.uFlare.value.set(...flare); go(fin, null);
    },
  };
}
