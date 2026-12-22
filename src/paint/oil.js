// Oil paint. Turns a 3D scene seen from a fixed eye (colour, normal, depth, object id) into real brushwork: thousands of bent, bristled strokes
// in five layers, from broad underpainting and palette-knife slabs to dabs of light, with a height field for the ridges.
//   const oil = createOil({ THREE, renderer, size: [w, h], view: PAINTINGS.home, plate, style });
//   oil.paint({ scene, actors, target, warp, key });
// Nothing boils: strokes of the set are painted once and kept; strokes of an actor are pinned to the actor and travel with it.
// Shadows that actors throw on the set are applied per stroke (every pixel remembers the seed of the stroke that covers it), so they look painted too.
import { EYE, rng } from '../timeline.js';

const VS = `out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
export const DECODE = `vec3 dec(vec3 c){ vec3 u = pow(c, vec3(2.2))*1.2; return u/(1.-u/6.); }`;      // inverse of enc() in tools/oils_bake.py
const NOISE = `float h1(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n = h1(p); return vec2(n, h1(p+n+17.3)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }`;
const lum = `float L(vec3 c){ return dot(c, vec3(.2627,.678,.0593)); }`;

const TERRA = `
uniform float uTerra;
// Clawd's flesh: umber in the shade, burnt sienna in the turn, ochre in the light (hue of D97757 seen through a warm lamp)
vec3 terra(vec3 c){ if (uTerra <= 0.) return c; float l = max(L(c), 1e-4), e = smoothstep(.03,.20,l), f = smoothstep(.16,.62,l); vec3 q = mix(mix(vec3(1.,.19,.055), vec3(1.,.262,.082), e), vec3(1.,.335,.112), f); q /= L(q); return mix(c, q*l, uTerra)*mix(.72, 1.06, smoothstep(.03,.34,l)); }
`;
export function createOil({ THREE, renderer, size: [W, H], view, plate, style = {} }) {
  const st = { impasto: 1, weave: 1, crack: 1, jitter: 1, exposure: 1, saturation: 1.08, warm: [1, 1, 1], seed: 1, fine: 1, brush: 1, detail: 1, lift: 0.7, ...style };
  const G3 = THREE.GLSL3, k = H / view.h / 330;                                  // k = 1 at the nominal 330 px per wall unit
  const cam = new THREE.PerspectiveCamera(2 * Math.atan(view.h / 2 / EYE) * 180 / Math.PI, view.w / view.h, 1, 60); cam.position.set(view.x, view.y, EYE); cam.updateMatrixWorld();
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  const mrt = (n) => { const m = new THREE.WebGLMultipleRenderTargets(W, H, n, { depthBuffer: false }); m.texture.forEach((t, i) => { t.type = THREE.HalfFloatType; if (i) t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; }); return m; };
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, mip = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter };
  const R = {
    gc: rt(W, H, { ...mip, depthBuffer: true }), gn: rt(W, H, { ...near, type: THREE.UnsignedByteType, depthBuffer: true }), gs: rt(W >> 1, H >> 1, { type: THREE.UnsignedByteType }),
    sc: rt(W, H, mip), sn: rt(W, H, { ...near, type: THREE.UnsignedByteType }),
    f0: rt(W >> 2, H >> 2), f1: rt(W >> 2, H >> 2), flowS: rt(W >> 2, H >> 2), flow: rt(W >> 2, H >> 2),
    paintS: mrt(3), paint: mrt(3), hb: rt(W >> 2, H >> 2), hb2: rt(W >> 2, H >> 2),
  };
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera(), px = new THREE.Vector2(1 / W, 1 / H), usize = new THREE.Vector2(W, H);
  const mat = (fs, u, o = {}) => new THREE.ShaderMaterial({ glslVersion: G3, vertexShader: VS, fragmentShader: `precision highp float; in vec2 vUv;\n${NOISE}${lum}${fs}`, uniforms: u, depthTest: false, depthWrite: false, ...o });
  const blit = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, qc); };

  // ---------- the plate: the set as baked, with the shadows of the actors ----------
  const P = { uC: { value: plate.color }, uN: { value: plate.normal }, uD: { value: plate.data }, uK: { value: plate.key } }, cn = cam.near, cf = cam.far;
  const depthG = `vec2 di(vec2 uv){ ivec2 s = textureSize(uD,0); vec4 d = texelFetch(uD, clamp(ivec2(uv*vec2(s)), ivec2(0), s-1), 0); float q = floor(d.r*255./32.+.5)*256. + d.g*255.; return vec2(q/1535.*12.+8., floor(d.b*255.+.5)); }`;
  const toDepth = `gl_FragDepth = (${cf.toFixed(1)}*(z-${cn.toFixed(1)}))/(z*${(cf - cn).toFixed(1)});`;
  const plateMat = (fs) => new THREE.ShaderMaterial({ glslVersion: G3, depthFunc: THREE.AlwaysDepth, uniforms: P, vertexShader: VS, fragmentShader: `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uC,uN,uD; ${DECODE}${depthG} void main(){ vec2 d = di(vUv); float z = d.x; ${fs} ${toDepth} }` });
  const plateColor = plateMat('o = vec4(dec(texture(uC,vUv).rgb), 1.);'), plateNorm = plateMat('o = vec4(texture(uN,vUv).rgb, d.y/255.);');
  const MAXO = 8, vec4s = (n, w = 0) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, w, 0));
  const SU = { ...P, uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uOcc: { value: vec4s(MAXO, -99) }, uTint: { value: Array.from({ length: MAXO }, () => new THREE.Vector3()) }, uEye: { value: cam.position }, uSpan: { value: new THREE.Vector2(view.w / 2 / EYE, view.h / 2 / EYE) }, uSoft: { value: 6 }, uOn: { value: 0 } };
  // light that is left on the set: key shadow (soft, from three's shadow map) and the closeness of the actors
  const shadeM = mat(`out vec4 o; uniform sampler2D uD,uN,uK,uSh; uniform mat4 uShM; uniform vec3 uEye; uniform vec2 uSpan; uniform vec4 uOcc[${MAXO}]; uniform vec3 uTint[${MAXO}]; uniform float uSoft,uOn;
    ${depthG} float up(vec4 v){ return dot(v, vec4(1./16777216., 1./65536., 1./256., 1.))*255./256.; }
    void main(){ float z = di(vUv).x; vec3 p = uEye + vec3((vUv*2.-1.)*uSpan*z, -z), n = normalize(texture(uN,vUv).rgb*2.-1.); float key = texture(uK,vUv).r, s = 0.; vec3 lit = vec3(1.);
      if (uOn > .5) { vec4 q = uShM*vec4(p + n*.04, 1.); vec3 c = q.xyz/q.w; vec2 ts = 1./vec2(textureSize(uSh,0)); float a = h1(gl_FragCoord.xy)*6.28;
        if (c.x>0. && c.x<1. && c.y>0. && c.y<1. && c.z<1.) for (int i=0;i<20;i++){ float r = sqrt((float(i)+.5)/20.), b = a + float(i)*2.39996; s += step(up(texture(uSh, c.xy + vec2(cos(b),sin(b))*r*uSoft*ts)), c.z - .0008); }
        s /= 20.; }
      lit *= 1. - key*s*.93; float amb = 1.; vec3 bounce = vec3(0.);
      for (int i=0;i<${MAXO};i++){ vec3 d = uOcc[i].xyz - p; float r = uOcc[i].w, l = length(d); if (r <= 0.) continue; float w = clamp(dot(n, d/l)*.7+.3, 0., 1.)*r*r/(l*l + r*r*.35); amb *= 1. - .62*clamp(w,0.,1.); bounce += uTint[i]*w*.35; }
      o = vec4((lit*mix(1., amb, .85) + bounce*(1.-key*s))*.5, 1.); }`, SU);

  // ---------- direction field: strokes follow form and contours ----------
  const tensor = mat(`out vec4 o; uniform sampler2D uC,uN; uniform vec2 px; uniform float uSeed;
    void main(){ vec2 e = px*3.; float l0=L(textureLod(uC,vUv-vec2(e.x,0),1.5).rgb), l1=L(textureLod(uC,vUv+vec2(e.x,0),1.5).rgb), l2=L(textureLod(uC,vUv-vec2(0,e.y),1.5).rgb), l3=L(textureLod(uC,vUv+vec2(0,e.y),1.5).rgb), m = L(textureLod(uC,vUv,3.).rgb);
      vec2 g = vec2(l1-l0,l3-l2)/(m+.04); vec4 c=texture(uN,vUv), a=texture(uN,vUv+vec2(e.x,0)), b=texture(uN,vUv+vec2(0,e.y)), a2=texture(uN,vUv-vec2(e.x,0)), b2=texture(uN,vUv-vec2(0,e.y));
      vec2 ie = vec2(abs(a.a-a2.a)>.002?1.:0., abs(b.a-b2.a)>.002?1.:0.), n = c.xy*2.-1.;                    // round form: strokes run around the volume
      float th = 2.2 + 1.5*(vn(vUv*vec2(3.,3.5)+uSeed)-.5) + step(.55, vn(vUv*9.+uSeed*3.))*1.1; vec2 f = vec2(-sin(th),cos(th))*.05;
      vec3 J = vec3(g.x*g.x,g.x*g.y,g.y*g.y)*1.2 + vec3(n.x*n.x,n.x*n.y,n.y*n.y)*.16 + vec3(f.x*f.x,f.x*f.y,f.y*f.y) + vec3(ie.x*ie.x,ie.x*ie.y,ie.y*ie.y)*.8;
      float hi = L(textureLod(uC,vUv,0.).rgb), dt = (abs(hi-m) + abs(l1-l0) + abs(l3-l2))/(m+.06); o = vec4(J, clamp(dt*.75 + .25*max(ie.x,ie.y),0.,1.)); }`, { uC: { value: null }, uN: { value: null }, px: { value: px }, uSeed: { value: st.seed } });
  const blur = mat(`out vec4 o; uniform sampler2D uT; uniform vec2 d; void main(){ vec4 s = vec4(0.); float w = 0.; for (int i=-6;i<=6;i++){ float g = exp(-float(i*i)/14.); s += texture(uT, vUv+d*float(i))*g; w += g; } o = s/w; }`, { uT: { value: null }, d: { value: new THREE.Vector2() } });
  const eig = mat(`out vec4 o; uniform sampler2D uT; void main(){ vec4 J = texture(uT,vUv); float d = J.x-J.z, b = 2.*J.y, r = sqrt(d*d+b*b)+1e-6; o = vec4(-d/r, -b/r, r/(J.x+J.z+1e-5), J.w); }`, { uT: { value: null } });   // (cos 2a, sin 2a) of the stroke direction
  function makeFlow(color, normal, out) {
    tensor.uniforms.uC.value = color.texture; tensor.uniforms.uN.value = normal.texture; blit(tensor, R.f0);
    for (const [x, y, a, b] of [[6.4, 0, 'f0', 'f1'], [0, 6.4, 'f1', 'f0']]) { blur.uniforms.uT.value = R[a].texture; blur.uniforms.d.value.set(x / W, y / H); blit(blur, R[b]); }
    eig.uniforms.uT.value = R.f0.texture; blit(eig, out);
  }

  // ---------- the brush: R = bristle height, G = where the brush runs dry, B = clots ----------
  const brush = (() => { const w = 512, h = 256, d = new Uint8Array(w * h * 4), r = rng(st.seed * 91 + 5);
    const track = (n) => { const a = new Float32Array(h); for (let i = 0; i < h; i++) a[i] = r(); for (let q = 0; q < n; q++) { const b = a.slice(); for (let i = 0; i < h; i++) a[i] = (b[(i + h - 1) % h] + 2 * b[i] + b[(i + 1) % h]) / 4; } let lo = 9, hi = -9; a.forEach(v => { lo = Math.min(lo, v); hi = Math.max(hi, v); }); return a.map(v => (v - lo) / (hi - lo)); };
    const tr = [2, 6, 26].map(n => Array.from({ length: 9 }, () => track(n)));
    const at = (a, x, y) => { const p = x / w * a.length, i = Math.floor(p), f = p - i, s = f * f * (3 - 2 * f); return a[i % a.length][y] * (1 - s) + a[(i + 1) % a.length][y] * s; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const f = at(tr[0], x, y), m = at(tr[1], x, y), c = at(tr[2], x, y), i = (y * w + x) * 4; d[i] = 255 * Math.min(1, 0.36 * f + 0.4 * m + 0.24 * c); d[i + 1] = 255 * (0.55 * at(tr[0], (x * 3) % w, y) + 0.45 * m); d[i + 2] = 255 * c; d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
  const SEG = 9;
  const strokeVS = `precision highp float; precision highp int; in vec3 position; in vec2 aSeed; in vec4 aRnd;
    uniform sampler2D uC,uN,uFlow; uniform vec2 uSize; uniform float uW,uLen,uDetail,uKnife,uSpin,uKeep,uReveal,uWet,uJit; uniform vec4 uPlace; uniform vec2 uRot; uniform float uId; uniform int uActor;
    out vec2 vS; out vec2 vSeed; out vec3 vCol; flat out vec4 vR; flat out float vId,vKnife; out float vLen; out vec2 vPos;
    ${NOISE}${lum}${TERRA}
    float idAt(vec2 u){ return floor(texture(uN,u).a*255.+.5); }
    vec2 dirAt(vec2 u){ vec2 f = texture(uFlow,u).xy; float a = .5*atan(f.y,f.x); return vec2(cos(a),sin(a)); }
    void main(){ gl_Position = vec4(3.,3.,0.,1.); vec2 s = aSeed; vec4 r = aRnd;
      if (uActor == 1) { vec2 q = (aSeed*2.-1.)*uPlace.zw; q = vec2(q.x*uRot.x - q.y*uRot.y, q.x*uRot.y + q.y*uRot.x); s = uPlace.xy + q/uSize; r.x = fract(r.x + uWet*h1(aSeed*91.7)); }
      if (s.x<-.02||s.y<-.02||s.x>1.02||s.y>1.02) return; vec2 sc = clamp(s, .001, .999); float id = idAt(sc);
      if (uActor == 1 && abs(id-uId) > .5) return; if (uActor == 1 && r.w > uReveal) return;
      vec4 F = texture(uFlow, sc); float dt = F.w; if (uDetail > 0. && dt < uDetail*(.35+.9*r.z)) { if (r.y > uKeep) return; }
      float kn = step(r.x, uKnife), lod = log2(max(uW*.42,1.)); vec3 c = textureLod(uC, sc, uActor==1 ? max(lod-1.,0.) : lod).rgb;
      if (uW < 14.) c = mix(c, textureLod(uC, sc, 0.).rgb, .75); if (uActor==1) c = terra(c);
      float wd = uW*(.62+.8*r.y)*(1.+.5*kn)*mix(1.,.72,dt), ln = uLen*(.6+.9*r.z)*mix(1.18,.62,dt);
      float sg = sign(position.x), n = abs(position.x)*float(${SEG})*.5; vec2 u = sc, d = dirAt(sc), px = 1./uSize; float jr = (r.w-.5)*2.*uSpin*(1.-.75*F.z); mat2 jm = mat2(cos(jr),sin(jr),-sin(jr),cos(jr)); d = jm*d;
      if (fract(r.w*17.3) < .5) d = -d; vec2 cur = d*sg; float step_ = ln/float(${SEG});
      for (int i=0;i<${Math.ceil(SEG / 2)};i++){ float w = clamp(n-float(i),0.,1.); if (w<=0.) break; vec2 nd = jm*dirAt(clamp(u,.001,.999)); if (dot(nd,cur)<0.) nd=-nd; cur = normalize(mix(cur,nd,.7)); vec2 nu = u + cur*step_*w*px; if (uW < 60. && abs(idAt(clamp(nu,.001,.999))-id) > .5) { u += cur*step_*w*px*.18; break; } u = nu; }
      vec2 t = cur*sg, nr = vec2(-t.y,t.x); float taper = 1. - .30*pow(abs(position.x),3.);
      vec2 p = u + nr*position.y*wd*.5*taper*px + (s-sc); gl_Position = vec4(p*2.-1.,0.,1.);
      // broken colour: every loaded brush is a little off
      float l = L(c); vec3 j = (vec3(h1(aSeed*311.+r.x), h1(aSeed*173.+r.y), h1(aSeed*57.+r.z))-.5)*uJit; c *= 1. + (j.x*.34); c *= vec3(1.+j.y*.16, 1.-abs(j.y)*.02, 1.-j.y*.20); c = mix(vec3(l), c, 1. + j.z*.35);
      if (r.x > .93) c = mix(c, c*vec3(.72,.95,1.30), .55*uJit); else if (r.x > .86) c = mix(c, c*vec3(1.26,.95,.72), .5*uJit);
      vCol = max(c,0.); vS = vec2(position.x*.5+.5, position.y); vSeed = sc; vR = r; vId = id; vKnife = kn; vLen = ln/wd; vPos = p; }`;
  const strokeFS = `precision highp float; precision highp int; in vec2 vS; in vec2 vSeed; in vec3 vCol; flat in vec4 vR; flat in float vId,vKnife; in float vLen; in vec2 vPos;
    layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
    uniform sampler2D uC,uN,uBrush; uniform vec2 uSize; uniform float uW,uImp,uAlpha,uStrict; uniform int uActor; ${lum}${TERRA}
    void main(){ float t = vS.y, s = vS.x; vec2 bu = vec2(s*.45*min(vLen/4.,1.6) + vR.x*7., (t*.5+.5)*min(uW/34.,1.)*.9 + vR.z*3.); vec4 b = texture(uBrush, bu); float br = mix(b.r, .5+.12*(b.b-.5), vKnife);
      float id = floor(texture(uN, vPos).a*255.+.5), same = 1.-step(.5, abs(id-vId)); if (same < .5 && (uActor==1 || vR.y > uStrict)) discard;
      float edge = 1.-abs(t), a = smoothstep(0., .10+.16*(1.-vKnife), edge - (1.-vKnife)*.34*(1.-b.g)*(.4+.6*s)); a *= smoothstep(0.,.05, s - .05*b.g)*smoothstep(0.,.03,1.-s);
      float dry = smoothstep(.55,1.,s)*(1.-vKnife)*(.35+.65*vR.w); a *= smoothstep(dry*.92-.12, dry*.92+.10, b.g+.02); a *= uAlpha; if (a < .02) discard;
      vec3 c = vCol, loc = textureLod(uC, vPos, max(log2(max(uW*.3,1.)),0.)).rgb; if (uActor==1) loc = terra(loc); c = mix(c, loc, .22 + .14*b.b);        // paint picked up on the way
      float l = L(c); c *= 1. + (br-.5)*.30*(1.-.5*vKnife);
      float thick = mix(.22, 1., smoothstep(.015,.42,l))*uImp, ridge = smoothstep(.72,.90,abs(t))*smoothstep(1.,.93,abs(t));
      float h = thick*( .30 + (br-.35)*.95 + ridge*(.38+.9*vKnife*step(0.,t)) + smoothstep(.78,.93,s)*smoothstep(1.,.95,s)*.26*(.4+b.b) + vKnife*.25 );
      o0 = vec4(c, a); o1 = vec4(h, 0., 0., min(1.,a*1.1)); o2 = vec4(vSeed, 0., a); }`;
  const LAYERS = [
    { w: 92, len: 250, gap: 40, det: 0, keep: 1, knife: .10, spin: .55, imp: 2.0, alpha: 1, strict: .9, jit: 1.0 },
    { w: 44, len: 150, gap: 20, det: 0, keep: 1, knife: .07, spin: .45, imp: 1.9, alpha: .97, strict: .5, jit: 1.05 },
    { w: 22, len: 88, gap: 10.5, det: .10, keep: .62, knife: .03, spin: .34, imp: 1.5, alpha: .95, strict: .22, jit: .9 },
    { w: 11, len: 46, gap: 5.8, det: .22, keep: .16, knife: 0, spin: .20, imp: 1.15, alpha: .95, strict: .10, jit: .62 },
    { w: 5.6, len: 24, gap: 3.3, det: .42, keep: .02, knife: 0, spin: .10, imp: .9, alpha: .96, strict: .03, jit: .36 },
  ].map((l, i) => { const b = i < 3 ? st.brush : st.detail; return { ...l, w: l.w * b, len: l.len * b, gap: l.gap * b, imp: l.imp * Math.sqrt(b) }; });
  const strip = (() => { const p = [], ix = []; for (let i = 0; i <= SEG; i++) { const x = i / SEG * 2 - 1; p.push(x, -1, 0, x, 1, 0); if (i < SEG) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } return { p: new THREE.Float32BufferAttribute(p, 3), ix }; })();
  function field(aw, ah, gap, seed) {      // jittered grid in shuffled order (px of the nominal canvas)
    const r = rng(seed), nx = Math.ceil(aw / gap), ny = Math.ceil(ah / gap), n = nx * ny, o = new Uint32Array(n); for (let i = 0; i < n; i++) o[i] = i; for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), q = o[i]; o[i] = o[j]; o[j] = q; }
    const s = new Float32Array(n * 2), q = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = o[i] % nx, y = Math.floor(o[i] / nx); s[i * 2] = (x + r()) / nx; s[i * 2 + 1] = (y + r()) / ny; for (let j = 0; j < 4; j++) q[i * 4 + j] = r(); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', strip.p); g.setIndex(strip.ix); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 2)); g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(q, 4)); g.instanceCount = n; return g;
  }
  const strokeMat = (l) => new THREE.RawShaderMaterial({ glslVersion: G3, vertexShader: strokeVS, fragmentShader: strokeFS, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uC: { value: null }, uN: { value: null }, uFlow: { value: null }, uBrush: { value: brush }, uSize: { value: usize }, uW: { value: l.w * k }, uLen: { value: l.len * k }, uDetail: { value: l.det / st.fine }, uKeep: { value: l.keep }, uKnife: { value: l.knife }, uSpin: { value: l.spin }, uImp: { value: l.imp * st.impasto }, uAlpha: { value: l.alpha }, uStrict: { value: l.strict }, uJit: { value: l.jit * st.jitter },
      uPlace: { value: new THREE.Vector4() }, uRot: { value: new THREE.Vector2(1, 0) }, uId: { value: 0 }, uActor: { value: 0 }, uReveal: { value: 2 }, uWet: { value: 0 }, uTerra: { value: 0 } } });
  const ps = new THREE.Scene(), pm = new THREE.Mesh(); pm.frustumCulled = false; ps.add(pm);
  const drawStrokes = (geo, m, target) => { pm.geometry = geo; pm.material = m; renderer.setRenderTarget(target); renderer.render(ps, qc); };

  // ---------- ground, copy, finish ----------
  const OUT3 = 'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;';
  const ground = mat(`${OUT3} uniform sampler2D uC; void main(){ vec3 c = textureLod(uC,vUv,4.5).rgb; c = mix(c, vec3(.20,.105,.05)*(.6+.8*L(c)), .35); o0 = vec4(c*(.85+.3*fb(vUv*40.)),1.); o1 = vec4(0.,0.,0.,1.); o2 = vec4(vUv,0.,1.); }`, { uC: { value: null } });
  const WN = 24, WU = { value: vec4s(WN) }, WO = { value: vec4s(WN) }, WC = { value: 0 };
  const copy = mat(`${OUT3} uniform sampler2D c0,c1,c2,uS,uSN; uniform vec4 wU[${WN}],wO[${WN}]; uniform int wC; uniform vec2 uSize;
    void main(){ vec2 u = vUv; for (int i=0;i<wC;i++){ vec2 q = (vUv - wU[i].xy - wO[i].xy)*uSize; if (dot(q,q) > wU[i].z*wU[i].z) continue; float c = cos(wO[i].z), s = sin(wO[i].z); vec2 v = wU[i].xy + vec2(q.x*c + q.y*s, -q.x*s + q.y*c)/uSize; if (abs(floor(texture(uSN,v).a*255.+.5) - wU[i].w) < .5) { u = v; break; } }
      vec4 a = texture(c0,u), b = texture(c1,u), d = texture(c2,u); vec3 l = texture(uS, d.xy).rgb*2., m = texture(uS, vUv).rgb*2.; o0 = vec4(a.rgb*mix(l, m, .18), 1.); o1 = vec4(b.r, 0., 0., 1.); o2 = d; }`, { c0: { value: null }, c1: { value: null }, c2: { value: null }, uS: { value: null }, uSN: { value: null }, wU: WU, wO: WO, wC: WC, uSize: { value: usize } });
  // the first thin coat of an actor (so nothing of the set shines through), or the raw picture of an actor that is NOT oil (mosaic)
  const coat = mat(`${OUT3} uniform sampler2D uC,uN; uniform float uId,uRaw; ${TERRA}
    void main(){ float id = floor(texture(uN,vUv).a*255.+.5); if (abs(id-uId) > .5) discard; vec3 c = uRaw > .5 ? textureLod(uC,vUv,0.).rgb : terra(textureLod(uC,vUv,2.5).rgb)*(.9+.2*fb(vUv*60.)); o0 = vec4(c,1.); o1 = vec4(uRaw > .5 ? .35 : .15, uRaw, 0., 1.); o2 = vec4(vUv,0.,1.); }`, { uC: { value: null }, uN: { value: null }, uId: { value: 0 }, uRaw: { value: 0 }, uTerra: { value: 0 } });
  // the last touches of a fine sable: eyes, brows and mouth stay whole, no bristle crosses them. g = .5 in the height target means "smooth enamel"
  const sable = mat(`${OUT3} uniform sampler2D uC,uN; uniform vec2 px; uniform float uId; void main(){ vec2 u = vUv + (vec2(vn(vUv*240.),vn(vUv*240.+7.))-.5)*px*1.6; vec3 s = vec3(0.); float n = 0.; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 q = u + vec2(x,y)*px*.8; if (abs(floor(texture(uN,q).a*255.+.5)-uId) < .5) { s += textureLod(uC,q,0.).rgb; n += 1.; } } if (n < .5) discard; float a = smoothstep(0.,8.,n); o0 = vec4(s/n, a); o1 = vec4(.62, .5, 0., a); o2 = vec4(vUv,0.,a); }`,
    { uC: { value: null }, uN: { value: null }, uId: { value: 0 }, px: { value: px } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const heightBlur = mat(`out vec4 o; uniform sampler2D uT; uniform vec2 d; void main(){ float s = 0., w = 0.; for (int i=-5;i<=5;i++){ float g = exp(-float(i*i)/10.); s += texture(uT, vUv+d*float(i)).r*g; w += g; } o = vec4(s/w); }`, { uT: { value: null }, d: { value: new THREE.Vector2() } });
  const finish = mat(`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D c0,c1,hb,uN; uniform vec2 px,uUnits; uniform float uWeave,uCrack,uExp,uSat,uK,uSeed,uLift; uniform vec3 uWarm;
    float weave(vec2 p){ vec2 q = p*88.; q += .25*vec2(vn(p*9.),vn(p*9.+5.)); float o = mod(floor(q.x)+floor(q.y),2.); vec2 f = fract(q)-.5; float a = cos(f.y*3.1416)*(.7+.3*cos(f.x*6.28)), b = cos(f.x*3.1416)*(.7+.3*cos(f.y*6.28)); return mix(a,b,o)*(.75+.5*vn(p*vec2(300.,40.))); }
    float cracks(vec2 p){ p += .10*vec2(fb(p*2.6),fb(p*2.6+9.)); float best = 9., b2 = 9.; vec2 i = floor(p*vec2(3.1,2.6)), f = fract(p*vec2(3.1,2.6)); for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 g = vec2(x,y), o = h2(i+g+uSeed); float d = length(g+o-f); if (d<best){ b2=best; best=d; } else if (d<b2) b2=d; } return b2-best; }
    float Hh(vec2 u){ vec4 a = texture(c1,u); float bare = 1.-smoothstep(.10,.75,a.r); return a.r*2.1 + weave(u*uUnits)*uWeave*(.10+.34*bare); }
    void main(){ vec2 p = vUv*uUnits; vec4 a = texture(c1,vUv); float raw = smoothstep(.55,.95,a.g), ena = smoothstep(.05,.45,a.g); vec2 g = vec2(Hh(vUv+vec2(px.x,0.)) - Hh(vUv-vec2(px.x,0.)), Hh(vUv+vec2(0.,px.y)) - Hh(vUv-vec2(0.,px.y)))*.5*uK; vec2 e = px*3.*uK; vec2 g2 = vec2(texture(c1,vUv+vec2(e.x,0.)).r-texture(c1,vUv-vec2(e.x,0.)).r, texture(c1,vUv+vec2(0.,e.y)).r-texture(c1,vUv-vec2(0.,e.y)).r)*.45;
      float m1 = smoothstep(.42,.62,fb(p*.55+uSeed)), w1 = .030, crk = uCrack*max((1.-smoothstep(0.,w1*.45,cracks(p*1.6)))*(.35+.65*m1), (1.-smoothstep(0.,w1*.8,cracks(p*4.3+3.)))*m1*.75)*(1.-ena);
      float rel = a.r - texture(hb,vUv).r; vec3 c = texture(c0,vUv).rgb; c *= mix(clamp(1. + .55*rel, .62, 1.32), 1., ena); c = mix(c, c*vec3(.93,.80,.58)*.82, clamp(-rel*1.3,0.,.55)*(1.-ena));   // old varnish sits in the grooves
      c *= 1. - .62*crk; c *= uExp*uWarm; c *= 1. + uLift*exp(-L(c)*9.)*(1.-ena); float l = L(c); float ch = (max(c.r,max(c.g,c.b)) - min(c.r,min(c.g,c.b)))/(max(c.r,max(c.g,c.b)) + 1e-4); c = max(mix(vec3(l), c, mix(uSat, 1., smoothstep(.45,.9,ch))),0.); c *= 1. - .34*smoothstep(.45,.9,ch)*smoothstep(.05,.30,l);      // pure pigments stay deep in the light instead of bleaching
      c = c*1.12/(1.+1.05*l); c *= .97 + .06*fb(p*1.3+4.);
      vec3 n = normalize(vec3(-(g*1.25+g2)*(1.-raw)*(1.-.85*ena), 1.)); n.xy += crk*.35*vec2(vn(p*90.)-.5, vn(p*90.+7.)-.5); vec3 gn = texture(uN,vUv).rgb*2.-1.; n = normalize(mix(n, normalize(vec3(gn.xy*.9, max(gn.z,.35))), raw));
      float rough = mix(.50, .40, smoothstep(.0,.05,.06-l)) + .16*(fb(p*7.)-.5) + .22*crk + .10*smoothstep(.5,1.4,a.r); o0 = vec4(c, 1.); o1 = vec4(n*.5+.5, clamp(mix(rough,.26,raw),.12,.9)); }`,
    { c0: { value: null }, c1: { value: null }, hb: { value: null }, uN: { value: null }, px: { value: px }, uUnits: { value: new THREE.Vector2(view.w, view.h) }, uWeave: { value: st.weave }, uCrack: { value: st.crack }, uExp: { value: st.exposure }, uLift: { value: st.lift }, uSat: { value: st.saturation }, uWarm: { value: new THREE.Vector3(...st.warm) }, uK: { value: k }, uSeed: { value: st.seed } });

  const keep = () => { const s = { rt: renderer.getRenderTarget(), ac: renderer.autoClear, cp: renderer.clippingPlanes, tm: renderer.toneMapping, en: renderer.shadowMap.enabled, ty: renderer.shadowMap.type, au: renderer.shadowMap.autoUpdate, cs: renderer.outputColorSpace };
    renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true; renderer.autoClear = false; renderer.clippingPlanes = [];
    return () => { renderer.setRenderTarget(s.rt); renderer.autoClear = s.ac; renderer.clippingPlanes = s.cp; renderer.toneMapping = s.tm; renderer.shadowMap.enabled = s.en; renderer.shadowMap.type = s.ty; renderer.shadowMap.autoUpdate = s.au; renderer.outputColorSpace = s.cs; }; };

  // ---------- once: paint the whole set ----------
  { const back = keep();
    blit(plateColor, R.sc); blit(plateNorm, R.sn); makeFlow(R.sc, R.sn, R.flowS); ground.uniforms.uC.value = R.sc.texture; blit(ground, R.paintS);
    LAYERS.forEach((l, i) => { const g = field(W / k, H / k, l.gap, 1000 * st.seed + i), m = strokeMat(l); m.uniforms.uC.value = R.sc.texture; m.uniforms.uN.value = R.sn.texture; m.uniforms.uFlow.value = R.flowS.texture; drawStrokes(g, m, R.paintS); g.dispose(); m.dispose(); });
    R.sc.dispose(); R.flowS.dispose(); back(); }

  // ---------- actors ----------
  const actorLayers = LAYERS.slice(1), actorMats = actorLayers.map(strokeMat), fields = new Map();
  const fieldFor = (ex, ey, seed) => { const id = [ex, ey, seed].join(); if (!fields.has(id)) fields.set(id, actorLayers.map((l, i) => field(ex * 2, ey * 2, l.gap * .92, 7000 + seed * 13 + i))); return fields.get(id); };
  const twins = new Map();
  function normalTwin(src, id) {           // the same surface, writing its shaded normal and an object id instead of light
    const key = src.uuid + ':' + id; let m = twins.get(key); if (m) return m;
    m = src.clone(); m.transparent = false; m.blending = THREE.NoBlending; m.toneMapped = false; const u = { value: id / 255 }, lit = !src.isMeshBasicMaterial, ob = src.onBeforeCompile, ck = src.customProgramCacheKey;
    m.onBeforeCompile = (s, r) => { ob.call(src, s, r); s.uniforms.uOilId = u; s.fragmentShader = 'uniform float uOilId;\n' + s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor = vec4(${lit ? 'normalize(normal)' : 'vec3(0.,0.,1.)'}*.5+.5, uOilId);`); };
    m.customProgramCacheKey = () => 'oilN:' + ck.call(src); twins.set(key, m); return m;
  }
  const tmp = new THREE.Vector3(), noShadow = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); noShadow.needsUpdate = true;
  const clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];           // the canvas is z = 0: whatever has come out belongs to the hall
  const plateMesh = new THREE.Mesh(quad.geometry, plateColor); plateMesh.frustumCulled = false; plateMesh.renderOrder = -1000;

  // fine = a second id for everything of the actor drawn as a decal (eyes, brows, mouth) or marked userData.fine (the leaf); terra = how much of the terracotta ramp; imp, grow, long, jit scale his strokes, calm > 1 = fewer small touches
  // actors: [{ object, id, at: Vector3 (what the strokes are pinned to), roll, ex, ey (half extents in px at 330/unit), seed, raw, reveal, wet, occ: [x,y,z,r], tint }]
  // warp: [{ u, v, r (px), id, dx, dy (wall units), rot }] moves an already painted piece of the set, strokes and all
  function paint({ scene, actors = [], target, key, warp = [], softness = 6 }) {
    const back = keep(), live = actors.filter(a => a.object.visible), any = live.length > 0;
    renderer.clippingPlanes = clip; scene.add(plateMesh); plateMesh.material = plateColor;
    renderer.setRenderTarget(R.gc); renderer.clear(true, true, false); renderer.render(scene, cam);
    renderer.shadowMap.autoUpdate = false; plateMesh.material = plateNorm; const own = [];
    live.forEach(a => a.object.traverse(o => { if (o.isMesh) { own.push([o, o.material]); o.material = Array.isArray(o.material) ? o.material.map(m => normalTwin(m, a.id)) : normalTwin(o.material, a.fine && (o.material.polygonOffset || o.userData.fine) ? a.fine : a.id); } }));
    renderer.setRenderTarget(R.gn); renderer.clear(true, true, false); renderer.render(scene, cam); own.forEach(([o, m]) => { o.material = m; });
    scene.remove(plateMesh); renderer.clippingPlanes = [];
    const map = key?.shadow?.map; SU.uOn.value = any && map ? 1 : 0; SU.uSh.value = map ? map.texture : noShadow; if (map) SU.uShM.value.copy(key.shadow.matrix); SU.uSoft.value = softness;
    for (let i = 0; i < MAXO; i++) { const a = live[i]; if (a?.occ) { SU.uOcc.value[i].set(...a.occ); SU.uTint.value[i].set(...(a.tint || [0, 0, 0])); } else SU.uOcc.value[i].set(0, 0, -99, 0); }
    blit(shadeM, R.gs);
    WC.value = Math.min(WN, warp.length); warp.slice(0, WN).forEach((w, i) => { WU.value[i].set(w.u, w.v, w.r * k, w.id); WO.value[i].set(w.dx / view.w, w.dy / view.h, w.rot || 0, 0); });
    const c = copy.uniforms; c.c0.value = R.paintS.texture[0]; c.c1.value = R.paintS.texture[1]; c.c2.value = R.paintS.texture[2]; c.uS.value = R.gs.texture; c.uSN.value = R.sn.texture; blit(copy, R.paint);
    if (any) {
      makeFlow(R.gc, R.gn, R.flow);
      for (const a of live) {
        const cu = coat.uniforms; cu.uC.value = R.gc.texture; cu.uN.value = R.gn.texture; cu.uId.value = a.id; cu.uRaw.value = a.raw ? 1 : 0; cu.uTerra.value = a.terra || 0; blit(coat, R.paint); if (a.raw && !(a.reveal > 0)) continue;
        tmp.copy(a.at).project(cam); const fs = fieldFor(a.ex, a.ey, a.seed || a.id);
        actorMats.forEach((m, i) => { const u = m.uniforms; u.uC.value = R.gc.texture; u.uN.value = R.gn.texture; u.uFlow.value = R.flow.texture; u.uActor.value = 1; u.uId.value = a.id; u.uPlace.value.set(tmp.x * .5 + .5, tmp.y * .5 + .5, a.ex * k, a.ey * k); u.uRot.value.set(Math.cos(a.roll || 0), Math.sin(a.roll || 0)); u.uReveal.value = a.reveal ?? 2; u.uWet.value = a.wet || 0; u.uTerra.value = a.terra || 0; u.uImp.value = actorLayers[i].imp * st.impasto * (a.imp || 1); u.uW.value = actorLayers[i].w * k * (a.grow || 1); u.uJit.value = actorLayers[i].jit * st.jitter * (a.jit || 1); u.uDetail.value = actorLayers[i].det / st.fine * (a.calm || 1); u.uLen.value = actorLayers[i].len * k * (a.grow || 1) * (a.long || 1); drawStrokes(fs[i], m, R.paint); });
        if (a.fine) { const su = sable.uniforms; su.uC.value = R.gc.texture; su.uN.value = R.gn.texture; su.uId.value = a.fine; blit(sable, R.paint); }
      }
    }
    heightBlur.uniforms.uT.value = R.paint.texture[1]; heightBlur.uniforms.d.value.set(3.2 * k / W, 0); blit(heightBlur, R.hb2); heightBlur.uniforms.uT.value = R.hb2.texture; heightBlur.uniforms.d.value.set(0, 3.2 * k / H); blit(heightBlur, R.hb);
    const f = finish.uniforms; f.c0.value = R.paint.texture[0]; f.c1.value = R.paint.texture[1]; f.hb.value = R.hb.texture; f.uN.value = R.gn.texture; blit(finish, target);
    back();
  }
  return { paint, cam, R, size: [W, H], k };
}

// Loads a baked set (tools/build_still.py). Textures are kept bottom-up like render targets.
export async function loadPlate({ THREE, name, base = new URL('../../assets/oils/', import.meta.url).href }) {
  const load = async (f, near) => { const img = await createImageBitmap(await (await fetch(base + f)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(img); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = near ? THREE.NearestFilter : THREE.LinearFilter; t.needsUpdate = true; return t; };
  const [color, normal, data, key, env] = await Promise.all([load(name + '_color.jpg'), load(name + '_normal.jpg'), load(name + '_data.png', true), load(name + '_key.jpg'), load(name + '_env.jpg')]);
  return { color, normal, data, key, env };
}
// The light around the sitter, for the live actors (image-based fill that matches the baked set).
export function plateEnv({ THREE, renderer, plate }) {
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uE: { value: plate.env } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; uniform sampler2D uE; ${DECODE} void main(){ vec3 d = normalize(vP); gl_FragColor = vec4(dec(texture2D(uE, vec2(atan(d.x,-d.z)/6.2831853+.5, asin(clamp(d.y,-1.,1.))/3.14159265+.5)).rgb), 1.); }` });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(5, 64, 32), m)); const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(s, 0, .1, 20); g.dispose(); return rt.texture;
}
