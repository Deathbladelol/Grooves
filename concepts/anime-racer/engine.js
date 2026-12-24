// Cel-shading renderer: toon materials -> colour + normal/id buffers -> ink lines + bloom.
import * as THREE from 'three';
export { THREE };

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+17.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float puff(vec2 p){vec2 i=floor(p),f=fract(p);float d=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=h22(i+g);d=min(d,length(g+o-f));}
 return 1.-d;}
float billow(vec2 p){float a=.55,s=0.;for(int i=0;i<5;i++){s+=a*puff(p);p=p*2.07+3.3;a*=.5;}return s;}
`;

// One look shared by every material in a shot.
export const G = {
  uSun: { value: new THREE.Vector3(.5, .7, .4).normalize() },
  uLit: { value: new THREE.Color('#fff6e6') }, uShade: { value: new THREE.Color('#7f8fc9') },
  uFog: { value: new THREE.Color('#bfe0f5') }, uFogD: { value: new THREE.Vector2(60, 600) },
  uSkyRef: { value: new THREE.Color('#bfe6ff') }, uGroundRef: { value: new THREE.Color('#54607e') },
  uRim: { value: new THREE.Color('#ffffff') }, uRimAmt: { value: 0 },
  uShadowMap: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uPass: { value: 0 },
  uMirror: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
  uMirrorOn: { value: 1 }, uGlow: { value: 1 }, uRain: { value: 0 }, uSnow: { value: 0 }, uWet: { value: .85 }, uNeonP: { value: new THREE.Vector3() }, uNeonD: { value: new THREE.Vector2(1, 0) }, uNeonC: { value: new THREE.Color(0, 0, 0) }, // lamps and signs dim at sunrise; rain wets the road
};

const VERT = `
out vec3 vW,vN,vO,vON,vIC; out vec2 vUv; out float vD; uniform float uTime;
#ifdef HERO
uniform vec2 uGait;
#endif
#ifdef PROP
flat out float vSd;
#endif
#ifdef VCOL
in vec4 tone; out vec4 vTone;
#endif
void main(){ vO=position; vON=normal; vUv=uv; vIC=vec3(1);
 vec4 p=vec4(position,1.); vec3 n=normal;
 #ifdef USE_INSTANCING_COLOR
  vIC=instanceColor;
 #endif
 #if defined(WALK)&&defined(USE_INSTANCING)
  // legs and arms swing from hip and shoulder; the phase differs per person
  float ph=sin(uTime*7.5+float(gl_InstanceID)*1.7),sd=sign(p.z);
  if(p.y<.84&&abs(p.z)<.2){ float a=ph*sd*.55,l=.84-p.y; p.x+=sin(a)*l; p.y+=(1.-cos(a))*l; }
  else if(abs(p.z)>.225&&p.y<1.4&&p.y>.7){ float a=-ph*sd*.5; p.x+=sin(a)*(1.36-p.y); }
  p.y+=abs(ph)*.03;
 #endif
 #ifdef HERO
  // the player on foot: the same swing, driven by how far they have walked
  { float ph=sin(uGait.x),sd=sign(p.z),k=uGait.y; if(p.y<.87&&abs(p.z)<.21){ float a=ph*sd*.62*k,l=.87-p.y; p.x+=sin(a)*l; p.y+=(1.-cos(a))*l; } else if(abs(p.z)>.235&&p.y<1.42&&p.y>.7){ float a=-ph*sd*.6*k; p.x+=sin(a)*(1.37-p.y); p.y+=(1.-cos(a))*(1.37-p.y); } p.y+=abs(ph)*.035*k; if(p.y>.87) p.x+=(p.y-.87)*.07*k; }
 #endif
 #ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
 #endif
 vec4 w=modelMatrix*p; vW=w.xyz; vN=mat3(modelMatrix)*n;
 #ifdef PROP
  vec2 sdp=modelMatrix[3].xz;
  #ifdef USE_INSTANCING
   sdp+=instanceMatrix[3].xz;
  #endif
  vSd=fract(sin(dot(sdp,vec2(12.9898,78.233)))*437.585);
 #endif
 #ifdef VCOL
  vTone=tone;
 #endif
 vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }`;

const FRAG = NOISE + `
in vec3 vW,vN,vO,vON,vIC; in vec2 vUv; in float vD;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
uniform vec3 uSun,uLit,uShade,uFog,uSkyRef,uGroundRef,uRim,uColor; uniform vec2 uFogD,uRes; uniform float uRimAmt,uId,uEmit,uAlphaCut,uTime,uInk,uSoft,uFogK;
uniform float uGlow,uRain,uSnow,uWet,uMirrorOn; uniform vec3 uPA,uPB,uNA,uNB,uNeonP,uNeonC; uniform vec2 uNeonD; uniform float uDmg; uniform vec4 uTint;
uniform sampler2D uShadowMap,uMap,uMask,uMirror; uniform mat4 uShadowM; uniform int uPass; uniform vec4 uArch; // front x, rear x, y, r
#ifdef VCOL
in vec4 vTone;
#endif
#ifdef PROP
flat in float vSd;
// what a surface is made of, drawn from its own coordinates: bricks, tiles, boards, roof tiles, paving, grass. Fades out before the lines get finer than a pixel
float ln(float x,float w,float f){ return 1.-smoothstep(w,w+f*1.3,abs(fract(x-.5)-.5)); }
float fd(float f){ return clamp(1.5-f*3.,0.,1.); }
vec2 rows(vec2 q,vec2 s){ float y=q.y/s.y; return vec2(q.x/s.x+.5*mod(floor(y),2.),y); }
float surf(float su,vec2 q,vec2 f){
 if(su<30.){ vec2 b=rows(q,vec2(1.2,.6)),g=f/vec2(1.2,.6); float m=max(ln(b.x,.012,g.x),ln(b.y,.024,g.y)),k=fd(max(g.x,g.y)); return (1.+(h21(floor(b))-.5)*.13*k)*(1.-.17*m*k)*(.95+.1*vn(q*.35)); }
 if(su<50.){ vec2 b=rows(q,vec2(.64,.26)),g=f/vec2(.64,.26); float m=max(ln(b.x,.03,g.x),ln(b.y,.07,g.y)),k=fd(max(g.x,g.y)); return (1.+(h21(floor(b))-.5)*.2*k)*(1.+.2*m*k); }
 if(su<70.){ vec2 b=rows(q,vec2(.5,.34)),g=f/vec2(.5,.34); float m=max(ln(b.x,.05,g.x),ln(b.y,.07,g.y)),k=fd(max(g.x,g.y)); return (1.+(h21(floor(b))-.5)*.22*k)*(1.-.24*m*k)*(.94+.12*vn(q*.3)); }
 if(su<90.){ vec2 b=q/.55,g=f/.55; float m=max(ln(b.x,.03,g.x),ln(b.y,.03,g.y)),k=fd(max(g.x,g.y)); return (1.+(h21(floor(b))-.5)*.08*k)*(1.-.13*m*k); }
 if(su<110.){ float k=fd(max(f.x,f.y)*2.); return .88+.2*vn(q*.45)+.12*(step(.62,vn(q*5.))-.4)*k; }
 if(su<130.){ float g=f.y/.26; return 1.-.17*smoothstep(.72,1.,fract(q.y/.26))*fd(g)-.03; }
 if(su<150.){ return .92+.14*vn(q*1.7)+.05*(vn(q*14.)-.5)*fd(max(f.x,f.y)*6.); }
 if(su<180.){ float g=f.x/.34,h=f.y/.3; return (.88+.2*(.5+.5*cos(q.x/.34*6.2832))*fd(g)+.05*(1.-fd(g)))*(1.-.2*ln(q.y/.3,.07,h)*fd(h)); }
 if(su<215.){ return .93+.12*cos(q.x/.32*6.2832)*fd(f.x/.32); }
 vec2 b=q/vec2(1.5,1.05),g=f/vec2(1.5,1.05); float m=max(ln(b.x,.012,g.x),ln(b.y,.016,g.y)),k=fd(max(g.x,g.y)); return (1.+(h21(floor(b))-.5)*.07*k)*(1.-.2*m*k); }
