// A woodblock press. Pictures are drawn as ink coverage on "blocks" (canvas channels), then printed: every block has its own wood grain,
// its own slight misregistration, uneven hand-rubbed density and a pressed-in edge, on fibrous washi paper.
// Blocks: canvas A = key (carved line, dark indigo) / deep (Prussian blue) / light (aqua); canvas B = vermilion / ochre / pine grey-green;
// canvas C = the last blocks, printed over Clawd: R key, G light, B paper-white cover.
import * as THREE from 'three';
import { rng } from '../timeline.js';

const c255 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 255);
const rgb = (a, b, c) => `rgb(${c255(a)},${c255(b)},${c255(c)})`;
/** ink vector: k key, d deep blue, l light blue, v vermilion, o ochre, g pine green (coverage 0..1) */
export const ink = (o = {}) => [rgb(o.k || 0, o.d || 0, o.l || 0), rgb(o.v || 0, o.o || 0, o.g || 0)];
export const over = (o = {}) => [rgb(o.k || 0, o.l || 0, o.a ?? 1)];
export const PAPER = ink(), KEY = ink({ k: 1, d: 0.35 });

/** Draws the same path on every canvas of a block set, in wall units (y up, origin in the centre). */
export class Pen {
  constructor(w, h, W, H, n, bg) {
    this.w = w; this.h = h; this.bg = bg;
    this.cv = Array.from({ length: n }, () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; });
    this.cx = this.cv.map(c => { const x = c.getContext('2d', { alpha: false }); x.lineJoin = 'bevel'; x.lineCap = 'butt'; return x; });
    this.s = W / w; this.reset();
  }
  reset() { this.cx.forEach((x, i) => { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = this.bg[i]; x.fillRect(0, 0, x.canvas.width, x.canvas.height); x.setTransform(this.s, 0, 0, -this.s, x.canvas.width / 2, x.canvas.height / 2); }); }
  copy(o) { this.cx.forEach((x, i) => { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.drawImage(o.cv[i], 0, 0); x.restore(); }); }
  grad(x0, y0, x1, y1, stops) { return this.cx.map((x, i) => { const g = x.createLinearGradient(x0, y0, x1, y1); for (const [k, v] of stops) g.addColorStop(k, v[i]); return g; }); }
  radial(x0, y0, r0, r1, stops) { return this.cx.map((x, i) => { const g = x.createRadialGradient(x0, y0, r0, x0, y0, r1); for (const [k, v] of stops) g.addColorStop(k, v[i]); return g; }); }
  // p may be a list of paths: small paths are rasterised much faster than one huge one
  fill(p, c, a = 1) { this.cx.forEach((x, i) => { x.globalAlpha = a; x.fillStyle = c[i]; if (Array.isArray(p)) for (const q of p) x.fill(q); else x.fill(p); }); }
  stroke(p, c, w, a = 1) { this.cx.forEach((x, i) => { x.globalAlpha = a; x.strokeStyle = c[i]; x.lineWidth = w; if (Array.isArray(p)) for (const q of p) x.stroke(q); else x.stroke(p); }); }
  clip(p, fn) { this.cx.forEach(x => { x.save(); x.clip(p); }); fn(); this.cx.forEach(x => x.restore()); }
}

