// Machined endoskeleton. ids: 0 chrome, 1 dark steel, 2 rubber, 3 brass, 4 lens, 5 brushed plate. m.fib = direction the highlight spreads (across the grain).
export const METAL_MAT = /* glsl */`#ifdef METAL
  float id=floor(vM), rd=fract(vM)*256./251., pk=0., pg=0.;
  if(id>6.5){ // conductors (7) and shell slits (8): the part hash holds the finger, thumb 0 to little finger 4. Unlit they are plain brass and gunmetal
    float fi=floor(fract(vM)*256./40.), run=fi*.25+distance(vR,vec3(.059,.518,.118))/1.6, a=uPow.z-run, b=uPow.w-run, sup=sat((uPow.y-.12*fi)/.35);
    pk=sup*(smoothstep(0.,.05,a)*exp(-6.*max(a,0.))+.40*smoothstep(0.,.07,b)*exp(-5.*max(b,0.))); pg=sup*smoothstep(.02,.35,a); if(id<7.5){ pk*=.75; pg*=.30; id=3.; } else id=1.; rd=.5; } vec3 f=normalize(vF.xyz), w=pow(abs(restN),vec3(6.));w/=w.x+w.y+w.z;
  vec4 t=texture(tMetal,vR.zy*3.3+rd)*w.x+texture(tMetal,vR.xz*3.3+rd)*w.y+texture(tMetal,vR.xy*3.3+rd)*w.z, nA=texture(tNoise,vR*5.+rd), nB=texture(tNoise,vR*24.);
  float ao0=sat(vAux.x), seam=smoothstep(.42,.06,ao0), smudge=smoothstep(.35,.85,nA.r*.7+nB.b*.3), scr=smoothstep(.02,.30,t.a-.26), nc=length(fwidth(N));
  float fine=smoothstep(.0011,.00035,length(fwidth(vR)));   // sub-pixel scratches and wear fade out instead of sparkling
  float ew=(id<.5||(id>1.5&&id<4.5))?0.:.5*smoothstep(.22,.75,length(fwidth(vN)))*smoothstep(.15,-.30,restN.z);   // back and sides only, plates and boxes: .5 where a bevel is under about two pixels wide. It mirrors a lamp somewhere, so it would draw a bright line round every part
  m.metal=1.; m.id=5.; m.n=bumpN(N,t.b*.00010*uBump.y*fine); float lap=0.; vec3 fr=f;
  if(id<.5){ m.alb=vec3(.80,.815,.84); m.rough=.125+.08*smudge+.08*scr; m.aniso=.25; }
  else if(id<1.5){ m.alb=vec3(.250,.262,.288)*mix(.7,1.25,rd)*(1.-.15*smoothstep(.45,.85,-restN.z)); m.rough=.37+.03*smudge+.08*scr; m.aniso=.35; }
  else if(id<2.5){ m.alb=vec3(.010); m.metal=0.; m.rough=.58+.2*nB.b; m.f0=.03; m.coat=.08; }
  else if(id<3.5){ m.alb=vec3(.58,.37,.17); m.rough=.19+.16*smudge+.1*scr; m.aniso=.2; }
  else if(id<4.5){ float c=pow(max(dot(N,V),0.),2.), pl=uPow.x; m.alb=vec3(.02); m.metal=0.; m.rough=.12; m.coat=1.; m.emi=(vec3(1.,.02,.008)*(.35+2.2*c)+vec3(1.,.30,.10)*7.*pow(c,6.))*pl; }
  else if(id>5.5){ vec3 sd=cross(restN,f); float l=length(sd); sd=l>.3?sd/l:normalize(cross(restN,vec3(.3,.9,.2))); vec3 al=cross(sd,restN); vec2 q=vec2(dot(vR,sd),dot(vR,al)), px=fwidth(q)+1e-6;   // black oxide: large flats that would mirror a lamp
    float br=mix(.5,texture(tNoise,vec3(q.x*46.,q.y*1.1,rd)).r,smoothstep(.0014,.0004,px.x)), b2=texture(tNoise,vec3(q.x*9.,q.y*2.,rd+.4)).g;
    vec2 c=vec2(.0210,.0290), g=abs(fract(q/c+vec2(rd,rd*3.7))-.5)*c, ln=(1.-smoothstep(vec2(.00035),vec2(.00035)+px,g))*min(vec2(1.),.0006/px); float cut=max(ln.x,ln.y);   // engraved panel lines, one pixel at least but fainter with distance
    vec2 k=fract(q/c+vec2(rd,rd*3.7)); float tk=step(.12,k.x)*step(k.x,.34)*step(.58,k.y)*step(k.y,.86)*step(.5,fract(k.y*25.))*smoothstep(.0007,.0003,max(px.x,px.y));   // a short row of cooling slits
    m.alb=vec3(.085,.090,.100)*mix(.8,1.2,rd)*mix(.62,1.38,br)*mix(.75,1.25,b2)*(1.-.75*max(cut,tk)); m.rough=.42+.16*(br-.5)+.06*scr+.2*max(cut,tk); m.aniso=.45; fr=al; }
  else { float z=dot(vR,f), px=length(fwidth(vR)), br=mix(.5,texture(tNoise,vec3(z*42.,rd,.3)).r,fine), b2=mix(.5,texture(tNoise,vec3(z*12.,.7,rd)).g,smoothstep(.004,.0012,px));   // turned finish: lines run round the part, the highlight stretches along it
    m.n=normalize(m.n+qrot(vX,f)*(vF.w-.5)*.50);   // plates are crowned along their length, so a reflection rolls over them as the hand turns
    m.alb=vec3(.290,.304,.332)*mix(.82,1.15,rd)*mix(.70,1.30,br)*mix(.84,1.16,b2)*(1.+.45*scr*fine); m.rough=.25+.10*(br-.5)+.06*(b2-.5)+.06*scr; m.aniso=.6; fr=f; }   // brushed plate
  m.rough=max(m.rough,mix(.34,0.,fine)*smoothstep(.05,.5,nc));   // small parts whose normals turn within a pixel read as satin
  m.fib=normalize(qrot(vX,fr));
  if(uTheme.x>0.&&vR.y<.42&&uFront.x>.3){ float cs=smoothstep(-.085,.015,maskField(vR)-uFront.x)*smoothstep(.42,.36,vR.y); m.alb*=1.-.5*cs; aoM*=1.-.5*cs; }   // contact shadow of the skin cuff (SKIN+MOTION)
  if(m.metal>.5){ // handling wears the coating off tight bevels (normal turning fast per unit length), down to bright steel
    float cv=length(fwidth(vN))/(length(fwidth(vP))+1e-6), wear=fine*(1.-ew)*smoothstep(260.,760.,cv)*smoothstep(.30,.62,nB.b*.6+nA.b*.4+scr*.2); m.alb=mix(m.alb,id>2.5&&id<3.5?vec3(.78,.56,.30):vec3(.50,.51,.53),wear*(id>.5?.85:0.)); m.rough=mix(m.rough,.20,wear*.7);
    // oil film pools in the seams; soot dust sits on top of it
    float oil=seam*smoothstep(.25,.75,nA.b*.5+nB.r*.5), soot=(id>4.5&&id<5.5?.12:.6)*smoothstep(.55,1.05,nB.r*.55+nA.b*.45+seam*.25);
    m.alb*=mix(vec3(1.),vec3(.34,.29,.24),oil*.8); m.coat=oil*.8; float nv0=sat(dot(N,V)); m.alb*=1.+oil*.14*cos(6.2832*(vec3(0.,.33,.67)+nv0*1.6+nA.r));   // thin-film sheen
    { vec3 cl=vec3(.056,.514,.150)-vR; float d2=dot(cl,cl), fl=max(uPow.x-1.,0.)*.12+.22*min(uPow.x,1.); if(d2<.05&&fl>.01) m.emi+=vec3(1.,.034,.014)*m.alb*(fl*aoM*sat(.15+dot(restN,cl)*inversesqrt(d2))*.0024/(d2+.0016)*smoothstep(.05,.02,d2)); }   // the core lights the palm around it: a soft share of the ignition and a faint halo afterwards; the light itself, with shadows, is theme.glow
    if(uPow.x>1.){ vec3 pn=vec3(-.079,-.106,.991), cl=vec3(.056,.530,.066)-vR; float d2=dot(cl,cl), h=dot(vR-vec3(.0589,.5176,.1181),pn)+.056, bv=smoothstep(.0,-.45,dot(V,qrot(vX,pn)));   // seen from behind: whatever lies inside the back cover catches the ignition, so it shows in seams, gaps and round the rim
      if(d2<.05&&bv>0.) m.emi+=vec3(1.,.034,.014)*(m.alb*1.7+.03)*(uPow.x-1.)*aoM*bv*smoothstep(-.0128,-.0105,h)*(.35+.65*sat(dot(restN,cl)*inversesqrt(d2)))*0.00220/(d2+.0020)*smoothstep(.05,.012,d2); }
    m.emi+=vec3(1.,.042,.018)*(pk*16.+pg*.60)+vec3(1.,.34,.13)*pk*pk*7.;   // power-up: a hot front, then a dim standing light
    m.alb*=(1.-soot*.5)*(1.-.72*ew); m.rough=max(mix(m.rough,.55,soot*.6),.5*ew);
    }
#endif`;
// Telescoping rams: every vertex rebuilds both anchors from its own data, then the barrel (rigid to anchor A) and the rod (rigid to B) aim at each other.
// mat.z = 1 + radius/.00015, mat.w = angle*128/2pi + 128 if rod, fiber = (B-A, t along the axis), skinIndex.x/.y = the two bones. See ram() in tools/build_bionic.py.
export const METAL_VS = /* glsl */`
// One function per pose array, like BLEND in common.js: an array parameter is copied for every vertex
#define RAM(NAME,q) void NAME(vec3 A,vec3 B,vec3 n,vec3 p,float t,float L,bool rod,out vec3 oP,out vec3 oN,out vec4 oQ){ int i=int(skinIndex.x+.5)*2,j=int(skinIndex.y+.5)*2; vec3 a=dqPoint(q[i],q[i+1],A),b=dqPoint(q[j],q[j+1],B),d0=(B-A)/L,d=normalize(b-a); vec3 e=qrot(q[i],d0); float c=dot(e,d); vec4 k=normalize(vec4(cross(e,d),1.+c)), r=q[i]; oQ=vec4(k.w*r.xyz+r.w*k.xyz+cross(k.xyz,r.xyz),k.w*r.w-dot(k.xyz,r.xyz)); vec3 o=p-A-d0*t*L; oP=(rod?b-d*(1.-t)*L:a+d*t*L)+qrot(oQ,o); oN=qrot(oQ,n); }
RAM(ramA,uDQ)
RAM(ramB,uDQp)
// Servo parts follow the curl of 90 ms ago (uDQl). mat.z = 60: slides along fiber by (mat.w-128)*.1 mm per radian; mat.z >= 100: turns round fiber, radius (mat.z-100)*.0002, angle mat.w. skinIndex.y = the bone across the joint.
uniform vec4 uDQl[38]; uniform vec4 uDQlp[38];
float bend(vec4 a,vec4 b){ float c=2.*asin(min(1.,length(a.w*b.xyz-b.w*a.xyz-cross(a.xyz,b.xyz)))); return c*c/(c+.12); }   // eased near zero: no kink as a finger passes its rest pose
void servoVS(inout vec3 P,inout vec3 Pp,inout vec3 N,vec4 X){ int i=int(skinIndex.x+.5)*2,j=int(skinIndex.y+.5)*2; float c=bend(uDQl[i],uDQl[j]),c0=bend(uDQlp[i],uDQlp[j]); vec3 d=fiber.xyz;
  if(mat.z<99.5){ d=qrot(X,d)*(mat.w-128.)*.0001; P+=d*c; Pp+=d*c0; return; }
  vec3 u=normalize(vec3(0.,0.,1.)-d*d.z),s=cross(d,u); float r=(mat.z-100.)*.0002,h=mat.w*PI/128.,g=1.6; vec3 o=cos(h)*u+sin(h)*s; c*=g; c0*=g;
  P+=qrot(X,r*(cos(h+c)*u+sin(h+c)*s-o)); Pp+=qrot(X,r*(cos(h+c0)*u+sin(h+c0)*s-o)); vec3 a=qrot(X,d); N=N*cos(c)+cross(a,N)*sin(c)+a*dot(a,N)*(1.-cos(c)); }
void ramVS(vec3 p,vec3 n,inout vec3 P,inout vec3 Pp,inout vec3 N,inout vec4 X){ if(mat.z<.5) return; if(mat.z>59.5){ servoVS(P,Pp,N,X); return; }
  float r=(mat.z-1.)*.00015,L=length(fiber.xyz),h=mod(mat.w,128.)*PI/64.; vec3 d=fiber.xyz/L,u=normalize(vec3(0.,0.,1.)-d*d.z),s=cross(d,u),A=p-r*(cos(h)*u+sin(h)*s)-d*fiber.w*L,B=A+fiber.xyz,q; bool rod=mat.w>127.5; vec4 k;
  ramB(A,B,n,p,fiber.w,L,rod,Pp,q,k); ramA(A,B,n,p,fiber.w,L,rod,P,N,X); P+=uOff; Pp+=uOff; }`;
