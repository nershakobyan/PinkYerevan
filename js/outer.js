// The rest of Yerevan. Tiles of 960 m are fetched and raised in small steps ahead of the player and taken down behind.
// Further off the city is one coarse sheet of ground and a skyline of plain blocks.
import * as T from 'three';
import {W,terrain,tileHouses,undeltas,noting,forget} from './core.js';
import {tileGround,crossingSigns,cv,tex} from './ground.js';
import {U,noise,wxU} from './env.js';
import {newLayer,dropLayer} from './trim.js';
import {initParked,dropParked} from './sim.js';
import {map} from './hud.js';
import {link,unlink} from './biz.js';
const pts=(a,n)=>{const o=[];for(let i=0;i<a.length;i+=n)o.push(a.slice(i,i+n));return o};
export function makeOuter(scene,q,A){
  const TS=W.tile,C=W.C,lite=q.lite,IN=lite?430:1050,OUT=lite?760:1500,VIEW=lite?2300:5600,has=W.far.tiles.map(([i,j])=>({k:i+'_'+j,i,j,x:C.x0+i*TS,z:C.z0+j*TS})),live=new Map(),E=new Map(),N=new Map(),ST=new Map();
  const by=(m,k,v)=>{let a=m.get(k);if(!a)m.set(k,a=[]);a.push(v)};for(const e of W.edges)by(E,e.tk,e);for(const n of W.nodes)by(N,n.tk,n);
  for(const p of W.far.stops)by(ST,Math.floor((p[0]/10-C.x0)/TS)+'_'+Math.floor((p[1]/10-C.z0)/TS),p);
  const away=(t,x,z)=>Math.hypot(Math.max(t.x-x,0,x-t.x-TS),Math.max(t.z-z,0,z-t.z-TS));
  // ---- far away: ground
  const S=96,nx=Math.round((W.x1-W.x0)/S),nz=Math.round((W.z1-W.z0)/S),pos=[],uv=[];for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=W.x0+i*S,z=W.z0+j*S;pos.push(x,terrain(x,z)-1.5,z);uv.push(i/nx,1-j/nz)}
  const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(pos,3));fg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));{const ix=[];for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,c=a+nx+1;ix.push(a,c,a+1,a+1,c,c+1)}fg.setIndex(ix);fg.computeVertexNormals();fg.setIndex(new T.BufferAttribute(new Uint32Array(ix.length),1))}
  const paint=()=>{const w=lite?1024:4096,k=w/(W.x1-W.x0),c=cv(w,Math.round((W.z1-W.z0)*k)),x=c.getContext('2d');x.fillStyle='#85796a';x.fillRect(0,0,c.width,c.height);x.setTransform(k,0,0,k,-W.x0*k,-W.z0*k);for(const[t,...r]of W.far.land){x.fillStyle=t===4?'#2f4a4d':t===1?'#4d5a33':'#66713f';x.beginPath();for(const a of r){undeltas(a).forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath()}x.fill('evenodd')}
    x.lineCap=x.lineJoin='round';for(const[st,g]of[['#9d9186',6],['#575350',0]]){x.strokeStyle=st;for(const e of W.edges)if(e.tk!=='c'&&(e.c<5||!g)){x.lineWidth=Math.max(e.w,4)+g;x.beginPath();e.p.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke()}}return tex(c,{rep:false,an:q.an})};
  const fm=new T.MeshStandardMaterial({map:paint(),roughness:.95,envMapIntensity:.5});fm.onBeforeCompile=sh=>{wxU(sh);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=position;');sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 wp;uniform float uSnow;${noise}`).replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=.8+.4*vn(wp.xz*.03);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88),uSnow*.8);')};
  const ground=new T.Mesh(fg,fm);ground.frustumCulled=false;ground.matrixAutoUpdate=false;ground.renderOrder=-11;scene.add(ground);
  // ---- far away: houses of three floors and more
  const bx=W.far.box,bn=bx.length/7,bg=new T.BoxGeometry(1,1,1);bg.translate(0,.5,0);const bm=new T.MeshStandardMaterial({roughness:.9,envMapIntensity:.6});bm.onBeforeCompile=sh=>{wxU(sh);sh.uniforms.uNi=U.uNight;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 q;varying float up;').replace('#include <begin_vertex>','#include <begin_vertex>\n{vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));q=vec3((abs(normal.x)>.5?position.z*sc.z:position.x*sc.x)/3.4,position.y*sc.y/3.1,instanceMatrix[3].x+normal.x*7.+normal.z*3.);up=normal.y;}');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 q;varying float up;uniform float uNi,uSnow;float wi;${noise}`).replace('#include <color_fragment>','#include <color_fragment>\n{vec2 f=fract(q.xy+.5),w=fwidth(q.xy);float s=smoothstep(1.1,.35,max(w.x,w.y));vec2 a=smoothstep(vec2(.24)-w,vec2(.24)+w,f)*smoothstep(vec2(.78)+w,vec2(.78)-w,f);wi=mix(.3,a.x*a.y,s)*step(up,.5);float h=h21(floor(q.xy+.5)+floor(q.z));diffuseColor.rgb*=1.-wi*.72;diffuseColor.rgb*=.85+.15*up;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),step(.5,up)*uSnow*.9);wi*=mix(.4,step(.6,h),s);}').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vec3(1.,.66,.34)*wi*uNi*.85;')};
  const sky=new T.InstancedMesh(bg,bm,Math.max(1,bn));sky.frustumCulled=false;sky.count=0;scene.add(sky);const col=new T.Color();sky.setColorAt(0,col);
  const mats=new Float32Array(bn*16),cols=new Float32Array(bn*3),key=new Array(bn),pal=W.far.cols.map(c=>new T.Color(c));{const M=new T.Matrix4(),Q=new T.Quaternion(),up=new T.Vector3(0,1,0),V=new T.Vector3(),s=new T.Vector3();for(let i=0;i<bn;i++){const[x,z,w,d,a,h,c]=[0,1,2,3,4,5,6].map(j=>bx[i*7+j]);M.compose(V.set(x,terrain(x,z)-2,z),Q.setFromAxisAngle(up,-a*Math.PI/180),s.set(w/2,h+2,d/2)).toArray(mats,i*16);pal[c].toArray(cols,i*3);key[i]=Math.floor((x-C.x0)/TS)+'_'+Math.floor((z-C.z0)/TS)}}
  let sx=1e9,sz=1e9;const skyline=(x,z)=>{sx=x;sz=z;const done=k=>live.get(k)?.done;let n=0;for(let i=0;i<bn;i++){const X=mats[i*16+12]-x,Z=mats[i*16+14]-z;if(X*X+Z*Z>VIEW*VIEW||done(key[i]))continue;sky.instanceMatrix.array.set(mats.subarray(i*16,i*16+16),n*16);sky.instanceColor.array.set(cols.subarray(i*3,i*3+3),n*3);n++}sky.count=n;sky.instanceMatrix.needsUpdate=sky.instanceColor.needsUpdate=true;
    const ia=fg.index.array;let m=0;const R=lite?4200:1e9;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const cx=W.x0+(i+.5)*S,cz=W.z0+(j+.5)*S;if(cx>C.x0&&cx<C.x1&&cz>C.z0&&cz<C.z1||Math.abs(cx-x)>R||Math.abs(cz-z)>R||done(Math.floor((cx-C.x0)/TS)+'_'+Math.floor((cz-C.z0)/TS)))continue;const a=j*(nx+1)+i,c=a+nx+1;ia[m++]=a;ia[m++]=c;ia[m++]=a+1;ia[m++]=a+1;ia[m++]=c;ia[m++]=c+1}fg.setDrawRange(0,m);fg.index.needsUpdate=true};
  // ---- one tile
  function*raise(t,D){const k=t.k,e=E.get(k)||[],land=D.g.map(([y,...r])=>({t:y,rings:r.map(undeltas)})),paths=D.p.map(([y,p])=>({t:y,p:undeltas(p)}));
    t.id0=1e6+(t.i+50)*400000+(t.j+50)*4000;const houses=yield*tileHouses(D,t.id0,t.note);yield;t.d={x:t.x,z:t.z,land,paths,edges:e,buildings:houses,town:1};
    const g=tileGround(t.d,q);if(g){g.visible=false;scene.add(g);t.ground=g}yield;
    const hit=e.length?[]:null;if(hit){for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const o of E.get((t.i+i)+'_'+(t.j+j))||[])hit.push(o);const touch=t.x<C.x1+40&&t.x+TS>C.x0-40&&t.z<C.z1+40&&t.z+TS>C.z0-40;if(touch)hit.push(...E.get('c'));const g=30,near=hit.filter(o=>o.p.some(p=>p[0]>t.x-g&&p[0]<t.x+TS+g&&p[1]>t.z-g&&p[1]<t.z+TS+g)),nn=new Set();for(const o of near){nn.add(W.nodes[o.a]);nn.add(W.nodes[o.b])}yield;
      t.roads=A.roads.add(e,N.get(k)||[],paths,near,[...nn],A.roads.kb);for(const _ of t.roads.make){for(const m of t.roads.all)m.visible=false;yield}t.signs=noting(t.note,()=>crossingSigns(scene,paths))||[];yield;t.lamps=noting(t.note,()=>A.lamps.add(e));yield}
    t.trim=newLayer();for(const _ of A.bl.raise(houses,t.houses,t.trim,t.note,paths))yield;for(const m of t.houses)m.layers.enable(3);
    {const r=pts(D.t,3);t.trees=[];for(let i=0;i<r.length;i+=250){t.trees.push(noting(t.note,()=>A.trees.add(r.slice(i,i+250))));yield}}
    const F={...D,stops:ST.get(k)||[]},st=fn=>A.street.step(k,()=>noting(t.note,fn));st(()=>A.street.stand(F));yield;const f=A.street.front(F,t.shops);while(!st(()=>f.next().done))yield;
    noting(t.note,()=>A.props.add(t.lamps?t.lamps.list:[],F.benches,k));yield;if(A.grass){t.lawn=A.grass.lawn({x:t.x,z:t.z,w:TS,h:TS},t.d);yield}t.parked=initParked(e);
    if(t.ground)t.ground.visible=true;if(t.roads)for(const m of t.roads.all)m.visible=true;t.done=true;houses.at_=i=>{const id=t.id0+i;return houses.find(b=>b.id===id)};link(k,houses);map.tiles.set(k,t.d);map.dirty=true;A.bl.trim.again();A.street.again();skyline(sx,sz)}
  function down(t){live.delete(t.k);t.dead=true;if(t.done)unlink(t.k);forget(t.note);A.bl.drop(t.houses);if(t.trim)dropLayer(t.trim);if(t.ground){scene.remove(t.ground);t.ground.geometry.dispose();t.ground.material.userData.free()}if(t.roads)A.roads.drop(t.roads);for(const m of t.signs||[]){scene.remove(m);m.geometry.dispose();m.dispose()}if(t.lamps)A.lamps.drop(t.lamps);for(const o of t.trees||[])A.trees.drop(o);A.street.drop(t.k,t.shops);A.props.drop(t.k);if(t.lawn)A.grass.drop(t.lawn);if(t.parked)dropParked(t.parked);map.tiles.delete(t.k)}
  let job=null,look=0,fails=0;const worst={ms:0,at:''};
  const start=t=>{const o={k:t.k,i:t.i,j:t.j,x:t.x,z:t.z,note:[],houses:[],shops:[]};live.set(t.k,o);job=o;fetch(`data/w/${t.k}.json`).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(D=>{fails=0;if(!o.dead)o.gen=raise(o,D)}).catch(()=>{live.delete(t.k);if(job===o)job=null;look=performance.now()+Math.min(30000,1500*2**fails++)})}; // offline: try again later
  function pickTile(p,vx,vz){let b=null,bd=1e9;for(const t of has){const d=Math.min(away(t,p.x,p.z),away(t,p.x+vx*7,p.z+vz*7)+150);const l=live.get(t.k);if(l){if(d>OUT){if(l===job)job=null;down(l);skyline(p.x,p.z)}}else if(d<IN&&d<bd){bd=d;b=t}}return b}
  return{live,worst,sky,ground,update(p,ms=lite?3:4){const now=performance.now();if(Math.hypot(p.x-sx,p.z-sz)>260)skyline(p.x,p.z);
      if(!job&&now>look){look=now+250;const b=pickTile(p,p.vx||0,p.vz||0);if(b)start(b)}
      if(job&&job.gen){const lim=away(job,p.x,p.z)<120?ms*3:ms;let a=performance.now();const t0=a;for(;;){const r=job.gen.next(),b=performance.now();if(b-a>worst.ms){worst.ms=Math.round(b-a);worst.at=job.k}a=b;if(r.done){job=null;look=0;break}if(a-t0>lim)break}}},
    // everything near a place, at once: for tests and jumps
    async settle(p){for(let i=0;i<4000;i++){look=0;this.update(p,60);if(!job){look=0;const b=pickTile(p,0,0);if(!b)return;start(b)}if(!job||!job.gen)await new Promise(r=>setTimeout(r,8))}}}}
