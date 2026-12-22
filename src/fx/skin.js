// The hook. The painted surface itself bulges: one wet, glossy skin that carries the picture on it. The corner of his body and the nub press out
// under it like a hand in latex, folds run back to the canvas. Then the skin opens at the tip and slides back over the nub, a thick roll of paint;
// a collar stays on the wrist and six long strands with beads hang between it and the canvas, and snap one by one. A function of t only.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, dress, lin } from './kit.js';
import { PAINTINGS } from '../timeline.js';
import { act } from '../mascot/acting.js';
import { bulgeAt } from './strokes.js';

const P = PAINTINGS.home, f3 = (v) => v.toFixed(4), c = (h) => `vec3(${lin(h).map(f3).join(',')})`;
// strands: angle on the canvas (degrees), distance of the foot from the nub, moment it snaps, thickness, seed
const STR = [[152, 0.86, 1.86, 1.0, 1], [181, 1.02, 2.13, 1.15, 2], [207, 0.88, 1.97, 0.85, 3], [236, 0.80, 2.06, 1.1, 4], [268, 0.66, 1.80, 0.9, 5], [121, 0.74, 1.74, 0.8, 6]];
const lift = new THREE.Matrix4().makeTranslation(0, 0.52, 0), white = new THREE.DataTexture(new Uint8Array([128, 128, 255, 128]), 1, 1); white.needsUpdate = true;
export const SKIN_U = { uT: { value: 0 }, uTip: { value: new THREE.Vector3() }, uH: { value: 0 }, uB: { value: new THREE.Vector4(0, 0, 0, 1) }, uInv: { value: new THREE.Matrix4() }, uE: { value: -1 }, uK: { value: 1 }, uBody: { value: 0 }, uCol: { value: 0 }, tCol: { value: white }, tRel: { value: white } };