#endif
float shadow(vec3 w,vec3 n){ vec4 s=uShadowM*vec4(w+n*.03,1.); vec3 c=s.xyz*.5+.5;
 if(c.x<0.||c.y<0.||c.x>1.||c.y>1.||c.z>1.) return 1.; float a=0.;
 for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)-.5; a+=step(c.z-.0012,texture(uShadowMap,c.xy+o/vec2(textureSize(uShadowMap,0))).r);} return a*.25;}
void main(){
 vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vW); vec4 base=vec4(uColor,1.); vec3 mask=vec3(0); float emit=uEmit;
 #ifdef MAP
  vec4 t=texture(uMap,vUv); base*=t; if(t.a<uAlphaCut) discard;
 #endif
 #ifdef TINT
  base.rgb*=vIC;
 #endif
 #ifdef VCOL
  base.rgb*=vTone.rgb; emit=vTone.a;
 #endif
 #ifdef WIN
  // by day the lamps behind most windows are off and the glass shows the sky instead
  { float l=smoothstep(.62,.80,max(base.r,max(base.g,base.b))),d=clamp((1.-uGlow)*1.5,0.,1.)*step(h21(floor(vUv*vec2(8.,22.))+3.),.88); base.rgb=mix(base.rgb,mix(uSkyRef*.52,uGroundRef*.8,smoothstep(.2,.8,fract(vUv.y*11.))),l*d); emit*=1.-l*d; }
 #endif
 #ifdef CAR
  float A=min(length(vO.xy-vec2(uArch.x,uArch.z)),length(vO.xy-vec2(uArch.y,uArch.z)));
  if(abs(vO.z)>.5&&A<uArch.w&&vO.y<.8) discard;
  vec3 o=normalize(vON); vec2 q; const vec2 SZ=vec2(3220.,4200.); // 700px per metre
  float u=(vO.x+2.3)*700.;
  vec3 ao=abs(o); bool sd=ao.z>max(ao.x*.8,ao.y*.75);
  if(!sd&&ao.x>o.y) q=vec2(o.x>0.?(1.-vO.z)*700.:1610.+(1.+vO.z)*700.,3290.+(1.3-vO.y)*700.);
  else if(!sd) q=vec2(u,1890.+(vO.z+1.)*700.);
  else q=vec2(u,(1.35-vO.y)*700.+(vO.z>0.?0.:945.));
  q/=SZ; q.y=1.-q.y; base=vec4(texture(uMap,q).rgb,1.); mask=texture(uMask,q).rgb; emit=mask.r;
  if(!gl_FrontFacing){ base.rgb=vec3(.03,.03,.05); mask=vec3(0,0,1); emit=0.; }
 #endif
 #ifdef DAMP
  float damp=0.;
 #endif
 #ifdef PROP
  { vec3 an=abs(vON); vec2 q=vO.xy; if(an.y>.9) q=vO.xz; else if(an.y>.25){ vec2 t=normalize(vON.xz); q=vec2(dot(vO.xz,vec2(-t.y,t.x)),vO.y/max(.3,sqrt(1.-an.y*an.y))); } else if(an.x>an.z) q=vO.zy; vec2 fq=fwidth(q); mask=vec3(0,0,1);
   if(vUv.y>.984){ vec3 pk=texelFetch(uMask,ivec2(int(vUv.x*128.),0),0).rgb; float su=pk.g*255.; emit=pk.r; if(su>250.) mask.b=.3; else if(su>10.) base.rgb*=surf(su,q,fq);
   #ifdef DAMP
    damp=step(abs(su-140.),2.)*step(.9,an.y);
   #endif
    if(pk.b>.5) base.rgb*=vIC; }
   else { emit=vUv.y>.75&&vUv.x<.5?.16:.85; base.rgb*=mix(1.,.8,smoothstep(.35,.95,uGlow)); // a picture: a sign, a shop, a poster. Shutters and murals do not glow
    if(vUv.y>.84&&vUv.x>.5&&vUv.x<.75){ vec2 wq=vec2((vUv.x-.5)*16.,(vUv.y-.84375)*17.0667),wi=floor(wq),wf=fract(wq); float dk=smoothstep(.35,.95,uGlow); // a window: somebody home, or dark glass with the sky in it
     if(h21(wi*3.7+vSd*vec2(91.,57.))>mix(.07,.54,dk)){ vec3 rr=reflect(-V,N); float up=smoothstep(-.15,.75,rr.y),st=step(.62,fract(wf.x*.55+(1.-wf.y)*.5+vSd))*.12; vec3 gls=mix(uGroundRef*.62,uSkyRef*.8,clamp(up*.75+st+.12,0.,1.)); gls=mix(gls,vec3(.10,.10,.24)+uSkyRef*(.05+st*.5),dk); base.rgb=mix(gls,base.rgb*.42,.3); emit=0.; mask.b=.75; } } } }
 #endif
 #ifdef LIVERY
  // paint shop: swap the two livery colours, keep the artwork
  { float a=1.-smoothstep(.05,.115,distance(base.rgb,uPA)),b=1.-smoothstep(.05,.115,distance(base.rgb,uPB)); base.rgb=clamp(base.rgb+(uNA-uPA)*a+(uNB-uPB)*b*(1.-a),0.,1.); }
  // dents and scratches, worse as the damage goes up
  if(uDmg>.01){ float pt=smoothstep(.86-uDmg*.5,.92-uDmg*.42,vn(vO.xy*2.3+vO.z*1.7)); vec3 dv=vO*vec3(5.,6.,5.); N=normalize(N+(vec3(vn(dv.xy+dv.z),vn(dv.yz+7.),vn(dv.zx+3.))-.5)*1.5*uDmg*pt);
   float ln=smoothstep(.70,.78,vn(vec2(dot(vO.xz,vec2(.7,1.))*2.2,vO.y*46.+dot(vO.xz,vec2(3.,2.)))))*smoothstep(.62-uDmg*.45,.72-uDmg*.45,vn(vO.xz*3.1+vO.y*2.)); base.rgb=mix(base.rgb,vec3(.62,.6,.68),ln*.85); base.rgb*=1.-pt*.3*uDmg; }
  vec3 gw=texture(uMask,vUv).rgb; emit=min(1.,max(gw.r,max(gw.g,gw.b))*uEmit); mask=vec3(0,0,1.-smoothstep(.08,.2,dot(base.rgb,vec3(.4))));
 #endif
 if(uPass==1){ oC=vec4(gl_FragCoord.z,0,0,1); oN=vec4(0); return; }
 #ifndef FOLIAGE
 if(!gl_FrontFacing) N=-N;
 #endif
 float nl=dot(N,uSun);
 #if !defined(SEA)&&!defined(LIVERY)&&!defined(GLASS)&&!defined(BEAM)&&!defined(FLAT)&&!defined(CAR)&&!defined(WALK)
  // snow settles on whatever faces up: thin in the city, thick on the hills. Moving things use their own coordinates so it stays put on them
  if(uSnow>.01&&vW.y>-2.){ float k=uSnow*mix(.42,1.,smoothstep(-240.,-320.,vW.z)); vec2 q=vW.xz;
   #ifdef PROP
    q=vO.xz*2.+3.;
   #endif
   #if defined(WET)||defined(ROAD)
    k*=.62;
   #endif
   float n2=vn(q*.55)*.6+vn(q*2.6)*.4,pt=smoothstep(1.02-k,1.1-k,n2)*smoothstep(.5,.72,N.y); base.rgb=mix(base.rgb,vec3(.80,.83,.90),pt); emit*=1.-pt; }
 #endif
 #ifdef FOLIAGE
  nl+= (h21(floor(vUv*7.)+floor(vO.xz*3.))-.5)*.25;
 #endif
 float sh=shadow(vW,N);
 if(vW.y<-2.7&&vW.z>-26.&&vW.z<58.) sh=0.; // the old subway: no moonlight down there
 float lit=smoothstep(.02,.02+uSoft,nl)*sh;
 vec3 c=base.rgb*mix(uShade,uLit,lit);
 #ifdef FOLIAGE
  c=mix(c,base.rgb*uLit*1.16+.05,smoothstep(.55,.62,nl)*sh);
  c=mix(c,base.rgb*uShade*.8,1.-smoothstep(-.55,-.45,nl));
 #endif
 vec3 R=reflect(-V,N);
 #if defined(CAR)||defined(GLOSS)||defined(LIVERY)||defined(PROP)
  float gl=1.-mask.b; float wob=(vn(R.xz*5.+vO.xz*1.2)-.5)*.16;
  float sky=smoothstep(.0,.05,R.y-.2+wob);
  vec3 refl=mix(uGroundRef,uSkyRef,sky);
  float fr=pow(1.-max(dot(N,V),0.),3.);
  c=mix(c,refl,gl*(.1+.5*fr)*mix(.55,1.,sky));
  // two-stop anime highlight
  float sp=max(dot(R,uSun),0.); c=mix(c,vec3(1),gl*sh*smoothstep(.955,.965,sp)*.9);
  c+=gl*sh*smoothstep(.86,.875,sp)*.10;
  if(mask.g>.5){ // glass
   vec3 g=mix(vec3(.05,.07,.15),uSkyRef*.42,smoothstep(.0,1.,R.y+wob));
   float st=vO.x*.9+vO.y*1.6+abs(vO.z)*.3; float k=step(.62,fract(st*1.25))*step(.3,fract(st*.62+.2));
   g+=uSkyRef*k*.22; g=mix(g,vec3(1),smoothstep(.955,.965,sp)*.8); c=g; }
 #endif
 #ifdef WET
  vec2 sc=gl_FragCoord.xy/uRes; float wv=fbm(vW.xz*vec2(1.4,1.4));
  vec2 dd=vec2((vn(vW.xz*7.)-.5)*.012,(vn(vW.xz*3.)-.5)*.03);
  vec3 m=vec3(0); if(uMirrorOn<.5) m=mix(uFog,uSkyRef,.25)*.55; else { for(int i=0;i<9;i++) m+=texture(uMirror,sc+dd+vec2(0,(float(i)-4.)*.007)).rgb; m/=9.; }
  float f=.28+.6*pow(1.-max(V.y,0.),4.); c=mix(c,m,clamp(f*smoothstep(.3-uRain*.3,.62-uRain*.3,wv)+.16,0.,uWet));
  if(uRain>.01){ vec2 rc=floor(vW.xz*1.6),rf=fract(vW.xz*1.6)-.5; float rh=h21(rc),rt=fract(uTime*1.4+rh*7.); float rr=length(rf-(h22(rc+floor(uTime*1.4+rh*7.))-.5)*.5); c+=uRain*.35*smoothstep(.035,.0,abs(rr-rt*.32))*(1.-rt)*smoothstep(45.,8.,vD); }
 #endif
 #ifdef DAMP
  // tarmac in the painted ground: side streets and patches shine in the rain like the main roads
  if(damp>.5&&uWet>.02){ vec2 sc=gl_FragCoord.xy/uRes; float wv=fbm(vW.xz*1.4); vec2 dd=vec2((vn(vW.xz*7.)-.5)*.012,(vn(vW.xz*3.)-.5)*.03);
   vec3 m=vec3(0); if(uMirrorOn<.5) m=mix(uFog,uSkyRef,.25)*.55; else { for(int i=0;i<5;i++) m+=texture(uMirror,sc+dd+vec2(0,(float(i)-2.)*.013)).rgb; m/=5.; }
   float f=.28+.6*pow(1.-max(V.y,0.),4.); c=mix(c,m,clamp(f*smoothstep(.3-uRain*.3,.62-uRain*.3,wv)+.16,0.,uWet)); }
 #endif
 #ifdef SEA
  float ds=length(vW.xz-cameraPosition.xz),dk=smoothstep(.35,.95,uGlow),fr=smoothstep(40.,420.,ds); vec2 sp2=vW.xz+uTime*vec2(.5,.3); float w1=fbm(vW.xz*.018+uTime*.006),w2=vn(sp2*vec2(.11,.26)+w1*5.);
  vec3 deep=mix(vec3(.07,.44,.76),uColor,dk),lite=mix(vec3(.23,.70,.90),mix(uColor,uSkyRef,.2),dk);
  c=mix(deep,lite,smoothstep(.40,.62,w1)*.55); c=mix(c,lite,smoothstep(.56,.62,w2)*.5*(1.-fr*.8)); c=mix(c,uSkyRef,(.12+.3*dk)*fr);
  vec2 sdv=normalize(uSun.xz),vdv=normalize(vW.xz-cameraPosition.xz); float pathk=smoothstep(.72,1.,dot(sdv,vdv));
  float cr=vn(sp2*vec2(.30,.95)+w1*8.)*.6+vn(sp2*.13+4.)*.4,gt=smoothstep(0.,.03,cr-(.80-.13*pathk))*(1.-fr*(1.-pathk*.7)); c=mix(c,mix(vec3(1),uSkyRef,.35*dk),gt*(.75+.25*pathk)); emit=gt*.4*pathk;
 #endif
 #if !defined(FLAT)&&!defined(NORIM)&&!defined(WET)
 float rim=smoothstep(.62,.68,1.-max(dot(N,V),0.))*step(.0,dot(N,uSun)+.55)*step(.01,sh+step(-2.7,vW.y)); c+=uRim*rim*uRimAmt*(1.-emit);
 #endif
 #ifdef FLAT
  c=base.rgb;
 #endif
 emit*=uGlow; c=mix(c,base.rgb,clamp(emit,0.,1.));
 // underglow: light from a car's neon tubes on the ground round it
 if(uNeonC.r+uNeonC.g+uNeonC.b>.01&&abs(vW.y-uNeonP.y)<.3){ vec2 e=vW.xz-uNeonP.xz; e=vec2(e.x*uNeonD.x-e.y*uNeonD.y,e.x*uNeonD.y+e.y*uNeonD.x); c+=uNeonC*.85*smoothstep(1.25,.0,length(max(abs(e)-vec2(1.75,.6),0.)))*step(.5,abs(N.y)); }
 float fg=clamp((vD-uFogD.x)/(uFogD.y-uFogD.x),0.,1.)*uFogK; fg=1.-pow(1.-fg,1.6); c=mix(c,uFog,fg);
 #ifdef BEAM
  oC=vec4(uColor*uEmit*(1.-fg),1.); oN=vec4(0,0,0,1); return; // light in the air: added on top
 #endif
 #ifdef GLASS
  // drawn with (ONE, SRC_ALPHA) blending so the normal/id buffer underneath survives
  float gr=.22+.5*pow(1.-max(dot(N,V),0.),3.)+.3*step(.55,fract((vO.z*.9+vO.y*1.6)*1.3))*step(.0,R.y); gr=min(gr,.8);
  float op=mix(max(gr,.35),.62+.36*max(gr,.35),uTint.a); vec3 gt=mix(vec3(.03,.04,.10),uSkyRef*.75,smoothstep(.1,.9,R.y)); gt=mix(gt,uTint.rgb*(.45+.7*smoothstep(.1,.9,R.y)),uTint.a*.8);
  oC=vec4(gt*op,1.-op); oN=vec4(0,0,0,1); return;
 #endif
 oC=vec4(c,emit*(1.-fg)); 
 #ifdef FOLIAGE
  N=vec3(0,1,0);
 #endif
 #ifdef VCOL
  oN=vec4(N*.5+.5,uInk>0.?(mod(floor(dot(vTone.rgb,vec3(97.,57.,31.))),60.)*4.+2.)/255.:0.); return;
 #endif
 oN=vec4(N*.5+.5,uInk>0.?(mod(uId,253.)+1.)/255.:0.);
}`;

let nid = 1;
export const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
const far = new THREE.DataTexture(new Float32Array([1, 1, 1, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); far.needsUpdate = true;
export function mat(color = '#fff', o = {}) {
  const d = {}; for (const k of (o.def || [])) d[k] = 1; if (o.map) d.MAP = 1;
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: o.side ?? THREE.DoubleSide, defines: d,
    uniforms: { ...G, uColor: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) }, uId: { value: o.id ?? nid++ }, uEmit: { value: o.emit || 0 },
      uMap: { value: o.map || white }, uMask: { value: o.mask || white }, uAlphaCut: { value: o.cut ?? .5 }, uInk: { value: o.ink ?? 1 },
      uSoft: { value: o.soft ?? .03 }, uFogK: { value: o.fogK ?? 1 }, uArch: { value: o.arch || new THREE.Vector4() }, ...(d.LIVERY ? Object.fromEntries(['uPA', 'uPB', 'uNA', 'uNB'].map(k => [k, { value: new THREE.Color(9, 9, 9) }])) : {}), ...(d.HERO ? { uGait: { value: new THREE.Vector2() } } : {}), uDmg: { value: 0 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) } } });
  if (d.GLASS || d.BEAM) Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  m.userData.noShadow = o.noShadow; m.userData.noMirror = o.noMirror; return m;
}
export function css(c) { return new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace); }
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 16; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const SKYF = NOISE + `
in vec3 vP; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
uniform vec3 uTop,uMid,uLow,uCL,uCM,uCD,uDisc; uniform vec4 uCloud; uniform vec3 uDir; uniform float uDiscR,uStars,uSeed; uniform int uPass; uniform vec2 uCLight; uniform float uAz;
float dens(vec2 p,float s,float hh){ float e=vn(vec2(p.x*2.3*s+uSeed,3.))*.75+vn(vec2(p.x*6.1*s+uSeed*2.,9.))*.25;
 float top=hh*smoothstep(.22,.85,e); float b=billow(p*vec2(9.,11.)*s+uSeed);
 return (top-p.y)*6.+(b-.62)*.85; }
