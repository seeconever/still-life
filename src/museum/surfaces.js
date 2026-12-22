// Physically lit surfaces of the hall. surface(mode) patches a standard material: the snippet of that mode sets
// alb, rough, metal, ao and bends N (world space) before three.js lights it. Vertex colour = baked (ao, wear, gilding).
import * as THREE from 'three';

export const shared = {                                  // uniforms every surface can read
  tDetail: { value: null }, tMicro: { value: null }, tWood: { value: null }, tMarble: { value: null }, tDamask: { value: null }, tRefl: { value: null },
  uT: { value: 0 }, uRects: { value: [] }, uFP: { value: [] }, uFQ: { value: [] }, uReflM: { value: new THREE.Matrix4() },
};
const PARS = /* glsl */`
varying vec3 vWP, vWN; varying vec4 vC; varying vec2 vUv0;
uniform sampler2D tDetail, tMicro; uniform float uT;
float sat(float x) { return clamp(x, 0., 1.); }
float h11(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); } float h21(vec2 p) { vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
vec3 triW(vec3 n) { vec3 w = pow(abs(n), vec3(5.)); return w / (w.x + w.y + w.z); }
vec4 tri(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy) * w.x + texture2D(t, p.xz + .37) * w.y + texture2D(t, p.xy + .71) * w.z; }
vec3 triN(vec3 N, vec3 p, vec3 w, float k) { vec2 a = texture2D(tMicro, p.zy).rg - .5, b = texture2D(tMicro, p.xz + .37).rg - .5, c = texture2D(tMicro, p.xy + .71).rg - .5; return normalize(N + k * (vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.x, c.y, 0.) * w.z)); }
#ifdef USE_FOOT
uniform vec4 uFP[NF], uFQ[NF];                          // (x, y, z, radius), (time, kind, rotation, seed): the paint events of src/mascot/acting.js
// wet terracotta paint. The age runs round the loop, so last night's prints are the dry ones at the first frame.
float footprints(vec3 p, inout vec3 alb, inout float rough, inout float metal, inout vec3 N) {
  float K = 0., wetK = 0.; vec3 G = vec3(0.); vec2 nz = texture2D(tDetail, p.xy * .8 + p.z).rg - .5; float n2 = texture2D(tDetail, p.xz * 2.3 + p.y * 1.7).r - .5;
  for (int i = 0; i < NF; i++) { vec3 q = p - uFP[i].xyz; float r = uFP[i].w; if (dot(q, q) > 1.2) continue; float kind = uFQ[i].y, age = fract((uT - uFQ[i].x) / 18.) * 18.; vec3 e = kind < .5 ? vec3(1.0, 2.6, .92) : kind < 1.5 ? vec3(1.9, 1.05, 1.5) : vec3(.9, .8, .9);
    float d = length(q / (r * e)) + nz.x * .55 + n2 * .7, m = 1. - smoothstep(.84, 1.02, d); float rim = smoothstep(.45, .9, d);
    if (kind < 1.5) { float L = .16 + .5 * h11(uFQ[i].w + 3.), x = q.x - r * (h11(uFQ[i].w) - .5) * 1.2, w = .030 + .016 * h11(uFQ[i].w + 1.); float run = smoothstep(.02, .5, age) , y = -q.y - r * .3; float dl = max(abs(x + nz.x * .05) / w, 0.); float st = (1. - smoothstep(.7, 1., dl)) * step(0., y) * (1. - smoothstep(L * run - .03, L * run, y)) * step(-.3, q.z); m = max(m, st); }
    m *= mix(1., .16, smoothstep(5., 13., age)); if (m > K) { K = m; wetK = 1. - smoothstep(2., 9., age); G = normalize(q + 1e-4) * rim; } }
  if (K < .01) return 0.; alb = mix(alb, vec3(.56, .150, .062) * (.80 + .5 * nz.y), K * .95); rough = mix(rough, mix(.60, .14, wetK), K); metal *= 1. - K; N = normalize(N + (G * .45 + vec3(nz, n2) * .5) * K * (.4 + .6 * wetK)); return K;
}
#endif
`;
const MODES = {
  // gilding over red bole over gesso over a base (ebony, limestone or gold all through)
  frame: /* glsl */`
    vec3 w = triW(vWN), p = vWP; vec4 d = tri(tDetail, p * .55, w), d2 = tri(tDetail, p * 2.3, w), m = tri(tMicro, p * .9, w); float gilt = smoothstep(.35, .65, vC.b), wear = vC.g; ao = mix(.12, 1., pow(vC.r, 1.15));
    #if BASE == 0
      vec3 bAlb = vec3(.30, .055, .035); float bR = .55; float bK = 0.;                      // bole
    #elif BASE == 1
      vec4 wd = texture2D(tWood, (w.z > .4 ? p.xy : p.zy) * vec2(.35)); vec3 bAlb = mix(vec3(.012, .008, .006), vec3(.050, .026, .015), wd.r) * (.8 + .6 * d.r); float bR = .20 + .25 * wd.g + .25 * smoothstep(.45, .7, d.r); float bK = 1.;
      bAlb = mix(bAlb, vec3(.16, .085, .045), smoothstep(.50, .85, wear * .8 + d2.r * .45) * .6);
    #elif BASE == 2
      vec4 mb = tri(tMarble, p * .45, w); vec3 bAlb = mix(vec3(.62, .52, .38), vec3(.36, .27, .18), mb.r) * (.75 + .4 * d2.r); bAlb = mix(bAlb, vec3(.20, .12, .08), mb.g * .4); float bR = .62 + .2 * d2.g; float bK = 1.;
    #else
      vec3 bAlb = mix(vec3(.018, .006, .006), vec3(.075, .010, .008), smoothstep(.35, .75, d.r)); bAlb = mix(bAlb, vec3(.30, .030, .014), smoothstep(.42, .8, wear * 1.1 + (d2.r - .5) * .7)); float bR = .10 + .16 * d2.g + .3 * d2.b; float bK = 1.;
    #endif
    float worn = wear * .85 + (d.r - .5) * 1.1 + (d2.r - .5) * .75 + d.a * .25; float bole = smoothstep(.36, .60, worn), gesso = smoothstep(.80, .87, worn + (d2.g - .5) * .5) * step(.02, wear);
    vec2 lf = abs(fract((abs(w.z) > .4 ? p.xy : p.zy) * 2.1 + d.r * .06) - .5); float lap = smoothstep(.485, .5, max(lf.x, lf.y));                        // edges of the leaves of gold
    vec3 gAlb = mix(vec3(1.0, .70, .27), vec3(.86, .50, .15), d.r * .8 + lap * .5); gAlb *= .80 + .35 * m.a; float gR = .26 + .22 * d2.g + .16 * d.r + d2.b * .2;
    alb = mix(gAlb, vec3(.33, .062, .036) * (.7 + .6 * d2.r), bole * .86); rough = mix(gR, .5, bole); metal = 1. - bole * .92; alb = mix(alb, vec3(.70, .62, .50), gesso); metal *= 1. - gesso; rough = mix(rough, .85, gesso);
    alb = mix(bAlb, alb, gilt); rough = mix(bR, rough, gilt); metal *= gilt;
    float grime = sat((1. - vC.r) * 1.25 - .18) * (.65 + .5 * d.r); alb = mix(alb, vec3(.052, .032, .018), grime * .80); rough = mix(rough, .82, grime); metal *= 1. - grime * .85;
    float dust = smoothstep(.35, .95, vWN.y) * smoothstep(.30, .62, d.r + d2.r * .3) * .55; alb = mix(alb, vec3(.24, .20, .16), dust); rough = mix(rough, .95, dust); metal *= 1. - dust;
    N = triN(N, p * 1.6, w, .16 + .12 * bole); N = triN(N, p * 5., w, .07); if (d.a > .3) { rough = mix(rough, .8, d.a * .5); alb *= 1. - .45 * d.a; }
    #ifdef USE_FOOT
      footprints(p, alb, rough, metal, N);
    #endif
  `,
  // crimson silk damask: satin ground, matt figure, sun-faded areas, ghosts of moved pictures, seams, stains
  damask: /* glsl */`
    vec2 p = vWP.xy, tuv = p / vec2(2.6, 3.9); vec4 dm = texture2D(tDamask, tuv); vec4 d = texture2D(tDetail, p * .11), d2 = texture2D(tDetail, p * .7 + .3), m = texture2D(tMicro, p * .05 + .2);
    vec2 e = vec2(1. / 512., 0.); vec2 g = vec2(dm.b - texture2D(tDamask, tuv + e).b, dm.b - texture2D(tDamask, tuv + e.yx).b); float fig = dm.r;
    float th = 46.; vec2 q = p * th; float fade = 1. - smoothstep(.25, .8, fwidth(q.x) + fwidth(q.y)); float warp = sin(q.x * 6.2832), weft = sin(q.y * 6.2832 + 3.14 * floor(q.x)); float thr = mix(warp * .7 + .3 * weft, weft * .8 + .2 * warp, fig) * fade; float slub = texture2D(tDetail, vec2(p.x * .35, p.y * 5.)).r * .5 + texture2D(tDetail, vec2(p.x * 5., p.y * .35)).r * .5;
    vec3 ground = vec3(.255, .010, .016), figure = vec3(.44, .030, .028); alb = mix(ground, figure, fig); alb = mix(alb, vec3(.60, .16, .055), dm.g * .55); alb *= .72 + .60 * slub; alb *= 1. + .16 * thr;
    float sun = smoothstep(.42, .72, m.a + .15 * d.r); alb = mix(alb, vec3(dot(alb, vec3(.5, .3, .2))) * vec3(2.1, .80, .62) + vec3(.035, .008, .006), sun * .50);
    float occ = 1., ghost = 0.; for (int i = 0; i < NR; i++) { vec4 r = uRects[i]; vec2 a = abs(p - r.xy + vec2(0., .10)) - r.zw; float s = length(max(a, 0.)) + min(max(a.x, a.y), 0.); occ *= 1. - .62 * exp(-max(s, 0.) * 2.6) * (s > -.3 ? 1. : 0.); vec2 b = abs(p - r.xy - vec2(.22, -.30) * (h11(float(i)) > .5 ? 1. : -1.)) - r.zw; float gs = max(b.x, b.y); ghost = max(ghost, (1. - smoothstep(-.02, .03, gs)) * step(.45, h11(float(i) + 9.))); }
    alb *= 1. + .20 * ghost; float seam = abs(fract(p.x / 5.2 + .23) - .5) * 5.2; float sm = exp(-seam * seam * 1800.); alb *= 1. - .55 * sm; g.x += sm * .25 * sign(fract(p.x / 5.2 + .23) - .5);
    alb *= 1. - .35 * smoothstep(.52, .75, d.r) ; alb = mix(alb, vec3(.12, .055, .035), smoothstep(.62, .80, d2.r) * smoothstep(.5, .7, d.r) * .55); alb *= 1. - .35 * smoothstep(-2.6, -3.75, p.y) * d2.r;
    N = normalize(N + vec3(g * 2.6, 0.) + vec3(thr * .10 * (1. - fig), thr * .10 * fig, 0.) + vec3((texture2D(tMicro, p * .22).rg - .5) * .35, 0.)); rough = mix(.40, .74, fig) + .10 * (slub - .5) + .15 * sun; ao = occ; alb *= mix(.55, 1., occ); metal = 0.; spec = mix(1.5, .5, fig);
    footprints(vWP, alb, rough, metal, N);
  `,
  // herringbone oak, worn varnish, gaps, scratches
  parquet: /* glsl */`
    vec2 p = vWP.xz; const float W = .44, NN = 5.; vec2 r = mat2(.70710678, -.70710678, .70710678, .70710678) * p / W, c = floor(r); float k = mod(c.x - c.y, 2. * NN); vec2 id, l; if (k < NN) { id = vec2(c.x - k, c.y); l = vec2(r.x - id.x, r.y - c.y); } else { float kk = 2. * NN - 1. - k; id = vec2(c.x + 91., c.y - kk); l = vec2(r.y - id.y, r.x - c.x); id.x += .5; }
    float h = h21(id), hb = h21(id + 17.); vec2 wuv = vec2(l.x * .11 + h * 7., l.y * .115 + hb); vec2 dx = dFdx(r) * .11, dy = dFdy(r) * .11; vec4 wd = textureGrad(tWood, wuv, dx, dy), wf = textureGrad(tWood, wuv * 2.7 + .3, dx * 2.7, dy * 2.7);
    vec4 d = texture2D(tDetail, p * .085), d2 = texture2D(tDetail, p * .42), d3 = texture2D(tDetail, p * 1.4); float edge = min(min(l.y, 1. - l.y), min(l.x, NN - l.x)) * W; float px = fwidth(p.x) + fwidth(p.y); float gap = 1. - smoothstep(.003, .010 + px * .4, edge), bev = 1. - smoothstep(0., .028, edge);
    alb = mix(vec3(.075, .027, .010), vec3(.30, .135, .048), sat(wd.r * 1.05 + (wf.r - .5) * .35)); alb *= .62 + .78 * h; alb = mix(alb, alb * vec3(1.25, .82, .60), hb * .6); alb *= 1. - .55 * wd.g; alb += vec3(.05, .026, .010) * wd.a * .7;
    float worn = smoothstep(.44, .68, d.r + (d2.r - .5) * .55); alb = mix(alb, dot(alb, vec3(.4, .4, .2)) * vec3(1.25, 1.02, .78) + .012, worn * .55); float scr = max(d2.b, d3.b * .7); alb = mix(alb, alb * 1.5 + .015, scr * .35); alb = mix(alb, vec3(.010, .006, .004), max(gap, d2.a * worn * .35)); alb *= 1. - .35 * bev;
    rough = .20 + .30 * worn + .12 * wd.g + .14 * d3.g + scr * .16 + gap * .5; rough = mix(rough, .75, smoothstep(.55, .8, d3.r) * .18); vec2 tl = (vec2(h, hb) - .5) * .030; vec2 mc = texture2D(tMicro, p * .30).rg - .5; float cup = (l.y - .5) * .05; vec2 ac = k < NN ? vec2(-.7071, .7071) : vec2(.7071, .7071); N = normalize(N + vec3(tl.x, 0., tl.y) + vec3(mc.x, 0., mc.y) * .10 + vec3(ac.x, 0., ac.y) * (cup + (l.y > .5 ? 1. : -1.) * bev * .22 * step(min(l.y, 1. - l.y) * W, .045)));
    ao = 1. - .6 * exp(-max(vWP.z - .25, 0.) * 1.5); ao *= 1. - gap * .7; metal = 0.; gRefl = 1. - .55 * worn; gRefl *= 1. - gap; spec = .8; gRefl *= 1. - .7 * footprints(vWP, alb, rough, metal, N);
  `,
  wood: /* glsl */`
    vec3 w = triW(vWN), p = vWP; vec4 wd = w.y > .5 ? texture2D(tWood, p.xz * vec2(.22, .3)) : texture2D(tWood, vec2(p.y * .20 + floor(p.x / 2.4) * .37, p.x * .22)), wh = texture2D(tWood, p.xy * vec2(.20, .24) + .3); vec4 d = tri(tDetail, p * .4, w), d2 = tri(tDetail, p * 1.9, w); vec4 W4 = mix(wd, wh, step(-4.02, p.y) + step(p.y, -4.98) > .5 ? 1. : 0.); float gilt = smoothstep(.35, .65, vC.b);
    alb = mix(vec3(.022, .008, .004), vec3(.135, .050, .019), W4.r) * (.75 + .6 * d.r); alb *= 1. - .5 * W4.g; alb = mix(alb, vec3(.24, .115, .050), smoothstep(.45, .8, vC.g + (d2.r - .5) * .6) * .5); rough = .30 + .22 * W4.g + .22 * d2.g + .1 * d.r; metal = 0.; vec3 gA = vec3(.95, .62, .23) * (.7 + .5 * d.r); float bole = smoothstep(.40, .62, vC.g * .8 + (d2.r - .5) * 1.2); alb = mix(alb, mix(gA, vec3(.30, .06, .035), bole), gilt); metal = gilt * (1. - bole); rough = mix(rough, .38, gilt);
    ao = mix(.15, 1., vC.r); float gr = sat((1. - vC.r) * 1.1 - .2); alb = mix(alb, vec3(.030, .020, .013), gr * .8); metal *= 1. - gr; float dust = smoothstep(.6, 1., vWN.y) * .5 * smoothstep(.3, .6, d2.r); alb = mix(alb, vec3(.20, .16, .13), dust); rough = mix(rough, .9, dust); N = triN(N, p * 1.2, w, .10); if (d2.b > .3) rough += .2;
  `,
  // painted plaster and gilding of the cornice
  plaster: /* glsl */`
    vec3 w = triW(vWN), p = vWP; vec4 d = tri(tDetail, p * .3, w), d2 = tri(tDetail, p * 1.4, w); float gilt = smoothstep(.35, .65, vC.b); alb = vec3(.46, .36, .25) * (.65 + .55 * d.r); alb = mix(alb, vec3(.10, .07, .05), d.a * .55); rough = .78; metal = 0.; float bole = smoothstep(.42, .66, vC.g * .7 + (d2.r - .5) * 1.3 + (d.r - .5)); alb = mix(alb, mix(vec3(1., .68, .26) * (.75 + .4 * d.r), vec3(.32, .07, .04), bole), gilt); metal = gilt * (1. - bole); rough = mix(rough, .34 + .2 * d2.g, gilt);
    ao = mix(.08, 1., vC.r); float gr = sat((1. - vC.r) * 1.2 - .12); alb = mix(alb, vec3(.045, .030, .020), gr * .85); metal *= 1. - gr; N = triN(N, p * 1.5, w, .18);
  `,
  marble: /* glsl */`
    vec3 w = triW(vWN), p = vWP; vec4 mb = tri(tMarble, p * .16 + vUv0.x * 0., w), d = tri(tDetail, p * .5, w); alb = mix(vec3(.018, .020, .020), vec3(.085, .088, .078), mb.r * mb.r * 1.6); alb = mix(alb, vec3(.50, .44, .34), mb.g * .62); alb = mix(alb, vec3(.26, .17, .085), mb.b * .35); rough = .12 + .16 * d.g + .25 * smoothstep(.5, .75, d.r) + d.b * .2; metal = 0.; ao = vC.r; alb = mix(alb, vec3(.09, .075, .06), (1. - vC.r) * .6); N = triN(N, p * .8, w, .05);
  `,
  // white statuary marble, handled and dusty
  statue: /* glsl */`
    vec3 w = triW(vWN), p = vWP; vec4 mb = tri(tMarble, p * .22, w), d = tri(tDetail, p * .8, w), d2 = tri(tDetail, p * 3., w); alb = vec3(.70, .65, .57) * (.82 + .22 * mb.r); alb = mix(alb, vec3(.30, .29, .29), mb.g * .35 + mb.b * .15); float g = sat((1. - vC.r) * 1.3 - .15); alb = mix(alb, vec3(.17, .125, .085), g * .75); alb = mix(alb, vec3(.80, .75, .67), vC.g * .4); rough = .34 + .22 * d.g + .25 * g; metal = 0.; ao = mix(.2, 1., vC.r); N = triN(N, p * 1.3, w, .07); if (d2.b > .4) rough += .15;
  `,
  // blue and white porcelain, crackled glaze, a gilt rim. vUv0 = round the vase, up the vase
  porcelain: /* glsl */`
    vec2 u = vUv0 * vec2(6., 1.); vec4 d = texture2D(tDetail, vUv0 * vec2(3., 2.)); float band = smoothstep(.012, .004, abs(u.y - .12)) + smoothstep(.012, .004, abs(u.y - .80)) + smoothstep(.02, .01, abs(u.y - .90)); vec2 q = vec2(fract(u.x) - .5, (u.y - .46) * 3.2); float r = length(q), a = atan(q.y, q.x); float fl = smoothstep(.02, -.02, r - .26 - .07 * cos(a * 8.)) * (.55 + .45 * smoothstep(.02, .06, abs(fract(a * 8. / 6.2832 + .5) - .5) * r)); fl = max(fl, smoothstep(.012, .0, abs(r - .36 - .03 * sin(a * 16.)))); vec2 v = vec2(fract(u.x + .5) - .5, (u.y - .46) * 3.2); float vine = smoothstep(.03, .01, abs(v.x - .16 * sin(v.y * 5.))) + smoothstep(.015, -.01, abs(length(vec2(fract(v.y * 3.) - .5, (abs(v.x) - .15) * 3.)) - .0) - .26); float ink = sat(max(band, max(fl, vine * step(.36, r)))) * step(u.y, .97); alb = mix(vec3(.78, .80, .80), vec3(.035, .075, .36) * (.7 + .8 * d.r), ink * (.80 + .3 * d.g)); alb *= 1. - .25 * d.a; rough = .09 + .05 * d.g; metal = 0.; float gd = step(.955, u.y); alb = mix(alb, vec3(1., .68, .26), gd); metal = gd; rough = mix(rough, .25, gd); spec = 1.4;
  `,
  // cut glass drops: dark body, sharp facets that catch the lamps
  crystal: 'vec3 o = normalize(vWN); alb = vec3(.55, .60, .66); rough = .05; metal = .92; N = normalize(floor(N * 3.2 + .5) / 3.2 + N * .35); ao = 1.; emi = vec3(1., .66, .34) * (.10 + .5 * pow(sat(dot(N, normalize(vec3(.3, .8, .5)))), 6.));',
  // white enamel on iron, chipped at the rim
  enamel: /* glsl */`
    float t = texture2D(tText, vUv0).r; vec4 d = texture2D(tDetail, vUv0 * vec2(1.3, .55) + .2), d2 = texture2D(tDetail, vUv0 * vec2(5., 2.)); vec2 b = min(vUv0, 1. - vUv0) * uSize; float e = min(b.x, b.y), chip = smoothstep(.0, .03, .055 * d2.r + .02 * step(.6, d.r) - e) + smoothstep(.70, .72, d2.r + d.r * .25 - .10) * (1. - smoothstep(.10, .16, e)); chip = sat(chip); alb = mix(vec3(.86, .82, .72) * (.9 + .15 * d.r), vec3(.012, .020, .075), t); alb = mix(alb, vec3(.045, .018, .010), chip); alb = mix(alb, vec3(.30, .11, .04), smoothstep(.05, .5, chip) * (1. - smoothstep(.5, 1., chip))); rough = mix(.13, .8, chip) + .06 * d.g; metal = 0.; emi = alb * .16; N = normalize(N + vec3((d2.rg - .5) * .03, 0.)); 
  `,
  // painted cove: a night sky with gilt stars and soft clouds; coffers below it are plaster
  fresco: /* glsl */`
    vec2 q = vec2(vWP.x * .16, vUv0.y * .5); vec4 d = texture2D(tDetail, q * vec2(.6, 1.)), d2 = texture2D(tDetail, q * 2.7), m = texture2D(tMicro, q * .5); float cl = smoothstep(.42, .72, d.r + .35 * m.a - .12); alb = mix(vec3(.030, .055, .16), vec3(.10, .15, .30), vUv0.y); alb = mix(alb, vec3(.62, .42, .30) * (.6 + .7 * d2.r), cl * .8); vec2 s = vWP.xz * vec2(1.1, 1.) + vWP.y; vec2 c = floor(s * 1.6), f = fract(s * 1.6) - .5 - (vec2(h21(c), h21(c + 9.)) - .5) * .5; float an = atan(f.y, f.x), st = smoothstep(.02, .0, length(f) - .085 - .05 * cos(an * 5.)) * step(.35, h21(c + 3.)); alb = mix(alb, vec3(1., .70, .28), st); metal = st; rough = mix(.8, .3, st); alb = mix(alb, vec3(.12, .10, .08), d2.a * .7); ao = 1.;
  `,
  // linen rag with dried paint
  cloth: /* glsl */`
    vec3 w = triW(vWN); vec4 d = tri(tDetail, vWP * .9, w), d2 = tri(tDetail, vWP * 2.6 + .3, w); float th = sin(vUv0.x * 520.) * sin(vUv0.y * 520.); alb = vec3(.62, .55, .43) * (.8 + .3 * d.r); alb = mix(alb, vec3(.50, .12, .05), smoothstep(.60, .66, d2.r)); alb = mix(alb, vec3(.05, .12, .34), smoothstep(.62, .68, d.r + d2.g * .15)); alb = mix(alb, vec3(.72, .48, .10), smoothstep(.70, .74, d2.r + .2 * d.a)); rough = .92; metal = 0.; N = triN(N, vWP * 3., w, .3); alb *= .94 + .06 * th; ao = mix(.4, 1., vC.r);
  `,
  velvet: /* glsl */`
    vec3 w = triW(vWN), p = vWP; vec4 d = tri(tDetail, p * .8, w), d2 = tri(tDetail, p * 6., w); vec3 V = normalize(cameraPosition - vWP); vec3 bent = triN(N, p * 2.2, w, .55); float rim = pow(1. - sat(dot(bent, V)), 1.6); float gilt = smoothstep(.35, .65, vC.b); alb = uTint * (.35 + 1.1 * rim + .35 * (d.r - .3)) * (.75 + .5 * d2.g); alb = mix(alb, alb * 1.6 + .012, smoothstep(.55, .75, d.r) * .5); rough = .92; metal = 0.; N = bent; ao = mix(.12, 1., vC.r); spec = .25;
    if (gilt > .01) { float bole = smoothstep(.42, .66, vC.g + (tri(tDetail, p * 1.7, w).r - .5) * 1.3); alb = mix(alb, mix(vec3(.95, .62, .22), vec3(.28, .055, .03), bole), gilt); metal = gilt * (1. - bole); rough = mix(rough, .36, gilt); spec = 1.; N = normalize(mix(N, triN(normalize(vWN), p * 1.4, w, .15), gilt)); }
  `,
  brass: /* glsl */`
    vec3 w = triW(vWN), p = vWP; vec4 d = tri(tDetail, p * .9, w), d2 = tri(tDetail, p * 3.7, w); float tarn = smoothstep(.40, .70, d.r + (d2.r - .5) * .4) ; alb = mix(vec3(.93, .60, .24), vec3(.30, .17, .075), tarn * .75 + (1. - vC.r) * .6); rough = .16 + .24 * tarn + .12 * d2.g + .25 * d2.b; metal = 1. - tarn * .25; ao = mix(.25, 1., vC.r); N = triN(N, p * 1.6, w, .05); alb *= 1. - .4 * d2.a * tarn;
  `,
  // chased silver: bright on the edges, black sulphide in the engraving, small dents
  silver: /* glsl */`
    vec3 o = vOP, w = triW(vON); vec4 d = tri(tDetail, o * .5, w), d2 = tri(tDetail, o * 2.2, w); float t = sat(vC.r * 1.15 + smoothstep(.52, .74, d.r) * .30); alb = mix(vec3(.76, .80, .84), vec3(.085, .062, .050), t); rough = .045 + .06 * d2.g + .13 * smoothstep(.48, .72, d.r) + .28 * t + d2.b * .10; metal = 1.; ao = 1. - .7 * vC.r; vec3 on = triN(normalize(vON), o * .7, w, .045); N = normalize(N + (mat3(uObj) * (on - normalize(vON)))); 
  `,
  // engraved brass plaque
  plaque: /* glsl */`
    vec2 e = vec2(1. / 1024., 0.); float t = texture2D(tText, vUv0).r, gx = t - texture2D(tText, vUv0 + e).r, gy = t - texture2D(tText, vUv0 + e.yx * 5.).r; vec4 d = texture2D(tDetail, vUv0 * vec2(1.1, .22) + uSeed), d2 = texture2D(tDetail, vUv0 * vec2(3., .6) + uSeed); float br = texture2D(tDetail, vec2(vUv0.x * .4, vUv0.y * 9.)).g; alb = mix(vec3(1.0, .72, .34), vec3(.62, .38, .17), smoothstep(.45, .75, d.r)); alb = mix(alb, vec3(.010, .006, .004), t); rough = .24 + .14 * br + .2 * d2.b + .3 * t; metal = (1. - t) * .45; N = normalize(N + vec3(gx, gy, 0.) * .7 + vec3((texture2D(tMicro, vUv0 * vec2(2., .4)).rg - .5) * .14, 0.)); vec2 b = min(vUv0, 1. - vUv0) * uSize; float ed = 1. - smoothstep(0., .02, min(b.x, b.y)); alb *= 1. - ed * .4;
  `,
  // the little pictures of the salon hang
  salon: /* glsl */`
    vec2 cu = vUv0; vec4 c = texture2D(tAtlas, cu); vec2 e = vec2(1. / 2048., 0.); float hx = texture2D(tAtlas, cu + e).a, hy = texture2D(tAtlas, cu + e.yx).a; vec4 d = texture2D(tDetail, vWP.xy * .45), d2 = texture2D(tDetail, vWP.xy * 1.3); alb = pow(c.rgb, vec3(2.2)) * vec3(1.02, .93, .74) * 1.15; alb *= 1. - .55 * d2.a * .8; alb *= .78 + .4 * d.r; float th = sin(vWP.x * 300.) * sin(vWP.y * 300.) * (1. - smoothstep(.002, .008, fwidth(vWP.x))); N = normalize(N + vec3((c.a - hx) * 2.4, (c.a - hy) * 2.4, 0.) + th * .05 + vec3((texture2D(tMicro, vWP.xy * .4).rg - .5) * .10, 0.)); rough = .30 + .22 * d.g + .25 * smoothstep(.4, .7, d.r); metal = 0.; vec2 b = min(vUv1, 1. - vUv1); ao = smoothstep(-.02, .10, min(b.x, b.y)); alb *= .45 + .55 * ao;
  `,
  bulb: 'alb = vec3(0.); rough = 1.; metal = 0.; emi = uGlow;',
};

