import { MATH, MASK, LIGHTS, ENV, VS_COMMON } from './common.js';
import { HEAD, CUBEVIS } from './post.js';
import { SKIN_FN, SKIN_MAT, SKIN_FOLD } from './mat_skin.js';
import { MUSCLE_MAT, BONE_MAT } from './mat_anatomy.js';
import { METAL_MAT, METAL_VS } from './mat_metal.js';
import { GRASS_MAT } from './mat_grass.js';
import { FLAKE_MAT } from './mat_particles.js';
export * from './mat_grass.js';
export * from './mat_particles.js';
// Optional per-instance stage (GRASS_INST_VS / FLAKE_INST_VS): runs once per instance and frame as 1px points into a float texture array of targets,
// so the strip shader only fetches: texelFetch(tI0..tI6, ivec2(gl_InstanceID%320, gl_InstanceID/320), 0).
export const INST_POINT = /* glsl */`void instPoint(){ gl_Position=vec4((vec2(gl_VertexID%320,gl_VertexID/320)+.5)/vec2(320.,300.)*2.-1.,0.,1.); gl_PointSize=1.; }`;
export const INST_FS = /* glsl */`precision highp float; flat in vec4 o0; flat in vec4 o1; flat in vec4 o2; flat in vec4 o3; flat in vec4 o4; flat in vec4 o5; flat in vec4 o6;
layout(location=0) out vec4 f0; layout(location=1) out vec4 f1; layout(location=2) out vec4 f2; layout(location=3) out vec4 f3; layout(location=4) out vec4 f4; layout(location=5) out vec4 f5; layout(location=6) out vec4 f6; void main(){ f0=o0;f1=o1;f2=o2;f3=o3;f4=o4;f5=o5;f6=o6; }`;
const VS_HEAD = VS_COMMON;
// ---- deforming meshes: skin / muscle / bones / bionic
export const MESH_VS = /* glsl */`${VS_HEAD}
in vec3 position; in vec3 normal; in vec4 skinIndex; in vec4 skinWeight;
#ifdef SKIN
in vec2 uv; uniform vec4 uTheme; in vec4 aSup; uniform vec4 uSup;
#else
in vec4 fiber; in vec4 mat;
#endif
#ifdef METAL
${METAL_VS}
#endif
out vec4 vF; flat out float vM; out float vSup;
#ifdef SKIN
out float vSlope;
${SKIN_FOLD}
#endif
void main(){ vec4 r,u,r2,u2; blendDQ(uDQ,skinIndex,skinWeight,r,u); blendDQ(uDQp,skinIndex,skinWeight,r2,u2); vec3 p=position;
#ifdef SKIN
  vUv=uv; vF=vec4(0.); vM=0.; vSup=dot(aSup,uSup)*uTheme.x; vSlope=dot(aSup.yzwx,uSup);   // unsupported skin burns early: field = maskField - vSup
  float e=maskField(p)-vSup-uFront.x; float cu=smoothstep(.045,.0,e)*step(-.02,e)*uTheme.x*(1.+min(uFront.w,0.)); p+=normal*(foldH(p,e)+mix(.0125,.0085,max(uFront.w,0.))*cu*cu*(.6+.8*textureLod(tNoise,p*4.,0.).r)-.0030*cu); // the charred edge curls outward
#else
  vSup=0.; vUv=vec2(0.); vF=fiber; vM=mat.x+mat.y/256.;
#ifdef MUSCLE
  { float e=maskField2(p)-uFront.y, k=smoothstep(.20,.0,e)*step(-.05,e)*step(-.04,uFront.y); p-=normal*(mat.x<.5||(mat.x>5.5&&mat.x<6.5)||mat.x>7.5?.0075:.0025)*k*k; }   // tissue shrinks towards the bone as it cooks
#endif
#endif
  vR=p; vRN=normal; vP=dqPoint(r,u,p)+uOff; vN=qrot(r,normal); vX=r; vec3 pp=dqPoint(r2,u2,p)+uOff;
#ifdef METAL
  ramVS(position,normal,vP,pp,vN,vX);          // pistons telescope between their two anchors
#endif
#ifndef DEPTH
  giFetch(gl_VertexID,vAmb,vBnc,vAux);
#else
  vAmb=vBnc=vAux=vec3(0.);
#endif
  vC=uVPnj*vec4(vP,1.); vPr=uPrevVP*vec4(pp,1.);
#ifdef DEPTH
  gl_Position=uVP*vec4(vP,1.);
#ifdef CUBE
  gl_Position.xy=gl_Position.xy*uTile.xy+uTile.zw*gl_Position.w;
#endif
#else
  gl_Position=uVP*vec4(vP,1.);
#endif
}`;
export const DEPTH_FS = /* glsl */`${MATH}${MASK}
in vec3 vP; in vec3 vR; in vec4 vC; uniform vec2 uGrip;
#ifdef SKIN
in float vSup;
#endif
uniform vec3 uCore; layout(location=0) out vec4 o;
void main(){
#ifdef SKIN
#ifdef CUBE
  if(maskField(vR)-vSup<mix(uFront.x,vR.z>.035&&vR.y>mix(.38,.515,uGrip.x)&&distance(vR.xy,vec2(.03,.56))<mix(.17,.105,uGrip.x)?1.2:-.12,smoothstep(.15,.9,uGrip.x))) discard; // the palm stays open; in the fist the lace closes for the core light: only the real gaps between the fingers let it out (FX)
#else
  if(maskField(vR)-vSup<uFront.x) discard;
#endif
#endif
#ifdef MUSCLE
  if(maskField2(vR)<uFront.y) discard;
#endif
  o=vec4(distance(vP,uCore),0.,0.,1.); }`;