#ifdef BAKE
in vec2 vUv;
void main(){ float az=(vUv.x-.5)*6.2831853,el=-.1+vUv.y*1.35,seam=smoothstep(3.14,2.65,abs(az)); vec4 r[2];
 for(int L=0;L<2;L++){ float s=L==0?1.7:1.; float hh=(L==0?.42:1.)*uCloud.x; vec2 p=vec2(az+float(L)*2.7,el-uCloud.w); float D=dens(p,s,hh); D-=(1.-seam)*3.; float a=smoothstep(.0,.035,D),t=0.; 
  if(a>.001){ vec2 l=normalize(uCLight); t=(D-dens(p+l*.022/s,s,hh))+(D-dens(p+l*.075/s,s,hh))*.75+.1; } r[L]=vec4(a,clamp((t+.3)/.8,0.,1.),1.-smoothstep(-.02,.16+.1*fbm(p*9.),p.y),1.); }
 r[0].a=smoothstep(.55,.8,fbm(vec2(az*3.+el*4.,el*22.)+uSeed))*seam; oC=r[0]; oN=r[1]; }
#else
#ifdef BAKED
uniform sampler2D uK0,uK1,uK2,uK3; uniform float uWetSky;
#endif
void main(){ if(uPass==1) discard; vec3 d=normalize(vP); float el=asin(clamp(d.y,-1.,1.)); float az=atan(d.z,d.x*uAz);
 vec3 c=mix(uLow,uMid,smoothstep(-.02,.22,el)); c=mix(c,uTop,smoothstep(.15,.85,el));
 float em=0.; float sd=acos(clamp(dot(d,normalize(uDir)),-1.,1.));
 c+=uDisc*.35*exp(-sd*5.)*step(.001,uDiscR); 
 if(uDiscR>0.){float k=1.-smoothstep(uDiscR,uDiscR+.002,sd); float cr=smoothstep(.45,.6,fbm(d.yz*22.+3.))*.10; c=mix(c,uDisc-cr,k); em=k*.55;}
 if(uStars>0.){ vec2 g=vec2(az,el)*70.; vec2 i=floor(g),f=fract(g)-.5; float r=h21(i); vec2 o=(h22(i+3.)-.5)*.7; float s=smoothstep(.09*r,.0,length(f-o))*step(.72,r); c+=s*uStars*smoothstep(.03,.4,el);}
 #ifdef BAKED
 vec2 kq=vec2(az/6.2831853+.5,(el+.1)/1.35); vec4 K[2]; K[0]=texture(uK0,kq); K[1]=texture(uK1,kq); if(uWetSky>.001){ K[0]=mix(K[0],texture(uK2,kq),uWetSky); K[1]=mix(K[1],texture(uK3,kq),uWetSky); }
 c=mix(c,mix(uCL,c,.35),K[0].a*uCloud.z*smoothstep(.12,.4,el));
 for(int L=0;L<2;L++){ float a=K[L].r*uCloud.y; if(a>.001){ float t=K[L].g*.8-.3; vec3 cc=mix(uCD,uCM,smoothstep(-.12,.02,t)); cc=mix(cc,uCL,smoothstep(.12,.26,t)); cc=mix(cc,mix(uLow,uCM,.35),K[L].b*.85); if(L==0) cc=mix(cc,uMid,.35); c=mix(c,cc,a); em*=1.-a; } }
 #else
 float seam=smoothstep(3.14,2.65,abs(az)); // clouds thin out where the angle wraps round
 // wispy cirrus
 float ci=fbm(vec2(az*3.+el*4.,el*22.)+uSeed); c=mix(c,mix(uCL,c,.35),smoothstep(.55,.8,ci)*uCloud.z*seam*smoothstep(.12,.4,el));
 for(int L=0;L<2;L++){ float s=L==0?1.7:1.; float hh=(L==0?.42:1.)*uCloud.x; vec2 p=vec2(az+float(L)*2.7,el-uCloud.w);
  float D=dens(p,s,hh); D-=(1.-seam)*3.; float a=smoothstep(.0,.035,D)*uCloud.y; if(a>.001){
   vec2 l=normalize(uCLight); float l1=D-dens(p+l*.022/s,s,hh); float l2=D-dens(p+l*.075/s,s,hh);
   float t=l1*1.0+l2*.75+.1; vec3 cc=mix(uCD,uCM,smoothstep(-.12,.02,t)); cc=mix(cc,uCL,smoothstep(.12,.26,t));
   cc=mix(cc,mix(uLow,uCM,.35),(1.-smoothstep(-.02,.16+.1*fbm(p*9.),p.y))*.85); if(L==0) cc=mix(cc,uMid,.35);
   c=mix(c,cc,a); em*=1.-a; } }
 #endif
 oC=vec4(c,em); oN=vec4(.5,1.,.5,0); }