const VERT = /* glsl */`
uniform float uT, uH, uE, uK, uBody, uCol; uniform vec3 uTip; uniform vec4 uB; uniform mat4 uInv; attribute vec4 aS; varying vec4 vQ; varying vec3 vWp;
const float RN = .218;
float sdB(vec3 p) { vec3 q = abs(p) - vec3(.325, .195, .105); return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - .175; }
// how far his body reaches out of the canvas at this place (negative: still behind it)
float bodyZ(vec2 p) { vec3 o = (uInv*vec4(p, .45, 1.)).xyz, d = mat3(uInv)*vec3(0., 0., -1.); float t = 0.; for (int i = 0; i < 16; i++) t += max(sdB(o + d*t), 0.)*1.85; return max(.45 - t, -.32); }
float smx(float a, float b, float k) { float h = clamp(.5 + .5*(a - b)/k, 0., 1.); return mix(b, a, h) + k*h*(1. - h); }
float rim(float a) { return .80 + .16*max(-cos(a), 0.) + .10*max(sin(a), 0.) + .03*sin(a*3. + 1.); }
float edgeAt(float a) { return uE + (.022*sin(a*2. + 1.) + .016*sin(a*3. + .4) + .007*sin(a*7.))*smoothstep(.10, .34, uE); }
// s = 0 the tip, .22 the widest part of the nub, .45 the wrist, 1 the canvas
vec3 base(float a, float s, out float hb) {
  float R = rim(a), k = smoothstep(.02, .13, uH), w = clamp((s - .45)/.55, 0., 1.), zw = uH*.36, r, z;
  if (s < .22) { float f = s/.22*1.5708; r = RN*sin(f); z = uH - RN*(1. - cos(f)); } else if (s < .45) { float f = (s - .22)/.23; r = RN + .012*f*f; z = mix(uH - RN, zw, f); } else { r = RN + .012 + (R - RN - .012)*pow(w, 1.25); z = zw*pow(1. - w, 2.6); }
  float r0 = R*pow(s, 1.15), z0 = uH*exp(-pow(r0/.30, 2.)); r = mix(r0, r, k); z = mix(z0, z, k);
  if (r < RN) z = max(z, uTip.z - RN + sqrt(max(RN*RN - r*r, 0.)) + .014);
  vec2 d = vec2(cos(a), sin(a)), p = uTip.xy + d*r; float ten = k*smoothstep(.20, .46, s)*(1. - smoothstep(.52, .98, s))*(uE < 0. ? 1. : smoothstep(.10, .34, s - uE));
  float n = a*9. + .9*sin(a*2. + 1.) + .5*sin(a*3.), rd = pow(.5 + .5*cos(n), 2.2), rd2 = pow(.5 + .5*cos(a*17. + 2.*sin(a)), 3.); z += (rd*.055 + rd2*.018 - .012)*ten; p += d*(rd*.022)*ten;
  hb = bodyZ(p); z = smx(z, hb + mix(-.03, .022, uBody), .05); vec2 q = (p - uB.xy)/uB.w; z += uB.z*exp(-dot(q, q)); return vec3(p, z*uK + .004 - .05*(1. - uK)); }
vec3 skin(float a, float s, out float hb) { s = max(s, .004); vec3 p = base(a, s, hb); if (uE < 0.) return p;
  float t1, e = .012; vec3 A = base(a + .02, s, t1) - p, B = base(a, s + e, t1) - p, n = normalize(cross(B, A)); float d = s - edgeAt(a), lob = (.85 + .25*sin(a*2. + 2.) + .14*sin(a*5.))*smoothstep(.0, .22, uE);
  float roll = .0*uK*uK*lob*exp(-pow((d - .100)/.080, 2.)) - .035*smoothstep(0., .2, uE)*exp(-pow(d/.018, 2.)); return p + n*roll; }
// the lip: the skin gathered into one fat, wet, uneven roll that rides back over the nub in front of the edge
float lipZ(float a) { float e = max(edgeAt(a), 0.) + .02, f = min(e/.22, 1.)*1.5708; return e < .22 ? uTip.z + .014 - RN*(1. - cos(f)) : mix(uTip.z + .014 - RN, uH*.36, min((e - .22)/.23, 1.)); }
vec3 collar(float a, float b) { float e = max(edgeAt(a), 0.) + .02, f = min(e/.22, 1.)*1.5708, low = pow(max(cos(a + 1.75), 0.), 5.), fat = (.038 + .016*sin(a*2. + .7) + .009*sin(a*3. + 2.) + .004*sin(a*7. + 1.) + .034*low)*uCol, R = RN*sin(f) + .006 + fat*.55; return vec3(uTip.xy + vec2(cos(a), sin(a))*(R + fat*cos(b)), lipZ(a) + fat*1.25*sin(b) + (.030*sin(a + .6) + .014*sin(a*3. + 1.5) - .02*low)*uCol); }
// aS: angle, distance, snap, seed; position.x along (0 nub .. 1 canvas), position.y round; returns the axis
vec3 rope(float u, out float rad) { float a = aS.x, sd = aS.w, W = fract(aS.z), ts = floor(aS.z)*.001; vec2 d = vec2(cos(a), sin(a)); float grow = smoothstep(1.545, 1.68, uT), D = mix(.30, aS.y, 1. - pow(1. - grow, 2.));
  float zc = lipZ(a); vec3 A = vec3(uTip.xy + d*(RN + .06), zc), B = vec3(${f3(-13.24)} + d.x*D, -.80 + d.y*D, -.05), C; float L = length(B - A), near = smoothstep(ts - .14, ts, uT), aft = max(0., uT - ts);
  float th = W*.030; float half2 = .5; float uu = u, g = 1.;
  if (aft > 0.) { float side = step(.5, u), v = side > .5 ? (1. - u)*2. : u*2., kk = exp(-aft*13.)*(1. + .25*sin(aft*55.)), len = .5*kk + .05*(1. - smoothstep(.10, .34, aft)); uu = side > .5 ? 1. - v*len : v*len; g = 1. - smoothstep(.12, .36, aft); float q = (v - .90)/.075; rad = (.35*th + .034*exp(-uu*L/.035)*(1. - side) + .016*exp(-(1. - uu)*L/.05)*side + .021*exp(-q*q))*g*(1. - smoothstep(.90, .96, v)); }
  else { float x = (u - .36 - .20*fract(sd*.37) - .16*(uT - 1.6))*L, y = (u - .72 - .08*sin(sd))*L, b1 = x/(x > 0. ? .024 : .062), b2 = y/(y > 0. ? .016 : .040), hair = th*mix(.62, .16, near)*(1. - .55*smoothstep(1.62, 1.95, uT)*sin(u*3.1416));
    rad = hair + .044*exp(-u*L/.085) + .030*exp(-(1. - u)*L/.075) + .034*W*exp(-b1*b1)*(1. + .15*sin(sd*5.)) + step(.5, fract(sd*.41))*.017*exp(-b2*b2); rad *= smoothstep(1.545, 1.60, uT); }
  C = mix(A, B, uu); float sag = (.13*L*(1. - .5*near) + .012*sin(uT*37. + sd*3.)*near)*(aft > 0. ? exp(-aft*8.) : 1.); C.y -= sag*4.*uu*(1. - uu); C.z = mix(A.z, B.z, uu) + .34*uu*(1. - uu)*(aft > 0. ? exp(-aft*8.) : 1.); return C; }
vec3 pt(vec2 q, out float hb) { hb = 0.; if (aS.y < 0.) return aS.w < .5 ? skin(q.x, q.y, hb) : collar(q.x, q.y*6.28318); hb = uT > floor(aS.z)*.001 ? 1. : 0.; float r, r2; vec3 o = rope(q.x, r), T = normalize(rope(min(1., q.x + .01), r2) - rope(max(0., q.x - .01), r2) + 1e-6), S = normalize(cross(T, vec3(0., .2, 1.))), N = cross(S, T); return o + (S*cos(q.y*6.28318) + N*sin(q.y*6.28318))*r; }`;

