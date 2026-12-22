// Shared shader pieces of Clawd and the orange: noise, body deformation (cheeks, belly), clipping at the canvas plane, bump from a height.
import { Matrix4, Vector3, Vector4 } from 'three';
export const NOISE = /* glsl */`
float h11(float n){ return fract(sin(n*127.1+311.7)*43758.5453); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3)*.08; }
vec4 worleyG(vec3 p){ vec3 i=floor(p),f=fract(p),g0=vec3(0.); float a=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),o=f-g-h33(i+g)*.9; float d=dot(o,o); if(d<a){a=d;g0=o;} } a=sqrt(a); return vec4(g0/max(a,1e-4),a); }
vec2 worley(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),o=g+h33(i+g)*.9-f; float d=dot(o,o); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(vec2(a,b)); }
`;
// two round cheeks blow out on the face beside the mouth, a wave rolls across the belly while it growls. p = body space (body centre = 0, units = body width)
export const DEFORM = /* glsl */`
uniform vec2 uCheek; uniform float uBelly, uTime; uniform mat4 uBody, uBodyInv; uniform vec3 uElbow[2], uHand[2];
float cheekW(vec2 p, float s){ vec2 d=(p-vec2(s*.222,-.120))/vec2(.142,.122); float r=dot(d,d); return r<1.?pow(1.-r,.74)*smoothstep(1.,.50,r):0.; }
vec3 deform(vec3 p){
  float f=smoothstep(.12,.24,p.z), l=cheekW(p.xy,-1.)*uCheek.x*f, r=cheekW(p.xy,1.)*uCheek.y*f; p.z+=(l+r)*.088; p.y-=(l+r)*.006;
  float e=(p.y+.215)/.085, b=exp(-e*e)*(1.-smoothstep(.24,.37,abs(p.x)))*f*uBelly;
  p.z+=b*(.020+.046*sin(p.x*21.-uTime*25.)); p.y+=b*.012*cos(p.x*21.-uTime*25.);
  return p;
}
uniform vec4 uWin; uniform float uCover;                                      // tesserae: see TILE_WINDOWS in acting.js
float tileG(vec3 p, float r){ return clamp(.74*(p.y+.52)/.89+.08*(p.x+.66)/1.32+.18*r,0.,1.); }
float tOn(float g){ return mix(uWin.x,uWin.y,g); } float tOff(float g){ return mix(uWin.z,uWin.w,1.-g); }
float covered(vec3 p){ if(uCover>=0.) return uCover; float g=tileG(p,.5); return smoothstep(-.02,.04,uTime-tOn(g))*(1.-smoothstep(-.03,.02,uTime-tOff(g))); }
// z of the resting front surface, so that brows and eyes follow the rounded edge too
float skinZ(vec2 p){ vec2 q=max(abs(p)-vec2(.325,.195),0.); return .105+sqrt(max(.030625-dot(q,q),0.)); }
vec3 deformN(vec3 p, vec3 n){ if(uCheek.x+uCheek.y+uBelly<.001||n.z<.05) return n; vec3 a=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))), b=cross(n,a); const float e=.009; vec3 o=deform(p); return normalize(cross(deform(p+a*e)-o,deform(p+b*e)-o)); }
`;
// Bump from a height H(p) in object space, sampled (no screen derivatives: those turn blocky on fine grain).
// An arm is a soft tube along a curve shoulder -> elbow -> hand; the round end keeps its shape however far the paint stretches.
const ARM = (i, side) => /* glsl */`
vec3 aC, aX, aY, aZ; float aR, aSt;
float tileLen(float ex){ return ex>.5 ? clamp((aSt-1.)*.6,0.,1.)*max(aSt/3.,1.) : max(aSt/3.,1.); }   // spare rows, see spareRows in looks.js
void armFrame(vec3 p){ vec3 B=uElbow[${i}], C=uHand[${i}]; float L=max(.5*(length(B)+length(C-B)+length(C)),.08), x=${side}.*p.x+.1, cap=.07, s=x<.2-cap?x/(.2-cap)*(L-cap):L-(.2-x), u=s/L, q=min(u,1.); aSt=x<.2-cap?(L-cap)/(.2-cap):1.;
  aC=2.*q*(1.-q)*B+q*q*C; vec3 T=normalize(2.*(1.-q)*B+2.*q*(C-B)); aC+=T*(u-q)*L; aX=T*${side}.; aY=normalize(vec3(0,1,0)-T*T.y); aZ=cross(aX,aY); aR=mix(1.,pow(clamp(L/.2,.6,2.6),-.24),smoothstep(0.,.35,u)); }
vec3 armDir(vec3 d){ return aX*d.x+aY*d.y+aZ*d.z; }
vec3 armPos(vec3 p){ return aC+(aY*p.y+aZ*p.z)*aR; }
`;
export const BUMP = (h) => /* glsl */`
uniform mat3 normalMatrix;
${h ? `float H(vec3 p){ ${h} }
vec3 bumpO(vec3 n, vec3 on, vec3 p, float e){ float h=H(p); vec3 g=vec3(H(p+vec3(e,0,0))-h,H(p+vec3(0,e,0))-h,H(p+vec3(0,0,e))-h)/e; vec3 N=normalize(on); g-=dot(g,N)*N; return normalize(n*length(normalMatrix*N)-normalMatrix*g); }` : ''}
`;
const FACE = '{ vec3 q = (uBodyInv * modelMatrix * vec4(transformed, 1.)).xyz, k = vec3(q.xy, .28), d = deform(k) - k; d.z += skinZ(q.xy) - .28; transformed += inverse(mat3(modelMatrix)) * (mat3(uBody) * d); }';
/**
 * Patch a built-in material. o.body: vertices are in body space and get deform(). o.vert / o.color / o.normal / o.rough: extra glsl.
 * o.face: a face part, it rides on the deformed skin. o.arm = 1 | 2: left or right arm, bent along its curve.
 * Every patched material is clipped at the canvas plane by uClip (+1 keeps z > 0, -1 keeps z < 0, 0 keeps all).
 */