// ---- paths -------------------------------------------------------------------------------------------------------------------------
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export function crv(P, u) { // Catmull-Rom through points, u 0..1
  const n = P.length - 1, x = Math.min(Math.max(u, 0), 1) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i, q = (k) => P[Math.min(n, Math.max(0, k))];
  const a = i > 0 ? P[i - 1] : [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], d = i < n - 1 ? P[i + 2] : [2 * P[n][0] - P[n - 1][0], 2 * P[n][1] - P[n - 1][1]];
  return [cr(a[0], q(i)[0], q(i + 1)[0], d[0], t), cr(a[1], q(i)[1], q(i + 1)[1], d[1], t)];
}
/** A sheet of water: guide curves (v) each running along the flow (u). at(u, v) -> [x, y] */
export class Loft {
  constructor(guides, move) { this.g = guides; this.move = move; }
  at(u, v) { const p = crv(this.g.map(g => crv(g, u)), v); return this.move ? this.move(p, u, v) : p; }
  line(v, u0, u1, n) { const r = []; for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; r.push(this.at(u, typeof v === 'function' ? v(u) : v)); } return r; }
  dir(u, v) { const a = this.at(u - 0.006, v), b = this.at(u + 0.006, v); return Math.atan2(b[1] - a[1], b[0] - a[0]); }
}
export const sample = (P, n) => Array.from({ length: n + 1 }, (_, i) => crv(P, i / n));
export function poly(pts, close = true, path = new Path2D()) { pts.forEach((p, i) => i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); if (close) path.closePath(); return path; }
/** A carved line: polygon with a width that swells and tapers. w(k) k 0..1 = full width */
export function ribbon(pts, w, path = new Path2D()) {
  const L = [], R = [], n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, hw = w(i / n) / 2;
    L.push([pts[i][0] - dy / l * hw, pts[i][1] + dx / l * hw]); R.push([pts[i][0] + dy / l * hw, pts[i][1] - dx / l * hw]);
  }
  return poly(L.concat(R.reverse()), true, path);
}
/** closed blob with a bumpy cloud edge */
export function puff(x, y, r, n, seed, path = new Path2D(), sq = 1) {
  const R = rng(seed), a0 = R() * 6.3; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2, rr = r * (0.42 + 0.2 * R()), d = r * (0.62 + 0.12 * R()); const cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d * sq; path.moveTo(cx + rr, cy); path.arc(cx, cy, rr, 0, 6.2832); }
  path.moveTo(x + r * 0.7, y); path.arc(x, y, r * 0.7, 0, 6.2832); return path;
}
/** A foam claw: a hooked, tapering finger with small talons. curl in radians over the length. */
export function claw(x, y, ang, len, curl, w, seed, path = new Path2D(), talons = 3) {
  const R = rng(seed), n = talons ? 9 : 5, pts = []; let a = ang, px = x, py = y; const A = [];
  for (let i = 0; i <= n; i++) { pts.push([px, py]); A.push(a); a += curl / n * (0.35 + 1.5 * i / n); px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; }
  ribbon(pts, k => w * (1 - 0.93 * Math.pow(k, 1.1)) * (0.9 + 0.1 * Math.sin(k * 9 + seed)), path);
  path.moveTo(x + w * 0.5, y); path.arc(x, y, w * 0.5, 0, 6.2832);
  for (let j = 0; j < talons; j++) { const i = 3 + Math.floor(j * 5 / talons + R()), s = (j % 2 ? 1 : -1), l = len * (0.24 + 0.16 * R()); claw(pts[i][0], pts[i][1], A[i] + s * (0.7 + 0.4 * R()), l, curl * (s === Math.sign(curl) ? 0.9 : 0.55), w * 0.42 * (1 - i / n * 0.45), seed * 7 + j, path, 0); }
  return path;
}

// ---- the press ---------------------------------------------------------------------------------------------------------------------
const NOISE = /* glsl */`
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return s; }`;
const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = (fs, u) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); s.u = u; return s; };
const CAM = new THREE.Camera(), EMPTY = new THREE.Scene();
export { NOISE, quad, CAM };

