// Tiling detail maps, all made on the GPU or on a 2D canvas at start-up. Nothing is loaded.
import * as THREE from 'three';

const NOISE = /* glsl */`
precision highp float; varying vec2 vUv; uniform float seed;
vec2 h2(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
float h1(vec2 p) { return h2(p).x; }
float vn(vec2 p, vec2 per) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); vec2 s = vec2(seed * 17.);
  float a = h1(mod(i, per) + s), b = h1(mod(i + vec2(1, 0), per) + s), c = h1(mod(i + vec2(0, 1), per) + s), d = h1(mod(i + 1., per) + s); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float fbm(vec2 uv, vec2 per, int oct) { float s = 0., a = .5, n = 0.; for (int i = 0; i < 9; i++) { if (i >= oct) break; s += a * vn(uv * per, per); n += a; per *= 2.; a *= .55; } return s / n; }
// worley: distance to the nearest cell border, cell id
vec3 cells(vec2 uv, vec2 per) { vec2 p = uv * per, i = floor(p), f = fract(p), mr, mg; float md = 9.; vec2 id = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = h2(mod(i + g, per) + seed * 31.), r = g + o - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; id = mod(i + g, per); } }
  float e = 9.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(x, y), o = h2(mod(i + g, per) + seed * 31.), r = g + o - f; if (dot(mr - r, mr - r) > 1e-5) e = min(e, dot(.5 * (mr + r), normalize(r - mr))); } return vec3(e, h2(id + 7.)); }
`;
const FRAG = {
  // r = clouds, g = fine grain, b = scratches, a = craquelure (1 = in a crack)
  detail: `void main() { vec2 uv = vUv, w = vec2(fbm(uv + .13, vec2(6), 5), fbm(uv + .57, vec2(6), 5)) - .5; float sc = 0.;
    for (int k = 0; k < 7; k++) { float fk = float(k); vec2 q = k % 2 == 0 ? uv : uv.yx; float n = 3. + fk, sl = floor(fk * .5) - 1.; float y = q.y * 40. + sl * q.x * 40. + 2.2 * sin(6.2832 * q.x + fk) ; float r = mod(floor(y), 40.); float a = h1(vec2(r, fk * 9.1)), x0 = h1(vec2(r, fk * 3.7 + 2.)); float d = abs(fract(y) - .5) * 25.; float seg = smoothstep(.0, .04, a * .4 - abs(fract(q.x - x0 + .5) - .5)); sc = max(sc, seg * step(.72, a) * exp(-d * d * 2.) * (.4 + .6 * h1(vec2(fk, r)))); }
    vec3 c = cells(uv + w * .035, vec2(11, 9)), c2 = cells(uv + w * .02 + .37, vec2(31, 27)); float cr = 1. - smoothstep(.006, .03, c.x); cr = max(cr, (1. - smoothstep(.0, .05, c2.x)) * smoothstep(.48, .62, fbm(uv + .7, vec2(5), 4)) * .75);
    gl_FragColor = vec4(fbm(uv, vec2(4), 8), fbm(uv + .31, vec2(64), 4), sc, cr); }`,
  // rg = slope of a bumpy hand-worked surface, b = its height, a = slow blotches
  micro: `float H(vec2 uv) { float a = fbm(uv, vec2(9), 7), p = cells(uv, vec2(38)).x; return a * .75 + .10 * fbm(uv + .2, vec2(90), 3) - .22 * (1. - smoothstep(.0, .22, p)) * step(.80, cells(uv, vec2(38)).y); }
    void main() { float e = 1. / 1024.; float h = H(vUv), x = H(vUv + vec2(e, 0)), y = H(vUv + vec2(0, e)); gl_FragColor = vec4(.5 + clamp(vec2(h - x, h - y) * 7., -.5, .5), h, fbm(vUv + .77, vec2(3), 4)); }`,
  // wood, grain along x. r = tone, g = pores, b = height, a = medullary flecks
  wood: `void main() { vec2 uv = vUv; float wob = fbm(uv, vec2(2, 5), 4) - .5; float knot = fbm(uv + .4, vec2(1, 3), 3); float ring = fract(uv.y * 14. + wob * 5. + knot * 3.); ring = smoothstep(0., .75, ring) * (1. - smoothstep(.86, 1., ring));
    float fib = fbm(uv + vec2(0, wob * .02), vec2(7, 220), 3), por = smoothstep(.66, .82, fbm(uv + vec2(.3, wob * .03), vec2(16, 190), 2)) * (.4 + .6 * ring); float tone = .22 + .42 * ring + .30 * fib + .22 * (fbm(uv + .9, vec2(2, 12), 4) - .5);
    gl_FragColor = vec4(tone, por, .6 * fib + .3 * ring - .7 * por + .2, smoothstep(.6, .75, fbm(uv + .15, vec2(28, 26), 3))); }`,
  // marble. r = tone, g = main veins, b = fine veins, a = polish
  marble: `void main() { vec2 uv = vUv, w = vec2(fbm(uv, vec2(3), 6), fbm(uv + .4, vec2(3), 6)) - .5; float v = 1. - smoothstep(0., .035, abs(fbm(uv + w * .35, vec2(3), 6) - .5)), f = 1. - smoothstep(0., .02, abs(fbm(uv + w * .5 + .3, vec2(6), 6) - .52)); vec3 c = cells(uv + w * .22, vec2(6)); v = max(v * smoothstep(.35, .6, fbm(uv + .8, vec2(3), 3)), 1. - smoothstep(.0, .025, c.x) - .35);
    gl_FragColor = vec4(fbm(uv + w * .3, vec2(5), 8), clamp(v, 0., 1.), f, .5 + .5 * fbm(uv + .2, vec2(14), 4)); }`,
};

