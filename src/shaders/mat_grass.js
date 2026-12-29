import { MATH, VS_COMMON as VS_HEAD } from './common.js';
// Overgrowth: every instance is the same 6-segment strip, reshaped per species.
// kind 0 blade, 1 moss, 2 clover, 3 flower, 4 dew. For 2/3/4 rows 0-3 are the stalk and rows 4-5 a flat card cut out in the fragment shader.
// 1 at the finger joints, where growth is worn short so the creases and the fist stay readable
const JOINTS = [[-.120,.779,.083],[-.159,.872,.128],[-.005,.811,.098],[-.024,.908,.142],[.096,.786,.108],[.090,.882,.156],[.209,.722,.107],[.227,.807,.141],[-.260,.571,.142],[-.190,.509,.110]];
const JOINT_FN = `float jointWear(vec3 p){ float d=9.; ${JOINTS.map(j => `d=min(d,abs(p.y-(${j[1].toFixed(3)}))*.8+max(0.,distance(p,vec3(${j.map(x => x.toFixed(3)).join(',')}))-.050)*2.);`).join(' ')} return smoothstep(.036,.008,d); }
`;
// Where nothing takes root: palm creases and a few worn fingertips, in rest space. The skin material reads the same function, so soil and plants agree.
export const BARE_FN = /* glsl */`
// 1 on the sides where two fingers face each other: hardly anything grows there, so a closed fist still shows its fingers
float fingerGap(vec3 p,vec3 n){ float fing=smoothstep(.64,.70,p.y); return fing*smoothstep(.42,.80,abs(n.x))*(1.-step(p.x,-.03-.42*(p.y-.64))*step(n.x,0.))*(1.-step(.165,p.x)*step(0.,n.x)); }
float segD(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float growBare(vec3 p,vec3 n){ vec4 w=textureLod(tNoise,p*5.3+.19,0.),v=textureLod(tNoise,p*13.+.6,0.); vec2 q=p.xy+(w.rb-.5)*.022+(v.rb-.5)*.012; float palm=smoothstep(.05,.45,n.z);
  float d=min(segD(q,vec2(.165,.585),vec2(.045,.605)),segD(q,vec2(.045,.605),vec2(-.055,.640))); d=min(d,min(segD(q,vec2(-.115,.575),vec2(-.020,.510)),segD(q,vec2(-.020,.510),vec2(.030,.385))));
  float c=smoothstep(.014,.003,d+.004*(v.b-.5))*palm*.07; vec3 r=p+(w.rbr-.5)*.040+(v.rbr-.5)*.026; // creases stay as furrows of short growth, no open skin
  return c; }
// moss climbs one way: distance from the wrist along the hand, the thumb on its own branch, with short tongues. Growth and retreat read the same field
float growF(vec3 p){ float s=p.y+.75*max(0.,-p.x-.11)*smoothstep(.78,.66,p.y); return .86*s-.06+(textureLod(tNoise,p*4.3+.37,0.).r-.5)*.17+(textureLod(tNoise,p*13.+.6,0.).b-.5)*.07; }
${JOINT_FN}`;
// joint list: see the top of the file
// Per-instance stage: species, growth, pose, wind and GI once per plant and frame; strips and shadow passes only fetch (engine.js, INST_FS).
// o0 root, kind (+.5 = shadow only, -1 = nothing) | o1 rise, half width | o2 bend, card size | o3 lean, pack | o4 ambient, ao | o5 bounce, hash + last-frame wind | o6 last-frame offset, pack(normal)
const INST_POINT = `void instPoint(){ gl_Position=vec4((vec2(gl_VertexID%320,gl_VertexID/320)+.5)/vec2(320.,300.)*2.-1.,0.,1.); gl_PointSize=1.; }`;
const PACK = `float P3(vec3 v){v=floor(clamp(v,0.,1.)*255.+.5);return v.x+v.y*256.+v.z*65536.;} vec3 U3(float f){return vec3(mod(f,256.),mod(floor(f/256.),256.),floor(f/65536.))/255.;}`;
export const GRASS_INST_VS = /* glsl */`${VS_HEAD}${BARE_FN}
${INST_POINT}${PACK}
uniform sampler2D tRhn; uniform vec2 uGrip; uniform float uMaskT; uniform float uDt; // one gust per 24 s: a wave that crosses the hand at t=12-13
float waveAt(vec3 b,float t){ float s=uMaskT+t-uTime-11.75-(b.x+.40)*1.3-(b.y-.5)*.25; return s<=0.||s>4.?0.:smoothstep(0.,.38,s)*1.45*(.78*exp(-s*s*2.2)+.22*exp(-s*1.1))*(1.+.18*sin(s*11.)); } float gustAt(vec3 b,float t,vec3 h){ return (textureLod(tNoise,vec3(b.xy*.55-vec2(t*.11,t*.03),.2),0.).r-.5)*2.1+sin(t*3.7+b.y*21.+h.x*6.)*.17+sin(t*7.9+h.y*40.)*.06; }
in vec3 iPos; in vec3 iNor; in vec2 iUv; in vec4 iIdx; in vec4 iWgt; in float iVert; in float iRnd; flat out vec4 o0; flat out vec4 o1; flat out vec4 o2; flat out vec4 o3; flat out vec4 o4; flat out vec4 o5; flat out vec4 o6;
void main(){ instPoint(); o0=vec4(0.,0.,0.,-1.); o1=o2=o3=o4=o5=o6=vec4(0.);
  float F=growF(iPos), room=uFront.z-F, ret=smoothstep(18.9,19.6,uMaskT), wi=ret*smoothstep(.46,.10,room); /* wi: withering ahead of the retreat */ vec3 h2=hash3(iRnd*311.7+5.); float sct=step(.955,h2.z)*step(uMaskT,18.5); room+=(sct>.5?.09+.15*fract(h2.x*91.7):.045*step(.72,h2.z)-.012)*smoothstep(-.045,.01,uFront.z); /* pioneers: a few sprouts ahead of the front */ if(room<=-.36) return; vec3 h=hash3(iRnd*917.3); float bare=growBare(iPos,iNor); room-=bare*(.55+1.9*h.x*h.x); if(room<=0.) return;
  float nail=smoothstep(.3,.7,textureLod(tRhn,iUv,2.).b); if(nail>.95) return;
  vec4 r,u; blendDQ(uDQ,iIdx,iWgt,r,u); vec3 b=dqPoint(r,u,iPos)+uOff, n=qrot(r,iNor), vdir=normalize(uCam-b); float face_=dot(n,vdir);
  // species map: slow noise picks the community, the hash picks the plant
  vec4 n1=textureLod(tNoise,iPos*2.3+.31,0.), n2=textureLod(tNoise,iPos*4.1+.67,0.); float backS=smoothstep(.25,-.35,iNor.z), arm=smoothstep(.36,.22,iPos.y)*smoothstep(.55,-.15,iNor.z), wild=max(backS*.8,arm), fing=smoothstep(.62,.70,iPos.y+max(0.,-iPos.x-.10)*1.6);
  float cush=smoothstep(.40,.92,n2.r)*(1.-.35*fing), tuft=smoothstep(.55,.92,textureLod(tNoise,iPos*9.+.4,0.).b);
  // sides where two fingers face each other: worn short and dark, so the fist reads
  float side=fingerGap(iPos,iNor); cush*=1.-.30*fing; cush*=1.-.55*side; // facing sides: short leaves and clover instead of bare felt
  float kind=0.; if(n1.r<.52-.10*fing-.25*wild) kind=h2.x<.84?1.:0.; else if(h2.x<.42) kind=1.; if(n2.b>.62&&h2.x<.17*(1.+.35*fing)) kind=2.;
  float lead=smoothstep(-.10,.30,iNor.z)*smoothstep(.16,.26,iPos.y); /* palm and finger pads: grass is the lead */ if(lead>.5){ float q=fract(h2.x*37.7); if(kind==1.){ if(q<.50) kind=0.; else if(q>.64) return; } /* fewer plants, longer ones */ else if(kind==2.&&q<.62) kind=0.; } else if(backS>.4&&fing<.6){ float q=fract(h2.x*37.7); if(kind==1.){ if(q<.60) kind=0.; else if(q>.80) return; } else if(kind==2.&&q<.68) kind=0.; }
  float mp=smoothstep(.50,.60,.7*n1.g+.3*n2.r)*smoothstep(.30,.60,iNor.z)*(1.-fing); if(mp*(1.-sct)>h.z&&kind==0.) kind=1.; /* low moss patches: the form of the hand shows through */
  bool pio=h2.z>.72; if(pio&&kind==1.&&h2.x<.75||sct>.5) kind=0.; float young=1.-smoothstep(.10,.38,uFront.z-F); // single upright shoots come first, the moss closes in between them
  // flowers are drawn from a hash of the place itself, in loose groups; most stay in bud and open one by one between t=11 and 17
  float bed=smoothstep(.52,.68,textureLod(tNoise,iPos*3.1+.83,0.).b), pf=fract(sin(dot(iPos,vec3(1271.3,3117.7,747.1)))*43758.5453), grp=textureLod(tNoise,iPos*7.3+.19,0.).r; if(h2.x>.985) kind=4.; else { vec3 c1=iPos-(iNor.z>0.?vec3(.130,.480,iPos.z):vec3(.110,.500,iPos.z)), c2=iPos-(iNor.z>0.?vec3(-.075,.560,iPos.z):vec3(-.045,.385,iPos.z)), c3=iPos-(iNor.z>0.?vec3(.045,.300,iPos.z):vec3(.060,.250,iPos.z)); float w_=(grp-.5)*.035, beds=max(max(smoothstep(.062,.018,length(c1)+w_),smoothstep(.050,.014,length(c2)+w_)),.7*smoothstep(.040,.012,length(c3)+w_)); if(fing<.6&&pf<.085*beds*beds) kind=3.; } /* three beds a side, calm ground between them */
  float bloom=h.y<.35?1.:smoothstep(0.,.10,uFront.z-(.72+.36*fract(pf*7919.)));
  // rare finds: a troop of mushrooms at the heel of the hand, fern croziers at the wrist, seed heads on the arm
  if(iNor.z>.05&&h2.y>.966&&min(distance(iPos.xy,vec2(.128,.415)),distance(iPos.xy,vec2(-.062,.470))+.006)<.024) kind=7.;
  if(h2.y>.9915&&min(distance(iPos.xy,vec2(-.012,.300)),distance(iPos.xy,vec2(.172,.325)))<.034) kind=6.; if(wild>.45&&fing<.1&&h2.y>.5&&h2.y<.5016) kind=5.;
  // ring and little finger show their backs to the camera in the fist: real leaves there, paid for by plants at the arm end, where the picture is black
  if(iPos.y<.10&&h.z>.42) return; float pad=fing*mix(1.,.45,smoothstep(-.1,.4,iNor.z))*mix(.96,1.,smoothstep(.045,.085,iPos.x)), pk=fract(h2.y*17.3); float kd=min(min(distance(iPos.xy,vec2(-.120,.779)),distance(iPos.xy,vec2(-.005,.811))),min(distance(iPos.xy,vec2(.096,.786)),min(distance(iPos.xy,vec2(.209,.722)),distance(iPos.xy,vec2(-.190,.509))))), top_=smoothstep(.058,.030,kd)*smoothstep(-.35,-.75,iNor.z); pad*=mix(.62,1.,top_); if(kind==1.&&pk<.94*pad) kind=pk<.07*pad?2.:0.; else if(kind==1.&&pk>1.-.05*pad) return; else if(kind==2.&&pk<.80*(1.-lead)*fing) kind=1.;
  bool moss=kind>.5&&kind<1.5, hero=kind>4.5; float hide=face_<(moss?-.30:-.55)?.5:0.; if(hide>0.&&(moss||kind==4.)&&h.z>.4) return;
  if(moss&&cush>.34&&h.z<.40) return; // tall cushions hide their own roots
  float late=pio&&kind<.5?.05*h.x:moss?.045*h.x:.02*h.x+(kind>1.5?.14:.05), grow=smoothstep(0.,moss?.08:mix(.20,.07,pio&&kind<.5?young:0.),room-late)*(1.-nail); if(grow<=.002) return;
  vec3 clp=hash3(dot(floor(iPos*30.+(n2.rgb-.5)*3.),vec3(1.,57.,113.))*.37+3.); float cross_=step(.80,fract(h.z*13.7)); /* a clump of neighbours shares lean and height; one blade in five crosses it */
  float bk=backS*(1.-fing)*smoothstep(.30,.40,iPos.y), rdg=0.; if(bk>.05){ vec2 p2=iPos.xy; float dr=min(min(segD(p2,vec2(.045,.420),vec2(-.070,.643)),segD(p2,vec2(.070,.420),vec2(.024,.658))),min(segD(p2,vec2(.098,.424),vec2(.124,.643)),segD(p2,vec2(.120,.420),vec2(.191,.624)))); rdg=smoothstep(.026,.006,dr+(n2.r-.5)*.012); }
  float len=mix(.006,.018,h.y*h.y)*mix(.55,1.7,tuft); len=mix(len,mix(.018,.070,h.y*h.y*h.y),wild*step(.45,h2.z)*(1.-.72*fing)*mix(.45,1.15,tuft)); len*=1.+.10*fing; if(pio) len=mix(len,mix(.009,.017,h.y),young);
  if(kind<.5) len=mix(len,mix(.014,.066,h.y*h.y)*mix(.70,1.25,tuft)*(1.-.45*fing)*mix(.72,1.30,clp.x)*(fract(h.x*7.3)<.20?.55:1.),lead*(1.-.6*young)); if(kind<.5&&lead<.5) len=max(len,mix(.011,.029,h.y)*pad*(.7+.6*clp.x)); { float rs=smoothstep(.80,.35,abs(iNor.z)), tall=step(.93,fract(h.z*31.7)); if(kind<.5) len*=mix(1.,mix(.60,1.12,tall),rs)*mix(1.,.42,mp)*(1.-.46*fing*smoothstep(.35,.85,iNor.y)*(1.-.7*tall)); if(kind<.5) len=mix(len,mix(.012,.034,h.y*h.y)*mix(1.25,.50,rdg)*mix(.75,1.25,clp.x),bk*(1.-young)*.8); if(sct>.5) len=mix(len,mix(.022,.036,h.y),young); } /* outline a third shorter, a few tall blades */ if(moss) len=mix(.0022,.0050,h.y)+cush*cush*.0150; if(kind>1.5) len=mix(.009,.019,h.y)*(1.-.3*fing); if(kind>2.5) len=mix(.017,.032,h.y)*(1.-.3*fing)+cush*.004; if(kind>3.5) len=mix(.004,.013,h.y)+cush*.006; if(kind>4.5) len=mix(.030,.052,h.y); if(kind>5.5) len=mix(.060,.092,h.y); if(kind>6.5) len=.004+cush*.008;
  if(kind==3.) len*=mix(.55,1.,bloom); len*=grow*(1.-.50*side)*(kind<.5?mix(1.,.30+.70*smoothstep(.02,.22,room-late),lead):1.); /* blades keep lengthening long after they break the skin */ if(side>.4&&kind>2.5) return; /* roots under tall cushions are never seen: they pay for the leaves on the flanks */ float wear=jointWear(iPos); { float un=fing*smoothstep(.0,.45,iNor.z)*(1.-side); len*=1.+un*(2.4*h.y*h.y*h.y-.35)+(kind<.5?.9*pad:0.); } float gap_=fing*(1.-lead)*smoothstep(.12,.52,abs(iNor.x))*(1.-step(.165,iPos.x)*step(0.,iNor.x)); len*=(1.-(.90-(kind<.5?.26*pad*(1.-lead):0.))*wear)*(1.-.72*gap_); /* flanks of the finger backs: short and dark, so a closed fist keeps its fingers apart */ float fk=uGrip.x*fing; if(kind<.5) len=min(len,.052)*mix(1.,mix(.13,.58,top_),fk)*mix(1.,.68,uGrip.x*lead*(1.-fing)); else if(moss) len*=mix(1.,.62,fk); if(moss&&wear>.35&&h.z>.30) return; /* joints are worn thin, the pads between them grow uneven */ if(wear>.4&&kind>1.5&&h.z>.35) return;
  float ey=kind<.5?1.-smoothstep(3.3,4.1,uMaskT):0.; len=mix(len,min(len*.68,mix(.013,.020,h.y)),ey); /* the first shoots are short */
  vec3 lean=normalize(cross(n,vec3(h.z-.5,h2.y-.5,h.x-.5)+1e-3)); vec3 comb=normalize(vec3(n2.b-.5,.35,n1.b-.5)); float gr_=kind<.5?lead:0.; float lay=kind<.5?pad*(1.-lead):0.; vec3 up=normalize(n*(1.-.58*gr_-.62*lay)+qrot(r,vec3(0.,1.,0.))*.75*lay+vec3(0.,(.40+.35*gr_)*(1.-lay),0.)+lean*(h2.z*(moss?.5:.75)+.55*gr_*h.x)+comb*.45+(kind<.5?((clp-.5)*1.5+cross_*lean*1.1)*(1.-.5*young):vec3(0.))+(pio&&kind<.5?young*(lean*.55+vec3(0.,.75,0.)):vec3(0.)));
  if(ey>0.) up=normalize(mix(up,normalize(n*.55+vec3(0.,1.,0.)+lean*.45*(h.x-.2)),ey));
  // travelling gusts, stiffer when short
  float blow=1.+.8*smoothstep(.70,.95,uFront.z), wv=waveAt(b,uTime), gust=gustAt(b,uTime,h)*blow+4.2*(1.-.60*backS)*wv*(.75+.5*h.x)/(1.+len*26.), dg=gustAt(b,uTime-uDt,h)*blow+4.2*(1.-.60*backS)/(1.+len*26.)*waveAt(b,uTime-uDt)*(.75+.5*h.x)-gust; /* the wind picks up once the hand is covered */ vec3 wind=vec3(.9,.08,.35)*(gust*sat(len*26.)+4.6*wv*(kind==3.?.25:1.-.65*backS)*(sat(len*95.)-sat(len*26.))); /* in the gust the short leaves bow too */ dg+=4.6*(kind==3.?.25:1.-.65*backS)*(waveAt(b,uTime-uDt)-wv)*(sat(len*95.)/max(sat(len*26.),.02)-1.);
  vec3 droop=vec3(0.,-1.,0.)*(.25+.65*h.x+(kind<.5?.75*clp.y*sat(len*22.):0.))*sat(len*34.)*(kind<.5?.45:1.)+(kind<.5?(vec3(.16,1.10,.12)+(clp-.5)*1.5)*(1.-lay)*(.35+1.05*h.x)*(1.-wi):vec3(0.))+(sct>.5?young*(lean*2.6-n*1.1)*sq(1.-grow):vec3(0.))+lean*.45+wind+vec3(0.,-1.7,0.)*wi*sat(len*60.); droop*=1.-.75*ey; if(hero&&kind<5.5){ droop*=.40; dg*=.40; } if(kind==6.) dg=0.;
  float w=mix(.00065,.00150,h2.y)*mix(1.,1.45,wild*h.y); w*=(1.+.75*gr_*h.y)*(1.+.45*sct*young); if(moss) w=mix(.0015,.0021,h2.y); w*=1.-.42*ey; if(kind>1.5) w=.00034; w*=moss?smoothstep(0.,.7,grow):sqrt(sat(grow*2.))*(pio?1.+.5*young:1.);
  float sz=kind<2.5?mix(.0036,.0070,h2.y):kind<3.5?mix(.0058,.0098,h2.y):kind<4.5?mix(.0009,.0024,h2.y*h2.y):kind<5.5?mix(.011,.016,h.z):mix(.0085,.0165,h.z*h.z); sz*=smoothstep(.25,1.,grow); if(kind==3.) sz*=mix(.30,1.08,bloom); if(kind==2.&&backS>.35&&fing<.3&&h.x>.80){ sz*=2.3; } /* a few larger leaves on the back */ if(kind==7.) up=normalize(n+vec3(0.,.75,0.)+lean*.35);
  if(kind==6.){ vec3 out_=normalize(vec3(b.x>.08?.8:-.8,.25,.45)+lean*.35); up=normalize(n*.55+vec3(0.,.85,0.)+out_*.25+wind*.25); droop=out_/.55; w=.0125*sat(grow*1.4); sz=1.-.75*smoothstep(.35,1.,grow); }
  giFetch(int(iVert+.5),vAmb,vBnc,vAux); vec4 r2,u2; blendDQ(uDQp,iIdx,iWgt,r2,u2); vec3 b2=dqPoint(r2,u2,iPos)+uOff;
  o0=vec4(b,kind+(hide>0.?hide:.2*wi)); o1=vec4(up*len,w); o2=vec4(droop*.55*len,sz); o3=vec4(lean,P3(vec3(h.x,n1.b,h2.z))); vAux.x*=(1.-min(.96,mix(.70,.98,smoothstep(.100,.125,iPos.x))*side*(.70+.6*h.x)))*(1.-.60*wear*fing)*(1.-.92*gap_)*mix(1.,mix(.48,1.25,smoothstep(-.45,.60,n.y)),fing); { float hollow=smoothstep(.1,.5,iNor.z)*smoothstep(.23,.09,distance(iPos.xy,vec2(.03,.53)))*(1.-side); vAux.x=mix(vAux.x,.34+.66*vAux.x,hollow); // the cupped palm keeps enough light for clover and flowers
    float cl=textureLod(tNoise,iPos*3.3+.47,0.).r; vAux.x*=mix(1.,mix(.13,1.42,smoothstep(.40,.58,.62*cl+.38*textureLod(tNoise,iPos*13.+.7,0.).r+.10*(h.x-.5))),backS*(kind==3.?.3:.9)*(1.-.5*fing)); } // from behind: lit tussocks with shaded gaps between them
  if(fk>0.){ float lt=n.x*.80+n.y*.45+n.z*.15, g_=mix(.10,1.,smoothstep(-.30,.12,lt))*(1.+.95*smoothstep(.30,.68,lt)*smoothstep(1.02,.80,lt)); g_=mix(1.,g_,fk); vAux.x*=g_; vAmb*=g_; vBnc*=g_; } /* fist: each finger dark on the side away from the key light, a light edge towards it */
  { float rg=mix(1.,mix(.40,1.75,rdg),bk*(kind==3.?.3:1.)); vAux.x*=rg; vAmb*=mix(1.,rg,.75); vBnc*=mix(1.,rg,.75); } if(lead>.5&&(moss||kind==2.)) vAux.x*=mix(.46,1.,young); if(gr_>.5){ vAux.x=max(vAux.x,mix(.52,1.15,h.y)); vAmb*=mix(1.55+2.6*h.y*h.y,1.1+.8*h.y,young); } if(lay>.3){ vAux.x=max(vAux.x,mix(.22,.92,h.y)*(1.-.97*gap_)*(1.-.45*wear)); vAmb*=(1.+1.1*h.y)*(1.-.70*gap_); } /* tall blades stand in the light, short ones in their shade */ if(pio||moss) vAmb*=1.+1.8*young; if(pio&&kind<.5||moss) vAux.x=mix(vAux.x,max(vAux.x,.9),young); { float sh=1.+1.7*wv*wv*(1.-.88*backS); vAmb*=sh; vAux.x*=sh; } vAux.x=mix(vAux.x,max(vAux.x,1.),ey); vAmb*=1.+4.*ey; vBnc*=1.+2.*ey; vAux.x=min(vAux.x,3.9)+4.*floor(ey*63.+.5); /* the shade needs to know the first shoots */ o4=vec4(vAmb,vAux.x); o5=vec4(vBnc,floor(h2.y*255.+.5)+clamp(dg*.25+.5,0.,.999)); o6=vec4(b2-b,P3(n*.5+.5)); }`;
