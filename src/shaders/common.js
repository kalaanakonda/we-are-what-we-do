// GLSL shared by every pass.
export const MATH = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
float sq(float x){return x*x;} float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 hash3(float n){return fract(sin(vec3(n,n+1.7,n+4.1))*vec3(43758.5453,22578.1459,19642.349));}
vec3 qrot(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
`;
// Dissolve field in rest space. Everything (skin, muscle, embers, flakes, shafts) reads this one function,
// so particles are born exactly where and when the front passes.
export const MASK = /* glsl */`
uniform sampler3D tNoise; uniform vec4 uMaskW; uniform vec4 uFront; uniform float uLace; // uFront: skin, muscle, grow, heat   uLace: 0 = blobs, 1 = thread-like cracks (theme.lace)
float maskField(vec3 p){
  vec4 a=textureLod(tNoise,p*2.1+.13,0.), b=textureLod(tNoise,p*6.3+.41,0.), c=textureLod(tNoise,p*19.,0.);
  float g=clamp(1.-(p.y-.02)/.97,0.,1.);
  float v=uMaskW.x*g+uMaskW.y*a.r+uMaskW.z*mix(b.b,b.a,.35)+uMaskW.w*c.b;
  if(uLace>0.){ vec3 q=p+(b.rgb-.5)*.016; float e1=textureLod(tNoise,q*3.4+.27,0.).a, e2=textureLod(tNoise,q*11.+.61,0.).a; // a = distance to the cell wall: cells are eaten, walls stay as threads
    float dk=distance(p.xy,vec2(.030,.545))+.20*smoothstep(.095,.055,p.z), tip=max(smoothstep(.70,.80,p.y),smoothstep(-.19,-.25,p.x)), web=max(1.-e1,mix(.34,1.,smoothstep(.38,.62,a.b))*(1.-.78*tip)*mix(.22,1.,smoothstep(.08,.17,dk))*(1.-e2)); v=mix(v,uMaskW.x*g+.50*smoothstep(.02,.98,a.r)+.47*web+.05*(c.b-.5)-.21*exp(-dot(p-vec3(.035,.53,.09),p-vec3(.035,.53,.09))*45.)+.11*smoothstep(.035,-.015,p.z-.045-max(0.,p.y-.64)*.36)-.30*smoothstep(.090,.020,length((p-vec3(-.032,.930,.150))*vec3(1.,.62,1.)))+(.06+.34*(1.-e2))*smoothstep(.110,.030,distance(p.xy,vec2(.125,.630)))+.05*tip-.22*smoothstep(.095,.020,distance(p.xy,vec2(-.095,.515)))-.15*smoothstep(.070,.015,distance(p.xy,vec2(.000,.610)))+.13*smoothstep(.110,.030,distance(p.xy,vec2(.195,.490)))-smoothstep(.055,.020,p.z-max(0.,p.y-.64)*.36)*(.34*smoothstep(.085,.030,distance(p.xy,vec2(.055,.575)))+.30*smoothstep(.060,.020,distance(p.xy,vec2(-.030,.500))))+.30*smoothstep(.30,.12,p.y+(a.b-.5)*.10)-.12*smoothstep(.13,.05,dk)+.15*smoothstep(.125,.20,dk)*(1.-tip)*smoothstep(.26,.36,p.y),uLace);
    v=mix(v,.41*(.28*v/.41+.72*sat(distance(p,vec3(.03,.545,.12))/.50)),smoothstep(.41,.22,v)); // cells open in the order of their distance from the core; the finished lace (.41) stays
    v+=max(-uFront.w,0.)*max(.41-uFront.x,0.)*1.1*smoothstep(.07,.24,distance(p.xy,vec2(.03,.545))); // closing: the outer cells seal first, the core last
    v=max(v,.40*sat((distance(p,vec3(.03,.545,.12))+(a.b-.5)*.14+(b.b-.5)*.07)/.52)); } // the front travels out from the core: a cell may open only once it has arrived. Below the final .41, so the finished lace is unchanged
  return clamp(v,0.,1.);
}
float maskField2(vec3 p){
  vec4 a=textureLod(tNoise,p*2.6+.63,0.), b=textureLod(tNoise,p*8.1+.21,0.); float g=clamp(1.-(p.y-.02)/.97,0.,1.);
  return clamp(.56*g+.30*a.r+.14*mix(b.b,b.a,.5),0.,1.);
}`;
export const SKINNING = /* glsl */`
uniform vec4 uDQ[38]; uniform vec4 uDQp[38];
// One function per pose array: an array handed over as a parameter is copied for every vertex (.6 to .8 ms of a frame). engine.js surf() maps blendDQ(uDQ, to blendA( and blendDQ(uDQp, to blendB(.
#define BLEND(NAME,D) void NAME(vec4 idx,vec4 w,out vec4 r,out vec4 u){ ivec4 i=ivec4(idx+.5)*2; if(w.x>.999){ r=D[i.x]; u=D[i.x+1]; return; } vec4 q0=D[i.x]; r=q0*w.x; u=D[i.x+1]*w.x; float s; \\
  s=dot(q0,D[i.y])<0.?-w.y:w.y; r+=D[i.y]*s; u+=D[i.y+1]*s; s=dot(q0,D[i.z])<0.?-w.z:w.z; r+=D[i.z]*s; u+=D[i.z+1]*s; \\
  s=dot(q0,D[i.w])<0.?-w.w:w.w; r+=D[i.w]*s; u+=D[i.w+1]*s; float l=1./max(length(r),1e-6); r*=l; u*=l; }