export function surface(mode, { base = 0, foot = false, physical = null, uniforms = {}, side = THREE.FrontSide, code = null, pars = '', env = 1, clip = null, color = true } = {}) {
  const M = physical ? new THREE.MeshPhysicalMaterial(physical) : new THREE.MeshStandardMaterial(); M.side = side; M.envMapIntensity = env; if (clip) { M.clippingPlanes = clip; M.clipShadows = true; }
  const U = { tDetail: shared.tDetail, tMicro: shared.tMicro, uT: shared.uT }; const src = code || MODES[mode]; let P = pars; const useFoot = foot || mode === 'damask' || mode === 'parquet';
  const need = { tWood: 'sampler2D', tMarble: 'sampler2D', tDamask: 'sampler2D' }; for (const k in need) if (src.includes(k)) { U[k] = shared[k]; P += `uniform ${need[k]} ${k};\n`; }
  if (useFoot) { U.uFP = shared.uFP; U.uFQ = shared.uFQ; } if (src.includes('uRects')) { U.uRects = shared.uRects; P += 'uniform vec4 uRects[NR];\n'; }
  const TYPE = { tText: 'sampler2D', tAtlas: 'sampler2D', uSeed: 'float', uSize: 'vec2', uTint: 'vec3', uGlow: 'vec3', uObj: 'mat4' }; for (const k in uniforms) { U[k] = uniforms[k]; if (TYPE[k]) P += `uniform ${TYPE[k]} ${k};\n`; }
  const obj = mode === 'silver', uv1 = mode === 'salon'; if (obj) P += 'varying vec3 vOP, vON;\n'; if (uv1) P += 'varying vec2 vUv1;\n'; const refl = mode === 'parquet'; if (refl) { U.tRefl = shared.tRefl; U.uReflM = shared.uReflM; P += 'uniform sampler2D tRefl; uniform mat4 uReflM;\n'; }
  M.defines = { ...(M.defines || {}), BASE: base, ...(useFoot ? { USE_FOOT: 1, NF: shared.uFP.value.length } : {}), ...(src.includes('uRects') ? { NR: shared.uRects.value.length } : {}) };
  M.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP, vWN; varying vec4 vC; varying vec2 vUv0; ${obj ? 'varying vec3 vOP, vON;' : ''} ${uv1 ? 'attribute vec2 aV; varying vec2 vUv1;' : ''}\n${color ? 'attribute vec4 aC;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 wp4 = vec4(transformed, 1.); vec3 wn3 = objectNormal;\n#ifdef USE_INSTANCING\nwp4 = instanceMatrix * wp4; wn3 = mat3(instanceMatrix) * wn3;\n#endif\nvWP = (modelMatrix * wp4).xyz; vWN = normalize(mat3(modelMatrix) * wn3); } vC = ${color ? 'aC' : 'vec4(1., .2, 0., 1.)'}; vUv0 = uv; ${obj ? 'vOP = position; vON = normal;' : ''} ${uv1 ? 'vUv1 = aV;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + P)
      .replace('#include <normal_fragment_maps>', `vec3 alb = vec3(.5), emi = vec3(0.); float rough = .5, metal = 0., ao = 1., spec = 1., gRefl = 0.; vec3 N = inverseTransformDirection(normal, viewMatrix); vec3 NG = N;\n{ ${src} }\nnormal = normalize((viewMatrix * vec4(N, 0.)).xyz); diffuseColor.rgb = alb; roughnessFactor = clamp(rough, .035, 1.); metalnessFactor = clamp(metal, 0., 1.);`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= spec;')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ${refl ? '0.' : '1.'}; float aoD = mix(1., ao, .45); reflectedLight.directDiffuse *= aoD; reflectedLight.directSpecular *= aoD * aoD; totalEmissiveRadiance += emi;`)
      .replace('#include <opaque_fragment>', refl ? /* glsl */`{ vec4 rp = uReflM * vec4(vWP, 1.); vec2 ru = rp.xy / rp.w + vec2(N.x, N.z) * .045 * vec2(1., 1.6); float fr = .045 + .80 * pow(1. - sat(dot(normalize(cameraPosition - vWP), N)), 4.2); float lod = 1.0 + 5.5 * roughnessFactor; vec3 rc = vec3(0.); for (int i = 0; i < 7; i++) { float fi = (float(i) - 3.) / 3.; rc += textureLod(tRefl, ru + vec2(sin(float(i) * 2.4) * .006, fi * .055 * roughnessFactor * 2.), lod).rgb; } outgoingLight += rc / 7. * fr * gRefl; }\n#include <opaque_fragment>` : '#include <opaque_fragment>');
  };
  M.customProgramCacheKey = () => mode + base + useFoot + color + (code ? code.length : 0) + pars.length; return M;
}