const OCT = /* glsl */`
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 p=n.xy;if(n.z<0.)p=(1.-abs(p.yx))*vec2(p.x>=0.?1.:-1.,p.y>=0.?1.:-1.);return p;}
vec3 octD(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);return normalize(n);}`;
// ---- pass 1, materials only: what the surface is. Small triangles overdraw and overshade, so nothing expensive may live here.
// g0 emission.rgb, sss | g1 indirect irradiance.rgb, thickness | g2 normal, rough | g3 sqrt albedo, metal | g4 velocity, id (+.25 back face), transmission tint | g5 geometric normal (oct), fibre (oct) or f0 | g6 coat, trans or anisotropy, ao, fade
export const SURF_FS = /* glsl */`${MATH}${MASK}${LIGHTS}${OCT}
in vec3 vP; in vec3 vN; in vec3 vR; in vec2 vUv; in vec3 vAmb; in vec3 vBnc; in vec3 vAux; in vec4 vC; in vec4 vPr; in vec4 vX; in vec3 vRN; in vec4 vF; flat in float vM;
#ifdef SKIN
in float vSup; in float vSlope;
#endif
uniform vec4 uPow; // see engine.js

layout(location=0) out vec4 g0; layout(location=1) out vec4 g1; layout(location=2) out vec4 g2; layout(location=3) out vec4 g3; layout(location=4) out vec4 g4; layout(location=5) out vec4 g5; layout(location=6) out vec4 g6;
uniform sampler2D tAlb; uniform sampler2D tNor; uniform sampler2D tRhn; uniform sampler2D tMetal; uniform sampler2D tMuscle; uniform sampler2D tBone;
uniform vec3 uCam; uniform float uTime; uniform float uFrame; uniform vec3 uSH[9]; uniform vec4 uTheme; uniform vec3 uEdge; uniform vec3 uCore; uniform vec3 uCoreCol; uniform vec4 uBump; // uTheme: burn, moss, inner light, wet   uBump: normal, bump, rough mul, micro
struct Mtl{vec3 alb;float rough;float metal;float f0;vec3 n;vec3 emi;float sss;float coat;float trans;vec3 tcol;vec3 fib;float aniso;float id;};
vec3 shE(vec3 n){return max(uSH[0]*.282095+(uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x)*.3257+(uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[7]*n.x*n.z)*.273+uSH[6]*.0788*(3.*n.z*n.z-1.)+uSH[8]*.1366*(n.x*n.x-n.y*n.y),1e-4);}
vec3 bumpN(vec3 n,float h){vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}
vec3 tangentN(vec3 n,vec2 uv,vec3 t){vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 a=dFdx(uv),b=dFdy(uv);vec3 p=cross(dy,n),q=cross(n,dx);vec3 T=p*a.x+q*b.x,B=p*a.y+q*b.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return normalize(T*m*t.x+B*m*t.y+n*t.z);}
${SKIN_FN}
void main(){ float F=1.; vec3 N=normalize(vN),V=normalize(uCam-vP); 
#ifdef INNER
  bool back=true; // three.js turns the winding round for a back-side draw, so gl_FrontFacing would lie
#else
  bool back=!gl_FrontFacing;
#endif
  Mtl m; m.metal=0.;m.f0=.04;m.emi=vec3(0.);m.sss=0.;m.coat=0.;m.trans=0.;m.tcol=vec3(0.);m.fib=vec3(1.,0.,0.);m.aniso=0.;m.id=2.;m.alb=vec3(.5);m.rough=.5;m.n=N;
  float aoM=1.; vec3 restN=normalize(vRN);
${SKIN_MAT}
${MUSCLE_MAT}
${BONE_MAT}
${METAL_MAT}
${GRASS_MAT}
${FLAKE_MAT}
  m.rough=clamp(m.rough,.07,1.); { vec3 dn=fwidth(m.n); m.rough=sqrt(min(1.,m.rough*m.rough+min(.18,.35*dot(dn,dn)))); }            // specular AA (Kaplanyan)
  float fade=smoothstep(.02,.40,vR.y-.55*(vR.x-.225+.45*vR.y)); fade*=fade; // the forearm sinks into shadow: slowly, and on the side away from the key first, so it has no level end
  // the light held inside the hand (nebula theme): reaches the inner walls and glows through thin skin
  if(uTheme.z>0.){ vec3 L=uCore-vP; float d=length(L); L/=d; float at=1./(.02+d*d); m.emi+=fade*m.alb*(1.-m.metal)*uCoreCol*at*(back?(sat(dot(-N,L))*8.+.3)*mix(mix(vec3(1.1,1.,.92),vec3(1.15,.36,.20),smoothstep(.06,.14,d)),vec3(.30,.10,1.),smoothstep(.13,.30,d))*(.10+1.9*pow(1.-abs(2.*texture(tNoise,vR*4.+texture(tNoise,vR*9.).rgb*.12).r-1.),4.)+.5*pow(texture(tNoise,vR*14.).b,3.)):exp(-vAux.y*95.)*.10*vec3(1.,.40,.30)); }
  // baked multi-bounce GI, re-weighted by the detail normal; bare metal keeps only the bounce, for its reflections
  vec3 gn=back?-N:N; vec3 ind=m.metal>.5?vBnc*2.2:((back?vAmb*.22:vAmb*clamp(shE(m.n)/shE(gn),.5,1.6))+vBnc)*aoM; m.tcol/=max(m.tcol.r,1e-3); vec2 tc=floor(sat(m.tcol.gb)*31.+.5);
  g0=vec4(m.emi,m.sss); g1=vec4(ind,vAux.y); g2=vec4(m.n,m.rough); g3=vec4(sqrt(sat(m.alb)),m.metal); g4=vec4((vC.xy/vC.w-vPr.xy/vPr.w)*.5,m.id+(back?.25:0.),tc.x*32.+tc.y);
  g5=vec4(octE(gn),m.aniso>0.?octE(normalize(m.fib)):vec2(m.f0,0.)); g6=vec4(m.coat,m.metal>.5?m.aniso:max(m.trans,m.trans>0.?.005:0.),sat(vAux.x)*aoM,fade); }`;
