// Everything made of tesserae. THE COAT: stones fly in and click onto him before the mosaic, slide off like a dropped tray after it, burst off him at home.
// THE RING: gold leaf stands up out of the picture in one travelling wave.
import * as THREE from 'three';
import { BEATS, PAINTINGS } from '../timeline.js';
import { act, TILE_WINDOWS } from '../mascot/acting.js';
import { H, clamp, lerp, smooth, lin, rng, chipPool, dress } from './kit.js';
import { tileGeometry } from '../mascot/build.js';
import { PARTS } from '../mascot/looks.js';

// The hero wears his own stones between tileOn and tileOff (TILE_WINDOWS in src/mascot/acting.js). The coat is the same shell of stones on a spare rig,
// and it shows a stone only outside that window: while it flies in, and after it has let go. So the hand-over is exact, stone by stone.
const JOBS = [ // [from, to] = when the coat is on stage, win = index into TILE_WINDOWS (-1 = the burst), from = where the cloud hangs, in body widths
  { a: 5.02, b: 5.62, win: 0, from: [-0.80, -0.22, -0.20], wind: [0, 0, 0] }, { a: 6.66, b: 7.35, win: 0, from: [0, 0, 0], wind: [-1.5, 0, 0.5] },
  { a: 10.55, b: 11.60, win: 1, from: [0.90, -0.10, -0.20], wind: [10, 0, 0.3] }, { a: 11.64, b: 11.95, win: 2, from: [0.90, -0.10, -0.20], wind: [0, 0, 0] }, { a: 13.05, b: 13.62, win: -1, from: [0, 0, 0], wind: [0, 0, 0] },
];
const FLY = /* glsl */`uniform float uT; uniform vec4 uC; uniform vec3 uFrom; uniform float uMode, uHang; uniform vec3 uG, uPart; varying float vAir;
float tOn2(float g) { return mix(uC.x, uC.y, g); } float tOff2(float g) { return mix(uC.z, uC.w, 1. - g); } float cb(float k) { k = clamp(k, 0., 1.); return k*k*k; }`;
/** the stones know their place on the body (instanceMatrix); here they only learn when to come and where to go */
const MOVE = /* glsl */`{ vec3 nb = normalize(instanceMatrix[1].xyz), tb = instanceMatrix[3].xyz; float ra = aRnd.x, rb = aRnd.y, rc = aRnd.z, S = 0.; vec3 off = vec3(0.); float sc2 = 1., tw = 0.;
  // coming: from a loose cloud, along a bent path, slow then hard; a short bounce of the scale when it clicks
  float tl = tOn2(aG), to = tOff2(aG), dur = .10 + .08*rb, k = clamp((uT - tl + dur)/dur, 0., 1.); if (uMode < .5 && uT < tl) { float e = 1. - cb(k); vec3 far = uFrom*(.7+.9*rc) + (aRnd.xyz-.5)*vec3(1.2,1.0,.35) + nb*(.25+.5*rb); off += far*e + vec3(0., .35*sin(3.14159*k)*(rb-.5), .04*sin(3.14159*k)); tw += e*(7. + 9.*ra); sc2 *= smoothstep(0., .25, k) * 1.; }
  // leaving
  else if (uMode < .5) { float a = uT - to; if (a <= 0.) { a = 0.; sc2 = 0.; } off += nb*(1.2+1.6*rb)*a + vec3(normalize(tb.xy + 1e-3)*(1.4+2.4*rc)*smoothstep(.2,.7,nb.z), 0.)*a + uFrom*0. + uG*a*(.6+.9*rc) + vec3((rc-.5)*1.2, .9*rb, .5+.8*ra)*a + vec3(0.,-8.5,0.)*a*a; tw += a*(16.+22.*ra); sc2 *= (1. - smoothstep(.10+.16*rb, .20+.18*rb, a)) * (1. - smoothstep(uC.w + .0, uC.w + .09, uT)*smoothstep(.0, .2, tb.z + off.z)); }
  else { float a = max(0., uT - mix(13.055, 13.10, ra)); sc2 = step(1e-5, a); vec3 v0 = nb*(.9+1.3*rb) + (aRnd.zxy-.5)*1.3 + vec3(0.,.5,0.); float d = (1. - exp(-9.*a))/9.; off += (v0*vec3(1.5,1.35,1.) + vec3(0.,.15,2.3+2.2*rc)*step(.25, nb.z))*d*1.9 + vec3(0.,-.9,0.)*a*a; tw += d*(26.+40.*ra) + a*3.; sc2 *= 1. - smoothstep(uHang-.02+.09*rc, uHang+.05+.09*rc, uT); }
  // whatever is in the air keeps out of a window in front of his face: it slides round the rim, so the eyes and the mouth always show
  vAir = clamp(length(off)*9., 0., 1.); { vec3 c = tb + uPart + off; vec2 W2 = uMode < .5 ? vec2(.47, .33) : vec2(.64, .47), q = (c.xy - vec2(0., .0))/W2; float r = length(q), front = (uMode < .5 ? smoothstep(.0, .20, c.z) : 1.)*smoothstep(.02, .16, length(off)); if (r < 1.) off.xy += (r > .02 ? q/r : vec2(0., 1.))*(1. - r)*W2*front; }
  float fm = smoothstep(.3, .7, nb.z)*(1. - smoothstep(.85, 1.15, length((tb + uPart).xy/vec2(.44, .30)))); if (uMode < .5) sc2 *= uT < tl ? mix(1., smoothstep(.60, .85, k), fm) : 1. - fm*smoothstep(.015, .05, uT - to); else { vec3 c = tb + uPart + off; sc2 *= 1. - max(smoothstep(.3, .6, nb.z)*step(length((tb + uPart).xy/vec2(.50, .38)), 1.15), smoothstep(1.0, .86, length(c.xy/vec2(.46, .32)))); }
  float ca = cos(tw), sa = sin(tw); vec3 ax2 = normalize(aRnd.zyx - .5 + 1e-3); mat3 im2 = mat3(instanceMatrix); vec3 s2 = vec3(dot(im2[0],im2[0]), dot(im2[1],im2[1]), dot(im2[2],im2[2])); vec3 w = im2*transformed; w = (w*ca + cross(ax2, w)*sa + ax2*dot(ax2, w)*(1.-ca)) * sc2 + off; transformed = transpose(im2)*w/s2; }`;

