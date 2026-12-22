// The driftwood plank from the woodblock print: flat inks, carved grain, key line. Lives in boardAt(t).
import * as THREE from 'three';
import { boardAt } from './acting.js';
import { patch } from './glsl.js';
export function createPlank(U) {
  const s = new THREE.Shape(), L = 1.28, w = 0.44; s.moveTo(-L, -w * 0.5); s.bezierCurveTo(-L * 0.4, -w * 1.08, L * 0.5, -w * 1.05, L * 1.12, -w * 0.2); s.lineTo(L * 1.02, 0.02); s.lineTo(L * 1.16, w * 0.12); s.bezierCurveTo(L * 0.5, w * 1.1, -L * 0.4, w * 1.0, -L, w * 0.62); s.lineTo(-L * 0.93, 0.06); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 24 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.16, 0);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / L; p.setY(i, p.getY(i) + 0.13 * Math.max(0, x - 0.45) ** 2 * 3 + 0.05 * Math.max(0, -x - 0.6)); } g.computeVertexNormals();
  const flat = patch(new THREE.MeshBasicMaterial({ color: 0xffffff }), U, { key: 'plank', color: `{ float y = vO.z + .05*sin(vO.x*2.6) + .03*vn(vO*5.), r = abs(fract(y*11. + .4*vn(vec3(vO.x*1.3,vO.z*4.,1.)))-.5)*2.; vec3 k = mix(vec3(.62,.36,.15), vec3(.72,.47,.22), vn(vec3(vO.x*.8,vO.z*9.,3.))); vec2 kn = vec2(vO.x-.55,(vO.z+.1)*1.5); float d = length(kn); k = mix(k, vec3(.25,.11,.06), max(step(.80,r)*.75, step(d,.05))); k = mix(k, vec3(.25,.11,.06), step(abs(d-.10),.014)); if (vON.y < .5) k = vec3(.33,.15,.08); diffuseColor.rgb = k; }` });
  const line = patch(new THREE.MeshBasicMaterial({ color: 0x1b2036, side: THREE.BackSide }), U, { key: 'plankL', vert: 'transformed += normalize(position*vec3(.5,7.,2.2)) * (.022 + .022*vn(position*4.));' });
  const root = new THREE.Group(); for (const m of [flat, line]) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; root.add(q); }
  return { root, update(t) { const b = boardAt(t); root.position.set(b.x, b.y, b.z); root.rotation.set(b.bank * Math.PI / 180 * 0.6, 0, b.angle, 'ZXY'); } };
}
