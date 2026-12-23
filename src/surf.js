// Поверхности мира считаются на видеокарте: высоты → нормали, затенение щелей, цвет, износ.
// Одна поверхность = две текстуры: (цвет + шероховатость) и (нормаль + высота + затенение)
import * as THREE from 'three';
import { E } from './engine.js';

const LIB = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
in vec2 v; out vec4 O; uniform sampler2D uH; uniform float uSize;
uvec3 pcg(uvec3 p){ p=p*1664525u+1013904223u; p.x+=p.y*p.z; p.y+=p.z*p.x; p.z+=p.x*p.y; p^=p>>16u; p.x+=p.y*p.z; p.y+=p.z*p.x; p.z+=p.x*p.y; return p; }
int md(int a,int n){ return ((a%n)+n)%n; }
vec3 h3(ivec2 p,int s){ return vec3(pcg(uvec3(uint(p.x+7919),uint(p.y+104729),uint(s+31))))/4294967295.; }
vec3 hp(ivec2 p,ivec2 n,int s){ return h3(ivec2(md(p.x,n.x),md(p.y,n.y)),s); }
float vn(vec2 p,ivec2 n,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hp(i,n,s).x,hp(i+ivec2(1,0),n,s).x,f.x),mix(hp(i+ivec2(0,1),n,s).x,hp(i+ivec2(1,1),n,s).x,f.x),f.y); }
float fb(vec2 u,ivec2 f,int o,int s){ float a=.5,r=0.,w=0.; for(int i=0;i<o;i++){ r+=a*vn(u*vec2(f),f,s+i*17); w+=a; a*=.5; f*=2; } return r/w; }
float fb(vec2 u,int f,int o,int s){ return fb(u,ivec2(f),o,s); }
// ячейки: x расстояние до центра, y расстояние до границы, zw случайные числа ячейки
vec4 vor(vec2 u,int f,int s){ vec2 p=u*float(f); ivec2 n=ivec2(floor(p)); vec2 q=fract(p),mr=vec2(0.); ivec2 mg=ivec2(0); float md1=9.; vec3 id=vec3(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ ivec2 g=ivec2(i,j); vec3 r=hp(n+g,ivec2(f),s); vec2 d=vec2(g)+.1+.8*r.xy-q; float l=dot(d,d); if(l<md1){ md1=l; mr=d; mg=g; id=r; } }
  float e=9.; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ ivec2 g=mg+ivec2(i,j); vec2 d=vec2(g)+.1+.8*hp(n+g,ivec2(f),s).xy-q; if(dot(mr-d,mr-d)>1e-5) e=min(e,dot(.5*(mr+d),normalize(d-mr))); }
  return vec4(sqrt(md1),e,id.z,fract(id.x*7.3+id.y*3.1)); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
struct Bk{ float d; vec3 id; vec2 p,h; };
float jy(int r,int rows,int s){ return float(r)+(hp(ivec2(0,r),ivec2(1,rows),s+3).x-.5)*.36; }
float jx(int c,int r,int cols,int rows,float irr,int s){ return float(c)+(hp(ivec2(c,r),ivec2(cols,rows),s+7).x-.5)*irr; }
Bk brick(vec2 u,int cols,int rows,float irr,float split,int s){ Bk b; float y=u.y*float(rows); int r=int(floor(y));
  if(y<jy(r,rows,s)) r--; else if(y>jy(r+1,rows,s)) r++; float y0=jy(r,rows,s),y1=jy(r+1,rows,s);
  float x=u.x*float(cols)+float(md(r,2))*.5+h3(ivec2(md(r,rows),5),s).x*.4; int c=int(floor(x));
  if(x<jx(c,r,cols,rows,irr,s)) c--; else if(x>=jx(c+1,r,cols,rows,irr,s)) c++; float x0=jx(c,r,cols,rows,irr,s),x1=jx(c+1,r,cols,rows,irr,s); b.id=hp(ivec2(c,r),ivec2(cols,rows),s+11);
  vec2 a=vec2(x0/float(cols),y0/float(rows)),z=vec2(x1/float(cols),y1/float(rows)),q=vec2(x/float(cols),u.y);
  if(b.id.z<split){ float m=mix(a.x,z.x,.38+.24*b.id.x); if(q.x<m) z.x=m; else { a.x=m; b.id=fract(b.id*5.7+.31); } }
  b.p=q-.5*(a+z); b.h=.5*(z-a); vec2 k=abs(b.p)-b.h+.012; b.d=.012-(length(max(k,0.))+min(max(k.x,k.y),0.)); return b; }
