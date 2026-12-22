// The five looks of Clawd. dress(clawd, look) swaps the vinyl of the rig for real paint, painted form, woodblock ink or tesserae.
import * as THREE from 'three';
import { rng } from '../timeline.js';
import { tileOrder } from './acting.js';
import { patch, uniforms } from './glsl.js';
import { FORMS, strokes, blob, tileRows, tileGeometry, V3 as V } from './build.js';

const hex = (h) => new THREE.Color(h), once = {}, cached = (k, f) => (once[k] ??= f());
const mixC = (a, b, k) => a.clone().lerp(b, k);
export const PAL = { terra: hex(0xD97757), body: hex(0xD8683F), vermilion: hex(0xE0502E), ochre: hex(0xE8A24A), rose: hex(0xE58A7E), umber: hex(0x8A3E28), deep: hex(0x6E2A20), cream: hex(0xF7C89A), madder: hex(0xB23A34) };
const LIGHT = V(-0.45, 0.68, 0.58).normalize();

// ---------- wet impasto ----------
// neighbours share a hue (a soft patchwork over the form), every stroke then drifts a little: that is what a painter's hand does
const patchy = (p, k) => 0.5 + 0.5 * Math.sin(p.x * 7.3 * k + 1.3 * Math.sin(p.y * 9.1 * k + p.z * 5) + k) * Math.cos(p.y * 6.1 * k - p.z * 8.2 * k + 0.7 * k);
export const tintPaint = (dark, k = 1) => (p, n, R, layer) => {
  const P = PAL, L = Math.max(0, Math.min(1, 0.5 + 0.55 * n.dot(LIGHT) + (R() - 0.5) * 0.26 - dark)), a = patchy(p, k) * 0.72 + R() * 0.28; let c, c2;
  if (L > 0.93) { c = a < 0.3 ? mixC(P.body, P.ochre, 0.5) : a < 0.8 ? mixC(P.body, P.cream, 0.1) : mixC(P.body, P.rose, 0.6); c2 = R() < 0.3 ? P.cream : R() < 0.5 ? P.ochre : P.vermilion; }
  else if (L > 0.44) { c = a < 0.34 ? mixC(P.body, P.vermilion, 0.62) : a < 0.70 ? P.body : a < 0.86 ? mixC(P.body, P.rose, 0.6) : mixC(P.body, P.ochre, 0.55); c2 = R() < 0.45 ? P.vermilion : R() < 0.6 ? P.ochre : P.umber; }
  else { c = a < 0.4 ? mixC(P.umber, P.vermilion, 0.42) : a < 0.75 ? mixC(P.umber, P.body, 0.42) : mixC(P.madder, P.umber, 0.4); c2 = R() < 0.5 ? P.deep : P.vermilion; }
  if (layer.h > 0.02 && R() < 0.5) c = mixC(c, L > 0.5 ? P.cream : P.vermilion, 0.22);
  return [c, c2];
};
const up = V(0, 1, 0), right = V(1, 0, 0);
const bodyDir = (p, n) => {
  const d = Math.abs(n.y) > 0.8 ? right.clone().multiplyScalar(n.y > 0 ? 1 : -1) : up.clone().cross(n);
  if (n.z > 0.55) { const f = V(d.x, d.y, 0); for (const [x, y, w, s] of [[-0.17, 0.06, 0.024, 1], [0.17, 0.06, 0.024, -1], [0, -0.09, 0.012, 1]]) { const ex = p.x - x, ey = p.y - y, k = Math.exp(-(ex * ex + ey * ey) / w) * 13 * s; f.x -= ey * k; f.y += ex * k; } f.y += Math.sin(p.x * 7 + 1) * 0.35 + Math.sin(p.y * 9) * 0.2; d.copy(f); }
  else if (Math.abs(n.x) > 0.6) d.addScaledVector(up, 0.55 * Math.sin(p.y * 8 + p.z * 5));
  return d.normalize();
};
const faceThin = (p) => p.z > 0.2 && Math.abs(p.x) < 0.3 && p.y > -0.17 && p.y < 0.2 ? 0.42 : 1;
const curls = (M, R, y, r, n, c, c2) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * 0.6, q = 0.010 + 0.020 * R() ** 2; blob(M, V(Math.cos(a) * (r + q * 0.1), y + q * 0.30, Math.sin(a) * (r + q * 0.1)), q, 1, mixC(c, c2, R() * 0.7), c2, 10, 0.42); } };
export const paintGeo = {
  body: () => cached('pb', () => strokes(FORMS.body, { seed: 11, dir: bodyDir, tint: tintPaint(0), thin: faceThin, layers: [{ dist: 0.056, len: 0.25, wid: 0.052, h: 0.010 }, { dist: 0.082, len: 0.19, wid: 0.040, h: 0.015, lift: 0.004 }, { dist: 0.19, len: 0.15, wid: 0.036, h: 0.032, lift: 0.005 }],
    after: (M, R) => { for (const [x, z, r, s] of [[-0.40, 0.2, 0.017, 3.4], [-0.12, 0.215, 0.013, 2.2], [0.10, 0.21, 0.02, 3.0], [0.41, 0.16, 0.015, 4.2], [0.43, -0.1, 0.019, 2.6], [-0.43, -0.05, 0.016, 3.3], [0.0, -0.21, 0.018, 3.1], [0.2, 0.2, 0.011, 1.8]]) blob(M, V(x, -0.362 - r * 1.2, z), r, s, PAL.vermilion, PAL.umber, 12); } })),
  nub: () => cached('pn', () => strokes(FORMS.nub, { seed: 23, dir: (p, n) => Math.abs(n.x) > 0.7 ? up : right.clone().addScaledVector(up.clone().cross(n), 0.5 * Math.sin(p.x * 30)).normalize(), tint: tintPaint(0.02, 2), layers: [{ dist: 0.028, len: 0.12, wid: 0.030, h: 0.007 }, { dist: 0.05, len: 0.09, wid: 0.024, h: 0.012, lift: 0.002 }] })),
  leg: () => cached('pl', () => strokes(FORMS.leg, { seed: 31, dir: (p, n) => Math.abs(n.y) > 0.7 ? right : up.clone().negate().addScaledVector(up.clone().cross(n), 0.35 * Math.sin(p.y * 22 + p.x * 20)).normalize(), tint: tintPaint(0.1, 2), skip: (p) => p.y < -0.116, layers: [{ dist: 0.028, len: 0.13, wid: 0.028, h: 0.006 }, { dist: 0.052, len: 0.09, wid: 0.022, h: 0.010, lift: 0.002 }],
    after: (M, R) => curls(M, R, -0.12, 0.076, 15, mixC(PAL.terra, PAL.vermilion, 0.5), mixC(PAL.umber, PAL.terra, 0.4)) })),
};
export function paintMaterial(U, body, key = 'paint', fine = body ? 1 : 0.55, arm = 0, part = null) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, clearcoat: 0.75, clearcoatRoughness: 0.2, specularIntensity: 0.7, envMapIntensity: 0.6 });
  return patch(m, U, { body, arm, part, key: key + (body ? 'B' : '') + arm, vdecl: 'attribute vec3 aCol2, aS; attribute float aSeed; varying vec3 vC2, vS; varying float vSd; varying vec2 vSt;', vert: `vC2 = aCol2; vSd = aSeed; vSt = uv; vS = normalMatrix * ${arm ? 'armDir(aS)' : 'aS'}; if (vCv > 0.) { if (aSeed < 0.) { transformed.y += .07*vCv; transformed.xz *= 1.-.35*vCv; } else transformed -= normal*.046*vCv; }`,
    fdecl: `varying vec3 vC2, vS; varying float vSd; varying vec2 vSt; float wet, bH, fa = 1., fb = 1.;
      float bris(float v, float u, float s){ v *= ${fine.toFixed(2)}; float w = v + .05*sin(u*5.+s); return vn(vec3(w*3.4+s*3., u*1.1, s))*.50 + mix(.5, vn(vec3(w*9.+s, u*1.9, s*2.)), fa)*.32 + mix(.5, vn(vec3(w*21., u*3., s*5.)), fb)*.18; }`,
    color: `wet = step(vSd, -.5); { float v = vSt.y, u = vSt.x, fv = fwidth(v)*${fine.toFixed(2)}; fa = 1.-smoothstep(.03,.075,fv); fb = 1.-smoothstep(.012,.032,fv); bH = bris(v, u, vSd);
      if (wet < .5 && u > .80 && vn(vec3(v*8.+vSd, u*2.5, vSd*2.)) < (u-.80)*4.4) discard;                                  // the brush runs dry
      float k = (1.-wet);
      diffuseColor.rgb = mix(diffuseColor.rgb, vC2, k * smoothstep(.54, .80, bH) * .55);                                       // two colours loaded on one brush
      diffuseColor.rgb *= 1. + k * (bH-.5) * .75; diffuseColor.rgb *= mix(1., .78, k * smoothstep(.88, 1., abs(v)));
      vec3 e = vec3(abs(vO.x)-mix(.30,.215,uPuff), vO.y+mix(.075,.115,uPuff), 0.) / mix(1., 1.55, uPuff); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.17,.13), uBlush * step(.15, vO.z) * exp(-dot(e*vec3(1.,1.5,1.),e*vec3(1.,1.5,1.))/.0042) * .62); }`,
    rough: 'roughnessFactor = clamp(roughnessFactor + (bH-.5)*.35 - uPuff*puffAt(vO)*.2, .16, .8);',
    normal: `if (wet < .5) { float e = .02, d = (bris(vSt.y+e, vSt.x, vSd) - bris(vSt.y-e, vSt.x, vSd)) / (2.*e) * (1.-smoothstep(.8,1.,abs(vSt.y))); normal = normalize(normal - normalize(vS + 1e-6) * d * ${(0.34 * (body ? 1 : 1.25)).toFixed(3)}); }` });
}