export const GRASS_VS = /* glsl */`${VS_HEAD}${PACK}
uniform highp sampler2D tI0; uniform highp sampler2D tI1; uniform highp sampler2D tI2; uniform highp sampler2D tI3; uniform highp sampler2D tI4; uniform highp sampler2D tI5; uniform highp sampler2D tI6; uniform float uPx;
in vec3 position; in vec3 iPos; in float iId; out vec4 vF; flat out float vM; // iId: which plant this strip draws, see engine.js plants()
void main(){ gl_Position=vec4(9.,9.,9.,1.); vP=vN=vR=vRN=vAmb=vBnc=vAux=vec3(0.); vUv=vec2(0.); vC=vPr=vF=vec4(0.); vX=vec4(0.,0.,0.,1.); vM=0.; int pl=int(iId+.5); ivec2 id=ivec2(pl%320,pl/320);
  vec4 a0=texelFetch(tI0,id,0); if(a0.w<0.) return; float kind=floor(a0.w+.01);
#ifndef DEPTH
  if(a0.w-kind>.25) return;
#else
  if(kind==4.) return;
#endif
  vec4 a1=texelFetch(tI1,id,0),a2=texelFetch(tI2,id,0),a3=texelFetch(tI3,id,0),a6=texelFetch(tI6,id,0); vec3 b=a0.xyz, lean=a3.xyz, n=normalize(U3(a6.w)*2.-1.), vdir=normalize(uCam-b), k3=U3(a3.w); float t=position.y,row=floor(t*6.+.5),w=a1.w,sz=a2.w; bool moss=kind==1., card=kind>1.5&&kind!=6.; float ws=card?min(t*2.,1.):t;
#ifdef DEPTH
  if(moss&&k3.z>.55) return;
#endif
  vec3 up=normalize(a1.xyz);
  if(kind==6.){ // crozier: the frond unrolls as it matures
    vec3 q=b,tn=up,ln=normalize(a2.xyz-up*dot(a2.xyz,up)); float L=length(a1.xyz)/6.; for(float k=0.;k<5.5;k+=1.){ if(k>=row) break; float g=(k+.5)/6., th=.9*g*g+sz*6.5*g*g*g; tn=up*cos(th)+ln*sin(th); q+=tn*L; } vec3 sd=normalize(cross(tn,vdir)+ln*.15); vP=q+sd*position.x*w; vN=normalize(cross(sd,tn)+sd*position.x*.35); if(dot(vN,vdir)<0.) vN=-vN; }
  else { float s=card?min(t*2.,1.):t; vec3 ax=a1.xyz*s+a2.xyz*s*s, tan_=normalize(a1.xyz+a2.xyz*s*2.), sd=normalize(cross(tan_,normalize(lean+vdir*.6)+1e-4)), c=b+ax; if(moss) w*=1.-t*t; else if(!card) w*=(1.-pow(t,2.2))*(.72+.28*smoothstep(0.,.35,t));
    if(card){ w=max(w,.75*distance(uCam,b)/uPx); sd=normalize(cross(tan_,vdir)+1e-4); } // a stalk never gets thinner than a pixel
    if(card&&row>3.5){ vec2 q=vec2(position.x,row<4.5?-1.:1.); if(row>5.5) q=vec2(0.,1.); vec3 face=kind<2.5?normalize(up+vec3(0.,.25,0.)+lean*.5):kind<3.5?normalize(up+vdir*.75+lean*.3):vdir, X=normalize(cross(face,lean+.013)), Y=cross(face,X);
      if(kind==5.){ Y=tan_; X=normalize(cross(Y,vdir)); c+=Y*sz*.9; X*=.21; } if(kind==7.){ Y=normalize(up-vdir*dot(up,vdir)*.75); X=normalize(cross(Y,vdir)); c+=Y*sz*.80; }
      vP=c+(X*q.x+Y*q.y)*sz+face*(kind<3.5?dot(q,q)*sz*(kind<2.5?.13:.16):0.); vN=kind>3.5?vdir:normalize(mix(face,kind<2.5?face:n,.2)); if(dot(vN,vdir)<0.) vN=-vN; }
    else { vP=c+sd*position.x*w; vN=normalize(cross(sd,tan_)+sd*position.x*.6); if(dot(vN,vdir)<0.) vN=-vN; vN=normalize(mix(vN,n,moss?.7:.30)); } }
  vR=iPos; vRN=up*(1.+5.*min(a0.w-kind,.2)); /* its length carries the withering */ vUv=vec2(position.x,t); vM=kind;
#ifndef DEPTH
  vec4 a4=texelFetch(tI4,id,0),a5=texelFetch(tI5,id,0); vAmb=a4.xyz; vAux=vec3(mod(a4.w,4.),.01,floor(a4.w*.25)/63.); vBnc=a5.xyz; vF=vec4(k3,floor(a5.w)/255.); vC=uVPnj*vec4(vP,1.); float wl=length(a1.xyz); vPr=uPrevVP*vec4(vP+a6.xyz+vec3(.9,.08,.35)*((fract(a5.w)-.5)*4.*sat(wl*26.)*.55*wl*ws*ws),1.); // the wind moves the tip, not the root
#endif
  gl_Position=uVP*vec4(vP,1.); }`;
