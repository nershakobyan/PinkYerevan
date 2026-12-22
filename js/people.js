// Every person is one instanced, shader-animated body with switchable hair, clothes and things to carry.
import * as T from 'three';
import {TAU,pick} from './core.js';
import {mergeG,cv,tex} from './ground.js';
import {U} from './env.js';
// option numbers (bit = 2^(n-1))
export const O={long:1,cap:2,skirt:4,jacket:8,beard:16,pack:32,bag:64,glasses:128,bun:256,police:512,pistol:1024,smg:2048,shotgun:4096,rifle:8192,pom:16384,tee:32768,rocket:65536};
const idx=b=>Math.round(Math.log2(b))+1;
// part numbers: 0 skin 1 hair 2 top 3 trousers 4 shoes 5 black 6 jacket 7 white 8 metal 9 accent 10 lips 11 navy 12 vest 13 wood 14 red
function human(D){const g=[],sg=n=>Math.max(6,Math.round(n*D));const S=2,P=3,K=0,H=1,B=4,E=5;
  const paint=(q,limb,part,opt)=>{const n=q.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)c.set([limb,part,opt?idx(opt):0],i*3);q.setAttribute('color',new T.BufferAttribute(c,3));return q};
  const tube=(rings,limb,part,seg=12,opt=0,a0=0,a1=TAU)=>{seg=sg(seg);const p=[],ix=[],n=rings.length,full=a1-a0>6.28;for(const[y,rx,rz,cx=0,cz=0]of rings)for(let i=0;i<=seg;i++){const a=a0+i/seg*(a1-a0);p.push(cx+Math.sin(a)*rx,y,cz+Math.cos(a)*rz)}
    for(let j=0;j<n-1;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+1,c=a+seg+1,d=c+1;ix.push(a,c,b,b,c,d)}
    const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setIndex(rings[0][0]>rings.at(-1)[0]?ix:ix.reverse());q.computeVertexNormals();if(full){const N=q.attributes.normal;for(let j=0;j<n;j++){const a=j*(seg+1),b=a+seg,x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;for(const k of[a,b])N.setXYZ(k,x/l,y/l,z/l)}}
    g.push(paint(q,limb,part,opt))};
  const ball=(x,y,z,a,b,c,limb,part,opt=0,s=12)=>{const r=[],m=D<1?5:8;for(let i=0;i<=m;i++){const t=i/m*Math.PI;r.push([y+Math.cos(t)*b,Math.sin(t)*a+1e-4,Math.sin(t)*c+1e-4,x,z])}tube(r,limb,part,s,opt)};
  tube([[1.478,.055,.05,0,-.012],[1.462,.12,.072,0,-.008],[1.44,.172,.092],[1.4,.196,.108],[1.34,.2,.118,0,.003],[1.27,.193,.122,0,.004],[1.18,.177,.115],[1.1,.166,.108],[1.02,.17,.111],[.95,.178,.116],[.915,.18,.117],[.905,.1,.06]],0,S,18);
  tube([[1.5,.058,.062,0,-.008],[1.488,.066,.069,0,-.008],[1.462,.074,.07,0,-.006]],0,S,14);
  tube([[.985,.158,.102],[.93,.165,.106],[.88,.164,.109],[.84,.14,.1],[.825,.02,.02]],0,P,16);tube([[.972,.1745,.1135],[.94,.177,.1155]],0,E,16);
  tube([[1.585,.047,.05,0,-.006],[1.52,.05,.053,0,-.01],[1.45,.062,.062,0,-.012]],0,K,12);
  tube([[1.792,.01,.01,0,-.012],[1.778,.046,.054,0,-.012],[1.745,.07,.086,0,-.01],[1.705,.0775,.0965,0,-.006],[1.665,.0765,.095,0,-.002],[1.63,.0725,.088,0,.004],[1.6,.064,.078,0,.01],[1.575,.051,.063,0,.018],[1.555,.034,.042,0,.027],[1.546,.005,.006,0,.03]],9,K,18);
  ball(0,1.65,.096,.0095,.026,.016,9,K,0,8);ball(0,1.629,.104,.0145,.0105,.0125,9,K,0,8);ball(0,1.5985,.0845,.021,.0055,.0085,9,10,0,8);
  for(const s of[-1,1]){ball(s*.0305,1.668,.0835,.0135,.0085,.0095,9,7,0,8);ball(s*.0305,1.668,.0912,.0058,.0066,.0035,9,E,0,6);ball(s*.031,1.6765,.0855,.0155,.0048,.0105,9,K,0,8);ball(s*.032,1.688,.0885,.0185,.0042,.008,9,H,0,6);ball(s*.0785,1.652,-.004,.0105,.027,.018,9,K,0,8);
    ball(s*.031,1.667,.1,.019,.0145,.0035,9,E,O.glasses,10);ball(s*.071,1.672,.05,.003,.004,.05,9,E,O.glasses,6)}ball(0,1.671,.103,.012,.0025,.003,9,E,O.glasses,6);
  tube([[1.809,.012,.012,0,-.018],[1.797,.055,.066,0,-.016],[1.765,.081,.101,0,-.014],[1.728,.087,.102,0,-.021],[1.69,.0865,.086,0,-.036],[1.65,.084,.067,0,-.05],[1.605,.07,.047,0,-.057],[1.575,.05,.03,0,-.055]],9,H,18);
  tube([[1.77,.088,.09,0,-.03],[1.68,.101,.078,0,-.05],[1.56,.108,.062,0,-.066],[1.43,.1,.044,0,-.092],[1.34,.07,.028,0,-.1],[1.3,.015,.01,0,-.1]],9,H,14,O.long);ball(0,1.735,-.128,.044,.044,.04,9,H,O.bun);
  tube([[1.628,.0765,.0915,0,.004],[1.6,.0695,.0835,0,.0105],[1.572,.057,.0695,0,.0185],[1.548,.037,.046,0,.027],[1.538,.004,.004,0,.03]],9,H,14,O.beard,-1.75,1.75);ball(0,1.6125,.0925,.0225,.0052,.008,9,H,O.beard,8);
  tube([[1.832,.01,.01,0,-.015],[1.817,.068,.077,0,-.015],[1.775,.095,.112,0,-.012],[1.742,.097,.114,0,-.008],[1.738,.02,.02]],9,9,16,O.cap);ball(0,1.745,.125,.07,.007,.062,9,9,O.cap);
  tube([[1.842,.01,.01,0,0],[1.838,.095,.11,0,.004],[1.812,.118,.134,0,.004],[1.775,.092,.108,0,-.008],[1.738,.0905,.107,0,-.008],[1.735,.02,.02]],9,11,18,O.police);ball(0,1.742,.112,.068,.007,.05,9,E,O.police);ball(0,1.79,.122,.014,.016,.006,9,7,O.police,6);
  tube([[1.45,.135,.085,0,-.004],[1.42,.185,.112],[1.34,.214,.136,0,.003],[1.2,.194,.134],[1.06,.182,.126],[1.02,.183,.126]],0,12,18,O.police);
  tube([[1.482,.072,.07,0,-.014],[1.46,.137,.086,0,-.008],[1.436,.187,.108],[1.37,.211,.128],[1.27,.208,.136],[1.15,.194,.132],[1.04,.189,.13],[.94,.196,.135],[.85,.199,.138]],0,6,18,O.jacket,.34,TAU-.34);
  ball(0,1.235,-.185,.135,.2,.08,0,9,O.pack,12);for(const s of[-1,1])ball(s*.115,1.33,.085,.017,.125,.045,0,9,O.pack,6);
  tube([[1.0,.176,.118],[.93,.19,.13],[.8,.212,.158],[.66,.232,.182],[.56,.242,.194],[.555,.2,.15]],0,P,18,O.skirt);
  ball(.236,.66,.02,.045,.09,.125,6,9,O.bag,8);ball(.235,.785,.02,.005,.075,.055,6,9,O.bag,8);
  for(const s of[1,-1]){const L=s>0?1:3,A=s>0?5:7,x=s*.095,ax=s*.205;
    tube([[.955,.05,.06,x],[.91,.086,.1,x],[.82,.088,.1,x],[.7,.077,.088,x],[.6,.067,.075,x],[.5,.058,.064,x],[.465,.04,.045,x]],L,P,14);tube([[.535,.05,.055,x],[.49,.058,.064,x,.002],[.4,.057,.066,x,-.008],[.3,.051,.06,x,-.01],[.18,.046,.052,x,-.004],[.085,.053,.06,x,.002],[.078,.02,.02,x]],L+1,P,14);
    tube([[.12,.034,.04,x,-.008],[.1,.044,.055,x,-.002],[.07,.047,.092,x,.03],[.04,.051,.125,x,.046],[.02,.053,.133,x,.05],[0,.052,.131,x,.05],[0,.001,.001,x,.04]],L+1,B,14);
    tube([[1.474,.004,.004,ax-s*.022],[1.468,.024,.028,ax-s*.02],[1.452,.041,.046,ax-s*.014],[1.425,.052,.057,ax-s*.006],[1.385,.056,.061,ax],[1.28,.051,.054,ax+s*.011],[1.2,.046,.049,ax+s*.016],[1.13,.042,.045,ax+s*.02],[1.115,.02,.02,ax+s*.02]],A,S,12);tube([[1.185,.01,.01,ax+s*.02],[1.17,.038,.041,ax+s*.02],[1.13,.043,.045,ax+s*.021],[1.05,.039,.042,ax+s*.022,.004],[.95,.0335,.036,ax+s*.026,.011],[.925,.034,.0365,ax+s*.026,.012],[.923,.01,.01,ax+s*.026,.012]],A+1,S,12);
    ball(ax-s*.012,1.412,0,.058,.056,.06,A,S,0,12);ball(ax-s*.05,1.415,-.002,.06,.042,.062,0,S,0,12);const hx=ax+s*.026;ball(hx,.892,.016,.021,.042,.036,A+1,K,0,10);ball(hx,.842,.022,.016,.036,.033,A+1,K,0,10);ball(hx-s*.012,.872,.05,.0105,.034,.0115,A+1,K,0,6)}
  // held things: forward is -y and up is +z in the hanging right hand
  const bx=(w,l,h,x,f,u,part,opt)=>{const q=new T.BoxGeometry(w,l,h);q.translate(-.231+x,.86-f,.02+u);g.push(paint(q,8,part,opt))},cy=(r,l,f,u,part,opt)=>{const q=new T.CylinderGeometry(r,r,l,sg(10));q.translate(-.231,.86-f,.02+u);g.push(paint(q,8,part,opt))};
  {let o=O.pistol;bx(.027,.19,.034,0,.075,.062,8,o);bx(.025,.17,.02,0,.065,.036,5,o);bx(.026,.046,.1,0,.0,-.005,5,o);cy(.007,.02,.178,.064,5,o);bx(.004,.012,.012,0,.16,.083,8,o);
    o=O.smg;bx(.04,.3,.06,0,.08,.062,8,o);bx(.028,.045,.1,0,0,-.01,5,o);bx(.026,.036,.17,0,.13,-.04,5,o);cy(.011,.12,.28,.066,5,o);bx(.024,.17,.022,0,-.15,.07,8,o);bx(.026,.02,.085,0,-.235,.045,5,o);
    o=O.shotgun;bx(.036,.2,.06,0,.06,.055,8,o);cy(.013,.52,.4,.072,8,o);cy(.011,.44,.37,.046,8,o);bx(.042,.17,.042,0,.36,.044,13,o);bx(.032,.27,.062,0,-.16,.032,13,o);bx(.03,.05,.08,0,0,0,13,o);
    o=O.rifle;bx(.038,.32,.062,0,.09,.058,8,o);cy(.01,.36,.43,.066,8,o);bx(.04,.2,.042,0,.34,.06,13,o);bx(.026,.05,.16,0,.13,-.035,5,o);bx(.028,.045,.1,0,0,-.01,5,o);bx(.032,.23,.055,0,-.17,.042,13,o);cy(.016,.13,.1,.115,5,o)}
  {const o=O.rocket;cy(.045,.95,.1,.12,11,o);cy(.062,.14,-.42,.12,5,o);cy(.06,.2,.62,.12,14,o);cy(.03,.1,.76,.12,14,o);bx(.028,.045,.12,0,0,.02,5,o);bx(.028,.04,.1,0,.22,.03,13,o);bx(.012,.06,.09,.05,.12,.2,5,o)}
  ball(-.231,.8,.03,.05,.05,.05,8,14,O.pom,12);ball(-.231,.8,.086,.016,.012,.018,8,14,O.pom,6);
  return mergeG(g)}
