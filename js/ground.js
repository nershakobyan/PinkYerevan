// Terrain, painted land cover, streets, pavements, crossings, lamps and bridges.
import {PH,ground as photo} from './photo.js';
import * as T from 'three';
import {W,terrain,clamp,lerp,edgeAt,addPost,rng,onRoad,buildingAt} from './core.js';
import {U,noise,snowFn,wxU} from './env.js';
import {SQ} from './square.js';
export const cv=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
export function tex(c,{srgb=true,rep=true,an=8}={}){const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=an;return t}
function grain(n,base,amp,fn){const c=cv(n),x=c.getContext('2d'),r=rng(9);x.fillStyle=base;x.fillRect(0,0,n,n);fn&&fn(x,r,n);const d=x.getImageData(0,0,n,n),a=d.data;for(let i=0;i<a.length;i+=4){const v=(r()-.5)*amp;a[i]+=v;a[i+1]+=v;a[i+2]+=v}x.putImageData(d,0,0);return c}
const speck=(x,r,n,k,s,cols)=>{for(let i=0;i<k;i++){x.fillStyle=cols[r()*cols.length|0];const px=r()*n,py=r()*n,z=s*(.4+r());for(const ox of[0,-n])for(const oy of[0,-n]){x.beginPath();x.arc(px+(px+z>n?ox:0),py+(py+z>n?oy:0),z,0,7);x.fill()}}};
export const TX={};
export function makeTextures(){
  TX.asph=tex(photo(PH.asph,'#6d6b6c',PH.lite?512:1024,()=>grain(512,'#6d6b6c',30,(x,r,n)=>{speck(x,r,n,900,2,['#7c7a7a','#605e60','#878483']);x.globalAlpha=.5;x.strokeStyle='#38373b';x.lineWidth=1.1;for(let i=0;i<5;i++){let a=60+r()*400,b=60+r()*300;x.beginPath();x.moveTo(a,b);for(let k=0;k<9;k++){a+=r()*22-11;b+=r()*16;x.lineTo(a,b)}x.stroke()}x.globalAlpha=1})));
  TX.sett=tex(grain(512,'#5b5653',18,(x,r,n)=>{const s=32;for(let j=0;j<16;j++)for(let i=0;i<16;i++){x.fillStyle=['#8d8580','#7f7773','#99908a','#86797a','#a0948c'][r()*5|0];const o=j%2*16;for(const w of[0,-n])x.fillRect(i*s+o+w+1.5,j*s+1.5,s-3,s-3)}}));
  TX.pave=tex(photo(PH.pave,'#ab9c92',PH.lite?512:1024,()=>grain(512,'#a79b93',14,(x,r,n)=>{const s=64;for(let j=0;j<8;j++)for(let i=0;i<8;i++){const v=['#b3a59b','#a5978e','#baa89c','#a89488','#b59d90'][r()*5|0];x.fillStyle=v;const o=j%2*32;for(const w of[0,-n])x.fillRect(i*s+o+w+1.5,j*s+1.5,s-3,s-3)}})));
  TX.grass=tex(grain(512,'#6c7d3f',22,(x,r,n)=>{x.globalAlpha=.8;x.lineWidth=1.2;for(let i=0;i<9000;i++){x.strokeStyle=['#7f9148','#54692f','#94995a','#647a38'][r()*4|0];const a=r()*n,b=r()*n;x.beginPath();x.moveTo(a,b);x.lineTo(a+r()*6-3,b-4-r()*5);x.stroke()}x.globalAlpha=1}));
  TX.dirt=tex(grain(512,'#9c8973',22,(x,r,n)=>{speck(x,r,n,700,2.2,['#b9ab99','#7d6e5d','#cabda9'])}));
}
// 3 texture channels of land cover, plus ambient occlusion next to walls
function splats(N,B0,D){
  const sx=N/B0.w,sz=N/B0.h;
  const mk=()=>{const c=cv(N),x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,N,N);x.setTransform(sx,0,0,sz,-B0.x*sx,-B0.z*sz);x.globalCompositeOperation='lighter';return[c,x]};
  const path=(x,rs)=>{x.beginPath();for(const r of rs){r.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath()}};
  const line=(x,p,w)=>{x.lineWidth=w;x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.stroke()};
  const [A,a]=mk(),[B,b]=mk();
  for(const l of D.land){const c=[['#f00',0],['#f00',1],['#0f0',2],['#0f0',0],['#00f',0]][l.t];a.fillStyle=c[0];path(a,l.rings);a.fill('evenodd');if(c[1]){b.fillStyle=c[1]===1?'#00f':'#0f0';path(b,l.rings);b.fill('evenodd')}}
  a.strokeStyle='#0f0';a.lineCap='round';for(const p of D.paths)if(p.t!==1)line(a,p.p,p.t===3?5:2.4);
  a.fillStyle='#0f0';for(const[x,z,r]of[[SQ.x,SQ.z,92],[92,-52,46]]){a.beginPath();a.arc(x,z,r,0,7);a.fill()}
  for(const e of D.edges)if(e.c===5){line(a,e.p,e.w+1)}
  if(D.town){a.lineJoin='round';a.lineWidth=7;for(const k of D.buildings)if(k.fl>3||k.st===6){path(a,k.rings);a.stroke()}}
  b.strokeStyle='rgba(60,0,0,1)';b.lineJoin='round';for(const w of[7,4.2,2])for(const k of D.buildings){path(b,k.rings);b.lineWidth=w;b.stroke()}
  b.globalCompositeOperation='source-over';
  return[tex(A,{srgb:false,rep:false}),tex(B,{srgb:false,rep:false})]}
