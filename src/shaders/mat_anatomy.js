// Tissue shared by the muscle layer and by the shreds left on the skeleton.
// id: 0 muscle 1 tendon 2 ligament 3 artery 4 vein 5 nerve 6 fat.  7 bone (bone mesh) / sheath and hood membrane (muscle mesh, vF.w = pearly fibre showing through) 8 deep fascia.  vF.xyz = texture frame squeezed along the fibre, vF.w = distance to the nearest other tissue (muscle mesh) / cartilage (bone mesh).
const TISSUE = /* glsl */`
  float wob=smoothstep(1.3,3.,length(fwidth(q))/max(length(fwidth(vR)),1e-6)); if(wob>.01){ s1=mix(s1,texture(tNoise,vR*15.),wob); s2=mix(s2,texture(tNoise,vR*41.),wob); }   // texture frames meet here: fall back to plain noise, never alias
  float fpx=max(length(dFdx(q)),length(dFdy(q)))*64., k1=1.-smoothstep(1.3,3.2,fpx*15.), k2=1.-smoothstep(.9,3.0,fpx*41.);   // tNoise has no mips: fade fibre relief finer than a pixel, keep it as roughness
  vec3 a; float hgt=0., fas=smoothstep(.30,.62,s1.b), str=mix(.5,s2.b,.35+.65*k2), strh=mix(.5,s2.b,k2), fash=mix(.6,fas,.25+.75*k1); m.f0=.04; m.trans=.35; m.tcol=vec3(1.,.10,.05); m.sss=.10; m.coat=uTheme.w; float sink=1.-smoothstep(.30,.72,vAux.x);
  if(id<.5){ a=mix(vec3(.020,.0022,.0026),vec3(.190,.0155,.0130),fas*.75+str*.35)*mix(.55,1.20,lo.r); a=mix(a,vec3(.36,.17,.12),smoothstep(.78,.96,s1.b)*.28);      // pale perimysium between fascicles
    m.rough=.50-.08*fas; hgt=fash*.0028+strh*.0011; }
  else if(id<1.5){ float bun=smoothstep(.25,.75,s1.b); a=mix(vec3(.235,.145,.090),vec3(.50,.405,.295),bun*.55+str*.50); a=mix(a,vec3(.27,.085,.055),smoothstep(.55,.9,lo.r)*.35); m.rough=.25+.12*(1.-bun); hgt=strh*.0008+bun*.0012; m.trans=.2; m.coat*=.65; }
  else if(id<2.5){ a=mix(vec3(.20,.085,.058),vec3(.43,.310,.230),str*.7+lo.r*.35); m.rough=.29; hgt=strh*.0012+s1.b*.0010; m.trans=.10; }
  else if(id<3.5){ a=mix(vec3(.105,.0075,.0085),vec3(.235,.026,.019),sat(lo.r*.6+s1.b*.5)); a=mix(a,vec3(.30,.105,.075),smoothstep(.50,.80,s2.b*.5+lo.g*.6)*.40); a=mix(a,vec3(.12,.022,.018),sink*.8); m.rough=.30; hgt=s2.b*.0004; }
  else if(id<4.5){ a=mix(vec3(.030,.016,.040),vec3(.085,.036,.070),lo.r); a=mix(a,vec3(.10,.026,.024),sink*.7); m.rough=.28; }
  else if(id<5.5){ a=mix(vec3(.36,.235,.125),vec3(.54,.40,.25),str); m.rough=.30; hgt=strh*.0005; }
  else if(id>6.5&&id<7.5){ float w=sat(vF.w), v1=texture(tNoise,vR*10.+.4).a, v2=texture(tNoise,vR*23.+.8).a; a=mix(vec3(.090,.018,.016),vec3(.300,.105,.078),sat(lo.r*.60+texture(tNoise,vR*13.).b*.40)); a=mix(a,mix(vec3(.36,.215,.155),vec3(.58,.465,.360),sat(.10+str*.42+lo.g*.35)),smoothstep(.06,.62,w*(.58+.42*texture(tNoise,vR*17.+.2).b+.46*s1.b)+.22*(str-.5)*w)*.85);   // thin wet membrane: red where flesh lies under it, pearly over tendon and pulley
    a=mix(a,vec3(.185,.010,.012),max(smoothstep(.055,.0,v1),smoothstep(.05,.0,v2)*.6)*smoothstep(.25,.6,lo.g)*(.75-.45*w)); m.rough=.19; hgt=strh*.00042+s1.b*.00030; m.trans=.45; }
  else if(id>7.5){ vec4 lb=texture(tNoise,vR*24.); a=mix(vec3(.085,.018,.015),vec3(.330,.150,.112),sat(lb.r*.55+s1.b*.55)); m.rough=.44; m.coat*=.45; m.trans=.5; hgt=s1.b*.0006+lb.r*.0004; }
  else { vec4 l2=texture(tNoise,vR*11.); float fb=sat(s1.b*.60+str*.40); a=mix(vec3(.130,.024,.018),vec3(.345,.130,.085),sat(fb*.85+(l2.r-.5)*.5)); a=mix(a,vec3(.47,.31,.22),smoothstep(.60,.86,s1.b)*.40); a=mix(a,vec3(.50,.315,.185),smoothstep(.34,.76,l2.b*.7+s2.b*.3)*.50); m.rough=.36; m.coat*=.55; hgt=s1.b*.0009+strh*.0005; m.trans=.7; m.tcol=vec3(1.,.32,.14); m.sss=.32; }   // finger pad: moist fibrous tissue with a little fat between the strands, no cell pattern
  m.rough+=.05*(1.-k2)+.04*(1.-k1);
  float web=smoothstep(.35,.95,texture(tNoise,vR*7.+.7).b*.55+texture(tNoise,vR*31.).b*.25+s2.b*.25)*(id<.5?.16:id<2.5?.10:id>7.5?.18:0.); a=mix(a,vec3(.36,.22,.18),web); m.rough=mix(m.rough,.30,web); hgt*=1.-.6*web;
  if(id<.5) a*=1.-.25*wob; m.rough=mix(m.rough,.46,wob); m.coat*=1.-.5*wob;
  float shine=0.; { float pool=texture(tNoise,vR*4.3+.21).r*.6+texture(tNoise,vR*15.+.5).b*.4; float wet=smoothstep(.36,.52,pool), cord=id>.5&&id<2.5||id>6.5&&id<7.5?1.:0.; m.coat*=mix(.10+.45*wet,.30+2.6*wet,cord); m.rough=mix(min(m.rough*1.35,.70),m.rough*mix(.85,.55,cord),wet); shine=wet*cord; }   // blood and lymph lie in patches: cords and sheaths shine there, muscle stays dull
  float cap=smoothstep(.06,.0,texture(tNoise,vR*13.+.3).a)*smoothstep(.45,.7,lo.r); a=mix(a,vec3(.20,.006,.008),cap*(id>.5&&id<2.5?.55:id>6.5&&id<7.5?.45:0.));`;