export function createTiles({ mascot, scene }) {
  const group = new THREE.Group(), U = { uPart: { value: new THREE.Vector3() }, uT: { value: 0 }, uC: { value: new THREE.Vector4() }, uFrom: { value: new THREE.Vector3() }, uMode: { value: 0 }, uHang: { value: 13.3 }, uG: { value: new THREE.Vector3() } }; let coat = null;
  const shell = []; try { coat = mascot?.create('paint', { orange: false, clip: false }); } catch (e) { console.log('[fx] no spare Clawd for the coat: ' + e.message); }
  if (coat) {
    coat.setClip(1); coat.setTiled(1); group.add(coat.root); const depth = {};
    coat.root.traverse(o => { if (!o.isMesh) return; if (!o.isInstancedMesh) { o.layers.disableAll(); return; } shell.push(o);
      const m = o.material, f = m.onBeforeCompile, k = m.customProgramCacheKey(), arm = k.includes('tile1') ? 1 : k.includes('tile2') ? 2 : 0, patchV = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + FLY).replace('#include <project_vertex>', MOVE + '\n#include <project_vertex>'); };
      m.onBeforeCompile = (s, r) => { f.call(m, s, r); patchV(s); s.uniforms.uPart = { value: new THREE.Vector3(...PARTS[Math.round(s.uniforms.uSeed.value / 1.7)][2]) };
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAir; uniform float uT;').replace('#include <roughnessmap_fragment>', '{ float race = step(10., uT)*step(uT, 12.5), g = step(fract(vR.x*7.3), mix(.42, .10, race)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb*1.25 + vec3(.05,.02,.01), mix(vec3(.80,.47,.08), vec3(1.,.68,.20), vR.y), g), vAir); }\n#include <roughnessmap_fragment>')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec3 H1 = normalize(vec3(.15,.55,1.)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.86,.62) * vAir * mix(1., .35, step(10., uT)*step(uT, 12.5)) * (.10 + 2.2*pow(max(dot(normalize(vNormal), H1), 0.), 40.)); }'); }; m.customProgramCacheKey = () => k + ':coat'; m.needsUpdate = true; o.castShadow = !arm;
      depth.d ??= (() => { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRnd; attribute float aG;'); patchV(s); }; d.customProgramCacheKey = () => 'fxd:coat'; return d; })(); o.customDepthMaterial = depth.d; });
  }
  // ---- the ring: gold leaf tesserae stand up out of the wall of the mosaic and fall back, one travelling wave
  const M = PAINTINGS.mosaic, R = rng(77), list = [], s = 0.105; for (let y = -M.h / 2 + 0.36; y < M.h / 2 - 0.3; y += s) for (let x = -M.w / 2 + 0.36; x < M.w / 2 - 0.3; x += s) if (R() < 0.85) list.push([x + (R() - 0.5) * 0.05, y + (R() - 0.5) * 0.05, R(), R()]);
  const g = new THREE.InstancedBufferGeometry(), tg = tileGeometry(); g.setAttribute('position', tg.attributes.position); g.setAttribute('normal', tg.attributes.normal); g.instanceCount = list.length; g.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
  const RU = { uR: { value: 0 }, uAmp: { value: 0 }, uO: { value: new THREE.Vector2() }, uHim: { value: new THREE.Vector4(0, 0, 1.02, 0.84) } }, GOLD = [0xF0B93C, 0xFFD873, 0xDDA033].map(lin).map(c => `vec3(${c.map(v => v.toFixed(3)).join(',')})`);
  const DECL = 'attribute vec4 aG; uniform float uR, uAmp; uniform vec2 uO; uniform vec4 uHim; varying float vB, vG; vec3 rx(vec3 p, vec2 d, float a) { vec3 ax = vec3(-d.y, d.x, 0.); return p*cos(a) + cross(ax, p)*sin(a) + ax*dot(ax, p)*(1.-cos(a)); } float band(out vec2 d) { vec2 q = aG.xy - uO; float r = length(q) + .16*(aG.z-.5); d = q/max(length(q), 1e-3); return (uR - r)/1.25; }';
  const [rm, rd] = dress(new THREE.MeshPhysicalMaterial({ roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 2.2 }), { key: 'ring', noV: true, uniforms: RU, decl: DECL,
    nrm: 'vec2 d; float k = clamp(band(d), 0., 1.), a = 1.15*sin(6.2832*k); objectNormal = rx(vec3(normal.x, -normal.z, normal.y), d, a);',
    pos: `vec2 d; float k = clamp(band(d), 0., 1.), up = sin(3.14159*k), a = 1.15*sin(6.2832*k); vB = up; vG = aG.w; vec3 p = rx(vec3(position.x, -position.z, position.y*.16) * ${(s * 0.92).toFixed(3)} * smoothstep(0., .45, up) * step(1., max(abs(aG.x-uHim.x)/uHim.z, abs(aG.y-uHim.y)/uHim.w)), d, a); transformed = vec3(${M.x.toFixed(2)} + aG.x + d.x*up*.05, ${M.y.toFixed(2)} + aG.y + d.y*up*.05, -.012 + up*(.10 + .16*uAmp + .10*aG.z)) + p;`,
    fdecl: 'varying float vB, vG;', color: `diffuseColor.rgb = (vG < .4 ? ${GOLD[0]} : vG < .75 ? ${GOLD[1]} : ${GOLD[2]}) * (.8 + .5*fract(vG*7.));`, metal: 'metalnessFactor = .7;', glow: 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .72, .35) * pow(vB, 4.) * 2.4;' });
  const ring = new THREE.Mesh(g, rm); ring.customDepthMaterial = rd; ring.frustumCulled = false; ring.castShadow = true; ring.receiveShadow = true; group.add(ring);
  const RINGS = [{ t0: 5.485, dur: 0.80, x: 1.65 - M.x, y: -1.75, r: 7.2, amp: 1 }, { t0: 10.80, dur: 0.34, x: 6.25 - M.x, y: -1.75, r: 6.4, amp: 0.7 }];
  return { group, coat, update(t) {
    const c = JOBS.find(q => t > q.a && t < q.b); if (coat) { coat.root.visible = !!c; if (c) { coat.update(t); for (const o of shell) o.visible = true; U.uT.value = t; U.uMode.value = c.win < 0 ? 1 : 0; if (c.win >= 0) U.uC.value.set(...TILE_WINDOWS[c.win]); U.uFrom.value.set(...c.from); U.uG.value.set(...c.wind); } }
    const q = RINGS.find(q => t > q.t0 && t < q.t0 + q.dur); ring.visible = !!q; if (q) { const k = (t - q.t0) / q.dur; RU.uR.value = q.r * (1 - (1 - k) ** 1.7) + 0.05; RU.uAmp.value = q.amp; RU.uO.value.set(q.x, q.y); const r = act(t).root, e = 9 / (9 - r[2]); RU.uHim.value.set((r[0] - M.x) * e, (r[1] + 0.80) * e, 1.0, 0.86); }
  } };
}