export const lampGlow=`vec3 lampC=vec3(1.,.62,.3);`;
// nudge depth toward the eye so painted layers never fight with the terrain
const bias=(sh,d)=>sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>\n{vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.-${d}/max(length(mvPosition.xyz),1.)),1.);gl_Position.z=q.z/q.w*gl_Position.w;}`);
function groundMat(N,B,D){const[s1,s2]=splats(N,B,D),mat=new T.MeshStandardMaterial({roughness:.96,metalness:0,envMapIntensity:.5});
  mat.onBeforeCompile=sh=>{wxU(sh);Object.assign(sh.uniforms,{s1:{value:s1},s2:{value:s2},tp:{value:TX.pave},tg:{value:TX.grass},td:{value:TX.dirt},uTime:U.uTime,uNight:U.uNight,bb:{value:new T.Vector4(B.x,B.z,B.w,B.h)},yd:{value:D.town?1:0}});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp,wN;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=position;wN=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 wp,wN;uniform sampler2D s1,s2,tp,tg,td;uniform vec4 bb;uniform float uTime,uNight,yd;float wet,sno,pud;${noise}${snowFn}`).replace('#include <map_fragment>',`
      vec2 uvs=(wp.xz-bb.xy)/bb.zw;uvs.y=1.-uvs.y;vec4 A=texture2D(s1,uvs),B=texture2D(s2,uvs);float n=vn(wp.xz*1.7)*.5+vn(wp.xz*.13)*.5;
      vec3 di=mix(texture2D(td,wp.xz*.11).rgb,texture2D(tp,wp.xz*.13).rgb*.94,.35+.3*vn(wp.xz*.03));
      if(yd>.5){float q=vn(wp.xz*.09)*.6+vn(wp.xz*.8)*.4;di=mix(di*vec3(.86,.84,.82),texture2D(td,wp.xz*.31).rgb*vec3(.74,.70,.66),.75);di*=.8+.36*q;di=mix(di,di*vec3(.78,.78,.8),smoothstep(.55,.8,vn(wp.xz*.045+4.)));}
      vec3 gr=texture2D(tg,wp.xz*.19).rgb*(.62+.42*vn(wp.xz*.045)+.34*vn(wp.xz*.31));gr*=mix(vec3(1.),vec3(1.2,1.02,.72),smoothstep(.45,.75,vn(wp.xz*.017+9.)));gr=mix(gr,gr*vec3(.8,.85,.7),B.b);if(yd>.5)gr*=vec3(.84,.8,.8);vec3 pv=texture2D(tp,wp.xz*.4).rgb;
      float vg=smoothstep(.46,.66,vn(wp.xz*.021)*.55+vn(wp.xz*.083)*.3+vn(wp.xz*.6)*.15+(1.-normalize(wN).y)*1.6+yd*.05)*(1.-B.r*(1.-yd*.7));vec3 c=mix(di,mix(gr,gr*vec3(1.35,1.12,.72),.35+.5*vn(wp.xz*.03)),vg*.85);c=mix(c,gr,smoothstep(.35,.6,A.r+(n-.5)*.35));c=mix(c,pv,smoothstep(.4,.55,A.g));c=mix(c,pv*.97,smoothstep(.03,.14,B.r)*(1.-yd)*(1.-smoothstep(.35,.6,A.r)));c=mix(c,mix(vec3(.24,.42,.3),vec3(.1,.2,.135),yd)*(.85+.3*vn(wp.xz*.6)),smoothstep(.4,.55,B.g)*.85);
      wet=smoothstep(.42,.52,A.b);c=mix(c,vec3(.045,.12,.13),wet);
      float slope=1.-normalize(vNormal).y;c*=.86+.28*vn(wp.xz*.011);c*=1.-.62*B.r*(1.-wet);sno=cover(wp.xz)*(1.-wet)*smoothstep(.55,.85,normalize(wN).y);pud=smoothstep(.58,.7,vn(wp.xz*.16)*.6+vn(wp.xz*.7)*.4)*uWet*smoothstep(.4,.55,A.g+B.r)*(1.-sno);c*=1.-.34*uWet*(1.-wet);c=mix(c,vec3(.8,.84,.9)*(.9+.12*vn(wp.xz*.8)),sno*.94);diffuseColor.rgb=c;`)
      .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*uNight*.5*(1.-smoothstep(70.,125.,length(wp.xz-vec2(${(SQ.x+20).toFixed(1)},${(SQ.z-12).toFixed(1)}))));`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(mix(.96,.5,uWet),.07,pud),.08,wet);roughnessFactor=mix(roughnessFactor,.9,sno);')
      .replace('#include <normal_fragment_maps>',`if(wet>.02){vec2 p=wp.xz*1.4;float e=.15,t=uTime*.8;float a=vn(p+t),b1=vn(p+vec2(e,0)+t),c1=vn(p+vec2(0,e)+t);normal=normalize(normal+(viewMatrix*vec4(a-b1,0.,a-c1,0.)).xyz*wet*.5);}`)};
  mat.userData.free=()=>{s1.dispose();s2.dispose();mat.dispose()};return mat}
// a square of ground on grid G, with a short skirt so no sky shows through where grids meet
function groundPatch(S,x0,z0,w,h,skip){const p=[],nn=[],ix=[],id=new Int32Array((w+1)*(h+1)).fill(-1);
  const v=(i,j)=>{const k=j*(w+1)+i;if(id[k]<0){const x=x0+i*S,z=z0+j*S,dx=terrain(x-S,z)-terrain(x+S,z),dz=terrain(x,z-S)-terrain(x,z+S),l=Math.hypot(dx,2*S,dz);id[k]=p.length/3;p.push(x,terrain(x,z),z);nn.push(dx/l,2*S/l,dz/l)}return id[k]};
  const on=(i,j)=>i>=0&&j>=0&&i<w&&j<h&&!(skip&&skip(x0+(i+.5)*S,z0+(j+.5)*S)),wall=(a,b)=>{const n=p.length/3;for(const q of[a,b]){p.push(p[q*3],p[q*3+1]-9,p[q*3+2]);nn.push(nn[q*3],nn[q*3+1],nn[q*3+2])}ix.push(a,n,b,b,n,n+1,a,b,n,b,n+1,n)};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){if(!on(i,j))continue;const a=v(i,j),b=v(i+1,j),c=v(i,j+1),d=v(i+1,j+1);ix.push(a,c,b,b,c,d)}
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){if(!on(i,j))continue;if(!on(i-1,j)&&(i>0||skip!==0))wall(v(i,j),v(i,j+1));if(!on(i+1,j)&&(i<w-1||skip!==0))wall(v(i+1,j),v(i+1,j+1));if(!on(i,j-1)&&(j>0||skip!==0))wall(v(i,j),v(i+1,j));if(!on(i,j+1)&&(j<h-1||skip!==0))wall(v(i,j+1),v(i+1,j+1))}
  if(!ix.length)return null;const ge=new T.BufferGeometry();ge.setAttribute('position',new T.Float32BufferAttribute(p,3));ge.setAttribute('normal',new T.Float32BufferAttribute(nn,3));ge.setIndex(ix);return ge}
const groundMesh=(ge,mat)=>{const m=new T.Mesh(ge,mat);m.receiveShadow=true;m.renderOrder=-10;m.matrixAutoUpdate=false;return m};
export function makeTerrain(scene,q){const C=W.C,B={x:C.x0,z:C.z0,w:C.x1-C.x0,h:C.z1-C.z0},g=new T.Group(),CH=26,mat=groundMat(q.splat,B,{land:W.land,paths:W.paths,edges:W.edges.filter(e=>e.tk==='c'),buildings:W.buildings});
  for(let cz=0;cz<C.nz-1;cz+=CH)for(let cx=0;cx<C.nx-1;cx+=CH){const w=Math.min(CH,C.nx-1-cx),h=Math.min(CH,C.nz-1-cz);g.add(groundMesh(groundPatch(C.step,C.x0+cx*C.step,C.z0+cz*C.step,w,h,cx&&cz&&cx+CH<C.nx-1&&cz+CH<C.nz-1?0:undefined),mat))}
  scene.add(g);return g}
export function tileGround(t,q){const S=W.step,C=W.C,n=W.tile/S,ge=groundPatch(S,t.x,t.z,n,n,(x,z)=>x>C.x0&&x<C.x1&&z>C.z0&&z<C.z1);if(!ge)return null;return groundMesh(ge,groundMat(q.lite?512:1024,{x:t.x,z:t.z,w:W.tile,h:W.tile},t))}

class Strip{ // growable ribbon buffer; r = across(m), along(m), half width, metres to nearest junction ; k = kind
  constructor(){this.p=[];this.n=[];this.r=[];this.k=[];this.i=[]}
  v(x,y,z,nx,ny,nz,u,s,hw,e,k,l=0){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.r.push(u,s,hw,e);this.k.push(k,l);return this.p.length/3-1}
  geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('rd',new T.Float32BufferAttribute(this.r,4));g.setAttribute('kd',new T.Float32BufferAttribute(this.k,2));g.setIndex(this.i);return g}}
const tn=(x,z)=>{const e=3,a=terrain(x-e,z)-terrain(x+e,z),b=terrain(x,z-e)-terrain(x,z+e),l=Math.hypot(a,2*e,b);return[a/l,2*e/l,b/l]};
function ribbon(s,e,hw,kind,lit,cols){if(e.o)kind+=.2;const pts=[];const st=e.f&1?6:5;for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],L=e.cum[i]-e.cum[i-1],n=Math.max(1,Math.ceil(L/st));for(let k=i>1?1:0;k<=n;k++)pts.push([lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n),e.cum[i-1]+L*k/n])}
  let prev=-1;const N=pts.length;for(let i=0;i<N;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(N-1,i+1)],p=pts[i];let dx=b[0]-a[0],dz=b[1]-a[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;let first=-1;
    const da=W.nodes[e.a].j?p[2]:99,db=W.nodes[e.b].j?e.len-p[2]:99,ed=Math.min(da,db);
    for(let c=0;c<cols;c++){const o=(c/(cols-1)*2-1)*hw,x=p[0]-dz*o,z=p[1]+dx*o;const y=e.f&1?e.y(p[2]):terrain(x,z),nn=e.f&1?[0,1,0]:tn(x,z);const v=s.v(x,y+.03,z,...nn,o,p[2],e.w/2,ed,kind,lit);if(c===0)first=v}
    if(prev>=0)for(let c=0;c<cols-1;c++){const q=prev+c,r=first+c;s.i.push(q,q+1,r,q+1,r+1,r)}prev=first}}
function disc(s,n,r,kind,lit){const y=n.dk?()=>n.h:terrain,c=s.v(n.x,y(n.x,n.z)+.03,n.z,...tn(n.x,n.z),0,0,r,0,kind,lit),K=14;for(let i=0;i<K;i++){const a=i/K*6.2832,x=n.x+Math.cos(a)*r,z=n.z+Math.sin(a)*r;s.v(x,y(x,z)+.03,z,...tn(x,z),r*.5,0,r,0,kind,lit)}for(let i=0;i<K;i++)s.i.push(c,c+1+(i+1)%K,c+1+i)}
const litOf=e=>e.c<=3&&!(e.f&2)?2:e.c===4?1:0;
function*roadGeo(E,N,P){
  const walk=new Strip,road=new Strip,lamp=litOf,vis=E.filter(e=>!(e.f&2));
  for(const e of vis)if(e.c<5)ribbon(walk,e,e.w/2+(e.f&1?1.6:e.c<4?3:1.8),0,lamp(e),5);
  for(const n of N)if(n.e.length&&!n.dk&&n.e.some(e=>e.c<5&&!(e.f&2)))disc(walk,n,n.w/2+1.8,0,1);
  yield;for(const c of[5,4,3,2,1,0]){yield;for(const e of vis)if(e.c===c)ribbon(road,e,e.w/2,c+1,lamp(e),c<4?5:3)}
  for(const n of N)if(n.e.length>1){let c=5,w=9;for(const e of n.e){if(e.f&2)continue;c=Math.min(c,e.c);w=Math.min(w,e.w)}w=0;for(const e of n.e)if(e.c<5&&!(e.f&2))w=Math.max(w,e.w);if(w)disc(road,n,w/2*(n.j?1.04:1),9,c<4?2:1)}
  // mapped zebra crossings
  for(const p of P)if(p.t===1){const a=p.p[0],b=p.p.at(-1),L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<4||L>40)continue;const f={p:[a,b],cum:[0,L],len:L,f:0,w:3.6,a:0,b:0};const wa=W.nodes[0].j;W.nodes[0].j=false;ribbon(road,f,1.8,8,1,3);W.nodes[0].j=wa}
  return[walk,road]}
let MW,MR,MK;
export function makeRoads(scene){
  for(const n of W.nodes){n.j=n.e.length>2;n.w=0;n.dk=n.e.length&&n.e.every(e=>e.f&1);for(const e of n.e)n.w=Math.max(n.w,e.w)}
  const mat=(isRoad)=>{const m=new T.MeshStandardMaterial({roughness:.9,metalness:0,depthWrite:false,envMapIntensity:.55});m.onBeforeCompile=sh=>{wxU(sh);sh.uniforms.uTime=U.uTime;Object.assign(sh.uniforms,{ta:{value:TX.asph},tp:{value:TX.pave},ts:{value:TX.sett},uNight:U.uNight});bias(sh,isRoad?'.5':'.3');
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 rd;attribute vec2 kd;varying vec4 R;varying vec2 KD;varying vec3 wp;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=position;R=rd;KD=kd;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec4 R;varying vec2 KD;varying vec3 wp;uniform sampler2D ta,tp,ts;uniform float uNight,uTime;float mk,sno,pud;${noise}${snowFn}
      float bar(float x,float c,float w){float f=fwidth(x)*.75+.002;return smoothstep(w+f,w-f,abs(x-c))*min(1.,w*2./max(f,.001));}`).replace('#include <map_fragment>',`mk=0.;vec3 c;float hw=R.z,u=R.x,au=abs(u);`+(isRoad?`
      float kind=floor(KD.x+.5),dn=dFdx(R.w)*dFdx(R.y)+dFdy(R.w)*dFdy(R.y);c=texture2D(ta,wp.xz*.25).rgb*vec3(.66,.63,.6);bool ow=fract(KD.x+.5)>.6||fract(KD.x+.5)<.0;float sq=1.-smoothstep(.96,1.,length(wp.xz-vec2(${SQ.x.toFixed(1)},${SQ.z.toFixed(1)}))/${SQ.r.toFixed(1)});
      if(kind<6.5){vec2 pc=floor(vec2(R.y/11.,u/3.3+20.));float ph=h21(pc+floor(hw*7.));vec2 pf=vec2(fract(R.y/11.),fract(u/3.3+20.));if(ph>.86){vec2 q=abs(pf-vec2(.5,.5))-vec2(.2+.24*fract(ph*37.),.34);float d=max(q.x*11.,q.y*3.3),fw=fwidth(d)+.02;c*=mix(1.,.8+.25*fract(ph*91.),smoothstep(fw,-fw,d));c*=1.-.4*smoothstep(.06+fw,.0,abs(d));}
        float mc=floor(R.y/41.),mh=h21(vec2(mc,hw*3.));if(mh>.35){vec2 m=vec2((fract(R.y/41.)-.5)*41.,u-(mh-.67)*2.4*hw);float d=length(m),fw=fwidth(d)+.01;if(d<.6){c*=1.-.35*smoothstep(.5+fw,.42,d);vec2 g=abs(fract(m*7.)-.5);c=mix(c,vec3(.19,.18,.175)*(.8+.5*step(.28,max(g.x,g.y))),smoothstep(.34+fw,.34-fw,d));}}}c*=.78+.34*vn(wp.xz*.07);float lane=abs(fract(u/3.3+.5)-.5);c*=1.-.12*smoothstep(.12,.3,abs(lane-.25))*step(kind,4.5);
      c=mix(c,c*.7,smoothstep(hw-.9,hw,au)*.6*step(kind,6.5));float far=smoothstep(8.,9.,R.w);float wear=.62+.38*vn(wp.xz*2.3);
      if(kind<4.5){bool side=ow?dn<0.:dn<0.?u>0.:u<0.;float dash=smoothstep(.02,.06,.36-fract(R.y/9.));float n=floor((hw-.4)/3.25);
        if(hw>5.6&&!ow){mk+=bar(au,.16,.06);for(float i=1.;i<4.;i++)if(i<n)mk+=bar(au,.2+i*3.25,.07)*dash;}else{for(float i=0.;i<4.;i++)mk+=bar(au,(mod(floor(hw*2./3.2),2.)<.5?0.:1.6)+i*3.2,.07)*dash*step((i+.5)*2.9,hw);}
        mk*=far;if(side){mk+=bar(R.w,8.,.2)*step(.3,au)*step(au,hw-.4);
          if(hw>5.6&&!ow){float ln=(au-.2)/3.25,lx=(fract(ln)-.5)*3.25,d=R.w-12.;if(ln<n&&d>0.&&d<4.2)mk+=d<1.4?bar(lx,0.,d*.3):bar(lx,0.,.09);}}}
      else if(kind<5.5){mk+=bar(u,0.,.055)*smoothstep(.02,.06,.3-fract(R.y/9.))*far;}
      else if(kind>7.5&&kind<8.5){mk=smoothstep(.0,.04,abs(fract(R.y/1.0)-.5)-.25);if(au>1.75)discard;}
      if(kind<7.5||kind>8.5){vec3 st=texture2D(ts,wp.xz*.42).rgb*vec3(1.,.95,.9)*(.8+.3*vn(wp.xz*.12));c=mix(c,st,sq);mk*=1.-sq;}c=mix(c,vec3(.84,.83,.79),clamp(mk,0.,1.)*wear*.88);`:`c=texture2D(tp,wp.xz*.4).rgb*vec3(1.02,.97,.94);float o=au-hw;c*=.86+.22*vn(wp.xz*.09);c=mix(c,vec3(.6,.58,.56),step(o,.28));c*=1.-.55*smoothstep(.07,.0,abs(o-.31))-.35*smoothstep(.1,0.,o);`)+`sno=cover(wp.xz)${isRoad?';float sl=vn(wp.xz*.5)*.6+vn(wp.xz*2.3)*.4,tk=smoothstep(.24,.06,abs(lane-.25)+(sl-.5)*.22);sno*=1.-step(kind,4.5)*smoothstep(hw-.5,hw-1.9,au)*mix(.5+.5*smoothstep(.35,.6,sl),1.,tk)*.93':'*.9'};pud=smoothstep(.57,.69,vn(wp.xz*.16)*.6+vn(wp.xz*.7)*.4${isRoad?'+smoothstep(hw-1.6,hw-.3,au)*.1':''})*uWet*(1.-sno);c*=1.-.42*uWet;c=mix(c,vec3(.3,.29,.28),uSnow*(1.-sno)*${isRoad?'.38*vn(wp.xz*1.3)':'0.'});c=mix(c,vec3(.78,.82,.88)*(.88+.14*vn(wp.xz*.9)),sno*.92);diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(mix(roughness,.36,uWet),.04,pud),.9,sno);')
      .replace('#include <normal_fragment_maps>',`if(pud*uRain>.02){vec2 p=wp.xz*5.;vec2 i=floor(p),f=fract(p)-.5;float id=h21(i),ph=fract(uTime*1.6+id),r=length(f-(vec2(h21(i+3.),h21(i+7.))-.5)*.4),w=sin((r-ph*.45)*42.)*smoothstep(.12,.0,abs(r-ph*.45))*(1.-ph);normal=normalize(normal+(viewMatrix*vec4(f.x,0.,f.y,0.)).xyz*w*1.1*pud*uRain);}`)
      .replace('#include <emissivemap_fragment>',`{float sp=28.;float s=(fract(R.y/sp+.5)-.5)*sp;float o=KD.y>1.5?R.z+1.1:R.z+.6;float d1=(R.x-o)*(R.x-o)+s*s,d2=(R.x+o)*(R.x+o)+(sp*.5-abs(s))*(sp*.5-abs(s));float g=KD.y>1.5?1./(1.+d1*.045)+1./(1.+d2*.045)+.12:KD.y>.5?.75/(1.+d1*.06):.0;if(R.w<9.&&KD.y>1.5)g=mix(.75,g,smoothstep(0.,9.,R.w));totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*g*uNight*1.15;totalEmissiveRadiance+=vec3(1.,.62,.3)*g*g*uNight*uWet*(1.-sno)*(.05+.3*pud)*(.7+.5*vn(wp.xz*vec2(3.,3.)+uTime*uRain));}`)};m.customProgramCacheKey=()=>isRoad?'road':'walk';return m};
  MW=mat(false);MR=mat(true);MK=mat(false);MK.depthWrite=true;MK.side=T.DoubleSide;
  const E=W.edges.filter(e=>e.tk==='c'),kb=[],r=roadSet(scene,E,W.nodes.filter(n=>n.tk==='c'),W.paths,W.edges.filter(e=>inCore(e,30)),W.nodes);for(const _ of r.make);kb.push(...r.kerbs);crossingSigns(scene,W.paths);bridges(scene);
  return{kb,big:r.all.filter(m=>!m.frustumCulled),add:(...a)=>{const r=roadSet(scene,...a);return r},drop(r){for(const m of r.kerbs)kb.splice(kb.indexOf(m),1);for(const m of[...r.all,...r.kerbs]){scene.remove(m);m.isInstancedMesh?m.dispose():m.geometry.dispose()}},update(c,r){for(const m of kb){const s=m.geometry.boundingSphere;m.visible=Math.hypot(s.center.x-c.x,s.center.z-c.z)<r+s.radius}}}}
const inCore=(e,g)=>{const C=W.C;return e.p.some(p=>p[0]>C.x0-g&&p[0]<C.x1+g&&p[1]>C.z0-g&&p[1]<C.z1+g)};
// the streets of one area: E its own streets, near = also the neighbours' that touch it
function roadSet(scene,E,N,P,near,nn,kb){const r={all:[],kerbs:[]};r.make=function*(){const[w,o]=yield*roadGeo(E,N,P);yield;[[w,MW,-9],[o,MR,-8]].forEach(([g,m,k])=>{if(!g.i.length)return;const a=new T.Mesh(g.geo(),m);a.renderOrder=k;a.receiveShadow=true;a.matrixAutoUpdate=false;a.geometry.computeBoundingSphere();a.frustumCulled=E.length<3000;scene.add(a);r.all.push(a)});yield;
    r.kerbs=yield*makeKerbs(scene,E.filter(e=>!(e.f&2)),near.filter(e=>!(e.f&2)),P,nn);if(kb)kb.push(...r.kerbs)}();return r}
// raised kerb stones. They stop at crossings and wherever another street runs through.
function*makeKerbs(scene,vis,near,P,nn){const mat=MK,lamp=litOf,G=new Map(),C=10,put=(x,z,w,id)=>{const k=Math.floor(x/C)*10007+Math.floor(z/C);let a=G.get(k);if(!a)G.set(k,a=[]);a.push(x,z,w,id)};
  const samp=(p,w,id)=>{for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.8));for(let k=0;k<=n;k++)put(lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n),w,id)}};
  for(const e of near)samp(e.p,e.w/2+.12,e.id);for(const p of P)if(p.t===1)samp(p.p,2.1,-1);for(const n of nn)if(n.j&&n.e.length)put(n.x,n.z,n.w/2+.3,-2);
  const free=(x,z,id)=>{const i=Math.floor(x/C),j=Math.floor(z/C);for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){const l=G.get(a*10007+b);if(l)for(let k=0;k<l.length;k+=4)if(l[k+3]!==id&&(l[k]-x)**2+(l[k+1]-z)**2<l[k+2]**2)return false}return true};
  yield;let nk=0;const ch=new Map(),o={};for(const e of vis){if(++nk%25===0)yield;if(e.c>4||e.f&1||e.len<6)continue;const hw=e.w/2,n=Math.max(2,Math.ceil(e.len/2)),k0=Math.floor(e.p[0][0]/260)+','+Math.floor(e.p[0][1]/260);let s=ch.get(k0);if(!s)ch.set(k0,s=new Strip);const lit=lamp(e);
    for(const sd of[-1,1]){let prev=-1,last=-9;for(let i=0;i<=n;i++){const t=i/n*e.len;edgeAt(e,t,o);const X=q=>o.x-o.dz*q*sd,Z=q=>o.z+o.dx*q*sd;if(!free(X(hw+.1),Z(hw+.1),e.id)){prev=-1;continue}
        const nxt=i<n&&(edgeAt(e,(i+1)/n*e.len,o),free(X(hw+.1),Z(hw+.1),e.id));edgeAt(e,t,o);if(prev>=0&&nxt&&t-last<5)continue;last=t;
        const sx=-o.dz*sd,sz=o.dx*sd,V=(q,h,nx,ny,nz)=>s.v(X(q),terrain(X(q),Z(q))+h,Z(q),nx,ny,nz,q*sd,t,hw,99,0,lit),a=V(hw-.01,-.02,-sx,.1,-sz);V(hw,.135,-sx,.1,-sz);V(hw+.01,.14,0,1,0);V(hw+.3,.14,0,1,0);V(hw+1.1,.02,sx*.12,.99,sz*.12);
        if(prev>=0)for(const c of[0,2,3])sd<0?s.i.push(prev+c,a+c,prev+c+1,prev+c+1,a+c,a+c+1):s.i.push(prev+c,prev+c+1,a+c,prev+c+1,a+c+1,a+c);prev=a}}}
  const r=[];for(const s of ch.values())if(s.i.length){const m=new T.Mesh(s.geo(),mat);m.geometry.computeBoundingSphere();m.receiveShadow=true;m.renderOrder=-7;m.matrixAutoUpdate=false;scene.add(m);r.push(m)}return r}
let SG;export function crossingSigns(scene,paths){if(!SG){const c=cv(128),x=c.getContext('2d');x.fillStyle='#1d5fa8';x.fillRect(0,0,128,128);x.fillStyle='#fff';x.beginPath();x.moveTo(64,14);x.lineTo(116,112);x.lineTo(12,112);x.fill();x.fillStyle='#16181c';x.beginPath();x.arc(66,46,7,0,7);x.fill();x.lineWidth=7;x.strokeStyle='#16181c';x.lineCap='round';x.beginPath();x.moveTo(65,56);x.lineTo(62,78);x.lineTo(74,100);x.moveTo(62,78);x.lineTo(48,100);x.moveTo(64,60);x.lineTo(80,74);x.moveTo(64,60);x.lineTo(50,72);x.stroke();
  SG=[new T.MeshStandardMaterial({color:'#8d9296',roughness:.5,metalness:.6}),new T.MeshStandardMaterial({map:tex(c),roughness:.45})]}
  const L=[];for(const p of paths)if(p.t===1){const a=p.p[0],b=p.p.at(-1),l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<6||l>40)continue;const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;L.push([a[0]-dx*.7-dz*2.5,a[1]-dz*.7+dx*2.5,dx,dz],[b[0]+dx*.7+dz*2.5,b[1]+dz*.7-dx*2.5,-dx,-dz])}
  for(let i=L.length;i--;)if(onRoad(L[i][0],L[i][1],.2)||buildingAt(L[i][0],L[i][1]))L.splice(i,1);
  if(!L.length)return[];
  const pg=new T.CylinderGeometry(.035,.035,2.9,6);pg.translate(0,1.45,0);const sg=new T.BoxGeometry(.62,.62,.03);sg.translate(0,2.6,.04);const P=new T.InstancedMesh(pg,SG[0],L.length),S=new T.InstancedMesh(sg,SG[1],L.length),M=new T.Matrix4();
  L.forEach(([x,z,dx,dz],i)=>{M.makeRotationY(Math.atan2(-dz,dx)).setPosition(x,terrain(x,z),z);P.setMatrixAt(i,M);S.setMatrixAt(i,M)});P.castShadow=true;P.computeBoundingSphere();S.computeBoundingSphere();scene.add(P,S);return[P,S]}
function bridges(scene){const p=[],ix=[],col=new T.MeshStandardMaterial({color:'#b9a89a',roughness:.9,side:T.DoubleSide});const q=(a,b,c,d)=>{const k=p.length/3;p.push(...a,...b,...c,...d);ix.push(k,k+1,k+2,k,k+2,k+3)};
  const box=(x,y,z,w,h,d,dx,dz)=>{const c=(a,b,e)=>[x+dx*a*d-dz*b*w,y+e*h,z+dz*a*d+dx*b*w],P=[[-1,-1],[1,-1],[1,1],[-1,1]];for(let i=0;i<4;i++){const s=P[i],t=P[(i+1)%4];q(c(...s,0),c(...t,0),c(...t,1),c(...s,1))}q(c(-1,-1,1),c(1,-1,1),c(1,1,1),c(-1,1,1))};
  for(const e of W.edges)if(e.f&1){const hw=e.w/2+1.7,N=Math.ceil(e.len/6),o={},o2={};for(let i=0;i<N;i++){const s=i/N*e.len,t=(i+1)/N*e.len;edgeAt(e,s,o);edgeAt(e,t,o2);const ya=e.y(s),yb=e.y(t);const L=(k,h,oo,y)=>[oo.x-oo.dz*k,y+h,oo.z+oo.dx*k];
      q(L(-hw,0,o,ya),L(-hw,0,o2,yb),L(hw,0,o2,yb),L(hw,0,o,ya));q(L(-hw,-1.6,o,ya),L(-hw,-1.6,o2,yb),L(hw,-1.6,o2,yb),L(hw,-1.6,o,ya));
      for(const k of[-hw,hw]){q(L(k,-1.6,o,ya),L(k,-1.6,o2,yb),L(k,.25,o2,yb),L(k,.25,o,ya));if(!e.rail[i*2+(k>0?1:0)])continue;q(L(k,.92,o,ya),L(k,.92,o2,yb),L(k,1.08,o2,yb),L(k,1.08,o,ya));box(o.x-o.dz*k,ya+.2,o.z+o.dx*k,.09,.8,.09,o.dx,o.dz)}
      const mx=(o.x+o2.x)/2,mz=(o.z+o2.z)/2,g=terrain(mx,mz);if(i%4===2&&ya-g>4&&!onRoad(mx,mz,1,3))box(mx,g-2,mz,hw*.72,ya-g+.6,.8,o.dx,o.dz)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,col);m.renderOrder=-10;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}

// Street lamps: knockable instanced posts with additive halos at night
export function makeLamps(scene,cap,range){
  const parts=[];const cyl=(r1,r2,h,y,x=0,rz=0,z=0)=>{const g=new T.CylinderGeometry(r1,r2,h,7,1);g.rotateZ(rz);g.translate(x,y,z);parts.push(g)};
  cyl(.055,.1,7,3.5);cyl(.17,.2,.7,.35);cyl(.05,.05,1.7,7.05,0,0);const arm=new T.TorusGeometry(.8,.045,5,10,Math.PI/2);arm.rotateZ(Math.PI/2);arm.rotateY(-Math.PI/2);arm.translate(0,7.1,.8);parts.push(arm);
  const merged=mergeG(parts),head=new T.SphereGeometry(.24,10,6);head.scale(1,.5,1.7);head.translate(0,7.86,1.05);
  const pole=new T.InstancedMesh(merged,new T.MeshStandardMaterial({color:'#26282b',roughness:.55,metalness:.6}),cap),hm=new T.MeshStandardMaterial({color:'#ddd',emissive:'#ffb060',emissiveIntensity:0}),hd=new T.InstancedMesh(head,hm,cap);
  const M=new T.Matrix4(),Q=new T.Quaternion(),V=new T.Vector3(),I=new T.Vector3(1,1,1),up=new T.Vector3(0,1,0);
  const HM=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{n:U.uNight,sc:{value:innerHeight}},vertexShader:`uniform float sc;varying float f;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(sc*2.6/-m.z,90.);f=clamp(exp(m.z*.0011),0.,1.);}`,fragmentShader:`uniform float n;varying float f;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),2.6);gl_FragColor=vec4(vec3(1.,.63,.3)*a*n*f*.85,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const G=new Map(),C=80,sets=new Set();let ox=1e9,oz=1e9; // only lamps near the player get real geometry
  // the lamps of one area. Returned set can be taken away again
  const add=(E,r=1e9)=>{const L=[],o={},hp=[],hg=new T.BufferGeometry(),set={list:L,E};
    for(const e of E)if(e.c<=3&&!(e.f&2)&&e.len>16){for(let s=0;s<=e.len;s+=14){if(s<7||s>e.len-7)continue;edgeAt(e,s,o);const sd=Math.round(s/14)%2?-1:1,k=sd*(e.w/2+1.1),x=o.x-o.dz*k,z=o.z+o.dx*k;if(onRoad(x,z,.5,e.f&1?2:3)||buildingAt(x,z))continue;L.push({x,z,y:e.f&1?e.y(s):terrain(x,z),a:Math.atan2(o.dz*sd,-o.dx*sd)})}}
    L.forEach((l,i)=>{Q.setFromAxisAngle(up,l.a);M.compose(V.set(l.x,l.y,l.z),Q,I);l.m=M.clone();V.set(0,7.75,1.05).applyMatrix4(M);hp.push(V.x,V.y,V.z);l.post=addPost(l.x,l.z,.16,l);l.i=i;l.hg=hg;l.kind='lamp';const k=Math.floor(l.x/C)*9999+Math.floor(l.z/C);let a=G.get(k);if(!a)G.set(k,a=[]);a.push(l)});
    hg.setAttribute('position',new T.Float32BufferAttribute(hp,3));if(hp.length)hg.computeBoundingSphere();set.halo=new T.Points(hg,HM);set.halo.frustumCulled=hp.length>0;scene.add(set.halo);sets.add(set);ox=1e9;return set};
  const drop=set=>{for(const l of set.list){const k=Math.floor(l.x/C)*9999+Math.floor(l.z/C),a=G.get(k),n=a?a.indexOf(l):-1;if(n>=0)a.splice(n,1)}scene.remove(set.halo);set.halo.geometry.dispose();sets.delete(set);ox=1e9};
  pole.frustumCulled=hd.frustumCulled=false;pole.castShadow=true;scene.add(pole,hd);const L0=add(W.edges.filter(e=>e.tk==='c'));
  const fill=c=>{ox=c.x;oz=c.z;const near=[];for(let i=Math.floor((ox-range)/C);i<=Math.floor((ox+range)/C);i++)for(let j=Math.floor((oz-range)/C);j<=Math.floor((oz+range)/C);j++)for(const l of G.get(i*9999+j)||[]){const d=Math.hypot(l.x-ox,l.z-oz);if(d<range)near.push([d,l])}if(near.length>cap){near.sort((a,b)=>a[0]-b[0]);near.length=cap}near.forEach(([,l],i)=>{pole.setMatrixAt(i,l.m);hd.setMatrixAt(i,l.m)});pole.count=hd.count=near.length;pole.instanceMatrix.needsUpdate=hd.instanceMatrix.needsUpdate=true};
  return{pole,hd,list:L0.list,add,drop,sets,update(c){hm.emissiveIntensity=U.uNight.value*5;if(Math.hypot(c.x-ox,c.z-oz)>15)fill(c)},set(l,m){l.m.copy(m);ox=1e9;l.hg.attributes.position.setY(l.i,-999);l.hg.attributes.position.needsUpdate=true}}}
