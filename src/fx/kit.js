// The matter of the transitions: brush strokes, printed ribbons, paper foam, tesserae, leaves. Everything is instanced and written anew for every t.
import * as THREE from 'three';
import { rng, hash, clamp, lerp, smooth } from '../timeline.js';
import { NOISE } from '../mascot/glsl.js';
import { tileGeometry } from '../mascot/build.js';
import { leafGeometry } from '../mascot/looks.js';
import { Pen, over, claw, puff, ribbon, INKS } from '../paint/print.js';

export { hash, clamp, lerp, smooth, rng };
export const TAU = Math.PI * 2;
export const H = (i, j = 0) => hash(i * 7.31 + j * 19.17 + 3.7);                                 // one random number for piece i, channel j
export const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const norm3 = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const twos = (t) => Math.floor(t * 12 + 1e-4) / 12;                                        // hand-made things are redrawn 12 times a second
export const back = (k, s = 1.9) => { k = clamp(k) - 1; return 1 + k * k * ((s + 1) * k + s); };   // overshoot and settle
export const snap = (k) => { k = clamp(k); return k * k * k; };                                    // slow start, hard arrival
export const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const v3 = (a) => `vec3(${a.map(x => x.toFixed(4)).join(',')})`;

/** Patch a lit material and make the depth material that goes with it. o: key, decl + pos (glsl: sets transformed), nrm (sets objectNormal), fdecl, color, rough, normal, discard, metal */
export function dress(m, o) {
  const vs = (s, lit) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${o.noV ? '' : NOISE}\n${o.decl}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n{ ${o.pos} }`); if (lit) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n{ ${o.nrm} }`); };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, o.uniforms || {}); vs(s, true);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${o.fdecl || ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n${o.discard || ''}\n${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough || ''}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal || ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.glow || ''}`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.metal || ''}`); if (o.coat) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${o.coat}`); };
  m.customProgramCacheKey = () => 'fx:' + o.key;
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6 }); d.side = m.side;
  d.onBeforeCompile = (s) => { Object.assign(s.uniforms, o.uniforms || {}); vs(s, false); if (o.discard) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${o.fdecl || ''}`).replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n${o.discard}`); };
  d.customProgramCacheKey = () => 'fxd:' + o.key; return [m, d];
}
/** A pool of instances with vec4 attributes; put(i, ...arrays) writes, done(n) uploads and hides the mesh when it is empty. */
export class Pool {
  constructor(geo, names, max, [mat, depth], { cast = true, receive = true } = {}) {
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    this.a = names.map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    this.max = max; this.n = 0; this.mesh = new THREE.Mesh(g, mat); this.mesh.customDepthMaterial = depth; this.mesh.frustumCulled = false; this.mesh.castShadow = cast; this.mesh.receiveShadow = receive; this.mesh.visible = false;
  }
  begin() { this.n = 0; return this; }
  put(...v) { if (this.n >= this.max) return; const o = this.n++ * 4; for (let i = 0; i < v.length; i++) { const a = this.a[i].array, q = v[i]; a[o] = q[0]; a[o + 1] = q[1]; a[o + 2] = q[2]; a[o + 3] = q[3]; } }
  done() { this.mesh.visible = this.n > 0; this.mesh.geometry.instanceCount = this.n; if (this.n) for (const a of this.a) { a.clearUpdateRanges?.(); a.addUpdateRange?.(0, this.n * 4); a.needsUpdate = true; } }
}

// ---------- strokes: a body of paint swept along a Bezier curve ----------
// aP0.w = half width, aP1.w = half thickness, aP2.w / aP3.w = the visible part of the curve (from, to), aN = side the flat faces + twist, aC = colour + seed, aD = second colour + shape
// shape: 0 a loaded brush mark, 0..1 a rope that thins in the middle, 2 a torn rope with a drop at its end
const NU = 26, NV = 12;
export const strokeGeometry = (() => { let g; return () => { if (g) return g; g = new THREE.BufferGeometry(); const p = [], n = [], u = [], I = []; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const a = j / NV * TAU; p.push(Math.cos(a), Math.sin(a), i / NU); n.push(0, 0, 1); u.push(i / NU, Math.cos(a)); } for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I); return g; }; })();
const STROKE_V = /* glsl */`
attribute vec4 aP0, aP1, aP2, aP3, aN, aC, aD; varying vec3 vC1, vC2, vS; varying vec2 vSt; varying float vSd, vK, vTop;
vec3 bz(float u) { float v = 1. - u; return v*v*v*aP0.xyz + 3.*v*v*u*aP1.xyz + 3.*v*u*u*aP2.xyz + u*u*u*aP3.xyz; }
vec3 bd(float u) { float v = 1. - u; return 3.*v*v*(aP1.xyz-aP0.xyz) + 6.*v*u*(aP2.xyz-aP1.xyz) + 3.*u*u*(aP3.xyz-aP2.xyz) + 1e-5; }
float girth(float u) { float k = aD.w; if (k > 1.5) { float d = (u-.93)/.075; return (mix(1., .20, pow(u, .45)) + .85*exp(-d*d)) * smoothstep(1.0, .955, u); } float e = min(1., u*9.)*min(1., (1.-u)*9.); float m = 4.*u*(1.-u); if (k > .001) { float b = (u - .34 - .30*fract(aC.w*.37))/.035, b2 = (u - .72)/.022; return mix(1., .10, k*pow(m, .55)) + step(.5, k)*(.26*exp(-b*b) + .12*exp(-b2*b2)); } return sqrt(e) * (.78+.30*sin(u*2.6+.4)) * mix(1., .62, u*u); }
void frame(float u, out vec3 T, out vec3 S, out vec3 N) { T = normalize(bd(u)); vec3 n = aN.xyz; S = normalize(cross(T, n) + 1e-5); N = cross(S, T); float a = aN.w * (u - .4), c = cos(a), s = sin(a); vec3 q = S*c + N*s; N = N*c - S*s; S = q; }`;
const STROKE = { decl: STROKE_V,
  nrm: `float u = mix(aP2.w, aP3.w, position.z); vec3 T, S, N; frame(u, T, S, N); float w = aP0.w, h = aP1.w, fl = step(aD.w, .0005); objectNormal = normalize(S*position.x*h + N*position.y*w); if (fl > .5) objectNormal = normalize(mix(objectNormal, N*sign(position.y+1e-4), .55));`,
  pos: `float u = mix(aP2.w, aP3.w, position.z), fl = step(aD.w, .0005); vec3 T, S, N; frame(u, T, S, N); float g = girth(position.z), x = position.x, y = position.y; float ridge = mix(1., .72 + .55*smoothstep(.55,.92,abs(x)) + .18*sin(aC.w*3. + x*7.), fl*step(0., y)); float head = 1. + fl*.9*exp(-pow((position.z-.93)/.05, 2.));
    transformed = bz(u) + S*x*aP0.w*g + N*y*aP1.w*mix(g, min(1., g*1.4), fl)*ridge*head; vC1 = aC.rgb; vC2 = aD.rgb; vSd = aC.w; vK = aD.w; vSt = vec2(position.z, x); vTop = y; vS = S;` };
const STROKE_F = 'varying vec3 vC1, vC2, vS; varying vec2 vSt; varying float vSd, vK, vTop;';
/** wet oil, the same recipe as Clawd's impasto in the hall */
export function oilPool(max, extra = {}) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.18, specularIntensity: 0.7, envMapIntensity: 0.7 });
  return new Pool(strokeGeometry(), ['aP0', 'aP1', 'aP2', 'aP3', 'aN', 'aC', 'aD'], max, dress(m, { key: 'oil', ...STROKE,
    fdecl: STROKE_F + `float bH, wet; float bris(float v, float u, float s){ float w = v + .05*sin(u*5.+s); return vn(vec3(w*3.4+s*3., u*1.1, s))*.50 + vn(vec3(w*9.+s, u*1.9, s*2.))*.32 + vn(vec3(w*21., u*3., s*5.))*.18; }`,
    discard: 'if (vK < .0005 && vSt.x > .80 && vn(vec3(vSt.y*8.+vSd, vSt.x*2.5, vSd*2.)) < (vSt.x-.80)*3.6) discard; if (vK < .0005 && vSt.x < .06 && vn(vec3(vSt.y*7.+vSd, 1., vSd)) < (.06-vSt.x)*9.) discard;',
    color: 'wet = step(.0005, vK); bH = bris(vSt.y, vSt.x, vSd); diffuseColor.rgb = mix(vC1, vC2, (1.-wet)*smoothstep(.50,.76,bH)*.75 + wet*smoothstep(.35,.7,vn(vec3(vSt.x*4.+vSd, vSt.y, vSd)))*.5); diffuseColor.rgb *= 1. + (1.-wet)*(bH-.5)*.8; diffuseColor.rgb *= mix(1., .72, (1.-wet)*smoothstep(.86,1.,abs(vSt.y)));',
    rough: 'roughnessFactor = clamp(roughnessFactor + (bH-.5)*.35 - wet*.30, .08, .8);',
    normal: '{ float e = .02, d = (bris(vSt.y+e, vSt.x, vSd) - bris(vSt.y-e, vSt.x, vSd)) / (2.*e); normal = normalize(normal - normalize((viewMatrix*vec4(vS,0.)).xyz) * d * .30 * (1.-wet)); }', ...extra }));
}
// ---------- ink: what the woodblock press prints ----------
/** lamp light that comes through thin paper */
export const THROUGH = 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .80, .60) * .22;';
export const PRINT = /* glsl */`
const vec3 iK = ${v3(INKS[0].toArray())}, iD = ${v3(INKS[1].toArray())}, iL = ${v3(INKS[2].toArray())};
vec3 washi(vec2 p) { float f = vn(vec3(p*vec2(9.,60.), 1.))*.5 + vn(vec3(p*vec2(70.,11.), 4.))*.5; return mix(vec3(.80,.665,.45), vec3(.90,.80,.60), f) * (.94 + .12*vn(vec3(p*150., 2.))); }
vec3 printed(vec3 pap, float k, float d, float l, vec2 p) { float gr = vn(vec3(p.x*5., p.y*90., 3.))*.65 + vn(vec3(p.x*13.+4., p.y*50., 8.))*.35; pap *= mix(vec3(1.), iL, clamp(l*(.80+.42*gr), 0., 1.)); pap *= mix(vec3(1.), iD, clamp(d*(.66+.60*gr), 0., 1.05)); return pap * mix(vec3(1.), iK, clamp(k, 0., 1.)); }`;
/** a printed ribbon of water: carved ribs along the flow, a key line on both edges */
export function inkPool(max) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, envMapIntensity: 0.5 });
  return new Pool(strokeGeometry(), ['aP0', 'aP1', 'aP2', 'aP3', 'aN', 'aC', 'aD'], max, dress(m, { key: 'ink', glow: THROUGH, ...STROKE, fdecl: STROKE_F + PRINT,
    discard: 'float edI = 1. - abs(vSt.y) + .22*(vn(vec3(vSt.x*9.+vSd*5., sign(vSt.y)*3., vSd))-.5); if (vSt.x > .72 && edI < (vSt.x-.72)*2.2*(.5+.9*vn(vec3(vSt.y*5.+vSd, vSd, 1.)))) discard;',
    color: `{ vec2 p = vec2(vSt.x*1.7 + vSd, vSt.y*.22 + vSd*3.); float x = vSt.y*3.4 + .35*sin(vSt.x*6.+vSd), id = floor(x), f = fract(x), h = h11(id+vSd*7.), w = .5+.42*sin(vSt.x*(7.+5.*h)+h*9.); float fw = fwidth(x)*1.3+.02; float rib = smoothstep(fw, 0., abs(f-.5)-w*.5);
      float d = .25 + rib*step(h,.62)*.8, l = .85, white = rib*step(.62,h); float ln = smoothstep(.07+fw, .07, abs(abs(f-.5)-w*.5)); float ew = fwidth(vSt.y); float ed = smoothstep(.80-ew, .80+ew, abs(vSt.y)); d *= 1.-white; l *= 1.-white*.95; float foam = smoothstep(.62,.66, abs(vSt.y)+.18*vn(vec3(vSt.x*14.,vSd,0.))) ; d *= 1.-foam; l *= 1.-foam*.9; float k = max(max(ln*(1.-foam)*.9, ed), smoothstep(.05,.0,abs(abs(vSt.y)+.18*vn(vec3(vSt.x*14.,vSd,0.))-.64))); diffuseColor.rgb = printed(washi(p), k, d, l, p); }` }));
}

// ---------- paper foam: cut-outs drawn with the same claws as src/paintings/wave.js ----------
const CELLS = [8, 4], CW = 256; export const FOAM = { heads: 14, puffs: 14, drops: 18, splats: 26, hooks: 30 };
function foamHead(m, x, y, an, l, curl, seed, fingers = 4) {
  const h = (j) => hash(seed * 1.7 + j * 9.1), s = Math.sign(curl); puff(x, y, l * 0.27, 7, seed, m.main);
  for (let j = 0; j < fingers; j++) { const f = j - (fingers - 1) / 2, a = an + f * 0.54 + (h(j) - 0.5) * 0.35, L = l * (1.45 - 0.22 * Math.abs(f - 0.4)) * (0.75 + 0.5 * h(j + 5)), bx = x + Math.cos(an + 1.57) * f * l * 0.24, by = y + Math.sin(an + 1.57) * f * l * 0.24;
    claw(bx, by, a, L, curl * (0.8 + 0.5 * h(j + 9)), l * (0.19 + 0.07 * h(j + 3)), seed + j * 3, m.main, 3);
    const r = (o, e, z) => [0, 1, 2, 3, 4].map(q => { const b = a + curl * 0.10 * q, rr = L * (e + z * q); return [bx + Math.cos(b) * rr + Math.cos(b + 1.57 * s) * l * o, by + Math.sin(b) * rr + Math.sin(b + 1.57 * s) * l * o]; });
    ribbon(r(0.035, 0.10, 0.13), k => l * 0.045 * (1 - k * 0.85), m.lines); ribbon(r(-0.05, 0.02, 0.15), k => l * 0.12 * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.12)), m.shade); }
  const cx = x - Math.cos(an) * l * 0.12, cy = y - Math.sin(an) * l * 0.12; ribbon(Array.from({ length: 23 }, (_, q) => { const b = an + 2.2 * s + q * 0.25 * s, rr = l * (0.27 - 0.0095 * q); return [cx + Math.cos(b) * rr, cy + Math.sin(b) * rr]; }), k => l * 0.04 * Math.sin(Math.PI * Math.min(1, k + 0.12)), m.lines);
}
let ATLAS = null;
export function foamAtlas() { // R key line, G pale blue, B paper: the "over" blocks of the press
  if (ATLAS) return ATLAS; const W = CELLS[0], Hh = CELLS[1], pen = new Pen(W, Hh, W * CW, Hh * CW, 1, over({ a: 0 })), P = over(), K = over({ k: 1 }), LT = over({ l: 0.75 }), T = Math.PI * 2;
  const cell = (i, fn) => { const cx = (i % W) + 0.5 - W / 2, cy = Hh / 2 - 0.5 - Math.floor(i / W), m = { main: new Path2D(), shade: new Path2D(), lines: new Path2D() }, clip = new Path2D(); clip.rect(cx - 0.485, cy - 0.485, 0.97, 0.97); fn(m, cx, cy); pen.clip(clip, () => { pen.stroke(m.main, K, 0.046); pen.fill(m.main, P); pen.fill(m.shade, LT); pen.fill(m.lines, K); }); };
  for (let i = 0; i < 14; i++) cell(i, (m, x, y) => { const s = i % 2 ? 1 : -1; foamHead(m, x - s * 0.02, y - 0.18, 1.57 + s * 0.30, 0.285 + 0.02 * (i % 3), s * (1.5 + 0.10 * i), 3 + i * 5, 4 + (i % 3 === 0 ? 1 : 0)); if (i > 7) foamHead(m, x + s * 0.17, y - 0.20, 1.2, 0.15, s * 1.9, 40 + i, 3); });
  for (let i = 14; i < 18; i++) cell(i, (m, x, y) => { puff(x, y, 0.27, 7 + (i % 3), i * 3, m.main, 0.85); puff(x + 0.06, y - 0.13, 0.12, 5, i, m.shade, 0.5); for (let j = 0; j < 4; j++) { const a = j * 1.4 + i, cx = x + 0.13 * Math.cos(a), cy = y + 0.11 * Math.sin(a); ribbon(Array.from({ length: 16 }, (_, q) => { const b = a + q * 0.3, r = 0.10 - q * 0.005; return [cx + Math.cos(b) * r, cy + Math.sin(b) * r]; }), k => 0.017 * Math.sin(Math.PI * k), m.lines); } });
  for (let i = 18; i < 26; i++) cell(i, (m, x, y) => { const e = (a, b, r, q = 1) => { m.main.moveTo(a + r, b); m.main.ellipse(a, b, r, r * q, 0, 0, T); }, sh = (a, b, r) => { m.shade.moveTo(a + r, b); m.shade.arc(a, b, r, 0, T); };
    if (i < 21) { e(x, y, 0.36); ribbon(Array.from({ length: 12 }, (_, q) => [x + 0.24 * Math.cos(-0.2 - q * 0.16), y + 0.24 * Math.sin(-0.2 - q * 0.16)]), k => 0.07 * Math.sin(Math.PI * k), m.shade); if (i === 20) sh(x, y, 0.17); }
    else if (i < 23) { m.main.moveTo(x, y + 0.42); m.main.bezierCurveTo(x + 0.05, y + 0.12, x + 0.26, y + 0.02, x + 0.24, y - 0.18); m.main.arc(x, y - 0.18, 0.24, 0, -Math.PI, true); m.main.bezierCurveTo(x - 0.26, y + 0.02, x - 0.05, y + 0.12, x, y + 0.42); ribbon([[x + 0.12, y - 0.02], [x + 0.17, y - 0.16], [x + 0.08, y - 0.31]], k => 0.055 * Math.sin(Math.PI * k), m.shade); }
    else if (i === 23) { e(x - 0.13, y + 0.07, 0.22); e(x + 0.17, y - 0.10, 0.17); e(x + 0.13, y + 0.23, 0.09); sh(x - 0.09, y + 0.02, 0.09); }
    else { claw(x - 0.10, y - 0.30, 1.35, 0.72, (i % 2 ? 1 : -1) * 1.7, 0.24, i, m.main, 2); ribbon([[x - 0.08, y - 0.26], [x - 0.02, y], [x + (i % 2 ? -0.06 : 0.12), y + 0.2]], k => 0.05 * (1 - k), m.shade); } });
  for (let i = 26; i < 32; i++) cell(i, (m, x, y) => { const R = rng(i * 7); puff(x, y, 0.22, 9, i * 11, m.main, 0.9); for (let j = 0; j < 9; j++) { const a = j / 9 * T + R(), r = 0.26 + 0.14 * R(), q = 0.02 + 0.045 * R(); m.main.moveTo(x + Math.cos(a) * r + q, y + Math.sin(a) * r); m.main.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, q, 0, T); ribbon([[x + Math.cos(a) * 0.1, y + Math.sin(a) * 0.1], [x + Math.cos(a) * r, y + Math.sin(a) * r]], k => 0.12 * (1 - k) + 0.02, m.main); } puff(x, y, 0.13, 6, i, m.shade); });
  const t = new THREE.CanvasTexture(pen.cv[0]); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return ATLAS = t;
}
// aA = position + size, aB = in-plane angle, tilt x, tilt y, cell, aE = stretch along the angle, bend, blue wash 0..1, unused
export function foamPool(max) {
  const g = new THREE.PlaneGeometry(1, 1, 5, 5), m = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.55 }), U = { tFoam: { value: foamAtlas() } };
  const R3 = 'mat3 rotC() { float a = aB.x, b = aB.y, c = aB.z; mat3 z = mat3(cos(a),sin(a),0., -sin(a),cos(a),0., 0.,0.,1.), x = mat3(1.,0.,0., 0.,cos(b),sin(b), 0.,-sin(b),cos(b)), y = mat3(cos(c),0.,-sin(c), 0.,1.,0., sin(c),0.,cos(c)); return y*x*z; }';
  return new Pool(g, ['aA', 'aB', 'aE'], max, dress(m, { key: 'foam', glow: THROUGH, uniforms: U, noV: true, decl: `attribute vec4 aA, aB, aE; varying vec2 vUvF; varying float vWash, vSeedF, vFlip; ${R3}`,
    nrm: 'vec3 n = rotC() * normalize(vec3(-aE.y*position.x*2., -aE.y*position.y*2., 1.)); vFlip = sign(n.z + 1e-4); objectNormal = normalize(n*vFlip + vec3(0., .75, .9)) * vFlip;',
    pos: `vec2 c = vec2(mod(aB.w, ${CELLS[0]}.), floor(aB.w/${CELLS[0]}.)); vUvF = vec2((c.x + .015 + uv.x*.97)/${CELLS[0]}., 1. - (c.y + .985 - uv.y*.97)/${CELLS[1]}.); vWash = aE.z; vSeedF = aB.w + aA.w*7.; vec3 p = position; p.z += aE.y*dot(p.xy, p.xy); p.y *= aE.x; p.x /= sqrt(max(aE.x, .2)); transformed = aA.xyz + rotC() * (p * aA.w);`,
    fdecl: 'uniform sampler2D tFoam; varying vec2 vUvF; varying float vWash, vSeedF; vec4 fT;' + PRINT, discard: 'fT = texture2D(tFoam, vUvF); if (fT.b < .5) discard;',
    color: `{ vec2 p = vUvF*vec2(2.,1.)*2.3 + vSeedF; float k = smoothstep(.35,.65,fT.r); diffuseColor.rgb = printed(washi(p), k, vWash*.8*(1.-k), max(fT.g, vWash)*(1.-k*.5), p); }` }));
}

// ---------- tesserae and leaves ----------
const SMALTI = [0xD97757, 0xC95F3C, 0xE58B62, 0xB84A30, 0xE0A070, 0x9C3B2A, 0xD9683F].map(lin), GOLDS = [0xF0B93C, 0xFFD873, 0xDDA033].map(lin), BLUES = [0x1F3F9A, 0x2A5FC0, 0x2E8FB0, 0x7FD0D8, 0x16285E].map(lin);
export const tileTint = (i, gold = 0.12, blue = 0) => { const a = H(i, 90), k = 0.82 + 0.34 * H(i, 91), c = a < gold ? GOLDS[Math.floor(H(i, 92) * 3)] : a < gold + blue ? BLUES[Math.floor(H(i, 92) * 5)] : SMALTI[Math.floor(H(i, 92) * 7)]; return [c[0] * k, c[1] * k, c[2] * k, a < gold ? 1 : 0]; };
const QUAT = 'vec3 qr(vec4 q, vec3 v) { return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }';
// aA = position + size, aQ = quaternion, aC = colour + gold, aE = (proportion, thickness, blush of light, seed)
export function chipPool(max) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 1.25 });
  return new Pool(tileGeometry(), ['aA', 'aQ', 'aC', 'aE'], max, dress(m, { key: 'chip', noV: true, decl: `attribute vec4 aA, aQ, aC, aE; varying vec4 vCc; varying vec3 vOo; varying float vLit; ${QUAT}`, nrm: 'objectNormal = qr(aQ, normal);',
    pos: 'vCc = aC; vOo = position + aE.w*7.; vLit = aE.z; transformed = aA.xyz + qr(aQ, position * vec3(aA.w*aE.x, aA.w*aE.y, aA.w));', fdecl: 'varying vec4 vCc; varying vec3 vOo; varying float vLit;',
    color: '{ float s = fbm(vOo*vec3(1.6,1.,1.6)), sp = vn(vOo*9.); diffuseColor.rgb = vCc.rgb * (.80+.42*s) * (1.-.35*smoothstep(.70,.86,sp)*(1.-vCc.w)) * (1.+vCc.w*(.25+.5*smoothstep(.55,.75,sp))) * (1.+vLit); }', rough: 'roughnessFactor = mix(.24, .22, vCc.w);', metal: 'metalnessFactor = vCc.w*.62;' }));
}
export function leafPool(max) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide, envMapIntensity: 0.8 }), g = leafGeometry().clone(); g.translate(0, -0.5, 0);
  return new Pool(g, ['aA', 'aQ', 'aC', 'aE'], max, dress(m, { key: 'leaf', noV: true, decl: `attribute vec4 aA, aQ, aC, aE; varying vec4 vCc; varying vec2 vLu; ${QUAT}`, nrm: 'objectNormal = qr(aQ, normal);',
    pos: 'vCc = aC; vLu = uv; vec3 p = position; p.z += aE.y*p.y*p.y; transformed = aA.xyz + qr(aQ, p * aA.w);', fdecl: 'varying vec4 vCc; varying vec2 vLu;',
    color: '{ float u = abs(vLu.x-.5)*2., vein = smoothstep(.10,.0,abs(fract(vLu.y*7.-u*1.6)-.5)) * .35 + smoothstep(.10,.02,u)*.6; diffuseColor.rgb = vCc.rgb * (.72+.5*vn(vec3(vLu*vec2(5.,9.), vCc.w))) * (1.+vein); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.20,.03), smoothstep(.55,.9,vn(vec3(vLu*4., vCc.w+5.)))*.6); }' }));
}
export const LEAVES = [0x4E8A34, 0x3C7430, 0x6B9C3A, 0x2F5E2C].map(lin);
const Q = new THREE.Quaternion(), Ax = new THREE.Vector3(), Q2 = new THREE.Quaternion();
/** tumbling: turns about a private axis, on top of a fixed start attitude */
export function spin(i, a) { Ax.set(H(i, 60) - 0.5, H(i, 61) - 0.5, H(i, 62) - 0.5).normalize(); Q.setFromAxisAngle(Ax, a); Ax.set(H(i, 63) - 0.5, H(i, 64) - 0.5, H(i, 65) - 0.5).normalize(); Q2.setFromAxisAngle(Ax, H(i, 66) * 6.28); Q.multiply(Q2); return [Q.x, Q.y, Q.z, Q.w]; }