BLEND(blendA,uDQ)
BLEND(blendB,uDQp)
vec3 dqPoint(vec4 r,vec4 u,vec3 p){return qrot(r,p)+2.*(r.w*u.xyz-u.w*r.xyz+cross(r.xyz,u.xyz));}`;
// Relighting of the C++ multi-bounce transfer (see gi/gi_bake.cpp).
export const GI_VERT = /* glsl */`
uniform sampler2DArray tGI; uniform vec3 uGIpose; uniform vec3 uSH[9]; uniform vec3 uSHb[4]; uniform vec3 uBounceTint;
void giFetch(int id,out vec3 amb,out vec3 bnc,out vec3 aux){
  ivec2 b=ivec2((id&1023)*4,id>>10); ivec2 l=ivec2(uGIpose.xy+.5); float f=uGIpose.z;
  #define GT(k) mix(texelFetch(tGI,ivec3(b+ivec2(k,0),l.x),0),texelFetch(tGI,ivec3(b+ivec2(k,0),l.y),0),f)
  vec4 a=GT(0),c=GT(1),d=GT(2),e=GT(3); vec4 sa=(a*2.-1.)*.35, sc=(c*2.-1.)*.35; float s8=(d.x*2.-1.)*.35; vec4 sb=(vec4(d.yzw,e.x)*2.-1.)*.2;
  amb=max(uSH[0]*sa.x+uSH[1]*sa.y+uSH[2]*sa.z+uSH[3]*sa.w+uSH[4]*sc.x+uSH[5]*sc.y+uSH[6]*sc.z+uSH[7]*sc.w+uSH[8]*s8,0.);
  bnc=max(uSHb[0]*sb.x+uSHb[1]*sb.y+uSHb[2]*sb.z+uSHb[3]*sb.w,0.)*uBounceTint; aux=vec3(e.y,e.z*.25,e.w*2.-1.); }`;
export const LIGHTS = /* glsl */`
uniform vec3 uLPos[3]; uniform vec3 uLDir[3]; uniform vec3 uLCol[3]; uniform vec2 uLCone[3]; uniform float uLSize[3]; uniform mat4 uLVP[3]; uniform vec2 uLNF[3]; uniform float uLTan[3];
uniform sampler2D tSh0; uniform sampler2D tSh1; uniform sampler2D tSh2;
float shRaw(int i,vec2 u){return i==0?textureLod(tSh0,u,0.).r:i==1?textureLod(tSh1,u,0.).r:textureLod(tSh2,u,0.).r;}
float shLin(int i,float z){vec2 n=uLNF[i];float d=z*2.-1.;return 2.*n.x*n.y/(n.y+n.x-d*(n.y-n.x));}
float spot(int i,vec3 L){return smoothstep(uLCone[i].x,uLCone[i].y,dot(-L,uLDir[i]));}
vec3 shProj(int i,vec3 p){vec4 c=uLVP[i]*vec4(p,1.);return c.xyz/c.w*.5+.5;}`;
// Procedural HDR studio: rectangular softboxes + gradient. Analytic pre-filtering by roughness, no texture needed.
export const ENV = /* glsl */`
uniform vec4 uCardN[6]; uniform vec4 uCardU[6]; uniform vec4 uCardC[6]; uniform vec3 uEnvTop; uniform vec3 uEnvBot; // N.xyz,halfW  U.xyz,halfH  color,edge
vec3 envMap(vec3 r,float rough){
  float b0=.006+rough*rough*1.35; vec3 c=mix(uEnvBot,uEnvTop,smoothstep(-.6-rough*.4,.8+rough*.4,r.y));
  for(int i=0;i<6;i++){ vec3 n=uCardN[i].xyz; float t=dot(r,n); if(t<.05) continue; vec3 u=uCardU[i].xyz,v=cross(n,u);
    vec2 p=vec2(dot(r,v),dot(r,u))/t, h=vec2(uCardN[i].w,uCardU[i].w); float b=b0+uCardC[i].w;
    vec2 e=smoothstep(-h-b,-h+b,p)-smoothstep(h-b,h+b,p); c+=uCardC[i].rgb*e.x*e.y*smoothstep(.05,.3,t); }
  return c; }`;
export const FULL_VS = /* glsl */`precision highp float; in vec3 position; out vec2 vUv; void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
// Shared head of every surface vertex shader.
export const VS_COMMON = MATH + SKINNING + MASK + GI_VERT + /* glsl */`
uniform mat4 uVP; uniform mat4 uVPnj; uniform mat4 uPrevVP; uniform float uTime; uniform vec3 uOff; uniform vec3 uCam; uniform vec4 uTile;
out vec3 vP; out vec3 vN; out vec3 vR; out vec2 vUv; out vec3 vAmb; out vec3 vBnc; out vec3 vAux; out vec4 vC; out vec4 vPr; out vec4 vX; out vec3 vRN;`;