const WOOD_FS = /* glsl */`precision highp float; in vec2 vUv; out vec4 o; ${NOISE}
float plank(vec2 p, float seed){ // p in units; long grain with a few knots, value = how much ink the ridge carries
  p+=seed*17.3; float bend=0.; float kn=0.;
  for(int i=0;i<7;i++){ vec2 c=vec2(h1(vec2(float(i),seed))*8.,h1(vec2(seed,float(i)+4.))*5.)+seed*17.3; vec2 d=(p-c)*vec2(.55,1.); float r=length(d); float k=exp(-r*r*9.); bend+=k*.55*sign(d.y+.001)*(1.-exp(-abs(d.y)*6.)); kn+=k; }
  float y=p.y*1.0+bend*.5+(fbm(vec2(p.x*.35,p.y*.8))-.5)*.5;
  float ring=y*13.+fbm(vec2(p.x*.5,y*3.))*2.2; float f=fract(ring); float line=smoothstep(.0,.62,f)*smoothstep(1.,.86,f);
  float fine=vn(vec2(p.x*3.,y*62.))*.6+vn(vec2(p.x*9.,y*125.))*.4;
  return clamp(line*.42+fine*.72-.02,0.,1.); }
void main(){ vec2 p=vUv*vec2(6.4,3.2); 
  float a=plank(p,1.), b=plank(p*vec2(1.,1.15)+vec2(2.,9.),3.);
  // baren: overlapping rubbed arcs
  float s=0.; for(int i=0;i<46;i++){ float fi=float(i); vec2 c=vec2(h1(vec2(fi,3.))*6.8-.2,h1(vec2(fi,8.))*3.6-.2); vec2 d=p-c; float r=length(d), R=.42+.25*h1(vec2(fi,1.)); float m=smoothstep(R,R*.86,r)*smoothstep(R*.3,R*.7,r); s+=m*(.5+.5*sin(r*150.+vn(d*9.)*3.))*(h1(vec2(fi,5.))-.35); }
  o=vec4(a,b,clamp(.5+s*.5,0.,1.),fbm(p*1.7+20.)); }`;