float dome(float d,float r){ return sqrt(max(0.,1.-d*d/(r*r))); }
`;

// Высоты. Возвращают (высота 0..1, случайное число камня, маска камня, доп. канал)
const HGT = {
  slabs: `vec4 H(vec2 u){ vec2 w=u+(vec2(fb(u,6,3,1),fb(u,6,3,2))-.5)*.014; Bk b=brick(w,COLS,ROWS,.5,.16,SEED);
    float br=fb(u,9,6,3),fi=fb(u,70,4,4),d=b.d-fb(u,34,3,5)*.0055; vec4 V=vor(u+(vec2(fb(u,24,2,9),fb(u,24,2,10))-.5)*.02,24,7);
    float e=smoothstep(-.0005,.0052,d),rl=smoothstep(.0,.022,d), sh=(1.-smoothstep(-.001,.003,d-.026*pow(V.z,2.6)))*smoothstep(.55,.8,V.w);
    vec2 q=rot(floor(b.id.z*4.)*.785+.4)*b.p; float cz=vn(q*vec2(210.,20.)+b.id.xy*90.,ivec2(9999),21)*.6+vn(q*vec2(90.,9.)+b.id.yx*50.,ivec2(9999),22)*.4;
    vec2 pw=u+(vec2(fb(u,40,2,35),fb(u,40,2,36))-.5)*.02; vec4 P=vor(pw,40,31),P2=vor(pw,110,33); float pit=(1.-smoothstep(.04,.1+.3*P.w,P.x))*step(.86,P.z)*.45+(1.-smoothstep(.1,.4,P2.x))*step(.8,P2.z)*.3;
    vec2 cw=u+(vec2(fb(u,14,4,41),fb(u,14,4,42))-.5)*.05; vec4 C=vor(cw,3,43); float cm=smoothstep(.5,.62,fb(u,4,3,44)),cr=(1.-smoothstep(.0,.022,C.y))*cm; vec4 C2=vor(cw,8,45); cr=max(cr,.6*(1.-smoothstep(.0,.03,C2.y))*smoothstep(.56,.68,fb(u,5,3,46)));
    float tl=dot(b.p/b.h,b.id.xy-.5)*.09, st=.60+.17*b.id.x+tl+(br-.5)*.26+(cz-.5)*.05*(.4+b.id.y)+(fi-.5)*.055-pit*.10-sh*(.17+.12*V.w)-cr*.34-(1.-rl)*.07;
    vec4 G=vor(u,64,51); float gr=.16+fb(u,30,3,52)*.12+dome(G.x,.42)*step(.45,G.z)*.13;
    return vec4(mix(gr,max(gr,st),e),b.id.x,e,max(cr,sh*.4)); }`,
  walls: `vec4 H(vec2 u){ vec2 w=u+(vec2(fb(u,7,4,1),fb(u,7,4,2))-.5)*.022; Bk b=brick(w,COLS,ROWS,.6,.22,SEED);
    float br=fb(u,10,6,3),fi=fb(u,60,4,4),d=b.d-fb(u,26,4,5)*.011; vec4 V=vor(u+(vec2(fb(u,18,3,9),fb(u,18,3,10))-.5)*.035,15,7),V2=vor(u+(vec2(fb(u,30,2,11),fb(u,30,2,12))-.5)*.02,34,8);
    float e=smoothstep(-.001,.007,d),rl=smoothstep(.0,.03,d),sh=(1.-smoothstep(-.001,.004,d-.045*pow(V.z,2.2)))*smoothstep(.35,.7,V.w);
    float fc=(V.z-.5)*.13+(V2.z-.5)*.06, sr=fb(u,ivec2(5,46),4,13); float lay=abs(fract(sr*3.+b.id.x)-.5)*.10;
    vec4 P=vor(u+(vec2(fb(u,40,2,35),fb(u,40,2,36))-.5)*.02,44,31); float pit=(1.-smoothstep(.04,.12+.3*P.w,P.x))*step(.84,P.z);
    vec2 cw=u+(vec2(fb(u,12,4,41),fb(u,12,4,42))-.5)*.07; vec4 C=vor(cw,4,43); float cr=(1.-smoothstep(.0,.03,C.y))*smoothstep(.52,.64,fb(u,4,3,44));
    float tl=dot(b.p/b.h,b.id.yz-.5)*.12, st=.54+.24*b.id.x+tl+fc*(.4+b.id.y)+(br-.5)*.3+lay*(b.id.y)+(fi-.5)*.07-pit*.08-sh*.24-cr*.3-(1.-rl)*.12;
    vec4 G=vor(u,58,51); float gr=.13+fb(u,26,4,52)*.16+dome(G.x,.4)*step(.5,G.z)*.10;
    return vec4(mix(gr,max(gr,st),e),b.id.x,e,max(cr,sh*.4)); }`,
  basalt: `vec4 H(vec2 u){ vec2 w=u+(vec2(fb(u,7,5,1),fb(u,7,5,2))-.5)*.07; vec4 V=vor(w,5,SEED),V2=vor(w+(vec2(fb(u,20,3,3),fb(u,20,3,4))-.5)*.02,14,SEED+2);
    float br=fb(u,9,6,5),fi=fb(u,64,4,6),rp=abs(fract(fb(w,ivec2(4,7),4,8)*9.)-.5)*2.,e=smoothstep(.01,.085,V.y-.03*(fi-.3)),rl=smoothstep(.05,.3,V.y); vec4 P=vor(u,56,9); float pit=(1.-smoothstep(.12,.42,P.x))*step(.5,P.z),c2=(1.-smoothstep(.0,.06,V2.y))*smoothstep(.4,.6,fb(u,6,3,10));
    float st=.52+.26*V.z+(br-.5)*.34+rp*.055*V.w+(fi-.5)*.07-pit*.09-c2*.17-(1.-rl)*.12;
    return vec4(mix(.08+br*.12,st,e),V.z,e,V.y); }`,
  dirt: `vec4 H(vec2 u){ vec2 w=u+(vec2(fb(u,8,4,1),fb(u,8,4,2))-.5)*.05; float br=fb(u,4,6,3),fi=fb(u,48,5,4); vec4 A=vor(w,17,5),B=vor(w,38,6),D=vor(u,92,7);
    float pm=smoothstep(.42,.62,fb(u,5,3,8)); float a=dome(A.x,.26+.2*A.w)*step(.82-.2*pm,A.z),b=dome(B.x,.44)*step(.74-.3*pm,B.z),c=dome(D.x,.44)*step(.5,D.z);
    vec4 C=vor(w,9,9); float cr=(1.-smoothstep(.0,.05,C.y))*smoothstep(.5,.66,fb(u,3,3,10));
    float so=.28+(br-.5)*.4+(fi-.5)*.2-cr*.13,h=max(so,max(max(a*.5+.12*A.w+br*.12,b*.24+.24*br+.10)*step(.001,a+b),c*.09+so));
    return vec4(h,a>.0?A.w:B.w,step(so+.002,h)*step(.001,a+b),cr); }`,
};

// Цвет: h высота, X=(номер, камень, доп), ao щели, ed выступы; пишет c и ro
const COL = {
  slabs: `float m1=fb(u,5,5,61),m2=fb(u,26,4,62),sp=vn(u*420.,ivec2(420),63); vec3 st=BASE*mix(.66,1.22,X.x)*mix(vec3(1.05,.99,.9),vec3(.93,.99,1.07),fract(X.x*7.7));
    st*=.62+.5*m1+.34*m2; st*=.86+.28*sp; float vein=(1.-smoothstep(.0,.02,abs(fb(u,8,5,64)-.5)))*step(.55,fract(X.x*3.3)); st=mix(st,st*1.5+.03,vein*.45);
    st=mix(st,vec3(dot(st,vec3(.33)))*vec3(1.12,1.02,.86),.35*smoothstep(.5,.75,fb(u,7,4,65))); st*=1.+ed*1.1; st*=1.-X.z*.55; vec3 gr=GROUT*(.6+m2*.9);
    c=mix(gr,st,X.y); c=mix(c,c*vec3(.42,.36,.30),(1.-ao)*.85); ro=mix(.95,.88-.26*smoothstep(.35,.7,m1)*smoothstep(.4,.9,h)-ed*.1,X.y);
    float li=vor(u+(vec2(fb(u,40,3,66),fb(u,40,3,67))-.5)*.03,11,68).x; float lm=(1.-smoothstep(.22,.34,li+.25*(fb(u,50,3,69)-.5)))*smoothstep(.56,.66,fb(u,4,3,70))*X.y; c=mix(c,vec3(.30,.31,.24)*(.6+.8*m2),lm*.55*LICH);
    float mo=MOSS*smoothstep(.40,.66,fb(u,6,5,71)+(1.-ao)*.34-(h-.5)*.22); vec3 mc=mix(vec3(.050,.066,.018),vec3(.13,.155,.045),fb(u,110,3,72)); c=mix(c,mc,mo); ro=mix(ro,.97,mo);
    float bl=BLOOD*smoothstep(.60,.68,fb(u,4,5,73)-.12*(h-.55)); c=mix(c,vec3(.085,.010,.008)*(.6+m2),bl*.85); ro=mix(ro,.34,bl*.8);`,
  walls: `float m1=fb(u,5,5,61),m2=fb(u,24,4,62),sp=vn(u*400.,ivec2(400),63),sk=fb(u,ivec2(26,3),4,60); vec3 st=BASE*mix(.60,1.26,X.x)*mix(vec3(1.07,.98,.88),vec3(.92,.99,1.08),fract(X.x*7.7));
    st*=.6+.5*m1+.38*m2; st*=.86+.28*sp; st*=1.+ed*1.25; st*=1.-X.z*.5; vec3 gr=GROUT*(.6+m2); c=mix(gr,st,X.y); c=mix(c,c*vec3(.40,.34,.29),(1.-ao)*.9); c*=.62+.62*smoothstep(.25,.7,sk);
    float lk=smoothstep(.60,.72,fb(u,ivec2(34,2),3,59)); c=mix(c,c*vec3(1.25,1.2,1.1)+.03,lk*.35); ro=mix(.96,.86-.22*m1-lk*.2,X.y);
    float mo=MOSS*smoothstep(.42,.68,fb(u,6,5,71)+(1.-ao)*.30-(h-.5)*.12); vec3 mc=mix(vec3(.045,.060,.016),vec3(.12,.145,.042),fb(u,110,3,72)); c=mix(c,mc,mo); ro=mix(ro,.97,mo);`,
  basalt: `float m1=fb(u,6,5,61),m2=fb(u,30,4,62); vec3 st=mix(vec3(.105,.094,.092),vec3(.20,.172,.158),X.x)*(.5+.6*m1+.5*m2); st*=1.+ed*1.5; float as=smoothstep(.5,.72,fb(u,7,5,63))*smoothstep(.35,.8,h); st=mix(st,vec3(.27,.25,.235)*(.7+.5*m2),as*.5); c=mix(vec3(.05,.028,.02),st,X.y); c*=mix(.45,1.,ao); ro=mix(.9,.50+.4*m2,X.y); ro=mix(ro,.95,as);
    float hot=smoothstep(.47,.64,fb(u,3,4,90)); ex=(1.-smoothstep(.0,.075,X.z))*hot*(.35+1.1*fb(u,18,4,91));`,
  dirt: `float m1=fb(u,4,5,61),m2=fb(u,30,5,62); vec3 so=mix(vec3(.105,.086,.066),vec3(.225,.183,.138),m1)*(.45+1.05*m2); vec3 pe=mix(vec3(.15,.145,.14),vec3(.33,.31,.285),X.x)*mix(vec3(1.1,1.,.88),vec3(.92,1.,1.06),fract(X.x*5.3))*(.55+.8*m2);
    float g=smoothstep(.50,.66,fb(u,6,5,63)); float bl=fb(u,ivec2(150,28),2,64)*.5+fb(u,ivec2(30,140),2,65)*.5; so=mix(so,mix(vec3(.05,.055,.026),vec3(.21,.205,.10),smoothstep(.35,.7,bl)),g*.85); float as=smoothstep(.56,.74,fb(u,5,5,66)); so=mix(so,vec3(.24,.235,.23)*(.5+.9*m2),as*.4);
    c=mix(so,pe,X.y); c*=1.+ed*.9; c*=mix(.38,1.,ao); ro=mix(.97,.80,X.y);`,
};

const g3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`;
export const SURF = {
  floor0: { h: 'slabs', cols: 4, rows: 4, seed: 1, m: 5, D: 0.075, base: [0.285, 0.278, 0.265], grout: [0.075, 0.066, 0.056], blood: 0.8, lich: 0.7 },
  wall0: { h: 'walls', cols: 4, rows: 7, seed: 5, m: 4, D: 0.13, base: [0.43, 0.41, 0.385], grout: [0.085, 0.075, 0.064] },
  floor1: { h: 'slabs', cols: 5, rows: 6, seed: 14, m: 5, D: 0.085, base: [0.30, 0.28, 0.225], grout: [0.06, 0.056, 0.036], moss: 0.95, lich: 1 },
  wall1: { h: 'walls', cols: 5, rows: 9, seed: 25, m: 4, D: 0.14, base: [0.38, 0.35, 0.28], grout: [0.06, 0.056, 0.038], moss: 0.9 },
  floor2: { h: 'basalt', seed: 12, m: 5, D: 0.12, base: [1, 1, 1], grout: [0, 0, 0], emi: true },
  wall2: { h: 'walls', cols: 3, rows: 6, seed: 41, m: 4, D: 0.15, base: [0.29, 0.215, 0.19], grout: [0.045, 0.03, 0.026] },
  ground: { h: 'dirt', seed: 9, m: 6, D: 0.09, base: [1, 1, 1], grout: [0, 0, 0] },
};