#endif`;
export function sky(o) {
  const C = k => ({ value: css(o[k]) });
  const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false,
    vertexShader: `out vec3 vP; void main(){vP=position;vec4 p=projectionMatrix*viewMatrix*vec4((modelMatrix*vec4(position,0.)).xyz+cameraPosition,1.);gl_Position=p.xyww;}`,
    fragmentShader: SKYF, uniforms: { uPass: G.uPass, uTop: C('top'), uMid: C('mid'), uLow: C('low'), uCL: C('cl'), uCM: C('cm'), uCD: C('cd'), uDisc: C('disc'),
      uDir: { value: o.dir || G.uSun.value }, uDiscR: { value: o.discR || 0 }, uStars: { value: o.stars || 0 }, uSeed: { value: o.seed || 0 }, uAz: { value: o.az || -1 },
      uCloud: { value: new THREE.Vector4(...(o.cloud || [.7, 1, .6, 0])) }, uCLight: { value: new THREE.Vector2(...(o.clight || [.5, 1])) } } }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}
// The clouds are the costliest thing on screen, so the game paints them once: a dry sky and a rainy one, mixed by uWetSky.
// The sky itself is then drawn last, only where nothing stands in front of it.
export function bakeSky(m, r, W = 3072, wet = .3) {
  const u = m.material.uniforms, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec3 vP; out vec2 vUv; void main(){ vP=vec3(0); vUv=uv; gl_Position=vec4(position.xy,0,1); }', fragmentShader: SKYF, defines: { BAKE: 1 }, depthTest: false, uniforms: { ...u, uCloud: { value: u.uCloud.value.clone() } } })); quad.frustumCulled = false; const sc = new THREE.Scene(), c = new THREE.Camera(), out = []; sc.add(quad);
  for (const k of [0, wet]) { quad.material.uniforms.uCloud.value.x = u.uCloud.value.x + k; const t = new THREE.WebGLRenderTarget(W, W >> 2, { count: 2, depthBuffer: false }); for (const x of t.textures) x.wrapS = THREE.RepeatWrapping; r.setRenderTarget(t); r.render(sc, c); out.push(...t.textures); } r.setRenderTarget(null); quad.geometry.dispose(); quad.material.dispose();
  out.forEach((t, i) => u['uK' + i] = { value: t }); u.uWetSky = { value: 0 }; m.material.defines = { BAKED: 1 }; m.material.needsUpdate = true; m.renderOrder = 4; m.material.depthFunc = THREE.LessEqualDepth;
}

