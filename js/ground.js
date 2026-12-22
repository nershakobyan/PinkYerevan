// Terrain, painted land cover, streets, pavements, crossings, lamps and bridges.
import * as T from 'three';
import {W,terrain,clamp,lerp,edgeAt,addPost,rng} from './core.js';
import {U,noise} from './env.js';
export const cv=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
export function tex(c,{srgb=true,rep=true,an=8}={}){const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=an;return t}
function grain(n,base,amp,fn){const c=cv(n),x=c.getContext('2d'),r=rng(9);x.fillStyle=base;x.fillRect(0,0,n,n);fn&&fn(x,r,n);const d=x.getImageData(0,0,n,n),a=d.data;for(let i=0;i<a.length;i+=4){const v=(r()-.5)*amp;a[i]+=v;a[i+1]+=v;a[i+2]+=v}x.putImageData(d,0,0);return c}
const speck=(x,r,n,k,s,cols)=>{for(let i=0;i<k;i++){x.fillStyle=cols[r()*cols.length|0];const px=r()*n,py=r()*n,z=s*(.4+r());for(const ox of[0,-n])for(const oy of[0,-n]){x.beginPath();x.arc(px+(px+z>n?ox:0),py+(py+z>n?oy:0),z,0,7);x.fill()}}};
export const TX={};
export function makeTextures(){
  TX.asph=tex(grain(512,'#6d6b6c',30,(x,r,n)=>{speck(x,r,n,900,2,['#7c7a7a','#605e60','#878483']);x.globalAlpha=.5;x.strokeStyle='#38373b';x.lineWidth=1.1;for(let i=0;i<5;i++){let a=60+r()*400,b=60+r()*300;x.beginPath();x.moveTo(a,b);for(let k=0;k<9;k++){a+=r()*22-11;b+=r()*16;x.lineTo(a,b)}x.stroke()}x.globalAlpha=1}));
  TX.pave=tex(grain(512,'#a79b93',14,(x,r,n)=>{const s=64;for(let j=0;j<8;j++)for(let i=0;i<8;i++){const v=['#b3a59b','#a5978e','#baa89c','#a89488','#b59d90'][r()*5|0];x.fillStyle=v;const o=j%2*32;for(const w of[0,-n])x.fillRect(i*s+o+w+1.5,j*s+1.5,s-3,s-3)}}));
  TX.grass=tex(grain(512,'#6c7d3f',22,(x,r,n)=>{x.globalAlpha=.8;x.lineWidth=1.2;for(let i=0;i<9000;i++){x.strokeStyle=['#7f9148','#54692f','#94995a','#647a38'][r()*4|0];const a=r()*n,b=r()*n;x.beginPath();x.moveTo(a,b);x.lineTo(a+r()*6-3,b-4-r()*5);x.stroke()}x.globalAlpha=1}));
  TX.dirt=tex(grain(512,'#9c8973',22,(x,r,n)=>{speck(x,r,n,700,2.2,['#b9ab99','#7d6e5d','#cabda9'])}));
}
// 3 texture channels of land cover, plus ambient occlusion next to walls
function splats(N){
  const sx=N/(W.x1-W.x0),sz=N/(W.z1-W.z0);
  const mk=()=>{const c=cv(N),x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,N,N);x.setTransform(sx,0,0,sz,-W.x0*sx,-W.z0*sz);x.globalCompositeOperation='lighter';return[c,x]};
  const path=(x,rs)=>{x.beginPath();for(const r of rs){r.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath()}};
  const line=(x,p,w)=>{x.lineWidth=w;x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.stroke()};
  const [A,a]=mk(),[B,b]=mk();
  for(const l of W.land){const c=[['#f00',0],['#f00',1],['#0f0',2],['#0f0',0],['#00f',0]][l.t];a.fillStyle=c[0];path(a,l.rings);a.fill('evenodd');if(c[1]){b.fillStyle=c[1]===1?'#00f':'#0f0';path(b,l.rings);b.fill('evenodd')}}
  a.strokeStyle='#0f0';a.lineCap='round';for(const p of W.paths)if(p.t!==1)line(a,p.p,p.t===3?5:2.4);
  for(const e of W.edges)if(e.c===5){line(a,e.p,e.w+1)}
  b.strokeStyle='rgba(60,0,0,1)';b.lineJoin='round';for(const w of[7,4.2,2])for(const k of W.buildings){path(b,k.rings);b.lineWidth=w;b.stroke()}
  b.globalCompositeOperation='source-over';
  return[tex(A,{srgb:false,rep:false}),tex(B,{srgb:false,rep:false})]}