const PAPER_FS = /* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D fib; uniform vec2 size; ${NOISE}
void main(){ vec2 p=vUv*size; vec4 f=texture(fib,vUv); float hgt=.46+(fbm(p*34.)-.5)*.42+(vn(p*150.)-.5)*.13+f.r*.26-f.g*.08;
  hgt+=.012*sin(p.x*61.+vn(p*3.)*2.); // the ghost of the bamboo mould
  float fox=0.; for(int i=0;i<26;i++){ float fi=float(i); vec2 c=vec2(h1(vec2(fi,2.)),h1(vec2(fi,7.)))*size; float R=.03+.13*pow(h1(vec2(fi,9.)),3.); float d=length(p-c)+ (fbm(p*14.)-.5)*R*1.5; fox+=smoothstep(R,R*.15,d)*(.25+.6*h1(vec2(fi,4.))); }
  float edge=min(min(p.x,size.x-p.x),min(p.y,size.y-p.y)); float age=exp(-edge*2.6)*.8+pow(fbm(p*.9+7.),2.)*.8;
  o=vec4(clamp(.5+f.r*.42-f.g*.62+(fbm(p*22.)-.5)*.35,0.,1.),clamp(hgt,0.,1.),clamp(fox,0.,1.),clamp(age,0.,1.)); }`;

const INK_FS = /* glsl */`precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D A,B,C,wood,paper,fold,cl; uniform vec2 size,px; uniform float hasC; uniform vec3 inks[6]; uniform vec4 crop; ${NOISE}
vec2 off(vec2 d){ return d/size; }
float dens(float cov,float grain,float bar,float mott,float hgt,float amt){ // hand printing is never even
  float d=mix(1.,.45+.72*grain,amt)*(.86+.3*bar)*(.84+.32*mott); float ses=smoothstep(.30,.10,hgt+.16*cov-.10); return clamp(cov*d,0.,1.12)*(1.-.72*ses); }
void main(){ vec2 p=vUv*size, q=p/vec2(6.4,3.2);
  vec4 pa=texture(paper,vUv), w1=texture(wood,q), w2=texture(wood,vec2(1.-q.x,q.y)*.93+vec2(.31,.17)), w3=texture(wood,q.xy*vec2(.8,.86)+vec2(.53,.41)); vec4 cr=texture(fold,vUv);
  float bar=w1.b, mo=w2.a, hg=pa.g;
  vec2 wob=(vec2(vn(p*.7),vn(p*.7+9.))-.5)*.006;
  float k=texture(A,vUv).r, d=texture(A,vUv+off(vec2(.010,-.007)+wob)).g, l=texture(A,vUv+off(vec2(-.012,-.010)-wob)).b;
  float v=texture(B,vUv+off(vec2(-.011,.013)+wob)).r, oc=texture(B,vUv+off(vec2(.013,.010)-wob)).g, g=texture(B,vUv+off(vec2(.007,-.014))).b;
  // block edges squeeze a thin darker rim of ink
  vec2 e=px*3.2; vec2 bl=vec2(0.); bl+=texture(A,vUv+vec2(e.x,0.)).gb+texture(A,vUv-vec2(e.x,0.)).gb+texture(A,vUv+vec2(0.,e.y)).gb+texture(A,vUv-vec2(0.,e.y)).gb; bl*=.25;
  float vb=.5*(texture(B,vUv+e).r+texture(B,vUv-e).r);
  // the dark block carries only hair-fine grain (it melts away in the mips at a distance) and slow broad streaks: nothing that can weave with the bands
  float fg=vn(vec2(p.x*5.,p.y*128.))*.65+vn(vec2(p.x*13.+4.,p.y*74.))*.35, slow=vn(vec2(p.x*.6,p.y*2.6)+7.); float gd=clamp(.62+(fg-.5)*1.15+(slow-.5)*.5,0.,1.);
  float K=dens(k,w1.r,1.,mo,hg,.16), D=dens(d,gd,.46+.08*bar,mo,hg,.40)+.26*d*clamp(d-bl.x,0.,1.), L=dens(l,mix(w2.g,gd,smoothstep(.15,.6,d)),mix(1.-bar,.5,smoothstep(.15,.6,d)),mo,hg,.55)+.3*l*clamp(l-bl.y,0.,1.);
  float V=dens(v,w3.g,bar,w1.a,hg,.5)+.3*v*clamp(v-vb,0.,1.), O=dens(oc,w2.r,bar,mo,hg,.5), G=dens(g,w3.r,1.-bar,mo,hg,.55);
  // the paper itself
  vec3 pap=mix(vec3(.80,.665,.45),vec3(.875,.775,.575),pa.r); pap*=mix(vec3(1.),vec3(.80,.66,.47),clamp(pa.a*.55,0.,1.)); 
  vec3 c=pap;
  // Clawd is printed between the picture and the last foam blocks
  vec4 m=texture(cl,vUv+off(vec2(.004,-.003))); float ma=0.; vec2 e2=px*2.4;
  float cut=0.; for(int i=0;i<8;i++){ float an=float(i)*.7854; vec4 q=texture(cl,vUv+vec2(cos(an),sin(an))*e2); ma=max(ma,q.a); cut=max(cut,-q.b); } cut=smoothstep(.001,.006,max(cut,-m.b));
  float keep=1.-m.a; K*=mix(1.,0.,m.a); 
  float w0=smoothstep(.02,.98,m.a);
  c*=mix(vec3(1.),inks[4],O*keep); c*=mix(vec3(1.),inks[5],G*keep); c*=mix(vec3(1.),inks[2],L*keep); c*=mix(vec3(1.),inks[1],clamp(D*keep,0.,1.15)); c*=mix(vec3(1.),inks[3],clamp(V*keep,0.,1.1));
  vec3 mc=m.a>.001?max(m.rgb,0.)/max(m.a,.02):vec3(0.); mc*=mix(vec3(1.),pap*1.12,.35); float mg=dens(1.,w3.g,bar,mo,hg,.36); mc=mix(pap,mc,clamp(mg*1.04,0.,1.));
  c=mix(c,mc,w0); float line=clamp(ma-m.a,0.,1.)*(1.-cut); K=max(K,line*.96);
  c*=mix(vec3(1.),inks[0],clamp(K,0.,1.));
  // the over blocks: foam (bare paper), its shade and line
  vec3 cc=texture(C,vUv).rgb; float cl2=texture(C,vUv+off(vec2(-.012,-.010))).g; float ca=cc.b*hasC;
  vec3 fo=pap*mix(vec3(1.),inks[2],dens(cl2,w2.g,1.-bar,mo,hg,.5)); fo*=mix(vec3(1.),inks[0],dens(cc.r,w1.r,1.,mo,hg,.16)); c=mix(c,fo,ca);
  float cover=max(max(max(d,l*.85),max(v,oc*.8)),max(g*.85,k)); cover=mix(cover,1.,w0); cover=mix(cover,max(cl2*.7,cc.r),ca);
  // the trimmed image edge: blocks end a little unevenly, a bare paper margin stays
  float ed=min(min(p.x-crop.x,size.x-crop.x-p.x),min(p.y-crop.y,size.y-crop.y-p.y))+(vn(p*5.)-.5)*.012; float inside=smoothstep(-.003,.004,ed); inside=max(inside,w0);
  float bord=smoothstep(.016,.011,abs(ed-.004))*(.8+.2*w1.r)*(1.-w0); c=mix(pap,c,inside); c*=mix(vec3(1.),inks[0],bord*.92); cover=max(cover*inside,bord);
  // age: foxing, soft folds with rubbed ink, thumbed corners
  c*=mix(vec3(1.),vec3(.83,.62,.36),pa.b*.62); float cre=cr.r-.5; c=mix(c,pap*.96,clamp(abs(cre)*2.-.35,0.,1.)*.5); c*=1.-.10*cr.g;
  float hgt=.42*hg-.36*cover*(.93+.07*mix(w1.r,gd,d))+cre*.95+.05*bar*cover*(1.-d)-.10*k*(1.-w0)-.12*w0;
  o=vec4(max(c,vec3(0.)),hgt); }`;