export const bakeMaterial = (frag, uniforms = {}, seed = 1) => new THREE.ShaderMaterial({ uniforms: { seed: { value: seed }, ...uniforms }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: NOISE + frag, depthTest: false, depthWrite: false });
export function bakeTexture(renderer, frag, size, { uniforms = {}, type = THREE.UnsignedByteType, seed = 1, mips = true } = {}) {
  const [w, h] = Array.isArray(size) ? size : [size, size];
  const rt = new THREE.WebGLRenderTarget(w, h, { type, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, anisotropy: 8 });
  const m = bakeMaterial(frag, uniforms, seed);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(q, new THREE.Camera()); renderer.setRenderTarget(old); m.dispose(); q.geometry.dispose(); return rt.texture;
}

// One repeat of the damask: ogee ribbons, a pomegranate palmette, sprays and tendrils. r = figure, g = veins and outlines, b = soft height
function damask() {
  const W = 768, H = 1152, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, a = mk(), v = mk(), g = a.getContext('2d'), l = v.getContext('2d');
  for (const c of [g, l]) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round'; }
  const wrap = (f) => { for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) for (const s of [1, -1]) for (const c of [g, l]) { c.save(); c.translate(ox + W / 2, oy); c.scale(s, 1); f(c, c === l); c.restore(); } };
  // a lobed leaf from (x, y), angle in degrees, optionally bent
  const leaf = (c, vein, x, y, ang, L, w, n = 4, bend = 0) => {
    c.save(); c.translate(x, y); c.rotate(ang * Math.PI / 180); const P = [], Q = [], m = 60; let px = 0, py = 0, th = 0;
    const C = []; for (let i = 0; i <= m; i++) { C.push([px, py, th]); th += bend / m; px += Math.cos(th) * L / m; py += Math.sin(th) * L / m; }
    for (let i = 0; i <= m; i++) { const u = i / m, f = (u * n) % 1, e = Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.05)), 0.8) * (0.6 + 0.4 * (1 - u)), k = w / 2 * e * (0.62 + 0.38 * Math.pow(Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, f))), 0.5)), [cx, cy, t] = C[i], s = k * 0.5; P.push([cx - Math.sin(t) * k + Math.cos(t) * s, cy + Math.cos(t) * k + Math.sin(t) * s]); Q.push([cx + Math.sin(t) * k + Math.cos(t) * s, cy - Math.cos(t) * k + Math.sin(t) * s]); }
    if (!vein) { c.beginPath(); P.concat(Q.reverse()).forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); }
    else { c.lineWidth = 3; c.beginPath(); C.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.lineWidth = 2; for (let j = 1; j < n * 2; j++) { const i = Math.floor(j / (n * 2) * m * 0.9), [cx, cy, t] = C[i], k = w * 0.30 * Math.sin(Math.PI * i / m); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(cx - Math.sin(t) * k * 0.4 * s + Math.cos(t) * k * 0.2, cy + Math.cos(t) * k * 0.4 * s + Math.sin(t) * k * 0.2, cx - Math.sin(t) * k * s + Math.cos(t) * k * 0.8, cy + Math.cos(t) * k * s + Math.sin(t) * k * 0.8); c.stroke(); } } }
    c.restore();
  };
  const curve = (c, w, pts) => { c.lineWidth = w; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 6) c.bezierCurveTo(...pts.slice(i, i + 6)); c.stroke(); };
  const ogee = [0, H * 0.02, W * 0.20, H * 0.10, W * 0.50, H * 0.16, W * 0.50, H * 0.27, W * 0.50, H * 0.38, W * 0.20, H * 0.42, 0, H * 0.52];
  const motif = (c, vein, oy) => {                       // pomegranate
    c.save(); c.translate(0, oy); if (!vein) { c.beginPath(); c.moveTo(0, -150); c.bezierCurveTo(60, -120, 92, -50, 70, 20); c.bezierCurveTo(50, 70, 20, 84, 0, 88); c.lineTo(0, -150); c.fill(); }
    else { for (let r = 0; r < 7; r++) for (let q = 0; q < 4; q++) { const y = -96 + r * 24, x = q * 24 + (r % 2) * 12; if (Math.hypot(x / 74, (y + 30) / 100) < 0.92) { c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 12, 0.1, Math.PI - 0.1); c.stroke(); } } c.lineWidth = 5; c.beginPath(); c.moveTo(0, -150); c.bezierCurveTo(60, -120, 92, -50, 70, 20); c.bezierCurveTo(50, 70, 20, 84, 0, 88); c.stroke(); }
    for (const [x, y, a, L, w, n, b] of [[0, -150, -90, 96, 62, 3, 0], [22, -146, -62, 92, 46, 3, 0.9], [46, -122, -34, 100, 50, 4, 1.1], [74, -70, -14, 104, 54, 4, 1.0], [84, -14, 14, 98, 50, 4, 0.9], [66, 44, 40, 92, 48, 4, 0.8], [30, 80, 66, 92, 44, 3, 0.6], [0, 92, 90, 96, 48, 3, 0]]) leaf(c, vein, x, y, a, L, w, n, b);
    c.restore();
  };
  wrap((c, vein) => {
    for (const [dx, dy] of [[0, 0], [W / 2, H / 2]]) { c.save(); c.translate(dx, dy);
      if (!vein) { curve(c, 30, ogee); } else { curve(c, 34, ogee); c.strokeStyle = '#000'; curve(c, 26, ogee); c.strokeStyle = '#fff'; c.setLineDash([2, 15]); curve(c, 9, ogee); c.setLineDash([]); }
      motif(c, vein, H * 0.27);
      for (const [x, y, a, L, w, n, b] of [[W * 0.36, H * 0.135, -58, 84, 40, 3, -1.2], [W * 0.46, H * 0.19, 172, 76, 36, 3, 1.2], [W * 0.46, H * 0.36, 190, 78, 38, 3, -1.3], [W * 0.34, H * 0.415, 30, 80, 40, 3, 1.1], [W * 0.18, H * 0.445, 200, 70, 34, 3, -1.0], [W * 0.18, H * 0.09, 150, 66, 32, 3, 1.0]]) leaf(c, vein, x, y, a, L, w, n, b);
      curve(c, vein ? 0.01 : 5, [0, H * 0.40, 40, H * 0.41, 90, H * 0.40, 92, H * 0.375, 92, H * 0.36, 70, H * 0.355, 66, H * 0.37]); if (!vein) for (const [x, y, r] of [[66, H * 0.374, 8], [96, H * 0.352, 6], [30, H * 0.426, 7], [0, H * 0.455, 10]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      c.restore(); }
  });
  const s = mk(), sc = s.getContext('2d'); sc.fillStyle = '#000'; sc.fillRect(0, 0, W, H); sc.filter = 'blur(5px)'; for (const oy of [-H, 0, H]) for (const ox of [-W, 0, W]) sc.drawImage(a, ox, oy);
  const A = g.getImageData(0, 0, W, H), V = l.getImageData(0, 0, W, H).data, S = sc.getImageData(0, 0, W, H).data; for (let i = 0; i < A.data.length; i += 4) { A.data[i + 1] = V[i]; A.data[i + 2] = S[i]; A.data[i + 3] = 255; } g.putImageData(A, 0, 0);
  const t = new THREE.CanvasTexture(a); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export function makeTextures(renderer) {
  return { detail: bakeTexture(renderer, FRAG.detail, 1024), micro: bakeTexture(renderer, FRAG.micro, 1024, { seed: 2 }), wood: bakeTexture(renderer, FRAG.wood, 1024, { seed: 3 }), marble: bakeTexture(renderer, FRAG.marble, 1024, { seed: 5 }), damask: damask() };
}
