// The physical canvas: takes the two textures of a painting module and makes a thing of them that hangs on a wall.
// Weave of the linen, craquelure, yellowed varnish with uneven gloss, impasto lit by the picture lamp, the moon and the torch.
import * as THREE from 'three';
import { surface } from './surfaces.js';

const CODE = /* glsl */`
  vec2 cu = vUv0; vec4 rl = texture2D(tRel, cu); alb = max(texture2D(tCol, cu).rgb, 0.) * uGain; vec2 p = vWP.xy; vec3 rn = rl.rgb * 2. - 1.;
  #if METALB == 1
    rn.z = sqrt(max(1. - dot(rn.xy, rn.xy), .05));
  #endif
  vec4 d = texture2D(tDetail, p * .16 + uSeed), d2 = texture2D(tDetail, p * .62 + uSeed);
  float px = fwidth(p.x) + fwidth(p.y); rough = rl.a; vec2 slope = rn.xy / max(rn.z, .25) * uRelief; vec2 b = min(cu, 1. - cu) * uSize; float edge = min(b.x, b.y);
  #if MEDIUM == 0                                            // oil on linen
    float f = 1. - smoothstep(.006, .022, px); vec2 q = p * 62.; float a1 = sin(q.x * 3.14159), a2 = sin(q.y * 3.14159), ov = step(0., a1 * a2); vec2 wv = vec2(cos(q.x * 3.14159) * a1 * (1. - ov * .6), cos(q.y * 3.14159) * a2 * (.4 + ov * .6)); float thin = (1. - smoothstep(.06, .30, length(slope))) * smoothstep(.0, .10, dot(alb, vec3(.33))) * .62; slope += wv * .17 * f * thin; alb *= 1. - .10 * f * thin * (1. - abs(a1 * a2));
    vec2 cq = p * .47 + uSeed * 1.7; float ca = texture2D(tDetail, cq).a; float ck = ca * smoothstep(.44, .60, d2.r + .3 * (d.r - .5)) * .8; ck = sat(ck); vec2 e = vec2(1. / 1024., 0.); vec2 cg = vec2(ca - texture2D(tDetail, cq + e * 1.5).a, ca - texture2D(tDetail, cq + e.yx * 1.5).a); slope += cg * .14 * ck; alb *= 1. - ck * vec3(.34, .40, .46);
    float yel = .35 + .65 * d.r; alb *= mix(vec3(1.), vec3(1.01, .94, .78), yel * .55); float bloomy = smoothstep(.56, .80, d2.r + (d.r - .5) * .6); rough = clamp(mix(rough * .72, .74, bloomy * .6) + ck * .3, .16, .9); spec = 1.1;
  #elif MEDIUM == 1                                          // woodblock print on laid paper
    float f = 1. - smoothstep(.006, .03, px); float fib = texture2D(tDetail, p * vec2(.9, 5.)).g * .6 + texture2D(tDetail, p * vec2(5., .8) + .3).g * .4; slope += (texture2D(tMicro, p * .55).rg - .5) * .30 + vec2(0., sin(p.y * 190.) * .035 * f); alb *= .93 + .14 * fib; rough = clamp(rough, .55, .95); vec2 fold = abs(fract(p / vec2(4.0, 2.5) + vec2(.35, .5)) - .5); float fo = exp(-pow(abs(cu.x - .5) * uSize.x * 26., 2.)); slope.x += fo * .25 * sign(cu.x - .5); alb *= 1. - .10 * fo; alb = mix(alb, alb * vec3(.90, .74, .50), smoothstep(.58, .78, d.r) * .45); spec = .5;
  #else                                                      // glass and gold tesserae in lime
    #if METALB == 1
      metal = rl.b;                                          // gold leaf under glass: a real metal, it flashes with its tilt
    #endif
    rough = clamp(rl.a + .10 * d2.b, .12, .9); alb = mix(alb, alb * vec3(1.05, .96, .82), .5); float grimeM = smoothstep(.55, .75, d.r) * .25; alb *= 1. - grimeM; rough += grimeM * .3; spec = 1.3;
  #endif
  N = normalize(vec3(slope, 1.)); ao = mix(.35, 1., smoothstep(-.02, .22, edge)); alb *= mix(.72, 1., smoothstep(0., .10, edge));
`;
export function canvasMaterial(tex, { medium = 0, gain = 1, relief = 1, size, seed = 0, metalInB = false, env = 1 }) {
  const U = { tCol: { value: tex[0] }, tRel: { value: tex[1] }, uGain: { value: gain }, uRelief: { value: relief }, uSeed: { value: seed }, uSize: { value: new THREE.Vector2(...size) } };
  const m = surface('canvas' + medium + metalInB, { base: medium, uniforms: U, code: CODE.replace(/MEDIUM/g, String(medium)).replace(/METALB/g, metalInB ? '1' : '0'), pars: 'uniform sampler2D tCol, tRel; uniform float uGain, uRelief;\n', color: false, env }); m.userData.U = U; return m;
}

// Shown until the real painting module exists: a loose underpainting of the scene in umber and white, with the sitter in it.
export async function placeholder(key, P, { THREE: T, mascot }) {
  const W = { home: [1536, 1600], wave: [2640, 1650], mosaic: [2304, 1650], still: [2304, 1650] }[key].map(v => v / 2), look = { home: 'oil', wave: 'print', mosaic: 'mosaic', still: 'master' }[key];
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(2 * Math.atan(P.h / 2 / 9) * 180 / Math.PI, P.w / P.h, 0.1, 100); cam.position.set(P.x, P.y, 9); const c = mascot.create(look); scene.add(c.root, new T.HemisphereLight(0xffe0b0, 0x40302a, 2)); const l = new T.DirectionalLight(0xffe8c8, 3); l.position.set(-3, 5, 6); scene.add(l);
  const bg = { home: [0.10, 0.09, 0.05], wave: [0.42, 0.40, 0.30], mosaic: [0.72, 0.45, 0.10], still: [0.05, 0.03, 0.02] }[key];
  const back = new T.Mesh(new T.PlaneGeometry(P.w * 2, P.h * 2), new T.ShaderMaterial({ uniforms: { c: { value: new T.Vector3(...bg) } }, vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; void main() { float s = sin(v.x * 6. + sin(v.y * 3.) * 2.) * sin(v.y * 5. + v.x); gl_FragColor = vec4(c * (1. + .5 * s) * (1.4 - .12 * length(v)), 1.); }' })); back.position.set(P.x, P.y, -4); scene.add(back);
  const rt = new T.WebGLRenderTarget(W[0], W[1], { type: T.HalfFloatType, samples: 4 }), M = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { a: { value: rt.texture } }, vertexShader: 'out vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'in vec2 u; uniform sampler2D a; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; void main() { o0 = texture(a, u); vec2 q = u * vec2(90., 110.); o1 = vec4(.5 + .16 * sin(q.x + sin(q.y * 1.3)), .5 + .16 * cos(q.y + sin(q.x)), .9, .5); }', depthTest: false }), quad = new T.Mesh(new T.PlaneGeometry(2, 2), M); quad.frustumCulled = false; const qs = new T.Scene(); qs.add(quad);
  return { size: W, render(t, target, renderer) { c.update(t); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(target); renderer.render(qs, cam); renderer.setRenderTarget(null); } };
}