const OUT_FS = /* glsl */`precision highp float; in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D ink; uniform vec2 px; uniform float relief;
void main(){ vec4 c=texture(ink,vUv); vec2 e=px*1.25; float x=texture(ink,vUv+vec2(e.x,0.)).a-texture(ink,vUv-vec2(e.x,0.)).a, y=texture(ink,vUv+vec2(0.,e.y)).a-texture(ink,vUv-vec2(0.,e.y)).a;
  vec3 n=normalize(vec3(-x*relief,-y*relief,1.)); float lum=dot(c.rgb,vec3(.3,.6,.1)); o0=vec4(c.rgb,1.); o1=vec4(n*.5+.5,mix(.66,.93,smoothstep(.02,.5,lum))); }`;

export const INKS = [[0.022, 0.032, 0.072], [0.016, 0.105, 0.34], [0.19, 0.54, 0.62], [0.86, 0.075, 0.028], [0.90, 0.46, 0.085], [0.24, 0.335, 0.20]].map(c => new THREE.Vector3(...c));

function fibres(w, h, W, H) { // R long pale fibres, G dark bark flecks
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { alpha: false }), R = rng(9111), s = W / w; x.lineCap = 'round'; x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5200; i++) { const dark = R() < 0.055, L = (dark ? 0.03 + 0.09 * R() : 0.12 + 0.5 * R() * R()) * s; let a = R() * 6.3, px = R() * W, py = R() * H; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { a += (R() - 0.5) * 1.0; const qx = px + Math.cos(a) * L / 6, qy = py + Math.sin(a) * L / 6; x.quadraticCurveTo(px + Math.cos(a - 0.3) * L / 12, py + Math.sin(a - 0.3) * L / 12, qx, qy); px = qx; py = qy; }
    const v = Math.round((dark ? 90 + 130 * R() : 25 + 95 * R() * R())); x.strokeStyle = dark ? `rgb(0,${v},0)` : `rgb(${v},0,0)`; x.lineWidth = dark ? 1 + 1.6 * R() : 0.7 + 1.5 * R(); x.stroke(); }
  return new THREE.CanvasTexture(c);
}
function folds(w, h) { // R crease height (0.5 = flat), G grime in the valley
  const W = 1024, H = Math.round(1024 * h / w), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { alpha: false }); x.fillStyle = 'rgb(128,0,0)'; x.fillRect(0, 0, W, H); x.lineCap = 'round';
  const R = rng(515), line = (x0, y0, x1, y1, a, wid) => { for (const [o, col] of [[-1.3, `rgba(190,0,0,${a})`], [0.4, `rgba(40,150,0,${a})`], [1.8, `rgba(170,0,0,${a * 0.6})`]]) { x.beginPath(); const n = 14, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); for (let i = 0; i <= n; i++) { const k = i / n, j = (Math.sin(i * 2.1 + x0) + Math.sin(i * 0.9 + y0)) * 0.9; x[i ? 'lineTo' : 'moveTo'](x0 + dx * k - dy / l * (o + j), y0 + dy * k + dx / l * (o + j)); } x.strokeStyle = col; x.lineWidth = wid; x.stroke(); } };
  line(W * 0.502, -5, W * 0.499, H + 5, 0.22, 1.6); line(-5, H * 0.512, W + 5, H * 0.505, 0.16, 1.3); line(W * 0.93, -5, W + 5, H * 0.14, 0.5, 1.4); line(-5, H * 0.90, W * 0.055, H + 5, 0.5, 1.4);
  for (let i = 0; i < 9; i++) { const a = R() * 6.3, px = R() * W, py = R() * H, l = 20 + 60 * R(); line(px, py, px + Math.cos(a) * l, py + Math.sin(a) * l, 0.10 + 0.14 * R(), 1); }
  return new THREE.CanvasTexture(c);
}