export function mergeG(gs){let n=0,k=0;const col=gs.some(g=>g.attributes.color);gs=gs.map(g=>g.index?g:(()=>{const c=g.clone();c.setIndex([...Array(g.attributes.position.count).keys()]);return c})());for(const g of gs){n+=g.attributes.position.count;k+=g.index.count}
  const p=new Float32Array(n*3),nn=new Float32Array(n*3),uv=new Float32Array(n*2),c=col?new Float32Array(n*3).fill(1):0,ix=new Uint32Array(k);let a=0,b=0;for(const g of gs){p.set(g.attributes.position.array,a*3);nn.set(g.attributes.normal.array,a*3);if(g.attributes.uv)uv.set(g.attributes.uv.array,a*2);if(c&&g.attributes.color)c.set(g.attributes.color.array,a*3);for(let i=0;i<g.index.count;i++)ix[b+i]=g.index.array[i]+a;a+=g.attributes.position.count;b+=g.index.count}
  const o=new T.BufferGeometry();o.setAttribute('position',new T.BufferAttribute(p,3));o.setAttribute('normal',new T.BufferAttribute(nn,3));o.setAttribute('uv',new T.BufferAttribute(uv,2));if(c)o.setAttribute('color',new T.BufferAttribute(c,3));o.setIndex(new T.BufferAttribute(ix,1));return o}
export const tint=(g,h)=>{const c=new T.Color(h),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new T.BufferAttribute(a,3));return g};
