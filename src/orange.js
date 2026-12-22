// THE orange. The one he picks: same peel, leaf and bite in five media, and its place in wall space for every t.
//   const o = createOrange('master'); scene.add(o.root); o.update(t);     // look: 'oil' | 'master' | 'print' | 'mosaic' | 'paint'
//   orangeAt(t) -> { x, y, z, r, rx, ry, rz, scale, bite: 0 | 1 | 2, visible, inPile, held }
// Before ORANGE_PICK (8.1 s) it rests at ORANGE_HOME in the still-life pile (inPile = true) and the still life may draw its own copy there.
// From ORANGE_PICK on Clawd's own root already contains it (createMascot().create(look, { orange: true })), so hide the pile's copy when !inPile.
import * as THREE from 'three';
import { orangeAt, ORANGE_HOME, ORANGE_PICK, ORANGE_R } from './mascot/acting.js';
import { patch, uniforms } from './mascot/glsl.js';
import { FORMS, strokes, blob, V3 as V } from './mascot/build.js';
import { paintMaterial, tileMesh, tileUniforms, leafGeometry, printMaterials } from './mascot/looks.js';
export { orangeAt, ORANGE_HOME, ORANGE_PICK, ORANGE_R };

const hex = (h) => new THREE.Color(h), once = {}, cached = (k, f) => (once[k] ??= f());
// three overlapping tooth marks scooped out of the ball (unit radius)
const BITES = [[-0.50, 0.42, 1.00, 0.52], [-0.98, 0.30, 0.62, 0.50], [-0.76, -0.12, 0.96, 0.50]].map(([x, y, z, r]) => ({ c: V(x, y, z), r }));
const inBite = (p, grow = 0) => BITES.some(b => b.c.distanceTo(p) < b.r + grow);
function ball(bitten) {
  return cached('ball' + bitten, () => {
    const g = new THREE.SphereGeometry(1, bitten ? 256 : 96, bitten ? 180 : 72), p = g.attributes.position, fl = new Float32Array(p.count), v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), q = 1 - 0.045 * Math.max(0, v.y) ** 6 * 1.4 + 0.012 * Math.sin(a * 5 + 1) * Math.max(0, v.y) + 0.010 * Math.sin(a * 3 + v.y * 4), s = v.clone(); v.multiplyScalar(q); v.y *= 0.955;
      if (bitten) { let e = 0, m = 9; for (const b of BITES) { const k = b.c, B = -s.dot(k), D = B * B - (k.lengthSq() - b.r * b.r); m = Math.min(m, k.distanceTo(s) - b.r); if (D > 0) { const near = -B - Math.sqrt(D); if (near < 1 && -B + Math.sqrt(D) > 1) e = Math.max(e, 1 - near); } } if (e > 0) v.copy(s).multiplyScalar(1 - e); fl[i] = e > 0 ? Math.max(0.35, Math.min(1, -m / 0.10)) : 0; }
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.setAttribute('aFlesh', new THREE.BufferAttribute(fl, 1)); g.computeVertexNormals(); return g;
  });
}
// wet flesh: segments round the core, pulp vesicles, white pith at the rim
const FLESH = `if (vF > .02) { vec3 d = normalize(vO); float a = atan(vO.z, vO.x), sg = abs(fract(a*10./6.2832)-.5)*2., pul = worley(vec3(a*7., length(vO)*5., vO.y*11.)).x; vec3 f = mix(vec3(.90,.19,.006), vec3(1.,.38,.03), pul); f = mix(f, vec3(.98,.62,.28), smoothstep(.86,.97,sg)); f = mix(vec3(.98,.86,.62), f, smoothstep(.30,.75,vF)); diffuseColor.rgb = f; }`;
function peelMaterial(U, master) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.8 });
  return patch(m, U, { key: 'peel' + master, vdecl: 'attribute float aFlesh; varying float vF;', vert: 'vF = aFlesh;', fdecl: 'varying float vF; vec4 wG;',
    color: `{ wG = worleyG(vO*19.); float a = fbm(vO*2.2), b = fbm(vO*7.+4.); vec3 k = mix(vec3(.84,.185,.006), vec3(.93,.29,.010), a*1.2); k = mix(k, vec3(.74,.115,.006), smoothstep(.5,.75,b)*.5); k = mix(k, vec3(.62,.46,.06), smoothstep(.80,1.02,vO.y + (b-.5)*.25)*.6); k *= .80 + .24*smoothstep(.05,.40,wG.w); k = mix(k, k*vec3(.55,.36,.30), smoothstep(.15,-1.,dot(normalize(vON), vec3(-.45,.68,.58)))*${master ? '.75' : '.6'}); k = mix(k, vec3(.30,.13,.04), smoothstep(.79,.83,vn(vO*5.3+2.))*.35); diffuseColor.rgb = k; ${FLESH} }`,
    rough: 'roughnessFactor = mix(.36 + .22*wG.w, .18, step(.02,vF));', height: 'return fbm(p*4.5)*.035;', normal: 'normal = bumpO(normal, vON, vO, .01); { vec4 g = vF > .02 ? worleyG(vO*vec3(11.,18.,11.)) : wG; vec3 N = normalize(vON), d = g.xyz*(1.-smoothstep(.10,.46,g.w))*(vF > .02 ? .55 : .42); d -= dot(d,N)*N; normal = normalize(normal*length(normalMatrix*N) - normalMatrix*d); }' });
}
const O = { orange: hex(0xEE7A10), deep: hex(0xD9540A), yellow: hex(0xF59A22), red: hex(0xB93A0C), cream: hex(0xFFC766) }, L0 = V(-0.45, 0.68, 0.58).normalize();
const paintBall = (bitten) => cached('pb' + bitten, () => strokes(FORMS.ball, { seed: 77, skip: (p) => bitten && inBite(p, 0.10), dir: (p, n) => { const d = V(0, 1, 0).cross(n); return (d.length() < 0.2 ? V(1, 0, 0) : d).normalize().addScaledVector(V(0, 1, 0), 0.4 * Math.sin(p.y * 5 + p.x * 4)).normalize(); },
  tint: (p, n, R) => { const L = 0.5 + 0.5 * n.dot(L0) + (R() - 0.5) * 0.35; return L > 0.8 ? [O.yellow, O.cream] : L > 0.4 ? [R() < 0.7 ? O.orange : O.yellow, O.deep] : [R() < 0.5 ? O.deep : O.red, O.orange]; },
  layers: [{ dist: 0.19, len: 0.8, wid: 0.18, h: 0.03 }, { dist: 0.32, len: 0.55, wid: 0.13, h: 0.05, lift: 0.012 }] }));