export function patch(mat, U, o = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    const body = o.body ? 1 : 0, arm = o.arm || 0;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${NOISE}${DEFORM}${arm ? ARM(arm - 1, arm === 1 ? '-1' : '1') : ''}\nvarying float vWZ; varying vec3 vO, vON, vFN; varying float vCv;\n${o.vdecl || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${body && !o.inst ? 'objectNormal = deformN(position, objectNormal);' : ''}\n${arm && !o.inst ? 'armFrame(position); objectNormal = armDir(objectNormal);' : ''}\n${o.vnormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO = position; vON = vFN = normal; vCv = ${o.part && !o.inst ? `covered(position + vec3(${o.part.map(q => q.toFixed(3)).join(',')}))` : '0.'};\n${body && !o.inst ? 'transformed = deform(transformed);' : ''}\n${arm && !o.inst ? 'armFrame(position); vFN = armDir(normal);' : ''}\n${o.vert || ''}\n${arm && !o.inst ? 'transformed = armPos(transformed);' : ''}\n${o.face ? FACE : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 wq = vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq = instanceMatrix*wq;\n#endif\n vWZ = (modelMatrix*wq).z; }\n${o.vend || ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uClip, uTime, uBlush, uPuff; float puffAt(vec3 p){ vec2 d=(vec2(abs(p.x),p.y)-vec2(.222,-.120))/vec2(.142,.122); return step(.12,p.z)*smoothstep(1.,.3,dot(d,d)); } varying float vWZ; varying vec3 vO, vON, vFN; varying float vCv;\n${o.fdecl || ''}\n${BUMP(o.height)}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (uClip * vWZ < -.0005 * abs(uClip)) discard;\n${o.discard || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal || ''}`)
      .replace('#include <opaque_fragment>', `${o.out || ''}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'clawd:' + (o.key || '') + (o.part || '');
  return mat;
}
export const uniforms = () => ({ uCheek: { value: null }, uBelly: { value: 0 }, uTime: { value: 0 }, uClip: { value: 0 }, uBlush: { value: 0 }, uPuff: { value: 0 }, uWin: { value: new Vector4(90, 90.1, 99, 99.1) }, uCover: { value: -1 },
  uBody: { value: new Matrix4() }, uBodyInv: { value: new Matrix4() }, uElbow: { value: [new Vector3(-0.1, 0, 0), new Vector3(0.1, 0, 0)] }, uHand: { value: [new Vector3(-0.2, 0, 0), new Vector3(0.2, 0, 0)] } });