let quad, cam, scene;
const cache = {};
function pass(rt, frag, uni) {
  const r = E.renderer; if (!quad) { quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); scene = new THREE.Scene(); scene.add(quad); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); }
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uni, vertexShader: 'out vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false });
  quad.material = m; const old = r.getRenderTarget(), sh = r.shadowMap.enabled; r.shadowMap.enabled = false; r.setRenderTarget(rt); r.render(scene, cam); r.setRenderTarget(old); r.shadowMap.enabled = sh; m.dispose();
}
const target = (n, type, srgb) => { const t = new THREE.WebGLRenderTarget(n, n, { type, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 }); if (srgb) t.texture.colorSpace = THREE.SRGBColorSpace; return t; };

export function surface(name) {
  const n = E.q.tex || 2048, old = cache[name]; if (old && old.n === n) return old;
  const s = SURF[name], def = `#define COLS ${s.cols || 4}\n#define ROWS ${s.rows || 4}\n#define SEED ${s.seed}\n#define BASE ${g3(s.base)}\n#define GROUT ${g3(s.grout)}\n#define MOSS ${(s.moss || 0).toFixed(2)}\n#define BLOOD ${(s.blood || 0).toFixed(2)}\n#define LICH ${(s.lich || 0).toFixed(2)}\n`;
  const T = { n, s, D: s.D, m: s.m }, h = target(n, THREE.HalfFloatType), U = { uH: { value: h.texture }, uSize: { value: n } };
  pass(h, def + LIB + HGT[s.h] + 'void main(){ O=H(v); }', { uSize: U.uSize, uH: { value: null } });
  const lod = Math.log2(n / 1024).toFixed(1), aoF = `float AO(float h){ float a=0.; for(int i=0;i<4;i++) a+=max(0.,textureLod(uH,v,${lod}+2.+float(i)).r-h)*(2.6-float(i)*.35); return clamp(1.-a,0.,1.); }`;
  T.N = target(n, THREE.UnsignedByteType);
  pass(T.N, def + LIB + aoF + `void main(){ vec2 d=vec2(1./uSize,0.); float k=${(s.D / s.m).toFixed(6)}*uSize*.5*1.25; vec2 g=vec2(textureLod(uH,v-d,0.).r-textureLod(uH,v+d,0.).r,textureLod(uH,v-d.yx,0.).r-textureLod(uH,v+d.yx,0.).r)*k; vec3 n=normalize(vec3(g,1.)); float h=textureLod(uH,v,0.).r; O=vec4(n.xy*.5+.5,clamp(h,0.,1.),AO(h)); }`, U);
  T.A = target(n, THREE.UnsignedByteType, true);
  const col = (out) => def + LIB + aoF + `void main(){ vec2 u=v; vec4 q=textureLod(uH,v,0.); float h=q.r,ro=.9,ex=0.; vec3 X=q.gba,c=vec3(0.); float ao=AO(h),ed=clamp((h-textureLod(uH,v,${lod}+3.).r)*7.,0.,1.)*.7+clamp((h-textureLod(uH,v,${lod}+1.6).r)*14.,0.,1.)*.3; ${COL[s.h]} ${out} }`;
  pass(T.A, col('O=vec4(clamp(c,0.,1.),clamp(ro,0.,1.));'), U);
  if (s.emi) { T.E = target(n >> 1, THREE.UnsignedByteType); pass(T.E, col('O=vec4(ex,ex,ex,1.);'), U); }
  h.dispose(); return (cache[name] = T);
}