// Falling rain: streaks in a box that travels with the camera. Blended like glass, so the ink buffer underneath survives.
export function rain(n = 2600) {
  const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 3)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uTime: G.uTime, uAmt: { value: 0 }, uFlake: { value: 0 }, uVel: { value: new THREE.Vector3() } },
    vertexShader: `in vec3 seed; uniform float uTime,uAmt,uFlake; uniform vec3 uVel; out float vA; out vec2 vQ;
void main(){ vec3 B=vec3(34.,20.,34.); vec3 f=seed*B; f.y-=uTime*mix(24.+seed.x*6.,2.4+seed.x*1.6,uFlake); f.xz+=uFlake*vec2(sin(uTime*1.3+seed.z*40.),cos(uTime*1.1+seed.x*50.))*.5; vQ=vec2(position.x,position.y*2.-1.); vec3 p=mod(f-cameraPosition,B)-B*.5+cameraPosition; vec3 d=normalize(vec3(-1.5,mix(24.,3.,uFlake),0.)+uVel*mix(1.,.35,uFlake)); vec3 v=normalize(p-cameraPosition); vec3 s=normalize(cross(d,v));
 float l=distance(p,cameraPosition); vA=uAmt*step(seed.z,uAmt)*smoothstep(1.,4.,l)*(1.-smoothstep(12.,17.,l)); gl_Position=projectionMatrix*viewMatrix*vec4(p+s*position.x*mix(.011,.03+.02*seed.x,uFlake)+d*position.y*mix(.7+length(uVel)*.012,.07+length(uVel)*.006,uFlake),1.); }`,
    fragmentShader: `in float vA; in vec2 vQ; uniform float uFlake; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; void main(){ if(vA<.01||(uFlake>.5&&dot(vQ,vQ)>1.)) discard; float a=vA*mix(.42,.95,uFlake); oC=vec4(vec3(.86,.84,1.)*a,1.-a); oN=vec4(0,0,0,1); }` }));
  m.frustumCulled = false; m.renderOrder = 6; m.material.userData = { noShadow: 1, noMirror: 1 }; return m;
}
const POST = NOISE + `
in vec2 vUv; out vec4 o; uniform sampler2D tC,tN,tD; uniform vec2 uRes; uniform float uNear,uFar,uLine,uBloom,uVig,uBlur; uniform vec3 uInkC,uGrade; uniform float uSat; uniform vec2 uFocus; uniform vec2 uFogD;
vec4 nz(vec2 u){vec4 q=texture(tN,u);return vec4(q.xyz*2.-1.,q.a*255.);}
float dz(vec2 u){float z=texture(tD,u).r*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
void main(){ vec2 px=uLine/uRes; vec3 c=texture(tC,vUv).rgb;
 vec2 dir=vUv-uFocus; float fm=smoothstep(.22,.85,length(dir*vec2(1.5,1.)))*uBlur;
 float z=dz(vUv); vec4 n=nz(vUv); float e=0.; float thin=clamp(14./z,.35,1.); 
 vec2 D[4]=vec2[4](vec2(1,0),vec2(0,1),vec2(.7,.7),vec2(.7,-.7));
 for(int i=0;i<4;i++){ vec2 d=D[i]*px*thin; vec4 a=nz(vUv+d),b=nz(vUv-d); float za=dz(vUv+d),zb=dz(vUv-d);
  if(max(n.a,max(a.a,b.a))<.5) continue;
  float inked=1.; if((a.a<.5&&za<z)||(b.a<.5&&zb<z)) inked=0.;
  float dd=abs(za+zb-2.*z)/min(z,min(za,zb)); e=max(e,smoothstep(.05,.09,dd)*inked);
  e=max(e,step(.5,abs(a.a-b.a))*inked);
  if(n.a>.5) e=max(e,smoothstep(.75,.45,dot(a.xyz,b.xyz))*.75*inked); }
 e*=1.-smoothstep(uFogD.x*.5,uFogD.y*.6,z); e*=1.-min(texture(tC,vUv).a,1.);
 vec3 blurc=vec3(0); if(fm>.001){ for(int i=0;i<BLURN;i++){ float k=(float(i)+h21(gl_FragCoord.xy))/float(BLURN); blurc+=texture(tC,vUv-dir*fm*.16*k).rgb; } blurc/=float(BLURN); }
 c=mix(c,c*.18+uInkC*.35,e*.92);
 if(fm>.001) c=mix(c,blurc,clamp(fm*2.,0.,1.));
 vec3 bl=vec3(0); for(int L=2;L<8;L++){ vec2 s=exp2(float(L))/uRes; vec3 q=vec3(0); for(int i=0;i<9;i+=BLOOMSTEP){vec2 k=vec2(i%3-1,i/3-1)*.8; vec4 t=textureLod(tC,vUv+k*s,float(L)); q+=t.rgb*t.a;} bl+=q/float(8/BLOOMSTEP+1); }
 c+=bl*uBloom*(1.-c*.6);
 c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,uSat); c*=uGrade;
 vec2 v=vUv-.5; c*=1.-dot(v,v)*uVig; c+=(h21(gl_FragCoord.xy)-.5)/200.; o=vec4(c,dot(clamp(c,0.,1.),vec3(.299,.587,.114))); }`;
