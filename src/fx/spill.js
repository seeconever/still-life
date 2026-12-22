// The printed sea breaks out of its frame. Sheets of water leave a line on the canvas as thrown matter: a point of the sheet is (s, born), its place
// after (t - born) seconds is plain ballistics, so the wave pours, tears and lands without any simulation. Paper claws ride on every edge.
import * as THREE from 'three';
import { BEATS, FLOOR_Y, PAINTINGS } from '../timeline.js';
import { H, TAU, clamp, lerp, smooth, back, twos, dress, foamPool, PRINT, THROUGH } from './kit.js';

const P = PAINTINGS.wave, G = 34, FL = FLOOR_Y + 0.014, X0 = P.x - P.w / 2, X1 = P.x + P.w / 2, Y0 = -P.h / 2;
// a..b = the line on the canvas (wall units), va, vb = throw, t0..t1 = how long it runs, arch lifts the middle of the line, n = fingers
const SHEETS = [
  { a: [-5.65, 0.80], b: [-3.45, 0.95], va: [0.35, 4.3, 3.2], vb: [2.0, 4.9, 3.9], t0: 3.475, t1: 3.78, arch: 0.45, n: 6 },     // the lip: the big claw over the hall
  { a: [-9.32, -1.7], b: [-9.05, 1.25], va: [-2.4, 4.2, 3.6], vb: [-1.2, 5.2, 4.6], t0: 3.50, t1: 3.72, arch: 0, n: 5 },        // round his back, over the left moulding
  { a: [-9.25, -1.95], b: [-6.3, -1.85], va: [-1.4, 3.6, 3.6], vb: [1.6, 4.0, 4.2], t0: 3.70, t1: 3.92, arch: -0.10, n: 7 },    // the crown of his plunge, under his feet
  { a: [-6.7, -1.7], b: [-3.9, -1.35], va: [0.2, 4.2, 3.4], vb: [1.2, 4.8, 4.2], t0: 3.53, t1: 3.86, arch: 0.15, n: 7 },        // over the sill
  { a: [-4.3, 0.75], b: [-3.2, -0.9], va: [3.0, 4.2, 3.4], vb: [2.4, 3.2, 2.8], t0: 3.50, t1: 3.74, arch: 0, n: 5 },            // the claw's tip, to the right
  { a: [-3.8, -1.7], b: [-1.6, -1.3], va: [0.6, 3.8, 3.0], vb: [2.4, 4.4, 3.6], t0: 3.58, t1: 3.88, arch: 0.1, n: 6 },
  { a: [-4.3, -1.75], b: [-2.3, -1.6], va: [-1.6, 5.0, 2.6], vb: [2.2, 5.8, 3.0], t0: 5.155, t1: 5.30, arch: -0.05, n: 6 },     // he kicks off the plank: a second, smaller crown
  { a: [-2.6, -1.7], b: [-1.62, -0.9], va: [2.6, 4.6, 2.6], vb: [4.2, 4.4, 2.8], t0: 5.18, t1: 5.32, arch: 0, n: 4 },            // and a tongue that follows him over the moulding
].map((s, i) => ({ ...s, i, len: Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) }));

