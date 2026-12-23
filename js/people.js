// The people: real human bodies (MakeHuman, CC0) with a skeleton, drawn many at a time. js/pose.js moves them, data/people holds them.
import * as T from 'three';
import {TAU,pick} from './core.js';
import {mergeG,cv,tex,tint} from './ground.js';
import {rig,state,pose,setMotion,NB,B,turn} from './pose.js';
// option numbers (bit = 2^(n-1))
export const O={long:1,cap:2,skirt:4,jacket:8,beard:16,pack:32,bag:64,glasses:128,bun:256,police:512,pistol:1024,smg:2048,shotgun:4096,rifle:8192,pom:16384,tee:32768,rocket:65536};
// who there is: men, women, older ones, and what their clothes let the game recolour (shirt, trousers)
export const CAST={m0:{k:[.92,.8],n:'Davit'},m1:{k:[.85,.8],n:'Tigran'},m2:{k:[.95,.8],n:'Hayk'},m3:{k:[.95,.8],n:'Ruben'},m4:{k:[.55,.55],n:'Armen'},m5:{old:1,k:[.6,.8],n:'Levon'},m6:{k:[.25,.55],n:'Sargis'},m7:{k:[.95,.8],n:'Erik'},cop:{x:1,k:[.97,.95]},
  f0:{f:1,k:[.95,.8],n:'Mariam'},f1:{f:1,k:[.95,.7],n:'Ani'},f2:{f:1,k:[.85,.8],n:'Sona'},f3:{f:1,k:[.95,.6],n:'Lusine'},f4:{f:1,old:1,k:[.8,.8],n:'Hasmik'}};