// Smooth edges: finds each jagged line, follows it both ways to its ends, and blends along it (the FXAA method). A touch of sharpening keeps small things crisp.
const SMOOTH = `
in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uRes; uniform float uSharp;
#define L(p) textureLod(tC,p,0.).a
void main(){ vec2 px=1./uRes; vec4 m=textureLod(tC,vUv,0.); float M=m.a,n=L(vUv+vec2(0,px.y)),s=L(vUv-vec2(0,px.y)),e=L(vUv+vec2(px.x,0)),w=L(vUv-vec2(px.x,0));
 float hi=max(M,max(max(n,s),max(e,w))),lo=min(M,min(min(n,s),min(e,w))),R=hi-lo;
 if(R<max(.04,hi*.11)){ vec3 b=(textureLod(tC,vUv+vec2(0,px.y),0.).rgb+textureLod(tC,vUv-vec2(0,px.y),0.).rgb+textureLod(tC,vUv+vec2(px.x,0),0.).rgb+textureLod(tC,vUv-vec2(px.x,0),0.).rgb)*.25; o=vec4(clamp(m.rgb+(m.rgb-b)*uSharp,0.,1.),1.); return; }
 float ne=L(vUv+px),sw=L(vUv-px),nw=L(vUv+vec2(-px.x,px.y)),se=L(vUv+vec2(px.x,-px.y));
 float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*M)+abs(ne+se-2.*e),ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*M)+abs(sw+se-2.*s); bool H=eh>=ev;
 float a=H?s:w,b=H?n:e,ga=abs(a-M),gb=abs(b-M),st=H?px.y:px.x,ga1=max(ga,gb)*.25,av; if(ga>=gb){ st=-st; av=.5*(a+M);} else av=.5*(b+M);
 vec2 q=vUv; if(H) q.y+=st*.5; else q.x+=st*.5; vec2 d=H?vec2(px.x,0):vec2(0,px.y),p1=q-d,p2=q+d; float e1=L(p1)-av,e2=L(p2)-av; bool k1=abs(e1)>=ga1,k2=abs(e2)>=ga1;
 for(int i=0;i<9;i++){ if(k1&&k2) break; float j=i<3?1.:i<6?2.:4.; if(!k1){ p1-=d*j; e1=L(p1)-av; k1=abs(e1)>=ga1; } if(!k2){ p2+=d*j; e2=L(p2)-av; k2=abs(e2)>=ga1; } }
 float d1=H?vUv.x-p1.x:vUv.y-p1.y,d2=H?p2.x-vUv.x:p2.y-vUv.y,D=min(d1,d2); bool ok=((d1<d2?e1:e2)<0.)!=(M-av<0.); float f=ok?.5-D/(d1+d2):0.;
 float sub=clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-M)/R,0.,1.); sub=smoothstep(0.,1.,sub); f=max(f,sub*sub*.6);
 vec2 u=vUv; if(H) u.y+=f*st; else u.x+=f*st; o=vec4(textureLod(tC,u,0.).rgb,1.); }`;