const vert=`
attribute vec4 pa,pb;attribute vec3 c1,c2,c3,c4;varying vec3 vC;varying vec4 vP;
mat3 rx(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}mat3 ry(float a){float s=sin(a),c=cos(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}mat3 rz(float a){float s=sin(a),c=cos(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
bool bit(float op,float o){return mod(floor(op/floor(exp2(o-1.)+.5)),2.)>.5;}float gs(float y,float m,float w){y=(y-m)/w;return exp(-y*y);}
void pose(inout vec3 p,inout vec3 n){float L=floor(color.r+.5),Pt=floor(color.g+.5),ph=pa.x,am=pa.y,md=floor(pa.z+.5),op=pa.w,o=floor(color.b+.5),fem=pb.y,pit=pb.x,rec=pb.z;if(o>.5&&!bit(op,o)){p*=0.;return;}
  if(L<.5){p.x*=1.-fem*(.13*gs(p.y,1.15,.11)+.08*smoothstep(1.28,1.42,p.y)-.07*gs(p.y,.92,.1));p.z+=fem*.032*gs(p.y,1.29,.065)*step(.02,p.z)*smoothstep(.2,.04,abs(p.x));p.z*=1.+.014*sin(uT*1.7+pb.w*20.)*gs(p.y,1.3,.12);}
  #define M(k) (abs(md-k)<.5)
  float run=smoothstep(.75,1.25,am),th=0.,kn=0.,ar=0.,el=0.,sp=0.,yw=0.,sd=1.;
  if(L>.5&&L<4.5){sd=L<2.5?1.:-1.;float q=ph+(sd>0.?0.:3.14159);th=-sin(q)*(.56+run*.2)*am;kn=max(0.,cos(q))*(.8+run*.85)*am+.05;if(M(1.)){th=-1.45;kn=1.38;}if(M(10.)){th=-1.95+sd*.12;kn=2.35;}
    if(am<.05&&!M(1.)&&!M(10.)){th=sd*(fract(pb.w*7.)-.5)*.16;}if((M(5.)||M(6.))&&am<.05){th=sd*-.2;kn=.12;}
    vec3 k=vec3(sd*.095,.5,0.),h=vec3(sd*.095,.92,0.),ak=vec3(sd*.095,.085,0.);
    if(Pt==4.){mat3 m=rx(clamp(-(th+kn)*.72,-1.1,.5)+max(0.,sin(q))*.0);p=m*(p-ak)+ak;n=m*n;}
    if(mod(L,2.)<.5){mat3 m=rx(kn);p=m*(p-k)+k;n=m*n;}mat3 m=rx(th);p=m*(p-h)+h;n=m*n;p.x-=sd*fem*.006;}
  else if(L>4.5&&L<8.5){sd=L<6.5?1.:-1.;float q=ph+(sd>0.?3.14159:0.);ar=-sin(q)*(.46+run*.25)*am;el=-(.2+run*1.25)-.2*am;sp=sd*(.075+run*.07);if(am<.05)ar=sin(uT*1.4+sd+pb.w*9.)*.03;
    if(M(1.)){ar=-.62;el=-.75;sp=-sd*.05;}if(M(2.)){ar=-2.7+sin(uT*9.+sd)*.25;el=-.3;sp=sd*.3;}if(M(3.)&&sd>0.){ar=-.78;el=-1.75;yw=-.3;}if(M(4.)){ar=-2.2+sin(uT*13.+sd*2.)*.8;el=-.5;sp=sd*.6;}
    if(M(5.)){if(sd<0.){ar=-1.5-rec*.22;el=-.06-rec*.2;yw=.05;sp=0.;}else{ar=-1.28;el=-.5;yw=-.55;sp=0.;}ar-=pit;}
    if(M(6.)){if(sd<0.){ar=-.92+rec*.1;el=-.62;yw=.12;sp=-.1;}else{ar=-1.3+rec*.06;el=-.22;yw=-.52;sp=0.;}ar-=pit;}
    if(M(7.)){ar=-2.75;el=-.45;sp=sd*.2;}
    if(M(8.)){float w=uT*2.1+pb.w*30.;if(sd<0.){ar=-.42+sin(w)*.22;el=-1.25+sin(w*1.7)*.35;yw=.25;}else{ar=-.1+max(0.,sin(w*.6))*-.35;el=-.5-max(0.,sin(w*.6))*.8;}}
    if(M(10.)){ar=-2.35;el=-2.05;yw=-sd*.25;}
    if(M(11.)){if(sd<0.){ar=mix(-.75,-1.5,rec);el=mix(-1.95,-.1,rec);yw=mix(.1,.35,rec);}else{ar=-.75;el=-1.95;yw=-.1;}}
    if(M(12.)&&sd<0.){ar=mix(-.3,-3.3,rec);el=mix(-.3,-1.1,rec);}
    if(M(13.)){if(sd<0.){ar=-.25;el=-.95;yw=.5;sp=-.12;}else{ar=-.75;el=-.75;yw=-.75;sp=0.;}}
    vec3 e=vec3(sd*.225,1.15,0.),h=vec3(sd*.205,1.42,0.);if(mod(L,2.)<.5){mat3 m=rx(el);p=m*(p-e)+e;n=m*n;}mat3 m=ry(yw)*rz(sp)*rx(ar);p=m*(p-h)+h;n=m*n;p.x-=sd*.017*fem;}
  if(L<.5||L>4.5){float up=L<.5?smoothstep(.98,1.38,p.y):1.;if(L>8.5)up=.25;float aim=(M(5.)||M(6.))?0.:1.;mat3 t=ry(sin(ph)*.13*am*up*aim+(M(5.)||M(6.)?0.:sin(uT*.5+pb.w*40.)*(L>8.5?.35:.0)*(1.-min(am*2.,1.))));p=t*p;n=t*n;
    if(L>8.5){vec3 nk=vec3(0.,1.56,0.);float a=M(3.)?.32:M(10.)?.6:M(5.)||M(6.)?-pit*.6:M(8.)?sin(uT*1.9+pb.w*30.)*.07:0.;mat3 h=rx(a);p=h*(p-nk)+nk;n=h*n;}
    vec3 h=vec3(0.,.95,0.);mat3 m=rx(run*.2+(M(1.)?-.1:0.)+(M(10.)?.75:0.)+(M(6.)?.07:0.));p=m*(p-h)+h;n=m*n;}
  p.x+=cos(ph)*.012*am;p.y+=abs(cos(ph))*.04*am;if(M(1.))p.y-=.45;if(M(10.))p.y-=.5;}
vec3 pal(float h){return h<.38?vec3(.012,.009,.008):h<.68?vec3(.032,.017,.01):h<.86?vec3(.085,.038,.016):vec3(.36,.35,.34);}`;
const inject=(sh,time)=>{sh.uniforms.uT=time;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;'+(sh.vertexShader.includes('attribute vec3 color')?'':'\n#ifndef USE_COLOR\nattribute vec3 color;\n#endif')+vert).replace('#include <begin_vertex>','vec3 transformed=position;{vec3 nn=vec3(0.,1.,0.);pose(transformed,nn);}')};
export function makePeople(scene,time,cap,q={}){
  const lodD=q.pLod||24,A=[['pa',4],['pb',4],['c1',3],['c2',3],['c3',3],['c4',3]];
  const m=new T.MeshStandardMaterial({roughness:.82,vertexColors:false});m.onBeforeCompile=sh=>{inject(sh,time);sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>',`vec3 objectNormal=normal;{vec3 pp=position;pose(pp,objectNormal);float P=floor(color.g+.5),L=floor(color.r+.5),op=pa.w,s=pb.w;bool jk=bit(op,4.),pol=bit(op,10.);
      if(P==2.&&L>4.5&&L<8.5){if(jk)P=6.;else if(bit(op,16.)&&(L==6.||L==8.))P=0.;}if(P==2.&&L<.5&&jk&&position.y>1.34&&abs(position.x)>.092)P=6.;if(P==3.&&L>.5&&L<4.5&&bit(op,3.))P=s>.5?0.:5.;
      vec3 ac=.5+.45*cos(6.283*(vec3(s*3.7)+vec3(0.,.33,.6)));ac=mix(vec3(dot(ac,vec3(.33))),ac,.5);ac*=ac*.55;
      vC=P<.5?c3:P<1.5?pal(fract(s*1.37)):P<2.5?c1:P<3.5?c2:P<4.5?(pol?vec3(.02):s<.3?vec3(.62,.6,.57):s<.6?vec3(.09,.045,.025):vec3(.03)):P<5.5?vec3(.016):P<6.5?c4:P<7.5?vec3(.75,.74,.71):P<8.5?vec3(.07,.075,.08):P<9.5?ac:P<10.5?c3*mix(vec3(.72,.5,.47),vec3(.75,.28,.28),pb.y):P<11.5?vec3(.012,.022,.06):P<12.5?vec3(.014,.018,.026):P<13.5?vec3(.2,.075,.028):vec3(.5,.015,.05);vP=vec4(position,P+.001+floor(s*999.)/1000.);}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vC;varying vec4 vP;float rg=.86,mt=0.;float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}`).replace('#include <map_fragment>',`{float P=floor(vP.w),s=fract(vP.w);vec3 c=vC,p=vP.xyz;float nr=1.-smoothstep(9.,26.,vViewPosition.z);
      float an=atan(p.x,p.z);if(P==2.){float k=fract(s*7.31);if(k<.16)c=mix(c,c*.35+.28,step(.5,fract(p.y*15.)));else if(k<.3){float g=step(.72,fract(p.y*13.))+step(.72,fract((abs(p.x)>.19?p.z:p.x)*13.));c*=1.-.33*g;}else if(k<.4)c=mix(c,vec3(.7),step(1.33,p.y)*step(p.y,1.38));
        float z=step(0.,p.z)*step(abs(p.x),.2);c*=1.-.45*z*(1.-smoothstep(.002,.005,abs(p.x-.004)))*step(.4,k);c*=1.-.6*z*step(.6,k)*(1.-smoothstep(.004,.007,length(vec2(p.x+.006,fract(p.y*11.)*.09-.045))));c*=.93+.1*sin(p.y*46.+sin(p.x*24.+p.z*17.)*2.2)*(1.-smoothstep(1.,1.25,p.y));}
      if(P==3.){c*=.92+.13*smoothstep(.09,.02,abs(abs(p.x)-.095))*step(.25,p.y);c*=1.-.35*(1.-smoothstep(.001,.004,abs(p.z)))*step(p.y,.88);c*=.94+.08*sin(p.y*70.+p.x*30.)*(smoothstep(.12,.0,abs(p.y-.5))+smoothstep(.2,.08,p.y));}
      if(P==4.&&p.y<.02&&s<.75)c=vec3(.55,.53,.5);
      if(P==6.){float e=abs(abs(an)-.42);c*=1.-.3*(1.-smoothstep(.01,.03,e));c*=.92+.1*sin(p.y*30.+an*3.)*(1.-smoothstep(.95,1.2,p.y));c*=1.-.4*(1.-smoothstep(.002,.005,abs(p.y-1.05)))*step(.07,abs(p.x))*step(0.,p.z);}
      if(P==12.){c=mix(c,vec3(.5,.55,.58),step(abs(p.y-1.2),.018));}
      if(P==0.){rg=.55;c*=1.+.12*smoothstep(.03,.0,length(p-vec3(sign(p.x)*.045,1.632,.075)));c=mix(c,c*vec3(1.08,.9,.88),.5*smoothstep(1.66,1.6,p.y)*step(1.5,p.y));c*=mix(.72,1.,smoothstep(1.5,1.57,p.y)+step(p.y,1.45));}
      if(P==1.){rg=.5;c*=.75+.5*hh(floor(vec2(an*46.,1.)));}if(P==8.){rg=.33;mt=.85;c*=3.;}if(P==14.){rg=.3;}if(P==5.||P==11.)rg=.45;
      if(P==2.||P==3.||P==6.)c*=1.+(hh(floor(p.xy*420.)+floor(p.z*420.))-.5)*.16*nr;diffuseColor.rgb=c;}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=rg;').replace('#include <metalnessmap_fragment>','float metalnessFactor=mt;').replace('#include <emissivemap_fragment>','{float P=floor(vP.w);float f=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);if(P==2.||P==3.||P==6.)diffuseColor.rgb*=1.+f*.9;else if(P==0.)diffuseColor.rgb+=vec3(.16,.035,.015)*f;}')};
  const dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});dm.onBeforeCompile=sh=>inject(sh,time);
  const lod=[1.45,.6].map((d,i)=>{const n=i?cap:Math.min(cap,34),g=new T.InstancedBufferGeometry().copy(human(d)),a={};for(const[k,s]of A){a[k]=new T.InstancedBufferAttribute(new Float32Array(n*s),s);a[k].setUsage(T.DynamicDrawUsage);g.setAttribute(k,a[k])}
    const mesh=new T.InstancedMesh(g,m,n);mesh.customDepthMaterial=dm;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;scene.add(mesh);return{mesh,a,n,i:0}});
  const sc=cv(64),sx=sc.getContext('2d'),gr=sx.createRadialGradient(32,32,2,32,32,32);gr.addColorStop(0,'rgba(0,0,0,.6)');gr.addColorStop(1,'rgba(0,0,0,0)');sx.fillStyle=gr;sx.fillRect(0,0,64,64);const pg=new T.PlaneGeometry(1,1);pg.rotateX(-Math.PI/2);const blob=new T.InstancedMesh(pg,new T.MeshBasicMaterial({map:tex(sc),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-30}),cap);blob.frustumCulled=false;blob.renderOrder=-5;scene.add(blob);
  const X=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),S=new T.Vector3(),c=new T.Color(),I=new T.Quaternion();
  return{lod,draw(list,cam){for(const l of lod)l.i=0;let b=0;for(const p of list){if(p.hide)continue;const d=cam?Math.hypot(p.x-cam.x,p.z-cam.z):0;let l=lod[d<lodD?0:1];if(l.i>=l.n)l=lod[1];if(l.i>=l.n)continue;const i=l.i++,a=l.a;E.set(p.tumble||0,p.yaw,p.lean||0,'YXZ');Q.setFromEuler(E);const s=p.scale||1,w=s*(p.girth||1);l.mesh.setMatrixAt(i,X.compose(V.set(p.x,p.y+(p.tumble?.16:0),p.z),Q,S.set(w,s,w)));
      a.pa.setXYZW(i,p.phase||0,p.amp||0,p.mode||0,(p.opt||0)+(p.held||0));a.pb.setXYZW(i,p.pitch||0,p.female?1:0,p.rec||0,p.seed??.2);if(!p.cc)p.cc=[p.shirt,p.pants,p.skin,p.coat||'#33363c'].map(h=>{c.set(h);return[c.r,c.g,c.b]});a.c1.setXYZ(i,...p.cc[0]);a.c2.setXYZ(i,...p.cc[1]);a.c3.setXYZ(i,...p.cc[2]);a.c4.setXYZ(i,...p.cc[3]);
      if(b<cap&&d<60)blob.setMatrixAt(b++,X.compose(V.set(p.x,p.y+.05,p.z),I,S.set(p.tumble?1.5:.95,1,p.tumble?1.5:.95)))}
    for(const l of lod){l.mesh.count=l.i;l.mesh.visible=l.i>0;if(!l.i)continue;l.mesh.instanceMatrix.needsUpdate=true;for(const k in l.a)l.a[k].needsUpdate=true}blob.count=b;blob.instanceMatrix.needsUpdate=true}}}