const TEE=['m2','m3','m7','m6'],COAT=['m0','m1','m4','m5'],h2=x=>{const s=Math.sin(x*127.1+3.7)*43758.5;return s-Math.floor(s)};
// which body a person gets; stays the same for that person
export const LOOKS=Object.keys(CAST).filter(k=>!CAST[k].x),SHIRTS=['#2c3a55','#e9e6df','#1c1e22','#7a2f36','#59624a','#6f93b3','#8b8f94','#c3a67c'],PANTS=['#2b2f36','#3f5674','#121316','#4a4038','#8a7c69','#2f4d46','#7d8288','#6d2f38'];
// a chosen look is one number: who, shirt and trousers. 0 is the look everyone starts with
export const packLook=(w,a,b)=>1+LOOKS.indexOf(w)+a*16+b*128,readLook=n=>{n=(n|0)&1023;const w=LOOKS[(n&15)-1];return w?[w,n>>4&7,n>>7&7]:['m0',0,0]};
export function wear(p,n){const[w,a,b]=readLook(n),c=CAST[w];return Object.assign(p,{who:w,look:n,female:!!c.f,old:!!c.old,shirt:SHIRTS[a],coat:SHIRTS[a],pants:PANTS[b],hair:c.old?'#8d8983':'#120c09',skin:c.f?'#dcb092':'#d3a27e',opt:0,stub:c.f?0:.55})}
function who(p){if(p.who&&CAST[p.who])return p.who;const r=h2((p.seed||0)*97+(p.id||0)*3.1),b=p.opt||0;if(b&O.police)return'cop';if(p.female)return p.old?'f4':b&O.skirt?(r<.75?'f2':'f1'):['f0','f1','f3','f0'][r*4|0];if(p.old)return'm5';const l=b&O.jacket?COAT:b&O.tee?TEE:['m1','m0','m7','m2','m3'];return l[r*l.length|0]}
const HAIRS=['#0d0a09','#17100c','#0a0807','#24160e','#1b120d','#3a2313'],GREY=['#8d8983','#b9b5ae','#6d6863'];
// ---- things people wear or hold, each with its own origin
const box=(w,h,d,x,y,z,c)=>tint(new T.BoxGeometry(w,h,d).translate(x,y,z),c),cyl=(r,h,x,y,z,c,r2=r,n=16)=>tint(new T.CylinderGeometry(r2,r,h,n).translate(x,y,z),c);
const ell=(a,b,c,x,y,z,col,n=18)=>tint(new T.SphereGeometry(1,n,12).scale(a,b,c).translate(x,y,z),col);
// held things: forward is -y, up is +z, the grip is at the origin
const gun=l=>{const g=[];for(const[k,...a]of l)if(k==='b'){const[w,L,h,f,u,c,x=0]=a;g.push(tint(new T.BoxGeometry(w,L,h).translate(x,-f,u),c))}else{const[r,L,f,u,c]=a;g.push(tint(new T.CylinderGeometry(r,r,L,12).translate(0,-f,u),c))}return mergeG(g)};
const M='#33373b',D='#141516',Wd='#5b3420';
const PROP={
  [O.pistol]:()=>gun([['b',.027,.19,.034,.075,.062,M],['b',.025,.17,.02,.065,.036,D],['b',.026,.046,.1,0,-.005,D],['c',.007,.02,.178,.064,D],['b',.004,.012,.012,.16,.083,M]]),
  [O.smg]:()=>gun([['b',.04,.3,.06,.08,.062,M],['b',.028,.045,.1,0,-.01,D],['b',.026,.036,.17,.13,-.04,D],['c',.011,.12,.28,.066,D],['b',.024,.17,.022,-.15,.07,M],['b',.026,.02,.085,-.235,.045,D]]),
  [O.shotgun]:()=>gun([['b',.036,.2,.06,.06,.055,M],['c',.013,.52,.4,.072,M],['c',.011,.44,.37,.046,M],['b',.042,.17,.042,.36,.044,Wd],['b',.032,.27,.062,-.16,.032,Wd],['b',.03,.05,.08,0,0,Wd]]),
  [O.rifle]:()=>gun([['b',.038,.32,.062,.09,.058,M],['c',.01,.36,.43,.066,M],['b',.04,.2,.042,.34,.06,Wd],['b',.026,.05,.16,.13,-.035,D],['b',.028,.045,.1,0,-.01,D],['b',.032,.23,.055,-.17,.042,Wd],['c',.016,.13,.1,.115,D]]),
  [O.rocket]:()=>gun([['c',.045,.95,.1,.12,'#26323f'],['c',.062,.14,-.42,.12,D],['c',.06,.2,.62,.12,'#a3201c'],['c',.03,.1,.76,.12,'#a3201c'],['b',.028,.045,.12,0,.02,D],['b',.028,.04,.1,.22,.03,Wd],['b',.012,.06,.09,.12,.2,D,.05]]),
  [O.pom]:()=>mergeG([ell(.045,.045,.045,0,-.035,.03,'#a3161c'),ell(.014,.012,.017,0,-.035,.082,'#a3161c',8)]),
  // a full-face helmet, origin between the eyes
  helm:()=>{const g=[],C=[0,.012,-.078],sph=(r,a,b,c,d,col)=>g.push(tint(new T.SphereGeometry(r,40,22,a,b,c,d).scale(.95,1.03,1.13).translate(...C),col));sph(.158,0,TAU,0,2.32,'#ffffff');
    g.push(tint(new T.TorusGeometry(.115,.012,8,36).rotateX(Math.PI/2).scale(.95,1,1.13).translate(0,-.1,-.078),'#0b0c0e'));
    // chin bar, vents and visor with its rim
    g.push(ell(.126,.062,.142,0,-.07,-.034,'#ffffff',32),box(.05,.012,.012,0,-.07,.104,'#0b0c0e'),box(.022,.01,.03,.062,-.066,.086,'#0b0c0e'),box(.022,.01,.03,-.062,-.066,.086,'#0b0c0e'));sph(.1605,.38,2.38,1.17,.62,'#0b0c0e');sph(.1625,.42,2.3,1.2,.55,'#10161c');
    for(const s of[-1,1])g.push(tint(new T.CylinderGeometry(.017,.017,.01,18).rotateZ(Math.PI/2).translate(s*.152,.012,-.05),'#0b0c0e'),box(.012,.006,.04,s*.045,.158,-.03,'#0b0c0e'));sph(.1592,Math.PI*.5-.13,.26,.12,.98,'#c4342c');sph(.1592,-Math.PI*.5-.13,.26,.0,1.9,'#c4342c');return mergeG(g)},
  phone:()=>mergeG([box(.072,.15,.009,0,0,0,'#101113'),box(.066,.138,.002,0,0,.0052,'#2c4a63')]),
  // on the head: origin between the eyes
  [O.cap]:()=>mergeG([tint(new T.SphereGeometry(1,24,12,0,TAU,0,Math.PI*.5).scale(.099,.1,.124).translate(0,.034,-.074),'#ffffff'),tint(new T.CylinderGeometry(.08,.084,.007,24,1,false,-1.35,2.7).scale(1,1,1.15).rotateX(.2).translate(0,.036,.016),'#e8e8e8'),ell(.008,.005,.008,0,.135,-.074,'#dddddd',8)]),
  [O.police]:()=>mergeG([tint(new T.CylinderGeometry(.097,.098,.046,28).scale(1,1,1.2).translate(0,.06,-.074),'#10151f'),tint(new T.CylinderGeometry(.099,.099,.012,28).scale(1,1,1.2).translate(0,.043,-.074),'#05070a'),tint(new T.SphereGeometry(1,28,10).scale(.118,.024,.136).rotateX(.1).translate(0,.09,-.068),'#141b29'),tint(new T.CylinderGeometry(.08,.084,.006,24,1,false,-1.25,2.5).scale(1,1,1.05).rotateX(.42).translate(0,.032,.014),'#050506'),ell(.012,.014,.005,0,.07,.044,'#c9ccd2',10)]),
  [O.glasses]:()=>{const g=[];for(const s of[-1,1]){g.push(tint(new T.TorusGeometry(.0205,.0017,6,22).scale(1.08,.86,1).translate(s*.0315,-.003,.0215),'#15120f'),tint(new T.BoxGeometry(.0025,.004,.105).translate(s*.0735,.003,-.032),'#15120f'),tint(new T.BoxGeometry(.021,.003,.003).rotateY(s*.35).translate(s*.0635,.003,.018),'#15120f'))}g.push(tint(new T.BoxGeometry(.019,.003,.003).translate(0,.003,.0225),'#15120f'));return mergeG(g)},
  // on the back: origin at the chest
  [O.pack]:()=>mergeG([ell(.145,.2,.075,0,-.05,-.175,'#ffffff'),ell(.105,.095,.045,0,-.13,-.235,'#dcdcdc'),box(.05,.02,.02,0,.155,-.15,'#bbbbbb')]),
  [O.bag]:()=>mergeG([box(.085,.2,.27,0,-.3,0,'#ffffff'),...[-1,1].map(s=>tint(new T.TorusGeometry(.075,.0055,6,18,Math.PI).rotateY(Math.PI/2).translate(s*.022,-.2,0),'#cfcfcf')),box(.088,.012,.272,0,-.205,0,'#d8d8d8')])};