export const GRASS_MAT = /* glsl */`#ifdef GRASS
  { float t=vUv.y, k=vM, wi=sat(length(vRN)-1.); m.n=N; m.id=6.; m.trans=k>.5&&k<1.5?0.:1e-6; /* >0 keeps the shadow lookup alive for lights behind the blade */ vec3 hue=mix(vec3(.62,1.,.46),vec3(1.12,1.,.50),smoothstep(.15,.85,vF.y)); // bluish to yellow communities
  if(k<.5){ m.alb=mix(vec3(.030,.052,.012),vec3(.125,.190,.038),pow(t,.8))*hue*mix(.65,1.35,vF.x); float pio=step(.72,vF.z), dry=step(.90,fract(vF.z*7.3)); m.alb=mix(m.alb,vec3(.30,.22,.10),(1.-pio)*max(dry*.85,smoothstep(.80,1.,t)*step(.55,vF.w)*.7)); m.alb+=pio*smoothstep(.35,1.,t)*vec3(.045,.085,.008); /* first shoots are fresh, with light tips */
    m.alb*=1.+.75*t*smoothstep(.03,.07,vR.z-.36*max(0.,vR.y-.64)); /* the palm lies in half shade: its blades are fresher */
    { float e_=smoothstep(.40,.90,dot(normalize(vRN),normalize(uLPos[0]-vP))); vec3 c_=mix(m.alb,lum(m.alb)*vec3(.80,1.08,.50),.55*e_); m.alb=c_*mix(1.,mix(.20,.72,vF.x*vF.x)*mix(.45,1.,t),e_); m.alb*=fract(vF.z*11.7)<.10?.45:1.; m.alb*=1.+(1.-e_)*3.2*t*smoothstep(.12,.34,uFront.z-.86*vR.y+.06)*smoothstep(.26,.09,distance(vR.xy,vec2(.02,.48)))*smoothstep(-.2,.4,vRN.z+.3)*step(.02,vR.z); } /* blades that face the key light: calmer green, each its own tone, dark roots; some old dark blades everywhere */
    float rib=abs(vUv.x); m.alb*=1.-.30*smoothstep(.22,.0,rib); m.n=normalize(N+.10*sin(rib*24.)*normalize(cross(N,V)+1e-4)); m.rough=.38+.14*vF.x; aoM=mix(.16,1.,smoothstep(0.,.75,t)); if(vAux.z>0.){ m.alb=mix(m.alb,vec3(.105,.185,.036)*hue*mix(.75,1.25,vF.x)*mix(.55,1.1,t),vAux.z); aoM=mix(aoM,1.,.8*vAux.z); } }
  else if(k<1.5){ m.alb=mix(vec3(.026,.042,.009),mix(vec3(.125,.185,.026),vec3(.080,.150,.046),vF.y),pow(t,.6))*mix(.8,1.7,vF.x*vF.x+.2*vF.z); m.rough=.85; aoM=mix(.20,1.,t); }
  else if(k>5.5&&k<6.5){ // fern: alternate pinnae with toothed edges on a dark rachis
    float ax=abs(vUv.x), env=pow(1.-t,.75)*smoothstep(.06,.36,t), ph=t*20.-ax*2.6+(vUv.x>0.?.5:0.), f=abs(fract(ph)-.5)*2., u=ax/max(env,.01); bool ra=ax<.050*(1.2-t); if(!ra&&(u>1.||f>.94*sqrt(max(1.-u*u,0.))+.05*sin(ax*60.)*(1.-u))) discard;
    m.alb=ra?vec3(.060,.070,.022):mix(vec3(.030,.082,.020),vec3(.060,.135,.030),t*.6+.4*u)*(1.-.30*smoothstep(.16,.0,f)); m.n=normalize(N+.35*(fract(ph)-.5)*vec3(0.,1.,0.)); m.rough=.55; aoM=mix(.4,1.,t); }
  else { vec2 q=vec2(vUv.x,(t*6.-4.)*2.-1.); float a=atan(q.x,q.y)+vF.x*.5, d=length(q);
    if(t<.5){ m.alb=k==5.?vec3(.34,.36,.14):k==3.?vec3(.12,.17,.045):vec3(.075,.105,.030); m.rough=.55; aoM=k==5.?1.:mix(k==3.?.55:.25,.95,t*2.); if(k>3.5&&k!=5.) discard; }
    else if(t<.665) discard;
    else if(k<2.5){ float s=a*3./6.2831853, f=abs(fract(s)-.5)*2.; f=1.-f; float edge=.96*pow(sat(sin(f*PI*.5)),.42)*(1.-.16*smoothstep(.72,1.,f)); if(f<.07&&d>.1||d>edge) discard; // three heart shaped leaflets
      float vein=smoothstep(.10,.0,1.-f)+.35*smoothstep(.8,1.,sin((d*2.-(1.-f))*30.)); float chev=smoothstep(.09,.0,abs(d-.50-.16*f)); m.alb=mix(vec3(.040,.088,.022),vec3(.062,.125,.030),vF.x)*(1.-.25*vein)+chev*vec3(.075,.095,.060); m.alb*=mix(.55,1.,smoothstep(0.,.35,d)); m.rough=.62; m.f0=.025; }
    else if(k<3.5){ bool daisy=vF.y>.38; float np=daisy?13.:5., f=1.-abs(fract(a*np/6.2831853)-.5)*2.; float pw=daisy?.55:.42, edge=mix(daisy?.42:.35,.97,pow(f,pw))*(daisy?.94+.06*sin(floor(a*np/6.2831853)*7.):1.); if(d>edge) discard;
      vec3 pet=daisy?vec3(.62,.60,.55):vF.w>.45?vec3(.20,.13,.46):vec3(.60,.42,.05); m.alb=pet*mix(.42,1.,smoothstep(.15,.62,d))*mix(.45,1.,smoothstep(.05,.45,f))*(.90+.10*sin(f*22.)); m.rough=.62; float eye=daisy?.27:.15; if(d<eye){ m.alb=mix(vec3(.30,.13,.01),vec3(.62,.38,.03),texture(tNoise,vec3(q*3.,vF.x)).b); m.n=normalize(N+.7*(q.x*normalize(cross(N,vec3(0.,1.,.01)))+q.y*vec3(0.,1.,0.))/eye*d); m.rough=.8; } }
    else if(k>4.5&&k<5.5){ // seed head: paired spikelets, narrowing upwards
      float y=q.y*.5+.5, tp=sin(PI*pow(clamp(y*.94+.04,0.,1.),.62)), ax=abs(q.x)/max(tp,.05), c=fract(y*8.+(q.x>0.?.5:0.)-ax*.75)-.5; float e=length(vec2((ax-.42)/.54,c/.47)); bool st=abs(q.x)<.09; if(!st&&(e>1.||ax>.95)) discard;
      m.alb=st?vec3(.17,.19,.07):mix(vec3(.27,.25,.12),vec3(.09,.075,.035),smoothstep(.30,1.,e))*(.75+.4*vF.x)*mix(.8,1.1,y); m.rough=.75; m.n=normalize(N+.7*vec3(q.x,-c*.5,0.)); }
    else if(k>6.5){ // small capped mushroom
      vec3 Y=normalize(vRN-V*dot(vRN,V)*.75), X=normalize(cross(Y,V)); vec2 c=vec2(q.x/.86,(q.y-.16)/.74); float dc=length(c); m.id=2.; m.trans=0.; m.rough=.42;
      if(dc<1.&&q.y>.12-.10*(1.-c.x*c.x)){ m.n=normalize(X*c.x+Y*c.y*1.05+V*sqrt(1.-dc*dc)); float st=.5+.5*sin(atan(c.x,c.y+.5)*46.); m.alb=mix(vec3(.30,.115,.032),vec3(.50,.33,.16),smoothstep(.55,1.,dc)*(.6+.4*st)); m.alb=mix(m.alb,vec3(.17,.055,.018),smoothstep(.45,.0,dc)*.6); m.coat=.25; m.sss=.3; }
      else if(abs(q.x+.10*sin(q.y*2.+vF.x*6.))<.115&&q.y<.2){ float x=(q.x+.10*sin(q.y*2.+vF.x*6.))/.115; m.n=normalize(X*x+V*sqrt(max(1.-x*x,.02))); m.alb=mix(vec3(.20,.12,.06),vec3(.50,.42,.30),q.y*.5+.6)*mix(1.,.35,smoothstep(-.25,.15,q.y)); m.rough=.6; }
      else discard; }
    else { if(d>1.) discard; float z=sqrt(1.-d*d); vec3 X=normalize(cross(vec3(0.,1.,0.),V)),Y=cross(V,X); m.n=normalize(V*z+X*q.x+Y*q.y); m.alb=vec3(.012,.020,.006); m.rough=.07; m.f0=.03; m.coat=1.; vec3 L=normalize(uLPos[0]-vP); m.emi=uLCol[0]*(.022*vec3(.8,1.,.6)*pow(sat(dot(m.n,normalize(-L+V*.9))),6.)+.35*smoothstep(.965,.99,dot(m.n,normalize(L+V)))); m.emi*=(.35+.65*sat(vAux.x))*smoothstep(.08,.26,vR.y); } }
  if(k!=4.&&k!=5.&&!(k==3.&&t<.5)) m.alb*=(k>2.5?1.05:1.45)*mix(.14,1.,smoothstep(.18,.72,vAux.x)); if(wi>0.) m.alb=mix(m.alb,lum(m.alb)*mix(vec3(2.25,1.55,.40),vec3(1.25,.72,.28),wi),wi*(k==3.?.6:.95)); /* yellow, then brown */ }
#endif`;