// ---------- the painted form (for the oil shader): broken colour, warm lights, cool rosy shadows ----------
export function oilMaterial(U, body, master, arm = 0) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.6 }), c = (k) => { const q = PAL[k]; return `vec3(${q.r.toFixed(4)},${q.g.toFixed(4)},${q.b.toFixed(4)})`; };
  return patch(m, U, { body, arm, key: (master ? 'master' : 'oil') + (body ? 'B' : '') + arm,
    color: `{ vec3 q = vO * ${body ? '5.5' : '9.'} + ${body ? '0.' : '4.'}; float a = fbm(q), b = vn(q*2.1+9.), c = fbm(q*.55+3.), L = dot(normalize(vFN), vec3(-.45,.68,.58));
      vec3 k = ${c('terra')}; k = mix(k, ${c('vermilion')}, smoothstep(.46,.66,a)*.75); k = mix(k, ${c('rose')}, smoothstep(.5,.7,c)*.6); k = mix(k, ${c('ochre')}, smoothstep(.52,.85,b)*.55*smoothstep(-.1,.8,L));
      vec3 sh = mix(${c('umber')}, ${c('madder')}, smoothstep(.35,.65,c)) * ${master ? '.62' : '.8'}; k = mix(sh, k, smoothstep(${master ? '-.35,.62' : '-.55,.45'}, L + (a-.5)*.5)); k = mix(k, ${c('cream')}, smoothstep(.72,1.05, L + (b-.5)*.35)*.5);
      ${body ? 'k = mix(k, k*vec3(.62,.5,.5), smoothstep(-.18,-.38,vO.y)*.7); vec3 e = vec3(abs(vO.x)-mix(.30,.215,uPuff), vO.y+mix(.075,.115,uPuff), 0.) / mix(1., 1.55, uPuff); k = mix(k, vec3(.82,.16,.13), uBlush*step(.15,vO.z)*exp(-dot(e*vec3(1.,1.4,1.),e*vec3(1.,1.4,1.))/.0045)*.62);' : ''}
      diffuseColor.rgb = k; }`, height: 'return fbm(p*22.)*.010*(1.-.75*uPuff*puffAt(p));', rough: 'roughnessFactor = mix(roughnessFactor, .26, uPuff*puffAt(vO));', normal: 'normal = bumpO(normal, vON, vO, .004);' });
}