const HEAD=new Set([O.cap,O.police,O.glasses,'helm']),HAND=new Set([O.pistol,O.smg,O.shotgun,O.rifle,O.rocket,O.pom]),KEYS=[O.pistol,O.smg,O.shotgun,O.rifle,O.rocket,O.pom,O.cap,O.police,O.glasses,O.pack,O.bag,'phone'],TINT=new Set([O.cap,O.pack,O.bag,'helm']);
// ---- the shader: bones from a texture, one row per person
const HEADV=`
attribute vec4 skI,skW;attribute vec2 kd;attribute vec4 iA;uniform highp sampler2D uB;
mat4 bone(float b){int x=int(b+.5)*3,y=int(iA.x+.5);vec4 a=texelFetch(uB,ivec2(x,y),0),c=texelFetch(uB,ivec2(x+1,y),0),d=texelFetch(uB,ivec2(x+2,y),0);return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
mat4 skin(){mat4 m=bone(skI.x)*skW.x;if(skW.y>.003)m+=bone(skI.y)*skW.y;if(skW.z>.003)m+=bone(skI.z)*skW.z;if(skW.w>.003)m+=bone(skI.w)*skW.w;return m;}
bool gone(){float o=floor((kd.x+.5)/16.);return o>.5&&abs(o-iA.y)>.5;}`;
const BONES0={uB:{value:null}};
function dress(m,u){m.onBeforeCompile=s=>{Object.assign(s.uniforms,BONES0,u);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 c1,c2,c3,c4;flat varying float vK;varying float vM;flat varying vec3 v1,v2,v3,v4;flat varying vec4 vA;varying vec3 vR;'+HEADV)
   .replace('#include <beginnormal_vertex>','mat4 sk=skin();vec3 objectNormal=mat3(sk)*normal;').replace('#include <begin_vertex>','vec3 transformed=(sk*vec4(position,1.)).xyz;if(gone())transformed=vec3(0.,-50.,0.);vK=mod(kd.x+.5,16.)-.5;vM=kd.y;v1=c1;v2=c2;v3=c3;v4=c4;vA=iA;vR=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
flat varying float vK;varying float vM;flat varying vec3 v1,v2,v3,v4;flat varying vec4 vA;varying vec3 vR;uniform vec3 uM[8];uniform vec2 uK;uniform float uE;vec3 hT=vec3(0.),hC=vec3(0.);float hD=1.;float sR=.8,sS=0.;
float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float lu(vec3 c){return dot(c,vec3(.3,.55,.15));}`)
   .replace('#include <map_fragment>',`vec4 tx=texture2D(map,vMapUv);vec3 c=tx.rgb;float K=floor(vK+.5);
if(K==1.){hD=clamp(lu(c)/max(lu(texture2D(map,vMapUv,4.).rgb),.003),0.,2.2);if(vM>.01)tx.a*=smoothstep(.72+vM*.5,1.08+vM*.62,hD);}
float dm0=0.,near=1.-smoothstep(5.,16.,vViewPosition.z);
if(K==1.||K==6.){float cut=K==1.?.42:.24,w=max(fwidth(tx.a),.001);diffuseColor.a=clamp((tx.a-cut)/w+.5,0.,1.);if(diffuseColor.a<.02||K==1.&&vA.z<0.&&vR.y>uE-(vA.z<-1.5?.17:0.))discard;
  if(K==1.){float l=lu(c)/max(lu(uM[1]),.004);float lt=smoothstep(.03,.25,lu(v4));l=mix(l,1.,lt*.75);float hd=mix(hD,1.,lt*.45);c=(v4*mix(2.1,.8,lt)+vec3(.0035,.0026,.002))*mix(vec3(1.),vec3(1.18,1.,.84),clamp(l-1.,0.,1.))*pow(clamp(l,.2,2.6),.55)*mix(.3,1.45,smoothstep(.45,1.55,hd));sR=.7;sS=2.;hC=c;}else{c=mix(v4*.45,vec3(.006),.45);sR=.7;}}
else if(K==0.){c*=mix(vec3(1.),v3/uM[0],.8);float st=vM*vA.w;if(st>.01){vec2 q=vMapUv*vec2(2048.,1024.);float n=hh(floor(q*.9)),n2=hh(floor(q*vec2(.55,1.2))+7.);float d=smoothstep(.12,1.,st)*(.5+.3*n*n2+.1*n);c=mix(c,v4*.6+c*.06,clamp(d*mix(.85,1.,near),0.,.93));}sR=.5;sS=1.;}
else if(K==2.||K==7.){float l=lu(c)/max(lu(uM[2]),.004);c=mix(c,v1*min(l,2.6),uK.x);sR=.86;}
else if(K==3.){float l=lu(c)/max(lu(uM[3]),.004);c=mix(c,v2*min(l,2.6),uK.y);sR=.88;}
else if(K==4.){sR=.46;}else if(K==5.){sR=.07;c*=.92;}
diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=sR;')
   .replace('#include <normal_fragment_maps>','if(K==1.){vec2 h=texture2D(normalMap,vNormalMapUv).xy*2.-1.;float a=.5*atan(h.y,h.x);hT=normalize(tbn*vec3(cos(a),sin(a),0.));}else if(K==5.||K==6.){}else{\n#include <normal_fragment_maps>\n}')
   .replace('#include <lights_physical_pars_fragment>',T.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;','vec3 irradiance=directLight.color*(sS>.5?(sS>1.5?vec3(max(0.,(dot(geometryNormal,directLight.direction)+.3)/1.3)):max(vec3(0.),(dot(geometryNormal,directLight.direction)+vec3(.34,.12,.07))/(1.+vec3(.34,.12,.07)))):vec3(dotNL));').replace('reflectedLight.directSpecular += irradiance * BRDF_GGX','if(sS>1.5){vec3 H=normalize(directLight.direction+geometryViewDir);float j=(hD-1.)*.22,a=dot(normalize(hT+geometryNormal*(j-.1)),H),b=dot(normalize(hT+geometryNormal*(j+.16)),H);reflectedLight.directSpecular+=irradiance*(pow(max(1.-a*a,0.),46.)*.02*hD+pow(max(1.-b*b,0.),9.)*hC*.75);}else reflectedLight.directSpecular += dotNL * directLight.color * BRDF_GGX'))
   .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nif(sS>1.5){material.specularColor=vec3(.01);material.specularF90=.12;}')
   .replace('#include <emissivemap_fragment>','{float f=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);if(K==2.||K==3.||K==7.)diffuseColor.rgb*=1.+f*.55;else if(sS>.5&&sS<1.5)diffuseColor.rgb+=vec3(.05,.014,.008)*min(f,.5);}')};m.customProgramCacheKey=()=>'people'}
const fetchBin=async u=>{const r=await fetch(u);if(!r.ok)throw r.status;return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()};
// thin layers over the hair, a few millimetres apart; the shader keeps only the raised strands of each, which gives soft hair and a soft outline
function fuzz(P,U,Q,Kd,SI,SW,I,mm){const ix=[],id=new Map(),n=P.length/3;for(let i=0;i<I.length;i+=3)if((Kd[I[i]*2]&15)===1)for(let j=0;j<3;j++){const v=I[i+j];if(!id.has(v))id.set(v,id.size);ix.push(id.get(v))}
  const vs=[...id.keys()],m=vs.length,N=n+m*mm.length;if(!m||N>65535)return[P,U,Q,Kd,SI,SW,I];const grow=(A,s)=>{const o=new A.constructor(N*s);o.set(A);mm.forEach((_,l)=>vs.forEach((v,i)=>{for(let a=0;a<s;a++)o[(n+l*m+i)*s+a]=A[v*s+a]}));return o},R=[grow(P,3),grow(U,2),grow(Q,4),grow(Kd,2),grow(SI,4),grow(SW,4)],J=new Uint16Array(I.length+ix.length*mm.length);J.set(I);
  mm.forEach((h,l)=>{vs.forEach((v,i)=>{const o=n+l*m+i;for(let a=0;a<3;a++)R[0][o*3+a]+=Q[v*4+a]/127*h/1000;R[3][o*2+1]=(l+1)/mm.length});ix.forEach((v,i)=>J[I.length+l*ix.length+i]=n+l*m+v)});return[...R,J]}
export function makePeople(scene,time,cap,q={}){
  const lite=!!q.lite,N=cap+4,rows=new Float32Array(N*NB*12),bt=new T.DataTexture(rows,NB*3,N,T.RGBAFormat,T.FloatType);bt.needsUpdate=true;BONES0.uB.value=bt;
  const dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});dm.onBeforeCompile=s=>{Object.assign(s.uniforms,BONES0);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>'+HEADV).replace('#include <begin_vertex>','vec3 transformed=(skin()*vec4(position,1.)).xyz;if(gone()||(mod(kd.x+.5,16.)-.5<1.5&&kd.x>.5&&kd.y>.01))transformed=vec3(0.,-50.,0.);')};
  const L=new T.TextureLoader(),map=(u,c)=>new Promise((ok,no)=>L.load(u,t=>{t.flipY=false;t.anisotropy=lite?2:8;if(c)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;ok(t)},0,no)),ready=new Map(),LOD=[lite?3:9,lite?14:30,cap],ATT=[['iA',4],['c1',3],['c2',3],['c3',3],['c4',3]];
  async function load(n){const u='data/people/'+n,[ab,t,nm]=await Promise.all([fetchBin(u+'.bin.gz'),map(u+(lite?'_s':'')+'.webp',1),map(u+(lite?'_ns':'_n')+'.webp')]),hl=new DataView(ab).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,4,hl)));let o=4+hl;const uM=h.mean.map(v=>new T.Vector3(...v.map(x=>Math.max(x,.004))));
    const mat=new T.MeshStandardMaterial({map:t,normalMap:nm,normalScale:new T.Vector2(1.1,-1.1),side:T.DoubleSide,alphaToCoverage:true,envMapIntensity:.9});dress(mat,{uM:{value:uM},uK:{value:new T.Vector2(...CAST[n].k)},uE:{value:h.joints[B.eyeL][1]+.058}});
    const lods=h.lods.map(([nv,ni,len],l)=>{let by=ab.slice(o,o+len),D=new DataView(by);o+=len;let k=0;let P=new Float32Array(nv*3);for(let a=0;a<3;a++)for(let i=0;i<nv;i++,k+=2)P[i*3+a]=h.lo[a]+D.getUint16(k,true)/65535*(h.hi[a]-h.lo[a]);let U=new Uint16Array(nv*2);for(let a=0;a<2;a++)for(let i=0;i<nv;i++,k+=2)U[i*2+a]=D.getUint16(k,true);let Q=new Int8Array(nv*4);for(let a=0;a<3;a++)for(let i=0;i<nv;i++)Q[i*4+a]=D.getInt8(k++);let Kd=new Float32Array(nv*2);for(let i=0;i<nv;i++)Kd[i*2]=D.getUint8(k++);let SI=new Uint8Array(nv*4),SW=new Uint8Array(nv*4);for(let a=0;a<4;a++)for(let i=0;i<nv;i++)SI[i*4+a]=D.getUint8(k++);for(let a=0;a<4;a++)for(let i=0;i<nv;i++)SW[i*4+a]=D.getUint8(k++);for(let i=0;i<nv;i++)Kd[i*2+1]=D.getUint8(k++)/255;if(k%2)k++;let I=new Uint16Array(by,k,ni);if(l===0)[P,U,Q,Kd,SI,SW,I]=fuzz(P,U,Q,Kd,SI,SW,I,lite?[2.5,5.5]:[2,4.2,7,10]);
      const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(Q,4,true));g.setAttribute('uv',new T.BufferAttribute(U,2,true));g.setAttribute('kd',new T.BufferAttribute(Kd,2));g.setAttribute('skI',new T.BufferAttribute(SI,4));g.setAttribute('skW',new T.BufferAttribute(SW,4,true));g.setIndex(new T.BufferAttribute(I,1));
      const c=LOD[l],a={};for(const[k,s]of ATT){a[k]=new T.InstancedBufferAttribute(new Float32Array(c*s),s);a[k].setUsage(T.DynamicDrawUsage);g.setAttribute(k,a[k])}const mesh=new T.InstancedMesh(g,mat,c);mesh.customDepthMaterial=dm;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;scene.add(mesh);return{mesh,a,n:c,i:0}});
    const r=rig(h.joints);r.eye=[0,(h.joints[B.eyeL][1]),h.joints[B.eyeL][2]];ready.set(n,{n,h,r,lods})}
  const names=Object.keys(CAST),first=fetch('data/people/move.json').then(r=>r.json()).then(setMotion).then(()=>Promise.all([load('m0'),load('f0')])),all=first.then(async()=>{const l=names.filter(n=>!ready.has(n));await Promise.all([0,1,2].map(async()=>{while(l.length)await load(l.shift()).catch(e=>console.warn('person',e))}))});
  // hats, bags and weapons
  const hm=new T.MeshStandardMaterial({vertexColors:true,roughness:.16,envMapIntensity:1.1}),pm=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.15}),props=new Map();const prop=k=>{let o=props.get(k);if(!o){const m=new T.InstancedMesh(PROP[k](),k==='helm'?hm:pm,48);m.castShadow=true;m.frustumCulled=false;m.setColorAt(0,new T.Color(1,1,1));m.count=0;scene.add(m);props.set(k,o={m,i:0})}return o};
  const sc=cv(64),sx=sc.getContext('2d'),gr=sx.createRadialGradient(32,32,2,32,32,32);gr.addColorStop(0,'rgba(0,0,0,.6)');gr.addColorStop(1,'rgba(0,0,0,0)');sx.fillStyle=gr;sx.fillRect(0,0,64,64);const pg=new T.PlaneGeometry(1,1);pg.rotateX(-Math.PI/2);const blob=new T.InstancedMesh(pg,new T.MeshBasicMaterial({map:tex(sc),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-30}),cap);blob.frustumCulled=false;blob.renderOrder=-5;scene.add(blob);
  const X=new T.Matrix4(),Y=new T.Matrix4(),Z=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),S=new T.Vector3(),c=new T.Color(),I=new T.Quaternion(),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),lin=h=>{c.set(h);return[c.r,c.g,c.b]};
  const boneM=(row,b,o)=>{const i=(row*NB+b)*12,e=rows;return o.set(e[i],e[i+1],e[i+2],e[i+3],e[i+4],e[i+5],e[i+6],e[i+7],e[i+8],e[i+9],e[i+10],e[i+11],0,0,0,1)};
  const hold=(k,row,body,p,tc)=>{const o=prop(k);if(o.i>=48)return;const r=body.r;
    if(HEAD.has(k)){boneM(row,B.head,Y);const w=body.h.female?.965:1.03;Z.makeScale(w,w,w).setPosition(0,r.eye[1]+(k===O.glasses?0:.012),r.eye[2]+(k===O.glasses?.0:.002));Y.multiply(Z)}
    else if(k===O.pack){boneM(row,B.chest,Y);const j=r.J[B.chest];Z.makeTranslation(0,j[1]-.02,j[2]+.01);Y.multiply(Z)}
    else{const s=k==='phone'?'L':'R',d=r.side[s],b=B['hand'+s],j=r.J[b];boneM(row,b,Y);
      // the grip lies across the palm
      const g=k==='phone'?.075:.062;v1.set(...d.fd);v2.set(...d.th);v3.set(...d.pn);const px=j[0]+d.fd[0]*g+d.pn[0]*.028,py=j[1]+d.fd[1]*g+d.pn[1]*.028,pz=j[2]+d.fd[2]*g+d.pn[2]*.028;
      if(k===O.bag){V.set(px,py,pz).applyMatrix4(Y);Y.makeTranslation(V.x,V.y+.13,V.z)}else if(k==='phone'){Z.makeBasis(v2,v1,v3.crossVectors(v2,v1)).setPosition(px,py,pz);Y.multiply(Z)}
      else{v1.negate();v3.crossVectors(v1,v2);Z.makeBasis(v3,v1,v2).setPosition(px,py,pz);Y.multiply(Z)}}
    o.m.setMatrixAt(o.i,Y.premultiply(X));c.setRGB(...(TINT.has(k)?tc:[1,1,1]));o.m.setColorAt(o.i++,c)};
  const drawn=[];
  return{lod:null,first,all,ready,props,
    draw(list,cam,sit=[],mine,me){if(!ready.has('m0'))return;const t=time.value;for(const b of ready.values())for(const l of b.lods)l.i=0;for(const o of props.values())o.i=0;drawn.length=0;
      for(const p of list){if(p.hide)continue;drawn.push([cam?Math.hypot(p.x-cam.x,p.y+1-cam.y,p.z-cam.z):0,p])}for(const{c,m,ride}of sit){const o=c===mine?me:c.net?c.net.ped:null;if(o&&o.hide===2)continue;const p=c.dp??=person({mode:14,seed:Math.random()*.6});if(o)for(const k of['who','female','old','shirt','coat','pants','hair','skin','opt','stub','seed','id'])p[k]=o[k];else p.opt&=O.glasses|O.beard|O.jacket|O.tee|O.long;p.mode=ride?15:14;p.mat=m;p.steer=c.steer||0;const e=m.elements;p.x=e[12];p.y=e[13];p.z=e[14];drawn.push([cam?Math.hypot(p.x-cam.x,p.y+.6-cam.y,p.z-cam.z):0,p])}drawn.sort((a,b)=>a[0]-b[0]);let row=0,sh=0;
      for(const[d,p]of drawn){if(row>=N)break;const w=who(p),body=ready.get(w)||ready.get(p.female?'f0':'m0'),near=d<(lite?4.5:8.5)?0:d<(q.pLod||24)?1:2;let l=body.lods[near];if(l.i>=l.n)l=body.lods[Math.min(2,near+1)];if(l.i>=l.n)l=body.lods[2];if(l.i>=l.n)continue;
        const an=p.an??=state(),i=l.i++,a=l.a;pose(body.r,p,an,t,rows,row*NB*12);
        E.set(p.tumble||0,p.yaw,p.lean||0,'YXZ');Q.setFromEuler(E);const s=p.scale||1,g=s*(1+((p.girth||1)-1)*.45);X.compose(V.set(p.x,p.y+(p.tumble?.16*Math.min(1,-p.tumble):0),p.z),Q,S.set(g,s,g));if(p.mat)X.copy(p.mat);l.mesh.setMatrixAt(i,X);
        const key=(p.shirt||'')+p.pants+p.skin+p.coat+p.opt+w;if(p.ck!==key){p.ck=key;const r=h2((p.seed||0)*31+(p.id||0));p.cc=[lin(w==='m4'||w==='m5'?p.coat||'#33363c':p.shirt),lin(p.pants),lin(p.skin),lin(p.hair||(p.old?GREY[r*3|0]:HAIRS[r*6|0])),.5+.45*Math.cos(6.283*(r*3.7)),h2(r*7)]}
        const C=p.cc,op=(p.opt||0)|(p.held||0),bd=p.female?0:op&O.beard?.95:p.old?.35:.16+C[5]*.34;a.iA.setXYZW(i,row,1+(C[5]*(body.h.hair||1)|0),p.mode===15?-2:op&(O.cap|O.police)?-1:1,p.stub??bd);a.c1.setXYZ(i,...C[0]);a.c2.setXYZ(i,...C[1]);a.c3.setXYZ(i,...C[2]);a.c4.setXYZ(i,...C[3]);
        if(d<70){const tc=[.08+.5*C[5],.06+.35*C[4],.07+.3*(1-C[5])];for(const k of KEYS)if(typeof k==='number'&&op&k&&!(p.mode===15&&HEAD.has(k))&&!(k===O.police&&(p.tumble<-.6||p.rag))&&!(k===O.bag&&(p.mode||p.held)))hold(k,row,body,p,tc);if(p.mode===3)hold('phone',row,body,p,tc);if(p.mode===15)hold('helm',row,body,p,p.id===me?.id?[.9,.9,.88]:[[.9,.9,.88],[.05,.055,.06],[.1,.2,.42],[.5,.08,.07],[.55,.56,.58]][C[5]*5|0])}
        if(sh<cap&&d<60&&!p.mat)blob.setMatrixAt(sh++,X.compose(V.set(p.x,p.y+.05,p.z),I,S.set(p.tumble||p.rag?1.5:.8,1,p.tumble||p.rag?1.5:.8)));row++}
      if(row){bt.needsUpdate=true}
      for(const b of ready.values())for(const l of b.lods){l.mesh.count=l.i;l.mesh.visible=l.i>0;if(!l.i)continue;l.mesh.instanceMatrix.needsUpdate=true;for(const k in l.a)l.a[k].needsUpdate=true}
      for(const o of props.values()){o.m.count=o.i;o.m.visible=o.i>0;if(o.i){o.m.instanceMatrix.needsUpdate=true;o.m.instanceColor.needsUpdate=true}}
      blob.count=sh;blob.instanceMatrix.needsUpdate=true}}}