export const MUSCLE_MAT = /* glsl */`#ifdef MUSCLE
  back=back&&dot(N,V)<0.; float id=floor(vM), rd=fract(vM)*256./251.; vec3 q=vF.xyz; vec4 s1=texture(tNoise,q*15.),s2=texture(tNoise,q*41.),lo=texture(tNoise,vR*5.+rd);
  // heat goes down through the tissue: it darkens and tightens, splits along the fibres, then a thin ember line; tendon and ligament hold out longest
  if(uFront.x<.39&&distance(vR,vec3(.172,.592,.134))<.052){ discard; return; }   // fold under the little finger: the skin there opens at .40-.44 and folds deeper than any tissue can be sunk
  F=maskField2(vR); float hl=sat(-uFront.w*1.6), hold=mix(id<.5?0.:id<1.5?.085:id<2.5?.055:id<5.5?.030:id<6.5?-.02:id<7.5?.045:0., id<.5?0.:id<1.5?-.10:id<2.5?-.09:id<5.5?-.05:-.075, hl), e0=F-uFront.y, heat=smoothstep(.20,.03,e0), near=smoothstep(.22,.0,e0), split=(id<.5||id>7.5?1.:id>6.5?.15:.45)*near; float e=e0+hold*near-(s1.b-.40)*.24*split-(s2.b-.5)*.05*split; if(e<-.05){ discard; return; } if(e<0.) discard;   // discard alone still runs the rest of the shader; the margin keeps derivatives valid at the edge
  ${TISSUE}
  float seam=1.-smoothstep(.02,.55,min(vF.w,.26)+.22*(s2.b-.4)), edge=(1.-smoothstep(.0,.62,vF.w+.55*(s1.b-.5)+.25*(s2.b-.5)))*(id>6.5&&id<7.5?0.:id>2.5&&id<5.5?.40:id>5.5&&id<6.5?.42:.85);   // every tissue meets the next one in the same moist fascia, frayed along its fibres
  a=mix(a,mix(vec3(.085,.010,.010),vec3(.225,.040,.030),sat(lo.r*.45+str*.55)),edge); m.rough=mix(m.rough,.26,edge); m.trans=mix(m.trans,.40,edge); if(id>6.5&&id<7.5) seam=0.; if(id>1.5&&id<2.5){ float fd=1.-smoothstep(-.05,.95,vF.w*(.70+.65*s1.b)+.25*(s2.b-.5)*vF.w); a=mix(a,mix(vec3(.105,.014,.012),vec3(.24,.055,.040),str),fd*.90); hgt*=1.-.7*fd; m.rough=mix(m.rough,.24,fd); seam*=.4; }   // ligament thins out into red fascia
  a=mix(a,vec3(.085,.020,.015),seam*(id<.5||id>7.5?.35:.62)); hgt*=1.-.5*seam;
  { float isl=(id<.5||id>7.5?1.:0.)*smoothstep(.44,.68,lo.b*.65+s2.b*.35)*(1.-smoothstep(.0,.65,vF.w+.3*(s1.b-.5))); a=mix(a,mix(vec3(.36,.175,.100),vec3(.56,.385,.230),s2.b),isl*.70); m.coat*=1.+isl; }   // islands of fat in the seams between bellies
  a*=mix(.16,1.,smoothstep(.10,.66,vAux.x));                                                    // blood settles in the grooves
  float heal=sat(-uFront.w*1.6), young=heal*smoothstep(.22,.0,e), gap=smoothstep(.50,.72,s1.b), dry=smoothstep(.050,.010,e+.022*(s2.b-.5))*(1.-heal), chr=smoothstep(.034,.004,e+.02*(s1.b-.5))*(1.-heal); heat*=1.-heal;   // uFront.w < 0: regrowth, wet red fibres instead of char
  { float fb=sat(smoothstep(.25,.75,s1.b)*.55+str*.60-.10), vr=texture(tNoise,vR*6.+.3).r; vec3 y=mix(vec3(.028,.0025,.0035),mix(vec3(.215,.016,.014),vec3(.27,.060,.040),vr),fb)*mix(.65,1.15,vr); a=mix(a,y,young*(id<.5||id>7.5?.80:.50)); hgt=mix(hgt,hgt*1.25+fb*.0006,young); m.rough=mix(m.rough,.22,young); m.coat*=1.+1.2*young; }
  a=mix(a,a*vec3(.62,.34,.32),heat*.55); a=mix(a,vec3(lum(a))*vec3(.42,.20,.14)+vec3(.010,.003,.001),dry*.80); m.rough=mix(m.rough,.58,dry); m.coat*=(1.+.35*heat)*(1.-.85*dry); hgt*=1.+1.2*heat+1.2*dry;   // juices first, then it dries out
  float k3=(1.-smoothstep(1.8,4.5,fpx*66.))*(1.-wob)*(1.-heat*.5)*(id>2.5&&id<5.5?0.:1.); vec3 b3=vec3(.5);   // single fibres: only near the camera, where flesh looked like wax
  if(k3>.01){ vec3 q3=q*66.; b3=mix(b3,vec3(texture(tNoise,q3).b,texture(tNoise,q3+dFdx(q)*66.).b,texture(tNoise,q3+dFdy(q)*66.).b),k3);
    float f3=smoothstep(.34,.64,b3.x*.6+strh*.4), mo=smoothstep(.38,.62,lo.g*.55+s1.r*.45), c3=(id>.5&&id<2.5)||(id>6.5&&id<7.5)?1.:0.;
    a*=mix(1.,mix(.70,1.24,f3),k3*(id<.5?1.:id<2.5?.60:id>7.5?.55:.28)); m.rough=mix(m.rough,clamp(m.rough+.44*(.5-f3)+.24*(.5-mo),.15,.90),k3); m.coat*=mix(1.,mix(.05,1.35,f3)*mix(.30,1.25,mo),k3); m.trans*=mix(1.,mix(.10,1.,f3*.5+mo*.5),k3); m.sss*=mix(1.,mix(.4,1.,mo),k3); }
  // fibre relief per pixel: dFdx(height) is shared by 2x2 pixels and hatched every steep fascicle edge
  { vec2 dh=vec2(dFdx(hgt),dFdy(hgt)); vec3 qx=dFdx(q),qy=dFdy(q),px=dFdx(vP),py=dFdy(vP),r1=cross(py,N),r2=cross(N,px); float D=dot(px,r1);
    if((id<1.5||(id>6.5&&id<7.5))&&wob<.5){ vec3 b1=vec3(s1.b,texture(tNoise,(q+qx)*15.).b,texture(tNoise,(q+qy)*15.).b), b2=vec3(s2.b,texture(tNoise,(q+qx)*41.).b,texture(tNoise,(q+qy)*41.).b);
      vec3 h=id<.5?mix(vec3(.6),smoothstep(vec3(.30),vec3(.62),b1),.25+.75*k1)*.0028+b2*k2*.0011:id>6.5?b1*.0003+b2*k2*.00042:smoothstep(vec3(.25),vec3(.75),b1)*.0012+b2*k2*.0008; h+=(b3-.5)*(id<.5?.0014:id>6.5?.00055:.0010); dh=(h.yz-h.x)*clamp(hgt/max(h.x+.5*(1.-k2)*(id<.5?.0011:id>6.5?.00042:.0008),1e-5),0.,3.); }
    vec3 tg=-sign(D)*(dh.x*r1+dh.y*r2)*uBump.y/max(abs(D),1e-12); m.n=normalize(N+tg/sqrt(1.+dot(tg,tg)*.35)); }
  { float bend=smoothstep(3.,13.,length(fwidth(vX))/max(length(fwidth(vR)),1e-6)), back=smoothstep(.15,-.45,vRN.z), cord=id>.5&&id<2.5||id>6.5&&id<7.5?1.:0.; a=mix(a,mix(vec3(.34,.20,.145),vec3(.60,.500,.400),str*.6+s1.b*.4),bend*back*cord*.65); m.rough=mix(m.rough,.20,bend*back*cord); a*=1.-.40*bend*(1.-back); }   // where the bones turn against each other the cords over the back go tight and pearly, the inside of the bend is squeezed dark
  { float nv=dot(N,V), gz=mix(smoothstep(.98,.55,nv),smoothstep(.62,.25,nv),max(shine,young*.6)*.85); m.coat*=1.-gz; m.f0*=1.-gz; m.rough=mix(m.rough,1.,gz); }   // seen edge-on, wet flesh mirrors the studio cards and turns to chalk; the reflection fades with roughness
  m.alb=mix(a,vec3(.012,.006,.005),chr); m.sss*=1.-chr; m.trans*=1.-chr; m.id=3.;
  float fl=(.65+.35*sin(uTime*7.+s1.r*30.))*(1.-heal)*smoothstep(.04,.19,vR.y); m.emi+=uEdge*(pow(smoothstep(.0085,0.,e),1.5)*7.*fl+gap*near*near*smoothstep(.055,.010,e)*.22*fl); if(back){m.n=-m.n;m.alb*=vec3(.30,.20,.20);}
#endif`;
export const BONE_MAT = /* glsl */`#ifdef BONE
  { float bd=maskField2(vR)-uFront.y-.10; if(bd>.05){ discard; return; } if(bd>0.) discard; }                                                      // still buried in whole muscle
  back=false; float id=floor(vM), rd=fract(vM)*256./251.;
  if(id<6.5){ vec3 q=vF.xyz; vec4 s1=texture(tNoise,q*15.),s2=texture(tNoise,q*41.),lo=texture(tNoise,vR*5.+rd); ${TISSUE}
    a=mix(a*vec3(.80,.72,.68),vec3(.018,.008,.006),smoothstep(.62,.88,lo.b*.6+s1.b*.45)*.7); m.rough+=.10; m.coat*=.6; m.alb=a;
    if(id>1.5&&id<2.5){ vec3 fl=vec3(0.165,-0.395,0.904); float hr=(1.-smoothstep(.040,.048,distance(vR.xy,vec2(.160,.140))))*(1.-smoothstep(.86,.98,abs(dot(restN,fl)))); if(hr>0.){ fl=normalize(qrot(vX,fl)); if(dot(fl,V)<0.) fl=-fl; N=normalize(mix(N,fl,hr)); m.f0*=1.-hr; m.coat*=1.-hr; m.rough=mix(m.rough,1.,hr); } }   // small holes in the membrane between the forearm bones: their rims caught the light from behind and hung in the dark like pale scraps; they now take the light of the sheet around them
    m.n=bumpN(N,hgt*1.3*uBump.y); }
  else { vec3 w=pow(abs(restN),vec3(4.));w/=w.x+w.y+w.z; vec4 tb=texture(tBone,vR.zy*5.)*w.x+texture(tBone,vR.xz*5.)*w.y+texture(tBone,vR.xy*5.)*w.z; vec4 n1=texture(tNoise,vR*7.),n2=texture(tNoise,vR*26.),n3=texture(tNoise,vR*70.);
    float cj=max(vF.w,0.), att=sat(-vF.w), cart=smoothstep(.25,.75,cj+.25*(n2.b-.5)), rim=smoothstep(.0,.35,cj)*(1.-cart), pore=smoothstep(.60,.85,n3.g), occ=1.-smoothstep(.25,.88,vAux.x), cav=sat(occ*1.05+smoothstep(.02,.30,-vAux.z)*.6);
    float fine=n3.r*.45+n2.r*.35+tb.b*.20, st=sat(cav*.95+att*.75+rim*.70), stain=smoothstep(.22,.80,st*.80+(fine-.5)*.55);   // colour sits in cavities, under attachments and along joint edges
    vec3 a=mix(vec3(.40,.315,.205),vec3(.635,.560,.430),sat(tb.b*.45+n2.r*.30+n3.b*.25+n1.r*.10)); a=mix(a,vec3(.33,.205,.115),smoothstep(.55,.85,n3.b*.55+n2.g*.45)*.22); a=mix(a,vec3(.215,.095,.050),stain*.80); a=mix(a,vec3(.115,.030,.018),stain*stain*sat(cav+att*.5)*.65); a=mix(a,vec3(.16,.055,.030),pore*(.12+.50*st));
    a=mix(a,vec3(.47,.48,.43)*(.88+.20*n2.b),cart*.75); a*=mix(.42,1.,smoothstep(.10,.82,vAux.x));
    float age=uFront.y-maskField2(vR), wet=smoothstep(.34,.02,age+.10*(n1.b-.5)); a=mix(a,a*vec3(.80,.50,.40),wet*.55); a=mix(a,vec3(.16,.022,.015),wet*smoothstep(.35,.75,n2.r*.45+n3.b*.25+st*.45)*.60);
    m.alb=a; m.rough=mix(.40+.28*tb.a+.12*pore,.27,cart)*(1.-.45*wet); m.n=bumpN(N,(tb.b*.0015+n2.b*.0009-pore*.0016)*(1.-.9*cart)*(1.-.75*wet)*uBump.y); m.sss=.05+.30*cart; m.trans=.20; m.tcol=vec3(1.,.42,.2); m.coat=max(mix(.18,1.,cart),wet)*uTheme.w; }
  m.id=4.;
#endif`;
