// "Still Life with Oranges". The table is baked (tools/build_still.py still); alive are Clawd, THE orange, one more orange that rolls away, and the silver goblet.
// The chain of events: he tugs his orange out (8.1-8.5), the pile trembles, the next one loses its hold, rolls across the rug and bumps the foot of the goblet at gobletTip.
import { PAINTINGS, BEATS, clamp, lerp, smooth, loopT, hash } from '../timeline.js';
import { createOil, loadPlate, plateEnv } from '../paint/oil.js';
import { createOrange, orangeAt } from '../orange.js';
import { gobletGeometry, gobletAt } from '../museum/goblet.js';

const V = PAINTINGS.still, TABLE = -1.9, RR = 0.36;
export const SIZE = [2304, 1650];
// the runaway: [t, x, y, z] in painting coordinates; a hop over the bowl rim, a drop on the rug, a roll into the foot of the goblet
const RUN = [[8.46, 1.82, -0.76, -2.12], [8.58, 1.98, -0.72, -1.99], [8.72, 2.14, TABLE + RR + 0.04, -1.86], [8.80, 2.19, TABLE + RR + 0.09, -1.79], [8.86, 2.25, TABLE + RR + 0.04, -1.67], [9.15, 2.35, TABLE + RR + 0.04, -1.40], [9.6, 2.47, TABLE + RR + 0.04, -1.10], [10.1, 2.53, TABLE + RR + 0.04, -0.98], [10.5, 2.51, TABLE + RR + 0.04, -1.02]];
function runaway(t) {
  if (t <= RUN[0][0]) return RUN[0].slice(1); const n = RUN.length - 1; if (t >= RUN[n][0]) return RUN[n].slice(1); let i = 0; while (t >= RUN[i + 1][0]) i++;
  const a = RUN[i], b = RUN[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, m = (j, k) => { const p = RUN[Math.max(0, j - 1)], q = RUN[Math.min(n, j + 1)]; return j === 0 || j === n ? 0 : (q[k] - p[k]) / (q[0] - p[0]); };
  return [1, 2, 3].map(k => { if (k === 2) return i === 1 ? lerp(a[2], b[2], u * u) : i === 2 ? a[2] + (b[2] - a[2]) * Math.sin(u * Math.PI / 2) : i === 3 ? lerp(a[2], b[2], u * u) : lerp(a[2], b[2], Math.sin(u * Math.PI / 2)); const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * m(i, k) + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * h * m(i + 1, k); });
}

export async function create({ THREE, renderer, mascot, scale = 1 }) {
  const size = SIZE.map(v => Math.round(v * scale / 4) * 4), scene = new THREE.Scene(); size[1] = Math.round(size[0] * V.h / V.w);
  const [plate, pile] = await Promise.all([loadPlate({ THREE, name: 'still' }), fetch(new URL('../../assets/oils/still_pile.json', import.meta.url)).then(r => r.json())]); scene.environment = plateEnv({ THREE, renderer, plate });
  const key = new THREE.SpotLight(0xffe9d2, 2300 / Math.PI * 0.56, 0, 0.42, 0.8, 2); key.position.set(V.x - 6.2, V.y + 5.2, 2.6); key.target.position.set(V.x + 0.1, V.y - 1.0, -1.9); key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536); key.shadow.camera.near = 4; key.shadow.camera.far = 18; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; scene.add(key, key.target);
  // a warm lamp from the front right that only the actors feel (the set is baked): his face stays readable whichever way he turns
  const face = new THREE.DirectionalLight(0xffcf9c, 0.50); face.position.set(V.x + 5, V.y + 2.2, 7.5); face.target.position.set(V.x, V.y - 1, -1.2); const front = new THREE.DirectionalLight(0xffdcb4, 0.42); front.position.set(V.x - 0.5, V.y + 0.6, 9); front.target.position.copy(face.target.position); scene.add(face, face.target, front, front.target);
  const oil = createOil({ THREE, renderer, size, view: V, plate, style: { impasto: 1.5, weave: 0.45, crack: 1, jitter: 0.95, exposure: 1.42, lift: 0.15, seed: 8, saturation: 1.24, fine: 2.2, brush: 0.95, detail: 0.72, warm: [1, 0.985, 1.08] } });
  const thief = mascot.create('master', { orange: false }), prize = createOrange('master'), runner = createOrange('master'); scene.add(thief.root, prize.root, runner.root);
  // wet black eyes with one clean light each: the ink gives up its own reflections, the painted highlight does the work
  thief.root.traverse(o => { const m = o.material; if (!m?.polygonOffset || !m.isMeshPhysicalMaterial) return; if (m.color.getHex() === 0x160E0B) { m.color.set(0x080403); m.clearcoat = 0; m.roughness = 0.42; m.specularIntensity = 0.35; m.envMapIntensity = 0.3; } if (m.emissiveIntensity > 0.5 && m.color.getHex() === 0xffffff) m.emissiveIntensity = 1.6; });
  // silver, chased, slightly tarnished in the hollows
  const silver = new THREE.MeshPhysicalMaterial({ color: 0xd9d6cc, metalness: 1, roughness: 0.17, vertexColors: true, envMapIntensity: 1.9, side: THREE.DoubleSide });
  silver.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; float tn(vec3 p){ return .5+.25*sin(p.x*9.+sin(p.y*7.))+.25*sin(p.z*11.+p.y*13.); }').replace('#include <color_fragment>', 'float cav = vColor.r, we = vColor.g, tr = clamp(cav*.9 + .28*tn(vP*1.7)*tn(vP*4.3+2.), 0., 1.); diffuseColor.rgb = mix(vec3(.93,.90,.84), vec3(.13,.095,.06), tr*.85); diffuseColor.rgb += we*.05;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = .13 + .30*tr + .10*tn(vP*6.);').replace('#include <opaque_fragment>', `{ vec3 q = reflect(-normalize(vViewPosition), normal); float win = smoothstep(-.90,-.84,q.x)*smoothstep(-.44,-.50,q.x)*smoothstep(-.30,-.22,q.y)*(1.-.85*smoothstep(.030,.012,abs(q.x+.67)))*(1.-.85*smoothstep(.030,.012,abs(q.y-.24)));   // what the silver sees: a window, dark room, fruit, rug
        vec3 room = mix(vec3(.010,.008,.007), vec3(.050,.044,.040), smoothstep(-.1,.95,q.y)) + win*vec3(1.55,1.35,1.08) + .22*vec3(.70,.62,.55)*smoothstep(.70,.80,q.x)*smoothstep(.97,.90,q.x);
        room += vec3(.62,.17,.015)*smoothstep(-.35,-.62,q.x)*smoothstep(.02,-.12,q.y)*smoothstep(-.62,-.40,q.y) + vec3(.20,.045,.02)*smoothstep(-.30,-.62,q.y)*(.6+.4*sin(q.x*22.)); room *= mix(vec3(1.), vec3(.30,.22,.14), tr*.9); outgoingLight = room + outgoingLight*.11; }
