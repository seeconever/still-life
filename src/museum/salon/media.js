// Fourteen media. A sitter is drawn once as a plain picture (uC) with a data plate (uD: r relief, g metal leaf, b fine detail);
// the medium decides what it is made of: strokes, dots, threads, plaster, glaze, glass, paper. p = wall units inside the picture, y up.
import { NOISE } from '../../paint/print.js';

const COMMON = /* glsl */`precision highp float; in vec2 vUv; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
uniform sampler2D uC,uD,uF; uniform vec2 uS; uniform float uSeed,uPpu; uniform vec4 uK; ${NOISE}
vec4 h4(vec2 p){ vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); } float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
vec2 in01(vec2 p){ return clamp(p/uS,vec2(.004),vec2(.996)); }
vec3 src(vec2 p,float l){ return lin(textureLod(uC,in01(p),l).rgb); } vec3 raw(vec2 p,float l){ return textureLod(uC,in01(p),l).rgb; }
vec4 dat(vec2 p,float l){ return textureLod(uD,in01(p),l); } float lodOf(float w){ return max(0.,log2(w*uPpu)); }
float ang(vec2 p){ vec2 f=texture(uF,in01(p)).rg*2.-1.; return .5*atan(f.y,f.x); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
// distance to the nearest crack of a warped cell pattern
float crack(vec2 p,float sc,float warp){ p+=warp*(vec2(vn(p*sc*1.7),vn(p*sc*1.7+31.))-.5)/sc; vec2 q=p*sc,g=floor(q),f=q-g; float a=9.,b=9.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=vec2(i,j); vec4 r=h4(g+o+uSeed); float d=length(o+r.xy-f); if(d<a){b=a;a=d;} else b=min(b,d); } return (b-a)/sc; }
// one layer of strokes laid along the flow. need = only where the coarser layer misses something
void strokes(vec2 p,float cell,float len,float wid,float need,float wob,float seed,inout vec3 col,inout float h){ vec2 g=floor(p/cell); float l=lodOf(wid*1.1);
 for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 id=g+vec2(i,j); vec4 r=h4(id+seed+uSeed*7.); vec2 c=(id+r.xy)*cell; vec2 d=p-c; if(dot(d,d)>len*len*1.6) continue;
  float a=ang(c)+(r.z-.5)*wob; vec2 q=rot(a)*d; q.y+=(r.w-.5)*q.x*q.x/len*.7; float L=len*(.65+.5*r.w), W=wid*(.7+.6*r.z);
  float br=vn(vec2(q.x*2./len+r.x*40.,q.y*4.2/wid+r.y*40.)); float e=smoothstep(1.,.72,abs(q.y)/(W*(.72+.45*br)))*smoothstep(1.,.62-.45*br,abs(q.x)/L); if(e<.01) continue;
  vec3 s=src(c,l); if(need>0.){ float df=length(sqrt(s)-sqrt(src(c,l+2.4))); e*=max(smoothstep(need,need*2.4,df),smoothstep(.15,.4,dat(c,1.).b)); }
  s*=.88+.24*r.x; s+=(r.y-.5)*.035*vec3(1.,-.1,-.9)*(.3+lum(s)); s*=.93+.14*br; col=mix(col,s,e); h=mix(h,.35+.45*br+.25*smoothstep(.45,.95,abs(q.y)/W)-.2*smoothstep(-.2,1.,q.x/L),e); } }
`;
const M = {
  // uK: stroke scale, relief, crackle, weave
  oil: /* glsl */`float k=uK.x; c=src(p,lodOf(.09*k))*.8; h=.3; strokes(p,.085*k,.17*k,.052*k,0.,.9,3.,c,h); strokes(p,.05*k,.105*k,.028*k,.03,.6,11.,c,h); strokes(p,.024*k,.05*k,.0125*k,.05,.4,23.,c,h);
    float de=smoothstep(.62,.95,dat(p,0.).b); c=mix(c,src(p,0.),de*.9); h=mix(h,.45+.25*lum(raw(p,.5)),de*.75); h*=uK.y; float w=sin(p.x*230.)*sin(p.y*230.); h+=w*.07*uK.w; c*=1.+.05*w*uK.w;
    float cr=crack(p,9.,.7), cw=smoothstep(.0045,.0,cr)*uK.z*smoothstep(.3,.6,vn(p*2.3+5.)); c*=1.-.45*cw; h-=.35*cw; m=dat(p,0.).g*.55; r=mix(.42,.30,vn(p*9.))+.1*h;`,
  fresco: /* glsl */`vec2 q=p+(vec2(vn(p*26.),vn(p*26.+7.))-.5)*.012; c=src(q,.6); float g=fbm(p*13.), f=vn(p*85.); c=mix(c,vec3(lum(c)),.12); c+=(c-lum(c))*.45; c=max(c*c*.35+c*.72,0.); c=mix(c,vec3(.80,.72,.58),.04+.13*smoothstep(.45,.75,g)); c*=.86+.26*f*g+.1*vn(p*3.); float fa=smoothstep(.2,.55,dat(p,2.5).b);
    float k1=crack(p,1.05,1.1), k2=crack(p+3.,3.1,1.3), lose=smoothstep(.67,.70,fbm(p*2.4+uSeed)+.16*smoothstep(.10,.0,k1)-.25*dat(p,2.).b); float a=smoothstep(.011,.003,k1)*(1.-.88*fa), b=smoothstep(.006,.001,k2)*(1.-.5*fa)*smoothstep(.40,.6,vn(p*1.6+2.));
    vec3 pl=vec3(.62,.51,.38)*(.72+.5*fbm(p*20.)); c=mix(c,pl,lose); float rim=smoothstep(.645,.67,fbm(p*2.4+uSeed)+.16*smoothstep(.10,.0,k1)-.25*dat(p,2.).b)*(1.-lose); c=mix(c,vec3(.86,.80,.68),rim*.55); c*=1.-.82*max(a,b*.7);
    h=.6+.22*g+.12*f-.55*lose-.9*a-.5*b; m=dat(p,0.).g*(1.-lose)*.8; r=.93-.55*m;`,
  tapestry: /* glsl */`float rib=.027, u=p.x/rib, i=floor(u), sl=.052, v=p.y/sl+.5*mod(i,2.)+h1(vec2(i,3.))*.25, j=floor(v); vec2 ce=vec2((i+.5)*rib,(j+.5-.5*mod(i,2.)-h1(vec2(i,3.))*.25)*sl); vec4 rr=h4(vec2(i,j)); 
    vec3 s=src(ce,lodOf(.022)); s=floor(sqrt(s)*11.+.5+(rr.x-.5)*.7)/11.; s*=s; float ax=fract(u)*2.-1., ay=fract(v)*2.-1.; float tw=sin((ax*1.3+p.y/rib*2.2)*3.14159); float hh=sqrt(max(0.,1.-ax*ax))*(1.-.35*ay*ay*ay*ay); c=s*(.55+.55*hh)*(.86+.24*rr.y)*(.93+.09*tw); h=hh*.8+.06*tw;
    float de=smoothstep(.25,.5,dat(p,0.).b); if(de>.01){ vec3 c2=src(p,2.)*.8; float h2=.5; strokes(p,.021,.06,.0105,0.,.35,5.,c2,h2); float ey=smoothstep(.75,.97,dat(p,0.).b); c2=mix(c2,src(p,0.),ey*.85); c=mix(c,c2,de); h=mix(h,.55+h2,de); }
    float fade=.86+.3*fbm(p*1.3+4.); c=mix(c,vec3(lum(c))*vec3(1.1,1.,.8),.16)*fade; m=dat(p,1.).g*.75*(.4+.6*hh); r=.95-.55*m;`,
  vellum: /* glsl */`c=src(p+(vec2(vn(p*40.),vn(p*40.+5.))-.5)*.006,0.); vec4 d=dat(p,0.); float ve=smoothstep(.06,.0,abs(fbm(p*2.2+3.)-.5)), fo=smoothstep(.75,.9,vn(p*46.))*smoothstep(.45,.7,vn(p*2.)); float li=smoothstep(.25,.7,lum(sqrt(c))); c*=mix(1.,.90+.12*fbm(p*7.),li)*(1.-.10*ve*li)*(1.-.12*fo*li);
    float worn=smoothstep(.60,.72,fbm(p*9.+8.)); m=d.g*(1.-worn*.7); vec3 go=vec3(1.0,.66,.22)*(.85+.3*vn(p*18.)); c=mix(c,go,m*.9); c=mix(c,vec3(.45,.12,.06),d.g*worn*.6); h=.35+.12*fbm(p*5.)+.05*vn(p*70.)+d.g*.55-.1*worn*d.g+.25*d.r+.12*sin(p.y*2.4+vn(p)*3.); r=mix(.82,.17+.12*vn(p*30.),m);`,
  dots: /* glsl */`c=vec3(.80,.73,.58)*(.8+.2*vn(p*60.)); h=.1+.08*vn(p*90.); for(int L=0;L<4;L++){ float ce=L==0?.036:L==1?.030:.025; vec2 q=rot(float(L)*.7+.3)*p, g=floor(q/ce); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 id=g+vec2(i,j); vec4 rr=h4(id+float(L)*17.+uSeed); vec2 cc=(id+.5+(rr.xy-.5)*.8)*ce, d=q-cc; vec2 wp=transpose(rot(float(L)*.7+.3))*cc; 
      float R=ce*(.50+.20*rr.z)*(L==3?.8:1.); float a=rr.w*6.28; d=rot(a)*d; d.x*=.82; float e=smoothstep(R,R*.72,length(d)*(1.+.18*(vn(d*200.+rr.xy*9.)-.5))); if(e<.01) continue; vec3 s=sqrt(src(wp,lodOf(.018))); float l=lum(s); 
      vec3 dv=L==0?vec3(0.):rr.z<.24?vec3(.22,.05,-.24):rr.z<.46?vec3(-.20,-.04,.26):rr.z<.62?vec3(-.10,.16,-.08):rr.z<.74?vec3(.20,-.12,.14):vec3(0.); s+=dv*(.35+.65*l)*(1.-.7*dat(wp,1.).b); s+=(s-l)*.28; s*=.92+.18*rr.x; s=clamp(s,0.,1.); c=mix(c,s*s,e*.96); h=mix(h,.35+.5*sqrt(max(0.,1.-dot(d,d)/(R*R))),e); } }
    float ey=smoothstep(.8,.97,dat(p,0.).b); c=mix(c,src(p,0.),ey*.8); m=0.; r=.5+.2*vn(p*20.);`,
  cubist: /* glsl */`c=src(p,lodOf(.03))*.86; h=.3; strokes(p,.052,.075,.026,0.,.5,3.,c,h); strokes(p,.026,.045,.012,.05,.4,13.,c,h); vec3 s=src(p,0.); vec4 d=dat(p,0.); float gr=vn(p*130.)*.6+vn(p*60.)*.4; c=mix(c,s,.45+.45*smoothstep(.6,.95,d.b)); c*=.86+.26*gr; h=h*.6+.45*gr*(1.-d.b)+d.r*.9; 
    float cr=smoothstep(.004,.0,crack(p,7.,.5)); c*=1.-.3*cr*(1.-d.b); m=0.; r=.78-.2*gr;`,
  paint: /* glsl */`c=src(p,0.); h=.5; m=0.; r=.8;`,
  botanic: /* glsl */`vec2 w=(vec2(fbm(p*18.),fbm(p*18.+9.))-.5)*.016; vec3 pap=vec3(.80,.71,.53); vec3 s=raw(p+w*(1.-dat(p,0.).b),.0), b=raw(p,3.); float gr=fbm(p*48.), too=vn(p*110.)*.6+vn(p*55.+4.)*.4; float ink=1.-lum(s), e=clamp((1.-lum(s))-(1.-lum(b)),0.,1.); c=lin(s); c*=1.-.35*e; c*=mix(1.,.80+.42*gr,smoothstep(.12,.5,ink)*(1.-dat(p,0.).b)); 
    float fox=smoothstep(.70,.80,vn(p*5.+uSeed)*.6+vn(p*17.)*.4); c*=mix(vec3(1.),vec3(.86,.70,.48),fox*.8); float ed=min(min(p.x,uS.x-p.x),min(p.y,uS.y-p.y)); c*=mix(vec3(.80,.66,.46),vec3(1.),smoothstep(-.05,.35,ed+.12*(fbm(p*4.)-.5))); c*=.94+.1*too; h=.5+.24*too-.5*dat(p,0.).r+.05*gr; m=0.; r=.92;`,
  delft: /* glsl */`vec2 n=vec2(uK.x,uK.y), t=uS/n, id=floor(p/t), f=p-(id+.5)*t; vec4 rr=h4(id+uSeed); f=rot((rr.x-.5)*.022)*f; vec2 hf=t*.5-.012; vec2 q=abs(f)-hf+.014; float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-.014; sd+=.004*(vn(p*40.)-.5);
    vec2 cn=abs(f)-hf; float chip=smoothstep(.0,.012,.055*rr.y*step(.45,rr.z)-length(cn)+.02*(vn(p*60.)-.5)); float in_=smoothstep(.004,-.003,sd); vec2 pj=p+(rr.zw-.5)*.012; float k=1.-lum(raw(pj,.4)), kb=1.-lum(raw(pj,2.6)); k=mix(k,kb,.32); k=clamp((k-.06)*1.12,0.,1.); 
    vec3 tin=vec3(.80,.83,.80)*(.93+.1*rr.w)*(.95+.08*vn(p*4.)); vec3 blu=mix(vec3(.30,.44,.68),vec3(.012,.035,.17),smoothstep(.15,.95,k)); c=mix(tin,blu,smoothstep(.02,.42,k)); c*=1.+.16*(vn(p*34.)-.5)*k; vec3 os=raw(pj,.2); float org=smoothstep(.22,.42,os.r-os.b)*smoothstep(.3,.5,os.r); c=mix(c,vec3(.86,.29,.045)*(.6+.6*lum(os)),org);
    float cz=smoothstep(.0022,.0004,crack(p,11.,.4)); c*=1.-.20*cz; float pin=smoothstep(.93,.97,vn(p*31.)); c=mix(c,vec3(.36,.18,.10),pin*.6*in_); c=mix(c,vec3(.52,.23,.12)*(.7+.5*vn(p*70.)),chip); c=mix(vec3(.30,.26,.21)*(.6+.6*vn(p*80.)),c,in_);
    h=mix(.0,.75-1.4*smoothstep(-.035,.0,sd)*.3,in_)+(f.x*(rr.x-.5)+f.y*(rr.y-.5))*1.5-.3*chip+.10*vn(p*5.)-.04*cz+.05*k; m=0.; r=mix(.95,.10+.10*vn(p*8.)+.5*chip,in_);`,
  papercut: /* glsl */`vec4 d=dat(p,0.); c=src(p,0.); float sh=0.; vec3 me=raw(p,0.); float L=uK.x; for(int i=1;i<=7;i++){ float s=float(i)*.0085; vec2 o=vec2(-.62,.80)*s; float hd=dat(p+o,.8).r-d.r; float dk=smoothstep(.2,.06,lum(raw(p+o,.6)))*smoothstep(.12,.3,lum(me)); sh=max(sh,max(smoothstep(.02,.12,hd-s*.9),dk*.9)*(1.-float(i)/9.)); }
    c*=1.-.62*sh; float fi=vn(p*vec2(160.,40.))*.5+vn(p*vec2(44.,150.))*.5; c*=.88+.2*fi; h=d.r*3.2+(1.-smoothstep(.06,.2,lum(me)))*.8+.14*fi; m=d.g; r=.92-.6*m;`,
  inkwash: /* glsl */`vec2 w=(vec2(fbm(p*22.),fbm(p*22.+5.))-.5); float de=dat(p,0.).b; vec3 a=raw(p+w*.020*(1.-de),.3), b=raw(p+w*.05,2.4), b2=raw(p+w*.1,4.); float k=1.-lum(a), kb=1.-lum(b), k2=1.-lum(b2); float ed=clamp(k-kb,0.,1.), fib=vn(p*vec2(200.,24.))*.55+vn(p*vec2(30.,190.))*.45; float dry=smoothstep(.25,.62,fib+k*.45); float I=mix(k*mix(dry,1.,.55),k,de); I=max(I,(kb*.42+k2*.18)*(1.-de))+ed*.25; I*=.86+.28*fbm(p*9.); 
    vec3 pap=vec3(.76,.68,.51)*(.90+.12*fib)*(.9+.2*fbm(p*1.6)); vec3 ch=a/max(lum(a),.05); vec3 ik=mix(vec3(.12,.125,.13),vec3(.012,.011,.014),smoothstep(.4,1.,k)); c=mix(pap,ik,clamp(I*1.04-.03,0.,1.)); float sat=max(max(a.r,a.g),a.b)-min(min(a.r,a.g),a.b); c=mix(c,lin(a)*(.8+.3*fib),smoothstep(.28,.45,sat)); h=.4+.22*fib+.1*fbm(p*4.); m=0.; r=.94;`,
  charcoal: /* glsl */`float a0=ang(p); float too=vn(p*150.)*.45+vn(p*74.)*.35+(.5+.5*sin(p.x*150.))*.12+(.5+.5*sin(p.y*22.))*.08; vec3 s=raw(p,0.), b=raw(p+(vn(p*9.)-.5)*.05,3.2); float l=lum(s), lb=lum(b); vec3 pap=vec3(.50,.42,.31)*(.88+.18*vn(p*48.))*(.92+.16*fbm(p*2.)); float P=.62; 
    float da=clamp((P-l)/P,0.,1.), db=clamp((P-lb)/P,0.,1.); vec2 q=rot(.72)*p; float ha=vn(vec2(q.x*7.,q.y*62.)+3.); float cov=smoothstep(too-.18,too+.22,da*1.25+(ha-.5)*.55*smoothstep(.05,.3,da)-.04*(1.-da)); float smu=db*.62; float de=dat(p,0.).b; float K=max(cov*smoothstep(.03,.14,da),smu*.8); K=mix(K,max(K,da),smoothstep(.6,.95,de)); float sat=s.r-s.b; vec3 pig=mix(vec3(.030,.027,.026),vec3(.50,.115,.040),smoothstep(.16,.34,sat)); c=mix(pap,pig,clamp(K,0.,1.)*.95); 
    float wa=clamp((l-P-.08)/(1.-P-.08),0.,1.); c=mix(c,vec3(.86,.82,.74),smoothstep(too-.1,too+.25,wa*1.3)*step(.02,wa)); h=.4+.35*too+.12*K; m=0.; r=.96;`,
  glass: /* glsl */`vec3 s=raw(p,0.); vec4 d=dat(p,0.); float l=max(s.r,max(s.g,s.b)); float ld=smoothstep(.17,.09,l)*(1.-smoothstep(.3,.6,d.b)); float lb=smoothstep(.24,.12,max(raw(p,1.6).r,max(raw(p,1.6).g,raw(p,1.6).b)))*(1.-smoothstep(.3,.6,d.b)); vec4 pc=h4(floor(s.rg*24.)+floor(s.b*24.)*3.1); float st=fbm(vec2(p.x*3.+pc.x*20.,p.y*16.)+pc.y*9.), bu=smoothstep(.86,.95,vn(p*58.+pc.z*30.)), rp=vn(p*11.+pc.w*20.)+.5*vn(p*24.); 
    c=lin(s); c+=(c-lum(c))*.12; c=max(c,0.); c*=.62+.95*st; c+=c*bu*.5; vec2 e=uS*.5-abs(p-uS*.5); float glow=.75+.85*exp(-dot((p-uS*vec2(.5,.56))/uS*2.,(p-uS*vec2(.5,.56))/uS*2.)*1.1); c*=glow*1.2; c=c/(1.+.30*max(c.r,max(c.g,c.b))); c*=1.-.45*lb; float so=vn(p*36.); c=mix(c,vec3(.115,.112,.115)*(.6+.8*so),ld); h=mix(.25+.30*rp*.5+.1*st,.95+.12*so,ld); h+=lb*.25*(1.-ld); m=ld*.75; r=mix(.07+.08*st,.42,ld);`,
};
export const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export const paintFS = (k) => COMMON + `void main(){ vec2 p=vUv*uS; vec3 c=vec3(0.); float h=0.,m=0.,r=.8; ${M[k]} oA=vec4(max(c,0.),h); oB=vec4(clamp(m,0.,1.),clamp(r,.05,1.),0.,1.); }`;
// second pass: relief to normal
export const RELIEF_FS = `precision highp float; precision highp sampler2D; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; uniform sampler2D a,b; uniform float uR; in vec2 vUv;
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 A=texelFetch(a,i,0),B=texelFetch(b,i,0); float x=texelFetch(a,i+ivec2(1,0),0).a-texelFetch(a,i-ivec2(1,0),0).a, y=texelFetch(a,i+ivec2(0,1),0).a-texelFetch(a,i-ivec2(0,1),0).a; vec3 n=normalize(vec3(-x*uR,-y*uR,1.)); oA=vec4(A.rgb,1.); oB=vec4(n.xy*.5+.5,B.r,B.g); }`;
// once per picture: which way the brush would travel (along the shapes, drifting where nothing happens)
export const FLOW_FS = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform vec2 uS; uniform float uSeed,uPpu; ${NOISE}
float L(vec2 p){ return dot(textureLod(uC,clamp(p/uS,.004,.996),log2(.03*uPpu)).rgb,vec3(.3,.59,.11)); }
void main(){ vec2 p=vUv*uS, T=vec2(0.); float e=.02; for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){ vec2 q=p+vec2(i,j)*.022; float gx=L(q+vec2(e,0.))-L(q-vec2(e,0.)),gy=L(q+vec2(0.,e))-L(q-vec2(0.,e)); T+=vec2(gx*gx-gy*gy,2.*gx*gy)*exp(-float(i*i+j*j)*.12); }
 T=-T; float a=(fbm(p*.9+uSeed)-.5)*7.; vec2 D=vec2(cos(a),sin(a)); float k=length(T); T=mix(D,T/max(k,1e-6),smoothstep(.0008,.01,k)); o=vec4(normalize(T+1e-5)*.5+.5,0.,1.); }`;