// ---- one point of a sheet, in js and in glsl
const lead = (S, s) => S.t0 + 0.055 * Math.abs(Math.sin(s * S.n * Math.PI + S.i)) + 0.02 * Math.sin(s * 7 + S.i * 2);
function fly(S, s, born, t, kick = null) {
  const a = Math.max(0, t - born), e = 2 * s - 1, m = (1 - 0.22 * e * e) * (1 + 0.10 * Math.sin(s * 11 + S.i * 3)) * (1 - 0.30 * (born - S.t0) / (S.t1 - S.t0)), v = [0, 1, 2].map(j => lerp(S.va[j], S.vb[j], s) * m + (kick ? kick[j] : 0));
  const y0 = lerp(S.a[1], S.b[1], s) + S.arch * (1 - e * e), hit = (v[1] + Math.sqrt(v[1] * v[1] + 2 * G * (y0 - FL))) / G, b = Math.min(a, hit), over = Math.max(0, a - hit), sl = 0.10 * (1 - Math.exp(-6 * over));
  const p = [lerp(S.a[0], S.b[0], s) + v[0] * (b + sl), y0 + v[1] * b - G * b * b / 2, v[2] * (b + sl) - (a > 0 ? 0 : 0.04)], out = Math.max(X0 - p[0], p[0] - X1, Y0 - p[1]); p[2] = Math.max(p[2], 0.42 * smooth(-0.12, 0.03, out) * smooth(-3.6, -3.0, p[1])); return { p, v: [v[0], v[1] - G * b, v[2]], over, a };
}
const V = /* glsl */`
attribute vec4 iA, iV, iW, iT; uniform float uNow; varying vec2 vQ; varying vec4 vE; varying float vAge, vSd, vFl;
vec3 fly(float s, float b, out float over) { float a = max(0., uNow - b), e = 2.*s-1., m = (1.-.22*e*e)*(1.+.10*sin(s*11.+iT.w*3.))*(1.-.30*(b-iT.x)/(iT.y-iT.x)); vec3 v = mix(iV.xyz, iW.xyz, s)*m; float y0 = mix(iA.y, iA.w, s) + iV.w*(1.-e*e), hit = (v.y+sqrt(v.y*v.y+${(2 * G).toFixed(1)}*(y0-(${FL.toFixed(3)}))))/${G.toFixed(1)}, c = min(a, hit); over = max(0., a-hit); float sl = .10*(1.-exp(-6.*over));
  vec3 p = vec3(mix(iA.x, iA.z, s) + v.x*(c+sl), y0 + v.y*c - ${(G / 2).toFixed(1)}*c*c, v.z*(c+sl) - (a > 0. ? 0. : .04)); float o = max(max(${X0.toFixed(2)}-p.x, p.x-(${X1.toFixed(2)})), ${Y0.toFixed(2)}-p.y); p.z = max(p.z, .42*smoothstep(-.12, .03, o)*smoothstep(-3.6, -3.0, p.y)); float air = 1.-step(.0001, over); p += air*min(a*5.,1.)*.05*vec3(0., sin(s*23.+b*60.), cos(s*19.-b*50.+iT.w)); return p; }
float bornAt(float s, float v) { float l = iT.x + .055*abs(sin(s*iW.w*3.14159+iT.w)) + .02*sin(s*7.+iT.w*2.), e = max(l, min(uNow, iT.y - .035*abs(sin(s*iW.w*4.7+iT.w*2.)))); return mix(e, l, v); }`;
const MAT = { key: 'sheet', glow: THROUGH, decl: V, nrm: 'float o; float s = position.x, v = position.y, d = .012; vec3 a = fly(min(1.,s+d), bornAt(s, v), o) - fly(max(0.,s-d), bornAt(s, v), o), b = fly(s, bornAt(s, min(1.,v+d*2.)), o) - fly(s, bornAt(s, max(0.,v-d*2.)), o); vec3 n = cross(a, b); n = length(n) > 1e-9 ? normalize(n) : vec3(0.,0.,1.); float fl = n.z < 0. ? -1. : 1.; objectNormal = normalize(n + vec3(0., .55, .75)*fl);',
  pos: `float o; float s = position.x, b = bornAt(s, position.y); transformed = fly(s, b, o); float l = bornAt(s, 1.); vQ = vec2(s*iT.z, b*6.5); vAge = uNow - b; vSd = iT.w; vFl = o; vE = vec4(s*iT.z, (1.-s)*iT.z, (b-l)*6.5, uNow > iT.y ? (bornAt(s, 0.)-b)*6.5 : 9.);`,
  fdecl: `varying vec2 vQ; varying vec4 vE; varying float vAge, vSd, vFl; ${PRINT}
    float tear(out float rag) { rag = .10*abs(sin(vQ.y*7.+vSd)) + .05*vn(vec3(vQ*9., vSd)); float e = min(min(vE.x, vE.y)-rag*.9, vE.w-rag*.6); float hole = vn(vec3(vQ.x*3.4+vSd*3., vQ.y*1.15, vSd)) *.62 + vn(vec3(vQ.x*8., vQ.y*3., vSd+4.))*.38; float open = clamp((vAge-.24)*1.3, 0., .60) + vFl*1.5; return min(e, (hole-open)*.75 + .06); }`,
  discard: 'float rg; float ed = tear(rg); if (ed < 0. || vAge <= 0.) discard;',
  color: `{ float x = vQ.x*13. + .55*sin(vQ.y*2.4+vSd) + .25*sin(vQ.y*6.1+vQ.x*3.), id = floor(x), f = fract(x), h = h11(id+vSd*13.), w = .54+.40*sin(vQ.y*(1.6+1.5*h)+h*9.), fw = fwidth(x)*1.2+.015; float rib = smoothstep(fw, -fw, abs(f-.5)-w*.5), white = rib*step(.70,h), dark = rib*step(h,.70); float hollow = gl_FrontFacing ? 0. : .35;
    float d = .30 + hollow + dark*.75, l = .88, ln = smoothstep(.055+fw, .055, abs(abs(f-.5)-w*.5)) * step(.12, w); float fo = .06 + rg*.55 + .07*vn(vec3(vQ*5., 2.)); float lead = vE.z - rg*.8; float foam = max(smoothstep(fo+.01, fo, ed), smoothstep(.13, .12, lead)); float a = fwidth(ed)+.004; float k = max(max(ln*(1.-foam)*.95, smoothstep(.026+a, .026, ed)), max(smoothstep(.010+a, .010, abs(ed-fo)), smoothstep(.010+a, .010, abs(lead-.13))));
    d *= 1.-white; l *= 1.-white*.96; float sh = foam*step(.62, vn(vec3(vQ*vec2(11.,6.), 7.))); d *= 1.-foam; l = mix(l, sh*.55, foam); vec3 V = normalize(vViewPosition), n = normalize(vNormal); float g = abs(dot(V, n)); k = max(k, smoothstep(.20, .10, g)*(1.-step(.001, vFl))); vec2 p = vQ*.9 + vSd; diffuseColor.rgb = printed(washi(p), k, d, l, p); }` };