let uid=0;const R=Math.random;
export function person(o={}){const f=o.female??R()<.5,old=R()<.12;let b=0;if(f){const h=R();b|=h<.62?O.long:h<.82?O.bun:0;if(R()<.36)b|=O.skirt;if(R()<.4)b|=O.bag}else{if(R()<.34)b|=O.beard;if(R()<.16)b|=O.cap}
  if(R()<.42)b|=O.jacket;else if(R()<.55)b|=O.tee;if(R()<.14)b|=O.pack;if(R()<(old?.5:.17))b|=O.glasses;
  return{id:uid++,x:0,y:0,z:0,yaw:0,phase:R()*6,amp:0,mode:0,female:f,old,hp:100,opt:b,seed:old?(.64+R()*.08):R()*.62,scale:(f?.93:.985)+R()*.075,girth:.92+R()*(old?.3:.2),
    shirt:pick(['#e9e2d6','#2b3036','#8c2f39','#3f5f7a','#c9a15a','#f3f0ea','#59624a','#b5677a','#1f2f45','#d98f5f','#7fa3b5','#d8c7ae']),pants:pick(f?['#22262d','#34435a','#4a4038','#16181b','#7a2f3c','#8a7c69','#2f4d46']:['#22262d','#34435a','#4a5f7d','#4a4038','#16181b','#6b6258','#8a7c69']),coat:pick(['#23262b','#5a4030','#3c4a3a','#1f2d45','#8a7a64','#6e2a30','#4d5560']),skin:pick(['#e6b899','#dcaa88','#c9926d','#efc7aa','#d39f7c']),...o,female:f}}