let uid=0;const R=Math.random;
export function person(o={}){const f=o.female??R()<.5,old=R()<.12;let b=0;if(f){const h=R();b|=h<.62?O.long:h<.82?O.bun:0;if(R()<.36)b|=O.skirt;if(R()<.4)b|=O.bag}else{if(R()<.34)b|=O.beard;if(R()<.16)b|=O.cap}
  if(R()<.42)b|=O.jacket;else if(R()<.55)b|=O.tee;if(R()<.14)b|=O.pack;if(R()<(old?.5:.17))b|=O.glasses;
  return{id:uid++,x:0,y:0,z:0,yaw:0,phase:R()*6,amp:0,mode:0,female:f,old,hp:100,opt:b,seed:old?(.64+R()*.08):R()*.62,scale:(f?.93:.985)+R()*.075,girth:.92+R()*(old?.3:.2),
    shirt:pick(['#e9e2d6','#2b3036','#8c2f39','#3f5f7a','#c9a15a','#f3f0ea','#59624a','#b5677a','#1f2f45','#d98f5f','#7fa3b5','#d8c7ae']),pants:pick(f?['#22262d','#34435a','#4a4038','#16181b','#7a2f3c','#8a7c69','#2f4d46']:['#22262d','#34435a','#4a5f7d','#4a4038','#16181b','#6b6258','#8a7c69']),coat:pick(['#23262b','#5a4030','#3c4a3a','#1f2d45','#8a7a64','#6e2a30','#4d5560']),skin:pick(['#e6b899','#dcaa88','#c9926d','#efc7aa','#d39f7c']),...o,female:f}}