export function createSkin() {
  const pos = [], att = [], idx = []; const grid = (nx, ny, X, Y, s) => { const b = pos.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pos.push(X(i / nx), Y(j / ny), 0); att.push(...s); } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i, d = a + nx + 1; idx.push(a, d, a + 1, d, d + 1, a + 1); } };
  grid(200, 96, x => x * TAU, y => y, [0, -1, 0, 0]); grid(120, 12, x => x * TAU, y => y, [0, -1, 0, 1]); for (const [a, r, ts, w, sd] of STR) grid(64, 12, x => x, y => y, [a / 360 * TAU, r * 1.12, Math.round(ts * 1000) + w * 0.7, sd]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(att, 4)); g.setIndex(idx);
  const U = SKIN_U, UV = `(vWp.xy - vec2(${f3(P.x)}, ${f3(P.y)}))/vec2(${f3(P.w)}, ${f3(P.h)}) + .5`;
  const [mat, depth] = dress(new THREE.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.09, envMapIntensity: 0.8, side: THREE.DoubleSide, transparent: true }), { key: 'skin2', uniforms: U, coat: 'material.clearcoat *= mix(.0, 1., wO); material.specularColor *= mix(.22, 1., wO);', decl: VERT,
    nrm: 'float h_, e = aS.y < 0. ? .008 : .006; vec2 q = position.xy; if (aS.y < 0. && aS.w < .5) q.y = clamp(q.y, .012, .99); vec3 A = pt(q + vec2(e, 0.), h_) - pt(q - vec2(e, 0.), h_), B = pt(q + vec2(0., e), h_) - pt(q - vec2(0., e), h_); vec3 n = cross(B, A); objectNormal = length(n) > 1e-12 ? normalize(n) : vec3(0., 0., 1.);',
    pos: 'float hb; transformed = pt(position.xy, hb); vWp = transformed; vQ = vec4(position.xy, hb, aS.y < 0. ? aS.w : 2.);',
    fdecl: `uniform sampler2D tCol, tRel; uniform float uE, uT, uK; uniform vec3 uTip; varying vec4 vQ; varying vec3 vWp; float wO; float edgeF(float a) { return uE + (.022*sin(a*2. + 1.) + .016*sin(a*3. + .4) + .007*sin(a*7.))*smoothstep(.10, .34, uE); }`,
    discard: `#ifndef STANDARD
if (vQ.w < .5 && uE >= 0. && vQ.y < edgeF(vQ.x) + .02) discard;
#endif
if ((vQ.w < .5 && vQ.y > .995) || vQ.w > 1.5 && vQ.z > .5 && abs(vQ.x - .5) < .018) discard;`,
    color: `{ vec2 uv = ${UV}; vec3 pic = max(texture2D(tCol, uv).rgb, 0.); vec3 me = vec3(0.); for (int i = 0; i < 4; i++) me += texture2D(tCol, (vec2(-13.46, -.55) + vec2(mod(float(i), 2.)*.10, float(i/2)*.16) - vec2(${f3(P.x)}, 0.))/vec2(${f3(P.w)}, ${f3(P.h)}) + .5).rgb*.25;
      float r = length(vWp.xy - uTip.xy); wO = vQ.w > .5 ? 1. : max(smoothstep(-.05, .0, vQ.z + .015), smoothstep(.40, .27, r)*smoothstep(.0, .07, uTip.z + .02)); if (vQ.w < .5 && uE >= 0.) wO = max(wO, smoothstep(.17, .09, vQ.y - edgeF(vQ.x)));
      vec3 wet = mix(me, ${c(0xDC6238)}, .55); float s = vn(vec3(vWp.xy*5., 3.)), s2 = vn(vec3(vQ.x*3., vQ.y*2.5, 5.)); wet = mix(wet, wet*vec3(1.12, 1.35, 1.3), smoothstep(.5, .8, s2)*.5); wet *= .88 + .24*s; diffuseColor.rgb = mix(pic, wet, wO); if (vQ.w < .5) { diffuseColor.a = smoothstep(.995, .80, vQ.y); if (uE >= 0. && vQ.y < edgeF(vQ.x) + .02) { diffuseColor.a = mix(.62, .0, smoothstep(1.56, 2.02, uT + .10*vn(vec3(vWp*7.)))); if (diffuseColor.a < .02) discard; } } }`,
    rough: 'roughnessFactor = mix(.58, .27, wO);',
    normal: `{ vec2 uv = ${UV}; vec3 rn = texture2D(tRel, uv).rgb*2. - 1.; normal = normalize(normal + (viewMatrix*vec4(rn.xy, 0., 0.)).xyz*.85*(1. - wO)*step(vQ.w, .5)); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.customDepthMaterial = depth; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; const group = new THREE.Group(); group.add(mesh);
  return { group, update(t) {
    const on = t > 1.17 && t < 2.30; group.visible = on; if (!on) return; const a = act(t), p = a.armL.tip, b = bulgeAt(t), z = p.z; U.uT.value = t;
    const k = smooth(1.17, 1.33, t), wait = 0.15 * k * k; U.uTip.value.set(lerp(-13.24, p.x, smooth(1.28, 1.36, t)), lerp(-0.77, p.y, smooth(1.28, 1.36, t)), z); U.uH.value = Math.max(z + 0.016, 0.5 * (wait + z + 0.016 + Math.hypot(wait - z - 0.016, 0.06)) * k); // smooth max: first a swelling, then the nub itself
    if (b) U.uB.value.set(b.x, b.y, b.amount, b.sigma); else U.uB.value.set(p.x, p.y, 0, 1);
    U.uInv.value.copy(a.M).multiply(lift).invert(); U.uBody.value = smooth(1.18, 1.27, t) * (1 - smooth(2.02, 2.22, t));
    const e = clamp((t - 1.47) / 0.13); U.uE.value = t < 1.47 ? -1 : lerp(0.0, 0.27, e * e * (3 - 2 * e)) + 0.04 * smooth(1.7, 2.0, t); U.uK.value = 1 - smooth(2.04, 2.22, t); U.uCol.value = smooth(1.475, 1.56, t) * (1 - smooth(2.06, 2.2, t));
  } };
}