export function createSpill() {
  const NS = 34, NVv = 40, g = new THREE.InstancedBufferGeometry(), pos = [], I = []; for (let j = 0; j <= NVv; j++) for (let i = 0; i <= NS; i++) pos.push(i / NS, j / NVv, 0); for (let j = 0; j < NVv; j++) for (let i = 0; i < NS; i++) { const a = j * (NS + 1) + i, b = a + NS + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setIndex(I);
  const at = (k, f) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(SHEETS.flatMap(f)), 4)); at('iA', S => [...S.a, ...S.b]); at('iV', S => [...S.va, S.arch]); at('iW', S => [...S.vb, S.n]); at('iT', S => [S.t0, S.t1, S.len, S.i]);
  const U = { uNow: { value: 0 } }, [mat, depth] = dress(new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide, envMapIntensity: 0.6 }), { ...MAT, uniforms: U });
  const sheet = new THREE.Mesh(g, mat); sheet.customDepthMaterial = depth; sheet.castShadow = sheet.receiveShadow = true; sheet.frustumCulled = false;
  const foam = foamPool(620), group = new THREE.Group(); group.add(sheet, foam.mesh);
  return { group, foam, on: (t) => (t > 3.42 && t < 4.95) || (t > 5.1 && t < 6.3),
    update(t) {
      const live = this.on(t); group.visible = live; if (!live) return; U.uNow.value = t; sheet.visible = (t > 3.475 && t < 4.75) || (t > 5.15 && t < 6.1); foam.begin(); const d = Math.round(twos(t) * 12);
      for (const S of SHEETS) { if (t < S.t0 - 0.03 || t > S.t0 + 1.5) continue;
        // claws along the front edge and up both sides of the sheet
        const n = Math.round(S.len * 2.3) + 2; for (let j = 0; j < n + 8; j++) { const id = S.i * 50 + j, edge = j < n, s = edge ? clamp((j + 0.5 + 0.5 * (H(id) - 0.5)) / n) : j % 2, born = edge ? lead(S, s) : lerp(S.t0, S.t1, (j - n + 0.7) / 8) + 0.02; if (t <= born) continue; const f = fly(S, s, born, t), k = back((t - born) / 0.11, 2.4), end = 1 - smooth(0, 0.22, f.over); if (end <= 0) continue;
          const land = smooth(0, 0.05, f.over), side = edge ? (H(id, 2) > 0.5 ? 1 : -1) : s ? -1 : 1, dir = Math.atan2(f.v[1] + 0.001, f.v[0] + (edge ? 0 : (s ? 5 : -5))) - Math.PI / 2, a = lerp(dir + (H(id, 3) - 0.5) * 0.7, H(id, 4) * 6, land) + 0.12 * Math.sin(d * 2.1 + id), size = (edge ? 0.62 + 0.62 * H(id, 5) ** 1.5 : 0.30 + 0.34 * H(id, 5)) * k * end;
          foam.put([f.p[0], f.p[1] + 0.05 * land, f.p[2] + 0.03 + 0.02 * H(id, 6), size], [a, lerp((H(id, 7) - 0.5) * 0.8 + 0.25, -1.45, land), (H(id, 8) - 0.5) * 0.9, (H(id, 9) * 7 | 0) * 2 + (side > 0 ? 1 : 0)], [1 + 0.2 * (1 - land) * clamp(Math.abs(f.v[1]) / 12), 0.35 * (1 - land), 0, 0]); }
        // the foot of the sheet boils on the canvas
        const m = Math.round(S.len * 3.6) + 2; for (let j = 0; j < m; j++) { const id = 900 + S.i * 40 + j, s = clamp((j + 0.5 + 1.1 * (H(id, 4) - 0.5)) / m), on = back((t - S.t0 + 0.02 - 0.10 * H(id)) / 0.10) * (1 - smooth(S.t1 - 0.04, S.t1 + 0.16 * H(id, 5) + 0.05, t)); if (on <= 0.02 || t < S.t0 - 0.02 + 0.10 * H(id)) continue; const e = 2 * s - 1, hd = H(id, 6) > 0.35; foam.put([lerp(S.a[0], S.b[0], s) + 0.16 * (H(id, 7) - 0.5), lerp(S.a[1], S.b[1], s) + S.arch * (1 - e * e) - 0.04 + 0.2 * (H(id, 8) - 0.5), 0.05 + 0.12 * H(id, 1), (hd ? 0.36 + 0.36 * H(id, 2) : 0.18 + 0.22 * H(id, 2)) * on], [(hd ? Math.atan2(lerp(S.va[1], S.vb[1], s), lerp(S.va[0], S.vb[0], s)) - 1.57 : 0) + H(id, 3) * 0.9 - 0.45 + 0.12 * Math.sin(d * 1.9 + id), 0.15, 0, hd ? (id + (d >> 1)) % 14 : 14 + (j + d) % 4], [1, 0.4, 0, 0]); }
      }
      // paper drops, thrown further than the sheets
      for (let i = 0; i < 360; i++) { const S = SHEETS[i < 250 ? i % 6 : 6 + i % 2]; if (t < S.t0 || t > S.t0 + 1.6) continue; const s = H(i, 11), born = lerp(S.t0, S.t1 + 0.05, H(i, 12) ** 1.6); if (t <= born) continue; const big = H(i, 13) ** 5, f = fly(S, s, Math.min(born, S.t1), t + Math.min(born, S.t1) - born, [(H(i, 14) - 0.5) * 4.4, (H(i, 15) - 0.25) * 4.2, (H(i, 16) - 0.35) * 3.6]), r = 0.022 + 0.050 * H(i, 17) ** 2 + 0.17 * big, k = back((t - born) / 0.09), land = f.over > 0;
        if (land) { const e = 1 - smooth(0.05, 0.42, f.over); if (e > 0) foam.put([f.p[0], FL + 0.006 + 0.004 * H(i), f.p[2], r * 3.1 * back(f.over / 0.08) * e], [H(i, 18) * 6.3, -Math.PI / 2, 0, 26 + (i % 6)], [1, 0, 0.25 * (i % 3 === 0 ? 1 : 0), 0]); continue; }
        const sp = Math.hypot(f.v[0], f.v[1]), tear = r > 0.075 || i % 4 === 0; foam.put([...f.p, r * (tear ? 2.4 : 2) * k], [tear ? Math.atan2(f.v[1], f.v[0]) + Math.PI / 2 : 0.4 * Math.sin(i + t * 9), (H(i, 19) - 0.5) * 0.9, (H(i, 20) - 0.5) * 0.9, tear ? 21 + (i % 2) : i % 11 === 0 ? 23 : i % 17 === 0 ? 24 + i % 2 : 18 + (i % 3)], [1 + clamp(sp / 40, 0, 0.3), 0.25, i % 5 === 0 ? 0.6 : 0, 0]); }
      foam.done();
    } };
}