// ---------- woodblock ----------
// Four blocks over warm paper: ochre ground, madder red wiped in a bokashi, a deep madder for the foot, umber hatching; then the key line.
export function printMaterials(U, body, arm = 0) {
  const flat = patch(new THREE.MeshBasicMaterial({ color: 0xffffff }), U, { body, arm, key: 'print' + (body ? 'B' : '') + arm, color: `{ vec3 n = normalize(vFN); float s = ${body ? '1.' : '1.9'}, wood = vn(vec3(vO.x*2.6*s, vO.y*52.*s + vn(vO*4.)*3.5, vO.z*2.6*s)), fibre = vn(vec3(vO.x*9.*s, vO.y*130.*s, vO.z*9.)), L = dot(n, vec3(-.5,.62,.6)), rag = vn(vO*17.*s)-.5;
      vec3 ochre = vec3(.80,.37,.115), madder = vec3(.625,.128,.060), deep = vec3(.335,.040,.034), umber = vec3(.085,.022,.030);
      float y = ${body ? 'clamp(.5 - vO.y/.74, 0., 1.)' : '.45 - vO.y*1.2'};
      float bok = mix(1., .80, smoothstep(.0,.34,y)) + .20*smoothstep(.40,.80,y);                                                   // red wiped off through the middle, full at the head
      vec3 k = mix(ochre, madder, clamp(bok * (.90 + .22*(wood-.5)), 0., 1.));
      k = mix(k, deep, smoothstep(.50, 1.06, y + (wood-.5)*.10) * .80);                                                              // second wipe, dark at the foot
      float form = L + rag*.07, dir = vO.x*.42 + vO.y + vO.z*.55, line = abs(fract((dir + .012*sin(vO.x*23.*s)) * 27.*s) - .5)*2., line2 = abs(fract((vO.x*.9 - vO.y*.7 + vO.z*.5) * 30.*s) - .5)*2.;
      k = mix(k, deep, step(form, .30) * step(line, smoothstep(.34,-.12,form)*.95));                                                 // gouged hatching: starts as hairlines, closes into solid ink
      k = mix(k, umber, step(form, -.06) * step(line2, smoothstep(-.02,-.62,form)*.85) * .92);
      k = mix(k, vec3(.92,.60,.27), step(.86, form) * step(line, .50));                                                              // paper left standing on the lit edge
      float chip = step(.80, vn(vec3(vO.x*7.*s, vO.y*60.*s, vO.z*7.+3.))) * step(.62, vn(vO*5.*s+11.)); k = mix(k, ochre, chip*.55*step(.1,form));     // small slips of the gouge
      k *= .90 + .13*wood + .07*fibre; ${body ? 'vec3 e = vec3(abs(vO.x)-mix(.30,.215,uPuff), vO.y+mix(.075,.115,uPuff), 0.) / mix(1., 1.55, uPuff); float ch = dot(e*vec3(1.,1.5,1.),e*vec3(1.,1.5,1.)); k = mix(k, vec3(.52,.030,.030), uBlush*step(.15,vO.z)*step(ch, .0034)*step(line,.62));' : ''}
      diffuseColor.rgb = k; }` });
  const line = patch(new THREE.MeshBasicMaterial({ color: 0x1b2036, side: THREE.BackSide }), U, { body, arm, key: 'printL' + (body ? 'B' : '') + arm,
    vert: `{ float sw = vn(position*${body ? '5.' : '13.'}+2.), under = smoothstep(-.2, .9, dot(normal, normalize(vec3(.55,-.75,.1)))); transformed += normalize(normal) * (.006 + .017*sw*sw*1.6 + .020*under); }` });
  return { flat, line };
}