export const lampGlow=`vec3 lampC=vec3(1.,.62,.3);`;
// nudge depth toward the eye so painted layers never fight with the terrain
const bias=(sh,d)=>sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>\n{vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.-${d}/max(length(mvPosition.xyz),1.)),1.);gl_Position.z=q.z/q.w*gl_Position.w;}`);
export function makeTerrain(scene,q){
  const [s1,s2]=splats(q.splat),g=new T.Group(),CH=26;
  const mat=new T.MeshStandardMaterial({roughness:.96,metalness:0,envMapIntensity:.5});
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{s1:{value:s1},s2:{value:s2},tp:{value:TX.pave},tg:{value:TX.grass},td:{value:TX.dirt},uTime:U.uTime,bb:{value:new T.Vector4(W.x0,W.z0,W.x1-W.x0,W.z1-W.z0)}});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp,wN;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=position;wN=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 wp,wN;uniform sampler2D s1,s2,tp,tg,td;uniform vec4 bb;uniform float uTime;float wet;${noise}`).replace('#include <map_fragment>',`
      vec2 uvs=(wp.xz-bb.xy)/bb.zw;uvs.y=1.-uvs.y;vec4 A=texture2D(s1,uvs),B=texture2D(s2,uvs);float n=vn(wp.xz*1.7)*.5+vn(wp.xz*.13)*.5;
      vec3 di=mix(texture2D(td,wp.xz*.11).rgb,texture2D(tp,wp.xz*.13).rgb*.94,.35+.3*vn(wp.xz*.03));
      vec3 gr=texture2D(tg,wp.xz*.19).rgb*(.62+.42*vn(wp.xz*.045)+.34*vn(wp.xz*.31));gr*=mix(vec3(1.),vec3(1.2,1.02,.72),smoothstep(.45,.75,vn(wp.xz*.017+9.)));gr=mix(gr,gr*vec3(.8,.85,.7),B.b);vec3 pv=texture2D(tp,wp.xz*.25).rgb;
      float vg=smoothstep(.46,.66,vn(wp.xz*.021)*.55+vn(wp.xz*.083)*.3+vn(wp.xz*.6)*.15+(1.-normalize(wN).y)*1.6)*(1.-B.r);vec3 c=mix(di,mix(gr,gr*vec3(1.35,1.12,.72),.35+.5*vn(wp.xz*.03)),vg*.85);c=mix(c,gr,smoothstep(.35,.6,A.r+(n-.5)*.35));c=mix(c,pv,smoothstep(.4,.55,A.g));c=mix(c,vec3(.24,.42,.3)*(.85+.3*vn(wp.xz*.6)),smoothstep(.4,.55,B.g)*.85);
      wet=smoothstep(.42,.52,A.b);c=mix(c,vec3(.045,.12,.13),wet);
      float slope=1.-normalize(vNormal).y;c*=.86+.28*vn(wp.xz*.011);c*=1.-.62*B.r*(1.-wet);diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.96,.08,wet);')
      .replace('#include <normal_fragment_maps>',`if(wet>.02){vec2 p=wp.xz*1.4;float e=.15,t=uTime*.8;float a=vn(p+t),b1=vn(p+vec2(e,0)+t),c1=vn(p+vec2(0,e)+t);normal=normalize(normal+(viewMatrix*vec4(a-b1,0.,a-c1,0.)).xyz*wet*.5);}`)};
  const S=W.step;
  for(let cz=0;cz<W.nz-1;cz+=CH)for(let cx=0;cx<W.nx-1;cx+=CH){const w=Math.min(CH,W.nx-1-cx),h=Math.min(CH,W.nz-1-cz),p=[],nn=[],ix=[];
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const x=W.x0+(cx+i)*S,z=W.z0+(cz+j)*S;p.push(x,terrain(x,z),z);const dx=terrain(x-S,z)-terrain(x+S,z),dz=terrain(x,z-S)-terrain(x,z+S),l=Math.hypot(dx,2*S,dz);nn.push(dx/l,2*S/l,dz/l)}
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=j*(w+1)+i,b=a+1,c=a+w+1,d=c+1;ix.push(a,c,b,b,c,d)}
    const ge=new T.BufferGeometry();ge.setAttribute('position',new T.Float32BufferAttribute(p,3));ge.setAttribute('normal',new T.Float32BufferAttribute(nn,3));ge.setIndex(ix);const m=new T.Mesh(ge,mat);m.receiveShadow=true;m.renderOrder=-10;m.matrixAutoUpdate=false;g.add(m)}
  scene.add(g);return g}

class Strip{ // growable ribbon buffer; r = across(m), along(m), half width, metres to nearest junction ; k = kind
  constructor(){this.p=[];this.n=[];this.r=[];this.k=[];this.i=[]}
  v(x,y,z,nx,ny,nz,u,s,hw,e,k,l=0){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.r.push(u,s,hw,e);this.k.push(k,l);return this.p.length/3-1}
  geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('rd',new T.Float32BufferAttribute(this.r,4));g.setAttribute('kd',new T.Float32BufferAttribute(this.k,2));g.setIndex(this.i);return g}}
const tn=(x,z)=>{const e=3,a=terrain(x-e,z)-terrain(x+e,z),b=terrain(x,z-e)-terrain(x,z+e),l=Math.hypot(a,2*e,b);return[a/l,2*e/l,b/l]};
function ribbon(s,e,hw,kind,lit,cols){const pts=[];const st=e.f&1?6:5;for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],L=e.cum[i]-e.cum[i-1],n=Math.max(1,Math.ceil(L/st));for(let k=i>1?1:0;k<=n;k++)pts.push([lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n),e.cum[i-1]+L*k/n])}
  let prev=-1;const N=pts.length;for(let i=0;i<N;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(N-1,i+1)],p=pts[i];let dx=b[0]-a[0],dz=b[1]-a[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;let first=-1;
    const da=W.nodes[e.a].j?p[2]:99,db=W.nodes[e.b].j?e.len-p[2]:99,ed=Math.min(da,db);
    for(let c=0;c<cols;c++){const o=(c/(cols-1)*2-1)*hw,x=p[0]-dz*o,z=p[1]+dx*o;const y=e.f&1?e.y(p[2]):terrain(x,z),nn=e.f&1?[0,1,0]:tn(x,z);const v=s.v(x,y+.03,z,...nn,o,p[2],e.w/2,ed,kind,lit);if(c===0)first=v}
    if(prev>=0)for(let c=0;c<cols-1;c++){const q=prev+c,r=first+c;s.i.push(q,q+1,r,q+1,r+1,r)}prev=first}}
function disc(s,n,r,kind,lit){const y=n.dk?()=>n.h:terrain,c=s.v(n.x,y(n.x,n.z)+.03,n.z,...tn(n.x,n.z),0,0,r,0,kind,lit),K=14;for(let i=0;i<K;i++){const a=i/K*6.2832,x=n.x+Math.cos(a)*r,z=n.z+Math.sin(a)*r;s.v(x,y(x,z)+.03,z,...tn(x,z),r*.5,0,r,0,kind,lit)}for(let i=0;i<K;i++)s.i.push(c,c+1+(i+1)%K,c+1+i)}
export function makeRoads(scene){
  for(const n of W.nodes){n.j=n.e.length>2;n.w=0;n.dk=n.e.length&&n.e.every(e=>e.f&1);for(const e of n.e)n.w=Math.max(n.w,e.w)}
  const walk=new Strip,road=new Strip,lamp=e=>e.c<=3&&!(e.f&2)?2:e.c===4?1:0,vis=W.edges.filter(e=>!(e.f&2));
  for(const e of vis)if(e.c<5)ribbon(walk,e,e.w/2+(e.f&1?1.6:e.c<4?3:1.8),0,lamp(e),5);
  for(const n of W.nodes)if(n.e.length&&!n.dk&&n.e.some(e=>e.c<5&&!(e.f&2)))disc(walk,n,n.w/2+1.8,0,1);
  for(const c of[5,4,3,2,1,0]){for(const e of vis)if(e.c===c)ribbon(road,e,e.w/2,c+1,lamp(e),c<4?5:3)}
  for(const n of W.nodes)if(n.e.length>1){let c=5,w=9;for(const e of n.e){if(e.f&2)continue;c=Math.min(c,e.c);w=Math.min(w,e.w)}w=0;for(const e of n.e)if(e.c<5&&!(e.f&2))w=Math.max(w,e.w);if(w)disc(road,n,w/2*(n.j?1.04:1),9,c<4?2:1)}
  // mapped zebra crossings
  for(const p of W.paths)if(p.t===1){const a=p.p[0],b=p.p.at(-1),L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<4||L>40)continue;const f={p:[a,b],cum:[0,L],len:L,f:0,w:3.6,a:0,b:0};const wa=W.nodes[0].j;W.nodes[0].j=false;ribbon(road,f,1.8,8,1,3);W.nodes[0].j=wa}
  const mat=(isRoad)=>{const m=new T.MeshStandardMaterial({roughness:.9,metalness:0,depthWrite:false,envMapIntensity:.55});m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{ta:{value:TX.asph},tp:{value:TX.pave},uNight:U.uNight});bias(sh,isRoad?'.5':'.3');
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 rd;attribute vec2 kd;varying vec4 R;varying vec2 KD;varying vec3 wp;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=position;R=rd;KD=kd;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec4 R;varying vec2 KD;varying vec3 wp;uniform sampler2D ta,tp;uniform float uNight;float mk;${noise}
      float bar(float x,float c,float w){float f=fwidth(x)*.75+.002;return smoothstep(w+f,w-f,abs(x-c))*min(1.,w*2./max(f,.001));}`).replace('#include <map_fragment>',`mk=0.;vec3 c;float hw=R.z,u=R.x,au=abs(u);`+(isRoad?`
      float kind=floor(KD.x+.5);c=texture2D(ta,wp.xz*.21).rgb*vec3(1.17,1.02,.84);c*=.78+.34*vn(wp.xz*.07);float lane=abs(fract(u/3.3+.5)-.5);c*=1.-.12*smoothstep(.12,.3,abs(lane-.25))*step(kind,4.5);
      c=mix(c,c*.7,smoothstep(hw-.9,hw,au)*.6*step(kind,6.5));float far=smoothstep(8.,9.,R.w);float wear=.62+.38*vn(wp.xz*2.3);
      if(kind<4.5){bool two=hw>5.6&&kind>1.5||hw>7.;float dash=smoothstep(.02,.06,.36-fract(R.y/9.));float n=floor((hw-.4)/3.25);
        if(hw>5.6){mk+=max(bar(au,.16,.075),0.);for(float i=1.;i<4.;i++)if(i<n)mk+=bar(au,.2+i*3.25,.07)*dash;}else{for(float i=0.;i<3.;i++)mk+=bar(au,(mod(floor(hw*2./3.2),2.)<.5?0.:1.6)+i*3.2,.07)*dash*step((i+.5)*2.9,hw);}
        mk+=bar(au,hw-.32,.07);mk*=far;mk+=bar(R.w,8.,.2)*step(.3,au)*step(au,hw-.4);}
      else if(kind<5.5){mk+=bar(u,0.,.055)*smoothstep(.02,.06,.3-fract(R.y/9.))*far;}
      else if(kind>7.5&&kind<8.5){mk=smoothstep(.0,.04,abs(fract(R.y/1.0)-.5)-.25);if(au>1.75)discard;}
      c=mix(c,vec3(.86,.85,.8),clamp(mk,0.,1.)*wear*.92);`:`c=texture2D(tp,wp.xz*.33).rgb*vec3(1.02,.97,.94);float o=au-hw;c*=.86+.22*vn(wp.xz*.09);c=mix(c,vec3(.74,.71,.68),step(o,.28));c*=1.-.55*smoothstep(.07,.0,abs(o-.31))-.35*smoothstep(.1,0.,o);`)+`diffuseColor.rgb=c;`)
      .replace('#include <emissivemap_fragment>',`{float sp=28.;float s=(fract(R.y/sp+.5)-.5)*sp;float o=KD.y>1.5?R.z+1.1:R.z+.6;float d1=(R.x-o)*(R.x-o)+s*s,d2=(R.x+o)*(R.x+o)+(sp*.5-abs(s))*(sp*.5-abs(s));float g=KD.y>1.5?1./(1.+d1*.045)+1./(1.+d2*.045)+.12:KD.y>.5?.75/(1.+d1*.06):.0;if(R.w<9.&&KD.y>1.5)g=mix(.75,g,smoothstep(0.,9.,R.w));totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*g*uNight*1.15;}`)};m.customProgramCacheKey=()=>isRoad?'road':'walk';return m};
  const a=new T.Mesh(walk.geo(),mat(false)),b=new T.Mesh(road.geo(),mat(true));a.renderOrder=-9;b.renderOrder=-8;for(const m of[a,b]){m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}
  bridges(scene)}