export class Renderer {
  constructor(w, h, dpr, canvas, o = {}) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: !o.game, antialias: false, powerPreference: 'high-performance' });
    if (o.game) r.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id); // nearest first, so what it hides costs nothing
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1); r.setSize(w * dpr, h * dpr, false); r.shadowMap.enabled = false; r.setClearColor(0, 0);
    this.W = w * dpr; this.H = h * dpr; G.uRes.value.set(this.W, this.H);
    // 8 bits a channel, not 16: phones draw this twice as fast and the picture is the same
    const mk = (W, H, mip) => { const t = new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
      if (mip) { t.textures[0].generateMipmaps = true; t.textures[0].minFilter = THREE.LinearMipmapLinearFilter; } t.textures[1].minFilter = t.textures[1].magFilter = THREE.NearestFilter; return t; };
    this.rt = mk(this.W, this.H, true); this.half = 1; this.mirror = mk(this.W >> 1, this.H >> 1);
    const ss = o.shadow || 4096; this.sm = new THREE.WebGLRenderTarget(ss, ss, { format: THREE.RedFormat, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.lc = new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 200);
    this.post = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0,1);}', fragmentShader: POST, depthTest: false, defines: o.game ? { BLURN: 9, BLOOMSTEP: 2 } : { BLURN: 24, BLOOMSTEP: 1 },
      uniforms: { tC: { value: this.rt.textures[0] }, tN: { value: this.rt.textures[1] }, tD: { value: this.rt.depthTexture }, uRes: G.uRes, uNear: { value: 1 }, uFar: { value: 1 }, uFogD: G.uFogD,
        uLine: { value: 1.25 * dpr }, uBloom: { value: .12 }, uVig: { value: .35 }, uBlur: { value: 0 }, uInkC: { value: css('#1b1640') }, uGrade: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1.1 }, uFocus: { value: new THREE.Vector2(.5, .5) } } });
    this.aa = o.game ? new THREE.WebGLRenderTarget(this.W, this.H, { depthBuffer: false, minFilter: THREE.LinearFilter }) : null; if (this.aa) { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: this.post.vertexShader, fragmentShader: SMOOTH, depthTest: false, uniforms: { tC: { value: this.aa.texture }, uRes: G.uRes, uSharp: { value: .22 } } }), a = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); a.frustumCulled = false; this.as = new THREE.Scene(); this.as.add(a); }
    this.ps = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post); q.frustumCulled = false; this.ps.add(q); this.pc = new THREE.Camera();
  }
  // Internal resolution, for adaptive quality. The canvas keeps its CSS size.
  resize(W, H, line) {
    W = Math.max(2, Math.round(W)); H = Math.max(2, Math.round(H)); if (W === this.W && H === this.H) return; this.W = W; this.H = H;
    this.r.setSize(W, H, false); this.rt.setSize(W, H); this.mirror.setSize(W >> this.half, H >> this.half); this.aa?.setSize(W, H); G.uRes.value.set(W, H); this.post.uniforms.uLine.value = line;
  }
  // Picture quality: shadow sharpness, reflection size, how many samples the glow and speed blur take.
  quality(shadow, half, step, blur) { if (this.sm.width !== shadow) this.sm.setSize(shadow, shadow); if (half !== this.half) { this.half = half; this.mirror.setSize(this.W >> half, this.H >> half); } const d = this.post.defines; if (d.BLOOMSTEP !== step || d.BLURN !== blur) { d.BLOOMSTEP = step; d.BLURN = blur; this.post.needsUpdate = true; } }
  render(scene, cam, o = {}) {
    const { r, lc } = this, R = o.shadowR || 16, f = o.focus || new THREE.Vector3();
    lc.left = lc.bottom = -R; lc.right = lc.top = R; lc.position.copy(f).addScaledVector(G.uSun.value, 100); lc.lookAt(f); lc.updateProjectionMatrix(); lc.updateMatrixWorld();
    G.uShadowM.value.multiplyMatrices(lc.projectionMatrix, lc.matrixWorldInverse);
    if (o.view) { o.view.look(cam); o.view.apply('shadow', lc); }
    const hidden = []; scene.traverseVisible(m => { if (m.isMesh && (m.material.userData.noShadow || m.userData.noShadow)) { hidden.push(m); m.visible = false; } });
    G.uMirror.value = white; G.uShadowMap.value = far; G.uPass.value = 1; r.setRenderTarget(this.sm); r.setClearColor(0xffffff, 1); r.clear(); r.render(scene, lc);
    hidden.forEach(m => m.visible = true); r.setClearColor(0, 0); G.uPass.value = 0; G.uShadowMap.value = this.sm.textures[0];
    G.uMirrorOn.value = o.mirror === false ? 0 : 1;
    if (o.wet && o.mirror !== false) { o.view?.apply('mirror'); const small = []; scene.traverseVisible(m => { if (m.isMesh && (m.material.userData.noMirror || m.userData.noMirror)) small.push(m); }); small.forEach(m => m.visible = false); o.wet.visible = false; scene.scale.y = -1; scene.updateMatrixWorld(true); G.uRes.value.set(this.mirror.width, this.mirror.height); r.setRenderTarget(this.mirror); r.clear(); r.render(scene, cam);
      scene.scale.y = 1; scene.updateMatrixWorld(true); o.wet.visible = true; small.forEach(m => m.visible = true); G.uMirror.value = this.mirror.textures[0]; G.uRes.value.set(this.W, this.H); }
    o.view?.apply('main'); G.uRes.value.set(this.W, this.H); r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam);
    const u = this.post.uniforms; u.uNear.value = cam.near; u.uFar.value = cam.far; for (const k in (o.post || {})) u[k].value = o.post[k];
    r.setRenderTarget(this.aa); r.render(this.ps, this.pc); if (this.aa) { r.setRenderTarget(null); r.render(this.as, this.pc); }
  }
}