#include <opaque_fragment>`); };
  silver.customProgramCacheKey = () => 'stillSilver';
  const cup = new THREE.Mesh(gobletGeometry(THREE), silver); cup.castShadow = cup.receiveShadow = true; cup.frustumCulled = false; scene.add(cup);
  // the pile also throws its shadow on whoever stands behind it (invisible stand-ins)
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); for (const o of pile) { const g = new THREE.Mesh(new THREE.SphereGeometry(RR, 16, 12), ghost); g.position.set(V.x + o.p[0], V.y + o.p[1], o.p[2]); g.castShadow = false; scene.add(g); g.visible = false; }

  const spots = pile.map((o, i) => { const v = new THREE.Vector3(V.x + o.p[0], V.y + o.p[1], o.p[2]).project(oil.cam); return { ...o, u: v.x * .5 + .5, v: v.y * .5 + .5, i }; }).sort((a, b) => b.p[2] - a.p[2]), top = spots.find(s => s.i === pile.length - 1), T0 = 8.1, T1 = BEATS.pullOut;
  function tremble(t) {
    if (t < T0) return []; const w = 0.35 * smooth(T0, T1, t) * (t < T1 ? 1 : 0) + (t >= T1 ? Math.exp(-3.4 * (t - T1)) : 0), sag = smooth(T1, T1 + 0.18, t);
    const f = (s) => { const h = s.p[1] + 1.2, near = Math.exp(-Math.hypot(s.p[0] + 0.05, s.p[1] + 0.75, s.p[2] + 2.05) * 0.9), a = (0.012 + 0.016 * h) * w, g = 9 + 5 * hash(s.i + 3); return { dx: a * Math.sin(t * g * 6.28 / 2.4 + s.i * 1.7) - 0.035 * near * sag, dy: 0.5 * a * Math.sin(t * g * 6.28 / 2 + s.i) - 0.045 * near * sag, rot: 0.9 * a * Math.sin(t * g * 2.6 + s.i * 2.1) + (hash(s.i) - 0.5) * 0.10 * near * sag }; };
    const out = spots.map(s => ({ u: s.u, v: s.v, r: 340, id: s.id, ...f(s) })), h = f(top); for (const id of [36, 18]) out.unshift({ u: top.u, v: top.v, r: 330, id, ...h }); return out;
  }
  const at = new THREE.Vector3(), pa = new THREE.Vector3(), ra = new THREE.Vector3(), ga = new THREE.Vector3(), fa = new THREE.Vector3(), Q = new THREE.Quaternion(), D = new THREE.Vector3();
  function roll(t) {      // orientation = the sum of the rolled path
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0.6, -0.35)); let p = runaway(RUN[0][0]); const end = Math.min(t, 10.5); for (let s = RUN[0][0] + 0.02; s < end + 0.0199; s += 0.02) { const n = runaway(Math.min(s, end)), dx = n[0] - p[0], dz = n[2] - p[2], d = Math.hypot(dx, dz); if (d > 1e-6) q.premultiply(Q.setFromAxisAngle(D.set(dz / d, 0, -dx / d), d / RR)); p = n; } return q;
  }
  return { size, oil, render(t, target) {
    t = loopT(t); const here = mascot.near(t, 'still'), w = mascot.where(t); thief.root.visible = here; thief.update(t); at.set(w.x, w.y + 1.05, w.z); let tilt = 0;
    if (here) { const n = thief.clawd.nodes.squash; thief.root.updateMatrixWorld(true); at.set(0, 0.54, 0).applyMatrix4(n.matrixWorld); fa.set(1, 0, 0).transformDirection(n.matrixWorld); tilt = Math.atan2(fa.y, Math.hypot(fa.x, fa.z)); }
    const o = orangeAt(t); prize.update(t); prize.root.visible = !!o.inPile || (here && !!o.visible); pa.set(o.x, o.y, o.z);
    const tr = t > T0 && t < RUN[0][0] ? 0.012 * smooth(T0, T1, t) * Math.sin(t * 58) : 0, r = runaway(t); ra.set(V.x + r[0] + tr, V.y + r[1], r[2]); runner.set({ x: ra.x, y: ra.y, z: ra.z, rx: 0, ry: 0, rz: 0, r: RR, scale: 1, bite: 0, visible: true }); const rq = roll(t); runner.root.quaternion.copy(rq);
    const g = gobletAt(t); cup.visible = !g.out && g.z < 1; cup.position.set(g.x, g.y, g.z); cup.quaternion.fromArray(g.q); ga.set(0, 1.15, 0).applyQuaternion(cup.quaternion).add(cup.position); D.set(0, 1, 0).applyQuaternion(cup.quaternion);
    const a = mascot.where(t + 0.03), b = mascot.where(t - 0.03), sp = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / 0.06, wet = hash(Math.floor(t * 12)) * clamp(sp / 3), run = t > RUN[0][0] && t < 10.4;
    fa.set(1, 0, 0).applyQuaternion(rq);
    oil.paint({ scene, target, key, softness: 6, warp: tremble(t), actors: [
      { object: thief.root, id: 200, fine: 206, terra: 0.72, imp: 1.3, grow: 1.3, long: 1.35, calm: 4.5, jit: 1.15, at, roll: tilt, ex: 640, ey: 500, seed: 1, wet, occ: [at.x, at.y - 0.15, at.z, 1.02], tint: [0.42, 0.13, 0.05] },
      { object: prize.root, id: 210, at: pa, ex: 200, ey: 200, seed: 4, occ: [pa.x, pa.y, pa.z, 0.36], tint: [0.4, 0.16, 0.02] },
      { object: runner.root, id: 211, at: ra, roll: -Math.hypot(r[0] - RUN[0][1], r[2] - RUN[0][3]) / RR, ex: 200, ey: 200, seed: 5, wet: run ? hash(Math.floor(t * 12) + 7) * 0.5 : 0, occ: [ra.x, ra.y, ra.z, 0.36], tint: [0.4, 0.16, 0.02] },
      { object: cup, id: 212, at: ga, roll: Math.atan2(-D.x, Math.abs(D.y) + 1e-3), ex: 330, ey: 470, seed: 6, wet: t > BEATS.gobletTip ? hash(Math.floor(t * 12) + 3) * 0.4 : 0, occ: [ga.x, ga.y - 0.5, ga.z, 0.62], tint: [0.05, 0.05, 0.05] } ] });
  } };
}