// ---------- mosaic ----------
const smalti = [0xD97757, 0xC95F3C, 0xE58B62, 0xB84A30, 0xE0A070, 0x9C3B2A, 0xD9683F].map(hex), gold = [0xF0B93C, 0xFFD873, 0xDDA033].map(hex), dark = [0x7A2B22, 0x8E3A2A].map(hex);
// opus vermiculatum: two rows of small tiles run round each eye, the outer one follows it like an echo
const eyeR = (p, x) => Math.hypot((p.x - x) / 0.066, (p.y - 0.06) / 0.098);
function eyeRings(rows, R) {
  rows = rows.filter(t => !(t.n.z > 0.8 && [-0.17, 0.17].some(x => eyeR(t.p, x) < 1.74)));
  for (const x of [-0.17, 0.17]) [[0.78, 9], [1.16, 17], [1.60, 23]].forEach(([k, n], j) => { for (let i = 0; i < n; i++) { const a = (i + 0.5 * j) / n * 6.2832, ex = 0.066 * k, ey = 0.098 * k, d = V(-ex * Math.sin(a), ey * Math.cos(a), 0), w = d.length() * 6.2832 / n; rows.push({ p: V(x + ex * Math.cos(a), 0.06 + ey * Math.sin(a), 0.28), n: V(0, 0, 1), x: d.normalize(), w, l: j === 2 ? 0.036 : 0.030, ring: j, k: R() }); } });
  return rows;
}
// An arm that stretches needs more tiles: two spare rows wait in every joint and grow as the joint opens.
const spareRows = (rows) => [...rows, ...rows.filter(t => Math.abs(t.n.x) < 0.8 && t.p.x < 0.1).flatMap(t => (t.p.x < -0.07 ? [-1, 1, 2] : t.p.x > 0.07 ? [1] : [1, 2]).map(k => { const a = k * 0.21, o = { ...t, ex: 1 }; for (const v of ['p', 'n', 'x']) o[v] = t[v].clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), a); o.p.x += k * 0.04 / 3; return o; }))];
function tileSet(kind, size, seed) {
  return cached('t' + kind, () => {
    const R = rng(seed); let rows = tileRows(kind, size, seed); if (kind === 'body') rows = eyeRings(rows, R); if (kind === 'nub') rows = spareRows(rows); const n = rows.length, ex = new Float32Array(n), off = new Float32Array(n * 16), col = new Float32Array(n * 3), rnd = new Float32Array(n * 4), m = new THREE.Matrix4(), q = new THREE.Vector3();
    rows.forEach((t, i) => {
      const L = t.n.dot(LIGHT), a = R();
      const h = 0.016 * (kind === 'body' && t.p.z > 0.2 && Math.abs(t.p.x) < 0.3 && t.p.y > -0.17 && t.p.y < 0.2 ? 0.6 : 1), tilt = (R() - 0.5) * 0.24, z = t.x.clone().cross(t.n), nn = t.n.clone().addScaledVector(t.x, tilt).addScaledVector(z, (R() - 0.5) * 0.24).normalize(), x = t.x.clone().addScaledVector(nn, -t.x.dot(nn)).normalize(); z.crossVectors(x, nn);
      const w = t.w * (0.84 + 0.07 * R()), l = t.l * (0.83 + 0.08 * R()), c = t.ring === 1 ? gold[i % 3] : t.ring === 0 ? dark[0] : a < 0.07 ? gold[Math.floor(R() * 3)] : L < -0.25 && a < 0.55 ? dark[i % 2] : smalti[Math.min(6, Math.floor(R() * 7))], k = 0.86 + 0.26 * R(), isGold = gold.includes(c) ? 1 : 0;
      q.copy(t.p).addScaledVector(t.n, h * 0.15); m.makeBasis(x.multiplyScalar(w), nn.clone().multiplyScalar(h), z.multiplyScalar(l)).setPosition(q); m.toArray(off, i * 16); const s = isGold ? 1 : (0.82 + 0.22 * Math.max(0, L)); col.set([c.r * k * s, c.g * k * s, c.b * k * s], i * 3); rnd.set([R(), R(), R(), isGold], i * 4); ex[i] = t.ex || 0;
    });
    const g = tileGeometry(); g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4)); g.setAttribute('aEx', new THREE.InstancedBufferAttribute(ex, 1)); return { g, n, m: new THREE.InstancedBufferAttribute(off, 16), c: new THREE.InstancedBufferAttribute(col, 3) };
  });
}
export function tileMaterial(U, W, body, key = 'tile', arm = 0) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
  return patch(m, U, { body, arm, inst: true, uniforms: W, key: key + (body ? 'B' : '') + arm, vdecl: 'attribute vec4 aRnd; attribute float aG, aEx; varying float vFl; varying vec4 vR; varying vec3 vTx, vTz; uniform float uRipple, uFly, uFlyOn, uSeed;',
    vnormal: `vec3 tc = instanceMatrix[3].xyz; float land = uTime - tOn(aG), on = uCover >= 0. || aG < 0. ? 1. : step(0., land) * step(uTime, tOff(aG)), pop = uCover >= 0. || aG < 0. ? 0. : on * exp(-land*34.); vFl = pop; float rp = uRipple * sin(tc.x*17. + tc.y*9. + uSeed - uTime*21. + aRnd.x*.9), rq = uRipple * cos(tc.y*15. - tc.x*5. - uTime*17. + aRnd.y); vec3 ax = normalize(vec3(rq, 0., rp) + 1e-5); float an = length(vec2(rp, rq)) * .42; float fl = max(0., uFly - aRnd.z*.13 - aRnd.x*.04) * uFlyOn; an += fl * (14. + 20.*aRnd.x); if (fl > 0.) ax = normalize(aRnd.xyz - .5);
      float cs = cos(an), sn = sin(an); vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      objectNormal = objectNormal*cs + cross(ax, objectNormal)*sn + ax*dot(ax, objectNormal)*(1.-cs);${arm ? ' armFrame(tc); { mat3 im = mat3(instanceMatrix); vec3 q = im * (objectNormal / (sc*sc)); objectNormal = transpose(im) * armDir(q); }' : ''}`,
    vert: `vR = aRnd; { vec3 l = transformed * sc; l = l*cs + cross(ax, l)*sn + ax*dot(ax, l)*(1.-cs); vec3 nn = normalize(instanceMatrix[1].xyz); vec3 sh = ${body ? 'deform(tc) - tc' : 'vec3(0.)'}; sh += nn * (.010 * rp + .055 * pop); l *= on * (1. + .35*pop);${arm ? ' l.z *= tileLen(aEx);' : ''}
      if (fl > 0.) { vec3 v0 = (nn*(.9+1.3*aRnd.y) + (aRnd.zxy-.5)*1.3 + vec3(0.,.5,0.)); sh += v0*fl*1.5 + vec3(0.,-3.4,0.)*fl*fl; l *= smoothstep(.25,.10,fl); }
      mat3 im = mat3(instanceMatrix); vTx = normalize(normalMatrix*im[0]); vTz = normalize(normalMatrix*im[2]); ${arm ? 'vec3 P = armPos(tc + sh) + armDir(im * (l / sc)); vTx = normalize(normalMatrix*armDir(im[0])); vTz = normalize(normalMatrix*armDir(im[2])); transformed = transpose(im) * (P - tc) / (sc*sc);' : 'transformed = l / sc + transpose(im) * sh / (sc*sc);'} }`,
    fdecl: 'varying vec4 vR; varying float vFl; varying vec3 vTx, vTz;', height: 'return fbm(p*vec3(2.4,1.,2.4) + vR.yzx*20.);', color: `{ float s = fbm(vO*vec3(1.6,1.,1.6) + vR.xyz*30.), sp = vn(vO*9. + vR.zxy*40.); diffuseColor.rgb *= .80 + .42*s; diffuseColor.rgb *= 1. - .35*smoothstep(.70,.86,sp)*(1.-vR.w); diffuseColor.rgb *= 1. + vR.w*(.25 + .5*smoothstep(.55,.75,sp)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.45, smoothstep(.70,.0,vO.y)*.7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.60,.30), clamp(vFl*1.2, 0., .50)); }`,
    rough: 'roughnessFactor = mix(.16 + .22*vR.y, .26, vR.w);', normal: '{ float h = H(vO), e = .05; normal = normalize(normal - (vTx*(H(vO+vec3(e,0,0))-h) + vTz*(H(vO+vec3(0,0,e))-h))/e*mix(.16,.34,vR.w)); }' });
}
const setMetal = (m) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness; metalnessFactor = vR.w*.55;'); }; return m; };
export function groutMaterial(U, W, body, arm = 0, part = null) {
  const oil = PAL.terra;
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), U, { body, arm, part, uniforms: W, key: 'grout' + (body ? 'B' : '') + arm, fdecl: 'uniform float uBare;', color: `{ float g = fbm(vO*30.); vec3 k = mix(vec3(.17,.115,.075), vec3(.36,.27,.19), g); diffuseColor.rgb = mix(k, mix(vec3(${oil.r.toFixed(3)},${oil.g.toFixed(3)},${oil.b.toFixed(3)}), vec3(.45,.10,.05), smoothstep(.4,.7,fbm(vO*6.))), max(uBare, 1.-vCv)); }`, height: 'return fbm(p*30.)*.02;', normal: 'normal = bumpO(normal, vON, vO, .004);' });
}
export const PARTS = [['body', 'body', [0, 0, 0]], ['nub_L', 'nub', [-0.56, -0.02, 0]], ['nub_R', 'nub', [0.56, -0.02, 0]], ['leg_BL', 'leg', [-0.29, -0.405, -0.13]], ['leg_BR', 'leg', [0.29, -0.405, -0.13]], ['leg_FL', 'leg', [-0.29, -0.405, 0.13]], ['leg_FR', 'leg', [0.29, -0.405, 0.13]]];
export const tilesOf = (kind) => tileSet(kind, kind === 'body' ? 0.047 : 0.040, 5 + (kind === 'nub' ? 1 : kind === 'leg' ? 2 : 0));
/** landing order of every tile of one part */
export const tileOrders = (part) => cached('ord' + part[0], () => { const s = tilesOf(part[1]), g = new Float32Array(s.n), a = s.m.array, R = s.g.attributes.aRnd; for (let i = 0; i < s.n; i++) g[i] = tileOrder(a[i * 16 + 12] + part[2][0], a[i * 16 + 13] + part[2][1], a[i * 16 + 14] + part[2][2], R.getY(i)); return g; });
export function tileMesh(kind, size, seed, U, W, body, arm = 0, part = null) {
  const s = tileSet(kind, size, seed), geo = new THREE.BufferGeometry(); for (const k in s.g.attributes) geo.setAttribute(k, s.g.attributes[k]);
  geo.setAttribute('aG', new THREE.InstancedBufferAttribute(part ? tileOrders(part) : new Float32Array(s.n).fill(-1), 1));
  const m = new THREE.InstancedMesh(geo, setMetal(tileMaterial(U, W, body, 'tile', arm)), s.n); m.instanceMatrix = s.m; m.instanceColor = s.c; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; return m;
}
export const tileUniforms = (seed = 0) => ({ uRipple: { value: 0 }, uFly: { value: 0 }, uFlyOn: { value: 0 }, uBare: { value: 0 }, uSeed: { value: seed } });

