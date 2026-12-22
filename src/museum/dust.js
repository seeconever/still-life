// Motes in the beams. They are only visible where the moon or the torch really reaches them.
import * as THREE from 'three';
import { rng } from '../timeline.js';
export function createDust(n = 2600) {
  const r = rng(4242), P = new Float32Array(n * 3), K = new Float32Array(n * 4); for (let i = 0; i < n; i++) { P.set([-22 + r() * 46, -5.4 + r() * 11.5, 0.7 + Math.pow(r(), 0.8) * 8.5], i * 3); K.set([r() * 6.283, 1 + Math.floor(r() * 3), 0.25 + r() * 0.7, Math.pow(r(), 3)], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('k', new THREE.BufferAttribute(K, 4));
  const U = { uT: { value: 0 }, uH: { value: 1080 }, uMM: { value: new THREE.Matrix4() }, uTM: { value: new THREE.Matrix4() }, tMC: { value: null }, tTC: { value: null }, tMS: { value: null }, tTS: { value: null }, uTk: { value: 0 }, uAp: { value: 0.05 }, uF: { value: 8 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: /* glsl */`attribute vec4 k; uniform float uT, uH, uTk, uAp, uF; uniform mat4 uMM, uTM; uniform sampler2D tMC, tTC, tMS, tTS; varying vec3 vC;
    const vec4 UP = vec4(1. / (256. * 256. * 256.), 1. / (256. * 256.), 1. / 256., 1.) * (255. / 256.); float lit(sampler2D s, sampler2D c, mat4 M, vec3 p) { vec4 q = M * vec4(p, 1.); if (q.w <= 0.) return 0.; q.xyz /= q.w; if (min(q.x, q.y) < 0. || max(q.x, q.y) > 1.) return 0.; return step(q.z - .002, dot(texture2D(s, q.xy), UP)) * texture2D(c, q.xy).r; }
    void main() { float a = 6.28318 * uT / 18.; vec3 p = position + k.z * vec3(sin(a * k.y + k.x), .6 * cos(a * k.y + k.x * 2.) + .15 * sin(a * 5. + k.x), .5 * cos(a * k.y + k.x)); vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; float s = .010 + .020 * k.w, px = s / -v.z * projectionMatrix[1][1] * uH * .5; vC = (vec3(.45, .62, 1.) * lit(tMS, tMC, uMM, p) * 1.1 + vec3(1., .76, .46) * lit(tTS, tTC, uTM, p) * uTk * 5.) * (.5 + .5 * sin(a * (9. + k.y) + k.x * 5.)); float q = max(px, 1.6); vC *= px * px / (q * q); gl_PointSize = q; }`,
    fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * smoothstep(1., .3, d), 1.); }' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return { object: o, U };
}
