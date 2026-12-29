// Shader changes for the one-hand story (story.html). They are laid over the shared shaders as text, so the four slides keep theirs untouched.
// uMelt: x = front that eats the metal and leaves the light, y = 1 while that part of the story runs
const MELT = /* glsl */`uniform vec4 uMelt;
float meltF(vec3 p){ float n=textureLod(tNoise,p*3.1+.37,0.).r, f=textureLod(tNoise,p*11.+.2,0.).b, x=textureLod(tNoise,p*34.,0.).b; return clamp(.70*clamp(distance(p,vec3(.040,.535,.075))/.50,0.,1.)+.20*smoothstep(.28,.72,n)+.07*smoothstep(.25,.75,f)+.03*x,0.,1.); }
`;
const put = (s, pairs, name) => { for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(`story patch "${a.slice(0, 50)}" does not fit ${name}`); s = s.replace(a, () => b); } return s; };
const head = s => s.replace('void main(){', () => MELT + 'void main(){');
export const surfFS = s => head(put(s, [
  // skin: grows back as lace, one step behind the front
  ['F=maskField(vR)-vSup; float e=F-uFront.x+', 'float sM=1.; if(uMelt.y>.5){ sM=uMelt.x-.012-meltF(vR); if(sM<0.) discard; } F=maskField(vR)-vSup; float e=F-uFront.x+'],
  ['if(back){ float cb=', 'if(sM<.10){ float q=smoothstep(.10,.0,sM); m.emi+=(vec3(.40,.30,1.)*q*q*.20+vec3(1.,.80,.74)*pow(q,16.)*2.6)*(.4+1.2*texture(tNoise,vR*19.).b); } if(back){ float cb='],
  ['m.sss=0.; m.trans=0.; m.coat=0.; if(uTheme.z>0.){', 'm.sss=0.; m.trans=0.; m.coat=0.; if(uTheme.z>0.){ m.alb*=smoothstep(.16,.36,vR.y);'],
  [' m.emi=acc*(.20+1.1*exp(-dd*9.))', ' m.emi=smoothstep(.16,.36,vR.y)*acc*(.20+1.1*exp(-dd*9.))'],   // no lit wall in the faded arm
  ['m.trans*=mix(.5,0.,lit);', 'm.trans*=mix(1.,0.,lit);'],   // bare skin at the end must equal bare skin at the start
  ['g0=vec4(m.emi,m.sss)', 'g0=vec4(m.emi*(uMelt.y>.5?smoothstep(.14,.34,vR.y):1.),m.sss)'],
  // metal: hidden until the muscle above it has burned, later eaten by the light
  ['float id=floor(vM), rd=fract(vM)*256./251., pk=0.', 'float mM=1.; if(uMelt.y>.5){ mM=meltF(vR)-uMelt.x; if(mM<0.) discard; } else if(maskField2(vR)-uFront.y>.15) discard; float id=floor(vM), rd=fract(vM)*256./251., pk=0.'],
  ['m.rough=max(mix(m.rough,.55,soot*.6),.5*ew);\n    }', `m.rough=max(mix(m.rough,.55,soot*.6),.5*ew);
    }
  if(mM<.16){ float q=smoothstep(.16,.0,mM), g=texture(tNoise,vR*27.).b; m.emi+=mix(vec3(.30,.16,1.),vec3(1.,.80,.72),pow(q,5.))*(pow(q,4.)*.26*(.2+1.6*g)+pow(q,22.)*5.); m.rough=mix(m.rough,.5,q*.6); }`],
  // splinters of metal instead of ash
  ['else { m.alb=vec3(.24,.225,.215)*(.4+u); } }', 'else { m.alb=vec3(.24,.225,.215)*(.4+u); } if(uMelt.y>.5){ if(k<1.5){ m.metal=1.; m.alb=vec3(.50,.51,.55)*(.5+.7*u); m.rough=.30; m.emi=mix(vec3(.30,.18,1.),vec3(1.,.85,.8),exp(-vF.w*3.))*exp(-vF.w*1.7)*(k<.5?1.6:.9); } else m.emi=vec3(lum(m.emi))*mix(vec3(.45,.40,1.4),vec3(1.2,1.,1.),exp(-vF.w*4.))*1.6; } }'],
], 'surface'));
export const depthFS = s => head(put(s, [
  ['if(maskField(vR)-vSup<mix(uFront.x', 'if((uMelt.y<.5||meltF(vR)<uMelt.x)&&maskField(vR)-vSup<mix(uFront.x'],   // for the light inside: what has not opened yet is closed
  ['if(maskField(vR)-vSup<uFront.x) discard;', 'if(maskField(vR)-vSup<uFront.x||uMelt.y>.5&&meltF(vR)>uMelt.x-.012) discard;'],
  ['  o=vec4(distance(vP,uCore)', `#ifdef METAL
  if(uMelt.y>.5?meltF(vR)<uMelt.x:maskField2(vR)-uFront.y>.15) discard;
#endif
  o=vec4(distance(vP,uCore)`],
], 'depth'));
// ash and smoke are born on the hand where it is now, also when the pointer has made it lean
const LEAN = 'uniform vec4 uLeanQ; uniform vec4 uLeanD; vec4 qm(vec4 a,vec4 b){ return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz)); }\n', LEANED = 'u=qm(uLeanQ,u)+qm(uLeanD,r); r=qm(uLeanQ,r);';
export const vertex = s => {
  if (s.includes('uBirth2; uniform float uLoop; uniform float uMaskT; uniform float uFlake')) return head(put(s, [['float F=deep?maskField2(iPos):', 'float F=uMelt.y>.5?meltF(iPos):deep?maskField2(iPos):'], ['void poseAt(', LEAN + 'void poseAt('], ['float l=1./length(r);r*=l;u*=l; }', 'float l=1./length(r);r*=l;u*=l; ' + LEANED + ' }']], 'flakes'));
  if (s.includes('void vapour()')) return head(put(s, [['void vapour(){', LEAN + 'void vapour(){'], ['float l=1./length(r);r*=l;u*=l;\n  float k=age/life;', 'float l=1./length(r);r*=l;u*=l; ' + LEANED + '\n  float k=age/life;'], ['open=smoothstep(.05,-.02,F-uFront.x);', 'open=smoothstep(.05,-.02,F-uFront.x)*smoothstep(.0,.10,uMelt.x-meltF(position));']], 'points'));
  return s;
};
// the picture stands on a drawn backdrop (dark ramp and numeral): it shows wherever there is no hand, and the arm sinks into it
export const finalFS = s => put(s, [
  ['uniform vec2 uGrip; float coc(vec2 u){', 'uniform vec2 uGrip; uniform float uInk; float coc(vec2 u){'], ['clamp(sign(z)*max(abs(z)-.17+.06*uGrip.x,0.)*uLens.w+.40*smoothstep(.38,.08,y),-1.,1.);', 'clamp(sign(z)*max(abs(z)-.17+.06*uGrip.x,0.)*uLens.w+.40*smoothstep(.38,.08,y),-1.,1.)*mix(1.,textureLod(tIn,u,0.).a,uInk);'], ['vec2 ca=q*r2*.0045;', 'vec2 ca=q*r2*.0045*(1.-.8*uInk);'],   // scroll.html (uInk = 1): the lens leaves the written words sharp
  ['void main(){ vec2 q=vUv-.5;', 'uniform sampler2D tBack; uniform sampler2D tCov; void main(){ vec2 q=vUv-.5;'],
  ['c=pow(sat(c),vec3(1.));', 'c=sat(c); { float v=0.; vec2 h=.75/vec2(textureSize(tDepth,0)); for(int i=0;i<4;i++){ vec2 u=vUv+h*vec2(i&1?1.:-1.,i&2?1.:-1.); v+=textureLod(tDepth,u,0.).r<1.?textureLod(tCov,u,0.).a:0.; } vec3 b=textureLod(tBack,vUv,0.).rgb; c+=b*(1.-c)*(1.-.25*v); }'],
], 'final').replace('i&1?', '(i&1)>0?').replace('i&2?', '(i&2)>0?');
// gas starts above the faded arm: below, a stray glow showed where the arm thins out
export const fogFS = s => put(s, [['smoothstep(.03,.33,p.y); if(env<=.008)', 'smoothstep(.15,.40,p.y); if(env<=.008)'], ['(k==0?2.6:', '(k==0?2.6*(1.-.85*uBeam.x):']], 'fog');
// the resolved picture also remembers where the hand is (alpha), smoothly, so a world can stand behind it
export const taaFS = s => put(s, [
  ['o=vec4(b,1.); return; }', 'o=vec4(b,uReset>.5||any(greaterThan(abs(pu-.5),vec2(.5)))?0.:textureLod(tHist,pu,0.).a*.5); return; }'],
  ['{o=vec4(it(rg(c)),1.);return;}', '{o=vec4(it(rg(c)),textureLod(tIn,cen,0.).a);return;}'],
  ['o=vec4(it(rg(mix(h,c,k))),1.); }', 'o=vec4(it(rg(mix(h,c,k))),mix(textureLod(tHist,pu,0.).a,textureLod(tIn,cen,0.).a,max(k,.07))); }'],
], 'taa');