// ---------- dressing the rig ----------
// a finely divided rounded box: the cheeks and the belly need vertices to bend
const bodyGeo = () => cached('gb', () => { const g = new THREE.BoxGeometry(1, 0.74, 0.56, 110, 84, 24), p = g.attributes.position, n = g.attributes.normal, h = [0.325, 0.195, 0.105], v = V(), c = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(...['x', 'y', 'z'].map((k, j) => Math.max(-h[j], Math.min(h[j], v[k])))); v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, 0.175); p.setXYZ(i, c.x, c.y, c.z); } return g; });
const limbGeo = { nub: () => cached('gn', () => limb(0.1, 0.1, 0.05).rotateZ(-Math.PI / 2)), leg: () => cached('gl', () => limb(0.08, 0.12, 0.024)) };
function limb(R, L, r) { const p = []; for (const s of [-1, 1]) for (let i = 0; i <= 8; i++) { const a = (s < 0 ? i : 8 - i) / 8 * Math.PI / 2; p.push([R - r + r * Math.sin(a), s * (L - r + r * Math.cos(a))]); } return new THREE.LatheGeometry([[0.0001, -L], [(R - r) / 2, -L], ...p, [(R - r) / 2, L], [0.0001, L]].map(q => new THREE.Vector2(...q)), 48); }
export function dress(c, look) {
  const U = uniforms(), W = tileUniforms(), N = c.nodes; U.uCheek.value = new THREE.Vector2(); const out = { U, W, fly: [], shell: [] };
  const parts = PARTS, armOf = (n) => n === 'nub_L' ? 1 : n === 'nub_R' ? 2 : 0, mesh = (g, m, parent) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; parent.add(q); return q; };
  const tiles = (list) => parts.forEach((part, i) => { const [name, kind] = part; const u = { ...W, uSeed: { value: i * 1.7 } }, t = tileMesh(kind, kind === 'body' ? 0.047 : 0.040, 5 + (kind === 'nub' ? 1 : kind === 'leg' ? 2 : 0), U, u, kind === 'body', armOf(name), part); t.userData.tile = 1 + armOf(name); N[name].add(t); list?.push(t); });
  for (const [name, kind, at] of parts) {
    const o = N[name], body = kind === 'body', arm = armOf(name); o.userData.arm = arm; o.frustumCulled = false; o.receiveShadow = true; o.geometry = body ? bodyGeo() : limbGeo[kind]();
    if (look === 'paint') { o.material = groutPaint(U, body, arm, at); if (!body) { o.geometry = o.geometry.clone().scale(...(kind === 'nub' ? [0.97, 0.9, 0.9] : [0.9, 0.985, 0.9])); } mesh(paintGeo[kind](), paintMaterial(U, body, 'paint', body ? 1 : 0.55, arm, at), o).userData.arm = arm; }
    else if (look === 'print') { const p = printMaterials(U, body, arm); o.material = p.flat; mesh(o.geometry, p.line, o).castShadow = false; }
    else if (look === 'mosaic') o.material = groutMaterial(U, W, body, arm, at);
    else o.material = oilMaterial(U, body, look === 'master', arm);
  }
  if (look === 'mosaic') tiles(); if (look === 'oil') tiles(out.fly); if (look === 'paint') tiles(out.shell);
  // the face sits on top of the relief, crisp in every medium
  const lift = { paint: 0.017, mosaic: 0.021, print: 0.004, oil: 0.002, master: 0.002 }[look]; out.lift = lift;
  const P = (o) => new THREE.MeshPhysicalMaterial(o), decal = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
  const F = look === 'print' ? { ink: new THREE.MeshBasicMaterial({ color: 0x171a2b, ...decal }), shine: new THREE.MeshBasicMaterial({ color: 0xF6EBD2, ...decal }), white: new THREE.MeshBasicMaterial({ color: 0xF3E7CC, ...decal }), mouth: new THREE.MeshBasicMaterial({ color: 0x5A1620, ...decal }), tongue: new THREE.MeshBasicMaterial({ color: 0xD4523F, ...decal }), water: new THREE.MeshBasicMaterial({ color: 0x8FB6BE, ...decal }) }
    : { ink: P({ color: 0x160E0B, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2, ...decal }), shine: P({ color: 0xffffff, roughness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.55, ...decal }), white: P({ color: 0xFBF3E6, roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.06, ...decal }), mouth: P({ color: 0x3E1210, roughness: 0.3, clearcoat: 0.5, ...decal }), tongue: P({ color: 0xE0606A, roughness: 0.3, clearcoat: 0.5, ...decal }), water: P({ color: 0x9ED9F2, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, ...decal }) };
  for (const k in F) patch(F[k], U, { face: true, key: 'face' + k + (look === 'print') });
  const M = c.materials; N.face.traverse(o => { if (!o.isMesh) return; const m = o.material; o.castShadow = false; o.frustumCulled = false;
    o.material = m === M.clawd_ink || m === M.clawd_tongue_line ? F.ink : m === M.clawd_shine ? F.shine : m === M.clawd_white ? F.white : m === M.clawd_mouth ? F.mouth : m === M.clawd_tongue ? F.tongue : m === M.clawd_water ? F.water : m === M.clawd_heart ? (F.heart ??= patch(look === 'print' ? new THREE.MeshBasicMaterial({ color: 0xB5202E, ...decal }) : P({ color: 0xC81E3A, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, ...decal }), U, { face: true, key: 'faceheart' + (look === 'print') })) : m; });
  N.face.position.z = 0.28 + lift; N.blush_L.scale.setScalar(0); out.hideBlush = [N.blush_L, N.blush_R];
  // a leaf peeking out of his stuffed mouth
  const leaf = new THREE.Mesh(leafGeometry(), patch(look === 'print' ? new THREE.MeshBasicMaterial({ color: 0x3F6B45, side: 2 }) : P({ color: 0x4E8A34, roughness: 0.35, clearcoat: 0.6, side: 2 }), U, { face: true, key: 'leaf' + (look === 'print') })); leaf.scale.setScalar(0.12); N.face.add(leaf); out.leaf = leaf;
  return out;
}
const groutPaint = (U, body, arm = 0, part = null) => patch(new THREE.MeshPhysicalMaterial({ color: 0xB4512F, roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.25 }), U, { body, arm, part, key: 'under' + (body ? 'B' : '') + arm, color: 'diffuseColor.rgb *= .7 + .6*fbm(vO*14.); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.17,.115,.075), vec3(.36,.27,.19), fbm(vO*30.)), vCv);', rough: 'roughnessFactor = mix(roughnessFactor, .9, vCv);' });

/** A small curved orange-tree leaf: root at 0, grows along +y, length 1. */
export function leafGeometry() {
  return cached('leaf', () => { const g = new THREE.PlaneGeometry(1, 1, 12, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, w = 0.30 * Math.sin(Math.PI * v ** 0.8) ** 0.85, vein = Math.abs(Math.sin((v * 7 - Math.abs(u) * 1.6) * Math.PI)); p.setXYZ(i, u * w, v, 0.10 * Math.abs(u) * w * 3 + 0.22 * v * v - 0.015 * vein * Math.abs(u) + 0.05 * Math.sin(u * 5 + v * 9) * Math.abs(u) * w); } g.computeVertexNormals(); return g; });
}