const fleshMaterial = (U) => patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.12 }), U, { key: 'flesh', vdecl: 'attribute float aFlesh; varying float vF;', vert: 'vF = aFlesh;', fdecl: 'varying float vF;', color: `diffuseColor.rgb = vec3(.72,.20,.015)*(.8+.4*fbm(vO*6.)); ${FLESH}`, normal: 'if (vF > .02) { vec4 g = worleyG(vO*vec3(11.,18.,11.)); vec3 N = normalize(vON), d = g.xyz*(1.-smoothstep(.1,.46,g.w))*.55; d -= dot(d,N)*N; normal = normalize(normal*length(normalMatrix*N) - normalMatrix*d); }' });

export function createOrange(look = 'paint', { U = uniforms() } = {}) {
  if (!U.uCheek.value) U.uCheek.value = new THREE.Vector2();
  const root = new THREE.Group(), W = tileUniforms(3), states = [new THREE.Group(), new THREE.Group()], basic = look === 'print';
  states.forEach((g, b) => {
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    if (look === 'paint') { add(ball(b), fleshMaterial(U)).scale.setScalar(0.985); add(paintBall(b), paintMaterial(U, false)); }
    else if (look === 'print') {
      add(ball(b), patch(new THREE.MeshBasicMaterial({ color: 0xffffff }), U, { key: 'oprint', vdecl: 'attribute float aFlesh; varying float vF;', vert: 'vF = aFlesh;', fdecl: 'varying float vF;', color: `{ float L = dot(normalize(vON), vec3(-.5,.62,.6)) + (vn(vO*6.)-.5)*.1, t = abs(fract((vO.x*.55+vO.y+vO.z*.4)*7.)-.5)*2.; vec3 k = mix(vec3(.80,.20,.02), vec3(.88,.33,.035), smoothstep(-.6,.8,vO.y)); k = mix(k, vec3(.55,.10,.03), step(L,.05)*step(t, smoothstep(.12,-.35,L)*1.2)); diffuseColor.rgb = k * (.92+.12*vn(vec3(vO.x*2.,vO.y*20.,vO.z))); if (vF > .02) { float sg = abs(fract(atan(vO.z,vO.x)*10./6.2832)-.5)*2.; diffuseColor.rgb = mix(vec3(.92,.80,.55), mix(vec3(.95,.60,.16), vec3(.92,.80,.55), step(.86,sg)), step(.5,vF)); } }` }));
      add(ball(0), patch(new THREE.MeshBasicMaterial({ color: 0x1b2036, side: THREE.BackSide }), U, { key: 'oline', vert: 'transformed += normalize(normal) * (.055 + .05*vn(position*3.));' }));
    } else if (look === 'mosaic') { add(ball(b), fleshMaterial(U)).scale.setScalar(0.97); if (!b) g.add(orangeTiles(U, W)); else add(ball(1), peelMaterial(U, false)); }
    else add(ball(b), peelMaterial(U, look === 'master'));
    root.add(g);
  });
  const P = (o) => patch(basic ? new THREE.MeshBasicMaterial({ color: o.color, side: 2 }) : new THREE.MeshPhysicalMaterial({ side: 2, ...o }), U, { key: 'oleaf' + basic, color: basic ? '' : 'diffuseColor.rgb *= .68 + .7*fbm(vO*vec3(16.,5.,9.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.62,.22), smoothstep(.022,.0,abs(vO.x))*.55);', height: 'return vn(vec3(p.x*26.,p.y*9.,1.))*.014;', normal: basic ? '' : 'normal = bumpO(normal, vON, vO, .01);' });
  const green = P({ color: 0x3F7A2B, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.25 }), stem = P({ color: 0x5C5A26, roughness: 0.7 });
  const twig = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.84, 0), V(0.02, 1.0, 0.01), V(0.07, 1.14, 0.03)]), 10, 0.045, 8), stem), star = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.035, 6, 5), stem); star.rotation.x = Math.PI / 2; star.position.y = 0.905;
  const leaves = [[0.95, 0.5, -0.95], [0.72, 2.7, -1.2]].map(([s, ry, rz]) => { const h = new THREE.Group(), l = new THREE.Mesh(leafGeometry(), green); h.position.set(0.04, 1.02, 0.02); h.rotation.set(0, ry, 0); l.rotation.set(0.1, 0, rz); l.scale.setScalar(s); l.castShadow = true; h.add(l); root.add(h); return l; });
  root.add(twig, star); root.traverse(o => { o.frustumCulled = false; });
  return { root, look, U, set(o) { root.visible = o.visible; root.position.set(o.x, o.y, o.z); root.rotation.set(o.rx, o.ry, o.rz, 'YXZ'); root.scale.setScalar(Math.max(1e-4, o.r * o.scale)); states[0].visible = !o.bite; states[1].visible = !!o.bite; W.uRipple.value = o.held ? 0.35 : 0.08; leaves.forEach((l, i) => { l.rotation.x = 0.1 + (o.flutter || 0) * (i ? -0.5 : 0.6); }); },
    update(t) { U.uTime.value = t; this.set(orangeAt(t)); } };
}
let tint = null;
function orangeTiles(U, W) {
  const m = tileMesh('ball', 0.155, 9, U, W, false);
  if (!tint) { const c = m.instanceColor.clone(), P = [O.orange, O.deep, O.yellow, O.orange, O.red].map(q => q), r = m.geometry.attributes.aRnd, a = m.instanceMatrix.array; for (let i = 0; i < c.count; i++) { const n = V(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14]).normalize(), L = 0.72 + 0.4 * Math.max(0, n.dot(L0)), g = r.getW(i) > 0.5 ? hex(0xF2CC6A) : P[Math.floor(r.getX(i) * 4.99)]; c.setXYZ(i, g.r * L, g.g * L, g.b * L); } tint = c; const s = V(); const M = new THREE.Matrix4(); for (let i = 0; i < c.count; i++) { M.fromArray(a, i * 16); s.set(1, 4.5, 1); M.scale(s); M.toArray(a, i * 16); } }
  m.instanceColor = tint; return m;
}