function bridges(scene){const p=[],ix=[],col=new T.MeshStandardMaterial({color:'#b9a89a',roughness:.9,side:T.DoubleSide});const q=(a,b,c,d)=>{const k=p.length/3;p.push(...a,...b,...c,...d);ix.push(k,k+1,k+2,k,k+2,k+3)};
  const box=(x,y,z,w,h,d,dx,dz)=>{const c=(a,b,e)=>[x+dx*a*d-dz*b*w,y+e*h,z+dz*a*d+dx*b*w],P=[[-1,-1],[1,-1],[1,1],[-1,1]];for(let i=0;i<4;i++){const s=P[i],t=P[(i+1)%4];q(c(...s,0),c(...t,0),c(...t,1),c(...s,1))}q(c(-1,-1,1),c(1,-1,1),c(1,1,1),c(-1,1,1))};
  for(const e of W.edges)if(e.f&1){const hw=e.w/2+1.7,N=Math.ceil(e.len/6),o={},o2={};for(let i=0;i<N;i++){const s=i/N*e.len,t=(i+1)/N*e.len;edgeAt(e,s,o);edgeAt(e,t,o2);const ya=e.y(s),yb=e.y(t);const L=(k,h,oo,y)=>[oo.x-oo.dz*k,y+h,oo.z+oo.dx*k];
      q(L(-hw,0,o,ya),L(-hw,0,o2,yb),L(hw,0,o2,yb),L(hw,0,o,ya));q(L(-hw,-1.6,o,ya),L(-hw,-1.6,o2,yb),L(hw,-1.6,o2,yb),L(hw,-1.6,o,ya));
      for(const k of[-hw,hw]){q(L(k,-1.6,o,ya),L(k,-1.6,o2,yb),L(k,.25,o2,yb),L(k,.25,o,ya));q(L(k,.92,o,ya),L(k,.92,o2,yb),L(k,1.08,o2,yb),L(k,1.08,o,ya));box(o.x-o.dz*k,ya+.2,o.z+o.dx*k,.09,.8,.09,o.dx,o.dz)}
      const mx=(o.x+o2.x)/2,mz=(o.z+o2.z)/2,g=terrain(mx,mz);if(i%4===2&&ya-g>4)box(mx,g-2,mz,hw*.72,ya-g+.6,.8,o.dx,o.dz)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,col);m.renderOrder=-10;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}

// Street lamps: knockable instanced posts with additive halos at night
export function makeLamps(scene,cap,range){
  const L=[],o={};for(const e of W.edges)if(e.c<=3&&!(e.f&2)&&e.len>16){for(let s=0;s<=e.len;s+=14){if(s<7||s>e.len-7)continue;edgeAt(e,s,o);const sd=Math.round(s/14)%2?-1:1,k=sd*(e.w/2+1.1),x=o.x-o.dz*k,z=o.z+o.dx*k;L.push({x,z,y:e.f&1?e.y(s):terrain(x,z),a:Math.atan2(o.dz*sd,-o.dx*sd)})}}
  const parts=[];const cyl=(r1,r2,h,y,x=0,rz=0,z=0)=>{const g=new T.CylinderGeometry(r1,r2,h,7,1);g.rotateZ(rz);g.translate(x,y,z);parts.push(g)};
  cyl(.055,.1,7,3.5);cyl(.17,.2,.7,.35);cyl(.05,.05,1.7,7.05,0,0);const arm=new T.TorusGeometry(.8,.045,5,10,Math.PI/2);arm.rotateZ(Math.PI/2);arm.rotateY(-Math.PI/2);arm.translate(0,7.1,.8);parts.push(arm);
  const merged=mergeG(parts),head=new T.SphereGeometry(.24,10,6);head.scale(1,.5,1.7);head.translate(0,7.86,1.05);
  const pole=new T.InstancedMesh(merged,new T.MeshStandardMaterial({color:'#26282b',roughness:.55,metalness:.6}),cap),hm=new T.MeshStandardMaterial({color:'#ddd',emissive:'#ffb060',emissiveIntensity:0}),hd=new T.InstancedMesh(head,hm,cap);
  const M=new T.Matrix4(),Q=new T.Quaternion(),V=new T.Vector3(),I=new T.Vector3(1,1,1),up=new T.Vector3(0,1,0),hp=[];
  L.forEach((l,i)=>{Q.setFromAxisAngle(up,l.a);M.compose(V.set(l.x,l.y,l.z),Q,I);l.m=M.clone();V.set(0,7.75,1.05).applyMatrix4(M);hp.push(V.x,V.y,V.z);l.post=addPost(l.x,l.z,.16,l);l.i=i;l.kind='lamp'});
  const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(hp,3));
  const halo=new T.Points(hg,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{n:U.uNight,sc:{value:innerHeight}},vertexShader:`uniform float sc;varying float f;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(sc*2.6/-m.z,90.);f=clamp(exp(m.z*.0011),0.,1.);}`,fragmentShader:`uniform float n;varying float f;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),2.6);gl_FragColor=vec4(vec3(1.,.63,.3)*a*n*f*.85,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));
  halo.frustumCulled=pole.frustumCulled=hd.frustumCulled=false;pole.castShadow=true;scene.add(pole,hd,halo);
  const G=new Map(),C=80;for(const l of L){const k=Math.floor(l.x/C)*9999+Math.floor(l.z/C);let a=G.get(k);if(!a)G.set(k,a=[]);a.push(l)}let ox=1e9,oz=1e9; // only lamps near the player get real geometry
  const fill=c=>{ox=c.x;oz=c.z;const near=[];for(let i=Math.floor((ox-range)/C);i<=Math.floor((ox+range)/C);i++)for(let j=Math.floor((oz-range)/C);j<=Math.floor((oz+range)/C);j++)for(const l of G.get(i*9999+j)||[]){const d=Math.hypot(l.x-ox,l.z-oz);if(d<range)near.push([d,l])}if(near.length>cap){near.sort((a,b)=>a[0]-b[0]);near.length=cap}near.forEach(([,l],i)=>{pole.setMatrixAt(i,l.m);hd.setMatrixAt(i,l.m)});pole.count=hd.count=near.length;pole.instanceMatrix.needsUpdate=hd.instanceMatrix.needsUpdate=true};
  return{pole,hd,list:L,hp:hg,update(c){hm.emissiveIntensity=U.uNight.value*5;if(Math.hypot(c.x-ox,c.z-oz)>15)fill(c)},set(l,m){l.m.copy(m);ox=1e9;hg.attributes.position.setY(l.i,-999);hg.attributes.position.needsUpdate=true}}}
export function mergeG(gs){let n=0,k=0;const col=gs.some(g=>g.attributes.color);gs=gs.map(g=>g.index?g:(()=>{const c=g.clone();c.setIndex([...Array(g.attributes.position.count).keys()]);return c})());for(const g of gs){n+=g.attributes.position.count;k+=g.index.count}
  const p=new Float32Array(n*3),nn=new Float32Array(n*3),uv=new Float32Array(n*2),c=col?new Float32Array(n*3).fill(1):0,ix=new Uint32Array(k);let a=0,b=0;for(const g of gs){p.set(g.attributes.position.array,a*3);nn.set(g.attributes.normal.array,a*3);if(g.attributes.uv)uv.set(g.attributes.uv.array,a*2);if(c&&g.attributes.color)c.set(g.attributes.color.array,a*3);for(let i=0;i<g.index.count;i++)ix[b+i]=g.index.array[i]+a;a+=g.attributes.position.count;b+=g.index.count}
  const o=new T.BufferGeometry();o.setAttribute('position',new T.BufferAttribute(p,3));o.setAttribute('normal',new T.BufferAttribute(nn,3));o.setAttribute('uv',new T.BufferAttribute(uv,2));if(c)o.setAttribute('color',new T.BufferAttribute(c,3));o.setIndex(new T.BufferAttribute(ix,1));return o}
export const tint=(g,h)=>{const c=new T.Color(h),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new T.BufferAttribute(a,3));return g};