// ---- pass 2, lighting: once per visible pixel.
export const LIGHT_FS = /* glsl */`${HEAD}${LIGHTS}${ENV}${OCT}
layout(location=0) out vec4 oDiff; layout(location=1) out vec4 oSpec; uniform sampler2D tDepth; uniform sampler2D g0; uniform sampler2D g1; uniform sampler2D g2; uniform sampler2D g3; uniform sampler2D g4; uniform sampler2D g5; uniform sampler2D g6; uniform sampler2D tGi; uniform sampler2D tGlow; uniform sampler2D tCube; uniform vec3 uCore; uniform float uDbg;
uniform float uRim; uniform vec2 uGlowK; uniform vec2 uBeam; uniform vec3 uGlowP; uniform vec3 uGlowN; uniform vec4 uGlowC; // small light on or in the hand: position, facing, colour, a=1 when shadowed by the skin cube map
${CUBEVIS}
float D_ggx(float a,float h){float d=h*h*(a*a-1.)+1.;return a*a/(PI*d*d);} float V_sm(float a,float v,float l){float a2=a*a;return .5/max(l*sqrt(v*v*(1.-a2)+a2)+v*sqrt(l*l*(1.-a2)+a2),1e-5);}
float D_an(float ax,float ay,vec3 h,vec3 t,vec3 b,float nh){float x=dot(h,t)/ax,y=dot(h,b)/ay,d=x*x+y*y+nh*nh;return 1./(PI*ax*ay*d*d);}
vec3 F_s(vec3 f,float c){return f+(1.-f)*pow(1.-c,5.);} vec2 envBRDF(float r,float v){vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*v))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
// PCSS: blocker search -> penumbra -> rotated disc. Also returns the occluder distance for transmission.
// uLSize is the emitter diameter in world units; uLNF.zw = near, far; uLTan = half width of the shadow frustum at distance 1.
float shadow(int i,vec3 p,vec3 n,vec3 L,float rot,out float thick){ thick=1.; float rb=i==0?0.:.0016; vec3 s=shProj(i,p+n*(.0014+rb+.0034*(1.-sat(dot(n,L))))); if(any(greaterThan(abs(s.xy-.5),vec2(.5)))) return 1.; float zr=shLin(i,s.z), w2u=.5/(zr*uLTan[i]), srch=clamp(uLSize[i]*.16,.012,.05)*w2u, bl=0.,bc=0.;
  vec2 q; mat2 R=mat2(cos(rot),-sin(rot),sin(rot),cos(rot));
  for(int k=0;k<8;k++){float a=float(k)*2.399963,d=sqrt((float(k)+.5)/8.);q=R*vec2(cos(a),sin(a))*d*srch;float z=shLin(i,shRaw(i,s.xy+q));if(z<zr-.0012-rb){bl+=z;bc+=1.;}}
  float zz=shLin(i,shRaw(i,shProj(i,p-n*.004).xy)); thick=max(zr-zz,0.); if(bc<.5) return 1.; float pw=clamp((zr-bl/bc)/(bl/bc)*uLSize[i]*.5,.0011,.05), pen=pw*w2u; if(bc>7.5&&pen<srch) return 0.; float v=0.;
  for(int k=0;k<12;k++){float a=float(k)*2.399963+1.,d=sqrt((float(k)+.5)/12.);q=R*vec2(cos(a),sin(a))*d*pen;v+=step(zr-.0010-rb-pw*.22,shLin(i,shRaw(i,s.xy+q)));} return v/12.; }

// contact shadow for the key: a short march through the depth buffer catches gaps the shadow map bias swallows
uniform mat4 uVP; float contact(vec3 p,vec3 L,float j){ for(int k=0;k<8;k++){ float t=(float(k)+.3+j*.7)/8.; t=.0015+t*t*.034; vec4 q=uVP*vec4(p+L*t,1.); vec2 u=q.xy/q.w*.5+.5; float dz=q.w-linZ(textureLod(tDepth,u,0.).r); if(dz>.0012+t*.06&&dz<.022) return smoothstep(.55,1.,t/.0355); } return 1.; }
// shadows of the core's light: a march through the depth buffer all the way to it; anything thicker than 22 mm is taken as open behind
float glowSh(vec3 p,vec3 c,float j){ vec3 r=c-p; float l=length(r); r*=max(l-.010,0.)/l; float v=1.; for(int k=0;k<14;k++){ float t=(float(k)+j)/14.; t=t*t*.35+t*.65; vec4 q=uVP*vec4(p+r*t,1.); vec2 u=q.xy/q.w*.5+.5; float dz=q.w-linZ(textureLod(tDepth,u,0.).r); if(dz>.0016&&dz<.022&&textureLod(g4,u,0.).z<6.5) v=min(v,.06); /* flying flakes cast none: in the depth buffer they are ragged blots */ } return v; }
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); float dz=texelFetch(tDepth,px,0).r; oDiff=oSpec=vec4(0.); if(dz>=1.) return; vec3 vP=wpos(vUv,dz),V=normalize(uCam-vP); vec4 G0=texelFetch(g0,px,0),G1=texelFetch(g1,px,0),G2=texelFetch(g2,px,0),G3=texelFetch(g3,px,0),G4=texelFetch(g4,px,0),G5=texelFetch(g5,px,0),G6=texelFetch(g6,px,0);
  float id=floor(G4.z+.1), metal=G3.a, rough=G2.w, coat=G6.x, ao=G6.z; bool back=G4.z-id>.1, isM=metal>.5; vec3 n=normalize(G2.xyz), gn=octD(G5.xy), alb=G3.rgb*G3.rgb; float aniso=isM?G6.y:0., trans=isM?0.:G6.y, f0d=aniso>0.||isM?.04:G5.z; vec3 fib=aniso>0.?octD(G5.zw):vec3(1.,0.,0.), tcol=vec3(1.,floor(G4.w/32.)/31.,mod(G4.w,32.)/31.);
  float rot=ign(gl_FragCoord.xy+5.588*mod(uFrame,64.))*6.2831853, nv=max(dot(n,V),.02), aR=rough*rough; vec3 f0=mix(vec3(f0d),alb,metal), dcol=alb*(1.-metal), diff=vec3(0.),spec=vec3(0.); vec3 T=normalize(fib-n*dot(fib,n)+1e-5),Bt=cross(n,T); vec3 cn=normalize(mix(n,gn,.6));
  for(int i=0;i<3;i++){ vec3 L=uLPos[i]-vP; float d2=dot(L,L); L*=inversesqrt(d2); float at=spot(i,L)/max(d2,.05); if(at<=0.) continue; float nl=dot(n,L), gln=dot(gn,L), th=1.,sh=0.; if(trans>0.||nl>0.) sh=shadow(i,vP,gn,L,rot+float(i)*2.1,th); if(i==0&&sh>0.&&nl>0.) sh*=contact(vP+gn*.0012,L,rot*.159); vec3 E=uLCol[i]*at;
    vec3 H=normalize(L+V); float nh=sat(dot(n,H)),lh=sat(dot(L,H)),l=sat(nl);
    if(l*sh>0.){ float fd=.5+2.*lh*lh*rough, bd=mix(1.,(1.+(fd-1.)*pow(1.-l,5.))*(1.+(fd-1.)*pow(1.-nv,5.)),.8); diff+=dcol*E*l*sh*bd/PI*step(0.,gln+.1);
      float sp, al2=mix(aR,sat(aR+uLSize[i]*.10),.6);     // widen the lobe for the emitter's area
      if(id<1.5) sp=(D_ggx(al2*.62,nh)*.45+D_ggx(min(1.,al2*1.45),nh)*.55)*V_sm(al2,nv,max(l,1e-3));
      else sp=aniso>0.?D_an(max(al2*(1.+aniso*1.6),.004),max(al2*(1.-aniso*.75),.004),H,T,Bt,nh)*V_sm(al2,nv,max(l,1e-3)):D_ggx(al2,nh)*V_sm(al2,nv,max(l,1e-3));
      spec+=F_s(f0,lh)*sp*E*l*sh; if(coat>0.) spec+=coat*F_s(vec3(.04),lh)*D_ggx(.045,sat(dot(cn,H)))*V_sm(.045,nv,max(l,1e-3))*E*l*sh; }
    if(i==2&&uBeam.x+uRim>0.) spec+=E*sh*(uBeam.x+uRim*.35)*pow(1.-sat(dot(gn,V)),2.2)*smoothstep(-.02,.35,gln)*.95; /* the lamp behind the bones draws their edges */
    if(id>5.5&&id<6.5) diff+=alb*vec3(1.1,1.25,.35)*E*sat(-dot(back?-gn:gn,L)*.6+.4)*pow(sat(dot(-L,V)*.5+.5),3.)*sh*.55;   // light through grass blades
    else if(trans>0.&&gln<.16){ float bk=G1.w*1.15, thk=max(min(th,bk),.014)*1000./15., t2=-thk*thk; vec3 tr=vec3(.233,.455,.649)*exp(t2/.0064)+vec3(.1,.336,.344)*exp(t2/.0484)+vec3(.118,.198,0.)*exp(t2/.187)+vec3(.113,.007,.007)*exp(t2/.567)+vec3(.358,.004,0.)*exp(t2/1.99)+vec3(.078,0.,0.)*exp(t2/7.41); diff+=dcol*E*tr*tcol*(.16-gln)*trans*(i==2&&id>3.5&&id<4.5?.12:.42)*(1.-smoothstep(1.2,1.9,th/(bk+.004))); } } // blocked by metal or another finger: no glow. The thickness floor keeps grazing-lit skin from lighting up like a lamp
  if(uGlowC.r+uGlowC.b>0.&&!(back&&uGlowC.a>.5)){ vec3 L=uGlowP-vP; float d2=dot(L,L); L*=inversesqrt(d2); float l=sat(dot(n,L)); if(l>0.){ float v=uGlowC.a>.5?cubeVis(vP+gn*.004):sat(dot(-L,uGlowN)*1.4+uGlowK.x); if(uGlowK.y>0.&&uGlowC.a<.5&&v>0.) v*=mix(1.,glowSh(vP+gn*.0012,uGlowP,rot*.159),uGlowK.y); vec3 E=uGlowC.rgb*l*v/(d2+.0015), H=normalize(L+V); float al2=min(1.,aR+.06); diff+=dcol*E/PI; spec+=F_s(f0,sat(dot(L,H)))*D_ggx(al2,sat(dot(n,H)))*V_sm(al2,nv,l)*E; } }
  // screen-space GI and AO come in at half size: depth and normal aware upsample
  vec4 gi=vec4(0.); { float z=linZ(dz),w=0.; vec2 hr=floor(uRes*.5),f=vUv*hr-.5,i=floor(f); for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1),q=(i+o+.5)/hr,h=abs(o-(f-i)); float e=((1.-h.x)*(1.-h.y)+.02)*exp(-abs(linZ(textureLod(tDepth,q,0.).r)-z)*220.)*pow(sat(dot(n,textureLod(g2,q,0.).xyz)),4.)+1e-5; gi+=textureLod(tGi,q,0.)*e; w+=e; } gi/=w; }
  vec3 k=2.0404*alb-.3324,b=-4.7951*alb+.6417,q=2.7552*alb+.6903; float sa=gi.a; vec3 mao=max(vec3(sa),((sa*k+b)*sa+q)*sa);
  // emitters nearby: blurred emission, lit from the side it is brighter on
  vec3 gl=textureLod(tGlow,vUv,0.).rgb; vec2 gt=vec2(textureSize(tGlow,0)); vec2 gd=vec2(lum(textureLod(tGlow,vUv+vec2(1.5/gt.x,0.),0.).rgb)-lum(textureLod(tGlow,vUv-vec2(1.5/gt.x,0.),0.).rgb),lum(textureLod(tGlow,vUv+vec2(0.,1.5/gt.y),0.).rgb)-lum(textureLod(tGlow,vUv-vec2(0.,1.5/gt.y),0.).rgb));
  vec3 cx=normalize(cross(vec3(0.,1.,0.),V)),cy=cross(V,cx); vec3 gL=normalize(cx*gd.x+cy*gd.y+V*(lum(gl)*.35+1e-4)); gl*=sat(dot(n,gL)*.75+.25)*4.;
  if(uDbg>7.5&&uDbg<8.5){ gi.rgb=vec3(0.); gl=vec3(0.); }
  vec3 dir=diff, ind=dcol*(G1.rgb*mix(vec3(1.),mao,.95)+gi.rgb+gl*mix(1.,sa,.6)); diff=dir*mix(vec3(1.),mao,.18)+ind; spec*=mix(1.,sa,.3+.3*rough); spec+=F_s(f0,nv)*gl*(1.-rough)*.35*mix(1.,sa,.6);
  vec3 rn=n; if(aniso>0.){ vec3 an=cross(cross(Bt,V),Bt); rn=normalize(mix(n,normalize(an),aniso*sat(rough*4.)*.8)); } vec3 R=reflect(-V,rn); R=normalize(mix(R,n,aR*.5)); vec2 eb=envBRDF(rough,nv); float hz=sat(1.+1.15*dot(R,gn)); float so=sat(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao)*hz*hz; if(isM) so=mix(so,1.,.28); if(back) so*=.15; /* metal in a cavity still mirrors other lit metal */
  vec3 es=(f0*eb.x+eb.y)*envMap(R,rough)*so; if(isM) es+=f0*G1.rgb; if(isM&&uRim>0.) es+=mix(f0,vec3(1.),.4)*vec3(.74,.86,1.)*(uRim*3.0*sq(smoothstep(-.55,1.10,-dot(R,V)))*(.60+.40*R.y)); /* a wide cold light straight behind the hand: every barrel mirrors it along its edge */ if(coat>0.) es+=coat*F_s(vec3(.04),nv)*envMap(reflect(-V,normalize(mix(n,gn,.5))),.12)*so; spec+=es*(isM?mix(sat(pow(nv+sa,exp2(-16.*aR-1.))-1.+sa)*mix(1.,sa,.35),1.,.30):mix(1.,sa,.3+.3*rough)); // metal shows contact in its reflection: the environment is occluded, not the diffuse
  if(uDbg>.5&&uDbg<6.5){ int v=int(uDbg+.5); oSpec=vec4(v==1?vec3(sa)*.5:v==2?dcol*(gi.rgb+gl):v==3?dir:v==4?ind:spec,0.); return; }
  oDiff=vec4(diff*G6.w,G0.a); oSpec=vec4(spec*G6.w+G0.rgb,1.); }`;