export class Press {
  constructor(renderer, { w, h, W, H, margin = 0.085 }) {
    Object.assign(this, { r: renderer, w, h, W, H });
    const rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(a, b, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    const size = new THREE.Vector2(w, h), px = new THREE.Vector2(1 / W, 1 / H);
    this.wood = rt(2048, 1024, { wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.paper = rt(W, H);
    const fib = fibres(w, h, W, H); this.pass(quad(WOOD_FS, {}), this.wood); this.pass(quad(PAPER_FS, { fib: { value: fib }, size: { value: size } }), this.paper); fib.dispose();
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; return t; };
    this.pen = new Pen(w, h, W, H, 2, PAPER); this.top = new Pen(w, h, W, H, 1, over({ a: 0 }));
    this.tex = [...this.pen.cv, ...this.top.cv].map(tex);
    this.clawd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    this.inkRT = rt(W, H, { type: THREE.HalfFloatType });
    this.ink = quad(INK_FS, { A: { value: this.tex[0] }, B: { value: this.tex[1] }, C: { value: this.tex[2] }, wood: { value: this.wood.texture }, paper: { value: this.paper.texture }, fold: { value: folds(w, h) }, cl: { value: this.clawd.texture },
      size: { value: size }, px: { value: px }, hasC: { value: 1 }, inks: { value: INKS }, crop: { value: new THREE.Vector4(margin, margin, 0, 0) } });
    this.out = quad(OUT_FS, { ink: { value: this.inkRT.texture }, px: { value: px }, relief: { value: 2.6 } });
  }
  pass(scene, target) { const r = this.r, old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(target); r.render(scene, CAM); r.setRenderTarget(old); r.autoClear = ac; }
  /** the canvases were redrawn: re-ink the blocks */
  charge() { for (const t of this.tex) t.needsUpdate = true; }
  /** scene (or null) is what stands between the picture and the foam */
  print(target, scene, camera) {
    const r = this.r, old = r.getRenderTarget(), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), ac = r.autoClear, vp = this.r.shadowMap.autoUpdate;
    r.setRenderTarget(this.clawd); r.setClearColor(0, 0); r.autoClear = true; r.render(scene || EMPTY, camera);
    r.setRenderTarget(old); r.setClearColor(col, al); r.autoClear = ac; r.shadowMap.autoUpdate = vp;
    this.pass(this.ink, this.inkRT); this.pass(this.out, target);
  }
}
/** Clawd half out of the canvas: whatever of him stands in front of z = 0 is drawn in the hall, so here it must leave the bare picture.
 *  His front half still writes depth (it hides his inside), but prints "nothing": alpha 0 and a trace of negative blue as the mark. */
export function cutAtCanvas(clawd) {
  clawd.setClip?.(0); const done = new Set();
  clawd.root.traverse(o => { for (const m of [].concat(o.material || [])) { if (done.has(m)) continue; done.add(m); const f = m.onBeforeCompile, k = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => { f.call(m, s, r); if (s.fragmentShader.includes('vWZ')) s.fragmentShader = s.fragmentShader.replace(/}\s*$/, 'if (vWZ > 0.) gl_FragColor = vec4(0., 0., -.02, 0.);\n}'); };
    m.customProgramCacheKey = () => k + ':cut'; m.needsUpdate = true; } });
}
/** the fixed eye of a painting */
export function eyeCamera(P, EYE) { const c = new THREE.PerspectiveCamera(2 * Math.atan(P.h / 2 / EYE) * 180 / Math.PI, P.w / P.h, 0.5, 60); c.position.set(P.x, P.y, EYE); c.updateMatrixWorld(); return c; }