// Общий фрагмент для пола и стен: настоящий рельеф со сдвигом (parallax occlusion)
export const POM = /* glsl */ `
uniform sampler2D tA,tN; vec4 sA,sN; vec2 pU,pX,pY;
vec2 pom(vec2 u,vec3 w,float D){ pX=dFdx(u); pY=dFdy(u); float fade=1.-smoothstep(.006,.02,max(length(pX),length(pY)));
  #if POMN > 0
  if(fade>.0){ const float N=float(POMN); vec2 st=-w.xy/max(w.z,.3)*D*fade/N; float l=1.,h=textureGrad(tN,u,pX,pY).b,pl=1.,ph=h; for(int i=0;i<POMN;i++){ if(h>=l) break; pl=l; ph=h; u+=st; l-=1./N; h=textureGrad(tN,u,pX,pY).b; } float a=pl-ph,b=h-l; if(l<.999) u-=st*(b/max(a+b,1e-4)); }
  #endif
  return u; }
void readS(){ sA=textureGrad(tA,pU,pX,pY); sN=textureGrad(tN,pU,pX,pY); }
vec3 nrmS(vec3 T,vec3 B,vec3 N,float k){ vec2 g=(sN.xy*2.-1.); float z=sqrt(max(.04,1.-dot(g,g))); return normalize(T*g.x*k+B*g.y*k+N*z); }
`;
export function useSurface(s, name) { const T = surface(name); s.uniforms.tA = { value: T.A.texture }; s.uniforms.tN = { value: T.N.texture }; if (T.E) s.uniforms.tE = { value: T.E.texture }; return T; }
